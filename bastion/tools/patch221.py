#!/usr/bin/env python3
"""2.21 : lot 9, fin de partie en ville (docs/plan-30.md).

Le niveau 5 du Refuge (« zone verte », qui fusionne le Refuge et l'hôpital derrière une seule
enceinte) ouvre deux chantiers facultatifs, ajoutés à la fin des chantiers de la ville (aucun
index d'objectif ne bouge) :

- `garage41` « Réparer le garage des ambulances » (pick-up réparé requis), au sud de la zone
  verte, entre la dernière serre et le mirador sud-ouest. Une ruine l'annonce dès le niveau 5.
  Une fois réparé, le pick-up y est garé, et le retour à la vallée part de là : la zone de
  voyage, la place d'arrivée et le trajet de départ y sont déplacés.
- `heli41` « Équiper l'hélistation » (hangar, cuves, pompe) : les caisses du Faucon sont 50 %
  plus grosses ; les expéditions spéciales sont annoncées pour plus tard.

Le retour à la vallée depuis la ville demande désormais ce garage (`A7`, `Xb('ville')`, fenêtre de
fin de campagne, texte du départ de la vallée). Le garage de la voie express (2.20) reste en place.
Remplacements exacts dans les deux éditions, chaque ancre vérifiée. Marqueur /*p221*/.
Doit passer après patch220.py.
"""
import json
import pathlib
import runpy
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
MARK = '/*p221*/'

EN = {
    'Réparer le garage des ambulances': 'Repair the ambulance garage',
    'Le garage des ambulances est réparé': 'The ambulance garage is repaired',
    'Équiper l’hélistation': 'Equip the helipad',
    'L’hélistation est équipée': 'The helipad is equipped',
}

MODULE = MARK + r'''
// Lot 9 (2.21) : garage des ambulances et hélistation équipée, au niveau 5 du Refuge (tools/patch221.py).
let g41 = null, h41 = null;
const G41_BOX = { x0: -25.6, x1: -19.9, z0: 8.4, z1: 11, door: "west" };
const G41_AT = { x: -22.75, z: 9.7 }, G41_PAD = { x: -23.6, z: 6.6 }, G41_SPAWN = { x: -23, z: 4.2 };
const G41_DRIVE = [[-22.75, 9.7], [-27.5, 9.7], [-36, 9.8], [-42.4, 9.9], [-44, 10.4]];
function g41show(id) {
  if (id === "garage41") return g41tick(), Z && w.campLv >= 5 && dt("pickup3");
  if (id === "heli41") return Z && w.campLv >= 5 && dt("helipad");
  return !0;
}
function g41tick() {
  if (!g41 || g41.on || !(w.campLv >= 5)) return;
  g41.on = !0;
  Vt.walls.push(...g41.walls);
  dt("garage41") || (g41.ruin.visible = !0);
}
function h41build() {
  const part = () => {
    const r = new H();
    return [r, (o, ry = 0, rx = 0, rz = 0) => ((o.rotation.set(rx, ry, rz, "YXZ"), r.add(o)), o)];
  };
  const x0 = -25.3, x1 = -21.5, z0 = -10.5, z1 = -7.9, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const [a, ka] = part();
  ka(S(x1 - x0, 0.04, z1 - z0, 9341828, cx, 0.02, cz));
  for (const x of [x0 + 0.06, x1 - 0.06]) for (const z of [z0 + 0.06, z1 - 0.06]) ka(S(0.12, 2.5, 0.12, m0, x, 1.25, z));
  ka(gb(x1 - x0, 2.4, GB)).position.set(cx, 1.2, z0 + 0.04);
  for (const x of [x0 + 0.04, x1 - 0.04]) ka(gb(z1 - z0, 2.4, lt(GB, 0, 0.1)), Math.PI / 2).position.set(x, 1.2, cz);
  ka(cs(x1 - x0 + 0.3, z1 - z0 + 0.3, Wu, 0, 0, 0, 18), 0, -Math.PI / 2 + 0.08).position.set(cx, 2.55, cz);
  for (let i = 0; i < 6; i++) ka(S(0.62, 0.16, 0.04, i % 2 ? 2829099 : 14725690, x0 + 0.33 + i * 0.63, 2.36, z1 - 0.02));
  for (const [x, z, h] of [[x0 + 0.6, z0 + 0.5, 0.5], [x0 + 0.6, z0 + 0.5, 1], [x0 + 1.2, z0 + 0.5, 0.5], [x1 - 0.7, z0 + 0.55, 0.5]])
    ka(S(0.5, 0.48, 0.5, 9067093, x, h - 0.24, z), (x + z) % 0.5);
  ka(it(0.7, 0.9, 0.45, 11023658, 0.03, x1 - 0.6, 0.45, z1 - 0.9));
  const [b, kb] = part();
  for (const z of [-3.6, -2.4]) {
    kb(F(0.46, 0.46, 2.1, 12105912, 14, -25.6, 0.62, z), 0, 0, Math.PI / 2);
    for (const x of [-26.3, -24.9]) kb(S(0.16, 0.36, 0.7, m0, x, 0.18, z));
    kb(F(0.47, 0.47, 0.06, 14725690, 14, -24.7, 0.62, z), 0, 0, Math.PI / 2);
  }
  kb(F(0.05, 0.05, 1.6, 2829099, 6, -25.6, 1.12, -3), Math.PI / 2, 0, Math.PI / 2);
  const [c, kc] = part();
  kc(S(0.5, 1.15, 0.42, 11545120, -27, 0.575, -4.4));
  kc(S(0.36, 0.3, 0.03, 15790320, -27, 0.85, -4.18));
  kc(F(0.04, 0.04, 1.1, 2829099, 6, -27.45, 0.6, -4.1), 0, 0.3, 0.9);
  kc(S(0.1, 3.2, 0.1, m0, -26.9, 1.6, -8.4));
  kc(S(1.1, 0.08, 0.08, m0, -27.4, 3.15, -8.4));
  kc(F(0.15, 0.15, 0.3, 14725690, 10, -26.9, 2.2, -8.28), 0, Math.PI / 2);
  const g = new H();
  g.add(xt(It(a)), xt(It(b)), xt(It(c)));
  return g;
}
function g41init() {
  if (!Z || g41 || !Vt.garageBody40) return;
  rI.garage41 = "Le garage des ambulances est réparé";
  rI.heli41 = "L’hélistation est équipée";
  const ctx = { keep: new Set(), walls: [], garageLid: null };
  WB(Et, ctx, G41_BOX);
  const e = G41_BOX, cx = (e.x0 + e.x1) / 2, cz = (e.z0 + e.z1) / 2;
  const ruin = g40ruin(e, cx, cz), g = new H();
  Et.add(ruin, g);
  g.add(ctx.garageBody40, g40extra(e, cx, cz, !0));
  ruin.visible = g.visible = !1;
  ctx.garageLid.visible = !1;
  so.garage41 = ruin;
  g41 = { g, ruin, lid: ctx.garageLid, fold: new Vb(ctx.garageLid, cx, cz), walls: ctx.walls, on: !1, ready: !1, moved: !1 };
  const hg = h41build();
  hg.visible = !1;
  Et.add(hg);
  h41 = { g: hg, solids: [{ x: -23.4, z: -9.2, r: 1.5 }, { x: -25.6, z: -3, r: 1.2 }, { x: -27, z: -4.4, r: 0.4 }] };
  so.heli41 = null;
  w.won && w.seen.includes("ch2-fin") && !dt("garage41") &&
    Hm("g41-how", L29("🏡 Le retour à la vallée part désormais du garage des ambulances : Refuge au niveau 5, puis répare-le", "🏡 The road to the valley now starts at the ambulance garage: Shelter level 5, then repair it"));
}
function g41move() {
  if (!g41 || g41.moved) return;
  g41.moved = !0;
  Object.assign(R.garage, { x: G41_AT.x, z: G41_AT.z, ry: 0 });
  Object.assign(R.garagePad, G41_PAD);
  Object.assign(R.tripSpawn, G41_SPAWN);
  R.garageDrive.splice(0, R.garageDrive.length, ...G41_DRIVE.map(([x, z]) => ({ x, z })));
  const s = tn.solids();
  vl.forEach((o, i) => s[i] && ((o.x = s[i].x), (o.z = s[i].z)));
  tn.driving > 0 || tn.park();
  mn && (mn.ring.position.set(G41_PAD.x, 0.05, G41_PAD.z), mn.fill.position.set(G41_PAD.x, 0.045, G41_PAD.z), (mn.armed = !1), (mn.t = 0));
}
function g41done(t) {
  g41tick();
  const lid = g41.lid;
  t ? ((g41.fold.k = 1), (lid.scale.y = 1), (lid.visible = !0)) : ((g41.fold.k = 0.02), (lid.scale.y = 0.02), (lid.visible = !1));
  g41.ready = !0;
  g41move();
  w.seen.includes("garage41") || w.seen.push("garage41");
  t || Lt(L29("🏡 Ton pick-up est garé à l’hôpital : la route de la vallée part d’ici, de jour", "🏡 Your pickup is parked at the hospital: the road to the valley starts here, by day"));
}
function h41done(t) {
  h41 && h41.solids && (Vt.solids.push(...h41.solids), (h41.solids = null));
  w.seen.includes("heli41") || w.seen.push("heli41");
  t || Lt(L29("🚁 Caisses du Faucon 50 % plus grosses. Expéditions spéciales : bientôt", "🚁 Falcon crates are 50% bigger. Special expeditions: coming soon"));
}
function g41hint(id) {
  id === "garage41" && Hm("garage41", L29("🚑 Nouveau chantier : le garage des ambulances. Ton pick-up repartira de là vers la vallée", "🚑 New build: the ambulance garage. Your pickup will leave from there for the valley"));
  id === "heli41" && Hm("heli41", L29("🚁 Nouveau chantier : équiper l’hélistation. Caisses plus grosses, expéditions spéciales bientôt", "🚁 New build: equip the helipad. Bigger crates, special expeditions coming soon"));
}
'''

PATCHES = [
    # Les deux chantiers, après le garage de la voie express.
    ('      after: 48,\n      optional: !0,\n    },\n  ];\nZ8.filter(',
     '      after: 48,\n      optional: !0,\n    },\n'
     '    {\n      id: "garage41",\n      name: "Réparer le garage des ambulances",\n      icon: "🚑",\n'
     '      x: -23.6,\n      z: 6.6,\n      site: { x: -22.75, z: 9.7 },\n'
     '      cost: { coins: 18e3, brick: 40, metal: 25, scrap: 30 },\n      after: 0,\n      optional: !0,\n    },\n'
     '    {\n      id: "heli41",\n      name: "Équiper l’hélistation",\n      icon: "🚁",\n'
     '      x: -25,\n      z: -6.4,\n      site: { x: -23.4, z: -9.2 },\n'
     '      cost: { coins: 22e3, fuel: 30, metal: 30, brick: 30 },\n      after: 0,\n      optional: !0,\n    },\n'
     '  ];\nZ8.filter('),
    ('    case "garage40":\n      g40 && vd(n, g40.g, t, () => g40done(t));\n      break;\n',
     '    case "garage40":\n      g40 && vd(n, g40.g, t, () => g40done(t));\n      break;\n'
     '    case "garage41":\n      g41 && vd(n, g41.g, t, () => g41done(t));\n      break;\n'
     '    case "heli41":\n      h41 && vd(n, h41.g, t, () => h41done(t));\n      break;\n'),
    ('      !dt(m.def.id) && w.obj >= m.def.after && (!Ef.includes(m.def.id) || Y6());',
     '      !dt(m.def.id) && w.obj >= m.def.after && (!Ef.includes(m.def.id) || Y6()) && g41show(m.def.id);'),
    ('(g40hint(m.def.id), (m.shown = !0),', '(g40hint(m.def.id), g41hint(m.def.id), (m.shown = !0),'),
    ('    Jx &&\n      Fm &&\n      Jx.update(n, Y.position.x, Y.position.z, ar > 0 || (Z && tn.driving > 0)),',
     '    Jx &&\n      Fm &&\n      Jx.update(n, Y.position.x, Y.position.z, ar > 0 || (Z && tn.driving > 0)),\n'
     '    g41 && g41.ready && g41.fold.update(n, Y.position.x, Y.position.z, ar > 0 || tn.driving > 0),'),
    ('g40init();\nfor (const n of w.built) V6(n, !0);', 'g40init();\ng41init();\nfor (const n of w.built) V6(n, !0);'),
    ('function W6(n) {', MODULE + 'function W6(n) {'),
    # L'abri de WB() peut être bâti ailleurs que sur ft.garage (gelé).
    ('function WB(n, t) {\n  var T;\n  const e = ft.garage,', 'function WB(n, t, box41) {\n  var T;\n  const e = box41 || ft.garage,'),
    # Le garage des ambulances n'a pas de panneau (il serait sur le rond de la serre).
    ('function g40extra(e, cx, cz) {', 'function g40extra(e, cx, cz, nosign) {'),
    ('  const px = e.x0 - 1.75, pz = e.z0 - 0.3, wk = 2829099;',
     '  if (nosign) return xt(It(r));\n  const px = e.x0 - 1.75, pz = e.z0 - 0.3, wk = 2829099;'),
    # Caisses du Faucon plus grosses une fois l'hélistation équipée.
    ('    t = 1 + q8(de("helipad"));', '    t = (1 + q8(de("helipad"))) * (dt("heli41") ? 1.5 : 1);'),
    # Retour à la vallée : seulement depuis le garage des ambulances.
    ('      ? w.won && V0 === 0 && w.seen.includes("ch2-fin")\n',
     '      ? w.won && V0 === 0 && w.seen.includes("ch2-fin") && dt("garage41") && !!g41 && g41.moved\n'),
    ('      : s.includes("pickup3") && i.includes("ch2-fin");',
     '      : s.includes("pickup3") && s.includes("garage41") && i.includes("ch2-fin");'),
    ('    <p class="muted">Campagne terminée. Continue à bâtir librement et passe d’un camp à l’autre depuis les garages.</p>`,',
     '    <p class="muted">${dt("garage41") ? "Campagne terminée. Continue à bâtir librement et passe d’un camp à l’autre depuis les garages." : '
     'L29("Campagne terminée. Pour rentrer à la vallée : agrandis le Refuge au niveau 5 (zone verte, avec l’hôpital), puis répare le garage des ambulances.", '
     '"Campaign complete. To go back to the valley: grow the Shelter to level 5 (green zone, with the hospital), then repair the ambulance garage.")}</p>`,'),
    ('    [\n      {\n        label: "🏡 Retour à la vallée",\n        act: () => (w.cycle && w.phase === "night" ? k7() : v4()),\n      },\n      { label: "Rester" },\n    ],',
     '    dt("garage41") ? [\n      {\n        label: "🏡 Retour à la vallée",\n        act: () => (w.cycle && w.phase === "night" ? k7() : v4()),\n      },\n      { label: "Rester" },\n    ] : [{ label: L29("Continuer", "Continue") }],'),
    ('"Ta partie de la vallée reste sauvegardée, gains hors ligne compris. En ville, ton pick-up devra être réparé au garage du Refuge avant de pouvoir revenir."',
     'L29("Ta partie de la vallée reste sauvegardée, gains hors ligne compris. En ville, pour revenir, il faudra réparer le pick-up, agrandir le Refuge au niveau 5 et réparer le garage des ambulances.", '
     '"Your valley camp stays saved, offline earnings included. In the city, to come back you will need to repair the pickup, grow the Shelter to level 5 and repair the ambulance garage.")'),
    ('          "🚙 Te voilà au Refuge : ton pick-up est au garage, sur la voie express",',
     '          dt("garage41") ? L29("🚙 Te voilà au Refuge : ton pick-up est au garage des ambulances", "🚙 Back at the Shelter: your pickup is in the ambulance garage") : "🚙 Te voilà au Refuge : ton pick-up est au garage, sur la voie express",'),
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
        if '/*p220*/' not in s:
            sys.exit(f'{path}: patch220 absent')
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
