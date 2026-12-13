// La foule de la Chute du Refuge : des centaines de silhouettes de zombies qui deferlent sur la voie
// express et la Rue Haute. Un seul InstancedMesh (environ 180 triangles par silhouette, deux teintes
// par instanceColor, sans ombre) et un second pour les yeux (quads additifs tournes vers la camera).
// Les matrices sont calculees sur le CPU le long de polylignes, seulement pour les silhouettes dans le
// champ. Elles butent sur la palissade (fin de leur file) ; une file ouverte (breche) les deverse dans
// le camp. A moins de 12 m du joueur, une silhouette devient un vrai zombie du pool si une place est
// libre, sinon elle s'efface ; elle repart ensuite du bout de sa file. On ne leur tire pas dessus.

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
/** Distance au joueur sous laquelle une silhouette devient un zombie du pool (ou s'efface). */
const NEAR = 12;
/** Marge du tri hors champ (m). */
const MARGIN = 2;

/** Une file : son trace (du lointain vers le camp), sa largeur, son arret devant le mur, sa breche. */
export interface CrowdLane {
  pts: P2[];
  /** Largeur de la file (m) : chaque silhouette garde son decalage lateral. */
  width: number;
  /** Indice du point ou la file bute sur la palissade (tant qu'elle n'est pas ouverte). */
  hold: number;
}

interface Body {
  lane: number;
  s: number;
  side: number;
  speed: number;
  phase: number;
  /** Profondeur dans la cohue devant le mur (m). */
  depth: number;
  tint: number;
  /** 1 : la, 0 : effacee (fondu). */
  k: number;
  fading: boolean;
  x: number;
  z: number;
  ry: number;
}

/** La silhouette : grosse tete verte, bras tendus, un peu voutee, de face vers +z. */
function crowdGeo(): THREE.BufferGeometry {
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

export class Crowd {
  private readonly mesh: THREE.InstancedMesh;
  private readonly eyes: THREE.InstancedMesh;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly bodies: Body[] = [];
  private readonly cum: number[][];
  private readonly open: boolean[];
  /** Silhouettes en marche (0 : aucune ; elles arrivent par paquets). */
  private shown = 0;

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
    for (let i = 0; i < count; i++) {
      this.bodies.push({
        lane: i % lanes.length, s: 0, side: Math.random() * 2 - 1, speed: 0.8 + Math.random() * 0.7, phase: Math.random() * 6,
        depth: Math.random() * Math.random() * 7, tint: i % TINTS.length, k: 1, fading: false, x: 0, z: 0, ry: 0,
      });
    }
  }

  /** Longueur de la file jusqu'a son arret (fermee) ou jusqu'au bout (ouverte). */
  private end(l: number): number {
    const c = this.cum[l]!;
    return this.open[l] ? c[c.length - 1]! : c[this.lanes[l]!.hold]!;
  }

  /**
   * Les silhouettes deferlent : `n` de plus, reparties sur toute leur file (la tete deja au mur),
   * sur les files `lanes` seulement si elles sont donnees.
   */
  flood(n: number, lanes?: number[]): void {
    const to = Math.min(this.bodies.length, this.shown + n);
    for (let i = this.shown; i < to; i++) {
      const b = this.bodies[i]!;
      if (lanes) b.lane = lanes[i % lanes.length]!;
      b.s = Math.sqrt(Math.random()) * this.end(b.lane);
      b.k = 1;
      b.fading = false;
    }
    this.shown = to;
  }

  /** Une breche : la file `l` se deverse dans le camp. */
  breach(l: number): void {
    if (l >= 0 && l < this.open.length) this.open[l] = true;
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
    const w = l.width * 0.5 * b.side;
    b.x = a.x + (p.x - a.x) * k - dz * w;
    b.z = a.z + (p.z - a.z) * k + dx * w;
    b.ry = Math.atan2(dx, dz);
  }

  /**
   * Une image : marche, cohue devant le mur, conversion pres du joueur (`spawn` rend vrai si un
   * zombie du pool a pris sa place), puis matrices des silhouettes dans le champ.
   */
  update(dt: number, player: THREE.Vector3, camera: THREE.Camera, nightK: number, spawn: (x: number, z: number) => boolean): void {
    projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projView);
    let n = 0;
    let ne = 0;
    const lit = nightK > 0.05;
    sphere.radius = 1.2 + MARGIN;
    for (let i = 0; i < this.shown; i++) {
      const b = this.bodies[i]!;
      b.phase += dt * (2.6 + b.speed);
      if (b.fading) {
        b.k -= dt * 2;
        if (b.k <= 0) {
          // Elle repart du bout de sa file.
          b.fading = false;
          b.k = 1;
          b.s = Math.random() * 6;
        }
      } else {
        const stop = this.end(b.lane) - (this.open[b.lane] ? 0 : b.depth);
        if (b.s < stop) b.s = Math.min(stop, b.s + b.speed * dt * (0.7 + 0.3 * Math.abs(Math.sin(b.phase))));
        else if (this.open[b.lane]) b.fading = true;
      }
      this.at(b);
      if (!b.fading && Math.hypot(b.x - player.x, b.z - player.z) < NEAR) {
        if (spawn(b.x, b.z)) {
          b.s = Math.random() * 6;
          continue;
        }
        b.fading = true;
      }
      sphere.center.set(b.x, 1, b.z);
      if (!frustum.intersectsSphere(sphere)) continue;
      // Pousse contre le mur : on tangue sur place ; en marche, on boite.
      const held = !this.open[b.lane] && b.s >= this.end(b.lane) - b.depth - 0.01;
      const sway = Math.sin(b.phase * 0.5) * (held ? 0.16 : 0.1);
      const sink = b.fading ? (1 - b.k) * 1.4 : 0;
      tmpE.set(held ? 0.08 : 0.04, b.ry + (held ? Math.sin(b.phase * 0.3) * 0.25 : 0), sway);
      tmpQ.setFromEuler(tmpE);
      tmpP.set(b.x, Math.abs(Math.sin(b.phase)) * 0.06 - sink, b.z);
      tmpS.setScalar(0.96 + (i % 5) * 0.03);
      tmpM.compose(tmpP, tmpQ, tmpS);
      this.mesh.setMatrixAt(n, tmpM);
      this.mesh.setColorAt(n, TINTS[b.tint]!);
      n++;
      if (lit && !b.fading) {
        tmpP.set(b.x + Math.sin(b.ry) * 0.42, 1.56, b.z + Math.cos(b.ry) * 0.42);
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
