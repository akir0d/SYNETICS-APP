#!/usr/bin/env bash
# Construit l'APK "fast" et le depose a la racine de bastion/ (voir CLAUDE.md).
#
# Depuis la 2.9, le jeu embarque vient du projet 2.9 du proprietaire (tools/web29.sh,
# v2.9.0/FICHE.md). SOURCE=ts reconstruit a la place l'ancienne ligne a partir de src/.
set -euo pipefail
cd "$(dirname "$0")/.."

VERSION=$(grep -m1 'versionName' android/app/build.gradle | sed -E 's/.*"(.*)".*/\1/')
if [ "${SOURCE:-}" = ts ]; then npm run build; else bash tools/web29.sh; fi
npx cap sync android

# Un seul telechargement a la fois : Maven Central renvoie 429 aux rafales.
(cd android && ./gradlew --no-daemon -q --max-workers=1 assembleFast \
  -x lintVitalAnalyzeFast -x lintVitalReportFast -x lintVitalFast)

rm -f dernier-bastion-*-fast.apk
cp android/app/build/outputs/apk/fast/app-fast.apk "dernier-bastion-$VERSION-fast.apk"
echo "dernier-bastion-$VERSION-fast.apk"
