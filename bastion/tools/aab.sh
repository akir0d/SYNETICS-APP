#!/usr/bin/env bash
# Construit le bundle Google Play (AAB) : edition sans menu de test, identifiant
# com.dernierbastion.jeu, signe avec la cle d'envoi (jamais dans le depot).
#
#   BASTION_KEYSTORE=/chemin/cle.jks BASTION_KEYSTORE_PASSWORD=… [BASTION_KEY_ALIAS=bastion]
#   ADMOB_APP_ID=ca-app-pub-…~…  ADMOB_REWARDED_ID=ca-app-pub-…/…   (sinon pubs de test)
#
# Le bundle va dans release/ (ignore par git).
set -euo pipefail
cd "$(dirname "$0")/.."

: "${BASTION_KEYSTORE:?Chemin de la cle d envoi manquante : BASTION_KEYSTORE}"
: "${BASTION_KEYSTORE_PASSWORD:?Mot de passe de la cle manquant : BASTION_KEYSTORE_PASSWORD}"
if [ -z "${ADMOB_APP_ID:-}" ] || [ -z "${ADMOB_REWARDED_ID:-}" ]; then
  echo "Attention : ADMOB_APP_ID ou ADMOB_REWARDED_ID absent, le bundle montrera des pubs de test." >&2
fi

VERSION=$(grep -m1 'versionName' android/app/build.gradle | sed -E 's/.*"(.*)".*/\1/')
STORE=1 bash tools/web29.sh
npx cap sync android
(cd android && ./gradlew --no-daemon -q --max-workers=1 bundleRelease \
  -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease)

mkdir -p release
cp android/app/build/outputs/bundle/release/app-release.aab "release/dernier-bastion-$VERSION.aab"
echo "release/dernier-bastion-$VERSION.aab"
