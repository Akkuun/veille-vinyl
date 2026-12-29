#!/usr/bin/env bash
# Construit l'APK signe : android/construire.sh VERSION CODE. Demande Java 17 et le SDK Android 35 (platform + build-tools).
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_SDK:-$HOME/.cache/veille-vinyl-android}
BT=${BUILD_TOOLS:-$(dirname "$(find "$SDK" -name aapt2 | head -1)")}; JAR=${ANDROID_JAR:-$(find "$SDK" -name android.jar | head -1)}
CONF=$HOME/.config/veille-vinyl; CLE=$CONF/android.keystore; MDP=$CONF/android.keystore.pass
# Meme cle a chaque version, sinon Android refuse la mise a jour. A sauvegarder, jamais a publier.
if [ ! -f "$CLE" ]; then
  (umask 077; openssl rand -hex 24 > "$MDP"
   keytool -genkeypair -keystore "$CLE" -storepass:file "$MDP" -alias veille -keyalg RSA -keysize 3072 -validity 10000 -dname "CN=Veille vinyle")
fi
S=build; rm -rf "$S"; mkdir -p "$S/classes" "$S/gen"
"$BT/aapt2" compile --dir res -o "$S/res.zip"
"$BT/aapt2" link -o "$S/base.apk" -I "$JAR" --manifest AndroidManifest.xml --java "$S/gen" \
  --min-sdk-version 26 --target-sdk-version 34 --version-name "$1" --version-code "$2" "$S/res.zip"
javac -Xlint:-options -source 11 -target 11 -encoding UTF-8 -classpath "$JAR" -d "$S/classes" $(find src "$S/gen" -name '*.java')
"$BT/d8" --release --min-api 26 --lib "$JAR" --output "$S" $(find "$S/classes" -name '*.class')
(cd "$S" && zip -qj base.apk classes.dex)
"$BT/zipalign" -f 4 "$S/base.apk" "$S/aligne.apk"
"$BT/apksigner" sign --ks "$CLE" --ks-pass "file:$MDP" --out "$S/veille-vinyle-$1.apk" "$S/aligne.apk"
"$BT/apksigner" verify --verbose "$S/veille-vinyle-$1.apk" | head -4
ls -l "$S/veille-vinyle-$1.apk"
