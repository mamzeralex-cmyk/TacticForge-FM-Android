using System;
using System.IO;
using System.Text.RegularExpressions;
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

            bool hasAndroidPluginResolution =
                settings.IndexOf("useModule(\"com.android.tools.build:gradle:", StringComparison.Ordinal) >= 0;

            string resolutionStrategy =
                "\n    resolutionStrategy {\n" +
                "        eachPlugin {\n" +
                "            if (requested.id.id == 'com.android.application' || requested.id.id == 'com.android.library') {\n" +
                "                useModule(\"com.android.tools.build:gradle:${requested.version}\")\n" +
                "            }\n" +
                "        }\n" +
                "    }\n";

            if (!hasAndroidPluginResolution)
            {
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
            else
            {
                Debug.Log("[TF3D] Android Gradle plugin module resolution was already configured.");
            }

            // Make the final merged Android app launch in landscape. PlayerSettings and
            // Screen.orientation are also configured, but the manifest is the OS-level lock.
            int landscapeActivities = 0;
            string[] manifests =
            {
                Path.Combine(gradleRoot.FullName, "launcher", "src", "main", "AndroidManifest.xml"),
                Path.Combine(gradleRoot.FullName, "unityLibrary", "src", "main", "AndroidManifest.xml")
            };

            foreach (string manifestPath in manifests)
                landscapeActivities += ForceUnityActivityLandscape(manifestPath);

            if (landscapeActivities == 0)
                throw new InvalidOperationException(
                    "Could not find UnityPlayerActivity in generated Android manifests; landscape lock was not applied.");

            Debug.Log("[TF3D] Forced " + landscapeActivities +
                " Unity Android activity declaration(s) to landscape.");
        }

        private static int ForceUnityActivityLandscape(string manifestPath)
        {
            if (!File.Exists(manifestPath))
                return 0;

            string source = File.ReadAllText(manifestPath);
            int matchedActivities = 0;
            Regex activityTag = new Regex("<activity\\b[^>]*>", RegexOptions.Singleline);
            Regex activityName = new Regex("android:name\\s*=\\s*[\"'](?<name>[^\"']+)[\"']");
            Regex orientationAttribute = new Regex("android:screenOrientation\\s*=\\s*[\"'][^\"']*[\"']");

            string updated = activityTag.Replace(source, delegate (Match match)
            {
                string tag = match.Value;
                Match name = activityName.Match(tag);
                if (!name.Success)
                    return tag;

                string className = name.Groups["name"].Value;
                if (className.IndexOf("UnityPlayerActivity", StringComparison.Ordinal) < 0 &&
                    className.IndexOf("UnityPlayerGameActivity", StringComparison.Ordinal) < 0)
                    return tag;

                matchedActivities++;
                if (orientationAttribute.IsMatch(tag))
                    return orientationAttribute.Replace(tag, "android:screenOrientation=\"landscape\"", 1);

                int close = tag.LastIndexOf('>');
                return close >= 0
                    ? tag.Insert(close, " android:screenOrientation=\"landscape\"")
                    : tag;
            });

            if (updated != source)
                File.WriteAllText(manifestPath, updated);

            return matchedActivities;
        }
    }
}
