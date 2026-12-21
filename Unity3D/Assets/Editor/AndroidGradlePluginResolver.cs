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
    /// Maven repository and enforces landscape on the actual launcher activity.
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

            PatchAndroidGradlePluginResolution(gradleRoot);
            EnforceLandscapeOnGeneratedManifests(gradleRoot);
        }

        private static void PatchAndroidGradlePluginResolution(DirectoryInfo gradleRoot)
        {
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
        }

        private static void EnforceLandscapeOnGeneratedManifests(DirectoryInfo gradleRoot)
        {
            string[] manifests = Directory.GetFiles(
                gradleRoot.FullName, "AndroidManifest.xml", SearchOption.AllDirectories);

            if (manifests.Length == 0)
                throw new InvalidOperationException(
                    "No generated AndroidManifest.xml files were found; landscape lock was not applied.");

            int launcherActivities = 0;
            int unityPlayerActivities = 0;
            int patchedManifestCount = 0;

            foreach (string manifestPath in manifests)
            {
                string source = File.ReadAllText(manifestPath);
                int launcherInFile;
                int unityInFile;
                string updated = PatchActivityDeclarations(
                    source, out launcherInFile, out unityInFile);

                launcherActivities += launcherInFile;
                unityPlayerActivities += unityInFile;

                if (!String.Equals(source, updated, StringComparison.Ordinal))
                {
                    File.WriteAllText(manifestPath, updated);
                    patchedManifestCount++;
                    Debug.Log("[TF3D] Applied landscape orientation in manifest: " + manifestPath);
                }
            }

            // Do not accept a build merely because a library manifest contains a
            // Unity activity. The app's real MAIN/LAUNCHER activity must be locked.
            if (launcherActivities == 0)
                throw new InvalidOperationException(
                    "Could not find and lock the MAIN/LAUNCHER activity in generated Android manifests. " +
                    "Refusing to produce a portrait or rotated APK.");

            Debug.Log("[TF3D] Landscape enforcement verified: launcher activities=" +
                launcherActivities + ", Unity player activities=" + unityPlayerActivities +
                ", manifests changed=" + patchedManifestCount + ".");
        }

        private static string PatchActivityDeclarations(
            string source, out int launcherActivities, out int unityPlayerActivities)
        {
            launcherActivities = 0;
            unityPlayerActivities = 0;

            Regex activityBlock = new Regex(
                "<activity\\b[^>]*(?:/>|>.*?</activity\\s*>)",
                RegexOptions.Singleline | RegexOptions.IgnoreCase);

            Regex activityName = new Regex(
                "android:name\\s*=\\s*[\"'](?<name>[^\"']+)[\"']",
                RegexOptions.IgnoreCase);

            Regex orientationAttribute = new Regex(
                "android:screenOrientation\\s*=\\s*[\"'][^\"']*[\"']",
                RegexOptions.IgnoreCase);

            return activityBlock.Replace(source, delegate (Match match)
            {
                string block = match.Value;
                int tagEnd = block.IndexOf('>');
                if (tagEnd < 0)
                    return block;

                tagEnd++;
                string openingTag = block.Substring(0, tagEnd);
                string body = block.Substring(tagEnd);

                Match name = activityName.Match(openingTag);
                string className = name.Success ? name.Groups["name"].Value : String.Empty;

                bool isUnityPlayerActivity =
                    className.IndexOf("UnityPlayerActivity", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    className.IndexOf("UnityPlayerGameActivity", StringComparison.OrdinalIgnoreCase) >= 0;

                bool isLauncherActivity =
                    body.IndexOf("android.intent.action.MAIN", StringComparison.OrdinalIgnoreCase) >= 0 &&
                    body.IndexOf("android.intent.category.LAUNCHER", StringComparison.OrdinalIgnoreCase) >= 0;

                if (!isUnityPlayerActivity && !isLauncherActivity)
                    return block;

                if (isUnityPlayerActivity)
                    unityPlayerActivities++;
                if (isLauncherActivity)
                    launcherActivities++;

                if (orientationAttribute.IsMatch(openingTag))
                {
                    openingTag = orientationAttribute.Replace(
                        openingTag, "android:screenOrientation=\"landscape\"", 1);
                }
                else
                {
                    int insertAt = openingTag.LastIndexOf("/>", StringComparison.Ordinal);
                    if (insertAt < 0)
                        insertAt = openingTag.LastIndexOf('>');
                    if (insertAt < 0)
                        throw new InvalidOperationException(
                            "Could not insert landscape orientation into activity: " + className);

                    openingTag = openingTag.Insert(
                        insertAt, " android:screenOrientation=\"landscape\"");
                }

                return openingTag + body;
            });
        }
    }
}