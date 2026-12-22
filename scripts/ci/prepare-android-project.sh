set -euo pipefail
rm -rf project
mkdir -p project

if [ -f "TacticForge-FM-2.0.0-Repository-Update.zip" ]; then
  unzip -q -o "TacticForge-FM-2.0.0-Repository-Update.zip" -d project
fi

while IFS= read -r -d '' inner_zip; do
  unzip -q -o "$inner_zip" -d "${inner_zip%.zip}_extracted"
done < <(find project -maxdepth 4 -type f -name "*.zip" -print0)

MANIFEST="$(find project -maxdepth 8 -path "*/src/main/AndroidManifest.xml" | head -n 1 || true)"
if [ -z "$MANIFEST" ]; then
  cp -r tfandroid/. project/
  MANIFEST="$(find project -maxdepth 8 -path "*/src/main/AndroidManifest.xml" | head -n 1 || true)"
fi

test -n "$MANIFEST"
MAIN_DIR="$(dirname "$MANIFEST")"
APP_DIR="$(dirname "$(dirname "$MAIN_DIR")")"
ROOT_DIR="$(dirname "$APP_DIR")"

MAIN_ACTIVITY="$(find "$MAIN_DIR" -name MainActivity.kt -print -quit)"
test -s "$MAIN_ACTIVITY"
python3 - "$MAIN_ACTIVITY" "$MAIN_DIR" <<'PY'
import re
import sys
from pathlib import Path

activity_path = Path(sys.argv[1])
main_dir = Path(sys.argv[2])
source = activity_path.read_text(encoding="utf-8")
package_match = re.search(r"^package\s+([A-Za-z0-9_.]+)\s*$", source, re.MULTILINE)
if not package_match:
    raise SystemExit("Cannot determine the Android application package for career storage.")
package_name = package_match.group(1)

package_dir = main_dir / "java" / Path(*package_name.split("."))
package_dir.mkdir(parents=True, exist_ok=True)
helper_path = package_dir / "TacticForgeCareerStorage.kt"
helper = f'''package {package_name}

import android.content.Context
import android.content.SharedPreferences
import android.util.AtomicFile
import android.util.Base64
import android.webkit.JavascriptInterface
import java.io.File
import java.io.FileOutputStream

/** Lossless app-private career storage for arbitrary UTF-16 code units from the JS LZ stream. */
class TacticForgeCareerStorage(context: Context) {{
    private val lock = Any()
    private val preferences: SharedPreferences =
        context.applicationContext.getSharedPreferences("tacticforge_career_storage", Context.MODE_PRIVATE)
    private val storageFilesDir: File = context.filesDir

    // Version 3 stores raw UTF-16LE bytes, not UTF-8 text. The LZ token stream can contain
    // isolated UTF-16 surrogates, which a UTF-8 encoder would replace and silently corrupt.
    private val careerFile = AtomicFile(File(context.filesDir, "tacticforge-career-v3-utf16le.save"))
    // Previous builds wrote UTF-8 text into this file. Keep it only as a one-time migration source.
    private val legacyCareerFile = AtomicFile(File(context.filesDir, "tacticforge-career-v2.save"))

    private fun readAtomicBytes(): ByteArray? = try {{
        careerFile.openRead().use {{ it.readBytes() }}
    }} catch (_: Exception) {{
        null
    }}

    private fun readLegacyCareerFile(): String? = try {{
        legacyCareerFile.openRead().bufferedReader(Charsets.UTF_8).use {{ it.readText() }}
    }} catch (_: Exception) {{
        null
    }}

    // Check AtomicFile's base, backup and in-progress files directly. openRead()
    // can restore a backup as a side effect, which is not an appropriate delete check.
    private fun hasAtomicFileArtifacts(fileName: String): Boolean {{
        val base = File(storageFilesDir, fileName)
        return base.exists() ||
            File(base.path + ".bak").exists() ||
            File(base.path + ".new").exists()
    }}

    // Build UTF-16LE manually so even unpaired surrogate code units survive migration unchanged.
    private fun utf16LeBytes(value: String): ByteArray {{
        val bytes = ByteArray(value.length * 2)
        for (index in value.indices) {{
            val code = value[index].code
            bytes[index * 2] = (code and 0xff).toByte()
            bytes[index * 2 + 1] = ((code ushr 8) and 0xff).toByte()
        }}
        return bytes
    }}

    private fun writeAtomicBytes(value: ByteArray): Boolean {{
        var stream: FileOutputStream? = null
        return try {{
            stream = careerFile.startWrite()
            stream.write(value)
            careerFile.finishWrite(stream)
            stream = null
            readAtomicBytes()?.contentEquals(value) == true
        }} catch (_: Exception) {{
            stream?.let {{ careerFile.failWrite(it) }}
            false
        }}
    }}

    private fun readLegacyCareerBytes(): ByteArray? {{
        val legacyFileValue = readLegacyCareerFile()
        if (!legacyFileValue.isNullOrEmpty()) return utf16LeBytes(legacyFileValue)

        val legacyPreferenceValue = try {{
            preferences.getString("career_v2", null)
        }} catch (_: Exception) {{
            null
        }}
        return if (!legacyPreferenceValue.isNullOrEmpty()) utf16LeBytes(legacyPreferenceValue) else null
    }}

    @JavascriptInterface
    fun loadCareer(): String? = synchronized(lock) {{
        // Never migrate/delete a candidate merely because its bytes can be copied.
        // JavaScript must first decompress, parse, and validate the career structure.
        val current = readAtomicBytes()
        current?.let {{ Base64.encodeToString(it, Base64.NO_WRAP) }}
    }}

    @JavascriptInterface
    fun loadLegacyCareer(): String? = synchronized(lock) {{
        val legacy = readLegacyCareerBytes()
        legacy?.let {{ Base64.encodeToString(it, Base64.NO_WRAP) }}
    }}

    // JS passes Base64(UTF-16LE), keeping the bridge payload ASCII-only and lossless.
    @JavascriptInterface
    fun saveCareer(valueBase64: String): String = synchronized(lock) {{
        try {{
            val bytes = Base64.decode(valueBase64, Base64.NO_WRAP)
            if (bytes.isEmpty()) return@synchronized "ERR_EMPTY"
            if (bytes.size % 2 != 0) return@synchronized "ERR_FORMAT"
            if (!writeAtomicBytes(bytes)) return@synchronized "ERR_VERIFY"
            try {{ preferences.edit().remove("career_v2").apply() }} catch (_: Exception) {{}}
            try {{ legacyCareerFile.delete() }} catch (_: Exception) {{}}
            "OK"
        }} catch (_: IllegalArgumentException) {{
            "ERR_BASE64"
        }} catch (_: Exception) {{
            "ERR_WRITE"
        }}
    }}

    @JavascriptInterface
    fun clearCareer(): Boolean = synchronized(lock) {{
        try {{
            val preferencesCleared = preferences.edit().remove("career_v2").commit()
            careerFile.delete()
            legacyCareerFile.delete()
            preferencesCleared &&
                !preferences.contains("career_v2") &&
                !hasAtomicFileArtifacts("tacticforge-career-v3-utf16le.save") &&
                !hasAtomicFileArtifacts("tacticforge-career-v2.save")
        }} catch (_: Exception) {{
            false
        }}
    }}
}}
'''
helper_path.write_text(helper, encoding="utf-8")
print("Installed lossless UTF-16LE AtomicFile career storage:", helper_path)

# The durable bridge is attached by add-tacticforge-start-screen.sh after the
# WebView settings, WebChromeClient and Activity view hierarchy are configured.
# Keeping registration in one place prevents an early injection from suppressing
# the final production registration.

# Add a real Android instrumentation test that calls the bridge from WebView JS.
app_dir = main_dir.parent.parent
gradle_kts = app_dir / "build.gradle.kts"
gradle_groovy = app_dir / "build.gradle"
gradle_path = gradle_kts if gradle_kts.is_file() else gradle_groovy
if not gradle_path.is_file():
    raise SystemExit("Cannot locate the Android app Gradle file for the career storage instrumentation test.")

gradle_source = gradle_path.read_text(encoding="utf-8")
if gradle_path.suffix == ".kts":
    runner_line = 'testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"'
    dependency_lines = (
        '    androidTestImplementation("androidx.test:runner:1.6.2")',
        '    androidTestImplementation("androidx.test.ext:junit:1.2.1")',
    )
    dependencies_block = "dependencies {\n" + "\n".join(dependency_lines) + "\n}\n"
else:
    runner_line = 'testInstrumentationRunner "androidx.test.runner.AndroidJUnitRunner"'
    dependency_lines = (
        "    androidTestImplementation 'androidx.test:runner:1.6.2'",
        "    androidTestImplementation 'androidx.test.ext:junit:1.2.1'",
    )
    dependencies_block = "dependencies {\n" + "\n".join(dependency_lines) + "\n}\n"

if "testInstrumentationRunner" not in gradle_source:
    default_config = re.search(r"(?m)^([ \t]*)defaultConfig\s*\{", gradle_source)
    if not default_config:
        raise SystemExit("Cannot find defaultConfig in the Android app Gradle file.")
    indent = default_config.group(1) + "    "
    gradle_source = (
        gradle_source[:default_config.end()]
        + "\n"
        + indent
        + runner_line
        + gradle_source[default_config.end():]
    )

missing_dependencies = [line for line in dependency_lines if line.split("(")[0].split("'")[0] not in gradle_source]
if missing_dependencies:
    dependency_match = re.search(r"(?m)^dependencies\s*\{", gradle_source)
    if dependency_match:
        gradle_source = (
            gradle_source[:dependency_match.end()]
            + "\n"
            + "\n".join(missing_dependencies)
            + gradle_source[dependency_match.end():]
        )
    else:
        gradle_source = gradle_source.rstrip() + "\n\n" + dependencies_block
gradle_path.write_text(gradle_source, encoding="utf-8")

test_dir = app_dir / "src" / "androidTest" / "java" / Path(*package_name.split("."))
test_dir.mkdir(parents=True, exist_ok=True)
test_path = test_dir / "TacticForgeCareerStorageInstrumentedTest.kt"
test_source = f'''package {package_name}

import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

@RunWith(AndroidJUnit4::class)
class TacticForgeCareerStorageInstrumentedTest {{
    @Test
    fun javascriptBridgeCommitsAndReloadsCareerSnapshot() {{
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val initialStorage = TacticForgeCareerStorage(context)
        assertTrue("Could not clear previous bridge-test career.", initialStorage.clearCareer())

        // Exercise the same attached production WebView and JavascriptInterface used by the game.
        // An unattached WebView built from applicationContext does not reliably deliver page callbacks
        // on Android emulators, so it cannot prove that the real application bridge works.
        val (activity, webView) = launchAndFindWebView(instrumentation, context)
        try {{
            // The Activity can contain an attached WebView before its initial asset navigation
            // has finished. Do not send evaluateJavascript into a page that is still loading:
            // slow emulator boots can otherwise leave the first callback pending indefinitely.
            val pageReadyDeadline = SystemClock.elapsedRealtime() + 90000
            var nativeUrl = ""
            var loadProgress = -1
            var webViewAttached = false
            while (SystemClock.elapsedRealtime() < pageReadyDeadline) {{
                instrumentation.runOnMainSync {{
                    nativeUrl = webView.url ?: ""
                    loadProgress = webView.progress
                    webViewAttached = webView.isAttachedToWindow
                }}
                if (nativeUrl.startsWith("file:///android_asset/") && webViewAttached) break
                SystemClock.sleep(250)
            }}
            assertTrue(
                "The production WebView did not attach its initial asset page before the bridge probe. " +
                    "URL: " + nativeUrl + "; progress: " + loadProgress +
                    "; attached: " + webViewAttached,
                nativeUrl.startsWith("file:///android_asset/") && webViewAttached
            )

            // The game API is exported before the deferred renderAll() timer runs.
            // Wait for that expensive first render to finish before sending a large JS-to-native
            // payload, otherwise evaluateJavascript can queue behind renderAll() and time out.
            val startupReadyDeadline = SystemClock.elapsedRealtime() + 180000
            var startupReady = false
            var lastStartupProbe = "not-started"
            while (SystemClock.elapsedRealtime() < startupReadyDeadline && !startupReady) {{
                val probe = evaluateOrNull(instrumentation, webView,
                    "(function(){{var g=window.TFGame;var b=window.TFNativeStorage;return document.readyState!=='loading' && window.TFGameReady===true && window.TFCareerInitialRenderReady===true && g && g.state && typeof g.save==='function' && b && typeof b.saveCareer==='function' && typeof b.loadCareer==='function' ? 1 : 0;}})()",
                    8)
                lastStartupProbe = probe ?: "__JS_CALLBACK_TIMEOUT__"
                startupReady = probe == "1"
                if (!startupReady) SystemClock.sleep(500)
            }}
            val bridgeDiagnostics = evaluateOrNull(instrumentation, webView,
                "(function(){{var b=window.TFNativeStorage;var g=window.TFGame;return 'ready='+document.readyState+';url='+String(location.href)+';bridge='+typeof b+';save='+(b?typeof b.saveCareer:'missing')+';load='+(b?typeof b.loadCareer:'missing')+';game='+typeof g+';gameReady='+(window.TFGameReady===true)+';initialRenderReady='+(window.TFCareerInitialRenderReady===true)+';startup='+JSON.stringify(window.TFStartupDiagnostics||{{}})+';startupError='+String(window.TFStartupError||'');}})()",
                10) ?: "JavaScript startup diagnostic callback did not return within 10 seconds."
            assertTrue(
                "The production game did not finish its deferred initial render and expose the native career bridge within 180 seconds. " +
                    "Last startup probe: " + lastStartupProbe + "; page diagnostics: " + bridgeDiagnostics +
                    "; native URL: " + nativeUrl + "; load progress: " + loadProgress +
                    "; attached: " + webViewAttached,
                startupReady
            )

            // Include byte-valued characters, XML-illegal controls and isolated UTF-16 surrogates.
            // These are all possible in the compressed career stream and must survive the native file.
            val payload = buildString {{
                append("TFCAREER-LZ1:")
                repeat(128) {{
                    for (character in 0..255) append(character.toChar())
                }}
                for (character in 0xD800..0xDFFF) append(character.toChar())
            }}
            assertTrue("The regression payload must contain XML-illegal control characters.",
                payload.any {{ it.code < 0x20 }})
            assertTrue("The regression payload must contain UTF-16 surrogate code units.",
                payload.any {{ it.code in 0xD800..0xDFFF }})

            val encodedPayload = JSONObject.quote(payload)
            val script = "(function(){{var p=" + encodedPayload +
                ";function enc(t){{var b='';for(var i=0;i<t.length;i++){{var c=t.charCodeAt(i);b+=String.fromCharCode(c&255,c>>>8);}}return btoa(b);}}" +
                "function dec(s){{var b=atob(s),o='';if(b.length%2)return null;for(var i=0;i<b.length;i+=2)o+=String.fromCharCode(b.charCodeAt(i)|(b.charCodeAt(i+1)<<8));return o;}}" +
                "var e=enc(p),s=TFNativeStorage.saveCareer(e);" +
                "return s===\\"OK\\" && dec(TFNativeStorage.loadCareer())===p;}})()"
            val result = evaluateOrNull(instrumentation, webView, script, 90)
            assertTrue("Production WebView JavaScript evaluation timed out after 90 seconds while verifying the UTF-16 career bridge.",
                result != null)
            assertEquals("The production JavascriptInterface must save and read the exact UTF-16 payload.",
                "true", result)

            // A fresh storage instance must read the exact bytes committed by the production bridge.
            val reloadedBase64 = TacticForgeCareerStorage(context).loadCareer()
            assertTrue("A new storage instance must read the UTF-16LE payload.", !reloadedBase64.isNullOrEmpty())
            val reloadedBytes = Base64.decode(reloadedBase64, Base64.NO_WRAP)
            assertEquals("The native payload must contain complete UTF-16 code units.", 0, reloadedBytes.size % 2)
            assertEquals(payload, buildString {{
                for (index in reloadedBytes.indices step 2) {{
                    val code = (reloadedBytes[index].toInt() and 0xff) or
                        ((reloadedBytes[index + 1].toInt() and 0xff) shl 8)
                    append(code.toChar())
                }}
            }})
            val clearThroughWebView = evaluateOrNull(instrumentation, webView,
                "(function(){{var cleared=TFNativeStorage.clearCareer();var remaining=TFNativeStorage.loadCareer();return cleared===true && remaining==null ? 1 : 0;}})()",
                15)
            assertEquals("The production JavascriptInterface must clear and verify the native career.",
                "1", clearThroughWebView)
            assertTrue("A new storage instance must observe that the career file was deleted.",
                TacticForgeCareerStorage(context).loadCareer().isNullOrEmpty())
            assertTrue("Test cleanup could not clear the app-private save.", TacticForgeCareerStorage(context).clearCareer())
        }} finally {{
            instrumentation.runOnMainSync {{ activity.finish() }}
            SystemClock.sleep(500)
        }}
    }}

    @Test
    fun productionMainActivitySavesCareer() {{
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        assertTrue("Could not clear previous test career.", TacticForgeCareerStorage(context).clearCareer())

        val (activity, webView) = launchAndFindWebView(instrumentation, context)
        val readyDeadline = System.currentTimeMillis() + 180000
        var ready = false
        var lastReadyProbe = "not-started"
        while (System.currentTimeMillis() < readyDeadline && !ready) {{
            val probe = evaluateOrNull(instrumentation, webView,
                "(function(){{var g=window.TFGame;return document.readyState!=='loading' && window.TFGameReady===true && window.TFCareerInitialRenderReady===true && g && g.state && typeof g.selfTest==='function' && typeof g.save==='function' && g.getWorld && g.getWorld().clubs.length>0 && window.TFSettingsReady===true && document.getElementById('tf-settings-save-career') && document.getElementById('tf-settings-feedback') ? 1 : 0;}})()",
                8)
            lastReadyProbe = probe ?: "__JS_CALLBACK_TIMEOUT__"
            ready = probe == "1"
            if (!ready) SystemClock.sleep(500)
        }}
        val readinessDiagnostics = evaluateOrNull(instrumentation, webView,
            "(function(){{var g=window.TFGame;var d={{}};d.readyState=document.readyState;d.url=String(location.href);d.game=typeof g;d.gameReady=window.TFGameReady===true;d.settingsReady=window.TFSettingsReady===true;d.saveButton=!!document.getElementById('tf-settings-save-career');d.feedback=!!document.getElementById('tf-settings-feedback');d.startup=window.TFStartupDiagnostics||null;d.startupError=window.TFStartupError||'';d.initialRenderReady=window.TFCareerInitialRenderReady===true;d.restoreStage=window.TFCareerRestoreStage||'';d.restoreError=window.TFCareerRestoreError||'';d.players=g&&g.state&&g.state.players?g.state.players.length:0;d.clubs=g&&g.getWorld&&g.getWorld().clubs?g.getWorld().clubs.length:0;return JSON.stringify(d);}})()",
            10) ?: "WebView did not return startup diagnostics within 10 seconds."
        assertTrue(
            "The production game engine and Settings UI did not become ready within 180 seconds. " +
                "Last readiness probe: " + lastReadyProbe + "; diagnostics: " + readinessDiagnostics,
            ready
        )

        val worldSelfTest = evaluate(instrumentation, webView,
            "(function(){{var g=window.TFGame;if(!g||typeof g.selfTest!=='function')return 0;window.__tfCareerSelfTest=g.selfTest();return window.__tfCareerSelfTest&&window.__tfCareerSelfTest.ok===true?1:0;}})()")
        val worldSelfTestErrors = evaluate(instrumentation, webView,
            "(function(){{var t=window.__tfCareerSelfTest||{{}};return JSON.stringify(t.errors||[]);}})()")
        assertEquals("The production career world failed integrity checks: " + worldSelfTestErrors, "1", worldSelfTest)

        val saved = evaluate(instrumentation, webView,
            "(function(){{var g=window.TFGame;var clubs=g.getWorld().clubs;var id=g.state.managedClubId||clubs[0].id;g.state.managedClubId=id;g.state.date='2026-08-22';g.state.cash=123456789;var players=g.state.players;if(!Array.isArray(players)||players.length<500)return 0;g.state.persistenceProbePlayerCount=players.length;g.state.persistenceProbePlayerId=String(players[0].id);g.state.persistenceProbeManagedClubId=id;players[0].condition=41;var button=document.getElementById('tf-settings-save-career');if(!button)return 0;button.click();var feedback=document.getElementById('tf-settings-feedback');var message=feedback?String(feedback.textContent||''):'';var packed=window.TFNativeStorage&&window.TFNativeStorage.loadCareer?window.TFNativeStorage.loadCareer():null;return message.indexOf('Карьера сохранена')>=0&&typeof packed==='string'&&packed.length>0?1:0;}})()")
        assertEquals("The production Settings button did not persist the career.", "1", saved)

        instrumentation.runOnMainSync {{ activity.finish() }}
        SystemClock.sleep(500)
    }}

    @Test
    fun productionMainActivityRestoresCareerAfterColdStart() {{
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        val directSaveBase64 = TacticForgeCareerStorage(context).loadCareer()
        assertTrue("The app-private AtomicFile is empty after the full process stop.", !directSaveBase64.isNullOrEmpty())
        val directSaveBytes = Base64.decode(directSaveBase64!!, Base64.NO_WRAP)
        assertEquals("The stored UTF-16LE payload must contain complete code units.", 0, directSaveBytes.size % 2)
        val directPacked = buildString {{
            for (index in directSaveBytes.indices step 2) {{
                val code = (directSaveBytes[index].toInt() and 0xff) or
                    ((directSaveBytes[index + 1].toInt() and 0xff) shl 8)
                append(code.toChar())
            }}
        }}
        assertTrue("The persisted career does not have the compressed save header.", directPacked.startsWith("TFCAREER-LZ1:"))

        val (activity, webView) = launchAndFindWebView(instrumentation, context)

        // The Activity exposes its WebView before the first asset page has necessarily
        // finished navigating. Wait for the production document before sending JS probes.
        val pageReadyDeadline = SystemClock.elapsedRealtime() + 90000
        var pageUrl = ""
        var pageProgress = -1
        var webViewAttached = false
        while (SystemClock.elapsedRealtime() < pageReadyDeadline) {{
            instrumentation.runOnMainSync {{
                pageUrl = webView.url ?: ""
                pageProgress = webView.progress
                webViewAttached = webView.isAttachedToWindow
            }}
            if (pageUrl.startsWith("file:///android_asset/") && webViewAttached) break
            SystemClock.sleep(250)
        }}
        assertTrue(
            "The cold-start WebView did not attach its initial asset page before career restoration. " +
                "URL: " + pageUrl + "; progress: " + pageProgress +
                "; attached: " + webViewAttached,
            pageUrl.startsWith("file:///android_asset/") && webViewAttached
        )

        // Do not block on a synchronous 30-second JS call while the game is still
        // bootstrapping. Use the same bounded readiness probe as the successful save test.
        val startupDeadline = SystemClock.elapsedRealtime() + 180000
        var gameReady = false
        var lastStartupProbe = "not-started"
        while (SystemClock.elapsedRealtime() < startupDeadline && !gameReady) {{
            val probe = evaluateOrNull(instrumentation, webView,
                "(function(){{var g=window.TFGame;return document.readyState!=='loading' && window.TFGameReady===true && window.TFCareerInitialRenderReady===true && g && g.state && typeof g.selfTest==='function' && typeof g.save==='function' && g.getWorld && g.getWorld().clubs.length>0 && window.TFSettingsReady===true && document.getElementById('tf-settings-save-career') && document.getElementById('tf-settings-feedback') ? 1 : 0;}})()",
                8)
            lastStartupProbe = probe ?: "__JS_CALLBACK_TIMEOUT__"
            gameReady = probe == "1"
            if (!gameReady) SystemClock.sleep(500)
        }}
        val startupDiagnostics = evaluateOrNull(instrumentation, webView,
            "(function(){{var g=window.TFGame;var d={{}};d.readyState=document.readyState;d.url=String(location.href);d.game=typeof g;d.gameReady=window.TFGameReady===true;d.settingsReady=window.TFSettingsReady===true;d.initialRenderReady=window.TFCareerInitialRenderReady===true;d.restoreStage=window.TFCareerRestoreStage||'';d.restoreError=window.TFCareerRestoreError||'';d.players=g&&g.state&&g.state.players?g.state.players.length:0;d.clubs=g&&g.getWorld&&g.getWorld().clubs?g.getWorld().clubs.length:0;return JSON.stringify(d);}})()",
            10) ?: "WebView did not return startup diagnostics within 10 seconds."
        assertTrue(
            "The production game did not become ready after the cold launch within 180 seconds. " +
                "Last startup probe: " + lastStartupProbe + "; diagnostics: " + startupDiagnostics,
            gameReady
        )

        val restoreDeadline = SystemClock.elapsedRealtime() + 90000
        var restored = "0"
        var lastRestoreProbe = "not-started"
        while (SystemClock.elapsedRealtime() < restoreDeadline && restored == "0") {{
            val restoreProbe = evaluateOrNull(instrumentation, webView,
                "(function(){{var g=window.TFGame;if(!g||!g.state)return 0;var p=g.state.players||[];return g.state.date==='2026-08-22' && g.state.managedClubId && Number(g.state.cash)===123456789 && p.length===Number(g.state.persistenceProbePlayerCount) && p[0] && String(p[0].id)===String(g.state.persistenceProbePlayerId) && String(g.state.managedClubId)===String(g.state.persistenceProbeManagedClubId) && Number(p[0].condition)===41 && window.TFCareerLoadedFromNative===true && window.TFCareerStorageSource==='native' ? 1 : 0;}})()",
                8)
            lastRestoreProbe = restoreProbe ?: "__JS_CALLBACK_TIMEOUT__"
            restored = restoreProbe ?: "0"
            if (restored == "0") SystemClock.sleep(500)
        }}
        val diagnostics = evaluateOrNull(instrumentation, webView,
            "(function(){{var d={{}};var g=window.TFGame;d.source=window.TFCareerStorageSource||'';d.loaded=window.TFCareerLoadedFromNative===true;d.loadError=window.TFCareerLoadError||'';d.restoreFailed=window.TFCareerRestoreFailed===true;d.restoreHadPayload=window.TFCareerRestoreHadPayload===true;d.restoreStage=window.TFCareerRestoreStage||'';d.restoreError=window.TFCareerRestoreError||'';d.actualDate=g&&g.state?g.state.date:null;d.actualCash=g&&g.state?g.state.cash:null;d.actualPlayers=g&&g.state&&g.state.players?g.state.players.length:0;d.actualClub=g&&g.state?g.state.managedClubId:null;try{{var encoded=window.TFNativeStorage&&window.TFNativeStorage.loadCareer?window.TFNativeStorage.loadCareer():null;d.encodedLength=encoded?encoded.length:0;if(encoded&&typeof tfCareerNativeDecode==='function'){{var packed=tfCareerNativeDecode(encoded);d.packedPrefix=packed.slice(0,14);if(typeof tfCareerUnpackSave==='function'){{var saved=JSON.parse(tfCareerUnpackSave(packed));d.savedDate=saved.date;d.savedCash=saved.cash;d.savedPlayers=saved.players?saved.players.length:0;d.savedClub=saved.managedClubId;d.scoutingVersion=saved.scoutingVersion||0;}}}}}}catch(error){{d.readError=String(error&&error.message||error);}}return JSON.stringify(d);}})()",
            10) ?: "WebView did not return career restore diagnostics within 10 seconds."
        assertEquals(
            "Career did not survive a full Android process stop and cold relaunch. Last restore probe: " +
                lastRestoreProbe + "; diagnostics: " + diagnostics,
            "1",
            restored
        )

        val worldSelfTest = evaluate(instrumentation, webView,
            "(function(){{var g=window.TFGame;if(!g||typeof g.selfTest!=='function')return 0;var r=g.selfTest();return r&&r.ok===true?1:0;}})()")
        assertEquals("The restored career failed the game-world integrity check.", "1", worldSelfTest)

        instrumentation.runOnMainSync {{ activity.finish() }}
        SystemClock.sleep(500)
        assertTrue("Production career cleanup failed.", TacticForgeCareerStorage(context).clearCareer())
    }}

    private fun findWebView(view: View): WebView? {{
        if (view is WebView) return view
        if (view is ViewGroup) {{
            for (index in 0 until view.childCount) {{
                val found = findWebView(view.getChildAt(index))
                if (found != null) return found
            }}
        }}
        return null
    }}

    private fun launchAndFindWebView(instrumentation: android.app.Instrumentation, context: android.content.Context): Pair<MainActivity, WebView> {{
        // Launch through Android's system Activity Manager. A background Context can create
        // MainActivity while its task stays behind the launcher; then WebView progress reaches
        // 100 even though its view never attaches to a foreground window.
        val component = "${{context.packageName}}/${{MainActivity::class.java.name}}"
        // Do not request synchronous wait-for-drawn: its timeout is ~10s on API 35,
        // shorter than this WebView app's first cold start on a loaded emulator.
        // Fire the launch request and let the strict RESUMED+attached checks below
        // decide whether the production Activity actually reached the foreground.
        val startOutput = ParcelFileDescriptor.AutoCloseInputStream(
            instrumentation.uiAutomation.executeShellCommand(
                "am start -n " + component + " -f 0x10008000"
            )
        ).bufferedReader().use {{ it.readText() }}
        val deadline = SystemClock.elapsedRealtime() + 120000
        var activity: MainActivity? = null
        var webView: WebView? = null
        var attachmentDiagnostics = "not-checked"
        while (SystemClock.elapsedRealtime() < deadline && webView == null) {{
            instrumentation.runOnMainSync {{
                // Shell-launched Activities bypass Instrumentation.ActivityMonitor. Query the
                // AndroidX lifecycle registry instead, so we only accept the actual RESUMED
                // production Activity currently visible to the emulator.
                val resumedActivity = ActivityLifecycleMonitorRegistry.getInstance()
                    .getActivitiesInStage(Stage.RESUMED)
                    .filterIsInstance<MainActivity>()
                    .firstOrNull()
                val decor = resumedActivity?.window?.decorView
                val candidate = decor?.let {{ findWebView(it) }}
                attachmentDiagnostics =
                    "activityFound=${{resumedActivity != null}}" +
                    ";activityFinishing=${{resumedActivity?.isFinishing}}" +
                    ";activityDestroyed=${{resumedActivity?.isDestroyed}}" +
                    ";decorAttached=${{decor?.isAttachedToWindow}}" +
                    ";webViewFound=${{candidate != null}}" +
                    ";webViewAttached=${{candidate?.isAttachedToWindow}}" +
                    ";url=${{candidate?.url ?: ""}};progress=${{candidate?.progress ?: -1}}"
                if (resumedActivity != null && !resumedActivity.isFinishing &&
                    !resumedActivity.isDestroyed && decor?.isAttachedToWindow == true &&
                    candidate?.isAttachedToWindow == true) {{
                    activity = resumedActivity
                    webView = candidate
                }}
            }}
            if (webView == null) SystemClock.sleep(250)
        }}
        assertTrue(
            "Production MainActivity's WebView did not attach to the foreground window within 120 seconds. " +
                "Last state: " + attachmentDiagnostics + "; am start output: " + startOutput,
            activity != null && webView != null
        )
        return Pair(activity!!, webView!!)
    }}

    private fun evaluateOrNull(
        instrumentation: android.app.Instrumentation,
        webView: WebView,
        javascript: String,
        timeoutSeconds: Long
    ): String? {{
        val result = AtomicReference<String?>()
        val latch = CountDownLatch(1)
        instrumentation.runOnMainSync {{
            webView.evaluateJavascript(javascript) {{ value ->
                result.set(value)
                latch.countDown()
            }}
        }}
        return if (latch.await(timeoutSeconds, TimeUnit.SECONDS)) result.get() else null
    }}

    private fun evaluate(instrumentation: android.app.Instrumentation, webView: WebView, javascript: String): String {{
        val result = evaluateOrNull(instrumentation, webView, javascript, 30)
        assertTrue("Production WebView JavaScript evaluation timed out after 30 seconds.", result != null)
        return result ?: "null"
    }}
}}
'''
if not test_path.is_file() or test_path.read_text(encoding="utf-8") != test_source:
    test_path.write_text(test_source, encoding="utf-8")
print("Installed Android WebView career-storage instrumentation test:", test_path)
PY

if [ -f "$ROOT_DIR/gradlew" ] || [ -f "$ROOT_DIR/settings.gradle" ] || [ -f "$ROOT_DIR/settings.gradle.kts" ]; then
  GRADLE_DIR="$ROOT_DIR"
else
  GRADLE_DIR="$APP_DIR"
fi

ASSETS_DIR="$MAIN_DIR/assets"
ASSETS_JS="$ASSETS_DIR/js"
BRANDING_DIR="$ASSETS_DIR/branding"
mkdir -p "$ASSETS_JS" "$BRANDING_DIR" "$MAIN_DIR/res/drawable-nodpi"
cp tfandroid/app/src/main/assets/js/tacticforge_match_engine.js "$ASSETS_JS/"
cp tfandroid/app/src/main/assets/js/tacticforge_match_fx.js "$ASSETS_JS/"
test -s branding/tf-launcher.webp
test -s branding/tf-splash.webp
cp branding/tf-launcher.webp "$BRANDING_DIR/"
cp branding/tf-splash.webp "$BRANDING_DIR/"
printf '%s  %s\n' '54b77620ca0024b05dad2a746534d88b29579319429b94cb09a9c6cd2577fa5d' "$BRANDING_DIR/tf-splash.webp" | shasum -a 256 -c -
test "$(wc -c < "$BRANDING_DIR/tf-splash.webp")" -eq 8770
cp branding/tf-launcher.webp "$MAIN_DIR/res/drawable-nodpi/tf_launcher.webp"
python3 - "$MANIFEST" <<'PY_MANIFEST'
import sys
from pathlib import Path
p=Path(sys.argv[1])
s=p.read_text(encoding="utf-8")
app="<application"
if s.count(app)!=1:
    raise SystemExit("Expected exactly one Android application element.")
if 'android:icon="@drawable/tf_launcher"' not in s:
    s=s.replace(app, app+' android:icon="@drawable/tf_launcher" android:roundIcon="@drawable/tf_launcher"',1)
p.write_text(s,encoding="utf-8")
if 'android:icon="@drawable/tf_launcher"' not in s:
    raise SystemExit("TacticForge launcher icon was not connected to the Android manifest.")
PY_MANIFEST

echo "GRADLE_DIR=$GRADLE_DIR" >> "$GITHUB_ENV"
echo "APP_DIR=$APP_DIR" >> "$GITHUB_ENV"
echo "MAIN_DIR=$MAIN_DIR" >> "$GITHUB_ENV"
echo "ASSETS_DIR=$ASSETS_DIR" >> "$GITHUB_ENV"

cat <<'EOF' > /tmp/tf_career_match_block.html
<style id="tf-career-match-style">
  #tf-fm-rail {
    position: fixed;
    left: 0;
    top: 0;
    bottom: 0;
    width: 72px;
    z-index: 99996;
    background: #09101d;
    border-right: 1px solid #1e293b;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 6px 2px;
    gap: 3px;
    overflow-y: auto;
    scrollbar-width: none;
    font-family: Arial, sans-serif;
  }
  #tf-fm-rail::-webkit-scrollbar {
    display: none;
  }
  .tf-fm-rail-btn {
    position: relative;
    width: 66px;
    min-height: 38px;
    flex-shrink: 0;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: #94a3b8;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    cursor: pointer;
    font-size: 8.5px;
    font-weight: 600;
    line-height: 1.1;
    letter-spacing: 0.1px;
    padding: 3px 2px;
    text-align: center;
  }
  .tf-fm-rail-btn .ico {
    font-size: 13px;
    line-height: 1;
  }
  .tf-fm-rail-btn:hover,
  .tf-fm-rail-btn.active {
    background: rgba(56, 189, 248, 0.14);
    color: #f8fafc;
  }
  .tf-fm-rail-btn.active::before {
    content: "";
    position: absolute;
    left: 0;
    top: 6px;
    bottom: 6px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: #38bdf8;
  }
  .tf-fm-rail-sep {
    width: 40px;
    height: 1px;
    flex-shrink: 0;
    background: #1e293b;
    margin: 3px 0;
  }
  .tf-fm-hidden-item {
    display: none !important;
  }
  body.tf-fm-has-rail {
    padding-left: 0 !important;
    overflow-x: hidden !important;
  }
  /* Keep the application content clear of the fixed 72px navigation rail. */
  body.tf-fm-has-rail > .app {
    box-sizing: border-box !important;
    width: calc(100% - 72px) !important;
    max-width: none !important;
    margin: 0 0 0 72px !important;
    padding-left: 12px !important;
  }
  /* Keep the original application navigation alive; only its visual rail is replaced. */
  body.tf-fm-has-rail .layout {
    grid-template-columns: minmax(0, 1fr) !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav {
    display: flex !important;
    position: static !important;
    flex: 0 0 auto !important;
    box-sizing: border-box !important;
    flex-direction: column !important;
    align-items: stretch !important;
    justify-content: flex-start !important;
    gap: 3px !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    border: 0 !important;
    background: transparent !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn {
    width: 66px !important;
    min-height: 38px !important;
    flex: 0 0 auto !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 2px !important;
    margin: 0 !important;
    padding: 3px 2px !important;
    border: 0 !important;
    border-radius: 6px !important;
    background: transparent !important;
    color: #94a3b8 !important;
    font-size: 8.5px !important;
    font-weight: 700 !important;
    line-height: 1.1 !important;
    text-align: center !important;
    white-space: normal !important;
    cursor: pointer !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn.active {
    background: rgba(56, 189, 248, .14) !important;
    color: #f8fafc !important;
    box-shadow: inset 3px 0 #38bdf8 !important;
  }
  /* Real fixed left navigation: hide the old in-page menu and show dedicated rail buttons. */
  #tfCareerNavGroup {
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    justify-content: flex-start !important;
    gap: 7px !important;
    width: 100% !important;
  }

  /* Club selection is hidden during an existing career and shown only in new-career setup. */
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn.tf-fm-new-career-hidden {
    display: none !important;
  }
  /* Icon-only side rail: original navigation buttons stay in place. */
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn {
    width: 52px !important;
    min-width: 52px !important;
    height: 52px !important;
    min-height: 52px !important;
    margin: 2px auto !important;
    padding: 0 !important;
    overflow: hidden !important;
    display: flex !important;
    align-items: center !important;
    justify-content: center !important;
    font-size: 0 !important;
    line-height: 0 !important;
    border-radius: 12px !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn::before {
    font-size: 23px !important;
    line-height: 1 !important;
  }
  #tfCareerNavGroup button[data-page="home"]::before { content: "⌂"; }
  #tfCareerNavGroup button[data-page="clubs"]::before { content: "🏟"; }
  #tfCareerNavGroup button[data-page="squad"]::before { content: "👥"; }
  #tfCareerNavGroup button[data-page="inbox"]::before { content: "✉"; }
  #tfCareerNavGroup button[data-page="manager"]::before { content: "👤"; }
  body.tf-manager-setup #tfCareerNavGroup button[data-page]:not([data-page="manager"]),
  body.tf-manager-setup #tfNavHub,
  body.tf-manager-setup #tfNavTactics,
  body.tf-manager-setup #tfNavMatch {
    display: none !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button[data-page="squad"] {
    width: 60px !important;
    min-width: 60px !important;
    height: 58px !important;
    min-height: 58px !important;
    flex-direction: column !important;
    gap: 4px !important;
    font-size: 9px !important;
    line-height: 1 !important;
    white-space: nowrap !important;
  }
  /* The squad is a named primary destination; other rail entries remain icon-only. */
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button[data-page="squad"] {
    width: 60px !important;
    min-width: 60px !important;
    height: 60px !important;
    min-height: 60px !important;
    flex-direction: column !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 4px !important;
    padding: 5px 2px !important;
    font-size: 9px !important;
    line-height: 1 !important;
    font-weight: 850 !important;
    letter-spacing: 0 !important;
    white-space: nowrap !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button[data-page="squad"]::before {
    display: block !important;
    font-size: 22px !important;
    line-height: 1 !important;
  }
  #tfCareerNavGroup button[data-page="calendar"]::before { content: "📋"; }
  #tfCareerNavGroup button[data-page="table"]::before { content: "📊"; }
  #tfCareerNavGroup button[data-page="transfers"]::before { content: "⇄"; }
  #tfCareerNavGroup button[data-page="save"]::before { content: "💾"; }

  #tf-career-match-modal {
    display: none;
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    left: 72px;
    z-index: 99995;
    background: #0b1220;
    padding: 10px;
    box-sizing: border-box;
    overflow: hidden;
    font-family: Arial, sans-serif;
    color: #f1f5f9;
  }
  #tf-career-match-modal.open {
    display: flex;
    align-items: stretch;
    justify-content: center;
  }
  .tf-cm-box {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    max-width: 1120px;
    max-height: 100%;
    min-height: 0;
    margin: 0 auto;
    overflow: hidden;
    background: #111a2e;
    border: 1px solid #1e293b;
    border-radius: 10px;
    padding: 10px;
    box-sizing: border-box;
  }
  #tf-prematch-stage,
  #tf-live-stage {
    min-height: 0;
    flex: 1 1 auto;
    overscroll-behavior: contain;
  }
  #tf-prematch-stage:not(.hidden) {
    display: block;
    overflow-y: auto;
  }
  #tf-live-stage:not(.hidden) {
    display: flex;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
  }
  .tf-cm-topbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    justify-content: space-between;
    background: #0d1526;
    border: 1px solid #1e293b;
    border-radius: 8px;
    padding: 8px 12px;
    margin-bottom: 10px;
  }
  .tf-cm-title-wrap {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .tf-cm-title {
    font-size: 14px;
    font-weight: 700;
    color: #f8fafc;
  }
  .tf-cm-sub {
    font-size: 11px;
    color: #94a3b8;
  }
  .tf-cm-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
  }
  .tf-cm-actions #tfPostMatchContinue {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 112px;
    min-height: 38px;
    padding: 8px 14px;
    border: 1px solid #278e7a;
    border-radius: 7px;
    background: linear-gradient(135deg,#16705f,#115245);
    color: #ecfff9;
    font-size: 12px;
    font-weight: 900;
    white-space: nowrap;
  }
  .tf-cm-actions #tfPostMatchContinue[hidden] {
    display: none !important;
  }
  .tf-cm-bar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    margin-bottom: 8px;
  }
  .tf-cm-box button, .tf-cm-box select {
    padding: 6px 10px;
    border-radius: 6px;
    border: 1px solid #334155;
    background: #1e293b;
    color: #f1f5f9;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }
  .tf-cm-box button.tf-go-btn {
    background: #0284c7;
    border-color: #38bdf8;
    color: #ffffff;
  }
  .tf-hub-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
  @media (max-width: 780px) {
    .tf-hub-grid {
      grid-template-columns: 1fr;
    }
  }
  .tf-hub-col {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .tf-hub-card {
    background: #0d1526;
    border: 1px solid #1e293b;
    border-radius: 8px;
    padding: 10px;
  }
  .tf-hub-comp {
    text-align: center;
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.7px;
    color: #38bdf8;
    margin-bottom: 8px;
  }
  .tf-vs-row {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    gap: 8px;
    align-items: center;
    text-align: center;
  }
  .tf-team-name {
    font-size: 14px;
    font-weight: 700;
    color: #f8fafc;
    margin-bottom: 3px;
  }
  .tf-stars {
    color: #eab308;
    font-size: 11px;
    letter-spacing: 1px;
    margin-bottom: 5px;
  }
  .tf-form-row {
    display: inline-flex;
    gap: 3px;
    justify-content: center;
  }
  .tf-fbadge {
    display: inline-block;
    width: 17px;
    height: 17px;
    line-height: 17px;
    border-radius: 3px;
    font-size: 10px;
    font-weight: 700;
    color: #ffffff;
    background: #475569;
  }
  .tf-fbadge.w { background: #15803d; }
  .tf-fbadge.d { background: #a16207; }
  .tf-fbadge.l { background: #b91c1c; }
  .tf-vs-text {
    font-size: 12px;
    font-weight: 700;
    color: #64748b;
  }
  .tf-venue-bar {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid #1e293b;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 11px;
    color: #94a3b8;
  }
  .tf-mini-pitch {
    background: #14532d;
    border: 1px solid #1e293b;
    border-radius: 6px;
    padding: 8px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    min-height: 132px;
  }
  .tf-pitch-line {
    display: flex;
    justify-content: space-around;
    align-items: center;
    gap: 4px;
  }
  .tf-pos-pill {
    background: #dc2626;
    color: #ffffff;
    font-size: 9px;
    font-weight: 700;
    padding: 2px 5px;
    border-radius: 3px;
  }
  .tf-pos-pill.home {
    background: #0284c7;
  }
  .tf-meta-list {
    font-size: 12px;
    line-height: 1.45;
    color: #e2e8f0;
  }
  .tf-meta-lbl {
    font-size: 10px;
    text-transform: uppercase;
    color: #64748b;
    letter-spacing: 0.5px;
  }
  .tf-scout-split {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 8px;
    font-size: 12px;
  }
  .tf-pundit {
    margin-top: 8px;
    padding: 8px 10px;
    background: #111a2e;
    border-left: 2px solid #38bdf8;
    border-radius: 4px;
    font-size: 12px;
    color: #cbd5e1;
  }
  /* Club overview: style the actual #page-home structure, never relocate live controls */
  #page-home.tf-overview-page {
    width: 100%;
  }
  /* Regression fix: the overview must never remain visible over another page. */
  #page-home.tf-overview-page:not(.active) {
    display: none !important;
  }
  #page-home.tf-overview-page.active {
    display: block !important;
  }
  #page-home .tf-overview-dashboard {
    display: grid !important;
    grid-template-columns: minmax(0,1.22fr) minmax(280px,.78fr) !important;
    gap: 14px !important;
    align-items: stretch !important;
    padding: 18px !important;
    border: 1px solid #34536f !important;
    border-radius: 18px !important;
    background:
      radial-gradient(ellipse at 82% 0%,rgba(55,137,183,.2),transparent 35%),
      linear-gradient(140deg,#102b43 0%,#142c45 55%,#0b1c2f 100%) !important;
    box-shadow: 0 14px 34px rgba(0,0,0,.24),inset 0 1px 0 rgba(206,232,255,.05) !important;
  }
  #page-home .tf-overview-copy {
    display: flex !important;
    flex-direction: column !important;
    justify-content: center !important;
    align-items: flex-start !important;
    min-width: 0 !important;
    min-height: 220px !important;
    padding: 22px 24px !important;
    border: 1px solid #3a5d79 !important;
    border-radius: 15px !important;
    background:
      radial-gradient(circle at 90% 8%,rgba(70,167,197,.18),transparent 32%),
      linear-gradient(125deg,#0b2034,#173750 70%,#10273e) !important;
    position: relative !important;
    overflow: hidden !important;
  }
  #page-home .tf-overview-copy:after {
    content: "CLUB MANAGEMENT";
    position: absolute;
    right: 15px;
    top: 13px;
    color: rgba(179,213,235,.24);
    font-size: 9px;
    font-weight: 900;
    letter-spacing: .18em;
    pointer-events: none;
  }
  #page-home #welcome {
    margin: 8px 0 10px !important;
    color: #f2f8ff !important;
    font-size: clamp(25px,2.4vw,36px) !important;
    line-height: 1.12 !important;
    font-weight: 850 !important;
    letter-spacing: -.03em !important;
  }
  #page-home #clubSummary {
    max-width: 650px !important;
    margin: 0 0 18px !important;
    color: #a9bfd2 !important;
    font-size: 14px !important;
    line-height: 1.5 !important;
  }
  #page-home .tf-overview-actions {
    display: flex !important;
    width: 100% !important;
    gap: 9px !important;
    flex-wrap: nowrap !important;
    margin-top: auto !important;
  }
  #page-home .tf-overview-actions button {
    flex: 1 1 0 !important;
    min-width: 0 !important;
    min-height: 48px !important;
    padding: 9px 12px !important;
    border-radius: 10px !important;
    font-size: 13px !important;
    font-weight: 850 !important;
    white-space: normal !important;
    box-shadow: 0 5px 13px rgba(0,0,0,.17);
  }
  #page-home #nextDay {
    background: linear-gradient(100deg,#35d69a,#58e4ae) !important;
    color: #062b24 !important;
    border: 1px solid #65e9b5 !important;
  }
  #page-home #nextEvent {
    background: #294966 !important;
    color: #f2f8ff !important;
    border: 1px solid #456987 !important;
  }
  .top .topmeta .tf-top-actions {
    display: flex !important;
    align-items: center !important;
    justify-content: flex-end !important;
    gap: 7px !important;
    flex: 0 0 auto !important;
    margin-left: 9px !important;
  }
  .top .topmeta .tf-top-actions button {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    min-height: 34px !important;
    padding: 7px 11px !important;
    border-radius: 9px !important;
    font-size: 10px !important;
    font-weight: 900 !important;
    line-height: 1.15 !important;
    white-space: nowrap !important;
    box-shadow: 0 4px 12px rgba(0,0,0,.18);
  }
  .top .topmeta .tf-top-actions #nextDay {
    background: linear-gradient(100deg,#35d69a,#58e4ae) !important;
    color: #062b24 !important;
    border: 1px solid #65e9b5 !important;
  }
  /* The next-match action belongs to the top-right of the match panel. */
  #page-home .tf-match-next-button { display: inline-flex !important; }
  #page-home .tf-match-next-button[hidden] { display: none !important; }
  .top .topmeta .tf-top-actions button[hidden] {
    display: none !important;
  }
  .top .topmeta #tfTopNextDay {
    display:inline-flex !important;
    flex:0 0 auto !important;
    align-items:center !important;
    justify-content:center !important;
    min-height:34px !important;
    margin-left:8px !important;
    padding:7px 11px !important;
    border:1px solid #65e9b5 !important;
    border-radius:9px !important;
    background:linear-gradient(100deg,#35d69a,#58e4ae) !important;
    color:#062b24 !important;
    font-size:10px !important;
    font-weight:900 !important;
    line-height:1.15 !important;
    white-space:nowrap !important;
    pointer-events:auto !important;
    cursor:pointer !important;
    z-index:20 !important;
    position:absolute !important;
    top:50% !important;
    left:auto !important;
    right:14px !important;
    margin:0 !important;
    transform:translateY(-50%) !important;
  }
  .top .topmeta #tfTopNextDay:active { transform:translateY(calc(-50% + 1px)) !important; }
  @media (max-width:860px) {
    .top .topmeta #tfTopNextDay {
      flex:0 0 auto !important;
      min-height:29px !important;
      margin-left:3px !important;
      padding:4px 8px !important;
      font-size:8px !important;
    }
  }
              /* Clean top header: hide the game wordmark and world-database badge only. */
  .top > .brand,
  .top .topmeta > .badge {
    display: none !important;
  }
  .top {
    justify-content: flex-end !important;
  }
  .top .topmeta {
    margin-left: auto !important;
  }
  @media (max-width: 860px) {
    /* In landscape phone width, put actions on a separate row below the date. */
    .top .topmeta {
      display: flex !important;
      flex-wrap: wrap !important;
      align-items: center !important;
      row-gap: 6px !important;
    }
    .top .topmeta #topDate {
      flex: 0 0 auto !important;
      white-space: nowrap !important;
    }
    .top .topmeta .tf-top-actions {
      flex: 0 0 100% !important;
      width: 100% !important;
      display: flex !important;
      justify-content: flex-end !important;
      gap: 5px !important;
      margin-left: 0 !important;
    }
    .top .topmeta .tf-top-actions button {
      flex: 0 0 auto !important;
      min-height: 31px !important;
      padding: 6px 8px !important;
      font-size: 9px !important;
    }
    .top .topmeta .tf-top-actions #nextEvent {
      margin-left: auto !important;
    }
  }
  @media (max-width: 620px) {
    .top { flex-wrap: wrap !important; }
    .top .topmeta {
      width: 100% !important;
      display: flex !important;
      flex-wrap: wrap !important;
      justify-content: flex-end !important;
      gap: 6px !important;
    }
    .top .topmeta #topDate {
      flex: 0 0 auto !important;
      white-space: nowrap !important;
    }
    /* Keep both controls on their own row; the match button stays at the far right. */
    .top .topmeta .tf-top-actions {
      flex: 0 0 100% !important;
      width: 100% !important;
      justify-content: flex-end !important;
      margin-left: 0 !important;
    }
  }
  /* Compact left-aligned topbar: reuse the former wordmark area for date, season and Next Day. */
  .top {
    justify-content: flex-start !important;
    align-items: center !important;
    min-height: 46px !important;
    padding: 5px 8px !important;
    gap: 0 !important;
  }
  .top .topmeta {
    display: flex !important;
    flex: 1 1 auto !important;
    align-items: center !important;
    justify-content: flex-start !important;
    flex-wrap: nowrap !important;
    gap: 6px !important;
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    font-size: 10px !important;
  }
  .top .topmeta #topDate,
  .top .topmeta #topSeason {
    display: inline-flex !important;
    flex: 0 0 auto !important;
    align-items: center !important;
    justify-content: center !important;
    min-height: 29px !important;
    padding: 4px 9px !important;
    border: 1px solid #2d506b !important;
    border-radius: 7px !important;
    background: linear-gradient(145deg,#142d45,#102338) !important;
    color: #e7f2ff !important;
    font-size: 9px !important;
    font-weight: 850 !important;
    line-height: 1 !important;
    white-space: nowrap !important;
  }
  .top .topmeta #topSeason {
    background: #10273a !important;
    color: #a9c4da !important;
    font-weight: 750 !important;
  }
  .top .topmeta .tf-top-actions {
    display: flex !important;
    flex: 0 0 auto !important;
    align-items: center !important;
    justify-content: flex-start !important;
    gap: 5px !important;
    margin: 0 0 0 2px !important;
    padding: 0 !important;
  }
  .top .topmeta .tf-top-actions #nextDay {
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    min-width: 0 !important;
    min-height: 31px !important;
    padding: 5px 10px !important;
    border-radius: 7px !important;
    font-size: 9px !important;
    font-weight: 900 !important;
    line-height: 1 !important;
    white-space: nowrap !important;
    box-shadow: 0 2px 7px rgba(0,0,0,.16) !important;
  }
  @media (orientation: landscape) and (max-width: 860px) {
    .top {
      min-height: 42px !important;
      padding: 4px 7px !important;
      flex-wrap: nowrap !important;
    }
    .top .topmeta {
      flex-wrap: nowrap !important;
      justify-content: flex-start !important;
      gap: 5px !important;
      width: auto !important;
      min-width: 0 !important;
      margin: 0 !important;
    }
    .top .topmeta #topDate,
    .top .topmeta #topSeason {
      min-height: 27px !important;
      padding: 3px 7px !important;
      font-size: 8px !important;
    }
    .top .topmeta .tf-top-actions {
      flex: 0 0 auto !important;
      width: auto !important;
      justify-content: flex-start !important;
      margin: 0 0 0 1px !important;
    }
    .top .topmeta .tf-top-actions #nextDay {
      min-height: 29px !important;
      padding: 4px 9px !important;
      font-size: 8px !important;
    }
  }

  #page-home .tf-overview-club-panel {
    display: flex !important;
    flex-direction: column !important;
    justify-content: center !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 18px !important;
    border: 1px solid #34536f !important;
    border-radius: 15px !important;
    background: linear-gradient(150deg,#102941,#0c1e31) !important;
  }
  #page-home .tf-overview-club-panel h2 {
    color: #edf6ff !important;
    font-size: 17px !important;
    margin: 0 0 12px !important;
  }
  #page-home .tf-overview-club-panel label {
    color: #9eb8ce !important;
    font-size: 11px !important;
    font-weight: 800 !important;
    letter-spacing: .08em !important;
    text-transform: uppercase !important;
    margin-bottom: 6px !important;
  }
  #page-home #managedClub {
    min-height: 43px !important;
    border: 1px solid #365a78 !important;
    border-radius: 9px !important;
    background: #0a1a2c !important;
    color: #eaf4ff !important;
  }
  #page-home #nextFixture {
    margin: 12px 0 8px !important;
    padding: 12px !important;
    border: 1px solid #315572 !important;
    border-left: 3px solid #4bd7a0 !important;
    border-radius: 10px !important;
    background: #132f48 !important;
    color: #c4d9e9 !important;
    line-height: 1.55 !important;
  }
  #page-home .tf-overview-club-panel > p {
    margin: 5px 0 0 !important;
    color: #829db5 !important;
    font-size: 11px !important;
    line-height: 1.4 !important;
  }
  #page-home .tf-overview-metrics {
    display: grid !important;
    grid-template-columns: repeat(4,minmax(0,1fr)) !important;
    gap: 9px !important;
    margin: 13px 0 !important;
  }
  #page-home .tf-overview-metrics .metric {
    min-width: 0 !important;
    padding: 12px 14px !important;
    border: 1px solid #2b4965 !important;
    border-radius: 12px !important;
    background: linear-gradient(145deg,#102941,#0c1e31) !important;
  }
  #page-home .tf-overview-metrics .metric small {
    color: #91abc2 !important;
    font-size: 9px !important;
    letter-spacing: .07em !important;
  }
  #page-home .tf-overview-metrics .metric b {
    color: #f1f8ff !important;
    font-size: clamp(17px,1.8vw,23px) !important;
    overflow-wrap: anywhere !important;
  }
  #page-home .tf-manager-brief {
    display: grid;
    grid-template-columns: minmax(150px,1fr) minmax(160px,1.2fr) minmax(100px,.7fr);
    align-items: center;
    gap: 10px;
    margin: 8px 0;
    padding: 10px 13px;
    border: 1px solid #2b4965;
    border-radius: 12px;
    background: linear-gradient(110deg,#102941,#0c1e31);
  }
  #page-home .tf-manager-label {
    display: block;
    margin-bottom: 4px;
    color: #8ca9c2;
    font-size: 9px;
    font-weight: 850;
    letter-spacing: .1em;
    text-transform: uppercase;
  }
  #page-home .tf-manager-value {
    color: #f1f8ff;
    font-size: 17px;
    font-weight: 850;
    line-height: 1.2;
  }
  #page-home .tf-manager-sub {
    margin-top: 3px;
    color: #92abc1;
    font-size: 10px;
  }
  #page-home .tf-manager-form {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    align-items: center;
    min-height: 25px;
  }
  #page-home .tf-form-chip {
    display: inline-flex;
    width: 23px;
    height: 23px;
    align-items: center;
    justify-content: center;
    border-radius: 6px;
    color: #fff;
    font-size: 10px;
    font-weight: 900;
  }
  #page-home .tf-form-chip.win { background: #15803d; }
  #page-home .tf-form-chip.draw { background: #a16207; }
  #page-home .tf-form-chip.loss { background: #b91c1c; }
  #page-home .tf-manager-squad {
    padding-left: 10px;
    border-left: 1px solid #29445d;
  }
  /* Full player dossier: FM-inspired information hierarchy in the TacticForge navy palette. */
  #page-squad .tf-player-list-hidden { display: none !important; }
  #page-squad #tfPlayerProfileScreen { display: none; }
  #page-squad #tfPlayerProfileScreen.open { display: block; }
  #tfPlayerProfileScreen {
    box-sizing: border-box;
    width: 100%;
    max-width: 1480px;
    margin: 0 auto;
    padding: 14px;
    border: 1px solid #2b4965;
    border-radius: 16px;
    background:
      radial-gradient(ellipse at 18% 0%,rgba(48,151,183,.13),transparent 34%),
      linear-gradient(145deg,#0d2033 0%,#091827 100%);
    color: #eaf3fc;
    font-family: Arial,sans-serif;
  }
  #tfPlayerProfileScreen * { box-sizing: border-box; }
  #tfPlayerProfileScreen .tf-player-profile-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
  }
  #tfPlayerProfileScreen .tf-player-profile-toolbar button {
    min-height: 38px;
    padding: 8px 13px;
    border: 1px solid #3a617d;
    border-radius: 9px;
    background: linear-gradient(120deg,#1c4560,#17334d);
    color: #edf6ff;
    font-size: 12px;
    font-weight: 800;
    cursor: pointer;
  }
  #tfPlayerProfileScreen .tf-player-profile-toolbar button:active {
    background: #245c76;
    transform: translateY(1px);
  }
  #tfPlayerProfileScreen .tf-player-profile-kicker {
    margin-left: auto;
    color: #81a9c2;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: .16em;
    text-align: right;
  }
  #tfPlayerProfileScreen .tf-player-profile-hero {
    display: grid;
    grid-template-columns: minmax(185px,.82fr) minmax(310px,1.45fr) minmax(220px,1fr);
    align-items: stretch;
    gap: 10px;
  }
  #tfPlayerProfileScreen .tf-player-dossier,
  #tfPlayerProfileScreen .tf-player-facts,
  #tfPlayerProfileScreen .tf-player-position-card {
    min-width: 0;
    border: 1px solid #294b66;
    border-radius: 13px;
    background: linear-gradient(145deg,#102a41,#0b1c2e);
    box-shadow: inset 0 1px 0 rgba(220,240,255,.035);
  }
  #tfPlayerProfileScreen .tf-player-dossier {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    min-height: 218px;
    padding: 13px;
    overflow: hidden;
    background:
      radial-gradient(circle at 90% 8%,rgba(58,177,177,.18),transparent 34%),
      linear-gradient(155deg,#173b55,#10283e 72%,#0d2034);
  }
  #tfPlayerProfileScreen .tf-player-dossier-top {
    display: flex;
    align-items: center;
    gap: 11px;
    width: 100%;
    min-width: 0;
  }
  #tfPlayerProfileScreen .tf-player-avatar {
    display: flex;
    flex: 0 0 62px;
    width: 62px;
    height: 72px;
    align-items: center;
    justify-content: center;
    border: 1px solid #4d8197;
    border-radius: 10px;
    background: linear-gradient(145deg,#247995,#174664 66%,#14324d);
    color: #f5fbff;
    font-size: 23px;
    font-weight: 900;
    letter-spacing: -.04em;
    box-shadow: 0 7px 17px rgba(0,0,0,.2);
  }
  #tfPlayerProfileScreen .tf-player-identity {
    min-width: 0;
  }
  #tfPlayerProfileScreen .tf-player-name {
    margin: 0 0 5px;
    color: #f5f9ff;
    font-size: clamp(17px,2vw,24px);
    font-weight: 900;
    line-height: 1.12;
    overflow-wrap: anywhere;
  }
  #tfPlayerProfileScreen .tf-player-subtitle {
    color: #a9bfd2;
    font-size: 11px;
    line-height: 1.45;
    overflow-wrap: anywhere;
  }
  #tfPlayerProfileScreen .tf-player-source {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    margin-top: 8px;
    padding: 5px 8px;
    border: 1px solid rgba(98,169,185,.42);
    border-radius: 20px;
    background: rgba(8,24,39,.42);
    color: #b6dce5;
    font-size: 9px;
    font-weight: 800;
  }
  #tfPlayerProfileScreen .tf-player-source::before {
    content: "";
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #4bd7a0;
  }
  #tfPlayerProfileScreen .tf-player-role {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    gap: 8px;
    margin-top: 13px;
    padding-top: 10px;
    border-top: 1px solid rgba(122,169,194,.2);
  }
  #tfPlayerProfileScreen .tf-player-primary-position {
    color: #f4fbff;
    font-size: 16px;
    font-weight: 900;
  }
  #tfPlayerProfileScreen .tf-player-position-caption {
    color: #7fa8c1;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: .08em;
    text-align: right;
    text-transform: uppercase;
  }
  #tfPlayerProfileScreen .tf-player-facts {
    display: grid;
    grid-template-columns: repeat(3,minmax(0,1fr));
    align-content: stretch;
    gap: 7px;
    padding: 9px;
  }
  #tfPlayerProfileScreen .tf-player-fact {
    display: flex;
    flex-direction: column;
    justify-content: center;
    min-width: 0;
    min-height: 62px;
    padding: 8px 9px;
    border: 1px solid #203f59;
    border-radius: 9px;
    background: linear-gradient(145deg,#132e46,#10253b);
  }
  #tfPlayerProfileScreen .tf-player-fact strong {
    display: block;
    color: #f3f8ff;
    font-size: clamp(14px,1.5vw,19px);
    font-weight: 900;
    line-height: 1.15;
    overflow-wrap: anywhere;
  }
  #tfPlayerProfileScreen .tf-player-fact span {
    display: block;
    margin-top: 4px;
    color: #8eabc1;
    font-size: 9px;
    font-weight: 800;
    letter-spacing: .035em;
    text-transform: uppercase;
  }
  #tfPlayerProfileScreen .tf-player-fact.is-accent {
    border-color: #315d70;
    background: linear-gradient(145deg,#174056,#102c41);
  }
  #tfPlayerProfileScreen .tf-player-potential {
    grid-column: 1 / -1;
    padding: 8px 10px;
    border: 1px solid #25465e;
    border-radius: 9px;
    background: #0c2032;
  }
  #tfPlayerProfileScreen .tf-player-potential-head {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
    color: #a9bfd2;
    font-size: 10px;
    font-weight: 800;
  }
  #tfPlayerProfileScreen .tf-player-potential-head strong { color: #eaf7ff; }
  #tfPlayerProfileScreen .tf-player-potential-track {
    height: 7px;
    overflow: hidden;
    border-radius: 9px;
    background: #20394f;
  }
  #tfPlayerProfileScreen .tf-player-potential-fill {
    height: 100%;
    border-radius: inherit;
    background: linear-gradient(90deg,#2386a8,#51d5aa);
  }
  #tfPlayerProfileScreen .tf-player-position-card {
    padding: 10px;
    display: flex;
    flex-direction: column;
  }
  #tfPlayerProfileScreen .tf-player-section-kicker {
    margin: 0 0 8px;
    color: #83a9c0;
    font-size: 9px;
    font-weight: 900;
    letter-spacing: .12em;
    text-transform: uppercase;
  }
  #tfPlayerProfileScreen .tf-player-pitch {
    position: relative;
    flex: 1;
    min-height: 165px;
    overflow: hidden;
    border: 1px solid rgba(102,165,155,.55);
    border-radius: 7px;
    background:
      linear-gradient(90deg,rgba(8,72,61,.38),rgba(8,91,67,.24)),
      repeating-linear-gradient(0deg,rgba(255,255,255,.018) 0,rgba(255,255,255,.018) 1px,transparent 1px,transparent 27px),
      #103b38;
  }
  #tfPlayerProfileScreen .tf-player-pitch::before {
    content: "";
    position: absolute;
    inset: 6px;
    border: 1px solid rgba(225,245,233,.55);
    border-radius: 2px;
  }
  #tfPlayerProfileScreen .tf-pitch-halfway {
    position: absolute;
    top: 50%;
    left: 6px;
    right: 6px;
    height: 1px;
    background: rgba(225,245,233,.5);
  }
  #tfPlayerProfileScreen .tf-pitch-center {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 34px;
    height: 34px;
    border: 1px solid rgba(225,245,233,.5);
    border-radius: 50%;
    transform: translate(-50%,-50%);
  }
  #tfPlayerProfileScreen .tf-pitch-box {
    position: absolute;
    left: 29%;
    width: 42%;
    height: 17%;
    border: 1px solid rgba(225,245,233,.5);
  }
  #tfPlayerProfileScreen .tf-pitch-box.is-top { top: 6px; border-top: 0; }
  #tfPlayerProfileScreen .tf-pitch-box.is-bottom { bottom: 6px; border-bottom: 0; }
  #tfPlayerProfileScreen .tf-pitch-small-box {
    position: absolute;
    left: 39%;
    width: 22%;
    height: 8%;
    border: 1px solid rgba(225,245,233,.5);
  }
  #tfPlayerProfileScreen .tf-pitch-small-box.is-top { top: 6px; border-top: 0; }
  #tfPlayerProfileScreen .tf-pitch-small-box.is-bottom { bottom: 6px; border-bottom: 0; }
  #tfPlayerProfileScreen .tf-player-position-marker {
    position: absolute;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    margin: -12px 0 0 -12px;
    border: 1px solid #d3e6ee;
    border-radius: 50%;
    background: #526b7a;
    color: #fff;
    font-size: 8px;
    font-weight: 900;
    box-shadow: 0 2px 6px rgba(0,0,0,.35);
  }
  #tfPlayerProfileScreen .tf-player-position-marker.is-primary {
    width: 30px;
    height: 30px;
    margin: -15px 0 0 -15px;
    border: 2px solid #d8fff1;
    background: linear-gradient(145deg,#43dda2,#139b7c);
    color: #052d27;
    font-size: 9px;
    box-shadow: 0 0 0 4px rgba(67,221,162,.15),0 3px 8px rgba(0,0,0,.38);
  }
  #tfPlayerProfileScreen .tf-player-position-legend {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 8px;
  }
  #tfPlayerProfileScreen .tf-player-position-legend span {
    padding: 4px 7px;
    border: 1px solid #31566c;
    border-radius: 6px;
    background: #102a3f;
    color: #c9e6f4;
    font-size: 9px;
    font-weight: 850;
  }
  #tfPlayerProfileScreen .tf-player-profile-section-title {
    display: flex;
    align-items: center;
    gap: 9px;
    margin: 14px 0 9px;
    color: #eaf5fc;
    font-size: 14px;
    font-weight: 900;
  }
  #tfPlayerProfileScreen .tf-player-profile-section-title::after {
    content: "";
    flex: 1;
    height: 1px;
    background: linear-gradient(90deg,#315671,transparent);
  }
  #tfPlayerProfileScreen .tf-player-attribute-groups {
    display: grid;
    grid-template-columns: repeat(3,minmax(0,1fr));
    align-items: start;
    gap: 9px;
  }
  #tfPlayerProfileScreen .tf-player-attribute-group {
    min-width: 0;
    padding: 11px;
    border: 1px solid #28465e;
    border-radius: 11px;
    background: linear-gradient(145deg,#10283d,#0c1e30);
  }
  #tfPlayerProfileScreen .tf-player-attribute-group h3 {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin: 0 0 9px;
    color: #c5e0ee;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: .11em;
    text-transform: uppercase;
  }
  #tfPlayerProfileScreen .tf-player-attribute-group h3 span {
    color: #6489a3;
    font-size: 9px;
    letter-spacing: 0;
  }
  #tfPlayerProfileScreen .tf-player-attribute-grid {
    display: grid;
    grid-template-columns: minmax(0,1fr);
    gap: 8px;
  }
  #tfPlayerProfileScreen .tf-player-attribute { min-width: 0; }
  #tfPlayerProfileScreen .tf-player-attribute-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 4px;
    color: #b7cadd;
    font-size: 10px;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head strong {
    min-width: 27px;
    color: #f1f7fc;
    font-size: 11px;
    font-weight: 900;
    text-align: right;
  }
  #tfPlayerProfileScreen .tf-player-attribute-track {
    height: 5px;
    overflow: hidden;
    border-radius: 5px;
    background: #243d55;
  }
  #tfPlayerProfileScreen .tf-player-attribute-fill {
    height: 100%;
    border-radius: inherit;
    background: #3296b6;
  }
  #tfPlayerProfileScreen .tf-player-attribute-fill.is-high { background: #36c58b; }
  #tfPlayerProfileScreen .tf-player-attribute-fill.is-mid { background: #4d9bd0; }
  #tfPlayerProfileScreen .tf-player-attribute-fill.is-low { background: #d39a43; }
  #tfPlayerProfileScreen .tf-player-profile-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-top: 11px;
    padding-top: 10px;
    border-top: 1px solid #203b52;
  }
  #tfPlayerProfileScreen .tf-player-profile-footer-note {
    color: #7898b0;
    font-size: 9px;
  }
  #tfPlayerProfileScreen .tf-player-profile-footer button {
    min-height: 37px;
    padding: 8px 15px;
    border: 1px solid #3b6b82;
    border-radius: 9px;
    background: linear-gradient(100deg,#167b91,#1b9c84);
    color: #f5fffc;
    font-size: 11px;
    font-weight: 900;
    cursor: pointer;
  }
  /* FM-style player dossier layout: portrait/identity, club facts, roles, attributes and radar. */
  #tfPlayerProfileScreen .tf-player-profile-hero {
    grid-template-columns: minmax(0,1.55fr) minmax(260px,1fr) !important;
    align-items: stretch;
    gap: 10px;
  }
  #tfPlayerProfileScreen .tf-player-dossier {
    min-height: 150px;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
  }
  #tfPlayerProfileScreen .tf-player-dossier-top { align-items: center; }
  #tfPlayerProfileScreen .tf-player-avatar {
    flex-basis: 104px;
    width: 104px;
    height: 122px;
    border-radius: 12px;
    font-size: 32px;
  }
  #tfPlayerProfileScreen .tf-player-name { font-size: clamp(20px,2.2vw,29px); }
  #tfPlayerProfileScreen .tf-player-header-positions {
    margin: 0 0 6px;
    color: #d7e5f2;
    font-size: 12px;
    font-weight: 800;
  }
  #tfPlayerProfileScreen .tf-player-ability-line {
    display:flex;
    flex-wrap:wrap;
    gap:7px;
    margin-top:9px;
  }
  #tfPlayerProfileScreen .tf-player-ability-line span {
    display:inline-flex;
    align-items:center;
    gap:6px;
    padding:5px 8px;
    border-radius:6px;
    background:rgba(5,18,31,.6);
    color:#a9bfd2;
    font-size:9px;
    font-weight:800;
  }
  #tfPlayerProfileScreen .tf-player-ability-line b {
    color:#5ce0a5;
    font-size:13px;
  }
  #tfPlayerProfileScreen .tf-player-facts {
    grid-template-columns:repeat(2,minmax(0,1fr));
    align-content:center;
  }
  #tfPlayerProfileScreen .tf-player-club-header {
    grid-column:1/-1;
    display:flex;
    align-items:center;
    gap:9px;
    min-height:33px;
    padding:2px 3px 7px;
    border-bottom:1px solid rgba(126,165,190,.2);
    color:#f2f7fc;
    font-size:15px;
    font-weight:900;
  }
  #tfPlayerProfileScreen .tf-player-club-crest {
    display:grid;
    place-items:center;
    flex:0 0 34px;
    width:34px;
    height:34px;
    border:1px solid #54728a;
    border-radius:7px;
    background:linear-gradient(145deg,#244d70,#142b43);
    color:#e4f2ff;
    font-size:10px;
    font-weight:950;
  }
  #tfPlayerProfileScreen .tf-player-fact { min-height:51px; }
  #tfPlayerProfileScreen .tf-player-main-grid {
    display:grid;
    grid-template-columns:minmax(175px,.85fr) minmax(0,2.1fr) minmax(190px,1fr);
    align-items:start;
    gap:9px;
  }
  #tfPlayerProfileScreen .tf-player-position-card,
  #tfPlayerProfileScreen .tf-player-attribute-panel,
  #tfPlayerProfileScreen .tf-player-radar-panel,
  #tfPlayerProfileScreen .tf-player-personal-panel,
  #tfPlayerProfileScreen .tf-player-statistics-panel {
    min-width:0;
    padding:10px;
    border:1px solid #28465e;
    border-radius:11px;
    background:linear-gradient(145deg,#10283d,#0c1e30);
  }
  #tfPlayerProfileScreen .tf-player-position-card { min-height:100%; }
  #tfPlayerProfileScreen .tf-player-position-card .tf-player-pitch {
    min-height:145px;
    max-height:190px;
  }
  #tfPlayerProfileScreen .tf-player-role-heading {
    margin:10px 0 6px;
    font-size:11px;
  }
  #tfPlayerProfileScreen .tf-player-role-heading::after { display:none; }
  #tfPlayerProfileScreen .tf-player-role-list {
    display:flex;
    flex-direction:column;
    gap:4px;
  }
  #tfPlayerProfileScreen .tf-player-role-item {
    display:grid;
    grid-template-columns:64px minmax(0,1fr) 22px;
    align-items:center;
    gap:5px;
    min-height:26px;
    padding:4px 5px;
    border-radius:6px;
    background:rgba(98,130,165,.09);
  }
  #tfPlayerProfileScreen .tf-player-role-stars { color:#f5c451; font-size:10px; white-space:nowrap; }
  #tfPlayerProfileScreen .tf-player-role-item b {
    color:#dce8f4;
    font-size:9px;
    font-weight:750;
  }
  #tfPlayerProfileScreen .tf-player-role-item small { color:#91a9bd; font-size:8px; text-align:right; }
  #tfPlayerProfileScreen .tf-player-attribute-panel .tf-player-profile-section-title {
    margin:0 0 8px;
    font-size:13px;
  }
  #tfPlayerProfileScreen .tf-player-attribute-groups {
    grid-template-columns:repeat(3,minmax(0,1fr)) !important;
    gap:6px;
  }
  #tfPlayerProfileScreen .tf-player-attribute-group { padding:7px; }
  #tfPlayerProfileScreen .tf-player-attribute-group h3 {
    margin-bottom:6px;
    font-size:9px;
    letter-spacing:.04em;
  }
  #tfPlayerProfileScreen .tf-player-attribute-grid { gap:3px; }
  #tfPlayerProfileScreen .tf-player-attribute-head {
    min-height:20px;
    margin:0;
    padding:2px 4px;
    border-radius:4px;
    background:rgba(100,130,165,.08);
    font-size:8px;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head strong {
    min-width:21px;
    padding:2px 4px;
    border-radius:4px;
    background:#245d91;
    color:#fff;
    font-size:9px;
    text-align:center;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head strong.is-high { background:#287b58; }
  #tfPlayerProfileScreen .tf-player-attribute-head strong.is-mid { background:#bd8a2c; }
  #tfPlayerProfileScreen .tf-player-attribute-head strong.is-low { background:#a84b35; }
  #tfPlayerProfileScreen .tf-player-attribute-head strong.is-na { background:#263c52; color:#8ca0b3; }
  #tfPlayerProfileScreen .tf-player-attribute-track { display:none; }
  #tfPlayerProfileScreen .tf-player-radar-panel { display:flex; flex-direction:column; gap:5px; }
  #tfPlayerProfileScreen .tf-player-radar {
    display:block;
    width:100%;
    max-height:190px;
    overflow:visible;
  }
  #tfPlayerProfileScreen .tf-player-radar-gridline {
    fill:none;
    stroke:rgba(166,192,214,.25);
    stroke-width:1;
  }
  #tfPlayerProfileScreen .tf-player-radar-spoke {
    stroke:rgba(166,192,214,.2);
    stroke-width:1;
  }
  #tfPlayerProfileScreen .tf-player-radar-area {
    fill:rgba(54,199,119,.44);
    stroke:#57df85;
    stroke-width:2;
  }
  #tfPlayerProfileScreen .tf-player-radar-label {
    fill:#c6d9e8;
    font-size:8px;
    font-weight:750;
  }
  #tfPlayerProfileScreen .tf-player-physical-facts {
    display:flex;
    flex-direction:column;
    gap:0;
    margin-top:3px;
  }
  #tfPlayerProfileScreen .tf-player-physical-facts div {
    display:flex;
    align-items:center;
    justify-content:space-between;
    gap:8px;
    min-height:27px;
    border-top:1px solid rgba(125,162,190,.18);
    color:#a9bfd2;
    font-size:9px;
  }
  #tfPlayerProfileScreen .tf-player-physical-facts b { color:#f1f7fc; font-size:10px; }
  #tfPlayerProfileScreen .tf-player-bottom-grid {
    display:grid;
    grid-template-columns:minmax(0,1fr) minmax(0,1.45fr);
    gap:9px;
    margin-top:9px;
  }
  #tfPlayerProfileScreen .tf-player-personal-panel .tf-player-profile-section-title,
  #tfPlayerProfileScreen .tf-player-statistics-panel .tf-player-profile-section-title {
    margin:0 0 8px;
    font-size:12px;
  }
  #tfPlayerProfileScreen .tf-player-personal-row {
    display:flex;
    align-items:center;
    justify-content:space-between;
    gap:8px;
    min-height:29px;
    border-bottom:1px solid rgba(125,162,190,.16);
    color:#a9bfd2;
    font-size:9px;
  }
  #tfPlayerProfileScreen .tf-player-personal-row b { color:#eaf3fc; font-size:10px; }
  #tfPlayerProfileScreen .tf-player-traits-row { align-items:flex-start; flex-direction:column; padding:6px 0; }
  #tfPlayerProfileScreen .tf-player-traits-row > div { display:flex; flex-wrap:wrap; gap:5px; }
  #tfPlayerProfileScreen .tf-player-trait-pill {
    padding:4px 7px;
    border-radius:6px;
    background:#1b2b45;
    color:#dce8f4;
    font-size:8px;
  }
  #tfPlayerProfileScreen .tf-player-empty-note { color:#7898b0; font-size:8px; }
  #tfPlayerProfileScreen .tf-player-stat-table-wrap { overflow-x:auto; }
  #tfPlayerProfileScreen .tf-player-stat-table {
    width:100%;
    border-collapse:collapse;
    color:#dce8f4;
    font-size:9px;
    white-space:nowrap;
  }
  #tfPlayerProfileScreen .tf-player-stat-table th {
    padding:5px 4px;
    color:#8fa9bf;
    font-size:8px;
    font-weight:800;
    text-align:right;
  }
  #tfPlayerProfileScreen .tf-player-stat-table th:first-child,
  #tfPlayerProfileScreen .tf-player-stat-table td:first-child { text-align:left; }
  #tfPlayerProfileScreen .tf-player-stat-table td {
    padding:7px 4px;
    border-top:1px solid rgba(125,162,190,.18);
    background:rgba(74,105,143,.09);
    text-align:right;
  }
  #tfPlayerProfileScreen .tf-player-statistics-panel .tf-player-empty-note { display:block; margin-top:6px; }
  #tfPlayerProfileScreen [id^="tf-profile-"] { scroll-margin-top:12px; }
  @media (max-width: 1050px) {
    #tfPlayerProfileScreen .tf-player-main-grid {
      grid-template-columns:minmax(160px,.8fr) minmax(0,2fr) !important;
    }
    #tfPlayerProfileScreen .tf-player-radar-panel { grid-column:1/-1; }
    #tfPlayerProfileScreen .tf-player-radar { max-height:170px; }
  }
  @media (max-width: 720px) {
    #tfPlayerProfileScreen .tf-player-profile-hero,
    #tfPlayerProfileScreen .tf-player-main-grid,
    #tfPlayerProfileScreen .tf-player-bottom-grid {
      grid-template-columns:minmax(0,1fr) !important;
    }
    #tfPlayerProfileScreen .tf-player-dossier { min-height:0; }
    #tfPlayerProfileScreen .tf-player-attribute-groups { grid-template-columns:1fr !important; }
    #tfPlayerProfileScreen .tf-player-radar-panel { grid-column:auto; }
  }
  @media (max-width: 1050px) {
    #tfPlayerProfileScreen .tf-player-profile-hero {
      grid-template-columns: minmax(175px,.75fr) minmax(0,1.25fr);
    }
    #tfPlayerProfileScreen .tf-player-position-card {
      grid-column: 1 / -1;
      min-height: 210px;
    }
  }
  @media (max-width: 720px) {
    #tfPlayerProfileScreen { padding: 9px; }
    #tfPlayerProfileScreen .tf-player-profile-hero,
    #tfPlayerProfileScreen .tf-player-attribute-groups {
      grid-template-columns: minmax(0,1fr);
    }
    #tfPlayerProfileScreen .tf-player-position-card { grid-column: auto; }
    #tfPlayerProfileScreen .tf-player-facts { grid-template-columns: repeat(2,minmax(0,1fr)); }
    #tfPlayerProfileScreen .tf-player-profile-footer {
      align-items: stretch;
      flex-direction: column;
    }
    #tfPlayerProfileScreen .tf-player-profile-footer button { width: 100%; }
  }
  @media (orientation: landscape) and (max-height: 620px) {
    #tfPlayerProfileScreen { padding: 9px; }
    #tfPlayerProfileScreen .tf-player-dossier { min-height: 180px; }
    #tfPlayerProfileScreen .tf-player-profile-section-title { margin: 10px 0 7px; }
    #tfPlayerProfileScreen .tf-player-attribute-group { padding: 8px; }
    #tfPlayerProfileScreen .tf-player-attribute-grid { gap: 6px; }
  }
  /* Minimal squad roster: only the footballer's full name is visible. */
  #page-squad .toolbar,
  #page-squad .panel > .notice,
  #page-squad #playerCount {
    display: none !important;
  }
  #page-squad #playersGrid {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    align-items: stretch !important;
    gap: 7px !important;
    width: 100% !important;
  }
  #page-squad #playersGrid .playercard {
    box-sizing: border-box !important;
    display: flex !important;
    align-items: center !important;
    width: 100% !important;
    min-width: 0 !important;
    min-height: 48px !important;
    margin: 0 !important;
    padding: 10px 15px !important;
    cursor: pointer !important;
    border: 1px solid #294761 !important;
    border-radius: 10px !important;
    background: linear-gradient(110deg,#10263c,#0c1d30) !important;
    transition: border-color .15s ease, background .15s ease, transform .15s ease !important;
  }
  #page-squad #playersGrid .playercard > small,
  #page-squad #playersGrid .playercard > .stats,
  #page-squad #playersGrid .playercard > button {
    display: none !important;
  }
  #page-squad #playersGrid .playercard > strong {
    display: block !important;
    margin: 0 !important;
    color: #edf6ff !important;
    font-size: 15px !important;
    font-weight: 750 !important;
    line-height: 1.3 !important;
  }
  #page-squad #playersGrid .playercard:active {
    border-color: #38bdf8 !important;
    background: #15334b !important;
    transform: scale(.995);
  }
  #page-squad #playersGrid .playercard:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
  }
  #page-squad #playersGrid .playercard button[data-player] {
    pointer-events: none;
  }
  @media (max-width: 760px) {
    #tfPlayerProfileScreen .tf-player-profile-hero,
    #tfPlayerProfileScreen .tf-player-profile-columns {
      grid-template-columns: 1fr;
    }
  }
  @media (max-width: 520px) {
    #tfPlayerProfileScreen { padding: 9px; }
    #tfPlayerProfileScreen .tf-player-profile-hero { padding: 10px; }
    #tfPlayerProfileScreen .tf-player-attribute-grid { grid-template-columns: 1fr; }
  }
  @media (max-width: 560px) {
    #page-home .tf-manager-brief {
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      padding: 9px;
    }
    #page-home .tf-manager-squad {
      padding-left: 0;
      border-left: 0;
    }
  }
  #page-home .tf-overview-events {
    padding: 16px 18px !important;
    border: 1px solid #2b4965 !important;
    border-radius: 14px !important;
    background: linear-gradient(145deg,#10263c,#0b1b2d) !important;
  }
  #page-home .tf-overview-events h2 {
    color: #edf6ff !important;
    font-size: 17px !important;
    margin: 0 0 8px !important;
  }
  /* Upcoming fixtures live on the dedicated schedule page, not Overview. */
  #page-calendar .tf-schedule-panel {
    margin-bottom: 10px !important;
    padding: 12px 14px !important;
    border-radius: 12px !important;
    background: linear-gradient(145deg,#102941,#0c1e31) !important;
  }
  #page-calendar .tf-schedule-panel h2 {
    margin: 0 0 7px !important;
    font-size: 15px !important;
    color: #edf6ff !important;
  }
  #page-calendar .tf-schedule-panel .event {
    display: grid !important;
    grid-template-columns: 105px minmax(0,1fr) auto !important;
    align-items: center !important;
    gap: 10px !important;
    padding: 7px 2px !important;
  }
  #page-calendar .tf-schedule-panel .day {
    color: #55dda5 !important;
    font-weight: 850 !important;
  }
  #page-calendar .tf-schedule-panel .match {
    color: #e2edf8 !important;
    min-width: 0 !important;
  }
  #page-calendar .tf-schedule-panel .result {
    color: #e8c77a !important;
    font-weight: 750 !important;
  }
  @media (max-width: 650px) {
    #page-calendar .tf-schedule-panel .event {
      grid-template-columns: 82px minmax(0,1fr) auto !important;
      gap: 6px !important;
      font-size: 11px !important;
    }
  }
  #page-home .tf-overview-events .event {
    padding: 9px 3px !important;
    border-color: #263f58 !important;
  }
  #page-home .tf-overview-events .day { color: #55dda5 !important; }
  #page-home .tf-overview-events .match { color: #e2edf8 !important; }
  #page-home .tf-overview-safety {
    margin-top: 10px !important;
    padding: 9px 12px !important;
    border: 1px solid #2a4962 !important;
    border-radius: 9px !important;
    background: #0c2032 !important;
    color: #8fa9c0 !important;
    font-size: 10px !important;
  }
  @media (max-width: 900px) {
    #page-home .tf-overview-dashboard {
      grid-template-columns: minmax(0,1fr) !important;
      gap: 10px !important;
      padding: 12px !important;
    }
    #page-home .tf-overview-copy {
      min-height: 0 !important;
      padding: 17px !important;
    }
    #page-home .tf-overview-club-panel { padding: 14px !important; }
    #page-home .tf-overview-metrics { grid-template-columns: repeat(4,minmax(0,1fr)) !important; gap: 6px !important; }
    #page-home .tf-overview-metrics .metric { padding: 9px 7px !important; }
    #page-home .tf-overview-metrics .metric small { font-size: 8px !important; }
    #page-home .tf-overview-metrics .metric b { font-size: 16px !important; }
  }
  @media (max-width: 560px) {
    #page-home .tf-overview-actions { flex-direction: column !important; }
    #page-home .tf-overview-actions button { width: 100% !important; }
    #page-home .tf-overview-metrics { grid-template-columns: repeat(2,minmax(0,1fr)) !important; }
    #page-home .tf-overview-events { padding: 12px !important; }
  }
  /* Landscape manager dashboard: compact two-column layout. */
  @media (orientation: landscape) and (min-width: 600px) {
    #page-home .tf-overview-dashboard {
      grid-template-columns: minmax(0,1.25fr) minmax(230px,.75fr) !important;
      gap: 9px !important;
      padding: 9px !important;
      border-radius: 13px !important;
    }
    #page-home .tf-overview-copy {
      min-height: 0 !important;
      padding: 12px 15px !important;
      border-radius: 11px !important;
    }
    #page-home #welcome {
      font-size: clamp(20px,2.4vw,27px) !important;
      margin: 4px 0 6px !important;
    }
    #page-home #clubSummary {
      margin-bottom: 9px !important;
      font-size: 11px !important;
      line-height: 1.35 !important;
    }
    #page-home .tf-overview-actions {
      flex-direction: row !important;
      gap: 7px !important;
    }
    #page-home .tf-overview-actions button {
      width: auto !important;
      min-height: 36px !important;
      padding: 6px 9px !important;
      font-size: 11px !important;
    }
    #page-home .tf-overview-club-panel {
      padding: 11px !important;
      border-radius: 11px !important;
    }
    #page-home .tf-overview-club-panel h2 {
      font-size: 14px !important;
      margin-bottom: 7px !important;
    }
    #page-home #managedClub {
      min-height: 34px !important;
      padding: 6px 8px !important;
      font-size: 11px !important;
    }
    #page-home #nextFixture {
      margin: 7px 0 5px !important;
      padding: 8px !important;
      font-size: 10px !important;
      line-height: 1.35 !important;
    }
    #page-home .tf-overview-metrics {
      grid-template-columns: repeat(4,minmax(0,1fr)) !important;
      gap: 6px !important;
      margin: 8px 0 !important;
    }
    #page-home .tf-overview-metrics .metric {
      padding: 7px 8px !important;
      border-radius: 9px !important;
    }
    #page-home .tf-overview-metrics .metric b {
      font-size: 15px !important;
      margin: 2px 0 !important;
    }
    #page-home .tf-overview-events {
      padding: 10px 12px !important;
    }
  }
  #tf-live-stage.hidden, #tf-prematch-stage.hidden {
    display: none;
  }
  .tf-cm-score {
    font-size: 14px;
    font-weight: 700;
    padding: 5px 10px;
    border-radius: 6px;
    background: #1e293b;
  }
  .tf-cm-status {
    margin-left: auto;
    font-size: 12px;
    color: #94a3b8;
  }
  #tfCareerCanvas {
    display: block;
    width: 100%;
    height: auto;
    background: #15803d;
    border: 1px solid #334155;
    border-radius: 8px;
  }
  .tf-cm-stats {
    margin-top: 8px;
    padding: 7px 10px;
    background: #0d1526;
    border: 1px solid #1e293b;
    border-radius: 6px;
    font-size: 12px;
    color: #cbd5e1;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 8px;
  }
  .tf-cm-log {
    margin-top: 8px;
    padding: 7px 10px;
    background: #0d1526;
    border: 1px solid #1e293b;
    border-radius: 6px;
    font-size: 12px;
    color: #cbd5e1;
    max-height: 95px;
    overflow-y: auto;
  }
  #tf-live-stage .tf-cm-bar {
    position: sticky;
    top: 0;
    z-index: 20;
    flex: 0 0 auto;
    margin: 0 0 7px;
    padding: 5px 7px;
    border: 1px solid #263b52;
    border-radius: 8px;
    background: rgba(8,19,34,.97);
    box-shadow: 0 4px 12px rgba(0,0,0,.24);
  }
  #tf-live-stage .tf-cm-status { white-space: nowrap; }
  #tf-live-stage #tfCareerCanvas { flex: 0 0 auto; }
  #tf-live-stage .tf-selected-player-info,
  #tf-live-stage .tf-live-control-drawer,
  #tf-live-stage .tf-cm-stats,
  #tf-live-stage .tf-cm-log { flex: 0 0 auto; }
  @media (orientation:landscape) and (max-height:520px) {
    #tf-career-match-modal { padding:4px; }
    #tf-career-match-modal .tf-cm-box { padding:5px; border-radius:7px; }
    #tf-career-match-modal .tf-cm-topbar {
      flex-wrap:nowrap; gap:5px; padding:4px 7px; margin-bottom:5px;
    }
    #tf-career-match-modal .tf-cm-title { font-size:11px; }
    #tf-career-match-modal .tf-cm-sub { font-size:8px; }
    #tf-career-match-modal .tf-cm-actions { gap:4px; }
    #tf-career-match-modal .tf-cm-actions button {
      min-height:27px; padding:4px 7px; font-size:9px;
    }
    #tf-live-stage .tf-cm-bar { gap:4px; padding:3px 5px; }
    #tf-live-stage .tf-cm-score { padding:3px 6px; font-size:11px; }
    #tf-live-stage .tf-cm-status { font-size:9px; }
    #tf-live-stage .tf-live-control-drawer > summary { min-height:28px; }
    #tf-live-stage .tf-cm-log { max-height:64px; }
  }
  /* Compact match headers to keep the 2D pitch dominant, matching the supplied reference. */
  #tf-career-match-modal .tf-cm-topbar {
    gap: 5px !important;
    padding: 4px 7px !important;
    margin-bottom: 4px !important;
  }
  #tf-career-match-modal .tf-cm-title-wrap { gap: 1px !important; min-width: 0 !important; }
  #tf-career-match-modal .tf-cm-title { font-size: 12px !important; line-height: 1.1 !important; }
  #tf-career-match-modal .tf-cm-sub { font-size: 9px !important; line-height: 1.1 !important; }
  #tf-career-match-modal .tf-cm-actions { gap: 4px !important; }
  #tf-career-match-modal .tf-cm-actions button {
    min-height: 27px !important;
    padding: 4px 7px !important;
    font-size: 9px !important;
    line-height: 1 !important;
  }
  #tf-live-stage .tf-cm-bar {
    display: flex !important;
    flex-wrap: nowrap !important;
    align-items: center !important;
    gap: 4px !important;
    min-height: 32px !important;
    margin: 0 0 4px !important;
    padding: 2px 5px !important;
    border-radius: 6px !important;
    overflow: hidden !important;
  }
  #tf-live-stage .tf-cm-bar > button {
    flex: 0 0 auto !important;
    min-width: 0 !important;
    min-height: 24px !important;
    padding: 3px 6px !important;
    border-radius: 5px !important;
    font-size: 9px !important;
    line-height: 1 !important;
    white-space: nowrap !important;
  }
  #tf-live-stage .tf-cm-score {
    display: flex !important;
    flex: 0 1 auto !important;
    align-items: center !important;
    justify-content: center !important;
    gap: 4px !important;
    min-width: 0 !important;
    max-width: 62% !important;
    padding: 2px 6px !important;
    border-radius: 5px !important;
    font-size: 10px !important;
    line-height: 1.1 !important;
    white-space: nowrap !important;
    overflow: hidden !important;
  }
  #tf-live-stage .tf-cm-score span { min-width: 0 !important; white-space: nowrap !important; }
  #tf-live-stage #tfLiveHome,
  #tf-live-stage #tfLiveAway {
    max-width: clamp(34px, 11vw, 108px) !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
  }
  #tf-live-stage #tfLiveScore,
  #tf-live-stage #tfLiveMin { flex: 0 0 auto !important; }
  #tf-live-stage .tf-cm-status {
    flex: 0 1 auto !important;
    min-width: 0 !important;
    max-width: 14% !important;
    margin-left: auto !important;
    overflow: hidden !important;
    text-overflow: ellipsis !important;
    font-size: 8px !important;
    line-height: 1 !important;
    white-space: nowrap !important;
    text-align: right !important;
  }
  @media (orientation:landscape) and (max-height:520px) {
    #tf-career-match-modal .tf-cm-topbar {
      flex-wrap: nowrap !important;
      gap: 3px !important;
      padding: 3px 5px !important;
      margin-bottom: 3px !important;
    }
    #tf-career-match-modal .tf-cm-title { font-size: 10px !important; }
    #tf-career-match-modal .tf-cm-sub { font-size: 7px !important; }
    #tf-career-match-modal .tf-cm-actions { gap: 3px !important; }
    #tf-career-match-modal .tf-cm-actions button {
      min-height: 23px !important;
      padding: 3px 5px !important;
      font-size: 8px !important;
    }
    #tf-live-stage .tf-cm-bar {
      gap: 3px !important;
      min-height: 28px !important;
      margin-bottom: 3px !important;
      padding: 1px 4px !important;
    }
    #tf-live-stage .tf-cm-bar > button {
      min-height: 22px !important;
      padding: 2px 5px !important;
      font-size: 8px !important;
    }
    #tf-live-stage .tf-cm-score { gap: 3px !important; padding: 1px 5px !important; font-size: 9px !important; }
    #tf-live-stage .tf-cm-status { font-size: 7px !important; max-width: 13% !important; }
  }
  .tf-live-tools {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 8px;
    margin-top: 8px;
  }
  .tf-live-tool-card {
    min-width: 0;
    padding: 9px;
    background: #0d1526;
    border: 1px solid #334155;
    border-radius: 7px;
  }
  .tf-live-tool-title {
    margin-bottom: 7px;
    color: #38bdf8;
    font-size: 10px;
    font-weight: 800;
    letter-spacing: .6px;
  }
  .tf-live-tool-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 7px;
  }
  .tf-live-tool-card label {
    display: block;
    min-width: 0;
    color: #94a3b8;
    font-size: 10px;
  }
  .tf-live-tool-card select {
    display: block;
    width: 100%;
    min-width: 0;
    margin-top: 4px;
  }
  /* Keep live tactical labels and values readable inside the narrow landscape side rail. */
  .tf-live-tool-card[aria-label="Тактика во время матча"] .tf-live-tool-grid {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) !important;
    gap:7px !important;
  }
  .tf-live-tool-card[aria-label="Тактика во время матча"] label {
    display:block !important;
    min-width:0 !important;
    line-height:1.2 !important;
    white-space:normal !important;
  }
  .tf-live-tool-card[aria-label="Тактика во время матча"] select {
    display:block !important;
    width:100% !important;
    min-width:0 !important;
    min-height:30px !important;
    margin-top:4px !important;
    padding:5px 22px 5px 8px !important;
    font-size:11px !important;
    line-height:1.2 !important;
  }
  .tf-live-tool-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px;
    margin-top: 8px;
  }
  .tf-live-tool-status {
    color: #94a3b8;
    font-size: 10px;
  }
  .tf-live-control-drawer {
    margin-top:8px; overflow:hidden; border:1px solid #334155;
    border-radius:8px; background:#0b1525;
  }
  .tf-live-control-drawer > summary {
    display:flex; align-items:center; gap:9px; min-height:34px;
    padding:6px 10px; color:#dcecff; font-size:10px; font-weight:900;
    cursor:pointer; list-style:none; user-select:none;
  }
  .tf-live-control-drawer > summary::-webkit-details-marker { display:none; }
  .tf-live-control-drawer > summary::after {
    content:"⌄"; margin-left:auto; color:#7dd3fc; font-size:15px;
  }
  .tf-live-control-drawer[open] > summary::after { content:"⌃"; }
  .tf-live-control-drawer > summary small { color:#8ba8c2; font-size:9px; font-weight:700; }
  .tf-live-control-drawer[open] > summary {
    border-bottom:1px solid #253b52; background:#10233a;
  }
  .tf-live-control-drawer .tf-live-tools { margin:0; padding:8px; }
  .tf-selected-player-info {
    display:flex; align-items:center; min-height:28px; margin-top:6px;
    padding:6px 9px; border:1px solid rgba(89,153,190,.35);
    border-radius:7px; background:linear-gradient(110deg,#102b43,#0d1d30);
    color:#c9dced; font-size:10px; font-weight:750; line-height:1.35;
  }
  .tf-selected-player-info.is-selected {
    border-color:rgba(74,204,157,.45); color:#e4fff3;
  }
  @media (max-width: 620px) {
    .tf-live-tools { grid-template-columns: 1fr; }
  }
  @media (orientation:landscape) and (max-height:520px) {
    .tf-live-control-drawer > summary { min-height:30px; padding:4px 9px; }
    .tf-live-control-drawer .tf-live-tool-card { padding:7px; }
    .tf-live-control-drawer .tf-live-tool-title { margin-bottom:5px; }
  }

  /* TacticForge FM 2.2 — refreshed, consistent left navigation */
  #tf-fm-rail {
    width:72px !important;
    box-sizing:border-box !important;
    padding:10px 5px 12px !important;
    gap:6px !important;
    background:
      radial-gradient(ellipse at 50% 0%,rgba(38,121,177,.18),transparent 42%),
      linear-gradient(180deg,#071321 0%,#0b1a2c 52%,#081321 100%) !important;
    border-right:1px solid rgba(115,174,214,.24) !important;
    box-shadow:8px 0 28px rgba(0,0,0,.24) !important;
  }
  .tf-fm-brand {
    flex:0 0 auto;
    display:grid;
    place-items:center;
    width:100%;
    padding:3px 0 9px;
    margin:0 0 2px;
    border-bottom:1px solid rgba(120,165,204,.16);
  }
  .tf-fm-brand-mark {
    display:block;
    width:46px;
    height:46px;
    object-fit:cover;
    border:1px solid rgba(96,190,235,.42);
    border-radius:13px;
    background:#071321;
    box-shadow:inset 0 1px rgba(255,255,255,.11),0 5px 16px rgba(0,0,0,.26);
  }
  .tf-fm-brand-caption {
    margin-top:4px;
    color:#6f94b5;
    font-size:6px;
    font-weight:900;
    letter-spacing:.2em;
  }
  #tfCareerNavGroup {
    flex:1 1 auto !important;
    min-height:0 !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    scrollbar-width:none !important;
    gap:5px !important;
    align-items:center !important;
  }
  #tfCareerNavGroup::-webkit-scrollbar { display:none !important; }
  #tfCareerNavGroup > .nav.tf-fm-native-nav {
    gap:5px !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn,
  #tf-fm-rail > button.tf-fm-rail-btn {
    position:relative !important;
    width:60px !important;
    min-width:60px !important;
    max-width:60px !important;
    height:49px !important;
    min-height:49px !important;
    flex:0 0 49px !important;
    display:flex !important;
    flex-direction:column !important;
    align-items:center !important;
    justify-content:center !important;
    gap:3px !important;
    margin:0 auto !important;
    padding:4px 2px !important;
    overflow:visible !important;
    border:1px solid transparent !important;
    border-radius:11px !important;
    background:transparent !important;
    color:#91a9c2 !important;
    font-size:0 !important;
    line-height:0 !important;
    text-align:center !important;
    box-shadow:none !important;
    transition:background .16s ease,border-color .16s ease,color .16s ease,transform .16s ease !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn::before,
  #tf-fm-rail > button.tf-fm-rail-btn::before {
    content:"";
    position:static !important;
    display:block !important;
    flex:0 0 19px;
    width:19px !important;
    height:19px !important;
    min-width:19px;
    min-height:19px;
    margin:0 !important;
    border:0 !important;
    border-radius:0 !important;
    background-color:currentColor;
    background-image:none !important;
    -webkit-mask-repeat:no-repeat;
    mask-repeat:no-repeat;
    -webkit-mask-position:center;
    mask-position:center;
    -webkit-mask-size:contain;
    mask-size:contain;
    font-size:0 !important;
    line-height:0 !important;
    box-shadow:none !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn::after,
  #tf-fm-rail > button.tf-fm-rail-btn::after {
    content:attr(data-tf-label);
    display:block;
    max-width:56px;
    overflow:hidden;
    color:inherit;
    font-family:Arial,sans-serif;
    font-size:7px !important;
    font-weight:800;
    line-height:1.05 !important;
    letter-spacing:0;
    text-overflow:ellipsis;
    white-space:nowrap;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn:hover,
  #tf-fm-rail > button.tf-fm-rail-btn:hover {
    border-color:rgba(95,174,218,.22) !important;
    background:rgba(63,132,177,.13) !important;
    color:#e4f5ff !important;
    transform:translateY(-1px) !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn.active,
  #tf-fm-rail > button.tf-fm-rail-btn.active {
    border-color:rgba(82,185,235,.38) !important;
    background:linear-gradient(145deg,rgba(32,111,160,.38),rgba(17,55,83,.76)) !important;
    color:#f2fbff !important;
    box-shadow:inset 0 0 0 1px rgba(116,207,249,.08),0 5px 15px rgba(0,0,0,.18) !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn.active::after,
  #tf-fm-rail > button.tf-fm-rail-btn.active::after {
    color:#bfeaff !important;
  }
  /* Clean line icons for the real career destinations. */
  #tfCareerNavGroup button[data-page="manager"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='3.5'/%3E%3Cpath d='M5 21c.7-4.1 3-6.2 7-6.2s6.3 2.1 7 6.2'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='8' r='3.5'/%3E%3Cpath d='M5 21c.7-4.1 3-6.2 7-6.2s6.3 2.1 7 6.2'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="save"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 3h13l4 4v14H3V3z'/%3E%3Cpath d='M7 3v7h10V3M7 21v-7h10v7'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 3h13l4 4v14H3V3z'/%3E%3Cpath d='M7 3v7h10V3M7 21v-7h10v7'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="home"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="clubs"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 21V8l9-5 9 5v13M3 11h18M7 21v-6h10v6M8 8h.01M16 8h.01'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 21V8l9-5 9 5v13M3 11h18M7 21v-6h10v6M8 8h.01M16 8h.01'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="squad"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='9' cy='8' r='3'/%3E%3Cpath d='M3 21v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 15a5 5 0 0 1 3 4.5V21'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='9' cy='8' r='3'/%3E%3Cpath d='M3 21v-1a6 6 0 0 1 12 0v1M16 5.2a3 3 0 0 1 0 5.6M18 15a5 5 0 0 1 3 4.5V21'/%3E%3C/svg%3E");
  }
  /* These two destinations were missing masks, so WebView displayed the white ::before square. */
  #tfCareerNavGroup button[data-page="academy"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 9l10-5 10 5-10 5L2 9z'/%3E%3Cpath d='M6 11v4c3.6 2.5 8.4 2.5 12 0v-4'/%3E%3Cpath d='M22 9v5'/%3E%3Cpath d='M21 14h2l-1 2z'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2 9l10-5 10 5-10 5L2 9z'/%3E%3Cpath d='M6 11v4c3.6 2.5 8.4 2.5 12 0v-4'/%3E%3Cpath d='M22 9v5'/%3E%3Cpath d='M21 14h2l-1 2z'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="staff"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='4' y='4' width='16' height='17' rx='2'/%3E%3Cpath d='M9 4V3h6v1'/%3E%3Ccircle cx='12' cy='10' r='2.2'/%3E%3Cpath d='M8 17c.4-2 1.7-3 4-3s3.6 1 4 3'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='4' y='4' width='16' height='17' rx='2'/%3E%3Cpath d='M9 4V3h6v1'/%3E%3Ccircle cx='12' cy='10' r='2.2'/%3E%3Cpath d='M8 17c.4-2 1.7-3 4-3s3.6 1 4 3'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="training"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 9v6M8 6v12M16 6v12M20 9v6M8 12h8'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="inbox"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='16' rx='2'/%3E%3Cpath d='m4 6 8 6 8-6M4 17h4l2 2h4l2-2h4'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='16' rx='2'/%3E%3Cpath d='m4 6 8 6 8-6M4 17h4l2 2h4l2-2h4'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="calendar"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='16' rx='2'/%3E%3Cpath d='M7 3v4M17 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='5' width='18' height='16' rx='2'/%3E%3Cpath d='M7 3v4M17 3v4M3 10h18M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="table"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20V4M4 20h17M8 16v-4h3v4M14 16V7h3v9'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 20V4M4 20h17M8 16v-4h3v4M14 16V7h3v9'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="transfers"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 7h13l-4-4M17 17H4l4 4M20 7l-4-4M4 17l4 4'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7 7h13l-4-4M17 17H4l4 4M20 7l-4-4M4 17l4 4'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="finance"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 7h18v13H3zM3 10h18M7 15h4'/%3E%3Cpath d='M7 4h10M9 2h6'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 7h18v13H3zM3 10h18M7 15h4'/%3E%3Cpath d='M7 4h10M9 2h6'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup button[data-page="tactics"]::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 6h16M4 12h16M4 18h16'/%3E%3Ccircle cx='9' cy='6' r='2' fill='black'/%3E%3Ccircle cx='15' cy='12' r='2' fill='black'/%3E%3Ccircle cx='7' cy='18' r='2' fill='black'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 6h16M4 12h16M4 18h16'/%3E%3Ccircle cx='9' cy='6' r='2' fill='black'/%3E%3Ccircle cx='15' cy='12' r='2' fill='black'/%3E%3Ccircle cx='7' cy='18' r='2' fill='black'/%3E%3C/svg%3E");
  }
  #tfCareerNavGroup .tf-inbox-nav-count {
    position:absolute !important;
    top:2px !important;
    right:5px !important;
    display:grid !important;
    place-items:center !important;
    width:15px !important;
    height:15px !important;
    min-width:15px !important;
    padding:0 !important;
    border:1px solid rgba(255,255,255,.55) !important;
    border-radius:50% !important;
    background:#e65b6c !important;
    color:#fff !important;
    font:800 8px/1 Arial,sans-serif !important;
    box-shadow:0 2px 6px rgba(0,0,0,.26);
  }
  /* Match tools keep their own icon elements; do not generate a second pseudo-icon. */
  #tfNavTactics::before,
  #tfNavHub::before,
  #tfNavMatch::before {
    content:none !important;
    display:none !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button[data-page="tactics"].tf-fm-legacy-tactics-hidden {
    display:none !important;
  }
  #tfNavTactics .tf-tactics-nav-icon {
    display:grid !important;
    place-items:center !important;
    width:19px !important;
    height:19px !important;
    color:currentColor !important;
  }
  #tfNavTactics .tf-tactics-nav-icon svg {
    display:block !important;
    width:19px !important;
    height:19px !important;
    fill:none !important;
    stroke:currentColor !important;
    stroke-width:1.8 !important;
    stroke-linecap:round !important;
    stroke-linejoin:round !important;
  }
  #tfNavTactics::after,
  #tfNavHub::after,
  #tfNavMatch::after {
    content:attr(data-tf-label) !important;
    display:block !important;
    max-width:56px;
    overflow:hidden;
    color:inherit;
    font-family:Arial,sans-serif;
    font-size:7px !important;
    font-weight:800;
    line-height:1.05 !important;
    text-overflow:ellipsis;
    white-space:nowrap;
  }
  #tfNavHub .ico,
  #tfNavMatch .ico {
    display:block !important;
    width:19px;
    height:19px;
    overflow:hidden;
    font-size:0 !important;
    line-height:0 !important;
  }
  #tfNavHub .ico::before,
  #tfNavMatch .ico::before {
    content:"";
    display:block;
    width:19px;
    height:19px;
    background:currentColor;
    -webkit-mask-repeat:no-repeat;
    mask-repeat:no-repeat;
    -webkit-mask-position:center;
    mask-position:center;
    -webkit-mask-size:contain;
    mask-size:contain;
  }
  #tfNavHub .ico::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3v3M5 6l2 2M19 6l-2 2M4 13a8 8 0 1 0 16 0'/%3E%3Cpath d='M12 13l4-3M8 21h8'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12 3v3M5 6l2 2M19 6l-2 2M4 13a8 8 0 1 0 16 0'/%3E%3Cpath d='M12 13l4-3M8 21h8'/%3E%3C/svg%3E");
  }
  #tfNavMatch .ico::before {
    -webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='2.5' y='4' width='19' height='16' rx='1.5'/%3E%3Cpath d='M12 4v16M2.5 12h19M12 9l2 1.5-.8 2.4h-2.4l-.8-2.4z'/%3E%3C/svg%3E");
    mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='2.5' y='4' width='19' height='16' rx='1.5'/%3E%3Cpath d='M12 4v16M2.5 12h19M12 9l2 1.5-.8 2.4h-2.4l-.8-2.4z'/%3E%3C/svg%3E");
  }
  #tfCareerNavSep {
    display:block !important;
    width:42px !important;
    height:1px !important;
    min-height:1px !important;
    flex:0 0 1px !important;
    margin:4px 0 3px !important;
    background:linear-gradient(90deg,transparent,rgba(117,169,207,.42),transparent) !important;
  }
  @media (max-height:520px) {
    #tf-fm-rail { padding-top:6px !important; padding-bottom:7px !important; gap:3px !important; }
    .tf-fm-brand { padding-bottom:5px; margin-bottom:0; }
    .tf-fm-brand-mark { width:34px; height:34px; border-radius:10px; font-size:13px; }
    #tfCareerNavGroup > .nav.tf-fm-native-nav { gap:3px !important; }
    #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn,
    #tf-fm-rail > button.tf-fm-rail-btn {
      height:43px !important;
      min-height:43px !important;
      flex-basis:43px !important;
      gap:2px !important;
      border-radius:9px !important;
    }
    #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn::before,
    #tf-fm-rail > button.tf-fm-rail-btn::before { width:17px !important; height:17px !important; flex-basis:17px; }
    #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn::after,
    #tf-fm-rail > button.tf-fm-rail-btn::after { font-size:6px !important; }
  }


  /* FM-style player dossier tuned for landscape phones */
  @media (orientation: landscape) and (min-width: 720px) {
    #tfPlayerProfileScreen {
      max-width: 1480px;
      padding: 9px 10px 8px;
      border-radius: 12px;
    }
    #tfPlayerProfileScreen .tf-player-profile-toolbar { gap: 7px; margin-bottom: 7px; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar button { min-height: 31px; padding: 6px 10px; font-size: 10px; }
    #tfPlayerProfileScreen .tf-player-profile-kicker { font-size: 8px; }
    #tfPlayerProfileScreen .tf-player-profile-hero {
      grid-template-columns: minmax(128px,.72fr) minmax(0,1.35fr) minmax(168px,.92fr) !important;
      gap: 7px;
      align-items: stretch;
    }
    #tfPlayerProfileScreen .tf-player-dossier,
    #tfPlayerProfileScreen .tf-player-facts,
    #tfPlayerProfileScreen .tf-player-position-card {
      min-width: 0;
      min-height: 0;
      border-radius: 10px;
    }
    #tfPlayerProfileScreen .tf-player-dossier { min-height: 166px; padding: 8px; }
    #tfPlayerProfileScreen .tf-player-dossier-top { gap: 7px; }
    #tfPlayerProfileScreen .tf-player-avatar {
      flex-basis: 54px; width: 54px; height: 64px; border-radius: 8px; font-size: 19px;
    }
    #tfPlayerProfileScreen .tf-player-name {
      margin-bottom: 3px; font-size: clamp(13px,1.45vw,18px); line-height: 1.08;
    }
    #tfPlayerProfileScreen .tf-player-subtitle { font-size: 8px; line-height: 1.3; }
    #tfPlayerProfileScreen .tf-player-source { gap: 4px; margin-top: 5px; padding: 3px 6px; font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-role { gap: 5px; margin-top: 7px; padding-top: 6px; }
    #tfPlayerProfileScreen .tf-player-primary-position { font-size: 13px; }
    #tfPlayerProfileScreen .tf-player-position-caption { font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-facts {
      grid-template-columns: repeat(3,minmax(0,1fr)) !important;
      align-content: stretch; gap: 5px; padding: 6px;
    }
    #tfPlayerProfileScreen .tf-player-fact { min-height: 43px; padding: 5px 6px; border-radius: 7px; }
    #tfPlayerProfileScreen .tf-player-fact strong {
      font-size: clamp(11px,1.25vw,15px); line-height: 1.1;
    }
    #tfPlayerProfileScreen .tf-player-fact span {
      margin-top: 2px; font-size: 6.5px; line-height: 1.15; letter-spacing: .02em;
    }
    #tfPlayerProfileScreen .tf-player-potential { padding: 6px 7px; border-radius: 7px; }
    #tfPlayerProfileScreen .tf-player-potential-head { margin-bottom: 4px; font-size: 8px; }
    #tfPlayerProfileScreen .tf-player-potential-track { height: 5px; }
    #tfPlayerProfileScreen .tf-player-position-card {
      grid-column: auto !important; display: flex; flex-direction: column; padding: 7px;
    }
    #tfPlayerProfileScreen .tf-player-section-kicker { margin-bottom: 5px; font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-pitch {
      flex: 1 1 auto; min-height: 142px; max-height: 174px; border-radius: 6px;
    }
    #tfPlayerProfileScreen .tf-player-position-marker {
      width: 19px; height: 19px; margin: -9.5px 0 0 -9.5px; font-size: 6px;
    }
    #tfPlayerProfileScreen .tf-player-position-marker.is-primary {
      width: 24px; height: 24px; margin: -12px 0 0 -12px; font-size: 7px;
    }
    #tfPlayerProfileScreen .tf-player-position-legend { gap: 3px; margin-top: 5px; }
    #tfPlayerProfileScreen .tf-player-position-legend span { padding: 3px 5px; font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-profile-section-title {
      gap: 7px; margin: 8px 0 6px; font-size: 11px;
    }
    #tfPlayerProfileScreen .tf-player-attribute-groups {
      grid-template-columns: repeat(3,minmax(0,1fr)) !important; gap: 7px;
    }
    #tfPlayerProfileScreen .tf-player-attribute-group {
      min-width: 0; padding: 7px; border-radius: 8px;
    }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 {
      gap: 4px; margin-bottom: 5px; font-size: 8px; letter-spacing: .08em;
    }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 span { font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-attribute-grid {
      grid-template-columns: minmax(0,1fr); gap: 2px;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head {
      display: grid;
      grid-template-columns: minmax(0,1fr) 23px;
      align-items: center;
      gap: 5px;
      min-height: 22px;
      margin: 0;
      padding: 2px 4px;
      border-radius: 4px;
      background: rgba(100,130,165,.08);
      color: #c6d6e7;
      font-size: 8px;
      line-height: 1.1;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head strong {
      display: grid; place-items: center; min-width: 23px; height: 19px; padding: 0;
      border-radius: 4px; background: #245d91; color: #fff;
      font-size: 9px; font-weight: 950; text-align: center;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head strong.is-high { background: #287b58; }
    #tfPlayerProfileScreen .tf-player-attribute-head strong.is-mid { background: #bd8a2c; }
    #tfPlayerProfileScreen .tf-player-attribute-head strong.is-low { background: #a84b35; }
    #tfPlayerProfileScreen .tf-player-profile-footer { gap: 7px; margin-top: 7px; padding-top: 6px; }
    #tfPlayerProfileScreen .tf-player-profile-footer-note { font-size: 7px; line-height: 1.25; }
    #tfPlayerProfileScreen .tf-player-profile-footer button {
      min-height: 29px; padding: 5px 10px; font-size: 8px;
    }
  }
  @media (orientation: landscape) and (max-height: 650px) and (min-width: 720px) {
    #tfPlayerProfileScreen { padding: 6px 7px 5px; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar { margin-bottom: 5px; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar button { min-height: 27px; padding: 4px 8px; }
    #tfPlayerProfileScreen .tf-player-profile-hero {
      grid-template-columns: minmax(118px,.68fr) minmax(0,1.34fr) minmax(158px,.92fr) !important;
      gap: 5px;
    }
    #tfPlayerProfileScreen .tf-player-dossier { min-height: 151px; padding: 6px; }
    #tfPlayerProfileScreen .tf-player-avatar { flex-basis: 48px; width: 48px; height: 57px; font-size: 17px; }
    #tfPlayerProfileScreen .tf-player-name { font-size: clamp(12px,1.25vw,16px); }
    #tfPlayerProfileScreen .tf-player-subtitle { font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-source { padding: 2px 5px; font-size: 6px; }
    #tfPlayerProfileScreen .tf-player-role { margin-top: 5px; padding-top: 5px; }
    #tfPlayerProfileScreen .tf-player-primary-position { font-size: 12px; }
    #tfPlayerProfileScreen .tf-player-facts { gap: 4px; padding: 5px; }
    #tfPlayerProfileScreen .tf-player-fact { min-height: 37px; padding: 4px 5px; }
    #tfPlayerProfileScreen .tf-player-fact strong { font-size: 11px; }
    #tfPlayerProfileScreen .tf-player-fact span { font-size: 6px; }
    #tfPlayerProfileScreen .tf-player-potential { padding: 5px 6px; }
    #tfPlayerProfileScreen .tf-player-potential-head { font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-pitch { min-height: 130px; max-height: 150px; }
    #tfPlayerProfileScreen .tf-player-profile-section-title { margin: 6px 0 5px; font-size: 10px; }
    #tfPlayerProfileScreen .tf-player-attribute-groups { gap: 5px; }
    #tfPlayerProfileScreen .tf-player-attribute-group { padding: 5px; }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 { margin-bottom: 3px; font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-attribute-head { min-height: 19px; font-size: 7px; }
    #tfPlayerProfileScreen .tf-player-attribute-head strong { min-width: 21px; height: 17px; font-size: 8px; }
    #tfPlayerProfileScreen .tf-player-profile-footer { margin-top: 5px; padding-top: 4px; }
    #tfPlayerProfileScreen .tf-player-profile-footer button { min-height: 26px; padding: 4px 8px; }
  }

            /* Second quality pass: scouting signals, clear hierarchy and touch-sized controls. */
              #tfPlayerProfileScreen .tf-player-dossier {
                position:relative;
                background:radial-gradient(circle at 88% 8%,rgba(75,214,178,.2),transparent 38%),
                  linear-gradient(155deg,#1b4761 0%,#102b44 58%,#0b1c2e 100%);
              }
              #tfPlayerProfileScreen .tf-player-avatar {
                border-color:rgba(143,221,231,.72);
                background:radial-gradient(circle at 28% 22%,rgba(255,255,255,.28),transparent 26%),
                  linear-gradient(145deg,#2c9baf 0%,#1c658b 52%,#14324f 100%);
                color:#f4fdff;
                text-shadow:0 2px 9px rgba(0,0,0,.24);
                box-shadow:inset 0 1px 0 rgba(255,255,255,.18),0 8px 20px rgba(0,0,0,.22);
              }
              #tfPlayerProfileScreen .tf-player-role-main { display:flex; flex-direction:column; gap:2px; min-width:0; }
              #tfPlayerProfileScreen .tf-player-group-chip {
                flex:0 0 auto; padding:4px 7px; border:1px solid rgba(112,190,218,.28);
                border-radius:6px; background:rgba(9,24,40,.48); color:#b9e8f4;
                font-size:8px; font-weight:900; white-space:nowrap;
              }
              #tfPlayerProfileScreen .tf-player-contract-fact small {
                display:block; margin-top:3px; font-size:7px; font-weight:850; line-height:1.1;
              }
              #tfPlayerProfileScreen .tf-player-contract-fact small.is-safe { color:#70d5a9; }
              #tfPlayerProfileScreen .tf-player-contract-fact small.is-warning { color:#f0bb70; }
              #tfPlayerProfileScreen .tf-player-contract-fact small.is-neutral { color:#8ca9c1; }
              #tfPlayerProfileScreen .tf-player-insights {
                display:grid; grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) minmax(94px,.48fr);
                align-items:stretch; gap:7px; margin-top:8px;
              }
              #tfPlayerProfileScreen .tf-player-insight-card,
              #tfPlayerProfileScreen .tf-player-insight-summary {
                min-width:0; padding:7px 8px; border:1px solid #28465e; border-radius:8px;
                background:linear-gradient(145deg,#112c43,#0b1d30);
              }
              #tfPlayerProfileScreen .tf-player-insight-card.is-strengths {
                border-color:rgba(60,186,139,.29);
                background:linear-gradient(145deg,rgba(23,75,64,.55),#0b1d30);
              }
              #tfPlayerProfileScreen .tf-player-insight-card.is-growth {
                border-color:rgba(210,160,79,.24);
                background:linear-gradient(145deg,rgba(87,64,35,.28),#0b1d30);
              }
              #tfPlayerProfileScreen .tf-player-insight-heading {
                display:flex; align-items:center; justify-content:space-between; gap:5px;
                margin-bottom:5px; color:#9bbbd0; font-size:7px; font-weight:950; letter-spacing:.09em;
              }
              #tfPlayerProfileScreen .tf-player-insight-heading span { color:#6f91aa; font-size:6px; letter-spacing:.04em; }
              #tfPlayerProfileScreen .tf-player-insight-list { display:flex; flex-wrap:wrap; gap:4px; }
              #tfPlayerProfileScreen .tf-player-insight-pill {
                display:inline-flex; align-items:center; gap:5px; min-width:0; padding:3px 5px;
                border:1px solid rgba(112,153,187,.18); border-radius:5px;
                background:rgba(5,18,31,.46); color:#cad9e8; font-size:7px; font-weight:750;
              }
              #tfPlayerProfileScreen .tf-player-insight-pill b {
                overflow:hidden; font-weight:750; text-overflow:ellipsis; white-space:nowrap;
              }
              #tfPlayerProfileScreen .tf-player-insight-pill strong { color:#f5fbff; font-size:8px; font-weight:950; }
              #tfPlayerProfileScreen .tf-player-insight-pill strong.is-high { color:#73e0b1; }
              #tfPlayerProfileScreen .tf-player-insight-pill strong.is-mid { color:#8ac8f3; }
              #tfPlayerProfileScreen .tf-player-insight-pill strong.is-low { color:#e7b66c; }
              #tfPlayerProfileScreen .tf-player-insight-summary {
                display:flex; flex-direction:column; justify-content:center; align-items:center; text-align:center;
                border-color:rgba(70,167,197,.25);
                background:linear-gradient(145deg,rgba(22,77,105,.42),#0b1d30);
              }
              #tfPlayerProfileScreen .tf-player-insight-summary strong {
                color:#74dfb4; font-size:21px; font-weight:950; line-height:1;
              }
              #tfPlayerProfileScreen .tf-player-insight-summary span {
                margin-top:4px; color:#a6bfd1; font-size:7px; font-weight:850;
              }
              #tfPlayerProfileScreen .tf-player-insight-summary small { margin-top:3px; color:#7194ad; font-size:6px; }
              #tfPlayerProfileScreen .tf-player-attribute-group h3 {
                padding-bottom:5px; border-bottom:1px solid rgba(113,158,190,.16);
              }
              #tfPlayerProfileScreen .tf-player-group-average {
                display:inline-flex; align-items:baseline; gap:2px; padding:2px 5px;
                border-radius:5px; background:rgba(50,119,150,.15);
                color:#bce9f5; font-size:10px; font-weight:950; letter-spacing:0;
              }
              #tfPlayerProfileScreen .tf-player-group-average.is-high { background:rgba(42,151,108,.18); color:#75e0b5; }
              #tfPlayerProfileScreen .tf-player-group-average.is-mid { background:rgba(54,128,177,.18); color:#8bcdf4; }
              #tfPlayerProfileScreen .tf-player-group-average.is-low { background:rgba(187,130,54,.17); color:#edbd72; }
              #tfPlayerProfileScreen .tf-player-group-average small { color:inherit; font-size:6px; font-weight:800; }
              #tfPlayerProfileScreen .tf-player-attribute-head strong.is-high { color:#79e3b5; }
              #tfPlayerProfileScreen .tf-player-attribute-head strong.is-mid { color:#93ceef; }
              #tfPlayerProfileScreen .tf-player-attribute-head strong.is-low { color:#edbd75; }
              #tfPlayerProfileScreen .tf-player-attribute-track { height:3px; margin-top:2px; background:rgba(83,116,146,.22); }
              #tfPlayerProfileScreen .tf-player-attribute-fill { min-width:3px; }
              #tfPlayerProfileScreen .tf-player-attribute-fill.is-high { background:#44d49a; }
              #tfPlayerProfileScreen .tf-player-attribute-fill.is-mid { background:#54a9df; }
              #tfPlayerProfileScreen .tf-player-attribute-fill.is-low { background:#dda34e; }
              @media (orientation:landscape) and (min-width:720px) {
                #tfPlayerProfileScreen .tf-player-profile-toolbar button {
                  min-height:34px; border-color:rgba(104,171,211,.45);
                  background:linear-gradient(110deg,#1b5270,#17364f);
                  box-shadow:inset 0 1px 0 rgba(255,255,255,.07);
                }
                #tfPlayerProfileScreen .tf-player-dossier { min-height:172px; }
                #tfPlayerProfileScreen .tf-player-name { font-size:clamp(14px,1.6vw,20px); }
                #tfPlayerProfileScreen .tf-player-position-card { border-color:rgba(92,178,151,.32); }
                #tfPlayerProfileScreen .tf-player-insight-card,
                #tfPlayerProfileScreen .tf-player-insight-summary { min-height:46px; }
                #tfPlayerProfileScreen .tf-player-attribute-group h3 { font-size:8px; }
                #tfPlayerProfileScreen .tf-player-attribute-head { min-height:22px; padding:2px 5px; font-size:8px; }
                #tfPlayerProfileScreen .tf-player-attribute-head strong { font-size:9px; }
              }
              @media (orientation:landscape) and (max-height:650px) and (min-width:720px) {
                #tfPlayerProfileScreen .tf-player-insights {
                  grid-template-columns:minmax(0,1.1fr) minmax(0,1fr) minmax(86px,.4fr);
                  gap:5px; margin-top:6px;
                }
                #tfPlayerProfileScreen .tf-player-insight-card,
                #tfPlayerProfileScreen .tf-player-insight-summary { padding:5px 6px; }
                #tfPlayerProfileScreen .tf-player-insight-heading { margin-bottom:3px; font-size:6px; }
                #tfPlayerProfileScreen .tf-player-insight-pill { padding:2px 4px; font-size:6px; }
                #tfPlayerProfileScreen .tf-player-insight-summary strong { font-size:18px; }
                #tfPlayerProfileScreen .tf-player-profile-section-title { margin:7px 0 5px; }
                #tfPlayerProfileScreen .tf-player-attribute-groups { gap:6px; }
                #tfPlayerProfileScreen .tf-player-attribute-group { padding:6px; }
                #tfPlayerProfileScreen .tf-player-attribute-head { min-height:19px; font-size:7px; }
              }
              @media (max-width:719px) {
                #tfPlayerProfileScreen .tf-player-insights { grid-template-columns:1fr 1fr; }
                #tfPlayerProfileScreen .tf-player-insight-summary { grid-column:1 / -1; min-height:58px; }
              }            /* Match-first overview: exactly two aligned panels, no metrics or extra dashboard cards. */
  #page-home .tf-overview-dashboard {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
    align-items:stretch !important;
    gap:12px !important;
    min-height:390px !important;
    margin:0 !important;
    padding:12px !important;
    border:1px solid #34536f !important;
    border-radius:15px !important;
    background:linear-gradient(140deg,#102b43 0%,#142c45 55%,#0b1c2f 100%) !important;
  }
  #page-home .tf-overview-match-card {
    display:flex !important;
    flex-direction:column !important;
    justify-content:space-between !important;
    min-width:0 !important;
    min-height:360px !important;
    padding:17px !important;
    border:1px solid #365a77 !important;
    border-radius:12px !important;
    background:radial-gradient(circle at 12% 0%,rgba(54,130,171,.2),transparent 42%),linear-gradient(150deg,#10283e,#0b1b2d) !important;
  }
  #page-home .tf-match-panel-header {
    display:flex !important;
    align-items:flex-start !important;
    justify-content:space-between !important;
    gap:10px !important;
    width:100% !important;
    margin:0 0 15px !important;
  }
  #page-home .tf-match-kicker { display:block !important; margin:0 0 5px !important; color:#75cbb8 !important; font-size:8px !important; font-weight:950 !important; letter-spacing:.15em !important; }
  #page-home .tf-match-panel-header h2 { margin:0 !important; color:#f0f6ff !important; font-size:clamp(18px,2vw,25px) !important; line-height:1.15 !important; font-weight:900 !important; }
  #page-home .tf-match-next-button {
    display:inline-flex !important; flex:0 0 auto !important; align-items:center !important; justify-content:center !important;
    min-height:32px !important; max-width:46% !important; margin:0 !important; padding:6px 10px !important;
    border:1px solid #456987 !important; border-radius:8px !important; background:linear-gradient(140deg,#254762,#1a354e) !important;
    color:#e7f2ff !important; font-size:9px !important; font-weight:900 !important; line-height:1.2 !important;
    white-space:normal !important; box-shadow:0 4px 10px rgba(0,0,0,.15) !important;
  }
  #page-home .tf-match-next-button:disabled { opacity:.68 !important; cursor:default !important; }
  #page-home .tf-match-next-button[hidden] { display:none !important; }
  #page-home .tf-next-match-content { display:flex !important; flex:1 1 auto !important; flex-direction:column !important; justify-content:center !important; min-width:0 !important; min-height:0 !important; }
  #page-home .tf-next-match-meta { display:flex !important; align-items:center !important; justify-content:center !important; flex-wrap:wrap !important; gap:7px !important; margin:0 0 18px !important; }
  #page-home .tf-next-match-meta span { padding:5px 8px !important; border:1px solid rgba(98,151,190,.25) !important; border-radius:20px !important; background:rgba(22,51,75,.72) !important; color:#c8daea !important; font-size:9px !important; font-weight:850 !important; line-height:1.2 !important; }
  #page-home .tf-next-match-meta .tf-match-countdown { border-color:rgba(71,195,151,.32) !important; background:rgba(39,112,89,.18) !important; color:#8ee2bb !important; }
  #page-home .tf-fixture-teams { display:grid !important; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important; align-items:center !important; gap:8px !important; width:100% !important; }
  #page-home .tf-fixture-team { display:flex !important; flex-direction:column !important; align-items:center !important; justify-content:center !important; min-width:0 !important; min-height:142px !important; padding:12px 8px !important; border:1px solid rgba(87,139,176,.25) !important; border-radius:10px !important; background:linear-gradient(145deg,rgba(26,60,86,.74),rgba(12,31,49,.92)) !important; text-align:center !important; }
  #page-home .tf-fixture-team.is-away { background:linear-gradient(145deg,rgba(25,65,66,.64),rgba(12,31,49,.92)) !important; }
  #page-home .tf-team-side { color:#7f9db8 !important; font-size:7px !important; font-weight:950 !important; letter-spacing:.12em !important; }
  #page-home .tf-team-mark { display:flex !important; align-items:center !important; justify-content:center !important; width:56px !important; height:56px !important; margin:9px 0 !important; border:1px solid rgba(125,190,224,.35) !important; border-radius:50% !important; background:linear-gradient(145deg,#285b7a,#173750) !important; color:#f0f8ff !important; font-size:15px !important; font-weight:950 !important; box-shadow:0 5px 14px rgba(0,0,0,.2) !important; }
  #page-home .tf-fixture-team.is-away .tf-team-mark { border-color:rgba(107,201,164,.32) !important; background:linear-gradient(145deg,#2b7666,#174638) !important; }
  #page-home .tf-fixture-team strong { display:block !important; max-width:100% !important; color:#edf5ff !important; font-size:clamp(11px,1.25vw,16px) !important; font-weight:900 !important; line-height:1.2 !important; overflow-wrap:anywhere !important; }
  #page-home .tf-fixture-versus { color:#8baac4 !important; font-size:12px !important; font-weight:950 !important; letter-spacing:.08em !important; }
  #page-home .tf-next-match-venue { display:flex !important; flex-direction:column !important; align-items:center !important; gap:3px !important; margin:15px 0 0 !important; padding:10px !important; border:1px solid rgba(91,140,175,.22) !important; border-radius:8px !important; background:rgba(7,22,36,.48) !important; text-align:center !important; }
  #page-home .tf-venue-label { color:#7594ad !important; font-size:7px !important; font-weight:950 !important; letter-spacing:.12em !important; }
  #page-home .tf-next-match-venue strong { color:#dceaf7 !important; font-size:10px !important; font-weight:850 !important; }
  #page-home .tf-next-match-venue small { color:#88a2ba !important; font-size:8px !important; }
  #page-home .tf-next-match-empty { display:flex !important; align-items:center !important; justify-content:center !important; flex:1 1 auto !important; min-height:150px !important; padding:18px !important; border:1px dashed rgba(102,144,177,.28) !important; border-radius:10px !important; color:#8da7c0 !important; font-size:11px !important; text-align:center !important; }
  #page-home .tf-match-time-controls { display:none !important; }
  #page-home .tf-world-news-sidebar { display:flex !important; flex-direction:column !important; width:100% !important; height:100% !important; min-width:0 !important; min-height:360px !important; margin:0 !important; padding:13px !important; border-radius:12px !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-header { display:flex !important; flex:0 0 auto !important; align-items:center !important; justify-content:space-between !important; gap:7px !important; margin:0 0 10px !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-header h2 { font-size:clamp(16px,1.7vw,21px) !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-grid { display:flex !important; flex:1 1 auto !important; flex-direction:column !important; gap:8px !important; min-height:0 !important; overflow:hidden !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-lead { flex:0 0 42% !important; min-height:112px !important; padding:10px !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-list { display:grid !important; flex:1 1 auto !important; grid-template-columns:minmax(0,1fr) !important; align-content:start !important; min-height:0 !important; overflow-y:auto !important; overscroll-behavior:contain !important; gap:6px !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-item { padding:7px 9px !important; }
  #page-home .tf-world-news-sidebar .tf-world-news-item p { -webkit-line-clamp:2 !important; }
  @media (orientation:landscape) and (min-width:600px) {
    #page-home .tf-overview-dashboard { grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important; min-height:390px !important; gap:12px !important; }
    #page-home .tf-overview-match-card, #page-home .tf-world-news-sidebar { min-height:360px !important; }
  }
  @media (max-width:599px) and (orientation:portrait) {
    #page-home .tf-overview-dashboard { grid-template-columns:minmax(0,1fr) !important; min-height:0 !important; }
    #page-home .tf-overview-match-card, #page-home .tf-world-news-sidebar { min-height:320px !important; }
  }
  @media (orientation:landscape) and (max-height:520px) {
    #page-home .tf-overview-dashboard {
      min-height:0 !important; gap:7px !important; padding:7px !important;
    }
    #page-home .tf-overview-match-card,
    #page-home .tf-world-news-sidebar { min-height:0 !important; padding:8px !important; }
    #page-home .tf-overview-match-card { justify-content:flex-start !important; }
    #page-home .tf-match-panel-header {
      align-items:center !important; margin-bottom:7px !important;
    }
    #page-home .tf-match-panel-header h2 { font-size:15px !important; }
    #page-home .tf-match-kicker { font-size:7px !important; margin-bottom:3px !important; }
    #page-home .tf-match-next-button {
      min-height:27px !important; padding:4px 7px !important; font-size:8px !important;
    }
    #page-home .tf-next-match-content { justify-content:flex-start !important; }
    #page-home .tf-next-match-meta { gap:5px !important; margin-bottom:7px !important; }
    #page-home .tf-next-match-meta span { padding:3px 6px !important; font-size:8px !important; }
    #page-home .tf-fixture-teams { gap:5px !important; }
    #page-home .tf-fixture-team { min-height:86px !important; padding:5px 4px !important; }
    #page-home .tf-team-mark {
      width:34px !important; height:34px !important; margin:4px 0 !important; font-size:11px !important;
    }
    #page-home .tf-fixture-team strong { font-size:10px !important; }
    #page-home .tf-fixture-versus { font-size:10px !important; }
    #page-home .tf-next-match-venue {
      gap:2px !important; margin-top:7px !important; padding:5px !important;
    }
    #page-home .tf-next-match-venue strong { font-size:9px !important; }
    #page-home .tf-world-news-sidebar .tf-world-news-header { margin-bottom:5px !important; }
    #page-home .tf-world-news-sidebar .tf-world-news-grid { gap:5px !important; }
    #page-home .tf-world-news-sidebar .tf-world-news-lead { min-height:78px !important; }
  }



  /* Single-line broadcast HUD: collapse the empty title strip and keep every live control reachable. */
  #tf-career-match-modal.tf-live-mode .tf-cm-box {
    position:relative !important;
  }
  #tf-career-match-modal.tf-live-mode .tf-cm-topbar {
    position:relative !important;
    display:block !important;
    width:100% !important;
    height:0 !important;
    min-height:0 !important;
    flex:0 0 0 !important;
    margin:0 !important;
    padding:0 !important;
    overflow:visible !important;
    border:0 !important;
    border-radius:0 !important;
    background:transparent !important;
    box-shadow:none !important;
    z-index:40 !important;
  }
  #tf-career-match-modal.tf-live-mode .tf-cm-title-wrap {
    display:none !important;
  }
  #tf-career-match-modal.tf-live-mode .tf-cm-actions {
    position:absolute !important;
    top:3px !important;
    right:6px !important;
    display:flex !important;
    flex-wrap:nowrap !important;
    align-items:center !important;
    gap:3px !important;
    margin:0 !important;
    z-index:42 !important;
  }
  #tf-career-match-modal.tf-live-mode .tf-cm-actions button {
    min-height:19px !important;
    padding:2px 5px !important;
    border-radius:4px !important;
    font-size:8px !important;
    line-height:1 !important;
    white-space:nowrap !important;
  }
  #tf-live-stage .tf-cm-bar {
    display:flex !important;
    flex-wrap:nowrap !important;
    align-items:center !important;
    min-height:24px !important;
    margin:0 0 3px !important;
    padding:1px 150px 1px 4px !important;
    gap:3px !important;
    border:0 !important;
    border-radius:5px !important;
    background:linear-gradient(90deg,#32146d 0%,#411b78 55%,#25124a 100%) !important;
    box-shadow:none !important;
    overflow:hidden !important;
  }
  #tf-live-stage .tf-cm-bar > button {
    flex:0 0 auto !important;
    min-width:0 !important;
    min-height:19px !important;
    padding:2px 5px !important;
    border-radius:4px !important;
    font-size:8px !important;
    line-height:1 !important;
    white-space:nowrap !important;
  }
  #tf-live-stage .tf-cm-score {
    display:flex !important;
    order:2 !important;
    flex:1 1 auto !important;
    min-width:0 !important;
    max-width:none !important;
    align-items:center !important;
    justify-content:flex-start !important;
    gap:3px !important;
    padding:1px 5px !important;
    border-radius:4px !important;
    font-size:9px !important;
    line-height:1 !important;
    white-space:nowrap !important;
    overflow:hidden !important;
  }
  #tf-live-stage .tf-cm-score span {
    min-width:0 !important;
    white-space:nowrap !important;
  }
  #tf-live-stage #tfLiveHome,
  #tf-live-stage #tfLiveAway {
    max-width:clamp(34px,10vw,96px) !important;
    overflow:hidden !important;
    text-overflow:ellipsis !important;
    font-size:9px !important;
  }
  #tf-live-stage #tfLiveScore,
  #tf-live-stage #tfLiveMin { flex:0 0 auto !important; }
  /* Keep pause and speed controls before the flexible score row on narrow screens. */
  #tf-live-stage #tfCmToggle { order:0 !important; min-width:38px !important; }
  #tf-live-stage #tfCmSpeed { order:1 !important; }
  #tf-live-stage .tf-cm-score { order:2 !important; }
  #tf-live-stage #tfCmSpeed {
    min-width:38px !important;
    min-height:23px !important;
    padding:4px 8px !important;
    border:1px solid rgba(242,204,120,.78) !important;
    border-radius:6px !important;
    background:linear-gradient(180deg,#795026,#4c2b1d) !important;
    color:#fff5d8 !important;
    font-size:10px !important;
    font-weight:950 !important;
    letter-spacing:.02em !important;
    box-shadow:0 1px 5px rgba(0,0,0,.24) !important;
  }
  #tf-live-stage #tfCmSpeed:active { transform:scale(.96); }
  #tf-live-stage #tfCmSpeed:focus-visible {
    outline:2px solid #f4d18c !important;
    outline-offset:2px !important;
  }
  #tf-live-stage .tf-cm-status {
    order:3 !important;
    flex:0 0 auto !important;
    min-width:0 !important;
    max-width:86px !important;
    margin-left:3px !important;
    overflow:hidden !important;
    text-overflow:ellipsis !important;
    font-size:7px !important;
    line-height:1 !important;
    white-space:nowrap !important;
    text-align:right !important;
  }

  /* Independent match columns: the pitch never participates in the right-panel scroll. */
  #tf-live-stage .tf-live-scroll-area {
    display:flex !important;
    flex:1 1 0 !important;
    flex-direction:column !important;
    min-width:0 !important;
    min-height:0 !important;
    width:100% !important;
    overflow-y:auto !important;
    overflow-x:hidden !important;
    overscroll-behavior:contain !important;
  }
  #tf-live-stage .tf-live-pitch-column {
    display:flex !important;
    flex:0 0 auto !important;
    align-items:center !important;
    justify-content:center !important;
    min-width:0 !important;
    width:100% !important;
    overflow:hidden !important;
  }
  #tf-live-stage .tf-live-pitch-column #tfCareerCanvas {
    display:block !important;
    width:auto!important;
    max-width:100%!important;
    height:auto!important;
    object-fit:contain!important;
    object-position:center!important;
    max-height:100%!important;
    aspect-ratio:21 / 10!important;
  }
  #tf-live-stage .tf-live-side-panel {
    display:flex !important;
    flex:0 0 auto !important;
    flex-direction:column !important;
    gap:6px !important;
    min-width:0 !important;
    width:100% !important;
    min-height:0 !important;
    overflow:visible !important;
  }
  #tf-live-stage .tf-live-side-panel > * {
    min-width:0 !important;
    flex:0 0 auto !important;
  }

  /* Landscape: lock the pitch in the left column; only the right column scrolls. */
  @media (orientation:landscape) and (min-width:800px) and (min-height:360px) {
    #tf-live-stage .tf-live-scroll-area {
      display:grid !important;
      grid-template-columns:minmax(0,1.9fr) minmax(300px,1fr) !important;
      grid-template-rows:minmax(0,1fr) !important;
      align-items:stretch !important;
      align-content:stretch !important;
      gap:0 9px !important;
      height:100% !important;
      min-height:0 !important;
      overflow:hidden !important;
    }
    #tf-live-stage .tf-live-pitch-column {
      grid-column:1 !important;
      grid-row:1 !important;
      align-self:stretch !important;
      min-height:0 !important;
      height:100% !important;
      padding:2px !important;
    }
    #tf-live-stage .tf-live-pitch-column #tfCareerCanvas {
      width:100% !important;
      height:100% !important;
      max-height:100% !important;
      max-width:100% !important;
    }
    #tf-live-stage .tf-live-side-panel {
      grid-column:2 !important;
      grid-row:1 !important;
      align-self:stretch !important;
      height:100% !important;
      max-height:100% !important;
      min-height:0 !important;
      padding:0 4px 8px 0 !important;
      overflow-x:hidden !important;
      overflow-y:auto !important;
      overscroll-behavior:contain !important;
      scrollbar-width:thin !important;
    }
    #tf-live-stage .tf-live-side-panel::-webkit-scrollbar {
      width:5px !important;
    }
    #tf-live-stage .tf-live-side-panel::-webkit-scrollbar-thumb {
      background:rgba(105,157,190,.45) !important;
      border-radius:6px !important;
    }
    #tf-live-stage #tfSelectedPlayerInfo {
      margin:0 !important;
    }
    #tf-live-stage #tfLiveControlDrawer {
      margin:0 !important;
    }
    #tf-live-stage #tfLiveStats {
      display:grid !important;
      grid-template-columns:repeat(2,minmax(0,1fr)) !important;
      align-items:center !important;
      gap:5px !important;
      min-width:0 !important;
      margin:0 !important;
      padding:7px 8px !important;
    }
    #tf-live-stage #tfLiveStats span {
      min-width:0 !important;
      font-size:10px !important;
      line-height:1.25 !important;
      white-space:nowrap !important;
    }
    #tf-live-stage #tfLiveLog {
      min-width:0 !important;
      max-height:180px !important;
      margin:0 !important;
      overflow-y:auto !important;
      overscroll-behavior:contain !important;
    }
  }

  /* Short landscape screens retain both columns without allowing the pitch to scroll. */
  @media (orientation:landscape) and (min-width:800px) and (max-height:520px) {
    #tf-live-stage .tf-live-pitch-column #tfCareerCanvas {
      max-height:100% !important;
    }
    #tf-live-stage .tf-live-side-panel {
      gap:5px !important;
    }
    #tf-live-stage #tfLiveLog {
      max-height:130px !important;
    }
    #tf-career-match-modal.tf-live-mode .tf-cm-actions {
      top:2px !important;
      right:4px !important;
      gap:2px !important;
    }
    #tf-career-match-modal.tf-live-mode .tf-cm-actions button {
      min-height:17px !important;
      padding:1px 4px !important;
      font-size:7px !important;
    }
    #tf-live-stage .tf-cm-bar {
      min-height:21px !important;
      margin-bottom:2px !important;
      padding:1px 142px 1px 3px !important;
      gap:2px !important;
    }
    #tf-live-stage .tf-cm-bar > button {
      min-height:17px !important;
      padding:1px 4px !important;
      font-size:7px !important;
    }
    #tf-live-stage .tf-cm-score {
      gap:2px !important;
      padding:1px 4px !important;
      font-size:8px !important;
    }
    #tf-live-stage #tfLiveHome,
    #tf-live-stage #tfLiveAway { font-size:8px !important; }
    #tf-live-stage .tf-cm-status { font-size:6px !important; }
  }
  /* Phone landscape: pitch and controls remain visible side by side. */
  @media (orientation:landscape) and (max-width:799px) {
    #tf-career-match-modal.tf-live-mode .tf-cm-actions { right:3px !important; gap:2px !important; }
    #tf-career-match-modal.tf-live-mode .tf-cm-actions button { min-height:19px !important; padding:2px 5px !important; font-size:8px !important; }
    #tf-live-stage { position:relative !important; min-height:0 !important; overflow:hidden !important; }
    #tf-live-stage .tf-cm-bar { min-height:27px !important; padding-right:148px !important; gap:3px !important; }
    #tf-live-stage .tf-live-scroll-area {
      display:grid !important; grid-template-columns:minmax(0,1.25fr) minmax(168px,.9fr) !important;
      grid-template-rows:minmax(0,1fr) !important; align-items:stretch !important; gap:0 6px !important;
      width:100% !important; height:100% !important; min-height:0 !important; overflow:hidden !important;
    }
    #tf-live-stage .tf-live-pitch-column {
      position:relative !important; grid-column:1 !important; grid-row:1 !important; display:flex !important;
      flex-direction:column !important; align-self:stretch !important; justify-content:center !important;
      height:100% !important; min-height:0 !important; padding:17px 3px !important; border-radius:9px !important;
      background:linear-gradient(180deg,#172c3c 0%,#102b3c 18%,#0d4b39 19%,#0d4b39 81%,#102b3c 82%,#172c3c 100%) !important;
      box-shadow:inset 0 0 0 1px rgba(151,190,209,.25),0 5px 16px rgba(0,0,0,.24) !important; overflow:hidden !important;
    }
    #tf-live-stage .tf-live-pitch-column::before,#tf-live-stage .tf-live-pitch-column::after {
      position:absolute !important; left:3px !important; right:3px !important; height:13px !important;
      display:flex !important; align-items:center !important; justify-content:center !important;
      color:#d5e4ed !important; font-size:6px !important; font-weight:900 !important; letter-spacing:.16em !important;
      text-shadow:0 1px 2px #07111b !important; background-color:#20394b !important;
      background-image:radial-gradient(circle,rgba(218,235,246,.8) 0 1px,transparent 1.4px),linear-gradient(90deg,#20394b,#35536a,#20394b) !important;
      background-size:7px 6px,100% 100% !important; border:1px solid rgba(164,196,216,.2) !important;
      border-radius:4px !important; z-index:2 !important; pointer-events:none !important;
    }
    #tf-live-stage .tf-live-pitch-column::before { content:"ТРИБУНЫ · HOME END" !important; top:2px !important; }
    #tf-live-stage .tf-live-pitch-column::after { content:"СТАДИОН · SUPPORTERS" !important; bottom:2px !important; }
    #tf-live-stage .tf-live-pitch-column #tfCareerCanvas {
      position:relative !important; z-index:1 !important; display:block !important; flex:0 1 auto !important;
      width:100% !important; height:auto !important; max-width:100% !important; max-height:100% !important;
      aspect-ratio:2.1 / 1 !important; object-fit:contain !important;
    }
    #tf-live-stage .tf-live-side-panel {
      grid-column:2 !important; grid-row:1 !important; align-self:stretch !important; width:100% !important;
      height:100% !important; max-height:100% !important; min-height:0 !important; padding:0 3px 7px 0 !important;
      gap:5px !important; overflow-x:hidden !important; overflow-y:auto !important; overscroll-behavior:contain !important;
      scrollbar-width:thin !important;
    }
    #tf-live-stage .tf-live-side-panel > * { min-width:0 !important; }
    #tf-live-stage #tfLiveBench,#tf-live-stage #tfSelectedPlayerInfo,#tf-live-stage #tfLiveControlDrawer { margin:0 !important; }
    #tf-live-stage #tfLiveStats { display:grid !important; grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:4px !important; margin:0 !important; padding:6px !important; }
    #tf-live-stage #tfLiveStats span { min-width:0 !important; font-size:9px !important; line-height:1.2 !important; }
    #tf-live-stage #tfLiveLog { max-height:76px !important; margin:0 !important; overflow-y:auto !important; }
  }
  #tf-live-stage .tf-live-bench { padding:6px 7px !important; border:1px solid rgba(107,158,190,.28) !important; border-radius:7px !important; background:linear-gradient(115deg,#102b40,#0c1c2d) !important; }
  #tf-live-stage .tf-live-bench-title { margin-bottom:5px !important; color:#83a9c5 !important; font-size:8px !important; font-weight:950 !important; letter-spacing:.12em !important; }
  #tf-live-stage .tf-live-bench-list { display:flex !important; flex-wrap:wrap !important; gap:4px !important; }
  #tf-live-stage .tf-live-bench-player { padding:3px 5px !important; border:1px solid rgba(104,160,192,.24) !important; border-radius:5px !important; background:#172f43 !important; color:#d5e7f5 !important; font-size:8px !important; font-weight:800 !important; }
  #tf-live-stage .tf-live-bench-empty { color:#8ca7bb !important; font-size:8px !important; }
  /* Broadcast-style 2D match: full pitch, compact scoreboard, no visible substitute bench. */
  #tf-live-stage .tf-cm-bar {
    display:flex !important;
    flex:0 0 auto !important;
    flex-wrap:nowrap !important;
    align-items:center !important;
    justify-content:space-between !important;
    gap:6px !important;
    min-height:36px !important;
    margin:0 !important;
    padding:4px 8px !important;
    border:0 !important;
    border-bottom:1px solid rgba(215,198,255,.22) !important;
    border-radius:0 !important;
    background:linear-gradient(100deg,#241044 0%,#3b1765 48%,#17143b 100%) !important;
    box-shadow:0 3px 12px rgba(0,0,0,.24) !important;
    overflow:hidden !important;
  }
  #tf-live-stage .tf-cm-bar > button {
    flex:0 0 auto !important;
    min-width:34px !important;
    min-height:26px !important;
    padding:4px 8px !important;
    border:1px solid rgba(221,210,255,.22) !important;
    border-radius:5px !important;
    background:rgba(9,12,30,.76) !important;
    color:#f8f6ff !important;
    font-size:9px !important;
    font-weight:900 !important;
    line-height:1 !important;
  }
  #tf-live-stage .tf-cm-score {
    display:flex !important;
    flex:1 1 auto !important;
    align-items:center !important;
    justify-content:center !important;
    gap:clamp(4px,1.2vw,14px) !important;
    min-width:0 !important;
    margin:0 !important;
    padding:2px 8px !important;
    border:1px solid rgba(230,220,255,.16) !important;
    border-radius:5px !important;
    background:rgba(7,10,25,.66) !important;
    color:#fff !important;
    white-space:nowrap !important;
    overflow:hidden !important;
  }
  #tf-live-stage #tfLiveHome,
  #tf-live-stage #tfLiveAway {
    display:inline-block !important;
    flex:1 1 0 !important;
    min-width:0 !important;
    max-width:38% !important;
    padding:3px 6px !important;
    border-radius:3px !important;
    font-size:clamp(8px,1.15vw,12px) !important;
    font-weight:950 !important;
    line-height:1.05 !important;
    text-overflow:ellipsis !important;
    overflow:hidden !important;
  }
  #tf-live-stage #tfLiveHome { text-align:right !important; }
  #tf-live-stage #tfLiveAway { text-align:left !important; }
  #tf-live-stage #tfLiveScore {
    flex:0 0 auto !important;
    color:#fff !important;
    font-size:clamp(14px,2vw,19px) !important;
    font-weight:1000 !important;
    letter-spacing:.04em !important;
  }
  #tf-live-stage #tfLiveMin {
    flex:0 0 auto !important;
    margin:0 !important;
    padding-left:7px !important;
    border-left:1px solid rgba(255,255,255,.22) !important;
    color:#f4eaff !important;
    font-size:clamp(9px,1.2vw,12px) !important;
    font-weight:900 !important;
  }
  #tf-live-stage .tf-cm-status {
    flex:0 0 auto !important;
    max-width:95px !important;
    margin:0 !important;
    color:#d5c9f0 !important;
    font-size:8px !important;
    white-space:nowrap !important;
  }
  #tf-live-stage .tf-live-scroll-area {
    position:relative !important;
    display:block !important;
    flex:1 1 0 !important;
    width:100% !important;
    height:100% !important;
    min-width:0 !important;
    min-height:0 !important;
    overflow:hidden !important;
    background:#718e61 !important;
    isolation:isolate !important;
  }
  #tf-live-stage .tf-live-pitch-column {
    position:absolute !important;
    inset:0 !important;
    display:flex !important;
    align-items:center !important;
    justify-content:center !important;
    width:100% !important;
    height:100% !important;
    min-height:0 !important;
    padding:0 !important;
    overflow:hidden !important;
    border:0 !important;
    border-radius:0 !important;
    background:linear-gradient(180deg,#7ea96b 0%,#6e9c5e 100%) !important;
    box-shadow:none !important;
  }
  #tf-live-stage .tf-live-pitch-column::before,
  #tf-live-stage .tf-live-pitch-column::after {
    content:"" !important;
    position:absolute !important;
    top:0 !important;
    bottom:0 !important;
    left:0 !important;
    right:auto !important;
    width:clamp(8px,1.5vw,18px) !important;
    height:auto !important;
    z-index:2 !important;
    border:0 !important;
    border-radius:0 !important;
    pointer-events:none !important;
    background-color:#526c70 !important;
    background-image:repeating-linear-gradient(180deg,rgba(230,239,236,.18) 0 2px,transparent 2px 38px),linear-gradient(90deg,#263d48,#82969a,#263d48) !important;
    opacity:.86 !important;
  }
  #tf-live-stage .tf-live-pitch-column::after { left:auto !important; right:0 !important; }
  #tf-live-stage .tf-live-pitch-column #tfCareerCanvas {
    position:relative !important;
    z-index:1 !important;
    display:block !important;
    flex:1 1 auto !important;
    width:100% !important;
    height:100% !important;
    max-width:100% !important;
    max-height:100% !important;
    aspect-ratio:21 / 10 !important;
    object-fit:fill !important;
    object-position:center !important;
    border:0 !important;
    border-radius:0 !important;
  }
  /* Substitutes are available only in the substitution controls, never as a pitch-side bench. */
  #tf-live-stage #tfLiveBench { display:none !important; }
  #tf-live-stage .tf-live-side-panel {
    position:absolute !important;
    z-index:5 !important;
    top:clamp(5px,1vw,10px) !important;
    right:clamp(5px,1vw,12px) !important;
    bottom:auto !important;
    display:flex !important;
    flex-direction:column !important;
    gap:4px !important;
    width:clamp(145px,21vw,210px) !important;
    max-width:31% !important;
    max-height:48% !important;
    min-height:0 !important;
    padding:5px !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    border:1px solid rgba(224,239,247,.22) !important;
    border-radius:7px !important;
    background:rgba(7,18,29,.76) !important;
    box-shadow:0 4px 18px rgba(0,0,0,.22) !important;
    backdrop-filter:blur(5px) !important;
    scrollbar-width:thin !important;
  }
  #tf-live-stage .tf-live-side-panel > * {
    min-width:0 !important;
    flex:0 0 auto !important;
  }
  #tf-live-stage #tfSelectedPlayerInfo,
  #tf-live-stage #tfLiveControlDrawer {
    margin:0 !important;
  }
  #tf-live-stage #tfSelectedPlayerInfo {
    padding:5px 6px !important;
    font-size:8px !important;
    line-height:1.2 !important;
  }
  #tf-live-stage #tfLiveStats {
    position:absolute !important;
    z-index:6 !important;
    left:0 !important;
    right:0 !important;
    bottom:0 !important;
    display:flex !important;
    flex-direction:column !important;
    gap:4px !important;
    width:100% !important;
    margin:0 !important;
    padding:5px clamp(8px,1.6vw,18px) 6px !important;
    border:0 !important;
    border-top:1px solid rgba(255,255,255,.24) !important;
    border-radius:0 !important;
    background:linear-gradient(180deg,rgba(17,19,43,.83),rgba(12,13,35,.96)) !important;
    box-shadow:0 -3px 12px rgba(0,0,0,.18) !important;
    box-sizing:border-box !important;
    backdrop-filter:blur(4px) !important;
  }
  #tf-live-stage #tfLiveStats .tf-match-stat-line {
    display:flex !important;
    align-items:center !important;
    justify-content:center !important;
    flex-wrap:nowrap !important;
    gap:clamp(8px,2vw,24px) !important;
    min-width:0 !important;
    color:#e7edf7 !important;
    font-size:8px !important;
    font-weight:800 !important;
    line-height:1.1 !important;
    white-space:nowrap !important;
  }
  #tf-live-stage #tfLiveStats .tf-match-stat-line span {
    min-width:0 !important;
    color:#dce7f1 !important;
  }
  #tf-live-stage #tfLiveStats .tf-match-stat-line b {
    margin-left:3px !important;
    color:#fff !important;
    font-size:9px !important;
    font-weight:950 !important;
  }
  #tf-live-stage #tfLiveStats .tf-possession-track {
    display:flex !important;
    width:100% !important;
    height:17px !important;
    min-height:17px !important;
    overflow:hidden !important;
    border:1px solid rgba(255,255,255,.27) !important;
    border-radius:3px !important;
    background:#172235 !important;
    box-shadow:inset 0 1px 3px rgba(0,0,0,.3) !important;
  }
  #tf-live-stage #tfLiveStats .tf-possession-home,
  #tf-live-stage #tfLiveStats .tf-possession-away {
    display:flex !important;
    flex:0 0 auto !important;
    align-items:center !important;
    justify-content:center !important;
    min-width:0 !important;
    height:100% !important;
    overflow:hidden !important;
    color:#fff !important;
    font-size:9px !important;
    font-weight:950 !important;
    line-height:1 !important;
    text-shadow:0 1px 2px rgba(0,0,0,.45) !important;
    transition:width .25s ease !important;
  }
  #tf-live-stage #tfLiveLog {
    max-height:58px !important;
    margin:0 !important;
    overflow-y:auto !important;
    font-size:8px !important;
    line-height:1.25 !important;
  }
  #tf-live-stage .tf-live-control-drawer summary {
    min-height:25px !important;
    padding:5px 7px !important;
    font-size:8px !important;
  }
  @media (orientation:landscape) and (max-height:520px) {
    #tf-live-stage .tf-cm-bar { min-height:30px !important; padding:2px 5px !important; }
    #tf-live-stage .tf-cm-status { max-width:65px !important; font-size:7px !important; }
    #tf-live-stage .tf-live-side-panel { max-height:46% !important; }
    #tf-live-stage #tfLiveStats { gap:3px !important; padding:4px 8px 5px !important; }
    #tf-live-stage #tfLiveStats .tf-match-stat-line { font-size:7px !important; }
    #tf-live-stage #tfLiveStats .tf-possession-track { height:15px !important; min-height:15px !important; }
  }
  /* Compact match-side controls: the pitch stays unobstructed until the manager opens controls. */
  #tf-live-stage .tf-live-side-panel {
    top:clamp(6px,1vw,12px) !important;
    right:clamp(6px,1vw,12px) !important;
    bottom:auto !important;
    width:clamp(128px,17vw,174px) !important;
    max-width:32% !important;
    max-height:none !important;
    min-height:0 !important;
    gap:4px !important;
    padding:0 !important;
    overflow:visible !important;
    border:0 !important;
    border-radius:0 !important;
    background:transparent !important;
    box-shadow:none !important;
    backdrop-filter:none !important;
    z-index:18 !important;
  }
  #tf-live-stage #tfSelectedPlayerInfo {
    max-height:31px !important;
    margin:0 !important;
    padding:4px 6px !important;
    overflow:hidden !important;
    border:1px solid rgba(226,239,247,.22) !important;
    border-radius:5px !important;
    background:rgba(7,18,29,.72) !important;
    color:#e4edf5 !important;
    font-size:7px !important;
    line-height:1.2 !important;
    text-overflow:ellipsis !important;
  }
  #tf-live-stage #tfLiveLog { display:none !important; }
  #tf-live-stage #tfLiveControlDrawer {
    position:relative !important;
    margin:0 !important;
    overflow:visible !important;
    border:1px solid rgba(220,235,246,.23) !important;
    border-radius:5px !important;
    background:rgba(7,18,29,.86) !important;
    box-shadow:0 3px 10px rgba(0,0,0,.2) !important;
  }
  #tf-live-stage #tfLiveControlDrawer summary {
    display:flex !important;
    flex-direction:column !important;
    align-items:flex-start !important;
    justify-content:center !important;
    gap:2px !important;
    min-height:29px !important;
    padding:5px 7px !important;
    color:#eff6fc !important;
    font-size:8px !important;
    font-weight:950 !important;
    line-height:1.1 !important;
    list-style:none !important;
    cursor:pointer !important;
  }
  #tf-live-stage #tfLiveControlDrawer summary::-webkit-details-marker { display:none !important; }
  #tf-live-stage #tfLiveControlDrawer summary small {
    color:#9fb9ca !important;
    font-size:7px !important;
    font-weight:750 !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] {
    position:absolute !important;
    top:0 !important;
    right:0 !important;
    z-index:45 !important;
    width:min(260px,72vw) !important;
    max-width:calc(100vw - 100px) !important;
    border-color:rgba(140,184,211,.48) !important;
    border-radius:8px !important;
    background:rgba(7,18,29,.98) !important;
    box-shadow:0 12px 32px rgba(0,0,0,.48) !important;
    backdrop-filter:blur(8px) !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tools {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) !important;
    gap:7px !important;
    max-height:calc(100vh - 112px) !important;
    padding:7px !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-card {
    min-width:0 !important;
    padding:7px !important;
    border:1px solid rgba(121,165,191,.24) !important;
    border-radius:6px !important;
    background:rgba(17,41,59,.92) !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-grid {
    display:grid !important;
    grid-template-columns:repeat(2,minmax(0,1fr)) !important;
    gap:7px !important;
    min-width:0 !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-grid label {
    min-width:0 !important;
    font-size:8px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-grid select {
    display:block !important;
    width:100% !important;
    min-width:0 !important;
    max-width:100% !important;
    min-height:30px !important;
    margin-top:3px !important;
    padding:4px 18px 4px 6px !important;
    font-size:9px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-actions {
    display:flex !important;
    flex-wrap:wrap !important;
    align-items:center !important;
    gap:6px !important;
    margin-top:6px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-actions button {
    min-height:29px !important;
    padding:5px 8px !important;
    font-size:8px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-status {
    font-size:7px !important;
    line-height:1.25 !important;
  }
  @media (orientation:landscape) and (max-height:520px) {
    #tf-live-stage .tf-live-side-panel { width:clamp(122px,16vw,154px) !important; }
    #tf-live-stage #tfSelectedPlayerInfo { max-height:27px !important; }
    #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tools {
      max-height:calc(100vh - 96px) !important;
      gap:5px !important;
      padding:5px !important;
    }
  }
  #tfPlayerProfileOverlay { position:absolute !important; inset:0 !important; z-index:40 !important; display:flex !important; align-items:center !important; justify-content:center !important; padding:12px !important; background:rgba(3,10,18,.82) !important; backdrop-filter:blur(5px) !important; }
  #tfPlayerProfileOverlay.hidden { display:none !important; }
  #tfPlayerProfileOverlay .tf-player-profile-card { width:min(440px,96%) !important; max-height:92% !important; overflow-y:auto !important; padding:14px !important; border:1px solid rgba(100,166,205,.38) !important; border-radius:12px !important; background:linear-gradient(145deg,#142c42,#091725) !important; box-shadow:0 18px 55px rgba(0,0,0,.55) !important; color:#e7f1fa !important; }
  #tfPlayerProfileOverlay .tf-player-profile-head { display:flex !important; align-items:flex-start !important; gap:10px !important; }
  #tfPlayerProfileOverlay .tf-player-shirt { display:flex !important; flex:0 0 42px !important; width:42px !important; height:48px !important; align-items:center !important; justify-content:center !important; border:1px solid rgba(123,191,224,.4) !important; border-radius:9px !important; background:linear-gradient(145deg,#276080,#17364e) !important; color:#fff !important; font-size:17px !important; font-weight:950 !important; }
  #tfPlayerProfileOverlay .tf-player-profile-name { flex:1 1 auto !important; min-width:0 !important; font-size:16px !important; font-weight:950 !important; line-height:1.2 !important; }
  #tfPlayerProfileOverlay .tf-player-profile-meta { margin-top:4px !important; color:#9bb6cb !important; font-size:9px !important; font-weight:750 !important; }
  #tfPlayerProfileOverlay #tfPlayerProfileClose { flex:0 0 auto !important; min-width:30px !important; min-height:30px !important; border:1px solid rgba(135,175,205,.3) !important; border-radius:7px !important; background:#203b52 !important; color:#fff !important; font-size:16px !important; }
  #tfPlayerProfileOverlay .tf-player-profile-rating { margin:12px 0 8px !important; padding:8px 10px !important; border-radius:7px !important; background:rgba(38,105,130,.2) !important; color:#aee8dc !important; font-size:11px !important; font-weight:900 !important; }
  #tfPlayerProfileOverlay .tf-player-profile-stats { display:grid !important; grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:6px !important; }
  #tfPlayerProfileOverlay .tf-player-stat { display:flex !important; flex-direction:column !important; gap:3px !important; padding:7px !important; border:1px solid rgba(110,157,187,.2) !important; border-radius:7px !important; background:rgba(19,43,63,.8) !important; }
  #tfPlayerProfileOverlay .tf-player-stat span { color:#89a7be !important; font-size:8px !important; font-weight:800 !important; }
  #tfPlayerProfileOverlay .tf-player-stat strong { color:#eff8ff !important; font-size:13px !important; font-weight:950 !important; }
  @media (orientation:landscape) and (max-width:799px) { #tfPlayerProfileOverlay { padding:5px !important; } #tfPlayerProfileOverlay .tf-player-profile-card { width:min(390px,94%) !important; padding:10px !important; } #tfPlayerProfileOverlay .tf-player-profile-stats { gap:4px !important; } #tfPlayerProfileOverlay .tf-player-stat { padding:5px !important; } }
  /* Final broadcast layout override: the pitch owns the full width; controls float above it. */
  #tf-live-stage #tfLiveScrollArea {
    display:block !important;
    position:relative !important;
    width:100% !important;
    height:100% !important;
    min-width:0 !important;
    min-height:0 !important;
    overflow:hidden !important;
    isolation:isolate !important;
  }
  #tf-live-stage #tfLivePitchColumn {
    position:absolute !important;
    inset:0 !important;
    display:flex !important;
    width:100% !important;
    height:100% !important;
    min-width:0 !important;
    min-height:0 !important;
    padding:0 !important;
    border:0 !important;
    overflow:hidden !important;
    z-index:1 !important;
  }
  #tf-live-stage #tfLivePitchColumn #tfCareerCanvas {
    display:block !important;
    width:auto!important;
    height:auto!important;
    max-width:100%!important;
    max-height:100%!important;
    object-fit:contain!important;
    aspect-ratio:21 / 10!important;
    object-position:center!important;
    flex:0 1 auto!important;
  }
  #tf-live-stage .tf-live-side-panel {
    position:absolute !important;
    grid-column:auto !important;
    grid-row:auto !important;
    top:7px !important;
    left:7px !important;
    right:auto !important;
    bottom:auto !important;
    display:flex !important;
    flex-direction:column !important;
    align-items:stretch !important;
    width:174px !important;
    max-width:42vw !important;
    height:auto !important;
    max-height:none !important;
    min-height:0 !important;
    margin:0 !important;
    padding:0 !important;
    gap:4px !important;
    overflow:visible !important;
    border:0 !important;
    border-radius:0 !important;
    background:transparent !important;
    box-shadow:none !important;
    z-index:20 !important;
  }
  #tf-live-stage #tfSelectedPlayerInfo {
    max-height:30px !important;
    margin:0 !important;
    padding:4px 6px !important;
    overflow:hidden !important;
    border:1px solid rgba(226,239,247,.22) !important;
    border-radius:5px !important;
    background:rgba(7,18,29,.76) !important;
    font-size:7px !important;
  }
  #tf-live-stage #tfLiveControlDrawer {
    position:relative !important;
    width:100% !important;
    max-width:100% !important;
    margin:0 !important;
    overflow:visible !important;
    border:1px solid rgba(220,235,246,.23) !important;
    border-radius:5px !important;
    background:rgba(7,18,29,.88) !important;
    box-shadow:0 3px 10px rgba(0,0,0,.2) !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] {
    position:absolute !important;
    top:0 !important;
    left:0 !important;
    right:auto !important;
    width:clamp(250px,40vw,370px) !important;
    max-width:calc(100vw - 90px) !important;
    max-height:calc(100% - 76px) !important;
    overflow:visible !important;
    border:1px solid rgba(140,184,211,.5) !important;
    border-radius:8px !important;
    background:rgba(7,18,29,.98) !important;
    box-shadow:0 12px 32px rgba(0,0,0,.5) !important;
    backdrop-filter:blur(8px) !important;
    z-index:45 !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tools {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) !important;
    max-height:calc(100dvh - 116px) !important;
    padding:7px !important;
    gap:7px !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
  }
  #tf-live-stage #tfLiveStats {
    position:absolute !important;
    z-index:10 !important;
    left:0 !important;
    right:0 !important;
    bottom:0 !important;
    width:100% !important;
    margin:0 !important;
    box-sizing:border-box !important;
  }
  .tf-live-choice { position:relative !important; min-width:0 !important; }
  .tf-live-choice-trigger {
    display:flex !important;
    width:100% !important;
    min-width:0 !important;
    min-height:31px !important;
    align-items:center !important;
    justify-content:space-between !important;
    gap:8px !important;
    margin-top:4px !important;
    padding:5px 8px !important;
    border:1px solid rgba(123,170,200,.3) !important;
    border-radius:6px !important;
    background:linear-gradient(180deg,#1b344a,#102438) !important;
    color:#f0f7fc !important;
    font-size:9px !important;
    font-weight:850 !important;
    text-align:left !important;
  }
  .tf-live-choice-chevron { color:#82b8d7 !important; font-size:11px !important; }
  .tf-live-choice-menu {
    position:absolute !important;
    top:calc(100% + 4px) !important;
    left:0 !important;
    right:0 !important;
    z-index:80 !important;
    display:grid !important;
    grid-template-columns:minmax(0,1fr) !important;
    gap:3px !important;
    padding:4px !important;
    border:1px solid rgba(115,167,200,.42) !important;
    border-radius:7px !important;
    background:rgba(6,19,32,.98) !important;
    box-shadow:0 10px 24px rgba(0,0,0,.5) !important;
  }
  .tf-live-choice-menu[hidden] { display:none !important; }
  .tf-live-choice-menu button {
    display:flex !important;
    width:100% !important;
    min-height:29px !important;
    align-items:center !important;
    justify-content:flex-start !important;
    padding:5px 8px !important;
    border:1px solid transparent !important;
    border-radius:5px !important;
    background:transparent !important;
    color:#dcebf6 !important;
    font-size:9px !important;
    font-weight:800 !important;
    text-align:left !important;
  }
  .tf-live-choice-menu button.is-selected {
    border-color:rgba(56,189,248,.42) !important;
    background:rgba(14,116,144,.3) !important;
    color:#f0fbff !important;
  }
  @media (orientation:landscape) and (max-width:799px) {
    #tf-live-stage #tfLiveSidePanel { width:150px !important; max-width:40vw !important; }
    #tf-live-stage #tfLiveControlDrawer[open] { width:clamp(235px,46vw,330px) !important; max-width:calc(100vw - 82px) !important; }
    #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tools { max-height:calc(100dvh - 98px) !important; }
  }

  /* Pre-Match Hub squad selection: all lineup changes happen before kickoff. */
  #tf-prematch-stage .tf-prematch-squad-card {
    display:block !important;
    margin-top:10px !important;
    padding:10px !important;
    border:1px solid rgba(104,156,190,.34) !important;
    border-radius:9px !important;
    background:linear-gradient(145deg,rgba(17,42,61,.96),rgba(9,24,39,.98)) !important;
  }
  .tf-prematch-squad-head {
    display:flex !important;
    align-items:center !important;
    justify-content:space-between !important;
    gap:10px !important;
    margin-bottom:8px !important;
  }
  .tf-prematch-squad-count {
    margin-top:3px !important;
    color:#e4f2fb !important;
    font-size:10px !important;
    font-weight:900 !important;
  }
  .tf-prematch-squad-status {
    max-width:48% !important;
    color:#8eb8cf !important;
    font-size:8px !important;
    line-height:1.35 !important;
    text-align:right !important;
  }
  .tf-prematch-squad-status.is-error { color:#f0a2a2 !important; }
  .tf-prematch-squad-grid {
    display:grid !important;
    grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr) !important;
    gap:9px !important;
    min-width:0 !important;
  }
  .tf-prematch-squad-title {
    margin:0 0 5px !important;
    color:#81a9c2 !important;
    font-size:8px !important;
    font-weight:950 !important;
    letter-spacing:.1em !important;
  }
  .tf-prematch-squad-list {
    display:grid !important;
    grid-template-columns:repeat(2,minmax(0,1fr)) !important;
    gap:4px !important;
    max-height:190px !important;
    min-width:0 !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
  }
  .tf-prematch-player {
    display:flex !important;
    align-items:center !important;
    gap:5px !important;
    width:100% !important;
    min-width:0 !important;
    min-height:36px !important;
    margin:0 !important;
    padding:5px 6px !important;
    border:1px solid rgba(113,153,181,.24) !important;
    border-radius:6px !important;
    background:rgba(9,24,39,.88) !important;
    color:#eaf4fb !important;
    text-align:left !important;
    box-shadow:none !important;
  }
  .tf-prematch-player:disabled { opacity:.62 !important; cursor:default !important; }
  .tf-prematch-player.is-selected {
    border-color:#4bc8a7 !important;
    background:rgba(24,93,78,.42) !important;
    box-shadow:inset 0 0 0 1px rgba(75,200,167,.18) !important;
  }
  .tf-prematch-player.is-empty {
    border-style:dashed !important;
    color:#7891a4 !important;
  }
  .tf-prematch-player-badge {
    display:flex !important;
    flex:0 0 32px !important;
    min-height:25px !important;
    align-items:center !important;
    justify-content:center !important;
    border:1px solid rgba(120,169,196,.25) !important;
    border-radius:5px !important;
    background:#18344b !important;
    color:#bfe7f7 !important;
    font-size:8px !important;
    font-weight:950 !important;
  }
  .tf-prematch-player-copy {
    display:flex !important;
    flex:1 1 auto !important;
    flex-direction:column !important;
    min-width:0 !important;
    gap:2px !important;
  }
  .tf-prematch-player-name {
    display:block !important;
    overflow:hidden !important;
    color:#edf6fb !important;
    font-size:8px !important;
    font-weight:900 !important;
    text-overflow:ellipsis !important;
    white-space:nowrap !important;
  }
  .tf-prematch-player-meta {
    display:block !important;
    overflow:hidden !important;
    color:#7899b1 !important;
    font-size:7px !important;
    font-weight:700 !important;
    text-overflow:ellipsis !important;
    white-space:nowrap !important;
  }
  .tf-prematch-squad-empty {
    grid-column:1 / -1 !important;
    padding:9px !important;
    border:1px dashed rgba(113,153,181,.25) !important;
    border-radius:6px !important;
    color:#829eb2 !important;
    font-size:8px !important;
  }
  @media (max-width:560px) {
    .tf-prematch-squad-grid { grid-template-columns:minmax(0,1fr) !important; }
    .tf-prematch-squad-list { max-height:155px !important; }
    .tf-prematch-squad-status { max-width:54% !important; }
  }

  /* One-column Pre-Match Hub after removing the right scouting panel. */
  #tf-prematch-stage .tf-hub-grid {
    grid-template-columns:minmax(0,1fr) !important;
    width:100% !important;
  }
  #tf-prematch-stage .tf-hub-grid > .tf-hub-col {
    width:100% !important;
    min-width:0 !important;
  }
  #tf-postmatch-stage:not(.hidden) {
    display:flex !important;
    flex:1 1 auto !important;
    flex-direction:column !important;
    gap:10px !important;
    min-height:0 !important;
    padding:4px 2px 8px !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
  }
  .tf-postmatch-summary,
  .tf-postmatch-stats-card {
    min-width:0 !important;
    padding:12px !important;
    border:1px solid rgba(105,157,190,.28) !important;
    border-radius:10px !important;
    background:linear-gradient(145deg,#10263b,#0b1728) !important;
    box-shadow:0 6px 18px rgba(0,0,0,.16) !important;
  }
  .tf-postmatch-kicker {
    color:#75cbb8 !important;
    font-size:8px !important;
    font-weight:950 !important;
    letter-spacing:.16em !important;
    text-align:center !important;
  }
  .tf-postmatch-heading {
    margin:5px 0 11px !important;
    color:#f0f6ff !important;
    font-size:clamp(15px,2vw,21px) !important;
    font-weight:950 !important;
    text-align:center !important;
  }
  .tf-postmatch-scoreline {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) !important;
    align-items:center !important;
    gap:10px !important;
    width:100% !important;
  }
  .tf-postmatch-scoreline strong {
    min-width:0 !important;
    color:#e7f2ff !important;
    font-size:clamp(10px,1.5vw,16px) !important;
    font-weight:950 !important;
    line-height:1.2 !important;
    overflow-wrap:anywhere !important;
  }
  .tf-postmatch-scoreline strong:first-child { text-align:right !important; }
  .tf-postmatch-scoreline strong:last-child { text-align:left !important; }
  .tf-postmatch-score {
    padding:5px 14px !important;
    border:1px solid rgba(133,180,210,.26) !important;
    border-radius:8px !important;
    background:#081525 !important;
    color:#fff !important;
    font-size:clamp(23px,3vw,34px) !important;
    font-weight:1000 !important;
    line-height:1 !important;
    white-space:nowrap !important;
  }
  .tf-postmatch-result {
    margin-top:9px !important;
    color:#8edfc3 !important;
    font-size:10px !important;
    font-weight:900 !important;
    text-align:center !important;
  }
  #tf-postmatch-stage #tfLiveStats {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) !important;
    gap:0 !important;
    width:100% !important;
    margin:0 !important;
    padding:0 !important;
    border:0 !important;
    background:transparent !important;
    box-shadow:none !important;
  }
  .tf-postmatch-stat-head,
  .tf-postmatch-stat-row {
    display:grid !important;
    grid-template-columns:minmax(0,1fr) minmax(54px,.42fr) minmax(54px,.42fr) !important;
    align-items:center !important;
    gap:8px !important;
    min-width:0 !important;
    padding:7px 5px !important;
    border-bottom:1px solid rgba(128,165,190,.14) !important;
  }
  .tf-postmatch-stat-head {
    color:#80a8c4 !important;
    font-size:8px !important;
    font-weight:950 !important;
    letter-spacing:.08em !important;
  }
  .tf-postmatch-stat-row span {
    min-width:0 !important;
    color:#c8d8e6 !important;
    font-size:9px !important;
    font-weight:750 !important;
  }
  .tf-postmatch-stat-row strong {
    color:#f4f8fc !important;
    font-size:10px !important;
    font-weight:950 !important;
    text-align:center !important;
    font-variant-numeric:tabular-nums !important;
  }
  .tf-postmatch-stat-row strong.home { color:#bfe7ff !important; }
  .tf-postmatch-stat-row strong.away { color:#ffe0b9 !important; }
  .tf-postmatch-actions {
    position:sticky !important;
    bottom:0 !important;
    z-index:12 !important;
    display:flex !important;
    flex:0 0 auto !important;
    flex-wrap:wrap !important;
    justify-content:center !important;
    gap:8px !important;
    margin-top:auto !important;
    padding:10px 4px max(8px,env(safe-area-inset-bottom)) !important;
    background:linear-gradient(180deg,rgba(8,21,37,0),#081525 28%) !important;
  }
  .tf-postmatch-actions button {
    min-height:42px !important;
    padding:8px 14px !important;
    border:1px solid #365a77 !important;
    border-radius:7px !important;
    background:#142c43 !important;
    color:#e7f2ff !important;
    font-size:9px !important;
    font-weight:950 !important;
  }
  .tf-postmatch-actions button.tf-postmatch-primary {
    border-color:#278e7a !important;
    background:linear-gradient(135deg,#16705f,#115245) !important;
    color:#f0fff9 !important;
  }
  @media (orientation:landscape) and (max-height:520px) {
    #tf-postmatch-stage:not(.hidden) { gap:6px !important; padding:2px 2px 4px !important; }
    .tf-postmatch-summary,.tf-postmatch-stats-card { padding:7px 9px !important; }
    .tf-postmatch-heading { margin:3px 0 6px !important; font-size:14px !important; }
    .tf-postmatch-score { padding:4px 10px !important; font-size:22px !important; }
    .tf-postmatch-stat-head,.tf-postmatch-stat-row { padding:4px 5px !important; }
    .tf-postmatch-actions button { min-height:36px !important; padding:6px 10px !important; }
  }

  /* Keep the report out of the way whenever the match or hub is active. */
  #tf-postmatch-stage.hidden {
    display: none !important;
  }

  /* The report page owns scrolling; the statistics pane expands naturally below its sticky tabs. */
  #tf-postmatch-stage:not(.hidden) {
    min-height:0 !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
  }
  #tf-postmatch-stage .tf-postmatch-summary {
    flex:0 0 auto !important;
  }
  #tf-postmatch-stage .tf-postmatch-stats-card {
    display:flex !important;
    flex:0 0 auto !important;
    flex-direction:column !important;
    min-height:190px !important;
    overflow:hidden !important;
  }
  #tf-postmatch-stage #tfLiveStats {
    display:block !important;
    flex:0 0 auto !important;
    min-height:150px !important;
    max-height:42vh !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
    padding-bottom:12px !important;
    scrollbar-width:thin !important;
  }
  #tf-postmatch-stage .tf-postmatch-actions {
    position:sticky !important;
    bottom:0 !important;
    inset:auto !important;
    flex:0 0 auto !important;
    margin-top:0 !important;
    padding:8px 4px max(8px,env(safe-area-inset-bottom)) !important;
    background:linear-gradient(180deg,#0b1728,#081525) !important;
  }
  @media (orientation:landscape) and (max-height:650px) {
    #tf-postmatch-stage:not(.hidden) { gap:6px !important; }
    #tf-postmatch-stage .tf-postmatch-summary { padding:8px 9px !important; }
    #tf-postmatch-stage .tf-postmatch-heading { margin:3px 0 6px !important; font-size:15px !important; }
    #tf-postmatch-stage .tf-postmatch-score { padding:4px 10px !important; font-size:22px !important; }
    #tf-postmatch-stage .tf-postmatch-result { margin-top:5px !important; }
    #tf-postmatch-stage .tf-postmatch-goal-list { margin-top:6px !important; gap:4px !important; }
    #tf-postmatch-stage .tf-postmatch-goal-replay { min-height:25px !important; padding:4px 7px !important; }
    #tf-postmatch-stage .tf-postmatch-stats-card { min-height:160px !important; padding:8px 9px !important; }
    #tf-postmatch-stage #tfLiveStats { min-height:118px !important; max-height:27vh !important; padding-bottom:8px !important; }
    #tf-postmatch-stage .tf-postmatch-actions { padding:6px 4px max(6px,env(safe-area-inset-bottom)) !important; }
    #tf-postmatch-stage .tf-postmatch-actions button { min-height:36px !important; padding:6px 10px !important; }
  }
  #tf-live-stage { position:relative !important; }
  #tf-live-stage #tfCmReplay {
    min-height:28px !important; margin:0 2px !important; padding:4px 8px !important;
    border:1px solid #47718c !important; border-radius:7px !important;
    background:#18364e !important; color:#e7f2ff !important;
    font-size:8px !important; font-weight:900 !important; white-space:nowrap !important;
  }
  #tf-live-stage #tfCmReplay[hidden],
  #tf-postmatch-stage #tfPostMatchReplay[hidden] { display:none !important; }
  .tf-halftime-panel {
    position:absolute !important; inset:52px 12px 12px !important; z-index:24 !important;
    display:none !important; flex-direction:column !important; align-items:center !important;
    justify-content:center !important; gap:9px !important; padding:18px !important;
    border:1px solid rgba(125,181,211,.38) !important; border-radius:13px !important;
    background:rgba(7,18,31,.96) !important; box-shadow:0 12px 40px rgba(0,0,0,.4) !important;
    text-align:center !important; color:#edf5ff !important;
  }
  .tf-halftime-panel:not(.hidden) { display:flex !important; }
  .tf-halftime-panel.hidden { display:none !important; }
  .tf-halftime-kicker { color:#82d8c0 !important; font-size:10px !important; font-weight:950 !important; letter-spacing:.16em !important; }
  .tf-halftime-panel h2 { margin:0 !important; font-size:clamp(20px,3vw,30px) !important; font-weight:950 !important; }
  .tf-halftime-panel p { margin:0 !important; color:#fff !important; font-size:clamp(25px,4vw,36px) !important; font-weight:1000 !important; }
  .tf-halftime-panel span { max-width:440px !important; color:#a9bfd4 !important; font-size:11px !important; line-height:1.45 !important; }
  .tf-halftime-panel button {
    min-height:42px !important; margin-top:7px !important; padding:9px 18px !important;
    border:1px solid #279b83 !important; border-radius:8px !important;
    background:linear-gradient(135deg,#16705f,#115245) !important; color:#f0fff9 !important;
    font-size:11px !important; font-weight:950 !important;
  }
  .tf-halftime-panel .tf-halftime-open-tactics {
    min-height:35px !important; margin:2px 0 0 !important; padding:7px 13px !important;
    border-color:rgba(104,164,203,.55) !important;
    background:linear-gradient(135deg,#1b3d58,#172b45) !important;
    color:#e8f4ff !important; font-size:9px !important;
  }
  .tf-postmatch-player-overview { margin-top:14px !important; padding:9px 5px !important; }
  .tf-postmatch-player-section { margin:0 0 9px !important; padding:8px !important; border:1px solid rgba(105,157,190,.18) !important; border-radius:8px !important; background:rgba(7,20,34,.55) !important; }
  .tf-postmatch-player-title { padding:5px 4px 7px !important; color:#83d7c0 !important; font-size:9px !important; font-weight:950 !important; letter-spacing:.08em !important; }
  .tf-postmatch-player-row {
    display:grid !important; grid-template-columns:minmax(112px,.75fr) minmax(0,1.5fr) !important;
    gap:7px !important; align-items:center !important; min-width:0 !important;
    padding:6px 4px !important; border-top:1px solid rgba(128,165,190,.12) !important;
  }
  .tf-postmatch-player-row strong { min-width:0 !important; color:#e5f0fa !important; font-size:9px !important; font-weight:900 !important; overflow-wrap:anywhere !important; }
  .tf-postmatch-player-row small { display:block !important; margin-top:2px !important; color:#7f9db8 !important; font-size:7px !important; font-weight:750 !important; }
  .tf-postmatch-player-row span { min-width:0 !important; color:#b6c8d8 !important; font-size:8px !important; line-height:1.35 !important; overflow-wrap:anywhere !important; }
  .tf-postmatch-tabs { position:sticky !important; top:0 !important; z-index:3 !important; display:grid !important; grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:6px !important; margin:0 0 9px !important; padding:5px 0 !important; background:#0b1728 !important; }
  .tf-postmatch-tabs button { min-height:34px !important; border:1px solid rgba(120,158,188,.34) !important; border-radius:7px !important; background:#142a3e !important; color:#a9bfd4 !important; font-size:9px !important; font-weight:900 !important; }
  .tf-postmatch-tabs button[aria-selected="true"] { border-color:#4cae9a !important; background:linear-gradient(135deg,#16483f,#16354a) !important; color:#f0fff9 !important; }
  #tf-postmatch-stage .tf-postmatch-pane[hidden] { display:none !important; }
  .tf-postmatch-player-card { margin:0 0 7px !important; padding:8px !important; border:1px solid rgba(105,157,190,.22) !important; border-radius:8px !important; background:linear-gradient(110deg,rgba(17,41,59,.96),rgba(9,24,39,.96)) !important; }
  .tf-postmatch-player-head { display:flex !important; justify-content:space-between !important; align-items:center !important; gap:8px !important; margin-bottom:7px !important; }
  .tf-postmatch-player-name { min-width:0 !important; color:#e7f2fc !important; font-size:10px !important; font-weight:950 !important; overflow-wrap:anywhere !important; }
  .tf-postmatch-player-role { display:block !important; margin-top:2px !important; color:#829fb8 !important; font-size:7px !important; font-weight:800 !important; }
  .tf-postmatch-player-rating { flex:0 0 auto !important; min-width:34px !important; padding:4px 6px !important; border-radius:5px !important; background:#1b6658 !important; color:#e8fff8 !important; font-size:11px !important; font-weight:1000 !important; text-align:center !important; }
  .tf-postmatch-player-metrics { display:grid !important; grid-template-columns:repeat(4,minmax(0,1fr)) !important; gap:5px !important; }
  .tf-postmatch-player-metrics > div { min-width:0 !important; padding:5px 3px !important; border:1px solid rgba(125,165,190,.13) !important; border-radius:5px !important; background:rgba(5,17,29,.55) !important; text-align:center !important; }
  .tf-postmatch-player-metrics small { display:block !important; color:#829cb3 !important; font-size:6.5px !important; font-weight:850 !important; letter-spacing:.03em !important; }
  .tf-postmatch-player-metrics b { display:block !important; margin-top:2px !important; color:#edf5fc !important; font-size:10px !important; font-weight:950 !important; }
  .tf-postmatch-goal-list { display:flex !important; flex-wrap:wrap !important; align-items:center !important; gap:5px !important; margin-top:9px !important; }
  .tf-postmatch-goal-list[hidden] { display:none !important; }
  .tf-postmatch-goal-list-title { flex:0 0 100% !important; color:#83d7c0 !important; font-size:8px !important; font-weight:950 !important; letter-spacing:.1em !important; }
  .tf-postmatch-goal-replay { min-height:28px !important; padding:5px 8px !important; border:1px solid rgba(117,174,197,.36) !important; border-radius:6px !important; background:#17364c !important; color:#e6f4ff !important; font-size:8px !important; font-weight:850 !important; }
  @media (orientation:landscape) and (max-height:520px) {
    .tf-halftime-panel { inset:42px 10px 8px !important; gap:5px !important; padding:9px !important; }
    .tf-halftime-panel h2 { font-size:19px !important; }
    .tf-halftime-panel p { font-size:24px !important; }
    .tf-postmatch-player-section { padding:5px !important; }
    .tf-postmatch-player-row { padding:4px !important; }
  }


  /* Match report refinement: one predictable page scroll, fuller comparison and readable highlights. */
  #tf-postmatch-stage .tf-postmatch-stats-card {
    flex:0 0 auto !important;
    min-height:0 !important;
    overflow:visible !important;
  }
  #tf-postmatch-stage #tfLiveStats {
    min-height:0 !important;
    max-height:none !important;
    overflow:visible !important;
    padding-bottom:2px !important;
  }
  #tf-postmatch-stage .tf-postmatch-pane {
    min-width:0 !important;
    overflow:visible !important;
  }
  .tf-postmatch-quick-grid {
    display:grid !important;
    grid-template-columns:repeat(3,minmax(0,1fr)) !important;
    gap:6px !important;
    margin:3px 0 9px !important;
  }
  .tf-postmatch-quick-card {
    min-width:0 !important;
    padding:7px 5px !important;
    border:1px solid rgba(117,174,197,.2) !important;
    border-radius:7px !important;
    background:linear-gradient(145deg,rgba(18,47,67,.95),rgba(8,24,39,.95)) !important;
    text-align:center !important;
  }
  .tf-postmatch-quick-card small {
    display:block !important;
    color:#8ca9c0 !important;
    font-size:7px !important;
    font-weight:900 !important;
    letter-spacing:.04em !important;
  }
  .tf-postmatch-quick-card div {
    display:flex !important;
    align-items:center !important;
    justify-content:center !important;
    gap:4px !important;
    margin-top:4px !important;
    white-space:nowrap !important;
  }
  .tf-postmatch-quick-card strong {
    color:#f0f7ff !important;
    font-size:clamp(10px,1.25vw,14px) !important;
    font-weight:1000 !important;
    font-variant-numeric:tabular-nums !important;
  }
  .tf-postmatch-quick-card .home { color:#bfe7ff !important; }
  .tf-postmatch-quick-card .away { color:#ffe0b9 !important; }
  .tf-postmatch-stat-row {
    row-gap:4px !important;
    padding:6px 5px 5px !important;
  }
  .tf-postmatch-stat-bars {
    display:grid !important;
    grid-column:1 / -1 !important;
    grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;
    gap:8px !important;
    width:100% !important;
    height:4px !important;
    margin-top:0 !important;
  }
  .tf-postmatch-stat-bars > span {
    display:block !important;
    height:4px !important;
    overflow:hidden !important;
    border-radius:9px !important;
    background:rgba(125,155,178,.15) !important;
  }
  .tf-postmatch-stat-bars > span > i {
    display:block !important;
    height:100% !important;
    border-radius:9px !important;
  }
  .tf-postmatch-stat-bars > span.home > i { background:#67b8e3 !important; }
  .tf-postmatch-stat-bars > span.away > i { background:#e9b46b !important; }
  .tf-postmatch-best-player {
    display:flex !important;
    align-items:center !important;
    justify-content:space-between !important;
    gap:10px !important;
    margin:0 0 9px !important;
    padding:9px 10px !important;
    border:1px solid rgba(108,192,167,.34) !important;
    border-radius:8px !important;
    background:linear-gradient(110deg,rgba(18,72,61,.64),rgba(13,38,53,.96)) !important;
  }
  .tf-postmatch-best-player div { display:flex !important; flex-direction:column !important; min-width:0 !important; gap:3px !important; }
  .tf-postmatch-best-player small { color:#84d7c0 !important; font-size:7px !important; font-weight:950 !important; letter-spacing:.1em !important; }
  .tf-postmatch-best-player strong { color:#edf8ff !important; font-size:10px !important; font-weight:950 !important; overflow-wrap:anywhere !important; }
  .tf-postmatch-best-player span { color:#9ab7c9 !important; font-size:8px !important; }
  .tf-postmatch-best-player > b { flex:0 0 auto !important; padding:5px 7px !important; border-radius:6px !important; background:#1b6658 !important; color:#e8fff8 !important; font-size:14px !important; }
  .tf-postmatch-player-metrics small { font-size:7.5px !important; }
  .tf-postmatch-player-metrics b { font-size:10.5px !important; }
  .tf-postmatch-goal-replay { white-space:normal !important; text-align:left !important; }

  /* Set-piece, discipline and event timeline presentation. */
  .tf-postmatch-timeline {
    margin:12px 0 2px !important;
    padding:9px !important;
    border:1px solid rgba(105,157,190,.22) !important;
    border-radius:8px !important;
    background:rgba(6,19,32,.72) !important;
  }
  .tf-postmatch-timeline-title {
    margin:0 0 7px !important;
    color:#83d7c0 !important;
    font-size:8px !important;
    font-weight:950 !important;
    letter-spacing:.12em !important;
  }
  .tf-postmatch-event {
    display:grid !important;
    grid-template-columns:18px 34px minmax(0,1fr) !important;
    align-items:start !important;
    gap:6px !important;
    padding:6px 2px !important;
    border-top:1px solid rgba(128,165,190,.12) !important;
  }
  .tf-postmatch-event > b { font-size:11px !important; text-align:center !important; }
  .tf-postmatch-event time { color:#8ea9c0 !important; font-size:8px !important; font-weight:950 !important; font-variant-numeric:tabular-nums !important; }
  .tf-postmatch-event > span { min-width:0 !important; color:#dce8f2 !important; font-size:8px !important; line-height:1.35 !important; overflow-wrap:anywhere !important; }
  .tf-postmatch-event small { display:block !important; margin-top:2px !important; color:#7794ad !important; font-size:7px !important; }
  .tf-event-yellowCard > b { color:#f6d46a !important; }
  .tf-event-redCard > b { color:#fa7777 !important; }
  .tf-event-corner > b { color:#87d8c0 !important; }
  .tf-event-penalty > b,.tf-event-goal > b { color:#85d5f5 !important; }
  .tf-postmatch-no-events { margin-top:10px !important; padding:8px !important; color:#819bb0 !important; font-size:8px !important; text-align:center !important; }
  .tf-postmatch-player-metrics { grid-template-columns:repeat(4,minmax(0,1fr)) !important; }

  /* TF_PLAYER_PROFILE_FINAL_LAYOUT: final override after every legacy profile/media rule. */
  #tfPlayerProfileScreen .tf-player-profile-hero {
    display:grid !important;
    grid-template-columns:minmax(0,1.55fr) minmax(245px,1fr) !important;
    align-items:stretch !important; gap:9px !important;
  }
  #tfPlayerProfileScreen .tf-player-dossier {
    display:flex !important; flex-direction:column !important; justify-content:center !important;
    min-width:0 !important; min-height:140px !important; padding:9px !important;
  }
  #tfPlayerProfileScreen .tf-player-dossier-top {
    display:flex !important; flex-direction:row !important; align-items:center !important;
    gap:10px !important; width:100% !important; min-width:0 !important;
  }
  #tfPlayerProfileScreen .tf-player-avatar.tf-player-portrait {
    display:block !important; flex:0 0 100px !important; width:100px !important;
    height:120px !important; min-width:100px !important; overflow:hidden !important;
    padding:0 !important; border-radius:9px !important;
  }
  #tfPlayerProfileScreen .tf-player-avatar.tf-player-portrait svg { display:block !important; width:100% !important; height:100% !important; }
  #tfPlayerProfileScreen .tf-player-identity { flex:1 1 0% !important; width:auto !important; min-width:0 !important; }
  #tfPlayerProfileScreen .tf-player-name {
    display:block !important; max-width:100% !important; white-space:normal !important;
    word-break:normal !important; overflow-wrap:normal !important;
    font-size:clamp(17px,2vw,25px) !important; line-height:1.12 !important;
  }
  #tfPlayerProfileScreen .tf-player-header-positions,
  #tfPlayerProfileScreen .tf-player-subtitle {
    max-width:100% !important; white-space:normal !important; word-break:normal !important;
    overflow-wrap:anywhere !important; line-height:1.35 !important;
  }
  #tfPlayerProfileScreen .tf-player-role {
    display:flex !important; flex-direction:row !important; align-items:center !important;
    justify-content:space-between !important; width:100% !important; min-width:0 !important;
  }
  #tfPlayerProfileScreen .tf-player-facts {
    display:grid !important; grid-template-columns:repeat(2,minmax(0,1fr)) !important;
    align-content:center !important; min-width:0 !important;
  }
  #tfPlayerProfileScreen .tf-player-main-grid {
    display:grid !important;
    grid-template-columns:minmax(170px,.78fr) minmax(0,2.1fr) minmax(185px,.92fr) !important;
    align-items:start !important; gap:8px !important; min-width:0 !important;
  }
  #tfPlayerProfileScreen .tf-player-position-card,
  #tfPlayerProfileScreen .tf-player-attribute-panel,
  #tfPlayerProfileScreen .tf-player-radar-panel { grid-column:auto !important; min-width:0 !important; }
  #tfPlayerProfileScreen .tf-player-attribute-groups {
    display:grid !important; grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:6px !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-group { min-width:0 !important; padding:7px !important; }
  #tfPlayerProfileScreen .tf-player-attribute-head {
    display:flex !important; flex-direction:row !important; align-items:center !important;
    justify-content:space-between !important; gap:5px !important; min-width:0 !important;
    white-space:normal !important; overflow-wrap:anywhere !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head span {
    min-width:0 !important; word-break:normal !important; overflow-wrap:anywhere !important;
  }
  #tfPlayerProfileScreen .tf-player-role-item { grid-template-columns:58px minmax(0,1fr) 20px !important; min-width:0 !important; }
  #tfPlayerProfileScreen .tf-player-role-item b { min-width:0 !important; overflow-wrap:anywhere !important; }
  #tfPlayerProfileScreen .tf-player-bottom-grid {
    display:grid !important; grid-template-columns:minmax(0,1fr) minmax(0,1.45fr) !important; gap:8px !important;
  }
  @media (orientation:landscape) and (max-height:680px) and (min-width:720px) {
    #tfPlayerProfileScreen { padding:7px !important; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar { margin-bottom:6px !important; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar button { min-height:28px !important; padding:4px 8px !important; }
    #tfPlayerProfileScreen .tf-player-profile-hero {
      grid-template-columns:minmax(0,1.55fr) minmax(245px,1fr) !important; gap:7px !important;
    }
    #tfPlayerProfileScreen .tf-player-dossier { min-height:122px !important; padding:7px !important; }
    #tfPlayerProfileScreen .tf-player-avatar.tf-player-portrait {
      flex-basis:82px !important; width:82px !important; min-width:82px !important; height:98px !important;
    }
    #tfPlayerProfileScreen .tf-player-name { font-size:clamp(15px,1.7vw,21px) !important; }
    #tfPlayerProfileScreen .tf-player-subtitle { font-size:8px !important; }
    #tfPlayerProfileScreen .tf-player-source { margin-top:4px !important; padding:3px 5px !important; font-size:7px !important; }
    #tfPlayerProfileScreen .tf-player-role { margin-top:6px !important; padding-top:5px !important; }
    #tfPlayerProfileScreen .tf-player-facts { grid-template-columns:repeat(2,minmax(0,1fr)) !important; gap:4px !important; padding:5px !important; }
    #tfPlayerProfileScreen .tf-player-fact { min-height:36px !important; padding:4px 6px !important; }
    #tfPlayerProfileScreen .tf-player-fact strong { font-size:11px !important; }
    #tfPlayerProfileScreen .tf-player-fact span { font-size:7px !important; }
    #tfPlayerProfileScreen .tf-player-potential { padding:4px 6px !important; }
    #tfPlayerProfileScreen .tf-player-main-grid {
      grid-template-columns:minmax(160px,.76fr) minmax(0,2.15fr) minmax(175px,.9fr) !important; gap:6px !important;
    }
    #tfPlayerProfileScreen .tf-player-position-card { padding:7px !important; }
    #tfPlayerProfileScreen .tf-player-position-card .tf-player-pitch { min-height:118px !important; max-height:142px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-panel { padding:7px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-panel .tf-player-profile-section-title { margin-bottom:5px !important; font-size:11px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-groups { grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:4px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-group { padding:5px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 { margin-bottom:4px !important; font-size:7px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-grid { gap:2px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head { min-height:19px !important; padding:2px 3px !important; font-size:7px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head strong { min-width:18px !important; padding:2px 3px !important; font-size:8px !important; }
    #tfPlayerProfileScreen .tf-player-radar-panel { padding:7px !important; }
    #tfPlayerProfileScreen .tf-player-radar { max-height:150px !important; }
    #tfPlayerProfileScreen .tf-player-bottom-grid { grid-template-columns:minmax(0,1fr) minmax(0,1.45fr) !important; }
  }
  @media (max-width:719px) {
    #tfPlayerProfileScreen .tf-player-profile-hero,
    #tfPlayerProfileScreen .tf-player-main-grid,
    #tfPlayerProfileScreen .tf-player-attribute-groups,
    #tfPlayerProfileScreen .tf-player-bottom-grid { grid-template-columns:minmax(0,1fr) !important; }
    #tfPlayerProfileScreen .tf-player-position-card,
    #tfPlayerProfileScreen .tf-player-radar-panel { grid-column:auto !important; }
    #tfPlayerProfileScreen .tf-player-avatar.tf-player-portrait {
      flex-basis:84px !important; width:84px !important; min-width:84px !important; height:100px !important;
    }
  }

  /* TF_PLAYER_PROFILE_REFINEMENT_2: readable FM columns and role rows. */
  #tfPlayerProfileScreen .tf-player-main-grid {
    grid-template-columns:minmax(150px,.72fr) minmax(0,2.42fr) minmax(170px,.86fr) !important;
    gap:7px !important;
  }
  #tfPlayerProfileScreen .tf-player-position-card { padding:8px !important; }
  #tfPlayerProfileScreen .tf-player-position-card .tf-player-pitch {
    min-height:130px !important; max-height:165px !important;
  }
  #tfPlayerProfileScreen .tf-player-role-list { gap:5px !important; }
  #tfPlayerProfileScreen .tf-player-role-item {
    display:flex !important; flex-direction:column !important; align-items:stretch !important;
    justify-content:center !important; gap:3px !important; min-height:35px !important;
    padding:5px 7px !important;
  }
  #tfPlayerProfileScreen .tf-player-role-item-head {
    display:flex !important; align-items:center !important; justify-content:space-between !important;
    gap:6px !important; min-width:0 !important;
  }
  #tfPlayerProfileScreen .tf-player-role-item b {
    display:block !important; min-width:0 !important; overflow:hidden !important;
    color:#e4edf7 !important; font-size:8.5px !important; line-height:1.15 !important;
    text-overflow:ellipsis !important; white-space:nowrap !important;
    word-break:normal !important; overflow-wrap:normal !important;
  }
  #tfPlayerProfileScreen .tf-player-role-item small {
    flex:0 0 auto !important; color:#8da8c0 !important; font-size:8px !important;
  }
  #tfPlayerProfileScreen .tf-player-role-stars {
    font-size:9px !important; letter-spacing:1px !important; line-height:1 !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-groups {
    grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:5px !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-group { padding:6px !important; }
  #tfPlayerProfileScreen .tf-player-attribute-group h3 {
    min-height:22px !important; margin-bottom:5px !important; font-size:8px !important;
    line-height:1.15 !important; letter-spacing:.02em !important;
    white-space:normal !important; word-break:normal !important; overflow-wrap:normal !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head {
    display:flex !important; flex-direction:row !important; align-items:center !important;
    justify-content:space-between !important; gap:4px !important; min-height:20px !important;
    padding:2px 3px !important; font-size:7.8px !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head span {
    display:block !important; flex:1 1 auto !important; min-width:0 !important;
    color:#c6d6e5 !important; font-size:7.8px !important; line-height:1.12 !important;
    white-space:normal !important; word-break:normal !important;
    overflow-wrap:normal !important; hyphens:none !important;
  }
  #tfPlayerProfileScreen .tf-player-attribute-head strong {
    flex:0 0 20px !important; min-width:20px !important; width:20px !important;
    height:18px !important; padding:2px 0 !important; font-size:8.5px !important; line-height:14px !important;
  }
  #tfPlayerProfileScreen .tf-player-radar-panel { padding:8px !important; }
  #tfPlayerProfileScreen .tf-player-radar { max-height:170px !important; }
  #tfPlayerProfileScreen .tf-player-radar-label { font-size:8.5px !important; }
  #tfPlayerProfileScreen .tf-player-bottom-grid {
    grid-template-columns:minmax(0,.92fr) minmax(0,1.55fr) !important; gap:8px !important;
  }
  #tfPlayerProfileScreen .tf-player-stat-table { table-layout:fixed !important; font-size:8.5px !important; }
  #tfPlayerProfileScreen .tf-player-stat-table th,
  #tfPlayerProfileScreen .tf-player-stat-table td {
    padding:6px 3px !important; text-align:center !important;
  }
  #tfPlayerProfileScreen .tf-player-stat-table th:first-child,
  #tfPlayerProfileScreen .tf-player-stat-table td:first-child {
    width:29% !important; text-align:left !important; white-space:normal !important;
  }
  #tfPlayerProfileScreen .tf-player-rating-line {
    display:flex !important; align-items:center !important; gap:7px !important;
    margin-top:5px !important; color:#aabed0 !important; font-size:9px !important;
  }
  #tfPlayerProfileScreen .tf-player-stars {
    color:#f2c65e !important; font-size:14px !important; letter-spacing:1px !important; line-height:1 !important;
  }
  #tfPlayerProfileScreen .tf-player-rating-line b { color:#e8f1fa !important; font-size:9px !important; }
  #tfPlayerProfileScreen .tf-player-avatar.tf-player-portrait img {
    display:block !important; width:100% !important; height:100% !important;
    object-fit:cover !important; object-position:center 25% !important; border-radius:inherit !important;
  }
  @media (orientation:landscape) and (max-height:680px) and (min-width:720px) {
    #tfPlayerProfileScreen .tf-player-main-grid {
      grid-template-columns:minmax(150px,.72fr) minmax(0,2.42fr) minmax(170px,.86fr) !important; gap:6px !important;
    }
    #tfPlayerProfileScreen .tf-player-position-card .tf-player-pitch {
      min-height:108px !important; max-height:128px !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-groups { grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:4px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-group { padding:5px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 { font-size:7.5px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head span { font-size:7.5px !important; }
    #tfPlayerProfileScreen .tf-player-role-item { min-height:31px !important; padding:4px 5px !important; }
    #tfPlayerProfileScreen .tf-player-radar { max-height:148px !important; }
  }
  @media (max-width:719px) {
    #tfPlayerProfileScreen .tf-player-main-grid,
    #tfPlayerProfileScreen .tf-player-attribute-groups,
    #tfPlayerProfileScreen .tf-player-bottom-grid { grid-template-columns:minmax(0,1fr) !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head span { font-size:10px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head strong { font-size:11px !important; }
  }

  /* End TF_PLAYER_PROFILE_FINAL_LAYOUT. */

  /* TF_PLAYER_PROFILE_TOUCH_READABILITY_3: touch-friendly typography and long-label readability. */
  #tfPlayerProfileScreen .tf-player-role-item b {
    font-size:9.5px !important;
    line-height:1.2 !important;
    white-space:normal !important;
    overflow:visible !important;
    text-overflow:clip !important;
    overflow-wrap:normal !important;
  }

  @media (orientation:landscape) and (max-height:680px) and (min-width:720px) {
    #tfPlayerProfileScreen .tf-player-attribute-groups {
      grid-template-columns:repeat(3,minmax(0,1fr)) !important;
      gap:6px !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-group {
      min-width:0 !important;
      padding:6px !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 {
      min-height:23px !important;
      margin-bottom:5px !important;
      font-size:9.5px !important;
      line-height:1.2 !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head {
      min-height:24px !important;
      gap:5px !important;
      padding:3px 4px !important;
      font-size:9.5px !important;
      line-height:1.18 !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head span {
      min-width:0 !important;
      font-size:9.5px !important;
      line-height:1.18 !important;
      white-space:normal !important;
      word-break:normal !important;
      overflow-wrap:normal !important;
      hyphens:none !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head strong {
      flex:0 0 22px !important;
      min-width:22px !important;
      width:22px !important;
      height:20px !important;
      padding:2px 0 !important;
      font-size:10px !important;
      line-height:16px !important;
    }
    #tfPlayerProfileScreen .tf-player-role-item {
      min-height:36px !important;
      height:auto !important;
      padding:5px 6px !important;
      gap:4px !important;
    }
    #tfPlayerProfileScreen .tf-player-role-item b {
      font-size:9.5px !important;
      line-height:1.2 !important;
      white-space:normal !important;
      overflow:visible !important;
      text-overflow:clip !important;
      overflow-wrap:normal !important;
    }
    #tfPlayerProfileScreen .tf-player-role-item small {
      font-size:9px !important;
    }
    #tfPlayerProfileScreen .tf-player-role-stars {
      font-size:10px !important;
      line-height:1.1 !important;
    }
    #tfPlayerProfileScreen .tf-player-radar-label {
      font-size:9.5px !important;
    }
    #tfPlayerProfileScreen .tf-player-stat-table {
      font-size:9.5px !important;
    }
    #tfPlayerProfileScreen .tf-player-stat-table th,
    #tfPlayerProfileScreen .tf-player-stat-table td {
      padding:7px 4px !important;
    }
    #tfPlayerProfileScreen .tf-player-rating-line {
      font-size:9.5px !important;
    }
    #tfPlayerProfileScreen .tf-player-profile-footer-note {
      font-size:8.5px !important;
      line-height:1.3 !important;
    }
  }


  /* TF_PLAYER_PROFILE_COMPACT_DENSITY_4: compact landscape dossier while preserving every field. */
  @media (orientation:landscape) and (max-height:680px) and (min-width:720px) {
    #tfPlayerProfileScreen { padding:5px !important; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar { gap:5px !important; margin-bottom:4px !important; }
    #tfPlayerProfileScreen .tf-player-profile-toolbar button { min-height:28px !important; padding:4px 8px !important; font-size:9.5px !important; }
    #tfPlayerProfileScreen .tf-player-profile-kicker { font-size:7.5px !important; letter-spacing:.1em !important; }

    #tfPlayerProfileScreen .tf-player-profile-hero {
      grid-template-columns:minmax(0,1.58fr) minmax(225px,1fr) !important; gap:5px !important;
    }
    #tfPlayerProfileScreen .tf-player-dossier { min-height:102px !important; padding:6px !important; }
    #tfPlayerProfileScreen .tf-player-dossier-top { gap:7px !important; }
    #tfPlayerProfileScreen .tf-player-avatar.tf-player-portrait {
      flex-basis:72px !important; width:72px !important; min-width:72px !important;
      height:84px !important; border-radius:8px !important;
    }
    #tfPlayerProfileScreen .tf-player-name {
      font-size:clamp(15px,1.65vw,20px) !important; line-height:1.08 !important; margin-bottom:3px !important;
    }
    #tfPlayerProfileScreen .tf-player-header-positions { margin-bottom:3px !important; font-size:10px !important; line-height:1.15 !important; }
    #tfPlayerProfileScreen .tf-player-subtitle { font-size:8px !important; line-height:1.2 !important; }
    #tfPlayerProfileScreen .tf-player-source { margin-top:3px !important; padding:2px 5px !important; font-size:7px !important; }
    #tfPlayerProfileScreen .tf-player-rating-line { gap:5px !important; margin-top:4px !important; font-size:8.5px !important; }
    #tfPlayerProfileScreen .tf-player-stars { font-size:12px !important; letter-spacing:.5px !important; }
    #tfPlayerProfileScreen .tf-player-rating-line b { font-size:8.5px !important; }
    #tfPlayerProfileScreen .tf-player-ability-line { gap:4px !important; margin-top:4px !important; }
    #tfPlayerProfileScreen .tf-player-ability-line span { gap:4px !important; padding:3px 5px !important; font-size:7.5px !important; }
    #tfPlayerProfileScreen .tf-player-ability-line b { font-size:11px !important; }
    #tfPlayerProfileScreen .tf-player-role { gap:5px !important; margin-top:5px !important; padding-top:4px !important; }
    #tfPlayerProfileScreen .tf-player-primary-position { font-size:13px !important; }
    #tfPlayerProfileScreen .tf-player-position-caption { font-size:7.5px !important; letter-spacing:.05em !important; }

    #tfPlayerProfileScreen .tf-player-facts {
      gap:3px !important; padding:4px !important; grid-template-columns:repeat(2,minmax(0,1fr)) !important;
    }
    #tfPlayerProfileScreen .tf-player-club-header {
      min-height:25px !important; gap:6px !important; padding:1px 2px 4px !important; font-size:12px !important;
    }
    #tfPlayerProfileScreen .tf-player-club-crest {
      flex-basis:26px !important; width:26px !important; height:26px !important; border-radius:6px !important; font-size:8px !important;
    }
    #tfPlayerProfileScreen .tf-player-fact { min-height:30px !important; padding:3px 5px !important; border-radius:7px !important; }
    #tfPlayerProfileScreen .tf-player-fact strong { font-size:10px !important; line-height:1.1 !important; }
    #tfPlayerProfileScreen .tf-player-fact span { margin-top:2px !important; font-size:6.5px !important; line-height:1.1 !important; }
    #tfPlayerProfileScreen .tf-player-fact small { margin-top:2px !important; font-size:6.5px !important; line-height:1.1 !important; }

    #tfPlayerProfileScreen .tf-player-main-grid {
      grid-template-columns:minmax(145px,.72fr) minmax(0,2.4fr) minmax(165px,.86fr) !important; gap:5px !important;
    }
    #tfPlayerProfileScreen .tf-player-position-card { padding:6px !important; }
    #tfPlayerProfileScreen .tf-player-position-card .tf-player-pitch { min-height:100px !important; max-height:116px !important; }
    #tfPlayerProfileScreen .tf-player-section-kicker,
    #tfPlayerProfileScreen .tf-player-profile-section-title {
      margin-bottom:4px !important; font-size:10px !important; line-height:1.15 !important;
    }
    #tfPlayerProfileScreen .tf-player-role-heading { margin-top:5px !important; }
    #tfPlayerProfileScreen .tf-player-role-list { gap:3px !important; }
    #tfPlayerProfileScreen .tf-player-role-item { min-height:28px !important; padding:3px 4px !important; gap:3px !important; }
    #tfPlayerProfileScreen .tf-player-role-item b { font-size:8.8px !important; line-height:1.15 !important; }
    #tfPlayerProfileScreen .tf-player-role-item small { font-size:7.5px !important; }
    #tfPlayerProfileScreen .tf-player-role-stars { font-size:9px !important; }

    #tfPlayerProfileScreen .tf-player-attribute-panel { padding:6px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-panel .tf-player-profile-section-title { margin:0 0 4px !important; font-size:10px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-groups { grid-template-columns:repeat(3,minmax(0,1fr)) !important; gap:3px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-group { min-width:0 !important; padding:4px !important; border-radius:6px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-group h3 {
      min-height:19px !important; margin:0 0 3px !important; font-size:8px !important; line-height:1.15 !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-grid { gap:2px !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head {
      min-height:18px !important; gap:3px !important; padding:2px 3px !important; font-size:8px !important; line-height:1.1 !important;
    }
    #tfPlayerProfileScreen .tf-player-attribute-head span { font-size:8px !important; line-height:1.1 !important; }
    #tfPlayerProfileScreen .tf-player-attribute-head strong {
      flex:0 0 18px !important; min-width:18px !important; width:18px !important;
      height:17px !important; padding:1px 0 !important; font-size:8px !important; line-height:15px !important;
    }

    #tfPlayerProfileScreen .tf-player-radar-panel { padding:6px !important; gap:3px !important; }
    #tfPlayerProfileScreen .tf-player-radar { max-height:136px !important; }
    #tfPlayerProfileScreen .tf-player-radar-label { font-size:8px !important; }
    #tfPlayerProfileScreen .tf-player-physical-facts { gap:4px !important; }
    #tfPlayerProfileScreen .tf-player-physical-facts span,
    #tfPlayerProfileScreen .tf-player-physical-facts b { font-size:8px !important; }

    #tfPlayerProfileScreen .tf-player-bottom-grid {
      grid-template-columns:minmax(0,.92fr) minmax(0,1.55fr) !important; gap:6px !important;
    }
    #tfPlayerProfileScreen .tf-player-personal-panel,
    #tfPlayerProfileScreen .tf-player-statistics-panel { padding:6px !important; }
    #tfPlayerProfileScreen .tf-player-personal-row { padding:4px 0 !important; font-size:8.5px !important; }
    #tfPlayerProfileScreen .tf-player-stat-table { font-size:8px !important; }
    #tfPlayerProfileScreen .tf-player-stat-table th,
    #tfPlayerProfileScreen .tf-player-stat-table td { padding:4px 3px !important; }
    #tfPlayerProfileScreen .tf-player-empty-note { margin-top:4px !important; font-size:7.5px !important; }
    #tfPlayerProfileScreen .tf-player-profile-footer { gap:5px !important; margin-top:6px !important; padding-top:5px !important; }
    #tfPlayerProfileScreen .tf-player-profile-footer button { min-height:28px !important; padding:4px 8px !important; font-size:9px !important; }
    #tfPlayerProfileScreen .tf-player-profile-footer-note { font-size:8px !important; line-height:1.2 !important; }
  }
  /* End TF_PLAYER_PROFILE_COMPACT_DENSITY_4. */




  /* Always-visible exit control; preserve the page that opened the player dossier. */
  #tfPlayerProfileScreen .tf-player-profile-toolbar {
    position:sticky !important;
    top:0 !important;
    z-index:40 !important;
    padding:7px 8px !important;
    border-bottom:1px solid rgba(112,164,196,.22) !important;
    border-radius:0 0 9px 9px !important;
    background:rgba(7,18,31,.96) !important;
    backdrop-filter:blur(12px);
  }
  #tfPlayerProfileScreen .tf-player-profile-toolbar button {
    min-height:40px !important;
    padding:8px 13px !important;
    border:1px solid rgba(113,190,218,.48) !important;
    border-radius:8px !important;
    background:linear-gradient(120deg,#1d5571,#203e62) !important;
    color:#f1f8ff !important;
    font-size:10px !important;
    font-weight:900 !important;
    white-space:nowrap !important;
  }
  #tfPlayerProfileScreen .tf-player-profile-toolbar button:focus-visible {
    outline:2px solid #65d8bc !important;
    outline-offset:2px !important;
  }
  /* TF_PLAYER_PROFILE_TABS_REMOVED_1: profile content uses one continuous vertical scroll. */


  /* TacticForge FM visual refresh · graphite / deep teal / soft mint. */
  :root {
    color-scheme:dark;
    --bg:#0a1118;
    --panel:#141f28;
    --panel2:#1b2b35;
    --text:#edf4f3;
    --muted:#9aadb2;
    --green:#63c2ae;
    --line:#334b53;
    --gold:#d8bd82;
    --red:#dc8282;
    --tf-bg:#0a1118;
    --tf-panel:#141f28;
    --tf-panel-raised:#1a2932;
    --tf-line:#344b53;
    --tf-accent:#68c4b0;
  }
  html,body {
    background:
      radial-gradient(ellipse at 76% -18%,rgba(55,119,112,.18),transparent 43%),
      linear-gradient(145deg,#0d171e 0%,#0a1118 60%,#080e14 100%) !important;
    color:#edf4f3 !important;
  }
  body { color:#edf4f3 !important; }
  .app { background:transparent !important; }
  .top {
    background:rgba(10,18,24,.96) !important;
    border-bottom:1px solid rgba(99,145,143,.28) !important;
    box-shadow:0 6px 22px rgba(0,0,0,.16) !important;
  }
  .brand { color:#e7f0ef !important; }
  .brand span { color:#69c7b2 !important; }
  .topmeta { color:#9cafb3 !important; }
  .badge {
    border-color:rgba(104,169,157,.32) !important;
    color:#b9e5d8 !important;
    background:rgba(32,75,70,.34) !important;
  }
  #tfTopNextDay {
    border:1px solid rgba(115,210,188,.42) !important;
    border-radius:9px !important;
    background:linear-gradient(135deg,#398f83,#286f6d) !important;
    color:#f1fffb !important;
    box-shadow:0 5px 16px rgba(25,107,96,.2) !important;
  }
  #tfTopNextDay:hover { filter:brightness(1.08) !important; }
  #tf-fm-rail {
    background:linear-gradient(180deg,#0d1921 0%,#0a141c 100%) !important;
    border-right:1px solid rgba(94,145,141,.28) !important;
    box-shadow:8px 0 25px rgba(0,0,0,.14) !important;
  }
  .tf-fm-brand-caption { color:#91aaa9 !important; }
  .tf-fm-rail-sep { background:rgba(104,153,148,.22) !important; }
  .tf-fm-rail-btn {
    color:#91a6aa !important;
    transition:background .16s ease,color .16s ease,border-color .16s ease !important;
  }
  .tf-fm-rail-btn:hover,
  .tf-fm-rail-btn.active {
    color:#e9f5f2 !important;
    background:rgba(69,151,134,.19) !important;
  }
  .tf-fm-rail-btn.active::before {
    background:#67c6b0 !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn {
    color:#91a6aa !important;
  }
  #tfCareerNavGroup > .nav.tf-fm-native-nav > button.tf-fm-rail-btn.active {
    color:#effaf7 !important;
    background:rgba(69,151,134,.19) !important;
    box-shadow:inset 3px 0 #67c6b0 !important;
  }
  .panel,.card,.club,.playercard,.metric,.stat,.notice,.tablewrap {
    border-color:rgba(92,132,137,.28) !important;
    background:linear-gradient(155deg,#172630 0%,#111d26 100%) !important;
    color:#e8f0ef !important;
    box-shadow:inset 0 1px 0 rgba(230,247,241,.025) !important;
  }
  .metric small,.stat small,.muted,.club small {
    color:#9aadb2 !important;
  }
  .nav { background:#0d1921 !important;border-color:rgba(92,132,137,.28) !important; }
  .nav button { color:#b7c8c8 !important; }
  .nav button.active {
    border-color:rgba(98,189,168,.32) !important;
    background:rgba(54,128,112,.24) !important;
    color:#b9f1df !important;
  }
  th {
    background:#1b2c35 !important;
    color:#a9c5c2 !important;
    border-color:rgba(92,132,137,.3) !important;
  }
  td {
    border-color:rgba(92,132,137,.19) !important;
    color:#e0eae8 !important;
  }
  tr:hover td { background:rgba(66,124,115,.12) !important; }
  input,select,textarea {
    background:#101c24 !important;
    border-color:rgba(103,149,150,.36) !important;
    color:#edf4f3 !important;
  }
  input:focus,select:focus,textarea:focus {
    border-color:#6bc6b1 !important;
    outline:2px solid rgba(107,198,177,.15) !important;
  }
  button.secondary,
  .tf-cm-box button,
  .tf-cm-box select {
    border-color:rgba(103,149,150,.34) !important;
    background:#233640 !important;
    color:#e6f0ee !important;
  }
  button:not(.secondary):not(.tf-fm-rail-btn):not(.tf-table-tab):not(.tf-awards-tab) {
    background-image:linear-gradient(135deg,#398f83,#286f6d) !important;
    border-color:rgba(112,201,181,.38) !important;
    color:#f1fffb !important;
  }
  button:focus-visible {
    outline:2px solid #78d7c1 !important;
    outline-offset:2px !important;
  }
  #page-home .tf-overview-dashboard {
    grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr) !important;
    gap:11px !important;
    padding:10px !important;
    border-color:rgba(98,152,145,.34) !important;
    background:
      radial-gradient(ellipse at 74% 0,rgba(56,135,119,.14),transparent 39%),
      linear-gradient(145deg,#111f29 0%,#0d1922 70%,#0a141c 100%) !important;
    box-shadow:0 13px 30px rgba(0,0,0,.2),inset 0 1px 0 rgba(225,243,235,.03) !important;
  }
  #page-home .tf-overview-match-card {
    border-color:rgba(105,176,163,.38) !important;
    background:
      radial-gradient(ellipse at 14% 0,rgba(57,146,128,.19),transparent 45%),
      linear-gradient(150deg,#172b35 0%,#101e27 76%) !important;
    box-shadow:inset 0 1px 0 rgba(226,242,235,.04),0 8px 20px rgba(0,0,0,.13) !important;
  }
  #page-home .tf-match-kicker,
  #page-home .tf-world-news-kicker {
    color:#80cdbb !important;
  }
  #page-home .tf-match-panel-header h2,
  #page-home .tf-world-news-header h2 {
    color:#edf5f2 !important;
  }
  #page-home .tf-match-next-button {
    border-color:rgba(112,173,164,.4) !important;
    background:linear-gradient(135deg,#2c5e61,#264b53) !important;
    color:#effaf7 !important;
  }
  #page-home .tf-next-match-meta span {
    border-color:rgba(101,154,151,.27) !important;
    background:rgba(30,57,65,.7) !important;
    color:#c0d2d1 !important;
  }
  #page-home .tf-next-match-meta .tf-match-countdown {
    border-color:rgba(95,183,148,.34) !important;
    background:rgba(39,112,89,.18) !important;
    color:#9ce0c4 !important;
  }
  #page-home .tf-fixture-team {
    border-color:rgba(97,151,148,.24) !important;
    background:linear-gradient(145deg,rgba(32,66,73,.72),rgba(17,35,43,.94)) !important;
  }
  #page-home .tf-fixture-team.is-away {
    background:linear-gradient(145deg,rgba(29,75,65,.54),rgba(16,35,39,.94)) !important;
  }
  #page-home .tf-team-mark {
    border-color:rgba(111,190,173,.34) !important;
    background:linear-gradient(145deg,#397d75,#234d50) !important;
    color:#f0fbf7 !important;
    box-shadow:0 5px 14px rgba(0,0,0,.2) !important;
  }
  #page-home .tf-fixture-team.is-away .tf-team-mark {
    border-color:rgba(111,191,157,.32) !important;
    background:linear-gradient(145deg,#478d72,#285a4c) !important;
  }
  #page-home .tf-world-news-sidebar {
    border-color:rgba(82,137,132,.3) !important;
    background:
      radial-gradient(ellipse at 100% 0,rgba(45,126,108,.13),transparent 42%),
      linear-gradient(155deg,#14252e 0%,#0e1b24 100%) !important;
    box-shadow:inset 0 1px 0 rgba(226,242,235,.025) !important;
  }
  #page-home .tf-world-news-sidebar .tf-world-news-item,
  #page-home .tf-world-news-sidebar .tf-world-news-lead {
    border-color:rgba(94,145,140,.28) !important;
    background:rgba(12,28,34,.72) !important;
  }
  #page-home .tf-world-news-sidebar .tf-world-news-item strong,
  #page-home .tf-world-news-sidebar .tf-world-news-lead h3 {
    color:#eaf4f0 !important;
  }
  #page-home .tf-world-news-sidebar .tf-world-news-lead p,
  #page-home .tf-world-news-sidebar .tf-world-news-item p {
    color:#9cb4b2 !important;
  }
  #tf-career-match-modal {
    background:#0a131a !important;
  }
  .tf-cm-box {
    border-color:rgba(89,142,137,.34) !important;
    background:linear-gradient(155deg,#152630,#101c24) !important;
  }
  .tf-cm-topbar {
    border-color:rgba(95,148,142,.3) !important;
    background:#101e26 !important;
  }
  .tf-cm-title { color:#edf5f2 !important; }
  .tf-cm-sub { color:#9db4b1 !important; }
  @media(max-width:680px) {
    #page-home .tf-overview-dashboard { grid-template-columns:minmax(0,1fr) !important; }
  }
  @media(orientation:landscape) and (max-height:520px) {
    #page-home .tf-overview-dashboard {
      grid-template-columns:minmax(0,1.12fr) minmax(0,.88fr) !important;
      gap:7px !important;
      padding:7px !important;
    }
  }

</style>

<aside id="tf-fm-rail" aria-label="Навигация FM">
  <div class="tf-fm-brand" aria-label="TacticForge FM">
    <img class="tf-fm-brand-mark" src="./branding/tf-launcher.webp" alt="TacticForge FM — эмблема TF" width="46" height="46">
    <div class="tf-fm-brand-caption">MANAGER</div>
  </div>
  <div id="tfCareerNavGroup" style="display:flex;flex-direction:column;align-items:center;gap:3px;width:100%;"></div>
  <div id="tfCareerNavSep" class="tf-fm-rail-sep" style="display:none;"></div>
  <button id="tfNavHub" class="tf-fm-rail-btn" type="button" title="Pre-Match Hub">
    <span class="ico">◎</span>
    <span>Матч</span>
  </button>
  <button id="tfNavTactics" class="tf-fm-rail-btn" type="button" title="Тактика">
    <span class="ico">❖</span>
    <span>Тактика</span>
  </button>
  <button id="tfNavMatch" class="tf-fm-rail-btn" type="button" title="2D Поле">
    <span class="ico">▶</span>
    <span>2D</span>
  </button>
</aside>

<div id="tf-career-match-modal" role="dialog" aria-modal="true" aria-label="Pre-Match Hub и 2D-матч">
  <div class="tf-cm-box">
    <div class="tf-cm-topbar">
      <div class="tf-cm-title-wrap">
        <span id="tfHubHeaderClub" class="tf-cm-title">Arsenal · Pre-Match Hub</span>
        <span id="tfHubHeaderDate" class="tf-cm-sub">01.07.2026 · Premier League</span>
      </div>
      <div class="tf-cm-actions">
        <button id="tfSwitchHubBtn" type="button" title="Открыть тактический центр">Тактика</button>
        <button id="tfStart2DBtn" class="tf-go-btn" type="button">Начать матч</button>
        <button id="tfPostMatchContinue" type="button" class="tf-postmatch-continue-top" hidden>Продолжить</button>
      </div>
    </div>

    <div id="tf-prematch-stage">
      <div class="tf-hub-grid">
        <div class="tf-hub-col">
          <div class="tf-hub-card">
            <div id="tfHubComp" class="tf-hub-comp">PREMIER LEAGUE · PRE-MATCH HUB</div>
            <div class="tf-vs-row">
              <div>
                <div id="tfHubHomeName" class="tf-team-name">Arsenal</div>
                <div id="tfHubHomeStars" class="tf-stars">★★★★☆</div>
                <div id="tfHubHomeForm" class="tf-form-row"></div>
              </div>
              <div class="tf-vs-text">VS</div>
              <div>
                <div id="tfHubAwayName" class="tf-team-name">Chelsea</div>
                <div id="tfHubAwayStars" class="tf-stars">★★★★☆</div>
                <div id="tfHubAwayForm" class="tf-form-row"></div>
              </div>
            </div>
            <div class="tf-venue-bar">
              <span id="tfHubStadium">Emirates Stadium</span>
              <span id="tfHubWeather">Ясно · 21°C</span>
            </div>
          </div>

          <div id="tfPlanCard" class="tf-hub-card">
            <div class="tf-hub-comp">ТАКТИЧЕСКАЯ УСТАНОВКА</div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center;">
              <div class="tf-meta-list">
                <div class="tf-meta-lbl">Схема и настрой</div>
                <div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">
                  <select id="tfCmFormation" title="Схема">
                    <option value="4-3-3">4-3-3</option>
                    <option value="4-4-2">4-4-2</option>
                    <option value="4-2-3-1">4-2-3-1</option>
                    <option value="3-4-2-1">3-4-2-1</option>
                    <option value="4-1-4-1">4-1-4-1</option>
                  </select>
                  <select id="tfCmMentality" title="Тактика">
                    <option value="balanced">Баланс</option>
                    <option value="attacking">Атака</option>
                    <option value="defensive">Оборона</option>
                  </select>
                </div>
              </div>
              <div id="tfHomeMiniPitch" class="tf-mini-pitch" role="img" aria-label="Расстановка 4-3-3">
                <div class="tf-pitch-line"><span class="tf-pos-pill home">LW</span><span class="tf-pos-pill home">ST</span><span class="tf-pos-pill home">RW</span></div>
                <div class="tf-pitch-line"><span class="tf-pos-pill home">LCM</span><span class="tf-pos-pill home">CDM</span><span class="tf-pos-pill home">RCM</span></div>
                <div class="tf-pitch-line"><span class="tf-pos-pill home">LB</span><span class="tf-pos-pill home">LCB</span><span class="tf-pos-pill home">RCB</span><span class="tf-pos-pill home">RB</span></div>
                <div class="tf-pitch-line"><span class="tf-pos-pill home">GK</span></div>
              </div>
            </div>
          </div>
        </div>


      </div>
      <section id="tfPrematchSquadCard" class="tf-hub-card tf-prematch-squad-card" aria-label="Состав на матч">
        <div class="tf-prematch-squad-head">
          <div>
            <div class="tf-hub-comp">СОСТАВ НА МАТЧ · СТАРТОВЫЕ 11 И ЗАПАСНЫЕ</div>
            <div id="tfPreMatchSquadCount" class="tf-prematch-squad-count">Стартовый состав · 0/11</div>
          </div>
          <div id="tfPreMatchSquadStatus" class="tf-prematch-squad-status" aria-live="polite">
            Выбери игрока в старте, затем запасного.
          </div>
        </div>
        <div class="tf-prematch-squad-grid">
          <section>
            <div class="tf-prematch-squad-title">СТАРТОВЫЕ 11 · НАЖМИ ДЛЯ ВЫБОРА</div>
            <div id="tfPrematchStarters" class="tf-prematch-squad-list" role="list"></div>
          </section>
          <section>
            <div class="tf-prematch-squad-title">ЗАПАСНЫЕ · 7 ИГРОКОВ В ЗАЯВКЕ</div>
            <div id="tfPrematchBench" class="tf-prematch-squad-list" role="list"></div>
          </section>
        </div>
      </section>
    </div>

    <div id="tf-live-stage" class="hidden">
      <div class="tf-cm-bar">
        <button id="tfCmToggle" type="button">Пауза</button>
        <button id="tfCmSpeed" type="button" aria-label="Скорость матча: 1x" title="Переключить скорость матча (1x, 2x, 4x)">1x</button>
        <div class="tf-cm-score">
          <span id="tfLiveHome" style="color:#f87171;">Arsenal</span>
          <span id="tfLiveScore">0 : 0</span>
          <span id="tfLiveAway" style="color:#38bdf8;">Chelsea</span>
        </div>
        <span id="tfLiveStatus" class="tf-cm-status tf-sr-only-status" role="status" aria-live="polite">Матч идёт</span>
        <button id="tfCmReplay" type="button" disabled hidden>▶ Повтор гола</button>
      </div>
      <section id="tfHalftimePanel" class="tf-halftime-panel hidden" role="dialog" aria-label="Перерыв">
        <div class="tf-halftime-main">
          <div class="tf-halftime-intro">
            <div class="tf-halftime-kicker">45' · ПЕРЕРЫВ</div>
            <h2>План на второй тайм</h2>
            <p id="tfHalftimeScore">0 : 0</p>
            <span>Оцени ход игры и выбери настрой команды.</span>
          </div>
          <div id="tfHalftimeStatsWrap" class="tf-halftime-stats-wrap">
            <div class="tf-halftime-section-kicker">СТАТИСТИКА ПЕРВОГО ТАЙМА</div>
            <div id="tfHalftimeStats" class="tf-halftime-stats" aria-live="polite"></div>
          </div>
        </div>
        <div class="tf-halftime-plan-wrap">
          <div class="tf-halftime-section-kicker">УСТАНОВКА НА ВТОРОЙ ТАЙМ</div>
          <div class="tf-halftime-plan-options" role="group" aria-label="Выбор командной установки">
            <button type="button" data-tf-halftime-mentality="balanced" aria-pressed="true">Баланс</button>
            <button type="button" data-tf-halftime-mentality="attacking" aria-pressed="false">Атака</button>
            <button type="button" data-tf-halftime-mentality="defensive" aria-pressed="false">Оборона</button>
          </div>
          <small id="tfHalftimePlanStatus" class="tf-halftime-plan-status">Текущая установка: Баланс</small>
        </div>
        <button id="tfResumeSecondHalf" type="button">Начать второй тайм</button>
      </section>
      <canvas id="tfCareerCanvas" width="1050" height="500" tabindex="0"
        aria-label="Игровое поле. Нажмите на футболиста, чтобы увидеть его имя и позицию."></canvas>
      <div id="tfSelectedPlayerInfo" class="tf-selected-player-info" aria-live="polite">
        Нажмите на футболиста на поле, чтобы посмотреть его профиль.
      </div>
      <details id="tfLiveControlDrawer" class="tf-live-control-drawer">
        <summary aria-label="Открыть тактические настройки матча"><span>ТАКТИКА</span><small>Команды</small></summary>
        <div class="tf-live-tools">
          <section class="tf-live-tool-card" aria-label="Тактика во время матча">
            <div class="tf-live-tool-title">ТАКТИКА ВО ВРЕМЯ МАТЧА</div>
            <div class="tf-live-tool-grid">
              <label>Расстановка
                <input type="hidden" id="tfLiveFormation" value="4-3-3">
                <div class="tf-live-choice" id="tfLiveFormationChoice" data-tf-live-choice="formation">
                  <button type="button" class="tf-live-choice-trigger" id="tfLiveFormationTrigger"
                    aria-haspopup="listbox" aria-expanded="false">
                    <span id="tfLiveFormationLabel">4-3-3</span><span class="tf-live-choice-chevron">▾</span>
                  </button>
                  <div class="tf-live-choice-menu" id="tfLiveFormationMenu" role="listbox" hidden>
                    <button type="button" role="option" data-value="4-3-3" aria-selected="true">4-3-3</button>
                    <button type="button" role="option" data-value="4-4-2" aria-selected="false">4-4-2</button>
                    <button type="button" role="option" data-value="4-2-3-1" aria-selected="false">4-2-3-1</button>
                    <button type="button" role="option" data-value="3-4-2-1" aria-selected="false">3-4-2-1</button>
                    <button type="button" role="option" data-value="4-1-4-1" aria-selected="false">4-1-4-1</button>
                  </div>
                </div>
              </label>
              <label>Настрой
                <input type="hidden" id="tfLiveMentality" value="balanced">
                <div class="tf-live-choice" id="tfLiveMentalityChoice" data-tf-live-choice="mentality">
                  <button type="button" class="tf-live-choice-trigger" id="tfLiveMentalityTrigger"
                    aria-haspopup="listbox" aria-expanded="false">
                    <span id="tfLiveMentalityLabel">Баланс</span><span class="tf-live-choice-chevron">▾</span>
                  </button>
                  <div class="tf-live-choice-menu" id="tfLiveMentalityMenu" role="listbox" hidden>
                    <button type="button" role="option" data-value="balanced" aria-selected="true">Баланс</button>
                    <button type="button" role="option" data-value="attacking" aria-selected="false">Атака</button>
                    <button type="button" role="option" data-value="defensive" aria-selected="false">Оборона</button>
                  </div>
                </div>
              </label>
            </div>
            <div class="tf-live-tool-actions">
              <button id="tfApplyLiveTactic" type="button">Применить тактику</button>
              <span id="tfLiveTacticStatus" class="tf-live-tool-status">Можно менять по ходу игры</span>
            </div>
          </section>
        </div>
      </details>
      <div id="tfLiveLog" class="tf-cm-log">Стартовый свисток</div>
    </div>
    <div id="tf-postmatch-stage" class="hidden" aria-label="Итоги матча">
      <section class="tf-postmatch-summary">
        <div class="tf-postmatch-kicker">TacticForge FM · ПОСЛЕ МАТЧА</div>
        <div class="tf-postmatch-heading">Итоги матча</div>
        <div class="tf-postmatch-scoreline">
          <strong id="tfPostMatchHomeName">Команда хозяев</strong>
          <div id="tfPostMatchScore" class="tf-postmatch-score">0 : 0</div>
          <strong id="tfPostMatchAwayName">Команда гостей</strong>
        </div>
        <div id="tfPostMatchResult" class="tf-postmatch-result">Финальный свисток</div>
      <div id="tfPostMatchGoalList" class="tf-postmatch-goal-list" hidden></div>
      </section>
      <section class="tf-postmatch-stats-card">
        <div class="tf-postmatch-kicker">ПОЛНЫЙ ОТЧЁТ</div>
        <div class="tf-postmatch-heading">Статистика матча</div>
        <div id="tfLiveStats" class="tf-cm-stats tf-postmatch-stats"></div>
      </section>
      <div class="tf-postmatch-actions">
        <button id="tfPostMatchReplay" type="button" disabled hidden>▶ Повтор гола</button>
        <button id="tfPostMatchReturnPitch" type="button">Посмотреть поле</button>
        <button id="tfPostMatchNextMatch" type="button">Следующий матч</button>
      </div>
    </div>
  </div>
</div>

<script src="js/tacticforge_match_engine.js"></script>
<script src="js/tacticforge_match_fx.js"></script>
<script id="tf-career-match-script">
(function () {
  "use strict";
  var RIVALS = [
    { name: "Chelsea", stars: "★★★★☆", style: "Контроль мяча", form: "4-3-3", key: "Palmer, C", strengths: "• Темп атак<br>• Прессинг<br>• Форма", weaknesses: "• Зоны за спиной флангов" },
    { name: "Liverpool", stars: "★★★★★", style: "Высокий прессинг", form: "4-3-3", key: "Salah, M", strengths: "• Скорость флангов<br>• Контратаки<br>• Реализация", weaknesses: "• Высокая линия защиты" },
    { name: "Man City", stars: "★★★★★", style: "Позиционный контроль", form: "4-2-3-1", key: "Haaland, E", strengths: "• Владение мячом<br>• Давление в штрафной<br>• Стандарты", weaknesses: "• Быстрые вертикальные выпады" },
    { name: "Tottenham", stars: "★★★★☆", style: "Вертикальный футбол", form: "4-2-3-1", key: "Son, H", strengths: "• Скорость перехода<br>• Фланговые рывки<br>• Стандарты", weaknesses: "• Оборона при позиционных атаках" },
    { name: "Newcastle", stars: "★★★★☆", style: "Силовой прессинг", form: "4-3-3", key: "Isak, A", strengths: "• Физика и единоборства<br>• Темп дома<br>• Стандарты", weaknesses: "• Усталость к концовке" }
  ];
  var FORMS = [
    ["W", "W", "D", "W", "L"],
    ["W", "D", "W", "W", "D"],
    ["D", "W", "L", "W", "W"],
    ["L", "W", "D", "L", "W"]
  ];

  var CAREER_LABELS = [
    { key: "обзор", page: "home", label: "Обзор", ico: "▤" },
    { key: "клубы и лиги", page: "clubs", label: "Лиги", ico: "🏟" },
    { key: "футболисты", page: "squad", label: "Состав", ico: "👥" },
    { key: "календарь", page: "calendar", label: "График", ico: "📅" },
    { key: "турнирная таблица", page: "table", label: "Таблица", ico: "🏆" },
    { key: "трансферы", page: "transfers", label: "Трансферы", ico: "⇄" },
    { key: "сохранение", page: "save", label: "Сейв", ico: "💾" }
  ];
  if (document.body) {
    document.body.classList.add("tf-fm-has-rail");
  }

  var modal = document.getElementById("tf-career-match-modal");
  var careerNavGroup = document.getElementById("tfCareerNavGroup");
  var careerNavSep = document.getElementById("tfCareerNavSep");
  var navHub = document.getElementById("tfNavHub");
  var navTactics = document.getElementById("tfNavTactics");
  var navMatch = document.getElementById("tfNavMatch");
  var planCard = document.getElementById("tfPlanCard");

  var switchHubBtn = document.getElementById("tfSwitchHubBtn");
  var start2DBtn = document.getElementById("tfStart2DBtn");
  var prematchStage = document.getElementById("tf-prematch-stage");
  var liveStage = document.getElementById("tf-live-stage");
  var postMatchStage = document.getElementById("tf-postmatch-stage");

  var toggleBtn = document.getElementById("tfCmToggle");
  var speedBtn = document.getElementById("tfCmSpeed");
  var replayBtn = document.getElementById("tfCmReplay");
  var postMatchReplayBtn = document.getElementById("tfPostMatchReplay");
  var postMatchContinueBtn = document.getElementById("tfPostMatchContinue");
  var halftimePanel = document.getElementById("tfHalftimePanel");
  var halftimeScoreEl = document.getElementById("tfHalftimeScore");
  var halftimeStatsEl = document.getElementById("tfHalftimeStats");
  var halftimePlanStatusEl = document.getElementById("tfHalftimePlanStatus");
  var resumeSecondHalfBtn = document.getElementById("tfResumeSecondHalf");
  var halftimeRefreshGuard = false;
  var replayPlaybackActive = false;
  var replayReturnToReport = false;
  var replayResumeMatch = false;
  var selForm = document.getElementById("tfCmFormation");
  var selMent = document.getElementById("tfCmMentality");
  var homeEl = document.getElementById("tfLiveHome");
  var awayEl = document.getElementById("tfLiveAway");
  var scoreEl = document.getElementById("tfLiveScore");
  var statusEl = document.getElementById("tfLiveStatus");
  var statsEl = document.getElementById("tfLiveStats");
  var logEl = document.getElementById("tfLiveLog");
  var canvas = document.getElementById("tfCareerCanvas");
  var selectedPlayerInfoEl = document.getElementById("tfSelectedPlayerInfo");
  var liveFormationEl = document.getElementById("tfLiveFormation");
  var liveMentalityEl = document.getElementById("tfLiveMentality");
  var liveFormationChoiceSync = bindLiveChoice(
    liveFormationEl,
    document.getElementById("tfLiveFormationChoice"),
    document.getElementById("tfLiveFormationTrigger"),
    document.getElementById("tfLiveFormationMenu"),
    document.getElementById("tfLiveFormationLabel")
  );
  var liveMentalityChoiceSync = bindLiveChoice(
    liveMentalityEl,
    document.getElementById("tfLiveMentalityChoice"),
    document.getElementById("tfLiveMentalityTrigger"),
    document.getElementById("tfLiveMentalityMenu"),
    document.getElementById("tfLiveMentalityLabel")
  );
  var applyLiveTacticBtn = document.getElementById("tfApplyLiveTactic");
  var liveTacticStatusEl = document.getElementById("tfLiveTacticStatus");

  var hubHeaderClub = document.getElementById("tfHubHeaderClub");
  var hubHeaderDate = document.getElementById("tfHubHeaderDate");
  var hubHomeName = document.getElementById("tfHubHomeName");
  var hubAwayName = document.getElementById("tfHubAwayName");
  var hubHomeForm = document.getElementById("tfHubHomeForm");
  var hubAwayForm = document.getElementById("tfHubAwayForm");
  var hubOppTitle = document.getElementById("tfHubOppTitle");
  var oppStyleEl = document.getElementById("tfOppStyle");
  var oppFormEl = document.getElementById("tfOppForm");
  var oppKeyEl = document.getElementById("tfOppKey");
  var oppStrengthsEl = document.getElementById("tfOppStrengths");
  var oppWeaknessesEl = document.getElementById("tfOppWeaknesses");
  var hubPunditEl = document.getElementById("tfHubPundit");
  var homeMiniPitchEl = document.getElementById("tfHomeMiniPitch");
  var preMatchStartersEl = document.getElementById("tfPrematchStarters");
  var preMatchBenchEl = document.getElementById("tfPrematchBench");
  var preMatchSquadCountEl = document.getElementById("tfPreMatchSquadCount");
  var preMatchSquadStatusEl = document.getElementById("tfPreMatchSquadStatus");

  var selectedPreMatchSlot = "";
  var selectedPreMatchBenchId = "";
  var engine = null;
  var fx = null;
  var rafId = null;
  var running = false;
  var speed = 1;
  var lastTs = 0;
  var lastHudSyncAt = 0;
  var lastHudStatus = "";
  var lastEventText = "";
  var matchCounter = 0;
  var currentRival = RIVALS[0];
  var currentClub = "Arsenal";
  var currentCareerFixture = null;
  var careerFixtureFinalized = false;
  var engineMatchCounter = -1;
  var movedButtons = [];
  var playerProfileOverlay = null;
  var playerProfileCloseBtn = null;

  function isCurrentCareerMatchInProgress() {
    return !!(engine && engineMatchCounter === matchCounter && engine.statusText !== "Матч завершён");
  }

  function closePlayerProfile() {
    if (playerProfileOverlay) playerProfileOverlay.classList.add("hidden");
  }

  function openPlayerProfile(player, clubName) {
    if (!player) return;
    if (!playerProfileOverlay) {
      playerProfileOverlay = document.createElement("div");
      playerProfileOverlay.id = "tfPlayerProfileOverlay";
      playerProfileOverlay.className = "hidden";
      playerProfileOverlay.setAttribute("role","dialog");
      playerProfileOverlay.setAttribute("aria-modal","true");
      playerProfileOverlay.setAttribute("aria-label","Профиль футболиста");
      var card = document.createElement("section");
      card.className = "tf-player-profile-card";
      var head = document.createElement("div");
      head.className = "tf-player-profile-head";
      var shirt = document.createElement("div");
      shirt.className = "tf-player-shirt";
      shirt.id = "tfPlayerProfileNumber";
      var identity = document.createElement("div");
      identity.style.cssText = "flex:1;min-width:0;";
      var name = document.createElement("div");
      name.className = "tf-player-profile-name";
      name.id = "tfPlayerProfileName";
      var meta = document.createElement("div");
      meta.className = "tf-player-profile-meta";
      meta.id = "tfPlayerProfileMeta";
      identity.appendChild(name); identity.appendChild(meta);
      playerProfileCloseBtn = document.createElement("button");
      playerProfileCloseBtn.type = "button";
      playerProfileCloseBtn.id = "tfPlayerProfileClose";
      playerProfileCloseBtn.setAttribute("aria-label","Закрыть профиль");
      playerProfileCloseBtn.textContent = "×";
      playerProfileCloseBtn.addEventListener("click",closePlayerProfile);
      head.appendChild(shirt); head.appendChild(identity); head.appendChild(playerProfileCloseBtn);
      var rating = document.createElement("div");
      rating.className = "tf-player-profile-rating";
      rating.id = "tfPlayerProfileRating";
      var stats = document.createElement("div");
      stats.className = "tf-player-profile-stats";
      stats.id = "tfPlayerProfileStats";
      card.appendChild(head); card.appendChild(rating); card.appendChild(stats);
      playerProfileOverlay.appendChild(card);
      playerProfileOverlay.addEventListener("click",function(event){if(event.target===playerProfileOverlay)closePlayerProfile();});
      var stage = document.getElementById("tf-live-stage");
      if(stage) stage.appendChild(playerProfileOverlay);
    }
    var playerName = String(player.name || player.role || "Футболист").trim();
    var roleName = String(player.tacticalRole || player.role || player.slot || "—").trim();
    playerProfileOverlay.querySelector("#tfPlayerProfileNumber").textContent = String(player.number || "—");
    playerProfileOverlay.querySelector("#tfPlayerProfileName").textContent = playerName;
    playerProfileOverlay.querySelector("#tfPlayerProfileMeta").textContent =
      clubName + " · " + roleName + " · " + (player.side === "home" ? "Основной состав" : "Соперник");
    playerProfileOverlay.querySelector("#tfPlayerProfileRating").textContent =
      "ОБЩИЙ РЕЙТИНГ · " + Math.round(Number(player.rating) || 0);
    var statsEl = playerProfileOverlay.querySelector("#tfPlayerProfileStats");
    statsEl.textContent = "";
    [["Скорость","pace"],["Пас","passing"],["Удар","shooting"],["Видение","vision"],
     ["Техника","technique"],["Дриблинг","dribbling"],["Отбор","tackling"],
     ["Позиция","positioning"],["Выносливость","stamina"]].forEach(function(item){
      var stat=document.createElement("div"); stat.className="tf-player-stat";
      var label=document.createElement("span"); label.textContent=item[0];
      var value=document.createElement("strong"); value.textContent=String(Math.round(Number(player[item[1]])||0));
      stat.appendChild(label); stat.appendChild(value); statsEl.appendChild(stat);
    });
    playerProfileOverlay.classList.remove("hidden");
    if(playerProfileCloseBtn) playerProfileCloseBtn.focus();
  }
  document.addEventListener("keydown",function(event){if(event.key==="Escape")closePlayerProfile();});

  var selectedMatchPlayer = null;
  var selectedMatchPlayerClub = "";

  function findNearestCanvasPlayer(x, y) {
    if (!engine || !Array.isArray(engine.players)) return null;
    var nearest = null;
    var nearestDistance = Infinity;
    engine.players.forEach(function (player) {
      if (!player || !isFinite(Number(player.x)) || !isFinite(Number(player.y))) return;
      var distance = Math.hypot(Number(player.x) - x, Number(player.y) - y);
      if (distance < nearestDistance) {
        nearest = player;
        nearestDistance = distance;
      }
    });
    var hitRadius = Math.max(44, Math.round(Number(engine.height || 500) * 0.085));
    return nearest && nearestDistance <= hitRadius ? nearest : null;
  }

  function handleCanvasPlayerTap(event) {
    if (!event || !engine || !canvas || !selectedPlayerInfoEl || !engine.players) return;
    if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var x = (event.clientX - rect.left) * (engine.width / rect.width);
    var y = (event.clientY - rect.top) * (engine.height / rect.height);
    if (engine.flipHorizontal) x = engine.width - x;
    var nearest = findNearestCanvasPlayer(x, y);
    if (!nearest) return;
    var selected = typeof engine.setSelectedPlayer === "function"
      ? engine.setSelectedPlayer(nearest.id) : nearest;
    if (!selected) return;
    var clubName = selected.side === "home" ? currentClub : currentRival.name;
    var playerName = String(selected.name || selected.role || "Футболист").trim();
    var roleName = String(selected.tacticalRole || selected.role || selected.slot || "—").trim();
    var identityParts = ["#" + selected.number, playerName];
    if (roleName && roleName.toLocaleLowerCase() !== playerName.toLocaleLowerCase()) {
      identityParts.push(roleName);
    }
    selectedMatchPlayer = selected;
    selectedMatchPlayerClub = clubName;
    selectedPlayerInfoEl.textContent = identityParts.join(" · ") +
      " · " + clubName + " · Рейтинг " + Math.round(Number(selected.rating) || 0);
    selectedPlayerInfoEl.classList.add("is-selected");
    selectedPlayerInfoEl.setAttribute("role", "button");
    selectedPlayerInfoEl.setAttribute("tabindex", "0");
    selectedPlayerInfoEl.setAttribute("aria-label", "Открыть профиль футболиста " + playerName);
    selectedPlayerInfoEl.style.cursor = "pointer";
    openPlayerProfile(selected, clubName);
  }

  if (selectedPlayerInfoEl) {
    selectedPlayerInfoEl.addEventListener("click", function () {
      if (selectedMatchPlayer) openPlayerProfile(selectedMatchPlayer, selectedMatchPlayerClub);
    });
    selectedPlayerInfoEl.addEventListener("keydown", function (event) {
      if (selectedMatchPlayer && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        openPlayerProfile(selectedMatchPlayer, selectedMatchPlayerClub);
      }
    });
  }
  if (canvas) {
    canvas.style.touchAction = "manipulation";
    canvas.style.cursor = "pointer";
    if (window.PointerEvent) canvas.addEventListener("pointerup", handleCanvasPlayerTap);
    else canvas.addEventListener("click", handleCanvasPlayerTap);
  }

  function setActiveNav(btn) {
    var all = document.querySelectorAll("#tf-fm-rail .tf-fm-rail-btn");
    for (var i = 0; i < all.length; i++) {
      all[i].classList.toggle("active", all[i] === btn);
    }
  }

  function syncCareerMenuToRail() {
    if (!careerNavGroup) return;
    // Move the real navigation element and its original app.js-bound buttons.
    // No cloned buttons, synthetic clicks, or duplicate routing handlers.
    var nativeNav = document.querySelector(".layout > .nav") ||
      document.querySelector("nav.nav");
    if (!nativeNav) return;

    nativeNav.classList.add("tf-fm-native-nav");
    if (nativeNav.parentElement !== careerNavGroup) {
      careerNavGroup.appendChild(nativeNav);
    }

    // Place the existing tactics button as the third visible rail item:
    // Manager, Save, Tactics, then Inbox. Keep the operation idempotent:
    // syncCareerMenuToRail also runs from a subtree MutationObserver.
    if (navTactics) {
      navTactics.classList.add("tf-fm-rail-btn");
      navTactics.title = "Тактика";
      navTactics.setAttribute("aria-label", "Тактика");

      // Replacing innerHTML on every observer pass creates an endless
      // childList mutation loop. Install the icon only once.
      if (!navTactics.querySelector(".tf-tactics-nav-icon")) {
        navTactics.innerHTML =
          '<span class="tf-tactics-nav-icon" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" focusable="false">' +
              '<rect x="3" y="3" width="18" height="18" rx="2"></rect>' +
              '<path d="M3 12h18M12 3v18"></path>' +
              '<circle cx="12" cy="12" r="3"></circle>' +
              '<path d="m6.5 6.5 2 1.5-2 1.5M17.5 14.5l-2 1.5 2 1.5"></path>' +
            '</svg>' +
          '</span>';
      }

      var saveRailButton = nativeNav.querySelector('button[data-page="save"]');
      if (saveRailButton) {
        // Moving the button to the same position also emits childList
        // records. Do not move it again when it is already in place.
        if (saveRailButton.nextElementSibling !== navTactics) {
          saveRailButton.insertAdjacentElement("afterend", navTactics);
        }
      } else if (navTactics.parentElement !== nativeNav) {
        nativeNav.insertBefore(navTactics, nativeNav.firstChild);
      }
    }

    var buttons = nativeNav.querySelectorAll("button[data-page]");
    movedButtons = [];
    var navNames = {
      home: "Обзор",
      clubs: "Клубы и лиги",
      squad: "Состав",
      training: "Тренировки",
      opponent: "Анализ соперника",
      calendar: "Расписание",
      table: "Турнирная таблица",
      transfers: "Трансферы",
      finance: "Финансы",
      save: "Сохранение",
      manager: "Мой менеджер",
      inbox: "Входящие",
      rankings: "Рейтинг",
      awards: "Награды"
    };
    var navShortLabels = {
      home: "Обзор",
      clubs: "Клубы",
      squad: "Состав",
      opponent: "Анализ",
      calendar: "Календарь",
      table: "Таблица",
      transfers: "Трансферы",
      finance: "Финансы",
      save: "Сейв",
      manager: "Менеджер",
      inbox: "Входящие",
      tactics: "Тактика",
      rankings: "Рейтинг",
      awards: "Награды"
    };

    if (navHub) {
      navHub.dataset.tfLabel = "Матч";
      navHub.title = "Центр матча";
      navHub.setAttribute("aria-label", "Центр матча");
      navHub.classList.add("tf-fm-rail-btn");
    }
    if (navMatch) {
      navMatch.dataset.tfLabel = "2D поле";
      navMatch.title = "2D поле";
      navMatch.setAttribute("aria-label", "2D поле");
      navMatch.classList.add("tf-fm-rail-btn");
    }
    if (navTactics) {
      navTactics.dataset.tfLabel = "Тактика";
      navTactics.title = "Тактика";
    }

    for (var i = 0; i < buttons.length; i++) {
      var button = buttons[i];
      var pageName = button.dataset.page;
      button.type = "button";
      button.classList.add("tf-fm-rail-btn");

      // Keep the unread counter while converting the inbox item to an icon-only rail button.
      if (pageName === "inbox") {
        var inboxBadge = button.querySelector(".tf-inbox-nav-count");
        if (inboxBadge && (button.childNodes.length !== 1 || button.firstChild !== inboxBadge)) {
          button.textContent = "";
          button.appendChild(inboxBadge);
        } else if (!inboxBadge && button.textContent !== "") {
          button.textContent = "";
        }
      } else {
        // Only the squad button has a visible label; other destinations are icons.
        var buttonLabel = pageName === "squad" ? "Состав" : "";
        if (button.textContent !== buttonLabel) {
          button.textContent = buttonLabel;
        }
      }
      button.dataset.tfLabel = navShortLabels[pageName] || navNames[pageName] || pageName;
      // The dedicated #tfNavTactics opens the full tactical centre.
      // Hide only the retired legacy shortcut to avoid two identical menu entries.
      button.classList.toggle("tf-fm-legacy-tactics-hidden", pageName === "tactics");
      button.title = navNames[pageName] || pageName;
      button.setAttribute("aria-label", navNames[pageName] || pageName);

      if (pageName === "clubs") {
        var showClubPicker = false;
        try {
          showClubPicker = window.localStorage.getItem("tf_new_career_select_club") === "1";
        } catch (storageError) {}
        button.classList.toggle("tf-fm-new-career-hidden", !showClubPicker);
        if (showClubPicker) {
          button.title = "Выбрать клуб для новой карьеры";
          button.setAttribute("aria-label", button.title);
        }
      }

      movedButtons.push(button);
    }

    var activeButton = nativeNav.querySelector("button[data-page].active");
    if (activeButton) setActiveNav(activeButton);
    if (careerNavSep) careerNavSep.style.display = "block";
  }

  function detectCareerInfo() {
    var api = window.TFGame;
    var state = api && api.state;
    if (state) {
      var world = typeof api.getWorld === "function" ? api.getWorld() : null;
      var clubs = Array.isArray(state.clubs) ? state.clubs : (world && Array.isArray(world.clubs) ? world.clubs : []);
      var club = clubs.find(function (item) { return item.id === state.managedClubId; });
      var league = club && ((state.leagues || []).find(function (item) { return item.id === club.leagueId; }));
      var rawDate = String(state.date || "2026-07-01");
      var dateParts = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      var dateStr = dateParts ? dateParts[3] + "." + dateParts[2] + "." + dateParts[1] : "01.07.2026";
      return { club: club ? club.name : "Клуб не выбран", dateStr: dateStr, leagueName: league ? league.name : (club && club.league) || "Чемпионат" };
    }
    return { club: "Клуб не выбран", dateStr: "01.07.2026", leagueName: "Чемпионат" };
  }

  function renderFormBadges(container, arr) {
    if (!container) return;
    container.innerHTML = "";
    for (var i = 0; i < arr.length; i++) {
      var ch = arr[i];
      var span = document.createElement("span");
      span.className = "tf-fbadge " + ch.toLowerCase();
      span.textContent = ch;
      container.appendChild(span);
    }
  }

  // Positional rows follow the match-engine formation templates:
  // forwards, attacking midfield, central midfield, defence, goalkeeper.
  var HOME_FORMATION_ROWS = {
    "4-3-3": [
      ["LW", "ST", "RW"],
      ["LCM", "CDM", "RCM"],
      ["LB", "LCB", "RCB", "RB"],
      ["GK"]
    ],
    "4-4-2": [
      ["LST", "RST"],
      ["LM", "LCM", "RCM", "RM"],
      ["LB", "LCB", "RCB", "RB"],
      ["GK"]
    ],
    "4-2-3-1": [
      ["ST"],
      ["LAM", "CAM", "RAM"],
      ["LDM", "RDM"],
      ["LB", "LCB", "RCB", "RB"],
      ["GK"]
    ],
    "3-4-2-1": [
      ["ST"],
      ["LAM", "RAM"],
      ["LWB", "LCM", "RCM", "RWB"],
      ["LCB", "CB", "RCB"],
      ["GK"]
    ],
    "4-1-4-1": [
      ["ST"],
      ["LM", "LCM", "RCM", "RM"],
      ["DM"],
      ["LB", "LCB", "RCB", "RB"],
      ["GK"]
    ]
  };

  // Presentation labels resolve to the canonical slots used by TFTactics and the match engine.
  var HOME_FORMATION_SLOT_MAP = {
    "4-3-3": { CDM: "DM" },
    "4-4-2": { LST: "ST1", RST: "ST2" },
    "4-2-3-1": { LAM: "LW", CAM: "AM", RAM: "RW", LDM: "DM1", RDM: "DM2" },
    "3-4-2-1": {},
    "4-1-4-1": {}
  };
  function resolveHomeTacticalSlot(formation, displaySlot) {
    var mapping = HOME_FORMATION_SLOT_MAP[formation] || {};
    return mapping[displaySlot] || displaySlot;
  }

  function renderHomeFormationPreview() {
    if (!homeMiniPitchEl) return;
    var selectedFormation = selForm && HOME_FORMATION_ROWS[selForm.value]
      ? selForm.value : "4-3-3";
    var rows = HOME_FORMATION_ROWS[selectedFormation];
    var previewState = window.TFGame && window.TFGame.state;
    var previewClub = previewState && Array.isArray(previewState.clubs)
      ? previewState.clubs.find(function (club) {
          return club && String(club.id) === String(previewState.managedClubId);
        }) : null;
    var previewKit = typeof TF_CAREER_CLUB_KITS !== "undefined"
      ? tfGetCareerMatchKit(previewClub)
      : { primary: "#0284c7", secondary: "#ffffff" };
    var previewNumberColor = typeof tfCareerNumberColor === "function"
      ? tfCareerNumberColor(previewKit.primary) : "#ffffff";
    homeMiniPitchEl.innerHTML = "";
    rows.forEach(function (positions) {
      var line = document.createElement("div");
      line.className = "tf-pitch-line";
      positions.forEach(function (position) {
        var pill = document.createElement("span");
        pill.className = "tf-pos-pill home";
        pill.style.backgroundColor = previewKit.primary;
        pill.style.border = "1px solid " + previewKit.secondary;
        pill.style.color = previewNumberColor;
        pill.textContent = position;
        pill.title = position;
        line.appendChild(pill);
      });
      homeMiniPitchEl.appendChild(line);
    });
    homeMiniPitchEl.setAttribute("aria-label", "Тактическая расстановка " + selectedFormation);
    homeMiniPitchEl.setAttribute("data-formation", selectedFormation);
    homeMiniPitchEl.setAttribute("data-kit-primary", previewKit.primary);
    homeMiniPitchEl.setAttribute("data-kit-secondary", previewKit.secondary);
  }

  function renderPreMatchSquad(statusMessage, statusIsError) {
    if (!preMatchStartersEl || !preMatchBenchEl) return;
    var game = window.TFGame;
    var state = game && game.state;
    var matchLocked = isCurrentCareerMatchInProgress();
    var tacticsApi = window.TFTactics;
    var plan = tacticsApi && typeof tacticsApi.getCurrent === "function"
      ? tacticsApi.getCurrent() : null;
    if (!state || !Array.isArray(state.players) || !plan || !plan.lineup) {
      preMatchStartersEl.textContent = "Состав пока недоступен";
      preMatchBenchEl.textContent = "Скамейка пока недоступна";
      if (preMatchSquadCountEl) preMatchSquadCountEl.textContent = "Стартовый состав · —/11";
      if (preMatchSquadStatusEl) {
        preMatchSquadStatusEl.textContent = "Открой тактику и сохрани стартовый состав.";
        preMatchSquadStatusEl.classList.add("is-error");
      }
      return;
    }

    var formation = selForm && HOME_FORMATION_ROWS[selForm.value]
      ? selForm.value : (plan.formation || "4-3-3");
    var rows = HOME_FORMATION_ROWS[formation] || HOME_FORMATION_ROWS["4-3-3"];
    var slots = rows.reduce(function (all, row) { return all.concat(row); }, []);
    var tacticalSlots = slots.map(function (slot) { return resolveHomeTacticalSlot(formation, slot); });
    var roster = state.players.filter(function (player) {
      return player && String(player.clubId) === String(state.managedClubId) && !player.retired;
    });
    var assignedCount = 0;
    if (selectedPreMatchSlot && (!tacticalSlots.includes(selectedPreMatchSlot) ||
        !roster.some(function (player) {
          return String(player.id) === String(plan.lineup[selectedPreMatchSlot]);
        }))) {
      selectedPreMatchSlot = "";
    }

    preMatchStartersEl.textContent = "";
    slots.forEach(function (slot) {
      var tacticalSlot = resolveHomeTacticalSlot(formation, slot);
      var player = roster.find(function (item) {
        return String(item.id) === String(plan.lineup[tacticalSlot]);
      }) || null;
      if (player) assignedCount += 1;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "tf-prematch-player" +
        (selectedPreMatchSlot === tacticalSlot ? " is-selected" : "") +
        (player ? "" : " is-empty");
      button.setAttribute("data-tf-prematch-slot", tacticalSlot);
      button.setAttribute("data-tf-prematch-label", slot);
      button.setAttribute("aria-pressed", selectedPreMatchSlot === tacticalSlot ? "true" : "false");
      button.disabled = !player;
      var badge = document.createElement("span");
      badge.className = "tf-prematch-player-badge";
      badge.textContent = slot;
      var copy = document.createElement("span");
      copy.className = "tf-prematch-player-copy";
      var name = document.createElement("span");
      name.className = "tf-prematch-player-name";
      name.textContent = player ? String(player.name || "Футболист") : "Игрок не назначен";
      var meta = document.createElement("span");
      meta.className = "tf-prematch-player-meta";
      meta.textContent = player
        ? [String(player.primaryPosition || player.group || "—"),
           (Number(player.age) || 0) + " лет",
           "CA " + (Number(player.ca) || 0)].join(" · ")
        : "Нет игрока на позиции";
      copy.appendChild(name);
      copy.appendChild(meta);
      button.appendChild(badge);
      button.appendChild(copy);
      preMatchStartersEl.appendChild(button);
    });

    var selectedXI = buildTacticalMatchPlayers(plan, formation);
    var benchForMatch = buildTacticalMatchBench(plan, selectedXI);
    if (selectedPreMatchBenchId && !benchForMatch.some(function (matchPlayer) {
      return String(matchPlayer.id) === String(selectedPreMatchBenchId);
    })) selectedPreMatchBenchId = "";
    preMatchBenchEl.textContent = "";
    benchForMatch.forEach(function (matchPlayer) {
      var player = roster.find(function (item) {
        return String(item.id) === String(matchPlayer.id);
      });
      if (!player) return;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "tf-prematch-player" +
        (selectedPreMatchBenchId === String(player.id) ? " is-selected" : "");
      button.disabled = false;
      button.setAttribute("data-tf-prematch-bench", String(player.id));
      button.setAttribute("aria-pressed", selectedPreMatchBenchId === String(player.id) ? "true" : "false");
      var badge = document.createElement("span");
      badge.className = "tf-prematch-player-badge";
      badge.textContent = "#" + String(matchPlayer.number || "—");
      var copy = document.createElement("span");
      copy.className = "tf-prematch-player-copy";
      var name = document.createElement("span");
      name.className = "tf-prematch-player-name";
      name.textContent = String(player.name || "Футболист");
      var meta = document.createElement("span");
      meta.className = "tf-prematch-player-meta";
      meta.textContent = [String(player.primaryPosition || player.group || "—"),
        (Number(player.age) || 0) + " лет", "CA " + (Number(player.ca) || 0)].join(" · ");
      copy.appendChild(name);
      copy.appendChild(meta);
      button.appendChild(badge);
      button.appendChild(copy);
      preMatchBenchEl.appendChild(button);
    });
    if (!preMatchBenchEl.children.length) {
      var emptyBench = document.createElement("div");
      emptyBench.className = "tf-prematch-squad-empty";
      emptyBench.textContent = "Нет доступных запасных игроков.";
      preMatchBenchEl.appendChild(emptyBench);
    }
    if (preMatchSquadCountEl) {
      preMatchSquadCountEl.textContent = "Стартовый состав · " +
        assignedCount + "/" + slots.length + " · запасные в заявке · " +
        benchForMatch.length + "/7";
    }
    if (preMatchSquadStatusEl) {
      preMatchSquadStatusEl.textContent = statusMessage || (matchLocked
        ? (selectedPreMatchSlot
          ? "Матч идёт — выбрана позиция " + selectedPreMatchSlot + ". Нажми запасного, чтобы выполнить замену."
          : "Матч идёт — выбери игрока в стартовом составе, затем запасного для замены.")
        : (selectedPreMatchSlot
          ? "Выбрана позиция " + selectedPreMatchSlot + ". Теперь выбери запасного."
          : (selectedPreMatchBenchId
            ? "Выбран запасной. Теперь выбери футболиста из стартового состава."
            : "Выбери игрока основы и запасного в любом порядке — замена произойдёт после выбора обоих.")));
      preMatchSquadStatusEl.classList.toggle("is-error", !matchLocked && !!statusIsError);
    }
  }

  function getNextCareerFixture() {
    var api = window.TFGame;
    var state = api && api.state;
    if (!state || !state.schedule || !state.managedClubId) return null;
    var candidates = [];
    Object.keys(state.schedule).forEach(function (scheduleId) {
      var games = state.schedule[scheduleId] || [];
      games.forEach(function (match) {
        if (!match.played && (match.homeId === state.managedClubId || match.awayId === state.managedClubId) &&
            String(match.date) >= String(state.date)) {
          candidates.push({ match: match, scheduleId: scheduleId });
        }
      });
    });
    candidates.sort(function (a, b) {
      return String(a.match.date).localeCompare(String(b.match.date));
    });
    if (!candidates.length) return null;

    var selected = candidates[0];
    var match = selected.match;
    var clubs = Array.isArray(state.clubs) ? state.clubs :
      (typeof api.getWorld === "function" && api.getWorld().clubs ? api.getWorld().clubs : []);
    var homeClub = clubs.find(function (club) { return club.id === match.homeId; });
    var awayClub = clubs.find(function (club) { return club.id === match.awayId; });
    var league = (state.leagues || []).find(function (item) { return item.id === match.leagueId; });
    var cup = (state.cups || []).concat(state.continentalCups || []).find(function (item) {
      return item.id === match.competitionId;
    });
    if (!homeClub || !awayClub) return null;
    var managedIsHome = match.homeId === state.managedClubId;
    var competitionName = typeof api.getFixtureCompetitionName === "function"
      ? api.getFixtureCompetitionName(match)
      : (cup ? cup.name : (league ? league.name : (homeClub.league || "Чемпионат")));
    return {
      id: match.id,
      leagueId: match.leagueId,
      scheduleId: selected.scheduleId,
      competitionId: match.competitionId || null,
      competitionType: match.competitionType || "league",
      leagueName: competitionName,
      date: String(match.date),
      homeId: match.homeId,
      awayId: match.awayId,
      homeName: homeClub.name,
      awayName: awayClub.name,
      homeStadium: homeClub.stadium || "Стадион не указан",
      opponentName: managedIsHome ? awayClub.name : homeClub.name,
      managedIsHome: managedIsHome
    };
  }

  function prepareNextCareerFixture(advanceToMatchDay) {
    var api = window.TFGame;
    var fixture = getNextCareerFixture();
    if (!fixture) {
      currentCareerFixture = null;
      careerFixtureFinalized = false;
      return null;
    }
    if (advanceToMatchDay && api) {
      if (typeof api.advanceToDate === "function") {
        api.advanceToDate(fixture.date);
      } else if (typeof api.advanceDay === "function") {
        var safety = 0;
        while (api.state && String(api.state.date) < fixture.date && safety < 400) {
          api.advanceDay();
          safety += 1;
        }
      }
      fixture = getNextCareerFixture();
    }
    currentCareerFixture = fixture;
    careerFixtureFinalized = false;
    return fixture;
  }

  function formatCareerFixtureDate(value) {
    var parts = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return parts ? parts[3] + "." + parts[2] + "." + parts[1] : String(value || "—");
  }

  function finalizeCareerFixture(snapshot) {
    if (careerFixtureFinalized || !currentCareerFixture || !snapshot || !snapshot.score) return false;
    var api = window.TFGame;
    var state = api && api.state;
    if (!state || !state.schedule || !state.standings) return false;
    var scheduleId = currentCareerFixture.scheduleId || currentCareerFixture.leagueId;
    var games = state.schedule[scheduleId] || [];
    var fixture = games.find(function (match) { return match.id === currentCareerFixture.id; });
    if (!fixture || fixture.played) {
      careerFixtureFinalized = true;
      return false;
    }

    if (String(state.date) < String(fixture.date)) {
      if (typeof api.advanceToDate === "function") {
        if (!api.advanceToDate(fixture.date)) return false;
      } else if (typeof api.advanceDay === "function") {
        var dateSafety = 0;
        while (api.state && String(api.state.date) < String(fixture.date) && dateSafety < 400) {
          api.advanceDay();
          dateSafety += 1;
        }
      }
      state = api.state;
      games = state.schedule[scheduleId] || [];
      fixture = games.find(function (match) { return match.id === currentCareerFixture.id; });
      if (!fixture || fixture.played || String(state.date) !== String(fixture.date)) return false;
    }

    var managedGoals = Number(snapshot.score.home) || 0;
    var opponentGoals = Number(snapshot.score.away) || 0;
    fixture.homeGoals = currentCareerFixture.managedIsHome ? managedGoals : opponentGoals;
    fixture.awayGoals = currentCareerFixture.managedIsHome ? opponentGoals : managedGoals;
    fixture.played = true;
    if (typeof api.recordMatchPerformance === "function") {
      api.recordMatchPerformance(snapshot, {
        fixtureId: String(fixture.id), date: String(fixture.date),
        competitionId: String(fixture.competitionId || fixture.leagueId || scheduleId),
        managedClubId: String(state.managedClubId),
        opponentClubId: String(fixture.homeId === state.managedClubId ? fixture.awayId : fixture.homeId),
        managedGoals: managedGoals, opponentGoals: opponentGoals
      });
    }

    // League fixtures update domestic standings. Cup fixtures live in their own
    // schedule and must never award or remove domestic league points.
    if (fixture.competitionType !== "domestic-cup" &&
        fixture.competitionType !== "continental-cup") {
      var leagueTable = state.standings[fixture.leagueId] || {};
      var homeStats = leagueTable[fixture.homeId];
      var awayStats = leagueTable[fixture.awayId];
      if (homeStats && awayStats) {
        homeStats.played += 1;
        awayStats.played += 1;
        homeStats.gf += fixture.homeGoals;
        homeStats.ga += fixture.awayGoals;
        awayStats.gf += fixture.awayGoals;
        awayStats.ga += fixture.homeGoals;
        if (fixture.homeGoals > fixture.awayGoals) {
          homeStats.w += 1; homeStats.pts += 3; awayStats.l += 1;
        } else if (fixture.homeGoals < fixture.awayGoals) {
          awayStats.w += 1; awayStats.pts += 3; homeStats.l += 1;
        } else {
          homeStats.d += 1; awayStats.d += 1;
          homeStats.pts += 1; awayStats.pts += 1;
        }
      }
    }

    careerFixtureFinalized = true;
    // Persist the played fixture before advancing the calendar. This is the
    // recovery point if day processing is interrupted by Android backgrounding.
    var savedMatchResult = typeof api.save === "function" ? api.save() !== false : false;
    if (!savedMatchResult) {
      pushLog("Не удалось записать результат матча. Проверь свободное место и нажми «Сохранить карьеру».");
    }

    function persistFinalizedCareerMatch() {
      // advanceDay may be asynchronous on a Monday. Save once more only after
      // its date and world-processing changes have completed.
      var savedCareerState = typeof api.save === "function" ? api.save() !== false : false;
      if (savedCareerState) {
        pushLog("Матч в календаре сохранён: " + fixture.homeGoals + " : " + fixture.awayGoals +
          " · следующий день " + String(api.state && api.state.date || state.date));
      } else {
        pushLog("Результат матча есть в текущей сессии, но запись карьеры не подтверждена. Нажми «Сохранить карьеру».");
      }
      return savedCareerState;
    }

    // Processing the match date runs cup progression and then moves to the next day.
    var dayAdvance = null;
    try {
      if (typeof api.advanceDay === "function") dayAdvance = api.advanceDay();
    } catch (advanceError) {
      pushLog("День матча завершён, но календарь не продвинулся: " +
        String(advanceError && advanceError.message || advanceError));
      return persistFinalizedCareerMatch();
    }
    if (dayAdvance && typeof dayAdvance.then === "function") {
      return dayAdvance.then(persistFinalizedCareerMatch, function (advanceError) {
        pushLog("Не удалось завершить переход календаря: " +
          String(advanceError && advanceError.message || advanceError));
        return persistFinalizedCareerMatch();
      });
    }
    return persistFinalizedCareerMatch();
  }

  function populatePreMatchHub() {
    var matchLocked = isCurrentCareerMatchInProgress();
    if (selForm) selForm.disabled = false;
    if (selMent) selMent.disabled = false;
    var info = detectCareerInfo();
    currentClub = info.club;
    var fixture = currentCareerFixture || getNextCareerFixture();
    if (start2DBtn) start2DBtn.disabled = !fixture;
    var rivalTemplate = RIVALS[(Math.max(1, matchCounter) - 1) % RIVALS.length];
    currentRival = Object.assign({}, rivalTemplate);
    if (fixture) currentRival.name = fixture.opponentName;
    var fixtureDate = fixture ? formatCareerFixtureDate(fixture.date) : info.dateStr;
    var competition = fixture ? fixture.leagueName : (info.leagueName || "Чемпионат");
    var venue = fixture ? fixture.homeStadium + (fixture.managedIsHome ? " · Дома" : " · В гостях") : "Стадион не указан";
    var hForm = FORMS[(Math.max(1, matchCounter) - 1) % FORMS.length];
    var aForm = FORMS[matchCounter % FORMS.length];

    if (hubHeaderClub) hubHeaderClub.textContent = currentClub + " · Pre-Match Hub";
    if (hubHeaderDate) hubHeaderDate.textContent = fixtureDate + " · " + competition;
    var competitionEl = document.getElementById("tfHubComp");
    if (competitionEl) competitionEl.textContent = String(competition).toUpperCase() + " · PRE-MATCH HUB";
    var stadiumEl = document.getElementById("tfHubStadium");
    if (stadiumEl) stadiumEl.textContent = venue;
    if (hubHomeName) hubHomeName.textContent = currentClub;
    if (hubAwayName) hubAwayName.textContent = currentRival.name;
    if (homeEl) homeEl.textContent = currentClub;
    if (awayEl) awayEl.textContent = currentRival.name;
    if (hubOppTitle) hubOppTitle.textContent = "СОПЕРНИК · " + currentRival.name.toUpperCase();
    if (oppStyleEl) oppStyleEl.textContent = currentRival.style;
    if (oppFormEl) oppFormEl.textContent = currentRival.form;
    if (oppKeyEl) oppKeyEl.textContent = currentRival.key;
    if (oppStrengthsEl) oppStrengthsEl.innerHTML = currentRival.strengths;
    if (oppWeaknessesEl) oppWeaknessesEl.innerHTML = currentRival.weaknesses;
    if (hubPunditEl) {
      hubPunditEl.textContent = '"' + currentClub + ' — ' + currentRival.name + ': настрой «' + (selMent ? selMent.options[selMent.selectedIndex].text : "Баланс") + '», схема ' + (selForm ? selForm.value : "4-3-3") + '."';
    }
    renderFormBadges(hubHomeForm, hForm);
    renderFormBadges(hubAwayForm, aForm);
    renderHomeFormationPreview();
    renderPreMatchSquad();
  }

  function resetPreMatchViewport() {
    var matchBox = modal && modal.querySelector
      ? modal.querySelector(".tf-cm-box") : null;
    if (modal) modal.scrollTop = 0;
    if (matchBox) matchBox.scrollTop = 0;
    if (prematchStage) prematchStage.scrollTop = 0;
  }

  function showPreMatchHub(advanceMatch, focusPlan) {
    if (postMatchContinueBtn) postMatchContinueBtn.hidden = true;
    running = false;
    stopLoop();
    selectedPreMatchSlot = "";
    if (advanceMatch) matchCounter += 1;
    else if (matchCounter === 0) matchCounter = 1;
    prepareNextCareerFixture(!!advanceMatch);
    if (window.TFTactics && typeof window.TFTactics.getCurrent === "function") {
      var careerTactics = window.TFTactics.getCurrent();
      if (selForm && careerTactics && careerTactics.formation) {
        for (var formationIndex = 0; formationIndex < selForm.options.length; formationIndex++) {
          if (selForm.options[formationIndex].value === careerTactics.formation) {
            selForm.value = careerTactics.formation;
            break;
          }
        }
      }
      if (selMent && careerTactics && careerTactics.mentality) selMent.value = careerTactics.mentality;
    }
    populatePreMatchHub();
    if (prematchStage) prematchStage.classList.remove("hidden");
    if (liveStage) liveStage.classList.add("hidden");
    if (postMatchStage) postMatchStage.classList.add("hidden");
    if (modal) {
      modal.classList.remove("tf-live-mode");
      modal.classList.remove("tf-postmatch-mode");
    }
    if (liveStage) liveStage.scrollTop = 0;
    if (switchHubBtn) switchHubBtn.style.display = "none";
    if (start2DBtn) {
      var resumableMatch = !!(engine && engineMatchCounter === matchCounter &&
        engine.statusText !== "Матч завершён");
      start2DBtn.style.display = "inline-block";
      start2DBtn.textContent = resumableMatch ? "Вернуться к матчу" : "Начать матч";
      start2DBtn.title = resumableMatch
        ? "Продолжить текущий матч" : "Запустить следующий матч";
    }
    if (modal) modal.classList.add("open");
    resetPreMatchViewport();
    // WebView can restore a nested scroll position after the modal is laid out.
    if (!focusPlan && window.requestAnimationFrame) {
      window.requestAnimationFrame(resetPreMatchViewport);
    }
    setActiveNav(focusPlan ? navTactics : navHub);
    if (focusPlan && planCard && typeof planCard.scrollIntoView === "function") {
      planCard.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  function pushLog(msg) {
    if (!msg || msg === lastEventText || !logEl) return;
    lastEventText = msg;
    var item = document.createElement("div");
    item.textContent = msg;
    logEl.prepend(item);
  }

  function syncHud(snap) {
    if (!snap) return;
    if (scoreEl && snap.score) scoreEl.textContent = snap.score.home + " : " + snap.score.away;
    var kitOrder = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);
    if (engine && engine.teamColors) {
      if (homeEl) {
        homeEl.style.backgroundColor = engine.teamColors[kitOrder.homeSide] || "";
        homeEl.style.color = engine.teamNumberColors[kitOrder.homeSide] || "#ffffff";
      }
      if (awayEl) {
        awayEl.style.backgroundColor = engine.teamColors[kitOrder.awaySide] || "";
        awayEl.style.color = engine.teamNumberColors[kitOrder.awaySide] || "#ffffff";
      }
    }
    if (statusEl) {
      var matchHasEnded = snap.statusText === "Матч завершён";
      statusEl.textContent = snap.statusText === "Перерыв" ? "Перерыв" :
        (matchHasEnded ? snap.statusText : (replayPlaybackActive ? "Повтор гола" : (running ? "Матч идёт" : "Пауза")));
    }
    var goalReplayAvailable = !!(snap.hasGoalReplay && engine &&
      typeof engine.playLastGoalReplay === "function");
    if (replayBtn) { replayBtn.disabled = !goalReplayAvailable || replayPlaybackActive; replayBtn.hidden = !goalReplayAvailable; }
    if (postMatchReplayBtn) { postMatchReplayBtn.disabled = !goalReplayAvailable || replayPlaybackActive; postMatchReplayBtn.hidden = !goalReplayAvailable; }
    if (snap.lastEvent) {
      var displayEvent = formatMatchEventForDisplay(snap.lastEvent, snap, matchOrder, currentCareerFixture);
      pushLog(displayEvent);
      if (fx && typeof fx.setTickerText === "function") fx.setTickerText(displayEvent);
    }
    if (statsEl && snap.stats) {
      var h = snap.stats.home;
      var a = snap.stats.away;
      var homePossession = Math.max(0, Math.min(100, Math.round(Number(h.possession) || 0)));
      var awayPossession = 100 - homePossession;
      var homeKitColor = engine && engine.teamColors ? engine.teamColors[matchOrder.homeSide] : "#d12f40";
      var awayKitColor = engine && engine.teamColors ? engine.teamColors[matchOrder.awaySide] : "#2860b7";
      var homeKitText = engine && engine.teamNumberColors ? engine.teamNumberColors[matchOrder.homeSide] : "#ffffff";
      var awayKitText = engine && engine.teamNumberColors ? engine.teamNumberColors[matchOrder.awaySide] : "#ffffff";
      statsEl.innerHTML =
        '<div class="tf-match-stat-line">' +
          '<span>УДАРЫ <b>' + h.shots + ' — ' + a.shots + '</b></span>' +
          '<span>В СТВОР <b>' + h.onTarget + ' — ' + a.onTarget + '</b></span>' +
          '<span>ПАСЫ <b>' + h.passes + ' — ' + a.passes + '</b></span>' +
        '</div>' +
        '<div class="tf-possession-track" role="img" aria-label="Владение мячом: ' + homePossession + ' процентов против ' + awayPossession + ' процентов">' +
          '<div class="tf-possession-home" style="width:' + homePossession + '%;background-color:' + homeKitColor + ';color:' + homeKitText + '">' + homePossession + '%</div>' +
          '<div class="tf-possession-away" style="width:' + awayPossession + '%;background-color:' + awayKitColor + ';color:' + awayKitText + '">' + awayPossession + '%</div>' +
        '</div>';
    }
  }

  function syncHudSafely(snapshot) {
    try {
      syncHud(snapshot);
    } catch (hudError) {
      if (window.console && typeof window.console.warn === "function") {
        window.console.warn("TacticForge live HUD update failed; match simulation continues.", hudError);
      }
    }
  }

  function stopLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function resetPostMatchViewport() {
    var matchBox = modal && modal.querySelector
      ? modal.querySelector(".tf-cm-box") : null;
    if (modal) modal.scrollTop = 0;
    if (matchBox) matchBox.scrollTop = 0;
    if (postMatchStage) postMatchStage.scrollTop = 0;
  }

  function renderPostMatchReport(snapshot) {
    if (!snapshot || !snapshot.score || !snapshot.stats || !postMatchStage) return;
    // Keep Continue in the fixed match header, outside the scrolling report content.
    postMatchContinueBtn = document.getElementById("tfPostMatchContinue") || postMatchContinueBtn;
    if (postMatchContinueBtn) postMatchContinueBtn.hidden = false;
    // Re-resolve the report node at render time. WebView layout transitions can
    // detach/reparent the initial reference; never silently render an empty card.
    statsEl = (postMatchStage.querySelector && postMatchStage.querySelector("#tfLiveStats")) ||
      document.getElementById("tfLiveStats") || statsEl;
    if (!statsEl && postMatchStage.querySelector) {
      var reportStatsCard = postMatchStage.querySelector(".tf-postmatch-stats-card");
      if (reportStatsCard) {
        statsEl = document.createElement("div");
        statsEl.id = "tfLiveStats";
        statsEl.className = "tf-cm-stats tf-postmatch-stats";
        reportStatsCard.appendChild(statsEl);
      }
    }
    if (statsEl) {
      statsEl.hidden = false;
      if (statsEl.removeAttribute) statsEl.removeAttribute("hidden");
      if (statsEl.setAttribute) statsEl.setAttribute("data-report-ready", "false");
    }
    var matchOrder = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);
    var homeStats = snapshot.stats[matchOrder.homeSide] || {};
    var awayStats = snapshot.stats[matchOrder.awaySide] || {};
    var playerRows = Array.isArray(snapshot.playerStats) ? snapshot.playerStats : [];
    var homeGoals = Math.max(0, Math.round(Number(snapshot.score[matchOrder.homeSide]) || 0));
    var awayGoals = Math.max(0, Math.round(Number(snapshot.score[matchOrder.awaySide]) || 0));
    var managedGoals = Math.max(0, Math.round(Number(snapshot.score.home) || 0));
    var opponentGoals = Math.max(0, Math.round(Number(snapshot.score.away) || 0));
    function statValue(stats, key) {
      return Math.max(0, Math.round(Number(stats[key]) || 0));
    }
    var possessionHome = statValue(homeStats, "possession");
    var possessionAway = statValue(awayStats, "possession");
    if (possessionHome + possessionAway === 0) {
      possessionHome = 50;
      possessionAway = 50;
    }
    function playerTotal(side, key) {
      return playerRows.reduce(function (total, player) {
        return total + (player.side === side ? Math.max(0, Number(player[key]) || 0) : 0);
      }, 0);
    }
    var homePasses = statValue(homeStats, "passes");
    var awayPasses = statValue(awayStats, "passes");
    var homeCompletedPasses = playerTotal(matchOrder.homeSide, "completedPasses");
    var awayCompletedPasses = playerTotal(matchOrder.awaySide, "completedPasses");
    var homePassAccuracy = homePasses > 0 ? Math.min(100, Math.round(homeCompletedPasses / homePasses * 100)) : 0;
    var awayPassAccuracy = awayPasses > 0 ? Math.min(100, Math.round(awayCompletedPasses / awayPasses * 100)) : 0;
    var homeShots = statValue(homeStats, "shots");
    var awayShots = statValue(awayStats, "shots");
    var homeOnTarget = statValue(homeStats, "onTarget");
    var awayOnTarget = statValue(awayStats, "onTarget");
    var homeDribbles = statValue(homeStats, "dribblesAttempted");
    var awayDribbles = statValue(awayStats, "dribblesAttempted");
    var rows = [
      ["Владение мячом", possessionHome + "%", possessionAway + "%", possessionHome, possessionAway],
      ["Удары", homeShots, awayShots, homeShots, awayShots],
      ["Удары в створ", homeOnTarget, awayOnTarget, homeOnTarget, awayOnTarget],
      ["Удары мимо", statValue(homeStats, "offTarget"), statValue(awayStats, "offTarget"), statValue(homeStats, "offTarget"), statValue(awayStats, "offTarget")],
      ["Пасы (точные / всего)", homeCompletedPasses + " / " + homePasses, awayCompletedPasses + " / " + awayPasses, homeCompletedPasses, awayCompletedPasses],
      ["Сэйвы вратаря", statValue(homeStats, "saves"), statValue(awayStats, "saves"), statValue(homeStats, "saves"), statValue(awayStats, "saves")],
      ["Попытки обводки", homeDribbles, awayDribbles, homeDribbles, awayDribbles],
      ["Успешные обводки", statValue(homeStats, "dribblesCompleted"), statValue(awayStats, "dribblesCompleted"), statValue(homeStats, "dribblesCompleted"), statValue(awayStats, "dribblesCompleted")],
      ["Потери при обводке", statValue(homeStats, "dribblesLost"), statValue(awayStats, "dribblesLost"), statValue(homeStats, "dribblesLost"), statValue(awayStats, "dribblesLost")],
      ["Угловые", statValue(homeStats, "corners"), statValue(awayStats, "corners"), statValue(homeStats, "corners"), statValue(awayStats, "corners")],
      ["Штрафные", statValue(homeStats, "freeKicks"), statValue(awayStats, "freeKicks"), statValue(homeStats, "freeKicks"), statValue(awayStats, "freeKicks")],
      ["Ауты", statValue(homeStats, "throwIns"), statValue(awayStats, "throwIns"), statValue(homeStats, "throwIns"), statValue(awayStats, "throwIns")],
      ["Пенальти", statValue(homeStats, "penalties"), statValue(awayStats, "penalties"), statValue(homeStats, "penalties"), statValue(awayStats, "penalties")],
      ["Жёлтые карточки", statValue(homeStats, "yellowCards"), statValue(awayStats, "yellowCards"), statValue(homeStats, "yellowCards"), statValue(awayStats, "yellowCards")],
      ["Красные карточки", statValue(homeStats, "redCards"), statValue(awayStats, "redCards"), statValue(homeStats, "redCards"), statValue(awayStats, "redCards")],
      ["Фолы", statValue(homeStats, "fouls"), statValue(awayStats, "fouls"), statValue(homeStats, "fouls"), statValue(awayStats, "fouls")]
    ];
    var homeName = matchOrder.homeName || currentClub;
    var awayName = matchOrder.awayName || currentRival.name;
    var homeNameEl = document.getElementById("tfPostMatchHomeName");
    var awayNameEl = document.getElementById("tfPostMatchAwayName");
    var scoreNode = document.getElementById("tfPostMatchScore");
    var resultNode = document.getElementById("tfPostMatchResult");
    if (homeNameEl) homeNameEl.textContent = homeName;
    if (awayNameEl) awayNameEl.textContent = awayName;
    if (scoreNode) scoreNode.textContent = homeGoals + " : " + awayGoals;
    if (resultNode) {
      var resultText = managedGoals > opponentGoals ? "Победа вашей команды" :
        (managedGoals < opponentGoals ? "Поражение" : "Ничья");
      var fixtureDate = currentCareerFixture ? formatCareerFixtureDate(currentCareerFixture.date) : "";
      resultNode.textContent = resultText + (fixtureDate ? " · " + fixtureDate : "") + " · Финальный свисток";
    }
    var goalListNode = document.getElementById("tfPostMatchGoalList");
    if (goalListNode) {
      goalListNode.textContent = "";
      var goalItems = Array.isArray(snapshot.goalReplays) ? snapshot.goalReplays : [];
      goalListNode.hidden = goalItems.length === 0;
      if (goalItems.length) {
        var goalListTitle = document.createElement("div");
        goalListTitle.className = "tf-postmatch-goal-list-title";
        goalListTitle.textContent = "ПОВТОРЫ ГОЛОВ";
        goalListNode.appendChild(goalListTitle);
        goalItems.forEach(function (goal, index) {
          var goalTeam = goal.side === matchOrder.homeSide ? homeName : awayName;
          var replayItem = document.createElement("button");
          replayItem.type = "button";
          replayItem.className = "tf-postmatch-goal-replay";
          replayItem.textContent = "▶ " + Math.max(0, Number(goal.minute) || 0) + "′ · " +
            String(goal.scorer || "Автор гола") +
            (goal.assist ? " · пас: " + String(goal.assist) : "") + " · " + goalTeam;
          replayItem.addEventListener("click", function () { playGoalReplay(true, index); });
          goalListNode.appendChild(replayItem);
        });
      }
    }
    if (statsEl) {
      function escapePlayerText(value) {
        return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
          return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
        });
      }
      function statBarWidth(value, other) {
        var maxValue = Math.max(0, Number(value) || 0, Number(other) || 0);
        return maxValue > 0 ? Math.round(Math.max(0, Number(value) || 0) / maxValue * 100) : 0;
      }
      function quickMetric(label, homeValue, awayValue) {
        return '<article class="tf-postmatch-quick-card"><small>' + label +
          '</small><div><strong class="home">' + homeValue +
          '</strong><span>—</span><strong class="away">' + awayValue + '</strong></div></article>';
      }
      var quickStatsHtml = '<div class="tf-postmatch-quick-grid">' +
        quickMetric("ВЛАДЕНИЕ", possessionHome + "%", possessionAway + "%") +
        quickMetric("УДАРЫ В СТВОР", homeOnTarget, awayOnTarget) +
        quickMetric("ТОЧНОСТЬ ПАСОВ", homePassAccuracy + "%", awayPassAccuracy + "%") +
        '</div>';
      var matchEvents = Array.isArray(snapshot.matchEvents) ? snapshot.matchEvents : [];
      function matchEventIcon(type) {
        return ({
          goal: "⚽", shot: "◉", save: "🧤", tackle: "✦", interception: "↗",
          foul: "⚠", corner: "🚩", freeKick: "◉", throwIn: "↗", penalty: "⚽",
          yellowCard: "🟨", redCard: "🟥"
        })[type] || "•";
      }
      var timelineHtml = matchEvents.length
        ? '<section class="tf-postmatch-timeline"><div class="tf-postmatch-timeline-title">ХРОНОЛОГИЯ СОБЫТИЙ</div>' +
          matchEvents.slice(-24).reverse().map(function (event) {
            var eventTeam = event.side === matchOrder.homeSide ? homeName :
              (event.side === matchOrder.awaySide ? awayName : "");
            return '<div class="tf-postmatch-event tf-event-' + escapePlayerText(event.type) + '">' +
              '<b>' + matchEventIcon(event.type) + '</b><time>' +
              Math.max(0, Number(event.minute) || 0) + '′</time><span>' +
              escapePlayerText(event.text || event.type) +
              (eventTeam ? '<small>' + escapePlayerText(eventTeam) + '</small>' : '') +
              '</span></div>';
          }).join("") + '</section>'
        : '<div class="tf-postmatch-no-events">Ключевые события матча появятся здесь.</div>';
      var matchStatsHtml = quickStatsHtml +
        '<div class="tf-postmatch-stat-head"><span>ПОКАЗАТЕЛЬ</span><span>' +
          escapePlayerText(homeName) + '</span><span>' +
          escapePlayerText(awayName) + '</span></div>' +
        rows.map(function (row) {
          return '<div class="tf-postmatch-stat-row"><span>' + row[0] +
            '</span><strong class="home">' + row[1] +
            '</strong><strong class="away">' + row[2] +
            '</strong><div class="tf-postmatch-stat-bars" aria-hidden="true">' +
              '<span class="home"><i style="width:' + statBarWidth(row[3], row[4]) + '%"></i></span>' +
              '<span class="away"><i style="width:' + statBarWidth(row[4], row[3]) + '%"></i></span>' +
            '</div></div>';
        }).join("") + timelineHtml;
      function playerMetric(label, value) {
        return '<div><small>' + label + '</small><b>' + value + '</b></div>';
      }
      function renderPlayerSection(side, teamName) {
        var players = playerRows.filter(function (player) { return player.side === side; });
        if (!players.length) return "";
        players.sort(function (a, b) {
          return Number(b.rating || 0) - Number(a.rating || 0) ||
            Number(a.number || 0) - Number(b.number || 0);
        });
        return '<section class="tf-postmatch-player-section"><div class="tf-postmatch-player-title">' +
          escapePlayerText(teamName) + '</div>' +
          players.map(function (player) {
            var playerName = "#" + String(player.number || "—") + " " + escapePlayerText(player.name);
            var rating = Number(player.rating || 6).toFixed(1);
            var metrics =
              playerMetric("ГОЛЫ", Number(player.goals || 0)) +
              playerMetric("АССИСТЫ", Number(player.assists || 0)) +
              playerMetric("УДАРЫ", Number(player.shots || 0) + "/" + Number(player.shotsOnTarget || 0)) +
              playerMetric("ПАСЫ", Number(player.completedPasses || 0) + "/" + Number(player.passes || 0)) +
              playerMetric("ОТБОРЫ", Number(player.tackles || 0)) +
              playerMetric("ПЕРЕХВАТЫ", Number(player.interceptions || 0)) +
              playerMetric("СЭЙВЫ", Number(player.saves || 0)) +
              playerMetric("ОБВОДКИ", Number(player.dribblesCompleted || 0) + "/" + Number(player.dribblesAttempted || 0)) +
              playerMetric("ЖК / КК", Number(player.yellowCards || 0) + " / " + Number(player.redCards || 0));
            return '<article class="tf-postmatch-player-card"><div class="tf-postmatch-player-head">' +
              '<div><div class="tf-postmatch-player-name">' + playerName + '</div>' +
              '<small class="tf-postmatch-player-role">' + escapePlayerText(player.role) + '</small></div>' +
              '<strong class="tf-postmatch-player-rating">' + rating + '</strong></div>' +
              '<div class="tf-postmatch-player-metrics">' + metrics + '</div></article>';
          }).join("") + '</section>';
      }
      var bestPlayer = playerRows.slice().sort(function (a, b) {
        return Number(b.rating || 0) - Number(a.rating || 0) ||
          Number(b.goals || 0) - Number(a.goals || 0);
      })[0];
      var bestPlayerHtml = "";
      if (bestPlayer) {
        var bestTeamName = bestPlayer.side === matchOrder.homeSide ? homeName : awayName;
        bestPlayerHtml = '<article class="tf-postmatch-best-player">' +
          '<div><small>ЛУЧШИЙ ПО ОЦЕНКЕ</small><strong>#' +
          escapePlayerText(bestPlayer.number || "—") + " " + escapePlayerText(bestPlayer.name) +
          '</strong><span>' + escapePlayerText(bestTeamName) + ' · ' +
          escapePlayerText(bestPlayer.role || "—") + '</span></div><b>' +
          Number(bestPlayer.rating || 6).toFixed(1) + '</b></article>';
      }
      var playerStatsHtml = '<div class="tf-postmatch-player-title tf-postmatch-player-overview">СТАТИСТИКА ФУТБОЛИСТОВ</div>' +
        bestPlayerHtml +
        renderPlayerSection(matchOrder.homeSide, homeName) +
        renderPlayerSection(matchOrder.awaySide, awayName);
      statsEl.innerHTML =
        '<div class="tf-postmatch-tabs" role="tablist" aria-label="Разделы статистики матча">' +
          '<button type="button" role="tab" data-tf-postmatch-view="match" aria-selected="true">Матч</button>' +
          '<button type="button" role="tab" data-tf-postmatch-view="players" aria-selected="false">Футболисты</button>' +
        '</div>' +
        '<section class="tf-postmatch-pane" data-tf-postmatch-pane="match">' + matchStatsHtml + '</section>' +
        '<section class="tf-postmatch-pane" data-tf-postmatch-pane="players" hidden>' + playerStatsHtml + '</section>';
      statsEl.setAttribute("data-report-ready", "true");
      statsEl.setAttribute("aria-label", "Полная статистика матча");
      Array.prototype.forEach.call(statsEl.querySelectorAll("button[data-tf-postmatch-view]"), function (button) {
        button.addEventListener("click", function () {
          var selectedView = button.getAttribute("data-tf-postmatch-view");
          Array.prototype.forEach.call(statsEl.querySelectorAll("button[data-tf-postmatch-view]"), function (tab) {
            tab.setAttribute("aria-selected", tab === button ? "true" : "false");
          });
          Array.prototype.forEach.call(statsEl.querySelectorAll("[data-tf-postmatch-pane]"), function (pane) {
            pane.hidden = pane.getAttribute("data-tf-postmatch-pane") !== selectedView;
          });
          // Keep the sticky tabs visible and align the selected pane beneath them.
          var activePane = statsEl.querySelector
            ? statsEl.querySelector('[data-tf-postmatch-pane="' + selectedView + '"]') : null;
          if (activePane && typeof activePane.scrollIntoView === "function") {
            activePane.scrollIntoView({ block: "start", behavior: "auto" });
          } else if (postMatchStage) {
            postMatchStage.scrollTop = 0;
          }
        });
      });
    }
    if (prematchStage) prematchStage.classList.add("hidden");
    if (liveStage) liveStage.classList.add("hidden");
    postMatchStage.classList.remove("hidden");
    if (modal) {
      modal.classList.remove("tf-live-mode");
      modal.classList.add("tf-postmatch-mode");
    }
    resetPostMatchViewport();
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(resetPostMatchViewport);
    }
    if (switchHubBtn) switchHubBtn.style.display = "none";
    if (start2DBtn) start2DBtn.style.display = "none";
    if (hubHeaderClub) hubHeaderClub.textContent =
      matchOrder.homeName + " " + homeGoals + "–" + awayGoals + " " + matchOrder.awayName + " · Итоги матча";
    if (hubHeaderDate) hubHeaderDate.textContent = (currentCareerFixture
      ? formatCareerFixtureDate(currentCareerFixture.date) : "") + " · " + (currentCareerFixture ? currentCareerFixture.leagueName : "Матч завершён");
    var nextFixtureAvailable = !!getNextCareerFixture();
    var postMatchNextBtn = document.getElementById("tfPostMatchNextMatch");
    if (postMatchNextBtn) {
      postMatchNextBtn.disabled = !nextFixtureAvailable;
      postMatchNextBtn.textContent = nextFixtureAvailable ? "Следующий матч" : "Сезон завершён";
    }
    setActiveNav(navMatch);
  }

  function returnToPostMatchPitch() {
    if (!postMatchStage || !liveStage) return;
    if (postMatchContinueBtn) postMatchContinueBtn.hidden = true;
    postMatchStage.classList.add("hidden");
    liveStage.classList.remove("hidden");
    if (modal) {
      modal.classList.remove("tf-postmatch-mode");
      modal.classList.add("tf-live-mode");
    }
    if (hubHeaderClub) hubHeaderClub.textContent = currentClub + " · Центр матча";
    if (statusEl) statusEl.textContent = "Матч завершён";
    if (switchHubBtn) {
      switchHubBtn.textContent = "Итоги матча";
      switchHubBtn.style.display = "inline-block";
    }
    if (start2DBtn) start2DBtn.style.display = "none";
    setActiveNav(navMatch);
  }

  function continueToCareerHome() {
    // The full-time fixture has already been saved. Stop any remaining visual
    // loop and close the match workspace before routing to the career overview.
    running = false;
    stopLoop();
    replayPlaybackActive = false;
    replayReturnToReport = false;
    replayResumeMatch = false;
    closePlayerProfile();
    if (window.TFTactics && typeof window.TFTactics.closeInMatch === "function") {
      window.TFTactics.closeInMatch();
    }
    if (postMatchStage) postMatchStage.classList.add("hidden");
    if (liveStage) liveStage.classList.add("hidden");
    if (prematchStage) prematchStage.classList.remove("hidden");
    if (halftimePanel) halftimePanel.classList.add("hidden");
    if (modal) modal.classList.remove("open", "tf-live-mode", "tf-postmatch-mode");

    // Refresh the Overview from the saved career state before displaying it.
    if (window.TFGame && typeof window.TFGame.refreshHome === "function") {
      window.TFGame.refreshHome();
    }
    var homeNavButton = careerNavGroup && careerNavGroup.querySelector
      ? careerNavGroup.querySelector('.nav button[data-page="home"]') : null;
    if (!homeNavButton && document.querySelector) {
      homeNavButton = document.querySelector('.nav button[data-page="home"]');
    }
    if (homeNavButton && typeof homeNavButton.click === "function") {
      homeNavButton.click();
      setActiveNav(homeNavButton);
      return true;
    }

    // Defensive fallback for an unusual WebView where the native nav button
    // is temporarily unavailable.
    var homePage = document.getElementById("page-home");
    if (homePage && document.querySelectorAll) {
      Array.prototype.forEach.call(document.querySelectorAll(".page"), function (page) {
        page.classList.toggle("active", page === homePage);
      });
      return true;
    }
    return false;
  }

  function setMatchSpeed(nextSpeed) {
    var selectedSpeed = Number(nextSpeed);
    if (selectedSpeed !== 1 && selectedSpeed !== 2 && selectedSpeed !== 4) {
      selectedSpeed = 1;
    }
    speed = selectedSpeed;
    if (speedBtn) {
      var label = speed + "x";
      speedBtn.textContent = label;
      speedBtn.setAttribute("aria-label", "Скорость матча: " + label);
      speedBtn.setAttribute("aria-valuetext", label);
      speedBtn.setAttribute("data-match-speed", String(speed));
      speedBtn.title = "Скорость матча: " + label + " · Нажми для переключения";
    }
    return speed;
  }

  function cycleMatchSpeed() {
    return setMatchSpeed(speed === 1 ? 2 : (speed === 2 ? 4 : 1));
  }

  function showHalftimePanel() {
    // Android WebView may detach/recreate the live-stage subtree when switching
    // match views. Resolve the visible halftime nodes on every render.
    if (typeof document !== "undefined" && document &&
        typeof document.getElementById === "function") {
      var activeHalftimePanel = document.getElementById("tfHalftimePanel");
      var activeHalftimeScore = document.getElementById("tfHalftimeScore");
      var activeHalftimeStats = document.getElementById("tfHalftimeStats");
      var activeHalftimePlanStatus = document.getElementById("tfHalftimePlanStatus");
      var activeHalftimeStatsWrap = document.getElementById("tfHalftimeStatsWrap");
      if (activeHalftimePanel) halftimePanel = activeHalftimePanel;
      if (!activeHalftimeScore && halftimePanel && halftimePanel.querySelector) {
        activeHalftimeScore = halftimePanel.querySelector("#tfHalftimeScore");
      }
      if (!activeHalftimeStats && halftimePanel && halftimePanel.querySelector) {
        activeHalftimeStats = halftimePanel.querySelector("#tfHalftimeStats");
      }
      if (!activeHalftimePlanStatus && halftimePanel && halftimePanel.querySelector) {
        activeHalftimePlanStatus = halftimePanel.querySelector("#tfHalftimePlanStatus");
      }
      if (!activeHalftimeStats && activeHalftimeStatsWrap && document.createElement) {
        activeHalftimeStats = document.createElement("div");
        activeHalftimeStats.id = "tfHalftimeStats";
        activeHalftimeStats.className = "tf-halftime-stats";
        activeHalftimeStats.setAttribute("aria-live", "polite");
        activeHalftimeStatsWrap.appendChild(activeHalftimeStats);
      }
      if (activeHalftimeScore) halftimeScoreEl = activeHalftimeScore;
      if (activeHalftimeStats) halftimeStatsEl = activeHalftimeStats;
      if (activeHalftimePlanStatus) halftimePlanStatusEl = activeHalftimePlanStatus;
    }

    if (liveStage && liveStage.setAttribute) liveStage.setAttribute("data-match-phase", "halftime");
    if (halftimePanel) {
      var halftimeSnapshot = engine && typeof engine.getSnapshot === "function"
        ? engine.getSnapshot() : null;
      var order = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);
      if (halftimeScoreEl && halftimeSnapshot && halftimeSnapshot.score) {
        var score = halftimeSnapshot.score;
        halftimeScoreEl.textContent = (order.homeName || currentClub) + " " + score[order.homeSide] +
          " : " + score[order.awaySide] + " " + (order.awayName || currentRival.name);
      }

      // Keep the card populated when a metric is unavailable instead of
      // showing an empty panel that looks like a failed render.
      if (halftimeStatsEl) {
        var statsSnapshot = halftimeSnapshot && halftimeSnapshot.stats &&
          typeof halftimeSnapshot.stats === "object" ? halftimeSnapshot.stats : {};
        var homeSide = order && (order.homeSide === "home" || order.homeSide === "away")
          ? order.homeSide : "home";
        var awaySide = order && (order.awaySide === "home" || order.awaySide === "away")
          ? order.awaySide : (homeSide === "home" ? "away" : "home");
        if (awaySide === homeSide) awaySide = homeSide === "home" ? "away" : "home";
        var homeStats = statsSnapshot[homeSide] || {};
        var awayStats = statsSnapshot[awaySide] || {};

        function formatHalftimeStat(stats, key, suffix) {
          var rawValue = stats ? stats[key] : null;
          if (rawValue === undefined || rawValue === null || rawValue === "" ||
              !isFinite(Number(rawValue))) return "—";
          return String(Math.max(0, Math.round(Number(rawValue)))) + (suffix || "");
        }

        var halftimeMetrics = [
          ["Владение", formatHalftimeStat(homeStats, "possession", "%"), formatHalftimeStat(awayStats, "possession", "%")],
          ["Удары", formatHalftimeStat(homeStats, "shots"), formatHalftimeStat(awayStats, "shots")],
          ["В створ", formatHalftimeStat(homeStats, "onTarget"), formatHalftimeStat(awayStats, "onTarget")],
          ["Пасы", formatHalftimeStat(homeStats, "passes"), formatHalftimeStat(awayStats, "passes")],
          ["Угловые", formatHalftimeStat(homeStats, "corners"), formatHalftimeStat(awayStats, "corners")],
          ["Штрафные", formatHalftimeStat(homeStats, "freeKicks"), formatHalftimeStat(awayStats, "freeKicks")],
          ["Фолы", formatHalftimeStat(homeStats, "fouls"), formatHalftimeStat(awayStats, "fouls")],
          ["Жёлтые карточки", formatHalftimeStat(homeStats, "yellowCards"), formatHalftimeStat(awayStats, "yellowCards")]
        ];
        halftimeStatsEl.innerHTML = halftimeMetrics.map(function (metric) {
          return '<div class="tf-halftime-stat"><span>' + metric[0] + '</span><strong>' +
            metric[1] + ' <i>—</i> ' + metric[2] + '</strong></div>';
        }).join("");
        halftimeStatsEl.hidden = false;
        if (halftimeStatsEl.removeAttribute) halftimeStatsEl.removeAttribute("hidden");
        if (halftimeStatsEl.style) halftimeStatsEl.style.display = "grid";
        if (typeof halftimeStatsEl.setAttribute === "function") {
          halftimeStatsEl.setAttribute("aria-busy", "false");
          halftimeStatsEl.setAttribute("data-render-ready", "true");
        }
      }

      var currentMentality = halftimeSnapshot && halftimeSnapshot.tactics &&
        halftimeSnapshot.tactics.home ? halftimeSnapshot.tactics.home.mentality : "balanced";
      syncHalftimePlanButtons(currentMentality || "balanced");
      halftimePanel.classList.remove("hidden");
    }
    toggleBtn = document.getElementById("tfCmToggle") || toggleBtn;
    speedBtn = document.getElementById("tfCmSpeed") || speedBtn;
    statusEl = document.getElementById("tfLiveStatus") || statusEl;
    replayBtn = document.getElementById("tfCmReplay") || replayBtn;
    if (toggleBtn) { toggleBtn.disabled = true; toggleBtn.textContent = "Перерыв"; }
    if (speedBtn) speedBtn.disabled = true;
    if (statusEl) statusEl.textContent = "Перерыв";
    if (replayBtn) replayBtn.disabled = !engine || !engine.lastGoalReplay || engine.lastGoalReplay.length < 2;

    // WebView may replace the live-stage subtree after the halftime state change
    // has already been painted. Rebind and render again after two layout frames
    // so the visible (new) panel receives the score and statistics, not a detached node.
    if (!halftimeRefreshGuard && typeof window !== "undefined" &&
        typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          if (engine && engine.statusText === "Перерыв") {
            halftimeRefreshGuard = true;
            try {
              showHalftimePanel();
            } finally {
              halftimeRefreshGuard = false;
            }
          }
        });
      });
    }
  }
  function resumeSecondHalf() {
    if (typeof document !== "undefined" && document.getElementById) {
      var currentHalftimePanel = document.getElementById("tfHalftimePanel");
      if (currentHalftimePanel) halftimePanel = currentHalftimePanel;
    }
    if (!engine || typeof engine.resumeSecondHalf !== "function") return false;
    if (window.TFTactics && typeof window.TFTactics.hasPendingMatchChanges === "function" &&
        window.TFTactics.hasPendingMatchChanges() && typeof window.TFTactics.apply === "function") {
      if (window.TFTactics.apply() === false) return false;
    }
    if (!engine.resumeSecondHalf()) return false;
    if (typeof document !== "undefined" && document.getElementById) {
      var resumedHalftimePanel = document.getElementById("tfHalftimePanel");
      if (resumedHalftimePanel) halftimePanel = resumedHalftimePanel;
    }
    if (halftimePanel) halftimePanel.classList.add("hidden");
    if (liveStage && liveStage.setAttribute) liveStage.setAttribute("data-match-phase", "second-half");
    running = true;
    if (toggleBtn) { toggleBtn.disabled = false; toggleBtn.textContent = "Пауза"; }
    if (speedBtn) speedBtn.disabled = false;
    if (statusEl) statusEl.textContent = "Матч идёт";
    syncHudSafely(engine.getSnapshot());
    lastTs = performance.now();
    if (rafId === null) rafId = requestAnimationFrame(stepFrame);
    return true;
  }
  function playGoalReplay(fromPostMatch, replayIndex) {
    if (!engine || typeof engine.playLastGoalReplay !== "function" || !engine.playLastGoalReplay(replayIndex)) return false;
    var wasRunning = running && engine.statusText === "Матч идёт";
    replayPlaybackActive = true; replayReturnToReport = !!fromPostMatch;
    replayResumeMatch = !fromPostMatch && wasRunning;
    if (fromPostMatch) returnToPostMatchPitch();
    stopLoop(); running = true;
    if (halftimePanel) halftimePanel.classList.add("hidden");
    if (toggleBtn) { toggleBtn.disabled = true; toggleBtn.textContent = "Повтор"; }
    if (speedBtn) speedBtn.disabled = true;
    if (statusEl) statusEl.textContent = "Повтор гола";
    lastTs = performance.now(); rafId = requestAnimationFrame(stepFrame);
    return true;
  }
  function stepFrame(now) {
    // Clear the id of the frame that has just fired before scheduling the next one.
    rafId = null;
    // The running flag is the authoritative pause/close state. Do not bind the
    // simulation to a CSS class that can change during WebView layout transitions.
    if (!running || !engine) return;

    var frameTime = Number(now);
    if (!isFinite(frameTime)) frameTime = performance.now();
    var elapsed = (frameTime - lastTs) / 1000;
    var dt = Math.min(0.05, Math.max(0.001, isFinite(elapsed) ? elapsed : 1 / 60));
    lastTs = frameTime;

    var snapshot;
    try {
      engine.step(dt * speed);
      snapshot = engine.getSnapshot();
    } catch (matchError) {
      running = false;
      stopLoop();
      if (toggleBtn) {
        toggleBtn.disabled = true;
        toggleBtn.textContent = "Ошибка матча";
      }
      if (speedBtn) speedBtn.disabled = true;
      if (statusEl) statusEl.textContent = "Ошибка симуляции";
      pushLog("Ошибка симуляции: " + String(matchError && matchError.message || matchError));
      if (window.console && typeof window.console.error === "function") {
        window.console.error("TacticForge live match stopped after an engine error.", matchError);
      }
      return;
    }

    // Keep the 60 FPS canvas loop independent from the DOM-heavy HUD. The
    // scoreboard, statistics and ticker need at most 10 updates per second.
    // Always publish a status transition immediately (half-time/full-time).
    var snapshotStatus = String(snapshot && snapshot.statusText || "");
    if (lastHudSyncAt === 0 || frameTime - lastHudSyncAt >= 100 ||
        snapshotStatus !== lastHudStatus) {
      syncHudSafely(snapshot);
      lastHudSyncAt = frameTime;
      lastHudStatus = snapshotStatus;
    }
    if (typeof replayPlaybackActive !== "undefined" && replayPlaybackActive && engine && engine.replayActive === false) {
      replayPlaybackActive = false; stopLoop();
      if (replayReturnToReport) {
        replayReturnToReport = false; replayResumeMatch = false;
        renderPostMatchReport(snapshot);
      } else if (replayResumeMatch) {
        replayResumeMatch = false; running = true;
        if (toggleBtn) { toggleBtn.disabled = false; toggleBtn.textContent = "Пауза"; }
        if (speedBtn) speedBtn.disabled = false;
        if (statusEl) statusEl.textContent = "Матч идёт";
        lastTs = frameTime; rafId = requestAnimationFrame(stepFrame);
      } else {
        running = false;
        if (toggleBtn) {
          toggleBtn.disabled = engine.statusText === "Перерыв" || engine.statusText === "Матч завершён";
          toggleBtn.textContent = engine.statusText === "Перерыв" ? "Перерыв" : "Продолжить";
        }
        if (speedBtn) speedBtn.disabled = engine.statusText !== "Матч идёт";
        if (engine.statusText === "Перерыв") showHalftimePanel();
        else if (statusEl) statusEl.textContent = engine.statusText === "Матч завершён" ? "Матч завершён" : "Пауза";
      }
      return;
    }
    if (engine.statusText === "Перерыв" || (snapshot && snapshot.statusText === "Перерыв")) {
      running = false; stopLoop(); showHalftimePanel(); return;
    }
    if (engine.statusText === "Матч завершён" || (snapshot && snapshot.statusText === "Матч завершён")) {
      running = false;
      stopLoop();
      if (toggleBtn) {
        toggleBtn.disabled = true;
        toggleBtn.textContent = "Матч завершён";
      }
      if (speedBtn) speedBtn.disabled = true;
      finalizeCareerFixture(snapshot);
      if (statusEl) statusEl.textContent = "Матч завершён";
      renderPostMatchReport(snapshot);
      return;
    }

    if (running) rafId = requestAnimationFrame(stepFrame);
  }

  function bindLiveChoice(valueEl, rootEl, triggerEl, menuEl, labelEl) {
    if (!valueEl || !rootEl || !triggerEl || !menuEl || !labelEl) return function () {};
    function sync() {
      var value = String(valueEl.value || "");
      var selected = null;
      Array.prototype.forEach.call(menuEl.querySelectorAll("button[data-value]"), function (option) {
        var active = option.getAttribute("data-value") === value;
        option.setAttribute("aria-selected", active ? "true" : "false");
        option.classList.toggle("is-selected", active);
        if (active) selected = option;
      });
      if (selected) labelEl.textContent = selected.textContent.trim();
    }
    function close() {
      menuEl.hidden = true;
      triggerEl.setAttribute("aria-expanded", "false");
    }
    triggerEl.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      var opening = menuEl.hidden;
      menuEl.hidden = !opening;
      triggerEl.setAttribute("aria-expanded", opening ? "true" : "false");
    });
    menuEl.addEventListener("click", function (event) {
      var option = event.target && event.target.closest
        ? event.target.closest("button[data-value]") : null;
      if (!option || !menuEl.contains(option)) return;
      valueEl.value = option.getAttribute("data-value") || "";
      sync();
      close();
    });
    document.addEventListener("click", function (event) {
      if (!rootEl.contains(event.target)) close();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") close();
    });
    sync();
    return sync;
  }

  function applyLiveTactic() {
    if (!engine || typeof engine.setTeamTactic !== "function") {
      if (liveTacticStatusEl) liveTacticStatusEl.textContent = "Сначала начни матч";
      return;
    }
    var formation = liveFormationEl ? liveFormationEl.value : "4-3-3";
    var mentality = liveMentalityEl ? liveMentalityEl.value : "balanced";
    var currentTacticalPlan = window.TFTactics && typeof window.TFTactics.getCurrent === "function"
      ? window.TFTactics.getCurrent() : null;
    var tacticalInstructions = currentTacticalPlan ? {
      shape: currentTacticalPlan.shape,
      defence: currentTacticalPlan.defence,
      attack: currentTacticalPlan.attack
    } : undefined;
    engine.setTeamTactic("home", { formation: formation, mentality: mentality, instructions: tacticalInstructions });
    if (selForm) selForm.value = formation;
    if (selMent) selMent.value = mentality;
    if (liveFormationEl) liveFormationEl.value = formation;
    if (liveMentalityEl) liveMentalityEl.value = mentality;
    liveFormationChoiceSync();
    liveMentalityChoiceSync();
    if (window.TFTactics && typeof window.TFTactics.syncFromMatch === "function") {
      window.TFTactics.syncFromMatch(formation, mentality);
    }
    if (liveTacticStatusEl) liveTacticStatusEl.textContent = formation + " · " +
      (mentality === "attacking" ? "Атака" : mentality === "defensive" ? "Оборона" : "Баланс");
    if (!running && typeof engine.draw === "function") engine.draw();
    syncHudSafely(engine.getSnapshot());
    populatePreMatchHub();
  }

  function syncHalftimePlanButtons(mentality) {
    var labels = { balanced: "Баланс", attacking: "Атака", defensive: "Оборона" };
    var selectedMentality = labels[mentality] ? mentality : "balanced";
    if (halftimePanel && halftimePanel.querySelectorAll) {
      Array.prototype.forEach.call(
        halftimePanel.querySelectorAll("button[data-tf-halftime-mentality]"),
        function (button) {
          button.setAttribute("aria-pressed",
            button.getAttribute("data-tf-halftime-mentality") === selectedMentality ? "true" : "false");
        }
      );
    }
    if (halftimePlanStatusEl) {
      halftimePlanStatusEl.textContent = "Текущая установка: " + labels[selectedMentality];
    }
  }

  function selectHalftimeMentality(mentality) {
    var labels = { balanced: "Баланс", attacking: "Атака", defensive: "Оборона" };
    if (!labels[mentality] || !engine || typeof engine.setTeamTactic !== "function" || !liveMentalityEl) {
      return false;
    }
    liveMentalityEl.value = mentality;
    liveMentalityChoiceSync();
    applyLiveTactic();
    syncHalftimePlanButtons(mentality);
    if (halftimePlanStatusEl) {
      halftimePlanStatusEl.textContent = "На второй тайм: " + labels[mentality];
    }
    return true;
  }

  var TF_MATCH_SLOT_ORDER = {
    "4-3-3": ["GK", "LB", "LCB", "RCB", "RB", "LCM", "DM", "RCM", "LW", "ST", "RW"],
    "4-4-2": ["GK", "LB", "LCB", "RCB", "RB", "LM", "LCM", "RCM", "RM", "ST1", "ST2"],
    "4-2-3-1": ["GK", "LB", "LCB", "RCB", "RB", "DM1", "DM2", "LW", "AM", "RW", "ST"],
    "3-4-2-1": ["GK", "LCB", "CB", "RCB", "LWB", "LCM", "RCM", "RWB", "LAM", "RAM", "ST"],
    "4-1-4-1": ["GK", "LB", "LCB", "RCB", "RB", "DM", "LM", "LCM", "RCM", "RM", "ST"]
  };

  function tfMatchRole(slot, roleName) {
    var role = String(roleName || "").toLowerCase();
    var fallback = {
      GK: "GK", LB: "LB", LWB: "LB", RB: "RB", RWB: "RB",
      LCB: "CB", RCB: "CB", CB: "CB",
      DM: "CDM", DM1: "CDM", DM2: "CDM",
      LCM: "CM", RCM: "CM", LM: "LM", RM: "RM",
      LW: "LW", RW: "RW", AM: "CAM", LAM: "LAM", RAM: "RAM",
      ST: "ST", ST1: "ST", ST2: "ST"
    };
    if (slot === "GK") return "GK";
    if (/wing-back|full-back|inverted wing-back/.test(role)) return /^L/.test(slot) ? "LB" : "RB";
    if (/central defender|ball-playing defender|stopper/.test(role)) return "CB";
    if (/anchor|half back|defensive midfielder/.test(role)) return "CDM";
    if (/deep-lying playmaker|box-to-box|central midfielder|mezzala/.test(role)) return "CM";
    if (/advanced playmaker|attacking midfielder|shadow striker/.test(role)) {
      return slot === "LAM" ? "LAM" : slot === "RAM" ? "RAM" : "CAM";
    }
    if (/winger|inside forward|inverted winger|wide playmaker/.test(role)) {
      if (slot === "LW" || slot === "LAM") return "LW";
      if (slot === "RW" || slot === "RAM") return "RW";
      return slot === "LM" ? "LM" : slot === "RM" ? "RM" : fallback[slot] || "CM";
    }
    if (/forward/.test(role)) return "ST";
    return fallback[slot] || "CM";
  }

  function tfMatchAttribute(value, fallback) {
    var score = Number(value);
    return isFinite(score) ? Math.max(35, Math.min(100, Math.round(score * 5))) : fallback;
  }
  function tfCareerMatchReadiness(player) {
    var condition = Math.max(0, Math.min(100, Number(player && player.condition) || 90));
    var sharpness = Math.max(0, Math.min(100, Number(player && player.sharpness) || 70));
    var morale = Math.max(0, Math.min(100, Number(player && player.morale) || 70));
    var form = Math.max(-5, Math.min(5, Number(player && player.form) || 0));
    var fatigue = Math.max(0, Math.min(100, Number(player && player.fatigue) || 0));
    return Math.max(0.76, Math.min(1.06, 0.855 + condition * 0.0011 + sharpness * 0.00035 + morale * 0.0003 + form * 0.007 - fatigue * 0.0008));
  }
  function tfCareerMatchAttribute(player, value, fallback) {
    return Math.max(30, Math.min(100, Math.round(tfMatchAttribute(value, fallback) * tfCareerMatchReadiness(player))));
  }

  function buildTacticalMatchPlayers(tacticalPlan, formation) {
    var game = window.TFGame;
    var state = game && game.state;
    var slots = TF_MATCH_SLOT_ORDER[formation];
    if (!state || !Array.isArray(state.players) || !tacticalPlan || !slots) return null;
    var lineup = tacticalPlan.lineup || {};
    var roster = state.players.filter(function (player) {
      return player.clubId === state.managedClubId && !player.retired;
    });
    var players = slots.map(function (slot, index) {
      var id = lineup[slot];
      var player = roster.find(function (item) { return item.id === id; });
      if (!player) return null;
      var attributes = player.attributes || {};
      var ca = Number(player.ca || 0);
      var rating = Math.max(50, Math.min(95, Math.round(55 + ca * 0.22)));
      var readiness = tfCareerMatchReadiness(player);
      rating = Math.max(35, Math.min(100, Math.round(rating * readiness)));
      var matchPlayer = {
        playerId: player.id,
        number: Number(player.shirtNumber || player.squadNumber || player.number || index + 1),
        name: player.name,
        slot: slot,
        tacticalRole: String(tacticalPlan.roles && tacticalPlan.roles[slot] || ""),
        role: tfMatchRole(slot, tacticalPlan.roles && tacticalPlan.roles[slot]),
        rating: rating,
        pace: tfCareerMatchAttribute(player, attributes.pace, rating),
        passing: tfCareerMatchAttribute(player, attributes.passing, rating),
        shooting: tfCareerMatchAttribute(player, attributes.finishing, rating),
        vision: tfCareerMatchAttribute(player, attributes.vision, rating),
        decisions: tfCareerMatchAttribute(player, attributes.decisions, rating),
        technique: tfCareerMatchAttribute(player, attributes.technique, rating),
        dribbling: tfCareerMatchAttribute(player, attributes.dribbling, rating),
        tackling: tfCareerMatchAttribute(player, attributes.tackling, rating),
        positioning: tfCareerMatchAttribute(player, attributes.positioning, rating),
        offBall: tfCareerMatchAttribute(player, attributes.offTheBall, rating),
        acceleration: tfCareerMatchAttribute(player, attributes.acceleration, rating),
        agility: tfCareerMatchAttribute(player, attributes.agility, rating),
        balance: tfCareerMatchAttribute(player, attributes.balance, rating),
        anticipation: tfCareerMatchAttribute(player, attributes.anticipation, rating),
        firstTouch: tfCareerMatchAttribute(player, attributes.firstTouch, rating),
        composure: tfCareerMatchAttribute(player, attributes.composure, rating),
        stamina: tfCareerMatchAttribute(player, attributes.stamina, rating),
        workRate: tfCareerMatchAttribute(player, attributes.workRate, rating),
        strength: tfCareerMatchAttribute(player, attributes.strength, rating),
        longShots: tfCareerMatchAttribute(player, attributes.longShots, rating),
        crossing: tfCareerMatchAttribute(player, attributes.crossing, rating),
        corners: tfCareerMatchAttribute(player, attributes.corners, rating),
        freeKickTaking: tfCareerMatchAttribute(player, attributes.freeKicks !== undefined ? attributes.freeKicks : attributes.freeKickTaking, rating),
        penaltyTaking: tfCareerMatchAttribute(player, attributes.penalties !== undefined ? attributes.penalties : attributes.penaltyTaking, rating),
        heading: tfCareerMatchAttribute(player, attributes.heading, rating),
        jumping: tfCareerMatchAttribute(player, attributes.jumping, rating),
        preferredFoot: String(player.preferredFoot || player.foot ||
          attributes.preferredFoot || "right").toLowerCase(),
        gk: slot === "GK" ? Math.max(rating, tfCareerMatchAttribute(player, attributes.reflexes, rating)) : 52
      };
      var savedPosition = tacticalPlan.positions && tacticalPlan.positions[slot];
      if (savedPosition && isFinite(Number(savedPosition.x)) && isFinite(Number(savedPosition.y))) {
        matchPlayer.homeX = Math.max(0.06, Math.min(0.94, 1 - Number(savedPosition.y) / 100));
        matchPlayer.homeY = Math.max(0.05, Math.min(0.95, Number(savedPosition.x) / 100));
      }
      return matchPlayer;
    });
    return players.length === 11 && players.every(Boolean) ? players : null;
  }

  var TF_CAREER_CLUB_KITS = {
    "eng-pl": [
      ["#B3263E", "#111111"], ["#EF0107", "#FFFFFF"], ["#670E36", "#95BFE5"],
      ["#E30613", "#FFFFFF"], ["#0057B8", "#FFFFFF"], ["#034694", "#FFFFFF"],
      ["#87CEEB", "#FFFFFF"], ["#1B458F", "#C41230"], ["#003399", "#FFFFFF"],
      ["#FFFFFF", "#000000"], ["#F7A600", "#000000"], ["#005EB8", "#FFFFFF"],
      ["#FFFFFF", "#1D428A"], ["#C8102E", "#FFFFFF"], ["#6CABDD", "#FFFFFF"],
      ["#DA291C", "#FFFFFF"], ["#000000", "#FFFFFF"], ["#DD0000", "#FFFFFF"],
      ["#E00020", "#FFFFFF"], ["#FFFFFF", "#132257"]
    ],
    "eng-ch": [
      ["#0067B1", "#FFFFFF"], ["#009FE3", "#FFFFFF"], ["#FFFFFF", "#00205B"],
      ["#D71920", "#FFFFFF"], ["#6C1D45", "#99D6EA"], ["#0070B5", "#FFFFFF"],
      ["#D71920", "#FFFFFF"], ["#FFFFFF", "#000000"], ["#D71920", "#FFFFFF"],
      ["#D71920", "#FFFFFF"], ["#003B71", "#FFFFFF"], ["#FFF200", "#009B3A"],
      ["#001489", "#FFFFFF"], ["#FFFFFF", "#003A70"], ["#1D5BA4", "#FFFFFF"],
      ["#EE2737", "#FFFFFF"], ["#D71920", "#FFFFFF"], ["#E31837", "#FFFFFF"],
      ["#FFFFFF", "#000000"], ["#FBE122", "#D00027"], ["#122F67", "#FFFFFF"],
      ["#7A263A", "#1BB1E7"], ["#FDB913", "#231F20"], ["#D71920", "#FFFFFF"]
    ],
    "esp-1": [
      ["#EE2523", "#FFFFFF"], ["#CE3524", "#FFFFFF"], ["#D71920", "#0A2342"],
      ["#8ACDEB", "#D71920"], ["#0055A4", "#FFFFFF"], ["#006B3F", "#FFFFFF"],
      ["#A50044", "#004D98"], ["#00529F", "#FFFFFF"], ["#ED1B24", "#00529F"],
      ["#0073BD", "#FFFFFF"], ["#007A4D", "#FFFFFF"], ["#E30613", "#FFFFFF"],
      ["#00529B", "#FFFFFF"], ["#007FC8", "#FFFFFF"], ["#00954C", "#FFFFFF"],
      ["#FFFFFF", "#FEBE10"], ["#00529F", "#FFFFFF"], ["#D71920", "#FFFFFF"],
      ["#FFFFFF", "#000000"], ["#FBE122", "#00529F"]
    ],
    "ger-1": [
      ["#DC052D", "#FFFFFF"], ["#FDE100", "#000000"], ["#FFFFFF", "#DD0741"],
      ["#FFFFFF", "#E32219"], ["#005CA9", "#FFFFFF"], ["#E32219", "#000000"],
      ["#D5001C", "#000000"], ["#E1000F", "#000000"], ["#BA1C2F", "#FFFFFF"],
      ["#C3141E", "#FFFFFF"], ["#E3000B", "#FFFFFF"], ["#FFFFFF", "#000000"],
      ["#FFFFFF", "#005CA9"], ["#FFFFFF", "#E30613"], ["#008B53", "#FFFFFF"],
      ["#004D9D", "#FFFFFF"], ["#000000", "#FFFFFF"], ["#005CA9", "#000000"]
    ],
    "ita-1": [
      ["#1B3E8A", "#000000"], ["#C8102E", "#002D62"], ["#C8102E", "#002D62"],
      ["#0066B3", "#FFFFFF"], ["#542583", "#FFFFFF"], ["#FDE100", "#00529B"],
      ["#A01D26", "#003A70"], ["#0066B3", "#000000"], ["#FFFFFF", "#000000"],
      ["#87D8F7", "#FFFFFF"], ["#FDE100", "#D71920"], ["#FB090B", "#000000"],
      ["#D71920", "#FFFFFF"], ["#00A0DF", "#FFFFFF"], ["#FDE100", "#00529B"],
      ["#8E1B3A", "#F5A623"], ["#008C45", "#000000"], ["#7A263A", "#FFFFFF"],
      ["#000000", "#FFFFFF"], ["#000000", "#D71920"]
    ],
    "fra-1": [
      ["#000000", "#FFFFFF"], ["#00529B", "#FFFFFF"], ["#E30613", "#FFFFFF"],
      ["#0A2342", "#87CEEB"], ["#D71920", "#FDE100"], ["#FDE100", "#D71920"],
      ["#F36C21", "#000000"], ["#E01F26", "#0A2342"], ["#FFFFFF", "#004D98"],
      ["#00AEEF", "#FFFFFF"], ["#D71920", "#FFFFFF"], ["#D71920", "#000000"],
      ["#87CEEB", "#0A2342"], ["#004170", "#DA291C"], ["#E30613", "#000000"],
      ["#00529B", "#FFFFFF"], ["#5B2C83", "#FFFFFF"], ["#87CEEB", "#FFFFFF"]
    ]
  };

  function tfGetCareerMatchKit(club) {
    var match = club && String(club.id || "").match(/^(eng-pl|eng-ch|esp-1|ger-1|ita-1|fra-1)-([0-9]{2})$/);
    if (club && club.matchColors && club.matchColors.primary) {
      return {
        primary: String(club.matchColors.primary),
        secondary: String(club.matchColors.secondary || "#ffffff")
      };
    }
    var palette = match && TF_CAREER_CLUB_KITS[match[1]]
      ? TF_CAREER_CLUB_KITS[match[1]][Number(match[2]) - 1] : null;
    return palette
      ? { primary: palette[0], secondary: palette[1] }
      : { primary: "#174A70", secondary: "#FFFFFF" };
  }

  function tfCareerColorRgb(color) {
    var value = String(color || "").replace(/^#/, "");
    if (!/^[0-9a-f]{6}$/i.test(value)) return null;
    return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
  }

  function tfCareerColorsClash(first, second) {
    var a = tfCareerColorRgb(first), b = tfCareerColorRgb(second);
    if (!a || !b) return false;
    var r = a[0] - b[0], g = a[1] - b[1], blue = a[2] - b[2];
    return Math.sqrt(r * r + g * g + blue * blue) < 132;
  }

  function tfCareerNumberColor(color) {
    var rgb = tfCareerColorRgb(color);
    if (!rgb) return "#FFFFFF";
    return (rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114) > 160
      ? "#14202B" : "#FFFFFF";
  }

  function buildCareerOpponentMatchPlayers(clubId, formation) {
    var game = window.TFGame;
    var state = game && game.state;
    var supportedFormations = ["4-3-3", "4-2-3-1", "3-4-2-1", "4-1-4-1"];
    var formationKey = supportedFormations.indexOf(formation) >= 0 ? formation : "4-3-3";
    var slots = TF_MATCH_SLOT_ORDER[formationKey];
    if (!state || !Array.isArray(state.players) || clubId == null || !slots) return null;

    var roster = state.players.filter(function (player) {
      return player && String(player.clubId) === String(clubId) && !player.retired;
    });
    if (roster.length < 11) return null;

    var positionPreferences = {
      GK: ["GK"],
      LB: ["LB", "LWB"],
      LWB: ["LWB", "LB", "LM", "LW"],
      LCB: ["CB", "LCB", "RCB"],
      CB: ["CB", "LCB", "RCB"],
      RCB: ["CB", "RCB", "LCB"],
      RB: ["RB", "RWB"],
      RWB: ["RWB", "RB", "RM", "RW"],
      LM: ["LM", "LW", "RM", "RW", "AM", "CM"],
      LCM: ["CM", "DM", "AM"],
      RCM: ["CM", "DM", "AM"],
      RM: ["RM", "RW", "LM", "LW", "AM", "CM"],
      DM: ["DM", "CM", "AM"],
      DM1: ["DM", "CM", "AM"],
      DM2: ["DM", "CM", "AM"],
      LW: ["LW", "LM", "RW", "RM", "ST", "CF"],
      RW: ["RW", "RM", "LW", "LM", "ST", "CF"],
      AM: ["AM", "CM", "CF"],
      LAM: ["AM", "LW", "LM", "CM"],
      RAM: ["AM", "RW", "RM", "CM"],
      ST: ["ST", "CF", "LW", "RW"],
      ST1: ["ST", "CF", "LW", "RW"],
      ST2: ["ST", "CF", "LW", "RW"]
    };
    var usedIds = Object.create(null);

    function positionList(player) {
      var list = Array.isArray(player.positions) ? player.positions.slice() : [];
      var primary = String(player.primaryPosition || "").toUpperCase();
      if (primary && list.indexOf(primary) < 0) list.push(primary);
      return list.map(function (position) { return String(position || "").toUpperCase(); });
    }

    function choosePlayer(slot) {
      var preferred = positionPreferences[slot] || [];
      var best = null;
      var bestRank = Infinity;
      var bestAbility = -Infinity;
      roster.forEach(function (player) {
        var key = String(player.id);
        if (usedIds[key]) return;
        var positions = positionList(player);
        var rank = preferred.length + 1;
        for (var p = 0; p < preferred.length; p += 1) {
          if (positions.indexOf(preferred[p]) >= 0) {
            rank = p;
            break;
          }
        }
        var ability = Number(player.ca) || 0;
        if (rank < bestRank || (rank === bestRank && ability > bestAbility)) {
          best = player;
          bestRank = rank;
          bestAbility = ability;
        }
      });
      if (best) usedIds[String(best.id)] = true;
      return best;
    }

    var players = slots.map(function (slot, index) {
      var player = choosePlayer(slot);
      if (!player) return null;
      var attributes = player.attributes || {};
      var ca = Number(player.ca || 0);
      var rating = Math.max(50, Math.min(95, Math.round(55 + ca * 0.22)));
      var readiness = tfCareerMatchReadiness(player);
      rating = Math.max(35, Math.min(100, Math.round(rating * readiness)));
      var sourceNumber = player.shirtNumber || player.squadNumber || player.number;
      var shirtNumber = Number(sourceNumber);
      return {
        playerId: player.id,
        number: isFinite(shirtNumber) && shirtNumber > 0 ? Math.round(shirtNumber) : index + 1,
        name: String(player.name || "Игрок"),
        slot: slot,
        tacticalRole: "",
        role: tfMatchRole(slot, ""),
        rating: rating,
        pace: tfCareerMatchAttribute(player, attributes.pace, rating),
        passing: tfCareerMatchAttribute(player, attributes.passing, rating),
        shooting: tfCareerMatchAttribute(player, attributes.finishing, rating),
        vision: tfCareerMatchAttribute(player, attributes.vision, rating),
        decisions: tfCareerMatchAttribute(player, attributes.decisions, rating),
        technique: tfCareerMatchAttribute(player, attributes.technique, rating),
        dribbling: tfCareerMatchAttribute(player, attributes.dribbling, rating),
        tackling: tfCareerMatchAttribute(player, attributes.tackling, rating),
        positioning: tfCareerMatchAttribute(player, attributes.positioning, rating),
        offBall: tfCareerMatchAttribute(player, attributes.offTheBall, rating),
        acceleration: tfCareerMatchAttribute(player, attributes.acceleration, rating),
        agility: tfCareerMatchAttribute(player, attributes.agility, rating),
        balance: tfCareerMatchAttribute(player, attributes.balance, rating),
        anticipation: tfCareerMatchAttribute(player, attributes.anticipation, rating),
        firstTouch: tfCareerMatchAttribute(player, attributes.firstTouch, rating),
        composure: tfCareerMatchAttribute(player, attributes.composure, rating),
        stamina: tfCareerMatchAttribute(player, attributes.stamina, rating),
        workRate: tfCareerMatchAttribute(player, attributes.workRate, rating),
        strength: tfCareerMatchAttribute(player, attributes.strength, rating),
        longShots: tfCareerMatchAttribute(player, attributes.longShots, rating),
        crossing: tfCareerMatchAttribute(player, attributes.crossing, rating),
        corners: tfCareerMatchAttribute(player, attributes.corners, rating),
        freeKickTaking: tfCareerMatchAttribute(player, attributes.freeKicks !== undefined ? attributes.freeKicks : attributes.freeKickTaking, rating),
        penaltyTaking: tfCareerMatchAttribute(player, attributes.penalties !== undefined ? attributes.penalties : attributes.penaltyTaking, rating),
        heading: tfCareerMatchAttribute(player, attributes.heading, rating),
        jumping: tfCareerMatchAttribute(player, attributes.jumping, rating),
        preferredFoot: String(player.preferredFoot || player.foot ||
          attributes.preferredFoot || "right").toLowerCase(),
        gk: slot === "GK" ? Math.max(rating, tfCareerMatchAttribute(player, attributes.reflexes, rating)) : 52
      };
    });
    return players.length === 11 && players.every(Boolean) ? players : null;
  }

  function tfBenchPlayerNumber(player, index) {
    var sourceNumber = player && (player.shirtNumber || player.squadNumber || player.number);
    var shirtNumber = Number(sourceNumber);
    return isFinite(shirtNumber) && shirtNumber > 0 ? Math.round(shirtNumber) : index + 12;
  }

  function buildTacticalMatchBench(tacticalPlan, selectedXI) {
    var game = window.TFGame;
    var state = game && game.state;
    if (!state || !Array.isArray(state.players)) return [];
    var usedIds = Object.create(null);
    var lineup = tacticalPlan && tacticalPlan.lineup || {};
    Object.keys(lineup).forEach(function (slot) {
      if (lineup[slot] != null) usedIds[String(lineup[slot])] = true;
    });
    (selectedXI || []).forEach(function (player) {
      if (player && player.playerId != null) usedIds[String(player.playerId)] = true;
    });
    var roster = state.players.filter(function (player) {
      return player.clubId === state.managedClubId && !player.retired &&
        !usedIds[String(player.id)];
    });
    if (!Object.keys(usedIds).length) {
      var presumedStarters = roster.slice().sort(function (a, b) {
        return Number(b.ca || 0) - Number(a.ca || 0);
      }).slice(0, 11);
      presumedStarters.forEach(function (player) { usedIds[String(player.id)] = true; });
      roster = roster.filter(function (player) { return !usedIds[String(player.id)]; });
    }
    roster.sort(function (a, b) { return Number(b.ca || 0) - Number(a.ca || 0); });
    var keeperIndex = roster.findIndex(function (player) {
      var positions = Array.isArray(player.positions) ? player.positions : [];
      return String(player.group || "").toUpperCase() === "GK" ||
        String(player.primaryPosition || "").toUpperCase() === "GK" ||
        positions.indexOf("GK") >= 0;
    });
    var ordered = [];
    if (keeperIndex >= 0) ordered.push(roster.splice(keeperIndex, 1)[0]);
    ordered = ordered.concat(roster).slice(0, 7);
    return ordered.map(function (player, index) {
      var attributes = player.attributes || {};
      var ca = Number(player.ca || 0);
      var rating = Math.max(50, Math.min(95, Math.round(55 + ca * 0.22)));
      return {
        id: String(player.id),
        number: tfBenchPlayerNumber(player, index),
        name: String(player.name || "Игрок"),
        rating: rating,
        pace: tfMatchAttribute(attributes.pace, rating),
        passing: tfMatchAttribute(attributes.passing, rating),
        shooting: tfMatchAttribute(attributes.finishing, rating),
        vision: tfMatchAttribute(attributes.vision, rating),
        decisions: tfMatchAttribute(attributes.decisions, rating),
        technique: tfMatchAttribute(attributes.technique, rating),
        dribbling: tfMatchAttribute(attributes.dribbling, rating),
        tackling: tfMatchAttribute(attributes.tackling, rating),
        positioning: tfMatchAttribute(attributes.positioning, rating),
        offBall: tfMatchAttribute(attributes.positioning, rating),
        firstTouch: tfMatchAttribute(attributes.firstTouch, rating),
        composure: tfMatchAttribute(attributes.composure, rating),
        stamina: tfMatchAttribute(attributes.stamina, rating),
        workRate: tfMatchAttribute(attributes.workRate, rating),
        strength: tfMatchAttribute(attributes.strength, rating),
        longShots: tfMatchAttribute(attributes.longShots, rating),
        gk: String(player.group || "").toUpperCase() === "GK"
          ? Math.max(rating, tfMatchAttribute(attributes.reflexes, rating)) : 52
      };
    });
  }

  function buildOpponentMatchTactics(opponentPlayers, managerPlayers, opponentManager) {
    function average(players, key, fallback) {
      if (!Array.isArray(players) || !players.length) return fallback;
      var total = 0, count = 0;
      players.forEach(function (player) {
        var value = Number(player && player[key]);
        if (isFinite(value) && value > 0) { total += value; count += 1; }
      });
      return count ? total / count : fallback;
    }
    var opponentRating = average(opponentPlayers, "rating", 74);
    var managerRating = average(managerPlayers, "rating", 74);
    var pace = average(opponentPlayers, "pace", 72);
    var passing = average(opponentPlayers, "passing", 72);
    var vision = average(opponentPlayers, "vision", 72);
    var decisions = average(opponentPlayers, "decisions", 72);
    var dribbling = average(opponentPlayers, "dribbling", 72);
    var shooting = average(opponentPlayers, "shooting", 72);
    var relativeStrength = opponentRating - managerRating;
    var isStronger = relativeStrength >= 4;
    var isWeaker = relativeStrength <= -4;
    var profile = opponentManager && typeof opponentManager === "object" ? opponentManager : null;
    var supportedFormations = ["4-3-3", "4-2-3-1", "3-4-2-1", "4-1-4-1"];
    var formation = profile && supportedFormations.indexOf(profile.formation) >= 0
      ? profile.formation : "4-3-3";
    var mentality = profile && ["attacking", "balanced", "defensive"].indexOf(profile.mentality) >= 0
      ? profile.mentality : (isStronger ? "attacking" : (isWeaker ? "defensive" : "balanced"));
    if (profile && mentality === "balanced") {
      if (isStronger) mentality = "attacking";
      else if (isWeaker) mentality = "defensive";
    }
    var defaultInstructions = {
      shape: {
        width: pace >= 76 ? "wide" : "narrow",
        tempo: pace + passing >= 150 ? "high" : "medium",
        passing: passing >= 78 ? "short" : "direct",
        buildUp: pace >= 75 ? "quick" : "patient",
        creativity: vision + decisions >= 150 ? "expressive" : "disciplined"
      },
      defence: {
        press: isStronger ? "high" : "medium",
        line: isStronger ? "high" : (isWeaker ? "deep" : "standard"),
        block: isWeaker ? "high" : "low",
        tackling: isStronger && decisions >= 76 ? "aggressive" : "normal"
      },
      attack: {
        finalThird: shooting >= 76 ? "early" : "work",
        overlap: pace >= 74 ? "both" : "none",
        counter: "on",
        passIntoSpace: pace >= 72,
        dribbling: dribbling >= 77 ? "more" : "less"
      }
    };
    var instructions = profile && profile.instructions
      ? JSON.parse(JSON.stringify(profile.instructions))
      : defaultInstructions;
    return {
      formation: formation,
      managerName: profile && profile.name ? String(profile.name) : "",
      styleId: profile && profile.styleId ? String(profile.styleId) : "adaptive",
      styleName: profile && profile.styleName ? String(profile.styleName) : "Адаптивная тактика",
      mentality: mentality,
      instructions: instructions,
      relativeStrength: relativeStrength
    };
  }

  function start2DMatch() {
    if (postMatchContinueBtn) postMatchContinueBtn.hidden = true;
    if (engine && engineMatchCounter === matchCounter && engine.statusText !== "Матч завершён") {
      if (prematchStage) prematchStage.classList.add("hidden");
      if (liveStage) liveStage.classList.remove("hidden");
      if (postMatchStage) postMatchStage.classList.add("hidden");
      if (modal) {
        modal.classList.remove("tf-postmatch-mode");
        modal.classList.add("tf-live-mode");
      }
      if (modal) modal.scrollTop = 0;
      if (liveStage) liveStage.scrollTop = 0;
      if (switchHubBtn) {
        switchHubBtn.textContent = "Тактика";
        switchHubBtn.style.display = "inline-block";
      }
      if (start2DBtn) start2DBtn.style.display = "none";
      if (hubHeaderClub) hubHeaderClub.textContent = currentClub + " · Центр матча";
      setActiveNav(navMatch);
      var currentHalftimePanel = document.getElementById("tfHalftimePanel");
      if (currentHalftimePanel) halftimePanel = currentHalftimePanel;
      if (halftimePanel) halftimePanel.classList.add("hidden");
      if (engine.statusText === "Перерыв") {
        running = false; stopLoop(); showHalftimePanel();
      } else {
        running = true;
        if (toggleBtn) { toggleBtn.disabled = false; toggleBtn.textContent = "Пауза"; }
        if (speedBtn) speedBtn.disabled = false;
        if (statusEl) statusEl.textContent = "Матч идёт";
        lastTs = performance.now();
        if (rafId === null) rafId = requestAnimationFrame(stepFrame);
      }
      if (engine && typeof engine.draw === "function") engine.draw();
      syncHudSafely(engine.getSnapshot());

      return;
    }
    stopLoop();
    if (matchCounter === 0) matchCounter = 1;
    var fixtureReady = prepareNextCareerFixture(true);
    if (!fixtureReady) {
      running = false;
      if (statusEl) statusEl.textContent = "Нет предстоящих матчей в календаре";
      pushLog("В календаре нет предстоящих матчей для 2D-симуляции.");
      return;
    }
    populatePreMatchHub();
    if (hubHeaderClub) hubHeaderClub.textContent = currentClub + " · Центр матча";

    if (prematchStage) prematchStage.classList.add("hidden");
    if (liveStage) liveStage.classList.remove("hidden");
    if (postMatchStage) postMatchStage.classList.add("hidden");
    if (halftimePanel) halftimePanel.classList.add("hidden");
    if (modal) {
      modal.classList.remove("tf-postmatch-mode");
      modal.classList.add("tf-live-mode");
    }
    if (switchHubBtn) {
      switchHubBtn.textContent = "Тактика";
      switchHubBtn.style.display = "inline-block";
    }
    if (start2DBtn) start2DBtn.style.display = "none";
    setActiveNav(navMatch);

    if (logEl) logEl.innerHTML = "";
    lastEventText = "";
    pushLog("Матч #" + matchCounter + ": " + currentClub + " — " + currentRival.name);

    running = true;
    if (toggleBtn) { toggleBtn.disabled = false; toggleBtn.textContent = "Пауза"; }
    if (speedBtn) speedBtn.disabled = false;
    setMatchSpeed(1);

    var Ctor = window.TacticForgeMatchEngine
      ? (typeof window.TacticForgeMatchEngine === "function"
          ? window.TacticForgeMatchEngine
          : window.TacticForgeMatchEngine.MatchEngine)
      : null;

    var selectedTacticalPlan = window.TFTactics && typeof window.TFTactics.getCurrent === "function"
      ? window.TFTactics.getCurrent() : null;
    var selectedFormation = selForm ? selForm.value : "4-3-3";
    var selectedMentality = selMent ? selMent.value : "balanced";
    var selectedInstructions = selectedTacticalPlan ? {
      shape: selectedTacticalPlan.shape,
      defence: selectedTacticalPlan.defence,
      attack: selectedTacticalPlan.attack
    } : null;
    var selectedSetPieces = selectedTacticalPlan && selectedTacticalPlan.setPieces
      ? selectedTacticalPlan.setPieces : null;
    var managerStartingXI = buildTacticalMatchPlayers(selectedTacticalPlan, selectedFormation);
    var uniqueManagerIds = [];
    var validManagerXI = !!(managerStartingXI && managerStartingXI.length === 11 &&
      managerStartingXI.every(function (player) {
        if (!player || player.playerId == null || uniqueManagerIds.indexOf(String(player.playerId)) >= 0) return false;
        uniqueManagerIds.push(String(player.playerId));
        return true;
      }));
    if (!validManagerXI) {
      running = false;
      stopLoop();
      if (prematchStage) prematchStage.classList.remove("hidden");
      if (liveStage) liveStage.classList.add("hidden");
      if (modal) modal.classList.remove("tf-live-mode");
      if (switchHubBtn) switchHubBtn.style.display = "none";
      if (start2DBtn) { start2DBtn.style.display = "inline-block"; start2DBtn.textContent = "Начать матч"; }
      setActiveNav(navHub);
      renderPreMatchSquad("Нельзя начать матч: назначь 11 разных футболистов на все позиции.", true);
      return;
    }
    var opponentClubId = currentCareerFixture
      ? (currentCareerFixture.managedIsHome === false ? currentCareerFixture.homeId : currentCareerFixture.awayId)
      : null;
    var matchState = window.TFGame && window.TFGame.state;
    var opponentManager = matchState && matchState.managers ? matchState.managers[opponentClubId] : null;
    var preferredOpponentFormation = opponentManager && opponentManager.formation
      ? opponentManager.formation : "4-3-3";
    var opponentStartingXI = buildCareerOpponentMatchPlayers(opponentClubId, preferredOpponentFormation);
    var opponentTacticalPlan = buildOpponentMatchTactics(opponentStartingXI, managerStartingXI, opponentManager);
    var matchClubs = matchState && Array.isArray(matchState.clubs) ? matchState.clubs : [];
    var managerClub = matchClubs.find(function (club) {
      return club && String(club.id) === String(matchState.managedClubId);
    }) || null;
    var opponentClub = matchClubs.find(function (club) {
      return club && String(club.id) === String(opponentClubId);
    }) || null;
    if (opponentTacticalPlan.managerName) {
      pushLog("Тренер соперника: " + opponentTacticalPlan.managerName + " · " +
        opponentTacticalPlan.styleName + " · схема " + opponentTacticalPlan.formation);
    }
    var managerKit = tfGetCareerMatchKit(managerClub);
    var opponentKit = tfGetCareerMatchKit(opponentClub);
    if (tfCareerColorsClash(managerKit.primary, opponentKit.primary)) {
      opponentKit = { primary: opponentKit.secondary, secondary: opponentKit.primary };
    }

    engine = Ctor ? new Ctor({
      canvas: canvas,
      width: canvas.width,
      height: canvas.height,
      flipHorizontal: currentCareerFixture && currentCareerFixture.managedIsHome === false,
      homeFormation: selectedFormation,
      awayFormation: opponentTacticalPlan.formation,
      homeMentality: selectedMentality,
      awayMentality: opponentTacticalPlan.mentality,
      homeInstructions: selectedInstructions,
      homeSetPieces: selectedSetPieces,
      awayInstructions: opponentTacticalPlan.instructions,
      homePlayers: managerStartingXI || undefined,
      awayPlayers: opponentStartingXI || undefined,
      homeColor: managerKit.primary,
      awayColor: opponentKit.primary,
      homeSecondaryColor: managerKit.secondary,
      awaySecondaryColor: opponentKit.secondary,
      homeNumberColor: tfCareerNumberColor(managerKit.primary),
      awayNumberColor: tfCareerNumberColor(opponentKit.primary),
      homeKeeperColor: "#C8EF83",
      awayKeeperColor: "#F6C453",
      onFx: function (payload) {
        if (fx && typeof fx.pushFx === "function") fx.pushFx(payload);
      },
      onAfterDraw: function () {
        if (fx && typeof fx.draw === "function") fx.draw();
      }
    }) : null;
    if (engine && typeof engine.assignInitialPossession === "function") {
      engine.assignInitialPossession(matchCounter % 2 === 0 ? "away" : "home");
    }

    engineMatchCounter = matchCounter;
    if (window.TFTactics && typeof window.TFTactics.markCurrentPlanApplied === "function") {
      window.TFTactics.markCurrentPlanApplied();
    }
    if (liveFormationEl) liveFormationEl.value = selForm ? selForm.value : "4-3-3";
    if (liveMentalityEl) liveMentalityEl.value = selMent ? selMent.value : "balanced";
    liveFormationChoiceSync();
    liveMentalityChoiceSync();


    if (fx && typeof fx.destroy === "function") fx.destroy();
    fx = null;
    if (engine && window.TacticForgeMatchFX && typeof window.TacticForgeMatchFX.attach === "function") {
      fx = window.TacticForgeMatchFX.attach(engine);
    }

    if (modal) {
      modal.scrollTop = 0;
      modal.classList.add("open");
    }
    if (liveStage) liveStage.scrollTop = 0;
    lastTs = performance.now();
    if (engine) {
      // Register the first frame before touching presentation code.
      rafId = requestAnimationFrame(stepFrame);
      try {
        engine.draw();
      } catch (initialDrawError) {
        if (window.console && typeof window.console.error === "function") {
          window.console.error("Initial match draw failed; the live loop will report any engine error.", initialDrawError);
        }
      }
      var initialSnapshot = engine.getSnapshot();
      syncHudSafely(initialSnapshot);
      lastHudSyncAt = performance.now();
      lastHudStatus = String(initialSnapshot && initialSnapshot.statusText || "");
    } else {
      pushLog("Ошибка загрузки движка матча");
    }
  }

  function ensureManagerBrief(home, metrics) {
    if (!home || !metrics || document.getElementById("tfManagerBrief")) return;
    var brief = document.createElement("section");
    brief.id = "tfManagerBrief";
    brief.className = "tf-manager-brief";
    brief.innerHTML =
      '<div><span class="tf-manager-label">Положение в лиге</span>' +
      '<div class="tf-manager-value" id="tfManagerRank">—</div>' +
      '<div class="tf-manager-sub" id="tfManagerPoints">Таблица обновится после матчей</div></div>' +
      '<div><span class="tf-manager-label">Последние результаты</span>' +
      '<div class="tf-manager-form" id="tfManagerForm"><span class="tf-manager-sub">Первые матчи впереди</span></div></div>' +
      '<div class="tf-manager-squad"><span class="tf-manager-label">Состав</span>' +
      '<div class="tf-manager-value" id="tfManagerSquad">—</div>' +
      '<div class="tf-manager-sub">футболистов</div></div>';
    if (metrics.parentNode) metrics.parentNode.insertBefore(brief, metrics.nextSibling);
  }

  function renderManagerBrief() {
    var api = window.TFGame;
    var rankEl = document.getElementById("tfManagerRank");
    var pointsEl = document.getElementById("tfManagerPoints");
    var formEl = document.getElementById("tfManagerForm");
    var squadEl = document.getElementById("tfManagerSquad");
    if (!api || !rankEl || !pointsEl || !formEl || !squadEl) return;
    var state = api.state;
    var world = typeof api.getWorld === "function" ? api.getWorld() : null;
    if (!state || !world) return;
    var club = (world.clubs || []).find(function (c) { return c.id === state.managedClubId; });
    if (!club) return;
    var rows = typeof api.sortedTable === "function" ? api.sortedTable(club.leagueId) : [];
    rows = rows || [];
    var rank = rows.findIndex(function (r) { return r.clubId === club.id; });
    var stats = rank >= 0 ? rows[rank] : null;
    if (stats && stats.played > 0) {
      rankEl.textContent = (rank + 1) + " место";
      pointsEl.textContent = stats.pts + " очков · " + stats.played + " матчей";
    } else {
      rankEl.textContent = "—";
      pointsEl.textContent = "Сезон ещё не начался";
    }
    var players = (state.players || []).filter(function (p) { return p.clubId === club.id; });
    squadEl.textContent = String(players.length);
    var matches = ((state.schedule || {})[club.leagueId] || []).filter(function (m) {
      return m.played && (m.homeId === club.id || m.awayId === club.id);
    }).sort(function (a, b) { return a.date.localeCompare(b.date); }).slice(-5);
    if (!matches.length) {
      formEl.innerHTML = '<span class="tf-manager-sub">Первые матчи впереди</span>';
    } else {
      formEl.innerHTML = matches.map(function (m) {
        var homeSide = m.homeId === club.id;
        var scored = homeSide ? m.homeGoals : m.awayGoals;
        var conceded = homeSide ? m.awayGoals : m.homeGoals;
        var type = scored > conceded ? "win" : (scored === conceded ? "draw" : "loss");
        var letter = type === "win" ? "В" : (type === "draw" ? "Н" : "П");
        return '<span class="tf-form-chip ' + type + '" title="' +
          (homeSide ? "Дома" : "В гостях") + " · " + scored + ":" + conceded +
          '">' + letter + '</span>';
      }).join("");
    }
  }

  function enhanceClubOverview() {
    var home = document.getElementById("page-home");
    var topNextDay = document.getElementById("tfTopNextDay");
    if (!home || !topNextDay) return;
    var hero = home.querySelector(".hero");
    var matchPanel = home.querySelector(".tf-overview-match-panel");
    var newsPanel = home.querySelector(".tf-world-news-sidebar");
    var nextEvent = home.querySelector("#nextEvent");
    if (!hero || !matchPanel || !newsPanel || !nextEvent) return;

    home.classList.add("tf-overview-page");
    hero.classList.add("tf-overview-dashboard");
    matchPanel.classList.add("tf-overview-match-card");

    // The Next Day control is a permanent element in the global header.
    // Never move it between pages or depend on a MutationObserver to create it.
    var matchAdvanceInProgress =
      window.TFMatchAdvanceInProgress === true ||
      window.TFDayAdvanceInProgress === true;
    topNextDay.hidden = false;
    topNextDay.disabled = matchAdvanceInProgress;
    topNextDay.style.display = "inline-flex";
    topNextDay.style.visibility = "visible";
    topNextDay.style.pointerEvents = matchAdvanceInProgress ? "none" : "auto";

    // Reconcile the nearest-match action after each home render.
    var gameApi = window.TFGame;
    var gameState = gameApi && gameApi.state;
    var managedId = gameState && gameState.managedClubId;
    var nextFixture = null;
    if (gameState && gameState.schedule && managedId) {
      nextFixture = Object.values(gameState.schedule).flat().filter(function (match) {
        return match && !match.played &&
          (match.homeId === managedId || match.awayId === managedId) &&
          String(match.date) >= String(gameState.date);
      }).sort(function (a, b) {
        return String(a.date).localeCompare(String(b.date));
      })[0] || null;
    }

    nextEvent.hidden = !nextFixture;
    nextEvent.disabled = !nextFixture || matchAdvanceInProgress;
    // This function runs from a childList MutationObserver. Replacing the same
    // text node on every observer pass would create an infinite microtask loop
    // and freeze all WebView input. Only update the label when it changes.
    var nextEventLabel = nextFixture && String(nextFixture.date) === String(gameState.date)
      ? "Открыть матч" : "Перейти к матчу";
    if (!matchAdvanceInProgress && nextEvent.textContent !== nextEventLabel) {
      nextEvent.textContent = nextEventLabel;
    }
    nextEvent.style.display = nextFixture ? "inline-flex" : "none";
    nextEvent.style.visibility = nextFixture ? "visible" : "hidden";
    nextEvent.style.pointerEvents = nextFixture && !matchAdvanceInProgress ? "auto" : "none";
    nextEvent.title = nextFixture
      ? "Перейти к дате ближайшего матча и открыть предматчевый центр"
      : "Предстоящих матчей нет";
    topNextDay.title = "Продвинуть календарь ровно на один день";
    topNextDay.setAttribute("aria-label", "Следующий день");
    nextEvent.setAttribute("aria-label", "Перейти к следующему матчу");
  }

  function restoreNewCareerClubPicker() {
    var flag = "tf_new_career_select_club";
    var shouldSelectClub = false;
    try {
      shouldSelectClub = window.localStorage.getItem(flag) === "1";
    } catch (storageError) {}
    if (!shouldSelectClub) return;

    var clubsPage = document.getElementById("page-clubs");
    if (!clubsPage) return;

    var clubsButton = document.querySelector(".layout > .nav button[data-page='clubs']") ||
      document.querySelector("nav.nav button[data-page='clubs']") ||
      document.querySelector("#tf-fm-rail button[data-page='clubs']");
    if (clubsButton) clubsButton.click();

    // Do not rely only on a synthetic click: some WebView/nav states can swallow it.
    var activePage = document.querySelector(".page.active");
    if (!activePage || activePage.id !== "page-clubs") {
      var pages = document.querySelectorAll(".page");
      for (var i = 0; i < pages.length; i++) {
        pages[i].classList.toggle("active", pages[i] === clubsPage);
      }
      var navButtons = document.querySelectorAll("button[data-page]");
      for (var j = 0; j < navButtons.length; j++) {
        navButtons[j].classList.toggle("active", navButtons[j].dataset.page === "clubs");
      }
      try {
        if (typeof window.renderClubs === "function") window.renderClubs();
      } catch (renderError) {
        console.error("Could not refresh the club catalogue:", renderError);
      }
    }

    var heading = document.querySelector("#page-clubs .panel h2");
    if (heading) heading.textContent = "Выберите клуб для новой карьеры";

    // Keep the new-career flag until a club is actually selected.
    if (!clubsPage.dataset.tfCareerPickerBound) {
      clubsPage.dataset.tfCareerPickerBound = "1";
      clubsPage.addEventListener("click", function (event) {
        var chooseButton = event.target && event.target.closest
          ? event.target.closest("[data-take]") : null;
        if (!chooseButton) return;
        try { window.localStorage.removeItem(flag); } catch (storageError) {}
      }, true);
    }
  }

  restoreNewCareerClubPicker();
  syncCareerMenuToRail();
  enhanceClubOverview();
  if (typeof MutationObserver === "function" && document.body) {
    var obs = new MutationObserver(function () {
      syncCareerMenuToRail();
      enhanceClubOverview();
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }
  renderManagerBrief();
  setInterval(function () {
    syncCareerMenuToRail();
    enhanceClubOverview();
    renderManagerBrief();
  }, 1200);

  // Squad page: show only the managed club roster and open full player profiles.
  var tfSquadPage = document.getElementById("page-squad");
  var tfPlayerGrid = document.getElementById("playersGrid");
  var tfPlayerFilter = document.getElementById("playerClubFilter");
  var tfPlayerProfileScreen = null;
  var tfPlayerListPanel = null;
  var tfSquadScrollY = 0;

  function tfEscapePlayerHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function tfEnsurePlayerProfileScreen() {
    if (!tfSquadPage || !tfPlayerGrid) return null;
    tfPlayerListPanel = tfPlayerGrid.closest(".panel") || tfSquadPage.querySelector(".panel");
    if (!tfPlayerProfileScreen) {
      tfPlayerProfileScreen = document.getElementById("tfPlayerProfileScreen");
      if (!tfPlayerProfileScreen) {
        tfPlayerProfileScreen = document.createElement("section");
        tfPlayerProfileScreen.id = "tfPlayerProfileScreen";
        tfPlayerProfileScreen.setAttribute("aria-live", "polite");
        tfSquadPage.appendChild(tfPlayerProfileScreen);
      }
    }
    return tfPlayerProfileScreen;
  }

  function tfUpdateSquadHeading() {
    if (!tfSquadPage) return;
    var heading = tfSquadPage.querySelector(".panel h2");
    if (heading) heading.textContent = "Состав команды";
    if (tfPlayerFilter) {
      tfPlayerFilter.value = "managed";
      var filterWrap = tfPlayerFilter.closest(".toolbar");
      if (filterWrap) tfPlayerFilter.style.display = "none";
    }
    var count = document.getElementById("playerCount");
    if (count) count.textContent = "Игроки текущего клуба · список состава";
    if (tfPlayerGrid && document.getElementById("page-squad").classList.contains("active") &&
        typeof window.TFGame !== "undefined" && tfPlayerFilter.value !== "all") {
      // app.js owns roster generation; its regular page handler will also refresh this list.
    }
  }

  function tfDecoratePlayerCards() {
    if (!tfPlayerGrid) return;
    var cards = tfPlayerGrid.querySelectorAll(".playercard");
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var profileButton = card.querySelector("button[data-player]");
      if (!profileButton) continue;
      card.setAttribute("role", "button");
      card.setAttribute("tabindex", "0");
      card.setAttribute("aria-label", "Открыть профиль: " + profileButton.getAttribute("data-player"));
      var playerName = card.querySelector("strong");
      if (playerName) {
        var cleanName = playerName.textContent.replace(/^\s*✓\s*/, "").trim();
        if (playerName.textContent !== cleanName) playerName.textContent = cleanName;
      }
      var profileLabel = "Открыть профиль";
      if (profileButton.textContent !== profileLabel) profileButton.textContent = profileLabel;
    }
  }

  function tfRenderPlayerProfile(playerId) {
    var api = window.TFGame;
    if (!api || typeof api.getPlayer !== "function") return;
    var player = api.getPlayer(playerId);
    var screen = tfEnsurePlayerProfileScreen();
    if (!player || !screen) return;

    function displayNumber(value) {
      var number = Number(value);
      return value !== null && value !== undefined && value !== "" && isFinite(number)
        ? Math.round(number).toLocaleString("ru-RU") : "—";
    }
    function money(value) {
      var number = Number(value);
      if (value === null || value === undefined || value === "" || !isFinite(number)) return "—";
      if (number >= 1000000) return "€" + (number / 1000000).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + " млн";
      if (number >= 1000) return "€" + Math.round(number / 1000).toLocaleString("ru-RU") + " тыс.";
      return "€" + Math.round(number).toLocaleString("ru-RU");
    }
    function dateLabel(value) {
      if (!value) return "—";
      var raw = String(value);
      var date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + "T12:00:00Z" : raw);
      return isNaN(date.getTime()) ? tfEscapePlayerHtml(raw) :
        date.toLocaleDateString("ru-RU", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" });
    }
    function attributeMarkup(value, label) {
      var number = Number(value);
      var valid = value !== null && value !== undefined && value !== "" && isFinite(number);
      if (!valid) {
        return '<div class="tf-player-attribute"><div class="tf-player-attribute-head"><span>' +
          label + '</span><strong class="is-na">—</strong></div></div>';
      }
      number = Math.max(0, Math.min(20, Math.round(number)));
      var grade = number >= 15 ? "is-high" : number >= 10 ? "is-mid" : number >= 7 ? "is-low" : "is-low";
      return '<div class="tf-player-attribute"><div class="tf-player-attribute-head"><span>' +
        label + '</span><strong class="' + grade + '">' + number + '</strong></div>' +
        '<div class="tf-player-attribute-track"><i class="tf-player-attribute-fill ' + grade +
        '" style="width:' + (number * 5) + '%"></i></div></div>';
    }

    var name = tfEscapePlayerHtml(player.name || "Без имени");
    var club = tfEscapePlayerHtml(player.clubName || "Без клуба");
    var nationality = tfEscapePlayerHtml(player.nationality || "Не указана");
    var age = displayNumber(player.age);
    var ca = displayNumber(player.ca);
    var pa = displayNumber(player.pa);
    var caNumber = Number(player.ca);
    var paNumber = Number(player.pa);
    var starRating = isFinite(caNumber) ? Math.max(0,Math.min(5,Math.round((caNumber/20)*2)/2)) : 0;
    var fullStars = Math.floor(starRating);
    var halfStar = starRating - fullStars >= 0.5;
    var starMarkup = "★".repeat(fullStars) + (halfStar ? "◐" : "") + "☆".repeat(5-fullStars-(halfStar?1:0));

    var potentialRatio = isFinite(caNumber) && isFinite(paNumber) && paNumber > 0
      ? Math.max(0, Math.min(100, Math.round(caNumber / paNumber * 100))) : 0;
    var positionsArray = Array.isArray(player.positions) && player.positions.length
      ? player.positions.slice() : [player.primaryPosition || "—"];
    var positions = positionsArray.map(function (position) { return String(position); });
    var primaryPosition = String(player.primaryPosition || positions[0] || "—");
    var initials = String(player.name || "?").trim().split(/\s+/).slice(0, 2).map(function (part) {
      return part.charAt(0);
    }).join("").toUpperCase();
    var portraitUrl = String(player.photoUrl || player.portraitUrl || player.imageUrl || "").trim();
    if (!/^(https:\/\/|\.\/portraits\/|portraits\/)/i.test(portraitUrl)) portraitUrl = "";
    var portraitImageMarkup = portraitUrl
      ? '<img src="' + tfEscapePlayerHtml(portraitUrl) + '" alt="Фото футболиста" loading="eager">'
      : "";
    var portraitFallbackMarkup = '<svg viewBox="0 0 116 144" role="img" aria-label="Иллюстрация футболиста" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="tfPortraitBg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#285b78"/><stop offset="1" stop-color="#0d2038"/></linearGradient>' +
      '<linearGradient id="tfPortraitJersey" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#4f8ac3"/><stop offset="1" stop-color="#173d68"/></linearGradient>' +
      '<radialGradient id="tfPortraitSkin" cx=".35" cy=".2" r=".8"><stop stop-color="#f6cfaa"/><stop offset="1" stop-color="#bd805e"/></radialGradient>' +
      '<linearGradient id="tfPortraitHair" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#594238"/><stop offset="1" stop-color="#211c20"/></linearGradient></defs>' +
      '<rect width="116" height="144" rx="10" fill="url(#tfPortraitBg)"/>' +
      '<circle cx="18" cy="24" r="20" fill="#83d2d5" opacity=".12"/><circle cx="99" cy="38" r="26" fill="#d4e7ff" opacity=".08"/>' +
      '<path d="M7 144Q11 106 39 100L58 108 77 100Q105 106 109 144Z" fill="url(#tfPortraitJersey)"/>' +
      '<path d="M43 98Q58 108 73 98L80 108 69 121H47L36 108Z" fill="#e5edf5"/>' +
      '<path d="M46 83H70V108Q58 117 46 108Z" fill="url(#tfPortraitSkin)"/>' +
      '<ellipse cx="35" cy="61" rx="7" ry="12" fill="#bd805e"/><ellipse cx="81" cy="61" rx="7" ry="12" fill="#bd805e"/>' +
      '<path d="M33 39Q34 17 58 16Q83 17 84 41L80 77Q75 91 58 93Q41 91 36 77Z" fill="url(#tfPortraitSkin)"/>' +
      '<path d="M31 49Q26 24 48 13Q71 5 84 24Q92 37 84 54L78 43Q71 37 63 36Q48 40 37 51L34 68Z" fill="url(#tfPortraitHair)"/>' +
      '<path d="M38 43Q45 33 55 31Q68 28 79 39" fill="none" stroke="#75513c" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M42 57Q48 53 53 57M64 57Q70 53 75 57" fill="none" stroke="#44302a" stroke-width="2.5" stroke-linecap="round"/>' +
      '<ellipse cx="48" cy="62" rx="2.5" ry="2" fill="#273849"/><ellipse cx="69" cy="62" rx="2.5" ry="2" fill="#273849"/>' +
      '<path d="M58 62L55 72Q58 75 62 72" fill="none" stroke="#99664f" stroke-width="1.8" stroke-linecap="round"/>' +
      '<path d="M50 81Q58 85 67 81" fill="none" stroke="#874e48" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M39 87Q58 100 77 87" fill="none" stroke="#a97058" stroke-width="2" opacity=".7"/>' +
      '<path d="M13 144Q20 118 42 110L58 126 75 110Q97 118 103 144" fill="none" stroke="#8eb8dd" stroke-width="2" opacity=".65"/>' +
      '<path d="M53 109L58 116 63 109" fill="none" stroke="#eff5fb" stroke-width="2"/>' +
      '</svg>';
    var portraitMarkup = portraitImageMarkup || portraitFallbackMarkup;
        var attrs = player.attributes || {};
    var attributeGroups = [
      { title: "Технические", items: [
        ["crossing", "Навесы"], ["dribbling", "Дриблинг"], ["finishing", "Завершение"],
        ["firstTouch", "Первое касание"], ["longShots", "Удары издали"], ["heading", "Игра головой"],
        ["marking", "Опека"], ["tackling", "Отбор"], ["passing", "Пас"],
        ["technique", "Техника"], ["freeKicks", "Штрафные"], ["corners", "Угловые"]
      ]},
      { title: "Психологические", items: [
        ["aggression", "Агрессия"], ["anticipation", "Предвидение"], ["decisions", "Решения"],
        ["bravery", "Храбрость"], ["composure", "Самообладание"], ["concentration", "Концентрация"],
        ["positioning", "Выбор позиции"], ["offTheBall", "Игра без мяча"], ["vision", "Видение поля"],
        ["workRate", "Работоспособность"], ["leadership", "Лидерство"], ["teamwork", "Командная игра"]
      ]},
      { title: "Физические", items: [
        ["acceleration", "Ускорение"], ["pace", "Скорость"], ["agility", "Ловкость"],
        ["balance", "Баланс"], ["jumping", "Прыгучесть"], ["strength", "Сила"],
        ["stamina", "Выносливость"], ["naturalFitness", "Природная форма"]
      ]}
    ];
    var attributeEntries = [];
    attributeGroups.forEach(function (group) {
      group.items.forEach(function (entry) {
        var raw = attrs[entry[0]], value = Number(raw);
        if (raw !== null && raw !== undefined && raw !== "" && isFinite(value)) {
          attributeEntries.push({ key: entry[0], label: entry[1], value: Math.max(0, Math.min(20, Math.round(value))) });
        }
      });
    });
    var strongestAttributes = attributeEntries.slice().sort(function (a,b) { return b.value-a.value; }).slice(0,3);
    var developmentAttributes = attributeEntries.slice().sort(function (a,b) { return a.value-b.value; }).slice(0,2);
    function insightMarkup(entries, kind) {
      return entries.map(function (entry) {
        var grade = entry.value >= 15 ? "is-high" : entry.value >= 10 ? "is-mid" : "is-low";
        return '<span class="tf-player-insight-pill ' + kind + '"><b>' +
          tfEscapePlayerHtml(entry.label) + '</b><strong class="' + grade + '">' + entry.value + '</strong></span>';
      }).join("");
    }
    var attributeGroupsHtml = attributeGroups.map(function (group) {
      var rows = group.items.map(function (entry) { return attributeMarkup(attrs[entry[0]], entry[1]); }).join("");
      if (!rows) return "";
      var values = group.items.map(function (entry) { return Number(attrs[entry[0]]); })
        .filter(function (value,index) {
          var raw = attrs[group.items[index][0]];
          return raw !== null && raw !== undefined && raw !== "" && isFinite(value);
        });
      var average = values.length ? Math.round(values.reduce(function (sum,value) { return sum+value; },0)/values.length) : 0;
      var averageGrade = average >= 15 ? "is-high" : average >= 10 ? "is-mid" : "is-low";
      return '<section class="tf-player-attribute-group"><h3>' + group.title +
        '<span class="tf-player-group-average ' + averageGrade + '">' + average + '<small>/20</small></span></h3>' +
        '<div class="tf-player-attribute-grid">' + rows + '</div></section>';
    }).join("");
    var positionCoordinates = {
      GK: [50, 90], SW: [50, 79],
      RB: [82, 69], RWB: [84, 58], CB: [50, 69], LB: [18, 69], LWB: [16, 58],
      DM: [50, 56], CDM: [50, 56], CM: [50, 45], RM: [82, 44], LM: [18, 44],
      AM: [50, 33], CAM: [50, 33],
      RW: [82, 20], LW: [18, 20], CF: [50, 28], ST: [50, 13]
    };
    var uniquePositions = positions.filter(function (position, index, list) {
      return position && list.indexOf(position) === index;
    }).slice(0, 6);
    var positionMarkers = uniquePositions.map(function (position) {
      var point = positionCoordinates[position] || [50, 48];
      var primary = position === primaryPosition;
      return '<span class="tf-player-position-marker' + (primary ? ' is-primary' : '') +
        '" style="left:' + point[0] + '%;top:' + point[1] + '%" title="' +
        tfEscapePlayerHtml(position) + '">' + tfEscapePlayerHtml(position) + '</span>';
    }).join("");
    var positionLegend = uniquePositions.map(function (position) {
      return '<span>' + tfEscapePlayerHtml(position) + '</span>';
    }).join("") || '<span>Позиция не указана</span>';
    var sourceLabel = player.isScoutedStar ? "Скаутский профиль · открытые данные 2026/27" : (player.isReal ? "Проверенная запись" : "");
    var scoutSnapshot = player.scoutSnapshot && typeof player.scoutSnapshot === "object" ? player.scoutSnapshot : null;
    var scoutSnapshotHtml = "";
    if (scoutSnapshot && Number.isFinite(Number(scoutSnapshot.minutes))) {
      scoutSnapshotHtml = '<section class="tf-player-scout-snapshot" style="margin-top:12px;padding:12px;border:1px solid rgba(104,203,181,.25);border-radius:11px;background:linear-gradient(110deg,rgba(23,65,66,.30),rgba(9,24,38,.68));color:#eaf3ff">' +
        '<div style="display:flex;flex-direction:column;gap:4px"><span style="color:#79cdb8;font-size:8px;font-weight:950;letter-spacing:.13em">СКАУТСКАЯ ВЫБОРКА · ПОСЛЕДНИЕ 12 МЕСЯЦЕВ</span><b style="font-size:11px">Публичное игровое время и результативность</b></div>' +
        '<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:9px 0">' +
        [['Минуты',scoutSnapshot.minutes],['Голы',scoutSnapshot.goals],['Ассисты',scoutSnapshot.assists],['Индекс',scoutSnapshot.rankingScore]].map(function(item){return '<article style="min-width:0;padding:8px;border:1px solid rgba(133,166,190,.13);border-radius:8px;background:rgba(5,15,28,.32)"><small style="display:block;color:#86a1b5;font-size:8px;font-weight:800">'+item[0]+'</small><strong style="display:block;margin-top:3px;color:#f1f7ff;font-size:14px;font-weight:950">'+(item[1]===null||item[1]===undefined?'—':Number(item[1]).toLocaleString("ru-RU"))+'</strong></article>';}).join('') +
        '</div><small style="color:#88a1b5;font-size:8px">Срез до 16.12.2026 · отдельно от статистики текущего игрового сезона</small></section>';
    } else if (scoutSnapshot && Number.isFinite(Number(scoutSnapshot.formScore))) {
      scoutSnapshotHtml = '<section class="tf-player-scout-snapshot" style="margin-top:12px;padding:12px;border:1px solid rgba(104,203,181,.25);border-radius:11px;background:linear-gradient(110deg,rgba(23,65,66,.30),rgba(9,24,38,.68));color:#eaf3ff"><span style="color:#79cdb8;font-size:8px;font-weight:950;letter-spacing:.13em">ФОРМА СЕЗОНА 2026/27</span><b style="display:block;margin-top:5px;font-size:11px">Средняя внешняя оценка выступлений</b><strong style="display:block;margin:10px 0;color:#a6e2d3;font-size:25px;font-weight:950">'+Number(scoutSnapshot.formScore).toFixed(2).replace(".",",")+' / 10</strong><small style="color:#88a1b5;font-size:8px">Внешняя оценка формы · не статистика текущего игрового сохранения</small></section>';
    }
    var contract = dateLabel(player.contractUntil);
    var marketValue = money(player.marketValue);
    var wage = money(player.weeklyWage);
    var clubLabel = club;
    var groupLabels = { GK: "Вратарь", DF: "Защитник", MF: "Полузащитник", FW: "Нападающий" };
    var groupLabel = groupLabels[player.group] || "Футболист";
    var potentialGap = isFinite(caNumber) && isFinite(paNumber) ? Math.max(0, Math.round(paNumber-caNumber)) : null;
    var careerDate = String(api.state && api.state.date || "");
    var contractDaysRemaining = null;
    if (/^\\d{4}-\\d{2}-\\d{2}$/.test(String(player.contractUntil || "")) &&
        /^\\d{4}-\\d{2}-\\d{2}$/.test(careerDate)) {
      var contractEndTime = Date.parse(String(player.contractUntil) + "T12:00:00Z");
      var careerTime = Date.parse(careerDate + "T12:00:00Z");
      if (isFinite(contractEndTime) && isFinite(careerTime)) contractDaysRemaining = Math.ceil((contractEndTime-careerTime)/86400000);
    }
    var contractRemainingLabel = "Срок не указан";
    var contractRemainingClass = "is-neutral";
    if (contractDaysRemaining !== null) {
      if (contractDaysRemaining < 0) {
        contractRemainingLabel = "Контракт истёк"; contractRemainingClass = "is-warning";
      } else if (contractDaysRemaining <= 180) {
        contractRemainingLabel = "Осталось " + contractDaysRemaining + " дн."; contractRemainingClass = "is-warning";
      } else {
        var contractMonths = Math.floor(contractDaysRemaining/30.4375);
        contractRemainingLabel = contractMonths >= 12
          ? "Осталось " + Math.floor(contractMonths/12) + " г. " + (contractMonths%12) + " мес."
          : "Осталось " + contractMonths + " мес.";
        contractRemainingClass = "is-safe";
      }
    }

    var nationalityFlags = {
      "Англия":"🇬🇧","Шотландия":"🏴","Уэльс":"🏴","Ирландия":"🇮🇪","Испания":"🇪🇸",
      "Аргентина":"🇦🇷","Уругвай":"🇺🇾","Бразилия":"🇧🇷","Германия":"🇩🇪","Австрия":"🇦🇹",
      "Швейцария":"🇨🇭","Дания":"🇩🇰","Италия":"🇮🇹","Франция":"🇫🇷","Сенегал":"🇸🇳",
      "Алжир":"🇩🇿","Марокко":"🇲🇦","Нидерланды":"🇳🇱","Португалия":"🇵🇹","Россия":"🇷🇺",
      "Украина":"🇺🇦","Польша":"🇵🇱","Швеция":"🇸🇪","Норвегия":"🇳🇴","Япония":"🇯🇵"
    };
    var flag = nationalityFlags[player.nationality] || "🌍";
    var clubShort = String(player.clubName || "FC").replace(/[^A-Za-zА-Яа-яЁё0-9]/g, "").slice(0,3).toUpperCase() || "FC";
    var roleProfiles = {
      GK: [
        {name:"Вратарь",keys:["positioning","decisions","composure"]},
        {name:"Вратарь-либеро",keys:["pace","passing","vision","decisions"]},
        {name:"Реактивный вратарь",keys:["reflexes","agility","anticipation"]}
      ],
      DF: [
        {name:"Центральный защитник",keys:["marking","tackling","heading","positioning"]},
        {name:"Выдвинутый защитник",keys:["passing","firstTouch","vision","decisions"]},
        {name:"Защитник с мячом",keys:["passing","technique","decisions","tackling"]},
        {name:"Фланговый защитник",keys:["crossing","stamina","pace","workRate"]},
        {name:"Стоппер",keys:["aggression","bravery","tackling","heading"]}
      ],
      MF: [
        {name:"Опорный полузащитник",keys:["positioning","tackling","teamwork","decisions"]},
        {name:"Центральный плеймейкер",keys:["passing","vision","technique","decisions"]},
        {name:"Бокс-ту-бокс",keys:["stamina","workRate","passing","tackling"]},
        {name:"Атакующий плеймейкер",keys:["vision","passing","technique","offTheBall"]},
        {name:"Меццала",keys:["offTheBall","pace","passing","decisions"]}
      ],
      FW: [
        {name:"Крайний нападающий",keys:["pace","dribbling","crossing","technique"]},
        {name:"Инвертированный вингер",keys:["dribbling","finishing","technique","decisions"]},
        {name:"Атакующий плеймейкер",keys:["vision","passing","dribbling","technique"]},
        {name:"Завершающий нападающий",keys:["finishing","composure","offTheBall","firstTouch"]},
        {name:"Ложная девятка",keys:["passing","vision","firstTouch","decisions"]}
      ]
    };
    var roleList = roleProfiles[player.group] || roleProfiles.MF;
    function roleScore(keys) {
      var values = keys.map(function (key) { return Number(attrs[key]); }).filter(function (value,index) {
        var raw = attrs[keys[index]];
        return raw !== null && raw !== undefined && raw !== "" && isFinite(value);
      });
      if (!values.length) return 0;
      return Math.max(0,Math.min(5,Math.round(values.reduce(function(sum,value){return sum+value;},0)/values.length/4)));
    }
    var roleRankings = roleList.map(function (role) {
      return {name:role.name,score:roleScore(role.keys)};
    }).sort(function(a,b){return b.score-a.score;});
    var roleMarkup = roleRankings.map(function (role) {
      var score = role.score;
      return '<div class="tf-player-role-item"><div class="tf-player-role-item-head"><b title="' +
        tfEscapePlayerHtml(role.name) + '">' + tfEscapePlayerHtml(role.name) +
        '</b><small>' + score + '/5</small></div><span class="tf-player-role-stars" aria-label="' +
        score + ' из 5">' + "★".repeat(score) + "☆".repeat(5-score) + '</span></div>';
    }).join("");
    var radarAxes = [
      {label:"Атака",keys:["finishing","longShots","offTheBall"]},
      {label:"Техника",keys:["dribbling","firstTouch","technique"]},
      {label:"Психика",keys:["decisions","composure","concentration"]},
      {label:"Физика",keys:["pace","acceleration","stamina","strength"]},
      {label:"Оборона",keys:["tackling","marking","positioning"]},
      {label:"Креатив",keys:["vision","crossing","technique"]},
      {label:"Скорость",keys:["pace","acceleration"]},
      {label:"Пас",keys:["passing","vision","firstTouch"]}
    ];
    function radarValue(keys) {
      var values = keys.map(function(key){return Number(attrs[key]);}).filter(function(value,index){
        var raw = attrs[keys[index]];
        return raw !== null && raw !== undefined && raw !== "" && isFinite(value);
      });
      return values.length ? values.reduce(function(sum,value){return sum+value;},0)/values.length : 0;
    }
    var radarCx = 130, radarCy = 105, radarRadius = 62;
    function radarPoint(index,scale) {
      var angle = -Math.PI/2 + index * Math.PI*2/radarAxes.length;
      var value = radarAxes[index] ? radarValue(radarAxes[index].keys)/20 : 0;
      var r = radarRadius * Math.max(0,Math.min(1,value*scale));
      return [radarCx + Math.cos(angle)*r, radarCy + Math.sin(angle)*r];
    }
    function radarPolygon(scale) {
      return radarAxes.map(function(_,index){var point=radarPoint(index,scale);return point[0].toFixed(1)+","+point[1].toFixed(1);}).join(" ");
    }
    var radarGrid = [0.25,0.5,0.75,1].map(function(scale) {
      return '<polygon points="' + radarAxes.map(function(_,index){
        var angle=-Math.PI/2+index*Math.PI*2/radarAxes.length;
        return (radarCx+Math.cos(angle)*radarRadius*scale).toFixed(1)+","+
          (radarCy+Math.sin(angle)*radarRadius*scale).toFixed(1);
      }).join(" ") + '" class="tf-player-radar-gridline"></polygon>';
    }).join("");
    var radarSpokes = radarAxes.map(function(_,index) {
      var angle=-Math.PI/2+index*Math.PI*2/radarAxes.length;
      return '<line x1="' + radarCx + '" y1="' + radarCy + '" x2="' +
        (radarCx+Math.cos(angle)*radarRadius).toFixed(1) + '" y2="' +
        (radarCy+Math.sin(angle)*radarRadius).toFixed(1) + '" class="tf-player-radar-spoke"></line>';
    }).join("");
    var radarLabels = radarAxes.map(function(axis,index) {
      var angle=-Math.PI/2+index*Math.PI*2/radarAxes.length;
      var x=radarCx+Math.cos(angle)*(radarRadius+20);
      var y=radarCy+Math.sin(angle)*(radarRadius+20);
      var anchor=Math.cos(angle)>.3?"start":Math.cos(angle)<-.3?"end":"middle";
      return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) +
        '" text-anchor="' + anchor + '" class="tf-player-radar-label">' +
        tfEscapePlayerHtml(axis.label) + '</text>';
    }).join("");
    var radarMarkup = '<svg class="tf-player-radar" viewBox="0 0 260 210" role="img" aria-label="Радар игровых характеристик">' +
      radarGrid + radarSpokes + '<polygon points="' + radarPolygon(1) +
      '" class="tf-player-radar-area"></polygon>' + radarLabels + '</svg>';
    var foot = player.preferredFoot || player.foot || "—";
    var height = player.heightCm || player.height || "—";
    var weight = player.weightKg || player.weight || "—";
    var character = player.personality || player.character || "Не указано";
    var reputation = player.reputation === null || player.reputation === undefined || player.reputation === ""
      ? "—" : (isFinite(Number(player.reputation)) ? displayNumber(player.reputation) : tfEscapePlayerHtml(player.reputation));
    var traits = Array.isArray(player.traits) ? player.traits : (Array.isArray(player.preferredMoves) ? player.preferredMoves : []);
    var traitsMarkup = traits.length
      ? traits.map(function(item){return '<span class="tf-player-trait-pill">' + tfEscapePlayerHtml(item) + '</span>';}).join("")
      : '<span class="tf-player-empty-note">Особенности пока не внесены</span>';
    var seasonStats = player.seasonStats && typeof player.seasonStats === "object" ? player.seasonStats : {};
    function seasonStat(key,alternate) {
      var value = seasonStats[key];
      if ((value === null || value === undefined || value === "") && alternate) value = seasonStats[alternate];
      return value === null || value === undefined || value === "" || !isFinite(Number(value)) ? "—" : displayNumber(value);
    }
    screen.innerHTML =
      '<div class="tf-player-profile-toolbar">' +
        '<button type="button" id="tfPlayerProfileBack">← Назад к составу</button>' +
        '<span class="tf-player-profile-kicker">TACTICFORGE FM / ДОСЬЕ ФУТБОЛИСТА</span>' +
      '</div>' +
      '<section class="tf-player-profile-hero" id="tf-profile-overview">' +
        '<div class="tf-player-dossier">' +
          '<div class="tf-player-dossier-top">' +
            '<div class="tf-player-avatar tf-player-portrait" aria-hidden="true">' + portraitMarkup + '</div>' +
            '<div class="tf-player-identity"><h2 class="tf-player-name">' + name + '</h2>' +
              '<div class="tf-player-header-positions">' + tfEscapePlayerHtml(positions.join(", ")) + '</div>' +
              '<div class="tf-player-subtitle">' + flag + ' ' + nationality + ' <span>·</span> ' + age + ' лет</div>' +
              (sourceLabel ? '<span class="tf-player-source">' + sourceLabel + '</span>' : '') +
              '<div class="tf-player-rating-line"><span class="tf-player-stars">' + starMarkup +
                '</span><b>' + starRating.toLocaleString("ru-RU",{minimumFractionDigits:1,maximumFractionDigits:1}) + '/5</b></div>' +
              '<div class="tf-player-ability-line"><span>Текущая способность <b>' + ca +
              '</b></span><span>Потенциал <b>' + pa + '</b></span></div>' +
            '</div>' +
          '</div>' +
          '<div class="tf-player-role"><strong class="tf-player-primary-position">' +
            tfEscapePlayerHtml(primaryPosition) + '</strong><span class="tf-player-position-caption">Основная позиция</span>' +
          '</div>' +
        '</div>' +
        '<div class="tf-player-facts" id="tf-profile-contract">' +
          '<div class="tf-player-club-header"><span class="tf-player-club-crest">' + tfEscapePlayerHtml(clubShort) +
          '</span><b>' + club + '</b></div>' +
          '<div class="tf-player-fact"><strong>' + marketValue + '</strong><span>Стоимость</span></div>' +
          '<div class="tf-player-fact"><strong>' + wage + '</strong><span>Зарплата / нед.</span></div>' +
          '<div class="tf-player-fact tf-player-contract-fact"><strong>' + contract +
            '</strong><span>Контракт до</span><small class="' + contractRemainingClass + '">' +
            tfEscapePlayerHtml(contractRemainingLabel) + '</small></div>' +
        '</div>' +
      '</section>' +
      '<div class="tf-player-main-grid">' +
        '<section class="tf-player-position-card" id="tf-profile-positions"><h3 class="tf-player-section-kicker">Позиции</h3>' +
          '<div class="tf-player-pitch" role="img" aria-label="Игровые позиции футболиста">' +
            '<div class="tf-pitch-halfway"></div><div class="tf-pitch-center"></div>' +
            '<div class="tf-pitch-box is-top"></div><div class="tf-pitch-box is-bottom"></div>' +
            '<div class="tf-pitch-small-box is-top"></div><div class="tf-pitch-small-box is-bottom"></div>' +
            positionMarkers +
          '</div><div class="tf-player-position-legend">' + positionLegend + '</div>' +
          '<div class="tf-player-profile-section-title tf-player-role-heading">Роли игрока</div>' +
          '<div class="tf-player-role-list">' + roleMarkup + '</div>' +
        '</section>' +
        '<section class="tf-player-attribute-panel" id="tf-profile-attributes">' +
          '<h3 class="tf-player-profile-section-title">Игровые характеристики</h3>' +
          '<div class="tf-player-attribute-groups">' +
            (attributeGroupsHtml || '<section class="tf-player-attribute-group"><h3>Характеристики</h3><span class="tf-player-subtitle">Данные пока не указаны.</span></section>') +
          '</div>' +
        '</section>' +
        '<aside class="tf-player-radar-panel" id="tf-profile-development">' +
          '<h3 class="tf-player-section-kicker">Профиль качеств</h3>' + radarMarkup +
          '<div class="tf-player-physical-facts">' +
            '<div><span>Рабочая нога</span><b>' + tfEscapePlayerHtml(foot) + '</b></div>' +
            '<div><span>Рост</span><b>' + tfEscapePlayerHtml(height === "—" ? "—" : String(height) + (String(height).indexOf("см")>=0?"":" см")) + '</b></div>' +
            '<div><span>Вес</span><b>' + tfEscapePlayerHtml(weight === "—" ? "—" : String(weight) + (String(weight).indexOf("кг")>=0?"":" кг")) + '</b></div>' +
          '</div>' +
        '</aside>' +
      '</div>' +
      '<div class="tf-player-bottom-grid" id="tf-profile-reports">' +
        '<section class="tf-player-personal-panel"><h3 class="tf-player-profile-section-title">Личность игрока</h3>' +
          '<div class="tf-player-personal-row"><span>Характер</span><b>' + tfEscapePlayerHtml(character) + '</b></div>' +
          '<div class="tf-player-personal-row"><span>Репутация</span><b>' + reputation + '</b></div>' +
          '<div class="tf-player-personal-row tf-player-traits-row"><span>Особенности</span><div>' + traitsMarkup + '</div></div>' +
        '</section>' +
        '<section class="tf-player-statistics-panel" id="tf-profile-statistics"><h3 class="tf-player-profile-section-title">Статистика сезона</h3>' +
          '<div class="tf-player-stat-table-wrap"><table class="tf-player-stat-table"><thead><tr>' +
            '<th>Турнир</th><th>Игр</th><th>Голы</th><th>Асс</th><th>xG</th><th>xA</th><th>Ср. оц.</th>' +
          '</tr></thead><tbody><tr><td>Все турниры</td><td>' + seasonStat("appearances","apps") +
            '</td><td>' + seasonStat("goals") + '</td><td>' + seasonStat("assists") +
            '</td><td>' + seasonStat("xG","xg") + '</td><td>' + seasonStat("xA","xa") +
            '</td><td>' + seasonStat("averageRating","rating") + '</td></tr></tbody></table></div>' +
          '<div class="tf-player-empty-note">Статистика будет заполняться по мере проведения матчей.</div>' +
        '</section>' +
      '</div>' +
      scoutSnapshotHtml +
      '<div class="tf-player-profile-footer"><span class="tf-player-profile-footer-note">Атрибуты: шкала от 0 до 20 · CA и PA остаются отдельными показателями способности.</span>' +
        '<button type="button" id="tfPlayerProfileBackBottom">← Вернуться к составу</button></div>';

    if (tfPlayerListPanel) tfPlayerListPanel.classList.add("tf-player-list-hidden");
    screen.classList.add("open");
    if (window.TFAwards && typeof window.TFAwards.attachProfile === "function") window.TFAwards.attachProfile(playerId);
    tfSquadScrollY = window.scrollY || 0;
    window.scrollTo(0, 0);
    var back = document.getElementById("tfPlayerProfileBack");
    var backBottom = document.getElementById("tfPlayerProfileBackBottom");
    if (back) back.addEventListener("click", tfClosePlayerProfile);
    if (backBottom) backBottom.addEventListener("click", tfClosePlayerProfile);
  }

  var tfPlayerProfileReturnPage = "squad";
  var tfPlayerProfileReturnWindowY = 0;
  var tfPlayerProfileReturnMainY = 0;
  var tfPlayerProfileRankingReturn = false;

  function tfPlayerProfileReturnLabel(page) {
    var labels = {
      home: "обзору", clubs: "клубам", squad: "составу", training: "тренировкам",
      calendar: "календарю", table: "таблице", transfers: "трансферам",
      finance: "финансам", save: "сохранению", rankings: "рейтингу",
      inbox: "сообщениям", manager: "менеджеру", tactics: "тактике", awards: "наградам"
    };
    return labels[page] || "предыдущему разделу";
  }

  window.TFOpenPlayerProfileFromPage = function (playerId, returnPage) {
    var api = window.TFGame;
    if (!tfSquadPage || !tfPlayerGrid || !api || typeof api.getPlayer !== "function" || !api.getPlayer(playerId)) return false;
    var activePage = document.querySelector(".page.active");
    var activeName = activePage && activePage.id.indexOf("page-") === 0
      ? activePage.id.slice(5) : "squad";
    var requestedPage = String(returnPage || activeName || "squad");
    if (!document.getElementById("page-" + requestedPage)) requestedPage = "squad";
    var mainScroll = document.querySelector(".layout main");

    tfPlayerProfileReturnPage = requestedPage;
    tfPlayerProfileReturnWindowY = window.scrollY || 0;
    tfPlayerProfileReturnMainY = mainScroll ? mainScroll.scrollTop : 0;
    tfPlayerProfileRankingReturn = requestedPage === "rankings";

    Array.prototype.forEach.call(document.querySelectorAll(".page"), function (item) {
      item.classList.toggle("active", item === tfSquadPage);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".nav button[data-page]"), function (item) {
      item.classList.toggle("active", item.getAttribute("data-page") === "squad");
    });
    if (mainScroll) mainScroll.scrollTop = 0;
    window.scrollTo(0, 0);

    tfUpdateSquadHeading();
    tfRenderPlayerProfile(playerId);
    var backLabel = "← Назад к " + tfPlayerProfileReturnLabel(requestedPage);
    ["tfPlayerProfileBack", "tfPlayerProfileBackBottom"].forEach(function (id) {
      var backButton = document.getElementById(id);
      if (backButton) {
        backButton.textContent = backLabel;
        backButton.setAttribute("aria-label", backLabel);
      }
    });
    return !!(tfPlayerProfileScreen && tfPlayerProfileScreen.classList.contains("open"));
  };

  window.TFOpenPlayerProfileFromRankings = function (playerId) {
    var opened = window.TFOpenPlayerProfileFromPage(playerId, "rankings");
    var rankingPage = document.getElementById("page-rankings");
    if (opened && rankingPage) {
      ["tfPlayerProfileBack", "tfPlayerProfileBackBottom"].forEach(function (id) {
        var backButton = document.getElementById(id);
        if (backButton) {
          backButton.textContent = "← Вернуться к рейтингу";
          backButton.setAttribute("aria-label", "← Вернуться к рейтингу");
        }
      });
    }
    return opened;
  };

  function tfClosePlayerProfile(restoreOrigin) {
    if (typeof restoreOrigin === "undefined") restoreOrigin = true;
    if (tfPlayerProfileScreen) tfPlayerProfileScreen.classList.remove("open");
    if (tfPlayerListPanel) tfPlayerListPanel.classList.remove("tf-player-list-hidden");
    if (!restoreOrigin) return;

    var returnPage = document.getElementById("page-" + tfPlayerProfileReturnPage) || tfSquadPage;
    Array.prototype.forEach.call(document.querySelectorAll(".page"), function (item) {
      item.classList.toggle("active", item === returnPage);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".nav button[data-page]"), function (item) {
      item.classList.toggle("active", item.getAttribute("data-page") === tfPlayerProfileReturnPage);
    });

    var mainScroll = document.querySelector(".layout main");
    if (mainScroll) mainScroll.scrollTop = tfPlayerProfileReturnMainY;
    window.scrollTo(0, tfPlayerProfileReturnWindowY);

    if (tfPlayerProfileRankingReturn) {
      tfPlayerProfileRankingReturn = false;
      if (window.TFRankings && typeof window.TFRankings.render === "function") window.TFRankings.render();
    }
  }

  window.TFClosePlayerProfile = function (restoreOrigin) {
    tfClosePlayerProfile(restoreOrigin !== false);
  };

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && tfPlayerProfileScreen && tfPlayerProfileScreen.classList.contains("open")) {
      event.preventDefault();
      tfClosePlayerProfile(true);
    }
  });

  function tfBindSquadCards() {
    if (!tfPlayerGrid || tfPlayerGrid._tfProfileBound) return;
    tfPlayerGrid._tfProfileBound = true;
    tfPlayerGrid.addEventListener("click", function (ev) {
      var card = ev.target && ev.target.closest ? ev.target.closest(".playercard") : null;
      if (!card || !tfPlayerGrid.contains(card)) return;
      var profileButton = card.querySelector("button[data-player]");
      if (!profileButton) return;
      ev.preventDefault();
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      tfRenderPlayerProfile(profileButton.getAttribute("data-player"));
    }, true);
    tfPlayerGrid.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      var card = ev.target && ev.target.closest ? ev.target.closest(".playercard") : null;
      if (!card || !tfPlayerGrid.contains(card) || ev.target !== card) return;
      var profileButton = card.querySelector("button[data-player]");
      if (!profileButton) return;
      ev.preventDefault();
      tfRenderPlayerProfile(profileButton.getAttribute("data-player"));
    }, true);
    if (typeof MutationObserver === "function") {
      var cardObserver = new MutationObserver(tfDecoratePlayerCards);
      cardObserver.observe(tfPlayerGrid, { childList: true, subtree: true });
    }
  }

  tfUpdateSquadHeading();
  tfBindSquadCards();
  tfDecoratePlayerCards();
  if (tfPlayerFilter) {
    tfPlayerFilter.addEventListener("change", function () {
      tfPlayerFilter.value = "managed";
      tfUpdateSquadHeading();
    });
  }

  // Club catalogue is opened only as the final step of starting a new career.
  var resetCareerButton = document.getElementById("resetCareer");
  if (resetCareerButton) {
    resetCareerButton.textContent = "Начать новую карьеру";
    resetCareerButton.title = "Создать новую карьеру и выбрать клуб";
    resetCareerButton.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (typeof window.TFRequestNewCareer === "function") {
        window.TFRequestNewCareer();
      } else {
        console.error("TacticForge: new-career confirmation UI is not ready.");
      }
    }, true);
  }

  // App.js advances one day through processDay(). If the engine blocks because
  // today's date is the managed club fixture, open Pre-Match Hub at that same date.
  window.addEventListener("tf:open-managed-match", function () {
    var api = window.TFGame;
    var state = api && api.state;
    var fixture = getNextCareerFixture();
    if (!api || !state || !fixture || String(fixture.date) !== String(state.date)) {
      console.error("TacticForge: blocked matchday event has no matching career fixture.");
      return;
    }
    currentCareerFixture = fixture;
    careerFixtureFinalized = false;
    showPreMatchHub(false, false);
  });

  // Jump to the next managed fixture through the public game API. This is the
  // same tested calendar function used by the game engine; it never scores the fixture.
  function openNextCareerMatch(onProgress) {
    var api = window.TFGame;
    var state = api && api.state;
    if (!api || !state) return false;

    var candidates = state.schedule ? Object.values(state.schedule).flat().filter(function (match) {
      return match && !match.played &&
        (match.homeId === state.managedClubId || match.awayId === state.managedClubId) &&
        String(match.date) >= String(state.date);
    }).sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date));
    }) : [];
    var fixture = candidates[0] || null;
    if (!fixture) return false;

    var targetDate = String(fixture.date || "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return false;

    function openHubAtMatchday() {
      state = api.state;
      if (!state || String(state.date) !== targetDate) {
        console.error("TacticForge: matchday was not reached.", {
          target: targetDate, current: state && state.date
        });
        return false;
      }
      currentCareerFixture = getNextCareerFixture();
      if (!currentCareerFixture || String(currentCareerFixture.date) !== targetDate) return false;
      careerFixtureFinalized = false;
      showPreMatchHub(false, false);
      return !!(modal && modal.classList.contains("open") &&
        prematchStage && !prematchStage.classList.contains("hidden"));
    }

    if (targetDate === String(state.date)) return openHubAtMatchday();

    if (typeof api.advanceToDateAsync === "function") {
      return api.advanceToDateAsync(targetDate, onProgress, function (error, failedDate) {
        console.error("TacticForge: asynchronous match preparation stopped on " + failedDate + ".", error);
      }).then(function (reached) {
        state = api.state;
        if (!reached || !state || String(state.date) !== targetDate) {
          console.error("TacticForge: could not reach the next match date.", {
            target: targetDate, current: state && state.date, result: reached
          });
          return false;
        }
        return openHubAtMatchday();
      });
    }

    var reached = typeof api.advanceToDate === "function" && api.advanceToDate(targetDate);
    state = api.state;
    if (!reached || !state || String(state.date) !== targetDate) {
      console.error("TacticForge: failed to reach the next match date.", {
        target: targetDate, current: state && state.date, result: reached
      });
      return false;
    }
    return openHubAtMatchday();
  }

  var nextEventButton = document.getElementById("nextEvent");
  if (nextEventButton) {
    nextEventButton.disabled = false;
    nextEventButton.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
      if (window.TFMatchAdvanceInProgress || window.TFDayAdvanceInProgress) return;

      var topNextDay = document.getElementById("tfTopNextDay");
      var oldLabel = nextEventButton.textContent;
      window.TFMatchAdvanceInProgress = true;
      nextEventButton.disabled = true;
      nextEventButton.title = "Подготовка игрового мира до ближайшего матча";
      if (topNextDay) topNextDay.disabled = true;

      function finishMatchTransition(opened, error) {
        window.TFMatchAdvanceInProgress = false;
        var dayAdvanceInProgress = window.TFDayAdvanceInProgress === true;
        if (topNextDay) topNextDay.disabled = dayAdvanceInProgress;
        var fixture = getNextCareerFixture();
        nextEventButton.hidden = !fixture;
        nextEventButton.disabled = !fixture || dayAdvanceInProgress;
        nextEventButton.style.pointerEvents = fixture && !dayAdvanceInProgress ? "auto" : "none";
        if (!opened) {
          nextEventButton.textContent = fixture ? "Повторить переход к матчу" : "Матч не найден";
          nextEventButton.title = error
            ? "Переход остановлен: " + String(error.message || error)
            : "Проверьте обязательные ответы во входящих сообщениях и повторите переход.";
          if (error) console.error("TacticForge: Pre-Match Hub could not be opened.", error);
        } else {
          nextEventButton.textContent = oldLabel;
          nextEventButton.title = "Предматчевый центр открыт";
        }
      }

      function updateMatchPreparation(currentDate, requestedDate, processedDays, progressInfo) {
        var dateText = String(currentDate || "");
        var matchDate = dateText.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        var topDateNode = document.getElementById("topDate");
        if (topDateNode && matchDate) {
          topDateNode.textContent = matchDate[3] + "." + matchDate[2] + "." + matchDate[1];
        }
        if (progressInfo && progressInfo.stage === "world-development") {
          var percent = Math.max(0, Math.min(100, Number(progressInfo.percent) || 0));
          nextEventButton.textContent = "Игроки · " + percent + "%";
          nextEventButton.title = "Развитие футболистов за " +
            dateText.slice(8, 10) + "." + dateText.slice(5, 7) +
            " · " + String(progressInfo.processed || 0) + "/" +
            String(progressInfo.total || 0);
        } else if (matchDate) {
          nextEventButton.textContent = "Подготовка · " +
            dateText.slice(8, 10) + "." + dateText.slice(5, 7);
          nextEventButton.title = "Обработка игрового календаря до даты матча";
        } else {
          nextEventButton.textContent = "Подготовка матча · " + String(processedDays || 0);
        }
      }

      var result;
      try {
        result = openNextCareerMatch(updateMatchPreparation);
      } catch (error) {
        finishMatchTransition(false, error);
        return;
      }

      if (result && typeof result.then === "function") {
        result.then(function (opened) {
          finishMatchTransition(!!opened, null);
        }, function (error) {
          finishMatchTransition(false, error);
        });
      } else {
        finishMatchTransition(!!result, null);
      }
    }, true);
  }

  function substituteCareerMatchPlayer(slot, playerId) {
    if (!engine || !isCurrentCareerMatchInProgress() ||
        !window.TFTactics || typeof window.TFTactics.getCurrent !== "function" ||
        typeof window.TFTactics.setStartingPlayer !== "function" ||
        typeof engine.substitutePlayer !== "function") {
      return { ok: false, message: "Матч или состав недоступен для замены." };
    }
    var currentPlan = window.TFTactics.getCurrent();
    var formation = engine.tactics && engine.tactics.home
      ? engine.tactics.home.formation : (currentPlan.formation || "4-3-3");
    var slotOrder = TF_MATCH_SLOT_ORDER[formation] || [];
    var slotIndex = slotOrder.indexOf(slot);
    var homePlayers = engine.players.filter(function (player) { return player.side === "home"; });
    var outgoingEnginePlayer = slotIndex >= 0 ? homePlayers[slotIndex] : null;
    var selectedXI = buildTacticalMatchPlayers(currentPlan, formation);
    var matchBench = buildTacticalMatchBench(currentPlan, selectedXI);
    var incomingMatchPlayer = matchBench.find(function (player) {
      return String(player.id) === String(playerId);
    });
    var gameState = window.TFGame && window.TFGame.state;
    var outgoing = currentPlan && gameState && Array.isArray(gameState.players)
      ? gameState.players.find(function (player) { return String(player.id) === String(currentPlan.lineup[slot]); }) : null;
    var incoming = gameState && Array.isArray(gameState.players)
      ? gameState.players.find(function (player) { return String(player.id) === String(playerId); }) : null;
    if (slotIndex < 0 || !outgoingEnginePlayer || !outgoing || !incoming || !incomingMatchPlayer) {
      return { ok: false, message: "Не удалось определить игрока или позицию для замены." };
    }
    var previousPlayerId = currentPlan.lineup[slot];
    if (!window.TFTactics.setStartingPlayer(slot, playerId)) {
      return { ok: false, message: "Не удалось сохранить изменение состава." };
    }
    var selectedOutgoing = engine.selectedPlayerId === outgoingEnginePlayer.id;
    var replaced = engine.substitutePlayer("home", outgoingEnginePlayer.id, incomingMatchPlayer);
    if (!replaced) {
      window.TFTactics.setStartingPlayer(slot, previousPlayerId);
      return { ok: false, message: "Движок матча отклонил замену. Состав возвращён к прежнему состоянию." };
    }
    if (selectedOutgoing && engine.players[slotIndex]) {
      engine.selectedPlayerId = engine.players[slotIndex].id;
    }
    syncHudSafely(engine.getSnapshot());
    return { ok: true, outgoing: outgoing, incoming: incoming };
  }

  function performPreMatchSubstitution(slot, playerId, matchLocked) {
    var currentPlan = window.TFTactics && typeof window.TFTactics.getCurrent === "function"
      ? window.TFTactics.getCurrent() : null;
    var gameState = window.TFGame && window.TFGame.state;
    var outgoing = currentPlan && gameState && Array.isArray(gameState.players)
      ? gameState.players.find(function (player) {
          return String(player.id) === String(currentPlan.lineup[slot]);
        }) : null;
    var incoming = gameState && Array.isArray(gameState.players)
      ? gameState.players.find(function (player) { return String(player.id) === String(playerId); }) : null;
    if (!outgoing || !incoming) {
      return { ok: false, message: "Не удалось определить выбранных футболистов." };
    }

    if (matchLocked) return substituteCareerMatchPlayer(slot, playerId);
    if (!window.TFTactics || typeof window.TFTactics.setStartingPlayer !== "function" ||
        !window.TFTactics.setStartingPlayer(slot, playerId)) {
      return { ok: false, message: "Не удалось сохранить изменение состава." };
    }
    return { ok: true, outgoing: outgoing, incoming: incoming };
  }

  if (prematchStage) {
    prematchStage.addEventListener("click", function (event) {
      var matchLocked = isCurrentCareerMatchInProgress();
      var starterButton = event.target && event.target.closest
        ? event.target.closest("[data-tf-prematch-slot]") : null;
      if (starterButton && preMatchStartersEl && preMatchStartersEl.contains(starterButton)) {
        if (starterButton.disabled) return;
        var slot = starterButton.getAttribute("data-tf-prematch-slot") || "";
        var slotLabel = starterButton.getAttribute("data-tf-prematch-label") || slot;

        if (selectedPreMatchBenchId) {
          var benchFirstResult = performPreMatchSubstitution(slot, selectedPreMatchBenchId, matchLocked);
          if (!benchFirstResult.ok) {
            renderPreMatchSquad(benchFirstResult.message || "Не удалось выполнить замену.", true);
            return;
          }
          selectedPreMatchSlot = "";
          selectedPreMatchBenchId = "";
          renderPreMatchSquad(benchFirstResult.incoming.name + " вышел вместо " +
            benchFirstResult.outgoing.name + ". Замена выполнена.");
          return;
        }

        selectedPreMatchSlot = selectedPreMatchSlot === slot ? "" : slot;
        renderPreMatchSquad(selectedPreMatchSlot
          ? (matchLocked
            ? "Матч идёт — выбрана позиция " + slotLabel + ". Теперь выбери запасного."
            : "Выбрана позиция " + slotLabel + ". Теперь выбери запасного.")
          : (matchLocked
            ? "Матч идёт — выбери стартового игрока или запасного в любом порядке."
            : "Выбери игрока основы и запасного в любом порядке — замена произойдёт после выбора обоих."));
        return;
      }

      var benchButton = event.target && event.target.closest
        ? event.target.closest("[data-tf-prematch-bench]") : null;
      if (!benchButton || !preMatchBenchEl || !preMatchBenchEl.contains(benchButton) || benchButton.disabled) return;
      var playerId = benchButton.getAttribute("data-tf-prematch-bench") || "";

      if (!selectedPreMatchSlot) {
        selectedPreMatchBenchId = selectedPreMatchBenchId === playerId ? "" : playerId;
        var selectedBenchPlayer = selectedPreMatchBenchId && window.TFGame && window.TFGame.state &&
          Array.isArray(window.TFGame.state.players)
          ? window.TFGame.state.players.find(function (player) {
              return String(player.id) === String(selectedPreMatchBenchId);
            }) : null;
        renderPreMatchSquad(selectedBenchPlayer
          ? "Выбран запасной " + selectedBenchPlayer.name + ". Теперь выбери футболиста из стартового состава."
          : "Выбери игрока основы и запасного в любом порядке.");
        return;
      }

      var result = performPreMatchSubstitution(selectedPreMatchSlot, playerId, matchLocked);
      if (!result.ok) {
        renderPreMatchSquad(result.message || "Не удалось выполнить замену.", true);
        return;
      }
      selectedPreMatchSlot = "";
      selectedPreMatchBenchId = "";
      renderPreMatchSquad(result.incoming.name + " вышел вместо " +
        result.outgoing.name + ". Замена выполнена.");
    });
  }

  if (navHub) navHub.addEventListener("click", function () { showPreMatchHub(false, false); });
  if (navTactics) navTactics.addEventListener("click", function () {
    if (window.TFTactics && typeof window.TFTactics.open === "function") {
      window.TFTactics.open();
    } else {
      showPreMatchHub(false, true);
    }
  });
  if (navMatch) navMatch.addEventListener("click", start2DMatch);

  function openMatchTactics() {
    if (!engine || !window.TFTactics || typeof window.TFTactics.openInMatch !== "function") {
      pushLog("Тактический центр пока недоступен.");
      return false;
    }

    // Pause the simulation before mounting the tactical workspace. Closing the
    // workspace never resumes the match automatically; the manager chooses when.
    running = false;
    stopLoop();
    var isHalftime = engine.statusText === "Перерыв";
    if (toggleBtn) {
      toggleBtn.disabled = isHalftime;
      toggleBtn.textContent = isHalftime ? "Перерыв" : "Продолжить";
    }
    if (statusEl) statusEl.textContent = isHalftime
      ? "Перерыв · настройки тактики" : "Пауза · настройки тактики";
    if (typeof engine.draw === "function") engine.draw();

    if (window.TFTactics.openInMatch() === false) {
      pushLog("Не удалось открыть тактический центр. Матч оставлен на паузе.");
      return false;
    }
    return true;
  }

  if (switchHubBtn) switchHubBtn.addEventListener("click", function () {
    if (engine && engine.statusText === "Матч завершён" && typeof engine.getSnapshot === "function") {
      renderPostMatchReport(engine.getSnapshot());
    } else {
      openMatchTactics();
    }
  });
  if (start2DBtn) start2DBtn.addEventListener("click", start2DMatch);
  var postMatchReturnBtn = document.getElementById("tfPostMatchReturnPitch");
  if (postMatchReturnBtn) postMatchReturnBtn.addEventListener("click", returnToPostMatchPitch);
  if (postMatchContinueBtn) postMatchContinueBtn.addEventListener("click", continueToCareerHome);
  if (replayBtn) replayBtn.addEventListener("click", function () { playGoalReplay(false); });
  if (postMatchReplayBtn) postMatchReplayBtn.addEventListener("click", function () { playGoalReplay(true); });
  if (resumeSecondHalfBtn) resumeSecondHalfBtn.addEventListener("click", resumeSecondHalf);
  if (halftimePanel) {
    halftimePanel.addEventListener("click", function (event) {
      var button = event.target && event.target.closest
        ? event.target.closest("button[data-tf-halftime-mentality]") : null;
      if (!button || !halftimePanel.contains(button)) return;
      selectHalftimeMentality(button.getAttribute("data-tf-halftime-mentality"));
    });
  }
  var postMatchNextBtn = document.getElementById("tfPostMatchNextMatch");
  if (postMatchNextBtn) postMatchNextBtn.addEventListener("click", function () {
    if (!openNextCareerMatch()) {
      postMatchNextBtn.disabled = true;
      postMatchNextBtn.textContent = "Следующего матча нет";
    }
  });

  if (toggleBtn) {
    toggleBtn.addEventListener("click", function () {
      if (engine && engine.statusText === "Перерыв") return;
      running = !running;
      toggleBtn.textContent = running ? "Пауза" : "Продолжить";
      if (statusEl) statusEl.textContent = running ? "Матч идёт" : "Пауза";
      if (running) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(stepFrame);
      } else {
        stopLoop();
        if (engine) {
          engine.draw();
          syncHudSafely(engine.getSnapshot());
        }
      }
    });
  }

  if (speedBtn) {
    speedBtn.addEventListener("click", function () {
      if (!engine || engine.statusText === "Перерыв" ||
          engine.statusText === "Матч завершён" || replayPlaybackActive) return;
      cycleMatchSpeed();
    });
  }

  if (applyLiveTacticBtn) applyLiveTacticBtn.addEventListener("click", applyLiveTactic);

  if (selForm) {
    selForm.addEventListener("change", function () {
      var matchIsLive = isCurrentCareerMatchInProgress();
      if (engine && typeof engine.setTeamTactic === "function") {
        engine.setTeamTactic("home", { formation: selForm.value });
        if (!running && typeof engine.draw === "function") engine.draw();
      }
      if (window.TFTactics && typeof window.TFTactics.syncFromMatch === "function") {
        window.TFTactics.syncFromMatch(selForm.value, null);
      }
      if (matchIsLive && liveFormationEl) {
        liveFormationEl.value = selForm.value;
        liveFormationChoiceSync();
        if (liveTacticStatusEl) liveTacticStatusEl.textContent = selForm.value + " · схема применена";
      }
      populatePreMatchHub();
      renderHomeFormationPreview();
      if (matchIsLive && engine) syncHudSafely(engine.getSnapshot());
    });
  }

  if (selMent) {
    selMent.addEventListener("change", function () {
      var matchIsLive = isCurrentCareerMatchInProgress();
      if (engine && typeof engine.setTeamTactic === "function") {
        engine.setTeamTactic("home", { mentality: selMent.value });
        if (!running && typeof engine.draw === "function") engine.draw();
      }
      if (window.TFTactics && typeof window.TFTactics.syncFromMatch === "function") {
        window.TFTactics.syncFromMatch(null, selMent.value);
      }
      if (matchIsLive && liveMentalityEl) {
        liveMentalityEl.value = selMent.value;
        liveMentalityChoiceSync();
        if (liveTacticStatusEl) liveTacticStatusEl.textContent =
          (selMent.value === "attacking" ? "Атака" : selMent.value === "defensive" ? "Оборона" : "Баланс") +
          " · настрой применён";
      }
      populatePreMatchHub();
      if (matchIsLive && engine) syncHudSafely(engine.getSnapshot());
    });
  }

  function applyTacticalPlanToLiveMatch(detail, formation, mentality) {
    if (!engine || typeof engine.setTeamTactic !== "function") return false;
    var plan = detail || {};
    var selectedFormation = formation || plan.formation || "4-3-3";
    var selectedMentality = mentality || plan.mentality || "balanced";
    if (!plan.lineup || typeof buildTacticalMatchPlayers !== "function") {
      engine.setTeamTactic("home", {
        formation: selectedFormation, mentality: selectedMentality,
        instructions: plan.instructions || undefined,
        setPieces: plan.setPieces || undefined
      });
      if (!running && typeof engine.draw === "function") engine.draw();
      return true;
    }
    var plannedPlayers = buildTacticalMatchPlayers(plan, selectedFormation);
    if (!Array.isArray(plannedPlayers) || plannedPlayers.length !== 11 ||
        plannedPlayers.some(function(player){return !player || player.playerId === undefined || player.playerId === null;})) {
      pushLog("Тактика не применена: не удалось собрать корректный стартовый состав из 11 игроков.");
      return false;
    }
    var allIds = plannedPlayers.map(function(player){return String(player.playerId);});
    if (new Set(allIds).size !== 11) {
      pushLog("Тактика не применена: один футболист назначен на несколько позиций.");
      return false;
    }
    var matchRecords = Array.isArray(engine.matchPlayers) ? engine.matchPlayers : engine.players;
    var sentOffIds = new Set((matchRecords || []).filter(function(player){
      return player && player.side === "home" && player.sentOff && player.playerId !== undefined && player.playerId !== null;
    }).map(function(player){return String(player.playerId);}));
    var excluded = plannedPlayers.filter(function(player){return sentOffIds.has(String(player.playerId));});
    var activePlan = plannedPlayers.filter(function(player){return !sentOffIds.has(String(player.playerId));});
    var currentHome = engine.players.filter(function(player){return player.side === "home";});
    if (excluded.length) {
      pushLog("Удалённый игрок остаётся вне поля: " + excluded.map(function(player){return player.name;}).join(", ") + ".");
    }
    if (activePlan.length !== currentHome.length) {
      pushLog("Тактика не применена: количество игроков в плане не совпадает с числом футболистов на поле. Удалённые игроки не могут вернуться.");
      return false;
    }
    var activeIds = new Set(activePlan.map(function(player){return String(player.playerId);}));
    var orderedHome = [];
    var usedOutgoing = Object.create(null);
    for (var i = 0; i < activePlan.length; i += 1) {
      var planned = activePlan[i];
      var playerId = String(planned.playerId);
      var active = engine.players.find(function(player){
        return player.side === "home" && player.playerId !== undefined && String(player.playerId) === playerId;
      });
      if (!active) {
        var outgoing = engine.players.find(function(player){
          return player.side === "home" && !activeIds.has(String(player.playerId)) && !usedOutgoing[player.id];
        });
        if (!outgoing || typeof engine.substitutePlayer !== "function") {
          pushLog("Тактика не применена: не найден футболист для корректной замены.");
          return false;
        }
        usedOutgoing[outgoing.id] = true;
        if (!engine.substitutePlayer("home", outgoing.id, planned)) {
          pushLog("Тактика не применена: движок отклонил одну из замен.");
          return false;
        }
        active = engine.players.find(function(player){
          return player.side === "home" && player.playerId !== undefined && String(player.playerId) === playerId;
        });
        if (!active) {
          active = engine.players.find(function(player){
            return player.side === "home" && player.id !== outgoing.id && Number(player.number) === Number(planned.number);
          }) || null;
          if (active) active.playerId = playerId;
        }
      }
      if (!active) {
        pushLog("Тактика не применена: новый футболист не появился на поле после замены.");
        return false;
      }
      active.playerId = playerId;
      active.slot = String(planned.slot || "");
      active.tacticalRole = String(planned.tacticalRole || "");
      active.role = String(planned.role || active.role || "CM");
      orderedHome.push(active);
    }
    if (orderedHome.length !== currentHome.length) {
      pushLog("Тактика не применена: не удалось сохранить полный состав на поле.");
      return false;
    }
    var awayPlayers = engine.players.filter(function(player){return player.side !== "home";});
    engine.players = orderedHome.concat(awayPlayers);
    engine.setTeamTactic("home", {
      formation: selectedFormation, mentality: selectedMentality,
      instructions: plan.instructions || undefined,
      setPieces: plan.setPieces || undefined
    });
    activePlan.forEach(function(planned, index){
      var player = orderedHome[index];
      if (!player) return;
      player.playerId = String(planned.playerId);
      player.slot = String(planned.slot || "");
      player.tacticalRole = String(planned.tacticalRole || "");
      player.role = String(planned.role || player.role || "CM");
      if (typeof planned.homeX === "number" && typeof planned.homeY === "number") {
        player.baseNormX = Math.max(0.06, Math.min(0.94, Number(planned.homeX)));
        player.baseNormY = Math.max(0.05, Math.min(0.95, Number(planned.homeY)));
        player.targetX = engine.padX + player.baseNormX * engine.pitchWidth;
        player.targetY = engine.padY + player.baseNormY * engine.pitchHeight;
      }
    });
    if (liveFormationEl) liveFormationEl.value = selectedFormation;
    if (liveMentalityEl) liveMentalityEl.value = selectedMentality;
    if (!running && typeof engine.draw === "function") engine.draw();
    syncHudSafely(engine.getSnapshot());
    populatePreMatchHub();
    renderHomeFormationPreview();
    return true;
  }

  window.addEventListener("tf:tactics-applied", function (event) {
    var detail = event && event.detail ? event.detail : {};
    var formation = detail.formation || "4-3-3";
    var mentality = detail.mentality || "balanced";
    var matchIsActive = !!(engine && engineMatchCounter === matchCounter && engine.statusText !== "Матч завершён");
    if (matchIsActive && !applyTacticalPlanToLiveMatch(detail, formation, mentality)) {
      if (event && typeof event.preventDefault === "function") event.preventDefault();
      return;
    }
    if (selForm) selForm.value = formation;
    if (selMent) selMent.value = mentality;
    if (liveFormationEl) liveFormationEl.value = formation;
    if (liveMentalityEl) liveMentalityEl.value = mentality;
    liveFormationChoiceSync();
    liveMentalityChoiceSync();
    if (!matchIsActive) populatePreMatchHub();
    renderHomeFormationPreview();
  });

  window.addEventListener("tf:tactics-open", function () {
    if (running) {
      running = false;
      stopLoop();
      if (toggleBtn) toggleBtn.textContent = "Продолжить";
      if (statusEl) statusEl.textContent = "Пауза · настройки тактики";
      if (engine && typeof engine.draw === "function") engine.draw();
    }
  });

  // No global click interception: original career controls keep their own handlers.

})();
</script>
EOF

ASSETS_DIR="$ASSETS_DIR" python3 - <<'PY'
import os
import shutil
from pathlib import Path

assets_env = os.environ.get("ASSETS_DIR")
if assets_env:
    assets = Path(assets_env)
else:
    found = sorted(Path("project").glob("**/src/main/assets"))
    assets = found[0] if found else Path("project/app/src/main/assets")

assets.mkdir(parents=True, exist_ok=True)

# The Android archive contains an older copy of the game shell. Keep the
# maintained 2.0.0 asset snapshot as the canonical base, then apply the
# manager/inbox/tactics and transfer-centre integrations below.
base_assets_source = Path("diagnostics/tacticforge-fm-2.0.0-assets")
for filename in ("index.html", "styles.css", "app.js"):
    source_file = base_assets_source / filename
    if not source_file.is_file():
        raise SystemExit("Required base game asset is missing: " + str(source_file))
    shutil.copy2(source_file, assets / filename)

# Runtime data is loaded by index.html as ./data/world.js. Copy it from the
# same canonical snapshot instead of retaining a stale copy from the Android archive.
data_source = base_assets_source / "data"
data_target = assets / "data"
data_target.mkdir(parents=True, exist_ok=True)
for filename in ("world.js", "world.json"):
    source_file = data_source / filename
    if not source_file.is_file():
        raise SystemExit("Required competition database asset is missing: " + str(source_file))
    shutil.copy2(source_file, data_target / filename)

index_path = assets / "index.html"
career_match_block = Path("/tmp/tf_career_match_block.html").read_text(encoding="utf-8")

if index_path.is_file():
    html = index_path.read_text(encoding="utf-8")

    profile_source = Path("diagnostics/recovered-2.5.1/assets")
    for filename in ("tf-manager-profile.js", "tf-manager-profile.css", "tf-inbox.js", "tf-inbox.css", "tf-tactics.js", "tf-tactics.css", "tf-opponent-analysis.js", "tf-opponent-analysis.css", "tf-transfer-center.css", "tf-club-finance.css", "tf-training-center.css", "tf-academy.js", "tf-academy.css", "tf-staff.js", "tf-staff.css", "tf-rankings.js", "tf-rankings.css", "tf-awards.js", "tf-awards.css"):
        source_file = profile_source / filename
        if not source_file.is_file():
            raise SystemExit("Required manager profile source is missing: " + str(source_file))
        shutil.copy2(source_file, assets / filename)

    career_style_marker = '<style id="tf-career-match-style">'
    career_script_marker = '<script id="tf-career-match-script">'
    if career_match_block.count(career_script_marker) != 1:
        raise SystemExit("Current FM integration source must contain exactly one career-match script.")
    if html.count(career_script_marker) == 0:
        if "</body>" in html:
            html = html.replace("</body>", career_match_block + "\\n</body>", 1)
        else:
            html = html + career_match_block
        print("Injected FM rail, Pre-Match Hub and 2D match modal into:", index_path)
    elif html.count(career_script_marker) == 1:
        new_script_start = career_match_block.find(career_script_marker)
        new_script_end = career_match_block.find("</script>", new_script_start)
        old_script_start = html.find(career_script_marker)
        old_script_end = html.find("</script>", old_script_start)
        if min(new_script_start, new_script_end, old_script_start, old_script_end) < 0:
            raise SystemExit("Cannot safely locate the complete FM career-match integration script.")
        if html.count(career_style_marker) == 1 and career_match_block.count(career_style_marker) == 1:
            new_block_start = career_match_block.find(career_style_marker)
            old_block_start = html.find(career_style_marker)
            if new_block_start > new_script_start or old_block_start > old_script_start:
                raise SystemExit("FM integration block markers are out of order.")
            new_block = career_match_block[new_block_start:new_script_end + len("</script>")]
            html = html[:old_block_start] + new_block + html[old_script_end + len("</script>"):]
            print("Refreshed existing FM style, match hub and 2D match integration:", index_path)
        else:
            new_script = career_match_block[new_script_start:new_script_end + len("</script>")]
            html = html[:old_script_start] + new_script + html[old_script_end + len("</script>"):]
            print("Refreshed existing FM career-match script:", index_path)
    else:
        raise SystemExit("Expected at most one existing FM career-match script in index.html.")

    profile_style = '<link rel="stylesheet" href="./tf-manager-profile.css">'
    inbox_style = '<link rel="stylesheet" href="./tf-inbox.css">'
    tactics_style = '<link rel="stylesheet" href="./tf-tactics.css">'
    transfer_style = '<link rel="stylesheet" href="./tf-transfer-center.css">'
    finance_style = '<link rel="stylesheet" href="./tf-club-finance.css">'
    training_style = '<link rel="stylesheet" href="./tf-training-center.css">'
    academy_style = '<link rel="stylesheet" href="./tf-academy.css">'
    staff_style = '<link rel="stylesheet" href="./tf-staff.css">'
    opponent_style = '<link rel="stylesheet" href="./tf-opponent-analysis.css">'
    rankings_style = '<link rel="stylesheet" href="./tf-rankings.css">'
    awards_style = '<link rel="stylesheet" href="./tf-awards.css">'
    for style_tag in (profile_style, inbox_style, tactics_style, transfer_style, finance_style, training_style, academy_style, staff_style, opponent_style, rankings_style, awards_style):
        if style_tag not in html:
            if "</head>" not in html:
                raise SystemExit("Cannot install manager communication styles: </head> is missing.")
            html = html.replace("</head>", style_tag + "\n</head>", 1)

    # Both modules create real navigation destinations. Load them after
    # app.js has exposed TFGame, but before the FM rail takes over routing.
    profile_script = '<script src="./tf-manager-profile.js"></script>'
    inbox_script = '<script src="./tf-inbox.js"></script>'
    tactics_script = '<script src="./tf-tactics.js"></script>'
    opponent_script = '<script src="./tf-opponent-analysis.js"></script>'
    rankings_script = '<script src="./tf-rankings.js"></script>'
    awards_script = '<script src="./tf-awards.js"></script>'
    staff_script = '<script src="./tf-staff.js"></script>'
    html = html.replace(profile_script, "")
    html = html.replace(inbox_script, "")
    html = html.replace(tactics_script, "")
    html = html.replace(opponent_script, "")
    html = html.replace(rankings_script, "")
    html = html.replace(awards_script, "")
    html = html.replace(staff_script, "")
    rail_marker = '<script id="tf-career-match-script">'
    modules = profile_script + "\n" + inbox_script + "\n" + tactics_script + "\n" + opponent_script + "\n" + rankings_script + "\n" + awards_script + "\n" + staff_script + "\n"
    if rail_marker in html:
        html = html.replace(rail_marker, modules + rail_marker, 1)
    elif "</body>" in html:
        html = html.replace("</body>", modules + "</body>", 1)
    else:
        html += "\n" + modules

    landscape_polish_css = r"""
  /* TacticForge landscape readability pass: compact tactics, useful half-time and a single report scroll root. */
  /* Final control docking: target the actual live sidebar class, not a non-existent ID. */
  #tf-live-stage .tf-live-side-panel {
    left:7px !important;
    right:auto !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] {
    left:0 !important;
    right:auto !important;
  }
  .top .topmeta {
    position:relative !important;
  }
  .top .topmeta #tfTopNextDay {
    position:absolute !important;
    top:50% !important;
    left:auto !important;
    right:12px !important;
    margin:0 !important;
    transform:translateY(-50%) !important;
  }
  #tf-postmatch-stage:not(.hidden) {
    min-height:0 !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] {
    position:absolute !important;
    top:0 !important;
    right:0 !important;
    width:min(148px,36vw) !important;
    max-width:calc(100vw - 112px) !important;
    max-height:calc(100vh - 48px) !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tools {
    max-height:calc(100vh - 88px) !important;
    gap:5px !important;
    padding:5px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-card {
    padding:5px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-grid {
    gap:5px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-grid label {
    font-size:7.5px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-grid select {
    min-height:27px !important;
    padding:3px 16px 3px 5px !important;
    font-size:8px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-actions {
    gap:4px !important;
    margin-top:4px !important;
  }
  #tf-live-stage #tfLiveControlDrawer[open] .tf-live-tool-actions button {
    min-height:26px !important;
    padding:4px 6px !important;
    font-size:7.5px !important;
  }
  #tf-postmatch-stage .tf-postmatch-stats-card {
    overflow:visible !important;
  }
  #tf-postmatch-stage #tfLiveStats {
    min-height:0 !important;
    max-height:none !important;
    overflow:visible !important;
    padding-bottom:0 !important;
  }
  #tf-postmatch-stage .tf-postmatch-tabs {
    position:sticky !important;
    top:0 !important;
    z-index:20 !important;
    margin:0 0 8px !important;
    padding:6px 7px !important;
    background:#0b1728 !important;
    border-bottom:1px solid rgba(120,158,188,.2) !important;
  }
  #tf-postmatch-stage .tf-postmatch-tabs button {
    min-height:36px !important;
  }
  #tf-postmatch-stage .tf-postmatch-pane {
    min-width:0 !important;
    scroll-margin-top:48px !important;
  }
  #tf-live-stage .tf-halftime-panel {
    inset:38px 8px 8px !important;
    display:grid !important;
    grid-template-columns:minmax(0,1fr) !important;
    grid-template-rows:auto auto auto !important;
    align-content:center !important;
    justify-items:stretch !important;
    gap:5px !important;
    padding:8px 10px !important;
    overflow-x:hidden !important;
    overflow-y:auto !important;
    overscroll-behavior:contain !important;
    text-align:left !important;
  }
  #tf-live-stage .tf-halftime-panel:not(.hidden) { display:grid !important; }
  #tf-live-stage .tf-halftime-panel.hidden { display:none !important; }
  #tf-live-stage .tf-halftime-main {
    display:grid !important;
    grid-template-columns:minmax(0,.92fr) minmax(0,1.08fr) !important;
    align-items:center !important;
    gap:8px !important;
    min-width:0 !important;
  }
  #tf-live-stage .tf-halftime-intro { min-width:0 !important; text-align:left !important; }
  #tf-live-stage .tf-halftime-intro .tf-halftime-kicker { font-size:8px !important; }
  #tf-live-stage .tf-halftime-intro h2 {
    margin:1px 0 3px !important;
    font-size:clamp(15px,2.2vw,22px) !important;
  }
  #tf-live-stage #tfHalftimeScore {
    margin:0 0 3px !important;
    overflow:hidden !important;
    text-overflow:ellipsis !important;
    white-space:nowrap !important;
    font-size:clamp(12px,1.8vw,17px) !important;
    line-height:1.15 !important;
  }
  #tf-live-stage .tf-halftime-intro > span {
    display:block !important;
    max-width:none !important;
    font-size:9px !important;
    line-height:1.25 !important;
  }
  #tf-live-stage .tf-halftime-stats-wrap {
    min-width:0 !important;
    padding:5px !important;
    border:1px solid rgba(112,164,194,.2) !important;
    border-radius:8px !important;
    background:rgba(13,34,52,.78) !important;
  }
  #tf-live-stage .tf-halftime-section-kicker {
    margin-bottom:4px !important;
    color:#86cdbb !important;
    font-size:7px !important;
    font-weight:950 !important;
    letter-spacing:.09em !important;
  }
  #tf-live-stage .tf-halftime-stats {
    display:grid !important;
    grid-template-columns:repeat(2,minmax(0,1fr)) !important;
    gap:4px !important;
    min-width:0 !important;
  }
  #tf-live-stage .tf-halftime-stat {
    display:flex !important;
    flex-direction:column !important;
    gap:1px !important;
    min-width:0 !important;
    padding:3px 4px !important;
    border-radius:5px !important;
    background:rgba(4,16,29,.7) !important;
  }
  #tf-live-stage .tf-halftime-stat span {
    color:#91a9bd !important;
    font-size:7px !important;
    line-height:1.1 !important;
  }
  #tf-live-stage .tf-halftime-stat strong {
    color:#f1f7ff !important;
    font-size:10px !important;
    line-height:1.1 !important;
    white-space:nowrap !important;
  }
  #tf-live-stage .tf-halftime-stat strong i { color:#8ca9c0 !important; font-style:normal !important; }
  #tf-live-stage .tf-halftime-plan-wrap {
    display:grid !important;
    gap:3px !important;
    min-width:0 !important;
  }
  #tf-live-stage .tf-halftime-plan-options {
    display:grid !important;
    grid-template-columns:repeat(3,minmax(0,1fr)) !important;
    gap:5px !important;
    min-width:0 !important;
  }
  #tf-live-stage .tf-halftime-plan-options button {
    min-width:0 !important;
    min-height:27px !important;
    margin:0 !important;
    padding:4px 6px !important;
    border:1px solid rgba(110,153,184,.35) !important;
    border-radius:6px !important;
    background:#152a40 !important;
    color:#c8d8e8 !important;
    font-size:9px !important;
    font-weight:900 !important;
  }
  #tf-live-stage .tf-halftime-plan-options button[aria-pressed="true"] {
    border-color:#4bc69f !important;
    background:linear-gradient(135deg,#145b4e,#123e3e) !important;
    color:#f1fff8 !important;
    box-shadow:inset 0 0 0 1px rgba(112,238,190,.12) !important;
  }
  #tf-live-stage .tf-halftime-plan-status {
    color:#9bb2c6 !important;
    font-size:8px !important;
    line-height:1.1 !important;
  }
  #tf-live-stage #tfResumeSecondHalf {
    justify-self:center !important;
    min-height:30px !important;
    margin:0 !important;
    padding:6px 16px !important;
    font-size:10px !important;
  }
  #tf-career-match-modal.tf-postmatch-mode .tf-cm-title-wrap {
    flex:1 1 auto !important;
    min-width:0 !important;
  }
  #tf-career-match-modal.tf-postmatch-mode .tf-cm-title {
    display:block !important;
    max-width:min(56vw,560px) !important;
    overflow:hidden !important;
    text-overflow:ellipsis !important;
    white-space:nowrap !important;
  }
  /* The pause button already communicates the clock state. Keep the live status
     available to screen readers, but do not squeeze it to a stray letter beside the score. */
  #tf-live-stage .tf-cm-status.tf-sr-only-status {
    position:absolute !important;
    width:1px !important;
    height:1px !important;
    padding:0 !important;
    margin:-1px !important;
    overflow:hidden !important;
    clip:rect(0,0,0,0) !important;
    white-space:nowrap !important;
    border:0 !important;
  }

  /* Keep the single right-side tactics entry in the match header; remove the duplicate left dock. */
  #tf-live-stage #tfLiveSidePanel {
    display:none !important;
  }
  #tf-live-stage #tfLiveControlDrawer {
    display:none !important;
  }
"""
    if "/* TacticForge landscape readability pass:" not in html:
        if "</style>" not in html:
            raise SystemExit("Cannot apply landscape readability CSS: stylesheet end tag is missing.")
        html = html.replace("</style>", landscape_polish_css + "\n</style>", 1)
    index_path.write_text(html, encoding="utf-8")
    print("Installed manager profile and inbox modules:", assets)
PY
python3 scripts/integrate_settings.py "$ASSETS_DIR"

# Publish the core game API before the first expensive screen render. This lets
# the Android WebView and later UI modules become responsive without waiting for
# the full dashboard paint; the render itself is queued after all body scripts attach.
python3 - "$ASSETS_DIR" <<'PY_STARTUP'
from pathlib import Path
import sys

assets = Path(sys.argv[1])
app_path = assets / "app.js"
settings_path = assets / "tf-settings.js"

app = app_path.read_text(encoding="utf-8")
prefix = "(()=>{'use strict';\nconst W="
prefix_replacement = (
    "(()=>{'use strict';\n"
    "if(typeof window!=='undefined')window.TFStartupDiagnostics={stage:'app-script-start',startedAt:Date.now()};\n"
    "const W="
)
if app.count(prefix) != 1:
    raise SystemExit("Expected exactly one app.js startup wrapper.")
app = app.replace(prefix, prefix_replacement, 1)

state_marker = "state=safeLoad();"
if app.count(state_marker) != 1:
    raise SystemExit("Expected exactly one startup career restore call.")
app = app.replace(
    state_marker,
    state_marker + "\nif(typeof window!=='undefined'&&window.TFStartupDiagnostics)window.TFStartupDiagnostics.stage='career-state-ready';",
    1,
)

render_marker = "renderAll();\n// Defer derived club-finance calculations until the first game screen has painted."
if app.count(render_marker) != 1:
    raise SystemExit("Expected exactly one first-render startup call.")
app = app.replace(
    render_marker,
    """// Defer the full initial screen render until the game API and following UI scripts are attached.
window.TFCareerInitialRenderReady=false;
window.TFCareerInitialRenderTimer=null;
// The timer is queued now but cannot run until this parser-blocking app.js script returns.
""".rstrip(),
    1,
)

api_marker = "// Small test surface for automated verification.\nwindow.TFGame={"
if app.count(api_marker) != 1:
    raise SystemExit("Expected exactly one production TFGame API export.")
tail_marker = "careerLimit:'none'}}};\n})();"
if app.count(tail_marker) != 1:
    raise SystemExit("Could not locate the end of the production TFGame API export.")
app = app.replace(
    tail_marker,
    """careerLimit:'none'}}};
window.TFGameReady=true;
if(typeof window!=='undefined'&&window.TFStartupDiagnostics){
  window.TFStartupDiagnostics.stage='game-api-ready';
  window.TFStartupDiagnostics.apiReadyAt=Date.now();
}
window.TFCareerInitialRenderTimer=setTimeout(function(){
  try{
    if(window.TFStartupDiagnostics)window.TFStartupDiagnostics.stage='initial-render';
    renderAll();
    window.TFCareerInitialRenderReady=true;
    if(window.TFStartupDiagnostics){
      window.TFStartupDiagnostics.stage='ready';
      window.TFStartupDiagnostics.renderReadyAt=Date.now();
    }
  }catch(error){
    window.TFStartupError=String(error&&error.stack||error);
    if(window.TFStartupDiagnostics)window.TFStartupDiagnostics.stage='initial-render-failed';
    console.error('TacticForge: deferred initial render failed.',error);
  }finally{
    window.TFCareerInitialRenderTimer=null;
  }
},0);
})();""",
    1,
)
app_path.write_text(app,encoding="utf-8")

settings = settings_path.read_text(encoding="utf-8")
settings_marker = "  syncControls();\n})();"
if settings.count(settings_marker) != 1:
    raise SystemExit("Expected exactly one Settings controller completion point.")
settings = settings.replace(
    settings_marker,
    "  syncControls();\n  window.TFSettingsReady = true;\n})();",
    1,
)
settings_path.write_text(settings,encoding="utf-8")

print("Installed staged Android startup and explicit Settings readiness markers.")
PY_STARTUP

node --check "$ASSETS_DIR/app.js"
node --check "$ASSETS_DIR/tf-settings.js"
grep -q 'window.TFGameReady=true;' "$ASSETS_DIR/app.js"
grep -q 'window.TFCareerInitialRenderTimer=setTimeout' "$ASSETS_DIR/app.js"
grep -q 'window.TFSettingsReady = true;' "$ASSETS_DIR/tf-settings.js"
node - "$ASSETS_DIR/index.html" <<'NODE'
const fs = require("node:fs");
const html = fs.readFileSync(process.argv[2], "utf8");
const match = html.match(/<script id="tf-career-match-script">([\s\S]*?)<\/script>/);
if (!match) throw new Error("Integrated FM career-match script was not found.");
fs.writeFileSync("/tmp/tf-career-match-script.js", match[1], "utf8");
NODE
node --check /tmp/tf-career-match-script.js
test -s "$ASSETS_DIR/tf-manager-profile.js"
test -s "$ASSETS_DIR/tf-manager-profile.css"
test -s "$ASSETS_DIR/tf-inbox.js"
test -s "$ASSETS_DIR/tf-inbox.css"
test -s "$ASSETS_DIR/tf-tactics.js"
test -s "$ASSETS_DIR/tf-tactics.css"
test -s "$ASSETS_DIR/tf-transfer-center.css"
test -s "$ASSETS_DIR/tf-club-finance.css"
test -s "$ASSETS_DIR/tf-training-center.css"
test -s "$ASSETS_DIR/tf-academy.js"
test -s "$ASSETS_DIR/tf-academy.css"
test -s "$ASSETS_DIR/tf-staff.js"
test -s "$ASSETS_DIR/tf-staff.css"
node --check "$ASSETS_DIR/tf-academy.js"
node --check "$ASSETS_DIR/tf-staff.js"
test -s "$ASSETS_DIR/tf-opponent-analysis.js"
test -s "$ASSETS_DIR/tf-opponent-analysis.css"
test -s "$ASSETS_DIR/tf-settings.css"
test -s "$ASSETS_DIR/tf-settings.js"
test -s "$ASSETS_DIR/branding/tf-launcher.webp"
test -s "$ASSETS_DIR/branding/tf-splash.webp"
test -s "$MAIN_DIR/res/drawable-nodpi/tf_launcher.webp"
grep -q 'android:icon="@drawable/tf_launcher"' "$MAIN_DIR/AndroidManifest.xml"
node --check "$ASSETS_DIR/tf-settings.js"
node --check "$ASSETS_DIR/app.js"
node --check "$ASSETS_DIR/tf-manager-profile.js"
node --check "$ASSETS_DIR/tf-inbox.js"
node --check "$ASSETS_DIR/tf-tactics.js"
node --check "$ASSETS_DIR/tf-opponent-analysis.js"
test -s "$ASSETS_DIR/tf-rankings.js"
test -s "$ASSETS_DIR/tf-rankings.css"
node --check "$ASSETS_DIR/tf-rankings.js"
node --check "$ASSETS_DIR/tf-awards.js"
test -s "$ASSETS_DIR/tf-awards.css"
node --check "$ASSETS_DIR/js/tacticforge_match_engine.js"
