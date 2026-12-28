# Dernier Bastion : durée de vie et divertissement (2.15)

Rapport de test, décembre 2026. Question : combien de temps faut-il pour finir la vallée et la ville
sans tricher, et comment allonger la durée de vie sans abîmer le jeu ?

## 1. En bref

| | Joueur occasionnel | Joueur appliqué | Joueur optimisé |
| --- | --- | --- | --- |
| **Vallée** (51 objectifs) | 29 h | **15 h** | 11 h |
| **Ville** (53 objectifs) | 22 h | **11 h** | 8 h |
| **Jeu complet** | 51 h | **26 h** | 19 h |

- **Occasionnel** : laisse travailler le camp, améliore peu.
- **Appliqué** : joue activement, améliore étal et bâtiments, sauve des survivants à la radio.
- **Optimisé** : en plus, utilise les boosts de vente (pubs) et vise les clients VIP.

Ces durées comptent le temps de jeu, nuits comprises. Elles ne comptent pas les gains hors ligne.

**Le problème n'est pas la durée, c'est sa répartition.** Pour un joueur appliqué, les 9 derniers
objectifs de la vallée (bus et pick-up) prennent **7,5 h sur 15 h**. Ceux de la ville prennent
**6,3 h sur 11 h**. Le rythme des nouveautés s'effondre :

| Vallée, joueur appliqué | Objectifs | Temps | Nouveautés par heure |
| --- | --- | --- | --- |
| Objectifs 0 à 19 (premiers ouvriers) | 20 | 1,6 h | **12,8** |
| 20 à 29 (blé, moulin, pêche) | 10 | 1,7 h | 5,8 |
| 30 à 41 (carrière, fonderie, bastion) | 12 | 4,0 h | 3,0 |
| 42 à 50 (bus, garage, pick-up) | 9 | 7,5 h | **1,2** |

| Ville, joueur appliqué | Objectifs | Temps | Nouveautés par heure |
| --- | --- | --- | --- |
| 0 à 19 | 20 | 0,7 h | **27,8** |
| 20 à 29 | 10 | 1,5 h | 6,6 |
| 30 à 41 | 12 | 2,1 h | 5,6 |
| 42 à 52 (hélistation, base avancée, pick-up) | 11 | 6,3 h | **1,8** |

En fin de carte, il faut 35 à 90 minutes de jeu par objectif. Pendant ce temps, rien de nouveau
n'arrive. C'est là que les joueurs décrochent, bien avant la ville.

## 2. Pourquoi : le revenu plafonne, les prix montent

- Les chantiers obligatoires coûtent **272 800 pièces dans la vallée** et **159 200 dans la ville**
  (chantiers, agrandissements du camp, palissade). Le dernier chantier de la vallée coûte 26 000
  pièces, **13 fois plus** que ceux du milieu de partie (2 000).
- Le revenu, lui, ne suit pas. Les clients n'arrivent que le jour, un toutes les 2 à 4,5 secondes au
  mieux, dans la limite des places de la file. Mesuré en jeu : **10 à 16 ventes par minute, du
  début à la fin**.

Revenu mesuré, en pièces par minute de jour :

| Étape | Vallée, camp seul | Vallée, camp investi | Ville, camp seul | Ville, joueur actif |
| --- | --- | --- | --- | --- |
| Avant les ouvriers (obj. ≤ 16) | 0 | | 0 | 180 à 260 |
| Objectif 20 à 28 | 200 à 250 | 510 | 125 à 145 | 455 |
| Objectif 40 | 210 | 680 | 200 | 550 |
| Objectif 48 | 220 | 480 | 190 | |

« Camp investi » : étal et bâtiments au niveau 6, dix survivants sauvés, un peu de renommée, soit
×1,95 sur les ventes. Au mieux, le revenu fait ×2,5 entre le milieu et la fin, quand les prix font
×13. Le seul moyen d'avancer est d'attendre.

À cela s'ajoutent les nuits : une nuit toutes les 8 min 20 (100 s de combat pour 400 s de jour). Le
joueur appliqué vit donc **environ 106 nuits dans la vallée et 77 dans la ville**, avec un Colosse
toutes les 10 nuits. Les nuits sont le meilleur moment du jeu, mais elles se ressemblent.

## 3. Méthode

- **Coûts** : lus dans le moteur (51 + 53 objectifs, 34 + 27 chantiers, agrandissements, palissade).
- **Revenus** : le vrai jeu tourne sans écran, accéléré ×12, à partir de sauvegardes reconstruites à
  chaque étape (objectif k, chantiers faits, camp agrandi). On mesure 4 minutes de jour par étape,
  avec le joueur immobile (camp seul) ou avec un robot qui récolte, livre et encaisse (joueur actif).
- **Robot de parcours** : un robot qui suit la flèche du guide finit les objectifs 0 à 7 en
  1 min 40. Cela confirme le temps d'action retenu pour le début. Il se perd ensuite dans les
  tâches à plusieurs étapes, donc je ne l'utilise pas pour le total.
- **Calcul** : pour chaque objectif, temps = le plus long entre « pièces à réunir ÷ revenu du
  moment » et un temps d'action (0,4 à 2,5 min). Le tout est divisé par 0,8, car il n'y a pas de
  clients la nuit. Les améliorations courantes sont comptées pour les profils appliqué et
  optimisé (environ 83 000 pièces).
- **Limites** :
  - Les clients arrivent au hasard, donc chaque mesure est à ±15 %.
  - Le jeu actif n'a pas pu être mesuré dans la vallée : les légumes y sont réservés aux chantiers.
    Le profil appliqué de la vallée prend donc le revenu du camp investi.
  - Ne sont pas comptés et raccourcissent le jeu de 10 à 20 % : gains hors ligne (au plus
    1,2 coffre de pièces par absence), défis du jour, coffre gratuit, passe, coffres du Colosse,
    pubs.

## 4. Allonger la durée de vie sans abîmer le jeu

Principe : **remplir les plateaux plutôt que les allonger**. La vraie durée de vie, c'est le temps
que les joueurs restent. Un mur d'une heure par objectif fait partir des joueurs. Un jeu de 26 h
qu'on finit vaut plus qu'un jeu de 40 h qu'on abandonne au bus.

Repère : garder **au moins 4 nouveautés par heure** à chaque moment de la partie (un chantier, une
mécanique, une récompense visible), et donner des objectifs facultatifs à qui veut rester.

### A. Couper la fin de carte en étapes jouables (le plus urgent)

Le bus et le pick-up demandent 147 500 pièces dans la vallée (51 % du temps). Ils ont la même
structure dans la ville.

- Remplacer une partie des pièces par des **pièces détachées** à aller chercher hors des murs :
  courtes sorties de jour (casse, station, route de l'est) avec combat et butin. Ce sont des
  « mini-nuits » de jour, qui réutilisent la horde.
- Demander davantage de **produits du camp** (pain, poisson, métal), que le joueur actif fabrique,
  et moins de pièces pures.
- Donner à chaque étape un **effet visible**. Par exemple, le bus réparé fait la navette et apporte
  des clients en plus.
- Effet attendu : même durée (ou -10 %), mais 4 à 6 nouveautés par heure au lieu de 1,2. Taille M.

### B. Relever le plafond de revenu par le jeu, pas par l'attente

- Les commandes du marché rapportent au plus 190 pièces, soit 0,7 % d'un chantier de fin.
  Les **indexer sur la valeur d'un coffre** (30 à 50 % d'un coffre par commande), avec des
  **commandes de caravane** (grosses quantités de pain, de métal ou de poisson à livrer en
  10 minutes).
- Ajouter de la place au comptoir (une deuxième file avec l'agrandissement du camp), et faire
  revenir les VIP plus souvent quand le camp grandit.
- Effet attendu : le joueur actif gagne 30 à 40 % de temps sur les murs, et l'attente devient de la
  production. Taille S à M.

### C. Mettre en avant le contenu facultatif qui existe déjà

Il existe déjà environ **216 000 pièces de contenu facultatif dans la vallée**, autant dans la
ville, que le joueur ne voit pas comme des objectifs :

- camp niveau 5 (30 000) ;
- trois tours d'angle (28 000) ;
- armurerie, maisons, infirmerie, entrepôt (25 600) ;
- améliorations personnelles (38 500) ;
- fusil d'assaut, lance-flammes et fusil de précision (94 000) ;
- niveaux de bâtiments jusqu'au 10.

Proposition : un **carnet du bâtisseur** par carte (onglet du Journal), avec 3 étoiles (carte
finie, tous les bâtiments, tout au niveau 5), des récompenses (gemmes, tenues, pages d'album) et
une page « carte complète ».

Effet attendu : **+7 h facultatives par carte** pour les joueurs qui aiment finir, sans rien
ralentir. Taille S.

### D. Des nuits plus variées, pas plus nombreuses

Plus de 100 nuits par carte, c'est 3 h de combat. Il faut les varier :

- nuits à thème : brouillard, horde rapide, siège de la porte, sauvetage d'un ouvrier ;
- un mini-objectif par nuit (tenir la tour, protéger le porteur), avec une prime ;
- annonce de la nuit du lendemain à la radio.

Les atouts et le Colosse (2.13) sont la bonne base. Taille M.

### E. Nouvelle partie+ : « l'Hiver »

Une fois la ville finie, on peut refaire la vallée sous la neige :

- règles changées (pousse plus lente mais ventes mieux payées, zombies plus nombreux, nouveaux
  ennemis du froid) ;
- un bonus permanent par hiver fini (+10 % de ventes) et des tenues exclusives.

La carte existe déjà. **+8 à 12 h par partie**, rejouable. Taille M.

### F. Ce qui est déjà prévu dans `docs/plan-30.md`

- lot 7 : épilogue, mode sans fin, événements tournants ;
- lot 8 : expéditions, héros, chapitre 3.

Les **expéditions** (5) ont leur meilleure place pendant les attentes de fin de carte. Elles
pourraient rapporter les pièces détachées de la piste A. Un **chapitre 3** ajoute 10 à 15 h.

### À éviter

- Augmenter les coûts, allonger les jours ou les nuits : on allonge le mur, pas le plaisir.
- Énergie, attentes payantes pour construire, pubs imposées.
- Ajouter des objectifs obligatoires sans mécanique nouvelle.

## 5. Ordre conseillé

| Priorité | Piste | Taille | Durée de vie | Plaisir |
| --- | --- | --- | --- | --- |
| 1 | C. Carnet du bâtisseur | S | +7 h facultatives par carte | Objectifs clairs pour qui reste |
| 2 | B. Commandes de caravane indexées | S à M | Moins de décrochage | Le jeu actif paie enfin en fin de carte |
| 3 | A. Fin de carte en étapes jouables | M | Moins de décrochage | 4 à 6 nouveautés par heure à la fin |
| 4 | D. Nuits à thème | M | | 100 nuits qui ne se ressemblent pas |
| 5 | E. Nouvelle partie+ « l'Hiver » | M | +8 à 12 h par partie | Rejouer avec d'autres règles |
| 6 | Lots 7 et 8 (sans fin, chapitre 3) | L | +10 à 15 h par chapitre | Contenu neuf |

## 6. Suivi

| Piste | État | Ce qui a été fait |
| --- | --- | --- |
| C. Carnet du bâtisseur | ✅ 2.16 | Onglet « Carnet » du Journal : récit, bâtiments, niveaux 5, équipement, arsenal ; primes de 10 à 40 💎 par ligne ; 3 étoiles par carte (50 💎 et 100 ⭐, 100 💎 et la tenue Bâtisseur, 200 💎 et la traînée dorée). |
| B. Le jeu actif paie | ✅ 2.16 | Commande du marché indexée sur le coffre (fin de vallée : 360 au lieu de 190) ; caravane chaque jour dès l’objectif 18 (20 en ville) : ~40 % d’un coffre (1 440 pièces en fin de carte) contre un lot de produits du camp ; +5 % de clients et +25 % de VIP par niveau de camp. Mesuré, camp investi, fin de vallée : 619 pièces par minute au lieu de 484. |
| A, D, E, F | ⬜ | |

Cible : une campagne de 20 à 26 h pour un joueur appliqué (comme aujourd'hui), avec au moins
4 nouveautés par heure partout. Ensuite, 20 à 40 h facultatives (carnet, Hiver, sans fin) pour
ceux qui veulent rester.
