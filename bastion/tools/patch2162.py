#!/usr/bin/env python3
"""Correctif 2.16.2 : vendre les médicaments en trop (ville).

Les médicaments n'ont pas de bac à l'étal (prix 0) et chaque zombie blindé en lâche un : ils
s'accumulent. Au dépôt, un bouton vend le surplus par 5, au-delà de ce que demandent encore les
chantiers du récit, les agrandissements (tente de quarantaine) et les recrues du poste de
commandement. Prix : 1,2 % d'un coffre par médicament (au moins 20 pièces).
Couper, casser, démolir : le premier coup attend que le joueur soit resté 0,5 s près de la
ressource (passer à côté ne déclenche plus rien) ; les coups suivants gardent leur cadence.
Marqueur /*p2162*/. Doit passer après patch2161.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p2162*/'

MODULE = MARK + r'''
function medsNeed31() {
  let n = 0;
  for (const l of fu) if (!dt(l.id)) n += Math.max(0, (l.cost?.meds | 0) - (w.paid?.[l.id]?.meds | 0));
  for (const e of Ei) if (!dt(e.id)) n += e.cost?.meds | 0;
  for (let i = w.hunters.length; i < E2.length; i++) n += E2[i]?.meds | 0;
  return n;
}
const medsPrice31 = () => Math.max(20, Math.round(dr() * 0.012));
const medsSpare31 = () => (Z ? Math.max(0, (se.counts.get("meds") | 0) - medsNeed31()) : 0);
function meds31ui() {
  const box = tt.sheetBody.querySelector("[data-meds31]");
  if (!box) return;
  const have = se.counts.get("meds") | 0;
  box.hidden = !Z || have === 0;
  if (box.hidden) return;
  const need = medsNeed31(), s = Math.min(5, Math.max(0, have - need));
  const note = "💊 " + have + L29(" au dépôt · ", " in the depot · ") + (need ? need + L29(" encore demandés par les chantiers et les recrues", " still needed for projects and recruits") : L29("plus aucun chantier n’en demande", "no project needs them any more"));
  const btn = s > 0 ? `💊 ${L29("Vendre", "Sell")} × ${s} <span class="coin"></span>${Ra(s * medsPrice31())}` : L29("Rien en trop pour l’instant", "Nothing spare yet");
  const p = box.querySelector("p"), b = box.querySelector("[data-meds-sell]");
  if (p.last31 !== note) p.textContent = p.last31 = note;
  if (b.last31 !== btn) b.innerHTML = b.last31 = btn;
  b.disabled = s <= 0;
}
function meds31sell() {
  const s = Math.min(5, medsSpare31());
  let k = 0;
  while (k < s && se.take((i) => i === "meds")) k++;
  if (!k) return;
  const c = k * medsPrice31();
  gr(c, wu(), Math.min(12, 4 + k));
  Lt("💊 " + k + L29(" médicaments vendus : +", " medicine sold: +") + Ra(c) + L29(" pièces", " coins"));
  jt(); Af();
}
'''

PATCHES = [
    ("  strike() {\n    return this.swing > 0 ? !1 : ((this.swing = 1), !0);\n  }",
     "  strike() {\n    const t31 = performance.now();\n"
     "    if (t31 - (this.hit31 || 0) > 1500 && t31 - (this.ask31 || 0) > 250) this.near31 = t31;\n"
     "    this.ask31 = t31;\n    if (t31 - (this.near31 || 0) < 500) return !1;\n"
     "    return this.swing > 0 ? !1 : ((this.swing = 1), (this.hit31 = t31), !0);\n  }"),
    ("function P0() {", MODULE + "\nfunction P0() {"),
    ('<div class="res-actions"><button class="btn" data-take-need>🔨 Pour les chantiers</button><button class="btn wood" data-store>⬇️ Vider mon sac</button></div>`)));',
     '<div class="res-actions"><button class="btn" data-take-need>🔨 Pour les chantiers</button><button class="btn wood" data-store>⬇️ Vider mon sac</button></div>'
     '<div class="meds31" data-meds31 data-native26 hidden><p class="note"></p><div class="res-actions"><button class="btn" data-meds-sell></button></div></div>`)));'),
    ("  h && (h.disabled = Y.stack.count === 0 || se.total >= se.cap);\n}",
     "  h && (h.disabled = Y.stack.count === 0 || se.total >= se.cap);\n  meds31ui();\n}"),
    ('  const t = n.target.closest("[data-take],[data-take-need],[data-store]");\n  if (t) {',
     '  if (n.target.closest("[data-meds-sell]")) {\n    meds31sell();\n    return;\n  }\n  const t = n.target.closest("[data-take],[data-take-need],[data-store]");\n  if (t) {'),
]

CSS_ADD = '\n' + MARK + r'''
.meds31{margin-top:10px;padding-top:8px;border-top:1px dashed #ffffff30}
.meds31 .res-actions .btn{flex:1}
'''


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p2161*/' not in s:
            sys.exit(f'{path}: patch2161 absent')
        for old, new in PATCHES:
            n = s.count(old)
            if n != 1:
                sys.exit(f'{path.name} ({path.parent.name}): ancre trouvée {n} fois : {old[:70]!r}')
            s = s.replace(old, new, 1)
        path.write_text(s, encoding='utf-8')
        print('patché', path)
    for path in CSS:
        c = path.read_text(encoding='utf-8')
        if MARK not in c:
            path.write_text(c.rstrip('\n') + CSS_ADD, encoding='utf-8')
            print('css', path)


if __name__ == '__main__':
    main()
