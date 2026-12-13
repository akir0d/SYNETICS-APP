// Types partages par les modules de la ville (chapitre 2). Donnees pures, sans three.
export interface P2 { x: number; z: number }
export interface Box { x0: number; x1: number; z0: number; z1: number }
export interface Disc { x: number; z: number; r: number }
/** Objets de la ville (I1 les ajoute a ItemType) et objets partages avec la vallee. */
export type CityItem = 'wire' | 'mesh' | 'cans' | 'water' | 'meds' | 'scrap' | 'fuel' | 'plank' | 'stone' | 'brick' | 'metal' | 'carrot' | 'tomato' | 'soup';
export type CityCost = { coins: number } & Partial<Record<CityItem, number>>;
export type Zone = 'farm' | 'station' | null;
export type SectorId = 'rueHaute' | 'centre' | 'echangeur';
export type SalvageKind = 'wreck' | 'tank' | 'pole' | 'pallet' | 'shelf' | 'rubble';
export type CityTool = 'hammer' | 'siphon' | 'pliers' | 'hand' | 'sledge';
/** Emprise : cercles relatifs au point d'ancrage (dx, dz, r). */
export type Foot = [number, number, number][];
/** Noeud de recuperation. `stand` : ou l'on se tient (cible, aides, harnais) ; le centre sert au rayon d'action. */
export interface NodeDef { id: string; kind: SalvageKind; x: number; z: number; ry: number; stand: P2; zone: Zone; sector: SectorId | null }
export type CarModel = 'truck' | 'ambulance' | 'van' | 'sedan' | 'hatch';
export interface JamCar { x: number; z: number; ry: number; model: CarModel; foot: Foot; stand: P2; tow: { x: number; z: number; ry: number } }
export interface JamDef { id: 'north' | 'hospital' | 'market'; opens: 'gate' | 'westRoad' | 'eastRoad'; hits: number; bonus: number; cars: JamCar[] }
export type LootPick = CityItem | 'coins' | 'gem';
export interface LootDef {
  id: string; name: string; icon: string; x: number; z: number;
  door: { x: number; z: number; ry: number; w: number } | null;
  floors: number; table: [LootPick, number][]; sector: SectorId | null; zone: Zone;
}
export interface SectorDef {
  id: SectorId; name: string; rects: Box[];
  /** Zombies a abattre en tout ; dehors en meme temps (au plus) ; dont coureurs et brutes. */
  walkers: number; live: number; runners: number; brutes: number;
  /** Centres des meutes (chacune reagit d'un bloc quand l'un des siens voit le joueur). */
  homes: P2[]; pad: P2; cost: CityCost;
  /** Prime quand le dernier tombe (avant le checkpoint) ; ce que lachent les rodeurs abattus. */
  bonus: { coins: number; gems: number }; drops: CityItem[];
  from: number; neighbors: (SectorId | 'camp')[]; barricades: { x: number; z: number; ry: number; len: number }[];
}
export interface LotDef { id: 'east' | 'west'; rect: Box; spots: P2[]; hits: number; from: number; yields: [CityItem, number][] }
export type MouthGroup = 'ramp' | 'sewers' | 'er' | 'metro' | 'quay' | 'west';
export interface MouthDef { id: string; group: MouthGroup; x: number; z: number; r: number; night: number; needs: 'westRoad' | null; lid: boolean; bypass: boolean }
export interface SealDef { group: MouthGroup; name: string; icon: string; pad: P2; cost: CityCost; after: number }
export interface LightPool extends Disc { camp: number }
export interface SectorState { killed: number; green: boolean }
export interface CitySave {
  v: 1;
  /** Coups restants par voiture de chaque bouchon (absent : intact ; tableau vide : degage). */
  jams: Record<string, number[]>;
  /** Coups restants de chaque terrain en ruine (absent : plein). */
  lots: Partial<Record<'east' | 'west', number>>;
  sectors: Partial<Record<SectorId, SectorState>>;
  sealed: MouthGroup[];
  power: { fuel: number };
  pop: { families: number; residents: number; familyDay: number };
  /** Etages fouilles au total, par site (objectifs, quetes). */
  loot: Record<string, number>;
  /** Heures de remise en place (ms, base nowT) des etages fouilles et pas encore revenus, par site. */
  lootAt: Record<string, number[]>;
  /** Jour du dernier largage de Faucon sur l'helistation. */
  dropDay: number;
  /** La Chute du Refuge (bataille d'arrivee) : 'done' une fois jouee, passee ou sautee (partie deja avancee). */
  intro?: 'done';
  /** Zombies abattus pendant la Chute. */
  battleKills?: number;
}
