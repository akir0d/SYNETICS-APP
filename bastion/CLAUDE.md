# Dernier Bastion — conventions de travail

Jeu web (Three.js + Vite) empaqueté pour Android avec Capacitor 7 (`android/`).

## Ligne de travail : la 2.9

Depuis la 2.9.1, on part de la **2.9.0 du propriétaire** (`v2.9.0/`, voir `v2.9.0/FICHE.md`) :
le jeu y est du JavaScript **déjà compilé** (`v2.9.0/assets/public`), modifié directement version
après version. Les sources TypeScript de `src/` sont l'ancienne ligne (0.27.x) et ne servent plus à
l'APK. Toute modification du moteur se fait dans `v2.9.0/assets/public/assets/index-*.js` **et**
dans `v2.9.0/normal/index-*.js` (édition sans menu de test), de même pour `edition.css`.

## Interface

`docs/interface.md` : revue de l'interface (mesures écran par écran, règles, lots UI-1 à UI-3).
La relire avant de toucher à l'écran de jeu ou aux menus, et refaire la mesure après chaque lot.

- `tools/patch217.py` (UI-1, après `patch2162.py`) :
  - étiquettes du monde, de jour, dans `qn()` (vallée) et `ld()` (placement de la ville, `vq`) :
    `far31` = chantier loin du joueur (> 5 m) et hors objectif → nom sans coût ; bacs vides de
    l'étal cachés, bacs, bulles, murs et bâtiments à fouiller seulement près du joueur ; noms des
    survivants à moins de 3,6 m ; le dépôt n'affiche que son nom ; une fiche dépliée efface les
    étiquettes ;
  - « Ensuite » 6 s après chaque changement d'objectif (`next31`) ; messages sous l'objectif
    (`toast31`) ; jauge du générateur cachée de jour quand elle est vide ;
  - dépôt : boutons en haut, la fiche arrive repliée (`kf31`), ses boutons `.res-top31` marchent
    repliés ;
  - caravane : rond à jauge (`.ring31`) ; prête → livre, sinon page `car31` du dialogue ;
  - boutique : gratuit d'abord ; `card29` n'est plus appelé pour un produit qu'on ne peut pas
    acheter (offres, bienvenue, offre du moment, cases payantes de l'échelle) ; chances de la roue
    dans `odds31()` (bouton « ? ») ;
  - pause : résumé, « Reprendre », journal, puis commande et caravane ; radio : les bonus seuls.
- `tools/patch218.py` (UI-2, après `patch217.py`) :
  - Journal : onglets 0 Aujourd'hui (défis, série, missions de la semaine `view30w`), 3 Saison,
    7 Collection (`hub32` → 1 Succès, 2 Tenues, 5 Album, avec retour `back32`), 6 Carnet ; 8 = les
    30 paliers (`view29(true)`) ; l'ancien 4 renvoie à 0. Bannière = prochain gain. « Tout
    prendre » (`all32`) dès 2 primes : clique les boutons de prime un par un (mêmes règles) ;
  - Saison : piste `.track32` de 5 paliers ; rien d'Élite si `canBuy('pass_elite')` est faux et
    que l'Élite n'est pas possédée ;
  - étal : `findSite` donne `trade` aussi quand `com32()` a quelque chose (commande, caravane,
    médicaments en ville) ; page `work`/`trade` = commande (`orderCard22(true)`), caravane,
    médicaments (`meds32`), matériaux réservés. La pause n'affiche plus commande ni caravane ;
  - pause : « Reprendre » en tête ; objectif sans la ligne « Ensuite » ;
  - aide : `card32` (6 fiches, 2 pendant la bataille) ; dessins `hammer` et `radio` ;
  - boutique : `supply32()` (coffre, roue, gemmes), offres juste après l'offre du moment, onglet
    `quests` caché, carte « Armes » réduite à une note ;
  - dépôt : liseré orange (`.need`) et légende `[data-need32]` au lieu du badge ; bâtiment
    « Niveau N : … / Au niveau N+1 : … » ;
  - CSS : `#dialog .folio` en papier crème (variables `--ink`, `--acc`…), casse normale, tailles
    22 / 16 / 14 / 13. Les illustrations (bannière, plan d'arme, carte) restent sombres.
- `tools/patch219.py` (UI-3, après `patch218.py`) :
  - icônes : `tools/icons33.py` (55 icônes SVG, création propre, `design/icones-33.md`) et
    `EMO` (emoji → icône). `ic33(nom)` donne le SVG ; `emo33()` remplace les emoji dans le DOM,
    observé seulement dans `#dialog`, `.shop`, `.sheet`, `body > .modal` et `#field-action`
    (après la traduction). Un nouvel emoji dans un menu doit entrer dans `EMO`, sinon il reste
    tel quel ; l'écran de jeu et les étiquettes du monde gardent leurs emoji ;
  - objets du camp (CSS) : carnet (`.folio:has(.journal23)`), poste de radio (`.signal:has(i)`,
    touches `.gift`), caisse de Basile (`.shop`, enseigne `data-sign33` posée par `sign33()`
    dans `P0`), caisse du dépôt (`.sheet:has(.res-grid)`, de jour) ;
  - voix : caravane (`carCard31`, « Encore … » avec `noun33`), commande du marché, aide ;
    noms : roue, faveurs et calendrier de Basile, caisse du parachute (le coffre gratuit).

## Feuille de route

`docs/plan-30.md` : analyse du jeu, comparaison avec les jeux qui marchent et plan de 30
améliorations, avec leur statut. Le lire avant de proposer ou de lancer un lot, et mettre à jour
les statuts (⬜ / 🔶 / ✅) et le tableau des lots à chaque livraison.

## Numérotation des versions

Dans `android/app/build.gradle` (`versionName` et `versionCode`) :

- **Grande avancée** : le deuxième chiffre monte de **0.1** (0.1.0 → 0.2.0).
- **Correctif** : le troisième chiffre monte de **0.0.1** (0.1.0 → 0.1.1).
- `versionCode` : **+1 à chaque version**, quelle qu'elle soit.

## Livrer un APK testable

- `npm run apk` : copie le jeu de `v2.9.0/assets/public` (ou compile `src/` avec `SOURCE=ts`), synchronise Capacitor, construit l'APK **fast** et le dépose à
  la racine de `bastion/` sous `dernier-bastion-<version>-fast.apk` (l'ancien est supprimé).
- **Fast** : non débogable comme une release, mais même identifiant (`com.dernierbastion.jeu.debug`)
  et même signature que le debug : il s'installe par-dessus le précédent **en gardant la partie**.
- La signature vient de `android/keystore/bastion-debug.keystore`, versionnée volontairement
  (mot de passe public `android`). Ne jamais la remplacer : sinon l'APK suivant refuse de
  s'installer par-dessus et il faut désinstaller, ce qui efface la sauvegarde.
- Besoin d'un SDK Android : `android/local.properties` (ignoré) contient `sdk.dir=…`.
- Committer l'APK et pousser sur la branche de travail.
- **Version Play Store** (ligne 2.9) : `STORE=1 npm run apk` prend l'édition `v2.9.0/normal`, sans menu de test.
- Ancienne ligne 0.27.x : compiler avec `VITE_STORE=1` (`VITE_STORE=1 npm run build`, puis
  `npx cap sync android`) : le mode test secret (7 touches sur le titre) n'existe plus du tout.

## Icône

Ligne 2.9 : l'icône vient de `v2.9.0/icons.py` (PNG dans `v2.9.0/icons`, copiés dans `android/app/src/main/res/mipmap-*`). Ne pas lancer `npm run icons`, qui remettrait l'ancienne icône de `design/icon.svg`.

## Monétisation (ligne 2.9)

- `v2.9.0/assets/public/play29.js` : pubs récompensées AdMob (consentement UMP), achats Google
  Play Billing, export et import de la partie. Il parle au pont natif de Capacitor
  (`@capacitor-community/admob`, `@capgo/native-purchases`).
- `tools/patch29.py` le branche dans le moteur compilé (deux éditions), par remplacements exacts
  vérifiés ; `tools/web29.sh` le lance à chaque construction.
- **Rien n'est simulé** : sans Google Play, les offres payantes ne s'affichent pas (depuis 2.17,
  une ligne « Les achats ne sont pas disponibles sur cet appareil » les remplace ; avant, elles
  étaient grisées « Indisponible »). Dans un navigateur, les récompenses « pub » restent gratuites,
  comme en 2.9.0.
- Achats : la récompense est donnée et enregistrée (jeton dans `tokens29`), puis l'achat est
  consommé (gemmes, ravitaillement) ou validé (pack, sans pub). Les achats vont dans le profil
  commun : ils valent pour les deux cartes. Identifiants des produits : `store/publier.md`.
- Pubs de test de Google tant que `ADMOB_APP_ID` et `ADMOB_REWARDED_ID` ne sont pas fournis.
- Version Play Store : `tools/aab.sh` (clé d'envoi hors du dépôt, voir `store/publier.md`).

## Premières minutes et retour du joueur (ligne 2.9, depuis 2.11)

- `tools/patch210.py` (lancé par `tools/web29.sh` après `patch29.py`) :
  - **prologue** : au premier « Jouer » d'une partie neuve, la bataille du Refuge est rejouée
    sans sauvegarde (drapeau de session `db.prologue29`), coupée 7 s après l'effondrement du
    rempart, puis la vallée démarre seule (`db.after29`). Vu une fois : `localStorage`
    `db.prologue29`. Réglages → « Revoir le prologue » ;
  - premier jour : chantiers à 15 et 25 pièces (au lieu de 25 et 40) ;
  - notifications locales (`@capacitor/local-notifications`, `play29.js` : `api.plan`) prévues
    quand le joueur quitte le jeu, effacées à son retour, jamais entre 22 h et 9 h ; demande
    d'autorisation après la deuxième nuit tenue ; icône `res/drawable/ic_stat_bastion.xml` ;
  - « Bon retour » : Doubler (pub) dès 30 pièces et 5 min d'absence, rappel du coffre gratuit.

## Passe de saison (ligne 2.9, depuis 2.12)

- `tools/patch212.py` (après `patch210.py`) : saisons de 28 jours (la 1re commence le
  28/12/2026), 30 paliers de 100 ⭐ ; ⭐ : défi +20, bonus des trois défis +30, calendrier +10,
  nuit tenue +10, alerte rouge +50, ×2 le week-end. Piste gratuite et piste Élite (produit
  `pass_elite`, consommé, une fois par saison). Onglet « Saison » du Journal du camp. État
  `w.pass29` (copié dans le profil commun), tenues `saison29` et `elite29`.
- Les libellés des récompenses sont écrits dans la langue du joueur (`L29`) et marqués
  `data-native26` pour ne pas être retraduits.
- Offre de bienvenue : 72 h après sa première apparition (`w.starterUntil29`).

## Combat (ligne 2.9, depuis 2.13)

- `tools/patch213.py` (après `patch212.py`) :
  - **atouts de nuit** : au début de chaque vague (à partir de la nuit 2), le jeu se met en pause
    sur la page `perk29` : un atout parmi trois, jusqu'à l'aube. État dans `radio.watch`
    (`perks29`, `offer29`, `n29`). Cadence, dégâts, portée et critiques se cumulent
    (`edition.mod29`) ; vitesse, prime et gilet passent par `perk()` comme les bonus de la radio ;
    `vamp` rend 3 PV par élimination ;
  - **le Colosse** : toutes les 10 nuits (`w.boss29` = chapitres gagnés), une brute géante arrive à
    la vague 2 ; 3 phases (renforts à 66 % et 33 %), jauge `#boss29`, coffre du chapitre (pièces,
    gemmes, ⭐). Pas abattu à l'aube : il revient la nuit suivante ;
  - **arsenal** : `assault`, `flamer`, `sniper` (armurerie niv. 4, 6, 8) ; au niveau 10 une arme
    « évolue » (dégâts +25 %, une cible de plus, critique du fusil tous les 3 tirs) ;
  - **sensations** : ralenti et arrêt sur image (`ts29`, aucun si « calme »), série `#streak29`,
    vibrations `play29.buzz` (`@capacitor/haptics`, réglage « Vibrations », clé `db.haptics29`).

## Revenir chaque jour (ligne 2.9, depuis 2.14)

- `tools/patch214.py` (après `patch213.py`) ; état commun aux deux camps dans `w.life29`
  (copié dans le profil comme `pass29`) :
  - `wk` : **missions de la semaine** (7, nouvelles chaque lundi, `monday29`) ; compteurs `wk29(clé)`
    branchés sur les éliminations, l'aube, les caisses, les défis du jour et les pièces (`pv`, `gr`) ;
    +40 ⭐ par mission, coffre final (80 💎, pièces, 100 ⭐). Onglet « Semaine » du Journal ;
  - `st` : **série de jours** 🔥 (un jour compte dès que le jeu est ouvert) ; 20, 50, 150 💎 à 3, 7,
    30 jours, puis 30 💎 chaque semaine ; une série perdue se rattrape le jour même avec une pub
    (emplacement `streak29`, une fois par semaine) ;
  - `bk` : **retour** après 3 jours sans jouer (`localStorage` `db.seen29`, au plus une fois par
    7 jours) : 30 💎 et des pièces, puis mission « tiens la prochaine nuit » ;
  - `al` : **album** (onglet « Album ») : Campagne, Bestiaire, 8 messages d'Iris (un par caisse
    de secours, puis toutes les 3 caisses) ; prime par page complète.
- Ligne « Ensuite : … » sous l'objectif en cours (objectif suivant de `nm`).
- Traduction : un bloc marqué `data-native26` protège désormais aussi les textes de ses enfants.

## L'argent (ligne 2.9, depuis 2.15)

- `tools/patch215.py` (après `patch214.py`) ; état commun aux deux camps dans `w.life29`
  (`shop29()`) :
  - `of` : **offre du moment**, une seule à la fois, 24 h, jamais pendant l'offre de bienvenue,
    une même offre au plus tous les 3 jours : `pack_secours` après une nuit avec K.O.,
    `pack_colosse` le jour d'une nuit du Colosse. En haut de la boutique, avec le compte à rebours ;
  - `ch` : **échelle du ravitailleur**, 7 cases (gratuite, `echelle_1`, gratuite, `echelle_2`…),
    remise à zéro à chaque saison du passe ;
  - `wh` : **roue du ravitailleur**, 1 tour gratuit par jour, puis pub (`wheel29`, 2 par jour) ou
    20 💎 (5 par jour). Les chances sont affichées sur la carte ;
  - `fx` : **effets** achetés en gemmes : couleur de tir (`shotColor29`), traînée (`trail29`),
    feu d'artifice à l'aube (`dawnFx29`).
- Pendant la nuit, un K.O. propose de **se relever** (pub `revive29` ou 10 💎) : le K.O. est retiré
  du bilan. À l'aube, **prime de l'aube** (pub `dawn29`) : la paie de la nuit doublée.
- Atouts : **relancer** une fois par vague pour 15 💎. Série perdue : aussi rattrapable pour 50 💎.
- Les 5 nouveaux produits sont consommables (`play29.js`) et cachés de la liste générale (`hide`) :
  ils n'apparaissent qu'au bon moment. À créer dans Play Console : `store/publier.md`.

## Durée de vie (ligne 2.9, depuis 2.16)

- Rapport : `docs/duree-de-vie.md` (temps pour finir chaque carte, mesures, pistes). Le relire
  avant de toucher au rythme ou aux prix.
- `tools/patch216.py` (après `patch215.py`) :
  - **carnet du bâtisseur** : onglet « Carnet » du Journal (`view31c`, onglet 6) ; lignes calculées
    à chaque affichage (`cbRows31`) : chantiers du récit, camp niv. 5, bâtiments `Ei`, niveaux 5
    par groupe (`LVG31`, bâtiments de `K4` présents ou constructibles), équipement `LN` au
    maximum, arsenal (`hr` sans les armes `prize`). Primes dans `w.life29.cb[carte].got` ;
    étoiles `stars31()` : carte finie, + tous les bâtiments, + tout le reste ; tenue
    `batisseur29`, traînée `gild` (prix 0 : jamais en vente) ;
  - **marché** : `marketPrize()` = 10 % d'un coffre (`dr()`), sans plafond ;
  - **caravane** : `w.car29` (une par jour, par carte), dès l'objectif 18 (vallée) ou 20 (ville),
    produits de `CAR31` déjà produits (`w.stats`), payée 40 % d'un coffre, partie à la nuit ;
    bouton `#car29` au-dessus de la boutique, carte dans la pause et la radio (`carCard31`) ;
  - **clients** : `LT()` +5 % par niveau de camp, VIP `yF` +25 % par niveau.
- `tools/patch2161.py` (après `patch216.py`) : `canTrade` teste le sac d'abord ; en ville, `tu()`
  plante sur les produits de la vallée (pas de bac à l'étal).
- `tools/patch2162.py` (après `patch2161.py`) : au dépôt de la ville, vente des médicaments au-delà
  de `medsNeed31()` (chantiers restants, agrandissements, recrues `E2`), par 5, 1,2 % d'un coffre
  pièce ; `strike()` du joueur : premier coup après 0,5 s près de la ressource (remplacé en
  2.22.1 par 0,5 s à l'arrêt, voir « Payer dans le rond »).

## Le garage du Refuge (ligne 2.9, depuis 2.20)

- `tools/patch220.py` (après `patch219.py`) : chantier facultatif de la ville `garage40`, ajouté
  à la fin de `Z8` (aucun index d'objectif ne bouge), visible dès `w.obj >= 48`, rond en
  (12,4 ; 13,4), payé comme les autres chantiers (dans le rond depuis 2.22). Annonce par `Hm("garage40")`.
- Avant le chantier, l'abri de `WB()` (`Vt.garageBody40`, gardé hors de la fusion du décor par
  `t.keep`) et son toit sont cachés, une ruine les remplace (`g40ruin`, `so.garage40`) et
  `Fm = false` (le toit ne se replie pas). Bâti (`V6` → `case "garage40"`) : animation de
  construction, dalle, fûts, pneus, panneau (`g40extra`), puis `g40done()`.
- `g40cost()` : `pickup1..3` à 75 % des pièces (`cost40` garde le prix d'origine).
- Le voyage entre les cartes (`mn`, `A7()`, `dernier-bastion.voyage`) n'a pas changé en 2.20 ; depuis 2.21, le retour part du garage des ambulances (ci-dessous).

## La zone verte de la ville (ligne 2.9, depuis 2.21)

- `tools/patch221.py` (après `patch220.py`) : deux chantiers facultatifs ajoutés à la fin de `Z8`
  (`after: 0`, affichage décidé par `g41show()` dans la boucle des ronds) :
  - `garage41` « Réparer le garage des ambulances » : Refuge niveau 5 et `pickup3` bâti. Abri de
    `WB()` rebâti en `G41_BOX` (x −25,6 à −19,9, z 8,4 à 11 ; `WB(n, t, box41)`, car `ft` est
    gelé), sans panneau, toit repliable `g41.fold` (`Vb`). Ruine et murs posés dès le niveau 5
    (`g41tick`). Bâti : `g41move()` déplace `R.garage`, `R.garagePad`, `R.tripSpawn` et
    `R.garageDrive` (sortie par le portail sud de l'hôpital), les solides `vl`, le rond `mn`
    (désarmé : il faut en sortir puis y revenir) et gare le pick-up ;
  - `heli41` « Équiper l'hélistation » : Refuge niveau 5 et `helipad` bâti. Hangar, cuves et
    pompe (`h41build`) ; caisses du Faucon ×1,5 dans `Cj()` ; expéditions annoncées « bientôt ».
- Retour à la vallée depuis la ville : `A7()` et `Xb("ville")` demandent `garage41` (et
  `g41.moved`). La fenêtre de fin de campagne (`o_`) explique comment rentrer tant qu'il manque ;
  sinon elle garde ses boutons. Annonce `Hm("g41-how")` pour les parties déjà finies.

## Payer dans le rond (ligne 2.9, depuis 2.22)

- `tools/patch222.py` (après `patch221.py`) : `pay42(n)`, appelé par la boucle du joueur `yj()`.
  `site42()` cherche le rond sous le joueur : chantier du récit (`Pa`, payé dans `mT`, fin par
  `u3` → `W6`), chantier dynamique (`xn`, `w.fixPaid`, fin par `Bw` ; `armed` : il faut être
  sorti du rond une fois), rond de niveau (`dm`, rayon 1, `bl().key` dans `w.fixPaid`, fin par
  `c7` quand tout a atterri, compté dans `LF42`).
- Arrêté (moins de 1,2 cm par image) 1 s : un matériau par 0,025 à 0,06 s (1,5 s au plus), sac
  d'abord (`Y.stack.take`), puis réserve (`se.take`), en vol par `ai.launch`. Matériaux complets :
  1 s de plus (aucune si le prix n'a pas de matériaux), puis 20 paquets de pièces (`bh()`), un par
  0,03 s. Il manque un matériau : « Il manque : … », l'argent ne part pas. Tout payé : `P42.lock`,
  il faut sortir du rond pour payer le niveau suivant. Rien pendant la bataille, les voyages,
  une fenêtre ouverte (`Ev()`). Conseil unique `w.seen` « pay42 ».
- `findSite` ne propose plus les chantiers : le bouton `#field-action` ne sert plus qu'à l'étal.
- `tools/patch2221.py` (2.22.1, après `patch222.py`) : `st42` = temps passé immobile (moins de
  1,2 cm par image, `st42u()` au début de `yj()`). `strike()` ne frappe qu'après 0,5 s à l'arrêt,
  jamais en marchant ; en ville, ce qui se ramasse sans outil (siphon, à la main) aussi. La cadence
  des coups et les améliorations (hache affûtée, masse lestée) sont celles d'avant 2.22.

## Monétisation (ancienne ligne 0.27.x)

- Modèle : pubs récompensées (toujours au choix du joueur) + achats intégrés.
- `src/monetize.ts` est le seul point de contact : `showRewarded()` et `purchase()`. Ils sont
  **simulés** (`SIMULATED = true`) tant qu'AdMob et Google Play Billing ne sont pas branchés ;
  la boutique l'affiche au joueur. Ne jamais présenter un achat simulé comme réel.
- Méta (quêtes du jour, coffre toutes les 4 h, boosts, niveaux de bâtiments, contrats, calendrier) : `src/meta.ts`.
- Toute pub passe par `rewarded(emplacement, …)` dans `main.ts` : plafonds par jour et par
  emplacement (`AD_CAPS`, `AD_DAY_MAX`). « Sans pub » saute la vidéo mais garde les plafonds.
- L'heure de référence est `nowT()` (jamais avant la plus grande heure déjà vue) : reculer
  l'horloge du téléphone ne redonne ni coffre, ni pubs, ni gains hors ligne.
- Hors ligne : `src/offline.ts` simule la production (récolte, porteur, clients, caissière) ;
  les pièces attendent dans `save.pendingOffline` jusqu'à ce que le joueur les encaisse.
- Les vraies parties sont faites par le propriétaire sur Android. Vérifier la compilation
  (`npx tsc --noEmit`).
- Captures autorisées : on peut lancer le jeu localement (serveur Vite) et le piloter avec le
  Chromium + Playwright préinstallés (sans écran), au format téléphone portrait, pour vérifier
  ce qui se voit à l'écran (lisibilité, ronds, modèles, textes) avant de livrer un APK. Arrêter
  le serveur une fois les captures faites.
