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

/** Un obstacle pour la navigation (ilot d'immeubles, bouchon, rampe) : on le contourne par ses coins. */
export interface Block { x0: number; x1: number; z0: number; z1: number }
/** Une bouche d'ou sort la horde : position, rayon de dispersion, poids au tirage. */
export interface SpawnZone { id: string; x: number; z: number; r: number; w: number }

/**
 * Le plan de la ville (chapitre 2). Le camp (le Refuge, sur le parking d'une galerie) garde
 * l'interieur du camp de la vallee, sans miroir. Autour : la voie express bouchee au sud,
 * le Centre et ses ilots au nord, l'echangeur effondre a l'est, l'hopital a l'ouest (la cour
 * remplace la ferme), le supermarche (la station), le canal et l'immeuble effondre (la carriere).
 */
function city(): ReturnType<typeof valley> {
  const p = valley();
  const L = p.L;
  // Le canal : rectangle de quai a quai (le ponton y descend en x 2, comme dans la vallee).
  p.POND.x = -12;
  p.POND.z = 32.6;
  p.POND.rx = 34;
  p.POND.rz = 3.6;
  // Les arbres qu'on coupe encore : ceux du square, au nord-ouest du Centre.
  L.forest = { minX: -18, maxX: -8.5, minZ: -45.4, maxZ: -39.2 };
  // L'immeuble effondre (la carriere) : des tas de gravats sous le moignon de la tour couchee.
  L.quarry = { x: 41, z: -28 };
  L.quarryShed = { x: 33.5, z: -16.5 };
  L.rocks = [{ x: 35, z: -22 }, { x: 39.5, z: -27 }, { x: 44, z: -21.5 }, { x: 37, z: -33 }, { x: 46, z: -31 }];
  L.pads.quarry = { x: 31.2, z: -13.2 };
  // Les epaves exploitables : le long du couloir degage, cote camp (les clients passent au sud).
  L.scrap = [
    { x: 13.8, z: 14.9, ry: 0.15, kind: 'car' as const },
    { x: -24, z: 15.1, ry: -0.1, kind: 'car' as const },
    { x: 30, z: 25, ry: 2.6, kind: 'car' as const },
    { x: 42, z: 25.5, ry: 0.9, kind: 'car' as const },
    { x: 45, z: 17.6, ry: 0.2, kind: 'heap' as const },
  ];
  L.shop = { x: 43.7, z: 9.5 };
  L.spots = {
    cache: [
      { x: 25.5, z: -4.6, zone: null }, { x: -21.4, z: -0.6, zone: null }, { x: -41, z: 8.6, zone: 'farm' },
      { x: 44, z: 10.6, zone: 'station' }, { x: -8, z: -18.4, zone: null }, { x: 10, z: -33, zone: null },
      { x: -15, z: -36.4, zone: null }, { x: 9.5, z: 27.6, zone: null }, { x: -27, z: 16.2, zone: null },
      { x: -16, z: 27.6, zone: null }, { x: 21, z: -14, zone: null }, { x: -17.5, z: 16, zone: null },
      { x: 44, z: 28, zone: 'station' }, { x: -46, z: -7, zone: 'farm' },
    ] as SpotDef[],
    drop: [
      { x: -1.5, z: 27.5, zone: null }, { x: 24, z: -9.4, zone: null }, { x: -21, z: 15.4, zone: null },
      { x: 6, z: -16.5, zone: null }, { x: 31, z: 0.5, zone: null }, { x: -8, z: -33, zone: null },
    ] as SpotDef[],
    rescue: [
      { x: 30, z: 1.5, zone: null }, { x: -21.6, z: -13, zone: null }, { x: 14, z: 27.8, zone: null },
      { x: -26, z: 27.8, zone: null }, { x: -36, z: -5, zone: 'farm' }, { x: 33, z: 25, zone: 'station' },
    ] as SpotDef[],
  };
  return p;
}

/** Ville : les obstacles que la navigation contourne (rien dans la vallee). */
const CITY_BLOCKS: Block[] = [
  { x0: -60, x1: -24, z0: -60, z1: -12 }, // l'hopital et, au nord, hors limites
  { x0: -19, x1: -4, z0: -30, z1: -20 }, // ilot nord-ouest (pharmacie, laverie)
  { x0: 4, x1: 19, z0: -30, z1: -20 }, // ilot nord-est (quincaillerie, bureaux)
  { x0: 4, x1: 19, z0: -60, z1: -36 }, // l'immeuble de l'avenue, adosse a la limite nord
  { x0: 23, x1: 29, z0: -21, z1: -11.5 }, // la travee effondree de l'echangeur (la rampe)
  { x0: -60, x1: -4, z0: 20.8, z1: 26.5 }, // le bouchon, voies sud (ouest de la trouee)
  { x0: 8, x1: 23.5, z0: 20.8, z1: 26.5 }, // le bouchon, voies sud (est de la trouee)
  // Les deux murs de l'angle d'immeuble effondre (la ruine de la centrale a beton, au depot).
  { x0: 22.4, x1: 30.6, z0: -7.15, z1: -6.85 },
  { x0: 22.35, x1: 22.65, z0: -7, z1: 0 },
  // La bouche de metro du square (escalier et garde-corps).
  { x0: -7.15, x1: -4.45, z0: -40.4, z1: -36.85 },
];
/** Ville : d'ou sort la horde (la rampe, l'autoroute de l'ouest, la Rue Haute, les egouts, le metro). */
const CITY_SPAWNS: SpawnZone[] = [
  { id: 'ramp', x: 26, z: -10.2, r: 1.4, w: 0.3 },
  { id: 'west', x: -50, z: 17.4, r: 2.4, w: 0.2 },
  { id: 'streetW', x: -16, z: -16.2, r: 2.2, w: 0.12 },
  { id: 'streetE', x: 16, z: -16.2, r: 2.2, w: 0.13 },
  { id: 'sewerW', x: -9, z: 16.8, r: 0.6, w: 0.08 },
  { id: 'sewerE', x: 11, z: 17.2, r: 0.6, w: 0.07 },
  { id: 'metro', x: -5.8, z: -35.9, r: 0.5, w: 0.1 },
];
/**
 * Ville : ce qui peut cacher le joueur (vue de la camera, au sud) et doit se replier.
 * x0..x1 : emprise en x ; zN : facade nord ; h : hauteur ; z0 : facade sud.
 */
export interface Occluder { x0: number; x1: number; z0: number; zN: number; h: number }

const PLAN = LEVEL === 'ville' ? city() : valley();
/** Obstacles de navigation (ilots, bouchon, rampe) ; vide dans la vallee. */
export const BLOCKS: Block[] = LEVEL === 'ville' ? CITY_BLOCKS : [];
/** Bouches de la horde ; vide dans la vallee (elle sort tout autour du camp). */
export const SPAWNS: SpawnZone[] = LEVEL === 'ville' ? CITY_SPAWNS : [];
export function inBlock(x: number, z: number, m = 0): boolean {
  return BLOCKS.some((b) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m);
}
/** Ville : hors de la carte jouable (le canal et sa rive sud, au-dela de la limite nord). */
export function offLimits(x: number, z: number): boolean {
  if (LEVEL !== 'ville') return false;
  return z > 28.6 || z < -45.5 || Math.abs(x) > 53;
}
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

/** Ville : les lieux changent de nom. */
const CITY_WORDS: [RegExp, string][] = [
  [/l’entrée de la ferme, à l’ouest/g, 'l’entrée de l’hôpital, à l’ouest'],
  [/La ferme revit/g, 'La cour de l’hôpital revit'],
  [/la vieille ferme/gi, 'la cour de l’hôpital'], [/de la ferme/g, 'de l’hôpital'], [/la ferme/g, 'l’hôpital'], [/La ferme/g, 'L’hôpital'],
  [/le ponton de l’étang/g, 'le ponton du canal'], [/L’étang est à vous/g, 'Le canal est à vous'], [/l’étang/g, 'le canal'],
  [/la station-service/g, 'le supermarché'], [/de la station/g, 'du supermarché'], [/à la station/g, 'au supermarché'],
  [/La station est rouverte/g, 'Le supermarché est rouvert'], [/la station/g, 'le supermarché'],
  [/la carrière, au nord-est/g, 'l’immeuble effondré, au nord-est'], [/la carrière/g, 'l’immeuble effondré'],
  [/dans la forêt/g, 'dans le square'], [/la forêt/g, 'le square'], [/quitte la vallée/g, 'quitte la ville'], [/la vallée/g, 'la ville'],
  // L'enceinte du Refuge (grillages, sacs, gabions) remplace les palissades de bois.
  [/palissade de pieux/g, 'grillage barbelé'], [/palissade en pierre/g, 'enceinte en sacs de gravats'], [/en pierre/g, 'en sacs de gravats'],
  [/derrière une seule palissade/g, 'derrière une seule enceinte'], [/palissade renforcée/g, 'enceinte renforcée'],
  [/la palissade/g, 'l’enceinte'], [/La palissade/g, 'L’enceinte'], [/: palissade/g, ': enceinte'], [/palissade/g, 'clôture'],
];
/** Le texte tel qu'il se lit sur cette carte. */
export function placeText(s: string): string {
  if (LEVEL !== 'ville') return s;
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
