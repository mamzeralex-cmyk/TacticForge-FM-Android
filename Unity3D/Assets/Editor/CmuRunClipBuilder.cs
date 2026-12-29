using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

namespace TacticForge.Unity3D.Editor
{
    /// <summary>
    /// Imports the CMU mocap straight-run segment
    /// (Assets/Art/CmuRun/CmuRunStraight.bvh, see SOURCE.txt next to it)
    /// as a Humanoid root-motion clip and returns an editable copy with
    /// foot-touchdown Animation Events burned in:
    ///   Right touchdown at 8/120 s, Left touchdown at 51/120 s
    /// (segment frames; analysis.json). Events call
    /// CmuRunMotionDriver.OnCmuStepContact on the Animator GameObject.
    ///
    /// Root motion is kept (keepOriginal* = false: nothing baked into the
    /// pose) so PlayableFootballerController can translate the player by
    /// the clip's own deltaPosition. The BVH is stored in centimetres
    /// (see scripts/mocap/prepare_cmu_run.py).
    /// </summary>
    public static class CmuRunClipBuilder
    {
        internal const string BvhPath = "Assets/Art/CmuRun/CmuRunStraight.bvh";
        internal const string EditableClipPath =
            "Assets/Art/CmuRun/CmuRunStraight.anim";

        // Touchdown frames (120 Hz) measured from the mocap FK series:
        // right foot plants at segment frame 8, left at frame 51.
        internal const float RightContactTime = 8f / 120f;
        internal const float LeftContactTime = 51f / 120f;
        internal const float FramesPerSecond = 120f;
        internal const int SegmentFrameCount = 86;

        public static AnimationClip PrepareCmuRunClip()
        {
            if (!File.Exists(BvhPath))
                throw new FileNotFoundException(
                    "CMU run BVH missing (see Assets/Art/CmuRun/SOURCE.txt).",
                    BvhPath);

            ModelImporter importer =
                AssetImporter.GetAtPath(BvhPath) as ModelImporter;
            if (importer == null)
                throw new InvalidOperationException(
                    "Unity did not recognize the CMU BVH as a ModelImporter: " +
                    BvhPath);

            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.optimizeGameObjects = false;
            importer.importAnimation = true;
            importer.importCameras = false;
            importer.importLights = false;
            importer.materialImportMode = ModelImporterMaterialImportMode.None;

            // Prefer the importer's own take list so frame ranges stay
            // exactly as parsed; only the loop/root-motion flags change.
            bool configuredFromDefaults = false;
            try
            {
                ModelImporterClipAnimation[] defaults =
                    importer.defaultClipAnimations;
                if (defaults != null && defaults.Length > 0)
                {
                    for (int i = 0; i < defaults.Length; i++)
                    {
                        defaults[i].loopTime = true;
                        defaults[i].keepOriginalOrientation = false;
                        defaults[i].keepOriginalPositionXZ = false;
                        defaults[i].keepOriginalPositionY = false;
                    }
                    importer.clipAnimations = defaults;
                    configuredFromDefaults = true;
                    Debug.Log("[TF_CMU_RUN] BVH takes from defaults: " +
                        string.Join(", ", defaults.Select(t => t.name).ToArray()));
                }
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF_CMU_RUN] defaultClipAnimations failed: " +
                    exception.Message);
            }

            importer.SaveAndReimport();

            AnimationClip sourceClip = FindImportedClip();
            if (sourceClip == null && !configuredFromDefaults)
            {
                // Fallback (same pattern as the reference FBX importer):
                // explicit clipAnimations with frame ranges from GetTakeInfos.
                ModelImporterClipAnimation[] manual =
                    BuildManualClipAnimations(importer);
                if (manual != null && manual.Length > 0)
                {
                    importer.clipAnimations = manual;
                    importer.SaveAndReimport();
                    sourceClip = FindImportedClip();
                }
            }
            if (sourceClip == null)
                throw new InvalidOperationException(
                    "CMU BVH produced no AnimationClip after import; see " +
                    "[TF_CMU_RUN] diagnostics above.");

            Avatar avatar = AssetDatabase.LoadAllAssetsAtPath(BvhPath)
                .OfType<Avatar>()
                .FirstOrDefault(candidate =>
                    candidate != null && candidate.isValid && candidate.isHuman);
            if (avatar == null)
                throw new InvalidOperationException(
                    "Unity could not create a valid Humanoid Avatar from the " +
                    "CMU BVH (bone auto-mapping failed).");

            Debug.Log("[TF_CMU_RUN] imported clip=" + sourceClip.name +
                " length=" + sourceClip.length.ToString("0.000") +
                " frameRate=" + sourceClip.frameRate +
                " human=" + sourceClip.isHumanMotion +
                " avatar=" + avatar.name);

            // Editable duplicate: clips inside imported models are
            // read-only, and Animation Events must live on the asset.
            if (File.Exists(EditableClipPath))
                AssetDatabase.DeleteAsset(EditableClipPath);
            AnimationClip editable = new AnimationClip
            {
                name = "CmuRunStraight"
            };
            EditorUtility.CopySerialized(sourceClip, editable);
            AssetDatabase.CreateAsset(editable, EditableClipPath);

            AnimationClipSettings settings =
                AnimationUtility.GetAnimationClipSettings(editable);
            settings.loopTime = true;
            settings.loopBlend = true;
            settings.loopBlendOrientation = true;
            settings.loopBlendPositionXZ = true;
            settings.loopBlendPositionY = true;
            AnimationUtility.SetAnimationClipSettings(editable, settings);

            editable.AddEvent(new AnimationEvent
            {
                time = RightContactTime,
                functionName = "OnCmuStepContact",
                stringParameter = "Right"
            });
            editable.AddEvent(new AnimationEvent
            {
                time = LeftContactTime,
                functionName = "OnCmuStepContact",
                stringParameter = "Left"
            });

            EditorUtility.SetDirty(editable);
            AssetDatabase.SaveAssets();
            Debug.Log("[TF_CMU_RUN] editable clip ready: " + EditableClipPath +
                " events Right@" + RightContactTime.ToString("0.0000") +
                "s Left@" + LeftContactTime.ToString("0.0000") + "s");
            return editable;
        }

        private static AnimationClip FindImportedClip()
        {
            return AssetDatabase.LoadAllAssetsAtPath(BvhPath)
                .OfType<AnimationClip>()
                .FirstOrDefault(clip => clip != null &&
                    !clip.name.StartsWith("__preview__",
                        StringComparison.OrdinalIgnoreCase));
        }

        private static ModelImporterClipAnimation[] BuildManualClipAnimations(
            ModelImporter importer)
        {
            Dictionary<string, float[]> ranges = ReadTakeRanges(importer);
            if (ranges == null || ranges.Count == 0)
            {
                Debug.LogWarning("[TF_CMU_RUN] GetTakeInfos unavailable; " +
                    "manual clipAnimations skipped.");
                return null;
            }
            string takeName = ranges.Keys.First();
            float[] range = ranges[takeName];
            ModelImporterClipAnimation clip = new ModelImporterClipAnimation
            {
                name = takeName,
                takeName = takeName,
                loopTime = true,
                keepOriginalOrientation = false,
                keepOriginalPositionXZ = false,
                keepOriginalPositionY = false
            };
            TrySetClipFrame(ref clip, "firstFrame",
                range.Length > 0 ? range[0] : 0f);
            TrySetClipFrame(ref clip, "lastFrame",
                range.Length > 1 ? range[1] : SegmentFrameCount - 1);
            Debug.Log("[TF_CMU_RUN] manual take " + takeName + ": frames " +
                (range.Length > 0 ? range[0] : 0f) + ".." +
                (range.Length > 1 ? range[1] : SegmentFrameCount - 1));
            return new[] { clip };
        }

        private static void TrySetClipFrame(
            ref ModelImporterClipAnimation clip, string propertyName, float value)
        {
            System.Reflection.PropertyInfo property =
                typeof(ModelImporterClipAnimation).GetProperty(propertyName);
            if (property == null)
            {
                Debug.LogWarning("[TF_CMU_RUN] ModelImporterClipAnimation." +
                    propertyName + " not found; leaving default frame range.");
                return;
            }
            object boxed = clip;
            property.SetValue(boxed,
                System.Convert.ChangeType(value, property.PropertyType), null);
            clip = (ModelImporterClipAnimation)boxed;
        }

        private static Dictionary<string, float[]> ReadTakeRanges(
            ModelImporter importer)
        {
            try
            {
                System.Reflection.MethodInfo method =
                    typeof(ModelImporter).GetMethod("GetTakeInfos");
                if (method == null) return null;
                object result = method.Invoke(importer, null);
                if (result == null) return null;
                Dictionary<string, float[]> ranges =
                    new Dictionary<string, float[]>();
                System.Collections.IEnumerable entries =
                    result as System.Collections.IEnumerable;
                if (entries == null) return null;
                foreach (object entry in entries)
                {
                    Type entryType = entry.GetType();
                    System.Reflection.PropertyInfo nameProp =
                        entryType.GetProperty("name");
                    System.Reflection.PropertyInfo firstProp =
                        entryType.GetProperty("firstFrame");
                    System.Reflection.PropertyInfo lastProp =
                        entryType.GetProperty("lastFrame");
                    if (nameProp == null || firstProp == null || lastProp == null)
                        continue;
                    string key = nameProp.GetValue(entry, null) as string;
                    if (string.IsNullOrEmpty(key)) continue;
                    ranges[key] = new[]
                    {
                        System.Convert.ToSingle(firstProp.GetValue(entry, null)),
                        System.Convert.ToSingle(lastProp.GetValue(entry, null))
                    };
                }
                return ranges;
            }
            catch (Exception exception)
            {
                Debug.LogWarning("[TF_CMU_RUN] GetTakeInfos failed: " +
                    exception.GetType().Name + " " + exception.Message);
                return null;
            }
        }
    }
}
