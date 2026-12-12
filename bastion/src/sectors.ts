// Ville (chapitre 2) : les secteurs de rues a reprendre (Rue Haute, Centre, Echangeur), leurs
// rodeurs de jour et leurs barricades. Un secteur rouge est plein de rodeurs en meutes (28, 34,
// 40) ; on les abat, on pose son checkpoint et il devient vert pour toujours (portes ouvertes, aides
// admis, largages). Seuls les secteurs rouges voisins d'une zone verte (ou du camp) sont actifs.
//
// Regle pour l'integration (I3a) : un rodeur a l'arret ou qui erre (etat 'idle') n'abime jamais un
// mur ni une structure ; seuls les zombies de la nuit le font. walkerAim ne vise jamais le camp.

import * as THREE from 'three';
import { mergeColored } from './bake';
import { mat } from './kit';
import type { Box, P2, SectorDef, SectorId, SectorState } from './city/types';
import type { ZombieKind } from './zombies';

/**
 * Rodeurs dehors en meme temps, tous secteurs confondus (chaque secteur en a au plus `live`). La horde
 * de la ville est dessinee par instances : le nombre d'appels de dessin ne bouge plus ; ce sont les
 * triangles des zombies a l'ecran qui comptent (environ 1 700 chacun, ombre comprise).
 */
const WALKER_CAP = 40;
/** Totaux d'avant les rues pleines (sauvegardes : un secteur deja nettoye le reste). */
const OLD_WALKERS: Record<SectorId, number> = { rueHaute: 4, centre: 5, echangeur: 5 };

/** Les rodeurs de jour : pas de soldat mort (il ne sort que la nuit). */
export type WalkerKind = Exclude<ZombieKind, 'armored'>;

export class Sectors {
  private readonly defs: SectorDef[];
  private readonly byId = new Map<SectorId, SectorDef>();
  private readonly st: Partial<Record<SectorId, SectorState>>;

  /** `state` est l'objet de la sauvegarde (save.city.sectors) : il est tenu a jour en place. */
  constructor(defs: SectorDef[], state: Partial<Record<SectorId, SectorState>>) {
    this.defs = defs;
    this.st = state;
    for (const d of defs) this.byId.set(d.id, d);
  }

  private s(id: SectorId): SectorState {
    let s = this.st[id];
    if (!s) this.st[id] = s = { killed: 0, green: false };
    return s;
  }

  /** Le secteur sous ce point (premier rectangle qui le contient), ou null. */
  at(x: number, z: number): SectorId | null {
    for (const d of this.defs) {
      for (const b of d.rects) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) return d.id;
    }
    return null;
  }

  green(id: SectorId): boolean {
    return this.st[id]?.green === true;
  }

  red(id: SectorId): boolean {
    return !this.green(id);
  }

  /** Ce point est-il dans un secteur rouge (aides, barricades des fouilles). */
  redAt(x: number, z: number): boolean {
    const id = this.at(x, z);
    return id !== null && this.red(id);
  }

  /** Rouge, objectif atteint et un voisin (ou le camp) vert : ses rodeurs sortent le jour. */
  active(id: SectorId, obj: number): boolean {
    const d = this.byId.get(id);
    if (!d || this.green(id) || obj < d.from) return false;
    for (const n of d.neighbors) if (n === 'camp' || this.green(n)) return true;
    return false;
  }

  /** Ce qu'il reste a abattre dans ce secteur, plafonne a ce qui peut etre dehors a la fois. */
  private out(d: SectorDef): number {
    return Math.max(0, Math.min(d.live, d.walkers - this.s(d.id).killed));
  }

  /**
   * Rodeurs dehors voulus : ce qu'il reste, au plus `live` par secteur. Avec `obj`, le plafond commun
   * (WALKER_CAP) est partage entre les secteurs actifs dans l'ordre des definitions.
   */
  wanted(id: SectorId, obj?: number): number {
    const d = this.byId.get(id);
    if (!d || this.green(id)) return 0;
    let room = WALKER_CAP;
    if (obj !== undefined) {
      if (!this.active(id, obj)) return 0;
      for (const o of this.defs) {
        if (o.id === id) break;
        if (this.active(o.id, obj)) room -= this.out(o);
      }
    }
    return Math.max(0, Math.min(this.out(d), room));
  }

  /**
   * Genre du i-eme zombie du secteur (i = abattus + dehors) : les coureurs sont repartis sur toute
   * la rue, les brutes ferment la marche (dans la deuxieme moitie).
   */
  kindAt(id: SectorId, i: number): WalkerKind {
    const d = this.def(id);
    for (let k = 0; k < d.brutes; k++) if (i === Math.floor(d.walkers * (0.55 + (0.4 * (k + 0.5)) / d.brutes))) return 'brute';
    for (let k = 0; k < d.runners; k++) if (i === Math.floor((d.walkers * (k + 0.5)) / d.runners)) return 'runner';
    return 'walker';
  }

  /** Un rodeur de ce secteur est abattu ; vrai si c'etait le dernier (le secteur vient d'etre nettoye). */
  onKill(id: SectorId): boolean {
    const d = this.byId.get(id);
    if (!d || this.green(id)) return false;
    const s = this.s(id);
    const was = s.killed >= d.walkers;
    s.killed = Math.min(d.walkers, s.killed + 1);
    return !was && s.killed >= d.walkers;
  }

  /**
   * Sauvegardes d'avant les rues pleines : un secteur deja nettoye (tous ses anciens rodeurs abattus,
   * checkpoint pas encore pose) le reste ; un secteur en cours garde ses abattus (le total grandit).
   */
  migrate(): void {
    for (const d of this.defs) {
      const s = this.st[d.id];
      if (s && !s.green && s.killed >= OLD_WALKERS[d.id]) s.killed = Math.max(s.killed, d.walkers);
    }
  }

  /** Rodeurs deja abattus dans ce secteur. */
  killed(id: SectorId): number {
    return this.st[id]?.killed ?? 0;
  }

  /** Tous ses rodeurs sont tombes (le checkpoint peut etre pose). */
  cleared(id: SectorId): boolean {
    const d = this.byId.get(id);
    return !!d && (this.green(id) || this.s(id).killed >= d.walkers);
  }

  /** Checkpoint construit : vert pour toujours. */
  secure(id: SectorId): void {
    const d = this.byId.get(id);
    if (!d) return;
    const s = this.s(id);
    s.green = true;
    s.killed = d.walkers;
  }

  homes(id: SectorId): P2[] {
    return this.def(id).homes;
  }

  def(id: SectorId): SectorDef {
    const d = this.byId.get(id);
    if (!d) throw new Error(`secteur inconnu : ${id}`);
    return d;
  }

  state(): Partial<Record<SectorId, SectorState>> {
    return this.st;
  }
}

// ------------------------------------------------------------------ rodeurs

export interface WalkerStep { aim: P2; mode: 'idle' | 'chase'; speed: number }

/** Rayon d'errance autour de la maison, distance de poursuite, abandon, marge de la laisse. */
const WANDER = 5;
const CHASE = 7;
const GIVE_UP = 14;
const LEASH = 2;
/** Vitesses : pas trainant, retour a la maison, poursuite. */
const SHUFFLE = 0.55;
const HOMING = 0.9;
const RUSH = 1.45;
/** Duree (s) d'une meme destination d'errance. */
const DWELL = 6;

/** Distance d'un point a une boite (0 dedans). */
function boxDist(x: number, z: number, b: Box): number {
  const dx = Math.max(b.x0 - x, 0, x - b.x1);
  const dz = Math.max(b.z0 - z, 0, z - b.z1);
  return Math.hypot(dx, dz);
}

/** Distance d'un point a l'union des rectangles. */
function rectsDist(x: number, z: number, rects: Box[]): number {
  let m = Infinity;
  for (const b of rects) {
    const d = boxDist(x, z, b);
    if (d < m) m = d;
  }
  return m;
}

/** Ramene (x, z) au point le plus proche de l'union des rectangles ; ecrit dans `out.aim`. */
function clampInto(x: number, z: number, rects: Box[], out: WalkerStep): void {
  let best = Infinity;
  let bx = x;
  let bz = z;
  for (const b of rects) {
    const cx = Math.min(b.x1, Math.max(b.x0, x));
    const cz = Math.min(b.z1, Math.max(b.z0, z));
    const d = (cx - x) * (cx - x) + (cz - z) * (cz - z);
    if (d < best) { best = d; bx = cx; bz = cz; }
  }
  out.aim.x = bx;
  out.aim.z = bz;
}

/** Bruit reproductible dans [0, 1) (sans etat). */
function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * Pas d'un rodeur, ecrit dans `out` (aucune allocation) : erre a 5 m de sa maison ; poursuit le joueur
 * a moins de 7 m SEULEMENT si le joueur est hors du camp et dans les rectangles de son secteur ou a
 * 2 m de leur bord ; rentre au-dela de 14 m ou des que le joueur quitte cette laisse. La visee est
 * toujours ramenee dans les rectangles du secteur et jamais dans le camp (`inCamp`).
 * `clock` : l'heure du jeu en secondes (fait tourner les destinations d'errance).
 */
export function walkerAim(pos: P2, home: P2, player: P2, mode: 'idle' | 'chase', clock: number, rects: Box[], inCamp: (x: number, z: number) => boolean, out: WalkerStep): WalkerStep {
  const leash = !inCamp(player.x, player.z) && rectsDist(player.x, player.z, rects) <= LEASH;
  const d = Math.hypot(player.x - pos.x, player.z - pos.z);
  let next: 'idle' | 'chase' = mode;
  if (mode === 'chase') {
    if (!leash || d > GIVE_UP) next = 'idle';
  } else if (leash && d < CHASE) {
    next = 'chase';
  }
  out.mode = next;
  if (next === 'chase') {
    clampInto(player.x, player.z, rects, out);
    out.speed = RUSH;
  } else {
    const away = Math.hypot(pos.x - home.x, pos.z - home.z);
    if (away > WANDER + 0.5) {
      // Trop loin (poursuite abandonnee) : il rentre droit chez lui.
      clampInto(home.x, home.z, rects, out);
      out.speed = HOMING;
    } else {
      // Errance : une destination a moins de 5 m de la maison, changee toutes les DWELL s.
      const seed = home.x * 0.731 + home.z * 1.913;
      const k = Math.floor(clock / DWELL + hash(seed, 3.7) * 7);
      const a = hash(seed, k) * Math.PI * 2;
      const r = 1 + hash(k, seed) * (WANDER - 1);
      clampInto(home.x + Math.cos(a) * r, home.z + Math.sin(a) * r, rects, out);
      const left = Math.hypot(out.aim.x - pos.x, out.aim.z - pos.z);
      // Arrive : il reste plante la, il oscille sur place (l'animation le fait vivre).
      out.speed = left < 0.35 ? 0 : SHUFFLE;
    }
  }
  // Jamais de visee dans le camp : repli sur la maison, sinon sur place.
  if (inCamp(out.aim.x, out.aim.z)) {
    if (!inCamp(home.x, home.z)) {
      clampInto(home.x, home.z, rects, out);
      out.speed = HOMING;
    } else {
      out.aim.x = pos.x;
      out.aim.z = pos.z;
      out.speed = 0;
    }
    out.mode = 'idle';
  }
  return out;
}

// ------------------------------------------------------------------ barricades (checkpoints)

const BOXES = new Map<string, THREE.BoxGeometry>();
/** Boite simple (12 triangles), geometrie partagee par dimensions. */
function block(w: number, h: number, d: number, color: number, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const key = `${w},${h},${d}`;
  let g = BOXES.get(key);
  if (!g) BOXES.set(key, (g = new THREE.BoxGeometry(w, h, d)));
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}

const CONCRETE = 0xb9b1a3;
const CONCRETE_DARK = 0x8f877a;
const STRIPE = 0xd2643a;
const BAG = 0xb7a47a;
const BAG_DARK = 0x9c8a62;

/**
 * Une barricade de checkpoint le long de son axe x local (longueur `len`) : glissieres basses en
 * beton (0,6 m) en quinconce et un muret de sacs de sable devant. Tout reste sous 0,6 m.
 */
function barricade(len: number, salt: number): THREE.Group {
  const g = new THREE.Group();
  const n = Math.max(1, Math.round(len / 1.9));
  const step = len / n;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + step * (i + 0.5);
    const z = i % 2 ? 0.12 : -0.12;
    const ry = (hash(salt, i) - 0.5) * 0.12;
    const j = new THREE.Group();
    j.add(block(step - 0.12, 0.2, 0.62, CONCRETE_DARK, 0, 0.1, 0), block(step - 0.16, 0.4, 0.34, CONCRETE, 0, 0.4, 0));
    j.add(block(step * 0.32, 0.12, 0.35, STRIPE, -step * 0.22, 0.46, 0), block(step * 0.32, 0.12, 0.35, STRIPE, step * 0.24, 0.46, 0));
    j.position.set(x, 0, z);
    j.rotation.y = ry;
    g.add(j);
  }
  // Sacs de sable sur deux rangs, cote ville (z local negatif apres rotation : peu importe, c'est bas).
  const bags = Math.max(2, Math.round(len / 0.75));
  for (let i = 0; i < bags; i++) {
    const x = -len / 2 + (i + 0.5) * (len / bags);
    const c = i % 3 === 1 ? BAG_DARK : BAG;
    g.add(block(0.62, 0.2, 0.38, c, x, 0.1, -0.62, (hash(i, salt) - 0.5) * 0.3));
    if (i % 2 === 0 && i + 1 < bags) g.add(block(0.62, 0.18, 0.36, BAG, x + len / bags / 2, 0.29, -0.6, (hash(salt, i + 9) - 0.5) * 0.3));
  }
  return g;
}

/**
 * Les barricades de checkpoint de chaque secteur, un seul maillage fusionne par secteur, sans
 * collision ni ombre portee (tout est sous 0,6 m). Caches au depart : l'integration les montre
 * quand le secteur est vert (`obj.visible = sectors.green(id)`). A ajouter a la scene par l'appelant.
 */
export function barricadeModels(defs: SectorDef[]): Record<SectorId, THREE.Object3D> {
  const out = {} as Record<SectorId, THREE.Object3D>;
  defs.forEach((d, k) => {
    const root = new THREE.Group();
    d.barricades.forEach((b, i) => {
      const g = barricade(b.len, k * 7 + i);
      g.position.set(b.x, 0, b.z);
      g.rotation.y = b.ry;
      root.add(g);
    });
    const merged = mergeColored(root, 0.04);
    merged.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = true;
      }
    });
    merged.name = `barricades-${d.id}`;
    merged.visible = false;
    out[d.id] = merged;
  });
  return out;
}
