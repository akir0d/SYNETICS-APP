import { O } from './plan.mjs';
const f = (v) => (Math.round(v * 100) / 100).toString();
const foot = (o) => o.box ? `box ${o.box[0]}x${o.box[1]}` : o.solids ? o.solids.map(([dx, dz, r]) => `(${f(dx)},${f(dz)}) r${r}`).join(' ') : o.pad ? 'pad r1.45' : o.up ? 'up r1.0' : o.zone ? `zone r${o.zone}` : o.stand ? 'stand' : '';
let last = '';
for (const o of O) {
  if (o.id.startsWith('decor:') || o.id.startsWith('lane') || o.id.startsWith('rest:')) continue;
  console.log(`| ${o.id} | ${f(o.x)}, ${f(o.z)} | ${foot(o)} | ${o.reg ?? ''} |`);
}
