// Ce que le Refuge produit pendant l'absence du joueur (chapitre 2). Meme algorithme et memes
// plafonds que la vallee (offline.ts, intouche) : paliers d'heures, rendement, plafond de pieces,
// d'objets et de caisse, part du jour. Entrees de la ville : la jardiniere (carottes et tomates),
// le demolisseur (planches, puis gravats), le ferrailleur (ferraille et fil de fer), la fontainiere
// (eau). Le porteur fait tourner la cantine (vivres + eau -> rations, les deux consommes), l'atelier
// (fil -> grillage) et la fonderie (ferraille -> acier), le reste part au comptoir. Les nuits usent
// la cloture ; les residents deja la paient leur part a chaque aube. Le groupe ne brule rien.

import { ITEMS, type ItemType } from '../items';
import { CITY_OFFLINE } from '../content/city';
import type { OfflineReport } from '../progress';

/** Part de la journee ou l'on travaille et vend (la nuit, tout le monde est au dortoir). */
const DAY_SHARE = 0.8;

export interface CityOfflineInput {
  /** Secondes reelles d'absence. */
  away: number;
  /** Absence comptee au plus (secondes). */
  maxAway: number;
  /** Rendement de base (0..1). */
  eff: number;
  jobs: Partial<Record<'farmer' | 'lumber' | 'fisher' | 'scav' | 'porter' | 'cashier', boolean>>;
  /** Dortoir debout : sinon personne ne travaille. */
  shelterOk: boolean;
  /** Part des carottes dans la recolte (bacs a carottes / tous les bacs et serres ouverts). */
  carrotShare: number;
  /** Machines baties : atelier de grillage, cantine, fonderie ; chantier de demolition ouvert. */
  conv: { saw: boolean; cook: boolean; forge: boolean; quarry: boolean };
  /** Ce qui attend deja dans les bacs du comptoir (vendu en premier). */
  bins: Partial<Record<ItemType, number>>;
  sellMul: number;
  crewMul: number;
  cashCap: number;
  /** Places libres du depot. */
  reserveRoom: number;
  coinCap: number;
  itemCap: number;
  /** Duree d'un cycle jour + nuit (secondes), 0 si les nuits n'ont pas commence. */
  cycleLen: number;
  /** Residents presents au depart et ce que chacun verse a l'aube. */
  residents: number;
  residentPay: number;
}

export interface CityOfflineResult extends OfflineReport {
  /** Objets vendus depuis les bacs (a retirer du comptoir). */
  binsSold: Partial<Record<ItemType, number>>;
}

/** Paliers : les premieres heures comptent pleinement, ensuite de moins en moins. */
function tiered(secs: number): number {
  const h = 3600;
  const a = Math.min(secs, 2 * h);
  const b = Math.min(Math.max(0, secs - 2 * h), 4 * h);
  const c = Math.max(0, secs - 6 * h);
  return a + 0.6 * b + 0.35 * c;
}

export function simulateCityOffline(i: CityOfflineInput): CityOfflineResult {
  const R = CITY_OFFLINE;
  const secs = Math.min(i.away, i.maxAway);
  const work = tiered(secs) * i.eff * (i.cycleLen > 0 ? DAY_SHARE : 1);
  const crew = work * i.crewMul;
  const items: Partial<Record<ItemType, number>> = {};
  const add = (t: ItemType, n: number) => { if (n > 0) items[t] = (items[t] ?? 0) + n; };

  // ---- recuperation et recolte
  const prod: Partial<Record<ItemType, number>> = {};
  const put = (t: ItemType, n: number) => { if (n > 0) prod[t] = (prod[t] ?? 0) + n; };
  if (i.shelterOk) {
    if (i.jobs.farmer) {
      const veg = R.farmer * crew;
      const share = Math.max(0, Math.min(1, i.carrotShare));
      put('carrot', veg * share);
      put('tomato', veg * (1 - share));
    }
    if (i.jobs.lumber) {
      const n = R.lumber * crew;
      const stone = i.conv.quarry ? n * R.lumberStone : 0;
      put('plank', n - stone);
      put('stone', stone);
    }
    if (i.jobs.scav) {
      put('scrap', R.scavScrap * crew);
      put('wire', R.scavWire * crew);
    }
    if (i.jobs.fisher) put('water', R.fisher * crew);
  }

  // ---- le porteur : cantine, atelier et fonderie d'abord, puis le comptoir
  let carry = i.jobs.porter && i.shelterOk ? R.porter * crew : 0;
  const shelf: Partial<Record<ItemType, number>> = {};
  const toShelf = (t: ItemType, n: number) => { if (n > 0) shelf[t] = (shelf[t] ?? 0) + n; };
  const move = (t: ItemType): number => {
    const n = Math.min(prod[t] ?? 0, carry);
    carry -= n;
    prod[t] = (prod[t] ?? 0) - n;
    return n;
  };
  let shortWater = false;
  let shortFood = false;
  if (carry > 0) {
    const carrot = move('carrot');
    const tomato = move('tomato');
    const water = move('water');
    const food = carrot + tomato;
    if (i.conv.cook) {
      // Une ration = des vivres + de l'eau : le plus rare des deux fixe la cadence.
      const meals = Math.min(food, water);
      toShelf('soup', meals);
      const k = food > 0 ? (food - meals) / food : 0;
      toShelf('carrot', carrot * k);
      toShelf('tomato', tomato * k);
      toShelf('water', water - meals);
      shortWater = food > water + 1;
      shortFood = water > food + 1;
    } else {
      toShelf('carrot', carrot);
      toShelf('tomato', tomato);
      toShelf('water', water);
    }
    // Le fil de fer ne se vend pas : tresse en grillage (au depot), sinon il reste au depot.
    if (i.conv.saw) add('mesh', move('wire') * R.meshPerWire);
    // La ferraille fondue reste en acier au depot : elle sert a construire.
    const scrap = move('scrap');
    if (i.conv.forge) add('metal', scrap * R.metalPerScrap); else toShelf('scrap', scrap);
    toShelf('plank', move('plank'));
    toShelf('stone', move('stone'));
  }

  // ---- les clients : d'abord les bacs, puis ce que le porteur a apporte
  let buy = R.customers * work;
  let coins = 0;
  const binsSold: Partial<Record<ItemType, number>> = {};
  const capCoins = Math.min(i.coinCap, i.jobs.cashier ? Infinity : i.cashCap);
  const limit = capCoins / Math.max(1e-6, i.sellMul);
  let hit = false;
  const sell = (from: Partial<Record<ItemType, number>>, track: boolean) => {
    const order = (Object.keys(from) as ItemType[]).filter((t) => ITEMS[t].price > 0).sort((a, b) => ITEMS[b].price - ITEMS[a].price);
    for (const t of order) {
      if (buy <= 0) break;
      let n = Math.min(Math.floor(from[t] ?? 0), Math.floor(buy));
      const fit = Math.max(0, Math.floor((limit - coins) / ITEMS[t].price));
      if (fit < n) { n = fit; hit = true; }
      if (n <= 0) continue;
      buy -= n;
      from[t] = (from[t] ?? 0) - n;
      coins += n * ITEMS[t].price;
      if (track) binsSold[t] = (binsSold[t] ?? 0) + n;
    }
  };
  sell({ ...i.bins }, true);
  sell(shelf, false);
  coins = Math.max(0, Math.min(capCoins, Math.floor(coins * i.sellMul)));
  const capped = hit && !i.jobs.cashier && i.cashCap < i.coinCap;
  const limited = hit && !capped;

  // ---- les nuits : la cloture s'use ; les residents versent leur part a l'aube
  const nights = i.cycleLen > 0 ? Math.floor(secs / i.cycleLen) : 0;
  if (nights > 0 && i.residents > 0) coins = Math.min(i.coinCap, coins + Math.floor(nights * i.residents * i.residentPay));

  // ---- ce qui reste va au depot (dans la limite des places)
  let room = Math.min(i.reserveRoom, i.itemCap);
  for (const t of Object.keys(items) as ItemType[]) {
    const n = Math.min(Math.floor(items[t] ?? 0), room);
    room -= n;
    if (n > 0) items[t] = n; else delete items[t];
  }
  const store = (src: Partial<Record<ItemType, number>>) => {
    for (const t of Object.keys(src) as ItemType[]) {
      const n = Math.min(Math.floor(src[t] ?? 0), room);
      if (n <= 0) continue;
      room -= n;
      add(t, n);
    }
  };
  store(prod);
  store(shelf);

  // ---- le conseil : ce qui a le plus limite le Refuge
  let tip = '';
  const any = Object.values(i.jobs).some(Boolean);
  if (!i.shelterOk && any) tip = '🏠 Le dortoir était en ruine : personne n’a travaillé. Répare-le avant de partir.';
  else if (!any) tip = '👩‍🌾 Accueille des réfugiés au poste de contrôle : ils produisent même quand tu n’es pas là.';
  else if (!i.jobs.porter) tip = '🧔 Sans porteur, tout reste au dépôt. Accueille Karim pour que ça se vende.';
  else if (shortWater) tip = '💧 La cantine a manqué d’eau : Léa ou la station de pompage la remplissent.';
  else if (shortFood) tip = '🥫 La cantine a manqué de vivres.';
  else if (capped) tip = '👩‍💼 La caisse a débordé : avec une caissière, rien ne se perd.';
  else if (limited) tip = '📋 Plafond atteint : le contremaître (établi) augmente ce que le Refuge gagne sans toi.';
  else if (room <= 0) tip = '📦 Le dépôt était plein : agrandis-le à l’établi.';
  else if (i.away > i.maxAway + 600) tip = '📋 Ton absence a dépassé la limite : le contremaître (établi) la repousse.';
  else if (buy > 30) tip = '🧺 Les clients manquaient de produits : remplis les bacs avant de partir.';

  return { secs, away: i.away, coins, items, wear: nights, nights, tip, eff: i.eff, binsSold };
}
