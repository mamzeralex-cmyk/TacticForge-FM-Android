#!/usr/bin/env bash
set -euo pipefail

: "${GRADLE_DIR:?GRADLE_DIR was not exported by prepare-android-project.sh}"
: "${RUNNER_TEMP:?RUNNER_TEMP is not available}"
cd "$GRADLE_DIR"

SERIAL="${ANDROID_SERIAL:-emulator-5554}"
EXPECTED_API="35"
GRADLE_INIT="$RUNNER_TEMP/tf-maven-mirror.init.gradle"

echo "Waiting for Android emulator $SERIAL to become fully responsive..."
adb start-server >/dev/null
adb -s "$SERIAL" wait-for-device

ready=0
for attempt in $(seq 1 36); do
  device_state="$(adb -s "$SERIAL" get-state 2>/dev/null || true)"
  api_level="$(adb -s "$SERIAL" shell getprop ro.build.version.sdk 2>/dev/null | tr -d '\r' || true)"
  boot_completed="$(adb -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)"

  if [[ "$device_state" == "device" && "$api_level" == "$EXPECTED_API" && "$boot_completed" == "1" ]]; then
    ready=1
    break
  fi

  echo "Emulator not ready (attempt $attempt/36): state='$device_state', api='$api_level', boot='$boot_completed'."
  sleep 5
done

if [[ "$ready" != "1" ]]; then
  echo "::error::Android emulator did not become responsive with API $EXPECTED_API."
  adb devices -l || true
  adb -s "$SERIAL" shell getprop ro.build.version.sdk || true
  adb -s "$SERIAL" shell getprop sys.boot_completed || true
  exit 1
fi

echo "Android emulator is ready: serial=$SERIAL API=$api_level."
echo "Running native career-storage instrumentation test."

if [[ -f ./gradlew ]]; then
  chmod +x ./gradlew
  ./gradlew --no-daemon --init-script "$GRADLE_INIT" connectedDebugAndroidTest
else
  gradle --no-daemon --init-script "$GRADLE_INIT" connectedDebugAndroidTest
fi
