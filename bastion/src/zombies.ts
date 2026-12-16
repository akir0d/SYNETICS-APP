// Les visiteurs de la nuit : lents, maladroits, plus comiques que gores.

import * as THREE from 'three';
import { fusedMesh, onFront, oval } from './humans';
import { C, blob, box, glow, group, lathe, lookMat, mixHex, plank, sphere, type Profile } from './kit';
import { CAMP, SPAWNS, inBlock, insideCamp, offLimits } from './layout';
import type { Palisade, Section } from './palisade';
import { route, type Region } from './nav';
import { collide, type Circle, type Segment } from './physics';
import { LEVEL } from './level';
import { walkerAim, type WalkerKind, type WalkerStep } from './sectors';
import { CITY_SHIRTS, soldierGear } from './city/crew';
import type { Box, P2, SectorId } from './city/types';
import { ZombieDraw } from './zdraw';

const CITY = LEVEL === 'ville';
const WHITE = new THREE.Color(0xffffff);
const VALLEY_SHIRTS = [0x7a6a8f, 0x8f5a4a, 0x5a7a8f, 0x8a8a5a, 0x6a8f6a];
const SHIRTS = CITY ? CITY_SHIRTS : VALLEY_SHIRTS;
/** Ville : la variante de chemise des coureurs (le sweat a capuche, derniere de CITY_SHIRTS). */
const RUNNER_V = CITY_SHIRTS.length - 1;
const ZSKIN = 0x9dbf72;
const ZPANTS = 0x4a4a52;
const ZHAIR = 0x4a4a3a;
/** Hordes nombreuses : jusqu'a 60 zombies a la fois. */
const POOL = 60;
/** Degats d'un coup de zombie sur la palissade, et cadence des coups. */
const WALL_HIT = 1.4;
const WALL_RATE = 0.7;

export type ZombieKind = 'walker' | 'runner' | 'brute' | 'armored';

export interface Zombie {
  root: THREE.Group;
  body: THREE.Group;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  mats: THREE.MeshLambertMaterial[];
  bases: THREE.Color[];
  /** Les yeux (vallee : un sprite chacun ; ville : un repere, dessine par ZombieDraw). */
  eyes: THREE.Object3D[];
  hp: number;
  speed: number;
  phase: number;
  rise: number;
  /** 'idle' : rodeur de jour de la ville (walkerAim), jamais contre un mur ni un batiment. */
  state: 'hidden' | 'rising' | 'walking' | 'dying' | 'idle';
  timer: number;
  flash: number;
  knock: THREE.Vector3;
  /** Temps avant le prochain coup sur la palissade. */
  hit: number;
  /** La brute : enorme, lente, elle defonce la palissade. */
  brute: boolean;
  /** Couleur de chemise (pour les eclaboussures). */
  shirt: number;
  /** Batiment qu'il s'acharne a demolir, s'il en a choisi un. */
  target: Structure | null;
  /** Casque et epauliere de recuperation, visibles sur les brutes seulement. */
  gear: THREE.Object3D;
  /** Ville : casque et gilet du soldat mort (null dans la vallee). */
  armor: THREE.Object3D | null;
  /** Genre : marcheur, coureur, brute, soldat mort (blinde). */
  kind: ZombieKind;
  /** Variante de chemise (indice dans SHIRTS). */
  v: number;
  /** Rodeur de jour (secteur ou embuscade) : il erre au lieu de foncer, cache au crepuscule. */
  day: boolean;
  /** Maison, secteur et rectangles du rodeur (sa laisse). */
  home: P2;
  sector: SectorId | null;
  rects: Box[];
  /** Pas du rodeur (objet reutilise, aucune allocation par image). */
  step: WalkerStep;
  /** Prochain point de passage du rodeur (recalcule toutes les 0,3 s). */
  wp: THREE.Vector3;
  wpClock: number;
  /** Bouche de la horde par laquelle il est sorti (etiquettes « 🧟×n »). */
  mouth: string | null;
}

/** Ou sort le prochain zombie de la nuit (crochet de la ville : les bouches). */
export interface SpawnPick { x: number; z: number; bypass: boolean; id: string | null }
/**
 * Reglages d'une nuit de la ville (la vallee n'en passe pas) : effectif, part de coureurs, soldats
 * morts, brutes (remplace la regle de la vallee) et rythme des sorties (< 1 : plus serre).
 */
export interface NightCfg { countMul?: number; runner?: number; armored?: number; brutes?: number; pace?: number }

/** Ce que les zombies peuvent demolir dans le camp (potagers, machines, tours...). */
export interface Structure {
  id: string;
  x: number;
  z: number;
  /** Distance a laquelle on frappe (rayon de l'emprise + bras). */
  reach: number;
  hp: number;
  max: number;
  alive: () => boolean;
}

export interface Hit { pos: THREE.Vector3; killed: boolean; colors: number[] }

// ---------------------------------------------------------------- modele

const ZTORSO: Profile = [[0, -0.04], [0.25, -0.04], [0.29, 0.02], [0.3, 0.2], [0.31, 0.4], [0.28, 0.54], [0.19, 0.62], [0, 0.65]];
const ZHIPS: Profile = [[0, 0.5], [0.2, 0.5], [0.26, 0.56], [0.275, 0.68], [0, 0.7]];
const ZSLEEVE: Profile = [[0, -0.3], [0.1, -0.3], [0.108, -0.26], [0.112, -0.02], [0.09, 0.08], [0, 0.11]];
const ZFOREARM: Profile = [[0, -0.52], [0.065, -0.5], [0.075, -0.4], [0.08, -0.28], [0, -0.25]];
const ZLEG: Profile = [[0, -0.5], [0.1, -0.5], [0.11, -0.47], [0.105, -0.2], [0.118, -0.02], [0.1, 0.06], [0, 0.09]];
const ZLEG_TORN: Profile = [[0, -0.28], [0.105, -0.28], [0.112, -0.2], [0.118, -0.02], [0.1, 0.06], [0, 0.09]];
const ZSHIN: Profile = [[0, -0.55], [0.075, -0.53], [0.08, -0.3], [0, -0.25]];
const BUCKET: Profile = [[0.27, 0.05], [0.292, 0.07], [0.292, 0.095], [0.245, 0.3], [0, 0.31]];
/** Le haut du corps penche en avant (pivot a la hanche). */
const HUNCH = 0.2;

/**
 * Ourlet dechire : les sommets sous `yMax` (hors axe) descendent ou remontent un peu, en
 * dents irregulieres. Copie de geometrie, creee une fois par variante (jamais affichee seule).
 */
function jag<T extends THREE.Mesh>(m: T, yMax: number, amp: number): T {
  const g = m.geometry.clone();
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > yMax || Math.hypot(x, z) < 0.01) continue;
    const j = Math.round((Math.atan2(x, z) + Math.PI) * 4);
    const t = ((j * 37) % 7) / 6;
    pos.setY(i, y - amp * t + amp * 0.25);
  }
  m.geometry = g;
  return m;
}

/** Repere du haut du corps (penche) et de la tete, communs au tronc et a l'equipement des brutes. */
function hunched(chest: THREE.Object3D[], head: THREE.Object3D[]): THREE.Group {
  const h = group(...head);
  h.position.set(0, 0.86, 0.1);
  h.rotation.set(-0.1, 0, 0.15);
  const c = group(...chest, h);
  c.position.set(0, 0.66, 0);
  c.rotation.x = HUNCH;
  return c;
}

function zombieTrunk(shirt: number, v: number): THREE.Object3D {
  const patch = onFront(-0.13, 0.31, 0.74);
  const p = box(0.13, 0.11, 0.014, mixHex(shirt, 0xd9b48a, 0.45), -0.13, 0.38, patch.z + 0.004);
  p.rotation.y = patch.ry;
  const belly = blob(0.1, mixHex(ZSKIN, 0x5a7a40, 0.3), 0.07, 0.18, 0.2);
  belly.scale.set(1, 0.8, 0.45);
  const head = sphere(0.27, ZSKIN, 0, 0, 0, -12);
  head.scale.set(1.05, 0.95, 1);
  // Yeux depareilles : l'un grand, l'autre petit, pupilles qui louchent.
  const eyeA = sphere(0.07, 0xf2e6a8, -0.09, 0.03, 0.235, 6);
  const eyeB = sphere(0.05, 0xf2e6a8, 0.1, 0.05, 0.235, 6);
  eyeA.scale.z = 0.7;
  eyeB.scale.z = 0.7;
  const mouth = box(0.12, 0.045, 0.03, 0x4a2a2a, 0.02, -0.12, 0.234);
  mouth.rotation.z = -0.18;
  const ear = blob(0.06, ZSKIN, 0.28, 0, 0);
  ear.scale.set(0.6, 1, 0.8);
  const tufts = v % 2 === 0
    ? [blob(0.06, ZHAIR, -0.06, 0.25, -0.02), blob(0.05, ZHAIR, 0.08, 0.24, 0.03), blob(0.055, ZHAIR, 0, 0.2, -0.17)]
    : [blob(0.065, ZHAIR, 0.02, 0.255, -0.05), blob(0.05, ZHAIR, -0.1, 0.22, 0.06)];
  return group(
    oval(lathe(ZHIPS, ZPANTS, 0, 0, 0, 12), 0.74),
    hunched(
      [jag(oval(lathe(ZTORSO, shirt, 0, 0, 0, 12), 0.74), 0.05, 0.07), p, belly],
      [
        head, eyeA, eyeB, mouth, ear, ...tufts,
        sphere(0.03, 0x2a1a10, -0.075, 0.025, 0.282, -5), sphere(0.024, 0x2a1a10, 0.09, 0.04, 0.27, -5),
        box(0.032, 0.03, 0.016, 0xeee6c8, 0.045, -0.105, 0.25),
      ],
    ),
  );
}

/** Ville : l'ombre du tronc (hanches, buste, tete) en environ 270 faces au lieu de 850. */
const TRUNK_SHADOW = {
  key: 'ztS',
  make: (): THREE.Object3D => group(
    oval(lathe(ZHIPS, ZPANTS, 0, 0, 0, 8), 0.74),
    hunched([oval(lathe(ZTORSO, ZPANTS, 0, 0, 0, 8), 0.74)], [sphere(0.27, ZSKIN, 0, 0, 0, -8)]),
  ),
};

/** Seau cabosse en guise de casque et epauliere de tole : les brutes. */
function zombieGear(): THREE.Object3D {
  const bucket = lathe(BUCKET, C.rust, 0, 0, -0.01, 12);
  bucket.rotation.z = -0.12;
  const pad = plank(0.3, 0.06, 0.32, C.metal, -0.27, 0.58, 0);
  pad.rotation.z = 0.45;
  const strap = box(0.06, 0.6, 0.016, 0x4a3426, 0, 0.32, 0.225);
  strap.rotation.z = 0.6;
  return hunched([pad, strap, sphere(0.03, C.tin, -0.2, 0.62, 0.12, 6)], [bucket]);
}

function zombieArm(shirt: number): THREE.Object3D {
  const hand = sphere(0.085, ZSKIN, 0, -0.57, 0.01, -7);
  hand.scale.set(1, 1.15, 0.8);
  return group(jag(lathe(ZSLEEVE, shirt, 0, 0, 0, 8), -0.25, 0.06), lathe(ZFOREARM, ZSKIN, 0, 0, 0, 8), hand);
}

function zombieLeg(torn: boolean): THREE.Object3D {
  const foot = sphere(0.11, torn ? mixHex(ZSKIN, 0x5a7a40, 0.25) : 0x3a3230, 0, -0.59, 0.05, -7);
  foot.scale.set(torn ? 0.85 : 1, 0.6, torn ? 1.25 : 1.4);
  const g = group(foot);
  if (torn) g.add(jag(lathe(ZLEG_TORN, ZPANTS, 0, 0, 0, 8), -0.24, 0.06), lathe(ZSHIN, ZSKIN, 0, 0, 0, 8));
  else g.add(jag(lathe(ZLEG, ZPANTS, 0, 0, 0, 8), -0.46, 0.04));
  return g;
}

export class Horde {
  private readonly zs: Zombie[] = [];
  active = false;
  toSpawn = 0;
  hpPerZombie = 3;
  private spawnClock = 0;
  kills = 0;
  /** Ville : toute la horde dessinee par instances (null dans la vallee : un maillage par piece). */
  readonly draw: ZombieDraw | null;

  constructor(private readonly scene: THREE.Scene) {
    this.draw = CITY ? new ZombieDraw(scene) : null;
    for (let i = 0; i < POOL; i++) this.zs.push(this.make(i));
    this.draw?.build();
  }

  private make(i: number): Zombie {
    // Les hordes sont nombreuses : chaque zombie tient en 5 maillages (tronc, 4 membres) dont
    // les geometries sont partagees par variante de chemise, avec un materiau a couleurs de
    // sommets propre a chaque zombie, qu'on fait flasher quand il prend un coup.
    const v = i % SHIRTS.length;
    const shirt = SHIRTS[v]!;
    const draw = this.draw;
    const m = draw ? null : lookMat({ vertexColors: true, emissive: 0x141a10 });
    const parts: THREE.Object3D[] = [];
    const part = (key: string, make: () => THREE.Object3D, cast: boolean, shadow?: { key: string; make: () => THREE.Object3D }): THREE.Object3D => {
      if (draw) {
        const o = draw.part(key, make, cast, shadow);
        parts.push(o);
        return o;
      }
      const mesh = fusedMesh(key, make, m!);
      mesh.castShadow = cast;
      mesh.receiveShadow = false;
      return mesh;
    };
    const legL = group(part('zl0', () => zombieLeg(false), false));
    const legR = group(part('zl1', () => zombieLeg(true), false));
    legL.position.set(-0.16, 0.66, 0);
    legR.position.set(0.16, 0.66, 0);
    const armL = group(part(`za${v}`, () => zombieArm(shirt), false));
    const armR = group(part(`za${v}`, () => zombieArm(shirt), false));
    armL.position.set(-0.38, 1.17, 0.1);
    armR.position.set(0.38, 1.17, 0.1);
    const trunk = part(`zt${v}`, () => zombieTrunk(shirt, v), true, TRUNK_SHADOW);
    const gear = part('zg', zombieGear, true);
    gear.visible = false;
    // Ville : le soldat mort porte casque et gilet (un maillage de plus, cache sinon).
    const armor = CITY ? part('zs', soldierGear, true) : null;
    if (armor) armor.visible = false;
    const eyes = draw ? new THREE.Object3D() : glow(0xff9a2a, 1.0);
    eyes.position.set(0, 1.5, 0.52);
    const body = armor ? group(trunk, gear, armor, eyes, legL, legR, armL, armR) : group(trunk, gear, eyes, legL, legR, armL, armR);
    const root = group(body);
    root.visible = false;
    // Ville : la hierarchie n'est faite que de reperes, ZombieDraw tient ses matrices a jour ; hors de
    // la scene, le rendu ne la parcourt pas.
    if (!draw) this.scene.add(root);
    const z: Zombie = {
      root, body, armL, armR, legL, legR, mats: m ? [m] : [], bases: m ? [m.emissive.clone()] : [], eyes: [eyes], shirt, gear,
      hp: 3, speed: 1.3 + Math.random() * 0.9, phase: Math.random() * 6, rise: 0,
      state: 'hidden', timer: 0, flash: 0, knock: new THREE.Vector3(), hit: 0, brute: false, target: null,
      armor, kind: 'walker', v, day: false, home: { x: 0, z: 0 }, sector: null, rects: [],
      step: { aim: { x: 0, z: 0 }, mode: 'idle', speed: 0 }, wp: new THREE.Vector3(), wpClock: 0, mouth: null,
    };
    draw?.rig(z, parts, eyes);
    return z;
  }

  /** Brutes encore a faire sortir cette nuit. */
  private brutes = 0;
  private spawnEvery = 1;
  /** Ville : soldats morts encore a faire sortir, part de coureurs de la nuit. */
  private armoredLeft = 0;
  private runnerShare = 0;
  /** Horloge des rodeurs (destinations d'errance). */
  private clock = 0;
  /** Meutes en alerte : maison -> heure de fin de l'alerte. */
  private readonly alert = new Map<P2, number>();

  /**
   * Ville : ou sort le prochain zombie (les bouches quand le joueur est au camp), ou null pour le
   * tirage habituel. `bypass` : la bouche est derriere un mur (egouts, urgences), on ignore noSpawn.
   */
  spawnPick: ((player: THREE.Vector3) => SpawnPick | null) | null = null;
  /** Ville : ralentissement sous les flaques de lumiere (1 = normal). */
  slow: ((x: number, z: number) => number) | null = null;
  /** Appele a chaque zombie abattu (rodeurs des secteurs, butin des blindes...). */
  onKill: ((z: Zombie) => void) | null = null;

  startNight(n: number, cfg?: NightCfg): void {
    this.active = true;
    // Beaucoup de zombies fragiles : nombre en hausse chaque nuit, un coup de plus tous les 4 soirs.
    this.toSpawn = Math.min(160, 24 + 10 * (n - 1));
    this.hpPerZombie = 1 + Math.floor(n / 4);
    this.spawnClock = 2;
    this.spawnEvery = Math.max(0.35, 1.0 - n * 0.06);
    // Une nuit sur trois, une (puis plusieurs) brutes se joignent a la horde.
    this.brutes = n % 3 === 0 ? Math.ceil(n / 6) : 0;
    this.armoredLeft = 0;
    this.runnerShare = 0;
    if (cfg) {
      // Ville : bouches condamnees (effectif reduit), coureurs, soldats morts, brutes, rythme.
      if (cfg.countMul !== undefined) this.toSpawn = Math.max(1, Math.round(this.toSpawn * cfg.countMul));
      this.runnerShare = cfg.runner ?? 0;
      this.armoredLeft = cfg.armored ?? 0;
      this.toSpawn += this.armoredLeft;
      if (cfg.brutes !== undefined) this.brutes = cfg.brutes;
      this.spawnEvery *= cfg.pace ?? 1;
    }
    this.toSpawn += this.brutes;
  }

  get bruteNight(): boolean {
    return this.brutes > 0;
  }

  get armoredNight(): boolean {
    return this.armoredLeft > 0;
  }

  endNight(): void {
    this.active = false;
    this.toSpawn = 0;
    this.armoredLeft = 0;
    for (const z of this.zs) {
      if (z.day) continue;
      if (z.state === 'walking' || z.state === 'rising') {
        z.state = 'dying';
        z.timer = 0;
      }
    }
  }

  /** Zombies de la horde debout. */
  get alive(): number {
    let n = 0;
    for (const z of this.zs) if (!z.day && (z.state === 'walking' || z.state === 'rising')) n++;
    return n;
  }

  get remaining(): number {
    return this.alive + this.toSpawn;
  }

  /**
   * Ou un zombie n'a pas le droit de sortir de terre : derriere un mur (le camp, avec une
   * marge, et ce que main.ts ajoute, comme la ferme fortifiee). Ils doivent passer la palissade.
   */
  noSpawn: (x: number, z: number) => boolean = (x, z) =>
    (x > CAMP.minX - 4 && x < CAMP.maxX + 4 && z > CAMP.minZ - 4 && z < CAMP.maxZ + 4) || inBlock(x, z, 0.6) || offLimits(x, z);

  private spawn(z: Zombie, player: THREE.Vector3, kind: ZombieKind = 'walker'): void {
    const p = z.root.position;
    let bypass = false;
    z.mouth = null;
    z.day = false;
    const clamp = () => {
      p.x = Math.max(-52, Math.min(52, p.x));
      p.z = Math.max(-52, Math.min(52, p.z));
    };
    const around = () => {
      const pick = this.spawnPick ? this.spawnPick(player) : null;
      if (pick) {
        // Ville : la bouche tiree (front du soir ou une autre bouche ouverte).
        p.set(pick.x, 0, pick.z);
        bypass = pick.bypass;
        z.mouth = pick.id;
      } else if (SPAWNS.length && insideCamp(player.x, player.z)) {
        // Ville : ils sortent de leurs bouches (rampe, autoroute, rues, egouts, metro).
        let roll = Math.random() * SPAWNS.reduce((a, b) => a + b.w, 0);
        const zone = SPAWNS.find((b) => (roll -= b.w) < 0) ?? SPAWNS[0]!;
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * zone.r;
        p.set(zone.x + Math.cos(a) * d, 0, zone.z + Math.sin(a) * d);
      } else if (insideCamp(player.x, player.z)) {
        // Ils sortent de terre tout autour du camp : surtout cote route, puis de la foret, puis des flancs.
        const roll = Math.random();
        if (roll < 0.45) p.set((Math.random() - 0.5) * 50, 0, 23 + Math.random() * 5);
        else if (roll < 0.7) p.set((Math.random() - 0.5) * 24, 0, CAMP.minZ - 7 - Math.random() * 6);
        else p.set((Math.random() < 0.5 ? CAMP.minX - 7 - Math.random() * 6 : CAMP.maxX + 7 + Math.random() * 6), 0, (Math.random() - 0.5) * 20);
      } else {
        // Le joueur traine dehors : ils surgissent autour de lui.
        const a = Math.random() * Math.PI * 2;
        const d = 15 + Math.random() * 6;
        p.set(player.x + Math.cos(a) * d, 0, player.z + Math.sin(a) * d);
      }
      clamp();
    };
    // Jamais derriere un mur : on retire au sort, puis au pire ils viennent de la route.
    let tries = 0;
    do around(); while (!bypass && this.noSpawn(p.x, p.z) && ++tries < 12);
    if (!bypass && this.noSpawn(p.x, p.z)) {
      z.mouth = null;
      if (SPAWNS.length) {
        const zone = SPAWNS[Math.floor(Math.random() * SPAWNS.length)]!;
        p.set(zone.x, 0, zone.z);
      } else p.set((Math.random() - 0.5) * 50, 0, 24 + Math.random() * 4);
      clamp();
    }
    const brute = this.brutes > 0 && this.toSpawn <= this.brutes + Math.floor(Math.random() * 3);
    if (brute) this.brutes--;
    if (!brute && kind === 'armored') this.armoredLeft--;
    this.arise(z, brute ? 'brute' : kind);
  }

  /** Un zombie de la horde (pas un rodeur) se leve a sa place : genre, points de vie, allure. */
  private arise(z: Zombie, kind: ZombieKind): void {
    z.brute = kind === 'brute';
    z.kind = kind;
    z.hit = 0.5 + Math.random() * 0.5;
    z.hp = this.hpPerZombie * (z.brute ? 7 : 1);
    z.rise = 0;
    z.state = 'rising';
    z.root.visible = true;
    z.root.scale.setScalar(z.brute ? 1.7 : 1);
    z.gear.visible = z.brute;
    z.target = null;
    z.body.rotation.set(0, 0, 0);
    z.speed = z.brute ? 1.0 : 1.3 + Math.random() * 0.9;
    if (z.kind === 'runner') {
      // Coureur : sweat a capuche, rapide et fragile.
      z.speed = 2.6 + Math.random() * 0.4;
      z.hp = Math.max(1, Math.round(this.hpPerZombie * 0.6));
    } else if (z.kind === 'armored') {
      // Soldat mort : casque et gilet, lent et tres solide.
      z.speed = 1.1;
      z.hp = this.hpPerZombie * 4;
      z.root.scale.setScalar(1.25);
    }
    if (z.armor) z.armor.visible = z.kind === 'armored';
  }

  /**
   * Bataille d'arrivee : un zombie de la horde sort exactement la (bouche, plaque d'egout, foule qui
   * deborde ; `standing` : deja debout, sans sortir de terre). Null si le pool ou le plafond est plein.
   */
  spawnAt(x: number, z0: number, kind: ZombieKind, standing = false): Zombie | null {
    if (this.alive >= this.maxAlive) return null;
    const z = this.free(kind);
    if (!z) return null;
    z.mouth = null;
    z.day = false;
    z.root.position.set(x, 0, z0);
    this.arise(z, kind);
    if (standing) {
      z.rise = 1;
      z.state = 'walking';
    }
    return z;
  }

  /** Plafond de zombies debout en meme temps (bataille d'arrivee : 36, 28 sur un appareil modeste). */
  maxAlive = Infinity;

  /** Bataille d'arrivee : les zombies de la horde debout (pas les rodeurs de jour). */
  standing(out: Zombie[] = []): Zombie[] {
    out.length = 0;
    for (const z of this.zs) if (!z.day && (z.state === 'walking' || z.state === 'rising')) out.push(z);
    return out;
  }

  /** Bataille d'arrivee : un zombie loin derriere, hors du champ, quitte la scene (sans compter comme abattu). */
  vanish(z: Zombie): void {
    if (z.state === 'hidden') return;
    z.state = 'hidden';
    z.root.visible = false;
    z.target = null;
  }

  /** Genre du prochain zombie de la nuit (ville : soldats morts en fin de nuit, coureurs). */
  private nextKind(): ZombieKind {
    if (this.armoredLeft > 0 && this.toSpawn <= this.brutes + this.armoredLeft + 1) return 'armored';
    if (this.runnerShare > 0 && Math.random() < this.runnerShare) return 'runner';
    return 'walker';
  }

  /** Un zombie libre du pool ; en ville, les coureurs portent le sweat, les autres non (si possible). */
  private free(kind: ZombieKind): Zombie | undefined {
    if (CITY) {
      const runner = kind === 'runner';
      const z = this.zs.find((x) => x.state === 'hidden' && (x.v === RUNNER_V) === runner);
      if (z) return z;
    }
    return this.zs.find((x) => x.state === 'hidden');
  }

  // ------------------------------------------------------------------ rodeurs de jour (ville)

  /**
   * Un rodeur de jour sort de terre pres de sa maison : il erre dans les rectangles de son secteur
   * (walkerAim) et ne frappe jamais un mur ni un batiment. Coureur : sweat a capuche, rapide et
   * fragile ; brute : enorme, lente, cinq fois plus solide. Renvoie null si le pool est plein.
   */
  spawnWalker(x: number, z0: number, home: P2, sector: SectorId | null, rects: Box[] = [], hp = 3, kind: WalkerKind = 'walker'): Zombie | null {
    const z = this.free(kind);
    if (!z) return null;
    z.root.position.set(x, 0, z0);
    z.kind = kind;
    z.brute = kind === 'brute';
    z.day = true;
    z.home = home;
    z.sector = sector;
    z.rects = rects;
    z.step.mode = 'idle';
    z.step.speed = 0;
    z.step.aim.x = x;
    z.step.aim.z = z0;
    z.wp.set(x, 0, z0);
    z.wpClock = 0;
    z.mouth = null;
    z.hit = 0;
    z.hp = kind === 'brute' ? hp * 5 : kind === 'runner' ? Math.max(1, Math.round(hp * 0.6)) : hp;
    z.rise = 0;
    z.state = 'rising';
    z.root.visible = true;
    z.root.scale.setScalar(z.brute ? 1.7 : 1);
    z.gear.visible = z.brute;
    if (z.armor) z.armor.visible = false;
    z.target = null;
    z.knock.set(0, 0, 0);
    z.body.rotation.set(0, Math.random() * Math.PI * 2, 0);
    z.speed = 1.3;
    return z;
  }

  /**
   * Embuscade : n rodeurs devalent l'escalier d'un immeuble fouille et foncent sur le joueur (de
   * jour comme de nuit). Laisse : un carre de 7 m autour du point, hors du camp ; ou `rect` (les
   * rodeurs qui viennent chercher le joueur dehors). Ils partagent une maison : une meute ; `home`
   * en joint une deja sortie (l'autre moitie d'une meute qui prend le joueur des deux cotes).
   */
  ambush(x: number, z: number, n: number, hp = 3, rect?: Box, runners = 0, home: P2 = { x, z }): P2 {
    if (!rect) {
      rect = { x0: x - 7, x1: x + 7, z0: z - 7, z1: z + 7 };
      if (z < CAMP.minZ) rect.z1 = Math.min(rect.z1, CAMP.minZ - 0.8);
    }
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) * Math.PI + Math.random();
      const w = this.spawnWalker(x + Math.cos(a) * 1.2, z + Math.sin(a) * 0.6, home, null, [rect], hp, i < runners ? 'runner' : 'walker');
      if (w) w.step.mode = 'chase';
    }
    return home;
  }

  /** Crepuscule : les rodeurs de jour rentrent dans le pool (sans compter comme abattus). */
  hideWalkers(): void {
    this.alert.clear();
    for (const z of this.zs) {
      if (!z.day || z.state === 'hidden' || z.state === 'dying') continue;
      z.state = 'hidden';
      z.root.visible = false;
      z.day = false;
    }
  }

  /** Une meute de jour semee rentre sous terre (sans compter comme abattue). */
  sink(home: P2): void {
    for (const z of this.zs) {
      if (!z.day || z.home !== home || (z.state !== 'idle' && z.state !== 'rising')) continue;
      z.state = 'hidden';
      z.root.visible = false;
      z.day = false;
    }
  }

  /** Rodeurs de jour encore debout dans ce secteur (ou de cette meute, par sa maison). */
  walkersOf(sector: SectorId | null, home?: P2): number {
    let n = 0;
    for (const z of this.zs) if (z.day && z.sector === sector && (!home || z.home === home) && (z.state === 'idle' || z.state === 'rising')) n++;
    return n;
  }

  private readonly walkerBuf: Zombie[] = [];
  /** Les rodeurs de jour encore debout (tableau reutilise, valable jusqu'a l'appel suivant). */
  walkers(): Zombie[] {
    const out = this.walkerBuf;
    out.length = 0;
    for (const z of this.zs) if (z.day && (z.state === 'idle' || z.state === 'rising')) out.push(z);
    return out;
  }

  /** Les zombies de la nuit en vie, par bouche de sortie (etiquettes « 🧟×n ») ; `out` est vide d'abord. */
  countByMouth(out: Map<string, number>): Map<string, number> {
    out.clear();
    for (const z of this.zs) {
      if (z.day || !z.mouth || (z.state !== 'walking' && z.state !== 'rising')) continue;
      out.set(z.mouth, (out.get(z.mouth) ?? 0) + 1);
    }
    return out;
  }

  /**
   * Ville : la cible du tir du joueur. La nuit, le plus proche ; de jour, un rodeur qui le poursuit,
   * ou n'importe quel rodeur quand le joueur est hors du camp (on ne tire pas depuis l'atelier).
   */
  nearestHostile(p: THREE.Vector3, range: number): Zombie | null {
    const out = !insideCamp(p.x, p.z);
    let best: Zombie | null = null;
    let bd = range;
    for (const z of this.zs) {
      if (z.state === 'idle') {
        if (!out && z.step.mode !== 'chase') continue;
      } else if (z.state !== 'walking') continue;
      const d = z.root.position.distanceTo(p);
      if (d < bd) { bd = d; best = z; }
    }
    return best;
  }

  /** Le plus proche dans le rayon ; maxX ecarte ceux trop a l'est (tours de la ferme). */
  nearest(p: THREE.Vector3, range: number, maxX = Infinity): Zombie | null {
    let best: Zombie | null = null;
    let bd = range;
    for (const z of this.zs) {
      if (z.state !== 'walking' || z.root.position.x >= maxX) continue;
      const d = z.root.position.distanceTo(p);
      if (d < bd) { bd = d; best = z; }
    }
    return best;
  }

  /** Les n zombies les plus proches dans le rayon (fusil a pompe). */
  nearestMany(p: THREE.Vector3, range: number, n: number): Zombie[] {
    return this.zs
      .filter((z) => (z.state === 'walking' || z.state === 'idle') && z.root.position.distanceTo(p) < range)
      .sort((a, b) => a.root.position.distanceTo(p) - b.root.position.distanceTo(p))
      .slice(0, n);
  }

  damage(z: Zombie, dmg: number, from: THREE.Vector3): Hit | null {
    if (z.state !== 'walking' && z.state !== 'idle') return null;
    // Un rodeur touche se retourne contre le tireur (walkerAim le lache hors de sa laisse).
    if (z.state === 'idle') z.step.mode = 'chase';
    z.hp -= dmg;
    z.flash = 1;
    const dir = z.root.position.clone().sub(from).setY(0).normalize();
    z.knock.addScaledVector(dir, 3.5 * (z.day ? DAY_KNOCK[z.kind] : 1));
    const pos = z.root.position.clone().setY(1.1);
    const colors = [C.zombieSkin, z.shirt, 0x3a2e2a];
    if (z.hp <= 0) {
      z.state = 'dying';
      z.timer = 0;
      this.kills++;
      this.onKill?.(z);
      return { pos, killed: true, colors };
    }
    return { pos, killed: false, colors };
  }

  /**
   * Les zombies foncent droit sur le joueur. La palissade les arrete : ils cognent
   * alors le troncon qui les bloque jusqu'a le casser (`onWall` a chaque coup).
   * Plusieurs palissades (camp, ferme fortifiee) : la premiere qui barre la route compte.
   */
  update(
    dt: number, player: THREE.Vector3, walls: Segment[], solids: Circle[], nightK: number,
    palisade: Palisade | Palisade[], onWall: (s: Section, at: THREE.Vector3, z: Zombie) => void, nav: Region[] = [],
    structs: Structure[] = [], onStruct: (s: Structure, at: THREE.Vector3, dmg: number) => void = () => undefined,
  ): number {
    let contact = 0;
    const pals = Array.isArray(palisade) ? palisade : [palisade];
    this.clock += dt;
    if (this.active && this.toSpawn > 0) {
      this.spawnClock -= dt;
      if (this.spawnClock <= 0 && (this.maxAlive === Infinity || this.alive < this.maxAlive)) {
        if (CITY) {
          const kind = this.nextKind();
          const free = this.free(kind);
          if (free) {
            this.spawn(free, player, kind);
            this.toSpawn--;
          }
        } else {
          const free = this.zs.find((z) => z.state === 'hidden');
          if (free) {
            this.spawn(free, player);
            this.toSpawn--;
          }
        }
        this.spawnClock = this.spawnEvery;
      }
    }
    for (const z of this.zs) {
      if (!this.draw) for (const e of z.eyes) ((e as THREE.Sprite).material as THREE.SpriteMaterial).opacity = 0.9 * nightK;
      if (z.flash > 0) {
        z.flash = Math.max(0, z.flash - dt * 7);
        z.mats.forEach((m, i) => m.emissive.copy(z.bases[i]!).lerp(WHITE, z.flash * 0.9));
      }
      if (z.state === 'hidden') continue;
      if (z.state === 'rising') {
        z.rise = Math.min(1, z.rise + dt * 0.9);
        z.root.position.y = -1.8 * (1 - z.rise);
        z.body.rotation.z = Math.sin(z.rise * 12) * 0.15 * (1 - z.rise);
        if (z.rise >= 1) z.state = z.day ? 'idle' : 'walking';
        continue;
      }
      if (z.state === 'idle') {
        contact += this.idle(z, dt, player, walls, solids, nav);
        continue;
      }
      if (z.state === 'dying') {
        z.timer += dt;
        const t = z.timer;
        z.body.rotation.x = Math.min(1.5, t * 6);
        z.root.position.y = -Math.max(0, t - 0.4) * 1.5;
        if (t > 1.6) {
          z.state = 'hidden';
          z.root.visible = false;
        }
        continue;
      }

      const pos = z.root.position;
      // Le joueur tout pres : on lui court dessus. Sinon, on va demolir ce qu'on trouve.
      const toPlayer = pos.distanceTo(player);
      if (z.target && !z.target.alive()) z.target = null;
      if (toPlayer < (z.kind === 'runner' ? 10 : 9)) z.target = null;
      else if (!z.target && structs.length && (z.phase * 7) % 1 < 0.08) z.target = this.pickStructure(pos, structs);
      const aim = z.target ? new THREE.Vector3(z.target.x, 0, z.target.z) : player;
      // Les enclos (ferme, station) se contournent par leur entree ; la palissade, elle, se defonce.
      const goal = route(pos, aim, nav);
      const dir = new THREE.Vector3(goal.x - pos.x, 0, goal.z - pos.z);
      const dist = goal === aim ? dir.length() : Math.max(1, dir.length());
      dir.normalize();
      z.phase += dt * (3 + z.speed);
      let wall: Section | null = null;
      let wallOf: Palisade | null = null;
      for (const pl of pals) {
        wall = pl.blocking(pos, aim);
        if (wall) { wallOf = pl; break; }
      }
      const atStruct = z.target && !wall && Math.hypot(pos.x - z.target.x, pos.z - z.target.z) < z.target.reach;
      let step = z.speed * (0.7 + 0.3 * Math.abs(Math.sin(z.phase))) * dt;
      // Coureur : il fonce sur le joueur a moins de 10 m ; les flaques de lumiere ralentissent.
      if (z.kind === 'runner' && toPlayer < 10) step *= 1.15;
      if (this.slow) step *= this.slow(pos.x, pos.z);
      if (toPlayer < (z.brute ? 1.4 : 0.95)) contact += z.brute ? 3 : 1;
      else if (dist < 0.95 || atStruct) { /* au contact */ }
      else if (!wall) pos.addScaledVector(dir, Math.min(step, dist));
      if (atStruct && z.target) {
        z.body.rotation.y = Math.atan2(z.target.x - pos.x, z.target.z - pos.z);
        z.hit -= dt;
        const k = Math.max(0, z.hit / WALL_RATE);
        z.armL.rotation.x = -2.4 + k * 1.2;
        z.armR.rotation.x = -2.3 + k * 1.1;
        z.legL.rotation.x = 0;
        z.legR.rotation.x = 0;
        if (z.hit <= 0) {
          z.hit = WALL_RATE * (0.85 + Math.random() * 0.3);
          onStruct(z.target, pos.clone().setY(1.3), WALL_HIT * (z.brute ? 5 : z.kind === 'armored' ? 2 : 1));
        }
        this.separate(z);
        collide(pos, z.brute ? 0.6 : 0.4, walls, solids, 54);
        continue;
      }
      pos.addScaledVector(z.knock, dt);
      z.knock.multiplyScalar(Math.exp(-8 * dt));
      this.separate(z);
      collide(pos, z.brute ? 0.6 : 0.4, walls, solids, 54);
      // Face au mur, il frappe ; sinon il marche.
      let fx = dir.x;
      let fz = dir.z;
      if (wall) {
        const side = Math.sign((pos.x - wall.x) * wall.nx + (pos.z - wall.z) * wall.nz) || 1;
        fx = -wall.nx * side;
        fz = -wall.nz * side;
      }
      let diff = Math.atan2(fx, fz) - z.body.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      z.body.rotation.y += diff * (1 - Math.exp(-5 * dt));
      if (wall) {
        z.hit -= dt;
        const k = Math.max(0, z.hit / WALL_RATE);
        z.armL.rotation.x = -2.4 + k * 1.2;
        z.armR.rotation.x = -2.3 + k * 1.1;
        z.body.rotation.z = 0;
        z.legL.rotation.x = 0;
        z.legR.rotation.x = 0;
        if (z.hit <= 0) {
          z.hit = WALL_RATE * (0.85 + Math.random() * 0.3);
          wallOf!.damage(wall, WALL_HIT * (z.brute ? 5 : z.kind === 'armored' ? 2 : 1));
          onWall(wall, pos.clone().setY(1.3), z);
        }
        continue;
      }
      z.body.rotation.z = Math.sin(z.phase * 0.5) * 0.12;
      z.legL.rotation.x = Math.sin(z.phase) * 0.5;
      z.legR.rotation.x = -Math.sin(z.phase) * 0.5;
      z.armL.rotation.x = -1.15 + Math.sin(z.phase * 0.9) * 0.22;
      z.armR.rotation.x = -1.0 - Math.sin(z.phase * 0.8) * 0.26;
    }
    this.draw?.sync(nightK);
    return contact;
  }

  /**
   * Un pas de rodeur de jour : walkerAim choisit la visee (errance, poursuite tenue en laisse, jamais
   * dans le camp) ; il contourne les ilots, bute contre les murs sans jamais les frapper. Une meute
   * (meme maison) reagit d'un bloc : des que l'un des siens poursuit le joueur, les autres a moins de
   * PACK_R s'y mettent. Renvoie ses contacts avec le joueur (une brute compte triple). Aucune
   * allocation (point de passage recalcule toutes les 0,3 s).
   */
  private idle(z: Zombie, dt: number, player: THREE.Vector3, walls: Segment[], solids: Circle[], nav: Region[]): number {
    const pos = z.root.position;
    if (z.step.mode === 'idle' && (this.alert.get(z.home) ?? -1) > this.clock && Math.hypot(player.x - pos.x, player.z - pos.z) < PACK_R) z.step.mode = 'chase';
    const st = walkerAim(pos, z.home, player, z.step.mode, this.clock, z.rects, insideCamp, z.step);
    if (st.mode === 'chase') this.alert.set(z.home, this.clock + PACK_HOLD);
    z.wpClock -= dt;
    if (z.wpClock <= 0) {
      z.wpClock = 0.3;
      TMP.set(st.aim.x, 0, st.aim.z);
      z.wp.copy(route(pos, TMP, nav));
    }
    const dx = z.wp.x - pos.x;
    const dz = z.wp.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const toPlayer = Math.hypot(player.x - pos.x, player.z - pos.z);
    const touch = st.mode === 'chase' && toPlayer < (z.brute ? 1.4 : 0.95);
    let speed = touch ? 0 : st.speed * (st.mode === 'chase' ? KIND_RUSH[z.kind] : 1);
    if (speed > 0 && this.slow) speed *= this.slow(pos.x, pos.z);
    const moving = speed > 0 && dist > 0.05;
    if (moving) {
      const s = Math.min(speed * dt, dist);
      pos.x += (dx / dist) * s;
      pos.z += (dz / dist) * s;
    }
    pos.addScaledVector(z.knock, dt);
    z.knock.multiplyScalar(Math.exp(-8 * dt));
    this.separate(z);
    collide(pos, z.brute ? 0.6 : 0.4, walls, solids, 54);
    const fx = st.mode === 'chase' ? player.x - pos.x : dx;
    const fz = st.mode === 'chase' ? player.z - pos.z : dz;
    if (moving || st.mode === 'chase') {
      let diff = Math.atan2(fx, fz) - z.body.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      z.body.rotation.y += diff * (1 - Math.exp(-4 * dt));
    }
    // Pas trainant (ou balancement sur place), bras tendus quand il poursuit.
    z.phase += dt * (moving ? 2 + speed * 2 : 1.2);
    const k = moving ? 0.5 : 0.08;
    z.body.rotation.z = Math.sin(z.phase * 0.5) * (moving ? 0.12 : 0.07);
    z.legL.rotation.x = Math.sin(z.phase) * k;
    z.legR.rotation.x = -Math.sin(z.phase) * k;
    const reach = st.mode === 'chase' ? -1.25 : -0.55;
    z.armL.rotation.x = reach + Math.sin(z.phase * 0.9) * 0.2;
    z.armR.rotation.x = reach + 0.1 - Math.sin(z.phase * 0.8) * 0.22;
    return touch ? (z.brute ? 3 : 1) : 0;
  }

  /** Le batiment intact le plus proche, a portee de nez. */
  private pickStructure(pos: THREE.Vector3, structs: Structure[]): Structure | null {
    let best: Structure | null = null;
    let bd = 16;
    for (const s of structs) {
      if (!s.alive()) continue;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  private separate(z: Zombie): void {
    for (const o of this.zs) {
      if (o === z || (o.state !== 'walking' && o.state !== 'idle')) continue;
      const dx = z.root.position.x - o.root.position.x;
      const dz = z.root.position.z - o.root.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.8 && d > 1e-4) {
        const push = (0.8 - d) * 0.5;
        z.root.position.x += (dx / d) * push;
        z.root.position.z += (dz / d) * push;
      }
    }
  }
}

/** Vecteur de travail des rodeurs (visee passee a route()). */
const TMP = new THREE.Vector3();
/** Meutes : rayon (m) ou les autres rejoignent la poursuite, et duree (s) de l'alerte. */
const PACK_R = 11;
const PACK_HOLD = 3;
/** Vitesse de poursuite d'un rodeur selon son genre (1,45 m/s pour un marcheur). */
const KIND_RUSH: Record<ZombieKind, number> = { walker: 1, runner: 1.9, brute: 0.72, armored: 0.8 };
/**
 * Rodeurs de jour (la ville seule en a) : un tir les repousse moins que la horde de la nuit, la brute
 * a peine. Sinon le fusil les tient a distance et une meute n'arrive jamais au contact.
 */
const DAY_KNOCK: Record<ZombieKind, number> = { walker: 0.5, runner: 0.5, brute: 0.15, armored: 0.35 };

/**
 * Prochain point de passage pour aller de `pos` a `dest` : on traverse la cloture
 * uniquement par une porte (sud, ou nord une fois construite).
 */
export function waypoint(pos: THREE.Vector3, dest: THREE.Vector3, northOpen: boolean): THREE.Vector3 {
  const a = insideCamp(pos.x, pos.z);
  const b = insideCamp(dest.x, dest.z);
  if (a === b) return dest;
  const gates = [{ z: CAMP.maxZ, s: 1 }];
  if (northOpen) gates.push({ z: CAMP.minZ, s: -1 });
  // Porte la plus courte pour l'ensemble du trajet.
  let best = gates[0]!;
  let bd = Infinity;
  for (const g of gates) {
    const d = Math.hypot(pos.x, pos.z - g.z) + Math.hypot(dest.x, dest.z - g.z);
    if (d < bd) { bd = d; best = g; }
  }
  const outside = new THREE.Vector3(0, 0, best.z + best.s * 1.8);
  const inside = new THREE.Vector3(0, 0, best.z - best.s * 1.8);
  const inGate = Math.abs(pos.x) < CAMP.gate - 0.5 && Math.abs(pos.z - best.z) < 1.9;
  if (inGate) return a ? outside : inside;
  return a ? inside : outside;
}
