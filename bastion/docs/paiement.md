# Payer les chantiers et les niveaux : un prix, une seule monnaie

Proposition de janvier 2027, à la demande du propriétaire (« le système d'amélioration des
bâtiments n'est pas satisfaisant : séparer les objets de l'argent »).

**Suite donnée** : le propriétaire a préféré l'autre voie, livrée en 2.22 : on paie en restant
dans le rond (les matériaux après 1 s, l'argent 1 s après), sans toucher aux prix (`tools/patch222.py`).
La règle ci-dessous reste en réserve, si un matériau manquant bloque encore trop souvent.

## Ce qui ne va pas aujourd'hui (mesuré dans le jeu, 2.21)

| | Vallée | Ville |
|---|---|---|
| Chantiers du récit | 34 : 26 en pièces **et** matériaux, 6 recrues en pièces **et** nourriture, 2 en pièces seules | 30 (avec les 3 facultatifs) : 23 en pièces et matériaux, 6 recrues, 1 en pièces seules |
| Niveaux des bâtiments | 28 bâtiments × 9 niveaux = **252 achats**, tous en pièces **et** 1 à 3 matériaux | 31 × 9 = **279 achats**, tous mélangés |
| Pièces dépensées en niveaux | 1,39 million | 1,63 million |
| Matériaux dépensés en niveaux | 5 433 | 5 125 |

- **Chaque prix mélange deux monnaies** : « 18 000 🪙 🔩30 ⚙️25 🧱40 ». Le joueur a les pièces mais
  il manque 4 planches : il est bloqué, et il ne sait plus à quoi servent ses pièces.
- **Payer ressemble à remplir un formulaire** : rond → bouton « Chantier » → page en tableau
  (Ressource / Reste / Stock) → « Verser les pièces » **ou** « Livrer les matériaux » **ou**
  « Terminer ». Aucun objet ne bouge, rien ne se voit sur le chantier.
- **Les niveaux se paient par morceaux** (« Verser pour le niv. 5 », « Reste : … », barre) :
  on verse ce qu'on a et on revient plus tard, plus de 250 fois par carte.

## La règle proposée

> **🧱 Les matériaux construisent. 🪙 Les pièces font grandir.**
> Un prix n'a jamais qu'une seule monnaie.

| Ce qu'on paie | Payé en | Comment on paie |
|---|---|---|
| Chantier (bâtir, réparer, agrandir le camp ou le Refuge) | **matériaux seulement** | on les **livre sur place** : les objets partent du sac, un par un, vers le chantier |
| Niveau d'un bâtiment : 2, 4, 6, 8, 10 | **pièces seulement** | **un toucher**, tout de suite, sans versement par morceaux |
| Nouvel aspect d'un bâtiment : niveaux 3, 5, 7, 9 (« Tunnel plastique »…) | **matériaux seulement** | une **rénovation**, livrée comme un chantier ; le bâtiment change sous les yeux du joueur |
| Recrues (fermier, bûcheron, caissière, porteur, pêcheur, fouilleur) | **pièces seulement** | un salaire, un toucher |
| Les tout premiers déblayages (2e potager, porte nord ; 2e potager en ville) | pièces seulement (inchangé) | ils apprennent « je vends, donc je bâtis » |

Pourquoi les niveaux 3, 5, 7 et 9 : le jeu change déjà l'aspect d'un bâtiment tous les deux
niveaux. Ce sont les moments qu'on **voit** : ils demandent de la matière. Les autres niveaux ne
changent que des chiffres : ils demandent des pièces.

C'est la même idée que dans les jeux qui marchent :

- *Clash of Clans* : chaque amélioration coûte une seule ressource ;
- *Hay Day* : grange et silo s'agrandissent avec des objets seulement, les nouveaux bâtiments
  s'achètent en pièces seulement ;
- jeux « idle arcade » (porter, empiler, déposer) : on se tient sur la zone, la marchandise part
  de la pile du joueur, la zone se remplit. C'est ce geste qui fait le plaisir.

## Ce que voit le joueur

**Chantier** (rond au sol) :
- près du rond, l'étiquette montre seulement les matériaux : « 🧱 12/40 · ⚙️ 0/25 · 🔩 30/30 » ;
- on se tient dessus 0,5 s : les objets partent du sac (puis de la réserve) un par un, avec un
  petit son, le rond se remplit, un tas de matériaux grandit sur le chantier ;
- on s'en va : ce qui est livré reste livré. Tout est là : l'animation de construction démarre ;
- il manque quelque chose : l'étiquette le dit (« Il manque 6 ⚙️ · fonderie ») et « Y aller » mène
  à la source. Le bouton « Chantier » reste pour le détail, sans tableau.

**Fiche d'un bâtiment** :
- niveau en pièces : un seul gros bouton « ⬆️ Niveau 4 · 🪙 710 ». Un toucher : les pièces partent
  du compteur vers le bâtiment, les crans se remplissent, le gain s'affiche. Pas assez : le bouton
  dit « Il manque 🪙 120 », sans versement partiel ;
- rénovation : « ✨ Rénovation : Tunnel plastique », les matériaux en compteurs (« 🪚 8/12 ») et
  « Livrer » : les objets partent du joueur vers le bâtiment. Tout est livré : le nouvel aspect
  apparaît avec l'animation de construction.

## Les prix : mêmes totaux qu'aujourd'hui

Les niveaux sont regroupés par deux, comme les aspects. Pour chaque bâtiment :

- pièces : niveau 2 = prix actuel du niv. 2 ; niveau 4 = niv. 3 + niv. 4 ; niveau 6 = niv. 5 + 6 ;
  niveau 8 = niv. 7 + 8 ; niveau 10 = niv. 9 + 10 ;
- matériaux : rénovation 3 = niv. 2 + 3 ; rénovation 5 = niv. 4 + 5 ; rénovation 7 = niv. 6 + 7 ;
  rénovation 9 = niv. 8 + 9 + 10.

Les pièces retirées des chantiers (213 000 dans la vallée, 155 000 en ville) passent sur les
niveaux en pièces : +15 % dans la vallée, +10 % en ville. Au total, un joueur dépense autant de
pièces et de matériaux qu'avant : la durée de vie de `docs/duree-de-vie.md` ne bouge pas.

Exemple, le potager de la vallée (🪚 planches, 🪨 gravats, 🔩 ferraille, ⚙️ acier) :

| | niv. 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|
| Aujourd'hui | 150 🪙 + 4 🪚 | 240 + 8 | 380 + 12 | 610 + 16 | 980 + 22 | 1 570 + 18 | 2 520 + 28 | 4 030 + 16 | 6 440 + 20 |
| Proposé | **170 🪙** | **12 🪚** | **710 🪙** | **28 🪚🪨** | **1 830 🪙** | **40 🪨🔩** | **4 700 🪙** | **64 🪨⚙️🔩** | **12 040 🪙** |

## Les parties en cours

- Rien n'est perdu. Ce qui a été versé sur un prix qui change de monnaie est rendu : pièces versées
  sur une rénovation ou un chantier → rendues au joueur ; matériaux versés sur un niveau en pièces →
  rendus à la réserve. Un message le dit une fois au chargement.
- Les niveaux déjà atteints ne bougent pas. Les index d'objectifs ne bougent pas (vallée comme
  ville).
- Un conseil apparaît une fois, quand le joueur a assez de pièces pour un niveau :
  « 🪙 Tes pièces font grandir tes bâtiments : touche-en un ».

## Découpage

Une version, la **2.22** (les expéditions en hélicoptère passent en 2.23) :

1. prix à une seule monnaie (chantiers, niveaux, rénovations, recrues, agrandissements du camp
   et du Refuge), rendu des versements, fiche des bâtiments ;
2. livraison sur place : objets qui volent du joueur au chantier, tas qui grandit, étiquettes en
   compteurs, page « Chantier » sans tableau ;
3. mesure : nombre de touchers par achat, temps pour finir chaque carte (mêmes tests que
   `docs/duree-de-vie.md`), en français et en anglais.
