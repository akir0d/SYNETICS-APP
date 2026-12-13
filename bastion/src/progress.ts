// Progression du camp n°1 : ce qu'on debloque, dans quel ordre, et la sauvegarde.

import type { CitySave } from './city/types';
import { CITY_PADS, CITY_START, CITY_UPGRADES } from './content/city';
import type { ItemType } from './items';
import { L } from './layout';
import { LEVEL } from './level';

const CITY = LEVEL === 'ville';

export type Cost = { coins: number } & Partial<Record<ItemType, number>>;

export interface PadDef {
  id: string;
  name: string;
  icon: string;
  /** Ou se tenir pour payer. */
  x: number;
  z: number;
  /** Le chantier lui-meme, s'il est ailleurs que la zone (effets, guidage). */
  site?: { x: number; z: number };
  cost: Cost;
  /** Index de l'objectif a partir duquel la zone apparait. */
  after: number;
}

const VALLEY_PADS: PadDef[] = [
  // ---- le camp
  { id: 'bed2', name: 'Réparer le potager', icon: '🥕', ...L.pads.bed2, site: L.beds[1]!, cost: { coins: 25 }, after: 3 },
  { id: 'gate', name: 'Dégager la porte nord', icon: '🚪', ...L.pads.gate, site: L.northGate, cost: { coins: 40 }, after: 4 },
  { id: 'bench', name: 'Réparer l’établi', icon: '🔧', ...L.pads.bench, site: L.bench, cost: { coins: 80, log: 8 }, after: 7 },
  { id: 'sawmill', name: 'Remettre la scierie en marche', icon: '🪚', ...L.pads.sawmill, site: L.sawmill, cost: { coins: 180, log: 12 }, after: 8 },
  { id: 'tower', name: 'Relever la tour de guet', icon: '🗼', ...L.pads.tower, site: L.tower, cost: { coins: 400, plank: 10, scrap: 6 }, after: 11 },
  { id: 'bed3', name: 'Réparer le potager', icon: '🍅', ...L.pads.bed3, site: L.beds[2]!, cost: { coins: 300, plank: 6 }, after: 12 },
  { id: 'kitchen', name: 'Remettre la cuisine en état', icon: '🍲', ...L.pads.kitchen, site: L.kitchen, cost: { coins: 550, plank: 12, scrap: 8 }, after: 13 },
  { id: 'shelter', name: 'Retaper l’abri', icon: '🏠', ...L.pads.shelter, site: L.shelter, cost: { coins: 750, plank: 18 }, after: 15 },
  { id: 'farmer', name: 'Fermière', icon: '👩‍🌾', ...L.pads.farmer, cost: { coins: 800, soup: 6 }, after: 16 },
  { id: 'lumber', name: 'Bûcheron', icon: '🧔', ...L.pads.lumber, cost: { coins: 1100, soup: 8 }, after: 18 },
  // Automatisation : facultatifs, ils apparaissent quand la reserve se remplit.
  { id: 'cashier', name: 'Caissière', icon: '👩‍💼', ...L.pads.cashier, cost: { coins: 1500, soup: 10 }, after: 17 },
  { id: 'porter', name: 'Porteur', icon: '🧑‍🌾', ...L.pads.porter, cost: { coins: 2400, soup: 12 }, after: 19 },
  // ---- la ferme
  { id: 'westRoad', name: 'Dégager l’entrée de la ferme', icon: '🚜', ...L.pads.westRoad, site: L.farmGate, cost: { coins: 2000, plank: 16, scrap: 8 }, after: 19 },
  { id: 'field1', name: 'Remettre un champ en culture', icon: '🌾', ...L.pads.field1, site: L.fields[0]!, cost: { coins: 2000, plank: 10 }, after: 20 },
  { id: 'mill', name: 'Restaurer le moulin', icon: '🍞', ...L.pads.mill, site: L.mill, cost: { coins: 3200, plank: 30, scrap: 15 }, after: 22 },
  { id: 'radio', name: 'Réparer l’antenne radio', icon: '📡', ...L.pads.radio, site: L.radio, cost: { coins: 120, log: 10 }, after: 4 },
  { id: 'field2', name: 'Remettre un champ en culture', icon: '🌾', ...L.pads.field2, site: L.fields[1]!, cost: { coins: 2800, plank: 14 }, after: 24 },
  // ---- l'etang
  { id: 'dock', name: 'Réparer le ponton', icon: '🎣', ...L.pads.dock, site: L.dock, cost: { coins: 4000, plank: 24 }, after: 25 },
  { id: 'fisher', name: 'Pêcheur', icon: '🧑‍🦰', ...L.pads.fisher, cost: { coins: 5000, bread: 10 }, after: 28 },
  // ---- la station
  { id: 'eastRoad', name: 'Dégager la route de l’est', icon: '⛽', ...L.pads.eastRoad, site: L.stationGate, cost: { coins: 6800, plank: 10, scrap: 25 }, after: 29 },
  { id: 'scav', name: 'Ferrailleur', icon: '🧑‍🔧', ...L.pads.scav, cost: { coins: 8500, bread: 12, fish: 10 }, after: 32 },
  // ---- la fin
  { id: 'bed4', name: 'Réparer le potager', icon: '🍅', ...L.pads.bed4, site: L.beds[3]!, cost: { coins: 7800, plank: 12 }, after: 33 },
  { id: 'field3', name: 'Remettre un champ en culture', icon: '🌾', ...L.pads.field3, site: L.fields[2]!, cost: { coins: 9000, plank: 18 }, after: 34 },
  // ---- materiaux : pierre et metal
  { id: 'quarry', name: 'Ouvrir la carrière', icon: '⛏️', ...L.pads.quarry, site: L.quarryShed, cost: { coins: 11000, plank: 30, scrap: 10 }, after: 35 },
  { id: 'brickworks', name: 'Bâtir la fonderie de pierre', icon: '🧱', ...L.pads.brickworks, site: L.brickworks, cost: { coins: 6000, stone: 60, plank: 30 }, after: 37 },
  { id: 'foundry', name: 'Restaurer la fonderie', icon: '🔥', ...L.pads.foundry, site: L.foundry, cost: { coins: 8500, stone: 60, scrap: 30 }, after: 38 },
  { id: 'bus1', name: 'Bus : moteur', icon: '🔧', ...L.busPad, site: L.bus, cost: { coins: 13500, scrap: 40, metal: 10 }, after: 42 },
  { id: 'bus2', name: 'Bus : carrosserie', icon: '🚌', ...L.busPad, site: L.bus, cost: { coins: 18000, plank: 50, stone: 40, scrap: 20 }, after: 43 },
  { id: 'bus3', name: 'Bus : plein et provisions', icon: '⛽', ...L.busPad, site: L.bus, cost: { coins: 20000, fuel: 20, metal: 20, bread: 20, fish: 20 }, after: 44 },
  // ---- le garage de la ferme et le pick-up blinde (apres le bus : objectifs 45 a 49, ajoutes a la fin)
  { id: 'garage', name: 'Restaurer le garage de la ferme', icon: '🏚️', ...L.garagePad, site: L.garage, cost: { coins: 16000, plank: 40, brick: 30, scrap: 20 }, after: 45 },
  { id: 'truck1', name: 'Pick-up : moteur', icon: '🔧', ...L.garagePad, site: L.garage, cost: { coins: 18000, scrap: 40, metal: 15 }, after: 46 },
  { id: 'truck2', name: 'Pick-up : roues et carrosserie', icon: '🛞', ...L.garagePad, site: L.garage, cost: { coins: 21000, scrap: 30, plank: 20, metal: 15 }, after: 47 },
  { id: 'truck3', name: 'Pick-up : blindage', icon: '🛡️', ...L.garagePad, site: L.garage, cost: { coins: 15000, metal: 70, scrap: 20 }, after: 48 },
  { id: 'truck4', name: 'Pick-up : plein et provisions', icon: '⛽', ...L.garagePad, site: L.garage, cost: { coins: 26000, fuel: 25, bread: 25, fish: 25, soup: 15 }, after: 49 },
];

/** Les chantiers de la carte (la ville a les siens, payes en materiaux de la ville). */
export const PADS: PadDef[] = CITY ? CITY_PADS.map(({ optional: _o, ...p }) => ({ ...p } as PadDef)) : VALLEY_PADS;

/** Objectif a partir duquel les nuits (et les hordes) commencent : apres la palissade. */
export const CYCLE_FROM = 7;

export type UpId = 'bag' | 'boots' | 'axe' | 'gun' | 'health' | 'wall' | 'elec';

export interface UpDef {
  id: UpId; name: string; icon: string; costs: number[]; effect: (lvl: number) => string;
  /** Ville : verrou (niveau minimal d'un batiment). */
  lock?: { id: string; blv: number; text: string };
}

const VALLEY_UPGRADES: UpDef[] = [
  { id: 'bag', name: 'Grand sac', icon: '🎒', costs: [60, 300, 1200, 3500, 9000], effect: (l) => `Porte ${8 + 4 * l} objets` },
  { id: 'boots', name: 'Bottes', icon: '🥾', costs: [150, 900, 3500], effect: (l) => `Vitesse +${12 * l} %` },
  { id: 'axe', name: 'Hache affûtée', icon: '🪓', costs: [120, 600, 2500], effect: (l) => `${3 + l} rondins par arbre, coups plus rapides` },
  { id: 'gun', name: 'Fusil', icon: '🔫', costs: [200, 900, 3000, 8000], effect: (l) => `Dégâts ×${1 + l}, portée ${10 + l} m` },
  { id: 'health', name: 'Trousse de soins', icon: '❤️', costs: [180, 900, 3500], effect: (l) => `${100 + 30 * l} points de vie` },
  { id: 'wall', name: 'Palissade renforcée', icon: '🛡️', costs: [5500, 11000, 20000], effect: (l) => `Murs ${100 + 50 * l} % de solidité` },
];
/** L'etabli de la carte (la ville : sac militaire, rangers, masse, barbeles, electrification). */
export const UPGRADES: UpDef[] = CITY ? CITY_UPGRADES : VALLEY_UPGRADES;

export interface Stats {
  harvested: number; shelved: number; cashed: number; logs: number; planks: number; scrap: number;
  sold: number; earned: number; kills: number; nights: number; repairs: number;
  soup: number; chest: number; wheat: number; bread: number; fish: number; fuel: number;
  stone: number; metal: number;
  // Ville (0 dans la vallee).
  wire: number; mesh: number; cans: number; water: number; meds: number; loot: number; walkers: number;
  genFuel: number; demolish: number;
}

export interface Save {
  /** 2 : objectif « palissade » insere en 6e position, palissade sauvegardee. */
  v: number;
  /** Points de vie de chaque troncon de palissade (absent : etat de depart). */
  walls?: number[];
  coins: number;
  built: string[];
  paid: Record<string, Cost>;
  up: Record<UpId, number>;
  obj: number;
  day: number;
  phase: 'day' | 'night';
  phaseT: number;
  cycle: boolean;
  won: boolean;
  stats: Stats;
  playTime: number;
  lastSeen: number;
  muted: boolean;
  // ---- meta et boutique
  gems: number;
  /** Achats uniques deja faits (sans pub, pack de depart). */
  owned: string[];
  /** Niveaux des batiments (meta.ts, LEVELS). */
  lv: Record<string, number>;
  /** Secondes restantes de chaque boost. */
  boosts: Record<string, number>;
  /** Date (ms) a partir de laquelle le coffre gratuit est pret. */
  chestAt: number;
  quests: { key: string; list: { id: string; base: number; goal: number; claimed: boolean }[] };
  gemAds: { key: string; n: number };
  /** Batiments demolis par les zombies, a reparer. */
  broken: string[];
  /** Ce qui a deja ete paye pour chaque reparation. */
  fixPaid: Record<string, Cost>;
  /** Niveau du camp (tours d'angle, portes renforcees). */
  campLv: number;
  // ---- armes, tenues, evenements, histoire
  weapons: string[];
  weapon: string;
  outfits: string[];
  outfit: string;
  /** Date (ms) a laquelle chaque cache est de nouveau pleine. */
  caches: Record<string, number>;
  rescued: number;
  radio: number[];
  /** Materiau de la palissade : 1 bois simple, 2 pieux, 3 pierre, 4 ferraille, 5 fer fondu. */
  wallTier: number;
  /** Niveau de construction des batiments : 1 bois, 2 pierre, 3 metal. */
  /** Niveau (1 a 10) des batiments qui s'ameliorent eux-memes : potagers, champs, scierie... */
  blv: Record<string, number>;
  /** Niveau (1 a 10) de chaque arme, plafonne par celui de l'armurerie. */
  wlv: Record<string, number>;
  /** Pieces et gemmes d'avant le mode test (rendues quand on le quitte). */
  testBackup?: { coins: number; gems: number };
  bt: Record<string, number>;
  /** Ce qui traine dans le camp : sac, reserve, bacs de l'etal, caisse, machines. */
  stock?: Stock;
  /** Jour de la victoire : ensuite, la menace monte encore doucement. */
  wonDay: number;
  /** Temps de jeu (s) a chaque objectif atteint : pour mesurer le rythme. */
  objT: number[];
  // ---- monetisation (equitable : plafonds par jour, rien d'obligatoire)
  /** Pubs regardees aujourd'hui, par emplacement. */
  ads: { key: string; n: Record<string, number> };
  /** Calendrier de connexion : case atteinte (0..6) et dernier jour reclame. */
  login: { step: number; last: string; total: number };
  /** Jour ou le bonus « 3 quetes » a ete pris. */
  questBonus: string;
  /** Contrats de la Ville : ameliorations permanentes payees en gemmes. */
  contracts: Record<string, number>;
  /** Le premier achat de gemmes est double : deja utilise ? */
  firstBuy: boolean;
  /** Ravitaillement mensuel : fin (ms) et dernier jour reclame. */
  monthly: { until: number; last: string };
  /** Horloge la plus avancee vue : un retour en arriere ne redonne rien. */
  clockHigh: number;
  /** Gains hors ligne pas encore encaisses (gardes si l'appli est fermee avant). */
  pendingOffline?: OfflineReport;
  /** Offres et jalons deja vus ou recompenses. */
  seen: string[];
  // ---- apres la victoire : convois vers la Ville
  convoys: number;
  /** Retour du convoi en cours (ms), 0 sinon. */
  convoyAt: number;
  /** Renommee : +3 % sur les ventes par point (max 20). */
  renown: number;
  // ---- la ferme fortifiee
  /** Palissade de la ferme : 0 aucune (cloture de bois), 1 pieux tailles, 2 pierre. */
  farmLv: number;
  /** Points de vie de chaque troncon de la palissade de la ferme. */
  farmWalls?: number[];
  // ---- chasseurs de prime
  /** Chasseurs recrutes a l'armurerie (dans l'ordre des places) et la zone que chacun defend. */
  hunters: ('camp' | 'farm')[];
  /** Jour dont la nuit est defendue par un chasseur de passage (renfort par pub), 0 sinon. */
  merc: number;
  /** Ville (chapitre 2) : bouchons, terrains, secteurs, bouches, groupe, population, fouilles. */
  city?: CitySave;
}

export interface Stock {
  bag: ItemType[];
  reserve: Partial<Record<ItemType, number>>;
  bins: Partial<Record<ItemType, number>>;
  cash: number;
  conv: Record<string, [ItemType[], ItemType[]]>;
}

export interface OfflineReport {
  /** Secondes comptees (apres plafond). */
  secs: number;
  /** Secondes reelles d'absence. */
  away: number;
  coins: number;
  /** Objets ranges dans la reserve. */
  items: Partial<Record<ItemType, number>>;
  /** Usure de la palissade (points de vie perdus, jamais de breche). */
  wear: number;
  nights: number;
  /** Conseil : ce qui a limite la production. */
  tip: string;
  /** Rendement applique (0..1). */
  eff: number;
}

/** Une sauvegarde par carte (la vallee garde sa cle d'origine). */
export const SAVE_KEYS = { vallee: 'dernier-bastion.vallee.v1', ville: 'dernier-bastion.ville.v3' } as const;
const KEY = SAVE_KEYS[LEVEL];
/** Le profil partage entre les cartes : gemmes, tenues, armes et leurs niveaux, son. */
const PROFILE = 'dernier-bastion.profil.v1';
type Profile = Pick<Save, 'gems' | 'outfits' | 'outfit' | 'weapons' | 'weapon' | 'wlv' | 'muted'>;

function readProfile(): Partial<Profile> | null {
  try {
    const raw = localStorage.getItem(PROFILE);
    return raw ? (JSON.parse(raw) as Partial<Profile>) : null;
  } catch {
    return null;
  }
}

/** Le profil s'impose a la sauvegarde de la carte (il est le meme partout). */
function applyProfile(s: Save): Save {
  const p = readProfile();
  if (!p) return s;
  if (typeof p.gems === 'number') s.gems = p.gems;
  if (Array.isArray(p.outfits)) s.outfits = p.outfits;
  if (typeof p.outfit === 'string') s.outfit = p.outfit;
  if (Array.isArray(p.weapons)) s.weapons = p.weapons;
  if (typeof p.weapon === 'string') s.weapon = p.weapon;
  if (p.wlv && typeof p.wlv === 'object') s.wlv = { ...s.wlv, ...p.wlv };
  if (typeof p.muted === 'boolean') s.muted = p.muted;
  return s;
}

export function freshSave(): Save {
  const s: Save = {
    v: 5, coins: 0, built: [], paid: {}, up: { bag: 0, boots: 0, axe: 0, gun: 0, health: 0, wall: 0, elec: 0 },
    obj: 0, day: 1, phase: 'day', phaseT: 0, cycle: false, won: false,
    stats: { harvested: 0, shelved: 0, cashed: 0, logs: 0, planks: 0, scrap: 0, sold: 0, earned: 0, kills: 0, nights: 0, repairs: 0,
      soup: 0, chest: 0, wheat: 0, bread: 0, fish: 0, fuel: 0, stone: 0, metal: 0,
      wire: 0, mesh: 0, cans: 0, water: 0, meds: 0, loot: 0, walkers: 0, genFuel: 0, demolish: 0 },
    playTime: 0, lastSeen: Date.now(), muted: false,
    gems: 0, owned: [], lv: {}, boosts: {}, chestAt: 0, quests: { key: '', list: [] }, gemAds: { key: '', n: 0 },
    broken: [], fixPaid: {}, campLv: 1,
    weapons: ['rifle'], weapon: 'rifle', outfits: ['base'], outfit: 'base', caches: {}, rescued: 0, radio: [],
    wallTier: 1, bt: {}, blv: {}, wlv: {}, wonDay: 0, objT: [],
    ads: { key: '', n: {} }, login: { step: 0, last: '', total: 0 }, questBonus: '', contracts: {}, firstBuy: false,
    monthly: { until: 0, last: '' }, clockHigh: Date.now(), seen: [], convoys: 0, convoyAt: 0, renown: 0,
    farmLv: 0, hunters: [], merc: 0,
  };
  // Ville : les migrations de la vallee n'ont rien a faire, et la sous-sauvegarde de la ville.
  if (CITY) {
    s.seen = [...CITY_START.seen];
    s.city = CITY_START.city();
  }
  return s;
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Relit la sous-sauvegarde de la ville champ par champ (ce qui est mal forme est oublie). */
function readCity(d: unknown): CitySave {
  const c = CITY_START.city();
  if (!isRec(d)) return c;
  if (isRec(d.jams)) for (const [k, v] of Object.entries(d.jams)) if (Array.isArray(v)) c.jams[k] = v.filter(isNum);
  if (isRec(d.lots)) for (const k of ['east', 'west'] as const) if (isNum(d.lots[k])) c.lots[k] = d.lots[k] as number;
  if (isRec(d.sectors)) {
    for (const k of ['rueHaute', 'centre', 'echangeur'] as const) {
      const v = d.sectors[k];
      if (isRec(v)) c.sectors[k] = { killed: isNum(v.killed) ? v.killed : 0, green: v.green === true };
    }
  }
  if (Array.isArray(d.sealed)) c.sealed = d.sealed.filter((g): g is CitySave['sealed'][number] => ['ramp', 'sewers', 'er', 'metro', 'quay', 'west'].includes(g as string));
  if (isRec(d.power) && isNum(d.power.fuel)) c.power.fuel = d.power.fuel;
  if (isRec(d.pop)) {
    if (isNum(d.pop.families)) c.pop.families = d.pop.families;
    if (isNum(d.pop.residents)) c.pop.residents = d.pop.residents;
    if (isNum(d.pop.familyDay)) c.pop.familyDay = d.pop.familyDay;
  }
  if (isRec(d.loot)) for (const [k, v] of Object.entries(d.loot)) if (isNum(v)) c.loot[k] = v;
  if (isRec(d.lootAt)) for (const [k, v] of Object.entries(d.lootAt)) if (Array.isArray(v) && v.every(isNum)) c.lootAt[k] = v as number[];
  if (isNum(d.dropDay)) c.dropDay = d.dropDay;
  if (d.intro === 'done') c.intro = 'done';
  if (isNum(d.battleKills)) c.battleKills = d.battleKills;
  return c;
}

export function loadSave(): Save {
  const base = freshSave();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return applyProfile(base);
    const d = JSON.parse(raw) as Partial<Save>;
    const s: Save = {
      ...base, ...d,
      up: { ...base.up, ...(d.up ?? {}) },
      stats: { ...base.stats, ...(d.stats ?? {}) },
      paid: d.paid ?? {},
      built: Array.isArray(d.built) ? d.built : [],
      walls: Array.isArray(d.walls) ? d.walls : undefined,
      owned: Array.isArray(d.owned) ? d.owned : [],
      lv: { ...(d.lv ?? {}) },
      boosts: { ...(d.boosts ?? {}) },
      quests: d.quests && Array.isArray(d.quests.list) ? d.quests : base.quests,
      gemAds: d.gemAds ?? base.gemAds,
      broken: Array.isArray(d.broken) ? d.broken : [],
      fixPaid: { ...(d.fixPaid ?? {}) },
      campLv: d.campLv ?? 1,
      weapons: Array.isArray(d.weapons) ? d.weapons : ['rifle'],
      outfits: Array.isArray(d.outfits) ? d.outfits : ['base'],
      caches: { ...(d.caches ?? {}) },
      radio: Array.isArray(d.radio) ? d.radio : [],
      bt: { ...(d.bt ?? {}) },
      blv: { ...(d.blv ?? {}) },
      wlv: { ...(d.wlv ?? {}) },
      objT: Array.isArray(d.objT) ? d.objT : [],
      ads: d.ads && typeof d.ads.n === 'object' ? d.ads : base.ads,
      login: { ...base.login, ...(d.login ?? {}) },
      contracts: { ...(d.contracts ?? {}) },
      monthly: { ...base.monthly, ...(d.monthly ?? {}) },
      seen: Array.isArray(d.seen) ? d.seen : [],
      clockHigh: typeof d.clockHigh === 'number' ? d.clockHigh : Date.now(),
      farmLv: typeof d.farmLv === 'number' ? Math.max(0, Math.min(2, Math.floor(d.farmLv))) : 0,
      farmWalls: Array.isArray(d.farmWalls) ? d.farmWalls : undefined,
      hunters: Array.isArray(d.hunters) ? d.hunters.slice(0, 3).map((z) => (z === 'farm' ? 'farm' : 'camp')) : [],
      merc: typeof d.merc === 'number' ? d.merc : 0,
      // Les parties d'avant les materiaux avaient deja des pieux taillés.
      wallTier: d.wallTier ?? ((d.v ?? 3) < 4 ? 2 : 1),
    };
    // Un nombre abime (null, texte) ferait planter chaque image : il reprend sa valeur neuve.
    for (const k of ['obj', 'coins', 'gems', 'day', 'phaseT', 'playTime'] as const) if (!Number.isFinite(s[k])) s[k] = base[k];
    if (CITY) s.city = readCity(d.city);
    else delete s.city;
    // Version 4 : trois objectifs « agrandir le camp » inseres (avant le pecheur, le ferrailleur, le bus).
    if ((d.v ?? 3) < 5) {
      const o = s.obj + ((d.v ?? 3) < 4 && s.obj >= 33 ? 5 : 0);
      s.obj = o + (o >= 27 ? 1 : 0) + (o >= 30 ? 1 : 0) + (o >= 39 ? 1 : 0);
      s.v = 5;
    }
    // Version 3 : cinq objectifs (carriere, pierre, palissade, fonderie, metal) inseres avant la fin.
    // (v3 -> v4 deja comptee dans le calcul ci-dessus.)
    return applyProfile(s);
  } catch {
    return base;
  }
}

export function writeSave(s: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
    const p: Profile = { gems: s.gems, outfits: s.outfits, outfit: s.outfit, weapons: s.weapons, weapon: s.weapon, wlv: s.wlv, muted: s.muted };
    localStorage.setItem(PROFILE, JSON.stringify(p));
  } catch { /* stockage indisponible */ }
}

export function wipeSave(): void {
  try { localStorage.removeItem(KEY); } catch { /* rien */ }
}

/** Duree d'une nuit (secondes) : elle s'allonge un peu chaque soir. */
export function nightLen(day: number): number {
  return Math.min(100, 50 + 6 * day);
}
/** Le jour dure quatre fois la nuit : le temps de produire, vendre, reparer. */
export function dayLen(day: number): number {
  return 4 * nightLen(day);
}
