#!/usr/bin/env bash
set -euo pipefail

: "${GRADLE_DIR:?GRADLE_DIR was not exported by prepare-android-project.sh}"
: "${APP_DIR:?APP_DIR was not exported by prepare-android-project.sh}"
: "${RUNNER_TEMP:?RUNNER_TEMP is not available}"

# The emulator-runner action may execute its script from a different
# working directory. Resolve workspace-relative paths without printf escaping.
WORKSPACE="${GITHUB_WORKSPACE:-$(pwd -P)}"
case "$GRADLE_DIR" in
  /*) ;;
  *) GRADLE_DIR="$WORKSPACE/$GRADLE_DIR" ;;
esac
case "$APP_DIR" in
  /*) ;;
  *) APP_DIR="$WORKSPACE/$APP_DIR" ;;
esac

if [[ ! -d "$GRADLE_DIR" ]]; then
  echo "::error::Gradle project directory does not exist: $GRADLE_DIR"
  echo "Workspace: $WORKSPACE"
  find "$WORKSPACE" -maxdepth 5 -type f -name gradlew -print 2>/dev/null || true
  exit 1
fi
if [[ ! -d "$APP_DIR" ]]; then
  echo "::error::Android app directory does not exist: $APP_DIR"
  find "$WORKSPACE" -maxdepth 7 -type f -name app-debug.apk -print 2>/dev/null || true
  exit 1
fi

GRADLE_DIR="$(cd "$GRADLE_DIR" && pwd -P)"
APP_DIR="$(cd "$APP_DIR" && pwd -P)"

# Run Gradle from the actual Android project root, not the repository root.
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

APP_APK="$APP_DIR/build/outputs/apk/debug/app-debug.apk"
if [[ ! -s "$APP_APK" ]]; then
  echo "::error::Built TacticForge APK is missing: $APP_APK"
  exit 1
fi
APP_PACKAGE="$("$ANDROID_HOME/build-tools/35.0.0/aapt" dump badging "$APP_APK" | awk -F"'" '/^package: name=/ {print $2; exit}')"
if [[ -z "$APP_PACKAGE" ]]; then
  echo "::error::Could not determine the installed application package from the built APK."
  exit 1
fi
MAIN_ACTIVITY_SOURCE="$(find "$APP_DIR/src/main" -name MainActivity.kt -print -quit)"
TEST_PACKAGE="$(awk '/^package[[:space:]]/ {print $2; exit}' "$MAIN_ACTIVITY_SOURCE")"
if [[ -z "$TEST_PACKAGE" ]]; then
  echo "::error::Could not determine the Kotlin test package from MainActivity.kt."
  exit 1
fi
TEST_CLASS="${TEST_PACKAGE}.TacticForgeCareerStorageInstrumentedTest"
run_gradle_instrumentation() {
  local test_method="$1"
  local status=0
  local runner_filter="${TEST_CLASS}#${test_method}"
  local gradle_bin="gradle"
  echo "Installing the target and test APKs once, then running: $runner_filter"

  if [[ -f ./gradlew ]]; then
    chmod +x ./gradlew
    gradle_bin="./gradlew"
  fi
  "$gradle_bin" --no-daemon --console=plain --stacktrace --init-script "$GRADLE_INIT" \
    "-Pandroid.testInstrumentationRunnerArguments.class=$runner_filter" connectedDebugAndroidTest || status=$?

  if [[ "$status" != "0" ]]; then
    echo "::error::Instrumentation method $test_method failed during the initial Gradle install (exit $status)."
    adb logcat -d -t 5000 2>/dev/null | tail -n 600 || true
    return "$status"
  fi
}

# Later phases use the installed test runner directly. Do not invoke Gradle again:
# its connected-test setup can reinstall the target app and erase app-private saves.
run_direct_instrumentation() {
  local test_method="$1"
  local status=0
  local runner_filter="${TEST_CLASS}#${test_method}"
  local output=""
  echo "Running without reinstalling either APK: $runner_filter"

  output="$(adb -s "$SERIAL" shell am instrument -w -r -e class "$runner_filter" "$TEST_COMPONENT" 2>&1)" || status=$?
  printf '%s\n' "$output"

  if [[ "$status" != "0" ]] || grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' <<<"$output" || ! grep -Eq 'OK \([0-9]+ test[s]?\)' <<<"$output"; then
    echo "::error::Instrumentation method $test_method failed in the already-installed app (exit $status). Recent emulator logcat follows."
    adb logcat -d -t 5000 2>/dev/null | tail -n 600 || true
    return 1
  fi
}

# One Gradle invocation builds/installs both APKs and runs the native bridge probe.
run_gradle_instrumentation "javascriptBridgeCommitsAndReloadsCareerSnapshot"

# connectedDebugAndroidTest creates and installs the androidTest APK; inspect it only afterwards.
TEST_APK="$APP_DIR/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk"
if [[ ! -s "$TEST_APK" ]]; then
  TEST_APK="$(find "$APP_DIR/build/outputs" -type f -name '*androidTest*.apk' -print -quit 2>/dev/null || true)"
fi
if [[ -z "$TEST_APK" || ! -s "$TEST_APK" ]]; then
  echo "::error::Android instrumentation APK was not created by connectedDebugAndroidTest."
  echo "APK files currently present under $APP_DIR/build/outputs:"
  find "$APP_DIR/build/outputs" -type f -name '*.apk' -print 2>/dev/null || true
  exit 1
fi
# Resolve the installed instrumentation component from Package Manager.
# aapt dump badging does not consistently expose the runner on all Android build-tools versions.
# connectedDebugAndroidTest can finish after removing its temporary test package on some
# emulator/AGP combinations. Reinstall only the androidTest APK; do not reinstall the
# production APK, because its private career file must survive save -> force-stop -> restore.
echo "Installing the instrumentation APK without touching the production application..."
adb -s "$SERIAL" install -r -t "$TEST_APK"

TEST_COMPONENT="$(
  adb -s "$SERIAL" shell pm list instrumentation 2>/dev/null |
    tr -d '\r' |
    awk -v target="$APP_PACKAGE" '
      index($0, "(target=" target ")") {
        sub(/^instrumentation:/, "")
        sub(/[[:space:]].*$/, "")
        print
        exit
      }
    '
)"
if [[ -z "$TEST_COMPONENT" || "$TEST_COMPONENT" != */* ]]; then
  echo "::error::Could not find the installed instrumentation runner targeting $APP_PACKAGE."
  echo "Installed instrumentation entries:"
  adb -s "$SERIAL" shell pm list instrumentation 2>/dev/null || true
  exit 1
fi
echo "Running native career-storage instrumentation for $APP_PACKAGE using $TEST_COMPONENT."
run_direct_instrumentation "productionMainActivitySavesCareer"

echo "Stopping the app process from the CI shell after the save runner exits."
adb -s "$SERIAL" shell am force-stop "$APP_PACKAGE"
sleep 2
if adb -s "$SERIAL" shell pidof "$APP_PACKAGE" 2>/dev/null | grep -q '[0-9]'; then
  echo "::error::The application process is still running after am force-stop."
  adb -s "$SERIAL" shell pidof "$APP_PACKAGE" || true
  exit 1
fi

# Confirm persistence before launching the restore test, without reinstalling the app.
if ! adb -s "$SERIAL" shell run-as "$APP_PACKAGE" sh -c 'test -s files/tacticforge-career-v3-utf16le.save'; then
  echo "::error::Native career file missing immediately after force-stop, before cold-start test."
  adb -s "$SERIAL" shell run-as "$APP_PACKAGE" ls -la files || true
  exit 1
fi
echo "NATIVE CAREER FILE SURVIVED FORCE-STOP."

run_direct_instrumentation "productionMainActivityRestoresCareerAfterColdStart"
