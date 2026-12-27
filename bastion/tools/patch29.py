"""Branche play29.js (pubs AdMob, achats Google Play, transfert de partie) dans le moteur 2.9.

Le moteur de la ligne 2.9 est du JavaScript deja compile (voir v2.9.0/FICHE.md). Ce script y
fait des remplacements exacts, dans les deux editions (avec et sans menu de test). Chaque
point d'ancrage doit exister une seule fois, sinon le script s'arrete sans rien ecrire.
Deja applique : il ne refait rien.

    python3 tools/patch29.py
"""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent / 'v2.9.0'
MARK = '/*p29*/'

OFFERS = r'''// Offres payantes (Google Play) : voir play29.js. Les identifiants sont ceux de la console Play.
const P29 = [
  { id: "starter", name: "Pack du survivant", icon: "🎁", desc: "300 💎, 2 coffres de pièces et la tenue Rôdeur de nuit", once: !0, gems: 300 },
  { id: "noads", name: "Sans pub", icon: "🚫", desc: "Les récompenses 📺 sans regarder de vidéo, avec les mêmes limites par jour", once: !0, gems: 0 },
  { id: "monthly", name: "Ravitaillement mensuel", icon: "📦", desc: "300 💎 tout de suite, puis 40 💎 chaque jour pendant 30 jours", gems: 300 },
  { id: "gems_s", name: "Bourse de gemmes", icon: "💎", desc: "80 gemmes", gems: 80 },
  { id: "gems_m", name: "Coffret de gemmes", icon: "💎", desc: "500 gemmes (+25 %)", gems: 500 },
  { id: "gems_l", name: "Malle de gemmes", icon: "💎", desc: "1 200 gemmes (+50 %)", gems: 1200 },
  { id: "gems_xl", name: "Trésor de gemmes", icon: "💎", desc: "2 800 gemmes (+75 %)", gems: 2800 },
  { id: "gems_xxl", name: "Réserve du bastion", icon: "💎", desc: "7 500 gemmes (+90 %)", gems: 7500 },
];
// Pas d'achat pendant une bataille, un siege, un exercice ou en Exploration : ces parties
// ont leur propre profil et ne doivent pas recevoir un vrai achat.
const off29 = () => !window.play29 || xs || rehearsal21 || siegeRun20 || document.body.classList.contains("lab-running");
function card29(p) {
  const s = window.play29,
    tag = p.id.startsWith("gems_") && !w.firstBuy ? ' <span class="tag">×2 1er achat</span>' : "";
  return us(p.icon, p.name + tag, p.desc,
    s.canBuy(p.id)
      ? `<button class="btn real" data-buy29="${p.id}">${s.price(p.id)}</button>`
      : '<button class="btn" disabled>Indisponible</button>',
    p.id === "starter" ? "gold" : "");
}
function top29() {
  return off29() || am("starter") ? "" : "<h3>Offre de bienvenue</h3>" + card29(P29[0]);
}
function offers29() {
  if (off29()) return "";
  let h = "<h3>Offres</h3>";
  for (const p of P29.slice(1)) if (!(p.once && am(p.id))) h += card29(p);
  return h + `<p class="note">${window.play29.note()}</p>`;
}
// Donne un achat paye. Le jeton Google Play evite de le donner deux fois ; la partie est
// enregistree avant de consommer ou valider l'achat aupres de Google Play.
function grant29(id, token, done) {
  const p = P29.find((x) => x.id === id);
  if (!p) return;
  w.tokens29 = Array.isArray(w.tokens29) ? w.tokens29 : [];
  p.once && !am(id) && w.owned.push(id);
  if (!done && !w.tokens29.includes(token)) {
    let g = p.gems;
    id.startsWith("gems_") && !w.firstBuy && ((g *= 2), (w.firstBuy = !0));
    if (id === "starter") {
      gr(dr() * 20, wu(), 16);
      w.outfits.includes("night") ? (g += 120) : w.outfits.push("night");
    } else if (id === "monthly")
      w.monthly = { until: Math.max(_s(), w.monthly.until) + 30 * 864e5, last: "" };
    g > 0 && to(g);
    w.tokens29.push(token);
    w.tokens29.length > 60 && w.tokens29.splice(0, w.tokens29.length - 60);
    Lt(g > 0 ? `${p.icon} ${p.name} : +${g} 💎 !` : `${p.icon} ${p.name} : c’est à toi !`);
    Ts();
  }
  jt();
  done || window.play29.finish(id, token);
  P0();
}
function buy29(id) {
  if (off29()) return;
  window.play29.buy(id).then((r) => {
    r && grant29(r.id, r.token);
    P0();
  });
  P0();
}
// Appele avec le reste de la boutique : achats en attente, puis l'offre de bienvenue,
// une seule fois, juste apres la premiere nuit tenue.
function tick29() {
  if (off29()) return;
  const q = window.play29.drain();
  q && q.forEach((r) => grant29(r.id, r.token, r.done));
  if (am("starter") || w.seen.includes("offer:starter") || !w.seen.includes("camp-kit") || w.phase === "night" ||
    tt.modal.classList.contains("show") || tt.shop.classList.contains("show") || !window.play29.canBuy("starter")) return;
  w.seen.push("offer:starter");
  jt();
  const p = P29[0];
  fr(`<div class="modal-big">${p.icon}</div><h2>${p.name}</h2><p>${p.desc}</p><p class="muted">Offre unique · ${window.play29.price("starter")}</p><button class="btn real" data-see29>Voir l’offre</button>`);
  tt.modal.querySelector("[data-see29]").addEventListener("click", () => {
    tt.modal.classList.remove("show");
    i7("shop");
  });
}
function P0() {'''

PATCHES = [
    # Pub recompensee : une vraie video quand AdMob est la, sinon comme en 2.9.0.
    ('function UU(){return Promise.resolve(true)}',
     'function UU(t,n){' + MARK + 'return n||!window.play29?Promise.resolve(true):window.play29.rewarded(t)}\n'
     'window.play29&&(window.play29.say=(s)=>Lt(s));'),
    ('const ph = (n, t, e) =>',
     'const ad29 = () => (window.play29 ? window.play29.adIcon(am("noads")) : "⚡");\nconst ph = (n, t, e) =>'),
    ('? `<button class="btn ad" ${t}>⚡ ${e}</button>`',
     '? `<button class="btn ad" ${t}>${ad29()} ${e}</button>`'),
    ('<button class="btn ad" data-keep>⚡ Le récupérer</button>',
     '<button class="btn ad" data-keep>${ad29()} Le récupérer</button>'),
    ('<button class="btn ad" data-double>⚡ Doubler : ${n.coins * 2} pièces</button>',
     '<button class="btn ad" data-double>${ad29()} Doubler : ${n.coins * 2} pièces</button>'),
    ('Gs(tt.adPill, "⚡ Ventes ×2 · 5 min")',
     'Gs(tt.adPill, ad29() + " Ventes ×2 · 5 min")'),
    # Boutique : offre de bienvenue en haut, offres payantes en bas.
    ('function P0() {', OFFERS),
    ('((n = "<h3>Ravitaillement gratuit</h3>"),',
     '((n = top29() + "<h3>Ravitaillement gratuit</h3>"),'),
    ("(n += '<p class=\"note\">Les bonus gratuits se renouvellent chaque jour à minuit.</p>'));",
     "(n += offers29() + '<p class=\"note\">Les bonus gratuits se renouvellent chaque jour à minuit.</p>'));"),
    ('  if (e.login !== void 0) JX();',
     '  if (e.buy29) return buy29(e.buy29);\n  if (e.login !== void 0) JX();'),
    ('((Jg = 20), n7(), alert23(), tt.shopBtn.classList.toggle("off", !sv()));',
     '((Jg = 20), n7(), alert23(), tick29(), tt.shopBtn.classList.toggle("off", !sv()));'),
    # Les achats valent pour les deux cartes : ils vont dans le profil commun.
    ('tesla22:n.tesla22,',
     'tesla22:n.tesla22,owned:n.owned,firstBuy:n.firstBuy,monthly:n.monthly,tokens29:n.tokens29,'),
    ('Number.isInteger(t.tesla22)&&(n.tesla22=t.tesla22),',
     'Number.isInteger(t.tesla22)&&(n.tesla22=t.tesla22),'
     'Array.isArray(t.owned)&&(n.owned=[...new Set([...(n.owned||[]),...t.owned])]),'
     't.firstBuy&&(n.firstBuy=!0),'
     't.monthly&&typeof t.monthly.until=="number"&&t.monthly.until>=((n.monthly&&n.monthly.until)||0)&&(n.monthly={...t.monthly}),'
     'Array.isArray(t.tokens29)&&(n.tokens29=t.tokens29),'),
    # Reglages : exporter ou importer la partie, restaurer les achats, consentement des pubs.
    ("+row('motion','Animations réduites',cfg.calm?'Oui':'Non');",
     "+row('motion','Animations réduites',cfg.calm?'Oui':'Non')+(window.play29&&!rehearsal21&&!xs?window.play29.panel():'');"),
]


def patch(path: Path) -> str:
    text = path.read_text(encoding='utf-8')
    if MARK in text:
        return 'deja fait'
    for old, new in PATCHES:
        n = text.count(old)
        if n != 1:
            sys.exit(f'{path}: ancrage trouve {n} fois : {old[:70]!r}')
        text = text.replace(old, new)
    path.write_text(text, encoding='utf-8')
    return f'{len(PATCHES)} retouches'


def page(path: Path) -> str:
    html = path.read_text(encoding='utf-8')
    tag = '<script src="./play29.js"></script>'
    if tag in html:
        return 'deja fait'
    anchor = '<script type="module" crossorigin'
    if html.count(anchor) != 1:
        sys.exit(f'{path}: script du moteur introuvable')
    path.write_text(html.replace(anchor, tag + '\n    ' + anchor), encoding='utf-8')
    return 'play29.js charge'


if __name__ == '__main__':
    targets = [next((ROOT / 'assets/public/assets').glob('index*.js')), next((ROOT / 'normal').glob('index*.js'))]
    for p in targets:
        print(p.relative_to(ROOT), patch(p))
    print('assets/public/index.html', page(ROOT / 'assets/public/index.html'))
