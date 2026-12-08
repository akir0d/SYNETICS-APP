// Ton pick-up : en ville (chapitre 2), demoli pendant la chute du Refuge, il se repare en trois
// chantiers (moteur ; roues et blindage ; plein et provisions) ; dans la vallee (chaine 'valley'),
// l'epave du garage de la ferme se repare en quatre (moteur ; roues et carrosserie ; blindage au
// metal ; plein et provisions). Il fait ensuite la navette entre les deux cartes (drivePath).
// Meme surface que le Bus de la vallee (root, stage, driving, setStage, update, lights) pour que
// main.ts les traite pareil. Kaki delave, sans logo ni inscription.
// Quatre maillages : la carrosserie (fixe), l'aspect de l'etape (geometrie echangee a chaque
// etape), les quatre roues (un InstancedMesh, elles tournent pendant le depart) et la fumee
// (opaque, sans ombre, seulement au demarrage et pendant le depart). Deux halos de phares (glow) allumes a la derniere etape.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { glow, group, rbox } from '../kit';
import { placeFoot } from './geom';
import { lpBall, lpBox, lpCyl, lpRock, lpRot, lpTorus } from './items';
import type { Disc, Foot } from './types';

const KHAKI = 0x8c8660;
const KHAKI_DARK = 0x737050;
const KHAKI_LIGHT = 0x9e9872;
const GLASS = 0x3b4650;
const BLACK = 0x2f2f2c;
const STEEL = 0x6e7378;
const STEEL_DARK = 0x4a4f54;
const RUST = 0x8a4a2c;

/** Roues (repere du pick-up, avant vers -x) : x, z ; rayon. */
const WHEELS: [number, number][] = [[-1.55, 0.86], [-1.55, -0.86], [1.45, 0.86], [1.45, -0.86]];
const WHEEL_R = 0.4;
/** Emprise par defaut (celle du plan, CP.foot.bus) si main.ts n'en passe pas. */
const FOOT_DEFAULT: Foot = [[-1.8, 0, 1.1], [0, 0, 1.1], [1.8, 0, 1.1]];

function fuse(root: THREE.Object3D): THREE.Mesh {
  const out = mergeColored(root, 0.03);
  return out.children[0] as THREE.Mesh;
}

// ---------------------------------------------------------------- carrosserie (toutes etapes)

function bodyParts(): THREE.Object3D {
  const g = group(
    lpBox(4.4, 0.18, 1.1, BLACK, 0, 0.42, 0),
    rbox(4.9, 0.5, 1.84, KHAKI, 0.06, -0.05, 0.8, 0),
    // Bloc moteur sous le capot (le capot lui-meme change avec l'etape).
    rbox(1.22, 0.24, 1.76, KHAKI, 0.05, -1.9, 1.16, 0),
    lpBox(0.04, 0.32, 1.2, 0x3a3d40, -2.52, 0.95, 0),
    lpBox(0.16, 0.18, 1.9, 0x4a4a46, -2.6, 0.6, 0),
    lpBox(0.14, 0.16, 1.86, 0x4a4a46, 2.5, 0.6, 0),
    // Cabine, toit, vitres.
    rbox(1.45, 0.76, 1.76, KHAKI, 0.06, -0.55, 1.42, 0),
    lpBox(1.3, 0.08, 1.7, KHAKI_LIGHT, -0.55, 1.83, 0),
    lpBox(0.04, 0.5, 1.5, GLASS, -1.29, 1.5, 0),
    lpBox(1.0, 0.42, 0.03, GLASS, -0.55, 1.52, 0.885), lpBox(1.0, 0.42, 0.03, GLASS, -0.55, 1.52, -0.885),
    lpBox(0.03, 0.36, 1.3, GLASS, 0.19, 1.55, 0),
    // Benne : fond, ridelles.
    lpBox(2.1, 0.02, 1.7, 0x5a5640, 1.3, 1.06, 0),
    lpBox(2.15, 0.36, 0.07, KHAKI, 1.3, 1.23, 0.885), lpBox(2.15, 0.36, 0.07, KHAKI, 1.3, 1.23, -0.885),
    // Marchepieds, retroviseurs, echappement.
    lpBox(1.3, 0.05, 0.2, BLACK, -0.55, 0.52, 0.98), lpBox(1.3, 0.05, 0.2, BLACK, -0.55, 0.52, -0.98),
    lpBox(0.1, 0.14, 0.12, BLACK, -1.15, 1.55, 1.0), lpBox(0.1, 0.14, 0.12, BLACK, -1.15, 1.55, -1.0),
    lpRot(lpCyl(0.05, 0.05, 0.3, 0x55595c, 6, 2.5, 0.4, 0.6, true), 0, 0, Math.PI / 2),
  );
  for (const s of [-1, 1]) {
    g.add(
      lpBox(0.05, 0.14, 0.26, 0xe8e2c0, -2.53, 1.0, s * 0.68),
      lpBox(0.04, 0.12, 0.14, 0xa83a2a, 2.42, 1.2, s * 0.8),
      lpBox(0.1, 0.03, 0.03, BLACK, -0.15, 1.22, s * 0.93),
      // Passages de roue sombres.
      lpBox(1.0, 0.18, 0.02, BLACK, WHEELS[0]![0], 0.98, s * 0.925), lpBox(1.0, 0.18, 0.02, BLACK, WHEELS[2]![0], 0.98, s * 0.925),
    );
  }
  return g;
}

// ---------------------------------------------------------------- aspect de chaque etape

/** Capot ferme, a plat sur le bloc moteur. */
const closedBonnet = (): THREE.Object3D => lpBox(1.22, 0.05, 1.74, KHAKI_LIGHT, -1.9, 1.305, 0);

/** Epave : grille arrachee, toles tordues, rouille, pare-brise etoile, gravats dans la benne. */
function wreckBits(g: THREE.Group): void {
  g.add(
    lpRot(lpBox(0.04, 0.36, 0.05, STEEL_DARK, -2.6, 0.82, 0.35), 0, 0, 0.5),
    lpRot(lpBox(0.04, 0.3, 0.05, STEEL_DARK, -2.62, 0.78, -0.2), 0.4, 0, -0.35),
    lpRot(lpBox(0.9, 0.5, 0.04, KHAKI_DARK, -0.5, 1.2, 0.93), 0, 0.12, 0.1),
    lpRot(lpBox(0.8, 0.3, 0.04, KHAKI_DARK, 1.0, 1.15, -0.93), 0.1, -0.1, -0.12),
    lpBox(0.7, 0.22, 0.02, RUST, 1.4, 0.82, 0.925), lpBox(0.5, 0.18, 0.02, RUST, -1.9, 0.78, -0.925),
    lpBox(0.6, 0.2, 0.02, RUST, 0.6, 1.3, 0.925),
    lpRot(lpBox(0.02, 0.5, 0.03, 0xc8ccc8, -1.315, 1.5, 0.2), 0.7, 0, 0),
    lpRot(lpBox(0.02, 0.4, 0.03, 0xc8ccc8, -1.315, 1.5, -0.3), -0.6, 0, 0),
    lpRot(lpRock(0.28, 0x9a978f, 1.0, 1.25, 0.3), 0.3, 0.5, 0, 1.2, 0.7, 1),
    lpRot(lpRock(0.22, 0x86837d, 1.7, 1.2, -0.35), 0.1, 1.1, 0.2, 1.1, 0.7, 1),
    lpRot(lpBox(1.2, 0.05, 0.16, 0xb8915f, 1.3, 1.2, -0.1), 0, 0.4, 0.15),
    // Ridelle arriere tombee.
    lpRot(lpBox(0.07, 0.36, 1.84, KHAKI_DARK, 2.55, 0.85, 0), 0, 0, -1.2),
  );
}

/** Blindage : grilles soudees aux vitres, plaques d'acier, pare-buffle, belier, barbele sur les ridelles. */
function armour(g: THREE.Group): void {
  for (const z of [-0.6, -0.2, 0.2, 0.6]) g.add(lpBox(0.03, 0.52, 0.03, STEEL_DARK, -1.33, 1.5, z));
  for (const y of [1.3, 1.72]) g.add(lpBox(0.03, 0.03, 1.5, STEEL_DARK, -1.33, y, 0));
  for (const s of [-1, 1]) {
    for (const x of [-0.9, -0.55, -0.2]) g.add(lpBox(0.03, 0.44, 0.03, STEEL_DARK, x, 1.52, s * 0.91));
    g.add(lpBox(1.05, 0.03, 0.03, STEEL_DARK, -0.55, 1.52, s * 0.91));
    g.add(lpBox(1.2, 0.46, 0.04, STEEL, -0.55, 1.08, s * 0.94), lpBox(1.0, 0.34, 0.04, STEEL, 1.35, 0.85, s * 0.94));
    g.add(lpCyl(0.045, 0.045, 0.75, STEEL_DARK, 6, -2.78, 0.82, s * 0.55));
    // Barbele : spires le long de la ridelle.
    for (let i = 0; i < 5; i++) g.add(lpRot(lpTorus(0.12, 0.012, 0x5d6368, 3, 6, 0.45 + i * 0.42, 1.52, s * 0.885), 0, Math.PI / 2));
  }
  g.add(
    lpBox(0.06, 0.06, 1.4, STEEL_DARK, -2.78, 1.12, 0), lpBox(0.06, 0.06, 1.4, STEEL_DARK, -2.78, 0.75, 0),
    lpRot(lpBox(0.22, 0.3, 1.7, STEEL, -2.82, 0.5, 0), 0, 0, 0.35),
    lpBox(0.07, 0.36, 1.84, KHAKI_DARK, 2.37, 1.23, 0),
  );
}

/** Le plein et les provisions : jerricans, caisses, bidons d'eau, sacs, roue de secours. */
function cargo(g: THREE.Group): void {
  for (const z of [-0.6, -0.36, -0.12]) g.add(lpBox(0.18, 0.44, 0.34, 0xc9412f, 2.1, 1.29, z));
  g.add(
    lpBox(0.5, 0.4, 0.5, 0x8a6a42, 1.4, 1.27, 0.5), lpBox(0.44, 0.34, 0.44, 0x7a5e3a, 1.42, 1.64, 0.48),
    lpBox(0.5, 0.36, 0.5, 0x5d6844, 0.75, 1.25, -0.45),
    lpBox(0.17, 0.3, 0.3, 0x3f80c4, 2.1, 1.22, 0.3), lpBox(0.17, 0.3, 0.3, 0x3f80c4, 2.1, 1.22, 0.62),
    lpRot(lpBall(0.22, 0xb8a27a, 6, 4, 0.75, 1.3, 0.25), 0, 0, 0, 1.2, 0.7, 1),
    lpRot(lpTorus(0.3, 0.1, BLACK, 4, 10, 0.6, 1.95, 0), Math.PI / 2),
  );
}

/** Quelle chaine de chantiers : la ville (3 etapes) ou le garage de la vallee (4 etapes). */
export type PickupChain = 'city' | 'valley';

/** L'aspect d'une etape : capot ouvert, epave, blindage, chargement, phares (table du contrat). */
interface Look { open: boolean; wreck: boolean; armour: boolean; cargo: boolean; lights: boolean }

function lookOf(chain: PickupChain, stage: number): Look {
  if (chain === 'valley') {
    // 0 epave, 1 moteur, 2 roues et carrosserie (propre), 3 blindage, 4 plein et provisions.
    return { open: stage === 0, wreck: stage <= 1, armour: stage >= 3, cargo: stage >= 4, lights: stage >= 4 };
  }
  // 0 epave, 1 moteur, 2 roues et blindage, 3 plein.
  return { open: stage === 0, wreck: stage <= 1, armour: stage >= 2, cargo: stage >= 3, lights: stage >= 3 };
}

/** La derniere etape de chaque chaine. */
export const PICKUP_LAST: Record<PickupChain, number> = { city: 3, valley: 4 };

function stageParts(chain: PickupChain, stage: number): THREE.Object3D {
  const k = lookOf(chain, stage);
  const g = new THREE.Group();
  if (k.open) {
    // Capot ouvert (charniere a l'arriere), moteur a nu.
    const lid = lpBox(1.22, 0.05, 1.74, KHAKI_LIGHT, -0.61, 0, 0);
    const hinge = group(lid);
    hinge.position.set(-1.29, 1.33, 0);
    hinge.rotation.z = -1.0;
    g.add(hinge, lpBox(0.8, 0.22, 1.0, 0x3f3f3a, -1.9, 1.33, 0), lpCyl(0.1, 0.1, 0.12, 0x55595c, 6, -1.6, 1.48, 0.3));
  } else {
    g.add(closedBonnet());
  }
  if (k.wreck) wreckBits(g);
  if (k.armour) armour(g);
  if (k.cargo) cargo(g);
  return g;
}

// ---------------------------------------------------------------- roues et fumee

function wheelParts(): THREE.Object3D {
  return group(
    lpRot(lpCyl(WHEEL_R, WHEEL_R, 0.28, 0x2a2a2a, 12, 0, 0, 0), Math.PI / 2),
    lpRot(lpCyl(0.24, 0.24, 0.3, 0x6e6a50, 8, 0, 0, 0), Math.PI / 2),
    lpRot(lpCyl(0.08, 0.08, 0.32, 0x4a4a46, 6, 0, 0, 0), Math.PI / 2),
  );
}

function smokeParts(): THREE.Object3D {
  return group(lpBall(0.16, 0x9a9a9a, 6, 4, 0, 0, 0), lpBall(0.22, 0x8f8f8f, 6, 4, 0.15, 0.32, 0.05), lpBall(0.28, 0xa4a4a4, 6, 4, 0.32, 0.72, -0.04));
}

const tmpA = new THREE.Matrix4();
const tmpB = new THREE.Matrix4();
const tmpR = new THREE.Matrix4();

/** Ton pick-up : meme surface que le Bus (root, stage, driving, setStage, update, lights). */
export class Pickup {
  readonly root = new THREE.Group();
  readonly lights: THREE.Sprite[] = [];
  stage = 0;
  /** > 0 pendant le depart (secondes ecoulees), comme Bus.driving. */
  driving = 0;
  private readonly look: THREE.Mesh;
  private readonly wheels: THREE.InstancedMesh;
  private readonly smoke: THREE.Mesh;
  private readonly geos: (THREE.BufferGeometry | null)[];
  private spin = 0;
  /** Le trace suivi par drivePath (vide : pas de trace) et ses longueurs cumulees. */
  private path: { x: number; z: number }[] = [];
  private cum: number[] = [];
  private walked = 0;
  private fromX = 0;
  private toX = 0;
  private secs = 0;
  private aimed = false;
  /** Secondes de fumee restantes (le moteur tousse au demarrage d'une etape). */
  private puff = 0;

  /**
   * `at` : emplacement de l'epave ; le modele a l'avant vers -x, donc ry = 0 : face a l'ouest.
   * `foot` : son emprise (CP.foot.bus), rendue par solids().
   */
  constructor(
    scene: THREE.Scene, private readonly at: { x: number; z: number; ry: number }, private readonly foot: Foot = FOOT_DEFAULT,
    readonly chain: PickupChain = 'city',
  ) {
    const g = this.root;
    this.geos = Array.from({ length: PICKUP_LAST[chain] + 1 }, () => null);
    g.add(fuse(bodyParts()));
    this.look = fuse(stageParts(chain, 0));
    this.geos[0] = this.look.geometry;
    g.add(this.look);
    const w = fuse(wheelParts());
    this.wheels = new THREE.InstancedMesh(w.geometry, w.material, WHEELS.length);
    this.wheels.castShadow = true;
    this.wheels.receiveShadow = true;
    g.add(this.wheels);
    this.smoke = fuse(smokeParts());
    this.smoke.castShadow = false;
    this.smoke.visible = false;
    g.add(this.smoke);
    for (const s of [-1, 1]) {
      const l = glow(0xfff2b0, 1.5);
      l.position.set(-2.66, 1.0, s * 0.68);
      l.visible = false;
      g.add(l);
      this.lights.push(l);
    }
    this.placeWheels();
    g.position.set(at.x, 0, at.z);
    g.rotation.y = at.ry;
    scene.add(g);
  }

  /**
   * Ville : 0 epave (pneus a plat, grille arrachee, toles tordues), 1 moteur (capot ferme, fumee),
   * 2 roues et blindage, 3 plein (phares). Vallee : 0 epave, 1 moteur, 2 roues et carrosserie,
   * 3 blindage au metal, 4 plein et provisions (phares).
   */
  setStage(stage: number): void {
    const s = Math.max(0, Math.min(PICKUP_LAST[this.chain], Math.floor(stage)));
    if (s !== this.stage && s >= 1) this.puff = 5;
    this.stage = s;
    let geo = this.geos[s];
    if (!geo) {
      geo = fuse(stageParts(this.chain, s)).geometry;
      this.geos[s] = geo;
    }
    this.look.geometry = geo;
    const lit = lookOf(this.chain, s).lights;
    for (const l of this.lights) {
      l.visible = lit;
      (l.material as THREE.SpriteMaterial).opacity = lit ? 0.9 : 0;
    }
    this.placeWheels();
  }

  /** Le depart : de sa place jusqu'a x = toX en `secs` secondes (demarrage doux, puis lancee). */
  drive(toX: number, secs: number): void {
    this.path = [];
    this.fromX = this.root.position.x;
    this.toX = toX;
    this.secs = Math.max(0.1, secs);
    this.aimed = true;
    this.driving = 0.001;
  }

  /**
   * Suit un trace (sortie du garage, route) en `secs` secondes : meme loi de vitesse que drive()
   * (demarrage doux sur 40 %, puis vitesse constante), cap tourne en douceur vers la tangente,
   * roues qui tournent. Le pick-up reste au dernier point a la fin.
   */
  drivePath(path: readonly { x: number; z: number }[], secs: number): void {
    if (path.length < 2) return;
    this.path = path.map((p) => ({ x: p.x, z: p.z }));
    this.cum = [0];
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1]!, b = this.path[i]!;
      this.cum.push(this.cum[i - 1]! + Math.hypot(b.x - a.x, b.z - a.z));
    }
    this.walked = 0;
    this.secs = Math.max(0.1, secs);
    this.aimed = true;
    this.driving = 0.001;
    this.root.position.set(this.path[0]!.x, 0, this.path[0]!.z);
  }

  /** De retour a sa place, immobile (apres un depart, ou au chargement). */
  park(): void {
    this.path = [];
    this.aimed = false;
    this.driving = 0;
    this.root.position.set(this.at.x, 0, this.at.z);
    this.root.rotation.y = this.at.ry;
    this.placeWheels();
  }

  /** Les cercles de collision de l'epave a sa place (CP.foot.bus). */
  solids(): Disc[] {
    return placeFoot(this.foot, this.at.x, this.at.z, this.at.ry);
  }

  update(dt: number, time: number): void {
    const rolling = this.driving > 0;
    this.puff = Math.max(0, this.puff - dt);
    this.smoke.visible = this.stage >= 1 && (this.puff > 0 || rolling);
    if (this.smoke.visible) {
      const k = (time * 0.8) % 1;
      this.smoke.position.set(2.7 + k * 0.6, 0.45 + k * 1.1, 0.6);
      this.smoke.scale.setScalar(0.5 + k * 1.2);
    }
    if (!rolling) {
      this.aimed = false;
      return;
    }
    this.driving += dt;
    const p = this.root.position;
    if (this.path.length >= 2) {
      this.followPath(dt);
      return;
    }
    const x0 = p.x;
    if (this.aimed) {
      const t = Math.min(1, this.driving / this.secs);
      // Demarrage doux (vitesse qui monte sur les 40 premiers %), puis lancee a vitesse constante.
      const a = 0.4;
      const e = (t < a ? (t * t) / (2 * a) : t - a / 2) / (1 - a / 2);
      p.x = this.fromX + (this.toX - this.fromX) * e;
    } else {
      // Mis en route de l'exterieur (comme le Bus) : vers l'ouest, de plus en plus vite.
      p.x -= Math.min(12, this.driving * 5) * dt;
    }
    const local = (p.x - x0) * Math.cos(this.root.rotation.y);
    if (local !== 0) {
      this.spin -= local / WHEEL_R;
      this.placeWheels();
    }
  }

  /** Une image de drivePath : abscisse curviligne, position sur le trace, cap lisse, roues. */
  private followPath(dt: number): void {
    const total = this.cum[this.cum.length - 1]!;
    const t = Math.min(1, this.driving / this.secs);
    const a = 0.4;
    const e = (t < a ? (t * t) / (2 * a) : t - a / 2) / (1 - a / 2);
    const s = total * e;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i]! < s) i++;
    const pa = this.path[i - 1]!, pb = this.path[i]!;
    const len = this.cum[i]! - this.cum[i - 1]! || 1;
    const k = Math.max(0, Math.min(1, (s - this.cum[i - 1]!) / len));
    this.root.position.set(pa.x + (pb.x - pa.x) * k, 0, pa.z + (pb.z - pa.z) * k);
    // Avant du modele vers -x : ry = atan2(dz, -dx). Plus court chemin, sans saut aux coins.
    const want = Math.atan2(pb.z - pa.z, -(pb.x - pa.x));
    let d = want - this.root.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.root.rotation.y += d * Math.min(1, dt * 8);
    const ds = s - this.walked;
    this.walked = s;
    if (ds !== 0) {
      this.spin += ds / WHEEL_R;
      this.placeWheels();
    }
  }

  /** Matrices des roues : a plat avant l'etape 2, rotation pendant le depart. */
  private placeWheels(): void {
    const flat = this.stage < 2;
    const sy = flat ? 0.8 : 1;
    const y = flat ? WHEEL_R * 0.82 : WHEEL_R;
    WHEELS.forEach(([x, z], i) => {
      tmpR.makeRotationZ(this.spin);
      tmpB.makeScale(flat ? 1.06 : 1, sy, 1).multiply(tmpR);
      tmpA.makeTranslation(x, y, z).multiply(tmpB);
      this.wheels.setMatrixAt(i, tmpA);
    });
    this.wheels.instanceMatrix.needsUpdate = true;
    this.wheels.computeBoundingSphere();
  }
}
