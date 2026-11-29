// Le Refuge : un camp de refugies militaire sur le parking d'une galerie commerciale.
// L'interieur reprend les emplacements du camp de la vallee (memes collisions), habille
// en camp militaire. Les bandes ou le camp s'agrandira sont couvertes des ruines du
// Refuge d'avant la chute : elles s'effacent quand on agrandit le camp.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { C, blob, box, cyl, glow, group, mixHex, plank, rbox, shadow, uniqueMat, vgrad } from '../kit';
import { L } from '../layout';
import type { Circle } from '../physics';
import { crate, drum, floodlight, sandbags } from '../props';
import { fireBarrel, flameMesh } from '../world';
import type { World } from '../world';
import { chainPanel, coilRoll } from './fence';

export const OLIVE = 0x5a6e3a;
export const OLIVE_DARK = 0x46562e;
export const KHAKI = 0x8a8a5a;
export const SAND_BAG = 0xc9b48a;
export const GABION = 0xc8b48c;
export const CANVAS = 0xe8e2d4;
export const MAST_YELLOW = 0xf2c14e;

export function refuge(scene: THREE.Scene, w: World, r: () => number): void {
  brazier(scene, w, L.campfire.x, L.campfire.z);
  messSeats(scene, w);
  lightTower(scene, w, -1.6, -3.8);
  fireBarrel(scene, w, -3.7, 9.7);
  fireBarrel(scene, w, 3.6, 9.7);
  // Nids de sacs de sable aux memes places que dans la vallee.
  scene.add(shadow(at(sandbags(1.8, 3, 7), -5.6, 0, -10.2, 0)));
  w.solids.push({ x: -6.2, z: -10.2, r: 0.5 }, { x: -5.0, z: -10.2, r: 0.5 });
  scene.add(shadow(at(sandbags(1.4, 3, 8), 3.4, 0, -10.25, 0)));
  w.solids.push({ x: 3.4, z: -10.2, r: 0.55 });
  scene.add(shadow(at(sandbags(1.0, 2, 9), -5.6, 0, 10.3, 0.5)));
  waterCubes(scene, w, -11.4, 9.9);
  antennaMast(scene, w, -10.6, -9.6);
  toilets(scene, w, 11.6, -9.7);
  w.refugeRuins = {
    east: ruinsStrip(scene, w, r, 1, 16.8),
    west: ruinsStrip(scene, w, r, -1, -16.8),
    eastSolids: lastStrip.east,
    westSolids: lastStrip.west,
  };
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry: number): T {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
}

// ---------------------------------------------------------------- le mess

/** Le brasero du mess (a la place du feu de camp) : fut coupe sur pieds, grille, flammes. */
function brazier(scene: THREE.Scene, w: World, x: number, z: number): void {
  const g = new THREE.Group();
  g.add(vgrad(cyl(0.62, 0.55, 0.62, 0x4a4440, 14, 0, 0.62, 0), 0x2b2622, 0x5a524c));
  g.add(cyl(0.64, 0.64, 0.06, 0x3a3533, 14, 0, 0.94, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.add(box(0.06, 0.4, 0.06, 0x2b2b2b, Math.cos(a) * 0.5, 0.2, Math.sin(a) * 0.5));
  }
  // Grille et gamelle posees dessus.
  g.add(box(1.2, 0.03, 0.05, 0x2b2b2b, 0, 0.98, -0.2), box(1.2, 0.03, 0.05, 0x2b2b2b, 0, 0.98, 0.2));
  g.add(cyl(0.2, 0.18, 0.22, 0x55595c, 12, 0.25, 1.1, 0));
  g.add(blob(0.48, uniqueMat(0x4a2412, 0x7a2a0a), 0, 0.88, 0));
  const flame = group(at(flameMesh(), 0, 0.92, 0, 0));
  flame.scale.setScalar(0.85);
  g.add(flame);
  w.flames.push(flame);
  w.keep.add(flame);
  const light = new THREE.PointLight(0xff9a40, 0, 16, 1.6);
  light.position.set(0, 1.6, 0);
  g.add(light);
  w.nightLights.push({ light, night: 16, day: 1.5, flicker: 0.25 });
  const halo = glow(0xff9a40, 4.5);
  halo.position.set(0, 1.3, 0);
  g.add(halo);
  w.glows.push({ s: halo, night: 0.85, day: 0.25 });
  scene.add(shadow(at(g, x, 0, z, 0)));
  w.solids.push({ x, z, r: 1.1 });
}

/** Caisse de munitions kaki (poignees, fermoirs). */
export function ammoBox(w = 0.9, h = 0.45, d = 0.42): THREE.Group {
  return group(
    rbox(w, h, d, OLIVE, 0.04, 0, h / 2, 0),
    box(w + 0.02, 0.05, d + 0.02, OLIVE_DARK, 0, h - 0.04, 0),
    box(0.16, 0.06, 0.04, 0x2b2b2b, -w / 3, h * 0.7, d / 2 + 0.01), box(0.16, 0.06, 0.04, 0x2b2b2b, w / 3, h * 0.7, d / 2 + 0.01),
    box(0.3, 0.04, 0.02, 0xd9c9a3, 0, h * 0.45, d / 2 + 0.01),
  );
}

/** Autour du brasero : un banc de campagne, des caisses de munitions, un lit de camp. */
function messSeats(scene: THREE.Scene, w: World): void {
  const bench = group(plank(2.0, 0.08, 0.4, OLIVE, 0, 0.45, 0), box(0.06, 0.45, 0.36, 0x3a3d40, -0.85, 0.22, 0), box(0.06, 0.45, 0.36, 0x3a3d40, 0.85, 0.22, 0));
  scene.add(shadow(at(bench, 0, 0, -1.8, 0)));
  scene.add(shadow(at(group(ammoBox(), at(ammoBox(0.8, 0.4, 0.4), 0, 0.45, 0, 0.3)), 2.4, 0, 1.4, 0.4)));
  scene.add(shadow(at(ammoBox(1.0, 0.5, 0.45), -2.4, 0, 1.6, -0.3)));
  scene.add(shadow(at(crate(0.6, 0x8a7a55), 1.8, 0, -1.2, 0.5)));
  w.solids.push({ x: 2.4, z: 1.4, r: 0.45 }, { x: -2.4, z: 1.6, r: 0.45 });
}

/** Mat d'eclairage sur remorque jaune (a la place du projecteur de chantier). */
function lightTower(scene: THREE.Scene, w: World, x: number, z: number): void {
  const lens = uniqueMat(0xfff7d6, 0xfff2cc);
  lens.emissiveIntensity = 0.1;
  w.bulbMats.push(lens);
  const trailer = group(
    rbox(1.6, 0.9, 1.0, MAST_YELLOW, 0.08, 0, 0.75, 0),
    box(1.7, 0.1, 1.1, 0x2b2b2b, 0, 0.28, 0),
    cyl(0.22, 0.22, 0.14, 0x262626, 10, 0, 0.22, 0.6).rotateX(Math.PI / 2),
    cyl(0.22, 0.22, 0.14, 0x262626, 10, 0, 0.22, -0.6).rotateX(Math.PI / 2),
    box(0.9, 0.06, 0.06, 0x3a3d40, 1.2, 0.35, 0),
    box(0.5, 0.3, 0.04, 0x2b2b2b, -0.3, 0.8, 0.51),
  );
  const mast = floodlight(4.2, lens);
  mast.position.set(0.2, 1.1, 0);
  trailer.add(mast);
  // Quatre projecteurs en rampe au sommet.
  for (const sx of [-0.45, 0.45]) {
    const head = group(rbox(0.36, 0.28, 0.16, 0x3a3d40, 0.04, 0, 0, 0), box(0.3, 0.22, 0.03, lens, 0, 0, 0.09));
    head.position.set(0.2 + sx, 5.3, 0.15);
    head.rotation.x = 0.55;
    trailer.add(head);
  }
  scene.add(shadow(at(trailer, x, 0, z, 0.75)));
  w.solids.push({ x: x - 0.2, z: z - 0.45, r: 0.9 });
  const light = new THREE.PointLight(0xfff0d0, 0, 14, 1.5);
  light.position.set(x, 4.5, z + 0.6);
  scene.add(light);
  w.nightLights.push({ light, night: 10, day: 0 });
  const halo = glow(0xfff2cc, 2.4);
  halo.position.set(x + 0.2, 5.4, z + 0.2);
  scene.add(halo);
  w.glows.push({ s: halo, night: 0.9, day: 0 });
}

/** Deux cuves d'eau blanches en cage (a la place du recuperateur d'eau de pluie). */
function waterCubes(scene: THREE.Scene, w: World, x: number, z: number): void {
  const cube = (ox: number) => {
    const g = group(
      box(1.0, 0.12, 1.0, 0x3a3d40, 0, 0.06, 0),
      rbox(0.92, 0.9, 0.92, 0xf0ebe0, 0.08, 0, 0.6, 0),
      cyl(0.12, 0.12, 0.08, 0x3f6a8a, 8, 0, 1.08, 0),
      cyl(0.04, 0.04, 0.2, 0x3a3d40, 6, 0, 0.3, 0.5).rotateX(Math.PI / 2),
    );
    for (const y of [0.35, 0.65, 0.95]) {
      g.add(box(1.0, 0.03, 0.03, 0x8f969c, 0, y, 0.48), box(1.0, 0.03, 0.03, 0x8f969c, 0, y, -0.48));
      g.add(box(0.03, 0.03, 1.0, 0x8f969c, 0.48, y, 0), box(0.03, 0.03, 1.0, 0x8f969c, -0.48, y, 0));
    }
    for (const sx of [-0.48, 0.48]) for (const sz of [-0.48, 0.48]) g.add(box(0.04, 1.0, 0.04, 0x8f969c, sx, 0.55, sz));
    g.position.x = ox;
    return g;
  };
  scene.add(shadow(at(group(cube(-0.55), cube(0.55)), x, 0, z, 0)));
  w.solids.push({ x, z, r: 1.1 });
}

/** Mat d'antenne haubane et caisse radio (a la place des panneaux solaires). */
function antennaMast(scene: THREE.Scene, w: World, x: number, z: number): void {
  const g = group(
    cyl(0.05, 0.07, 6, 0x6f7479, 6, 0, 3, 0),
    box(0.6, 0.05, 0.05, 0x6f7479, 0, 5.4, 0), box(0.4, 0.05, 0.05, 0x6f7479, 0, 4.8, 0),
    ammoBox(0.8, 0.5, 0.5).translateX(0.7).translateZ(0.5),
    box(0.4, 0.3, 0.05, 0x2b2b2b, 0.7, 0.4, 0.76),
  );
  // Haubans vers trois piquets.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const gx = Math.cos(a) * 1.6;
    const gz = Math.sin(a) * 1.6;
    const dir = new THREE.Vector3(-gx, 5.2, -gz);
    const wire = cyl(0.008, 0.008, dir.length(), 0x2b2b2b, 4, gx / 2, 2.6, gz / 2);
    wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    g.add(wire, box(0.06, 0.2, 0.06, 0x3a3d40, gx, 0.1, gz));
  }
  // Manche a air orange et blanche.
  g.add(cyl(0.03, 0.03, 1.2, 0x6f7479, 6, -0.8, 0.6, 0.6));
  const sock = cyl(0.12, 0.06, 0.7, 0xe8742a, 8, -0.45, 1.15, 0.6);
  sock.rotation.z = Math.PI / 2 + 0.3;
  g.add(sock);
  scene.add(shadow(at(g, x, 0, z, 0)));
  w.solids.push({ x, z: z - 0.5, r: 0.9 });
}

/** Deux toilettes de chantier (a la place du chateau d'eau). */
function toilets(scene: THREE.Scene, w: World, x: number, z: number): void {
  const cabin = (ox: number, c: number) => group(
    rbox(1.1, 2.2, 1.1, c, 0.08, ox, 1.1, 0),
    rbox(1.2, 0.12, 1.2, mixHex(c, 0xffffff, 0.3), 0.05, ox, 2.26, 0),
    box(0.7, 1.7, 0.04, mixHex(c, 0x000000, 0.12), ox, 0.95, 0.56),
    box(0.06, 0.14, 0.04, 0xd94c3a, ox + 0.25, 1.1, 0.59),
  );
  scene.add(shadow(at(group(cabin(-0.6, 0x3f7a5a), cabin(0.6, 0x3f6a8a)), x, 0, z, Math.PI)));
  w.solids.push({ x: x - 0.6, z, r: 0.75 }, { x: x + 0.6, z, r: 0.75 });
}

// ---------------------------------------------------------------- ruines du Refuge

/** Une tente militaire effondree : arceaux tordus, toile affaissee, piquets arraches. */
export function tentRuin(r: () => number, color = KHAKI): THREE.Group {
  const g = new THREE.Group();
  const len = 4.2;
  const sag = blob(1.4, color, 0, 0.35, 0, 1);
  sag.scale.set(len / 2.6, 0.38, 1.25);
  g.add(sag);
  // Arceaux encore debout (de travers) aux deux bouts.
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 4) * Math.PI;
      const b = box(0.05, 0.6, 0.05, 0x3a3d40, sx * len * 0.42, 0.25 + Math.sin(a) * 0.9 * (sx > 0 ? 1 : 0.5), Math.cos(a) * 1.1);
      b.rotation.x = a - Math.PI / 2;
      g.add(b);
    }
  }
  const flap = plank(1.6, 0.04, 1.2, mixHex(color, 0x000000, 0.15), len * 0.55, 0.05, 0.6);
  flap.rotation.y = 0.5;
  g.add(flap);
  for (let i = 0; i < 4; i++) g.add(box(0.04, 0.3, 0.04, 0x8d5a30, (r() - 0.5) * len, 0.12, (r() < 0.5 ? -1 : 1) * 1.5));
  return g;
}

/** Un gabion eventre : caisson grillage, sable repandu. */
export function gabionRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(rbox(1.0, 0.7, 1.0, GABION, 0.15, 0, 0.35, 0));
  const spill = blob(0.8, mixHex(GABION, 0x8a7a55, 0.3), 0.7, 0, 0.3, 0);
  spill.scale.y = 0.3;
  g.add(spill);
  const p = chainPanel(1.0, 0.9, 0xd8d0b8, 0);
  p.position.set(0.1, 0.45, 0.52);
  p.rotation.y = r() * 0.5;
  g.add(p);
  return g;
}

/** Camion militaire 6x6 brule (bache disparue, ridelles noircies). */
export function armyTruck(burnt: boolean): THREE.Group {
  const body = burnt ? 0x3f3a33 : OLIVE;
  const g = group(
    rbox(2.0, 1.6, 2.4, body, 0.15, 3.0, 1.55, 0),
    box(0.9, 0.6, 2.2, 0x23282c, 3.4, 1.9, 0),
    box(5.2, 0.3, 2.4, 0x2b2b2b, -0.4, 0.95, 0),
    box(4.6, 0.7, 0.08, body, -0.7, 1.45, 1.2), box(4.6, 0.7, 0.08, body, -0.7, 1.45, -1.2), box(0.08, 0.7, 2.4, body, -3.0, 1.45, 0),
  );
  if (!burnt) {
    const tarp = rbox(4.6, 1.5, 2.5, OLIVE_DARK, 0.3, -0.7, 2.4, 0);
    g.add(tarp);
  } else {
    for (const x of [-2.6, -1.2, 0.2, 1.4]) g.add(box(0.06, 1.3, 2.4, 0x2b2622, x, 2.3, 0).rotateZ(0.08));
  }
  for (const x of [-2.2, -1.0, 2.8]) for (const s of [-1, 1]) g.add(cyl(0.5, 0.5, 0.36, 0x262626, 10, x, 0.5, s * 1.05).rotateX(Math.PI / 2));
  return g;
}

/** Les solides de la derniere bande construite (eteints quand la bande s'efface). */
const lastStrip: { east: Circle[]; west: Circle[] } = { east: [], west: [] };

/**
 * Une bande de ruines (x : de 13,4 a 18,6 cote `side`) : tentes affaissees, gabions
 * eventres, mat d'eclairage couche, sacs eparpilles, lits de camp, un camion brule.
 */
function ruinsStrip(scene: THREE.Scene, w: World, r: () => number, side: 1 | -1, cx: number): THREE.Object3D {
  const g = new THREE.Group();
  const solids: Circle[] = [];
  const put = (o: THREE.Object3D, x: number, z: number, ry: number, rad: number) => {
    o.position.set(x, 0, z);
    o.rotation.y = ry;
    g.add(o);
    if (rad > 0) solids.push({ x, z, r: rad, off: false });
  };
  // Tentes affaissees en rangee, loin du mur du camp (l'allee qui le longe reste libre) ;
  // cote ouest, le couloir de la porte (vers l'hopital) aussi.
  const tz = side > 0 ? [-8.0, -3.4, 1.4, 6.2] : [-8.0, -4.2, 4.6, 8.4];
  tz.forEach((z, i) => {
    const t = tentRuin(r, side < 0 && i === 2 ? CANVAS : KHAKI);
    t.scale.set(1, 1, side < 0 ? 0.85 : 1);
    put(t, cx + side * 0.3, z, Math.PI / 2 + (r() - 0.5) * 0.3, 0);
  });
  for (const z of side > 0 ? [-5.8, 3.8] : [-6.2, 6.6]) put(gabionRuin(r), cx + side * 1.4, z, r() * 3, 0);
  // Mat d'eclairage couche (sans collision), sacs et caisses eparpilles, un lit de camp renverse.
  const mast = group(cyl(0.06, 0.08, 5, 0x55595c, 6, 0, 0, 0), rbox(0.9, 0.3, 0.3, 0x3a3d40, 0.04, 0, 2.5, 0));
  mast.rotation.z = Math.PI / 2;
  mast.position.y = 0.12;
  put(group(mast), cx - side * 0.6, side > 0 ? -1.2 : -7.4, 0.2 + (side < 0 ? 1.4 : 0), 0);
  for (let i = 0; i < 5; i++) {
    const bag = rbox(0.6, 0.25, 0.4, SAND_BAG, 0.1, 0, 0.12, 0);
    const z = -10 + r() * 20;
    if (side < 0 && Math.abs(z) < 3.4) continue;
    put(group(bag), cx + (r() - 0.5) * 3, z, r() * 3, 0);
  }
  for (const z of side > 0 ? [-10.0, 9.6] : [-10.0, 10.0]) put(ammoBox(), cx + side * (0.6 + r()), z, r() * 3, 0);
  const cot = group(plank(1.9, 0.06, 0.7, OLIVE, 0, 0.42, 0), box(0.05, 0.42, 0.7, 0x3a3d40, -0.8, 0.21, 0), box(0.05, 0.42, 0.7, 0x3a3d40, 0.8, 0.21, 0));
  cot.rotation.z = 1.3;
  put(group(cot), cx + side * 1.0, side > 0 ? 9.0 : -10.2, 0.4, 0);
  // Des debris bas : on les enjambe (aucune collision, ils ne barrent jamais un passage).
  // Barbele arrache qui traine.
  const coil = coilRoll(3.4, 0.28);
  coil.position.y = 0.26;
  put(group(coil), cx + side * 1.2, side > 0 ? 8.6 : -1.0, side > 0 ? 0.3 : 1.5, 0);
  const m = shadow(mergeColored(g));
  scene.add(m);
  w.keep.add(m);
  w.solids.push(...solids);
  if (side > 0) lastStrip.east = solids; else lastStrip.west = solids;
  return m;
}

/** Un fut bleu (utilise ailleurs dans la ville). */
export const blueDrum = (): THREE.Group => drum(0x3f6a8a);
export { C };
