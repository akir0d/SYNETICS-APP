// La coupe : quand un etage d'ilot ou le tablier de l'echangeur se trouve entre la camera
// (au sud, en plongee) et le joueur, il se replie vers le bas en 0,2 s puis disparait.
// Aucune transparence : ni changement de programme, ni tri.

import type * as THREE from 'three';

export interface Cut {
  obj: THREE.Object3D;
  /** Emprise en x, facades nord (zN) et sud (zS). */
  x0: number; x1: number; zN: number; zS: number;
  /** Hauteurs du bas et du haut de la piece (le pivot de repli est en bas). */
  yb: number; yt: number;
  k: number;
}

/** Pente du rayon camera -> joueur : on monte de 1,28 m par metre vers le sud. */
const SLOPE = 1.28;
/** Hauteur du point vise sur le joueur (le haut du corps). */
const EYE = 1.0;

/** La piece cache-t-elle un joueur en (px, pz) ? */
export function hides(c: Cut, px: number, pz: number): boolean {
  if (px < c.x0 - 1.2 || px > c.x1 + 1.2) return false;
  // Le rayon traverse les hauteurs yb..yt entre s0 et s1 metres au sud du joueur.
  const s0 = Math.max(0, (c.yb - EYE) / SLOPE);
  const s1 = Math.max(0, (c.yt - EYE) / SLOPE) + 0.6;
  return pz + s1 >= c.zN && pz + s0 <= c.zS;
}

export function updateCuts(list: Cut[], px: number, pz: number, dt: number): void {
  for (const c of list) {
    const want = hides(c, px, pz) ? 0 : 1;
    if (c.k === want) continue;
    c.k = want > c.k ? Math.min(1, c.k + dt * 5) : Math.max(0, c.k - dt * 5);
    c.obj.visible = c.k > 0.02;
    c.obj.scale.y = Math.max(0.02, c.k);
  }
}
