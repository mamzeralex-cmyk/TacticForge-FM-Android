using System;
using System.IO;
using UnityEditor;
using UnityEditor.Android;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Maps Android Gradle plugin IDs to the canonical AGP module in Google's
    /// Maven repository before Gradle resolves plugin marker artifacts.
    /// </summary>
    public sealed class AndroidGradlePluginResolver : IPostGenerateGradleAndroidProject
    {
        public int callbackOrder { get { return 0; } }

        public void OnPostGenerateGradleAndroidProject(string path)
        {
            DirectoryInfo moduleDirectory = new DirectoryInfo(path);
            DirectoryInfo gradleRoot = moduleDirectory.Parent;
            if (gradleRoot == null)
                throw new InvalidOperationException("Could not locate generated Gradle project root from: " + path);

            string settingsPath = Path.Combine(gradleRoot.FullName, "settings.gradle");
            if (!File.Exists(settingsPath))
                throw new InvalidOperationException("Generated settings.gradle was not found: " + settingsPath);

            string settings = File.ReadAllText(settingsPath);
            const string pluginManagementHeader = "pluginManagement {";

            if (settings.IndexOf("useModule(\"com.android.tools.build:gradle:", StringComparison.Ordinal) >= 0)
            {
                Debug.Log("[TF3D] Android Gradle plugin module resolution is already configured.");
                return;
            }

            string resolutionStrategy =
                "\n    resolutionStrategy {\n" +
                "        eachPlugin {\n" +
                "            if (requested.id.id == 'com.android.application' || requested.id.id == 'com.android.library') {\n" +
                "                useModule(\"com.android.tools.build:gradle:${requested.version}\")\n" +
                "            }\n" +
                "        }\n" +
                "    }\n";

            int headerIndex = settings.IndexOf(pluginManagementHeader, StringComparison.Ordinal);
            if (headerIndex >= 0)
            {
                int insertIndex = headerIndex + pluginManagementHeader.Length;
                settings = settings.Insert(insertIndex, resolutionStrategy);
            }
            else
            {
                string pluginManagement =
                    "pluginManagement {\n" +
                    "    repositories {\n" +
                    "        google()\n" +
                    "        mavenCentral()\n" +
                    "        gradlePluginPortal()\n" +
                    "    }" +
                    resolutionStrategy +
                    "}\n\n";
                settings = pluginManagement + settings;
            }

            File.WriteAllText(settingsPath, settings);
            Debug.Log("[TF3D] Patched generated settings.gradle to resolve Android Gradle plugins from Google's AGP module.");
        }
    }
}
