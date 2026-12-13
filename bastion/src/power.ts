// Le groupe electrogene de la ville (chapitre 2) : reservoir de bidons, consommation la nuit,
// flaques de lumiere au sol, tetes de projecteurs et halos des mats.
// Aucune vraie lumiere : emissif, halos additifs et un seul maillage additif pour les flaques.

import * as THREE from 'three';
import { Pile } from './stations';
import { glow, uniqueMat } from './kit';
import type { LightPool, P2 } from './city/types';

/** Capacite de la pile du reservoir (bidons poses, pas encore verses). */
const TANK_CAP = 12;
/** Ralentissement des zombies dans une flaque allumee. */
const POOL_SLOW = 0.75;
/** Degats subis (miradors, soldats) dans une flaque allumee. */
const POOL_DMG = 1.5;
/** Clignotement quand le groupe tousse (s). */
const COUGH_FLICKER = 1.5;
/** Hauteur des flaques au-dessus du sol (au-dessus des marquages et des ronds). */
const POOL_Y = 0.045;
// Flaques ambrees et retenues : sur le gravier clair du Refuge, plus fortes, elles se cumulent
// au centre du camp en un voile blanc ou les ronds et les zombies ne se lisent plus.
const POOL_COLOR = 0xffc27a;
const POOL_GAIN = 0.26;
const LAMP_COLOR = 0xd9d6c8;
const LAMP_EMISSIVE = 0xffe2b0;
const HALO_COLOR = 0xffd9a0;
const HALO_SIZE = 3.4;
const HALO_OPACITY = 0.85;

/** Degrade radial (doux, nul au bord) des flaques : calcule une fois, sans canvas. */
let poolTex: THREE.DataTexture | null = null;
function poolTexture(): THREE.DataTexture {
  if (poolTex) return poolTex;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const dx = (i + 0.5) / n * 2 - 1;
      const dy = (j + 0.5) / n * 2 - 1;
      const f = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      // Plateau doux au centre, bord fondu.
      const s = Math.min(1, f * 1.6);
      const v = Math.round(255 * s * s * (3 - 2 * s));
      const k = (j * n + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = v;
      data[k + 3] = 255;
    }
  }
  poolTex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  poolTex.magFilter = THREE.LinearFilter;
  poolTex.minFilter = THREE.LinearFilter;
  poolTex.generateMipmaps = false;
  poolTex.needsUpdate = true;
  return poolTex;
}

/** Les flaques, triees par niveau de camp croissant, en quads indexes (4 sommets, 6 indices). */
function poolGeometry(pools: readonly LightPool[]): THREE.BufferGeometry {
  const pos = new Float32Array(pools.length * 12);
  const uv = new Float32Array(pools.length * 8);
  const nor = new Float32Array(pools.length * 12);
  const idx = new Uint16Array(pools.length * 6);
  pools.forEach((p, k) => {
    const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    corners.forEach(([sx, sz], c) => {
      const v = k * 4 + c;
      pos[v * 3] = p.x + sx * p.r;
      pos[v * 3 + 1] = POOL_Y;
      pos[v * 3 + 2] = p.z + sz * p.r;
      nor[v * 3 + 1] = 1;
      uv[v * 2] = (sx + 1) / 2;
      uv[v * 2 + 1] = (1 - sz) / 2;
    });
    // Face vers le haut (+y) : 0, 2, 1 puis 0, 3, 2 (x vers la droite, z vers le bas a l'ecran).
    const b = k * 4;
    idx.set([b, b + 2, b + 1, b, b + 3, b + 2], k * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Tetes de projecteurs (mats et lampadaires) : boitiers inclines vers le camp, un seul maillage. */
function lampGeometry(heads: readonly { x: number; y: number; z: number }[]): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ');
  const s = new THREE.Vector3(1, 1, 1);
  const p = new THREE.Vector3();
  for (const h of heads) {
    const g = new THREE.BoxGeometry(0.62, 0.38, 0.22).toNonIndexed();
    // Face vers le centre du camp, penchee vers le sol.
    const ry = Math.abs(h.x) + Math.abs(h.z) > 0.01 ? Math.atan2(-h.x, -h.z) : 0;
    e.set(0.55, ry, 0);
    q.setFromEuler(e);
    m.compose(p.set(h.x, h.y, h.z), q, s);
    g.applyMatrix4(m);
    parts.push(g);
  }
  const out = new THREE.BufferGeometry();
  if (!parts.length) return out;
  let n = 0;
  for (const g of parts) n += g.attributes.position!.count;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position!.array as Float32Array, o * 3);
    nor.set(g.attributes.normal!.array as Float32Array, o * 3);
    o += g.attributes.position!.count;
    g.dispose();
  }
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  return out;
}

export class Generator {
  /** Pile ou l'on pose les bidons (l'appelant ne depose que du carburant). */
  readonly tank: Pile;
  readonly at: P2;
  built = false;
  /** Aspect du groupe (1..5) : reservoir plus grand et consommation plus lente. */
  stage = 1;
  /** Electrification de la cloture (option de l'etabli) : consommation doublee. */
  elec = false;
  /** Carburant verse dans le groupe (en bidons, fractionnaire). */
  fuel = 0;
  /** Niveau du camp : les flaques des niveaux pas encore atteints restent cachees. */
  campLv = 1;

  private readonly pools: LightPool[];
  private readonly poolMesh: THREE.Mesh;
  private readonly poolMat: THREE.MeshBasicMaterial;
  private readonly lampMesh: THREE.Mesh;
  private readonly lampMat: THREE.MeshLambertMaterial;
  private readonly halos: THREE.Sprite[] = [];
  private readonly poolBase = new THREE.Color(POOL_COLOR);
  private readonly lampBase = new THREE.Color(LAMP_EMISSIVE);
  private night = false;
  private flicker = 0;
  private time = 0;
  private pullT = 0;
  private shownLv = -1;
  private litK = -1;

  constructor(scene: THREE.Scene, opt: { at: P2; tank: P2; pools: LightPool[]; masts: P2[]; lampHeads: { x: number; y: number; z: number }[] }) {
    this.at = { x: opt.at.x, z: opt.at.z };
    this.tank = new Pile(scene, opt.tank.x, opt.tank.z, TANK_CAP);
    this.tank.root.visible = false;
    this.tank.ring.visible = false;

    // Flaques : tri stable par niveau de camp, pour cacher la fin avec setDrawRange.
    this.pools = opt.pools.map((p, i) => ({ p, i }))
      .sort((a, b) => a.p.camp - b.p.camp || a.i - b.i)
      .map(({ p }) => ({ x: p.x, z: p.z, r: p.r, camp: p.camp }));
    this.poolMat = new THREE.MeshBasicMaterial({
      map: poolTexture(), color: 0x000000, blending: THREE.AdditiveBlending,
      transparent: true, opacity: 1, depthWrite: false, fog: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.poolMesh = new THREE.Mesh(poolGeometry(this.pools), this.poolMat);
    this.poolMesh.castShadow = false;
    this.poolMesh.receiveShadow = false;
    this.poolMesh.matrixAutoUpdate = false;
    this.poolMesh.updateMatrix();
    this.poolMesh.visible = false;
    this.poolMesh.renderOrder = 1;
    scene.add(this.poolMesh);

    this.lampMat = uniqueMat(LAMP_COLOR, 0x000000);
    this.lampMesh = new THREE.Mesh(lampGeometry(opt.lampHeads), this.lampMat);
    this.lampMesh.castShadow = false;
    this.lampMesh.receiveShadow = false;
    this.lampMesh.matrixAutoUpdate = false;
    this.lampMesh.updateMatrix();
    this.lampMesh.visible = opt.lampHeads.length > 0;
    scene.add(this.lampMesh);

    // Un halo par mat, a hauteur de la tete (5.5 m).
    for (const m of opt.masts) {
      const top = opt.lampHeads.find((h) => Math.abs(h.x - m.x) < 1.2 && Math.abs(h.z - m.z) < 1.2);
      const s = glow(HALO_COLOR, HALO_SIZE);
      s.position.set(top ? top.x : m.x, top ? top.y : 5.5, top ? top.z : m.z);
      s.visible = false;
      this.halos.push(s);
      scene.add(s);
    }
    this.applyLevel();
  }

  get cap(): number {
    return 12 + 2 * (Math.max(1, this.stage) - 1);
  }

  get on(): boolean {
    return this.built && this.fuel > 0;
  }

  /** Secondes pour bruler un bidon la nuit (plus lent a chaque aspect, deux fois plus vite electrifie). */
  private nightPeriod(): number {
    const p = 40 + 8 * (Math.max(1, this.stage) - 1);
    return this.elec ? p / 2 : p;
  }

  /** Verse un bidon de la pile dans le groupe si la place le permet. */
  private pull(): boolean {
    if (this.tank.count === 0 || this.fuel + 1 > this.cap + 1e-6) return false;
    if (!this.tank.take()) return false;
    this.fuel += 1;
    return true;
  }

  update(dt: number, night: boolean, pumping: boolean, time: number): { coughed: boolean } {
    this.time = time;
    this.night = night;
    let coughed = false;
    this.tank.root.visible = this.built;
    this.tank.ring.visible = this.built;
    if (this.built) {
      this.tank.update(dt, time);
      this.pullT += dt;
      // Un bidon a la fois (on voit la pile baisser), tout de suite si le groupe est presque vide.
      if ((this.pullT >= 0.35 || this.fuel < 0.5) && this.pull()) this.pullT = 0;
      if (this.fuel > 0) {
        const rate = night ? 1 / this.nightPeriod() : pumping ? 1 / 120 : 0;
        if (rate > 0) {
          this.fuel -= rate * dt;
          if (this.fuel <= 0) {
            this.fuel = 0;
            if (!this.pull() && night) {
              coughed = true;
              this.flicker = COUGH_FLICKER;
            }
          }
        }
      }
    }
    if (this.flicker > 0) this.flicker = Math.max(0, this.flicker - dt);
    this.applyLevel();
    return { coughed };
  }

  /** Nuits que tiennent le groupe et la pile du reservoir (a la consommation de nuit). */
  nightsLeft(nightSecs: number): number {
    if (!this.built || nightSecs <= 0) return 0;
    const perNight = nightSecs / this.nightPeriod();
    return (this.fuel + this.tank.count) / perNight;
  }

  /** Vrai si (x, z) est dans une flaque allumee (nuit, courant, niveau de camp atteint). */
  private lit(x: number, z: number): boolean {
    if (!this.night || !this.on) return false;
    for (let i = 0; i < this.pools.length; i++) {
      const p = this.pools[i]!;
      if (p.camp > this.campLv) break;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz <= p.r * p.r) return true;
    }
    return false;
  }

  slow(x: number, z: number): number {
    return this.lit(x, z) ? POOL_SLOW : 1;
  }

  dmgMul(x: number, z: number): number {
    return this.lit(x, z) ? POOL_DMG : 1;
  }

  /** Bataille d'arrivee : niveau impose aux projecteurs (null : le groupe decide). */
  force: number | null = null;

  /** t : 0 (jour) .. 1 (nuit noire). Flaques, tetes et halos ne brillent qu'avec le courant. */
  setNight(t: number): void {
    let level = 0;
    if (this.force !== null) level = this.force;
    else if (this.on) level = 1;
    else if (this.flicker > 0) {
      // Le groupe tousse : les lumieres hoquettent puis s'eteignent.
      const w = Math.sin(this.time * 37) + Math.sin(this.time * 23.3);
      level = (w > 0.3 ? 0.9 : 0.12) * (this.flicker / COUGH_FLICKER);
    }
    const k = Math.max(0, Math.min(1, t)) * level;
    this.applyLevel();
    if (Math.abs(k - this.litK) < 1e-4) return;
    this.litK = k;
    const lit = k > 0.01;
    this.poolMesh.visible = lit && this.drawCount() > 0;
    this.poolMat.color.copy(this.poolBase).multiplyScalar(k * POOL_GAIN);
    this.lampMat.emissive.copy(this.lampBase).multiplyScalar(k);
    for (const h of this.halos) {
      h.visible = lit;
      h.material.opacity = k * HALO_OPACITY;
    }
  }

  /** Nombre d'indices a dessiner : les flaques dont le niveau de camp est atteint. */
  private drawCount(): number {
    let n = 0;
    for (const p of this.pools) if (p.camp <= this.campLv) n++;
    return n * 6;
  }

  private applyLevel(): void {
    if (this.shownLv === this.campLv) return;
    this.shownLv = this.campLv;
    const n = this.drawCount();
    this.poolMesh.geometry.setDrawRange(0, n);
    if (n === 0) this.poolMesh.visible = false;
    else if (this.litK > 0.01) this.poolMesh.visible = true;
  }
}
