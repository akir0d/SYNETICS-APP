"""Lot 3 (2.12) : passe de saison, week-ends a points doubles, offre de bienvenue limitee.

- Passe de saison : saisons de 28 jours (la premiere commence le 28 decembre 2026, heure du
  telephone), 30 paliers de 100 etoiles. Etoiles : defi du jour +20, bonus des trois defis +30,
  calendrier +10, nuit tenue +10, alerte rouge reussie +50 ; le samedi et le dimanche, x2.
  Piste gratuite (gemmes, coffres, tenue « Eclaireur de saison » au palier 30) et piste Elite
  (achat Google Play `pass_elite`, une fois par saison : tenue « Sentinelle » puis plus de
  1 400 gemmes). Onglet « Saison » du Journal du camp. Etat dans `w.pass29`, copie dans le
  profil commun aux deux cartes.
- Offre de bienvenue : 72 h a partir de sa premiere apparition, avec le temps restant.

Meme principe que patch29.py et patch210.py : remplacements exacts, ancrages uniques dans les
deux editions, rien n'est ecrit sinon. Deja applique : ne refait rien.

    python3 tools/patch212.py
"""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent / 'v2.9.0'
MARK = '/*p212*/'

PASS = r'''// Passe de saison : voir tools/patch212.py. Que des fonctions : appelables avant leur ligne.
function off210() {''' + MARK + r'''
  return !!(xs || xu || rehearsal21 || siegeRun20 || document.body.classList.contains("lab-running"));
}
function season29() {
  const t0 = new Date(2026, 11, 28).getTime(), len = 28 * 864e5, n = Math.max(0, Math.floor((_s() - t0) / len));
  return { n: n + 1, end: t0 + (n + 1) * len };
}
function pass29() {
  const s = season29().n;
  let p = w.pass29;
  if (!p || p.s !== s || !Array.isArray(p.free) || !Array.isArray(p.elite))
    p = w.pass29 = { s, pts: 0, free: [], elite: [], prem: p && p.prem === s ? s : 0 };
  return p;
}
function elite29() { const p = pass29(); return p.prem === p.s; }
function weekend29() { const d = new Date(_s()).getDay(); return d === 0 || d === 6; }
function tier29() { return Math.min(30, Math.floor(pass29().pts / 100)); }
// Recompense d'un palier : g gemmes, c coffres de pieces, o tenue.
function R29(k, elite) {
  if (elite) return k === 1 ? { o: "elite29", g: 100 } : k % 10 === 0 ? { g: 100 + 10 * k } : k % 3 === 0 ? { c: 6 } : { g: 25 };
  return k === 30 ? { o: "saison29" } : k % 10 === 0 ? { g: 40 + k } : k % 2 === 0 ? { c: 2 } : { g: 8 };
}
// Libelles deja dans la langue du joueur : affiches avec data-native26 (pas retraduits).
function label29(r) {
  if (r.o) {
    const s = pf.find((x) => x.id === r.o),
      name = r.o === "elite29" ? L29("Sentinelle", "Sentinel") : L29("Éclaireur de saison", "Season Scout");
    return (s ? s.icon + " " : "") + name + (r.g ? " + " + r.g + " 💎" : "");
  }
  return r.g ? r.g + " 💎" : L29("Coffre de pièces ×", "Coin chest ×") + r.c;
}
function ready29() {
  if (off210()) return 0;
  const p = pass29(), t = tier29(), el = elite29();
  let n = 0;
  for (let k = 1; k <= t; k++) (p.free.includes(k) || n++, el && !p.elite.includes(k) && n++);
  return n;
}
function pts29(n) {
  if (off210() || !(n > 0)) return;
  const p = pass29(), before = tier29();
  p.pts += weekend29() ? 2 * n : n;
  const after = tier29();
  after > before && Lt(`⭐ Passe de saison : palier ${after} atteint !`);
}
function claim29(k, elite) {
  const p = pass29(), list = elite ? p.elite : p.free;
  if (off210() || !(k >= 1 && k <= tier29()) || list.includes(k) || (elite && !elite29())) return "";
  list.push(k);
  const r = R29(k, elite);
  r.g && to(r.g);
  r.c && gr(lm() * r.c, wu(), 14);
  r.o && !w.outfits.includes(r.o) && w.outfits.push(r.o);
  Ts();
  jt();
  return label29(r);
}
function left29(ms) {
  const h = Math.max(1, Math.ceil(ms / 36e5));
  return h >= 48 ? Math.floor(h / 24) + " j" : h + " h";
}
// Un rappel par jour de week-end, de jour, dans la campagne.
function we29() {
  if (off210() || !w.cycle || !weekend29() || w.we29 === bu() || w.phase === "night" || tt.modal.classList.contains("show")) return;
  w.we29 = bu();
  Lt("🎉 Week-end : les ⭐ du passe de saison comptent double !");
}
function P0() {'''

VIEW = r''' function view29(){
   if(off210())return '<p>Le passe de saison avance dans ta campagne.</p>';
   const p=pass29(),t=tier29(),el=elite29(),s=window.play29,into=t>=30?100:p.pts-t*100;
   let h='<p>Gagne des ⭐ en jouant : défi du jour +20, bonus des trois défis +30, calendrier +10, nuit tenue +10, alerte rouge réussie +50.</p>';
   h+='<p><b>'+(weekend29()?'Week-end : les ⭐ comptent double !':'Le samedi et le dimanche, les ⭐ comptent double.')+'</b></p>';
   h+='<div class="task23 ready23"><span class="badge23"><b class="n29">'+t+'</b></span><section><b>Palier '+t+' / 30</b>'+track23(into,100)+'<small>'+(t>=30?'Passe terminé':into+' / 100 ⭐ avant le palier '+(t+1))+'</small></section></div>';
   if(!el){
     const ok=!!(s&&s.canBuy('pass_elite'));
     h+='<div class="task23 elite29"><span class="badge23"><b class="n29">⭐</b></span><section><b>Passe Élite</b><em>La tenue Sentinelle tout de suite, puis une récompense de plus à chaque palier : plus de 1 400 💎 cette saison.</em></section>'+
       '<button class="pay23 buy29" data-j23="elite" '+(ok?'':'disabled')+'>'+(ok?s.price('pass_elite'):'Indisponible')+'</button></div>';
   }
   for(let k=1;k<=30;k++){
     const a=R29(k,false),b=R29(k,true),got=p.free.includes(k),egot=p.elite.includes(k),reach=k<=t;
     const cls=reach&&(!got||(el&&!egot))?'ready23':got&&(!el||egot)?'got23':'';
     h+='<div class="task23 pass29 '+cls+'"><span class="badge23"><b class="n29">'+k+'</b></span><section><b data-native26>'+label29(a)+'</b><em data-native26>'+L29('Élite : ','Elite: ')+label29(b)+'</em></section>'+
       '<button class="pay23" data-j23="pf" data-id="'+k+'" '+(got||!reach?'disabled':'')+'>'+(got?icon('ok'):reach?'Prendre':'🔒')+'</button>'+
       '<button class="pay23 elite29" data-j23="pe" data-id="'+k+'" '+(egot||!reach||!el?'disabled':'')+'>'+(egot?icon('ok'):el&&reach?'Élite':'🔒')+'</button></div>';
   }
   return h+'<p>À la fin de la saison, les ⭐ repartent de zéro. Les tenues gagnées restent à toi.</p>'
 }
 function view23(){'''

PATCHES = [
    ('function P0() {', PASS),
    (' function view23(){', VIEW),
    # Onglet « Saison » du Journal du camp.
    ("const labels=['Défis','Succès','Tenues'],head=['Défis du jour','Succès permanents','Jours de relève'];",
     "const labels=['Défis','Succès','Tenues','Saison'],head=['Défis du jour','Succès permanents','Jours de relève','Passe de saison'];"),
    ("const info=[done+' / 3 primes',claimed+' / 12 obtenus',a.days+(a.days>1?' jours validés':' jour validé')];",
     "const info=[done+' / 3 primes',claimed+' / 12 obtenus',a.days+(a.days>1?' jours validés':' jour validé'),'Palier '+tier29()+' / 30'];"),
    ('"Primes uniques","Collection du camp"][tab23]',
     '"Primes uniques","Collection du camp","Saison "+season29().n+" · fin dans "+left29(season29().end-_s())][tab23]'),
    ("(i===1&&unpaid)?'<i></i>':'')", "(i===1&&unpaid)||(i===3&&ready29())?'<i></i>':'')"),
    ('   if(tab23===0){\n    h+=day.list.map(', '   if(tab23===3){h+=view29()}else if(tab23===0){\n    h+=day.list.map('),
    ('   }else return;\n   if(gems){',
     "   }else if(kind==='pf'||kind==='pe'){\n"
     "    const got=claim29(+id,kind==='pe');if(!got)return;message23=L29('Palier ','Tier ')+id+' · '+got;top=book.scrollTop\n"
     "   }else if(kind==='elite'){\n"
     "    if(!window.play29||!window.play29.canBuy('pass_elite'))return;\n"
     "    window.play29.buy('pass_elite').then(r=>{r&&grant29(r.id,r.token);if(page==='journal23'&&!dialog.hidden)refresh23()});return\n"
     "   }else return;\n"
     "   if(kind==='claim'||kind==='bonus')pts29(kind==='claim'?20:30);\n"
     "   if(gems){"),
    # Pastilles : paliers a recuperer.
    ('+Number(Pf())+available23();', '+Number(Pf())+available23()+ready29();'),
    ('const pending=u4()||Pf()||available23()>0;', 'const pending=u4()||Pf()||available23()>0||ready29()>0;'),
    # Sources d'etoiles : calendrier, nuit tenue, alerte rouge.
    ('Lt(`📅 Jour ${n + 1} : ${t.label} !`),', 'pts29(10),\n    Lt(`📅 Jour ${n + 1} : ${t.label} !`),'),
    ('    w.stats.nights++,', '    w.stats.nights++,\n    pts29(10),'),
    ('if(r.payout22){pv(r.payout22);if(r.plan22.red)w.stats.red23++}',
     'if(r.payout22){pv(r.payout22);if(r.plan22.red){w.stats.red23++;pts29(50)}}'),
    ('tick29(), ask29(), tt.shopBtn', 'tick29(), ask29(), we29(), tt.shopBtn'),
    # Passe Elite : produit Google Play, une fois par saison.
    ('  { id: "gems_s", name: "Bourse de gemmes"',
     '  { id: "pass_elite", name: "Passe Élite", icon: "⭐", desc: "Tenue Sentinelle, puis une récompense de plus à chaque palier de la saison : plus de 1 400 💎", gems: 0 },\n'
     '  { id: "gems_s", name: "Bourse de gemmes"'),
    ('for (const p of P29.slice(1)) if (!(p.once && am(p.id)))',
     'for (const p of P29.slice(1)) if (!(p.once && am(p.id)) && !(p.id === "pass_elite" && elite29()))'),
    ('    } else if (id === "monthly")',
     '    } else if (id === "pass_elite") {\n      const q = pass29();\n      q.prem = q.s;\n    } else if (id === "monthly")'),
    # Tenues du passe.
    ('      earned: "Gagnée à la Chute du Refuge",\n    },\n  ],',
     '      earned: "Gagnée à la Chute du Refuge",\n    },\n'
     '    { id: "saison29", name: "Éclaireur de saison", icon: "🧭", gems: -1, jacket: 0x2f8f6a, cap: 0xffc93c, pants: 0x1f3b4d, earned: "Palier 30 du passe de saison" },\n'
     '    { id: "elite29", name: "Sentinelle", icon: "⭐", gems: -1, jacket: 0x23283a, cap: 0xffb000, pants: 0x14161f, earned: "Passe Élite" },\n'
     '  ],'),
    # Le passe et l'offre limitee suivent le profil commun aux deux cartes.
    ('tokens29:n.tokens29,', 'tokens29:n.tokens29,pass29:n.pass29,starterUntil29:n.starterUntil29,'),
    ('Array.isArray(t.tokens29)&&(n.tokens29=t.tokens29),',
     'Array.isArray(t.tokens29)&&(n.tokens29=t.tokens29),'
     't.pass29&&typeof t.pass29.s=="number"&&(n.pass29={...t.pass29,free:[...(t.pass29.free||[])],elite:[...(t.pass29.elite||[])]}),'
     't.starterUntil29&&(n.starterUntil29=t.starterUntil29),'),
    # Offre de bienvenue : 72 h a partir de sa premiere apparition.
    ('w.seen.push("offer:starter");\n  jt();', 'w.seen.push("offer:starter");\n  w.starterUntil29 = _s() + 72 * 36e5;\n  jt();'),
    ('<p class="muted">Offre unique · ${window.play29.price("starter")}</p>',
     '<p class="muted">Offre unique · 72 h seulement · ${window.play29.price("starter")}</p>'),
    ('return off29() || am("starter") ? "" : "<h3>Offre de bienvenue</h3>" + card29(P29[0]);',
     'return off29() || am("starter") || (w.starterUntil29 && _s() > w.starterUntil29) ? "" :\n'
     '    "<h3>Offre de bienvenue" + (w.starterUntil29 ? " · encore " + left29(w.starterUntil29 - _s()) : "") + "</h3>" + card29(P29[0]);'),
]

CSS = (
    '/*p212*/.tabs23 button{font-size:14px;letter-spacing:0}'
    '.pass29 .pay23,.elite29 .pay23{min-width:58px;font-size:14px}'
    '.pass29 section em,.elite29 section em{font-style:normal;opacity:.8}'
    '.badge23 .n29{position:relative;z-index:1;grid-area:1/1;font:800 17px/1 Cond,sans-serif;color:#fff;text-shadow:0 1px 2px #0008}'
    '.pass29 .elite29:not(:disabled),.elite29 .buy29:not(:disabled){background:linear-gradient(180deg,#ffd84a,#f5a623);color:#3b2410}'
    '.task23.elite29{border-color:#f5c04a}\n'
)


def patch(path: Path) -> str:
    text = path.read_text(encoding='utf-8')
    if MARK in text:
        return 'deja fait'
    if '/*p210*/' not in text:
        sys.exit(f'{path}: lancer d abord tools/patch210.py')
    for old, new in PATCHES:
        n = text.count(old)
        if n != 1:
            sys.exit(f'{path}: ancrage trouve {n} fois : {old[:70]!r}')
        text = text.replace(old, new)
    path.write_text(text, encoding='utf-8')
    return f'{len(PATCHES)} retouches'


def style(path: Path) -> str:
    text = path.read_text(encoding='utf-8')
    if '/*p212*/' in text:
        return 'deja fait'
    path.write_text(text.rstrip('\n') + '\n' + CSS, encoding='utf-8')
    return 'styles ajoutes'


if __name__ == '__main__':
    for folder in [ROOT / 'assets/public/assets', ROOT / 'normal']:
        p = next(folder.glob('index*.js'))
        print(p.relative_to(ROOT), patch(p))
    for p in [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']:
        print(p.relative_to(ROOT), style(p))
