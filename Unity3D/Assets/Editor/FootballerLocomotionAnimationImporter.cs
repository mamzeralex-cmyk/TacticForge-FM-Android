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
    /// Imports CC0 locomotion clips against the KinemIQ reference Humanoid Avatar
    /// and creates one compact 1D speed blend tree for the footballer model.
    /// Root motion stays disabled: match physics remains the only source of translation.
    /// </summary>
    public static class FootballerLocomotionAnimationImporter
    {
        private const string SourceFolder =
            "Assets/Art/FootballerAnimations/Locomotion";
        private const string ControllerPath =
            "Assets/Resources/TF3D/FootballerLocomotion.controller";
        private const string SourceAvatarPath =
            SourceFolder + "/KinemIQ_Mannequin.fbx";

        // Клипы с этими словами не должны попадать в основной бег/ходьбу/idle.
        private static readonly string[] UnwantedTokens =
        {
            "back", "left", "right", "strafe", "jump", "turn", "start", "stop",
            "kick", "slide", "crouch"
        };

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
            if (!File.Exists(SourceAvatarPath))
                throw new FileNotFoundException(
                    "The KinemIQ reference Humanoid FBX is missing.", SourceAvatarPath);
            AssetDatabase.ImportAsset(SourceAvatarPath, ImportAssetOptions.ForceUpdate);
            ModelImporter referenceImporter =
                AssetImporter.GetAtPath(SourceAvatarPath) as ModelImporter;
            if (referenceImporter == null)
                throw new InvalidOperationException(
                    "Unity did not recognize KinemIQ_Mannequin.fbx as a ModelImporter.");
            referenceImporter.animationType = ModelImporterAnimationType.Human;
            referenceImporter.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            referenceImporter.optimizeGameObjects = false;
            referenceImporter.importAnimation = false;
            referenceImporter.importCameras = false;
            referenceImporter.importLights = false;
            referenceImporter.SaveAndReimport();
            Avatar sourceAvatar = AssetDatabase.LoadAllAssetsAtPath(SourceAvatarPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
            if (sourceAvatar == null)
                throw new InvalidOperationException(
                    "Unity could not create a valid Humanoid Avatar from KinemIQ_Mannequin.fbx.");
            string[] modelGuids = AssetDatabase.FindAssets("t:Model", new[] { SourceFolder });
            if (modelGuids.Length < 5)
                throw new InvalidOperationException(
                    "Expected the KinemIQ mannequin plus at least four locomotion FBX models; found " +
                    modelGuids.Length + ".");
            List<ClipCandidate> clips = new List<ClipCandidate>();
            foreach (string guid in modelGuids)
            {
                string path = AssetDatabase.GUIDToAssetPath(guid);
                if (string.Equals(path, SourceAvatarPath, StringComparison.OrdinalIgnoreCase))
                    continue;
                ModelImporter importer = AssetImporter.GetAtPath(path) as ModelImporter;
                if (importer == null)
                    throw new InvalidOperationException(
                        "Unity could not import animation FBX as a ModelImporter: " + path);
                importer.animationType = ModelImporterAnimationType.Human;
                importer.avatarSetup = ModelImporterAvatarSetup.CopyFromOther;
                importer.sourceAvatar = sourceAvatar;
                importer.importAnimation = true;
                importer.materialImportMode = ModelImporterMaterialImportMode.None;
                importer.importCameras = false;
                importer.importLights = false;
                // Сжатие кривых искажает позы ног и рук.
                importer.animationCompression = ModelImporterAnimationCompression.Off;
                ModelImporterClipAnimation[] importedClips =
                    importer.defaultClipAnimations;
                if (importedClips == null || importedClips.Length == 0)
                    throw new InvalidOperationException(
                        "KinemIQ animation FBX contains no discoverable animation takes: " +
                        path + "; importAnimation=" + importer.importAnimation +
                        "; avatarSetup=" + importer.avatarSetup + ".");
                for (int i = 0; i < importedClips.Length; i++)
                {
                    ModelImporterClipAnimation c = importedClips[i];
                    c.loopTime = true;
                    c.loopPose = true;
                    // Root Transform: Bake Into Pose. Игрока двигает только физика матча.
                    c.lockRootRotation = true;
                    c.lockRootHeightY = true;
                    c.lockRootPositionXZ = true;
                    c.keepOriginalOrientation = true;
                    c.keepOriginalPositionY = true;
                    c.keepOriginalPositionXZ = true;
                    importedClips[i] = c;
                }
                importer.clipAnimations = importedClips;
                importer.SaveAndReimport();
                AnimationClip[] assetClips = AssetDatabase
                    .LoadAllAssetsAtPath(path)
                    .OfType<AnimationClip>()
                    .Where(clip => clip != null &&
                        !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                    .ToArray();
                if (assetClips.Length == 0)
                    throw new InvalidOperationException(
                        "Unity reimported the animation FBX but produced no AnimationClip assets: " +
                        path + "; takeCount=" + importedClips.Length + ".");
                string fileName = Path.GetFileNameWithoutExtension(path);
                foreach (AnimationClip clip in assetClips)
                {
                    clips.Add(new ClipCandidate
                    {
                        Clip = clip,
                        SearchName = (fileName + " " + clip.name).ToLowerInvariant()
                    });
                }
                Debug.Log("[TF3D][ANIMATION_IMPORT] FBX=" + path +
                    "; takes=" + importedClips.Length +
                    "; clips=" + assetClips.Length +
                    "; sourceAvatar=" + sourceAvatar.name + ".");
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
            // Create the first state explicitly. A newly-created AnimatorController
            // has an empty state list, so indexing states[0] throws IndexOutOfRangeException.
            AnimatorState defaultState =
                controller.layers[0].stateMachine.AddState("Hybrid Locomotion");
            if (defaultState == null)
                throw new InvalidOperationException(
                    "Unity could not create the default Humanoid locomotion state.");
            defaultState.motion = locomotion;
            EditorUtility.SetDirty(locomotion);
            EditorUtility.SetDirty(controller);
            AssetDatabase.SaveAssets();
            Debug.Log("[TF3D][ANIMATION] Humanoid locomotion blend tree created. " +
                "Idle=" + idle.name + "; Walk=" + walk.name +
                "; Run=" + run.name + "; Sprint=" + sprint.name +
                "; sourceAvatar=" + sourceAvatar.name +
                "; root motion disabled; source clips=" + clips.Count + ".");
            return controller;
        }

        private static AnimationClip FindClip(
            List<ClipCandidate> clips, string token, string excludedToken = null)
        {
            Func<ClipCandidate, bool> matches = candidate =>
                candidate.SearchName.Contains(token) &&
                (string.IsNullOrEmpty(excludedToken) ||
                 !candidate.SearchName.Contains(excludedToken));

            // Сначала ищем «чистый» клип без back/left/right/jump и т.п., самое короткое имя.
            ClipCandidate match = clips
                .Where(candidate => matches(candidate) &&
                    !UnwantedTokens.Any(bad => candidate.SearchName.Contains(bad)))
                .OrderBy(candidate => candidate.SearchName.Length)
                .FirstOrDefault();

            // Если в паке других нет, берём любой подходящий, как раньше.
            if (match == null)
                match = clips.FirstOrDefault(matches);

            return match != null ? match.Clip : null;
        }
    }
}
