// Grillages de la ville : un panneau a mailles (texture a trous, 2 triangles), des poteaux
// d'acier, une lisse haute, et pour les clotures militaires un bavolet de barbele et un
// rouleau de concertina (cylindre ouvert a texture). Tout se fusionne par materiau.

import * as THREE from 'three';
import { C as KC, blob, box, cyl, group, mat, mesh as kmesh, mixHex, plank, rbox, rng, torus, vgrad } from '../kit';
import { jersey } from '../props';

/**
 * Texture de grillage (losanges). Les niveaux de mipmap sont dessines a la main : les fils
 * gardent la meme epaisseur en pixels a chaque niveau, donc le grillage ne s'efface pas au
 * loin (il devient un voile gris, comme un vrai grillage vu de loin).
 */
function meshCanvas(size: number, cells: number, wire: number, stroke: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  if (size <= 4) {
    g.fillStyle = stroke;
    g.globalAlpha = 0.62;
    g.fillRect(0, 0, size, size);
    return c;
  }
  g.strokeStyle = stroke;
  g.lineWidth = wire;
  g.lineCap = 'round';
  const step = size / cells;
  for (let i = -cells; i <= cells * 2; i++) {
    g.beginPath();
    g.moveTo(i * step, 0);
    g.lineTo(i * step + size, size);
    g.stroke();
    g.beginPath();
    g.moveTo(i * step, size);
    g.lineTo(i * step + size, 0);
    g.stroke();
  }
  return c;
}

const texCache = new Map<string, THREE.Texture>();
function mipTexture(key: string, draw: (size: number) => HTMLCanvasElement): THREE.Texture {
  let t = texCache.get(key);
  if (t) return t;
  const levels: HTMLCanvasElement[] = [];
  for (let s = 128; s >= 1; s = Math.floor(s / 2)) levels.push(draw(s));
  t = new THREE.Texture(levels[0]);
  t.mipmaps = levels;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 2;
  t.needsUpdate = true;
  texCache.set(key, t);
  return t;
}

/** Grillage a losanges : 4 mailles par metre (stylise, lisible de haut). */
export function chainTexture(): THREE.Texture {
  return mipTexture('chain', (s) => meshCanvas(s, 4, Math.max(1.4, s / 34), '#d8dcde'));
}

/** Concertina : des boucles qui se croisent sur un cylindre deroule. */
export function coilTexture(): THREE.Texture {
  return mipTexture('coil', (s) => {
    const c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d')!;
    if (s <= 4) {
      g.fillStyle = '#cfd4d6';
      g.globalAlpha = 0.6;
      g.fillRect(0, 0, s, s);
      return c;
    }
    g.strokeStyle = '#cfd4d6';
    g.lineWidth = Math.max(1.2, s / 40);
    for (let i = -2; i <= 4; i++) {
      g.beginPath();
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const x = u * s;
        const y = ((i + u) / 2) * s + Math.sin(u * Math.PI * 2) * s * 0.08;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.beginPath();
      for (let k = 0; k <= 16; k++) {
        const u = k / 16;
        const x = u * s;
        const y = ((i - u) / 2) * s + s - Math.sin(u * Math.PI * 2) * s * 0.08;
        if (k === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    return c;
  });
}

const matCache = new Map<number, THREE.MeshLambertMaterial>();
/** Materiau du grillage (teinte : galvanise, vert, rouille). */
export function chainMat(tint = 0xffffff): THREE.MeshLambertMaterial {
  let m = matCache.get(tint);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color: tint, map: chainTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
    m.userData.chain = true;
    matCache.set(tint, m);
  }
  return m;
}
let _coilMat: THREE.MeshLambertMaterial | null = null;
export function coilMat(): THREE.MeshLambertMaterial {
  if (!_coilMat) _coilMat = new THREE.MeshLambertMaterial({ color: 0xffffff, map: coilTexture(), alphaTest: 0.5, side: THREE.DoubleSide });
  return _coilMat;
}

/**
 * Un panneau de grillage de longueur `len` (le long de x local, centre en 0) et de hauteur h,
 * du sol (y0) vers le haut. Coordonnees de texture en metres : la maille ne s'etire jamais.
 */
export function chainPanel(len: number, h: number, tint = 0xffffff, y0 = 0.06): THREE.Mesh {
  const g = new THREE.PlaneGeometry(len, h);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * h);
  const m = new THREE.Mesh(g, chainMat(tint));
  m.position.y = y0 + h / 2;
  m.castShadow = false;
  m.receiveShadow = true;
  return m;
}

/** Rouleau de concertina de longueur len, couche le long de x local. */
export function coilRoll(len: number, rad = 0.32): THREE.Mesh {
  const g = new THREE.CylinderGeometry(rad, rad, len, 10, 1, true);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * len * 1.6);
  const m = new THREE.Mesh(g, coilMat());
  m.rotation.z = Math.PI / 2;
  m.castShadow = false;
  return m;
}

/**
 * Une cloture de grillage de (x1, z1) a (x2, z2) : poteaux d'acier tous les 2,4 m, lisse
 * haute, panneau de mailles. Renvoie un groupe en coordonnees du monde.
 */
export function chainFence(x1: number, z1: number, x2: number, z2: number, h: number, postColor = 0x7d8790, tint = 0xffffff): THREE.Group {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const ang = Math.atan2(z2 - z1, x2 - x1);
  const g = new THREE.Group();
  const n = Math.max(1, Math.round(len / 2.4));
  for (let i = 0; i <= n; i++) {
    const t = -len / 2 + (i / n) * len;
    g.add(cyl(0.045, 0.05, h + 0.1, postColor, 6, t, (h + 0.1) / 2, 0));
  }
  const rail = cyl(0.035, 0.035, len, postColor, 6, 0, h, 0);
  rail.rotation.z = Math.PI / 2;
  g.add(rail);
  g.add(box(len, 0.03, 0.03, postColor, 0, 0.12, 0));
  g.add(chainPanel(len, h - 0.06, tint));
  g.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
  g.rotation.y = -ang;
  return group(g);
}

// ================================================================ l'enceinte du Refuge


/**
 * Un panneau a texture de l'enceinte (grillage ou concertina), en coordonnees du troncon :
 * x le long du mur, y vers le haut, z vers l'interieur du camp. `tilt` : bascule autour de
 * l'axe x, pivot en (py, z) (vers l'interieur si positif). Le Refuge les rassemble tous en
 * un seul maillage par materiau (palisade.ts).
 */
export interface PanelSpec {
  kind: 'chain' | 'coil';
  x0: number; x1: number; y0: number; y1: number; z: number;
  tilt?: number; py?: number; pz?: number;
  /** Concertina : rayon (y0 = hauteur de l'axe). */
  r?: number;
}
export interface FenceState { g: THREE.Group; specs: PanelSpec[] }

/** Les six paliers de l'enceinte du Refuge (meme solidite que la vallee, reparation en materiaux de la ville). */
export const CITY_TIERS = [
  { name: 'Grillage de chantier', icon: '🚧', item: 'wire', mul: 1 },
  { name: 'Grillage barbelé', icon: '🔗', item: 'mesh', mul: 1.8 },
  { name: 'Sacs de gravats', icon: '🪨', item: 'stone', mul: 3 },
  { name: 'Gabions', icon: '🧺', item: 'stone', mul: 3.6 },
  { name: 'Murs en T', icon: '🧱', item: 'brick', mul: 4.2 },
  { name: 'Rempart d’acier', icon: '⚙️', item: 'metal', mul: 6 },
] as const;

const STEEL = 0x7d8790;
const STEEL_D = 0x5f666c;
const WIRE = 0x3a3a3a;
const CONC = 0xb9b1a3;
const SCREEN = 0x3f6a4a;
const FABRIC = 0xcdbb94;
const BAGS = [0xb8ad94, 0xa89f86, 0xc4b89c, 0x9a917a];

let _bag: THREE.BufferGeometry | null = null;
/** Sac de gravats bas poly (40 triangles) : une boule aplatie. */
function bagGeo(): THREE.BufferGeometry {
  if (!_bag) {
    const g = new THREE.SphereGeometry(1, 6, 4);
    g.scale(0.31, 0.135, 0.21);
    g.deleteAttribute('uv');
    _bag = g;
  }
  return _bag;
}

/** Muret de sacs : `rows` rangees decalees, `len` de long, centre en x 0. */
export function bagWall(len: number, rows: number, z: number, r: () => number, missing = 0): THREE.Group {
  const g = new THREE.Group();
  const per = Math.max(1, Math.round(len / 0.6));
  for (let y = 0; y < rows; y++) {
    const off = y % 2 ? 0.3 : 0;
    for (let i = 0; i < per - (y % 2); i++) {
      if (missing > 0 && y >= rows - 2 && r() < missing) continue;
      const b = kmesh(bagGeo(), mat(BAGS[Math.floor(r() * BAGS.length)]!), -len / 2 + 0.3 + off + i * (len / per), 0.13 + y * 0.22, z + (r() - 0.5) * 0.05);
      b.rotation.y = (r() - 0.5) * 0.15;
      g.add(b);
    }
  }
  return g;
}

/** Sacs eparpilles au pied d'un muret effondre. */
function bagSpill(len: number, n: number, z: number, r: () => number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const b = kmesh(bagGeo(), mat(BAGS[i % BAGS.length]!), (r() - 0.5) * len, 0.12, z + (r() - 0.3) * 1.2);
    b.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.4);
    g.add(b);
  }
  return g;
}

function steelPost(x: number, h: number, z = 0, color = STEEL): THREE.Group {
  return group(cyl(0.05, 0.055, h, color, 8, x, h / 2, z), cyl(0.07, 0.07, 0.05, STEEL_D, 8, x, h, z));
}

/** Bavolet (bras incline vers l'exterieur) et trois fils barbeles, d'un poteau a l'autre. */
function barbedTop(len: number, y: number, z: number, droop = 0): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-len / 2, len / 2]) {
    const arm = box(0.04, 0.55, 0.04, STEEL_D, sx, y + 0.22, z - 0.18);
    arm.rotation.x = -0.75;
    g.add(arm);
  }
  for (let k = 0; k < 3; k++) {
    const wire = box(len, 0.02, 0.02, WIRE, 0, y + 0.12 + k * 0.13 - droop * (k + 1) * 0.08, z - 0.12 - k * 0.12);
    g.add(wire);
  }
  return g;
}

function chain(specs: PanelSpec[], x0: number, x1: number, y0: number, y1: number, z: number, tilt = 0, py = 0.1, pz = 0): void {
  specs.push({ kind: 'chain', x0, x1, y0, y1, z, tilt, py, pz });
}
function coil(specs: PanelSpec[], x0: number, x1: number, y: number, z: number, r = 0.3): void {
  specs.push({ kind: 'coil', x0, x1, y0: y, y1: y, z, r });
}

/** Une piece qui bascule autour de l'axe x (pivot au pied, vers l'interieur si positif). */
function tilted(o: THREE.Object3D, tilt: number, py = 0.1): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.y = py;
  o.position.y -= py;
  pivot.add(o);
  pivot.rotation.x = tilt;
  return pivot;
}

/**
 * Les quatre etats (0 a terre .. 3 intact) d'un troncon de l'enceinte du Refuge, au palier
 * `tier` : ce qui se fusionne (couleurs) et les panneaux a texture (grillage, concertina).
 */
export function cityWallStates(len: number, H: number, seed: number, tier: number): FenceState[] {
  const out: FenceState[] = [];
  const high = H > 2;
  for (let st = 0; st < 4; st++) {
    const r = rng(seed * 13 + st * 7 + tier * 101);
    const g = new THREE.Group();
    const specs: PanelSpec[] = [];
    const L2 = len / 2;
    if (tier === 1) chantierState(g, specs, len, high, st, r, seed);
    else if (tier === 2) barbedState(g, specs, len, high, st, r, seed);
    else if (tier === 3) {
      // Grillage sur la ligne exterieure, muret de sacs de gravats cote interieur.
      const rows = high ? 6 : 4;
      const hc = high ? 2.4 : 2.0;
      const t = [1.45, 0.35, 0.05, 0][st]!;
      const fence = group(steelPost(-L2, hc + 0.1, -0.32), steelPost(L2, hc + 0.1, -0.32), barbedTop(len, hc, -0.32, st < 3 ? 1 : 0));
      if (st === 0) fence.visible = false;
      g.add(tilted(fence, t));
      if (st >= 2) chain(specs, -L2 + 0.05, L2 - 0.05, 0.08, hc - 0.05, -0.32, t);
      else if (st === 1) {
        chain(specs, -L2 + 0.05, 0, 0.08, hc - 0.05, -0.32, t);
        chain(specs, 0, L2 - 0.05, 0.08, hc * 0.45, -0.32, t + 0.3);
      } else chain(specs, -L2 + 0.1, L2 - 0.1, 0.06, hc * 0.9, -0.32, 1.5, 0.06);
      const keep = [1, Math.ceil(rows / 2), rows - 1, rows][st]!;
      g.add(bagWall(len, keep, 0.14, r, st === 2 ? 0.4 : 0));
      if (st < 3) g.add(bagSpill(len, (3 - st) * 2, 0.5, r));
    } else if (tier === 4) gabionState(g, specs, len, high, st, r);
    else tWallState(g, specs, len, high, st, r, tier === 6);
    out.push({ g, specs });
  }
  return out;
}

/** Palier 1 : panneaux de chantier sur plots de beton, colliers, bache verte dechiree, ligne de sacs au pied. */
function chantierState(g: THREE.Group, specs: PanelSpec[], len: number, high: boolean, st: number, r: () => number, seed: number): void {
  const L2 = len / 2;
  const hc = high ? 2.0 : 1.9;
  const t = [1.47, 0.45, 0.1, 0][st]!;
  const panel = group(
    cyl(0.025, 0.025, hc, GALV, 6, -L2 + 0.06, hc / 2, 0), cyl(0.025, 0.025, hc, GALV, 6, L2 - 0.06, hc / 2, 0),
    box(len - 0.1, 0.04, 0.04, GALV, 0, hc - 0.02, 0), box(len - 0.1, 0.04, 0.04, GALV, 0, 0.14, 0),
  );
  if (seed % 3 !== 1 && st >= 2) {
    const tarp = box(len - 0.24, st === 3 ? 0.95 : 0.5, 0.015, SCREEN, st === 3 ? 0 : -L2 * 0.4, st === 3 ? 0.7 : 0.5, -0.03);
    if (st === 2) tarp.rotation.z = 0.12;
    panel.add(tarp);
  }
  g.add(tilted(panel, t));
  chain(specs, -L2 + 0.08, L2 - 0.08, 0.16, hc - 0.05, 0, t);
  // Plots de beton aux jointures, colliers (ils glissent quand le panneau tombe).
  for (const sx of [-1, 1]) {
    const foot = box(0.66, 0.15, 0.24, 0x9a9890, sx * L2 + (st === 0 ? (r() - 0.5) * 0.6 : 0), 0.075, st <= 1 ? (r() - 0.2) * 0.5 : 0);
    if (st <= 1) foot.rotation.y = (r() - 0.5) * 0.8;
    g.add(foot);
    if (st >= 2) for (const y of [0.6, 1.5]) g.add(box(0.12, 0.06, 0.08, 0x55595c, sx * L2, y, 0));
  }
  if (st === 1) {
    const tarp = plank(len * 0.6, 0.02, 0.8, SCREEN, 0.2, 0.03, -0.6);
    tarp.rotation.y = 0.3;
    g.add(tarp);
  }
  // Une ligne continue de sacs au pied des panneaux, cote camp : l'enceinte se lit d'un trait sur le
  // gravier. Elle s'eboule avec le troncon.
  g.add(bagWall(len, st >= 2 ? 2 : 1, 0.2, r, [0.45, 0.2, 0.15, 0][st]!));
  if (st <= 1) g.add(bagSpill(len, 3 - st, 0.45, r));
}

/** Palier 2 : grillage de 2,4 m sur poteaux d'acier, bavolet, concertina, brise-vue vert. */
function barbedState(g: THREE.Group, specs: PanelSpec[], len: number, high: boolean, st: number, r: () => number, seed: number): void {
  const L2 = len / 2;
  const hc = high ? 2.4 : 2.1;
  const t = [1.45, 0.3, 0.06, 0][st]!;
  const fence = group(steelPost(-L2, hc + 0.1), steelPost(L2, hc + 0.1), box(len, 0.05, 0.05, STEEL, 0, hc, 0));
  if (high) fence.add(barbedTop(len, hc, 0, st < 3 ? 1 : 0));
  // Brise-vue un panneau sur deux (jamais au sud : on voit l'etal et le camp).
  if (high && seed % 2 === 0) {
    if (st === 3) fence.add(box(len - 0.12, hc - 0.35, 0.015, SCREEN, 0, (hc - 0.35) / 2 + 0.15, 0.03));
    else if (st === 2) fence.add(box(len * 0.5, hc - 0.5, 0.015, SCREEN, -L2 * 0.45, (hc - 0.5) / 2 + 0.15, 0.03), box(len * 0.4, 0.6, 0.015, SCREEN, L2 * 0.5, 0.45, 0.03));
    else if (st === 1) fence.add(box(len * 0.4, 0.5, 0.015, SCREEN, -L2 * 0.3, 0.4, 0.03));
  }
  g.add(tilted(fence, t));
  if (st >= 2) chain(specs, -L2 + 0.04, L2 - 0.04, 0.08, hc - 0.04, 0, t);
  else if (st === 1) {
    chain(specs, -L2 + 0.04, 0.1, 0.08, hc - 0.04, 0, t);
    chain(specs, 0.1, L2 - 0.04, 0.08, hc * 0.4, 0, t + 0.35);
  } else chain(specs, -L2 + 0.1, L2 - 0.1, 0.06, hc * 0.9, 0, 1.5, 0.06);
  // Concertina sur le bavolet ; tombee devant le grillage quand ca casse.
  if (high) {
    if (st === 3) coil(specs, -L2, L2, hc + 0.42, -0.3);
    else if (st === 2) coil(specs, -L2, L2, hc + 0.2, -0.32, 0.28);
    else coil(specs, -L2 + 0.2, L2 - 0.2, 0.28, -0.7 - r() * 0.3, 0.27);
  }
}

/** Palier 4 : caissons de gabion doubles de toile beige, concertina en tete. */
function gabionState(g: THREE.Group, specs: PanelSpec[], len: number, high: boolean, st: number, r: () => number): void {
  const L2 = len / 2;
  const n = Math.max(2, Math.round(len / 1.25));
  const bw = len / n;
  const gh = high ? 2.1 : 1.1;
  for (let i = 0; i < n; i++) {
    const cx = -L2 + (i + 0.5) * bw;
    let h = gh;
    if (st === 2 && i === 0) h = gh * 0.82;
    if (st === 1) h = i === 1 ? gh * 0.4 : gh * 0.8;
    if (st === 0) h = 0.45 + r() * 0.2;
    if (st === 0) {
      const mound = blob(bw * 0.6, mixHex(FABRIC, 0x8a7a55, 0.3), cx, 0, 0, 0);
      mound.scale.set(1, h / (bw * 0.6), 1.1);
      g.add(mound);
      const zz = -0.4 + r() * 0.3;
      chain(specs, cx - bw / 2 + 0.05, cx + bw / 2 - 0.05, 0.05, 1.0, zz, 1.52, 0.05, zz);
      continue;
    }
    const body = rbox(bw - 0.05, h, 1.0, FABRIC, 0.08, cx, h / 2, 0);
    if (st === 2 && i === 0) body.scale.x = 1.04;
    g.add(vgrad(body, mixHex(FABRIC, 0x6f6450, 0.35), FABRIC));
    // Aretes de grillage soude (fil sombre) aux angles du caisson.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.03, h, 0.03, 0x6f7479, cx + sx * (bw / 2 - 0.04), h / 2, sz * 0.5));
    g.add(box(bw - 0.04, 0.03, 0.03, 0x6f7479, cx, h, 0.5), box(bw - 0.04, 0.03, 0.03, 0x6f7479, cx, h, -0.5));
    // Le grillage du caisson : faces exterieure et interieure, et le dessus.
    chain(specs, cx - bw / 2 + 0.03, cx + bw / 2 - 0.03, 0.02, h, -0.52);
    chain(specs, cx - bw / 2 + 0.03, cx + bw / 2 - 0.03, 0.02, h, 0.52);
    chain(specs, cx - bw / 2 + 0.03, cx + bw / 2 - 0.03, h + 0.01, h + 1.05, -0.52, Math.PI / 2, h + 0.01, -0.52);
    if (st === 1 && i === 1) {
      const spill = blob(0.7, mixHex(FABRIC, 0x8a7a55, 0.3), cx, 0, 0.9, 0);
      spill.scale.y = 0.3;
      g.add(spill);
    }
  }
  if (high && st >= 2) coil(specs, -L2, L2, gh + (st === 3 ? 0.3 : 0.15), 0, 0.3);
  else if (high && st === 1) coil(specs, -L2 + 0.3, L2 - 0.3, 0.28, -0.9, 0.27);
}

/**
 * Paliers 5 et 6 : murs en T de beton (anneaux de levage, coulures) ; au sud, separateurs et
 * grillage. Le rempart d'acier y ajoute des toles soudees et un fil sur isolateurs.
 */
function tWallState(g: THREE.Group, specs: PanelSpec[], len: number, high: boolean, st: number, r: () => number, steel: boolean): void {
  const L2 = len / 2;
  if (!high) {
    // Au sud : separateurs de beton (on voit par-dessus), grillage au-dessus.
    const jr = jersey(len - 0.05);
    if (st <= 1) {
      jr.rotation.x = st === 0 ? 1.2 : 0.25;
      jr.position.z = st === 0 ? 0.5 : 0.1;
    }
    g.add(jr);
    if (steel && st >= 2) g.add(box(len - 0.1, 0.7, 0.04, 0x5a5f63, 0, 0.5, -0.32));
    if (st >= 1) {
      g.add(steelPost(-L2, 2.2, 0), steelPost(L2, 2.2, 0));
      chain(specs, -L2 + 0.05, L2 - 0.05, 0.97, st === 1 ? 1.5 : 2.15, 0, st === 1 ? 0.3 : 0, 0.97);
    } else chain(specs, -L2 + 0.1, L2 - 0.1, 0.05, 1.1, 0.3, 1.5, 0.05);
    if (steel && st >= 2) for (const sx of [-L2, L2]) g.add(cyl(0.03, 0.03, 0.2, 0xd8d2c4, 6, sx, 2.3, 0));
    return;
  }
  const n = Math.max(2, Math.round(len / 1.25));
  const pw = len / n;
  const H = 2.9;
  for (let i = 0; i < n; i++) {
    const cx = -L2 + (i + 0.5) * pw;
    const panel = new THREE.Group();
    panel.add(vgrad(box(pw - 0.05, H, 0.3, CONC, cx, H / 2, 0), mixHex(CONC, 0x6f685c, 0.35), mixHex(CONC, 0xffffff, 0.05)));
    panel.add(box(pw - 0.05, 0.35, 1.1, mixHex(CONC, 0x000000, 0.08), cx, 0.175, 0.2));
    // Coulures et eclats, anneaux de levage au sommet.
    panel.add(box(0.12, H * 0.6, 0.01, mixHex(CONC, 0x5a544a, 0.5), cx - pw * 0.2, H * 0.62, -0.155));
    for (const sx of [-0.2, 0.2]) panel.add(torus(0.07, 0.015, 0x6f7479, cx + sx * pw, H + 0.05, 0));
    if (steel && st >= 1) {
      // Toles d'acier soudees cote exterieur, rivets.
      const lost = st === 1 && i === 0;
      if (!lost) {
        const plate = box(pw - 0.12, H - 0.4, 0.05, 0x5a5f63, cx, H / 2 + 0.05, -0.18);
        if (st === 2 && i === n - 1) plate.rotation.z = 0.06;
        panel.add(plate);
        for (const y of [0.4, H - 0.3]) for (let k = 0; k < 3; k++) panel.add(box(0.05, 0.05, 0.03, 0x8f969c, cx - pw * 0.3 + k * pw * 0.3, y, -0.215));
      }
      // Fil sur isolateurs.
      if (st >= 2) panel.add(cyl(0.02, 0.02, 0.5, 0x3a3d40, 6, cx, H + 0.25, 0), cyl(0.04, 0.04, 0.06, 0xd8d2c4, 6, cx, H + 0.45, 0));
    }
    if (st === 2 && i === 0) panel.add(box(0.4, 0.5, 0.32, mixHex(CONC, 0x3a3833, 0.4), cx + pw * 0.3, H - 0.2, 0));
    if (st === 1 && i === n - 1) {
      g.add(tilted(panel, 0.55, 0));
      continue;
    }
    if (st === 0) {
      g.add(tilted(panel, 1.45 - r() * 0.2, 0));
      continue;
    }
    g.add(panel);
  }
  if (steel && st >= 2) for (let k = 0; k < 3; k++) g.add(box(len, 0.015, 0.015, WIRE, 0, H + 0.3 + k * 0.08, 0));
  if (st < 2) for (let k = 0; k < 3; k++) g.add(blob(0.25 + r() * 0.25, k % 2 ? CONC : KC.concreteDark, (r() - 0.5) * len, 0.1, 0.4 + r() * 0.6, 0));
}

const GALV = 0xb8bec2;

/** Poteau d'angle de l'enceinte (acier, coiffe). */
export function cityCornerPost(h: number): THREE.Group {
  return group(cyl(0.09, 0.1, h, STEEL_D, 10, 0, h / 2, 0), cyl(0.12, 0.12, 0.08, 0x4a4d50, 10, 0, h, 0));
}

/**
 * Un battant de porte de l'enceinte (de la charniere en x 0 vers dir * width). `dmg` : 0 intact,
 * 1 abime, 2 tres abime. Grillage en vrai panneau (il bouge avec le battant).
 */
export function cityDoor(tier: number, width: number, H: number, dir: number, seed: number, dmg = 0): THREE.Group {
  const d = rng(seed * 17 + dmg * 31 + tier);
  const g = new THREE.Group();
  const cx = (dir * width) / 2;
  const h = Math.min(H, tier <= 2 ? 2.2 : H);
  if (tier <= 3) {
    // Cadre de tubes, grillage, echarpe ; barbele en tete (palier 2 et plus).
    g.add(box(0.06, h, 0.06, tier === 1 ? GALV : STEEL, dir * 0.05, h / 2, 0), box(0.06, h, 0.06, tier === 1 ? GALV : STEEL, dir * (width - 0.05), h / 2, 0));
    g.add(box(width, 0.06, 0.06, tier === 1 ? GALV : STEEL, cx, h - 0.03, 0), box(width, 0.06, 0.06, tier === 1 ? GALV : STEEL, cx, 0.15, 0));
    if (dmg < 2) {
      const br = box(0.05, Math.hypot(width, h - 0.3), 0.05, STEEL_D, cx, h / 2, 0.04);
      br.rotation.z = dir * Math.atan2(width, h - 0.3);
      g.add(br);
    }
    const p = chainPanel(width - 0.1, h * (dmg === 2 ? 0.55 : 1) - 0.22, 0xffffff, 0.16);
    p.position.x = cx;
    g.add(p);
    if (tier >= 2) for (let k = 0; k < 2; k++) g.add(box(width, 0.02, 0.02, WIRE, cx, h + 0.12 + k * 0.12, -0.05));
    if (tier === 1) for (const x of [0.2, width - 0.2]) g.add(cyl(0.08, 0.08, 0.06, 0x262626, 8, dir * x, 0.08, 0).rotateX(Math.PI / 2));
    if (tier === 3) g.add(box(width - 0.12, h - 0.5, 0.015, SCREEN, cx, (h - 0.5) / 2 + 0.2, 0.03));
  } else {
    // Paliers 4 a 6 : plaque d'acier (olive, grise, puis blindee et rivetee).
    const col = tier === 4 ? 0x5a6e3a : tier === 5 ? 0x6a7076 : 0x55595c;
    const plate = box(width, h, 0.1, col, cx, h / 2, 0);
    if (dmg > 0) plate.rotation.z = dir * 0.03 * dmg;
    g.add(plate);
    for (let k = 1; k < 4; k++) g.add(box(width - 0.1, 0.06, 0.04, mixHex(col, 0x000000, 0.2), cx, (k * h) / 4, -0.07));
    if (tier === 6) {
      for (const y of [0.15, h - 0.15]) for (let k = 0; k < 5; k++) g.add(blob(0.03, 0xaab3ba, dir * (0.1 + k * ((width - 0.2) / 4)), y, -0.06));
      for (let k = 0; k < 4; k++) g.add(box(width / 4, 0.18, 0.02, k % 2 ? 0x2b2b2b : 0xe8b84a, dir * (k + 0.5) * (width / 4), 0.32, -0.06));
    }
    if (dmg === 2) g.add(box(width * 0.4, h * 0.3, 0.12, 0x2b2b2b, dir * width * 0.6, h * 0.6, 0));
  }
  for (let i = 0; i < dmg * 2; i++) {
    const c = box(0.25 + d() * 0.2, 0.04, 0.08, tier >= 4 ? 0x6a7076 : STEEL, dir * width * d(), 0.03, (d() - 0.5) * 0.8);
    c.rotation.y = d() * 3;
    g.add(c);
  }
  if (dmg === 2) g.rotation.z = -dir * 0.04;
  for (const y of [0.45, h - 0.45]) g.add(cyl(0.05, 0.05, 0.24, 0x3f4246, 8, 0, y, 0));
  return g;
}

/** Le cadre de la porte selon le palier : poteaux, piliers de sacs, de gabions, murs en T. */
export function cityGateFrame(tier: number, len: number, postH: number, lintel: number): THREE.Group {
  const half = len / 2;
  const g = new THREE.Group();
  const r = rng(tier * 7 + Math.round(len * 10));
  if (tier <= 2) {
    for (const sx of [-1, 1]) g.add(cyl(0.08, 0.09, postH, STEEL, 10, sx * half, postH / 2, 0), cyl(0.11, 0.11, 0.06, STEEL_D, 10, sx * half, postH, 0));
    if (tier === 2) {
      g.add(box(len + 0.3, 0.08, 0.08, STEEL, 0, lintel + 0.1, 0));
      const c = coilRoll(len + 0.6, 0.3);
      c.position.y = lintel + 0.45;
      g.add(c);
    }
    return g;
  }
  if (tier === 3) {
    // Piliers de sacs de gravats, barriere levante rouge et blanche au-dessus.
    for (const sx of [-1, 1]) {
      const p = bagWall(1.0, 9, 0, r);
      p.position.x = sx * (half + 0.45);
      g.add(p);
    }
    for (let k = 0; k < 6; k++) g.add(box(len / 6, 0.14, 0.14, k % 2 ? 0xf4efe4 : 0xd94c3a, -half + (k + 0.5) * (len / 6), lintel, 0));
    return g;
  }
  if (tier === 4) {
    for (const sx of [-1, 1]) {
      for (const y of [0, 1.1]) g.add(vgrad(rbox(1.0, 1.08, 1.0, FABRIC, 0.08, sx * (half + 0.5), y + 0.54, 0), mixHex(FABRIC, 0x6f6450, 0.35), FABRIC));
    }
    g.add(box(len + 2.0, 0.3, 0.3, 0x5a5f63, 0, lintel, 0));
    return g;
  }
  // Paliers 5 et 6 : pilier en mur en T de chaque cote, poutre, feux ou gyrophare.
  for (const sx of [-1, 1]) {
    g.add(vgrad(box(1.0, postH, 0.34, CONC, sx * (half + 0.5), postH / 2, 0), mixHex(CONC, 0x6f685c, 0.35), CONC));
    g.add(box(1.0, 0.35, 1.1, mixHex(CONC, 0x000000, 0.08), sx * (half + 0.5), 0.175, 0.2));
  }
  g.add(box(len + 2.0, 0.32, 0.32, tier === 6 ? 0x4a4d50 : 0x5a5f63, 0, lintel, 0));
  const lamp = (c: number) => box(0.16, 0.16, 0.06, mat(c, { emissive: mixHex(c, 0x000000, 0.4) }), 0, 0, 0);
  if (tier === 5) {
    const l = group(box(0.24, 0.5, 0.12, 0x2b2b2b, 0, 0, 0), at0(lamp(0xd94c3a), 0, 0.12, -0.07), at0(lamp(0x3fa05a), 0, -0.12, -0.07));
    l.position.set(half + 0.5, lintel - 0.6, -0.2);
    g.add(l);
  } else {
    g.add(cyl(0.12, 0.14, 0.2, 0xff9a30, 10, 0, lintel + 0.26, 0), box(0.5, 0.3, 0.2, 0x3a3d40, -half - 0.5, lintel + 0.35, -0.1));
  }
  return g;
}
function at0<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

/**
 * Les panneaux a texture d'une enceinte, en un maillage par materiau : `items` donne pour
 * chaque troncon sa position, son angle (rotation.y) et ses panneaux. Coordonnees de texture
 * en metres (la maille ne s'etire jamais).
 */
export function overlayGeometry(items: { x: number; z: number; ry: number; specs: PanelSpec[] }[], kind: 'chain' | 'coil'): THREE.BufferGeometry | null {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const e = new THREE.Euler();
  const q = new THREE.Quaternion();
  const qs = new THREE.Quaternion();
  for (const it of items) {
    qs.setFromEuler(e.set(0, it.ry, 0));
    for (const sp of it.specs) {
      if (sp.kind !== kind) continue;
      const tilt = sp.tilt ?? 0;
      q.setFromEuler(e.set(tilt, 0, 0));
      const py = sp.py ?? 0;
      const pz = sp.pz ?? 0;
      const put = (lx: number, ly: number, lz: number, nx: number, ny: number, nz: number, u: number, w: number) => {
        v.set(lx, ly - py, lz - pz).applyQuaternion(q);
        v.y += py;
        v.z += pz;
        v.applyQuaternion(qs);
        pos.push(v.x + it.x, v.y, v.z + it.z);
        n.set(nx, ny, nz).applyQuaternion(q).applyQuaternion(qs);
        nor.push(n.x, n.y, n.z);
        uv.push(u, w);
      };
      const base = pos.length / 3;
      if (kind === 'chain') {
        const u0 = sp.x0 + it.x * 0.37 + it.z * 0.29;
        const u1 = sp.x1 + it.x * 0.37 + it.z * 0.29;
        put(sp.x0, sp.y0, sp.z, 0, 0, 1, u0, sp.y0);
        put(sp.x1, sp.y0, sp.z, 0, 0, 1, u1, sp.y0);
        put(sp.x1, sp.y1, sp.z, 0, 0, 1, u1, sp.y1);
        put(sp.x0, sp.y1, sp.z, 0, 0, 1, u0, sp.y1);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      } else {
        // Concertina : cylindre ouvert de 10 cotes le long de x.
        const R = sp.r ?? 0.3;
        const S = 10;
        const len = sp.x1 - sp.x0;
        for (let k = 0; k <= S; k++) {
          const a = (k / S) * Math.PI * 2;
          const cy = Math.cos(a);
          const cz = Math.sin(a);
          put(sp.x0, sp.y0 + cy * R, sp.z + cz * R, 0, cy, cz, (k / S) * 2, 0);
          put(sp.x1, sp.y0 + cy * R, sp.z + cz * R, 0, cy, cz, (k / S) * 2, len * 1.6);
        }
        for (let k = 0; k < S; k++) {
          const a = base + k * 2;
          idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
        }
      }
    }
  }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
