// Le decor du Refuge (chapitre 2) : un camp de refugies militaire sur le parking d'une galerie.
// Dans l'enceinte du niveau 1, la cour de travail : caillebotis de palettes nord-sud, le mess
// (brasero, caisses de munitions), quatre mats d'eclairage sur remorque jaune (leurs tetes
// sont dessinees par le groupe electrogene, power.ts), deux cuves d'eau en cage, deux nids de
// sacs de sable, un mat d'antenne et quatre toiles de tente effondrees. Les toilettes de
// chantier et leur toile brise-vue sont au depot. Les seuls obstacles sont ceux du plan
// (CP.anchors, CP.masts, le mess) ; tout le reste est bas et sans collision.
//
// Les terrains en ruine (est et ouest du Refuge, CP.lots) : quatre etats, des rangees de
// tentes kaki debout mais dechirees jusqu'a la dalle balayee. Ils montrent le camp de
// refugies avant le niveau 2 ; on les demolit a la masse pour agrandir le camp.
//
// Tout est fusionne (mergeColored) ; seules les pieces de plus de 0,6 m portent une ombre.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { cyl, glow, mat, mesh, mixHex, rng, shadow } from '../kit';
import type { Circle } from '../physics';
import { ember, flameMesh } from '../world';
import type { World } from '../world';
import { bagWall } from './fence';
import { CP, cityPlan } from './plan';
import type { Box, LotDef, P2 } from './types';

// ---------------------------------------------------------------- contrat

export interface CampDecorPlan {
  anchors: Record<string, { x: number; z: number; r?: number }>;
  masts: P2[];
  supply: P2;
  mess: P2;
  lots: LotDef[];
  walkway: Box[];
}

/** Rayon de collision d'un mat sur remorque (poche du plan, CP.masts). */
const MAST_R = 0.5;
/** Hauteur du haut du mat : la tete de projecteur du groupe electrogene se pose au-dessus. */
const MAST_TOP = 5.3;

/** Le plan du decor tire de CP (ce que la ville passe a refugeDecor). */
export function refugeDecorPlan(): CampDecorPlan {
  const { L } = cityPlan();
  const supply = CP.loot.find((s) => s.id === 'supply');
  const anchors: CampDecorPlan['anchors'] = {};
  for (const [k, a] of Object.entries(CP.anchors)) anchors[k] = { x: a.x, z: a.z, r: a.r };
  return {
    anchors,
    masts: CP.masts.map((m) => ({ x: m.x, z: m.z })),
    supply: supply ? { x: supply.x, z: supply.z + 0.2 } : { x: -6.4, z: 2.6 },
    mess: { x: L.campfire.x, z: L.campfire.z },
    lots: CP.lots.map((l) => l),
    // Du mirador de la porte nord a la porte sud, hors de l'anneau du bouchon nord (0, -9.6).
    walkway: [{ x0: -0.62, x1: 0.62, z0: -7.9, z1: 10.7 }],
  };
}

/** Les tetes de projecteur des mats (a passer au groupe electrogene : `lampHeads`). */
export function refugeLampHeads(masts: readonly P2[] = CP.masts): { x: number; y: number; z: number }[] {
  return masts.map((m) => ({ x: m.x, y: CP.mastHead, z: m.z }));
}

/** Les cercles de collision que pousse refugeDecor (dans l'ordre). */
function decorSolids(p: CampDecorPlan): Circle[] {
  const out: Circle[] = [{ x: p.mess.x, z: p.mess.z, r: 1.1 }];
  for (const m of p.masts) out.push({ x: m.x, z: m.z, r: MAST_R });
  for (const [k, a] of Object.entries(p.anchors)) {
    if (k === 'toilets') {
      const r = a.r ?? 0.75;
      out.push({ x: a.x - 0.6, z: a.z, r }, { x: a.x + 0.6, z: a.z, r });
    } else out.push({ x: a.x, z: a.z, r: a.r ?? 0.6 });
  }
  return out;
}

/** Tous les solides du decor du Refuge (outil de controle du plan). */
export const REFUGE_DECOR_SOLIDS: Circle[] = decorSolids(refugeDecorPlan());

// ---------------------------------------------------------------- couleurs

const OLIVE = 0x5a6e3a;
const OLIVE_DARK = 0x46562e;
const KHAKI = 0x8a8a5a;
const KHAKI_DARK = 0x77774c;
const KHAKI_PALE = 0x9e9c6c;
const CANVAS = 0xe8e2d4;
const MAST_YELLOW = 0xf2c14e;
const STEEL = 0x7d8790;
const STEEL_DARK = 0x4a5056;
const TYRE = 0x262626;
const SCREEN = 0x3f6a4a;
const WIRE = 0x9aa1a6;
const RUST = 0x8a4a30;
const INSIDE = 0x2b2a24;
const WOOD = 0xb08a5a;
const WOOD_DARK = 0x8a6a42;
const CONCRETE = 0xbdb6a8;

// ---------------------------------------------------------------- petites pieces (geometries partagees)

const geos = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = make()));
  return g;
}

/** Boite simple (12 triangles), pour les barres, les lattes, les toiles. */
function bx(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  return mesh(cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat(color), x, y, z);
}

/** Cylindre simple (sans biseau) : roues, poteaux, mats. */
function cy(rt: number, rb: number, h: number, color: number, seg: number, x = 0, y = 0, z = 0): THREE.Mesh {
  return mesh(cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat(color), x, y, z);
}

/** Une barre de (x1, y1, z1) a (x2, y2, z2), de section s. */
function bar(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, s: number, color: number): THREE.Mesh {
  const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
  const m = bx(s, len, s, color, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1).normalize());
  return m;
}

/** Une toile tombee : demi-sphere bosselee, aplatie (sx, h, sz). Une variante par graine. */
function lump(sx: number, h: number, sz: number, color: number, seed: number, x = 0, z = 0): THREE.Mesh {
  const v = seed % 6;
  const g = cached(`lump${v}`, () => {
    const s = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    const r = rng(91 + v * 17);
    const p = s.getAttribute('position');
    const bump: number[] = [];
    for (let i = 0; i < 40; i++) bump.push(0.7 + r() * 0.5);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = bump[Math.floor(((a + Math.PI) / (Math.PI * 2)) * 10) % 10 + (y > 0.6 ? 10 : 0)]!;
      p.setY(i, y * k);
    }
    s.computeVertexNormals();
    return s;
  });
  const m = mesh(g, mat(color), x, 0, z);
  m.scale.set(sx, h, sz);
  return m;
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry = 0): T {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
}

function grp(...c: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  for (const o of c) g.add(o);
  return g;
}

/** Fusionne un groupe en un seul maillage ; ombre portee seulement si `cast`. */
function bake(root: THREE.Object3D, cast: boolean): THREE.Group {
  const m = mergeColored(root);
  shadow(m, cast, true);
  return m;
}

// ---------------------------------------------------------------- mobilier commun

/** Caisse de munitions kaki (poignees, fermoirs), basse : un siege. */
function ammoCrate(w = 0.8, h = 0.42, d = 0.4): THREE.Group {
  return grp(
    bx(w, h - 0.05, d, OLIVE, 0, (h - 0.05) / 2, 0),
    bx(w + 0.03, 0.06, d + 0.03, OLIVE_DARK, 0, h - 0.03, 0),
    bx(0.14, 0.05, 0.03, 0x2b2b2b, -w / 3, h * 0.66, d / 2 + 0.01),
    bx(0.14, 0.05, 0.03, 0x2b2b2b, w / 3, h * 0.66, d / 2 + 0.01),
    bx(0.26, 0.04, 0.02, 0xd9c9a3, 0, h * 0.42, d / 2 + 0.01),
  );
}

/** Une palette posee a plat (trois larges lattes et deux joints sombres), dessus a 3,5 cm. */
function flatPallet(w: number, d: number, tone: number): THREE.Group {
  const g = new THREE.Group();
  const slat = (d - 0.06) / 3;
  for (let i = 0; i < 3; i++) g.add(bx(w, 0.022, slat, tone, 0, 0.023, -d / 2 + 0.03 + slat * (i + 0.5)));
  g.add(bx(w - 0.04, 0.012, d - 0.04, mixHex(tone, 0x000000, 0.45), 0, 0.012, 0));
  return g;
}

/** Une toile brise-vue verte tendue sur ses poteaux, de (x1, z1) a (x2, z2). */
function screenRun(x1: number, z1: number, x2: number, z2: number, h: number): THREE.Group {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const g = new THREE.Group();
  const n = Math.max(1, Math.round(len / 1.6));
  for (let i = 0; i <= n; i++) g.add(cy(0.035, 0.04, h + 0.1, STEEL, 5, -len / 2 + (len * i) / n, (h + 0.1) / 2, 0));
  g.add(bx(len - 0.06, h - 0.25, 0.02, SCREEN, 0, 0.2 + (h - 0.25) / 2, 0));
  g.add(bx(len, 0.03, 0.03, STEEL_DARK, 0, h, 0));
  g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  g.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
  return g;
}

// ---------------------------------------------------------------- le decor du Refuge

/**
 * Habille le Refuge (remplace refuge() de city/refuge.ts). Pousse dans `w.solids` exactement
 * REFUGE_DECOR_SOLIDS (pour le plan par defaut) ; ajoute le brasero du mess a w.flames,
 * w.nightLights (lumiere creee ici, eteinte, une seule) et w.glows.
 */
export function refugeDecor(scene: THREE.Scene, w: World, r: () => number, p: CampDecorPlan): void {
  const tall = new THREE.Group();
  const low = new THREE.Group();
  const lotRects = p.lots.map((l) => l.rect);
  const inLot = (x: number, z: number) => lotRects.some((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1);

  walkway(low, p.walkway, r);
  mess(scene, w, tall, low, p.mess);
  for (let i = 0; i < p.masts.length; i++) {
    const m = p.masts[i]!;
    lightTrailer(tall, low, m, mastYaw(m));
  }
  for (const [k, a] of Object.entries(p.anchors)) {
    if (k === 'waterCubes') waterCubes(tall, a.x, a.z);
    else if (k === 'bagsN') bagNest(tall, a.x, a.z, 0, r);
    else if (k === 'bagsS') bagNest(tall, a.x, a.z, Math.PI, r);
    else if (k === 'toilets') toilets(tall, a.x, a.z);
  }
  antennaMast(tall, low, -12.4, -6.8);
  // Quatre tentes effondrees sur des places libres (ni zone, ni pile, ni allee), loin de la
  // tente de ravitaillement du tutoriel.
  const canvases: [number, number, number, number, number][] = [
    [-8.6, -5.9, 2.3, 1.6, 0.05], [3.0, -3.45, 1.6, 2.2, 1.5], [9.8, 6.6, 1.9, 1.1, -0.08], [-3.0, -5.3, 1.8, 1.3, 0.3],
  ];
  canvases.forEach(([x, z, cw, cd, ry], i) => {
    if (inLot(x, z) || Math.hypot(x - p.supply.x, z - p.supply.z) < 2.4) return;
    low.add(at(collapsedCanvas(cw, cd, i, r), x, 0, z, ry));
  });

  const tm = bake(tall, true);
  const lm = bake(low, false);
  scene.add(tm, lm);
  w.solids.push(...decorSolids(p));
}

/** Les mats sont dans des poches contre les murs : la remorque longe le mur le plus proche. */
function mastYaw(m: P2): number {
  const toWallX = 13 - Math.abs(m.x);
  const toWallZ = 11 - Math.abs(m.z);
  // Timon vers l'interieur du camp.
  if (toWallZ < toWallX) return m.x < 0 ? 0 : Math.PI;
  return m.z < 0 ? -Math.PI / 2 : Math.PI / 2;
}

/** Le caillebotis de palettes posees a plat (sans ombre, sous les anneaux des zones). */
function walkway(low: THREE.Group, boxes: Box[], r: () => number): void {
  for (const b of boxes) {
    const w = b.x1 - b.x0;
    const n = Math.max(1, Math.floor((b.z1 - b.z0) / 0.86));
    const step = (b.z1 - b.z0) / n;
    for (let i = 0; i < n; i++) {
      const tone = r() < 0.3 ? WOOD_DARK : mixHex(WOOD, WOOD_DARK, r() * 0.5);
      const pal = flatPallet(w - 0.06 - r() * 0.08, step - 0.06, tone);
      low.add(at(pal, (b.x0 + b.x1) / 2 + (r() - 0.5) * 0.08, 0, b.z0 + step * (i + 0.5), (r() - 0.5) * 0.06));
    }
  }
}

// ---------------------------------------------------------------- le mess

/** Places de repos de l'equipe autour du mess (REST de helpers.ts) et de l'eclaireur. */
const REST: [number, number][] = [[-1.6, -1.4], [1.6, -1.4], [-1.7, 1.9], [1.8, 2.0], [0, -2.1], [0, 2.4]];

function mess(scene: THREE.Scene, w: World, tall: THREE.Group, low: THREE.Group, at0: P2): void {
  const { x, z } = at0;
  // Fut coupe sur pieds, grille et gamelle.
  const g = grp(
    cy(0.6, 0.55, 0.6, 0x4a4440, 12, 0, 0.63, 0),
    cy(0.63, 0.63, 0.05, 0x3a3533, 12, 0, 0.94, 0),
    bx(1.2, 0.03, 0.05, 0x2b2b2b, 0, 0.98, -0.2),
    bx(1.2, 0.03, 0.05, 0x2b2b2b, 0, 0.98, 0.2),
    cy(0.2, 0.18, 0.22, 0x55595c, 10, 0.25, 1.1, 0),
  );
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.add(bx(0.06, 0.36, 0.06, 0x2b2b2b, Math.cos(a) * 0.48, 0.18, Math.sin(a) * 0.48));
  }
  tall.add(at(g, x, 0, z));
  // Braises (materiau emissif partage : a part de la fusion, sans ombre).
  const coals = cyl(0.5, 0.5, 0.05, ember(), 10, x, 0.9, z);
  shadow(coals, false, false);
  scene.add(coals);
  // Flammes, lumiere (creee ici, eteinte : la nuit l'allume) et halo.
  const fm = flameMesh();
  fm.position.y = 0.92;
  fm.scale.setScalar(0.85);
  const flame = grp(fm);
  flame.position.set(x, 0, z);
  scene.add(flame);
  w.flames.push(flame);
  w.keep.add(flame);
  const light = new THREE.PointLight(0xff9a40, 0, 16, 1.6);
  light.position.set(x, 1.6, z);
  scene.add(light);
  w.nightLights.push({ light, night: 16, day: 1.5, flicker: 0.25 });
  const halo = glow(0xff9a40, 4.5);
  halo.position.set(x, 1.3, z);
  scene.add(halo);
  w.glows.push({ s: halo, night: 0.85, day: 0.25 });
  // Sieges : caisses de munitions entre les places de repos (ouest, est, sud), sans collision.
  const seats: [number, number, number][] = [[-1.5, 0.2, Math.PI / 2 + 0.1], [1.5, 0.1, Math.PI / 2 - 0.15], [0, 1.35, 0.05]];
  for (const [ox, oz, ry] of seats) {
    // Jamais sur une place de repos ni sur celle de l'eclaireur.
    const clear = REST.every(([rx, rz]) => Math.hypot(ox - rx, oz - rz) > 0.85)
      && Math.hypot(x + ox - CP.mercRest.x, z + oz - CP.mercRest.z) > 0.85;
    if (clear) low.add(at(ammoCrate(), x + ox, 0, z + oz, ry));
  }
}

// ---------------------------------------------------------------- mats d'eclairage

/**
 * Mat d'eclairage sur remorque jaune, compact (tient dans sa poche de 0,5 m). Le mat monte a
 * 5,3 m ; la tete de projecteur (emissive, pilotee par le groupe) est dessinee par power.ts.
 */
function lightTrailer(tall: THREE.Group, low: THREE.Group, m: P2, ry: number): void {
  const g = grp(
    bx(1.05, 0.42, 0.64, MAST_YELLOW, 0, 0.56, 0),
    bx(1.0, 0.05, 0.6, mixHex(MAST_YELLOW, 0xffffff, 0.25), 0, 0.79, 0),
    bx(1.12, 0.08, 0.7, 0x2b2b2b, 0, 0.32, 0),
    bx(0.3, 0.22, 0.03, 0x2b2b2b, -0.25, 0.58, 0.33),
    bx(0.14, 0.08, 0.03, 0xd94c3a, 0.2, 0.6, 0.33),
    // Mat telescopique, deux troncons, et la potence de la tete.
    cy(0.07, 0.08, 2.6, 0x9aa1a6, 6, 0, 0.8 + 1.3, 0),
    cy(0.05, 0.06, MAST_TOP - 3.3, 0xb4bbc0, 6, 0, 3.3 + (MAST_TOP - 3.3) / 2, 0),
    bx(0.12, 0.08, 0.5, STEEL_DARK, 0, MAST_TOP, 0),
  );
  for (const sz of [-0.36, 0.36]) {
    const wheel = cy(0.19, 0.19, 0.12, TYRE, 8, -0.05, 0.19, sz);
    wheel.rotation.x = Math.PI / 2;
    g.add(wheel);
  }
  tall.add(at(g, m.x, 0, m.z, ry));
  // Timon replie et pieds de calage : bas, sans ombre.
  const feet = grp(bar(0.52, 0.32, 0, 0.82, 0.22, 0, 0.05, 0x2b2b2b));
  for (const [fx, fz] of [[-0.48, -0.42], [-0.48, 0.42], [0.44, -0.42], [0.44, 0.42]] as [number, number][]) {
    feet.add(bar(fx * 0.8, 0.32, fz * 0.7, fx, 0.04, fz, 0.035, 0x2b2b2b), bx(0.14, 0.03, 0.14, STEEL_DARK, fx, 0.015, fz));
  }
  low.add(at(feet, m.x, 0, m.z, ry));
}

// ---------------------------------------------------------------- ancres

/** Deux cuves d'eau blanches en cage, empilees (tiennent dans le cercle de 0,6 m). */
function waterCubes(tall: THREE.Group, x: number, z: number): void {
  const cube = (y0: number, ry: number) => {
    const c = grp(
      bx(0.86, 0.1, 0.86, 0x3a3d40, 0, y0 + 0.05, 0),
      bx(0.78, 0.7, 0.78, 0xf0ebe0, 0, y0 + 0.47, 0),
      cy(0.1, 0.1, 0.06, 0x3f6a8a, 8, 0, y0 + 0.85, 0),
      cy(0.035, 0.035, 0.16, 0x3a3d40, 6, 0.2, y0 + 0.22, 0.44),
    );
    for (const y of [0.32, 0.62]) {
      c.add(bx(0.84, 0.025, 0.025, 0x8f969c, 0, y0 + y, 0.41), bx(0.84, 0.025, 0.025, 0x8f969c, 0, y0 + y, -0.41));
      c.add(bx(0.025, 0.025, 0.84, 0x8f969c, 0.41, y0 + y, 0), bx(0.025, 0.025, 0.84, 0x8f969c, -0.41, y0 + y, 0));
    }
    for (const sx of [-0.41, 0.41]) for (const sz of [-0.41, 0.41]) c.add(bx(0.03, 0.8, 0.03, 0x8f969c, sx, y0 + 0.5, sz));
    c.rotation.y = ry;
    return c;
  };
  tall.add(at(grp(cube(0, 0), cube(0.9, 0.12)), x, 0, z));
}

/** Nid de sacs de sable en fer a cheval, ouvert vers `ry` (0 : vers le sud). */
function bagNest(tall: THREE.Group, x: number, z: number, ry: number, r: () => number): void {
  const g = new THREE.Group();
  g.add(bagWall(1.2, 3, 0, r, 0.15).translateZ(-0.38));
  for (const sx of [-1, 1]) {
    const side = bagWall(0.62, 3, 0, r, 0.2);
    side.rotation.y = Math.PI / 2;
    side.position.set(sx * 0.46, 0, 0.02);
    g.add(side);
  }
  tall.add(at(g, x, 0, z, ry));
}

/** Deux toilettes de chantier (portes au nord) et leur toile brise-vue verte de chaque cote. */
function toilets(tall: THREE.Group, x: number, z: number): void {
  const cabin = (ox: number, c: number) => grp(
    bx(1.04, 2.1, 1.04, c, ox, 1.12, 0),
    bx(1.14, 0.1, 1.14, mixHex(c, 0xffffff, 0.3), ox, 2.22, 0),
    bx(0.7, 1.7, 0.03, mixHex(c, 0x000000, 0.14), ox, 1.0, -0.53),
    bx(0.08, 0.12, 0.03, 0xd94c3a, ox + 0.24, 1.1, -0.56),
    cy(0.04, 0.04, 0.4, 0x3a3d40, 6, ox + 0.3, 2.4, 0.3),
    bx(1.1, 0.06, 1.1, 0x3a3d40, ox, 0.03, 0),
  );
  const g = grp(cabin(-0.6, 0x3f7a5a), cabin(0.6, 0x3f6a8a));
  g.add(screenRun(-1.4, -0.75, -1.4, 0.75, 1.8), screenRun(1.4, -0.75, 1.4, 0.75, 1.8));
  tall.add(at(g, x, 0, z));
}

/** Mat d'antenne mince et hauban, caisse radio a son pied (sans collision). */
function antennaMast(tall: THREE.Group, low: THREE.Group, x: number, z: number): void {
  tall.add(at(grp(
    cy(0.04, 0.06, 6.0, 0x6f7479, 5, 0, 3.0, 0),
    bx(0.7, 0.04, 0.04, 0x6f7479, 0, 5.6, 0),
    bx(0.45, 0.04, 0.04, 0x6f7479, 0, 5.0, 0).rotateY(Math.PI / 2),
  ), x, 0, z));
  // La caisse radio au nord-est du pied, loin de la place d'attente de l'equipe (CP.crewHome).
  const g = grp(at(ammoCrate(0.6, 0.38, 0.36), 0.35, 0, -0.6, 0.3), bx(0.3, 0.2, 0.04, 0x2b2b2b, 0.42, 0.26, -0.38));
  // Haubans vers trois piquets, tous dans l'enceinte (le mur ouest est a 0,6 m).
  for (const [gx, gz] of [[-0.15, -1.2], [1.0, -0.2], [-0.3, 1.0]] as [number, number][]) {
    g.add(bar(0, 4.6, 0, gx, 0.08, gz, 0.012, 0x2b2b2b), bx(0.05, 0.16, 0.05, 0x3a3d40, gx, 0.08, gz));
  }
  low.add(at(g, x, 0, z));
}

// ---------------------------------------------------------------- toiles effondrees

/** Une tente effondree a plat : toile affaissee, un arceau tordu, piquets, sans collision (<= 0,5 m). */
function collapsedCanvas(w: number, d: number, seed: number, r: () => number): THREE.Group {
  const tone = seed % 2 ? KHAKI : KHAKI_PALE;
  const g = grp(
    lump(w / 2, 0.3, d / 2, tone, seed),
    lump(w * 0.22, 0.2, d * 0.3, mixHex(tone, 0x000000, 0.12), seed + 3, w * 0.22, -d * 0.1),
  );
  // Un arceau tordu qui depasse a peine.
  g.add(bar(-w * 0.45, 0.04, d * 0.42, -w * 0.15, 0.44, d * 0.3, 0.04, STEEL_DARK));
  g.add(bar(-w * 0.15, 0.44, d * 0.3, w * 0.2, 0.3, d * 0.46, 0.04, STEEL_DARK));
  // Un pan de toile retourne et des piquets arraches.
  const flap = bx(w * 0.4, 0.02, d * 0.35, mixHex(tone, 0xffffff, 0.12), w * 0.42, 0.03, d * 0.42);
  flap.rotation.y = 0.4;
  g.add(flap);
  for (let i = 0; i < 3; i++) g.add(bx(0.04, 0.22, 0.04, WOOD_DARK, (r() - 0.5) * w * 1.1, 0.11, (i % 2 ? -1 : 1) * (d / 2 + 0.2)));
  return g;
}

// ---------------------------------------------------------------- la tente de ravitaillement

/**
 * La tente de ravitaillement effondree du tutoriel (origine au centre, a poser en
 * CP.loot supply + (0, 0,2)) : basse (<= 0,55 m), on marche dessus, sans collision ni ombre.
 */
export function supplyTentRuin(): THREE.Object3D {
  const r = rng(404);
  const g = new THREE.Group();
  g.add(lump(1.2, 0.36, 0.9, CANVAS, 2), lump(0.55, 0.24, 0.5, mixHex(CANVAS, 0x8a7a55, 0.25), 5, 0.5, -0.2));
  // Un arceau encore a moitie debout, l'autre couche.
  g.add(bar(-1.05, 0.03, -0.75, -0.95, 0.52, -0.1, 0.04, STEEL_DARK), bar(-0.95, 0.52, -0.1, -1.0, 0.1, 0.65, 0.04, STEEL_DARK));
  g.add(bar(0.9, 0.04, -0.85, 1.15, 0.05, 0.8, 0.04, STEEL_DARK));
  // Les caisses de rations echappees de la toile, une boite de conserve roulee plus loin.
  g.add(at(ammoCrate(0.5, 0.3, 0.34), 0.75, 0, 0.62, 0.5), at(ammoCrate(0.46, 0.28, 0.32), -0.35, 0, 0.78, -0.25));
  for (let i = 0; i < 4; i++) {
    const can = cy(0.06, 0.06, 0.12, i % 2 ? 0xb9874a : 0x8f969c, 8, 0.15 + i * 0.22, 0.06, 0.95 + r() * 0.1);
    if (i % 2) { can.rotation.z = Math.PI / 2; can.position.y = 0.06; }
    g.add(can);
  }
  const flap = bx(0.9, 0.02, 0.6, mixHex(CANVAS, 0x000000, 0.08), -0.5, 0.03, 0.62);
  flap.rotation.y = -0.3;
  g.add(flap);
  return bake(g, false);
}

// ---------------------------------------------------------------- terrains en ruine

/** Toit arrondi d'une tente (demi-cylindre, axe z) : `t0..t1` de l'egout ouest (0) a l'egout est (1). */
function roofPiece(R: number, len: number, t0: number, t1: number, color: number, y: number, z: number): THREE.Mesh {
  const seg = Math.max(2, Math.round((t1 - t0) * 10));
  const g = cached(`roof${R},${len},${t0},${t1}`, () => {
    const c = new THREE.CylinderGeometry(R, R, len, seg, 1, true, -Math.PI / 2 + t0 * Math.PI, (t1 - t0) * Math.PI);
    c.rotateX(-Math.PI / 2);
    return c;
  });
  return mesh(g, mat(color), 0, y, z);
}

/** Pignon arrondi (demi-disque) face a +z (ou -z si `back`). */
function gable(R: number, color: number, y: number, z: number, back: boolean): THREE.Mesh {
  const m = mesh(cached(`gable${R}`, () => new THREE.CircleGeometry(R, 9, 0, Math.PI)), mat(color), 0, y, z);
  if (back) m.rotation.y = Math.PI;
  return m;
}

/** Arceau du toit (visible par les dechirures). */
function rib(R: number, y: number, z: number): THREE.Mesh {
  return mesh(cached(`rib${R}`, () => new THREE.TorusGeometry(R, 0.03, 3, 9, Math.PI)), mat(STEEL_DARK), 0, y, z);
}

/**
 * Une tente militaire a toit arrondi, debout mais dechiree (axe le long de z, 3 x 2,6 m,
 * 2,2 m de haut). `v` : 0 toit creve au sud, 1 pan est effondre, 2 lambeaux et porte arrachee.
 */
function tornTent(v: number, r: () => number): THREE.Group {
  const L2 = 1.5;
  const R = 1.3;
  const hw = 0.9;
  const tone = [KHAKI, KHAKI_DARK, mixHex(KHAKI, KHAKI_PALE, 0.5)][v % 3]!;
  const roof = mixHex(tone, 0x000000, 0.08);
  const g = new THREE.Group();
  // L'interieur sombre (ce qu'on voit par les trous).
  g.add(bx(2.2, 1.5, 2.8, INSIDE, 0, 0.75, 0));
  // Murs bas : le mur est a une dechirure.
  g.add(bx(0.04, hw, 3.0, tone, -R, hw / 2, 0));
  if (v === 1) g.add(bx(0.04, hw, 1.6, tone, R, hw / 2, -0.7), bx(0.04, hw * 0.5, 0.8, tone, R, hw * 0.75, 1.1));
  else g.add(bx(0.04, hw, 1.1, tone, R, hw / 2, -0.95), bx(0.04, hw, 1.1, tone, R, hw / 2, 0.95));
  // Le toit, en pans, avec des trous.
  if (v === 0) {
    g.add(roofPiece(R, 1.8, 0, 1, roof, hw, -0.6));
    g.add(roofPiece(R, 1.2, 0, 0.42, roof, hw, 0.9), roofPiece(R, 1.2, 0.74, 1, roof, hw, 0.9));
    g.add(rib(R, hw, 0.95));
  } else if (v === 1) {
    g.add(roofPiece(R, 3.0, 0, 0.55, roof, hw, 0));
    g.add(roofPiece(R, 1.4, 0.55, 1, roof, hw, -0.8));
    g.add(rib(R, hw, 0.4), rib(R, hw, 1.2));
    // Le pan est effondre dans la tente.
    const sag = bx(1.3, 0.03, 1.5, roof, 0.75, 1.15, 0.75);
    sag.rotation.z = -0.55;
    g.add(sag);
  } else {
    g.add(roofPiece(R, 3.0, 0, 0.3, roof, hw, 0), roofPiece(R, 3.0, 0.62, 1, roof, hw, 0));
    g.add(roofPiece(R, 1.1, 0.3, 0.62, roof, hw, -0.95));
    g.add(rib(R, hw, 0.2), rib(R, hw, 1.1));
  }
  // Pignons : le sud a sa porte (ouverte ou arrachee), le nord est entier.
  g.add(gable(R, tone, hw, L2 + 0.01, false), gable(R, tone, hw, -L2 - 0.01, true));
  g.add(bx(2.6, hw, 0.03, tone, 0, hw / 2, -L2));
  g.add(bx(0.85, hw, 0.03, tone, -0.87, hw / 2, L2), bx(0.85, hw, 0.03, tone, 0.87, hw / 2, L2));
  g.add(bx(0.9, 1.5, 0.02, INSIDE, 0, 0.75, L2 + 0.025));
  if (v !== 2) {
    const flap = bx(0.5, 1.4, 0.03, mixHex(tone, 0xffffff, 0.1), -0.62, 0.72, L2 + 0.18);
    flap.rotation.y = 0.7;
    g.add(flap);
  } else {
    const fallen = bx(0.9, 0.03, 1.2, tone, 0.1, 0.03, L2 + 0.7);
    fallen.rotation.y = 0.25;
    g.add(fallen);
  }
  // Lambeaux qui pendent des egouts.
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    const tat = bx(0.03, 0.5, 0.45, mixHex(tone, 0xffffff, 0.15), s * (R + 0.04), hw - 0.1, -0.6 + r() * 1.2);
    tat.rotation.x = (r() - 0.5) * 0.5;
    g.add(tat);
  }
  // Piquets et cordes du cote du camp.
  for (const z of [-1.1, 1.1]) g.add(bar(-R, hw, z, -R - 0.55, 0.02, z, 0.015, 0x3a3a3a), bx(0.05, 0.14, 0.05, WOOD_DARK, -R - 0.55, 0.07, z));
  return g;
}

/** Tente effondree sur son plancher : toile affaissee, un arceau encore a moitie debout (<= 1,3 m). */
function downTent(v: number, r: () => number): THREE.Group {
  const tone = [KHAKI, KHAKI_DARK, KHAKI_PALE][v % 3]!;
  const g = grp(lump(1.45, 0.8, 1.6, tone, v + 1), lump(0.8, 0.5, 0.7, mixHex(tone, 0x000000, 0.12), v + 4, 0.5, 0.7));
  const a = new THREE.Group();
  a.add(rib(1.2, 0, 0));
  a.rotation.x = -0.9 - r() * 0.3;
  a.position.set(0, 0.05, -0.75);
  g.add(a);
  g.add(bar(-1.3, 0.02, -1.4, -1.35, 0.02, 1.4, 0.04, STEEL_DARK));
  return g;
}

/** Conteneur de 10 pieds couche sur le flanc (axe z, 2,6 x 2,45 x 3 m), rouille, portes au sud. */
function toppledContainer(r: () => number): THREE.Group {
  const c = 0x6b7448;
  const g = grp(
    bx(2.58, 2.42, 3.0, c, 0, 1.21, 0),
    bx(2.5, 0.05, 2.9, mixHex(c, 0x000000, 0.15), 0, 2.44, 0),
    bx(0.03, 2.2, 1.1, mixHex(c, 0x000000, 0.25), 0, 1.21, 1.505),
    bx(2.4, 0.08, 0.03, 0x3a3d40, 0, 0.8, 1.52),
    bx(2.4, 0.08, 0.03, 0x3a3d40, 0, 1.6, 1.52),
  );
  // Ondulations sur le dessus (l'ancien flanc).
  for (let i = 0; i < 6; i++) g.add(bx(2.5, 0.04, 0.12, mixHex(c, 0xffffff, 0.08), 0, 2.44, -1.25 + i * 0.5));
  // Plaques de rouille, une porte arrachee posee contre.
  for (let i = 0; i < 3; i++) g.add(bx(0.5 + r() * 0.5, 0.02, 0.4 + r() * 0.4, RUST, (r() - 0.5) * 1.6, 2.45, (r() - 0.5) * 2.2));
  // Une porte arrachee, appuyee contre le bout du conteneur (reste dans son terrain).
  const door = bx(1.2, 2.2, 0.05, mixHex(c, 0x000000, 0.1), 0.55, 1.08, 1.68);
  door.rotation.x = -0.12;
  g.add(door);
  g.rotation.z = 0.03;
  return g;
}

/** Panneau de grillage casse : poteaux, lisse, losanges en barres fines (pas de texture). */
function brokenLink(len: number, h: number, r: () => number, torn: boolean): THREE.Group {
  const g = new THREE.Group();
  g.add(cy(0.04, 0.045, h + 0.1, STEEL, 5, -len / 2, (h + 0.1) / 2, 0), cy(0.04, 0.045, h + 0.1, STEEL, 5, len / 2, (h + 0.1) / 2, 0));
  g.add(bx(len, 0.04, 0.04, STEEL, 0, h, 0));
  const step = 0.42;
  for (const dir of [1, -1]) {
    // Droites x = c + y (dir 1) ou x = c - y (dir -1), coupees au cadre 0..len x 0..h.
    for (let c = dir > 0 ? -h + step / 2 : step / 2; c < (dir > 0 ? len : len + h); c += step) {
      const ya = dir > 0 ? Math.max(0, -c) : Math.max(0, c - len);
      const yb = dir > 0 ? Math.min(h, len - c) : Math.min(h, c);
      if (yb - ya < 0.1) continue;
      if (torn && r() < 0.3) continue;
      const xa = c + dir * ya;
      const xb = c + dir * yb;
      const cut = torn && r() < 0.35 ? 0.55 : 1;
      g.add(bar(xa - len / 2, ya + 0.06, 0, xa + (xb - xa) * cut - len / 2, ya + (yb - ya) * cut + 0.06, 0, 0.018, WIRE));
    }
  }
  return g;
}

/** Sacs epars au pied d'un muret tombe. */
function bagSpill(n: number, len: number, r: () => number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const b = bagWall(0.6, 1, 0, r, 0);
    b.position.set((r() - 0.5) * len, -0.02, (r() - 0.5) * 1.2);
    b.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.3);
    g.add(b);
  }
  return g;
}

/** Tas de debris bas (toiles, perches, toles) : <= 0,8 m. */
function heap(kind: 'canvas' | 'sheet' | 'bags', seed: number, r: () => number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'canvas') {
    g.add(lump(1.1, 0.6, 0.95, KHAKI, seed), lump(0.6, 0.45, 0.5, KHAKI_DARK, seed + 2, -0.4, 0.4));
    for (let i = 0; i < 4; i++) g.add(bar(-0.9 + r() * 0.4, 0.1 + i * 0.12, -0.6 + r() * 1.2, 0.9 - r() * 0.4, 0.12 + i * 0.1, -0.6 + r() * 1.2, 0.045, STEEL_DARK));
  } else if (kind === 'sheet') {
    g.add(lump(1.0, 0.35, 1.2, 0x8a8478, seed));
    for (let i = 0; i < 5; i++) {
      const s = bx(1.4, 0.03, 0.9, i % 2 ? 0x6b7448 : RUST, (r() - 0.5) * 0.5, 0.2 + i * 0.1, (r() - 0.5) * 0.8);
      s.rotation.set((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.3);
      g.add(s);
    }
  } else {
    g.add(lump(0.7, 0.3, 0.7, 0xb8ad94, seed), bagSpill(5, 0.9, r));
  }
  return g;
}

interface LotPiece { kind: 'tent' | 'container' | 'bags' | 'link' | 'crates'; z: number; v: number; ry?: number; len?: number }

/**
 * Plan de chaque terrain (z le long de la bande ; x sur l'axe de la bande, a 16,5 du centre).
 * Ouest : le passage de la porte (|z| < 3,4) reste vide ; les murets et grillages longent le
 * cote de l'allee (x -18,2).
 */
const LOT_PLAN: Record<'east' | 'west', LotPiece[]> = {
  east: [
    { kind: 'tent', z: -8.6, v: 0 }, { kind: 'tent', z: -5.2, v: 1 }, { kind: 'tent', z: -1.8, v: 2 },
    { kind: 'crates', z: 0.4, v: 0 }, { kind: 'container', z: 3.4, v: 0 },
    { kind: 'bags', z: 6.6, v: 0, len: 3.0 }, { kind: 'link', z: 9.0, v: 0, len: 2.8 },
  ],
  west: [
    { kind: 'tent', z: -8.7, v: 1 }, { kind: 'tent', z: -5.3, v: 2 }, { kind: 'bags', z: -7.0, v: 1, len: 4.6 },
    { kind: 'tent', z: 5.3, v: 0 }, { kind: 'link', z: 5.3, v: 1, len: 2.8 }, { kind: 'container', z: 8.6, v: 0 },
  ],
};

/** Les quatre etats d'un terrain en ruine, et leurs cercles de collision (dans le rectangle du terrain). */
export function lotStages(side: 'east' | 'west', r: () => number): { stages: THREE.Object3D[]; solids: Circle[][] } {
  const s = side === 'east' ? 1 : -1;
  const def = CP.lots.find((l) => l.id === side)!;
  const rect = def.rect;
  // L'axe des tentes : une allee libre reste le long du mur du camp (x 13,4 .. 15,3).
  const sx = s * 16.5;
  const edge = s * 18.2;
  const st: THREE.Group[] = [0, 1, 2, 3].map(() => new THREE.Group());
  const sol: Circle[][] = [[], [], [], []];
  const circ = (k: number, x: number, z: number, rad: number) => sol[k]!.push({ x, z, r: rad, off: k !== 0 });

  for (const p of LOT_PLAN[side]) {
    const jy = (r() - 0.5) * 0.08;
    if (p.kind === 'tent') {
      st[0]!.add(at(tornTent(p.v, r), sx, 0, p.z, jy + (s < 0 ? Math.PI : 0)));
      for (const dz of [-0.75, 0.75]) circ(0, sx, p.z + dz, 1.1);
      st[1]!.add(at(downTent(p.v, r), sx, 0, p.z, jy));
      for (const dz of [-0.6, 0.6]) circ(1, sx, p.z + dz, 0.95);
      st[2]!.add(at(heap('canvas', p.v + 7, r), sx, 0, p.z, r() * 3));
      circ(2, sx, p.z, 0.9);
    } else if (p.kind === 'container') {
      const c = toppledContainer(r);
      st[0]!.add(at(c, sx - s * 0.1, 0, p.z, jy));
      st[1]!.add(at(c.clone(), sx - s * 0.1, 0, p.z, jy));
      for (const k of [0, 1]) for (const dz of [-0.6, 0.6]) circ(k, sx - s * 0.1, p.z + dz, 1.05);
      st[2]!.add(at(heap('sheet', 3, r), sx, 0, p.z, r() * 3));
      circ(2, sx, p.z, 0.95);
    } else if (p.kind === 'bags') {
      const len = p.len ?? 3;
      if (side === 'east') {
        // Muret en travers de la bande, a moitie tombe.
        st[0]!.add(at(bagWall(len, 3, 0, r, 0.35), sx + 0.3, 0, p.z, 0), at(bagSpill(4, len, r), sx + 0.3, 0, p.z + 0.7, 0));
        for (const dx of [-0.9, 0, 0.9]) circ(0, sx + 0.3 + dx, p.z, 0.45);
      } else {
        // Muret le long de l'allee, du cote de l'ouest.
        st[0]!.add(at(bagWall(len, 2, 0, r, 0.3), edge, 0, p.z, Math.PI / 2));
        for (const dz of [-1.6, -0.55, 0.55, 1.6]) circ(0, edge, p.z + dz, 0.3);
      }
      st[1]!.add(at(bagSpill(7, len, r), side === 'east' ? sx + 0.3 : edge - s * 0.8, 0, p.z, side === 'east' ? 0 : Math.PI / 2));
      st[2]!.add(at(heap('bags', 5, r), side === 'east' ? sx + 0.4 : sx - s * 0.6, 0, p.z, 0));
    } else if (p.kind === 'link') {
      const len = p.len ?? 2.8;
      // Un panneau encore debout (toile verte en lambeaux), un penche, un a terre.
      const standing = brokenLink(len * 0.5, 1.8, r, true);
      standing.add(bx(len * 0.3, 0.7, 0.02, SCREEN, -len * 0.08, 0.75, 0.03));
      const leaning = brokenLink(len * 0.5, 1.8, r, true);
      leaning.rotation.x = 0.35;
      const lx = side === 'east' ? s * 17.9 : edge;
      st[0]!.add(at(grp(at(standing, -len * 0.25, 0, 0), at(grp(leaning), len * 0.25, 0, 0)), lx, 0, p.z, Math.PI / 2));
      const flat = brokenLink(len * 0.55, 1.8, r, true);
      flat.rotation.x = -Math.PI / 2;
      st[0]!.add(at(grp(flat), sx - s * 0.6, 0.05, p.z + 0.3, 0.3));
      const down = brokenLink(len * 0.5, 1.8, r, true);
      down.rotation.x = -Math.PI / 2;
      // Couche vers le camp (jamais sur l'allee exterieure).
      st[1]!.add(at(grp(down), lx - s * 0.6, 0.05, p.z, s * Math.PI / 2 + 0.2));
    } else {
      st[0]!.add(at(grp(ammoCrate(), at(ammoCrate(0.7, 0.38, 0.38), 0.1, 0.42, 0, 0.4)), sx + s * 0.6, 0, p.z, 0.3));
      st[1]!.add(at(ammoCrate(), sx + s * 0.4, 0, p.z, 1.2));
    }
  }
  // Debris bas des etats 0 et 1 : caisses, un lit de camp renverse, un bidon.
  for (const k of [0, 1]) {
    const cot = grp(bx(1.8, 0.05, 0.65, OLIVE, 0, 0.36, 0), bx(0.05, 0.36, 0.6, STEEL_DARK, -0.8, 0.18, 0), bx(0.05, 0.36, 0.6, STEEL_DARK, 0.8, 0.18, 0));
    // Etat 0 : un pied replie ; etat 1 : renverse, pieds en l'air.
    if (k) { cot.rotation.z = Math.PI; cot.position.y = 0.39; } else { cot.rotation.z = 0.15; cot.position.y = 0.12; }
    st[k]!.add(at(grp(cot), s * 14.4, 0, side === 'east' ? 6.9 : 8.9, Math.PI / 2 + 0.2));
  }
  // Etat 3 : la dalle balayee et trois restes (sans collision).
  const slab = new THREE.Group();
  slab.add(bx(rect.x1 - rect.x0 - 0.4, 0.012, rect.z1 - rect.z0 - 0.4, CONCRETE, (rect.x0 + rect.x1) / 2, 0.024, (rect.z0 + rect.z1) / 2));
  for (const z of [-6.5, 0.5, 7.0]) slab.add(bx(0.06, 0.006, 3.2, mixHex(CONCRETE, 0x000000, 0.2), sx, 0.033, z));
  slab.add(at(flatPallet(1.2, 0.8, WOOD_DARK), sx + s * 0.8, 0, side === 'east' ? -3.0 : -6.0, 0.4));
  const tyre = cy(0.34, 0.34, 0.2, TYRE, 10, sx - s * 0.4, 0.1, side === 'east' ? 5.0 : 6.4);
  slab.add(tyre, at(lump(0.6, 0.18, 0.5, 0x9a917a, 4), sx, 0, side === 'east' ? 1.6 : -8.4));
  st[3]!.add(slab);

  // Garde-fou : tout cercle reste dans le rectangle du terrain ; a l'ouest, hors du passage.
  for (const list of sol) {
    for (const c of list) {
      c.x = Math.min(rect.x1 - c.r, Math.max(rect.x0 + c.r, c.x));
      c.z = Math.min(rect.z1 - c.r, Math.max(rect.z0 + c.r, c.z));
      if (side === 'west' && Math.abs(c.z) < 3.4 + c.r) c.z = Math.sign(c.z || 1) * (3.4 + c.r);
    }
  }
  const stages = st.map((g, k) => {
    // Etat 3 a plat ; les autres ont des pieces de plus de 0,6 m.
    const m = bake(g, k < 3);
    m.visible = k === 0;
    return m;
  });
  return { stages, solids: sol };
}

/**
 * Commodite pour l'integration : cree les quatre etats d'un terrain, les ajoute a la scene et a
 * `w.keep` (hors de bakeStatic : leur visibilite change). Les cercles sont a passer a RuinLot.
 */
export function placeLotStages(scene: THREE.Scene, w: World, side: 'east' | 'west', r: () => number): { stages: THREE.Object3D[]; solids: Circle[][] } {
  const out = lotStages(side, r);
  for (const o of out.stages) {
    scene.add(o);
    w.keep.add(o);
  }
  return out;
}
