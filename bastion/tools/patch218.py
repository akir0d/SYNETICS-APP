#!/usr/bin/env python3
"""Lot UI-2 (2.18) : ranger les menus (docs/interface.md, parties 3 et 4).

- Journal : quatre onglets (Aujourd'hui, Saison, Collection, Carnet) au lieu de sept. Aujourd'hui
  réunit les défis du jour, la série et les missions de la semaine ; Collection ouvre Succès,
  Tenues et Album. La bannière annonce le prochain gain. « Tout prendre » dès deux primes.
  Saison : les cinq paliers autour du palier actuel sur une piste, le reste derrière « Voir les
  30 paliers » ; la règle des ⭐ se replie ; rien d'Élite quand l'achat est impossible.
- Commerce : à l'étal, un panneau réunit la commande du marché, la caravane, les médicaments en
  trop (ville) et les matériaux réservés. La pause et la radio n'en parlent plus.
- Pause : « Reprendre » en tête, puis les objectifs, le Journal et les réglages.
- Aide : six fiches d'une idée chacune (deux pendant la bataille du Refuge).
- Boutique : une carte « Ravitaillement » (coffre, roue, gemmes), puis l'offre du moment et les
  offres ; l'onglet Défis disparaît (il ouvrait le Journal) ; la carte « Armes » devient une ligne.
- Dépôt : un liseré orange au lieu du badge « chantier », avec une seule légende ; le bâtiment
  dit « Niveau 2 : … » au lieu de « Actuel / Niv. 2 ».
- Un seul style de menu : les fenêtres passent au papier crème des fiches, le bleu nuit en
  accent ; titres en casse normale ; quatre tailles de texte (22, 16, 14, 13).
Remplacements exacts dans les deux éditions, chaque ancre vérifiée unique. Marqueur /*p218*/.
Doit passer après patch217.py.
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent / 'v2.9.0'
BUNDLES = [ROOT / 'assets/public/assets/index-DANPV-fW.js', ROOT / 'normal/index-DANPV-fW.js']
CSS = [ROOT / 'assets/public/edition.css', ROOT / 'normal/edition.css']
MARK = '/*p218*/'

MODULE = MARK + r'''
// Boutique : le gratuit en une carte, trois colonnes.
function supply32() {
  const col = (i, t, d, b) => `<div class="sup32"><span class="sup32i">${i}</span><b>${t}</b><small>${d}</small><div class="sup32b">${b}</div></div>`;
  const chest = col("🎁", L29("Coffre", "Chest"), Rf() ? `${Ra(lm())} ${L29("pièces", "coins")} + 3 💎` : L29("Revient dans ", "Back in ") + d4(w.chestAt - _s()),
    Rf() ? `<button class="btn" data-chest="free">${L29("Ouvrir", "Open")}</button>` : ph("chest", 'data-chest="ad"', `${L29("Ouvrir", "Open")} (${Wr("chest")})`));
  let wheel = "";
  if (!off29()) {
    const h = wheelDay29();
    wheel = col("🎡", L29("Roue", "Wheel") + ` <button class="odds31" data-odds29 aria-label="${L29("Chances", "Odds")}">?</button>`,
      h.free ? L29("Tour offert demain", "Free spin tomorrow") : L29("1 tour offert", "1 free spin"),
      !h.free ? `<button class="btn" data-wheel29="free">${L29("Tourner", "Spin")}</button>` : ph("wheel29", 'data-wheel29="ad"', L29("Tourner", "Spin")) + (h.gem < 5 ? `<button class="btn gem ${w.gems < 20 ? "poor" : ""}" data-wheel29="gem">20 💎</button>` : ""));
  }
  const gems = col("💎", L29("Gemmes", "Gems"), L29(`encore ${Wr("gems")} aujourd’hui`, `${Wr("gems")} left today`), ph("gems", "data-gemad", `+${k2}`));
  return `<h3>${L29("Ravitaillement", "Supplies")}</h3><div class="supply32" data-native26>${chest}${wheel}${gems}</div>`;
}
// Étal : ce qu'il y a à faire au commerce, en une ligne pour le bouton du bas.
function com32() {
  if (xs || ko()) return "";
  const p = [];
  if (marketOpen()) p.push(L29("Commande ", "Order ") + marketCount() + "/12");
  const c = car31();
  if (c && !c.done) {
    const it = Object.entries(c.items);
    p.push("🐫 " + it.reduce((a, [k, n]) => a + Math.min(n, rv(k)), 0) + "/" + it.reduce((a, [, n]) => a + n, 0));
  }
  if (Z && medsSpare31() > 0) p.push("💊");
  return p.join(" · ");
}
'''

# --- Boutique ---------------------------------------------------------------------------------
SHOP_FREE_START = '((n = "<h3>Ravitaillement gratuit</h3>"),'
SHOP_FREE_END = '(n += wheelHtml29() + ladderHtml29()),'
SHOP_FREE_NEW = '((n = supply32() + ladderHtml29()),'

ARMS_START = '((n += "<h3>Armes</h3>"),'
ARMS_END = '(n += "<h3>Tenues</h3>"));'
ARMS_NEW = ('(n += \'<p class="note arms32">🛡️ \' + (dt("armory") ? "Débloque et améliore tes armes devant l’armurerie"'
            ' : "Bâtis l’armurerie (camp niv. 2) : armes à débloquer et à améliorer") + "</p><h3>Tenues</h3>");')

# --- Journal ----------------------------------------------------------------------------------
VIEW23_START = "   const labels=['Défis','Succès','Tenues','Saison',"
VIEW23_END = "'</span><b>'+icon('gem')+w.gems+'</b></div>';"
VIEW23_NEW = r"""   if(tab23===4)tab23=0;
   const g=tab23===0?0:tab23===3||tab23===8?1:tab23===6?3:2;
   const readyToday=day.list.filter(q=>!q.claimed&&nv(q)>=q.goal).length+Number(Pf())+wkReady29();
   const tN=tier29(),nxt=suits23.find(s=>s.days23>a.days);
   const head=[readyToday?L29('À prendre maintenant','Ready to claim'):L29('Prochain gain','Next reward'),tN>=30?L29('Passe de saison','Season pass'):L29('Palier ','Tier ')+(tN+1),nxt?L29('Prochaine tenue','Next outfit'):L29('Collection','Collection'),L29('Carnet du bâtisseur','Builder’s log')];
   const info=[readyToday?readyToday+L29(readyToday>1?' primes':' prime',readyToday>1?' rewards':' reward'):done<3?L29('+10 💎 avec les 3 défis','+10 💎 for all 3 challenges'):week29().got.length+' / 7 missions',tN>=30?L29('Terminé','Complete'):label29(R29(tN+1,false)),nxt?nxt.name+' · '+a.days+' / '+nxt.days23+L29(' j',' d'):claimed+' / 12',cbInfo31()];
   const tabs=[[0,L29('Aujourd’hui','Today'),u4()||Pf()||wkReady29()>0||fixable29()],[3,L29('Saison','Season'),ready29()>0],[7,L29('Collection','Collection'),unpaid>0||alReady29()>0],[6,L29('Carnet','Log'),cbReady29()>0]];
   let h='<div class="journal23"><div class="tabs23 tabs32">'+tabs.map(([i,l,dot],n)=>'<button data-j23="tab" data-id="'+i+'" aria-pressed="'+(n===g)+'" data-native26>'+l+(dot?'<i></i>':'')+'</button>').join('')+'</div>'+
    '<div class="banner23" data-native26>'+art23()+'<small>'+head[g]+'</small><b>'+info[g]+'</b></div>'+
    '<div class="status23" role="status"><span>'+(message23||[new Date(a.clock).toLocaleDateString(language26.code==="en"?"en-US":"fr-FR",{weekday:"long",day:"numeric",month:"long"}),"Saison "+season29().n+" · fin dans "+left29(season29().end-_s()),L29('Succès, tenues et album','Achievements, outfits and album'),cbLine31()][g])+'</span><b>'+icon('gem')+w.gems+'</b></div>';
   const bk=tab23===8?[3,L29('Saison','Season')]:tab23===1||tab23===2||tab23===5?[7,L29('Collection','Collection')]:null;
   if(bk)h+=back32(bk[0],bk[1]);
   const nAll=tab23===0?readyToday:tab23===3||tab23===8?ready29():tab23===1?unpaid:tab23===5?alReady29():tab23===6?cbReady29():0;
   if(nAll>=2)h+='<button class="bonus23 all32" data-j23="all" data-id="0" data-native26>'+icon('star')+'<span>'+L29('Tout prendre','Claim all')+' · '+nAll+'</span></button>';"""

ROUTE_OLD = "   if(tab23===6){h+=view31c()}else if(tab23===4){h+=view30w()}else if(tab23===5){h+=view30a()}else if(tab23===3){h+=view29()}else if(tab23===0){"
ROUTE_NEW = "   if(tab23===7){h+=hub32()}else if(tab23===8){h+=view29(true)}else if(tab23===6){h+=view31c()}else if(tab23===5){h+=view30a()}else if(tab23===3){h+=view29()}else if(tab23===0){"

NEXT_OLD = """    const next=suits23.find(s=>s.days23>a.days);
    h+='<button class="next23" data-j23="tab" data-id="2">'+portrait23(next||suits23[2])+'<span><small>'+(next?'Prochaine tenue':'Collection complète')+'</small><b>'+(next?next.name+' · '+a.days+' / '+next.days23+' j':'Voir les tenues')+'</b></span>'+icon('arrow')+'</button>';"""
NEXT_NEW = """    h+='<h3 class="page29" data-native26>'+L29('Cette semaine','This week')+'</h3>'+view30w();"""

SUCC_OLD = "   }else if(tab23===1){\n    h+='<p>Ton meilleur résultat"
SUCC_NEW = "   }else if(tab23===1){\n    h+=back32(7,L29('Collection','Collection'));h+='<p>Ton meilleur résultat"
SUIT_OLD = "   }else{\n    h+='<p>Gagne le bonus des trois défis pour avancer."
SUIT_NEW = "   }else{\n    h+=back32(7,L29('Collection','Collection'));h+='<p>Gagne le bonus des trois défis pour avancer."

VIEW29_START = " function view29(){"
VIEW29_END = "\n/*p214*/"
VIEW29_NEW = r""" function back32(id,label){
   return '<button class="back32" data-j23="tab" data-id="'+id+'" data-native26>'+icon('arrow')+'<span>'+label+'</span></button>'
 }
 function hub32(){
   const a=ledger23(),claimed=Object.keys(a.awards).length,unpaid=available23(),next=suits23.find(s=>s.days23>a.days),alr=alReady29();
   const row=(id,key,title,sub,n)=>'<button class="hub32" data-j23="tab" data-id="'+id+'" data-native26>'+badge23(key)+'<span><b>'+title+'</b><small>'+sub+'</small></span>'+(n?'<em>'+n+'</em>':'')+icon('arrow')+'</button>';
   return row(1,'star',L29('Succès','Achievements'),claimed+' / 12'+L29(' obtenus',' earned'),unpaid)+
     row(2,'shirt',L29('Tenues','Outfits'),next?next.name+' · '+a.days+' / '+next.days23+L29(' jours',' days'):L29('Collection complète','Collection complete'),0)+
     row(5,'box',L29('Album du survivant','Survivor’s album'),alCount29().join(' / ')+L29(' fiches',' entries'),alr)+
     '<p data-native26>'+L29('Les tenues se gagnent avec les bonus des trois défis, les succès avec ton meilleur résultat dans un camp.','Outfits come from the three-challenge bonus, achievements from your best result in one camp.')+'</p>'
 }
 function view29(all){
   if(off210())return '<p>Le passe de saison avance dans ta campagne.</p>';
   const p=pass29(),t=tier29(),el=elite29(),s=window.play29,into=t>=30?100:p.pts-t*100,ok=!!(s&&s.canBuy('pass_elite')),show=el||ok;
   if(all){
     let h='';
     for(let k=1;k<=30;k++){
       const a=R29(k,false),b=R29(k,true),got=p.free.includes(k),egot=p.elite.includes(k),reach=k<=t;
       const cls=reach&&(!got||(el&&!egot))?'ready23':got&&(!el||egot)?'got23':'';
       h+='<div class="task23 pass29 '+cls+'"><span class="badge23"><b class="n29">'+k+'</b></span><section><b data-native26>'+label29(a)+'</b>'+(show?'<em data-native26>'+L29('Élite : ','Elite: ')+label29(b)+'</em>':'')+'</section>'+
         '<button class="pay23" data-j23="pf" data-id="'+k+'" '+(got||!reach?'disabled':'')+'>'+(got?icon('ok'):reach?'Prendre':'🔒')+'</button>'+
         (show?'<button class="pay23 elite29" data-j23="pe" data-id="'+k+'" '+(egot||!reach||!el?'disabled':'')+'>'+(egot?icon('ok'):el&&reach?'Élite':'🔒')+'</button>':'')+'</div>';
     }
     return h+'<p>À la fin de la saison, les ⭐ repartent de zéro. Les tenues gagnées restent à toi.</p>'
   }
   let h='<div class="task23 ready23"><span class="badge23"><b class="n29">'+t+'</b></span><section><b>Palier '+t+' / 30</b>'+track23(into,100)+'<small>'+(t>=30?'Passe terminé':into+' / 100 ⭐ avant le palier '+(t+1))+'</small></section></div>';
   h+='<details class="how32"><summary data-native26>'+L29('Comment gagner des ⭐ ?','How do I earn ⭐?')+'</summary><p>Gagne des ⭐ en jouant : défi du jour +20, bonus des trois défis +30, calendrier +10, nuit tenue +10, alerte rouge réussie +50.</p><p><b>'+(weekend29()?'Week-end : les ⭐ comptent double !':'Le samedi et le dimanche, les ⭐ comptent double.')+'</b></p></details>';
   if(!el&&ok){
     h+='<div class="task23 elite29"><span class="badge23"><b class="n29">⭐</b></span><section><b>Passe Élite</b><em>La tenue Sentinelle tout de suite, puis une récompense de plus à chaque palier : plus de 1 400 💎 cette saison.</em></section>'+
       '<button class="pay23 buy29" data-j23="elite">'+s.price('pass_elite')+'</button></div>';
   }
   let first=t;
   for(let k=1;k<=t;k++)if(!p.free.includes(k)||(el&&!p.elite.includes(k))){first=k;break}
   const start=Math.max(1,Math.min(26,first,t-1));
   let row='<div class="track32" data-native26>';
   for(let k=start;k<start+5;k++){
     const a=R29(k,false),b=R29(k,true),got=p.free.includes(k),egot=p.elite.includes(k),reach=k<=t;
     const cls=reach&&(!got||(el&&!egot))?'ready32':got&&(!el||egot)?'got32':k===t+1?'next32':'';
     row+='<div class="tier32 '+cls+'"><b>'+L29('Palier ','Tier ')+k+'</b><span>'+label29(a)+'</span>'+
       '<button class="pay23" data-j23="pf" data-id="'+k+'" '+(got||!reach?'disabled':'')+'>'+(got?icon('ok'):reach?L29('Prendre','Take'):'🔒')+'</button>'+
       (show?'<em>'+label29(b)+'</em><button class="pay23 elite29" data-j23="pe" data-id="'+k+'" '+(egot||!reach||!el?'disabled':'')+'>'+(egot?icon('ok'):el&&reach?L29('Élite','Elite'):'🔒')+'</button>':'')+'</div>';
   }
   return h+row+'</div><button class="bonus23 more32" data-j23="tab" data-id="8" data-native26>'+L29('Voir les 30 paliers','See all 30 tiers')+'</button>'
 }"""

ALL_OLD = "   if(kind==='tab'){tab23=+id;refresh23();return}"
ALL_NEW = "   if(kind==='tab'){tab23=+id;refresh23();return}\n   if(kind==='all'){all32();return}"
ACTION_OLD = " function action23(btn){"
ACTION_NEW = r""" function all32(){
   const g0=w.gems,t0=tab23,sel='.journal23 button[data-j23]:not(:disabled):is([data-j23="claim"],[data-j23="bonus"],[data-j23="medal"],[data-j23="pf"],[data-j23="pe"],[data-j23="wk"],[data-j23="wkc"],[data-j23="cb"],[data-j23="alb"])';
   let n=0;
   for(;n<90;n++){const b=book.querySelector(sel);if(!b||tab23!==t0)break;action23(b)}
   if(tab23===t0)message23=L29(n+(n>1?' primes reçues':' prime reçue'),n+(n>1?' rewards claimed':' reward claimed'))+(w.gems>g0?' · +'+(w.gems-g0)+' 💎':'');
   refresh23(0)
 }
 function action23(btn){"""

# --- Pause, aide, commerce ----------------------------------------------------------------------
PAUSE_OLD1 = "    if(siegeRun20)html+='<div class=\"summary\"><b>Siège · Vague '"
PAUSE_NEW1 = "    html+='<button class=\"sun-btn\" data-cmd=\"resume\">Reprendre</button>';\n" + PAUSE_OLD1
PAUSE_OLD2 = ("    html+='<button class=\"sun-btn\" data-cmd=\"resume\">Reprendre</button>';\n"
              "    if(!xs){n7();sync23();html+=link23()}\n"
              "    if(!xs&&marketOpen()&&!ko())html+=orderCard22();if(!xs&&!ko())html+=carCard31();\n")
PAUSE_NEW2 = "    if(!xs){n7();sync23();html+=link23()}\n"

HELP_START = "    if(!xs)html+='<article><h3>Journal du camp</h3>"
HELP_END = "File ensuite aux urgences.</p></article>';"
HELP_NEW = r"""    const card32=(k,t,p)=>'<article class="help32" data-native26><span class="hi32">'+icon(k)+'</span><div><h3>'+t+'</h3><p>'+p+'</p></div></article>';
    if(xs)html+=card32('flag',L29('La chute du Refuge','The fall of the Shelter'),L29('Répare la porte au nord, arme la tourelle à l’ouest, puis rejoins les civils et reste dans leur cercle. Chargeur vide : touche la jauge dans le jaune (R). Avec une charge : Onde (F) ou Soin (H).','Repair the north gate, arm the west turret, then reach the civilians and stay in their circle. Empty magazine: tap the gauge in the yellow (R). With a charge: Wave (F) or Heal (H).'))+
      card32('skull',L29('Le Bélier','The Ram'),L29('Sur la piste, ton fusil le vise d’abord. Sors du cercle rouge, abats-le, puis tiens huit secondes pour évacuer les civils.','On the runway, your rifle aims at it first. Leave the red circle, take it down, then hold eight seconds to evacuate the civilians.'));
    else html+=card32('compass',L29('Se déplacer','Moving'),L29('Glisse le doigt pour marcher. « Y aller » mène à l’objectif.','Slide your finger to walk. “Go” leads to the objective.'))+
      card32('leaf',L29('Récolter et vendre','Harvest and sell'),L29('Reste près d’un potager pour récolter, puis remplis l’étal : les clients paient à la caisse.','Stand by a garden to harvest, then fill the stall: customers pay at the till.'))+
      card32('hammer',L29('Construire','Building'),L29('Entre dans le cercle d’un chantier et touche le bouton jaune. Le dépôt complète ton sac.','Step into a building circle and tap the yellow button. The depot tops up your pack.'))+
      card32('moon',L29('Tenir la nuit','Holding the night'),L29('Le tir est automatique. Touche un zombie pour le viser et sors des cercles rouges.','Shooting is automatic. Tap a zombie to target it and step out of red circles.'))+
      card32('radio',L29('La radio','The radio'),L29('Elle se charge pendant que tu travailles et offre un bonus. Elle peut aussi lancer la nuit.','It charges while you work and offers a boost. It can also start the night.'))+
      card32('star',L29('Le journal','The journal'),L29('Défis, saison, collection et carnet : tes primes t’y attendent, dans les deux camps.','Challenges, season, collection and log: your rewards wait there, in both camps.'));"""

DRAW_OLD = " Object.assign(drawings,symbols23);"
DRAW_NEW = (" Object.assign(drawings,symbols23);\n"
            " drawings.hammer='<path d=\"m13 3 8 8-3 3-8-8z\"/><path d=\"m11.5 10.5-8 8 2 2 8-8\"/>';\n"
            " drawings.radio='<rect x=\"3\" y=\"8\" width=\"18\" height=\"12\" rx=\"2\"/><circle cx=\"15.5\" cy=\"14\" r=\"3\"/><path d=\"M6.5 12h3m-3 4h3M6 8l10-5\"/>';")

SITE_OLD = "   if(He(R.shelf.x,R.shelf.z,1.6)&&Y.stack.slots.some(v=>canTrade(v.type)))return 'trade';"
SITE_NEW = "   if(He(R.shelf.x,R.shelf.z,1.6)&&(Y.stack.slots.some(v=>canTrade(v.type))||com32()))return 'trade';"

CTX_OLD = """   const trade=nearby==='trade',id=trade?'trade':siteKey(nearby);
   if(id!==displayId){
     displayId=id;
     nearBtn.innerHTML=(trade?icon('bag'):toolMark)+'<span><small></small><b></b></span>'+icon('arrow');
     nearBtn.querySelector('small').textContent=trade?'Stock réservé':'Chantier';
     nearBtn.querySelector('b').textContent=trade?'Gérer les matériaux':siteTitle(nearby);
   }"""
CTX_NEW = """   const trade=nearby==='trade',stock=trade&&Y.stack.slots.some(v=>canTrade(v.type)),lab=trade&&!stock?com32():'',id=trade?'trade'+(stock?'':':'+lab):siteKey(nearby);
   if(id!==displayId){
     displayId=id;
     nearBtn.innerHTML=(trade?icon(stock?'bag':'shop'):toolMark)+'<span><small></small><b></b></span>'+icon('arrow');
     nearBtn.querySelector('small').textContent=trade?(stock?'Stock réservé':L29('Commerce','Trade')):'Chantier';
     nearBtn.querySelector('b').textContent=trade?(stock?'Gérer les matériaux':lab):siteTitle(nearby);
   }"""

WORK_OLD = """   if(currentSite==='trade'){
     const items=Object.keys(Kt).filter(canTrade);
     return '<section class="work"><h3>Matériaux réservés</h3><p>Ces ressources servent aux chantiers. Choisis celles que tu veux mettre en vente à l’étal.</p>'+
       items.map(k=>'<button class="row" data-sell="'+k+'"><span>'+Kt[k].icon+' '+Jo(Kt[k].name)+'</span><b>Déposer × '+Math.min(tu(k),Y.stack.countOf(k))+'</b></button>').join('')+
       '<button class="sun-btn" data-cmd="resume">Garder le reste</button></section>'
   }"""
WORK_NEW = """   if(currentSite==='trade'){
     const items=Object.keys(Kt).filter(canTrade),sp=Z&&!ko()?medsSpare31():0;
     let h='<section class="work commerce32">';
     if(marketOpen()&&!ko())h+=orderCard22(true);
     if(!ko())h+=carCard31();
     if(sp>0){const n=Math.min(5,sp);h+='<div class="order22 meds32" data-native26><div class="top22">💊<b>'+L29('Médicaments en trop','Spare medicine')+'</b><strong>'+sp+'</strong></div><p>'+L29('Les chantiers et les recrues n’en demandent plus autant : tu peux en revendre.','Projects and recruits no longer need that many: you can sell some.')+'</p><button class="cash22" data-cmd="meds32">'+L29('Vendre × ','Sell × ')+n+' · +'+Ra(n*medsPrice31())+'</button></div>'}
     if(items.length)h+='<h3>Matériaux réservés</h3><p>Ces ressources servent aux chantiers. Choisis celles que tu veux mettre en vente à l’étal.</p>'+
       items.map(k=>'<button class="row" data-sell="'+k+'"><span>'+Kt[k].icon+' '+Jo(Kt[k].name)+'</span><b>Déposer × '+Math.min(tu(k),Y.stack.countOf(k))+'</b></button>').join('');
     return h+'<button class="sun-btn" data-cmd="resume">'+(items.length?'Garder le reste':'Retour au camp')+'</button></section>'
   }"""

ORDER_OLD = " function orderCard22(){"
ORDER_NEW = " function orderCard22(here32){"
ORDER_BTN_OLD = "     (isNight()?'':'<button class=\"cash22\" data-cmd=\"trade22\">'"
ORDER_BTN_NEW = "     (isNight()||(here32&&!till)?'':'<button class=\"cash22\" data-cmd=\"trade22\">'"

CMD_OLD = "   case 'car31':car31give();if(page==='car31')resume();else if(!dialog.hidden)open(page,true);return;"
CMD_NEW = CMD_OLD + "\n   case 'meds32':if(page==='work'&&currentSite==='trade'){meds31sell();open('work',true)}return;"

# --- Dépôt ------------------------------------------------------------------------------------
RES_OLD = '<p class="note res-cap31">📦 <span data-res-total></span></p>'
RES_NEW = '<p class="note need32" data-need32 hidden><i></i>Demandé par un chantier</p><p class="note res-cap31">📦 <span data-res-total></span></p>'
AF_OLD = "  h && (h.disabled = Y.stack.count === 0 || se.total >= se.cap);\n  meds31ui();\n}"
AF_NEW = "  h && (h.disabled = Y.stack.count === 0 || se.total >= se.cap);\n  const lg32 = tt.sheetBody.querySelector(\"[data-need32]\");\n  lg32 && (lg32.hidden = !o);\n  meds31ui();\n}"
MEDS_OLD = '  jt(); Af();\n}'
MEDS_NEW = '  jt(); Zo === "reserve" && Af();\n}'
QM_OLD = """    <div class="bld-row"><span>Actuel</span><b>${K2(n, t.lv)}</b></div>
    ${t.max ? "" : `<div class="bld-row next"><span>Niv. ${t.next}</span><b>${K2(n, t.next)}</b></div>`}"""
QM_NEW = """    <div class="bld-row bld32"><span data-native26>${L29("Niveau " + t.lv + " :", "Level " + t.lv + ":")}</span><b>${K2(n, t.lv)}</b></div>
    ${t.max ? "" : `<div class="bld-row bld32 next"><span data-native26>${L29("Au niveau " + t.next + " :", "At level " + t.next + ":")}</span><b>${K2(n, t.next)}</b></div>`}"""

PATCHES = [
    ("function P0() {", MODULE + "\nfunction P0() {"),
    (None, (SHOP_FREE_START, SHOP_FREE_END, SHOP_FREE_NEW)),
    ('(n += top29() + "<h3>Boosts · 5 minutes</h3>"));', '(n += top29() + offers29() + "<h3>Boosts · 5 minutes</h3>"));'),
    ("(n += offers29() + '<p class=\"note\">Les bonus gratuits se renouvellent chaque jour à minuit.</p>'));",
     "(n += '<p class=\"note\">Les bonus gratuits se renouvellent chaque jour à minuit.</p>'));"),
    (None, (ARMS_START, ARMS_END, ARMS_NEW)),
    (None, (VIEW23_START, VIEW23_END, VIEW23_NEW)),
    (ROUTE_OLD, ROUTE_NEW),
    (NEXT_OLD, NEXT_NEW),
    (None, (VIEW29_START, VIEW29_END, VIEW29_NEW, 'end-exclusive')),
    (ALL_OLD, ALL_NEW),
    (ACTION_OLD, ACTION_NEW),
    (PAUSE_OLD2, PAUSE_NEW2),
    (PAUSE_OLD1, PAUSE_NEW1),
    (None, (HELP_START, HELP_END, HELP_NEW)),
    (DRAW_OLD, DRAW_NEW),
    (SITE_OLD, SITE_NEW),
    (CTX_OLD, CTX_NEW),
    (WORK_OLD, WORK_NEW),
    (ORDER_OLD, ORDER_NEW),
    (ORDER_BTN_OLD, ORDER_BTN_NEW),
    (CMD_OLD, CMD_NEW),
    (RES_OLD, RES_NEW),
    (AF_OLD, AF_NEW),
    (MEDS_OLD, MEDS_NEW),
    (QM_OLD, QM_NEW),
    ("?'Exploration libre':tt.objText.textContent)",
     "?'Exploration libre':[...tt.objText.childNodes].filter(e=>!e.classList||!e.classList.contains('next29')).map(e=>e.textContent).join('').trim())"),
    ("L29('Ce qu’il reste à bâtir sur cette carte. Chaque ligne terminée rapporte une prime ; trois étoiles par carte.','What is left to build on this map. Every finished line pays a reward; three stars per map.')",
     "L29('Chaque ligne terminée rapporte une prime.','Every finished line pays a reward.')"),
]

CSS_ADD = '\n' + MARK + r'''
/* ===== Un seul style de menu : papier crème, bleu nuit en accent (lot UI-2) ===== */
#dialog .folio{--ink:#1f3640;--ink2:#46606a;--ink3:#7b6a4e;--line:#e2d0aa;--card:#fffaf0;--acc:#0f4c5c;--teal:#127a6a;--gold:#a8620a;--mint:#127a6a;--yellow:#ffd46f;color:var(--ink);background:linear-gradient(170deg,#fff8ea,#f6ead0);border:2px solid #c7a26a;box-shadow:0 5px #8b5a2b,0 14px 40px #00131d7d}
#dialog .folio header{border-bottom:1px solid #dcc79e}
#dialog .folio h2{color:var(--ink);text-transform:none;font:800 22px/1.1 Cond,sans-serif;letter-spacing:.01em}
#dialog .folio small{color:var(--ink3);text-transform:none;letter-spacing:.02em;font-size:13px}
#dialog .folio h3,#dialog .folio .page29{color:var(--acc);text-transform:none;letter-spacing:.01em;font:800 16px/1.15 Cond,sans-serif}
#dialog .folio p{color:var(--ink2);font-size:16px;line-height:1.35}
#dialog .folio .footnote{color:var(--ink3);font-size:13px}
#dialog .cross{background:#f1e4c8;border-color:#d2b98a;color:var(--ink)}
#dialog .folio .sun-btn{font-size:20px;text-transform:none}
#dialog .folio :is(.task23,.link23,.next23,.suit23,.hub32,.signal,.gift,.forecast,.night22,.order22,.payout22,.gain15,.gear15,.mix20,.performance25,.langs26,.lock15,.refuge-result,.debrief17,.work-head){background:var(--card);border:1px solid var(--line);color:var(--ink);box-shadow:none}
#dialog .folio :is(.link23,.next23) {background:linear-gradient(112deg,#eef7f3,#fffaf0)}
#dialog .folio :is(.link23 b,.next23 b,.suit23 b,.tabs23 button,.bonus23,.suit23 button,.signal div,.gift b,.top22,.bonus22 b,.modes22 button,.rates22 b,.payout22 b,.cash22,.preview15>div,.stats15 span,.waves22 span,.gear15 span,.gain15 b,.tip21 b,.replay21 b,.signal div,.page29,.work-line.work-legend,.debrief17 b,.choose15 button,.kits button,.destinations button,.performance25 button,.langs26 button,.orders21 i){text-transform:none}
#dialog .folio :is(.link23 em,.task23 em,.task23 small,.detail15,.challenge small){color:var(--ink2)}
#dialog .folio .task23 b{font:600 16px/1.15 Barlow,sans-serif}
#dialog .folio :is(.link23 em,.task23 em){font-size:14px}
#dialog .folio :is(.link23>svg,.next23>svg,.hub32>svg){color:var(--teal)}
/* Pastille, piste et état des primes. */
#dialog .folio .summary>div,#dialog .folio .track23,#dialog .folio .site-bar{background:#e8dcc0}
#dialog .folio .summary i{background:#e3a12f}
#dialog .folio .track23 i{background:#1f9e86}
#dialog .folio .ready23{background:linear-gradient(110deg,#fff1cf,#fffaf0);border-color:#e3a12f}
#dialog .folio .ready23 .track23 i{background:#e3a12f}
#dialog .folio .got23{background:#f1f5ee;border-color:#cfe0d2}
#dialog .folio .got23 .pay23{background:#d6eee2;color:#1f7a55}
#dialog .folio :is(.pay23,.suit23 button):disabled,#dialog .folio .bonus23:disabled{background:#ece2cf;color:#8b7f6a;border-color:var(--line)}
#dialog .folio .bonus23{background:#1f8a5b;color:#fff;border-color:#17704a}
#dialog .folio .task23.elite29{border-color:#e3a12f}
/* Onglets du journal : une rangée de quatre. */
#dialog .folio .tabs23{background:#efe2c6;border-color:#dcc79e}
#dialog .folio .tabs23 button{color:var(--ink2);flex:1 1 0;font-size:16px;min-height:40px;padding:0 2px}
#dialog .folio .tabs23 button[aria-pressed=true]{color:#fff8ea;background:#0f3a48;box-shadow:0 2px #0a2530}
#dialog .folio .status23{color:var(--teal)}
#dialog .folio .status23 b{color:var(--acc)}
#dialog .folio .banner23 b{color:#fff4d9;font-size:22px;text-transform:none}
#dialog .folio .banner23 small{color:#ffd46f;font-size:13px}
#dialog .folio .banner23{border-color:#c7a26a}
.all32{margin:2px 0 10px}
.back32{display:flex;align-items:center;gap:6px;background:none;border:0;padding:4px 0 10px;color:var(--acc);font:800 16px/1 Cond,sans-serif}
.back32 svg{width:18px;height:18px;transform:scaleX(-1)}
.hub32{display:flex;align-items:center;gap:12px;width:100%;margin:0 0 9px;padding:10px 12px;border-radius:13px;text-align:left}
.hub32>span:not(.badge23){flex:1;min-width:0}
.hub32 b{display:block;font:800 18px/1.1 Cond,sans-serif;color:var(--ink)}
.hub32 small{display:block;margin-top:3px;font:600 14px/1.15 Barlow,sans-serif;color:var(--ink2)}
.hub32 em{font:800 14px/1 Cond,sans-serif;font-style:normal;color:#fff;background:#e0443a;border-radius:10px;padding:3px 7px}
.hub32>svg{width:20px;height:20px;flex:none}
/* Saison : la piste des cinq paliers. */
.how32{margin:0 0 10px}
.how32 summary{cursor:pointer;color:var(--acc);font:800 16px/1.2 Cond,sans-serif;padding:6px 0}
.how32 p{font-size:14px!important;margin:4px 0 8px!important}
.track32{display:flex;gap:8px;overflow-x:auto;scroll-snap-type:x mandatory;padding:2px 2px 8px;margin:0 -2px}
.tier32{flex:0 0 112px;scroll-snap-align:start;display:flex;flex-direction:column;gap:6px;padding:9px 8px;border-radius:12px;background:var(--card);border:1px solid var(--line)}
.tier32>b{font:800 16px/1 Cond,sans-serif;color:var(--acc)}
.tier32 span,.tier32 em{font:600 14px/1.15 Barlow,sans-serif;font-style:normal;color:var(--ink);min-height:32px}
.tier32 em{color:#8a5a12;border-top:1px dashed var(--line);padding-top:6px}
.tier32 .pay23{width:100%;min-height:38px;font-size:16px}
.tier32.ready32{border-color:#e3a12f;background:linear-gradient(#fff1cf,#fffaf0)}
.tier32.got32{opacity:.62}
.tier32.next32{border:2px solid #0f3a48}
.more32{background:#efe2c6!important;color:var(--acc)!important;border-color:#dcc79e!important}
/* Radio. */
#dialog .folio .signal div{color:var(--teal)}
#dialog .folio .signal i{background:#e8dcc0}
#dialog .folio .gift{color:var(--ink2);font-size:14px}
#dialog .folio .gift b{color:var(--ink);font-size:18px}
#dialog .folio .gift svg:first-child{background:#e6f1ef;color:#127a8a}
#dialog .folio .gift.bounty svg:first-child{color:#b5650a}
#dialog .folio .gift.guard svg:first-child{color:#1f8a5b}
#dialog .folio .gift svg:last-child{color:#b5650a}
#dialog .folio .gift:disabled{background:#f3ead7;border-color:#e6d9bd}
#dialog .folio .challenge{border-top-color:#dcc79e}
#dialog .folio :is(.radio-tip,.challenge p){font-size:14px}
/* Commandes, caravane, nuit. */
#dialog .folio :is(.night22,.order22,.payout22){--teal:#127a6a;--gold:#a8620a;color:var(--ink)}
#dialog .folio :is(.night22 p,.order22 p){font-size:14px;color:var(--ink2)}
#dialog .folio .deficit22{background:#fff3dc;color:#8a4b00;border-left-color:#e3a12f;font-size:14px}
#dialog .folio :is(.meter22 i,.payout22 i){background:#e8dcc0}
#dialog .folio .cash22{background:#1f8a5b;color:#fff;border-color:#17704a}
#dialog .folio .cash22:disabled{background:#ece2cf;color:#8b7f6a;border-color:var(--line)}
#dialog .folio .pay{color:var(--acc);border-top-color:#dcc79e}
#dialog .folio .payout22>div span{color:var(--ink2)}
#dialog .folio .payout22 button{border-top-color:var(--line)}
#dialog .folio :is(.waves22>div,.modes22 button){background:var(--card);border-color:var(--line);color:var(--ink)}
#dialog .folio .waves22 span{color:var(--ink3)}
#dialog .folio .waves22>div:nth-child(2) svg{color:#b5650a}
#dialog .folio .waves22>div:last-child svg{color:#c4452c}
#dialog .folio .modes22 button{color:var(--ink2)}
#dialog .folio .modes22 button[aria-pressed=true]{background:#def3ea;color:#0f5a40;border-color:#127a6a}
#dialog .folio .red22 .modes22 button[aria-pressed=true]{background:#fbe3dc;color:#8a2b17;border-color:#d9583b}
#dialog .folio .red22 .waves22>div{background:#fbeae4;border-color:#e3a08e}
#dialog .folio .bonus22{background:#fff3dc;color:#8a4b00}
#dialog .folio .kits button{background:var(--card);color:var(--ink2);border-color:var(--line)}
#dialog .folio .kits button[aria-pressed=true]{background:#def3ea;border-color:#1f8a5b;color:#0f5a40}
#dialog .folio :is(.gear15 span,.gain15 b){color:var(--teal)}
#dialog .folio .forecast p{font-size:14px}
/* Arsenal : le plan de l'arme reste une illustration sombre. */
#dialog .folio .choose15 button{background:var(--card);color:var(--ink2);border-color:var(--line)}
#dialog .folio .choose15 button[aria-pressed=true]{background:#e7f1f3;color:var(--acc);border-color:var(--acc);box-shadow:inset 0 0 0 1px var(--acc)}
#dialog .folio :is(.choose15 button b,.choose15 button i){color:#1f8a5b}
#dialog .folio .choose15 button i svg{color:#8a8a80}
#dialog .folio .preview15 small,#dialog .folio .preview15 p{color:#c1d9e3}
#dialog .folio .rack15 p{font-size:14px}
#dialog .folio .evo29{color:var(--gold)}
#dialog .folio .lock15{background:#fff3dc;color:#8a4b00}
/* Bilan de la nuit : une affiche claire. */
#dialog .folio .results{background:radial-gradient(ellipse at 50% 30%,#fff3d2,#f1dfb5 75%);border-color:#dcc08a}
#dialog .folio .results strong{color:var(--ink)}
#dialog .folio .results small{color:var(--acc)}
#dialog .folio :is(.results span,.pay span){color:var(--ink2)}
#dialog .folio .medal{color:#8b8b80;font-size:16px}
#dialog .folio .medal.earned{color:var(--ink)}
#dialog .folio .refuge-result b,#dialog .folio .debrief17 b{color:var(--gold)}
#dialog .folio .refuge-result,#dialog .folio .debrief17{color:var(--ink2)}
/* Réglages. */
#dialog .folio :is(.mix20,.langs26){color:var(--ink)}
#dialog .folio .mix20 output,#dialog .folio .performance25 output{color:var(--teal)}
#dialog .folio .langs26 svg,#dialog .folio .performance25 button svg{color:var(--teal)}
#dialog .folio .langs26 button,#dialog .folio .performance25 button{color:var(--ink2)}
#dialog .folio .performance25 button{background:#fff;border-color:var(--line);font-size:16px}
#dialog .folio .performance25 button small{color:var(--ink3)}
#dialog .folio .performance25 button[aria-pressed=true],#dialog .folio .langs26 button[aria-pressed=true]{color:#102d36;background:#ffc35c;border-color:#e3a12f}
#dialog .folio .performance25 button[aria-pressed=true] :is(svg,small){color:#173e4c}
#dialog .folio .performance25 p{color:var(--ink2);font-size:13px}
#dialog .folio .row{border-bottom-color:#dcc79e;color:var(--ink);font-size:16px}
#dialog .folio .row b{color:var(--gold)}
#dialog .folio .row[data-cmd=erase]{color:#c4452c}
/* Carte. */
#dialog .folio .destinations button{background:var(--card);border-color:var(--line);color:var(--ink);font-size:16px}
#dialog .folio .destinations button:first-child{background:#ffbf51;color:var(--navy,#0a2634);border-color:#e3a12f}
#dialog .folio .map-box{color:#e8f1ef}
/* Chantier. */
#dialog .folio .work-head{color:var(--gold)}
#dialog .folio .work-head h3{color:var(--ink)}
#dialog .folio :is(.work-line,.work-balance){color:var(--ink);border-bottom-color:#dcc79e}
#dialog .folio .work-line .lacking{color:#c4452c}
#dialog .folio .work-line .funded{color:#1f8a5b}
#dialog .folio .work-line.work-legend{color:var(--ink3)}
#dialog .folio .work :is(.work-note,.work-tip){color:var(--ink2);font-size:14px}
#dialog .folio .work .work-tip{color:#8a4b00}
#dialog .folio .work-balance{background:#e3f3ea;color:#0f5a40}
#dialog .folio .work .work-back{color:var(--acc)}
#dialog .folio .work .deposit{background:#e3f3ea;border-color:#1f8a5b;color:#0f5a40}
#dialog .folio .orders21 li{color:var(--ink2)}
#dialog .folio .orders21 i{border-color:#c9b48a;color:var(--ink2)}
#dialog .folio .orders21 .now{background:#fff1cf;color:#8a4b00}
#dialog .folio .perk29 small{color:var(--ink2)}
#dialog .folio .reroll29 b{color:#127a8a}
#dialog .folio .own29{font-size:14px}
/* Aide : six fiches, une idée chacune. */
.help32{display:flex;gap:12px;align-items:flex-start;padding:12px;margin:0 0 9px;border-radius:13px;background:var(--card);border:1px solid var(--line)}
.help32 .hi32{flex:none;width:42px;height:42px;border-radius:12px;display:grid;place-items:center;background:#e6f1ef;color:var(--acc)}
.help32 .hi32 svg{width:24px;height:24px}
#dialog .folio .help32 h3{margin:2px 0 4px}
#dialog .folio .help32 p{margin:0;font-size:14px;line-height:1.3}
#dialog .folio .replay21{background:#0f3a48;border-color:#0f3a48}
#dialog .folio .replay21 b{color:#ffd46f}
/* Commerce à l'étal. */
.commerce32 .order22{margin:0 0 12px}
.meds32 .top22{display:flex;align-items:center;gap:6px}
.meds32 .top22 b{flex:1}
/* Boutique : la carte Ravitaillement, l'onglet Défis rangé dans le Journal. */
.shop-tabs [data-tab="quests"]{display:none!important}
.supply32{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:0 0 6px}
.sup32{display:flex;flex-direction:column;align-items:center;text-align:center;gap:3px;padding:10px 6px;border-radius:13px;background:#fffaf0;border:1px solid #e6cf9f}
.sup32i{font-size:26px;line-height:1}
.sup32>b{font:800 16px/1.1 Cond,sans-serif;color:#15333e;display:flex;align-items:center;gap:2px}
.sup32 .odds31{width:20px;height:20px;font-size:12px;margin-left:2px}
.sup32>small{font:600 13px/1.15 Barlow,sans-serif;color:#5b6a70;min-height:30px}
.sup32b{display:flex;flex-direction:column;gap:5px;width:100%;margin-top:auto}
.sup32b .btn{width:100%;min-height:38px;padding:4px 2px;font-size:15px}
.shop-body .note.arms32{margin:4px 3px 10px}
/* Quatre tailles de texte, casse normale : boutique et fiches. */
.shop-body h3{font-size:16px!important;letter-spacing:.01em!important;text-transform:none!important}
.shop-body .note,.sheet-body .note{font-size:13px}
.shop-tabs button{font-size:16px}
/* Dépôt : un liseré orange au lieu du badge « chantier ». */
.res-grid [data-take] em{display:none!important}
.res-grid [data-take].need{border-color:#e98a2b!important;box-shadow:inset 0 0 0 2px #e98a2b}
.need32{display:flex;align-items:center;gap:7px;margin:2px 3px 0}
.need32 i{width:16px;height:12px;border-radius:3px;border:2px solid #e98a2b;flex:none}
.bld32 span{font-weight:600}
/* Tailles restantes ramenées à 16 (titres de carte) ou 13 (détails). */
#dialog .folio :is(.status23 b,.top22 b,.rates22 b,.signal div,.mix20 span,.payout22 b,.pay,.link23 b,.bonus23){font-size:16px}
#dialog .folio :is(.performance25 output,.mix20 output){font-size:13px}
.shop-body .card-title,.sheet-body .card-title{font-size:16px}
'''


def apply(s, item, name):
    old, new = item
    if old is None:
        start, end, rep = new[0], new[1], new[2]
        excl = len(new) > 3
        if s.count(start) != 1 or s.count(end) < 1:
            sys.exit(f'{name}: bornes introuvables : {start[:60]!r} / {end[:40]!r}')
        i = s.index(start)
        j = s.index(end, i)
        if not excl:
            j += len(end)
        return s[:i] + rep + s[j:]
    n = s.count(old)
    if n != 1:
        sys.exit(f'{name}: ancre trouvée {n} fois : {old[:70]!r}')
    return s.replace(old, new, 1)


def main():
    for path in BUNDLES:
        s = path.read_text(encoding='utf-8')
        if MARK in s:
            continue
        if '/*p217*/' not in s:
            sys.exit(f'{path}: patch217 absent')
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
