using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Editor-only diagnostic (never shipped in the player and not part of the
    /// game): samples KinemIQ Jog/Sprint and KayKit Running_A/B through the
    /// same measuring scenario on three skeletons (the clip's native skeleton,
    /// the old footballer, Rocketbox Sports_Male_02) and logs joint angles
    /// over one full cycle plus foot/stride metrics. Bone tracks are written
    /// to diagnostics/locomotion-comparison/tracks.json for the comparison
    /// video renderer; no runtime behaviour is changed.
    ///
    /// Angle definitions (degrees, bone world positions after posing, in the
    /// posed character's own torso frame):
    ///   arm_abduction  - frontal-plane angle of the upper arm away from the
    ///                    torso-down direction (0 = hanging straight down).
    ///   elbow_flexion  - 180 minus the interior elbow angle (0 = straight).
    ///   knee_flexion   - 180 minus the interior knee angle (0 = straight);
    ///                    knee_amplitude = max - min knee flexion in the cycle.
    ///   hip_abduction  - frontal-plane angle of the thigh away from the
    ///                    torso-down direction (sideways leg spread; negative
    ///                    means toward the midline in the torso frame).
    ///   torso_lean     - angle between the torso-up vector and world up.
    /// Foot/stride definitions:
    ///   contact        - ankle/toe height within min + 5% of leg length.
    ///   contact height - mean height of the lowest foot point at touchdown.
    ///   touchdown off. - ankle forward offset from the hips at touchdown,
    ///                    as % of leg length (positive = ahead of the hips).
    ///   step length    - front-to-back foot separation at touchdown (m).
    ///   stance slide   - during contact the ankle moves backward relative to
    ///                    the hips; slide ratio = that speed / reference gait
    ///                    speed (root-motion speed, or step length x cadence
    ///                    for in-place clips). 1.0 = planted without skating.
    ///   root_travel    - horizontal hips travel over one cycle (m); near 0
    ///                    means the clip is in-place.
    /// Left/right values are averaged per sampled frame before statistics.
    /// </summary>
    public static class LocomotionMeasurement
    {
        private const string LocomotionFolder =
            "Assets/Art/FootballerAnimations/Locomotion";
        private const string JogPath = LocomotionFolder + "/Run_jog_forwards.fbx";
        private const string SprintPath = LocomotionFolder + "/Run_sprint.fbx";
        private const string NativeModelPath = LocomotionFolder + "/KinemIQ_Mannequin.fbx";
        private const string KayKitModelPath =
            "Assets/Art/KayKitMovement/Rig_Medium_MovementBasic.fbx";
        // Generated copy of the same FBX used only as the Humanoid source
        // avatar (avoids a self-referencing CopyFromOther avatar setup).
        private const string KayKitRigPath =
            "Assets/Art/KayKitMovement/Rig_Medium_Rig.fbx";
        private const string OldModelPath =
            "Assets/Art/FootballerPrototype/ManBaseCharacterRigged.fbx";
        private const string OldPrefabPath =
            "Assets/Resources/TF3D/FootballerPrototype.prefab";
        private const string SportsPrefabPath =
            "Assets/Resources/TF3D/RocketboxSportsComparison.prefab";
        private const int SamplesPerCycle = 72; // intervals; frames = SamplesPerCycle + 1

        [Serializable]
        public sealed class FrameData
        {
            public float t;
            public Vector3 hips;
            public Vector3 chest;
            public Vector3 head;
            public Vector3 shoulderL;
            public Vector3 elbowL;
            public Vector3 wristL;
            public Vector3 shoulderR;
            public Vector3 elbowR;
            public Vector3 wristR;
            public Vector3 hipL;
            public Vector3 kneeL;
            public Vector3 ankleL;
            public Vector3 toeL;
            public Vector3 hipR;
            public Vector3 kneeR;
            public Vector3 ankleR;
            public Vector3 toeR;
            public Vector3 torsoUp;
            public Vector3 side;
            public Vector3 forward;
            public bool contactL;
            public bool contactR;
        }

        [Serializable]
        public sealed class MetricsData
        {
            public float armAbductionMean;
            public float armAbductionMax;
            public float elbowFlexionMean;
            public float elbowFlexionMax;
            public float kneeFlexionMean;
            public float kneeFlexionMax;
            public float kneeAmplitude;
            public float hipAbductionMean;
            public float hipAbductionMax;
            public float torsoLeanMean;
            public float torsoLeanMax;
            public float legLength;
            public float contactHeightMeanCm;
            public float touchdownOffsetPctLeg;
            public float stepLengthMeanM;
            public float stepLengthPctLeg;
            public float stanceSlideWorldSpeed;
            public float stanceSlideRelSpeed;
            public float stanceSlideRatio;
            public float rootTravelM;
            public int touchdownCount;
        }

        [Serializable]
        public sealed class TrackData
        {
            public string source;
            public string clip;
            public string setup;
            public float clipLength;
            public List<FrameData> frames;
            public MetricsData metrics;
        }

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
            private float min = float.PositiveInfinity;
            private int count;

            public void Add(float value)
            {
                sum += value;
                if (value > max)
                    max = value;
                if (value < min)
                    min = value;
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

            public float Amplitude
            {
                get { return count == 0 ? 0f : max - min; }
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
            string[] requiredFiles =
            {
                JogPath, SprintPath, NativeModelPath, KayKitModelPath, OldModelPath
            };
            for (int i = 0; i < requiredFiles.Length; i++)
            {
                if (!File.Exists(requiredFiles[i]))
                    throw new FileNotFoundException(
                        "Measurement input is missing; run the asset download steps first.",
                        requiredFiles[i]);
            }

            EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

            // Builds FootballerPrototype.prefab + FootballerLocomotion.controller
            // and imports the KinemIQ clips against the KinemIQ source avatar.
            FootballerPrototypeAssetImporter.Prepare();
            // Builds RocketboxSportsComparison.prefab sharing that controller.
            FootballerPrototypeAssetImporter.PrepareComparisonModel();
            // Imports the KayKit Rig_Medium movement set against its own avatar.
            PrepareKayKitAvatar();

            AnimationClip kinemiqJog = LoadClip(JogPath, "Run_jog_forwards");
            AnimationClip kinemiqSprint = LoadClip(SprintPath, "Run_sprint");
            AnimationClip kaykitRunA = LoadClip(KayKitModelPath, "Running_A");
            AnimationClip kaykitRunB = LoadClip(KayKitModelPath, "Running_B");

            Debug.Log("[TF_MEASURE_DEF] arm_abduction=frontal angle from torso-down toward outside; "
                + "elbow/knee flexion=degrees from straight; knee_amplitude=max-min knee flexion; "
                + "hip_abduction=frontal angle from torso-down; torso_lean=torso-up vs world-up; "
                + "contact height=mean lowest foot point at touchdown (cm); "
                + "touchdown offset=ankle ahead of hips at touchdown (% leg length); "
                + "step length=front-back foot separation at touchdown (m); "
                + "stance slide ratio=stance ankle backward speed rel. hips / reference gait speed "
                + "(1.0=planted); root_travel=hips horizontal travel per cycle (m); "
                + "L/R averaged per frame; frames=" + (SamplesPerCycle + 1) + ".");

            Setup[] kinemiqSetups =
            {
                new Setup { Name = "NativeKinemIQ", AssetPath = NativeModelPath, IsNativeModel = true },
                new Setup { Name = "OldPlayer", AssetPath = OldPrefabPath, IsNativeModel = false },
                new Setup { Name = "SportsMale02", AssetPath = SportsPrefabPath, IsNativeModel = false }
            };
            Setup[] kaykitSetups =
            {
                new Setup { Name = "NativeKayKit", AssetPath = KayKitModelPath, IsNativeModel = true },
                new Setup { Name = "OldPlayer", AssetPath = OldPrefabPath, IsNativeModel = false },
                new Setup { Name = "SportsMale02", AssetPath = SportsPrefabPath, IsNativeModel = false }
            };

            List<TrackData> tracks = new List<TrackData>();
            MeasureSource("KinemIQ", kinemiqJog, kinemiqSetups, tracks);
            MeasureSource("KinemIQ", kinemiqSprint, kinemiqSetups, tracks);
            MeasureSource("KayKit", kaykitRunA, kaykitSetups, tracks);
            MeasureSource("KayKit", kaykitRunB, kaykitSetups, tracks);

            WriteTracks(tracks);
        }

        private static void MeasureSource(
            string source, AnimationClip clip, Setup[] setups, List<TrackData> tracks)
        {
            for (int i = 0; i < setups.Length; i++)
                tracks.Add(MeasureCombo(source, clip, setups[i]));
        }

        private static Avatar PrepareKayKitAvatar()
        {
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

            Avatar avatar = LoadAvatar(KayKitRigPath);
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
            ModelImporterClipAnimation[] clips = importer.defaultClipAnimations;
            if (clips != null)
            {
                for (int i = 0; i < clips.Length; i++)
                    clips[i].loopTime = true;
                importer.clipAnimations = clips;
            }
            importer.SaveAndReimport();

            Debug.Log("[TF_MEASURE] KayKit Rig_Medium avatar prepared: " + avatar.name + ".");
            return avatar;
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

        private static TrackData MeasureCombo(string source, AnimationClip clip, Setup setup)
        {
            GameObject asset = AssetDatabase.LoadAssetAtPath<GameObject>(setup.AssetPath);
            if (asset == null)
                throw new InvalidOperationException(
                    "Measurement asset is missing: " + setup.AssetPath);

            GameObject instance = null;
            bool animationModeStarted = false;
            List<FrameData> frames = new List<FrameData>();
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
                    Avatar nativeAvatar = LoadAvatar(setup.AssetPath);
                    if (nativeAvatar == null && setup.AssetPath == KayKitModelPath)
                        nativeAvatar = LoadAvatar(KayKitRigPath);
                    if (nativeAvatar != null)
                        animator.avatar = nativeAvatar;
                }
                if (animator.avatar == null || !animator.avatar.isValid || !animator.avatar.isHuman)
                    throw new InvalidOperationException(
                        "Measurement setup has no valid Humanoid avatar: " + setup.Name);

                animator.runtimeAnimatorController = null;
                // Root motion ON so stance-foot world speed is meaningful for
                // clips that translate; in-place clips report root_travel ~= 0.
                animator.applyRootMotion = true;
                animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
                animator.enabled = true;

                AnimationMode.StartAnimationMode();
                animationModeStarted = true;
                for (int i = 0; i <= SamplesPerCycle; i++)
                {
                    float time = clip.length * i / SamplesPerCycle;
                    AnimationMode.BeginSampling();
                    AnimationMode.SampleAnimationClip(animator.gameObject, clip, time);
                    AnimationMode.EndSampling();
                    frames.Add(CaptureFrame(animator, time));
                }
            }
            finally
            {
                if (animationModeStarted && AnimationMode.InAnimationMode())
                    AnimationMode.StopAnimationMode();
                if (instance != null)
                    UnityEngine.Object.DestroyImmediate(instance);
            }

            MetricsData metrics = ComputeMetrics(clip, frames);
            Debug.Log(
                "[TF_MEASURE] source=" + source
                + " clip=" + clip.name
                + " setup=" + setup.Name
                + " frames=" + frames.Count
                + " clipLength=" + F3(clip.length)
                + " arm_abduction_mean=" + F1(metrics.armAbductionMean)
                + " arm_abduction_max=" + F1(metrics.armAbductionMax)
                + " elbow_flexion_mean=" + F1(metrics.elbowFlexionMean)
                + " elbow_flexion_max=" + F1(metrics.elbowFlexionMax)
                + " knee_flexion_mean=" + F1(metrics.kneeFlexionMean)
                + " knee_flexion_max=" + F1(metrics.kneeFlexionMax)
                + " knee_amplitude=" + F1(metrics.kneeAmplitude)
                + " hip_abduction_mean=" + F1(metrics.hipAbductionMean)
                + " hip_abduction_max=" + F1(metrics.hipAbductionMax)
                + " torso_lean_mean=" + F1(metrics.torsoLeanMean)
                + " torso_lean_max=" + F1(metrics.torsoLeanMax)
                + " contact_height_cm=" + F1(metrics.contactHeightMeanCm)
                + " touchdown_offset_pct=" + F1(metrics.touchdownOffsetPctLeg)
                + " step_length_m=" + F2(metrics.stepLengthMeanM)
                + " step_length_pct_leg=" + F1(metrics.stepLengthPctLeg)
                + " stance_slide_world=" + F2(metrics.stanceSlideWorldSpeed)
                + " stance_slide_rel=" + F2(metrics.stanceSlideRelSpeed)
                + " stance_slide_ratio=" + F2(metrics.stanceSlideRatio)
                + " root_travel_m=" + F2(metrics.rootTravelM)
                + " touchdowns=" + metrics.touchdownCount + ".");

            return new TrackData
            {
                source = source,
                clip = clip.name,
                setup = setup.Name,
                clipLength = clip.length,
                frames = frames,
                metrics = metrics
            };
        }

        private static FrameData CaptureFrame(Animator animator, float time)
        {
            FrameData frame = new FrameData();
            frame.t = time;
            frame.hips = Pos(animator, HumanBodyBones.Hips);
            frame.chest = PosWithFallback(animator, HumanBodyBones.Chest, HumanBodyBones.Spine);
            frame.head = PosWithFallback(animator, HumanBodyBones.Head, HumanBodyBones.Neck);
            frame.shoulderL = Pos(animator, HumanBodyBones.LeftUpperArm);
            frame.elbowL = Pos(animator, HumanBodyBones.LeftLowerArm);
            frame.wristL = Pos(animator, HumanBodyBones.LeftHand);
            frame.shoulderR = Pos(animator, HumanBodyBones.RightUpperArm);
            frame.elbowR = Pos(animator, HumanBodyBones.RightLowerArm);
            frame.wristR = Pos(animator, HumanBodyBones.RightHand);
            frame.hipL = Pos(animator, HumanBodyBones.LeftUpperLeg);
            frame.kneeL = Pos(animator, HumanBodyBones.LeftLowerLeg);
            frame.ankleL = Pos(animator, HumanBodyBones.LeftFoot);
            frame.toeL = PosWithFallback(animator, HumanBodyBones.LeftToes, HumanBodyBones.LeftFoot);
            frame.hipR = Pos(animator, HumanBodyBones.RightUpperLeg);
            frame.kneeR = Pos(animator, HumanBodyBones.RightLowerLeg);
            frame.ankleR = Pos(animator, HumanBodyBones.RightFoot);
            frame.toeR = PosWithFallback(animator, HumanBodyBones.RightToes, HumanBodyBones.RightFoot);

            Vector3 torsoUp = frame.chest - frame.hips;
            if (torsoUp.sqrMagnitude < 0.000001f)
                torsoUp = Pos(animator, HumanBodyBones.Spine) - frame.hips;
            torsoUp = torsoUp.sqrMagnitude < 0.000001f ? Vector3.up : torsoUp.normalized;

            Vector3 side = frame.shoulderL - frame.shoulderR;
            side -= torsoUp * Vector3.Dot(side, torsoUp);
            if (side.sqrMagnitude < 0.000001f)
                side = Vector3.Cross(torsoUp, Vector3.forward);
            side = side.sqrMagnitude < 0.000001f ? Vector3.right : side.normalized;

            Vector3 forward = Vector3.Cross(torsoUp, side);
            if (forward.sqrMagnitude < 0.000001f)
            {
                Transform hipsTransform = animator.GetBoneTransform(HumanBodyBones.Hips);
                forward = hipsTransform != null ? hipsTransform.forward : Vector3.forward;
            }
            forward = forward.sqrMagnitude < 0.000001f ? Vector3.forward : forward.normalized;

            frame.torsoUp = torsoUp;
            frame.side = side;
            frame.forward = forward;
            return frame;
        }

        private static MetricsData ComputeMetrics(AnimationClip clip, List<FrameData> frames)
        {
            MetricsData metrics = new MetricsData();
            Stats armAbduction = new Stats();
            Stats elbowFlexion = new Stats();
            Stats kneeFlexion = new Stats();
            Stats hipAbduction = new Stats();
            Stats torsoLean = new Stats();

            for (int i = 0; i < frames.Count; i++)
            {
                FrameData f = frames[i];
                torsoLean.Add(Vector3.Angle(Vector3.up, f.torsoUp));
                armAbduction.Add(0.5f * (
                    FrontalAngleFromDown(f.elbowL - f.shoulderL, f.torsoUp, f.side, 1f) +
                    FrontalAngleFromDown(f.elbowR - f.shoulderR, f.torsoUp, f.side, -1f)));
                elbowFlexion.Add(0.5f * (
                    JointFlexion(f.shoulderL, f.elbowL, f.wristL) +
                    JointFlexion(f.shoulderR, f.elbowR, f.wristR)));
                kneeFlexion.Add(0.5f * (
                    JointFlexion(f.hipL, f.kneeL, f.ankleL) +
                    JointFlexion(f.hipR, f.kneeR, f.ankleR)));
                hipAbduction.Add(0.5f * (
                    FrontalAngleFromDown(f.kneeL - f.hipL, f.torsoUp, f.side, 1f) +
                    FrontalAngleFromDown(f.kneeR - f.hipR, f.torsoUp, f.side, -1f)));
            }

            metrics.armAbductionMean = armAbduction.Mean;
            metrics.armAbductionMax = armAbduction.Max;
            metrics.elbowFlexionMean = elbowFlexion.Mean;
            metrics.elbowFlexionMax = elbowFlexion.Max;
            metrics.kneeFlexionMean = kneeFlexion.Mean;
            metrics.kneeFlexionMax = kneeFlexion.Max;
            metrics.kneeAmplitude = kneeFlexion.Amplitude;
            metrics.hipAbductionMean = hipAbduction.Mean;
            metrics.hipAbductionMax = hipAbduction.Max;
            metrics.torsoLeanMean = torsoLean.Mean;
            metrics.torsoLeanMax = torsoLean.Max;

            ComputeFootMetrics(clip, frames, metrics);
            return metrics;
        }

        private static void ComputeFootMetrics(
            AnimationClip clip, List<FrameData> frames, MetricsData metrics)
        {
            int n = frames.Count;
            float dt = n > 1 ? clip.length / (n - 1) : clip.length;
            float legL = Vector3.Distance(frames[0].hipL, frames[0].kneeL)
                + Vector3.Distance(frames[0].kneeL, frames[0].ankleL);
            float legR = Vector3.Distance(frames[0].hipR, frames[0].kneeR)
                + Vector3.Distance(frames[0].kneeR, frames[0].ankleR);
            float legLength = 0.5f * (legL + legR);
            if (legLength < 0.000001f)
                legLength = 1f;
            if (legL < 0.000001f)
                legL = legLength;
            if (legR < 0.000001f)
                legR = legLength;
            metrics.legLength = legLength;

            float[] heightL = new float[n];
            float[] heightR = new float[n];
            float minL = float.PositiveInfinity;
            float minR = float.PositiveInfinity;
            for (int i = 0; i < n; i++)
            {
                heightL[i] = Mathf.Min(frames[i].ankleL.y, frames[i].toeL.y);
                heightR[i] = Mathf.Min(frames[i].ankleR.y, frames[i].toeR.y);
                if (heightL[i] < minL)
                    minL = heightL[i];
                if (heightR[i] < minR)
                    minR = heightR[i];
            }
            float thresholdL = minL + 0.05f * legL;
            float thresholdR = minR + 0.05f * legR;
            bool[] contactL = new bool[n];
            bool[] contactR = new bool[n];
            for (int i = 0; i < n; i++)
            {
                contactL[i] = heightL[i] <= thresholdL;
                contactR[i] = heightR[i] <= thresholdR;
                frames[i].contactL = contactL[i];
                frames[i].contactR = contactR[i];
            }

            // Resolve the facing sign from touchdown geometry (foot lands ahead
            // of the hips), falling back to the root-travel direction.
            List<int> touchesL = TouchdownIndices(contactL);
            List<int> touchesR = TouchdownIndices(contactR);
            float rawOffsetSum = 0f;
            int rawOffsetCount = 0;
            for (int i = 0; i < touchesL.Count; i++)
            {
                rawOffsetSum += RelativeForward(frames[touchesL[i]], frames[touchesL[i]].ankleL);
                rawOffsetCount++;
            }
            for (int i = 0; i < touchesR.Count; i++)
            {
                rawOffsetSum += RelativeForward(frames[touchesR[i]], frames[touchesR[i]].ankleR);
                rawOffsetCount++;
            }
            bool flipForward = false;
            if (rawOffsetCount > 0)
            {
                if (rawOffsetSum / rawOffsetCount < 0f)
                    flipForward = true;
            }
            else
            {
                Vector3 displacement = Horizontal(frames[n - 1].hips - frames[0].hips);
                if (displacement.magnitude > 0.05f)
                {
                    Vector3 fallbackForward = AverageForward(frames);
                    if (Vector3.Dot(displacement, fallbackForward) < 0f)
                        flipForward = true;
                }
            }
            if (flipForward)
            {
                for (int i = 0; i < n; i++)
                    frames[i].forward = -frames[i].forward;
            }

            float[] relL = new float[n];
            float[] relR = new float[n];
            for (int i = 0; i < n; i++)
            {
                relL[i] = RelativeForward(frames[i], frames[i].ankleL);
                relR[i] = RelativeForward(frames[i], frames[i].ankleR);
            }

            float contactHeightSum = 0f;
            float touchdownOffsetSum = 0f;
            float stepLengthSum = 0f;
            int touchdownCount = 0;
            int stepCount = 0;
            for (int i = 0; i < touchesL.Count; i++)
            {
                int idx = touchesL[i];
                contactHeightSum += heightL[idx] * 100f;
                touchdownOffsetSum += relL[idx] / legLength * 100f;
                stepLengthSum += Mathf.Abs(relL[idx] - relR[idx]);
                touchdownCount++;
                stepCount++;
            }
            for (int i = 0; i < touchesR.Count; i++)
            {
                int idx = touchesR[i];
                contactHeightSum += heightR[idx] * 100f;
                touchdownOffsetSum += relR[idx] / legLength * 100f;
                stepLengthSum += Mathf.Abs(relR[idx] - relL[idx]);
                touchdownCount++;
                stepCount++;
            }

            float stepLengthMean = stepCount > 0 ? stepLengthSum / stepCount : 0f;
            float rootTravel = HorizontalDistance(frames[0].hips, frames[n - 1].hips);
            Vector3 averageForward = AverageForward(frames);
            float rootForwardSpeed = clip.length > 0.000001f
                ? Mathf.Abs(Vector3.Dot(
                    Horizontal(frames[n - 1].hips - frames[0].hips), averageForward)) / clip.length
                : 0f;
            float cadence = clip.length > 0.000001f ? touchdownCount / clip.length : 0f;
            float gaitSpeed = stepLengthMean * cadence;
            float referenceSpeed = rootForwardSpeed > 0.05f ? rootForwardSpeed : gaitSpeed;

            float worldSpeedSum = 0f;
            float relSpeedSum = 0f;
            float ratioSum = 0f;
            int segmentCount = 0;
            segmentCount += AccumulateStanceSlide(contactL,
                (start, end) => frames[start].ankleL, (start, end) => frames[end].ankleL,
                relL, dt, referenceSpeed,
                ref worldSpeedSum, ref relSpeedSum, ref ratioSum);
            segmentCount += AccumulateStanceSlide(contactR,
                (start, end) => frames[start].ankleR, (start, end) => frames[end].ankleR,
                relR, dt, referenceSpeed,
                ref worldSpeedSum, ref relSpeedSum, ref ratioSum);

            metrics.contactHeightMeanCm = touchdownCount > 0
                ? contactHeightSum / touchdownCount : 0f;
            metrics.touchdownOffsetPctLeg = touchdownCount > 0
                ? touchdownOffsetSum / touchdownCount : 0f;
            metrics.stepLengthMeanM = stepLengthMean;
            metrics.stepLengthPctLeg = legLength > 0.000001f
                ? stepLengthMean / legLength * 100f : 0f;
            metrics.stanceSlideWorldSpeed = segmentCount > 0
                ? worldSpeedSum / segmentCount : 0f;
            metrics.stanceSlideRelSpeed = segmentCount > 0
                ? relSpeedSum / segmentCount : 0f;
            metrics.stanceSlideRatio = segmentCount > 0
                ? ratioSum / segmentCount : 0f;
            metrics.rootTravelM = rootTravel;
            metrics.touchdownCount = touchdownCount;
        }

        private static int AccumulateStanceSlide(
            bool[] contact,
            Func<int, int, Vector3> ankleAt,
            Func<int, int, Vector3> ankleAtEnd,
            float[] relativeForward,
            float dt,
            float referenceSpeed,
            ref float worldSpeedSum,
            ref float relSpeedSum,
            ref float ratioSum)
        {
            int added = 0;
            List<Vector2Int> segments = ContactSegments(contact);
            for (int s = 0; s < segments.Count; s++)
            {
                int start = segments[s].x;
                int end = segments[s].y;
                if (end <= start || dt <= 0.000001f)
                    continue;
                float duration = (end - start) * dt;
                float worldSpeed = HorizontalDistance(ankleAt(start, end), ankleAtEnd(start, end))
                    / duration;
                float relSpeed = (relativeForward[start] - relativeForward[end]) / duration;
                float ratio = referenceSpeed > 0.000001f ? relSpeed / referenceSpeed : 0f;
                worldSpeedSum += worldSpeed;
                relSpeedSum += relSpeed;
                ratioSum += ratio;
                added++;
            }
            return added;
        }

        private static List<Vector2Int> ContactSegments(bool[] contact)
        {
            List<Vector2Int> segments = new List<Vector2Int>();
            int start = -1;
            for (int i = 0; i < contact.Length; i++)
            {
                if (contact[i] && start < 0)
                    start = i;
                else if (!contact[i] && start >= 0)
                {
                    segments.Add(new Vector2Int(start, i - 1));
                    start = -1;
                }
            }
            if (start >= 0)
                segments.Add(new Vector2Int(start, contact.Length - 1));
            return segments;
        }

        private static List<int> TouchdownIndices(bool[] contact)
        {
            List<int> indices = new List<int>();
            for (int i = 0; i < contact.Length; i++)
            {
                if (contact[i] && (i == 0 || !contact[i - 1]))
                    indices.Add(i);
            }
            return indices;
        }

        private static float RelativeForward(FrameData frame, Vector3 point)
        {
            return Vector3.Dot(Horizontal(point - frame.hips), ForwardHorizontal(frame));
        }

        private static Vector3 AverageForward(List<FrameData> frames)
        {
            Vector3 sum = Vector3.zero;
            for (int i = 0; i < frames.Count; i++)
                sum += ForwardHorizontal(frames[i]);
            return sum.sqrMagnitude < 0.000001f ? Vector3.forward : sum.normalized;
        }

        private static Vector3 ForwardHorizontal(FrameData frame)
        {
            Vector3 forward = Horizontal(frame.forward);
            return forward.sqrMagnitude < 0.000001f ? Vector3.forward : forward.normalized;
        }

        private static Vector3 Horizontal(Vector3 value)
        {
            return new Vector3(value.x, 0f, value.z);
        }

        private static float HorizontalDistance(Vector3 a, Vector3 b)
        {
            float dx = a.x - b.x;
            float dz = a.z - b.z;
            return Mathf.Sqrt(dx * dx + dz * dz);
        }

        private static float FrontalAngleFromDown(
            Vector3 direction, Vector3 torsoUp, Vector3 side, float outsideSign)
        {
            if (direction.sqrMagnitude < 0.000001f)
                return 0f;
            Vector3 dir = direction.normalized;
            float down = -Vector3.Dot(dir, torsoUp);
            float outward = Vector3.Dot(dir, side) * outsideSign;
            return Mathf.Atan2(outward, down) * Mathf.Rad2Deg;
        }

        private static float JointFlexion(Vector3 proximal, Vector3 joint, Vector3 distal)
        {
            if ((proximal - joint).sqrMagnitude < 0.000001f ||
                (distal - joint).sqrMagnitude < 0.000001f)
                return 0f;
            return 180f - Vector3.Angle(proximal - joint, distal - joint);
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

        private static void WriteTracks(List<TrackData> tracks)
        {
            string unityProjectRoot = Directory.GetParent(Application.dataPath).FullName;
            string repoRoot = Directory.GetParent(unityProjectRoot).FullName;
            string outputDir = Path.Combine(repoRoot, "diagnostics", "locomotion-comparison");
            Directory.CreateDirectory(outputDir);

            StringBuilder sb = new StringBuilder();
            sb.Append("{\n  \"tracks\": [\n");
            for (int ti = 0; ti < tracks.Count; ti++)
            {
                TrackData track = tracks[ti];
                MetricsData m = track.metrics;
                sb.Append("    {\n");
                sb.Append("      \"source\": ").Append(JsonString(track.source)).Append(",\n");
                sb.Append("      \"clip\": ").Append(JsonString(track.clip)).Append(",\n");
                sb.Append("      \"setup\": ").Append(JsonString(track.setup)).Append(",\n");
                sb.Append("      \"clipLength\": ").Append(F3(track.clipLength)).Append(",\n");
                sb.Append("      \"frames\": [");
                for (int fi = 0; fi < track.frames.Count; fi++)
                {
                    FrameData f = track.frames[fi];
                    if (fi > 0)
                        sb.Append(",");
                    sb.Append("\n        {\"t\":").Append(F5(f.t));
                    AppendVector(sb, "hips", f.hips);
                    AppendVector(sb, "chest", f.chest);
                    AppendVector(sb, "head", f.head);
                    AppendVector(sb, "shoulderL", f.shoulderL);
                    AppendVector(sb, "elbowL", f.elbowL);
                    AppendVector(sb, "wristL", f.wristL);
                    AppendVector(sb, "shoulderR", f.shoulderR);
                    AppendVector(sb, "elbowR", f.elbowR);
                    AppendVector(sb, "wristR", f.wristR);
                    AppendVector(sb, "hipL", f.hipL);
                    AppendVector(sb, "kneeL", f.kneeL);
                    AppendVector(sb, "ankleL", f.ankleL);
                    AppendVector(sb, "toeL", f.toeL);
                    AppendVector(sb, "hipR", f.hipR);
                    AppendVector(sb, "kneeR", f.kneeR);
                    AppendVector(sb, "ankleR", f.ankleR);
                    AppendVector(sb, "toeR", f.toeR);
                    AppendVector(sb, "forward", f.forward);
                    sb.Append(",\"contactL\":").Append(f.contactL ? "true" : "false");
                    sb.Append(",\"contactR\":").Append(f.contactR ? "true" : "false");
                    sb.Append("}");
                }
                sb.Append("\n      ],\n");
                sb.Append("      \"metrics\": {");
                sb.Append("\"armAbductionMean\":").Append(F1(m.armAbductionMean));
                sb.Append(",\"armAbductionMax\":").Append(F1(m.armAbductionMax));
                sb.Append(",\"elbowFlexionMean\":").Append(F1(m.elbowFlexionMean));
                sb.Append(",\"elbowFlexionMax\":").Append(F1(m.elbowFlexionMax));
                sb.Append(",\"kneeFlexionMean\":").Append(F1(m.kneeFlexionMean));
                sb.Append(",\"kneeFlexionMax\":").Append(F1(m.kneeFlexionMax));
                sb.Append(",\"kneeAmplitude\":").Append(F1(m.kneeAmplitude));
                sb.Append(",\"hipAbductionMean\":").Append(F1(m.hipAbductionMean));
                sb.Append(",\"hipAbductionMax\":").Append(F1(m.hipAbductionMax));
                sb.Append(",\"torsoLeanMean\":").Append(F1(m.torsoLeanMean));
                sb.Append(",\"torsoLeanMax\":").Append(F1(m.torsoLeanMax));
                sb.Append(",\"legLength\":").Append(F2(m.legLength));
                sb.Append(",\"contactHeightMeanCm\":").Append(F1(m.contactHeightMeanCm));
                sb.Append(",\"touchdownOffsetPctLeg\":").Append(F1(m.touchdownOffsetPctLeg));
                sb.Append(",\"stepLengthMeanM\":").Append(F2(m.stepLengthMeanM));
                sb.Append(",\"stepLengthPctLeg\":").Append(F1(m.stepLengthPctLeg));
                sb.Append(",\"stanceSlideWorldSpeed\":").Append(F2(m.stanceSlideWorldSpeed));
                sb.Append(",\"stanceSlideRelSpeed\":").Append(F2(m.stanceSlideRelSpeed));
                sb.Append(",\"stanceSlideRatio\":").Append(F2(m.stanceSlideRatio));
                sb.Append(",\"rootTravelM\":").Append(F2(m.rootTravelM));
                sb.Append(",\"touchdownCount\":").Append(m.touchdownCount);
                sb.Append("}\n");
                sb.Append("    }");
                if (ti < tracks.Count - 1)
                    sb.Append(",");
                sb.Append("\n");
            }
            sb.Append("  ]\n}\n");

            string path = Path.Combine(outputDir, "tracks.json");
            File.WriteAllText(path, sb.ToString());
            Debug.Log("[TF_MEASURE] tracks written: " + path + " (" + tracks.Count + " tracks).");
        }

        private static void AppendVector(StringBuilder sb, string name, Vector3 value)
        {
            sb.Append(",\"").Append(name).Append("\":{\"x\":")
                .Append(F5(value.x)).Append(",\"y\":").Append(F5(value.y))
                .Append(",\"z\":").Append(F5(value.z)).Append("}");
        }

        private static string JsonString(string value)
        {
            return "\"" + value.Replace("\\", "\\\\").Replace("\"", "\\\"") + "\"";
        }

        private static string F1(float value)
        {
            return value.ToString("F1", CultureInfo.InvariantCulture);
        }

        private static string F2(float value)
        {
            return value.ToString("F2", CultureInfo.InvariantCulture);
        }

        private static string F3(float value)
        {
            return value.ToString("F3", CultureInfo.InvariantCulture);
        }

        private static string F5(float value)
        {
            return value.ToString("F5", CultureInfo.InvariantCulture);
        }
    }
}
