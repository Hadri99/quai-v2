#!/bin/bash
# Fabrique sortie/quai.apk et sortie/quai-essai.apk avec les outils du SDK Android, sans aucune bibliothèque
set -euo pipefail
VERSION=10; NOM=1.9; S=app/src/main
PF=$(ls -d $ANDROID_HOME/platforms/android-3[4-9] | sort -V | head -1)/android.jar; BT=$(ls -d $ANDROID_HOME/build-tools/* | sort -V | grep -v rc | tail -1)
echo "Plateforme $PF, outils $BT"; rm -rf sortie; mkdir -p sortie
MDP=${CLE_MOT_DE_PASSE:-essai-seulement}
if [ -z "${CLE_FICHIER:-}" ]; then CLE_FICHIER=$PWD/sortie/essai.jks; keytool -genkeypair -keystore $CLE_FICHIER -alias quai -storepass $MDP -keypass $MDP -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Essai" 2>/dev/null; fi
$BT/aapt2 compile --dir $S/res -o sortie/res.zip
for V in quai quai-essai; do
  T=sortie/$V; mkdir -p $T/gen/fr/cprrecyclage/quai $T/classes $T/dex; cp $S/AndroidManifest.xml $T/; O=
  if [ $V = quai-essai ]; then sed -i 's/usesCleartextTraffic="false"/usesCleartextTraffic="true"/' $T/AndroidManifest.xml; O=--debug-mode; D=true; else D=false; fi
  echo "package fr.cprrecyclage.quai; final class BuildConfig { static final boolean DEBUG = $D; }" > $T/gen/fr/cprrecyclage/quai/BuildConfig.java
  $BT/aapt2 link $O -I $PF --manifest $T/AndroidManifest.xml --java $T/gen --min-sdk-version 26 --target-sdk-version 34 --version-code $VERSION --version-name $NOM -o $T/base.apk sortie/res.zip
  javac -encoding UTF-8 -source 17 -target 17 -Xlint:-options -cp $PF -d $T/classes $(find $S/java $T/gen -name '*.java')
  $BT/d8 --release --min-api 26 --lib $PF --output $T/dex $(find $T/classes -name '*.class')
  (cd $T/dex && zip -q ../base.apk classes.dex)
  $BT/zipalign -f 4 $T/base.apk $T/aligne.apk
  $BT/apksigner sign --ks $CLE_FICHIER --ks-key-alias quai --ks-pass pass:$MDP --key-pass pass:$MDP --out sortie/$V.apk $T/aligne.apk
done
$BT/apksigner verify --print-certs sortie/quai.apk | head -2; ls -l sortie/*.apk
