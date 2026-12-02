// R1 : rien d'interactif juste au nord d'un volume haut (la camera regarde le nord depuis le sud, 52 degres).
import { O } from './plan.mjs';
const HMAX = { sawmill: 4.0, shelter: 3.6, kitchen: 3.6, campfire: 2.8, power: 3.0, chest: 4.6, bench: 1.8, stall: 1.6, dock: 1.8, helipad: 0.6, tower: 3.5, armory: 3.4, infirmary: 3.4, warehouse: 4.5,
  radio: 3.2, brickworks: 6.0, foundry: 5.0, quarryShed: 4.0, farmhouse: 3.2, guerite: 1.6, bus: 2.2, caravan: 2.2, 'jam:north:towed': 2.6, windsock: 1.0 };
const hOf = (o) => HMAX[o.id] ?? (o.id.startsWith('house') ? 4.5 : o.id.startsWith('tower') || o.id.startsWith('farmTower') ? 3.5 : o.id.startsWith('mast') ? 1.2
  : /^bed\d/.test(o.id) ? 1.8 : /^field\d/.test(o.id) ? 4.0 : o.id.startsWith('decor:') ? 0 : o.id.startsWith('wreck') || o.id.startsWith('jam:') ? 1.6 : 0);
const vols = [];
for (const o of O) {
  const h = hOf(o);
  if (h <= 1.7) continue;
  let x0, x1, zN;
  if (o.box) { x0 = o.x - o.box[0] / 2; x1 = o.x + o.box[0] / 2; zN = o.z - o.box[1] / 2; }
  else if (o.solids) {
    const ry = o.ry ?? 0;
    const pts = o.solids.map(([dx, dz, r]) => [o.x + dx * Math.cos(ry) + dz * Math.sin(ry), o.z - dx * Math.sin(ry) + dz * Math.cos(ry), r]);
    x0 = Math.min(...pts.map(([x, , r]) => x - r)); x1 = Math.max(...pts.map(([x, , r]) => x + r)); zN = Math.min(...pts.map(([, z, r]) => z - r));
  }
  else if (o.vol) { [x0, x1, zN] = o.vol; }
  else continue;
  vols.push({ o, x0, x1, zN, d: (h - 1) / 1.28 });
}
const zoneR = (o) => (o.pad ? 1.45 : o.up ? 1.0 : o.zone ?? 0);
let n = 0;
for (const z of O) {
  if (zoneR(z) <= 0.55 && !z.pad) continue;
  if (z.id.startsWith('mouth:') || z.id.startsWith('home:')) continue;
  for (const v of vols) {
    if (v.o === z) continue;
    if (z.x < v.x0 - 0.3 || z.x > v.x1 + 0.3) continue;
    const north = v.zN - z.z;
    if (north > 0 && north < v.d + 0.3) { console.log(`  R1 cache : ${z.id} (${z.x}, ${z.z}) derriere ${v.o.id} (h ${hOf(v.o)}, ${north.toFixed(2)} m au nord, bande ${v.d.toFixed(2)})`); n++; }
  }
}
console.log(n ? `${n} zone(s) cachee(s)` : 'R1 OK');
process.exitCode = n ? 1 : 0;
