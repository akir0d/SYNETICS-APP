// Les points d'echange : machines (scierie, cuisine), etal avec ses clients, argent.

import * as THREE from 'three';
import { Human } from './humans';
import { ITEMS, coinMesh, itemMesh, type ItemType } from './items';
import { C, box, damp, group, plank, rbox, shadow } from './kit';
import { merged } from './props';
import { CITY_BIN_TYPES, CITY_TEXT } from './content/city';
import { CP } from './city/plan';
import { L, ROAD_Z } from './layout';
import { LEVEL } from './level';
import { pileSlot, zoneRing } from './resources';

interface Piece { type: ItemType; obj: THREE.Object3D }

const CITY = LEVEL === 'ville';

/** Le rond d'une zone d'echange ; ville : plus petit et plus transparent (la vallee garde le sien). */
function cityRing(scene: THREE.Scene, x: number, z: number, r: number, color?: number): THREE.Mesh {
  const ring = zoneRing(scene, x, z, CITY ? r * 0.75 : r, color);
  if (CITY) (ring.material as THREE.MeshBasicMaterial).opacity = 0.5;
  return ring;
}

// ---------------------------------------------------------------- modeles (fusionnes une fois)

/** Palette de chantier : trois longerons et sept lattes, posee au sol, le dessus a y = 0.05 (sous les objets). */
function palletModel(): THREE.Object3D {
  const g = new THREE.Group();
  for (const z of [-0.46, 0, 0.46]) g.add(plank(1.6, 0.1, 0.16, C.wood, 0, -0.05, z));
  for (let i = 0; i < 7; i++) {
    const tone = i % 3 === 0 ? 0xd6a46a : i % 3 === 1 ? C.woodLight : 0xe8bd85;
    g.add(plank(0.2, 0.05, 1.1, tone, -0.69 + i * 0.23, 0.025, 0));
  }
  // Planches du dessous (on les voit a peine, mais la palette ne flotte pas).
  for (const x of [-0.69, 0, 0.69]) g.add(plank(0.2, 0.04, 1.1, C.woodDark, x, -0.12, 0));
  return g;
}

/** Bac de l'etal : caisse ouverte (fond, quatre bords, coins renforces). */
function binCrate(w: number): THREE.Object3D {
  return group(
    plank(w, 0.06, 0.82, C.woodDark, 0, 0.03, 0),
    plank(w, 0.2, 0.06, C.wood, 0, 0.12, 0.38), plank(w, 0.2, 0.06, C.wood, 0, 0.12, -0.38),
    plank(0.06, 0.2, 0.82, 0xb07a44, -w / 2, 0.12, 0), plank(0.06, 0.2, 0.82, 0xb07a44, w / 2, 0.12, 0),
    // Lisere clair sur le bord avant : il accroche la lumiere.
    box(w + 0.02, 0.035, 0.08, C.woodLight, 0, 0.225, 0.38),
    plank(0.08, 0.24, 0.08, C.woodDark, -w / 2, 0.12, 0.38), plank(0.08, 0.24, 0.08, C.woodDark, w / 2, 0.12, 0.38),
    plank(0.08, 0.24, 0.08, C.woodDark, -w / 2, 0.12, -0.38), plank(0.08, 0.24, 0.08, C.woodDark, w / 2, 0.12, -0.38),
  );
}

/** Plateau de la caisse : planche, tapis vert et rebord bas, le dessus du tapis a y = 0.08. */
function cashTray(): THREE.Object3D {
  return group(
    plank(1.1, 0.07, 1.1, C.woodDark, 0, 0.035, 0),
    box(0.98, 0.012, 0.98, 0x3f7a4a, 0, 0.074, 0),
    plank(1.22, 0.11, 0.06, C.wood, 0, 0.055, 0.58), plank(1.22, 0.11, 0.06, C.wood, 0, 0.055, -0.58),
    plank(0.06, 0.11, 1.1, C.wood, 0.58, 0.055, 0), plank(0.06, 0.11, 1.1, C.wood, -0.58, 0.055, 0),
    box(0.14, 0.03, 0.14, 0xe8b84a, 0.5, 0.115, 0.5),
  );
}

/** Coffre de reserve (sans le couvercle) : planches, cerclages et coins de metal, fond sombre. */
function chestBody(): THREE.Object3D {
  const g = group(
    rbox(1.7, 0.85, 1.05, C.wood, 0.05, 0, 0.45, 0),
    plank(1.74, 0.09, 1.09, 0x55595c, 0, 0.25, 0), plank(1.74, 0.09, 1.09, 0x55595c, 0, 0.7, 0),
    box(1.55, 0.05, 0.9, 0x3a2a1a, 0, 0.86, 0),
    plank(1.74, 0.08, 1.09, C.woodDark, 0, 0.05, 0),
  );
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(plank(0.1, 0.87, 0.1, 0x4a4d50, sx * 0.83, 0.455, sz * 0.5));
  // Poignees de corde sur les cotes.
  for (const sx of [-1, 1]) g.add(box(0.05, 0.06, 0.3, C.rope, sx * 0.88, 0.55, 0));
  return g;
}

/** Couvercle du coffre, dans le repere de sa charniere. */
function chestLid(): THREE.Object3D {
  return group(
    rbox(1.7, 0.16, 1.05, C.woodDark, 0.05, 0, 0, 0),
    plank(0.1, 0.18, 1.08, 0x55595c, -0.55, 0, 0), plank(0.1, 0.18, 1.08, 0x55595c, 0.55, 0, 0),
    box(0.2, 0.06, 0.16, 0xd9b44a, 0, -0.02, 0.53),
  );
}

/** Une pile d'objets posee au sol, sur une palette. */
export class Pile {
  readonly root = new THREE.Group();
  readonly pieces: Piece[] = [];
  readonly ring: THREE.Mesh;
  /** Taille des objets poses (plus gros sur l'etal, pour qu'on les voie de loin). */
  itemScale = 1.2;

  constructor(scene: THREE.Scene, readonly x: number, readonly z: number, readonly cap: number, private readonly perRow = 3, pallet = true) {
    if (pallet) this.root.add(merged('pallet', palletModel));
    this.root.position.set(x, pallet ? 0.14 : 0, z);
    scene.add(this.root);
    this.ring = cityRing(scene, x, z, 1.25);
  }

  get count(): number {
    return this.pieces.length;
  }

  get full(): boolean {
    return this.pieces.length >= this.cap;
  }

  countOf(t: ItemType): number {
    return this.pieces.filter((p) => p.type === t).length;
  }

  slotWorld(i = this.pieces.length): THREE.Vector3 {
    return this.root.localToWorld(pileSlot(i, this.perRow, 0.5, 0.42, 0.26).add(new THREE.Vector3(0, 0.05, 0)));
  }

  add(t: ItemType): void {
    const obj = itemMesh(t);
    obj.position.copy(pileSlot(this.pieces.length, this.perRow, 0.5, 0.42, 0.26)).add(new THREE.Vector3(0, 0.05, 0));
    obj.scale.setScalar(0.01);
    this.root.add(obj);
    this.pieces.push({ type: t, obj });
  }

  take(accept: (t: ItemType) => boolean = () => true): { type: ItemType; pos: THREE.Vector3 } | null {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i]!;
      if (!accept(p.type)) continue;
      const pos = new THREE.Vector3();
      p.obj.getWorldPosition(pos);
      this.root.remove(p.obj);
      this.pieces.splice(i, 1);
      this.pieces.forEach((q, k) => q.obj.position.copy(pileSlot(k, this.perRow, 0.5, 0.42, 0.26)).add(new THREE.Vector3(0, 0.05, 0)));
      return { type: p.type, pos };
    }
    return null;
  }

  update(dt: number, time: number): void {
    for (const p of this.pieces) p.obj.scale.setScalar(damp(p.obj.scale.x, this.itemScale, 14, dt));
    const s = 1 + Math.sin(time * 3 + this.x) * 0.03;
    this.ring.scale.set(s, s, s);
  }
}

/** Machine de transformation : une pile d'entree, une pile de sortie. */
export class Converter {
  readonly input: Pile;
  readonly output: Pile;
  built = false;
  progress = 0;
  busy = false;
  /** Multiplicateur de cadence (niveau du batiment, boosts). */
  speed = 1;
  /** Chance d'un produit en plus a chaque fournee (niveau du batiment). */
  extra = 0;

  /** Ville : deuxieme pile d'entree (l'eau de la cantine), une unite par fournee ; null dans la vallee. */
  readonly input2: Pile | null;
  /** Ce qu'accepte la deuxieme pile. */
  readonly accepts2: ItemType[];

  constructor(
    scene: THREE.Scene,
    inAt: { x: number; z: number },
    outAt: { x: number; z: number },
    readonly accepts: ItemType[],
    readonly perOutput: number,
    readonly product: ItemType,
    readonly period: number,
    second?: { at: { x: number; z: number }; accepts: ItemType[] },
  ) {
    this.input = new Pile(scene, inAt.x, inAt.z, 18);
    this.output = new Pile(scene, outAt.x, outAt.z, 18);
    this.input2 = second ? new Pile(scene, second.at.x, second.at.z, 18) : null;
    this.accepts2 = second ? second.accepts : [];
    this.setVisible(false);
  }

  setVisible(on: boolean): void {
    for (const p of [this.input, this.output]) {
      p.root.visible = on;
      p.ring.visible = on;
    }
    if (this.input2) {
      this.input2.root.visible = on;
      this.input2.ring.visible = on;
    }
  }

  canAccept(t: ItemType): boolean {
    return this.built && this.accepts.includes(t) && !this.input.full;
  }

  /** La pile qui recoit cet objet (entree, deuxieme entree), ou null. */
  pileFor(t: ItemType): Pile | null {
    if (this.accepts.includes(t)) return this.input;
    if (this.input2 && this.accepts2.includes(t)) return this.input2;
    return null;
  }

  update(dt: number, time: number): boolean {
    this.input.update(dt, time);
    this.output.update(dt, time);
    if (this.input2) this.input2.update(dt, time);
    this.busy = this.built && this.input.count >= this.perOutput && !this.output.full && (!this.input2 || this.input2.count >= 1);
    if (!this.busy) return false;
    this.progress += (dt * this.speed) / this.period;
    if (this.progress < 1) return false;
    this.progress = 0;
    for (let i = 0; i < this.perOutput; i++) this.input.take();
    if (this.input2) this.input2.take();
    this.output.add(this.product);
    if (this.extra > 0 && !this.output.full && Math.random() < this.extra) this.output.add(this.product);
    return true;
  }
}

// ---------------------------------------------------------------- etal et clients

/** L'ordre des bacs sur le comptoir, de gauche a droite. */
export const BIN_TYPES: ItemType[] = CITY ? CITY_BIN_TYPES : ['carrot', 'tomato', 'wheat', 'soup', 'bread', 'fish', 'log', 'plank', 'stone', 'scrap', 'metal', 'fuel'];
/** Contenance d'un bac : on peut deposer enormement avant qu'il deborde. */
export const BIN_CAP = 99;
/** Objets visibles dans un bac (le reste est compte, pas dessine). */
const SHOWN = 8;

interface Bin { type: ItemType; count: number; x: number; items: THREE.Object3D[]; label: HTMLElement; pop: number; root: THREE.Group }

/**
 * Le comptoir de vente : un bac par produit, avec son etiquette « quoi / combien ».
 * Les clients piochent dans le bac de ce qu'ils veulent.
 */
export class Bins {
  readonly root = new THREE.Group();
  readonly bins: Bin[] = [];

  constructor(scene: THREE.Scene, labels: HTMLElement) {
    const W = L.stall.w - 0.3;
    const step = W / BIN_TYPES.length;
    this.root.position.set(L.stall.x, 1.05, L.stall.z - 0.02);
    BIN_TYPES.forEach((type, i) => {
      const x = -W / 2 + (i + 0.5) * step;
      const w = step - 0.08;
      const root = new THREE.Group();
      root.position.x = x;
      // Une caisse ouverte : fond et quatre bords bas (un maillage partage par tous les bacs).
      root.add(merged(`bin${w.toFixed(4)}`, () => binCrate(w)));
      const items: THREE.Object3D[] = [];
      for (let k = 0; k < SHOWN; k++) {
        const o = itemMesh(type);
        const layer = Math.floor(k / 4);
        const j = k % 4;
        o.position.set(((j % 2) - 0.5) * w * 0.42, 0.08 + layer * 0.17, (Math.floor(j / 2) - 0.5) * 0.36);
        o.rotation.y = Math.PI / 2 + ((k * 1.7) % 1) - 0.5;
        o.scale.setScalar(0.95);
        o.visible = false;
        root.add(o);
        items.push(o);
      }
      shadow(root);
      this.root.add(root);
      const label = document.createElement('div');
      label.className = 'bin-label empty';
      labels.appendChild(label);
      this.bins.push({ type, count: 0, x, items, label, pop: 0, root });
      this.refresh(this.bins[i]!);
    });
    scene.add(this.root);
  }

  private bin(t: ItemType): Bin {
    return this.bins.find((b) => b.type === t)!;
  }

  get total(): number {
    return this.bins.reduce((a, b) => a + b.count, 0);
  }

  countOf(t: ItemType): number {
    return this.bin(t).count;
  }

  /** Ou viser pour deposer (ou prendre) dans le bac d'un produit. */
  binWorld(t: ItemType): THREE.Vector3 {
    const b = this.bin(t);
    return new THREE.Vector3(L.stall.x + b.x, 1.35, L.stall.z - 0.02);
  }

  add(t: ItemType): void {
    const b = this.bin(t);
    b.count = Math.min(BIN_CAP, b.count + 1);
    b.pop = 1;
    this.refresh(b);
  }

  take(t: ItemType): THREE.Vector3 | null {
    const b = this.bin(t);
    if (b.count <= 0) return null;
    b.count--;
    this.refresh(b);
    return this.binWorld(t);
  }

  private refresh(b: Bin): void {
    const shown = Math.min(SHOWN, b.count);
    b.items.forEach((o, i) => { o.visible = i < shown; });
    b.label.innerHTML = `<span>${ITEMS[b.type].icon}</span><b>${b.count}</b>`;
    b.label.classList.toggle('empty', b.count === 0);
  }

  update(dt: number): void {
    for (const b of this.bins) {
      if (b.pop <= 0) continue;
      b.pop = Math.max(0, b.pop - dt * 5);
      b.root.scale.setScalar(1 + Math.sin(b.pop * Math.PI) * 0.12);
    }
  }
}

const LOOKS = [
  { shirt: 0xd9734a, pants: 0x3a4a5a, hair: 0x2a1a10 },
  { shirt: 0x6a9ad9, pants: 0x4a3a2a, hair: 0xd9b46a, hat: 0xc9a46a },
  { shirt: 0x8a6ab0, pants: 0x2a2a3a, hair: 0x7a3a1a },
  { shirt: 0x5fb98a, pants: 0x5a4a3a, hair: 0x1a1a1a },
  { shirt: 0xe0c04a, pants: 0x3a3a4a, hair: 0x8a5a2a, hat: 0x5a7a4a },
  { shirt: 0xd95a7a, pants: 0x2a3a4a, hair: 0x3a2a1a },
];

export interface Customer {
  human: Human;
  /** File d'attente : 0 a gauche, 1 a droite. */
  lane: number;
  want: ItemType;
  need: number;
  got: number;
  state: 'arrive' | 'queue' | 'leave';
  path: THREE.Vector3[];
  label: HTMLElement;
  buyClock: number;
  happy: number;
  /** Temps passe en tete de file sans rien recevoir. */
  wait: number;
  sad: boolean;
  /** Client VIP : grosse commande, paie le triple. */
  vip: boolean;
}

/** Le client VIP : chapeau dore, veste de luxe (une seule apparence, geometries partagees). */
const VIP_LOOK = { shirt: 0x6a3ab9, pants: 0x2a2a3a, hair: 0x2a1a10, hat: 0xe8c03a };
const VIP_CHANCE = 0.08;

/**
 * Ce qui encombre la route : le bus et l'epave de voiture. Les clients les contournent au
 * lieu de passer au travers (demi-longueur hw le long de la route, demi-largeur hd).
 */
const ROAD_BLOCKS = CITY ? CP.roadBlocks.map((b) => ({ ...b })) : [
  { x: L.bus.x, z: L.bus.z, hw: 4.0, hd: 1.6 },
  { x: L.scrap[0]!.x, z: L.scrap[0]!.z, hw: 2.2, hd: 1.3 },
];

/** Points de passage pour aller de x1 a x2 le long de la route a la hauteur z, sans rien traverser. */
function roadDetour(x1: number, x2: number, z: number): THREE.Vector3[] {
  const dir = Math.sign(x2 - x1) || 1;
  const lo = Math.min(x1, x2);
  const hi = Math.max(x1, x2);
  const out: THREE.Vector3[] = [];
  const hits = ROAD_BLOCKS.filter((b) => Math.abs(z - b.z) < b.hd + 0.6 && b.x + b.hw > lo && b.x - b.hw < hi)
    .sort((a, b) => (a.x - b.x) * dir);
  for (const b of hits) {
    // On passe du cote ou l'on se trouve deja (au sud si l'on est au sud du milieu).
    const zz = z >= b.z ? b.z + b.hd + 0.9 : b.z - b.hd - 0.9;
    const a = b.x - dir * (b.hw + 0.8);
    const c = b.x + dir * (b.hw + 0.8);
    out.push(new THREE.Vector3(a, 0, zz), new THREE.Vector3(c, 0, zz), new THREE.Vector3(c + dir * 1.2, 0, z));
  }
  return out;
}

export class Market {
  readonly bins: Bins;
  readonly customers: Customer[] = [];
  cash = 0;
  private readonly cashRoot = new THREE.Group();
  /** Les pieces du plateau : un seul maillage instancie (un appel de dessin pour 60 pieces). */
  private readonly cashCoins: THREE.InstancedMesh;
  private cashShown = 0;
  readonly cashRing: THREE.Mesh;
  readonly dropRing: THREE.Mesh;
  private spawnClock = 2;
  private lookIdx = 0;
  private clock = 0;

  constructor(private readonly scene: THREE.Scene, private readonly labels: HTMLElement) {
    this.bins = new Bins(scene, labels);
    this.dropRing = cityRing(scene, L.shelf.x, L.shelf.z, 1.25);
    this.cashRoot.position.set(L.cash.x, 0, L.cash.z);
    this.cashRoot.add(merged('cash-tray', cashTray));
    const coin = coinMesh();
    this.cashCoins = new THREE.InstancedMesh(coin.geometry, coin.material, 60);
    this.cashCoins.count = 0;
    this.cashCoins.castShadow = true;
    this.cashCoins.receiveShadow = true;
    this.cashRoot.add(this.cashCoins);
    scene.add(this.cashRoot);
    this.cashRing = cityRing(scene, L.cash.x, L.cash.z, 1.1, 0xffd84a);
  }

  addCash(n: number): void {
    this.cash += n;
    this.refreshCash();
  }

  takeCash(): number {
    const n = this.cash;
    this.cash = 0;
    this.refreshCash();
    return n;
  }

  private refreshCash(): void {
    const want = Math.min(60, Math.ceil(this.cash / 2));
    if (want > this.cashShown) {
      const o = new THREE.Object3D();
      for (let i = this.cashShown; i < want; i++) {
        const col = i % 6;
        // Piles un peu de travers : leger decalage et rotation reproductibles par etage.
        const wob = Math.sin(i * 12.9898) * 0.5;
        o.position.set((col % 3 - 1) * 0.36 + wob * 0.03, 0.11 + Math.floor(i / 6) * 0.065, (Math.floor(col / 3) - 0.5) * 0.36 + wob * 0.02);
        o.rotation.set(wob * 0.06, (i * 0.618) % 1, 0);
        o.updateMatrix();
        this.cashCoins.setMatrixAt(i, o.matrix);
      }
      this.cashCoins.instanceMatrix.needsUpdate = true;
    }
    this.cashShown = want;
    this.cashCoins.count = want;
    this.cashCoins.computeBoundingSphere();
  }

  cashWorld(): THREE.Vector3 {
    return new THREE.Vector3(L.cash.x, 0.3 + Math.min(10, this.cashShown / 6) * 0.065, L.cash.z);
  }

  private waitingIn(lane: number): Customer[] {
    return this.customers.filter((c) => c.lane === lane && c.state !== 'leave');
  }

  /** La route de l'est est-elle degagee ? Sinon, les clients n'arrivent que de l'ouest. */
  eastOpen = false;
  /** Ville : les residents attirent des clients (1 = sans effet, la vallee). */
  spawnMul = 1;

  private spawn(products: ItemType[]): void {
    // Le client rejoint la file la plus courte.
    const lens = L.lanes.map((_, i) => this.waitingIn(i).length);
    const lane = lens[0]! <= lens[1]! ? 0 : 1;
    if (lens[lane]! >= L.lanes[lane]!.length) return;
    const side = this.eastOpen && Math.random() < 0.5 ? 1 : -1;
    // De temps en temps, un client VIP : il en veut beaucoup, et paie le triple.
    const vip = products.length > 2 && Math.random() < VIP_CHANCE;
    const look = vip ? VIP_LOOK : LOOKS[this.lookIdx++ % LOOKS.length]!;
    const h = new Human(look);
    h.root.position.set(side * 36, 0, ROAD_Z + 0.8);
    this.scene.add(h.root);
    // Souvent, le client veut ce qu'il voit dans les bacs ; sinon les produits recents,
    // qui rapportent plus, sont un peu plus demandes.
    const onShelf = products.filter((t) => this.bins.countOf(t) > 0);
    let want = products[0]!;
    if (onShelf.length && Math.random() < 0.9) {
      want = onShelf[Math.floor(Math.random() * onShelf.length)]!;
    } else {
      // Les materiaux de construction se demandent peu : on les vend surtout s'ils sont en bac.
      const weights = products.map((t, i) => (['log', 'scrap', 'stone', 'metal', 'fuel'].includes(t) ? 0.25 : 1 + i * 0.3));
      let roll = Math.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < products.length; i++) {
        roll -= weights[i]!;
        if (roll <= 0) { want = products[i]!; break; }
      }
    }
    const base = want === 'soup' ? 1 + Math.floor(Math.random() * 3) : 2 + Math.floor(Math.random() * 5);
    const need = vip ? Math.min(14, base * 2 + 2) : base;
    const label = document.createElement('div');
    label.className = vip ? 'bubble vip' : 'bubble';
    this.labels.appendChild(label);
    const front = L.lanes[lane]![0]!;
    this.customers.push({
      human: h, lane, want, need, got: 0, state: 'arrive', label, buyClock: 0, happy: 0, wait: 0, sad: false, vip,
      path: [...roadDetour(side * 36, front.x, ROAD_Z + 0.8), new THREE.Vector3(front.x, 0, ROAD_Z + 0.8)],
    });
  }

  /** Renvoie les ventes conclues pendant cette image (pour les effets). */
  update(dt: number, open: boolean, products: ItemType[], onBuy: (from: THREE.Vector3, to: THREE.Vector3, t: ItemType) => void): { pay: number; at: THREE.Vector3; vip: boolean }[] {
    const sales: { pay: number; at: THREE.Vector3; vip: boolean }[] = [];
    this.clock += dt;
    this.bins.update(dt);
    const s = 1 + Math.sin(this.clock * 3) * 0.03;
    this.dropRing.scale.set(s, s, s);
    const waiting = this.customers.filter((c) => c.state !== 'leave').length;
    const room = L.lanes.reduce((a, l) => a + l.length, 0);
    this.spawnClock -= dt;
    if (open && waiting < room && this.spawnClock <= 0 && products.length) {
      // Deux files : les clients arrivent deux fois plus souvent.
      this.spawnClock = (2 + Math.random() * 2.5) / this.spawnMul;
      this.spawn(products);
    }

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i]!;
      const h = c.human;
      if (!open && c.state !== 'leave') this.leave(c);

      if (c.state === 'arrive' || c.state === 'queue') {
        const lane = L.lanes[c.lane]!;
        const slot = this.waitingIn(c.lane).indexOf(c);
        const q = lane[Math.min(slot, lane.length - 1)]!;
        const target = c.path.length ? c.path[0]! : new THREE.Vector3(q.x, 0, q.z);
        const arrived = h.walkTo(target, 3.2, dt);
        if (arrived && c.path.length) c.path.shift();
        else if (arrived) {
          c.state = 'queue';
          h.face(Math.PI, dt);
          if (slot === 0) {
            c.buyClock -= dt;
            if (c.buyClock <= 0 && c.got < c.need) {
              const from = this.bins.take(c.want);
              if (from) {
                c.buyClock = 0.2;
                c.got++;
                c.wait = 0;
                onBuy(from, h.root.position.clone().setY(1.3), c.want);
              }
            }
            c.wait += dt;
            if (c.got >= c.need) {
              const pay = c.need * ITEMS[c.want].price * (c.vip ? 3 : 1);
              sales.push({ pay, at: h.root.position.clone().setY(1.6), vip: c.vip });
              c.happy = 1;
              this.leave(c);
            } else if (c.wait > (this.bins.countOf(c.want) === 0 ? (c.got === 0 ? 8 : CITY ? 3 : 25) : 25)) {
              // Ville : le bac est vide et il a deja pris quelque chose, il paie presque tout de suite.
              // Lasse d'attendre : il paie ce qu'il a deja pris et s'en va.
              if (c.got > 0) sales.push({ pay: c.got * ITEMS[c.want].price * (c.vip ? 3 : 1), at: h.root.position.clone().setY(1.6), vip: c.vip });
              c.sad = true;
              c.happy = 1;
              this.leave(c);
            }
          }
        }
      } else {
        const target = c.path[0];
        if (!target || h.walkTo(target, 3.6, dt)) {
          if (c.path.length) c.path.shift();
          if (!c.path.length) {
            this.scene.remove(h.root);
            c.label.remove();
            this.customers.splice(i, 1);
            continue;
          }
        }
      }
      h.animate(dt, false);
      c.happy = Math.max(0, c.happy - dt * 0.6);
    }
    return sales;
  }

  private leave(c: Customer): void {
    if (c.state === 'leave') return;
    c.state = 'leave';
    // Chaque file repart de son cote, sans traverser l'autre.
    const side = c.lane === 0 || !this.eastOpen ? -1 : 1;
    const x = L.lanes[c.lane]![0]!.x + (c.lane === 0 ? -0.9 : 0.9);
    c.path = [new THREE.Vector3(x, 0, ROAD_Z - 0.6), ...roadDetour(x, side * 40, ROAD_Z - 0.6), new THREE.Vector3(side * 40, 0, ROAD_Z - 0.6)];
  }
}

// ---------------------------------------------------------------- reserve

/**
 * La reserve : un grand coffre ou les survivants deposent tout ce qu'ils recoltent.
 * Le joueur s'y sert ; l'etiquette dit ce qu'il y a dedans.
 */
export class Reserve {
  readonly counts = new Map<ItemType, number>();
  readonly root = new THREE.Group();
  private readonly chest = new THREE.Group();
  readonly label: HTMLElement;
  readonly ring: THREE.Mesh;
  /** Ou se tenir pour se servir (devant le coffre). */
  readonly zone: { x: number; z: number };
  private pop = 0;
  cap = 240;

  /** `chest` : un autre modele de caisse (la ville : caisse militaire du depot). */
  constructor(scene: THREE.Scene, labels: HTMLElement, chest?: () => THREE.Object3D) {
    const { x, z } = L.chest;
    if (chest) this.chest.add(chest());
    else {
      const lid = merged('chest-lid', chestLid);
      const lidG = new THREE.Group();
      lidG.add(lid);
      lidG.position.set(0, 0.92, -0.5);
      lid.position.z = 0.5;
      lidG.rotation.x = -1.1;
      // Le coffre a part : il sautille quand on y depose, pas le decor de la reserve autour.
      this.chest.add(merged('chest-body', chestBody), lidG);
    }
    this.root.add(this.chest);
    shadow(this.root);
    this.root.position.set(x, 0, z);
    scene.add(this.root);
    this.zone = { x, z: z + 1.45 };
    this.ring = cityRing(scene, this.zone.x, this.zone.z, 0.95, 0x9fd36a);
    this.label = document.createElement('div');
    this.label.className = 'chest-label';
    labels.appendChild(this.label);
    this.refresh();
  }

  get total(): number {
    let n = 0;
    for (const v of this.counts.values()) n += v;
    return n;
  }

  get full(): boolean {
    return this.total >= this.cap;
  }

  add(t: ItemType): void {
    this.counts.set(t, (this.counts.get(t) ?? 0) + 1);
    this.pop = 1;
    this.refresh();
  }

  /** Prend un objet (le type le plus abondant d'abord). */
  take(accept: (t: ItemType) => boolean = () => true): ItemType | null {
    let best: ItemType | null = null;
    let bn = 0;
    for (const [t, n] of this.counts) if (n > bn && accept(t)) { bn = n; best = t; }
    if (!best) return null;
    this.counts.set(best, bn - 1);
    this.refresh();
    return best;
  }

  topWorld(): THREE.Vector3 {
    return new THREE.Vector3(L.chest.x, 1.0, L.chest.z);
  }

  private refresh(): void {
    const parts = [...this.counts].filter(([, n]) => n > 0).map(([t, n]) => `<span>${ITEMS[t].icon}<b>${n}</b></span>`);
    this.label.innerHTML = `<i>${CITY ? CITY_TEXT.depot : 'Réserve'}</i>${parts.length ? parts.join('') : '<em>vide</em>'}`;
  }

  update(dt: number, time: number): void {
    if (this.pop > 0) {
      this.pop = Math.max(0, this.pop - dt * 5);
      this.chest.scale.setScalar(1 + Math.sin(this.pop * Math.PI) * 0.06);
    }
    const s = 1 + Math.sin(time * 3) * 0.03;
    this.ring.scale.set(s, s, s);
  }
}

// ---------------------------------------------------------------- pieces au sol (butin de nuit)

interface Drop { mesh: THREE.Mesh; value: number; vel: THREE.Vector3; t: number }

export class CoinDrops {
  private readonly drops: Drop[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  spawn(at: THREE.Vector3, count: number, value: number): void {
    for (let i = 0; i < count; i++) {
      const m = coinMesh();
      m.position.copy(at).setY(1);
      const a = Math.random() * Math.PI * 2;
      this.scene.add(m);
      this.drops.push({ mesh: m, value, vel: new THREE.Vector3(Math.cos(a) * 2.5, 5 + Math.random() * 2, Math.sin(a) * 2.5), t: 0 });
    }
  }

  /** Les pieces bondissent puis filent vers le joueur quand il passe pres. */
  update(dt: number, player: THREE.Vector3, collect: (v: number) => void): void {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]!;
      d.t += dt;
      const p = d.mesh.position;
      const dist = Math.hypot(p.x - player.x, p.z - player.z);
      if (d.t > 0.6 && dist < 3.2) {
        const k = 1 - Math.exp(-10 * dt);
        p.lerp(player.clone().setY(1.2), k);
        if (dist < 0.5) {
          this.scene.remove(d.mesh);
          this.drops.splice(i, 1);
          collect(d.value);
          continue;
        }
      } else {
        d.vel.y -= 16 * dt;
        p.addScaledVector(d.vel, dt);
        if (p.y < 0.15) {
          p.y = 0.15;
          d.vel.y *= -0.4;
          d.vel.x *= 0.6;
          d.vel.z *= 0.6;
        }
      }
      d.mesh.rotation.y += dt * 4;
      d.mesh.rotation.x = Math.PI / 2;
      if (d.t > 60) {
        this.scene.remove(d.mesh);
        this.drops.splice(i, 1);
      }
    }
  }
}
