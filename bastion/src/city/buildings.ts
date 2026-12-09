// Ville : les installations du Refuge et de la ville, leurs cinq aspects et leurs ruines.
// Rien de la vallee : atelier de grillage, cantine, dortoir, comptoir du troc, chantier
// de demolition, fonderie du centre auto, station de pompage, centrale a beton, groupe
// electrogene, helistation, camion radio ; poste de commandement, tentes, tente de
// quarantaine et hangar logistique pour les extensions.
// Les positions viennent toujours des parametres (ancres passees par main.ts). Chaque
// aspect tient dans 2 400 triangles et, une fois fige (consolidate), dans 3 maillages au
// plus : le corps fusionne, une piece lumineuse (fenetres, feu, balises), une piece qui
// bouge. Ce qui reste sous 0,6 m ne projette pas d'ombre. Pas de transparence, pas de
// lumiere creee : les lampes sont des materiaux dont main.ts regle l'emission la nuit.

import * as THREE from 'three';
import { mergeColored } from '../bake';
import type { Building } from '../buildings';
import { uniqueMat, rng } from '../kit';
import {
  BAG, BLACK, BLUE, BOARD, CNV, CONC, CONC2, CROSS, DARK, GALV, KHK, OLV, OLV2, PALLET, RED, RUST, RUST2, STEEL, TYRE, WHITE, YEL,
  G, at, bagRow, bar, bb, bx, cx, cy, cz, dome, drum8, flatRing, fuse, greenhouseRuin, hoop, ico, jerry, mcrate, mk, pallet, part,
  planterRuin, prismX, ring, rot, tent, trestle, tufts, wheel,
} from './beds';

export { cityBedDeco } from './beds';

type O = THREE.Object3D;
export interface CityAnchors { [id: string]: { x: number; z: number; ry?: number } }

const CONT = 0x6a754a;
const CREAM = 0xd8d2c4;
const PREFAB = 0xc8c4b8;
const SLATE = 0x46525a;
const HOLE = 0x2a2e30;
const TARP = 0x4f7f8a;
const SMOKE = 0xeeeee8;
const SOOT = 0x6a6a66;
const BURNT = 0x3a322d;
const BURNT2 = 0x4a3f38;
const ORANGE = 0xe8742a;

/** Lampe, fenetre : materiau propre au batiment (emission reglee la nuit par main.ts). */
function lampMat(color = SLATE, emissive = 0xffc870): THREE.MeshLambertMaterial {
  const m = uniqueMat(color, emissive);
  m.emissiveIntensity = 0;
  return m;
}
/** Feu de forge, de rechaud : rougeoie meme le jour quand ca travaille. */
function fireMat(): THREE.MeshLambertMaterial {
  const m = uniqueMat(0xff8a2a, 0xff5a1a);
  m.emissiveIntensity = 0.25;
  return m;
}

// ---------------------------------------------------------------- l'assemblage

/** Un batiment en cours de montage : pieces fixes, pieces lumineuses, pieces mobiles. */
class Bld {
  readonly g = new THREE.Group();
  readonly glow: THREE.Mesh[] = [];
  gm: THREE.MeshLambertMaterial | null = null;
  readonly live: O[] = [];
  anim?: Building['anim'];
  /** Tout sans ombre (helistation : une dalle au sol). */
  noShadow = false;

  /** Ajoute un morceau logique (la restauration les pose du bas vers le haut). */
  p(y: number, ...kids: O[]): this {
    this.g.add(part(y, ...kids));
    return this;
  }
  /** Materiau lumineux du batiment (un seul : une seule piece lumineuse fusionnee). */
  lit(m: THREE.MeshLambertMaterial): THREE.MeshLambertMaterial {
    this.gm = m;
    return m;
  }
  /** Une piece lumineuse (fenetre, lampe, braise). */
  win(w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    const m = bx(w, h, d, this.gm!, x, y, z);
    this.glow.push(m);
    return m;
  }
  /**
   * Une piece mobile fusionnee en un maillage, pivot en (px, py, pz) ; les pieces sont donnees
   * en coordonnees du batiment. `cast` : projette une ombre (sinon selon sa hauteur).
   */
  mov(px: number, py: number, pz: number, kids: O[], cast?: boolean): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    for (const k of kids) {
      k.position.x -= px;
      k.position.y -= py;
      k.position.z -= pz;
      pivot.add(k);
    }
    const m = mergeColored(pivot);
    const top = new THREE.Box3().setFromObject(m).max.y;
    m.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = cast ?? top > 0.6;
        o.receiveShadow = true;
      }
    });
    if (cast === false) m.userData.fx = true;
    this.g.add(m);
    this.live.push(m);
    return m;
  }

  /** Fige l'assemblage : piece lumineuse fusionnee, ombres selon la hauteur. */
  done(): Building {
    const g = this.g;
    const live = new Set(this.live);
    const lamps = new Set<O>(this.glow);
    const still = g.children.filter((c) => !live.has(c) && !lamps.has(c));
    const box = new THREE.Box3();
    for (const c of still) box.expandByObject(c);
    if (still.length && (this.noShadow || box.max.y <= 0.6)) {
      // Tout est bas : un seul maillage deja fusionne, sans ombre, que consolidate laisse tel quel.
      const tmp = new THREE.Group();
      for (const c of still) tmp.add(c);
      const m = mergeColored(tmp);
      m.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = false;
          o.receiveShadow = true;
        }
      });
      m.userData.keep = true;
      g.add(m);
    }
    if (this.glow.length && this.gm) {
      for (const m of this.glow) m.parent?.remove(m);
      const lamp = fuse(this.glow, this.gm);
      lamp.userData.lamp = true;
      if (this.noShadow) lamp.userData.keep = true;
      g.add(lamp);
    }
    g.visible = false;
    return { group: g, glowMats: this.gm ? [this.gm] : undefined, live: this.live.length ? this.live : undefined, anim: this.anim };
  }
}

// ---------------------------------------------------------------- l'etabli

/** L'etabli : treteaux d'acier, plateau, panneau a outils (long cote selon z, on travaille cote +x). */
function benchModel(): Building {
  const b = new Bld();
  b.lit(lampMat(0xffe7b0));
  const legs: O[] = [];
  for (const sz of [-0.95, 0.95]) for (const sx of [-0.35, 0.35]) legs.push(bb(0.06, 0.9, 0.06, DARK, sx, 0, sz));
  for (const sx of [-0.35, 0.35]) legs.push(bb(0.05, 0.05, 1.9, DARK, sx, 0.28, 0));
  b.p(0, ...legs, bb(0.72, 0.04, 2.0, PALLET, 0, 0.3, 0), jerry(0xc9412f, 0.1, 0.34, -0.6), mcrate(0.5, 0.3, 0.32, OLV, 0.05, 0.34, 0.4));
  b.p(0.9,
    bb(0.9, 0.07, 2.4, 0xc8b48a, 0, 0.88, 0),
    bb(0.22, 0.14, 0.18, BLUE, 0.25, 0.95, -0.8), bb(0.06, 0.06, 0.3, DARK, 0.4, 1.0, -0.8),
    cz(0.16, 0.06, DARK, 0.05, 1.11, 0.42), cz(0.16, 0.06, DARK, 0.05, 1.11, 0.62), cz(0.11, 0.2, GALV, 0.05, 1.11, 0.52),
    bb(0.3, 0.03, 0.05, RED, 0.25, 0.95, 0.0), rot(bb(0.3, 0.03, 0.05, RED, 0.27, 0.96, 0.05), 0, 0.4),
    mcrate(0.45, 0.22, 0.3, OLV2, 0.1, 0.95, 1.0),
  );
  b.p(1.0,
    bb(0.06, 1.75, 0.06, DARK, -0.42, 0, -1.1), bb(0.06, 1.75, 0.06, DARK, -0.42, 0, 1.1),
    bb(0.04, 0.72, 2.2, 0xb8a882, -0.42, 0.98, 0), bb(0.12, 0.04, 2.3, DARK, -0.4, 1.72, 0),
    bb(0.03, 0.22, 0.05, RED, -0.38, 1.2, -0.62), bb(0.03, 0.22, 0.05, RED, -0.38, 1.2, -0.52),
    rot(ring(0.12, 0.025, 0xb0b6ba, -0.37, 1.38, 0.25, 8, 3), 0, Math.PI / 2), rot(ring(0.1, 0.022, RUST, -0.37, 1.32, 0.6, 8, 3), 0, Math.PI / 2),
    bb(0.03, 0.3, 0.04, BOARD, -0.38, 1.12, 0.92), bb(0.04, 0.06, 0.14, DARK, -0.37, 1.42, 0.92),
    bar(-0.4, 1.74, -0.9, -0.15, 1.74, -0.9, 0.015, DARK),
  );
  b.g.add(b.win(0.13, 0.09, 0.13, -0.12, 1.69, -0.9));
  return b.done();
}

// ---------------------------------------------------------------- l'atelier de grillage

/** La machine a grillage : chassis, nappe de grillage, rouleau de sortie (la tete est a part). */
function weaver(): O[] {
  const out: O[] = [bb(2.4, 0.1, 0.8, STEEL, 0, 0.72, -0.1)];
  for (const sx of [-1.1, 1.1]) for (const sz of [-0.42, 0.22]) out.push(bb(0.08, 0.72, 0.08, DARK, sx, 0, sz));
  out.push(bb(1.5, 0.02, 0.7, 0xb8bcbe, 0.3, 0.82, -0.1), cz(0.27, 0.85, 0xa0a6a8, 1.35, 1.1, -0.1, 8), bb(0.45, 0.35, 0.4, BLUE, -0.9, 0.2, -0.1));
  return out;
}

/** Rateliers de bobines de fil au fond. */
function spoolRack(n: number): O[] {
  const out: O[] = [bb(0.06, 1.05, 0.06, DARK, -1.75, 0, -1.0), bb(0.06, 1.05, 0.06, DARK, -0.15, 0, -1.0), cx(0.03, 1.65, DARK, -0.95, 0.9, -1.0, 4)];
  for (let i = 0; i < n; i++) out.push(cx(0.2, 0.26, i % 2 ? GALV : 0x8f969c, -1.5 + i * 0.5, 0.9, -1.0, 8));
  return out;
}

function coils(x: number, z: number, n: number): O[] {
  const out: O[] = [];
  for (let i = 0; i < n; i++) out.push(rot(ring(0.28, 0.05, i % 2 ? 0x9aa0a3 : RUST, x + (i % 2) * 0.08, 0.05 + i * 0.1, z, 10, 3), Math.PI / 2));
  return out;
}

function sawModel(st: number): Building {
  const b = new Bld();
  if (st <= 2) {
    b.p(0, trestle(1.8, 0.8, 0.9, PALLET, 0, -0.2), ...coils(-1.6, 0.4, 3), bb(0.9, 0.12, 0.7, 0xb8bcbe, 1.5, 0, 0.6), bb(0.88, 0.04, 0.68, 0xa0a6a8, 1.52, 0.12, 0.62));
    b.p(0.9, bb(0.3, 0.03, 0.05, RED, -0.3, 0.9, -0.2), bb(0.25, 0.03, 0.05, RED, -0.2, 0.9, -0.1), cz(0.1, 0.12, GALV, 0.4, 0.98, -0.3));
    if (st === 1) {
      b.p(0, bb(0.06, 0.55, 0.06, DARK, 0.82, 0, -0.9), bb(0.06, 0.55, 0.06, DARK, 1.18, 0, -0.9));
      b.mov(1.0, 0.55, -0.9, [cx(0.25, 0.04, DARK, 0.86, 0.55, -0.9), cx(0.25, 0.04, DARK, 1.14, 0.55, -0.9), cx(0.17, 0.26, GALV, 1.0, 0.55, -0.9), cx(0.03, 0.4, DARK, 1.0, 0.55, -0.9, 4)]);
    } else {
      b.p(0, bb(0.08, 0.7, 0.5, DARK, 0.68, 0, -0.8), bb(0.08, 0.7, 0.5, DARK, 1.42, 0, -0.8), bar(1.42, 0.7, -0.8, 1.62, 0.9, -0.8, 0.03, RED));
      b.mov(1.05, 0.72, -0.8, [cx(0.22, 0.66, 0x8f969c, 1.05, 0.72, -0.8, 8), cx(0.26, 0.04, DARK, 0.75, 0.72, -0.8), cx(0.26, 0.04, DARK, 1.35, 0.72, -0.8)]);
      const poles: O[] = [];
      for (const sx of [-1.9, 1.9]) for (const sz of [-1.0, 1.0]) poles.push(bar(sx, 0, sz, sx, sz > 0 ? 2.3 : 2.0, sz, 0.04, DARK));
      const t = bx(3.95, 0.04, 2.1, TARP, 0, 2.15, 0);
      t.rotation.x = Math.atan2(0.3, 2.0);
      b.p(1.2, ...poles).p(2.1, t);
    }
  } else {
    b.p(0, ...weaver(), ...spoolRack(st >= 4 ? 3 : 2), ...coils(-1.75, 0.75, 2), cy(0.24, 0.9, 0xa0a6a8, 1.7, 0, 0.85, 8));
    // La tete de torsion (une ou deux) tourne quand l'atelier travaille.
    const heads: O[] = [cx(0.22, 0.16, YEL, -1.0, 1.05, -0.1, 8), bx(0.05, 0.5, 0.05, DARK, -1.0, 1.05, -0.1), bx(0.05, 0.05, 0.5, DARK, -1.0, 1.05, -0.1)];
    if (st === 5) heads.push(cx(0.18, 0.14, YEL, -0.45, 1.05, -0.1, 8), bx(0.05, 0.4, 0.05, DARK, -0.45, 1.05, -0.1));
    b.mov(-0.7, 1.05, -0.1, heads);
    if (st === 3) {
      const poles: O[] = [];
      for (const sx of [-1.95, 1.95]) for (const sz of [-1.05, 1.05]) poles.push(bar(sx, 0, sz, sx, sz > 0 ? 2.6 : 2.3, sz, 0.045, DARK));
      const t = bx(4.0, 0.04, 2.2, OLV, 0, 2.45, 0);
      t.rotation.x = Math.atan2(0.3, 2.1);
      b.lit(lampMat(0xffe7b0));
      b.p(1.3, ...poles).p(2.4, t);
      b.g.add(b.win(0.16, 0.1, 0.16, 0.2, 2.2, -0.4));
    } else {
      // Le conteneur ouvert cote sud (on voit la machine), portes rabattues sur les flancs.
      const c = st === 4 ? CONT : 0x5a6a72;
      const ribs: O[] = [];
      for (let i = 0; i < 7; i++) ribs.push(bb(0.08, 2.4, 0.04, mixDark(c), -1.8 + i * 0.6, 0.05, -1.12));
      b.p(0, bb(4.0, 0.08, 2.2, DARK, 0, 0, 0));
      b.p(0.1, bb(4.0, 2.5, 0.06, c, 0, 0.05, -1.07), ...ribs, bb(0.06, 2.5, 2.2, c, -1.97, 0.05, 0), bb(0.06, 2.5, 2.2, c, 1.97, 0.05, 0),
        bb(0.04, 2.3, 1.05, mixDark(c), -2.07, 0.12, 0.55), bb(0.04, 2.3, 1.05, mixDark(c), 2.07, 0.12, 0.55));
      for (const sx of [-2.0, 2.0]) b.p(0.1, bb(0.12, 2.55, 0.12, DARK, sx, 0, -1.1), bb(0.12, 2.55, 0.12, DARK, sx, 0, 1.1));
      b.p(2.5, bb(4.12, 0.1, 2.3, mixDark(c), 0, 2.55, 0));
      b.lit(lampMat(0xffe7b0));
      b.g.add(b.win(0.8, 0.06, 0.16, 0, 2.48, 0));
      if (st === 5) {
        b.p(2.6, bb(2.0, 0.4, 1.2, c, 0.2, 2.65, -0.2), bb(2.05, 0.06, 1.25, DARK, 0.2, 3.05, -0.2), cy(0.075, 0.9, DARK, 1.6, 2.65, -0.7, 6));
        b.g.add(b.win(1.6, 0.25, 0.02, 0.2, 2.85, 0.41));
      }
    }
  }
  b.anim = (dt, _t, busy) => {
    for (const l of b.live) l.rotation.x += dt * (busy ? 9 : 0.3);
  };
  return b.done();
}

function mixDark(c: number, k = 0.22): number {
  return new THREE.Color(c).multiplyScalar(1 - k).getHex();
}

// ---------------------------------------------------------------- la cantine

/** Vapeur : trois bouffees opaques fusionnees, qui montent quand la cantine travaille. */
function steam(b: Bld, x: number, y: number, z: number): { o: THREE.Group; y: number } {
  const o = b.mov(x, y, z, [ico(0.14, SMOKE, x, y, z), ico(0.18, SMOKE, x + 0.05, y + 0.28, z), ico(0.22, SMOKE, x - 0.04, y + 0.6, z + 0.03)], false);
  return { o, y };
}

function kitchenModel(st: number): Building {
  const b = new Bld();
  let s: { o: THREE.Group; y: number };
  let fire = false;
  if (st === 1) {
    // Rechaud a gaz, grande marmite, table pliante, bouteille.
    b.lit(fireMat());
    fire = true;
    const tri: O[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      tri.push(bar(-0.5 + Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38, -0.5 + Math.cos(a) * 0.28, 0.56, Math.sin(a) * 0.28, 0.025, DARK));
    }
    b.p(0, ...tri, rot(ring(0.3, 0.03, DARK, -0.5, 0.56, 0, 10, 3), Math.PI / 2), cy(0.15, 0.55, RED, -1.3, 0, -0.5, 8), cy(0.06, 0.1, DARK, -1.3, 0.55, -0.5, 6),
      bar(-1.2, 0.2, -0.45, -0.6, 0.4, -0.1, 0.015, BLACK), trestle(1.2, 0.6, 0.85, PALLET, 0.9, 0.1), mcrate(0.5, 0.35, 0.4, OLV, 1.4, 0, -0.8), mcrate(0.45, 0.3, 0.36, OLV2, 1.4, 0.35, -0.8, 0.3));
    b.p(0.6, cy(0.36, 0.42, 0x8a9097, -0.5, 0.58, 0, 10), cy(0.38, 0.04, 0x6f777e, -0.5, 0.98, 0, 10),
      cy(0.05, 0.1, 0xc9962e, 0.7, 0.85, 0.1, 6), cy(0.05, 0.1, 0xc9962e, 0.82, 0.85, 0.05, 6), cy(0.05, 0.1, 0x6f7a4a, 0.76, 0.95, 0.08, 6), bar(1.0, 0.86, 0.2, 1.3, 0.88, 0.0, 0.015, GALV));
    b.g.add(b.win(0.2, 0.14, 0.2, -0.5, 0.45, 0));
    s = steam(b, -0.5, 1.15, 0);
  } else if (st === 2) {
    // Remorque-cantine : caisse sur deux roues, volet releve en auvent, comptoir, cheminee.
    b.lit(lampMat(0xfff0c0));
    b.p(0, bb(2.6, 0.1, 1.3, DARK, 0, 0.4, -0.15), ...wheel(0.32, 0.2, 0, 0.32, -0.88).children.slice(), ...wheel(0.32, 0.2, 0, 0.32, 0.58).children.slice(),
      bar(-1.3, 0.45, -0.15, -1.85, 0.32, -0.15, 0.04, DARK), bb(0.08, 0.32, 0.08, DARK, -1.75, 0, -0.15));
    b.p(0.5, bb(2.6, 1.5, 1.5, OLV, 0, 0.5, -0.15), bb(1.8, 0.7, 0.02, HOLE, 0, 1.15, 0.61), bb(2.0, 0.05, 0.3, STEEL, 0, 1.1, 0.75));
    const flap = bx(2.0, 0.04, 0.6, OLV2, 0, 2.0, 0.88);
    flap.rotation.x = 0.35;
    b.p(1.9, flap, bar(-0.9, 1.15, 0.62, -0.9, 1.95, 1.1, 0.02, DARK), bar(0.9, 1.15, 0.62, 0.9, 1.95, 1.1, 0.02, DARK), cy(0.06, 0.6, DARK, 0.8, 2.0, -0.5, 6));
    b.g.add(b.win(1.7, 0.08, 0.02, 0, 1.75, 0.615));
    s = steam(b, 0.8, 2.8, -0.5);
  } else if (st === 3) {
    // Tente cantine : toit a deux pans sur quatre montants, rechauds sur table d'acier.
    b.lit(lampMat(0xffe7b0));
    const posts: O[] = [];
    for (const sx of [-1.55, 1.55]) for (const sz of [-0.95, 0.95]) posts.push(bar(sx, 0, sz, sx, 2.0, sz, 0.04, DARK));
    const legs: O[] = [];
    for (const sx of [-1.1, 1.1]) for (const sz of [-0.6, 0]) legs.push(bb(0.05, 0.85, 0.05, DARK, sx, 0, sz));
    b.p(0, ...legs, bb(2.4, 0.05, 0.7, STEEL, 0, 0.85, -0.3), trestle(2.0, 0.5, 0.85, PALLET, 0, 0.75), jerry(BLUE, 1.6, 0, 0.3), jerry(BLUE, 1.6, 0, 0.55));
    b.p(0.9, cy(0.25, 0.35, 0x8a9097, -0.6, 0.9, -0.3, 8), cy(0.22, 0.3, 0x8a9097, 0.5, 0.9, -0.3, 8), cy(0.05, 0.1, 0xc9962e, 0.3, 0.8, 0.75, 6), cy(0.05, 0.1, 0xc9962e, -0.2, 0.8, 0.7, 6));
    b.p(1.0, ...posts).p(2.0, prismX(3.3, [[-1.05, 0], [1.05, 0], [0, 0.65]], OLV, 0, 2.0, 0));
    b.g.add(b.win(0.12, 0.18, 0.12, 0, 1.78, 0.2));
    s = steam(b, -0.6, 1.4, -0.3);
  } else {
    // Cantine en conteneur : guichet au sud, auvent, comptoir, cheminee ; le refectoire en plus.
    b.lit(lampMat(0xfff0c0));
    const L = st === 4 ? 3.2 : 3.6;
    b.p(0, bb(L + 0.1, 0.1, 1.7, DARK, 0, 0, -0.1));
    b.p(0.1, bb(L, 2.3, 1.6, CREAM, 0, 0.1, -0.1), bb(2.0, 0.8, 0.02, HOLE, 0, 1.05, 0.71), bb(2.2, 0.05, 0.32, STEEL, 0, 1.0, 0.86));
    for (const sx of [-1, 1]) b.p(0.1, bb(0.1, 2.35, 0.1, mixDark(CREAM, 0.3), sx * L / 2, 0.08, 0.7), bb(0.1, 2.35, 0.1, mixDark(CREAM, 0.3), sx * L / 2, 0.08, -0.9));
    const aw = bx(st === 4 ? 2.3 : 3.3, 0.04, 0.5, st === 4 ? OLV2 : RED, 0, 2.05, 0.95);
    aw.rotation.x = 0.3;
    b.p(2.0, aw, bb(L + 0.06, 0.08, 1.66, mixDark(CREAM, 0.2), 0, 2.4, -0.1), cy(0.07, 1.0, DARK, 1.1, 2.4, -0.5, 6));
    b.g.add(b.win(1.9, 0.08, 0.02, 0, 1.8, 0.72));
    if (st === 5) {
      b.p(2.4, bb(0.7, 0.4, 0.6, GALV, -0.8, 2.48, -0.4), bb(0.4, 0.06, 0.4, DARK, -0.8, 2.88, -0.4));
      for (let i = 0; i < 7; i++) b.g.add(b.win(0.07, 0.07, 0.07, -1.5 + i * 0.5, 1.98 - 0.08 * Math.sin((i / 6) * Math.PI), 1.12));
    }
    s = steam(b, 1.1, 3.45, -0.5);
  }
  const gm = b.gm;
  b.anim = (_dt, t, busy) => {
    const k = (t * 0.7) % 1;
    s.o.position.y = s.y + k * 0.45;
    s.o.scale.setScalar(busy ? 0.6 + k * 0.7 : 0.001);
    if (fire && gm) gm.emissiveIntensity = busy ? 1 + Math.sin(t * 20) * 0.3 : 0.3;
  };
  return b.done();
}

// ---------------------------------------------------------------- le dortoir

function shelterModel(st: number): Building {
  const b = new Bld();
  b.lit(st >= 4 ? lampMat() : lampMat(0xffe7b0));
  if (st === 1) {
    // Tentes igloo, trois en rang, nattes devant.
    [KHK, OLV, TARP].forEach((c, i) => {
      const x = -1.95 + i * 1.95;
      b.p(0, dome(0.98, c, x, 0, 0, 1.1), bb(0.55, 0.55, 0.08, mixDark(c, 0.4), x, 0, 0.94), bb(0.6, 0.03, 0.5, 0x6f8fb0, x + 0.1, 0, 1.25));
    });
    b.p(0, mcrate(0.4, 0.3, 0.3, OLV2, 0.98, 0, 0.95));
    b.g.add(b.win(0.1, 0.16, 0.1, 0.98, 0.38, 0.95));
  } else if (st <= 3) {
    // Grande tente militaire (sur plancher au niveau 3), porte a l'est, pans roules au sud.
    const y0 = st === 3 ? 0.25 : 0;
    const c = st === 3 ? 0x6f7a4a : OLV;
    if (st === 3) b.p(0, bb(6.2, 0.25, 2.7, BOARD, 0, 0, 0), bb(0.3, 0.12, 0.8, BOARD, 3.15, 0, 0));
    b.p(y0, tent(5.8, 2.4, st === 3 ? 1.3 : 1.2, st === 3 ? 2.75 : 2.4, c, 0, y0, 0), bb(0.05, 1.25, 0.9, HOLE, 2.92, y0, 0));
    const flaps: O[] = [];
    for (const x of [-1.9, 0, 1.9]) flaps.push(cx(0.06, 0.8, mixDark(c, 0.25), x, y0 + 1.05, 1.24, 6));
    for (const x of [-2.6, -0.9, 0.9, 2.6]) flaps.push(bb(0.05, 0.25, 0.05, BOARD, x, 0, 1.42));
    b.p(y0 + 0.5, ...flaps);
    if (st === 3) b.p(2.5, cy(0.05, 0.7, DARK, -1.6, 2.55, 0.5, 6));
    b.g.add(b.win(0.1, 0.16, 0.1, 3.05, y0 + 1.1, 0.62));
  } else {
    // Prefabrique sur cales, fenetres au sud, porte a l'est ; renforce : volets d'acier, sacs, clim.
    const blocks: O[] = [];
    for (const x of [-2.6, 0, 2.6]) for (const z of [-0.9, 0.9]) blocks.push(bb(0.3, 0.2, 0.3, CONC2, x, 0, z));
    b.p(0, ...blocks);
    const frames: O[] = [];
    for (const x of [-1.9, 0, 1.9]) frames.push(bb(0.86, 0.66, 0.02, DARK, x, 1.2, 1.205));
    b.p(0.2, bb(6.0, 2.5, 2.4, PREFAB, 0, 0.2, 0), ...frames, bb(0.02, 2.0, 0.9, 0x6f7a7a, 3.01, 0.2, 0), bb(0.24, 0.2, 0.9, STEEL, 3.13, 0, 0));
    b.p(2.7, bb(6.1, 0.12, 2.5, 0x9a968c, 0, 2.7, 0));
    for (const x of [-1.9, 0, 1.9]) b.g.add(b.win(0.76, 0.56, 0.02, x, 1.53, 1.215));
    if (st === 5) {
      const sh: O[] = [];
      for (const x of [-1.9, 0, 1.9]) sh.push(bb(0.95, 0.08, 0.14, STEEL, x, 1.9, 1.27));
      b.p(0.3, ...sh, bagRow(1.0, 3, -0.95, 0, 1.27, 0, 11), bagRow(1.0, 3, 0.95, 0, 1.27, 0, 12), bagRow(0.8, 3, -2.75, 0, 1.27, 0, 13));
      b.p(2.8, bb(0.8, 0.5, 0.6, WHITE, 1.8, 2.82, -0.4), bb(0.5, 0.04, 0.5, DARK, 1.8, 3.32, -0.4), bar(-2.6, 2.82, -0.8, -2.6, 3.6, -0.8, 0.02, DARK));
    }
  }
  return b.done();
}

// ---------------------------------------------------------------- le comptoir du troc

/** Le comptoir, dans le mur sud (W 7,4) : plateau a 1 m ; rien d'opaque au-dessus de 1,6 m sauf l'auvent au-dessus du comptoir. */
function stallModel(st: number): Building {
  const b = new Bld();
  const W = 7.4;
  const hw = W / 2;
  if (st === 1) {
    const cr: O[] = [];
    for (let i = 0; i < 7; i++) cr.push(mcrate(0.9, 0.9, 0.85, [OLV, KHK, 0x6f7a4a][i % 3]!, -3.2 + i * (6.4 / 6), 0, 0, i % 2 ? 0.05 : -0.04));
    b.p(0, ...cr).p(0.9, bb(7.2, 0.06, 0.45, PALLET, 0, 0.92, -0.22), bb(7.1, 0.06, 0.42, mixDark(PALLET, 0.1), 0, 0.92, 0.22));
  } else if (st === 2) {
    b.p(0, trestle(2.4, 0.9, 1.0, WHITE, -2.45, 0), trestle(2.4, 0.9, 1.0, WHITE, 0, 0), trestle(2.4, 0.9, 1.0, WHITE, 2.45, 0),
      bb(7.2, 0.75, 0.02, TARP, 0, 0.15, 0.46), jerry(RED, -3.0, 0, -0.2), jerry(BLUE, 2.9, 0, -0.1));
  } else if (st === 3) {
    b.p(0, bagRow(7.2, 4, 0, 0, -0.21, 0, 21), bagRow(7.2, 4, 0, 0, 0.21, 0, 22)).p(0.9, bb(7.4, 0.1, 0.95, BOARD, 0, 0.9, 0));
  } else {
    // Guichet en conteneur, auvent sur montants fins au-dessus du comptoir seulement.
    const c = st === 4 ? CONT : BLUE;
    const ribs: O[] = [];
    for (let i = 0; i < 12; i++) ribs.push(bb(0.06, 0.84, 0.03, mixDark(c), -3.3 + i * 0.6, 0.04, 0.44));
    b.p(0, bb(7.2, 0.92, 0.85, c, 0, 0, 0), ...ribs).p(0.9, bb(7.4, 0.08, 0.95, STEEL, 0, 0.92, 0));
    const posts = [bar(-hw + 0.1, 0, -0.35, -hw + 0.1, 2.25, -0.35, 0.04, DARK), bar(hw - 0.1, 0, -0.35, hw - 0.1, 2.25, -0.35, 0.04, DARK)];
    const canopy = bx(7.6, 0.05, 1.0, st === 4 ? OLV2 : 0x2f5a6a, 0, 2.27, 0);
    const band = bx(7.6, 0.12, 0.03, RED, 0, 2.2, 0.485);
    canopy.userData.canopy = true;
    band.userData.canopy = true;
    b.p(1.0, ...posts).p(2.2, canopy, band);
    if (st === 5) {
      b.lit(lampMat(0xfff0c0, 0xffd27a));
      for (let i = 0; i < 12; i++) {
        const m = b.win(0.08, 0.08, 0.08, -3.3 + i * 0.6, 2.12 - 0.1 * Math.sin((i / 11) * Math.PI), 0.4);
        m.userData.canopy = true;
        b.g.add(m);
      }
      b.p(0, mcrate(0.6, 0.6, 0.5, OLV, -4.05, 0, -0.05), bb(0.6, 0.5, 0.42, 0x3f78a8, 4.05, 0, -0.05), bb(0.62, 0.06, 0.44, WHITE, 4.05, 0.5, -0.05));
    }
  }
  return b.done();
}

// ---------------------------------------------------------------- le chantier de demolition

function quarryModel(st: number): Building {
  const b = new Bld();
  const heap = (x: number, z: number, s: number): O[] => [ico(0.5 * s, CONC2, x, 0.12 * s, z, 1.3, 0.5, 1), ico(0.35 * s, CONC, x + 0.35 * s, 0.1 * s, z - 0.2 * s, 1.2, 0.55, 1), bb(0.3, 0.15, 0.2, CONC, x - 0.4 * s, 0, z + 0.3 * s)];
  const barrow = (x: number, z: number, ry: number): O => at(G(rot(bb(0.65, 0.25, 0.5, 0x3f6a4a, 0, 0.25, 0), 0, 0, -0.08), ...wheel(0.17, 0.08, 0.42, 0.17, 0).children.slice(),
    bar(0.0, 0.3, -0.2, -0.65, 0.55, -0.22, 0.025, DARK), bar(0.0, 0.3, 0.2, -0.65, 0.55, 0.22, 0.025, DARK), bb(0.04, 0.25, 0.04, DARK, -0.15, 0, -0.2), bb(0.04, 0.25, 0.04, DARK, -0.15, 0, 0.2)), x, 0, z, ry);
  if (st === 1) {
    b.p(0, barrow(0.6, 0.7, 0.3), ...heap(-0.6, 0.3, 1), bar(-0.9, 0, -0.6, -1.0, 0.85, -0.8, 0.025, BOARD), bb(0.1, 0.1, 0.25, DARK, -1.0, 0.82, -0.8),
      bar(0.8, 0.02, -0.7, 1.3, 0.05, -0.2, 0.025, BOARD), bb(0.35, 0.05, 0.06, DARK, 1.32, 0.03, -0.18));
  } else if (st === 2) {
    const legs: O[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.3;
      legs.push(bar(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3, 0, 3.2, 0, 0.05, DARK));
    }
    b.p(0, barrow(1.0, 1.0, 0.5), ...heap(-0.9, 0.8, 0.8), bar(0.6, 0, -0.9, 0.9, 2.0, -1.1, 0.04, RED), bar(-0.5, 0, -1.0, -0.8, 2.0, -1.25, 0.04, RED));
    b.p(1.5, ...legs, bar(0, 3.15, 0, 0, 1.6, 0, 0.015, GALV), bb(0.18, 0.3, 0.14, YEL, 0, 1.75, 0), bb(0.8, 0.2, 0.5, CONC, 0, 1.0, 0));
  } else if (st === 3) {
    // Mini-pelle : chenilles, tourelle jaune, cabine ouverte, fleche et godet.
    const posts: O[] = [];
    for (const px of [-0.05, 0.4]) for (const pz of [-0.35, 0.35]) posts.push(bar(px, 0.9, pz, px, 1.85, pz, 0.025, DARK));
    const boom = bx(0.95, 0.16, 0.14, YEL, 0.8, 1.15, 0.3);
    boom.rotation.z = 0.65;
    const arm = bx(0.75, 0.12, 0.12, YEL, 1.3, 0.95, 0.3);
    arm.rotation.z = -1.0;
    b.p(0, bb(1.3, 0.32, 0.3, DARK, 0, 0, -0.42), bb(1.3, 0.32, 0.3, DARK, 0, 0, 0.42), ...heap(-1.0, 1.0, 0.8));
    b.p(0.34, bb(1.0, 0.55, 0.9, YEL, -0.1, 0.34, 0), bb(0.3, 0.45, 0.9, DARK, -0.62, 0.4, 0), bb(0.35, 0.3, 0.35, BLACK, 0.15, 0.89, -0.1));
    b.p(1.2, ...posts, bb(0.6, 0.06, 0.82, YEL, 0.17, 1.85, 0), boom, arm, bb(0.3, 0.25, 0.35, DARK, 1.42, 0.3, 0.3));
  } else if (st === 4) {
    // Concasseur a machoires sur chenilles : tremie, machoire, tapis de sortie, tas de gravats.
    const hop = mk(new THREE.CylinderGeometry(0.75, 0.38, 0.6, 4, 1), YEL, -0.35, 1.35, 0);
    hop.rotation.y = Math.PI / 4;
    const belt = bar(0.6, 0.55, 0, 1.45, 1.05, -0.95, 0.17, DARK, 4);
    belt.rotateY(Math.PI / 4);
    b.p(0, bb(2.2, 0.3, 0.3, DARK, 0, 0, -0.45), bb(2.2, 0.3, 0.3, DARK, 0, 0, 0.45), ico(0.5, CONC2, 1.1, 0.12, -1.05, 1.0, 0.5, 0.9), ...heap(-1.15, 1.05, 0.6));
    b.p(0.3, bb(1.8, 0.7, 0.9, YEL, 0, 0.3, 0), bb(0.5, 0.5, 0.6, DARK, 0.45, 1.0, 0), belt).p(1.3, hop);
  } else {
    // Grue de demolition : porteur sur chenilles, fleche en treillis, boule au bout du cable.
    const boom: O[] = [];
    for (const z of [-0.15, 0.15]) boom.push(bar(0.2, 1.2, z, 1.25, 3.9, z, 0.045, YEL));
    for (let i = 1; i < 5; i++) {
      const k = i / 5;
      boom.push(bar(0.2 + 1.05 * k, 1.2 + 2.7 * k, -0.15, 0.2 + 1.05 * k, 1.2 + 2.7 * k, 0.15, 0.03, YEL));
    }
    b.p(0, bb(1.4, 0.35, 0.3, DARK, 0, 0, -0.5), bb(1.4, 0.35, 0.3, DARK, 0, 0, 0.5), ...heap(-0.95, 0.85, 0.7));
    b.p(0.35, bb(1.2, 0.8, 1.0, YEL, 0, 0.35, 0), bb(0.5, 0.6, 0.5, SLATE, 0.35, 1.15, 0.25), bb(0.4, 0.5, 1.0, DARK, -0.55, 1.15, 0));
    b.p(1.5, ...boom, bar(1.25, 3.85, 0, 1.25, 2.0, 0, 0.012, BLACK), ico(0.24, DARK, 1.25, 1.78, 0));
  }
  return b.done();
}

// ---------------------------------------------------------------- la fonderie du centre auto

function foundryModel(st: number): Building {
  const b = new Bld();
  const fm = b.lit(fireMat());
  const anvil = (x: number, z: number): O[] => [cy(0.2, 0.5, BOARD, x, 0, z, 8), bb(0.45, 0.15, 0.14, DARK, x, 0.5, z)];
  if (st === 1) {
    // Forge de fortune : tambour de frein sur pieds, braises, rail en enclume, seau.
    const legs: O[] = [];
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      legs.push(bar(-0.6 + Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4, -0.6 + Math.cos(a) * 0.25, 0.76, Math.sin(a) * 0.25, 0.03, DARK));
    }
    b.p(0, ...legs, ...anvil(0.5, -0.3), cy(0.18, 0.3, GALV, 0.5, 0, 0.5, 8), ico(0.4, RUST, 1.4, 0.1, 0.5, 1.2, 0.5, 1),
      bb(0.3, 0.25, 0.25, BLUE, -1.2, 0, 0.3), bar(-1.05, 0.15, 0.25, -0.75, 0.75, 0.05, 0.03, DARK));
    b.p(0.75, cy(0.32, 0.22, DARK, -0.6, 0.75, 0, 10));
    b.g.add(b.win(0.4, 0.04, 0.4, -0.6, 0.98, 0));
  } else {
    // Four (a gaz, puis a induction, puis aciérie), bouteilles, enclume.
    if (st <= 3) {
      b.p(0, bb(0.08, 0.7, 0.08, DARK, -0.98, 0, -0.28), bb(0.08, 0.7, 0.08, DARK, -0.22, 0, -0.28), bb(0.08, 0.7, 0.08, DARK, -0.98, 0, 0.28), bb(0.08, 0.7, 0.08, DARK, -0.22, 0, 0.28),
        cy(0.15, 0.6, RED, -1.6, 0, 0.6, 8), cy(0.15, 0.6, RED, -1.95, 0, 0.3, 8), ...anvil(0.4, -0.6));
      b.p(0.7, bb(0.9, 0.7, 0.7, 0x8a9097, -0.6, 0.7, 0), bb(0.95, 0.08, 0.75, DARK, -0.6, 1.4, 0), bar(-1.6, 0.6, 0.6, -1.0, 0.9, 0.2, 0.015, BLACK));
      b.g.add(b.win(0.36, 0.26, 0.02, -0.6, 1.05, -0.36));
      if (st === 3) {
        const tl: O[] = [];
        for (const sx of [0.3, 1.5]) for (const sz of [0.0, 0.6]) tl.push(bb(0.05, 0.85, 0.05, DARK, sx, 0, sz));
        b.p(0, ...tl, bb(1.4, 0.06, 0.7, STEEL, 0.9, 0.85, 0.3), bb(0.4, 0.5, 0.55, BLUE, 1.8, 0.1, -0.65), cz(0.1, 0.5, TYRE, 1.65, 0.1, -0.65, 6),
          bb(1.6, 0.08, 0.08, RUST, 0.6, 0, -1.15), bb(1.6, 0.08, 0.08, RUST2, 0.7, 0.08, -1.12), bb(1.4, 0.08, 0.08, RUST, 0.5, 0.16, -1.15));
        b.p(0.2, bar(0.35, 0, 1.1, 0.35, 1.75, 1.1, 0.025, DARK), bar(1.45, 0, 1.1, 1.45, 1.75, 1.1, 0.025, DARK), bb(1.05, 1.4, 0.03, 0x8a3020, 0.9, 0.3, 1.1));
      }
    } else {
      // Auvent de tole sur poteaux, four a induction (creuset et bobines), armoire de commande.
      const big = st === 5;
      const posts: O[] = [];
      for (const sx of [-2.0, 2.0]) for (const sz of [-1.2, 1.2]) posts.push(bar(sx, 0, sz, sx, 3.4, sz, 0.06, DARK));
      const cr = big ? 0.6 : 0.42;
      b.p(0, bb(0.9, 0.5, 0.9, DARK, -0.7, 0, 0), bb(0.7, 1.6, 0.45, 0xb8b4aa, 0.6, 0, -0.9), bb(0.5, 0.06, 0.02, CROSS, 0.6, 1.3, -0.67));
      b.p(0.5, cy(cr, big ? 1.2 : 0.9, 0x6a6f73, -0.7, 0.5, 0, 10), cy(cr + 0.03, 0.06, RUST2, -0.7, 0.75, 0, 10), cy(cr + 0.03, 0.06, RUST2, -0.7, 1.1, 0, 10));
      b.g.add(b.win(cr * 1.3, 0.04, cr * 1.3, -0.7, (big ? 1.7 : 1.4) + 0.02, 0));
      const moulds: O[] = [];
      for (let i = 0; i < 4; i++) moulds.push(bb(0.26, 0.1, 0.16, DARK, 0.2 + i * 0.38, 0, 0.9));
      b.p(0, ...moulds);
      for (let i = 0; i < 4; i++) b.g.add(b.win(0.18, 0.04, 0.1, 0.2 + i * 0.38, 0.11, 0.9));
      b.p(1.5, ...posts).p(3.4, bb(4.3, 0.08, 2.6, 0x8a8f91, 0, 3.4, 0));
      if (big) {
        b.p(1.0, cy(0.18, 4.6, DARK, -1.7, 0, -0.9, 8), bb(3.0, 0.1, 0.1, YEL, 0.3, 2.8, 0.1), bar(0.6, 2.8, 0.1, 0.6, 2.0, 0.1, 0.012, BLACK), cy(0.25, 0.35, DARK, 0.6, 1.65, 0.1, 8));
      }
    }
  }
  b.anim = (_dt, t, busy) => { fm.emissiveIntensity = busy ? 1.2 + Math.sin(t * 16) * 0.3 : 0.25; };
  return b.done();
}

// ---------------------------------------------------------------- la station de pompage

/**
 * Sur le quai : un ponton (x +-0,75, de z -0,6 a 2) ou l'on se tient pour pomper (a z 1,3),
 * l'equipement sur les cotes, jamais dans l'allee ; rien d'opaque au-dessus de 1,8 m.
 */
function dockModel(st: number): Building {
  const b = new Bld();
  let spin: 'x' | 'z' | 'lever' | 'swing' = 'x';
  const piles: O[] = [];
  for (const sx of [-0.7, 0.7]) for (const z of [0.6, 1.9]) piles.push(bb(0.12, 0.8, 0.12, DARK, sx, -0.75, z));
  if (st === 1) {
    b.p(-0.2, ...piles, at(pallet(0, 0, 0), 0, -0.08, -0.1, Math.PI / 2), at(pallet(0, 0, 0), 0, -0.08, 0.95, Math.PI / 2), at(pallet(0, 0, 0), 0, -0.1, 1.45, Math.PI / 2 + 0.04));
    b.p(0, drum8(BLUE, 1.0, 0, -0.5), cy(0.2, 0.3, GALV, 1.0, 0.88, -0.5, 8), bb(0.06, 0.06, 0.12, DARK, 1.0, 0.3, -0.18), jerry(BLUE, -1.0, 0, -0.5), jerry(BLUE, -1.1, 0, -0.25),
      bar(0.55, 0, 1.95, 0.55, 1.4, 1.95, 0.035, BOARD), bar(0.55, 1.4, 1.95, 0, 1.4, 1.95, 0.03, BOARD));
    b.mov(0, 1.4, 1.95, [bar(0, 1.4, 1.95, 0, 0.35, 1.95, 0.012, 0xc9b07a), cy(0.14, 0.25, GALV, 0, 0.1, 1.95, 8)]);
    spin = 'swing';
  } else {
    const concrete = st >= 4;
    b.p(-0.2, ...piles, bb(1.5, 0.08, 2.6, concrete ? CONC : BOARD, 0, -0.02, 0.7));
    if (st === 2) {
      // Pompe a bras sur un petit ponton lateral, a portee de la place de pompage.
      b.p(0, bb(0.6, 0.08, 0.8, BOARD, 1.05, -0.02, 1.3), cy(0.09, 0.95, BLUE, 1.0, 0, 1.3, 8), bb(0.2, 0.2, 0.2, BLUE, 1.0, 0.95, 1.3), bar(1.0, 0, 1.3, 1.2, -0.6, 1.6, 0.04, DARK),
        bb(0.12, 0.06, 0.06, BLUE, 0.85, 0.85, 1.3), drum8(BLUE, 1.0, 0, -0.5), jerry(BLUE, -1.0, 0, -0.5));
      b.mov(1.0, 1.12, 1.3, [bar(1.0, 1.12, 1.3, 0.55, 1.36, 1.3, 0.03, DARK), bb(0.06, 0.06, 0.1, BLACK, 0.55, 1.36, 1.3)]);
      spin = 'lever';
    } else {
      // Motopompe, puis pompe electrique ; cuve en cage sur le quai ; main courante.
      const side = concrete ? CONC : BOARD;
      b.p(0, bb(0.6, 0.08, 1.2, side, 1.05, -0.02, 1.2), bar(1.05, 0.2, 1.4, 1.25, -0.6, 1.75, 0.05, BLUE));
      if (st === 3) {
        b.p(0, bb(0.6, 0.06, 0.45, DARK, 1.05, 0.06, 1.1), bb(0.35, 0.35, 0.3, RED, 1.0, 0.12, 1.1), cy(0.12, 0.25, 0x8a9097, 1.05, 0.12, 1.45, 8),
          bb(0.9, 0.9, 0.9, WHITE, -1.05, 0, -0.5), cy(0.1, 0.06, BLUE, -1.05, 0.9, -0.5, 6), bar(0.9, 0.2, 1.1, -0.6, 0.2, -0.3, 0.035, BLACK));
        const cage: O[] = [];
        for (const sx of [-1.48, -0.62]) for (const sz of [-0.93, -0.07]) cage.push(bb(0.03, 0.95, 0.03, GALV, sx, 0, sz));
        b.p(0, ...cage);
        b.mov(1.23, 0.3, 1.1, [cx(0.14, 0.05, DARK, 1.23, 0.3, 1.1, 8), bx(0.03, 0.22, 0.03, YEL, 1.26, 0.3, 1.1)]);
      } else {
        b.lit(lampMat(0xfff0c0));
        const rail: O[] = [];
        for (const sx of [-0.74, 0.74]) {
          for (const z of [0.1, 1.0, 1.9]) rail.push(bar(sx, 0, z, sx, 1.0, z, 0.025, YEL));
          rail.push(bar(sx, 1.0, 0.1, sx, 1.0, 1.9, 0.02, YEL));
        }
        b.p(0.1, ...rail, bb(0.4, 0.3, 0.3, BLUE, 1.05, 0.06, st === 5 ? 1.5 : 1.3), bar(1.05, 0.25, 1.3, 1.05, 0.25, -0.8, 0.05, BLUE),
          bar(-1.0, 0, -0.55, -1.0, 2.8, -0.55, 0.04, DARK), bar(-1.0, 2.8, -0.55, -0.85, 2.8, -0.55, 0.02, DARK));
        b.g.add(b.win(0.14, 0.08, 0.14, -0.85, 2.74, -0.55));
        if (st === 4) {
          b.p(0, bb(0.45, 1.2, 0.4, 0xb8b4aa, 1.05, 0.06, 0.45), bb(0.9, 0.9, 0.9, WHITE, -1.05, 0, 0.2));
        } else {
          b.p(0, bb(0.6, 0.08, 1.2, CONC, -1.1, -0.02, 0.5), cy(0.37, 1.6, WHITE, -1.1, 0.06, 0.5, 10), bar(-0.8, 0.3, 0.5, -0.8, 0.3, -0.8, 0.05, BLUE),
            bb(0.62, 1.64, 1.2, CREAM, 1.12, 0.06, 0.4));
          b.p(1.7, bb(0.72, 0.08, 1.3, STEEL, 1.12, 1.7, 0.4), cy(0.39, 0.06, mixDark(WHITE, 0.2), -1.1, 1.66, 0.5, 10));
          b.p(1.0, bb(0.02, 0.4, 0.5, SLATE, 0.8, 0.9, 0.4));
        }
        b.mov(1.25, 0.21, st === 5 ? 1.5 : 1.3, [cx(0.12, 0.04, DARK, 1.25, 0.21, st === 5 ? 1.5 : 1.3, 8), bx(0.03, 0.2, 0.03, YEL, 1.27, 0.21, st === 5 ? 1.5 : 1.3)]);
      }
    }
  }
  const mode = spin;
  b.anim = (dt, t, busy) => {
    for (const l of b.live) {
      if (mode === 'swing') l.rotation.z = busy ? Math.sin(t * 4) * 0.2 : 0;
      else if (mode === 'lever') l.rotation.z = busy ? Math.sin(t * 6) * 0.35 : 0;
      else l.rotation.x += dt * (busy ? 14 : 0);
    }
  };
  return b.done();
}

// ---------------------------------------------------------------- la centrale a beton

function brickModel(st: number): Building {
  const b = new Bld();
  // La toupie : tourne autour de son axe (y local), penchee de 0,5 rad.
  const drum = (x: number, y: number, z: number, r: number): void => {
    const d = b.mov(x, y, z, [cy(r, r * 1.5, 0x8a3f30, x, y - r * 0.75, z, 10, r * 0.55), cy(r * 1.03, 0.06, YEL, x, y - 0.05, z, 10)]);
    d.rotation.x = 0.5;
  };
  const blocks = (x: number, z: number, n: number, y0 = 0): O[] => {
    const out: O[] = [];
    for (let i = 0; i < n; i++) out.push(bb(0.4, 0.2, 0.2, CONC, x + (i % 3) * 0.45, y0 + Math.floor(i / 3) * 0.21, z));
    return out;
  };
  const stack = (x: number, z: number): O[] => [pallet(x, 0, z), bb(1.0, 0.6, 0.7, CONC, x, 0.14, z), bb(1.02, 0.02, 0.72, CONC2, x, 0.34, z), bb(1.02, 0.02, 0.72, CONC2, x, 0.54, z)];
  if (st === 1) {
    const moulds: O[] = [];
    for (let i = 0; i < 6; i++) moulds.push(bb(0.4, 0.2, 0.2, 0x7a7a72, 0.4 + (i % 3) * 0.6, 0, -0.6 + Math.floor(i / 3) * 0.5));
    b.p(0, bb(0.06, 0.7, 0.06, DARK, -1.25, 0, 0), bb(0.06, 0.7, 0.06, DARK, -0.55, 0, 0), ...moulds, ...blocks(0.4, 0.6, 6),
      bb(0.5, 0.15, 0.35, CREAM, -1.6, 0, 0.8), bb(0.5, 0.15, 0.35, CREAM, -1.55, 0.15, 0.82), bar(-1.9, 0, -0.5, -1.7, 0.9, -0.7, 0.025, BOARD),
      bar(-0.55, 0.65, 0, -0.35, 0.85, 0.15, 0.02, RED));
    drum(-0.9, 0.85, 0, 0.3);
  } else {
    b.p(0, bb(1.6, 0.06, 0.8, STEEL, 0.9, 0.8, -0.2), bb(0.06, 0.8, 0.06, DARK, 0.2, 0, -0.5), bb(0.06, 0.8, 0.06, DARK, 1.6, 0, -0.5),
      bb(0.06, 0.8, 0.06, DARK, 0.2, 0, 0.1), bb(0.06, 0.8, 0.06, DARK, 1.6, 0, 0.1), ...blocks(0.5, -0.2, 3, 0.86), ...stack(1.0, 0.85),
      bb(0.9, 0.5, 0.7, DARK, -1.0, 0, 0.3), ...wheel(0.22, 0.12, -1.0, 0.22, 0.72).children.slice());
    drum(-1.0, 1.2, 0.3, st === 2 ? 0.42 : 0.5);
    if (st >= 3) {
      // Tremie a granulats sur pieds et tapis jusqu'a la toupie.
      const legs: O[] = [];
      for (const sx of [-1.9, -0.9]) for (const sz of [-2.05, -1.15]) legs.push(bb(0.1, 1.5, 0.1, DARK, sx, 0, sz));
      const hop = mk(new THREE.CylinderGeometry(0.75, 0.32, 0.8, 4, 1), CONC2, -1.4, 1.9, -1.6);
      hop.rotation.y = Math.PI / 4;
      b.p(0, ...legs, ico(0.45, 0x9a8a72, -1.8, 0.1, -0.4, 1.2, 0.5, 1)).p(1.5, hop, bar(-1.4, 1.5, -1.1, -1.0, 1.7, 0.0, 0.14, DARK, 4));
    } else {
      b.p(0, ...stack(-1.0, -1.5));
    }
    if (st >= 4) {
      // Silo au nord (sur quatre pieds), vis jusqu'a la toupie, lampe en haut.
      b.lit(lampMat(0xfff0c0));
      const legs: O[] = [];
      for (const sx of [-0.5, 0.5]) for (const sz of [-2.7, -1.7]) legs.push(bar(sx, 0, sz, sx * 0.9, 1.6, sz > -2.2 ? -1.75 : -2.65, 0.06, DARK));
      b.p(0, ...legs).p(1.4, cy(0.15, 0.8, CREAM, 0, 1.4, -2.2, 12, 0.78), cy(0.78, 3.6, CREAM, 0, 2.2, -2.2, 12), cy(0.8, 0.08, YEL, 0, 3.8, -2.2, 12),
        bar(0, 1.6, -1.6, -0.75, 1.55, -0.05, 0.07, GALV), bar(0.8, 0, -1.6, 0.8, 5.6, -1.6, 0.025, DARK));
      b.p(5.6, cy(0.78, 0.2, mixDark(CREAM, 0.15), 0, 5.8, -2.2, 12, 0.3));
      b.g.add(b.win(0.14, 0.1, 0.12, 0, 5.4, -1.36));
    }
    if (st === 5) {
      const posts: O[] = [];
      for (const sx of [0.15, 2.15]) for (const sz of [-1.15, 0.75]) posts.push(bar(sx, 0, sz, sx, 3.2, sz, 0.05, DARK));
      b.p(0, bb(0.7, 1.2, 0.6, YEL, 1.2, 0, -0.75), bar(1.2, 1.2, -0.75, 1.2, 1.7, -0.75, 0.05, GALV),
        bb(1.0, 0.2, 0.7, CONC, -1.75, 0, 0.85), bb(1.0, 1.4, 0.2, CONC, -1.75, 0.2, 0.85), bb(0.9, 0.2, 0.6, CONC2, -0.75, 0, 0.9), bb(0.9, 1.2, 0.2, CONC2, -0.75, 0.2, 0.9));
      b.p(1.6, ...posts).p(3.2, bb(2.2, 0.08, 2.1, 0x8a8f91, 1.15, 3.2, -0.2));
    }
  }
  b.anim = (dt, _t, busy) => {
    for (const l of b.live) l.rotation.y += dt * (busy ? 4 : 0.2);
  };
  return b.done();
}

// ---------------------------------------------------------------- le groupe electrogene

function puff(b: Bld, x: number, y: number, z: number): { o: THREE.Group; y: number } {
  const o = b.mov(x, y, z, [ico(0.12, SOOT, x, y, z), ico(0.16, SOOT, x + 0.06, y + 0.25, z - 0.03), ico(0.2, mixDark(SOOT, -0.15), x - 0.03, y + 0.52, z)], false);
  return { o, y };
}

function powerModel(st: number): Building {
  const b = new Bld();
  let body: THREE.Group | null = null;
  let fan: THREE.Group | null = null;
  let p: { o: THREE.Group; y: number };
  if (st === 1) {
    b.p(0, pallet(0, 0, 0), jerry(RED, 0.85, 0, 0.55, 0.3));
    body = b.mov(0, 0.14, 0, [bb(0.7, 0.42, 0.42, RED, 0, 0.17, 0), bb(0.5, 0.14, 0.32, mixDark(RED, 0.2), 0, 0.59, 0),
      bb(0.78, 0.04, 0.04, DARK, 0, 0.15, 0.24), bb(0.78, 0.04, 0.04, DARK, 0, 0.15, -0.24), bb(0.78, 0.04, 0.04, DARK, 0, 0.75, 0.24), bb(0.78, 0.04, 0.04, DARK, 0, 0.75, -0.24),
      cy(0.04, 0.2, DARK, -0.3, 0.6, 0.15, 6)]);
    p = puff(b, -0.3, 0.9, 0.15);
  } else if (st === 2) {
    b.p(0, bb(1.6, 0.08, 0.95, DARK, 0, 0.38, 0), ...wheel(0.28, 0.16, 0, 0.28, 0.56).children.slice(), ...wheel(0.28, 0.16, 0, 0.28, -0.56).children.slice(),
      bar(-0.8, 0.42, 0, -1.15, 0.3, 0, 0.035, DARK), bb(0.06, 0.3, 0.06, DARK, -1.1, 0, 0));
    body = b.mov(0.05, 0.46, 0, [bb(1.3, 0.85, 0.85, YEL, 0.05, 0.46, 0), bb(0.02, 0.4, 0.6, DARK, 0.71, 0.66, 0), bb(1.32, 0.05, 0.87, DARK, 0.05, 1.31, 0), cy(0.04, 0.2, DARK, 0.4, 1.36, -0.2, 6)]);
    p = puff(b, 0.4, 1.65, -0.2);
  } else if (st === 3) {
    b.p(0, bb(2.1, 0.1, 1.35, DARK, 0, 0, 0)).p(0.1, bb(2.0, 1.55, 1.3, OLV, 0, 0.1, 0), bb(0.6, 0.5, 0.02, DARK, -0.5, 0.7, 0.66), bb(0.6, 0.5, 0.02, DARK, 0.5, 0.7, 0.66),
      bb(0.02, 1.3, 0.9, OLV2, 1.01, 0.15, 0), bb(2.04, 0.06, 1.34, OLV2, 0, 1.65, 0), cy(0.06, 0.55, DARK, 0.7, 1.65, -0.3, 6));
    fan = b.mov(0.7, 2.22, -0.3, [bb(0.16, 0.03, 0.16, DARK, 0.7, 2.22, -0.3)]);
    p = puff(b, 0.7, 2.4, -0.3);
  } else if (st === 4) {
    b.p(0, bb(2.2, 0.1, 1.9, DARK, 0, 0, 0), bar(-1.0, 0.12, 0.85, 1.0, 0.12, 0.85, 0.04, BLACK));
    const bodies: O[] = [];
    for (const sx of [-0.52, 0.52]) {
      bodies.push(bb(0.95, 1.0, 1.7, CONT, sx, 0.1, 0), bb(0.97, 0.05, 1.72, OLV2, sx, 1.1, 0), bb(0.6, 0.4, 0.02, DARK, sx, 0.4, 0.86), cy(0.05, 0.45, DARK, sx, 1.1, -0.5, 6));
    }
    body = b.mov(0, 0.1, 0, bodies);
    p = puff(b, 0.52, 1.7, -0.5);
  } else {
    // Micro-centrale : groupe capote sur chassis, radiateur, deux cheminees, nourrice.
    b.p(0, bb(2.3, 0.12, 2.0, DARK, 0, 0, 0), bb(0.5, 0.4, 0.3, RED, 0.7, 0.12, 0.85), bar(-1.0, 0.14, 0.9, 0.4, 0.14, 0.9, 0.04, BLACK));
    b.p(0.12, bb(2.2, 1.8, 1.6, 0x7a8a6a, 0, 0.12, -0.1), bb(2.22, 0.06, 1.62, OLV2, 0, 1.92, -0.1), bb(0.6, 0.4, 0.02, DARK, -0.5, 0.8, 0.71),
      bb(0.04, 1.2, 1.2, DARK, 1.11, 0.4, -0.1), cy(0.07, 1.0, DARK, -0.5, 1.92, -0.4, 6), cy(0.07, 1.0, DARK, -0.1, 1.92, -0.4, 6));
    fan = b.mov(1.15, 1.0, -0.1, [cx(0.45, 0.04, BLACK, 1.15, 1.0, -0.1, 8), bx(0.03, 0.8, 0.08, GALV, 1.17, 1.0, -0.1)]);
    p = puff(b, -0.3, 2.95, -0.4);
  }
  const bx0 = body ? body.position.x : 0;
  b.anim = (dt, t, busy) => {
    const k = (t * 1.3) % 1;
    p.o.position.y = p.y + k * 0.6;
    p.o.scale.setScalar(busy ? 0.5 + k * 0.9 : 0.001);
    if (body) body.position.x = bx0 + (busy ? Math.sin(t * 70) * 0.012 : 0);
    if (fan) {
      if (st === 3) fan.rotation.z = busy ? Math.sin(t * 25) * 0.25 : 0;
      else fan.rotation.x += dt * (busy ? 18 : 0);
    }
  };
  return b.done();
}

// ---------------------------------------------------------------- l'helistation

/** Ecart de la manche a air par rapport au centre de l'helistation (ancres de cityBuildings). */
let SOCK = { dx: 4.4, dz: -3.6 };

function helipadModel(st: number): Building {
  const b = new Bld();
  b.noShadow = true;
  const slabC = st === 1 ? CONC2 : st >= 4 ? 0x6a6f73 : CONC;
  const items: O[] = [cy(3.2, 0.06, slabC, 0, 0, 0, 20, 3.15), bb(0.3, 0.3, 0.3, CONC2, SOCK.dx, 0, SOCK.dz)];
  if (st === 1) {
    for (let i = 0; i < 3; i++) items.push(rot(bb(1.4, 0.012, 0.05, DARK, -0.8 + i * 0.9, 0.06, -0.5 + i * 0.6), 0, 0.4 + i * 0.9));
    for (const a of [2.2, 3.4, 4.6]) items.push(ico(0.4, CONC2, Math.cos(a) * 2.8, 0.06, Math.sin(a) * 2.8, 1.3, 0.4, 1));
    items.push(bar(1.8, 0.03, 2.1, 2.7, 0.08, 1.2, 0.02, BOARD));
  } else {
    items.push(flatRing(2.45, 2.75, YEL, 0, 0.065, 0), flatRing(0.95, 1.15, WHITE, 0, 0.065, 0));
    if (st >= 4) for (let i = -2; i <= 2; i++) items.push(bb(6.0 - Math.abs(i) * 1.2, 0.005, 0.03, DARK, 0, 0.06, i * 1.1));
    if (st >= 3) items.push(bb(1.2, 0.012, 0.36, CROSS, 0, 0.06, 0), bb(0.36, 0.012, 1.2, CROSS, 0, 0.06, 0));
    else {
      for (const s of [-1, 1]) items.push(bb(1.4, 0.012, 0.18, WHITE, 0, 0.06, s * 0.6), bb(0.18, 0.012, 1.4, WHITE, s * 0.6, 0.06, 0));
    }
    if (st >= 3) b.lit(lampMat(0x8a7a3a, 0xffd27a));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = Math.cos(a) * 3.0;
      const z = Math.sin(a) * 3.0;
      items.push(cy(0.12, 0.22, ORANGE, x, 0.06, z, 6, 0.05));
      if (st >= 3) b.g.add(b.win(0.08, 0.06, 0.08, x, 0.31, z));
    }
    if (st >= 4) {
      // Manche a air : mat fin, manche orange et blanche.
      const sock = mk(new THREE.CylinderGeometry(0.05, 0.12, 0.75, 6, 1), ORANGE, SOCK.dx - 0.4, 2.3, SOCK.dz);
      sock.rotation.z = Math.PI / 2 - 0.25;
      const pole = bar(SOCK.dx, 0.3, SOCK.dz, SOCK.dx, 2.45, SOCK.dz, 0.035, GALV);
      const band = mk(new THREE.CylinderGeometry(0.09, 0.1, 0.15, 6, 1), WHITE, SOCK.dx - 0.35, 2.32, SOCK.dz);
      band.rotation.z = Math.PI / 2 - 0.25;
      for (const o of [sock, pole, band]) o.userData.sock = true;
      items.push(pole, sock, band);
    }
    if (st === 5) {
      items.push(ico(0.6, 0x3a3d40, -2.95, 0.12, 0.6, 0.55, 0.35, 1.2), mcrate(0.5, 0.42, 0.42, OLV, 2.2, 0.06, 2.2, 0.8), mcrate(0.5, 0.42, 0.42, OLV2, 2.6, 0.06, 1.7, 0.9),
        bagRow(1.2, 2, -2.2, 0.06, -2.2, Math.PI / 4, 31), bagRow(1.2, 2, 2.2, 0.06, -2.2, -Math.PI / 4, 32));
    }
  }
  b.p(0, ...items);
  return b.done();
}

// ---------------------------------------------------------------- le camion radio

/** Camion de transmissions 6x6 : cabine a l'est, shelter, mat telescopique (fin, jusqu'a 9 m), balise. */
function radioModel(): Building {
  const b = new Bld();
  const beacon = b.lit(lampMat(0x8a2a20, 0xff3a2a));
  const wheels: O[] = [];
  for (const x of [-1.6, -0.6, 1.5]) for (const z of [-0.95, 0.95]) wheels.push(...wheel(0.45, 0.3, x, 0.45, z).children.slice());
  b.p(0, ...wheels, bb(4.8, 0.25, 1.6, DARK, 0, 0.65, 0));
  b.p(0.9, bb(1.2, 1.25, 2.0, OLV, 1.7, 0.9, 0), bx(0.02, 0.5, 1.7, 0x2e3439, 2.31, 1.75, 0), bx(0.7, 0.4, 0.02, 0x2e3439, 1.75, 1.75, 1.0), bx(0.7, 0.4, 0.02, 0x2e3439, 1.75, 1.75, -1.0),
    bb(0.15, 0.25, 2.0, DARK, 2.35, 0.55, 0));
  b.p(0.9, bb(2.9, 1.75, 2.1, CONT, -0.75, 0.9, 0), bb(0.8, 1.5, 0.02, OLV2, -0.3, 1.0, 1.06), bb(0.4, 0.3, 0.02, 0x2e3439, -1.4, 1.9, 1.06),
    bar(-2.25, 0.5, 0.7, -2.25, 2.65, 0.7, 0.025, DARK), bar(-2.25, 0.5, 0.95, -2.25, 2.65, 0.95, 0.025, DARK));
  b.p(2.65, bb(0.6, 0.35, 0.5, OLV2, -1.5, 2.65, 0.4), bb(0.3, 0.3, 0.3, DARK, -0.2, 2.65, -0.5), bar(2.1, 2.15, 0.8, 2.1, 3.6, 0.8, 0.012, BLACK), bar(1.3, 2.15, -0.8, 1.3, 3.4, -0.8, 0.012, BLACK));
  b.p(3.0, cy(0.075, 2.5, GALV, -0.2, 2.95, -0.5, 6), cy(0.06, 2.3, GALV, -0.2, 5.4, -0.5, 6), cy(0.045, 1.35, GALV, -0.2, 7.65, -0.5, 6),
    bar(-0.6, 8.7, -0.5, 0.2, 8.7, -0.5, 0.015, DARK), bar(-0.2, 8.7, -0.9, -0.2, 8.7, -0.1, 0.015, DARK),
    bar(-0.2, 6.8, -0.5, -2.35, 0.95, 1.0, 0.008, BLACK), bar(-0.2, 6.8, -0.5, -2.35, 0.95, -1.0, 0.008, BLACK), bar(-0.2, 6.8, -0.5, 1.15, 2.15, -1.0, 0.008, BLACK));
  b.g.add(b.win(0.1, 0.1, 0.1, -0.2, 9.05, -0.5));
  b.anim = (_dt, t) => { beacon.emissiveIntensity = Math.sin(t * 3) > 0.2 ? 2.2 : 0.15; };
  return b.done();
}

// ---------------------------------------------------------------- les aspects

/**
 * L'aspect `stage` (1 a 5) d'un batiment de la ville, centre a l'origine : atelier de grillage,
 * cantine, dortoir, comptoir, chantier de demolition, fonderie, station de pompage, centrale
 * a beton, groupe electrogene, helistation. null pour les autres.
 */
export function cityLook(id: string, stage: number): Building | null {
  const st = Math.max(1, Math.min(5, Math.round(stage)));
  switch (id) {
    case 'sawmill': return sawModel(st);
    case 'kitchen': return kitchenModel(st);
    case 'shelter': return shelterModel(st);
    case 'stall': return stallModel(st);
    case 'quarry': return quarryModel(st);
    case 'foundry': return foundryModel(st);
    case 'dock': return dockModel(st);
    case 'brickworks': return brickModel(st);
    case 'power': return powerModel(st);
    case 'helipad': return helipadModel(st);
    default: return null;
  }
}

type CityBId = 'bench' | 'sawmill' | 'kitchen' | 'shelter' | 'mill' | 'dock' | 'quarry' | 'foundry' | 'stall' | 'brickworks' | 'radio' | 'power' | 'helipad';

/**
 * Les batiments de la ville, caches, poses a leurs ancres (le comptoir est visible : il est
 * la des le depart, dans le mur sud). `mill` est un batiment vide et inerte.
 */
export function cityBuildings(a: CityAnchors): Record<CityBId, Building> {
  if (a.helipad && a.windsock) SOCK = { dx: a.windsock.x - a.helipad.x, dz: a.windsock.z - a.helipad.z };
  const put = (b: Building, key: string, alt?: string): Building => {
    const p = a[key] ?? (alt ? a[alt] : undefined) ?? { x: 0, z: 0 };
    b.group.position.set(p.x, 0, p.z);
    b.group.rotation.y = p.ry ?? 0;
    return b;
  };
  const mill = new THREE.Group();
  mill.visible = false;
  const stall = put(stallModel(1), 'stall');
  stall.group.visible = true;
  return {
    bench: put(benchModel(), 'bench'),
    sawmill: put(sawModel(1), 'sawmill'),
    kitchen: put(kitchenModel(1), 'kitchen'),
    shelter: put(shelterModel(1), 'shelter'),
    mill: put({ group: mill }, 'mill', 'helipad'),
    dock: put(dockModel(1), 'dock'),
    quarry: put(quarryModel(1), 'quarry', 'quarryShed'),
    foundry: put(foundryModel(1), 'foundry'),
    stall,
    brickworks: put(brickModel(1), 'brickworks'),
    radio: put(radioModel(), 'radio'),
    power: put(powerModel(1), 'power'),
    helipad: put(helipadModel(1), 'helipad'),
  };
}

// ---------------------------------------------------------------- les extensions du Refuge

function commandPost(st: number): Building {
  const b = new Bld();
  b.lit(st >= 3 ? lampMat() : lampMat(0xffe7b0));
  if (st === 1) {
    b.p(0, trestle(1.6, 0.8, 0.8, 0x6f7a4a, 0, 0.2), mcrate(0.9, 0.42, 0.42, OLV, -1.7, 0, -0.8), mcrate(0.9, 0.42, 0.42, OLV2, -1.7, 0.42, -0.8, 0.1),
      mcrate(0.9, 0.42, 0.42, OLV, 1.7, 0, -0.8), mcrate(0.9, 0.42, 0.42, KHK, 1.7, 0.42, -0.8, -0.08), mcrate(0.9, 0.42, 0.42, OLV2, 1.7, 0.84, -0.8),
      mcrate(0.9, 0.42, 0.42, OLV, -1.6, 0, 0.6, 0.4));
    b.p(0.8, bb(0.7, 0.01, 0.5, CNV, 0, 0.8, 0.2), bb(0.4, 0.25, 0.3, OLV2, 0.5, 0.8, 0.0), bar(0.6, 1.05, -0.05, 0.6, 2.0, -0.05, 0.008, BLACK));
    b.g.add(b.win(0.1, 0.16, 0.1, -0.5, 0.88, 0.1));
  } else if (st === 2) {
    b.p(0, tent(4.4, 2.4, 1.3, 2.6, OLV, 0, 0, 0), bb(0.9, 1.2, 0.02, HOLE, 0, 0, 1.21), mcrate(0.9, 0.42, 0.42, OLV2, 1.6, 0, 1.24, 0.05))
      .p(1.2, cx(0.08, 1.0, OLV2, 0, 1.25, 1.25, 6), bar(1.9, 0, -1.0, 1.9, 3.3, -1.0, 0.012, BLACK));
    b.g.add(b.win(0.1, 0.16, 0.1, -0.65, 1.0, 1.3));
  } else if (st === 3) {
    b.p(0, bb(4.5, 0.1, 2.2, DARK, 0, 0, 0), bagRow(1.2, 3, -1.75, 0, 1.28, 0, 41), bagRow(1.2, 3, 1.75, 0, 1.28, 0, 42));
    b.p(0.1, bb(4.4, 2.3, 2.2, OLV, 0, 0.1, 0), bb(4.45, 0.12, 2.25, OLV2, 0, 1.4, 0), bb(0.9, 1.9, 0.02, OLV2, -0.6, 0.15, 1.11), bb(4.42, 0.06, 2.22, OLV2, 0, 2.4, 0),
      bar(1.9, 2.45, -0.8, 1.9, 3.35, -0.8, 0.012, BLACK));
    b.g.add(b.win(1.2, 0.12, 0.02, 1.0, 1.75, 1.115));
  } else if (st === 4) {
    b.p(0, bagRow(4.4, 7, 0, 0, -1.0, 0, 43), bagRow(1.6, 7, -1.4, 0, 1.0, 0, 44), bagRow(1.6, 7, 1.4, 0, 1.0, 0, 45),
      bagRow(1.6, 7, -2.0, 0, 0, Math.PI / 2, 46), bagRow(1.6, 7, 2.0, 0, 0, Math.PI / 2, 47));
    b.p(1.5, bb(4.6, 0.08, 2.4, 0x6a6f73, 0, 1.5, 0), bagRow(4.0, 1, 0, 1.58, -0.5, 0, 48), bagRow(4.0, 1, 0, 1.58, 0.4, 0, 49));
    b.g.add(b.win(0.6, 0.1, 0.02, -1.4, 1.3, 1.21), b.win(0.6, 0.1, 0.02, 1.4, 1.3, 1.21));
  } else {
    b.p(0, bb(4.4, 2.3, 2.3, CONC, 0, 0, 0), bb(0.9, 1.9, 0.03, STEEL, 0, 0, 1.16));
    b.p(2.3, bb(4.6, 0.25, 2.5, CONC2, 0, 2.3, 0), rot(bb(1.6, 0.04, 1.2, OLV, -1.2, 2.55, -0.3), 0, 0.2), rot(bb(1.4, 0.04, 1.0, OLV2, 1.0, 2.56, 0.3), 0, -0.3),
      bar(1.8, 2.55, -0.9, 1.8, 3.4, -0.9, 0.012, BLACK));
    b.g.add(b.win(1.0, 0.12, 0.02, -1.4, 1.7, 1.155), b.win(1.0, 0.12, 0.02, 1.4, 1.7, 1.155));
  }
  return b.done();
}

/** Une tente du Refuge (porte en +z local), teinte `tone` : bache, tente, plancher, module, module a etage. */
function refugeTent(st: number, tone: number): Building {
  const b = new Bld();
  b.lit(st >= 4 ? lampMat() : lampMat(0xffe7b0));
  if (st === 1) {
    const t = bx(2.2, 0.03, 2.0, tone, 0, 0.9, -0.05);
    t.rotation.x = -0.64;
    b.p(0, bb(2.0, 0.02, 1.8, TARP, 0, 0, -0.05), bb(0.7, 0.12, 1.5, 0x6f8fb0, -0.4, 0.02, -0.1), bb(0.35, 0.5, 0.25, OLV, 0.6, 0, 0.5),
      bar(-0.95, 0, 0.75, -0.95, 1.5, 0.75, 0.025, DARK), bar(0.95, 0, 0.75, 0.95, 1.5, 0.75, 0.025, DARK),
      bar(-0.95, 1.5, 0.75, -1.4, 0, 1.3, 0.006, BLACK), bar(0.95, 1.5, 0.75, 1.4, 0, 1.3, 0.006, BLACK)).p(0.9, t);
    b.g.add(b.win(0.1, 0.16, 0.1, 0.2, 0.08, 0.6));
  } else if (st <= 3) {
    const y0 = st === 3 ? 0.2 : 0;
    const tn = tent(2.8, st === 3 ? 2.5 : 2.4, st === 3 ? 1.25 : 1.1, st === 3 ? 2.6 : 2.2, tone, 0, y0, 0);
    tn.rotation.y = Math.PI / 2;
    if (st === 3) b.p(0, bb(2.8, 0.2, 2.9, BOARD, 0, 0, 0));
    b.p(y0, tn, bb(0.8, 1.05, 0.02, HOLE, 0, y0, 1.41), cy(0.07, 0.9, mixDark(tone, 0.25), -0.5, y0, 1.43, 6));
    if (st === 3) b.p(2.0, cy(0.04, 0.8, DARK, 0.7, 2.0, -0.6, 6));
    b.g.add(b.win(0.1, 0.16, 0.1, 0.6, y0 + 0.9, 1.45));
  } else {
    const trim = mixDark(tone, 0.1);
    const blocks: O[] = [];
    for (const x of [-1.1, 1.1]) for (const z of [-1.2, 1.2]) blocks.push(bb(0.3, 0.2, 0.3, CONC2, x, 0, z));
    b.p(0, ...blocks, bb(0.8, 0.2, 0.12, STEEL, -0.6, 0, 1.53));
    b.p(0.2, bb(2.6, 2.3, 2.9, PREFAB, 0, 0.2, 0), bb(0.8, 1.9, 0.02, trim, -0.6, 0.25, 1.46), bb(0.8, 0.65, 0.02, DARK, 0.5, 1.1, 1.455));
    b.g.add(b.win(0.7, 0.55, 0.02, 0.5, 1.42, 1.465));
    if (st === 4) {
      b.p(2.5, bb(2.7, 0.12, 3.0, trim, 0, 2.5, 0));
    } else {
      b.p(2.5, bb(2.7, 0.1, 3.0, trim, 0, 2.5, 0), bb(2.6, 1.6, 2.9, PREFAB, 0, 2.6, 0), bb(0.8, 0.65, 0.02, DARK, -0.4, 3.0, 1.455), bb(0.02, 1.6, 0.8, trim, 1.31, 2.6, -0.9),
        bar(1.45, 0, 1.3, 1.45, 2.55, -0.55, 0.035, DARK), bb(0.22, 0.05, 0.8, STEEL, 1.42, 2.55, -0.95), bar(1.5, 2.6, -0.55, 1.5, 3.4, -0.55, 0.02, DARK));
      b.p(4.2, bb(2.7, 0.12, 3.0, trim, 0, 4.2, 0));
      b.g.add(b.win(0.7, 0.55, 0.02, -0.4, 3.32, 1.465));
    }
  }
  return b.done();
}

/** La tente de quarantaine : grande tente blanche, croix verte sur le pan sud, ruban de balisage. */
function quarantine(): Building {
  const b = new Bld();
  b.lit(lampMat(0xffe7b0));
  const th = Math.atan2(1.4, 1.2);
  const n = new THREE.Vector3(0, Math.cos(th), Math.sin(th)).multiplyScalar(0.03);
  const c1 = bx(0.9, 0.02, 0.3, CROSS, 0, 2.1 + n.y, 0.6 + n.z);
  const c2 = bx(0.3, 0.02, 0.9, CROSS, 0, 2.1 + n.y, 0.6 + n.z);
  c1.rotation.x = th;
  c2.rotation.x = th;
  const tape: O[] = [];
  for (const x of [-2.0, -1.0, 1.0, 2.0]) tape.push(bar(x, 0, 1.45, x, 0.9, 1.45, 0.025, WHITE));
  tape.push(bar(-2.0, 0.85, 1.45, -1.0, 0.85, 1.45, 0.012, RED), bar(1.0, 0.85, 1.45, 2.0, 0.85, 1.45, 0.012, RED));
  b.p(0, tent(4.4, 2.4, 1.4, 2.8, CNV, 0, 0, 0), bb(0.9, 1.25, 0.02, HOLE, 0, 0, 1.21), ...tape).p(2.0, c1, c2);
  b.g.add(b.win(0.1, 0.16, 0.1, 0.65, 1.15, 1.3));
  return b.done();
}

/** Le hangar logistique : demi-cylindre de tole sur longrine, porte au bout est. */
function hangar(): Building {
  const b = new Bld();
  b.lit(lampMat(0xfff0c0));
  const shell = mk(new THREE.CylinderGeometry(1.6, 1.6, 5.6, 10, 1, true, 0, Math.PI), CONT, 0, 0.4, 0);
  shell.rotation.z = Math.PI / 2;
  shell.scale.x = 1.6;
  const ends: O[] = [];
  for (const s of [-1, 1]) {
    const e = mk(new THREE.CircleGeometry(1.6, 10, 0, Math.PI), mixDark(CONT, 0.12), s * 2.8, 0.4, 0);
    e.rotation.y = (s * Math.PI) / 2;
    e.scale.y = 1.6;
    ends.push(e);
  }
  const ribs: O[] = [];
  for (const x of [-2.75, -0.9, 0.9, 2.75]) {
    const h = hoop(1.62, 0.04, DARK, x, 0.4, 0, Math.PI / 2);
    h.scale.y = 1.6;
    ribs.push(h);
  }
  b.p(0, bb(5.8, 0.4, 3.3, CONC2, 0, 0, 0), pallet(-2.4, 0.4, 1.2), mcrate(0.6, 0.5, 0.5, OLV, 2.5, 0.4, 1.3));
  b.p(0.4, shell, ...ends, ...ribs, bb(0.04, 1.6, 1.4, HOLE, 2.81, 0.4, 0));
  b.g.add(b.win(0.1, 0.1, 0.3, 2.86, 2.3, 0));
  return b.done();
}

/**
 * Une extension du Refuge a (x, z) : poste de commandement (aspects), tentes 1 a 6 (aspects,
 * teinte `tone`), tente de quarantaine et hangar logistique (un seul aspect). Les tentes ouvrent
 * vers le centre du camp.
 */
export function cityExt(id: string, x: number, z: number, stage: number, tone = OLV): Building {
  const st = Math.max(1, Math.min(5, Math.round(stage)));
  const b = id === 'armory' ? commandPost(st) : id === 'infirmary' ? quarantine() : id === 'warehouse' ? hangar() : refugeTent(st, tone);
  b.group.position.set(x, 0, z);
  if (/^house\d$/.test(id)) b.group.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
  return b;
}

// ---------------------------------------------------------------- le depot (reserve)

/**
 * Le decor du depot autour de la caisse, en cinq aspects : bache et palettes, caisses
 * militaires, rayonnages, conteneur, conteneurs gerbes. Tout tient dans 1,2 m autour de la
 * caisse, derriere ou sur les cotes (rien devant : on s'y sert), sans collision.
 */
export function cityReserveDeco(stage: number): THREE.Group {
  const st = Math.max(1, Math.min(5, Math.round(stage)));
  const g = new THREE.Group();
  g.name = 'reserve-deco';
  g.add(part(0, bb(1.1, 0.02, 0.55, TARP, 0, 0, -0.75), rot(bb(0.12, 0.9, 0.6, PALLET, -0.9, 0, -0.32), 0, 0, 0.12), bb(0.42, 0.18, 0.3, CREAM, 0.78, 0, -0.34)));
  if (st >= 2) {
    g.add(part(0, mcrate(0.4, 0.3, 0.36, OLV, -0.8, 0, -0.42), mcrate(0.4, 0.3, 0.36, OLV2, -0.8, 0.3, -0.42, 0.08), mcrate(0.4, 0.3, 0.36, KHK, 0.78, 0.18, -0.36, -0.08)));
  }
  if (st === 3) {
    const rack: O[] = [];
    for (const sx of [-0.55, 0.55]) for (const sz of [-0.74, -1.04]) rack.push(bb(0.04, 1.9, 0.04, DARK, sx, 0, sz));
    for (const y of [0.5, 1.15, 1.8]) rack.push(bb(1.14, 0.03, 0.34, STEEL, 0, y, -0.89));
    for (let i = 0; i < 4; i++) rack.push(mcrate(0.3, 0.22, 0.26, i % 2 ? OLV : CREAM, -0.38 + i * 0.25, i < 2 ? 0.53 : 1.18, -0.89));
    g.add(part(0.4, ...rack));
  }
  if (st >= 4) {
    const box = (c: number, y0: number, h: number): O[] => {
      const out: O[] = [bb(1.1, h, 0.5, c, 0, y0, -0.82)];
      for (const x of [-0.3, 0, 0.3]) out.push(bb(0.04, h - 0.1, 0.02, mixDark(c), x, y0 + 0.05, -0.565));
      out.push(bb(0.06, 0.2, 0.04, DARK, 0.15, y0 + h * 0.45, -0.555));
      return out;
    };
    g.add(part(0.2, ...box(CONT, 0, 1.4)));
    if (st === 5) g.add(part(1.4, ...box(KHK, 1.42, 1.3)), part(0, jerry(RED, 0.95, 0, 0.0, 0.2), jerry(BLUE, 1.0, 0, 0.2, 0.1)));
  }
  return g;
}

/** La caisse du depot : grande caisse militaire, couvercle ouvert vers l'arriere (un seul maillage). */
export function cityDepotChest(): THREE.Object3D {
  const g = new THREE.Group();
  g.add(bb(0.1, 0.08, 0.8, DARK, -0.5, 0, 0), bb(0.1, 0.08, 0.8, DARK, 0.5, 0, 0));
  g.add(bb(1.3, 0.62, 0.8, OLV, 0, 0.08, 0), bb(1.32, 0.06, 0.82, OLV2, 0, 0.45, 0), bb(1.2, 0.03, 0.66, HOLE, 0, 0.67, 0));
  for (const sx of [-1, 1]) {
    g.add(bb(0.06, 0.06, 0.22, DARK, sx * 0.68, 0.5, 0));
    for (const sz of [-1, 1]) g.add(bb(0.07, 0.66, 0.07, OLV2, sx * 0.62, 0.06, sz * 0.38));
  }
  g.add(bb(0.4, 0.06, 0.03, CNV, 0, 0.3, 0.41));
  g.add(mcrate(0.3, 0.16, 0.24, CREAM, -0.3, 0.6, -0.05), cy(0.06, 0.14, 0xc9962e, 0.25, 0.6, 0.05, 6), cy(0.06, 0.14, 0x6f7a4a, 0.4, 0.6, -0.08, 6));
  const lid = G(bb(1.32, 0.07, 0.8, OLV, 0, 0, 0.4), bb(1.34, 0.03, 0.12, OLV2, 0, 0.07, 0.7));
  lid.position.set(0, 0.7, -0.4);
  lid.rotation.x = -1.1;
  g.add(lid);
  const out = mergeColored(g);
  out.name = 'depot-chest';
  out.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return out;
}

// ---------------------------------------------------------------- les ruines

function benchRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(rot(bb(0.9, 0.07, 2.3, 0xc8b48a, 0.25, 0.28, 0), 0, 0, 0.45), bar(-0.4, 0.05, -0.9, 0.4, 0.05, -1.2, 0.03, DARK), bar(-0.5, 0.05, 0.9, 0.3, 0.4, 1.1, 0.03, DARK),
    rot(bb(0.04, 0.7, 2.0, 0xb8a882, -0.45, 0.02, 0.1), 0, 0, 1.45), rot(ring(0.12, 0.025, RUST, 0.5, 0.03, -0.4, 8, 3), Math.PI / 2), bb(0.25, 0.14, 0.18, BLUE, 0.6, 0, 0.7));
  tufts(g, 6, 1.6, 2.6, Math.floor(r() * 100));
  return g;
}

/**
 * Une piece posee sur une charniere en (x, y, z) : `o` est donne par rapport a la charniere. Elle
 * tombe d'abord autour de x (rx), puis tourne (ry) et penche dans son plan (rz).
 */
function hinge(o: O, x: number, y: number, z: number, rx: number, ry: number, rz: number): THREE.Group {
  const p = G(o);
  p.position.set(x, y, z);
  p.rotation.set(rx, ry, rz, 'ZYX');
  return p;
}

/** Touret de cable (axe le long de x) : deux joues de bois et le cable enroule. */
function reel(x: number, z: number, ry: number, lying = false): THREE.Group {
  const k = G(cx(0.3, 0.04, BOARD, -0.15, 0.3, 0, 8), cx(0.3, 0.04, BOARD, 0.15, 0.3, 0, 8), cx(0.2, 0.26, 0x8f969c, 0, 0.3, 0, 8));
  if (lying) {
    k.rotation.z = Math.PI / 2;
    k.position.y = 0.17;
  }
  return at(G(k), x, 0, z, ry);
}

/**
 * L'atelier abandonne : un conteneur rouille (2,2 m), un panneau arrache au sud (on voit le noir
 * et les tourets renverses dedans), la porte est entrouverte. Tient dans l'emprise (x +-1,8).
 */
function sawRuin(r: () => number): THREE.Group {
  const C = 0x7e5040;
  const D = mixDark(C, 0.3);
  const L = 3.6;
  const W = 2.0;
  const H = 2.05;
  const g = G(
    bb(L, 0.1, W, DARK, 0, 0, 0),
    bb(L, H, 0.06, C, 0, 0.1, -W / 2 + 0.03),
    bb(0.06, H, W, C, -L / 2 + 0.03, 0.1, 0),
    // L'interieur dans l'ombre, derriere le panneau arrache et la porte.
    bb(0.95, H - 0.1, 0.02, HOLE, 0.25, 0.12, -W / 2 + 0.08),
    bb(0.02, H - 0.1, W / 2 - 0.06, HOLE, L / 2 - 0.05, 0.12, W / 4),
    bb(L + 0.04, 0.08, W + 0.04, D, 0, H + 0.1, 0),
    // Facade sud : le panneau entre x -0,2 et 0,7 manque.
    bb(1.6, H, 0.06, C, -1.0, 0.1, W / 2 - 0.03), bb(1.1, H, 0.06, C, 1.25, 0.1, W / 2 - 0.03),
    // Le bout est : un battant ferme, l'autre entrouvert.
    bb(0.05, H - 0.1, W / 2 - 0.04, D, L / 2 + 0.02, 0.15, -W / 4),
    hinge(bb(0.05, H - 0.1, W / 2 - 0.04, D, 0, 0, -W / 4), L / 2 + 0.02, 0.15, W / 2, 0, -0.35, 0),
  );
  for (const x of [-1.55, -1.0, -0.45, 1.0, 1.5]) g.add(bb(0.07, H, 0.04, D, x, 0.1, W / 2 + 0.01));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bb(0.12, H + 0.12, 0.12, DARK, (sx * L) / 2, 0, (sz * W) / 2));
  // Coulures de rouille sous le toit.
  for (const x of [-1.3, 0.95]) g.add(bb(0.16, 0.7, 0.02, RUST2, x, H - 0.6, W / 2 + 0.03));
  // Les tourets et les couronnes de fil, renverses dans la breche.
  g.add(reel(0.15, 0.2, 0.3), reel(0.45, 0.65, 1.2, true), ...coils(-0.05, 0.75, 2));
  tufts(g, 5, L + 0.4, 0.3, Math.floor(r() * 100));
  return g;
}

/**
 * La cantine abandonnee : un conteneur gris passe, noirci au-dessus du guichet ferme, l'auvent
 * tombe pendu a une seule charniere, la cheminee couchee sur le toit, une bouteille de gaz.
 */
function kitchenRuin(r: () => number): THREE.Group {
  const C = 0x8c8f7a;
  const L = 2.9;
  const W = 1.6;
  const H = 2.05;
  const g = G(
    bb(L + 0.1, 0.1, W + 0.1, DARK, 0, 0, 0),
    bb(L, H, W, C, 0, 0.1, 0),
    bb(L + 0.06, 0.08, W + 0.06, mixDark(C, 0.25), 0, H + 0.1, 0),
    // Le guichet ferme (volet d'acier), la suie au-dessus.
    bb(1.9, 0.75, 0.03, STEEL, 0, 0.95, W / 2 + 0.01),
    bb(1.5, 0.45, 0.02, 0x3a3532, 0.1, 1.75, W / 2 + 0.02),
    bb(2.0, 0.05, 0.28, STEEL, 0, 0.9, W / 2 + 0.14),
    // L'auvent tombe : pendu par un coin, il pend devant le guichet.
    hinge(bb(2.0, 0.04, 0.55, OLV2, 1.0, -0.02, 0.27), -1.0, 1.95, W / 2 + 0.04, 1.25, 0, -0.32),
    // La cheminee couchee sur le toit, sa bouteille de gaz renversee au pied.
    rot(cx(0.07, 1.1, DARK, 0.6, H + 0.22, -0.3, 6), 0, 0.5, Math.PI / 2),
    rot(cy(0.15, 0.55, RED, -1.1, -0.125, W / 2 + 0.3, 8), 0, 0.3, Math.PI / 2),
    mcrate(0.5, 0.35, 0.4, BURNT, 1.75, 0, 0.55, 0.4),
  );
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bb(0.1, H + 0.05, 0.1, mixDark(C, 0.3), (sx * L) / 2, 0.08, (sz * W) / 2));
  tufts(g, 5, L + 0.6, 0.4, Math.floor(r() * 100));
  return g;
}

/**
 * Le mirador abandonne : quatre pieds d'acier debout (2,8 m), un croisillon arrache, le plancher
 * decroche qui pend par son bord nord, une echelle couchee contre un pied, des sacs eboules.
 */
function towerRuin(r: () => number): THREE.Group {
  const T = 2.8;
  const g = new THREE.Group();
  for (const [sx, sz, h] of [[-1, -1, T], [1, -1, T], [-1, 1, T - 0.15], [1, 1, T - 0.55]] as [number, number, number][]) {
    g.add(bar(sx * 0.85, 0, sz * 0.85, sx * 0.8, h, sz * 0.8, 0.05, STEEL));
  }
  // Croisillons : nord et ouest entiers, est arrache (un bout pend).
  g.add(bar(-0.85, 0.2, -0.85, 0.82, 1.6, -0.82, 0.025, STEEL), bar(0.85, 0.2, -0.85, -0.82, 1.6, -0.82, 0.025, STEEL));
  g.add(bar(-0.85, 0.2, -0.85, -0.82, 1.6, 0.82, 0.025, STEEL), bar(-0.85, 0.2, 0.85, -0.82, 1.6, -0.82, 0.025, STEEL));
  g.add(bar(0.84, 1.5, -0.4, 0.95, 0.7, 0.2, 0.025, STEEL));
  g.add(bb(1.75, 0.06, 0.08, DARK, 0, T - 0.1, -0.82), bb(0.08, 0.06, 1.7, DARK, -0.82, T - 0.18, 0));
  // Le plancher, pendu par son bord nord, et ses lambeaux de brise-vue.
  g.add(hinge(G(bb(1.7, 0.07, 1.7, BOARD, 0, 0, 0.85), bb(1.7, 0.5, 0.03, 0x3f6a4a, 0, 0.07, 1.68)), 0, T - 0.12, -0.82, 0.95, 0, 0.12));
  g.add(hinge(bb(0.7, 0.9, 0.02, 0x3f6a4a, 0, -0.9, 0), -0.82, T - 0.15, 0.2, 0.1, Math.PI / 2, 0.2));
  // L'echelle couchee contre le pied sud-ouest.
  const lad = G(bar(-0.18, 0, 0, -0.18, 2.3, 0, 0.025, DARK), bar(0.18, 0, 0, 0.18, 2.3, 0, 0.025, DARK));
  for (let i = 0; i < 6; i++) lad.add(bar(-0.18, 0.3 + i * 0.36, 0, 0.18, 0.3 + i * 0.36, 0, 0.018, DARK));
  g.add(hinge(lad, -0.3, 0, 1.25, -0.45, 0.2, 0));
  for (let i = 0; i < 5; i++) g.add(rot(bb(0.55, 0.22, 0.4, BAG, (r() - 0.5) * 2.0, 0, -0.3 + (r() - 0.5) * 1.2), 0, r() * 3));
  return g;
}

/**
 * Le dortoir abandonne : la charpente d'une grande tente encore debout (faitage 2,1 m), la toile
 * dechiree, restee sur la moitie ouest (un pan pend a l'est, une perche est tombee), des lits de
 * camp et une caisse sous la charpente nue.
 */
function shelterRuin(r: () => number): THREE.Group {
  const C = 0x9a946c;
  const HW = 1.2;
  const H = 2.1;
  const W = 2.2;
  const g = new THREE.Group();
  for (const x of [-2.7, 0, 2.7]) {
    const lean = x > 0 ? 0.25 : 0;
    g.add(bar(x, 0, -W / 2, x, HW, -W / 2, 0.035, DARK), bar(x, 0, W / 2, x + lean * 0.3, HW - lean, W / 2, 0.035, DARK));
    g.add(bar(x, HW, -W / 2, x, H, 0, 0.03, DARK), bar(x, H, 0, x + lean * 0.3, HW - lean, W / 2, 0.03, DARK));
  }
  g.add(bar(-2.7, H, 0, 2.7, H - 0.12, 0, 0.035, DARK), bar(-2.7, HW, -W / 2, 2.7, HW, -W / 2, 0.03, DARK));
  // La perche de l'avant-toit est tombee : de l'angle ouest jusqu'au sol a l'est.
  g.add(bar(-2.7, HW, W / 2, 1.4, 0.05, W / 2 + 0.35, 0.03, DARK));
  // La toile qui tient encore (moitie ouest), dechiree : un trou noir au sud, un pan qui pend.
  g.add(tent(2.6, W, HW, H, C, -1.4, 0, 0), bb(0.9, 0.7, 0.02, HOLE, -1.0, 0.3, W / 2 + 0.01));
  g.add(hinge(bb(0.9, 0.04, 1.2, mixDark(C, 0.15), 0.45, 0, 0.6), -0.1, H - 0.05, 0, 1.05, 0, 0));
  g.add(hinge(bb(0.6, 0.9, 0.02, mixDark(C, 0.1), 0, -0.9, 0), 1.6, H - 0.06, 0.05, 0.15, 0, 0.1));
  // Sous la charpente nue : deux lits de camp, une caisse ; la toile tombee en tas.
  for (const x of [0.9, 2.0]) g.add(bb(0.6, 0.06, 1.8, OLV2, x, 0.35, -0.1), bb(0.62, 0.35, 0.04, DARK, x, 0, -0.95), bb(0.62, 0.35, 0.04, DARK, x, 0, 0.75));
  g.add(mcrate(0.45, 0.3, 0.36, OLV2, 2.4, 0, 0.9, 0.5), ico(0.6, mixDark(C, 0.1), 1.2, 0.02, 0.9, 1.3, 0.22, 0.6));
  tufts(g, 6, 5.6, 2.6, Math.floor(r() * 100));
  return g;
}

function dockRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.7, 0.7]) for (const z of [0.6, 1.9]) g.add(bb(0.12, 0.85 - r() * 0.3, 0.12, DARK, sx, -0.75, z));
  g.add(rot(pallet(0, 0, 0), 0.25, 0.3, 0.1).translateZ(0.2), rot(at(pallet(0, 0, 0), 0.3, -0.15, 1.4), 0.4, 1.9, -0.2), rot(cy(0.14, 0.25, GALV, -0.9, 0, -0.6, 8), Math.PI / 2, 0, 0),
    bar(1.0, 0.05, -0.7, 1.3, 0.2, 0.6, 0.05, BLUE), jerry(BLUE, -1.1, 0, -0.3, 1.2));
  tufts(g, 4, 2.2, 0.4, Math.floor(r() * 100), 0);
  return g;
}

function quarryRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) g.add(ico(0.45 + r() * 0.2, i % 2 ? CONC2 : CONC, (r() - 0.5) * 2.0, 0.1, (r() - 0.5) * 2.0, 1.3, 0.5, 1));
  g.add(rot(bb(0.65, 0.25, 0.5, 0x3f6a4a, 0.7, 0.25, -0.6), 0, 0.5, 1.4), bar(-1.2, 0.05, 0.9, 0.2, 0.05, 1.3, 0.04, RED), bar(-0.9, 0.05, -1.2, 0.4, 0.3, -0.7, 0.04, RED));
  tufts(g, 5, 2.6, 2.6, Math.floor(r() * 100));
  return g;
}

function foundryRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(cx(0.45, 1.0, RUST2, -0.7, 0.45, 0.1, 10), ico(0.6, RUST, 1.1, 0.15, 0.3, 1.3, 0.5, 1), cy(0.2, 0.45, BOARD, 0.5, 0, -0.7, 8), rot(bb(0.45, 0.15, 0.14, DARK, 0.9, 0.06, -0.4), 0, 0.6),
    rot(bb(1.2, 0.04, 0.9, RUST, -1.4, 0.3, -0.7), 0.5, 0.2, 0.2), rot(cx(0.15, 0.6, RED, 1.6, 0.15, 0.9, 8), 0, 0.9));
  tufts(g, 6, 3.8, 2.4, Math.floor(r() * 100));
  return g;
}

function brickRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(rot(cy(0.45, 0.7, 0x8a3f30, -0.9, 0.0, 0.3, 10, 0.25), Math.PI / 2, 0.5, 0), rot(cx(0.7, 1.4, mixDark(CREAM, 0.2), 0, 0.7, -2.2, 10), 0, 0.15));
  for (let i = 0; i < 9; i++) g.add(rot(bb(0.4, 0.2, 0.2, CONC, (r() - 0.3) * 2.6, 0, (r() - 0.5) * 1.6), 0, r() * 3, (r() - 0.5) * 0.3));
  for (let i = 0; i < 3; i++) g.add(rot(bb(0.5, 0.08, 0.35, CREAM, -1.6 + i * 0.3, 0, 0.9 - i * 0.2), 0, r() * 2));
  tufts(g, 8, 4.2, 2.4, Math.floor(r() * 100));
  return g;
}

function radioRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-1.6, -0.6, 1.5]) for (const z of [-0.95, 0.95]) g.add(cz(0.45, 0.3, TYRE, x, 0.32, z, 8));
  g.add(rot(bb(4.6, 0.25, 1.6, BURNT, 0, 0.5, 0), 0, 0, 0.04), rot(bb(1.2, 1.15, 2.0, BURNT, 1.7, 0.72, 0), 0.05, 0.08, 0), rot(bb(2.8, 1.5, 2.0, BURNT2, -0.75, 0.75, 0), 0.06, 0, 0.03),
    bx(0.02, 0.45, 1.6, BLACK, 2.31, 1.5, 0));
  // Le mat replie : couche sur le toit puis pendant au bout.
  g.add(bar(-1.9, 2.4, -0.55, 1.2, 2.1, -0.7, 0.07, GALV), bar(1.2, 2.1, -0.7, 2.3, 0.1, -1.2, 0.055, GALV), bar(-0.4, 2.35, -0.5, -0.2, 2.5, 0.6, 0.012, BLACK));
  tufts(g, 5, 4.6, 2.4, Math.floor(r() * 100));
  return g;
}

function powerRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(cy(0.95, 0.01, 0x2a2622, 0, 0, 0, 10), rot(pallet(0, 0, 0), 0, 0, 0.08), rot(bb(0.7, 0.42, 0.42, 0x2e2620, 0.05, 0.14, 0.05), 0, 0.3, 0.1), rot(jerry(BURNT, 0.7, 0.08, 0.6, 0), 0, 0.4, 1.5));
  tufts(g, 3, 1.8, 1.8, Math.floor(r() * 100));
  return g;
}

function helipadRuin(r: () => number): THREE.Group {
  const g = new THREE.Group();
  g.add(cy(3.2, 0.05, CONC2, 0, 0, 0, 20, 3.15), bb(0.3, 0.12, 0.3, CONC2, SOCK.dx, 0, SOCK.dz));
  for (let i = 0; i < 5; i++) {
    const a = r() * Math.PI * 2;
    const d = r() * 2.4;
    g.add(ico(0.4 + r() * 0.25, i % 2 ? CONC : 0x7a6a5a, Math.cos(a) * d, 0.05, Math.sin(a) * d, 1.3, 0.45, 1));
  }
  g.add(rot(bb(1.6, 0.04, 1.0, RUST, 0.8, 0.25, -1.2), 0.25, 0.6, 0.1), bar(-1.8, 0.08, 1.2, -0.4, 0.1, 1.9, 0.05, 0x6e5034), bar(-1.2, 0.08, 1.7, -0.9, 0.3, 1.2, 0.03, 0x6e5034));
  tufts(g, 10, 5.2, 5.2, Math.floor(r() * 100), 0.05);
  return g;
}

/** Les bacs a tomates (bed3, bed4) : leur carre de terre nue et leur ruine a reparer. */
const BED_LOOKS = new Map<string, { plot: THREE.Object3D; heap: THREE.Object3D }>();

/** Un carre de terre ratissee dans sa bordure de planches : rien a reparer ici (pas encore). */
function emptyPlot(w: number, d: number): THREE.Group {
  const e = 0x9a8a70;
  return G(
    bb(w - 0.3, 0.025, d - 0.3, 0x8a7a64, 0, 0, 0),
    bb(w - 0.2, 0.08, 0.08, e, 0, 0, -(d / 2 - 0.15)), bb(w - 0.2, 0.08, 0.08, e, 0, 0, d / 2 - 0.15),
    bb(0.08, 0.08, d - 0.3, e, -(w / 2 - 0.15), 0, 0), bb(0.08, 0.08, d - 0.3, e, w / 2 - 0.15, 0, 0),
  );
}

/** La ruine d'un bac a tomates n'apparait qu'avec son chantier (`open`) ; avant, le carre de terre nue. */
export function cityBedRuinLook(id: string, open: boolean): void {
  const l = BED_LOOKS.get(id);
  if (!l || l.heap.visible === open) return;
  l.heap.visible = open;
  l.plot.visible = !open;
}

/**
 * Les ruines de la ville (une par emplacement, un maillage chacune, ajoutees a la scene) :
 * bac1..4, serres 1..3, etabli, atelier, cantine, mirador, dortoir, ponton, chantier,
 * fonderie, centrale, camion radio, groupe, helistation. Memes emprises que les batiments.
 */
export function cityRuins(
  scene: THREE.Scene, a: CityAnchors,
  beds: { x: number; z: number; w: number; d: number }[], fields: { x: number; z: number; w: number; d: number }[],
): Record<string, THREE.Object3D> {
  if (a.helipad && a.windsock) SOCK = { dx: a.windsock.x - a.helipad.x, dz: a.windsock.z - a.helipad.z };
  const out: Record<string, THREE.Object3D> = {};
  const merge = (g: THREE.Group) => {
    const m = mergeColored(g);
    const top = new THREE.Box3().setFromObject(m).max.y;
    m.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = top > 0.6;
        o.receiveShadow = true;
      }
    });
    return m;
  };
  const place = (id: string, m: THREE.Object3D) => {
    m.name = `ruin-${id}`;
    scene.add(m);
    out[id] = m;
  };
  const finish = (id: string, g: THREE.Group, p: { x: number; z: number; ry?: number }) => {
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.ry ?? 0;
    place(id, merge(g));
  };
  beds.forEach((b, i) => {
    const id = `bed${i + 1}`;
    if (i < 2) return finish(id, planterRuin(b.w, b.d, 300 + i * 7), b);
    // Les bacs a tomates : un carre de terre nue tant que leur chantier n'est pas ouvert.
    const plot = merge(emptyPlot(b.w, b.d));
    const heap = merge(planterRuin(b.w, b.d, 300 + i * 7));
    heap.visible = false;
    BED_LOOKS.set(id, { plot, heap });
    place(id, at(G(plot, heap), b.x, 0, b.z));
  });
  fields.forEach((f, i) => finish(`field${i + 1}`, greenhouseRuin(f.w, f.d, 340 + i * 7), f));
  const make: [string, (r: () => number) => THREE.Group, string?][] = [
    ['bench', benchRuin], ['sawmill', sawRuin], ['kitchen', kitchenRuin], ['tower', towerRuin], ['shelter', shelterRuin], ['dock', dockRuin],
    ['quarry', quarryRuin, 'quarryShed'], ['foundry', foundryRuin], ['brickworks', brickRuin], ['radio', radioRuin], ['power', powerRuin], ['helipad', helipadRuin],
  ];
  make.forEach(([id, fn, alt], i) => {
    const p = a[id] ?? (alt ? a[alt] : undefined);
    if (p) finish(id, fn(rng(400 + i * 13)), p);
  });
  return out;
}
