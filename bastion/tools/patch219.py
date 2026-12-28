#!/usr/bin/env python3
"""Lot UI-3 (2.19) : donner une âme aux menus (docs/interface.md, partie 5).

- Icônes dessinées : un jeu de 55 icônes SVG en deux tons (tools/icons33.py, création propre,
  voir design/icones-33.md) remplace les emoji dans les menus : fenêtres du dialogue, boutique,
  fenêtres modales, fiche du bas (dépôt, établi…) et bouton d'action. Le remplacement se fait dans
  le DOM (`emo33`), après la traduction, par un observateur limité à ces zones ; l'écran de jeu
  et les étiquettes du monde ne changent pas.
- Des menus qui sont des objets du camp : le Journal est un carnet (papier ligné, spirale, photo
  scotchée), la radio un poste (façade, cadran, haut-parleur, touches), la boutique la caisse de
  Basile le colporteur (planches, enseigne), le dépôt une caisse en bois.
- Une voix : la caravane parle (« Une caravane attend au portail… », « Encore 10 soupes »), la
  commande du marché ne réexplique sa règle qu'au début, l'aide est dite par Iris.
- Des noms qui ont une histoire : la roue, les faveurs et le calendrier de Basile ; le coffre
  devient la caisse du parachute.
Remplacements exacts dans les deux éditions, chaque ancre vérifiée. Marqueur /*p219*/.
Doit passer après patch218.py.
"""
import json
import pathlib
import runpy
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p219*/'
ICONS = runpy.run_path(str(HERE / 'icons33.py'))

IC_JSON = json.dumps({k: list(v) for k, v in ICONS['ICONS'].items()}, ensure_ascii=False, separators=(',', ':'))
EMO_JSON = json.dumps(ICONS['EMO'], ensure_ascii=False, separators=(',', ':'))

MODULE = MARK + r'''
// Icônes dessinées (création propre, design/icones-33.md) à la place des emoji dans les menus.
const IC33 = ''' + IC_JSON + r''';
const EMO33 = ''' + EMO_JSON + r''';
const RE33 = new RegExp("(" + Object.keys(EMO33).sort((a, b) => b.length - a.length).join("|") + ")\uFE0F?", "gu");
const C33 = {};
function ic33(k) {
  const v = IC33[k];
  return v ? `<svg class="ic33 i33-${k}" viewBox="0 0 24 24" style="--t:${v[0]};--u:${v[1]}" aria-hidden="true">${v[2]}</svg>` : "";
}
function node33(k) {
  if (!C33[k]) { const t = document.createElement("template"); t.innerHTML = ic33(k); C33[k] = t.content.firstChild; }
  return C33[k].cloneNode(true);
}
function emo33(root) {
  const list = [];
  if (root.nodeType === 3) list.push(root);
  else if (root.nodeType === 1) {
    if (root.closest("svg")) return;
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (it.nextNode()) list.push(it.currentNode);
  }
  for (const n of list) {
    const p = n.parentElement, s = n.data;
    if (!p || !s || p.closest("svg,script,style,textarea,input")) continue;
    RE33.lastIndex = 0;
    if (!RE33.test(s)) continue;
    RE33.lastIndex = 0;
    const f = document.createDocumentFragment();
    let i = 0, m;
    while ((m = RE33.exec(s))) {
      if (m.index > i) f.append(s.slice(i, m.index));
      f.append(node33(EMO33[m[1]]));
      i = m.index + m[0].length;
    }
    if (i < s.length) f.append(s.slice(i));
    n.replaceWith(f);
  }
}
function watch33() {
  const roots = [document.getElementById("dialog"), tt.shop, tt.sheet, document.querySelector("body > .modal"), document.getElementById("field-action")].filter(Boolean);
  const mo = new MutationObserver((rs) => {
    for (const r of rs) {
      if (r.type === "characterData") { if (r.target.isConnected) emo33(r.target); }
      else for (const n of r.addedNodes) if (n.isConnected) emo33(n);
    }
  });
  for (const r of roots) { emo33(r); mo.observe(r, { subtree: true, childList: true, characterData: true }); }
}
setTimeout(watch33, 0);
// La boutique est la caisse de Basile, le colporteur.
function sign33() {
  const c = tt.shop.querySelector(".shop-card");
  c && (c.dataset.sign33 = L29("Chez Basile, colporteur", "Basile the peddler"));
}
// Ce qui manque à la caravane, en mots : « Encore 10 soupes et 3 planches ».
const NOUN33 = { carrot: ["carotte", "carottes", "carrot", "carrots"], tomato: ["tomate", "tomates", "tomato", "tomatoes"], log: ["bûche", "bûches", "log", "logs"], plank: ["planche", "planches", "plank", "planks"], scrap: ["ferraille", "ferrailles", "scrap", "scrap"], wheat: ["gerbe de blé", "gerbes de blé", "wheat sheaf", "wheat sheaves"], bread: ["pain", "pains", "loaf", "loaves"], fish: ["poisson", "poissons", "fish", "fish"], fuel: ["bidon d’essence", "bidons d’essence", "fuel can", "fuel cans"], stone: ["gravats", "gravats", "rubble", "rubble"], metal: ["barre d’acier", "barres d’acier", "steel bar", "steel bars"], brick: ["parpaing", "parpaings", "block", "blocks"], wire: ["rouleau de fil", "rouleaux de fil", "wire coil", "wire coils"], mesh: ["grillage", "grillages", "roll of fencing", "rolls of fencing"], cans: ["conserve", "conserves", "can", "cans"], water: ["bidon d’eau", "bidons d’eau", "water jug", "water jugs"], meds: ["médicament", "médicaments", "medkit", "medkits"] };
function noun33(k, n) {
  const v = k === "soup" ? (Z ? ["ration", "rations", "meal", "meals"] : ["soupe", "soupes", "soup", "soups"]) : NOUN33[k];
  if (!v) return n + " " + language26.translate(Jo(Kt[k].name)).toLowerCase();
  const en = language26.code === "en";
  return n + " " + v[(en ? 2 : 0) + (n > 1 ? 1 : 0)];
}
'''

CAR_OLD = """  const rows=Object.entries(c.items).map(([k,n])=>'<span>'+Kt[k].icon+' '+language26.translate(Jo(Kt[k].name))+' <b>'+Math.min(n,rv(k))+' / '+n+'</b></span>').join('');
  return '<div class="order22 car31" data-native26><div class="top22">🐫<b>'+L29('Caravane du jour','Caravan of the day')+'</b><strong>+'+Ra(c.pay)+'</strong></div><div class="rates22">'+rows+'</div><p>'+L29('Elle repart à la nuit tombée. Les produits sont pris dans ta réserve et ton sac.','It leaves at nightfall. Goods come from your reserve and pack.')+'</p>'+(isNight()?'':'<button class="cash22" data-cmd="car31" '+(ok?'':'disabled')+'>'+(ok?L29('Livrer la caravane','Deliver the caravan'):L29('Produits insuffisants','Not enough goods'))+icon('arrow')+'</button>')+'</div>'"""
CAR_NEW = """  const rows=Object.entries(c.items).map(([k,n])=>'<span>'+Kt[k].icon+' '+language26.translate(Jo(Kt[k].name))+' <b>'+Math.min(n,rv(k))+' / '+n+'</b></span>').join('');
  const miss=Object.entries(c.items).map(([k,n])=>[k,n-rv(k)]).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
  const more=miss.slice(0,2).map(([k,n])=>noun33(k,n)).join(L29(' et ',' and '))+(miss.length>2?'…':'');
  return '<div class="order22 car31" data-native26><div class="top22">'+ic33('caravan')+'<b>'+L29('Une caravane attend au portail','A caravan is waiting at the gate')+'</b><strong>+'+Ra(c.pay)+'</strong></div><div class="rates22">'+rows+'</div><p>'+L29('Elle repart à la nuit. Je prends les produits dans la réserve et dans ton sac.','It leaves at nightfall. I take the goods from the reserve and your pack.')+'</p>'+(isNight()?'':'<button class="cash22" data-cmd="car31" '+(ok?'':'disabled')+'>'+(ok?L29('Livrer pour ','Deliver for ')+Ra(c.pay)+' '+ic33('coin'):L29('Encore ','Still need ')+more)+(ok?icon('arrow'):'')+'</button>')+'</div>'"""

ORDER_OLD = "'<p>'+(mixed?'Bonus de variété assuré à la fin de la commande.':'Livre 12 produits à l’étal. Bonus si deux variétés comptent au moins 3 unités chacune.')+'</p>'"
ORDER_NEW = ("'<p data-native26>'+(mixed?L29('La variété est payée : il reste à finir la commande.','Variety is paid: just finish the order.')"
             ":qty?L29('Deux sortes, 3 de chacune, et le marché paie la variété.','Two kinds, 3 of each, and the market pays for variety.')"
             ":L29('Le marché veut 12 produits à l’étal. Mets-en deux sortes, 3 de chacune : il paie plus.','The market wants 12 goods on the stall. Bring two kinds, 3 of each: it pays more.'))+'</p>'")

HELP_START = "    else html+=card32('compass',L29('Se déplacer','Moving'),"
HELP_END = "in both camps.'));"
HELP_NEW = r"""    else html+=card32('compass',L29('Se déplacer','Moving'),L29('Glisse le doigt pour marcher. Perdu ? « Y aller » te ramène à l’objectif.','Slide your finger to walk. Lost? “Go” takes you back to the objective.'))+
      card32('leaf',L29('Récolter et vendre','Harvest and sell'),L29('Reste près d’un potager : ça se récolte tout seul. Les clients paient à l’étal.','Stay by a garden: it harvests itself. Customers pay at the stall.'))+
      card32('hammer',L29('Construire','Building'),L29('Entre dans le cercle d’un chantier, touche le bouton jaune. Je complète avec le dépôt.','Step into a building circle, tap the yellow button. I top up from the depot.'))+
      card32('moon',L29('Tenir la nuit','Holding the night'),L29('Tu tires tout seul. Touche un zombie pour le viser, et fuis les cercles rouges.','You shoot on your own. Tap a zombie to aim at it, and flee the red circles.'))+
      card32('radio',L29('La radio','The radio'),L29('Elle se charge pendant que tu travailles. Choisis un bonus, ou appelle la nuit plus tôt.','It charges while you work. Pick a boost, or call the night early.'))+
      card32('star',L29('Le journal','The journal'),L29('Défis, saison, collection, carnet : tes primes t’y attendent. Elles valent dans les deux camps.','Challenges, season, collection, log: your rewards wait there. They count in both camps.'));"""

PATCHES = [
    ("function P0() {", MODULE + "\nfunction P0() {\n  sign33();"),
    (CAR_OLD, CAR_NEW),
    (ORDER_OLD, ORDER_NEW),
    (None, (HELP_START, HELP_END, HELP_NEW)),
    ('L29("Roue du ravitailleur","Supply wheel")', 'L29("La roue de Basile","Basile’s wheel")', 2),
    ('L29("Échelle du ravitailleur","Supply ladder")} · ${c.step} / 7</h3>',
     'L29("Les faveurs de Basile","Basile’s favours")} <small class="step33">${c.step} / 7</small></h3>'),
    ("'<h3>Calendrier du ravitailleur</h3>", "'<h3>' + L29(\"Le calendrier de Basile\", \"Basile’s calendar\") + '</h3>"),
    ('<p class="note need32" data-need32 hidden><i></i>Demandé par un chantier</p>',
     '<p class="note need32" data-need32 data-native26 hidden><i></i>${L29("Demandé par un chantier", "Needed for a build")}</p>'),
    ('(n += \'<p class="note arms32">🛡️ \' + (dt("armory") ? "Débloque et améliore tes armes devant l’armurerie" : "Bâtis l’armurerie (camp niv. 2) : armes à débloquer et à améliorer") + "</p><h3>Tenues</h3>");',
     '(n += \'<p class="note arms32" data-native26>🛡️ \' + (dt("armory") ? L29(Jo("Débloque et améliore tes armes devant l’armurerie"), Z ? "Unlock and upgrade your weapons at the command post" : "Unlock and upgrade your weapons at the armory") : L29(Jo("Bâtis l’armurerie (camp niv. 2) : armes à débloquer et à améliorer"), Z ? "Build the command post (camp lv. 2) to unlock and upgrade weapons" : "Build the armory (camp lv. 2) to unlock and upgrade weapons")) + "</p><h3>Tenues</h3>");'),
    ("car31:L29('Caravane du jour','Caravan of the day')", "car31:L29('La caravane','The caravan')"),
    ('L29("Coffre du ravitailleur", "Supply chest")', 'L29("Caisse du parachute", "Parachute crate")'),
    ('G0("chest", "le coffre du ravitailleur")', 'G0("chest", L29("la caisse du parachute", "the parachute crate"))'),
    ('col("🎁", L29("Coffre", "Chest")', 'col(ic33("crate"), L29("Parachute", "Air drop")'),
    ('col("🎡", L29("Roue", "Wheel")', 'col(ic33("wheel"), L29("Roue de Basile", "Basile’s wheel")'),
    ('col("💎", L29("Gemmes", "Gems")', 'col(ic33("gem"), L29("Gemmes", "Gems")'),
]

CSS_ADD = '\n' + MARK + r'''
/* ===== Icônes dessinées (lot UI-3) ===== */
.ic33{width:1.2em;height:1.2em;display:inline-block;vertical-align:-.24em;flex:none;overflow:visible}
.ic33 *{fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ic33 .t{fill:var(--t);stroke:none}.ic33 .u{fill:var(--u);stroke:none}.ic33 .k{fill:currentColor;stroke:none}
.ic33 .w{stroke-width:2.5}
.sup32i .ic33{width:1.05em;height:1.05em}
.res-grid .ic33{width:1.15em;height:1.15em}
.step33{font:700 14px/1 Barlow,sans-serif;color:#7b6a4e;margin-left:6px}
.modal-card h2,.sheet-body h2{text-transform:none}
/* ===== Le Journal : un carnet ===== */
#dialog .folio:has(.journal23){position:relative;padding-top:26px;border-color:#b9a27a;box-shadow:0 5px #6d4a2a,0 14px 40px #00131d7d;
  background:linear-gradient(90deg,transparent 30px,#e9a3a0aa 30px,#e9a3a0aa 31.5px,transparent 31.5px),repeating-linear-gradient(180deg,transparent 0 27px,#d6e1e888 27px 28px),linear-gradient(170deg,#fffdf6,#f8f0dc)}
#dialog .folio:has(.journal23)::before{content:"";position:absolute;left:26px;right:26px;top:6px;height:14px;pointer-events:none;
  background:radial-gradient(circle at 50% 50%,#fffdf6 0 2.6px,#3b4a52 3px 4.6px,transparent 5px) 0 0/22px 14px repeat-x}
#dialog .folio .journal23 .banner23{transform:rotate(-.7deg);box-shadow:0 3px 8px #0003}
#dialog .folio .journal23 .banner23::after{content:"";position:absolute;top:-6px;left:50%;width:64px;height:17px;margin-left:-32px;background:#f3e3b0d9;transform:rotate(3deg);box-shadow:0 1px 2px #0002;z-index:2}
#dialog .folio .journal23 .task23{background:transparent;border:0;border-bottom:1.5px dashed #cdb88f;border-radius:0;box-shadow:none}
#dialog .folio .journal23 .task23.ready23{background:linear-gradient(90deg,#ffe98a8c,#ffe98a00 85%);border-radius:6px 6px 0 0}
#dialog .folio .journal23 .task23.got23{background:transparent}
#dialog .folio .journal23 .hub32{background:#fffdf6c0;border-style:dashed}
#dialog .folio .journal23 .tabs23{background:#efe2c6d9}
/* ===== La radio : un poste ===== */
#dialog .folio:has(.signal):has(.gift){position:relative}
#dialog .folio .signal:has(i){position:relative;background:linear-gradient(#3b4b41,#26322b);border:2px solid #18211c;border-radius:14px;color:#e7f3d8;padding:10px 70px 12px 12px;box-shadow:inset 0 2px #ffffff1f,0 3px #18211c}
#dialog .folio .signal:has(i) div{color:#d8f5b8}
#dialog .folio .signal:has(i) div svg{color:#d8f5b8}
#dialog .folio .signal:has(i)::after{content:"";position:absolute;right:12px;top:50%;width:46px;height:46px;margin-top:-23px;border-radius:50%;
  background:radial-gradient(circle,#0b120e 1.3px,transparent 1.8px) 0 0/6px 6px,#222c26;box-shadow:inset 0 0 0 2px #18211c,0 0 0 2px #4c5d51}
#dialog .folio .signal:has(i) i{position:relative;height:16px;border-radius:4px;background:repeating-linear-gradient(90deg,#d8f5b866 0 1px,transparent 1px 9px) 0 100%/100% 7px no-repeat,#f3e7c8;box-shadow:inset 0 2px 3px #0005}
#dialog .folio .signal:has(i) i u{background:linear-gradient(90deg,#ffd46f00,#ffd46f55);border-right:3px solid #d9402b;border-radius:0;height:100%}
#dialog .folio .gift{background:linear-gradient(#fffdf6,#f1e5c8);border:1px solid #cdb88f;box-shadow:0 3px #b8a074;border-radius:12px}
#dialog .folio .gift:active{transform:translateY(2px);box-shadow:0 1px #b8a074}
#dialog .folio .gift:disabled{box-shadow:none}
/* ===== La boutique : la caisse de Basile ===== */
.shop .shop-card{border-color:#7a4e26;background:linear-gradient(#f2dfb8,#e7cf9f)}
.shop .shop-card::before{content:attr(data-sign33);align-self:center;margin:-2px 0 8px;padding:5px 16px 6px;border-radius:8px;transform:rotate(-1deg);
  font:800 16px/1 Cond,sans-serif;letter-spacing:.03em;color:#fff3d6;background:repeating-linear-gradient(180deg,#9a6535 0 9px,#8b5a2b 9px 10px);box-shadow:0 3px #5e3b1a,inset 0 0 0 1px #b9854f}
.shop .shop-head{padding:6px;border-radius:14px;background:repeating-linear-gradient(180deg,#b07a45 0 13px,#9a6535 13px 14px);box-shadow:inset 0 -3px #7a4e26,0 2px #5e3b1a}
.shop .shop-body{border-radius:12px;padding:8px 8px 10px;background:repeating-linear-gradient(90deg,transparent 0 47px,#cfb383 47px 48px),#ead6ad;box-shadow:inset 0 2px 4px #0002}
.shop .shop-body .card,.shop .shop-body .sup32{box-shadow:0 2px #c4a46f}
/* ===== Le dépôt : une caisse en bois ===== */
body:not(.night) .sheet:has(.res-grid) .sheet-body{border-color:#7a4e26;background:repeating-linear-gradient(180deg,#f4e4c2 0 33px,#e9d4a9 33px 34px)}
body:not(.night) .sheet:has(.res-grid) .res-grid [data-take]{background:#fff7e6;box-shadow:inset 0 -3px #e2c99a,0 1px #c4a46f}
'''


def apply(s, item, name):
    old, new = item[0], item[1]
    want = item[2] if len(item) > 2 else 1
    if old is None:
        start, end, rep = new
        if s.count(start) != 1 or s.count(end) < 1:
            sys.exit(f'{name}: bornes introuvables : {start[:60]!r} / {end[:40]!r}')
        i = s.index(start)
        j = s.index(end, i) + len(end)
        return s[:i] + rep + s[j:]
    n = s.count(old)
    if n != want:
        sys.exit(f'{name}: ancre trouvée {n} fois (attendu {want}) : {old[:70]!r}')
    return s.replace(old, new)


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p218*/' not in s:
            sys.exit(f'{path}: patch218 absent')
        for item in PATCHES:
            s = apply(s, item, f'{path.parent.name}/{path.name}')
        path.write_text(s, encoding='utf-8')
        print('patché', path)
    for path in CSS:
        c = path.read_text(encoding='utf-8')
        if MARK not in c:
            path.write_text(c.rstrip('\n') + CSS_ADD, encoding='utf-8')
            print('css', path)


if __name__ == '__main__':
    main()
