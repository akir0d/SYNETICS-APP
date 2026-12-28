# Dernier Bastion : plan pour une interface plus claire (2.16)

Revue d'interface, décembre 2026. Question : l'écran en dit trop, et les menus ont l'air faits à la
chaîne. Que corriger, dans quel ordre, et comment savoir si c'est mieux ?

![Avant : cinq écrans de la 2.16](interface-avant.jpg)

## 1. Ce qu'on voit aujourd'hui

J'ai capturé chaque écran sur un téléphone de 360 × 640 et compté ce qui s'affiche.

| Écran | Mots visibles | Boutons | Emoji | Tailles de texte | Mots, 2.17 | 2.18 : 1er écran · tailles de texte |
| --- | --- | --- | --- | --- | --- | --- |
| Jeu, vallée | 54 | 9 | 11 | 8 | 29 | 29 |
| Jeu, vallée devant l'étal | 77 | 10 | 24 | 8 | 49 | 49 |
| **Jeu, ville** | **164** | 7 | **47** | 10 | 45 (65 quand un survivant parle) | 53 (dialogue compris) |
| Jeu, ville devant l'étal | | | | | 44 | 44, bouton « Commerce » |
| Pause | 110 | 12 | 5 | 8 | 103, « Reprendre » au premier tiers | 40, « Reprendre » en tête · 3 tailles |
| Radio | 131 | 8 | 3 | 9 | 71 | 67 · 4 tailles |
| **Journal, onglet Saison** | **436** | **69** | **105** | 7 | 436 (lot UI-2) | 65 (110 en tout), **11 boutons** · 4 tailles |
| Journal, onglet Carnet | 229 | 31 | 47 | 9 | 229 (lot UI-2) | 70 · 4 tailles |
| **Boutique** (deux écrans) | 345 | 25 | 81 | **13** | 145 au premier écran, aucune offre grisée (9 avant) | 81, gratuit en une carte · 3 tailles hors emoji |
| Dépôt (ville) | 215 | 16 | 52 | 12 | 123 déplié ; arrive replié (2 boutons) | liseré orange et une légende au lieu de 5 badges |
| Aide | **762** | 2 | 0 | 5 | 762 (lot UI-2) | 84 (143 en tout, 6 fiches) · 4 tailles |

Repères pour un jeu mobile qui se lit bien : moins de 40 mots sur l'écran de jeu, moins de 80 au
premier écran d'un menu, 4 tailles de texte au plus.

### Les problèmes, du plus gênant au moins gênant

1. **En ville, l'écran de jeu est saturé.** Sans ouvrir un seul menu, on lit 164 mots :
   - la liste du dépôt (9 ressources) ;
   - le nom d'Odile ;
   - « Tente de ravitaillement » ;
   - le coût de chaque chantier en même temps (« Bâtir : mirador 8600 · 40 · 30 ») ;
   - un message par-dessus l'objectif ;
   - douze bacs de l'étal marqués « 0 ».

   Les étiquettes se chevauchent : « Odile » passe sur « Dépôt », qui passe sur « Tente de
   ravitaillement ».
2. **Le dépôt s'ouvre tout seul** dès qu'on marche sur son cercle. La fiche cache la moitié de
   l'écran, et les étiquettes du monde restent visibles derrière.
3. **Le bouton « Reprendre » de la pause est hors de l'écran.** La pause montre d'abord le Journal,
   la commande du marché et la caravane. Il faut faire défiler pour reprendre la partie.
4. **La radio ne montre pas ses bonus.** La commande du marché et la caravane, déjà dans la pause,
   s'y répètent. Les bonus, qui sont sa raison d'être, passent sous le pli.
5. **Le Journal a sept onglets sur trois rangées**, avec « Carnet » seul sur la dernière. La
   bannière répète ce que dit la carte juste en dessous (« Palier 0 / 30 » deux fois). L'onglet
   Saison affiche 69 boutons.
6. **La boutique commence par une offre qu'on ne peut pas acheter** (« Indisponible »).
   - Trois cartes s'appellent « … du ravitailleur ».
   - Les chances de la roue tiennent en une ligne grise de 11 px, truffée d'emoji.
   - L'onglet « Défis » fait doublon avec celui du Journal.
7. **Les pastilles ne veulent plus rien dire.** Sur un même écran, j'en compte sept : pause,
   boutique, trois onglets du Journal, deux onglets de la boutique.
8. **Deux styles de menus cohabitent.** La pause, la radio, le Journal et l'arsenal sont bleu nuit.
   La boutique, le dépôt et les bâtiments sont crème. On dirait deux jeux.
9. **Les titres prennent un cinquième de l'écran.** Chaque menu commence par un fil
   « LA VALLÉE / JOUR 14 » et un titre en capitales de 36 px.
10. **Le bilan de la nuit se lit mal.** « Zombies éliminés · 71 / 29 » ressemble à une note sur 29.
    L'aide est un mur de 762 mots.

## 2. Pourquoi les menus ont l'air faits par une IA

Ce n'est pas une impression. Les mêmes recettes reviennent partout :

- **Un seul gabarit pour tout.** Chaque élément suit la même formule : icône dans un carré, titre
  gras, une ligne grise, bouton à droite. La boutique en empile 73 à 86. Rien ne ressort, donc
  rien n'est important.
- **Des emoji en guise d'icônes.** 🎁 revient cinq fois sur l'écran de la boutique. Les emoji
  changent d'aspect d'un téléphone à l'autre et jurent avec les icônes dessinées du jeu.
- **Des phrases à points médians.** On lit « +3 💎 · encore 5 aujourd'hui », « Record • 16775
  pts / Meilleure série ×48 ». C'est le style d'une fiche technique, pas d'un jeu.
- **Des noms fabriqués en série.** « Coffre du ravitailleur », « Roue du ravitailleur »,
  « Échelle du ravitailleur », « Commande du marché », « Caravane du jour ».
- **Des règles réexpliquées à chaque carte.** Exemple : « Livre 12 produits à l'étal. Bonus si
  deux variétés comptent au moins 3 unités chacune. » Une fois suffit.
- **Personne ne parle.** Iris existe, mais les menus s'expriment comme un formulaire.
- **Des capitales partout.** « COMMANDE DU MARCHÉ », « PRODUITS INSUFFISANTS »,
  « REJOINDRE L'ÉTAL » : tout crie, donc rien ne se lit.

L'écran titre, lui, est réussi : une illustration peinte, deux boutons, une hiérarchie nette. Les
menus doivent retrouver cette main.

## 3. Les règles à appliquer partout

1. **Un écran, une tâche.** Le bouton principal se voit sans défiler, en bas, sous le pouce.
2. **Un budget de texte.** Moins de 40 mots sur l'écran de jeu, moins de 80 au premier écran d'un
   menu. Une règle s'explique la première fois, puis disparaît (un « ? » la rappelle).
3. **Trois niveaux, quatre tailles.** Titre 22 px, texte 16 px, détail 14 px, note 13 px. Rien sous
   13 px. Titres en casse normale ; les capitales restent pour un mot court (« NUIT 5 »).
4. **Un seul style de menu.** Il garde le fond crème des fiches, plus lisible en plein jour, avec le
   bleu nuit en accent. Les couleurs ont un sens fixe :
   - or : pièces et récompenses ;
   - vert : l'action à faire ;
   - rouge : danger et nouveauté ;
   - gris : indisponible.
5. **Une pastille veut dire « à prendre maintenant »**, et il n'y en a qu'une sur le chemin : sur le
   bouton qui ouvre le menu, pas en plus sur l'onglet et sur la ligne.
6. **Le monde parle moins.** Une étiquette 3D n'apparaît que près du joueur (moins de 6 m) ou pour
   l'objectif en cours.
7. **Pas de cul-de-sac.** On ne montre pas une offre impossible, un bac vide ou un compteur à zéro.

## 4. Écran par écran

### L'écran de jeu

- **Messages** : un seul à la fois, sous l'objectif et jamais par-dessus, 8 mots au plus,
  2,5 secondes.
- **Objectif** : une ligne et « Y aller ». La ligne « Ensuite : … » ne s'affiche que 5 secondes
  après un changement d'objectif.
- **Coûts des chantiers** : en entier pour celui de l'objectif seulement. Les autres deviennent une
  pastille ronde avec l'icône, qu'on touche pour voir le coût.
- **Étal** : un bac vide n'affiche rien. Le chiffre passe en petit, sous le bac, et pas dans une
  bulle.
- **Dépôt** : une seule étiquette, « Dépôt ». La fiche ne s'ouvre plus d'elle-même : un bouton
  « Ouvrir le dépôt » apparaît, comme « Gérer les matériaux ». Quand une fiche est ouverte, les
  étiquettes du monde s'effacent.
- **Survivants** : leur nom s'affiche quand on les touche, et non en permanence.
- **Bas d'écran** : la radio à gauche, la boutique à droite et **un seul emplacement au milieu**
  pour l'action du moment (chantier, stock, caravane prête). La caravane devient un rond avec une
  jauge, et sa carte s'ouvre au toucher.
- **Flèches d'amélioration** : seules celles qu'on peut payer sont vertes. Les autres sont grises
  et plus petites.
- La jauge éclair vide, à gauche en ville, disparaît quand elle est vide.

### Pause

Dans l'ordre : **Reprendre** (en haut, grand), la barre des objectifs, le Journal, puis Réglages,
Aide et Quitter. La commande du marché et la caravane quittent la pause.

### Commerce (nouveau, à l'étal)

L'étal, la commande du marché, la caravane et la vente du surplus (médicaments) se regroupent en un
panneau, ouvert depuis l'étal. Le commerce se fait à l'étal, pas dans la pause ni à la radio.

### Radio

Les bonus d'abord, et rien d'autre.

### Journal

- Sept onglets deviennent quatre, sur une seule rangée :
  - **Aujourd'hui** : défis du jour, missions de la semaine et série ;
  - **Saison** ;
  - **Collection** : succès, tenues et album ;
  - **Carnet**.
- La bannière annonce le prochain gain au lieu de répéter le titre.
- Un bouton **Tout prendre** apparaît quand plusieurs primes attendent.
- Saison : une piste horizontale avec les 5 paliers autour du palier actuel. Le reste se replie.

### Boutique

- **Le gratuit d'abord**, en une seule carte « Ravitaillement » avec trois boutons : Coffre, Roue,
  Gemmes. Viennent ensuite l'offre du moment, puis les gemmes et les packs.
- Sans Google Play, une seule ligne : « Achats indisponibles sur cet appareil », au lieu des cartes
  grisées.
- Les chances de la roue s'ouvrent par un « ? » (obligation de Google Play respectée, sans gêner).
- L'onglet Défis sort de la boutique : il est dans le Journal.

### Fiches (dépôt, bâtiments)

- Au lieu d'un badge « chantier » sur chaque case, un liseré orange, et la légende une seule fois.
- « Actuel / Niv. 2 » devient une phrase : « Niveau 2 : 340 places (+100) ».

### Bilan de la nuit

- On lit « 71 zombies · objectif 29 ✓ ».
- Record et série tiennent sur une ligne.
- Le bouton **Continuer** reste visible.

### Aide

Les 762 mots deviennent 6 fiches illustrées, une idée chacune. Les conseils arrivent au bon moment,
dits par Iris.

## 5. Rendre les menus plus humains

1. **Des menus qui sont des objets du camp.**
   - Le Journal devient un carnet : papier, coins cornés, coches à la main.
   - La radio devient un poste, avec un cadran et des boutons de bonus en façade.
   - La boutique devient la caisse du marchand.
   - Le dépôt devient une caisse en bois.

   C'est ce qui sépare le plus un jeu dessiné d'un gabarit.
2. **Une voix.** Iris parle dans les conseils et les messages, au tutoiement, avec des phrases
   courtes et des verbes d'action. Les points médians et les étiquettes de fiche technique
   disparaissent. Exemples :
   - « Caravane du jour · +830 » devient « Une caravane attend au portail : 18 soupes, 9 planches.
     Elle paie 830. » ;
   - « Produits insuffisants » devient « Encore 10 soupes ».
3. **Des noms qui ont une histoire.** Plutôt que « … du ravitailleur », la roue peut porter le nom
   du marchand qui la tient (un personnage original à créer) et le coffre devenir « la caisse du
   parachute ».
4. **Des mises en page différentes selon l'usage.**
   - Les défis deviennent une liste à cocher.
   - La saison devient une piste.
   - Le dépôt devient une grille.
   - Le bilan devient une affiche.

   On sort de « une carte par ligne ».
5. **Des icônes dessinées.** Un jeu d'environ 26 icônes (20 ressources, monnaies, actions) dans le
   style du jeu, avec des traits épais en deux tons, remplace les emoji. L'origine se documente
   comme pour les autres images (création propre).
6. **Moins de cadres.** On sépare par l'espace et par un filet, pas par une boîte autour de chaque
   ligne.

## 6. Ordre conseillé

| Lot | Contenu | Taille | Cible mesurable |
| --- | --- | --- | --- |
| **UI-1 · Désencombrer** (2.17) | Écran de jeu (étiquettes à proximité, messages, bacs vides, coûts repliés, emplacement unique en bas), dépôt qui ne s'ouvre plus seul, pause et radio réordonnées, boutique sans cartes grisées, chances repliées, pastilles uniques, bilan relu | S à M | Ville : moins de 60 mots à l'écran. « Reprendre » visible. Aucune offre indisponible. Au plus 2 pastilles. |
| **UI-2 · Ranger les menus** (2.18) | Journal en 4 onglets, panneau Commerce à l'étal, système de texte (4 tailles, casse normale), un seul style de fiche, fiches qui masquent le monde, aide en fiches | M | Menus : moins de 80 mots au premier écran, 4 tailles de texte au plus. Saison : moins de 20 boutons. |
| **UI-3 · Donner une âme** (2.19) | Menus en objets du camp (carnet, radio, caisse), icônes dessinées, textes réécrits avec la voix d'Iris, relecture de l'anglais | M à L | Plus aucun emoji dans les menus. Avis de joueurs testeurs. |

Après chaque lot, on relance la même mesure (captures et comptage) et on met à jour le tableau de la
partie 1.

### Suivi

- **UI-1 ✅ 2.17** (`tools/patch217.py`). Cibles : ville 45 mots (65 avec une bulle de dialogue),
  « Reprendre » sous le résumé, aucune offre indisponible, 2 pastilles (pause, boutique). Écarts
  avec le plan, voulus :
  - les chantiers loin du joueur gardent **leur nom** et perdent seulement leur coût (une
    pastille ronde sans nom avait déjà été refusée : « on ne comprend plus ce qu'on achète ») ;
  - le dépôt s'ouvre encore à son cercle, mais **replié** : ses deux boutons (« Vider mon sac »,
    « Pour les chantiers ») se touchent tels quels, le reste se déplie d'un geste ;
  - la jauge du générateur se cache de jour quand elle est vide, et revient la nuit ;
  - « Ensuite » reste 6 secondes, messages raccourcis et menus réécrits : lots UI-2 et UI-3.
- **UI-2 ✅ 2.18** (`tools/patch218.py`). Journal du jour (onglet Aujourd'hui) : 47 mots au premier
  écran ; Saison : 11 boutons (69 avant) ; menus en 4 tailles de texte au plus (13, 14, 16, 22,
  plus le grand score du bilan) ; « Tout prendre » dès deux primes. Écarts avec le plan :
  - l'Aide fait 84 mots au premier écran (6 fiches courtes ; cible 80) : la voix d'Iris (UI-3)
    la reprendra ;
  - le Journal garde cinq pages derrière ses quatre onglets (Succès, Tenues et Album passent par
    « Collection », toujours à deux touches) ;
  - la bannière, le plan de l'arme et la carte restent sombres : ce sont des illustrations ;
  - les emoji restent dans la boutique et les fiches : le jeu d'icônes dessinées arrive en UI-3.
- **UI-3 ✅ 2.19** (`tools/patch219.py`). **Aucun emoji dans les menus** (mesure : 0 sur les
  quinze écrans, ville et vallée, en français et en anglais ; 61 emoji distincts avant). 55 icônes
  dessinées (`design/icones-33.md`). Journal en carnet, radio en poste, boutique en caisse de
  Basile, dépôt en caisse en bois. Caravane et aide dites par Iris (« Encore 23 grillages et 12
  conserves »). Relecture de l'anglais : note des armes, légende du dépôt, titres en casse normale.
  Écarts avec le plan :
  - l'écran de jeu (étiquettes du monde, bouton d'objectif, messages) garde ses emoji : il a été
    allégé en UI-1, et les icônes du monde sont un autre chantier ;
  - plusieurs emoji partagent une icône (bâtiments du carnet, tenues, entrées de l'album) : le
    texte à côté dit lequel c'est ;
  - les « avis de joueurs testeurs » restent à faire par le propriétaire.

### À éviter

- Cacher des informations utiles derrière trop de touches : une information doit toujours rester
  à deux touches au plus.
- Tout refaire d'un coup : chaque lot doit rester jouable et s'installer par-dessus la partie.
- Ajouter des animations pour compenser : on enlève d'abord, on décore ensuite.
