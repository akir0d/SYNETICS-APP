import { O } from './plan.mjs';
const X0 = -21, X1 = 21, Z0 = -12, Z1 = 14, SX = 0.5, SZ = 1;
const W = Math.round((X1 - X0) / SX), H = Math.round((Z1 - Z0) / SZ);
const g = Array.from({ length: H }, () => Array(W).fill(' '));
const put = (x, z, ch) => { const i = Math.floor((x - X0) / SX), j = Math.floor((z - Z0) / SZ); if (j >= 0 && j < H && i >= 0 && i < W) g[j][i] = ch; };
// murs niv.1 et niv.3
for (let x = -19; x <= 19; x += SX) { if (Math.abs(x) > 2.6) put(x, -11, x < -13 || x > 13 ? '.' : '='); if (Math.abs(x) > 2.6 && !(x > -12.3 && x < -4.9)) put(x, 11, x < -13 || x > 13 ? '.' : '='); }
for (let z = -11; z <= 11; z += SZ) { put(-13, z, Math.abs(z) < 2.75 ? ' ' : '|'); put(13, z, '|'); put(-19, z, Math.abs(z) < 2.75 ? ' ' : ':'); put(19, z, ':'); }
for (let x = -12.3; x < -4.9; x += SX) put(x, 11, '#');
const sym = { sawmill: 'A', shelter: 'D', tower: 'M', campfire: 'F', power: 'G', kitchen: 'C', bed: 'b', bench: 'E', chest: 'R', armory: 'P', house: 'T', infirmary: 'Q', cornerTower: 'm' };
for (const o of O) {
  if (o.x < X0 || o.x > X1 || o.z < Z0 || o.z > Z1) continue;
  const ch = sym[o.role] ?? (o.id.startsWith('house') ? 'T' : o.id.startsWith('mast') ? 'L' : o.id.startsWith('pad') || o.id === 'campPad' || o.id === 'busPad' ? 'o' : o.id.startsWith('up:') ? '^' : o.zone && !o.stand ? '+' : o.stand ? '' : o.solids ? '*' : '');
  if (!ch) continue;
  if (o.box) { for (let x = o.x - o.box[0] / 2; x <= o.x + o.box[0] / 2; x += SX) for (let z = o.z - o.box[1] / 2; z <= o.z + o.box[1] / 2; z += SZ) put(x, z, ch); continue; }
  if (o.solids) { for (const [dx, dz, r] of o.solids) for (let x = -r; x <= r; x += SX) for (let z = -r; z <= r; z += SZ) if (x * x + z * z <= r * r) put(o.x + dx + x, o.z + dz + z, ch); continue; }
  put(o.x, o.z, ch);
}
console.log('     x=-21' + ' '.repeat(W - 18) + 'x=21');
g.forEach((row, j) => console.log(String(Z0 + j * SZ).padStart(4) + ' ' + row.join('')));
