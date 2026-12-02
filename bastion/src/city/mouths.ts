// Ville (chapitre 2) : les bouches de la horde (rampe de l'echangeur, plaques d'egout, urgences,
// metro, escalier du quai, autoroute de l'ouest), le front du soir et les condamnations.
// Ce module possede toutes les plaques d'egout de la ville (les trois plaques fixes de 0.22 sont
// retirees du decor) : un seul maillage instancie pour toutes les plaques, un seul maillage fusionne
// pour les regards et les condamnations (reconstruit quand on condamne). Aucune ombre, rien de
// solide, tout sous 0,6 m ; au plus 2 appels de dessin. Aucune allocation par image.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { mat } from '../kit';
import type { MouthDef, MouthGroup, SealDef } from './types';

/** Part de la horde qui passe par le front du soir. */
const FRONT_SHARE = 0.7;
/** Poids du tirage du front : la rampe est favorisee. */
const FRONT_WEIGHT: Record<MouthGroup, number> = { ramp: 2, sewers: 1, er: 1, metro: 1, quay: 1, west: 1 };
const FRONT_TEXT: Record<MouthGroup, string> = {
  ramp: '🌆 Ce soir, ils descendent de l’échangeur !',
  sewers: '🌆 Ce soir, ils remontent des égouts !',
  er: '🌆 Ce soir, ils sortent des urgences !',
  metro: '🌆 Ce soir, ils montent du métro !',
  quay: '🌆 Ce soir, ils remontent du canal !',
  west: '🌆 Ce soir, ils arrivent par l’autoroute de l’ouest !',
};
const GROUPS: MouthGroup[] = ['ramp', 'sewers', 'er', 'metro', 'quay', 'west'];

/** Plaque : rayon, temps de saut, de glissade, duree ouverte, retour. */
const LID_R = 0.42;
const T_POP = 0.35;
const T_OPEN = 6;
const T_BACK = 0.7;
const SLIDE = 0.85;

/** Resultat de pick() : objet reutilise (valable jusqu'a l'appel suivant). */
export interface MouthPick { x: number; z: number; bypass: boolean; mouth: MouthDef }

interface Lid { def: MouthDef; index: number; t: number; dir: number; moving: boolean }

const BOXES = new Map<string, THREE.BufferGeometry>();
function block(w: number, h: number, d: number, color: number, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const key = `b${w},${h},${d}`;
  let g = BOXES.get(key);
  if (!g) BOXES.set(key, (g = new THREE.BoxGeometry(w, h, d)));
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  m.rotation.y = ry;
  return m;
}
function disc(r: number, h: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  const key = `c${r},${h}`;
  let g = BOXES.get(key);
  if (!g) BOXES.set(key, (g = new THREE.CylinderGeometry(r, r, h, 14)));
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  return m;
}

/** Bruit reproductible dans [0, 1). */
function hash(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Geometrie fusionnee d'une plaque d'egout (fonte, nervures en croix), centree au sol. */
function lidGeometry(): { geo: THREE.BufferGeometry; material: THREE.Material } {
  const g = new THREE.Group();
  g.add(disc(LID_R, 0.04, 0x3c3d3f, 0, 0.02, 0));
  g.add(block(LID_R * 1.7, 0.012, 0.06, 0x2c2d2f, 0, 0.045, 0), block(0.06, 0.012, LID_R * 1.7, 0x2c2d2f, 0, 0.045, 0));
  g.add(block(LID_R * 1.2, 0.012, 0.05, 0x2c2d2f, 0, 0.045, 0, Math.PI / 4), block(LID_R * 1.2, 0.012, 0.05, 0x2c2d2f, 0, 0.045, 0, -Math.PI / 4));
  const m = mergeColored(g, 0.02);
  const mesh = m.children[0] as THREE.Mesh;
  return { geo: mesh.geometry, material: mesh.material as THREE.Material };
}

const CONCRETE = 0xb9b1a3;
const CONCRETE_DARK = 0x8f877a;
const BRICK = 0xa45f45;
const BRICK_DARK = 0x86492f;
const PLANK = 0x9a7b55;
const PLANK_DARK = 0x7a5e3e;
const IRON = 0x4c5357;

export class Mouths {
  private readonly defs: MouthDef[];
  private readonly sealDefs: SealDef[];
  private readonly sealedGroups: MouthGroup[];
  private readonly scene: THREE.Scene;
  private readonly lids: Lid[] = [];
  private readonly lidMesh: THREE.InstancedMesh | null = null;
  private base: THREE.Object3D | null = null;
  private readonly labelEls = new Map<string, { el: HTMLElement; n: number }>();
  private readonly result: MouthPick;
  private lastHospital = false;
  // Objets de travail des plaques (pas d'allocation par image).
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3(1, 1, 1);

  /** `sealed` est le tableau de la sauvegarde (save.city.sealed) : seal() l'allonge en place. */
  constructor(scene: THREE.Scene, labels: HTMLElement, defs: MouthDef[], seals: SealDef[], sealed: MouthGroup[]) {
    this.scene = scene;
    this.defs = defs;
    this.sealDefs = seals;
    this.sealedGroups = sealed;
    this.result = { x: defs[0]?.x ?? 0, z: defs[0]?.z ?? 0, bypass: false, mouth: defs[0]! };
    // Les plaques : un seul maillage instancie, sans ombre.
    const withLid = defs.filter((d) => d.lid);
    if (withLid.length) {
      const { geo, material } = lidGeometry();
      const im = new THREE.InstancedMesh(geo, material, withLid.length);
      im.castShadow = false;
      im.receiveShadow = true;
      im.name = 'mouth-lids';
      withLid.forEach((d, i) => {
        const lid: Lid = { def: d, index: i, t: T_POP + T_OPEN + T_BACK, dir: hash(d.x, d.z) * Math.PI * 2, moving: false };
        this.lids.push(lid);
        this.placeLid(im, lid);
      });
      im.instanceMatrix.needsUpdate = true;
      // Les plaques bougent : sphere englobante posee a la main sur toutes leurs places.
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const d of withLid) {
        x0 = Math.min(x0, d.x); x1 = Math.max(x1, d.x);
        z0 = Math.min(z0, d.z); z1 = Math.max(z1, d.z);
      }
      const cx = (x0 + x1) / 2;
      const cz = (z0 + z1) / 2;
      im.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, 0.3, cz), Math.hypot(x1 - cx, z1 - cz) + SLIDE + 1);
      scene.add(im);
      this.lidMesh = im;
    }
    this.rebuild();
    // Une etiquette « 🧟×n » par bouche (cachee tant qu'elle n'est pas active).
    for (const d of defs) {
      const el = document.createElement('div');
      el.className = 'wall-label broken mouth-label off';
      labels.appendChild(el);
      this.labelEls.set(d.id, { el, n: -1 });
    }
  }

  // ------------------------------------------------------------------ tirage

  private isOpen(d: MouthDef, night: number, hospital: boolean): boolean {
    if (this.sealed(d.group)) return false;
    if (d.needs === 'westRoad' && !hospital) return false;
    return night >= d.night;
  }

  private groupOpen(g: MouthGroup, night: number, hospital: boolean): boolean {
    for (const d of this.defs) if (d.group === g && this.isOpen(d, night, hospital)) return true;
    return false;
  }

  /** Les bouches ouvertes ce soir (nuit, entree de l'hopital degagee), moins les groupes condamnes. */
  open(night: number, hospital: boolean): MouthDef[] {
    this.lastHospital = hospital;
    return this.defs.filter((d) => this.isOpen(d, night, hospital));
  }

  /**
   * Le front du soir parmi les groupes ouverts. Le soir ou un groupe ouvre pour la premiere fois, il
   * est le front (on decouvre la nouvelle bouche) ; sinon tirage pondere, la rampe favorisee.
   * `hospital` : entree de l'hopital degagee (par defaut, la derniere valeur vue par open/pick).
   */
  front(night: number, r: () => number, hospital = this.lastHospital): MouthGroup {
    for (const g of GROUPS) {
      if (!this.groupOpen(g, night, hospital)) continue;
      let first = true;
      for (const d of this.defs) if (d.group === g && (d.needs !== null || d.night !== night)) first = false;
      if (first && g !== 'ramp') return g;
    }
    let total = 0;
    for (const g of GROUPS) if (this.groupOpen(g, night, hospital)) total += FRONT_WEIGHT[g];
    if (total <= 0) return 'ramp';
    let roll = r() * total;
    for (const g of GROUPS) {
      if (!this.groupOpen(g, night, hospital)) continue;
      roll -= FRONT_WEIGHT[g];
      if (roll < 0) return g;
    }
    for (let i = GROUPS.length - 1; i >= 0; i--) if (this.groupOpen(GROUPS[i]!, night, hospital)) return GROUPS[i]!;
    return 'ramp';
  }

  frontText(g: MouthGroup): string {
    return FRONT_TEXT[g];
  }

  /** La i-eme bouche ouverte du groupe g (ou celle de n'importe quel groupe si g est null). */
  private nth(g: MouthGroup | null, exclude: MouthGroup | null, i: number, night: number, hospital: boolean): MouthDef | null {
    for (const d of this.defs) {
      if (g !== null && d.group !== g) continue;
      if (exclude !== null && d.group === exclude) continue;
      if (!this.isOpen(d, night, hospital)) continue;
      if (i-- === 0) return d;
    }
    return null;
  }

  /**
   * Ou sort le prochain zombie : 70 % par le front, le reste par un autre groupe ouvert (groupe tire
   * au hasard, puis une de ses bouches). Point tire dans le rayon de la bouche. Objet reutilise.
   */
  pick(front: MouthGroup, night: number, hospital: boolean, r: () => number): MouthPick {
    this.lastHospital = hospital;
    let group: MouthGroup | null = null;
    let others = 0;
    for (const g of GROUPS) if (g !== front && this.groupOpen(g, night, hospital)) others++;
    const frontOk = this.groupOpen(front, night, hospital);
    if (frontOk && (others === 0 || r() < FRONT_SHARE)) group = front;
    else if (others > 0) {
      let k = Math.floor(r() * others);
      for (const g of GROUPS) {
        if (g === front || !this.groupOpen(g, night, hospital)) continue;
        if (k-- === 0) { group = g; break; }
      }
    }
    let mouth: MouthDef | null = null;
    if (group !== null) {
      let n = 0;
      for (const d of this.defs) if (d.group === group && this.isOpen(d, night, hospital)) n++;
      mouth = this.nth(group, null, Math.min(n - 1, Math.floor(r() * n)), night, hospital);
    }
    // Repli : n'importe quelle bouche ouverte, sinon la rampe (jamais condamnee).
    mouth ??= this.nth(null, null, 0, night, hospital) ?? this.defs.find((d) => d.group === 'ramp') ?? this.defs[0]!;
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * mouth.r;
    const out = this.result;
    out.x = mouth.x + Math.cos(a) * rad;
    out.z = mouth.z + Math.sin(a) * rad;
    out.bypass = mouth.bypass;
    out.mouth = mouth;
    return out;
  }

  /** Effectif de la horde : -10 % par groupe condamne, jamais sous 60 %. */
  countFactor(): number {
    return Math.max(0.6, 1 - 0.1 * this.sealedGroups.length);
  }

  // ------------------------------------------------------------------ condamnations

  /** Condamne un groupe (seulement ceux qui ont une condamnation : jamais la rampe ni l'ouest). */
  seal(g: MouthGroup): void {
    if (this.sealed(g) || !this.sealDefs.some((s) => s.group === g)) return;
    this.sealedGroups.push(g);
    this.rebuild();
  }

  sealed(g: MouthGroup): boolean {
    return this.sealedGroups.includes(g);
  }

  sealedList(): MouthGroup[] {
    return this.sealedGroups;
  }

  /** Regards (trous sous les plaques) et visuels des condamnations : un seul maillage fusionne. */
  private rebuild(): void {
    if (this.base) {
      this.scene.remove(this.base);
      this.base.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) m.geometry.dispose();
      });
    }
    const root = new THREE.Group();
    for (const d of this.defs) {
      if (!d.lid) continue;
      // Cadre au ras du sol et le trou noir qu'on voit quand la plaque a glisse.
      root.add(disc(LID_R + 0.09, 0.014, 0x5a5c5e, d.x, 0.007, d.z), disc(LID_R - 0.02, 0.016, 0x0d0e0f, d.x, 0.01, d.z));
      if (d.group === 'sewers' && this.sealed('sewers')) {
        // Plaques lestees : deux blocs de beton et une chaine posee en travers.
        root.add(block(0.5, 0.26, 0.36, CONCRETE, d.x - 0.18, 0.2, d.z - 0.05, 0.3), block(0.46, 0.24, 0.34, CONCRETE_DARK, d.x + 0.22, 0.19, d.z + 0.12, -0.2));
        root.add(block(1.2, 0.035, 0.05, IRON, d.x, 0.09, d.z + 0.3, 0.1));
      }
    }
    for (const d of this.defs) {
      if (d.group === 'metro' && this.sealed('metro')) {
        // Muret de parpaings a l'entree de l'escalier (cote sud) et un rang sur la trappe.
        const zw = -36.75;
        root.add(block(2.5, 0.5, 0.3, BRICK, d.x, 0.25, zw), block(2.56, 0.06, 0.34, CONCRETE, d.x, 0.53, zw));
        for (let i = 0; i < 4; i++) root.add(block(0.04, 0.5, 0.31, BRICK_DARK, d.x - 0.9 + i * 0.6 + (i % 2) * 0.15, 0.25, zw));
        root.add(block(0.8, 0.2, 0.4, BRICK, d.x - 0.1, 0.16, d.z + 0.05, 0.15));
      }
      if (d.group === 'quay' && this.sealed('quay')) {
        // Planches clouees sur deux piquets en haut de l'escalier, et sur la plaque.
        const zq = d.z + 0.55;
        for (const sx of [-0.85, 0.85]) root.add(block(0.1, 0.58, 0.1, PLANK_DARK, d.x + sx, 0.29, zq));
        for (let i = 0; i < 3; i++) root.add(block(1.9, 0.12, 0.05, i % 2 ? PLANK_DARK : PLANK, d.x, 0.14 + i * 0.17, zq - 0.07, (hash(i, 5) - 0.5) * 0.06));
        root.add(block(1.0, 0.05, 0.22, PLANK, d.x, 0.11, d.z - 0.05, 0.4), block(1.0, 0.05, 0.22, PLANK_DARK, d.x, 0.15, d.z + 0.1, -0.5));
      }
      if (d.group === 'er' && this.sealed('er')) {
        // Portes des urgences : glissieres basses et planches entre la porte et la bouche.
        const zb = d.z - 1.0;
        for (const sx of [-1.15, 1.15]) {
          root.add(block(2.2, 0.2, 0.6, CONCRETE_DARK, d.x + sx, 0.1, zb), block(2.1, 0.36, 0.32, CONCRETE, d.x + sx, 0.38, zb));
        }
        for (let i = 0; i < 2; i++) root.add(block(4.6, 0.1, 0.05, i ? PLANK_DARK : PLANK, d.x, 0.3 + i * 0.2, zb + 0.32, (i - 0.5) * 0.05));
      }
    }
    const merged = mergeColored(root, 0.03);
    merged.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false;
        m.receiveShadow = true;
      }
    });
    merged.name = 'mouth-base';
    this.scene.add(merged);
    this.base = merged;
  }

  // ------------------------------------------------------------------ plaques

  /** La plaque de cette bouche saute, glisse de cote et reste ouverte quelques secondes. */
  lidJump(id: string): void {
    for (const lid of this.lids) {
      if (lid.def.id !== id) continue;
      if (this.sealed(lid.def.group)) return;
      // Deja ouverte : elle le reste (les suivants passent par le trou).
      if (lid.t >= T_POP && lid.t < T_POP + T_OPEN) lid.t = T_POP;
      else {
        lid.t = 0;
        lid.dir = (lid.dir + 1.3 + hash(lid.dir, lid.index) * 2) % (Math.PI * 2);
      }
      lid.moving = true;
      return;
    }
  }

  /** Pose la matrice d'une plaque selon son temps depuis le saut. */
  private placeLid(im: THREE.InstancedMesh, lid: Lid): void {
    const t = lid.t;
    let off = 0;
    let y = 0.012;
    let tilt = 0;
    if (t < T_POP) {
      const k = t / T_POP;
      off = SLIDE * k;
      y += Math.sin(k * Math.PI) * 0.45;
      tilt = Math.sin(k * Math.PI) * 0.9;
    } else if (t < T_POP + T_OPEN) {
      off = SLIDE;
      y = 0.016;
    } else if (t < T_POP + T_OPEN + T_BACK) {
      const k = (t - T_POP - T_OPEN) / T_BACK;
      off = SLIDE * (1 - k * k * (3 - 2 * k));
      y = 0.016;
    }
    const c = Math.cos(lid.dir);
    const s = Math.sin(lid.dir);
    this.p.set(lid.def.x + c * off, y, lid.def.z + s * off);
    this.e.set(s * tilt, lid.index * 0.7, -c * tilt);
    this.q.setFromEuler(this.e);
    this.m4.compose(this.p, this.q, this.s);
    im.setMatrixAt(lid.index, this.m4);
  }

  update(dt: number): void {
    const im = this.lidMesh;
    if (!im) return;
    let dirty = false;
    for (const lid of this.lids) {
      if (!lid.moving) continue;
      lid.t += dt;
      if (lid.t >= T_POP + T_OPEN + T_BACK) {
        lid.t = T_POP + T_OPEN + T_BACK;
        lid.moving = false;
      }
      this.placeLid(im, lid);
      dirty = true;
    }
    if (dirty) im.instanceMatrix.needsUpdate = true;
  }

  // ------------------------------------------------------------------ etiquettes

  /**
   * « 🧟×n » au-dessus de chaque bouche active (`active` : id de bouche -> zombies encore en route).
   * `place` est le placeur d'etiquettes de main.ts (il gere lui-meme la classe 'off' hors ecran).
   */
  placeLabels(place: (el: HTMLElement, x: number, y: number, z: number) => void, active: Map<string, number>): void {
    for (const d of this.defs) {
      const lb = this.labelEls.get(d.id);
      if (!lb) continue;
      const n = active.get(d.id) ?? 0;
      if (n <= 0) {
        if (lb.n !== 0) {
          lb.el.classList.add('off');
          lb.n = 0;
        }
        continue;
      }
      if (lb.n !== n) {
        lb.el.textContent = `🧟×${n}`;
        lb.n = n;
      }
      place(lb.el, d.x, 1.4, d.z);
    }
  }
}
