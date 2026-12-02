// L'equipe de la ville (chapitre 2) : apparences des six refugies recrutes au poste de
// controle, leurs outils, les tenues des morts de la ville et l'equipement des soldats morts.
// Roles a l'ecran (contenu) : la jardiniere (Aicha), le demolisseur (Hugo), le ferrailleur (Sam),
// la fontainiere (Lea), le porteur (Karim), la caissiere (Odile). Ni insigne, ni drapeau, ni logo.

import * as THREE from 'three';
import type { HumanLook } from '../humans';
import { group } from '../kit';
import { merged } from '../props';
import { lpBall, lpBox, lpCyl, lpOcta, lpRot, lpTorus } from './items';

type CrewJob = 'farmer' | 'lumber' | 'scav' | 'fisher' | 'porter' | 'cashier';

/** Apparences de l'equipe de la ville : aucune ne reprend une tenue de la vallee. */
export const CITY_CREW_LOOK: Record<CrewJob, HumanLook> = {
  // Aicha, la jardiniere : veste de travail verte, foulard rouille.
  farmer: { shirt: 0x4f8a5a, pants: 0x5a4a3a, hair: 0x1a1210, skin: 0xc98b5f, hat: 0xb5533a, hatStyle: 1, top: 0 },
  // Hugo, le demolisseur : haut orange vif de chantier, casquette jaune.
  lumber: { shirt: 0xe07a2a, pants: 0x3a3f48, hair: 0x6a4a2a, hat: 0xe8c23a, hatStyle: 2, top: 1 },
  // Sam, le ferrailleur : bleu de travail a bretelles, casquette bordeaux.
  scav: { shirt: 0x4a5a78, pants: 0x2f3a4f, hair: 0x2a1a10, skin: 0x9a6440, hat: 0x7a2a2a, hatStyle: 2, top: 2 },
  // Lea, la fontainiere : cire bleu canard, bonnet bleu.
  fisher: { shirt: 0x2f8f9a, pants: 0x3a3a46, hair: 0xd9b46a, hat: 0x3a6fa0, hatStyle: 1, top: 0 },
  // Karim, le porteur : sweat gris, pantalon de treillis civil.
  porter: { shirt: 0x6b6f78, pants: 0x4a5a3a, hair: 0x141414, skin: 0xc98b5f, top: 1 },
  // Odile, la caissiere : gilet prune, cheveux gris, long manteau.
  cashier: { shirt: 0x8a3a5a, pants: 0x3a3440, hair: 0xb8b4ae, top: 0, coat: 0x6a5a4a },
};

// ---------------------------------------------------------------- outils (dans la main, vers +z)

/** Truelle de jardinage : manche de bois, lame triangulaire. */
function trowel(): THREE.Object3D {
  const blade = lpRot(lpCyl(0.07, 0.0, 0.2, 0xa9b0b5, 3, 0, 0, 0.3), -Math.PI / 2, 0, 0, 1, 1, 0.25);
  return group(lpRot(lpCyl(0.025, 0.025, 0.16, 0x8a5a30, 6, 0, 0, 0.08), Math.PI / 2), lpBox(0.02, 0.02, 0.06, 0x6c7278, 0, 0, 0.18), blade);
}

/** Masse : long manche, tete d'acier en travers. */
function sledge(): THREE.Object3D {
  return group(
    lpRot(lpCyl(0.035, 0.035, 0.85, 0xa8774a, 6, 0, 0, 0.34), Math.PI / 2),
    lpBox(0.3, 0.13, 0.13, 0x55595c, 0, 0, 0.78),
  );
}

/** Pince coupante : deux poignees rouges croisees, machoires d'acier. */
function pliers(): THREE.Object3D {
  return group(
    lpRot(lpBox(0.035, 0.03, 0.2, 0xb83a2f, 0.025, 0, 0.08), 0, -0.12),
    lpRot(lpBox(0.035, 0.03, 0.2, 0xb83a2f, -0.025, 0, 0.08), 0, 0.12),
    lpOcta(0.03, 0x60666c, 0, 0, 0.19),
    lpRot(lpBox(0.03, 0.025, 0.1, 0x7d858c, 0, 0, 0.25), 0, 0, 0, 1, 1, 1),
  );
}

/** Bidon d'eau bleu et tuyau enroule : il pend a la main. */
function jerryHose(): THREE.Object3D {
  return group(
    lpBox(0.3, 0.32, 0.17, 0x3f80c4, 0, -0.2, 0.05),
    lpBox(0.12, 0.05, 0.05, 0x356fad, 0, -0.01, 0.05),
    lpCyl(0.035, 0.035, 0.05, 0xf0f0ea, 6, 0.1, -0.02, 0.05),
    lpRot(lpTorus(0.11, 0.018, 0x2f6a3a, 3, 10, 0, -0.2, 0.15), 0, 0, 0),
  );
}

/** Sac de toile serre dans la main. */
function sack(): THREE.Object3D {
  return group(
    lpRot(lpBall(0.17, 0xb8a27a, 7, 5, 0, -0.17, 0.08), 0, 0, 0, 1, 1.15, 0.85),
    lpCyl(0.05, 0.07, 0.08, 0xa08a62, 6, 0, 0.0, 0.08),
  );
}

/** Caisse metallique a monnaie, poignee sur le dessus. */
function cashBox(): THREE.Object3D {
  return group(
    lpBox(0.28, 0.12, 0.2, 0x5d6a74, 0, -0.1, 0.06),
    lpBox(0.22, 0.012, 0.16, 0x4a555e, 0, -0.035, 0.06),
    lpBox(0.1, 0.03, 0.03, 0x2f3438, 0, -0.01, 0.06),
  );
}

const TOOLS: Record<CrewJob, () => THREE.Object3D> = {
  farmer: trowel, lumber: sledge, scav: pliers, fisher: jerryHose, porter: sack, cashier: cashBox,
};

/**
 * L'outil d'un membre de l'equipe, a accrocher tel quel a `Human.hand` (le manche part de la
 * main vers +z, comme les outils de la vallee). Un maillage fusionne partage par metier.
 */
export function cityCrewTool(job: string): THREE.Object3D {
  const make = TOOLS[job as CrewJob];
  if (!make) return new THREE.Group();
  return merged(`city-tool-${job}`, make, 0.03);
}

/**
 * Chemises des morts de la ville : employes de bureau (bleu pale, beige), blouse d'hopital
 * verte, gilet fluo (jaune, orange), treillis, et le sweat a capuche des coureurs (dernier).
 */
export const CITY_SHIRTS: number[] = [0xb9c6d4, 0xcdbfa6, 0x6fa08a, 0xc9c23a, 0xd9782a, 0x5b6b3e, 0x4a4f5a];

// ---------------------------------------------------------------- equipement du soldat mort

/** Le haut du corps penche des zombies (meme repere que hunched() dans zombies.ts). */
function hunchedFrame(chest: THREE.Object3D[], head: THREE.Object3D[]): THREE.Group {
  const h = group(...head);
  h.position.set(0, 0.86, 0.1);
  h.rotation.set(-0.1, 0, 0.15);
  const c = group(...chest, h);
  c.position.set(0, 0.66, 0);
  c.rotation.x = 0.2;
  return c;
}

/**
 * Casque et gilet pare-balles du soldat mort (zombie blinde), dans le repere du corps du
 * zombie : a fusionner comme l'equipement des brutes (fusedMesh). Kaki uni, sans insigne.
 */
export function soldierGear(): THREE.Object3D {
  const vestC = 0x4f5a3a;
  const pouch = 0x5d6844;
  const helmetC = 0x55613a;
  const vest = lpRot(lpCyl(0.335, 0.32, 0.44, vestC, 10, 0, 0.3, 0, true), 0, 0, 0, 1, 1, 0.8);
  const chest: THREE.Object3D[] = [
    vest,
    lpRot(lpCyl(0.3, 0.335, 0.06, vestC, 10, 0, 0.55, 0, true), 0, 0, 0, 1, 1, 0.8),
    lpBox(0.12, 0.13, 0.06, pouch, -0.14, 0.2, 0.27), lpBox(0.12, 0.13, 0.06, pouch, 0.0, 0.2, 0.28),
    lpBox(0.12, 0.13, 0.06, pouch, 0.14, 0.2, 0.27),
    lpBox(0.08, 0.05, 0.3, vestC, -0.18, 0.6, 0), lpBox(0.08, 0.05, 0.3, vestC, 0.18, 0.6, 0),
  ];
  const head: THREE.Object3D[] = [
    lpBall(0.3, helmetC, 10, 4, 0, 0.02, 0, Math.PI * 0.5),
    lpCyl(0.33, 0.33, 0.03, helmetC, 10, 0, 0.03, 0),
    lpRot(lpBox(0.02, 0.2, 0.02, 0x3a3a2a, 0.24, -0.08, 0.06), 0, 0, -0.2),
  ];
  return hunchedFrame(chest, head);
}
