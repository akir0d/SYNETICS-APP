# Dernier Bastion 2.9.0 (version du propriétaire)

Cette version a été récupérée telle quelle depuis l'APK installé par le propriétaire. Son code
source d'origine (TypeScript) n'est pas dans le dépôt.

- `dernier-bastion-2.9.0.apk` : l'APK d'origine, sans aucune modification.
- `www/` : le jeu tel qu'il est embarqué dans l'APK (`assets/public`). On y trouve le HTML, le
  JavaScript compilé (`www/assets/index-*.js`), le CSS, les polices, les musiques et l'image
  d'accueil.
- `capacitor.config.json` : la configuration Capacitor embarquée dans l'APK.

## Fiche

| | |
|---|---|
| Identifiant | `com.dernierbastion.jeu.monde` |
| Version | 2.9.0 (versionCode 290) |
| Android | compileSdk et targetSdk 35 |
| Permission | Internet seulement |
| Modules natifs | aucun (pas de pub, pas de paiement, pas de notification) |
| Certificat de signature, SHA-256 | `6965541f022ac7d91b61128aeb6018361e98bbb3b228ac81ff4e496d717730fa` |

Pour installer une version modifiée par-dessus celle-ci sans perdre la sauvegarde, il faut garder
cet identifiant et signer avec la clé d'origine. Cette clé n'est pas dans le dépôt, et ce n'est ni
la clé de debug du projet (`f668…90e5`) ni la clé de publication générée plus tôt (`C3:92…1A:EF`).

## Lancer le jeu sur un ordinateur

```sh
python3 -m http.server 4370 --directory bastion/v2.9.0/www
```

Ouvrir ensuite http://localhost:4370/ dans un navigateur.
