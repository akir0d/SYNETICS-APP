# Chapitre 2 — contrat d'ingénierie de l'exécution « la vraie ville »

Run : 0.23.0. Base : commit 8d55e55 (0.22.0). Plan approuvé : `design/chapitre-2-ville.md` (dit « le plan »).
Ce document est le contrat : coordonnées, tables de contenu, interfaces des modules, points d'accroche
et critères d'acceptation. Il est écrit en anglais pour la précision ; les chaînes d'interface sont en
français, à recopier telles quelles (accents et apostrophes typographiques ’). Les commentaires de code
restent en français sans accents, comme le code existant.

Annexes exécutables (référence, Node pur, aucune dépendance) : `design/impl-ville/plan.mjs` (le plan
ci-dessous sous forme de données), `check.mjs` (chevauchements, couloirs, nœuds de navigation, rôles de
la vallée, places debout, bouches, réparation de la clôture), `check2.mjs` (masquage R1 des zones
interactives), `ascii.mjs` (carte), `dump.mjs` (tables).
`cd design/impl-ville && node check.mjs && node check2.mjs` → « plan OK » et « R1 OK » (vérifié par
l'architecte sur les coordonnées de ce document, révision 2).

**Révision 2** (après deux revues critiques) : la liste des corrections et des refus est au §7. Les
écarts au plan approuvé que le propriétaire doit connaître sont au §7.3.

---

## 0. Why this run exists, and the rules

The owner (verbatim): « La map est la même les mécaniques sont les mêmes. Champs de carottes au même
endroit, antenne au même endroit tout pareil. Du bois pour rattraper des palissades en grillage. »
0.22.0 kept the valley camp interior, valley buildings, valley economy and log repairs in the city.

This run makes chapter 2 a different, fully playable chapter: new layout (§1), city economy and content
(§2), every mechanic of plan §4.1–4.13 plus the city half of §4.14 (§3–§4), 53 objectives.
Out of scope: the arrival battle (plan §7) and the valley garage / armoured pickup / emergency call. A
fresh city save starts « au matin » in the ruins.

Hard rules (apply to every package):

- **Valley bit-identical.** Same objectives, positions, economy, visuals, numbers, save format
  semantics. Every change to a shared file is either a per-map table selected by `LEVEL === 'ville'`
  (valley literal kept byte-identical, only renamed `VALLEY_*` if needed) or a branch `if (CITY)`
  whose `else` is the unchanged valley code. Optional new parameters default to the valley behaviour.
  Proven by the valley snapshot harness (§5.1), the valley perf numbers and the valley trips harness.
- **Saves.** Never break valley saves. City save key becomes `dernier-bastion.ville.v3` (format
  changes). Profile key unchanged. New `Save` fields are optional (`city?`) or appended stats/upgrade
  keys defaulting to 0 (valley JSON gains zero-valued keys only; no behaviour change).
- **Perf.** City ≤ 380 k triangles and ≤ 310 draw calls at the worst spot (harness count: both passes;
  the shadow pass is more than half of the calls, so anything ≤ 0.6 m tall or flat gets
  `castShadow = false`); per-subsystem draw-call allowances in §5.5; no light created after startup
  (pre-create at intensity 0, toggle); no transparent material except the existing ring/pad style, the
  existing `glow()` halo sprites and at most one additive mesh for light pools; static decor merged
  (`bakeStatic`, `mergeColored`), repeated objects instanced; no per-frame allocation in city code
  (out-parameters, reused vectors).
- **Readability.** Camera from the south, 52°: nothing interactive within `(H − 1) / 1.28 + 0.3` m
  north of a volume of height H (check2.mjs). Nothing opaque above 1.6 m in the strip z 11..14.5,
  |x| < 20 (south of the camp). Walkways and gate corridors free. No collision object on a nav corner
  node (1.6 m diagonal off any region box or `BLOCKS` box corner). Player and helpers use `route()`.
- **Originality.** No real names, places, brands, logos, insignia, flags or sign text. Generic towers.
  Medical cross green. Vehicles without livery.
- **Words.** The city must not read like the valley: no valley noun reaches the screen in the city
  (forbidden list §5.4), every city-authored string is left unchanged by `placeText` (idempotence test,
  §2.9), and no city price equals the valley price of the same role (§2.8).
- Monetization untouched (`src/monetize.ts`, simulated). TypeScript strict. `npx tsc --noEmit` clean.
- No APK build, no push, no `android/` or keystore change. Commit locally per package
  (`git add -A bastion`), French message ending with the two attribution lines given by the run.

---

## 1. The new city layout

### 1.1 Engine constraints kept (values identical to 0.22.0)

| Item | Value |
|---|---|
| CAMP | `{ minX −13, maxX 13, minZ −11, maxZ 11, gate 2.6 }`, `campSizes` unchanged (±13 → east 19 at lv 2 → ±19 at lv 3) |
| Gates | N and S at x 0 (±2.6), W gate `CAMP_WEST_GATE { z 0, half 2.75 }` |
| FARM (hospital yard) | `{ minX −48, maxX −23, minZ −11, maxZ 11, gateX −44, gate 2.4 }` — **gateX changes −34 → −44** (data only); `FARM_EAST_GATE { z0 −2.75, z1 2.75 }` |
| STATION (supermarket) | `{ minX 24, maxX 50, minZ 5, maxZ 31, gateZ 19, gate 3.2 }` |
| ROAD_Z | 19 (customers walk z 19.8 in, 18.4 out, spawn x ±36) |
| POND (canal) | `{ x −12, z 32.6, rx 34, rz 3.6 }` (quay z 26.6..29.2) |
| Stall | in the south wall, faces the road; `L.stall.w 7.4` |
| CITY BLOCKS | 0.22.0 list **minus** the two depot "ruin corner" walls (`22.4..30.6 × −7.15..−6.85`, `22.35..22.65 × −7..0`): the valley-style brickworks ruin disappears from the city (see `design/impl-ville/blocks.mjs`) |

### 1.2 Same-role distance rule

Every city gameplay position is ≥ 2.0 m from the valley position of the same role (roles listed in
`plan.mjs` `VALLEY`; e.g. all valley beds for any city planter, all valley houses for any city tent,
valley pumps for any fuel source, valley scrap sources for any wreck, valley caches for any loot spot).
Exceptions dictated by geometry only: gates, the stall's wall line, the station west gate jam, the
camp rectangle. The checker enforces it (`check.mjs` §8).

### 1.3 Camp map (lv 1 interior x −13..13; strips ±13..19; 1 char = 0.5 m × 1 m; `node ascii.mjs`)

```
 -11     :...........|L===================           ====================|...........:
 -10     :           |L               **             MMMMM         ^  ***|           :
  -9 +   : QQQQQQQQ  |  DDDDDDDDDDD                  MMMM                |  PPPPPPPP :
  -8     : QQQQQQQQ  |  DDDDDDDDDDD   o                        FFFF      |  PPPPPPPP :
  -7     :           |                                 o       FFF    o  |           :
  -6     :  TTTTT o  |                                                   |  o TTTTT  :  +
  -5  mmmm  TTTT     |       A  A                                      **|    TTTT   :
  -4  mmmm           |     AAAAAAAA                       +  CCCCCC  +   |           :
  -3     :           |  +    A  A    +                                   |           :
  -2          o    o                                                   L |       o  mmmm
  -1           +               ^                    o          +       L | o        mmmm
   0                                                                     |           :  +
   1               o                                       ^       o     |           :
   2                              +                                      |   TTTTT   :
   3     :           |                 RRR          bbbbbb      bbbbbb   |   TTTT    :
   4     :   TTTTT   |   EEE o                      bbbbbb   o  bbbbbb   |           :
   5     :   TTTT    |   EEE            +           bbbbbb      bbbbbb   |o          :
   6 +mmmm           |                                 ^                 |           :  +
   7  mmmm         o |   ^                          bbbbbb      bbbbbb   |   TTTTT   :
   8     :   TTTTT   |                ++            bbbbbb   o  bbbbbb   |   TTTT    :
   9     :   TTTT    |L      +                      bbbbbb      bbbbbb L |           :
  10     :         o |L                 **                             L | o         :
  11     :...........|############### ====           ====================|...........:
  12
  13                                  **   o(fam)  o  o  o  o   pick-up ▭  (poste de contrôle, 4 places)
```

Legend: M mirador porte nord · D dortoir · F mess · `***` groupe électrogène (nord) / cubes d'eau (est) ·
A atelier de grillage · C cantine · R dépôt · E établi · b bacs potagers 2×2 · P poste de commandement ·
Q tente de quarantaine · T tentes 1..6 · m miradors d'enceinte · L mâts d'éclairage · o zones de paiement
(chantiers) · ^ flèches d'amélioration distinctes d'un chantier · + piles, fouilles, places · `**` sacs de
sable · # comptoir du troc (mur sud). The workshop (A) and canteen (C) service zones (chantier, ⬆️,
réparation) are the `o` at (−8.0, −0.9) and the `o` at (6.2, 1.1): never on a pile.

What changed versus the valley (owner-visible): the vegetable beds moved from the north-west to the
south-east; the kitchen (west) became a canteen container in the centre-east; the sawmill (north-east)
became a wire workshop in the centre-west; the shelter (east) became a dormitory tent against the
north-west wall; the stall moved from the east half to the west half of the south wall; the tower is a
north-gate mirador (no move to a corner); the chest moved from centre-east to centre-west; the
campfire is a mess in the north-east; the radio is a truck parked in the Rue Haute (not the pylon
at (−21, −4)); the bus spot became your wrecked pickup east of the south gate; recruits wait outside
the south gate at the checkpoint; corner towers stand mid-wall on the east/west walls; the hospital
yard has a new arrangement (pavilion NW, helipad NE, greenhouses in a south row, gate at x −44).

### 1.4 `L` keys (city values) — same key set and shapes as the valley `L`

Positions `(x, z)`. "→" gives the meaning in the city. Footprints (collision circles relative to the
anchor `[dx, dz, r]`) are authoritative and go to `CP.foot` (§1.5); models must fit them.

| Key | City value | Meaning / footprint |
|---|---|---|
| spawn | (0, 6.0) | spawn and K.O. respawn |
| campfire | (8.6, −7.4) | the mess (brazier + ammo-crate seats): night rest of the crew (REST offsets of helpers.ts unchanged, checked by `check.mjs`); solid r 1.1; the mercenary rests at `CP.mercRest` (6.0, −7.6), not at `campfire + (−2.8, 1.4)` |
| stall | { x −8.6, z 11, w 7.4 } | barter counter in the south wall (span −12.3..−4.9) |
| shelf | (−8.6, 9.0) | drop zone r 1.6 |
| cash | (−4.4, 7.9) | cash tray (cashier stands at cash + (−1.2, −0.4) = (−5.6, 7.5)) |
| lanes | `[[(−10.1,12.7),(−10.1,13.9),(−10.1,15.1),(−10.1,16.3)], [(−7.1,12.7),(−7.1,13.9),(−7.1,15.1),(−7.1,16.3)]]` | customer queues |
| beds | bed1 (4.2, 8.8), bed2 (4.2, 4.4), bed3 (10.0, 8.8), bed4 (10.0, 4.4) | planters 2.8 × 2.0 (bed1–2 carrots, bed3–4 tomatoes, as `i < 2` in main.ts) |
| kitchen | (8.4, −3.2) | canteen container; foot `[[−0.7,0,0.9],[0.7,0,0.9]]`; max height 3.6 |
| kitchenIn | (5.6, −3.2) | food pile (carrot, tomato, cans) |
| kitchenOut | (8.4, −0.6) | rations pile. The canteen's service zone (pad, ⬆️ and repair pad) is `pads.kitchen` (6.2, 1.1), 2.6 m from the pile |
| sawmill | (−8.0, −3.3) | wire workshop container; foot `[[−0.9,0,1.0],[0.9,0,1.0]]`; max height 4.0 |
| sawIn / sawOut | (−11.4, −3.0) / (−4.6, −3.0) | wire in / mesh out. Service zone (pad, ⬆️, repair) `pads.sawmill` (−8.0, −0.9), south face, ≥ 3.9 m from both piles |
| bench / benchZone | (−10.6, 4.4) / (−8.6, 4.4) | workbench foot `[[0,−0.6,0.8],[0,0.6,0.8]]` (long axis z) |
| tower | (4.2, −9.7) | north-gate mirador, foot r 1.3 (pocket against the wall); `towerCorner = tower`, `towerCornerPad = pads.tower` (no relocation in the city) |
| shelter | (−8.8, −8.6) | dormitory; foot `[[−1.8,0,1.2],[0,0,1.2],[1.8,0,1.2]]`; **max height 3.6** at every aspect |
| chest | (−3.4, 3.6) | depot (reserve), foot r 0.9; reserve zone = chest + (0, 1.45); **no extra solid at any aspect** |
| northGate | (0, −11) | |
| fields | (−37.8, 4.0), (−32.4, 4.0), (−27.0, 4.0) | greenhouses 4.4 × 3.0, Bed kind `tomato` |
| mill / millIn / millOut | (−30.6, −6.0) ×3 | unused in the city (inert placeholders at the helipad centre) |
| farmhouse | (−43.6, −7.2) | ER pavilion, foot `[[−1.6,0,1.7],[1.6,0,1.7]]`, ≤ 3.2 m |
| farmGate | (−44, 11) | hospital yard south gate |
| stationGate | (24, 19) | |
| pumps / canopy | (31.0, 8.4), (34.4, 8.4) / (32.7, 8.4) | station fuel pumps (existing `Pump`); canopy posts at canopy ± 3 |
| shop / quarry | (44.0, 9.0) / (40.0, −27.0) | unused by city code (valley world only) |
| quarryShed | (34.0, −15.8) | demolition-site shed, foot r 1.3 |
| rocks | `[]` | rubble nodes live in `CP.salvage` |
| foundry / foundryIn / foundryOut | (29.2, 28.8) / (26.4, 26.2) / (32.0, 26.2) | auto-centre forge, foot `[[−0.9,0,1.1],[0.9,0,1.1]]` |
| brickworks / brickIn / brickOut | (37.6, −4.6) / (34.8, −1.4) / (40.4, −1.4) | concrete plant, foot `[[−1,0,1.1],[1,0,1.1],[0,−2.2,0.9]]` (silo north) |
| radio | (−11.4, −16.4) | radio truck in the Rue Haute, foot `[[−1.2,0,1.1],[1.2,0,1.1]]`, body ≤ 3.2 m, mast thin |
| dock / fishSpot | (−9.4, 29.2) / (−9.4, 30.5) | pumping station on the quay; stand still at fishSpot to pump (dockWalls follow L.dock) |
| bus / busPad | (16.4, 16.6) / (16.4, 13.4) | your wrecked pickup (foot `[[−1.8,0,1.1],[0,0,1.1],[1.8,0,1.1]]`, faces west) and its pad |
| forest | `{ minX 0, maxX 0, minZ 0, maxZ 0 }` | no forest in the city (`plantForest` is not called) |
| scrap | `[]` | wrecks are `CP.salvage` nodes |
| corners | towerNE (19.6, −1.8), towerNW (−19.6, −4.4), towerSW (−19.6, 6.8) | enclosure miradors at lv 3, foot r 1.2, astride the east/west walls |
| towerPads | towerNE (17.0, −2.0), towerNW (−13.8, −1.6), towerSW (−13.8, 10.4) | |
| ext | armory (16.2, −8.6) pad (14.6, −5.6); house1 (16.6, −4.9) pad (14.4, −0.8); house2 (16.2, 2.6) pad (13.8, 5.0); infirmary (−16.2, −8.6) pad (−14.4, −5.6); house3 (−16.6, −4.9) pad (−16.2, −1.6); house4 (−16.2, 4.6) pad (−14.0, 1.9); warehouse (−40.0, −1.4) pad (−44.0, 0.6) | command post (foot `[[−1,0,1.2],[1,0,1.2]]`), tents (foot r 1.3, ≤ 4.5 m), quarantine tent (as command post), logistics hangar **in the hospital yard** (foot `[[−1.3,0,1.4],[1.3,0,1.4]]`, ≤ 4.5 m). Collisions are these `CP.foot` circles, never one circle of radius `EXT.r` (§2.6) |
| campPad | (2.9, −0.4) | 🏰 camp level pad |
| campSizes | unchanged | |
| bed1Repair | (4.2, 6.4) | |
| farmWallPad | (−35.6, 13.6) | hospital fence works |
| farmTowers | farmTowerSE (−48.4, 6.4) pad (−45.6, 6.0); farmTowerNW (−48.4, −4.0) pad (−45.8, −3.2) | hospital miradors astride the yard's west fence |
| huntRest | (13.8, −10.2), (18.4, −10.4), (13.8, −3.4) | soldiers by day, near the command post |
| upPads | bed1 (4.2, 6.4), sawmill (−8.0, −0.9), stall (−11.0, 7.2) | |
| spots.cache | (−19.6, −17.6), (21.2, −14.6), (−1.8, −29.6), (16.0, −33.0), (−16.0, −33.4), (36.0, −12.4), (−40.6, 16.0), (6.0, 27.8), (−24.8, −9.0, farm), (49.0, 25.8, station) | military crates (existing `Cache`); every event spot (cache refill, drop, rescue) goes through the reachability predicate of I3a step 6 |
| spots.drop | (−25.6, 15.6), (−4.0, −16.4), (0.0, −23.2), (21.0, −36.0), (31.6, −1.6), (10.4, 27.6) | random airdrops (predicate of I3a step 6) |
| spots.rescue | (32.4, −8.6), (−21.2, −13.4), (14.6, 27.8), (−31.0, 27.8), (−35.2, −3.0, farm), (36.0, 28.4, station) | a rescue whose spot fails the predicate falls back to the nearest valid spot |

`L.pads` (valley key set; city values):

| Key | Value | Key | Value | Key | Value |
|---|---|---|---|---|---|
| bed2 | (7.1, 4.4) | bed3 | (7.1, 8.8) | bed4 | (10.0, 1.9) |
| gate | (0, −9.6) (north jam stand) | bench | (−8.6, 4.4) | sawmill | (−8.0, −0.9) |
| tower | (4.4, −6.4) | kitchen | (6.2, 1.1) | shelter | (−4.4, −7.6) |
| farmer | (4.0, 13.0) | lumber | (7.0, 13.0) | cashier | (10.0, 13.0) |
| porter | (13.0, 13.0) | scav | (4.0, 13.0) | fisher | (7.0, 13.0) |
| westRoad | (−44.0, 13.4) (unused: jam) | eastRoad | (21.8, 18.0) (unused: jam) | mill | (−30.6, −1.4) (unused) |
| field1 | (−37.8, 7.6) | field2 | (−32.4, 7.6) | field3 | (−27.0, 7.6) |
| dock | (−9.4, 27.4) | quarry | (31.6, −12.6) | foundry | (29.2, 23.8) |
| brickworks | (37.6, 0.4) | radio | (−11.4, −13.6) | | |

Recruit pads share checkpoint spots by design: Aïcha (farmer) then Sam (scav) on spot 0; Hugo (lumber)
then Léa (fisher) on spot 1 (the first of each pair is a required earlier objective, so they never
coexist).

### 1.5 `CP` — city-only plan data (`src/city/plan.ts`)

```text
waterIn        (11.2, −3.2)       canteen water pile
crewHome       (−11.8, −5.8)      helpers idle point and spawn (valley: shelter + (−3.2, 2.4))
mercRest       (6.0, −7.6)        Nordine's night spot (valley MERC_REST = campfire + (−2.8, 1.4))
farmPost       (−34.0, −1.2)      default soldier post in the hospital yard (valley hard-codes (−32.8, 1.5))
checkpoint     spots [(4,13), (7,13), (10,13), (13,13)], family (−0.8, 15.0), guerite (−4.0, 13.5) r 0.7 h ≤ 1.6
               waiting figures stand at spot + (0, 1.0) facing north (M6 Checkpoint, instanced)
caravan        cart (−20.6, 16.8) r 1.0, zone (−18.2, 16.0)        (valley Caravan is hard-coded (−7.5, 23.2))
generator      (11.9, −9.5) r 0.9 (pocket)    tank pile (11.6, −6.6)  (pad power = tank spot: pad before, pile after)
helipad        { x −30.6, z −6.0, r 3.2 } flat, walkable; windsock (−26.2, −9.6) r 0.25
pads           power (11.6, −6.6), helipad (−30.6, −1.4), family (−0.8, 15.0)
ext2           house5 (16.2, 7.6) pad (14.0, 10.0); house6 (−16.2, 8.6) pad (−13.6, 7.0)
up             full city UP_AT table: bed1 (4.2,6.4), bed2 (7.1,4.4), bed3 (7.1,8.8), bed4 (10.0,1.9),
               field1..3 = pads, sawmill (−8.0,−0.9) = pad, kitchen (6.2,1.1) = pad, shelter (−4.4,−7.6),
               stall (−11.0,7.2), quarry/foundry/dock/brickworks = pads, power (10.3,−9.8) (NOT the tank pile),
               helipad (−30.6,−1.4), tower (4.4,−6.4), houses/towers = their ext/tower pads, farm towers = their pads.
               Rule: an ⬆️ zone (r 1.0) is ≥ 2.3 m from every pile and ≥ 2.4 m from every other pad (check.mjs)
lights (pools) N (0,−7) r 7.5 camp≥1; S (0,7) r 7.5 ≥1; E (9,0) r 7 ≥1; W (−9,0) r 7 ≥1; E2 (16,0) r 6.5 ≥2; W2 (−16,0) r 6.5 ≥3
masts          (−12.2,−10.2), (−12.4,9.6), (12.2,−0.6), (12.2,10.3) each r 0.5 (pocket), lamp head at 5.5 m
roadBlocks     [{ x 16.4, z 16.6, hw 2.8, hd 1.2 }, { x −20.6, z 16.8, hw 1.6, hd 1.0 }]   (valley: bus + L.scrap[0])
blocks         CITY_BLOCKS of design/impl-ville/blocks.mjs
store          { x0 39.5, x1 49.5, z0 5.5, z1 12.5 }: the supermarket is a closed box outside navigation;
               nothing interactive, no stand and no node inside (check.mjs rule 6b)
anchors        decor obstacles allowed in/near the camp: waterCubes (12.4,−4.8) r 0.6; bagsN (−4.0,−10.3) r 0.6;
               bagsS (−3.4,9.9) r 0.6; toilets (33.6,4.0) [[−0.6,0,0.75],[0.6,0,0.75]]
decor          depot: towTruck (29.6,−6.6) [[−1.4,−0.3,1.2],[1.4,0.3,1.2]] ry 0.25; burnt armyTruck (46.6,1.8);
               impound rows unchanged (x 42..51, z −8.8/−4.4); 0.22 burntBus kept at (−30, 22.8) ry 0.04
               (5 circles r 1.25 at dx −4..4: tow slots and wreck2 keep clear of it). Remove from 0.22: ruinBlock,
               radio pylon, ER ambulance (−36,−8.4), medical tent (−45.4,−3.6), stretchers, ALL supermarket carts
               (3) and drums (2), the tyre stack (47.6, 29.4), loading-dock crates (47.4/48.6, 27.6), the fallen-pole
               decor (now salvage nodes), the three static manhole lids of `expressway()` (−9,16.8), (11,17.2),
               (−30,16) (M5 owns the lids)
foot           footprints of every city building id (values in the §1.4 tables); the ONLY collision source for
               city buildings, extensions and towers (applyCampLevel pushes CP.foot[e.id], I1 step 12)
reach          per-structure attack/repair reach = max over CP.foot circles of (hypot(dx, dz) + r) + 0.6
               (dormitory 3.6, workshop 2.5, canteen 2.2, bench 2.0, mirador 1.9)
```

Stands (`stand: P2` on every `NodeDef` and every `JamCar`) are where the player and the helpers go:
objective targets, `nearestNode`, helper `go()`, `cityReach` and `cityProg` all use the stand, never the
node centre. Interaction stays radius-based from the node centre (`SALVAGE.radius`, jam 3.2). A stand is
≥ 0.45 m from every solid (own foot included), ≥ 0.6 m outside every `BLOCKS` box, in the node's region,
and within `radius − 0.2` of the centre (check.mjs rule 10).

Salvage nodes (`CP.salvage`, `NodeDef`; regen and yields in §3.3). Each entry: id (x, z, ry) → stand.

| Kind | nodes | foot |
|---|---|---|
| wreck | wreck1 (−6.8, 21.4, π) → (−6.8, 19.9); wreck2 (−22.2, 21.4, π) → (−22.2, 19.9); wreck3 (−37.6, 21.6, π) → (−37.6, 19.9); wreck4 (15.2, 21.4, π) → (15.2, 19.9); wreck5 (40.6, 22.6, 0.4) station → (39.9, 21.4); wreck6 (44.8, 17.6, 1.2) station → (43.6, 17.1) | `[[−1.1,0,0.95],[1.1,0,0.95]]` rotated by ry; wreck1–4 lean on the median barrier inside the jam block (wreck2 moved 1.2 m east of 0.22's burnt bus) and are worked from the corridor |
| tank | tank1 (−16.6, 21.4) → (−16.6, 19.9); tank2 (10.6, 21.4) → (10.6, 19.9); tank3 (−44.4, 21.4) → (−44.4, 19.9); tank4 (35.6, 21.6) station → (34.2, 21.2) | r 0.8 |
| pole | pole1 (−14.8, 14.8, 0.1); pole2 (21.0, 12.2, π/2); pole7 (−3.4, 16.4, 1.4); pole8 (−3.0, 27.6, 0.2) quay; pole9 (−21.0, 10.0, π/2); pole3 (−17.6, −15.6, 0.35) rueHaute; pole4 (13.8, −16.2, −0.45) rueHaute; pole5 (−1.8, −26.6, 1.25) centre; pole6 (2.2, −40.0, 1.6) centre — stand = centre | none (lying pole); poles 1, 2, 7, 8, 9 are open from the start (5 early poles) |
| pallet | pallet1 (−17.6, 12.8) → (−16.0, 13.0); pallet5 (−26.0, 14.0) → (−24.4, 14.0); pallet2 (31.0, 2.4) → (29.5, 3.0); pallet3 (47.4, 28.6) station → (45.9, 28.0); pallet4 (12.6, −33.0) centre → (12.2, −31.5) | r 0.9 |
| shelf | shelf1 (39.6, 14.4, 0) → (38.5, 15.5); shelf2 (42.6, 15.4, 0) → (41.5, 16.5); shelf3 (45.6, 14.4, 0) → (44.5, 13.3) — overturned racks dragged onto the parvis (the store is a closed box, §1.5 `store`), station | `[[−0.6,0,0.45],[0.6,0,0.45]]` |
| rubble | rubble1 (38.4, −20.2) → (36.8, −19.0); rubble2 (44.4, −21.6) → (42.8, −20.4); rubble3 (40.0, −27.4) → (38.4, −26.2); rubble4 (46.4, −30.6) → (44.8, −29.4); rubble5 (37.0, −33.6) → (35.8, −32.0) — echangeur | r 1.3 |

Jams (`CP.jams`, `JamDef`): 8 hits per car (truck 10), +3 🔩 when a car breaks loose, towed in 2 s. The
hit test is the distance from the player to the car anchor ≤ 3.2. Each car: anchor → tow, and its stand.

| id | opens | cars `(x, z, ry, model) → tow (x, z, ry)` · stand |
|---|---|---|
| north | `gate` | truck lying on its side (0, −12.6, 0) foot `[[−1.4,0,1.15],[1.4,0,1.15]]` → (9.6, −13.6, 0.15) · stand (0, −9.6) = `L.pads.gate`, **inside** the camp: the truck is hammered through the closed gate (3.0 m from the anchor) |
| hospital | `westRoad` | van (−44.0, 15.8, 1.4) → (−38.2, 25.4, 0.05) · (−42.7, 16.0); ambulance (−41.8, 13.2, −0.2) → (−43.2, 24.2, −0.1) · (−41.8, 14.7); ambulance (−46.4, 13.0, 0.25) → (−48.6, 24.0, 0.1) · (−45.9, 14.3) |
| market | `eastRoad` | sedan (21.0, 16.2, 0.5) → (18.0, 23.8, 0.2) · (19.6, 15.1); hatch (22.6, 17.8, −0.6) → (14.0, 24.0, −0.1) · (20.4, 17.8); van (21.2, 19.6, 0.3) → (20.4, 25.4, 0.1) · (19.6, 19.2); sedan (22.8, 21.6, 1.2) → (11.0, 23.6, 0.3) · (22.8, 20.0) |

Jam cars foot r 1.0 (market) / `[[−1.1,0,0.95],[1.1,0,0.95]]` rotated by ry (hospital; the van and the
second ambulance touch, a crash). A car's solids move with it to the tow slot. Tow targets are reserved
slots inside the south-lane jam block (clear of wrecks, tanks and the burnt bus): the instanced lane
generator in `city/world.ts` skips cars within 3 m of every tow target, wreck and tank. Cars are listed
from the approach side inward: `jamTarget(id)` returns the stand of the **first remaining car in list
order** (market car 4's stand is only reachable once car 3 is towed; hospital ambulance 1's once the
van is gone). The player may hit any car in reach; Sam (I2) follows the same order.

Loot sites (`CP.loot`, `LootDef`; stand = where the player stands, door = the roll-up shutter):

| id | name (label) | stand | door (x, z, ry, w) | floors | table (weights) | sector / zone |
|---|---|---|---|---|---|---|
| supply | Tente de ravitaillement | (−6.4, 2.4) | none (collapsed tent at (−6.4, 2.6)) | 1 | cans 100 (first search: always 5 🥫) | — |
| pharmacy | Pharmacie | (−8.0, −18.3) | (−8.0, −20.0, 0, 2.4) | 3 | meds 50, cans 30, water 20 | rueHaute |
| laundry | Laverie | (−15.0, −18.3) | (−15.0, −20.0, 0, 2.4) | 3 | plank 40, cans 30, wire 30 | rueHaute |
| hardware | Quincaillerie | (9.0, −18.3) | (9.0, −20.0, 0, 2.4) | 2 | wire 40, scrap 35, plank 25 | rueHaute |
| offices | Bureaux | (15.4, −18.3) | (15.4, −20.0, 0, 2.4) | 4 | wire 30, scrap 30, cans 30, coins 10 | rueHaute |
| hall | Immeuble de l’avenue | (10.0, −34.4) | (10.0, −36.0, 0, 3.0) | 5 | cans 35, meds 25, plank 25, coins 13, gem 2 | centre |
| hosp | Pharmacie de l’hôpital | (−39.6, −7.2) | (−41.1, −7.2, π/2, 1.6) | 2 | meds 70, water 30 | zone farm |
| stock | Stock du supermarché | (48.0, 13.8) | (48.0, 12.5, 0, 2.0) | 2 | cans 60, water 20, fuel 20 | zone station |

Sectors (`CP.sectors`, `SectorDef`):

| id | name | rects (x0, x1, z0, z1) | walkers | homes | checkpoint pad / cost | from (objective) | neighbours |
|---|---|---|---|---|---|---|---|
| rueHaute | Rue Haute | (−24, 23, −19.6, −11.6) | 4 | (−16,−15.6), (−5,−17.2), (6,−17.4), (18,−16.4) | (3.6, −15.0) / 1 650 🪙, 12 ⛓️, 10 🪚 | 22 | camp |
| centre | Centre | (−19, 19, −36.4, −29.6), (−3.4, 3.4, −46, −19.6), (−19, −4, −46, −36.4) | 5 | (−12,−33), (10,−32.6), (0,−24), (0,−42), (−12,−42) | (0, −33.0) / 2 600 🪙, 16 ⛓️, 14 🪚 | 24 | rueHaute |
| echangeur | Échangeur | (19, 23, −46, −11.6), (23, 29, −46, −21), (29, 53, −46, −11.6) | 5 | (21,−30), (26,−28), (36,−24), (44,−27), (36,−38.6) | (21.0, −26.0) / 4 200 🪙, 20 ⛓️, 20 🪚 | 40 | rueHaute |

Barricades shown when green (low sandbags + jersey barriers, no collision): rueHaute (−22.8,−15.6, π/2,
6), (21.6,−15.6, π/2, 6); centre (0,−45.4, 0, 5), (−18.6,−33, π/2, 5), (18.6,−33, π/2, 5); echangeur
(21,−45.4, 0, 4), (40,−45.4, 0, 10).

Ruin lots (`CP.lots`, `LotDef`): east rect (13.4, 18.6, −10.6, 10.6), spots (20.6,−6.0), (20.6,0.0),
(20.6,6.0), 40 hits, from 30; west rect (−18.6, −13.4, −10.6, 10.6), spots (−20.6,−8.6), (−20.6,6.0),
(−16.0,−0.4), 50 hits, from 37. Yields per hit: stone 60, wire 20, plank 20. The west ruins keep the
W-gate passage |z| < 3.4 free.

Horde mouths (`CP.mouths`, `MouthDef`) and seals (`CP.seals`, `SealDef`):

| id | group | (x, z) r | opens | lid | bypass noSpawn | seal |
|---|---|---|---|---|---|---|
| ramp | ramp | (26, −10.2) 1.4 | night 1 | no | no | never |
| sewerW / sewerE / sewerFar | sewers | (−12.6, 16.8), (9.6, 17.0), (−30, 16.0) 0.5 | night 3 | yes | yes | « Lester les plaques d’égout » 🕳️ pad (2.6, 17.6), 2 300 🪙, 20 🔩, 10 ⛓️, after 27 |
| er | er | (−36, −10.2) 0.5, **inside** the yard, between the ER canopy posts | when `westRoad` is built | no | yes | « Condamner les urgences » 🚑 pad (−35.4, −7.6), 3 800 🪙, 25 ⛓️, 20 🪚, after 33 |
| metro | metro | (−5.8, −36.0) 0.5 | night 7 | yes | no | « Murer la bouche de métro » 🚇 pad (−9.4, −34.0), 6 200 🪙, 30 🧱, after 45 |
| quay | quay | (−18, 28.4) 0.5 | night 10 | yes | yes | « Barricader l’escalier du quai » 🌊 pad (−14.8, 27.6), 3 100 🪙, 20 🪚, 15 ⛓️, after 14 |
| west | west | (−50, 17.4) 2.4 | night 12 | no | no | never |

sewerW sits 2.5 m west of the stall's queue (lane x −10.1 ends at z 16.3), 1.6 m from the out lane. Seal
visuals (sewer ballast blocks, metro fence, quay planks, ER barricade) are non-colliding and ≤ 0.6 m.
Every mouth is ≥ 0.6 m from any wall (enclosures, blocks, store) and solid (check.mjs rule 11).

### 1.6 Overlap self-check (run it, keep it green)

`design/impl-ville/check.mjs` verifies on `plan.mjs` (solids rotated by the object's `ry`):

1. obstacle–obstacle gaps (≥ 0.9 m inside the camp except declared pockets, ≥ 0.15 m elsewhere);
2. every zone (pad r 1.45, upgrade arrow r 1.0, pile r 1.35, loot r 1.3, drop r 1.7, rescue r 1.8,
   stands r 0.45) off obstacles and planters;
3. active zones not overlapping each other (declared same-spot / never-together pairs excepted): this
   includes every distinct ⬆️ zone of `CP.up` (`up:bed1`, `up:stall`, `up:power`; the others share
   their pad's spot, declared `same`) against every pile;
4. gate corridors and walkways free (N/S gates, N–S walkway x ±1.6, W gate at lv 1 and lv 3, W walkway
   z ±1.4, hospital E and S gates, station gate, quay gap);
5. no obstacle within r + 0.6 of any nav corner node (every camp size, farm, station, BLOCKS);
6. nothing in a BLOCK except declared wrecks, tanks, tow slots and the burnt bus; 6b nothing (object,
   stand) in the closed supermarket box;
7. region membership; repair walkway (≥ 0.9 m) between non-pocket obstacles and the camp walls;
8. the valley same-role 2 m rule; 9. R3 heights south of the camp;
10. stands of nodes and jam cars: ≥ 0.45 m from every solid, ≥ 0.6 m outside BLOCKS, within
    `radius − 0.2` of the centre; every zone ≥ 0.6 m outside BLOCKS;
11. horde mouths ≥ 0.6 m from every wall (enclosures at every size, BLOCK edges, store) and solid;
12. fence repair: for every wall section at camp lv 1, 2, 3 and 4 (generated like `Palisade`: runs cut
    every ≈ 2.6 m, gates and the stall left out), a free point exists on the inner side at 0.9–1.5 m
    from the section (along it, or up to 0.8 m beyond its ends), free = 0.45 m from the solids and
    planters present at that level. This is exactly the rule of `repairStand()` (M1 `src/city/geom.ts`).

`check2.mjs` verifies R1 for every interactive zone, with the height caps of §3.2 (stall 1.6 opaque,
planters 1.8, greenhouses 4.0, bench 1.8, generator 3.0, pumping station 1.8 opaque, helipad 0.6).
Result on this document's coordinates: `plan OK` and `R1 OK` (279 objects, 157 circles, 8 boxes, 52 nav
nodes). The checker was mutation-tested on the review's defects (er mouth in the slot, ⬆️ on the fuel
pile, wreck stand in the block, shelf inside the store): each one is reported.

Package M1 ports these checks to `tools/city-plan-check.ts`, reading the real `src/city/plan.ts` (and
the decor solids exported by `src/city/camp.ts` when present) and using `src/city/geom.ts` for rule 12,
runnable with
`npx esbuild tools/city-plan-check.ts --bundle --platform=node --outfile=/tmp/cpc.mjs && node /tmp/cpc.mjs`.
Any later change of a city coordinate must keep it green.

---

## 2. Content architecture

### 2.1 Selection pattern

- New pure-data files: `src/city/types.ts` (shared types, §3.0), `src/city/plan.ts` (`cityPlan()`,
  `CP`), `src/content/city.ts` (all city tables and factories). They import **types only** from
  existing modules (`import type`), never values from `main.ts`, `progress.ts`, `blevels.ts`,
  `meta.ts` (no import cycle; `layout.ts` imports `plan.ts`).
- Valley tables stay where they are, byte-identical. A shared module exports
  `X = LEVEL === 'ville' ? CITY_X as … : VALLEY_X` where `VALLEY_X` is the former literal renamed (or
  the literal left in place inside the ternary). Functions become `if (CITY) return cityF(...);`
  followed by the untouched valley body.
- Module packages cannot see the new `ItemType` members, `Stats` keys, `UpId`, `BId` before I1, so
  `content/city.ts` uses local types (`CityItem`, `CityCost`, string stat keys) that become assignable
  once I1 widens the shared types. I1 adds the narrowing casts at the selection sites only.
- `main.ts` grows only by selection lines and calls into city glue. From I2 on, city runtime glue lives
  in a new `src/city/game.ts` (created by I2) behind a `CityHost` interface, so main.ts receives hooks,
  not systems.

### 2.2 Tables switched per map (where, by whom)

| Table / behaviour | Valley location | City source | Switched in |
|---|---|---|---|
| Plan (`CAMP…L`), `BLOCKS`, `SPAWNS`, `offLimits`, `placeText` words | layout.ts | `cityPlan()`, `CP.blocks`, mouths (I3a), `CITY_WORDS` revised (§2.9) | I1 |
| `ItemType`, `ITEMS` (names, icons, prices), `itemMesh` builders | items.ts | `CITY_ITEMS` (content), `CITY_ITEM_BUILD` (city/items.ts, M6) | I1 |
| `PADS`, `CYCLE_FROM` (7 both), `UPGRADES`, `Stats` keys, save key, `freshSave`, `CitySave` | progress.ts | `CITY_PADS`, `CITY_UPGRADES`, `CITY_START` | I1 |
| `BDEFS`, `STAGES`, `bCost`, `needOf`, `bonusText`, `BId`/`Kind` unions | blevels.ts | `CITY_BLEVELS` | I1 |
| `QUESTS`, `CREW`, `RADIO` (LEVELS, BOOSTS, CONTRACTS, OUTFITS, WEAPONS shared) | meta.ts | `CITY_QUESTS`, `CITY_CREW`, `CITY_RADIO` | I1 |
| `HUNTERS`, `MERC`, `HUNTER_COST` (+ meds), `HUNTER_LV` | hunters.ts | `CITY_SOLDIERS`, `CITY_MERC`, `CITY_HUNT_COST`, `[2,3,4]` | I1 (data), I4 (meds payment, helmet) |
| `TIERS` items (wire, mesh, stone, stone, brick, metal), `TierItem` → `ItemType` | palisade.ts / city/fence.ts | `CITY_WALLS` | I1 |
| `BIN_TYPES`, `ROAD_BLOCKS`, Reserve label/model, Converter 2nd pile, `Market.spawnMul` | stations.ts | `CITY_BIN_TYPES`, `CP.roadBlocks`, `'Dépôt'`, M2 depot chest | I1 (bins, road, label), I2 (2nd pile), I3b (spawnMul) |
| Caravan position and cart model | events.ts | `CP.caravan`, `cityCaravanCart()` (M6) via an optional model factory | I1 |
| Faucon helipad drop | events.ts (`Airdrop`, unchanged) | a second `Airdrop` instance pre-created at startup in the city, own landing handler | I4 |
| Bed deco (planters, greenhouses) | resources.ts | `cityBedDeco` (M2) via optional hook | I1 |
| OBJECTIVES, CAMP_LEVELS, REPAIR, STRUCT_HP, NAMES, DONE, MILESTONES, EXT_DEFS costs/models/solids, CORNER_COST, FARM_WALL, FARM_TOWER_COST, WALL_COSTS + needs, RES_ORDER, MATERIALS, `portable`, `productsList`, UP_AT, applyLook make table, HOUSE_TONE, HOUSED, `houses()` ids, ROLE texts, hint/toast texts, B/RUINS/SOLIDS, `busSolids`, `siteOf` reach, `MERC_REST`, `nearestRepair`, the saw stat, trees/scraps/rocks | main.ts | `content/city.ts` + `city/buildings.ts` (M2) + plan + `city/geom.ts` | I1 |
| Offline simulation | offline.ts (untouched) | new `src/city/offline.ts` | I2 |
| Helper looks, tools, city jobs | helpers.ts | M6 looks + `ctx.nodes` hook | I2 |
| Zombie shirts, kinds, mouths, walkers, ambush, slow factor | zombies.ts | `CITY_SHIRTS`, M5 | I3a |
| Player tools pliers/siphon/sledge | player.ts | | I2 |
| Helmet `hatStyle 3` | humans.ts | | I4 |

### 2.3 Items (city)

Append to `ItemType`, in this order, after `brick`: `'wire' | 'mesh' | 'cans' | 'water' | 'meds'`
(valley `Object.keys(ITEMS)` order of existing keys unchanged). City `ITEMS` (valley `ITEMS` unchanged):

| id | name | icon | price | h | | id | name | icon | price | h |
|---|---|---|---|---|---|---|---|---|---|---|
| wire | Fil de fer | ➰ | 0 | 0.14 | | soup | Ration chaude | 🍲 | 16 | 0.22 |
| mesh | Grillage | ⛓️ | 0 | 0.2 | | stone | Gravats | 🪨 | 3 | 0.24 |
| cans | Conserves | 🥫 | 6 | 0.2 | | brick | Parpaings | 🧱 | 0 | 0.22 |
| water | Eau potable | 💧 | 6 | 0.3 | | metal | Acier | ⚙️ | 18 | 0.16 |
| meds | Médicaments | 💊 | 0 | 0.16 | | scrap, fuel, plank, carrot, tomato | as valley | | 5, 10, 7, 2, 4 | |

log, wheat, bread, fish keep their valley entries (never produced in the city). City meshes: M6.

City lists: `CITY_BIN_TYPES = ['carrot','tomato','cans','water','soup','plank','scrap','stone','metal','fuel']`;
`CITY_RES_ORDER = ['wire','mesh','plank','scrap','stone','brick','metal','fuel','water','cans','carrot','tomato','soup','meds']`;
`CITY_MATERIALS = ['wire','mesh','plank','scrap','stone','brick','metal','fuel']`;
porter takes from the depot (`portable`): carrot, tomato, cans, water, wire, scrap, fuel, stone, plank,
soup, and only if `sellable` or routed to a machine (never mesh, brick, metal, meds).
`cityProducts(built, stat)`: `['cans','carrot']`, then scrap (stat scrap > 0), plank (stat planks > 0),
water (dock), tomato (bed3), soup (kitchen), fuel (stat fuel > 0), stone (quarry), metal (foundry).
Cache / airdrop loot pool: scrap, plank, wire, cans, scrap, + fuel when `eastOpen`, + meds 1/8.

### 2.4 Economy machines (city)

| Converter | in | per output | product | period | 2nd pile |
|---|---|---|---|---|---|
| saw (wire workshop) | `['wire']` | 2 | mesh | 1.8 s | — |
| cook (canteen) | `['carrot','tomato','cans']` | 1 | soup | 2.4 s | `{ at: CP.waterIn, accepts: ['water'] }` (1 per output) |
| forge (auto-centre) | `['scrap']` | 2 | metal | 3.2 s | — |
| brick (concrete plant) | `['stone']` | 1 | brick | 2.6 s | — |
| mill | unused in the city (never built) | | | | |

Pumping: stand still at `L.fishSpot` once `dock` is built → 1 💧 every `1.6 / fishOf(lv)` s (×1.5 by day
while the generator runs, burning 1 ⛽ per 120 s of pumping). Léa (fisher job) pumps the same way.

### 2.5 Fence tiers `CITY_WALLS` (bench, « Matériaux » card)

| Tier | name | icon | repair item | mul | cost to reach | needs |
|---|---|---|---|---|---|---|
| 1 | Grillage de chantier | 🚧 | wire | 1 | start | — |
| 2 | Grillage barbelé | ⛓️ | mesh | 1.8 | 950 🪙, 40 ⛓️ | sawmill (wire workshop) |
| 3 | Sacs de gravats | 🪨 | stone | 3 | 4 700 🪙, 150 🪨 | quarry |
| 4 | Gabions | 🧺 | stone | 3.6 | 7 300 🪙, 120 🪨, 40 ⛓️ | quarry |
| 5 | Murs en T | 🧱 | brick | 4.2 | 12 500 🪙, 120 🧱, 20 ⚙️ | brickworks and foundry |
| 6 | Rempart d’acier | ⚙️ | metal | 6 | 21 000 🪙, 80 ⚙️ | foundry |

Card title `Clôture : <name>`, desc `Actuelle : … · solidité ×…, se répare en <icon>`, why texts
`Il faut l’atelier de grillage` / `Il faut le chantier de démolition` / `Il faut la centrale à béton et
la fonderie` / `Il faut la fonderie`. Visual looks stay in `city/fence.ts` (`cityWallStates(…, tier)`).

### 2.6 Camp levels, extensions, towers, hospital fence (city)

`CITY_CAMP_LEVELS` (indexes 0..5 as valley):

| lv | cost | title | done | pad shown when |
|---|---|---|---|---|
| 2 | 5 200 🪙, 30 🪚, 30 ⛓️ | Refuge niv. 2 : camp de réfugiés (est) | Le Refuge s’agrandit ! Chantiers : poste de commandement, 2 tentes | lot east cleared |
| 3 | 8 600 🪙, 50 🪚, 30 🔩, 20 🍲 | Refuge niv. 3 : zone de regroupement (ouest) | Le Refuge s’agrandit ! Chantiers : tente de quarantaine, 2 tentes, 3 miradors | lot west cleared |
| 4 | 10 500 🪙, 80 🪨, 25 ⚙️ | Refuge niv. 4 : base avancée | Base avancée : enceinte renforcée ! Chantiers : hangar logistique, 2 tentes | obj ≥ 48 |
| 5 | 31 000 🪙, 150 🧱, 40 ⚙️ | Refuge niv. 5 : zone verte (avec l’hôpital) | Zone verte : le Refuge et l’hôpital ne font plus qu’un, derrière une seule enceinte | farmLv ≥ 1 |

Extensions (`EXT_DEFS` city, same mechanics; order armory, house1, house2, infirmary, house3, house4,
warehouse, house5, house6; build-site seeds 900 + i):

| id | name | icon | lv | r | cost |
|---|---|---|---|---|---|
| armory | le poste de commandement | 🪖 | 2 | 1.9 | 3 200 🪙, 12 🔩, 15 ⛓️ |
| house1, house2 | une tente | ⛺ | 2 | 1.7 | 1 900 🪙, 14 🪚, 6 ⛓️ |
| infirmary | la tente de quarantaine | ⚕️ | 3 | 2.0 | 4 800 🪙, 12 ⛓️, 6 💊 |
| house3, house4 | une tente | ⛺ | 3 | 1.7 | 3 100 🪙, 20 🪚, 10 🔩 |
| warehouse | le hangar logistique | 🏬 | 4 | 2.2 | 8 400 🪙, 40 🪨, 10 ⚙️ |
| house5, house6 | une tente | ⛺ | 4 | 1.7 | 4 000 🪙, 20 🪚, 10 🧱 |

`EXT.r` is only the build-site visual size (`buildSite` radius). The collision of an extension is its
`CP.foot` circles: in the city, `applyCampLevel` (main.ts L1041) pushes `CP.foot[e.id]` translated to
the extension anchor instead of `{ x: e.x, z: e.z, r: e.r }`; `tools/city-plan-check.ts` reads the same
table. With one circle of radius `r` the strips fail (armory/house1 0.12 m, infirmary/house3 0.02 m,
house3/towerNW 0.14 m, walls 0.4–0.7 m, pads hidden): never do that.

Tent tones `HOUSE_TONE`: house1 0x6f7a4a, house2 0x8a8a5a, house3 0x5a6e3a, house4 0x9a8a62,
house5 0x7a7f55, house6 0x6a6a48. `houses()` counts house1..house6. `HOUSED = ['scav','fisher']` (Sam
and Léa need a free tent; Odile and Karim sleep in the dormitory). Tent occupancy (city):
`freeTents = houses() − HOUSED built − families`. Each accepted family occupies one tent for good. A
family pad may appear only while `freeTents ≥ 1 + (HOUSED not yet built)`, so the crew always keeps its
tents (Sam's and Léa's objectives can never be blocked by a family). Caps: 4 families, 16 residents.
`freeHouse()` in the city = `houses() − HOUSED built − families > 0`. The infirmary effect (+40 HP,
faster healing) is kept for the quarantine tent.

`CORNER_COST`: towerNE 7 400 🪙, 30 🪚, 20 ⛓️; towerNW 8 600 🪙, 40 🪚, 30 🔩; towerSW 12 600 🪙, 60 🪨,
20 ⛓️ (appear at lv 3). `FARM_TOWER_COST` 2 800 🪙, 15 🪚, 10 ⛓️. `CITY_FARM_WALL`:
farmLv 1 → tier 2, 3 600 🪙, 40 ⛓️, 20 🪚, icon ⛓️, title « Clôturer l’hôpital : grillage barbelé »,
done « ⛓️ La cour de l’hôpital est clôturée : grillage barbelé, portail fermé la nuit », ready
`isBuilt('field1')`; farmLv 2 → tier 3, 7 400 🪙, 100 🪨, icon 🪨, title « Hôpital : sacs de gravats »,
done « 🪨 L’enceinte de l’hôpital passe aux sacs de gravats », ready `isBuilt('quarry')`.

### 2.7 Buildings with levels (`CITY_BLEVELS`)

City `BDEFS` (ids kept so main.ts code paths work; new ids `power`, `helipad`, `house5`, `house6`; no
`mill`):

| id | kind | name | icon | base |
|---|---|---|---|---|
| bed1, bed2 | bed | Bac de carottes | 🥕 | 140 |
| bed3, bed4 | bed | Bac de tomates | 🍅 | 180 |
| field1..3 | field | Serre | 🍅 | 280 |
| sawmill | saw | Atelier de grillage | ⛓️ | 300 |
| kitchen | cook | Cantine | 🍲 | 440 |
| armory | arm | Poste de commandement | 🪖 | 950 |
| stall | stall | Comptoir du troc | 🧺 | 280 |
| reserve | res | Dépôt | 📦 | 360 |
| shelter | shel | Dortoir | ⛺ | 480 |
| quarry | quarry | Chantier de démolition | ⛏️ | 620 |
| foundry | forge | Fonderie du centre auto | 🔥 | 780 |
| dock | dock | Station de pompage | 💧 | 470 |
| house1..6 | house | Tente 1..6 | ⛺ | 420, 420, 470, 470, 500, 500 |
| brickworks | brick | Centrale à béton | 🧱 | 680 |
| tower | tower | Mirador de la porte nord | 🗼 | 640 |
| towerNE / towerNW / towerSW | tower | Mirador est / Mirador ouest / Mirador sud-ouest | 🗼 | 640 |
| farmTowerSE / farmTowerNW | tower | Mirador de l’hôpital (sud) / (nord) | 🗼 | 520 |
| power | power | Groupe électrogène | ⚡ | 500 |
| helipad | heli | Hélistation | 🚁 | 700 |

City stage names (aspect 1 → 5), from plan table 3.6 (three words changed so that no valley noun
remains: « Remorque-cantine », « Cantine en conteneur », « Mirador de tôle ondulée », « Serre verticale »):
bed « Pneus remplis de terre, Bacs de palettes, Bacs de chantier, Bacs surélevés en goutte-à-goutte,
Tunnel de culture »; field « Bâches sur arceaux, Tunnel plastique, Serre éclairée, Serre hydroponique,
Serre verticale »; saw « Pinces et établi, Treuil sous bâche, Machine à grillage, Atelier en conteneur,
Tréfilerie »; cook « Réchaud et marmite, Remorque-cantine, Tente cantine, Cantine en conteneur,
Réfectoire »; stall « Caisses retournées, Table pliante, Comptoir de sacs, Guichet en conteneur, Marché
couvert illuminé »; res « Bâche et palettes, Caisses militaires, Rayonnages, Conteneur, Conteneurs
gerbés »; shel « Tentes igloo, Tente militaire, Tente sur plancher, Préfabriqué, Préfabriqué
renforcé »; house « Bâche tendue, Tente militaire, Tente sur plancher, Module préfabriqué, Module à
étage »; arm « Caisses de munitions, Tente de commandement, Conteneur blindé, Bunker de sacs, Bunker de
béton »; dock « Seau et filtre à sable, Pompe à bras, Motopompe, Quai et pompe électrique, Station de
pompage »; quarry « Masse et brouette, Étais et palan, Mini-pelle, Concasseur, Grue de démolition »;
brick « Bétonnière à bras, Bétonnière et moules, Petite centrale, Centrale et silo, Usine de
préfabriqués »; forge « Forge de fortune, Four à gaz, Atelier de soudure, Four à induction, Aciérie »;
power « Petit groupe sur palette, Groupe sur remorque, Groupe en conteneur, Groupes jumeaux,
Micro-centrale »; heli « Dalle dégagée, Cercle et balises, Balisage lumineux, Plateforme et manche à
air, Base héliportée »; tower « Échafaudage bâché, Mirador de tôle ondulée, Mirador sur sacs de sable,
Tour en gabions, Tour blindée à projecteur ».

`cityBCost(d, next)` (coins as valley: `round(base × 1.6^(next−2) / 10) × 10`, with the city bases above, none equal to the valley base of the same id). Planks (🪚) only go into wooden things (planters, stall crates, shoring, moulds, helipad markers); canvas, containers and steel take ⛓️, ➰ or 🔩:

| next | materials |
|---|---|
| 2–4 | bed: 🪚 4(n−1); field: ➰ 4(n−1) + ⛓️ 2(n−1); saw: ➰ 6(n−1); cook/res: 🔩 5(n−1); stall: 🪚 5(n−1); shel: ⛓️ 3(n−1) + ➰ 6(n−1); arm/tower: 🔩 10(n−1) + ⛓️ 6; house: 🪚 6(n−1) + ⛓️ 2(n−1); dock: 🔩 4(n−1) + ⛓️ 2(n−1); power: 🔩 8(n−1) + ➰ 6; heli: 🪚 8(n−1) + ⛓️ 4(n−1); quarry/forge/brick: 🪚 6(n−1) |
| 5–6 | 🪨 8(n−4) (bed 6(n−4), arm 10(n−4)) + 10 of: 🪚 for bed, stall, quarry, forge, brick, heli; ⛓️ for arm, shel, house, tower, power, field; 🔩 for cook, res, saw, dock |
| 7–8 | 🧱 10(n−6) + 🔩 10 (tower 🧱 12(n−6)); arm: ⚙️ 4(n−6) + 🔩 25 |
| 9–10 | ⚙️ 5(n−8) + 💊 2(n−8) (arm ⚙️ 8(n−8) + 💊 3(n−8); bed ⚙️ 4(n−8) + 💊 2(n−8)) |

`cityNeedOf`: metal → foundry, brick → brickworks, stone → quarry, else null (lock texts: « ⛏️ Il faut
le chantier de démolition », « 🔥 Il faut la fonderie du centre auto », « 🧱 Il faut la centrale à
béton »). Bonus formulas are the valley ones per kind (`growOf`, `speedOf`, `extraOf`, `sellOf`, …);
texts change words only (« ration en plus », « grillage en plus », « parpaing en plus », « gravats qui
repoussent », « pompage +x % plus rapide · eau en plus y % »). New kinds: power « Réservoir N bidons ·
un bidon toutes les M s la nuit » with N = 12 + 2 × (stage − 1), M = 40 + 8 × (stage − 1); heli « Largage
du matin +x % (pièces et objets) » with x = 10 × (lv − 1). `capOf` unchanged.

### 2.8 The 53 city objectives (`cityObjectives(ctx)`)

`after` of each PadDef = the objective index at which its pad appears. Targets are evaluated each
frame and are **stands** (§1.5), never node or car centres; done conditions are cumulative (save.obj
only moves forward). Costs in brackets are the PadDef costs. `stat(k)` means `save.stats[k] > 0`.
`stock(t)` = carried + depot.

Act 1 does not replay the valley's first steps: after the first sale it opens on city verbs (the truck
jam, wire from a pole, the fence), and the planter comes only once there is wire; the pallets come
before the bench. No city price equals the valley price of the same role (revision 2, §7.3).

| # | icon | text | target | done |
|---|---|---|---|---|
| 0 | 🥫 | Fouille les décombres de la tente de ravitaillement (reste dans le cercle) | loot supply | stat loot |
| 1 | 🧺 | Pose les conserves sur le comptoir du troc | L.shelf | stat shelved |
| 2 | 💰 | Ramasse l’argent des ventes | L.cash | stat cashed |
| 3 | 🚚 | Démonte le camion couché devant la porte nord | `jamTarget('north')` = (0, −9.6), inside the camp | built gate (jam cleared) |
| 4 | ➰ | Arrache du fil de fer à un poteau tombé | nearest open pole (green or no sector) | stat wire |
| 5 | ➰ | Rafistole un trou du grillage | `repairStand` of the nearest damaged section (§3.1 geom) | repairs > 0 or nothing damaged |
| 6 | 🥕 | Remets un bac potager en état | pad bed2 [20] | built bed2 |
| 7 | 🪚 | Démonte une pile de palettes | nearest pallet stand | stat planks (nights start: CYCLE_FROM 7) |
| 8 | 🔧 | Répare l’établi | pad bench [90, 8 ➰] | built bench |
| 9 | ⛓️ | Remets l’atelier de grillage en marche | pad sawmill [160, 12 ➰] | built sawmill |
| 10 | ⛓️ | Tresse du grillage (fil de fer à l’atelier) | nearest open pole while `stock('wire') = 0`, else L.sawIn | stat mesh |
| 11 | 🗼 | Relève le mirador de la porte nord | pad tower [450, 10 🪚, 6 ⛓️] | built tower |
| 12 | 🍅 | Remets un bac à tomates en état | pad bed3 [260, 6 🪚] | built bed3 |
| 13 | 🔩 | Démonte une épave sur la voie express | nearest wreck stand not in station | stat scrap |
| 14 | 💧 | Répare la station de pompage du canal | pad dock [520, 8 🔩, 4 ⛓️] | built dock |
| 15 | 💧 | Pompe de l’eau au bout du quai (reste immobile) | L.fishSpot | stat water |
| 16 | 🍲 | Rouvre la cantine | pad kitchen [680, 12 🔩, 4 ⛓️] | built kitchen |
| 17 | 🍲 | Prépare des rations (vivres et eau à la cantine) | chained: no food carried and none in the depot → `ripePlanter()` (one-time hint « 🥕 Récolte le bac potager : ses carottes nourrissent la cantine »); food carried → kitchenIn; food in → waterIn (no water → L.fishSpot) | stat soup |
| 18 | ⛺ | Retends le dortoir : le poste de contrôle pourra accueillir | pad shelter [940, 10 ⛓️, 12 ➰] | built shelter |
| 19 | 👩‍🌾 | Accueille Aïcha au poste de contrôle | pad farmer [750, 6 🍲] | built farmer |
| 20 | 📦 | Récupère sa récolte au dépôt | reserve zone (crew: true) | stat chest — optional pad cashier « Odile, caissière » 👩‍💼 [1 400, 10 🍲] after 20 |
| 21 | 🧱 | Accueille Hugo, le démolisseur | pad lumber [1 200, 8 🍲] | built lumber — optional: porter « Karim, porteur » 🧔 [2 600, 12 🍲] and bed4 [1 700, 10 🪚] after 22 |
| 22 | 🧟 | Nettoie la Rue Haute | nearest walker of rueHaute; by night « 🌙 Les rôdeurs sortent au jour : tiens la nuit » at campPad; progress « (🧟 n/4) » | sector rueHaute killed ≥ 4 |
| 23 | 🚧 | Pose le checkpoint de la Rue Haute | dyn pad sec:rueHaute [1 650, 12 ⛓️, 10 🪚] | rueHaute green |
| 24 | 🏢 | Fouille un étage de la pharmacie de la Rue Haute | loot pharmacy | city.loot.pharmacy ≥ 1 |
| 25 | 📡 | Répare le camion-radio | pad radio [1 150, 15 ➰, 10 🔩] | built radio (radio messages start) |
| 26 | ⛓️ | Passe au grillage barbelé (établi) | L.benchZone | wallTier ≥ 2 |
| 27 | 🕳️ | Leste les plaques d’égout | dyn pad seal:sewers | sewers sealed |
| 28 | ⚡ | Démarre le groupe électrogène | pad power [2 500, 20 🔩, 20 ➰] | built power |
| 29 | ⛽ | Siphonne un réservoir et fais le plein du groupe | nearest tank stand if no fuel carried, else CP.tank | stat genFuel |
| 30 | 🏚️ | Démolis les ruines de l’est du Refuge | nearest east lot spot; progress « (n %) » | lot east cleared |
| 31 | 🏰 | Agrandis le Refuge vers l’est (niv. 2) | campPad | campLv ≥ 2 |
| 32 | 🧑‍🔧 | Accueille Sam, le ferrailleur | pad scav [3 200, 10 🍲, 2 💊] (house: « Sam ») | built scav — then families arrive (I3b) |
| 33 | 🚑 | Dégage les ambulances devant l’hôpital | `jamTarget('hospital')` | built westRoad (ER mouth opens) |
| 34 | 🍅 | Remets une serre en état | pad field1 [2 100, 8 🔩, 6 ⛓️] | built field1 |
| 35 | 🪖 | Soigne la sergente Inès au poste de commandement | HUNT_PAD (block « 🪖 Bâtis le poste de commandement » → ext pad while not built) [2 800, 4 💊] | soldiers ≥ 1 |
| 36 | 🍅 | Remets une deuxième serre en état | pad field2 [2 900, 12 🔩, 4 ⛓️] | built field2 |
| 37 | 🏚️ | Démolis les ruines de l’ouest du Refuge | nearest west lot spot; progress | lot west cleared |
| 38 | 🏰 | Agrandis le Refuge vers l’ouest (niv. 3) | campPad | campLv ≥ 3 |
| 39 | 🧑‍🦰 | Accueille Léa, la fontainière | pad fisher [4 800, 10 🍲, 4 💊] (house: « Léa ») | built fisher — optional field3 [3 600, 14 🔩, 8 ⛓️] after 40 |
| 40 | 🧟 | Reprends l’échangeur : rôdeurs, puis checkpoint | walkers (night text as 22) then dyn pad sec:echangeur [4 200, 20 ⛓️, 20 🪚]; progress « (🧟 n/5) » | echangeur green |
| 41 | 🚗 | Dégage le carambolage devant le supermarché | `jamTarget('market')` | built eastRoad (station, shelves, east customers) |
| 42 | ⛏️ | Ouvre le chantier de démolition | pad quarry [10 500, 30 🪚, 10 ⛓️] | built quarry |
| 43 | 🪨 | Casse des gravats à la masse | nearest rubble stand | stat stone |
| 44 | 🪨 | Monte la clôture en sacs de gravats (établi) | L.benchZone | wallTier ≥ 3 |
| 45 | 🧱 | Bâtis la centrale à béton | pad brickworks [6 400, 60 🪨, 30 🪚] | built brickworks |
| 46 | 🔥 | Restaure la fonderie du centre auto | pad foundry [8 800, 60 🪨, 30 🔩] | built foundry |
| 47 | ⚙️ | Fonds de l’acier (ferraille à la fonderie) | nearest wreck stand while `stock('scrap') = 0`, else L.foundryIn | stat metal |
| 48 | 🚁 | Remets l’hélistation en service | pad helipad [9 200, 30 🧱, 10 ⛽, 6 ⚙️] | built helipad (first drop at once) |
| 49 | 🏰 | Fais du Refuge une base avancée (niv. 4) | campPad | campLv ≥ 4 |
| 50 | 🔧 | Pick-up : moteur | pad pickup1 at busPad, site bus [14 000, 40 🔩, 10 ⚙️] | built pickup1 |
| 51 | 🛞 | Pick-up : roues et blindage | pad pickup2 [17 500, 30 ⛓️, 20 ⚙️, 20 🧱] | built pickup2 |
| 52 | ⛽ | Pick-up : plein et provisions | pad pickup3 [21 000, 20 ⛽, 20 🍲, 20 💧, 10 💊] | built pickup3 → city victory |

Price check (coins, required path): act 1 980 (valley-priced plan 985), act 2 9 790 (9 750 incl.
optional), act 3 16 950 (16 500), act 4 21 200 (21 800), act 5 54 300 (53 000), act 6 52 500 (51 500):
every act within ±5 % of the approved plan.

Objective blocks (city `objectiveBlock`): housed recruit without a free tent → « Monte une tente pour
loger <name> » at the next unbuilt reachable tent pad, else « Agrandis le Refuge (🏰) pour loger
<name> » at campPad; crew objective with a wrecked dormitory → « Répare le dortoir : sans toit, les
survivants ne travaillent plus »; objective 35 without command post → « Bâtis le poste de
commandement » at its ext pad.

`CITY_PADS` (id, name, icon, position, site, cost, after) — exactly the bracketed costs above (bed2 after
6, bench after 8, sawmill after 9, the rest as their objective index), names:
bed2 « Remettre le bac en état » 🥕; bench « Réparer l’établi » 🔧; sawmill « Remettre l’atelier de
grillage en marche » ⛓️; tower « Relever le mirador » 🗼; bed3 / bed4 « Remettre le bac à tomates en
état » 🍅; dock « Réparer la station de pompage » 💧; kitchen « Rouvrir la cantine » 🍲; shelter
« Retendre le dortoir » ⛺; farmer « Aïcha, jardinière » 👩‍🌾; cashier « Odile, caissière » 👩‍💼; lumber
« Hugo, démolisseur » 🧱; porter « Karim, porteur » 🧔; radio « Réparer le camion-radio » 📡; power
« Démarrer le groupe électrogène » ⚡; scav « Sam, ferrailleur » 🧑‍🔧; field1..3 « Remettre une serre en
état » 🍅; fisher « Léa, fontainière » 🧑‍🦰; quarry « Ouvrir le chantier de démolition » ⛏️; brickworks
« Bâtir la centrale à béton » 🧱; foundry « Restaurer la fonderie du centre auto » 🔥; helipad « Remettre
l’hélistation en service » 🚁; pickup1..3 « Pick-up : moteur » 🔧 / « Pick-up : roues et blindage » 🛞 /
« Pick-up : plein et provisions » ⛽ (all three at busPad, site bus). Not PadDefs: jams, sector
checkpoints (`sec:<id>`), seals (`seal:<group>`), families (one dyn pad keyed `family`), lots, ext,
towers, fixes.

`cityStateAt(n)` (content/city.ts) returns the fields that differ from a fresh city save for "objective
n just started, every required earlier step done"; the harness writes `{ ...freshSave(), ...cityStateAt(n) }`
(the city `freshSave` already carries `CITY_START`: seen flags including `'ext-v1'`, so no valley
migration runs, and the `city` sub-save). Fields: `obj n`; built ids of required PadDefs with
`after < n` plus `gate` (n > 3), `westRoad` (n > 33), `eastRoad` (n > 41), `armory` (n > 35), `house1`
(n > 32), `house2` (n > 39); `campLv` 2/3/4 after 31/38/49; `wallTier` 2/3 after 26/44; `cycle` true
for n ≥ 7, `day = Math.max(1, Math.floor(n / 3))`; stats set to 1 for every stat-based objective < n
(loot 0, shelved 1, cashed 2, wire 4, repairs 5, planks 7, mesh 10, scrap 13, water 15, soup 17, chest
20, stone 43, metal 47, genFuel 29); `city`: jams cleared per the above (north after 3), sectors green
after 23/40 (killed full after 22/40), sealed sewers after 27, lots cleared after 30/37, `power.fuel` 6
after 29, `loot.pharmacy` 1 after 24 (with its `lootAt` entry); soldiers `['camp']` after 35. Used by the
harnesses only.

### 2.9 Radio, crew, soldiers, quests, bench, milestones, texts

`CITY_RADIO` (heard only once the radio truck is built; hint before: « 📡 Un message radio grésille…
Répare le camion-radio, dans la Rue Haute »):
25 Le lieutenant « On a perdu le Refuge, pas la ville. Tenez le parking, on reste à l’écoute. »;
27 Le lieutenant « Les plaques d’égout : c’est par là qu’ils sont entrés la première nuit. »;
29 Radio Bastion « Ici la vallée ! Le camp tient. Revenez quand vous aurez un moteur. »;
33 Le lieutenant « La pharmacie de l’hôpital n’a pas été vidée. Et la cour a une hélistation. »;
40 Une voix inconnue « Sous l’échangeur, la tour s’est couchée. Ses gravats feront vos murs. »;
48 Faucon « Faucon pour le Refuge : dalle en vue. On vous largue ce qu’on peut chaque matin. »;
50 Radio Bastion « Ton pick-up a encore son châssis. Répare-le : la route de l’ouest est libre. »

`CITY_CREW` (ids = Job): farmer Aïcha [« Une graine plantée, c’est une semaine de plus. », « Ces bacs
ont connu pire. Moi aussi. », « Les tomates de la serre seront énormes, tu verras. »]; lumber Hugo
[« Un mur qui tombe, c’est un mur qu’on recycle. », « La masse, c’est de la patience en acier. », « Ces
gravats deviendront notre rempart. »]; scav Sam [« Une voiture, c’est trois cents pièces détachées. »,
« Le fil de fer, ça se tresse, ça se tord, ça tient. », « Le bouchon de la voie express ? Ma mine
d’or. »]; fisher Léa [« L’eau du canal, filtrée deux fois. Promis. », « Pomper, c’est comme respirer :
régulier. », « Sans eau, pas de rations. Sans rations, pas de Refuge. »]; porter Karim [« La cantine a
faim, je cours ! », « Un bidon pour le groupe, un sac pour le comptoir. », « Mes épaules se souviennent
de chaque caisse. »]; cashier Odile [« Le troc, c’est un art. L’argent aussi. », « Personne ne repart
sans payer, même les militaires. », « La caisse est pleine, chef ! »]. ROLE texts: la jardinière, le
démolisseur, le ferrailleur, la fontainière, le porteur, la caissière. (« pompeuse », the plan's word, is
vulgar slang in French: never use it; I5 greps for it.)

`CITY_SOLDIERS` (HunterDef, helmet `hatStyle: 3`, fatigues): Inès 🪖 { coat 0x5b6b3e, shirt 0x5b6b3e,
pants 0x4a5236, hair 0x2a1a10, hat 0x55613a, top 0 } [« Le Refuge est tombé une fois. Pas deux. », « Je
garde le mur nord. Toi, garde le moral. », « Merci pour les soins. Je te dois la vie. »]; Marco 🧢
{ coat 0x4f5a3a, …, hair 0x1a1a1a, hat 0x4a5530 } [« Caporal Marco, au rapport. Enfin, ce qu’il en
reste. », « Une rafale bien placée vaut dix rafales au hasard. », « Les égouts, la nuit, c’est leur
autoroute. »]; Théo 🎒 { coat 0x66704a, …, hair 0x7a4a2a, hat 0x5a6638 } [« C’était ma première semaine
quand tout a craqué. », « Je tiens le mirador, promis. », « Faucon reviendra. Faucon revient
toujours. »]. `CITY_MERC` « Nordine, éclaireur » 🔦 [« Une nuit, pas plus. Ensuite je repars vers le
nord. », « Ton Refuge a de la tenue. », « Reste derrière moi. »]. `CITY_HUNT_COST` = [2 800 🪙 + 4 💊,
6 800 🪙 + 6 💊, 9 600 🪙 + 8 💊]. Panel texts: « 🪖 Soldats du Refuge », « Soigné une seule fois,
chacun défend toutes les nuits la zone que tu lui donnes, et court là où la clôture est attaquée. »,
zones « 🏰 Refuge » / « 🏥 Hôpital », hire « Soigne-le une fois : il défendra le Refuge ou l’hôpital,
toutes les nuits », lock « Place ouverte au Refuge niv. n », renfort « Un soldat en renfort cette
nuit », hint « 🪖 Au poste de commandement : soigne les soldats blessés, ils défendront la nuit ».

`CITY_QUESTS` (id, icon, text, stat, goal(d), gems, from): shelve 🧺 « Pose {n} produits sur le
comptoir » shelved 50+12d 5 1; earn 💰 « Gagne {n} pièces » earned 400+200d 8 2; wire ➰ « Arrache {n}
fils de fer » wire 20+5d 5 4; repair 🛡️ « Consolide la clôture ({n} matériaux posés) » repairs 10 6 5;
kills 🧟 « Abats {n} zombies » kills 12+4d 8 7; planks 🪚 « Démonte {n} planches de palettes » planks
20+5d 6 7; mesh ⛓️ « Tresse {n} grillages » mesh 12+3d 6 10; scrap 🔩 « Récupère {n} ferrailles » scrap
15+3d 6 13; water 💧 « Pompe {n} bidons d’eau » water 15+3d 6 15; soup 🍲 « Prépare {n} rations » soup
8+2d 8 17; chest 📦 « Récupère {n} objets au dépôt » chest 30+8d 6 20; walkers 🧟 « Abats {n} rôdeurs de
jour » walkers 4+⌊d/3⌋ 8 22; loot 🏢 « Fouille {n} étages » loot 3+⌊d/2⌋ 8 24; fuel ⛽ « Siphonne {n}
bidons » fuel 8+d 10 29.

`CITY_UPGRADES` (bench; `gun` stays at the command post; effects as valley, costs all different):
bag « Sac militaire » 🎒 [70, 320, 1 150, 3 600, 8 800]; boots « Rangers » 🥾 [160, 850, 3 600]; axe
« Masse lestée » 🔨 [140, 650, 2 400] « Coups {12·l} % plus rapides sur les gravats, les épaves et les
ruines »; gun « Fusil » [220, 950, 2 900, 8 200]; health « Trousse de secours » ❤️ [190, 850, 3 600];
wall « Barbelés » 🛡️ [5 800, 11 500, 19 000] « Clôture {100+50·l} % de solidité, barbelé au pied »; elec
« Électrification » ⚡ [6 000] « À chaque coup sur la clôture : 35 % de décharge · le groupe consomme
deux fois plus » (locked « ⚡ Groupe électrogène niv. 3 » while `blv(power) < 3`). New `UpId` 'elec'.

`CITY_MILESTONES` (10 💎 each): 14 « Le Refuge se relève », 22 « La cantine nourrit le camp », 33 « La
Rue Haute est à vous », 40 « L’hôpital revit », 50 « Le Refuge tient tête à la ville », 53 « Ton pick-up
est prêt ».

`CITY_DONE`: bed2 « Bac remis en état », bed3/bed4 « Bac à tomates remis en état », gate « Porte nord
dégagée », bench « Établi réparé », sawmill « L’atelier tresse le grillage », tower « Mirador relevé »,
dock « La station de pompage tourne », kitchen « La cantine fume », shelter « Dortoir retendu », farmer
« Aïcha rejoint le Refuge », cashier « Odile tient la caisse », lumber « Hugo rejoint le Refuge », porter
« Karim rejoint le Refuge », scav « Sam rejoint le Refuge », fisher « Léa rejoint le Refuge », radio « Le
camion-radio capte à nouveau », power « Le groupe électrogène démarre », westRoad « L’hôpital est
accessible », eastRoad « Le supermarché est rouvert », field1..3 « Serre remise en état », quarry « Le
chantier de démolition ouvre », brickworks « La centrale à béton coule ses parpaings », foundry « La
fonderie du centre auto chauffe », helipad « L’hélistation est en service », pickup1 « Le moteur du
pick-up tousse », pickup2 « Roues et blindage refaits », pickup3 « Plein fait : le pick-up est prêt ».

`CITY_NAMES` / `CITY_REPAIR` / STRUCT_HP (destructible set = valley set minus mill; the material
matches the object: planks only for the pallet planters): bed1..4 « Le bac potager » 🪚 3; field1..3
« Une serre » ➰ 4; bench « L’établi » 100 🪙 + ➰ 6; sawmill « L’atelier de grillage » 150 🪙 + 🔩 6;
kitchen « La cantine » 250 🪙 + 🔩 6; tower « Le mirador » 300 🪙 + 🔩 6 + ⛓️ 2; shelter « Le dortoir »
400 🪙 + ⛓️ 4 + ➰ 4. HP as valley. Repair dyn pads keep the valley mechanism; their spot
(`repairSpot`) is the PadDef position, i.e. the service zones of §1.4 (never a pile). Attack/repair
reach per structure: `CP.reach` (§1.5).

Other city texts: day events « 🪂 Un ravitaillement est largué ! Cherche la fumée verte », caravan
« 🛒 Une marchande s’arrête sur la voie express : elle achète <icon> au prix fort », rescue « 🆘
Quelqu’un appelle à l’aide dans la ville ! », night « 🌙 Nuit n : ils arrivent ! » (plus the front
toast §3.5), dawn « ☀️ Jour n : le Refuge a tenu ! +1 💎 », wall « ⚠️ La clôture a cédé ! » / « 🪨
Clôture consolidée » (icon of the repair item), sack hint « 🎒 Sac plein ! Va vider ton chargement ».

**Words on screen (placeText).** Shared main.ts strings still say « réserve, armurerie, maison, étal,
abri, cuisine, soupe, palissade… ». Three rules:

1. *Sinks.* In the city, `placeText` is applied inside the display sinks, not at the call sites:
   `toast()`, `hintLater()`, `showModal()`, the objective line (already), pad labels (already), `warn`
   labels, `ui.sheetBody.innerHTML` and every panel/sheet render (`renderBld`, the bench sheet, the
   hunters panel, the boosts/shop panels), and the offline report. Valley path: `placeText` is the
   identity (`LEVEL !== 'ville'`), so nothing changes there.
2. *Dictionary.* `CITY_WORDS` (layout.ts, city only) is revised and ordered, contractions first:
   « de la réserve »→« du dépôt », « à la réserve »→« au dépôt », « dans la réserve »→« au dépôt »,
   « la réserve »→« le dépôt », « La réserve »→« Le dépôt », « Réserve »→« Dépôt »; « de l’armurerie »→« du
   poste de commandement », « à l’armurerie »/« À l’armurerie »→« au »/« Au poste de commandement »,
   « l’armurerie »→« le poste de commandement », « L’armurerie »→« Le poste de commandement »;
   « une maison »→« une tente », « maisons »→« tentes », « maison »→« tente », « Maison »→« Tente »;
   « de l’étal »→« du comptoir », « à l’étal »→« au comptoir », « l’étal »→« le comptoir », « L’étal »→« Le
   comptoir », « Étal »→« Comptoir »; « l’abri »→« le dortoir », « L’abri »→« Le dortoir »; « la cuisine »→« la
   cantine », « Cuisine »→« Cantine »; « soupes »→« rations », « soupe »→« ration », « Soupe »→« Ration »;
   « la scierie »→« l’atelier de grillage », « Scierie »→« Atelier de grillage »; « chasseurs de prime »→
   « soldats »; « le bois »→« le fil de fer »; « la carrière »→« le chantier de démolition » (replaces
   0.22's « l’immeuble effondré »); the 0.22 « palissade » family stays. **Removed** from 0.22: « la
   vallée »→« la ville » and « quitte la vallée »→« quitte la ville » (the valley is a real place in
   chapter 2: Radio Bastion and « Retour à la vallée » must keep the word); « la station »→« le
   supermarché » becomes `/la station(?! de pompage)/`.
3. *Idempotence.* Every city-authored string (all of `content/city.ts`, M2 stage names, M5 front texts,
   M6 bubbles) satisfies `placeText(s) === s`: a Node test in I1 runs the dictionary over them. City
   strings are written right the first time; the dictionary only fixes valley strings.

Agreement errors (« le dépôt est pleine ») are caught by review: `cityProg` writes every distinct
string that `placeText` changed to `scratchpad/move/city-strings.txt`; I1 and I5 read it and give any
broken sentence a city variant at its call site (`CITY ? '…' : '…'`). The forbidden-word scan of §5.4
fails the run on any valley noun left on screen.

### 2.10 Save v3 and start state

- `progress.ts`: key `LEVEL === 'ville' ? 'dernier-bastion.ville.v3' : 'dernier-bastion.vallee.v1'`.
- `Stats` appended keys (0 in `freshSave` for both maps): `wire, mesh, cans, water, meds, loot, walkers,
  genFuel, demolish`. `UpId` gains `'elec'` (`up.elec` 0). `Save` gains `city?: CitySave`.
- City `freshSave()` additionally: `seen: ['blv-v1','blv-v2','wall-brick','blv-towers','farm-align',
  'blv-v3','ext-v1']` (valley migrations become no-ops), `city: { v: 1, jams: {}, lots: {}, sectors: {},
  sealed: [], power: { fuel: 0 }, pop: { families: 0, residents: 0, familyDay: 0 }, loot: {}, lootAt: {},
  dropDay: 0 }`. `loadSave` normalises `city` field by field (arrays/records type-checked like other
  fields; `lootAt` values must be arrays of finite numbers, others dropped).
- Loot refills: `city.lootAt[siteId]` holds the refill times (ms, `nowT()` base, like `save.caches`) of
  the floors searched and not yet refilled; a site has `floors − (entries > now)` floors left. Written
  when a floor is searched, pruned when read. A reload therefore never refills a building.
- Families' paid amounts: the family pad is one dyn pad keyed `family`; at dusk it is hidden, not
  dropped, so `save.fixPaid.family` carries over to the next family (« sans pénalité »). Dropped only
  when a family is accepted.
- Chapters: the chapter-2 victory writes `'ch2'` into its own key `dernier-bastion.chapitres` (JSON
  string array). `Profile` and `writeSave` are untouched (writeSave rebuilds the profile from 7 fields
  on every persist in both maps and would erase any extra profile key).
- Start: obj 0, coins 0, campLv 1, wallTier 1, palisade `initialHp()` holes, bed1 intact, radio silent,
  cycle from objective 7, crew none. The supply tent is full (its first search always gives 5 🥫 =
  30 🪙 at the stall, enough for the 20 🪙 planter of objective 6 with margin).

### 2.11 Offline (city) — `src/city/offline.ts` (I2), valley `offline.ts` untouched

Same algorithm and caps as `simulateOffline` (tiered hours, `eff`, `coinCap`, `itemCap`, `cashCap`,
`DAY_SHARE`), city inputs: rates per second of work: farmer 0.55 (carrots/tomatoes split by unlocked
planters and greenhouses), lumber 0.23 planks (half of it becomes stone once the quarry is built),
scav 0.11 scrap + 0.08 wire, fisher 0.15 water, porter 0.65, customers 1. Porter chain: food + water →
rations at the canteen (`min(food, water)`, both consumed), wire → mesh (÷2) if the workshop is built
(to the depot), scrap → steel (÷2) if the foundry is built (to the depot), the rest to the stall.
Nights: wall wear × `mouths.countFactor()`; residents present when the player left (not families
accepted later: none can be) pay their dawn income once per night passed (inside `coinCap`). The generator never burns offline. Tips (first that applies): « 🏠 Le dortoir était
en ruine : personne n’a travaillé. Répare-le avant de partir. », « 👩‍🌾 Accueille des réfugiés au poste
de contrôle : ils produisent même quand tu n’es pas là. », « 🧔 Sans porteur, tout reste au dépôt.
Accueille Karim pour que ça se vende. », « 💧 La cantine a manqué d’eau : Léa ou la station de pompage
la remplissent. », « 🥫 La cantine a manqué de vivres. », then the valley cash/cap/reserve tips with
« dépôt » for « réserve ».

---

## 3. Module contracts (new files only; parallel)

### 3.0 `src/city/types.ts` (owned by M1; any module that needs it before M1 lands creates it with exactly this content and never edits it)

```ts
// Types partages par les modules de la ville (chapitre 2). Donnees pures, sans three.
export interface P2 { x: number; z: number }
export interface Box { x0: number; x1: number; z0: number; z1: number }
export interface Disc { x: number; z: number; r: number }
/** Objets de la ville (I1 les ajoute a ItemType) et objets partages avec la vallee. */
export type CityItem = 'wire' | 'mesh' | 'cans' | 'water' | 'meds' | 'scrap' | 'fuel' | 'plank' | 'stone' | 'brick' | 'metal' | 'carrot' | 'tomato' | 'soup';
export type CityCost = { coins: number } & Partial<Record<CityItem, number>>;
export type Zone = 'farm' | 'station' | null;
export type SectorId = 'rueHaute' | 'centre' | 'echangeur';
export type SalvageKind = 'wreck' | 'tank' | 'pole' | 'pallet' | 'shelf' | 'rubble';
export type CityTool = 'hammer' | 'siphon' | 'pliers' | 'hand' | 'sledge';
/** Emprise : cercles relatifs au point d'ancrage (dx, dz, r). */
export type Foot = [number, number, number][];
/** Noeud de recuperation. `stand` : ou l'on se tient (cible, aides, harnais) ; le centre sert au rayon d'action. */
export interface NodeDef { id: string; kind: SalvageKind; x: number; z: number; ry: number; stand: P2; zone: Zone; sector: SectorId | null }
export type CarModel = 'truck' | 'ambulance' | 'van' | 'sedan' | 'hatch';
export interface JamCar { x: number; z: number; ry: number; model: CarModel; foot: Foot; stand: P2; tow: { x: number; z: number; ry: number } }
export interface JamDef { id: 'north' | 'hospital' | 'market'; opens: 'gate' | 'westRoad' | 'eastRoad'; hits: number; bonus: number; cars: JamCar[] }
export type LootPick = CityItem | 'coins' | 'gem';
export interface LootDef {
  id: string; name: string; icon: string; x: number; z: number;
  door: { x: number; z: number; ry: number; w: number } | null;
  floors: number; table: [LootPick, number][]; sector: SectorId | null; zone: Zone;
}
export interface SectorDef {
  id: SectorId; name: string; rects: Box[]; walkers: number; homes: P2[]; pad: P2; cost: CityCost;
  from: number; neighbors: (SectorId | 'camp')[]; barricades: { x: number; z: number; ry: number; len: number }[];
}
export interface LotDef { id: 'east' | 'west'; rect: Box; spots: P2[]; hits: number; from: number; yields: [CityItem, number][] }
export type MouthGroup = 'ramp' | 'sewers' | 'er' | 'metro' | 'quay' | 'west';
export interface MouthDef { id: string; group: MouthGroup; x: number; z: number; r: number; night: number; needs: 'westRoad' | null; lid: boolean; bypass: boolean }
export interface SealDef { group: MouthGroup; name: string; icon: string; pad: P2; cost: CityCost; after: number }
export interface LightPool extends Disc { camp: number }
export interface SectorState { killed: number; green: boolean }
export interface CitySave {
  v: 1;
  /** Coups restants par voiture de chaque bouchon (absent : intact ; tableau vide : degage). */
  jams: Record<string, number[]>;
  /** Coups restants de chaque terrain en ruine (absent : plein). */
  lots: Partial<Record<'east' | 'west', number>>;
  sectors: Partial<Record<SectorId, SectorState>>;
  sealed: MouthGroup[];
  power: { fuel: number };
  pop: { families: number; residents: number; familyDay: number };
  /** Etages fouilles au total, par site (objectifs, quetes). */
  loot: Record<string, number>;
  /** Heures de remise en place (ms, base nowT) des etages fouilles et pas encore revenus, par site. */
  lootAt: Record<string, number[]>;
  /** Jour du dernier largage de Faucon sur l'helistation. */
  dropDay: number;
}
```

### 3.1 M1 — `src/city/plan.ts`, `src/city/geom.ts`, `src/content/city.ts`, `tools/city-plan-check.ts`, `tools/city-pace.ts`

`plan.ts` exports `cityPlan(): { CAMP, CAMP_WEST_GATE, ROAD_Z, FARM, FARM_EAST_GATE, STATION, POND, L }`
(fresh objects each call; same shapes as layout.ts `valley()`, all values from §1), and
`CP` (readonly) with keys `waterIn, crewHome, mercRest, farmPost, checkpoint, caravan, generator, tank,
helipad, windsock, pads, ext2, up, lights, masts, roadBlocks, blocks, store, anchors, decor, foot, reach,
salvage (NodeDef[], every one with its stand),
jams (JamDef[]), loot (LootDef[]), sectors (SectorDef[]), lots (LotDef[]), mouths (MouthDef[]),
seals (SealDef[])`. `foot` covers: bench, sawmill, kitchen, tower, shelter, chest, campfire, power,
radio, dock (none), quarry (quarryShed), foundry, brickworks, farmhouse, bus, armory, house1..6,
infirmary, warehouse, towerNE/NW/SW, farmTowerSE/NW, windsock, guerite, caravan.

`content/city.ts` exports (types from `../city/types` and `import type` of shared interfaces only):
`CITY_ITEMS`, `CITY_BIN_TYPES`, `CITY_RES_ORDER`, `CITY_MATERIALS`, `CITY_PORTABLE`,
`cityProducts(built, stat)`, `CITY_LOOT_POOL`, `CITY_WALLS`, `CITY_CAMP_LEVELS`, `CITY_EXT`
(id, name, icon, lv, r, cost, tone), `CITY_CORNER_COST`, `CITY_FARM_TOWER_COST`, `CITY_FARM_WALL`
(with `ready` as a key: `'field1' | 'quarry'`), `CITY_BLEVELS` ({ defs, stages, cost(d, next),
need(d, next), bonus(d, lv) } covering every kind incl. power and heli), `CITY_PADS`, `CITY_DONE`,
`CITY_NAMES`, `CITY_REPAIR`, `CITY_STRUCT_HP`, `CITY_RADIO`, `CITY_RADIO_HINT`, `CITY_CREW`,
`CITY_ROLE`, `CITY_SOLDIERS`, `CITY_MERC`, `CITY_HUNT_COST`, `CITY_HUNT_TEXT`, `CITY_QUESTS`
(stat as string), `CITY_UPGRADES` (id includes 'elec'), `CITY_MILESTONES`, `CITY_TEXT` (every toast,
hint and panel string of §2.9), `CITY_START` (seen flags, `city` sub-save), `CITY_OFFLINE` (rates
§2.11), and

```ts
export interface CityObjCtx {
  built(id: string): boolean; stat(k: string): number; obj(): number;
  pad(id: string): P2 | null;            // PADS and dyn pads ('sec:rueHaute', 'seal:sewers', 'ext:armory', 'camp')
  /** Le `stand` du noeud ouvert le plus proche (zone ouverte, secteur vert ou sans secteur, quantite >= 1). */
  nearestNode(kind: SalvageKind, opts?: { notZone?: Zone; reachable?: boolean }): P2 | null;
  /** repairStand() du troncon abime le plus proche (geom.ts), pas le point milieu + 1,25 m. */
  nearestRepair(): P2 | null; anyDamaged(): boolean; repairs(): number;
  loot(id: string): P2; lootDone(id: string): number;
  /** Le stand de la premiere voiture restante, dans l'ordre de la liste ; nord : (0, -9.6), dans le camp. */
  jamTarget(id: JamDef['id']): P2 | null;
  walkerTarget(id: SectorId): P2 | null; walkers(id: SectorId): { killed: number; total: number }; green(id: SectorId): boolean;
  night(): boolean;
  sealed(g: MouthGroup): boolean; lotTarget(id: 'east' | 'west'): P2 | null; lotLeft(id: 'east' | 'west'): number;
  campLv(): number; wallTier(): number; soldiers(): number; carrying(t: CityItem): boolean;
  /** Porte + depot. */
  stock(t: CityItem): number;
  /** Centre du bac potager (bed1/bed2, puis bed3/bed4) qui a le plus de legumes murs, ou null. */
  ripePlanter(): P2 | null;
  /** Indice unique (une fois par partie, cle `seen`). */
  hintOnce(key: string, text: string): void;
  at: { shelf: P2; cash: P2; sawIn: P2; kitchenIn: P2; waterIn: P2; fishSpot: P2; benchZone: P2; foundryIn: P2; reserve: P2; campPad: P2; huntPad: P2; tank: P2 };
}
export interface CityObjective { icon: string; text: string; target(): P2 | null; done(): boolean; progress?(): string; house?: string; crew?: boolean }
export function cityObjectives(c: CityObjCtx): CityObjective[];   // 53 entries, §2.8
/** Champs qui different d'une partie neuve en ville (§2.8) ; le harnais ecrit { ...freshSave(), ...cityStateAt(n) }. */
export function cityStateAt(n: number): Record<string, unknown>;
```

Targets that change during an objective (17, 22, 40, 10, 47) return a cached `P2` object owned by the
objective (mutated in place), never a fresh literal per frame.

`geom.ts` (pure, no three, used by I1 at runtime and by the check tool):

```ts
/** Place libre pour reparer un troncon : cote interieur `inward`, a 0,9-1,5 m du troncon, le long du
 *  troncon puis jusqu'a 0,8 m au-dela de ses bouts ; libre = 0,45 m des cercles et des boites. Sinon
 *  le meme cote exterieur ; null si rien. Determinee, resultat stable pour les memes entrees. */
export function repairStand(seg: { x1: number; z1: number; x2: number; z2: number }, inward: P2, solids: Disc[], boxes: Box[]): P2 | null;
/** Portee d'attaque/reparation d'une emprise : max(hypot(dx, dz) + r) + 0,6. */
export function footReach(f: Foot): number;
/** Les cercles d'une emprise places a (x, z) et tournes de ry (convention three). */
export function placeFoot(f: Foot, x: number, z: number, ry: number): Disc[];
```

`tools/city-plan-check.ts`: port of `design/impl-ville/check.mjs` (rules 1–12) + `check2.mjs` reading
`cityPlan()` and `CP` (and, if the file exists, `REFUGE_DECOR_SOLIDS` from `src/city/camp.ts`); rule 12
calls `repairStand`; extension circles come from `CP.foot`, never `EXT.r`; prints the same report; exit
code 1 on any problem.

`tools/city-pace.ts` (no injection, pure data): an analytic pacing model of objectives 0–31 built from
`cityObjectives` order, `CITY_PADS`/dyn costs, `SALVAGE` (§3.3: max, regen, interval, radius) and the
stands. Assumptions written at the top of the file: player 6.2 m/s, path length = 1.3 × straight line,
bag 8 (+4 per bag level; bag level 0 before objective 8, 1 from 8, 2 from 20), weaving 2 ➰ → 1 ⛓️ per
1.8 s in parallel, fence upkeep 6 ➰ per objective from 7 to 25 (tier 1 repairs), nodes open per
`cityStateAt(n)` (zones, jams, green sectors), loot sites counted at their expected rolls. For each
objective it computes the material shortfall and the gathering time (round trips depot ↔ open nodes,
greedy nearest-first, regen included). Coins are not modelled (customer-limited, as in the valley).
Prints one line per objective; exit 1 if any objective needs more than 6 minutes of gathering. Reference
numbers (architect's estimate with the revised supply): about 30 ➰ per minute with bag 8 using the five
early poles, so tier 2 (80 ➰) takes about 3 minutes; with 0.22-style supply (two poles, 5 ➰, 10 s) it
took about 7.

Acceptance: `npx tsc --noEmit`; the check tool prints `plan OK` and `R1 OK`; `city-pace` passes;
`cityObjectives` has 53 entries whose texts match §2.8; every `CITY_PADS` id appears in exactly one
objective or is listed as optional; every string exported by `content/city.ts` is free of the
forbidden words of §5.4.

### 3.2 M2 — `src/city/buildings.ts` (+ optional `src/city/beds.ts`)

Models of every city building, its ruins and its five aspects. Positions come from parameters (an
`L`-shaped object and `CP` passed by I1), never from `layout.ts`.

```ts
import type { Building } from '../buildings';
export interface CityAnchors { [id: string]: { x: number; z: number; ry?: number } }
export function cityBuildings(a: CityAnchors): Record<'bench'|'sawmill'|'kitchen'|'shelter'|'mill'|'dock'|'quarry'|'foundry'|'stall'|'brickworks'|'radio'|'power'|'helipad', Building>;
export function cityLook(id: string, stage: number): Building | null;   // aspects 1..5: sawmill kitchen shelter stall quarry foundry dock brickworks power helipad (origin-centred)
export function cityExt(id: string, x: number, z: number, stage: number, tone?: number): Building; // armory house1..6 infirmary warehouse
export function cityRuins(scene: THREE.Scene, a: CityAnchors, beds: { x: number; z: number; w: number; d: number }[], fields: { x: number; z: number; w: number; d: number }[]): Record<string, THREE.Object3D>;
export function cityReserveDeco(stage: number): THREE.Group;            // depot dressing within r 1.2 of the chest, no extra solid
export function cityDepotChest(): THREE.Object3D;                       // military crate replacing the wooden chest body (Reserve)
export function cityBedDeco(w: number, d: number, cols: number, rows: number, stage: number, kind: 'carrot' | 'tomato'): THREE.Group; // planters (2.8×2) and greenhouses (4.4×3)
```

Rules: `cityBuildings` returns hidden groups placed at their anchors (like `workbench()` in the valley,
`hidden(...)` helper pattern), `mill` is an empty inert Building; `anim(dt, time, busy)` for sawmill
(winch/twister), kitchen (steam), foundry (glow), brickworks (drum), power (vibration and exhaust when
`busy` = running), dock (pump arm); `glowMats` for night windows/lamps; `live` for moving parts.
Ruins cover the same footprint (collisions are those of `CP.foot`, never changed by restoration).
Ruins exist for: bed1..4, field1..3, bench, sawmill, kitchen, tower (city tower ruin), shelter, dock,
quarry, foundry, brickworks, radio (wrecked radio truck, mast folded), power (burnt generator),
helipad (debris on the slab). The radio truck: 6×6 transmissions truck, telescopic mast (thin, up to
9 m), no insignia. Medical cross green. Heights (every aspect; « opaque » = anything but thin poles,
masts and wire): dormitory ≤ 3.6, canteen ≤ 3.6, workshop ≤ 4.0, depot dressing ≤ 4.6, pavilion ≤ 3.2,
tents ≤ 4.5, hangar ≤ 4.5, concrete plant ≤ 6 (silo north), foundry ≤ 5, stall ≤ the valley stall's
envelope at the same stage (opaque ≤ 1.6 m north of z 11.6, canopy only over the counter, no solid side
panels; the shelf at z 9 must stay visible), planters ≤ 1.8, greenhouses ≤ 4.0, bench ≤ 1.8,
generator ≤ 3.0, pumping station opaque ≤ 1.8 (it stands south of its pad and the quay; a thin pump arm
or mast may go higher), helipad slab ≤ 0.6 (windsock thin). These are the `check2.mjs` values. Budget per aspect ≤ 2 400 triangles and ≤ 3 materials after `consolidate`; vertex
colours (`mergeColored`) like the valley buildings. Style: plan §3.1 palette (olive 0x5a6e3a, canvas
0xe8e2d4, sandbags 0xc9b48a, asphalt, yellow masts 0xf2c14e, barrier red 0xd94c3a), rounded kit
primitives. Reuse `city/refuge.ts` helpers (`ammoBox`, `tentRuin`, `gabionRuin`, `armyTruck`) and
`props.ts` (`sandbags`, `jersey`, `drum`, `crate`, `floodlight`, `tarp`).

Draw calls: a building aspect after `consolidate` is ≤ 3 meshes, and only parts taller than 0.6 m
cast shadows (the shadow pass is more than half of the city's calls, §5.5). Planter deco
(`cityBedDeco`) is ONE mesh per planter (frame, soil and cover merged), `castShadow` only for the
tunnel/greenhouse stages.

Acceptance: tsc; a Node smoke script (scratchpad) builds every look 1..5 and every ruin, prints
triangle counts (all ≤ 2 400), mesh counts (≤ 3) and NaN-free bounding boxes inside the footprint +
0.3 m, and asserts each look's bounding-box height against the caps above.

### 3.3 M3 — `src/city/salvage.ts`, `src/city/loot.ts`

```ts
export const SALVAGE: Record<SalvageKind, { item: CityItem; max: number; regen: number; tool: CityTool; radius: number; interval: number }>;
// wreck scrap 6 / 9 s hammer 2.7 0.45 · tank fuel 2 / 30 s siphon 2.0 0.8 · pole wire 8 / 6 s pliers 2.4 0.5
// pallet plank 6 / 9 s hammer 2.2 0.45 · shelf cans 5 / 14 s hand 1.8 0.5 · rubble stone 8 / 6 s sledge 2.4 0.45
// (max / one unit regrows every … s, tool, interaction radius from the node centre, seconds per unit)
export interface NodeLike { readonly id: string; readonly kind: SalvageKind; readonly item: CityItem; readonly x: number; readonly z: number; readonly stand: P2; readonly radius: number; amount: number; enabled: boolean; hit(): boolean }
export class SalvageSet {              // all nodes; wrecks/tanks/pallets drawn with InstancedMesh (≤ 8 draw calls for all)
  constructor(scene: THREE.Scene, defs: NodeDef[], solids: Circle[]);
  readonly nodes: SalvageNode[];
  update(dt: number): void;            // regen (× regenMul), shake by instanceMatrix update, shrink 0.55..1 by amount
  refillAll(): void;                   // after an absence
}
export class SalvageNode implements NodeLike { regenMul: number; readonly max: number; readonly tool: CityTool; readonly interval: number; /* … */ }
export class Jam {                     // one JamDef; one InstancedMesh per model per jam (geometries below), ≤ 2 draw calls per jam
  constructor(scene: THREE.Scene, def: JamDef, solids: Circle[]);
  readonly cars: JamWreck[];
  get cleared(): boolean;
  nearest(x: number, z: number, maxD?: number): JamWreck | null;
  restore(left: number[] | undefined): void;      // hits left per car (save.city.jams[id]); [] → all towed, instant
  state(): number[];
  update(dt: number): void;
}
export class JamWreck {
  readonly x: number; readonly z: number; readonly stand: P2;
  /** Cercles de collision de la voiture (pousses dans world.solids) : ils suivent le remorquage jusqu'a la place `tow`. */
  readonly solids: Circle[];
  hitsLeft: number; state: 'stuck' | 'towing' | 'gone';
  hit(): boolean /* true when it breaks loose (caller gives def.bonus scrap) */;
}
export class RuinLot {
  constructor(scene: THREE.Scene, def: LotDef, stages: THREE.Object3D[], stageSolids: Circle[][], solids: Circle[]);
  hitsLeft: number; active: boolean;  // active = save.obj >= def.from
  get cleared(): boolean;
  nearestSpot(x: number, z: number): P2;
  hit(r: () => number): CityItem | null;          // advances the 4 stages at 75/50/25/0 % with dust; null when cleared
  restore(left: number | undefined): void;
}
```

```ts
export interface LootResult { items: CityItem[]; coins: number; gems: number; ambush: number /* 0..2 walkers */ }
export class LootSite {
  constructor(scene: THREE.Scene, def: LootDef);
  readonly def: LootDef; readonly x: number; readonly z: number;
  barricaded: boolean;                 // set by sectors integration
  floorsLeft(refillAt: number[], now: number): number;
  /** Jauge de 2,5 s quand le joueur est immobile dans le cercle ; renvoie un resultat a la fin. */
  update(dt: number, settled: boolean, inside: boolean, refillAt: number[], now: number): LootResult | null;
  label(refillAt: number[], now: number): string;  // « 🏢 Pharmacie · 2/3 étages », « 🔒 Barricadé »
  gauge: number;                       // 0..1 for the UI ring
}
export const LOOT_REFILL = 12 * 60 * 1000;
```

`refillAt` is the caller's array `save.city.lootAt[def.id]` (created empty when absent): `floorsLeft`
counts the entries `> now`; `update` pushes `now + LOOT_REFILL` when a floor is searched and prunes the
expired entries in place. LootSite keeps no persistent state of its own.

Car models (`cars.ts` is imported read-only, not edited): `sedan`, `hatch`, `van` = `carGeo(kind)`;
`ambulance` = `carGeo('van')` with a white instance colour plus a second small instanced mesh (green
band and green cross on the roof, ≤ 60 triangles) on the same matrices; `truck` = `refuge.ts`
`armyTruck(false)` merged once with `mergeColored`, laid on its side. Towed cars keep casting shadows
only while `stuck` (the tow slot instances move to a second, shadowless InstancedMesh, or the per-jam
mesh turns `castShadow` off once every car is gone).

LootSite visuals: a corrugated roll-up shutter (merged once, raised by translation while searching,
1 draw call shared by all sites via `InstancedMesh` or merged geometry), a painted green circle on the
ground when every floor is empty, planks across the door when `barricaded`. Rolls 3–5 objects per
floor from the weighted table (`coins` → caller converts with `20 + 0.05 × packCoins()`, `gem` → 1),
10 % ambush chance per floor (1 or 2). Supply site: its first search always gives 5 cans.

Acceptance: tsc; a Node script (scratchpad) instantiates every node kind, a jam, a lot and a loot
site with a fake scene and asserts regen (pole: 8 then 1 per 6 s), tow (solids follow), stage
progression, loot rolling (seeded) and the refill round trip on a plain array (search a floor, copy
the array as JSON, rebuild the site, the floor is still empty until `now + LOOT_REFILL`).

### 3.4 M4 — `src/power.ts`, `src/city/chopper.ts`

```ts
import { Pile } from './stations';
export class Generator {
  constructor(scene: THREE.Scene, opt: { at: P2; tank: P2; pools: LightPool[]; masts: P2[]; lampHeads: { x: number; y: number; z: number }[] });
  readonly tank: Pile;                 // accepts fuel only (caller checks the type), cap 12
  built: boolean; stage: number; elec: boolean; fuel: number; campLv: number;
  readonly cap: number;                // 12 + 2 × (stage − 1)
  get on(): boolean;                   // built && fuel > 0
  update(dt: number, night: boolean, pumping: boolean, time: number): { coughed: boolean };
  // pulls cans from `tank` into `fuel` up to cap; night burn 1 per (40 + 8 × (stage − 1)) s, ×2 with elec;
  // day burn 1 per 120 s while `pumping`; `coughed` true the frame fuel hits 0 at night (lights flicker 1.5 s then off)
  nightsLeft(nightSecs: number): number;
  slow(x: number, z: number): number;  // 0.75 inside an active pool at night, else 1
  dmgMul(x: number, z: number): number; // 1.5 inside an active pool at night, else 1
  setNight(t: number): void;           // 0..1: pool opacity, lamp emissive, halos (only when on)
}
```

No THREE light. Pools: ONE merged additive decal mesh (depthWrite false, no shadow, opacity 1), the
pool quads sorted by `camp` level ascending when merging, and `geometry.setDrawRange(0, 6 × count(camp
≤ campLv))` (indexed quads) hides the pools of a camp level not reached yet; brightness is driven
through `material.color` (black = off), never through opacity. Lamp heads: one merged emissive mesh
(`uniqueMat`). Halos: one `glow()` sprite per mast (4, the existing additive halo style), opacity 0 by
day. Draw calls: 1 by day (lamp heads), 6 at night when on (pools 1, heads 1, halos 4).

```ts
export class Chopper {                 // « Faucon » : capsule, tail boom, skids, blurred rotor + 2 blades; ≈ 700 tris, ≤ 3 draw calls
  constructor(scene: THREE.Scene);
  active: boolean;
  fly(from: P2, over: P2, to: P2, onOver?: () => void): void;   // 14 s curve NE → over → SW at 14 m, banks, rotor spins
  update(dt: number, time: number): void;
}
```

Acceptance: tsc; Node script: fuel accounting over a simulated night for stages 1..5 (2–3 cans per
night at stage 1), slow/dmgMul inside/outside pools, chopper path ends inactive.

### 3.5 M5 — `src/sectors.ts`, `src/city/mouths.ts`

```ts
export class Sectors {
  constructor(defs: SectorDef[], state: Partial<Record<SectorId, SectorState>>);
  at(x: number, z: number): SectorId | null;
  green(id: SectorId): boolean; red(id: SectorId): boolean;
  redAt(x: number, z: number): boolean;            // for helperCtx.reachable and loot barricades
  active(id: SectorId, obj: number): boolean;      // red && obj >= from && a neighbour (or 'camp') is green
  wanted(id: SectorId): number;                    // walkers to put out today: walkers − killed, total cap 12
  onKill(id: SectorId): void; cleared(id: SectorId): boolean;   // killed >= walkers
  secure(id: SectorId): void;                      // checkpoint built → green forever
  homes(id: SectorId): P2[]; def(id: SectorId): SectorDef;
  state(): Partial<Record<SectorId, SectorState>>;
}
export interface WalkerStep { aim: P2; mode: 'idle' | 'chase'; speed: number }
/**
 * Pas d'un rodeur, ecrit dans `out` (aucune allocation) : erre a 5 m de sa maison ; poursuit le joueur
 * a moins de 7 m SEULEMENT si le joueur est hors du camp et dans les rectangles de son secteur ou a
 * 2 m de leur bord ; rentre au-dela de 14 m ou des que le joueur quitte cette laisse. La visee est
 * toujours ramenee dans les rectangles du secteur et jamais dans le camp (`inCamp`).
 */
export function walkerAim(pos: P2, home: P2, player: P2, mode: 'idle' | 'chase', clock: number, rects: Box[], inCamp: (x: number, z: number) => boolean, out: WalkerStep): WalkerStep;
export function barricadeModels(defs: SectorDef[]): Record<SectorId, THREE.Object3D>;   // shown when green; merged, no collision
```

```ts
export class Mouths {
  constructor(scene: THREE.Scene, labels: HTMLElement, defs: MouthDef[], seals: SealDef[], sealed: MouthGroup[]);
  open(night: number, hospital: boolean): MouthDef[];           // opened by night/needs, minus sealed groups
  front(night: number, r: () => number): MouthGroup;            // tonight's front among open groups (ramp favoured)
  frontText(g: MouthGroup): string;   // « 🌆 Ce soir, ils descendent de l’échangeur ! » / « … ils remontent des égouts ! » / « … ils sortent des urgences ! » / « … ils montent du métro ! » / « … ils remontent du canal ! » / « … ils arrivent par l’autoroute de l’ouest ! »
  pick(front: MouthGroup, night: number, hospital: boolean, r: () => number): { x: number; z: number; bypass: boolean; mouth: MouthDef };  // 70 % front
  countFactor(): number;              // 1 − 0.1 × sealed groups, min 0.6
  seal(g: MouthGroup): void; sealed(g: MouthGroup): boolean; sealedList(): MouthGroup[];
  lidJump(id: string): void;          // manhole lid pops and slides (sewers, metro and quay use the rise animation)
  update(dt: number): void;
  placeLabels(place: (el: HTMLElement, x: number, y: number, z: number) => void, active: Map<string, number>): void; // « 🧟×n » on active mouths
}
```

Idle walkers (`kind` walker in state `'idle'`) never damage walls or structures; only night zombies do.

Visuals: manhole lids (3 sewers + quay + metro hatch, M5 owns them all: I1 removes the three static
0.22 lids of `expressway()`), metro mouth fence when sealed, sewer ballast blocks, ER door barricade,
quay stair planks; all merged; seal visuals non-colliding and ≤ 0.6 m; no shadow; ≤ 4 draw calls.

Acceptance: tsc; Node script: weighted picks over 10 000 draws (front ≈ 70 %), countFactor, sector
neighbour activation, walkerAim state transitions including the leash (player inside the camp next
to the north wall, 6 m from a home: no chase; player in the sector: chase; player walks back into the
camp: walker returns; aim never inside the camp), and zero allocations per call (same `out` object).

### 3.6 M6 — `src/city/refugees.ts`, `src/city/crew.ts`, `src/city/items.ts`, `src/city/pickup.ts`

```ts
// refugees.ts
/**
 * Les gens qui attendent au poste de controle (recrues et familles), avec une bulle. Aucun Human vivant :
 * des silhouettes posees (Human en pose fusionne une fois par mergeColored), en DEUX InstancedMesh
 * partages (corps aux couleurs de sommet ; vetement blanc teinte par instanceColor), 8 instances au
 * plus, castShadow false : 2 appels de dessin pour tout le poste. Le Human de l'equipe n'apparait
 * qu'une fois la recrue payee (helpers).
 */
export class Checkpoint {
  constructor(scene: THREE.Scene, labels: HTMLElement, spots: P2[], family: P2);
  show(slot: number | 'family', looks: HumanLook[], html: string): void; hide(slot: number | 'family'): void;   // family: 3–4 figures around the family spot
  update(dt: number, place: (el: HTMLElement, x: number, y: number, z: number) => void, player: P2): void;     // idle sway, face the player within 4 m
}
export class ResidentCrowd {          // residents: same two-InstancedMesh figures (≈ 200 tris each), ≤ 2 draw calls, no shadow
  constructor(scene: THREE.Scene); setCount(n: number): void;     // visible figures = min(6, n) (save keeps up to 16 residents)
  update(dt: number, walk: P2[] /* free points of the camp to wander between */, night: boolean): void;
}
/** Charrette de la marchande en ville : triporteur sous bache (ou caddies enchaines), ≤ 300 triangles, sans logo. */
export function cityCaravanCart(): THREE.Object3D;
export function familyLooks(seed: number): HumanLook[];
// crew.ts
export const CITY_CREW_LOOK: Record<'farmer'|'lumber'|'scav'|'fisher'|'porter'|'cashier', HumanLook>;
export function cityCrewTool(job: string): THREE.Object3D;   // trowel, sledgehammer, pliers, jerrycan+hose, sack, cash box
export const CITY_SHIRTS: number[];   // zombie outfits: office shirts, hospital green, fluo vests, fatigues, hoodies (runners)
export function soldierGear(): THREE.Object3D;               // helmet + vest overlay for the armored dead soldier zombie
// items.ts
export const CITY_ITEM_BUILD: Record<CityItem, () => THREE.Object3D>;  // wire coil, mesh roll, 3 cans, water jerrycan, meds box (green cross), rubble chunks, concrete block, steel bars, mess-tin ration; others = valley look
// pickup.ts
export class Pickup {                 // same surface as Bus: root, stage, driving, setStage(n), update(dt, time), lights
  constructor(scene: THREE.Scene, at: { x: number; z: number; ry: number });
  // stage 0 wrecked (flat tyres, torn grilles, bent plates), 1 engine (bonnet closed, smoke), 2 wheels + armour
  // (grilles, plates, bull bar, wire on the bed), 3 full (jerrycans, crates, lights on). Faded khaki, no logo.
}
```

Pickup also exposes `drive(toX: number, secs: number)` (the victory drive west along the corridor, like
the Bus's `driving`), and `solids(): Disc[]` = its `CP.foot.bus` circles.

Budgets: items ≤ 250 tris each (`merged` from props.ts); pickup ≤ 3 500 tris, ≤ 4 meshes (shadow on);
Checkpoint and ResidentCrowd 2 draw calls each, no shadow; caravan cart ≤ 300 tris, 1 mesh.

Acceptance: tsc; Node smoke building every item/pickup stage/crew tool/caravan cart and a Checkpoint
with 2 recruits + a family of 4 (assert 2 meshes in the scene for it), triangle counts printed.

### 3.7 M7 — `src/city/camp.ts`

```ts
export interface CampDecorPlan { anchors: Record<string, { x: number; z: number; r?: number }>; masts: P2[]; supply: P2; mess: P2; lots: LotDef[]; walkway: Box[] }
export function refugeDecor(scene: THREE.Scene, w: World, r: () => number, p: CampDecorPlan): void; // replaces refuge() of city/refuge.ts
export function lotStages(side: 'east' | 'west', r: () => number): { stages: THREE.Object3D[]; solids: Circle[][] }; // 4 stages: intact ruins → walls down → heaps → clean slab
export function supplyTentRuin(): THREE.Object3D;   // tutorial loot model at CP.loot supply (low, walkable, no collision)
export const REFUGE_DECOR_SOLIDS: Circle[];         // every solid refugeDecor pushes (for the plan check)
```

`refugeDecor` dresses the parking: faded bay lines (keep), pallet walkway N–S (flat), the mess
(brazier with flame + `w.flames`, its pre-created PointLight like 0.22, ammo-crate seats placed off the
helper REST spots), light masts on yellow trailers at `CP.masts` (heads emissive, driven by the
generator; no new light), water cubes at `anchors.waterCubes`, sandbag nests at `anchors.bagsN` /
`anchors.bagsS`, toilets at `anchors.toilets`, green screen fabric on the fence posts (texture-free
planes, no alpha), a thin antenna mast at (−12.4, −6.8) without collision, and 4 collapsed tent
canvases (≤ 0.5 m, no collision, no shadow) on free parking bays. Inside the camp every other decor item
is non-colliding and ≤ 0.9 m high.

The refugee-camp read before lv 2 comes from the ruin lots, which flank the Refuge from objective 0:
`lotStages` stage 0 (intact ruins) shows, on each side, a row of at least 3 standing but torn khaki
tents with rounded roofs (≤ 2.6 m), a toppled container, broken chain-link panels and sandbag walls;
stages 1–3 take them down to heaps and a clean slab. Standing tents inside the lv 1 interior are not
possible: a row along the north wall would leave no repair place for those sections (§1.6 rule 12)
and the R1 band; the interior is the working yard (stall, workshop, canteen, planters).

`lotStages` must keep the W-gate passage |z| < 3.4 free and the walkway along x ±19..23 free; solids
only inside the lot rect. Everything merged (`mergeColored`, kept in `w.keep` when it must change
visibility), `castShadow` only for parts > 0.6 m. Budget: whole decor ≤ 25 k tris, ≤ 8 draw calls (both
passes); lot stages ≤ 2 draw calls per side.

Acceptance: tsc; the plan check tool (M1) passes with `REFUGE_DECOR_SOLIDS` included (run once both
exist; until then, a local copy of `design/impl-ville/check.mjs` with these solids added).

---

## 4. Integration plan (sequential; each step a playable increment)

Common rule: `const CITY = LEVEL === 'ville';` at the top of each edited file; city code only in
`if (CITY)` branches or per-map tables; every valley literal untouched. Line numbers refer to 8d55e55.

### I1 — Content switch, new plan, city economy and buildings

1. Baseline first: build the valley snapshot harness (§5.1) on the unmodified tree, save the JSON.
2. `layout.ts`: `city()` returns `cityPlan()`; `BLOCKS = CITY ? CP.blocks : []`; `SPAWNS` (interim
   until I3a) = city mouths ramp/west/sewers as `SpawnZone` (w 0.5/0.2/0.1 each). Export
   `type PlanL = ReturnType<typeof valley>['L']`. `CITY_WORDS` revised per §2.9 rule 2 (city only).
3. `items.ts`: extend `ItemType`; `ITEMS = CITY ? { ...VALLEY_ITEMS, ...CITY_ITEMS } : VALLEY_ITEMS`;
   `BUILD` → `CITY ? { ...BUILD, ...CITY_ITEM_BUILD } : BUILD` (cache keys `item-${t}` stay; city
   overrides use keys `item-city-${t}`).
4. `progress.ts`: `PADS = CITY ? CITY_PADS : VALLEY_PADS`; `UPGRADES` likewise; `UpId` + 'elec';
   Stats keys; `city?: CitySave`; key v3; freshSave/loadSave city extras (§2.10).
5. `blevels.ts`: `BId`/`Kind` unions extended; `BDEFS`, `stageName`, `bCost`, `needOf`, `bonusText`
   delegate to `CITY_BLEVELS` when CITY.
6. `meta.ts`: `QUESTS`, `CREW`, `RADIO` per map. `hunters.ts`: `HUNTERS`, `MERC`, `HUNTER_COST`,
   `HUNTER_LV` per map (data only; `HUNTER_COST` city = coins part, meds in I4).
7. `palisade.ts`: `TierItem = ItemType`; `TIERS = CITY ? CITY_WALLS-derived : VALLEY_TIERS`;
   `city/fence.ts` `CITY_TIERS` items fixed to wire, mesh, stone, stone, brick, metal (only data line).
8. `stations.ts`: `BIN_TYPES`, `ROAD_BLOCKS` per map (city: `CP.roadBlocks`; valley line referencing
   `L.scrap[0]` must not run in the city); `Reserve` label « Dépôt » and optional chest model factory.
9. `events.ts`: `Caravan` x/z/zone from `CP.caravan` in the city, and an optional cart model factory
   (`cityCaravanCart` from M6 in the city; the valley keeps its covered wooden cart).
10. `resources.ts`: `Bed` gets an optional static hook `Bed.decoFn?` used by `setStage` when set (city
    sets `cityBedDeco`); valley path unchanged.
11. `city/world.ts`: call `refugeDecor` (M7) instead of `refuge`; remove pylon/`radioRuin`, depot
    `ruinBlock`, ER ambulance, medical tent and stretchers, all supermarket carts (3) and drums (2) and
    their solids, the tyre stack, loading-dock crates, fallen-pole decor (Rue Haute, avenue, front), and
    the three static manhole lids of `expressway()`; keep the burnt bus. Expressway lamps: none for
    |x| < 20 (R3 south of the camp), and the `busy` test checks every CP.checkpoint spot, every pad and
    zone, every node stand and the stall ±2 (≥ 3.5 m); lane generator skips 3 m around
    wrecks/tanks/tow targets; tow truck moved to `CP.decor.towTruck`; the hospital pavilion at the new
    `L.farmhouse`; `w.radioRuin`/`w.ruinBlock` left as empty groups (city ruins come from M2); flat or
    ≤ 0.6 m decor of the camp view gets `castShadow = false`.
12. `main.ts` (hooks): L138–147 beds/fields (fields kind `'tomato'` in the city), `trees = CITY ? [] :
    plantForest(scene)`; L151–159 `B = CITY ? cityBuildings(anchors) : {...}`; L162 `bus = CITY ? new
    Pickup(...) : new Bus(scene)` (type `Bus | Pickup` through a small structural type); L164 `busSolids
    = CITY ? bus.solids() (CP.foot.bus) : [3 × r 1.4]` (the valley circles would close the gap to market
    car 1 to 0.23 m and reach the customers' lane); L169–181 SOLIDS from `CP.foot`; L184–203 RUINS from `cityRuins`; L229–234 converters per §2.4 (cook second
    pile arrives in I2: until then city cook accepts food only); L506–561 `applyBuild` city cases
    (`power`, `helipad`, `pickup1..3`, `radio` without the valley solid push); L593 DONE, L617–631
    REPAIR/STRUCT_HP/NAMES per map; L609–614 city ruins for bed1/brickworks/radio; L851 CORNER_COST;
    L876–886 EXT_DEFS city (models `cityExt`, costs §2.6, +house5/6; no warehouse scale); L914–916
    HOUSED/houses; L931 ROLE; L949–956 CAMP_LEVELS; L1070 `relocateTower` returns at once in the city
    (`towerMoved = true`, no toast); L1209–1253 convoy disabled in the city (`updateConvoy` not
    called, so L1245 never toggles `busSolids`); L1256 camp pad `want` per map (§2.6); L1294–1306 FARM_WALL/FARM_TOWER_COST; L1498–1517 farm default post `CP.farmPost`;
    L1755–1807 `OBJECTIVES = CITY ? cityObjectives(objCtx).map(wrap) : [valley]` (wrap converts P2 to
    Vector3 into ONE `THREE.Vector3` owned by each objective, reused every frame; objectives needing
    later mechanics just point at their targets); L1814 objectiveBlock city texts; L1884 radio hint text; L1936 BENCH_UPS per map; L1968 RES_ORDER; L2438 MILESTONES;
    L2826–2896 WALL_COSTS/needs from `CITY_WALLS`; L2975 HOUSE_TONE; L3031–3088 applyLook make table
    per map (`cityLook`, `cityExt`, `cityReserveDeco`; valley `resSolid`/`siloSolid` lines only in the
    valley); L3334 UP_AT = `CP.up` in the city; L3644 MATERIALS, L4055 portable, L4888 productsList per
    map; L4200 giveLoot pool per map; toasts of §2.9 per map. Further hooks found by the review:
    - L1041 `applyCampLevel`: city pushes `placeFoot(CP.foot[e.id], e.x, e.z, 0)` circles, not
      `{ x: e.x, z: e.z, r: e.r }` (`e.r` stays the build-site size);
    - L640 `siteOf`: city reach from `CP.reach` (dormitory 3.6 instead of 2.6, …);
    - L916 `freeHouse`: city formula of §2.6 (families = `save.city.pop.families`, 0 until I3b);
    - L1192 `repairSpot`: unchanged code, but the city PadDef positions of sawmill/kitchen are the
      service zones, so repair pads never land on a pile;
    - L1463 `MERC_REST = CITY ? CP.mercRest : campfire + (−2.8, 1.4)`;
    - L1741 `nearestRepair`: city returns `repairStand(s.seg, inward, solids, planters)` of the nearest
      damaged section (cached per section and camp size); the wall label anchor stays `s.repair`;
    - L4931 `if (saw.update(...)) save.stats[CITY ? 'mesh' : 'planks']++`;
    - display sinks apply `placeText` (§2.9 rule 1): `toast`, `hintLater`, `showModal`, `warn` labels,
      sheet/panel renders, offline report;
    - `__bastion` adds `objectives`, `objTarget()`, `giveItem(t, n)` (bag, then depot), `matUp(key)`
      (applies a bench material upgrade as if paid), `takeReserve(t)` (one item from the depot to the
      bag). The existing `give(n)` (coins) is unchanged.
13. Harnesses: update `glsl/perfCity2.ts` (key v3, city save built from `cityStateAt(49)` plus all
    blv 10 instead of the valley-style `mk()`, spots of §5.5 incl. « poste de contrôle » and « camp sud
    nuit », `NIGHT=1`), `move/envCity.ts` (key v3), `move/bootCity.ts` (city ids), `move/cityReach.ts`
    (§5.3 points and scenarios).

14. Create the city progression harness (§5.4) and the M1 check tool run; `Bed.decoFn` is set before the
    first `new Bed` (main.ts L138), with city cache keys distinct from the valley ones.
15. String tests: a Node test runs `placeText` over every string exported by `content/city.ts` (and M2
    stage names, M5 front texts, M6 bubbles) and fails if one changes; `cityProg` logs the strings the
    dictionary changed (`city-strings.txt`) and fails on the forbidden words of §5.4.

Acceptance: §5 checks V1–V3 (valley identical), tsc, city boots with the new layout and no frame
error, `tools/city-plan-check` green, `tools/city-pace` green, the string tests, the progression
harness started individually at the objectives whose mechanics already exist (1, 2, 5, 6, 8, 9, 11, 12,
14, 16, 18 via `cityStateAt(n)`, `FROM=n TO=n`) completes each of them, perf city: 'camp' LV10 day ≤ 262
calls (the I1 line of §5.5) and every spot within budget, cityReach ≥ 99.5 % and cityStart 100 %.

### I2 — Recover the city (plan 4.1–4.5, recruits, crew, offline)

1. New `src/city/game.ts`: `createCityGame(host: CityHost)`; owns SalvageSet, Jam ×3, LootSite ×8,
   later Sectors/Mouths/Generator/Lots/Checkpoint/Chopper; methods `interact(dt, settled)`,
   `update(dt, time)`, `placeLabels()`, `persist()`, `restore()`, `syncDynPads()`, `objCtx()`,
   `helperNodes(job)`, `porterDrop(t)`, `reserveTake()`, `offline(gap)`. `CityHost` gives the main.ts
   services (scene, labels, save, player, world, horde, particles, flyers, near, freeSpace,
   giveToPlayer, putInReserve, grantCoins, gainGems, toast, hintLater, warn, floatText, placeLabel,
   shake, buzz, sfx, makeDyn, dynPads, isBuilt, markBuilt(id) (push + applyBuild + toast + persist),
   persist, renderObjective, nowT, threat, packCoins, testMode).
2. `main.ts interact()` (L3680): after the valley tool block, `if (CITY) cityGame.interact(dt, settled)`
   handles nodes (tool per kind, interval × (1 − 0.12 × up.axe), stats wire/planks/scrap/fuel/cans/
   stone; hit when the player is within `radius` of the node centre), jams (player within 3.2 of a car
   anchor: hits, bonus scrap, the car's solids follow the tow, `markBuilt(def.opens)` when cleared), loot
   sites (gauge, items to bag then reserve, coins, gems, `horde.ambush` from I3a — until then ambush
   ignored; refill times in `save.city.lootAt`, §2.10), pumping water (replaces the fish branch in the
   city: stat water).
3. `player.ts`: `Tool` + 'pliers' | 'siphon' | 'sledge' with models (valley tools untouched).
4. `stations.ts` Converter `second?: { at, accepts }` → `input2: Pile | null`, `pileFor(t)`, update
   consumes `perOutput` from input and 1 from input2; `setVisible` covers input2. main.ts
   `convPending` per Pile; interact feeds input2 at `CP.waterIn`; persist `conv.cook` as
   `[input, output, input2]` (valley tuples length 2).
5. `helpers.ts`: city LOOK/tool from M6; `HelperCtx.nodes?(job)` + `onNode?(n, h)`: in the city
   `lumber` (Hugo) works pallets, then rubble once the quarry is built, and hits active ruin lots;
   `scav` (Sam) works wrecks and poles, and while a jam is the current objective's target and its
   cars are reachable, that jam's cars at half the player's hit rate (bonus 🔩 to the depot); `fisher`
   (Léa) pumps (onFish gives water); helpers walk to node **stands** (`go(stand)`), never to centres;
   idle/spawn at `CP.crewHome`; reachable refuses closed zones and (I3a) red sectors. Valley branches
   unchanged.
6. Porter: city `porterDrop` (wire → workshop, food/water → canteen pile with the lower count, fuel →
   generator tank, scrap → forge, stone → concrete plant, else stall; mesh/brick/metal outputs → depot)
   and `reserveTake` (balance the canteen inputs first).
7. Checkpoint recruits: `Checkpoint` (instanced posed figures, no live Human) shows the person of each
   visible recruit pad on its spot with « Aïcha — jardinière · 🍲 6 » bubbles; pay by standing in the
   circle (existing pad payment); the helper Human spawns when paid.
8. `src/city/offline.ts`: city version of `simulateOffline` (rates §2.11); `offlineGains()` calls it in
   the city; valley `offline.ts` untouched.
9. Quests and stats: increments for wire, mesh (the L4931 line of I1), cans, water, loot, planks,
   genFuel; `RES_ORDER` city.
10. `__bastion.city.state()` returns `save.city` plus live counts (nodes amounts, jam hits, loot floors
   left) for the harnesses.

Acceptance: tsc, V1–V3, city progression harness objectives 0 → 22 in one run (§5.4), the loot refill
round trip in the real game (search the pharmacy… or the supply tent in I2: search, persist, reload,
still empty, `nowT` + 12 min → full), city offline report sane after a simulated 3 h absence
(`lastSeen` moved back), perf city incl. « poste de contrôle ».

### I3a — Streets: sectors, walkers, mouths, city zombies (plan 4.7, 4.8, 4.11 zombies)

1. `zombies.ts`: `Zombie.kind: 'walker' | 'runner' | 'brute' | 'armored'` (brute flag kept); state
   `'idle'` (day walkers, `walkerAim`), `spawnWalker(x, z, home, sector)`, `ambush(x, z, n)`,
   `nearestHostile(p, range)`, `hideWalkers()`, `spawnPick?` hook (city: mouths when the player is in
   the camp, around the player otherwise; bypass `noSpawn` when the mouth says so), `slow?(x, z)` hook,
   `startNight(n, cfg?)` with `{ countMul, runner, armored }`, `onWall(s, at, z)` third argument,
   `onKill?` callback. City SHIRTS. Runners from night 4 (15 %, 30 % from night 8): speed 2.6–3,
   HP ×0.6, dash at 10 m. Armored dead soldiers from night 9 on nights `n % 3 === 1`, ⌈n/8⌉ per night:
   HP ×4, speed 1.1, gear visible, tower damage ÷2 (main `shoot`), drop 1 💊 + coins. Valley defaults
   reproduce 0.22.0 exactly.
2. `main.ts`: threat +3 in the city; `startNight` city: front from `Mouths.front`, toast front text,
   `horde.startNight(threat, { countMul: mouths.countFactor(), … })`; dusk → `hideWalkers`; walkers of
   a sector are spawned (`Sectors.wanted`, total max 12) whenever it is active **in daytime**: at dawn,
   at load during the day, and the moment it becomes active by day (objective reaches `from`, a
   neighbour turns green) — never only at the next dawn; walkers use `walkerAim` with their sector's
   rects and `insideCamp` (leash, §3.5) and never damage walls or structures; `updateCombat` targets
   `nearestHostile` by day in the city; kills of walkers → `Sectors.onKill`, stat walkers,
   renderObjective. Objectives 22 and 40 at night show « 🌙 Les rôdeurs sortent au jour : tiens la nuit »
   at campPad.
3. Sector checkpoint dyn pads `sec:<id>` (when cleared and obj ≥ from + 1); building → `secure`,
   barricades visible, loot doors unbarricaded, helpers allowed, drops allowed.
4. Seals: dyn pads `seal:<group>` per `CP.seals` (after index); building → `Mouths.seal`; offline wall
   wear × countFactor.
5. Mouth labels « 🧟×n » and edge arrows (via `warn` keys `mouth:<id>` refreshed while active).
6. Event spots: one predicate in `city/game.ts`, `spotOk(p)`: the spot is reachable now (zone gates and
   jams: hospital spots after `westRoad`, station spots after `eastRoad`, Rue Haute and beyond after
   `gate`) and its sector is green or null. Every random event goes through it (cache refills, random
   airdrops, rescues; a rescue falls back to the nearest valid spot; no valid spot → no event that
   day). Node unit test of the predicate on `cityStateAt(0)`, `(22)` and `(41)`.
7. `__bastion.city.killWalkers(id)` for the harness.

Acceptance: tsc, V1–V3, progression 22 → 28 (incl. 24 pharmacy, 25 radio, 26 fence tier 2, 27
seal), where objectives 22 and 40 are run **without** `killWalkers`, starting mid-day, the player
shooting the walkers the arrow points at, each within 240 s; a walker-leash run (player working at the
north-wall mirador pad with the north gate open for 120 s by day: no wall damage, no walker inside the
camp); perf city with `NIGHT=1` at the Rue Haute.

### I3b — Power, ruin lots, families (plan 4.6, 4.9 families/residents, 4.10)

1. Generator (M4) wired: tank pile in `interact` (fuel drop, stat genFuel), `applyBuild('power')`,
   `applyLighting` drives pools/lamps/masts, HUD gauge ⚡ next to the clock (orange when
   `nightsLeft < 1`), toast « Le groupe tousse : plus de carburant ! », helpers keep working at night
   while `on`, horde `slow` hook and `dmgMul` in `shoot` for towers/soldiers, electrification on wall
   hits (35 %, knockback 1.5 m, damage 1 + threat/4, sparks), daytime pump boost.
2. Ruin lots (M3 + M7 stages): `RuinLot` per side, active from `from`; hits from the lot spots with the
   sledge (stone/wire/plank to the bag, stat demolish); Hugo helps; cleared → camp level pad allowed;
   `applyRefugeRuins` replaced in the city by lot state.
3. Families: from objective 32, once per day, only while `freeTents ≥ 1 + (HOUSED not yet built)`
   (§2.6) and `families < 4`: one dyn pad keyed `family` at `CP.checkpoint.family`, cost 3 🍲 + 3 💧, a
   family group waits (Checkpoint 'family', 3–4 figures); at dusk the group leaves and the pad is
   hidden, not dropped (paid amounts kept for the next family). Accepted → the pad is dropped,
   families++, residents += 4 (max 16), the family occupies a tent for good;
   `ResidentCrowd.setCount(residents)` (6 figures shown at most); dawn income 3 × (1 + day/10) per
   resident → `market.addCash`; `Market.spawnMul = 1 + min(0.3, 0.01 × residents)` (stations.ts field
   defaulting to 1).

Acceptance: tsc, V1–V3, progression 28 → 33, a family test (from `cityStateAt(33)` with house1 built
and Léa not recruited: no family pad until a second tent is free; pay 2 🍲, reach dusk, the next
family's pad shows 2 🍲 already paid), perf city camp lv 2 at night with power on and the worst case of
§5.5 (2 recruits + a family waiting + 6 residents shown).

### I4 — Hospital, soldiers, interchange, materials, helipad (plan 4.11 soldiers, 4.12; objectives 33–49)

1. `humans.ts` hat style 3 (helmet: dome + small rim); soldiers use it; `hireHunter` in the city pays
   `CITY_HUNT_COST` (coins + meds) with `canAfford`/`spend`; panel texts per map; zone « Hôpital ».
2. Hospital: jam hospital → `westRoad` (nav, E-gate chain, ER mouth `needs`), greenhouses (Bed
   tomato), loot hosp enabled, hospital fence works (`CITY_FARM_WALL`), farm towers.
3. Interchange: sector echangeur (from I3a) objective 40, market jam → `eastRoad` (station, shelves
   enabled, east customers, loot stock), quarry/brickworks/foundry pads with city models, rubble nodes
   enabled by `quarry`, fence tiers 3–6.
4. Helipad: `applyBuild('helipad')`; each dawn (and at once when built) `Chopper.fly` over the pad and
   drop a crate with a **second** `Airdrop` instance (`faucon`), pre-created at startup in the city
   only, with its own landing and pickup handler (not `giveLoot`): 2 💊, 3 🥫, 4 ⛽, 6 ⛓️, `0.3 ×
   packCoins` × heli bonus, 1 💎 (save.city.dropDay). The random airdrop keeps the existing instance, so
   a random drop and Faucon's can coexist. Random airdrops use the `spotOk` predicate (I3a step 6); the
   4 h chest grant may trigger a cosmetic flyover.
5. Camp levels 3 and 4 with lots and the hangar in the yard.

Acceptance: tsc, V1–V3, progression 33 → 50, perf city at the hospital and the camp lv 4.

### I5 — Your pickup, the chapter's end, polish (plan 4.14 city half)

1. Pickup stages from `pickup1..3`; `pickup3` → city victory, at the next dawn (or at once if it is
   day): the caravan leaves and the customers are cleared as at dusk, then `Pickup.drive(−52, 6)`: the
   pickup pulls out west along the corridor (z 18.0) while `camFocus` follows it from three-quarters
   above; then the modal « Chapitre 2 terminé » with stats, the line « La route du retour vers la ville
   passera par le garage de la vallée, dans la prochaine version. Ta partie en ville reste
   sauvegardée. », and two buttons « 🏡 Retour à la vallée » (persist + `travelTo`) and « Rester en
   ville ». The pickup is then back at its spot; `save.won` (threat keeps rising); afterwards a
   permanent zone at `busPad` offering « 🏡 Retour à la vallée » (stand 1 s → confirm modal that repeats
   the line above). `'ch2'` is written to `dernier-bastion.chapitres` (§2.10; profile untouched).
2. Zone verte (lv 5) merge with the hospital (existing mechanics, city texts).
3. Polish: emoji fallback test (➰ → 🔗, ⛓️ → 🔗) at startup, `placeText` review of
   `city-strings.txt` (agreement), originality review of every string and model, the forbidden-word
   grep over `src/content/city.ts`, `src/city/*.ts`, `src/power.ts`, `src/sectors.ts` (the §5.4 list,
   including « pompeuse »), perf pass to the budget at every harness spot (day, `NIGHT=1`), nav pass.

Acceptance: tsc, V1–V3, progression 0 → 53 in one run with the forbidden-word scan, perf city all
spots ≤ 380 k / ≤ 310, cityReach ≥ 99.5 % and both cityStart scenarios 100 %.

---

## 5. Verification plan

All harnesses live in the scratchpad (`/tmp/claude-0/-home-user/783921fe-68c2-5db5-b3c8-4d0db24fe47d/scratchpad`),
import the real `src/main.ts` with the fake WebGL/DOM, and are rebuilt after each change.

### 5.1 V1 — valley snapshot (new, created at the start of I1)

`move/valleySnap.ts` (env.ts, valley save of trips `c4f2t`): writes JSON of `L`, `CAMP`, `FARM`,
`STATION`, `POND`, `BLOCKS`, `SPAWNS`, `PADS`, `CYCLE_FROM`, `UPGRADES` (effects 0..max as strings),
`ITEMS` (valley keys only), `BIN_TYPES`, `TIERS`, `BDEFS` with `bCost(d, 2..10)`, `stageName(d, 1..10)`,
`bonusText(d, 1..10)`, `QUESTS` (goal 1..20), `LEVELS`, `CREW`, `RADIO`, `OUTFITS`, `WEAPONS`,
`HUNTERS`, `HUNTER_COST`, `HUNTER_LV`, `MERC`, spots, and from `__bastion`: objectives (icon, text),
pads ids, EXT ids/costs, world solids and walls (count + rounded position hash), B keys, stall bins.
Baseline from 8d55e55 (built in a `git worktree`); after every package the diff must be empty except
keys listed as appended (`ITEMS` city members are excluded by construction).

### 5.2 V2/V3 — valley perf and movement (existing)

- Perf: `LV=10 node perfCity2.mjs` → camp 389k/286, camp est 424k/237, ferme 307k/247, etang 254k/179
  (identical numbers).
- Trips: `./build.sh trips && SCEN=c4f2t node trips.mjs` → 381/382.

### 5.3 City navigation (updated in I1)

`move/cityReach.ts`, pairwise `route()` walks with the player physics; list every failure. Points are
stands and zones, never node or car centres.

- `SCEN=c4f2` (all gates open, camp lv 4, farmLv 2; ≥ 99.5 % arrive): campCentre (0,6), reserve
  (−3.4,5.05), cantineVivres (5.6,−3.2), cantineEau (11.2,−3.2), cantineService (6.2,1.1), atelier
  (−11.4,−3.0), atelierService (−8.0,−0.9), reservoir (11.6,−6.6), groupeUp (10.3,−9.8), comptoir
  (−8.6,9.0), etabli (−8.6,4.4), pickup (16.4,13.4), recrue (7,13), famille (−0.8,15.0), caravane
  (−18.2,16.0), poteauSud (−14.8,14.8), poteauEst (21,12.2), poteauGuerite (−3.4,16.4), poteauQuai
  (−3.0,27.6), poteauRuelle (−21.0,10.0), palette1 (−16.0,13.0), palette5 (−24.4,14.0), epave1
  (−6.8,19.9), epave2 (−22.2,19.9), epave4 (15.2,19.9), reservoirVoie (−16.6,19.9), radio (−11.4,−13.6),
  rueHaute (3.6,−15), pharmacie (−8,−18.3), laverie (−15,−18.3), quincaillerie (9,−18.3), bureaux
  (15.4,−18.3), hall (10,−34.4), square (−11,−42.5), metro (−9.4,−34), centre (0,−33), echangeur
  (21,−26), sousPont (26,−40), chantier (31.6,−12.6), gravats (36.8,−19.0), centrale (37.6,0.4), depot
  (29.5,3.0), pompes (32.7,10.6), stock (48,13.8), rayon1 (38.5,15.5), rayon2 (41.5,16.5), rayon3
  (44.5,13.3), fonderie (29.2,23.8), epaveStation (39.9,21.4), hopitalPortail (−35.6,13.6), serre
  (−32.4,7.6), helistation (−30.6,−1.4), urgences (−35.4,−7.6), pharmacieHopital (−39.6,−7.2), quai
  (−9.4,27.4), quaiOuest (−14.8,27.6), lotEst (20.6,0), lotOuest (−20.6,6).
- `SCEN=cityStart` (save `cityStateAt(3)`: north truck in place, hospital and market jams in place,
  ruin lots intact, camp lv 1; 100 % required): campCentre, comptoir, etabli, cantineVivres, atelier,
  atelierService, cantineService, the 4 recruit spots, famille, north jam stand (0,−9.6), poteauSud,
  poteauEst, poteauGuerite, poteauQuai, poteauRuelle, palette1, palette5, palette2 stand (29.5,3.0),
  epave1, epave2, epave3 (−37.6,19.9), epave4, reservoirVoie, tank2 (10.6,19.9), tank3 (−44.4,19.9),
  quai, quaiOuest, caravane, and the first-car stands of the hospital (−42.7,16.0) and market (19.6,15.1)
  jams.
- `SCEN=cityStart23` (save `cityStateAt(23)`): the cityStart points plus radio, rueHaute, pharmacie,
  laverie, quincaillerie, bureaux, pole3 (−17.6,−15.6), pole4 (13.8,−16.2); 100 % required.

### 5.4 City progression harness (new, created in I1, extended by I2–I5)

`move/cityProg.ts`: boots the city with `cityStateAt(FROM)` (test mode on, key v3), then plays
objectives FROM..TO in one process with `SIM.scale = 4`: target = `objectiveBlock()?.at ??
objective.target()`; walk there with `route()` and the player physics (cityReach walker); stand still;
per-index recipe overrides: inject bag items (`__bastion.giveItem(t, n)`; coins with the existing
`__bastion.give(n)`), force night/day, kill a sector's walkers (`__bastion.city.killWalkers(id)`, except
for objectives 22 and 40, which are played by shooting), apply a bench material upgrade
(`__bastion.matUp(key)`), take from the depot (`__bastion.takeReserve(t)`), wait; `__bastion.city.state()`
for assertions. Pass: each objective advances within 240 s of simulated time, no frame exception, no
NaN position, the target is non-null, outside BLOCKS and reachable. Prints a line per objective (time,
recipe, ok) and a summary.

The harness also collects every string shown (toasts, hints, modals, objective line, pad labels,
warn labels, and the HTML of the bench sheet, the building panel of each built building, the hunters
panel and the offline report, each opened once) and fails on any match of
`/(?<!\p{L})(bois|rondins?|palissades?|scieries?|bûcherons?|étals?|réserves?|armureries?|maisons?|abris?|cuisines?|soupes?|blé|pains?|poissons?|pêch\p{L}*|fermes?|forêts?|haches?|chasseurs?|moulins?|pompeuse)(?!\p{L})/iu`
(letter lookarounds, so « fermé », « empêcher », « réservoir » pass). It writes the strings changed by
`placeText` to `city-strings.txt` (§2.9).

The economy is checked without injection by `tools/city-pace.ts` (§3.1), not by this harness.

### 5.5 City perf (every package)

`CITY=1 LV=10 node perfCity2.mjs` (and `NIGHT=1`, `ONLYCAMP=1`, `CHECK=1`): every spot ≤ 380 k
triangles and ≤ 310 draw calls (harness count: both passes); `CHECK=1` reports no NaN/buried geometry.
Spots: camp (0,0), camp est (12,0), **poste de contrôle (4,14)**, **camp sud nuit (0,8) with `NIGHT=1`**,
rue haute (0,−16), rue basse (−10,−33), square (−12,−42), sous le pont (26,−30), avenue est (21,−24),
chantier (40,−25), depot (33,−2), hopital (−35,0), quai (2,27.6), supermarche (36,18), voie ouest
(−40,17). With `WORST=1` the harness save is the worst case of the new systems: camp lv 4, every
building at blv 10, 2 recruits and a family waiting at the checkpoint, 16 residents (6 shown), power on
with fuel, the three jams in place; otherwise the plain `cityStateAt(49)` save with every building at
blv 10. The crew in the harness save stays the valley convention (farmer and lumber, as in the valley
numbers 389k/286), so city and valley figures compare.

Measured on 0.22.0 at 'camp' LV10 (day): 294 calls, of which ≈ 168 are the shadow pass; 4 valley
planters ≈ 34, 2 crew Humans ≈ 30 (≈ 15 per Human, both passes), the player ≈ 33. So a live Human per
waiting recruit or family member would cost ≈ 15 calls each: never do that (M6 uses 2 instanced
meshes for all of them).

Draw-call budget at 'camp' and 'camp sud nuit', LV10, worst case (harness count, both passes):

| part | day | night |
|---|---|---|
| I1 baseline: layout, city buildings, Refuge decor, palisade, crew of 2, player | ≤ 262 | ≤ 262 |
| Checkpoint (recruits + family) | 2 | 2 |
| ResidentCrowd | 2 | 2 |
| salvage nodes in view | 8 | 8 |
| jams (3) | 6 | 6 |
| loot shutters + green circles | 2 | 2 |
| mouths (lids, seal visuals) | 4 | 4 |
| ruin lots (stages) | 2 | 2 |
| power (lamp heads; + pools 1 and halos 4 at night) | 1 | 6 |
| pickup | 6 | 6 |
| chopper (only while flying) | 3 | 0 |
| sector barricades | 2 | 2 |
| **total** | **300** | **302** |

The I1 baseline (≤ 262, i.e. 32 below 0.22's 294) is paid by: planters as one merged deco mesh each
(the valley planter deco is several meshes), every ≤ 0.6 m or flat decor without shadow, the 0.22
`refuge()` props replaced by `refugeDecor` (≤ 8 calls), the radio pylon, depot ruin block, forest,
windmill and wheat models gone from the city, and city building aspects at ≤ 3 meshes. If I1 lands above
262, the excess comes out of the pickup's and the salvage nodes' shadows before any later package
starts. Each later package checks its own line of the table at 'camp', 'poste de contrôle' and 'camp
sud nuit'.

### 5.6 Static checks

`npx tsc --noEmit` clean after every package; `tools/city-plan-check.ts` green after any coordinate
change; `tools/city-pace.ts` green after any cost, node or regen change; the `placeText` idempotence
test and the forbidden-word grep of city sources; grep of new strings for real names/brands (review list
in I5).

---

## 6. Work packages

| id | kind | title | files |
|---|---|---|---|
| M1 | module | Plan et contenu de la ville | src/city/types.ts, src/city/plan.ts, src/city/geom.ts, src/content/city.ts, tools/city-plan-check.ts, tools/city-pace.ts |
| M2 | module | Bâtiments de la ville : modèles, aspects, ruines | src/city/buildings.ts, src/city/beds.ts |
| M3 | module | Récupération, bouchons, terrains, fouilles | src/city/salvage.ts, src/city/loot.ts |
| M4 | module | Groupe électrogène, flaques de lumière, hélico Faucon | src/power.ts, src/city/chopper.ts |
| M5 | module | Secteurs, rôdeurs, bouches de la horde | src/sectors.ts, src/city/mouths.ts |
| M6 | module | Réfugiés, équipe, objets et pick-up | src/city/refugees.ts, src/city/crew.ts, src/city/items.ts, src/city/pickup.ts |
| M7 | module | Décor du Refuge et ruines à démolir | src/city/camp.ts |
| I1 | integration | Bascule : nouveau plan, tables par carte, économie et bâtiments | layout, items, progress, blevels, meta, hunters, palisade, city/fence, stations, events, resources, city/world, main + harness updates |
| I2 | integration | Récupérer la ville (4.1–4.5), recrues, équipe, hors ligne | src/city/game.ts (new), src/city/offline.ts (new), main, stations, helpers, player |
| I3a | integration | Rues : secteurs, rôdeurs, bouches, zombies de la ville | zombies, main, city/game |
| I3b | integration | Courant, ruines du Refuge, familles | main, city/game, stations, style.css |
| I4 | integration | Hôpital, soldats, échangeur, matériaux, hélistation | humans, hunters, main, city/game |
| I5 | integration | Ton pick-up, fin du chapitre, finitions | main, city/game (chapters key `dernier-bastion.chapitres`, no progress.ts change) |

Order: M1–M7 in parallel; then I1 → I2 → I3a → I3b → I4 → I5. Each integration package commits when
its acceptance passes. Briefs: see the run's package list (they reference the sections above).

---

## 7. Revision 2 — review log

Two critics reviewed revision 1 against the code (8d55e55). Every claim was checked; the checker
(`check.mjs`) was extended so the geometric ones are now caught automatically (mutation-tested).

### 7.1 Accepted (where it is fixed)

| # | finding | fix |
|---|---|---|
| 1 | wreck/tank centres inside the jam BLOCKS: `route()` cannot reach them (13/27 trips failed) | `stand` on every `NodeDef` and `JamCar` (§1.5, §3.0); targets, helpers and harnesses use it; rule 10 |
| 2 | shelves inside the closed supermarket box (37/72 trips) | racks dragged onto the parvis, `CP.store`, rule 6b. The nested nav region alternative is rejected: `route()` assumes disjoint regions, a region inside STATION would send walkers out through the station gate |
| 3 | north jam target behind the closed gate | `jamTarget('north')` = (0, −9.6) inside; hit test = distance to the car anchor ≤ 3.2 (3.0 from there) |
| 4 | ER mouth in the 1 m slot between yard fence and hospital block | mouth (−36, −10.2) in the yard, seal pad (−35.4, −7.6); rule 11 |
| 5 | one collision circle of radius `EXT.r` per extension | `CP.foot` circles in `applyCampLevel` (§2.6, I1); `EXT.r` = build-site size only |
| 6 | ⬆️ zones on the mesh, ration and fuel piles (both critics) | service zones: workshop (−8.0, −0.9), canteen (6.2, 1.1) (pads, ⬆️ and repair pads), generator ⬆️ (10.3, −9.8); rule 3 covers every `CP.up` |
| 7 | section repair anchors inside solids | `repairStand()` (M1 `geom.ts`) for the objective and the harness; rule 12 at every camp size |
| 8 | checkpoint people as live Humans blow the draw calls (both critics) | 2 instanced meshes for all waiting figures; budget table and new spots (§5.5); measured: ≈ 15 calls per Human, shadow pass ≈ 57 % |
| 9 | day walkers pulled onto the fence / through the open north gate | leash in `walkerAim` (out-parameter), idle walkers never damage walls (§3.5, I3a) |
| 10 | loot refill times not persisted (both critics) | `CitySave.lootAt` (§2.10, §3.0, §3.3) and a round-trip test |
| 11 | families taking Sam's/Léa's tent; paid amounts lost at dusk (both critics) | tent occupancy rule, caps 4/16, crowd shows 6, pad keyed `family` hidden at dusk (§2.6, I3b) |
| 12 | `chapters` lost because `writeSave` rebuilds the profile | own key `dernier-bastion.chapitres`; `Profile`/`writeSave` untouched (less valley code touched than a merge) |
| 13 | mesh counted as planks (L4931) | `save.stats[CITY ? 'mesh' : 'planks']` (I1) |
| 14 | `CarModel` truck/ambulance missing in `cars.ts`; one radius per car | model mapping without editing `cars.ts`; `JamWreck.solids` follow the tow (§3.3) |
| 15 | one merged pool mesh cannot hide pools; halos | sorted quads + `setDrawRange`, colour-driven brightness, 4 `glow()` halos counted (§3.4) |
| 16 | single `Airdrop` shared with Faucon | second instance, own handler (I4) |
| 17 | `siteOf` reach too short for the dormitory | `CP.reach` from the footprints (§1.5, I1) |
| 18 | `busSolids` bigger than the pickup | `bus.solids()` = `CP.foot.bus`, convoy skipped (I1) |
| 19 | static 0.22 manholes doubled; sewerW in the queue | lids removed (I1.11), sewerW (−12.6, 16.8): the suggested (−8.6, 17.8) is 0.6 m from the out lane |
| 20 | fractional days; migrations in `cityStateAt` | `Math.floor`, built on `freshSave()` + `CITY_START` (§2.8) |
| 21 | hook names clash with `give(n)` | `giveItem`, `matUp`, `takeReserve`, `city.killWalkers`, `city.state` (I1, I2, I3a) |
| 22 | hospital tow slot on the burnt bus | slots (−48.6, 24.0), (−43.2, 24.2), (−38.2, 25.4); adding the bus to the plan also showed wreck2 overlapping it: wreck2 → (−22.2, 21.4) |
| 23 | expressway lamps in the R3 strip and on the recruit spots | no lamp for \|x\| < 20, `busy` checks every spot, zone and stand (I1.11) |
| 24 | per-frame allocations | `walkerAim` out-parameter; one reused vector per objective (I1, M1) |
| 25 | 4 🥫 = 24 🪙 < 25 🪙 planter; objectives pointing at empty piles | 5 🥫, planter 20 🪙; chained targets for 10, 17, 47 and a one-time hint (§2.8) |
| 26 | wire supply far below demand | pole 8 ➰, one every 6 s; poles 7–9 and pallet 5 open from the start; `tools/city-pace.ts` (analytic, no injection, fails over 6 min). The extra « grillage arraché » lot node is not added: the lots already yield wire when demolished, and the estimate (≈ 30 ➰/min) passes |
| 27 | planks repairing canvas and steel | `CITY_REPAIR` and `cityBCost` by material; some pad costs too (§2.7, §2.8, §2.9) |
| 28 | « pompeuse » | « la fontainière » everywhere; grepped in I5 |
| 29 | valley words through 7 `placeText` calls only | sinks, revised dictionary, idempotence test, forbidden-word scan (§2.9, §5.4). The check also found that the 0.22 dictionary would turn « la station de pompage » into « le supermarché de pompage » and « Ici la vallée » into « Ici la ville »: both fixed |
| 30 | walkers only at dawn | spawned when a sector becomes active by day; night text (§2.8, I3a); harness plays 22 and 40 by shooting |
| 31 | Act 1 replays the valley; identical prices | reordered and repriced (§2.8; act totals within ±5 %) |
| 32 | no tents in view before lv 2 | torn standing tent rows in both ruin lots from objective 0, collapsed canvases inside (§3.7). A row against the north wall is rejected: no repair place for those sections (rule 12) |
| 33 | height caps missing | §3.2 and `check2.mjs`; the pumping station is capped at 1.8 m opaque (3.0 hides its own pad, R1) |
| 34 | event spots in red or locked areas | `spotOk` predicate (I3a step 6) |
| 35 | reachability only tested all-open | `SCEN=cityStart` and `cityStart23` (§5.3) |
| 36 | mercenary rest on the mirador pad | `CP.mercRest` (6.0, −7.6); the suggested (6.8, −8.6) is 0.3 m from Aïcha's rest spot |
| 37 | seal visuals and the queue | non-colliding, ≤ 0.6 m (§1.5, §3.5) |
| 38 | Sam does not help with jams | Sam works the current jam at half rate (I2) |
| 39 | no drive-away; no word on the way back | `Pickup.drive`, modal line (I5). « Passe par le menu » is not written: the travel button is test-mode only |
| 40 | valley caravan cart in the city | `cityCaravanCart` (M6, I1 step 9) |
| 41 | « litres » for jerrycans | « bidons » |

### 7.2 Rejected

- **West-first expansion** (lv 2 toward the hospital). The approved plan keeps the engine rects and
  the east-then-west order; objective 35 needs the command post, which lives in the east strip at
  lv 2. Swapping means moving the command post, the quarantine tent, the soldiers' posts and tower pads,
  and validating a fifth camp size in `nav.ts` and `Palisade`, for a difference that only shows when
  zoomed out. The owner's complaints (interior, economy, materials, words) are all addressed above.
- **Nav region for the supermarket** (see 7.1 #2), **lot wire node** (#26), **tent row on the north
  wall** (#32), **pumping station 3.0 m** (#33): reasons given in the table.

### 7.3 Departures from the approved plan (to tell the owner in the run summary)

- Act 1 order: after the first sale, the north truck, wire and the fence come first; the planter (20 🪙)
  comes after them and the pallets before the bench.
- Every city coin price differs slightly from the valley's (per-act totals within ±5 %); building
  bases and bench item prices too.
- Léa is « la fontainière » (the plan's « pompeuse » is vulgar slang).
- The supermarket shelves lie on the parvis (the store cannot be entered); « Stock du supermarché »
  instead of « Réserve du supermarché ».
- The supply tent gives 5 🥫 (plan: 4). 9 poles instead of 6, each 8 ➰ regrowing one every 6 s;
  5 pallet piles instead of 4.
- Repairs and several costs use mesh, wire or scrap instead of planks where the object is canvas or
  steel (dormitory, canteen, mirador, greenhouses, workshop; pads of the canteen, dormitory, pumping
  station, greenhouses, command post, quarantine tent).
- Stage names « Remorque-cantine », « Cantine en conteneur », « Mirador de tôle ondulée », « Serre
  verticale ».
- The ER zombies come out inside the hospital yard; the ER seal pad moved accordingly.
