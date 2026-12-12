// Plan de la ville (chapitre 2) : le Refuge sur le parking, la Rue Haute, le Centre, l'echangeur,
// la cour de l'hopital, le supermarche et le canal. Donnees pures (sans three), coordonnees du
// contrat design/impl-ville.md (§1.4, §1.5), reference executable design/impl-ville/plan.mjs.
// Aucune position de jeu ne reprend celle de la vallee pour le meme role (regle des 2 m).

import type { SpotDef } from '../layout';
import { footReach } from './geom';
import type {
  Box, Disc, Foot, JamDef, LightPool, LootDef, LotDef, MouthDef, NodeDef, P2, SealDef, SectorDef,
} from './types';

/** Un vehicule ou un tas du plan de la vallee (aucun en ville : les epaves sont des noeuds). */
type ScrapSpot = { x: number; z: number; ry: number; kind: 'car' | 'heap' };

/** Le plan de la ville, meme forme que `valley()` de layout.ts. Objets neufs a chaque appel. */
export function cityPlan() {
  const CAMP = { minX: -13, maxX: 13, minZ: -11, maxZ: 11, gate: 2.6 };
  const CAMP_WEST_GATE = { z: 0, half: 2.75 };
  const ROAD_Z = 19;
  // La cour de l'hopital : portail sud en x -44 (devant les ambulances), porte est vers le Refuge.
  const FARM = { minX: -48, maxX: -23, minZ: -11, maxZ: 11, gateX: -44, gate: 2.4 };
  const FARM_EAST_GATE = { z0: -2.75, z1: 2.75 };
  // Le supermarche : parvis, pompes et rayons renverses ; le magasin lui-meme est une boite fermee.
  const STATION = { minX: 24, maxX: 50, minZ: 5, maxZ: 31, gateZ: 19, gate: 3.2 };
  // Le canal : rectangle de quai a quai (quai z 26,6..29,2).
  const POND = { x: -12, z: 32.6, rx: 34, rz: 3.6 };

  const L = {
    spawn: { x: 0, z: 6.0 },
    /** Le mess (brasero et caisses de munitions) : repos de nuit de l'equipe. */
    campfire: { x: 8.6, z: -7.4 },
    /** Comptoir du troc dans le mur sud, moitie ouest. */
    stall: { x: -8.6, z: 11, w: 7.4 },
    /** Le rayon : 3,3 m devant le comptoir, au nord des etiquettes des bacs (rien ne le couvre). */
    shelf: { x: -8.6, z: 7.7 },
    cash: { x: -4.4, z: 7.9 },
    lanes: [
      [{ x: -10.1, z: 12.7 }, { x: -10.1, z: 13.9 }, { x: -10.1, z: 15.1 }, { x: -10.1, z: 16.3 }],
      [{ x: -7.1, z: 12.7 }, { x: -7.1, z: 13.9 }, { x: -7.1, z: 15.1 }, { x: -7.1, z: 16.3 }],
    ],
    /** Bacs potagers au sud-est (bed1-2 carottes, bed3-4 tomates). */
    beds: [{ x: 4.2, z: 8.8 }, { x: 4.2, z: 4.4 }, { x: 10.0, z: 8.8 }, { x: 10.0, z: 4.4 }],
    /** La cantine (conteneur) : vivres a l'ouest, eau a l'est (CP.waterIn), rations devant. */
    kitchen: { x: 8.4, z: -3.2 },
    kitchenIn: { x: 5.6, z: -3.2 },
    kitchenOut: { x: 8.4, z: -0.6 },
    /** L'atelier de grillage (conteneur) : fil a l'ouest, grillage a l'est. */
    sawmill: { x: -8.0, z: -3.3 },
    sawIn: { x: -11.4, z: -3.0 },
    sawOut: { x: -4.6, z: -3.0 },
    bench: { x: -10.6, z: 3.8 },
    benchZone: { x: -8.6, z: 3.8 },
    /** Le mirador de la porte nord. */
    tower: { x: 4.2, z: -9.7 },
    /** Le dortoir, adosse au mur nord-ouest. */
    shelter: { x: -8.8, z: -8.6 },
    /** Le depot, a l'ouest de la tente de ravitaillement (hors du chemin du comptoir vers le camp). */
    chest: { x: -5.4, z: 2.4 },
    northGate: { x: 0, z: -11 },

    // ---- la cour de l'hopital : trois serres au sud, pavillon des urgences au nord-ouest
    fields: [{ x: -37.8, z: 4.0 }, { x: -32.4, z: 4.0 }, { x: -27.0, z: 4.0 }],
    /** Inutilises en ville (pas de moulin) : places inertes au centre de l'helistation. */
    mill: { x: -30.6, z: -6.0 },
    millIn: { x: -30.6, z: -6.0 },
    millOut: { x: -30.6, z: -6.0 },
    farmhouse: { x: -43.6, z: -7.2 },
    farmGate: { x: FARM.gateX, z: FARM.maxZ },

    // ---- le supermarche
    stationGate: { x: STATION.minX, z: STATION.gateZ },
    pumps: [{ x: 31.0, z: 8.4 }, { x: 34.4, z: 8.4 }],
    canopy: { x: 32.7, z: 8.4 },
    shop: { x: 44.0, z: 9.0 },

    // ---- le chantier de demolition (echangeur) et la fonderie du centre auto
    quarry: { x: 40.0, z: -27.0 },
    quarryShed: { x: 34.0, z: -15.8 },
    rocks: [] as P2[],
    foundry: { x: 29.2, z: 28.8 },
    /** La centrale a beton, au depot (silo au nord). */
    brickworks: { x: 37.6, z: -4.6 },
    /** Le camion-radio, gare dans la Rue Haute. */
    radio: { x: -11.4, z: -16.4 },
    brickIn: { x: 34.8, z: -1.4 },
    brickOut: { x: 40.4, z: -1.4 },
    foundryIn: { x: 26.4, z: 26.2 },
    foundryOut: { x: 32.0, z: 26.2 },

    // ---- la station de pompage, sur le quai du canal
    dock: { x: -9.4, z: 29.2 },
    fishSpot: { x: -9.4, z: 30.5 },

    /** Zones de paiement (chantiers). Les recrues attendent au poste de controle, devant la porte sud. */
    pads: {
      /** A l'ouest de son bac, au bord de l'allee (entre deux ruines, on ne savait pas laquelle). */
      bed2: { x: 1.3, z: 4.4 },
      bed3: { x: 7.1, z: 8.8 },
      bed4: { x: 10.0, z: 1.9 },
      gate: { x: 0, z: -9.6 },
      bench: { x: -8.6, z: 3.8 },
      sawmill: { x: -8.0, z: -0.9 },
      tower: { x: 4.4, z: -6.4 },
      kitchen: { x: 6.2, z: 1.1 },
      shelter: { x: -4.4, z: -7.6 },
      farmer: { x: 4.0, z: 13.0 },
      lumber: { x: 7.0, z: 13.0 },
      westRoad: { x: -44.0, z: 13.4 },
      cashier: { x: 10.0, z: 13.0 },
      porter: { x: 13.0, z: 13.0 },
      field1: { x: -37.8, z: 7.6 },
      field2: { x: -32.4, z: 7.6 },
      field3: { x: -27.0, z: 7.6 },
      mill: { x: -30.6, z: -1.4 },
      dock: { x: -9.4, z: 27.4 },
      fisher: { x: 7.0, z: 13.0 },
      eastRoad: { x: 21.8, z: 18.0 },
      scav: { x: 4.0, z: 13.0 },
      quarry: { x: 31.6, z: -12.6 },
      foundry: { x: 29.2, z: 23.8 },
      brickworks: { x: 37.6, z: 0.4 },
      radio: { x: -11.4, z: -13.6 },
    },
    /** Ton pick-up accidente, au garage du Refuge (face a l'ouest), et sa zone devant le muret nord. */
    bus: { x: 16.2, z: 16.6 },
    busPad: { x: 16.4, z: 13.4 },
    /** Le garage du Refuge (voie express) : place du pick-up, zone, sortie vers l'ouest, arrivee. */
    garage: { x: 16.2, z: 16.6, ry: 0 },
    garagePad: { x: 16.4, z: 13.4 },
    garageDrive: [{ x: 16.2, z: 16.6 }, { x: 11.8, z: 16.6 }, { x: 8.4, z: 18.9 }, { x: -52, z: 18.9 }] as P2[],
    tripSpawn: { x: 18.8, z: 13.0 },
    /** Pas de foret en ville. */
    forest: { minX: 0, maxX: 0, minZ: 0, maxZ: 0 },
    scrap: [] as ScrapSpot[],

    // ---- positions du camp
    /** Miradors de l'enceinte (camp niv. 3), a cheval sur les murs est et ouest. */
    corners: [
      { id: 'towerNE', x: 19.6, z: -1.8 }, { id: 'towerNW', x: -19.6, z: -4.4 }, { id: 'towerSW', x: -19.6, z: 6.8 },
    ],
    /** Le mirador de la porte nord ne change pas de place en ville. */
    towerCorner: { x: 4.2, z: -9.7 },
    towerCornerPad: { x: 4.4, z: -6.4 },
    towerPads: { towerNE: { x: 17.0, z: -2.0 }, towerNW: { x: -13.8, z: -1.6 }, towerSW: { x: -13.8, z: 10.4 } } as Record<string, { x: number; z: number }>,
    /** Extensions : poste de commandement, tentes, tente de quarantaine, hangar (dans la cour de l'hopital). */
    ext: {
      armory: { x: 16.2, z: -8.6, pad: { x: 14.6, z: -5.6 } },
      house1: { x: 16.6, z: -4.9, pad: { x: 14.4, z: -0.8 } },
      house2: { x: 16.2, z: 2.6, pad: { x: 13.8, z: 5.0 } },
      infirmary: { x: -16.2, z: -8.6, pad: { x: -14.4, z: -5.6 } },
      house3: { x: -16.6, z: -4.9, pad: { x: -16.2, z: -1.6 } },
      house4: { x: -16.2, z: 4.6, pad: { x: -14.0, z: 1.9 } },
      warehouse: { x: -40.0, z: -1.4, pad: { x: -44.0, z: 0.6 } },
    },
    campPad: { x: 2.9, z: -0.4 },
    campSizes: [{ minX: -13, maxX: 13 }, { minX: -13, maxX: 13 }, { minX: -13, maxX: 19 }, { minX: -19, maxX: 19 }, { minX: -19, maxX: 19 }, { minX: -19, maxX: 19 }],
    bed1Repair: { x: 4.2, z: 6.4 },
    farmWallPad: { x: -35.6, z: 13.6 },
    /** Miradors de l'hopital, a cheval sur la cloture ouest de la cour. */
    farmTowers: [
      { id: 'farmTowerSE', x: -48.4, z: 6.4, pad: { x: -45.6, z: 6.0 } },
      { id: 'farmTowerNW', x: -48.4, z: -4.0, pad: { x: -45.8, z: -3.2 } },
    ],
    /** Les soldats attendent la nuit pres du poste de commandement. */
    huntRest: [{ x: 13.8, z: -10.2 }, { x: 18.4, z: -10.4 }, { x: 13.8, z: -3.4 }],
    upPads: { bed1: { x: 4.2, z: 6.4 }, sawmill: { x: -8.0, z: -0.9 }, stall: { x: -11.2, z: 6.2 } },
    /** Caisses militaires, largages, survivants coinces. */
    spots: {
      cache: [
        { x: -19.6, z: -17.6, zone: null }, { x: 21.2, z: -14.6, zone: null }, { x: -1.8, z: -29.6, zone: null },
        { x: 16.0, z: -33.0, zone: null }, { x: -16.0, z: -33.4, zone: null }, { x: 36.0, z: -12.4, zone: null },
        { x: -40.6, z: 16.0, zone: null }, { x: 6.0, z: 27.8, zone: null }, { x: -24.8, z: -9.0, zone: 'farm' },
        { x: 49.0, z: 25.8, zone: 'station' },
      ] as SpotDef[],
      drop: [
        { x: -25.6, z: 15.6, zone: null }, { x: -4.0, z: -16.4, zone: null }, { x: 0.0, z: -23.2, zone: null },
        { x: 21.0, z: -36.0, zone: null }, { x: 31.6, z: -1.6, zone: null }, { x: 10.4, z: 27.6, zone: null },
      ] as SpotDef[],
      rescue: [
        { x: 32.4, z: -8.6, zone: null }, { x: -21.2, z: -13.4, zone: null }, { x: 14.6, z: 27.8, zone: null },
        { x: -31.0, z: 27.8, zone: null }, { x: -35.2, z: -3.0, zone: 'farm' }, { x: 36.0, z: 28.4, zone: 'station' },
      ] as SpotDef[],
    },
  };
  return { CAMP, CAMP_WEST_GATE, ROAD_Z, FARM, FARM_EAST_GATE, STATION, POND, L };
}

export type CityPlan = ReturnType<typeof cityPlan>;

// ------------------------------------------------------------------ emprises (collisions)

const CAR: Foot = [[-1.1, 0, 0.95], [1.1, 0, 0.95]];

/** Emprises de chaque batiment de la ville : seule source de collision des batiments, extensions et tours. */
const FOOT: Record<string, Foot> = {
  bench: [[0, -0.6, 0.8], [0, 0.6, 0.8]],
  sawmill: [[-0.9, 0, 1.0], [0.9, 0, 1.0]],
  kitchen: [[-0.7, 0, 0.9], [0.7, 0, 0.9]],
  tower: [[0, 0, 1.3]],
  shelter: [[-1.8, 0, 1.2], [0, 0, 1.2], [1.8, 0, 1.2]],
  chest: [[0, 0, 0.9]],
  campfire: [[0, 0, 1.1]],
  cash: [[0, 0, 0.6]],
  power: [[0, 0, 0.9]],
  radio: [[-1.2, 0, 1.1], [1.2, 0, 1.1]],
  dock: [],
  quarry: [[0, 0, 1.3]],
  foundry: [[-0.9, 0, 1.1], [0.9, 0, 1.1]],
  brickworks: [[-1, 0, 1.1], [1, 0, 1.1], [0, -2.2, 0.9]],
  farmhouse: [[-1.6, 0, 1.7], [1.6, 0, 1.7]],
  bus: [[-1.8, 0, 1.1], [0, 0, 1.1], [1.8, 0, 1.1]],
  armory: [[-1, 0, 1.2], [1, 0, 1.2]],
  house1: [[0, 0, 1.3]],
  house2: [[0, 0, 1.3]],
  house3: [[0, 0, 1.3]],
  house4: [[0, 0, 1.3]],
  house5: [[0, 0, 1.3]],
  house6: [[0, 0, 1.3]],
  infirmary: [[-1, 0, 1.2], [1, 0, 1.2]],
  warehouse: [[-1.3, 0, 1.4], [1.3, 0, 1.4]],
  towerNE: [[0, 0, 1.2]],
  towerNW: [[0, 0, 1.2]],
  towerSW: [[0, 0, 1.2]],
  farmTowerSE: [[0, 0, 1.2]],
  farmTowerNW: [[0, 0, 1.2]],
  windsock: [[0, 0, 0.25]],
  guerite: [[0, 0, 0.7]],
  caravan: [[0, 0, 1.0]],
};

const REACH: Record<string, number> = {};
for (const [id, f] of Object.entries(FOOT)) REACH[id] = footReach(f);

// ------------------------------------------------------------------ noeuds de recuperation

const PI = Math.PI;
const node = (id: string, kind: NodeDef['kind'], x: number, z: number, ry: number, stand: P2, zone: NodeDef['zone'] = null, sector: NodeDef['sector'] = null): NodeDef => ({
  id, kind, x, z, ry, stand, zone, sector,
});

const SALVAGE_NODES: NodeDef[] = [
  // Epaves contre la glissiere de la voie express (dans le bloc du bouchon : on les demonte depuis le couloir).
  node('wreck1', 'wreck', -6.8, 21.4, PI, { x: -6.8, z: 19.9 }),
  node('wreck2', 'wreck', -22.2, 21.4, PI, { x: -22.2, z: 19.9 }),
  node('wreck3', 'wreck', -37.6, 21.6, PI, { x: -37.6, z: 19.9 }),
  node('wreck4', 'wreck', 15.2, 21.4, PI, { x: 15.2, z: 19.9 }),
  node('wreck5', 'wreck', 40.6, 22.6, 0.4, { x: 39.9, z: 21.4 }, 'station'),
  node('wreck6', 'wreck', 44.8, 17.6, 1.2, { x: 43.6, z: 17.1 }, 'station'),
  // Reservoirs a siphonner.
  node('tank1', 'tank', -16.6, 21.4, 0, { x: -16.6, z: 19.9 }),
  node('tank2', 'tank', 10.6, 21.4, 0, { x: 10.6, z: 19.9 }),
  node('tank3', 'tank', -44.4, 21.4, 0, { x: -44.4, z: 19.9 }),
  node('tank4', 'tank', 35.6, 21.6, 0, { x: 34.2, z: 21.2 }, 'station'),
  // Poteaux tombes (fil de fer) : on se tient au touret. Les cinq premiers sont ouverts des le debut.
  node('pole1', 'pole', -14.8, 14.8, 0.1, { x: -14.8, z: 14.8 }),
  node('pole2', 'pole', 21.0, 12.2, PI / 2, { x: 21.0, z: 12.2 }),
  node('pole7', 'pole', -3.4, 16.4, 1.4, { x: -3.4, z: 16.4 }),
  node('pole8', 'pole', -3.0, 27.6, 0.2, { x: -3.0, z: 27.6 }),
  node('pole9', 'pole', -21.0, 10.0, PI / 2, { x: -21.0, z: 10.0 }),
  node('pole3', 'pole', -17.6, -15.6, 0.35, { x: -17.6, z: -15.6 }, null, 'rueHaute'),
  node('pole4', 'pole', 13.8, -16.2, -0.45, { x: 13.8, z: -16.2 }, null, 'rueHaute'),
  node('pole5', 'pole', -1.8, -26.6, 1.25, { x: -1.8, z: -26.6 }, null, 'centre'),
  node('pole6', 'pole', 2.2, -40.0, 1.6, { x: 2.2, z: -40.0 }, null, 'centre'),
  // Piles de palettes (planches).
  node('pallet1', 'pallet', -17.6, 12.8, 0, { x: -16.0, z: 13.0 }),
  node('pallet5', 'pallet', -26.0, 14.0, 0, { x: -24.4, z: 14.0 }),
  node('pallet2', 'pallet', 31.0, 2.4, 0, { x: 29.5, z: 3.0 }),
  node('pallet3', 'pallet', 47.4, 28.6, 0, { x: 45.9, z: 28.0 }, 'station'),
  node('pallet4', 'pallet', 12.6, -33.0, 0, { x: 12.2, z: -31.5 }, null, 'centre'),
  // Rayons renverses, traines sur le parvis du supermarche (le magasin est ferme).
  node('shelf1', 'shelf', 39.6, 14.4, 0, { x: 38.5, z: 15.5 }, 'station'),
  node('shelf2', 'shelf', 42.6, 15.4, 0, { x: 41.5, z: 16.5 }, 'station'),
  node('shelf3', 'shelf', 45.6, 14.4, 0, { x: 44.5, z: 13.3 }, 'station'),
  // Gravats de la tour couchee, sous l'echangeur.
  node('rubble1', 'rubble', 38.4, -20.2, 0, { x: 36.8, z: -19.0 }, null, 'echangeur'),
  node('rubble2', 'rubble', 44.4, -21.6, 0, { x: 42.8, z: -20.4 }, null, 'echangeur'),
  node('rubble3', 'rubble', 40.0, -27.4, 0, { x: 38.4, z: -26.2 }, null, 'echangeur'),
  node('rubble4', 'rubble', 46.4, -30.6, 0, { x: 44.8, z: -29.4 }, null, 'echangeur'),
  node('rubble5', 'rubble', 37.0, -33.6, 0, { x: 35.8, z: -32.0 }, null, 'echangeur'),
];

/** Emprise de chaque sorte de noeud (relative au centre, tournee par ry). */
const NODE_FOOT: Record<NodeDef['kind'], Foot> = {
  wreck: CAR, tank: [[0, 0, 0.8]], pole: [], pallet: [[0, 0, 0.9]], shelf: [[-0.6, 0, 0.45], [0.6, 0, 0.45]], rubble: [[0, 0, 1.3]],
};

// ------------------------------------------------------------------ bouchons

const JAMS: JamDef[] = [
  {
    // Le camion couche devant la porte nord : on le frappe a travers la porte fermee, depuis le camp.
    id: 'north', opens: 'gate', hits: 10, bonus: 3,
    cars: [{ x: 0, z: -12.6, ry: 0, model: 'truck', foot: [[-1.4, 0, 1.15], [1.4, 0, 1.15]], stand: { x: 0, z: -9.6 }, tow: { x: 9.6, z: -13.6, ry: 0.15 } }],
  },
  {
    // Les ambulances devant le portail sud de l'hopital : la camionnette d'abord.
    id: 'hospital', opens: 'westRoad', hits: 8, bonus: 3,
    cars: [
      { x: -44.0, z: 15.8, ry: 1.4, model: 'van', foot: CAR, stand: { x: -42.7, z: 16.0 }, tow: { x: -38.2, z: 25.4, ry: 0.05 } },
      { x: -41.8, z: 13.2, ry: -0.2, model: 'ambulance', foot: CAR, stand: { x: -41.8, z: 14.7 }, tow: { x: -43.2, z: 24.2, ry: -0.1 } },
      { x: -46.4, z: 13.0, ry: 0.25, model: 'ambulance', foot: CAR, stand: { x: -45.9, z: 14.3 }, tow: { x: -48.6, z: 24.0, ry: 0.1 } },
    ],
  },
  {
    // Le carambolage devant le supermarche, du cote de l'approche vers la porte.
    id: 'market', opens: 'eastRoad', hits: 8, bonus: 3,
    cars: [
      { x: 21.0, z: 16.2, ry: 0.5, model: 'sedan', foot: [[0, 0, 1.0]], stand: { x: 19.6, z: 15.1 }, tow: { x: 18.0, z: 23.8, ry: 0.2 } },
      { x: 22.6, z: 17.8, ry: -0.6, model: 'hatch', foot: [[0, 0, 1.0]], stand: { x: 20.4, z: 17.8 }, tow: { x: 14.0, z: 24.0, ry: -0.1 } },
      { x: 21.2, z: 19.6, ry: 0.3, model: 'van', foot: [[0, 0, 1.0]], stand: { x: 19.6, z: 19.2 }, tow: { x: 20.4, z: 25.4, ry: 0.1 } },
      { x: 22.8, z: 21.6, ry: 1.2, model: 'sedan', foot: [[0, 0, 1.0]], stand: { x: 22.8, z: 20.0 }, tow: { x: 11.0, z: 23.6, ry: 0.3 } },
    ],
  },
];

// ------------------------------------------------------------------ fouilles

const LOOT: LootDef[] = [
  { id: 'supply', name: 'Tente de ravitaillement', icon: '⛺', x: -2.3, z: 5.1, door: null, floors: 1, table: [['cans', 100]], sector: null, zone: null },
  { id: 'pharmacy', name: 'Pharmacie', icon: '💊', x: -8.0, z: -18.3, door: { x: -8.0, z: -20.0, ry: 0, w: 2.4 }, floors: 3, table: [['meds', 50], ['cans', 30], ['water', 20]], sector: 'rueHaute', zone: null },
  { id: 'laundry', name: 'Laverie', icon: '🧺', x: -15.0, z: -18.3, door: { x: -15.0, z: -20.0, ry: 0, w: 2.4 }, floors: 3, table: [['plank', 40], ['cans', 30], ['wire', 30]], sector: 'rueHaute', zone: null },
  { id: 'hardware', name: 'Quincaillerie', icon: '🔧', x: 9.0, z: -18.3, door: { x: 9.0, z: -20.0, ry: 0, w: 2.4 }, floors: 2, table: [['wire', 40], ['scrap', 35], ['plank', 25]], sector: 'rueHaute', zone: null },
  { id: 'offices', name: 'Bureaux', icon: '🏢', x: 15.4, z: -18.3, door: { x: 15.4, z: -20.0, ry: 0, w: 2.4 }, floors: 4, table: [['wire', 30], ['scrap', 30], ['cans', 30], ['coins', 10]], sector: 'rueHaute', zone: null },
  { id: 'hall', name: 'Immeuble de l’avenue', icon: '🏢', x: 10.0, z: -34.4, door: { x: 10.0, z: -36.0, ry: 0, w: 3.0 }, floors: 5, table: [['cans', 35], ['meds', 25], ['plank', 25], ['coins', 13], ['gem', 2]], sector: 'centre', zone: null },
  { id: 'hosp', name: 'Pharmacie de l’hôpital', icon: '💊', x: -39.6, z: -7.2, door: { x: -41.1, z: -7.2, ry: PI / 2, w: 1.6 }, floors: 2, table: [['meds', 70], ['water', 30]], sector: null, zone: 'farm' },
  { id: 'stock', name: 'Stock du supermarché', icon: '📦', x: 48.0, z: 13.8, door: { x: 48.0, z: 12.5, ry: 0, w: 2.0 }, floors: 2, table: [['cans', 60], ['water', 20], ['fuel', 20]], sector: null, zone: 'station' },
];

// ------------------------------------------------------------------ secteurs, terrains, bouches

// Des rues pleines : 28, 34 puis 40 zombies a abattre, en meutes autour de leurs maisons (16 a 20
// dehors en meme temps, les autres arrivent des rues voisines a mesure qu'on les abat) ; quelques
// coureurs, et des brutes au Centre et sous l'echangeur.
const SECTORS: SectorDef[] = [
  {
    id: 'rueHaute', name: 'Rue Haute', rects: [{ x0: -24, x1: 23, z0: -19.6, z1: -11.6 }],
    walkers: 28, live: 16, runners: 2, brutes: 0,
    homes: [{ x: -2, z: -17.4 }, { x: -11, z: -14.2 }, { x: 8, z: -14.2 }, { x: -19.5, z: -14.4 }, { x: 17.5, z: -17.0 }],
    pad: { x: 3.6, z: -15.0 }, cost: { coins: 1650, mesh: 12, plank: 10 }, bonus: { coins: 500, gems: 5 }, drops: ['wire', 'cans', 'meds'],
    from: 22, neighbors: ['camp'],
    barricades: [{ x: -22.8, z: -15.6, ry: PI / 2, len: 6 }, { x: 21.6, z: -15.6, ry: PI / 2, len: 6 }],
  },
  {
    id: 'centre', name: 'Centre',
    rects: [{ x0: -19, x1: 19, z0: -36.4, z1: -29.6 }, { x0: -3.4, x1: 3.4, z0: -46, z1: -19.6 }, { x0: -19, x1: -4, z0: -46, z1: -36.4 }],
    walkers: 34, live: 18, runners: 5, brutes: 1,
    homes: [{ x: 0, z: -24 }, { x: -4, z: -34.4 }, { x: 8, z: -31.4 }, { x: -14, z: -31.6 }, { x: 16, z: -34 }, { x: 0, z: -42 }, { x: -12, z: -41.6 }],
    pad: { x: 0, z: -33.0 }, cost: { coins: 2600, mesh: 16, plank: 14 }, bonus: { coins: 800, gems: 8 }, drops: ['cans', 'meds', 'plank'],
    from: 24, neighbors: ['rueHaute'],
    barricades: [{ x: 0, z: -45.4, ry: 0, len: 5 }, { x: -18.6, z: -33, ry: PI / 2, len: 5 }, { x: 18.6, z: -33, ry: PI / 2, len: 5 }],
  },
  {
    id: 'echangeur', name: 'Échangeur',
    rects: [{ x0: 19, x1: 23, z0: -46, z1: -11.6 }, { x0: 23, x1: 29, z0: -46, z1: -21 }, { x0: 29, x1: 53, z0: -46, z1: -11.6 }],
    walkers: 40, live: 20, runners: 7, brutes: 3,
    homes: [{ x: 21, z: -17 }, { x: 21, z: -33 }, { x: 26, z: -27.5 }, { x: 31.5, z: -25 }, { x: 41.5, z: -24.5 }, { x: 50, z: -20 }, { x: 26, z: -41 }, { x: 35, z: -37 }],
    pad: { x: 21.0, z: -26.0 }, cost: { coins: 4200, mesh: 20, plank: 20 }, bonus: { coins: 1200, gems: 10 }, drops: ['scrap', 'wire', 'fuel'],
    from: 40, neighbors: ['rueHaute'],
    barricades: [{ x: 21, z: -45.4, ry: 0, len: 4 }, { x: 40, z: -45.4, ry: 0, len: 10 }],
  },
];

const LOTS: LotDef[] = [
  {
    id: 'east', rect: { x0: 13.4, x1: 18.6, z0: -10.6, z1: 10.6 },
    spots: [{ x: 19.5, z: -7.0 }, { x: 19.5, z: 0.0 }, { x: 19.5, z: 7.0 }], hits: 40, from: 30,
    yields: [['stone', 60], ['wire', 20], ['plank', 20]],
  },
  {
    id: 'west', rect: { x0: -18.6, x1: -13.4, z0: -10.6, z1: 10.6 },
    spots: [{ x: -19.5, z: -7.0 }, { x: -19.5, z: 7.0 }, { x: -16.6, z: -2.4 }], hits: 50, from: 37,
    yields: [['stone', 60], ['wire', 20], ['plank', 20]],
  },
];

const MOUTHS: MouthDef[] = [
  { id: 'ramp', group: 'ramp', x: 26, z: -10.2, r: 1.4, night: 1, needs: null, lid: false, bypass: false },
  { id: 'sewerW', group: 'sewers', x: -12.6, z: 16.8, r: 0.5, night: 3, needs: null, lid: true, bypass: true },
  { id: 'sewerE', group: 'sewers', x: 9.6, z: 17.0, r: 0.5, night: 3, needs: null, lid: true, bypass: true },
  { id: 'sewerFar', group: 'sewers', x: -30, z: 16.0, r: 0.5, night: 3, needs: null, lid: true, bypass: true },
  // Les urgences : dans la cour, entre les poteaux de l'auvent, des que l'entree de l'hopital est degagee.
  { id: 'er', group: 'er', x: -36, z: -10.2, r: 0.5, night: 1, needs: 'westRoad', lid: false, bypass: true },
  { id: 'metro', group: 'metro', x: -5.8, z: -36.0, r: 0.5, night: 7, needs: null, lid: true, bypass: false },
  { id: 'quay', group: 'quay', x: -18, z: 28.4, r: 0.5, night: 10, needs: null, lid: true, bypass: true },
  { id: 'west', group: 'west', x: -50, z: 17.4, r: 2.4, night: 12, needs: null, lid: false, bypass: false },
];

const SEALS: SealDef[] = [
  { group: 'sewers', name: 'Lester les plaques d’égout', icon: '🕳️', pad: { x: 2.6, z: 17.6 }, cost: { coins: 2300, scrap: 20, mesh: 10 }, after: 27 },
  { group: 'er', name: 'Condamner les urgences', icon: '🚑', pad: { x: -35.4, z: -7.6 }, cost: { coins: 3800, mesh: 25, plank: 20 }, after: 33 },
  { group: 'metro', name: 'Murer la bouche de métro', icon: '🚇', pad: { x: -9.4, z: -34.0 }, cost: { coins: 6200, brick: 30 }, after: 45 },
  { group: 'quay', name: 'Barricader l’escalier du quai', icon: '🌊', pad: { x: -14.8, z: 27.6 }, cost: { coins: 3100, plank: 20, mesh: 15 }, after: 14 },
];

// ------------------------------------------------------------------ CP

/** Une place de decor avec son emprise (relative, tournee par ry). */
export interface DecorSpot { x: number; z: number; ry: number; foot: Foot }

const POOLS: LightPool[] = [
  { x: 0, z: -7, r: 7.5, camp: 1 }, { x: 0, z: 7, r: 7.5, camp: 1 }, { x: 9, z: 0, r: 7, camp: 1 }, { x: -9, z: 0, r: 7, camp: 1 },
  { x: 16, z: 0, r: 6.5, camp: 2 }, { x: -16, z: 0, r: 6.5, camp: 3 },
];

/** Donnees propres a la ville (pas de cle equivalente dans la vallee). */
export const CP = Object.freeze({
  /** Pile d'eau de la cantine. */
  waterIn: { x: 11.2, z: -3.2 } as P2,
  /** Ou l'equipe attend et apparait. */
  crewHome: { x: -11.8, z: -5.8 } as P2,
  /** Ou l'eclaireur passe la nuit. */
  mercRest: { x: 6.0, z: -7.6 } as P2,
  /** Poste de garde par defaut d'un soldat dans la cour de l'hopital. */
  farmPost: { x: -34.0, z: -1.2 } as P2,
  /** Le poste de controle devant la porte sud : quatre places, la famille, la guerite (h <= 1,6). */
  checkpoint: {
    spots: [{ x: 4, z: 13 }, { x: 7, z: 13 }, { x: 10, z: 13 }, { x: 13, z: 13 }] as P2[],
    family: { x: -0.8, z: 15.0 } as P2,
    guerite: { x: -4.0, z: 13.5, r: 0.7, h: 1.6 },
    /**
     * Les silhouettes se tiennent a place + (0, 2,8), face au nord, sur la chaussee : le rond de la
     * place (1,4 m) est devant elles, et vu d'en haut (1,7 m de haut, 1,3 m au sol) leur tete reste
     * sous son bord.
     */
    standOffset: { x: 0, z: 2.8 } as P2,
  },
  /** La charrette de la marchande et sa zone. */
  caravan: { cart: { x: -20.6, z: 16.8, r: 1.0 } as Disc, zone: { x: -18.2, z: 16.0 } as P2 },
  /** Le groupe electrogene (dans sa poche) et la pile de bidons. */
  generator: { x: 11.9, z: -9.5, r: 0.9 } as Disc,
  tank: { x: 11.6, z: -6.6 } as P2,
  /** La dalle de l'helistation (plate, on y marche) et la manche a air. */
  helipad: { x: -30.6, z: -6.0, r: 3.2 } as Disc,
  windsock: { x: -26.2, z: -9.6, r: 0.25 } as Disc,
  /** Zones de paiement propres a la ville. */
  pads: { power: { x: 11.6, z: -6.6 } as P2, helipad: { x: -30.6, z: -1.4 } as P2, family: { x: -0.8, z: 15.0 } as P2 },
  /** Les deux tentes du niveau 4. */
  ext2: {
    house5: { x: 16.2, z: 7.6, pad: { x: 14.0, z: 10.0 } },
    house6: { x: -16.2, z: 8.6, pad: { x: -13.6, z: 7.0 } },
  },
  /** Zones d'amelioration (⬆️) de la ville, par batiment. */
  up: {
    bed1: { x: 4.2, z: 6.4 }, bed2: { x: 1.3, z: 4.4 }, bed3: { x: 7.1, z: 8.8 }, bed4: { x: 10.0, z: 1.9 },
    field1: { x: -37.8, z: 7.6 }, field2: { x: -32.4, z: 7.6 }, field3: { x: -27.0, z: 7.6 },
    sawmill: { x: -8.0, z: -0.9 }, kitchen: { x: 6.2, z: 1.1 }, shelter: { x: -4.4, z: -7.6 }, stall: { x: -11.2, z: 6.2 },
    quarry: { x: 31.6, z: -12.6 }, foundry: { x: 29.2, z: 23.8 }, dock: { x: -9.4, z: 27.4 }, brickworks: { x: 37.6, z: 0.4 },
    power: { x: 10.3, z: -9.8 }, helipad: { x: -30.6, z: -1.4 }, tower: { x: 4.4, z: -6.4 },
    armory: { x: 14.6, z: -5.6 }, house1: { x: 14.4, z: -0.8 }, house2: { x: 13.8, z: 5.0 }, infirmary: { x: -14.4, z: -5.6 },
    house3: { x: -16.2, z: -1.6 }, house4: { x: -14.0, z: 1.9 }, warehouse: { x: -44.0, z: 0.6 },
    house5: { x: 14.0, z: 10.0 }, house6: { x: -13.6, z: 7.0 },
    towerNE: { x: 17.0, z: -2.0 }, towerNW: { x: -13.8, z: -1.6 }, towerSW: { x: -13.8, z: 10.4 },
    farmTowerSE: { x: -45.6, z: 6.0 }, farmTowerNW: { x: -45.8, z: -3.2 },
  } as Record<string, P2>,
  /** Flaques de lumiere des mats (actives a partir du niveau de camp `camp`). */
  lights: POOLS,
  /** Mats d'eclairage sur remorque (poches), tete de lampe a 5,5 m. */
  masts: [{ x: -12.2, z: -10.2, r: 0.5 }, { x: -12.4, z: 9.6, r: 0.5 }, { x: 12.2, z: -0.6, r: 0.5 }, { x: 12.2, z: 10.3, r: 0.5 }] as Disc[],
  mastHead: 5.5,
  /** Obstacles de la route pour les clients (le garage et son pick-up, la charrette). */
  roadBlocks: [{ x: 16.15, z: 16.6, hw: 2.85, hd: 1.3 }, { x: -20.6, z: 16.8, hw: 1.6, hd: 1.0 }],
  /**
   * Le garage du Refuge, sur la voie express (faces exterieures) : fond d'atelier a l'est, murets
   * au nord et au sud, porte roulante ouverte a l'ouest (seuil ferme pour le joueur : le pick-up
   * l'occupe). city/garage.ts en tire le modele et les quatre murs.
   */
  garage: { x0: 13.3, x1: 19.0, z0: 15.3, z1: 17.9, door: 'west' as const },
  /** Obstacles de navigation de la ville (sans l'angle d'immeuble du depot de 0.22). */
  blocks: [
    { x0: -60, x1: -24, z0: -60, z1: -12 }, // l'hopital et, au nord, hors limites
    { x0: -19, x1: -4, z0: -30, z1: -20 }, // ilot nord-ouest (pharmacie, laverie)
    { x0: 4, x1: 19, z0: -30, z1: -20 }, // ilot nord-est (quincaillerie, bureaux)
    { x0: 4, x1: 19, z0: -60, z1: -36 }, // l'immeuble de l'avenue
    { x0: 23, x1: 29, z0: -21, z1: -11.5 }, // la travee effondree (la rampe)
    { x0: -60, x1: -4, z0: 20.8, z1: 26.5 }, // le bouchon, voies sud (ouest de la trouee)
    { x0: 8, x1: 23.5, z0: 20.8, z1: 26.5 }, // le bouchon, voies sud (est de la trouee)
    { x0: -7.15, x1: -4.45, z0: -40.4, z1: -36.85 }, // la bouche de metro
  ] as Box[],
  /** Le magasin du supermarche : boite fermee hors navigation (rien d'interactif dedans). */
  store: { x0: 39.5, x1: 49.5, z0: 5.5, z1: 12.5 } as Box,
  /** Seuls obstacles de decor permis dans et pres du camp. */
  anchors: {
    waterCubes: { x: 12.4, z: -4.8, r: 0.6, foot: [[0, 0, 0.6]] as Foot },
    bagsN: { x: -4.0, z: -10.3, r: 0.6, foot: [[0, 0, 0.6]] as Foot },
    bagsS: { x: -3.4, z: 9.9, r: 0.6, foot: [[0, 0, 0.6]] as Foot },
    /** La tente de ravitaillement (debout, porte au sud) : son cercle de fouille est devant elle (CP.loot supply). */
    supplyTent: { x: -2.7, z: 2.5, r: 0.9, foot: [[0, 0, 0.9]] as Foot },
    toilets: { x: 33.6, z: 4.0, r: 0.75, foot: [[-0.6, 0, 0.75], [0.6, 0, 0.75]] as Foot },
  },
  /** Decor du depot, de l'echangeur et de la voie express (obstacles a respecter). */
  decor: {
    towTruck: { x: 29.6, z: -6.6, ry: 0.25, foot: [[-1.4, -0.3, 1.2], [1.4, 0.3, 1.2]] } as DecorSpot,
    armyTruck: { x: 46.6, z: 1.8, ry: 0, foot: [[-2.4, 0, 1.2], [0, 0, 1.2], [2.4, 0, 1.2]] } as DecorSpot,
    impound: [-8.8, -4.4].flatMap((z) => [42, 45, 48, 51].map((x) => ({ x, z, ry: 0, foot: [[0, -1.2, 1.0], [0, 1.2, 1.0]] as Foot }))) as DecorSpot[],
    /** Le bus brule de 0.22, garde (places de remorquage et epave 2 a distance). */
    burntBus: { x: -30, z: 22.8, ry: 0.04, foot: [[-4, 0, 1.25], [-2, 0, 1.25], [0, 0, 1.25], [2, 0, 1.25], [4, 0, 1.25]] } as DecorSpot,
    mounds: [
      { x: 49, z: -40, r: 2.88 }, { x: 41.5, z: -42, r: 2.34 }, { x: 51, z: -24, r: 2.34 }, { x: 32.5, z: -41, r: 1.8 },
      { x: 48.5, z: -14.5, r: 1.44 }, { x: 33, z: -28, r: 1.26 }, { x: 40, z: -37.3, r: 1.6 }, { x: 44, z: -35.9, r: 1.6 },
    ] as Disc[],
    piers: [{ x: 24.1, z: -34, r: 0.8 }, { x: 27.9, z: -34, r: 0.8 }, { x: 24.1, z: -46, r: 0.8 }, { x: 27.9, z: -46, r: 0.8 }] as Disc[],
    sign: { x: 27.5, z: 8, r: 0.3 } as Disc,
    erPosts: [{ x: -39.2, z: -9.2, r: 0.2 }, { x: -32.8, z: -9.2, r: 0.2 }] as Disc[],
    canopyPosts: [{ x: 29.7, z: 8.4, r: 0.35 }, { x: 35.7, z: 8.4, r: 0.35 }] as Disc[],
    pumps: [{ x: 31.0, z: 8.4, r: 0.55 }, { x: 34.4, z: 8.4, r: 0.55 }] as Disc[],
  },
  /** Emprises (collisions) de chaque batiment de la ville. */
  foot: FOOT,
  /** Emprise de chaque sorte de noeud de recuperation. */
  nodeFoot: NODE_FOOT,
  /** Portee d'attaque et de reparation par batiment (max des cercles + 0,6). */
  reach: REACH,
  salvage: SALVAGE_NODES,
  jams: JAMS,
  loot: LOOT,
  sectors: SECTORS,
  lots: LOTS,
  mouths: MOUTHS,
  seals: SEALS,
});
