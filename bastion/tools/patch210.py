"""Lot 2 de la 2.10 : premieres minutes et retour du joueur, dans le moteur compile de la 2.9.

- Prologue : un nouveau joueur commence par la bataille du Refuge (la rejouer de la ville, sans
  sauvegarde), coupee quand la horde enfonce le rempart, puis retour trois semaines plus tot
  dans la vallee. Reglages → Revoir le prologue la relance (play29.js).
- Premier jour plus court : les deux premiers chantiers coutent moins cher.
- Notifications locales (play29.js) : coffre gratuit pret, reserve pleine, rappels a 22 h et
  72 h. Demande d'autorisation apres la deuxieme nuit tenue.
- Bon retour : le bouton Doubler (pub) est propose des 30 pieces et 5 minutes d'absence, et
  l'ecran rappelle le coffre gratuit s'il est pret.

Meme principe que patch29.py : remplacements exacts, chaque ancrage present une seule fois dans
chaque edition, rien n'est ecrit sinon. Deja applique : ne refait rien.

    python3 tools/patch210.py
"""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent / 'v2.9.0'
MARK = '/*p210*/'

PROLOGUE = (
    "const prologue29=(()=>{" + MARK + "try{const f=sessionStorage.getItem('db.prologue29');"
    "sessionStorage.removeItem('db.prologue29');return f==='1'}catch{return false}})();\n"
    "const L29=(a,b)=>{try{return localStorage.getItem('db.language26')==='en'?b:a}catch{return a}};\n"
    "function best20(){"
)

END = r'''// Fin du prologue : rien n'a ete enregistre (bataille rejouee), on ouvre la vallee.
function end29() {
  fr(
    `<div class="modal-big">📻</div><h2>Trois semaines plus tôt</h2>
    <p>Avant le Refuge, il y avait la vallée : un camp en ruine, une radio, et la voix d’Iris.</p>
    <p class="muted">Bâtis ton camp, tiens tes premières nuits, puis prends la route de la ville.</p>`,
    () => {
      try { sessionStorage.setItem("db.after29", "1"); } catch {}
      location.reload();
    },
  );
}
function zq(n) {
  if (prologue29) return end29();'''

NOTES = r'''// Rappels proposes a Android quand le joueur quitte le jeu (voir play29.js : api.plan).
function notes29() {
  if (!window.play29 || xs || xu || rehearsal21 || siegeRun20 || document.body.classList.contains("lab-running")) return [];
  const now = Date.now(), out = [], chest = w.chestAt - _s();
  if (chest > 0)
    out.push({ id: 2901, at: now + chest,
      title: L29("Coffre du ravitailleur", "Supply chest"),
      body: L29("Ton coffre gratuit est prêt au camp. Viens le récupérer !", "Your free chest is ready at camp. Come and grab it!") });
  const full = C7();
  if (w.cycle && sc.length > 0 && full >= 3600)
    out.push({ id: 2902, at: now + full * 1e3,
      title: L29("Réserve pleine", "Storage full"),
      body: L29("Tes survivants ont rempli la réserve. Au-delà, ils ne produisent plus rien.", "Your survivors filled the storage. They won't produce anything more until you return.") });
  out.push({ id: 2903, at: now + 22 * 36e5,
    title: L29("Le camp t’attend", "Your camp is waiting"),
    body: L29("Des zombies rôdent autour de la palissade. Reviens défendre le camp !", "Zombies are prowling around the wall. Come back and defend the camp!") });
  out.push({ id: 2904, at: now + 72 * 36e5,
    title: "Dernier Bastion",
    body: L29("Iris n’a plus de nouvelles de toi. Le camp tient encore… pour l’instant.", "Iris hasn't heard from you. The camp is still standing… for now.") });
  return out;
}
const plan29 = (away) => window.play29 && window.play29.plan(away ? notes29() : []);
// Une seule fois, apres la deuxieme nuit tenue, de jour et sans autre fenetre ouverte.
function ask29() {
  if (off29() || !window.play29.notifyAsk || !window.play29.notifyAsk() || (w.stats.nights || 0) < 2 || w.phase === "night" ||
    tt.modal.classList.contains("show") || tt.shop.classList.contains("show") || document.body.classList.contains("sheet-open")) return;
  try { localStorage.setItem("play29.notify", "later"); } catch {}
  fr(`<div class="modal-big">🔔</div><h2>Rester prévenu ?</h2>
    <p>Je te préviens quand ton coffre gratuit est prêt ou que ta réserve est pleine. Jamais la nuit.</p>
    <button class="btn real" data-notify29>🔔 Oui, préviens-moi</button>
    <p class="muted">Modifiable dans les Réglages.</p>`);
  tt.modal.querySelector("[data-notify29]").addEventListener("click", () => {
    tt.modal.classList.remove("show");
    window.play29.askNotify();
  });
}
function h2() {'''

PATCHES = [
    # Prologue : drapeau de session, carte de la ville, bataille rejouee sans sauvegarde.
    ('function best20(){', PROLOGUE),
    ('if(siegeRun20)return "ville";', 'if(siegeRun20||prologue29)return "ville";'),
    ('const n = siegeRun20||sessionStorage.getItem(t4) === "1";',
     'const n = siegeRun20||prologue29||sessionStorage.getItem(t4) === "1";'),
    # Coupe 7 s apres l'effondrement du rempart (phase 3, SECOURS) : la horde deborde.
    ('((this.safe = !1), (this.locked = !1));if(siegeRun20)return this.assault20(s,e);',
     '((this.safe = !1), (this.locked = !1));if(siegeRun20)return this.assault20(s,e);'
     'if(prologue29&&this.phase===3&&this.t>7&&this.fadeT<0)this.startFade();'),
    ('this.escaped?"Depuis les urgences',
     'prologue29?L29("Le Refuge tombe… Tout avait commencé trois semaines plus tôt.","The Shelter falls… It all began three weeks earlier."):this.escaped?"Depuis les urgences'),
    ('function zq(n) {', END),
    # Premier lancement : Jouer ouvre le prologue ; au retour, la vallee demarre seule.
    ('function begin(){\n  cover.hidden=true;resume();',
     'function first29(){\n'
     '  if(xu||Z||xs||rehearsal21||siegeRun20||document.body.classList.contains(\'lab-running\'))return false;\n'
     '  if(!(w.obj===0&&!w.cycle&&!w.playTime&&!w.built.length&&!w.intro21))return false;\n'
     '  try{if(localStorage.getItem(\'db.prologue29\'))return false;localStorage.setItem(\'db.prologue29\',\'1\');'
     'sessionStorage.setItem(\'db.prologue29\',\'1\')}catch{return false}\n'
     '  location.reload();return true\n'
     ' }\n'
     ' function begin(){\n  if(first29())return;\n  cover.hidden=true;resume();'),
    (' launch.onclick=begin;',
     ' launch.onclick=begin;\n'
     ' try{if(sessionStorage.getItem(\'db.after29\')){sessionStorage.removeItem(\'db.after29\');setTimeout(begin,400)}}catch{}'),
    # Premier jour : 15 et 25 pieces au lieu de 25 et 40.
    ('cost: { coins: 25 },\n      after: 3,', 'cost: { coins: 15 },\n      after: 3,'),
    ('cost: { coins: 40 },\n      after: 4,', 'cost: { coins: 25 },\n      after: 4,'),
    # Notifications : prevues en quittant, effacees au retour.
    ('function h2() {', NOTES),
    ('(bv(), document.hidden ? jt() : (mm.getDelta(), yv()));',
     '(bv(), document.hidden ? jt() : (mm.getDelta(), yv()), plan29(document.hidden));'),
    ('((n5 = !0), bv(), edition?.suspend(), jt(),wake25());',
     '((n5 = !0), bv(), edition?.suspend(), jt(),wake25(),plan29(!0));'),
    ('((n5 = !1), bv(), mm.getDelta(),wake25());',
     '((n5 = !1), bv(), mm.getDelta(),wake25(),plan29(!1));'),
    ('tick29(), tt.shopBtn', 'tick29(), ask29(), tt.shopBtn'),
    # Bon retour : Doubler plus souvent, et le coffre gratuit s'il attend.
    ('e = n.coins >= 100 && n.secs >= 900 && Wr("offline") > 0;',
     'e = n.coins >= 30 && n.secs >= 300 && Wr("offline") > 0;'),
    ('${e ? `<button class="btn ad" data-double>',
     '${Rf() ? `<p class="muted">🎁 Ton coffre gratuit t’attend dans la boutique.</p>` : ""}\n'
     '    ${e ? `<button class="btn ad" data-double>'),
]


def patch(path: Path) -> str:
    text = path.read_text(encoding='utf-8')
    if MARK in text:
        return 'deja fait'
    if '/*p29*/' not in text:
        sys.exit(f'{path}: lancer d abord tools/patch29.py')
    for old, new in PATCHES:
        n = text.count(old)
        if n != 1:
            sys.exit(f'{path}: ancrage trouve {n} fois : {old[:70]!r}')
        text = text.replace(old, new)
    path.write_text(text, encoding='utf-8')
    return f'{len(PATCHES)} retouches'


if __name__ == '__main__':
    targets = [next((ROOT / 'assets/public/assets').glob('index*.js')), next((ROOT / 'normal').glob('index*.js'))]
    for p in targets:
        print(p.relative_to(ROOT), patch(p))
