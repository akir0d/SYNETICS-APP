# Publier Dernier Bastion sur Google Play

Ce qui est prêt dans le dépôt, puis ce qui reste à faire, dans l'ordre.

## Prêt

- **Pubs récompensées** AdMob, avec consentement RGPD (UMP), derrière les boutons 📺 du jeu
  (`v2.9.0/assets/public/play29.js`, branché par `tools/patch29.py`).
- **Achats** Google Play Billing : pack de démarrage, sans pub, ravitaillement mensuel et cinq
  packs de gemmes. Les achats s'enregistrent avant d'être validés auprès de Google : une coupure ne
  fait rien perdre. Ils valent pour les deux cartes.
- **Notifications locales** (coffre prêt, réserve pleine, rappels), jamais la nuit, avec une
  demande d'autorisation après la deuxième nuit tenue. Aucune donnée ne quitte le téléphone.
- **Export et import de la partie** (Réglages) pour changer de téléphone. La sauvegarde Android de
  Google reste active.
- **Version Store** : `tools/aab.sh` construit l'AAB sans menu de test, identifiant
  `com.dernierbastion.jeu`, cible Android 16 (API 36).
- **Dossier de fiche** : `store/fiche-play.md`, `store/confidentialite.html`,
  `store/securite-des-donnees.md`, `store/visuels/`.

## À faire par le propriétaire

1. **Compte Google Play Console** (25 $ une fois) : https://play.google.com/console
2. **Compte AdMob** : https://admob.google.com
   - Ajouter l'appli Android, puis créer un bloc d'annonces **avec récompense**.
   - Noter l'**ID d'application** (`ca-app-pub-…~…`) et l'**ID du bloc** (`ca-app-pub-…/…`).
   - Dans **Confidentialité et messages**, créer le message RGPD (Europe).
3. **Créer l'appli** dans la Play Console : nom « Dernier Bastion », jeu, gratuit.
4. **Envoyer le premier AAB** en test interne. La version actuelle montre des pubs de test.
   Activer la **signature d'application par Google Play** (proposé par défaut) : Google garde la
   clé de signature, et la clé d'envoi pourra être réinitialisée si elle est perdue.
5. **Créer les 14 produits** (Monétiser → Produits → Produits intégrés), avec exactement ces
   identifiants :

   | Identifiant | Nom | Prix conseillé |
   | --- | --- | --- |
   | `starter` | Pack du survivant | 1,99 € |
   | `noads` | Sans pub | 3,99 € |
   | `monthly` | Ravitaillement mensuel | 4,99 € |
   | `pass_elite` | Passe Élite (une saison de 28 jours) | 4,99 € |
   | `gems_s` | Bourse de gemmes (80) | 0,99 € |
   | `gems_m` | Coffret de gemmes (500) | 4,99 € |
   | `gems_l` | Malle de gemmes (1 200) | 9,99 € |
   | `gems_xl` | Trésor de gemmes (2 800) | 19,99 € |
   | `gems_xxl` | Réserve du bastion (7 500) | 49,99 € |
   | `pack_secours` | Pack de secours (150 💎 et pièces), proposé 24 h après une nuit avec K.O. | 0,99 € |
   | `pack_colosse` | Pack du Colosse (350 💎, pièces, Balles dorées), proposé le jour du Colosse | 1,99 € |
   | `echelle_1` | Échelle du ravitailleur, case 2 (150 💎 et pièces) | 0,99 € |
   | `echelle_2` | Échelle du ravitailleur, case 4 (450 💎, Tir plasma) | 2,99 € |
   | `echelle_3` | Échelle du ravitailleur, case 6 (900 💎, Traînée de givre) | 4,99 € |

   Tous sont des produits intégrés (pas des abonnements). Le jeu consomme lui-même les gemmes, le
   ravitaillement, le Passe Élite, les deux packs et les cases de l’échelle, qui peuvent donc être
   rachetés (le passe et l’échelle, à chaque saison).
6. **Testeurs de licence** (Paramètres → Test de licence) : ajouter ton adresse Google pour
   tester les achats sans être débité.
7. **Test fermé** : un compte personnel récent doit faire tester l'appli par **12 testeurs pendant
   14 jours** avant de pouvoir passer en production. Profiter de ces deux semaines pour regarder
   combien de joueurs reviennent le lendemain et la semaine suivante.
8. **Remplir la fiche** et les formulaires : classification, public cible, sécurité des données,
   annonces, politique de confidentialité (adresse publique).
9. **Construire l'AAB de production** avec les vrais identifiants AdMob, puis l'envoyer :

   ```sh
   BASTION_KEYSTORE=/chemin/dernier-bastion-upload.jks BASTION_KEYSTORE_PASSWORD='…' \
   ADMOB_APP_ID='ca-app-pub-…~…' ADMOB_REWARDED_ID='ca-app-pub-…/…' \
   bash tools/aab.sh
   ```

10. **Lancement progressif** : d'abord 1 ou 2 pays, puis le reste du monde si les chiffres tiennent.

## Pas encore fait

- **Statistiques et rapports de plantage** : il faut un projet Firebase (gratuit) au nom du
  propriétaire, puis son fichier `google-services.json`. Sans ça, on ne voit pas où les joueurs
  abandonnent.
- **Vidéo de la fiche** : à filmer sur téléphone (voir `fiche-play.md`).
