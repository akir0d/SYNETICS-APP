// Le toit d'un garage (vallee et ville) : la camera plonge depuis le sud, un toit cacherait le
// pick-up et ses chantiers. Il se replie vers le bas en 0,2 s quand le joueur s'approche (ou que le
// pick-up roule), puis disparait ; il se redeplie quand on s'eloigne. Meme animation que la coupe
// des etages en ville (city/cutaway.ts) : aucune transparence.

import type * as THREE from 'three';

export class GarageLid {
  /** 1 : deplie ; 0 : replie (cache). */
  k = 1;

  /**
   * `obj` : le toit, un seul maillage fusionne dont l'origine est a l'egout du toit (en s'ecrasant,
   * il reste au-dessus du pick-up). (x, z) : le centre du garage ; r : la distance de repli.
   */
  constructor(readonly obj: THREE.Object3D, readonly x: number, readonly z: number, readonly r = 9) {}

  /** Replie quand le joueur est a moins de r m, ou force (le pick-up roule). */
  update(dt: number, px: number, pz: number, force: boolean): void {
    const want = force || Math.hypot(px - this.x, pz - this.z) < this.r ? 0 : 1;
    if (this.k === want) return;
    this.k = want > this.k ? Math.min(1, this.k + dt * 5) : Math.max(0, this.k - dt * 5);
    this.obj.visible = this.k > 0.02;
    this.obj.scale.y = Math.max(0.02, this.k);
  }
}
