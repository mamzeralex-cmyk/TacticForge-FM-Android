using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Imports CC0 locomotion clips onto the existing footballer Humanoid Avatar
    /// and creates one compact 1D speed blend tree. Root motion stays disabled:
    /// match physics remains the only source of player translation.
    /// </summary>
    public static class FootballerLocomotionAnimationImporter
    {
        private const string SourceFolder =
            "Assets/Art/FootballerAnimations/Locomotion";
        private const string ControllerPath =
            "Assets/Resources/TF3D/FootballerLocomotion.controller";

        private sealed class ClipCandidate
        {
            public AnimationClip Clip;
            public string SearchName;
        }

        public static RuntimeAnimatorController Prepare(Avatar targetAvatar)
        {
            if (targetAvatar == null || !targetAvatar.isValid || !targetAvatar.isHuman)
                throw new InvalidOperationException(
                    "A valid footballer Humanoid Avatar is required for locomotion retargeting.");

            string[] modelGuids = AssetDatabase.FindAssets("t:Model", new[] { SourceFolder });
            if (modelGuids.Length == 0)
                throw new FileNotFoundException(
                    "No CC0 locomotion FBX files were found in " + SourceFolder);

            List<ClipCandidate> clips = new List<ClipCandidate>();
            foreach (string guid in modelGuids)
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                ModelImporter importer = AssetImporter.GetAtPath(path) as ModelImporter;
                if (importer == null)
                    continue;

                importer.animationType = ModelImporterAnimationType.Human;
                importer.avatarSetup = ModelImporterAvatarSetup.CopyFromOther;
                importer.sourceAvatar = targetAvatar;
                importer.importAnimation = true;
                importer.importMaterials = false;
                importer.importCameras = false;
                importer.importLights = false;

                ModelImporterClipAnimation[] importedClips =
                    importer.defaultClipAnimations;
                for (int i = 0; i < importedClips.Length; i++)
                    importedClips[i].loopTime = true;
                importer.clipAnimations = importedClips;
                importer.SaveAndReimport();

                AnimationClip[] assetClips = AssetDatabase
                    .LoadAllAssetsAtPath(path)
                    .OfType<AnimationClip>()
                    .Where(clip => clip != null &&
                        !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                    .ToArray();

                string fileName = Path.GetFileNameWithoutExtension(path);
                foreach (AnimationClip clip in assetClips)
                {
                    clips.Add(new ClipCandidate
                    {
                        Clip = clip,
                        SearchName = (fileName + " " + clip.name).ToLowerInvariant()
                    });
                }
            }

            AnimationClip idle = FindClip(clips, "idle") ?? FindClip(clips, "stand");
            AnimationClip walk = FindClip(clips, "walk");
            AnimationClip sprint = FindClip(clips, "sprint") ?? FindClip(clips, "fast run");
            AnimationClip run = FindClip(clips, "run", "sprint") ??
                FindClip(clips, "jog") ?? sprint;

            if (idle == null || run == null)
            {
                string discovered = string.Join(", ",
                    clips.Select(candidate => candidate.SearchName).Distinct().Take(30).ToArray());
                throw new InvalidOperationException(
                    "CC0 locomotion pack must contain Idle and Run clips. Discovered: " + discovered);
            }

            if (walk == null)
                walk = run;
            if (sprint == null)
                sprint = run;

            Directory.CreateDirectory("Assets/Resources/TF3D");
            if (File.Exists(ControllerPath))
                AssetDatabase.DeleteAsset(ControllerPath);

            AnimatorController controller =
                AnimatorController.CreateAnimatorControllerAtPath(ControllerPath);
            controller.AddParameter("MoveSpeed", AnimatorControllerParameterType.Float);

            BlendTree locomotion = new BlendTree
            {
                name = "TF Humanoid Locomotion",
                blendType = BlendTreeType.Simple1D,
                blendParameter = "MoveSpeed",
                useAutomaticThresholds = false
            };
            locomotion.AddChild(idle, 0.00f);
            locomotion.AddChild(walk, 0.22f);
            locomotion.AddChild(run, 0.62f);
            locomotion.AddChild(sprint, 1.00f);
            AssetDatabase.AddObjectToAsset(locomotion, controller);

            AnimatorState defaultState =
                controller.layers[0].stateMachine.states[0].state;
            defaultState.name = "Hybrid Locomotion";
            defaultState.motion = locomotion;

            AssetDatabase.SaveAssets();
            AssetDatabase.ImportAsset(ControllerPath, ImportAssetOptions.ForceUpdate);

            Debug.Log("[TF3D][ANIMATION] Humanoid locomotion blend tree created. " +
                "Idle=" + idle.name + "; Walk=" + walk.name +
                "; Run=" + run.name + "; Sprint=" + sprint.name +
                "; root motion disabled; source clips=" + clips.Count + ".");

            return controller;
        }

        private static AnimationClip FindClip(
            List<ClipCandidate> clips, string token, string excludedToken = null)
        {
            ClipCandidate match = clips.FirstOrDefault(candidate =>
                candidate.SearchName.Contains(token) &&
                (string.IsNullOrEmpty(excludedToken) ||
                 !candidate.SearchName.Contains(excludedToken)));
            return match != null ? match.Clip : null;
        }
    }
}
