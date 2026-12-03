// Le decor du Refuge (chapitre 2) : un camp de refugies militaire sur le parking d'une galerie.
// Dans l'enceinte du niveau 1, la cour de travail : caillebotis de palettes nord-sud, le mess
// (brasero, caisses de munitions), quatre mats d'eclairage sur remorque jaune (leurs tetes
// sont dessinees par le groupe electrogene, power.ts), deux cuves d'eau en cage, deux nids de
// sacs de sable, un mat d'antenne et quatre toiles de tente effondrees. Les toilettes de
// chantier et leur toile brise-vue sont au depot. Les seuls obstacles sont ceux du plan
// (CP.anchors, CP.masts, le mess) ; tout le reste est bas et sans collision.
//
// Les terrains en ruine (est et ouest du Refuge, CP.lots) : quatre etats, de petites
// constructions en parpaings brulees (murs debout aux cretes dentelees, toit effondre, porte
// calcinee) puis abattues, en tas de gravats, jusqu'a la dalle balayee. On les demolit a la masse
// pour agrandir le camp ; chaque place de demolition (CP.lots[].spots) fait face a un poteau de
// beton, puis a un tas.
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
const KHAKI_PALE = 0x9e9c6c;
const CANVAS = 0xe8e2d4;
const MAST_YELLOW = 0xf2c14e;
const STEEL = 0x7d8790;
const STEEL_DARK = 0x4a5056;
const TYRE = 0x262626;
const SCREEN = 0x3f6a4a;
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

// Les ruines en dur : parpaings gris chaud (tranches claires), briques, suie, fers a beton rouilles.
const BLOCK = 0x9a9387;
const BLOCK_PALE = 0xc9c1b2;
const SOOT_WALL = 0x6f675d;
const BRICK = 0xa8553b;
const SLAB = 0xb5ad9e;
const SCORCH = 0x2f2b28;
const CHAR = 0x4a443e;
const REBAR = 0x6e4632;
const DUST = 0x8e877c;

/** Arrondi a 5 cm (les boites partagent leur geometrie). */
const q5 = (v: number) => Math.max(0.05, Math.round(v * 20) / 20);

/**
 * Un mur de parpaings le long de x (z = `c`) ou de z (x = `c`), de `a0` a `a1` (a0 < a1), coupe en
 * troncons de hauteurs `hs` (0 : abattu) : la crete dentelee se lit d'en haut. `holes[i]` = [y0, y1] :
 * trou (fenetre, porte si y0 = 0) dans le troncon i. Les troncons voisins de meme hauteur sont fondus.
 */
function blockWall(axis: 'x' | 'z', a0: number, a1: number, c: number, hs: number[], t: number, color: number, holes: Record<number, [number, number]> = {}): THREE.Group {
  const g = new THREE.Group();
  const n = hs.length;
  const w = (a1 - a0) / n;
  const put = (from: number, to: number, y0: number, y1: number) => {
    if (y1 - y0 < 0.05) return;
    const len = (to - from) * w;
    const mid = a0 + ((from + to) / 2) * w;
    const h = q5(y1 - y0);
    g.add(axis === 'x' ? bx(q5(len), h, t, color, mid, y0 + h / 2, c) : bx(t, h, q5(len), color, c, y0 + h / 2, mid));
  };
  for (let i = 0; i < n; ) {
    const h = hs[i]!;
    const hole = holes[i];
    if (hole) {
      put(i, i + 1, 0, Math.min(h, hole[0]));
      if (h > hole[1]) put(i, i + 1, hole[1], h);
      i++;
      continue;
    }
    let j = i + 1;
    while (j < n && hs[j] === h && !holes[j]) j++;
    if (h > 0) put(i, j, 0, h);
    i = j;
  }
  return g;
}

/** Un bloc de beton arrache (boite un peu de travers). */
function chunk(w: number, h: number, d: number, color: number, x: number, y: number, z: number, r: () => number): THREE.Mesh {
  const m = bx(q5(w), q5(h), q5(d), color, x, y, z);
  m.rotation.set((r() - 0.5) * 0.7, r() * 3, (r() - 0.5) * 0.7);
  return m;
}

/** Des fers a beton qui depassent de (x, y, z), penches au hasard. */
function rebars(g: THREE.Group, n: number, x: number, y: number, z: number, len: number, r: () => number): void {
  for (let i = 0; i < n; i++) {
    const ox = (r() - 0.5) * 0.3;
    const oz = (r() - 0.5) * 0.3;
    g.add(bar(x + ox, y - 0.05, z + oz, x + ox + (r() - 0.5) * 0.5, y + len * (0.6 + r() * 0.4), z + oz + (r() - 0.5) * 0.5, 0.05, REBAR));
  }
}

/** Tas de gravats (<= 0,8 m) : poussiere de beton, blocs, briques, fers tordus, une plaque cassee. */
function rubbleHeap(g: THREE.Group, x: number, z: number, sc: number, seed: number, r: () => number): void {
  g.add(lump(0.95 * sc, 0.5 * sc, 0.85 * sc, DUST, seed, x, z));
  const tones = [BLOCK, BLOCK_PALE, SOOT_WALL, BLOCK, BRICK, BRICK];
  for (let i = 0; i < tones.length; i++) {
    const a = (i / tones.length) * Math.PI * 2 + r() * 0.6;
    const d = (0.25 + r() * 0.45) * sc;
    const y = 0.5 * sc * Math.sqrt(Math.max(0, 1 - (d / (0.9 * sc)) ** 2));
    const brick = tones[i] === BRICK;
    g.add(chunk(brick ? 0.42 : 0.3 + r() * 0.3, brick ? 0.14 : 0.18 + r() * 0.14, brick ? 0.24 : 0.25 + r() * 0.25, tones[i]!, x + Math.cos(a) * d * 0.95, y, z + Math.sin(a) * d * 0.85, r));
  }
  const slab = bx(q5(0.95 * sc), 0.1, q5(0.7 * sc), SLAB, x - 0.15 * sc, 0.3 * sc, z + 0.2 * sc);
  slab.rotation.set(0.45, r() * 3, 0.25);
  g.add(slab);
  rebars(g, 2, x, 0.35 * sc, z, 0.55, r);
}

interface RuinUnit {
  /** Etendue le long de la bande. */
  z0: number;
  z1: number;
  /** Les places de demolition cote rue (z) : un poteau de beton debout en face, puis un tas. */
  spots: number[];
  /** Couleur de la facade sud (celle que voit la camera). */
  facade: number;
  /** Ouest, bloc nord : la place du passage de la porte frappe sa facade sud. */
  passage?: boolean;
}

/**
 * Plan de chaque terrain : des petites constructions en parpaings (atelier, garages) brulees, le long
 * de la bande (x 15,5 .. 18,4 depuis le centre). L'allee le long du mur du camp (x 13,4 .. 15,3)
 * reste libre, comme les ruelles de 1,6 m entre les blocs (on passe de l'allee a la rue) ; a
 * l'ouest, le passage de la porte (|z| < 3,4) aussi.
 */
const RUIN_U0 = 15.5;
const RUIN_U1 = 18.4;
const RUIN_WT = 0.24;
const RUIN_PLAN: Record<'east' | 'west', RuinUnit[]> = {
  east: [
    { z0: -10.3, z1: -4.2, spots: [-7.0], facade: BLOCK },
    { z0: -2.6, z1: 2.6, spots: [0], facade: BRICK },
    { z0: 4.2, z1: 10.3, spots: [7.0], facade: BLOCK },
  ],
  west: [
    { z0: -10.3, z1: -3.65, spots: [-7.0], facade: BLOCK, passage: true },
    { z0: 3.65, z1: 10.3, spots: [7.0], facade: BRICK },
  ],
};

/** Les quatre etats d'un terrain en ruine, et leurs cercles de collision (dans le rectangle du terrain). */
export function lotStages(side: 'east' | 'west', r: () => number): { stages: THREE.Object3D[]; solids: Circle[][] } {
  const s = side === 'east' ? 1 : -1;
  const def = CP.lots.find((l) => l.id === side)!;
  const rect = def.rect;
  const sx = s * 16.5;
  const st: THREE.Group[] = [0, 1, 2, 3].map(() => new THREE.Group());
  const sol: Circle[][] = [[], [], [], []];
  const circ = (k: number, x: number, z: number, rad: number) => sol[k]!.push({ x, z, r: rad, off: k !== 0 });
  const U0 = RUIN_U0;
  const U1 = RUIN_U1;
  const WT = RUIN_WT;
  const uc = (U0 + U1) / 2;
  const X = (u: number) => s * u;
  const xa = Math.min(X(U0), X(U1));
  const xb = Math.max(X(U0), X(U1));
  // Mur le long de z (a la distance u du centre).
  const wallZ = (g: THREE.Group, u: number, z0: number, z1: number, hs: number[], color: number, holes: Record<number, [number, number]> = {}) =>
    g.add(blockWall('z', z0, z1, X(u), hs, WT, color, holes));
  // Mur en travers (z fixe) : profil et trous donnes du cote du camp vers la rue.
  const wallX = (g: THREE.Group, z: number, hs: number[], color: number, holes: Record<number, [number, number]> = {}) => {
    if (s > 0) return g.add(blockWall('x', xa, xb, z, hs, WT, color, holes));
    const n = hs.length;
    const hr: Record<number, [number, number]> = {};
    for (const [i, v] of Object.entries(holes)) hr[n - 1 - +i] = v;
    return g.add(blockWall('x', xa, xb, z, [...hs].reverse(), WT, color, hr));
  };
  const jag = (n: number, lo: number, hi: number, cut = 0) => Array.from({ length: n }, () => {
    const h = lo + r() * (hi - lo);
    return h < cut ? 0 : Math.round(h * 20) / 20;
  });
  // Rangee de cercles sur l'emprise d'un bloc (le bloc entier est plein ; les bouts affleurent ses
  // murs, pour laisser libres l'allee du camp et les ruelles entre les blocs).
  const row = (k: number, z0: number, z1: number, rad: number) => {
    const a = z0 + rad;
    const b = z1 - rad;
    const n = Math.max(1, Math.ceil((b - a) / 1.5));
    for (let i = 0; i <= n; i++) circ(k, X(uc), a + ((b - a) * i) / n, rad);
  };

  const units = RUIN_PLAN[side];
  units.forEach((u, ui) => {
    const len = u.z1 - u.z0;
    const zc = (u.z0 + u.z1) / 2;
    const nS = Math.max(4, Math.round(len / 0.55));
    const wS = len / nS;
    const nearSpot = (z: number) => u.spots.some((sp) => Math.abs(z - sp) < wS * 0.9);
    // La dalle de toit effondree (etat 0), dans la moitie du bloc loin de la place.
    const sl = Math.min(2.2, len * 0.36);
    const far = u.passage ? -1 : u.spots[0]! > zc ? -1 : 1;
    const slz = zc + far * (len / 2 - WT - 0.1 - sl / 2);
    const sooty = SOOT_WALL;
    for (const k of [0, 1, 2]) {
      // Le sol de la piece, noirci (le contour du bloc se lit sur le sol clair) ; suie au sol.
      st[k]!.add(bx(q5(U1 - U0 + 0.1), 0.05, q5(len + 0.1), CHAR, X(uc), 0.025, zc));
      if (k < 2) st[k]!.add(bx(1.4, 0.012, 1.7, SCORCH, X(uc - 0.35), 0.056, zc - far * len * 0.18));
    }

    // ---- Etat 0 : murs debout, cretes dentelees, toit tombe en appui, porte brulee.
    {
      const g = st[0]!;
      // Mur de rue : un poteau de beton entier en face de chaque place, une breche ailleurs.
      const hs: number[] = [];
      let breach = -1;
      let bd = 0.3;
      for (let i = 1; i < nS - 2; i++) {
        const z = u.z0 + (i + 1) * wS;
        const d = Math.min(...u.spots.map((sp) => Math.abs(z - sp)), Math.abs(z - slz) - sl / 2 - 0.3);
        if (d > bd) { bd = d; breach = i; }
      }
      for (let i = 0; i < nS; i++) {
        const z = u.z0 + (i + 0.5) * wS;
        let h = i === 0 || i === nS - 1 ? 2.25 + r() * 0.25 : 0.9 + r() * 1.3;
        if (Math.abs(z - slz) < sl / 2 + 0.1) h = Math.max(h, 2.05);
        if (nearSpot(z)) h = 2.3;
        if (i === breach || i === breach + 1) h = 0.35 + r() * 0.2;
        hs.push(Math.round(h * 20) / 20);
      }
      const win = hs.findIndex((h, i) => h > 1.9 && i > 0 && i < nS - 1 && !nearSpot(u.z0 + (i + 0.5) * wS));
      wallZ(g, U1 - WT / 2, u.z0, u.z1, hs, BLOCK, win >= 0 ? { [win]: [0.95, 1.55] } : {});
      for (const sp of u.spots) {
        // Poteau et bout de poutre arraches (le T clair se lit d'en haut), fers a nu.
        g.add(bx(0.46, 2.4, 0.46, BLOCK_PALE, X(U1 - 0.23), 1.2, sp));
        g.add(bx(0.5, 0.36, 1.4, BLOCK_PALE, X(U1 - 0.25), 2.58, sp - 0.15));
        rebars(g, 2, X(U1 - 0.25), 2.76, sp - 0.85, 0.5, r);
        rebars(g, 2, X(U1 - 0.25), 2.76, sp + 0.55, 0.4, r);
        // Des blocs tombes au pied du poteau, cote rue : c'est la qu'on frappe.
        g.add(chunk(0.4, 0.22, 0.32, BLOCK, X(U1 - 0.15), 0.1, sp + 0.55, r), chunk(0.34, 0.2, 0.3, BLOCK_PALE, X(U1 - 0.15), 0.1, sp - 0.6, r));
      }
      // Cote camp : des moignons (on voit dans la ruine depuis l'allee).
      wallZ(g, U0 + WT / 2, u.z0, u.z1, jag(Math.max(4, Math.round(len / 0.8)), 0, 1.1, 0.3), sooty);
      // Mur du fond (sa face interieure, noircie, face a la camera), une fenetre crevee.
      wallX(g, u.z0 + WT / 2, [0.8 + r() * 0.4, 1.4 + r() * 0.4, 1.95, 2.3, 2.45], sooty, { 2: [1.0, 1.6] });
      rebars(g, 2, X(U1 - 0.35), 2.45, u.z0 + WT / 2, 0.45, r);
      // Facade sud : porte brulee (trou, linteau, suie au-dessus), cretes inegales.
      const fh = [1.3 + r() * 0.4, 2.3, 2.3, 1.9 + r() * 0.3, 2.45];
      wallX(g, u.z1 - WT / 2, fh, u.facade, { 1: [0, 1.95], 2: [0, 1.95] });
      const wX = (U1 - U0) / 5;
      g.add(bx(1.3, 0.7, 0.03, SCORCH, X(U0 + wX * 2), 1.95, u.z1 + 0.015));
      g.add(bx(1.15, 0.03, 0.05, SCORCH, X(U0 + wX * 2), 0.6, u.z1 + 0.015));
      rebars(g, 2, X(U1 - 0.3), 2.45, u.z1 - WT / 2, 0.45, r);
      // Porte calcinee tombee dans la piece.
      const door = bx(0.9, 0.05, 1.8, SCORCH, X(U0 + wX * 2), 0.09, u.z1 - 1.25);
      door.rotation.y = 0.2;
      g.add(door);
      // Cloison interieure a moitie tombee dans les longs blocs.
      if (len > 5) {
        const ch = jag(5, 0.5, 1.7);
        ch[1] = 0;
        wallX(g, zc, ch, BLOCK);
      }
      // La dalle du toit tombee : appuyee sur le mur de rue, l'autre bout au sol (cote camp).
      const roof = bx(2.95, 0.16, q5(sl), SLAB, X(uc), 1.15, slz);
      roof.rotation.z = s * 0.64;
      g.add(roof);
      for (const dz of [-0.5, 0.4]) g.add(bar(X(U0 + 0.3), 0.3, slz + dz, X(U0 - 0.05), 0.2, slz + dz + 0.15, 0.05, REBAR));
      rebars(g, 2, X(U1 - 0.25), 2.1, slz + sl * 0.3, 0.4, r);
      // Gravats au pied des murs.
      for (let i = 0; i < 4; i++) {
        const z = u.z0 + 0.6 + r() * (len - 1.2);
        g.add(chunk(0.3 + r() * 0.25, 0.2, 0.3 + r() * 0.2, i % 2 ? BLOCK : BRICK, X(U0 + 0.5 + r() * 1.8), 0.1, z, r));
      }
      row(0, u.z0, u.z1, 1.45);
    }

    // ---- Etat 1 : murs abattus, moignons a mi-hauteur, pans couches sur le sol.
    {
      const g = st[1]!;
      const hs = jag(nS, 0.35, 0.85).map((h, i) => (nearSpot(u.z0 + (i + 0.5) * wS) ? 1.1 : h));
      wallZ(g, U1 - WT / 2, u.z0, u.z1, hs, BLOCK);
      for (const sp of u.spots) {
        g.add(bx(0.44, 1.15, 0.44, BLOCK_PALE, X(U1 - 0.22), 0.575, sp));
        rebars(g, 3, X(U1 - 0.22), 1.15, sp, 0.5, r);
        g.add(chunk(0.45, 0.25, 0.35, BLOCK_PALE, X(U1 - 0.18), 0.12, sp + 0.6, r), chunk(0.4, 0.2, 0.3, BLOCK, X(U1 - 0.15), 0.1, sp - 0.55, r));
      }
      wallZ(g, U0 + WT / 2, u.z0, u.z1, jag(Math.max(4, Math.round(len / 0.9)), 0, 0.5, 0.25), sooty);
      wallX(g, u.z0 + WT / 2, [0.3, 0.55, 0.8, 1.0, 0.85], sooty);
      // Facade : une breche, mais jamais en face de la place du passage (on frappe un moignon, pas le vide).
      wallX(g, u.z1 - WT / 2, u.passage ? [0.6, 0.85, 0.7, 0, 0.9] : [0.6, 0, 0, 0.7, 0.9], u.facade);
      // Les pans tombes dans la piece : le haut du mur du fond, celui de la facade.
      const back = bx(2.3, 0.2, 1.3, sooty, X(uc), 0.32, u.z0 + 0.95);
      back.rotation.x = 0.3;
      const front = bx(2.2, 0.2, 1.2, u.facade, X(uc + 0.1), 0.3, u.z1 - 0.95);
      front.rotation.set(-0.3, 0.12, 0);
      g.add(back, front);
      // La dalle du toit a plat, de travers, ses fers a nu.
      const roof = bx(2.3, 0.16, 1.6, SLAB, X(uc - 0.1), 0.4, zc + far * 0.9);
      roof.rotation.set(0.1, far * 0.15, s * 0.22);
      const half = bx(1.3, 0.16, 1.0, SLAB, X(uc + 0.3), 0.3, zc - far * 0.7);
      half.rotation.set(-0.35, 0.5, s * 0.1);
      g.add(roof, half);
      rebars(g, 3, X(U0 + 0.5), 0.2, zc + far * 0.9, 0.4, r);
      for (let i = 0; i < 6; i++) {
        const z = u.z0 + 0.5 + r() * (len - 1.0);
        g.add(chunk(0.3 + r() * 0.3, 0.2 + r() * 0.1, 0.3 + r() * 0.25, [BLOCK, BRICK, BLOCK_PALE][i % 3]!, X(U0 + 0.4 + r() * 2.1), 0.12, z, r));
      }
      row(1, u.z0, u.z1, 1.4);
    }

    // ---- Etat 2 : des tas de gravats (un devant chaque place, un au fond du bloc).
    {
      const g = st[2]!;
      for (const sp of u.spots) {
        rubbleHeap(g, X(17.45), sp, 1.15, ui * 2 + 1, r);
        circ(2, X(17.45), sp, 0.95);
      }
      const bz = zc + far * (len / 2 - 1.2);
      rubbleHeap(g, X(16.4), bz, 1.0, ui * 2 + 2, r);
      circ(2, X(16.4), bz, 0.85);
      if (u.passage) {
        // La place du passage de la porte : un tas contre la facade, cote passage.
        rubbleHeap(g, X(16.6), u.z1 - 0.75, 0.9, 5, r);
        circ(2, X(16.6), u.z1 - 0.75, 0.8);
      }
      for (let i = 0; i < 3; i++) g.add(chunk(0.28, 0.16, 0.24, i % 2 ? BRICK : BLOCK, X(U0 + 0.3 + r() * 2.2), 0.08, u.z0 + 0.5 + r() * (len - 1), r));
    }
  });
  // Etat 3 : la dalle balayee, nette (le terrain est pret pour l'agrandissement du Refuge).
  const slab = new THREE.Group();
  slab.add(bx(rect.x1 - rect.x0 - 0.4, 0.012, rect.z1 - rect.z0 - 0.4, CONCRETE, (rect.x0 + rect.x1) / 2, 0.024, (rect.z0 + rect.z1) / 2));
  for (const z of [-6.5, 0.5, 7.0]) slab.add(bx(0.06, 0.006, 3.2, mixHex(CONCRETE, 0x000000, 0.2), sx, 0.033, z));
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
