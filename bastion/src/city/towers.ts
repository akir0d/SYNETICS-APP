// Les miradors du Refuge : cinq aspects, un tous les deux niveaux de la tour.
// 1 echafaudage bache, 2 mirador de toles et sacs, 3 base en sacs de sable,
// 4 base en gabions et concertina, 5 tour blindee (toles d'acier, projecteur, mitrailleuse).

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { box, cyl, group, mixHex, rbox, rng, sphere, vgrad } from '../kit';
import { bagWall, coilRoll } from './fence';

const LEG = 4.2;
const SCREEN = 0x3f6a4a;
const FABRIC = 0xcdbb94;
const STEEL = 0x5e646a;

/** Un anneau carre (4 cotes) autour du centre, a la distance d ; la face cote echelle (+z) ouverte. */
function ring(make: (side: number) => THREE.Object3D, d: number, open = true): THREE.Group {
  const g = new THREE.Group();
  for (let f = 0; f < 4; f++) {
    if (open && f === 0) continue;
    const a = (f * Math.PI) / 2;
    const o = make(f);
    o.position.x += Math.sin(a) * d;
    o.position.z += Math.cos(a) * d;
    o.rotation.y = a;
    g.add(o);
  }
  return g;
}

export function cityTowerSkin(stage: number): THREE.Group | null {
  const r = rng(91 + stage);
  const k = new THREE.Group();
  if (stage <= 1) {
    // Echafaudage bache : brise-vue vert tendu sur trois faces, dechire par endroits.
    k.add(ring((f) => box(1.95, f === 2 ? 2.4 : 3.2, 0.02, SCREEN, 0, f === 2 ? 1.6 : 2.0, 0), 0.98));
    return mergeColored(k);
  }
  // Des le niveau 2 : sacs de sable sur le pourtour du plancher.
  k.add(ring(() => bagWall(2.3, 2, 0, r), 1.05, false).translateY(LEG + 0.12));
  if (stage === 2) {
    // Bache basse, panneau rayé rouge et blanc.
    k.add(ring(() => box(1.95, 1.6, 0.02, SCREEN, 0, 1.1, 0), 0.98));
    for (let i = 0; i < 4; i++) k.add(box(0.25, 0.25, 0.03, i % 2 ? 0xf4efe4 : 0xd94c3a, -0.38 + i * 0.25, LEG - 0.4, 1.0));
  } else if (stage === 3) {
    // Base en sacs de sable (1,3 m), echelle degagee.
    k.add(ring(() => bagWall(2.4, 6, 0, r), 1.15));
    k.add(ring(() => box(1.95, 1.4, 0.02, SCREEN, 0, 2.6, 0), 0.98));
  } else if (stage === 4) {
    // Base en gabions de 2 m, concertina sur le parapet.
    k.add(ring(() => group(vgrad(rbox(2.3, 2.0, 0.45, FABRIC, 0.08, 0, 1.0, 0), mixHex(FABRIC, 0x6f6450, 0.35), FABRIC),
      box(2.32, 0.03, 0.03, 0x6f7479, 0, 2.0, 0.23), box(2.32, 0.03, 0.03, 0x6f7479, 0, 1.0, 0.23)), 1.1));
    for (const f of [1, 2, 3]) {
      const a = (f * Math.PI) / 2;
      const c = coilRoll(2.6, 0.26);
      c.position.set(Math.sin(a) * 1.4, LEG + 1.25, Math.cos(a) * 1.4);
      c.rotation.set(0, a, Math.PI / 2);
      k.add(c);
    }
  } else {
    // Tour blindee : base en gabions, toles d'acier rivetees, projecteur et mitrailleuse, filet.
    k.add(ring(() => vgrad(rbox(2.3, 2.0, 0.45, FABRIC, 0.08, 0, 1.0, 0), mixHex(FABRIC, 0x6f6450, 0.35), FABRIC), 1.1));
    k.add(ring((f) => box(2.72, 1.0, 0.07, f % 2 ? STEEL : 0x6a7076, 0, LEG + 0.62, 0), 1.36, false));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.add(sphere(0.045, 0x8a9096, sx * 1.1, LEG + 0.95, sz * 1.4, 6));
    k.add(cyl(0.05, 0.05, 0.7, 0x2b2b2b, 6, 0.9, LEG + 1.35, -0.9));
    const head = cyl(0.22, 0.26, 0.32, 0x3a3d40, 10, 0.9, LEG + 1.75, -0.9);
    head.rotation.x = 0.5;
    k.add(head);
    k.add(cyl(0.05, 0.05, 0.5, 0x2b2b2b, 6, -0.9, LEG + 1.25, 0.9), box(0.16, 0.16, 0.45, 0x2b2b2b, -0.9, LEG + 1.55, 1.0));
    const barrel = cyl(0.03, 0.03, 0.6, 0x2b2b2b, 6, -0.9, LEG + 1.57, 1.45);
    barrel.rotation.x = Math.PI / 2;
    k.add(barrel);
    // Filet de camouflage sur le toit.
    for (let i = 0; i < 5; i++) {
      const n = box(1.2 + r() * 0.8, 0.05, 1.0 + r() * 0.6, i % 2 ? 0x5a6e3a : 0x6f7a4a, (r() - 0.5) * 1.4, LEG + 1.98 + i * 0.01, (r() - 0.5) * 1.4);
      n.rotation.set((r() - 0.5) * 0.3, r() * 3, (r() - 0.5) * 0.3);
      k.add(n);
    }
  }
  return mergeColored(k);
}
