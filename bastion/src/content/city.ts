// Contenu du chapitre 2 (la ville) : objets, economie, cloture, batiments, objectifs, radio,
// equipe, soldats, quetes, etabli, textes. Donnees pures : seuls des types viennent des modules
// partages (aucune valeur de main, progress, blevels ou meta : pas de cycle d'import).
// Les tables de la vallee ne bougent pas ; I1 choisit `LEVEL === 'ville' ? CITY_X : VALLEY_X`.
// Aucun mot de la vallee (bois, palissade, reserve, maison...) ne figure ici : regle §5.4.

import type { HumanLook } from '../humans';
import { CP, cityPlan } from '../city/plan';
import type {
  CitySave, CityCost, CityItem, JamDef, MouthGroup, P2, SalvageKind, SectorId, Zone,
} from '../city/types';

const P = cityPlan();
const L = P.L;

// ================================================================== objets

export interface CityItemDef { name: string; icon: string; price: number; h: number }

/** Objets de la ville (bois, ble, pain et poisson gardent leur fiche de la vallee, jamais produits ici). */
export const CITY_ITEMS: Record<CityItem, CityItemDef> = {
  wire: { name: 'Fil de fer', icon: '➰', price: 3, h: 0.14 },
  mesh: { name: 'Grillage', icon: '⛓️', price: 8, h: 0.2 },
  cans: { name: 'Conserves', icon: '🥫', price: 6, h: 0.2 },
  water: { name: 'Eau potable', icon: '💧', price: 6, h: 0.3 },
  meds: { name: 'Médicaments', icon: '💊', price: 0, h: 0.16 },
  scrap: { name: 'Ferraille', icon: '🔩', price: 5, h: 0.22 },
  fuel: { name: 'Carburant', icon: '⛽', price: 10, h: 0.5 },
  plank: { name: 'Planches', icon: '🪚', price: 7, h: 0.15 },
  stone: { name: 'Gravats', icon: '🪨', price: 3, h: 0.24 },
  brick: { name: 'Parpaings', icon: '🧱', price: 0, h: 0.22 },
  metal: { name: 'Acier', icon: '⚙️', price: 18, h: 0.16 },
  carrot: { name: 'Carottes', icon: '🥕', price: 2, h: 0.2 },
  tomato: { name: 'Tomates', icon: '🍅', price: 4, h: 0.24 },
  soup: { name: 'Ration chaude', icon: '🍲', price: 16, h: 0.22 },
};

/** Bacs du comptoir du troc. */
export const CITY_BIN_TYPES: CityItem[] = ['carrot', 'tomato', 'cans', 'water', 'soup', 'wire', 'mesh', 'plank', 'scrap', 'stone', 'metal', 'fuel'];
/** Ordre d'affichage du depot. */
export const CITY_RES_ORDER: CityItem[] = ['wire', 'mesh', 'plank', 'scrap', 'stone', 'brick', 'metal', 'fuel', 'water', 'cans', 'carrot', 'tomato', 'soup', 'meds'];
/** Materiaux (gardes pour les chantiers quand un chantier en a besoin). */
export const CITY_MATERIALS: CityItem[] = ['wire', 'mesh', 'plank', 'scrap', 'stone', 'brick', 'metal', 'fuel'];
/**
 * Ce que le porteur prend au depot (s'il se vend ou s'il va a une machine) ; jamais le grillage,
 * les parpaings, l'acier ni les medicaments.
 */
export const CITY_PORTABLE: CityItem[] = ['carrot', 'tomato', 'cans', 'water', 'wire', 'scrap', 'fuel', 'stone', 'plank', 'soup'];

/** Les produits demandes au comptoir, dans l'ordre d'arrivee. */
export function cityProducts(built: (id: string) => boolean, stat: (k: string) => number): CityItem[] {
  const list: CityItem[] = ['cans', 'carrot'];
  if (stat('scrap') > 0) list.push('scrap');
  if (stat('wire') > 0) list.push('wire');
  if (built('sawmill')) list.push('mesh');
  if (stat('planks') > 0) list.push('plank');
  if (built('dock')) list.push('water');
  if (built('bed3')) list.push('tomato');
  if (built('kitchen')) list.push('soup');
  if (stat('fuel') > 0) list.push('fuel');
  if (built('quarry')) list.push('stone');
  if (built('foundry')) list.push('metal');
  return list;
}

/** Butin des caisses militaires et des largages : tirage dans `base`, + carburant si le supermarche est ouvert, medicaments 1 fois sur 8. */
export const CITY_LOOT_POOL = {
  base: ['scrap', 'plank', 'wire', 'cans', 'scrap'] as CityItem[],
  east: 'fuel' as CityItem,
  rare: 'meds' as CityItem,
  rareChance: 1 / 8,
};
/** Un objet du butin. */
export function cityLootPick(eastOpen: boolean, r: () => number): CityItem {
  if (r() < CITY_LOOT_POOL.rareChance) return CITY_LOOT_POOL.rare;
  const n = CITY_LOOT_POOL.base.length + (eastOpen ? 1 : 0);
  const i = Math.floor(r() * n);
  return CITY_LOOT_POOL.base[i] ?? CITY_LOOT_POOL.east;
}

// ================================================================== machines

/** Les machines de la ville (§2.4) : entree, quantite par produit, produit, periode, seconde pile. */
export const CITY_MACHINES = {
  saw: { in: ['wire'] as CityItem[], per: 2, out: 'mesh' as CityItem, period: 1.8, second: null },
  cook: { in: ['carrot', 'tomato', 'cans'] as CityItem[], per: 1, out: 'soup' as CityItem, period: 2.4, second: { at: CP.waterIn, accepts: ['water'] as CityItem[] } },
  forge: { in: ['scrap'] as CityItem[], per: 2, out: 'metal' as CityItem, period: 3.2, second: null },
  brick: { in: ['stone'] as CityItem[], per: 1, out: 'brick' as CityItem, period: 2.6, second: null },
};
/** Pompage : une unite d'eau toutes les `PUMP_EVERY / fishOf(lv)` s ; x1,5 de jour si le groupe tourne (1 bidon / 120 s de pompage). */
export const CITY_PUMP = { every: 1.6, genMul: 1.5, fuelEvery: 120 };

// ================================================================== cloture

export interface CityWall { name: string; icon: string; item: CityItem; mul: number; cost: CityCost; needs: string[]; why: string }

/** Les six materiaux de l'enceinte du Refuge (carte « Matériaux » de l'etabli). */
export const CITY_WALLS: CityWall[] = [
  { name: 'Grillage de chantier', icon: '🚧', item: 'wire', mul: 1, cost: { coins: 0 }, needs: [], why: '' },
  { name: 'Grillage barbelé', icon: '⛓️', item: 'mesh', mul: 1.8, cost: { coins: 950, mesh: 40 }, needs: ['sawmill'], why: 'Il faut l’atelier de grillage' },
  { name: 'Sacs de gravats', icon: '🪨', item: 'stone', mul: 3, cost: { coins: 4700, stone: 150 }, needs: ['quarry'], why: 'Il faut le chantier de démolition' },
  { name: 'Gabions', icon: '🧺', item: 'stone', mul: 3.6, cost: { coins: 7300, stone: 120, mesh: 40 }, needs: ['quarry'], why: 'Il faut le chantier de démolition' },
  { name: 'Murs en T', icon: '🧱', item: 'brick', mul: 4.2, cost: { coins: 12500, brick: 120, metal: 20 }, needs: ['brickworks', 'foundry'], why: 'Il faut la centrale à béton et la fonderie' },
  { name: 'Rempart d’acier', icon: '⚙️', item: 'metal', mul: 6, cost: { coins: 21000, metal: 80 }, needs: ['foundry'], why: 'Il faut la fonderie' },
];

// ================================================================== niveaux du camp, extensions, tours

export interface CityCampLevel {
  cost: CityCost; title: string; done: string;
  /** Quand la zone 🏰 apparait : terrain en ruine degage, objectif atteint, cour de l'hopital clôturee. */
  show: { lot?: 'east' | 'west'; obj?: number; farmLv?: number } | null;
}
export const CITY_CAMP_LEVELS: CityCampLevel[] = [
  { cost: { coins: 0 }, title: '', done: '', show: null },
  { cost: { coins: 0 }, title: '', done: '', show: null },
  {
    cost: { coins: 5200, plank: 30, mesh: 30 }, title: 'Refuge niv. 2 : camp de réfugiés (est)',
    done: 'Le Refuge s’agrandit ! Chantiers : poste de commandement, 2 tentes', show: { lot: 'east' },
  },
  {
    cost: { coins: 8600, plank: 50, scrap: 30, soup: 20 }, title: 'Refuge niv. 3 : zone de regroupement (ouest)',
    done: 'Le Refuge s’agrandit ! Chantiers : tente de quarantaine, 2 tentes, 3 miradors', show: { lot: 'west' },
  },
  {
    cost: { coins: 10500, stone: 80, metal: 25 }, title: 'Refuge niv. 4 : base avancée',
    done: 'Base avancée : enceinte renforcée ! Chantiers : hangar logistique, 2 tentes', show: { obj: 48 },
  },
  {
    cost: { coins: 31000, brick: 150, metal: 40 }, title: 'Refuge niv. 5 : zone verte (avec l’hôpital)',
    done: 'Zone verte : le Refuge et l’hôpital ne font plus qu’un, derrière une seule enceinte', show: { farmLv: 1 },
  },
];

export interface CityExtDef {
  id: string; name: string; icon: string; lv: number;
  /** Taille du chantier seulement (la collision vient de CP.foot). */
  r: number; cost: CityCost; tone?: number;
  x: number; z: number; pad: P2;
}
const X = L.ext;
/** Les extensions, dans l'ordre (graines de chantier 900 + i). */
export const CITY_EXT: CityExtDef[] = [
  { id: 'armory', name: 'le poste de commandement', icon: '🪖', lv: 2, r: 1.9, cost: { coins: 3200, scrap: 12, mesh: 15 }, ...X.armory },
  { id: 'house1', name: 'une tente', icon: '⛺', lv: 2, r: 1.7, cost: { coins: 1900, plank: 14, mesh: 6 }, tone: 0x6f7a4a, ...X.house1 },
  { id: 'house2', name: 'une tente', icon: '⛺', lv: 2, r: 1.7, cost: { coins: 1900, plank: 14, mesh: 6 }, tone: 0x8a8a5a, ...X.house2 },
  { id: 'infirmary', name: 'la tente de quarantaine', icon: '⚕️', lv: 3, r: 2.0, cost: { coins: 4800, mesh: 12, meds: 6 }, ...X.infirmary },
  { id: 'house3', name: 'une tente', icon: '⛺', lv: 3, r: 1.7, cost: { coins: 3100, plank: 20, scrap: 10 }, tone: 0x5a6e3a, ...X.house3 },
  { id: 'house4', name: 'une tente', icon: '⛺', lv: 3, r: 1.7, cost: { coins: 3100, plank: 20, scrap: 10 }, tone: 0x9a8a62, ...X.house4 },
  { id: 'warehouse', name: 'le hangar logistique', icon: '🏬', lv: 4, r: 2.2, cost: { coins: 8400, stone: 40, metal: 10 }, ...X.warehouse },
  { id: 'house5', name: 'une tente', icon: '⛺', lv: 4, r: 1.7, cost: { coins: 4000, plank: 20, brick: 10 }, tone: 0x7a7f55, ...CP.ext2.house5 },
  { id: 'house6', name: 'une tente', icon: '⛺', lv: 4, r: 1.7, cost: { coins: 4000, plank: 20, brick: 10 }, tone: 0x6a6a48, ...CP.ext2.house6 },
];
/** Teintes des tentes. */
export const CITY_HOUSE_TONE: Record<string, number> = Object.fromEntries(CITY_EXT.filter((e) => e.tone !== undefined).map((e) => [e.id, e.tone!]));
/** Les tentes (pour compter les places libres). */
export const CITY_HOUSES = ['house1', 'house2', 'house3', 'house4', 'house5', 'house6'];
/** Recrues qui ont besoin d'une tente libre (Odile et Karim dorment au dortoir). */
export const CITY_HOUSED = ['scav', 'fisher'];
/** Plafonds de population : familles accueillies, residents. */
export const CITY_POP = { families: 4, residents: 16, shown: 6 };

export const CITY_CORNER_COST: Record<string, CityCost> = {
  towerNE: { coins: 7400, plank: 30, mesh: 20 },
  towerNW: { coins: 8600, plank: 40, scrap: 30 },
  towerSW: { coins: 12600, stone: 60, mesh: 20 },
};
export const CITY_FARM_TOWER_COST: CityCost = { coins: 2800, plank: 15, mesh: 10 };

export interface CityFarmWall { tier: number; cost: CityCost; icon: string; title: string; done: string; ready: 'field1' | 'quarry' }
/** La cloture de la cour de l'hopital ; `ready` : le chantier qui doit etre bati. */
export const CITY_FARM_WALL: CityFarmWall[] = [
  {
    tier: 2, cost: { coins: 3600, mesh: 40, plank: 20 }, icon: '⛓️', title: 'Clôturer l’hôpital : grillage barbelé',
    done: '⛓️ La cour de l’hôpital est clôturée : grillage barbelé, portail fermé la nuit', ready: 'field1',
  },
  {
    tier: 3, cost: { coins: 7400, stone: 100 }, icon: '🪨', title: 'Hôpital : sacs de gravats',
    done: '🪨 L’enceinte de l’hôpital passe aux sacs de gravats', ready: 'quarry',
  },
];

// ================================================================== batiments a niveaux

export type CityKind = 'bed' | 'field' | 'saw' | 'cook' | 'arm' | 'stall' | 'res' | 'shel' | 'quarry' | 'forge' | 'dock' | 'house' | 'brick' | 'tower' | 'power' | 'heli';
export interface CityBDef { id: string; kind: CityKind; name: string; icon: string; base: number }

const CITY_BDEFS: CityBDef[] = [
  { id: 'bed1', kind: 'bed', name: 'Bac de carottes', icon: '🥕', base: 140 },
  { id: 'bed2', kind: 'bed', name: 'Bac de carottes', icon: '🥕', base: 140 },
  { id: 'bed3', kind: 'bed', name: 'Bac de tomates', icon: '🍅', base: 180 },
  { id: 'bed4', kind: 'bed', name: 'Bac de tomates', icon: '🍅', base: 180 },
  { id: 'field1', kind: 'field', name: 'Serre', icon: '🍅', base: 280 },
  { id: 'field2', kind: 'field', name: 'Serre', icon: '🍅', base: 280 },
  { id: 'field3', kind: 'field', name: 'Serre', icon: '🍅', base: 280 },
  { id: 'sawmill', kind: 'saw', name: 'Atelier de grillage', icon: '⛓️', base: 300 },
  { id: 'kitchen', kind: 'cook', name: 'Cantine', icon: '🍲', base: 440 },
  { id: 'armory', kind: 'arm', name: 'Poste de commandement', icon: '🪖', base: 950 },
  { id: 'stall', kind: 'stall', name: 'Comptoir du troc', icon: '🧺', base: 280 },
  { id: 'reserve', kind: 'res', name: 'Dépôt', icon: '📦', base: 360 },
  { id: 'shelter', kind: 'shel', name: 'Dortoir', icon: '⛺', base: 480 },
  { id: 'quarry', kind: 'quarry', name: 'Chantier de démolition', icon: '⛏️', base: 620 },
  { id: 'foundry', kind: 'forge', name: 'Fonderie du centre auto', icon: '🔥', base: 780 },
  { id: 'dock', kind: 'dock', name: 'Station de pompage', icon: '💧', base: 470 },
  { id: 'house1', kind: 'house', name: 'Tente 1', icon: '⛺', base: 420 },
  { id: 'house2', kind: 'house', name: 'Tente 2', icon: '⛺', base: 420 },
  { id: 'house3', kind: 'house', name: 'Tente 3', icon: '⛺', base: 470 },
  { id: 'house4', kind: 'house', name: 'Tente 4', icon: '⛺', base: 470 },
  { id: 'house5', kind: 'house', name: 'Tente 5', icon: '⛺', base: 500 },
  { id: 'house6', kind: 'house', name: 'Tente 6', icon: '⛺', base: 500 },
  { id: 'brickworks', kind: 'brick', name: 'Centrale à béton', icon: '🧱', base: 680 },
  { id: 'tower', kind: 'tower', name: 'Mirador de la porte nord', icon: '🗼', base: 640 },
  { id: 'towerNE', kind: 'tower', name: 'Mirador est', icon: '🗼', base: 640 },
  { id: 'towerNW', kind: 'tower', name: 'Mirador ouest', icon: '🗼', base: 640 },
  { id: 'towerSW', kind: 'tower', name: 'Mirador sud-ouest', icon: '🗼', base: 640 },
  { id: 'farmTowerSE', kind: 'tower', name: 'Mirador de l’hôpital (sud)', icon: '🗼', base: 520 },
  { id: 'farmTowerNW', kind: 'tower', name: 'Mirador de l’hôpital (nord)', icon: '🗼', base: 520 },
  { id: 'power', kind: 'power', name: 'Groupe électrogène', icon: '⚡', base: 500 },
  { id: 'helipad', kind: 'heli', name: 'Hélistation', icon: '🚁', base: 700 },
];

/** Les cinq aspects de chaque sorte, du plus rudimentaire au plus abouti. */
const CITY_STAGES: Record<CityKind, string[]> = {
  bed: ['Pneus remplis de terre', 'Bacs de palettes', 'Bacs de chantier', 'Bacs surélevés en goutte-à-goutte', 'Tunnel de culture'],
  field: ['Bâches sur arceaux', 'Tunnel plastique', 'Serre éclairée', 'Serre hydroponique', 'Serre verticale'],
  saw: ['Pinces et établi', 'Treuil sous bâche', 'Machine à grillage', 'Atelier en conteneur', 'Tréfilerie'],
  cook: ['Réchaud et marmite', 'Remorque-cantine', 'Tente cantine', 'Cantine en conteneur', 'Réfectoire'],
  stall: ['Caisses retournées', 'Table pliante', 'Comptoir de sacs', 'Guichet en conteneur', 'Marché couvert illuminé'],
  res: ['Bâche et palettes', 'Caisses militaires', 'Rayonnages', 'Conteneur', 'Conteneurs gerbés'],
  shel: ['Tentes igloo', 'Tente militaire', 'Tente sur plancher', 'Préfabriqué', 'Préfabriqué renforcé'],
  house: ['Bâche tendue', 'Tente militaire', 'Tente sur plancher', 'Module préfabriqué', 'Module à étage'],
  arm: ['Caisses de munitions', 'Tente de commandement', 'Conteneur blindé', 'Bunker de sacs', 'Bunker de béton'],
  dock: ['Seau et filtre à sable', 'Pompe à bras', 'Motopompe', 'Quai et pompe électrique', 'Station de pompage'],
  quarry: ['Masse et brouette', 'Étais et palan', 'Mini-pelle', 'Concasseur', 'Grue de démolition'],
  brick: ['Bétonnière à bras', 'Bétonnière et moules', 'Petite centrale', 'Centrale et silo', 'Usine de préfabriqués'],
  forge: ['Forge de fortune', 'Four à gaz', 'Atelier de soudure', 'Four à induction', 'Aciérie'],
  power: ['Petit groupe sur palette', 'Groupe sur remorque', 'Groupe en conteneur', 'Groupes jumeaux', 'Micro-centrale'],
  heli: ['Dalle dégagée', 'Cercle et balises', 'Balisage lumineux', 'Plateforme et manche à air', 'Base héliportée'],
  tower: ['Échafaudage bâché', 'Mirador de tôle ondulée', 'Mirador sur sacs de sable', 'Tour en gabions', 'Tour blindée à projecteur'],
};

// Formules des bonus : les memes que la vallee (blevels.ts), recopiees (aucun import de valeur).
const stageOf = (lv: number): number => Math.max(1, Math.min(5, Math.ceil(lv / 2)));
const growOf = (lv: number): number => 1 + 0.1 * (lv - 1);
const doubleOf = (lv: number): number => 0.04 * (lv - 1);
const speedOf = (lv: number): number => 1 + 0.25 * (lv - 1);
const extraOf = (lv: number): number => 0.03 * (lv - 1);
const sellOf = (lv: number): number => 0.08 * (lv - 1);
const cashCapOf = (lv: number): number => 250 + 80 * (lv - 1);
const resCapOf = (lv: number): number => 240 + 100 * (lv - 1);
const awayOf = (lv: number): number => 1200 * (lv - 1);
const regenOf = (lv: number): number => 1 + 0.2 * (lv - 1);
const fishOf = (lv: number): number => 1 + 0.15 * (lv - 1);
const workOf = (lv: number): number => 1 + 0.08 * (lv - 1);
const carryOf = (lv: number): number => lv - 1;
const towerDmgOf = (lv: number): number => lv - 1;
const towerRateOf = (lv: number): number => 1 + 0.08 * (lv - 1);
const towerRangeOf = (lv: number): number => 0.5 * (lv - 1);
const crewOf = (lv: number): number => 1 + 0.05 * (lv - 1);
const huntBonusOf = (lv: number): number => Math.floor((lv - 1) / 2);
const pct = (v: number): number => Math.round(100 * v);

/** Reservoir du groupe electrogene (bidons) et cadence de nuit (s par bidon) selon l'aspect. */
export const powerCapOf = (lv: number): number => 12 + 2 * (stageOf(lv) - 1);
export const powerEveryOf = (lv: number): number => 40 + 8 * (stageOf(lv) - 1);
/** Helistation : largage du matin plus gros (+10 % par niveau). */
export const heliOf = (lv: number): number => 0.1 * (lv - 1);

/** Ce que coute le passage au niveau `next` (2 a 10) en ville. Les planches ne vont qu'au bois de chantier. */
function cityBCost(d: CityBDef, next: number): CityCost {
  const c: CityCost = { coins: Math.round((d.base * Math.pow(1.6, next - 2)) / 10) * 10 };
  const k = d.kind;
  const n = next;
  if (n <= 4) {
    const m = n - 1;
    switch (k) {
      case 'bed': c.plank = 4 * m; break;
      case 'field': c.wire = 4 * m; c.mesh = 2 * m; break;
      case 'saw': c.wire = 6 * m; break;
      case 'cook': case 'res': c.scrap = 5 * m; break;
      case 'stall': c.plank = 5 * m; break;
      case 'shel': c.mesh = 3 * m; c.wire = 6 * m; break;
      case 'arm': case 'tower': c.scrap = 10 * m; c.mesh = 6; break;
      case 'house': c.plank = 6 * m; c.mesh = 2 * m; break;
      case 'dock': c.scrap = 4 * m; c.mesh = 2 * m; break;
      case 'power': c.scrap = 8 * m; c.wire = 6; break;
      case 'heli': c.plank = 8 * m; c.mesh = 4 * m; break;
      case 'quarry': case 'forge': case 'brick': c.plank = 6 * m; break;
    }
  } else if (n <= 6) {
    c.stone = (k === 'bed' ? 6 : k === 'arm' ? 10 : 8) * (n - 4);
    if (k === 'bed' || k === 'stall' || k === 'quarry' || k === 'forge' || k === 'brick' || k === 'heli') c.plank = 10;
    else if (k === 'arm' || k === 'shel' || k === 'house' || k === 'tower' || k === 'power' || k === 'field') c.mesh = 10;
    else c.scrap = 10;
  } else if (n <= 8) {
    c.brick = (k === 'tower' ? 12 : 10) * (n - 6);
    if (k === 'arm') { c.metal = 4 * (n - 6); c.scrap = 25; } else c.scrap = 10;
  } else {
    if (k === 'arm') { c.metal = 8 * (n - 8); c.meds = 3 * (n - 8); } else if (k === 'bed') { c.metal = 4 * (n - 8); c.meds = 2 * (n - 8); } else { c.metal = 5 * (n - 8); c.meds = 2 * (n - 8); }
  }
  return c;
}

/** Le chantier qu'il faut pour payer ce niveau (acier, parpaings, gravats), sinon null. */
function cityNeedOf(d: CityBDef, next: number): 'foundry' | 'brickworks' | 'quarry' | null {
  const c = cityBCost(d, next);
  return c.metal ? 'foundry' : c.brick ? 'brickworks' : c.stone ? 'quarry' : null;
}

function cityBonus(d: CityBDef, lv: number): string {
  switch (d.kind) {
    case 'bed':
    case 'field':
      return `Pousse +${pct(growOf(lv) - 1)} % · récolte double ${pct(doubleOf(lv))} %`;
    case 'saw':
      return `Cadence +${pct(speedOf(lv) - 1)} % · grillage en plus ${pct(extraOf(lv))} %`;
    case 'cook':
      return `Cadence +${pct(speedOf(lv) - 1)} % · ration en plus ${pct(extraOf(lv))} %`;
    case 'stall':
      return `Prix de vente +${pct(sellOf(lv))} % · caisse ${cashCapOf(lv)} pièces sans caissière`;
    case 'res':
      return `${resCapOf(lv)} places · absence comptée +${Math.round(awayOf(lv) / 60)} min`;
    case 'quarry':
      return `Gravats qui repoussent +${pct(regenOf(lv) - 1)} % · gravats doubles ${pct(doubleOf(lv))} %`;
    case 'forge':
      return `Cadence +${pct(speedOf(lv) - 1)} % · barre d’acier en plus ${pct(extraOf(lv))} %`;
    case 'brick':
      return `Cadence +${pct(speedOf(lv) - 1)} % · parpaing en plus ${pct(extraOf(lv))} %`;
    case 'tower':
      return `Dégâts +${towerDmgOf(lv)} · tirs +${pct(towerRateOf(lv) - 1)} % · portée +${towerRangeOf(lv)} m`;
    case 'dock':
      return `Pompage +${pct(fishOf(lv) - 1)} % plus rapide · eau en plus ${pct(extraOf(lv))} %`;
    case 'house':
      return `Son habitant : +${pct(workOf(lv) - 1)} % plus rapide, porte ${6 + carryOf(lv)} objets`;
    case 'shel':
      return `Survivants +${pct(crewOf(lv) - 1)} % plus rapides`;
    case 'arm': {
      const un = lv >= 5 ? 'pompe et arbalète' : lv >= 3 ? 'fusil à pompe' : 'fusil';
      return `Armes jusqu’au niv. ${lv} · ${un} · soldats +${huntBonusOf(lv)} dégâts`;
    }
    case 'power':
      return `Réservoir ${powerCapOf(lv)} bidons · un bidon toutes les ${powerEveryOf(lv)} s la nuit`;
    case 'heli':
      return `Largage du matin +${pct(heliOf(lv))} % (pièces et objets)`;
  }
}

/** Batiments a niveaux de la ville (memes ids que la vallee, plus power, helipad, house5, house6 ; pas de moulin). */
export const CITY_BLEVELS = {
  defs: CITY_BDEFS,
  stages: CITY_STAGES,
  stageName: (d: CityBDef, lv: number): string => CITY_STAGES[d.kind][stageOf(lv) - 1]!,
  cost: cityBCost,
  need: cityNeedOf,
  bonus: cityBonus,
  /** Textes du cadenas quand il manque le chantier du materiau. */
  lock: { quarry: '⛏️ Il faut le chantier de démolition', foundry: '🔥 Il faut la fonderie du centre auto', brickworks: '🧱 Il faut la centrale à béton' } as Record<string, string>,
};

// ================================================================== chantiers (PadDef)

export interface CityPadDef {
  id: string; name: string; icon: string; x: number; z: number; site?: P2; cost: CityCost; after: number;
  /** Facultatif : aucun objectif ne l'attend. */
  optional?: boolean;
}

const pd = L.pads;
const busPad = L.busPad;
/** Les chantiers payants de la ville ; `after` = l'objectif a partir duquel la zone apparait. */
export const CITY_PADS: CityPadDef[] = [
  { id: 'bed2', name: 'Remettre le bac en état', icon: '🥕', ...pd.bed2, site: L.beds[1]!, cost: { coins: 20 }, after: 6 },
  { id: 'bench', name: 'Réparer l’établi', icon: '🔧', ...pd.bench, site: L.bench, cost: { coins: 90, wire: 8 }, after: 8 },
  { id: 'sawmill', name: 'Remettre l’atelier de grillage en marche', icon: '⛓️', ...pd.sawmill, site: L.sawmill, cost: { coins: 160, wire: 12 }, after: 9 },
  { id: 'tower', name: 'Relever le mirador', icon: '🗼', ...pd.tower, site: L.tower, cost: { coins: 450, plank: 10, mesh: 6 }, after: 11 },
  { id: 'bed3', name: 'Remettre le bac à tomates en état', icon: '🍅', ...pd.bed3, site: L.beds[2]!, cost: { coins: 260, plank: 6 }, after: 12 },
  { id: 'dock', name: 'Réparer la station de pompage', icon: '💧', ...pd.dock, site: L.dock, cost: { coins: 520, scrap: 8, mesh: 4 }, after: 14 },
  { id: 'kitchen', name: 'Rouvrir la cantine', icon: '🍲', ...pd.kitchen, site: L.kitchen, cost: { coins: 680, scrap: 12, mesh: 4 }, after: 16 },
  { id: 'shelter', name: 'Retendre le dortoir', icon: '⛺', ...pd.shelter, site: L.shelter, cost: { coins: 940, mesh: 10, wire: 12 }, after: 18 },
  { id: 'farmer', name: 'Aïcha, jardinière', icon: '👩‍🌾', ...pd.farmer, cost: { coins: 750, soup: 6 }, after: 19 },
  { id: 'cashier', name: 'Odile, caissière', icon: '👩‍💼', ...pd.cashier, cost: { coins: 1400, soup: 10 }, after: 20, optional: true },
  { id: 'lumber', name: 'Hugo, démolisseur', icon: '👷', ...pd.lumber, cost: { coins: 1200, soup: 8 }, after: 21 },
  { id: 'porter', name: 'Karim, porteur', icon: '🧔', ...pd.porter, cost: { coins: 2600, soup: 12 }, after: 22, optional: true },
  { id: 'bed4', name: 'Remettre le bac à tomates en état', icon: '🍅', ...pd.bed4, site: L.beds[3]!, cost: { coins: 1700, plank: 10 }, after: 22, optional: true },
  { id: 'radio', name: 'Réparer le camion-radio', icon: '📡', ...pd.radio, site: L.radio, cost: { coins: 1150, wire: 15, scrap: 10 }, after: 25 },
  { id: 'power', name: 'Démarrer le groupe électrogène', icon: '⚡', ...CP.pads.power, site: { x: CP.generator.x, z: CP.generator.z }, cost: { coins: 2500, scrap: 20, wire: 20 }, after: 28 },
  { id: 'scav', name: 'Sam, ferrailleur', icon: '🧑‍🔧', ...pd.scav, cost: { coins: 3200, soup: 10, meds: 2 }, after: 32 },
  { id: 'field1', name: 'Remettre une serre en état', icon: '🍅', ...pd.field1, site: L.fields[0]!, cost: { coins: 2100, scrap: 8, mesh: 6 }, after: 34 },
  { id: 'field2', name: 'Remettre une serre en état', icon: '🍅', ...pd.field2, site: L.fields[1]!, cost: { coins: 2900, scrap: 12, mesh: 4 }, after: 36 },
  { id: 'fisher', name: 'Léa, fontainière', icon: '🧑‍🦰', ...pd.fisher, cost: { coins: 4800, soup: 10, meds: 4 }, after: 39 },
  { id: 'field3', name: 'Remettre une serre en état', icon: '🍅', ...pd.field3, site: L.fields[2]!, cost: { coins: 3600, scrap: 14, mesh: 8 }, after: 40, optional: true },
  { id: 'quarry', name: 'Ouvrir le chantier de démolition', icon: '⛏️', ...pd.quarry, site: L.quarryShed, cost: { coins: 10500, plank: 30, mesh: 10 }, after: 42 },
  { id: 'brickworks', name: 'Bâtir la centrale à béton', icon: '🧱', ...pd.brickworks, site: L.brickworks, cost: { coins: 6400, stone: 60, plank: 30 }, after: 45 },
  { id: 'foundry', name: 'Restaurer la fonderie du centre auto', icon: '🔥', ...pd.foundry, site: L.foundry, cost: { coins: 8800, stone: 60, scrap: 30 }, after: 46 },
  { id: 'helipad', name: 'Remettre l’hélistation en service', icon: '🚁', ...CP.pads.helipad, site: { x: CP.helipad.x, z: CP.helipad.z }, cost: { coins: 9200, brick: 30, fuel: 10, metal: 6 }, after: 48 },
  { id: 'pickup1', name: 'Pick-up : moteur', icon: '🔧', ...busPad, site: L.bus, cost: { coins: 14000, scrap: 40, metal: 10 }, after: 50 },
  { id: 'pickup2', name: 'Pick-up : roues et blindage', icon: '🛞', ...busPad, site: L.bus, cost: { coins: 17500, mesh: 30, metal: 20, brick: 20 }, after: 51 },
  { id: 'pickup3', name: 'Pick-up : plein et provisions', icon: '⛽', ...busPad, site: L.bus, cost: { coins: 21000, fuel: 20, soup: 20, water: 20, meds: 10 }, after: 52 },
];
/** Chantiers qu'aucun objectif n'attend. */
export const CITY_OPTIONAL_PADS: string[] = CITY_PADS.filter((p) => p.optional).map((p) => p.id);

/** Ce que dit le jeu quand un chantier se termine. */
export const CITY_DONE: Record<string, string> = {
  bed2: 'Bac remis en état', bed3: 'Bac à tomates remis en état', bed4: 'Bac à tomates remis en état',
  gate: 'Porte nord dégagée', bench: 'Établi réparé', sawmill: 'L’atelier tresse le grillage', tower: 'Mirador relevé',
  dock: 'La station de pompage tourne', kitchen: 'La cantine fume', shelter: 'Dortoir retendu',
  farmer: 'Aïcha rejoint le Refuge', cashier: 'Odile tient la caisse', lumber: 'Hugo rejoint le Refuge',
  porter: 'Karim rejoint le Refuge', scav: 'Sam rejoint le Refuge', fisher: 'Léa rejoint le Refuge',
  radio: 'Le camion-radio capte à nouveau', power: 'Le groupe électrogène démarre',
  westRoad: 'L’hôpital est accessible', eastRoad: 'Le supermarché est rouvert',
  field1: 'Serre remise en état', field2: 'Serre remise en état', field3: 'Serre remise en état',
  quarry: 'Le chantier de démolition ouvre', brickworks: 'La centrale à béton coule ses parpaings',
  foundry: 'La fonderie du centre auto chauffe', helipad: 'L’hélistation est en service',
  pickup1: 'Le moteur du pick-up tousse', pickup2: 'Roues et blindage refaits', pickup3: 'Plein fait : le pick-up est prêt',
};

// ================================================================== degats et reparations

/** Noms des batiments qui tombent (et du reste nomme dans les alertes). */
export const CITY_NAMES: Record<string, string> = {
  bed1: 'Le bac potager', bed2: 'Le bac potager', bed3: 'Le bac potager', bed4: 'Le bac potager',
  field1: 'Une serre', field2: 'Une serre', field3: 'Une serre', bench: 'L’établi', sawmill: 'L’atelier de grillage',
  kitchen: 'La cantine', tower: 'Le mirador', shelter: 'Le dortoir', radio: 'Le camion-radio',
  brickworks: 'La centrale à béton', power: 'Le groupe électrogène',
};
/** Remise en etat d'un batiment demoli, dans le materiau de l'objet (planches pour les bacs de palettes seulement). */
export const CITY_REPAIR: Record<string, CityCost> = {
  bed1: { coins: 0, plank: 3 }, bed2: { coins: 0, plank: 3 }, bed3: { coins: 0, plank: 3 }, bed4: { coins: 0, plank: 3 },
  field1: { coins: 0, wire: 4 }, field2: { coins: 0, wire: 4 }, field3: { coins: 0, wire: 4 },
  bench: { coins: 100, wire: 6 }, sawmill: { coins: 150, scrap: 6 }, kitchen: { coins: 250, scrap: 6 },
  tower: { coins: 300, scrap: 6, mesh: 2 }, shelter: { coins: 400, mesh: 4, wire: 4 },
};
export const CITY_STRUCT_HP: Record<string, number> = {
  bed1: 30, bed2: 30, bed3: 30, bed4: 30, field1: 40, field2: 40, field3: 40,
  bench: 50, sawmill: 60, kitchen: 60, tower: 80, shelter: 90,
};

// ================================================================== radio, equipe, soldats

export interface CityRadioMsg { at: number; from: string; text: string }
/** Messages radio : entendus seulement une fois le camion-radio repare. */
export const CITY_RADIO: CityRadioMsg[] = [
  { at: 25, from: 'Le lieutenant', text: 'On a perdu le Refuge, pas la ville. Tenez le parking, on reste à l’écoute.' },
  { at: 27, from: 'Le lieutenant', text: 'Les plaques d’égout : c’est par là qu’ils sont entrés la première nuit.' },
  { at: 29, from: 'Radio Bastion', text: 'Ici la vallée ! Le camp tient. Revenez quand vous aurez un moteur.' },
  { at: 33, from: 'Le lieutenant', text: 'La pharmacie de l’hôpital n’a pas été vidée. Et la cour a une hélistation.' },
  { at: 40, from: 'Une voix inconnue', text: 'Sous l’échangeur, la tour s’est couchée. Ses gravats feront vos murs.' },
  { at: 48, from: 'Faucon', text: 'Faucon pour le Refuge : dalle en vue. On vous largue ce qu’on peut chaque matin.' },
  { at: 50, from: 'Radio Bastion', text: 'Ton pick-up a encore son châssis. Répare-le : la route de l’ouest est libre.' },
];
export const CITY_RADIO_HINT = '📡 Un message radio grésille… Répare le camion-radio, dans la Rue Haute';

/** L'equipe du Refuge (cles = metier). */
export const CITY_CREW: Record<string, { name: string; lines: string[] }> = {
  farmer: { name: 'Aïcha', lines: ['Une graine plantée, c’est une semaine de plus.', 'Ces bacs ont connu pire. Moi aussi.', 'Les tomates de la serre seront énormes, tu verras.'] },
  lumber: { name: 'Hugo', lines: ['Un mur qui tombe, c’est un mur qu’on recycle.', 'La masse, c’est de la patience en acier.', 'Ces gravats deviendront notre rempart.'] },
  scav: { name: 'Sam', lines: ['Une voiture, c’est trois cents pièces détachées.', 'Le fil de fer, ça se tresse, ça se tord, ça tient.', 'Le bouchon de la voie express ? Ma mine d’or.'] },
  fisher: { name: 'Léa', lines: ['L’eau du canal, filtrée deux fois. Promis.', 'Pomper, c’est comme respirer : régulier.', 'Sans eau, pas de rations. Sans rations, pas de Refuge.'] },
  porter: { name: 'Karim', lines: ['La cantine a faim, je cours !', 'Un bidon pour le groupe, un sac pour le comptoir.', 'Mes épaules se souviennent de chaque caisse.'] },
  cashier: { name: 'Odile', lines: ['Le troc, c’est un art. L’argent aussi.', 'Personne ne repart sans payer, même les militaires.', 'La caisse est pleine, chef !'] },
};
export const CITY_ROLE: Record<string, string> = {
  farmer: 'la jardinière', lumber: 'le démolisseur', scav: 'le ferrailleur', fisher: 'la fontainière', porter: 'le porteur', cashier: 'la caissière',
};

export interface CitySoldierDef { name: string; icon: string; look: HumanLook; lines: string[] }
const FATIGUES = 0x4a5236;
/** Les soldats du Refuge : soignes une fois au poste de commandement, ils defendent chaque nuit (casque : hatStyle 3). */
export const CITY_SOLDIERS: CitySoldierDef[] = [
  {
    name: 'Inès', icon: '🪖',
    look: { coat: 0x5b6b3e, shirt: 0x5b6b3e, pants: FATIGUES, hair: 0x2a1a10, hat: 0x55613a, top: 0, hatStyle: 3 },
    lines: ['Le Refuge est tombé une fois. Pas deux.', 'Je garde le mur nord. Toi, garde le moral.', 'Merci pour les soins. Je te dois la vie.'],
  },
  {
    name: 'Marco', icon: '🧢',
    look: { coat: 0x4f5a3a, shirt: 0x4f5a3a, pants: FATIGUES, hair: 0x1a1a1a, hat: 0x4a5530, top: 0, hatStyle: 3 },
    lines: ['Caporal Marco, au rapport. Enfin, ce qu’il en reste.', 'Une rafale bien placée vaut dix rafales au hasard.', 'Les égouts, la nuit, c’est leur autoroute.'],
  },
  {
    name: 'Théo', icon: '🎒',
    look: { coat: 0x66704a, shirt: 0x66704a, pants: FATIGUES, hair: 0x7a4a2a, hat: 0x5a6638, top: 0, hatStyle: 3 },
    lines: ['C’était ma première semaine quand tout a craqué.', 'Je tiens le mirador, promis.', 'Faucon reviendra. Faucon revient toujours.'],
  },
];
/** L'eclaireur de passage (renfort d'une nuit). */
export const CITY_MERC: CitySoldierDef = {
  name: 'Nordine, éclaireur', icon: '🔦',
  look: { coat: 0x3a4030, shirt: 0x3a4030, pants: 0x2f3328, hair: 0x1a1a1a, hat: 0x2a2f26, top: 0 },
  lines: ['Une nuit, pas plus. Ensuite je repars vers le nord.', 'Ton Refuge a de la tenue.', 'Reste derrière moi.'],
};
/** Soins de chaque soldat (pieces et medicaments) et niveau du Refuge qui ouvre sa place. */
export const CITY_HUNT_COST: CityCost[] = [{ coins: 2800, meds: 4 }, { coins: 6800, meds: 6 }, { coins: 9600, meds: 8 }];
export const CITY_HUNT_LV = [2, 3, 4];
export const CITY_HUNT_TEXT = {
  title: '🪖 Soldats du Refuge',
  desc: 'Soigné une seule fois, chacun défend toutes les nuits la zone que tu lui donnes, et court là où la clôture est attaquée.',
  zoneCamp: '🏰 Refuge',
  zoneFarm: '🏥 Hôpital',
  hire: 'Soigne-le une fois : il défendra le Refuge ou l’hôpital, toutes les nuits',
  lock: (lv: number): string => `Place ouverte au Refuge niv. ${lv}`,
  renfort: 'Un soldat en renfort cette nuit',
  hint: '🪖 Au poste de commandement : soigne les soldats blessés, ils défendront la nuit',
};

// ================================================================== quetes, etabli, jalons

export interface CityQuestDef { id: string; icon: string; text: string; stat: string; goal: (day: number) => number; gems: number; from: number }
export const CITY_QUESTS: CityQuestDef[] = [
  { id: 'shelve', icon: '🧺', text: 'Pose {n} produits sur le comptoir', stat: 'shelved', goal: (d) => 50 + 12 * d, gems: 5, from: 1 },
  { id: 'earn', icon: '💰', text: 'Gagne {n} pièces', stat: 'earned', goal: (d) => 400 + 200 * d, gems: 8, from: 2 },
  { id: 'wire', icon: '➰', text: 'Arrache {n} fils de fer', stat: 'wire', goal: (d) => 20 + 5 * d, gems: 5, from: 4 },
  { id: 'repair', icon: '🛡️', text: 'Consolide la clôture ({n} matériaux posés)', stat: 'repairs', goal: () => 10, gems: 6, from: 5 },
  { id: 'kills', icon: '🧟', text: 'Abats {n} zombies', stat: 'kills', goal: (d) => 12 + 4 * d, gems: 8, from: 7 },
  { id: 'planks', icon: '🪚', text: 'Démonte {n} planches de palettes', stat: 'planks', goal: (d) => 20 + 5 * d, gems: 6, from: 7 },
  { id: 'mesh', icon: '⛓️', text: 'Tresse {n} grillages', stat: 'mesh', goal: (d) => 12 + 3 * d, gems: 6, from: 10 },
  { id: 'scrap', icon: '🔩', text: 'Récupère {n} ferrailles', stat: 'scrap', goal: (d) => 15 + 3 * d, gems: 6, from: 13 },
  { id: 'water', icon: '💧', text: 'Pompe {n} bidons d’eau', stat: 'water', goal: (d) => 15 + 3 * d, gems: 6, from: 15 },
  { id: 'soup', icon: '🍲', text: 'Prépare {n} rations', stat: 'soup', goal: (d) => 8 + 2 * d, gems: 8, from: 17 },
  { id: 'chest', icon: '📦', text: 'Récupère {n} objets au dépôt', stat: 'chest', goal: (d) => 30 + 8 * d, gems: 6, from: 20 },
  { id: 'walkers', icon: '🧟', text: 'Abats {n} rôdeurs de jour', stat: 'walkers', goal: (d) => 6 + Math.floor(d / 3), gems: 8, from: 22 },
  { id: 'loot', icon: '🏢', text: 'Fouille {n} étages', stat: 'loot', goal: (d) => 3 + Math.floor(d / 2), gems: 8, from: 24 },
  { id: 'fuel', icon: '⛽', text: 'Siphonne {n} bidons', stat: 'fuel', goal: (d) => 8 + d, gems: 10, from: 29 },
];

export type CityUpId = 'bag' | 'boots' | 'axe' | 'gun' | 'health' | 'wall' | 'elec';
export interface CityUpDef {
  id: CityUpId; name: string; icon: string; costs: number[]; effect: (lvl: number) => string;
  /** Verrou : niveau minimal d'un batiment. */
  lock?: { id: string; blv: number; text: string };
}
/** L'etabli de la ville (le fusil reste au poste de commandement). */
export const CITY_UPGRADES: CityUpDef[] = [
  { id: 'bag', name: 'Sac militaire', icon: '🎒', costs: [70, 320, 1150, 3600, 8800], effect: (l) => `Porte ${8 + 4 * l} objets` },
  { id: 'boots', name: 'Rangers', icon: '🥾', costs: [160, 850, 3600], effect: (l) => `Vitesse +${12 * l} %` },
  { id: 'axe', name: 'Masse lestée', icon: '🔨', costs: [140, 650, 2400], effect: (l) => `Coups ${12 * l} % plus rapides sur les gravats, les épaves et les ruines` },
  { id: 'gun', name: 'Fusil', icon: '🔫', costs: [220, 950, 2900, 8200], effect: (l) => `Dégâts ×${1 + l}, portée ${10 + l} m` },
  { id: 'health', name: 'Trousse de secours', icon: '❤️', costs: [190, 850, 3600], effect: (l) => `${100 + 30 * l} points de vie` },
  { id: 'wall', name: 'Barbelés', icon: '🛡️', costs: [5800, 11500, 19000], effect: (l) => `Clôture ${100 + 50 * l} % de solidité, barbelé au pied` },
  {
    id: 'elec', name: 'Électrification', icon: '⚡', costs: [6000],
    effect: () => 'À chaque coup sur la clôture : 35 % de décharge · le groupe consomme deux fois plus',
    lock: { id: 'power', blv: 3, text: '⚡ Groupe électrogène niv. 3' },
  },
];

/** Jalons de l'histoire (10 💎 chacun). */
export const CITY_MILESTONES: { at: number; text: string }[] = [
  { at: 14, text: 'Le Refuge se relève' }, { at: 22, text: 'La cantine nourrit le camp' }, { at: 33, text: 'La Rue Haute est à vous' },
  { at: 40, text: 'L’hôpital revit' }, { at: 50, text: 'Le Refuge tient tête à la ville' }, { at: 53, text: 'Ton pick-up est prêt' },
];

// ================================================================== combat

/** K.O. en ville (s) : court, le sac reste plein, un soldat te releve au Refuge. */
export const CITY_KO = 2;
/** Points de vie rendus par seconde, de jour, hors des murs (20 dans le Refuge). */
export const CITY_REGEN_OUT = 6;

// ================================================================== textes

/** Tous les textes de la ville montres par le jeu (bulles, alertes, panneaux). */
export const CITY_TEXT = {
  drop: '🪂 Un ravitaillement est largué ! Cherche la fumée verte',
  caravan: (icon: string): string => `🛒 Une marchande s’arrête sur la voie express : elle achète ${icon} au prix fort`,
  rescue: '🆘 Quelqu’un appelle à l’aide dans la ville !',
  night: (n: number): string => `🌙 Nuit ${n} : ils arrivent !`,
  dawn: (n: number): string => `☀️ Jour ${n} : le Refuge a tenu ! +1 💎`,
  wallDown: '⚠️ La clôture a cédé !',
  wallFixed: (icon: string): string => `${icon} Clôture consolidée`,
  wallTier: (icon: string, name: string): string => `${icon} Clôture : ${name.toLowerCase()} !`,
  sack: '🎒 Sac plein ! Va vider ton chargement',
  radioHint: CITY_RADIO_HINT,
  // Carte « Matériaux » de l'etabli.
  wallCardTitle: (name: string): string => `Clôture : ${name}`,
  wallCardDesc: (cur: string, mul: number, icon: string): string => `Actuelle : ${cur} · solidité ×${mul.toFixed(1)}, se répare en ${icon}`,
  // Ce qui bloque un objectif.
  blockTent: (who: string): string => `Monte une tente pour loger ${who}`,
  blockGrow: (who: string): string => `Agrandis le Refuge (🏰) pour loger ${who}`,
  blockDorm: 'Répare le dortoir : sans toit, les survivants ne travaillent plus',
  blockPost: 'Bâtis le poste de commandement',
  /** Sac plein alors que l'objectif est d'aller ramasser : ou le vider d'abord. */
  bagFull: {
    depot: 'Sac plein : vide-le au dépôt («\u00a0Vider mon sac\u00a0»)',
    shelf: 'Sac plein : vends ton chargement au comptoir',
    saw: 'Sac plein : pose ton fil de fer à l’atelier',
    forge: 'Sac plein : pose ta ferraille à la fonderie',
  },
  /** Chantier a payer sans le materiau sur soi : « Répare l'établi : arrache du fil de fer (➰ 2/8) ». */
  fetchDepot: 'au dépôt, touche «\u00a0Pour les chantiers\u00a0»',
  /** Ce que fabrique chaque machine : ce qu'on y prend, ce qu'on y apporte, ou. */
  makers: {
    mesh: ['le grillage', 'ton fil de fer', 'à l’atelier'],
    metal: ['l’acier', 'ta ferraille', 'à la fonderie'],
    soup: ['les rations', 'tes conserves ou légumes', 'à la cantine'],
    brick: ['les parpaings', 'tes gravats', 'à la centrale à béton'],
  } as Partial<Record<CityItem, readonly [string, string, string]>>,
  fetchNode: {
    wreck: 'démonte des épaves', tank: 'siphonne un réservoir', pole: 'arrache du fil de fer aux poteaux',
    pallet: 'démonte des palettes', shelf: 'vide des rayonnages', rubble: 'casse des gravats',
  } satisfies Record<SalvageKind, string>,
  blockTentIcon: '⛺',
  blockGrowIcon: '🏰',
  blockDormIcon: '🔨',
  blockPostIcon: '🪖',
  // Objectifs a etapes.
  planterHint: '🥕 Récolte le bac potager : ses carottes nourrissent la cantine',
  walkersNight: '🌙 Les rôdeurs sortent au jour : tiens la nuit',
  walkers: (n: number, total: number): string => `(🧟 ${n}/${total})`,
  // K.O. en ville : rien n'est perdu.
  ko: '💫 K.O. ! Tu gardes ton sac',
  koUp: '🪖 Un soldat te relève !',
  percent: (p: number): string => `(${p} %)`,
  // Hors ligne (premier conseil qui s'applique).
  offDorm: '🏠 Le dortoir était en ruine : personne n’a travaillé. Répare-le avant de partir.',
  offNobody: '👩‍🌾 Accueille des réfugiés au poste de contrôle : ils produisent même quand tu n’es pas là.',
  offPorter: '🧔 Sans porteur, tout reste au dépôt. Accueille Karim pour que ça se vende.',
  offWater: '💧 La cantine a manqué d’eau : Léa ou la station de pompage la remplissent.',
  offFood: '🥫 La cantine a manqué de vivres.',
  offCash: '👩‍💼 La caisse a débordé : avec Odile, rien ne se perd.',
  offCap: '📋 Plafond atteint : le contremaître (établi) augmente ce que le camp gagne sans toi.',
  offFull: '📦 Le dépôt était plein : agrandis-le à l’établi.',
  offAway: '📋 Ton absence a dépassé la limite : le contremaître (établi) la repousse.',
  offBins: '🧺 Les clients manquaient de produits : remplis les bacs avant de partir.',
  // Lieux.
  depot: 'Dépôt',
};

// ================================================================== hors ligne

/** Production hors ligne de la ville (par seconde de travail, §2.11). */
export const CITY_OFFLINE = {
  farmer: 0.55,
  lumber: 0.23,
  /** Part des planches de Hugo qui devient des gravats une fois le chantier de demolition ouvert. */
  lumberStone: 0.5,
  scavScrap: 0.11,
  scavWire: 0.08,
  fisher: 0.15,
  porter: 0.65,
  customers: 1,
  /** Fil de fer -> grillage (atelier) et ferraille -> acier (fonderie). */
  meshPerWire: 0.5,
  metalPerScrap: 0.5,
};

// ================================================================== partie neuve

/** Sauvegarde neuve de la ville (sous-objet `city`). */
function freshCity(): CitySave {
  return {
    v: 1, jams: {}, lots: {}, sectors: {}, sealed: [], power: { fuel: 0 },
    pop: { families: 0, residents: 0, familyDay: 0 }, loot: {}, lootAt: {}, dropDay: 0,
  };
}
/** Ce qu'une partie neuve en ville ajoute a `freshSave()` : migrations de la vallee deja vues, sous-sauvegarde. */
export const CITY_START = {
  seen: ['blv-v1', 'blv-v2', 'wall-brick', 'blv-towers', 'farm-align', 'blv-v3', 'ext-v1'] as readonly string[],
  city: freshCity,
};

/** Toutes les statistiques d'une partie (vallee + ville). */
export const CITY_STAT_KEYS = [
  'harvested', 'shelved', 'cashed', 'logs', 'planks', 'scrap', 'sold', 'earned', 'kills', 'nights', 'repairs',
  'soup', 'chest', 'wheat', 'bread', 'fish', 'fuel', 'stone', 'metal',
  'wire', 'mesh', 'cans', 'water', 'meds', 'loot', 'walkers', 'genFuel', 'demolish',
] as const;

// ================================================================== objectifs

export interface CityObjCtx {
  built(id: string): boolean; stat(k: string): number; obj(): number;
  pad(id: string): P2 | null;            // PADS and dyn pads ('sec:rueHaute', 'seal:sewers', 'ext:armory', 'camp')
  /** Le `stand` du noeud ouvert le plus proche (zone ouverte, secteur vert ou sans secteur, quantite >= 1). */
  nearestNode(kind: SalvageKind, opts?: { notZone?: Zone; reachable?: boolean }): P2 | null;
  /** repairStand() du troncon abime le plus proche (geom.ts), pas le point milieu + 1,25 m. */
  nearestRepair(): P2 | null; anyDamaged(): boolean; repairs(): number;
  loot(id: string): P2; lootDone(id: string): number;
  /** Le stand de la premiere voiture restante, dans l'ordre de la liste ; nord : (0, -9.6), dans le camp. */
  jamTarget(id: JamDef['id']): P2 | null;
  walkerTarget(id: SectorId): P2 | null; walkers(id: SectorId): { killed: number; total: number }; green(id: SectorId): boolean;
  night(): boolean;
  sealed(g: MouthGroup): boolean; lotTarget(id: 'east' | 'west'): P2 | null; lotLeft(id: 'east' | 'west'): number;
  campLv(): number; wallTier(): number; soldiers(): number; carrying(t: CityItem): boolean;
  /** Porte + depot. */
  stock(t: CityItem): number;
  /** Centre du bac potager (bed1/bed2, puis bed3/bed4) qui a le plus de legumes murs, ou null. */
  ripePlanter(): P2 | null;
  /** Indice unique (une fois par partie, cle `seen`). */
  hintOnce(key: string, text: string): void;
  at: { shelf: P2; cash: P2; sawIn: P2; kitchenIn: P2; waterIn: P2; fishSpot: P2; benchZone: P2; foundryIn: P2; reserve: P2; campPad: P2; huntPad: P2; tank: P2 };
}
export interface CityObjective { icon: string; text: string; target(): P2 | null; done(): boolean; progress?(): string; house?: string; crew?: boolean }

/** Recopie `src` dans la cible propre a l'objectif (aucune allocation par image). */
function into(dst: P2, src: P2 | null): P2 | null {
  if (!src) return null;
  dst.x = src.x;
  dst.z = src.z;
  return dst;
}

const FOOD: CityItem[] = ['carrot', 'tomato', 'cans'];
const SECTOR_OF = (id: SectorId) => CP.sectors.find((s) => s.id === id)!;
const LOT_HITS = (id: 'east' | 'west') => CP.lots.find((l) => l.id === id)!.hits;

/** Les 53 objectifs de la ville (§2.8). Cibles = places debout (stands), jamais le centre d'un noeud. */
export function cityObjectives(c: CityObjCtx): CityObjective[] {
  const stat = (k: string) => () => c.stat(k) > 0;
  const pad = (id: string) => () => c.pad(id);
  const built = (id: string) => () => c.built(id);
  const at = (p: P2) => () => p;
  // Cibles qui changent pendant l'objectif : un P2 propre a chacun, modifie sur place.
  const t10: P2 = { x: 0, z: 0 };
  const t17: P2 = { x: 0, z: 0 };
  const t22: P2 = { x: 0, z: 0 };
  const t29: P2 = { x: 0, z: 0 };
  const t35: P2 = { x: 0, z: 0 };
  const t40: P2 = { x: 0, z: 0 };
  const t47: P2 = { x: 0, z: 0 };
  // Objectif 17 : on a deja porte des vivres a la cantine (il reste l'eau).
  let fed = false;
  const carryingFood = () => FOOD.some((t) => c.carrying(t));
  const stockFood = () => FOOD.reduce((n, t) => n + c.stock(t), 0);
  const walkersLeft = (id: SectorId) => { const w = c.walkers(id); return w.killed < w.total; };
  const streetTarget = (id: SectorId, dst: P2): P2 | null => {
    if (c.night()) return into(dst, c.at.campPad);
    return into(dst, c.walkerTarget(id) ?? SECTOR_OF(id).homes[0]!);
  };
  const lotProgress = (id: 'east' | 'west') => () => CITY_TEXT.percent(Math.round(100 * (1 - c.lotLeft(id) / LOT_HITS(id))));

  return [
    // ---- acte 1 : le matin dans les ruines (0 a 12)
    { icon: '🥫', text: 'Fouille la tente de ravitaillement (reste dans le cercle)', target: () => c.loot('supply'), done: stat('loot') },
    { icon: '🧺', text: 'Pose les conserves sur le comptoir du troc', target: at(c.at.shelf), done: stat('shelved') },
    { icon: '💰', text: 'Ramasse l’argent des ventes', target: at(c.at.cash), done: stat('cashed') },
    { icon: '🚚', text: 'Démonte le camion couché devant la porte nord', target: () => c.jamTarget('north'), done: built('gate') },
    { icon: '➰', text: 'Arrache du fil de fer à un poteau tombé', target: () => c.nearestNode('pole'), done: stat('wire') },
    { icon: '➰', text: 'Rafistole un trou du grillage', target: () => c.nearestRepair(), done: () => c.repairs() > 0 || !c.anyDamaged() },
    { icon: '🥕', text: 'Remets un bac potager en état', target: pad('bed2'), done: built('bed2') },
    { icon: '🪚', text: 'Démonte une pile de palettes', target: () => c.nearestNode('pallet'), done: stat('planks') },
    { icon: '🔧', text: 'Répare l’établi', target: pad('bench'), done: built('bench') },
    { icon: '⛓️', text: 'Remets l’atelier de grillage en marche', target: pad('sawmill'), done: built('sawmill') },
    {
      icon: '⛓️', text: 'Tresse du grillage (fil de fer à l’atelier)',
      target: () => into(t10, c.stock('wire') === 0 ? c.nearestNode('pole') : c.at.sawIn), done: stat('mesh'),
    },
    { icon: '🗼', text: 'Relève le mirador de la porte nord', target: pad('tower'), done: built('tower') },
    { icon: '🍅', text: 'Remets un bac à tomates en état', target: pad('bed3'), done: built('bed3') },
    // ---- acte 2 : l'eau, la cantine, les premiers refugies (13 a 21)
    { icon: '🔩', text: 'Démonte une épave sur la voie express', target: () => c.nearestNode('wreck', { notZone: 'station' }), done: stat('scrap') },
    { icon: '💧', text: 'Répare la station de pompage du canal', target: pad('dock'), done: built('dock') },
    { icon: '💧', text: 'Pompe de l’eau au bout du quai (reste immobile)', target: at(c.at.fishSpot), done: stat('water') },
    { icon: '🍲', text: 'Rouvre la cantine', target: pad('kitchen'), done: built('kitchen') },
    {
      icon: '🍲', text: 'Prépare des rations (vivres et eau à la cantine)',
      target: () => {
        if (carryingFood()) { fed = true; return into(t17, c.at.kitchenIn); }
        if (c.carrying('water')) return into(t17, c.at.waterIn);
        if (fed) return into(t17, c.stock('water') > 0 ? c.at.reserve : c.at.fishSpot);
        if (stockFood() > 0) return into(t17, c.at.reserve);
        const ripe = c.ripePlanter();
        if (ripe) { c.hintOnce('hint:city-planter', CITY_TEXT.planterHint); return into(t17, ripe); }
        return into(t17, L.beds[0]!);
      },
      done: stat('soup'),
    },
    { icon: '⛺', text: 'Retends le dortoir : le poste de contrôle pourra accueillir', target: pad('shelter'), done: built('shelter') },
    { icon: '👩‍🌾', text: 'Accueille Aïcha au poste de contrôle', target: pad('farmer'), done: built('farmer') },
    { icon: '📦', text: 'Récupère sa récolte au dépôt', target: at(c.at.reserve), done: stat('chest'), crew: true },
    { icon: '👷', text: 'Accueille Hugo, le démolisseur', target: pad('lumber'), done: built('lumber') },
    // ---- acte 3 : la Rue Haute (22 a 31)
    {
      icon: '🧟', text: 'Nettoie la Rue Haute', target: () => streetTarget('rueHaute', t22),
      done: () => c.green('rueHaute') || c.walkers('rueHaute').killed >= SECTOR_OF('rueHaute').walkers,
      progress: () => (c.night() ? CITY_TEXT.walkersNight : CITY_TEXT.walkers(Math.min(c.walkers('rueHaute').killed, SECTOR_OF('rueHaute').walkers), SECTOR_OF('rueHaute').walkers)),
    },
    { icon: '🚧', text: 'Pose le checkpoint de la Rue Haute', target: pad('sec:rueHaute'), done: () => c.green('rueHaute') },
    { icon: '🏢', text: 'Fouille un étage de la pharmacie de la Rue Haute', target: () => c.loot('pharmacy'), done: () => c.lootDone('pharmacy') >= 1 },
    { icon: '📡', text: 'Répare le camion-radio', target: pad('radio'), done: built('radio') },
    { icon: '⛓️', text: 'Passe au grillage barbelé (établi)', target: at(c.at.benchZone), done: () => c.wallTier() >= 2 },
    { icon: '🕳️', text: 'Leste les plaques d’égout', target: pad('seal:sewers'), done: () => c.sealed('sewers') },
    { icon: '⚡', text: 'Démarre le groupe électrogène', target: pad('power'), done: built('power') },
    {
      icon: '⛽', text: 'Siphonne un réservoir et fais le plein du groupe',
      target: () => into(t29, c.carrying('fuel') ? c.at.tank : c.nearestNode('tank')), done: stat('genFuel'),
    },
    { icon: '🏚️', text: 'Démolis les ruines de l’est du Refuge', target: () => c.lotTarget('east'), done: () => c.lotLeft('east') <= 0, progress: lotProgress('east') },
    { icon: '🏰', text: 'Agrandis le Refuge vers l’est (niv. 2)', target: at(c.at.campPad), done: () => c.campLv() >= 2 },
    // ---- acte 4 : l'hopital (32 a 39)
    { icon: '🧑‍🔧', text: 'Accueille Sam, le ferrailleur', target: pad('scav'), done: built('scav'), house: 'Sam' },
    { icon: '🚑', text: 'Dégage les ambulances devant l’hôpital', target: () => c.jamTarget('hospital'), done: built('westRoad') },
    { icon: '🍅', text: 'Remets une serre en état', target: pad('field1'), done: built('field1') },
    {
      icon: '🪖', text: 'Soigne la sergente Inès au poste de commandement',
      target: () => into(t35, c.built('armory') ? c.at.huntPad : c.pad('ext:armory') ?? c.at.huntPad), done: () => c.soldiers() >= 1,
    },
    { icon: '🍅', text: 'Remets une deuxième serre en état', target: pad('field2'), done: built('field2') },
    { icon: '🏚️', text: 'Démolis les ruines de l’ouest du Refuge', target: () => c.lotTarget('west'), done: () => c.lotLeft('west') <= 0, progress: lotProgress('west') },
    { icon: '🏰', text: 'Agrandis le Refuge vers l’ouest (niv. 3)', target: at(c.at.campPad), done: () => c.campLv() >= 3 },
    { icon: '🧑‍🦰', text: 'Accueille Léa, la fontainière', target: pad('fisher'), done: built('fisher'), house: 'Léa' },
    // ---- acte 5 : l'echangeur et les materiaux (40 a 49)
    {
      icon: '🧟', text: 'Reprends l’échangeur : rôdeurs, puis checkpoint',
      target: () => (walkersLeft('echangeur') ? streetTarget('echangeur', t40) : into(t40, c.pad('sec:echangeur'))),
      done: () => c.green('echangeur'),
      progress: () => {
        if (!walkersLeft('echangeur')) return '';
        if (c.night()) return CITY_TEXT.walkersNight;
        const w = c.walkers('echangeur');
        return CITY_TEXT.walkers(w.killed, SECTOR_OF('echangeur').walkers);
      },
    },
    { icon: '🚗', text: 'Dégage le carambolage devant le supermarché', target: () => c.jamTarget('market'), done: built('eastRoad') },
    { icon: '⛏️', text: 'Ouvre le chantier de démolition', target: pad('quarry'), done: built('quarry') },
    { icon: '🪨', text: 'Casse des gravats à la masse', target: () => c.nearestNode('rubble'), done: stat('stone') },
    { icon: '🪨', text: 'Monte la clôture en sacs de gravats (établi)', target: at(c.at.benchZone), done: () => c.wallTier() >= 3 },
    { icon: '🧱', text: 'Bâtis la centrale à béton', target: pad('brickworks'), done: built('brickworks') },
    { icon: '🔥', text: 'Restaure la fonderie du centre auto', target: pad('foundry'), done: built('foundry') },
    {
      icon: '⚙️', text: 'Fonds de l’acier (ferraille à la fonderie)',
      target: () => into(t47, c.stock('scrap') === 0 ? c.nearestNode('wreck') : c.at.foundryIn), done: stat('metal'),
    },
    { icon: '🚁', text: 'Remets l’hélistation en service', target: pad('helipad'), done: built('helipad') },
    { icon: '🏰', text: 'Fais du Refuge une base avancée (niv. 4)', target: at(c.at.campPad), done: () => c.campLv() >= 4 },
    // ---- acte 6 : ton pick-up (50 a 52)
    { icon: '🔧', text: 'Pick-up : moteur', target: pad('pickup1'), done: built('pickup1') },
    { icon: '🛞', text: 'Pick-up : roues et blindage', target: pad('pickup2'), done: built('pickup2') },
    { icon: '⛽', text: 'Pick-up : plein et provisions', target: pad('pickup3'), done: built('pickup3') },
  ];
}

// ================================================================== etat a l'objectif n (harnais)

/** Objectifs dont la reussite est une statistique > 0 : la statistique et l'objectif. */
const STAT_OBJ: [string, number][] = [
  ['loot', 0], ['shelved', 1], ['cashed', 2], ['wire', 4], ['repairs', 5], ['planks', 7], ['mesh', 10], ['scrap', 13],
  ['water', 15], ['soup', 17], ['chest', 20], ['genFuel', 29], ['stone', 43], ['metal', 47],
];
const LOOT_REFILL_MS = 12 * 60 * 1000;

/**
 * Champs qui different d'une partie neuve en ville quand l'objectif n vient de commencer, toutes les
 * etapes obligatoires d'avant faites. Le harnais ecrit { ...freshSave(), ...cityStateAt(n) }.
 */
export function cityStateAt(n: number): Record<string, unknown> {
  const built: string[] = CITY_PADS.filter((p) => !p.optional && p.after < n).map((p) => p.id);
  if (n > 3) built.push('gate');
  if (n > 32) built.push('house1');
  if (n > 33) built.push('westRoad');
  if (n > 35) built.push('armory');
  if (n > 39) built.push('house2');
  if (n > 41) built.push('eastRoad');

  const stats: Record<string, number> = {};
  for (const k of CITY_STAT_KEYS) stats[k] = 0;
  for (const [k, o] of STAT_OBJ) if (o < n) stats[k] = 1;

  const city = freshCity();
  if (n > 0) city.loot.supply = 1;
  if (n > 3) city.jams.north = [];
  if (n > 33) city.jams.hospital = [];
  if (n > 41) city.jams.market = [];
  if (n > 22) city.sectors.rueHaute = { killed: SECTOR_OF('rueHaute').walkers, green: n > 23 };
  if (n > 40) city.sectors.echangeur = { killed: SECTOR_OF('echangeur').walkers, green: true };
  if (n > 27) city.sealed.push('sewers');
  if (n > 30) city.lots.east = 0;
  if (n > 37) city.lots.west = 0;
  if (n > 29) city.power.fuel = 6;
  if (n > 24) {
    city.loot.pharmacy = 1;
    city.lootAt.pharmacy = [Date.now() + LOOT_REFILL_MS];
  }

  return {
    obj: n,
    built,
    campLv: n > 49 ? 4 : n > 38 ? 3 : n > 31 ? 2 : 1,
    wallTier: n > 44 ? 3 : n > 26 ? 2 : 1,
    cycle: n >= 7,
    day: Math.max(1, Math.floor(n / 3)),
    phase: 'day',
    phaseT: 0,
    stats,
    hunters: n > 35 ? ['camp'] : [],
    city,
  };
}
