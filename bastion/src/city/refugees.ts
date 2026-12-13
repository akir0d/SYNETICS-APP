// Les gens du poste de controle (recrues, familles) et les residents du Refuge.
// Aucun Human vivant : une silhouette posee (bras le long du corps), fusionnee une fois en deux
// geometries partagees, dessinee par deux InstancedMesh : le corps (peau, cheveux, pantalon,
// chaussures) a couleurs de sommets, et le vetement blanc teinte par instanceColor. Deux appels
// de dessin pour tout le poste, deux pour les residents, sans ombre portee. Les bulles sont en HTML.
// Aussi : la charrette de la marchande en ville (triporteur sous bache).

import * as THREE from 'three';
import { mergeColored } from '../bake';
import type { HumanLook } from '../humans';
import { group, rng } from '../kit';
import { merged } from '../props';
import { lpBall, lpBox, lpCyl, lpOcta, lpRot } from './items';
import { CP } from './plan';
import type { P2 } from './types';

// ---------------------------------------------------------------- la silhouette posee

const SKIN = 0xe0a878;
const HAIR = 0x3a2a1e;
const PANTS = 0x46505e;
const SHOE = 0x3a3230;
const EYE = 0x2b1d14;

interface FigureGeo { body: THREE.BufferGeometry; cloth: THREE.BufferGeometry; material: THREE.Material }
let figure: FigureGeo | null = null;

/** Geometrie fusionnee d'un assemblage (un seul maillage a couleurs de sommets). */
function fuse(root: THREE.Object3D): { geo: THREE.BufferGeometry; material: THREE.Material } {
  const out = mergeColored(root, 0.02);
  const m = out.children[0] as THREE.Mesh;
  return { geo: m.geometry, material: m.material as THREE.Material };
}

/**
 * La silhouette (environ 230 triangles en tout) : grosse tete, membres ronds, pieds en y = 0,
 * de face vers +z, 1.85 m comme les personnages du jeu.
 */
function figureGeo(): FigureGeo {
  if (figure) return figure;
  const body = group(
    lpBall(0.28, SKIN, 7, 5, 0, 1.58, 0),
    lpBall(0.295, HAIR, 7, 3, 0, 1.6, -0.03, 1.25),
    lpBox(0.05, 0.07, 0.03, EYE, -0.1, 1.6, 0.262), lpBox(0.05, 0.07, 0.03, EYE, 0.1, 1.6, 0.262),
    lpRot(lpCyl(0.26, 0.24, 0.22, PANTS, 6, 0, 0.6, 0), 0, 0, 0, 1, 1, 0.75),
    lpCyl(0.11, 0.1, 0.56, PANTS, 5, -0.13, 0.36, 0, true), lpCyl(0.11, 0.1, 0.56, PANTS, 5, 0.13, 0.36, 0, true),
    lpBox(0.19, 0.12, 0.3, SHOE, -0.13, 0.06, 0.04), lpBox(0.19, 0.12, 0.3, SHOE, 0.13, 0.06, 0.04),
    lpOcta(0.085, SKIN, -0.46, 0.69, 0.02), lpOcta(0.085, SKIN, 0.46, 0.69, 0.02),
  );
  const cloth = group(
    lpRot(lpCyl(0.3, 0.27, 0.66, 0xffffff, 8, 0, 1.0, 0), 0, 0, 0, 1, 1, 0.74),
    lpRot(lpCyl(0.1, 0.085, 0.5, 0xf2f2f2, 5, -0.42, 0.98, 0, true), 0, 0, -0.12),
    lpRot(lpCyl(0.1, 0.085, 0.5, 0xf2f2f2, 5, 0.42, 0.98, 0, true), 0, 0, 0.12),
  );
  const b = fuse(body);
  const c = fuse(cloth);
  figure = { body: b.geo, cloth: c.geo, material: b.material };
  return figure;
}

/** Les deux InstancedMesh d'un groupe de silhouettes (sans ombre portee). */
export function figureMeshes(scene: THREE.Object3D, n: number): [THREE.InstancedMesh, THREE.InstancedMesh] {
  const f = figureGeo();
  const make = (geo: THREE.BufferGeometry): THREE.InstancedMesh => {
    const m = new THREE.InstancedMesh(geo, f.material, n);
    m.castShadow = false;
    m.receiveShadow = true;
    m.visible = false;
    for (let i = 0; i < n; i++) {
      m.setMatrixAt(i, HIDDEN);
      m.setColorAt(i, WHITE);
    }
    scene.add(m);
    return m;
  };
  return [make(f.body), make(f.cloth)];
}

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const WHITE = new THREE.Color(0xffffff);
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpC = new THREE.Color();

/** Ecrit la pose d'une silhouette dans les deux maillages. */
export function pose(meshes: [THREE.InstancedMesh, THREE.InstancedMesh], i: number, x: number, y: number, z: number, ry: number, rz: number, s: number): void {
  tmpE.set(0, ry, rz);
  tmpQ.setFromEuler(tmpE);
  tmpP.set(x, y, z);
  tmpS.set(s, s, s);
  tmpM.compose(tmpP, tmpQ, tmpS);
  meshes[0].setMatrixAt(i, tmpM);
  meshes[1].setMatrixAt(i, tmpM);
}

/** Teinte du corps : a peine plus clair ou plus sombre selon la personne (peau, cheveux restent lisibles). */
function bodyTint(look: HumanLook, out: THREE.Color): THREE.Color {
  const h = ((look.hair * 2654435761) >>> 0) % 1000;
  const k = 0.88 + (h / 1000) * 0.16;
  return out.setRGB(k, k, k);
}

function lookHash(look: HumanLook): number {
  return ((look.shirt ^ (look.pants * 31) ^ (look.hair * 17)) >>> 0) % 997;
}

const angDiff = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// ---------------------------------------------------------------- le poste de controle

/** Places des membres d'une famille autour de son point d'attente (arc au sud, cote rue). */
const FAMILY_AT: [number, number][] = [[-1.0, 1.0], [-0.35, 1.35], [0.35, 1.35], [1.0, 1.0]];
/** Les silhouettes attendent au sud de leur place (CP.checkpoint.standOffset), tournees vers le nord (la porte). */
const WAIT = CP.checkpoint.standOffset;
const NORTH = Math.PI;

interface Fig { x: number; z: number; s: number; heading: number; phase: number; on: boolean }

/**
 * Les gens qui attendent au poste de controle (recrues et familles), avec une bulle. Aucun Human vivant :
 * des silhouettes posees (Human en pose fusionne une fois par mergeColored), en DEUX InstancedMesh
 * partages (corps aux couleurs de sommet ; vetement blanc teinte par instanceColor), 8 instances au
 * plus, castShadow false : 2 appels de dessin pour tout le poste. Le Human de l'equipe n'apparait
 * qu'une fois la recrue payee (helpers).
 */
export class Checkpoint {
  private readonly meshes: [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly figs: Fig[] = [];
  private readonly slots: number;
  private readonly bubbles = new Map<number | 'family', HTMLElement>();
  private readonly family: P2;
  private familyN = 0;
  private clock = 0;

  constructor(scene: THREE.Scene, private readonly labels: HTMLElement, private readonly spots: P2[], family: P2) {
    this.slots = Math.min(spots.length, 8 - FAMILY_AT.length);
    this.family = { x: family.x, z: family.z };
    const n = this.slots + FAMILY_AT.length;
    this.meshes = figureMeshes(scene, n);
    for (let i = 0; i < n; i++) this.figs.push({ x: 0, z: 0, s: 1, heading: NORTH, phase: i * 1.7, on: false });
  }

  /** Montre la personne d'une place (looks[0]) ou la famille (3 ou 4 personnes), avec sa bulle (aucune si html est vide). */
  show(slot: number | 'family', looks: HumanLook[], html: string): void {
    if (slot === 'family') {
      const n = Math.min(FAMILY_AT.length, looks.length);
      this.familyN = n;
      for (let j = 0; j < FAMILY_AT.length; j++) {
        const f = this.figs[this.slots + j]!;
        f.on = j < n;
        if (!f.on) continue;
        const [dx, dz] = FAMILY_AT[j]!;
        this.place(this.slots + j, this.family.x + dx, this.family.z + dz, looks[j]!);
      }
    } else {
      if (slot < 0 || slot >= this.slots || !looks.length) return;
      const s = this.spots[slot]!;
      this.figs[slot]!.on = true;
      this.place(slot, s.x + WAIT.x, s.z + WAIT.z, looks[0]!);
    }
    let el = this.bubbles.get(slot);
    if (!html) {
      if (el) el.style.display = 'none';
      this.refresh();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'bubble';
      this.labels.appendChild(el);
      this.bubbles.set(slot, el);
    }
    el.innerHTML = html;
    el.style.display = '';
    this.refresh();
  }

  hide(slot: number | 'family'): void {
    if (slot === 'family') {
      for (let j = 0; j < FAMILY_AT.length; j++) this.figs[this.slots + j]!.on = false;
      this.familyN = 0;
    } else if (slot >= 0 && slot < this.slots) {
      this.figs[slot]!.on = false;
    }
    const el = this.bubbles.get(slot);
    if (el) el.style.display = 'none';
    this.refresh();
  }

  private place(i: number, x: number, z: number, look: HumanLook): void {
    const f = this.figs[i]!;
    f.x = x;
    f.z = z;
    f.s = look.scale ?? 1;
    f.heading = NORTH;
    f.phase = lookHash(look) * 0.01;
    this.meshes[0].setColorAt(i, bodyTint(look, tmpC));
    this.meshes[1].setColorAt(i, tmpC.setHex(look.shirt));
    for (const m of this.meshes) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  /** Recalcule les matrices, la visibilite et la sphere englobante (apres show/hide). */
  private refresh(): void {
    let any = false;
    this.figs.forEach((f, i) => {
      if (f.on) {
        any = true;
        pose(this.meshes, i, f.x, 0, f.z, f.heading, 0, f.s);
      } else {
        // Cache sur place : la sphere englobante reste celle du poste.
        tmpM.makeScale(0, 0, 0).setPosition(f.x, 0, f.z);
        this.meshes[0].setMatrixAt(i, tmpM);
        this.meshes[1].setMatrixAt(i, tmpM);
      }
    });
    for (const m of this.meshes) {
      m.visible = any;
      m.instanceMatrix.needsUpdate = true;
      if (any) m.computeBoundingSphere();
    }
  }

  /** Balancement au repos ; on se tourne vers le joueur a moins de 4 m. Bulles au-dessus des tetes. */
  update(dt: number, place: (el: HTMLElement, x: number, y: number, z: number) => void, player: P2): void {
    if (!this.meshes[0].visible) return;
    this.clock += dt;
    const turn = 1 - Math.exp(-6 * dt);
    this.figs.forEach((f, i) => {
      if (!f.on) return;
      const dx = player.x - f.x;
      const dz = player.z - f.z;
      const want = dx * dx + dz * dz < 16 ? Math.atan2(dx, dz) : NORTH;
      f.heading += angDiff(want, f.heading) * turn;
      const sway = Math.sin(this.clock * 1.4 + f.phase) * 0.035;
      pose(this.meshes, i, f.x, 0, f.z, f.heading, sway, f.s);
    });
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    for (const [slot, el] of this.bubbles) {
      if (el.style.display === 'none') continue;
      if (slot === 'family') {
        if (this.familyN) place(el, this.family.x, 2.35, this.family.z + 1.2);
      } else {
        const f = this.figs[slot]!;
        if (f.on) place(el, f.x, 2.25 * f.s + 0.1, f.z);
      }
    }
  }
}

// ---------------------------------------------------------------- les residents

const CIVIL_SHIRTS = [0x8a5a4a, 0x5a7a8f, 0x7a8a5a, 0xa58a5a, 0x6a5a7a, 0x9a6a3a, 0x4f6f6a, 0xb08a7a];
const RESIDENTS_SHOWN = 6;

interface Walker { x: number; z: number; to: number; wait: number; heading: number; phase: number; s: number }

/** Les residents du Refuge (familles accueillies) : 6 au plus a l'ecran, 2 appels de dessin, sans ombre. */
export class ResidentCrowd {
  private readonly meshes: [THREE.InstancedMesh, THREE.InstancedMesh];
  private readonly people: Walker[] = [];
  private shown = 0;
  private placed = false;
  private boundsClock = 0;

  constructor(scene: THREE.Scene) {
    this.meshes = figureMeshes(scene, RESIDENTS_SHOWN);
    const r = rng(4242);
    for (let i = 0; i < RESIDENTS_SHOWN; i++) {
      const kid = i % 3 === 2;
      this.people.push({ x: 0, z: 0, to: i, wait: r() * 3, heading: r() * 6.28, phase: r() * 6, s: kid ? 0.66 + r() * 0.06 : 0.95 + r() * 0.08 });
      this.meshes[0].setColorAt(i, tmpC.setRGB(0.9 + r() * 0.12, 0.9 + r() * 0.12, 0.9 + r() * 0.12));
      this.meshes[1].setColorAt(i, tmpC.setHex(CIVIL_SHIRTS[i % CIVIL_SHIRTS.length]!));
    }
  }

  /** Nombre de residents (la sauvegarde en garde jusqu'a 16) : min(6, n) silhouettes visibles. */
  setCount(n: number): void {
    this.shown = Math.max(0, Math.min(RESIDENTS_SHOWN, Math.floor(n)));
    for (const m of this.meshes) {
      m.count = this.shown;
      m.visible = this.shown > 0;
    }
    this.boundsClock = 0;
  }

  /** Flanerie lente entre les points libres du camp ; la nuit, chacun reste ou il est. */
  update(dt: number, walk: P2[], night: boolean): void {
    if (!this.shown || !walk.length) return;
    if (!this.placed) {
      this.placed = true;
      this.people.forEach((p, i) => {
        const w = walk[i % walk.length]!;
        p.x = w.x + ((i * 37) % 7) * 0.12 - 0.36;
        p.z = w.z + ((i * 53) % 5) * 0.12 - 0.24;
        p.to = i % walk.length;
      });
    }
    for (let i = 0; i < this.shown; i++) {
      const p = this.people[i]!;
      p.phase += dt;
      let moving = false;
      if (!night) {
        if (p.to >= walk.length) p.to = i % walk.length;
        const t = walk[p.to]!;
        const dx = t.x - p.x;
        const dz = t.z - p.z;
        const d = Math.hypot(dx, dz);
        if (p.wait > 0) {
          p.wait -= dt;
        } else if (d < 0.3) {
          p.wait = 2 + ((i * 7 + Math.floor(p.phase)) % 5);
          p.to = this.next(walk, p.to, i);
        } else {
          const step = Math.min(d, 0.9 * dt);
          p.x += (dx / d) * step;
          p.z += (dz / d) * step;
          p.heading += angDiff(Math.atan2(dx, dz), p.heading) * (1 - Math.exp(-8 * dt));
          moving = true;
        }
      }
      const bob = moving ? Math.abs(Math.sin(p.phase * 7)) * 0.05 : 0;
      const sway = moving ? Math.sin(p.phase * 7) * 0.05 : Math.sin(p.phase * 1.3) * 0.03;
      pose(this.meshes, i, p.x, bob, p.z, p.heading, sway, p.s);
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    this.boundsClock -= dt;
    if (this.boundsClock <= 0) {
      this.boundsClock = 0.5;
      for (const m of this.meshes) {
        m.computeBoundingSphere();
        if (m.boundingSphere) m.boundingSphere.radius += 1;
      }
    }
  }

  /** Prochain point : l'un des trois plus proches (pas de longue traversee du camp). */
  private next(walk: P2[], from: number, i: number): number {
    const a = walk[from]!;
    let b1 = -1, b2 = -1, b3 = -1;
    let d1 = Infinity, d2 = Infinity, d3 = Infinity;
    for (let k = 0; k < walk.length; k++) {
      if (k === from) continue;
      const d = Math.hypot(walk[k]!.x - a.x, walk[k]!.z - a.z);
      if (d < d1) { b3 = b2; d3 = d2; b2 = b1; d2 = d1; b1 = k; d1 = d; } else if (d < d2) { b3 = b2; d3 = d2; b2 = k; d2 = d; } else if (d < d3) { b3 = k; d3 = d; }
    }
    const pick = [b1, b2, b3].filter((k) => k >= 0);
    return pick.length ? pick[(i + Math.floor(this.people[i]!.phase)) % pick.length]! : from;
  }
}

// ---------------------------------------------------------------- apparences des familles

const ADULT_SHIRTS = [0x8a5a4a, 0x5a7a8f, 0x7a8a5a, 0xa58a5a, 0x6a5a7a, 0x4f6f6a, 0x9a4a4a, 0x5a6a8a];
const KID_SHIRTS = [0xe0b040, 0x4f9ad0, 0xd06a5a, 0x6ab06a, 0xc07ab0];
const PANTS_POOL = [0x3a3f48, 0x4a4a3a, 0x2f3a4f, 0x5a4a3a];
const HAIR_POOL = [0x1a1210, 0x3a2a1e, 0x6a4a2a, 0xa07a4a, 0x2a1a10];

/** Une famille de 3 ou 4 : un ou deux adultes, des enfants (plus petits). Reproductible par graine. */
export function familyLooks(seed: number): HumanLook[] {
  const r = rng(1000 + Math.floor(seed) * 7919);
  const pick = <T>(a: T[]): T => a[Math.floor(r() * a.length) % a.length]!;
  const n = r() < 0.5 ? 3 : 4;
  const adults = n === 4 || r() < 0.6 ? 2 : 1;
  const out: HumanLook[] = [];
  for (let i = 0; i < n; i++) {
    const kid = i >= adults;
    out.push({
      shirt: pick(kid ? KID_SHIRTS : ADULT_SHIRTS),
      pants: pick(PANTS_POOL),
      hair: pick(HAIR_POOL),
      scale: kid ? 0.62 + r() * 0.1 : 0.95 + r() * 0.08,
      top: kid ? 1 : undefined,
    });
  }
  return out;
}

// ---------------------------------------------------------------- la charrette de la marchande

/** Triporteur de livraison sous bache (avant vers +x, comme la charrette de la vallee). */
function tricycle(): THREE.Object3D {
  const frame = 0x4f5a62;
  const tarp = 0x4f6a5a;
  const tyre = 0x2a2a2a;
  const g = group(
    // Caisse de chargement a l'arriere, sur deux roues.
    lpBox(1.3, 0.5, 1.05, 0x7a6a52, -0.45, 0.72, 0),
    lpBox(1.36, 0.06, 1.1, 0x5f5240, -0.45, 0.46, 0),
    // Bache tendue sur le chargement, faitiere et deux sangles.
    lpBox(1.34, 0.34, 1.08, tarp, -0.45, 1.13, 0),
    lpRot(lpCyl(0.42, 0.42, 1.34, tarp, 3, -0.45, 1.26, 0), -Math.PI / 2, 0, Math.PI / 2),
    lpBox(0.05, 0.62, 1.12, 0x2f2a24, -0.8, 1.0, 0), lpBox(0.05, 0.62, 1.12, 0x2f2a24, -0.1, 1.0, 0),
    // Cadre, selle, fourche et guidon.
    lpRot(lpBox(0.9, 0.06, 0.06, frame, 0.5, 0.62, 0), 0, 0, 0.25),
    lpRot(lpBox(0.06, 0.55, 0.06, frame, 0.55, 0.82, 0), 0, 0, -0.15),
    lpBox(0.26, 0.06, 0.16, 0x2f2a24, 0.5, 1.1, 0),
    lpRot(lpBox(0.06, 0.75, 0.06, frame, 0.98, 0.72, 0), 0, 0, 0.2),
    lpBox(0.06, 0.06, 0.6, frame, 0.9, 1.12, 0),
    // Un bidon et une caisse attaches a l'arriere.
    lpBox(0.2, 0.3, 0.14, 0x3f80c4, -1.2, 0.62, 0.3), lpBox(0.3, 0.26, 0.3, 0x8a6a42, -1.25, 0.6, -0.25),
  );
  // Roues : deux sous la caisse, une a l'avant (axe Z).
  for (const [x, z] of [[-0.45, 0.6], [-0.45, -0.6], [1.05, 0]] as const) {
    g.add(lpRot(lpCyl(0.3, 0.3, 0.08, tyre, 8, x, 0.3, z), Math.PI / 2));
  }
  return g;
}

/** Charrette de la marchande en ville : triporteur sous bache (ou caddies enchaines), ≤ 300 triangles, sans logo. */
export function cityCaravanCart(): THREE.Object3D {
  return merged('caravan-cart-city', tricycle, 0.03);
}
