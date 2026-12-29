#!/usr/bin/env bash
# Rebuild the on-device AppIndex helper used by App Manager.
# Requires JDK 17 + Android SDK build-tools 34 / platform android-34.
set -euo pipefail
cd "$(dirname "$0")"
ANDROID_SDK="${ANDROID_SDK:-$HOME/android-sdk}"
ANDROID_JAR="$ANDROID_SDK/platforms/android-34/android.jar"
D8="$ANDROID_SDK/build-tools/34.0.0/d8"
rm -rf build && mkdir -p build
javac -source 8 -target 8 -bootclasspath "$ANDROID_JAR" -d build AppIndex.java
"$D8" --min-api 24 --lib "$ANDROID_JAR" --output build build/com/webadb/*.class
mkdir -p ../../public/app-index
cp build/classes.dex ../../public/app-index/webadb-appindex-v1.dex
echo "wrote public/app-index/webadb-appindex-v1.dex ($(wc -c < ../../public/app-index/webadb-appindex-v1.dex) bytes)"
