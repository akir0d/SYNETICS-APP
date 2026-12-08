# Contrat d'implementation : les garages et les allers-retours en pick-up

Reference : `design/chapitre-2-ville.md` §4.14, plus la demande du proprietaire : « Il faut faire le
garage a la vallée + un garage dans la ville pour qu'une fois le pick up réparé on puisse faire des
allers retours quand on le souhaite ». La bataille d'arrivee (§7) est hors sujet.

Deux paquets, **dans cet ordre** : P1 VALLEE (garage, chantiers du pick-up, radio, depart), puis
P2 VILLE+VOYAGE (garage de la ville, pick-up deplace, retour, etat partage, fenetres dans les deux
sens). P2 commence quand P1 est commite : il reutilise le pick-up a trace (`drivePath`), le volet de
toit (`GarageLid`), le module `src/trip.ts` et la zone de voyage generique que P1 cree. P1 ecrit ces
pieces de facon generique (API fixee au §1) ; P2 les complete sans les redefinir.

Regles communes : ne pas monter de version, ne pas construire d'APK, ne pas pousser. Pas de
navigateur ni de serveur. Modeles procéduraux (aides de `kit.ts`, `props.ts`), aucun nom, lieu ou
logo reel. Chaque commit : message en francais, fini par les deux lignes `Co-Authored-By` et
`Claude-Session` de la session. Ne committer que ses propres fichiers.

Valeurs de reference mesurees avant ce chantier (a refaire avant de toucher au code) :

| Mesure | Commande | Valeur |
|---|---|---|
| Trajets vallee | `cd move && ./build.sh trips && SCEN=c4f2t node trips.mjs` | 382 trajets, 381 arrives, 1 echec |
| Fin du chapitre 2 | `./build.sh cityWin && node cityWin.mjs` | `=== fin de nuit : OK ===` |
| Trajets ville | `./build.sh cityReach && SCEN=c4f2 node cityReach.mjs` | 3306/3306 (cityStart 1056/1056, cityStart23 1640/1640) |
| Progression ville | `./build.sh cityProg && FROM=0 TO=52 node cityProg.mjs` | 53/53 objectifs, 0 erreur, 0 mot de la vallee |
| Perf vallee | `cd glsl && LV=10 node perfCity2.mjs` | camp 389k/286, camp est 424k/237, ferme 307k/247, etang 254k/179 |
| Perf ville | `CITY=1 LV=10 node perfCity2.mjs` | poste de controle 247k/253, camp sud nuit 301k/281, max 301k/281 |

(`move` = `/tmp/claude-0/-home-user/783921fe-68c2-5db5-b3c8-4d0db24fe47d/scratchpad/move`, `glsl` =
`.../scratchpad/glsl`. `perfCity2.ts` se compile avec la meme ligne esbuild que `move/build.sh`, lancee
depuis `glsl` : `NODE_PATH=/home/user/SYNETICS-APP/bastion/node_modules /home/user/SYNETICS-APP/bastion/node_modules/.bin/esbuild perfCity2.ts --bundle --format=esm --platform=node --outfile=perfCity2.mjs --loader:.css=empty --loader:.woff2=empty --loader:.woff=empty --log-level=warning`.)

Note : la cle de sauvegarde de la ville est `dernier-bastion.ville.v3` (pas v2). La vallee reste
`dernier-bastion.vallee.v1`.

---

## 0. Decisions

1. **Un pick-up par carte, affiche d'apres la sauvegarde de cette carte.** La vallee montre son
   garage et son pick-up d'apres `built` (garage, truck1..4) ; la ville montre son pick-up d'apres
   `pickup1..3`. Le pick-up est toujours gare au garage de la carte ou l'on est. On ne vide jamais le
   garage de l'autre carte : on ne voit qu'une carte a la fois, et un garage vide pourrait bloquer le
   joueur loin de son camp.
2. **Le voyage est possible depuis une carte des que le pick-up de cette carte est repare** :
   vallee = `truck4` construit ; ville = `pickup3` construit et fin du chapitre 2 vue (`won` et
   `seen` contient `ch2-fin`, comme la zone 🏡 d'aujourd'hui). Ensuite, pour toujours. Seul le jour
   compte : de nuit, la zone repond par un toast.
3. **Etat partage** dans une cle a part, `dernier-bastion.voyage`, et non dans le profil :
   `writeSave()` reecrit `dernier-bastion.profil.v1` a chaque sauvegarde avec une liste de champs
   fixe, et tout champ inconnu y serait perdu. La cle des chapitres `dernier-bastion.chapitres`
   (existante) recoit `ch1` au premier depart de la vallee.
4. **Aucune sauvegarde de carte n'est remise a zero, aucun index d'objectif ne bouge.** La chaine du
   garage est ajoutee **apres** le dernier objectif de la vallee (indices 45 a 50). `save.v` reste 5.
5. **Arrivee en ville sans pick-up repare** (cas de la demande : « needing its repair stages ») : la
   ville continue normalement, le pick-up est au garage du Refuge dans l'etat de la sauvegarde de la
   ville, et le retour n'est possible qu'apres ses trois chantiers (objectifs 50 a 52 de la ville). La
   fenetre de depart de la vallee le dit franchement (§2.7). Le bouton du mode test reste la sortie de
   secours. Voir la question ouverte §5.
6. **Les toits des deux garages se replient** quand le joueur est a moins de 9 m ou que le pick-up
   roule : la camera plonge a 52° depuis le sud, un toit cacherait sinon le pick-up et ses etapes.
   Le cote des garages qui fait face a la camera (sud) est un muret bas pour la meme raison.

---

## 1. Pieces communes (P1 les cree, P2 les utilise)

### 1.1 Nouvelles cles du plan (les deux cartes : `PlanL` impose la meme forme)

| Cle | Vallee (`src/layout.ts`) | Ville (`src/city/plan.ts`) |
|---|---|---|
| `garage` : place du pick-up `{x, z, ry}` | `{ x: -41.7, z: 8.5, ry: Math.PI }` (capot vers l'est) | `{ x: 16.2, z: 16.6, ry: 0 }` (capot vers l'ouest) |
| `garagePad` : chantiers et zone de voyage | `{ x: -36.8, z: 8.5 }` | `{ x: 16.4, z: 13.4 }` (= `busPad`) |
| `garageDrive` : trace de sortie (P2[]) | `(-41.7,8.5) (-36.4,8.5) (-34.0,10.4) (-34.0,14.2) (-35.6,18.6) (-56,19.0)` | `(16.2,16.6) (11.8,16.6) (8.4,18.9) (-52,18.9)` |
| `tripSpawn` : ou l'on arrive (de jour) | `{ x: -36.8, z: 5.8 }` | `{ x: 18.8, z: 13.0 }` |

P1 ajoute les deux colonnes (la colonne ville est inutilisee jusqu'a P2). En ville, P2 passe aussi
`L.bus` a `{ x: 16.2, z: 16.6 }` (au lieu de 16.4) pour que `L.bus` et `L.garage` coincident ;
`L.busPad` ne bouge pas.

Le cap d'un vehicule dont l'avant du modele est vers −x : `ry = atan2(dz, -dx)` pour une direction
(dx, dz). Vallee : direction (1, 0) donne `ry = π`.

### 1.2 Le pick-up (`src/city/pickup.ts`, P1)

- Constructeur : `new Pickup(scene, at, foot = FOOT_DEFAULT, chain: 'city' | 'valley' = 'city')`.
  La ville ne change pas d'appel (chaine `city` par defaut).
- Table d'aspects (remplace la logique `stage <= 1 / >= 3` de `stageParts`, memes pieces) :

  | Chaine | Etape | Capot | `wreckBits` | `armour` | `cargo` | Roues a plat | Phares |
  |---|---|---|---|---|---|---|---|
  | city | 0 | ouvert | oui | | | oui | |
  | city | 1 moteur | ferme | oui | | | oui | |
  | city | 2 roues et blindage | ferme | | oui | | | |
  | city | 3 plein | ferme | | oui | oui | | oui |
  | valley | 0 epave | ouvert | oui | | | oui | |
  | valley | 1 moteur (fumee au demarrage) | ferme | oui | | | oui | |
  | valley | 2 roues et carrosserie | ferme | | | | | |
  | valley | 3 blindage au metal | ferme | | oui | | | |
  | valley | 4 plein et provisions | ferme | | oui | oui | | oui |

  `setStage(s)` borne a 3 (city) ou 4 (valley) ; `geos` a autant de cases. Valley 2 = carrosserie
  propre : les portieres pendantes et toles tordues de `wreckBits` disparaissent, quatre roues neuves.
  La fumee de demarrage (`puff = 5`) a chaque etape >= 1, comme aujourd'hui.
- `drivePath(path: readonly P2[], secs: number): void` : suit le trace a vitesse lissee (meme loi
  que `drive()` : demarrage doux sur 40 %, puis vitesse constante ; position = abscisse curviligne),
  cap tourne vers la tangente (interpolation d'angle par le plus court, taux 8/s, pas de saut aux
  coins), roues qui tournent de `ds / WHEEL_R`. `driving` monte comme aujourd'hui ; le pick-up reste
  au dernier point a la fin. Fumee visible pendant le trajet (deja le cas quand `driving > 0`).
- `park(): void` : remet `at` (position, `ry`), `driving = 0`, roues recalculees.
- `drive()` reste pour compatibilite (plus utilise apres P2).

### 1.3 Le toit qui se replie (`src/garage.ts`, P1)

```ts
export class GarageLid {
  k = 1;
  constructor(readonly obj: THREE.Object3D, readonly x: number, readonly z: number, readonly r = 9) {}
  /** Replie (scale.y -> 0.02 puis invisible, 0,2 s) quand le joueur est a moins de r m ou force. */
  update(dt: number, px: number, pz: number, force: boolean): void;
}
```
Meme animation que `updateCuts` (`k` vers 0 ou 1 a 5/s, `visible = k > 0.02`, `scale.y = max(0.02,k)`).
Le toit est **un seul maillage fusionne** (`mergeColored`) dont l'origine est a la hauteur de
l'egout du toit : en s'ecrasant, il reste au-dessus du pick-up.

### 1.4 L'etat partage (`src/trip.ts`, P1 le cree en entier, P2 l'utilise)

```ts
import { LEVEL, travelTo, type Level } from './level';
export const TRIP_KEY = 'dernier-bastion.voyage';
export const CHAPTERS_KEY = 'dernier-bastion.chapitres'; // deplace de main.ts, meme valeur
export interface TripState { v: 1; arrive: Level | null; trips: number; last: number }
export function readTrip(): TripState;            // JSON illisible ou absent -> { v:1, arrive:null, trips:0, last:0 }
export function markChapter(id: string): void;    // deplace tel quel de main.ts
export function pickupReady(level: Level): boolean; // lecture seule de la sauvegarde de l'AUTRE carte
export function departTo(dest: Level): void;      // arrive = dest, trips++, last = Date.now(), ecrit, puis travelTo(dest)
export function takeArrival(): boolean;           // arrive === LEVEL -> arrive = null, ecrit, true ; sinon false
```
- `progress.ts` exporte `SAVE_KEYS = { vallee: 'dernier-bastion.vallee.v1', ville: 'dernier-bastion.ville.v3' }`
  et `KEY = SAVE_KEYS[LEVEL]` (valeurs inchangees).
- `pickupReady('vallee')` : la sauvegarde brute de la vallee a `built` contenant `truck4`.
  `pickupReady('ville')` : celle de la ville a `built` contenant `pickup3` et `seen` contenant
  `ch2-fin`. Toute erreur (cle absente, JSON casse) donne `false`. Jamais d'ecriture.
- Toutes les lectures et ecritures en try/catch : stockage indisponible = on reste (comme `travelTo`).
- `writeSave`, `wipeSave` et « Recommencer le camp » ne touchent pas cette cle. Remettre une carte a
  zero n'ouvre ni ne ferme rien : les zones dependent de la sauvegarde de la carte (§4).

### 1.5 La zone de voyage generique (main.ts, P1 l'ecrit pour les deux cartes, P2 la branche en ville)

Elle remplace `homeZone` (meme rendu : `PAD_RING`, `PAD_FILL`, `ringMat`, `fillMat`, etiquette
`pad-label`, placee comme aujourd'hui a `z - 1.4`).

```ts
const tripZone = makeTripZone(L.garagePad, CITY ? '🏡' : '🌆', CITY ? 'Retour à la vallée' : 'Partir pour la ville');
function tripReady(): boolean;   // vallee : isBuilt('truck4') && garageReady && tripT === 0
                                 // ville  : save.won && cityWinT === 0 && save.seen.includes('ch2-fin') && tripT === 0
function updateTripZone(dt: number, settled: boolean): void; // logique exacte de updateHomeZone : armee
                                 // apres en etre sorti, 1 s immobile, aucune fenetre ouverte -> askTrip()
function askTrip(): void;        // nuit (save.cycle && phase night) -> toast('🌙 La route est trop dangereuse la nuit : reviens au lever du jour')
                                 // sinon choiceModal (textes §2.7 / §3.4)
function startTrip(): void;      // persist() ; zone cachee ; vehicule.drivePath(L.garageDrive, TRIP_SECS) ; tripT = 0.001 ; sfxVictory ; toast('🚙 En route !')
let tripT = 0;                   // > 0 : le pick-up sort ; camFocus le suit (comme updateCityVictory)
function finishTrip(): void;     // apres TRIP_SECS + 0.6 s et sans fenetre ouverte
```
- `TRIP_SECS = 6.5` (vallee) / `6` (ville). Pendant `tripT > 0` : pas de nouvelle fenetre de voyage,
  le toit est force replie, le disque du nez du pick-up (vallee) est coupe.
- `finishTrip()` : vallee et premier depart (`!save.seen.includes('trip:ville')`) -> carte
  « Chapitre 1 terminé » (§2.7), son bouton appelle `go()` ; sinon `go()` tout de suite.
- `go()` : vallee : `seen += 'trip:ville'` si absent, `markChapter('ch1')` ; ville : `seen +=
  'trip:vallee'` si absent ; puis `persist()` et `departTo(dest)`.
- Le vehicule : vallee `truck` (§2.5), ville `bus as Pickup`.
- `__bastion` : `cityWin()` garde sa forme (`home: tripZone.on`, `homeT: tripZone.t`) et gagne
  `trip: () => ({ t: tripT, on: tripZone.on, ready: tripReady() })`, `truck` (vallee), `garageLid`.

---

## 2. Paquet P1 : VALLEE

### 2.1 La ruine (src/world.ts)

- La maison effondree de `farmZone` (centre `L.farmhouse` = (−42, 8.5), murs x −44.5..−39.5,
  z 6.7..10.3) n'est plus dans le decor fige : meme groupe qu'aujourd'hui, fusionne par `mergeColored`,
  ajoute a la scene avec `shadow`, mis dans `w.keep`, et range dans un nouveau champ
  `World.farmhouseRuin: THREE.Object3D` (defaut `new THREE.Group()` dans `newWorld()`, comme
  `radioRuin`). Ses quatre segments de collision restent **identiques et dans le meme ordre**.
- L'abreuvoir de (−38.5, 9.5) passe a **(−42.4, 5.6)**, rotation 0, collision `{ x: -42.4, z: 5.6, r: 0.8 }`
  (contre le mur nord, hors du passage entre le moulin et la porte de la ferme). Il bloquait le devant
  du futur garage.
- `layout.ts` : la cache n° 2 `{ x: -41, z: 8.6, zone: 'farm' }` (dans la maison) passe a
  **`{ x: -46.2, z: 4.4, zone: 'farm' }`**. Meme index, donc `save.caches.c2` reste valable. La cache
  n'a pas de collision.

### 2.2 Le garage restaure (src/buildings.ts : `export function garage(): Building`)

Meme emprise que la maison : x −44.5..−39.5, z 6.7..10.3, centre (−42, 8.5). Repere local centre
sur `L.farmhouse`, x vers l'est. Piece par piece (pour l'animation de restauration), puis
`consolidate` fusionne tout sauf le toit (`live: [lid]`).

- Dalle de beton 4.7 × 3.3 (y 0.02), tache d'huile sombre.
- Mur nord plein (chaux 0xd8cfc0 en `vgrad` comme la ruine, h 2.7, z −1.8 local) avec la cheminee de
  brique de la maison (meme place, x −1.9) : on reconnait l'ancienne ferme.
- Mur ouest plein (h 2.7).
- Mur sud : **muret** de h 1.0 (chaux, appui de briques), cote camera.
- Face est : la porte. Deux montants de bois sombre (h 2.5) a z ±1.65, linteau a y 2.55, et la
  **porte basculante ouverte** : un panneau 0.7 × 0.06 × 3.0 vert sombre (0x3f5a3a, trois nervures)
  a l'horizontale a y 2.45, qui depasse de 0.7 m a l'est.
- Etabli le long du mur nord, a l'interieur : plateau 1.8 × 0.08 × 0.45 (x local −2.0..−0.2,
  z −1.55..−1.1, h 0.9), pieds, etau gris, deux outils.
- **Lampe baladeuse** : cage jaune (rcyl 0xffd27a + 4 barreaux) accrochee au mur nord a (0.2, 1.9,
  −1.6), cable noir qui pend. Pas de lumiere.
- **Bidons** : trois `jerrycan()` rouges contre le muret sud, x local −1.6..−0.9, z +1.5.
- **Pneus** : `tireStack(3)` dehors contre le mur ouest, monde (−44.95, 7.4), collision
  `{ x: -44.95, z: 7.4, r: 0.45 }` (bande morte entre le garage et la cloture ouest).
- **Toit** (`lid`, fusionne a part, origine y 2.3) : tole ondulee (`corrugated` ou `roofSheet`),
  galvanise 0x9aa0a4 avec plaques de rouille, mono-pente de y 2.9 (nord) a 2.35 (sud), debord de
  0.3 m, chevrons et gouttiere.
- Le pick-up depasse de la porte de 0.5 m : c'est voulu (petit garage de ferme).
- `B.garage = garage()` dans la liste de la vallee ; le groupe est cache (`hidden`) jusqu'a la
  restauration. `RUINS.garage = world.farmhouseRuin` (a cote de `RUINS.radio`).
- Collisions du garage restaure, creees au demarrage avec `off: true` puis allumees a la
  restauration : le bout de mur sud manquant `{ x1: -42, z1: 10.3, x2: -39.5, z2: 10.3 }` et le nez du
  pick-up `{ x: -39.35, z: 8.5, r: 0.95 }`. Les quatre segments de la ruine restent (ce sont aussi
  ceux du garage). Le nez est coupe pendant `tripT > 0`.
- `GarageLid(lid, -42, 8.5)`, mis a jour chaque image une fois `garageReady` (fin de restauration
  ou chargement) ; force replie pendant `tripT > 0`.

Pourquoi l'emprise n'a pas grandi : un garage allonge vers l'est mettait son coin nord-est sur la
ligne droite moulin (−42.6, 2.2) -> devant du garage, que le joueur suit avec le pain du dernier
chantier (ecart 0.3 m < rayon 0.45). Avec l'emprise de la maison, l'ecart est de 0.76 m.

### 2.3 Les chantiers (src/progress.ts, ajoutes a la fin de `VALLEY_PADS`)

Tous a `L.garagePad` (−36.8, 8.5), `site: L.garage`. L'anneau (r 1.4) s'arrete a x −38.2 : 0.2 m du
nez, 1.3 m de la face est, 3.8 m du champ n° 3 ; la porte sud de la ferme est a 1.1 m de son bord.

| id | Nom | Icone | Cout | after |
|---|---|---|---|---|
| `garage` | Restaurer le garage de la ferme | 🏚️ | `{ coins: 16000, plank: 40, brick: 30, scrap: 20 }` | 45 |
| `truck1` | Pick-up : moteur | 🔧 | `{ coins: 18000, scrap: 40, metal: 15 }` | 46 |
| `truck2` | Pick-up : roues et carrosserie | 🛞 | `{ coins: 21000, scrap: 30, plank: 20, metal: 15 }` | 47 |
| `truck3` | Pick-up : blindage | 🛡️ | `{ coins: 15000, metal: 70, scrap: 20 }` | 48 |
| `truck4` | Pick-up : plein et provisions | ⛽ | `{ coins: 26000, fuel: 25, bread: 25, fish: 25, soup: 15 }` | 49 |

Reperes : bus 13.5k / 18k / 20k, convoi n° k `15000 × 1.3^k`. Le blindage se paie surtout en metal
(70, soit 140 ferrailles a la fonderie). Paiement par la logique des zones existante (0,5 s immobile).

`DONE` : garage « Le garage est debout », truck1 « Le moteur du pick-up tousse », truck2 « Roues et
carrosserie remontées », truck3 « Pick-up blindé », truck4 « Plein fait : le pick-up est prêt ».

`applyBuild` (vallee) :
- `garage` : segments `off = false` ; `restoreBuilding('garage', B.garage!, instant, () => { garageReady = true; truck.root.visible = true; truck.setStage(etape) })`.
  En chargement (`instant`), meme chose sans animation.
- `truck1..4` : `truck.setStage(n)`. Pour `truck4` non instantane :
  `toast('🚙 Ton pick-up est prêt : arrête-toi devant lui pour partir en ville')`.
- `etape` = nombre de `truck1..4` deja construits (l'ordre de `built` met `garage` avant eux).

### 2.4 Objectifs, radio, economie (indices explicites)

Les 45 objectifs actuels (0 a 44) ne changent ni d'ordre ni de condition. Seul le **texte** de
l'objectif 44 devient « Fais le plein du bus » (§4.14 : le bus part chercher des provisions). Ajouts :

| Index | Icone | Texte | Cible | Fait quand |
|---|---|---|---|---|
| 45 | 🏚️ | Restaure la vieille maison de la ferme : ce sera ton garage | `padPos('garage')` | `isBuilt('garage')` |
| 46 | 🔧 | Répare le moteur du pick-up, au garage | `padPos('truck1')` | `isBuilt('truck1')` |
| 47 | 🛞 | Remonte les roues et la carrosserie du pick-up | `padPos('truck2')` | `isBuilt('truck2')` |
| 48 | 🛡️ | Blinde le pick-up au métal | `padPos('truck3')` | `isBuilt('truck3')` |
| 49 | ⛽ | Fais le plein du pick-up et charge les provisions | `padPos('truck4')` | `isBuilt('truck4')` |
| 50 | 🌆 | Pars pour la ville : arrête-toi devant ton pick-up | `at(L.garagePad)` | `save.seen.includes('trip:ville')` |

Radio (`VALLEY_RADIO` de `meta.ts`, ajoutes a la fin) :
- `{ at: 45, from: 'Le Refuge', text: 'Ici le Refuge, camp militaire de la ville. Ils sont des milliers. Toute aide est bienvenue.' }`
- `{ at: 48, from: 'Le Refuge, une autre voix', text: 'La route est bouchée. Il vous faudra un véhicule blindé.' }`

`playRadio` ne change pas (antenne obligatoire, sinon l'indice du pylone). Deux appels en plus,
vallee seulement : a la fermeture de la fenetre de victoire du bus (`showVictory`, dans `onClose`), et
une fois ~4 s apres le demarrage (`window.setTimeout` dans un try/catch, comme apres l'antenne). Sans
eux, une partie deja a l'objectif 45 n'entendrait jamais le premier appel (la radio ne joue que quand
un objectif avance).

Fenetre de victoire du bus (`showVictory`, vallee) : titre « Le bus roule ! », texte « Le bus part
chercher des provisions pour le camp. », note « Envoie des convois depuis l’arrêt du bus : chacun
rapporte des gemmes et de la renommée (+3 % sur les ventes). Et garde l’oreille sur la radio… ».
Les convois ne changent pas.

Economie inchangee apres l'objectif 45 : `const ecoObj = () => (CITY ? save.obj : Math.min(save.obj, 45))`
remplace `save.obj` dans `threat()` (L4704), `chestCoins()` (L2844), `packCoins()` (L2851) et
`rollQuests(...)` (L2899). Sans cela, avancer de 45 a 51 durcirait les nuits (+3 de menace) et
gonflerait coffres, bonus d'objectif et plafond hors ligne.

### 2.5 Le pick-up de la vallee (main.ts)

`const truck: Pickup | null = CITY ? null : new Pickup(scene, L.garage, [], 'valley')`, cache tant que
le garage n'est pas restaure. Pas de collision propre (le garage et le disque du nez suffisent).
`truck.update(dt, time)` a cote de `bus.update` quand il est visible. Le bus de la vallee ne change
pas.

### 2.6 Coordonnees et passages (vallee)

| Objet | Position | Controle |
|---|---|---|
| Garage (emprise) | x −44.5..−39.5, z 6.7..10.3 | celle de la maison : rien de plus a contourner |
| Pick-up | (−41.7, 8.5), ry π ; arriere −44.27, nez −39.02 | dans le garage, nez sous la porte |
| Disque du nez | (−39.35, 8.5) r 0.95 | 1.8 m de la ligne moulin -> devant du garage |
| Zone (chantiers et voyage) | (−36.8, 8.5) r 1.4 | a cote de la porte, pas dessus |
| Abreuvoir | (−42.4, 5.6) r 0.8 | poche de 0.3 m contre le mur nord |
| Pneus | (−44.95, 7.4) r 0.45 | 2.1 m de la zone de la tour sud-est (−46, 9.2) |
| Cache n° 2 | (−46.2, 4.4) | sans collision |
| Arrivee | (−36.8, 5.8) | hors de l'anneau (1.3 m) |
| Sortie | trace §1.1 : est, porte sud de la ferme (−34, 11), route de l'ouest z 19 | de jour la porte de la ferme est ouverte |

Le trace passe a 2.6 m du tracteur (−44, 14.6), loin du bus (−14, 19.4) et de l'anneau de la
palissade de la ferme (−38.6, 13.8). Les aides qui passent dans la ferme peuvent etre traverses
pendant 6 s : c'est une animation.

### 2.7 Le depart (vallee)

Zone de voyage (§1.5) a `L.garagePad` quand `truck4` est construit et la restauration finie. Les
anneaux des chantiers et la zone partagent la place : la zone n'apparait qu'apres le dernier chantier.

Fenetre (`choiceModal`) :
```
<div class="modal-big">🚙</div><h2>Partir pour la ville ?</h2>
<p>Ton pick-up blindé t’attend au garage. La route de l’ouest mène au Refuge.</p>
<p class="muted">{note}</p>
[🌆 Partir pour la ville] -> startTrip()      [Rester]
```
`note` = si `pickupReady('ville')` : « Ta partie de la vallée reste sauvegardée, gains hors ligne
compris. Tu pourras revenir quand tu veux. » ; sinon : « Ta partie de la vallée reste sauvegardée,
gains hors ligne compris. En ville, ton pick-up devra être réparé au garage du Refuge avant de
pouvoir revenir. »

Sortie : `truck.drivePath(L.garageDrive, 6.5)`, camera sur le pick-up, toit replie. Puis, au premier
depart seulement, carte `showModal` :
```
<div class="modal-big">🚙</div><h2>Chapitre 1 terminé !</h2>
<p>Ton pick-up blindé quitte la vallée par la route de l’ouest. Direction : le Refuge.</p>
<div class="stats"> nuits tenues | zombies | pièces gagnées | min de jeu </div>   (comme showVictory)
<p class="muted">Ta partie de la vallée reste sauvegardée : tu la retrouveras en revenant avec le pick-up.</p>
[Continuer] -> go()
```
`go()` (§1.5) : `seen += 'trip:ville'`, `markChapter('ch1')`, `persist()`, `departTo('ville')`.
Fermer l'appli pendant la sortie ou sur la carte : rien n'est perdu, le voyage n'a pas eu lieu
(`persist()` a deja ete fait au debut de `startTrip`).

### 2.8 Compatibilite des sauvegardes de la vallee (partie avancee du proprietaire)

- Aucun champ de `Save` n'est ajoute, retire ou renomme. Les nouveautes vont dans des listes et
  tables existantes : `built` (`garage`, `truck1..4`), `paid`, `seen` (`trip:ville`), `radio` (45, 48).
- `obj` : 0..44 inchanges. Une partie finie a `obj = 45` (ancienne longueur de la liste) : elle voit
  maintenant l'objectif 45 et la zone du garage, et entend le premier appel du Refuge si l'antenne
  est reparee. Une partie en cours (< 45) avance comme avant.
- Le chemin de migration `v < 5` de `loadSave` ne touche que des index < 45 : inchange.
- `won`, `wonDay`, `convoys`, `convoyAt`, `renown`, `pendingOffline`, `stock` : non touches. Un convoi
  en route au moment de la mise a jour rentre normalement.
- La cache n° 2 deplacee garde sa minuterie (cle `c2`).
- Le joueur debout dans la maison ? Impossible : elle est fermee aujourd'hui (murs N, O, E, et 0.7 m
  entre le mur sud et la palissade).

### 2.9 Verifications P1

1. `cd /home/user/SYNETICS-APP/bastion && npx tsc --noEmit`.
2. **V1 instantane** (`move/valleySnap.ts`, arbre de base dans un `git worktree` du commit de depart
   contre l'arbre courant) : seules differences permises : `L` (cles `garage`, `garagePad`,
   `garageDrive`, `tripSpawn` ; `spots.cache[2]`), `PADS` et `pads` (+5 a la fin), `RADIO` (+2 a la
   fin), `objectives` (texte de 44, +6 a la fin), `objTargets` (+6), `spots.cache[2]`, `solids`
   (abreuvoir deplace, pneus ajoutes), `bld` (+`garage`), `ruins` (+`garage`). `walls` identique
   (les nouveaux segments sont `off`).
3. **Trajets** : etendre `move/boot.ts` d'un suffixe `g` (regex `/^c(\d)(u?)f(\d)(t?)(b?)(v?)(g?)$/`) :
   `built += garage, truck1..4`, `obj = 51`, `seen += 'trip:ville'`. Dans `move/trips.ts` :
   `add('garage', L.garagePad.x, L.garagePad.z)` et `T('garage', k)` pour `moulinOut`, `moulinIn`,
   `fermeDedans` et chaque champ. Exiger : `SCEN=c4f2t` 381/382 (le meme echec), `SCEN=c4f2tbg`,
   `SCEN=c5f2tbg` et `SCEN=c1f0` sans nouvel echec, aucun arret > 0,6 s attribue au garage, au nez,
   a l'abreuvoir ou aux pneus.
4. **`move/valleyGarage.ts`** (nouveau ; boot comme `cityWin.ts` avec `STORE`, minuteurs virtuels et
   `location.reload` remplace par un compteur) : partie `obj 45`, bus et antenne construits, tout le
   reste de `boot.ts` c4f2t, mode test. Verifier dans l'ordre : objectif 45 et sa cible (−36.8, 8.5) ;
   fenetre radio contenant « Ici le Refuge » en moins de 6 s ; payer `garage` en marchant sur la zone
   (ou `__bastion.build`) -> ruine cachee, garage visible, pick-up visible etape 0, toit replie le
   joueur pres, deplie a 12 m ; `truck1..4` -> etapes 1..4 ; fenetre « véhicule blindé » a l'objectif 48 ;
   objectif 50 ; de nuit, rester 1 s sur la zone -> toast, pas de fenetre ; de jour -> fenetre
   « 🌆 Partir pour la ville » ; « Rester » -> rien ; ressortir, revenir, « Partir » -> pick-up qui
   avance (x croissant puis z croissant), carte « Chapitre 1 terminé », « Continuer » ->
   `STORE['dernier-bastion.niveau'] === 'ville'`, voyage `arrive: 'ville', trips: 1`, chapitres
   contient `ch1`, sauvegarde de la vallee avec `trip:ville`, un rechargement demande, 0 erreur.
5. **`move/valleyMigrate.ts`** (nouveau) : sauvegarde type proprietaire (obj 45, `won`, `wonDay` 30,
   `convoys` 4, `renown` 4, `convoyAt` 0, `radio` [2, 7, 11, 16, 19, 25, 29, 35, 38, 42], tout `BASE` +
   LV2..4 + tours de ferme + `bus1..3`, `radio`, `brickworks`, `campLv` 5, `farmLv` 2, chasseurs,
   `pendingOffline` et `stock` presents) : 600 images sans erreur ; `obj` reste 45 ; la sauvegarde
   reecrite garde toutes les cles d'origine, et `built`, `paid`, `convoys`, `renown`, `gems`, `wonDay`
   identiques ; `threat()` (via `__bastion` si besoin) egal a la valeur d'avant pour `obj` 45 et 50.
   Meme essai avec `obj` 30 : rien de nouveau n'apparait.
6. **Perf** : `LV=10 node perfCity2.mjs` (sauvegarde `obj 45` : la ruine devient un maillage a part,
   ferme <= 248 appels) ; ajouter a `mk()` une variable `GARAGE=1` (`built += garage, truck1..4`,
   `obj 51`) : ferme <= 255 appels, aucun lieu au-dela de 430k triangles.

---

## 3. Paquet P2 : VILLE + VOYAGE

### 3.1 Le garage du Refuge (src/city/garage.ts, nouveau)

**Lieu** : sur la voie express, au bord est du poste de controle, a la place du pick-up actuel.
Dehors du Refuge, a 4 m au sud du mur (z 11), a 5 m a l'est de la derniere place de recrue (13, 13).
Le pick-up y est deja ; l'atelier l'entoure sans fermer de passage.

| Element | Valeur |
|---|---|
| Emprise (faces exterieures) | x 13.3..19.0, z 15.3..17.9 ; centre (16.15, 16.6) |
| Pick-up | `L.bus = L.garage = (16.2, 16.6)`, ry 0 ; nez 13.52, arriere 18.77, retroviseurs z 15.54..17.66 |
| Zone (chantiers `pickup1..3`, voyage) | `L.busPad` (16.4, 13.4) inchangee : bord de l'anneau z 14.8, 0.5 m du muret nord |
| Murs (collision, toujours la) | N `(13.3,15.3)-(19.0,15.3)`, S `(13.3,17.9)-(19.0,17.9)`, E `(19.0,15.3)-(19.0,17.9)`, seuil O `(13.3,15.3)-(13.3,17.9)` |
| Arrivee | `L.tripSpawn` (18.8, 13.0) |

Ecarts verifies sur le plan reel : place de l'epave 4 (15.2, 19.9) a 2.0 m du mur sud ; place du
carambolage (19.6, 15.1) a 0.6 m du mur est (joueur r 0.45 : elle reste atteignable) ; voiture
(21, 16.2) r 1.0 a 1.0 m ; couloir de la voie entre le mur sud et la glissiere (z 20.8) : 2.9 m ;
couloir entre le muret nord et le mur du Refuge : 4.3 m ; poteau 2 (21, 12.2) sans emprise.

**Modele** (style du Refuge : tole, acier, sacs) :
- Dalle de beton 5.7 × 2.6, dessus a y 0.03 (au-dessus des pointilles de la voie), bande jaune et
  noire au seuil ouest, tache d'huile.
- Six poteaux d'acier 0.14 (coins et milieux des longs cotes), h 2.8, gris 0x4a4f54.
- Mur **est** plein (fond d'atelier) : tole galvanisee 0x7d8378 nervuree, h 2.8 ; panneau a outils
  (0x9a8a6a, silhouettes d'outils sombres), rack a pneus (deux `tire()` debout), servante rouge
  0xa8352a, compresseur (cuve cylindrique + coffret).
- Murets **nord et sud** h 0.8 : tole kaki 0x6f7458 sur lisse d'acier, deux piles de sacs aux coins
  ouest.
- Face **ouest** : la **porte roulante** ouverte. Deux rails verticaux, coffre d'enroulement
  0.45 × 0.45 × 2.7 a y 2.85 (kaki, liseres jaunes et noirs), trois lames visibles sous le coffre
  (y 2.5..2.65).
- **Toit** (`GarageLid`, origine y 2.9) : tole ondulee kaki 0x6f7458, plate a legere pente vers le
  sud, 6.1 × 3.0, une bache 0x5d6844 rapiecee, une baladeuse suspendue (sans lumiere).
- Le socle (tout sauf le toit) va dans le decor fige (fusionne par `bakeStatic`, aucun appel de
  dessin de plus) ; le toit est fusionne a part, mis dans `w.keep`, et rendu dans un nouveau champ
  `World.garageLid: THREE.Object3D | null` (defaut `null`). Les quatre segments vont dans `w.walls`.
- Appel dans `buildCityWorld` (city/world.ts) ; `busySpots()` y ajoute les quatre coins.

**Plan** (src/city/plan.ts) : `L.bus.x` 16.4 -> 16.2 ; `CP.roadBlocks[0]` =
`{ x: 16.15, z: 16.6, hw: 2.85, hd: 1.3 }` (les clients qui repartent par z 18.4 contournent au sud,
z 18.8) ; nouvelle donnee `CP.garage = { x0: 13.3, x1: 19.0, z0: 15.3, z1: 17.9, door: 'west' }` dont
`garage.ts` tire les murs. Mettre a jour la reference `design/impl-ville/plan.mjs` (ligne `bus`) et
`tools/city-plan-check.ts` (le garage comme obstacle `reg: 'out'`, murets h 0.8, fond h 2.8, le toit
non compte car il se replie) : `plan OK` et `R1 OK` exiges.

Dans main.ts : `GarageLid(world.garageLid, 16.15, 16.6)`, force replie quand le pick-up roule
(`(bus as Pickup).driving > 0`, fin du chapitre comme voyage).

### 3.2 Le pick-up de la ville deplace

- `new Pickup(scene, L.garage, CP.foot.bus)` (au lieu de `{ x: L.bus.x, z: L.bus.z, ry: 0 }`) ; ses
  disques restent (ils sont dans le garage ; ils servent pendant le depart, coupes comme aujourd'hui).
- Chantiers `pickup1..3` : inchanges (`busPad`, `site: L.bus`, couts, `after` 50..52). Ils se paient
  devant le muret nord ; le pick-up change d'aspect dans le garage.
- Depart de fin du chapitre 2 (`startCityVictory`) : `(bus as Pickup).drivePath(L.garageDrive, 6)`
  au lieu de `drive(CITY_DRIVE.toX, …)` ; retirer de `updateCityVictory` l'approche `p.z += (…)`
  vers z 18 (le trace s'en charge, et sort du garage tout droit avant de tourner). `parkPickup()`
  appelle `park()`. La course roule a z 18.9 (au lieu de 18) : elle ne frole plus la charrette
  (−20.6, 16.8, r 1.0). `CITY_DRIVE` disparait.

### 3.3 Le retour (ville)

- `homeZone`, `updateHomeZone` et `goValley` sont remplaces par la zone de voyage (§1.5) branchee
  en ville : `tripReady()` = condition de l'ancienne zone 🏡, meme place (`busPad`), meme etiquette.
- Fenetre :
```
<div class="modal-big">🏡</div><h2>Retour à la vallée ?</h2>
<p>Ton pick-up est prêt à reprendre la route vers le camp de la vallée.</p>
<p class="muted">{note}</p>
[🏡 Retour à la vallée] -> startTrip()      [Rester]
```
  `note` = si `pickupReady('vallee')` : « Ta partie en ville reste sauvegardée, gains hors ligne
  compris. Ton pick-up te ramènera au Refuge quand tu voudras. » ; sinon : « Ta partie en ville
  reste sauvegardée, gains hors ligne compris. »
- Sortie : `drivePath(L.garageDrive, 6)`, puis `go()` : `seen += 'trip:vallee'`, `persist()`,
  `departTo('vallee')`.
- Fin du chapitre 2 (`showCityVictory`) : `CITY_HOME_LINE` est supprimee (« dans la prochaine
  version » ne doit plus exister nulle part : `grep -rn "prochaine version" src` vide). Nouvelle note :
  « Ton pick-up t’attend au garage du Refuge : arrête-toi devant lui pour rentrer à la vallée. Chaque
  partie reste sauvegardée. » Boutons : « 🏡 Retour à la vallée » -> `go()` directement (le pick-up
  vient de rouler sous les yeux du joueur), « Rester ».
- Aucun texte de la ville ne contient les mots interdits du §5.4 d'`impl-ville.md` (pas de
  « ferme », « maison », « bois »…) : `cityProg` doit rester a 0 mot de la vallee.

### 3.4 L'arrivee (les deux cartes)

Au demarrage, apres le chargement de la sauvegarde et avant la premiere image :
`const arrived = takeArrival()`. Si `arrived` :
- Position : `L.tripSpawn` si `save.playTime > 0` (la partie de cette carte existait) et qu'il fait
  jour ; sinon `L.spawn` (partie neuve : le tutoriel commence au camp ; nuit : a l'abri).
- Le pick-up est gare (`park()`), etat de la sauvegarde de la carte. Rien d'autre ne change : hors
  ligne, quetes, nuit en cours se deroulent comme a n'importe quel lancement.
- Toast : vallee « 🚙 De retour à la vallée : ton pick-up est au garage » ; ville « 🚙 Te voilà au
  Refuge : ton pick-up est au garage, sur la voie express ».
- Ville, premiere arrivee (`!save.seen.includes('arrivee-ville')`, puis on l'ajoute), et pick-up de
  la ville pas encore repare (`!isBuilt('pickup3')`) : apres la fenetre hors ligne s'il y en a une,
```
<div class="modal-big">🚙</div><h2>Le Refuge</h2>
<p>La route bouchée a eu raison de ton pick-up : il attend au garage du Refuge, sur la voie express.</p>
<p class="muted">Quand le Refuge tiendra debout, trois chantiers le remettront en état. Tu pourras alors rentrer à la vallée quand tu veux.</p>
[Continuer]
```
- Le bouton du mode test (main.ts ~L4005) ne change pas et n'ecrit pas la cle de voyage.

### 3.5 Harnais a mettre a jour (P2)

- `move/cityReach.ts` : rien a changer (`pickup` = (16.4, 13.4) ne bouge pas) ; ajouter
  `garagePorte: [12.4, 16.6]` (devant la porte) a `ALL`.
- `move/cityWin.ts` : doit passer sans retouche (`cityWin().home` = `tripZone.on`).
- `move/cityTrip.ts` (nouveau, meme socle que `cityWin.ts`) :
  1. sauvegarde `cityStateAt(52)` + `pickup3`, `obj 53`, `won`, `seen += ch2-fin`, jour : 30 images,
     zone de voyage visible ; rester 1 s dessus -> fenetre « 🏡 Retour à la vallée » ; « Partir » ->
     le pick-up sort (x decroissant, z qui monte vers 18.9 apres x 11.8), toit replie, puis
     `STORE['dernier-bastion.niveau'] === 'vallee'`, voyage `arrive: 'vallee'`, sauvegarde ville avec
     `trip:vallee`, 0 erreur ;
  2. meme sauvegarde, nuit : toast, pas de fenetre ;
  3. `STORE[TRIP_KEY] = { v: 1, arrive: 'ville', trips: 1, last: 0 }`, partie de la ville existante,
     jour : le joueur demarre a (18.8, 13.0), `arrive` remis a `null`, toast vu ; partie neuve : a
     `L.spawn` et fenetre « Le Refuge » vue une fois (pas au second lancement) ;
  4. vallee (`env.ts`), `arrive: 'vallee'`, partie avec `truck4` : depart a (−36.8, 5.8), zone 🌆
     visible apres en etre sorti.
- `tools/city-plan-check.ts` et `design/impl-ville/plan.mjs` (§3.1).
- `glsl/perfCity2.ts` : ajouter le lieu `['garage', 16, 13]` a la liste de la ville.

### 3.6 Verifications P2

1. `npx tsc --noEmit`.
2. `npx esbuild tools/city-plan-check.ts --bundle --platform=node --outfile=/tmp/cpc.mjs && node /tmp/cpc.mjs`
   -> `plan OK`, `R1 OK`.
3. `cd move && ./build.sh cityReach && SCEN=c4f2 node cityReach.mjs` (100 %), puis `SCEN=cityStart`,
   `SCEN=cityStart23`, `SCEN=c5` : tous a 100 %, aucun nouvel echec.
4. `./build.sh cityProg && FROM=0 TO=52 node cityProg.mjs` -> 53/53, 0 erreur, 0 mot de la vallee ;
   l'objectif 52 vise toujours (16.4, 13.4).
5. `./build.sh cityWin && node cityWin.mjs` -> `=== fin de nuit : OK ===`.
6. `./build.sh cityTrip && node cityTrip.mjs` -> OK sur les 4 cas.
7. Repasser P1 : `valleyGarage`, `valleyMigrate`, `trips` (c4f2t, c4f2tbg) : inchanges.
8. Perf : `CITY=1 LV=10 node perfCity2.mjs`, puis avec `NIGHT=1`, `WORST=1`, `CHECK=1` : chaque lieu
   <= 380k triangles et <= 310 appels ; au plus +1 appel au poste de controle et au garage (le toit) ;
   `CHECK=1` sans geometrie enterree ni NaN.
9. `grep -rn "prochaine version" src` -> rien.

---

## 4. Machine d'etat : ce que chaque carte montre

Notations : V = sauvegarde de la vallee, C = sauvegarde de la ville, T = cle `dernier-bastion.voyage`.

**Vallee**

| Etat de V | Ruine | Garage | Pick-up | Zone a (−36.8, 8.5) | Objectif |
|---|---|---|---|---|---|
| `obj < 45` | oui | non | cache | aucune | inchange |
| `obj >= 45`, pas `garage` | oui | non | cache | chantier `garage` | 45 |
| `garage`, k camions (0..3) | non | oui | etape k | chantier `truck{k+1}` | 46 + k |
| `truck4`, pas `trip:ville` | non | oui | etape 4, phares | 🌆 voyage | 50 |
| `truck4` et `trip:ville` | non | oui | etape 4 | 🌆 voyage | aucun (51 = fin de liste) |

**Ville** (le garage est toujours la)

| Etat de C | Pick-up au garage | Zone a (16.4, 13.4) |
|---|---|---|
| `obj < 50` | epave (etape 0) | aucune |
| `obj` 50..52 | etape = chantiers faits | chantier `pickup{n}` |
| `pickup3`, depart du chapitre 2 pas encore fait | etape 3 | aucune (depart au matin, comme aujourd'hui) |
| `won` et `ch2-fin` | etape 3 | 🏡 voyage |

**Transitions**

| Evenement | Ecrit |
|---|---|
| Premier depart de la vallee | V.seen `trip:ville`, chapitres `ch1`, T `{ arrive: 'ville', trips + 1 }`, niveau `ville` |
| Depart suivant de la vallee | T, niveau `ville` |
| Depart de la ville | C.seen `trip:vallee` (une fois), T `{ arrive: 'vallee' }`, niveau `vallee` |
| Demarrage d'une carte avec `T.arrive === LEVEL` | T `arrive: null` ; position d'arrivee ; toast ; (ville) carte « Le Refuge » une fois |
| Fin du chapitre 2 (existant) | C `won`, `ch2-fin`, chapitres `ch2` (inchange) |
| Mode test (bouton) | niveau seulement (T intact) |

Chaque depart fait `persist()` avant de partir : `lastSeen` de la carte quittee est a jour, et ses
gains hors ligne sont calcules a son prochain lancement comme aujourd'hui (plafond d'absence de la
carte). Les deux sauvegardes ne sont jamais ecrites par l'autre carte.

---

## 5. Hors sujet et questions ouvertes

- Hors sujet : la bataille d'arrivee (§7), un pick-up demoli a l'arrivee, une entree du pick-up dans
  le garage d'arrivee (il y est deja gare), l'emptying du garage de la carte quittee.
- **Question pour le proprietaire** : arrive en ville avec une partie de la ville peu avancee, le
  retour attend les chantiers 50 a 52 de la ville (des heures de jeu). C'est ce que demande la
  consigne (« needing its repair stages ») et la fenetre de depart le dit. Si le proprietaire veut le
  retour immediat, il suffit de changer `tripReady()` en ville (zone 🏡 des que `T.trips > 0`) : le
  reste du contrat ne change pas.
