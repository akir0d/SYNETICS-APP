# Dernier Bastion — conventions de travail

Jeu web (Three.js + Vite) empaqueté pour Android avec Capacitor 7 (`android/`).

## Ligne de travail : la 2.9

Depuis la 2.9.1, on part de la **2.9.0 du propriétaire** (`v2.9.0/`, voir `v2.9.0/FICHE.md`) :
le jeu y est du JavaScript **déjà compilé** (`v2.9.0/assets/public`), modifié directement version
après version. Les sources TypeScript de `src/` sont l'ancienne ligne (0.27.x) et ne servent plus à
l'APK. Toute modification du moteur se fait dans `v2.9.0/assets/public/assets/index-*.js` **et**
dans `v2.9.0/normal/index-*.js` (édition sans menu de test), de même pour `edition.css`.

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

## Monétisation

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
