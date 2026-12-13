// La Chute du Refuge : la bataille d'arrivee du chapitre 2 (design/chapitre-2-ville.md, section 7).
// Un prologue ajoute devant la partie : main.ts coupe la sauvegarde pendant tout le combat et le
// Refuge intact n'est qu'un decor (les vrais batiments montres a la place de leurs ruines, une
// palissade a part, des tentes, des soldats et des refugies par instances). A la fin, tout ce decor
// s'en va et la ville est exactement dans son etat de depart : les ruines que le joueur reconstruit.
// Huit phases sur une horloge (P0 arrivee en pick-up ... P7 le lendemain) ; chaque phase jouable a
// sa limite de temps, la bataille se termine donc toujours.

import * as THREE from 'three';
import * as sfx from './audio';
import { mergeColored } from './bake';
import { CITY_CREW } from './content/city';
import { Crowd, type CrowdLane } from './crowd';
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
import { damp, glow, glowTexture, group } from './kit';
import { CAMP } from './layout';
import { Palisade, type Section } from './palisade';
import type { Circle, Segment } from './physics';
import type { Player } from './player';
import type { Horde, Zombie } from './zombies';

/** Une tour de guet du Refuge (nord, puis les coins NE, NO, SO) : le decor du mirador et sa bouche. */
export interface BattleTower { x: number; z: number; muzzle: THREE.Vector3; group: THREE.Object3D }

export interface BattleCtx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  player: Player;
  horde: Horde;
  bus: Pickup;
  chopper: Chopper;
  particles: Particles;
  /** Nord, NE (celui qui tombe), NO, SO. */
  towers: BattleTower[];
  /** Murs de la ville (la palissade du camp y est eteinte) et solides (emprises comprises). */
  walls: Segment[];
  solids: Circle[];
  /** Ce que les tentes et les camions laissent libre (potagers, serres). */
  keepClear: Circle[];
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
  guide: P2 | null;
}

// ---------------------------------------------------------------- reperes du plan

/** Le pick-up arrive de l'ouest par la voie degagee et s'arrete devant le poste de controle. */
const DRIVE: P2[] = [{ x: -52, z: 18.9 }, { x: -24, z: 18.9 }, { x: 1.6, z: 18.9 }];
const PC_DOOR: P2 = { x: 14.6, z: -5.6 };
const NORTH_POST: P2 = { x: 4.4, z: -7.4 };
const PAD: P2 = { x: CP.helipad.x, z: CP.helipad.z };
/** La porte du pavillon des urgences (au fond de la cour de l'hopital). */
const ER_DOOR: P2 = { x: -42.2, z: -4.4 };
/** Le passage entre le camp et la cour de l'hopital (porte est de la cour, ouverte). */
const PASSAGE: P2[] = [{ x: -18.6, z: 0.4 }, { x: -24.5, z: 0 }];
const GENERATOR: P2 = { x: CP.generator.x, z: CP.generator.z };

/** Postes des soldats (nids de sacs de sable, murs). */
const POSTS: P2[] = [{ x: -3.4, z: 9.3 }, { x: 3.4, z: 9.3 }, { x: -4.2, z: -9.2 }, { x: 7.8, z: -9.1 }, { x: 17.4, z: -3.4 }, { x: 17.2, z: 6.2 }];
/** Les six refugies a sauver : leur cachette pendant la chute (noms de l'equipe du Refuge). */
const HIDE: { job: keyof typeof CITY_CREW_LOOK; at: P2 }[] = [
  { job: 'farmer', at: { x: -6.4, z: 6.4 } },
  { job: 'lumber', at: { x: 10.4, z: 6.6 } },
  { job: 'scav', at: { x: 12.6, z: -2.2 } },
  { job: 'fisher', at: { x: -2.6, z: -6.6 } },
  { job: 'porter', at: { x: -14.2, z: 1.2 } },
  { job: 'cashier', at: { x: 5.6, z: 1.6 } },
];
/** La file d'attente devant la tente de quarantaine (P1). */
const QUEUE_Z = -5.9;
/** Bouches de la horde : rampe de l'echangeur, sortie du metro, plaques d'egout devant le mur sud. */
const RAMP: P2 = { x: 26, z: -10.2 };
/** Sortie du metro : la rue entre les deux blocs de la Rue Haute (x -4..4), face au poste nord. */
const METRO: P2 = { x: 0, z: -23 };
const SEWERS: P2[] = [{ x: -12.6, z: 16.8 }, { x: 9.6, z: 17 }];
/** Juste derriere les breches du mur nord et de la porte sud (l'evacuation). */
const BREACHES: P2[] = [{ x: -3, z: -13 }, { x: 3, z: -13 }, { x: 0, z: 13.5 }];
// Le depart de Faucon : sa route (de la dalle vers le nord-est), l'oeil derriere lui au-dessus du
// portail de l'hopital, et le point vise loin devant, vers les tours en feu.
const TAKEOFF_DIR = new THREE.Vector2(1.6, -2.2).normalize();
const TAKEOFF_EYE = new THREE.Vector3(PAD.x - TAKEOFF_DIR.x * 22, 21, PAD.z - TAKEOFF_DIR.y * 22);
const TAKEOFF_AIM = { x: PAD.x + TAKEOFF_DIR.x * 90, y: 14, z: PAD.z + TAKEOFF_DIR.y * 90 };
/** Fumees au nord (tours en feu) : la seule vue sur les toits de la ville, au depart de Faucon. */
const PLUMES: P2[] = [{ x: -30, z: -46 }, { x: -8, z: -54 }, { x: 14, z: -48 }, { x: 34, z: -40 }, { x: 48, z: -22 }];
const PUFFS = 7;
/** Altitude de Faucon quand il tourne au-dessus du camp (sous la camera du jeu, qui est a ~24 m). */
const ALT = 12;

/** Les files de la foule : voie express (des deux cotes), Rue Haute depuis le metro, rampe de l'echangeur. */
const LANES: CrowdLane[] = [
  { pts: [{ x: 54, z: 19.6 }, { x: 8, z: 18.6 }, { x: 0.5, z: 12.4 }, { x: 0, z: 5 }, { x: -3, z: -1 }], width: 7, hold: 2 },
  { pts: [{ x: -54, z: 19.2 }, { x: -8, z: 18.4 }, { x: -0.5, z: 12.4 }, { x: 0, z: 5 }, { x: 3, z: -1 }], width: 7, hold: 2 },
  { pts: [{ x: -5.8, z: -40 }, { x: -1, z: -32 }, { x: 0, z: -22 }, { x: -1.5, z: -12.4 }, { x: -1, z: -5 }, { x: 2, z: 1 }], width: 6, hold: 2 },
  { pts: [{ x: 44, z: -16 }, { x: 27, z: -11 }, { x: 20.6, z: -5 }, { x: 13, z: -2 }, { x: 4, z: 0 }], width: 6, hold: 2 },
];

// Durees des phases (s) : P0 arrivee, P1 accueil (au plus), P2 alerte, P3 vague 1, P4 maree,
// P5 evacuation (au plus), P6 cachette (au plus), P7 le lendemain.
const DUR = [14, 26, 10, 50, 40, 55, 20, 6];
/** Le fusil prete : degats x2, cadence x2 (fusil niveau 1), portee 13 m. */
const LOAN = { damage: 2, interval: 0.16, range: 13 };
/** Les zombies de la bataille : la moitie d'une nuit 1 de la ville (2 coups de soldat, 1 du fusil prete). */
const BATTLE_HP = 2;
/** Pendant le combat, la camera regarde un peu au-dela du mur nord (m) et recule un peu (m). */
const LOOK_AHEAD = 4;
const LOOK_BACK = 5;
/** Silhouettes de la premiere foule (vague 1, metro et rampe) ; la maree envoie toutes les autres. */
const CROWD_WAVE1 = 70;
/** Le mur prend 2,5 fois plus (le coup de base de la horde, 1,4, en plus 1,5 fois). */
const WALL_EXTRA = 1.4 * 1.5;

interface Figure { x: number; z: number; ry: number; to: P2[]; speed: number; phase: number; on: boolean; k: number }
interface Rescue extends Figure { name: string; hold: number; saved: boolean; tag: HTMLElement; bar: HTMLElement }

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();

function el(cls: string, html = '', tag = 'div'): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  e.innerHTML = html;
  return e;
}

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
  /** Le joueur ne bouge pas (arrivee en pick-up, fondu, matin). */
  locked = true;
  /** Le matin est passe (ou la bataille a ete abandonnee) : main.ts montre le bilan. */
  done = false;
  private fireClock = 0;
  private night = 0;
  private dusk = 0.8;
  private readonly cam = { x: 0, y: 0.8, z: 0, dist: 62, yaw: -0.55 };
  private eye: THREE.Vector3 | null = null;
  private guide: P2 | null = null;

  readonly stage = new THREE.Group();
  readonly pal: Palisade;
  /** Murs du joueur (ville + palissade du decor) et des zombies (+ portes fermees). */
  readonly walls: Segment[];
  readonly zombieWalls: Segment[];
  readonly solids: Circle[];
  private readonly crowd: Crowd;
  private readonly soldiers: Figure[] = [];
  private readonly people: Figure[] = [];
  private readonly rescues: Rescue[] = [];
  private readonly soldierMesh: [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly gearMesh: THREE.InstancedMesh;
  private readonly peopleMesh: [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly smoke: THREE.InstancedMesh;
  private readonly fires: THREE.InstancedMesh;
  private readonly beacons: THREE.Sprite[] = [];
  private readonly plumes: { x: number; z: number; h: number; on: boolean }[];
  private readonly soldierClock: number[] = [];
  private readonly towerClock: number[] = [];
  private towerDown = 0;
  private readonly towerQ: THREE.Quaternion;
  /** Le mirador NE tombe vers le centre du camp (axe horizontal de sa chute). */
  private readonly fallAxis = new THREE.Vector3();
  private spawnClock = 0;
  private sirenClock = 0;
  private rotorClock = 0;
  private wallSfx = 0;
  private readonly roadZ: Zombie[] = [];
  private heliY = 0;
  private heliX = PAD.x;
  private heliZ = PAD.z;
  private heliGone = false;
  private takeoffT = -1;
  private fadeT = -1;
  private readonly casters: THREE.Object3D[];
  private casting = true;
  private readonly hud: HTMLElement;
  private readonly ui: { card: HTMLElement; alert: HTMLElement; kills: HTMLElement; skip: HTMLElement; radio: HTMLElement; fade: HTMLElement; tags: HTMLElement };
  private alertT = 0;
  /** Le compteur d'abattus affiche (on n'ecrit dans la page que s'il change). */
  private shownKills = 0;
  private readonly killsN: HTMLElement;
  private radioT = 0;
  private readonly events = new Set<string>();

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
      this.pal.setLevel(2);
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

    this.decor();
    this.crowd = new Crowd(this.stage, LANES, ctx.weak ? 200 : 240);

    // Soldats (tenue olive, casque, fusil) et refugies : silhouettes par instances, sans ombre.
    this.soldierMesh = figureMeshes(this.stage, POSTS.length);
    const gear = mergeColored(group(
      lpBall(0.32, 0x4f5a3a, 7, 3, 0, 1.6, -0.02, 1.45), lpBox(0.09, 0.12, 0.86, 0x2e302c, 0.16, 1.02, 0.36), lpBox(0.36, 0.42, 0.06, 0x3f4a30, 0, 1.08, 0.27),
    ), 0.02).children[0] as THREE.Mesh;
    this.gearMesh = new THREE.InstancedMesh(gear.geometry, gear.material as THREE.Material, POSTS.length);
    this.gearMesh.castShadow = false;
    this.stage.add(this.gearMesh);
    POSTS.forEach((p, i) => {
      this.soldiers.push({ x: p.x, z: p.z, ry: this.facing(p), to: [], speed: 1.7, phase: i, on: true, k: 1 });
      this.soldierMesh[1].setColorAt(i, new THREE.Color(0x5b6b3e));
      this.soldierClock.push(0.5 + i * 0.13);
    });
    const people = 10;
    this.peopleMesh = figureMeshes(this.stage, people);
    const civil = [0x8a5a4a, 0x5a7a8f, 0x7a8a5a, 0xa58a5a];
    for (let i = 0; i < people; i++) {
      const x = -13.6 + i * 0.82;
      const f: Figure = { x, z: QUEUE_Z + (i % 2) * 0.18, ry: -Math.PI / 2, to: [], speed: 1.2, phase: i * 0.7, on: true, k: 1 };
      const named = i < HIDE.length ? HIDE[i]! : null;
      this.peopleMesh[1].setColorAt(i, new THREE.Color(named ? CITY_CREW_LOOK[named.job].shirt : civil[i % civil.length]!));
      if (named) {
        const name = CITY_CREW[named.job]?.name ?? '';
        const tag = el('bt-tag off', `<b>${name}</b><i><u></u></i>`);
        const r: Rescue = { ...f, name, hold: 0, saved: false, tag, bar: tag.querySelector('u')! };
        this.rescues.push(r);
        this.people.push(r);
      } else this.people.push(f);
    }
    for (const m of [...this.soldierMesh, ...this.peopleMesh]) {
      m.count = m === this.soldierMesh[0] || m === this.soldierMesh[1] ? POSTS.length : people;
      m.visible = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }

    // Fumees et feux : des quads tournes vers la camera (deux appels de dessin pour tout).
    const tex = glowTexture();
    this.plumes = PLUMES.map((p) => ({ x: p.x, z: p.z, h: 26, on: true }));
    this.plumes.push({ x: GENERATOR.x, z: GENERATOR.z, h: 1.2, on: false });
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0x4a3e38, transparent: true, opacity: 0.7, depthWrite: false, fog: false }), this.plumes.length * PUFFS);
    this.fires = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: 0xff7a2a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), this.plumes.length);
    for (const m of [this.smoke, this.fires]) {
      m.castShadow = false;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.stage.add(m);
    }
    // Les balises des miradors (feux de signalisation), qui restent quand le courant tombe.
    for (const tw of ctx.towers) {
      const s = glow(0xff6a3a, 1.3);
      s.position.copy(tw.muzzle).setY(tw.muzzle.y + 1.2);
      this.beacons.push(s);
      this.stage.add(s);
      this.towerClock.push(0.3);
    }
    const ne = ctx.towers[1]!;
    this.towerQ = ne.group.quaternion.clone();
    // Vers l'interieur : la tour s'abat sur le camp, sous les yeux du joueur.
    const fl = Math.hypot(ne.x, ne.z) || 1;
    this.fallAxis.set(-ne.z / fl, 0, ne.x / fl);

    // Le decor monte hors de la scene : s'il echoue, rien n'y reste.
    scene.add(this.stage);

    // La horde de la bataille : peu de points de vie, 36 debout au plus (28 sur un appareil modeste).
    horde.hideWalkers();
    horde.endNight();
    horde.active = false;
    horde.hpPerZombie = BATTLE_HP;
    horde.maxAlive = ctx.weak ? 28 : 36;

    // Le pick-up : intact, phares allumes, il arrive de l'ouest.
    ctx.bus.setStage(3);
    ctx.bus.drivePath(DRIVE, 12);
    for (let i = 0; i < 6; i++) {
      const z = horde.spawnAt(-36 + i * 5.6, 18.2 + (i % 3) * 0.6, 'walker', true);
      if (z) this.roadZ.push(z);
    }
    ctx.player.root.visible = false;
    ctx.player.setTool('none');
    ctx.objective('', '');

    // L'interface de la bataille (une couche a part, au-dessus du jeu).
    this.hud = el('bt-layer');
    this.ui = {
      tags: el('bt-tags'),
      card: el('bt-card', '<span>Chapitre 2</span><b>La Ville</b>'),
      alert: el('bt-alert'),
      kills: el('bt-kills off', '🧟 <b>0</b>'),
      skip: el('bt-skip off', 'Passer ⏭', 'button'),
      radio: el('bt-radio', '<i>📻</i><p></p>'),
      fade: el('bt-fade', '<p></p>'),
    };
    this.killsN = this.ui.kills.querySelector('b')!;
    for (const r of this.rescues) this.ui.tags.appendChild(r.tag);
    this.hud.append(this.ui.tags, this.ui.card, this.ui.alert, this.ui.kills, this.ui.skip, this.ui.radio, this.ui.fade);
    document.body.appendChild(this.hud);
    document.body.classList.add('battle');
    this.ui.skip.addEventListener('click', () => this.skip());
    if (ctx.canSkip) this.ui.skip.classList.remove('off');
    this.cam.x = -40;
    this.cam.z = 12;
    this.stage.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.castShadow) this.casters.push(o); });
  }

  /** Loin du poste nord (ou la horde se presente) : la fleche y ramene. */
  private toPost(): void {
    const p = this.ctx.player.position;
    if (Math.hypot(p.x - NORTH_POST.x, p.z - NORTH_POST.z) > 8) this.guide = NORTH_POST;
  }

  /** Cap d'un soldat a son poste : il regarde vers l'exterieur du camp. */
  private facing(p: P2): number {
    if (p.z > 8) return 0;
    if (p.z < -8) return Math.PI;
    return p.x > 0 ? Math.PI / 2 : -Math.PI / 2;
  }

  /** Tentes (une seule geometrie par instances) et camions : places libres du camp et de la cour. */
  private decor(): void {
    const keep: P2[] = [PC_DOOR, NORTH_POST, PAD, ER_DOOR, GENERATOR, ...POSTS, ...HIDE.map((h) => h.at), ...PASSAGE];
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
    const tones = [0x6f7a4a, 0x8a8a5a, 0x5a6e3a];
    tents.forEach((s, i) => {
      tmpQ.setFromAxisAngle(tmpV.set(0, 1, 0), (i % 2) * Math.PI / 2);
      tmpM.compose(tmpV2.set(s.x, 0, s.z), tmpQ, tmpS.setScalar(1));
      im.setMatrixAt(i, tmpM);
      im.setColorAt(i, new THREE.Color(tones[i % tones.length]!));
      this.solids.push({ x: s.x, z: s.z, r: 1.15 });
    });
    im.count = tents.length;
    im.castShadow = true;
    im.receiveShadow = true;
    this.stage.add(im);
  }

  // ---------------------------------------------------------------- interface

  private say(text: string, secs = 4.5): void {
    this.ui.radio.querySelector('p')!.textContent = text;
    this.ui.radio.classList.add('show');
    this.radioT = secs;
  }

  private alarm(text: string, secs = 3.2): void {
    this.ui.alert.textContent = text;
    this.ui.alert.classList.remove('show');
    void this.ui.alert.offsetWidth;
    this.ui.alert.classList.add('show');
    this.alertT = secs;
  }

  /** Une fois par phase et par nom. */
  private once(key: string, at: number): boolean {
    if (this.t < at || this.events.has(`${this.phase}:${key}`)) return false;
    this.events.add(`${this.phase}:${key}`);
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

  /** Ce que main.ts doit montrer : nuit, crepuscule, camera, cible guidee. */
  view(): BattleView {
    return { night: this.night, dusk: this.dusk, cam: this.cam, eye: this.eye, guide: this.guide };
  }

  /** Ou un soldat te releve apres un K.O. */
  koSpot(): P2 {
    if (this.phase >= 6) return { x: -34, z: -1.2 };
    if (this.phase === 5) return { x: -21, z: 0.4 };
    return { x: 0, z: 3 };
  }

  /** Coup de zombie sur la palissade du decor : elle prend 2,5 fois plus. */
  onWall(s: Section, at: THREE.Vector3, z: Zombie): void {
    this.pal.damage(s, WALL_EXTRA * (z.brute ? 5 : z.kind === 'armored' ? 2 : 1));
    if ((this.wallSfx -= 1) <= 0) {
      this.wallSfx = 6;
      sfx.sfxChop();
      this.ctx.particles.burst(at, [0x8a7a62, 0x6a5a48], 4, { speed: 2, up: 2, size: 0.12, life: 0.5 });
    }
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
    this.alertT -= dt;
    if (this.alertT <= 0) this.ui.alert.classList.remove('show');
    this.radioT -= dt;
    if (this.radioT <= 0) this.ui.radio.classList.remove('show');
    if (this.kills !== this.shownKills) {
      this.shownKills = this.kills;
      this.killsN.textContent = String(this.kills);
    }

    const { player, horde } = this.ctx;
    this.safe = false;
    this.locked = false;
    this.guide = null;
    const camD = this.ctx.camDist();
    let camX = player.position.x;
    let camZ = player.position.z;
    let dist = camD;
    let yaw = 0;
    let camRate = 3;

    switch (this.phase) {
      case 0: {
        // Arrivee : plan large de trois quarts au-dessus de la voie express ; Faucon tourne au-dessus du camp.
        this.safe = true;
        this.locked = true;
        this.dusk = 0.85;
        const bp = this.ctx.bus.root.position;
        player.position.set(bp.x, 0, bp.z - 1.6);
        camX = bp.x + 5;
        camZ = 12;
        dist = 62;
        yaw = -0.55;
        camRate = 1.6;
        if (this.once('card', 1.2)) this.ui.card.classList.add('show');
        if (this.once('cardOff', 5.6)) this.ui.card.classList.remove('show');
        if (this.once('radio', 6)) this.say('Véhicule en approche, on vous ouvre ! Entrée par le poste de contrôle, vite !', 6);
        this.ram();
        if (this.t >= DUR[0]!) {
          this.ctx.bus.park();
          this.ctx.bus.root.position.set(DRIVE[2]!.x, 0, DRIVE[2]!.z);
          this.ctx.bus.root.rotation.y = Math.PI;
          player.position.set(DRIVE[2]!.x + 0.6, 0, DRIVE[2]!.z - 2.2);
          player.root.visible = true;
          this.go(1);
        }
        break;
      }
      case 1: {
        // Accueil : on entre par le poste de controle, on prend un fusil au PC, on monte au poste nord.
        this.dusk = 0.85;
        if (this.once('hi', 0.6)) this.say('Bienvenue au Refuge ! Passe au poste de commandement : on te prête un fusil.', 5);
        if (!this.armed) {
          this.ctx.objective('🔫', 'Prends un fusil au poste de commandement');
          this.guide = PC_DOOR;
          if (Math.hypot(player.position.x - PC_DOOR.x, player.position.z - PC_DOOR.z) < 1.9 || this.t > DUR[1]! - 6) this.arm();
        } else {
          this.ctx.objective('🗼', 'Monte au poste nord');
          this.guide = NORTH_POST;
          if (Math.hypot(player.position.x - NORTH_POST.x, player.position.z - NORTH_POST.z) < 2.2) this.go(2);
        }
        if (this.t >= DUR[1]!) this.go(2);
        break;
      }
      case 2: {
        // Alerte : sirene, la nuit tombe en 6 s, tous les projecteurs s'allument.
        this.dusk = 0.85 * (1 - Math.min(1, this.t / 6));
        this.night = Math.min(1, this.t / 6);
        if (!this.armed) this.arm();
        if (this.once('alarm', 0)) {
          this.alarm('⚠️ Ils arrivent par l’échangeur !');
          this.ctx.objective('🧱', 'Tiens le mur avec les soldats');
          this.ui.kills.classList.remove('off');
          horde.active = true;
          horde.toSpawn = 0;
          this.scatter();
        }
        if (this.once('lights', 1)) this.ctx.floodlights(1);
        this.siren(dt);
        if (this.t >= DUR[2]!) this.go(3);
        break;
      }
      case 3: {
        // Vague 1 : par la rampe et le metro, et les plaques d'egout qui sautent devant le mur sud.
        this.night = 1;
        this.dusk = 0;
        this.siren(dt);
        this.ctx.objective('🧱', `Vague 1 : tiens le mur (${Math.ceil(DUR[3]! - this.t)} s)`);
        this.toPost();
        camZ -= LOOK_AHEAD;
        dist += LOOK_BACK;
        // Derriere le mur nord, la rue se remplit : une premiere foule sort du metro et descend la rampe.
        if (this.once('crowd', 0)) this.crowd.flood(CROWD_WAVE1, [2, 3]);
        this.spawnClock -= sdt;
        if (this.spawnClock <= 0 && this.t < DUR[3]! - 6) {
          this.spawnClock = 0.55;
          // Surtout par le metro : ils arrivent face au poste nord, la ou se tient le joueur.
          const m = Math.random() < 0.3 ? RAMP : METRO;
          this.spawn(m, Math.random() < 0.15 ? 'runner' : 'walker');
        }
        if (this.once('sewerW', 8)) this.sewer(0, 3);
        if (this.once('sewerE', 22)) this.sewer(1, 4);
        if (this.once('sewer2', 34)) { this.sewer(0, 2); this.sewer(1, 2); }
        if (this.t >= DUR[3]!) this.go(4);
        break;
      }
      case 4: {
        // La maree : la foule envahit la voie express et la Rue Haute ; tout cede, morceau par morceau.
        this.night = 1;
        this.siren(dt);
        this.ctx.objective('🧟', `La marée : tiens bon (${Math.ceil(DUR[4]! - this.t)} s)`);
        if (this.t < 15) this.toPost();
        camZ -= LOOK_AHEAD;
        dist += LOOK_BACK;
        if (this.once('flood', 0)) {
          this.alarm('🌊 La marée arrive !');
          this.crowd.flood(this.ctx.weak ? 200 : 240);
        }
        // Un coup d'oeil sur la voie express envahie, puis retour au joueur.
        if (this.t < 3.6) {
          camX = 0;
          camZ = 15;
          dist = 56;
          camRate = 2.2;
          this.safe = true;
        }
        // Le mirador NE qui tombe : un coup d'oeil pendant sa chute.
        if (this.towerDown > 0 && this.t < 38.4) {
          const tw = this.ctx.towers[1]!;
          camX = tw.x * 0.8;
          camZ = tw.z * 0.8;
          dist = 50;
          camRate = 3;
          this.safe = true;
        }
        this.spawnClock -= sdt;
        if (this.spawnClock <= 0) {
          this.spawnClock = 0.45;
          const r = Math.random();
          this.spawn(r < 0.25 ? RAMP : r < 0.75 ? METRO : SEWERS[Math.floor(Math.random() * 2)]!, Math.random() < 0.2 ? 'runner' : 'walker');
        }
        for (const [k, at] of [['b1', 3], ['b2', 11], ['b3', 19], ['b4', 28]] as const) if (this.once(k, at)) this.spawn(k === 'b2' ? METRO : RAMP, 'brute');
        for (const [k, at] of [['a1', 6], ['a2', 14]] as const) if (this.once(k, at)) this.spawn(SEWERS[k === 'a1' ? 0 : 1]!, 'armored');
        if (this.once('gen', 10)) {
          this.alarm('💥 Le groupe électrogène est touché !');
          sfx.sfxBoom();
          this.ctx.shake(0.4);
          this.ctx.particles.burst(tmpV.set(GENERATOR.x, 1.2, GENERATOR.z), [0xffb030, 0xff6a20, 0x3a3a3a], 40, { speed: 6, up: 6, size: 0.3, life: 1.2 });
          this.plumes[this.plumes.length - 1]!.on = true;
        }
        if (this.t > 10 && this.t < 11.4) this.ctx.floodlights(Math.sin(this.t * 41) > 0.2 ? 0.8 : 0.1);
        else if (this.once('dark', 11.4)) this.ctx.floodlights(0);
        if (this.once('north', 15)) this.breakWall('north');
        if (this.once('south', 25)) this.breakWall('south');
        if (this.once('tower', 35)) this.topple();
        if (this.t >= DUR[4]!) this.go(5);
        break;
      }
      case 5: {
        // Evacuation : on ramene les six refugies a l'helistation, Faucon decolle sans toi.
        this.night = 1;
        if (this.once('retreat', 0)) {
          this.alarm('🚁 Repli ! Tous à l’hélistation !');
          for (const s of this.soldiers) s.to = [...PASSAGE, PAD];
          for (const f of this.people) if (!(f as Rescue).name) f.to = [...PASSAGE, PAD];
          for (const r of this.rescues) r.tag.classList.remove('off');
        }
        if (this.once('crush', 4)) this.crush();
        dist += LOOK_BACK;
        // Ils entrent par les breches : le camp n'est plus sur.
        this.spawnClock -= sdt;
        if (this.spawnClock <= 0 && this.takeoffT < 0) {
          this.spawnClock = 0.8;
          this.spawn(BREACHES[Math.floor(Math.random() * BREACHES.length)]!, Math.random() < 0.25 ? 'runner' : 'walker');
        }
        this.rescue(sdt);
        if (this.takeoffT < 0) this.ctx.objective('🚁', `Ramène les réfugiés à l’hélistation : ${this.saved}/6`);
        const left = this.rescues.filter((r) => !r.saved && !r.to.length);
        this.guide = left.length ? this.closest(left) : PAD;
        if (this.takeoffT < 0 && (this.t > DUR[5]! - 10 || (this.saved >= 6 && this.rescues.every((r) => !r.to.length)))) {
          this.takeoffT = 0;
          this.ctx.objective('', '');
          this.say('Plus de place ! Cachez-vous, on reviendra !', 5);
          for (const r of this.rescues) r.tag.classList.add('off');
        }
        if (this.takeoffT >= 0) {
          // Plan fixe, de derriere la dalle, dans l'axe de son depart : Faucon monte dans l'image et file
          // vers les tours en feu. La seule vue sur la ligne d'horizon.
          this.takeoffT += sdt;
          this.safe = true;
          this.guide = null;
          if (this.takeoffT > 7.5) {
            this.go(6);
            this.heliGone = true;
          }
        }
        break;
      }
      case 6: {
        // Cachette : cours au pavillon des urgences ; la porte franchie, la nuit retombe sur le Refuge.
        this.night = 1;
        if (this.fadeT < 0) {
          this.ctx.objective('🚑', 'Cours au pavillon des urgences !');
          this.guide = ER_DOOR;
          if (this.once('run', 0)) this.alarm('🌙 Faucon est parti : cache-toi !');
          if (Math.hypot(player.position.x - ER_DOOR.x, player.position.z - ER_DOOR.z) < 2 || this.t > DUR[6]!) this.startFade();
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
        if (this.once('radio', 0.8)) this.say('…ici Faucon… tout le monde est à l’abri au nord. Tenez bon, on revient vous chercher…', 6);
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

    if (this.fadeT >= 0) this.fade(dt);
    if (this.phase < 7) this.live(sdt, time);
    // La nuit, le soleil n'eclaire plus : les ombres du decor coutent sans se voir.
    const cast = this.night < 0.5;
    if (cast !== this.casting) {
      this.casting = cast;
      for (const o of this.casters) o.castShadow = cast;
    }
    // Le depart de Faucon : un plan fixe, coupe franc a l'entree comme a la sortie.
    const fixed = this.phase === 5 && this.takeoffT >= 0;
    if (fixed !== !!this.eye) {
      this.eye = fixed ? TAKEOFF_EYE : null;
      Object.assign(this.cam, fixed ? TAKEOFF_AIM : { x: camX, y: 0.8, z: camZ, dist, yaw });
    }
    if (fixed) return;
    // Camera (lissee : jamais de saut entre deux plans).
    this.cam.x = damp(this.cam.x, camX, camRate, dt);
    this.cam.z = damp(this.cam.z, camZ, camRate, dt);
    this.cam.dist = damp(this.cam.dist, dist, camRate * 0.8, dt);
    this.cam.yaw = damp(this.cam.yaw, yaw, camRate * 0.8, dt);
  }

  /** Tout ce qui vit pendant le combat : tirs, soldats, refugies, foule, Faucon, fumees, palissade. */
  private live(dt: number, time: number): void {
    const { player, horde } = this.ctx;
    if (this.armed && !this.ctx.ko() && this.fadeT < 0) {
      this.fireClock -= dt;
      const z = horde.nearest(player.position, LOAN.range);
      player.aiming = z ? z.root.position : null;
      if (z && this.fireClock <= 0) {
        this.fireClock = LOAN.interval;
        const from = tmpV.set(Math.sin(player.heading), 0, Math.cos(player.heading)).multiplyScalar(0.9).add(player.position).setY(1.2);
        if (this.ctx.shoot(z, from, LOAN.damage, true)) this.kills++;
      }
    } else player.aiming = null;
    // Soldats et miradors tirent tant qu'ils sont a leur poste.
    if (this.phase >= 2 && this.phase <= 4) {
      this.soldiers.forEach((s, i) => {
        this.soldierClock[i]! -= dt;
        if (this.soldierClock[i]! > 0) return;
        const z = horde.nearest(tmpV.set(s.x, 0, s.z), 15);
        // Ils couvrent le mur sans faire le travail du joueur : la vague 1 est a lui, la maree les deborde.
        this.soldierClock[i] = z ? (this.phase === 3 ? 3 : 2) + Math.random() * 0.6 : 0.3;
        if (!z) return;
        s.ry = Math.atan2(z.root.position.x - s.x, z.root.position.z - s.z);
        this.ctx.shoot(z, tmpV.set(s.x + Math.sin(s.ry) * 0.7, 1.15, s.z + Math.cos(s.ry) * 0.7), 1, false);
      });
      this.ctx.towers.forEach((tw, i) => {
        if (i === 1 && this.towerDown > 0) return;
        this.towerClock[i]! -= dt;
        if (this.towerClock[i]! > 0) return;
        const z = horde.nearest(tmpV.set(tw.x, 0, tw.z), 17);
        this.towerClock[i] = z ? (this.phase === 3 ? 3.2 : 2.2) : 0.3;
        if (z) this.ctx.shoot(z, tw.muzzle, 1, false);
      });
    }
    // Le mirador NE tombe (1,2 s), dans la poussiere.
    if (this.towerDown > 0 && this.towerDown < 1) {
      this.towerDown = Math.min(1, this.towerDown + dt / 1.2);
      const e = this.towerDown * this.towerDown;
      const g = this.ctx.towers[1]!.group;
      g.quaternion.setFromAxisAngle(this.fallAxis, e * 1.45).multiply(this.towerQ);
      if (this.towerDown >= 1) {
        const tw = this.ctx.towers[1]!;
        this.ctx.particles.burst(tmpV.set(tw.x * 0.75, 0.6, tw.z * 0.75), [0xb9a58a, 0x9a8a72, 0xd8cbb5], 50, { speed: 6, up: 4, size: 0.34, life: 1.3 });
        this.ctx.shake(0.6);
        sfx.sfxBoom();
      }
    }
    for (const b of this.beacons) {
      b.visible = this.night > 0.2;
      b.material.opacity = (0.5 + 0.5 * Math.sin(time * 5 + b.position.x)) * this.night;
    }
    if (this.ctx.towers[1] && this.towerDown > 0) this.beacons[1]!.visible = false;
    this.walkFigures(dt, time);
    this.crowd.update(dt, player.position, this.ctx.camera, this.night, (x, z) => !!horde.spawnAt(x, z, Math.random() < 0.2 ? 'runner' : 'walker', true));
    this.heli(dt, time);
    this.puffs(time);
    this.pal.update(dt, this.night > 0.5, time);
  }

  /** Le pick-up fonce : les premiers zombies rebondissent sur le pare-buffle. */
  private ram(): void {
    const bp = this.ctx.bus.root.position;
    for (const z of this.roadZ) {
      if (z.state !== 'walking' || Math.hypot(z.root.position.x - bp.x, z.root.position.z - bp.z) > 2.4) continue;
      const hit = this.ctx.horde.damage(z, 99, tmpV.set(bp.x - 3, 0, bp.z));
      if (hit) this.ctx.particles.burst(hit.pos, hit.colors, 22, { speed: 6, up: 5, size: 0.2, life: 1 });
      sfx.sfxSplat();
      this.ctx.shake(0.12);
    }
  }

  private arm(): void {
    if (this.armed) return;
    this.armed = true;
    this.ctx.player.setTool('gun');
    this.ctx.player.setWeapon('rifle');
    this.ctx.toast('🔫 Fusil prêté : dégâts ×2, cadence ×2');
    sfx.sfxObjective();
  }

  private siren(dt: number): void {
    if ((this.sirenClock -= dt) > 0) return;
    this.sirenClock = 2.3;
    sfx.sfxSiren();
  }

  /** Un zombie de la horde a une bouche (un peu de dispersion). */
  private spawn(m: P2, kind: 'walker' | 'runner' | 'brute' | 'armored'): void {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 2.2;
    this.ctx.horde.spawnAt(m.x + Math.cos(a) * r, m.z + Math.sin(a) * r, kind);
  }

  /** Une plaque d'egout saute devant le mur sud : n zombies en sortent. */
  private sewer(i: number, n: number): void {
    const s = SEWERS[i]!;
    sfx.sfxClang();
    this.ctx.particles.burst(tmpV.set(s.x, 0.3, s.z), [0x6a6a6a, 0x4a4a4a, 0x8a7a62], 18, { speed: 5, up: 7, size: 0.2, life: 1 });
    for (let k = 0; k < n; k++) this.spawn(s, 'walker');
  }

  /** Les refugies vont se cacher (P2), les autres filent vers l'helistation. */
  private scatter(): void {
    this.people.forEach((f, i) => {
      const r = f as Rescue;
      if (r.name) {
        const h = HIDE[i]!.at;
        f.to = [h];
      } else f.to = [...PASSAGE, PAD];
      f.speed = 2.6;
    });
  }

  /** Breches : le mur nord (115 s), la porte sud et ses abords (125 s). */
  private breakWall(side: 'north' | 'south'): void {
    const z0 = side === 'north' ? CAMP.minZ : CAMP.maxZ;
    for (const s of this.pal.sections) {
      if (!s.enabled || Math.abs(s.z - z0) > 0.3 || Math.abs(s.x) > (side === 'north' ? 9 : 6.5)) continue;
      this.pal.setHp(s, 0);
      this.ctx.particles.burst(tmpV.set(s.x, 1, s.z), [0x8a7a62, 0x6a5a48, 0xb9a58a], 16, { speed: 4, up: 4, size: 0.24, life: 1 });
    }
    sfx.sfxBoom();
    this.ctx.shake(0.35);
    if (side === 'north') {
      this.alarm('🧱 Le mur nord a cédé !');
      this.crowd.breach(2);
    } else {
      this.alarm('🚪 La porte sud a cédé !');
      this.crowd.breach(0);
      this.crowd.breach(1);
      this.crowd.breach(3);
    }
  }

  /** Le mirador NE s'effondre : poussiere, secousse, une seconde de ralenti. */
  private topple(): void {
    this.towerDown = 0.001;
    this.slowT = 1;
    this.timeScale = 0.4;
    this.alarm('🗼 Le mirador est tombé !');
  }

  /** La horde ecrase le pick-up devant le poste de controle. */
  private crush(): void {
    const bus = this.ctx.bus;
    bus.setStage(0);
    const p = bus.root.position;
    this.ctx.particles.burst(tmpV.set(p.x, 1, p.z), [0x5a6a7a, 0x3a3a3a, 0xffb030], 30, { speed: 5, up: 5, size: 0.26, life: 1.1 });
    sfx.sfxBoom();
    this.say('Ton pick-up ! Laisse-le, file à l’hélistation !', 4);
  }

  private closest(list: P2[]): P2 {
    const p = this.ctx.player.position;
    let best = list[0]!;
    let bd = Infinity;
    for (const q of list) {
      const d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }

  /** Rester une seconde pres d'un refugie : il court vers l'helistation. */
  private rescue(dt: number): void {
    const p = this.ctx.player.position;
    for (const r of this.rescues) {
      if (r.saved || r.to.length) {
        r.hold = 0;
        r.bar.style.width = '0%';
        continue;
      }
      const near = Math.hypot(r.x - p.x, r.z - p.z) < 2.3;
      r.hold = near ? r.hold + dt : Math.max(0, r.hold - dt * 2);
      r.bar.style.width = `${Math.min(100, r.hold * 100).toFixed(0)}%`;
      if (r.hold >= 1) {
        r.to = [...PASSAGE, PAD];
        r.speed = 3.4;
        r.saved = true;
        this.saved++;
        r.tag.classList.add('off');
        sfx.sfxObjective();
        this.ctx.toast(`🏃 ${r.name} court vers l’hélistation !`);
      }
    }
  }

  /** Marche des silhouettes vers leur prochain point ; arrivees a l'helistation, elles montent a bord. */
  private walkFigures(dt: number, time: number): void {
    const step = (f: Figure): boolean => {
      f.phase += dt;
      const t = f.to[0];
      if (!t) return false;
      const dx = t.x - f.x;
      const dz = t.z - f.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.35) {
        f.to.shift();
        if (!f.to.length && t === PAD) f.on = false;
        return false;
      }
      const s = Math.min(d, f.speed * dt);
      f.x += (dx / d) * s;
      f.z += (dz / d) * s;
      f.ry = Math.atan2(dx, dz);
      return true;
    };
    const draw = (meshes: [THREE.InstancedMesh, THREE.InstancedMesh], list: Figure[], extra?: THREE.InstancedMesh) => {
      list.forEach((f, i) => {
        const moving = step(f);
        // Monte a bord : elle retrecit jusqu'a l'echelle 0 (matrice vide, plus rien a dessiner).
        f.k = f.on ? 1 : Math.max(0, f.k - dt * 3);
        const bob = moving ? Math.abs(Math.sin(f.phase * 9)) * 0.07 : 0;
        const sway = moving ? Math.sin(f.phase * 9) * 0.06 : Math.sin(time * 1.3 + i) * 0.025;
        pose(meshes, i, f.x, bob, f.z, f.ry, sway, f.k);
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
    // Etiquettes des refugies a sauver.
    const cam = this.ctx.camera;
    for (const r of this.rescues) {
      if (r.tag.classList.contains('off')) continue;
      tmpV.set(r.x, 2.4, r.z).project(cam);
      const off = tmpV.z > 1 || Math.abs(tmpV.x) > 1.1 || Math.abs(tmpV.y) > 1.1;
      r.tag.style.visibility = off ? 'hidden' : 'visible';
      if (!off) r.tag.style.transform = `translate(${((tmpV.x * 0.5 + 0.5) * window.innerWidth).toFixed(1)}px, ${((-tmpV.y * 0.5 + 0.5) * window.innerHeight).toFixed(1)}px) translate(-50%, -100%)`;
    }
  }

  /** Faucon : il tourne au-dessus du camp (P0-P4), attend sur sa dalle (P5), decolle vers le nord-est. */
  private heli(dt: number, time: number): void {
    const ch = this.ctx.chopper;
    if (this.heliGone) {
      if (ch.root.visible) ch.hide();
      return;
    }
    if (this.phase <= 3) {
      const a = time * 0.32;
      const x = -4 + Math.cos(a) * 17;
      const z = 2 + Math.sin(a) * 13;
      ch.pose(x, ALT, z, a + Math.PI, time, 0.12, -0.25);
      this.heliX = x;
      this.heliZ = z;
    } else if (this.takeoffT < 0) {
      // Il se pose sur sa dalle pendant la maree.
      this.heliX = damp(this.heliX, PAD.x, 1.2, dt);
      this.heliZ = damp(this.heliZ, PAD.z, 1.2, dt);
      this.heliY = damp(this.heliY || ALT, 0.15, 0.8, dt);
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

  /** Les panaches de fumee et leurs feux (tours en feu au nord, groupe electrogene touche). */
  private puffs(time: number): void {
    const cq = this.ctx.camera.quaternion;
    let n = 0;
    let nf = 0;
    for (const p of this.plumes) {
      if (!p.on) continue;
      const big = p.h > 5 ? 1 : 0.35;
      for (let i = 0; i < PUFFS; i++) {
        const k = (time * 0.07 * (big ? 1 : 2.2) + i / PUFFS) % 1;
        tmpV.set(p.x + Math.sin(k * 5 + i) * 2 * big + k * 6 * big, p.h + k * 22 * big, p.z - k * 3 * big);
        tmpM.compose(tmpV, cq, tmpS.setScalar((3 + k * 9) * big));
        this.smoke.setMatrixAt(n++, tmpM);
      }
      tmpV.set(p.x, p.h + 0.5, p.z);
      tmpM.compose(tmpV, cq, tmpS.setScalar((5 + Math.sin(time * 9 + p.x) * 0.6) * big));
      this.fires.setMatrixAt(nf++, tmpM);
    }
    this.smoke.count = n;
    this.fires.count = nf;
    this.smoke.instanceMatrix.needsUpdate = true;
    this.fires.instanceMatrix.needsUpdate = true;
    (this.fires.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.55 * this.night;
  }

  // ---------------------------------------------------------------- fin

  private startFade(): void {
    if (this.fadeT >= 0) return;
    this.fadeT = 0;
    this.go(6);
    this.safe = true;
    this.ui.fade.querySelector('p')!.textContent = 'La nuit tombe sur le Refuge…';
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
    if (this.fadeT > 3.4 && this.phase !== 7) {
      this.ui.fade.classList.remove('show');
      this.ui.kills.classList.add('off');
      this.go(7);
    }
    if (this.fadeT > 4.4) this.fadeT = -1;
  }

  /** Tout le decor s'en va : la ville revient a son etat de depart (ruines, palissade, pick-up au garage). */
  private cleanup(): void {
    if (this.events.has('clean')) return;
    this.events.add('clean');
    const { horde, player, bus } = this.ctx;
    horde.endNight();
    horde.hideWalkers();
    horde.maxAlive = Infinity;
    this.crowd.dispose();
    this.pal.dispose();
    this.ctx.scene.remove(this.stage);
    this.stage.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose();
    });
    this.ctx.towers[1]!.group.quaternion.copy(this.towerQ);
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
