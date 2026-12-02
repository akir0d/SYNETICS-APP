// Rythme de la ville (chapitre 2) : modele analytique des objectifs 0 a 31, sans jeu ni injection.
//   npx esbuild tools/city-pace.ts --bundle --platform=node --outfile=/tmp/pace.mjs && node /tmp/pace.mjs
// Une ligne par objectif ; code 1 si un objectif demande plus de 6 minutes de recolte.
//
// Hypotheses (contrat design/impl-ville.md §3.1) :
// - le joueur court a 6,2 m/s ; un trajet fait 1,3 fois la ligne droite ;
// - sac de 8 objets, +4 par niveau de sac : niveau 0 avant l'objectif 8, 1 a partir de 8, 2 a partir de 20 ;
// - grillage : 2 ➰ donnent 1 ⛓️ en 1,8 s a l'atelier, en parallele de la recolte (seul l'exces compte) ;
// - entretien de la cloture : 6 ➰ par objectif de 7 a 25 (reparations au grillage de chantier) ;
// - noeuds ouverts selon cityStateAt(n) : zones (hopital, supermarche), secteurs verts ou sans secteur ;
// - fouilles comptees a leur tirage moyen (4 objets par etage, poids de la table), un etage par site
//   toutes les 12 minutes ; la tente de ravitaillement donne 5 🥫 une fois ;
// - bacs potagers comptes comme des noeuds (12 plants, un plant repousse en 8 s, 13 s pour les tomates) ;
// - eau : immobile au bout du quai, 1 💧 toutes les 1,6 s, des que la station de pompage est reparee ;
// - ration : 1 vivre + 1 eau, 2,4 s a la cantine (en parallele) ;
// - les pieces ne sont pas modelisees (limitees par les clients, comme dans la vallee), ni le travail
//   de l'equipe (prudent : Aicha et Hugo produisent en plus) ;
// - bouchon nord : +3 🔩 quand le camion cede ; ruines de l'est : 40 coups au tirage moyen (60 % 🪨, 20 % ➰, 20 % 🪚).
// Valeurs des noeuds : SALVAGE de src/city/salvage.ts (§3.3), recopiees ici (outil sans three).

import { CP, cityPlan } from '../src/city/plan';
import {
  CITY_CAMP_LEVELS, CITY_PADS, CITY_WALLS, cityObjectives, cityStateAt, type CityObjCtx,
} from '../src/content/city';
import type { CityCost, CityItem, MouthGroup, P2, SalvageKind, SectorId, Zone } from '../src/city/types';

declare const process: { exitCode?: number; env: Record<string, string | undefined> };

const SPEED = 6.2;
const PATH = 1.3;
const LIMIT = 6 * 60;
const LAST = 31;
const LOOT_REFILL = 12 * 60;

/** Noeuds de recuperation (§3.3) : objet, quantite max, une unite repousse toutes les `regen` s, `interval` s par unite. */
const SALVAGE: Record<SalvageKind, { item: CityItem; max: number; regen: number; interval: number }> = {
  wreck: { item: 'scrap', max: 6, regen: 9, interval: 0.45 },
  tank: { item: 'fuel', max: 2, regen: 30, interval: 0.8 },
  pole: { item: 'wire', max: 8, regen: 6, interval: 0.5 },
  pallet: { item: 'plank', max: 6, regen: 9, interval: 0.45 },
  shelf: { item: 'cans', max: 5, regen: 14, interval: 0.5 },
  rubble: { item: 'stone', max: 8, regen: 6, interval: 0.45 },
};

const { L } = cityPlan();
const DEPOT: P2 = { x: L.chest.x, z: L.chest.z + 1.45 };

// ------------------------------------------------------------------ sources
interface Source {
  id: string; at: P2; open: (n: number) => boolean;
  /** Objets donnes par unite (fractions pour les fouilles). */
  gives: Partial<Record<CityItem, number>>;
  max: number; regen: number; interval: number;
  amount: number; t: number;
}
const sources: Source[] = [];
const sectorGreenAt = (s: SectorId, n: number) => {
  const st = (cityStateAt(n).city as { sectors: Partial<Record<SectorId, { green: boolean }>> }).sectors[s];
  return !!st?.green;
};
const builtAt = (id: string, n: number) => (cityStateAt(n).built as string[]).includes(id);
const zoneOpen = (z: Zone, n: number) => z === null || (z === 'farm' ? builtAt('westRoad', n) : builtAt('eastRoad', n));
for (const d of CP.salvage) {
  const s = SALVAGE[d.kind];
  sources.push({
    id: d.id, at: d.stand, gives: { [s.item]: 1 }, max: s.max, regen: s.regen, interval: s.interval, amount: s.max, t: 0,
    open: (n) => zoneOpen(d.zone, n) && (d.sector === null || sectorGreenAt(d.sector, n)),
  });
}
// Bacs potagers : 12 plants, repousse 8 s (carottes) ou 13 s (tomates) par plant.
L.beds.forEach((b, i) => {
  const tomato = i >= 2;
  const from = i === 0 ? 0 : i === 1 ? 7 : i === 2 ? 13 : 99;
  sources.push({
    id: `bed${i + 1}`, at: b, gives: { [tomato ? 'tomato' : 'carrot']: 1 }, max: 12, regen: (tomato ? 13 : 8) / 12, interval: 0.3, amount: 12, t: 0,
    open: (n) => n >= from,
  });
});
// La pompe au bout du quai.
sources.push({ id: 'pompe', at: L.fishSpot, gives: { water: 1 }, max: 1e9, regen: 1, interval: 1.6, amount: 1e9, t: 0, open: (n) => n >= 15 });
// Les fouilles (hors tente de ravitaillement) : un etage = 4 objets au tirage moyen, 2,5 s.
for (const d of CP.loot) {
  if (d.id === 'supply') continue;
  const sum = d.table.reduce((a, [, w]) => a + w, 0);
  const gives: Partial<Record<CityItem, number>> = {};
  for (const [k, w] of d.table) if (k !== 'coins' && k !== 'gem') gives[k] = (gives[k] ?? 0) + (4 * w) / sum;
  sources.push({
    id: `fouille:${d.id}`, at: { x: d.x, z: d.z }, gives, max: d.floors, regen: LOOT_REFILL, interval: 2.5, amount: d.floors, t: 0,
    open: (n) => zoneOpen(d.zone, n) && (d.sector === null || sectorGreenAt(d.sector, n)),
  });
}

// ------------------------------------------------------------------ demande de chaque objectif
const ITEMS: CityItem[] = ['wire', 'mesh', 'cans', 'water', 'meds', 'scrap', 'fuel', 'plank', 'stone', 'brick', 'metal', 'carrot', 'tomato', 'soup'];
const STAT_ITEM: Record<string, CityItem> = { wire: 'wire', planks: 'plank', mesh: 'mesh', scrap: 'scrap', water: 'water', soup: 'soup', genFuel: 'fuel', stone: 'stone', metal: 'metal' };
const DYN: Record<string, CityCost> = {};
for (const s of CP.sectors) DYN[`sec:${s.id}`] = s.cost;
for (const s of CP.seals) DYN[`seal:${s.group}`] = s.cost;

/** Contexte factice : il note ce que chaque objectif consulte (zones, stats, niveau du camp, cloture). */
const seen = { pads: new Set<string>(), stats: new Set<string>(), camp: false, wall: false };
const padAt = (id: string): P2 | null => CITY_PADS.find((p) => p.id === id) ?? (id.startsWith('sec:') ? CP.sectors.find((s) => `sec:${s.id}` === id)!.pad : id.startsWith('seal:') ? CP.seals.find((s) => `seal:${s.group}` === id)!.pad : null);
const ctx: CityObjCtx = {
  built: () => false,
  stat: (k) => { seen.stats.add(k); return 0; },
  obj: () => 0,
  pad: (id) => { seen.pads.add(id); return padAt(id); },
  nearestNode: (kind) => CP.salvage.find((d) => d.kind === kind)!.stand,
  nearestRepair: () => null, anyDamaged: () => true, repairs: () => { seen.stats.add('repairs'); return 0; },
  loot: (id) => CP.loot.find((d) => d.id === id)!, lootDone: () => 0,
  jamTarget: (id) => CP.jams.find((j) => j.id === id)!.cars[0]!.stand,
  walkerTarget: (id: SectorId) => CP.sectors.find((s) => s.id === id)!.homes[0]!, walkers: () => ({ killed: 0, total: 4 }), green: () => false,
  night: () => false,
  sealed: (_g: MouthGroup) => false, lotTarget: (id) => CP.lots.find((l) => l.id === id)!.spots[0]!, lotLeft: () => 1,
  campLv: () => { seen.camp = true; return 1; }, wallTier: () => { seen.wall = true; return 1; }, soldiers: () => 0, carrying: () => false,
  stock: () => 0, ripePlanter: () => L.beds[0]!, hintOnce: () => undefined,
  at: {
    shelf: L.shelf, cash: L.cash, sawIn: L.sawIn, kitchenIn: L.kitchenIn, waterIn: CP.waterIn, fishSpot: L.fishSpot, benchZone: L.benchZone,
    foundryIn: L.foundryIn, reserve: DEPOT, campPad: L.campPad, huntPad: L.ext.armory.pad, tank: CP.tank,
  },
};
const objectives = cityObjectives(ctx);

function demandOf(n: number): Partial<Record<CityItem, number>> {
  const o = objectives[n]!;
  seen.pads.clear(); seen.stats.clear(); seen.camp = false; seen.wall = false;
  o.target();
  o.done();
  const need: Partial<Record<CityItem, number>> = {};
  const addCost = (c: CityCost) => { for (const k of ITEMS) if (c[k]) need[k] = (need[k] ?? 0) + c[k]!; };
  for (const id of seen.pads) {
    const p = CITY_PADS.find((d) => d.id === id);
    if (p) addCost(p.cost);
    else if (DYN[id]) addCost(DYN[id]!);
  }
  for (const k of seen.stats) { const it = STAT_ITEM[k]; if (it) need[it] = Math.max(need[it] ?? 0, 1); }
  if (seen.camp) {
    const lv = (cityStateAt(n + 1).campLv as number);
    addCost(CITY_CAMP_LEVELS[lv]!.cost);
  }
  if (seen.wall) {
    const t = cityStateAt(n + 1).wallTier as number;
    addCost(CITY_WALLS[t - 1]!.cost);
  }
  // Entretien de la cloture au grillage de chantier.
  if (n >= 7 && n <= 25) need.wire = (need.wire ?? 0) + 6;
  return need;
}

// ------------------------------------------------------------------ simulation gloutonne
let clock = 0;
const stock: Partial<Record<CityItem, number>> = {};
const dist = (a: P2, b: P2) => (PATH * Math.hypot(a.x - b.x, a.z - b.z)) / SPEED;
function regrow(s: Source): void {
  if (s.amount >= s.max) { s.t = clock; return; }
  const k = Math.floor((clock - s.t) / s.regen);
  if (k > 0) { s.amount = Math.min(s.max, s.amount + k); s.t += k * s.regen; }
}

const FOOD: CityItem[] = ['carrot', 'tomato', 'cans'];
/** Ramene les besoins bruts a ce qu'il faut recolter (stock d'avant deduit) : grillage = 2 fils, ration = 1 vivre + 1 eau. */
function rawNeed(need: Partial<Record<CityItem, number>>): Record<string, number> {
  const r: Record<string, number> = {};
  const take = (ks: CityItem[], v: number) => {
    for (const k of ks) {
      const have = stock[k] ?? 0;
      const use = Math.min(have, v);
      stock[k] = have - use;
      v -= use;
    }
    return v;
  };
  for (const k of ITEMS) {
    const v = need[k] ?? 0;
    if (!v) continue;
    const left = take([k], v);
    if (left <= 0) continue;
    if (k === 'mesh') r.wire = (r.wire ?? 0) + take(['wire'], 2 * left);
    else if (k === 'soup') { r.food = (r.food ?? 0) + take(FOOD, left); r.water = (r.water ?? 0) + take(['water'], left); }
    else if (FOOD.includes(k)) r.food = (r.food ?? 0) + left;
    else r[k] = (r[k] ?? 0) + left;
  }
  return r;
}

function gather(n: number, want: Partial<Record<string, number>>, bag: number): number {
  const t0 = clock;
  const need = (k: CityItem) => (FOOD.includes(k) ? want.food ?? 0 : want[k] ?? 0);
  const useful = (s: Source) => Object.entries(s.gives).some(([k, v]) => v! > 0 && need(k as CityItem) > 1e-6);
  const left = () => Object.values(want).some((v) => (v ?? 0) > 1e-6);
  let guard = 0;
  while (left() && guard++ < 10000) {
    // Une tournee : depot -> noeuds les plus proches -> depot.
    let pos = DEPOT;
    let load = 0;
    for (;;) {
      for (const s of sources) regrow(s);
      const cand = sources.filter((s) => s.open(n) && useful(s) && s.amount >= 1);
      if (!cand.length) break;
      cand.sort((a, b) => dist(pos, a.at) - dist(pos, b.at));
      const s = cand[0]!;
      clock += dist(pos, s.at);
      pos = s.at;
      regrow(s);
      while (s.amount >= 1 && load < bag && useful(s)) {
        s.amount -= 1;
        clock += s.interval;
        for (const [k, v] of Object.entries(s.gives)) {
          const key = FOOD.includes(k as CityItem) ? 'food' : k;
          const got = v!;
          if ((want[key] ?? 0) > 0) want[key] = Math.max(0, want[key]! - got);
          else stock[k as CityItem] = (stock[k as CityItem] ?? 0) + got;
          load += got;
        }
        regrow(s);
      }
      if (load >= bag || !left()) break;
    }
    clock += dist(pos, DEPOT);
    if (load === 0 && left()) {
      // Rien d'ouvert ne repousse assez vite : on attend la prochaine unite.
      const open = sources.filter((s) => s.open(n) && useful(s));
      if (!open.length) return Infinity;
      clock += Math.min(...open.map((s) => s.regen));
    }
  }
  return clock - t0;
}

let fail = 0;
console.log('obj  recolte  sac  besoin');
for (let n = 0; n <= LAST; n++) {
  const bag = 8 + 4 * (n >= 20 ? 2 : n >= 8 ? 1 : 0);
  const need = demandOf(n);
  const raw = rawNeed(need);
  const meshes = (need.mesh ?? 0);
  const soups = (need.soup ?? 0);
  let t = gather(n, { ...raw }, bag);
  // Tressage et cuisine en parallele : seul l'exces sur la recolte compte.
  const busy = Math.max(meshes * 1.8, soups * 2.4);
  if (Number.isFinite(t) && busy > t) { clock += busy - t; t = busy; }
  // Revenus d'objectif (au tirage moyen).
  if (n === 0) stock.cans = (stock.cans ?? 0) + 5;
  if (n === 3) stock.scrap = (stock.scrap ?? 0) + 3;
  if (n === 30) { stock.stone = (stock.stone ?? 0) + 24; stock.wire = (stock.wire ?? 0) + 8; stock.plank = (stock.plank ?? 0) + 8; }
  const txt = Object.entries(need).map(([k, v]) => `${v} ${k}`).join(', ') || '-';
  const bad = !(t <= LIMIT);
  if (bad) fail++;
  console.log(`${String(n).padStart(3)}  ${(Number.isFinite(t) ? `${Math.round(t)} s` : 'jamais').padStart(7)}  ${String(bag).padStart(3)}  ${txt}${bad ? '  TROP LONG' : ''}  · ${objectives[n]!.text}`);
}
console.log(fail ? `${fail} objectif(s) au-dela de 6 min` : 'rythme OK');
process.exitCode = fail ? 1 : 0;
