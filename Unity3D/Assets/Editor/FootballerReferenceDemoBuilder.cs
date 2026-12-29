using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.SceneManagement;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Builds the reference-footballer demonstration scene (one anatomical
    /// Ara/MakeHuman footballer on a studio stage) and renders inspection
    /// stills of every required movement: neutral pose from front/side/back,
    /// face and boots close-ups, walk/run strides, turns, jump landing,
    /// header, slide tackle, receive, pass and shoot. Stills are written to
    /// diagnostics/footballer-reference/unity-stills/ for human review; the
    /// scene itself is saved to Assets/Scenes/FootballerReferenceDemo.unity.
    /// Editor-only: never shipped in the player build.
    /// </summary>
    public static class FootballerReferenceDemoBuilder
    {
        private const string ModelPath = "Assets/Art/FootballerReference/FootballerReference.fbx";
        private const string ScenePath = "Assets/Scenes/FootballerReferenceDemo.unity";
        private const string StillsFolder = "footballer-reference/unity-stills";

        private static readonly Color BackgroundColor = new Color(0.30f, 0.33f, 0.34f);
        private static readonly Color GroundColor = new Color(0.36f, 0.40f, 0.34f);

        [MenuItem("TacticForge/3D Prototype/Build Reference Footballer Demo Scene")]
        public static void BuildDemoScene()
        {
            EnsureModelImported();
            Directory.CreateDirectory("Assets/Scenes");

            Scene scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            BuildStage(scene);

            GameObject importedModel = AssetDatabase.LoadAssetAtPath<GameObject>(ModelPath);
            Avatar avatar = FindAvatar();
            if (importedModel == null || avatar == null || !avatar.isValid || !avatar.isHuman)
                throw new InvalidOperationException("Reference footballer import has no valid Humanoid avatar.");
            GameObject instance = PrefabUtility.InstantiatePrefab(importedModel) as GameObject;
            if (instance == null)
                throw new InvalidOperationException("Could not instantiate the reference footballer.");
            instance.name = "ReferenceFootballer";

            GameObject ball = CreateBall();
            ball.transform.position = new Vector3(0f, 0.11f, 0.34f);

            GameObject cameraObject = new GameObject("DemoCamera");
            Camera camera = cameraObject.AddComponent<Camera>();
            camera.fieldOfView = 34f;
            cameraObject.transform.position = new Vector3(1.6f, 1.25f, 3.4f);
            cameraObject.transform.LookAt(new Vector3(0f, 0.95f, 0f));

            if (!EditorSceneManager.SaveScene(scene, ScenePath))
                throw new Exception("Could not save the demo scene: " + ScenePath);
            AssetDatabase.SaveAssets();
            Debug.Log("[TF_DEMO] scene built: " + ScenePath);
        }

        public static void RenderDemoStills()
        {
            try
            {
                RenderInternal();
                Debug.Log("[TF_DEMO] DONE");
                EditorApplication.Exit(0);
            }
            catch (Exception exception)
            {
                Debug.LogException(exception);
                Debug.LogError("[TF_DEMO] FAILED: " + exception.Message);
                EditorApplication.Exit(1);
            }
        }

        private static void RenderInternal()
        {
            string stillsDir = Path.GetFullPath(Path.Combine(
                Application.dataPath, "..", "..", "diagnostics", StillsFolder));
            Directory.CreateDirectory(stillsDir);

            BuildDemoScene();
            Scene scene = EditorSceneManager.GetActiveScene();
            GameObject modelRoot = scene.GetRootGameObjects()
                .First(g => g.name.StartsWith("Stage") == false && g.GetComponentInChildren<SkinnedMeshRenderer>(true) != null);
            Animator animator = modelRoot.GetComponentInChildren<Animator>(true);
            if (animator == null)
                animator = modelRoot.AddComponent<Animator>();
            animator.avatar = FindAvatar();
            animator.runtimeAnimatorController = null;
            animator.applyRootMotion = false;
            animator.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            animator.enabled = true;

            SkinnedMeshRenderer[] skinned =
                modelRoot.GetComponentsInChildren<SkinnedMeshRenderer>(true);
            if (skinned.Length == 0)
                throw new InvalidOperationException("Demo model has no skinned renderer.");

            Dictionary<string, AnimationClip> clips = LoadClips();
            GameObject ball = scene.GetRootGameObjects().First(g => g.name == "DemoBall");
            Camera camera = scene.GetRootGameObjects()
                .First(g => g.name == "DemoCamera").GetComponent<Camera>();

            // Reference directions from the posed skeleton (FBX axis conventions
            // vary, so never hard-code the facing).
            AnimationClip idle = FindClip(clips, "Idle");
            SamplePose(animator, idle, idle.length * 0.35f);
            Vector3 forward = ComputeForward(animator);
            Vector3 right = Vector3.Cross(Vector3.up, forward).normalized;
            float height = MeasureHeight(animator);
            Vector3 headPos = animator.GetBoneTransform(HumanBodyBones.Head).position;
            Vector3 center = new Vector3(0f, height * 0.52f, 0f);
            Debug.Log("[TF_DEMO] model height=" + height.ToString("F3") +
                      " forward=" + forward + " head=" + headPos);

            var temps = new List<GameObject>();
            try
            {
                foreach (Shot shot in BuildShots(clips))
                {
                    SamplePose(animator, shot.Clip, shot.Clip.length * shot.Fraction);
                    BakePosedMeshes(skinned, temps);
                    foreach (SkinnedMeshRenderer renderer in skinned)
                        renderer.enabled = false;

                    if (shot.BallLocal.HasValue)
                    {
                        ball.SetActive(true);
                        Vector3 b = shot.BallLocal.Value;
                        ball.transform.position =
                            right * b.x + Vector3.up * (b.y * height) + forward * b.z;
                    }
                    else
                    {
                        ball.SetActive(false);
                    }

                    Vector3 target = shot.TargetKind == TargetKind.Head
                        ? animator.GetBoneTransform(HumanBodyBones.Head).position + Vector3.up * 0.03f
                        : shot.TargetKind == TargetKind.Feet
                            ? new Vector3(0f, height * 0.07f, 0f) + forward * height * 0.03f
                            : center;
                    Vector3 dir = (forward * shot.Forward + right * shot.Right + Vector3.up * shot.Up).normalized;
                    float distance = shot.DistanceScale * height;
                    camera.fieldOfView = shot.Fov;
                    camera.transform.position = target + dir * distance;
                    camera.transform.LookAt(target);
                    camera.aspect = (float)shot.Width / shot.Height;

                    string file = Path.Combine(stillsDir, shot.Name + ".png");
                    RenderToPng(camera, shot.Width, shot.Height, file);
                    Debug.Log("[TF_DEMO] shot saved: " + shot.Name);

                    foreach (SkinnedMeshRenderer renderer in skinned)
                        renderer.enabled = true;
                    ClearTemps(temps);
                }
            }
            finally
            {
                ClearTemps(temps);
                if (AnimationMode.InAnimationMode())
                    AnimationMode.StopAnimationMode();
            }
        }

        private enum TargetKind { Body, Head, Feet }

        private sealed class Shot
        {
            public string Name;
            public AnimationClip Clip;
            public float Fraction;
            public TargetKind TargetKind;
            public float Forward;
            public float Right;
            public float Up;
            public float DistanceScale;
            public float Fov;
            public int Width = 900;
            public int Height = 1150;
            // x = metres to the model's right, y = fraction of model height,
            // z = metres in front of the model.
            public Vector3? BallLocal;
        }

        private static List<Shot> BuildShots(Dictionary<string, AnimationClip> clips)
        {
            AnimationClip idle = FindClip(clips, "Idle");
            AnimationClip walk = FindClip(clips, "Walk");
            AnimationClip run = FindClip(clips, "Run");
            AnimationClip shoot = FindClip(clips, "Shoot (football)");
            AnimationClip pass = FindClip(clips, "Pass (straight)");
            AnimationClip receive = FindClip(clips, "Receive ball (inside foot)");
            AnimationClip header = FindClip(clips, "Header");
            AnimationClip jumpLand = FindClip(clips, "Jump land");
            AnimationClip turn90 = FindClip(clips, "Turn left 90");
            AnimationClip slide = FindClip(clips, "Slide tackle");

            Shot Make(string name, AnimationClip clip, float fraction, float fwd, float rgt,
                      float up, float dist, TargetKind target = TargetKind.Body, float fov = 34f,
                      Vector3? ball = null, int width = 900, int height = 1150)
            {
                return new Shot
                {
                    Name = name, Clip = clip, Fraction = fraction, Forward = fwd, Right = rgt,
                    Up = up, DistanceScale = dist, TargetKind = target, Fov = fov,
                    BallLocal = ball, Width = width, Height = height,
                };
            }

            return new List<Shot>
            {
                Make("01_idle_front", idle, 0.35f, 1f, 0f, 0.06f, 2.05f),
                Make("02_idle_side", idle, 0.35f, 0f, 1f, 0.06f, 2.05f),
                Make("03_idle_back", idle, 0.35f, -1f, 0f, 0.06f, 2.05f),
                Make("04_face_front", idle, 0.35f, 1f, 0f, 0.10f, 0.42f, TargetKind.Head, 30f, null, 900, 900),
                Make("05_face_side", idle, 0.35f, 0f, 1f, 0.06f, 0.45f, TargetKind.Head, 30f, null, 900, 900),
                Make("06_boots_front", idle, 0.35f, 1f, 0f, 0.35f, 0.85f, TargetKind.Feet, 36f, null, 1000, 800),
                Make("07_boots_side", idle, 0.35f, 0f, 1f, 0.30f, 0.85f, TargetKind.Feet, 36f, null, 1000, 800),
                Make("08_walk_side", walk, 0.30f, 0f, 1f, 0.04f, 2.05f),
                Make("09_run_side_contact", run, 0.22f, 0f, 1f, 0.04f, 2.05f),
                Make("10_run_side_flight", run, 0.62f, 0f, 1f, 0.04f, 2.05f),
                Make("11_run_front", run, 0.35f, 1f, 0f, 0.06f, 2.05f),
                Make("12_turn90_front", turn90, 0.50f, 1f, 0f, 0.06f, 2.05f),
                Make("13_jump_land_front", jumpLand, 0.40f, 1f, 0f, 0.10f, 2.05f),
                Make("14_header_side", header, 0.55f, 0f, 1f, 0.10f, 2.05f, TargetKind.Body, 34f,
                     new Vector3(0.10f, 1.04f, 0.10f)),
                Make("15_shoot_side", shoot, 0.50f, 0f, 1f, 0.05f, 2.15f),
                Make("16_pass_threequarter", pass, 0.55f, 1f, 0.45f, 0.10f, 2.05f, TargetKind.Body, 34f,
                     new Vector3(0.05f, 0.06f, 0.30f)),
                Make("17_receive_side", receive, 0.50f, 0f, 1f, 0.05f, 2.05f, TargetKind.Body, 34f,
                     new Vector3(0.08f, 0.06f, 0.22f)),
                Make("18_slide_tackle_side", slide, 0.55f, 0f, 1f, 0.12f, 2.25f),
            };
        }

        private static void EnsureModelImported()
        {
            AssetDatabase.ImportAsset(ModelPath, ImportAssetOptions.ForceUpdate);
            ModelImporter importer = AssetImporter.GetAtPath(ModelPath) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException("Unity did not recognize the reference footballer FBX.");
            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importBlendShapes = false;
            importer.importCameras = false;
            importer.importLights = false;
            importer.isReadable = true;
            importer.meshCompression = ModelImporterMeshCompression.Off;
            // Unity only materialises AnimationClip assets for takes listed in
            // clipAnimations; without this the FBX imports with zero clips.
            ModelImporterClipAnimation[] takes = importer.defaultClipAnimations;
            if (takes != null && takes.Length > 0)
            {
                for (int i = 0; i < takes.Length; i++)
                {
                    string takeName = takes[i].name ?? string.Empty;
                    takes[i].loopTime =
                        takeName == "Idle" || takeName == "Walk" || takeName == "Run" ||
                        takeName.Contains("Walk backwards") ||
                        takeName.Contains("Strafe left") || takeName.Contains("Strafe right");
                    takes[i].keepOriginalOrientation = true;
                    takes[i].keepOriginalPositionXZ = true;
                    takes[i].keepOriginalPositionY = true;
                }
                importer.clipAnimations = takes;
            }
            importer.SaveAndReimport();
        }

        private static Avatar FindAvatar()
        {
            return AssetDatabase.LoadAllAssetsAtPath(ModelPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
        }

        private static Dictionary<string, AnimationClip> LoadClips()
        {
            var clips = new Dictionary<string, AnimationClip>();
            foreach (AnimationClip clip in AssetDatabase.LoadAllAssetsAtPath(ModelPath).OfType<AnimationClip>())
                clips[clip.name] = clip;
            return clips;
        }

        private static AnimationClip FindClip(Dictionary<string, AnimationClip> clips, string name)
        {
            if (clips.TryGetValue(name, out AnimationClip exact))
                return exact;
            foreach (KeyValuePair<string, AnimationClip> pair in clips)
            {
                if (pair.Key.Contains(name))
                    return pair.Value;
            }
            throw new InvalidOperationException(
                "Demo clip not found in reference FBX: " + name +
                " (available: " + string.Join(", ", clips.Keys) + ")");
        }

        private static void SamplePose(Animator animator, AnimationClip clip, float time)
        {
            if (!AnimationMode.InAnimationMode())
                AnimationMode.StartAnimationMode();
            AnimationMode.BeginSampling();
            AnimationMode.SampleAnimationClip(animator.gameObject, clip, Mathf.Clamp(time, 0f, clip.length));
            AnimationMode.EndSampling();
        }

        private static void BakePosedMeshes(SkinnedMeshRenderer[] skinned, List<GameObject> temps)
        {
            foreach (SkinnedMeshRenderer renderer in skinned)
            {
                Mesh baked = new Mesh { name = "DemoBaked_" + renderer.name };
                renderer.BakeMesh(baked, true);
                GameObject temp = new GameObject("DemoBakedMesh");
                MeshFilter filter = temp.AddComponent<MeshFilter>();
                filter.sharedMesh = baked;
                MeshRenderer meshRenderer = temp.AddComponent<MeshRenderer>();
                meshRenderer.sharedMaterials = renderer.sharedMaterials;
                meshRenderer.shadowCastingMode = ShadowCastingMode.On;
                meshRenderer.receiveShadows = true;
                temps.Add(temp);
            }
        }

        private static void ClearTemps(List<GameObject> temps)
        {
            foreach (GameObject temp in temps)
            {
                if (temp == null) continue;
                MeshFilter filter = temp.GetComponent<MeshFilter>();
                if (filter != null && filter.sharedMesh != null)
                    UnityEngine.Object.DestroyImmediate(filter.sharedMesh);
                UnityEngine.Object.DestroyImmediate(temp);
            }
            temps.Clear();
        }

        private static Vector3 ComputeForward(Animator animator)
        {
            Transform toeL = animator.GetBoneTransform(HumanBodyBones.LeftToes);
            Transform toeR = animator.GetBoneTransform(HumanBodyBones.RightToes);
            Transform footL = animator.GetBoneTransform(HumanBodyBones.LeftFoot);
            Transform footR = animator.GetBoneTransform(HumanBodyBones.RightFoot);
            if (toeL == null || toeR == null || footL == null || footR == null)
                return Vector3.forward;
            Vector3 toeMid = (toeL.position + toeR.position) * 0.5f;
            Vector3 footMid = (footL.position + footR.position) * 0.5f;
            Vector3 forward = toeMid - footMid;
            forward.y = 0f;
            return forward.sqrMagnitude > 0.0001f ? forward.normalized : Vector3.forward;
        }

        private static float MeasureHeight(Animator animator)
        {
            Transform head = animator.GetBoneTransform(HumanBodyBones.Head);
            Transform footL = animator.GetBoneTransform(HumanBodyBones.LeftFoot);
            Transform footR = animator.GetBoneTransform(HumanBodyBones.RightFoot);
            float top = head != null ? head.position.y + 0.17f : 1.84f;
            float bottom = 0f;
            if (footL != null && footR != null)
                bottom = Mathf.Min(footL.position.y, footR.position.y) - 0.07f;
            return Mathf.Max(top - bottom, 0.75f);
        }

        private static void RenderToPng(Camera camera, int width, int height, string file)
        {
            RenderTexture renderTexture = new RenderTexture(width, height, 24, RenderTextureFormat.ARGB32);
            Texture2D texture = new Texture2D(width, height, TextureFormat.RGBA32, false);
            RenderTexture previous = RenderTexture.active;
            try
            {
                camera.targetTexture = renderTexture;
                camera.Render();
                RenderTexture.active = renderTexture;
                texture.ReadPixels(new Rect(0, 0, width, height), 0, 0);
                texture.Apply();
                File.WriteAllBytes(file, EncodePng(texture));
            }
            finally
            {
                camera.targetTexture = null;
                RenderTexture.active = previous;
                UnityEngine.Object.DestroyImmediate(texture);
                UnityEngine.Object.DestroyImmediate(renderTexture);
            }
        }


        // Manual PNG encoder (Unity 6 removed Texture2D.EncodeToPNG and this
        // project targets a build without ImageConversion available).
        private static byte[] EncodePng(Texture2D texture)
        {
            int width = texture.width;
            int height = texture.height;
            Color32[] pixels = texture.GetPixels32();
            byte[] raw = new byte[(width * 4 + 1) * height];
            int p = 0;
            for (int y = height - 1; y >= 0; y--)
            {
                raw[p++] = 0;
                int rowStart = y * width;
                for (int x = 0; x < width; x++)
                {
                    Color32 c = pixels[rowStart + x];
                    raw[p++] = c.r;
                    raw[p++] = c.g;
                    raw[p++] = c.b;
                    raw[p++] = c.a;
                }
            }
            byte[] compressed;
            using (MemoryStream ms = new MemoryStream())
            {
                ms.WriteByte(0x78);
                ms.WriteByte(0x9C);
                using (DeflateStream deflate = new DeflateStream(ms, CompressionMode.Compress, true))
                {
                    deflate.Write(raw, 0, raw.Length);
                }
                uint sumA = 1;
                uint sumB = 0;
                for (int i = 0; i < raw.Length; i++)
                {
                    sumA = (sumA + raw[i]) % 65521;
                    sumB = (sumB + sumA) % 65521;
                }
                uint adler = (sumB << 16) | sumA;
                ms.WriteByte((byte)(adler >> 24));
                ms.WriteByte((byte)(adler >> 16));
                ms.WriteByte((byte)(adler >> 8));
                ms.WriteByte((byte)adler);
                compressed = ms.ToArray();
            }
            using (MemoryStream png = new MemoryStream())
            {
                png.Write(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, 0, 8);
                byte[] ihdr = new byte[13];
                WriteBe32(ihdr, 0, (uint)width);
                WriteBe32(ihdr, 4, (uint)height);
                ihdr[8] = 8;  // bit depth
                ihdr[9] = 6;  // RGBA
                WritePngChunk(png, "IHDR", ihdr);
                WritePngChunk(png, "IDAT", compressed);
                WritePngChunk(png, "IEND", new byte[0]);
                return png.ToArray();
            }
        }

        private static void WriteBe32(byte[] data, int offset, uint value)
        {
            data[offset] = (byte)(value >> 24);
            data[offset + 1] = (byte)(value >> 16);
            data[offset + 2] = (byte)(value >> 8);
            data[offset + 3] = (byte)value;
        }

        private static void WritePngChunk(Stream stream, string type, byte[] data)
        {
            byte[] length = new byte[4];
            WriteBe32(length, 0, (uint)data.Length);
            stream.Write(length, 0, 4);
            uint crc = 0xFFFFFFFF;
            for (int i = 0; i < type.Length; i++)
            {
                stream.WriteByte((byte)type[i]);
                crc = Crc32Update(crc, (byte)type[i]);
            }
            stream.Write(data, 0, data.Length);
            for (int i = 0; i < data.Length; i++) crc = Crc32Update(crc, data[i]);
            crc ^= 0xFFFFFFFF;
            byte[] crcBytes = new byte[4];
            WriteBe32(crcBytes, 0, crc);
            stream.Write(crcBytes, 0, 4);
        }

        private static uint Crc32Update(uint crc, byte value)
        {
            crc ^= value;
            for (int i = 0; i < 8; i++)
                crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB88320 : crc >> 1;
            return crc;
        }

        private static GameObject CreateBall()
        {
            GameObject ball = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            ball.name = "DemoBall";
            ball.transform.localScale = Vector3.one * 0.22f;
            Material material = new Material(Shader.Find("Standard"))
            {
                name = "DemoBallMaterial",
                color = new Color(0.93f, 0.93f, 0.91f),
            };
            material.SetFloat("_Glossiness", 0.45f);
            ball.GetComponent<Renderer>().sharedMaterial = material;
            return ball;
        }

        private static void BuildStage(Scene scene)
        {
            GameObject stage = new GameObject("Stage");
            SceneManager.MoveGameObjectToScene(stage, scene);

            GameObject ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "Ground";
            ground.transform.localScale = new Vector3(30f, 1f, 30f);
            Material groundMaterial = new Material(Shader.Find("Standard"))
            {
                name = "DemoGroundMaterial",
                color = GroundColor,
            };
            groundMaterial.SetFloat("_Glossiness", 0.15f);
            ground.GetComponent<Renderer>().sharedMaterial = groundMaterial;
            ground.transform.SetParent(stage.transform, false);

            GameObject keyLight = new GameObject("KeyLight");
            Light key = keyLight.AddComponent<Light>();
            key.type = LightType.Directional;
            key.intensity = 1.35f;
            key.color = new Color(1f, 0.97f, 0.92f);
            key.shadows = LightShadows.Soft;
            keyLight.transform.rotation = Quaternion.Euler(52f, -38f, 0f);
            keyLight.transform.SetParent(stage.transform, false);

            GameObject fillLight = new GameObject("FillLight");
            Light fill = fillLight.AddComponent<Light>();
            fill.type = LightType.Directional;
            fill.intensity = 0.38f;
            fill.color = new Color(0.82f, 0.90f, 1f);
            fillLight.transform.rotation = Quaternion.Euler(38f, 142f, 0f);
            fillLight.transform.SetParent(stage.transform, false);

            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.42f, 0.44f, 0.45f);
            RenderSettings.fog = false;
        }
    }
}
