// Controle du plan de la ville : chevauchements, couloirs, noeuds de navigation, roles de la vallee.
import { VALLEY, O } from './plan.mjs';

const problems = [];
const warn = [];
const P = (m) => problems.push(m);
const W = (m) => warn.push(m);

// ---- geometrie du moteur
const CAMP_SIZES = [[-13, 13], [-13, 19], [-19, 19]];
const CAMP_Z = [-11, 11];
const GATE = 2.6;
const FARM = { minX: -48, maxX: -23, minZ: -11, maxZ: 11 };
const STATION = { minX: 24, maxX: 50, minZ: 5, maxZ: 31 };
const BLOCKS = (await import('./blocks.mjs')).BLOCKS;
const M = 1.6;
const nodes = [];
const boxes = [];
for (const [x0, x1] of CAMP_SIZES) boxes.push({ x0, x1, z0: CAMP_Z[0], z1: CAMP_Z[1], kind: 'camp' });
boxes.push({ x0: FARM.minX, x1: FARM.maxX, z0: FARM.minZ, z1: FARM.maxZ, kind: 'farm' });
boxes.push({ x0: STATION.minX, x1: STATION.maxX, z0: STATION.minZ, z1: STATION.maxZ, kind: 'station' });
for (const b of BLOCKS) boxes.push({ ...b, kind: 'block' });
for (const b of boxes) nodes.push([b.x0 - M, b.z0 - M], [b.x1 + M, b.z0 - M], [b.x0 - M, b.z1 + M], [b.x1 + M, b.z1 + M]);
// Couloirs a garder libres (rectangles)
const corridors = [
  { n: 'porte nord', x0: -GATE, x1: GATE, z0: -12.9, z1: -9.1, ok: ['jam:north'] },
  { n: 'porte sud', x0: -GATE, x1: GATE, z0: 9.1, z1: 12.9 },
  { n: 'allee nord-sud', x0: -1.6, x1: 1.6, z0: -11, z1: 11 },
  { n: 'porte ouest niv1', x0: -14.9, x1: -11.1, z0: -2.25, z1: 2.25 },
  { n: 'porte ouest niv3', x0: -20.9, x1: -17.1, z0: -2.25, z1: 2.25 },
  { n: 'allee ouest', x0: -19, x1: -1.6, z0: -1.4, z1: 1.4 },
  { n: 'porte est hopital', x0: -24.9, x1: -21.1, z0: -2.25, z1: 2.25 },
  { n: 'porte sud hopital', x0: -46.4, x1: -41.6, z0: 9.1, z1: 12.9, ok: ['jam:hospital'] },
  { n: 'porte ouest supermarche', x0: 22.1, x1: 25.9, z0: 16.3, z1: 21.7, ok: ['jam:market'] },
  { n: 'trouee du quai', x0: -3.6, x1: 7.6, z0: 20.8, z1: 26.6 },
];

// Les emprises tournent avec l'objet (ry, convention three : x' = dx cos + dz sin, z' = -dx sin + dz cos).
const rot = (o, dx, dz) => { const ry = o.ry ?? 0; return [dx * Math.cos(ry) + dz * Math.sin(ry), -dx * Math.sin(ry) + dz * Math.cos(ry)]; };
const solidsOf = (o) => (o.solids ?? []).map(([dx, dz, r]) => { const [a, b] = rot(o, dx, dz); return { x: o.x + a, z: o.z + b, r, o }; });
const boxOf = (o) => (o.box ? { x0: o.x - o.box[0] / 2, x1: o.x + o.box[0] / 2, z0: o.z - o.box[1] / 2, z1: o.z + o.box[1] / 2, o } : null);
const circBoxDist = (c, b) => {
  const dx = Math.max(b.x0 - c.x, 0, c.x - b.x1);
  const dz = Math.max(b.z0 - c.z, 0, c.z - b.z1);
  return Math.hypot(dx, dz) - c.r;
};
const boxBoxGap = (a, b) => {
  const dx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0);
  const dz = Math.max(a.z0 - b.z1, b.z0 - a.z1, 0);
  return dx > 0 || dz > 0 ? Math.hypot(dx, dz) : -Math.min(a.x1 - b.x0, b.x1 - a.x0, a.z1 - b.z0, b.z1 - a.z0);
};
const live = O.filter((o) => !o.skip);
const solids = live.flatMap(solidsOf);
const bxs = live.map(boxOf).filter(Boolean);
const obstacles = [...solids.map((c) => ({ c })), ...bxs.map((b) => ({ b }))];
const ok = (a, b) => (a.okWith ?? []).includes(b.id) || (b.okWith ?? []).includes(a.id) || (a.same ?? []).includes(b.id);
const late = (a, b) => (a.late && b.pad) || (b.late && a.pad);

// 1. obstacles entre eux (ecart >= 0.9 dans le camp, >= 0.2 ailleurs, sauf poches declarees)
const GAP = (a, b) => (a.reg === 'camp' && b.reg === 'camp' && !a.pocket && !b.pocket ? 0.9 : 0.15);
for (let i = 0; i < obstacles.length; i++) {
  for (let j = i + 1; j < obstacles.length; j++) {
    const A = obstacles[i];
    const B = obstacles[j];
    const oa = (A.c ?? A.b).o;
    const ob = (B.c ?? B.b).o;
    if (oa === ob || ok(oa, ob) || late(oa, ob) || (oa.id.startsWith('decor:') && ob.id.startsWith('decor:'))) continue;
    let gap;
    if (A.c && B.c) gap = Math.hypot(A.c.x - B.c.x, A.c.z - B.c.z) - A.c.r - B.c.r;
    else if (A.c) gap = circBoxDist(A.c, B.b);
    else if (B.c) gap = circBoxDist(B.c, A.b);
    else gap = boxBoxGap(A.b, B.b);
    const need = GAP(oa, ob);
    if (gap < need) P(`obstacles trop proches : ${oa.id} / ${ob.id} (ecart ${gap.toFixed(2)} < ${need})`);
  }
}
// 2. zones (piles, zones de paiement, cercles de fouille, places debout) : pas sur un obstacle
const zoneR = (o) => (o.pad ? 1.45 : o.up ? 1.0 : o.zone ?? o.stand ?? 0);
const zones = live.filter((o) => zoneR(o) > 0);
for (const z of zones) {
  for (const s of solids) {
    if (s.o === z || ok(z, s.o) || late(z, s.o)) continue;
    const d = Math.hypot(z.x - s.x, z.z - s.z) - s.r;
    // On doit pouvoir se tenir au centre (rayon du joueur 0.4) ; un anneau peut lecher un obstacle.
    const minD = z.stand ? 0.45 : 0.6;
    if (d < minD) P(`zone sur un obstacle : ${z.id} dans ${s.o.id} (${d.toFixed(2)})`);
  }
  for (const b of bxs) {
    if (b.o === z || ok(z, b.o)) continue;
    const d = circBoxDist({ x: z.x, z: z.z, r: 0 }, b);
    if (d < (z.stand ? 0.45 : 0.6)) P(`zone sur un bac : ${z.id} dans ${b.o.id} (${d.toFixed(2)})`);
    else if (z.pad && d < 1.45 - (z.soft ?? 0)) W(`anneau de ${z.id} sous ${b.o.id} (${d.toFixed(2)})`);
  }
}
// 3. zones entre elles : deux zones actives ne se recouvrent pas
for (let i = 0; i < zones.length; i++) {
  for (let j = i + 1; j < zones.length; j++) {
    const a = zones[i];
    const b = zones[j];
    if (ok(a, b) || (a.stand && b.stand) || (a.stand && !b.pad) || (b.stand && !a.pad)) continue;
    if ((a.stand && b.pad) || (b.stand && a.pad)) continue; // une place de repos sur une zone : la nuit, sans effet
    if ((a.never ?? []).includes(b.id) || (b.never ?? []).includes(a.id)) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    const need = zoneR(a) + zoneR(b) - 0.05;
    if (d < need) P(`zones qui se recouvrent : ${a.id} / ${b.id} (${d.toFixed(2)} < ${need.toFixed(2)})`);
  }
}
// 4. couloirs libres
for (const c of corridors) {
  const cb = { x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 };
  for (const s of solids) {
    if ((c.ok ?? []).some((k) => s.o.id.startsWith(k))) continue;
    if (circBoxDist(s, cb) < 0.05) P(`obstacle dans le couloir ${c.n} : ${s.o.id}`);
  }
  for (const b of bxs) if (boxBoxGap(b, cb) < 0.05) P(`bac dans le couloir ${c.n} : ${b.o.id}`);
}
// 5. noeuds de navigation : aucun obstacle a moins de 0.6 m
for (const [nx, nz] of nodes) {
  for (const s of solids) {
    if (Math.hypot(nx - s.x, nz - s.z) < s.r + 0.6) P(`obstacle sur un noeud de navigation (${nx.toFixed(1)}, ${nz.toFixed(1)}) : ${s.o.id}`);
  }
}
// 6. dans un ilot (bloc de navigation) : interdit, sauf epaves declarees
for (const o of live) {
  if (o.inBlock) continue;
  for (const b of BLOCKS) {
    if (o.x > b.x0 - 0.2 && o.x < b.x1 + 0.2 && o.z > b.z0 - 0.2 && o.z < b.z1 + 0.2) P(`dans un bloc de navigation : ${o.id}`);
  }
}
// 6b. le magasin du supermarche : boite fermee, hors navigation (rien d'interactif dedans)
const store = live.find((o) => o.store);
if (store) {
  const sb = boxOf(store);
  for (const o of live) {
    if (o === store || o.id.startsWith('decor:')) continue;
    const pts = [[o.x, o.z], ...(Array.isArray(o.stand) ? [o.stand] : []), ...(Array.isArray(o.jamStand) ? [o.jamStand] : [])];
    for (const [x, z] of pts) if (circBoxDist({ x, z, r: 0 }, sb) < 0.6) P(`dans le magasin ferme : ${o.id}`);
  }
}
// 7. regions
const inside = (o, b) => o.x > b.x0 && o.x < b.x1 && o.z > b.z0 && o.z < b.z1;
for (const o of live) {
  const camp1 = { x0: -13, x1: 13, z0: -11, z1: 11 };
  const camp = { x0: -19, x1: 19, z0: -11, z1: 11 };
  const farm = { x0: FARM.minX, x1: FARM.maxX, z0: FARM.minZ, z1: FARM.maxZ };
  const st = { x0: STATION.minX, x1: STATION.maxX, z0: STATION.minZ, z1: STATION.maxZ };
  if (o.reg === 'camp' && !inside(o, camp1)) P(`hors du camp niv. 1 : ${o.id}`);
  if (o.reg === 'campE' && !(inside(o, camp) && o.x > 13)) P(`hors de la bande est : ${o.id}`);
  if (o.reg === 'campW' && !(inside(o, camp) && o.x < -13)) P(`hors de la bande ouest : ${o.id}`);
  if (o.reg === 'farm' && !inside(o, farm)) P(`hors de la cour de l'hopital : ${o.id}`);
  if (o.reg === 'station' && !inside(o, st)) P(`hors du supermarche : ${o.id}`);
  if (o.reg === 'out' && (inside(o, camp) || inside(o, farm) || inside(o, st))) P(`dans un enclos (doit etre dehors) : ${o.id}`);
  // Distance aux murs du camp pour les obstacles interieurs (allee de reparation)
  if ((o.reg === 'camp' || o.reg === 'campE' || o.reg === 'campW') && !o.pocket) {
    for (const s of solidsOf(o)) {
      const dz = Math.min(s.z - -11, 11 - s.z) - s.r;
      if (dz < 0.9) P(`trop pres du mur nord/sud : ${o.id} (${dz.toFixed(2)})`);
    }
    const b = boxOf(o);
    if (b && (b.z0 - -11 < 0.9 || 11 - b.z1 < 0.9)) P(`bac trop pres du mur nord/sud : ${o.id}`);
  }
  if (o.reg === 'camp' && !o.pocket) {
    for (const s of solidsOf(o)) {
      const dx = Math.min(s.x - -13, 13 - s.x) - s.r;
      if (dx < 0.9) P(`trop pres du mur est/ouest (niv. 1) : ${o.id} (${dx.toFixed(2)})`);
    }
    const b = boxOf(o);
    if (b && (b.x0 - -13 < 0.9 || 13 - b.x1 < 0.9)) P(`bac trop pres du mur est/ouest : ${o.id}`);
  }
}
// 8. roles de la vallee : plus de 2 m
for (const o of live) {
  if (!o.role) continue;
  const ref = VALLEY[o.role];
  if (!ref) { P(`role inconnu ${o.role} (${o.id})`); continue; }
  for (const [vx, vz] of ref) {
    const d = Math.hypot(o.x - vx, o.z - vz);
    if (d < 2.0) P(`trop pres de la vallee (${o.role}) : ${o.id} a ${d.toFixed(2)} m de (${vx}, ${vz})`);
  }
}
// 9. hauteur au sud du camp (R3) : rien de haut entre z 11 et 14, x -19..19
for (const o of live) if ((o.h ?? 0) > 1.6 && o.z > 11 && o.z < 14.5 && Math.abs(o.x) < 20) P(`trop haut au sud du camp : ${o.id}`);

// 10. places debout des noeuds et des bouchons : libres, hors des blocs (0,6 m), a portee
const RAD = { wreck: 2.7, tank: 2.0, pole: 2.4, pallet: 2.2, shelf: 1.8, rubble: 2.4 };
const inBlockPt = (x, z, m) => BLOCKS.some((b) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m);
for (const o of live) {
  for (const [key, reach] of [['stand', RAD[o.node]], ['jamStand', 3.2]]) {
    const s = o[key];
    if (!Array.isArray(s)) continue;
    const [x, z] = s;
    if (inBlockPt(x, z, 0.6)) P(`place debout dans/au bord d'un bloc : ${o.id} (${x}, ${z})`);
    for (const c of solids) if (Math.hypot(x - c.x, z - c.z) - c.r < 0.45) P(`place debout sur un obstacle : ${o.id} dans ${c.o.id}`);
    if (Math.hypot(x - o.x, z - o.z) > reach - 0.2) P(`place debout hors de portee : ${o.id} (${Math.hypot(x - o.x, z - o.z).toFixed(2)} > ${reach} - 0.2)`);
  }
  // Toute cible (zone, chantier, fleche, place) hors des blocs de 0,6 m
  if (!o.inBlock && zoneR(o) > 0 && !o.id.startsWith('mouth:') && inBlockPt(o.x, o.z, 0.6)) P(`cible au bord d'un bloc : ${o.id}`);
}
// 11. bouches de la horde : a 0,6 m au moins des murs (enclos, blocs, magasin) et des obstacles
const wallsOf = (b) => [[b.x0, b.z0, b.x1, b.z0], [b.x0, b.z1, b.x1, b.z1], [b.x0, b.z0, b.x0, b.z1], [b.x1, b.z0, b.x1, b.z1]];
const segD = (x, z, [x1, z1, x2, z2]) => { const dx = x2 - x1, dz = z2 - z1; const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - x1 - t * dx, z - z1 - t * dz); };
const wallBoxes = [...CAMP_SIZES.map(([x0, x1]) => ({ x0, x1, z0: CAMP_Z[0], z1: CAMP_Z[1] })), { x0: FARM.minX, x1: FARM.maxX, z0: FARM.minZ, z1: FARM.maxZ }, { x0: STATION.minX, x1: STATION.maxX, z0: STATION.minZ, z1: STATION.maxZ }, ...BLOCKS, ...(store ? [boxOf(store)] : [])];
for (const m of live.filter((o) => o.id.startsWith('mouth:'))) {
  const r = m.zone ?? 0.5;
  for (const b of wallBoxes) for (const w of wallsOf(b)) if (segD(m.x, m.z, w) < 0.6) P(`bouche contre un mur : ${m.id} (${segD(m.x, m.z, w).toFixed(2)})`);
  if (inBlockPt(m.x, m.z, 0)) P(`bouche dans un bloc : ${m.id}`);
  for (const c of solids) if (Math.hypot(m.x - c.x, m.z - c.z) - c.r < 0.6) P(`bouche sur un obstacle : ${m.id} / ${c.o.id}`);
}
// 12. reparation de la cloture : chaque troncon garde une place libre (0,9 a 1,7 m du mur vers
// l'interieur, en glissant de +-1 m le long du mur), a chaque taille du camp.
const LV_OF = (id) => (/^(armory|house1|house2|pad:armory|pad:house1|pad:house2|huntRest)/.test(id) ? 2 : /^(infirmary|house3|house4|tower[NS][EW]|pad:infirmary|pad:house3|pad:house4|pad:tower[NS])/.test(id) ? 3 : /^(house5|house6|pad:house5|pad:house6)/.test(id) ? 4 : 1);
for (const [lv, [minX, maxX]] of [[1, CAMP_SIZES[0]], [2, CAMP_SIZES[1]], [3, CAMP_SIZES[2]], [4, CAMP_SIZES[2]]]) {
  const minZ = CAMP_Z[0], maxZ = CAMP_Z[1], s0 = -12.3, s1 = -4.9;
  const runs = [[minX, minZ, -GATE, minZ], [GATE, minZ, maxX, minZ], [maxX, minZ, maxX, maxZ]];
  let x = maxX;
  for (const [c0, c1] of [[-GATE, GATE], [s0, s1]].sort((a, b) => b[1] - a[1])) { if (x > c1 + 0.01) runs.push([x, maxZ, c1, maxZ]); x = Math.min(x, c0); }
  if (x > minX) runs.push([x, maxZ, minX, maxZ]);
  runs.push([minX, maxZ, minX, minZ]);
  const sol = solids.filter((c) => LV_OF(c.o.id) <= lv && !c.o.late);
  const bx = bxs.filter((b) => LV_OF(b.o.id) <= lv);
  for (const [x1, z1, x2, z2] of runs) {
    const len = Math.hypot(x2 - x1, z2 - z1); const k = Math.max(1, Math.round(len / 2.6));
    for (let i = 0; i < k; i++) {
      const ax = x1 + (x2 - x1) * i / k, az = z1 + (z2 - z1) * i / k, bx2 = x1 + (x2 - x1) * (i + 1) / k, bz2 = z1 + (z2 - z1) * (i + 1) / k;
      const fx = (ax + bx2) / 2, fz = (az + bz2) / 2, ang = Math.atan2(bz2 - az, bx2 - ax);
      if (Math.abs(fx - minX) < 0.01 && Math.abs(fz) < 2.75) continue; // porte ouest
      // Regle du jeu : on repare a moins de 1,7 m du troncon, d'un cote ou de l'autre. La place
      // de la ville (repairStand) : cote interieur, de 0,9 a 1,5 m du troncon, le long du troncon
      // et jusqu'a 0,8 m au-dela de ses bouts ; libre = 0,45 m des obstacles.
      const nx = -Math.sin(ang), nz = Math.cos(ang), tx = Math.cos(ang), tz = Math.sin(ang);
      const half = Math.hypot(bx2 - ax, bz2 - az) / 2;
      let ok = false;
      for (const d of [1.2, 0.9, 1.5]) for (let t = 0; t <= half + 0.8 && !ok; t += 0.2) for (const sg of [1, -1]) {
        const px = fx + nx * d + tx * t * sg, pz = fz + nz * d + tz * t * sg;
        const along = Math.max(0, Math.abs(t) - half);
        if (Math.hypot(along, d) > 1.5) continue;
        if (sol.some((c) => Math.hypot(px - c.x, pz - c.z) - c.r < 0.45)) continue;
        if (bx.some((b) => circBoxDist({ x: px, z: pz, r: 0 }, b) < 0.45)) continue;
        ok = true;
      }
      if (!ok) P(`troncon sans place de reparation (niv. ${lv}) : (${fx.toFixed(1)}, ${fz.toFixed(1)})`);
    }
  }
}

console.log(`${live.length} objets, ${solids.length} cercles, ${bxs.length} bacs, ${nodes.length} noeuds`);
for (const w of warn) console.log('  (info)', w);
for (const p of problems) console.log('  PROBLEME', p);
console.log(problems.length ? `${problems.length} probleme(s)` : 'plan OK');
process.exitCode = problems.length ? 1 : 0;
