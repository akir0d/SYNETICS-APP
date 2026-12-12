# Chapitre 2 — La Ville : la Chute du Refuge

Document de conception final : design et ingénierie. Racine du code : `/home/user/SYNETICS-APP/bastion`. Version actuelle : 0.21.0, versionCode 38.

---

## 1) Pitch

Dans la vallée, une fois le bus prêt (il garde ses convois de provisions), la radio capte l'appel d'urgence du Refuge, le camp militaire de la ville : « ça devient l'enfer ». On déblaie la maison effondrée de la ferme, qui devient un garage. On y retape un pick-up et on le blinde au métal : grilles sur les vitres, plaques sur les portières, pare-buffle. On part. Le pick-up force le passage dans la voie express bouchée et arrive au Refuge, un camp de réfugiés militaire monté sur le parking d'une galerie commerciale : barrières, grillages barbelés, rangées de tentes, sacs de sable, miradors, projecteurs, hélico posé dans la cour de l'hôpital voisin. Une marée de zombies est déjà en train d'attaquer. On en abat autant qu'on peut et on fait monter des survivants dans l'hélico (ils reviendront plus tard pour aider, comme les survivants du camp 1). Le Refuge tombe sous tes yeux et le pick-up est démoli. Au matin, tu rebâtis tout, mais à la manière de la ville. On ne plante plus de forêt et on ne coupe plus de bois : on **récupère**. On démonte les voitures, on arrache le fil de fer des poteaux tombés pour tresser du grillage, on fouille les immeubles étage par étage, on pompe l'eau du canal, on fait tourner un groupe électrogène et on reprend les rues une à une. Au bout, ton pick-up réparé te ramène à la vallée.

---

## 2) La carte

### 2.1 Règles de caméra (relevées dans main.ts)
- La caméra est au sud et regarde le nord : `CAM_DIR (0, 1, 0.78)`, plongée de 52°, fov 32°, `camDist` entre 22 et 42. Repère : x vers l'est, z vers le sud.
- En portrait, on voit environ 14 m de large, environ 19,6 m devant le joueur (au nord) et environ 12,7 m derrière.
- **R1, masquage.** Un volume de hauteur H cache le joueur quand celui-ci se tient à moins de `d = (H − 1) / 1,28` m au nord de sa façade nord (8 m → 5,5 m ; 14 m → 10 m). Donc :
  - les volumes hauts vont au nord des zones jouables ;
  - sinon, ils sont « découpables » (voir 4.13).
- **R2, tours.** Les gratte-ciel (z < −50) ne sont jamais à l'écran en jeu. Ce sont des fonds de cinématique en low-poly. En jeu, on suggère la hauteur autrement :
  - pieds de façades qui sortent par le haut de l'écran ;
  - ombres de tours peintes au sol ;
  - panaches de fumée ;
  - fenêtres allumées la nuit.
- **R3, mur sud.** Au sud du camp, rien d'opaque au-dessus de 1,6 m (constante LOW). Le reste est en grillage à claire-voie : on voit toujours le comptoir et la caisse.
- **Garde-fou.** Un `assert` de développement dans `buildCity` vérifie R1 pour tout objet placé au sud d'une zone jouable.

### 2.2 Plan d'ensemble

```
        x −54          −23 −19        0         19 23   29 31                 54
z −54  ░░░░░ TOURS DU CENTRE (décor de cinématique, 30–70 m, brume) ░░░░░░░░░░░░░░░
z −46  ── limite nord jouable (socles des tours) ────────────────────────────────────
       │ hors limites       │ SQUARE      │Av.│ IMMEUBLE DE │ É │ IMMEUBLE EFFONDRÉ │
       │ BÂTIMENT DE        │ métro ⊗     │Cen│ L'AVENUE    │ C │ chantier de       │
z −36  │ L'HÔPITAL 14 m     ├─ RUE BASSE ─┼───┼─────────────┤ H │ démolition,       │
       │ x −50..−24         │ ÎLOT NO     │ x │ ÎLOT NE     │ A │ 5 tas de gravats  │
z −20  │ z −24..−12         │ brique      │±3 │ brique      │ N │ x 31..52          │
       │ urgences ⊗         ├─ RUE HAUTE ─┴───┴─────────────┤ G │ ⊗ rampe effondrée │
z −11  ├────────────────────┤R│        LE REFUGE              │A│ DÉPÔT DE DÉPANNAGE │
       │ COUR DE L'HÔPITAL  │u│   parking, CAMP −13..13 → ±19 │v│ centrale à béton   │
z 5    │ FARM −48..−23      │e│                               │.│ SUPERMARCHÉ        │
z 11   │ serres, hélistation│l│   poste de contrôle (0, 11)   │E│ STATION 24..50     │
z 13.5 ╞═══ VOIE EXPRESS (ROAD_Z 19) : couloir déblayé, bouchon des deux sens ═══════╡
z 26   │ quais · plaques d'égout ⊗ · trouée x −2..6 vers le canal                      │
z 30.5 ≈≈≈≈≈≈≈≈ LE CANAL (x −46..22, z 30.5..37) ≈≈≈≈≈≈≈ │ centre auto (fonderie) │
z 37+  ░ rive sud : entrepôts bas (≤ 6 m), hors limites ░
```

### 2.3 Ce que remplace chaque zone de la vallée

| Vallée | Ville | Emprise moteur | Rôle |
|---|---|---|---|
| Camp | **Le Refuge**, parking d'une galerie | CAMP −13..13 × −11..11, jusqu'à ±19 (inchangé) | base |
| Ferme | **Cour de l'hôpital** | FARM −48..−23 × −11..11 (inchangé, fusion du niveau 5 conservée) | serres, hélistation, pharmacie |
| Station | **Supermarché et station-service** | STATION 24..50 × 5..31, porte ouest à z 19 (inchangé) | rayons, pompes, centre auto |
| Route | **Voie express** | ROAD_Z 19 (inchangé) | épaves, réservoirs, poteaux, clients |
| Étang | **Canal** rectangulaire | POND devient `{ x0 −46, x1 22, z0 30.5, z1 37 }` | station de pompage |
| Carrière | **Immeuble effondré** | x 31..52 × z −44..−12 | gravats, chantier de démolition |
| Forêt | **Le Centre** (plus aucun arbre exploitable) | x −19..19 × z −12..−46 | rues, îlots, fouilles, métro |
| Fonderie de pierre | **Centrale à béton** du dépôt | (25.2, −5), comme dans la vallée | 🪨 → 🧱 |
| Passage ferme–camp | **Ruelle de l'hôpital** | x −23..−19 | camion-radio (−21, −4) |

### 2.4 Repères et coordonnées

**Voie express (z 13.5..26)**
- Profil : 2 × 3 voies, glissière centrale en béton à z 20.6.
- **Les deux sens sont bouchés.** L'armée a ouvert au bulldozer un couloir sur les voies nord (z 14..20.2). Les clients et les réfugiés y marchent, aux z actuels 19.8 et 18.4.
- Les voitures poussées s'alignent contre la glissière : c'est la ligne des épaves exploitables.
- Voies sud : environ 50 à 60 voitures en décor instancié.
- Trouée x −2..6 avec passage piéton : seul accès au quai.
- Lampadaires à crosse tous les 16 m, murs antibruit à z 27.
- Épaves 🔩 (avec repousse) : (13.5, 21.2), (−6, 21.2), (−24, 21.2), (−38, 21.4), (40, 23.5) et (30, 24), ces deux dernières dans la station.
- Réservoirs ⛽ : (−16, 21.2), (18, 21.2), (−44, 21.2), (32, 23.6).
- Bus militaire calciné : (−30, 22.5), en décor.
- **Ton pick-up démoli pendant la bataille** : `L.bus` (−14, 19.4), zone de paiement `L.busPad` (−14, 15.7), comme le bus de la vallée.
- Plaques d'égout : (−9, 16.8), (11, 17.2), (−30, 16).

**Le Refuge** : voir la partie 3. Poste de contrôle à la porte sud (0, 11).

**Le Centre**
- Rues :
  - Rue Haute, est-ouest, z −12..−19.5, devant la porte nord ;
  - Avenue Centrale, nord-sud, x −3..3 ;
  - Rue Basse, est-ouest, z −30..−36.
- Îlots en brique de 2 à 3 étages (7 à 10 m), avec escaliers de secours en zigzag, rideaux de fer, auvents, enseignes vierges et climatiseurs sur les toits :
  - îlot NO (x −19..−4, z −20..−30) : pharmacie (porte à (−8, −19.6)), laverie-logements (−15, −19.6) ;
  - îlot NE (x 4..19, z −20..−30) : quincaillerie (9, −19.6), bureaux (15, −19.6) ;
  - square (x −19..−4, z −36..−46) : arbres morts en décor, kiosque, **bouche de métro** (−12, −38) ;
  - immeuble de l'avenue (x 4..19, z −36..−46, 5 étages, adossé à la limite nord, donc jamais masquant) : hall (10, −35.6).
- Poteaux électriques tombés ➰ : (−8.5, 13.4) et (12.5, 13.6) devant le camp ; (−15, −15.5) et (14, −16) dans la Rue Haute ; (−2.2, −27) et (2.4, −40) sur l'avenue.
- Mobilier : feux sur potence (orange clignotant la nuit), passages piétons, bouches d'incendie, abribus, caddies.

**L'échangeur (repère vertical)**
- Autoroute aérienne nord-sud. Tablier x 23..29, à 7,5 m, de z −54 à z −16.
- Piles (rayon 0,7, comptées comme solids) en x 23.9 et 28.1, à z −46, −34 et −22.
- Voitures figées sur le tablier : on les voit en silhouette d'en bas.
- La dernière travée s'est effondrée en pente sur le dépôt (x 23..30, z −16..−8, bloc nav). C'est la **rampe**, bouche de horde jamais condamnable.
- On le voit depuis le quart nord-est du camp, l'avenue de l'Est (x 19..23) et le chantier. On marche dessous pour rejoindre l'immeuble effondré : la coupe s'applique.

**Dépôt de dépannage** (x 24..50, z −11..4)
- Décor bas (4 m au plus) : dépanneuse, voitures de fourrière.
- Centrale à béton (25.2, −5), entrée (24, −1.8), sortie (27.6, −1.8).

**Immeuble effondré**
- Une tour de bureaux s'est couchée. Son moignon est hors limites au nord, à (46, −50).
- Crêtes de gravats de 4 m au plus.
- Tas 🪨 : (35, −22), (39.5, −27), (44, −21.5), (37, −33), (46, −31).
- Baraque du chantier (33, −16.5), zone de paiement (31.5, −13).

**Supermarché (STATION)**
- Bâtiment x 38..49.5 × z 5.5..13.5, 6 m, toit en coupe, porte x 43..45.
- Trois rayons 🥫 à (40.5, 9), (44, 9) et (47.5, 9). Réserve à fouiller (48, 12).
- Pompes (33, 12.6) et (36.4, 12.6), auvent (34.7, 12.6).
- Centre auto, qui sert de fonderie : (36.5, 27), entrée (33.2, 24.6).
- Palettes du quai de chargement : (47, 28).
- **Carambolage** devant la porte ouest (24, 19), `locks.east` : 4 épaves.

**Hôpital**
- Bâtiment principal **hors de FARM**, au nord : x −50..−24, z −24..−12, 14 m. Sa façade sort par le haut de l'écran quand on est dans la cour. Rien n'est jouable au nord de z −12 pour x < −23.
- Portes des urgences (−36, −12.4) : une bouche de horde.
- Cour (FARM) :
  - 3 serres sur les emplacements des champs (−29, −4.5 / 1.5 / 7.5) ;
  - **hélistation** (−40.5, −2), rayon 3.2 (l'emplacement du moulin reste vide en ville) ;
  - pavillon des urgences à l'emplacement `farmhouse` (−42, 8.5), avec la porte de la pharmacie à (−38.8, 8.6).
- Porte sud (x −34) bouchée par 2 ambulances et un fourgon encastrés, sans marquage (`locks.west`, 3 épaves). Porte est (FARM_EAST_GATE) fermée par une chaîne.

**Canal**
- Quai en béton à z 30.2.
- Station de pompage : `L.dock` (2, 29.2), poste `L.fishSpot` (2, 30.5).
- Escalier du quai (−18, 29.6) : une bouche de horde.
- Caravane du marchand sur le quai (−9, 27.6).

**Horizon**
- 20 à 24 tours génériques, de simples boîtes à bandes de fenêtres en couleurs de sommets, au-delà de z −50 et en x ±60.
- Aucune silhouette reconnaissable : pas de flèche ni de couronne célèbre.

**Limites**
- Murs invisibles à z −46, au nord de z −12 pour x < −23, le long du canal et en x ±54.
- Les zombies restent bornés à ±52.

### 2.5 Comment le moteur s'adapte
- **layout.ts**
  - `cityPlan()` explicite, sans dériver de `valley()` et sans miroir (`L.mirror` disparaît).
  - Même type que la vallée, plus des clés que la vallée remplit vides : `blocks`, `spawnZones`, `occluders`, `salvage{wrecks, tanks, poles, pallets, shelves, rubble}`, `jams`, `loot`, `sectors`, `lots`, `checkpoint{x, z, spots[3]}`, `generator`, `helipad`, `deck`, `canal`, `customerX`, `roadBlocks`, `caravan`.
  - `placeText` devient un dictionnaire : la ferme → l'hôpital, l'étang → le canal, la station → le supermarché, la carrière → le chantier, la forêt → le Centre, la vallée → la Ville.
  - Assertion sur le plan : `FARM.maxX < CAMP.minX`, avec les mêmes minZ et maxZ (pour `joinFarm`).
- **world.ts** : `buildWorld()` appelle `buildCity()` (nouveau dossier `src/city/`). Les branches `CITY` quittent les constructeurs de la vallée.
- **nav.ts**
  - `route(p, dest, regions, blocks)` : `outside()` reçoit les boîtes de `L.blocks` (îlots, hôpital, supermarché, bouchons, rampe).
  - Graphe des coins précalculé, recalculé seulement quand le camp change de taille.
  - Itinéraire mis en cache 0,3 s par agent.
  - En vallée, `blocks = []` : comportement identique.
- **zombies.ts** : apparition par zones pondérées (`L.spawnZones`). La vallée a 3 zones qui reproduisent exactement ses 45 % route, 25 % nord et 30 % flancs.
- **stations.ts** : `ROAD_BLOCKS` et l'apparition des clients (±36 / ±40) viennent de L.
- **events.ts** : la caravane vient de `L.caravan`.
- **main.ts** : `dockWalls` sont dérivés de `L.dock` (fin de z 28.6 / 31.2 écrits en dur), plus de `mirrorObj`.
- **bake.ts** : `strip()` garde l'attribut `uv` pour les matériaux texturés.
- **progress.ts** : nouvelle clé de sauvegarde `dernier-bastion.ville.v2`. Les parties de test de la carte miroir 0.21 sont abandonnées ; le profil (gemmes, tenues, armes) n'est pas touché.

---

## 3) Le camp de réfugiés militaire : le Refuge

### 3.1 Sol, ambiance et emplacements
- **Sol** : asphalte du parking en couleurs de sommets, places peintes en blanc effacé, taches d'huile, plaques d'égout, caillebotis de palettes de la porte sud au PC. Les lampadaires du parking restent debout à l'intérieur et s'allument avec le courant.
- **Accessoires**, fusionnés par tuile :
  - rangées de tentes kaki à toit arrondi sur les places peintes ;
  - PC sous filet de camouflage (à la place du feu de camp) avec table de cartes en aplats, sans texte ;
  - caisses de munitions et lits de camp (à la place des sièges) ;
  - cuves blanches en cage ;
  - toilettes de chantier ;
  - mâts d'éclairage sur remorque jaune ;
  - nids de sacs de sable ;
  - mât d'antenne (à la place du panneau solaire) ;
  - manche à air orange et blanche ;
  - camions 6×6 et 4×4 kaki génériques ;
  - toile brise-vue verte.
- **Symboles** : croix médicale **verte** ; aucun drapeau, insigne, sigle ni texte.
- **Palette** : béton 0xbdb6a8, asphalte 0x56575a, trottoir 0xc9c3b6, olive 0x5a6e3a, sable des sacs 0xc9b48a, gabions 0xc8b48c, toile 0xe8e2d4, jaune des mâts 0xf2c14e, rouge des barrières 0xd94c3a, brique 0xa8553f, verre 0x7f9fb0.
- **Rendu** : Lambert lisse, volumes arrondis (rbox, rcyl, lathe, puff).

| Emplacement de la vallée (non miroir) | Au Refuge |
|---|---|
| campfire (0, 0.5) | PC et brasero du mess |
| beds (−10.3 / −5.4, −7 / −2.8) | bacs potagers |
| kitchen (−9.2, 4.6), entrée (−6.9, 6.7) | **cantine** : pile vivres en (−6.9, 6.7), pile eau en (≈ −7.6, 2.4) |
| sawmill (6.4, −9.2) | **atelier de grillage** |
| bench (10.6, 1.6) | établi |
| tower (10.6, 7.6) | mirador du poste de contrôle |
| shelter (10.2, −4.2) | dortoir |
| chest (3.4, −3.2) | dépôt |
| stall (7.1, 11) | comptoir du troc, dans le mur sud |
| nouveau | groupe électrogène (11.4, −9.4), réservoir (11.2, −7.2) |
| nouveau | décombres de la tente de ravitaillement (−4, 1.5), fouille du tutoriel |
| nouveau | pile de palettes (5, 4) |
| porte sud (0, 11) | **poste de contrôle** : barrière levante, guérite (−3.6, 13), chicane de glissières hors du couloir, 3 places d'attente `L.checkpoint.spots` à l'ouest de la porte |

**Ruines du Refuge d'avant la chute.** Les bandes x 13..19 (est) et −19..−13 (ouest), et le passage −23..−19, sont couvertes de ruines : tentes affaissées, gabions éventrés, mâts couchés, citerne brûlée. Elles sont gardées hors de bakeStatic (`world.keep`) et on les démolit pour s'agrandir (voir 4.10).

### 3.2 Clôture : six paliers (table `CITY_WALLS` de `src/walls.ts`)

| Palier | Aspect | Répare avec | Solidité | Coût à l'établi | Prérequis |
|---|---|---|---|---|---|
| 1 Grillage de chantier | panneaux sur plots de béton, colliers, bâche verte déchirée, 2 m | ➰ fil de fer | ×1 | départ | — |
| 2 Grillage barbelé | poteaux d'acier, grillage de 2,4 m, bavolet à 3 fils, rouleau de concertina, brise-vue un panneau sur deux | ⛓️ grillage | ×1,8 | 900 🪙, 40 ⛓️ | atelier de grillage |
| 3 Sacs de gravats | grillage doublé d'un muret de sacs de 1,3 m (0,8 m au sud) avec créneaux | 🪨 | ×3 | 4 500 🪙, 150 🪨 | chantier de démolition |
| 4 Gabions | caissons grillagés doublés de toile beige, concertina en tête (au sud : une rangée de 1,1 m et du grillage) | 🪨 | ×3,6 | 7 000 🪙, 120 🪨, 40 ⛓️ | chantier |
| 5 Murs en T | dalles de béton de 2,9 m, anneaux de levage, coulures (au sud : glissières et grillage) | 🧱 | ×4,2 | 12 000 🪙, 120 🧱, 20 ⚙️ | centrale à béton |
| 6 Rempart d'acier | tôles soudées sur les murs en T, chemin de ronde, fil sur isolateurs | ⚙️ | ×6 | 22 000 🪙, 80 ⚙️ | fonderie |

- **États de dégâts** (4) : intact, cabossé, déchiré et pendant, arraché (poteau tordu, panneau au sol).
- **Hauteurs** : HIGH 2,9 m au nord, à l'est et à l'ouest. Au sud, LOW 1,6 m pour l'opaque, le reste en grillage.
- **Rendu du grillage** : un panneau de 2 triangles avec `chainLinkTexture` en alphaTest et des poteaux d'acier. Les pieux d'angle deviennent des poteaux d'acier.
- **Inchangés** : PV, réparation, achat à l'établi, `save.wallTier`, `joinFarm`.
- **Établi en ville** :
  - « Barbelés » remplace « Palissade renforcée » : même effet, rouleau de barbelé au pied ;
  - « Électrification » est une option, voir 4.6.
- **Enceinte de l'hôpital** : vieux grillage vert de 3 m, puis grillage barbelé (farmLv 1), puis sacs (farmLv 2). À la fusion, elle prend le palier du camp.

### 3.3 Portes (une par palier)
La barrière levante est une pièce `gatePart` qui suit l'angle des battants : levée le jour, baissée la nuit.
1. Deux panneaux de chantier à roulettes, une chaîne.
2. Portail coulissant grillagé, barbelé en tête.
3. Chicane de sacs de sable, barrière rouge et blanche.
4. Sas en gabions, portail d'acier.
5. Porte coulissante dans les murs en T, guérite, feu vert le jour et rouge la nuit.
6. Portail blindé à double battant, projecteur et gyrophare orange.

### 3.4 Miradors (towerSkin ville, 5 aspects)
- Les aspects : échafaudage bâché · mirador de bois et tôle · mirador sur sacs de sable · tour en gabions · tour blindée à projecteur.
- Le projecteur utilise la `tower.light` déjà présente (une SpotLight créée à intensité 0).
- Positions inchangées : poste de contrôle, coins (±19.4, ±11.4), hôpital.
- Un soldat y monte la garde la nuit (soldats soignés, voir 4.11).

### 3.5 Niveaux du camp (`CAMP_LEVELS` ville ; `campSizes` inchangé)
1. **Camp de fortune** : grillage de chantier, bâches, caisses.
2. **Camp de réfugiés** (5 000 🪙, 30 🪚, 30 ⛓️).
   - Il faut avoir démoli les ruines de l'est.
   - Chantiers : poste de commandement, tentes 1 et 2, 2 miradors d'angle.
3. **Zone de regroupement** (9 000 🪙, 50 🪚, 30 🔩, 20 🍲).
   - Il faut avoir démoli les ruines de l'ouest.
   - Chantiers : tente de quarantaine, tentes 3 et 4, miradors.
4. **Base avancée** (10 000 🪙, 80 🪨, 25 ⚙️). Chantier : hangar logistique.
5. **Zone verte** (30 000 🪙, 150 🧱, 40 ⚙️). Le Refuge et l'hôpital sont réunis derrière une seule enceinte : c'est l'emprise vue pendant la bataille.

### 3.6 Bâtiments (5 aspects chacun, un nouvel aspect tous les 2 niveaux, emprises du tableau SOLIDS)

| Bâtiment (emplacement de la vallée) | Aspects 1 → 5 |
|---|---|
| Bacs potagers (potagers) | pneus remplis de terre · bacs de palettes · bacs de chantier · bacs surélevés en goutte-à-goutte · tunnel de culture |
| Serres de l'hôpital (champs) | bâches sur arceaux · tunnel plastique · serre éclairée · serre hydroponique · ferme verticale |
| Atelier de grillage (scierie) | pinces et établi · treuil sous bâche · machine à grillage · atelier en conteneur · tréfilerie |
| Cantine (cuisine) | réchaud et marmite · remorque-cuisine · tente cantine · cuisine en conteneur · réfectoire |
| Comptoir du troc (étal) | caisses retournées · table pliante · comptoir de sacs · guichet en conteneur · marché couvert illuminé |
| Dépôt (réserve) | bâche et palettes · caisses militaires · rayonnages · conteneur · conteneurs gerbés |
| Dortoir (abri) | tentes igloo · tente militaire · tente sur plancher · préfabriqué · préfabriqués empilés |
| Tentes 1 à 6 (maisons) | bâche tendue · tente militaire · tente sur plancher · module préfabriqué · module à étage |
| Poste de commandement (armurerie) | caisses de munitions · tente de commandement · conteneur blindé · bunker de sacs · bunker de béton |
| Tente de quarantaine (infirmerie, niveau 3) | tente blanche à bande verte · tente double · préfabriqué médical · module de soins · antenne médicale (reprend l'effet de l'infirmerie) |
| Hangar logistique (entrepôt, niveau 4) | tente-hangar arquée, puis ses agrandissements |
| Station de pompage (ponton) | seau et filtre à sable · pompe à bras · motopompe · quai et pompe électrique · station de pompage |
| Chantier de démolition (carrière) | masse et brouette · étais et palan · mini-pelle · concasseur · grue de démolition |
| Centrale à béton (fonderie de pierre) | bétonnière à bras · bétonnière et moules · petite centrale · centrale et silo · usine de préfabriqués |
| Fonderie du centre auto (fonderie) | forge de fortune · four à gaz · atelier de soudure · four à induction · aciérie |
| **Groupe électrogène** (nouveau, à la place du château d'eau) | petit groupe sur palette · groupe sur remorque · groupe en conteneur · groupes jumeaux · micro-centrale |
| **Hélistation** (nouveau, dans la cour de l'hôpital) | dalle dégagée · cercle et balises · balisage lumineux · plateforme et manche à air · base héliportée |
| Camion-radio (antenne radio) | camion de transmissions à mât télescopique (−21, −4) |

Les niveaux 9 et 10 coûtent de l'acier ⚙️ et des médicaments 💊.

---

## 4) Nouvelles mécaniques

### 4.1 Récupérer la ville (nœuds de récupération)
- **Le joueur.** On ne plante plus d'arbres et on n'en coupe plus. Chaque nœud a son outil, son stock et sa repousse, et un nœud entamé se tasse.
  - Épaves : marteau, 6 🔩, +1 toutes les 9 s.
  - Réservoirs : siphon, 2 ⛽, +1 toutes les 30 s. Les pompes de la station restent une `Pump`.
  - Poteaux tombés : pince, 5 ➰, +1 toutes les 10 s.
  - Palettes : marteau, 6 🪚, +1 toutes les 9 s.
  - Rayons du supermarché : à la main, 5 🥫, +1 toutes les 14 s.
  - Gravats : masse, 8 🪨, +1 toutes les 6 s, une fois le chantier ouvert.
- **Pourquoi c'est satisfaisant.** Un geste neuf par matériau, des sources lisibles (une voiture, un poteau, une palette) et un monde qui « se vide » visiblement.
- **Code.**
  - Nouveau `src/city/salvage.ts` : `SalvageNode { item, amount, max, regen, radius, tool, model, shrink }`.
  - **Les classes de la vallée** (ChopTree, ScrapSource, StoneSource, Pump) **ne sont pas touchées.**
  - `interact()` gagne une boucle sur les nœuds, seulement en ville.
  - `player.setTool` gagne `'pliers'`, `'siphon'` et `'sledge'`.
  - Les épaves sont des instances dont on met à jour `instanceMatrix` pour la secousse.
  - `HelperCtx.nodes(items[])` en ville.

### 4.2 Le Bouchon : dégager voiture par voiture
- **Le joueur.** Certaines épaves sont uniques : 8 coups de marteau chacune (+3 🔩), puis la voiture est tirée sur le côté en 2 s. Quand la dernière part, un passage s'ouvre :
  - camion couché devant la porte nord : ouvre la porte nord, c'est le tutoriel ;
  - ambulances des urgences (3) : ouvrent l'hôpital (`locks.west`) ;
  - carambolage du supermarché (4) : ouvre STATION et les clients de l'est (`locks.east`, `Market.eastOpen`).
- **Pourquoi c'est satisfaisant.** Une clé physique de déblocage, plus parlante qu'une zone de paiement en pièces.
- **Code.** `JamWreck` (dans salvage.ts) : pas de repousse, animation de remorquage, solide désactivé (`Circle.off`). `L.jams { id, cars, lock: Segment, opens }`. `save.city.jams`. Le ferrailleur aide via `ctx.reachable`.

### 4.3 Fouiller les immeubles, étage par étage
- **Le joueur.** Huit portes à rideau de fer ondulé, sans enseigne. On reste immobile dans le cercle : une jauge de 2,5 s se remplit, le rideau remonte et l'étage lâche 3 à 5 objets.
  - L'étiquette affiche par exemple « 🏢 Pharmacie · 2/3 étages ».
  - Chaque étage se regarnit en 12 min.
  - Un rond vert peint au sol marque un immeuble vidé.
  - Une porte d'un secteur rouge est barricadée.
  - **Seul risque** : 10 % de chances par étage que 1 ou 2 rôdeurs dévalent l'escalier.
- **Sites et tables de butin.**

| Site | Étages | Butin |
|---|---|---|
| Tente de ravitaillement (tutoriel) | 1 | 🥫 |
| Pharmacie de la Rue Haute | 3 | 💊 50 %, 🥫 30 %, 💧 20 % |
| Laverie-logements | 3 | 🪚 40 %, 🥫 30 %, ➰ 30 % |
| Quincaillerie | 2 | ➰ 40 %, 🔩 35 %, 🪚 25 % |
| Bureaux | 4 | ➰, 🔩, 🥫, pièces |
| Immeuble de l'avenue | 5 | 🥫, 💊, 🪚, pièces, 💎 rare |
| Pharmacie de l'hôpital | 2 | 💊 70 %, 💧 30 % |
| Réserve du supermarché | 2 | 🥫 60 %, 💧 20 %, ⛽ 20 % |

- **Pourquoi c'est satisfaisant.** On « fait les boutiques » : la ville vit entre deux chantiers, et on a envie de revenir.
- **Code.**
  - `LootSite extends Cache` (events.ts), avec `floors`, `table`, `refillMs` et `sector`.
  - Rideau monté en translation, modèle fusionné une seule fois.
  - `save.caches` garde l'heure de regarnissage de chaque étage.
  - La jauge reprend la condition `settled` de la pêche.
  - Nouveau `horde.ambush(x, z, n)` qui prend dans le pool, même de jour.
  - `giveLoot(pos, kind)` lit la table du site.

### 4.4 La chaîne du grillage
- **Le joueur.** Fil de fer ➰ arraché aux poteaux, puis l'atelier de grillage tresse 2 ➰ en 1 ⛓️ (1,8 s). Le fil répare le palier 1 de la clôture, le grillage pose et répare le palier 2. On voit sa clôture passer du chantier au camp militaire.
- **Pourquoi c'est satisfaisant.** C'est la demande du propriétaire, avec un vrai geste et une vraie machine, à la place de la scierie.
- **Code.**
  - Un `Converter` existant à l'emplacement de la scierie.
  - `src/walls.ts` : tables `VALLEY_WALLS` et `CITY_WALLS { name, icon, item, mul, look, cost, need }`, en données pures sans three.
  - palisade.ts choisit `wallStates`, `doorFor` et `gateFrame` d'après la **clé d'aspect**, plus d'après le numéro du palier. Les constructeurs de la ville sont dans `src/city/fence.ts`.
  - `WALL_COSTS` et les prérequis sont lus dans la table.
  - `textures.ts chainLinkTexture()`.
  - `props.ts` : `hesco()` et `twall()` (concertina et sandbags existent déjà).

### 4.5 L'eau et la cantine à deux entrées
- **Le joueur.**
  - On pompe au bout du quai, immobile comme à la pêche : 1 💧 toutes les 1,6 s, +15 % par niveau. Le filtrage fait partie des aspects de la station de pompage.
  - La cantine prend **1 vivre** (🥕, 🍅 ou 🥫) **et 1 💧** pour faire 1 🍲 (2,4 s).
  - L'eau se vend aussi (6 🪙) et sert dans des coûts (familles, pick-up).
- **Pourquoi c'est satisfaisant.** C'est la logistique centrale de la ville : canal, cantine, recrues. Le porteur prend tout son sens.
- **Code.**
  - `Converter` reçoit une option `second?: { at, accepts }`, c'est-à-dire une **deuxième Pile d'entrée séparée**. Aucun bouchon n'est possible, car chaque pile n'accepte que son groupe.
  - `update()` consomme 1 objet de chaque pile.
  - Seule la cantine de la ville s'en sert.
  - Le quai reprend le code de la pêche (`isBuilt('dock') && settled && near(fishSpot)`) et donne `'water'`.
  - `porterDrop()` a une table par carte : 💧 et vivres vers la pile de la cantine qui en manque le plus.
  - offline.ts : cadence = le minimum des deux entrées ; le conseil dit « la cantine manque d'eau ».

### 4.6 Le courant : groupe électrogène et flaques de lumière
- **Le joueur.**
  - On verse les bidons ⛽ dans le réservoir du groupe : 12 bidons, +2 par aspect.
  - **Consommation la nuit uniquement** : 1 bidon toutes les 40 s (+8 s par aspect), soit 2 à 3 bidons par nuit.
  - Avec le courant, la nuit :
    - les 4 mâts et les lampadaires du parking s'allument ;
    - dans une **flaque de lumière**, les zombies avancent 25 % moins vite et prennent ×1,5 de dégâts des miradors et des soldats ;
    - les survivants continuent de travailler dans le camp éclairé.
  - Le jour : la motopompe du quai tourne à ×1,5 (1 bidon toutes les 2 min pendant qu'on pompe).
  - **Électrification**, option de l'établi qui demande le groupe au niveau 3 : à chaque coup sur la clôture, 35 % de chances d'une décharge (recul de 1,5 m, dégâts 1 + menace/4, étincelles). La consommation double.
  - Jauge ⚡ à côté de l'horloge, orange quand le réservoir ne tient plus une nuit. Toast « Le groupe tousse : plus de carburant ! ». Les lumières clignotent puis s'éteignent.
  - **Tout est automatique, sans panneau d'interrupteurs.** Le porteur fait le plein.
- **Pourquoi c'est satisfaisant.** Le carburant devient précieux et la nuit éclairée se lit tout de suite à l'écran.
- **Code.**
  - Nouveau `src/power.ts` : `Generator { tank: Pile<'fuel'>, fuel, update(dt, night) }`.
  - Les lumières de l'électrogène ne sont pas de vraies sources : émissif, halos et flaques additives au sol.
  - Les SpotLights des miradors existent déjà ; on ne change que leur intensité, ce qui ne recompile aucun shader.
  - Horde : facteur `slow(x, z)` (test sur 6 cercles au plus).
  - Rappel `onWallHit` pour la décharge.
  - helpers.ts : pas de repos de nuit dans le camp tant qu'il y a du courant.
  - blevels.ts : kind `'power'`.
  - `save.city.power { fuel }`. Hors ligne, rien ne consomme.

### 4.7 Les bouches de la horde, les fronts du soir, les condamnations
- **Le joueur.** En ville, la horde sort de bouches nommées, puis suit les rues.

| Bouche | Position | Ouverte | Condamnation |
|---|---|---|---|
| Rampe de l'échangeur | (26, −14) | nuit 1 | jamais |
| Plaques d'égout | (−9, 16.8), (11, 17.2), (−30, 16) | nuit 3 | 2 400 🪙, 20 🔩, 10 ⛓️ |
| Urgences de l'hôpital | (−36, −12.4) | quand l'hôpital ouvre | 4 000 🪙, 25 ⛓️, 20 🪚 |
| Métro du square | (−12, −38) | nuit 7 | 6 000 🪙, 30 🧱 |
| Escalier du quai | (−18, 29.6) | nuit 10 | 3 000 🪙, 20 🪚, 15 ⛓️ |
| Autoroute ouest | (−54, 18) | nuit 12 | jamais : c'est la route des brutes |

  - Au crépuscule, le front du soir est annoncé : « 🌆 Ce soir, ils descendent de l'échangeur ! ». 70 % de la horde passe par ce front, le reste par les autres bouches ouvertes.
  - Une étiquette « 🧟×n » s'affiche sur chaque bouche active, avec une flèche au bord de l'écran.
  - Chaque bouche condamnée sort du tirage et réduit l'effectif de 10 % (jamais sous 60 %).
  - Hors du camp, les zombies continuent de surgir autour du joueur.
- **Pourquoi c'est satisfaisant.** On sait d'où vient la menace et on choisit quoi sceller en premier : un vrai choix stratégique.
- **Code.**
  - `L.spawnZones [{ id, pts, weight, opensAt, seal }]` ; `Horde.spawn()` fait un tirage pondéré.
  - `startNight(n, front)` ; facteur appliqué à `toSpawn`.
  - La remontée existante (« rise ») sert pour les plaques et l'escalier du métro. La plaque saute et glisse.
  - Pads de condamnation via `makeDyn` (clé `seal:<id>`) ; aperçu via `warn()` et `placeEdgeArrows()`.
  - `save.city.sealed`. offline.ts applique le même facteur à l'usure des murs.

### 4.8 Reprendre les rues (3 secteurs)
- **Le joueur.** Les secteurs 🟥 sont pleins de rôdeurs de jour, en meutes, derrière des portes barricadées, et les survivants n'y vont pas.
  - Les secteurs (rôdeurs à abattre ; dehors en même temps ; coureurs ; brutes ; prime du dernier) :
    - **Rue Haute** : 28 ; 16 ; 2 ; 0 ; 500 🪙 et 5 💎 ;
    - **Centre**, l'avenue et la Rue Basse, facultatif : 34 ; 18 ; 5 ; 1 ; 800 🪙 et 8 💎 ;
    - **Échangeur**, l'avenue de l'Est, le dessous du tablier et l'immeuble effondré : 40 ; 20 ; 7 ; 3 ; 1 200 🪙 et 10 💎.
  - Une meute (5 à 8 maisons par secteur) réagit d'un bloc : dès qu'un rôdeur poursuit le joueur, les siens à moins de 11 m s'y mettent. Les renforts arrivent un à un (toutes les 1,2 s) par une maison à plus de 14 m du joueur ; au lever du jour, la rue se remplit d'un coup (maisons à plus de 8 m).
  - Un rôdeur de rue sur quatre lâche un objet de sa rue (Rue Haute : ➰ 🥫 💊 ; Centre : 🥫 💊 🪚 ; Échangeur : 🔩 ➰ ⛽).
  - Pour sécuriser un secteur : abattre ses rôdeurs (« 🧟 0/28 »), puis poser son **checkpoint** (sacs de sable et glissières aux bouts de la rue). Il devient 🟩 **pour toujours** : portes ouvertes, nœuds accessibles aux survivants, largages possibles.
  - Seuls les secteurs rouges voisins d'une zone verte ont des rôdeurs, 40 au plus à la fois.
  - Sauvegardes d'avant (clé `rues-v2` dans `seen`) : un secteur dont les 4 ou 5 anciens rôdeurs sont abattus reste nettoyé ; un secteur en cours garde ses abattus.
  - **Rôdeurs du dehors** : de jour, dès l'objectif 24, le joueur qui travaille hors du Refuge et des rues rouges voit venir une meute (la première après 35 s dehors, puis toutes les 45 à 75 s, une à la fois) : 3 + menace/5 rôdeurs (8 au plus), coureurs dès la menace 12, sortis hors champ à 8,5-9,5 m, des deux côtés dès 4. Une alerte ⚠️ et « 🧟 Des rôdeurs t'ont repéré ! ». Semée (joueur à plus de 30 m, ou rentré au Refuge), elle rentre sous terre.
  - **K.O. en ville** : 2 s, le sac reste plein, la rue garde ses abattus ; « 🪖 Un soldat te relève ! » au Refuge. Hors des murs, de jour, on regagne 6 PV/s (20 au Refuge).
- **Pourquoi c'est satisfaisant.** On reconquiert la ville rue par rue et la carte « verdit ».
- **Code.**
  - Nouveau `src/sectors.ts` : `SECTORS [{ id, rect, walkers, pad, opens }]`, `save.city.sectors`.
  - zombies.ts : état `'idle'`. Pas traînant dans un rayon de 5 m, poursuite à 7 m, retour au-delà de 14 m. Les rôdeurs sortent du pool à l'aube et y retournent au crépuscule. Poursuite : marcheur 1,45 m/s, coureur ×1,9, brute ×0,72 ; un tir les repousse deux fois moins que la horde de la nuit (la brute à peine). Brute : PV ×5, taille 1,7, son coup compte triple.
  - `src/zdraw.ts` : en ville, toute la horde est dessinée par instances (une vingtaine d'appels), l'ombre du tronc vient d'une forme à 270 faces.
  - `updateCombat()` vise aussi de jour un zombie hostile (`horde.dayHostile`).
  - `helperCtx.reachable()` refuse les secteurs rouges. Le checkpoint est un PadDef.

### 4.9 Le poste de contrôle : recrues et familles
- **Le joueur.**
  - Les survivants de la vallée restent garder le camp 1. L'équipe de la ville, ce sont **les réfugiés que tu as fait monter dans l'hélico** pendant la chute : Faucon les redépose un à un près du poste de contrôle, et ils t'aident comme les survivants du camp 1. Ce sont de nouveaux personnages : Aïcha (jardinière), Hugo (démolisseur), Sam (ferrailleur), Léa (pompeuse), Karim (porteur) et Odile (caissière). La personne attend sur une place, avec une bulle « Aïcha — jardinière · 🍲 6 ». On paie en restant dans son cercle.
  - Ceux qu'on n'a pas eu le temps d'évacuer ne sont pas perdus : ils s'en sont sortis à pied et arrivent plus tard, au même endroit.
  - Dès qu'une tente est libre, une **famille** se présente une fois par jour (« Famille · 🍲 3 💧 3 ») et repart au crépuscule sans pénalité.
  - Une famille accueillie ajoute 4 résidents, dont 6 au plus sont visibles. Les résidents versent à l'aube 3 🪙 × (1 + jour/10) chacun et ajoutent 1 % de clients (30 % au plus).
  - **Pas de moral, pas de distribution, aucune pénalité.**
- **Pourquoi c'est satisfaisant.** Le camp se remplit de visages et le revenu passif grandit.
- **Code.**
  - Les PadDefs des recrues sont posés sur `L.checkpoint.spots`, avec un `Human` (LOOKS de stations.ts) et une `.bubble`.
  - Les familles passent par `makeDyn` / `dynLanded` depuis `planDay()`.
  - `objectiveBlock()` gère « Monte une tente ». `save.city.pop`. Les contributions passent par `market.addCash()`.

### 4.10 Reconquérir l'emprise du Refuge
- **Le joueur.** Les ruines de **ton** Refuge, celui qu'on a vu tomber, bouchent les bandes est (40 coups de masse) et ouest (50 coups).
  - Chaque coup donne 🪨 (60 %), ➰ (20 %) ou 🪚 (20 %).
  - La ruine s'affaisse en 4 étapes : façade, pans, tas, dalle propre.
  - Une fois la dalle dégagée, la zone 🏰 du niveau suivant apparaît. Au niveau 5, on retrouve l'emprise d'avant la chute.
- **Pourquoi c'est satisfaisant.** C'est la suite émotionnelle de la bataille, et Hugo vient aider.
- **Code.**
  - `SalvageNode` avec `stages: Object3D[]` et `regen = 0`.
  - `save.city.lots`. `syncDynPads()` n'affiche les niveaux 2 et 3 que si le terrain correspondant est vidé.
  - Ruines gardées hors de bakeStatic, effacées par un `restorer` inversé et de la poussière.

### 4.11 Zombies de la ville et soldats du Refuge
- **Tenues** : chemises de bureau, blouses vert d'hôpital, gilets fluo, treillis.
- **Coureur**, dès la nuit 3 (12 %, 22 % à la nuit 6, 30 % à la nuit 9) : sweat à capuche, vitesse 2,6 à 3, PV ×0,6, fonce sur le joueur à 10 m.
- **Nuits plus dures que dans la vallée** : un quart de zombies en plus (avant les bouches condamnées), sorties 15 % plus serrées, brutes une nuit sur deux (⌈n/5⌉).
- **Soldat mort**, dès la nuit 9, une nuit sur trois en alternance avec les brutes, ⌈n/8⌉ par nuit : variante de la brute avec casque et gilet fusionnés. PV ×4, vitesse 1,1, dégâts des miradors ÷2. Il lâche 1 💊 et des pièces.
- **Menace** : +3 en ville, puisqu'on arrive avec les armes du profil.
- **Soldats** (ils remplacent les chasseurs de prime) : la sergente Inès, le caporal Marco et le soldat Théo, blessés pendant la chute. On les soigne au poste de commandement (3 000 / 6 500 / 10 000 🪙, plus 4 / 6 / 8 💊). Ensuite, ils défendent le Refuge ou l'hôpital.
- **Code.**
  - `Zombie.kind : 'walker' | 'runner' | 'brute' | 'armored'` ; `SHIRTS` par carte ; `shoot()` réduit les dégâts des tours sur un blindé.
  - `HUNTERS` par carte ; `HUNTER_COST` reçoit 💊.
  - humans.ts : `hatStyle 3`, un casque (dôme et petit rebord).

### 4.12 Hélistation et largages de Faucon
- **Le joueur.** Une fois l'hélistation remise en service, l'hélico « Faucon » passe chaque matin et pose une caisse sur la dalle : 2 💊, 3 🥫, 4 ⛽, 6 ⛓️, des pièces et 1 💎. Le coffre de 4 h arrive aussi en hélico, comme simple habillage. Les largages au hasard ne tombent que dans les zones vertes.
- **Pourquoi c'est satisfaisant.** L'hélico qui est parti sans toi pendant la bataille revient te ravitailler : la boucle se referme.
- **Code.**
  - `Airdrop` existant.
  - Nouveau `Chopper` (fx) : capsule, poutre de queue, patins, rotor flou et 2 pales ; environ 700 triangles, 3 appels de dessin. Il suit une courbe du nord-est vers le sud-ouest.
  - `planDay()` programme le passage.

### 4.13 La coupe (lisibilité)
- **Le joueur.** Quand un îlot de plus de 4 m ou le tablier se trouve entre la caméra et le joueur, ses étages se rétractent en 0,2 s. Il ne reste que le rez-de-chaussée (3,5 m au plus).
- **Code.**
  - Nouveau `src/cutaway.ts` : `occluders { x0, x1, zN, H, floors }`.
  - Un étage se cache quand x est dans [x0 − 1, x1 + 1] et que `0 < zN − player.z < (H − 1)/1,28 + 0,5`, ou quand le joueur est dans son emprise.
  - Effet : réduction en y, puis `visible = false`. **Pas de transparence**, donc pas de changement de programme ni de tri.
  - Les étages sont exclus de bakeStatic et fusionnés par îlot : environ 6 appels de dessin. Environ 15 tests par image.

### 4.14 Fin du chapitre 1 : l'appel du Refuge, le garage et le pick-up blindé
- **Le bus ne change pas.** Ses 3 chantiers et ses convois de provisions restent comme aujourd'hui. Seul le texte de sa victoire change : le bus ne part plus pour la ville, il part chercher des provisions.
- **L'appel d'urgence.** Une fois le bus prêt, et si l'antenne est réparée, la radio capte le Refuge : « Ici le Refuge, camp militaire de la ville. Ils sont des milliers. Toute aide est bienvenue. » Une deuxième voix, plus tard : « La route est bouchée. Il vous faudra un véhicule blindé. »
- **Le garage.** La maison effondrée de la ferme (−42, 8.5) se restaure comme les autres ruines et devient un garage : porte basculante, établi, pneus, bidons, lampe baladeuse. À l'intérieur, l'épave d'un pick-up.
- **Le pick-up, 4 chantiers visibles sur le modèle :**
  1. Moteur : capot refermé, fumée au démarrage.
  2. Roues et carrosserie : 4 roues neuves, portières remontées.
  3. **Blindage au métal ⚙️** : grilles soudées sur le pare-brise et les vitres, plaques d'acier sur les portières, pare-buffle, bélier à l'avant, barbelé sur la ridelle.
  4. Plein et provisions.
- **Le départ.** Le pick-up sort du garage, traverse la ferme et part par la route de l'ouest. Écran « Chapitre 1 terminé », puis `travelTo('ville')` et la bataille.
- **Ensuite** : la vallée continue (sa sauvegarde est à part). Le garage reste vide tant que le pick-up est en ville.
- **Retour, plus tard.** En ville, ton pick-up est démoli pendant la bataille. On le répare en 3 chantiers (acte 6) pour pouvoir aller et venir entre les deux cartes. Il fait alors la navette : le garage de la vallée et la voie express de la ville.
- **Code.**
  - Modèle `Pickup` sur le modèle de `Bus` : étapes, roues, conduite, blindage par étapes ; kaki délavé, sans logo.
  - Vallée : ruine `garage` sur `L.farmhouse`, pads `truck1..4`, après l'objectif du bus. `playRadio` gagne les deux messages du Refuge.
  - Ville : pads `pickup1..3` sur `L.bus` et `L.busPad`. Le pick-up s'affiche démoli (pneus crevés, vitres arrachées, plaques tordues) jusqu'à sa réparation.
  - `profile.chapters` retient la fin du chapitre 1. Au garage de la vallée, le pick-up propose « 🌆 Partir pour la ville » ; en ville, il propose « Retour à la vallée ». `travelTo()` est inchangé.

### Écarté volontairement
- Moral et distribution du matin.
- Panneau du courant à 7 branchements.
- 🩹, 🔌 et l'eau trouble 🪣.
- Recettes à deux ingrédients hors de la cantine.
- État orange des secteurs et brute gardienne de jour.
- Monteur automatique et 3 nouveaux métiers.
- Commerce de cargaison à +50 %.
- Crash de l'hélico.
- Foule qu'on peut abattre.
- Grillage modélisé en géométrie.
- Coupe par transparence.
- Intérieur du camp en miroir.
- Économie bois / blé / pain / poisson en ville.

---

## 5) Nouveaux matériaux

La ville utilise 14 types d'objets, dont 5 nouveaux. Les noms et modèles de pierre, brique, métal et soupe changent en ville. Le comptoir vend 10 produits (11 bacs au plus).

| id | Nom en ville | Icône | Source | Usages | Vente |
|---|---|---|---|---|---|
| `wire` (nouveau) | Fil de fer | ➰ | 6 poteaux tombés (pince), ruines démolies, quincaillerie, Sam | réparer la clôture 1, atelier de grillage, établi, camion-radio, groupe | non |
| `mesh` (nouveau) | Grillage | ⛓️ | atelier de grillage (2 ➰ → 1, 1,8 s), largages | clôture 2 (pose et réparation), clôture 4, miradors, checkpoints, camp niv. 2, condamnations, pick-up | non |
| `cans` (nouveau) | Conserves | 🥫 | rayons du supermarché, fouilles, tente du tutoriel, largages | vivre de la cantine, vente (premier revenu du chapitre) | 6 |
| `water` (nouveau) | Eau potable | 💧 | station de pompage du canal (immobile), Léa | 2e ingrédient de la cantine, familles, pick-up | 6 |
| `meds` (nouveau) | Médicaments | 💊 | pharmacies (fouille), largages, soldats morts | soigner les soldats, recrues (Sam, Léa), tente de quarantaine, niveaux 9-10, pick-up | non |
| `soup` | Ration chaude | 🍲 | cantine (1 vivre + 1 💧, 2,4 s) | recrues, familles, camp niv. 3, pick-up | 16 |
| `scrap` | Ferraille | 🔩 | épaves de la voie express, bouchons, quincaillerie, Sam | fonderie, chantiers, miradors, condamnation des égouts, pick-up | 5 |
| `fuel` | Carburant | ⛽ | réservoirs (siphon), pompes de la station, largages | groupe électrogène, hélistation, pick-up | 10 |
| `plank` | Planches | 🪚 | piles de palettes (marteau), fouilles, Hugo | chantiers, bâtiments niv. 2 à 4, tentes, checkpoints | 7 |
| `stone` | Gravats | 🪨 | tas de l'immeuble effondré (masse), ruines démolies, Hugo | clôture 3 et 4, centrale à béton, niveaux 5 à 8, base avancée | 3 |
| `brick` | Parpaings | 🧱 | centrale à béton (1 🪨 → 1, 2,6 s) | clôture 5, métro, hélistation, zone verte, pick-up | non |
| `metal` | Acier | ⚙️ | fonderie du centre auto (2 🔩 → 1, 3,2 s) | clôture 6, niveaux 9-10, armes, base avancée, pick-up | 18 |
| `carrot` / `tomato` | Carottes, tomates | 🥕 🍅 | bacs du parking, serres de l'hôpital, Aïcha | vivres de la cantine, vente | 2 / 4 |
| — | Courant (jauge, pas un objet) | ⚡ | groupe électrogène | projecteurs, électrification, motopompe | — |

Les types de la vallée `log`, `wheat`, `bread` et `fish` n'existent pas en ville. Les émojis du jeu (🪵 🪨 🪚) sont déjà en Unicode 13. ➰ et ⛓️ sont plus anciens. Un test de rendu au démarrage prévoit un repli (voir les risques).

---

## 6) Progression du chapitre 2

**État de départ** (après la bataille ; directement tant que la bataille n'est pas livrée) :
- Refuge niveau 1, grillage de chantier troué (sections à PV bas), un bac intact.
- 0 pièce. Gemmes, tenues et armes du profil gardées.
- Radio muette.
- `CYCLE_FROM = 7` : les nuits commencent après la réparation de l'établi.

Il y a 53 objectifs ; l'index sert de `after` aux PADS. Les crochets donnent le coût du chantier.

**ACTE 1 — Les cendres du Refuge**
- 0 🥫 Fouille les décombres de la tente de ravitaillement (reste dans le cercle).
- 1 🧺 Pose les conserves sur le comptoir du troc.
- 2 💰 Ramasse l'argent des ventes.
- 3 🥕 Remets un bac potager en état [25 🪙].
- 4 🚚 Démonte le camion couché devant la porte nord (premier bouchon).
- 5 ➰ Arrache du fil de fer à un poteau tombé.
- 6 ➰ Rafistole un trou du grillage.
- 7 🔧 Répare l'établi [80 🪙, 8 ➰]. Les nuits commencent.
- 8 🪚 Démonte une pile de palettes.
- 9 ⛓️ Remets l'atelier de grillage en marche [180 🪙, 12 ➰].
- 10 ⛓️ Tresse du grillage.
- 11 🗼 Relève le mirador du poste de contrôle [400 🪙, 10 🪚, 6 ⛓️].
- 12 🍅 Remets un bac à tomates en état [300 🪙, 6 🪚].
- 13 🔩 Démonte une épave sur la voie express.

**ACTE 2 — L'eau et la cantine**
- 14 💧 Répare la station de pompage du canal [550 🪙, 12 🪚, 4 ⛓️].
- 15 💧 Pompe de l'eau au bout du quai.
- 16 🍲 Rouvre la cantine [700 🪙, 12 🪚, 8 🔩].
- 17 🍲 Prépare des rations (vivres et eau).
- 18 ⛺ Retends le dortoir [900 🪙, 18 🪚, 6 ⛓️]. Le poste de contrôle accueille.
- 19 👩‍🌾 Accueille Aïcha au poste de contrôle [800 🪙, 6 🍲].
- 20 📦 Récupère sa récolte au dépôt. Facultatif : Odile [1 500 🪙, 10 🍲].
- 21 🧱 Accueille Hugo, le démolisseur (palettes, puis gravats) [1 100 🪙, 8 🍲]. Facultatif dès 22 : Karim [2 400 🪙, 12 🍲].

**ACTE 3 — La Rue Haute et le courant**
- 22 🧟 Nettoie la Rue Haute (🧟 0/28).
- 23 🚧 Pose le checkpoint de la Rue Haute [1 600 🪙, 12 ⛓️, 10 🪚].
- 24 🏢 Fouille un étage de la pharmacie de la Rue Haute.
- 25 📡 Répare le camion-radio [1 200 🪙, 15 ➰, 10 🔩]. Les messages radio commencent.
- 26 ⛓️ Passe au grillage barbelé à l'établi [900 🪙, 40 ⛓️].
- 27 🕳️ Leste les plaques d'égout [2 400 🪙, 20 🔩, 10 ⛓️]. Première bouche condamnée.
- 28 ⚡ Démarre le groupe électrogène [2 400 🪙, 20 🔩, 20 ➰].
- 29 ⛽ Siphonne un réservoir et fais le plein du groupe.
- 30 🏚️ Démolis les ruines de l'est du Refuge.
- 31 🏰 Agrandis le Refuge vers l'est (niv. 2) [5 000 🪙, 30 🪚, 30 ⛓️].
- 32 🧑‍🔧 Accueille Sam, le ferrailleur, s'il y a une tente libre [3 000 🪙, 10 🍲, 2 💊]. Les familles commencent à arriver.

**ACTE 4 — L'hôpital**
- 33 🚑 Dégage les ambulances de l'entrée des urgences (3 épaves). La bouche des urgences s'ouvre.
- 34 🍅 Remets une serre en état [2 000 🪙, 10 🪚, 6 ⛓️].
- 35 🪖 Soigne la sergente Inès au poste de commandement [3 000 🪙, 4 💊]. Marco et Théo sont facultatifs ensuite.
- 36 🍅 Remets une deuxième serre en état [2 800 🪙, 14 🪚].
- 37 🏚️ Démolis les ruines de l'ouest.
- 38 🏰 Agrandis vers l'ouest (niv. 3) [9 000 🪙, 50 🪚, 30 🔩, 20 🍲].
- 39 🧑‍🦰 Accueille Léa, la pompeuse [5 000 🪙, 10 🍲, 4 💊].

**ACTE 5 — Sous l'échangeur**
- 40 🧟 Reprends l'échangeur : rôdeurs 0/40, puis checkpoint [4 000 🪙, 20 ⛓️, 20 🪚].
- 41 🚗 Dégage le carambolage du supermarché (4 épaves). La station, les rayons et les clients de l'est s'ouvrent.
- 42 ⛏️ Ouvre le chantier de démolition [11 000 🪙, 30 🪚, 10 ⛓️].
- 43 🪨 Casse des gravats à la masse.
- 44 🪨 Monte la clôture en sacs de gravats à l'établi [4 500 🪙, 150 🪨].
- 45 🧱 Bâtis la centrale à béton [6 000 🪙, 60 🪨, 30 🪚].
- 46 🔥 Restaure la fonderie du centre auto [8 500 🪙, 60 🪨, 30 🔩].
- 47 ⚙️ Fonds de l'acier.
- 48 🚁 Remets l'hélistation en service [9 000 🪙, 30 🧱, 10 ⛽, 6 ⚙️]. Premier largage tout de suite.
- 49 🏰 Fais du Refuge une base avancée (niv. 4) [10 000 🪙, 80 🪨, 25 ⚙️].

**ACTE 6 — Ton pick-up**
- 50 🔧 Pick-up : moteur [13 500 🪙, 40 🔩, 10 ⚙️].
- 51 🛞 Pick-up : roues et blindage refait [18 000 🪙, 30 ⛓️, 20 ⚙️, 20 🧱].
- 52 ⛽ Pick-up : plein et provisions [20 000 🪙, 20 ⛽, 20 🍲, 20 💧, 10 💊]. Cinématique : le pick-up part par l'ouest au lever du jour, filmé de trois quarts en hauteur. Écran « Chapitre 2 terminé », puis `travelTo('vallee')`.

**Facultatifs en route**
- Condamner les urgences (après 33), le quai (après 14) et le métro (après 45).
- Secteur du Centre (après 23).
- Tentes 3 à 6, hangar.
- Enceinte de l'hôpital, niveaux 1 et 2.
- Clôture aux paliers 4 à 6.
- Marco et Théo.

**Après le chapitre** : Zone verte (niveau 5), allers-retours libres, menace qui monte toujours (+1 toutes les 3 nuits). Idées pour la suite : boîte aux lettres entre camps, fouilleuse, carte de la ville.

**Radio** (textes originaux, à partir de l'objectif 25)

| Objectif | Voix | Message |
|---|---|---|
| 25 | Le lieutenant | « On a perdu le Refuge, pas la ville. Tenez le parking, on reste à l'écoute. » |
| 27 | Le lieutenant | « Les plaques d'égout : c'est par là qu'ils sont entrés la première nuit. » |
| 29 | Radio Bastion | « Ici la vallée ! Le camp tient. Revenez quand vous aurez un moteur. » |
| 33 | Le lieutenant | « La pharmacie de l'hôpital n'a pas été vidée. Et la cour a une hélistation. » |
| 40 | Une voix inconnue | « Sous l'échangeur, la tour s'est couchée. Ses gravats feront vos murs. » |
| 48 | Faucon | « Faucon pour le Refuge : dalle en vue. On vous largue ce qu'on peut chaque matin. » |
| 50 | Radio Bastion | « Ton pick-up a encore son châssis. Répare-le : la route de l'ouest est libre. » |

**Quêtes du jour** : fouille n étages · prépare n rations · pompe n litres · tresse n grillages · siphonne n bidons · abats n rôdeurs de jour.

**Établi en ville** : sac militaire · rangers · masse (à la place de la hache) · fusil · trousse de secours · Barbelés · Électrification.

---

## 7) La bataille d'arrivée : « La Chute du Refuge » (environ 3 min 30, perdue d'avance)

**Déclenchement**
- Première entrée en ville (`save.city.intro` vide), depuis le départ du pick-up de la vallée ou depuis le mode test.

**Déroulé** (minuté, indépendant des images par seconde)
1. **P0 Arrivée (0 à 15 s, cinématique).**
   - Crépuscule, `camOverride` en plan haut de trois quarts : jamais dans l'axe des voies.
   - Ton pick-up blindé arrive par l'ouest dans le couloir déblayé, entre deux bouchons. Les premiers zombies rebondissent sur le pare-buffle et griffent les grilles des vitres.
   - Les tours et 5 panaches de fumée au nord ; Faucon tourne au-dessus.
   - Carton « Chapitre 2 — La Ville ». Radio : « Véhicule en approche, on vous ouvre ! Entrée par le poste de contrôle, vite ! »
   - Le pick-up s'arrête sur la voie express devant le poste de contrôle ; c'est là qu'il sera démoli.
2. **P1 Accueil (15 à 40 s, jouable).**
   - Le Refuge est intact, sur l'emprise du niveau 5 avec l'hôpital : tentes, PC, groupe, hélico sur sa dalle, soldats, réfugiés en file.
   - « Prends un fusil au poste de commandement ». L'arme est prêtée et non sauvegardée : dégâts ×2, cadence ×2, portée 13 m.
   - Puis « Monte au poste nord ».
3. **P2 Alerte (40 à 50 s).**
   - Sirène, la nuit tombe en 6 s, tous les projecteurs s'allument.
   - Bandeau « Ils arrivent par l'échangeur ! ».
4. **P3 Vague 1 (50 à 100 s).**
   - La horde descend la rampe et sort du métro ; surprise, des plaques d'égout sautent devant le mur sud.
   - Les soldats et les miradors tirent. Vague facile, compteur d'abattus.
5. **P4 La marée (100 à 140 s).**
   - Une foule instanciée déferle sur la voie express et la Rue Haute. 3 brutes et 2 soldats morts.
   - La clôture prend ×2,5 de dégâts.
   - À 110 s : « Le groupe électrogène est touché ! » Les projecteurs meurent, il reste les braseros et les gyrophares.
   - Brèches scriptées : tronçons nord à 0 PV à 115 s, porte est à 125 s.
   - À 135 s, le mirador nord-est bascule : poussière, secousse, ralenti ×0,4 pendant 1 s.
6. **P5 Évacuation (140 à 195 s, jouable).**
   - « Repli ! Tous à l'hélistation ! » 6 réfugiés marqués (Aïcha, Hugo, Sam, Léa, Karim, Odile) : rester 1 s près de l'un d'eux le fait courir vers la dalle. Ce sont ta future équipe de la ville.
   - Pendant ce temps, la horde écrase ton pick-up sur la voie express.
   - Les soldats se replient en marchant ; aucune mort n'est montrée.
   - Vers 185 s, Faucon décolle avec les réfugiés sauvés et les soldats : « Plus de place ! Cachez-vous, on reviendra ! ».
   - La caméra suit l'hélico vers les tours en feu : c'est le seul vrai plan de la ligne d'horizon.
7. **P6 Cachette (195 à 210 s).**
   - « Cours au pavillon des urgences ! » Atteindre la porte (−42, 8.5) lance le fondu au noir : « La nuit tombe sur le Refuge… ».
8. **P7 Le lendemain.**
   - Plan du matin sur les ruines, radio grésillante.
   - Bilan :
     - 1 💎 pour 8 abattus (30 au plus) ;
     - tenue **« Treillis du Refuge »** (veste kaki 0x5b6b3e, casquette sable) dans le profil ;
     - `save.rescued += n` (bonus de vente existant). Chaque réfugié évacué revient plus tôt au poste de contrôle (voir 4.9) ; les autres arrivent plus tard, à pied.
   - Les abattus comptent dans `stats.kills`. L'objectif 0 apparaît.

**Équité**
- La vie ne descend pas sous 1 : un K.O. dure 2 s, puis « Un soldat te relève ! ».
- Le sac est vide, rien ne se perd.
- Les zombies ont des PV réduits (la moitié d'une nuit 1), et non 1 PV.

**Mise en scène technique**
- **Prologue additif.** Son état final est l'état de départ normal. Les APK d'avant la bataille démarrent directement dans les ruines, et la bataille ne peut jamais casser la progression.
- **`src/battle.ts`.** Machine à états P0 à P7 avec un `BattleCtx` sur le modèle de HelperCtx : scène, joueur, horde, palissade, bâtiments, ruines, particules, HUD `.objective` avec compte à rebours, son, `camOverride`, `nightOverride`.
- **Le Refuge intact**, dans un groupe à part qui est jeté à la fin :
  - la vraie `Palisade` au palier 4 (gabions) sur l'emprise CAMP ±19 avec `joinFarm`, le sud au palier 2 ;
  - 4 miradors à l'aspect 5 ;
  - tentes instanciées ×30 (2 appels) ;
  - 2 camions et un 4×4, nids de sacs ;
  - 6 soldats (`Hunter` avec casque), 10 réfugiés (`Human`).
  - Les ruines sont préparées dès le chargement.
- **Horde réutilisée.** `startNight` en configuration bataille : environ 150 zombies sur 100 s, **36 vivants au plus** (28 si `adaptResolution` a déjà baissé), 4 brutes, 2 soldats morts. Ils sortent par les bouches.
- **`src/crowd.ts`.**
  - 1 `InstancedMesh` de **240 silhouettes** (200 sur un appareil faible), environ 200 triangles chacune, 2 teintes par `instanceColor`.
  - 1 appel de dessin, sans ombre.
  - Matrices calculées sur le processeur : dandinement et marche sur des polylignes (voie express, avenue, Rue Haute). Elles butent sur la clôture, puis s'engouffrent après la brèche.
  - Une silhouette à moins de 12 m devient un vrai zombie du pool s'il reste une place ; sinon elle s'efface derrière un mur. Les silhouettes ne se tirent pas.
- **Lumières.** Aucune lumière n'est créée en cours de bataille. L'incendie (PointLight) et le projecteur de l'hélico sont créés au démarrage à intensité 0, et `precompile()` est étendu à la foule, aux façades et aux matériaux de la coupe.
- **Sûreté.**
  - `persist()` est coupé pendant la bataille.
  - Un `try/catch` dans `updateBattle` saute directement à P7.
  - Si l'appli est tuée, la bataille reprend à P0.
  - Le bouton « Passer ⏭ » apparaît après un premier essai ; en mode test, « 🧪 Rejouer la chute ».
  - La fin écrit `save.city.intro = 'done'` et `battleKills`.
- **Son.** Sirène et rotor synthétisés dans audio.ts.

---

## 8) Budget perf

**Cibles**
- Jeu normal : 330 000 triangles par image au plus (passe d'ombre comprise) et 300 appels de dessin au plus.
- Pic de la bataille : 350 000 triangles et 320 appels au plus.

| Poste | Technique | Estimation |
|---|---|---|
| Sol, rues, marquages | couleurs de sommets, un maillage de sol, bakeStatic par tuile de 16 m | 2 à 4 appels |
| Voitures | 50 à 60 voitures, 3 ou 4 silhouettes en `InstancedMesh` par tuile de 24 m, `instanceColor`, environ 300 triangles ; les épaves exploitables ont une géométrie partagée par teinte | environ 16k triangles, environ 12 appels |
| Tours de l'horizon | 20 à 24 boîtes à bandes de fenêtres en couleurs de sommets, sans ombre portée, fusionnées ; fenêtres allumées en quads émissifs (1 appel) ; ombres peintes au sol (1 appel) | environ 2k triangles, 3 ou 4 appels |
| Îlots du Centre | rez-de-chaussée fusionnés ; étages fusionnés par îlot, hors bake, pour la coupe | moins de 800 triangles par bâtiment, environ 6 appels |
| Échangeur | tablier, parapets, piles ; matériau à part pour la coupe | environ 3k triangles, 1 ou 2 appels |
| Clôture | panneau de grillage = 2 triangles en alphaTest 0,5, fils épais, mipmaps, `customDepthMaterial` partagé ; barbelé en tube à 3 côtés sans ombre ; gabions et murs en T en rbox de moins de 200 triangles ; panneau opaque à 35 % si `lookActive` est faux | moins cher que la palissade |
| Zombies | pool de 60 inchangé, dessiné par instances (`src/zdraw.ts`) ; rôdeurs de jour pris dans le pool, 40 au plus ; ombre du tronc simplifiée | environ 1 700 triangles par zombie à l'écran, une vingtaine d'appels pour toute la horde |
| Bataille | 36 zombies au plus, foule de 240 en 1 appel, tentes instanciées, Refuge intact fusionné puis jeté | environ 340k triangles, environ 310 appels |
| Lumières | aucune création en cours de partie ; SpotLights des miradors existantes, le reste en émissif, halos et flaques additives | 0 recompilation |
| Processeur | graphe des coins précalculé et cache de route de 0,3 s ; coupe et secteurs en environ 20 tests de boîte par image ; courant = une minuterie | négligeable |

**Mesure.** Un compteur `renderer.info` (appels de dessin et triangles, moyenne sur 2 s) s'affiche en mode test. C'est le critère d'acceptation de chaque APK, mesuré à trois moments :
- la Rue Haute de nuit avec la horde maximale ;
- le camp au niveau 5 de nuit ;
- le pic de la bataille.

---

## 9) Plan de livraisons (6 APK, chacun jouable ou testable)

Pour chaque APK :
- `versionName` +0.1 et `versionCode` +1 dans `android/app/build.gradle` ;
- `npx tsc --noEmit`, puis `npm run apk` ;
- l'APK `dernier-bastion-<version>-fast.apk` est commité ;
- les tests de jeu sont faits par le propriétaire.

**APK 1 — 0.22.0 (39) « La vraie carte de la ville »** *(mode test)*
- Contenu :
  - `cityPlan()` explicite, sans miroir, avec toutes les coordonnées de la partie 2 ;
  - tables de contenu par carte extraites (`src/content/valley.ts` et `city.ts` : OBJECTIVES, PADS, CAMP_LEVELS, RADIO, CREW, HUNTERS, UPGRADES, BIN_TYPES, QUEST_FROM, CYCLE_FROM), la vallée gardant ses nombres à l'identique ;
  - `tools/plan-snapshot.mjs` et `tools/valley-plan.json` ;
  - `route(…, blocks)` avec graphe précalculé et cache ;
  - apparitions par zones ;
  - correctif de `strip()` (uv) ;
  - décor de la ville : voie express et bouchon instancié, Centre, échangeur, hôpital, supermarché, immeuble effondré, canal, horizon, fumées, ombres peintes ;
  - coupe ;
  - compteur de perf ;
  - clé `ville.v2`.
- Critères :
  - instantané de la vallée identique ;
  - on peut aller partout ;
  - les survivants rejoignent chaque zone ;
  - budget tenu.
- Fichiers : `src/layout.ts`, `src/nav.ts`, `src/zombies.ts`, `src/world.ts`, `src/bake.ts`, `src/stations.ts`, `src/events.ts`, `src/progress.ts`, `src/main.ts`, `src/cutaway.ts` (nouveau), `src/city/{ground,expressway,jam,centre,overpass,hospital,market,canal,skyline}.ts` (nouveaux), `src/content/{valley,city}.ts` (nouveaux), `tools/plan-snapshot.mjs` (nouveau), `android/app/build.gradle`.

**APK 2 — 0.23.0 (40) « Le Refuge : grillages, sacs et miradors »** *(mode test, le camp démarre en ruines)*
- Contenu :
  - `walls.ts` et `CITY_WALLS` ;
  - 6 paliers × 4 états, et les portes avec leur barrière levante ;
  - `chainLinkTexture` ;
  - accessoires militaires ;
  - towerSkin ville ;
  - casque des humains ;
  - sol du parking ;
  - ruines du Refuge en 3 groupes ;
  - tenues des zombies de la ville.
- Critères :
  - chaque palier se pose, se casse et se répare ;
  - on voit l'intérieur du camp depuis le sud ;
  - budget tenu avec le camp au niveau 5.
- Fichiers : `src/walls.ts` (nouveau), `src/palisade.ts`, `src/city/fence.ts` (nouveau), `src/textures.ts`, `src/props.ts`, `src/buildings.ts`, `src/humans.ts`, `src/ruins.ts`, `src/zombies.ts`, `src/main.ts`, `android/app/build.gradle`.

**APK 3 — 0.24.0 (41) « Récupérer la ville »** *(première ville jouable, objectifs 0 à 21)*
- Contenu :
  - items `wire`, `mesh`, `cans`, `water`, `meds` et les noms ville ;
  - nœuds de récupération et `JamWreck` ;
  - `LootSite` et `horde.ambush()` ;
  - Converter à deuxième pile (cantine) ;
  - atelier de grillage, station de pompage ;
  - aspects ville des bâtiments (`src/city/buildings.ts`) et `blevels` par carte ;
  - `porterDrop` ville, rôles et tenues des survivants ;
  - hors ligne, quêtes, statistiques.
- Fichiers : `src/items.ts`, `src/city/salvage.ts` (nouveau), `src/events.ts`, `src/stations.ts`, `src/city/buildings.ts` (nouveau), `src/blevels.ts`, `src/helpers.ts`, `src/meta.ts`, `src/offline.ts`, `src/player.ts`, `src/content/city.ts`, `src/main.ts`, `android/app/build.gradle`.

**APK 4 — 0.25.0 (42) « Reprendre les rues »** *(objectifs 22 à 39)*
- Contenu :
  - secteurs et rôdeurs de jour ;
  - bouches, fronts et condamnations ;
  - groupe électrogène, flaques de lumière, électrification ;
  - poste de contrôle (recrues, familles, résidents) ;
  - soldats et `hatStyle` casque ;
  - hôpital (serres, ambulances) ;
  - démolition des ruines et niveaux 2 et 3 ;
  - coureurs et soldats morts, menace +3.
- Fichiers : `src/sectors.ts`, `src/power.ts`, `src/refugees.ts` (nouveaux), `src/zombies.ts`, `src/hunters.ts`, `src/helpers.ts`, `src/palisade.ts`, `src/resources.ts`, `src/blevels.ts`, `src/offline.ts`, `src/content/city.ts`, `src/main.ts`, `android/app/build.gradle`.

**APK 5 — 0.26.0 (43) « L'échangeur, l'hélico et la route de la vallée »** *(objectifs 40 à 52, chapitre complet hors bataille)*
- Contenu :
  - secteur de l'échangeur et carambolage ;
  - chantier, centrale à béton, fonderie ;
  - `Chopper` et largages sur l'hélistation ;
  - niveau 4 ;
  - réparation de ton pick-up en ville et victoire ;
  - `profile.chapters` et « Retour à la vallée ».
- Fichiers : `src/events.ts`, `src/buildings.ts` (Pickup), `src/level.ts`, `src/progress.ts`, `src/meta.ts`, `src/content/{city,valley}.ts`, `src/main.ts`, `android/app/build.gradle`.

**APK 6 — 0.27.0 (44) « L'appel du Refuge et la Chute »**
- Contenu :
  - vallée : texte de victoire du bus (les convois de provisions restent), deux messages radio du Refuge ;
  - vallée : la maison effondrée de la ferme devient un garage ; le pick-up en 4 chantiers, dont le blindage au métal ; « 🌆 Partir pour la ville » ;
  - arrivée en pick-up blindé et bataille jouable ;
  - évacuation des 6 futurs membres de l'équipe à l'hélico ;
  - foule instanciée ;
  - `camOverride` et `nightOverride` ;
  - récompenses et tenue ;
  - lumières pré-créées et `precompile()` étendu ;
  - sirène et rotor ;
  - test des émojis ;
  - équilibrage sur `save.objT` ;
  - relecture d'originalité de tous les textes et modèles.
- Plan de repli si le calendrier se resserre : le courant et l'hélistation deviennent facultatifs.
- Fichiers : `src/battle.ts`, `src/crowd.ts` (nouveaux), `src/main.ts`, `src/zombies.ts`, `src/hunters.ts`, `src/humans.ts`, `src/audio.ts`, `src/meta.ts`, `src/progress.ts`, `android/app/build.gradle`.

---

## 10) Risques et garde-fous

| Risque | Garde-fou |
|---|---|
| Régressions dans la vallée (plan, paliers, apparitions, contenus par carte) | Les classes de la vallée restent intactes ; la ville passe par des modules à elle (`src/city`, `walls.ts`, `power.ts`, `sectors.ts`, `refugees.ts`, `battle.ts`) ; `plan-snapshot` compare à chaque APK ; mêmes index d'objectifs, migrations de progress.ts intactes. |
| main.ts dépasse 5 300 lignes | Tables `src/content/*` et systèmes dans leurs propres fichiers avec une interface de contexte ; main.ts ne reçoit que l'aiguillage et des points d'accroche. |
| Joueur masqué par les immeubles ou le tablier | Règle R1 au placement, `assert` dans `buildCity`, coupe par réduction en y, clôture sud basse. |
| Survivants et zombies coincés contre les îlots | `L.blocks` dans `route()` dès l'APK 1, rues de 4 m de large au moins, `reachable()` exclut les secteurs rouges. |
| Coût de la navigation (Dijkstra à chaque pas pour 60 zombies) | Graphe des coins précalculé et cache par agent de 0,3 s. |
| Recompilation des shaders en pleine partie | Aucune lumière créée en cours de partie, `precompile()` étendu, aucun basculement en transparent. |
| Appels de dessin pendant la bataille | 36 zombies au plus, foule en 1 appel sans ombre, 200 silhouettes sur appareil faible. |
| Grillage en alphaTest : crénelage et moiré | Fils épais, mipmaps, faible contraste, `customDepthMaterial` partagé, panneau opaque de repli. |
| Trop d'objets et d'icônes | 14 types en ville ; ➰ ⛓️ 💊 🧱 invendables (10 bacs au comptoir) ; réserve affichée par familles ; test des émojis au démarrage avec repli (➰ → 🔗). |
| Micro-gestion (courant, résidents) | Tout est automatique, aucun panneau, aucune pénalité ; le porteur fait le plein. |
| Rôdeurs de jour frustrants | 3 secteurs, sécurisés une fois pour toutes, seulement à côté du vert ; un K.O. ne coûte rien (2 s, sac gardé, abattus gardés) ; les meutes du dehors se sèment en courant. |
| Rythme des nuits (égouts à 6 m du mur sud, rampe lointaine) | Poids et délai de sortie réglables par bouche, fronts progressifs selon les nuits, réglage en mode test. |
| Nuits trop faciles (électrification, soldats, armes du profil) | Menace +3, soldats morts (dégâts des tours ÷2), réglage avec `save.objT`. |
| Bataille vécue comme injuste ou cassée | On ne peut pas mourir, elle est courte, elle rapporte des gemmes et une tenue ; « Passer » ; `persist()` coupé et `try/catch` ; prologue additif. |
| Sauvegardes de test 0.21 incompatibles | Clé `ville.v2` ; profil partagé intact. |
| Fusion du niveau 5 | L'hôpital reste à l'ouest, aligné sur le camp ; assertion sur le plan. |
| Ampleur (14 mécaniques, 53 objectifs) | 6 APK jouables seuls ; la ville démarre « au matin » tant que la bataille n'est pas livrée ; le courant et l'hélistation peuvent devenir facultatifs. |
| Originalité et propriété intellectuelle | Ni nom ni lieu réel, aucune marque, aucun logo, aucun texte de tiers. Enseignes et panneaux vierges. Croix médicale verte, aucun insigne ni drapeau. Ambulances et véhicules sans livrée. Tours génériques. Pas de char ni de cavalier dans une avenue, pas de bâtiment de centre de recherche, pas de scène de toit emblématique. Pas de composition d'affiche connue : les deux sens sont bouchés et l'arrivée se fait en convoi, jamais en véhicule solitaire sur une voie vide. Personnages et répliques inventés. Aucune image externe : tout est procédural. |
