// Les voitures du bouchon : quelques silhouettes fusionnees une fois (couleurs de sommets,
// carrosserie blanche teintee par instance), posees en maillages instancies par tuiles.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { C, box, cyl, group, plank, rbox, vmat } from '../kit';

export type CarKind = 'sedan' | 'hatch' | 'van' | 'pickup' | 'burnt';

const GLASS = 0x2b3136;
const TIRE = 0x262626;
const TRIM = 0x3a3a3a;

function wheels(g: THREE.Group, xs: number[], half: number, r = 0.33): void {
  for (const x of xs) {
    for (const s of [-1, 1]) {
      const t = cyl(r, r, 0.24, TIRE, 10, x, r, s * half);
      t.rotation.x = Math.PI / 2;
      g.add(t, cyl(r * 0.5, r * 0.5, 0.26, 0x8a9094, 8, x, r, s * half).rotateX(Math.PI / 2));
    }
  }
}

/** Une silhouette : carrosserie blanche (l'instance la teinte), vitres et pneus sombres. */
function carModel(kind: CarKind): THREE.Group {
  const g = new THREE.Group();
  const body = kind === 'burnt' ? 0x4a3f38 : 0xffffff;
  const roof = kind === 'burnt' ? 0x3a322d : 0xe9e9e9;
  if (kind === 'van') {
    g.add(rbox(4.6, 1.55, 1.9, body, 0.2, 0, 1.15, 0));
    g.add(box(0.06, 0.6, 1.6, GLASS, 2.31, 1.45, 0), box(1.0, 0.5, 0.06, GLASS, 1.6, 1.5, 0.96), box(1.0, 0.5, 0.06, GLASS, 1.6, 1.5, -0.96));
    g.add(plank(0.22, 0.22, 1.94, TRIM, 2.3, 0.5, 0), plank(0.22, 0.22, 1.94, TRIM, -2.3, 0.5, 0));
    g.add(box(1.2, 0.04, 0.05, TRIM, -0.4, 1.0, 0.96));
    wheels(g, [-1.5, 1.5], 0.86, 0.36);
  } else if (kind === 'pickup') {
    g.add(rbox(4.8, 0.72, 1.86, body, 0.18, 0, 0.78, 0));
    g.add(rbox(1.9, 0.66, 1.72, roof, 0.16, 0.7, 1.45, 0), box(1.94, 0.32, 1.76, GLASS, 0.7, 1.46, 0));
    // Benne : ridelles basses, fond sombre.
    g.add(box(2.1, 0.36, 0.08, body, -1.25, 1.3, 0.88), box(2.1, 0.36, 0.08, body, -1.25, 1.3, -0.88), box(0.08, 0.36, 1.84, body, -2.3, 1.3, 0));
    g.add(box(2.0, 0.04, 1.7, TRIM, -1.25, 1.15, 0));
    g.add(plank(0.22, 0.2, 1.9, TRIM, 2.4, 0.55, 0), plank(0.22, 0.2, 1.9, TRIM, -2.4, 0.55, 0));
    wheels(g, [-1.5, 1.5], 0.85, 0.36);
  } else {
    const L = kind === 'hatch' ? 3.7 : 4.3;
    g.add(rbox(L, 0.72, 1.8, body, 0.24, 0, 0.66, 0));
    const cx = kind === 'hatch' ? -0.35 : -0.15;
    const cw = kind === 'hatch' ? 2.1 : 2.3;
    g.add(rbox(cw, 0.6, 1.6, roof, 0.22, cx, 1.28, 0), box(cw + 0.06, 0.3, 1.64, GLASS, cx, 1.27, 0));
    g.add(plank(0.22, 0.2, 1.84, TRIM, L / 2 - 0.05, 0.5, 0), plank(0.22, 0.2, 1.84, TRIM, -L / 2 + 0.05, 0.5, 0));
    g.add(box(0.05, 0.12, 0.3, 0xe8e0c0, L / 2 + 0.06, 0.78, 0.6), box(0.05, 0.12, 0.3, 0xe8e0c0, L / 2 + 0.06, 0.78, -0.6));
    g.add(box(0.05, 0.12, 0.26, 0xb03a2e, -L / 2 - 0.06, 0.8, 0.62), box(0.05, 0.12, 0.26, 0xb03a2e, -L / 2 - 0.06, 0.8, -0.62));
    if (kind === 'burnt') g.add(box(1.4, 0.05, 1.2, 0x2b2622, 0.9, 1.03, 0));
    const wx = L / 2 - 0.85;
    wheels(g, [-wx, wx], 0.82);
  }
  return g;
}

const geos = new Map<CarKind, THREE.BufferGeometry>();
/** Geometrie fusionnee d'une silhouette (en cache). */
export function carGeo(kind: CarKind): THREE.BufferGeometry {
  let g = geos.get(kind);
  if (!g) {
    const m = mergeColored(carModel(kind), 0.02);
    g = (m.children[0] as THREE.Mesh).geometry;
    geos.set(kind, g);
  }
  return g;
}

/** Un modele de voiture isole (decor), teinte. */
export function carMesh(kind: CarKind, color: number): THREE.Mesh {
  // Teinte : on recolore la carrosserie (sommets blancs) sur une copie de la geometrie.
  const g = carGeo(kind).clone();
  const col = g.getAttribute('color') as THREE.BufferAttribute;
  const c = new THREE.Color(color);
  for (let i = 0; i < col.count; i++) col.setXYZ(i, col.getX(i) * c.r, col.getY(i) * c.g, col.getZ(i) * c.b);
  const m = new THREE.Mesh(g, vmat());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export interface CarPlace { kind: CarKind; x: number; z: number; ry: number; color: number; tilt?: number }

/** Les teintes des voitures (delavees par la poussiere). */
export const CAR_TONES = [0x8a3f30, 0x5f7a8a, 0xb8b4aa, 0x3f4a5a, 0x6f7a4a, 0xa8783e, 0xd8d2c4, 0x4f5f6a, 0x9a4a3a, 0x7d8790];

/** Pose les voitures en maillages instancies, une tuile de 24 m par silhouette (culling). */
export function placeCars(scene: THREE.Scene, list: CarPlace[]): void {
  const TILE = 24;
  const groups = new Map<string, CarPlace[]>();
  for (const p of list) {
    const k = `${p.kind}|${Math.floor(p.x / TILE)},${Math.floor(p.z / TILE)}`;
    let t = groups.get(k);
    if (!t) groups.set(k, (t = []));
    t.push(p);
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const col = new THREE.Color();
  const one = new THREE.Vector3(1, 1, 1);
  for (const [k, t] of groups) {
    const kind = k.split('|')[0] as CarKind;
    const mesh = new THREE.InstancedMesh(carGeo(kind), vmat(), t.length);
    t.forEach((p, i) => {
      q.setFromEuler(e.set(0, p.ry, p.tilt ?? 0));
      m4.compose(new THREE.Vector3(p.x, 0, p.z), q, one);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, col.setHex(kind === 'burnt' ? 0xffffff : p.color));
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

/** Le bus calcine (decor du bouchon) : caisse longue, vitres noircies, toit creve. */
export function burntBus(): THREE.Group {
  const shell = 0x5a4e46;
  const g = group(
    rbox(10.5, 2.6, 2.5, shell, 0.2, 0, 1.6, 0),
    box(10.2, 0.8, 2.54, 0x2b2622, 0, 2.1, 0),
    box(3, 0.1, 1.8, 0x1f1b18, 1.5, 2.92, 0),
    plank(0.3, 0.3, 2.52, 0x2b2622, 5.2, 0.6, 0),
  );
  for (const x of [-3.6, 3.4]) {
    for (const s of [-1, 1]) {
      const t = cyl(0.5, 0.5, 0.3, TIRE, 10, x, 0.45, s * 1.1);
      t.rotation.x = Math.PI / 2;
      g.add(t);
    }
  }
  // Traces de rouille et de suie.
  g.add(box(2.2, 0.6, 0.04, C.rustDark, -2.5, 1.0, 1.27), box(1.6, 0.5, 0.04, C.rust, 3.0, 1.1, -1.27));
  return g;
}
