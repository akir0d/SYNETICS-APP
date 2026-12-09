// La ville (chapitre 2) : le Refuge sur le parking d'une galerie, la voie express bouchee au
// sud, le Centre et ses ilots de brique au nord, l'echangeur effondre a l'est, l'hopital a
// l'ouest, le supermarche, le canal, l'immeuble effondre. Plan : layout.ts (city()).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeColored } from '../bake';
import {
  C, blob, box, cyl, group, groundMat, mat, mesh, mixHex, plank, rbox, rng, shadow, uniqueMat, vgrad,
} from '../kit';
import { BLOCKS, CAMP, FARM, FARM_EAST_GATE, L, POND, STATION } from '../layout';
import type { Block } from '../layout';
import type { Segment } from '../physics';
import { drum, jersey } from '../props';
import { concreteTexture, dirtTexture, rippleTexture } from '../textures';
import { deadTree } from '../flora';
import { campGroundGeo, newWorld, streetLamp } from '../world';
import type { World } from '../world';
import { BRICKS, STONE_TRIM, brickBlock, officeBlock, quad, skyTower, smokeColumn } from './build';
import { CAR_TONES, burntBus, carMesh, placeCars } from './cars';
import type { CarKind, CarPlace } from './cars';
import { chainFence } from './fence';
import { armyTruck } from './refuge';
import { placeLotStages, refugeDecor, refugeDecorPlan } from './camp';
import { placeFoot } from './geom';
import { CP } from './plan';
import { cityGarage } from './garage';
import type { Circle } from '../physics';

export function buildCityWorld(scene: THREE.Scene): World {
  const w = newWorld();
  const r = rng(11);
  ground(scene, w);
  expressway(scene, w, r);
  centre(scene, w, r);
  overpass(scene, w, r);
  hospital(scene, w, r);
  market(scene, w, r);
  canal(scene, w);
  collapsed(scene, w, r);
  depot(scene, w, r);
  skyline(scene, w, r);
  for (const b of BLOCKS) wallBox(w, b);
  // Le garage du Refuge, sur la voie express, autour de ton pick-up (socle fige, toit a part).
  cityGarage(scene, w);
  // Limite nord (les socles des tours) et est.
  seg(w, -24, -45.5, 53, -45.5);
  seg(w, 53, -45.5, 53, STATION.minZ);
  // Le Refuge : mess, mats d'eclairage, cubes d'eau, sacs de sable (camp.ts). Le camion-radio,
  // ses ruines et celles des batiments viennent de city/buildings.ts (main.ts).
  const plan = refugeDecorPlan();
  // Les sacs de la porte sud, adosses au grillage : plus de coin ou se coincer entre eux et la cloture
  // en entrant vers le comptoir (0,5 m de jour ne laissait pas passer et piegeait le joueur).
  if (plan.anchors.bagsS) plan.anchors.bagsS.z = 10.35;
  refugeDecor(scene, w, r, plan);
  // Les terrains en ruine de part et d'autre du Refuge (quatre etats, les collisions de chacun).
  for (const side of ['east', 'west'] as const) {
    const lot = placeLotStages(scene, w, side, r);
    const solids = lot.solids.map((list) => list.map((c) => ({ ...c, off: true })));
    for (const list of solids) w.solids.push(...list);
    CITY_LOTS[side] = { stages: lot.stages, solids };
  }
  return w;
}

/** Ville : les quatre etats de chaque terrain en ruine et leurs collisions (main.ts choisit l'etat). */
export const CITY_LOTS: Partial<Record<'east' | 'west', { stages: THREE.Object3D[]; solids: Circle[][] }>> = {};

// ---------------------------------------------------------------- outils

function seg(w: World, x1: number, z1: number, x2: number, z2: number): Segment {
  const s: Segment = { x1, z1, x2, z2 };
  w.walls.push(s);
  return s;
}

function wallBox(w: World, b: Block): void {
  seg(w, b.x0, b.z0, b.x1, b.z0);
  seg(w, b.x1, b.z0, b.x1, b.z1);
  seg(w, b.x1, b.z1, b.x0, b.z1);
  seg(w, b.x0, b.z1, b.x0, b.z0);
}

/** Un aplat de sol (rectangle) a la hauteur y : fusionne au decor, sans ombre portee. */
function flat(scene: THREE.Object3D, x0: number, x1: number, z0: number, z1: number, y: number, color: number): THREE.Mesh {
  const m = new THREE.Mesh(planeGeo(x1 - x0, z1 - z0), groundMat(color));
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
const planes = new Map<string, THREE.PlaneGeometry>();
function planeGeo(w: number, d: number): THREE.PlaneGeometry {
  const k = `${w.toFixed(2)},${d.toFixed(2)}`;
  let g = planes.get(k);
  if (!g) planes.set(k, (g = new THREE.PlaneGeometry(w, d)));
  return g;
}

/** Trottoir : une dalle de 4 cm, bordure plus sombre cote rue. */
function walk(scene: THREE.Object3D, x0: number, x1: number, z0: number, z1: number): void {
  const m = box(x1 - x0, 0.04, z1 - z0, groundMat(0xc2bcb0), (x0 + x1) / 2, 0.02, (z0 + z1) / 2);
  m.castShadow = false;
  scene.add(m);
}

const ASPH = 0x5a5b5e;
const ASPH2 = 0x626266;
/** Le gravier clair de la cour du Refuge. */
const YARD = 0xb9b2a4;
/** Le plus grand Refuge et ses terrains en ruine : ni bitume, ni peinture de parking. */
const PARK_X = 19;
const PARK_Z = 11;
const PAINT = 0xe8e4d8;
const PAINT_Y = 0xd9b24a;

function dashes(scene: THREE.Object3D, x0: number, x1: number, z: number, color = PAINT, len = 2.2, gap = 2.4): void {
  for (let x = x0; x < x1 - len; x += len + gap) {
    const d = box(len, 0.01, 0.14, groundMat(color), x + len / 2, 0.024, z);
    d.castShadow = false;
    scene.add(d);
  }
}

function zebra(scene: THREE.Object3D, x: number, z0: number, z1: number, along: 'x' | 'z', width: number): void {
  const n = Math.floor((z1 - z0) / 0.9);
  for (let i = 0; i < n; i++) {
    const c = z0 + 0.45 + i * 0.9;
    const d = along === 'z'
      ? box(width, 0.01, 0.45, groundMat(PAINT), x, 0.025, c)
      : box(0.45, 0.01, width, groundMat(PAINT), c, 0.025, x);
    d.castShadow = false;
    scene.add(d);
  }
}

function hydrant(x: number, z: number): THREE.Group {
  return group(rcylLike(0.14, 0.62, 0xc9412f), cyl(0.18, 0.18, 0.08, 0xa8352a, 8, 0, 0.62, 0), box(0.44, 0.1, 0.1, 0xa8352a, 0, 0.4, 0))
    .translateX(x).translateZ(z);
}
function rcylLike(r0: number, h: number, color: number): THREE.Mesh {
  return cyl(r0, r0 * 1.15, h, color, 8, 0, h / 2, 0);
}

// ---------------------------------------------------------------- sol

function ground(scene: THREE.Scene, w: World): void {
  // Le sol de base : beton fissure (texture), nuances par sommet a grande echelle.
  const geo = new THREE.PlaneGeometry(170, 170, 34, 34);
  const pos = geo.getAttribute('position');
  const cols = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const n = Math.sin(x * 0.11 + 1.3) * Math.cos(y * 0.09 - 0.7) * 0.5 + Math.sin((x + y) * 0.05) * 0.5;
    cols.set([1 + n * 0.05, 1 + n * 0.05, 1 + n * 0.04], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const g = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: 0xa8a39a, map: concreteTexture(22), vertexColors: true }));
  g.rotation.x = -Math.PI / 2;
  g.receiveShadow = true;
  scene.add(g);
  // La cour du Refuge : gravier clair compacte (a part du decor fusionne : main.ts la redessine
  // a chaque taille du camp). Sous les anneaux des zones, rien ne brille ni ne raye le sol.
  const yard = new THREE.Mesh(
    campGroundGeo(CAMP.minX, CAMP.maxX, CAMP.minZ, CAMP.maxZ),
    new THREE.MeshLambertMaterial({ color: YARD, map: dirtTexture(2.5) }),
  );
  yard.rotation.x = -Math.PI / 2;
  yard.position.y = 0.01;
  yard.receiveShadow = true;
  scene.add(yard);
  w.keep.add(yard);
  w.campGround = yard;

  const Y = 0.012;
  // Le parking de la galerie, ses places peintes, seulement autour du Refuge : le plus grand camp
  // et ses terrains en ruine (x +-19, z +-11) restent nus (le bitume, peint par-dessus le decor,
  // couvrirait la dalle des terrains rases). Ses bandes debordent sur la cour : le grillage la borde.
  const offYard = (x: number, z: number, m: number) => Math.abs(x) - m > PARK_X || Math.abs(z) - m > PARK_Z;
  flat(scene, -22.5, 22.5, -11.8, -PARK_Z, Y, ASPH);
  flat(scene, -22.5, 22.5, PARK_Z, 11.6, Y, ASPH);
  flat(scene, -22.5, -PARK_X, -PARK_Z, PARK_Z, Y, ASPH);
  flat(scene, PARK_X, 22.5, -PARK_Z, PARK_Z, Y, ASPH);
  for (let x = -21; x <= 21; x += 2.6) {
    if (!offYard(x, 0, 0.05)) continue;
    for (const [z0, z1] of [[-10.6, -6.4], [6.2, 10.4]] as const) {
      const ln = box(0.1, 0.01, z1 - z0, groundMat(0xcfcac0), x, 0.022, (z0 + z1) / 2);
      ln.castShadow = false;
      scene.add(ln);
    }
  }
  for (const z of [-6.4, 6.2]) {
    dashes(scene, -21, -PARK_X, z, 0xcfcac0, 1.2, 1.0);
    dashes(scene, PARK_X, 21, z, 0xcfcac0, 1.2, 1.0);
  }
  // Taches d'huile, rustines de bitume (hors de la cour et des terrains).
  const r = rng(5);
  for (let i = 0; i < 26; i++) {
    const s = 0.4 + r() * 1.1;
    const tone = r() < 0.5 ? 0x48494c : 0x4f5053;
    const x = -21 + r() * 42;
    const z = -11 + r() * 22;
    const sz = 0.6 + r() * 0.6;
    if (!offYard(x, z, s)) continue;
    const o = cyl(s, s, 0.004, groundMat(tone), 10, x, 0.02, z);
    o.scale.z = sz;
    o.castShadow = false;
    scene.add(o);
  }
  // Trottoir le long de la voie express, cote camp.
  walk(scene, -85, STATION.minX, 11.6, 13.6);
  walk(scene, STATION.maxX, 85, 11.6, 13.6);
  // La cour de l'hopital : dalles claires.
  flat(scene, FARM.minX, FARM.maxX, FARM.minZ, FARM.maxZ, Y, 0xbdb7aa);
  // Le dessous de l'echangeur, le depot, le chantier : bitume fatigue et poussiere de gravats.
  flat(scene, 23, 53, -11.5, 4.6, Y, ASPH2);
  flat(scene, 29, 53, -45.5, -11.5, Y, 0xa59d8f);
  // Le quai du canal.
  flat(scene, -46, 22, 26.6, 29.2, Y, 0xbdb6a8);
}

// ---------------------------------------------------------------- voie express

function expressway(scene: THREE.Scene, w: World, r: () => number): void {
  const Y = 0.014;
  flat(scene, -85, 85, 13.6, 26.6, Y, 0x55575a);
  // Bandes de rive, pointilles des voies, la trouee pietonne vers le quai.
  for (const z of [13.85, 26.35]) {
    const ln = box(170, 0.01, 0.16, groundMat(PAINT), 0, 0.024, z);
    ln.castShadow = false;
    scene.add(ln);
  }
  for (const z of [15.85, 18.15, 22.75, 24.65]) {
    dashes(scene, -84, -0.2, z);
    dashes(scene, 4.2, 84, z);
  }
  zebra(scene, 2, 13.8, 26.6, 'z', 3.6);
  // Glissiere centrale en beton : de bout en bout, sauf dans la trouee.
  const barrier = (x0: number, x1: number) => {
    for (let x = x0; x < x1 - 0.1; x += 3.6) scene.add(shadow(at3(jersey(3.6), Math.min(x + 1.8, x1 - 1.8), 0, 20.75, 0)));
  };
  barrier(-85, -4);
  barrier(8, STATION.minX - 0.5);
  barrier(STATION.maxX + 0.5, 85);
  // Les bords de la trouee : separateurs rayes, perpendiculaires.
  for (const x of [-4.3, 8.3]) for (const z of [21.8, 23.7, 25.6]) scene.add(shadow(at3(jersey(1.8, true), x, 0, z, Math.PI / 2)));
  // Parapet bas entre les voies sud et le quai.
  for (const [x0, x1] of [[-46, -4], [8, 22]] as const) {
    scene.add(shadow(box(x1 - x0, 0.9, 0.3, C.concrete, (x0 + x1) / 2, 0.45, 26.75)));
  }

  // Le bouchon : trois voies pleines au sud ; tout est plein au-dela des limites.
  const cars: CarPlace[] = [];
  const kinds: CarKind[] = ['sedan', 'sedan', 'sedan', 'hatch', 'hatch', 'van', 'pickup', 'burnt'];
  const lane = (z: number, x0: number, x1: number, ry: number, skip = 0.1) => {
    let x = x0 + r() * 2;
    while (x < x1 - 2.4) {
      const kind = kinds[Math.floor(r() * kinds.length)]!;
      const len = kind === 'van' || kind === 'pickup' ? 4.8 : kind === 'hatch' ? 3.7 : 4.3;
      const cx = x + len / 2;
      if (r() > skip && !(x > -37 && x < -23 && z < 24.5) && !LANE_FREE.some((p) => Math.hypot(p.x - cx, p.z - z) < 3)) {
        const tw = r() < 0.12 ? (r() - 0.5) * 1.2 : (r() - 0.5) * 0.18;
        cars.push({ kind, x: x + len / 2, z: z + (r() - 0.5) * 0.3, ry: ry + tw, color: CAR_TONES[Math.floor(r() * CAR_TONES.length)]!, tilt: r() < 0.1 ? 0.04 : 0 });
      }
      x += len + 0.5 + r() * 1.4;
    }
  };
  for (const z of [21.85, 23.7, 25.55]) {
    lane(z, -54, -4.6, Math.PI);
    lane(z, 8.6, 23.3, Math.PI);
    lane(z, -86, -56, Math.PI, 0);
    lane(z, STATION.maxX + 1, 86, Math.PI, 0);
  }
  for (const z of [14.8, 16.75, 18.7]) {
    lane(z, -86, -57, 0, 0);
    lane(z, STATION.maxX + 1, 86, 0, 0);
  }
  placeCars(scene, cars);
  scene.add(shadow(at3(burntBus(), -30, 0, 22.8, 0.04)));

  // Lampadaires a crosse : aucun au sud du camp (|x| < 20, rien de haut devant le Refuge), ni a
  // moins de 3,5 m d'une place du poste de controle, d'une zone, d'une place de travail, de l'etal.
  const lens = uniqueMat(0xfff7d6, 0xfff2cc);
  lens.emissiveIntensity = 0.1;
  w.bulbMats.push(lens);
  const busy = busySpots();
  for (let x = -60; x <= 60; x += 13) {
    if (Math.abs(x) < 20 || (x > STATION.minX - 1 && x < STATION.maxX + 1)) continue;
    if (busy.some((b) => Math.hypot(b.x - x, b.z - 12.9) < 3.5)) continue;
    scene.add(shadow(streetLamp(w, lens, x, 12.9, 0)));
  }
  // Un cone oublie (bas : sans ombre). Les plaques d'egout et les poteaux couches sont ailleurs (bouches, noeuds).
  const cone = at3(group(cyl(0.05, 0.2, 0.62, 0xe8742a, 8, 0, 0.31, 0), box(0.46, 0.04, 0.46, 0x2b2b2b, 0, 0.02, 0)), -19.5, 0, 14.3, 0);
  cone.traverse((o) => { o.castShadow = false; });
  scene.add(cone);
  scene.add(shadow(at3(drum(0x3f6a8a), -27.5, 0, 12.6, r() * 3)));
  w.solids.push({ x: -27.5, z: 12.6, r: 0.4 });
}

/** at() qui garde la rotation x/z deja posee (seulement y). */
function at3<T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry: number): T {
  o.position.set(x, y, z);
  o.rotation.y = ry;
  return o;
}

// ---------------------------------------------------------------- le Centre

function centre(scene: THREE.Scene, w: World, r: () => number): void {
  const Y = 0.014;
  // Rues : la Rue Haute (devant la porte nord), l'avenue, la Rue Basse, la rue de l'ouest,
  // l'avenue de l'Est. Trottoirs devant les ilots.
  flat(scene, -24, 23, -18.8, -12.8, Y, ASPH);
  walk(scene, -24, 23, -12.8, -11.8);
  walk(scene, -19, 19, -20, -18.8);
  flat(scene, -2.6, 2.6, -46, -34.8, Y, ASPH);
  flat(scene, -2.6, 2.6, -31.2, -18.8, Y, ASPH);
  walk(scene, -4, -2.6, -36, -20);
  walk(scene, 2.6, 4, -46, -20);
  flat(scene, -19, 19, -34.8, -31.2, Y, ASPH);
  walk(scene, -19, -4, -31.2, -30);
  walk(scene, 4, 19, -31.2, -30);
  walk(scene, 4, 19, -36, -34.8);
  flat(scene, -23.8, -19.2, -46, -18.8, Y, ASPH);
  flat(scene, 19.2, 22.8, -46, -18.8, Y, ASPH);
  flat(scene, 23, 29, -46, -21, Y, ASPH2);
  dashes(scene, -23, -2.2, -15.8, PAINT_Y, 2, 2);
  dashes(scene, 2.2, 22, -15.8, PAINT_Y, 2, 2);
  dashes(scene, -18, -3, -33, PAINT_Y, 2, 2);
  dashes(scene, 3, 18, -33, PAINT_Y, 2, 2);
  zebra(scene, -21.2, -2.6, 2.6, 'x', 2.4);
  zebra(scene, -29.0, -2.6, 2.6, 'x', 1.8);
  zebra(scene, 0, -18.8, -12.8, 'z', 3.2);

  // Le square : pelouse, allees, kiosque, bancs, bouche de metro.
  flat(scene, -18.6, -4.4, -45.6, -36.2, 0.016, 0x7f9a4e);
  flat(scene, -18.6, -4.4, -36.8, -36.2, 0.02, 0xbdb7aa);
  flat(scene, -7.2, -4.4, -45.6, -36.2, 0.02, 0xbdb7aa);
  for (const x of [-17.2, -9.4]) {
    scene.add(shadow(at3(group(plank(1.6, 0.08, 0.45, C.wood, 0, 0.45, 0), plank(1.6, 0.4, 0.08, C.wood, 0, 0.7, -0.2),
      box(0.08, 0.45, 0.4, 0x3a3d40, -0.7, 0.22, 0), box(0.08, 0.45, 0.4, 0x3a3d40, 0.7, 0.22, 0)), x, 0, -36.6, Math.PI)));
    w.solids.push({ x, z: -36.6, r: 0.6 });
  }
  // La bouche de metro : escalier qui plonge vers le nord, garde-corps, mat sans enseigne.
  const metro = group(
    box(2.4, 0.02, 3.4, 0x1a1c1e, 0, 0.03, 0),
    box(0.14, 0.9, 3.4, 0x3a5a4a, -1.25, 0.45, 0), box(0.14, 0.9, 3.4, 0x3a5a4a, 1.25, 0.45, 0), box(2.6, 0.9, 0.14, 0x3a5a4a, 0, 0.45, -1.7),
    cyl(0.06, 0.06, 2.8, 0x3a5a4a, 6, 1.5, 1.4, 1.5), rbox(0.7, 0.7, 0.12, 0xd8d2c4, 0.04, 1.5, 2.9, 1.5),
  );
  for (let i = 0; i < 5; i++) metro.add(box(2.2, 0.05, 0.5, 0x4a4c4e, 0, 0.04, 1.2 - i * 0.6));
  scene.add(shadow(at3(metro, -5.8, 0, -38.6, 0)));
  for (const s of [-1, 1]) seg(w, -5.8 + s * 1.25, -40.3, -5.8 + s * 1.25, -36.9);
  seg(w, -7.05, -40.3, -4.55, -40.3);
  for (const [x, z] of [[-17.6, -44.6], [-6, -44.8]] as const) scene.add(shadow(at3(deadTree(r), x, 0, z, r() * 6)));

  // Les ilots de brique : rez-de-chaussee fusionne au decor, etages a part (la coupe).
  const block = (x0: number, x1: number, zN: number, zS: number, floors: number, shops: number, seed: number,
    opts: { escape?: number; sides?: ('E' | 'W')[]; north?: boolean; cut?: boolean } = {}) => {
    const tone = BRICKS[seed % BRICKS.length]!;
    const b = brickBlock({ x0, x1, zN, zS, floors, tone, shops, seed, escape: opts.escape, sides: opts.sides, north: opts.north });
    scene.add(shadow(b.ground));
    const up = shadow(mergeColored(b.upper));
    scene.add(up);
    if (opts.cut) {
      w.keep.add(up);
      w.cuts.push({ obj: up, x0, x1, zN, zS, yb: 3.5, yt: b.height + 3, k: 1 });
    }
    return b;
  };
  block(-19, -12, -30, -20, 2, 2, 1, { escape: 3.5, sides: ['W'], north: true, cut: true });
  block(-12, -4, -30, -20, 3, 2, 2, { sides: ['E'], north: true, cut: true });
  block(4, 11, -30, -20, 2, 2, 3, { sides: ['W'], north: true, cut: true });
  block(11, 19, -30, -20, 3, 2, 4, { escape: 4, sides: ['E'], north: true, cut: true });
  // La pharmacie : une croix verte en drapeau (sans texte).
  const cross = group(box(0.9, 0.9, 0.12, 0xf4efe4, 0, 0, 0), box(0.62, 0.2, 0.16, 0x3fa05a, 0, 0, 0), box(0.2, 0.62, 0.16, 0x3fa05a, 0, 0, 0), box(0.6, 0.06, 0.06, 0x3a3d40, -0.6, 0, 0));
  cross.rotation.y = Math.PI / 2;
  scene.add(shadow(at3(cross, -5.6, 3.1, -19.3, Math.PI / 2)));
  // L'immeuble de l'avenue (5 etages, adosse a la limite nord : il ne cache jamais).
  const big = brickBlock({ x0: 4, x1: 19, zN: -48, zS: -36, floors: 5, tone: 0xc9b9a0, shops: 3, seed: 9, sides: ['W'] });
  scene.add(shadow(big.ground), shadow(big.upper));
  // Au-dela de la limite nord : facades derriere le square, tours plus loin.
  scene.add(shadow(officeBlock(-24, -12.5, -60, -47, 16, 0xb8b2a6, 0x3a4650, 3)));
  const back = brickBlock({ x0: -12.5, x1: -3.5, zN: -58, zS: -47, floors: 4, tone: 0x9a4a38, shops: 2, seed: 12, sides: ['E'] });
  scene.add(shadow(back.ground), shadow(back.upper));
  scene.add(shadow(officeBlock(-3.5, 4, -62, -50, 22, 0xa89f92, 0x46525c, 5)));

  // Mobilier : lampadaires de la Rue Haute, feux, bouches d'incendie, poubelles, voitures garees.
  const lens = uniqueMat(0xfff7d6, 0xfff2cc);
  lens.emissiveIntensity = 0.1;
  w.bulbMats.push(lens);
  for (const x of [-15.5, -7.5, 7.5, 15.5]) scene.add(shadow(streetLamp(w, lens, x, -19.3, 0)));
  for (const x of [-10, 10]) scene.add(shadow(streetLamp(w, lens, x, -30.6, 0)));
  const amber = uniqueMat(0xf2a33a, 0xf2a33a);
  amber.emissiveIntensity = 0.15;
  w.bulbMats.push(amber);
  for (const [x, z, ry] of [[3.4, -19.4, 0], [-3.4, -30.6, Math.PI]] as const) {
    const t = group(cyl(0.08, 0.1, 4.6, 0x3a3d40, 8, 0, 2.3, 0), box(3, 0.12, 0.12, 0x3a3d40, -1.5, 4.5, 0),
      rbox(0.36, 0.9, 0.3, 0x2b2b2b, 0.05, -2.6, 4.0, 0), box(0.2, 0.2, 0.05, amber, -2.6, 4.2, 0.16));
    scene.add(shadow(at3(t, x, 0, z, ry)));
  }
  for (const [x, z] of [[-17.5, -19.7], [6.2, -19.7], [-3.6, -36.9]] as const) {
    scene.add(shadow(hydrant(x, z)));
    w.solids.push({ x, z, r: 0.25 });
  }
  for (const [x, z] of [[-12.8, -19.65], [15.6, -19.65], [3.6, -29.0]] as const) {
    scene.add(shadow(at3(group(cyl(0.3, 0.26, 0.9, 0x3f6a4a, 10, 0, 0.45, 0), cyl(0.33, 0.33, 0.06, 0x2f5a3a, 10, 0, 0.92, 0)), x, 0, z, 0)));
    w.solids.push({ x, z, r: 0.35 });
  }
  // Voitures abandonnees hors des passages : encastree au coin du square, au fond de la rue ouest.
  const parked: [CarKind, number, number, number][] = [['sedan', -16.8, -37.2, 0.5], ['van', -21.5, -43.6, 1.57]];
  for (const [k, x, z, ry] of parked) {
    const c = carMesh(k, CAR_TONES[Math.floor(r() * CAR_TONES.length)]!);
    scene.add(at3(c, x, 0, z, ry));
    const len = k === 'van' ? 2.0 : 1.7;
    w.solids.push({ x: x - Math.cos(ry) * len * 0.6, z: z + Math.sin(ry) * len * 0.6, r: 1.0 }, { x: x + Math.cos(ry) * len * 0.6, z: z - Math.sin(ry) * len * 0.6, r: 1.0 });
  }
}

// ---------------------------------------------------------------- l'echangeur

function overpass(scene: THREE.Scene, w: World, r: () => number): void {
  const X0 = 23;
  const X1 = 29;
  const cx = (X0 + X1) / 2;
  const TOP = 7.5;
  const deckC = 0xa8a196;
  // Piles et chevetres.
  for (const z of [-46, -34]) {
    for (const x of [24.1, 27.9]) {
      scene.add(shadow(vgrad(cyl(0.62, 0.7, TOP - 0.9, deckC, 12, x, (TOP - 0.9) / 2, z), mixHex(deckC, 0x3a3833, 0.3), deckC)));
      w.solids.push({ x, z, r: 0.8 });
    }
    scene.add(shadow(box(6.6, 0.8, 1.4, mixHex(deckC, 0x000000, 0.1), cx, TOP - 1.3, z)));
  }
  // Le tablier, par travees (chacune se replie si elle cache le joueur).
  const span = (zN: number, zS: number) => {
    const g = new THREE.Group();
    const len = zS - zN;
    const zc = (zN + zS) / 2;
    g.add(box(6.2, 0.9, len, deckC, cx, TOP - 0.45, zc));
    g.add(box(6.0, 0.02, len, 0x56575a, cx, TOP + 0.01, zc));
    for (const x of [X0 + 0.15, X1 - 0.15]) g.add(box(0.3, 0.95, len, C.concrete, x, TOP + 0.47, zc));
    g.add(box(0.1, 0.01, len, PAINT, cx, TOP + 0.03, zc));
    // Voitures figees sur le pont (on voit leur silhouette d'en bas).
    for (let z = zN + 2.5; z < zS - 2.5; z += 5.5 + r() * 2) {
      const c = carMesh(r() < 0.3 ? 'van' : 'sedan', CAR_TONES[Math.floor(r() * CAR_TONES.length)]!);
      c.position.set(cx + (r() < 0.5 ? -1.4 : 1.4), TOP + 0.02, z);
      c.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.3;
      g.add(c);
    }
    const m = shadow(mergeColored(g));
    // Pivot au bas du tablier : la travee se replie vers le bas.
    m.position.y = TOP - 0.9;
    for (const c of m.children) c.position.y -= TOP - 0.9;
    scene.add(m);
    w.keep.add(m);
    w.cuts.push({ obj: m, x0: X0, x1: X1, zN, zS, yb: TOP - 0.9, yt: TOP + 1.6, k: 1 });
  };
  span(-64, -46);
  span(-46, -34);
  span(-34, -22);
  // La travee effondree : une dalle en pente du chevetre au sol (la rampe), ferraillage, gravats.
  const ramp = new THREE.Group();
  const dz = 21 - 11.5;
  const L2 = Math.hypot(dz, TOP);
  const slab = box(6.0, 0.8, L2, deckC, 0, 0, 0);
  const tilt = Math.atan2(TOP, dz);
  slab.rotation.x = tilt;
  slab.position.set(cx, TOP / 2 - 0.2, -(21 + 11.5) / 2);
  ramp.add(slab);
  const top = box(5.8, 0.02, L2, 0x56575a, 0, 0, 0);
  top.rotation.x = tilt;
  top.position.set(cx, TOP / 2 + 0.21, -(21 + 11.5) / 2);
  ramp.add(top);
  for (let i = 0; i < 9; i++) {
    const bar = cyl(0.03, 0.03, 1.4 + r(), 0x6a4a3a, 4, X0 + 0.6 + i * 0.6, TOP + 0.3, -21.6);
    bar.rotation.x = 0.4 + r() * 0.5;
    ramp.add(bar);
  }
  for (let i = 0; i < 6; i++) ramp.add(blob(0.4 + r() * 0.5, i % 2 ? C.concrete : C.concreteDark, X0 + 0.8 + r() * 4.5, 0.2, -11.8 - r() * 1.2, 0));
  const rm = shadow(mergeColored(ramp));
  scene.add(rm);
  w.keep.add(rm);
  w.cuts.push({ obj: rm, x0: X0, x1: X1, zN: -22, zS: -11.5, yb: 0, yt: TOP + 0.6, k: 1 });
}

// ---------------------------------------------------------------- l'hopital

function hospital(scene: THREE.Scene, w: World, r: () => number): void {
  const F = FARM;
  // Le batiment principal, au nord de la cour (hors de la zone jouable) : 4 etages.
  const wall = 0xe6e0d4;
  const g = new THREE.Group();
  const x0 = -54;
  const x1 = -24;
  const zN = -24;
  const zS = -12.2;
  const H = 14;
  g.add(vgrad(box(x1 - x0, H, zS - zN, wall, (x0 + x1) / 2, H / 2, (zN + zS) / 2), mixHex(wall, 0x6f6a60, 0.3), wall));
  g.add(box(x1 - x0 + 0.4, 0.5, zS - zN + 0.4, 0xc9c2b4, (x0 + x1) / 2, H + 0.1, (zN + zS) / 2));
  for (let f = 0; f < 4; f++) {
    const y = 2 + f * 3.2;
    g.add(quad(x1 - x0 - 1.2, 1.3, 0x5a7080, (x0 + x1) / 2, y, zS + 0.015));
    for (let x = x0 + 1.5; x < x1 - 1; x += 2.2) g.add(quad(0.18, 1.4, 0xcfc8ba, x, y, zS + 0.025));
    // Quelques vitres brisees (noires), une fenetre condamnee.
    for (let k = 0; k < 3; k++) g.add(quad(1.6, 1.2, 0x15181a, x0 + 2 + r() * (x1 - x0 - 4), y, zS + 0.03));
  }
  for (let f = 0; f < 4; f++) g.add(quad(10, 1.3, 0x5a7080, x1 + 0.015, 2 + f * 3.2, (zN + zS) / 2, 'E'));
  // Grande croix verte sur la facade, auvent des urgences et ses poteaux.
  g.add(box(2.6, 0.8, 0.1, 0x3fa05a, -41, 11.2, zS + 0.05), box(0.8, 2.6, 0.1, 0x3fa05a, -41, 11.2, zS + 0.05));
  const er = -36;
  g.add(rbox(7.4, 0.36, 3.4, 0xf4efe4, 0.06, er, 3.4, zS + 1.6), box(7.5, 0.4, 0.1, 0x3fa05a, er, 3.4, zS + 3.32));
  for (const sx of [-3.2, 3.2]) g.add(cyl(0.12, 0.12, 3.3, 0xb9b1a3, 8, er + sx, 1.65, zS + 3.0));
  g.add(quad(4, 2.6, 0x23282c, er, 1.3, zS + 0.02));
  scene.add(shadow(g));
  for (const sx of [-3.2, 3.2]) w.solids.push({ x: er + sx, z: zS + 3.0, r: 0.2 });
  // Annexe basse a l'ouest.
  scene.add(shadow(officeBlock(-66, -54, -26, -14, 9, 0xd8d2c4, 0x5a7080, 7)));

  // L'enceinte de la cour : vieux grillage vert (remplace par la palissade de la ferme).
  const fence = new THREE.Group();
  const segs: Segment[] = [];
  const run = (x1: number, z1: number, x2: number, z2: number) => {
    fence.add(chainFence(x1, z1, x2, z2, 2.2, 0x4f7a5a, 0x9fc4a8));
    const s = { x1, z1, x2, z2 };
    segs.push(s);
    w.walls.push(s);
  };
  run(F.minX, F.minZ, F.maxX, F.minZ);
  run(F.minX, F.minZ, F.minX, F.maxZ);
  run(F.maxX, F.minZ, F.maxX, FARM_EAST_GATE.z0);
  run(F.maxX, FARM_EAST_GATE.z1, F.maxX, F.maxZ);
  run(F.minX, F.maxZ, F.gateX - F.gate, F.maxZ);
  run(F.gateX + F.gate, F.maxZ, F.maxX, F.maxZ);
  const fm = mergeFence(fence);
  scene.add(fm);
  w.keep.add(fm);
  w.farmFence = { mesh: fm, segs };
  // Portail est (cote camp), ferme par une chaine tant que l'entree de la cour est bouchee.
  const bar = mergeFence(group(chainFence(F.maxX, FARM_EAST_GATE.z0, F.maxX, FARM_EAST_GATE.z1, 2.0, 0x4f7a5a, 0x9fc4a8)));
  const barSeg = { x1: F.maxX, z1: FARM_EAST_GATE.z0, x2: F.maxX, z2: FARM_EAST_GATE.z1 };
  w.walls.push(barSeg);
  scene.add(bar);
  w.keep.add(bar);
  w.farmEastBar = { mesh: bar, seg: barSeg };
  w.locks.west = { x1: F.gateX - F.gate, z1: F.maxZ, x2: F.gateX + F.gate, z2: F.maxZ };
  w.walls.push(w.locks.west);

  // Le pavillon des urgences (a la place de la maison de ferme) : prefabrique blanc effondre.
  const hx = L.farmhouse.x;
  const hz = L.farmhouse.z;
  const pw = (m: THREE.Mesh) => vgrad(m, mixHex(0xe6e0d4, 0x8a8278, 0.35), 0xeee8dc);
  const pav = group(
    pw(box(5, 2.7, 0.2, 0xe6e0d4, 0, 1.35, -1.8)), pw(box(0.2, 2.7, 3.6, 0xe6e0d4, -2.5, 1.35, 0)), pw(box(0.2, 1.5, 3.6, 0xe6e0d4, 2.5, 0.75, 0)),
    pw(box(2.4, 1.9, 0.2, 0xe6e0d4, -1.3, 0.95, 1.8)),
    box(2.6, 0.6, 0.12, 0x3fa05a, -1.3, 2.2, 1.9),
  );
  const roofP = box(5.4, 0.18, 2.6, 0xc9c2b4, 0.3, 2.2, -0.6);
  roofP.rotation.set(0.25, 0, -0.3);
  pav.add(roofP);
  pav.add(plank(1.8, 0.1, 0.6, 0x9aa0a3, 0.8, 0.45, 0.6), blob(0.4, 0xe6e0d4, 1.4, 0.15, 1.0));
  for (let i = 0; i < 3; i++) pav.add(cyl(0.1, 0.1, 0.9, 0x5f8a85, 8, 1.6 + i * 0.25, 0.45, -1.3));
  scene.add(shadow(at3(pav, hx, 0, hz, 0)));
  // Ses collisions : l'emprise du plan (CP.foot.farmhouse), la meme que verifie l'outil de controle.
  w.solids.push(...placeFoot(CP.foot.farmhouse!, hx, hz, 0));
}

// ---------------------------------------------------------------- le supermarche

function market(scene: THREE.Scene, w: World, r: () => number): void {
  const S = STATION;
  // L'enclos : garde-corps du parking (cloture basse), entree a l'ouest.
  const rails = new THREE.Group();
  const run = (x1: number, z1: number, x2: number, z2: number) => {
    rails.add(lowRail(x1, z1, x2, z2));
    seg(w, x1, z1, x2, z2);
  };
  run(S.minX, S.minZ, S.maxX, S.minZ);
  run(S.minX, S.maxZ, S.maxX, S.maxZ);
  run(S.maxX, S.minZ, S.maxX, S.maxZ);
  run(S.minX, S.minZ, S.minX, S.gateZ - S.gate);
  run(S.minX, S.gateZ + S.gate, S.minX, S.maxZ);
  scene.add(shadow(rails));
  w.locks.east = { x1: S.minX, z1: S.gateZ - S.gate, x2: S.minX, z2: S.gateZ + S.gate };
  w.walls.push(w.locks.east);
  // Parvis et parking du supermarche.
  flat(scene, S.minX, S.maxX, S.minZ, 13.6, 0.014, 0x8f8d88);
  flat(scene, S.minX, S.maxX, 26.6, S.maxZ, 0.014, 0x8f8d88);
  // L'auvent des pompes : dalle blanche, bandeau vert sans enseigne.
  const { x, z } = L.canopy;
  const canopy = group(
    rbox(7.2, 0.3, 4.2, C.white, 0.08, 0, 3.7, 0),
    rbox(7.25, 0.32, 0.2, 0x3f6a4a, 0.06, 0, 3.7, 2.1), rbox(7.25, 0.32, 0.2, 0x3f6a4a, 0.06, 0, 3.7, -2.1),
  );
  for (const sx of [-3, 3]) canopy.add(rbox(0.3, 3.6, 0.3, C.concrete, 0.06, sx, 1.8, 0), plank(0.46, 0.32, 0.46, C.concreteDark, sx, 0.16, 0));
  scene.add(shadow(at3(canopy, x, 0, z, 0)));
  w.solids.push({ x: x - 3, z, r: 0.35 }, { x: x + 3, z, r: 0.35 });
  // Le supermarche : bardage beige, vitrine sombre (brisee par endroits), porte automatique.
  const sx0 = 39.5;
  const sx1 = 49.5;
  const szN = 5.5;
  const szS = 12.5;
  const SH = 6.5;
  const tone = 0xd8d0c0;
  const lower = new THREE.Group();
  lower.add(vgrad(box(sx1 - sx0, 3.5, szS - szN, tone, (sx0 + sx1) / 2, 1.75, (szN + szS) / 2), mixHex(tone, 0x6f685c, 0.3), tone));
  lower.add(quad(sx1 - sx0 - 0.8, 2.4, 0x2e3a42, (sx0 + sx1) / 2, 1.5, szS + 0.015));
  for (let k = 0; k < 5; k++) lower.add(quad(0.9 + r() * 0.8, 1.2 + r(), 0x101214, sx0 + 1 + r() * 8, 1.2 + r() * 0.6, szS + 0.025));
  lower.add(quad(2, 2.4, 0x0c0d0e, 44, 1.2, szS + 0.03));
  for (let px = sx0 + 0.6; px < sx1; px += 1.8) lower.add(quad(0.12, 2.5, 0xb9c0c4, px, 1.5, szS + 0.035));
  scene.add(shadow(lower));
  const upper = new THREE.Group();
  upper.add(box(sx1 - sx0, SH - 3.5, szS - szN, mixHex(tone, 0xffffff, 0.05), (sx0 + sx1) / 2, (SH - 3.5) / 2, (szN + szS) / 2));
  upper.add(box(sx1 - sx0 + 0.3, 1.1, 0.3, 0x3f6a4a, (sx0 + sx1) / 2, 1.6, szS + 0.1));
  upper.add(box(6, 0.5, 0.32, 0xeeeee6, (sx0 + sx1) / 2, 1.6, szS + 0.12));
  upper.add(rbox(1.4, 0.8, 1.0, 0xb9c0c4, 0.08, 42, SH - 3.5 + 0.4, 8), rbox(1.4, 0.8, 1.0, 0xb9c0c4, 0.08, 47, SH - 3.5 + 0.4, 8));
  const um = shadow(mergeColored(upper));
  um.position.y = 3.5;
  scene.add(um);
  w.keep.add(um);
  w.cuts.push({ obj: um, x0: sx0, x1: sx1, zN: szN, zS: szS, yb: 3.5, yt: SH, k: 1 });
  seg(w, sx0, szN, sx1, szN);
  seg(w, sx0, szN, sx0, szS);
  seg(w, sx1, szN, sx1, szS);
  seg(w, sx0, szS, 43, szS);
  seg(w, 45, szS, sx1, szS);
  // Le panneau de prix vierge (les rayons renverses sur le parvis sont des noeuds de recuperation).
  scene.add(shadow(at3(group(cyl(0.13, 0.15, 5, 0x6f7479, 8, 0, 2.5, 0), rbox(1.6, 1.4, 0.2, C.white, 0.06, 0, 5, 0), rbox(1.6, 0.3, 0.22, 0x3f6a4a, 0.05, 0, 5.5, 0)), 27.5, 0, 8, 0)));
  w.solids.push({ x: 27.5, z: 8, r: 0.3 });
}

/** Garde-corps bas du parking (tube et poteaux). */
function lowRail(x1: number, z1: number, x2: number, z2: number): THREE.Group {
  const g = new THREE.Group();
  const len = Math.hypot(x2 - x1, z2 - z1);
  const n = Math.max(1, Math.round(len / 2.4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    g.add(cyl(0.05, 0.05, 1.0, 0x6f7479, 6, x1 + (x2 - x1) * t, 0.5, z1 + (z2 - z1) * t));
  }
  const ang = Math.atan2(z2 - z1, x2 - x1);
  for (const y of [0.55, 1.0]) {
    const rail = box(len, 0.06, 0.06, 0x8f969c, (x1 + x2) / 2, y, (z1 + z2) / 2);
    rail.rotation.y = -ang;
    g.add(rail);
  }
  return g;
}

// ---------------------------------------------------------------- le canal

function canal(scene: THREE.Scene, w: World): void {
  const x0 = POND.x - POND.rx;
  const x1 = POND.x + POND.rx;
  const zN = 29.2;
  const zS = 36.2;
  const waterMat = new THREE.MeshPhongMaterial({
    color: 0xffffff, vertexColors: true, specular: 0x9cc6d2, shininess: 60, bumpMap: rippleTexture(), bumpScale: 0.8,
  });
  w.water = waterMat;
  const geo = new THREE.PlaneGeometry(x1 - x0, zS - zN, 34, 4);
  const p = geo.getAttribute('position');
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = Math.abs(p.getY(i)) / ((zS - zN) / 2);
    c.setHex(0x2f5f66).lerp(new THREE.Color(0x5a8a86), k * k);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 0.7);
  const water = new THREE.Mesh(geo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set((x0 + x1) / 2, 0.02, (zN + zS) / 2);
  water.receiveShadow = true;
  scene.add(water);
  // Les quais : parapet de beton et sa margelle (ouvert au ponton et a l'escalier).
  const d0 = L.dock.x - 0.75;
  const d1 = L.dock.x + 0.75;
  const parapet = (a: number, b: number, z: number) => {
    scene.add(shadow(box(b - a, 0.62, 0.34, C.concreteDark, (a + b) / 2, 0.31, z)), shadow(box(b - a + 0.04, 0.1, 0.44, C.concrete, (a + b) / 2, 0.66, z)));
  };
  parapet(x0, -18.9, zN - 0.12);
  parapet(-17.1, d0, zN - 0.12);
  parapet(d1, x1, zN - 0.12);
  parapet(x0 - 8, x1 + 2, zS + 0.12);
  for (const x of [x0 - 0.17, x1 + 0.17]) scene.add(shadow(box(0.34, 0.62, zS - zN + 0.5, C.concreteDark, x, 0.31, (zN + zS) / 2)));
  flat(scene, x0 - 8, x1 + 2, zS + 0.3, zS + 2.4, 0.012, 0xbdb6a8);
  seg(w, x0, zN, d0, zN);
  seg(w, d1, zN, x1, zN);
  w.locks.dock = { x1: d0, z1: zN, x2: d1, z2: zN };
  w.walls.push(w.locks.dock);
  seg(w, x0, 26.5, x0, zN);
  seg(w, x1, 26.5, x1, zN);
  // L'escalier du quai (vers l'eau), a l'ouest.
  for (let i = 0; i < 4; i++) scene.add(shadow(box(1.6, 0.1, 0.4, C.concreteDark, -18, 0.06 + (3 - i) * 0.04, zN + 0.3 + i * 0.4)));
  // Rive sud : entrepots bas (hors limites), on voit surtout leurs toits.
  const tones = [0xb8b2a6, 0x9a9890, 0xc4b8a2, 0xa89f92];
  let i = 0;
  for (let x = x0 - 6; x < x1 + 6; x += 15) {
    const t = tones[i++ % tones.length]!;
    const h = 4.5 + (i % 3) * 0.8;
    scene.add(shadow(group(vgrad(box(13, h, 9, t, x + 6.5, h / 2, zS + 7.4), mixHex(t, 0x3a3833, 0.3), t),
      box(13.2, 0.3, 9.2, mixHex(t, 0x000000, 0.2), x + 6.5, h + 0.15, zS + 7.4))));
  }
}

// ---------------------------------------------------------------- l'immeuble effondre

function collapsed(scene: THREE.Scene, w: World, r: () => number): void {
  // Le moignon de la tour, au nord (hors limites) : etages a nu, sommet dechiquete.
  const stump = new THREE.Group();
  const t = 0xb8b2a6;
  stump.add(vgrad(box(14, 18, 12, t, 0, 9, 0), mixHex(t, 0x3a3833, 0.3), t));
  for (let i = 0; i < 6; i++) stump.add(box(2 + r() * 3, 2 + r() * 6, 2 + r() * 3, t, -5 + r() * 10, 18 + r() * 3, -4 + r() * 8));
  for (let f = 1; f < 6; f++) stump.add(quad(13, 1.2, 0x2e3439, 0, f * 3, 6.02));
  scene.add(shadow(at3(stump, 45, 0, -54, 0.1)));
  // Les gravats : crêtes basses (moins de 4 m), dalles basculees, ferraillage.
  const mounds: [number, number, number][] = [[49, -40, 3.2], [41.5, -42, 2.6], [51, -24, 2.6], [32.5, -41, 2.0], [48.5, -14.5, 1.6], [33, -28, 1.4]];
  const dust = [C.concrete, mixHex(C.concrete, C.concreteDark, 0.5), C.concreteDark, 0xa59d8f];
  for (const [x, z, h] of mounds) {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const b = blob(h * (0.5 + r() * 0.4), dust[i % dust.length]!, (r() - 0.5) * h * 1.6, 0, (r() - 0.5) * h * 1.4, 0);
      b.scale.y = 0.55;
      g.add(b);
    }
    for (let i = 0; i < 3; i++) {
      const s = box(1.6 + r() * 1.4, 0.25, 1.2 + r(), C.concrete, (r() - 0.5) * h, h * 0.4 + r() * 0.4, (r() - 0.5) * h);
      s.rotation.set(r() - 0.5, r() * 3, r() - 0.5);
      g.add(s);
    }
    for (let i = 0; i < 4; i++) {
      const bar = cyl(0.03, 0.03, 1.2 + r(), 0x6a4a3a, 4, (r() - 0.5) * h, h * 0.5, (r() - 0.5) * h);
      bar.rotation.set(r() - 0.5, 0, r() - 0.5);
      g.add(bar);
    }
    scene.add(shadow(at3(g, x, 0, z, r() * 3)));
    w.solids.push({ x, z, r: h * 0.9 });
  }
  // Un pan de facade couche a plat, ses fenetres vers le ciel.
  const panel = group(box(8, 0.3, 4.5, t, 0, 0.15, 0));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) panel.add(quad(1.2, 1.4, 0x2e3439, -2.6 + i * 2.6, 0.31, -1 + j * 2.2, 'U'));
  scene.add(shadow(at3(panel, 42, 0, -36.6, 0.35)));
  w.solids.push({ x: 40, z: -37.3, r: 1.6 }, { x: 44, z: -35.9, r: 1.6 });
}

// ---------------------------------------------------------------- le depot de depannage

function depot(scene: THREE.Scene, w: World, r: () => number): void {
  // Une depanneuse et des voitures de fourriere alignees.
  const tow = group(rbox(2.0, 1.7, 2.2, 0xd9b24a, 0.15, 1.8, 1.25, 0), box(0.9, 0.6, 2.0, 0x2b3136, 2.2, 1.7, 0),
    box(3.4, 0.4, 2.2, 0x3a3d40, -0.8, 0.8, 0), box(2.8, 0.18, 0.18, 0x55595c, -1.4, 2.2, 0));
  tow.children[3]!.rotation.z = 0.5;
  for (const x of [-1.6, 1.8]) for (const s of [-1, 1]) tow.add(cyl(0.45, 0.45, 0.3, 0x262626, 10, x, 0.45, s * 1.0).rotateX(Math.PI / 2));
  const T = CP.decor.towTruck;
  scene.add(shadow(at3(tow, T.x, 0, T.z, T.ry)));
  w.solids.push(...placeFoot(T.foot, T.x, T.z, T.ry));
  // Le camion militaire brule pendant la chute du Refuge, pousse au fond du depot.
  scene.add(shadow(at3(armyTruck(true), 46.2, 0, 1.8, 0.05)));
  w.solids.push({ x: 44.2, z: 1.8, r: 1.2 }, { x: 46.6, z: 1.8, r: 1.2 }, { x: 49.0, z: 1.8, r: 1.2 });
  const kinds: CarKind[] = ['sedan', 'hatch', 'sedan', 'pickup', 'burnt', 'sedan'];
  let k = 0;
  for (const z of [-8.8, -4.4]) {
    for (let x = 42; x < 51; x += 3.0) {
      const kind = kinds[k++ % kinds.length]!;
      const c = carMesh(kind, CAR_TONES[(k * 3) % CAR_TONES.length]!);
      scene.add(at3(c, x, 0, z, Math.PI / 2 + (r() - 0.5) * 0.2));
      w.solids.push({ x, z: z - 1.2, r: 1.0 }, { x, z: z + 1.2, r: 1.0 });
    }
  }
}

// ---------------------------------------------------------------- l'horizon

function skyline(scene: THREE.Scene, w: World, r: () => number): void {
  const tones = [0x8f969c, 0xa8a196, 0x7d8790, 0xb8b2a6, 0x9a9890, 0x6f7a82, 0xc4b8a2];
  const all = new THREE.Group();
  const lit = new THREE.Group();
  const win = uniqueMat(0xffd27a, 0xffc860);
  win.emissiveIntensity = 0.1;
  w.bulbMats.push(win);
  const tower = (x: number, z: number, wd: number, dp: number, h: number) => {
    all.add(skyTower(x, z, wd, dp, h, tones[Math.floor(r() * tones.length)]!, Math.floor(r() * 4)));
    // Quelques fenetres encore allumees (des groupes electrogenes, la-bas).
    for (let i = 0; i < 3; i++) if (r() < 0.6) lit.add(mesh(new THREE.PlaneGeometry(1.2, 1.0), win, x - wd / 2 + 1 + r() * (wd - 2), 3 + r() * (h - 6), z + dp / 2 + 0.05));
  };
  for (let x = -84; x <= 84; x += 11 + r() * 4) tower(x, -70 - r() * 18, 9 + r() * 5, 9 + r() * 4, 26 + r() * 46);
  for (let z = -50; z <= 36; z += 14 + r() * 4) {
    tower(-68 - r() * 12, z, 10 + r() * 4, 10, 18 + r() * 26);
    tower(68 + r() * 12, z, 10 + r() * 4, 10, 18 + r() * 26);
  }
  for (let x = -70; x <= 70; x += 16 + r() * 4) tower(x, 58 + r() * 10, 12, 10, 10 + r() * 14);
  const m = mergeColored(all);
  m.traverse((o) => { o.castShadow = false; });
  scene.add(m);
  w.keep.add(m);
  const litM = mergeSameMaterial(lit);
  scene.add(litM);
  w.keep.add(litM);
  // Les panaches de fumee au-dessus du Centre.
  const smoke = new THREE.Group();
  for (const [x, z, h] of [[-38, -80, 40], [8, -94, 46], [52, -78, 36], [-74, -24, 30], [70, 6, 28]] as const) {
    const s = smokeColumn(h, Math.round(x * 7 + z));
    s.position.set(x, 10, z);
    smoke.add(s);
  }
  const sm = mergeColored(smoke);
  sm.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  scene.add(sm);
  w.keep.add(sm);
}

// ---------------------------------------------------------------- clotures (fusion par materiau)

/**
 * Fusionne un groupe de clotures : les pieces a couleur partagee en un maillage, le grillage
 * (texture a trous) en un second. Deux appels de dessin pour toute une enceinte.
 */
export function mergeFence(g: THREE.Group): THREE.Group {
  const out = mergeColored(g);
  // mergeColored garde a part les maillages textures : on les regroupe par materiau.
  const byMat = new Map<THREE.Material, THREE.Mesh[]>();
  for (const c of [...out.children]) {
    const m = c as THREE.Mesh;
    if (!m.isMesh || !(m.material as THREE.MeshLambertMaterial).map) continue;
    let l = byMat.get(m.material as THREE.Material);
    if (!l) byMat.set(m.material as THREE.Material, (l = []));
    l.push(m);
  }
  for (const [material, list] of byMat) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      m.updateMatrix();
      const gg = m.geometry.clone();
      gg.applyMatrix4(m.matrix);
      return gg;
    });
    const merged = mergeGeoms(geos);
    if (!merged) continue;
    for (const m of list) out.remove(m);
    const one = new THREE.Mesh(merged, material);
    one.castShadow = false;
    one.receiveShadow = true;
    out.add(one);
  }
  return out;
}

function mergeGeoms(list: THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  const keep = ['position', 'normal', 'uv'];
  for (const g of list) for (const n of Object.keys(g.attributes)) if (!keep.includes(n)) g.deleteAttribute(n);
  return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);
}

/** Fusionne en un maillage les maillages d'un groupe qui partagent le meme materiau. */
export function mergeSameMaterial(g: THREE.Group): THREE.Group {
  g.updateMatrixWorld(true);
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const gg = m.geometry.clone();
    gg.applyMatrix4(m.matrixWorld);
    let l = byMat.get(m.material as THREE.Material);
    if (!l) byMat.set(m.material as THREE.Material, (l = []));
    l.push(gg);
  });
  const out = new THREE.Group();
  for (const [material, list] of byMat) {
    const merged = mergeGeoms(list);
    if (merged) out.add(new THREE.Mesh(merged, material));
  }
  return out;
}

// Reexports pour les autres modules de la ville.
export { flat, walk, seg, at3 };
// Teinte de pierre (utilisee par le Refuge).
export const TRIM = STONE_TRIM;
export const MAT = mat;

/** Ou rien de haut ne se dresse le long de la voie express : poste de controle, zones, places de travail, etal. */
function busySpots(): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [...CP.checkpoint.spots, CP.checkpoint.family, CP.checkpoint.guerite, CP.caravan.cart, CP.caravan.zone];
  out.push({ x: L.stall.x - 2, z: L.stall.z }, { x: L.stall.x + 2, z: L.stall.z }, L.bus, L.busPad, L.farmGate, L.farmWallPad);
  // Les quatre coins du garage du Refuge.
  const G = CP.garage;
  out.push({ x: G.x0, z: G.z0 }, { x: G.x1, z: G.z0 }, { x: G.x0, z: G.z1 }, { x: G.x1, z: G.z1 });
  out.push(...Object.values(L.pads), ...Object.values(CP.pads), ...Object.values(CP.up));
  for (const n of CP.salvage) out.push(n.stand, n);
  for (const j of CP.jams) for (const c of j.cars) out.push(c.stand, c);
  for (const l of CP.loot) out.push(l);
  for (const sd of CP.seals) out.push(sd.pad);
  return out;
}

/** Ce que le generateur de voies laisse libre : epaves, reservoirs et places de remorquage. */
const LANE_FREE: { x: number; z: number }[] = [
  ...CP.salvage.filter((n) => n.kind === 'wreck' || n.kind === 'tank'),
  ...CP.jams.flatMap((j) => j.cars.map((c) => c.tow)),
];
