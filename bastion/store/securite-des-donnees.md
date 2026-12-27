# Formulaire « Sécurité des données » de la Play Console

Réponses pour Dernier Bastion 2.10, qui embarque Google Mobile Ads (AdMob) et Google Play
Billing. Google publie la liste des données que son SDK de pub collecte : la relire au moment de
remplir le formulaire, car elle évolue.

## Collecte et partage

- **L'appli collecte-t-elle ou partage-t-elle des données ?** Oui, à cause du SDK AdMob.
- **Toutes les données sont-elles chiffrées en transit ?** Oui.
- **Les utilisateurs peuvent-ils demander la suppression de leurs données ?** Le jeu n'a pas de
  compte et l'éditeur ne détient aucune donnée. Répondre selon ce que la Console propose pour une
  appli sans compte. Désinstaller le jeu efface la partie.

## Données collectées par AdMob

| Type de données | Collectée | Partagée | Utilisation |
| --- | --- | --- | --- |
| Position approximative (déduite de l'adresse IP) | Oui | Oui | Publicité, prévention de la fraude |
| Identifiants de l'appareil (identifiant publicitaire, App Set ID) | Oui | Oui | Publicité, statistiques, prévention de la fraude |
| Interactions avec l'appli (lancements, appuis, vidéos vues) | Oui | Oui | Publicité, statistiques |
| Diagnostics (plantages, performances) | Oui | Oui | Statistiques, prévention de la fraude |

Pour chaque ligne : collecte **éphémère : non** ; **obligatoire** : oui (le SDK est présent), mais
la pub elle-même est toujours au choix du joueur.

## Achats

Google Play traite le paiement. Le jeu ne voit aucune coordonnée bancaire et ne reçoit qu'un jeton
de confirmation. Si la Console demande l'historique d'achat, indiquer qu'il sert uniquement à
donner l'achat (fonctionnalité de l'appli) et qu'il n'est pas partagé.

## Données non collectées

Nom, adresse e-mail, contacts, photos, fichiers, position précise, messages, santé, finances : le
jeu n'y touche pas.

## Identifiant publicitaire

Dans **Contenu de l'appli → Identifiant publicitaire**, répondre **Oui** : le jeu l'utilise pour la
publicité. La permission `com.google.android.gms.permission.AD_ID` est déclarée par le SDK AdMob.
