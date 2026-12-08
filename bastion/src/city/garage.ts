// Le garage du Refuge (chapitre 2) : un atelier de tole et d'acier sur la voie express, au bord est
// du poste de controle, la ou attend ton pick-up. Fond d'atelier plein a l'est (panneau a outils,
// rack a pneus, servante, compresseur), murets bas au nord et au sud (la camera plonge depuis le
// sud), porte roulante relevee a l'ouest. Le socle va dans le decor fige (bakeStatic : aucun appel de
// dessin de plus) ; le toit est fusionne a part et se replie quand le joueur approche (garage.ts).
// Emprise et murs : CP.garage (plan.ts). Le seuil ouest est ferme au joueur : le pick-up l'occupe.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import { box, corrugated, cyl, group, mixHex, rbox, shadow, vgrad } from '../kit';
import { sandbags, tire } from '../props';
import type { World } from '../world';
import { CP } from './plan';

const STEEL = 0x4a4f54;
const GALVA = 0x7d8378;
const KHAKI = 0x6f7458;
const TARP = 0x5d6844;
const DARK = 0x3a3d40;
const YELLOW = 0xd9b24a;
const BLACK = 0x2b2b2b;
/** Hauteur de l'egout du toit (origine du toit qui se replie). */
const ROOF_Y = 2.9;

/** Tole ondulee debout, ondes verticales, pied plus sombre (comme props.sheet). */
function wallSheet(w: number, h: number, color: number): THREE.Mesh {
  return vgrad(corrugated(w, h, color, 0, h / 2, 0), mixHex(color, 0x4a3a2a, 0.3), mixHex(color, 0xffffff, 0.06));
}

/** Bandes jaunes et noires le long de x (seuil, liseres). */
function stripes(len: number, wd: number, y: number, h: number, axis: 'x' | 'z'): THREE.Group {
  const g = new THREE.Group();
  const n = Math.max(2, Math.round(len / 0.3));
  for (let i = 0; i < n; i++) {
    const c = -len / 2 + (i + 0.5) * (len / n);
    const piece = axis === 'x' ? box(len / n, h, wd, i % 2 ? BLACK : YELLOW, c, y, 0) : box(wd, h, len / n, i % 2 ? BLACK : YELLOW, 0, y, c);
    g.add(piece);
  }
  return g;
}

/**
 * Pose le garage du Refuge : le socle dans la scene (fusionne au decor), le toit a part
 * (`w.garageLid`, dans `w.keep`), les quatre murs dans `w.walls`.
 */
export function cityGarage(scene: THREE.Scene, w: World): void {
  const G = CP.garage;
  const cx = (G.x0 + G.x1) / 2;
  const cz = (G.z0 + G.z1) / 2;
  const W = G.x1 - G.x0; // 5.7
  const D = G.z1 - G.z0; // 2.6
  const hx = W / 2;
  const hz = D / 2;
  // Repere local centre sur le garage, x vers l'est (porte a -hx), z vers le sud.
  const g = new THREE.Group();

  // Dalle de beton (au-dessus des pointilles de la voie), seuil jaune et noir, tache d'huile.
  g.add(box(W, 0.03, D, 0x8e8b84, 0, 0.015, 0));
  const sill = stripes(D - 0.1, 0.22, 0.034, 0.008, 'z');
  sill.position.x = -hx + 0.13;
  g.add(sill);
  g.add(cyl(0.7, 0.7, 0.006, 0x3a3833, 12, -1.2, 0.034, 0.1), cyl(0.32, 0.32, 0.006, 0x2f2d2a, 10, -0.7, 0.036, -0.3));

  // Six poteaux d'acier : coins et milieux des longs cotes.
  for (const x of [-hx + 0.07, 0, hx - 0.07]) for (const z of [-hz + 0.07, hz - 0.07]) g.add(box(0.14, 2.8, 0.14, STEEL, x, 1.4, z));

  // Fond d'atelier a l'est : tole galvanisee nervuree pleine hauteur.
  const back = wallSheet(D, 2.8, GALVA);
  back.rotation.y = Math.PI / 2;
  back.position.x = hx - 0.04;
  g.add(back);
  g.add(box(0.06, 0.08, D, STEEL, hx - 0.05, 2.76, 0), box(0.06, 0.08, D, STEEL, hx - 0.05, 0.06, 0));
  // Panneau a outils (silhouettes sombres des outils), au milieu du fond.
  const bx = hx - 0.1;
  g.add(box(0.03, 0.95, 1.25, 0x9a8a6a, bx, 1.75, 0));
  for (const [z, y, h, wd] of [[-0.45, 1.8, 0.55, 0.07], [-0.25, 1.85, 0.45, 0.05], [-0.05, 1.72, 0.6, 0.08], [0.18, 1.9, 0.3, 0.16], [0.42, 1.78, 0.5, 0.06]] as const) {
    g.add(box(0.02, h, wd, DARK, bx - 0.025, y, z));
  }
  // Rack a pneus dans le coin nord-est, au-dessus des roues du pick-up : deux pneus debout.
  const rackZ = -hz + 0.2;
  g.add(box(1.9, 0.05, 0.05, STEEL, hx - 1.05, 0.78, rackZ - 0.07), box(1.9, 0.05, 0.05, STEEL, hx - 1.05, 0.78, rackZ + 0.07));
  for (const x of [hx - 0.55, hx - 1.55]) {
    const t = tire();
    t.rotation.set(0, 0, 0);
    t.position.set(x, 1.3, rackZ);
    g.add(t);
  }
  // Coin sud-est : servante rouge (tiroirs) et compresseur (cuve debout, moteur sur le dessus).
  const sz = hz - 0.2;
  const red = 0xa8352a;
  g.add(
    rbox(0.44, 0.72, 0.22, red, 0.02, hx - 0.6, 0.44, sz),
    ...[0.3, 0.46, 0.62].map((y) => box(0.4, 0.015, 0.01, mixHex(red, 0x000000, 0.35), hx - 0.6, y, sz - 0.115)),
    box(0.44, 0.04, 0.24, DARK, hx - 0.6, 0.82, sz),
    ...[-0.17, 0.17].map((x) => cyl(0.035, 0.035, 0.05, BLACK, 6, hx - 0.6 + x, 0.04, sz)),
    cyl(0.12, 0.12, 0.62, 0xc9412f, 10, hx - 0.2, 0.35, sz + 0.02),
    box(0.2, 0.14, 0.18, DARK, hx - 0.2, 0.73, sz + 0.02),
    cyl(0.04, 0.04, 0.03, 0xe8e2c0, 8, hx - 0.2, 0.81, sz - 0.05),
  );

  // Murets nord et sud (h 0,8) : tole kaki sur lisses d'acier, sacs de sable aux coins ouest.
  for (const s of [-1, 1]) {
    const z = s * (hz - 0.03);
    const wall = wallSheet(W - 0.28, 0.72, KHAKI);
    wall.position.set(0, 0.04, z);
    g.add(wall, box(W - 0.14, 0.06, 0.08, STEEL, 0, 0.8, z), box(W - 0.14, 0.05, 0.06, STEEL, 0, 0.06, z));
    const bags = sandbags(0.62, 2, s > 0 ? 7 : 8);
    bags.position.set(-hx + 0.5, 0.03, s * (hz - 0.17));
    bags.scale.set(1, 1, 0.55);
    g.add(bags);
  }

  // La porte roulante relevee, a l'ouest : deux rails, le coffre d'enroulement (liseres jaunes et
  // noirs) et trois lames qui depassent dessous.
  const dx = -hx + 0.08;
  for (const z of [-hz + 0.08, hz - 0.08]) g.add(box(0.08, 2.75, 0.1, DARK, dx, 1.375, z));
  g.add(rbox(0.45, 0.45, 2.7, KHAKI, 0.04, dx + 0.12, 2.85, 0));
  for (const s of [-1, 1]) {
    const e = stripes(0.43, 0.02, 0, 0.43, 'x');
    e.rotation.z = Math.PI / 2;
    e.position.set(dx + 0.12, 2.85, s * 1.355);
    g.add(e);
  }
  for (let i = 0; i < 3; i++) g.add(box(0.05, 0.045, D - 0.2, mixHex(KHAKI, 0xffffff, 0.08 * i), dx + 0.06, 2.525 + i * 0.05, 0));
  // Un seul maillage a couleurs de sommets. bakeStatic range chaque maillage dans la tuile de 16 m de
  // son origine : on l'ancre juste a l'ouest de x 16, dans la tuile de la voie devant le Refuge (deja
  // dessinee depuis le camp et le poste de controle), plutot que dans celle du centre auto, qui
  // grandirait et se dessinerait alors depuis le camp est.
  const base = mergeColored(g);
  const ax = Math.min(cx, 15.9);
  for (const c of base.children) (c as THREE.Mesh).geometry?.translate(cx - ax, 0, 0);
  base.position.set(ax, 0, cz);
  scene.add(shadow(base));

  // Le toit : tole ondulee kaki presque plate (legere pente vers le sud), pannes d'acier, bache
  // rapiecee, baladeuse suspendue (sans lumiere). Pieces placees par rapport a l'egout (ROOF_Y).
  const roof = new THREE.Group();
  const tilt = Math.atan2(0.12, 3.0);
  const sheet = corrugated(6.1, 3.0, KHAKI, 0, 0, 0, Math.round(6.1 / 0.22));
  sheet.rotation.x = -Math.PI / 2;
  const slab = group(sheet);
  slab.rotation.x = tilt;
  slab.position.y = 0.28;
  roof.add(slab);
  const tarp = box(2.2, 0.03, 1.7, TARP, 0.9, 0.31, -0.3);
  tarp.rotation.x = tilt;
  const patch = box(0.6, 0.032, 0.5, mixHex(TARP, 0x8a7a50, 0.4), 1.4, 0.315, -0.5);
  patch.rotation.x = tilt;
  roof.add(tarp, patch);
  // Pannes posees sur les poteaux.
  for (const z of [-hz + 0.07, 0, hz - 0.07]) roof.add(box(W + 0.1, 0.1, 0.1, STEEL, 0, 0.05 + 0.12 * (0.5 - (z + hz) / D), z));
  // Bords roules devant et derriere (la tole penche : le bord sud est plus bas).
  for (const s of [-1, 1]) {
    const edge = cyl(0.045, 0.045, 6.1, mixHex(KHAKI, 0x000000, 0.2), 8, 0, 0.28 - s * 1.5 * Math.tan(tilt), s * 1.5);
    edge.rotation.z = Math.PI / 2;
    roof.add(edge);
  }
  // La baladeuse : cable qui pend d'une panne, cage jaune.
  roof.add(
    cyl(0.01, 0.01, 0.55, 0x1f1f1f, 4, 0.4, -0.27, 0),
    cyl(0.07, 0.07, 0.2, 0xffd27a, 8, 0.4, -0.62, 0),
    ...[0, 1, 2, 3].map((i) => box(0.012, 0.22, 0.012, 0x3a3a36, 0.4 + Math.cos(i * Math.PI / 2) * 0.08, -0.62, Math.sin(i * Math.PI / 2) * 0.08)),
  );
  const lid = mergeColored(roof);
  lid.position.set(cx, ROOF_Y, cz);
  shadow(lid);
  scene.add(lid);
  w.keep.add(lid);
  w.garageLid = lid;

  // Les murs (toujours la) : nord, sud, fond est, seuil ouest.
  w.walls.push(
    { x1: G.x0, z1: G.z0, x2: G.x1, z2: G.z0 },
    { x1: G.x0, z1: G.z1, x2: G.x1, z2: G.z1 },
    { x1: G.x1, z1: G.z0, x2: G.x1, z2: G.z1 },
    { x1: G.x0, z1: G.z0, x2: G.x0, z2: G.z1 },
  );
}
