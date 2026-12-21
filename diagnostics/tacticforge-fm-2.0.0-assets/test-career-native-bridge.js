#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const workflow = fs.readFileSync("scripts/ci/prepare-android-project.sh", "utf8");
const appPath = process.argv[2] || "diagnostics/tacticforge-fm-2.0.0-assets/app.js";
const app = fs.readFileSync(appPath, "utf8");

function extractFunction(source, name) {
  const marker = "function " + name + "(";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "Missing production function " + name);
  assert.equal(source.indexOf(marker, start + marker.length), -1,
    "Duplicate production function " + name);
  const open = source.indexOf("{", start + marker.length);
  let depth = 0, quote = "", escaped = false, line = false, block = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (line) { if (ch === "\n") line = false; continue; }
    if (block) { if (ch === "*" && next === "/") { block = false; i++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") { line = true; i++; continue; }
    if (ch === "/" && next === "*") { block = true; i++; continue; }
    if (ch === "'" || ch === '"' || ch === String.fromCharCode(96)) { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("Unclosed production function " + name);
}

// The production bridge is installed by the final Activity integration step,
// after the WebView has been configured and attached, not by the early project unpacker.
assert(!workflow.includes("bridge_registration =") &&
  !workflow.includes('webView.addJavascriptInterface(TacticForgeCareerStorage(this), "TFNativeStorage")'),
  "Project preparation must not attach the career bridge before the WebView is configured.");

const androidIntegrationScript = fs.readFileSync("scripts/ci/add-tacticforge-start-screen.sh", "utf8");
assert(androidIntegrationScript.includes('storage_bridge_line = \'webView.addJavascriptInterface(TacticForgeCareerStorage(this), "TFNativeStorage")\''),
  "The final Android integration step must attach the production career bridge.");
assert(androidIntegrationScript.includes('content_view_anchor = "setContentView(webView)"'),
  "The career bridge must be attached after the production WebView is installed in the Activity.");
assert(androidIntegrationScript.includes('content_view_anchor + "\\n        " + storage_bridge_line'),
  "The bridge must be registered immediately after setContentView and before the first page load.");
assert(androidIntegrationScript.includes("activity_source.count(storage_bridge_line) != 1"),
  "The production bridge must be registered exactly once.");
assert(androidIntegrationScript.includes('activity_path.write_text(activity_source, encoding="utf-8")'),
  "The final MainActivity bridge registration must be written before Android compilation.");

assert(!workflow.includes("document.readyState==='complete' && window.TFNativeStorage"),
  "Bridge availability must not depend on every game script finishing its first load.");
assert(workflow.includes("page diagnostics: ") && workflow.includes("String(location.href)"),
  "A missing bridge must report document readiness, URL, bridge methods and game bootstrap state.");

assert(app.includes("function tfCareerStorageReadCandidates(deferFallbacks)"),
  "Career startup must collect independent native, legacy-native and browser candidates.");
assert(app.includes('hostWindow.TFCareerRestoreSource=source;') &&
  app.includes("candidates.length;candidateIndex++"),
  "Restore diagnostics must identify the candidate that was actually selected.");

assert(workflow.includes("class TacticForgeCareerStorage(context: Context)"),
  "The app-private career bridge must be generated.");
assert(workflow.includes('private val careerFile = AtomicFile(File(context.filesDir, "tacticforge-career-v3-utf16le.save"))'),
  "The new career payload must use a versioned app-private UTF-16LE AtomicFile.");
assert(workflow.includes('private val legacyCareerFile = AtomicFile(File(context.filesDir, "tacticforge-career-v2.save"))'),
  "The previous UTF-8 AtomicFile must remain available as a one-time migration source.");

assert(workflow.includes("fun loadLegacyCareer(): String?"),
  "The Android bridge must expose the preserved legacy career as an independent fallback candidate.");
const generatedLoadStart=workflow.indexOf("fun loadCareer(): String?");
const generatedSaveStart=workflow.indexOf("fun saveCareer(valueBase64: String): String",generatedLoadStart);
assert(generatedLoadStart>=0 && generatedSaveStart>generatedLoadStart &&
  !workflow.slice(generatedLoadStart,generatedSaveStart).includes("legacyCareerFile.delete()"),
  "Reading legacy Android storage must not delete its source before JavaScript validates it.");
assert(workflow.includes("private fun readLegacyCareerBytes(): ByteArray?"),
  "Legacy Android data must remain readable without mutating its source during startup.");

assert(workflow.includes("stream.write(value)"),
  "The native save must write the already encoded byte array without a lossy charset conversion.");
assert(workflow.includes("Base64.decode(valueBase64, Base64.NO_WRAP)"),
  "The Android bridge must decode the ASCII Base64 UTF-16LE payload.");
assert(workflow.includes("Base64.encodeToString(it, Base64.NO_WRAP)"),
  "The Android bridge must return selected raw UTF-16LE bytes as Base64.");
const primaryLoadBlock=workflow.slice(
  workflow.indexOf("fun loadCareer(): String?"),
  workflow.indexOf("fun loadLegacyCareer(): String?")
);
assert(primaryLoadBlock.includes("readAtomicBytes()") && !primaryLoadBlock.includes("readLegacyCareerBytes()"),
  "The primary native read must not mislabel legacy data as current v3 storage.");
assert(workflow.includes("private fun utf16LeBytes(value: String): ByteArray"),
  "Legacy text migration must preserve every UTF-16 code unit without a UTF-8 encoder.");
const nativeWriteSource=extractFunction(app,"tfCareerStorageWrite");
assert(!nativeWriteSource.includes("bridge.loadCareer"),
  "A successful native save must not re-read and decode its entire payload through the JavaScript bridge.");
assert(nativeWriteSource.includes('accepted!=="OK"'),
  "The native save must require the Android byte-verification acknowledgement.");
assert(workflow.includes("readAtomicBytes()?.contentEquals(value) == true"),
  "AtomicFile must verify the exact bytes that were written.");
assert(workflow.includes('"OK"'),
  "The bridge must return a small acknowledgement rather than echoing the full career payload.");
assert(!workflow.includes('preferences.edit().putString("career_v2", value)'),
  "Compressed save data must never be written into SharedPreferences XML.");

// The bridge instrumentation must wait for the real production document navigation
// to finish before invoking evaluateJavascript. A WebView View can exist while its first
// asset page is still loading; probing it too early creates a flaky 30-second timeout.
const generatedBridgeTestStart = workflow.indexOf("fun javascriptBridgeCommitsAndReloadsCareerSnapshot()");
const generatedBridgeTestEnd = workflow.indexOf("fun productionMainActivitySavesCareer()", generatedBridgeTestStart);
assert(generatedBridgeTestStart >= 0 && generatedBridgeTestEnd > generatedBridgeTestStart,
  "The generated native bridge instrumentation method must exist exactly before the production save test.");
const generatedBridgeTest = workflow.slice(generatedBridgeTestStart, generatedBridgeTestEnd);
const launchHelperStart = workflow.indexOf("private fun launchAndFindWebView");
const launchHelperEnd = workflow.indexOf("private fun evaluateOrNull", launchHelperStart);
const launchHelper = workflow.slice(launchHelperStart, launchHelperEnd);
assert(launchHelperStart >= 0 && launchHelperEnd > launchHelperStart &&
  launchHelper.includes("instrumentation.uiAutomation.executeShellCommand") &&
  launchHelper.includes("am start -n") &&
  !launchHelper.includes("am start -W") &&
  launchHelper.includes("ActivityLifecycleMonitorRegistry.getInstance()") &&
  launchHelper.includes("getActivitiesInStage(Stage.RESUMED)") &&
  launchHelper.includes("candidate?.isAttachedToWindow == true"),
  "The production Activity must start through Android Activity Manager and the WebView must attach to its foreground window.");
assert(!launchHelper.includes("\n    }\n"),
  "The generated Kotlin Activity helper must use escaped braces in the Python template.");
const pageReadyCheck = generatedBridgeTest.indexOf('nativeUrl.startsWith("file:///android_asset/") && webViewAttached');
const renderReadyCheck = generatedBridgeTest.indexOf("window.TFCareerInitialRenderReady===true");
const bridgePayloadCall = generatedBridgeTest.indexOf("evaluateOrNull(instrumentation, webView, script, 90)");
assert(pageReadyCheck >= 0 && renderReadyCheck > pageReadyCheck && bridgePayloadCall > renderReadyCheck,
  "The production bridge payload must run only after the attached asset page and deferred initial render are ready.");
assert(generatedBridgeTest.includes("SystemClock.elapsedRealtime() + 90000") &&
  generatedBridgeTest.includes("SystemClock.elapsedRealtime() + 180000") &&
  generatedBridgeTest.includes("__JS_CALLBACK_TIMEOUT__") &&
  generatedBridgeTest.includes("JavaScript startup diagnostic callback did not return within 10 seconds."),
  "The bridge test must use bounded page/render readiness waits and preserve callback-timeout diagnostics.");

// Cold restore must wait for the real page and production game initialization before
// checking the saved state. Poll with evaluateOrNull so an early callback cannot abort
// the only test that proves data survives an Android process restart.
const generatedColdRestoreStart = workflow.indexOf("fun productionMainActivityRestoresCareerAfterColdStart()");
const generatedColdRestoreEnd = workflow.indexOf("private fun findWebView", generatedColdRestoreStart);
assert(generatedColdRestoreStart >= 0 && generatedColdRestoreEnd > generatedColdRestoreStart,
  "The generated cold-restore instrumentation method must exist.");
const generatedColdRestoreTest = workflow.slice(generatedColdRestoreStart, generatedColdRestoreEnd);
const generatedSaveTestStart = workflow.indexOf("fun productionMainActivitySavesCareer()");
const generatedSaveTestEnd = workflow.indexOf("fun productionMainActivityRestoresCareerAfterColdStart()", generatedSaveTestStart);
const generatedSaveTest = workflow.slice(generatedSaveTestStart, generatedSaveTestEnd);
assert(generatedSaveTest.includes("window.TFCareerInitialRenderReady===true"),
  "The production Settings save test must wait until the deferred first render is complete.");
const coldRestorePageReady = generatedColdRestoreTest.indexOf('pageUrl.startsWith("file:///android_asset/") && webViewAttached');
const coldRestoreStartupProbe = generatedColdRestoreTest.indexOf("evaluateOrNull(instrumentation, webView");
const coldRestorePollingStart = generatedColdRestoreTest.indexOf("val restoreDeadline");
const coldRestoreDiagnosticsStart = generatedColdRestoreTest.indexOf("val diagnostics", coldRestorePollingStart);
const coldRestorePolling = generatedColdRestoreTest.slice(coldRestorePollingStart, coldRestoreDiagnosticsStart);
assert(coldRestorePageReady >= 0 && coldRestoreStartupProbe > coldRestorePageReady &&
  generatedColdRestoreTest.includes("SystemClock.elapsedRealtime() + 180000") &&
  generatedColdRestoreTest.includes("window.TFGameReady===true") &&
  generatedColdRestoreTest.includes("window.TFCareerInitialRenderReady===true"),
  "Cold restore must wait for the attached asset page, production game readiness, and completed initial render.");
assert(coldRestorePolling.includes("evaluateOrNull(instrumentation, webView") &&
  !coldRestorePolling.includes("evaluate(instrumentation, webView"),
  "Cold restore polling must not use the blocking 30-second JavaScript helper.");
assert(coldRestorePolling.includes("__JS_CALLBACK_TIMEOUT__") &&
  generatedColdRestoreTest.includes("window.TFCareerLoadedFromNative===true") &&
  generatedColdRestoreTest.includes("WebView did not return career restore diagnostics"),
  "Cold restore failures must retain callback-timeout and native-restore diagnostics.");

// Storage reads explicitly record the backend so native restores are not rewritten
// synchronously during every launch.
const nativeCodecSource = ["tfCareerNativeEncode", "tfCareerNativeDecode"]
  .map(name => extractFunction(app, name)).join("\n");
const readSource = nativeCodecSource + "\n" + extractFunction(app, "tfCareerStorageReadCandidates") + "\n" + extractFunction(app, "tfCareerStorageRead");
assert(readSource.includes("function tfCareerStorageReadCandidates(deferFallbacks)"),
  "The storage read fixture must exercise the production multi-source fallback path.");
function utf16LeBase64(value) {
  const bytes = Buffer.alloc(value.length * 2);
  for (let index = 0; index < value.length; index += 1) {
    bytes.writeUInt16LE(value.charCodeAt(index), index * 2);
  }
  return bytes.toString("base64");
}
const readContext = vm.createContext({
  KEY: "tacticforge_career_v2",
  window: {
    TFNativeStorage: {
      loadCareer() { return utf16LeBase64("native-career"); }
    }
  },
  localStorage: {
    getItem() { throw new Error("Browser storage must not be used when native data exists."); }
  },
  atob,
  btoa,
  console
});
vm.runInContext(readSource + "\nglobalThis.readCareer = tfCareerStorageRead;", readContext);
assert.equal(readContext.readCareer(), "native-career");
assert.equal(readContext.window.TFCareerStorageSource, "native",
  "A successful UTF-16LE Android bridge read must be identified as native storage.");

const browserContext = vm.createContext({
  KEY: "tacticforge_career_v2",
  window: {},
  localStorage: { getItem() { return "browser-career"; } },
  atob,
  btoa,
  console
});
vm.runInContext(readSource + "\nglobalThis.readCareer = tfCareerStorageRead;", browserContext);
assert.equal(browserContext.readCareer(), "browser-career");
assert.equal(browserContext.window.TFCareerStorageSource, "browser",
  "Legacy browser saves must remain readable and identifiable for migration.");

// Current saves should not normalize/re-price every player again on cold start.
const worldSource = extractFunction(app, "ensureWorldClubData");
const normalizedPlayers = [{ id: "p1", clubId: "club-1" }];
const worldContext = vm.createContext({
  W: {
    clubs: [{ id: "club-1" }],
    leagues: [{ id: "league-1" }]
  },
  completePlayerProfiles() {
    throw new Error("A current career must not re-normalize the full world on startup.");
  }
});
vm.runInContext(worldSource + "\nglobalThis.ensure = ensureWorldClubData;", worldContext);
const currentState = { players: normalizedPlayers, scoutingVersion: 2 };
assert.equal(worldContext.ensure(currentState), true);
assert.equal(currentState.players.length, 1);
assert.equal(currentState.clubs.length, 1);

// When a club is missing from an otherwise current save, only newly added players
// should be normalized.
const newClubPlayers = [];
const missingClubContext = vm.createContext({
  W: {
    clubs: [{ id: "club-1" }, { id: "club-2" }],
    leagues: [{ id: "league-1" }]
  },
  seededPlayer(club, index) {
    return { id: club.id + "-player-" + index, clubId: club.id };
  },
  completePlayerProfiles(players) { newClubPlayers.push(players.slice()); }
});
vm.runInContext(worldSource + "\nglobalThis.ensure = ensureWorldClubData;", missingClubContext);
const partialState = { players: [{ id: "p1", clubId: "club-1" }], scoutingVersion: 2 };
assert.equal(missingClubContext.ensure(partialState), true);
assert.equal(partialState.players.length, 26);
assert.equal(newClubPlayers.length, 1);
assert.equal(newClubPlayers[0].length, 25,
  "Only the new club's generated players should be normalized.");

const safeLoadSource = extractFunction(app, "safeLoad");
assert(safeLoadSource.includes('hostWindow.TFCareerLoadedFromNative=source==="native"'),
  "A restored career must remember whether it came from the selected native candidate.");
assert(safeLoadSource.includes("TFCareerLoadedFromNative=false"),
  "A missing or invalid saved career must request an initial save.");
assert(safeLoadSource.includes("TFCareerRestoreFailed=restoreHasPayload") &&
  safeLoadSource.includes("TFCareerRestoreStage=restoreHasPayload?restoreStage:\"empty\"") &&
  safeLoadSource.includes("TFCareerRestoreError=restoreHasPayload?reason:\"\""),
  "A failed restore must preserve the source-specific failure stage and reason.");
const saveSource = extractFunction(app, "save");
assert(saveSource.includes("window.TFCareerRestoreFailed===true") &&
  saveSource.includes("Запись заблокирована"),
  "A failed restore must block writes that would overwrite the existing career.");


// The single Gradle build creates both APKs; the emulator script installs them explicitly
// and keeps the production app installed while saving, force-stopping and restoring its career.
const emulatorScript = fs.readFileSync("scripts/ci/run-career-emulator-test.sh", "utf8");
assert(emulatorScript.includes('settings put system screen_off_timeout 1800000') &&
  emulatorScript.includes("svc power stayon true"),
  "The disposable emulator must remain awake throughout native career instrumentation.");
assert(emulatorScript.includes('if [[ "$test_method" == "productionMainActivityRestoresCareerAfterColdStart" ]]') &&
  emulatorScript.includes("timeout_seconds=480"),
  "Cold-restore instrumentation must have enough time for first-load WebView initialization.");
const instrumentationApkCheck = emulatorScript.indexOf('if [[ -z "$TEST_APK" || ! -s "$TEST_APK" ]]');
assert(instrumentationApkCheck >= 0,
  "The built instrumentation APK must be checked before either package is installed.");
assert(!emulatorScript.includes("connectedDebugAndroidTest") &&
  !emulatorScript.includes("run_gradle_instrumentation"),
  "The emulator phase must not invoke Gradle connected tests that can uninstall the target package.");
assert(emulatorScript.includes("printf '%s\\n' \"$output\""),
  "Direct instrumentation output must end with a real newline.");
assert(emulatorScript.includes("grep -Eq 'OK \\([0-9]+ test[s]?\\)'"),
  "Direct instrumentation must recognize AndroidJUnitRunner's OK (N test[s]) success line.");
const sharedInstall = emulatorScript.indexOf("install_apk() {");
assert(sharedInstall >= 0 &&
  emulatorScript.includes('adb -s "$SERIAL" install -r -t "$apk_path"') &&
  emulatorScript.includes('"--no-streaming"'),
  "Both APKs must use the shared bounded, non-streaming adb install helper.");
assert(emulatorScript.includes('if [[ "$argument" == "shell" ]]') &&
  emulatorScript.includes('if [[ "$argument" == "install" && "$shell_seen" == "0" ]]'),
  "The adb wrapper must not inject host adb flags into device-side pm install commands.");
assert(emulatorScript.includes("INSTALL_FAILED_VERIFICATION_FAILURE") &&
  emulatorScript.includes("Integrity verification timed out") &&
  emulatorScript.includes("/data/local/tmp/tf-") &&
  emulatorScript.includes('shell pm install -r -t "$device_apk"') &&
  emulatorScript.includes("Local Package Manager fallback also failed"),
  "An API 35 integrity-verifier timeout must retry the exact APK from local storage without skipping tests.");
const productionInstall = emulatorScript.indexOf('install_apk "$APP_APK" "Production application"');
const packageVerifierDisable = emulatorScript.indexOf('settings put global package_verifier_enable 0');
const adbInstallVerifierDisable = emulatorScript.indexOf('settings put global verifier_verify_adb_installs 0');
assert(packageVerifierDisable >= 0 && adbInstallVerifierDisable > packageVerifierDisable &&
  packageVerifierDisable < productionInstall &&
  emulatorScript.includes('PACKAGE_VERIFIER_ENABLED') &&
  emulatorScript.includes('ADB_INSTALL_VERIFIER_ENABLED'),
  "The disposable API 35 emulator must disable and verify remote APK verification before installing either APK.");
const testInstall = emulatorScript.indexOf('install_apk "$TEST_APK" "Career instrumentation"');
const instrumentationLookup = emulatorScript.indexOf('adb -s "$SERIAL" shell pm list instrumentation');
assert(productionInstall >= 0 && testInstall > productionInstall && instrumentationLookup > testInstall,
  "The production package must be installed before the test APK and runner lookup.");
assert(emulatorScript.includes("TF_ADB_INSTALL_TIMEOUT_SECONDS") &&
  emulatorScript.includes("ADB command timed out after") &&
  emulatorScript.includes("dumpsys package"),
  "APK installation must be bounded and emit Package Manager diagnostics on failure.");
assert(emulatorScript.includes('adb -s "$SERIAL" shell pm path "$APP_PACKAGE"'),
  "The production target package must be verified installed before instrumentation starts.");
assert(emulatorScript.includes('index($0, "(target=" target ")")') &&
  emulatorScript.includes('sub(/^instrumentation:/, "")'),
  "The package-manager lookup must select the runner targeting the production application.");
assert(emulatorScript.includes('run_direct_instrumentation "javascriptBridgeCommitsAndReloadsCareerSnapshot"'));
assert(emulatorScript.includes('run_direct_instrumentation "productionMainActivitySavesCareer"'));
assert(emulatorScript.includes('run_direct_instrumentation "productionMainActivityRestoresCareerAfterColdStart"'));
assert(emulatorScript.includes("am force-stop") && emulatorScript.includes("run-as") &&
  emulatorScript.includes("tacticforge-career-v3-utf16le.save"),
  "The native save file must be checked after process stop and before cold restore.");
assert(emulatorScript.includes('ls -ln "$SAVE_FILE"') &&
  emulatorScript.includes("SAVE_FILE_SIZE") &&
  emulatorScript.includes("NATIVE CAREER FILE SURVIVED FORCE-STOP:"),
  "The native save must be verified by the real app-private file size after force-stop.");
assert(!emulatorScript.includes("sh -c 'test -s files/tacticforge-career-v3-utf16le.save'"),
  "Do not use the unsupported run-as shell assertion that reported a false missing file.");
assert(emulatorScript.split('install_apk "$APP_APK" "Production application"').length === 2);
assert(emulatorScript.split('install_apk "$TEST_APK" "Career instrumentation"').length === 2);

const validCareerJson = JSON.stringify({
  schema: 2,
  players: Array.from({ length: 500 }, (_, index) => ({ id: "p" + index })),
  schedule: { "league-1": [] },
  standings: { "league-1": {} },
  managedClubId: "club-1",
  date: "2026-12-19"
});
function verifyRestoreOrigin(storageSource, expectedNative) {
  const context = vm.createContext({
    window: { TFCareerStorageSource: storageSource },
    tfCareerStorageReadCandidates() { return [{ source: storageSource, value: "packed-career" }]; },
    tfCareerUnpackSave() { return validCareerJson; },
    clubById: new Map([["club-1", {}]]),
    ensureClubManagerData() {},
    ensureWorldClubData() {},
    ensureLeagueScheduleState() {},
    ensureNationalCupState() {},
    ensureContinentalCupState() {},
    makeInitial() { return { freshCareer: true }; },
    JSON,
    console
  });
  vm.runInContext(safeLoadSource + "\nglobalThis.restoreCareer = safeLoad;", context);
  const restored = context.restoreCareer();
  assert.equal(restored.date, "2026-12-19");
  assert.equal(context.window.TFCareerLoadedFromNative, expectedNative,
    "The restored career must retain the actual storage origin.");
}
verifyRestoreOrigin("native", true);
verifyRestoreOrigin("browser", false);

const invalidNativeRestoreContext = vm.createContext({
  window: { TFCareerStorageSource: "native" },
  tfCareerStorageReadCandidates() { return [{ source: "native", value: "{broken-native-save" }]; },
  tfCareerUnpackSave(value) { return value; },
  makeInitial() { return { freshCareer: true }; },
  JSON,
  console
});
vm.runInContext(safeLoadSource + "\nglobalThis.restoreCareer = safeLoad;", invalidNativeRestoreContext);
assert.equal(invalidNativeRestoreContext.restoreCareer().freshCareer, true);
assert.equal(invalidNativeRestoreContext.window.TFCareerRestoreFailed, true,
  "An existing but unreadable native save must be marked failed, not treated as an empty new career.");
assert.equal(invalidNativeRestoreContext.window.TFCareerRestoreStage, "json-parse");
assert.match(invalidNativeRestoreContext.window.TFCareerRestoreError, /JSON|position|property|Unexpected token/i);

const missingCareerContext = vm.createContext({
  window: { TFCareerStorageSource: "none" },
  tfCareerStorageReadCandidates() { return []; },
  tfCareerUnpackSave(value) { return value; },
  clubById: new Map(),
  makeInitial() { return { freshCareer: true }; },
  JSON,
  console
});
vm.runInContext(safeLoadSource + "\nglobalThis.restoreCareer = safeLoad;", missingCareerContext);
assert.equal(missingCareerContext.restoreCareer().freshCareer, true);
assert.equal(missingCareerContext.window.TFCareerLoadedFromNative, false,
  "A new career must be marked for its first persistent write.");
assert.equal(missingCareerContext.window.TFCareerRestoreFailed, false,
  "A genuinely missing save must remain eligible for initial persistence.");

const startup = app.slice(app.lastIndexOf("tfInitBackNavigation();"));
assert(startup.includes("const tfCareerNeedsInitialSave="),
  "Startup must decide whether this career needs a save or a browser-to-native migration.");
assert(startup.includes("const tfCareerRestoreBlocked=") &&
  startup.includes("!tfCareerRestoreBlocked") &&
  startup.includes("if(tfCareerRestoreBlocked)"),
  "An existing career that failed restoration must not be overwritten by the delayed initial save.");
assert(startup.indexOf("renderAll();") < startup.indexOf("setTimeout(function(){"),
  "The first render must happen before deferred startup work is scheduled.");
assert(startup.includes("window.TFCareerInitialSaveTimer=setTimeout(function(){") && startup.includes("},2500);"),
  "The first world-sized save must wait until the UI has had time to become interactive.");
assert(startup.includes("window.TFCareerInitialSaveComplete===true"),
  "A manual save must cancel the delayed first-save task instead of writing the career twice.");
assert(startup.includes("tfClubFinanceEnsureWorld();") && startup.indexOf("tfClubFinanceEnsureWorld();") > startup.indexOf("renderAll();"),
  "The full world finance model must be initialized only after the first render.");
assert(!startup.includes("calendarMonth=state.date.slice(0,7);save();renderAll();"),
  "Startup must not compress and rewrite a full career synchronously on every launch.");

// Starting a new career must clear the Android-native copy as well as localStorage.
const startScreenScript = fs.readFileSync("scripts/ci/add-tacticforge-start-screen.sh", "utf8");
const newCareerSource = extractFunction(startScreenScript, "finishNewCareer");
assert(newCareerSource.includes("window.TFNativeStorage"));
assert(newCareerSource.includes("nativeStorage.clearCareer()"));
assert(newCareerSource.includes("nativeStorage.loadCareer()"));
assert(newCareerSource.includes("remainingCareer != null && remainingCareer !== \"\""),
  "The new-career flow must treat both null and undefined as an empty Android save.");

function runNewCareer(nativeStorage) {
  const values = new Map([
    ["tacticforge_career_v2", "old-browser-career"],
    ["tf_new_career_select_club", "old-club"]
  ]);
  let reloadCount = 0;
  let dialog = null;
  const localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
  const context = vm.createContext({
    localStorage,
    window: {
      TFNativeStorage: nativeStorage || null,
      location: { reload() { reloadCount += 1; } }
    },
    openDialog(heading, html) { dialog = { heading, html }; }
  });
  vm.runInContext(newCareerSource + "\nglobalThis.startNewCareerNow = finishNewCareer;", context);
  context.startNewCareerNow();
  return { values, reloadCount, dialog };
}

const persistedNativeCareer = {
  value: "old-native-career",
  clearCareer() { this.value = null; return true; },
  loadCareer() { return this.value; }
};
const nativeReset = runNewCareer(persistedNativeCareer);
assert.equal(nativeReset.reloadCount, 1, "A verified native reset should start the new career.");
assert.equal(persistedNativeCareer.value, null, "The old SharedPreferences career must be cleared.");

const nullableBridgeCareer = {
  value: "old-native-career",
  clearCareer() { this.value = undefined; return true; },
  loadCareer() { return this.value; }
};
const nullableBridgeReset = runNewCareer(nullableBridgeCareer);
assert.equal(nullableBridgeReset.reloadCount, 1,
  "A cleared Kotlin nullable String returned as JavaScript undefined must be accepted as empty.");
assert.equal(nativeReset.values.get("tf_new_career_create_manager"), "1");
assert.equal(nativeReset.values.has("tacticforge_career_v2"), false,
  "The old browser fallback save must also be removed.");
assert.equal(nativeReset.values.has("tf_new_career_select_club"), false);

const browserReset = runNewCareer(null);
assert.equal(browserReset.reloadCount, 1, "Browser-only mode must still be able to start a new career.");
assert.equal(browserReset.values.has("tacticforge_career_v2"), false);
assert.equal(browserReset.values.get("tf_new_career_create_manager"), "1");

const preservedNativeCareer = {
  value: "career-must-not-be-lost",
  clearCareer() { return false; },
  loadCareer() { return this.value; }
};
const failedNativeReset = runNewCareer(preservedNativeCareer);
assert.equal(failedNativeReset.reloadCount, 0,
  "The game must not reload into a new career until native reset is confirmed.");
assert.equal(preservedNativeCareer.value, "career-must-not-be-lost",
  "A failed clear must leave the existing native career intact.");
assert.equal(failedNativeReset.values.has("tf_new_career_create_manager"), false,
  "A failed native reset must roll back the new-manager onboarding flag.");
assert.equal(failedNativeReset.values.get("tacticforge_career_v2"), "old-browser-career",
  "A failed native reset must restore the browser fallback save.");
assert.ok(failedNativeReset.dialog,
  "A failed native reset must display a visible explanation.");

const storageGenerator = fs.readFileSync("scripts/ci/prepare-android-project.sh", "utf8");
assert(storageGenerator.includes('val preferencesCleared = preferences.edit().remove("career_v2").commit()') &&
  storageGenerator.includes('!preferences.contains("career_v2")') &&
  storageGenerator.includes('!hasAtomicFileArtifacts("tacticforge-career-v3-utf16le.save")') &&
  storageGenerator.includes('!hasAtomicFileArtifacts("tacticforge-career-v2.save")'),
  "The Android clearCareer implementation must verify SharedPreferences and both AtomicFile base/backup/temp files are gone.");
assert(storageGenerator.includes("private fun hasAtomicFileArtifacts(fileName: String): Boolean"),
  "Career deletion must verify the AtomicFile base, backup and temporary files directly.");
assert(androidIntegrationScript.includes('var clearResult = nativeStorage.clearCareer();') &&
  androidIntegrationScript.includes('remainingCareer != null && remainingCareer !== ""'),
  "New-career reset must validate both the native clear result and a nullable load result.");
assert(storageGenerator.includes("val clearThroughWebView = evaluateOrNull(instrumentation, webView,") &&
  storageGenerator.includes("remaining==null ? 1 : 0") &&
  storageGenerator.includes("The production JavascriptInterface must clear and verify the native career."),
  "The real Android WebView instrumentation test must exercise native career deletion.");
assert(storageGenerator.includes("careerFile.delete()") && storageGenerator.includes("legacyCareerFile.delete()"),
  "The Android clearCareer implementation must remove both current and legacy AtomicFiles.");

console.log("CAREER NATIVE BRIDGE / STARTUP TEST PASSED:", JSON.stringify({
  productionWebViewBridge: "registered",
  nativeAndBrowserStorageDetection: "passed",
  currentCareerPlayerNormalization: "skipped",
  missingClubNormalization: "only-new-players",
  firstRenderBeforeInitialSave: true
}));
