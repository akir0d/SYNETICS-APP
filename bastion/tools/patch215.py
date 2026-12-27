#!/usr/bin/env python3
"""Lot 6 (2.15) : l'argent, sans gêner le jeu.

Offres au bon moment (une à la fois), échelle du ravitailleur, roue du ravitailleur, se relever
pendant la nuit, prime de l'aube, usages des gemmes, effets visuels (tir, traînée, aube).
Remplacements exacts dans les deux éditions du moteur compilé, chaque ancre vérifiée unique.
Idempotent : marqueur /*p215*/. Doit passer après patch214.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p215*/'

MODULE = MARK + r'''
// Lot 6 : état commun aux deux camps, dans w.life29 (of : offre du moment, ch : échelle,
// wh : roue du jour, fx : effets visuels).
function shop29(){const L=life29();L.of??={id:"",until:0,last:{}};L.of.last??={};L.ch??={s:0,step:0};L.wh??={k:"",free:0,gem:0};L.fx??={own:[],shot:"",trail:"",dawn:""};return L}
// Offres au bon moment : jamais pendant l'offre de bienvenue, une seule à la fois, 24 h.
function deal29(){const o=shop29().of;return o.id&&o.until>_s()&&!off29()&&window.play29.canBuy(o.id)?o:null}
const dealNew29=()=>{const o=deal29();return !!o&&!o.seen};
function dealSet29(id){
  if(off29()||!window.play29.canBuy(id))return;
  const o=shop29().of;
  if(o.id&&o.until>_s())return;
  if(!am("starter")&&!(w.starterUntil29&&_s()>w.starterUntil29))return;
  if(_s()-(o.last[id]||0)<3*864e5)return;
  o.id=id;o.until=_s()+24*36e5;o.last[id]=_s();o.seen=0;
  const p=P29.find(x=>x.id===id);
  Lt(p.icon+" "+L29(p.name+" · 24 h dans la boutique",(id==="pack_secours"?"Rescue pack":"Colossus pack")+" · 24 h in the shop"));jt()
}
function deals29(){if(!off29()&&w.cycle&&w.phase==="day"&&w.day>=((w.boss29|0)+1)*10)dealSet29("pack_colosse")}
function dealCard29(){const o=deal29(),p=P29.find(x=>x.id===o.id);o.seen=1;return "<h3>"+L29("Offre du moment · encore ","Limited offer · ")+left29(o.until-_s())+"</h3>"+card29(p)}
// Échelle du ravitailleur : gratuite, payante, gratuite… Elle repart à zéro à chaque saison.
const LADDER29=[{free:1,gems:20},{id:"echelle_1"},{free:1,coins:5},{id:"echelle_2"},{free:1,gems:50},{id:"echelle_3"},{free:1,gems:100,fx:["trail","spark"]}];
function ladder29(){const c=shop29().ch,s=season29().n;if(c.s!==s){c.s=s;c.step=0}return c}
function ladderPaid29(id){
  const c=ladder29(),k=LADDER29.findIndex(x=>x.id===id);if(k<0)return;
  if(id==="echelle_1")gr(dr()*10,wu(),16);
  if(id==="echelle_2")fxGive29("shot","plasma");
  if(id==="echelle_3")fxGive29("trail","frost");
  c.step=Math.max(c.step,k+1)
}
function ladderFree29(){
  if(off29())return;
  const c=ladder29(),x=LADDER29[c.step];if(!x||!x.free)return;
  c.step++;x.gems&&to(x.gems);x.coins&&gr(dr()*x.coins,wu(),16);x.fx&&fxGive29(x.fx[0],x.fx[1]);
  Ts();jt();P0()
}
function ladderHtml29(){
  if(off29())return "";
  const c=ladder29(),x=LADDER29[c.step];
  const tiles=LADDER29.map((s,i)=>`<span class="lad29 ${i<c.step?"done":i===c.step?"now":""}">${i<c.step?"✓":s.free?"🎁":"💳"}</span>`).join("");
  let h=`<h3>${L29("Échelle du ravitailleur","Supply ladder")} · ${c.step} / 7</h3><div class="ladder29">${tiles}</div>`;
  if(!x)return h+`<p class="note">${L29("Échelle terminée. Une nouvelle commence avec la saison.","Ladder complete. A new one starts next season.")}</p>`;
  if(x.free){
    const what=x.gems?"+"+x.gems+" 💎":x.coins?"+"+Ra(dr()*x.coins)+L29(" pièces"," coins"):L29("Traînée d’étincelles","Spark trail");
    h+=us("🎁",L29("Case gratuite","Free step"),what+(c.step<6?L29(" · ensuite, une case payante"," · next: a paid step"):""),`<button class="btn" data-ladder29>${L29("Prendre","Take")}</button>`,"gold")
  }else h+=card29(P29.find(p=>p.id===x.id));
  return h+`<p class="note">${L29("Chaque case débloque la suivante. L’échelle repart à zéro à chaque saison.","Each step unlocks the next. The ladder resets every season.")}</p>`
}
// Roue du ravitailleur : un tour gratuit par jour, puis pub ou gemmes. Chances affichées.
const WHEEL29=[["💰",1,22],["💎",5,20],["💰",3,14],["💎",10,14],["⭐",40,10],["💰",6,10],["💎",25,8],["🎁",50,2]];
function wheelDay29(){const h=shop29().wh,k=bu();if(h.k!==k){h.k=k;h.free=0;h.gem=0}return h}
const wheel29free=()=>!off29()&&!!w.cycle&&!wheelDay29().free;
const wheelLabel29=([i,n])=>i==="💰"?Ra(dr()*n):i==="🎁"?n+" 💎":"+"+n;
function wheelHtml29(){
  if(off29())return "";
  const h=wheelDay29(),tot=WHEEL29.reduce((a,x)=>a+x[2],0);
  const odds=WHEEL29.map(x=>x[0]+" "+wheelLabel29(x)+" : "+Math.round(x[2]*100/tot)+" %").join(" · ");
  const btn=!h.free?`<button class="btn" data-wheel29="free">${L29("Tourner","Spin")}</button>`:ph("wheel29",'data-wheel29="ad"',L29("Tourner","Spin"))+(h.gem<5?`<button class="btn gem ${w.gems<20?"poor":""}" data-wheel29="gem">20 💎</button>`:"");
  return us("🎡",L29("Roue du ravitailleur","Supply wheel"),(h.free?L29("Tour gratuit utilisé · revient demain","Free spin used · back tomorrow"):L29("1 tour gratuit par jour","1 free spin a day"))+`<br><small class="odds29">${L29("Chances : ","Odds: ")}${odds}</small>`,btn)
}
let spin29=!1;
function wheelSpin29(mode){
  if(spin29||off29()||tt.modal.classList.contains("show"))return;
  const h=wheelDay29();
  const go=()=>{
    spin29=!0;
    const tot=WHEEL29.reduce((a,x)=>a+x[2],0);let r=Math.random()*tot,k=0;
    for(;k<WHEEL29.length-1;k++)if((r-=WHEEL29[k][2])<0)break;
    const seg=360/WHEEL29.length,turn=360*6-(k*seg+seg/2);
    const labels=WHEEL29.map((x,j)=>`<span style="transform:rotate(${j*seg+seg/2}deg) translateY(-80px) rotate(${-(j*seg+seg/2)}deg)">${x[0]}<b>${wheelLabel29(x)}</b></span>`).join("");
    fr(`<h2>${L29("Roue du ravitailleur","Supply wheel")}</h2><div class="wheel29"><i></i><div class="disc29">${labels}</div></div><p class="win29" data-native26>…</p>`,()=>{spin29=!1;P0()});
    const disc=tt.modal.querySelector(".disc29"),close=tt.modal.querySelector("[data-close]");
    close&&(close.disabled=!0);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{disc.style.transform=`rotate(${turn}deg)`}));
    setTimeout(()=>{
      const [i,n]=WHEEL29[k];let t;
      if(i==="💰"){const c=dr()*n;gr(c,wu(),16);t="+"+Ra(c)+L29(" pièces"," coins")}
      else if(i==="⭐"){pts29(n);t="+"+n+" ⭐"}
      else if(i==="🎁"){to(n);gr(dr()*4,wu(),16);t=L29("Gros lot ! +","Jackpot! +")+n+" 💎"}
      else{to(n);t="+"+n+" 💎"}
      const p=tt.modal.querySelector(".win29");p&&(p.textContent=t);close&&(close.disabled=!1);
      vs(660,.2,"triangle",.12);vs(880,.25,"triangle",.12,.12);jt()
    },2700)
  };
  if(mode==="free"){if(h.free)return;h.free=1;jt();go()}
  else if(mode==="gem"){if(h.gem>=5||!ah(20))return P0();h.gem++;jt();go()}
  else G0("wheel29",L29("un tour de roue","a wheel spin")).then(ok=>ok&&go())
}
// Se relever pendant la nuit (pub ou 10 💎) : le K.O. ne compte plus pour les étoiles.
function ko29(){
  if(off210()||w.phase!=="night"||!w.cycle)return;
  let b=document.getElementById("revive29");
  if(!b){
    b=document.createElement("div");b.id="revive29";b.setAttribute("data-native26","");document.body.append(b);
    b.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;e.stopPropagation();revive29(t.dataset.r)})
  }
  b.innerHTML=`<b>${L29("K.O. !","Knocked out!")}</b><span>${L29("Relève-toi sur place : ce K.O. ne comptera pas.","Get up on the spot: this knockout won't count.")}</span><div>${Wr("revive29")>0?`<button data-r="ad">${ad29()} ${L29("Se relever","Get up")}</button>`:""}<button data-r="gem" class="gem">10 💎</button></div>`;
  b.classList.add("on");clearTimeout(b.t29);b.t29=setTimeout(()=>b.classList.remove("on"),6500)
}
function revive29(m){
  const b=document.getElementById("revive29");
  const ok=()=>{
    b&&b.classList.remove("on");Ni=0;Sp=3;Y.hp=Y.maxHp;document.body.classList.remove("ko");
    const r=w.radioCamp?.watch;r&&r.ko>0&&r.ko--;
    Lt("❤️ "+L29("Debout ! Ce K.O. est effacé.","Back up! That knockout is erased."));jt()
  };
  if(m==="gem"){if(ah(10))ok()}
  else G0("revive29",L29("te relever","getting back up")).then(x=>x&&ok())
}
// Prime de l'aube (pub) : double la paie de la nuit, ou une petite prime sans paie.
function dawnAd29(r){
  if(off210()||r.dawn29||Wr("dawn29")<=0)return "";
  return `<button class="row" data-cmd="dawn29" data-native26><span>${ad29()} ${r.payout22?L29("Doubler la paie de la nuit","Double the night pay"):L29("Prime de l’aube","Dawn bonus")}</span><b>+${Ra(r.payout22||dr())} 🪙</b></button>`
}
// Effets visuels, achetés en gemmes (ou gagnés) : couleur de tir, traînée, célébration de l'aube.
const FX29={
  shot:[["gold","Balles dorées","Golden rounds",0xffd23a,180],["ember","Tir de braise","Ember shots",0xff5a3a,220],["plasma","Tir plasma","Plasma shots",0xc77dff,260]],
  trail:[["spark","Traînée d’étincelles","Spark trail",[0xffd46f,0xfff2c0],240],["frost","Traînée de givre","Frost trail",[0x9fe8ff,0xffffff],300]],
  dawn:[["fireworks","Feu d’artifice à l’aube","Dawn fireworks",[0xff6b6b,0xffd46f,0x7cf0ff,0xffffff],260]]
};
function fxGive29(kind,id){const f=shop29().fx;f.own.includes(id)||f.own.push(id);f[kind]=id}
function fxClick29(id){
  if(off29())return;
  let kind="",x=null;for(const k in FX29){const e=FX29[k].find(v=>v[0]===id);if(e){kind=k;x=e}}
  if(!x)return;const f=shop29().fx;
  if(!f.own.includes(id)){if(!ah(x[4]))return P0();f.own.push(id);f[kind]="";Ts();Lt("✨ "+L29(x[1]+" : à toi !",x[2]+" is yours!"))}
  f[kind]=f[kind]===id?"":id;jt();P0()
}
function fxHtml29(){
  if(off29())return "";
  const f=shop29().fx,head={shot:L29("Couleur de tir","Shot colour"),trail:L29("Traînée","Trail"),dawn:L29("Célébration de l’aube","Dawn celebration")};
  let h="<h3>"+L29("Effets","Effects")+"</h3>";
  for(const k in FX29)for(const x of FX29[k]){
    const own=f.own.includes(x[0]),on=f[k]===x[0],c=Array.isArray(x[3])?x[3][0]:x[3];
    h+=us("✨",L29(x[1],x[2])+` <i class="swatch" style="background:#${c.toString(16).padStart(6,"0")}"></i>`,head[k]+(on?L29(" · équipé"," · equipped"):own?L29(" · dans ton sac"," · in your bag"):""),
      own?`<button class="btn" data-fx29="${x[0]}">${on?L29("Retirer","Remove"):L29("Équiper","Equip")}</button>`:`<button class="btn gem ${w.gems<x[4]?"poor":""}" data-fx29="${x[0]}">${x[4]} 💎</button>`)
  }
  return h+`<p class="note">${L29("Purement visuels. Ils valent pour les deux camps.","Purely visual. They apply to both camps.")}</p>`
}
function shotColor29(weapon){const id=w.life29?.fx?.shot,x=id&&FX29.shot.find(e=>e[0]===id);return x?x[3]:tracer15[weapon]}
let trail29t=0,trail29p=null;
function trail29(dt){
  const id=w.life29?.fx?.trail;if(!id||xs)return;
  const p=Y.position;if(!trail29p){trail29p=p.clone();return}
  const d=Math.hypot(p.x-trail29p.x,p.z-trail29p.z);trail29p.copy(p);
  if(d<.015||(trail29t-=dt)>0)return;trail29t=.07;
  const x=FX29.trail.find(e=>e[0]===id);x&&_e.burst(p.clone().setY(.3),x[3],3,{speed:.6,up:.8,size:.12,life:.6,gravity:-.4})
}
function dawnFx29(){
  if(w.life29?.fx?.dawn!=="fireworks"||xs)return;
  const x=FX29.dawn[0];
  for(let j=0;j<5;j++)setTimeout(()=>{const p=Y.position.clone();p.x+=(Math.random()-.5)*5;p.z+=(Math.random()-.5)*3-1;p.y=2.6+Math.random()*1.2;_e.burst(p,x[3],46,{speed:5,up:3,size:.26,life:1.2,gravity:4});vs(300+Math.random()*400,.3,"triangle",.07)},j*380)
}
'''

P29_ADD = '''  { id: "gems_xxl", name: "Réserve du bastion", icon: "💎", desc: "7 500 gemmes (+90 %)", gems: 7500 },
  { id: "pack_secours", name: "Pack de secours", icon: "🩹", desc: "150 💎 et 2 coffres de pièces, pour repartir après une nuit difficile", gems: 150, hide: !0 },
  { id: "pack_colosse", name: "Pack du Colosse", icon: "💀", desc: "350 💎, 3 coffres de pièces et l’effet Balles dorées", gems: 350, hide: !0 },
  { id: "echelle_1", name: "Échelle · case 2", icon: "🪜", desc: "150 💎 et un coffre de pièces", gems: 150, hide: !0 },
  { id: "echelle_2", name: "Échelle · case 4", icon: "🪜", desc: "450 💎 et l’effet Tir plasma", gems: 450, hide: !0 },
  { id: "echelle_3", name: "Échelle · case 6", icon: "🪜", desc: "900 💎 et la Traînée de givre", gems: 900, hide: !0 },'''

CSS_ADD = '\n' + MARK + r'''
.ladder29{display:flex;gap:4px;margin:4px 0 8px}
.lad29{flex:1;display:grid;place-items:center;height:30px;border-radius:8px;background:#0b2b3a;border:1px solid #3e6474;font-size:14px;color:#fff}
.lad29.done{background:#1d5a4a;color:#9ff0c0}.lad29.now{background:#f2b33d;border-color:#fff2c0}
.odds29{display:block;opacity:.72;font-size:11px;line-height:1.3;margin-top:3px}
.wheel29{position:relative;width:230px;height:230px;margin:10px auto 6px}
.wheel29 i{position:absolute;left:50%;top:-8px;transform:translateX(-50%);width:0;height:0;border:12px solid transparent;border-top:22px solid #fff;z-index:2;filter:drop-shadow(0 2px 2px #0008)}
.disc29{position:absolute;inset:0;border-radius:50%;border:4px solid #fff;background:conic-gradient(#f2b33d 0 45deg,#1d5a6b 45deg 90deg,#f2b33d 90deg 135deg,#1d5a6b 135deg 180deg,#f2b33d 180deg 225deg,#1d5a6b 225deg 270deg,#f2b33d 270deg 315deg,#c8402f 315deg 360deg);transition:transform 2.6s cubic-bezier(.15,.7,.2,1);box-shadow:0 4px 14px #0008}
.disc29 span{position:absolute;left:50%;top:50%;width:58px;margin:-19px 0 0 -29px;text-align:center;font-size:19px;line-height:1}
.disc29 span b{display:block;margin-top:2px;font:800 12px/1.1 Cond,sans-serif;color:#fff;text-shadow:0 1px 2px #000}
.win29{font:800 22px/1.2 Cond,sans-serif;text-align:center;color:#ffd46f;min-height:28px}
.reroll29 b{color:#7fe3ff}
#revive29{position:fixed;z-index:9;left:50%;bottom:calc(var(--safe-bottom,0px) + 96px);transform:translateX(-50%) translateY(20px);width:min(86vw,330px);padding:10px 12px;border-radius:14px;background:#2a0f12ee;border:2px solid #ff8a7a;color:#fff;text-align:center;opacity:0;pointer-events:none;transition:opacity .25s,transform .25s}
#revive29.on{opacity:1;transform:translateX(-50%);pointer-events:auto}
#revive29 b{display:block;font:900 20px/1 Cond,sans-serif;color:#ffb0a0}
#revive29 span{display:block;font-size:13px;margin:4px 0 8px}
#revive29 div{display:flex;gap:8px;justify-content:center}
#revive29 button{font:800 15px Cond,sans-serif;border:0;border-radius:10px;padding:9px 14px;background:linear-gradient(#ffdc7f,#ffa636);color:#3b2410}
#revive29 button.gem{background:linear-gradient(#7fe3ff,#2f9fd8);color:#05263a}
'''

PATCHES = [
    ("function P0() {", MODULE + "\nfunction P0() {"),
    # Produits : cinq de plus, cachés de la liste générale (montrés au bon moment).
    ('  { id: "gems_xxl", name: "Réserve du bastion", icon: "💎", desc: "7 500 gemmes (+90 %)", gems: 7500 },', P29_ADD),
    ('for (const p of P29.slice(1)) if (!(p.once && am(p.id)) && !(p.id === "pass_elite" && elite29())) h += card29(p);',
     'for (const p of P29.slice(1)) if (!p.hide && !(p.once && am(p.id)) && !(p.id === "pass_elite" && elite29())) h += card29(p);'),
    ('    p.id === "starter" ? "gold" : "");', '    p.id === "starter" || p.hide ? "gold" : "");'),
    ("function top29() {\n  return off29() ||",
     "function top29() {\n  if (deal29() && (am(\"starter\") || (w.starterUntil29 && _s() > w.starterUntil29))) return dealCard29();\n  return off29() ||"),
    ('      w.monthly = { until: Math.max(_s(), w.monthly.until) + 30 * 864e5, last: "" };',
     '      w.monthly = { until: Math.max(_s(), w.monthly.until) + 30 * 864e5, last: "" };\n'
     '    else if (id === "pack_secours") gr(dr() * 20, wu(), 16);\n'
     '    else if (id === "pack_colosse") (gr(dr() * 30, wu(), 20), fxGive29("shot", "gold"));\n'
     '    else if (id.startsWith("echelle_")) ladderPaid29(id);\n'
     '    shop29().of.id === id && (shop29().of.until = 0);'),
    # Boutique : roue et échelle après les cadeaux gratuits, effets après les tenues.
    ('        ph("gems", "data-gemad", `+${k2}`),\n      )),',
     '        ph("gems", "data-gemad", `+${k2}`),\n      )),\n      (n += wheelHtml29() + ladderHtml29()),'),
    ('    ((n += "<h3>Pièces</h3>"),', '    n += fxHtml29();\n    ((n += "<h3>Pièces</h3>"),'),
    ("  if (e.buy29) return buy29(e.buy29);",
     "  if (e.buy29) return buy29(e.buy29);\n  if (e.fx29) return fxClick29(e.fx29);\n  if (e.wheel29) return wheelSpin29(e.wheel29);\n  if (e.ladder29 !== void 0) return ladderFree29();"),
    ("    t = Rf() || u4() || Pf() || n;", "    t = Rf() || u4() || Pf() || n || dealNew29() || wheel29free();"),
    ("tick29(), ask29(), we29(), life29tick(),", "tick29(), ask29(), we29(), life29tick(), deals29(),"),
    ("    hunter: 1,\n    streak29: 1,\n  },", "    hunter: 1,\n    streak29: 1,\n    revive29: 3,\n    wheel29: 2,\n    dawn29: 3,\n  },"),
    # Couleur de tir (armes du joueur seulement).
    (",tracer15[weapon],weapon==='crossbow'?.15:.09)", ",(weapon?shotColor29(weapon):tracer15[weapon]),weapon==='crossbow'?.15:.09)"),
    # Traînée, K.O., aube.
    ("   fieldTick(dt);supplyTick();coach21(dt);night29();", "   fieldTick(dt);supplyTick();coach21(dt);night29();trail29(dt);"),
    (" function fall(){\n   if(isNight()&&radio.watch){radio.watch.ko++;radio.watch.chain=0}",
     " function fall(){\n   if(isNight()&&radio.watch){radio.watch.ko++;radio.watch.chain=0;ko29()}"),
    ("wk29('nights',1);back29night();", "wk29('nights',1);back29night();dawnFx29();if(r.ko>0)dealSet29('pack_secours');"),
    ("'<div class=\"pay\">'+icon('gem')+' +'+r.stars+' gemme'", "dawnAd29(r)+'<div class=\"pay\">'+icon('gem')+' +'+r.stars+' gemme'"),
    # Atouts : relancer pour 15 💎, une fois par vague.
    ("(own?'<p class=\"own29\">'+L29('Atouts actifs : ','Active perks: ')+own+'</p>':'')+'</div>'",
     "(r.reroll29!==r.round29?'<button data-cmd=\"p29r\" class=\"row reroll29\"><span>🔄 '+L29('Relancer les atouts','Reroll perks')+'</span><b>15 💎</b></button>':'')+(own?'<p class=\"own29\">'+L29('Atouts actifs : ','Active perks: ')+own+'</p>':'')+'</div>'"),
    ("   case 'p29a':case 'p29b':case 'p29c':pick29('abc'.indexOf(cmd[3]));return;",
     "   case 'p29a':case 'p29b':case 'p29c':pick29('abc'.indexOf(cmd[3]));return;\n"
     "   case 'p29r':{const r=radio.watch;if(page!=='perk29'||!r||r.reroll29===r.round29||!ah(15))return;r.reroll29=r.round29;offer29();open('perk29',true);vs(520,.1,'triangle',.1);return}\n"
     "   case 'dawn29':{const r=radio.last;if(!r||r.dawn29)return;G0('dawn29',L29('la prime de l’aube','the dawn bonus')).then(ok=>{if(!ok||r.dawn29)return;r.dawn29=1;pv(r.payout22||dr());jt();if(page==='dawn'&&!dialog.hidden)open('dawn',true)});return}"),
    # Série : rattrapage aussi avec 50 💎.
    ("'+L29('Rattraper ma série de '+s.lost+' jours','Restore my '+s.lost+'-day streak')+'</span></button><p data-native26>'+L29('Une fois par semaine, avec une pub, le jour même.','Once a week, with an ad, on the same day.')+'</p>';",
     "'+L29('Rattraper ma série de '+s.lost+' jours','Restore my '+s.lost+'-day streak')+'</span></button><button class=\"bonus23\" data-j23=\"fixg\" data-id=\"0\" data-native26>'+icon('gem')+'<span>'+L29('Rattraper avec 50 💎','Restore for 50 💎')+'</span></button><p data-native26>'+L29('Une fois par semaine, le jour même : avec une pub ou 50 💎.','Once a week, on the same day: with an ad or 50 💎.')+'</p>';"),
    ("   }else if(kind==='fix'){",
     "   }else if(kind==='fixg'){\n    if(!fixable29()||!ah(50))return;\n    const s=life29().st;s.n=s.lost+1;s.lost=0;s.fix=monday29();s.best=Math.max(s.best||0,s.n);message23=L29('Série rattrapée !','Streak restored!')\n"
     "   }else if(kind==='fix'){"),
]


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p214*/' not in s:
            sys.exit(f'{path}: patch214 absent')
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
