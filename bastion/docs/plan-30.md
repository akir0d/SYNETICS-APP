# Dernier Bastion : analyse et plan de 30 améliorations

Version analysée : **2.12.0** (27 décembre 2026). Ce fichier est la feuille de route du jeu. Le
relire avant de lancer un lot, puis mettre à jour la colonne « Statut » à chaque livraison.

Légende des statuts : ⬜ à faire · 🔶 en partie · ✅ fait. Effort : **S** (une demi-journée), **M**
(un lot), **L** (plusieurs lots). « Toi » signale une étape que seul le propriétaire du compte
peut faire.

---

## 1. En bref

Le jeu a une vraie identité : une 3D soignée, une horde spectaculaire, une boucle d'arcade claire
(récolter, livrer, encaisser, construire) et des nuits de défense. Depuis la 2.10, il gagne de
l'argent pour de vrai (pubs AdMob, achats Google Play). Il tient aussi le joueur les premiers jours :
prologue, notifications, passe de saison.

Il lui manque trois choses :

1. **Les nuits se ressemblent.** On tire automatiquement, sans choix à faire. Les jeux qui
   marchent donnent une décision au joueur toutes les 30 à 60 secondes.
2. **Rien ne tient le joueur après la ville.** La campagne finit en bac à sable : pas de mode
   sans fin, pas de collection, pas d'événements tournants, pas de classement.
3. **On ne mesure rien.** Sans statistiques, impossible de savoir où les joueurs abandonnent ni
   quelles offres se vendent.

---

## 2. Ce que contient le jeu aujourd'hui

| Domaine | Contenu |
| --- | --- |
| Cartes | **La vallée** : 51 objectifs, 42 chantiers. **La ville** : secteurs à dégager, électricité, résidents, contrats. |
| Batailles | **La chute du Refuge** (bataille scénarisée, des centaines de zombies, hélicoptère). **Le Siège** : 5 vagues, record. |
| Combat | 3 armes (fusil, fusil à pompe, arbalète), grenades, mines, Bobine Tesla, Onde et Soin. |
| Ennemis | Marcheurs, coureurs, blindés, brutes, Bélier, Hurleur, Cracheur, Mutant. Nuits d'alerte rouge. |
| Progression | Améliorations du sac, des bottes, de la hache, de l'arme, de la vie, du mur et de l'électricité. Survivants à métier (fermière, bûcheron, caissière…). Contrats permanents. |
| Rétention | Calendrier de 7 jours, 3 défis du jour et un bonus, 12 succès, tenues à débloquer avec les jours validés, coffre gratuit toutes les 4 h, gains hors ligne, **passe de saison**, **notifications**, **week-ends à ⭐ doublées**. |
| Argent | Pubs récompensées (📺), pack de bienvenue (72 h), Sans pub, ravitaillement mensuel, Passe Élite, 5 packs de gemmes. Aucun interstitiel. |
| Finition | Français et anglais, 3 profils graphiques, export et import de partie, version Play Store (AAB signé), fiche, politique de confidentialité. |

### Déjà livré avec les lots 1 à 6, la 2.16 et l'interface, puis le garage du Refuge (versions 2.10 à 2.22)

- **2.10** : vraies pubs AdMob avec consentement RGPD, achats Google Play, pack de bienvenue, Sans
  pub, ravitaillement mensuel, packs de gemmes (doublés au premier achat), export et import de
  partie, version Store sans menu de test, Android 16, dossier de publication.
- **2.11** : prologue en pleine bataille du Refuge, premier jour plus court, notifications locales,
  écran « Bon retour » enrichi.
- **2.12** : passe de saison gratuit et Élite, week-ends à ⭐ doublées, offre de bienvenue limitée
  à 72 h.
- **2.13** : atouts de nuit (un choix parmi trois à chaque vague), le Colosse toutes les 10 nuits
  (3 phases, jauge, coffre du chapitre), fusil d'assaut, lance-flammes et fusil de précision,
  évolution des armes au niveau 10, ralenti, série d'éliminations et vibrations.
- **2.14** : missions de la semaine (onglet « Semaine »), série de jours 🔥, cadeau et mission
  de retour après 3 jours, album du survivant (campagne, bestiaire, messages d'Iris), objectif
  suivant affiché sous l'objectif en cours.
- **2.15** : offres au bon moment (pack de secours après un K.O., pack du Colosse), échelle du
  ravitailleur (7 cases, gratuites et payantes), roue du ravitailleur, se relever pendant la nuit,
  prime de l'aube, relance des atouts, effets visuels (couleur de tir, traînée, feu d'artifice).
- **2.16** : carnet du bâtisseur (3 étoiles par carte), commande du marché indexée, caravane du
  jour, clients et VIP plus fréquents avec le camp (rapport `docs/duree-de-vie.md`, pistes B et C).
- **2.17** (UI-1) : écran de jeu désencombré (chantiers lointains sans coût, bacs vides cachés,
  étiquettes à proximité, dépôt replié), caravane en rond avec jauge, pause et radio réordonnées,
  boutique sans offre grisée, chances de la roue sur « ? », bilan de la nuit en phrases.
- **2.18** (UI-2) : Journal en quatre onglets (Aujourd'hui, Saison, Collection, Carnet) avec
  « Tout prendre », saison en piste de cinq paliers, panneau Commerce à l'étal (commande,
  caravane, médicaments, matériaux), aide en six fiches, boutique rangée, un seul style de menu
  (papier crème, quatre tailles de texte).
- **2.19** (UI-3) : menus en objets du camp (Journal en carnet, radio en poste, boutique en
  caisse de Basile le colporteur, dépôt en caisse en bois), 55 icônes dessinées à la place des
  emoji dans les menus, caravane et aide dites par Iris, anglais relu.
- **2.20** : le garage du Refuge, en ville. Chantier facultatif dès l'objectif 48 (hélistation) :
  l'abri en ruine de la voie express devient un vrai garage pour le pick-up, et ses trois
  chantiers coûtent ensuite 25 % de pièces en moins. Les allers-retours vallée ↔ ville restent
  ceux d'avant (pick-up réparé, fin du chapitre 2 vue). Le garage reste pour l'instant hors de
  l'enceinte : au niveau 5 du Refuge (zone verte), il sera rebâti près de l'hélistation (lot 9).
- **2.21** (lot 9, 1re partie) : au niveau 5 du Refuge (zone verte), deux chantiers facultatifs.
  **Réparer le garage des ambulances** (18 000 pièces, 40 parpaings, 25 aciers, 30 ferrailles),
  au sud de la zone verte entre les serres et le mirador : le pick-up y est garé, et le retour à
  la vallée part de là (zone de voyage, place d'arrivée et trajet de départ déplacés). Sans lui,
  plus de retour depuis la voie express. **Équiper l'hélistation** (22 000 pièces, 30 carburants,
  30 aciers, 30 parpaings) : hangar, cuves et pompe ; les caisses du Faucon sont 50 % plus
  grosses, et le jeu annonce les expéditions spéciales « bientôt ».
- **2.22** : payer en restant dans le rond (chantiers, réparations, agrandissements, niveaux des
  bâtiments) : arrêté 1 s, les matériaux partent seuls du sac puis de la réserve et volent jusqu'au
  rond ; 1 s après, l'argent part. S'il manque un matériau, l'argent reste dans la poche. Plus de
  bouton « Chantier » ni de page en tableau.
- **2.22.1** : on ne coupe plus ce qu'on croise en marchant : le premier coup (bois, gravats,
  épaves…) part 0,5 s après s'être arrêté. La cadence des coups redevient celle d'avant.

---

## 3. Comparaison avec les jeux qui marchent

| Jeu (genre) | Ce qui le fait marcher | Dernier Bastion | Ce qui manque |
| --- | --- | --- | --- |
| **Pizza Ready!, My Mini Mart** (arcade idle : porter, empiler, vendre) | Boucle de 20 s, nouvelle zone toutes les 2 à 3 min, employés qui automatisent, prochain achat toujours visible. | Même boucle (sac, étal, caisse), survivants à métier. | Prochain déblocage pas toujours visible, rythme qui ralentit après le tutoriel. |
| **Survivor.io, Archero** (roguelite d'action) | Un choix d'atout à chaque montée de niveau, sessions de 5 à 15 min, boss de fin de chapitre, armes qui évoluent. | Nuits courtes (1 à 2 min) et tir automatique. | Aucun choix pendant la nuit, pas de boss régulier, 3 armes seulement. |
| **Whiteout Survival, Last War: Survival** (survie et construction de base) | Ouverture en pleine attaque, héros à collectionner, événements qui tournent chaque semaine, offres en chaîne, abonnement. | Prologue au Refuge ✅, passe ✅, offres ✅. | Héros, événements tournants, expéditions à minuteur, abonnement, aspect social. |
| **Kingdom Two Crowns** (bâtir le jour, défendre la nuit) | Chaque nuit menace ce qu'on a construit, partie qui change à chaque fois. | Palissade, miradors et bâtiments qui tombent. | Variété d'une partie à l'autre, mode sans fin. |
| **Last Day on Earth** (survie zombie) | Expéditions pour piller, plans d'objets rares, raids. | Épaves à démonter, convoi. | Expéditions et butin rare. |

**Ce que font tous ces jeux et que nous n'avons pas encore :** mesure fine du parcours du joueur,
événements à date, collection (héros ou cartes), et un « jeu sans fin » après l'histoire.

---

## 4. Diagnostic

**Forces**

- Style visuel original et lisible, horde impressionnante à l'écran.
- Boucle d'arcade éprouvée, prise en main d'une seule main.
- Monétisation correcte : pubs au choix du joueur, pas d'interstitiel, offres claires.
- Jeu hors ligne, deux langues, petite taille (12 Mo).

**Faiblesses**

| Axe | Problème | Effet probable |
| --- | --- | --- |
| Amusement | Nuits répétitives, peu de décisions, peu d'armes. | Lassitude vers le jour 5 à 10. |
| Amusement | Pas de boss régulier ni de pic d'émotion hors du Refuge. | Peu de moments à raconter ou à partager. |
| Rétention | Après la ville, plus d'objectif. | Départ des joueurs les plus engagés, qui sont aussi ceux qui paient. |
| Rétention | Pas d'événement à date, pas de collection. | Aucune raison de revenir un jour précis. |
| Argent | Peu d'offres au bon moment (après un K.O., avant un boss). | Conversion faible malgré une bonne boutique. |
| Argent | Les gemmes servent à peu de choses. | Les packs de gemmes se vendent mal. |
| Finition | Aucune statistique, aucun rapport de plantage. | On avance à l'aveugle. |
| Finition | Moteur compilé modifié par retouches successives. | Chaque nouveauté est plus lente et plus risquée à ajouter. |
| Finition | Pas d'épilogue : l'histoire s'arrête sans fin écrite. | Le jeu paraît inachevé. |

---

## 5. Le plan de 30 améliorations

### A. Rendre le jeu amusant

| # | Amélioration | Pourquoi (référence) | Ce qu'on fait | Effort | Statut |
| --- | --- | --- | --- | --- | --- |
| 1 | **Atouts de nuit** | Survivor.io, Archero | À chaque vague tenue, choisir 1 atout parmi 3 jusqu'à l'aube : cadence +20 %, balles perforantes, mines automatiques, tourelle d'appoint, Onde plus large… | M | ✅ 2.13 (8 atouts : cadence, dégâts, portée, critiques, vitesse, prime, gilet, soin) |
| 2 | **Boss de chapitre** | Archero | Toutes les 10 nuits, un boss (Mutant géant, Bélier blindé) en plusieurs phases, avec une jauge et un gros coffre à la clé. | M | ✅ 2.13 (le Colosse, 3 phases ; il revient chaque nuit tant qu'il n'est pas abattu) |
| 3 | **Arsenal élargi et évolutions** | Survivor.io | 3 nouvelles armes (fusil d'assaut, lance-flammes, fusil de précision). Au niveau maximum, une arme évolue et change d'apparence. | M | 🔶 2.13 (armes et évolution faites : dégâts +25 %, une cible de plus ; l'apparence ne change pas encore) |
| 4 | **Sensations de combat** | Tous | Micro-pause à l'impact, compteur de série d'éliminations, ralenti à la mort d'une brute, vibrations du téléphone (avec réglage). | S | ✅ 2.13 |
| 5 | **Expéditions** | Whiteout, Last Day on Earth | Envoyer deux survivants piller un lieu de la carte (30 min à 8 h). Ils reviennent avec des matériaux, des gemmes ou des plans d'arme. | M | ⬜ |
| 6 | **Héros à collectionner** | Whiteout, Last War | Les survivants deviennent des héros avec rareté, niveau et un talent (récolte, défense, commerce). On les recrute avec des fragments. | L | ⬜ |
| 7 | **Chapitre 3 : nouvelle carte** | Tous | Après le Refuge, une troisième carte (le port, ou la raffinerie) avec ses ennemis et une bataille finale. | L | ⬜ |
| 8 | **Mode sans fin « Dernier carré »** | Kingdom Two Crowns | Après la campagne : nuits de plus en plus dures, atouts, record personnel, graine commune chaque semaine. | M | ⬜ |

### B. Garder les joueurs (rétention)

| # | Amélioration | Pourquoi (référence) | Ce qu'on fait | Effort | Statut |
| --- | --- | --- | --- | --- | --- |
| 9 | **Événements tournants** | Whiteout, Last War | Un événement par semaine, en rotation : Nuit de sang, Ruée vers l'or, Siège des brutes. Chacun a sa monnaie et sa petite boutique. | M | ⬜ |
| 10 | **Missions de la semaine** | Survivor.io | 7 missions qui se renouvellent le lundi, un gros coffre à la fin, des ⭐ pour le passe. | S | ✅ 2.14 |
| 11 | **Série de jours** | Duolingo, Royal Match | Compteur 🔥 de jours consécutifs, bonus aux paliers 3, 7 et 30. Une série perdue se rattrape une fois par semaine avec une pub. | S | ✅ 2.14 |
| 12 | **Prochain objectif toujours visible** | Pizza Ready! | Bandeau « Prochain : la scierie, 120 🪙 » et aperçu du déblocage suivant. Carte de campagne avec la progression des chapitres. | S | ✅ 2.14 (ligne « Ensuite » sous l'objectif, page Campagne de l'album) |
| 13 | **Retour après une longue absence** | Jeux de saison | Après 3 jours sans jouer : un cadeau de retour et une petite mission (« Le camp a été pillé, répare la palissade »). | S | ✅ 2.14 (cadeau, puis mission : tenir la nuit suivante) |
| 14 | **Classements et succès Google Play Jeux** | Tous | Classements du Siège et du mode sans fin, succès Google Play Jeux. Pas besoin de serveur. | M · Toi | ⬜ |
| 15 | **Partage** | Jeux viraux | Depuis le Mode photo : une carte à partager (« Mon camp, jour 30 », avec le record). Un lien vers la fiche Play. | S | ⬜ |
| 16 | **Album du survivant** | Collection | Bestiaire des zombies, lieux découverts, messages d'Iris à retrouver. Une prime par page complète. | S | ✅ 2.14 (pages Campagne, Bestiaire et 8 messages d'Iris) |

### C. Faire payer (sans abuser)

| # | Amélioration | Pourquoi (référence) | Ce qu'on fait | Effort | Statut |
| --- | --- | --- | --- | --- | --- |
| 17 | **Offres au bon moment** | Whiteout, Royal Match | « Pack de secours » à 0,99 € pendant 24 h après un K.O., « Pack du boss » avant un boss. Une offre visible à la fois, au maximum. | S | ✅ 2.15 |
| 18 | **Offres en chaîne** | Whiteout | Une échelle de cases : gratuite, payante, gratuite… Chaque achat débloque la suite. | S | ✅ 2.15 |
| 19 | **Plus de pubs récompensées, bien placées** | Survivor.io | Se relever pendant la nuit, doubler le butin d'expédition, roue du ravitailleur (1 tour gratuit par jour, 2 avec pub). | S | 🔶 (se relever, roue, prime de l'aube ; butin d'expédition avec le lot 8) |
| 20 | **Vrai abonnement** | Whiteout, Last War | « Carte du Bastion », renouvelée chaque mois : gemmes quotidiennes, absence comptée ×2, sans pub. Elle remplace le ravitaillement mensuel. | M · Toi | ⬜ |
| 21 | **Usages des gemmes** | Équilibrage | Accélérer une expédition, recruter un héros, relancer un atout, rouvrir une série. Les packs de gemmes ont alors une raison d'exister. | M | 🔶 (atouts, série, se relever, roue, effets ; expéditions et héros avec le lot 8) |
| 22 | **Coffres d'armes et de héros** | Gacha léger | Probabilités affichées (exigé par Google Play), garantie après 10 ouvertures, gratuits par la pub ou le passe. | M | ⬜ |
| 23 | **Cosmétiques premium** | Tous | Tenues avec effets : traînée, couleur de tir, emote de victoire. Un nouveau lot de tenues à chaque saison. | S | ✅ 2.15 (effets : tir, traînée, aube) |
| 24 | **Réglage des prix à distance** | Tous | Prix, offres et plafonds de pub réglables sans nouvelle version (Firebase Remote Config), avec tests A/B. | S · Toi | ⬜ |

### D. Finir le jeu et le publier

| # | Amélioration | Pourquoi | Ce qu'on fait | Effort | Statut |
| --- | --- | --- | --- | --- | --- |
| 25 | **Statistiques et plantages** | Indispensable | Firebase Analytics et Crashlytics : parcours du tutoriel, jours 1, 7 et 30, abandons, achats. | S · Toi | ⬜ |
| 26 | **Épilogue** | Jeu « fini » | Une vraie fin : cinématique, crédits, tenue « Légende », puis l'ouverture du mode sans fin (8) ou du chapitre 3 (7). | S | ⬜ |
| 27 | **Moteur remis au propre** | Vitesse et sûreté | Reconstituer un code source lisible de la 2.9 et des retouches 2.10 à 2.12, avec des tests. Chaque lot suivant devient plus rapide et moins risqué. | L | ⬜ |
| 28 | **Performance sur petits téléphones** | Avis Play | Essais sur 3 téléphones d'entrée de gamme (2 Go de mémoire), passage automatique en Éco, contrôle de la batterie. Rester sous les seuils Android vitals : 1,09 % de plantages, 0,47 % d'ANR. | M · Toi | ⬜ |
| 29 | **Accessibilité** | Avis Play | Commandes pour gaucher, taille du texte, couleurs adaptées aux daltoniens pour les cercles rouges, réglage des vibrations. | S | 🔶 (vibrations réglables depuis 2.13) |
| 30 | **Lancement** | Visibilité | Vidéo de la fiche filmée sur le prologue, test fermé (12 testeurs pendant 14 jours), lancement progressif (France, Belgique, Canada), publicité Google Ads avec la vidéo du prologue. | S · Toi | 🔶 (dossier prêt) |

---

## 6. Ordre conseillé

| Lot | Contenu | But |
| --- | --- | --- |
| **Lot 4 : le combat** ✅ 2.13 | 1 Atouts de nuit · 4 Sensations · 2 Boss de chapitre · 3 Arsenal élargi | Des nuits qui donnent envie de rejouer. |
| **Lot 5 : revenir chaque jour** ✅ 2.14 | 12 Prochain objectif · 10 Missions de la semaine · 11 Série · 13 Retour · 16 Album | Une raison de revenir chaque jour. |
| **Lot 6 : l'argent** ✅ 2.15 | 17 Offres au bon moment · 18 Offres en chaîne · 19 Pubs bien placées · 21 Usages des gemmes · 23 Cosmétiques | Plus de revenus sans gêner le jeu. |
| **Lot 6b : la durée de vie** ✅ 2.16 | Pistes C et B de `docs/duree-de-vie.md` : carnet du bâtisseur · marché indexé · caravanes | Moins de décrochage en fin de carte. |
| **Lots UI-1 à UI-3 : l'interface** ✅ UI-1 2.17 · UI-2 2.18 · UI-3 2.19 | Plan dans `docs/interface.md` : désencombrer l'écran, ranger les menus, leur donner une âme | Un jeu lisible, qui n'a pas l'air fait à la chaîne. |
| **Lot 7 : la fin et l'après** | 26 Épilogue · 8 Mode sans fin · 9 Événements tournants · 15 Partage | Un jeu fini, qui continue ensuite. |
| **Lot 8 : la profondeur** | 5 Expéditions · 6 Héros · 22 Coffres · 7 Chapitre 3 | Le long terme, pour les joueurs qui paient. |
| **Lot 9 : la zone verte, fin de partie en ville** (voulu par le propriétaire) 🔶 2.21 garage et hélistation équipée | Le système de la vallée existe déjà en ville : 5 niveaux du Refuge, et le niveau 5 « zone verte (avec l'hôpital) » (31 000 pièces, 150 parpaings, 40 aciers, proposé dès que l'hôpital est clôturé) fusionne le Refuge et l'hôpital, où se trouve l'hélistation, derrière une seule enceinte, comme le niveau 5 de la vallée avec la ferme. Le lot s'y accroche : avant le niveau 5, le garage de la 2.20 reste sur la voie express et ne ramène pas à la vallée ; au niveau 5, deux chantiers s'ouvrent dans la zone verte : **réparer le garage des ambulances de l'hôpital** (au sud de la zone verte, entre les serres et le mirador) — le pick-up y est garé et le retour à la vallée part de là ✅ 2.21 ; puis **équiper l'hélistation** (hangar, cuves, pompe ; l'hélistation elle-même est déjà remise en service à l'objectif 48) ✅ 2.21, caisses du Faucon +50 % — l'hélicoptère servira ensuite aux expéditions spéciales (avec 5 Expéditions), annoncées « bientôt » dans le jeu. Reste pour la 2.23 : les expéditions en hélicoptère. | Une vraie fin de partie en ville. |
| **Lot 10 : payer autrement** 🔶 2.22 paiement dans le rond (voulu par le propriétaire) ; la règle « une seule monnaie par prix » reste en réserve | `docs/paiement.md` : un prix, une seule monnaie. Les matériaux construisent (chantiers, agrandissements, nouveaux aspects aux niveaux 3, 5, 7, 9), livrés sur place ; les pièces font grandir (niveaux 2, 4, 6, 8, 10, recrues), en un toucher. Mêmes totaux qu'avant, versements rendus. | Payer devient un plaisir, plus un formulaire. |
| **En continu** | 27 Moteur remis au propre (à faire avant le lot 8) · 29 Accessibilité | Finition. |
| **Ton côté** | 25 Statistiques · 24 Réglage des prix · 14 Google Play Jeux · 20 Abonnement · 28 Téléphones de test · 30 Lancement | Comptes Firebase, Play Console et AdMob. |

**Conseil :** lancer le test fermé dès maintenant avec la 2.12. Les 14 jours de test fermé
obligatoires tournent pendant qu'on fait les lots 4 et 5. Avec les statistiques (25) en place, les
chiffres de ce test diront quoi faire en premier.

---

## 7. Objectifs à mesurer pendant le test

Ce sont des cibles à viser, à revoir avec les premiers vrais chiffres.

| Mesure | Cible |
| --- | --- |
| Joueurs qui finissent le prologue | ≥ 90 % |
| Joueurs qui tiennent la première nuit | ≥ 70 % |
| Retour le lendemain (J1) | ≥ 35 % |
| Retour après une semaine (J7) | ≥ 12 % |
| Retour après un mois (J30) | ≥ 4 % |
| Durée moyenne d'une partie | 8 à 12 min |
| Joueurs qui regardent au moins une pub par jour | ≥ 40 % |
| Joueurs qui paient | ≥ 2 % |
| Plantages / ANR (Android vitals) | < 1,09 % / < 0,47 % |

## 8. Règles à garder

- Pubs toujours au choix du joueur, jamais d'interstitiel imposé.
- Aucun achat simulé présenté comme réel ; probabilités affichées pour tout coffre payant.
- Jeu pour 13 ans et plus ; pas de vente agressive aux moins de 18 ans.
- Contenu original : pas de nom, lieu, logo ou visage réel.
- Les sauvegardes existantes doivent toujours se charger : ne jamais décaler les objectifs de la
  vallée, n'ajouter les objectifs de la ville qu'à la fin.
