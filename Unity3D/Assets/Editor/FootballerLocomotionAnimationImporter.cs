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
    /// Imports the committed CC0 Quaternius locomotion clips (Idle / Walk /
    /// Run from the same "Smooth Male Casual" pack as the footballer model,
    /// retargeted onto the shipped rig's bone names). Each clip creates its
    /// own Humanoid Avatar from its identical bone names and the Animator
    /// retargets between avatars at runtime; FootballerPrototypeAssetImporter
    /// still validates the footballer model's Avatar first.
    ///
    /// The clips are treadmill (in-place) cycles authored on this exact
    /// skeleton, so no foreign reference mannequin is involved. Their
    /// authored stance speeds were measured with Blender FK on the shipped
    /// rig (1.80 m): Walk 1.236 m/s, Run 3.642 m/s at natural playback.
    /// Blend thresholds are those speeds divided by the controller's
    /// LocomotionReferenceSpeed (5.5 m/s); PrototypeFootballerAgent scales
    /// Animator playback so the stance foot tracks ground speed at any
    /// velocity. Root motion stays disabled: match physics is the only
    /// source of translation.
    /// </summary>
    public static class FootballerLocomotionAnimationImporter
    {
        private const string SourceFolder =
            "Assets/Art/FootballerAnimations/Locomotion";
        private const string ControllerPath =
            "Assets/Resources/TF3D/FootballerLocomotion.controller";

        private const string IdleClipPath = SourceFolder + "/TF_Locomotion_Idle.fbx";
        private const string WalkClipPath = SourceFolder + "/TF_Locomotion_Walk.fbx";
        private const string RunClipPath = SourceFolder + "/TF_Locomotion_Run.fbx";

        // Must match PrototypeFootballerAgent's authored-speed constants.
        private const float LocomotionReferenceSpeed = 5.5f;
        private const float WalkAuthoredStanceSpeed = 1.236f;
        private const float RunAuthoredStanceSpeed = 3.642f;

        // Fraction of the Run cycle to rotate at import so its foot contacts
        // coincide with Walk's at the same normalized times. Measured offline
        // by FK-sampling the committed FBX: Walk left strike at normalized
        // 0.269 (ankle) / 0.294 (toe), Run left strike at 0.688 (both); the
        // mean shift 0.594 aligns all four strikes with <= 0.013 cycle
        // residual. Unity Blend Trees require contacts at the same normalized
        // times (Manual, Animation Blend Trees); unrotated, the ~50/50
        // Walk+Run blend averages poses ~0.42 cycle apart and the feet
        // cross/fold mid-blend.
        private const float RunCyclePhaseShift = 0.594f;

        public static RuntimeAnimatorController Prepare(Avatar targetAvatar)
        {
            if (targetAvatar == null || !targetAvatar.isValid || !targetAvatar.isHuman)
                throw new InvalidOperationException(
                    "A valid footballer Humanoid Avatar is required for locomotion retargeting.");

            AnimationClip idle = ImportClip(IdleClipPath);
            AnimationClip walk = ImportClip(WalkClipPath);
            AnimationClip run = ImportClip(RunClipPath);
            RotateClipPhase(run, RunCyclePhaseShift);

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
            locomotion.AddChild(walk, WalkAuthoredStanceSpeed / LocomotionReferenceSpeed);
            locomotion.AddChild(run, RunAuthoredStanceSpeed / LocomotionReferenceSpeed);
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
                "; Run=" + run.name +
                "; root motion disabled; thresholds=0/" +
                (WalkAuthoredStanceSpeed / LocomotionReferenceSpeed).ToString("0.000") + "/" +
                (RunAuthoredStanceSpeed / LocomotionReferenceSpeed).ToString("0.000") + ".");
            return controller;
        }

        // Cyclically rotate a looping clip's keyframes by a fraction of its
        // duration. Poses are unchanged; only the cycle start moves, so the
        // clip stays a clean loop with contacts at shifted normalized times.
        private static void RotateClipPhase(AnimationClip clip, float fraction)
        {
            float duration = clip.length;
            if (duration <= 0f || fraction <= 0f)
                return;
            float shift = fraction * duration;
            EditorCurveBinding[] bindings = AnimationUtility.GetCurveBindings(clip);
            int rotatedCurves = 0;
            foreach (EditorCurveBinding binding in bindings)
            {
                AnimationCurve curve = AnimationUtility.GetCurve(clip, binding);
                if (curve == null)
                    continue;
                Keyframe[] keys = curve.keys;
                if (keys.Length < 2)
                    continue;
                float span = keys[keys.Length - 1].time - keys[0].time;
                if (span <= 0f)
                    continue;
                List<Keyframe> rotated = new List<Keyframe>(keys.Length);
                foreach (Keyframe key in keys)
                {
                    float t = (key.time - keys[0].time + shift) % span;
                    rotated.Add(new Keyframe
                    {
                        time = t,
                        value = key.value,
                        inTangent = key.inTangent,
                        outTangent = key.outTangent,
                        weightedMode = key.weightedMode
                    });
                }
                rotated.Sort((a, b) => a.time.CompareTo(b.time));
                List<Keyframe> deduped = new List<Keyframe>(rotated.Count);
                foreach (Keyframe key in rotated)
                {
                    if (deduped.Count > 0 &&
                        Mathf.Abs(key.time - deduped[deduped.Count - 1].time) < 0.0001f)
                        continue;
                    deduped.Add(key);
                }
                curve.keys = deduped.ToArray();
                AnimationUtility.SetCurve(clip, binding, curve);
                rotatedCurves++;
            }
            EditorUtility.SetDirty(clip);
            Debug.Log("[TF3D][ANIMATION_IMPORT] rotated clip phase by " +
                fraction.ToString("0.000") + " cycle; curves=" + rotatedCurves);
        }

        private static AnimationClip ImportClip(string path)
        {
            if (!File.Exists(path))
                throw new FileNotFoundException(
                    "Committed locomotion clip FBX is missing.", path);
            AssetDatabase.ImportAsset(path, ImportAssetOptions.ForceUpdate);
            ModelImporter importer = AssetImporter.GetAtPath(path) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException(
                    "Unity did not recognize locomotion clip FBX as a ModelImporter: " + path);
            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importBlendShapes = false;
            importer.importCameras = false;
            importer.importLights = false;
            importer.materialImportMode = ModelImporterMaterialImportMode.None;
            // Сжатие кривых искажает позы ног и рук.
            importer.animationCompression = ModelImporterAnimationCompression.Off;
            importer.SaveAndReimport();

            // Re-read take metadata from the freshly imported asset instead of
            // trusting the pre-reimport snapshot.
            ModelImporter freshImporter = AssetImporter.GetAtPath(path) as ModelImporter;
            if (freshImporter == null)
                throw new InvalidOperationException(
                    "Unity lost the ModelImporter after reimport: " + path);
            ModelImporterClipAnimation[] importedClips =
                freshImporter.defaultClipAnimations;
            if (importedClips == null || importedClips.Length == 0)
            {
                string discovered = string.Join(", ", AssetDatabase
                    .LoadAllAssetsAtPath(path)
                    .Select(asset => asset != null ? asset.name : "<null>")
                    .Take(20).ToArray());
                throw new InvalidOperationException(
                    "Locomotion clip FBX contains no discoverable animation takes: " +
                    path + "; importAnimation=" + freshImporter.importAnimation +
                    "; avatarSetup=" + freshImporter.avatarSetup +
                    "; assets=" + discovered + ".");
            }
            for (int i = 0; i < importedClips.Length; i++)
            {
                ModelImporterClipAnimation c = importedClips[i];
                c.loopTime = true;
                c.loopPose = true;
                // Root Transform: Bake Into Pose. Игрока двигает только физика матча.
                // Bake Into Pose on all axes (Unity Scripting API: lockRoot*
                // = "make root motion be baked into the movement of the bones").
                // With Animator.applyRootMotion = false at runtime the baked-in
                // authored root curve is what poses the character: the clips'
                // real hips bob/crouch (run stance hips ~0.63-0.65 m vs bind
                // 0.72 m on the 1.80 m rig) stays in the pose and stance feet
                // stay grounded. Storing Y as root motion instead (lock off)
                // discards it while root motion is disabled, holding the root
                // at reference height and shifting stance feet by up to ~11 cm
                // at game scale. Match code alone translates the player.
                c.lockRootRotation = true;
                c.lockRootHeightY = true;
                c.lockRootPositionXZ = true;
                c.keepOriginalOrientation = true;
                c.keepOriginalPositionY = true;
                c.keepOriginalPositionXZ = true;
                importedClips[i] = c;
            }
            freshImporter.clipAnimations = importedClips;
            freshImporter.SaveAndReimport();
            AnimationClip[] assetClips = AssetDatabase
                .LoadAllAssetsAtPath(path)
                .OfType<AnimationClip>()
                .Where(clip => clip != null &&
                    !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                .ToArray();
            if (assetClips.Length == 0)
                throw new InvalidOperationException(
                    "Unity reimported the locomotion clip FBX but produced no AnimationClip assets: " +
                    path + "; takeCount=" + importedClips.Length + ".");
            string expectedName = Path.GetFileNameWithoutExtension(path);
            AnimationClip clip = assetClips.FirstOrDefault(candidate =>
                    string.Equals(candidate.name, expectedName,
                        StringComparison.OrdinalIgnoreCase)) ??
                assetClips[0];
            if (!clip.humanMotion)
                throw new InvalidOperationException(
                    "Imported locomotion clip is not Humanoid motion (avatar mapping failed?): " +
                    path + "; clip=" + clip.name + ".");
            Debug.Log("[TF3D][ANIMATION_IMPORT] FBX=" + path +
                "; takes=" + importedClips.Length +
                "; clip=" + clip.name + ".");
            return clip;
        }
    }
}
