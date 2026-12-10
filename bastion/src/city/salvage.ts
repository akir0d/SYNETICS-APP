// La recuperation de la ville (chapitre 2) : noeuds de recuperation (epaves, reservoirs, poteaux
// tombes, palettes, rayons renverses, gravats), bouchons de voitures a degager et terrains en ruine
// a demolir. Tout est dessine en maillages instancies : un appel de dessin par sorte de noeud, un
// par silhouette de voiture et par bouchon, un pour tous les ronds orange ou l'on se tient pour
// travailler. Aucune allocation par image (objets de travail partages).

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { C, box, cyl, group, mat, rbox, torus } from '../kit';
import { jerrycan } from '../props';
import type { Circle } from '../physics';
import { CAR_TONES, carGeo } from './cars';
import { armyTruck } from './refuge';
import { CP } from './plan';
import type { CarModel, CityItem, CityTool, Foot, JamCar, JamDef, LotDef, NodeDef, P2, SalvageKind } from './types';

// ------------------------------------------------------------------ table des noeuds

/**
 * Par sorte : objet donne, quantite max, une unite repousse toutes les `regen` s, outil, rayon
 * d'action depuis le centre du noeud, secondes par unite.
 */
export const SALVAGE: Record<SalvageKind, { item: CityItem; max: number; regen: number; tool: CityTool; radius: number; interval: number }> = {
  wreck: { item: 'scrap', max: 6, regen: 9, tool: 'hammer', radius: 2.7, interval: 0.45 },
  tank: { item: 'fuel', max: 2, regen: 30, tool: 'siphon', radius: 2.0, interval: 0.8 },
  pole: { item: 'wire', max: 8, regen: 6, tool: 'pliers', radius: 2.4, interval: 0.5 },
  pallet: { item: 'plank', max: 6, regen: 9, tool: 'hammer', radius: 2.2, interval: 0.45 },
  shelf: { item: 'cans', max: 5, regen: 14, tool: 'hand', radius: 1.8, interval: 0.5 },
  rubble: { item: 'stone', max: 8, regen: 6, tool: 'sledge', radius: 2.4, interval: 0.45 },
};

/** Ce que l'interaction voit d'un noeud. */
export interface NodeLike {
  readonly id: string; readonly kind: SalvageKind; readonly item: CityItem; readonly x: number; readonly z: number;
  readonly stand: P2; readonly radius: number; amount: number; enabled: boolean; hit(): boolean;
}

// ------------------------------------------------------------------ objets de travail (pas d'allocation par image)

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

/** Geometrie fusionnee (couleurs de sommets) d'un modele compose : un seul maillage attendu. */
function geoOf(root: THREE.Object3D, vary = 0.035): THREE.BufferGeometry {
  const m = mergeColored(root, vary);
  const first = m.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
  if (!first || m.children.length !== 1) throw new Error('salvage: modele non fusionnable');
  _vm = first.material as THREE.Material;
  return first.geometry;
}

/** Le materiau a couleurs de sommets partage de mergeColored (un seul pour tout). */
let _vm: THREE.Material | null = null;
function vcol(): THREE.Material {
  if (!_vm) geoOf(group(box(0.1, 0.1, 0.1, 0xffffff)));
  return _vm!;
}

/** Boite simple sans chanfrein (12 triangles) : petites pieces repetees. */
function jitterless(w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  let g = BOXES.get(`${w},${h},${d}`);
  if (!g) BOXES.set(`${w},${h},${d}`, (g = new THREE.BoxGeometry(w, h, d)));
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  return m;
}
const BOXES = new Map<string, THREE.BoxGeometry>();

/** Sphere englobante d'un maillage instancie posee a la main (les instances bougent ou se cachent). */
function sphereOver(mesh: THREE.InstancedMesh, pts: P2[], margin: number): void {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
  }
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 1, cz), Math.hypot(x1 - cx, z1 - cz) + margin);
}

/** Pose les cercles d'une emprise (dx, dz, r) a (x, z), tournee de ry, dans des cercles existants. */
function moveFoot(foot: Foot, out: Circle[], x: number, z: number, ry: number): void {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  for (let i = 0; i < foot.length; i++) {
    const f = foot[i]!;
    const o = out[i]!;
    o.x = x + f[0] * c + f[1] * s;
    o.z = z - f[0] * s + f[1] * c;
  }
}

// ------------------------------------------------------------------ ronds de travail

/**
 * Les ronds ou l'on se tient pour travailler (demonter, siphonner, arracher, degager, demolir) sont
 * orange ; les ronds blancs restent ceux ou l'on paie, depose ou fouille.
 */
export const WORK_COLOR = 0xff9a3a;
/** Rayon du rond devant un noeud ou une voiture de bouchon : dedans, on est a portee. */
export const STAND_R = 0.9;
/** Vue de la camera (CAM_DIR de main.ts : y 1, z 0,78) : un point a h m de haut se voit sur le sol h x 0,78 m plus au nord. */
export const CAM_TILT = 0.78;
/** Au plus, le rond s'ecarte de 1,5 m de la place debout ; son centre reste a RING_CLEAR m de l'objet et de ce qu'il cache (le bord du rond peut passer dessous). */
const RING_PUSH_MAX = 1.5;
const RING_CLEAR = 0.5;

/** Distance du point (px, pz) a la boite au sol `b` d'un objet pose en (x, z), tourne de ry. */
function boxDist(px: number, pz: number, b: THREE.Box3, x: number, z: number, c: number, s: number): number {
  const dx = px - x;
  const dz = pz - z;
  const lx = c * dx - s * dz;
  const lz = s * dx + c * dz;
  return Math.hypot(lx - Math.max(b.min.x, Math.min(b.max.x, lx)), lz - Math.max(b.min.z, Math.min(b.max.z, lz)));
}

/**
 * Centre du rond d'une place debout : la place, ecartee juste assez de l'objet (geometrie `geo` en
 * (x, z), tournee de ry) pour que le rond ne passe ni sous lui ni derriere lui, vu d'en haut. Une
 * place sur l'objet meme (le touret du poteau) garde son rond la.
 */
function ringAt(stand: P2, x: number, z: number, ry: number, geo: THREE.BufferGeometry): P2 {
  const dx = stand.x - x;
  const dz = stand.z - z;
  const d = Math.hypot(dx, dz);
  if (d < 0.01) return { x: stand.x, z: stand.z };
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const hide = Math.max(0, b.max.y) * CAM_TILT;
  const ux = dx / d;
  const uz = dz / d;
  let push = 0;
  for (; push < RING_PUSH_MAX; push += 0.05) {
    const px = stand.x + ux * push;
    const pz = stand.z + uz * push;
    let near = Infinity;
    for (let t = 0; t <= 1.001; t += 0.1) near = Math.min(near, boxDist(px, pz + t * hide, b, x, z, c, s));
    if (near >= RING_CLEAR) break;
  }
  return { x: stand.x + ux * push, z: stand.z + uz * push };
}

/**
 * Tous les ronds de travail montres a l'image : un seul maillage instancie (un appel de dessin,
 * aucun quand il n'y en a pas), reecrit seulement quand la liste change.
 */
export class WorkRings {
  private readonly mesh: THREE.InstancedMesh;
  /** x, z, rayon de chaque rond dessine (pour ne reecrire que ce qui change). */
  private readonly drawn: Float64Array;
  private n = 0;
  private dirty = false;

  constructor(scene: THREE.Scene, readonly cap: number) {
    // Dessine a 80 % du rayon d'action : un rond discret, le joueur y est bien dedans.
    const geo = new THREE.RingGeometry(0.6, 0.8, 40).rotateX(-Math.PI / 2);
    const m = new THREE.MeshBasicMaterial({ color: WORK_COLOR, transparent: true, opacity: 0.9, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, m, cap);
    this.mesh.name = 'work-rings';
    this.mesh.count = 0;
    this.mesh.visible = false;
    // Les ronds se promenent sur toute la carte : pas de sphere englobante a tenir.
    this.mesh.frustumCulled = false;
    this.drawn = new Float64Array(cap * 3);
    scene.add(this.mesh);
  }

  /** Commence la liste de l'image. */
  begin(): void {
    this.n = 0;
  }

  /** Ajoute un rond de rayon r en (x, z) (rien si la liste est pleine). */
  add(x: number, z: number, r: number): void {
    if (this.n >= this.cap) return;
    const i = this.n++;
    const d = this.drawn;
    if (d[i * 3] === x && d[i * 3 + 1] === z && d[i * 3 + 2] === r && i < this.mesh.count) return;
    d[i * 3] = x;
    d[i * 3 + 1] = z;
    d[i * 3 + 2] = r;
    _p.set(x, 0.05, z);
    _s.set(r, 1, r);
    this.mesh.setMatrixAt(i, _m4.compose(_p, _q.identity(), _s));
    this.dirty = true;
  }

  /** Termine la liste : nombre d'instances, envoi des matrices si elles ont change. */
  end(): void {
    if (this.mesh.count !== this.n) {
      this.mesh.count = this.n;
      this.mesh.visible = this.n > 0;
    }
    if (this.dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.dirty = false;
    }
  }
}

// ------------------------------------------------------------------ modeles des noeuds

/** Epave depouillee (carrosserie blanche : l'instance la teinte), capot releve. */
function wreckModel(): THREE.Object3D {
  const body = 0xffffff;
  const g = group(
    rbox(3.6, 0.78, 1.8, body, 0.1, 0, 0.62, 0),
    rbox(2.0, 0.62, 1.6, 0xe0e0e0, 0.1, -0.3, 1.3, 0),
    jitterless(2.06, 0.32, 1.66, 0x2e3439, -0.3, 1.3, 0),
    jitterless(0.24, 0.2, 1.84, 0x3a3a3a, -1.74, 0.45, 0),
    jitterless(0.9, 0.22, 0.04, C.rustDark, 0.9, 0.62, 0.91), jitterless(0.6, 0.2, 0.04, C.rust, -1.2, 0.64, -0.91),
    // Portiere arrachee : le trou sombre.
    jitterless(0.8, 0.5, 0.05, 0x23282c, -0.3, 1.0, 0.91),
  );
  // Capot releve (moteur deja pille), une roue manque : la carcasse penche.
  const hood = jitterless(1.0, 0.05, 1.6, body, 1.45, 1.3, 0);
  hood.rotation.z = 0.9;
  g.add(hood, jitterless(0.7, 0.3, 1.2, 0x3a3a3a, 1.2, 0.95, 0));
  for (const [wx, wz] of [[-1.1, 0.85], [1.1, 0.85], [-1.1, -0.85]] as const) {
    const t = cyl(0.3, 0.3, 0.22, 0x262626, -8, wx, 0.3, wz);
    t.rotation.x = Math.PI / 2;
    g.add(t);
  }
  const tilt = group(g);
  g.rotation.z = 0.05;
  return tilt;
}

/** Morceau de beton a facettes (20 triangles). */
function chunk(r: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(color));
  m.position.set(x, y, z);
  return m;
}

/** Citerne de remorque renversee, bouchon ouvert, tuyau et bidon au pied. */
function tankModel(): THREE.Object3D {
  const body = 0xc9772e;
  const shell = cyl(0.55, 0.55, 1.6, body, 12, 0, 0.62, 0);
  shell.rotation.z = Math.PI / 2;
  const g = group(
    shell,
    box(1.2, 0.08, 0.04, C.rustDark, 0, 1.02, 0.42),
    box(0.16, 0.2, 1.0, 0x3a3d40, -0.55, 0.12, 0), box(0.16, 0.2, 1.0, 0x3a3d40, 0.55, 0.12, 0),
    cyl(0.12, 0.14, 0.12, 0x6a4a2a, 8, 0.3, 1.2, 0),
  );
  const hose = cyl(0.035, 0.035, 1.0, 0x2b2b2b, 6, 0.75, 0.5, 0.45);
  hose.rotation.z = 0.9;
  g.add(hose);
  const can = jerrycan(0xc9412f);
  can.position.set(1.1, 0, 0.55);
  can.rotation.y = 0.5;
  g.add(can);
  return g;
}

/** Poteau tombe, fils arraches en boucles au sol, touret couche a cote (on s'y tient). */
function poleModel(): THREE.Object3D {
  const conc = 0x9a958a;
  const pole = cyl(0.13, 0.16, 6.2, conc, 8, -0.4, 0.15, -0.7);
  pole.rotation.z = Math.PI / 2;
  const arm = box(0.12, 0.1, 1.3, 0x55595c, -3.2, 0.2, -0.7);
  const g = group(pole, arm);
  for (const dz of [-0.55, 0, 0.55]) g.add(cyl(0.05, 0.05, 0.14, 0xd8d0b8, 6, -3.2, 0.32, -0.7 + dz));
  // Fils qui trainent depuis la traverse vers le touret.
  for (const [dz, a] of [[-0.5, 0.18], [0.1, -0.05], [0.55, -0.22]] as const) {
    const w = box(3.6, 0.03, 0.03, 0x2b2b2b, -1.4, 0.04, -0.4 + dz * 0.6);
    w.rotation.y = a;
    g.add(w);
  }
  const coil = torus(0.32, 0.035, 0x2b2b2b, 0.9, 0.05, 0.75);
  coil.rotation.x = Math.PI / 2;
  g.add(coil);
  // Touret couche (bas, on l'enjambe).
  const disc = cyl(0.42, 0.42, 0.06, 0x8a6a42, 10, 0.0, 0.03, 0.8);
  g.add(disc, cyl(0.2, 0.2, 0.3, 0x8a6a42, 8, 0, 0.2, 0.8), cyl(0.26, 0.26, 0.18, 0x6f7a4a, 8, 0, 0.2, 0.8));
  return g;
}

/** Une palette : lattes du dessus et trois traverses. */
function pallet(g: THREE.Group, y: number, ry: number, tone: number): void {
  const p = new THREE.Group();
  for (let i = 0; i < 5; i++) p.add(jitterless(1.2, 0.03, 0.16, tone, 0, 0.125, -0.4 + i * 0.2));
  for (const z of [-0.4, 0, 0.4]) p.add(jitterless(1.2, 0.1, 0.12, tone, 0, 0.055, z));
  p.position.y = y;
  p.rotation.y = ry;
  g.add(p);
}

/** Pile de palettes (basse : pas d'ombre portee) et une palette cassee a cote. */
function palletModel(): THREE.Object3D {
  const g = new THREE.Group();
  const tones = [0xb08a5a, 0x9a7a52, 0xa8875e, 0x8f7048];
  for (let i = 0; i < 4; i++) pallet(g, i * 0.14, (i % 2) * 0.12 - 0.05, tones[i]!);
  const broken = new THREE.Group();
  pallet(broken, 0, 0, 0x7f6545);
  broken.rotation.set(0.0, 0.7, 0.12);
  broken.position.set(0.5, 0, 0.75);
  g.add(broken);
  return g;
}

/** Rayon de supermarche renverse sur le dos, conserves repandues (bas). */
function shelfModel(): THREE.Object3D {
  const metal = 0x7d8790;
  const g = group(
    jitterless(2.0, 0.05, 0.9, metal, 0, 0.03, 0),
    jitterless(0.05, 0.42, 0.9, metal, -1.0, 0.22, 0), jitterless(0.05, 0.42, 0.9, metal, 1.0, 0.22, 0),
  );
  for (const z of [-0.38, 0, 0.38]) g.add(jitterless(2.0, 0.36, 0.03, 0x9aa3ab, 0, 0.2, z));
  const cans = [0xc9412f, 0xe8b84a, 0x3f6a8a, 0x5f8a4a, 0xd8d2c4];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.1;
    const c = cyl(0.06, 0.06, 0.13, cans[i % cans.length]!, -6, -0.8 + i * 0.2, 0.06, 0.62 + Math.sin(a) * 0.12);
    if (i % 3 === 1) { c.rotation.z = Math.PI / 2; c.position.y = 0.06; }
    g.add(c);
  }
  g.add(jitterless(0.4, 0.3, 0.3, 0xb89a6a, 0.7, 0.15, -0.75), jitterless(0.35, 0.25, 0.3, 0xa8885a, -0.6, 0.13, -0.72));
  return g;
}

/** Tas de gravats de beton, dalles cassees et fers a beton tordus. */
function rubbleModel(): THREE.Object3D {
  const grey = [0x9a958a, 0x8a857c, 0xaaa59a];
  const g = new THREE.Group();
  const lumps: [number, number, number, number][] = [[0, 0.3, 0, 0.75], [-0.6, 0.2, 0.4, 0.55], [0.6, 0.18, -0.3, 0.5], [0.3, 0.15, 0.6, 0.42], [-0.5, 0.14, -0.5, 0.45]];
  lumps.forEach(([x, y, z, r], i) => {
    const b = chunk(r, grey[i % 3]!, x, y, z);
    b.scale.y = 0.62;
    b.rotation.y = i * 1.3;
    g.add(b);
  });
  for (let i = 0; i < 6; i++) g.add(chunk(0.12 + (i % 3) * 0.05, grey[i % 3]!, Math.sin(i * 1.9) * 1.05, 0.06, Math.cos(i * 1.9) * 1.0));
  const slab = rbox(1.1, 0.14, 0.8, 0xb0ab9f, 0.04, 0.2, 0.55, 0.1);
  slab.rotation.set(0.3, 0.5, 0.25);
  const slab2 = rbox(0.8, 0.12, 0.6, 0x9f9a8e, 0.04, -0.7, 0.3, 0.2);
  slab2.rotation.set(-0.2, 1.2, -0.35);
  g.add(slab, slab2);
  for (const [x, z, a] of [[0.1, -0.2, 0.4], [-0.3, 0.3, -0.5], [0.5, 0.2, 0.9]] as const) {
    const bar = cyl(0.025, 0.025, 1.1, C.rust, 5, x, 0.75, z);
    bar.rotation.set(a, 0, a * 0.6);
    g.add(bar);
  }
  return g;
}

const NODE_GEO = new Map<SalvageKind, THREE.BufferGeometry>();
function nodeGeo(kind: SalvageKind): THREE.BufferGeometry {
  let g = NODE_GEO.get(kind);
  if (!g) {
    const build = { wreck: wreckModel, tank: tankModel, pole: poleModel, pallet: palletModel, shelf: shelfModel, rubble: rubbleModel }[kind];
    g = geoOf(build(), 0.03);
    NODE_GEO.set(kind, g);
  }
  return g;
}

/** Hauteur au-dela de laquelle un objet porte une ombre (le reste est bas ou plat). */
const CASTS: Record<SalvageKind, boolean> = { wreck: true, tank: true, pole: false, pallet: false, shelf: false, rubble: true };
/** Echelle verticale minimale quand le noeud est vide (une carcasse s'affaisse a peine). */
const SHRINK: Record<SalvageKind, number> = { wreck: 0.82, tank: 0.9, pole: 0.55, pallet: 0.55, shelf: 0.55, rubble: 0.55 };
const WRECK_TONES = [0x8a5a3a, 0x5f7a8a, 0x7b6a5a, 0x9c4a3c, 0x6f7a4a, 0x8a8f91];

// ------------------------------------------------------------------ noeuds

export class SalvageNode implements NodeLike {
  readonly id: string;
  readonly kind: SalvageKind;
  readonly item: CityItem;
  readonly x: number;
  readonly z: number;
  readonly ry: number;
  readonly stand: P2;
  /** Centre du rond orange ou l'on se tient (la place debout, un peu ecartee du noeud). */
  readonly ring: P2;
  readonly radius: number;
  readonly max: number;
  readonly tool: CityTool;
  /** Secondes par unite pour celui qui recupere. */
  readonly interval: number;
  /** Une unite repousse toutes les `regen / regenMul` s. */
  readonly regen: number;
  readonly def: NodeDef;
  /** Cercles de collision du noeud (deja pousses dans les solides du monde). */
  readonly solids: Circle[];
  amount: number;
  enabled = true;
  /** Vitesse de repousse (niveau d'un batiment, bonus). */
  regenMul = 1;
  /** Temps accumule vers la prochaine unite. */
  private t = 0;
  /** Secousse apres un coup (1 -> 0). */
  shake = 0;
  /** Etat dessine (pour ne reecrire la matrice que si besoin). */
  drawnK = -1;
  drawnShake = 0;

  constructor(def: NodeDef, readonly mesh: THREE.InstancedMesh, readonly index: number) {
    const s = SALVAGE[def.kind];
    this.def = def;
    this.id = def.id;
    this.kind = def.kind;
    this.item = s.item;
    this.x = def.x;
    this.z = def.z;
    this.ry = def.ry;
    this.stand = def.stand;
    this.ring = ringAt(def.stand, def.x, def.z, def.ry, mesh.geometry);
    this.radius = s.radius;
    this.max = s.max;
    this.tool = s.tool;
    this.interval = s.interval;
    this.regen = s.regen;
    this.amount = s.max;
    const foot = CP.nodeFoot[def.kind];
    this.solids = foot.map(() => ({ x: def.x, z: def.z, r: 0, off: false }));
    foot.forEach((f, i) => { this.solids[i]!.r = f[2]; });
    moveFoot(foot, this.solids, def.x, def.z, def.ry);
  }

  /** Un coup : une unite de moins. Faux si vide ou ferme. */
  hit(): boolean {
    if (!this.enabled || this.amount <= 0) return false;
    this.amount -= 1;
    this.shake = 1;
    return true;
  }

  /** Repousse ; vrai si la quantite a change. */
  grow(dt: number): boolean {
    if (this.amount >= this.max) {
      this.t = 0;
      return false;
    }
    this.t += dt * Math.max(0, this.regenMul);
    if (this.t < this.regen) return false;
    this.t -= this.regen;
    this.amount = Math.min(this.max, this.amount + 1);
    if (this.amount >= this.max) this.t = 0;
    return true;
  }

  /** Remise a plein (apres une absence). */
  refill(): void {
    this.amount = this.max;
    this.t = 0;
  }

  /** Distance du point au centre du noeud. */
  dist(x: number, z: number): number {
    return Math.hypot(x - this.x, z - this.z);
  }

  /** A portee : dans le rayon d'action, ou dans le rond orange (il dit ou se tenir, il doit tenir parole). */
  reaches(x: number, z: number): boolean {
    return this.dist(x, z) <= this.radius || Math.hypot(x - this.ring.x, z - this.ring.z) <= STAND_R;
  }
}

/** Tous les noeuds de recuperation : un maillage instancie par sorte (au plus 6 appels, 3 ombres). */
export class SalvageSet {
  readonly nodes: SalvageNode[] = [];
  private readonly meshes: THREE.InstancedMesh[] = [];

  constructor(scene: THREE.Scene, defs: NodeDef[], solids: Circle[]) {
    const kinds: SalvageKind[] = ['wreck', 'tank', 'pole', 'pallet', 'shelf', 'rubble'];
    for (const kind of kinds) {
      const list = defs.filter((d) => d.kind === kind);
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(nodeGeo(kind), vcol(), list.length);
      mesh.castShadow = CASTS[kind];
      mesh.receiveShadow = true;
      mesh.name = `salvage-${kind}`;
      list.forEach((d, i) => {
        const n = new SalvageNode(d, mesh, i);
        this.nodes.push(n);
        solids.push(...n.solids);
        mesh.setColorAt(i, _c.setHex(kind === 'wreck' ? WRECK_TONES[i % WRECK_TONES.length]! : 0xffffff));
        this.write(n);
      });
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      sphereOver(mesh, list, kind === 'pole' ? 4.5 : 3);
      scene.add(mesh);
      this.meshes.push(mesh);
    }
  }

  /** Le noeud de cet identifiant. */
  byId(id: string): SalvageNode | undefined {
    return this.nodes.find((n) => n.id === id);
  }

  /** Le noeud ouvert le plus proche a portee de (x, z) (rayon d'action ou rond), ou null. */
  inReach(x: number, z: number): SalvageNode | null {
    let best: SalvageNode | null = null;
    let bd = Infinity;
    for (const n of this.nodes) {
      if (!n.enabled || !n.reaches(x, z)) continue;
      const d = n.dist(x, z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  /** Repousse (x regenMul), secousse et affaissement selon la quantite restante. */
  update(dt: number): void {
    for (const n of this.nodes) {
      n.grow(dt);
      if (n.shake > 0) n.shake = Math.max(0, n.shake - dt * 6);
      const k = SHRINK[n.kind] + (1 - SHRINK[n.kind]) * (n.amount / n.max);
      if (k !== n.drawnK || n.shake !== n.drawnShake) this.write(n, k);
    }
    for (const m of this.meshes) {
      if ((m.userData.dirty as boolean | undefined)) {
        m.instanceMatrix.needsUpdate = true;
        m.userData.dirty = false;
      }
    }
  }

  /** Tout a plein (apres une absence). */
  refillAll(): void {
    for (const n of this.nodes) n.refill();
  }

  private write(n: SalvageNode, k = 1): void {
    const jig = Math.sin(n.shake * 40) * n.shake * 0.06;
    _p.set(n.x + jig, 0, n.z);
    _q.setFromAxisAngle(UP, n.ry);
    _s.set(1, k, 1);
    n.mesh.setMatrixAt(n.index, _m4.compose(_p, _q, _s));
    n.mesh.userData.dirty = true;
    n.drawnK = k;
    n.drawnShake = n.shake;
  }
}


// ------------------------------------------------------------------ bouchons

/** Geometrie par silhouette de bouchon : van/ambulance partagent la camionnette. */
type GeoKey = 'van' | 'sedan' | 'hatch' | 'truck';
const geoKey = (m: CarModel): GeoKey => (m === 'ambulance' ? 'van' : m);

let _truck: THREE.BufferGeometry | null = null;
/** Camion militaire bache, couche sur le flanc (roues vers le sud), fusionne une fois. */
function truckGeo(): THREE.BufferGeometry {
  if (!_truck) {
    const t = armyTruck(false);
    // Sur le flanc : le toit part vers le nord (-z), le dessous regarde le camp ; recentre en x.
    t.rotation.x = -Math.PI / 2;
    t.position.set(-0.5 * 0.82, 1.25 * 0.82, 1.55 * 0.82);
    t.scale.setScalar(0.82);
    _truck = geoOf(group(t), 0.03);
  }
  return _truck;
}

let _amb: THREE.BufferGeometry | null = null;
/** Bandes vertes et croix verte sur le toit de l'ambulance (memes matrices que la camionnette, < 60 triangles). */
function ambulanceMarks(): THREE.BufferGeometry {
  if (!_amb) {
    const green = 0x3fa05a;
    const g = group(
      flat(4.2, 0.2, 0.02, green, 0, 1.0, 0.965), flat(4.2, 0.2, 0.02, green, 0, 1.0, -0.965),
      flat(0.9, 0.02, 0.28, green, -0.4, 1.935, 0), flat(0.28, 0.02, 0.9, green, -0.4, 1.935, 0),
    );
    _amb = geoOf(g, 0);
  }
  return _amb;
}

function jamGeo(k: GeoKey): THREE.BufferGeometry {
  return k === 'truck' ? truckGeo() : carGeo(k);
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Une voiture d'un bouchon : on la frappe jusqu'a la demonter, elle s'affaisse en ferraille et disparait. */
export class JamWreck {
  /** Point d'ancrage (le test de frappe mesure la distance a ce point). */
  readonly x: number;
  readonly z: number;
  readonly stand: P2;
  /** Centre du rond orange ou l'on se tient pour frapper. */
  readonly ring: P2;
  /** Cercles de collision de la voiture (pousses dans world.solids) : coupes une fois la voiture demontee. */
  readonly solids: Circle[];
  readonly model: CarModel;
  hitsLeft: number;
  state: 'stuck' | 'crushing' | 'gone' = 'stuck';
  /** Position et cap dessines. */
  px: number;
  pz: number;
  pry: number;
  shake = 0;
  /** Avancement de l'affaissement (0..1). */
  private t = 0;
  dirty = true;

  constructor(readonly car: JamCar, readonly hits: number, readonly mesh: THREE.InstancedMesh, readonly index: number,
    readonly marks: THREE.InstancedMesh | null, readonly markIndex: number) {
    this.x = car.x;
    this.z = car.z;
    this.stand = car.stand;
    this.ring = ringAt(car.stand, car.x, car.z, car.ry, mesh.geometry);
    this.model = car.model;
    this.hitsLeft = hits;
    this.px = car.x;
    this.pz = car.z;
    this.pry = car.ry;
    this.solids = car.foot.map((f) => ({ x: car.x, z: car.z, r: f[2], off: false }));
    moveFoot(car.foot, this.solids, car.x, car.z, car.ry);
  }

  /** Un coup ; vrai quand la voiture se decroche (l'appelant donne le bonus de ferraille). */
  hit(): boolean {
    if (this.state !== 'stuck') return false;
    this.hitsLeft = Math.max(0, this.hitsLeft - 1);
    this.shake = 1;
    this.dirty = true;
    if (this.hitsLeft > 0) return false;
    this.state = 'crushing';
    this.t = 0;
    // La voie se libere des le dernier coup.
    for (const o of this.solids) o.off = true;
    return true;
  }

  /** Place immediatement (chargement) : coincee avec `left` coups, ou deja demontee. */
  place(left: number): void {
    this.shake = 0;
    if (left > 0) {
      this.state = 'stuck';
      this.hitsLeft = Math.min(this.hits, left);
      this.t = 0;
      for (const o of this.solids) o.off = false;
      this.setPose(this.car.x, this.car.z, this.car.ry);
    } else {
      this.state = 'gone';
      this.hitsLeft = 0;
      this.t = 1;
      for (const o of this.solids) o.off = true;
      this.dirty = true;
    }
  }

  /** Affaissement (0,7 s) et secousse. */
  step(dt: number): void {
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 6);
      this.dirty = true;
    }
    if (this.state !== 'crushing') return;
    this.t = Math.min(1, this.t + dt / 0.7);
    this.dirty = true;
    if (this.t >= 1) this.state = 'gone';
  }

  private setPose(x: number, z: number, ry: number): void {
    this.px = x;
    this.pz = z;
    this.pry = ry;
    moveFoot(this.car.foot, this.solids, x, z, ry);
    this.dirty = true;
  }

  write(): void {
    const jig = Math.sin(this.shake * 40) * this.shake * 0.08;
    // Demontee : la carcasse s'ecrase sur place (toit qui descend, flancs qui s'evasent), puis disparait.
    const e = this.state === 'crushing' ? smooth(this.t) : 0;
    const gone = this.state === 'gone';
    _p.set(this.px + jig, 0, this.pz);
    _q.setFromEuler(_e.set(0, this.pry, this.state === 'crushing' ? Math.sin(this.t * Math.PI) * 0.05 : 0));
    if (gone) _s.set(0, 0, 0);
    else _s.set(1 - 0.15 * e, 1 - 0.9 * e, 1 + 0.12 * e);
    _m4.compose(_p, _q, _s);
    this.mesh.setMatrixAt(this.index, _m4);
    if (this.marks) this.marks.setMatrixAt(this.markIndex, _m4);
    this.dirty = false;
  }
}

/** Un bouchon : un maillage instancie par silhouette (plus les marques des ambulances). */
export class Jam {
  readonly cars: JamWreck[] = [];
  private readonly meshes: THREE.InstancedMesh[] = [];
  private readonly marks: THREE.InstancedMesh | null = null;

  constructor(scene: THREE.Scene, readonly def: JamDef, solids: Circle[]) {
    const keys: GeoKey[] = [];
    for (const c of def.cars) if (!keys.includes(geoKey(c.model))) keys.push(geoKey(c.model));
    const pts: P2[] = [];
    for (const c of def.cars) pts.push(c, c.tow);
    const nAmb = def.cars.filter((c) => c.model === 'ambulance').length;
    if (nAmb) {
      const m = new THREE.InstancedMesh(ambulanceMarks(), vcol(), nAmb);
      m.castShadow = false;
      m.receiveShadow = true;
      m.name = `jam-${def.id}-marks`;
      sphereOver(m, pts, 3.5);
      this.marks = m;
    }
    const byKey = new Map<GeoKey, THREE.InstancedMesh>();
    for (const k of keys) {
      const n = def.cars.filter((c) => geoKey(c.model) === k).length;
      const m = new THREE.InstancedMesh(jamGeo(k), vcol(), n);
      m.castShadow = true;
      m.receiveShadow = true;
      m.name = `jam-${def.id}-${k}`;
      sphereOver(m, pts, k === 'truck' ? 4.5 : 3.5);
      byKey.set(k, m);
      this.meshes.push(m);
    }
    const used = new Map<GeoKey, number>();
    let amb = 0;
    def.cars.forEach((c, i) => {
      const k = geoKey(c.model);
      const mesh = byKey.get(k)!;
      const idx = used.get(k) ?? 0;
      used.set(k, idx + 1);
      const isAmb = c.model === 'ambulance';
      const car = new JamWreck(c, def.hits, mesh, idx, isAmb ? this.marks : null, isAmb ? amb++ : -1);
      const tone = c.model === 'truck' ? 0xffffff : isAmb ? 0xf2f2ec : CAR_TONES[(i * 3 + def.id.length) % CAR_TONES.length]!;
      mesh.setColorAt(idx, _c.setHex(tone));
      if (isAmb && this.marks) this.marks.setColorAt(car.markIndex, _c.setHex(0xffffff));
      this.cars.push(car);
      solids.push(...car.solids);
      car.write();
    });
    for (const m of this.meshes) {
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      scene.add(m);
    }
    if (this.marks) {
      if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
      scene.add(this.marks);
    }
  }

  /** Degage : plus aucune voiture coincee (la derniere peut finir de s'affaisser). */
  get cleared(): boolean {
    return this.cars.every((c) => c.state !== 'stuck');
  }

  /** La premiere voiture encore coincee dans l'ordre de la liste (cible de l'objectif, aides). */
  next(): JamWreck | null {
    return this.cars.find((c) => c.state === 'stuck') ?? null;
  }

  /** La voiture coincee la plus proche dont l'ancrage est a moins de maxD de (x, z). */
  nearest(x: number, z: number, maxD = 3.2): JamWreck | null {
    let best: JamWreck | null = null;
    let bd = maxD;
    for (const c of this.cars) {
      if (c.state !== 'stuck') continue;
      const d = Math.hypot(x - c.x, z - c.z);
      if (d <= bd) { bd = d; best = c; }
    }
    return best;
  }

  /** Coups restants par voiture (save.city.jams[id]) ; absent : intact ; [] : tout demonte, sans animation. */
  restore(left: number[] | undefined): void {
    this.cars.forEach((c, i) => {
      if (left === undefined) c.place(this.def.hits);
      else if (left.length === 0) c.place(0);
      else {
        const v = left[i];
        c.place(v === undefined || !Number.isFinite(v) ? this.def.hits : Math.round(v));
      }
    });
    this.flush();
  }

  /** Pour la sauvegarde : [] une fois degage, sinon les coups restants (0 : demontee). */
  state(): number[] {
    if (this.cleared) return [];
    return this.cars.map((c) => (c.state === 'stuck' ? c.hitsLeft : 0));
  }

  update(dt: number): void {
    for (const c of this.cars) c.step(dt);
    this.flush();
  }

  /** Reecrit les matrices changees ; une silhouette sans voiture coincee ne porte plus d'ombre. */
  private flush(): void {
    let any = false;
    for (const c of this.cars) {
      if (!c.dirty) continue;
      c.write();
      c.mesh.instanceMatrix.needsUpdate = true;
      if (c.marks) any = true;
    }
    if (any && this.marks) this.marks.instanceMatrix.needsUpdate = true;
    for (const m of this.meshes) {
      const stuck = this.cars.some((c) => c.mesh === m && c.state === 'stuck');
      if (m.castShadow !== stuck) m.castShadow = stuck;
    }
  }
}

// ------------------------------------------------------------------ terrains en ruine

/** Rayon des ronds orange de demolition (la portee du joueur est de 1,1 m). */
export const LOT_RING = 1.25;

/**
 * Un terrain en ruine a demolir a la masse : 4 etats (ruines debout -> murs tombes -> tas -> dalle
 * nette), on passe de l'un a l'autre a 75, 50, 25 et 0 % des coups restants. Les objets d'etat et
 * leurs cercles viennent du decor du camp ; seuls les cercles de l'etat montre sont actifs.
 */
export class RuinLot {
  hitsLeft: number;
  /** Ouvert a la demolition (save.obj >= def.from). */
  active = false;
  /** Poussiere : appelee a chaque coup (grosse quand l'etat change) ; l'appelant la branche sur ses particules. */
  onDust: ((x: number, z: number, big: boolean) => void) | null = null;
  private shown = -1;
  private focus: P2;

  constructor(readonly def: LotDef, readonly stages: THREE.Object3D[], readonly stageSolids: Circle[][], solids: Circle[]) {
    this.hitsLeft = def.hits;
    this.focus = def.spots[0] ?? { x: (def.rect.x0 + def.rect.x1) / 2, z: (def.rect.z0 + def.rect.z1) / 2 };
    for (const list of stageSolids) solids.push(...list);
    this.show();
  }

  /** Ses places de demolition ont leur rond tant que le terrain est ouvert et pas encore rase. */
  get open(): boolean {
    return this.active && !this.cleared;
  }

  /** Avancement de la demolition (0..1). */
  get done(): number {
    return 1 - this.hitsLeft / this.def.hits;
  }

  get cleared(): boolean {
    return this.hitsLeft <= 0;
  }

  /** Etat montre : 0 (intact) .. stages.length (tout rase). */
  get stage(): number {
    const n = this.stages.length;
    if (n === 0) return 0;
    const f = this.hitsLeft / this.def.hits;
    let k = 0;
    for (let i = n - 1; i >= 0; i--) if (f <= i / n) k++;
    return k;
  }

  /** La place de demolition la plus proche. */
  nearestSpot(x: number, z: number): P2 {
    let best = this.focus;
    let bd = Infinity;
    for (const s of this.def.spots) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < bd) { bd = d; best = s; }
    }
    this.focus = best;
    return best;
  }

  /** Un coup de masse : l'objet tire des rendements, null si ferme ou deja rase. */
  hit(r: () => number): CityItem | null {
    if (!this.active || this.cleared) return null;
    const before = this.stage;
    this.hitsLeft -= 1;
    const after = this.stage;
    if (after !== before) this.show();
    this.onDust?.(this.focus.x, this.focus.z, after !== before);
    return pick(this.def.yields, r) ?? null;
  }

  /** Coups restants (save.city.lots[id]) ; absent : plein. */
  restore(left: number | undefined): void {
    this.hitsLeft = left === undefined || !Number.isFinite(left) ? this.def.hits : Math.max(0, Math.min(this.def.hits, Math.round(left)));
    this.show();
  }

  private show(): void {
    const k = this.stage;
    if (k === this.shown) return;
    this.shown = k;
    this.stages.forEach((o, i) => { o.visible = i === k; });
    this.stageSolids.forEach((list, i) => { for (const c of list) c.off = i !== k; });
  }
}

/** Tirage pondere dans une table [objet, poids]. */
export function pick<T>(table: [T, number][], r: () => number): T | undefined {
  let sum = 0;
  for (const [, w] of table) sum += Math.max(0, w);
  if (sum <= 0) return table[0]?.[0];
  let x = r() * sum;
  for (const [v, w] of table) {
    x -= Math.max(0, w);
    if (x < 0) return v;
  }
  return table[table.length - 1]?.[0];
}

/** Boite plate sans chanfrein (marques peintes). */
function flat(w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  return jitterless(w, h, d, color, x, y, z);
}
