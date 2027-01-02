# Dernier Bastion 2.9.0 : fiche du dépôt

Le dossier reprend tel quel le projet 2.9.0 du propriétaire (`Dernier-Bastion-projet-2.9.0.zip`),
avec en plus l'APK signé qu'il a installé (`dernier-bastion-2.9.0.apk`). Le mode d'emploi
complet est dans `LISEZ-MOI.md`.

## D'où vient cette version

- `base.apk` est exactement l'APK **0.27.1 fast** de ce dépôt (commit `eaeae59`, même empreinte
  SHA-256 `b1c02a38…b9d1`).
- Les versions 1.2 à 2.9 ont été faites en modifiant directement le JavaScript compilé de cet APK
  (`assets/public/assets/index-DANPV-fW.js`). Elles ne passent pas par les sources TypeScript de
  `bastion/src`, qui en sont restées à leur propre ligne (0.27.2).
- Il n'y a ni sources TypeScript ni projet Gradle pour la 2.9.0. `build.py` remet le jeu dans
  `base.apk`, et ne touche pas au code Android.
- `assets/public` est identique au contenu de l'APK installé. `normal/` contient l'édition sans
  menu de test (`python3 build.py --sans-tests`).

## Fiche de l'APK installé

| | |
|---|---|
| Identifiant | `com.dernierbastion.jeu.monde` |
| Version | 2.9.0 (versionCode 290) |
| Android | compileSdk et targetSdk 35 |
| Permission | Internet seulement |
| Modules natifs | aucun (pas de pub, pas de paiement, pas de notification) |
| Certificat de signature, SHA-256 | `6965541f022ac7d91b61128aeb6018361e98bbb3b228ac81ff4e496d717730fa` |

Pour installer une version modifiée par-dessus celle-ci sans perdre la sauvegarde, il faut garder
cet identifiant et signer avec la même clé. Cette clé n'est pas dans le dépôt, ni dans l'archive
du projet. Ce n'est ni la clé de debug du projet (`f668…90e5`) ni la clé de publication générée
plus tôt (`C3:92…1A:EF`).

## Changements apportés depuis la 2.9.0

- **2.9.1** : la 2.9.0 est reconstruite avec le projet Android du dépôt (`npm run apk`), sous
  l'identifiant et la clé des versions de test (`com.dernierbastion.jeu.debug`).
- **2.10.0** : `assets/public/play29.js` (pubs AdMob, achats Google Play, export et import de la
  partie), branché dans les deux éditions par `tools/patch29.py`. Traductions ajoutées dans
  `en26.json`, puis `pack_lang.py`. Android 16 (API 36).
- **2.11.0** : prologue au Refuge, premier jour plus court, notifications, écran « Bon retour »
  enrichi (`tools/patch210.py`).
- **2.12.0** : passe de saison gratuit et Élite, week-ends à ⭐ doublées, offre de bienvenue
  limitée à 72 h (`tools/patch212.py`).
- **2.13.0** : atouts de nuit, boss de chapitre (le Colosse), trois armes de plus et leur
  évolution, ralenti, série d'éliminations, vibrations (`tools/patch213.py`, `@capacitor/haptics`).
- **2.14.0** : missions de la semaine, série de jours, retour après absence, album du survivant,
  objectif suivant (`tools/patch214.py`).
- **2.15.0** : offres au bon moment, échelle et roue du ravitailleur, se relever la nuit, prime de
  l'aube, relance des atouts, effets visuels (`tools/patch215.py`).
- **2.16.0** : carnet du bâtisseur, commande du marché indexée, caravane du jour, clients et VIP
  plus fréquents avec le camp (`tools/patch216.py`).
- **2.16.1** : en ville, « Gérer les matériaux » ouvrait la pause au lieu de la page de vente
  (`tools/patch2161.py`).
- **2.16.2** : médicaments en trop vendables au dépôt (ville) ; couper ou casser attend 0,5 s
  près de la ressource (`tools/patch2162.py`).
- **2.17.0** (UI-1) : écran de jeu désencombré, dépôt replié, caravane en rond, pause et radio
  réordonnées, boutique sans offre grisée, chances de la roue sur « ? », bilan en phrases
  (`tools/patch217.py`, `docs/interface.md`).
- **2.18.0** (UI-2) : Journal en 4 onglets et « Tout prendre », saison en piste, panneau Commerce
  à l'étal, aide en 6 fiches, boutique rangée, menus en papier crème (`tools/patch218.py`).
- **2.19.0** (UI-3) : Journal en carnet, radio en poste, boutique chez Basile, dépôt en caisse ;
  icônes dessinées au lieu des emoji dans les menus ; voix d'Iris (`tools/patch219.py`,
  `tools/icons33.py`, `design/icones-33.md`).
- **2.20.0** : en ville, chantier facultatif « Bâtir le garage du Refuge » (objectif 48) : l'abri en
  ruine devient un garage, chantiers du pick-up −25 % de pièces (`tools/patch220.py`).
- **2.21.0** : en ville, au niveau 5 du Refuge, chantiers facultatifs « Réparer le garage des
  ambulances » (le retour à la vallée part de là, et seulement de là) et « Équiper l'hélistation »
  (caisses du Faucon +50 %, expéditions annoncées) (`tools/patch221.py`).
- **2.22.0** : paiement en restant dans le rond (matériaux après 1 s, argent 1 s après), plus de
  page « Chantier » (`tools/patch222.py`).
- **2.22.1** : premier coup 0,5 s après s'être arrêté, plus rien coupé en marchant ; cadence d'avant
  (`tools/patch2221.py`).

`build.py` reste celui du projet d'origine : il ne connaît ni les modules natifs ni la nouvelle
signature. Pour construire, utiliser `npm run apk` (test) ou `tools/aab.sh` (Google Play).
