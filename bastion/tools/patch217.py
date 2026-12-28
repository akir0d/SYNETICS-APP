#!/usr/bin/env python3
"""Lot UI-1 (2.17) : désencombrer l'écran de jeu et les menus (docs/interface.md, partie 4).

- Jauge du générateur (ville) : cachée de jour quand elle est vide.
- Étiquettes du monde, de jour : les bacs vides de l'étal disparaissent ; bacs, bulles de
  clients, murs et bâtiments à fouiller ne s'affichent que près du joueur ; les bulles de chantier
  se replient au-delà de 5 m (le nom reste, le coût part), sauf celle de l'objectif ; le dépôt
  n'affiche que son nom ; les noms des survivants à moins de 3,6 m. Une fiche dépliée efface les
  étiquettes.
- Messages : sous l'objectif, quelle que soit sa hauteur.
- Objectif : la ligne « Ensuite » ne reste que 6 s après un changement d'objectif.
- Dépôt : boutons en haut, niveau du bâtiment en bas ; la fiche arrive repliée, ses deux boutons
  utilisables tels quels (on la touche ailleurs pour la déplier).
- Caravane : un rond avec une jauge ; le toucher livre si tout est prêt, sinon ouvre sa carte.
- Pause : objectifs et « Reprendre » d'abord. Radio : les bonus seulement.
- Boutique : le gratuit d'abord ; les offres impossibles à acheter disparaissent (une ligne le
  dit), offre du moment et cases payantes de l'échelle comprises ; les chances de la roue s'ouvrent par « ? ».
- Bilan de la nuit : des phrases au lieu de « 71 / 29 » et de « Record • … / … ».
Remplacements exacts dans les deux éditions, chaque ancre vérifiée unique. Marqueur /*p217*/.
Doit passer après patch2162.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p217*/'

MODULE = MARK + r'''
// Étiquettes du monde : de jour, on ne garde entier que ce qui est près du joueur ou de l'objectif.
let obj31 = null, obj31t = 0;
function objAt31() {
  const n = performance.now();
  if (n - obj31t > 400) {
    obj31t = n;
    try { const g = sm(), a = g ? g.at : zf()?.target?.(); obj31 = a && Number.isFinite(a.x) ? a : null; } catch (e) { obj31 = null; }
  }
  return obj31;
}
function far31(el, x, z) {
  const c = el.classList;
  if (xs || (w.cycle && w.phase === "night")) { c.remove("far31"); return false; }
  const d = Math.hypot(x - Y.position.x, z - Y.position.z);
  if (c.contains("bin-label")) return c.contains("empty") || d > 6;
  if (c.contains("bubble")) return d > 6;
  if (c.contains("wall-label")) return d > 6;
  if (c.contains("event-label") && c.contains("cache")) return d > 5;
  if (c.contains("pad-label")) {
    const o = objAt31(), aim = !!o && Math.hypot(x - o.x, z - o.z) < 3;
    c.toggle("far31", !aim && (c.contains("far31") ? d > 4 : d > 5));
  }
  return false;
}
// En ville, les étiquettes de chantier passent par le placement de vq() (ld) : même règle, et la
// taille mémorisée (Lr) est oubliée quand l'étiquette change de forme.
function far31c(el, aim, d) {
  if (!el.classList.contains("pad-label") || el.classList.contains("up-label")) return;
  const c = el.classList, f = !xs && !(w.cycle && w.phase === "night") && !aim && (c.contains("far31") ? d > 4 : d > 5);
  if (f !== c.contains("far31")) { c.toggle("far31", f); Lr.delete(el); }
}
// « Ensuite : … » sous l'objectif, 6 s après chaque changement d'objectif.
const nx31 = { o: -1, t: 0 };
function next31() {
  const n = performance.now();
  if (nx31.o !== w.obj) { nx31.o = w.obj; nx31.t = n; }
  return Math.max(0, 6000 - (n - nx31.t));
}
// Le dépôt ne s'ouvre plus en grand de lui-même : il arrive replié, ses deux boutons visibles.
function kf31(v) {
  const was = Zo;
  kf(v);
  if (v === "reserve" && was !== "reserve") tt.sheet.classList.add("min");
}
// Les messages se placent sous l'objectif, jamais dessus.
function toast31() {
  const o = tt.objective, r = o.getBoundingClientRect();
  tt.toast.style.top = !document.body.classList.contains("banner-on") && r.height > 0 && !o.classList.contains("off") ? Math.round(r.bottom + 8) + "px" : "";
}
// Chances de la roue, sur demande.
function odds31() {
  const tot = WHEEL29.reduce((a, x) => a + x[2], 0);
  fr(`<h2>${L29("Chances de la roue", "Wheel odds")}</h2><table class="odds31t" data-native26>${WHEEL29.map((x) => `<tr><td>${x[0]} ${wheelLabel29(x)}</td><td>${Math.round((x[2] * 100) / tot)} %</td></tr>`).join("")}</table>`);
}
'''

CAR_OLD = '''function car31hud(force) {
  let el = document.getElementById("car29");
  const c = car31(), show = !!c && !c.done && w.phase === "day" && !xs && !off210();
  if (!el) {
    if (!show) return;
    el = document.createElement("button"); el.id = "car29"; el.setAttribute("data-native26", ""); document.body.append(el);
    el.addEventListener("click", (e) => { e.stopPropagation(); car31give(); });
  }
  el.classList.toggle("on", show);
  if (!show) return;
  const ok = car31ready();
  const txt = Object.entries(c.items).map(([k, n]) => `${Kt[k].icon} ${Math.min(n, rv(k))}/${n}`).join(" · ");
  const html = `<b>🐫 ${L29("Caravane", "Caravan")}</b><span>${txt}</span><em>${ok ? L29("Livrer", "Deliver") + " · " : ""}+${Ra(c.pay)}</em>`;
  if (force || el.last31 !== html) { el.innerHTML = el.last31 = html; el.classList.toggle("ready", ok); }
}'''

CAR_NEW = '''function car31hud(force) {
  let el = document.getElementById("car29");
  const c = car31(), show = !!c && !c.done && w.phase === "day" && !xs && !off210();
  if (!el) {
    if (!show) return;
    el = document.createElement("button"); el.id = "car29"; el.setAttribute("data-native26", "");
    el.setAttribute("aria-label", L29("Caravane", "Caravan")); document.body.append(el);
    if (Z) uq.push(el);
    el.addEventListener("click", (e) => { e.stopPropagation(); car31ready() ? car31give() : edition?.open("car31"); });
  }
  el.classList.toggle("on", show);
  if (!show) return;
  const ok = car31ready(), it = Object.entries(c.items);
  const need = it.reduce((a, [, n]) => a + n, 0), got = it.reduce((a, [k, n]) => a + Math.min(n, rv(k)), 0);
  const html = `<span class="ring31" style="--p:${Math.round((100 * got) / Math.max(1, need))}"><b>🐫</b></span><em>${ok ? L29("Livrer", "Deliver") : "+" + Ra(c.pay)}</em>`;
  if (force || el.last31 !== html) { el.innerHTML = el.last31 = html; el.classList.toggle("ready", ok); }
}'''

OFFERS_OLD = '''function offers29() {
  if (off29()) return "";
  let h = "<h3>Offres</h3>";
  for (const p of P29.slice(1)) if (!p.hide && !(p.once && am(p.id)) && !(p.id === "pass_elite" && elite29())) h += card29(p);
  return h + `<p class="note">${window.play29.note()}</p>`;
}'''

OFFERS_NEW = '''function offers29() {
  if (off29()) return "";
  const ok = P29.slice(1).filter((p) => !p.hide && !(p.once && am(p.id)) && !(p.id === "pass_elite" && elite29()) && window.play29.canBuy(p.id));
  if (!ok.length) return `<h3>Offres</h3><p class="note" data-native26>${L29("Les achats ne sont pas disponibles sur cet appareil.", "Purchases are not available on this device.")}</p>`;
  return "<h3>Offres</h3>" + ok.map(card29).join("") + `<p class="note">${window.play29.note()}</p>`;
}'''

RES_OLD = '''zo(`<div data-res-bld></div><h2>📦 Réserve <span class="lv" data-res-total></span></h2>
      <p class="note" data-res-bag></p>
      <p class="note" data-res-empty>Vide pour l'instant : tes survivants y déposent ce qu'ils récoltent.</p>
      <div class="res-grid"></div>
      <div class="res-actions"><button class="btn" data-take-need>🔨 Pour les chantiers</button><button class="btn wood" data-store>⬇️ Vider mon sac</button></div><div class="meds31" data-meds31 data-native26 hidden><p class="note"></p><div class="res-actions"><button class="btn" data-meds-sell></button></div></div>`)'''

RES_NEW = '''zo(`<div class="res-actions res-top31"><button class="btn wood" data-store>⬇️ Vider mon sac</button><button class="btn" data-take-need>🔨 Pour les chantiers</button></div>
      <p class="note" data-res-bag></p>
      <div class="res-grid"></div>
      <p class="note" data-res-empty>Vide pour l'instant : tes survivants y déposent ce qu'ils récoltent.</p>
      <p class="note res-cap31">📦 <span data-res-total></span></p>
      <div class="meds31" data-meds31 data-native26 hidden><p class="note"></p><div class="res-actions"><button class="btn" data-meds-sell></button></div></div><div data-res-bld></div>`)'''

PATCHES = [
    ("function P0() {", MODULE + "\nfunction P0() {"),
    # Étiquettes du monde.
    ('    }\n  }\n  (!Z && a < fT && (i = !0),\n    n.classList.toggle("off", i),',
     '    }\n  }\n  if (!i) i = far31(n, t, s);\n  (!Z && a < fT && (i = !0),\n    n.classList.toggle("off", i),'),
    ("if(!talk&&Math.hypot(t-Y.position.x,s-Y.position.z)>4.8)i=true;",
     "if(!talk&&Math.hypot(t-Y.position.x,s-Y.position.z)>3.6)i=true;"),
    ('    f = (g = _3[(p = Nc.length)]) != null ? g : (_3[p] = {});\n  ((f.el = t),',
     '    f = (g = _3[(p = Nc.length)]) != null ? g : (_3[p] = {});\n  far31c(t, l || r, h);\n  ((f.el = t),'),
    ('  const t = n ? `${Math.round(n.fill * 20)}|${n.nights < 1 ? 1 : 0}` : "off";\n  t !== h_ &&\n    ((h_ = t),\n    _0.classList.toggle("off", !n),',
     '  const t = n ? `${Math.round(n.fill * 20)}|${n.nights < 1 ? 1 : 0}|${w.phase}` : "off";\n  t !== h_ &&\n    ((h_ = t),\n    _0.classList.toggle("off", !n || (n.fill < 0.01 && w.phase !== "night")),'),
    ('    (dT = w.playTime),\n    (tt.toast.textContent = n),', '    (dT = w.playTime),\n    (tt.toast.textContent = n),\n    toast31(),'),
    # Ensuite : 6 s.
    ('    if (x) { const e = document.createElement("small"); e.className = "next29";',
     '    const left31 = next31();\n    if (x && left31 > 0) { const e = document.createElement("small"); setTimeout(() => e.remove(), left31); e.className = "next29";'),
    # Dépôt.
    ('    kf(v != null ? v : Ja));\n}\nlet $c = null;', '    kf31(v != null ? v : Ja));\n}\nlet $c = null;'),
    (RES_OLD, RES_NEW),
    ('    tt.sheet.classList.contains("min") &&\n      (n.stopPropagation(), tt.sheet.classList.remove("min"));',
     '    tt.sheet.classList.contains("min") && !n.target.closest(".res-top31 button") &&\n      (n.stopPropagation(), tt.sheet.classList.remove("min"));'),
    # Caravane.
    (CAR_OLD, CAR_NEW),
    ("if(kind==='work')html+=workPage();",
     "if(kind==='work')html+=workPage();if(kind==='car31')html+=carCard31()||'<p data-native26>'+L29('La caravane est servie.','The caravan has been served.')+'</p>';"),
    ("dawn:'Bilan de la nuit'}", "dawn:'Bilan de la nuit',car31:L29('Caravane du jour','Caravan of the day')}"),
    ("case 'car31':car31give();if(!dialog.hidden)open(page,true);return;",
     "case 'car31':car31give();if(page==='car31')resume();else if(!dialog.hidden)open(page,true);return;"),
    # Pause : objectifs et Reprendre d'abord.
    ("    if(!xs){n7();sync23();html+=link23()}\n    if(!xs&&marketOpen()&&!ko())html+=orderCard22();if(!xs&&!ko())html+=carCard31();\n", ""),
    ("    html+='<button class=\"sun-btn\" data-cmd=\"resume\">Reprendre</button>'+(training()?",
     "    html+='<button class=\"sun-btn\" data-cmd=\"resume\">Reprendre</button>';\n"
     "    if(!xs){n7();sync23();html+=link23()}\n"
     "    if(!xs&&marketOpen()&&!ko())html+=orderCard22();if(!xs&&!ko())html+=carCard31();\n"
     "    html+=(training()?"),
    # Radio : les bonus seulement.
    ("if(marketOpen()&&!ko())out+=orderCard22();if(!ko())out+=carCard31();", ""),
    # Boutique.
    ('((n = top29() + "<h3>Ravitaillement gratuit</h3>"),', '((n = "<h3>Ravitaillement gratuit</h3>"),'),
    ('(n += "<h3>Boosts · 5 minutes</h3>"));', '(n += top29() + "<h3>Boosts · 5 minutes</h3>"));'),
    ('  return off29() || am("starter") || (w.starterUntil29 && _s() > w.starterUntil29) ? "" :',
     '  return off29() || am("starter") || !window.play29.canBuy("starter") || (w.starterUntil29 && _s() > w.starterUntil29) ? "" :'),
    (OFFERS_OLD, OFFERS_NEW),
    # Offre du moment et échelle : rien de ce qu'on ne peut pas acheter.
    ("const dealNew29=()=>{const o=deal29();return !!o&&!o.seen};",
     "const dealNew29=()=>{const o=deal29();return !!o&&!o.seen&&window.play29.canBuy(o.id)};"),
    ("o.seen=1;return \"<h3>\"+L29(\"Offre du moment · encore \"", "o.seen=1;if(!window.play29.canBuy(o.id))return \"\";return \"<h3>\"+L29(\"Offre du moment · encore \""),
    ("  }else h+=card29(P29.find(p=>p.id===x.id));", "  }else{if(!window.play29.canBuy(x.id))return \"\";h+=card29(P29.find(p=>p.id===x.id))}"),
    ('what+(c.step<6?L29(" · ensuite, une case payante"', 'what+(c.step<6&&window.play29.canBuy(LADDER29[c.step+1]?.id)?L29(" · ensuite, une case payante"'),
    ('+`<br><small class="odds29">${L29("Chances : ","Odds: ")}${odds}</small>`,btn)', ',btn)'),
    ('return us("🎡",L29("Roue du ravitailleur","Supply wheel"),',
     'return us("🎡",L29("Roue du ravitailleur","Supply wheel")+` <button class="odds31" data-odds29 aria-label="${L29("Chances","Odds")}">?</button>`,'),
    ('  if (e.wheel29) return wheelSpin29(e.wheel29);',
     '  if (e.odds29 !== void 0) return odds31();\n  if (e.wheel29) return wheelSpin29(e.wheel29);'),
    # Bilan de la nuit.
    ("<span>Record • '+radio.record+' pts &nbsp; / &nbsp; Meilleure série ×'+r.peak+'</span>",
     "<span>'+L29('Record : '+radio.record+' pts, meilleure série ×'+r.peak,'Best: '+radio.record+' pts, longest streak ×'+r.peak)+'</span>"),
    ("mark(r.kills>=r.goal,'Zombies éliminés · '+r.kills+' / '+r.goal)+mark(r.found>=3,'Caisses de secours · '+r.found+' / 3')",
     "mark(r.kills>=r.goal,r.kills>=r.goal?L29(r.kills+' zombies éliminés (objectif '+r.goal+')',r.kills+' zombies killed (goal '+r.goal+')'):L29(r.kills+' zombies éliminés sur '+r.goal,r.kills+' of '+r.goal+' zombies killed'))"
     "+mark(r.found>=3,L29('Caisses de secours : '+r.found+' sur 3','Supply crates: '+r.found+' of 3'))"),
]

CSS_ADD = '\n' + MARK + r'''
/* Chantiers loin du joueur et hors objectif : l'icône et le nom, sans le coût. */
.pad-label.far31 .pl-cost{display:none}
.pad-label.far31{flex-direction:row;gap:5px;padding:2px 9px 3px;opacity:.9}
.pad-label.far31 .pl-icon{font-size:15px}
/* Le dépôt : son nom seul, le détail est dans sa fiche. */
.chest-label span,.chest-label em{display:none}
/* Jauge du générateur : cachée de jour quand elle est vide. */
.clock .pgauge.off{display:none}
/* Une fiche dépliée efface les étiquettes du monde. */
body.sheet-open:has(.sheet:not(.min)) .labels{opacity:0;transition:opacity .2s}
.labels{transition:opacity .2s}
/* Dépôt : les boutons d'abord. */
.res-top31{margin:0 0 6px}
.res-cap31{text-align:right;margin:4px 2px 8px;opacity:.8}
/* Caravane : un rond avec une jauge. */
#car29{width:auto;max-width:none;padding:0;border:0;border-radius:0;background:none;box-shadow:none;align-items:center;gap:3px;right:14px;bottom:calc(var(--safe-bottom,0px) + 100px)}
#car29 .ring31{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#ffd46f calc(var(--p)*1%),#ffffff33 0);box-shadow:0 3px 8px #0007}
#car29 .ring31 b{width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#1c2a33;font-size:23px;color:inherit}
#car29 em{font:700 12px/1 Cond,sans-serif;color:#fff;background:#1c2a33ee;border-radius:8px;padding:3px 7px}
#car29.ready{background:none;border:0;animation:none}
#car29.ready .ring31{background:#9ff0c0;animation:car31 1.4s ease-in-out infinite}
#car29.ready .ring31 b{background:#1d5a4a}
#car29.ready em{background:#1d5a4a;color:#dfffee}
/* Roue : chances sur demande. */
.odds31{display:inline-grid;place-items:center;width:22px;height:22px;margin-left:4px;border-radius:50%;border:1.5px solid currentColor;background:none;color:inherit;font:700 13px/1 inherit;opacity:.7;vertical-align:2px}
.odds31t{width:100%;border-collapse:collapse;margin:8px 0 4px;font-size:16px}
.odds31t td{padding:7px 4px;border-bottom:1px solid #0000001f}
.odds31t td:last-child{text-align:right;font-weight:700}
'''


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p2162*/' not in s:
            sys.exit(f'{path}: patch2162 absent')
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
