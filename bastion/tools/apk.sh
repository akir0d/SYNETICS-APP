#!/usr/bin/env bash
# Construit l'APK "fast" et le depose a la racine de bastion/ (voir CLAUDE.md).
#
# Depuis la 2.9, le jeu embarque vient du projet 2.9 du proprietaire
# (v2.9.0/assets/public, du JavaScript deja compile : voir v2.9.0/FICHE.md).
# SOURCE=ts reconstruit a la place l'ancienne ligne a partir de src/ (0.27.x).
# STORE=1 prend l'edition sans menu de test (v2.9.0/normal), comme
# `build.py --sans-tests`.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(grep -m1 'versionName' android/app/build.gradle | sed -E 's/.*"(.*)".*/\1/')

if [ "${SOURCE:-}" = ts ]; then
  npm run build
else
  rm -rf dist
  cp -r v2.9.0/assets/public dist
  if [ "${STORE:-}" = 1 ]; then
    cp v2.9.0/normal/edition.css dist/edition.css
    cp v2.9.0/normal/index-*.js dist/assets/
  fi
  # Numero de version affiche dans les reglages du jeu.
  sed -i -E "s/(Dernier Bastion &nbsp; · &nbsp; )[0-9]+\.[0-9]+\.[0-9]+(<br>)/\1$VERSION\2/" dist/assets/index-*.js
  grep -q "&nbsp; $VERSION<br>" dist/assets/index-*.js
fi
npx cap sync android

# Un seul telechargement a la fois : Maven Central renvoie 429 aux rafales.
(cd android && ./gradlew --no-daemon -q --max-workers=1 assembleFast \
  -x lintVitalAnalyzeFast -x lintVitalReportFast -x lintVitalFast)

rm -f dernier-bastion-*-fast.apk
cp android/app/build/outputs/apk/fast/app-fast.apk "dernier-bastion-$VERSION-fast.apk"
echo "dernier-bastion-$VERSION-fast.apk"
