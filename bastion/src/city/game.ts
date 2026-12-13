// La ville en jeu (chapitre 2) : ce que main.ts confie a la ville. Les noeuds de recuperation
// (epaves, reservoirs, poteaux, palettes, rayons, gravats), les trois bouchons a degager, les
// fouilles d'immeubles, le poste de controle (recrues qui attendent), les secteurs de rues et leurs
// rodeurs de jour, les bouches de la horde et leurs condamnations, le groupe electrogene, les
// terrains en ruine du Refuge, les familles et les residents. main.ts donne ses services
// par CityHost et appelle interact / update / placeLabels / persist ; les aides (ferrailleur,
// demolisseur) et le porteur passent par work / porterDrop / reserveTake. Rien de la vallee ici.

import * as THREE from 'three';
import * as sfx from '../audio';
import type { Particles } from '../fx';
import type { Helper, HelperWork } from '../helpers';
import { ITEMS, type ItemType } from '../items';
import type { Circle } from '../physics';
import type { Player, Tool } from '../player';
import type { PadDef, Save } from '../progress';
import type { Converter, Pile, Reserve } from '../stations';
import { CITY_PORTABLE } from '../content/city';
import { CAMP, FARM, L, STATION, insideCamp } from '../layout';
import { Sectors, barricadeModels } from '../sectors';
import type { Horde, NightCfg, SpawnPick, Zombie } from '../zombies';
import { Generator } from '../power';
import type { Section } from '../palisade';
import { cityBedRuinLook } from './buildings';
import { refugeLampHeads } from './camp';
import { CITY_CREW_LOOK } from './crew';
import { LOOT_REFILL, LootSite, type LootResult } from './loot';
import { CP } from './plan';
import { Checkpoint, ResidentCrowd, familyLooks } from './refugees';
import { Mouths } from './mouths';
import { CAM_TILT, Jam, LOT_RING, RuinLot, SALVAGE, STAND_R, SalvageNode, SalvageSet, WorkRings, type JamWreck } from './salvage';
import type { Box, CitySave, CityTool, JamDef, MouthGroup, P2, SalvageKind, SectorDef, SectorId, Zone } from './types';

/** Les services de main.ts dont la ville a besoin (aucune importation de main.ts). */
export interface CityHost {
  scene: THREE.Scene;
  labels: HTMLElement;
  save(): Save;
  player: Player;
  /** Les solides du monde (les noeuds et les voitures y poussent leurs cercles). */
  solids: Circle[];
  particles: Particles;
  near(x: number, z: number, r: number): boolean;
  freeSpace(): number;
  giveToPlayer(t: ItemType, from: THREE.Vector3, onArrive?: () => void): void;
  putInReserve(t: ItemType, from: THREE.Vector3): void;
  grantCoins(n: number, from: THREE.Vector3, pieces?: number): void;
  gainGems(n: number): void;
  toast(msg: string): void;
  placeLabel(el: HTMLElement, x: number, y: number, z: number): void;
  shake(k: number): void;
  buzz(ms: number): void;
  isBuilt(id: string): boolean;
  /** Construit sans zone payante (bouchon degage) : applique, annonce, sauvegarde. */
  markBuilt(id: string): void;
  persist(): void;
  nowT(): number;
  packCoins(): number;
  /** Niveau de l'amelioration « masse lestee » (coups plus rapides). */
  axe(): number;
  /** Le joueur vise un zombie (le fusil reste en main). */
  aiming(): boolean;
  zoneOpen(z: Zone): boolean;
  /** Un point que les aides peuvent atteindre (enclos ouverts). */
  reachable(x: number, z: number): boolean;
  pads: readonly PadDef[];
  padShown(id: string): boolean;
  // ---- le porteur
  machines: { saw: Converter; cook: Converter; forge: Converter; brick: Converter };
  /** Places libres d'une pile d'entree (objets en vol compris). */
  pileRoom(c: Converter, pile: Pile): number;
  putInPile(c: Converter, pile: Pile, t: ItemType, from: THREE.Vector3): void;
  shelfRoom(t: ItemType): number;
  putOnShelf(t: ItemType, from: THREE.Vector3): void;
  reserve: Reserve;
  reserveRoom(): boolean;
  /** Pas un materiau qu'un chantier attend. */
  sellable(t: ItemType): boolean;
  // ---- les rues et la horde
  horde: Horde;
  /** La menace du moment (points de vie des rodeurs). */
  threat(): number;
  /** De jour (ou avant le cycle) : les rodeurs sont dehors. */
  isDay(): boolean;
  renderObjective(): void;
  /** Alerte ⚠️ et fleche au bord de l'ecran (bouches actives). */
  warn(key: string, x: number, y: number, z: number): void;
  // ---- le courant, les ruines du Refuge
  /** Duree de la nuit en cours (s), pour la jauge du groupe. */
  nightSecs(): number;
  /** Niveau d'un batiment a niveaux. */
  blv(id: string): number;
  /** Un objet vole de `from` jusqu'a `to`, puis `done`. */
  fly(t: ItemType, from: THREE.Vector3, to: THREE.Vector3, done: () => void): void;
  /** L'etat des terrains en ruine a change (etats montres, zone du niveau du camp). */
  refreshLots(): void;
}

/**
 * Un evenement (cache, largage, sauvetage) peut-il avoir lieu ici ? Le point est accessible
 * maintenant (hopital apres l'entree degagee, supermarche apres le carambolage, Rue Haute et au-dela
 * apres la porte nord) et son secteur est vert (ou hors des secteurs). Pur : teste sur cityStateAt.
 */
export function spotOk(p: { x: number; z: number; zone?: Zone }, built: (id: string) => boolean, green: (id: SectorId) => boolean): boolean {
  const zone = p.zone ?? null;
  const inFarm = p.x > FARM.minX && p.x < FARM.maxX && p.z > FARM.minZ && p.z < FARM.maxZ;
  const inStation = p.x > STATION.minX && p.x < STATION.maxX && p.z > STATION.minZ && p.z < STATION.maxZ;
  if ((zone === 'farm' || inFarm) && !built('westRoad')) return false;
  if ((zone === 'station' || inStation) && !built('eastRoad')) return false;
  if (p.z < CAMP.minZ && !built('gate')) return false;
  const s = sectorAt(p.x, p.z);
  return s === null || green(s);
}

/** Le secteur sous ce point (premier rectangle qui le contient), ou null. */
function sectorAt(x: number, z: number): SectorId | null {
  for (const d of CP.sectors) for (const b of d.rects) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return d.id;
  return null;
}

/**
 * Les nuits de la ville sont plus dures que celles de la vallee (en plus de la menace +3) : un quart
 * de zombies en plus (avant les bouches condamnees), sorties plus serrees, coureurs des la nuit 3
 * (12 %, 22 % a la nuit 6, 30 % a la nuit 9), brutes une nuit sur deux (la vallee : une sur trois),
 * soldats morts des la nuit 9, une nuit sur trois.
 */
export function cityNightCfg(night: number, countMul: number): Required<Pick<NightCfg, 'countMul' | 'runner' | 'armored' | 'brutes' | 'pace'>> {
  return {
    countMul: countMul * 1.25,
    runner: night >= 9 ? 0.3 : night >= 6 ? 0.22 : night >= 3 ? 0.12 : 0,
    armored: night >= 9 && night % 3 === 1 ? Math.ceil(night / 8) : 0,
    brutes: night % 2 === 0 ? Math.ceil(night / 5) : 0,
    pace: 0.85,
  };
}

/** Statistique de chaque objet recupere. */
const STAT: Partial<Record<ItemType, keyof Save['stats']>> = { wire: 'wire', plank: 'planks', scrap: 'scrap', fuel: 'fuel', cans: 'cans', stone: 'stone' };
const TOOL: Record<CityTool, Tool> = { hammer: 'hammer', siphon: 'siphon', pliers: 'pliers', hand: 'none', sledge: 'sledge' };
/** Les outils qu'on abat (les autres : on se sert, sans geste). */
const SWING: Record<CityTool, boolean> = { hammer: true, siphon: false, pliers: true, hand: false, sledge: true };
const SPARKS: Record<SalvageKind, number[]> = {
  wreck: [0xfff1a8, 0x9aa3ab, 0xb8653a], tank: [0xc9412f, 0x3a3a3a], pole: [0xd9d2c4, 0x8a8f91],
  pallet: [0xc68a4f, 0xe0b077], shelf: [0xd9c27a, 0xb9412f], rubble: [0x9a9890, 0xb0aea6, 0x6f6c66],
};
/** Coups d'un joueur sur une voiture (s), avant la masse lestee ; le ferrailleur frappe deux fois moins vite. */
const JAM_INTERVAL = 0.45;
/** Le bouchon que vise chaque objectif (le ferrailleur y prete main-forte). */
const JAM_OF_OBJ: Record<number, JamDef['id']> = { 3: 'north', 33: 'hospital', 41: 'market' };
/** Les recrues du poste de controle, par zone payante. */
const RECRUITS = ['farmer', 'lumber', 'cashier', 'porter', 'scav', 'fisher'] as const;
const FOOD: ItemType[] = ['carrot', 'tomato', 'cans'];
/** Rayon de la zone de fouille devant un immeuble. */
const LOOT_R = 1.3;
/** Les renforts d'une rue arrivent un a un (s), par une maison loin du joueur (m) ; au lever du jour, a 8 m. */
const REFILL = 1.2;
const REFILL_FAR = 14;
const FILL_FAR = 8;
/** Un rodeur de rue sur quatre lache un objet de sa rue. */
const DROP_CHANCE = 0.25;
/**
 * Rodeurs du dehors : de jour, des l'objectif 24, une meute vient chercher le joueur qui travaille hors
 * du Refuge (hors des rues rouges, qui ont deja les leurs) : la premiere apres 35 s dehors, puis toutes
 * les 45 a 75 s ; une seule a la fois, 3 a 8 rodeurs (+1 tous les 5 de menace, coureurs des 12), a
 * 8,5-9,5 m, hors champ, des deux cotes des 4 : assez pres pour que toute la meute le prenne en chasse
 * (abandon a 14 m) ; le joueur peut la semer en courant.
 */
const ROAM_FROM = 24;
const ROAM_FIRST = 35;
const ROAM_EVERY = 45;
const ROAM_JITTER = 30;
/** Une meute du dehors qu'on a semee (joueur a plus de 30 m, ou rentre au Refuge) rentre sous terre. */
const ROAM_LOST = 30;
/** Coups de masse d'un joueur sur un terrain en ruine (s), avant la masse lestee ; Hugo deux fois moins vite. */
const LOT_INTERVAL = 0.5;
/** Portee d'une place de demolition. */
const LOT_R = 1.1;
/** Decharge de la cloture electrifiee : chance par coup, recul (vitesse : 8 x metres). */
const ELEC_CHANCE = 0.35;
const ELEC_KNOCK = 1.5 * 8;
/** Residents montres au plus (la sauvegarde en garde 16) ; leurs points de flanerie dans le camp. */
const RESIDENT_WALK: P2[] = [
  { x: 1.8, z: -5.0 }, { x: -1.8, z: -3.6 }, { x: 0.0, z: -2.0 }, { x: 1.8, z: 1.0 }, { x: -1.8, z: 1.6 },
  { x: 1.6, z: 4.0 }, { x: -1.6, z: 7.4 }, { x: 1.8, z: 7.0 }, { x: -6.0, z: 2.0 },
];
/** Un noeud ou une voiture a moins de WORK_NEAR m du joueur (ou vise par l'objectif) montre son rond orange. */
const WORK_NEAR = 8;
/** Hauteur des etiquettes de travail au-dessus de celui qui est dans le rond ; profondeur au sol d'une etiquette (vue d'en haut). */
const WORK_LABEL_Y = 2.3;
const LABEL_DEPTH = 0.95;
/** Une etiquette posee au sud de son rond le laisse voir en entier : sa hauteur 0,3 vue d'en haut et une marge. */
const LABEL_GAP = 0.3 * CAM_TILT + 0.22;
/** Ecart en x entre une etiquette de travail et celle d'une caisse a fouiller (demi-largeurs). */
const CACHE_GAP = 3.1;
/** L'outil et le verbe de chaque noeud (les verbes des objectifs). */
const WORK_TEXT: Record<SalvageKind, [string, string]> = {
  wreck: ['🔨', 'Démonter'], tank: ['🛢️', 'Siphonner'], pole: ['✂️', 'Arracher'],
  pallet: ['🔨', 'Démonter'], shelf: ['✋', 'Ramasser'], rubble: ['🔨', 'Casser'],
};
/** Etat montre d'un terrain (0 intact .. 3 dalle propre), comme main.ts (applyRefugeRuins). */
function lotStage(left: number, hits: number): number {
  return left >= hits ? 0 : left <= 0 ? 3 : Math.min(2, Math.floor(4 * (1 - left / hits)));
}

/** Tache d'un aide sur un noeud de recuperation (preparee une fois). */
class NodeWork implements HelperWork {
  readonly x: number;
  readonly z: number;
  readonly stand: P2;
  readonly interval: number;
  constructor(readonly n: SalvageNode, private readonly g: CityGame) {
    this.x = n.x;
    this.z = n.z;
    this.stand = n.stand;
    this.interval = n.interval * 2;
  }
  ok(): boolean {
    return this.n.amount >= 1 && this.g.nodeOpen(this.n);
  }
  act(h: Helper): void {
    if (!this.n.hit()) return;
    h.stack.add(this.n.item);
    this.g.spark(this.n.kind, this.n.x, this.n.z, 6);
  }
}

/** Tache du ferrailleur sur une voiture d'un bouchon (deux fois moins vite que le joueur). */
class CarWork implements HelperWork {
  readonly x: number;
  readonly z: number;
  readonly stand: P2;
  readonly interval = JAM_INTERVAL * 2;
  constructor(readonly jam: Jam, readonly car: JamWreck, private readonly g: CityGame) {
    this.x = car.x;
    this.z = car.z;
    this.stand = car.stand;
  }
  ok(): boolean {
    return this.car.state === 'stuck' && this.g.jamWanted() === this.jam;
  }
  act(): void {
    this.g.hitCar(this.jam, this.car, false);
  }
}

/** Tache de Hugo sur un terrain en ruine (une par place de demolition). */
class LotWork implements HelperWork {
  readonly x: number;
  readonly z: number;
  readonly interval = LOT_INTERVAL * 2;
  constructor(readonly lot: RuinLot, readonly stand: P2, private readonly g: CityGame) {
    const f = lotFace(lot, stand);
    this.x = f.x;
    this.z = f.z;
  }
  ok(): boolean {
    return this.lot.active && !this.lot.cleared;
  }
  act(h: Helper): void {
    this.g.hitLot(this.lot, this.stand, h);
  }
}

/** Le point des ruines qu'on frappe depuis une place : le bord du terrain le plus proche. */
function lotFace(lot: RuinLot, p: P2): P2 {
  const b = lot.def.rect;
  const x = Math.max(b.x0, Math.min(b.x1, p.x));
  const z = Math.max(b.z0, Math.min(b.z1, p.z));
  // Place dans le terrain (le passage de la porte ouest) : on frappe le tas au nord.
  if (Math.abs(x - p.x) < 0.01 && Math.abs(z - p.z) < 0.01) return { x: p.x, z: p.z - 1.5 };
  return { x, z };
}

/**
 * Decalage en x d'une etiquette de travail posee au sol en (x, z) pour ne pas recouvrir celle d'une
 * caisse a fouiller voisine (« 🔍 Fouiller », a 1,2 m au-dessus de sa caisse) : 0 si aucune.
 */
function cacheNudge(x: number, z: number): number {
  for (const c of L.spots.cache) {
    const dx = x - c.x;
    // Meme rangee a l'ecran (l'etiquette de la caisse est a 1,2 m de haut, la notre a 0,3 m).
    if (Math.abs(dx) < CACHE_GAP && Math.abs(z - (c.z - (1.2 - 0.3) * CAM_TILT)) < LABEL_DEPTH) return (dx < 0 ? -1 : 1) * (CACHE_GAP - Math.abs(dx));
  }
  return 0;
}

/**
 * L'etiquette d'un rond de travail : outil, verbe, puis ce qu'il reste a prendre sur un noeud
 * (« 🔨 Démonter · 🔩×5 ») ou l'avancement d'un bouchon ou d'un terrain (« 🔨 Démolir · 35 % »).
 */
function workText(w: SalvageNode | Jam | RuinLot): string {
  if (w instanceof SalvageNode) {
    const [icon, verb] = WORK_TEXT[w.kind];
    return `${icon} ${verb} · ${ITEMS[w.item].icon}×${w.amount}`;
  }
  if (w instanceof Jam) {
    let left = 0;
    for (const c of w.cars) if (c.state === 'stuck') left += c.hitsLeft;
    return `🔨 Dégager · ${Math.round(100 * (1 - left / (w.def.hits * w.cars.length)))} %`;
  }
  return `🔨 Démolir · ${Math.round(100 * w.done)} %`;
}

export class CityGame {
  readonly salvage: SalvageSet;
  readonly jams: Jam[];
  readonly sites: LootSite[];
  readonly checkpoint: Checkpoint;
  private readonly nodeWork = new Map<SalvageNode, NodeWork>();
  private readonly carWork = new Map<JamWreck, CarWork>();
  private actClock = 0;
  private fullClock = 0;
  private syncClock = 0;
  private readonly lootLabel: HTMLElement;
  /** Recrues montrees au poste de controle (par place). */
  private readonly waiting = new Map<number, string>();
  private readonly v = new THREE.Vector3();
  readonly sectors: Sectors;
  readonly mouths: Mouths;
  private readonly barricades: Record<SectorId, THREE.Object3D>;
  /** Le front du soir (tire a la tombee de la nuit). */
  front: MouthGroup = 'ramp';
  private readonly pick: SpawnPick = { x: 0, z: 0, bypass: false, id: null };
  private readonly byMouth = new Map<string, number>();
  private readonly mouthAt = new Map(CP.mouths.map((m) => [m.id, m]));
  /** Heure (horloge de la ville) de la derniere sortie par chaque bouche : actives 8 s apres. */
  private readonly spawnedAt = new Map<string, number>();
  private clock = 0;
  private readonly target: P2 = { x: 0, z: 0 };
  /** L'endroit ou le sac plein se vide (cible gardee tant qu'il reste a y poser). */
  private unloading: P2 | null = null;
  /** Ou le sac plein se vide en ce moment (null : on ne decharge pas) ; nearestNode renvoie alors ce point. */
  get unloadingAt(): P2 | null { return this.unloading; }
  /** Le groupe electrogene, son reservoir et ses lumieres. */
  readonly gen: Generator;
  /** Bidons en vol vers le reservoir. */
  private tankPending = 0;
  private dropClock = 0;
  /** Secondes depuis le dernier bidon d'eau pompe (le groupe aide la pompe le jour). */
  private pumpT = 99;
  /** Les terrains en ruine de part et d'autre du Refuge. */
  readonly lots: RuinLot[];
  private readonly lotWork = new Map<RuinLot, LotWork[]>();
  /** Les ronds orange ou l'on travaille, et leurs etiquettes (outil, verbe, ce qui reste). */
  private readonly workRings: WorkRings;
  private readonly workLabels: HTMLElement[] = [];
  /** Le noeud ou le bouchon que l'objectif vise (relu a chaque image par le guide), et quand. */
  private aimNode: SalvageNode | null = null;
  private aimJam: Jam | null = null;
  private aimLot: RuinLot | null = null;
  private aimT = -99;
  /** Les residents qui flanent dans le camp (familles accueillies). */
  readonly crowd: ResidentCrowd;
  private familyShown = false;
  /** Heure (horloge de la ville) du prochain renfort de chaque rue. */
  private readonly refillAt = new Map<SectorId, number>();
  /** Rodeurs du dehors : compte a rebours (s passees dehors) et maison de la meute en cours. */
  private roamT = ROAM_FIRST;
  private roamHome: P2 | null = null;

  constructor(private readonly h: CityHost) {
    this.salvage = new SalvageSet(h.scene, CP.salvage, h.solids);
    for (const n of this.salvage.nodes) this.nodeWork.set(n, new NodeWork(n, this));
    this.jams = CP.jams.map((d) => new Jam(h.scene, d, h.solids));
    for (const j of this.jams) for (const c of j.cars) this.carWork.set(c, new CarWork(j, c, this));
    this.sites = CP.loot.map((d) => new LootSite(h.scene, d));
    this.checkpoint = new Checkpoint(h.scene, h.labels, CP.checkpoint.spots, CP.checkpoint.family);
    const el = document.createElement('div');
    el.className = 'event-label cache off';
    h.labels.appendChild(el);
    this.lootLabel = el;
    // Les rues (etat tenu en place dans la sauvegarde) et les bouches de la horde. Les parties d'avant
    // les rues pleines : un secteur deja nettoye le reste, un secteur en cours garde ses abattus.
    this.sectors = new Sectors(CP.sectors, this.city.sectors);
    const seen = h.save().seen;
    if (!seen.includes('rues-v2')) {
      seen.push('rues-v2');
      this.sectors.migrate();
    }
    this.mouths = new Mouths(h.scene, h.labels, CP.mouths, CP.seals, this.city.sealed);
    this.barricades = barricadeModels(CP.sectors);
    for (const d of CP.sectors) {
      const b = this.barricades[d.id];
      b.visible = this.sectors.green(d.id);
      h.scene.add(b);
    }
    h.horde.onKill = (z) => this.onKill(z);
    h.horde.spawnPick = (p) => this.spawnPick(p);
    // Le courant : flaques de lumiere, tetes des mats, reservoir de bidons ; les zombies ralentissent
    // dans les flaques allumees.
    this.gen = new Generator(h.scene, { at: CP.generator, tank: CP.tank, pools: [...CP.lights], masts: CP.masts, lampHeads: refugeLampHeads() });
    h.horde.slow = (x, z) => this.gen.slow(x, z);
    // Les terrains : leurs etats et collisions sont tenus par main.ts (applyRefugeRuins), d'apres save.city.lots.
    this.lots = CP.lots.map((d) => new RuinLot(d, [], [], []));
    for (const l of this.lots) this.lotWork.set(l, l.def.spots.map((sp) => new LotWork(l, sp, this)));
    this.crowd = new ResidentCrowd(h.scene);
    this.workRings = new WorkRings(h.scene, 16);
  }

  private get city(): CitySave {
    const s = this.h.save();
    return (s.city ??= { v: 1, jams: {}, lots: {}, sectors: {}, sealed: [], power: { fuel: 0 }, pop: { families: 0, residents: 0, familyDay: 0 }, loot: {}, lootAt: {}, dropDay: 0 });
  }

  sectorGreen(id: SectorId | null): boolean {
    return id === null || this.city.sectors[id]?.green === true;
  }

  /** Noeud ouvert : sa zone est ouverte et sa rue tenue (ou hors des rues) ; les gravats, avec le chantier de demolition. */
  nodeOpen(n: SalvageNode): boolean {
    if (n.kind === 'rubble' && !this.h.isBuilt('quarry')) return false;
    return this.h.zoneOpen(n.def.zone) && this.sectorGreen(n.def.sector);
  }

  // ---------------------------------------------------------------- chargement, sauvegarde

  /** Reprend l'etat sauvegarde (bouchons) ; un passage deja ouvert a son bouchon demonte. */
  restore(): void {
    for (const j of this.jams) j.restore(this.h.isBuilt(j.def.opens) ? [] : this.city.jams[j.def.id]);
    this.syncNodes();
    // Le groupe : ce qui tient dans le moteur, le reste en bidons sur la pile du reservoir.
    this.syncPower();
    const total = Math.max(0, Number.isFinite(this.city.power.fuel) ? this.city.power.fuel : 0);
    const g = this.gen;
    g.fuel = Math.min(total, g.cap);
    for (let left = Math.floor(total - g.fuel + 1e-6); left > 0 && g.tank.count < g.tank.cap; left--) g.tank.add('fuel');
    for (const l of this.lots) l.restore(this.city.lots[l.def.id]);
    this.syncLots();
    this.crowd.setCount(this.city.pop.residents);
  }

  persist(): void {
    for (const j of this.jams) this.city.jams[j.def.id] = j.state();
    // Carburant : moteur + pile + bidons en vol (ils arriveront).
    this.city.power.fuel = Math.round((this.gen.fuel + this.gen.tank.count + this.tankPending) * 100) / 100;
    for (const l of this.lots) if (l.hitsLeft < l.def.hits) this.city.lots[l.def.id] = l.hitsLeft;
  }

  /** Au retour d'une absence : tout a repousse. */
  catchUp(gap: number): void {
    if (gap >= 60) this.salvage.refillAll();
  }

  // ---------------------------------------------------------------- cibles des objectifs

  /**
   * Sac plein, quand la cible voudrait qu'on prenne quelque chose au depot : d'abord le vider
   * (meme regle que pour les noeuds ; on reste au dechargement tant qu'il y a a y poser).
   */
  unloadAim(): P2 {
    if (this.h.freeSpace() <= 0) return (this.unloading = this.unloadTarget());
    return this.unloading ?? this.h.reserve.zone;
  }

  /** Le rond orange (ou l'on se tient) du noeud ouvert le plus proche de (x, z) avec au moins une unite. */
  nearestNode(kind: SalvageKind, x: number, z: number, notZone?: Zone): P2 | null {
    // Sac plein : d'abord le vider (le noeud ne donnerait rien) ; on y reste tant qu'il y a a poser.
    if (this.h.freeSpace() <= 0) return (this.unloading = this.unloadTarget());
    if (this.unloading) {
      const u = this.unloading;
      if (this.h.near(u.x, u.z, 1.6) && this.unloadUseful(u)) return u;
      this.unloading = null;
    }
    let best: SalvageNode | null = null;
    let bd = Infinity;
    for (const n of this.salvage.nodes) {
      if (n.kind !== kind || n.amount < 1 || !this.nodeOpen(n) || (notZone !== undefined && n.def.zone === notZone)) continue;
      const d = Math.hypot(n.stand.x - x, n.stand.z - z);
      if (d < bd) { bd = d; best = n; }
    }
    // Tout est vide : le plus proche quand meme (on y attend que ca repousse).
    if (!best) {
      for (const n of this.salvage.nodes) {
        if (n.kind !== kind || !this.nodeOpen(n) || (notZone !== undefined && n.def.zone === notZone)) continue;
        const d = Math.hypot(n.stand.x - x, n.stand.z - z);
        if (d < bd) { bd = d; best = n; }
      }
    }
    this.aim(best, null, null);
    return best?.ring ?? null;
  }

  /** Retient ce que l'objectif vise : son rond se montre meme de loin, avec son etiquette. */
  private aim(node: SalvageNode | null, jam: Jam | null, lot: RuinLot | null): void {
    this.aimNode = node;
    this.aimJam = jam;
    this.aimLot = lot;
    this.aimT = this.clock;
  }

  /**
   * Ou vider un sac plein : au depot ; depot plein, a l'atelier (fil de fer) ou a la fonderie
   * (ferraille) qui en font quelque chose, sinon au comptoir (ce qui se vend).
   */
  /** Ce que le sac peut encore poser a cet endroit de dechargement. */
  private unloadUseful(u: P2): boolean {
    const h = this.h;
    const m = h.machines;
    const bag = h.player.stack;
    if (u === h.reserve.zone) return bag.count > 0 && h.reserveRoom();
    if (u === m.saw.input) return bag.has('wire') && h.pileRoom(m.saw, m.saw.input) > 0;
    if (u === m.forge.input) return bag.has('scrap') && h.pileRoom(m.forge, m.forge.input) > 0;
    // Au comptoir : ce qui se vend, ou en dernier recours un materiau qui a un prix (on le vend en
    // restant immobile, le comptoir le dit) ; sinon sac plein et depot plein ne menent nulle part.
    return bag.slots.some((sl) => ITEMS[sl.type].price > 0 && h.shelfRoom(sl.type) > 0);
  }

  private unloadTarget(): P2 {
    const h = this.h;
    if (h.reserveRoom()) return h.reserve.zone;
    const m = h.machines;
    const bag = h.player.stack;
    if (m.saw.built && bag.has('wire') && h.pileRoom(m.saw, m.saw.input) > 0) return m.saw.input;
    if (m.forge.built && bag.has('scrap') && h.pileRoom(m.forge, m.forge.input) > 0) return m.forge.input;
    for (const sl of bag.slots) if (ITEMS[sl.type].price > 0 && h.sellable(sl.type) && h.shelfRoom(sl.type) > 0) return L.shelf;
    for (const sl of bag.slots) if (ITEMS[sl.type].price > 0 && h.shelfRoom(sl.type) > 0) return L.shelf;
    return h.reserve.zone;
  }

  /** Le rond de la premiere voiture encore coincee du bouchon, dans l'ordre de la liste. */
  jamTarget(id: JamDef['id']): P2 | null {
    const j = this.jams.find((x) => x.def.id === id);
    if (!j) return null;
    this.aim(null, j, null);
    // La derniere voiture s'affaisse : on garde sa place jusqu'a l'ouverture du passage.
    return j.next()?.ring ?? (this.h.isBuilt(j.def.opens) ? null : j.cars[j.cars.length - 1]!.ring);
  }

  // ---------------------------------------------------------------- interaction du joueur

  interact(dt: number, settled: boolean): void {
    const h = this.h;
    const p = h.player.position;
    this.actClock -= dt;
    this.fullClock -= dt;
    this.dropClock -= dt;
    this.feedTank(settled);
    this.interactLoot(dt, settled);
    if (h.aiming()) return;
    // Une place de demolition d'un terrain ouvert : la masse.
    let lot: RuinLot | null = null;
    let spot: P2 | null = null;
    for (const l of this.lots) {
      if (!l.active || l.cleared) continue;
      for (const sp of l.def.spots) if (Math.hypot(sp.x - p.x, sp.z - p.z) <= LOT_R) { lot = l; spot = sp; break; }
      if (lot) break;
    }
    if (lot && spot) {
      const f = lotFace(lot, spot);
      h.player.setTool('sledge');
      h.player.faceTowards(f.x, f.z, dt);
      if (this.actClock <= 0 && h.player.strike()) {
        this.actClock = LOT_INTERVAL * (1 - 0.12 * h.axe());
        const l = lot;
        const sp = spot;
        setTimeout(() => this.hitLot(l, sp, null), 140);
      }
      return;
    }
    // Une voiture d'un bouchon a portee (on frappe a travers la porte fermee), sinon un noeud.
    let jam: Jam | null = null;
    let car: JamWreck | null = null;
    for (const j of this.jams) {
      // A 3,2 m de l'ancrage, ou dans le rond orange de sa place debout.
      let c = j.nearest(p.x, p.z, 3.2);
      if (!c) for (const k of j.cars) if (k.state === 'stuck' && Math.hypot(k.ring.x - p.x, k.ring.z - p.z) <= STAND_R) { c = k; break; }
      if (c && (!car || Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(car.x - p.x, car.z - p.z))) { car = c; jam = j; }
    }
    let node: SalvageNode | null = null;
    if (!car) {
      let bd = Infinity;
      for (const n of this.salvage.nodes) {
        if (n.amount < 1 || !this.nodeOpen(n) || !n.reaches(p.x, p.z)) continue;
        const d = n.dist(p.x, p.z);
        if (d < bd) { bd = d; node = n; }
      }
      if (node && h.freeSpace() <= 0) {
        if (this.fullClock <= 0) {
          this.fullClock = 6;
          h.toast('🎒 Sac plein ! Va vider ton chargement');
        }
        node = null;
      }
    }
    if (car && jam) {
      h.player.setTool('hammer');
      h.player.faceTowards(car.x, car.z, dt);
      if (this.actClock <= 0 && h.player.strike()) {
        this.actClock = JAM_INTERVAL * (1 - 0.12 * h.axe());
        const j = jam;
        const c = car;
        setTimeout(() => this.hitCar(j, c, true), 140);
      }
    } else if (node) {
      const n = node;
      h.player.setTool(TOOL[n.tool]);
      h.player.faceTowards(n.x, n.z, dt);
      const interval = n.interval * (SWING[n.tool] ? 1 - 0.12 * h.axe() : 1);
      if (this.actClock <= 0) {
        if (SWING[n.tool]) {
          if (h.player.strike()) {
            this.actClock = interval;
            setTimeout(() => this.takeFrom(n), 140);
          }
        } else {
          this.actClock = interval;
          this.takeFrom(n);
        }
      }
    }
  }

  /** Bidons poses par le joueur sur la pile du reservoir (groupe bati). */
  private feedTank(settled: boolean): void {
    const g = this.gen;
    if (!g.built || !settled || this.dropClock > 0 || this.tankRoom() <= 0 || !this.h.near(g.tank.x, g.tank.z, 1.35)) return;
    const item = this.h.player.stack.take((t) => t === 'fuel');
    if (!item) return;
    this.dropClock = 0.08;
    this.putInTank(item.pos);
  }

  /** Places libres sur la pile du reservoir (bidons en vol compris). */
  tankRoom(): number {
    return this.gen.built ? this.gen.tank.cap - this.gen.tank.count - this.tankPending : 0;
  }

  /** Un bidon vole jusqu'a la pile du reservoir ; il compte quand il y est pose. */
  putInTank(from: THREE.Vector3): void {
    const g = this.gen;
    const to = g.tank.slotWorld(g.tank.count + this.tankPending);
    this.tankPending++;
    this.h.fly('fuel', from, to, () => {
      this.tankPending = Math.max(0, this.tankPending - 1);
      g.tank.add('fuel');
      this.h.save().stats.genFuel++;
      sfx.sfxDrop(g.tank.count);
    });
  }

  /**
   * Un coup de masse sur un terrain en ruine (le joueur, ou Hugo s'il est donne) : 🪨, ➰ ou 🪚
   * au sac (au depot s'il est plein ; dans les bras de Hugo), poussiere, et l'etat suivant des ruines.
   */
  hitLot(lot: RuinLot, spot: P2, helper: Helper | null): void {
    const h = this.h;
    if (!lot.active || lot.cleared) return;
    const before = lotStage(lot.hitsLeft, lot.def.hits);
    lot.nearestSpot(spot.x, spot.z);
    const item = lot.hit(Math.random);
    if (!item) return;
    const c = this.city;
    c.lots[lot.def.id] = lot.hitsLeft;
    h.save().stats.demolish++;
    const f = lotFace(lot, spot);
    const at = this.v.set(f.x, 0.9, f.z);
    const after = lotStage(lot.hitsLeft, lot.def.hits);
    sfx.sfxClang();
    h.particles.burst(at, SPARKS.rubble, after !== before ? 30 : 8, { speed: after !== before ? 5 : 3.5, up: 3, size: after !== before ? 0.3 : 0.12, life: after !== before ? 1 : 0.5 });
    if (helper) helper.stack.add(item);
    else {
      h.buzz(12);
      const from = new THREE.Vector3(f.x, 1.0, f.z);
      if (h.freeSpace() > 0) h.giveToPlayer(item, from);
      else h.putInReserve(item, from);
    }
    if (after !== before) {
      // Un pan tombe : grosse poussiere, les ruines changent d'etat.
      if (!helper || Math.hypot(h.player.position.x - f.x, h.player.position.z - f.z) < 14) h.shake(0.15);
      h.refreshLots();
    }
    if (lot.cleared) {
      sfx.sfxBuild();
      h.toast(lot.def.id === 'east' ? '🏚️ Les ruines de l’est sont rasées : le Refuge peut s’agrandir (🏰)' : '🏚️ Les ruines de l’ouest sont rasées : le Refuge peut s’agrandir (🏰)');
      h.renderObjective();
      h.persist();
    }
  }

  /** Un coup sur un noeud : un objet vole vers le sac. */
  private takeFrom(n: SalvageNode): void {
    const h = this.h;
    if (h.freeSpace() <= 0 || !n.hit()) return;
    if (n.tool === 'siphon' || n.tool === 'hand') sfx.sfxPickup(3); else sfx.sfxClang();
    h.buzz(12);
    const at = new THREE.Vector3(n.x, n.kind === 'pole' ? 0.4 : 1.0, n.z);
    this.spark(n.kind, n.x, n.z, 10);
    const stat = STAT[n.item];
    h.giveToPlayer(n.item, at, () => { if (stat) h.save().stats[stat]++; });
  }

  spark(kind: SalvageKind, x: number, z: number, count: number): void {
    this.h.particles.burst(this.v.set(x, kind === 'pole' || kind === 'pallet' ? 0.5 : 1.0, z), SPARKS[kind], count, { speed: 3.5, up: 3, size: 0.09, life: 0.45 });
  }

  /**
   * Un coup sur une voiture (joueur ou ferrailleur). Quand elle se decroche : la prime de
   * ferraille (au sac du joueur, sinon au depot), et le passage s'ouvre quand tout est degage.
   */
  hitCar(jam: Jam, car: JamWreck, byPlayer: boolean): void {
    const h = this.h;
    if (car.state !== 'stuck') return;
    const broke = car.hit();
    sfx.sfxClang();
    if (byPlayer) h.buzz(14);
    this.h.particles.burst(this.v.set(car.x, 1.1, car.z), SPARKS.wreck, 10, { speed: 4, up: 3, size: 0.09, life: 0.45 });
    this.city.jams[jam.def.id] = jam.state();
    if (!broke) return;
    h.shake(0.18);
    sfx.sfxBuild();
    for (let i = 0; i < jam.def.bonus; i++) {
      const from = new THREE.Vector3(car.x, 1.2 + 0.25 * i, car.z);
      // La prime ne compte pas comme une epave demontee (objectif de la voie express).
      if (byPlayer && h.freeSpace() > 0) h.giveToPlayer('scrap', from);
      else h.putInReserve('scrap', from);
    }
    this.h.particles.burst(this.v.set(car.x, 0.4, car.z), [0xb9a58a, 0x9a8a72], 24, { speed: 4, up: 2, size: 0.25, life: 0.8 });
    if (jam.cleared) h.markBuilt(jam.def.opens);
    else h.persist();
  }

  /** Les fouilles : immobile dans le cercle, la jauge monte ; un etage donne 3 a 5 objets. */
  private interactLoot(dt: number, settled: boolean): void {
    const now = this.h.nowT();
    const c = this.city;
    for (const s of this.sites) {
      const id = s.def.id;
      s.barricaded = !this.sectorGreen(s.def.sector) || !this.h.zoneOpen(s.def.zone);
      const inside = this.h.near(s.x, s.z, LOOT_R);
      const at = (c.lootAt[id] ??= []);
      const res = s.update(dt, settled, inside, at, now, c.loot[id] ?? 0);
      if (res) this.lootFound(s, res);
    }
  }

  private lootFound(s: LootSite, res: LootResult): void {
    const h = this.h;
    const c = this.city;
    const id = s.def.id;
    c.loot[id] = (c.loot[id] ?? 0) + 1;
    h.save().stats.loot++;
    const at = new THREE.Vector3(s.x, 1.0, s.z);
    res.items.forEach((t, i) => {
      const from = at.clone().setY(1.0 + 0.25 * i);
      const stat = t === 'cans' || t === 'meds' || t === 'wire' || t === 'water' ? t : null;
      const count = () => { if (stat) h.save().stats[stat]++; };
      if (h.freeSpace() > 0) h.giveToPlayer(t, from, count);
      else { h.putInReserve(t, from); count(); }
    });
    const coins = res.coins > 0 ? Math.round(res.coins * (20 + 0.05 * h.packCoins())) : 0;
    if (coins) h.grantCoins(coins, at, 8);
    if (res.gems) h.gainGems(res.gems);
    h.particles.burst(at, [0xffd84a, 0xffffff, 0x8be36b], 18, { speed: 4, up: 5, size: 0.13, life: 0.8 });
    sfx.sfxBuild();
    const parts: string[] = [];
    if (res.items.length) parts.push(`${res.items.length} objets`);
    if (coins) parts.push(`${coins} pièces`);
    if (res.gems) parts.push(`${res.gems} 💎`);
    h.toast(`${s.def.icon} ${s.def.name} : étage fouillé${parts.length ? ` · ${parts.join(', ')}` : ''}`);
    // Embuscade : un ou deux rodeurs devalent l'escalier (jamais dans le camp).
    if (res.ambush > 0) this.ambush(s, res.ambush);
    h.persist();
  }

  /** Les rodeurs de l'embuscade sortent a cote de la porte, le long de la facade. */
  private ambush(s: LootSite, n: number): void {
    const d = s.def;
    if (!d.door) return;
    const along = Math.abs(Math.sin(d.door.ry)) > 0.5;
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = s.x + (along ? 0 : side * 1.6);
    const z = s.z + (along ? side * 1.6 : 0);
    this.h.horde.ambush(x, z, n, this.walkerHp());
    this.h.toast('🧟 Des rôdeurs dévalent l’escalier !');
  }

  // ---------------------------------------------------------------- chaque image

  update(dt: number, time = this.clock): void {
    const h = this.h;
    this.clock += dt;
    this.salvage.update(dt);
    for (const j of this.jams) j.update(dt);
    this.mouths.update(dt);
    this.syncClock -= dt;
    if (this.syncClock <= 0) {
      this.syncClock = 0.5;
      this.syncNodes();
      this.syncCheckpoint();
      this.syncStreets();
      this.syncPower();
      this.syncLots();
    }
    // Le groupe : il boit la nuit (et le jour quand la pompe tourne), il tousse quand il n'a plus rien.
    const night = !h.isDay();
    this.pumpT += dt;
    const { coughed } = this.gen.update(dt, night, !night && this.pumpT < 2.5, time);
    if (coughed) h.toast('⛽ Le groupe tousse : plus de carburant !');
    this.crowd.update(dt, RESIDENT_WALK, night);
    this.roam(dt);
  }

  // ---------------------------------------------------------------- le courant

  /** Le groupe suit son chantier, son niveau, l'electrification et le niveau du camp. */
  private syncPower(): void {
    const h = this.h;
    const g = this.gen;
    g.built = h.isBuilt('power');
    g.stage = Math.max(1, Math.min(5, Math.ceil(h.blv('power') / 2)));
    g.elec = h.save().up.elec > 0;
    g.campLv = h.save().campLv;
  }

  /** Lumieres du groupe (t : 0 jour .. 1 nuit noire). */
  setNight(t: number): void {
    this.gen.setNight(t);
  }

  /** La pompe du quai a pompe un bidon d'eau (le groupe tourne avec elle le jour). */
  notePump(): void {
    this.pumpT = 0;
  }

  /** Le jour, avec du courant, la motopompe du quai va une fois et demie plus vite. */
  pumpBoost(): number {
    return this.gen.on && this.h.isDay() ? 1.5 : 1;
  }

  /** Degats des miradors et des soldats sur un zombie (x 1,5 dans une flaque allumee). */
  dmgMul(z: Zombie): number {
    return this.gen.dmgMul(z.root.position.x, z.root.position.z);
  }

  /** La nuit avec du courant : l'equipe travaille dans le camp eclaire. */
  litNight(): boolean {
    return !this.h.isDay() && this.gen.on;
  }

  /** La jauge ⚡ : remplissage (0..1) et nuits que tient le carburant ; null sans groupe. */
  gauge(): { fill: number; nights: number } | null {
    const g = this.gen;
    if (!g.built) return null;
    return { fill: Math.min(1, (g.fuel + g.tank.count) / g.cap), nights: g.nightsLeft(this.h.nightSecs()) };
  }

  /**
   * Cloture electrifiee : a chaque coup d'un zombie sur un troncon, 35 % de chances d'une decharge
   * (recul de 1,5 m, degats 1 + menace / 4, etincelles). Il faut du courant.
   */
  zap(s: Section, z: Zombie): void {
    const h = this.h;
    const g = this.gen;
    if (!g.elec || !g.on || Math.random() >= ELEC_CHANCE) return;
    const q = z.root.position;
    // Le point du troncon le plus proche : le zombie est repousse a l'oppose.
    const sg = s.seg;
    const dx = sg.x2 - sg.x1;
    const dz = sg.z2 - sg.z1;
    const len2 = dx * dx + dz * dz;
    const k = len2 > 0 ? Math.max(0, Math.min(1, ((q.x - sg.x1) * dx + (q.z - sg.z1) * dz) / len2)) : 0;
    const from = this.v.set(sg.x1 + dx * k, 1.1, sg.z1 + dz * k);
    let nx = q.x - from.x;
    let nz = q.z - from.z;
    const n = Math.hypot(nx, nz);
    if (n > 1e-3) { nx /= n; nz /= n; } else { nx = 0; nz = q.z < 0 ? -1 : 1; }
    h.particles.burst(from, [0xcfeeff, 0xffffff, 0x7fc8ff], 14, { speed: 5, up: 3, size: 0.08, life: 0.35 });
    sfx.sfxClang();
    const hit = h.horde.damage(z, 1 + h.threat() / 4, from);
    z.knock.x += nx * ELEC_KNOCK;
    z.knock.z += nz * ELEC_KNOCK;
    if (hit?.killed) {
      h.particles.burst(hit.pos, hit.colors, 20, { speed: 5, up: 5, size: 0.2, life: 1 });
      sfx.sfxSplat();
      h.save().stats.kills++;
    }
  }

  // ---------------------------------------------------------------- les terrains en ruine

  /** Un terrain s'ouvre a la demolition avec son objectif. */
  private syncLots(): void {
    const obj = this.h.save().obj;
    for (const l of this.lots) l.active = obj >= l.def.from;
    // Les bacs a tomates : la ruine a reparer n'apparait qu'avec leur chantier (les autres : rien).
    for (const p of this.h.pads) cityBedRuinLook(p.id, obj >= p.after);
  }

  /** La place de demolition la plus proche du joueur (cible de l'objectif) ; null si rase. */
  lotTarget(id: 'east' | 'west'): P2 | null {
    const l = this.lots.find((x) => x.def.id === id);
    if (!l || l.cleared) return null;
    this.aim(null, null, l);
    const p = this.h.player.position;
    return l.nearestSpot(p.x, p.z);
  }

  // ---------------------------------------------------------------- les familles

  /** Une famille attend au poste de controle (3 ou 4 personnes, une bulle). */
  showFamily(seed: number, html: string): void {
    if (this.familyShown) return;
    this.familyShown = true;
    this.checkpoint.show('family', familyLooks(seed), html);
  }

  hideFamily(): void {
    if (!this.familyShown) return;
    this.familyShown = false;
    this.checkpoint.hide('family');
  }

  /** Les residents du Refuge (6 montres au plus). */
  setResidents(n: number): void {
    this.crowd.setCount(n);
  }

  // ---------------------------------------------------------------- les rues

  /**
   * Barricades des secteurs verts ; de jour, chaque secteur actif a ses meutes dehors (au plus `live`).
   * Rue vide (lever du jour, chargement, secteur qui s'ouvre) : toutes les meutes d'un coup ; sinon les
   * renforts arrivent un a un par une maison loin du joueur, jamais sous son nez.
   */
  private syncStreets(): void {
    const h = this.h;
    for (const d of CP.sectors) this.barricades[d.id].visible = this.sectors.green(d.id);
    if (!h.isDay()) return;
    const obj = h.save().obj;
    for (const d of CP.sectors) {
      const live = h.horde.walkersOf(d.id);
      const want = this.sectors.wanted(d.id, obj) - live;
      if (want <= 0) continue;
      if (live === 0) {
        for (let i = 0; i < want; i++) this.spawnSectorWalker(d, i, FILL_FAR);
      } else if (this.clock >= (this.refillAt.get(d.id) ?? 0) && this.spawnSectorWalker(d, live, REFILL_FAR)) {
        this.refillAt.set(d.id, this.clock + REFILL);
      }
    }
  }

  /**
   * Un rodeur sort pres de la maison la moins occupee (la plus loin a egalite) a au moins `far` m du
   * joueur ; son genre suit le rang `i` parmi ceux qui sortent (abattus + dehors). Faux si aucune.
   */
  private spawnSectorWalker(d: SectorDef, i: number, far: number): boolean {
    const h = this.h;
    const p = h.player.position;
    let home: P2 | null = null;
    let fewest = Infinity;
    let farthest = -1;
    for (const hm of d.homes) {
      const dist = Math.hypot(hm.x - p.x, hm.z - p.z);
      if (dist < far) continue;
      const n = h.horde.walkersOf(d.id, hm);
      if (n < fewest || (n === fewest && dist > farthest)) { fewest = n; farthest = dist; home = hm; }
    }
    if (!home) return false;
    const a = Math.random() * Math.PI * 2;
    const r = 0.6 + Math.random() * 1.4;
    const kind = this.sectors.kindAt(d.id, this.sectors.killed(d.id) + i);
    return !!h.horde.spawnWalker(home.x + Math.cos(a) * r, home.z + Math.sin(a) * r, home, d.id, d.rects, this.walkerHp(), kind);
  }

  private walkerHp(): number {
    return 1 + Math.floor(this.h.threat() / 4);
  }

  /**
   * Un zombie abattu : un rodeur de secteur fait avancer sa rue ; un sur quatre lache un objet de sa
   * rue ; le dernier vaut une prime (pieces et 💎), avant le checkpoint.
   */
  private onKill(z: Zombie): void {
    if (!z.day) return;
    const h = this.h;
    h.save().stats.walkers++;
    if (z.sector) {
      const d = this.sectors.def(z.sector);
      const at = z.root.position.clone().setY(1.1);
      if (this.sectors.onKill(z.sector)) this.streetCleared(d, at);
      else if (Math.random() < DROP_CHANCE && h.freeSpace() > 0) h.giveToPlayer(d.drops[Math.floor(Math.random() * d.drops.length)]!, at);
    }
    h.renderObjective();
    h.persist();
  }

  /** Le dernier rodeur d'une rue est tombe : la prime, puis le checkpoint a poser. */
  private streetCleared(d: SectorDef, at: THREE.Vector3): void {
    const h = this.h;
    h.grantCoins(d.bonus.coins, at, 12);
    h.gainGems(d.bonus.gems);
    h.particles.burst(at, [0xffd84a, 0xffffff, 0x8be36b], 30, { speed: 5, up: 6, size: 0.15, life: 1.0 });
    sfx.sfxVictory();
    h.toast(`🧟 ${d.name} : plus un rôdeur debout ! +${d.bonus.coins} pièces, +${d.bonus.gems} 💎 · pose le checkpoint 🚧`);
  }

  // ---------------------------------------------------------------- les rodeurs du dehors

  /**
   * De jour, hors du Refuge et des rues rouges (des l'objectif 24) : une meute vient chercher le joueur
   * la ou il travaille (voir ROAM_*). Elle sort hors champ, sur les cotes, et l'alerte ⚠️ la montre.
   */
  private roam(dt: number): void {
    const h = this.h;
    const p = h.player.position;
    if (this.roamHome) {
      // Meute semee (ou toute abattue) : on en attend une autre.
      const left = h.horde.walkersOf(null, this.roamHome);
      if (left === 0) this.roamHome = null;
      else if (insideCamp(p.x, p.z) || Math.hypot(this.roamHome.x - p.x, this.roamHome.z - p.z) > ROAM_LOST) {
        h.horde.sink(this.roamHome);
        this.roamHome = null;
      } else return;
    }
    if (!h.isDay() || h.save().obj < ROAM_FROM || insideCamp(p.x, p.z) || this.sectors.redAt(p.x, p.z)) return;
    this.roamT -= dt;
    if (this.roamT > 0) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const a = this.roamSpot(p, side);
    if (!a) return;
    this.roamT = ROAM_EVERY + Math.random() * ROAM_JITTER;
    const threat = h.threat();
    const n = Math.min(8, 3 + Math.floor(threat / 5));
    const runners = threat < 12 ? 0 : Math.min(3, 1 + Math.floor((threat - 12) / 4));
    // Des 4 rodeurs, la meute se partage des deux cotes : le tir ne couvre qu'un flanc a la fois.
    const b = n >= 4 ? this.roamSpot(p, -side) : null;
    const nA = b ? Math.ceil(n / 2) : n;
    const rA = b ? Math.ceil(runners / 2) : runners;
    const pts = b ? [a, b, p] : [a, p];
    const rect: Box = {
      x0: Math.min(...pts.map((q) => q.x)) - 8, x1: Math.max(...pts.map((q) => q.x)) + 8,
      z0: Math.min(...pts.map((q) => q.z)) - 8, z1: Math.max(...pts.map((q) => q.z)) + 8,
    };
    const hp = this.walkerHp();
    const home = h.horde.ambush(a.x, a.z, nA, hp, rect, rA);
    h.warn('roam', a.x, 1.8, a.z);
    if (b) {
      h.horde.ambush(b.x, b.z, n - nA, hp, rect, runners - rA, home);
      h.warn('roam2', b.x, 1.8, b.z);
    }
    this.roamHome = home;
    h.toast('🧟 Des rôdeurs t’ont repéré !');
  }

  /** Ou sort la meute du dehors : a 8,5-9,5 m du joueur, sur ce cote (hors champ : l'ecran montre 7 m de chaque cote), hors des murs et des blocs. */
  private roamSpot(p: THREE.Vector3, side: number): P2 | null {
    const h = this.h;
    for (let k = 0; k < 10; k++) {
      const a = side * (Math.PI / 2) + (Math.random() - 0.5) * 0.9;
      const d = 8.5 + Math.random();
      const x = p.x + Math.sin(a) * d;
      const z = p.z + Math.cos(a) * d;
      if (!h.horde.noSpawn(x, z) && !this.sectors.redAt(x, z) && h.reachable(x, z)) return { x, z };
    }
    return null;
  }

  /** Le rodeur de ce secteur le plus proche du joueur (cible de l'objectif), ou null. */
  walkerTarget(id: SectorId): P2 | null {
    const p = this.h.player.position;
    let best: Zombie | null = null;
    let bd = Infinity;
    for (const w of this.h.horde.walkers()) {
      if (w.sector !== id) continue;
      const d = Math.hypot(w.root.position.x - p.x, w.root.position.z - p.z);
      if (d < bd) { bd = d; best = w; }
    }
    if (!best) return null;
    this.target.x = best.root.position.x;
    this.target.z = best.root.position.z;
    return this.target;
  }

  /** Harnais : tous les rodeurs du secteur sont abattus (y compris ceux pas encore sortis). */
  killWalkers(id: SectorId): number {
    const h = this.h;
    const d = this.sectors.def(id);
    let n = 0;
    for (const w of h.horde.walkers()) {
      if (w.sector !== id) continue;
      w.state = 'hidden';
      w.root.visible = false;
      w.day = false;
    }
    while (!this.sectors.cleared(id) && n < d.walkers) {
      this.sectors.onKill(id);
      h.save().stats.walkers++;
      n++;
    }
    h.renderObjective();
    h.persist();
    return n;
  }

  /** Checkpoint pose : le secteur est vert pour toujours (barricades, portes, aides, largages). */
  secure(id: SectorId): void {
    this.sectors.secure(id);
    this.barricades[id].visible = true;
    this.syncNodes();
  }

  /** Une bouche condamnee (lestee, muree...) : elle sort du tirage. */
  seal(g: MouthGroup): void {
    this.mouths.seal(g);
  }

  // ---------------------------------------------------------------- la horde

  /** A la tombee de la nuit : les rodeurs rentrent, le front du soir est tire. */
  nightStart(night: number): string {
    this.h.horde.hideWalkers();
    this.mouths.open(night, this.h.isBuilt('westRoad'));
    this.front = this.mouths.front(night, Math.random, this.h.isBuilt('westRoad'));
    return this.mouths.frontText(this.front);
  }

  /** Les zombies de la nuit sortent des bouches quand le joueur est au camp ; sinon autour de lui. */
  private spawnPick(p: THREE.Vector3): SpawnPick | null {
    if (!insideCamp(p.x, p.z)) return null;
    const m = this.mouths.pick(this.front, this.h.save().day, this.h.isBuilt('westRoad'), Math.random);
    if (m.mouth.lid) this.mouths.lidJump(m.mouth.id);
    this.spawnedAt.set(m.mouth.id, this.clock);
    const out = this.pick;
    out.x = m.x;
    out.z = m.z;
    out.bypass = m.bypass;
    out.id = m.mouth.id;
    return out;
  }

  /** Effectif de la horde (bouches condamnees). */
  countFactor(): number {
    return this.mouths.countFactor();
  }

  /** Un evenement peut-il avoir lieu a cet endroit (voir spotOk). */
  spotOk(p: { x: number; z: number; zone?: Zone }): boolean {
    return spotOk(p, this.h.isBuilt, (id) => this.sectors.green(id));
  }

  /** Les noeuds d'une zone fermee ou d'une rue perdue ne se travaillent pas. */
  private syncNodes(): void {
    for (const n of this.salvage.nodes) n.enabled = this.nodeOpen(n);
  }

  /** Ou attend cette recrue au poste de controle (sa silhouette), ou null. L'aide payee part de la. */
  recruitSpot(id: string): P2 | null {
    for (const [slot, w] of this.waiting) {
      if (w !== id) continue;
      const sp = CP.checkpoint.spots[slot];
      const o = CP.checkpoint.standOffset;
      return sp ? { x: sp.x + o.x, z: sp.z + o.z } : null;
    }
    return null;
  }

  /** Chaque recrue dont la zone est ouverte attend sur sa place du poste de controle. */
  private syncCheckpoint(): void {
    const h = this.h;
    const spots = CP.checkpoint.spots;
    const want = new Map<number, (typeof RECRUITS)[number]>();
    for (const id of RECRUITS) {
      if (h.isBuilt(id) || !h.padShown(id)) continue;
      const pad = h.pads.find((p) => p.id === id);
      if (!pad) continue;
      let slot = 0;
      let bd = Infinity;
      spots.forEach((sp, i) => {
        const d = Math.hypot(sp.x - pad.x, sp.z - pad.z);
        if (d < bd) { bd = d; slot = i; }
      });
      want.set(slot, id);
    }
    for (const [slot, id] of this.waiting) if (want.get(slot) !== id) { this.checkpoint.hide(slot); this.waiting.delete(slot); }
    // Une recrue n'attend que tant que sa zone payante est ouverte : la fiche de la zone la nomme
    // deja (nom, role, prix), pas de bulle en plus qui la recouvrirait.
    for (const [slot, id] of want) {
      if (this.waiting.get(slot) === id) continue;
      this.checkpoint.show(slot, [CITY_CREW_LOOK[id]], '');
      this.waiting.set(slot, id);
    }
  }

  /** Etiquettes : la fouille la plus proche, les bulles du poste de controle. */
  placeLabels(dt: number): void {
    const h = this.h;
    const p = h.player.position;
    const now = h.nowT();
    let best: LootSite | null = null;
    let bd = 9;
    for (const s of this.sites) {
      if (!h.zoneOpen(s.def.zone) || s.asleep) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) {
      const txt = best.gauge > 0 ? `🔍 ${Math.round(best.gauge * 100)} %` : best.label(this.city.lootAt[best.def.id] ?? [], now);
      if (this.lootLabel.textContent !== txt) this.lootLabel.textContent = txt;
      h.placeLabel(this.lootLabel, best.x, 2.0, best.z);
    } else this.lootLabel.classList.add('off');
    this.placeWork(p);
    this.checkpoint.update(dt, h.placeLabel, p);
    // La nuit : « 🧟×n » au-dessus de chaque bouche d'ou ils sortent encore (n : ceux qui en sont
    // sortis et marchent), et sa fleche au bord de l'ecran.
    const active = h.isDay() ? (this.byMouth.clear(), this.byMouth) : h.horde.countByMouth(this.byMouth);
    for (const [id] of active) if (this.clock - (this.spawnedAt.get(id) ?? -99) > 8) active.set(id, 0);
    this.mouths.placeLabels(h.placeLabel, active);
    for (const [id, n] of active) {
      if (n <= 0) continue;
      const m = this.mouthAt.get(id);
      if (m) h.warn(`mouth:${id}`, m.x, 1.6, m.z);
    }
  }

  /**
   * Ou l'on se tient pour travailler : un rond orange (comme les zones, mais pas blanc : ici on ne
   * paie pas). Noeuds ouverts et pas vides et voiture suivante de chaque bouchon, a moins de
   * WORK_NEAR m ou vises par l'objectif ; places de demolition des terrains ouverts. Une etiquette
   * (outil, verbe, ce qui reste) sur le rond que vise l'objectif et sur celui ou l'on est : les
   * autres ronds restent muets, un seul point fort a l'ecran.
   */
  private placeWork(p: THREE.Vector3): void {
    const rings = this.workRings;
    const aimed = this.clock - this.aimT < 0.5;
    let k = 0;
    // Le rond ou l'on est (ou presque), hors objectif : le plus proche (son texte a la fin).
    let hereD = Infinity;
    let here: SalvageNode | Jam | RuinLot | null = null;
    let hereAt: P2 = p;
    let hereR = STAND_R;
    rings.begin();
    for (const n of this.salvage.nodes) {
      if (!n.enabled || n.amount < 1) continue;
      const d = Math.hypot(n.ring.x - p.x, n.ring.z - p.z);
      const aim = aimed && n === this.aimNode;
      if (!aim && d > WORK_NEAR) continue;
      rings.add(n.ring.x, n.ring.z, STAND_R);
      if (aim) k = this.workLabel(k, workText(n), n.ring, STAND_R, p);
      else if (d < STAND_R + 1 && d < hereD) { hereD = d; here = n; hereAt = n.ring; hereR = STAND_R; }
    }
    for (const j of this.jams) {
      const c = j.next();
      if (!c) continue;
      const d = Math.hypot(c.ring.x - p.x, c.ring.z - p.z);
      const aim = aimed && j === this.aimJam;
      if (!aim && d > WORK_NEAR) continue;
      rings.add(c.ring.x, c.ring.z, STAND_R);
      if (aim) k = this.workLabel(k, workText(j), c.ring, STAND_R, p);
      else if (d < STAND_R + 1 && d < hereD) { hereD = d; here = j; hereAt = c.ring; hereR = STAND_R; }
    }
    for (const l of this.lots) {
      if (!l.open) continue;
      let spot = l.def.spots[0]!;
      let sd = Infinity;
      for (const sp of l.def.spots) {
        rings.add(sp.x, sp.z, LOT_RING);
        const d = Math.hypot(sp.x - p.x, sp.z - p.z);
        if (d < sd) { sd = d; spot = sp; }
      }
      if (aimed && l === this.aimLot) k = this.workLabel(k, workText(l), spot, LOT_RING, p);
      else if (sd < LOT_RING + 1 && sd < hereD) { hereD = sd; here = l; hereAt = spot; hereR = LOT_RING; }
    }
    rings.end();
    if (here) k = this.workLabel(k, workText(here), hereAt, hereR, p);
    for (let i = k; i < this.workLabels.length; i++) this.workLabels[i]!.classList.add('off');
  }

  /**
   * L'etiquette numero k, jamais sur le joueur : dans le rond, au-dessus de sa tete (comme la jauge
   * de fouille) ; sinon contre le bord du rond oppose a lui (au nord comme les zones, au sud s'il
   * arrive du nord). Renvoie k + 1.
   */
  private workLabel(k: number, text: string, at: P2, r: number, p: THREE.Vector3): number {
    let el = this.workLabels[k];
    if (!el) {
      el = document.createElement('div');
      el.className = 'event-label work off';
      this.h.labels.appendChild(el);
      this.workLabels.push(el);
    }
    if (el.textContent !== text) el.textContent = text;
    if (Math.hypot(p.x - at.x, p.z - at.z) < r) this.h.placeLabel(el, at.x, WORK_LABEL_Y, at.z);
    else {
      const z = p.z < at.z ? at.z + r + LABEL_DEPTH + LABEL_GAP : at.z - r;
      this.h.placeLabel(el, at.x + cacheNudge(at.x, z), 0.3, z);
    }
    return k + 1;
  }

  // ---------------------------------------------------------------- l'equipe

  /** Le bouchon de l'objectif en cours, s'il reste une voiture coincee. */
  jamWanted(): Jam | null {
    const id = JAM_OF_OBJ[this.h.save().obj];
    if (!id) return null;
    const j = this.jams.find((x) => x.def.id === id);
    return j && j.next() ? j : null;
  }

  /**
   * La prochaine tache du demolisseur (palettes, puis gravats une fois le chantier ouvert) ou
   * du ferrailleur (le bouchon de l'objectif en cours a mi-cadence, sinon epaves et poteaux).
   */
  work(helper: Helper): HelperWork | null {
    const h = this.h;
    const q = helper.human.root.position;
    if (helper.job === 'scav') {
      const j = this.jamWanted();
      const c = j?.next();
      if (c && h.reachable(c.stand.x, c.stand.z)) return this.carWork.get(c) ?? null;
    }
    // Hugo vient abattre les ruines du Refuge des qu'un terrain est ouvert (pas la place du joueur).
    if (helper.job === 'lumber') {
      const pp = h.player.position;
      let best: LotWork | null = null;
      let bd = Infinity;
      for (const l of this.lots) {
        if (!l.active || l.cleared) continue;
        for (const w of this.lotWork.get(l) ?? []) {
          if (!h.reachable(w.stand.x, w.stand.z) || Math.hypot(w.stand.x - pp.x, w.stand.z - pp.z) < 1.2) continue;
          const d = Math.hypot(w.stand.x - q.x, w.stand.z - q.z);
          if (d < bd) { bd = d; best = w; }
        }
      }
      if (best) return best;
    }
    const kinds: SalvageKind[] = helper.job === 'scav' ? ['wreck', 'pole'] : h.isBuilt('quarry') ? ['rubble', 'pallet'] : ['pallet'];
    for (const kind of kinds) {
      let best: SalvageNode | null = null;
      let bd = Infinity;
      for (const n of this.salvage.nodes) {
        if (n.kind !== kind || n.amount < 2 || !this.nodeOpen(n) || !h.reachable(n.stand.x, n.stand.z)) continue;
        const d = Math.hypot(n.stand.x - q.x, n.stand.z - q.z);
        if (d < bd) { bd = d; best = n; }
      }
      if (best) return this.nodeWork.get(best) ?? null;
    }
    return null;
  }

  /** Ou le porteur pose un objet : la machine qui le transforme, le depot (produits finis), le comptoir. */
  porterDrop(t: ItemType): { at: { x: number; z: number }; put: (t: ItemType, from: THREE.Vector3) => void } | null {
    const h = this.h;
    const m = h.machines;
    // Le porteur fait le plein du groupe electrogene.
    if (t === 'fuel' && this.tankRoom() > 0) return { at: CP.tank, put: (_x, from) => this.putInTank(from) };
    const conv = t === 'wire' ? m.saw : FOOD.includes(t) || t === 'water' ? m.cook : t === 'scrap' ? m.forge : t === 'stone' ? m.brick : null;
    if (conv && conv.built) {
      const pile = conv.pileFor(t);
      if (pile && h.pileRoom(conv, pile) > 0) return { at: pile, put: (x, from) => h.putInPile(conv, pile, x, from) };
    }
    // Grillage, parpaings, acier, fil de fer : des materiaux qui ne se vendent pas, au depot.
    if (ITEMS[t].price <= 0) return h.reserveRoom() ? { at: h.reserve.zone, put: (x, from) => h.putInReserve(x, from) } : null;
    if (h.shelfRoom(t) > 0) return { at: L.shelf, put: (x, from) => h.putOnShelf(x, from) };
    return null;
  }

  /** Ce que le porteur peut sortir du depot : il sait ou le poser (et pas un materiau attendu). */
  private usable(t: ItemType): boolean {
    if (!(CITY_PORTABLE as ItemType[]).includes(t) || !this.h.sellable(t)) return false;
    const m = this.h.machines;
    // Le fil de fer ne sort que pour l'atelier (au depot sinon, il y reviendrait).
    if (t === 'wire') return m.saw.built && this.h.pileRoom(m.saw, m.saw.input) > 0;
    return this.porterDrop(t) !== null;
  }

  reserveCount(): number {
    // Une machine dont la sortie s'entasse passe avant le depot (sinon les rations n'en sortent jamais).
    const m = this.h.machines;
    for (const c of [m.cook, m.saw, m.forge, m.brick]) if (c.built && c.output.count >= 6 && this.outputs().length > 0) return 0;
    let n = 0;
    for (const [t, c] of this.h.reserve.counts) if (c > 0 && this.usable(t)) n += c;
    return n;
  }

  /** Le porteur equilibre d'abord la cantine (vivres et eau), puis prend ce qui sert. */
  reserveTake(): ItemType | null {
    const h = this.h;
    const cook = h.machines.cook;
    if (cook.built && cook.input2) {
      const wantWater = cook.input2.count < cook.input.count;
      const first = h.reserve.take((t) => (wantWater ? t === 'water' : FOOD.includes(t)) && this.usable(t));
      if (first) return first;
    }
    return h.reserve.take((t) => this.usable(t));
  }

  /** Les productions finies : rations au comptoir, grillage, acier et parpaings au depot. */
  outputs(): { at: { x: number; z: number }; take: () => { type: ItemType; pos: THREE.Vector3 } | null }[] {
    const h = this.h;
    const m = h.machines;
    const out: { at: { x: number; z: number }; take: () => { type: ItemType; pos: THREE.Vector3 } | null }[] = [];
    for (const c of [m.cook, m.saw, m.forge, m.brick]) {
      if (!c.built || c.output.count <= 0) continue;
      const ok = ITEMS[c.product].price > 0 ? h.shelfRoom(c.product) > 0 && h.sellable(c.product) : h.reserveRoom();
      if (ok) out.push({ at: c.output, take: () => c.output.take() });
    }
    return out;
  }

  // ---------------------------------------------------------------- harnais

  /** save.city et les comptes vivants (noeuds, coups restants, etages a fouiller). */
  state(): Record<string, unknown> {
    const now = this.h.nowT();
    return {
      ...this.city,
      nodes: Object.fromEntries(this.salvage.nodes.map((n) => [n.id, n.amount])),
      jamHits: Object.fromEntries(this.jams.map((j) => [j.def.id, j.cars.map((c) => (c.state === 'stuck' ? c.hitsLeft : 0))])),
      floors: Object.fromEntries(this.sites.map((s) => [s.def.id, s.floorsLeft(this.city.lootAt[s.def.id] ?? [], now)])),
      refill: LOOT_REFILL,
      gen: { built: this.gen.built, on: this.gen.on, fuel: this.gen.fuel, tank: this.gen.tank.count, cap: this.gen.cap, stage: this.gen.stage, elec: this.gen.elec },
      lotHits: Object.fromEntries(this.lots.map((l) => [l.def.id, l.hitsLeft])),
      family: this.familyShown,
    };
  }
}

export function createCityGame(host: CityHost): CityGame {
  return new CityGame(host);
}

export { SALVAGE };
