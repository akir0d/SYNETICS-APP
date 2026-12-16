// La Chute du Refuge : la bataille d'arrivee du chapitre 2 (design/chapitre-2-ville.md, section 7).
// Un prologue ajoute devant la partie : main.ts coupe la sauvegarde pendant tout le combat et le
// Refuge intact n'est qu'un decor (les vrais batiments montres a la place de leurs ruines, une
// palissade a part, des tentes, des soldats et des refugies par instances). A la fin, tout ce decor
// s'en va et la ville est exactement dans son etat de depart : les ruines que le joueur reconstruit.
//
// Le recit suit l'appel de detresse entendu dans la vallee (« Ils sont des milliers ») : on arrive
// dans un camp DEJA attaque, et tout empire jusqu'a la fuite.
//   P0 arrivee sous le feu (cinematique) -> P1 « Cours ! » (le fusil lance en courant) -> P2 le mur
//   nord (la masse pousse, le mur craque) -> P3 la breche (tout s'effondre) -> P4 la fuite vers
//   Faucon -> P5 Faucon decolle sans toi -> P6 cours te cacher -> P7 le lendemain.
// Chaque phase jouable a sa limite de temps : la bataille se termine toujours, meme sans rien toucher.

import * as THREE from 'three';
import * as sfx from './audio';
import { mergeColored } from './bake';
import { CITY_CREW } from './content/city';
import { Crowd, crowdGeo, type CrowdLane, type CrowdSpill } from './crowd';
import { CITY_CREW_LOOK } from './city/crew';
import type { Chopper } from './city/chopper';
import { tent } from './city/beds';
import { lpBall, lpBox } from './city/items';
import type { Pickup } from './city/pickup';
import { CP } from './city/plan';
import { figureMeshes, pose } from './city/refugees';
import { armyTruck } from './city/refuge';
import type { P2 } from './city/types';
import type { Particles } from './fx';
import { damp, glow, glowTexture, group, lookMat } from './kit';
import { CAMP } from './layout';
import { Palisade, stateOf, type Section } from './palisade';
import type { Circle, Segment } from './physics';
import type { Player } from './player';
import type { Horde, Zombie, ZombieKind } from './zombies';

/** Une tour de guet du Refuge (nord, puis les coins NE, NO, SO) : le decor du mirador et sa bouche. */
export interface BattleTower { x: number; z: number; muzzle: THREE.Vector3; group: THREE.Object3D; guard: THREE.Object3D | null }

export interface BattleCtx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  player: Player;
  horde: Horde;
  bus: Pickup;
  chopper: Chopper;
  particles: Particles;
  /** Nord, NE, NO, SO (les trois tours d'angle peuvent s'abattre). */
  towers: BattleTower[];
  /** Murs de la ville (la palissade du camp y est eteinte) et solides (emprises comprises). */
  walls: Segment[];
  solids: Circle[];
  /** Ce que les tentes et les camions laissent libre (potagers, serres). */
  keepClear: Circle[];
  /** Les batiments du camp et de la cour montres intacts (copies figees, jetees apres) : la horde les defonce. */
  props: THREE.Object3D[];
  /** Ce qui porte une ombre dans le Refuge de main.ts (batiments) : plus d'ombre la nuit, le budget de la maree. */
  casters: THREE.Object3D[];
  /** Appareil modeste (resolution deja baissee) : foule et horde plus petites. */
  weak: boolean;
  /** Un essai a deja eu lieu : le bouton « Passer » est propose. */
  canSkip: boolean;
  /** Distance de camera du jeu normal (la camera y revient pendant les phases jouables). */
  camDist: () => number;
  /** Le joueur est au tapis (K.O. de 2 s). */
  ko: () => boolean;
  /** Tir (traceur, eclats, sons) ; vrai si le zombie tombe. `own` : tir du joueur. */
  shoot(z: Zombie, from: THREE.Vector3, dmg: number, own: boolean): boolean;
  /** Un tir sans zombie du pool au bout (une silhouette de la foule) : traceur, eclair, son. */
  fire(from: THREE.Vector3, to: THREE.Vector3, own: boolean): void;
  /** Le cadre d'objectif du jeu (icone vide : cache). */
  objective(icon: string, text: string): void;
  toast(text: string): void;
  shake(k: number): void;
  /** Projecteurs du Refuge : niveau impose (0..1), null pour rendre la main au groupe. */
  floodlights(level: number | null): void;
  /** Le vrai monde revient (ruines, palissade, ...) : appele au noir, avant le matin. */
  restore(): void;
  /** Le matin est passe : main.ts montre le bilan et termine. */
  finish(r: BattleResult): void;
}

export interface BattleResult { kills: number; saved: number; skipped: boolean }

export interface BattleView {
  night: number;
  dusk: number;
  /** Point vise (x, y, z), recul et cap de la camera du jeu. */
  cam: { x: number; y: number; z: number; dist: number; yaw: number };
  /** Plan fixe (le depart de Faucon) : la camera est la et vise `cam`. */
  eye: THREE.Vector3 | null;
  /** Prochain point du chemin (la fleche au sol y pointe en ligne droite : le chemin est degage). */
  guide: P2 | null;
  /** Le but (le chevron flottant s'y pose). */
  mark: P2 | null;
}

// ---------------------------------------------------------------- reperes du plan

/** Le pick-up arrive de l'ouest par la voie degagee et s'arrete devant le poste de controle. */
const DRIVE: P2[] = [{ x: -52, z: 18.9 }, { x: -24, z: 18.9 }, { x: 1.6, z: 18.9 }];
const NORTH_POST: P2 = { x: 4.4, z: -7.4 };
const CENTER: P2 = { x: 0.4, z: 0.4 };
/** Ou l'on recule quand le mur nord a cede (l'allee vers l'helistation). */
const FALLBACK: P2 = { x: -5, z: 0.4 };
const PAD: P2 = { x: CP.helipad.x, z: CP.helipad.z };
/** Ou l'on monte a bord (le bord est de la dalle, cote camp). */
const BOARD: P2 = { x: -28.2, z: -3.4 };
/** La porte du pavillon des urgences (au fond de la cour de l'hopital). */
const ER_DOOR: P2 = { x: -42.2, z: -4.4 };
/** Le passage entre le camp et la cour de l'hopital (porte est de la cour, ouverte). */
const PASSAGE: P2[] = [{ x: -18.6, z: 0.4 }, { x: -24.5, z: 0 }];
const GENERATOR: P2 = { x: CP.generator.x, z: CP.generator.z };
/** Le chemin des allees du camp : la fleche ne pointe que d'un de ces points a l'autre (lignes degagees). */
const NODES: P2[] = [
  { x: 0.4, z: 13.4 }, { x: 0.4, z: 8.6 }, { x: 0.4, z: 4.6 }, CENTER, { x: 0.4, z: -3.6 }, { x: 0.4, z: -6.6 }, NORTH_POST,
  { x: -5, z: 0.4 }, { x: -10, z: 0.4 }, { x: -14.5, z: 0.4 }, PASSAGE[0]!, PASSAGE[1]!, { x: -27, z: -1.2 }, BOARD,
  { x: -34, z: -3.6 }, { x: -38.5, z: -4 }, { x: 5, z: 0.4 }, { x: 10, z: 0.4 }, { x: 15, z: 0.4 },
];

/** Postes des soldats : sud (porte), nord (mur), est. */
const POSTS: P2[] = [{ x: -3.4, z: 9.3 }, { x: 3.4, z: 9.3 }, { x: -4.2, z: -9.2 }, { x: 7.8, z: -9.1 }, { x: 17.4, z: -3.4 }, { x: 17.2, z: 6.2 }];
/** Le soldat qui t'appelle a la porte du poste de controle (P1). */
const GATE_SOLDIER: P2 = { x: -1.4, z: 12.2 };
/** Les six refugies : terres le long de l'allee de la fuite (on les ramasse en passant). */
const HIDE: { job: keyof typeof CITY_CREW_LOOK; at: P2 }[] = [
  { job: 'farmer', at: { x: -2.9, z: -1.3 } },
  { job: 'lumber', at: { x: -6.6, z: 1.6 } },
  { job: 'scav', at: { x: -10.2, z: -1.3 } },
  { job: 'fisher', at: { x: -13.4, z: 1.6 } },
  { job: 'porter', at: { x: -16.6, z: -1.2 } },
  { job: 'cashier', at: { x: -21.4, z: 1.5 } },
];
/** La file d'attente devant la tente de quarantaine (avant l'attaque). */
const QUEUE_Z = -5.9;
/** Plaques d'egout devant le mur sud (voie express). */
const SEWERS: P2[] = [{ x: -12.6, z: 16.8 }, { x: 9.6, z: 17 }];
// Le depart de Faucon : sa route (de la dalle vers le nord-est), l'oeil derriere lui au-dessus du
// portail de l'hopital, et le point vise loin devant, vers les tours en feu.
const TAKEOFF_DIR = new THREE.Vector2(1.6, -2.2).normalize();
const TAKEOFF_EYE = new THREE.Vector3(PAD.x - TAKEOFF_DIR.x * 22, 21, PAD.z - TAKEOFF_DIR.y * 22);
const TAKEOFF_AIM = { x: PAD.x + TAKEOFF_DIR.x * 90, y: 14, z: PAD.z + TAKEOFF_DIR.y * 90 };
/** Premier plan du decollage : la dalle vue de la cour, de biais (les zombies arrivent par la droite). */
const PAD_EYE = new THREE.Vector3(PAD.x - 9, 10.5, PAD.z + 14);
const PAD_AIM = { x: PAD.x + 1.5, y: 2, z: PAD.z + 1.5 };
const PAD_SHOT = 3.4;
/** Fumees au nord (tours en feu) : la seule vue sur les toits de la ville, au depart de Faucon. */
const PLUMES: P2[] = [{ x: -30, z: -46 }, { x: -8, z: -54 }, { x: 14, z: -48 }, { x: 34, z: -40 }, { x: 48, z: -22 }];
const PUFFS = 7;
/** Foyers d'incendie qui naissent pendant la chute (tentes, groupe, pick-up, miradors). */
const FIRE_SLOTS = 24;
/** Altitude de Faucon quand il tourne au-dessus du camp (sous la camera du jeu, qui est a ~24 m). */
const ALT = 15;

/**
 * Les files de la foule. Fermees, elles butent sur un mur (indice `hold`) ; ouvertes (breche), elles
 * coulent dans le camp puis le long de l'allee jusqu'a l'helistation : la riviere suit la fuite.
 * 0, 1 : voie express (est, ouest) contre les grillages de part et d'autre du poste de controle.
 * 2, 3, 4 : la Rue Haute (sortie du metro) contre le mur nord, au centre, a l'ouest, a l'est.
 * 5 : la rampe de l'echangeur contre le mur est.
 */
const TO_PAD: P2[] = [{ x: -8, z: 0.6 }, PASSAGE[0]!, PASSAGE[1]!, { x: -27.5, z: -2.2 }];
/** Au bout, dans la cour de l'hopital : la masse s'y repand (pas de file d'attente devant la dalle). */
const COURT: CrowdSpill = { x: -33, z: -0.5, r: 10.5, minX: -46.5, maxX: -24.6, minZ: -10, maxZ: 10 };
const LANES: CrowdLane[] = [
  { pts: [{ x: 58, z: 19.6 }, { x: 26, z: 19.2 }, { x: 13, z: 15.4 }, { x: 5, z: 13.6 }, { x: 0.6, z: 12.2 }, { x: 0.4, z: 5 }, ...TO_PAD], width: 6.5, hold: 2, spill: COURT },
  { pts: [{ x: -58, z: 19.2 }, { x: -26, z: 18.8 }, { x: -13, z: 15.4 }, { x: -5, z: 13.6 }, { x: 0.2, z: 12.2 }, { x: 0.4, z: 5 }, ...TO_PAD], width: 6.5, hold: 2, spill: COURT },
  { pts: [{ x: -5.8, z: -50 }, { x: -1, z: -34 }, { x: 0, z: -21 }, { x: 0, z: -12.1 }, { x: 0.4, z: -6 }, CENTER, ...TO_PAD], width: 7, hold: 3, spill: COURT },
  { pts: [{ x: -3, z: -52 }, { x: -2, z: -34 }, { x: -2.5, z: -21 }, { x: -9.5, z: -15.5 }, { x: -9.5, z: -12.1 }, { x: -2, z: -12.6 }, { x: -0.6, z: -6 }, CENTER, ...TO_PAD], width: 7, hold: 4, spill: COURT },
  { pts: [{ x: 3, z: -52 }, { x: 2, z: -34 }, { x: 2.5, z: -21 }, { x: 9.5, z: -15.5 }, { x: 9.5, z: -12.1 }, { x: 2, z: -12.6 }, { x: 1.4, z: -6 }, CENTER, ...TO_PAD], width: 7, hold: 4, spill: COURT },
  { pts: [{ x: 48, z: -17 }, { x: 29, z: -11 }, { x: 20.4, z: -2 }, { x: 13, z: 0.6 }, { x: 5, z: 0.4 }, ...TO_PAD], width: 6, hold: 2, spill: COURT },
];
const NORTH_LANES = [2, 3, 4];

// Durees des phases (s) : P0 arrivee, P1 « cours » (au plus), P2 le mur nord, P3 la breche,
// P4 la fuite (au plus), P5 le decollage, P6 cachette (au plus), P7 le lendemain.
const DUR = [14, 20, 52, 48, 30, 7.5, 30, 6];
/** Tenir la dalle pendant que Faucon se pose (s). */
const PAD_HOLD = 11;
/**
 * Le fusil prete. Avant : 2 degats toutes les 0,16 s a 13 m sur des zombies a 2 PV (6 abattus par
 * seconde : le joueur tenait le camp seul). Maintenant 1 degat toutes les 0,34 s a 10 m, chargeur de
 * 8 puis 1,9 s de rechargement, sur des zombies a 3 PV : environ 0,6 marcheur par seconde au mieux.
 * Fixe : ni le niveau du fusil, ni un boost, ni une tenue, ni un achat n'y touchent.
 */
export const LOAN = { damage: 1, interval: 0.34, range: 10, clip: 8, reload: 1.9 };
/** Les zombies de la bataille : 3 PV (3 balles du fusil prete, une brute 21). */
const BATTLE_HP = 3;
/** Soldats et miradors : un coup de 1 toutes les ~3,2 s (ils ralentissent, ils ne tiennent pas). */
const SOLDIER_EVERY = 3.2;
const TOWER_EVERY = 3.4;
/** Pendant le combat au mur, la camera regarde un peu au-dela du mur nord (m) et recule un peu (m). */
const LOOK_AHEAD = 4;
const LOOK_BACK = 5;
/** Une brute cogne le mur en plus du coup de base de la horde. */
const WALL_BRUTE = 6;
/** Dans les cartons et les plans fixes, plus de shake de fond au-dela de ce niveau. */
const SHAKE_MAX = 0.16;

interface Figure { x: number; z: number; ry: number; to: P2[]; speed: number; phase: number; on: boolean; k: number; dead: number; crouch: boolean; fly?: Fly }
/** Un vol : de (x0, y0, z0) a (x1, 0, z1) en `dur` s, en cloche de `h` m ; tant que t < 0, il se debat sur place. */
interface Fly { x0: number; y0: number; z0: number; x1: number; z1: number; h: number; t: number; dur: number }
/** Un batiment du camp (copie figee) ou une tente, que la foule assiege et fait tomber. */
interface Site { o: THREE.Object3D | null; tent: TentSlot | null; wall: boolean; x: number; z: number; hx: number; hz: number; h: number; hp: number; max: number; fall: number; y0: number; q0: THREE.Quaternion; s0: THREE.Vector3; ax: THREE.Vector3; debris: number }
/** Une cle d'un figurant : ou il est (x, y, z) a l'instant t, et de combien il se penche (p). */
interface Key { x: number; y: number; z: number; t: number; p: number }
/** Un figurant scripte (une silhouette de la foule) : grimpe, se rue, s'acharne ; puis devient un vrai zombie ou s'enfonce. */
interface Extra { on: boolean; t: number; keys: Key[]; fx: number; fz: number; real: boolean; sink: number; ph: number }
/** Un garde arrache de son mirador : son centre (repere du garde et monde), son cap de depart, le dehors. */
interface Tear { i: number; t: number; local: THREE.Vector3; q0: THREE.Quaternion; ox: number; oz: number; cx: number; cy: number; cz: number; landed: boolean }
interface Rescue extends Figure { name: string; follow: boolean; slot: number; tag: HTMLElement }
interface TentSlot { x: number; z: number; ry: number; fall: number; burn: boolean }

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpAim = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpQ2 = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpS = new THREE.Vector3();
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const sph = new THREE.Sphere();
const live: Zombie[] = [];

function el(cls: string, html = '', tag = 'div'): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
}

/** Distance d'un point a un segment. */
function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax;
  const vz = bz - az;
  const l2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

/** Deux segments se coupent-ils ? */
function cross(a: P2, b: P2, s: Segment): boolean {
  const o = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
  const d1 = o(s.x1, s.z1, s.x2, s.z2, a.x, a.z);
  const d2 = o(s.x1, s.z1, s.x2, s.z2, b.x, b.z);
  const d3 = o(a.x, a.z, b.x, b.z, s.x1, s.z1);
  const d4 = o(a.x, a.z, b.x, b.z, s.x2, s.z2);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Figurants scripts en meme temps (au plus). */
const EXTRAS = 14;
/** Coups par seconde d'une silhouette contre un batiment. */
const SIEGE_DPS = 0.55;
const tmpBox = new THREE.Box3();
const tmpC = new THREE.Vector3();

const NUMBERS = ['aucun soldat', 'un soldat', 'deux soldats', 'trois soldats', 'quatre soldats', 'cinq soldats'];

export class Battle {
  phase = 0;
  /** Temps dans la phase (s). */
  private t = 0;
  /** Ralenti (le mirador qui tombe) : facteur de temps de la simulation. */
  timeScale = 1;
  private slowT = 0;
  /** Le joueur a le fusil prete. */
  armed = false;
  kills = 0;
  saved = 0;
  private skipped = false;
  /** Le joueur ne prend aucun coup (cinematiques, depart de Faucon, fondu). */
  safe = true;
  /** Le joueur ne bouge pas (arrivee en pick-up, decollage, fondu, matin). */
  locked = true;
  /** Le matin est passe (ou la bataille a ete abandonnee) : main.ts montre le bilan. */
  done = false;
  private fireClock = 0;
  private ammo = LOAN.clip;
  private reloadT = 0;
  private night = 0.85;
  private dusk = 0.45;
  private readonly cam = { x: 0, y: 0.8, z: 0, dist: 62, yaw: -0.55 };
  private eye: THREE.Vector3 | null = null;
  /** Plan fixe en cours (0 : aucun, 1 : la dalle, 2 : l'horizon). */
  private shot = 0;
  private guide: P2 | null = null;
  private mark: P2 | null = null;

  readonly stage = new THREE.Group();
  readonly pal: Palisade;
  /** Murs du joueur (ville + palissade du decor) et des zombies (+ portes fermees). */
  readonly walls: Segment[];
  readonly zombieWalls: Segment[];
  readonly solids: Circle[];
  private readonly crowd: Crowd;
  /** Ou le joueur vise quand sa cible est une silhouette de la foule. */
  private readonly aimV = new THREE.Vector3();
  private readonly soldiers: Figure[] = [];
  private readonly people: Figure[] = [];
  private readonly rescues: Rescue[] = [];
  private readonly soldierMesh: [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly gearMesh: THREE.InstancedMesh;
  private readonly peopleMesh: [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly smoke: THREE.InstancedMesh;
  private readonly fires: THREE.InstancedMesh;
  private readonly beacons: THREE.Sprite[] = [];
  private readonly plumes: { x: number; z: number; h: number; on: boolean; size: number }[];
  private readonly soldierClock: number[] = [];
  private readonly towerClock: number[] = [];
  /** Chute de chaque mirador (0 debout, 0..1 en chute, 1 a terre), cap de depart et axe de chute. */
  private readonly towerFall: number[];
  private readonly towerQ: THREE.Quaternion[];
  private readonly fallAxis: THREE.Vector3[];
  private readonly tents: TentSlot[] = [];
  private tentMesh: THREE.InstancedMesh | null = null;
  private tentClock = 0;
  private readonly rifle: THREE.Object3D;
  private tossT = -1;
  private readonly clocks = new Map<string, number>();
  private convertBudget = 0;
  private sirenClock = 0;
  private rotorClock = 0;
  private heartClock = 0;
  private crackClock = 0;
  private readonly roadZ: Zombie[] = [];
  private heliY = 0;
  private heliX = PAD.x;
  private heliZ = PAD.z;
  private heliGone = false;
  private landing = false;
  private takeoffT = -1;
  /** Temps passe a tenir la dalle (P4), -1 avant d'y arriver. */
  private padT = -1;
  private fadeT = -1;
  private readonly casters: THREE.Object3D[];
  private casting = true;
  /** Le mur nord : ses troncons, leur cap de depart (pour pencher) et leur dernier etat (eclats au changement). */
  private readonly north: { s: Section; q: THREE.Quaternion; st: number }[] = [];
  private gateShut = false;
  private power = true;
  /** Le joueur est entre au camp par le poste de controle (P1). */
  private inside = false;
  private readonly navWalls: Segment[];
  private navClock = 0;
  private navGoal: P2 | null = null;
  private navNext: P2 | null = null;
  private readonly hud: HTMLElement;
  private readonly ui: {
    card: HTMLElement; alert: HTMLElement; kills: HTMLElement; men: HTMLElement; wall: HTMLElement; ammo: HTMLElement;
    skip: HTMLElement; radio: HTMLElement; fade: HTMLElement; tags: HTMLElement; hurt: HTMLElement; flash: HTMLElement;
  };
  private alertT = 0;
  /** Ce qui est affiche (on n'ecrit dans la page que si ca change). */
  private readonly shown = { kills: -1, men: -1, wall: -1, ammo: '', hurt: -1 };
  private radioT = 0;
  private readonly events = new Set<string>();
  /** Les batiments et les tentes que la foule assiege, et combien sont tombes. */
  private readonly sites: Site[] = [];
  private razed = 0;
  /** Les figurants (garde arrache, refugie rattrape, soldat emporte) et leur maillage. */
  private readonly extras: Extra[] = [];
  private readonly extraMesh: THREE.InstancedMesh;
  /** Un garde tient encore chaque mirador (il tire) ; ceux qu'on arrache. */
  private readonly towerMan: boolean[];
  private readonly tears: Tear[] = [];
  /** Petits rendez-vous des scenes (temps de la simulation). */
  private readonly timers: { t: number; fn: () => void }[] = [];
  /** Un coup d'oeil sur le chaos : la camera y va, le joueur ne prend aucun coup. */
  private glanceT = 0;
  private readonly glanceAt = { x: 0, y: 0.8, z: 0, dist: 32, eye: null as THREE.Vector3 | null };

  constructor(private readonly ctx: BattleCtx) {
    const { scene, horde } = ctx;
    this.casters = [...ctx.casters];
    // Le Refuge au complet (niveau 5) : la palissade du grand bastion, reliee a la cour de l'hopital.
    // Le camp de niveau 5 (x -19..19) le temps de monter ce mur : rien d'autre ne voit ce CAMP-la.
    const campWas = { minX: CAMP.minX, maxX: CAMP.maxX };
    CAMP.minX = -19;
    CAMP.maxX = 19;
    try {
      this.pal = new Palisade(this.stage, document.createElement('div'), 'camp', 4);
      this.pal.setTier(4);
      // Plus solide que le mur du joueur (palier 6) : il tient le temps de la scene, pas plus.
      this.pal.setLevel(6);
      this.pal.joinFarm();
      this.pal.enableNorth();
    } finally {
      Object.assign(CAMP, campWas);
    }
    // Sans ombre : le mur tout entier compte double (ombre + image) dans le plan large de l'arrivee.
    this.stage.traverse((o) => { o.castShadow = false; });
    this.walls = [...ctx.walls, ...this.pal.walls];
    this.zombieWalls = [...this.walls, ...this.pal.gateWalls];
    this.solids = [...ctx.solids];
    this.navWalls = this.walls.filter((s) => Math.max(s.x1, s.x2) > -50 && Math.min(s.x1, s.x2) < 26 && Math.max(s.z1, s.z2) > -16 && Math.min(s.z1, s.z2) < 22);
    for (const s of this.pal.sections) {
      if (!s.enabled || Math.abs(s.z - CAMP.minZ) > 0.3 || Math.abs(s.x) > 19.5) continue;
      this.north.push({ s, q: s.root.quaternion.clone(), st: stateOf(s) });
    }

    this.decor();
    this.crowd = new Crowd(this.stage, LANES, ctx.weak ? 200 : 290);
    this.crowd.hpMax = BATTLE_HP;
    this.buildSites();
    this.extraMesh = new THREE.InstancedMesh(crowdGeo(), lookMat({ vertexColors: true, emissive: 0x141a10 }), EXTRAS);
    this.extraMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.extraMesh.castShadow = false;
    this.extraMesh.frustumCulled = false;
    this.extraMesh.count = 0;
    this.stage.add(this.extraMesh);
    for (let i = 0; i < EXTRAS; i++) this.extras.push({ on: false, t: 0, keys: [], fx: 0, fz: 0, real: false, sink: -1, ph: i });

    // Soldats (tenue olive, casque, fusil) et refugies : silhouettes par instances, sans ombre.
    this.soldierMesh = figureMeshes(this.stage, POSTS.length);
    const gear = mergeColored(group(
      lpBall(0.32, 0x4f5a3a, 7, 3, 0, 1.6, -0.02, 1.45), lpBox(0.09, 0.12, 0.86, 0x2e302c, 0.16, 1.02, 0.36), lpBox(0.36, 0.42, 0.06, 0x3f4a30, 0, 1.08, 0.27),
    ), 0.02).children[0] as THREE.Mesh;
    this.gearMesh = new THREE.InstancedMesh(gear.geometry, gear.material as THREE.Material, POSTS.length);
    this.gearMesh.castShadow = false;
    this.stage.add(this.gearMesh);
    POSTS.forEach((p, i) => {
      this.soldiers.push({ x: p.x, z: p.z, ry: this.facing(p), to: [], speed: 2.4, phase: i, on: true, k: 1, dead: -1, crouch: false });
      this.soldierMesh[1].setColorAt(i, new THREE.Color(0x5b6b3e));
      this.soldierClock.push(0.5 + i * 0.37);
    });
    // Le soldat de la porte sud attend a la grille du poste de controle.
    Object.assign(this.soldiers[0]!, { x: GATE_SOLDIER.x, z: GATE_SOLDIER.z, ry: 0 });
    const people = 10;
    this.peopleMesh = figureMeshes(this.stage, people);
    const civil = [0x8a5a4a, 0x5a7a8f, 0x7a8a5a, 0xa58a5a];
    for (let i = 0; i < people; i++) {
      const x = -13.6 + i * 0.82;
      const f: Figure = { x, z: QUEUE_Z + (i % 2) * 0.18, ry: -Math.PI / 2, to: [], speed: 1.2, phase: i * 0.7, on: true, k: 1, dead: -1, crouch: false };
      const named = i < HIDE.length ? HIDE[i]! : null;
      this.peopleMesh[1].setColorAt(i, new THREE.Color(named ? CITY_CREW_LOOK[named.job].shirt : civil[i % civil.length]!));
      if (named) {
        const name = CITY_CREW[named.job]?.name ?? '';
        const tag = el('bt-tag off', `<b>${name}</b>`);
        const r: Rescue = { ...f, name, follow: false, slot: 0, tag };
        this.rescues.push(r);
        this.people.push(r);
      } else this.people.push(f);
    }
    for (const m of [...this.soldierMesh, ...this.peopleMesh]) {
      m.count = m === this.soldierMesh[0] || m === this.soldierMesh[1] ? POSTS.length : people;
      m.visible = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // Fumees et feux : des quads tournes vers la camera (deux appels de dessin pour tout). Les foyers
    // de la chute (tentes, groupe, pick-up...) ont leurs places reservees, eteintes au depart.
    const tex = glowTexture();
    this.plumes = PLUMES.map((p) => ({ x: p.x, z: p.z, h: 26, on: true, size: 1 }));
    for (let i = 0; i < FIRE_SLOTS; i++) this.plumes.push({ x: 0, z: 0, h: 0.8, on: false, size: 0.35 });
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0x4a3e38, transparent: true, opacity: 0.7, depthWrite: false, fog: false }), this.plumes.length * PUFFS);
    this.fires = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0xff7a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), this.plumes.length);
    for (const m of [this.smoke, this.fires]) {
      m.castShadow = false;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.stage.add(m);
    }
    // Deja des feux dans le camp a l'arrivee : la ou la masse cogne, au nord.
    this.ignite(-7.5, -12.4, 0.4);
    this.ignite(15.5, -12.2, 0.35);
    // Les balises des miradors (feux de signalisation), qui restent quand le courant tombe.
    for (const tw of ctx.towers) {
      const s = glow(0xff6a3a, 1.3);
      s.position.copy(tw.muzzle).setY(tw.muzzle.y + 1.2);
      this.beacons.push(s);
      this.stage.add(s);
      this.towerClock.push(0.3 + Math.random());
    }
    this.towerFall = ctx.towers.map(() => 0);
    this.towerMan = ctx.towers.map(() => true);
    this.towerQ = ctx.towers.map((tw) => tw.group.quaternion.clone());
    // Vers l'interieur : une tour s'abat sur le camp, sous les yeux du joueur.
    this.fallAxis = ctx.towers.map((tw) => {
      const fl = Math.hypot(tw.x, tw.z) || 1;
      return new THREE.Vector3(-tw.z / fl, 0, tw.x / fl);
    });
    // Le fusil que le soldat lance au joueur (P1).
    this.rifle = mergeColored(group(lpBox(0.12, 0.14, 1.0, 0x2e302c, 0, 0, 0), lpBox(0.1, 0.22, 0.24, 0x5a4630, 0, -0.1, -0.36)), 0.02);
    this.rifle.visible = false;
    this.stage.add(this.rifle);

    // Le decor monte hors de la scene : s'il echoue, rien n'y reste.
    scene.add(this.stage);

    // La horde de la bataille : 3 PV, 36 debout au plus (28 sur un appareil modeste).
    horde.hideWalkers();
    horde.endNight();
    horde.active = false;
    horde.hpPerZombie = BATTLE_HP;
    horde.maxAlive = ctx.weak ? 28 : 36;

    // Le camp est deja assiege a l'arrivee : la masse contre le mur nord, la rampe contre le mur est,
    // la voie express (est) contre les grillages du poste de controle. L'ouest suit le pick-up.
    this.crowd.flood(ctx.weak ? 60 : 80, NORTH_LANES, true);
    this.crowd.flood(18, [5], true);
    this.crowd.flood(26, [0], true);

    // Le pick-up : intact, phares allumes, il arrive de l'ouest a travers les zombies.
    ctx.bus.setStage(3);
    ctx.bus.drivePath(DRIVE, 12);
    for (let i = 0; i < 9; i++) {
      const z = horde.spawnAt(-38 + i * 4.2, 18.2 + (i % 3) * 0.6, 'walker', true);
      if (z) this.roadZ.push(z);
    }
    ctx.player.root.visible = false;
    ctx.player.setTool('none');
    ctx.objective('', '');

    // L'interface de la bataille (une couche a part, au-dessus du jeu).
    this.hud = el('bt-layer');
    this.ui = {
      hurt: el('bt-hurt'),
      flash: el('bt-flash'),
      tags: el('bt-tags'),
      card: el('bt-card', '<span>Chapitre 2</span><b>La Ville</b>'),
      alert: el('bt-alert'),
      kills: el('bt-kills off', '🧟 <b>0</b>'),
      men: el('bt-men off', '🪖 <b>6</b>'),
      wall: el('bt-wall off', '🧱<i><u></u></i>'),
      ammo: el('bt-ammo off', '<b></b>'),
      skip: el('bt-skip off', 'Passer ⏭', 'button'),
      radio: el('bt-radio', '<i>📻</i><p></p>'),
      fade: el('bt-fade', '<p></p>'),
    };
    for (const r of this.rescues) this.ui.tags.appendChild(r.tag);
    const u = this.ui;
    this.hud.append(u.hurt, u.flash, u.tags, u.card, u.alert, u.kills, u.men, u.wall, u.ammo, u.skip, u.radio, u.fade);
    document.body.appendChild(this.hud);
    document.body.classList.add('battle');
    u.skip.addEventListener('click', () => this.skip());
    if (ctx.canSkip) u.skip.classList.remove('off');
    this.cam.x = -40;
    this.cam.z = 12;
    this.stage.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.castShadow) this.casters.push(o); });
  }

  /** Cap d'un soldat a son poste : il regarde vers l'exterieur du camp. */
  private facing(p: P2): number {
    if (p.z > 8) return 0;
    if (p.z < -8) return Math.PI;
    return p.x > 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  /** Tentes (une seule geometrie par instances) et camions : places libres du camp et de la cour. */
  private decor(): void {
    const keep: P2[] = [NORTH_POST, PAD, ER_DOOR, GENERATOR, GATE_SOLDIER, ...POSTS, ...HIDE.map((h) => h.at), ...PASSAGE];
    const free = (x: number, z: number, r: number): boolean => {
      for (const c of this.solids) if (!c.off && Math.hypot(c.x - x, c.z - z) < c.r + r) return false;
      for (const k of keep) if (Math.hypot(k.x - x, k.z - z) < r + 1.8) return false;
      for (const c of this.ctx.keepClear) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return false;
      // Le chemin du passage a la porte des urgences.
      const ex = ER_DOOR.x - PASSAGE[1]!.x;
      const ez = ER_DOOR.z - PASSAGE[1]!.z;
      const k = Math.max(0, Math.min(1, ((x - PASSAGE[1]!.x) * ex + (z - PASSAGE[1]!.z) * ez) / (ex * ex + ez * ez)));
      if (Math.hypot(PASSAGE[1]!.x + ex * k - x, PASSAGE[1]!.z + ez * k - z) < 2.2 + r) return false;
      // Allees : de la porte sud au poste nord, d'est en ouest, et vers la cour de l'hopital.
      if (Math.abs(x) < 2.6 + r && z > -11 && z < 11) return false;
      if (Math.abs(z) < 1.6 + r && x > -25 && x < 19) return false;
      if (Math.abs(z - QUEUE_Z) < 1.4 + r && x > -15 && x < -4) return false;
      if (x > -24 && x < -18) return false;
      return x > -46 && x < 17.6 && z > -9.4 && z < 9.4 && !(x > -18 && x < -17) && Math.hypot(x - PAD.x, z - PAD.z) > 5;
    };
    const spots: P2[] = [];
    for (let z = -8; z <= 8.5; z += 3.3) for (let x = -44; x <= 16.5; x += 3.4) if (free(x, z, 1.2)) spots.push({ x, z });
    // Deux camions de l'armee, la ou il y a la place.
    const trucks = new THREE.Group();
    let nt = 0;
    // Les camions, cote camp (de l'est vers l'ouest).
    for (const s of [...spots].reverse()) {
      if (nt >= 2 || !free(s.x, s.z, 3)) continue;
      const t = armyTruck(false);
      t.position.set(s.x, 0, s.z);
      t.rotation.y = nt ? Math.PI : 0;
      trucks.add(t);
      this.solids.push({ x: s.x - 1.4, z: s.z, r: 1.4 }, { x: s.x + 1.4, z: s.z, r: 1.4 });
      nt++;
    }
    if (nt) this.stage.add(mergeColored(trucks));
    const tents = spots.filter((s) => free(s.x, s.z, 1.2)).slice(0, 30);
    const tg = mergeColored(group(tent(2.6, 2.2, 1.0, 2.0, 0xffffff, 0, 0, 0)), 0.03).children[0] as THREE.Mesh;
    const im = new THREE.InstancedMesh(tg.geometry, tg.material as THREE.Material, Math.max(1, tents.length));
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const tones = [0x6f7a4a, 0x8a8a5a, 0x5a6e3a];
    tents.forEach((s, i) => {
      const t: TentSlot = { x: s.x, z: s.z, ry: (i % 2) * Math.PI / 2, fall: 0, burn: i % 3 === 0 };
      this.tents.push(t);
      this.placeTent(im, i, t);
      im.setColorAt(i, new THREE.Color(tones[i % tones.length]!));
      this.solids.push({ x: s.x, z: s.z, r: 1.15 });
    });
    im.count = tents.length;
    im.castShadow = true;
    im.receiveShadow = true;
    this.stage.add(im);
    this.tentMesh = im;
  }

  /** Une tente : debout, ou qui s'affaisse (`fall` 0..1 : la toile retombe, de travers). */
  private placeTent(im: THREE.InstancedMesh, i: number, t: TentSlot): void {
    const e = Math.min(1, t.fall);
    tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), t.ry);
    tmpQ2.setFromAxisAngle(tmpV.set(1, 0, 0), e * 0.28);
    tmpQ.multiply(tmpQ2);
    tmpM.compose(tmpV2.set(t.x, 0, t.z), tmpQ, tmpS.set(1 + e * 0.15, 1 - e * 0.78, 1 + e * 0.1));
    im.setMatrixAt(i, tmpM);
  }

  // ---------------------------------------------------------------- interface

  private say(text: string, secs = 4.2): void {
    this.ui.radio.querySelector('p')!.textContent = text;
    this.ui.radio.classList.remove('show');
    void this.ui.radio.offsetWidth;
    this.ui.radio.classList.add('show');
    this.radioT = secs;
  }

  private alarm(text: string, secs = 3): void {
    this.ui.alert.textContent = text;
    this.ui.alert.classList.remove('show');
    void this.ui.alert.offsetWidth;
    this.ui.alert.classList.add('show');
    this.alertT = secs;
  }

  /** Un eclair plein ecran (explosion, breche). */
  private flash(): void {
    this.ui.flash.classList.remove('go');
    void this.ui.flash.offsetWidth;
    this.ui.flash.classList.add('go');
  }

  /** Une fois par phase et par nom. */
  private once(key: string, at: number): boolean {
    if (this.t < at || this.events.has(`${this.phase}:${key}`)) return false;
    this.events.add(`${this.phase}:${key}`);
    return true;
  }

  /** Une minuterie nommee qui sonne toutes les `every` s (un peu de hasard). */
  private every(key: string, every: number, dt: number): boolean {
    const c = (this.clocks.get(key) ?? Math.random() * every) - dt;
    if (c > 0) {
      this.clocks.set(key, c);
      return false;
    }
    this.clocks.set(key, every * (0.7 + Math.random() * 0.6));
    return true;
  }

  private go(p: number): void {
    this.phase = p;
    this.t = 0;
  }

  /** « Passer » : droit au noir, puis au lendemain (les abattus comptent). */
  private skip(): void {
    if (this.phase >= 6 && this.fadeT >= 0) return;
    this.skipped = true;
    this.startFade();
  }

  // ---------------------------------------------------------------- image

  /** Temps dans la phase (tests). */
  get time(): number {
    return this.t;
  }

  /** La course aux urgences : les coups font mal, jamais jusqu'au K.O. (la scene va au bout). */
  get mercy(): boolean {
    return this.phase === 6;
  }

  /** Soldats encore debout. */
  get men(): number {
    return this.soldiers.filter((s) => s.dead < 0).length;
  }

  /** Batiments a terre, debout, et ceux qu'on assiege (tests). */
  get siege(): { razed: number; sites: number; up: number; mobbed: number; list: { x: number; z: number; hx: number; hz: number; h: number; tent: boolean; on: boolean; hp: number }[] } {
    const cs = this.crowd.sites;
    return {
      razed: this.razed, sites: this.sites.length, up: cs.filter((c) => c.on).length, mobbed: this.crowd.mob.filter((m) => m > 0).length,
      list: this.sites.map((st, i) => ({ x: +st.x.toFixed(1), z: +st.z.toFixed(1), hx: +st.hx.toFixed(1), hz: +st.hz.toFixed(1), h: +st.h.toFixed(1), tent: !!st.tent, on: cs[i]!.on, hp: Math.round(st.hp) })),
    };
  }

  /** Silhouettes de la foule en jeu (tests). */
  get crowdCount(): number {
    return this.crowd.count;
  }

  /** Ce que main.ts doit montrer : nuit, crepuscule, camera, cible guidee. */
  view(): BattleView {
    return { night: this.night, dusk: this.dusk, cam: this.cam, eye: this.eye, guide: this.guide, mark: this.mark };
  }

  /** Ou un soldat te releve apres un K.O. (toujours en avant sur le chemin, jamais en arriere). */
  koSpot(): P2 {
    if (this.phase >= 6) return { x: -38.5, z: -4 };
    // Releve pendant le decollage : a cote de la dalle, la course aux urgences reste a faire.
    if (this.phase === 5) return { x: BOARD.x - 1.5, z: BOARD.z + 1 };
    if (this.phase === 4) return PASSAGE[1]!;
    if (this.phase === 3) return { x: -9, z: 0.4 };
    if (this.phase === 2) return { x: 0.4, z: -4 };
    return { x: 0.4, z: 6 };
  }

  /** Coup de zombie sur la palissade du decor (la horde l'a deja abimee) : des eclats ; une brute frappe plus fort. */
  onWall(s: Section, at: THREE.Vector3, z: Zombie): void {
    if (z.brute) this.pal.damage(s, WALL_BRUTE);
    if (Math.random() < 0.3) this.ctx.particles.burst(at, [0x8a8578, 0x6a665c, 0x9aa0a6], 3, { speed: 2.4, up: 2.4, size: 0.14, life: 0.6 });
  }

  /** Erreur dans une image : on saute au lendemain, la partie continue. */
  abort(): void {
    if (this.done) return;
    try {
      this.cleanup();
    } catch (err) {
      console.error(err);
      // Le rangement a casse en route : le vrai monde revient quand meme (sans risque s'il est deja la).
      try { this.ctx.restore(); } catch (e) { console.error(e); }
    }
    this.done = true;
    this.ctx.finish({ kills: this.kills, saved: this.saved, skipped: true });
  }

  update(dt: number, time: number): void {
    if (this.done) return;
    // Le ralenti dure une seconde de vrai temps.
    if (this.slowT > 0) {
      this.slowT -= dt;
      this.timeScale = this.slowT > 0 ? 0.4 : 1;
    }
    const sdt = dt * this.timeScale;
    this.t += sdt;
    for (let k = this.timers.length - 1; k >= 0; k--) {
      const tm = this.timers[k]!;
      if ((tm.t -= sdt) > 0) continue;
      this.timers.splice(k, 1);
      tm.fn();
    }
    this.alertT -= dt;
    if (this.alertT <= 0) this.ui.alert.classList.remove('show');
    this.radioT -= dt;
    if (this.radioT <= 0) this.ui.radio.classList.remove('show');
    projView.multiplyMatrices(this.ctx.camera.projectionMatrix, this.ctx.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    this.ctx.horde.standing(live);

    const { player } = this.ctx;
    this.safe = false;
    this.locked = false;
    let goal: P2 | null = null;
    const camD = this.ctx.camDist();
    let camX = player.position.x;
    let camZ = player.position.z;
    let dist = camD;
    let yaw = 0;
    let camRate = 3;
    /** Secousse de fond (la tension monte). */
    let rumble = 0;

    switch (this.phase) {
      case 0: {
        // Arrivee : le camp est deja attaque. Plan large de trois quarts sur la voie express ; le pick-up
        // fonce a travers les zombies, les miradors tirent, la masse cogne contre le mur nord.
        this.safe = true;
        this.locked = true;
        this.night = 0.85;
        this.dusk = 0.45;
        const bp = this.ctx.bus.root.position;
        player.position.set(bp.x, 0, bp.z - 1.6);
        camX = bp.x * 0.4 + 3;
        camZ = 3;
        dist = 72;
        yaw = -0.55;
        camRate = 1.4;
        rumble = 0.03;
        if (this.once('lights', 0)) this.ctx.floodlights(1);
        if (this.once('card', 1.2)) this.ui.card.classList.add('show');
        if (this.once('cardOff', 5.2)) this.ui.card.classList.remove('show');
        if (this.once('west', 2.5)) this.crowd.flood(24, [1]);
        if (this.once('radio', 5.6)) this.say('Pick-up en vue ! Fonce au poste de contrôle, on te couvre !', 6);
        this.siren(dt);
        this.ram();
        this.feedNorth(sdt, 1.1);
        if (this.t >= DUR[0]!) {
          this.ctx.bus.park();
          this.ctx.bus.root.position.set(DRIVE[2]!.x, 0, DRIVE[2]!.z);
          this.ctx.bus.root.rotation.y = Math.PI;
          player.position.set(DRIVE[2]!.x + 0.6, 0, DRIVE[2]!.z - 2.2);
          player.root.visible = true;
          this.ui.kills.classList.remove('off');
          this.ui.men.classList.remove('off');
          this.go(1);
        }
        break;
      }
      case 1: {
        // « Cours ! » : un soldat t'appelle a la grille, te lance un fusil ; la porte se referme derriere toi.
        this.siren(dt);
        rumble = 0.03;
        if (this.once('call', 0.2)) this.say('Par ici ! Cours, cours !', 3.2);
        if (this.once('toss', 0.9)) this.toss();
        const p = player.position;
        if (!this.inside && p.z < CAMP.maxZ - 1.2 && Math.abs(p.x) < 4) {
          this.inside = true;
          this.gateShut = true;
          sfx.sfxClang();
          this.ctx.shake(0.15);
          this.alarm('🧱 Au mur nord, vite !');
          // Le soldat de la porte reprend son poste.
          this.soldiers[0]!.to = [POSTS[0]!];
        }
        if (!this.inside) {
          this.ctx.objective('🏃', 'Entre au camp !');
          goal = { x: 0.4, z: 8.6 };
        } else {
          this.ctx.objective('🧱', 'Au mur nord !');
          goal = NORTH_POST;
          if (Math.hypot(p.x - NORTH_POST.x, p.z - NORTH_POST.z) < 2.6) this.go(2);
        }
        // Ceux de la voie express lui courent apres ; au nord, la masse cogne deja.
        if (!this.inside && this.every('chase', 1.3, sdt)) this.fromCrowd({ x: p.x + (Math.random() < 0.5 ? -9 : 9), z: 16 }, [0, 1], 9);
        this.feedNorth(sdt, 0.9);
        if (this.t >= DUR[1]!) {
          // Trop lent : un soldat le tire a l'interieur (la grille se ferme, jamais coince dehors).
          if (!this.inside) {
            this.inside = this.gateShut = true;
            player.position.set(0.4, 0, 8.6);
            this.say('Un soldat te tire à l’intérieur ! Au mur nord !', 3.2);
          }
          this.go(2);
        }
        break;
      }
      case 2: {
        // Le mur nord : la masse pousse, le mur craque. On tire, on en abat, il en vient toujours plus.
        this.night = Math.min(0.92, this.night + sdt * 0.02);
        this.dusk = Math.max(0.25, this.dusk - sdt * 0.02);
        this.siren(dt);
        if (!this.armed) this.arm();
        this.ctx.objective('🧱', 'Tiens le mur nord !');
        if (this.once('wallbar', 0)) this.ui.wall.classList.remove('off');
        if (Math.hypot(player.position.x - NORTH_POST.x, player.position.z - NORTH_POST.z) > 8) goal = NORTH_POST;
        camZ -= LOOK_AHEAD;
        dist += LOOK_BACK;
        const strain = this.northStrain();
        rumble = 0.03 + strain * 0.07;
        if (this.once('scatter', 0)) this.scatter();
        if (this.once('more', 1)) this.crowd.flood(30, NORTH_LANES);
        if (this.once('more3', 34)) this.crowd.flood(30, NORTH_LANES);
        if (this.once('r1', 2)) this.say('Ils sont des milliers derrière le mur !');
        if (this.once('more2', 18)) this.crowd.flood(30, [0, 1, 5]);
        if (this.once('sewerW', 13)) this.sewer(0, 3);
        if (this.once('r2', 21)) this.say('Le mur nord craque ! Tenez-le !');
        if (this.once('sewerE', 28)) this.sewer(1, 4);
        if (this.once('lookout', 26)) this.tear(0, true);
        if (this.once('dragged', 35)) this.killSoldier(2, true);
        if (this.once('brute1', 24)) this.fromCrowd({ x: -4, z: -13 }, NORTH_LANES, 8, 'brute');
        if (this.once('brute2', 40)) this.fromCrowd({ x: 5, z: -13 }, NORTH_LANES, 8, 'brute');
        if (this.once('r3', 45)) this.say('On ne tient plus !', 3.5);
        // Le mur souffre : la poussee de la masse l'use, les vrais zombies le cognent.
        this.pressure(sdt, 0.007, 0.08);
        this.feedNorth(sdt, 0.5);
        if (this.every('south', 2.4, sdt)) this.fromCrowd({ x: (Math.random() - 0.5) * 16, z: 14 }, [0, 1], 10);
        if (this.every('east', 2.8, sdt)) this.fromCrowd({ x: 20.5, z: -3 }, [5], 10);
        // Avant 36 s, le mur tient a peine (rien ne passe encore) ; ensuite, le premier troncon qui cede ouvre la breche.
        const gone = this.north.some((n) => n.s.hp <= 0 && Math.abs(n.s.x) < 12);
        if (this.t < 36) for (const n of this.north) if (n.s.hp < n.s.max * 0.04) this.pal.setHp(n.s, n.s.max * 0.04);
        if (this.t >= DUR[2]! || (gone && this.t > 36)) this.go(3);
        break;
      }
      case 3: {
        // La breche : la masse entre en riviere, tout s'effondre morceau par morceau.
        this.night = Math.min(1, this.night + sdt * 0.05);
        this.dusk = Math.max(0, this.dusk - sdt * 0.05);
        this.siren(dt);
        this.ctx.objective('🧟', this.t < 30 ? 'Ils sont entrés ! Recule' : 'Tiens bon, Faucon arrive !');
        if (Math.hypot(player.position.x - FALLBACK.x, player.position.z - FALLBACK.z) > 7) goal = FALLBACK;
        rumble = 0.08 + Math.min(0.06, this.t * 0.0015);
        this.convertBudget = Math.min(3, this.convertBudget + sdt * 2.2);
        if (this.once('breach', 0)) {
          this.breakNorth(6.5);
          this.alarm('🧱 Le mur nord a cédé !');
          this.say('Ils entrent ! Reculez au centre !', 3.5);
          this.crowd.flood(40, NORTH_LANES);
        }
        // Un coup d'oeil sur la breche, puis retour au joueur.
        if (this.t < 2) {
          camX = 0;
          camZ = -9;
          dist = 44;
          camRate = 2.6;
          this.safe = true;
        }
        if (this.once('k1', 3)) this.killSoldier(3);
        if (this.once('civ1', 7)) this.catchCivilian(true);
        if (this.once('civ2', 33)) this.catchCivilian(false);
        if (this.once('lookout3', 42)) this.tear(3, false);
        if (this.once('gen', 9)) this.blowGenerator();
        if (this.t > 9 && this.t < 10.6) this.ctx.floodlights(Math.sin(this.t * 41) > 0.2 ? 0.8 : 0.1);
        else if (this.once('dark', 10.6)) {
          this.ctx.floodlights(0);
          this.power = false;
        }
        if (this.once('wide', 15)) {
          this.breakNorth(13);
          this.crowd.flood(60, [0, 1, 5]);
        }
        if (this.once('k2', 17)) this.killSoldier(4);
        if (this.once('tower', 23)) this.topple(1, true);
        if (this.once('south', 30)) {
          this.breakSouth();
          this.killSoldier(0);
        }
        if (this.once('east', 35)) this.breakEast();
        if (this.once('land', 34)) {
          this.landing = true;
          this.say('Faucon arrive ! Tenez encore !', 3.4);
        }
        if (this.once('k4', 39)) this.killSoldier(5);
        this.tentClock -= sdt;
        if (this.tentClock <= 0 && this.t > 4) {
          this.tentClock = 1.8;
          this.collapseNear();
        }
        this.feedNorth(sdt, 0.6);
        if (this.every('breachIn', 0.7, sdt)) this.fromCrowd({ x: (Math.random() - 0.5) * 6, z: -9 }, NORTH_LANES, 7);
        if (this.every('south3', 1.6, sdt)) this.fromCrowd({ x: (Math.random() - 0.5) * 10, z: this.crowd.isOpen(0) ? 9 : 13.5 }, [0, 1], 9);
        if (this.t >= DUR[3]!) this.go(4);
        break;
      }
      case 4: {
        // La fuite : tout droit vers Faucon, par l'allee ; on ramasse les refugies en passant. Puis on
        // tient la dalle pendant qu'il se pose, la horde aux trousses.
        this.night = 1;
        this.dusk = 0;
        this.siren(dt);
        rumble = 0.11;
        this.convertBudget = Math.min(3, this.convertBudget + sdt * 2.5);
        if (this.once('retreat', 0)) {
          this.alarm('🚁 Le camp est perdu ! À l’hélico !', 3.4);
          this.say('Repli ! Tout le monde à l’hélistation !', 3.6);
          this.landing = true;
          for (const s of this.soldiers) if (s.dead < 0) s.to = this.pathTo(s, BOARD);
          for (const f of this.people) if (!(f as Rescue).name && f.on) f.to = this.pathTo(f, BOARD);
          // Les civils courent d'eux-memes a l'helico (rien a escorter : on fuit avec eux).
          for (const r of this.rescues) if (r.on) { r.to = this.pathTo(r, BOARD); r.speed = 2.4; r.crouch = false; }
          this.ui.wall.classList.add('off');
          this.breakWest();
        }
        if (this.once('nw', 3)) this.topple(2, false);
        if (this.once('civ3', 5)) this.catchCivilian(false);
        const atPad = Math.hypot(player.position.x - BOARD.x, player.position.z - BOARD.z) < 5.5;
        // Arrive a la dalle (ou trop tard) : Faucon descend, il faut tenir jusqu'a ce qu'il touche.
        if (this.padT < 0 && (atPad || this.t >= DUR[4]!)) {
          this.padT = 0;
          this.say('Faucon se pose ! Tiens la dalle !', 3.4);
        }
        if (this.padT < 0) {
          this.ctx.objective('🚁', 'Fuis jusqu’à l’hélico !');
          goal = BOARD;
          camX -= 3;
          // La horde aux trousses : derriere (est), et des cotes, hors du champ.
          if (this.every('chase', 0.55, sdt)) this.chaser();
        } else {
          this.padT += sdt;
          const left = Math.max(0, Math.ceil(PAD_HOLD - this.padT));
          this.ctx.objective('🚁', `Tiens la dalle : ${left} s !`);
          if (!atPad) goal = BOARD;
          // Ils deferlent du camp par le passage, et de la cour.
          if (this.every('padRush', 0.45, sdt)) this.spawnHidden([{ x: -17, z: 0.4 }, { x: -20, z: 4 }, { x: -30, z: -12.5 }, { x: -36, z: 9 }, { x: -22, z: -9 }, { x: -15, z: -5 }], Math.random() < 0.4 ? 'runner' : 'walker');
          if (this.every('chase', 0.9, sdt)) this.chaser();
          if (this.padT >= PAD_HOLD) this.takeoff();
        }
        break;
      }
      case 5: {
        // Faucon decolle : d'abord la dalle (les zombies y arrivent sous lui), puis l'horizon (il file
        // vers les tours en feu). On reste au sol.
        this.night = 1;
        this.safe = true;
        this.locked = true;
        this.takeoffT += sdt;
        if (this.once('pad', 0.2)) for (let i = 0; i < 9; i++) this.spawnAt(-22.5 + Math.random() * 3, -2 + Math.random() * 4, Math.random() < 0.5 ? 'runner' : 'walker');
        if (this.once('pad2', 1.2)) for (let i = 0; i < 6; i++) this.spawnAt(-27 + Math.random() * 4, -11 - Math.random() * 2, 'runner');
        if (this.t >= DUR[5]!) {
          this.heliGone = true;
          this.go(6);
        }
        break;
      }
      case 6: {
        // Cachette : cours au pavillon des urgences, la horde sur les talons ; la porte franchie, le noir.
        this.night = 1;
        rumble = 0.13;
        // Le temps de reprendre la main apres le plan fixe : ils sont deja sur toi.
        if (this.t < 0.8) this.safe = true;
        if (this.fadeT < 0) {
          this.ctx.objective('🚑', 'Cache-toi aux urgences !');
          goal = ER_DOOR;
          if (this.once('run', 0)) this.alarm('🏃 Cours aux urgences !');
          if (this.every('heels', 0.6, sdt)) this.spawnHidden([{ x: -24, z: -1 }, { x: -26, z: 3 }, { x: -30, z: -12 }, { x: -22, z: -6 }], Math.random() < 0.6 ? 'runner' : 'walker');
          // Jamais coupe avant la porte : pas de K.O. ici (voir `mercy`), et 30 s pour y aller.
          if (Math.hypot(player.position.x - ER_DOOR.x, player.position.z - ER_DOOR.z) < 2.2 || this.t > DUR[6]!) this.startFade();
        }
        break;
      }
      case 7: {
        // Le lendemain : plan du matin sur les ruines, radio qui crachote.
        this.night = 0;
        this.dusk = 0.3;
        this.safe = true;
        this.locked = true;
        camX = -4;
        camZ = -2 + this.t * 0.4;
        dist = 64;
        yaw = 0.3 - this.t * 0.03;
        camRate = 0.8;
        if (this.once('radio', 0.8)) this.say('…ici Faucon… tout le monde est à l’abri au nord. Tiens bon, on revient te chercher…', 6);
        if (this.t > 1 && (this.rotorClock -= dt) <= 0) {
          this.rotorClock = 0.18 + Math.random() * 0.3;
          sfx.sfxRotor(0.05);
        }
        if (this.t >= DUR[7]!) {
          this.done = true;
          this.ui.radio.classList.remove('show');
          this.ctx.finish({ kills: this.kills, saved: this.saved, skipped: this.skipped });
        }
        break;
      }
    }

    // Un coup d'oeil sur le chaos (garde arrache, refugie rattrape, batiment qui tombe), puis retour ;
    // avec un oeil, c'est un plan fixe (coupe franche aller et retour).
    let insert = false;
    if (this.glanceT > 0) {
      this.glanceT -= dt;
      if (this.phase < 5 && this.fadeT < 0) {
        insert = !!this.glanceAt.eye;
        camX = this.glanceAt.x;
        camZ = this.glanceAt.z;
        dist = this.glanceAt.dist;
        yaw = 0;
        camRate = 3.4;
        this.safe = true;
      }
    }
    this.navigate(goal);
    if (this.fadeT >= 0) this.fade(dt);
    if (this.phase < 7) this.live(sdt, time);
    this.hudTick(dt);
    if (rumble > 0 && this.fadeT < 0 && !this.safe) this.ctx.shake(Math.min(SHAKE_MAX, rumble));
    // La nuit, le soleil n'eclaire plus : les ombres du decor coutent sans se voir.
    const cast = this.night < 0.5;
    if (cast !== this.casting) {
      this.casting = cast;
      for (const o of this.casters) o.castShadow = cast;
    }
    // Le depart de Faucon : deux plans fixes (la dalle envahie, puis l'horizon), coupes francs.
    const shot = this.phase !== 5 ? (insert ? 3 : 0) : this.takeoffT < PAD_SHOT ? 1 : 2;
    if (shot !== this.shot) {
      this.shot = shot;
      const ga = this.glanceAt;
      this.eye = shot === 1 ? PAD_EYE : shot === 2 ? TAKEOFF_EYE : shot === 3 ? ga.eye : null;
      Object.assign(this.cam, shot === 1 ? PAD_AIM : shot === 2 ? TAKEOFF_AIM : shot === 3 ? { x: ga.x, y: ga.y, z: ga.z } : { x: camX, y: 0.8, z: camZ, dist, yaw });
    }
    if (shot) return;
    // Camera (lissee : jamais de saut entre deux plans).
    this.cam.x = damp(this.cam.x, camX, camRate, dt);
    this.cam.z = damp(this.cam.z, camZ, camRate, dt);
    this.cam.dist = damp(this.cam.dist, dist, camRate * 0.8, dt);
    this.cam.yaw = damp(this.cam.yaw, yaw, camRate * 0.8, dt);
  }

  // ---------------------------------------------------------------- guidage

  /** Le segment a-b est-il degage (ni mur, ni tente, ni batiment) pour quelqu'un qui marche ? */
  private clear(a: P2, b: P2): boolean {
    for (const c of this.solids) {
      if (c.off) continue;
      const r = c.r + 0.45;
      // Ce qu'on frole deja au depart ne compte pas (on s'en ecarte en marchant).
      if (Math.hypot(a.x - c.x, a.z - c.z) < r || Math.hypot(b.x - c.x, b.z - c.z) < r) continue;
      if (segDist(c.x, c.z, a.x, a.z, b.x, b.z) < r) return false;
    }
    for (const s of this.navWalls) if (!s.off && cross(a, b, s)) return false;
    return true;
  }

  /**
   * Le prochain point vers `goal` : en ligne droite si elle est degagee, sinon par les allees (NODES),
   * au plus court. La fleche au sol pointe droit sur ce point ; le chevron se pose sur le but.
   */
  private navigate(goal: P2 | null): void {
    this.mark = goal;
    if (!goal) {
      this.guide = null;
      return;
    }
    const p = this.ctx.player.position;
    if (Math.hypot(goal.x - p.x, goal.z - p.z) < 1.5) {
      this.guide = goal;
      return;
    }
    if ((this.navClock -= 1 / 60) > 0 && goal === this.navGoal && this.navNext) {
      // Arrive au point d'etape : on passe au suivant sans attendre.
      if (Math.hypot(this.navNext.x - p.x, this.navNext.z - p.z) > 1.2) {
        this.guide = this.navNext;
        return;
      }
    }
    this.navClock = 0.25;
    this.navGoal = goal;
    const from: P2 = { x: p.x, z: p.z };
    this.navNext = this.route(from, goal);
    this.guide = this.navNext;
  }

  /** Plus court chemin sur les points des allees (quelques dizaines de tests de segments). */
  private route(from: P2, goal: P2): P2 {
    if (this.clear(from, goal)) return goal;
    const pts = [from, ...NODES, goal];
    const n = pts.length;
    const d = new Array<number>(n).fill(Infinity);
    const prev = new Array<number>(n).fill(-1);
    const done = new Array<boolean>(n).fill(false);
    d[0] = 0;
    for (;;) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || d[i]! < d[u]!)) u = i;
      if (u < 0 || d[u] === Infinity || u === n - 1) break;
      done[u] = true;
      for (let v = 0; v < n; v++) {
        if (done[v]) continue;
        const w = Math.hypot(pts[u]!.x - pts[v]!.x, pts[u]!.z - pts[v]!.z);
        if (d[u]! + w >= d[v]! || w > 30) continue;
        if (!this.clear(pts[u]!, pts[v]!)) continue;
        d[v] = d[u]! + w;
        prev[v] = u;
      }
    }
    if (prev[n - 1] === -1) return goal;
    let v = n - 1;
    while (prev[v] !== 0 && prev[v]! >= 0) v = prev[v]!;
    return pts[v]!;
  }

  /** Le chemin d'une silhouette (soldat, refugie) vers `goal`, par les allees. */
  private pathTo(f: P2, goal: P2): P2[] {
    const out: P2[] = [];
    let at: P2 = { x: f.x, z: f.z };
    for (let i = 0; i < 8; i++) {
      const nx = this.route(at, goal);
      out.push(nx);
      if (nx === goal) break;
      at = nx;
    }
    return out;
  }

  // ---------------------------------------------------------------- la horde

  /** Un zombie de la horde, debout, exactement la (null si le plafond est atteint). */
  private spawnAt(x: number, z: number, kind: ZombieKind, ry?: number): Zombie | null {
    const zb = this.ctx.horde.spawnAt(x, z, kind, true);
    if (zb && ry !== undefined) zb.body.rotation.y = ry;
    return zb;
  }

  private room(): boolean {
    const h = this.ctx.horde;
    return h.alive < h.maxAlive;
  }

  /** Une silhouette de la foule (premier rang des files `lanes`, pres de `near`) devient un vrai zombie, a sa place. */
  private fromCrowd(near: P2, lanes: number[], maxD = 8, kind?: ZombieKind): boolean {
    if (!this.room()) return false;
    const t = this.crowd.take(near, lanes, maxD);
    if (!t) return false;
    return !!this.spawnAt(t.x, t.z, kind ?? (Math.random() < 0.15 ? 'runner' : 'walker'), t.ry);
  }

  /** La masse au mur nord se renouvelle (en face du joueur s'il y est, sinon partout). */
  private feedNorth(dt: number, every: number): void {
    if (!this.every('north', every, dt)) return;
    const p = this.ctx.player.position;
    const x = p.z < -2 && Math.abs(p.x) < 14 ? p.x + (Math.random() - 0.5) * 12 : (Math.random() - 0.5) * 22;
    this.fromCrowd({ x: Math.max(-12, Math.min(12, x)), z: -13 }, NORTH_LANES, 8);
  }

  /** Un zombie la ou l'on ne regarde pas (le premier point hors du champ parmi `spots`). */
  private spawnHidden(spots: P2[], kind: ZombieKind): void {
    if (!this.room()) return;
    const start = Math.floor(Math.random() * spots.length);
    for (let k = 0; k < spots.length; k++) {
      const s = spots[(start + k) % spots.length]!;
      sph.center.set(s.x, 1, s.z);
      sph.radius = 1.6;
      if (frustum.intersectsSphere(sph)) continue;
      this.spawnAt(s.x + (Math.random() - 0.5) * 2, s.z + (Math.random() - 0.5) * 2, kind);
      return;
    }
  }

  /** La fuite : ceux de loin derriere s'en vont (hors du champ), d'autres surgissent derriere et des cotes. */
  private chaser(): void {
    const p = this.ctx.player.position;
    let far = 0;
    for (const z of live) {
      if (far >= 2) break;
      if (z.root.position.distanceTo(p) < 24) continue;
      sph.center.copy(z.root.position).setY(1);
      sph.radius = 1.6;
      if (frustum.intersectsSphere(sph)) continue;
      this.ctx.horde.vanish(z);
      far++;
    }
    const kind: ZombieKind = Math.random() < 0.45 ? 'runner' : 'walker';
    this.spawnHidden([
      { x: p.x + 13, z: p.z + 1 }, { x: p.x + 9, z: -10 }, { x: p.x + 9, z: 10 }, { x: p.x - 4, z: -10.2 }, { x: p.x - 4, z: 10.2 }, { x: p.x + 16, z: p.z - 3 },
    ], kind);
  }

  /** Le pick-up fonce : les premiers zombies rebondissent sur le pare-buffle. */
  private ram(): void {
    const bp = this.ctx.bus.root.position;
    for (const z of this.roadZ) {
      if (z.state !== 'walking' || Math.hypot(z.root.position.x - bp.x, z.root.position.z - bp.z) > 2.4) continue;
      const hit = this.ctx.horde.damage(z, 99, tmpV.set(bp.x - 3, 0, bp.z));
      if (hit) this.ctx.particles.burst(hit.pos, hit.colors, 22, { speed: 6, up: 5, size: 0.2, life: 1 });
      sfx.sfxSplat();
      this.ctx.shake(0.14);
    }
  }

  // ---------------------------------------------------------------- le fusil

  /** Le soldat de la grille lance le fusil : il vole jusqu'au joueur. */
  private toss(): void {
    this.tossT = 0;
    this.rifle.visible = true;
    sfx.sfxNope();
  }

  private arm(): void {
    if (this.armed) return;
    this.armed = true;
    this.rifle.visible = false;
    this.ctx.player.setTool('gun');
    this.ctx.player.setWeapon('rifle');
    this.ctx.toast('🔫 Attrape ! Un fusil prêté');
    this.ui.ammo.classList.remove('off');
    sfx.sfxClang();
  }

  private siren(dt: number): void {
    if ((this.sirenClock -= dt) > 0) return;
    this.sirenClock = 2.3;
    sfx.sfxSiren();
  }

  /** Une plaque d'egout saute devant le mur sud : n zombies en sortent. */
  private sewer(i: number, n: number): void {
    const s = SEWERS[i]!;
    sfx.sfxClang();
    this.alarm('🕳️ Ils sortent des égouts !', 2.4);
    this.ctx.particles.burst(tmpV.set(s.x, 0.3, s.z), [0x6a6a6a, 0x4a4a4a, 0x8a7a62], 18, { speed: 5, up: 7, size: 0.2, life: 1 });
    for (let k = 0; k < n; k++) {
      if (!this.room()) break;
      const a = Math.random() * Math.PI * 2;
      this.ctx.horde.spawnAt(s.x + Math.cos(a) * 1.4, s.z + Math.sin(a) * 1.4, 'walker');
    }
  }

  // ---------------------------------------------------------------- le mur et la casse

  /** Effort du mur nord (0 intact, 1 a terre). */
  private northStrain(): number {
    let hp = 0;
    let max = 0;
    for (const n of this.north) {
      hp += n.s.hp;
      max += n.s.max;
    }
    return max > 0 ? 1 - hp / max : 0;
  }

  /** La masse use le mur nord (le centre plus vite), sans le faire ceder seule avant `floor`. */
  private pressure(dt: number, rate: number, floor: number): void {
    for (const n of this.north) {
      const s = n.s;
      if (s.hp <= 0) continue;
      const k = Math.abs(s.x) < 7 ? 1 : 0.6;
      const min = s.max * floor;
      if (s.hp > min) this.pal.setHp(s, Math.max(min, s.hp - s.max * rate * k * dt));
    }
  }

  /** Les troncons nord a moins de `half` m du centre cedent (eclats, poussiere, secousse). */
  private breakNorth(half: number): void {
    let any = false;
    for (const n of this.north) {
      if (n.s.hp <= 0 || Math.abs(n.s.x) > half) continue;
      this.burstSection(n.s);
      this.pal.setHp(n.s, 0);
      any = true;
    }
    if (!any) return;
    sfx.sfxBoom();
    this.flash();
    this.ctx.shake(0.55);
    for (const l of NORTH_LANES) this.crowd.breach(l);
  }

  /** Un troncon vole en morceaux : pierres des gabions, bouts de grillage, poussiere. */
  private burstSection(s: Section): void {
    tmpV.set(s.x, 1.1, s.z);
    this.ctx.particles.burst(tmpV, [0x8a8578, 0x6a665c, 0x9a9488, 0x5a5650], 26, { speed: 6.5, up: 6, size: 0.34, life: 1.4 });
    this.ctx.particles.burst(tmpV, [0x9aa0a6, 0x6e747a], 10, { speed: 7, up: 5, size: 0.2, life: 1.1 });
    this.ctx.particles.burst(tmpV.setY(0.4), [0xb9a58a, 0xa8987e], 14, { speed: 3, up: 2, size: 0.5, life: 1.6, gravity: 2 });
  }

  /** La porte sud cede : la voie express se deverse par le poste de controle ; le pick-up est ecrase. */
  private breakSouth(): void {
    for (const s of this.pal.sections) {
      if (!s.enabled || s.hp <= 0 || Math.abs(s.z - CAMP.maxZ) > 0.3 || Math.abs(s.x) > 6.5) continue;
      this.burstSection(s);
      this.pal.setHp(s, 0);
    }
    sfx.sfxBoom();
    this.ctx.shake(0.4);
    this.alarm('🚪 La porte sud a cédé !');
    this.crowd.breach(0);
    this.crowd.breach(1);
    this.crush();
  }

  /** Le mur est cede devant la rampe de l'echangeur. */
  private breakEast(): void {
    for (const s of this.pal.sections) {
      if (!s.enabled || s.hp <= 0 || Math.abs(s.x - 19) > 0.4 || Math.abs(s.z) > 6) continue;
      this.burstSection(s);
      this.pal.setHp(s, 0);
    }
    sfx.sfxBoom();
    this.ctx.shake(0.3);
    this.crowd.breach(5);
  }

  /** La fuite : le bout ouest du mur nord et du mur sud lache (ils arrivent des cotes). */
  private breakWest(): void {
    for (const s of this.pal.sections) {
      if (!s.enabled || s.hp <= 0 || s.x > -8 || s.x < -18 || (Math.abs(s.z - CAMP.minZ) > 0.3 && Math.abs(s.z - CAMP.maxZ) > 0.3)) continue;
      this.burstSection(s);
      this.pal.setHp(s, 0);
    }
    sfx.sfxBoom();
  }

  /** Le groupe electrogene explose : eclair, boule de feu, les projecteurs vont mourir. */
  private blowGenerator(): void {
    this.alarm('💥 Le groupe électrogène saute !');
    sfx.sfxBoom();
    this.flash();
    this.ctx.shake(0.75);
    tmpV.set(GENERATOR.x, 1.2, GENERATOR.z);
    this.ctx.particles.burst(tmpV, [0xffd040, 0xff8a20, 0xff5a10], 40, { speed: 8, up: 8, size: 0.34, life: 1.2 });
    this.ctx.particles.burst(tmpV, [0x3a3a3a, 0x2a2a2a, 0x5a5a5a], 30, { speed: 5, up: 7, size: 0.3, life: 1.6 });
    this.ignite(GENERATOR.x, GENERATOR.z, 0.6);
  }

  /** Un foyer d'incendie (une place reservee) : feu et fumee. */
  private ignite(x: number, z: number, size = 0.35): void {
    const p = this.plumes.find((q, i) => i >= PLUMES.length && !q.on);
    if (!p) return;
    Object.assign(p, { x, z, on: true, size, h: 0.5 + size });
  }

  /** La tente debout la plus proche de la marée (ou de la breche) s'effondre. */
  private collapseNear(): void {
    let fx = 0;
    let fz = 0;
    let n = 0;
    for (const z of live) {
      const p = z.root.position;
      if (p.z > CAMP.minZ && p.z < CAMP.maxZ && Math.abs(p.x) < 19) {
        fx += p.x;
        fz += p.z;
        n++;
      }
    }
    const at = n ? { x: fx / n, z: fz / n } : { x: 0, z: -9 };
    let best: TentSlot | null = null;
    let bd = Infinity;
    for (const t of this.tents) {
      if (t.fall > 0) continue;
      const d = Math.hypot(t.x - at.x, t.z - at.z);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best || bd > 16) return;
    best.fall = 0.001;
    sfx.sfxChop();
    this.ctx.particles.burst(tmpV.set(best.x, 0.8, best.z), [0x6f7a4a, 0x8a8a5a, 0xb9a58a], 16, { speed: 3.5, up: 3, size: 0.3, life: 1.1 });
    if (best.burn) this.ignite(best.x, best.z, 0.4);
  }

  /** Un mirador d'angle s'abat (poussiere, secousse ; `slow` : une seconde de ralenti). */
  private topple(i: number, slow: boolean): void {
    if (i < 1 || i >= this.ctx.towers.length || this.towerFall[i]! > 0) return;
    this.towerFall[i] = 0.001;
    if (slow) {
      this.slowT = 1;
      this.timeScale = 0.4;
    }
    this.alarm('🗼 Le mirador s’effondre !');
    if (slow) {
      const tw = this.ctx.towers[i]!;
      this.look(tw.x * 0.8, tw.z * 0.8, 1.7, 50);
    }
  }

  /** Un soldat est submerge : il tombe, la horde se jette dessus. `dragged` : arrache par-dessus le mur. */
  private killSoldier(i: number, dragged = false): void {
    const s = this.soldiers[i];
    if (!s || s.dead >= 0) return;
    s.dead = 0;
    s.to = [];
    if (dragged) {
      // Des bras passent par-dessus le mur et l'emportent : il vole au-dessus du grillage, dans la masse.
      const wz = CAMP.minZ;
      s.ry = Math.PI;
      s.fly = { x0: s.x, y0: 0, z0: s.z, x1: s.x + (Math.random() - 0.5) * 1.5, z1: wz - 2.6, h: 2.6, t: -0.55, dur: 0.95 };
      for (const d of [-0.8, 0, 0.8]) {
        const x = s.x + d;
        this.extra([
          { x, y: 0, z: wz - 1.9, t: 0, p: 0.2 }, { x, y: 1.05, z: wz - 0.55, t: 0.45, p: 0.95 }, { x, y: 1.05, z: wz - 0.55, t: 0.7, p: 1.1 },
          { x: x * 1.05, y: 0, z: wz - 2.4, t: 1.3, p: 0.4 },
        ], s.x, s.z, false);
      }
      this.look(s.x, wz + 0.5, 2.6, 28);
      this.later(0.5, () => this.slow(0.9));
    } else this.swarm(s, 4);
    const left = this.men;
    this.ui.men.classList.remove('hit');
    void this.ui.men.offsetWidth;
    this.ui.men.classList.add('hit');
    if (dragged) this.alarm('🪖 Un soldat est arraché du mur !');
    else if (left <= 3 && left > 0) this.say(`Il ne reste que ${NUMBERS[left]} !`, 3.4);
    else if (left === 0) this.say('Plus personne aux murs !', 3);
    else this.say('On a perdu un soldat ! On ne tient plus !', 3.4);
  }

  // ---------------------------------------------------------------- les scenes du chaos

  /** Un rendez-vous dans `t` s (temps de la simulation). */
  private later(t: number, fn: () => void): void {
    this.timers.push({ t, fn });
  }

  /** Ralenti pendant `secs` s de vrai temps. */
  private slow(secs: number): void {
    this.slowT = Math.max(this.slowT, secs);
    this.timeScale = 0.4;
  }

  /** La camera va voir (x, z) pendant `secs` s (rien si un coup d'oeil est en cours, ou apres la fuite). */
  private look(x: number, z: number, secs: number, dist = 32, eye: THREE.Vector3 | null = null, y = 0.8): void {
    if (this.glanceT > 0 || this.phase >= 5) return;
    this.glanceT = secs;
    Object.assign(this.glanceAt, { x, y, z, dist, eye });
  }

  /** Un figurant libre suit ses cles ; `real` : a la fin, il devient un vrai zombie (sinon il s'enfonce dans la masse). */
  private extra(keys: Key[], fx: number, fz: number, real: boolean): void {
    const e = this.extras.find((x) => !x.on);
    if (!e) return;
    Object.assign(e, { on: true, t: 0, keys, fx, fz, real, sink: -1 });
  }

  /** Une curee : n silhouettes se ruent sur `f` et s'acharnent, puis repartent en vrais zombies. */
  private swarm(f: Figure, n: number): void {
    const a0 = Math.random() * Math.PI * 2;
    for (let k = 0; k < n; k++) {
      const a = a0 + (k / n) * Math.PI * 2;
      const r0 = 3.2 + Math.random() * 1.2;
      const x1 = f.x + Math.cos(a) * 0.68;
      const z1 = f.z + Math.sin(a) * 0.68;
      this.extra([
        { x: f.x + Math.cos(a) * r0, y: 0, z: f.z + Math.sin(a) * r0, t: 0, p: 0.12 }, { x: x1, y: 0, z: z1, t: 0.5 + k * 0.07, p: 0.3 },
        { x: x1, y: 0, z: z1, t: 4.2, p: 0.85 },
      ], f.x, f.z, true);
    }
  }

  /** Un refugie (pas un des six) est rattrape : la horde se jette dessus. `glance` : la camera va voir. */
  private catchCivilian(glance: boolean): void {
    const p = this.ctx.player.position;
    let best: Figure | null = null;
    let bd = 26;
    for (const f of this.people) {
      if ((f as Rescue).name || !f.on || f.dead >= 0) continue;
      sph.center.set(f.x, 1, f.z);
      sph.radius = 1.2;
      if (!glance && !frustum.intersectsSphere(sph)) continue;
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d < bd) { bd = d; best = f; }
    }
    if (!best) return;
    const f = best;
    f.to = [];
    this.swarm(f, 4);
    this.later(0.45, () => {
      f.dead = 0;
      sfx.sfxSplat();
    });
    this.alarm('😱 Un réfugié est rattrapé !', 2.6);
    if (glance) {
      this.look(f.x, f.z, 2.4, 26);
      this.later(0.35, () => this.slow(0.9));
    }
  }

  /**
   * Le garde d'un mirador est arrache : deux silhouettes grimpent la tour par dehors, l'empoignent, il
   * bascule par-dessus le garde-corps et tombe dans la masse. Le mirador se tait. `glance` : la camera va voir.
   */
  private tear(i: number, glance: boolean): void {
    const tw = this.ctx.towers[i];
    if (!tw || !this.towerMan[i] || this.towerFall[i]! > 0) return;
    // Le dehors : perpendiculaire au mur qui porte la tour (est, ouest, ou nord).
    const side = Math.abs(tw.x) > 15;
    const ox = side ? Math.sign(tw.x) : 0;
    const oz = side ? 0 : Math.sign(tw.z) || -1;
    const top = tw.muzzle.y - 1.45;
    for (const sd of [-0.75, 0.75]) {
      const px = -oz * sd;
      const pz = ox * sd;
      const bx = tw.x + ox * 1.55 + px;
      const bz = tw.z + oz * 1.55 + pz;
      this.extra([
        { x: tw.x + ox * 2.8 + px, y: 0, z: tw.z + oz * 2.8 + pz, t: 0, p: 0.1 }, { x: bx, y: 0, z: bz, t: 0.3, p: 0.25 },
        { x: bx, y: top, z: bz, t: 1.15, p: 0.3 }, { x: bx, y: top, z: bz, t: 1.4, p: 0.75 },
        { x: tw.x + ox * 3.7 + px * 1.6, y: 0, z: tw.z + oz * 3.7 + pz * 1.6, t: 2.05, p: 1.3 },
      ], tw.x, tw.z, false);
    }
    const g = tw.guard;
    if (g) {
      tmpBox.setFromObject(g);
      if (!tmpBox.isEmpty()) {
        tmpBox.getCenter(tmpC);
        const q0 = g.quaternion.clone();
        const local = tmpC.clone().sub(g.position).applyQuaternion(q0.clone().invert());
        this.tears.push({ i, t: 0, local, q0, ox, oz, cx: tmpC.x, cy: tmpC.y, cz: tmpC.z, landed: false });
      }
    }
    // Il tire encore pendant qu'ils grimpent ; empoigne, il se tait.
    this.later(1.15, () => {
      this.towerMan[i] = false;
      this.alarm('🗼 Un garde est arraché du mirador !', 2.8);
      sfx.sfxNope();
      if (glance) this.slow(1.1);
    });
    // Plan fixe depuis la rue, face au mirador : les grimpeurs de face, le garde tire par-dessus le
    // garde-corps vers nous, qui tombe dans la masse au premier plan.
    if (glance) {
      const eye = new THREE.Vector3(tw.x + ox * 19 + oz * 3, 12.5, tw.z + oz * 19 - ox * 3);
      this.look(tw.x + ox * 1.8, tw.z + oz * 1.8, 3.6, 30, eye, top - 0.4);
    }
  }

  /** Le garde arrache : il se debat, bascule, tombe dans la masse, puis disparait dessous. */
  private tearTick(dt: number): void {
    for (let k = this.tears.length - 1; k >= 0; k--) {
      const tr = this.tears[k]!;
      const g = this.ctx.towers[tr.i]!.guard!;
      tr.t += dt;
      const t = tr.t;
      let px = tr.cx;
      let py = tr.cy;
      let pz = tr.cz;
      let th = 0;
      let out = 0;
      if (t < 1.15) th = t > 0.85 ? Math.sin((t - 0.85) * 40) * 0.06 : 0;
      else if (t < 1.45) {
        const u = (t - 1.15) / 0.3;
        out = 0.9 * u;
        py += 0.25 * u;
        th = 0.85 * u;
      } else if (t < 2.1) {
        const u = (t - 1.45) / 0.65;
        out = 0.9 + 2.4 * u;
        py = (tr.cy + 0.25) * (1 - u * u) + 0.32 * u * u;
        th = 0.85 + 0.7 * u;
      } else {
        out = 3.3;
        py = 0.32 - Math.max(0, t - 2.9) * 0.5;
        th = 1.55;
        if (!tr.landed) {
          tr.landed = true;
          sfx.sfxSplat();
          this.ctx.particles.burst(tmpV.set(px + tr.ox * out, 0.4, pz + tr.oz * out), [0xb9a58a, 0x9a8a72], 14, { speed: 3, up: 2.5, size: 0.24, life: 0.9 });
        }
        if (t > 4.6) {
          g.visible = false;
          this.tears.splice(k, 1);
          continue;
        }
      }
      px += tr.ox * out;
      pz += tr.oz * out;
      tmpQ.setFromAxisAngle(tmpV.set(tr.oz, 0, -tr.ox), th).multiply(tr.q0);
      g.quaternion.copy(tmpQ);
      tmpV.copy(tr.local).applyQuaternion(tmpQ);
      g.position.set(px - tmpV.x, py - tmpV.y, pz - tmpV.z);
    }
  }

  /** Les figurants : position sur leurs cles, cap, buste qui cogne a l'arret ; puis vrai zombie ou enfoncement. */
  private extrasTick(dt: number): void {
    let n = 0;
    for (const e of this.extras) {
      if (!e.on) continue;
      e.t += dt;
      e.ph += dt * 9;
      const keys = e.keys;
      const last = keys[keys.length - 1]!;
      let x = last.x;
      let y = last.y;
      let z = last.z;
      let p = last.p;
      let ry = Math.atan2(e.fx - x, e.fz - z);
      let moving = false;
      if (e.t >= last.t) {
        if (e.sink < 0) {
          if (e.real && this.room() && this.spawnAt(last.x, last.z, Math.random() < 0.3 ? 'runner' : 'walker', ry)) {
            e.on = false;
            continue;
          }
          e.sink = 0;
        }
        e.sink += dt;
        if (e.sink > 0.7) {
          e.on = false;
          continue;
        }
        y -= e.sink * 2.4;
      } else {
        let k = 1;
        while (k < keys.length - 1 && keys[k]!.t <= e.t) k++;
        const a = keys[k - 1]!;
        const b = keys[k]!;
        const u = Math.max(0, Math.min(1, (e.t - a.t) / Math.max(1e-3, b.t - a.t)));
        x = a.x + (b.x - a.x) * u;
        y = a.y + (b.y - a.y) * u;
        z = a.z + (b.z - a.z) * u;
        p = a.p + (b.p - a.p) * u;
        const hx = b.x - a.x;
        const hz = b.z - a.z;
        moving = Math.hypot(hx, hz) > 0.05;
        if (moving) ry = Math.atan2(hx, hz);
        else ry = Math.atan2(e.fx - x, e.fz - z);
      }
      if (moving) y += Math.abs(Math.sin(e.ph)) * 0.07;
      else if (e.sink < 0 && y < 0.1) p += Math.abs(Math.sin(e.ph * 0.8)) * 0.28;
      tmpQ.setFromEuler(tmpE.set(p, ry, Math.sin(e.ph * 0.5) * 0.12));
      tmpM.compose(tmpV.set(x, y, z), tmpQ, tmpS.setScalar(1));
      this.extraMesh.setMatrixAt(n++, tmpM);
    }
    this.extraMesh.count = n;
    this.extraMesh.visible = n > 0;
    if (n > 0) this.extraMesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * Les batiments du camp et de la cour (assez hauts, hors de la dalle et du pavillon des urgences) et
   * les tentes : ce que la foule assiege une fois entree.
   */
  private buildSites(): void {
    const size = new THREE.Vector3();
    for (const o of this.ctx.props) {
      tmpBox.setFromObject(o);
      if (tmpBox.isEmpty()) continue;
      tmpBox.getSize(size);
      tmpBox.getCenter(tmpC);
      // Dans la cour, les potagers et les serres comptent aussi (ils sont bas).
      if (size.y < (tmpC.x < -21 ? 0.5 : 1.4) || Math.max(size.x, size.z) > 18) continue;
      const near = (p: P2, m: number) => p.x > tmpBox.min.x - m && p.x < tmpBox.max.x + m && p.z > tmpBox.min.z - m && p.z < tmpBox.max.z + m;
      if (near(PAD, 3) || near(ER_DOOR, 2.5) || near(BOARD, 2)) continue;
      const hx = size.x / 2;
      const hz = size.z / 2;
      const ax = Math.random() * Math.PI * 2;
      this.sites.push({
        o, tent: null, wall: false, x: tmpC.x, z: tmpC.z, hx, hz, h: size.y, hp: 0, max: 26 + hx * hz * 6, fall: 0, y0: o.position.y, q0: o.quaternion.clone(), s0: o.scale.clone(),
        ax: new THREE.Vector3(Math.cos(ax), 0, Math.sin(ax)), debris: 0,
      });
    }
    for (const t of this.tents) {
      this.sites.push({ o: null, tent: t, wall: false, x: t.x, z: t.z, hx: 1.25, hz: 1.25, h: 2, hp: 0, max: 12, fall: 0, y0: 0, q0: new THREE.Quaternion(), s0: new THREE.Vector3(1, 1, 1), ax: new THREE.Vector3(1, 0, 0), debris: 0 });
    }
    // La facade de l'hopital derriere la dalle (nord de la cour) : on la cogne, le feu y prend ; elle tient.
    for (const x of [-36.5, -32, -27.5]) {
      this.sites.push({ o: null, tent: null, wall: true, x, z: -10.75, hx: 2, hz: 0.25, h: 3, hp: 0, max: 30, fall: 0, y0: 0, q0: new THREE.Quaternion(), s0: new THREE.Vector3(1, 1, 1), ax: new THREE.Vector3(1, 0, 0), debris: 0 });
    }
    for (const st of this.sites) st.hp = st.max;
    this.crowd.sites = this.sites.map((st) => ({ x: st.x, z: st.z, hx: st.hx, hz: st.hz, on: true, zone: st.x < -21 ? 1 : 0, side: st.wall ? 1 : undefined }));
    // En se repandant dans la cour : ni dans un batiment, ni dans un vehicule, ni sous Faucon.
    this.crowd.avoid = [
      ...this.sites.filter((st) => !st.wall && st.x < -21).map((st) => ({ x: st.x, z: st.z, hx: st.hx, hz: st.hz })),
      ...this.solids.filter((c) => !c.off && c.x < -21 && c.x > -50).map((c) => ({ x: c.x, z: c.z, hx: c.r, hz: c.r })),
      { x: PAD.x, z: PAD.z, hx: 3.6, hz: 3.6 },
    ];
  }

  /** Les batiments assieges tremblent, des eclats en sautent ; a bout, ils s'effondrent (une tente s'affaisse). */
  private sitesTick(dt: number, time: number): void {
    const p = this.ctx.player.position;
    this.sites.forEach((st, i) => {
      const cs = this.crowd.sites[i]!;
      const o = st.o;
      if (cs.on) {
        if (st.tent && st.tent.fall > 0) {
          cs.on = false;
          return;
        }
        const m = this.crowd.mob[i] ?? 0;
        if (o) {
          const w = m ? Math.sin(time * 23 + i * 1.7) * 0.014 * Math.min(1, m / 6) : 0;
          o.quaternion.setFromAxisAngle(st.ax, w).multiply(st.q0);
        }
        if (!m) return;
        st.hp -= m * dt * SIEGE_DPS;
        if ((st.debris -= dt) <= 0) {
          st.debris = 0.35 + Math.random() * 0.6;
          const a = Math.random() * Math.PI * 2;
          tmpV.set(st.x + Math.cos(a) * cs.hx, 0.4 + Math.random() * Math.min(2, st.h * 0.5), st.z + Math.sin(a) * cs.hz);
          this.ctx.particles.burst(tmpV, [0x8a8578, 0x6a665c, 0xb9a58a, 0x5a5650], 5, { speed: 2.6, up: 3, size: 0.18, life: 0.8 });
          if (Math.hypot(st.x - p.x, st.z - p.z) < 14 && Math.random() < 0.4) sfx.sfxChop();
        }
        if (st.hp <= 0 && !st.wall) this.raze(i);
        else if (st.wall && st.hp <= 0 && st.fall === 0) {
          // La facade est defoncee : fracas, le feu y prend ; ils continuent de cogner.
          st.fall = 1;
          tmpV.set(st.x, 1.6, st.z);
          this.ctx.particles.burst(tmpV, [0x8a8578, 0x6a665c, 0x9a9488, 0xb9a58a], 26, { speed: 5, up: 4, size: 0.3, life: 1.2 });
          if (Math.hypot(st.x - p.x, st.z - p.z) < 26) sfx.sfxBoom();
          this.ignite(st.x + (Math.random() - 0.5) * 2, st.z - 0.2, 0.55);
        }
        return;
      }
      if (!o || st.fall <= 0 || st.fall >= 1) return;
      // L'effondrement (1,3 s) : il s'ecrase sur lui-meme, de travers, dans la poussiere.
      const was = st.fall;
      st.fall = Math.min(1, st.fall + dt / 1.3);
      const k = st.fall * st.fall;
      o.position.y = st.y0 - k * st.h * 0.1;
      o.scale.set(st.s0.x * (1 + 0.1 * k), st.s0.y * (1 - 0.66 * k), st.s0.z * (1 + 0.1 * k));
      o.quaternion.setFromAxisAngle(st.ax, k * 0.22).multiply(st.q0);
      if (was < 0.6 && st.fall >= 0.6) {
        tmpV.set(st.x, 0.6, st.z);
        this.ctx.particles.burst(tmpV, [0xb9a58a, 0x9a8a72, 0xd8cbb5, 0x6a665c], 36, { speed: 5.5, up: 3.5, size: 0.4, life: 1.5, gravity: 2 });
      }
    });
  }

  /** Le batiment `i` cede : poussiere, fracas, parfois le feu ; le premier, la camera va le voir. */
  private raze(i: number): void {
    const st = this.sites[i]!;
    const cs = this.crowd.sites[i]!;
    cs.on = false;
    const p = this.ctx.player.position;
    const d = Math.hypot(st.x - p.x, st.z - p.z);
    if (st.tent) {
      if (st.tent.fall <= 0) {
        st.tent.fall = 0.001;
        sfx.sfxChop();
        this.ctx.particles.burst(tmpV.set(st.x, 0.8, st.z), [0x6f7a4a, 0x8a8a5a, 0xb9a58a], 16, { speed: 3.5, up: 3, size: 0.3, life: 1.1 });
        if (st.tent.burn) this.ignite(st.x, st.z, 0.4);
      }
      return;
    }
    st.fall = 0.001;
    this.razed++;
    tmpV.set(st.x, Math.min(2.5, st.h * 0.5), st.z);
    this.ctx.particles.burst(tmpV, [0x8a8578, 0x6a665c, 0x9a9488, 0x5a5650], 30, { speed: 6, up: 5, size: 0.32, life: 1.3 });
    if (d < 30) sfx.sfxBoom();
    if (d < 20) this.ctx.shake(0.3);
    if (Math.random() < 0.6) this.ignite(st.x, st.z, 0.5);
    if (this.razed === 1) {
      this.alarm('🏚️ Ils défoncent les bâtiments !', 2.8);
      if (this.phase === 3) this.look(st.x, st.z, 2.2, 36);
    }
  }

  /** La horde ecrase le pick-up devant le poste de controle. */
  private crush(): void {
    const bus = this.ctx.bus;
    bus.setStage(0);
    const p = bus.root.position;
    this.ctx.particles.burst(tmpV.set(p.x, 1, p.z), [0x5a6a7a, 0x3a3a3a, 0xffb030], 30, { speed: 5, up: 5, size: 0.26, life: 1.1 });
    this.ignite(p.x, p.z, 0.5);
  }

  /** Les refugies vont se terrer le long de l'allee ; les autres courent en tous sens. */
  private scatter(): void {
    this.people.forEach((f, i) => {
      const r = f as Rescue;
      if (r.name) {
        f.to = [HIDE[i]!.at];
        f.speed = 2.8;
      } else {
        f.to = [{ x: -8 + Math.random() * 6, z: -2 + Math.random() * 4 }, { x: -14 + Math.random() * 4, z: 2 }];
        f.speed = 3.2;
      }
    });
  }

  /** La fuite : un refugie terre se leve et te suit quand tu passes pres de lui ; a la dalle, il monte a bord. */
  /** Faucon decolle : ceux qui sont a la dalle montent a bord ; le joueur reste. */
  private takeoff(): void {
    if (this.takeoffT >= 0) return;
    this.takeoffT = 0;
    this.ctx.objective('', '');
    this.say('Plus de place ! Cache-toi, on reviendra !', 5);
    for (const r of this.rescues) r.tag.classList.add('off');
    const near = (f: Figure) => Math.hypot(f.x - BOARD.x, f.z - BOARD.z) < 8;
    // Les six civils montent tous (ils couraient devant le joueur) : c'est lui qui reste.
    for (const r of this.rescues) this.board(r);
    // Les autres montent s'ils sont a la dalle ; trop loin, ils filent se cacher eux aussi.
    for (const f of [...this.people, ...this.soldiers]) {
      if (!f.on || f.dead >= 0 || (f as Rescue).name) continue;
      if (near(f)) this.board(f);
      else f.to = this.pathTo(f, ER_DOOR);
    }
    this.go(5);
  }

  private board(f: Figure): void {
    if (!f.on) return;
    f.on = false;
    if ((f as Rescue).name) this.saved++;
  }

  // ---------------------------------------------------------------- ce qui vit

  /** La cible la plus proche a moins de `r` m : un vrai zombie, ou une silhouette de la foule (tous tombent). */
  private pick(p: THREE.Vector3, r: number): { z: Zombie | null; i: number } | null {
    const z = this.ctx.horde.nearest(p, r);
    const c = this.crowd.nearest(p, z ? Math.min(r, z.root.position.distanceTo(p)) : r);
    if (c) return { z: null, i: c.i };
    return z ? { z, i: -1 } : null;
  }

  /** Un tir sur la cible : vrai si elle tombe. */
  private hitTarget(tg: { z: Zombie | null; i: number }, from: THREE.Vector3, dmg: number, own: boolean): boolean {
    if (tg.z) return this.ctx.shoot(tg.z, from, dmg, own);
    const to = this.crowd.aim(tg.i, tmpV2);
    this.ctx.fire(from, to, own);
    if (this.crowd.hit(tg.i, dmg)) {
      this.ctx.particles.burst(to, [0x93b46c, 0xb8b0a0, 0x6f8f4a], 20, { speed: 5, up: 4, size: 0.18, life: 1 });
      sfx.sfxSplat();
      return true;
    }
    this.ctx.particles.burst(to, [0x93b46c, 0xb8b0a0], 4, { speed: 3, up: 2, size: 0.11, life: 0.45 });
    return false;
  }

  /** Tout ce qui vit pendant le combat : tirs, soldats, refugies, foule, Faucon, fumees, palissade. */
  private live(dt: number, time: number): void {
    const { player } = this.ctx;
    // Le fusil lance : un arc de 0,5 s de la grille aux mains du joueur.
    if (this.tossT >= 0) {
      this.tossT += dt;
      const k = Math.min(1, this.tossT / 0.5);
      const s = this.soldiers[0]!;
      this.rifle.position.set(s.x + (player.position.x - s.x) * k, 1.4 + Math.sin(k * Math.PI) * 2.2, s.z + (player.position.z - s.z) * k);
      this.rifle.rotation.set(k * 9, k * 4, 0);
      if (k >= 1) {
        this.tossT = -1;
        this.arm();
      }
    }
    if (this.armed && !this.ctx.ko() && this.fadeT < 0 && !this.locked) {
      this.fireClock -= dt;
      if (this.reloadT > 0) {
        this.reloadT -= dt;
        if (this.reloadT <= 0) {
          this.ammo = LOAN.clip;
          sfx.sfxClang();
        }
      }
      const tg = this.pick(player.position, LOAN.range);
      player.aiming = !tg ? null : tg.z ? tg.z.root.position : this.crowd.aim(tg.i, this.aimV);
      if (tg && this.fireClock <= 0 && this.reloadT <= 0) {
        this.fireClock = LOAN.interval;
        const from = tmpV.set(Math.sin(player.heading), 0, Math.cos(player.heading)).multiplyScalar(0.9).add(player.position).setY(1.2);
        if (this.hitTarget(tg, from, LOAN.damage, true)) this.kills++;
        if (--this.ammo <= 0) {
          this.reloadT = LOAN.reload;
          sfx.sfxNope();
        }
      }
    } else player.aiming = null;
    // Soldats et miradors tirent tant qu'ils sont debout (de moins en moins nombreux).
    if (this.phase <= 3) {
      this.soldiers.forEach((s, i) => {
        if (s.dead >= 0 || s.to.length) return;
        this.soldierClock[i]! -= dt;
        if (this.soldierClock[i]! > 0) return;
        const tg = this.pick(tmpV.set(s.x, 0, s.z), 15);
        this.soldierClock[i] = tg ? SOLDIER_EVERY + Math.random() * 0.8 : 0.4;
        if (!tg) return;
        const at = tg.z ? tg.z.root.position : this.crowd.aim(tg.i, tmpAim);
        s.ry = Math.atan2(at.x - s.x, at.z - s.z);
        this.hitTarget(tg, tmpV.set(s.x + Math.sin(s.ry) * 0.7, 1.15, s.z + Math.cos(s.ry) * 0.7), 1, false);
      });
      this.ctx.towers.forEach((tw, i) => {
        if (this.towerFall[i]! > 0 || !this.towerMan[i]) return;
        this.towerClock[i]! -= dt;
        if (this.towerClock[i]! > 0) return;
        const tg = this.pick(tmpV.set(tw.x, 0, tw.z), 17);
        this.towerClock[i] = tg ? TOWER_EVERY * (this.power ? 1 : 1.4) : 0.4;
        if (tg) this.hitTarget(tg, tw.muzzle, 1, false);
      });
    }
    // Les miradors qui tombent (1,2 s), dans la poussiere.
    this.ctx.towers.forEach((tw, i) => {
      const f = this.towerFall[i]!;
      if (f <= 0 || f >= 1) return;
      const nf = Math.min(1, f + dt / 1.2);
      this.towerFall[i] = nf;
      tw.group.quaternion.setFromAxisAngle(this.fallAxis[i]!, nf * nf * 1.45).multiply(this.towerQ[i]!);
      // Son garde tombe avec lui (s'il y est encore).
      if (tw.guard && this.towerMan[i]) tw.guard.quaternion.copy(tw.group.quaternion);
      if (nf >= 1) {
        this.ctx.particles.burst(tmpV.set(tw.x * 0.75, 0.6, tw.z * 0.75), [0xb9a58a, 0x9a8a72, 0xd8cbb5], 50, { speed: 6, up: 4, size: 0.34, life: 1.3 });
        this.ctx.shake(0.6);
        sfx.sfxBoom();
        this.ignite(tw.x * 0.8, tw.z * 0.8, 0.45);
      }
    });
    this.beacons.forEach((b, i) => {
      b.visible = this.night > 0.2 && this.towerFall[i]! <= 0;
      b.material.opacity = (0.5 + 0.5 * Math.sin(time * 5 + b.position.x)) * this.night;
    });
    this.tentsTick(dt);
    this.sitesTick(dt, time);
    this.tearTick(dt);
    this.extrasTick(dt);
    this.wallTick(dt, time);
    this.walkFigures(dt, time);
    const convert = (x: number, z: number, ry: number): boolean => {
      if (this.convertBudget < 1 || !this.room()) return false;
      if (!this.spawnAt(x, z, Math.random() < 0.25 ? 'runner' : 'walker', ry)) return false;
      this.convertBudget -= 1;
      return true;
    };
    this.crowd.update(dt, player.position, this.ctx.camera, this.night, this.phase >= 3 && this.phase <= 6 ? convert : undefined);
    this.heli(dt, time);
    this.puffs(time);
    this.pal.update(dt, this.gateShut && this.night > 0.5, time);
  }

  /** Les tentes qui s'affaissent (0,7 s). */
  private tentsTick(dt: number): void {
    const im = this.tentMesh;
    if (!im) return;
    let dirty = false;
    this.tents.forEach((t, i) => {
      if (t.fall <= 0 || t.fall >= 1) return;
      t.fall = Math.min(1, t.fall + dt / 0.7);
      this.placeTent(im, i, t);
      dirty = true;
    });
    if (dirty) im.instanceMatrix.needsUpdate = true;
  }

  /**
   * Le mur nord sous la poussee : il penche vers l'interieur a mesure qu'il s'abime, tremble sous les
   * coups ; des eclats en sautent ; chaque cran de degats (intact, abime, tres abime, a terre) eclate.
   * La foule pousse d'autant plus fort que le mur souffre.
   */
  private wallTick(dt: number, time: number): void {
    const strain = this.northStrain();
    for (const l of NORTH_LANES) this.crowd.strain[l] = Math.min(1, 0.25 + strain * 1.2);
    let hot: Section | null = null;
    let hotK = 0;
    for (const n of this.north) {
      const s = n.s;
      const st = stateOf(s);
      if (st !== n.st) {
        if (st < n.st && st > 0) {
          tmpV.set(s.x, 1.2, s.z);
          this.ctx.particles.burst(tmpV, [0x8a8578, 0x6a665c, 0x9aa0a6], 14, { speed: 4, up: 4, size: 0.26, life: 1 });
          sfx.sfxChop();
          this.ctx.shake(0.2);
        }
        n.st = st;
      }
      if (st === 0) {
        s.root.quaternion.copy(n.q);
        continue;
      }
      const k = 1 - s.hp / s.max;
      if (k > hotK) { hotK = k; hot = s; }
      const pushed = this.phase >= 0 && this.phase <= 3;
      const lean = k * 0.16 + (pushed ? Math.sin(time * 8 + s.x * 1.7) * (0.012 + 0.03 * k) : 0);
      tmpV.set(s.nz, 0, -s.nx);
      s.root.quaternion.setFromAxisAngle(tmpV, lean).multiply(n.q);
    }
    // Des eclats sautent la ou le mur souffre le plus ; il craque.
    if (hot && this.phase <= 3 && (this.crackClock -= dt) <= 0) {
      this.crackClock = 0.35 + Math.random() * 0.5 - hotK * 0.2;
      tmpV.set(hot.x + (Math.random() - 0.5) * 2.4, 0.8 + Math.random() * 1.2, hot.z + 0.2);
      this.ctx.particles.burst(tmpV, [0x8a8578, 0x6a665c, 0x9aa0a6], 4, { speed: 2.6, up: 3, size: 0.16, life: 0.7 });
      if (Math.random() < 0.5) sfx.sfxChop();
    }
  }

  /** Marche des silhouettes ; les soldats tombent, les refugies suivent le joueur ou se terrent. */
  private walkFigures(dt: number, time: number): void {
    const p = this.ctx.player.position;
    const step = (f: Figure): boolean => {
      f.phase += dt;
      const t = f.to[0];
      if (!t) return false;
      const dx = t.x - f.x;
      const dz = t.z - f.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) {
        f.to.shift();
        if (!f.to.length && t === ER_DOOR) f.on = false;
        return false;
      }
      const s = Math.min(d, f.speed * dt);
      f.x += (dx / d) * s;
      f.z += (dz / d) * s;
      f.ry = Math.atan2(dx, dz);
      return true;
    };
    // Les refugies qui suivent : en file derriere le joueur, a sa vitesse.
    for (const r of this.rescues) {
      if (!r.follow || !r.on) continue;
      const back = 1.4 + r.slot * 1.1;
      const hx = Math.sin(this.ctx.player.heading);
      const hz = Math.cos(this.ctx.player.heading);
      const tx = p.x - hx * back + (r.slot % 2 ? 0.6 : -0.6);
      const tz = p.z - hz * back;
      const dx = tx - r.x;
      const dz = tz - r.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.3) {
        const s = Math.min(d, Math.max(3, d * 2.5) * dt);
        r.x += (dx / d) * s;
        r.z += (dz / d) * s;
        r.ry = Math.atan2(dx, dz);
      }
      r.phase += dt * (d > 0.3 ? 1.6 : 0.4);
    }
    const draw = (meshes: [THREE.InstancedMesh, THREE.InstancedMesh], list: Figure[], extra?: THREE.InstancedMesh) => {
      list.forEach((f, i) => {
        const moving = (f as Rescue).follow ? Math.hypot(f.x - p.x, f.z - p.z) > 1.8 : step(f);
        // Monte a bord : elle retrecit jusqu'a l'echelle 0 (matrice vide, plus rien a dessiner).
        f.k = f.on ? 1 : Math.max(0, f.k - dt * 3);
        let y = moving ? Math.abs(Math.sin(f.phase * 9)) * 0.07 : 0;
        let rz = moving ? Math.sin(f.phase * 9) * 0.06 : Math.sin(time * 1.3 + i) * 0.025;
        if (f.fly) {
          // Emporte : il se debat, puis vole par-dessus le mur et retombe dans la masse.
          const fl = f.fly;
          fl.t += dt;
          if (fl.t < 0) rz = Math.sin(time * 34) * 0.14;
          else {
            const k = Math.min(1, fl.t / fl.dur);
            f.x = fl.x0 + (fl.x1 - fl.x0) * k;
            f.z = fl.z0 + (fl.z1 - fl.z0) * k;
            y = fl.y0 * (1 - k) + Math.sin(k * Math.PI) * fl.h;
            rz = k * 1.45;
            if (k >= 1) {
              f.fly = undefined;
              f.dead = 0.5;
              sfx.sfxSplat();
              this.ctx.particles.burst(tmpV.set(f.x, 0.4, f.z), [0xb9a58a, 0x9a8a72], 10, { speed: 2.5, up: 2.2, size: 0.22, life: 0.8 });
            }
          }
        } else if (f.dead >= 0) {
          // Tombe sur le cote, puis la horde le recouvre (il s'efface sous la masse).
          f.dead += dt;
          rz = Math.min(1.45, f.dead * 3);
          y = -Math.max(0, f.dead - 3) * 0.3;
          if (f.dead > 6) f.k = Math.max(0, f.k - dt);
          if (f.dead > 6) f.on = false;
        } else if (f.crouch || (!moving && this.phase >= 2 && this.phase <= 3 && (f as Rescue).name)) {
          // Terre : accroupi, qui tremble.
          y = -0.32;
          rz = Math.sin(time * 9 + i) * 0.04;
        }
        pose(meshes, i, f.x, y, f.z, f.ry, rz, f.k);
        if (extra) {
          meshes[0].getMatrixAt(i, tmpM);
          extra.setMatrixAt(i, tmpM);
        }
      });
      for (const m of meshes) {
        m.instanceMatrix.needsUpdate = true;
        m.computeBoundingSphere();
      }
      if (extra) {
        extra.instanceMatrix.needsUpdate = true;
        extra.computeBoundingSphere();
      }
    };
    draw(this.soldierMesh, this.soldiers, this.gearMesh);
    draw(this.peopleMesh, this.people);
    // Etiquettes des refugies a ramasser (pendant la fuite).
    const cam = this.ctx.camera;
    for (const r of this.rescues) {
      if (r.tag.classList.contains('off')) continue;
      if (!r.on || r.follow) {
        r.tag.classList.add('off');
        continue;
      }
      tmpV.set(r.x, 2.2, r.z).project(cam);
      const off = tmpV.z > 1 || Math.abs(tmpV.x) > 1.1 || Math.abs(tmpV.y) > 1.1;
      r.tag.style.visibility = off ? 'hidden' : 'visible';
      if (!off) r.tag.style.transform = `translate(${((tmpV.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-tmpV.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** Faucon : il tourne au-dessus du camp, se pose sur sa dalle quand tout cede, decolle sans toi. */
  private heli(dt: number, time: number): void {
    const ch = this.ctx.chopper;
    if (this.heliGone) {
      if (ch.root.visible) ch.hide();
      return;
    }
    if (!this.landing) {
      const a = time * 0.32;
      // Au-dessus du camp, sans jamais deborder sur les immeubles de la Rue Haute (nord).
      const x = -4 + Math.cos(a) * 16;
      const z = 3 + Math.sin(a) * 8;
      ch.pose(x, ALT, z, a + Math.PI, time, 0.12, -0.25);
      this.heliX = x;
      this.heliZ = z;
    } else if (this.takeoffT < 0) {
      // Il vient au-dessus de la dalle, attend, puis descend pendant qu'on la tient.
      this.heliX = damp(this.heliX, PAD.x, 1.2, dt);
      this.heliZ = damp(this.heliZ, PAD.z, 1.2, dt);
      const y = this.padT < 0 ? 9 : 0.15 + 8.85 * Math.max(0, 1 - this.padT / (PAD_HOLD - 1));
      this.heliY = damp(this.heliY || ALT, y, 1.6, dt);
      ch.pose(this.heliX, this.heliY, this.heliZ, Math.PI / 2, time, 0.04, 0);
    } else {
      const k = this.takeoffT;
      this.heliY = 0.15 + Math.min(1, k / 2.5) * 16 + Math.max(0, k - 2) * 1.2;
      // Sur sa route, de plus en plus vite (2,7 m/s^2 environ) : il file droit dans l'axe du plan fixe.
      const go = Math.max(0, k - 1.2);
      const run = go * go * 2.72;
      this.heliX = PAD.x + TAKEOFF_DIR.x * run;
      this.heliZ = PAD.z + TAKEOFF_DIR.y * run;
      ch.pose(this.heliX, this.heliY, this.heliZ, Math.atan2(TAKEOFF_DIR.x, TAKEOFF_DIR.y), time, 0.06 + Math.min(0.2, go * 0.05), 0);
    }
    const d = Math.hypot(this.heliX - this.ctx.player.position.x, this.heliZ - this.ctx.player.position.z);
    if ((this.rotorClock -= dt) <= 0) {
      this.rotorClock = 0.12;
      sfx.sfxRotor(Math.max(0.03, 0.3 - d * 0.008));
    }
  }

  /** Les panaches de fumee et leurs feux (tours en feu au nord, foyers de la chute). */
  private puffs(time: number): void {
    const cq = this.ctx.camera.quaternion;
    let n = 0;
    let nf = 0;
    for (const p of this.plumes) {
      if (!p.on) continue;
      const big = p.size;
      for (let i = 0; i < PUFFS; i++) {
        const k = (time * 0.07 * (big >= 1 ? 1 : 2.2) + i / PUFFS) % 1;
        tmpV.set(p.x + Math.sin(k * 5 + i) * 2 * big + k * 6 * big, p.h + k * 22 * big, p.z - k * 3 * big);
        tmpM.compose(tmpV, cq, tmpS.setScalar((3 + k * 9) * big));
        this.smoke.setMatrixAt(n++, tmpM);
      }
      tmpV.set(p.x, p.h + 0.5 * big, p.z);
      tmpM.compose(tmpV, cq, tmpS.setScalar((5 + Math.sin(time * 9 + p.x) * 0.6) * big));
      this.fires.setMatrixAt(nf++, tmpM);
    }
    this.smoke.count = n;
    this.fires.count = nf;
    this.smoke.instanceMatrix.needsUpdate = true;
    this.fires.instanceMatrix.needsUpdate = true;
    (this.fires.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.55 * this.night;
  }

  /** Compteurs, barre du mur, chargeur, voile rouge et coeur qui bat quand on est blesse. */
  private hudTick(dt: number): void {
    const sh = this.shown;
    if (this.kills !== sh.kills) {
      sh.kills = this.kills;
      this.ui.kills.querySelector('b')!.textContent = String(this.kills);
    }
    const men = this.men;
    if (men !== sh.men) {
      sh.men = men;
      this.ui.men.querySelector('b')!.textContent = String(men);
    }
    const wall = Math.round((1 - this.northStrain()) * 100);
    if (wall !== sh.wall) {
      sh.wall = wall;
      (this.ui.wall.querySelector('u') as HTMLElement).style.width = `${wall}%`;
      this.ui.wall.classList.toggle('low', wall < 40);
    }
    const ammo = this.reloadT > 0 ? 'Recharge…' : '▮'.repeat(Math.max(0, this.ammo));
    if (ammo !== sh.ammo) {
      sh.ammo = ammo;
      this.ui.ammo.querySelector('b')!.textContent = ammo;
      this.ui.ammo.classList.toggle('reload', this.reloadT > 0);
    }
    const pl = this.ctx.player;
    const k = this.ctx.ko() ? 1 : Math.max(0, Math.min(1, (0.62 - pl.hp / pl.maxHp) / 0.5));
    const hurt = Math.round(k * 20) / 20;
    if (hurt !== sh.hurt) {
      sh.hurt = hurt;
      this.ui.hurt.style.opacity = String(hurt);
    }
    if (k > 0.3 && this.fadeT < 0 && (this.heartClock -= dt) <= 0) {
      this.heartClock = k > 0.7 ? 0.55 : 0.85;
      sfx.sfxHeart();
      this.ui.hurt.classList.remove('beat');
      void this.ui.hurt.offsetWidth;
      this.ui.hurt.classList.add('beat');
    }
  }

  // ---------------------------------------------------------------- fin

  private startFade(): void {
    if (this.fadeT >= 0) return;
    this.fadeT = 0;
    this.go(6);
    this.safe = true;
    this.ui.fade.querySelector('p')!.textContent = 'Caché aux urgences, tu entends le Refuge tomber…';
    this.ui.fade.classList.add('show');
    this.ui.skip.classList.add('off');
    this.ctx.objective('', '');
    this.ctx.horde.endNight();
  }

  /** Le noir : on range le decor pendant qu'il couvre l'ecran, puis le matin se leve. */
  private fade(dt: number): void {
    this.fadeT += dt;
    this.safe = true;
    this.locked = true;
    if (this.fadeT > 1.2) this.cleanup();
    if (this.fadeT > 3.6 && this.phase !== 7) {
      this.ui.fade.classList.remove('show');
      for (const k of ['kills', 'men', 'wall', 'ammo'] as const) this.ui[k].classList.add('off');
      this.ui.hurt.style.opacity = '0';
      this.go(7);
    }
    if (this.fadeT > 4.6) this.fadeT = -1;
  }

  /** Tout le decor s'en va : la ville revient a son etat de depart (ruines, palissade, pick-up au garage). */
  private cleanup(): void {
    if (this.events.has('clean')) return;
    this.events.add('clean');
    const { horde, player, bus } = this.ctx;
    horde.endNight();
    horde.hideWalkers();
    for (const z of horde.standing(live)) horde.vanish(z);
    horde.maxAlive = Infinity;
    this.crowd.dispose();
    this.pal.dispose();
    this.ctx.scene.remove(this.stage);
    this.stage.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    this.ctx.towers.forEach((tw, i) => tw.group.quaternion.copy(this.towerQ[i]!));
    this.ctx.chopper.hide();
    this.ctx.floodlights(null);
    bus.park();
    bus.setStage(0);
    player.aiming = null;
    player.root.visible = true;
    this.armed = false;
    for (const r of this.rescues) r.tag.remove();
    this.ctx.restore();
  }

  /** Retire l'interface (apres le bilan). */
  dispose(): void {
    this.hud.remove();
    document.body.classList.remove('battle');
  }
}
