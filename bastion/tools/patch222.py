#!/usr/bin/env python3
"""2.22 : payer en restant dans le rond, et un coup toutes les 0,5 s.

Demande du propriétaire : « comme avant, paiement automatique quand on reste 1 s dans le rond :
les matériaux, puis 1 s de plus pour déposer l'argent ».

- `pay42()` (appelé par la boucle du joueur `yj`) : chantiers du récit (`Pa`), chantiers
  dynamiques (`xn` : réparations, agrandissements…) et ronds de niveau des bâtiments (`dm`).
  Arrêté 1 s dans le rond : les matériaux partent un par un (sac, puis réserve) et volent jusqu'au
  rond. Tous les matériaux livrés : 1 s de plus, puis les pièces partent par 20 paquets. S'il
  manque un matériau, l'argent ne part pas (message « Il manque »). Bouger remet le compteur à
  zéro ; après un niveau, il faut sortir du rond pour payer le suivant.
- Le bouton « Chantier » et sa page ne s'ouvrent plus pour les chantiers (l'étal garde le sien).
- Coups du joueur (bois, gravats, carrière, lots, épaves, récupération) : un toutes les 0,5 s.
  La hache affûtée garde ses rondins en plus ; la masse lestée (ville) donne une chance de frapper
  double au lieu de coups plus rapides.

Remplacements exacts dans les deux éditions, chaque ancre vérifiée. Marqueur /*p222*/.
Doit passer après patch221.py.
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
MARK = '/*p222*/'

MODULE = MARK + r'''
// 2.22 : paiement dans le rond (tools/patch222.py).
const P42 = { id: "", t: 0, gap: 0, end: -1, warn: !1, lock: "", x: 0, z: 0, n: 0 };
const LF42 = {};
function site42() {
  for (const b of Pa)
    if (b.shown && !dt(b.def.id) && He(b.def.x, b.def.z, 1.45))
      return {
        id: "p:" + b.def.id, x: b.def.x, z: b.def.z, cost: b.def.cost,
        rem: () => vu(b), paid: () => mT(b.def.id),
        inc: () => b.inflight++, land: () => u3(b), show: () => i2(b),
      };
  for (const b of xn.values()) {
    b.armed || He(b.x, b.z, 1.6) || (b.armed = !0);
    if (b.armed && He(b.x, b.z, 1.45))
      return {
        id: "d:" + b.key, x: b.x, z: b.z, cost: b.cost,
        rem: () => Tf(b), paid: () => w.fixPaid[b.key],
        inc: () => b.inflight++, land: () => Bw(b), show: () => PT(b),
      };
  }
  for (const o of dm) {
    if (!o.ring.visible || !p4(o) || de(o.id) >= Ds || !He(o.x, o.z, 1)) continue;
    const l = bl(o.id);
    if (l.max) continue;
    const key = l.key, lvl = l.lv;
    return {
      id: "l:" + o.id, x: o.x, z: o.z, cost: l.cost, locked: l.locked,
      rem: () => pl(key, l.cost),
      paid: () => { const f = w.fixPaid; return f[key] || (f[key] = { coins: 0 }); },
      inc: () => (LF42[key] = (LF42[key] || 0) + 1),
      land: () => {
        LF42[key] = Math.max(0, (LF42[key] || 0) - 1);
        Xo(4);
        LF42[key] === 0 && de(o.id) === lvl && bl(o.id).key === key && Si(pl(key, l.cost)) === 0 && c7(o.id);
      },
      show: () => ((oc = ""), (ya = "")),
    };
  }
  return null;
}
function fly42(s, mesh, from) {
  s.inc();
  const to = new L(s.x, 0.3, s.z);
  ai.launch(mesh, from, () => to, () => s.land(), 0.3, 1.1);
}
function pay42(n) {
  const p = Y.position, still = Math.hypot(p.x - P42.x, p.z - P42.z) < 0.012;
  ((P42.x = p.x), (P42.z = p.z));
  const s = xs || ar || Hc || V0 || Ev() ? null : site42();
  if (!s) {
    P42.n && jt();
    ((P42.id = ""), (P42.t = 0), (P42.lock = ""), (P42.n = 0));
    return;
  }
  if (s.id !== P42.id) ((P42.id = s.id), (P42.t = 0), (P42.end = -1), (P42.warn = !1), (P42.lock = ""));
  if (P42.lock === s.id) return;
  if (!still) {
    ((P42.t = 0), (P42.end = -1));
    return;
  }
  P42.t < 0.3 && P42.t + n >= 0.3 && !w.seen.includes("pay42") &&
    (w.seen.push("pay42"), Lt(L29("🔨 Reste dans le rond : les matériaux partent, puis l’argent 1 s après", "🔨 Stay in the ring: materials go in, then coins 1 s later")));
  ((P42.t += n), (P42.gap -= n));
  if (P42.t < 1 || P42.gap > 0) return;
  if (s.locked) {
    P42.warn || ((P42.warn = !0), Lt(s.locked));
    return;
  }
  const rem = s.rem(), chest = new L(p.x, 1.2, p.z);
  if (ko()) {
    const paid = s.paid();
    for (const [k, v] of Object.entries(rem)) v > 0 && (paid[k] = (paid[k] || 0) + v);
    const m = bh();
    m.rotation.x = Math.PI / 2;
    (fly42(s, m, chest), s.show(), (P42.lock = s.id), jt());
    return;
  }
  const items = Object.keys(Kt).filter((k) => (rem[k] || 0) > 0);
  const k = items.find((t) => rv(t) > 0);
  if (k) {
    const it = Y.stack.take((t) => t === k);
    if (!it && !se.take((t) => t === k)) return;
    const paid = s.paid();
    paid[k] = (paid[k] || 0) + 1;
    (fly42(s, no(k), it && it.pos ? it.pos.clone() : chest), s.show());
    const tot = Object.keys(Kt).reduce((a, t) => a + (s.cost[t] || 0), 0);
    ((P42.gap = Math.min(0.06, Math.max(0.025, 1.5 / Math.max(1, tot)))), (P42.end = -1), P42.n++);
    P42.n % 12 || jt();
    return;
  }
  if (items.length) {
    if (!P42.warn) {
      P42.warn = !0;
      const miss = { coins: 0 };
      for (const t of items) miss[t] = rem[t];
      (Lt(L29("Il manque : ", "Missing: ") + Y2(miss)), _a());
      P42.n && jt();
    }
    return;
  }
  if (!(rem.coins > 0)) return;
  P42.end < 0 && (P42.end = P42.t);
  const mats = Object.keys(Kt).some((t) => (s.cost[t] || 0) > 0);
  if (P42.t < P42.end + (mats ? 1 : 0)) return;
  if (w.coins <= 0) {
    P42.warn || ((P42.warn = !0), Lt(L29("Il manque " + Ra(rem.coins) + " pièces", Ra(rem.coins) + " coins short")), _a());
    return;
  }
  const c = Math.min(w.coins, rem.coins, Math.max(1, Math.ceil(s.cost.coins / 20)));
  ((w.coins -= c), (s.paid().coins += c));
  const m = bh();
  m.rotation.x = Math.PI / 2;
  (fly42(s, m, chest), s.show(), (P42.gap = 0.03), P42.n++);
  if (c >= rem.coins) ((P42.lock = s.id), jt(), Gn(12));
  else if (w.coins <= 0) (Lt(L29("Il manque " + Ra(rem.coins - c) + " pièces", Ra(rem.coins - c) + " coins short")), (P42.warn = !0), jt());
  else P42.n % 12 || jt();
}
'''

PATCHES = [
    # Paiement dans le rond, à chaque image de la boucle du joueur.
    ('  // Finish any fully paid projects from an older save. No payment on proximity.\n  (Dj(n,e),Xj(n,e),IT());',
     '  // 2.22 : les chantiers et les niveaux se paient en restant dans le rond (pay42).\n  (Dj(n,e),Xj(n,e),IT(),pay42(n));'),
    # Plus de bouton « Chantier » : on paie dans le rond.
    ('   for(const b of Pa)if(b.shown&&!dt(b.def.id))visit(b,b.def);\n   for(const b of xn.values())visit(b,b);\n',
     '   /*p222 : les chantiers se paient dans le rond (pay42)*/\n'),
    ('function W6(n) {', MODULE + 'function W6(n) {'),
    # Un coup toutes les 0,5 s.
    ('    const b = s === "axe" ? 0.5 - 0.06 * w.up.axe : 0.45;', '    const b = 0.5;'),
    ('        this.actClock = oT * (1 - 0.12 * s.axe());\n        const d = o,\n          u = a;\n        setTimeout(() => this.hitLot(d, u, null), 140);',
     '        this.actClock = 0.5;\n        const d = o,\n          u = a;\n'
     '        setTimeout(() => (this.hitLot(d, u, null), Math.random() < 0.12 * s.axe() && this.hitLot(d, u, null)), 140);'),
    ('        this.actClock = iT * (1 - 0.12 * s.axe());\n        const h = r,\n          d = c;\n        setTimeout(() => this.hitCar(h, d, !0), 140);',
     '        this.actClock = 0.5;\n        const h = r,\n          d = c;\n'
     '        setTimeout(() => (this.hitCar(h, d, !0), Math.random() < 0.12 * s.axe() && this.hitCar(h, d, !0)), 140);'),
    ('      const d = h.interval * (xw[h.tool] ? 1 - 0.12 * s.axe() : 1);',
     '      const d = xw[h.tool] ? Math.max(0.5, h.interval) : h.interval;'),
    ('            ((this.actClock = d), setTimeout(() => this.takeFrom(h), 140))',
     '            ((this.actClock = d), setTimeout(() => (this.takeFrom(h), Math.random() < 0.12 * s.axe() && this.takeFrom(h)), 140))'),
    # Aide : plus de bouton jaune pour les chantiers.
    ("L29('Entre dans le cercle d’un chantier, touche le bouton jaune. Je complète avec le dépôt.','Step into a building circle, tap the yellow button. I top up from the depot.')",
     "L29('Arrête-toi dans le cercle d’un chantier : les matériaux partent seuls, puis l’argent. Je complète avec le dépôt.','Stop in a building circle: materials go in by themselves, then coins. I top up from the depot.')"),
    # Les améliorations ne promettent plus des coups plus rapides.
    ('      effect: (n) => `${3 + n} rondins par arbre, coups plus rapides`,',
     '      effect: (n) => L29(`${3 + n} rondins par arbre`, `${3 + n} logs per tree`),'),
    ('        `Coups ${12 * n} % plus rapides sur les gravats, les épaves et les ruines`,',
     '        L29(`${12 * n} % de chances de frapper double sur les gravats, les épaves et les ruines`, `${12 * n}% chance of a double hit on rubble, wrecks and ruins`),'),
]


def apply(s, old, new, name):
    n = s.count(old)
    if n != 1:
        sys.exit(f'{name}: ancre trouvée {n} fois (attendu 1) : {old[:70]!r}')
    return s.replace(old, new)


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p221*/' not in s:
            sys.exit(f'{path}: patch221 absent')
        for old, new in PATCHES:
            s = apply(s, old, new, f'{path.parent.name}/{path.name}')
        path.write_text(s, encoding='utf-8')
        print('patché', path)


if __name__ == '__main__':
    main()
