// Immeubles de la ville : ilots de brique (devantures, escaliers de secours, climatiseurs),
// facades de bureaux, tours de l'horizon. Tout en materiaux partages (fusionnes au decor),
// sauf les etages des ilots, a part : ils se replient quand ils cachent le joueur.

import * as THREE from 'three';
import { C, blob, box, corrugated, cyl, group, mat, mesh, mixHex, plank, rbox, vgrad } from '../kit';

const quads = new Map<string, THREE.PlaneGeometry>();
/** Un aplat (2 triangles) de cote w x h ; face vers +z (sud), +x (est) ou -x (ouest). */
export function quad(w: number, h: number, color: number, x: number, y: number, z: number, face: 'S' | 'E' | 'W' | 'U' = 'S'): THREE.Mesh {
  const k = `${w.toFixed(2)},${h.toFixed(2)}`;
  let g = quads.get(k);
  if (!g) quads.set(k, (g = new THREE.PlaneGeometry(w, h)));
  const m = mesh(g, mat(color), x, y, z);
  if (face === 'E') m.rotation.y = Math.PI / 2;
  else if (face === 'W') m.rotation.y = -Math.PI / 2;
  else if (face === 'U') m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return m;
}

/** Teintes de brique (rouge sombre a ocre) et de pierre claire (corniches, linteaux). */
export const BRICKS = [0xa8553f, 0x9a4a38, 0xb0654a, 0x8f5a44, 0xb57a5a];
export const STONE_TRIM = 0xd8cfbf;

export interface BlockOpts {
  /** Emprise : x0..x1 (ouest-est), zN..zS (nord-sud). */
  x0: number; x1: number; zN: number; zS: number;
  floors: number;
  tone: number;
  /** Devantures au rez-de-chaussee (sud) : enseignes vierges, rideaux de fer. */
  shops: number;
  /** Escalier de secours sur la facade sud (position x locale au centre). */
  escape?: number;
  seed: number;
  /** Facades vues de cote (ouest, est) a percer de fenetres. */
  sides?: ('E' | 'W')[];
  /** Facade nord a decorer (on la voit quand l'ilot est au sud d'une rue). */
  north?: boolean;
}

const FLOOR = 3.1;
const GROUND = 3.5;
const AWNINGS = [0x3f6a4a, 0x8a3f30, 0x3f4a5a, 0xa8783e, 0x5f7a8a];

function rnd(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Rideau de fer ondule, a moitie leve ou ferme. */
function shutter(w: number, open: number, x: number, z: number, dir: 1 | -1): THREE.Group {
  const h = 2.6 * (1 - open);
  const g = new THREE.Group();
  if (h > 0.2) {
    const s = corrugated(w, h, 0x8a8f91, 0, 0, 0, Math.round(w * 6));
    s.position.set(x, 2.75 - h / 2, z + dir * 0.03);
    if (dir < 0) s.rotation.y = Math.PI;
    g.add(s);
  }
  // Le coffre du rideau et la vitrine sombre derriere.
  g.add(box(w + 0.1, 0.32, 0.26, 0x6f7479, x, 2.95, z + dir * 0.1));
  if (open > 0.05) g.add(quad(w, 2.6 - h, 0x23282c, x, (2.6 - h) / 2 + 0.05, z + dir * 0.015, dir > 0 ? 'S' : 'S'));
  return g;
}

/**
 * Un immeuble de brique : rez-de-chaussee (groupe `ground`, fusionne au decor) et etages
 * (groupe `upper`, pose a GROUND de haut : il se replie vers le bas).
 */
export function brickBlock(o: BlockOpts): { ground: THREE.Group; upper: THREE.Group; height: number } {
  const r = rnd(o.seed);
  const W = o.x1 - o.x0;
  const D = o.zS - o.zN;
  const cx = (o.x0 + o.x1) / 2;
  const cz = (o.zN + o.zS) / 2;
  const H = GROUND + (o.floors - 1) * FLOOR;
  const ground = new THREE.Group();
  const upper = new THREE.Group();
  const dark = mixHex(o.tone, 0x2a2522, 0.35);
  const light = mixHex(o.tone, 0xffffff, 0.08);
  // Rez-de-chaussee : socle plus sombre, bandeau de pierre au-dessus des vitrines.
  ground.add(vgrad(box(W, GROUND, D, o.tone, cx, GROUND / 2, cz), dark, o.tone));
  ground.add(box(W + 0.16, 0.3, D + 0.16, STONE_TRIM, cx, GROUND - 0.1, cz));
  const shopW = W / Math.max(1, o.shops);
  for (let i = 0; i < o.shops; i++) {
    const sx = o.x0 + (i + 0.5) * shopW;
    const w = Math.min(4.2, shopW - 1.2);
    const open = r() < 0.35 ? 0.4 + r() * 0.4 : 0;
    ground.add(shutter(w, open, sx, o.zS, 1));
    // Enseigne vierge et auvent de toile.
    ground.add(rbox(Math.min(w + 0.6, shopW - 0.4), 0.55, 0.12, mixHex(AWNINGS[(o.seed + i) % AWNINGS.length]!, 0xffffff, 0.2), 0.04, sx, 3.55, o.zS + 0.12));
    if (r() < 0.7) {
      const aw = plank(w + 0.3, 0.08, 1.1, AWNINGS[(o.seed * 3 + i) % AWNINGS.length]!, sx, 3.0, o.zS + 0.55);
      aw.rotation.x = 0.32;
      ground.add(aw);
    }
    // Pilier de brique entre deux vitrines.
    if (i > 0) ground.add(box(0.5, GROUND - 0.3, 0.2, dark, o.x0 + i * shopW, (GROUND - 0.3) / 2, o.zS + 0.06));
  }
  if (o.north) {
    for (let i = 0; i < Math.max(1, o.shops - 1); i++) {
      const sx = o.x0 + (i + 0.5) * (W / Math.max(1, o.shops - 1));
      ground.add(shutter(Math.min(3.4, W / o.shops), 0, sx, o.zN, -1));
    }
  }
  // Etages : murs, fenetres, corniche, parapet.
  const UH = H - GROUND;
  if (UH > 0.1) {
    upper.add(vgrad(box(W, UH, D, o.tone, cx, UH / 2, cz), o.tone, light));
    upper.add(box(W + 0.36, 0.42, D + 0.36, STONE_TRIM, cx, UH + 0.12, cz));
    upper.add(box(W, 0.55, 0.22, mixHex(o.tone, 0x000000, 0.12), cx, UH + 0.6, o.zS - 0.1));
    const cols = Math.max(2, Math.floor(W / 2.3));
    for (let f = 0; f < o.floors - 1; f++) {
      const y = f * FLOOR + 1.6;
      if (f > 0) upper.add(box(W + 0.06, 0.12, D + 0.06, light, cx, f * FLOOR + 0.02, cz));
      for (let i = 0; i < cols; i++) {
        const wx = o.x0 + (i + 0.5) * (W / cols);
        const roll = r();
        // Fenetre : linteau clair, cadre, vitre sombre (parfois condamnee ou allumee).
        upper.add(quad(1.15, 1.75, STONE_TRIM, wx, y, o.zS + 0.012));
        const pane = roll < 0.12 ? C.woodLight : roll < 0.2 ? 0x15181a : roll < 0.28 ? 0x4a5560 : 0x2e3439;
        upper.add(quad(0.9, 1.5, pane, wx, y - 0.05, o.zS + 0.02));
        if (roll < 0.12) upper.add(quad(0.95, 0.12, 0x8d5a30, wx, y + 0.2, o.zS + 0.03), quad(0.95, 0.12, 0x8d5a30, wx, y - 0.35, o.zS + 0.03));
      }
      for (const side of o.sides ?? []) {
        const sxw = side === 'E' ? o.x1 : o.x0;
        const n = Math.max(1, Math.floor(D / 2.6));
        for (let i = 0; i < n; i++) {
          const wz = o.zN + (i + 0.5) * (D / n);
          upper.add(quad(1.1, 1.7, STONE_TRIM, sxw + (side === 'E' ? 0.012 : -0.012), y, wz, side));
          upper.add(quad(0.86, 1.45, r() < 0.15 ? 0x15181a : 0x2e3439, sxw + (side === 'E' ? 0.02 : -0.02), y - 0.05, wz, side));
        }
      }
    }
    // Escalier de secours : paliers a chaque etage, volees en zigzag, garde-corps.
    if (o.escape !== undefined) {
      const ex = o.x0 + o.escape;
      const iron = 0x2b2d30;
      for (let f = 0; f < o.floors - 1; f++) {
        const y = f * FLOOR + 0.05;
        upper.add(box(3.2, 0.08, 1.1, iron, ex, y, o.zS + 0.6));
        upper.add(box(3.2, 0.05, 0.05, iron, ex, y + 1.0, o.zS + 1.13));
        for (const s of [-1, 1]) upper.add(box(0.05, 1.0, 1.1, iron, ex + s * 1.6, y + 0.5, o.zS + 0.6));
        for (let k = 0; k < 5; k++) upper.add(box(0.04, 1.0, 0.04, iron, ex - 1.2 + k * 0.6, y + 0.5, o.zS + 1.13));
        const flight = box(2.9, 0.07, 0.62, iron, ex, y + FLOOR / 2, o.zS + 0.55);
        flight.rotation.z = (f % 2 ? 1 : -1) * Math.atan2(FLOOR, 2.9);
        upper.add(flight);
      }
      // L'echelle escamotable sous le premier palier (au-dessus du trottoir).
      const ladder = group(box(0.05, 1.6, 0.05, iron, -0.2, 0, 0), box(0.05, 1.6, 0.05, iron, 0.2, 0, 0));
      for (let k = 0; k < 4; k++) ladder.add(box(0.4, 0.04, 0.04, iron, 0, -0.6 + k * 0.4, 0));
      ladder.position.set(ex + 1.2, -0.9, o.zS + 1.0);
      upper.add(ladder);
    }
    // Toit : climatiseurs, edicule, citerne en bois sur pieds (parfois).
    const top = UH + 0.33;
    for (let i = 0; i < 2 + Math.floor(r() * 2); i++) {
      upper.add(rbox(1.1, 0.7, 0.8, 0xb9c0c4, 0.06, o.x0 + 1.4 + r() * (W - 2.8), top + 0.35, o.zN + 1.2 + r() * (D - 2.4)));
    }
    upper.add(box(2.2, 1.8, 2.0, mixHex(o.tone, 0x000000, 0.15), o.x0 + W * 0.7, top + 0.9, cz - D * 0.2));
    if (r() < 0.6) {
      const tx = o.x0 + W * 0.3;
      const tz = cz;
      for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) upper.add(cyl(0.06, 0.06, 1.4, 0x3a3d40, 6, tx + sx, top + 0.7, tz + sz));
      upper.add(cyl(1.0, 1.0, 1.6, 0x8d6a48, 12, tx, top + 2.2, tz), cyl(0.2, 1.08, 0.6, 0x5e452c, 12, tx, top + 3.3, tz));
    }
  }
  upper.position.y = GROUND;
  return { ground, upper, height: H };
}

/** Facade de bureaux ou d'hotel (beton et bandeaux de fenetres), sans detail de pres. */
export function officeBlock(x0: number, x1: number, zN: number, zS: number, h: number, tone: number, glass = 0x3a4650, seed = 1): THREE.Group {
  const r = rnd(seed);
  const W = x1 - x0;
  const D = zS - zN;
  const cx = (x0 + x1) / 2;
  const cz = (zN + zS) / 2;
  const g = new THREE.Group();
  g.add(vgrad(box(W, h, D, tone, cx, h / 2, cz), mixHex(tone, 0x3a3833, 0.3), mixHex(tone, 0xffffff, 0.06)));
  const rows = Math.floor((h - 1) / 3);
  for (let j = 0; j < rows; j++) {
    const y = 2 + j * 3;
    g.add(quad(W - 0.8, 1.3, glass, cx, y, zS + 0.015));
    // Quelques panneaux sombres ou casses dans le bandeau.
    for (let k = 0; k < 2; k++) if (r() < 0.5) g.add(quad(1.4, 1.2, 0x15181a, x0 + 0.8 + r() * (W - 1.6), y, zS + 0.02));
  }
  g.add(box(W + 0.3, 0.4, D + 0.3, mixHex(tone, 0x000000, 0.2), cx, h + 0.2, cz));
  return g;
}

/**
 * Tour de l'horizon : une boite a bandes de fenetres (couleurs de sommets) et un sommet
 * simple (edicule, antenne). Aucune silhouette celebre.
 */
export function skyTower(x: number, z: number, w: number, d: number, h: number, tone: number, crown: number): THREE.Group {
  const g = new THREE.Group();
  const body = box(w, h, d, tone, x, h / 2, z);
  g.add(vgrad(body, mixHex(tone, 0x2a2a30, 0.25), mixHex(tone, 0xffffff, 0.12)));
  const bands = Math.floor(h / 3.4);
  for (let j = 1; j < bands; j++) {
    g.add(quad(w - 0.6, 1.4, mixHex(tone, 0x1c2430, 0.6), x, j * 3.4, z + d / 2 + 0.02));
  }
  if (crown === 1) g.add(box(w * 0.5, 3, d * 0.5, mixHex(tone, 0x000000, 0.15), x, h + 1.5, z));
  else if (crown === 2) g.add(cyl(0.12, 0.12, 8, 0x8f969c, 6, x, h + 4, z));
  else if (crown === 3) g.add(box(w * 0.7, 1.2, d * 0.7, mixHex(tone, 0xffffff, 0.1), x, h + 0.6, z), box(w * 0.4, 4, d * 0.4, tone, x, h + 3.2, z));
  return g;
}

/** Colonne de fumee lointaine : des boules sombres empilees, qui ondulent un peu. */
export function smokeColumn(h: number, seed: number): THREE.Group {
  const r = rnd(seed);
  const g = new THREE.Group();
  const n = Math.floor(h / 2.4);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    const rad = 1.2 + k * 3.2 + r() * 0.8;
    const c = mixHex(0x3a3633, 0x8a8580, k * 0.8);
    const b = blob(rad, c, (r() - 0.3) * 1.5 + k * k * 9, i * 2.4, (r() - 0.5) * 1.5, 1);
    b.scale.y = 0.75;
    b.castShadow = false;
    g.add(b);
  }
  return g;
}
