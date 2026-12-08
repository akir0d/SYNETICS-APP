// Plan de la ville (brouillon d'architecte) + controle des chevauchements.
// node plan.mjs  -> liste des problemes (0 = ok)

// ------------------------------------------------------------------ vallee (reference, roles)
export const VALLEY = {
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

// ------------------------------------------------------------------ ville
// Chaque objet : id, role (cle de VALLEY ou null), x, z, [solids: [dx,dz,r]], [box: [w,d]], [zone: r], region
const O = [];
const add = (id, role, x, z, o = {}) => { O.push({ id, role, x, z, ...o }); return O[O.length - 1]; };


// ---- le Refuge, niveau 1 (x -13..13, z -11..11)
// Nord-ouest : le dortoir (grande tente, adosse au mur nord : il peut monter sans rien cacher).
add('shelter', 'shelter', -8.8, -8.6, { solids: [[-1.8, 0, 1.2], [0, 0, 1.2], [1.8, 0, 1.2]], reg: 'camp' });
add('pad:shelter', 'padShelter', -4.4, -7.6, { pad: true, reg: 'camp' });
add('crewHome', null, -11.8, -5.8, { stand: 0.45, reg: 'camp' });
// Centre-ouest : l'atelier de grillage (conteneur), fil a l'ouest, grillage a l'est (= sa zone de chantier).
add('sawmill', 'sawmill', -8.0, -3.3, { solids: [[-0.9, 0, 1.0], [0.9, 0, 1.0]], reg: 'camp' });
add('sawIn', 'sawIn', -11.4, -3.0, { zone: 1.35, reg: 'camp' });
add('sawOut', 'sawOut', -4.6, -3.0, { zone: 1.35, reg: 'camp' });
// Zone de service (chantier, fleche d'amelioration, reparation) : a 2,4 m au moins de toute pile.
add('pad:sawmill', 'padSawmill', -8.0, -0.9, { pad: true, reg: 'camp', same: ['up:sawmill'] });
add('up:sawmill', null, -8.0, -0.9, { up: true, reg: 'camp', same: ['pad:sawmill'] });
// Nord-est : le mirador de la porte nord, le mess (PC sous filet, brasero), le groupe electrogene.
add('tower', 'tower', 4.2, -9.7, { solids: [[0, 0, 1.3]], reg: 'camp', pocket: true });
add('pad:tower', 'padTower', 4.4, -6.4, { pad: true, reg: 'camp' });
add('campfire', 'campfire', 8.6, -7.4, { solids: [[0, 0, 1.1]], reg: 'camp' });
for (const [k, ox, oz] of [['farmer', -1.6, -1.4], ['lumber', 1.6, -1.4], ['scav', -1.7, 1.9], ['fisher', 1.8, 2.0], ['porter', 0, -2.1], ['cashier', 0, 2.4]]) {
  add(`rest:${k}`, null, 8.6 + ox, -7.4 + oz, { stand: 0.45, reg: 'camp' });
}
add('merc:rest', null, 6.0, -7.6, { stand: 0.45, reg: 'camp' });
add('power', null, 11.9, -9.5, { solids: [[0, 0, 0.9]], reg: 'camp', pocket: true });
add('tank', null, 11.6, -6.6, { zone: 1.35, reg: 'camp', okWith: ['pad:power'] });
add('pad:power', null, 11.6, -6.6, { pad: true, reg: 'camp', okWith: ['tank'] });
add('up:power', null, 10.3, -9.8, { up: true, reg: 'camp' });
// Centre-est : la cantine (conteneur cuisine) : vivres a l'ouest, eau a l'est, rations devant (= sa zone de chantier).
add('kitchen', 'kitchen', 8.4, -3.2, { solids: [[-0.7, 0, 0.9], [0.7, 0, 0.9]], reg: 'camp' });
add('kitchenIn', 'kitchenIn', 5.6, -3.2, { zone: 1.35, reg: 'camp' });
add('waterIn', 'kitchenIn', 11.2, -3.2, { zone: 1.35, reg: 'camp' });
add('kitchenOut', 'kitchenOut', 8.4, -0.6, { zone: 1.35, reg: 'camp' });
add('pad:kitchen', 'padKitchen', 6.2, 1.1, { pad: true, reg: 'camp', same: ['up:kitchen'] });
add('up:kitchen', null, 6.2, 1.1, { up: true, reg: 'camp', same: ['pad:kitchen'] });
// Le potager : 2 x 2 bacs au sud-est
const BW = 2.8, BD = 2.0;
add('bed1', 'bed', 4.2, 8.8, { box: [BW, BD], reg: 'camp' });
add('bed2', 'bed', 4.2, 4.4, { box: [BW, BD], reg: 'camp' });
add('bed3', 'bed', 10.0, 8.8, { box: [BW, BD], reg: 'camp' });
add('bed4', 'bed', 10.0, 4.4, { box: [BW, BD], reg: 'camp' });
add('pad:bed2', 'padBed', 7.1, 4.4, { pad: true, reg: 'camp' });
add('pad:bed3', 'padBed', 7.1, 8.8, { pad: true, reg: 'camp' });
add('pad:bed4', 'padBed', 10.0, 1.9, { pad: true, reg: 'camp' });
add('up:bed1', 'padBed', 4.2, 6.4, { up: true, reg: 'camp' });
// Sud-ouest : le comptoir du troc dans le mur sud, la caisse, l'etabli, le depot
add('stall', 'stall', -8.6, 11, { reg: 'wall', vol: [-12.3, -4.9, 10.2] });
add('shelf', 'shelf', -8.6, 9.0, { zone: 1.6, reg: 'camp' });
add('cash', 'cash', -4.4, 7.9, { solids: [[0, 0, 0.6]], zone: 1.4, reg: 'camp', okWith: ['cashSpot'] });
add('cashSpot', null, -5.6, 7.5, { stand: 0.45, reg: 'camp', okWith: ['cash'] });
add('bench', 'bench', -10.6, 4.4, { solids: [[0, -0.6, 0.8], [0, 0.6, 0.8]], reg: 'camp' });
add('benchZone', 'benchZone', -8.6, 4.4, { zone: 1.5, reg: 'camp', same: ['pad:bench'] });
add('pad:bench', 'padBench', -8.6, 4.4, { pad: true, reg: 'camp', same: ['benchZone'] });
add('chest', 'chest', -3.4, 3.6, { solids: [[0, 0, 0.9]], reg: 'camp' });
add('reserveZone', null, -3.4, 5.05, { zone: 1.3, reg: 'camp', okWith: ['chest'] });
add('supply', null, -6.4, 2.6, { reg: 'camp' });
add('loot:supply', null, -6.4, 2.4, { zone: 1.3, reg: 'camp' });
add('spawn', 'spawn', 0, 6.0, { stand: 0.45, reg: 'camp' });
add('campPad', 'campPad', 2.9, -0.4, { pad: true, reg: 'camp' });
add('up:stall', 'padBed', -11.0, 7.2, { up: true, reg: 'camp' });
// Mats d'eclairage sur remorque (le courant) : coins libres du niveau 1
add('mast:nw', null, -12.2, -10.2, { solids: [[0, 0, 0.5]], reg: 'camp', pocket: true, h: 6 });
add('mast:sw', null, -12.4, 9.6, { solids: [[0, 0, 0.5]], reg: 'camp', pocket: true, h: 6 });
add('mast:e', null, 12.2, -0.6, { solids: [[0, 0, 0.5]], reg: 'camp', pocket: true, h: 6 });
add('mast:se', null, 12.2, 10.3, { solids: [[0, 0, 0.5]], reg: 'camp', pocket: true, h: 6 });

// ---- bande est (niv. 2 ; tente 5 au niv. 4)
add('armory', 'armory', 16.2, -8.6, { solids: [[-1.0, 0, 1.2], [1.0, 0, 1.2]], reg: 'campE', h: 3 });
add('pad:armory', 'padExt', 14.6, -5.6, { pad: true, reg: 'campE', soft: 0.6 });
add('house1', 'house', 16.6, -4.9, { solids: [[0, 0, 1.3]], reg: 'campE', h: 3 });
add('pad:house1', 'padExt', 14.4, -0.8, { pad: true, reg: 'campE', never: ['pad:armory'] });
add('house2', 'house', 16.2, 2.6, { solids: [[0, 0, 1.3]], reg: 'campE', h: 3 });
add('pad:house2', 'padExt', 13.8, 5.0, { pad: true, reg: 'campE' });
add('house5', 'house', 16.2, 7.6, { solids: [[0, 0, 1.3]], reg: 'campE', h: 3 });
add('pad:house5', 'padExt', 14.0, 10.0, { pad: true, reg: 'campE', soft: 0.4 });
for (const [i, x, z] of [[0, 13.8, -10.2], [1, 18.4, -10.4], [2, 13.8, -3.4]]) add(`huntRest${i}`, null, x, z, { stand: 0.45, reg: 'campE' });
// ---- bande ouest (niv. 3 ; tente 6 au niv. 4)
add('infirmary', 'infirmary', -16.2, -8.6, { solids: [[-1.0, 0, 1.2], [1.0, 0, 1.2]], reg: 'campW', h: 3 });
add('pad:infirmary', 'padExt', -14.4, -5.6, { pad: true, reg: 'campW', soft: 0.6 });
add('house3', 'house', -16.6, -4.9, { solids: [[0, 0, 1.3]], reg: 'campW', h: 3 });
add('pad:house3', 'padExt', -16.2, -1.6, { pad: true, reg: 'campW', never: ['pad:infirmary'] });
add('house4', 'house', -16.2, 4.6, { solids: [[0, 0, 1.3]], reg: 'campW', h: 3 });
add('pad:house4', 'padExt', -14.0, 1.9, { pad: true, reg: 'campW' });
add('house6', 'house', -16.2, 8.6, { solids: [[0, 0, 1.3]], reg: 'campW', h: 3 });
add('pad:house6', 'padExt', -13.6, 7.0, { pad: true, reg: 'campW' });
// ---- miradors de l'enceinte (niv. 3), a cheval sur les murs est et ouest
add('towerNE', 'cornerTower', 19.6, -1.8, { solids: [[0, 0, 1.2]], reg: 'wall', pocket: true, h: 6 });
add('pad:towerNE', 'padCornerTower', 17.0, -2.0, { pad: true, reg: 'campE', never: ['pad:house1'] });
add('towerNW', 'cornerTower', -19.6, -4.4, { solids: [[0, 0, 1.2]], reg: 'wall', pocket: true, h: 6 });
add('pad:towerNW', 'padCornerTower', -13.8, -1.6, { pad: true, reg: 'campW', never: ['pad:house3'] });
add('towerSW', 'cornerTower', -19.6, 6.8, { solids: [[0, 0, 1.2]], reg: 'wall', pocket: true, h: 6 });
add('pad:towerSW', 'padCornerTower', -13.8, 10.4, { pad: true, reg: 'campW', never: ['pad:house6'], soft: 0.5 });

// ---- devant le Refuge (trottoir et couloir degage de la voie express)
for (const [i, x] of [[0, -10.1], [1, -7.1]]) for (const z of [12.7, 13.9, 15.1, 16.3]) add(`lane${i}:${z}`, 'lanes', x, z, { stand: 0.45, reg: 'out' });
add('guerite', null, -4.0, 13.5, { solids: [[0, 0, 0.7]], reg: 'out', h: 1.6 });
add('pad:farmer', 'padRecruit', 4.0, 13.0, { pad: true, reg: 'out', never: ['pad:scav'] });
add('pad:lumber', 'padRecruit', 7.0, 13.0, { pad: true, reg: 'out', never: ['pad:fisher'] });
add('pad:cashier', 'padRecruit', 10.0, 13.0, { pad: true, reg: 'out' });
add('pad:porter', 'padRecruit', 13.0, 13.0, { pad: true, reg: 'out' });
add('pad:scav', 'padRecruit', 4.0, 13.0, { pad: true, reg: 'out', never: ['pad:farmer'], same: ['pad:farmer'] });
add('pad:fisher', 'padRecruit', 7.0, 13.0, { pad: true, reg: 'out', never: ['pad:lumber'], same: ['pad:lumber'] });
add('bus', 'vehicle', 16.2, 16.6, { solids: [[-1.8, 0, 1.1], [0, 0, 1.1], [1.8, 0, 1.1]], reg: 'out', h: 2, okWith: ['garage'] });
// Le garage du Refuge autour du pick-up (x 13.3..19.0, z 15.3..17.9 ; murets 0,8, fond 2,8, toit qui se replie).
add('garage', null, 16.15, 16.6, { box: [5.7, 2.6], reg: 'out', h: 2.8, okWith: ['bus'] });
add('busPad', 'padVehicle', 16.4, 13.4, { pad: true, reg: 'out', soft: 0.6 });
add('pad:seal:sewers', null, 2.6, 17.6, { pad: true, reg: 'out' });
add('pad:family', null, -0.8, 15.0, { pad: true, reg: 'out' });
add('caravan', 'caravan', -20.6, 16.8, { solids: [[0, 0, 1.0]], reg: 'out', h: 2 });
add('caravanZone', 'caravan', -18.2, 16.0, { zone: 1.5, reg: 'out' });
// Poteaux tombes (fil de fer) : le centre est le touret / la traverse
add('pole1', null, -14.8, 14.8, { zone: 0.5, reg: 'out', node: 'pole', stand: [-14.8, 14.8] });
add('pole2', null, 21.0, 12.2, { zone: 0.5, reg: 'out', node: 'pole', stand: [21.0, 12.2] });
add('pole3', null, -17.6, -15.6, { zone: 0.5, reg: 'out', node: 'pole', stand: [-17.6, -15.6] });
add('pole4', null, 13.8, -16.2, { zone: 0.5, reg: 'out', node: 'pole', stand: [13.8, -16.2] });
add('pole5', null, -1.8, -26.6, { zone: 0.5, reg: 'out', node: 'pole', stand: [-1.8, -26.6] });
add('pole6', null, 2.2, -40.0, { zone: 0.5, reg: 'out', node: 'pole', stand: [2.2, -40.0] });
// Poteaux ajoutes (revue) : le fil de fer ne doit pas manquer avant la Rue Haute.
add('pole7', null, -3.4, 16.4, { zone: 0.5, reg: 'out', node: 'pole', stand: [-3.4, 16.4] });
add('pole8', null, -3.0, 27.6, { zone: 0.5, reg: 'quay', node: 'pole', stand: [-3.0, 27.6] });
add('pole9', null, -21.0, 10.0, { zone: 0.5, reg: 'out', node: 'pole', stand: [-21.0, 10.0] });
// Epaves contre la glissiere (dans le bloc du bouchon : on les demonte depuis le couloir)
const car = [[-1.1, 0, 0.95], [1.1, 0, 0.95]];
add('wreck1', 'scrap', -6.8, 21.4, { solids: car, ry: Math.PI, reg: 'out', inBlock: true, node: 'wreck', stand: [-6.8, 19.9] });
add('wreck2', 'scrap', -22.2, 21.4, { solids: car, ry: Math.PI, reg: 'out', inBlock: true, node: 'wreck', stand: [-22.2, 19.9] });
add('wreck3', 'scrap', -37.6, 21.6, { solids: car, ry: Math.PI, reg: 'out', inBlock: true, node: 'wreck', stand: [-37.6, 19.9] });
add('wreck4', 'scrap', 15.2, 21.4, { solids: car, ry: Math.PI, reg: 'out', inBlock: true, node: 'wreck', stand: [15.2, 19.9] });
add('wreck5', 'scrap', 40.6, 22.6, { solids: car, ry: 0.4, reg: 'station', node: 'wreck', stand: [39.9, 21.4] });
add('wreck6', 'scrap', 44.8, 17.6, { solids: car, ry: 1.2, reg: 'station', node: 'wreck', stand: [43.6, 17.1] });
// Reservoirs (siphon)
add('tank1', 'pump', -16.6, 21.4, { solids: [[0, 0, 0.8]], reg: 'out', inBlock: true, node: 'tank', stand: [-16.6, 19.9] });
add('tank2', 'pump', 10.6, 21.4, { solids: [[0, 0, 0.8]], reg: 'out', inBlock: true, node: 'tank', stand: [10.6, 19.9] });
add('tank3', 'pump', -44.4, 21.4, { solids: [[0, 0, 0.8]], reg: 'out', inBlock: true, node: 'tank', stand: [-44.4, 19.9] });
add('tank4', 'pump', 35.6, 21.6, { solids: [[0, 0, 0.8]], reg: 'station', node: 'tank', stand: [34.2, 21.2] });
// Palettes (planches)
add('pallet1', null, -17.6, 12.8, { solids: [[0, 0, 0.9]], reg: 'out', node: 'pallet', stand: [-16, 13] });
add('pallet2', null, 31.0, 2.4, { solids: [[0, 0, 0.9]], reg: 'out', node: 'pallet', stand: [29.5, 3] });
add('pallet3', null, 47.4, 28.6, { solids: [[0, 0, 0.9]], reg: 'station', node: 'pallet', stand: [45.9, 28] });
add('pallet4', null, 12.6, -33.0, { solids: [[0, 0, 0.9]], reg: 'out', node: 'pallet', stand: [12.2, -31.5] });
add('pallet5', null, -26.0, 14.0, { solids: [[0, 0, 0.9]], reg: 'out', node: 'pallet', stand: [-24.4, 14] });
// Bouchons (epaves uniques a degager)
add('jam:north', null, 0, -12.6, { solids: [[-1.4, 0, 1.15], [1.4, 0, 1.15]], reg: 'out', jamStand: [0, -9.6] });
add('jam:north:towed', null, 9.6, -13.6, { solids: [[-1.4, 0, 1.15], [1.4, 0, 1.15]], reg: 'out' });
add('jam:hospital1', null, -46.4, 13.0, { solids: car, ry: 0.25, reg: 'out', jamStand: [-45.9, 14.3] });
add('jam:hospital2', null, -41.8, 13.2, { solids: car, ry: -0.2, reg: 'out', jamStand: [-41.8, 14.7] });
add('jam:hospital3', null, -44.0, 15.8, { solids: car, ry: 1.4, reg: 'out', okWith: ['jam:hospital2'], jamStand: [-42.7, 16] });
add('jam:market1', null, 21.0, 16.2, { solids: [[0, 0, 1.0]], reg: 'out', jamStand: [19.6, 15.1] });
add('jam:market2', null, 22.6, 17.8, { solids: [[0, 0, 1.0]], reg: 'out', jamStand: [20.4, 17.8] });
add('jam:market3', null, 21.2, 19.6, { solids: [[0, 0, 1.0]], reg: 'out', jamStand: [19.6, 19.2] });
add('jam:market4', null, 22.8, 21.6, { solids: [[0, 0, 1.0]], reg: 'out', inBlock: true, jamStand: [22.8, 20.0] });
// Places de remorquage (dans les blocs du bouchon) et le bus brule de 0.22 (decor garde)
for (const [i, x, z, ry] of [[1, -48.6, 24.0, 0.1], [2, -43.2, 24.2, -0.1], [3, -38.2, 25.4, 0.05]]) add(`tow:hospital${i}`, null, x, z, { solids: car, ry, reg: 'out', inBlock: true, late: true });
for (const [i, x, z] of [[1, 18.0, 23.8], [2, 14.0, 24.0], [3, 20.4, 25.4], [4, 11.0, 23.6]]) add(`tow:market${i}`, null, x, z, { solids: [[0, 0, 1.0]], reg: 'out', inBlock: true, late: true });
add('decor:burntBus', null, -30, 22.8, { solids: [[-4, 0, 1.25], [-2, 0, 1.25], [0, 0, 1.25], [2, 0, 1.25], [4, 0, 1.25]], ry: 0.04, reg: 'out', inBlock: true });

// ---- la Rue Haute : camion-radio, checkpoint, portes a rideau
add('radio', 'radio', -11.4, -16.4, { solids: [[-1.2, 0, 1.1], [1.2, 0, 1.1]], reg: 'out', h: 3 });
add('pad:radio', 'padRadio', -11.4, -13.6, { pad: true, reg: 'out' });
add('pad:sec:rueHaute', null, 3.6, -15.0, { pad: true, reg: 'out' });
add('loot:pharmacy', 'cache', -8.0, -18.3, { zone: 1.3, reg: 'out' });
add('loot:laundry', 'cache', -15.0, -18.3, { zone: 1.3, reg: 'out' });
add('loot:hardware', 'cache', 9.0, -18.3, { zone: 1.3, reg: 'out' });
add('loot:offices', 'cache', 15.4, -18.3, { zone: 1.3, reg: 'out' });
add('loot:hall', 'cache', 10.0, -34.4, { zone: 1.3, reg: 'out' });
add('pad:sec:centre', null, 0, -33.0, { pad: true, reg: 'out' });
add('pad:seal:metro', null, -9.4, -34.0, { pad: true, reg: 'out' });
add('pad:sec:echangeur', null, 21.0, -26.0, { pad: true, reg: 'out' });

// ---- la cour de l'hopital (FARM x -48..-23, porte sud en x -44, porte est vers le Refuge)
add('farmhouse', 'farmhouse', -43.6, -7.2, { solids: [[-1.6, 0, 1.7], [1.6, 0, 1.7]], reg: 'farm' });
add('loot:hosp', 'cache', -39.6, -7.2, { zone: 1.3, reg: 'farm' });
add('helipad', null, -30.6, -6.0, { reg: 'farm' });
add('windsock', null, -26.2, -9.6, { solids: [[0, 0, 0.25]], reg: 'farm' });
add('pad:helipad', null, -30.6, -1.4, { pad: true, reg: 'farm' });
add('pad:seal:er', null, -35.4, -7.6, { pad: true, reg: 'farm' });
const GW = 4.4, GD = 3.0;
add('field1', 'field', -37.8, 4.0, { box: [GW, GD], reg: 'farm' });
add('field2', 'field', -32.4, 4.0, { box: [GW, GD], reg: 'farm' });
add('field3', 'field', -27.0, 4.0, { box: [GW, GD], reg: 'farm' });
add('pad:field1', 'padField', -37.8, 7.6, { pad: true, reg: 'farm' });
add('pad:field2', 'padField', -32.4, 7.6, { pad: true, reg: 'farm' });
add('pad:field3', 'padField', -27.0, 7.6, { pad: true, reg: 'farm' });
add('warehouse', 'warehouse', -40.0, -1.4, { solids: [[-1.3, 0, 1.4], [1.3, 0, 1.4]], reg: 'farm' });
add('pad:warehouse', 'padExt', -44.0, 0.6, { pad: true, reg: 'farm' });
add('farmTowerSE', 'farmTower', -48.4, 6.4, { solids: [[0, 0, 1.2]], reg: 'wall', pocket: true });
add('pad:farmTowerSE', 'padFarmTower', -45.6, 6.0, { pad: true, reg: 'farm' });
add('farmTowerNW', 'farmTower', -48.4, -4.0, { solids: [[0, 0, 1.2]], reg: 'wall', pocket: true });
add('pad:farmTowerNW', 'padFarmTower', -45.8, -3.2, { pad: true, reg: 'farm' });
add('farmWallPad', 'farmWallPad', -35.6, 13.6, { pad: true, reg: 'out' });
add('farmPost', null, -34.0, -1.2, { stand: 0.45, reg: 'farm' });

// ---- le canal (quai z 26.6..29.2)
add('dock', 'dock', -9.4, 29.2, { reg: 'quay', vol: [-10.6, -8.2, 28.4] });
add('fishSpot', 'fishSpot', -9.4, 30.5, { stand: 0.45, reg: 'quay' });
add('pad:dock', 'padDock', -9.4, 27.4, { pad: true, reg: 'quay' });
add('pad:seal:quay', null, -14.8, 27.6, { pad: true, reg: 'quay' });

// ---- l'echangeur, le depot, l'immeuble effondre
add('quarryShed', 'quarryShed', 34.0, -15.8, { solids: [[0, 0, 1.3]], reg: 'out', h: 3 });
add('pad:quarry', 'padQuarry', 31.6, -12.6, { pad: true, reg: 'out' });
add('rubble1', 'rock', 38.4, -20.2, { solids: [[0, 0, 1.3]], reg: 'out', node: 'rubble', stand: [36.8, -19] });
add('rubble2', 'rock', 44.4, -21.6, { solids: [[0, 0, 1.3]], reg: 'out', node: 'rubble', stand: [42.8, -20.4] });
add('rubble3', 'rock', 40.0, -27.4, { solids: [[0, 0, 1.3]], reg: 'out', node: 'rubble', stand: [38.4, -26.2] });
add('rubble4', 'rock', 46.4, -30.6, { solids: [[0, 0, 1.3]], reg: 'out', node: 'rubble', stand: [44.8, -29.4] });
add('rubble5', 'rock', 37.0, -33.6, { solids: [[0, 0, 1.3]], reg: 'out', node: 'rubble', stand: [35.8, -32] });
add('brickworks', 'brickworks', 37.6, -4.6, { solids: [[-1.0, 0, 1.1], [1.0, 0, 1.1], [0, -2.2, 0.9]], reg: 'out', h: 5 });
add('brickIn', 'brickIn', 34.8, -1.4, { zone: 1.35, reg: 'out' });
add('brickOut', 'brickOut', 40.4, -1.4, { zone: 1.35, reg: 'out' });
add('pad:brickworks', 'padBrickworks', 37.6, 0.4, { pad: true, reg: 'out' });
add('loot:stock', 'cache', 48.0, 13.8, { zone: 1.3, reg: 'station' });

// ---- le supermarche (STATION)
add('pump1', 'pump', 31.0, 8.4, { solids: [[0, 0, 0.55]], reg: 'station' });
add('pump2', 'pump', 34.4, 8.4, { solids: [[0, 0, 0.55]], reg: 'station' });
add('canopyPostW', 'canopy', 29.7, 8.4, { solids: [[0, 0, 0.35]], reg: 'station' });
add('canopyPostE', 'canopy', 35.7, 8.4, { solids: [[0, 0, 0.35]], reg: 'station' });
// Rayons renverses, traines sur le parvis (le magasin est une boite fermee, hors navigation).
add('shelf1', null, 39.6, 14.4, { solids: [[-0.6, 0, 0.45], [0.6, 0, 0.45]], reg: 'station', node: 'shelf', stand: [38.5, 15.5] });
add('shelf2', null, 42.6, 15.4, { solids: [[-0.6, 0, 0.45], [0.6, 0, 0.45]], reg: 'station', node: 'shelf', stand: [41.5, 16.5] });
add('shelf3', null, 45.6, 14.4, { solids: [[-0.6, 0, 0.45], [0.6, 0, 0.45]], reg: 'station', node: 'shelf', stand: [44.5, 13.3] });
// Le magasin (murs) : rien d'interactif ni de pose dedans.
add('decor:storeBox', null, 44.5, 9.0, { box: [10, 7], reg: 'station', store: true });
add('foundry', 'foundry', 29.2, 28.8, { solids: [[-0.9, 0, 1.1], [0.9, 0, 1.1]], reg: 'station', h: 4 });
add('foundryIn', 'foundryIn', 26.4, 26.2, { zone: 1.35, reg: 'station' });
add('foundryOut', 'foundryOut', 32.0, 26.2, { zone: 1.35, reg: 'station' });
add('pad:foundry', 'padFoundry', 29.2, 23.8, { pad: true, reg: 'station' });

// ---- evenements (caches, largages, sauvetages)
const C = [[-19.6, -17.6], [21.2, -14.6], [-1.8, -29.6], [16.0, -33.0], [-16.0, -33.4], [36.0, -12.4], [-40.6, 16.0], [6.0, 27.8], [-24.8, -9.0], [49.0, 25.8]];
C.forEach(([x, z], i) => add(`cache${i}`, 'cache', x, z, { zone: 1.3, reg: i === 8 ? 'farm' : i === 9 ? 'station' : 'out' }));
const D = [[-25.6, 15.6], [-4.0, -16.4], [0.0, -23.2], [21.0, -36.0], [31.6, -1.6], [10.4, 27.6]];
D.forEach(([x, z], i) => add(`drop${i}`, 'drop', x, z, { zone: 1.7, reg: 'out' }));
const R = [[32.4, -8.6], [-21.2, -13.4], [14.6, 27.8], [-31.0, 27.8], [-35.2, -3.0], [36.0, 28.4]];
R.forEach(([x, z], i) => add(`rescue${i}`, 'rescue', x, z, { zone: 1.8, reg: i === 4 ? 'farm' : i === 5 ? 'station' : 'out' }));

// ---- decor du depot et de l'immeuble effondre (obstacles a respecter)
add('decor:towTruck', null, 29.6, -6.6, { solids: [[-1.4, -0.3, 1.2], [1.4, 0.3, 1.2]], reg: 'out' });
add('decor:armyTruck', null, 46.6, 1.8, { solids: [[-2.4, 0, 1.2], [0, 0, 1.2], [2.4, 0, 1.2]], reg: 'out' });
for (const z of [-8.8, -4.4]) for (const x of [42, 45, 48, 51]) add(`decor:impound${x},${z}`, null, x, z, { solids: [[0, -1.2, 1.0], [0, 1.2, 1.0]], reg: 'out' });
for (const [x, z, r] of [[49, -40, 2.88], [41.5, -42, 2.34], [51, -24, 2.34], [32.5, -41, 1.8], [48.5, -14.5, 1.44], [33, -28, 1.26], [40, -37.3, 1.6], [44, -35.9, 1.6]]) add(`decor:mound${x},${z}`, null, x, z, { solids: [[0, 0, r]], reg: 'out' });
for (const [x, z] of [[24.1, -34], [27.9, -34], [24.1, -46], [27.9, -46]]) add(`decor:pier${x},${z}`, null, x, z, { solids: [[0, 0, 0.8]], reg: 'out' });
add('decor:sign', null, 27.5, 8, { solids: [[0, 0, 0.3]], reg: 'station' });
for (const [x, z] of [[-39.2, -9.2], [-32.8, -9.2]]) add(`decor:erPost${x}`, null, x, z, { solids: [[0, 0, 0.2]], reg: 'farm' });
// ---- terrains du Refuge d'avant la chute (demolition : on frappe depuis l'avenue de l'Est et la ruelle)
for (const [i, x, z] of [[0, 20.6, -6.0], [1, 20.6, 0.0], [2, 20.6, 6.0]]) add(`lot:east${i}`, null, x, z, { zone: 0.6, reg: 'out', okWith: ['towerNE'] });
for (const [i, x, z] of [[0, -20.6, -8.6], [1, -20.6, 6.0], [2, -16.0, -0.4]]) add(`lot:west${i}`, null, x, z, { zone: 0.6, reg: 'any', okWith: ['towerNW', 'towerSW'], never: ['pad:house3', 'pad:towerNW', 'pad:house4'] });
// ---- rodeurs de jour : points d'attache par secteur (ils trainent dans un rayon de 5 m)
const H = { rueHaute: [[-16, -15.6], [-5, -17.2], [6, -17.4], [18, -16.4]], centre: [[-12, -33], [10, -32.6], [0, -24], [0, -42], [-12, -42]], echangeur: [[21, -30], [26, -28], [36, -24], [44, -27], [36, -38.6]] };
for (const [s, list] of Object.entries(H)) list.forEach(([x, z], i) => add(`home:${s}${i}`, null, x, z, { stand: 0.45, reg: 'out' }));
// ---- emplacements de decor du Refuge (seuls obstacles de decor permis dans le camp ; M7)
add('anchor:waterCubes', null, 12.4, -4.8, { solids: [[0, 0, 0.6]], reg: 'camp', pocket: true });
add('anchor:bagsN', null, -4.0, -10.3, { solids: [[0, 0, 0.6]], reg: 'camp', pocket: true });
add('anchor:bagsS', null, -3.4, 9.9, { solids: [[0, 0, 0.6]], reg: 'camp', pocket: true });
add('anchor:toilets', null, 33.6, 4.0, { solids: [[-0.6, 0, 0.75], [0.6, 0, 0.75]], reg: 'out' });
// ---- bouches de la horde (points d'apparition)
for (const [id, x, z] of [['ramp', 26, -10.2], ['sewerW', -12.6, 16.8], ['sewerE', 9.6, 17.0], ['sewerFar', -30, 16.0], ['er', -36, -10.2], ['metro', -5.8, -36.0], ['quay', -18, 28.4], ['west', -50, 17.4]]) {
  add(`mouth:${id}`, null, x, z, { zone: 0.6, reg: 'any' });
}
export { O };
