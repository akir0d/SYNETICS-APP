// La ville en jeu (chapitre 2) : ce que main.ts confie a la ville. Les noeuds de recuperation
// (epaves, reservoirs, poteaux, palettes, rayons, gravats), les trois bouchons a degager, les
// fouilles d'immeubles et le poste de controle (recrues qui attendent). main.ts donne ses services
// par CityHost et appelle interact / update / placeLabels / persist ; les aides (ferrailleur,
// demolisseur) et le porteur passent par work / porterDrop / reserveTake. Rien de la vallee ici.

import * as THREE from 'three';
import * as sfx from '../audio';
import type { Particles } from '../fx';
import type { Helper, HelperWork } from '../helpers';
import { ITEMS, type ItemType } from '../items';
import type { Circle } from '../physics';
import type { Player, Tool } from '../player';
import type { PadDef, Save } from '../progress';
import type { Converter, Pile, Reserve } from '../stations';
import { CITY_CREW, CITY_PORTABLE, CITY_ROLE } from '../content/city';
import { L } from '../layout';
import { CITY_CREW_LOOK } from './crew';
import { LOOT_REFILL, LootSite, type LootResult } from './loot';
import { CP } from './plan';
import { Checkpoint } from './refugees';
import { Jam, SALVAGE, SalvageSet, type JamWreck, type SalvageNode } from './salvage';
import type { CitySave, CityTool, JamDef, P2, SalvageKind, SectorId, Zone } from './types';

/** Les services de main.ts dont la ville a besoin (aucune importation de main.ts). */
export interface CityHost {
  scene: THREE.Scene;
  labels: HTMLElement;
  save(): Save;
  player: Player;
  /** Les solides du monde (les noeuds et les voitures y poussent leurs cercles). */
  solids: Circle[];
  particles: Particles;
  near(x: number, z: number, r: number): boolean;
  freeSpace(): number;
  giveToPlayer(t: ItemType, from: THREE.Vector3, onArrive?: () => void): void;
  putInReserve(t: ItemType, from: THREE.Vector3): void;
  grantCoins(n: number, from: THREE.Vector3, pieces?: number): void;
  gainGems(n: number): void;
  toast(msg: string): void;
  placeLabel(el: HTMLElement, x: number, y: number, z: number): void;
  shake(k: number): void;
  buzz(ms: number): void;
  isBuilt(id: string): boolean;
  /** Construit sans zone payante (bouchon degage) : applique, annonce, sauvegarde. */
  markBuilt(id: string): void;
  persist(): void;
  nowT(): number;
  packCoins(): number;
  /** Niveau de l'amelioration « masse lestee » (coups plus rapides). */
  axe(): number;
  /** Le joueur vise un zombie (le fusil reste en main). */
  aiming(): boolean;
  zoneOpen(z: Zone): boolean;
  /** Un point que les aides peuvent atteindre (enclos ouverts). */
  reachable(x: number, z: number): boolean;
  pads: readonly PadDef[];
  padShown(id: string): boolean;
  // ---- le porteur
  machines: { saw: Converter; cook: Converter; forge: Converter; brick: Converter };
  /** Places libres d'une pile d'entree (objets en vol compris). */
  pileRoom(c: Converter, pile: Pile): number;
  putInPile(c: Converter, pile: Pile, t: ItemType, from: THREE.Vector3): void;
  shelfRoom(t: ItemType): number;
  putOnShelf(t: ItemType, from: THREE.Vector3): void;
  reserve: Reserve;
  reserveRoom(): boolean;
  /** Pas un materiau qu'un chantier attend. */
  sellable(t: ItemType): boolean;
}

/** Statistique de chaque objet recupere. */
const STAT: Partial<Record<ItemType, keyof Save['stats']>> = { wire: 'wire', plank: 'planks', scrap: 'scrap', fuel: 'fuel', cans: 'cans', stone: 'stone' };
const TOOL: Record<CityTool, Tool> = { hammer: 'hammer', siphon: 'siphon', pliers: 'pliers', hand: 'none', sledge: 'sledge' };
/** Les outils qu'on abat (les autres : on se sert, sans geste). */
const SWING: Record<CityTool, boolean> = { hammer: true, siphon: false, pliers: true, hand: false, sledge: true };
const SPARKS: Record<SalvageKind, number[]> = {
  wreck: [0xfff1a8, 0x9aa3ab, 0xb8653a], tank: [0xc9412f, 0x3a3a3a], pole: [0xd9d2c4, 0x8a8f91],
  pallet: [0xc68a4f, 0xe0b077], shelf: [0xd9c27a, 0xb9412f], rubble: [0x9a9890, 0xb0aea6, 0x6f6c66],
};
/** Coups d'un joueur sur une voiture (s), avant la masse lestee ; le ferrailleur frappe deux fois moins vite. */
const JAM_INTERVAL = 0.45;
/** Le bouchon que vise chaque objectif (le ferrailleur y prete main-forte). */
const JAM_OF_OBJ: Record<number, JamDef['id']> = { 3: 'north', 33: 'hospital', 41: 'market' };
/** Les recrues du poste de controle, par zone payante. */
const RECRUITS = ['farmer', 'lumber', 'cashier', 'porter', 'scav', 'fisher'] as const;
const FOOD: ItemType[] = ['carrot', 'tomato', 'cans'];
/** Rayon de la zone de fouille devant un immeuble. */
const LOOT_R = 1.3;

/** Tache d'un aide sur un noeud de recuperation (preparee une fois). */
class NodeWork implements HelperWork {
  readonly x: number;
  readonly z: number;
  readonly stand: P2;
  readonly interval: number;
  constructor(readonly n: SalvageNode, private readonly g: CityGame) {
    this.x = n.x;
    this.z = n.z;
    this.stand = n.stand;
    this.interval = n.interval * 2;
  }
  ok(): boolean {
    return this.n.amount >= 1 && this.g.nodeOpen(this.n);
  }
  act(h: Helper): void {
    if (!this.n.hit()) return;
    h.stack.add(this.n.item);
    this.g.spark(this.n.kind, this.n.x, this.n.z, 6);
  }
}

/** Tache du ferrailleur sur une voiture d'un bouchon (deux fois moins vite que le joueur). */
class CarWork implements HelperWork {
  readonly x: number;
  readonly z: number;
  readonly stand: P2;
  readonly interval = JAM_INTERVAL * 2;
  constructor(readonly jam: Jam, readonly car: JamWreck, private readonly g: CityGame) {
    this.x = car.x;
    this.z = car.z;
    this.stand = car.stand;
  }
  ok(): boolean {
    return this.car.state === 'stuck' && this.g.jamWanted() === this.jam;
  }
  act(): void {
    this.g.hitCar(this.jam, this.car, false);
  }
}

export class CityGame {
  readonly salvage: SalvageSet;
  readonly jams: Jam[];
  readonly sites: LootSite[];
  readonly checkpoint: Checkpoint;
  private readonly nodeWork = new Map<SalvageNode, NodeWork>();
  private readonly carWork = new Map<JamWreck, CarWork>();
  private actClock = 0;
  private fullClock = 0;
  private syncClock = 0;
  private readonly lootLabel: HTMLElement;
  /** Recrues montrees au poste de controle (par place). */
  private readonly waiting = new Map<number, string>();
  private readonly v = new THREE.Vector3();

  constructor(private readonly h: CityHost) {
    this.salvage = new SalvageSet(h.scene, CP.salvage, h.solids);
    for (const n of this.salvage.nodes) this.nodeWork.set(n, new NodeWork(n, this));
    this.jams = CP.jams.map((d) => new Jam(h.scene, d, h.solids));
    for (const j of this.jams) for (const c of j.cars) this.carWork.set(c, new CarWork(j, c, this));
    this.sites = CP.loot.map((d) => new LootSite(h.scene, d));
    this.checkpoint = new Checkpoint(h.scene, h.labels, CP.checkpoint.spots, CP.checkpoint.family);
    const el = document.createElement('div');
    el.className = 'event-label cache off';
    h.labels.appendChild(el);
    this.lootLabel = el;
  }

  private get city(): CitySave {
    const s = this.h.save();
    return (s.city ??= { v: 1, jams: {}, lots: {}, sectors: {}, sealed: [], power: { fuel: 0 }, pop: { families: 0, residents: 0, familyDay: 0 }, loot: {}, lootAt: {}, dropDay: 0 });
  }

  sectorGreen(id: SectorId | null): boolean {
    return id === null || this.city.sectors[id]?.green === true;
  }

  /** Noeud ouvert : sa zone est ouverte et sa rue tenue (ou hors des rues). */
  nodeOpen(n: SalvageNode): boolean {
    return this.h.zoneOpen(n.def.zone) && this.sectorGreen(n.def.sector);
  }

  // ---------------------------------------------------------------- chargement, sauvegarde

  /** Reprend l'etat sauvegarde (bouchons) ; un passage deja ouvert a son bouchon remorque. */
  restore(): void {
    for (const j of this.jams) j.restore(this.h.isBuilt(j.def.opens) ? [] : this.city.jams[j.def.id]);
    this.syncNodes();
  }

  persist(): void {
    for (const j of this.jams) this.city.jams[j.def.id] = j.state();
  }

  /** Au retour d'une absence : tout a repousse. */
  catchUp(gap: number): void {
    if (gap >= 60) this.salvage.refillAll();
  }

  // ---------------------------------------------------------------- cibles des objectifs

  /** La place debout du noeud ouvert le plus proche de (x, z) avec au moins une unite. */
  nearestNode(kind: SalvageKind, x: number, z: number, notZone?: Zone): P2 | null {
    // Sac plein : d'abord le vider au depot (le noeud ne donnerait rien).
    if (this.h.freeSpace() <= 0) return this.h.reserve.zone;
    let best: P2 | null = null;
    let bd = Infinity;
    for (const n of this.salvage.nodes) {
      if (n.kind !== kind || n.amount < 1 || !this.nodeOpen(n) || (notZone !== undefined && n.def.zone === notZone)) continue;
      const d = Math.hypot(n.stand.x - x, n.stand.z - z);
      if (d < bd) { bd = d; best = n.stand; }
    }
    // Tout est vide : le plus proche quand meme (on y attend que ca repousse).
    if (!best) {
      for (const n of this.salvage.nodes) {
        if (n.kind !== kind || !this.nodeOpen(n) || (notZone !== undefined && n.def.zone === notZone)) continue;
        const d = Math.hypot(n.stand.x - x, n.stand.z - z);
        if (d < bd) { bd = d; best = n.stand; }
      }
    }
    return best;
  }

  /** La place de la premiere voiture encore coincee du bouchon, dans l'ordre de la liste. */
  jamTarget(id: JamDef['id']): P2 | null {
    const j = this.jams.find((x) => x.def.id === id);
    if (!j) return null;
    // La derniere voiture part en remorque : on garde sa place jusqu'a l'ouverture du passage.
    return j.next()?.stand ?? (this.h.isBuilt(j.def.opens) ? null : j.cars[j.cars.length - 1]!.stand);
  }

  // ---------------------------------------------------------------- interaction du joueur

  interact(dt: number, settled: boolean): void {
    const h = this.h;
    const p = h.player.position;
    this.actClock -= dt;
    this.fullClock -= dt;
    this.interactLoot(dt, settled);
    if (h.aiming()) return;
    // Une voiture d'un bouchon a portee (on frappe a travers la porte fermee), sinon un noeud.
    let jam: Jam | null = null;
    let car: JamWreck | null = null;
    for (const j of this.jams) {
      // A 3,2 m de l'ancrage, ou sur sa place debout (le joueur s'y arrete un peu court).
      let c = j.nearest(p.x, p.z, 3.2);
      if (!c) for (const k of j.cars) if (k.state === 'stuck' && Math.hypot(k.stand.x - p.x, k.stand.z - p.z) <= 0.9) { c = k; break; }
      if (c && (!car || Math.hypot(c.x - p.x, c.z - p.z) < Math.hypot(car.x - p.x, car.z - p.z))) { car = c; jam = j; }
    }
    let node: SalvageNode | null = null;
    if (!car) {
      let bd = Infinity;
      for (const n of this.salvage.nodes) {
        if (n.amount < 1 || !this.nodeOpen(n)) continue;
        const d = n.dist(p.x, p.z);
        if (d <= n.radius && d < bd) { bd = d; node = n; }
      }
      if (node && h.freeSpace() <= 0) {
        if (this.fullClock <= 0) {
          this.fullClock = 6;
          h.toast('🎒 Sac plein ! Va vider ton chargement');
        }
        node = null;
      }
    }
    if (car && jam) {
      h.player.setTool('hammer');
      h.player.faceTowards(car.x, car.z, dt);
      if (this.actClock <= 0 && h.player.strike()) {
        this.actClock = JAM_INTERVAL * (1 - 0.12 * h.axe());
        const j = jam;
        const c = car;
        setTimeout(() => this.hitCar(j, c, true), 140);
      }
    } else if (node) {
      const n = node;
      h.player.setTool(TOOL[n.tool]);
      h.player.faceTowards(n.x, n.z, dt);
      const interval = n.interval * (SWING[n.tool] ? 1 - 0.12 * h.axe() : 1);
      if (this.actClock <= 0) {
        if (SWING[n.tool]) {
          if (h.player.strike()) {
            this.actClock = interval;
            setTimeout(() => this.takeFrom(n), 140);
          }
        } else {
          this.actClock = interval;
          this.takeFrom(n);
        }
      }
    }
  }

  /** Un coup sur un noeud : un objet vole vers le sac. */
  private takeFrom(n: SalvageNode): void {
    const h = this.h;
    if (h.freeSpace() <= 0 || !n.hit()) return;
    if (n.tool === 'siphon' || n.tool === 'hand') sfx.sfxPickup(3); else sfx.sfxClang();
    h.buzz(12);
    const at = new THREE.Vector3(n.x, n.kind === 'pole' ? 0.4 : 1.0, n.z);
    this.spark(n.kind, n.x, n.z, 10);
    const stat = STAT[n.item];
    h.giveToPlayer(n.item, at, () => { if (stat) h.save().stats[stat]++; });
  }

  spark(kind: SalvageKind, x: number, z: number, count: number): void {
    this.h.particles.burst(this.v.set(x, kind === 'pole' || kind === 'pallet' ? 0.5 : 1.0, z), SPARKS[kind], count, { speed: 3.5, up: 3, size: 0.09, life: 0.45 });
  }

  /**
   * Un coup sur une voiture (joueur ou ferrailleur). Quand elle se decroche : la prime de
   * ferraille (au sac du joueur, sinon au depot), et le passage s'ouvre quand tout est degage.
   */
  hitCar(jam: Jam, car: JamWreck, byPlayer: boolean): void {
    const h = this.h;
    if (car.state !== 'stuck') return;
    const broke = car.hit();
    sfx.sfxClang();
    if (byPlayer) h.buzz(14);
    this.h.particles.burst(this.v.set(car.x, 1.1, car.z), SPARKS.wreck, 10, { speed: 4, up: 3, size: 0.09, life: 0.45 });
    this.city.jams[jam.def.id] = jam.state();
    if (!broke) return;
    h.shake(0.18);
    sfx.sfxBuild();
    for (let i = 0; i < jam.def.bonus; i++) {
      const from = new THREE.Vector3(car.x, 1.2 + 0.25 * i, car.z);
      // La prime ne compte pas comme une epave demontee (objectif de la voie express).
      if (byPlayer && h.freeSpace() > 0) h.giveToPlayer('scrap', from);
      else h.putInReserve('scrap', from);
    }
    this.h.particles.burst(this.v.set(car.x, 0.4, car.z), [0xb9a58a, 0x9a8a72], 24, { speed: 4, up: 2, size: 0.25, life: 0.8 });
    if (jam.cleared) h.markBuilt(jam.def.opens);
    else h.persist();
  }

  /** Les fouilles : immobile dans le cercle, la jauge monte ; un etage donne 3 a 5 objets. */
  private interactLoot(dt: number, settled: boolean): void {
    const now = this.h.nowT();
    const c = this.city;
    for (const s of this.sites) {
      const id = s.def.id;
      s.barricaded = !this.sectorGreen(s.def.sector) || !this.h.zoneOpen(s.def.zone);
      const inside = this.h.near(s.x, s.z, LOOT_R);
      const at = (c.lootAt[id] ??= []);
      const res = s.update(dt, settled, inside, at, now, c.loot[id] ?? 0);
      if (res) this.lootFound(s, res);
    }
  }

  private lootFound(s: LootSite, res: LootResult): void {
    const h = this.h;
    const c = this.city;
    const id = s.def.id;
    c.loot[id] = (c.loot[id] ?? 0) + 1;
    h.save().stats.loot++;
    const at = new THREE.Vector3(s.x, 1.0, s.z);
    res.items.forEach((t, i) => {
      const from = at.clone().setY(1.0 + 0.25 * i);
      const stat = t === 'cans' || t === 'meds' || t === 'wire' || t === 'water' ? t : null;
      const count = () => { if (stat) h.save().stats[stat]++; };
      if (h.freeSpace() > 0) h.giveToPlayer(t, from, count);
      else { h.putInReserve(t, from); count(); }
    });
    const coins = res.coins > 0 ? Math.round(res.coins * (20 + 0.05 * h.packCoins())) : 0;
    if (coins) h.grantCoins(coins, at, 8);
    if (res.gems) h.gainGems(res.gems);
    h.particles.burst(at, [0xffd84a, 0xffffff, 0x8be36b], 18, { speed: 4, up: 5, size: 0.13, life: 0.8 });
    sfx.sfxBuild();
    const parts: string[] = [];
    if (res.items.length) parts.push(`${res.items.length} objets`);
    if (coins) parts.push(`${coins} pièces`);
    if (res.gems) parts.push(`${res.gems} 💎`);
    h.toast(`${s.def.icon} ${s.def.name} : étage fouillé${parts.length ? ` · ${parts.join(', ')}` : ''}`);
    h.persist();
  }

  // ---------------------------------------------------------------- chaque image

  update(dt: number): void {
    this.salvage.update(dt);
    for (const j of this.jams) j.update(dt);
    this.syncClock -= dt;
    if (this.syncClock <= 0) {
      this.syncClock = 0.5;
      this.syncNodes();
      this.syncCheckpoint();
    }
  }

  /** Les noeuds d'une zone fermee ou d'une rue perdue ne se travaillent pas. */
  private syncNodes(): void {
    for (const n of this.salvage.nodes) n.enabled = this.nodeOpen(n);
  }

  /** Chaque recrue dont la zone est ouverte attend sur sa place du poste de controle. */
  private syncCheckpoint(): void {
    const h = this.h;
    const spots = CP.checkpoint.spots;
    const want = new Map<number, (typeof RECRUITS)[number]>();
    for (const id of RECRUITS) {
      if (h.isBuilt(id) || !h.padShown(id)) continue;
      const pad = h.pads.find((p) => p.id === id);
      if (!pad) continue;
      let slot = 0;
      let bd = Infinity;
      spots.forEach((sp, i) => {
        const d = Math.hypot(sp.x - pad.x, sp.z - pad.z);
        if (d < bd) { bd = d; slot = i; }
      });
      want.set(slot, id);
    }
    for (const [slot, id] of this.waiting) if (want.get(slot) !== id) { this.checkpoint.hide(slot); this.waiting.delete(slot); }
    for (const [slot, id] of want) {
      if (this.waiting.get(slot) === id) continue;
      const pad = h.pads.find((p) => p.id === id)!;
      const crew = CITY_CREW[id];
      const role = (CITY_ROLE[id] ?? '').replace(/^(la |le |l’)/, '');
      const cost: string[] = [];
      for (const t of ['soup', 'meds'] as ItemType[]) if ((pad.cost[t] ?? 0) > 0) cost.push(`${ITEMS[t].icon} ${pad.cost[t]}`);
      const look = CITY_CREW_LOOK[id as (typeof RECRUITS)[number]];
      this.checkpoint.show(slot, [look], `${crew?.name ?? pad.name} — ${role}${cost.length ? ` · ${cost.join(' ')}` : ''}`);
      this.waiting.set(slot, id);
    }
  }

  /** Etiquettes : la fouille la plus proche, les bulles du poste de controle. */
  placeLabels(dt: number): void {
    const h = this.h;
    const p = h.player.position;
    const now = h.nowT();
    let best: LootSite | null = null;
    let bd = 9;
    for (const s of this.sites) {
      if (!h.zoneOpen(s.def.zone)) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (best) {
      const txt = best.gauge > 0 ? `🔍 ${Math.round(best.gauge * 100)} %` : best.label(this.city.lootAt[best.def.id] ?? [], now);
      if (this.lootLabel.textContent !== txt) this.lootLabel.textContent = txt;
      h.placeLabel(this.lootLabel, best.x, 2.0, best.z);
    } else this.lootLabel.classList.add('off');
    this.checkpoint.update(dt, h.placeLabel, p);
  }

  // ---------------------------------------------------------------- l'equipe

  /** Le bouchon de l'objectif en cours, s'il reste une voiture coincee. */
  jamWanted(): Jam | null {
    const id = JAM_OF_OBJ[this.h.save().obj];
    if (!id) return null;
    const j = this.jams.find((x) => x.def.id === id);
    return j && j.next() ? j : null;
  }

  /**
   * La prochaine tache du demolisseur (palettes, puis gravats une fois le chantier ouvert) ou
   * du ferrailleur (le bouchon de l'objectif en cours a mi-cadence, sinon epaves et poteaux).
   */
  work(helper: Helper): HelperWork | null {
    const h = this.h;
    const q = helper.human.root.position;
    if (helper.job === 'scav') {
      const j = this.jamWanted();
      const c = j?.next();
      if (c && h.reachable(c.stand.x, c.stand.z)) return this.carWork.get(c) ?? null;
    }
    const kinds: SalvageKind[] = helper.job === 'scav' ? ['wreck', 'pole'] : h.isBuilt('quarry') ? ['rubble', 'pallet'] : ['pallet'];
    for (const kind of kinds) {
      let best: SalvageNode | null = null;
      let bd = Infinity;
      for (const n of this.salvage.nodes) {
        if (n.kind !== kind || n.amount < 2 || !this.nodeOpen(n) || !h.reachable(n.stand.x, n.stand.z)) continue;
        const d = Math.hypot(n.stand.x - q.x, n.stand.z - q.z);
        if (d < bd) { bd = d; best = n; }
      }
      if (best) return this.nodeWork.get(best) ?? null;
    }
    return null;
  }

  /** Ou le porteur pose un objet : la machine qui le transforme, le depot (produits finis), le comptoir. */
  porterDrop(t: ItemType): { at: { x: number; z: number }; put: (t: ItemType, from: THREE.Vector3) => void } | null {
    const h = this.h;
    const m = h.machines;
    const conv = t === 'wire' ? m.saw : FOOD.includes(t) || t === 'water' ? m.cook : t === 'scrap' ? m.forge : t === 'stone' ? m.brick : null;
    if (conv && conv.built) {
      const pile = conv.pileFor(t);
      if (pile && h.pileRoom(conv, pile) > 0) return { at: pile, put: (x, from) => h.putInPile(conv, pile, x, from) };
    }
    // Grillage, parpaings, acier, fil de fer : des materiaux qui ne se vendent pas, au depot.
    if (ITEMS[t].price <= 0) return h.reserveRoom() ? { at: h.reserve.zone, put: (x, from) => h.putInReserve(x, from) } : null;
    if (h.shelfRoom(t) > 0) return { at: L.shelf, put: (x, from) => h.putOnShelf(x, from) };
    return null;
  }

  /** Ce que le porteur peut sortir du depot : il sait ou le poser (et pas un materiau attendu). */
  private usable(t: ItemType): boolean {
    if (!(CITY_PORTABLE as ItemType[]).includes(t) || !this.h.sellable(t)) return false;
    const m = this.h.machines;
    // Le fil de fer ne sort que pour l'atelier (au depot sinon, il y reviendrait).
    if (t === 'wire') return m.saw.built && this.h.pileRoom(m.saw, m.saw.input) > 0;
    return this.porterDrop(t) !== null;
  }

  reserveCount(): number {
    // Une machine dont la sortie s'entasse passe avant le depot (sinon les rations n'en sortent jamais).
    const m = this.h.machines;
    for (const c of [m.cook, m.saw, m.forge, m.brick]) if (c.built && c.output.count >= 6 && this.outputs().length > 0) return 0;
    let n = 0;
    for (const [t, c] of this.h.reserve.counts) if (c > 0 && this.usable(t)) n += c;
    return n;
  }

  /** Le porteur equilibre d'abord la cantine (vivres et eau), puis prend ce qui sert. */
  reserveTake(): ItemType | null {
    const h = this.h;
    const cook = h.machines.cook;
    if (cook.built && cook.input2) {
      const wantWater = cook.input2.count < cook.input.count;
      const first = h.reserve.take((t) => (wantWater ? t === 'water' : FOOD.includes(t)) && this.usable(t));
      if (first) return first;
    }
    return h.reserve.take((t) => this.usable(t));
  }

  /** Les productions finies : rations au comptoir, grillage, acier et parpaings au depot. */
  outputs(): { at: { x: number; z: number }; take: () => { type: ItemType; pos: THREE.Vector3 } | null }[] {
    const h = this.h;
    const m = h.machines;
    const out: { at: { x: number; z: number }; take: () => { type: ItemType; pos: THREE.Vector3 } | null }[] = [];
    for (const c of [m.cook, m.saw, m.forge, m.brick]) {
      if (!c.built || c.output.count <= 0) continue;
      const ok = ITEMS[c.product].price > 0 ? h.shelfRoom(c.product) > 0 && h.sellable(c.product) : h.reserveRoom();
      if (ok) out.push({ at: c.output, take: () => c.output.take() });
    }
    return out;
  }

  // ---------------------------------------------------------------- harnais

  /** save.city et les comptes vivants (noeuds, coups restants, etages a fouiller). */
  state(): Record<string, unknown> {
    const now = this.h.nowT();
    return {
      ...this.city,
      nodes: Object.fromEntries(this.salvage.nodes.map((n) => [n.id, n.amount])),
      jamHits: Object.fromEntries(this.jams.map((j) => [j.def.id, j.cars.map((c) => (c.state === 'stuck' ? c.hitsLeft : 0))])),
      floors: Object.fromEntries(this.sites.map((s) => [s.def.id, s.floorsLeft(this.city.lootAt[s.def.id] ?? [], now)])),
      refill: LOOT_REFILL,
    };
  }
}

export function createCityGame(host: CityHost): CityGame {
  return new CityGame(host);
}

export { SALVAGE };
