using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Builds the standalone playable-footballer test scene: regulation
    /// proportions pitch slice, goal with posts/crossbar/net, ball,
    /// opponent mannequins and one teammate marker, the reference footballer
    /// driven by PlayableFootballerController, a broadcast-style follow
    /// camera and PlayableFootballerScenarioRunner.
    ///
    /// RunPlayableScenarioTests (CI entry point) builds the scene, enables
    /// the runner and enters play mode; the runner steps the ten brief
    /// scenarios plus an autonomous-AI check, captures frames/stills and
    /// writes diagnostics/footballer-reference/playable-test/results.json.
    /// The CI job then validates that file and encodes the frames to MP4.
    /// Editor-only: never shipped in the player build.
    /// </summary>
    public static class PlayableFootballerTestBuilder
    {
        private const string ScenePath = "Assets/Scenes/PlayableFootballerTest.unity";
        private const string MaterialFolder = "Assets/Scenes/PlayableFootballerTestMaterials";
        private const float GoalLineZ = 28f;
        private const float GoalHalfWidth = 3.66f;
        private const float GoalHeight = 2.44f;

        [MenuItem("TacticForge/3D Prototype/Build Playable Footballer Test Scene")]
        public static void BuildPlayableTestScene()
        {
            FootballerPrototypeAssetImporter.PrepareReferenceFootballer();

            Directory.CreateDirectory("Assets/Scenes");
            Directory.CreateDirectory(MaterialFolder);
            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            BuildEnvironment(scene);

            // --- Player -------------------------------------------------
            GameObject playerRoot = new GameObject("Playable Footballer (HOME 9)");
            SceneManager.MoveGameObjectToScene(playerRoot, scene);
            playerRoot.transform.position = new Vector3(0f, 0f, 0f);

            GameObject leanPivot = new GameObject("Lean Pivot");
            leanPivot.transform.SetParent(playerRoot.transform, false);
            leanPivot.transform.localPosition = new Vector3(0f, 0.96f, 0f);

            GameObject prefab = AssetDatabase.LoadAssetAtPath<GameObject>(
                "Assets/Resources/TF3D/FootballerReference.prefab");
            if (prefab == null)
                throw new InvalidOperationException("Reference footballer prefab missing after prepare.");
            GameObject model = PrefabUtility.InstantiatePrefab(prefab) as GameObject;
            if (model == null)
                throw new InvalidOperationException("Could not instantiate reference footballer prefab.");
            model.name = "Reference Footballer Model";
            model.transform.SetParent(leanPivot.transform, false);
            model.transform.localPosition = Vector3.zero;
            model.transform.localRotation = Quaternion.identity;
            CalibrateModel(model);

            Animator animator = model.GetComponentInChildren<Animator>(true);
            if (animator == null)
                throw new InvalidOperationException("Reference footballer has no Animator.");

            // --- Ball ---------------------------------------------------
            GameObject ball = CreateBall(scene);

            // --- Actors (mannequins / teammate marker) -------------------
            Transform opponentA = CreateMannequin(scene, "Opponent A", new Color(0.62f, 0.12f, 0.10f));
            Transform opponentB = CreateMannequin(scene, "Opponent B", new Color(0.62f, 0.12f, 0.10f));
            Transform teammate = CreateMannequin(scene, "Teammate (return passer)", new Color(0.15f, 0.30f, 0.72f));

            PlayableFootballerController controller = playerRoot.AddComponent<PlayableFootballerController>();
            controller.AnimatorComponent = animator;
            controller.LeanPivot = leanPivot.transform;
            controller.Ball = ball.transform;
            controller.Role = PrototypePlayerRole.Striker;
            controller.AiEnabled = false;
            controller.OwnGoalPosition = new Vector3(0f, 0f, -GoalLineZ);
            controller.AttackGoalPosition = new Vector3(0f, 0f, GoalLineZ);
            controller.PitchHalfWidth = 20f;
            controller.PitchHalfLength = 30f;
            controller.Actors.Add(new PlayablePerceptionActor
            {
                Root = opponentA,
                IsOpponent = true,
                Role = PrototypePlayerRole.CentreBack,
                HomePosition = new Vector3(0f, 0f, 14f)
            });
            controller.Actors.Add(new PlayablePerceptionActor
            {
                Root = opponentB,
                IsOpponent = true,
                IsGoalkeeper = true,
                Role = PrototypePlayerRole.Goalkeeper,
                HomePosition = new Vector3(0f, 0f, 26f)
            });
            controller.Actors.Add(new PlayablePerceptionActor
            {
                Root = teammate,
                IsOpponent = false,
                Role = PrototypePlayerRole.CentralMidfielder,
                HomePosition = new Vector3(5f, 0f, 4f)
            });

            // --- Camera + runner ----------------------------------------
            GameObject cameraObject = new GameObject("TestCamera");
            SceneManager.MoveGameObjectToScene(cameraObject, scene);
            Camera camera = cameraObject.AddComponent<Camera>();
            camera.fieldOfView = 48f;
            camera.nearClipPlane = 0.1f;
            camera.farClipPlane = 220f;
            cameraObject.transform.position = new Vector3(10.5f, 6.2f, -11.5f);
            cameraObject.transform.LookAt(Vector3.up * 0.8f);

            GameObject runnerObject = new GameObject("Playable Scenario Runner");
            SceneManager.MoveGameObjectToScene(runnerObject, scene);
            PlayableFootballerScenarioRunner runner =
                runnerObject.AddComponent<PlayableFootballerScenarioRunner>();
            runner.Player = controller;
            runner.OpponentA = opponentA;
            runner.OpponentB = opponentB;
            runner.Teammate = teammate;
            runner.TestCamera = camera;
            runner.RunOnAwake = false;
            runner.CaptureFrames = true;

            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new Exception("Could not save playable test scene: " + ScenePath);
            AssetDatabase.SaveAssets();
            Debug.Log("[TF_PLAYABLE_SCENE] built: " + ScenePath);
        }

        // --- Suite keep-alive --------------------------------------------
        // game-ci's unity-builder passes -quit: without an editor-side
        // anchor, batchmode Unity exits as soon as the executeMethod
        // returns, killing playmode before the runner pumps a frame
        // (CI run 52468327822: playable step lasted 36 s, no results).
        // Hold the session open with EditorApplication.update until the
        // runner writes results.json (then exit 0) or a hard timeout hits
        // (write diagnostics, exit 1). Also records playmode transitions
        // into the same diagnostics file the runner uses.
        private static bool keepAliveHooked;
        private static bool keepAliveEnteredPlaymode;
        private static double keepAliveStartedAt;
        private static int keepAliveTick;
        private static double keepAliveLastDiagAt;

        private static string SuiteResultsPath
        {
            get
            {
                return Path.GetFullPath(Path.Combine(
                    Application.dataPath, "..", "..",
                    "diagnostics", "footballer-reference", "playable-test",
                    "results.json"));
            }
        }

        private static void Diag(string message)
        {
            PlayableFootballerScenarioRunner.Diag("[editor] " + message);
        }

        private static void HookSuiteKeepAlive()
        {
            if (keepAliveHooked) return;
            keepAliveHooked = true;
            keepAliveStartedAt = EditorApplication.timeSinceStartup;
            EditorApplication.playModeStateChanged += OnSuitePlayModeStateChanged;
            EditorApplication.update += OnSuiteEditorUpdate;
            Diag("keep-alive hooked; entering playmode");
        }

        private static void OnSuitePlayModeStateChanged(PlayModeStateChange change)
        {
            Diag("playModeStateChanged -> " + change);
            if (change == PlayModeStateChange.EnteredPlayMode)
                keepAliveEnteredPlaymode = true;
        }

        private static void OnSuiteEditorUpdate()
        {
            keepAliveTick++;
            double elapsed = EditorApplication.timeSinceStartup - keepAliveStartedAt;
            if (elapsed - keepAliveLastDiagAt >= 15.0)
            {
                keepAliveLastDiagAt = elapsed;
                Diag("keep-alive tick=" + keepAliveTick +
                    " elapsed=" + elapsed.ToString("0") + "s" +
                    " isPlaying=" + EditorApplication.isPlaying +
                    " enteredPlaymode=" + keepAliveEnteredPlaymode +
                    " resultsExists=" + File.Exists(SuiteResultsPath));
            }
            if (File.Exists(SuiteResultsPath))
            {
                Diag("results.json detected; exiting editor with success");
                EditorApplication.update -= OnSuiteEditorUpdate;
                EditorApplication.playModeStateChanged -= OnSuitePlayModeStateChanged;
                EditorApplication.Exit(0);
                return;
            }
            // Playmode never engaged: fail fast instead of burning CI time.
            if (!keepAliveEnteredPlaymode && elapsed > 120.0)
            {
                Diag("playmode never entered within 120 s; exiting with failure");
                EditorApplication.update -= OnSuiteEditorUpdate;
                EditorApplication.Exit(1);
                return;
            }
            // Suite watchdog is 420 s; allow margin, then fail loudly.
            if (elapsed > 600.0)
            {
                Diag("suite hard timeout 600 s without results.json; exiting with failure");
                EditorApplication.update -= OnSuiteEditorUpdate;
                EditorApplication.Exit(1);
            }
        }

        public static void RunPlayableScenarioTests()
        {
            try
            {
                BuildPlayableTestScene();
                Scene scene = EditorSceneManager.GetActiveScene();
                PlayableFootballerScenarioRunner runner = scene.GetRootGameObjects()
                    .SelectMany(root => root.GetComponentsInChildren<PlayableFootballerScenarioRunner>(true))
                    .FirstOrDefault();
                if (runner == null)
                    throw new InvalidOperationException("Scenario runner missing in test scene.");
                runner.RunOnAwake = true;
                EditorSceneManager.MarkSceneDirty(scene);
                EditorSceneManager.SaveScene(scene);
                Debug.Log("[TF_PLAYABLE] entering play mode for scenario suite");
                HookSuiteKeepAlive();
                EditorApplication.EnterPlaymode();
            }
            catch (Exception exception)
            {
                Debug.LogException(exception);
                Debug.LogError("[TF_PLAYABLE] FAILED to start: " + exception.Message);
                EditorApplication.Exit(1);
            }
        }

        // Rotate/scale the imported model so its toes-forward axis matches
        // the controller root +Z and its height is the recorded 1.84 m.
        // FBX axis conventions vary by exporter, so measure instead of
        // hard-coding a yaw.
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
                        Debug.Log("[TF_PLAYABLE_SCENE] model forward calibration yaw=" +
                            yaw.ToString("0.0") + " deg");
                    }
                }

                bounds = skinned[0].bounds;
                for (int i = 1; i < skinned.Length; i++) bounds.Encapsulate(skinned[i].bounds);
                // Feet on the ground regardless of FBX origin conventions.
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
            GameObject ball = new GameObject("TestBall");
            SceneManager.MoveGameObjectToScene(ball, scene);
            ball.transform.position = new Vector3(0f, PlayableFootballerController.BallRadius, 0.45f);
            ball.transform.localScale = Vector3.one * 0.22f;

            GameObject sphere = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            sphere.name = "BallSphere";
            sphere.transform.SetParent(ball.transform, false);
            sphere.transform.localPosition = Vector3.zero;
            sphere.transform.localScale = Vector3.one;
            sphere.GetComponent<Renderer>().sharedMaterial =
                GetOrCreateMaterial("BallWhite", new Color(0.94f, 0.94f, 0.90f), 0.45f);

            Material black = GetOrCreateMaterial("BallBlack", new Color(0.05f, 0.05f, 0.06f), 0.5f);
            Vector3[] spots =
            {
                new Vector3(0f, 0.55f, 0.82f), new Vector3(0.85f, 0.1f, 0.45f),
                new Vector3(-0.8f, -0.15f, 0.5f), new Vector3(0.35f, -0.75f, 0.5f),
                new Vector3(-0.45f, 0.45f, -0.75f), new Vector3(0.7f, -0.35f, -0.55f)
            };
            for (int i = 0; i < spots.Length; i++)
            {
                GameObject spot = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                spot.name = "BallSpot" + i;
                spot.transform.SetParent(ball.transform, false);
                spot.transform.localPosition = spots[i].normalized * 0.47f;
                spot.transform.localScale = Vector3.one * 0.34f;
                spot.GetComponent<Renderer>().sharedMaterial = black;
            }
            return ball;
        }

        private static Transform CreateMannequin(Scene scene, string objectName, Color color)
        {
            GameObject root = new GameObject(objectName);
            SceneManager.MoveGameObjectToScene(root, scene);

            GameObject body = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            body.name = "MannequinBody";
            body.transform.SetParent(root.transform, false);
            body.transform.localPosition = new Vector3(0f, 0.92f, 0f);
            body.transform.localScale = new Vector3(0.62f, 0.92f, 0.62f);
            body.GetComponent<Renderer>().sharedMaterial =
                GetOrCreateMaterial("Mannequin" + objectName.Replace(" ", string.Empty), color, 0.7f);

            GameObject head = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            head.name = "MannequinHead";
            head.transform.SetParent(root.transform, false);
            head.transform.localPosition = new Vector3(0f, 1.72f, 0f);
            head.transform.localScale = Vector3.one * 0.24f;
            head.GetComponent<Renderer>().sharedMaterial =
                GetOrCreateMaterial("MannequinSkin", new Color(0.85f, 0.62f, 0.45f), 0.6f);
            return root.transform;
        }

        private static void BuildEnvironment(Scene scene)
        {
            GameObject stage = new GameObject("Pitch");
            SceneManager.MoveGameObjectToScene(stage, scene);

            Material grassA = GetOrCreateMaterial("GrassLight", new Color(0.18f, 0.48f, 0.16f), 0.85f);
            Material grassB = GetOrCreateMaterial("GrassDark", new Color(0.14f, 0.40f, 0.13f), 0.85f);
            Material lineWhite = GetOrCreateMaterial("PitchLine", new Color(0.96f, 0.96f, 0.94f), 0.6f);
            Material postWhite = GetOrCreateMaterial("GoalPost", new Color(0.97f, 0.97f, 0.97f), 0.35f);

            for (int i = 0; i < 12; i++)
            {
                GameObject strip = GameObject.CreatePrimitive(PrimitiveType.Plane);
                strip.name = "GrassStrip" + i;
                strip.transform.SetParent(stage.transform, false);
                strip.transform.localPosition = new Vector3(0f, 0f, -27.5f + i * 5f);
                strip.transform.localScale = new Vector3(4f, 1f, 0.5f);
                strip.GetComponent<Renderer>().sharedMaterial = i % 2 == 0 ? grassA : grassB;
            }

            AddLine(stage.transform, lineWhite, new Vector3(0f, 0.012f, -28f), new Vector3(40f, 0.02f, 0.14f));
            AddLine(stage.transform, lineWhite, new Vector3(0f, 0.012f, 28f), new Vector3(40f, 0.02f, 0.14f));
            AddLine(stage.transform, lineWhite, new Vector3(-20f, 0.012f, 0f), new Vector3(0.14f, 0.02f, 56f));
            AddLine(stage.transform, lineWhite, new Vector3(20f, 0.012f, 0f), new Vector3(0.14f, 0.02f, 56f));
            AddLine(stage.transform, lineWhite, new Vector3(0f, 0.012f, 0f), new Vector3(40f, 0.02f, 0.12f));
            // Penalty boxes at both ends.
            AddPenaltyBox(stage.transform, lineWhite, 1f);
            AddPenaltyBox(stage.transform, lineWhite, -1f);

            // Centre circle from small segments.
            for (int i = 0; i < 28; i++)
            {
                float a = i / 28f * Mathf.PI * 2f;
                float b = (i + 1) / 28f * Mathf.PI * 2f;
                Vector3 mid = new Vector3(
                    Mathf.Cos((a + b) * 0.5f) * 3f, 0.012f,
                    Mathf.Sin((a + b) * 0.5f) * 3f);
                GameObject seg = GameObject.CreatePrimitive(PrimitiveType.Cube);
                seg.name = "CentreCircleSeg" + i;
                seg.transform.SetParent(stage.transform, false);
                seg.transform.localPosition = mid;
                seg.transform.localScale = new Vector3(0.7f, 0.02f, 0.12f);
                seg.transform.rotation = Quaternion.Euler(0f, -Mathf.Rad2Deg * (a + b) * 0.5f - 90f, 0f);
                seg.GetComponent<Renderer>().sharedMaterial = lineWhite;
            }

            BuildGoal(stage.transform, postWhite, 1f);
            BuildGoal(stage.transform, postWhite, -1f);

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

        private static void AddPenaltyBox(Transform parent, Material material, float endSign)
        {
            float lineZ = GoalLineZ * endSign;
            float boxFrontZ = lineZ - endSign * 9f;
            AddLine(parent, material, new Vector3(0f, 0.012f, boxFrontZ),
                new Vector3(24f, 0.02f, 0.12f));
            AddLine(parent, material, new Vector3(-12f, 0.012f, (lineZ + boxFrontZ) * 0.5f),
                new Vector3(0.12f, 0.02f, 9f));
            AddLine(parent, material, new Vector3(12f, 0.012f, (lineZ + boxFrontZ) * 0.5f),
                new Vector3(0.12f, 0.02f, 9f));
            AddLine(parent, material, new Vector3(0f, 0.012f, boxFrontZ - endSign * 3f),
                new Vector3(9f, 0.02f, 0.10f));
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

        private static void BuildGoal(Transform parent, Material material, float endSign)
        {
            GameObject goal = new GameObject("Goal");
            goal.transform.SetParent(parent, false);
            float z = GoalLineZ * endSign;

            for (int side = -1; side <= 1; side += 2)
            {
                GameObject post = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                post.name = "GoalPost";
                post.transform.SetParent(goal.transform, false);
                post.transform.localPosition = new Vector3(side * GoalHalfWidth, GoalHeight * 0.5f, z);
                post.transform.localScale = new Vector3(0.12f, GoalHeight, 0.12f);
                post.GetComponent<Renderer>().sharedMaterial = material;
            }
            GameObject bar = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            bar.name = "Crossbar";
            bar.transform.SetParent(goal.transform, false);
            bar.transform.localPosition = new Vector3(0f, GoalHeight, z);
            bar.transform.rotation = Quaternion.Euler(0f, 0f, 90f);
            bar.transform.localScale = new Vector3(0.12f, GoalHalfWidth * 2f + 0.12f, 0.12f);
            bar.GetComponent<Renderer>().sharedMaterial = material;

            Material net = GetOrCreateMaterial("GoalNet", new Color(0.9f, 0.92f, 0.9f, 0.30f), 0.8f);
            GameObject netPlane = GameObject.CreatePrimitive(PrimitiveType.Plane);
            netPlane.name = "GoalNetBack";
            netPlane.transform.SetParent(goal.transform, false);
            netPlane.transform.localPosition = new Vector3(0f, GoalHeight * 0.5f, z + endSign * 1.4f);
            netPlane.transform.rotation = Quaternion.Euler(endSign > 0f ? -90f : 90f, 0f, 0f);
            netPlane.transform.localScale = new Vector3(GoalHalfWidth * 2f, GoalHeight, 1f);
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
                material.EnableKeyword("_ALPHABLEND_ON");
                material.DisableKeyword("_ALPHAPREMULTIPLY_ON");
                material.renderQueue = 3000;
            }
            material.SetFloat("_Glossiness", smoothness);
            AssetDatabase.CreateAsset(material, path);
            return material;
        }
    }
}
