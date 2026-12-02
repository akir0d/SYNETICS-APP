// Geometrie pure de la ville (sans three) : places de reparation de la cloture, emprises.
// Utilisee en jeu (I1) et par l'outil de controle du plan (tools/city-plan-check.ts).

import type { Box, Disc, Foot, P2 } from './types';

/** Distance d'un point a une boite (0 dedans). */
function boxDist(x: number, z: number, b: Box): number {
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dz = Math.max(b.z0 - z, 0, z - b.z1);
  return Math.hypot(dx, dz);
}

/** Point libre : a 0,45 m au moins de chaque cercle et de chaque boite. */
function free(x: number, z: number, solids: Disc[], boxes: Box[]): boolean {
  for (const c of solids) if (Math.hypot(x - c.x, z - c.z) - c.r < 0.45) return false;
  for (const b of boxes) if (boxDist(x, z, b) < 0.45) return false;
  return true;
}

/** Cherche une place d'un cote (normale n) : 1,2 puis 0,9 puis 1,5 m du troncon, du milieu vers les bouts. */
function scan(fx: number, fz: number, nx: number, nz: number, tx: number, tz: number, half: number, solids: Disc[], boxes: Box[]): P2 | null {
  for (const d of [1.2, 0.9, 1.5]) {
    for (let i = 0; i * 0.2 <= half + 0.8 + 1e-9; i++) {
      const t = i * 0.2;
      // Au-dela des bouts, la distance au troncon est mesuree au bout le plus proche.
      const along = Math.max(0, t - half);
      if (Math.hypot(along, d) > 1.5) continue;
      for (const sg of [1, -1]) {
        const px = fx + nx * d + tx * t * sg;
        const pz = fz + nz * d + tz * t * sg;
        if (free(px, pz, solids, boxes)) return { x: px, z: pz };
      }
    }
  }
  return null;
}

/** Place libre pour reparer un troncon : cote interieur `inward`, a 0,9-1,5 m du troncon, le long du
 *  troncon puis jusqu'a 0,8 m au-dela de ses bouts ; libre = 0,45 m des cercles et des boites. Sinon
 *  le meme cote exterieur ; null si rien. Determinee, resultat stable pour les memes entrees. */
export function repairStand(seg: { x1: number; z1: number; x2: number; z2: number }, inward: P2, solids: Disc[], boxes: Box[]): P2 | null {
  const dx = seg.x2 - seg.x1;
  const dz = seg.z2 - seg.z1;
  const len = Math.hypot(dx, dz);
  if (len < 1e-6) return null;
  const tx = dx / len;
  const tz = dz / len;
  // Normale du troncon, tournee vers l'interieur (`inward` est une direction, pas un point).
  let nx = -tz;
  let nz = tx;
  if (nx * inward.x + nz * inward.z < 0) { nx = -nx; nz = -nz; }
  const fx = (seg.x1 + seg.x2) / 2;
  const fz = (seg.z1 + seg.z2) / 2;
  const half = len / 2;
  return scan(fx, fz, nx, nz, tx, tz, half, solids, boxes) ?? scan(fx, fz, -nx, -nz, tx, tz, half, solids, boxes);
}

/** Portee d'attaque/reparation d'une emprise : max(hypot(dx, dz) + r) + 0,6. */
export function footReach(f: Foot): number {
  let m = 0;
  for (const [dx, dz, r] of f) m = Math.max(m, Math.hypot(dx, dz) + r);
  return m + 0.6;
}

/** Les cercles d'une emprise places a (x, z) et tournes de ry (convention three). */
export function placeFoot(f: Foot, x: number, z: number, ry: number): Disc[] {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  return f.map(([dx, dz, r]) => ({ x: x + dx * c + dz * s, z: z - dx * s + dz * c, r }));
}
