import { LEVEL } from './level';

// Plan de la vallee : le camp fortifie au centre, la ferme a l'ouest, la station-service
// a l'est, l'etang au sud, la foret au nord. Toutes les positions au meme endroit.

/** Un emplacement d'evenement (cache, largage, survivant) et la zone qui le protege. */
export interface SpotDef { x: number; z: number; zone: 'farm' | 'station' | null }

/** Le plan de la vallee (chapitre 1). Objets neufs a chaque appel : le camp les modifie en jeu. */
function valley() {
  const CAMP = { minX: -13, maxX: 13, minZ: -11, maxZ: 11, gate: 2.6 };
  /** Porte ouest du camp (vers la ferme) : au milieu du mur ouest, ou qu'il soit. */
  const CAMP_WEST_GATE = { z: 0, half: 2.75 };
  const ROAD_Z = 19;

  /** Enclos de la ferme (ouest) : entree cote route, bouchee tant qu'on ne l'a pas degagee. */
  // Alignee sur le camp (memes murs nord et sud) : le grand bastion les relie en ligne droite.
  const FARM = { minX: -48, maxX: -23, minZ: -11, maxZ: 11, gateX: -34, gate: 2.4 };
  /** Porte est de la ferme (cote camp) : deux troncons de la palissade de ferme. */
  const FARM_EAST_GATE = { z0: -2.75, z1: 2.75 };
  /** Enclos de la station-service (est) : la route le traverse, entree a l'ouest. */
  const STATION = { minX: 24, maxX: 50, minZ: 5, maxZ: 31, gateZ: 19, gate: 3.2 };
  /** L'etang au sud de la route ; on y accede par le ponton. */
  const POND = { x: 2, z: 34, rx: 9, rz: 5 };

  const L = {
    spawn: { x: 0, z: 3.4 },
    campfire: { x: 0, z: 0.5 },
    /** Etal encastre dans la palissade sud : un bac par produit, deux files dehors. */
    stall: { x: 7.1, z: 11, w: 7.4 },
    shelf: { x: 7.1, z: 9.0 },
    cash: { x: 3.0, z: 7.9 },
    lanes: [
      [{ x: 5.6, z: 12.7 }, { x: 5.6, z: 13.9 }, { x: 5.6, z: 15.1 }, { x: 5.6, z: 16.3 }],
      [{ x: 8.6, z: 12.7 }, { x: 8.6, z: 13.9 }, { x: 8.6, z: 15.1 }, { x: 8.6, z: 16.3 }],
    ],
    // Ecartes pour laisser de vraies allees (plus de 1 m libre) entre carottes et tomates.
    beds: [
      { x: -10.3, z: -7.0 }, { x: -10.3, z: -2.8 }, { x: -5.4, z: -7.0 }, { x: -5.4, z: -2.8 },
    ],
    kitchen: { x: -9.2, z: 4.6 },
    kitchenIn: { x: -6.9, z: 6.7 },
    kitchenOut: { x: -11.3, z: 7.4 },
    sawmill: { x: 6.4, z: -9.2 },
    sawIn: { x: 4.4, z: -7.1 },
    sawOut: { x: 8.4, z: -7.1 },
    bench: { x: 10.6, z: 1.6 },
    benchZone: { x: 8.7, z: 1.6 },
    tower: { x: 10.6, z: 7.6 },
    shelter: { x: 10.2, z: -4.2 },
    /** La reserve : les survivants y deposent tout, le joueur s'y sert. */
    chest: { x: 3.4, z: -3.2 },
    northGate: { x: 0, z: -11 },

    // ---- la ferme (ouest)
    fields: [{ x: -29, z: -4.5 }, { x: -29, z: 1.5 }, { x: -29, z: 7.5 }],
    mill: { x: -41, z: -3 },
    millIn: { x: -37.4, z: 1.6 },
    millOut: { x: -42.6, z: 2.2 },
    farmhouse: { x: -42, z: 8.5 },
    farmGate: { x: FARM.gateX, z: FARM.maxZ },

    // ---- la station-service (est)
    stationGate: { x: STATION.minX, z: STATION.gateZ },
    pumps: [{ x: 33, z: 12.6 }, { x: 36.4, z: 12.6 }],
    canopy: { x: 34.7, z: 12.6 },
    shop: { x: 41, z: 9.5 },

    // ---- la carriere (nord-est) et la fonderie (station)
    quarry: { x: 31, z: -24 },
    quarryShed: { x: 25.5, z: -17 },
    rocks: [{ x: 27, z: -21 }, { x: 31.5, z: -26.5 }, { x: 35.5, z: -21.5 }, { x: 29, z: -31 }, { x: 36.5, z: -29 }],
    foundry: { x: 36.5, z: 27 },
    // La fonderie de pierre, dans l'angle de l'immeuble effondre sous la carriere.
    brickworks: { x: 25.2, z: -5.0 },
    // L'antenne radio : le vieux pylone du passage entre la ferme et le camp.
    radio: { x: -21, z: -4 },
    brickIn: { x: 24.0, z: -1.8 },
    brickOut: { x: 27.6, z: -1.8 },
    foundryIn: { x: 33.2, z: 24.6 },
    foundryOut: { x: 39.8, z: 24.6 },

    // ---- l'etang (sud)
    dock: { x: 2, z: 29.2 },
    fishSpot: { x: 2, z: 30.5 },

    /**
     * Zones de paiement : a cote de chaque ruine, jamais dessus. Le joueur paie
     * en se tenant devant le chantier, puis le batiment se restaure sous ses yeux.
     */
    pads: {
      bed2: { x: -10.3, z: -0.2 },
      bed3: { x: -2.5, z: -7.0 },
      bed4: { x: -5.4, z: -0.2 },
      gate: { x: 0, z: -8.3 },
      bench: { x: 8.6, z: 1.6 },
      sawmill: { x: 6.4, z: -6.4 },
      tower: { x: 7.9, z: 6.5 },
      kitchen: { x: -6.3, z: 4.3 },
      shelter: { x: 7.3, z: -3.9 },
      farmer: { x: 6.6, z: -1.6 },
      lumber: { x: 6.6, z: -6.0 },
      westRoad: { x: -34, z: 13.6 },
    cashier: { x: 0.6, z: 7.0 },
    porter: { x: 1.2, z: -5.4 },
      field1: { x: -24.8, z: -4.5 },
      field2: { x: -24.8, z: 1.5 },
      field3: { x: -24.8, z: 7.5 },
      mill: { x: -36.4, z: -3.2 },
      dock: { x: 5.6, z: 26.4 },
      fisher: { x: -1.8, z: 26.4 },
      eastRoad: { x: 20.8, z: 19 },
      scav: { x: 29, z: 9 },
      quarry: { x: 23, z: -14.6 },
      foundry: { x: 36.5, z: 22.4 },
      brickworks: { x: 29.8, z: -3.4 },
      radio: { x: -21, z: -8.6 },
    },
    bus: { x: -14, z: 19.4 },
    busPad: { x: -14, z: 15.7 },
    forest: { minX: -21, maxX: 21, minZ: -44, maxZ: -13.5 },
    scrap: [
      { x: 13.5, z: 19.6, ry: -0.3, kind: 'car' as const },
      { x: -21, z: 24.5, ry: 0.4, kind: 'heap' as const },
      { x: 29.5, z: 25, ry: 2.6, kind: 'car' as const },
      { x: 42, z: 25.5, ry: 0.9, kind: 'car' as const },
      { x: 45, z: 14, ry: 0.2, kind: 'heap' as const },
    ],

    // ---- positions du camp ecrites autrefois dans main.ts (chaque carte a les siennes)
    /** Tours d'angle (camp niveau 3) et la ou la tour de guet s'installe (camp niveau 2). */
    corners: [
      { id: 'towerNE', x: 19.4, z: -11.4 }, { id: 'towerNW', x: -19.4, z: -11.4 }, { id: 'towerSW', x: -19.4, z: 11.4 },
    ],
    towerCorner: { x: 19.4, z: 11.4 },
    towerCornerPad: { x: 13.2, z: 10.2 },
    towerPads: { towerNE: { x: 12.6, z: -10.0 }, towerNW: { x: -12.8, z: -10.2 }, towerSW: { x: -16.2, z: 9.4 } } as Record<string, { x: number; z: number }>,
    /** Batiments des extensions du camp (position, zone de chantier). */
    ext: {
      armory: { x: 16.2, z: 2.8, pad: { x: 13.0, z: 2.8 } },
      house1: { x: 16, z: -2.6, pad: { x: 13.0, z: -2.6 } },
      house2: { x: 16, z: -7.6, pad: { x: 13.0, z: -7.6 } },
      infirmary: { x: -16, z: 4, pad: { x: -12.6, z: 4.0 } },
      house3: { x: -16, z: -2.6, pad: { x: -13.0, z: -2.6 } },
      house4: { x: -16, z: -7.6, pad: { x: -13.0, z: -7.6 } },
      warehouse: { x: 16, z: 7.9, pad: { x: 12.9, z: 7.9 } },
    },
    campPad: { x: -3.6, z: 6.2 },
    /** Agrandissements du camp par niveau (bords ouest et est). */
    campSizes: [{ minX: -13, maxX: 13 }, { minX: -13, maxX: 13 }, { minX: -13, maxX: 19 }, { minX: -19, maxX: 19 }, { minX: -19, maxX: 19 }, { minX: -19, maxX: 19 }],
    /** Ville : le camp est le reflet de celui de la vallee (x -> -x), modeles compris. */
    mirror: false,
    /** Ou se tenir pour reparer le premier potager (il n'a pas de chantier d'origine). */
    bed1Repair: { x: -7.8, z: -8.9 },
    farmWallPad: { x: -38.6, z: 13.8 },
    farmTowers: [
      { id: 'farmTowerSE', x: -48.4, z: 11.4, pad: { x: -46.0, z: 9.2 } },
      { id: 'farmTowerNW', x: -48.4, z: -11.4, pad: { x: -45.6, z: -9.0 } },
    ],
    /** Ou les chasseurs de prime attendent la nuit, pres de l'armurerie. */
    huntRest: [{ x: 12.2, z: 2.3 }, { x: 12.2, z: 6.7 }, { x: 11.0, z: 4.5 }],
    /** Zones ⬆️ qui ne sont pas une zone de chantier. */
    upPads: { bed1: { x: -7.85, z: -9.5 }, sawmill: { x: 9.6, z: -8.6 }, stall: { x: 10.2, z: 9.6 } },
    /** Caches a fouiller, largages, survivants coinces (zone : null, 'farm' ou 'station'). */
    spots: {
      cache: [
        { x: 25.5, z: -4.6, zone: null }, { x: -21.4, z: -0.6, zone: null }, { x: -41, z: 8.6, zone: 'farm' },
        { x: 41, z: 9.3, zone: 'station' }, { x: -9, z: -24, zone: null }, { x: 10, z: -32, zone: null },
        { x: -15, z: -37, zone: null }, { x: 9.5, z: 30.4, zone: null }, { x: -30, z: 22.8, zone: null },
        { x: -12, z: 30, zone: null }, { x: 23, z: -13.5, zone: null }, { x: -17.5, z: 23.4, zone: null },
        { x: 44, z: 28, zone: 'station' }, { x: -46, z: -7, zone: 'farm' },
      ] as SpotDef[],
      drop: [
        { x: -6, z: 25.5, zone: null }, { x: 23.5, z: -9.5, zone: null }, { x: -21, z: 15, zone: null },
        { x: 6, z: -17.5, zone: null }, { x: 19, z: 26, zone: null }, { x: -27, z: 25, zone: null },
      ] as SpotDef[],
      rescue: [
        { x: 29, z: 2, zone: null }, { x: -22, z: -11, zone: null }, { x: 15, z: 30.5, zone: null },
        { x: -26, z: 28, zone: null }, { x: -36, z: -5, zone: 'farm' }, { x: 33, z: 25, zone: 'station' },
      ] as SpotDef[],
    },
  };
  return { CAMP, CAMP_WEST_GATE, ROAD_Z, FARM, FARM_EAST_GATE, STATION, POND, L };
}

/**
 * Le plan de la ville (chapitre 2). Meme organisation generale (le camp sur la place, les
 * jardins a l'ouest, le supermarche a l'est, le canal au sud, l'immeuble effondre au
 * nord-est) mais le camp est le reflet de celui de la vallee : potagers au nord-est,
 * scierie au nord-ouest, armurerie et premier agrandissement a l'ouest...
 */
function city(): ReturnType<typeof valley> {
  const p = valley();
  const L = p.L;
  const m = (o: { x: number }) => { o.x = -o.x; };
  for (const o of [L.spawn, L.campfire, L.stall, L.shelf, L.cash, L.kitchen, L.kitchenIn, L.kitchenOut, L.sawmill, L.sawIn, L.sawOut,
    L.bench, L.benchZone, L.tower, L.shelter, L.chest, L.towerCorner, L.towerCornerPad, L.campPad, L.bed1Repair]) m(o);
  for (const lane of L.lanes) lane.forEach(m);
  L.beds.forEach(m);
  for (const k of ['bed2', 'bed3', 'bed4', 'gate', 'bench', 'sawmill', 'tower', 'kitchen', 'shelter', 'farmer', 'lumber', 'cashier', 'porter'] as const) m(L.pads[k]);
  for (const c of L.corners) m(c);
  for (const k of Object.keys(L.towerPads)) m(L.towerPads[k]!);
  for (const e of Object.values(L.ext)) { m(e); m(e.pad); }
  L.huntRest.forEach(m);
  for (const o of Object.values(L.upPads)) m(o);
  L.campSizes = L.campSizes.map((s) => ({ minX: -s.maxX, maxX: -s.minX }));
  L.mirror = true;
  // Le canal remplace l'etang : long et etroit, au sud du boulevard (le ponton y descend).
  p.POND.x = 2;
  p.POND.z = 33.6;
  p.POND.rx = 34;
  p.POND.rz = 3.6;
  return p;
}

const PLAN = LEVEL === 'ville' ? city() : valley();
export const CAMP = PLAN.CAMP;
/** Porte ouest du camp (vers la ferme) : au milieu du mur ouest, ou qu'il soit. */
export const CAMP_WEST_GATE = PLAN.CAMP_WEST_GATE;
export const ROAD_Z = PLAN.ROAD_Z;
/** Enclos de la ferme (ouest) : entree cote route, bouchee tant qu'on ne l'a pas degagee. */
export const FARM = PLAN.FARM;
/** Porte est de la ferme (cote camp), en face de la porte ouest du camp. */
export const FARM_EAST_GATE = PLAN.FARM_EAST_GATE;
/** Enclos de la station-service (est) : la route le traverse, entree a l'ouest. */
export const STATION = PLAN.STATION;
/** L'etang au sud de la route ; on y accede par le ponton. */
export const POND = PLAN.POND;
export const L = PLAN.L;

/** Ville : les lieux changent de nom (et le camp est en miroir, est et ouest s'echangent). */
const CITY_WORDS: [RegExp, string][] = [
  [/l’entrée de la ferme, à l’ouest/g, 'l’entrée des jardins, à l’ouest'],
  [/La ferme revit/g, 'Les jardins revivent'],
  [/la vieille ferme/gi, 'les vieux jardins'], [/de la ferme/g, 'des jardins'], [/la ferme/g, 'les jardins'], [/La ferme/g, 'Les jardins'],
  [/le ponton de l’étang/g, 'le ponton du canal'], [/L’étang est à vous/g, 'Le canal est à vous'], [/l’étang/g, 'le canal'],
  [/la station-service/g, 'le supermarché'], [/de la station/g, 'du supermarché'], [/à la station/g, 'au supermarché'],
  [/La station est rouverte/g, 'Le supermarché est rouvert'], [/la station/g, 'le supermarché'],
  [/la carrière, au nord-est/g, 'l’immeuble effondré, au nord-est'], [/la carrière/g, 'l’immeuble effondré'],
  [/dans la forêt/g, 'dans le square'], [/la forêt/g, 'le square'], [/quitte la vallée/g, 'quitte la ville'], [/la vallée/g, 'la ville'],
  [/vers l’est \(niv\. 2/g, 'vers l’ouest (niv. 2'], [/vers l’ouest \(niv\. 3/g, 'vers l’est (niv. 3'],
  [/extension est/g, 'extension ouest§'], [/extension ouest(?!§)/g, 'extension est'], [/§/g, ''],
];
/** Le texte tel qu'il se lit sur cette carte. */
export function placeText(s: string): string {
  if (!L.mirror) return s;
  for (const [re, to] of CITY_WORDS) s = s.replace(re, to);
  return s;
}

export function insideCamp(x: number, z: number): boolean {
  return x > CAMP.minX && x < CAMP.maxX && z > CAMP.minZ && z < CAMP.maxZ;
}

export function insideFarm(x: number, z: number): boolean {
  return x > FARM.minX && x < FARM.maxX && z > FARM.minZ && z < FARM.maxZ;
}

export function insideStation(x: number, z: number): boolean {
  return x > STATION.minX && x < STATION.maxX && z > STATION.minZ && z < STATION.maxZ;
}
