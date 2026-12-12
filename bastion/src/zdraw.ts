// Ville : les zombies dessines par instances. Chaque zombie garde sa hierarchie (racine, corps,
// membres) faite de reperes vides ; a chaque image on recopie la matrice monde de chaque piece dans
// un InstancedMesh par geometrie (tronc et bras par chemise, jambes, seau des brutes, gilet du
// soldat mort) et les yeux dans un seul maillage de quads tournes vers la camera. Une vingtaine
// d'appels de dessin pour toute la horde, au lieu de sept par zombie. Les zombies hors du champ
// (marge pour leur ombre) ne sont pas recopies. Le flash d'un coup passe par un attribut par
// instance (meme rendu que l'emissive eclaircie de la vallee). L'ombre du tronc vient d'une forme
// a peu de faces, dessinee seulement dans la passe d'ombre. La vallee n'utilise pas ce module.

import * as THREE from 'three';
import { fusedMesh } from './humans';
import { glow, lookMat } from './kit';

interface Slot {
  mesh: THREE.InstancedMesh | null; geo: THREE.BufferGeometry; cast: boolean; cap: number; n: number;
  flash: THREE.InstancedBufferAttribute | null;
  /** L'ombre de cette piece, dessinee par une autre forme (sinon la piece porte la sienne). */
  shadow: Slot | null;
  /** Forme d'ombre seule : invisible hors de la passe d'ombre. */
  shadowOnly: boolean;
}
interface Rig { z: { root: THREE.Object3D; flash: number }; parts: THREE.Object3D[]; slots: Slot[]; eyes: THREE.Object3D }

/** Marge (m) autour d'un zombie pour le garder quand il est juste hors champ (son ombre entre). */
const MARGIN = 2.5;
const frustum = new THREE.Frustum();
const projView = new THREE.Matrix4();
const sphere = new THREE.Sphere();
const eyeM = new THREE.Matrix4();
const eyeP = new THREE.Vector3();
const eyeS = new THREE.Vector3();

/** Le materiau commun : Lambert « look » a couleurs de sommets, plus le flash par instance. */
function zombieMat(): THREE.MeshLambertMaterial {
  const m = lookMat({ vertexColors: true, emissive: 0x141a10 });
  const base = m.onBeforeCompile;
  const key = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    base.call(m, sh, r);
    sh.vertexShader = 'attribute float zFlash;\nvarying float vZFlash;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvZFlash = zFlash;');
    sh.fragmentShader = 'varying float vZFlash;\n' + sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance = mix( totalEmissiveRadiance, vec3( 1.0 ), vZFlash * 0.9 );',
    );
  };
  m.customProgramCacheKey = () => `zflash|${key.call(m)}`;
  return m;
}

export class ZombieDraw {
  private readonly slots = new Map<string, Slot>();
  private readonly rigs: Rig[] = [];
  private readonly mat = zombieMat();
  private eyes: THREE.InstancedMesh | null = null;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  /** La camera du jeu (tri des zombies hors champ) ; sans elle, tout est dessine. */
  camera: THREE.Camera | null = null;

  constructor(private readonly scene: THREE.Scene) {
    const g = glow(0xff9a2a, 1);
    const sm = g.material;
    this.eyeMat = new THREE.MeshBasicMaterial({ map: sm.map, color: sm.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
    sm.dispose();
  }

  private slot(key: string, make: () => THREE.Object3D, cast: boolean, shadowOnly = false): Slot {
    let s = this.slots.get(key);
    if (!s) {
      s = { mesh: null, geo: fusedMesh(key, make).geometry.clone(), cast, cap: 0, n: 0, flash: null, shadow: null, shadowOnly };
      this.slots.set(key, s);
    }
    s.cap++;
    return s;
  }

  /**
   * Une piece d'un zombie : un repere vide a la place du maillage, compte dans sa geometrie.
   * shadow : la forme simplifiee qui porte son ombre a sa place (cle partagee entre variantes).
   */
  part(key: string, make: () => THREE.Object3D, cast: boolean, shadow?: { key: string; make: () => THREE.Object3D }): THREE.Object3D {
    const s = this.slot(key, make, cast && !shadow);
    if (shadow) s.shadow = this.slot(shadow.key, shadow.make, true, true);
    const o = new THREE.Object3D();
    o.userData.zslot = s;
    return o;
  }

  /** Un zombie du pool et ses pieces (dans l'ordre ou elles ont ete creees). */
  rig(z: Rig['z'], parts: THREE.Object3D[], eyes: THREE.Object3D): void {
    this.rigs.push({ z, parts, slots: parts.map((p) => p.userData.zslot as Slot), eyes });
  }

  /**
   * Les formes d'ombre seules ne sont visibles que pendant la passe d'ombre (elle suit la mise en
   * liste de la passe principale dans renderer.render) : aucun appel de dessin a l'ecran.
   */
  shadowsOf(renderer: THREE.WebGLRenderer): void {
    const only = [...this.slots.values()].filter((s) => s.shadowOnly).map((s) => s.mesh!);
    const sm = renderer.shadowMap;
    const render = sm.render.bind(sm);
    sm.render = (...a: Parameters<typeof render>) => {
      for (const m of only) m.visible = m.count > 0;
      render(...a);
      for (const m of only) m.visible = false;
    };
  }

  /** Cree les maillages, une fois tout le pool monte. */
  build(): void {
    for (const s of this.slots.values()) {
      s.flash = new THREE.InstancedBufferAttribute(new Float32Array(s.cap), 1);
      s.flash.setUsage(THREE.DynamicDrawUsage);
      s.geo.setAttribute('zFlash', s.flash);
      const m = new THREE.InstancedMesh(s.geo, this.mat, s.cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.castShadow = s.cast;
      m.receiveShadow = false;
      m.frustumCulled = false;
      m.count = 0;
      m.visible = false;
      this.scene.add(m);
      s.mesh = m;
    }
    const e = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.eyeMat, this.rigs.length);
    e.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    e.castShadow = false;
    e.receiveShadow = false;
    e.frustumCulled = false;
    e.count = 0;
    e.visible = false;
    this.scene.add(e);
    this.eyes = e;
  }

  /** Recopie les zombies visibles dans les instances (apres leur mise a jour de l'image). */
  sync(nightK: number): void {
    const cam = this.camera;
    if (cam) {
      projView.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      frustum.setFromProjectionMatrix(projView);
    }
    for (const s of this.slots.values()) s.n = 0;
    const eyes = this.eyes!;
    const lit = nightK > 0.01 && !!cam;
    let ne = 0;
    for (const r of this.rigs) {
      const root = r.z.root;
      if (!root.visible) continue;
      if (cam) {
        sphere.center.set(root.position.x, root.position.y + 1, root.position.z);
        sphere.radius = 1.2 * root.scale.x + MARGIN;
        if (!frustum.intersectsSphere(sphere)) continue;
      }
      root.updateMatrixWorld(true);
      const f = r.z.flash;
      for (let i = 0; i < r.parts.length; i++) {
        const p = r.parts[i]!;
        if (!p.visible) continue;
        const s = r.slots[i]!;
        s.mesh!.setMatrixAt(s.n, p.matrixWorld);
        s.flash!.setX(s.n, f);
        s.n++;
        const o = s.shadow;
        if (o) o.mesh!.setMatrixAt(o.n++, p.matrixWorld);
      }
      if (lit) {
        eyeP.setFromMatrixPosition(r.eyes.matrixWorld);
        eyeS.setScalar(root.scale.x);
        eyeM.compose(eyeP, cam!.quaternion, eyeS);
        eyes.setMatrixAt(ne++, eyeM);
      }
    }
    for (const s of this.slots.values()) {
      const m = s.mesh!;
      m.count = s.n;
      m.visible = s.n > 0 && !s.shadowOnly;
      if (s.n > 0) {
        m.instanceMatrix.needsUpdate = true;
        s.flash!.needsUpdate = true;
      }
    }
    eyes.count = ne;
    eyes.visible = ne > 0;
    if (ne > 0) eyes.instanceMatrix.needsUpdate = true;
    this.eyeMat.opacity = 0.9 * nightK;
  }
}
