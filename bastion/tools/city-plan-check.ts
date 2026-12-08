// Controle du plan de la ville (chapitre 2) : chevauchements, couloirs, noeuds de navigation, roles
// de la vallee, places debout, bouches, reparation de la cloture (regles 1 a 12 de
// design/impl-ville/check.mjs) et masquage R1 des zones interactives (check2.mjs).
// Lit le vrai plan (src/city/plan.ts) et, s'il existe, le decor du Refuge (src/city/camp.ts).
//   npx esbuild tools/city-plan-check.ts --bundle --platform=node --outfile=/tmp/cpc.mjs && node /tmp/cpc.mjs
// Sortie : « plan OK » et « R1 OK », code 1 au moindre probleme.

import { CP, cityPlan } from '../src/city/plan';
import { placeFoot, repairStand } from '../src/city/geom';
import type { Box, Disc, Foot } from '../src/city/types';

declare const process: { exitCode?: number };

// ------------------------------------------------------------------ vallee (reference des roles)
const VALLEY: Record<string, [number, number][]> = {
  spawn: [[0, 3.4]], campfire: [[0, 0.5]], stall: [[7.1, 11]], shelf: [[7.1, 9.0]], cash: [[3.0, 7.9]],
  lanes: [[5.6, 12.7], [5.6, 16.3], [8.6, 12.7], [8.6, 16.3]],
  bed: [[-10.3, -7.0], [-10.3, -2.8], [-5.4, -7.0], [-5.4, -2.8]],
  kitchen: [[-9.2, 4.6]], kitchenIn: [[-6.9, 6.7]], kitchenOut: [[-11.3, 7.4]],
  sawmill: [[6.4, -9.2]], sawIn: [[4.4, -7.1]], sawOut: [[8.4, -7.1]],
  bench: [[10.6, 1.6]], benchZone: [[8.7, 1.6]], tower: [[10.6, 7.6]], shelter: [[10.2, -4.2]], chest: [[3.4, -3.2]],
  field: [[-29, -4.5], [-29, 1.5], [-29, 7.5]], mill: [[-41, -3]], millIn: [[-37.4, 1.6]], millOut: [[-42.6, 2.2]],
  farmhouse: [[-42, 8.5]], pump: [[33, 12.6], [36.4, 12.6]], canopy: [[34.7, 12.6]],
  quarryShed: [[25.5, -17]], rock: [[27, -21], [31.5, -26.5], [35.5, -21.5], [29, -31], [36.5, -29]],
  foundry: [[36.5, 27]], foundryIn: [[33.2, 24.6]], foundryOut: [[39.8, 24.6]],
  brickworks: [[25.2, -5.0]], brickIn: [[24.0, -1.8]], brickOut: [[27.6, -1.8]], radio: [[-21, -4]],
  dock: [[2, 29.2]], fishSpot: [[2, 30.5]],
  padBed: [[-10.3, -0.2], [-2.5, -7.0], [-5.4, -0.2]], padGate: [[0, -8.3]], padBench: [[8.6, 1.6]], padSawmill: [[6.4, -6.4]],
  padTower: [[7.9, 6.5]], padKitchen: [[-6.3, 4.3]], padShelter: [[7.3, -3.9]],
  padRecruit: [[6.6, -1.6], [6.6, -6.0], [0.6, 7.0], [1.2, -5.4], [-1.8, 26.4], [29, 9]],
  padWestRoad: [[-34, 13.6]], padField: [[-24.8, -4.5], [-24.8, 1.5], [-24.8, 7.5]], padMill: [[-36.4, -3.2]],
  padDock: [[5.6, 26.4]], padEastRoad: [[20.8, 19]], padQuarry: [[23, -14.6]], padFoundry: [[36.5, 22.4]],
  padBrickworks: [[29.8, -3.4]], padRadio: [[-21, -8.6]],
  vehicle: [[-14, 19.4]], padVehicle: [[-14, 15.7]],
  scrap: [[13.5, 19.6], [-21, 24.5], [29.5, 25], [42, 25.5], [45, 14]],
  cornerTower: [[19.4, -11.4], [-19.4, -11.4], [-19.4, 11.4], [19.4, 11.4]], padCornerTower: [[13.2, 10.2], [12.6, -10.0], [-12.8, -10.2], [-16.2, 9.4]],
  house: [[16, -2.6], [16, -7.6], [-16, -2.6], [-16, -7.6]], armory: [[16.2, 2.8]], infirmary: [[-16, 4]], warehouse: [[16, 7.9]],
  padExt: [[13.0, 2.8], [13.0, -2.6], [13.0, -7.6], [-12.6, 4.0], [-13.0, -2.6], [-13.0, -7.6], [12.9, 7.9]],
  campPad: [[-3.6, 6.2]], farmWallPad: [[-38.6, 13.8]], farmTower: [[-48.4, 11.4], [-48.4, -11.4]], padFarmTower: [[-46.0, 9.2], [-45.6, -9.0]],
  huntRest: [[12.2, 2.3], [12.2, 6.7], [11.0, 4.5]],
  cache: [[25.5, -4.6], [-21.4, -0.6], [-41, 8.6], [41, 9.3], [-9, -24], [10, -32], [-15, -37], [9.5, 30.4], [-30, 22.8], [-12, 30], [23, -13.5], [-17.5, 23.4], [44, 28], [-46, -7]],
  drop: [[-6, 25.5], [23.5, -9.5], [-21, 15], [6, -17.5], [19, 26], [-27, 25]],
  rescue: [[29, 2], [-22, -11], [15, 30.5], [-26, 28], [-36, -5], [33, 25]],
  caravan: [[-7.5, 23.2], [-4.2, 22.2]],
};

// ------------------------------------------------------------------ les objets du plan
type Reg = 'camp' | 'campE' | 'campW' | 'out' | 'farm' | 'station' | 'quay' | 'wall' | 'any';
interface Obj {
  id: string; role: string | null; x: number; z: number; reg: Reg;
  solids?: Foot; ry?: number; box?: [number, number]; zone?: number; stand?: number | [number, number];
  pad?: boolean; up?: boolean; pocket?: boolean; okWith?: string[]; same?: string[]; never?: string[];
  soft?: number; late?: boolean; inBlock?: boolean; h?: number; node?: string; jamStand?: [number, number];
  store?: boolean; vol?: [number, number, number];
}
type Opt = Omit<Obj, 'id' | 'role' | 'x' | 'z'>;

const { CAMP, FARM, STATION, L } = cityPlan();
const F = CP.foot;
const O: Obj[] = [];
const add = (id: string, role: string | null, x: number, z: number, o: Opt): Obj => { const ob: Obj = { id, role, x, z, ...o }; O.push(ob); return ob; };
const pt = (p: { x: number; z: number }): [number, number] => [p.x, p.z];

// ---- le Refuge, niveau 1
add('shelter', 'shelter', L.shelter.x, L.shelter.z, { solids: F.shelter, reg: 'camp' });
add('pad:shelter', 'padShelter', L.pads.shelter.x, L.pads.shelter.z, { pad: true, reg: 'camp' });
add('crewHome', null, CP.crewHome.x, CP.crewHome.z, { stand: 0.45, reg: 'camp' });
add('sawmill', 'sawmill', L.sawmill.x, L.sawmill.z, { solids: F.sawmill, reg: 'camp' });
add('sawIn', 'sawIn', L.sawIn.x, L.sawIn.z, { zone: 1.35, reg: 'camp' });
add('sawOut', 'sawOut', L.sawOut.x, L.sawOut.z, { zone: 1.35, reg: 'camp' });
add('pad:sawmill', 'padSawmill', L.pads.sawmill.x, L.pads.sawmill.z, { pad: true, reg: 'camp', same: ['up:sawmill'] });
add('up:sawmill', null, CP.up.sawmill!.x, CP.up.sawmill!.z, { up: true, reg: 'camp', same: ['pad:sawmill'] });
add('tower', 'tower', L.tower.x, L.tower.z, { solids: F.tower, reg: 'camp', pocket: true });
add('pad:tower', 'padTower', L.pads.tower.x, L.pads.tower.z, { pad: true, reg: 'camp' });
add('campfire', 'campfire', L.campfire.x, L.campfire.z, { solids: F.campfire, reg: 'camp' });
// Places de repos de l'equipe autour du mess (REST de helpers.ts).
for (const [k, ox, oz] of [['farmer', -1.6, -1.4], ['lumber', 1.6, -1.4], ['scav', -1.7, 1.9], ['fisher', 1.8, 2.0], ['porter', 0, -2.1], ['cashier', 0, 2.4]] as [string, number, number][]) {
  add(`rest:${k}`, null, L.campfire.x + ox, L.campfire.z + oz, { stand: 0.45, reg: 'camp' });
}
add('merc:rest', null, CP.mercRest.x, CP.mercRest.z, { stand: 0.45, reg: 'camp' });
add('power', null, CP.generator.x, CP.generator.z, { solids: F.power, reg: 'camp', pocket: true });
add('tank', null, CP.tank.x, CP.tank.z, { zone: 1.35, reg: 'camp', okWith: ['pad:power'] });
add('pad:power', null, CP.pads.power.x, CP.pads.power.z, { pad: true, reg: 'camp', okWith: ['tank'] });
add('up:power', null, CP.up.power!.x, CP.up.power!.z, { up: true, reg: 'camp' });
add('kitchen', 'kitchen', L.kitchen.x, L.kitchen.z, { solids: F.kitchen, reg: 'camp' });
add('kitchenIn', 'kitchenIn', L.kitchenIn.x, L.kitchenIn.z, { zone: 1.35, reg: 'camp' });
add('waterIn', 'kitchenIn', CP.waterIn.x, CP.waterIn.z, { zone: 1.35, reg: 'camp' });
add('kitchenOut', 'kitchenOut', L.kitchenOut.x, L.kitchenOut.z, { zone: 1.35, reg: 'camp' });
add('pad:kitchen', 'padKitchen', L.pads.kitchen.x, L.pads.kitchen.z, { pad: true, reg: 'camp', same: ['up:kitchen'] });
add('up:kitchen', null, CP.up.kitchen!.x, CP.up.kitchen!.z, { up: true, reg: 'camp', same: ['pad:kitchen'] });
const BW = 2.8, BD = 2.0;
L.beds.forEach((b, i) => add(`bed${i + 1}`, 'bed', b.x, b.z, { box: [BW, BD], reg: 'camp' }));
add('pad:bed2', 'padBed', L.pads.bed2.x, L.pads.bed2.z, { pad: true, reg: 'camp' });
add('pad:bed3', 'padBed', L.pads.bed3.x, L.pads.bed3.z, { pad: true, reg: 'camp' });
add('pad:bed4', 'padBed', L.pads.bed4.x, L.pads.bed4.z, { pad: true, reg: 'camp' });
add('up:bed1', 'padBed', CP.up.bed1!.x, CP.up.bed1!.z, { up: true, reg: 'camp' });
add('stall', 'stall', L.stall.x, L.stall.z, { reg: 'wall', vol: [L.stall.x - L.stall.w / 2, L.stall.x + L.stall.w / 2, 10.2] });
add('shelf', 'shelf', L.shelf.x, L.shelf.z, { zone: 1.6, reg: 'camp' });
add('cash', 'cash', L.cash.x, L.cash.z, { solids: F.cash, zone: 1.4, reg: 'camp', okWith: ['cashSpot'] });
add('cashSpot', null, L.cash.x - 1.2, L.cash.z - 0.4, { stand: 0.45, reg: 'camp', okWith: ['cash'] });
add('bench', 'bench', L.bench.x, L.bench.z, { solids: F.bench, reg: 'camp' });
add('benchZone', 'benchZone', L.benchZone.x, L.benchZone.z, { zone: 1.5, reg: 'camp', same: ['pad:bench'] });
add('pad:bench', 'padBench', L.pads.bench.x, L.pads.bench.z, { pad: true, reg: 'camp', same: ['benchZone'] });
add('chest', 'chest', L.chest.x, L.chest.z, { solids: F.chest, reg: 'camp' });
add('reserveZone', null, L.chest.x, L.chest.z + 1.45, { zone: 1.3, reg: 'camp', okWith: ['chest'] });
const supply = CP.loot.find((s) => s.id === 'supply')!;
add('supply', null, supply.x, supply.z + 0.2, { reg: 'camp' });
add('loot:supply', null, supply.x, supply.z, { zone: 1.3, reg: 'camp' });
add('spawn', 'spawn', L.spawn.x, L.spawn.z, { stand: 0.45, reg: 'camp' });
add('campPad', 'campPad', L.campPad.x, L.campPad.z, { pad: true, reg: 'camp' });
add('up:stall', 'padBed', CP.up.stall!.x, CP.up.stall!.z, { up: true, reg: 'camp' });
['nw', 'sw', 'e', 'se'].forEach((k, i) => { const m = CP.masts[i]!; add(`mast:${k}`, null, m.x, m.z, { solids: [[0, 0, m.r]], reg: 'camp', pocket: true, h: 6 }); });

// ---- bande est (niv. 2 ; tente 5 au niv. 4) et bande ouest (niv. 3 ; tente 6 au niv. 4)
const X = { ...L.ext, ...CP.ext2 };
add('armory', 'armory', X.armory.x, X.armory.z, { solids: F.armory, reg: 'campE', h: 3 });
add('pad:armory', 'padExt', X.armory.pad.x, X.armory.pad.z, { pad: true, reg: 'campE', soft: 0.6 });
add('house1', 'house', X.house1.x, X.house1.z, { solids: F.house1, reg: 'campE', h: 3 });
add('pad:house1', 'padExt', X.house1.pad.x, X.house1.pad.z, { pad: true, reg: 'campE', never: ['pad:armory'] });
add('house2', 'house', X.house2.x, X.house2.z, { solids: F.house2, reg: 'campE', h: 3 });
add('pad:house2', 'padExt', X.house2.pad.x, X.house2.pad.z, { pad: true, reg: 'campE' });
add('house5', 'house', X.house5.x, X.house5.z, { solids: F.house5, reg: 'campE', h: 3 });
add('pad:house5', 'padExt', X.house5.pad.x, X.house5.pad.z, { pad: true, reg: 'campE', soft: 0.4 });
L.huntRest.forEach((p, i) => add(`huntRest${i}`, null, p.x, p.z, { stand: 0.45, reg: 'campE' }));
add('infirmary', 'infirmary', X.infirmary.x, X.infirmary.z, { solids: F.infirmary, reg: 'campW', h: 3 });
add('pad:infirmary', 'padExt', X.infirmary.pad.x, X.infirmary.pad.z, { pad: true, reg: 'campW', soft: 0.6 });
add('house3', 'house', X.house3.x, X.house3.z, { solids: F.house3, reg: 'campW', h: 3 });
add('pad:house3', 'padExt', X.house3.pad.x, X.house3.pad.z, { pad: true, reg: 'campW', never: ['pad:infirmary'] });
add('house4', 'house', X.house4.x, X.house4.z, { solids: F.house4, reg: 'campW', h: 3 });
add('pad:house4', 'padExt', X.house4.pad.x, X.house4.pad.z, { pad: true, reg: 'campW' });
add('house6', 'house', X.house6.x, X.house6.z, { solids: F.house6, reg: 'campW', h: 3 });
add('pad:house6', 'padExt', X.house6.pad.x, X.house6.pad.z, { pad: true, reg: 'campW' });
// ---- miradors de l'enceinte (niv. 3)
const corner = (id: string) => L.corners.find((c) => c.id === id)!;
const TP = L.towerPads;
add('towerNE', 'cornerTower', corner('towerNE').x, corner('towerNE').z, { solids: F.towerNE, reg: 'wall', pocket: true, h: 6 });
add('pad:towerNE', 'padCornerTower', TP.towerNE!.x, TP.towerNE!.z, { pad: true, reg: 'campE', never: ['pad:house1'] });
add('towerNW', 'cornerTower', corner('towerNW').x, corner('towerNW').z, { solids: F.towerNW, reg: 'wall', pocket: true, h: 6 });
add('pad:towerNW', 'padCornerTower', TP.towerNW!.x, TP.towerNW!.z, { pad: true, reg: 'campW', never: ['pad:house3'] });
add('towerSW', 'cornerTower', corner('towerSW').x, corner('towerSW').z, { solids: F.towerSW, reg: 'wall', pocket: true, h: 6 });
add('pad:towerSW', 'padCornerTower', TP.towerSW!.x, TP.towerSW!.z, { pad: true, reg: 'campW', never: ['pad:house6'], soft: 0.5 });

// ---- devant le Refuge
L.lanes.forEach((lane, i) => lane.forEach((p) => add(`lane${i}:${p.z}`, 'lanes', p.x, p.z, { stand: 0.45, reg: 'out' })));
const G = CP.checkpoint.guerite;
add('guerite', null, G.x, G.z, { solids: F.guerite, reg: 'out', h: G.h });
add('pad:farmer', 'padRecruit', L.pads.farmer.x, L.pads.farmer.z, { pad: true, reg: 'out', never: ['pad:scav'] });
add('pad:lumber', 'padRecruit', L.pads.lumber.x, L.pads.lumber.z, { pad: true, reg: 'out', never: ['pad:fisher'] });
add('pad:cashier', 'padRecruit', L.pads.cashier.x, L.pads.cashier.z, { pad: true, reg: 'out' });
add('pad:porter', 'padRecruit', L.pads.porter.x, L.pads.porter.z, { pad: true, reg: 'out' });
add('pad:scav', 'padRecruit', L.pads.scav.x, L.pads.scav.z, { pad: true, reg: 'out', never: ['pad:farmer'], same: ['pad:farmer'] });
add('pad:fisher', 'padRecruit', L.pads.fisher.x, L.pads.fisher.z, { pad: true, reg: 'out', never: ['pad:lumber'], same: ['pad:lumber'] });
add('bus', 'vehicle', L.bus.x, L.bus.z, { solids: F.bus, reg: 'out', h: 2, okWith: ['garage'] });
// Le garage du Refuge autour du pick-up : un bac (murets h 0,8, fond h 2,8 ; le toit se replie, il ne compte pas).
{
  const G = CP.garage;
  add('garage', null, (G.x0 + G.x1) / 2, (G.z0 + G.z1) / 2, { box: [G.x1 - G.x0, G.z1 - G.z0], reg: 'out', h: 2.8, okWith: ['bus'] });
}
add('busPad', 'padVehicle', L.busPad.x, L.busPad.z, { pad: true, reg: 'out', soft: 0.6 });
for (const s of CP.seals) {
  if (s.group === 'sewers') add('pad:seal:sewers', null, s.pad.x, s.pad.z, { pad: true, reg: 'out' });
}
add('pad:family', null, CP.pads.family.x, CP.pads.family.z, { pad: true, reg: 'out' });
add('caravan', 'caravan', CP.caravan.cart.x, CP.caravan.cart.z, { solids: F.caravan, reg: 'out', h: 2 });
add('caravanZone', 'caravan', CP.caravan.zone.x, CP.caravan.zone.z, { zone: 1.5, reg: 'out' });

// ---- noeuds de recuperation
const ROLE_OF: Record<string, string | null> = { wreck: 'scrap', tank: 'pump', rubble: 'rock', pole: null, pallet: null, shelf: null };
for (const n of CP.salvage) {
  const f = CP.nodeFoot[n.kind];
  const reg: Reg = n.zone === 'station' ? 'station' : n.id === 'pole8' ? 'quay' : 'out';
  const inBlock = (n.kind === 'wreck' || n.kind === 'tank') && n.zone !== 'station';
  add(n.id, ROLE_OF[n.kind] ?? null, n.x, n.z, {
    ...(f.length ? { solids: f } : { zone: 0.5 }), ry: n.ry, reg, inBlock, node: n.kind, stand: pt(n.stand),
  });
}

// ---- bouchons et places de remorquage
for (const j of CP.jams) {
  j.cars.forEach((c, i) => {
    const id = j.id === 'north' ? 'jam:north' : `jam:${j.id}${i + 1}`;
    // La voiture 4 du supermarche est deja dans le bloc du bouchon ; la camionnette de l'hopital touche l'ambulance 1 (un accrochage).
    const ok = j.id === 'hospital' && c.model === 'van' ? ['jam:hospital2'] : undefined;
    add(id, null, c.x, c.z, { solids: c.foot, ry: c.ry, reg: 'out', jamStand: pt(c.stand), inBlock: j.id === 'market' && i === 3, ...(ok ? { okWith: ok } : {}) });
    if (j.id === 'north') add('jam:north:towed', null, c.tow.x, c.tow.z, { solids: c.foot, ry: c.tow.ry, reg: 'out' });
    else add(`tow:${j.id}${i + 1}`, null, c.tow.x, c.tow.z, { solids: c.foot, ry: c.tow.ry, reg: 'out', inBlock: true, late: true });
  });
}
const BB = CP.decor.burntBus;
add('decor:burntBus', null, BB.x, BB.z, { solids: BB.foot, ry: BB.ry, reg: 'out', inBlock: true });

// ---- la Rue Haute
add('radio', 'radio', L.radio.x, L.radio.z, { solids: F.radio, reg: 'out', h: 3 });
add('pad:radio', 'padRadio', L.pads.radio.x, L.pads.radio.z, { pad: true, reg: 'out' });
for (const s of CP.sectors) add(`pad:sec:${s.id}`, null, s.pad.x, s.pad.z, { pad: true, reg: 'out' });
for (const s of CP.loot) {
  if (s.id === 'supply') continue;
  add(`loot:${s.id}`, 'cache', s.x, s.z, { zone: 1.3, reg: s.zone === 'farm' ? 'farm' : s.zone === 'station' ? 'station' : 'out' });
}
for (const s of CP.seals) {
  if (s.group === 'sewers') continue;
  add(`pad:seal:${s.group}`, null, s.pad.x, s.pad.z, { pad: true, reg: s.group === 'er' ? 'farm' : s.group === 'quay' ? 'quay' : 'out' });
}

// ---- la cour de l'hopital
add('farmhouse', 'farmhouse', L.farmhouse.x, L.farmhouse.z, { solids: F.farmhouse, reg: 'farm' });
add('helipad', null, CP.helipad.x, CP.helipad.z, { reg: 'farm' });
add('windsock', null, CP.windsock.x, CP.windsock.z, { solids: F.windsock, reg: 'farm' });
add('pad:helipad', null, CP.pads.helipad.x, CP.pads.helipad.z, { pad: true, reg: 'farm' });
const GW = 4.4, GD = 3.0;
L.fields.forEach((f, i) => add(`field${i + 1}`, 'field', f.x, f.z, { box: [GW, GD], reg: 'farm' }));
add('pad:field1', 'padField', L.pads.field1.x, L.pads.field1.z, { pad: true, reg: 'farm' });
add('pad:field2', 'padField', L.pads.field2.x, L.pads.field2.z, { pad: true, reg: 'farm' });
add('pad:field3', 'padField', L.pads.field3.x, L.pads.field3.z, { pad: true, reg: 'farm' });
add('warehouse', 'warehouse', X.warehouse.x, X.warehouse.z, { solids: F.warehouse, reg: 'farm' });
add('pad:warehouse', 'padExt', X.warehouse.pad.x, X.warehouse.pad.z, { pad: true, reg: 'farm' });
for (const t of L.farmTowers) {
  add(t.id, 'farmTower', t.x, t.z, { solids: F[t.id], reg: 'wall', pocket: true });
  add(`pad:${t.id}`, 'padFarmTower', t.pad.x, t.pad.z, { pad: true, reg: 'farm' });
}
add('farmWallPad', 'farmWallPad', L.farmWallPad.x, L.farmWallPad.z, { pad: true, reg: 'out' });
add('farmPost', null, CP.farmPost.x, CP.farmPost.z, { stand: 0.45, reg: 'farm' });

// ---- le canal
add('dock', 'dock', L.dock.x, L.dock.z, { reg: 'quay', vol: [L.dock.x - 1.2, L.dock.x + 1.2, 28.4] });
add('fishSpot', 'fishSpot', L.fishSpot.x, L.fishSpot.z, { stand: 0.45, reg: 'quay' });
add('pad:dock', 'padDock', L.pads.dock.x, L.pads.dock.z, { pad: true, reg: 'quay' });

// ---- l'echangeur, le depot
add('quarryShed', 'quarryShed', L.quarryShed.x, L.quarryShed.z, { solids: F.quarry, reg: 'out', h: 3 });
add('pad:quarry', 'padQuarry', L.pads.quarry.x, L.pads.quarry.z, { pad: true, reg: 'out' });
add('brickworks', 'brickworks', L.brickworks.x, L.brickworks.z, { solids: F.brickworks, reg: 'out', h: 5 });
add('brickIn', 'brickIn', L.brickIn.x, L.brickIn.z, { zone: 1.35, reg: 'out' });
add('brickOut', 'brickOut', L.brickOut.x, L.brickOut.z, { zone: 1.35, reg: 'out' });
add('pad:brickworks', 'padBrickworks', L.pads.brickworks.x, L.pads.brickworks.z, { pad: true, reg: 'out' });

// ---- le supermarche
L.pumps.forEach((p, i) => add(`pump${i + 1}`, 'pump', p.x, p.z, { solids: [[0, 0, CP.decor.pumps[i]!.r]], reg: 'station' }));
CP.decor.canopyPosts.forEach((p, i) => add(`canopyPost${i}`, 'canopy', p.x, p.z, { solids: [[0, 0, p.r]], reg: 'station' }));
const ST = CP.store;
add('decor:storeBox', null, (ST.x0 + ST.x1) / 2, (ST.z0 + ST.z1) / 2, { box: [ST.x1 - ST.x0, ST.z1 - ST.z0], reg: 'station', store: true });
add('foundry', 'foundry', L.foundry.x, L.foundry.z, { solids: F.foundry, reg: 'station', h: 4 });
add('foundryIn', 'foundryIn', L.foundryIn.x, L.foundryIn.z, { zone: 1.35, reg: 'station' });
add('foundryOut', 'foundryOut', L.foundryOut.x, L.foundryOut.z, { zone: 1.35, reg: 'station' });
add('pad:foundry', 'padFoundry', L.pads.foundry.x, L.pads.foundry.z, { pad: true, reg: 'station' });

// ---- evenements
const regOf = (z: string | null): Reg => (z === 'farm' ? 'farm' : z === 'station' ? 'station' : 'out');
L.spots.cache.forEach((s, i) => add(`cache${i}`, 'cache', s.x, s.z, { zone: 1.3, reg: regOf(s.zone) }));
L.spots.drop.forEach((s, i) => add(`drop${i}`, 'drop', s.x, s.z, { zone: 1.7, reg: regOf(s.zone) }));
L.spots.rescue.forEach((s, i) => add(`rescue${i}`, 'rescue', s.x, s.z, { zone: 1.8, reg: regOf(s.zone) }));

// ---- decor (obstacles a respecter)
const D = CP.decor;
add('decor:towTruck', null, D.towTruck.x, D.towTruck.z, { solids: D.towTruck.foot, ry: D.towTruck.ry, reg: 'out' });
add('decor:armyTruck', null, D.armyTruck.x, D.armyTruck.z, { solids: D.armyTruck.foot, ry: D.armyTruck.ry, reg: 'out' });
for (const s of D.impound) add(`decor:impound${s.x},${s.z}`, null, s.x, s.z, { solids: s.foot, reg: 'out' });
for (const m of D.mounds) add(`decor:mound${m.x},${m.z}`, null, m.x, m.z, { solids: [[0, 0, m.r]], reg: 'out' });
for (const m of D.piers) add(`decor:pier${m.x},${m.z}`, null, m.x, m.z, { solids: [[0, 0, m.r]], reg: 'out' });
add('decor:sign', null, D.sign.x, D.sign.z, { solids: [[0, 0, D.sign.r]], reg: 'station' });
for (const p of D.erPosts) add(`decor:erPost${p.x}`, null, p.x, p.z, { solids: [[0, 0, p.r]], reg: 'farm' });
// ---- terrains en ruine du Refuge
for (const l of CP.lots) {
  l.spots.forEach((s, i) => {
    if (l.id === 'east') add(`lot:east${i}`, null, s.x, s.z, { zone: 0.6, reg: 'out', okWith: ['towerNE'] });
    else add(`lot:west${i}`, null, s.x, s.z, { zone: 0.6, reg: 'any', okWith: ['towerNW', 'towerSW'], never: ['pad:house3', 'pad:towerNW', 'pad:house4'] });
  });
}
// ---- rodeurs de jour
for (const s of CP.sectors) s.homes.forEach((h, i) => add(`home:${s.id}${i}`, null, h.x, h.z, { stand: 0.45, reg: 'out' }));
// ---- emplacements de decor du Refuge
for (const [k, a] of Object.entries(CP.anchors)) {
  add(`anchor:${k}`, null, a.x, a.z, k === 'toilets' ? { solids: a.foot, reg: 'out' } : { solids: a.foot, reg: 'camp', pocket: true });
}
// ---- bouches de la horde
for (const m of CP.mouths) add(`mouth:${m.id}`, null, m.x, m.z, { zone: 0.6, reg: 'any' });

// ------------------------------------------------------------------ decor du Refuge (M7), s'il existe
async function decorSolids(): Promise<{ list: Disc[]; note: string }> {
  const suffix = '';
  try {
    const m = (await import(`../src/city/camp${suffix}.ts`)) as { REFUGE_DECOR_SOLIDS?: Disc[] };
    const list = Array.isArray(m.REFUGE_DECOR_SOLIDS) ? m.REFUGE_DECOR_SOLIDS : [];
    return { list, note: `decor du Refuge : ${list.length} cercles` };
  } catch (e) {
    return { list: [], note: `decor du Refuge non lu (${String(e).split('\n')[0]!.slice(0, 80)})` };
  }
}

// ------------------------------------------------------------------ controles
const problems: string[] = [];
const warn: string[] = [];
const Pb = (m: string) => problems.push(m);
const W = (m: string) => warn.push(m);

interface Sol { x: number; z: number; r: number; o: Obj }
interface Bx extends Box { o: Obj }

const CAMP_SIZES: [number, number][] = [[L.campSizes[1]!.minX, L.campSizes[1]!.maxX], [L.campSizes[2]!.minX, L.campSizes[2]!.maxX], [L.campSizes[3]!.minX, L.campSizes[3]!.maxX]];
const CAMP_Z: [number, number] = [CAMP.minZ, CAMP.maxZ];
const GATE = CAMP.gate;
const BLOCKS = CP.blocks;
const M = 1.6;

const solidsOf = (o: Obj): Sol[] => placeFoot(o.solids ?? [], o.x, o.z, o.ry ?? 0).map((c) => ({ ...c, o }));
const boxOf = (o: Obj): Bx | null => (o.box ? { x0: o.x - o.box[0] / 2, x1: o.x + o.box[0] / 2, z0: o.z - o.box[1] / 2, z1: o.z + o.box[1] / 2, o } : null);
const circBoxDist = (c: { x: number; z: number; r: number }, b: Box) => {
  const dx = Math.max(b.x0 - c.x, 0, c.x - b.x1);
  const dz = Math.max(b.z0 - c.z, 0, c.z - b.z1);
  return Math.hypot(dx, dz) - c.r;
};
const boxBoxGap = (a: Box, b: Box) => {
  const dx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);
  const dz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return dx > 0 || dz > 0 ? Math.hypot(dx, dz) : -Math.min(a.x1 - b.x0, b.x1 - a.x0, a.z1 - b.z0, b.z1 - a.z0);
};
const ok = (a: Obj, b: Obj) => (a.okWith ?? []).includes(b.id) || (b.okWith ?? []).includes(a.id) || (a.same ?? []).includes(b.id);
const late = (a: Obj, b: Obj) => (a.late && b.pad) || (b.late && a.pad);
const decorLike = (o: Obj) => o.id.startsWith('decor:') || o.id.startsWith('refuge:');
const zoneR = (o: Obj): number => (o.pad ? 1.45 : o.up ? 1.0 : o.zone ?? (typeof o.stand === 'number' ? o.stand : 0));

function check(): void {
  const nodes: [number, number][] = [];
  const boxes: Box[] = [];
  for (const [x0, x1] of CAMP_SIZES) boxes.push({ x0, x1, z0: CAMP_Z[0], z1: CAMP_Z[1] });
  boxes.push({ x0: FARM.minX, x1: FARM.maxX, z0: FARM.minZ, z1: FARM.maxZ });
  boxes.push({ x0: STATION.minX, x1: STATION.maxX, z0: STATION.minZ, z1: STATION.maxZ });
  for (const b of BLOCKS) boxes.push(b);
  for (const b of boxes) nodes.push([b.x0 - M, b.z0 - M], [b.x1 + M, b.z0 - M], [b.x0 - M, b.z1 + M], [b.x1 + M, b.z1 + M]);
  const corridors: (Box & { n: string; ok?: string[] })[] = [
    { n: 'porte nord', x0: -GATE, x1: GATE, z0: -12.9, z1: -9.1, ok: ['jam:north'] },
    { n: 'porte sud', x0: -GATE, x1: GATE, z0: 9.1, z1: 12.9 },
    { n: 'allee nord-sud', x0: -1.6, x1: 1.6, z0: -11, z1: 11 },
    { n: 'porte ouest niv1', x0: -14.9, x1: -11.1, z0: -2.25, z1: 2.25 },
    { n: 'porte ouest niv3', x0: -20.9, x1: -17.1, z0: -2.25, z1: 2.25 },
    { n: 'allee ouest', x0: -19, x1: -1.6, z0: -1.4, z1: 1.4 },
    { n: 'porte est hopital', x0: FARM.maxX - 1.9, x1: FARM.maxX + 1.9, z0: -2.25, z1: 2.25 },
    { n: 'porte sud hopital', x0: FARM.gateX - 2.4, x1: FARM.gateX + 2.4, z0: 9.1, z1: 12.9, ok: ['jam:hospital'] },
    { n: 'porte ouest supermarche', x0: STATION.minX - 1.9, x1: STATION.minX + 1.9, z0: STATION.gateZ - 2.7, z1: STATION.gateZ + 2.7, ok: ['jam:market'] },
    { n: 'trouee du quai', x0: -3.6, x1: 7.6, z0: 20.8, z1: 26.6 },
  ];

  const live = O;
  const solids = live.flatMap(solidsOf);
  const bxs = live.map(boxOf).filter((b): b is Bx => b !== null);
  const obstacles: ({ c: Sol; b?: undefined } | { b: Bx; c?: undefined })[] = [...solids.map((c) => ({ c })), ...bxs.map((b) => ({ b }))];

  // 1. obstacles entre eux (0,9 m dans le camp hors poches, 0,15 m ailleurs)
  const GAP = (a: Obj, b: Obj) => (a.reg === 'camp' && b.reg === 'camp' && !a.pocket && !b.pocket ? 0.9 : 0.15);
  for (let i = 0; i < obstacles.length; i++) {
    for (let j = i + 1; j < obstacles.length; j++) {
      const A = obstacles[i]!;
      const B = obstacles[j]!;
      const oa = (A.c ?? A.b)!.o;
      const ob = (B.c ?? B.b)!.o;
      if (oa === ob || ok(oa, ob) || late(oa, ob) || (decorLike(oa) && decorLike(ob))) continue;
      let gap: number;
      if (A.c && B.c) gap = Math.hypot(A.c.x - B.c.x, A.c.z - B.c.z) - A.c.r - B.c.r;
      else if (A.c) gap = circBoxDist(A.c, B.b!);
      else if (B.c) gap = circBoxDist(B.c, A.b!);
      else gap = boxBoxGap(A.b!, B.b!);
      const need = GAP(oa, ob);
      if (gap < need) Pb(`obstacles trop proches : ${oa.id} / ${ob.id} (ecart ${gap.toFixed(2)} < ${need})`);
    }
  }
  // 2. zones : pas sur un obstacle
  const zones = live.filter((o) => zoneR(o) > 0);
  for (const z of zones) {
    for (const s of solids) {
      if (s.o === z || ok(z, s.o) || late(z, s.o)) continue;
      const d = Math.hypot(z.x - s.x, z.z - s.z) - s.r;
      const minD = z.stand ? 0.45 : 0.6;
      if (d < minD) Pb(`zone sur un obstacle : ${z.id} dans ${s.o.id} (${d.toFixed(2)})`);
    }
    for (const b of bxs) {
      if (b.o === z || ok(z, b.o)) continue;
      const d = circBoxDist({ x: z.x, z: z.z, r: 0 }, b);
      if (d < (z.stand ? 0.45 : 0.6)) Pb(`zone sur un bac : ${z.id} dans ${b.o.id} (${d.toFixed(2)})`);
      else if (z.pad && d < 1.45 - (z.soft ?? 0)) W(`anneau de ${z.id} sous ${b.o.id} (${d.toFixed(2)})`);
    }
  }
  // 3. zones entre elles
  for (let i = 0; i < zones.length; i++) {
    for (let j = i + 1; j < zones.length; j++) {
      const a = zones[i]!;
      const b = zones[j]!;
      if (ok(a, b) || (a.stand && b.stand) || (a.stand && !b.pad) || (b.stand && !a.pad)) continue;
      if ((a.stand && b.pad) || (b.stand && a.pad)) continue;
      if ((a.never ?? []).includes(b.id) || (b.never ?? []).includes(a.id)) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      const need = zoneR(a) + zoneR(b) - 0.05;
      if (d < need) Pb(`zones qui se recouvrent : ${a.id} / ${b.id} (${d.toFixed(2)} < ${need.toFixed(2)})`);
    }
  }
  // 4. couloirs libres
  for (const c of corridors) {
    for (const s of solids) {
      if ((c.ok ?? []).some((k) => s.o.id.startsWith(k))) continue;
      if (circBoxDist(s, c) < 0.05) Pb(`obstacle dans le couloir ${c.n} : ${s.o.id}`);
    }
    for (const b of bxs) if (boxBoxGap(b, c) < 0.05) Pb(`bac dans le couloir ${c.n} : ${b.o.id}`);
  }
  // 5. noeuds de navigation
  for (const [nx, nz] of nodes) {
    for (const s of solids) {
      if (Math.hypot(nx - s.x, nz - s.z) < s.r + 0.6) Pb(`obstacle sur un noeud de navigation (${nx.toFixed(1)}, ${nz.toFixed(1)}) : ${s.o.id}`);
    }
  }
  // 6. rien dans un bloc de navigation, sauf epaves declarees
  for (const o of live) {
    if (o.inBlock) continue;
    for (const b of BLOCKS) {
      if (o.x > b.x0 - 0.2 && o.x < b.x1 + 0.2 && o.z > b.z0 - 0.2 && o.z < b.z1 + 0.2) Pb(`dans un bloc de navigation : ${o.id}`);
    }
  }
  // 6b. le magasin ferme
  const store = live.find((o) => o.store);
  if (store) {
    const sb = boxOf(store)!;
    for (const o of live) {
      if (o === store || o.id.startsWith('decor:')) continue;
      const pts: [number, number][] = [[o.x, o.z], ...(Array.isArray(o.stand) ? [o.stand] : []), ...(o.jamStand ? [o.jamStand] : [])];
      for (const [x, z] of pts) if (circBoxDist({ x, z, r: 0 }, sb) < 0.6) Pb(`dans le magasin ferme : ${o.id}`);
    }
  }
  // 7. regions et allee de reparation
  const inside = (o: Obj, b: Box) => o.x > b.x0 && o.x < b.x1 && o.z > b.z0 && o.z < b.z1;
  const camp1: Box = { x0: CAMP.minX, x1: CAMP.maxX, z0: CAMP.minZ, z1: CAMP.maxZ };
  const campAll: Box = { x0: -19, x1: 19, z0: CAMP.minZ, z1: CAMP.maxZ };
  const farm: Box = { x0: FARM.minX, x1: FARM.maxX, z0: FARM.minZ, z1: FARM.maxZ };
  const st: Box = { x0: STATION.minX, x1: STATION.maxX, z0: STATION.minZ, z1: STATION.maxZ };
  for (const o of live) {
    if (o.reg === 'camp' && !inside(o, camp1)) Pb(`hors du camp niv. 1 : ${o.id}`);
    if (o.reg === 'campE' && !(inside(o, campAll) && o.x > 13)) Pb(`hors de la bande est : ${o.id}`);
    if (o.reg === 'campW' && !(inside(o, campAll) && o.x < -13)) Pb(`hors de la bande ouest : ${o.id}`);
    if (o.reg === 'farm' && !inside(o, farm)) Pb(`hors de la cour de l'hopital : ${o.id}`);
    if (o.reg === 'station' && !inside(o, st)) Pb(`hors du supermarche : ${o.id}`);
    if (o.reg === 'out' && (inside(o, campAll) || inside(o, farm) || inside(o, st))) Pb(`dans un enclos (doit etre dehors) : ${o.id}`);
    if ((o.reg === 'camp' || o.reg === 'campE' || o.reg === 'campW') && !o.pocket) {
      for (const s of solidsOf(o)) {
        const dz = Math.min(s.z - CAMP.minZ, CAMP.maxZ - s.z) - s.r;
        if (dz < 0.9) Pb(`trop pres du mur nord/sud : ${o.id} (${dz.toFixed(2)})`);
      }
      const b = boxOf(o);
      if (b && (b.z0 - CAMP.minZ < 0.9 || CAMP.maxZ - b.z1 < 0.9)) Pb(`bac trop pres du mur nord/sud : ${o.id}`);
    }
    if (o.reg === 'camp' && !o.pocket) {
      for (const s of solidsOf(o)) {
        const dx = Math.min(s.x - CAMP.minX, CAMP.maxX - s.x) - s.r;
        if (dx < 0.9) Pb(`trop pres du mur est/ouest (niv. 1) : ${o.id} (${dx.toFixed(2)})`);
      }
      const b = boxOf(o);
      if (b && (b.x0 - CAMP.minX < 0.9 || CAMP.maxX - b.x1 < 0.9)) Pb(`bac trop pres du mur est/ouest : ${o.id}`);
    }
  }
  // 8. roles de la vallee : plus de 2 m
  for (const o of live) {
    if (!o.role) continue;
    const ref = VALLEY[o.role];
    if (!ref) { Pb(`role inconnu ${o.role} (${o.id})`); continue; }
    for (const [vx, vz] of ref) {
      const d = Math.hypot(o.x - vx, o.z - vz);
      if (d < 2.0) Pb(`trop pres de la vallee (${o.role}) : ${o.id} a ${d.toFixed(2)} m de (${vx}, ${vz})`);
    }
  }
  // 9. rien de haut au sud du camp (R3)
  for (const o of live) if ((o.h ?? 0) > 1.6 && o.z > 11 && o.z < 14.5 && Math.abs(o.x) < 20) Pb(`trop haut au sud du camp : ${o.id}`);
  // 10. places debout des noeuds et des bouchons
  const RAD: Record<string, number> = { wreck: 2.7, tank: 2.0, pole: 2.4, pallet: 2.2, shelf: 1.8, rubble: 2.4 };
  const inBlockPt = (x: number, z: number, m: number) => BLOCKS.some((b) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m);
  for (const o of live) {
    for (const [s, reach] of [[Array.isArray(o.stand) ? o.stand : null, RAD[o.node ?? ''] ?? 0], [o.jamStand ?? null, 3.2]] as [[number, number] | null, number][]) {
      if (!s) continue;
      const [x, z] = s;
      if (inBlockPt(x, z, 0.6)) Pb(`place debout dans/au bord d'un bloc : ${o.id} (${x}, ${z})`);
      for (const c of solids) if (Math.hypot(x - c.x, z - c.z) - c.r < 0.45) Pb(`place debout sur un obstacle : ${o.id} dans ${c.o.id}`);
      if (Math.hypot(x - o.x, z - o.z) > reach - 0.2) Pb(`place debout hors de portee : ${o.id} (${Math.hypot(x - o.x, z - o.z).toFixed(2)} > ${reach} - 0.2)`);
    }
    if (!o.inBlock && zoneR(o) > 0 && !o.id.startsWith('mouth:') && inBlockPt(o.x, o.z, 0.6)) Pb(`cible au bord d'un bloc : ${o.id}`);
  }
  // 11. bouches de la horde : loin des murs et des obstacles
  const wallsOf = (b: Box): [number, number, number, number][] => [[b.x0, b.z0, b.x1, b.z0], [b.x0, b.z1, b.x1, b.z1], [b.x0, b.z0, b.x0, b.z1], [b.x1, b.z0, b.x1, b.z1]];
  const segD = (x: number, z: number, [x1, z1, x2, z2]: [number, number, number, number]) => {
    const dx = x2 - x1, dz = z2 - z1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - x1 - t * dx, z - z1 - t * dz);
  };
  const wallBoxes: Box[] = [...CAMP_SIZES.map(([x0, x1]) => ({ x0, x1, z0: CAMP_Z[0], z1: CAMP_Z[1] })), farm, st, ...BLOCKS, ...(store ? [boxOf(store)!] : [])];
  for (const m of live.filter((o) => o.id.startsWith('mouth:'))) {
    for (const b of wallBoxes) for (const w of wallsOf(b)) if (segD(m.x, m.z, w) < 0.6) Pb(`bouche contre un mur : ${m.id} (${segD(m.x, m.z, w).toFixed(2)})`);
    if (inBlockPt(m.x, m.z, 0)) Pb(`bouche dans un bloc : ${m.id}`);
    for (const c of solids) if (Math.hypot(m.x - c.x, m.z - c.z) - c.r < 0.6) Pb(`bouche sur un obstacle : ${m.id} / ${c.o.id}`);
  }
  // 12. reparation de la cloture : repairStand() trouve une place interieure pour chaque troncon,
  // a chaque taille du camp (troncons comme Palisade : coupes tous les 2,6 m environ).
  const LV_OF = (id: string) => (/^(armory|house1|house2|pad:armory|pad:house1|pad:house2|huntRest)/.test(id) ? 2
    : /^(infirmary|house3|house4|tower[NS][EW]|pad:infirmary|pad:house3|pad:house4|pad:tower[NS])/.test(id) ? 3
      : /^(house5|house6|pad:house5|pad:house6)/.test(id) ? 4 : 1);
  const s0 = L.stall.x - L.stall.w / 2, s1 = L.stall.x + L.stall.w / 2;
  for (const [lv, [minX, maxX]] of [[1, CAMP_SIZES[0]!], [2, CAMP_SIZES[1]!], [3, CAMP_SIZES[2]!], [4, CAMP_SIZES[2]!]] as [number, [number, number]][]) {
    const minZ = CAMP_Z[0], maxZ = CAMP_Z[1];
    const runs: [number, number, number, number][] = [[minX, minZ, -GATE, minZ], [GATE, minZ, maxX, minZ], [maxX, minZ, maxX, maxZ]];
    let x = maxX;
    for (const [c0, c1] of ([[-GATE, GATE], [s0, s1]] as [number, number][]).sort((a, b) => b[1] - a[1])) {
      if (x > c1 + 0.01) runs.push([x, maxZ, c1, maxZ]);
      x = Math.min(x, c0);
    }
    if (x > minX) runs.push([x, maxZ, minX, maxZ]);
    runs.push([minX, maxZ, minX, minZ]);
    const sol: Disc[] = solids.filter((c) => LV_OF(c.o.id) <= lv && !c.o.late);
    const bx: Box[] = bxs.filter((b) => LV_OF(b.o.id) <= lv);
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    for (const [x1, z1, x2, z2] of runs) {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const k = Math.max(1, Math.round(len / 2.6));
      for (let i = 0; i < k; i++) {
        const ax = x1 + (x2 - x1) * i / k, az = z1 + (z2 - z1) * i / k;
        const bx2 = x1 + (x2 - x1) * (i + 1) / k, bz2 = z1 + (z2 - z1) * (i + 1) / k;
        const fx = (ax + bx2) / 2, fz = (az + bz2) / 2;
        if (Math.abs(fx - minX) < 0.01 && Math.abs(fz) < 2.75) continue; // porte ouest
        const inward = { x: cx - fx, z: cz - fz };
        const p = repairStand({ x1: ax, z1: az, x2: bx2, z2: bz2 }, inward, sol, bx);
        // Exige le cote interieur (le repli exterieur de repairStand ne compte pas ici).
        let nx = -(bz2 - az), nz = bx2 - ax;
        if (nx * inward.x + nz * inward.z < 0) { nx = -nx; nz = -nz; }
        const inner = p && (p.x - fx) * nx + (p.z - fz) * nz > 0;
        if (!inner) Pb(`troncon sans place de reparation (niv. ${lv}) : (${fx.toFixed(1)}, ${fz.toFixed(1)})`);
      }
    }
  }

  console.log(`${live.length} objets, ${solids.length} cercles, ${bxs.length} bacs, ${nodes.length} noeuds`);
  for (const w of warn) console.log('  (info)', w);
  for (const p of problems) console.log('  PROBLEME', p);
  console.log(problems.length ? `${problems.length} probleme(s)` : 'plan OK');
}

// ------------------------------------------------------------------ R1 (check2.mjs)
function checkR1(): number {
  const HMAX: Record<string, number> = {
    sawmill: 4.0, shelter: 3.6, kitchen: 3.6, campfire: 2.8, power: 3.0, chest: 4.6, bench: 1.8, stall: 1.6, dock: 1.8, helipad: 0.6, tower: 3.5,
    armory: 3.4, infirmary: 3.4, warehouse: 4.5, radio: 3.2, brickworks: 6.0, foundry: 5.0, quarryShed: 4.0, farmhouse: 3.2, guerite: 1.6,
    bus: 2.2, garage: 2.8, caravan: 2.2, 'jam:north:towed': 2.6, windsock: 1.0,
  };
  const hOf = (o: Obj): number => HMAX[o.id] ?? (o.id.startsWith('house') ? 4.5 : o.id.startsWith('tower') || o.id.startsWith('farmTower') ? 3.5 : o.id.startsWith('mast') ? 1.2
    : /^bed\d/.test(o.id) ? 1.8 : /^field\d/.test(o.id) ? 4.0 : o.id.startsWith('decor:') || o.id.startsWith('refuge:') ? 0 : o.id.startsWith('wreck') || o.id.startsWith('jam:') ? 1.6 : 0);
  const vols: { o: Obj; x0: number; x1: number; zN: number; d: number }[] = [];
  for (const o of O) {
    const h = hOf(o);
    if (h <= 1.7) continue;
    let x0: number, x1: number, zN: number;
    if (o.box) { x0 = o.x - o.box[0] / 2; x1 = o.x + o.box[0] / 2; zN = o.z - o.box[1] / 2; }
    else if (o.solids && o.solids.length) {
      const pts = placeFoot(o.solids, o.x, o.z, o.ry ?? 0);
      x0 = Math.min(...pts.map((p) => p.x - p.r)); x1 = Math.max(...pts.map((p) => p.x + p.r)); zN = Math.min(...pts.map((p) => p.z - p.r));
    } else if (o.vol) { [x0, x1, zN] = o.vol; }
    else continue;
    vols.push({ o, x0, x1, zN, d: (h - 1) / 1.28 });
  }
  const zR = (o: Obj) => (o.pad ? 1.45 : o.up ? 1.0 : o.zone ?? 0);
  let n = 0;
  for (const z of O) {
    if (zR(z) <= 0.55 && !z.pad) continue;
    if (z.id.startsWith('mouth:') || z.id.startsWith('home:')) continue;
    for (const v of vols) {
      if (v.o === z) continue;
      if (z.x < v.x0 - 0.3 || z.x > v.x1 + 0.3) continue;
      const north = v.zN - z.z;
      if (north > 0 && north < v.d + 0.3) {
        console.log(`  R1 cache : ${z.id} (${z.x}, ${z.z}) derriere ${v.o.id} (h ${hOf(v.o)}, ${north.toFixed(2)} m au nord, bande ${v.d.toFixed(2)})`);
        n++;
      }
    }
  }
  console.log(n ? `${n} zone(s) cachee(s)` : 'R1 OK');
  return n;
}

async function main(): Promise<void> {
  const deco = await decorSolids();
  // Les cercles du decor qui doublent un obstacle deja au plan (ancres, mats) ne comptent pas deux fois.
  const known = O.flatMap(solidsOf);
  let extra = 0;
  deco.list.forEach((c, i) => {
    if (known.some((k) => Math.hypot(k.x - c.x, k.z - c.z) < 0.05 && Math.abs(k.r - c.r) < 0.05)) return;
    const inCamp = c.x > -19 && c.x < 19 && c.z > CAMP.minZ && c.z < CAMP.maxZ;
    add(`refuge:${i}`, null, c.x, c.z, { solids: [[0, 0, c.r]], reg: inCamp ? 'any' : 'out', pocket: true });
    extra++;
  });
  console.log(`${deco.note}${deco.list.length ? ` (${extra} hors du plan)` : ''}`);
  check();
  const r1 = checkR1();
  process.exitCode = problems.length || r1 ? 1 : 0;
}
void main();
