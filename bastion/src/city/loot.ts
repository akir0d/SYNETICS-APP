// Les fouilles de la ville (chapitre 2) : on se tient immobile dans le cercle devant un batiment,
// une jauge de 2,5 s se remplit, un etage est fouille (3 a 5 objets tires de la table du site,
// parfois une embuscade). Les etages reviennent 12 min plus tard. Le site ne garde aucun etat
// persistant : les heures de retour vivent dans le tableau de l'appelant (save.city.lootAt[id]).
// Visuel partage par tous les sites : un rideau de fer ondule (instancie, un appel de dessin),
// un cercle peint au sol (clair a fouiller, vert quand tout est fouille), des planches clouees quand c'est barricade.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { corrugated, group, mat } from '../kit';
import { pick } from './salvage';
import type { CityItem, LootDef, P2 } from './types';

/** Delai de retour d'un etage fouille (ms, base nowT). */
export const LOOT_REFILL = 12 * 60 * 1000;
/** Duree de la jauge de fouille (s). */
export const LOOT_TIME = 2.5;

export interface LootResult { items: CityItem[]; coins: number; gems: number; ambush: number /* 0..2 marcheurs */ }

// ------------------------------------------------------------------ visuel partage

const CAP = 16;
/** Haut du rideau (comme les devantures de city/build.ts) et hauteur de la baie. */
const TOP = 2.75;
const DOOR_H = 2.6;
/** Teinte du cercle au sol par etat : (cache), a fouiller (blanc casse), vide (vert). */
const CIRCLE_TONE = [0, 0xf1ede2, 0x3fa05a];

interface Shared {
  shutters: THREE.InstancedMesh;
  circles: THREE.InstancedMesh;
  planks: THREE.InstancedMesh;
  nShutter: number;
  nCircle: number;
  nPlank: number;
  circlesOn: number;
  planksOn: number;
  pts: P2[];
}
const SHARED = new Map<THREE.Scene, Shared>();

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3(0, 0, 0);

function geoOf(root: THREE.Object3D): { geo: THREE.BufferGeometry; mat: THREE.Material } {
  const m = mergeColored(root, 0.02);
  const mesh = m.children[0] as THREE.Mesh;
  return { geo: mesh.geometry, mat: mesh.material as THREE.Material };
}

/** Rideau ondule (cotes horizontales), large de 1 m, accroche par le haut (y de -2,6 a 0). */
function shutterGeo(): { geo: THREE.BufferGeometry; mat: THREE.Material } {
  const s = corrugated(DOOR_H, 1.0, 0x8a8f91, 0, -DOOR_H / 2, 0, 15);
  s.rotation.z = Math.PI / 2;
  return geoOf(group(s));
}

/** Trois planches clouees en travers d'une baie large de 1 m (l'instance l'etire). */
function plankGeo(): THREE.BufferGeometry {
  const wood = [0x9a7a52, 0x8f7048, 0xa8875e];
  const g = new THREE.Group();
  [0.7, 1.35, 2.0].forEach((y, i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.2, 0.05), mat(wood[i]!));
    b.position.set(0, y, 0);
    b.rotation.z = (i - 1) * 0.12;
    g.add(b);
  });
  return geoOf(g).geo;
}

/** Cercle peint au sol (blanc, teinte par instance : clair a fouiller, vert vide), plat, 40 triangles. */
function circleGeo(): THREE.BufferGeometry {
  const r = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.3, 20), mat(0xffffff));
  r.rotation.x = -Math.PI / 2;
  r.position.y = 0.04;
  return geoOf(group(r)).geo;
}

function shared(scene: THREE.Scene): Shared {
  let s = SHARED.get(scene);
  if (s) return s;
  const sh = shutterGeo();
  const mk = (geo: THREE.BufferGeometry, n: number, name: string): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(geo, sh.mat, n);
    m.count = 0;
    m.castShadow = false;
    m.receiveShadow = true;
    m.name = name;
    scene.add(m);
    return m;
  };
  s = {
    shutters: mk(sh.geo, CAP * 3, 'loot-shutters'),
    circles: mk(circleGeo(), CAP, 'loot-circles'),
    planks: mk(plankGeo(), CAP, 'loot-planks'),
    nShutter: 0, nCircle: 0, nPlank: 0, circlesOn: 0, planksOn: 0, pts: [],
  };
  s.circles.visible = false;
  s.planks.visible = false;
  SHARED.set(scene, s);
  return s;
}

/** Sphere englobante posee a la main : toutes les places, toutes les baies (les instances se cachent). */
function bound(s: Shared): void {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of s.pts) {
    x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x);
    z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z);
  }
  const c = new THREE.Vector3((x0 + x1) / 2, 1.5, (z0 + z1) / 2);
  const r = Math.hypot(x1 - c.x, z1 - c.z) + 3.5;
  for (const m of [s.shutters, s.circles, s.planks]) m.boundingSphere = new THREE.Sphere(c.clone(), r);
}

// ------------------------------------------------------------------ site

export class LootSite {
  readonly def: LootDef;
  /** Ou le joueur se tient (centre du cercle). */
  readonly x: number;
  readonly z: number;
  /** Rue tenue par les morts (integration des secteurs) : pas de fouille. */
  barricaded = false;
  /** Jauge de la fouille en cours (0..1), pour l'anneau de l'interface. */
  gauge = 0;
  /** Tirages (remplacable : graine des tests). */
  rng: () => number = Math.random;
  /** Fouilles faites depuis le chargement (repli quand l'appelant ne donne pas le total). */
  private searches = 0;
  private readonly sh: Shared;
  private readonly iShutter: number;
  private readonly iCircle: number;
  private readonly iPlank: number;
  /** Ouverture dessinee du rideau (0 ferme .. 1 leve). */
  private open = 0;
  private drawnOpen = -1;
  /** 0 cache (barricade, ou site du camp vide), 1 a fouiller (clair), 2 vide (vert). */
  private circleOn = 0;
  private plankOn = false;

  constructor(scene: THREE.Scene, def: LootDef) {
    this.def = def;
    this.x = def.x;
    this.z = def.z;
    const s = shared(scene);
    this.sh = s;
    if (s.nCircle >= CAP) throw new Error('loot: trop de sites');
    this.iCircle = s.nCircle++;
    s.circles.count = s.nCircle;
    this.hide(s.circles, this.iCircle);
    s.pts.push({ x: def.x, z: def.z });
    if (def.door) {
      this.iShutter = s.nShutter;
      s.nShutter += 3;
      s.shutters.count = s.nShutter;
      this.iPlank = s.nPlank++;
      s.planks.count = s.nPlank;
      this.hide(s.planks, this.iPlank);
      s.pts.push({ x: def.door.x, z: def.door.z });
      // Baie sombre derriere le rideau, puis le rideau, puis son coffre (meme geometrie teintee).
      this.door(this.iShutter, 0.03, 1, 1, 0x2a2a2a, TOP);
      this.door(this.iShutter + 2, 0.13, 0.12, 4, 0x9aa0a4, TOP + 0.36);
      this.drawShutter();
      if (s.shutters.instanceColor) s.shutters.instanceColor.needsUpdate = true;
    } else {
      this.iShutter = -1;
      this.iPlank = -1;
    }
    s.circles.setMatrixAt(this.iCircle, _m4.compose(_p.set(def.x, 0, def.z), _q.identity(), _s.set(0, 0, 0)));
    s.circles.setColorAt(this.iCircle, _c.setHex(CIRCLE_TONE[1]));
    s.circles.instanceMatrix.needsUpdate = true;
    if (s.circles.instanceColor) s.circles.instanceColor.needsUpdate = true;
    bound(s);
    this.setCircle(1);
  }

  /** Le site du camp (la tente de ravitaillement) : hors des rues et des zones, sans rideau. */
  get inCamp(): boolean {
    return this.def.sector === null && this.def.zone === null && this.def.door === null;
  }

  /** Site du camp vide : ni cercle ni etiquette, jusqu'a ce qu'il se remplisse. */
  get asleep(): boolean {
    return this.inCamp && !this.barricaded && this.circleOn === 0;
  }

  /** Etages encore a fouiller : floors moins les retours encore a venir (> now). */
  floorsLeft(refillAt: number[], now: number): number {
    let pending = 0;
    for (const t of refillAt) if (t > now) pending++;
    return Math.max(0, this.def.floors - pending);
  }

  /**
   * Jauge de 2,5 s quand le joueur est immobile dans le cercle ; renvoie un resultat a la fin.
   * `refillAt` est save.city.lootAt[id] : les retours passes y sont retires, un retour
   * now + LOOT_REFILL y est ajoute pour chaque etage fouille. `searched` (facultatif) : le total
   * d'etages deja fouilles ici (save.city.loot[id]) pour la toute premiere fouille.
   */
  update(dt: number, settled: boolean, inside: boolean, refillAt: number[], now: number, searched?: number): LootResult | null {
    prune(refillAt, now);
    let left = this.floorsLeft(refillAt, now);
    let out: LootResult | null = null;
    if (!inside || this.barricaded || left <= 0) this.gauge = 0;
    else if (settled) this.gauge = Math.min(1, this.gauge + dt / LOOT_TIME);
    if (this.gauge >= 1) {
      this.gauge = 0;
      refillAt.push(now + LOOT_REFILL);
      left--;
      out = this.roll((searched ?? this.searches) === 0);
      this.searches++;
    }
    // Rideau : se leve avec la jauge, reste leve quand tout est vide, retombe sinon.
    const want = left <= 0 ? 1 : this.gauge;
    this.open += (want - this.open) * Math.min(1, dt * 8);
    if (Math.abs(want - this.open) < 0.002) this.open = want;
    this.drawShutter();
    this.setCircle(this.barricaded ? 0 : left > 0 ? 1 : this.inCamp ? 0 : 2);
    this.setPlanks(this.barricaded && this.def.door !== null);
    return out;
  }

  /** « 💊 Pharmacie · 2/3 étages », « 🔒 Barricadé », « … · vide · ⏳ 7 min ». */
  label(refillAt: number[], now: number): string {
    if (this.barricaded) return '🔒 Barricadé';
    const d = this.def;
    const left = this.floorsLeft(refillAt, now);
    if (left <= 0) {
      let next = Infinity;
      for (const t of refillAt) if (t > now && t < next) next = t;
      const min = Number.isFinite(next) ? Math.max(1, Math.ceil((next - now) / 60000)) : 1;
      return `${d.icon} ${d.name} · vide · ⏳ ${min} min`;
    }
    if (d.floors <= 1) return `${d.icon} ${d.name}`;
    return `${d.icon} ${d.name} · ${left}/${d.floors} étages`;
  }

  /** Un etage : 3 a 5 tirages ponderes ; la tente de ravitaillement donne toujours 5 🥫 la premiere fois. */
  roll(first = false): LootResult {
    const res: LootResult = { items: [], coins: 0, gems: 0, ambush: 0 };
    const r = this.rng;
    if (first && this.def.id === 'supply') {
      for (let i = 0; i < 5; i++) res.items.push('cans');
      return res;
    }
    const n = 3 + Math.min(2, Math.floor(r() * 3));
    for (let i = 0; i < n; i++) {
      const p = pick(this.def.table, r);
      if (p === undefined) continue;
      if (p === 'coins') res.coins++;
      else if (p === 'gem') res.gems++;
      else res.items.push(p);
    }
    // Embuscade (10 %) : seulement dans les rues et les zones, jamais dans le camp.
    if ((this.def.sector !== null || this.def.zone !== null) && r() < 0.1) res.ambush = r() < 0.5 ? 1 : 2;
    return res;
  }

  // ---------------------------------------------------------------- visuel

  private hide(m: THREE.InstancedMesh, i: number): void {
    m.setMatrixAt(i, _m4.compose(ZERO, _q.identity(), _s.set(0, 0, 0)));
    m.instanceMatrix.needsUpdate = true;
  }

  /** Une instance de la geometrie du rideau devant la baie : decalage vers la rue, echelles, teinte, haut. */
  private door(i: number, out: number, sy: number, sz: number, tone: number, top: number): void {
    const d = this.def.door!;
    _q.setFromAxisAngle(UP, d.ry);
    _p.set(d.x + Math.sin(d.ry) * out, top, d.z + Math.cos(d.ry) * out);
    _s.set(i === this.iShutter + 2 ? d.w + 0.1 : d.w, sy, sz);
    this.sh.shutters.setMatrixAt(i, _m4.compose(_p, _q, _s));
    this.sh.shutters.setColorAt(i, _c.setHex(tone));
    this.sh.shutters.instanceMatrix.needsUpdate = true;
    if (this.sh.shutters.instanceColor) this.sh.shutters.instanceColor.needsUpdate = true;
  }

  private drawShutter(): void {
    if (this.iShutter < 0 || this.open === this.drawnOpen) return;
    this.drawnOpen = this.open;
    // Le rideau remonte dans son coffre : il raccourcit par le bas (jusqu'a 12 % de la baie).
    this.door(this.iShutter + 1, 0.07, 1 - 0.88 * this.open, 1, 0xffffff, TOP);
  }

  private setCircle(state: number): void {
    if (state === this.circleOn) return;
    const s = this.sh;
    s.circlesOn += (state > 0 ? 1 : 0) - (this.circleOn > 0 ? 1 : 0);
    this.circleOn = state;
    s.circles.setMatrixAt(this.iCircle, _m4.compose(_p.set(this.x, 0, this.z), _q.identity(), _s.setScalar(state > 0 ? 1 : 0)));
    s.circles.instanceMatrix.needsUpdate = true;
    if (state > 0) {
      s.circles.setColorAt(this.iCircle, _c.setHex(CIRCLE_TONE[state]!));
      if (s.circles.instanceColor) s.circles.instanceColor.needsUpdate = true;
    }
    s.circles.visible = s.circlesOn > 0;
  }

  private setPlanks(on: boolean): void {
    if (on === this.plankOn || this.iPlank < 0) return;
    this.plankOn = on;
    const s = this.sh;
    s.planksOn += on ? 1 : -1;
    const d = this.def.door!;
    _q.setFromAxisAngle(UP, d.ry);
    _p.set(d.x + Math.sin(d.ry) * 0.2, 0, d.z + Math.cos(d.ry) * 0.2);
    s.planks.setMatrixAt(this.iPlank, _m4.compose(_p, _q, on ? _s.set(d.w, 1, 1) : _s.set(0, 0, 0)));
    s.planks.instanceMatrix.needsUpdate = true;
    s.planks.visible = s.planksOn > 0;
  }
}

/** Retire en place les retours deja passes (<= now). */
export function prune(refillAt: number[], now: number): void {
  let j = 0;
  for (let i = 0; i < refillAt.length; i++) {
    const t = refillAt[i]!;
    if (t > now) refillAt[j++] = t;
  }
  refillAt.length = j;
}
