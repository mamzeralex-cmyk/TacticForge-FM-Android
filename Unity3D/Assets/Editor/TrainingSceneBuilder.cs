using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Animations;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Builds the training scene shipped as the APK entry scene:
    /// pitch slice, one goal, one ball, the single reference footballer
    /// driven by PlayableFootballerController. Locomotion is the CMU
    /// mocap straight run (root motion + foot-contact events, see
    /// CmuRunClipBuilder); the legacy KayKit blend controller is built
    /// first and its Locomotion state motion is swapped for the CMU
    /// clip. TrainingRunPoseFix is deliberately not added: the mocap
    /// pose is measured as captured. Close side camera +
    /// TrainingModeController (CMU straight cycle + PAUSE / СНАЧАЛА).
    /// The match scene and its code are untouched; BuildAndroid includes
    /// both scenes with this one first.
    /// </summary>
    public static class TrainingSceneBuilder
    {
        public const string ScenePath = "Assets/Scenes/Training.unity";
        private const string MaterialFolder = "Assets/Scenes/TrainingMaterials";
        private const float GoalHalfWidth = 3.66f;
        private const float GoalHeight = 2.44f;

        // Measured no-skate matched speeds on the Sports_Male_02 skeleton
        // (diagnostics/locomotion-comparison/comparison.csv).
        private const float KayKitRunningAMatchedSpeed = 5.38f;
        internal const string TrainingResultsRelativePath =
            "diagnostics/training-mode/results.json";
        private const float KayKitRunningBMatchedSpeed = 7.39f;

        [MenuItem("TacticForge/3D Prototype/Build Training Scene")]
        public static void BuildTrainingScene()
        {
            FootballerPrototypeAssetImporter.PrepareReferenceFootballer();

            Directory.CreateDirectory("Assets/Scenes");
            Directory.CreateDirectory(MaterialFolder);
            Scene scene = EditorSceneManager.NewScene(
                NewSceneSetup.EmptyScene, NewSceneMode.Single);
            BuildEnvironment(scene);

            // --- Player -------------------------------------------------
            Vector3 startFacing = TrainingModeController.BallStart -
                TrainingModeController.PlayerStart;
            startFacing.y = 0f;
            startFacing.Normalize();

            GameObject playerRoot = new GameObject("Training Footballer");
            SceneManager.MoveGameObjectToScene(playerRoot, scene);
            playerRoot.transform.position = TrainingModeController.PlayerStart;
            playerRoot.transform.rotation = Quaternion.LookRotation(
                startFacing, Vector3.up);

            GameObject leanPivot = new GameObject("Lean Pivot");
            leanPivot.transform.SetParent(playerRoot.transform, false);
            leanPivot.transform.localPosition = new Vector3(0f, 0.96f, 0f);

            GameObject prefab = AssetDatabase.LoadAssetAtPath<GameObject>(
                "Assets/Resources/TF3D/FootballerReference.prefab");
            if (prefab == null)
                throw new InvalidOperationException(
                    "Reference footballer prefab missing after prepare.");
            GameObject model = PrefabUtility.InstantiatePrefab(prefab) as GameObject;
            if (model == null)
                throw new InvalidOperationException(
                    "Could not instantiate reference footballer prefab.");
            model.name = "Reference Footballer Model";
            model.transform.SetParent(leanPivot.transform, false);
            model.transform.localPosition = Vector3.zero;
            model.transform.localRotation = Quaternion.identity;
            CalibrateModel(model);

            Animator animator = model.GetComponentInChildren<Animator>(true);
            if (animator == null || animator.avatar == null)
                throw new InvalidOperationException(
                    "Reference footballer has no Animator/Avatar.");

            // Same import setup the locomotion measurement validated:
            // KayKit clips as Humanoid CopyFromOther against the KayKit
            // rig avatar, looped. Then build the training controller with
            // Running_A/B in the run/sprint blend slots.
            FootballerLocomotionAnimationImporter.PrepareKayKit(animator.avatar);
            UnityEngine.RuntimeAnimatorController trainingController =
                FootballerPrototypeAssetImporter.BuildReferencePlayableController(
                    FootballerPrototypeAssetImporter.ReferenceTrainingControllerPath,
                    true);
            if (trainingController == null)
                throw new InvalidOperationException(
                    "Training Animator controller could not be built.");
            animator.runtimeAnimatorController = trainingController;
            animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;

            // --- CMU mocap run (training only) --------------------------
            // Replace the Locomotion blend tree with the single
            // root-motion CMU clip (foot-contact Animation Events burned
            // in). Blend parameters are still written at runtime but no
            // blend tree reads them in this state.
            AnimationClip cmuClip = CmuRunClipBuilder.PrepareCmuRunClip();
            AnimatorController cmuController =
                trainingController as AnimatorController;
            bool cmuStateFound = false;
            if (cmuController != null)
            {
                foreach (ChildAnimatorState child in cmuController
                    .layers[0].stateMachine.states)
                {
                    if (child.state != null &&
                        child.state.name == "Locomotion")
                    {
                        child.state.motion = cmuClip;
                        cmuStateFound = true;
                    }
                }
                EditorUtility.SetDirty(cmuController);
            }
            if (!cmuStateFound)
                throw new InvalidOperationException(
                    "Training controller has no Locomotion state to swap " +
                    "the CMU clip into.");

            // --- Ball ---------------------------------------------------
            GameObject ball = CreateBall(scene);

            // --- Player controller + pose fix ---------------------------
            PlayableFootballerController controller =
                playerRoot.AddComponent<PlayableFootballerController>();
            controller.AnimatorComponent = animator;
            // LeanPivot intentionally left null: in CMU mode the mocap
            // torso lean is measured as-is, no scripted pitch/roll added.
            controller.Ball = ball.transform;
            controller.Role = PrototypePlayerRole.Striker;
            controller.AiEnabled = false;
            controller.MeasuredSprintClipSpeed = 0f;
            // Legacy and step-locked touches are OFF in training: the CMU
            // root-motion dribble replaces them, nothing layers on top.
            controller.StepLockedDribbleEnabled = false;
            controller.CmuRootMotionDribbleEnabled = true;
            controller.CmuNativeSpeed = 3.606f;
            controller.CmuCruiseSpeed = 4.9f;
            controller.CmuRootScale = 1f;
            controller.OwnGoalPosition = new Vector3(0f, 0f, -20f);
            controller.AttackGoalPosition = TrainingModeController.GoalPosition;
            controller.PitchHalfWidth = 20f;
            controller.PitchHalfLength = 30f;

            // Root-motion/contact-event forwarder on the Animator
            // GameObject (OnAnimatorMove and Animation Events dispatch
            // there). No TrainingRunPoseFix: mocap pose stays untouched.
            CmuRunMotionDriver cmuDriver =
                animator.gameObject.AddComponent<CmuRunMotionDriver>();
            cmuDriver.Controller = controller;
            animator.applyRootMotion = true;

            // --- Camera ---------------------------------------------------
            GameObject cameraObject = new GameObject("TrainingCamera");
            SceneManager.MoveGameObjectToScene(cameraObject, scene);
            Camera camera = cameraObject.AddComponent<Camera>();
            camera.fieldOfView = 50f;
            camera.nearClipPlane = 0.1f;
            camera.farClipPlane = 220f;
            Vector3 side = Vector3.Cross(Vector3.up, startFacing).normalized;
            cameraObject.transform.position =
                TrainingModeController.PlayerStart + side * 9f + Vector3.up * 3.0f;
            cameraObject.transform.LookAt(
                TrainingModeController.PlayerStart + Vector3.up * 1.05f);

            // --- Cycle controller ----------------------------------------
            GameObject modeObject = new GameObject("Training Mode");
            SceneManager.MoveGameObjectToScene(modeObject, scene);
            TrainingModeController mode =
                modeObject.AddComponent<TrainingModeController>();
            mode.Player = controller;
            mode.TrainingCamera = camera;
            mode.CmuStraightMode = true;

            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new Exception("Could not save training scene: " + ScenePath);
            AssetDatabase.SaveAssets();
            Debug.Log("[TF_TRAINING_SCENE] built: " + ScenePath +
                " (CMU mocap straight run, native speed 3.606 m/s, " +
                "root motion on, foot-contact events; KayKit blend " +
                "retired in training)");
        }

        // --- Measurement playmode (CI) ------------------------------------
        // Builds the training scene, enables TrainingModeController.
        // MeasurementMode, holds the editor open (game-ci passes -quit)
        // until the first full cycle writes diagnostics/training-mode/
        // results.json, then exits 0. Hard timeout exits 1 so a stuck
        // cycle fails loudly instead of burning the job.
        private static bool trainingMeasureHooked;
        private static bool trainingMeasureEnteredPlaymode;
        private static double trainingMeasureStartedAt;

        private static string TrainingMeasureResultsPath
        {
            get
            {
                return Path.GetFullPath(Path.Combine(
                    Application.dataPath, "..", "..",
                    TrainingResultsRelativePath));
            }
        }

        public static void RunTrainingMeasurement()
        {
            try
            {
                BuildTrainingScene();
                Scene scene = EditorSceneManager.GetActiveScene();
                TrainingModeController mode = scene.GetRootGameObjects()
                    .SelectMany(root => root.GetComponentsInChildren<TrainingModeController>(true))
                    .FirstOrDefault();
                if (mode == null)
                    throw new InvalidOperationException(
                        "Training mode controller missing in training scene.");
                mode.MeasurementMode = true;
                EditorSceneManager.MarkSceneDirty(scene);
                EditorSceneManager.SaveScene(scene);
                try { File.Delete(TrainingMeasureResultsPath); }
                catch (Exception) { }
                Debug.Log("[TF_TRAINING_MEASURE] entering playmode " +
                    "(CMU root-motion dribble measurement)");
                HookTrainingMeasureKeepAlive();
                EditorApplication.EnterPlaymode();
            }
            catch (Exception exception)
            {
                Debug.LogException(exception);
                Debug.LogError("[TF_TRAINING_MEASURE] FAILED to start: " +
                    exception.Message);
                EditorApplication.Exit(1);
            }
        }

        private static void HookTrainingMeasureKeepAlive()
        {
            if (trainingMeasureHooked) return;
            trainingMeasureHooked = true;
            trainingMeasureStartedAt = EditorApplication.timeSinceStartup;
            EditorApplication.playModeStateChanged += OnTrainingMeasurePlayModeStateChanged;
            EditorApplication.update += OnTrainingMeasureUpdate;
        }

        private static void OnTrainingMeasurePlayModeStateChanged(PlayModeStateChange change)
        {
            if (change == PlayModeStateChange.EnteredPlayMode)
                trainingMeasureEnteredPlaymode = true;
        }

        private static void OnTrainingMeasureUpdate()
        {
            double elapsed = EditorApplication.timeSinceStartup - trainingMeasureStartedAt;
            if (File.Exists(TrainingMeasureResultsPath))
            {
                Debug.Log("[TF_TRAINING_MEASURE] results.json detected; " +
                    "exiting editor with success");
                EditorApplication.update -= OnTrainingMeasureUpdate;
                EditorApplication.playModeStateChanged -= OnTrainingMeasurePlayModeStateChanged;
                EditorApplication.Exit(0);
                return;
            }
            if (!trainingMeasureEnteredPlaymode && elapsed > 120.0)
            {
                Debug.LogError("[TF_TRAINING_MEASURE] playmode never entered " +
                    "within 120 s; exiting with failure");
                EditorApplication.update -= OnTrainingMeasureUpdate;
                EditorApplication.Exit(1);
                return;
            }
            if (elapsed > 420.0)
            {
                Debug.LogError("[TF_TRAINING_MEASURE] hard timeout 420 s " +
                    "without results.json; exiting with failure");
                EditorApplication.update -= OnTrainingMeasureUpdate;
                EditorApplication.Exit(1);
            }
        }

        private static void CalibrateModel(GameObject model)
        {
            Animator animator = model.GetComponentInChildren<Animator>(true);
            if (animator == null) return;
            AnimationClip idle = AssetDatabase
                .LoadAllAssetsAtPath("Assets/Art/FootballerReference/FootballerReference.fbx")
                .OfType<AnimationClip>()
                .FirstOrDefault(clip => FootballerPrototypeAssetImporter
                    .StripTakePrefix(clip.name) == "Idle");
            bool sampling = false;
            try
            {
                if (idle != null)
                {
                    if (!AnimationMode.InAnimationMode())
                    {
                        AnimationMode.StartAnimationMode();
                        sampling = true;
                    }
                    AnimationMode.BeginSampling();
                    AnimationMode.SampleAnimationClip(animator.gameObject, idle, idle.length * 0.35f);
                    AnimationMode.EndSampling();
                }

                SkinnedMeshRenderer[] skinned =
                    model.GetComponentsInChildren<SkinnedMeshRenderer>(true);
                if (skinned.Length == 0) return;
                Bounds bounds = skinned[0].bounds;
                for (int i = 1; i < skinned.Length; i++) bounds.Encapsulate(skinned[i].bounds);
                float scale = bounds.size.y > 0.01f ? 1.84f / bounds.size.y : 1f;
                model.transform.localScale = Vector3.one * scale;

                Transform toeL = animator.GetBoneTransform(HumanBodyBones.LeftToes);
                Transform toeR = animator.GetBoneTransform(HumanBodyBones.RightToes);
                Transform footL = animator.GetBoneTransform(HumanBodyBones.LeftFoot);
                Transform footR = animator.GetBoneTransform(HumanBodyBones.RightFoot);
                if (toeL != null && toeR != null && footL != null && footR != null)
                {
                    Vector3 forward = (toeL.position + toeR.position) * 0.5f -
                        (footL.position + footR.position) * 0.5f;
                    forward.y = 0f;
                    if (forward.sqrMagnitude > 0.0001f)
                    {
                        float yaw = Vector3.SignedAngle(
                            forward.normalized, Vector3.forward, Vector3.up);
                        model.transform.rotation =
                            Quaternion.AngleAxis(yaw, Vector3.up) * model.transform.rotation;
                        Debug.Log("[TF_TRAINING_SCENE] model forward calibration yaw=" +
                            yaw.ToString("0.0") + " deg");
                    }
                }

                bounds = skinned[0].bounds;
                for (int i = 1; i < skinned.Length; i++) bounds.Encapsulate(skinned[i].bounds);
                model.transform.position += Vector3.down * bounds.min.y;
            }
            finally
            {
                if (sampling && AnimationMode.InAnimationMode())
                    AnimationMode.StopAnimationMode();
            }
        }

        private static GameObject CreateBall(Scene scene)
        {
            GameObject ball = new GameObject("TrainingBall");
            SceneManager.MoveGameObjectToScene(ball, scene);
            ball.transform.position = TrainingModeController.BallStart;
            ball.transform.localScale = Vector3.one * 0.22f;

            GameObject sphere = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            sphere.name = "BallSphere";
            sphere.transform.SetParent(ball.transform, false);
            sphere.transform.localPosition = Vector3.zero;
            sphere.transform.localScale = Vector3.one;
            sphere.GetComponent<Renderer>().sharedMaterial =
                GetOrCreateMaterial("BallWhite", new Color(0.94f, 0.94f, 0.90f), 0.45f);
            return ball;
        }

        private static void BuildEnvironment(Scene scene)
        {
            GameObject stage = new GameObject("TrainingPitch");
            SceneManager.MoveGameObjectToScene(stage, scene);

            Material grass = GetOrCreateMaterial(
                "Grass", new Color(0.16f, 0.44f, 0.15f), 0.85f);
            Material lineWhite = GetOrCreateMaterial(
                "PitchLine", new Color(0.96f, 0.96f, 0.94f), 0.6f);
            Material postWhite = GetOrCreateMaterial(
                "GoalPost", new Color(0.97f, 0.97f, 0.97f), 0.35f);

            GameObject pitch = GameObject.CreatePrimitive(PrimitiveType.Plane);
            pitch.name = "PitchPlane";
            pitch.transform.SetParent(stage.transform, false);
            pitch.transform.localPosition = new Vector3(0f, 0f, 4f);
            pitch.transform.localScale = new Vector3(4.4f, 1f, 6.4f);
            pitch.GetComponent<Renderer>().sharedMaterial = grass;

            float goalZ = TrainingModeController.GoalPosition.z;
            AddLine(stage.transform, lineWhite,
                new Vector3(0f, 0.012f, goalZ), new Vector3(44f, 0.02f, 0.14f));
            AddLine(stage.transform, lineWhite,
                new Vector3(0f, 0.012f, goalZ - 9f), new Vector3(24f, 0.02f, 0.12f));
            AddLine(stage.transform, lineWhite,
                new Vector3(-12f, 0.012f, goalZ - 4.5f), new Vector3(0.12f, 0.02f, 9f));
            AddLine(stage.transform, lineWhite,
                new Vector3(12f, 0.012f, goalZ - 4.5f), new Vector3(0.12f, 0.02f, 9f));
            AddLine(stage.transform, lineWhite,
                new Vector3(-14f, 0.012f, 4f), new Vector3(0.14f, 0.02f, 48f));
            AddLine(stage.transform, lineWhite,
                new Vector3(14f, 0.012f, 4f), new Vector3(0.14f, 0.02f, 48f));

            BuildGoal(stage.transform, postWhite);

            GameObject lightObject = new GameObject("KeyLight");
            SceneManager.MoveGameObjectToScene(lightObject, scene);
            Light light = lightObject.AddComponent<Light>();
            light.type = LightType.Directional;
            light.intensity = 1.6f;
            light.color = new Color(1f, 0.98f, 0.93f);
            light.shadows = LightShadows.Soft;
            lightObject.transform.rotation = Quaternion.Euler(52f, -38f, 0f);

            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.50f, 0.53f, 0.50f);
            RenderSettings.fog = false;
            RenderSettings.skybox = null;
        }

        private static void AddLine(Transform parent, Material material,
            Vector3 position, Vector3 scale)
        {
            GameObject line = GameObject.CreatePrimitive(PrimitiveType.Cube);
            line.name = "PitchLine";
            line.transform.SetParent(parent, false);
            line.transform.localPosition = position;
            line.transform.localScale = scale;
            line.GetComponent<Renderer>().sharedMaterial = material;
        }

        private static void BuildGoal(Transform parent, Material material)
        {
            GameObject goal = new GameObject("TrainingGoal");
            goal.transform.SetParent(parent, false);
            float z = TrainingModeController.GoalPosition.z;

            for (int side = -1; side <= 1; side += 2)
            {
                GameObject post = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                post.name = "GoalPost";
                post.transform.SetParent(goal.transform, false);
                post.transform.localPosition =
                    new Vector3(side * GoalHalfWidth, GoalHeight * 0.5f, z);
                post.transform.localScale = new Vector3(0.24f, GoalHeight * 0.5f, 0.24f);
                post.GetComponent<Renderer>().sharedMaterial = material;
            }
            GameObject bar = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            bar.name = "Crossbar";
            bar.transform.SetParent(goal.transform, false);
            bar.transform.localPosition = new Vector3(0f, GoalHeight, z);
            bar.transform.rotation = Quaternion.Euler(0f, 0f, 90f);
            bar.transform.localScale =
                new Vector3(0.24f, GoalHalfWidth + 0.06f, 0.24f);
            bar.GetComponent<Renderer>().sharedMaterial = material;

            Material net = GetOrCreateMaterial(
                "GoalNet", new Color(0.9f, 0.92f, 0.9f, 0.30f), 0.8f);
            GameObject netPlane = GameObject.CreatePrimitive(PrimitiveType.Plane);
            netPlane.name = "GoalNetBack";
            netPlane.transform.SetParent(goal.transform, false);
            netPlane.transform.localPosition =
                new Vector3(0f, GoalHeight * 0.5f, z + 1.4f);
            netPlane.transform.rotation = Quaternion.Euler(-90f, 0f, 0f);
            netPlane.transform.localScale =
                new Vector3(GoalHalfWidth * 0.2f, 1f, GoalHeight * 0.1f);
            Renderer netRenderer = netPlane.GetComponent<Renderer>();
            netRenderer.sharedMaterial = net;
            netRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
        }

        private static Material GetOrCreateMaterial(string name, Color color, float smoothness)
        {
            string path = MaterialFolder + "/" + name + ".mat";
            Material existing = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (existing != null) return existing;
            Shader shader = Shader.Find("Standard");
            Material material = new Material(shader)
            {
                name = name,
                color = color
            };
            if (color.a < 0.99f)
            {
                material.SetFloat("_Mode", 3f);
                material.SetInt("_SrcBlend", (int)UnityEngine.Rendering.BlendMode.SrcAlpha);
                material.SetInt("_DstBlend", (int)UnityEngine.Rendering.BlendMode.OneMinusSrcAlpha);
                material.SetInt("_ZWrite", 0);
                material.DisableKeyword("_ALPHATEST_ON");
                material.EnableKeyword("_ALPHAPREMULTIPLY_ON");
                material.DisableKeyword("_ALPHABLEND_ON");
                material.renderQueue = 3000;
            }
            material.SetFloat("_Glossiness", smoothness);
            AssetDatabase.CreateAsset(material, path);
            return material;
        }
    }
}
