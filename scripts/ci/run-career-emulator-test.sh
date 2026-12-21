#!/usr/bin/env bash
set -euo pipefail

: "${APP_DIR:?APP_DIR was not exported by prepare-android-project.sh}"

# The emulator-runner action may execute its script from a different
# working directory. Resolve workspace-relative paths without printf escaping.
WORKSPACE="${GITHUB_WORKSPACE:-$(pwd -P)}"
case "$APP_DIR" in
  /*) ;;
  *) APP_DIR="$WORKSPACE/$APP_DIR" ;;
esac

if [[ ! -d "$APP_DIR" ]]; then
  echo "::error::Android app directory does not exist: $APP_DIR"
  find "$WORKSPACE" -maxdepth 7 -type f -name app-debug.apk -print 2>/dev/null || true
  exit 1
fi

APP_DIR="$(cd "$APP_DIR" && pwd -P)"

SERIAL="${ANDROID_SERIAL:-emulator-5554}"
EXPECTED_API="${TF_EXPECTED_API_LEVEL:-35}"

# Bound every adb operation, not just the instrumentation subprocess. ADB can
# otherwise hang during install, force-stop, Package Manager queries or run-as.
# Force the non-streaming install path: the Android 10 emulator repeatedly stalled
# while installing the instrumentation APK through streamed package installation.
adb() {
  local timeout_seconds="${TF_ADB_COMMAND_TIMEOUT_SECONDS:-25}"
  local install_index=-1
  local index=0
  local argument
  local shell_seen=0
  local -a adb_args
  adb_args=("$@")

  for argument in "$@"; do
    if [[ "$argument" == "shell" ]]; then
      shell_seen=1
    fi
    # Only rewrite the host-side "adb install" command. A device-side
    # "adb shell pm install" must retain Package Manager's own arguments.
    if [[ "$argument" == "install" && "$shell_seen" == "0" ]]; then
      timeout_seconds="${TF_ADB_INSTALL_TIMEOUT_SECONDS:-180}"
      install_index="$index"
      break
    fi
    index=$((index + 1))
  done

  if (( install_index >= 0 )); then
    adb_args=(
      "${adb_args[@]:0:$((install_index + 1))}"
      "--no-streaming"
      "${adb_args[@]:$((install_index + 1))}"
    )
  fi

  python3 - "$timeout_seconds" "${adb_args[@]}" <<'PY_ADB'
import os
import signal
import subprocess
import sys

timeout_seconds = float(sys.argv[1])
command = ["adb", *sys.argv[2:]]
process = subprocess.Popen(command, start_new_session=True)

try:
    return_code = process.wait(timeout=timeout_seconds)
except subprocess.TimeoutExpired:
    try:
        os.killpg(process.pid, signal.SIGKILL)
    except ProcessLookupError:
        pass
    process.wait()
    sys.stderr.write(
        "\n::error::ADB command timed out after "
        + str(timeout_seconds)
        + " seconds: "
        + " ".join(command)
        + "\n"
    )
    raise SystemExit(124)

raise SystemExit(return_code)
PY_ADB
}

echo "Waiting for Android emulator $SERIAL to become fully responsive..."
adb start-server >/dev/null

# Do not use an unbounded 'adb wait-for-device': a device stuck in OFFLINE
# would otherwise keep this CI job alive without reaching the diagnostics below.
ready=0
readiness_deadline=$((SECONDS + 300))
for attempt in $(seq 1 60); do
  if (( SECONDS >= readiness_deadline )); then
    echo "Emulator readiness deadline reached (300 seconds)."
    break
  fi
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

# Keep the disposable emulator awake/unlocked during long WebView first-load and
# cold-restore instrumentation. These settings affect only this temporary CI device.
adb -s "$SERIAL" shell settings put system screen_off_timeout 1800000 || true
adb -s "$SERIAL" shell svc power stayon true || true
adb -s "$SERIAL" shell input keyevent KEYCODE_WAKEUP || true
adb -s "$SERIAL" shell wm dismiss-keyguard >/dev/null 2>&1 || true
echo "Emulator screen is held awake for career instrumentation."

# This is a disposable CI emulator. Disable Android's remote package-verifier
# gate before adb installs: API 35 can otherwise wait for Play Protect integrity
# verification and reject the instrumentation APK when the verifier has no network.
echo "Disabling package verification on the disposable CI emulator..."
adb -s "$SERIAL" shell settings put global package_verifier_enable 0
adb -s "$SERIAL" shell settings put global verifier_verify_adb_installs 0
PACKAGE_VERIFIER_ENABLED="$(adb -s "$SERIAL" shell settings get global package_verifier_enable | tr -d '\\r')"
ADB_INSTALL_VERIFIER_ENABLED="$(adb -s "$SERIAL" shell settings get global verifier_verify_adb_installs | tr -d '\\r')"
if [[ "$PACKAGE_VERIFIER_ENABLED" != "0" || "$ADB_INSTALL_VERIFIER_ENABLED" != "0" ]]; then
  echo "::error::Could not disable package verification on the disposable CI emulator (package_verifier=$PACKAGE_VERIFIER_ENABLED, adb_install_verifier=$ADB_INSTALL_VERIFIER_ENABLED)."
  exit 1
fi
echo "Package verification disabled for CI installs only."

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
# Install both APKs explicitly after the workflow's single Gradle build. No connected-test
# task runs here, so Gradle cannot uninstall the target package between persistence phases.
run_direct_instrumentation() {
  local test_method="$1"
  local status=0
  local runner_filter="${TEST_CLASS}#${test_method}"
  local timeout_seconds=300
  if [[ "$test_method" == "productionMainActivityRestoresCareerAfterColdStart" ]]; then
    timeout_seconds=480
  fi
  local output=""
  echo "Running without reinstalling either APK: $runner_filter (timeout: ${timeout_seconds}s)"

  # Bound instrumentation execution. A stuck Android test must fail with diagnostics
  # instead of leaving the single APK workflow active indefinitely.
  output="$(python3 - "$SERIAL" "$runner_filter" "$TEST_COMPONENT" "$timeout_seconds" <<'PY'
import subprocess
import sys

serial, runner_filter, component, timeout_raw = sys.argv[1:5]
timeout_seconds = int(timeout_raw)
command = [
    "adb", "-s", serial, "shell", "am", "instrument",
    "-w", "-r", "-e", "class", runner_filter, component,
]

try:
    result = subprocess.run(
        command,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        timeout=timeout_seconds,
        check=False,
    )
    sys.stdout.write(result.stdout or "")
    raise SystemExit(result.returncode)
except subprocess.TimeoutExpired as exc:
    partial_output = exc.stdout or ""
    if isinstance(partial_output, bytes):
        partial_output = partial_output.decode("utf-8", errors="replace")
    sys.stdout.write(partial_output)
    sys.stdout.write(
        "\n::error::Instrumentation timed out after "
        + str(timeout_seconds)
        + " seconds: "
        + runner_filter
        + "\n"
    )
    raise SystemExit(124)
PY
  )" || status=$?
  printf '%s\n' "$output"

  if [[ "$status" == "124" ]]; then
    echo "Stopping app and instrumentation processes after the test timeout."
    local runner_package="${TEST_COMPONENT%%/*}"
    adb -s "$SERIAL" shell am force-stop "$APP_PACKAGE" >/dev/null 2>&1 || true
    adb -s "$SERIAL" shell am force-stop "$runner_package" >/dev/null 2>&1 || true
  fi

  if [[ "$status" != "0" ]] || grep -Eq 'FAILURES!!!|INSTRUMENTATION_FAILED|Process crashed' <<<"$output" || ! grep -Eq 'OK \([0-9]+ test[s]?\)' <<<"$output"; then
    echo "::error::Instrumentation method $test_method failed in the already-installed app (exit $status). Recent emulator logcat follows."
    adb logcat -d -t 5000 2>/dev/null | tail -n 600 || true
    return 1
  fi
}

# Both APKs are produced by the single Gradle build step in build-apk.yml.
# Install the production package first, then its instrumentation package. Keep this same
# installation throughout the bridge, save, force-stop and cold-restore tests.
TEST_APK="$APP_DIR/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk"
if [[ ! -s "$TEST_APK" ]]; then
  TEST_APK="$(find "$APP_DIR/build/outputs" -type f -name '*androidTest*.apk' -print -quit 2>/dev/null || true)"
fi
if [[ -z "$TEST_APK" || ! -s "$TEST_APK" ]]; then
  echo "::error::Built Android instrumentation APK is missing."
  echo "APK files currently present under $APP_DIR/build/outputs:"
  find "$APP_DIR/build/outputs" -type f -name '*.apk' -print 2>/dev/null || true
  exit 1
fi

install_apk() {
  local apk_path="$1"
  local apk_label="$2"
  local install_status=0
  local install_output=""
  local fallback_status=0
  local fallback_output=""
  local device_apk=""

  echo "Installing $apk_label APK with adb --no-streaming: $apk_path"
  echo "APK size: $(wc -c < "$apk_path" | tr -d ' ') bytes"
  install_output="$(adb -s "$SERIAL" install -r -t "$apk_path" 2>&1)" || install_status=$?
  printf '%s\\n' "$install_output"

  # Android 15 can intermittently time out its remote integrity verifier even
  # on this disposable CI emulator, despite the ADB verifier settings above.
  # Retry only that specific failure by pushing the exact same signed APK to
  # /data/local/tmp and asking Package Manager to install it locally. This
  # avoids the flaky ADB install verification hand-off; it does not skip
  # package parsing, signature checks, or any career instrumentation test.
  if [[ "$install_status" != "0" ]] &&
      grep -Eqi 'INSTALL_FAILED_VERIFICATION_FAILURE|Integrity verification timed out' <<<"$install_output"; then
    device_apk="/data/local/tmp/tf-$(basename "$apk_path")"
    echo "ADB integrity verification timed out; retrying the same APK via $device_apk."
    adb -s "$SERIAL" push "$apk_path" "$device_apk"
    fallback_output="$(TF_ADB_COMMAND_TIMEOUT_SECONDS=180 adb -s "$SERIAL" shell pm install -r -t "$device_apk" 2>&1)" || fallback_status=$?
    printf '%s\\n' "$fallback_output"
    adb -s "$SERIAL" shell rm -f "$device_apk" >/dev/null 2>&1 || true

    if [[ "$fallback_status" == "0" ]] && grep -Eq '(^|[[:space:]])Success([[:space:]]|$)' <<<"$fallback_output"; then
      echo "$apk_label APK installed through the local Package Manager fallback."
      install_status=0
    else
      echo "Local Package Manager fallback also failed (exit $fallback_status)."
      install_status="$fallback_status"
    fi
  fi

  if [[ "$install_status" != "0" ]]; then
    echo "::error::$apk_label APK installation failed (exit $install_status). Android diagnostics follow."
    echo "--- Initial adb install output ---"
    printf '%s\\n' "$install_output"
    echo "--- Local Package Manager fallback output ---"
    printf '%s\\n' "$fallback_output"
    echo "--- Emulator package-manager / dexopt log ---"
    adb -s "$SERIAL" logcat -d -t 3000 2>/dev/null |
      grep -Ei 'PackageManager|PackageInstaller|installd|dex2oat|artd|vold|FATAL EXCEPTION|fatal|exception|denied|no space|integrity verification' |
      tail -n 250 || true
    echo "--- Device storage ---"
    adb -s "$SERIAL" shell df -h /data || true
    echo "--- Package installer state ---"
    adb -s "$SERIAL" shell dumpsys package 2>/dev/null | tail -n 120 || true
    return "$install_status"
  fi
}

install_apk "$APP_APK" "Production application"
if ! adb -s "$SERIAL" shell pm path "$APP_PACKAGE" | grep -q '^package:'; then
  echo "::error::Production application package was not installed: $APP_PACKAGE"
  adb -s "$SERIAL" shell pm list packages | grep -F "$APP_PACKAGE" || true
  exit 1
fi

install_apk "$TEST_APK" "Career instrumentation"

# Resolve the installed instrumentation component from Package Manager.
# aapt dump badging does not consistently expose the runner on all Android build-tools versions.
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
run_direct_instrumentation "javascriptBridgeCommitsAndReloadsCareerSnapshot"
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
# Do not wrap this in "run-as ... sh -c": on the macOS API 35 emulator that
# form returned failure even though the AtomicFile existed. Read its long-listing
# directly and verify the actual byte-size reported by the app-private file.
SAVE_FILE="files/tacticforge-career-v3-utf16le.save"
SAVE_FILE_INFO="$(adb -s "$SERIAL" shell run-as "$APP_PACKAGE" ls -ln "$SAVE_FILE" 2>&1)" || {
  echo "::error::Could not inspect the native career file after force-stop."
  printf '%s\n' "$SAVE_FILE_INFO"
  adb -s "$SERIAL" shell run-as "$APP_PACKAGE" ls -la files || true
  exit 1
}
printf '%s\n' "$SAVE_FILE_INFO"
SAVE_FILE_SIZE="$(awk '$1 ~ /^-/ && $5 ~ /^[0-9]+$/ { print $5; exit }' <<<"$SAVE_FILE_INFO")"
if [[ ! "$SAVE_FILE_SIZE" =~ ^[0-9]+$ ]] || [[ "$SAVE_FILE_SIZE" -le 0 ]]; then
  echo "::error::Native career file is missing or empty after force-stop (reported size: ${SAVE_FILE_SIZE:-unknown})."
  adb -s "$SERIAL" shell run-as "$APP_PACKAGE" ls -la files || true
  exit 1
fi
echo "NATIVE CAREER FILE SURVIVED FORCE-STOP: $SAVE_FILE_SIZE bytes."

run_direct_instrumentation "productionMainActivityRestoresCareerAfterColdStart"
