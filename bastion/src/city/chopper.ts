// « Faucon » : l'helicoptere qui passe au-dessus de la ville (largages de l'helistation, coffre).
// Trois appels de dessin : carlingue fusionnee, disque flou du rotor, deux pales. Pas d'ombre.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { mat, shadow } from '../kit';
import type { P2 } from './types';

/** Duree du passage (s). */
const FLY_TIME = 14;
/** Altitude de croisiere (m). */
const ALT = 14;
/** Ralentissement au-dessus du point de largage (0 : vitesse constante, < 1). */
const LINGER = 0.7;

const BODY = 0x4f5a46;
const BODY_DARK = 0x3a4234;
const GLASS = 0x26343c;
const SKID = 0x2e302c;
const ROTOR = 0x262826;

/** Maillage simple d'une geometrie three (sphere aplatie, etc.) avec un materiau partage. */
function shape(g: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1): THREE.Mesh {
  const m = new THREE.Mesh(g, mat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}

/** Boite brute (12 triangles) : les primitives chanfreinees du kit couteraient trop ici. */
function bx(w: number, h: number, d: number, color: number, x: number, y: number, z: number): THREE.Mesh {
  return shape(new THREE.BoxGeometry(w, h, d), color, x, y, z);
}

/** Tube brut le long de y (6 faces, sans biseau). */
function tube(rt: number, rb: number, h: number, color: number, x: number, y: number, z: number, seg = 6): THREE.Mesh {
  return shape(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z);
}

/** Carlingue : capsule, verriere, poutre de queue, derive, stabilisateur, patins, rotor de queue. Nez vers +z. */
function fuselage(): THREE.Object3D {
  const ball = new THREE.SphereGeometry(1, 14, 10);
  const cap = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const boom = tube(0.13, 0.26, 3.0, BODY, 0, 1.45, -2.6);
  boom.rotation.x = Math.PI / 2;
  const tail = tube(0.48, 0.48, 0.04, ROTOR, 0.14, 1.95, -4.15, 10);
  tail.rotation.z = Math.PI / 2;
  const g = new THREE.Group();
  g.add(
    // Cabine : capsule allongee, verriere sombre a l'avant (calotte inclinee vers le nez).
    shape(ball, BODY, 0, 1.25, 0.1, 0.95, 0.85, 1.55),
    boom,
    // Capot moteur et mat du rotor.
    bx(0.9, 0.36, 1.2, BODY_DARK, 0, 2.08, -0.25),
    tube(0.09, 0.09, 0.5, SKID, 0, 2.3, -0.1),
    // Derive, stabilisateur, rotor de queue fige.
    bx(0.1, 0.9, 0.55, BODY_DARK, 0, 1.95, -4.05),
    bx(1.3, 0.08, 0.38, BODY_DARK, 0, 1.4, -3.6),
    tail,
  );
  const glass = shape(cap, GLASS, 0, 1.3, 0.55, 0.82, 0.7, 1.15);
  glass.rotation.x = 1.05;
  g.add(glass);
  // Patins : deux tubes et quatre jambes.
  for (const sx of [-0.78, 0.78]) {
    const skid = tube(0.05, 0.05, 2.6, SKID, sx, 0.08, 0.1);
    skid.rotation.x = Math.PI / 2;
    g.add(skid);
    for (const z of [-0.5, 0.75]) {
      const leg = bx(0.07, 0.6, 0.07, SKID, sx * 0.86, 0.38, z);
      leg.rotation.z = sx > 0 ? 0.35 : -0.35;
      g.add(leg);
    }
  }
  return g;
}

/** Disque flou du rotor : decoupe en pointilles (alphaTest, pas de transparence). */
let blurTex: THREE.DataTexture | null = null;
function blurTexture(): THREE.DataTexture {
  if (blurTex) return blurTex;
  const n = 32;
  const data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const dx = (i + 0.5) / n * 2 - 1;
      const dy = (j + 0.5) / n * 2 - 1;
      const d = Math.sqrt(dx * dx + dy * dy);
      // Anneaux fins et trame en damier : on voit la carlingue au travers.
      const ring = d > 0.94 || (d > 0.55 && d < 0.6);
      const dither = (i + j) % 3 === 0;
      const k = (j * n + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = 255;
      data[k + 3] = d <= 1 && (ring || dither) ? 255 : 0;
    }
  }
  blurTex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  blurTex.magFilter = THREE.NearestFilter;
  blurTex.minFilter = THREE.NearestFilter;
  blurTex.generateMipmaps = false;
  blurTex.needsUpdate = true;
  return blurTex;
}

export class Chopper {
  readonly root = new THREE.Group();
  active = false;
  private readonly tilt = new THREE.Group();
  private readonly disc: THREE.Mesh;
  private readonly blades: THREE.Mesh;
  private t = 0;
  private fx = 0; private fz = 0;
  private cx = 0; private cz = 0;
  private tx = 0; private tz = 0;
  private yaw = 0;
  private overDone = false;
  private onOver: (() => void) | null = null;

  constructor(scene: THREE.Scene) {
    const body = mergeColored(fuselage(), 0.02);
    shadow(body, false, false);
    this.tilt.add(body);

    const rotorY = 2.58;
    this.disc = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 20),
      new THREE.MeshBasicMaterial({ color: ROTOR, map: blurTexture(), alphaTest: 0.5, side: THREE.DoubleSide }),
    );
    this.disc.rotation.x = -Math.PI / 2;
    this.disc.position.y = rotorY;
    // Deux pales en croix fusionnees en une geometrie.
    const a = new THREE.BoxGeometry(6.8, 0.05, 0.26);
    const b = new THREE.BoxGeometry(0.26, 0.05, 6.8);
    const pos = new Float32Array(a.attributes.position!.count * 3 + b.attributes.position!.count * 3);
    pos.set(a.attributes.position!.array as Float32Array, 0);
    pos.set(b.attributes.position!.array as Float32Array, a.attributes.position!.count * 3);
    const nor = new Float32Array(pos.length);
    nor.set(a.attributes.normal!.array as Float32Array, 0);
    nor.set(b.attributes.normal!.array as Float32Array, a.attributes.normal!.count * 3);
    const ia = a.index!.array;
    const ib = b.index!.array;
    const idx = new Uint16Array(ia.length + ib.length);
    idx.set(ia, 0);
    const off = a.attributes.position!.count;
    for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i]! + off;
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    bg.setIndex(new THREE.BufferAttribute(idx, 1));
    bg.computeBoundingSphere();
    a.dispose();
    b.dispose();
    this.blades = new THREE.Mesh(bg, mat(ROTOR));
    this.blades.position.y = rotorY + 0.03;
    for (const m of [this.disc, this.blades]) {
      m.castShadow = false;
      m.receiveShadow = false;
    }
    this.tilt.add(this.disc, this.blades);
    this.tilt.rotation.order = 'YXZ';
    this.root.add(this.tilt);
    this.root.visible = false;
    scene.add(this.root);
  }

  /**
   * Passage en 14 s : de `from` (nord-est, hors champ) a `to` (sud-ouest), en passant au-dessus de
   * `over` a mi-parcours (ralenti), ou `onOver` est appele une fois.
   */
  fly(from: P2, over: P2, to: P2, onOver?: () => void): void {
    this.fx = from.x; this.fz = from.z;
    this.tx = to.x; this.tz = to.z;
    // Point de controle de la courbe de Bezier quadratique qui passe par `over` a mi-chemin.
    this.cx = 2 * over.x - (from.x + to.x) / 2;
    this.cz = 2 * over.z - (from.z + to.z) / 2;
    this.t = 0;
    this.overDone = false;
    this.onOver = onOver ?? null;
    this.active = true;
    this.root.visible = true;
    this.yaw = this.headingAt(0);
    this.tilt.rotation.z = 0;
    this.place(0, 0);
  }

  /**
   * Pose libre, hors passage (bataille d'arrivee : il tourne au-dessus du camp, attend sur sa dalle,
   * decolle) : cap, nez et roulis donnes, rotor qui tourne a `spin` (0 : arrete, 1 : plein regime).
   * `near` : tout pres de la camera, le disque flou (trame grossie) laisse la place aux pales.
   */
  pose(x: number, y: number, z: number, yaw: number, time: number, pitch = 0, roll = 0, spin = 1, near = false): void {
    this.active = false;
    this.root.visible = true;
    this.root.position.set(x, y, z);
    this.yaw = yaw;
    this.tilt.rotation.set(pitch, yaw, roll);
    this.blades.rotation.y = time * 13 * spin;
    this.blades.visible = near || spin < 0.6;
    this.disc.visible = !near && spin >= 0.3;
    this.disc.rotation.z = -time * 31 * spin;
  }

  /** Fin d'une pose libre : cache, rotor normal. */
  hide(): void {
    this.active = false;
    this.root.visible = false;
    this.blades.visible = true;
    this.disc.visible = true;
  }

  /** Parametre de la courbe au temps normalise u (lent au milieu, au-dessus du largage). */
  private static param(u: number): number {
    return u + (LINGER * Math.sin(2 * Math.PI * u)) / (2 * Math.PI);
  }

  private headingAt(p: number): number {
    const dx = 2 * (1 - p) * (this.cx - this.fx) + 2 * p * (this.tx - this.cx);
    const dz = 2 * (1 - p) * (this.cz - this.fz) + 2 * p * (this.tz - this.cz);
    return Math.atan2(dx, dz);
  }

  private place(p: number, dt: number): void {
    const q = 1 - p;
    const x = q * q * this.fx + 2 * q * p * this.cx + p * p * this.tx;
    const z = q * q * this.fz + 2 * q * p * this.cz + p * p * this.tz;
    // Descend un peu au-dessus de la dalle, remonte en repartant.
    const dip = Math.sin(Math.PI * p);
    this.root.position.set(x, ALT - 2.5 * dip * dip * dip * dip, z);
    const h = this.headingAt(p);
    let d = h - this.yaw;
    if (d > Math.PI) d -= 2 * Math.PI;
    else if (d < -Math.PI) d += 2 * Math.PI;
    this.yaw = h;
    const turn = dt > 0 ? d / dt : 0;
    // Penche dans les virages, nez bas en vitesse (moins au-dessus du largage).
    const roll = Math.max(-0.45, Math.min(0.45, -turn * 0.9));
    const pitch = 0.05 + 0.14 * (1 - dip);
    this.tilt.rotation.set(pitch, h, this.tilt.rotation.z + (roll - this.tilt.rotation.z) * Math.min(1, dt * 3));
  }

  update(dt: number, time: number): void {
    if (!this.active) return;
    this.t += dt;
    const u = Math.min(1, this.t / FLY_TIME);
    const p = Chopper.param(u);
    if (!this.overDone && p >= 0.5) {
      this.overDone = true;
      const cb = this.onOver;
      this.onOver = null;
      if (cb) cb();
    }
    this.place(p, dt);
    this.blades.rotation.y = time * 13;
    this.disc.rotation.z = -time * 31;
    if (u >= 1) {
      this.active = false;
      this.root.visible = false;
    }
  }
}
