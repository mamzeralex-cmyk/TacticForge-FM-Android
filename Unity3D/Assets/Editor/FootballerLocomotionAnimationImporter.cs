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
    /// Imports CC0 locomotion clips as Humanoid and builds one compact 1D speed
    /// blend tree. Root motion is baked into pose: match physics remains the only
    /// source of player translation.
    /// </summary>
    public static class FootballerLocomotionAnimationImporter
    {
        private const string SourceFolder = "Assets/Art/FootballerAnimations/Locomotion";
        private const string ResourcesFolder = "Assets/Resources";
        private const string ControllerFolder = "Assets/Resources/TF3D";
        private const string ControllerPath = "Assets/Resources/TF3D/FootballerLocomotion.controller";
        private const string SpeedParameter = "MoveSpeed";

        // Должны совпадать с тем, как код матча считает нормализованный MoveSpeed (0..1).
        private const float WalkThreshold = 0.22f;
        private const float RunThreshold = 0.62f;
        private const float SprintThreshold = 1.00f;

        private static readonly string[] GenericClipNames =
            { "mixamo.com", "take 001", "default take", "armature|", "animation" };

        private static readonly string[] CommonExcluded =
        {
            "back", "left", "right", "strafe", "jump", "turn", "start", "stop",
            "crouch", "injured", "tpose", "t-pose", "t_pose", "kick", "slide"
        };

        private sealed class ClipCandidate
        {
            public AnimationClip Clip;
            public string Key; // имя, по которому ищем (в нижнем регистре)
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

            List<string> modelPaths = modelGuids
                .Select(AssetDatabase.GUIDToAssetPath)
                .Distinct()
                .ToList();

            // 1. Настройка импортёров
            foreach (string path in modelPaths)
                ConfigureImporter(path, targetAvatar);

            Debug.Log("[TF3D][ANIMATION] Locomotion clips retargeted to avatar " +
                targetAvatar.name + " (humanScale=" +
                targetAvatar.humanScale.ToString("F3") + ").");

            // 2. Сбор клипов
            List<ClipCandidate> clips = new List<ClipCandidate>();
            foreach (string path in modelPaths)
            {
                string fileName = Path.GetFileNameWithoutExtension(path);
                AnimationClip[] assetClips = AssetDatabase
                    .LoadAllAssetsAtPath(path)
                    .OfType<AnimationClip>()
                    .Where(c => c != null &&
                                !c.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase) &&
                                c.length > 0.2f)
                    .ToArray();

                foreach (AnimationClip clip in assetClips)
                {
                    string key = IsGenericName(clip.name) ? fileName : clip.name;
                    clips.Add(new ClipCandidate { Clip = clip, Key = key.ToLowerInvariant() });
                }
            }

            // 3. Выбор клипов
            AnimationClip idle = FindClip(clips, new[] { "idle" }) ??
                                 FindClip(clips, new[] { "stand" });
            AnimationClip walk = FindClip(clips, new[] { "walk" });
            AnimationClip sprint = FindClip(clips, new[] { "sprint" }) ??
                                   FindClip(clips, new[] { "fast run" });
            AnimationClip run = FindClip(clips, new[] { "run" }, new[] { "sprint", "fast" }) ??
                                FindClip(clips, new[] { "jog" }) ??
                                sprint;

            if (idle == null || run == null)
            {
                string discovered = string.Join(", ",
                    clips.Select(c => c.Key).Distinct().Take(30).ToArray());
                throw new InvalidOperationException(
                    "CC0 locomotion pack must contain Idle and Run clips. Discovered: " + discovered);
            }

            if (walk == null) walk = run;
            if (sprint == null) sprint = run;

            // 4. Контроллер (GUID сохраняется)
            EnsureFolder(ResourcesFolder, ControllerFolder);

            AnimatorController controller =
                AssetDatabase.LoadAssetAtPath<AnimatorController>(ControllerPath);
            if (controller == null)
                controller = AnimatorController.CreateAnimatorControllerAtPath(ControllerPath);
            else
                ResetController(controller);

            controller.AddParameter(SpeedParameter, AnimatorControllerParameterType.Float);

            BlendTree locomotion = new BlendTree
            {
                name = "TF Humanoid Locomotion",
                blendType = BlendTreeType.Simple1D,
                blendParameter = SpeedParameter,
                useAutomaticThresholds = false
            };
            locomotion.AddChild(idle, 0.00f);
            locomotion.AddChild(walk, WalkThreshold);
            locomotion.AddChild(run, RunThreshold);
            locomotion.AddChild(sprint, SprintThreshold);

            AssetDatabase.AddObjectToAsset(locomotion, controller);

            AnimatorStateMachine stateMachine = controller.layers[0].stateMachine;
            AnimatorState state = stateMachine.AddState("Hybrid Locomotion");
            state.motion = locomotion;
            state.writeDefaultValues = true;
            stateMachine.defaultState = state;

            EditorUtility.SetDirty(locomotion);
            EditorUtility.SetDirty(controller);
            AssetDatabase.SaveAssets();

            Debug.Log("[TF3D][ANIMATION] Humanoid locomotion blend tree created. " +
                      "Idle=" + idle.name + "; Walk=" + walk.name +
                      "; Run=" + run.name + "; Sprint=" + sprint.name +
                      "; root baked into pose; source clips=" + clips.Count + ".");
            return controller;
        }

        private static void ConfigureImporter(string path, Avatar targetAvatar)
        {
            if (targetAvatar == null || !targetAvatar.isValid || !targetAvatar.isHuman)
                throw new InvalidOperationException(
                    "A valid footballer Humanoid Avatar is required for locomotion retargeting.");

            ModelImporter importer = AssetImporter.GetAtPath(path) as ModelImporter;
            if (importer == null)
                return;

            importer.animationType = ModelImporterAnimationType.Human;
            // Ретаргет именно на аватар футболиста. Раньше каждый FBX импортировался
            // со своим CreateFromThisModel-аватаром: у клипов разные пропорции костей
            // и humanScale, поэтому при переносе на модель футболиста ноги парили или
            // проваливались под поле, а таз/колени деформировались.
            importer.avatarSetup = ModelImporterAvatarSetup.CopyFromOther;
            importer.sourceAvatar = targetAvatar;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importMaterials = false;
            importer.importCameras = false;
            importer.importLights = false;

            // Без этого ноги дёргаются из-за reduce keyframes.
            importer.animationCompression = ModelImporterAnimationCompression.Off;
            importer.resampleCurves = true;

            ModelImporterClipAnimation[] clipAnimations = importer.defaultClipAnimations;
            for (int i = 0; i < clipAnimations.Length; i++)
            {
                ModelImporterClipAnimation c = clipAnimations[i];
                c.loopTime = true;
                c.loopPose = true;

                // Bake Into Pose: персонажа двигает только физика матча.
                c.lockRootRotation = true;
                c.lockRootHeightY = true;
                c.lockRootPositionXZ = true;
                c.keepOriginalOrientation = true;
                c.keepOriginalPositionY = true;
                c.keepOriginalPositionXZ = true;

                clipAnimations[i] = c;
            }
            importer.clipAnimations = clipAnimations;
            importer.SaveAndReimport();
        }

        private static void ResetController(AnimatorController controller)
        {
            foreach (AnimatorControllerParameter p in controller.parameters)
                controller.RemoveParameter(p);

            AnimatorStateMachine sm = controller.layers[0].stateMachine;
            foreach (ChildAnimatorState s in sm.states)
                sm.RemoveState(s.state);

            foreach (UnityEngine.Object obj in AssetDatabase.LoadAllAssetsAtPath(ControllerPath))
            {
                if (obj is BlendTree)
                {
                    AssetDatabase.RemoveObjectFromAsset(obj);
                    UnityEngine.Object.DestroyImmediate(obj, true);
                }
            }
        }

        private static void EnsureFolder(string parent, string full)
        {
            if (!AssetDatabase.IsValidFolder(parent))
                AssetDatabase.CreateFolder("Assets", "Resources");
            if (!AssetDatabase.IsValidFolder(full))
                AssetDatabase.CreateFolder(parent, Path.GetFileName(full));
        }

        private static bool IsGenericName(string name)
        {
            string n = name.ToLowerInvariant();
            return GenericClipNames.Any(g => n.Contains(g));
        }

        private static AnimationClip FindClip(
            List<ClipCandidate> clips, string[] tokens, string[] extraExcluded = null)
        {
            return clips
                .Where(c => tokens.Any(t => c.Key.Contains(t)) &&
                            !CommonExcluded.Any(e => c.Key.Contains(e)) &&
                            (extraExcluded == null || !extraExcluded.Any(e => c.Key.Contains(e))))
                .OrderBy(c => c.Key.Length) // самое простое имя: "Run", а не "Run_Forward_Fast"
                .Select(c => c.Clip)
                .FirstOrDefault();
        }
    }
}
