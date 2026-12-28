#!/usr/bin/env python3
"""2.20 : le garage du Refuge, en ville, pour le pick-up.

- Nouveau chantier facultatif de la ville, `garage40` « Bâtir le garage du Refuge », ajouté
  à la fin des chantiers (aucun index d'objectif ne bouge). Il apparaît à l'objectif 48
  (l'hélistation), juste avant les trois chantiers du pick-up, et reste ouvert ensuite.
- Avant le chantier, l'abri de la voie express où le pick-up est garé est une ruine :
  poteaux cassés, tôles tombées, gravats. Le garage complet (murs, établi, tableau à outils,
  toit qui se replie) n'apparaît qu'une fois le chantier fini, avec l'animation de
  construction ; s'y ajoutent une dalle devant la porte, des fûts, des pneus et un panneau.
- Une fois le garage debout, les trois chantiers du pick-up coûtent 25 % de pièces en moins.
- Les parties en cours se chargent sans changement : un garage déjà bâti l'est tout de suite.
Remplacements exacts dans les deux éditions, chaque ancre vérifiée. Marqueur /*p220*/.
Doit passer après patch219.py.
"""
import json
import pathlib
import runpy
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
MARK = '/*p220*/'

EN = {
    'Bâtir le garage du Refuge': 'Build the Shelter garage',
    'Le garage du Refuge est debout': 'The Shelter garage is up',
}

MODULE = MARK + r'''
// Le garage du Refuge (2.20) : chantier facultatif de la ville (tools/patch220.py).
let g40 = null;
const G40_LOTS = ["pickup1", "pickup2", "pickup3"];
function g40cost() {
  for (const id of G40_LOTS) {
    const d = fu.find((l) => l.id === id);
    if (!d) continue;
    d.cost40 == null && (d.cost40 = d.cost.coins);
    d.cost.coins = dt("garage40") ? Math.round((d.cost40 * 0.75) / 100) * 100 : d.cost40;
  }
  for (const m of Pa) m.shown && G40_LOTS.includes(m.def.id) && !dt(m.def.id) && i2(m);
}
function g40ruin(e, cx, cz) {
  const r = new H(), q = qt(40), k = (o, ry = 0, rx = 0, rz = 0) => ((o.rotation.set(rx, ry, rz, "YXZ"), r.add(o)), o);
  const dust = [9077624, 7301729, 10115900, 6049872, 8158332];
  k(S(e.x1 - e.x0, 0.03, e.z1 - e.z0, 7828330, cx, 0.015, cz));
  k(S(1.9, 0.034, 0.05, 3816757, cx - 1.1, 0.02, cz - 0.45), 0.42);
  k(S(1.3, 0.034, 0.05, 3816757, cx + 1.3, 0.02, cz + 0.5), -0.3);
  for (const [x, z, h] of [[e.x0 + 0.07, e.z0 + 0.07, 1], [cx, e.z0 + 0.07, 2.2], [e.x1 - 0.07, e.z0 + 0.07, 2.8], [e.x1 - 0.07, e.z1 - 0.07, 1.5], [e.x0 + 0.07, e.z1 - 0.07, 0.5]]) {
    k(S(0.14, h, 0.14, m0, x, h / 2, z));
    k(S(0.16, 0.1, 0.16, lt(m0, 0, 0.3), x + 0.02, h, z), 0.4, 0.3, 0.25);
  }
  k(S(2.6, 0.14, 0.14, m0, cx + 0.3, 0.07, e.z1 + 0.5), 0.22);
  k(S(3.2, 0.1, 0.1, m0, e.x1 - 1.35, 1.45, e.z0 + 0.07), 0, 0, 0.82);
  k(gb(1.1, 2.4, GB), Math.PI / 2).position.set(e.x1 - 0.04, 1.2, e.z0 + 0.6);
  k(gb(1.2, 2.1, lt(GB, 0, 0.12)), Math.PI / 2, 0.38, 0).position.set(e.x1 + 0.45, 1, cz + 0.55);
  k(cs(1.3, 2.2, GB, 0, 0, 0), 0.2, -Math.PI / 2, 0).position.set(e.x1 + 1.25, 0.05, cz - 0.4);
  k(cs(2.4, 1.6, Wu, 0, 0, 0, 11), 0.15, -Math.PI / 2 - 0.55, 0).position.set(e.x1 - 1.2, 0.45, e.z0 - 0.5);
  k(cs(2, 1.4, lt(Wu, 0, 0.18), 0, 0, 0, 9), 0.35, -Math.PI / 2, 0).position.set(e.x0 + 1.3, 0.05, e.z1 + 0.85);
  k(cs(1.6, 0.7, Wu, 0, 0, 0, 7), -0.25, -Math.PI / 2, 0.1).position.set(e.x0 - 0.9, 0.06, cz + 0.2);
  for (const [x, z, n] of [[e.x0 - 0.55, e.z0 + 0.25, 8], [e.x1 + 0.7, e.z1 - 0.15, 9], [cx - 1.6, e.z1 + 0.55, 7], [cx + 1.7, e.z0 - 0.35, 8], [e.x1 + 0.6, e.z0 - 0.2, 5]])
    for (let j = 0; j < n; j++) {
      const s = 0.14 + q() * 0.26, a = q() * Math.PI * 2, d = q() * 0.55;
      k(S(s, s * (0.5 + q() * 0.5), s * (0.7 + q() * 0.6), dust[Math.floor(q() * dust.length)], x + Math.cos(a) * d, s * 0.3, z + Math.sin(a) * d), q() * 3, q() - 0.5, q() - 0.5);
    }
  for (const [x, z] of [[e.x0 - 0.3, e.z1 + 0.3], [e.x1 + 0.3, e.z0 + 0.9], [cx + 0.8, e.z1 + 0.25], [e.x0 + 0.4, e.z0 - 0.25]])
    k(F(0, 0.13, 0.34, 6126138, 5, x, 0.17, z));
  return xt(It(r));
}
function g40extra(e, cx, cz) {
  const r = new H(), k = (o, ry = 0, rz = 0) => ((o.rotation.set(0, ry, rz), r.add(o)), o);
  k(S(2.2, 0.02, e.z1 - e.z0, 10328463, e.x0 - 1.1, 0.012, cz));
  for (const z of [e.z0 + 0.12, e.z1 - 0.12]) k(S(2.2, 0.025, 0.12, 14725690, e.x0 - 1.1, 0.014, z));
  for (const [z, c] of [[e.z0 + 0.45, 3104650], [e.z0 + 1.05, 11025962]]) {
    k(F(0.27, 0.27, 0.82, c, 12, e.x1 + 0.45, 0.41, z));
    k(F(0.28, 0.28, 0.03, lt(c, 0, 0.35), 12, e.x1 + 0.45, 0.83, z));
    k(F(0.28, 0.28, 0.03, lt(c, 0, 0.35), 12, e.x1 + 0.45, 0.3, z));
  }
  for (let j = 0; j < 3; j++) {
    k(F(0.36, 0.36, 0.2, 2368548, 14, e.x1 + 0.5, 0.1 + j * 0.21, e.z1 - 0.4));
    k(F(0.17, 0.17, 0.205, 5592405, 10, e.x1 + 0.5, 0.1 + j * 0.21, e.z1 - 0.4));
  }
  k(S(0.3, 0.38, 0.14, 11545120, e.x0 - 0.45, 0.19, e.z1 + 0.28), 0.3);
  const px = e.x0 - 1.75, pz = e.z0 - 0.3, wk = 2829099;
  for (const dx of [-0.62, 0.62]) k(S(0.09, 2.3, 0.09, m0, px + dx, 1.15, pz));
  k(S(1.5, 0.78, 0.06, 14722618, px, 1.95, pz + 0.07));
  k(S(1.58, 0.06, 0.08, lt(14722618, 0, 0.4), px, 2.36, pz + 0.07));
  k(S(1.58, 0.06, 0.08, lt(14722618, 0, 0.4), px, 1.54, pz + 0.07));
  k(S(0.7, 0.11, 0.02, wk, px - 0.04, 1.93, pz + 0.11), 0, 0.6);
  k(S(0.1, 0.24, 0.02, wk, px + 0.27, 2.2, pz + 0.11), 0, 0.2);
  k(S(0.1, 0.24, 0.02, wk, px + 0.44, 2.07, pz + 0.11), 0, 1.3);
  k(F(0.075, 0.075, 0.02, wk, 10, px - 0.36, 1.72, pz + 0.11)).rotation.x = Math.PI / 2;
  return xt(It(r));
}
function g40init() {
  if (!Z || g40 || !Vt.garageBody40) return;
  rI.garage40 = "Le garage du Refuge est debout";
  const e = ft.garage, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2;
  const ruin = g40ruin(e, cx, cz), g = new H();
  Et.add(ruin);
  Et.add(g);
  g.add(Vt.garageBody40, g40extra(e, cx, cz));
  so.garage40 = ruin;
  g40 = { g, ruin, solids: [{ x: e.x1 + 0.45, z: e.z0 + 0.75, r: 0.6 }, { x: e.x1 + 0.5, z: e.z1 - 0.4, r: 0.4 }] };
  if (!dt("garage40")) {
    g.visible = !1;
    Fm = !1;
    Vt.garageLid && (Vt.garageLid.visible = !1);
  }
  g40cost();
}
function g40done(t) {
  Fm = !0;
  w.seen.includes("garage40") || w.seen.push("garage40");
  g40 && g40.solids && (Vt.solids.push(...g40.solids), (g40.solids = null));
  const lid = Vt.garageLid;
  lid && Jx && (t ? ((Jx.k = 1), (lid.scale.y = 1), (lid.visible = !0)) : ((Jx.k = 0.02), (lid.scale.y = 0.02), (lid.visible = !1)));
  g40cost();
  t ||
    dt("pickup3") ||
    Lt(L29("🔧 Au garage, les chantiers du pick-up coûtent 25 % de pièces en moins", "🔧 At the garage, pickup builds cost 25% fewer coins"));
}
function g40hint(id) {
  id === "garage40" && Hm("garage40", L29("🏚️ Nouveau chantier : le garage du Refuge, un toit pour ton pick-up", "🏚️ New build: the Shelter garage, a roof for your pickup"));
}
'''

PATCHES = [
    # Le chantier, ajouté après le dernier de la ville.
    ('      after: 52,\n    },\n  ];\nZ8.filter((n) => n.optional)',
     '      after: 52,\n    },\n    {\n      id: "garage40",\n      name: "Bâtir le garage du Refuge",\n'
     '      icon: "🏚️",\n      x: 12.4,\n      z: 13.4,\n      site: { x: 16.15, z: 16.6 },\n'
     '      cost: { coins: 11e3, brick: 25, plank: 20, metal: 12 },\n      after: 48,\n      optional: !0,\n'
     '    },\n  ];\nZ8.filter((n) => n.optional)'),
    # Le garage complet reste un objet à part (pas fusionné avec le décor) pour être montré plus tard.
    ('  (x.position.set(v, 0, i), n.add(xt(x)));',
     '  (x.position.set(v, 0, i), n.add(xt(x)), t.keep.add(x), (t.garageBody40 = x));'),
    ('    case "pickup1":\n      tn.setStage(1);\n      break;',
     '    case "garage40":\n      g40 && vd(n, g40.g, t, () => g40done(t));\n      break;\n'
     '    case "pickup1":\n      tn.setStage(1);\n      break;'),
    ('      x &&\n        !m.shown &&\n        ((m.shown = !0),',
     '      x &&\n        !m.shown &&\n        (g40hint(m.def.id), (m.shown = !0),'),
    ('for (const n of w.built) V6(n, !0);', 'g40init();\nfor (const n of w.built) V6(n, !0);'),
    ('function W6(n) {', MODULE + 'function W6(n) {'),
]


def apply(s, old, new, name):
    n = s.count(old)
    if n != 1:
        sys.exit(f'{name}: ancre trouvée {n} fois (attendu 1) : {old[:70]!r}')
    return s.replace(old, new)


def main():
    done = 0
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p219*/' not in s:
            sys.exit(f'{path}: patch219 absent')
        for old, new in PATCHES:
            s = apply(s, old, new, f'{path.parent.name}/{path.name}')
        path.write_text(s, encoding='utf-8')
        done += 1
        print('patché', path)
    cat_path = ROOT / 'en26.json'
    cat = json.loads(cat_path.read_text(encoding='utf-8'))
    if any(k not in cat for k in EN):
        cat.update({k: v for k, v in EN.items() if k not in cat})
        cat_path.write_text(json.dumps(cat, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        done += 1
    if done:
        runpy.run_path(str(ROOT / 'pack_lang.py'))


if __name__ == '__main__':
    main()
