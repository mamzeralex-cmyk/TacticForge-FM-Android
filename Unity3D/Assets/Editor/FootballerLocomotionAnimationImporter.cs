using System;
using System.IO;
using System.Collections.Generic;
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

        // Foot-contact phases measured on the committed clips (normalized
        // time): Walk foot-down L 0.22 / R 0.58, Run L 0.58 / R 0.12.
        // Mid-stance offsets between the clips are 0.28 cycle (L) and
        // 0.40 cycle (R). Unity Blend Trees require blended motions to
        // contact the floor at the same normalized times; without
        // alignment the Walk/Run crossfade (~1.2-3.6 m/s) blends opposing
        // stance-sweep directions and drags both feet. Advancing the Run
        // clip by 0.34 cycle (average mid-stance offset) at import time
        // leaves a residual misalignment of only ~0.06 cycle per foot.
        // The FBX file itself is not modified.
        private const float RunCyclePhaseShift = 0.34f;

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

        // Advances every float curve of the freshly imported clip by the
        // given fraction of its cycle (new(t) = old(t + fraction * length),
        // wrapped), preserving each original key's value and tangents.
        // Seam keys at t=0 and t=length take the original curve's value and
        // finite-difference tangent at the shift point, keeping the loop
        // closed. Editor-time only, on the imported asset: ImportClip
        // reimports from FBX on every build, so this stays idempotent.
        // Uses AnimationUtility editor-curve APIs confirmed for Unity
        // 6000.7 (GetCurveBindings / GetEditorCurve / SetEditorCurve);
        // AnimationUtility.GetCurve and SetCurve do not exist.
        private static void RotateClipPhase(AnimationClip clip, float fraction)
        {
            if (clip == null)
                throw new InvalidOperationException(
                    "Cannot rotate phase of a null locomotion clip.");
            float duration = clip.length;
            if (duration <= 0f)
                throw new InvalidOperationException(
                    "Cannot rotate phase of zero-length locomotion clip: " + clip.name);
            fraction = Mathf.Repeat(fraction, 1f);
            if (fraction == 0f)
                return;
            float shift = fraction * duration;
            EditorCurveBinding[] bindings = AnimationUtility.GetCurveBindings(clip);
            if (bindings == null || bindings.Length == 0)
                throw new InvalidOperationException(
                    "Locomotion clip exposes no float curve bindings to rotate: " + clip.name);
            float eps = duration * 0.001f;
            int rotatedCurves = 0;
            bool anyCurveChanged = false;
            foreach (EditorCurveBinding binding in bindings)
            {
                AnimationCurve source = AnimationUtility.GetEditorCurve(clip, binding);
                if (source == null)
                    continue;
                Keyframe[] keys = source.keys;
                if (keys == null || keys.Length == 0)
                    continue;
                float seamValue = source.Evaluate(shift);
                float seamTangent = (source.Evaluate(Mathf.Repeat(shift + eps, duration)) -
                    source.Evaluate(Mathf.Repeat(shift - eps, duration))) / (2f * eps);
                if (!Mathf.Approximately(seamValue, source.Evaluate(0f)))
                    anyCurveChanged = true;
                List<Keyframe> rotated = new List<Keyframe>(keys.Length + 2);
                foreach (Keyframe key in keys)
                {
                    float t = key.time - shift;
                    t -= duration * Mathf.Floor(t / duration);
                    if (t < 0f)
                        t += duration;
                    rotated.Add(new Keyframe(t, key.value, key.inTangent, key.outTangent));
                }
                rotated.Sort((a, b) => a.time.CompareTo(b.time));
                List<Keyframe> deduped = new List<Keyframe>(rotated.Count + 2);
                foreach (Keyframe key in rotated)
                {
                    if (deduped.Count > 0 &&
                        Mathf.Abs(key.time - deduped[deduped.Count - 1].time) < 0.0001f)
                        continue;
                    deduped.Add(key);
                }
                if (deduped.Count == 0 || deduped[0].time > 0.0001f)
                    deduped.Insert(0, new Keyframe(0f, seamValue, seamTangent, seamTangent));
                if (Mathf.Abs(deduped[deduped.Count - 1].time - duration) > 0.0001f)
                    deduped.Add(new Keyframe(duration, seamValue, seamTangent, seamTangent));
                AnimationCurve rotatedCurve = new AnimationCurve(deduped.ToArray());
                rotatedCurve.preWrapMode = source.preWrapMode;
                rotatedCurve.postWrapMode = source.postWrapMode;
                AnimationUtility.SetEditorCurve(clip, binding, rotatedCurve);
                rotatedCurves++;
            }
            if (rotatedCurves == 0 || !anyCurveChanged)
                throw new InvalidOperationException(
                    "Phase rotation changed no curves on locomotion clip: " + clip.name +
                    "; curves=" + rotatedCurves);
            EditorUtility.SetDirty(clip);
            Debug.Log("[TF3D][ANIMATION_IMPORT] rotated clip phase by " +
                fraction.ToString("0.000") + " cycle; curves=" + rotatedCurves +
                "; clip=" + clip.name + ".");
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
