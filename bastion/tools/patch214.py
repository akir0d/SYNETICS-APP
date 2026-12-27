#!/usr/bin/env python3
"""Lot 5 (2.14) : revenir chaque jour.

Missions de la semaine, série de jours, retour après une longue absence, album du survivant
(campagne, bestiaire, messages d'Iris), objectif suivant visible. Remplacements exacts dans les
deux éditions du moteur compilé, chaque ancre vérifiée unique. Idempotent : marqueur /*p214*/.
Doit passer après patch213.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p214*/'

MODULE = MARK + r'''
// Lot 5 : état commun aux deux camps (copié dans le profil), dans w.life29.
function life29(){
  let L=w.life29;
  if(!L||typeof L!=="object")L=w.life29={v:1};
  L.wk??={k:"",n:{},got:[],chest:0,coins:1500};
  L.st??={n:0,last:"",best:0,lost:0,lostAt:"",fix:""};
  L.al??={z:{},m:[],c:0,paid:[],p:{},boss:0};
  return L
}
const live29=()=>!xs&&!xu&&!prologue29&&!siegeRun20&&!rehearsal21&&!(typeof labSession!=="undefined"&&labSession);
function monday29(){const d=new Date(_s());d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return AU(d)}
function week29(){
  const L=life29(),k=monday29();
  if(L.wk.k!==k)L.wk={k,n:{},got:[],chest:0,coins:Math.max(1500,Math.round(dr()*8/100)*100)};
  return L.wk
}
function wk29(k,n=1){if(!live29()||!(n>0))return;const W=week29();W.n[k]=(W.n[k]||0)+n}
function defs29(){const W=week29();return [
  ["kills","skull",300,20,L29("Élimine § zombies","Kill § zombies")],
  ["nights","moon",5,20,L29("Tiens § nuits","Hold § nights")],
  ["quests","star",9,25,L29("Termine § défis du jour","Complete § daily challenges")],
  ["crates","cross",6,20,L29("Ouvre § caisses de secours la nuit","Open § supply crates at night")],
  ["brutes","claw",6,25,L29("Abats § brutes","Take down § brutes")],
  ["perfect","moon",2,30,L29("Réussis § nuits à trois étoiles","Earn three stars on § nights")],
  ["coins","coin",W.coins||1500,20,L29("Gagne § pièces","Earn § coins")]
]}
function wkReady29(){const W=week29();return defs29().filter(([k,,g])=>!W.got.includes(k)&&(W.n[k]||0)>=g).length+(W.got.length>=7&&!W.chest?1:0)}
function wkClaim29(k){const W=week29(),d=defs29().find(x=>x[0]===k);if(!d||W.got.includes(k)||(W.n[k]||0)<d[2])return 0;W.got.push(k);pts29(40);return d[3]}
function wkChest29(){const W=week29();if(W.got.length<7||W.chest)return 0;W.chest=1;gr(dr()*6,wu(),30);pts29(100);return 80}
function wkLeft29(){const d=new Date(_s());d.setHours(0,0,0,0);d.setDate(d.getDate()+((8-d.getDay())%7||7));return L29("Nouvelles missions dans ","New missions in ")+left29(d-_s())}
// Série de jours : un jour compte dès que le jeu est ouvert.
function days29(){
  const s=life29().st,today=bu();
  if(s.last===today)return;
  if(s.last===AU(new Date(_s()-864e5)))s.n++;
  else{if(s.n>=2){s.lost=s.n;s.lostAt=today}s.n=1}
  s.last=today;s.best=Math.max(s.best||0,s.n);
  const g=s.n===3?20:s.n===7?50:s.n===30?150:s.n>7&&s.n%7===0?30:0;
  if(g){to(g);Lt("🔥 "+L29("Série de "+s.n+" jours ! +"+g+" 💎","Streak: "+s.n+" days! +"+g+" 💎"))}
  else if(s.n>1)Lt("🔥 "+L29("Série de "+s.n+" jours","Streak: "+s.n+" days"));
  jt()
}
function fixable29(){const s=life29().st;return s.lost>s.n&&s.lostAt===bu()&&s.fix!==monday29()}
function fix29(){
  if(!fixable29())return Promise.resolve(!1);
  return G0("streak29",L29("ta série de jours","your day streak")).then(ok=>{
    if(!ok||!fixable29())return !1;
    const s=life29().st;s.n=s.lost+1;s.lost=0;s.fix=monday29();s.best=Math.max(s.best||0,s.n);jt();return !0
  })
}
// Album : bestiaire, messages d'Iris, carnet de campagne.
function zname29(k){return ({walker:L29("Rôdeur","Walker"),runner:L29("Sprinteur","Runner"),armored:L29("Blindé","Armored"),brute:L29("Brute","Brute"),elite:L29("Champion","Champion"),boss:L29("Le Colosse","The Colossus")})[k]}
function seen29(m){
  if(!live29())return;
  const z=life29().al.z,k=m.boss29?"boss":m.elite?"elite":m.brute?"brute":m.kind==="runner"?"runner":m.kind==="armored"?"armored":"walker";
  const first=!z[k];z[k]=(z[k]||0)+1;
  if(first)Lt("📖 "+L29("Album : nouvelle fiche · ","Album: new entry · ")+zname29(k))
}
function iris29(){
  if(!live29())return;
  const a=life29().al;a.c=(a.c||0)+1;
  if(a.m.length>=8||(a.m.length>0&&a.c<3))return;
  a.c=0;a.m.push(a.m.length);
  Lt("📻 "+L29("Message d’Iris retrouvé · ","Iris message found · ")+a.m.length+" / 8")
}
const IRIS29=[
  ["Jour 1. La radio grésille, mais elle marche. Si quelqu’un m’entend : le camp de la vallée tient debout.","Day 1. The radio crackles, but it works. If anyone can hear me: the valley camp is still standing."],
  ["Le Refuge est tombé en une nuit. On était trop nombreux derrière un seul mur. Ne refais pas notre erreur.","The Shelter fell in one night. Too many of us behind a single wall. Don't make our mistake."],
  ["Les sprinteurs détestent la lumière des projecteurs. Les brutes, elles, ne craignent rien.","Runners hate floodlights. Brutes fear nothing at all."],
  ["J’ai trouvé une carte de la ville dans une caisse. Les quartiers de l’est sont encore habités, je crois.","I found a city map in a crate. I think the eastern blocks are still inhabited."],
  ["Le Mutant n’est pas né comme ça. Il porte encore un badge de l’hôpital.","The Mutant wasn't born like that. It still wears a hospital badge."],
  ["Ce soir, quelqu’un a répondu sur la fréquence. Trois mots seulement : « Tenez bon, Bastion ».","Tonight someone answered on the frequency. Just three words: “Hold on, Bastion.”"],
  ["Les colosses suivent la horde comme des bergers. Abats-en un, et la meute hésite.","The colossi follow the horde like shepherds. Take one down and the pack hesitates."],
  ["Si tu lis ceci, c’est que tu as tout retrouvé. Merci d’avoir tenu. Le dernier bastion, c’est toi.","If you're reading this, you found everything. Thank you for holding on. The last bastion is you."]
];
function album29(){
  const a=life29().al,p=a.p||{},v=p.vallee,c=p.ville,z=a.z||{};
  let pro=!1;try{pro=localStorage.getItem("db.prologue29")==="1"}catch{}
  const row=(icon,name,val,max,note,desc="",show=!0)=>({icon,name,v:Math.min(val,max),max,ok:val>=max,note,desc,show});
  const killed=n=>n+L29(n>1?" éliminés":" éliminé",n>1?" killed":" killed");
  return [
    {id:"camp",gems:150,name:L29("Campagne","Campaign"),rows:[
      row("🏚️",L29("Prologue · Le Refuge","Prologue · The Shelter"),pro?1:0,1,pro?L29("Vu","Seen"):L29("Au premier lancement","On first launch")),
      row("🌾",L29("Chapitre 1 · La vallée","Chapter 1 · The valley"),v?v.o:0,v?v.t:51,(v?v.o:0)+" / "+(v?v.t:51)+L29(" objectifs"," objectives")),
      row("🏙️",L29("Chapitre 2 · La ville","Chapter 2 · The city"),c?c.o:0,c?c.t:1,c?c.o+" / "+c.t+L29(" objectifs"," objectives"):L29("À découvrir","Not visited yet")),
      row("🏰",L29("Le siège","The siege"),best20(),5,best20()+" / 5"+L29(" vagues"," waves")),
      row("💀",L29("Les colosses","The colossi"),a.boss|0,3,(a.boss|0)+" / 3"+L29(" abattus"," down"))]},
    {id:"zoo",gems:60,name:L29("Bestiaire","Bestiary"),rows:["walker","runner","armored","brute","elite","boss"].map(k=>row(["🧟","🏃","🛡️","💪","☣️","💀"][["walker","runner","armored","brute","elite","boss"].indexOf(k)],zname29(k),z[k]?1:0,1,z[k]?killed(z[k]):L29("Pas encore croisé","Not met yet"),z[k]?({walker:L29("Lent, mais toujours en nombre.","Slow, but always in numbers."),runner:L29("Rapide et fragile : vise-le en premier.","Fast and fragile: shoot it first."),armored:L29("Encaisse quatre fois plus de coups.","Takes four times as many hits."),brute:L29("Lourd, enragé, il défonce la palissade.","Heavy and furious, it smashes the wall."),elite:L29("Le Mutant, le Hurleur, le Cracheur : un par nuit.","The Mutant, the Howler, the Spitter: one per night."),boss:L29("Toutes les dix nuits. Il appelle la horde.","Every ten nights. It calls the horde.")})[k]:"",!1))},
    {id:"iris",gems:100,name:L29("Messages d’Iris","Iris’s messages"),rows:IRIS29.map((m,i)=>row("📻",L29("Message ","Message ")+(i+1),a.m.includes(i)?1:0,1,a.m.includes(i)?"":L29("Dans une caisse de secours…","In a supply crate…"),a.m.includes(i)?L29(m[0],m[1]):"",!1))}
  ]
}
function alReady29(){const a=life29().al;return album29().filter(pg=>!a.paid.includes(pg.id)&&pg.rows.every(r=>r.ok)).length}
function alCount29(){let n=0,t=0;for(const pg of album29())for(const r of pg.rows){t++;if(r.ok)n++}return [n,t]}
function albPay29(id){const a=life29().al,pg=album29().find(x=>x.id===id);if(!pg||a.paid.includes(id)||!pg.rows.every(r=>r.ok))return 0;a.paid.push(id);pts29(60);return pg.gems}
// Retour après au moins trois jours d'absence : un cadeau, puis une mission (tenir la nuit suivante).
let boot29=!0,back29v=0;
function back29tick(){
  let prev=0;try{prev=Number(localStorage.getItem("db.seen29"))||0;localStorage.setItem("db.seen29",String(_s()))}catch{}
  if(!boot29)return;boot29=!1;
  const L=life29();
  if(prev&&_s()-prev>=3*864e5&&_s()-(L.bk?.gift||0)>=7*864e5&&w.cycle){L.bk={gift:_s(),done:!1,days:Math.floor((_s()-prev)/864e5)};back29v=1;jt()}
}
function back29show(){
  if(!back29v||tt.modal.classList.contains("show")||tt.shop.classList.contains("show")||edition?.paused?.()||w.phase==="night")return;
  back29v=0;const L=life29(),c=dr()*3;
  to(30);gr(c,wu(),20);jt();
  fr(`<div class="modal-big">🎁</div><h2>${L29("Te revoilà !","Welcome back!")}</h2><p>${L29("Iris a mis ça de côté pendant tes "+L.bk.days+" jours d’absence.","Iris set this aside during your "+L.bk.days+" days away.")}</p><div class="modal-gain">+30 💎 · +${Ra(c)} <span class="coin"></span></div><p class="muted">${L29("Mission de retour : tiens la prochaine nuit pour un second coffre.","Comeback mission: hold the next night for a second chest.")}</p>`)
}
function back29night(){
  const L=life29();if(!L.bk||L.bk.done||!live29())return;
  L.bk.done=!0;const c=dr()*4;to(25);gr(c,wu(),24);
  Lt("🎁 "+L29("Mission de retour réussie : +25 💎 +","Comeback mission done: +25 💎 +")+Ra(c)+" 🪙")
}
function life29tick(){
  if(!live29())return;
  week29();days29();back29tick();back29show();
  const a=life29().al;a.p[ys]={o:Math.min(w.obj,nm.length),t:nm.length};a.boss=Math.max(a.boss|0,w.boss29|0)
}
'''

EDITION = MARK + r'''
 function view30w(){
  const W=week29(),L=life29(),s=L.st;
  let h='<div class="task23 '+(s.n>=3?'ready23':'')+'" data-native26><span class="badge23"><b class="n29">🔥</b></span><section><b>'+L29('Série : ','Streak: ')+s.n+L29(s.n>1?' jours':' jour',s.n>1?' days':' day')+'</b><em>'+L29('Joue chaque jour : bonus à 3, 7 et 30 jours, puis chaque semaine.','Play every day: bonus at 3, 7 and 30 days, then every week.')+'</em><small>'+L29('Record : ','Best: ')+Math.max(s.best||0,s.n)+'</small></section></div>';
  if(fixable29())h+='<button class="bonus23" data-j23="fix" data-id="0" data-native26>'+ad29()+'<span>'+L29('Rattraper ma série de '+s.lost+' jours','Restore my '+s.lost+'-day streak')+'</span></button><p data-native26>'+L29('Une fois par semaine, avec une pub, le jour même.','Once a week, with an ad, on the same day.')+'</p>';
  if(L.bk&&!L.bk.done)h+='<div class="task23 ready23" data-native26><span class="badge23"><b class="n29">🎁</b></span><section><b>'+L29('Mission de retour','Comeback mission')+'</b><em>'+L29('Tiens la prochaine nuit : +25 💎 et un coffre de pièces.','Hold the next night: +25 💎 and a coin chest.')+'</em></section></div>';
  h+=defs29().map(([k,key,goal,gems,text])=>{
    const v=Math.min(goal,W.n[k]|0),got=W.got.includes(k),ready=v>=goal,t=text.replace('§',Ra(goal));
    return '<div class="task23 '+(got?'got23':ready?'ready23':'')+'" data-native26>'+badge23(key)+'<section><b>'+t+'</b>'+track23(v,goal)+'<small>'+Ra(v)+' / '+Ra(goal)+' · +40 ⭐</small></section>'+pay23('wk',k,gems,got,ready,t)+'</div>'
  }).join('');
  h+='<button class="bonus23" data-j23="wkc" data-id="0" data-native26 '+(W.got.length>=7&&!W.chest?'':'disabled')+'>'+icon(W.chest?'ok':'star')+'<span>'+(W.chest?L29('Coffre de la semaine reçu','Weekly chest received'):L29('Coffre de la semaine · ','Weekly chest · ')+W.got.length+' / 7')+'</span>'+(W.chest?'':'+80'+icon('gem'))+'</button>';
  return h+'<p data-native26>'+L29('Les missions changent chaque lundi et comptent dans les deux camps. Le coffre donne aussi des pièces et 100 ⭐.','Missions change every Monday and count in both camps. The chest also gives coins and 100 ⭐.')+'</p>'
 }
 function view30a(){
  const paid=life29().al.paid;
  let h='<p data-native26>'+L29('Complète une page pour gagner sa prime.','Complete a page to earn its reward.')+'</p>';
  for(const pg of album29()){
   const n=pg.rows.filter(r=>r.ok).length,ok=n===pg.rows.length,got=paid.includes(pg.id);
   h+='<h3 class="page29" data-native26>'+pg.name+' · '+n+' / '+pg.rows.length+'</h3>';
   h+=pg.rows.map(r=>'<div class="task23 '+(r.ok?'got23':'')+'" data-native26><span class="badge23"><b class="n29">'+(r.ok||r.show?r.icon:'?')+'</b></span><section><b>'+(r.ok||r.show?r.name:'???')+'</b>'+(r.desc?'<em>'+r.desc+'</em>':'')+(r.max>1?track23(r.v,r.max):'')+(r.note?'<small>'+r.note+'</small>':'')+'</section></div>').join('');
   h+='<button class="bonus23" data-j23="alb" data-id="'+pg.id+'" data-native26 '+(ok&&!got?'':'disabled')+'>'+icon(got?'ok':'star')+'<span>'+(got?L29('Prime reçue','Reward received'):L29('Prime de la page','Page reward'))+'</span>'+(got?'':'+'+pg.gems+icon('gem'))+'</button>'
  }
  return h
 }
'''

CSS_ADD = '\n' + MARK + r'''
.tabs23{flex-wrap:wrap}
.tabs23 button{flex:1 0 30%;min-height:36px;font-size:15px}
.page29{margin:14px 2px 6px;font:800 17px/1.1 Cond,sans-serif;text-transform:uppercase;color:#ffd46f;letter-spacing:.04em}
.objective .ot small.next29{opacity:.72;font-weight:600}
'''

PATCHES = [
    ("function P0() {", MODULE + "\nfunction P0() {"),
    # Traduction : un bloc marqué data-native26 protège aussi les textes de ses enfants.
    ("if(!node.parentElement||node.parentElement.matches('script,style,noscript,svg,[data-native26]'))return;",
     "if(!node.parentElement||node.parentElement.matches('script,style,noscript,svg,[data-native26]')||node.parentElement.closest('[data-native26]'))return;"),
    ("tick29(), ask29(), we29(),", "tick29(), ask29(), we29(), life29tick(),"),
    ("t.starterUntil29&&(n.starterUntil29=t.starterUntil29),",
     "t.starterUntil29&&(n.starterUntil29=t.starterUntil29),t.life29&&typeof t.life29==\"object\"&&(n.life29=JSON.parse(JSON.stringify(t.life29))),"),
    ("starterUntil29:n.starterUntil29,", "starterUntil29:n.starterUntil29,life29:n.life29,"),
    ("    hunter: 1,\n  },\n  DU = 20,", "    hunter: 1,\n    streak29: 1,\n  },\n  DU = 20,"),
    ("function pv(n) {\n  ((w.coins += n),", "function pv(n) {\n  (wk29(\"coins\",n),(w.coins += n),"),
    ("    (NW(`+${Ra(n)}`),\n    (w.coins += n),", "    (NW(`+${Ra(n)}`),wk29(\"coins\",n),\n    (w.coins += n),"),
    # Objectif suivant, sous l'objectif en cours.
    ("    const e = document.createElement(\"small\");\n    ((e.textContent = Jo(t.goal)), tt.objText.appendChild(e));\n  }",
     "    const e = document.createElement(\"small\");\n    ((e.textContent = Jo(t.goal)), tt.objText.appendChild(e));\n  } else if (!t) {\n    const x = nm[w.obj + 1];\n    if (x) { const e = document.createElement(\"small\"); e.className = \"next29\"; e.textContent = L29(\"Ensuite : \", \"Next: \") + Kf(x.icon) + \" \" + language26.translate(Jo(x.text)); tt.objText.appendChild(e); }\n  }"),
    # Compteurs : éliminations, caisses, aube, défis du jour.
    ("   juice29(mob);", "   juice29(mob);seen29(mob);wk29('kills',1);if(mob.brute)wk29('brutes',1);"),
    ("   r.found++;w.stats.aid23++;", "   r.found++;w.stats.aid23++;wk29('crates',1);iris29();"),
    ("radio.record=Math.max(radio.record,r.score);if(stars===3)radio.perfect++;",
     "radio.record=Math.max(radio.record,r.score);if(stars===3){radio.perfect++;wk29('perfect',1)}wk29('nights',1);back29night();"),
    ("   if(kind==='claim'||kind==='bonus')pts29(kind==='claim'?20:30);",
     "   if(kind==='claim')wk29('quests',1);\n   if(kind==='claim'||kind==='bonus')pts29(kind==='claim'?20:30);"),
    # Journal : onglets Semaine et Album.
    (" function view23(){", EDITION + "\n function view23(){"),
    ("const labels=['Défis','Succès','Tenues','Saison'],head=['Défis du jour','Succès permanents','Jours de relève','Passe de saison'];",
     "const labels=['Défis','Succès','Tenues','Saison',L29('Semaine','Week'),'Album'],head=['Défis du jour','Succès permanents','Jours de relève','Passe de saison',L29('Missions de la semaine','Weekly missions'),L29('Album du survivant','Survivor’s album')];"),
    ("'Palier '+tier29()+' / 30'];", "'Palier '+tier29()+' / 30',week29().got.length+' / 7 missions',alCount29().join(' / ')+L29(' fiches',' entries')];"),
    ("labels.map((l,i)=>'<button data-j23=\"tab\"", "[0,4,3,1,2,5].map(i=>[labels[i],i]).map(([l,i])=>'<button data-j23=\"tab\""),
    ("(i===3&&ready29())?'<i></i>':''", "(i===3&&ready29())||(i===4&&wkReady29()+Number(fixable29()))||(i===5&&alReady29())?'<i></i>':''"),
    ("\"Saison \"+season29().n+\" · fin dans \"+left29(season29().end-_s())][tab23]",
     "\"Saison \"+season29().n+\" · fin dans \"+left29(season29().end-_s()),wkLeft29(),L29('Une prime par page complète','A reward for each full page')][tab23]"),
    ("if(tab23===3){h+=view29()}else if(tab23===0){", "if(tab23===4){h+=view30w()}else if(tab23===5){h+=view30a()}else if(tab23===3){h+=view29()}else if(tab23===0){"),
    ("   }else if(kind==='elite'){",
     "   }else if(kind==='wk'){\n    gems=wkClaim29(id);if(!gems)return;message23=L29('Mission réussie','Mission complete')\n"
     "   }else if(kind==='wkc'){\n    gems=wkChest29();if(!gems)return;message23=L29('Coffre de la semaine','Weekly chest')\n"
     "   }else if(kind==='alb'){\n    gems=albPay29(id);if(!gems)return;message23=L29('Page complète !','Page complete!')\n"
     "   }else if(kind==='fix'){\n    fix29().then(ok=>{if(ok)message23=L29('Série rattrapée !','Streak restored!');if(page==='journal23'&&!dialog.hidden)refresh23()});return\n"
     "   }else if(kind==='elite'){"),
    ("+available23()+ready29()", "+available23()+ready29()+wkReady29()+alReady29()"),
    ("available23()>0||ready29()>0;", "available23()>0||ready29()>0||wkReady29()>0||alReady29()>0;"),
]


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p213*/' not in s:
            sys.exit(f'{path}: patch213 absent')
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
