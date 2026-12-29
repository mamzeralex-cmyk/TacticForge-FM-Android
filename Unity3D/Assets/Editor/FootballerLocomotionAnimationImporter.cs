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
    /// Imports CC0 locomotion clips against Humanoid reference Avatars
    /// and creates one compact 1D speed blend tree for the footballer model.
    /// Idle/walk come from the KinemIQ pack. The main controller keeps the
    /// KinemIQ jog/sprint clips for every player; a separate KayKit controller
    /// (PrepareKayKit) binds the Rig_Medium Running_A/Running_B clips, which
    /// measured better on the Sports_Male_02 comparison skeleton in
    /// diagnostics/locomotion-comparison (foot contact, stance slide, knee
    /// amplitude and step length; see comparison.csv there), and is assigned
    /// only to the single selected comparison player.
    /// Root motion stays disabled: match physics remains the only source of translation.
    /// </summary>
    public static class FootballerLocomotionAnimationImporter
    {
        private const string SourceFolder =
            "Assets/Art/FootballerAnimations/Locomotion";
        private const string ControllerPath =
            "Assets/Resources/TF3D/FootballerLocomotion.controller";
        private const string KayKitControllerPath =
            "Assets/Resources/TF3D/FootballerLocomotionKayKit.controller";
        private const string SourceAvatarPath =
            SourceFolder + "/KinemIQ_Mannequin.fbx";
        private const string KayKitModelPath =
            "Assets/Art/KayKitMovement/Rig_Medium_MovementBasic.fbx";
        // Generated copy of the same FBX used only as the Humanoid source
        // avatar (avoids a self-referencing CopyFromOther avatar setup).
        private const string KayKitRigPath =
            "Assets/Art/KayKitMovement/Rig_Medium_Rig.fbx";

        private sealed class ClipCandidate
        {
            public AnimationClip Clip;
            public string FileName;
        }

        public static RuntimeAnimatorController Prepare(Avatar targetAvatar)
        {
            return PrepareInternal(targetAvatar, false, ControllerPath);
        }

        public static RuntimeAnimatorController PrepareKayKit(Avatar targetAvatar)
        {
            return PrepareInternal(targetAvatar, true, KayKitControllerPath);
        }

        private static RuntimeAnimatorController PrepareInternal(
            Avatar targetAvatar, bool useKayKitRunClips, string controllerPath)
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

                ModelImporterClipAnimation[] importedClips =
                    importer.defaultClipAnimations;
                if (importedClips == null || importedClips.Length == 0)
                    throw new InvalidOperationException(
                        "KinemIQ animation FBX contains no discoverable animation takes: " +
                        path + "; importAnimation=" + importer.importAnimation +
                        "; avatarSetup=" + importer.avatarSetup + ".");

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
                        FileName = fileName
                    });
                }

                Debug.Log("[TF3D][ANIMATION_IMPORT] FBX=" + path +
                    "; takes=" + importedClips.Length +
                    "; clips=" + assetClips.Length +
                    "; sourceAvatar=" + sourceAvatar.name + ".");
            }

            // Exact clip names only. Substring matching previously selected
            // stylized poses (Idle_arms_folded_waiting, Walk_carrying) because
            // FirstOrDefault follows FindAssets order, not intent. A missing
            // required clip must fail the build instead of silently shipping
            // the wrong pose (BuildAndroid exits 1 on this exception).
            AnimationClip idle = FindExactClip(clips, "Idle_relaxed");
            AnimationClip walk = FindExactClip(clips, "Walk_forwards");

            // Run/sprint slots: KayKit Rig_Medium clips (selected comparison
            // player only) imported against the KayKit rig's own Humanoid
            // Avatar - the same setup the measurement scenario validated in
            // the editor - or the KinemIQ clips for the main controller.
            List<ClipCandidate> kaykitClips = new List<ClipCandidate>();
            AnimationClip run;
            AnimationClip sprint;
            if (useKayKitRunClips)
            {
                PrepareKayKitAvatar();
                AnimationClip[] kaykitAssets = AssetDatabase
                    .LoadAllAssetsAtPath(KayKitModelPath)
                    .OfType<AnimationClip>()
                    .Where(clip => clip != null &&
                        !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                    .ToArray();
                string kaykitFileName = Path.GetFileNameWithoutExtension(KayKitModelPath);
                foreach (AnimationClip clip in kaykitAssets)
                {
                    kaykitClips.Add(new ClipCandidate
                    {
                        Clip = clip,
                        FileName = kaykitFileName
                    });
                }

                run = FindExactClip(kaykitClips, "Running_A");
                sprint = FindExactClip(kaykitClips, "Running_B");
            }
            else
            {
                run = FindExactClip(clips, "Run_jog_forwards");
                sprint = FindExactClip(clips, "Run_sprint");
            }

            if (idle == null || walk == null || run == null || sprint == null)
            {
                string[] missing = new[]
                {
                    idle == null ? "Idle_relaxed" : null,
                    walk == null ? "Walk_forwards" : null,
                    run == null ? (useKayKitRunClips ? "Running_A" : "Run_jog_forwards") : null,
                    sprint == null ? (useKayKitRunClips ? "Running_B" : "Run_sprint") : null
                }.Where(name => name != null).ToArray();
                string discovered = string.Join(", ",
                    clips.Concat(kaykitClips)
                        .Select(candidate => candidate.Clip.name).Distinct().Take(40).ToArray());
                throw new InvalidOperationException(
                    "CC0 locomotion pack is missing required exact clips: " +
                    string.Join(", ", missing) +
                    ". Refusing to substitute stylized poses. Discovered clips: " + discovered);
            }

            Directory.CreateDirectory("Assets/Resources/TF3D");
            if (File.Exists(controllerPath))
                AssetDatabase.DeleteAsset(controllerPath);

            AnimatorController controller =
                AnimatorController.CreateAnimatorControllerAtPath(controllerPath);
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

            AssetDatabase.SaveAssets();

            Debug.Log("[TF3D][ANIMATION] Humanoid locomotion blend tree created. " +
                "Idle=" + idle.name + "; Walk=" + walk.name +
                "; Run=" + run.name + "; Sprint=" + sprint.name +
                "; sourceAvatar=" + sourceAvatar.name +
                "; root motion disabled; source clips=" + clips.Count +
                "; KayKit clips=" + kaykitClips.Count + ".");

            return controller;
        }

        private static Avatar PrepareKayKitAvatar()
        {
            if (!File.Exists(KayKitModelPath))
                throw new FileNotFoundException(
                    "The KayKit Rig_Medium Movement Basic FBX is missing.", KayKitModelPath);

            if (!File.Exists(KayKitRigPath))
                File.Copy(KayKitModelPath, KayKitRigPath);

            AssetDatabase.ImportAsset(KayKitRigPath, ImportAssetOptions.ForceUpdate);
            ModelImporter rigImporter =
                AssetImporter.GetAtPath(KayKitRigPath) as ModelImporter;
            if (rigImporter == null)
                throw new InvalidOperationException(
                    "Unity did not recognize the KayKit rig FBX as a ModelImporter.");

            rigImporter.animationType = ModelImporterAnimationType.Human;
            rigImporter.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            rigImporter.optimizeGameObjects = false;
            rigImporter.importAnimation = false;
            rigImporter.importBlendShapes = false;
            rigImporter.importCameras = false;
            rigImporter.importLights = false;
            rigImporter.materialImportMode = ModelImporterMaterialImportMode.None;
            rigImporter.meshCompression = ModelImporterMeshCompression.Off;
            rigImporter.SaveAndReimport();

            Avatar avatar = AssetDatabase.LoadAllAssetsAtPath(KayKitRigPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
            if (avatar == null)
            {
                GameObject model =
                    AssetDatabase.LoadAssetAtPath<GameObject>(KayKitRigPath);
                Animator animator = model != null
                    ? model.GetComponentInChildren<Animator>(true) : null;
                if (animator != null)
                    avatar = animator.avatar;
            }
            if (avatar == null || !avatar.isValid || !avatar.isHuman)
                throw new InvalidOperationException(
                    "Unity could not create a valid Humanoid Avatar from the KayKit Rig_Medium FBX.");

            AssetDatabase.ImportAsset(KayKitModelPath, ImportAssetOptions.ForceUpdate);
            ModelImporter importer =
                AssetImporter.GetAtPath(KayKitModelPath) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException(
                    "Unity did not recognize the KayKit FBX as a ModelImporter.");

            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CopyFromOther;
            importer.sourceAvatar = avatar;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importBlendShapes = false;
            importer.importCameras = false;
            importer.importLights = false;
            importer.materialImportMode = ModelImporterMaterialImportMode.None;
            importer.meshCompression = ModelImporterMeshCompression.Off;
            ModelImporterClipAnimation[] clipAnimations = importer.defaultClipAnimations;
            if (clipAnimations != null)
            {
                for (int i = 0; i < clipAnimations.Length; i++)
                    clipAnimations[i].loopTime = true;
                importer.clipAnimations = clipAnimations;
            }
            importer.SaveAndReimport();

            Debug.Log("[TF3D][ANIMATION_IMPORT] KayKit Rig_Medium avatar prepared: " +
                avatar.name + ".");
            return avatar;
        }

        private static AnimationClip FindExactClip(
            List<ClipCandidate> clips, string exactName)
        {
            ClipCandidate match = clips.FirstOrDefault(candidate =>
                string.Equals(candidate.Clip.name, exactName,
                    StringComparison.OrdinalIgnoreCase) ||
                string.Equals(candidate.FileName, exactName,
                    StringComparison.OrdinalIgnoreCase));
            return match != null ? match.Clip : null;
        }
    }
}
