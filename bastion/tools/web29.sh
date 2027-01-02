#!/usr/bin/env bash
# Prepare dist/ (le jeu embarque dans l'APK) pour la ligne 2.9 : voir v2.9.0/FICHE.md.
#   STORE=1            edition sans menu de test (v2.9.0/normal), comme `build.py --sans-tests`
#   ADMOB_REWARDED_ID  bloc AdMob reel (sinon le bloc de test de Google)
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(grep -m1 'versionName' android/app/build.gradle | sed -E 's/.*"(.*)".*/\1/')
python3 -I tools/patch29.py > /dev/null
python3 -I tools/patch210.py > /dev/null
python3 -I tools/patch212.py > /dev/null
python3 -I tools/patch213.py > /dev/null
python3 -I tools/patch214.py > /dev/null
python3 -I tools/patch215.py > /dev/null
python3 -I tools/patch216.py > /dev/null
python3 -I tools/patch2161.py > /dev/null
python3 -I tools/patch2162.py > /dev/null
python3 -I tools/patch217.py > /dev/null
python3 -I tools/patch218.py > /dev/null
python3 -I tools/patch219.py > /dev/null
python3 -I tools/patch220.py > /dev/null
python3 -I tools/patch221.py > /dev/null
python3 -I tools/patch222.py > /dev/null
python3 -I tools/patch2221.py > /dev/null

rm -rf dist
cp -r v2.9.0/assets/public dist
if [ "${STORE:-}" = 1 ]; then
  cp v2.9.0/normal/edition.css dist/edition.css
  cp v2.9.0/normal/index-*.js dist/assets/
fi
# Numero de version affiche dans les reglages du jeu.
sed -i -E "s/(Dernier Bastion &nbsp; · &nbsp; )[0-9]+\.[0-9]+\.[0-9]+(<br>)/\1$VERSION\2/" dist/assets/index-*.js
grep -q "&nbsp; $VERSION<br>" dist/assets/index-*.js
if [ -n "${ADMOB_REWARDED_ID:-}" ]; then
  sed -i -E "s#var REWARDED_ID = '[^']*';#var REWARDED_ID = '$ADMOB_REWARDED_ID';#; s#var ADS_TESTING = true;#var ADS_TESTING = false;#" dist/play29.js
  grep -q "ADS_TESTING = false" dist/play29.js
fi
