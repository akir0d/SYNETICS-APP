// La foule de la Chute du Refuge : des centaines de silhouettes de zombies qui deferlent sur la voie
// express et la Rue Haute. Un seul InstancedMesh (environ 180 triangles par silhouette, deux teintes
// par instanceColor, sans ombre) et un second pour les yeux (quads additifs tournes vers la camera).
// Les matrices sont calculees sur le CPU le long de polylignes, seulement pour les silhouettes dans le
// champ.
// - Devant un mur (file fermee), elles s'entassent : des rangs qui poussent par vagues, des corps qui
//   grimpent sur les premiers, d'autant plus que le mur souffre (`strain`).
// - Une breche ouvre la file : elles s'y engouffrent en riviere et coulent dans le camp jusqu'au bout
//   de leur trace, ou elles restent en cohue.
// - Entrees dans le camp, plus de la moitie quittent la riviere pour assieger les batiments (`sites`) :
//   elles les entourent et cognent ; `mob` compte les coups, la bataille les fait s'effondrer.
// - Rien n'apparait ni ne disparait a l'ecran : une silhouette nouvelle (ou recyclee) sort de terre au
//   tout debut de sa file, loin hors du champ (la bouche du metro, le bout de la voie express). Une
//   silhouette qui devient un vrai zombie (`take`, conversion dans le camp) lui cede sa place exacte.
// Toutes se tuent : `nearest`, `aim`, `hit` (elles tombent, puis repartent du bout de leur file).

import * as THREE from 'three';
import { mergeColored } from './bake';
import { glowTexture, group, lookMat } from './kit';
import { lpBall, lpCyl, lpOcta, lpRot } from './city/items';
import type { P2 } from './city/types';

const SKIN = 0x93b46c;
const SHIRT = 0xb8b0a0;
const PANTS = 0x4a4a52;
/** Deux teintes de vetements (multiplient tout le maillage : on reste discret). */
const TINTS = [new THREE.Color(1, 1, 1), new THREE.Color(0.74, 0.8, 0.92)];
/** Marge du tri hors champ (m). */
const MARGIN = 2;
/** Profondeur maximale de la cohue devant un mur (m). */
const DEPTH = 7;
/** Le premier rang s'arrete a cette distance du mur : jamais une tete au travers du grillage (m). */
const FRONT = 0.6;
/** Un vrai zombie pris dans la foule apparait au moins a cette distance devant le mur (m). */
const TAKE_BACK = 1.3;
/** Un batiment est assiege par les silhouettes a moins de cette distance (m). */
const SIEGE_R = 15;

/**
 * Ce que la foule assiege une fois entree : centre, demi-largeurs, debout ou non, cote (camp 0, cour 1).
 * `side` (une facade) : on ne s'y presse que d'un cote, vers +z (1) ou -z (-1).
 */
export interface CrowdSite { x: number; z: number; hx: number; hz: number; on: boolean; zone: number; side?: number }

/** Une file : son trace (du lointain vers le camp), sa largeur, son arret devant le mur. */
export interface CrowdLane {
  pts: P2[];
  /** Largeur de la file (m) : chaque silhouette garde son decalage lateral. */
  width: number;
  /** Indice du point ou la file bute sur la palissade (tant qu'elle n'est pas ouverte). */
  hold: number;
  /** Ouverte, au bout de sa course : on se repand dans cette zone (centre, rayon, bornes) au lieu de faire la queue. */
  spill?: CrowdSpill;
}

export interface CrowdSpill { x: number; z: number; r: number; minX: number; maxX: number; minZ: number; maxZ: number }
/** Ce qu'on evite en se repandant (emprises des batiments, vehicules, dalle) : centre et demi-largeurs. */
export interface CrowdBox { x: number; z: number; hx: number; hz: number }

interface Body {
  lane: number;
  s: number;
  side: number;
  speed: number;
  phase: number;
  /** Profondeur dans la cohue devant le mur (m). */
  depth: number;
  tint: number;
  /** 0 : sort de terre, 1 : debout. */
  rise: number;
  /** Une grimpeuse (un corps sur trois du premier rang monte sur les autres). */
  climber: boolean;
  /** Points de vie (les tirs du joueur, des soldats et des miradors). */
  hp: number;
  /** -1 : debout ; sinon depuis combien de temps elle tombe (s). */
  dead: number;
  /** Dans le champ a la derniere image (on ne vise que ce qu'on voit). */
  vis: boolean;
  /** Elle peut quitter la riviere pour assieger un batiment. */
  siege: boolean;
  /** Hors de sa file : elle marche droit vers (fx, fz). */
  free: boolean;
  /** Le batiment assiege (-1 aucun, -2 : elle retourne a sa file, a l'abscisse `rs` ; -3 : elle erre au bout, `rs` compte). */
  tgt: number;
  fx: number;
  fz: number;
  rs: number;
  x: number;
  z: number;
  ry: number;
}

/** La silhouette : grosse tete verte, bras tendus, un peu voutee, de face vers +z. */
export function crowdGeo(): THREE.BufferGeometry {
  const root = group(
    lpBall(0.26, SKIN, 6, 4, 0.02, 1.52, 0.14),
    lpRot(lpCyl(0.29, 0.25, 0.68, SHIRT, 6, 0, 1.06, 0.04), 0.22, 0, 0),
    lpCyl(0.25, 0.22, 0.24, PANTS, 6, 0, 0.66, 0),
    lpCyl(0.1, 0.09, 0.62, PANTS, 5, -0.13, 0.33, 0, true), lpCyl(0.1, 0.09, 0.62, PANTS, 5, 0.13, 0.33, 0, true),
    lpRot(lpCyl(0.085, 0.07, 0.62, SHIRT, 5, -0.36, 1.22, 0.34, true), -1.35, 0, 0.06),
    lpRot(lpCyl(0.085, 0.07, 0.62, SHIRT, 5, 0.36, 1.2, 0.36, true), -1.25, 0, -0.06),
    lpOcta(0.09, SKIN, -0.37, 1.24, 0.68), lpOcta(0.09, SKIN, 0.37, 1.2, 0.7),
  );
  return (mergeColored(root, 0.04).children[0] as THREE.Mesh).geometry;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const sphere = new THREE.Sphere();

/** Ce que rend `take` : la place exacte et le cap de la silhouette qui devient un vrai zombie. */
export interface Taken { x: number; z: number; ry: number }

export class Crowd {
  private readonly mesh: THREE.InstancedMesh;
  private readonly eyes: THREE.InstancedMesh;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly bodies: Body[] = [];
  private readonly cum: number[][];
  private readonly open: boolean[];
  /** Effort du mur de chaque file (0 : il tient, 1 : il va ceder) : vagues et grimpeuses. */
  readonly strain: number[];
  /** Silhouettes en marche (0 : aucune ; elles arrivent par paquets). */
  private shown = 0;
  private time = 0;
  /** Points de vie d'une silhouette (comme un zombie de la bataille). */
  hpMax = 3;
  /** Les batiments a assieger (la bataille les remplit) et les silhouettes au contact de chacun. */
  sites: CrowdSite[] = [];
  /** Ce qu'on evite en se repandant au bout des files. */
  avoid: CrowdBox[] = [];
  readonly mob: number[] = [];
  private readonly load: number[] = [];
  private frame = 0;

  constructor(private readonly root: THREE.Object3D, private readonly lanes: CrowdLane[], count: number) {
    this.mesh = new THREE.InstancedMesh(crowdGeo(), lookMat({ vertexColors: true, emissive: 0x141a10 }), count);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.eyeMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xff9a2a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    this.eyes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.26), this.eyeMat, count);
    this.eyes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.eyes.castShadow = false;
    this.eyes.frustumCulled = false;
    this.eyes.count = 0;
    root.add(this.mesh, this.eyes);
    this.cum = lanes.map((l) => {
      const c = [0];
      for (let i = 1; i < l.pts.length; i++) c.push(c[i - 1]! + Math.hypot(l.pts[i]!.x - l.pts[i - 1]!.x, l.pts[i]!.z - l.pts[i - 1]!.z));
      return c;
    });
    this.open = lanes.map(() => false);
    this.strain = lanes.map(() => 0);
    for (let i = 0; i < count; i++) {
      // Le premier rang est le plus dense : la profondeur tire vers le mur.
      const depth = Math.random() * Math.random() * DEPTH;
      this.bodies.push({
        lane: i % lanes.length, s: 0, side: Math.random() * 2 - 1, speed: 0.8 + Math.random() * 0.7, phase: Math.random() * 6,
        depth, tint: i % TINTS.length, rise: 1, climber: depth < 2.4 && i % 3 === 0, hp: 3, dead: -1, vis: false, x: 0, z: 0, ry: 0,
        siege: i % 5 < 3, free: false, tgt: -1, fx: 0, fz: 0, rs: 0,
      });
    }
  }

  /** Abscisse du mur d'une file (fin de sa course tant qu'elle est fermee). */
  private holdS(l: number): number {
    return this.cum[l]![this.lanes[l]!.hold]!;
  }

  /** Longueur de la file jusqu'a son arret (fermee) ou jusqu'au bout (ouverte). */
  private end(l: number): number {
    const c = this.cum[l]!;
    return this.open[l] ? c[c.length - 1]! : this.holdS(l);
  }

  /** Silhouettes en jeu. */
  get count(): number {
    return this.shown;
  }

  /**
   * Les silhouettes deferlent : `n` de plus, sur les files `lanes` si elles sont donnees. `staged` :
   * le decor avant la premiere image (deja contre les murs, reparties sur toute leur file) ; sinon
   * elles sortent de terre au debut de leur file, hors du champ, et accourent.
   */
  flood(n: number, lanes?: number[], staged = false): void {
    const to = Math.min(this.bodies.length, this.shown + n);
    for (let i = this.shown; i < to; i++) {
      const b = this.bodies[i]!;
      if (lanes) b.lane = lanes[i % lanes.length]!;
      if (staged) {
        // La moitie deja au mur, les autres en chemin.
        const stop = this.end(b.lane) - b.depth;
        b.s = Math.random() < 0.55 ? stop : Math.random() * stop;
        b.rise = 1;
        b.hp = this.hpMax;
        b.dead = -1;
      } else this.restart(b);
    }
    this.shown = to;
  }

  /** Une silhouette repart du bout de sa file (hors du champ) et sort de terre. */
  private restart(b: Body): void {
    b.s = Math.random() * 3;
    b.rise = 0;
    b.hp = this.hpMax;
    b.dead = -1;
    b.free = false;
    b.tgt = -1;
  }

  /**
   * Une silhouette entree dans le camp choisit un batiment debout, pres d'elle et de son cote du mur
   * (les moins entoures d'abord), et une place contre sa facade, du cote d'ou elle vient.
   */
  private besiege(b: Body): boolean {
    if (b.x < -18 && b.x > -24) return false;
    const zone = b.x < -21 ? 1 : 0;
    let best = -1;
    let bs = Infinity;
    for (let t = 0; t < this.sites.length; t++) {
      const st = this.sites[t]!;
      if (!st.on || st.zone !== zone) continue;
      const d = Math.hypot(st.x - b.x, st.z - b.z);
      if (d > SIEGE_R + Math.max(st.hx, st.hz) || this.load[t]! > 4 + (st.hx + st.hz) * 3.2) continue;
      const score = d + this.load[t]! * 0.9;
      if (score < bs) { bs = score; best = t; }
    }
    if (best < 0) return false;
    const st = this.sites[best]!;
    if (st.side) {
      b.fx = st.x + (Math.random() * 2 - 1) * st.hx;
      b.fz = st.z + st.side * (st.hz + 0.4 + Math.random() * 0.9);
    } else {
      const a = Math.atan2(b.z - st.z, b.x - st.x) + (Math.random() - 0.5) * 1.9;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const k = Math.min(st.hx / Math.max(1e-3, Math.abs(c)), st.hz / Math.max(1e-3, Math.abs(s))) + 0.4 + Math.random() * 0.7;
      b.fx = st.x + c * k;
      b.fz = st.z + s * k;
    }
    b.tgt = best;
    b.free = true;
    this.load[best]!++;
    return true;
  }

  /** Au bout de sa file : une place libre au hasard dans la zone (elle y marche, puis erre). */
  private spillTo(b: Body, sp: CrowdSpill): void {
    for (let k = 0; k < 5; k++) {
      const a = Math.random() * Math.PI * 2;
      const r = 2 + (sp.r - 2) * Math.sqrt(Math.random());
      const x = Math.max(sp.minX, Math.min(sp.maxX, sp.x + Math.cos(a) * r));
      const z = Math.max(sp.minZ, Math.min(sp.maxZ, sp.z + Math.sin(a) * r));
      if (this.avoid.some((o) => Math.abs(o.x - x) < o.hx + 0.5 && Math.abs(o.z - z) < o.hz + 0.5)) continue;
      b.fx = x;
      b.fz = z;
      b.free = true;
      b.tgt = -3;
      b.rs = -Math.random() * 3;
      return;
    }
  }

  /** Plus rien a cogner : elle marche vers le point le plus proche de sa file, puis la suit a nouveau. */
  private rejoin(b: Body): void {
    const l = this.lanes[b.lane]!;
    const c = this.cum[b.lane]!;
    let bs = b.s;
    let bd = Infinity;
    for (let i = 1; i < l.pts.length; i++) {
      const a = l.pts[i - 1]!, p = l.pts[i]!;
      const vx = p.x - a.x;
      const vz = p.z - a.z;
      const l2 = vx * vx + vz * vz || 1;
      const k = Math.max(0, Math.min(1, ((b.x - a.x) * vx + (b.z - a.z) * vz) / l2));
      const d = Math.hypot(a.x + vx * k - b.x, a.z + vz * k - b.z);
      if (d < bd) { bd = d; bs = c[i - 1]! + k * Math.sqrt(l2); }
    }
    const x = b.x;
    const z = b.z;
    b.s = Math.max(bs, this.holdS(b.lane) + 3.1);
    this.at(b);
    b.fx = b.x;
    b.fz = b.z;
    b.x = x;
    b.z = z;
    b.rs = b.s;
    b.tgt = -2;
  }

  /** La silhouette debout et visible la plus proche de `p`, a moins de `r` m (null sinon). */
  nearest(p: P2, r: number): { i: number; d: number } | null {
    let best = -1;
    let bd = r;
    for (let i = 0; i < this.shown; i++) {
      const b = this.bodies[i]!;
      if (b.dead >= 0 || b.rise < 1 || !b.vis) continue;
      const d = Math.hypot(b.x - p.x, b.z - p.z);
      if (d < bd) { bd = d; best = i; }
    }
    return best < 0 ? null : { i: best, d: bd };
  }

  /** Ou viser la silhouette `i` (le buste). */
  aim(i: number, out: THREE.Vector3): THREE.Vector3 {
    const b = this.bodies[i]!;
    return out.set(b.x, 1.1, b.z);
  }

  /** Un tir sur la silhouette `i` : rend vrai si elle tombe (elle se couche, s'enfonce, puis repart du bout de sa file). */
  hit(i: number, dmg: number): boolean {
    const b = this.bodies[i]!;
    if (b.dead >= 0) return false;
    b.hp -= dmg;
    if (b.hp > 0) return false;
    b.dead = 0;
    return true;
  }

  /** Une breche : la file `l` se deverse dans le camp. */
  breach(l: number): void {
    if (l >= 0 && l < this.open.length) this.open[l] = true;
  }

  isOpen(l: number): boolean {
    return !!this.open[l];
  }

  /** Position sur la file (abscisse s, decalage lateral) et cap de la marche. */
  private at(b: Body): void {
    const l = this.lanes[b.lane]!;
    const c = this.cum[b.lane]!;
    let i = 1;
    while (i < c.length - 1 && c[i]! < b.s) i++;
    const a = l.pts[i - 1]!, p = l.pts[i]!;
    const len = c[i]! - c[i - 1]! || 1;
    const k = Math.max(0, Math.min(1, (b.s - c[i - 1]!) / len));
    const dx = (p.x - a.x) / len;
    const dz = (p.z - a.z) / len;
    // Dans la breche, la riviere se resserre (le passage est etroit), puis s'etale dans le camp.
    const past = this.open[b.lane] ? b.s - this.holdS(b.lane) : -99;
    const narrow = past > -3 && past < 4 ? 0.45 : 1;
    const w = l.width * 0.5 * b.side * narrow;
    b.x = a.x + (p.x - a.x) * k - dz * w;
    b.z = a.z + (p.z - a.z) * k + dx * w;
    b.ry = Math.atan2(dx, dz);
  }

  /**
   * Une silhouette du premier rang d'une file fermee (parmi `lanes`), la plus proche de `near`, cede
   * sa place a un vrai zombie : on rend sa position et son cap, elle repart du debut de sa file.
   */
  take(near: P2, lanes: number[], maxD = 8): Taken | null {
    let best: Body | null = null;
    let bd = maxD;
    for (let i = 0; i < this.shown; i++) {
      const b = this.bodies[i]!;
      if (b.rise < 1 || b.dead >= 0 || !lanes.includes(b.lane)) continue;
      // Pres du mur (ou deja dans le camp, file ouverte).
      if (!this.open[b.lane] && b.s < this.holdS(b.lane) - 3.5) continue;
      const d = Math.hypot(b.x - near.x, b.z - near.z);
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return null;
    // File fermee : le vrai zombie nait bien devant le mur, jamais a cheval dessus (il passerait de l'autre cote).
    if (!this.open[best.lane]) {
      const s0 = best.s;
      best.s = Math.min(best.s, this.holdS(best.lane) - TAKE_BACK);
      this.at(best);
      best.s = s0;
    }
    const out = { x: best.x, z: best.z, ry: best.ry };
    this.restart(best);
    return out;
  }

  /**
   * Une image : marche, cohue devant le mur (vagues, grimpeuses), riviere dans le camp. `convert`
   * (facultatif) : une silhouette deja entree dans le camp, a moins de `near` m du joueur, peut devenir
   * un vrai zombie a sa place exacte (rend vrai si c'est fait). Puis matrices des silhouettes dans le champ.
   */
  update(dt: number, player: THREE.Vector3, camera: THREE.Camera, nightK: number, convert?: (x: number, z: number, ry: number) => boolean, near = 13): void {
    this.time += dt;
    const time = this.time;
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    let n = 0;
    let ne = 0;
    const lit = nightK > 0.05;
    sphere.radius = 1.4 + MARGIN;
    const ns = this.sites.length;
    this.frame++;
    for (let t = 0; t < ns; t++) {
      this.mob[t] = 0;
      this.load[t] = 0;
    }
    for (let i = 0; i < this.shown; i++) {
      const b = this.bodies[i]!;
      if (b.free && b.tgt >= 0 && b.dead < 0) this.load[b.tgt]!++;
    }
    for (let i = 0; i < this.shown; i++) {
      const b = this.bodies[i]!;
      if (b.dead >= 0) {
        // Abattue : elle bascule, reste a terre un instant, s'enfonce, puis repart du bout de sa file.
        b.dead += dt;
        if (b.dead > 1.4) {
          this.restart(b);
          continue;
        }
        sphere.center.set(b.x, 1, b.z);
        b.vis = frustum.intersectsSphere(sphere);
        if (!b.vis) continue;
        tmpE.set(-Math.min(1.5, b.dead * 5), b.ry, 0);
        tmpQ.setFromEuler(tmpE);
        tmpP.set(b.x, -Math.max(0, b.dead - 0.8) * 1.6, b.z);
        tmpS.setScalar(0.96 + (i % 5) * 0.03);
        tmpM.compose(tmpP, tmpQ, tmpS);
        this.mesh.setMatrixAt(n, tmpM);
        this.mesh.setColorAt(n, TINTS[b.tint]!);
        n++;
        continue;
      }
      b.phase += dt * (2.6 + b.speed);
      if (b.rise < 1) b.rise = Math.min(1, b.rise + dt * 0.8);
      const open = this.open[b.lane]!;
      const hold = this.holdS(b.lane);
      const strain = this.strain[b.lane]!;
      const end = this.end(b.lane);
      // Loin du front, on accourt (les renforts rattrapent la cohue).
      const rush = b.s < end - 14 ? 1.9 : 1;
      let stop: number;
      let held = false;
      if (open) stop = end - b.depth * 0.6;
      else {
        // Les rangs poussent par vagues, d'autant plus fort que le mur souffre.
        const wave = Math.sin(time * 2.3 - b.depth * 1.1 + b.side * 1.7) * (0.25 + 0.4 * strain);
        stop = Math.min(hold - FRONT, hold - b.depth * (1 - 0.35 * strain) + wave);
        held = b.s > hold - DEPTH - 1;
      }
      // Entree dans le camp : une sur deux ou presque part assieger un batiment (essai toutes les 10 images).
      if (open && !b.free && b.siege && ns && b.rise >= 1 && b.s > hold + 3 && (i + this.frame) % 10 === 0) this.besiege(b);
      // Son batiment est tombe : un autre, sinon retour a la file.
      if (b.free && b.tgt >= 0 && !this.sites[b.tgt]!.on && !this.besiege(b)) {
        // Dans la cour, on erre sur place ; ailleurs, retour a la file.
        const sp = this.lanes[b.lane]!.spill;
        if (sp && b.x < sp.maxX) this.spillTo(b, sp);
        else this.rejoin(b);
      }
      // Tout pres du joueur sans pouvoir devenir un vrai zombie : on piétine (jamais au travers de lui).
      if (!b.free) this.at(b);
      const dp = Math.hypot(b.x - player.x, b.z - player.z);
      if (open && b.s > hold && convert && dp < near && b.rise >= 1 && convert(b.x, b.z, b.ry)) {
        this.restart(b);
        continue;
      }
      const blocked = open && dp < 2.4;
      let pound = false;
      if (b.free) {
        // Hors de la file : droit sur sa place, puis on cogne la facade.
        const dx = b.fx - b.x;
        const dz = b.fz - b.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.25) {
          if (!blocked) {
            const v = Math.min(d, b.speed * 1.5 * dt * (0.7 + 0.3 * Math.abs(Math.sin(b.phase))));
            b.x += (dx / d) * v;
            b.z += (dz / d) * v;
          }
          b.ry = Math.atan2(dx, dz);
        } else if (b.tgt >= 0) {
          const st = this.sites[b.tgt]!;
          b.ry = Math.atan2(st.x - b.x, st.z - b.z);
          this.mob[b.tgt]!++;
          pound = true;
        } else if (b.tgt === -3) {
          // Elle erre au bout de sa file : un batiment a cogner pres d'elle, sinon une autre place.
          b.rs += dt;
          if (b.rs > 3 + (i % 4) && !(b.siege && ns && this.besiege(b))) this.spillTo(b, this.lanes[b.lane]!.spill!);
        } else {
          // De retour sur sa file.
          b.free = false;
          b.tgt = -1;
          b.s = b.rs;
          this.at(b);
        }
      } else {
        if (!blocked) {
          if (b.s < stop) b.s = Math.min(stop, b.s + b.speed * rush * dt * (0.7 + 0.3 * Math.abs(Math.sin(b.phase))));
          else if (!open) b.s = Math.max(stop, b.s - 0.6 * dt);
        }
        this.at(b);
        // Au bout d'une file ouverte qui se repand : plus de queue, on s'eparpille.
        const sp = this.lanes[b.lane]!.spill;
        if (open && sp && b.s >= Math.min(stop, end - 2.5) - 0.05 && b.rise >= 1) this.spillTo(b, sp);
      }
      sphere.center.set(b.x, 1, b.z);
      b.vis = frustum.intersectsSphere(sphere);
      if (!b.vis) continue;
      // Contre le mur : on cogne (le buste plonge), les grimpeuses montent sur le premier rang.
      const front = held && b.s > hold - 1.3;
      let lift = 0;
      let pitch = 0.04;
      let sway = Math.sin(b.phase * 0.5) * 0.1;
      if (held) {
        pitch = front ? 0.2 + Math.abs(Math.sin(b.phase * 1.6)) * 0.22 : 0.08;
        sway = Math.sin(b.phase * 0.5) * 0.16;
        if (b.climber && b.s > hold - 2.6) {
          const k = (0.35 + 0.65 * strain) * (1 - (hold - b.s) / 2.6);
          // Elles montent sur le premier rang sans jamais passer la tete au-dessus des barbeles.
          lift = Math.max(0, k) * (0.32 + 0.12 * Math.sin(b.phase * 0.7));
          pitch = 0.35 + 0.45 * strain;
        }
      } else if (pound) {
        // Contre une facade : le buste plonge, les bras cognent.
        pitch = 0.22 + Math.abs(Math.sin(b.phase * 1.6)) * 0.3;
        sway = Math.sin(b.phase * 0.5) * 0.16;
      } else if (blocked) sway = Math.sin(b.phase * 0.5) * 0.16;
      const sink = (1 - b.rise) * 1.7;
      tmpE.set(pitch, b.ry + (held || pound ? Math.sin(b.phase * 0.3) * 0.22 : 0), sway);
      tmpQ.setFromEuler(tmpE);
      tmpP.set(b.x, Math.abs(Math.sin(b.phase)) * 0.06 + lift - sink, b.z);
      tmpS.setScalar(0.96 + (i % 5) * 0.03);
      tmpM.compose(tmpP, tmpQ, tmpS);
      this.mesh.setMatrixAt(n, tmpM);
      this.mesh.setColorAt(n, TINTS[b.tint]!);
      n++;
      if (lit && b.rise > 0.8) {
        tmpP.set(b.x + Math.sin(b.ry) * 0.42, 1.56 + lift, b.z + Math.cos(b.ry) * 0.42);
        tmpM.compose(tmpP, camera.quaternion, tmpS);
        this.eyes.setMatrixAt(ne++, tmpM);
      }
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    this.eyes.count = ne;
    this.eyes.visible = ne > 0;
    if (ne > 0) this.eyes.instanceMatrix.needsUpdate = true;
    this.eyeMat.opacity = 0.85 * nightK;
  }

  dispose(): void {
    this.root.remove(this.mesh, this.eyes);
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    this.eyes.geometry.dispose();
    this.eyes.dispose();
    this.eyeMat.dispose();
  }
}
