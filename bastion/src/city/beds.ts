// Ville : les bacs potagers du Refuge et les serres de la cour de l'hopital, en cinq
// aspects, et leurs ruines. Plus un petit kit de pieces a bas cout (boites et cylindres
// simples, prismes de tente, arceaux) partage avec city/buildings.ts : les modeles de la
// ville tiennent dans 2 400 triangles par aspect.
// Un bac = UN maillage (cadre, terre et couverture fusionnes) ; les plantes sont a part
// (resources.ts) et poussent a la hauteur de la terre de chaque aspect (BED_BASE).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeColored } from '../bake';
import { mat, mixHex, rng } from '../kit';

// ---------------------------------------------------------------- teintes

export const OLV = 0x5a6e3a;
export const OLV2 = 0x46562e;
export const KHK = 0x8a8a5a;
export const BAG = 0xc9b48a;
export const CNV = 0xe8e2d4;
export const YEL = 0xf2c14e;
export const RED = 0xd94c3a;
export const STEEL = 0x5e646a;
export const DARK = 0x3a3d40;
export const BLACK = 0x2b2b2b;
export const TYRE = 0x262626;
export const CONC = 0xb9b1a3;
export const CONC2 = 0x8f877a;
export const WHITE = 0xf0ece0;
export const GALV = 0xa9b2b6;
export const RUST = 0xb8653a;
export const RUST2 = 0x8a4526;
export const PALLET = 0xc8a878;
export const BOARD = 0xb07a48;
export const BLUE = 0x3f6a8a;
/** Croix medicale : verte, jamais rouge. */
export const CROSS = 0x3f9a4a;
const SOIL = 0x5a3a24;
const SOIL2 = 0x6e4a2e;
const FILM = 0xdfe6dc;
const WEED = [0x6f7f42, 0x8a8a4e, 0x5d6e38];

// ---------------------------------------------------------------- petit kit a bas cout

type O = THREE.Object3D;
const GEO = new Map<string, THREE.BufferGeometry>();
function geo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = GEO.get(key);
  if (!g) {
    g = make();
    GEO.set(key, g);
  }
  return g;
}

/** Maillage d'un materiau partage (fusionnable) ou d'un materiau donne (lumineux). */
export function mk(g: THREE.BufferGeometry, c: number | THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(g, typeof c === 'number' ? mat(c) : c);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Boite simple (12 triangles), centree. */
export function bx(w: number, h: number, d: number, c: number | THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  return mk(geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), c, x, y, z);
}

/** Boite posee : base a y0. */
export function bb(w: number, h: number, d: number, c: number | THREE.Material, x: number, y0: number, z: number): THREE.Mesh {
  return bx(w, h, d, c, x, y0 + h / 2, z);
}

/** Cylindre vertical (rt en haut, r en bas), base a y0. */
export function cy(r: number, h: number, c: number | THREE.Material, x: number, y0: number, z: number, seg = 8, rt = r): THREE.Mesh {
  const m = mk(geo(`c${rt},${r},${h},${seg}`, () => new THREE.CylinderGeometry(rt, r, h, seg, 1)), c, x, y0 + h / 2, z);
  if (Math.max(r, rt) <= 0.08) m.userData.thin = true;
  return m;
}

/** Cylindre couche le long de x, centre. */
export function cx(r: number, len: number, c: number | THREE.Material, x: number, y: number, z: number, seg = 8): THREE.Mesh {
  const m = mk(geo(`c${r},${r},${len},${seg}`, () => new THREE.CylinderGeometry(r, r, len, seg, 1)), c, x, y, z);
  m.rotation.z = Math.PI / 2;
  return m;
}

/** Cylindre couche le long de z, centre. */
export function cz(r: number, len: number, c: number | THREE.Material, x: number, y: number, z: number, seg = 8): THREE.Mesh {
  const m = mk(geo(`c${r},${r},${len},${seg}`, () => new THREE.CylinderGeometry(r, r, len, seg, 1)), c, x, y, z);
  m.rotation.x = Math.PI / 2;
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
const tv = new THREE.Vector3();
/** Barre (tube fin) entre deux points : poteau incline, hauban, montant. */
export function bar(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, r: number, c: number | THREE.Material, seg = 4): THREE.Mesh {
  tv.set(x2 - x1, y2 - y1, z2 - z1);
  const len = tv.length();
  const m = mk(geo(`c${r},${r},${len.toFixed(3)},${seg}`, () => new THREE.CylinderGeometry(r, r, len, seg, 1)), c, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
  m.quaternion.setFromUnitVectors(UP, tv.normalize());
  if (r <= 0.08) m.userData.thin = true;
  return m;
}

/** Galet / tas (icosaedre, 20 triangles), mis a l'echelle. */
export function ico(r: number, c: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const m = mk(geo(`i${r}`, () => new THREE.IcosahedronGeometry(r, 0)), c, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

/** Demi-sphere (dome de tente), base a y0. */
export function dome(r: number, c: number, x: number, y0: number, z: number, sy = 1): THREE.Mesh {
  const m = mk(geo(`d${r}`, () => new THREE.SphereGeometry(r, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2)), c, x, y0, z);
  m.scale.y = sy;
  return m;
}

/** Tore (rouleau de fil, pneu couche), dans le plan XY. */
export function ring(R: number, t: number, c: number, x: number, y: number, z: number, tub = 10, rad = 4): THREE.Mesh {
  return mk(geo(`t${R},${t},${tub},${rad}`, () => new THREE.TorusGeometry(R, t, rad, tub)), c, x, y, z);
}

/** Arceau : demi-tore debout dans le plan XY (de x = -R a x = R), pied a y0. */
export function hoop(R: number, t: number, c: number, x: number, y0: number, z: number, ry = 0): THREE.Mesh {
  const m = mk(geo(`h${R},${t}`, () => new THREE.TorusGeometry(R, t, 3, 8, Math.PI)), c, x, y0, z);
  m.rotation.y = ry;
  return m;
}

/** Anneau plat au sol (marquage peint), a la hauteur y. */
export function flatRing(r0: number, r1: number, c: number, x: number, y: number, z: number, seg = 24): THREE.Mesh {
  const m = mk(geo(`fr${r0},${r1},${seg}`, () => new THREE.RingGeometry(r0, r1, seg).rotateX(-Math.PI / 2)), c, x, y, z);
  m.castShadow = false;
  return m;
}

/**
 * Solide convexe a partir de triangles en vrac : chaque face est remise a l'endroit par
 * rapport au centre (on construit sans se soucier du sens), normales de facettes.
 */
function convex(pos: number[], cx0: number, cy0: number, cz0: number): THREE.BufferGeometry {
  for (let t = 0; t < pos.length; t += 9) {
    const ax = pos[t]!, ay = pos[t + 1]!, az = pos[t + 2]!;
    const ux = pos[t + 3]! - ax, uy = pos[t + 4]! - ay, uz = pos[t + 5]! - az;
    const vx = pos[t + 6]! - ax, vy = pos[t + 7]! - ay, vz = pos[t + 8]! - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + pos[t + 3]! + pos[t + 6]!) / 3 - cx0;
    const my = (ay + pos[t + 4]! + pos[t + 7]!) / 3 - cy0;
    const mz = (az + pos[t + 5]! + pos[t + 8]!) / 3 - cz0;
    if (nx * mx + ny * my + nz * mz < 0) {
      for (let k = 0; k < 3; k++) {
        const s = pos[t + 3 + k]!;
        pos[t + 3 + k] = pos[t + 6 + k]!;
        pos[t + 6 + k] = s;
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Prisme couche le long de x (longueur L) : profil convexe [z, y] (tente canadienne, toit a
 * deux pans, tremie). Base du profil en y = 0.
 */
export function prismX(L: number, prof: [number, number][], c: number | THREE.Material, x: number, y0: number, z: number): THREE.Mesh {
  const key = `px${L},${prof.map((p) => p.join(',')).join(';')}`;
  const g = geo(key, () => {
    const pos: number[] = [];
    const n = prof.length;
    let my = 0, mz = 0;
    for (const [pz, py] of prof) { my += py / n; mz += pz / n; }
    for (let i = 0; i < n; i++) {
      const [z1, y1] = prof[i]!;
      const [z2, y2] = prof[(i + 1) % n]!;
      pos.push(-L / 2, y1, z1, L / 2, y1, z1, L / 2, y2, z2, -L / 2, y1, z1, L / 2, y2, z2, -L / 2, y2, z2);
    }
    for (const s of [-1, 1]) {
      for (let i = 1; i < n - 1; i++) {
        pos.push((s * L) / 2, prof[0]![1], prof[0]![0], (s * L) / 2, prof[i]![1], prof[i]![0], (s * L) / 2, prof[i + 1]![1], prof[i + 1]![0]);
      }
    }
    return convex(pos, 0, my, mz);
  });
  return mk(g, c, x, y0, z);
}

/** Toile de tente : murs droits (hauteur hw) puis deux pans jusqu'au faitage (h), largeur w. */
export function tentProf(w: number, hw: number, h: number): [number, number][] {
  return [[-w / 2, 0], [w / 2, 0], [w / 2, hw], [0, h], [-w / 2, hw]];
}

/** Groupe de pieces ; `at` le place et l'oriente. */
export function G(...k: O[]): THREE.Group {
  const g = new THREE.Group();
  for (const c of k) g.add(c);
  return g;
}

export function at<T extends O>(o: T, x: number, y: number, z: number, ry = 0): T {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
}

export function rot<T extends O>(o: T, x: number, y = 0, z = 0): T {
  o.rotation.set(x, y, z);
  return o;
}

/**
 * Regroupe des pieces placees en coordonnees du batiment ; l'origine du groupe est mise a
 * la hauteur y (la restauration remonte les morceaux du bas vers le haut, selon cette hauteur).
 */
export function part(y: number, ...kids: O[]): THREE.Group {
  const g = new THREE.Group();
  g.position.y = y;
  for (const k of kids) {
    k.position.y -= y;
    g.add(k);
  }
  return g;
}

/**
 * Fusionne des maillages d'un meme materiau (non partage : fenetres, lampes) en un seul :
 * un appel de dessin pour toutes les lampes d'un batiment.
 */
export function fuse(parts: THREE.Mesh[], material: THREE.Material): THREE.Mesh {
  const geos = parts.map((p) => {
    p.updateMatrix();
    const g = p.geometry.clone();
    for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
    if (!g.index) {
      const c = g.attributes.position!.count;
      g.setIndex(Array.from({ length: c }, (_, i) => i));
    }
    g.applyMatrix4(p.matrix);
    return g;
  });
  const merged = mergeGeometries(geos, false)!;
  for (const g of geos) g.dispose();
  merged.computeBoundingSphere();
  const m = new THREE.Mesh(merged, material);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

// ---------------------------------------------------------------- pieces composees

/** Palette : plateau de lattes et trois traverses (y0 = sol). */
export function pallet(x: number, y0: number, z: number, ry = 0, c = PALLET): THREE.Group {
  const k = mixHex(c, 0x000000, 0.25);
  return at(G(bb(1.2, 0.03, 0.8, c, 0, 0.11, 0), ...[-0.35, 0, 0.35].map((dz) => bb(1.2, 0.11, 0.1, k, 0, 0, dz))), x, y0, z, ry);
}

/** Caisse militaire : corps et bandeau sombre (24 triangles). */
export function mcrate(w: number, h: number, d: number, c: number, x: number, y0: number, z: number, ry = 0): THREE.Group {
  return at(G(bb(w, h, d, c, 0, 0, 0), bb(w + 0.02, 0.06, d + 0.02, mixHex(c, 0x000000, 0.3), 0, h * 0.72, 0)), x, y0, z, ry);
}

/** Fut a huit pans et son bourrelet. */
export function drum8(c: number, x: number, y0: number, z: number): THREE.Group {
  return G(cy(0.29, 0.88, c, x, y0, z), cy(0.305, 0.05, mixHex(c, 0x000000, 0.2), x, y0 + 0.42, z));
}

/** Jerrycan. */
export function jerry(c: number, x: number, y0: number, z: number, ry = 0): THREE.Group {
  return at(G(bb(0.34, 0.44, 0.16, c, 0, 0, 0), bb(0.18, 0.05, 0.06, mixHex(c, 0x000000, 0.3), -0.04, 0.44, 0)), x, y0, z, ry);
}

/** Rangee de sacs de sable (le long de x), `rows` rangs decales. */
export function bagRow(len: number, rows: number, x: number, y0: number, z: number, ry = 0, seed = 3): THREE.Group {
  const r = rng(seed);
  const g = new THREE.Group();
  const per = Math.max(1, Math.round(len / 0.6));
  const step = len / per;
  const tones = [BAG, 0xb8a276, 0xa8956a, 0xd8c08e];
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? step / 2 : 0;
    for (let i = 0; i < per - (y % 2); i++) {
      const b = bb(step - 0.03, 0.22, 0.4, tones[Math.floor(r() * tones.length)]!, -len / 2 + step / 2 + off + i * step, y * 0.21, (r() - 0.5) * 0.04);
      b.rotation.y = (r() - 0.5) * 0.08;
      g.add(b);
    }
  }
  return at(g, x, y0, z, ry);
}

/** Roue : pneu (cylindre couche le long de z) et moyeu. */
export function wheel(r: number, w: number, x: number, y: number, z: number, hub = DARK): THREE.Group {
  return G(cz(r, w, TYRE, x, y, z, 8), cz(r * 0.5, w + 0.04, hub, x, y, z, 6));
}

/** Table pliante : plateau et pieds fins (sous 1 m). */
export function trestle(L: number, D: number, H: number, top: number, x: number, z: number): THREE.Group {
  const g = G(bb(L, 0.05, D, top, 0, H - 0.05, 0));
  for (const sx of [-1, 1]) {
    g.add(bar(sx * (L / 2 - 0.12), 0, -D / 2 + 0.05, sx * (L / 2 - 0.12), H - 0.05, D / 2 - 0.05, 0.025, DARK));
    g.add(bar(sx * (L / 2 - 0.12), 0, D / 2 - 0.05, sx * (L / 2 - 0.12), H - 0.05, -D / 2 + 0.05, 0.025, DARK));
  }
  return at(g, x, 0, z);
}

/** Tente de toile a murs droits (le long de x), base a y0. */
export function tent(L: number, w: number, hw: number, h: number, c: number, x: number, y0: number, z: number): THREE.Mesh {
  return prismX(L, tentProf(w, hw, h), c, x, y0, z);
}

/** Herbes folles (petites touffes). */
export function tufts(g: THREE.Group, n: number, w: number, d: number, seed: number, y = 0): void {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const t = cy(0.09 + r() * 0.05, 0.22 + r() * 0.12, WEED[i % 3]!, (r() - 0.5) * w, y, (r() - 0.5) * d, 4, 0.01);
    t.rotation.set((r() - 0.5) * 0.4, r() * 3, (r() - 0.5) * 0.4);
    g.add(t);
  }
}

// ---------------------------------------------------------------- les bacs et les serres

/** Hauteur de la terre (base des plantes) : identique a resources.ts (BED_BASE). */
const BASE = [0.16, 0.26, 0.44, 0.62, 0.62];

function plantXZ(w: number, d: number, cols: number, rows: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    out.push([(j - (cols - 1) / 2) * ((w - 0.5) / Math.max(1, cols - 1)), (i - (rows - 1) / 2) * ((d - 0.5) / Math.max(1, rows - 1))]);
  }
  return out;
}

/** Un bac du Refuge (2,8 x 2). */
function planter(w: number, d: number, cols: number, rows: number, st: number, kind: 'carrot' | 'tomato'): THREE.Group {
  const g = new THREE.Group();
  const top = BASE[st - 1]!;
  const tag = kind === 'tomato' ? RED : 0xf08a2a;
  if (st === 1) {
    // Pneus remplis de terre, un sous chaque plant.
    for (const [px, pz] of plantXZ(w, d, cols, rows)) {
      g.add(rot(ring(0.27, 0.09, TYRE, px, 0.09, pz, 8, 4), Math.PI / 2));
      g.add(cy(0.22, top - 0.02, SOIL, px, 0.02, pz, 8));
    }
    g.add(bb(0.04, 0.5, 0.04, DARK, w / 2 - 0.1, 0, d / 2 - 0.1), bb(0.18, 0.12, 0.02, tag, w / 2 - 0.1, 0.42, d / 2 - 0.08));
    return g;
  }
  if (st === 2) {
    // Bacs de palettes : lattes debout autour, terre au ras.
    for (const s of [-1, 1]) {
      g.add(bb(w, 0.3, 0.06, PALLET, 0, 0, s * (d / 2 - 0.03)), bb(0.06, 0.3, d - 0.12, mixHex(PALLET, 0x000000, 0.12), s * (w / 2 - 0.03), 0, 0));
      g.add(bb(0.1, 0.32, 0.1, mixHex(PALLET, 0x000000, 0.3), s * (w / 2 - 0.05), 0, d / 2 - 0.05), bb(0.1, 0.32, 0.1, mixHex(PALLET, 0x000000, 0.3), s * (w / 2 - 0.05), 0, -d / 2 + 0.05));
    }
    g.add(bb(w - 0.12, top - 0.02, d - 0.12, SOIL, 0, 0, 0));
    g.add(bb(0.04, 0.6, 0.04, DARK, w / 2 - 0.15, 0, d / 2 - 0.15), bb(0.18, 0.12, 0.02, tag, w / 2 - 0.15, 0.5, d / 2 - 0.13));
    return g;
  }
  if (st === 3) {
    // Bacs de chantier : deux grands sacs a gravats remplis de terre, sangles aux coins.
    for (const s of [-1, 1]) {
      const cxp = (s * w) / 4;
      g.add(bb(w / 2 - 0.06, top, d - 0.04, 0xe6e2d6, cxp, 0, 0), bb(w / 2 - 0.16, 0.02, d - 0.14, SOIL2, cxp, top - 0.01, 0));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bb(0.06, 0.16, 0.06, 0x3f6a8a, cxp + sx * (w / 4 - 0.08), top, sz * (d / 2 - 0.07)));
    }
    g.add(bb(0.04, 0.8, 0.04, DARK, w / 2 - 0.12, 0, d / 2 + 0.06), bb(0.18, 0.12, 0.02, tag, w / 2 - 0.12, 0.7, d / 2 + 0.08));
    return g;
  }
  // Bacs sureleves en goutte-a-goutte : caisson sur pieds, tuyau, cuve perchee dans un coin.
  g.add(bb(w, 0.34, d, 0x6f7a4a, 0, top - 0.34, 0), bb(w - 0.14, 0.02, d - 0.14, SOIL2, 0, top - 0.01, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bb(0.12, top - 0.3, 0.12, DARK, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08)));
  g.add(cx(0.03, w - 0.3, BLUE, 0, top + 0.04, -d / 2 + 0.2, 6), cx(0.03, w - 0.3, BLUE, 0, top + 0.04, d / 2 - 0.2, 6));
  const tx = -w / 2 + 0.12;
  const tz = -d / 2 + 0.12;
  g.add(cy(0.04, 0.8, DARK, tx, top, tz, 6), cy(0.22, 0.36, 0x3f78a8, tx, top + 0.8, tz, 8));
  if (st === 5) {
    // Tunnel de culture : arceaux, filieres et film roule sur les cotes (les plants restent visibles).
    const H = 1.75 - top;
    for (const ax of [-w / 2 + 0.1, 0, w / 2 - 0.1]) {
      const h = hoop(d / 2, 0.025, GALV, ax, top, 0, Math.PI / 2);
      h.scale.y = H / (d / 2);
      g.add(h);
    }
    g.add(cx(0.03, w, GALV, 0, top + H, 0, 4));
    for (const s of [-1, 1]) g.add(cx(0.07, w - 0.05, FILM, 0, top + 0.1, s * (d / 2 - 0.02), 6));
    g.add(bb(w - 0.2, 0.02, 0.5, FILM, 0, top + H - 0.04, -0.15));
  }
  return g;
}

/** Une serre de la cour de l'hopital (4,4 x 3). */
function greenhouse(w: number, d: number, st: number): THREE.Group {
  const g = new THREE.Group();
  const top = BASE[st - 1]!;
  if (st === 1) {
    // Baches sur arceaux : terre retournee, arceaux bas, une bache tiree sur la moitie nord.
    g.add(bb(w, top, d, SOIL, 0, 0, 0));
    for (let i = 0; i < 4; i++) {
      const h = hoop(d / 2 - 0.1, 0.02, GALV, -w / 2 + 0.3 + i * ((w - 0.6) / 3), top, 0, Math.PI / 2);
      h.scale.y = 0.55;
      g.add(h);
    }
    const t = bb(w - 0.5, 0.03, d / 2, 0x4f7f8a, 0.1, top + 0.68, -d / 4);
    t.rotation.x = 0.25;
    g.add(t, bb(0.9, 0.15, 0.6, 0x4f7f8a, w / 2 - 0.5, top, d / 2 - 0.35));
    return g;
  }
  // Allees de terre (deux planches de culture) et bordures.
  const soil = st === 2 ? SOIL : SOIL2;
  g.add(bb(w, 0.04, d, CONC2, 0, 0, 0));
  if (st <= 3) {
    g.add(bb(w - 0.1, top, d - 0.1, soil, 0, 0, 0));
    for (const s of [-1, 1]) g.add(bb(w, top + 0.04, 0.08, st === 2 ? PALLET : BOARD, 0, 0, s * (d / 2 - 0.04)));
  } else {
    // Hydroponie : gouttieres blanches sur treteaux, cuve de solution.
    for (let i = 0; i < 5; i++) {
      const z = -d / 2 + 0.3 + i * ((d - 0.6) / 4);
      g.add(bb(w - 0.3, 0.12, 0.22, WHITE, 0, top - 0.12, z));
    }
    for (const sx of [-1, 1]) g.add(bb(0.08, top - 0.12, d - 0.4, DARK, sx * (w / 2 - 0.3), 0, 0));
    g.add(cy(0.3, 0.6, BLUE, w / 2 - 0.05, 0, -d / 2 + 0.05, 8));
  }
  const H = st === 2 ? 2.3 : st === 3 ? 2.7 : st === 4 ? 3.0 : 3.4;
  if (st === 2) {
    // Tunnel plastique : grands arceaux, film roule sur les cotes, pignons a cadre.
    for (let i = 0; i < 5; i++) {
      const h = hoop(d / 2, 0.03, GALV, -w / 2 + 0.1 + i * ((w - 0.2) / 4), 0, 0, Math.PI / 2);
      h.scale.y = H / (d / 2);
      g.add(h);
    }
    g.add(cx(0.035, w, GALV, 0, H, 0, 4));
    for (const s of [-1, 1]) g.add(cx(0.09, w, FILM, 0, 0.4, s * (d / 2 - 0.05), 6));
    g.add(bb(w - 0.2, 0.02, 0.8, FILM, 0, H - 0.06, -0.3));
    return g;
  }
  // Serre a ossature : poteaux, chevrons, faitage ; la couverture reste roulee (plants visibles).
  const fw = w / 2 - 0.05;
  const fd = d / 2 - 0.05;
  const eave = H - 0.6;
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) {
    g.add(bar(sx * fw, 0, sz * fd, sx * fw, eave, sz * fd, 0.04, WHITE));
    g.add(bar(sx * fw, eave, sz * fd, sx * fw, H, 0, 0.035, WHITE));
  }
  for (const sz of [-1, 1]) g.add(bar(-fw, eave, sz * fd, fw, eave, sz * fd, 0.035, WHITE));
  g.add(bar(-fw, H, 0, fw, H, 0, 0.04, WHITE));
  // Ombriere sur le pan nord, film roule au bas du pan sud.
  const shade = bb(w - 0.2, 0.02, fd, st === 5 ? 0x3f5a4a : 0x5a7a5a, 0, 0, 0);
  shade.position.set(0, (eave + H) / 2, -fd / 2);
  shade.rotation.x = Math.atan2(0.6, fd);
  g.add(shade, cx(0.08, w - 0.2, FILM, 0, eave + 0.05, fd - 0.05, 6));
  if (st >= 3) {
    // Rampes de lampes de culture sous le faitage (teinte claire : la serre « eclairee »).
    for (const s of [-0.5, 0.5]) g.add(bb(w - 0.6, 0.06, 0.12, 0xf3e6c0, 0, eave - 0.1, s * fd));
  }
  if (st === 5) {
    // Serre verticale : etageres de culture contre le pignon nord, bacs empiles.
    for (const sx of [-1, 1]) g.add(bar(sx * 1.6, 0, -fd + 0.15, sx * 1.6, 3.2, -fd + 0.15, 0.035, DARK));
    for (const y of [1.2, 1.9, 2.6]) g.add(bb(3.3, 0.14, 0.26, WHITE, 0, y, -fd + 0.15), bb(3.1, 0.12, 0.2, 0x5d8a3a, 0, y + 0.14, -fd + 0.15));
  }
  return g;
}

/**
 * Decor d'un bac de la ville (2,8 x 2 : bac du Refuge ; 4,4 x 3 : serre de l'hopital), aspect
 * 1 a 5 : UN maillage. L'ombre n'est projetee que par le tunnel et les serres.
 */
export function cityBedDeco(w: number, d: number, cols: number, rows: number, stage: number, kind: 'carrot' | 'tomato'): THREE.Group {
  const st = Math.max(1, Math.min(5, Math.round(stage)));
  const big = w > 3.5;
  const out = mergeColored(big ? greenhouse(w, d, st) : planter(w, d, cols, rows, st, kind), 0.04);
  const cast = big ? st >= 2 : st === 5;
  out.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = cast;
      o.receiveShadow = true;
    }
  });
  out.name = 'city-bed-deco';
  return out;
}

// ---------------------------------------------------------------- ruines des bacs et des serres

/** Ruine d'un bac : pneus renverses, lattes cassees, terre seche, herbes folles. */
export function planterRuin(w: number, d: number, seed: number): THREE.Group {
  const r = rng(seed);
  const g = new THREE.Group();
  g.add(bb(w - 0.3, 0.05, d - 0.3, 0x7a5a3a, 0, 0, 0));
  for (let i = 0; i < 3; i++) {
    const t = ring(0.27, 0.09, TYRE, (r() - 0.5) * (w - 0.8), 0.1, (r() - 0.5) * (d - 0.8), 8, 4);
    t.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.6, 0, r() * 3);
    g.add(t);
  }
  for (let i = 0; i < 4; i++) {
    const b = bb(1.0 + r() * 0.5, 0.04, 0.12, PALLET, (r() - 0.5) * (w - 1.2), 0.04, (r() - 0.5) * (d - 0.6));
    b.rotation.set(0, r() * 3, (r() - 0.5) * 0.2);
    g.add(b);
  }
  tufts(g, 8, w - 0.4, d - 0.4, seed + 1);
  return g;
}

/** Ruine d'une serre : arceaux tordus a terre, film arrache, caisses, herbes. */
export function greenhouseRuin(w: number, d: number, seed: number): THREE.Group {
  const r = rng(seed);
  const g = new THREE.Group();
  g.add(bb(w, 0.05, d, 0x7a5a3a, 0, 0, 0));
  for (let i = 0; i < 3; i++) {
    // Arceau tombe sur le flanc (dans le plan YZ, puis couche vers +x).
    const h = hoop(d / 2 - 0.2, 0.03, GALV, -w / 2 + 0.2 + i * (w / 3), 0.05, 0);
    h.rotation.order = 'ZYX';
    h.rotation.set(0, Math.PI / 2, -(1.2 + r() * 0.2));
    g.add(h);
  }
  for (let i = 0; i < 3; i++) {
    const f = bb(1.0 + r() * 0.6, 0.03, 0.7 + r() * 0.3, FILM, (r() - 0.5) * (w - 2.2), 0.05 + i * 0.01, (r() - 0.5) * (d - 1.8));
    f.rotation.set((r() - 0.5) * 0.2, (r() - 0.5) * 0.8, (r() - 0.5) * 0.2);
    g.add(f);
  }
  g.add(mcrate(0.5, 0.4, 0.4, PALLET, w / 2 - 0.5, 0, d / 2 - 0.5, 0.4));
  tufts(g, 12, w - 0.4, d - 0.4, seed + 2);
  return g;
}
