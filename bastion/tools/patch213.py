#!/usr/bin/env python3
"""Lot 4 (2.13) : atouts de nuit, sensations de combat, boss de chapitre, arsenal élargi.

Remplacements exacts dans les deux éditions du moteur compilé (test et Play Store), chaque
ancre vérifiée unique. Idempotent : marqueur /*p213*/. Doit passer après patch212.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p213*/'

# ---------------------------------------------------------------- portée du module
MODULE = MARK + r'''
// Lot 4 : ralenti / arrêt sur image (échelle du temps de simulation), vibrations, série d'éliminations.
let ts29v=1,ts29t=0,hurt29t=0,streak29t=0;
function ts29(){if(ts29v<1&&performance.now()>=ts29t)ts29v=1;return ts29v}
function slow29(scale,secs){if(edition?.calm?.())return;const now=performance.now();if(ts29v<1&&now<ts29t){ts29v=Math.min(ts29v,scale);ts29t=Math.max(ts29t,now+secs*1e3)}else{ts29v=scale;ts29t=now+secs*1e3}}
function buzz29(ms){try{window.play29?.buzz?.(ms)}catch{}}
function hurt29(){const t=performance.now();if(t-hurt29t>450){hurt29t=t;buzz29(18)}}
function juice29(m){if(m.boss29)return;if(m.brute){slow29(.3,.55);buzz29(45)}else if(m.elite){slow29(.05,.08);buzz29(30)}}
function streak29(n){
  let el=document.getElementById('streak29');
  if(!el){el=document.createElement('div');el.id='streak29';el.setAttribute('data-native26','');el.innerHTML='<small></small><b></b>';document.body.append(el)}
  clearTimeout(streak29t);
  if(n<3){el.classList.remove('on');return}
  el.querySelector('small').textContent=n>=20?L29('INARRÊTABLE','UNSTOPPABLE'):n>=10?L29('CARNAGE','CARNAGE'):L29('SÉRIE','STREAK');
  el.querySelector('b').textContent='×'+n;
  el.className='on'+(n>=20?' t3':n>=10?' t2':'');
  void el.offsetWidth;el.classList.add('pop');
  if(n%10===0){slow29(.05,.09);buzz29(50)}
  streak29t=setTimeout(()=>el.classList.remove('on','pop'),2600)
}
function banner29(top,line){
  let el=document.getElementById('banner29');
  if(!el){el=document.createElement('div');el.id='banner29';el.setAttribute('data-native26','');el.innerHTML='<small></small><b></b>';document.body.append(el)}
  el.querySelector('small').textContent=top;el.querySelector('b').textContent=line;
  el.classList.remove('on');void el.offsetWidth;el.classList.add('on')
}
function guns29(){
  return {
    assault:Oo(N(I(.075,.12,.3,0x4a4f55,0,-.04,-.13),S(.08,.1,.28,0x2a2f35,0,0,.1),I(.05,.16,.07,0x1d2126,0,-.12,.11),Hu(.021,.42,0x22262a,0,.012,.44),I(.04,.04,.12,0xffc469,0,.07,.04))),
    flamer:Oo(N(I(.08,.13,.28,0x7b3a24,0,-.05,-.12),S(.11,.11,.24,0x39424a,0,0,.1),Hu(.05,.26,0xd84a22,0,-.09,.04),Hu(.032,.38,0x2f3337,0,.012,.42),S(.065,.065,.065,0xffa040,0,.012,.62))),
    sniper:Oo(N(I(.07,.12,.34,0x5a3a22,0,-.04,-.15),S(.07,.09,.3,0x26303a,0,0,.1),Hu(.018,.66,0x1d2329,0,.012,.56),Hu(.03,.22,0x101418,0,.09,.12),S(.035,.035,.035,0x7fd7ff,0,.09,.24)))
  }
}
'''

# ---------------------------------------------------------------- portée de l'édition
EDITION = MARK + r'''
 // Atouts de nuit : un choix parmi trois au début de chaque vague, jusqu'à l'aube.
 function perkList29(){return {
  rate:['⚡',L29('Gâchette folle','Hair trigger'),L29('Cadence de tir +25 %','Fire rate +25%'),1],
  dmg:['💥',L29('Munitions lourdes','Heavy rounds'),L29('Dégâts +30 %','Damage +30%'),1],
  range:['🔭',L29('Lunette','Scope'),L29('Portée +20 %','Range +20%'),1],
  crit:['🎯',L29('Œil de lynx','Eagle eye'),L29('+15 % de coups critiques (×2)','+15% critical hits (×2)'),1],
  dash:['👟',L29('Éclaireur','Scout'),L29('Déplacement +34 %','Movement +34%'),0],
  bounty:['💰',L29('Prime de terrain','Field bounty'),L29('+2 pièces par zombie éliminé','+2 coins per zombie killed'),0],
  guard:['🛡️',L29('Gilet renforcé','Armored vest'),L29('Soins complets, dégâts subis −50 %','Full heal, damage taken −50%'),0],
  vamp:['❤️',L29('Sang-froid','Cold blood'),L29('+3 PV par zombie éliminé','+3 HP per zombie killed'),0]
 }}
 function mod29(k){
  const p=!xs&&isNight()?radio.watch?.perks29:null;
  const c=p?p.filter(x=>x===k).length:0;
  return k==='rate'?Math.pow(.8,c):k==='dmg'?Math.pow(1.3,c):k==='range'?Math.pow(1.2,c):k==='crit'?.15*c:1
 }
 const evo29=lvl=>lvl>=Ds-1;
 function offer29(){
  const r=radio.watch,list=perkList29(),own=r.perks29||[];
  const pool=Object.keys(list).filter(k=>list[k][3]||!own.includes(k));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  r.offer29=pool.slice(0,3)
 }
 function perkPage29(){
  const r=radio.watch,list=perkList29();
  if(!r)return '';
  if(!r.offer29)offer29();
  const own=(r.perks29||[]).map(k=>list[k]?.[0]||'').join(' ');
  return '<div data-native26><h3>'+L29('Vague ','Wave ')+((r.round29??0)+1)+' / 3 · '+L29('choisis un atout','pick a perk')+'</h3><p>'+L29('Il dure jusqu’à l’aube. Cadence, dégâts, portée et critiques se cumulent.','It lasts until dawn. Fire rate, damage, range and crits stack.')+'</p>'+
   r.offer29.map((k,i)=>'<button data-cmd="p29'+'abc'[i]+'" class="row perk29"><i>'+list[k][0]+'</i><span>'+list[k][1]+'<small>'+list[k][2]+'</small></span><b>'+icon('arrow')+'</b></button>').join('')+
   (own?'<p class="own29">'+L29('Atouts actifs : ','Active perks: ')+own+'</p>':'')+'</div>'
 }
 function pick29(i){
  const r=radio.watch;if(page!=='perk29'||!r?.offer29)return;
  const k=r.offer29[i];if(!k)return;
  (r.perks29??=[]).push(k);r.n29=(r.round29??0)+1;r.offer29=null;
  if(k==='guard')Y.hp=Y.maxHp;
  const p=perkList29()[k];
  resume();Lt(p[0]+' '+p[1]+' · '+L29('jusqu’à l’aube','until dawn'));
  vs(520,.12,'triangle',.12);vs(780,.16,'triangle',.12,.08);buzz29(20)
 }
 // Boss de chapitre : toutes les dix nuits, le Colosse, jusqu'à ce qu'il tombe.
 let bossRef29=null;
 const bossBar29=document.createElement('div');bossBar29.id='boss29';bossBar29.hidden=true;bossBar29.setAttribute('data-native26','');
 bossBar29.innerHTML='<b></b><i><u></u></i>';document.body.appendChild(bossBar29);
 const chapter29=()=>(w.boss29|0)+1;
 const bossNight29=()=>!xs&&!siegeRun20&&!prologue29&&isNight()&&w.day>=chapter29()*10;
 function mark29(m,max){m.boss29=true;m.max29=max;m.elite=false;m.root.scale.setScalar(2.5);m.speed=.85;m.gear.visible=true}
 function summon29(m,n,kind){
  const p=m.root.position;
  for(let j=0;j<n;j++){const a=j/n*Math.PI*2+Math.random()*.4;An.spawnAt(p.x+Math.cos(a)*2.6,p.z+Math.sin(a)*2.6,kind,true)}
 }
 function bossDown29(m){
  const r=radio.watch,ch=chapter29();
  w.boss29=ch;if(r?.boss29)r.boss29.done=true;
  const coins=Math.round(dr()*(8+2*ch)),gems=15+5*ch;
  gr(coins,wu(),30);to(gems);pts29(60);if(r)r.score+=2000;
  slow29(.22,1.3);an=Math.max(an,.35);buzz29(260);Ts();
  banner29(L29('Colosse abattu !','Colossus down!'),L29('Coffre du chapitre '+ch+' : +','Chapter '+ch+' chest: +')+Ra(coins)+' 🪙  +'+gems+' 💎');
  jt()
 }
 function bossTick29(){
  const r=radio.watch;
  let m=bossRef29;
  if(m&&(!m.boss29||m.state==='hidden'))m=bossRef29=null;
  if(m&&m.state==='dying'){bossDown29(m);m=bossRef29=null}
  if(!m&&r?.boss29&&!r.boss29.done&&bossNight29()){
    const old=An.zs.find(z=>z.brute&&!z.day&&(z.state==='walking'||z.state==='rising')&&z.hp>An.hpPerZombie*7*1.5);
    if(old){mark29(old,r.boss29.max);m=bossRef29=old}
  }
  if(!m&&r&&!r.boss29&&bossNight29()&&An.plan22&&w.phaseT>=An.plan22.times[1]&&An.alive<An.maxAlive){
    const mob=An.free('brute');
    if(mob&&An.spawn(mob,Y.position,'brute')!==false){
      const ch=chapter29(),max=Math.max(150,Math.round(An.hpPerZombie*7*(10+4*ch)));
      mob.hp=max;mark29(mob,max);m=bossRef29=mob;r.boss29={max,phase:1};
      banner29(L29('Chapitre '+ch,'Chapter '+ch),L29('Le Colosse arrive !','The Colossus is coming!'));
      an=Math.max(an,.3);buzz29(150);vs(70,.8,'sawtooth',.2);vs(52,.9,'square',.12,.2)
    }
  }
  bossBar29.hidden=!m;
  if(!m||!r?.boss29)return;
  const f=Math.max(0,Math.min(1,m.hp/m.max29)),st=r.boss29;
  if(f<.66&&st.phase<2){st.phase=2;m.speed=1.45;summon29(m,4,'runner');an=Math.max(an,.25);buzz29(120);banner29(L29('Phase 2','Phase 2'),L29('Le Colosse enrage !','The Colossus is enraged!'));vs(90,.6,'sawtooth',.18)}
  if(f<.33&&st.phase<3){st.phase=3;m.speed=1.9;summon29(m,6,'walker');an=Math.max(an,.3);buzz29(160);banner29(L29('Phase 3','Phase 3'),L29('Il appelle la horde !','It calls the horde!'));vs(60,.8,'sawtooth',.2)}
  bossBar29.firstChild.textContent=L29('LE COLOSSE · CHAPITRE ','THE COLOSSUS · CHAPTER ')+chapter29()+' · '+L29('PHASE ','PHASE ')+st.phase+'/3';
  bossBar29.lastChild.firstChild.style.width=(f*100).toFixed(1)+'%'
 }
 function night29(){
  bossTick29();
  const r=radio.watch,plan=An.plan22;
  if(xs||!r||!plan||!isNight()||siegeRun20||prologue29||w.day<2||!dialog.hidden||!cover.hidden||Ev())return;
  const t=w.phaseT,k=t>=plan.times[2]?2:t>=plan.times[1]?1:t>=Math.max(0,plan.times[0]-.6)?0:-1;
  if(k<0||k<(r.n29|0))return;
  r.round29=k;open('perk29');
  vs(440,.14,'triangle',.1);vs(660,.18,'triangle',.1,.09)
 }
'''

CSS_ADD = '\n' + MARK + r'''
.perk29{display:grid!important;grid-template-columns:42px 1fr auto;align-items:center;gap:10px;min-height:66px;text-align:left}
.perk29>i{font-style:normal;font-size:27px;line-height:1;text-align:center}
.perk29 span{display:flex;flex-direction:column;gap:3px;font-weight:800}
.perk29 small{font-weight:600;font-size:13px;opacity:.86}
.own29{margin-top:8px;font-size:15px;opacity:.9}
.evo29{color:#ffd46f;font-weight:700}
#boss29{position:fixed;z-index:8;left:50%;transform:translateX(-50%);bottom:calc(var(--safe-bottom,0px) + 150px);width:min(80vw,380px);pointer-events:none;text-align:center;color:#fff;font:800 13px/1.1 Cond,Barlow,sans-serif;letter-spacing:.06em;text-shadow:0 1px 2px #000a}
#boss29[hidden]{display:none}
#boss29 i{display:block;margin-top:4px;height:12px;border-radius:7px;background:#1b0d0dcc;border:2px solid #fff;overflow:hidden;box-shadow:0 2px 6px #0007}
#boss29 u{display:block;height:100%;width:100%;background:linear-gradient(180deg,#ff6b4a,#c8201a);transition:width .15s}
#streak29{position:fixed;z-index:8;right:calc(var(--safe-right,0px) + 12px);top:calc(var(--safe-top,0px) + 196px);pointer-events:none;text-align:right;color:#ffe39a;opacity:0;transform:scale(.8);transition:opacity .25s,transform .25s;text-shadow:0 2px 3px #000b}
#streak29.on{opacity:1;transform:scale(1)}
#streak29.pop{animation:pop29 .28s ease-out}
#streak29 small{display:block;font:800 12px/1 Cond,Barlow,sans-serif;letter-spacing:.12em}
#streak29 b{display:block;font:900 38px/1 Cond,Barlow,sans-serif}
#streak29.t2{color:#ff9c4a}#streak29.t3{color:#ff5a4a}
@keyframes pop29{0%{transform:scale(1.45)}100%{transform:scale(1)}}
#banner29{position:fixed;z-index:8;left:50%;top:41%;transform:translate(-50%,-50%);pointer-events:none;text-align:center;color:#fff;opacity:0;width:92vw;text-shadow:0 2px 4px #000c}
#banner29.on{animation:banner29 2.8s ease-out forwards}
#banner29 small{display:block;font:800 16px/1 Cond,Barlow,sans-serif;letter-spacing:.18em;color:#ffd46f;text-transform:uppercase}
#banner29 b{display:block;margin-top:6px;font:900 26px/1.1 Cond,Barlow,sans-serif}
@keyframes banner29{0%{opacity:0;transform:translate(-50%,-50%) scale(1.3)}10%{opacity:1;transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0}}
'''

ART = {
    'assault': '<path fill="#5b4636" d="M6 34L44 29 50 44 14 55 6 51Z"/><path fill="#465866" d="M44 24H132V42H44Z"/><path fill="#2d3a44" d="M86 42H102L110 64 93 66Z"/><path fill="#c9823c" d="M132 27H170V39H132Z"/><path fill="#728e96" d="M170 30H214V35H170Z"/><path fill="#d3edee" d="M58 14H104V24H58Z"/><path fill="#ffc469" d="M48 27H128V31H48Z"/><path d="M138 28V38M146 28V38M154 28V38M162 28V38"/>',
    'flamer': '<path fill="#7b3a24" d="M6 36L46 30 50 46 12 56 6 52Z"/><path fill="#39424a" d="M46 24H140V42H46Z"/><path fill="#e0592b" d="M62 44H124A10 10 0 0 1 124 64H62A10 10 0 0 1 62 44Z"/><path fill="#2f3337" d="M140 28H194V38H140Z"/><path fill="#ffb347" d="M194 24H210V42H194Z"/><path fill="#ffd36a" d="M210 27Q222 33 210 39Z"/><path fill="#a7bac5" d="M52 26H134V31H52Z"/><path d="M150 28V38M160 28V38M170 28V38M180 28V38"/>',
    'sniper': '<path fill="#5a3a22" d="M4 34L52 30 60 44 40 46 30 58 12 58 8 48 4 46Z"/><path fill="#26303a" d="M52 27H120V42H52Z"/><path fill="#1d2329" d="M120 31H208V36H120Z"/><path fill="#101418" d="M62 11H116V22H62Z"/><path fill="#7fd7ff" d="M112 12H120V21H112Z"/><path fill="#435c5d" d="M76 22H84V27H76ZM96 22H104V27H96Z"/><path fill="#c9d6dc" d="M56 29H116V33H56Z"/><path d="M150 36L142 56M150 36L160 56"/><path fill="#8aa0a8" d="M206 28H218V39H206Z"/>',
}

WEAPONS = '''      targets:3, prize:true,
    },
    {
      id: "assault",
      name: "Fusil d’assaut",
      icon: "⚙️",
      desc: "Rafales très rapides, idéal contre les coureurs",
      coins: 14e3,
      gems: 220,
      range: (n) => 10 + 0.4 * n,
      interval: (n) => 0.2 - 0.008 * n,
      damage: (n) => 0.9 + 0.45 * n,
      targets: 1,
    },
    {
      id: "flamer",
      name: "Lance-flammes",
      icon: "🔥",
      desc: "Cône de flammes à courte portée",
      coins: 3e4,
      gems: 400,
      range: (n) => 5 + 0.2 * n,
      interval: (n) => 0.28 - 0.008 * n,
      damage: (n) => 0.6 + 0.25 * n,
      targets: 6,
    },
    {
      id: "sniper",
      name: "Fusil de précision",
      icon: "🎯",
      desc: "Tir lourd qui traverse toute une ligne",
      coins: 5e4,
      gems: 600,
      range: (n) => 20 + 0.6 * n,
      interval: (n) => 1.2 - 0.035 * n,
      damage: (n) => 6 + 2.2 * n,
      targets: 4,
    },
  ],'''

SALVO_SOUND_OLD = "   if(id!=='rifle'&&score20.cue("
SALVO_SOUND_NEW = "   if(!['rifle','assault','flamer','sniper'].includes(id)&&score20.cue("

PATCHES = [
    # Portée du module : fonctions communes.
    ("function best20(){", MODULE + "\nfunction best20(){"),
    # Ralenti / arrêt sur image : la simulation avance moins vite pendant un instant.
    ("const n = Math.min(0.15, mm.getDelta()),", "const n = Math.min(0.15, mm.getDelta())*ts29(),"),
    # Vibration courte quand le joueur est touché.
    ("(Y.hurtFlash = 1),", "(Y.hurtFlash = 1),hurt29(),"),
    # Atouts : portée et cadence de l'arme du joueur.
    ("    i = e.range(s),\n    o = edition?.focused(n,i)", "    i = e.range(s)*(edition?.mod29?.(\"range\")??1),\n    o = edition?.focused(n,i)"),
    ("    d3 = e.interval(s);", "    d3 = e.interval(s)*(edition?.mod29?.(\"rate\")??1);"),
    # Arsenal : trois armes de plus, coûts d'amélioration et niveau d'armurerie requis.
    ("      targets:3, prize:true,\n    },\n  ],", WEAPONS),
    ("const RI = { tesla:1200, rifle: 300, shotgun: 900, crossbow: 1500 };", "const RI = { tesla:1200, rifle: 300, shotgun: 900, crossbow: 1500, assault: 1300, flamer: 1800, sniper: 2400 };"),
    ("lS = { rifle: 1, shotgun: 3, crossbow: 5 };", "lS = { rifle: 1, shotgun: 3, crossbow: 5, assault: 4, flamer: 6, sniper: 8 };"),
    ("const tracer15={rifle:0xffe6ac,precise:0xff8e29,shotgun:0xffb547,crossbow:0x84ff91,tesla:0x56faff};",
     "const tracer15={rifle:0xffe6ac,precise:0xff8e29,shotgun:0xffb547,crossbow:0x84ff91,tesla:0x56faff,assault:0xfff0b8,flamer:0xff7a2a,sniper:0xbfe8ff};"),
    ("i||weapon==='precise'?.14:.09", "i||weapon==='precise'||weapon==='sniper'?.14:.09"),
    ("(this.guns = { tesla:coil15, rifle: p, shotgun: g, crossbow: x }));", "(this.guns = { tesla:coil15, rifle: p, shotgun: g, crossbow: x, ...guns29() }));"),
    ("    for (const M of [p, g, x, coil15])", "    for (const M of Object.values(this.guns))"),
    # Le Colosse redevient un zombie ordinaire quand son modèle est réutilisé.
    ("  arise(t, e) {\n    t.elite=false;", "  arise(t, e) {\n    t.elite=false;t.boss29=false;"),
    # Évolution au niveau maximum (toast d'amélioration).
    ("(Lt(`${l.icon} ${l.name} niveau ${r + 1} !`),", "(Lt(r + 1 >= Ds ? `★ ${l.name} évolue : dégâts +25 % !` : `${l.icon} ${l.name} niveau ${r + 1} !`),"),
    # Tir (édition) : atouts, évolution, comportements des nouvelles armes.
    ("const id=arm.id,hero=Y.position,base=arm.damage(lvl),range=arm.range(lvl),p=target.root.position;",
     "const id=arm.id,hero=Y.position,evo=evo29(lvl),base=arm.damage(lvl)*mod29('dmg')*(evo?1.25:1),range=arm.range(lvl)*mod29('range'),p=target.root.position,tg=arm.targets+(evo&&arm.targets>1?1:0);"),
    ("w.rifleShots=rifleShots=(rifleShots+1)%4;critical=rifleShots===0", "w.rifleShots=rifleShots=(rifleShots+1)%(evo?3:4);critical=rifleShots===0"),
    ("for(let j=1;j<arm.targets;j++){", "for(let j=1;j<tg;j++){"),
    ("if(id==='shotgun'?side<=front*.78+.23:side<.72)pool.push(m)", "if(id==='shotgun'||id==='flamer'?side<=front*(id==='flamer'?1.05:.78)+.23:side<.72)pool.push(m)"),
    ("list.push(...pool.slice(0,arm.targets-1));", "list.push(...pool.slice(0,tg-1));"),
    ("if(id==='crossbow')list.sort(", "if(id==='crossbow'||id==='sniper')list.sort("),
    ("   let origin=muzzle;\n   const history=radio.watch;", "   if(!critical&&Math.random()<mod29('crit'))critical=true;\n   let origin=muzzle;\n   const history=radio.watch;"),
    ("     if(history&&killed)history.direct=(history.direct||0)+1;",
     "     if(history&&killed)history.direct=(history.direct||0)+1;\n     if(id==='flamer'&&!cfg.calm)_e.burst(pos.clone().setY(.9),[0xff7a1a,0xffc23a,0xff4010],4,{speed:2,up:2.6,size:.16,life:.4,gravity:-.5});"),
    ("if(id==='tesla'||id==='crossbow')origin=pos.clone().setY(1.1)", "if(id==='tesla'||id==='crossbow'||id==='sniper')origin=pos.clone().setY(1.1)"),
    (SALVO_SOUND_OLD, SALVO_SOUND_NEW),
    ("   else L8();\n   if(marked&&!eligible(marked))unmark()",
     "   else if(id==='flamer'){t0(.16,.22,420,.6);vs(95,.2,'sawtooth',.06,0,30)}\n   else if(id==='sniper'){an=Math.max(an,.06);vs(160,.28,'sawtooth',.16,0,40);t0(.12,.35,1800,.7)}\n   else L8();\n   if(marked&&!eligible(marked))unmark()"),
    # Arsenal (édition) : vignettes, couleurs, dessins, évolution.
    ("['Fusil','Pompe','Arbalète','Tesla'][k]", "['Fusil','Pompe','Arbalète','Tesla','Assaut','Flammes','Précision'][k]"),
    ("   tesla:['#66f8ec','Réaction en chaîne',",
     "   assault:['#d8c27e','Rafale','Tire très vite : idéal contre les coureurs. Reste en mouvement et arrose la horde.'],\n"
     "   flamer:['#ff8a4a','Embrasement','Un cône de flammes touche jusqu’à six zombies proches. Laisse-les venir à toi, puis recule.'],\n"
     "   sniper:['#8fd3ff','Perce-ligne','Un tir lourd traverse jusqu’à quatre zombies alignés, de très loin. Vise les brutes.'],\n"
     "   tesla:['#66f8ec','Réaction en chaîne',"),
    (" tesla:'<path fill=\"#d7783f\"",
     "".join(" %s:'%s',\n" % (k, v) for k, v in ART.items()) + " tesla:'<path fill=\"#d7783f\""),
    ("(own?'NIV. '+(level+1):'À DÉBLOQUER')", "(own?(evo29(level)?'ÉVOLUÉE ★':'NIV. '+(level+1)):'À DÉBLOQUER')"),
    ("'<p>'+tip+'</p>'+(own?", "'<p>'+tip+'</p>'+'<p class=\"evo29\" data-native26>'+(evo29(level)&&own?L29('★ Évolution active : dégâts +25 %'+(a.targets>1?', une cible de plus':'')+'.','★ Evolved: damage +25%'+(a.targets>1?', one more target':'')+'.'):L29('★ Au niveau '+Ds+', l’arme évolue : dégâts +25 %'+(a.targets>1?', une cible de plus':'')+'.','★ At level '+Ds+' the weapon evolves: damage +25%'+(a.targets>1?', one more target':'')+'.'))+'</p>'+(own?"),
    # Atouts : les bonus de la radio comptent aussi quand l'atout de nuit est choisi.
    ("const perk=k=>radio.active===k&&radio.seconds>0;", "const perk=k=>(radio.active===k&&radio.seconds>0)||!!(!xs&&isNight()&&radio.watch?.perks29?.includes(k));"),
    # Page de choix (titre, contenu, pas de fermeture sans choix).
    ("bonus20:'Renforts',", "bonus20:'Renforts',perk29:'Atout de nuit',"),
    ("   if(kind==='journal23'){n7();sync23();html+=view23()}", "   if(kind==='journal23'){n7();sync23();html+=view23()}\n   if(kind==='perk29')html+=perkPage29();"),
    ("   if(siegeRun20&&['bonus20','result20','ready20'].includes(kind))book.querySelector('.cross').remove();",
     "   if(siegeRun20&&['bonus20','result20','ready20'].includes(kind))book.querySelector('.cross').remove();\n   if(kind==='perk29')book.querySelector('.cross')?.remove();"),
    ("  if(siegeRun20&&['bonus20','result20','ready20'].includes(page))return true;",
     "  if(siegeRun20&&['bonus20','result20','ready20'].includes(page))return true;\n  if(page==='perk29'&&!dialog.hidden)return true;"),
    ("   case 'equip15':equip15();return;", "   case 'p29a':case 'p29b':case 'p29c':pick29('abc'.indexOf(cmd[3]));return;\n   case 'equip15':equip15();return;"),
    # Fonctions de l'édition, tick, élimination, aube.
    (" function checkpoint(){", EDITION + "\n function checkpoint(){"),
    ("   fieldTick(dt);supplyTick();coach21(dt);", "   fieldTick(dt);supplyTick();coach21(dt);night29();"),
    ("   if(xs)return;\n   charge(1,true);\n   const r=radio.watch;\n   if(!isNight()||!r||mob.day)return;",
     "   if(xs)return;\n   juice29(mob);\n   charge(1,true);\n   const r=radio.watch;\n   if(perk('vamp')&&!mob.day)Y.hp=Math.min(Y.maxHp,Y.hp+3);\n   if(!isNight()||!r||mob.day)return;"),
    ("      vs(370+Math.min(8,r.chain)*48,.13,'triangle',.08,0)\n   }", "      vs(370+Math.min(8,r.chain)*48,.13,'triangle',.08,0)\n   }\n   streak29(r.chain);"),
    ("   radio.watch=null;w.wave=null;radio.unread=true;reportDelay=1.1;refreshRadio()",
     "   if(radio.watch?.boss29&&!radio.watch.boss29.done)Lt(L29('Le Colosse s’est replié. Il reviendra à la nuit tombée.','The Colossus retreated. It will be back at nightfall.'));\n   bossRef29=null;bossBar29.hidden=true;\n   radio.watch=null;w.wave=null;radio.unread=true;reportDelay=1.1;refreshRadio()"),
    ("return {weatherLight,path,", "return {mod29,weatherLight,path,"),
]


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p212*/' not in s:
            sys.exit(f'{path}: patch212 absent')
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
