using System;
using System.Globalization;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Editor-only diagnostic: samples the shared Humanoid locomotion clips on
    /// the clip's native KinemIQ skeleton, on the old footballer and on the
    /// Rocketbox Sports_Male_02 comparison model, then logs joint angles over
    /// one full clip cycle (mean and max). Nothing here ships in the player
    /// (Editor folder) and no runtime behaviour is changed.
    ///
    /// Angle definitions (all in degrees, computed from bone world positions
    /// after posing, in the posed character's own torso frame):
    ///   arm_abduction  - frontal-plane angle of the upper arm away from the
    ///                    torso-down direction (0 = hanging straight down,
    ///                    90 = horizontal sideways). Torso swing forward/back
    ///                    does not inflate this value.
    ///   elbow_flexion  - 180 minus the interior elbow angle (0 = straight).
    ///   knee_flexion   - 180 minus the interior knee angle (0 = straight).
    ///   hip_abduction  - frontal-plane angle of the thigh away from the
    ///                    torso-down direction (sideways leg spread).
    ///   torso_lean     - angle between the torso-up vector (hips to chest)
    ///                    and world up.
    /// Left/right values are averaged per sampled frame before statistics.
    /// </summary>
    public static class LocomotionMeasurement
    {
        private const string LocomotionFolder =
            "Assets/Art/FootballerAnimations/Locomotion";
        private const string JogPath = LocomotionFolder + "/Run_jog_forwards.fbx";
        private const string SprintPath = LocomotionFolder + "/Run_sprint.fbx";
        private const string NativeModelPath = LocomotionFolder + "/KinemIQ_Mannequin.fbx";
        private const string OldModelPath =
            "Assets/Art/FootballerPrototype/ManBaseCharacterRigged.fbx";
        private const string OldPrefabPath =
            "Assets/Resources/TF3D/FootballerPrototype.prefab";
        private const string SportsPrefabPath =
            "Assets/Resources/TF3D/RocketboxSportsComparison.prefab";
        private const int SamplesPerCycle = 72;

        private sealed class Setup
        {
            public string Name;
            public string AssetPath;
            public bool IsNativeModel;
        }

        private sealed class Stats
        {
            private double sum;
            private float max = float.NegativeInfinity;
            private int count;

            public void Add(float value)
            {
                sum += value;
                if (value > max)
                    max = value;
                count++;
            }

            public float Mean
            {
                get { return count == 0 ? 0f : (float)(sum / count); }
            }

            public float Max
            {
                get { return count == 0 ? 0f : max; }
            }
        }

        public static void RunMeasurement()
        {
            try
            {
                Run();
                Debug.Log("[TF_MEASURE] DONE");
                EditorApplication.Exit(0);
            }
            catch (Exception exception)
            {
                Debug.LogException(exception);
                Debug.LogError("[TF_MEASURE] FAILED: " + exception.Message);
                EditorApplication.Exit(1);
            }
        }

        private static void Run()
        {
            string[] requiredFiles = { JogPath, SprintPath, NativeModelPath, OldModelPath };
            for (int i = 0; i < requiredFiles.Length; i++)
            {
                if (!File.Exists(requiredFiles[i]))
                    throw new FileNotFoundException(
                        "Measurement input is missing; run the asset download steps first.",
                        requiredFiles[i]);
            }

            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Builds FootballerPrototype.prefab + FootballerLocomotion.controller
            // and imports the clips against the KinemIQ source avatar.
            FootballerPrototypeAssetImporter.Prepare();
            // Builds RocketboxSportsComparison.prefab sharing that controller.
            FootballerPrototypeAssetImporter.PrepareComparisonModel();

            AnimationClip jog = LoadClip(JogPath, "Run_jog_forwards");
            AnimationClip sprint = LoadClip(SprintPath, "Run_sprint");

            Debug.Log("[TF_MEASURE_DEF] arm_abduction=frontal angle from torso-down toward outside; "
                + "elbow_flexion/knee_flexion=degrees from straight; "
                + "hip_abduction=frontal angle from torso-down toward outside; "
                + "torso_lean=angle torso-up vs world-up; L/R averaged per frame; samples="
                + SamplesPerCycle + ".");

            Setup[] setups =
            {
                new Setup { Name = "NativeKinemIQ", AssetPath = NativeModelPath, IsNativeModel = true },
                new Setup { Name = "OldPlayer", AssetPath = OldPrefabPath, IsNativeModel = false },
                new Setup { Name = "SportsMale02", AssetPath = SportsPrefabPath, IsNativeModel = false }
            };
            AnimationClip[] clips = { jog, sprint };
            for (int c = 0; c < clips.Length; c++)
            {
                for (int s = 0; s < setups.Length; s++)
                    MeasureCombo(clips[c], setups[s]);
            }
        }

        private static AnimationClip LoadClip(string path, string exactName)
        {
            AnimationClip[] clips = AssetDatabase.LoadAllAssetsAtPath(path)
                .OfType<AnimationClip>()
                .Where(clip => clip != null &&
                    !clip.name.StartsWith("__preview__", StringComparison.OrdinalIgnoreCase))
                .ToArray();
            AnimationClip match = clips.FirstOrDefault(clip =>
                string.Equals(clip.name, exactName, StringComparison.OrdinalIgnoreCase));
            if (match != null)
                return match;
            if (clips.Length == 1)
                return clips[0];
            throw new InvalidOperationException(
                "Could not find clip " + exactName + " in " + path + ". Found: " +
                string.Join(", ", clips.Select(clip => clip.name).ToArray()));
        }

        private static Avatar LoadAvatar(string path)
        {
            return AssetDatabase.LoadAllAssetsAtPath(path)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
        }

        private static void MeasureCombo(AnimationClip clip, Setup setup)
        {
            GameObject asset = AssetDatabase.LoadAssetAtPath<GameObject>(setup.AssetPath);
            if (asset == null)
                throw new InvalidOperationException(
                    "Measurement asset is missing: " + setup.AssetPath);

            GameObject instance = null;
            bool animationModeStarted = false;
            try
            {
                instance = PrefabUtility.InstantiatePrefab(asset) as GameObject;
                if (instance == null)
                    throw new InvalidOperationException(
                        "Could not instantiate measurement asset: " + setup.AssetPath);
                instance.name = "Measure_" + setup.Name + "_" + clip.name;
                instance.transform.position = Vector3.zero;
                instance.transform.rotation = Quaternion.identity;
                instance.transform.localScale = Vector3.one;

                Animator animator = instance.GetComponentInChildren<Animator>(true);
                if (animator == null)
                    animator = instance.AddComponent<Animator>();
                if (setup.IsNativeModel &&
                    (animator.avatar == null || !animator.avatar.isValid || !animator.avatar.isHuman))
                {
                    Avatar nativeAvatar = LoadAvatar(NativeModelPath);
                    if (nativeAvatar != null)
                        animator.avatar = nativeAvatar;
                }
                if (animator.avatar == null || !animator.avatar.isValid || !animator.avatar.isHuman)
                    throw new InvalidOperationException(
                        "Measurement setup has no valid Humanoid avatar: " + setup.Name);

                animator.runtimeAnimatorController = null;
                animator.applyRootMotion = false;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                animator.enabled = true;

                Stats armAbduction = new Stats();
                Stats elbowFlexion = new Stats();
                Stats kneeFlexion = new Stats();
                Stats hipAbduction = new Stats();
                Stats torsoLean = new Stats();

                AnimationMode.StartAnimationMode();
                animationModeStarted = true;
                for (int i = 0; i < SamplesPerCycle; i++)
                {
                    float time = clip.length * i / SamplesPerCycle;
                    AnimationMode.BeginSampling();
                    AnimationMode.SampleAnimationClip(animator.gameObject, clip, time);
                    AnimationMode.EndSampling();
                    Accumulate(animator, armAbduction, elbowFlexion, kneeFlexion,
                        hipAbduction, torsoLean);
                }

                Debug.Log(string.Format(CultureInfo.InvariantCulture,
                    "[TF_MEASURE] clip={0} setup={1} samples={2} clipLength={3:F3} "
                    + "arm_abduction_mean={4:F1} arm_abduction_max={5:F1} "
                    + "elbow_flexion_mean={6:F1} elbow_flexion_max={7:F1} "
                    + "knee_flexion_mean={8:F1} knee_flexion_max={9:F1} "
                    + "hip_abduction_mean={10:F1} hip_abduction_max={11:F1} "
                    + "torso_lean_mean={12:F1} torso_lean_max={13:F1}",
                    clip.name, setup.Name, SamplesPerCycle, clip.length,
                    armAbduction.Mean, armAbduction.Max,
                    elbowFlexion.Mean, elbowFlexion.Max,
                    kneeFlexion.Mean, kneeFlexion.Max,
                    hipAbduction.Mean, hipAbduction.Max,
                    torsoLean.Mean, torsoLean.Max));
            }
            finally
            {
                if (animationModeStarted && AnimationMode.InAnimationMode())
                    AnimationMode.StopAnimationMode();
                if (instance != null)
                    UnityEngine.Object.DestroyImmediate(instance);
            }
        }

        private static void Accumulate(
            Animator animator,
            Stats armAbduction,
            Stats elbowFlexion,
            Stats kneeFlexion,
            Stats hipAbduction,
            Stats torsoLean)
        {
            Vector3 hips = Pos(animator, HumanBodyBones.Hips);
            Vector3 chest = PosWithFallback(animator,
                HumanBodyBones.Chest, HumanBodyBones.Spine);
            Vector3 torsoUp = chest - hips;
            if (torsoUp.sqrMagnitude < 0.000001f)
                torsoUp = Pos(animator, HumanBodyBones.Spine) - hips;
            torsoUp.Normalize();

            Vector3 leftShoulderJoint = Pos(animator, HumanBodyBones.LeftUpperArm);
            Vector3 rightShoulderJoint = Pos(animator, HumanBodyBones.RightUpperArm);
            Vector3 side = leftShoulderJoint - rightShoulderJoint;
            side -= torsoUp * Vector3.Dot(side, torsoUp);
            if (side.sqrMagnitude < 0.000001f)
                side = Vector3.Cross(torsoUp, Vector3.forward);
            side.Normalize();

            torsoLean.Add(Vector3.Angle(Vector3.up, torsoUp));
            armAbduction.Add(0.5f * (
                FrontalAngleFromDown(ArmDirection(animator, true), torsoUp, side, 1f) +
                FrontalAngleFromDown(ArmDirection(animator, false), torsoUp, side, -1f)));
            elbowFlexion.Add(0.5f * (
                ElbowFlexion(animator, true) + ElbowFlexion(animator, false)));
            kneeFlexion.Add(0.5f * (
                KneeFlexion(animator, true) + KneeFlexion(animator, false)));
            hipAbduction.Add(0.5f * (
                FrontalAngleFromDown(LegDirection(animator, true), torsoUp, side, 1f) +
                FrontalAngleFromDown(LegDirection(animator, false), torsoUp, side, -1f)));
        }

        private static float FrontalAngleFromDown(
            Vector3 direction, Vector3 torsoUp, Vector3 side, float outsideSign)
        {
            float down = -Vector3.Dot(direction, torsoUp);
            float outward = Vector3.Dot(direction, side) * outsideSign;
            return Mathf.Atan2(outward, down) * Mathf.Rad2Deg;
        }

        private static Vector3 ArmDirection(Animator animator, bool left)
        {
            Vector3 shoulder = Pos(animator,
                left ? HumanBodyBones.LeftUpperArm : HumanBodyBones.RightUpperArm);
            Vector3 elbow = Pos(animator,
                left ? HumanBodyBones.LeftLowerArm : HumanBodyBones.RightLowerArm);
            Vector3 direction = elbow - shoulder;
            return direction.sqrMagnitude < 0.000001f ? Vector3.zero : direction.normalized;
        }

        private static Vector3 LegDirection(Animator animator, bool left)
        {
            Vector3 hip = Pos(animator,
                left ? HumanBodyBones.LeftUpperLeg : HumanBodyBones.RightUpperLeg);
            Vector3 knee = Pos(animator,
                left ? HumanBodyBones.LeftLowerLeg : HumanBodyBones.RightLowerLeg);
            Vector3 direction = knee - hip;
            return direction.sqrMagnitude < 0.000001f ? Vector3.zero : direction.normalized;
        }

        private static float ElbowFlexion(Animator animator, bool left)
        {
            Vector3 shoulder = Pos(animator,
                left ? HumanBodyBones.LeftUpperArm : HumanBodyBones.RightUpperArm);
            Vector3 elbow = Pos(animator,
                left ? HumanBodyBones.LeftLowerArm : HumanBodyBones.RightLowerArm);
            Vector3 wrist = Pos(animator,
                left ? HumanBodyBones.LeftHand : HumanBodyBones.RightHand);
            return 180f - Vector3.Angle(shoulder - elbow, wrist - elbow);
        }

        private static float KneeFlexion(Animator animator, bool left)
        {
            Vector3 hip = Pos(animator,
                left ? HumanBodyBones.LeftUpperLeg : HumanBodyBones.RightUpperLeg);
            Vector3 knee = Pos(animator,
                left ? HumanBodyBones.LeftLowerLeg : HumanBodyBones.RightLowerLeg);
            Vector3 ankle = Pos(animator,
                left ? HumanBodyBones.LeftFoot : HumanBodyBones.RightFoot);
            return 180f - Vector3.Angle(hip - knee, ankle - knee);
        }

        private static Vector3 Pos(Animator animator, HumanBodyBones bone)
        {
            Transform transform = animator.GetBoneTransform(bone);
            if (transform == null)
                throw new InvalidOperationException(
                    "Avatar " + animator.avatar.name + " is missing bone " + bone + ".");
            return transform.position;
        }

        private static Vector3 PosWithFallback(
            Animator animator, HumanBodyBones bone, HumanBodyBones fallback)
        {
            Transform transform = animator.GetBoneTransform(bone);
            if (transform != null)
                return transform.position;
            return Pos(animator, fallback);
        }
    }
}
