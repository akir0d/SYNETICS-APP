#!/usr/bin/env python3
"""2.22.1 : ne plus couper ce qu'on croise en marchant.

Le propriétaire parlait du délai AVANT le premier coup, pas de la cadence : en se déplaçant, le
joueur coupait tout sur son passage (le délai de 2.16.2 sautait pendant 1,5 s après chaque coup, et
comptait même en marchant).

- `st42` : temps passé immobile (moins de 1,2 cm par image), mis à jour au début de `yj()`.
- `strike()` : aucun coup tant que le joueur n'est pas arrêté depuis 0,5 s ; ensuite la cadence
  est celle d'avant. Même règle pour ce qui se ramasse sans outil en ville (siphon, à la main).
- La cadence et les améliorations reviennent à leur état d'avant 2.22 (hache affûtée et masse
  lestée accélèrent de nouveau les coups) : on défait ici ce que `patch222.py` avait changé.

Remplacements exacts dans les deux éditions, chaque ancre vérifiée. Marqueur /*p2221*/.
Doit passer après patch222.py.
"""
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
MARK = '/*p2221*/'

PATCHES = [
    # Temps passé immobile, à chaque image.
    ('    (ch = Ur.lengthSq() > 0 ? 0 : ch + n));\n',
     '    (ch = Ur.lengthSq() > 0 ? 0 : ch + n));\n  ' + MARK + ' st42u(n);\n'),
    ('function W6(n) {',
     'let st42 = 0, sx42 = NaN, sz42 = NaN;\n'
     'function st42u(n) {\n'
     '  const p = Y.position, d = Math.hypot(p.x - sx42, p.z - sz42);\n'
     '  ((sx42 = p.x), (sz42 = p.z), (st42 = d < 0.012 ? st42 + n : 0));\n'
     '}\n'
     'function W6(n) {'),
    # Premier coup : 0,5 s après s'être arrêté, jamais en marchant.
    ('  strike() {\n    const t31 = performance.now();\n'
     '    if (t31 - (this.hit31 || 0) > 1500 && t31 - (this.ask31 || 0) > 250) this.near31 = t31;\n'
     '    this.ask31 = t31;\n    if (t31 - (this.near31 || 0) < 500) return !1;\n'
     '    return this.swing > 0 ? !1 : ((this.swing = 1), (this.hit31 = t31), !0);\n  }',
     '  strike() {\n    if (st42 < 0.5) return !1;\n'
     '    return this.swing > 0 ? !1 : ((this.swing = 1), (this.hit31 = performance.now()), !0);\n  }'),
    ('          : ((this.actClock = d), this.takeFrom(h)));',
     '          : st42 >= 0.5 && ((this.actClock = d), this.takeFrom(h)));'),
    # Cadence d'avant 2.22.
    ('    Y.faceTowards(r.x, r.z, n);\n    const b = 0.5;',
     '    Y.faceTowards(r.x, r.z, n);\n    const b = s === "axe" ? 0.5 - 0.06 * w.up.axe : 0.45;'),
    ('        this.actClock = 0.5;\n        const d = o,\n          u = a;\n'
     '        setTimeout(() => (this.hitLot(d, u, null), Math.random() < 0.12 * s.axe() && this.hitLot(d, u, null)), 140);',
     '        this.actClock = oT * (1 - 0.12 * s.axe());\n        const d = o,\n          u = a;\n'
     '        setTimeout(() => this.hitLot(d, u, null), 140);'),
    ('        this.actClock = 0.5;\n        const h = r,\n          d = c;\n'
     '        setTimeout(() => (this.hitCar(h, d, !0), Math.random() < 0.12 * s.axe() && this.hitCar(h, d, !0)), 140);',
     '        this.actClock = iT * (1 - 0.12 * s.axe());\n        const h = r,\n          d = c;\n'
     '        setTimeout(() => this.hitCar(h, d, !0), 140);'),
    ('      const d = xw[h.tool] ? Math.max(0.5, h.interval) : h.interval;',
     '      const d = h.interval * (xw[h.tool] ? 1 - 0.12 * s.axe() : 1);'),
    ('            ((this.actClock = d), setTimeout(() => (this.takeFrom(h), Math.random() < 0.12 * s.axe() && this.takeFrom(h)), 140))',
     '            ((this.actClock = d), setTimeout(() => this.takeFrom(h), 140))'),
    ('      effect: (n) => L29(`${3 + n} rondins par arbre`, `${3 + n} logs per tree`),',
     '      effect: (n) => `${3 + n} rondins par arbre, coups plus rapides`,'),
    ('        L29(`${12 * n} % de chances de frapper double sur les gravats, les épaves et les ruines`, `${12 * n}% chance of a double hit on rubble, wrecks and ruins`),',
     '        `Coups ${12 * n} % plus rapides sur les gravats, les épaves et les ruines`,'),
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
        if '/*p222*/' not in s:
            sys.exit(f'{path}: patch222 absent')
        for old, new in PATCHES:
            s = apply(s, old, new, f'{path.parent.name}/{path.name}')
        path.write_text(s, encoding='utf-8')
        print('patché', path)


if __name__ == '__main__':
    main()
