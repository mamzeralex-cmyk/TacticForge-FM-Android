#!/usr/bin/env bash
set -euo pipefail

: "${GRADLE_DIR:?GRADLE_DIR was not exported by prepare-android-project.sh}"
: "${RUNNER_TEMP:?RUNNER_TEMP is not available}"
cd "$GRADLE_DIR"

SERIAL="${ANDROID_SERIAL:-emulator-5554}"
EXPECTED_API="${TF_EXPECTED_API_LEVEL:-35}"
GRADLE_INIT="$RUNNER_TEMP/tf-maven-mirror.init.gradle"

echo "Waiting for Android emulator $SERIAL to become fully responsive..."
adb start-server >/dev/null

# Do not use an unbounded 'adb wait-for-device': a device stuck in OFFLINE
# would otherwise keep this CI job alive without reaching the diagnostics below.
ready=0
for attempt in $(seq 1 60); do
  device_state="$(adb -s "$SERIAL" get-state 2>/dev/null || true)"
  api_level=""
  boot_completed=""

  if [[ "$device_state" == "device" ]]; then
    api_level="$(adb -s "$SERIAL" shell getprop ro.build.version.sdk 2>/dev/null | tr -d '\r' || true)"
    boot_completed="$(adb -s "$SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)"
    if [[ "$api_level" == "$EXPECTED_API" && "$boot_completed" == "1" ]]; then
      ready=1
      break
    fi
  elif [[ "$device_state" == "offline" ]]; then
    adb reconnect offline >/dev/null 2>&1 || true
  fi

  echo "Emulator not ready (attempt $attempt/60): state='$device_state', api='$api_level', boot='$boot_completed'."
  sleep 5
done

if [[ "$ready" != "1" ]]; then
  echo "::error::Android emulator did not become responsive with API $EXPECTED_API within 300 seconds."
  adb devices -l || true
  adb -s "$SERIAL" get-state || true
  adb -s "$SERIAL" shell getprop ro.build.version.sdk || true
  adb -s "$SERIAL" shell getprop sys.boot_completed || true
  exit 1
fi

echo "Android emulator is ready: serial=$SERIAL API=$api_level."
echo "Running native career-storage instrumentation test."

run_instrumentation() {
  local status=0
  if [[ -f ./gradlew ]]; then
    chmod +x ./gradlew
    ./gradlew --no-daemon --console=plain --stacktrace --init-script "$GRADLE_INIT" connectedDebugAndroidTest || status=$?
  else
    gradle --no-daemon --console=plain --stacktrace --init-script "$GRADLE_INIT" connectedDebugAndroidTest || status=$?
  fi

  if [[ "$status" != "0" ]]; then
    echo "::error::Native career-storage instrumentation tests failed (exit $status). Recent emulator logcat follows."
    adb logcat -d -t 5000 2>/dev/null | tail -n 600 || true
    return "$status"
  fi
}

run_instrumentation
