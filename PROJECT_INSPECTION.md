# TacticForge Project Inspection

## Project files
extracted/tfandroid/.github/workflows/build-apk.yml
extracted/tfandroid/README.md
extracted/tfandroid/app/build.gradle.kts
extracted/tfandroid/app/src/main/AndroidManifest.xml
extracted/tfandroid/app/src/main/assets/index.html
extracted/tfandroid/app/src/main/java/com/mamzerov/tacticforge/MainActivity.kt
extracted/tfandroid/build.gradle.kts
extracted/tfandroid/gradle.properties
extracted/tfandroid/settings.gradle.kts

## Android source files
extracted/tfandroid/app/build.gradle.kts
extracted/tfandroid/app/src/main/AndroidManifest.xml
extracted/tfandroid/app/src/main/java/com/mamzerov/tacticforge/MainActivity.kt
extracted/tfandroid/build.gradle.kts
extracted/tfandroid/settings.gradle.kts

## Source contents

===== extracted/tfandroid/app/src/main/AndroidManifest.xml =====
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:allowBackup="true"
        android:label="TacticForge FM"
        android:theme="@android:style/Theme.Material.NoActionBar"
        android:usesCleartextTraffic="false">
        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|keyboardHidden"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>

===== extracted/tfandroid/app/src/main/java/com/mamzerov/tacticforge/MainActivity.kt =====
package com.mamzerov.tacticforge

import android.app.Activity
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
    private lateinit var webView: WebView

    @Suppress("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        webView = WebView(this)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.allowFileAccess = true
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = WebViewClient()
        setContentView(webView)
        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
