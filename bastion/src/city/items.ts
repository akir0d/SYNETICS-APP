// Les objets de la ville (chapitre 2) : fil de fer, grillage, conserves, eau, medicaments,
// gravats, parpaings, acier, rations... Chaque constructeur rend un assemblage de pieces a
// materiaux partages ; items.ts le fusionne une fois (merged, cle `item-city-<t>`) puis le clone :
// un appel de dessin par objet, moins de 250 triangles. Aucun logo, aucune inscription.
// Les petites primitives « basse definition » (lpBox, lpCyl...) servent aussi aux autres
// modeles de la ville (refugies, equipe, pick-up) : nombre de faces exact, geometries en cache.

import * as THREE from 'three';
import { C, blob, cone, group, lathe, mat, type Profile } from '../kit';
import type { CityItem } from './types';

// ---------------------------------------------------------------- primitives basse definition

const lpCache = new Map<string, THREE.BufferGeometry>();
function lpGeo(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = lpCache.get(key);
  if (!g) {
    g = make();
    g.computeBoundingSphere();
    lpCache.set(key, g);
  }
  return g;
}

function lpMesh(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Boite simple (12 triangles). */
export function lpBox(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  return lpMesh(lpGeo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), color, x, y, z);
}

/** Cylindre vertical a `seg` cotes (4 x seg triangles, 2 x seg sans fonds). */
export function lpCyl(rt: number, rb: number, h: number, color: number, seg: number, x = 0, y = 0, z = 0, open = false): THREE.Mesh {
  return lpMesh(lpGeo(`c${rt},${rb},${h},${seg},${open}`, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)), color, x, y, z);
}

/** Sphere a `w` x `h` facettes ; `cap` < PI : calotte du haut seulement (cheveux, casque). */
export function lpBall(r: number, color: number, w: number, h: number, x = 0, y = 0, z = 0, cap = Math.PI): THREE.Mesh {
  return lpMesh(lpGeo(`s${r},${w},${h},${cap}`, () => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, cap)), color, x, y, z);
}

/** Tore dans le plan XY (pneus, bobines, anneaux). */
export function lpTorus(R: number, tube: number, color: number, radial: number, tubular: number, x = 0, y = 0, z = 0): THREE.Mesh {
  return lpMesh(lpGeo(`t${R},${tube},${radial},${tubular}`, () => new THREE.TorusGeometry(R, tube, radial, tubular)), color, x, y, z);
}

/** Galet anguleux (12 faces, 36 triangles) : gravats, eclats. */
export function lpRock(r: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  return lpMesh(lpGeo(`d${r}`, () => new THREE.DodecahedronGeometry(r, 0)), color, x, y, z);
}

/** Octaedre (8 triangles) : mains, petits noeuds. */
export function lpOcta(r: number, color: number, x = 0, y = 0, z = 0): THREE.Mesh {
  return lpMesh(lpGeo(`o${r}`, () => new THREE.OctahedronGeometry(r, 0)), color, x, y, z);
}

/** Pose une piece : rotation (x, y, z) puis echelle eventuelle. */
export function lpRot<T extends THREE.Object3D>(o: T, rx: number, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): T {
  o.rotation.set(rx, ry, rz);
  o.scale.set(sx, sy, sz);
  return o;
}

// ---------------------------------------------------------------- couleurs

const STEEL = 0x8a9096;
const STEEL_DARK = 0x60666c;
const TIN = 0xb9bec2;
const CONCRETE = 0xa29f98;
const CONCRETE_DARK = 0x86837d;
const PALLET = 0xc9a271;
const OLIVE = 0x6b6e48;
const CROSS = 0x2f9a4f;

// ---------------------------------------------------------------- modeles de la ville

/** Bobine de fil de fer : deux spires a plat, un bout qui depasse. */
function wire(): THREE.Object3D {
  const a = lpRot(lpTorus(0.17, 0.03, STEEL, 4, 14, 0, 0.035, 0), Math.PI / 2);
  const b = lpRot(lpTorus(0.15, 0.028, STEEL_DARK, 4, 12, 0.02, 0.09, -0.01), Math.PI / 2 - 0.12, 0, 0.06);
  const end = lpRot(lpCyl(0.014, 0.014, 0.2, STEEL, 4, 0.2, 0.06, 0.06, true), 0, 0, 1.2);
  return group(a, b, end);
}

/** Rouleau de grillage couche, trois liens de fil, bout sombre (on voit l'enroulement). */
function mesh(): THREE.Object3D {
  const roll = lpRot(lpCyl(0.1, 0.1, 0.56, 0xa9b0b5, 10, 0, 0.1, 0), 0, 0, Math.PI / 2);
  const core = lpRot(lpCyl(0.045, 0.045, 0.565, 0x5d6368, 6, 0, 0.1, 0), 0, 0, Math.PI / 2);
  const g = group(roll, core);
  for (const x of [-0.2, 0, 0.2]) g.add(lpRot(lpCyl(0.107, 0.107, 0.025, 0x6c7278, 10, x, 0.1, 0, true), 0, 0, Math.PI / 2));
  return g;
}

/** Trois boites de conserve debout, etiquettes unies (sans inscription). */
function cans(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [x, z, label] of [[-0.085, -0.05, 0xb8453a], [0.085, -0.05, 0x4f7f4a], [0, 0.095, 0x3f6a9a]] as const) {
    g.add(lpCyl(0.072, 0.072, 0.15, TIN, 8, x, 0.075, z), lpCyl(0.075, 0.075, 0.09, label, 8, x, 0.075, z, true));
  }
  return g;
}

/** Bidon d'eau potable en plastique bleu, poignee, bouchon blanc. */
function water(): THREE.Object3D {
  return group(
    lpBox(0.3, 0.26, 0.17, 0x3f80c4, 0, 0.13, 0),
    lpBox(0.24, 0.03, 0.18, 0x356fad, 0, 0.2, 0),
    lpBox(0.12, 0.05, 0.05, 0x356fad, -0.06, 0.285, 0),
    lpCyl(0.035, 0.035, 0.05, 0xf0f0ea, 6, 0.1, 0.285, 0),
  );
}

/** Caisse de medicaments blanche, croix verte sur le dessus et devant, poignee. */
function meds(): THREE.Object3D {
  return group(
    lpBox(0.34, 0.15, 0.24, 0xf0efe8, 0, 0.075, 0),
    lpBox(0.2, 0.012, 0.06, CROSS, 0, 0.152, 0), lpBox(0.06, 0.012, 0.2, CROSS, 0, 0.152, 0),
    lpBox(0.13, 0.04, 0.012, CROSS, 0, 0.075, 0.122), lpBox(0.04, 0.12, 0.012, CROSS, 0, 0.075, 0.122),
    lpBox(0.12, 0.025, 0.03, 0x8a8f94, 0, 0.165, 0),
  );
}

/** Gravats : trois morceaux de beton, un eclat de brique, un bout de ferraillage. */
function rubble(): THREE.Object3D {
  return group(
    lpRot(lpRock(0.13, CONCRETE, -0.08, 0.09, 0), 0.3, 0.2, 0, 1.15, 0.7, 1),
    lpRot(lpRock(0.11, CONCRETE_DARK, 0.11, 0.08, 0.07), 0.1, 0.9, 0.2, 1.1, 0.72, 1),
    lpRot(lpRock(0.09, 0xb8b4ab, 0.02, 0.17, -0.05), 0.5, 0.4, 0, 1.1, 0.75, 1),
    lpRot(lpBox(0.12, 0.06, 0.09, 0xa8553a, 0.12, 0.05, -0.1), 0, 0.5, 0.1),
    lpRot(lpCyl(0.012, 0.012, 0.26, 0x7a4a32, 4, -0.03, 0.2, 0.02, true), 0.5, 0, -0.6),
  );
}

/** Parpaing : bloc de beton gris, deux alveoles sombres sur le dessus. */
function block(): THREE.Object3D {
  return group(
    lpBox(0.4, 0.2, 0.2, CONCRETE, 0, 0.1, 0),
    lpBox(0.13, 0.012, 0.12, 0x4f4c48, -0.09, 0.2, 0), lpBox(0.13, 0.012, 0.12, 0x4f4c48, 0.09, 0.2, 0),
  );
}

/** Acier : botte de barres d'armature, deux liens. */
function steel(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [y, z] of [[0.03, -0.06], [0.03, 0], [0.03, 0.06], [0.085, -0.03], [0.085, 0.03]] as const) {
    g.add(lpRot(lpCyl(0.028, 0.028, 0.62, y > 0.05 ? 0x7d858c : 0x6a7278, 6, 0, y, z, true), 0, 0, Math.PI / 2));
  }
  for (const x of [-0.18, 0.18]) g.add(lpBox(0.03, 0.13, 0.16, 0x3f4448, x, 0.055, 0));
  return g;
}

/** Ration chaude : gamelle militaire ovale, anse, ration fumante dedans. */
function ration(): THREE.Object3D {
  const tin = lpRot(lpCyl(0.15, 0.13, 0.13, OLIVE, 10, 0, 0.065, 0), 0, 0, 0, 1, 1, 0.7);
  const food = lpRot(lpCyl(0.14, 0.14, 0.01, 0xd98a3a, 10, 0, 0.128, 0), 0, 0, 0, 1, 1, 0.7);
  return group(
    tin, food,
    lpBox(0.24, 0.02, 0.03, 0x55583a, 0.2, 0.12, 0),
    lpOcta(0.035, C.leafLight, 0.05, 0.14, 0.02), lpOcta(0.03, 0xf2d27a, -0.05, 0.14, -0.02),
  );
}

/** Planches de palette, clous visibles. */
function slats(): THREE.Object3D {
  const g = group(
    lpBox(0.8, 0.045, 0.14, PALLET, 0, 0.0225, -0.08),
    lpRot(lpBox(0.78, 0.045, 0.14, 0xb8915f, 0.02, 0.0675, 0.05), 0, 0.05),
    lpRot(lpBox(0.76, 0.045, 0.14, 0xd6b07e, -0.02, 0.1125, -0.02), 0, -0.06),
  );
  for (const x of [-0.33, 0.33]) g.add(lpBox(0.025, 0.01, 0.025, 0x55595c, x, 0.137, -0.02));
  return g;
}

/** Ferraille d'epave : portiere tordue a la peinture passee, pot d'echappement, ressort. */
function carScrap(): THREE.Object3D {
  return group(
    lpRot(lpBox(0.42, 0.04, 0.3, 0x5f7a8a, 0, 0.03, 0), 0.05, 0.3, 0),
    lpRot(lpBox(0.28, 0.035, 0.18, 0xa5603a, 0.05, 0.08, -0.04), 0.15, -0.4, 0.2),
    lpRot(lpCyl(0.045, 0.045, 0.48, 0x8a8f91, 6, 0.02, 0.12, 0.05), 0, 0, Math.PI / 2),
    lpRot(lpTorus(0.06, 0.015, 0x6f777e, 3, 8, -0.14, 0.17, 0.05), 0, 0.5),
  );
}

/** Jerrican de carburant rouge (meme lecture que dans la vallee). */
function fuelCan(): THREE.Object3D {
  const red = 0xc9412f;
  const dark = 0x8a2a20;
  const g = group(
    lpBox(0.34, 0.44, 0.18, red, 0, 0.22, 0),
    lpBox(0.22, 0.05, 0.07, dark, -0.04, 0.465, 0),
    lpRot(lpCyl(0.035, 0.04, 0.08, dark, 6, 0.11, 0.47, 0), 0, 0, -0.45),
  );
  for (const sz of [-1, 1]) for (const a of [-0.91, 0.91]) g.add(lpRot(lpBox(0.4, 0.035, 0.012, 0xe0604a, 0, 0.22, sz * 0.092), 0, 0, a));
  return g;
}

/** Carotte : pointe en bas, collet arrondi en haut (comme dans la vallee). */
const CARROT: Profile = [[0, 0], [0.022, 0.05], [0.05, 0.19], [0.074, 0.35], [0.085, 0.44], [0.068, 0.49], [0, 0.5]];
const TOMATO: Profile = [[0, 0], [0.08, 0.012], [0.125, 0.085], [0.112, 0.165], [0.055, 0.2], [0, 0.188]];

function carrot(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [z, ry, tone] of [[-0.085, 0.08, 0xf57c1f], [0.09, -0.1, 0xff8a2a]] as const) {
    const root = lathe(CARROT, tone, 0, 0, 0, 8);
    root.rotation.z = Math.PI / 2;
    root.scale.setScalar(1.15);
    root.position.set(0.29, 0.098, 0);
    const leaves = blob(0.065, C.leafLight, -0.33, 0.11, 0);
    leaves.scale.set(2, 0.75, 1.15);
    const one = group(root, leaves);
    one.position.z = z;
    one.rotation.y = ry;
    g.add(one);
  }
  return g;
}

function tomato(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [x, z, tone] of [[-0.12, -0.04, 0xe8432f], [0.12, -0.02, 0xf0503a], [0, 0.13, 0xdc3a26]] as const) {
    g.add(lathe(TOMATO, tone, x, 0, z, 8), cone(0.055, 0.03, C.leaf, -5, x, 0.2, z));
  }
  return g;
}

/**
 * Modeles des objets en ville. items.ts les substitue a ceux de la vallee (cles de cache
 * `item-city-<t>`) ; carottes, tomates et carburant gardent la lecture de la vallee.
 */
export const CITY_ITEM_BUILD: Record<CityItem, () => THREE.Object3D> = {
  wire, mesh, cans, water, meds,
  scrap: carScrap, fuel: fuelCan, plank: slats,
  stone: rubble, brick: block, metal: steel,
  carrot, tomato, soup: ration,
};
