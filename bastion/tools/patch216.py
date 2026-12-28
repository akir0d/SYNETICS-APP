#!/usr/bin/env python3
"""Lot 6b (2.16) : durée de vie sans étirer l'attente.

1. Carnet du bâtisseur : le contenu facultatif de chaque carte (camp niv. 5, bâtiments, tours,
   niveaux 5, équipement, arsenal) devient une liste d'objectifs à primes, avec 3 étoiles par carte.
2. Le jeu actif paie en fin de carte : commande du marché indexée sur le coffre (plus de plafond à
   190), caravane chaque jour (gros lot de produits du camp contre ~40 % d'un coffre), clients et VIP
   plus fréquents quand le camp grandit.
Remplacements exacts dans les deux éditions, chaque ancre vérifiée unique. Marqueur /*p216*/.
Doit passer après patch215.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p216*/'

MODULE = MARK + r'''
// Carnet du bâtisseur : état par carte dans w.life29.cb (copié dans le profil commun).
const map31 = () => (Z ? "ville" : "vallee");
function cb29() { const L = life29(); L.cb ??= {}; const m = map31(); L.cb[m] ??= { got: [], stars: 0 }; L.cb[m].got ??= []; return L.cb[m]; }
const cap31 = (s) => { s = String(s || "").replace(/^(l’|l'|la |le |les )/i, ""); return s.charAt(0).toUpperCase() + s.slice(1); };
const name31 = (id, fb) => language26.translate(Jo(cap31(rc(id)?.name || fb || id)));
const LVG31 = [
  ["crops", "🌱", "Potagers et champs au niveau 5", "Gardens and fields at level 5", Vm],
  ["work", "🏭", "Ateliers au niveau 5", "Workshops at level 5", ["sawmill", "kitchen", "mill", "quarry", "foundry", "brickworks", "dock", "power", "helipad"]],
  ["camp", "🏠", "Camp au niveau 5", "Camp buildings at level 5", ["stall", "reserve", "shelter", "armory", "house1", "house2", "house3", "house4", "house5", "house6"]],
  ["tower", "🗼", "Tours au niveau 5", "Towers at level 5", ["tower", "towerNE", "towerNW", "towerSW", "farmTowerSE", "farmTowerNW"]],
];
const here31 = (id) => dt(id) || ["bed1", "stall", "reserve"].includes(id) || de(id) > 1;
const can31 = (id) => K4.some((k) => k.id === id) && (here31(id) || fu.some((l) => l.id === id) || Ei.some((e) => e.id === id));
function cbRows31() {
  const rows = [], lots = fu.filter((l) => !l.optional);
  rows.push({ id: "story", sec: 0, icon: "📜", name: L29("Tous les chantiers du récit", "Every story project"), v: lots.filter((l) => dt(l.id)).length, max: lots.length, gems: 20 });
  rows.push({ id: "camp5", sec: 1, icon: "🏰", name: Z ? L29("Refuge au niveau 5", "Shelter at level 5") : L29("Camp au niveau 5", "Camp at level 5"), v: Math.min(5, w.campLv) - 1, max: 4, gems: 40 });
  for (const e of Ei) rows.push({ id: "b:" + e.id, sec: 1, icon: e.id.startsWith("tower") ? "🗼" : e.icon || "🏗️", name: name31(e.id, e.name), v: dt(e.id) ? 1 : 0, max: 1, gems: e.id.startsWith("tower") ? 15 : 10 });
  for (const [id, icon, fr, en, ids] of LVG31) {
    const all = ids.filter(can31);
    if (all.length) rows.push({ id: "lv:" + id, sec: 2, icon, name: L29(fr, en), v: all.filter((k) => here31(k) && de(k) >= 5).length, max: all.length, gems: 25 });
  }
  rows.push({ id: "up", sec: 3, icon: "🎒", name: L29("Équipement au maximum", "Gear fully upgraded"), v: LN.filter((u) => (w.up[u.id] | 0) >= u.costs.length).length, max: LN.length, gems: 30 });
  rows.push({ id: "arsenal", sec: 3, icon: "🔫", name: L29("Arsenal complet", "Full arsenal"), v: hr.filter((x) => !x.prize && w.weapons.includes(x.id)).length, max: hr.filter((x) => !x.prize).length, gems: 30 });
  return rows;
}
const done31 = (r) => r.v >= r.max;
function stars31() {
  const rows = cbRows31(), ok = (f) => rows.filter(f).every(done31);
  const s1 = !!w.won || w.obj >= nm.length, s2 = s1 && ok((r) => r.sec <= 1), s3 = s2 && ok(() => true);
  return [s1, s2, s3];
}
const STAR31 = [
  { id: "s1", gems: 50, fr: "Carte terminée", en: "Map complete", gfr: "+100 ⭐ de saison", gen: "+100 season ⭐" },
  { id: "s2", gems: 100, fr: "Tous les bâtiments", en: "Every building", gfr: "Tenue Bâtisseur", gen: "Builder outfit" },
  { id: "s3", gems: 200, fr: "Maître bâtisseur", en: "Master builder", gfr: "Traînée dorée", gen: "Golden trail" },
];
function cbSync31() { const c = cb29(), s = stars31(); c.stars = Math.max(c.stars | 0, s.filter(Boolean).length); return s; }
function cbInfo31() { const r = cbRows31(); return r.filter(done31).length + " / " + r.length + L29(" lignes", " lines"); }
function cbReady29() {
  if (off210()) return 0;
  const c = cb29(), s = cbSync31();
  return cbRows31().filter((r) => done31(r) && !c.got.includes(r.id)).length + STAR31.filter((x, i) => s[i] && !c.got.includes(x.id)).length;
}
function cbClaim29(id) {
  const c = cb29(); if (c.got.includes(id)) return 0;
  const st = STAR31.findIndex((x) => x.id === id);
  if (st >= 0) {
    if (!cbSync31()[st]) return 0;
    c.got.push(id);
    if (st === 0) pts29(100);
    if (st === 1) w.outfits.includes("batisseur29") || w.outfits.push("batisseur29");
    if (st === 2) { const f = shop29().fx; f.own.includes("gild") || f.own.push("gild"); f.trail = "gild"; }
    Ts(); jt(); return STAR31[st].gems;
  }
  const r = cbRows31().find((x) => x.id === id);
  if (!r || !done31(r)) return 0;
  c.got.push(id); jt(); return r.gems;
}
function cbLine31() {
  const L = life29().cb || {}, s = (m) => (L[m]?.stars | 0) + " / 3 ★";
  return L29("Vallée ", "Valley ") + s("vallee") + " · " + L29("Ville ", "City ") + s("ville");
}
// Caravane du jour : un gros lot de produits du camp, pris dans la réserve, contre ~40 % d'un coffre.
const CAR31 = { vallee: ["soup", "bread", "fish", "plank"], ville: ["soup", "water", "mesh", "cans", "plank"] };
const stat31 = (k) => (w.stats[k === "plank" ? "planks" : k] | 0) > 0;
let car31t = 0;
function car31() { const c = w.car29; return c && c.day === w.day && !c.gone ? c : null; }
function car31new() {
  if (w.car29 && w.car29.day === w.day) return;
  const cand = CAR31[map31()].filter((k) => Kt[k] && stat31(k));
  if (w.obj < (Z ? 20 : 18) || !cand.length) return;
  const q = Math.round(8 + w.obj / 3), a = cand[(w.day * 7 + w.obj) % cand.length], items = { [a]: Kt[a].price >= 15 ? Math.round(q * 0.7) : q };
  if (w.obj >= 30 && cand.length > 1) { const b = cand.filter((k) => k !== a)[w.day % (cand.length - 1)]; items[b] = Math.round(q * 0.5); }
  w.car29 = { day: w.day, items, pay: Math.round((dr() * 0.4) / 10) * 10 };
  const what = Object.entries(items).map(([k, n]) => n + " " + Kt[k].icon).join(" + ");
  Lt("🐫 " + L29("Une caravane attend jusqu’au soir : ", "A caravan waits until dusk: ") + what + " → " + Ra(w.car29.pay) + L29(" pièces", " coins")); jt();
}
function car31ready() { const c = car31(); return !!c && !c.done && Object.entries(c.items).every(([k, n]) => rv(k) >= n); }
function car31give() {
  const c = car31(); if (!c || c.done || off210() || ko()) return;
  if (!car31ready()) { Lt("🐫 " + L29("Il manque des produits dans la réserve ou le sac.", "Some goods are missing from your reserve or pack.")); return; }
  cv({ coins: 0, ...c.items }); c.done = 1;
  gr(c.pay, wu(), 18); to(3); pts29(10); Ts();
  Lt("🐫 " + L29("Caravane servie : +", "Caravan served: +") + Ra(c.pay) + L29(" pièces", " coins")); jt(); car31hud(1);
}
function car31hud(force) {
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
}
function car31tick() {
  const n = performance.now(); if (n - car31t < 900) return; car31t = n;
  if (off210() || !w.cycle || xs) return car31hud();
  if (w.phase === "day") car31new();
  else if (w.car29 && w.car29.day === w.day && !w.car29.done && !w.car29.gone) { w.car29.gone = 1; Lt("🐫 " + L29("La caravane est repartie à la nuit tombée.", "The caravan left at nightfall.")); jt(); }
  car31hud();
}
'''

EDITION = r''' function view31c(){
  const c=cb29(),rows=cbRows31(),s=cbSync31();
  const secs=[L29('Récit','Story'),L29('Bâtiments','Buildings'),L29('Niveaux','Levels'),L29('Équipement','Gear')];
  let h='<p data-native26>'+L29('Ce qu’il reste à bâtir sur cette carte. Chaque ligne terminée rapporte une prime ; trois étoiles par carte.','What is left to build on this map. Every finished line pays a reward; three stars per map.')+'</p>';
  h+='<h3 class="page29" data-native26>'+L29('Étoiles de la carte','Map stars')+' · '+s.filter(Boolean).length+' / 3</h3>';
  h+=STAR31.map((x,i)=>{const got=c.got.includes(x.id);return '<div class="task23 '+(s[i]?'got23':'')+'" data-native26><span class="badge23"><b class="n29">'+'★'.repeat(i+1)+'</b></span><section><b>'+L29(x.fr,x.en)+'</b><em>+'+x.gems+' 💎 · '+L29(x.gfr,x.gen)+'</em></section><button class="pay23" data-j23="cb" data-id="'+x.id+'" '+(s[i]&&!got?'':'disabled')+'>'+(got?icon('ok'):s[i]?L29('Prendre','Claim'):'🔒')+'</button></div>'}).join('');
  for(let k=0;k<secs.length;k++){
   const list=rows.filter(r=>r.sec===k);if(!list.length)continue;
   h+='<h3 class="page29" data-native26>'+secs[k]+' · '+list.filter(done31).length+' / '+list.length+'</h3>';
   h+=list.map(r=>{const ok=done31(r),got=c.got.includes(r.id);return '<div class="task23 '+(ok?'got23':'')+'" data-native26><span class="badge23"><b class="n29">'+r.icon+'</b></span><section><b>'+r.name+'</b>'+(r.max>1?track23(r.v,r.max):'')+'</section><button class="pay23" data-j23="cb" data-id="'+r.id+'" '+(ok&&!got?'':'disabled')+'>'+(got?icon('ok'):'+'+r.gems+' 💎')+'</button></div>'}).join('')
  }
  return h
 }
 function carCard31(){
  const c=car31();if(!c||c.done)return '';
  const ok=car31ready();
  const rows=Object.entries(c.items).map(([k,n])=>'<span>'+Kt[k].icon+' '+language26.translate(Jo(Kt[k].name))+' <b>'+Math.min(n,rv(k))+' / '+n+'</b></span>').join('');
  return '<div class="order22 car31" data-native26><div class="top22">🐫<b>'+L29('Caravane du jour','Caravan of the day')+'</b><strong>+'+Ra(c.pay)+'</strong></div><div class="rates22">'+rows+'</div><p>'+L29('Elle repart à la nuit tombée. Les produits sont pris dans ta réserve et ton sac.','It leaves at nightfall. Goods come from your reserve and pack.')+'</p>'+(isNight()?'':'<button class="cash22" data-cmd="car31" '+(ok?'':'disabled')+'>'+(ok?L29('Livrer la caravane','Deliver the caravan'):L29('Produits insuffisants','Not enough goods'))+icon('arrow')+'</button>')+'</div>'
 }
'''

CSS_ADD = '\n' + MARK + r'''
#car29{position:fixed;z-index:6;right:10px;bottom:calc(var(--safe-bottom,0px) + 96px);display:none;flex-direction:column;align-items:flex-end;gap:1px;max-width:52vw;padding:7px 10px;border:2px solid #ffd46f;border-radius:12px;background:#1c2a33ee;color:#fff;font:700 12px/1.2 Cond,sans-serif;text-align:right;box-shadow:0 3px 10px #0007}
#car29.on{display:flex}
#car29 b{font-size:14px;color:#ffd46f}
#car29 em{font-style:normal;font-size:13px;color:#9ff0c0}
#car29.ready{background:#1d5a4aee;border-color:#9ff0c0;animation:car31 1.4s ease-in-out infinite}
@keyframes car31{50%{transform:scale(1.05)}}
.car31 .rates22{flex-wrap:wrap;gap:4px 12px}
.car31 .cash22[disabled]{opacity:.55}
'''

PATCHES = [
    ("function P0() {", MODULE + "\nfunction P0() {"),
    ("tick29(), ask29(), we29(), life29tick(), deals29(),", "tick29(), ask29(), we29(), life29tick(), deals29(), car31tick(),"),
    # Tenue du carnet.
    ('earned: "Passe Élite" },\n  ],',
     'earned: "Passe Élite" },\n    { id: "batisseur29", name: "Bâtisseur", icon: "🛠️", gems: -1, jacket: 0x9a6a32, cap: 0xf2b33d, pants: 0x3b3f46, earned: "Carnet du bâtisseur ★★" },\n  ],'),
    # Traînée dorée, réservée au carnet (prix 0 : pas en vente).
    ('trail:[["spark","Traînée d’étincelles","Spark trail",[0xffd46f,0xfff2c0],240],',
     'trail:[["gild","Traînée dorée","Golden trail",[0xffc21a,0xffe9a0,0xffffff],0],["spark","Traînée d’étincelles","Spark trail",[0xffd46f,0xfff2c0],240],'),
    ('if(!f.own.includes(id)){if(!ah(x[4]))return P0();',
     'if(!f.own.includes(id)){if(!x[4])return;if(!ah(x[4]))return P0();'),
    ('own?`<button class="btn" data-fx29="${x[0]}">${on?L29("Retirer","Remove"):L29("Équiper","Equip")}</button>`:`<button class="btn gem',
     'own?`<button class="btn" data-fx29="${x[0]}">${on?L29("Retirer","Remove"):L29("Équiper","Equip")}</button>`:!x[4]?`<button class="btn" disabled>${L29("Carnet ★★★","Log ★★★")}</button>`:`<button class="btn gem'),
    # Marché : prime indexée sur la valeur d'un coffre, sans plafond.
    ('Math.min(190,Math.max(24,Math.round(dr()*.098)))', 'Math.max(24,Math.round(dr()*.1/5)*5)'),
    # Clients plus nombreux et VIP plus fréquents quand le camp grandit.
    ('  return (\n    1 +\n    Math.min(\n      0.3,\n      0.01 *',
     '  return (\n    1 + 0.05 * (Math.max(1, w.campLv) - 1) +\n    Math.min(\n      0.3,\n      0.01 *'),
    ('o = t.length > 2 && Math.random() < yF,', 'o = t.length > 2 && Math.random() < yF * (1 + 0.25 * (Math.max(1, w.campLv) - 1)),'),
    # Caravane dans la pause et la radio.
    ('if(!xs&&marketOpen()&&!ko())html+=orderCard22();', 'if(!xs&&marketOpen()&&!ko())html+=orderCard22();if(!xs&&!ko())html+=carCard31();'),
    ('if(marketOpen()&&!ko())out+=orderCard22();', 'if(marketOpen()&&!ko())out+=orderCard22();if(!ko())out+=carCard31();'),
    ("   case 'p29a':case 'p29b':case 'p29c':pick29('abc'.indexOf(cmd[3]));return;",
     "   case 'p29a':case 'p29b':case 'p29c':pick29('abc'.indexOf(cmd[3]));return;\n"
     "   case 'car31':car31give();if(!dialog.hidden)open(page,true);return;"),
    # Journal : onglet Carnet.
    ("L29('Album du survivant','Survivor’s album')];", "L29('Album du survivant','Survivor’s album'),L29('Carnet du bâtisseur','Builder’s log')];"),
    ("const labels=['Défis','Succès','Tenues','Saison',L29('Semaine','Week'),'Album'],",
     "const labels=['Défis','Succès','Tenues','Saison',L29('Semaine','Week'),'Album',L29('Carnet','Builder')],"),
    ("alCount29().join(' / ')+L29(' fiches',' entries')];", "alCount29().join(' / ')+L29(' fiches',' entries'),cbInfo31()];"),
    ('[0,4,3,1,2,5].map(i=>[labels[i],i])', '[0,4,3,1,2,5,6].map(i=>[labels[i],i])'),
    ("(i===5&&alReady29())?'<i></i>'", "(i===5&&alReady29())||(i===6&&cbReady29())?'<i></i>'"),
    ("L29('Une prime par page complète','A reward for each full page')][tab23]",
     "L29('Une prime par page complète','A reward for each full page'),cbLine31()][tab23]"),
    ('if(tab23===4){h+=view30w()}', 'if(tab23===6){h+=view31c()}else if(tab23===4){h+=view30w()}'),
    ("}else if(kind==='alb'){",
     "}else if(kind==='cb'){\n    gems=cbClaim29(id);if(!gems)return;message23=L29('Carnet du bâtisseur','Builder’s log')\n   }else if(kind==='alb'){"),
    ('+available23()+ready29()+wkReady29()+alReady29()', '+available23()+ready29()+wkReady29()+alReady29()+cbReady29()'),
    ('available23()>0||ready29()>0||wkReady29()>0||alReady29()>0;', 'available23()>0||ready29()>0||wkReady29()>0||alReady29()>0||cbReady29()>0;'),
    (' function view23(){', EDITION + ' function view23(){'),
]


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p215*/' not in s:
            sys.exit(f'{path}: patch215 absent')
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
