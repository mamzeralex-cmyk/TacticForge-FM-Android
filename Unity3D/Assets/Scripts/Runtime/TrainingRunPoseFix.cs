using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Training-mode run pose cleanup, layered on the Animator exactly like
    /// the match's RUN FIX (PrototypeMatchController.ApplyRunFix) but scoped
    /// to the single training player so match code stays untouched.
    ///
    /// Why: the measured KayKit Running_A/B clips (diagnostics/
    /// locomotion-comparison/comparison.csv, Sports_Male_02 retarget) carry
    /// ~55-58 deg mean upper-arm abduction and 12-15 deg torso lean. At full
    /// run amount this component keeps only 40% of each arm's sideways tilt
    /// (mean lands near 10-12 deg) with a hard 20 deg peak cap, rotates the
    /// spine chain back toward 8 deg lean at jog / 15 deg at sprint, and
    /// caps thigh abduction at 15 deg so the legs do not splay. Swing plane
    /// and elbow/knee flexion are preserved: every fix is a rigid rotation
    /// at the joint root.
    /// </summary>
    [DefaultExecutionOrder(200)]
    [DisallowMultipleComponent]
    public sealed class TrainingRunPoseFix : MonoBehaviour
    {
        public PlayableFootballerController Player;
        public Animator AnimatorComponent;

        private float runFixSmoothAmount;

        /// <summary>Current blended correction amount (0 = untouched clip pose).</summary>
        public float Amount { get { return runFixSmoothAmount; } }

        /// <summary>Worst pre-fix arm abduction this frame (diagnostics).</summary>
        public float LastWorstArmAbductionDeg { get; private set; }

        private void Awake()
        {
            if (AnimatorComponent == null)
                AnimatorComponent = GetComponentInChildren<Animator>(true);
        }

        private void LateUpdate()
        {
            ApplyRunFix();
        }

        private void ApplyRunFix()
        {
            if (AnimatorComponent == null || Player == null)
                return;
            // Football action clips (receive/shoot) own the pose.
            if (Player.IsActionActive)
                return;

            float normalizedSpeed = Mathf.Clamp01(
                Player.Speed / Mathf.Max(Player.MaxSpeed, 0.1f));
            float targetAmount = Mathf.SmoothStep(0.35f, 0.65f, normalizedSpeed);
            runFixSmoothAmount = Mathf.MoveTowards(runFixSmoothAmount,
                targetAmount, Mathf.Max(0f, Time.deltaTime) * 3f);
            float amount = runFixSmoothAmount;
            if (amount <= 0.001f)
            {
                LastWorstArmAbductionDeg = 0f;
                return;
            }

            Transform hips = AnimatorComponent.GetBoneTransform(
                HumanBodyBones.Hips);
            Transform chest = AnimatorComponent.GetBoneTransform(
                HumanBodyBones.UpperChest);
            if (chest == null)
                chest = AnimatorComponent.GetBoneTransform(
                    HumanBodyBones.Chest);
            if (hips == null || chest == null)
                return;

            Vector3 torsoUp = chest.position - hips.position;
            if (torsoUp.sqrMagnitude < 0.0001f)
                return;
            torsoUp.Normalize();
            Vector3 forward = hips.forward;
            forward -= torsoUp * Vector3.Dot(forward, torsoUp);
            if (forward.sqrMagnitude < 0.0001f)
                return;
            forward.Normalize();
            Vector3 side = Vector3.Cross(torsoUp, forward).normalized;

            // Torso lean reduction about the hips pivot (same constants as
            // the match RUN FIX: 8 deg jog -> 15 deg sprint).
            float currentLean = Vector3.Angle(Vector3.up, torsoUp);
            float sprintAmount = Mathf.SmoothStep(0.62f, 1.0f, normalizedSpeed);
            float targetLean = Mathf.Lerp(8f, 15f, sprintAmount);
            float excessLean = Mathf.Max(0f, currentLean - targetLean) * amount;
            if (excessLean > 0.01f)
            {
                Quaternion leanCorrection =
                    Quaternion.AngleAxis(-excessLean, side);
                Transform[] spineChain =
                {
                    AnimatorComponent.GetBoneTransform(HumanBodyBones.Spine),
                    AnimatorComponent.GetBoneTransform(HumanBodyBones.Chest),
                    AnimatorComponent.GetBoneTransform(HumanBodyBones.UpperChest)
                };
                // Snapshot first: writing a parent bone moves its children.
                Vector3[] snapshotPositions = new Vector3[spineChain.Length];
                Quaternion[] snapshotRotations = new Quaternion[spineChain.Length];
                for (int i = 0; i < spineChain.Length; i++)
                {
                    snapshotPositions[i] = spineChain[i] != null
                        ? spineChain[i].position : Vector3.zero;
                    snapshotRotations[i] = spineChain[i] != null
                        ? spineChain[i].rotation : Quaternion.identity;
                }
                Vector3 hipsPosition = hips.position;
                for (int i = 0; i < spineChain.Length; i++)
                {
                    Transform bone = spineChain[i];
                    if (bone == null)
                        continue;
                    bool duplicate = false;
                    for (int j = 0; j < i; j++)
                    {
                        if (spineChain[j] == bone)
                        {
                            duplicate = true;
                            break;
                        }
                    }
                    if (duplicate)
                        continue;
                    bone.position = hipsPosition + leanCorrection *
                        (snapshotPositions[i] - hipsPosition);
                    bone.rotation = leanCorrection * snapshotRotations[i];
                }

                // Refresh the torso frame after the lean correction.
                torsoUp = chest.position - hips.position;
                if (torsoUp.sqrMagnitude < 0.0001f)
                    return;
                torsoUp.Normalize();
                forward = hips.forward;
                forward -= torsoUp * Vector3.Dot(forward, torsoUp);
                if (forward.sqrMagnitude < 0.0001f)
                    return;
                forward.Normalize();
                side = Vector3.Cross(torsoUp, forward).normalized;
            }

            LastWorstArmAbductionDeg = 0f;
            ApplyArmFix(true, side, amount);
            ApplyArmFix(false, side, amount);
            ApplyLegFix(true, side, amount);
            ApplyLegFix(false, side, amount);
        }

        private void ApplyArmFix(bool leftSide, Vector3 side, float amount)
        {
            Transform shoulder = AnimatorComponent.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftUpperArm : HumanBodyBones.RightUpperArm);
            Transform elbow = AnimatorComponent.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftLowerArm : HumanBodyBones.RightLowerArm);
            Transform hips = AnimatorComponent.GetBoneTransform(
                HumanBodyBones.Hips);
            if (shoulder == null || elbow == null || hips == null)
                return;

            Vector3 armDirection = elbow.position - shoulder.position;
            if (armDirection.sqrMagnitude < 0.0001f)
                return;
            armDirection.Normalize();

            float outwardSign = Mathf.Sign(
                Vector3.Dot(shoulder.position - hips.position, side));
            if (Mathf.Abs(outwardSign) < 0.01f)
                return;
            float lateralNow = Mathf.Asin(Mathf.Clamp(
                Vector3.Dot(armDirection, side) * outwardSign, -1f, 1f)) *
                Mathf.Rad2Deg;
            if (lateralNow > LastWorstArmAbductionDeg)
                LastWorstArmAbductionDeg = lateralNow;
            if (lateralNow <= 0.5f)
                return;

            // Keep 40% of the sideways component at full run amount (mean
            // lands near 10-12 deg) and hard-cap the peak at 20 deg.
            float lateralTarget = lateralNow * (1f - 0.6f * amount);
            float peakCap = Mathf.Lerp(90f, 20f, amount);
            lateralTarget = Mathf.Min(lateralTarget, peakCap);
            if (lateralTarget >= lateralNow - 0.05f)
                return;

            float sideComponentNow = Vector3.Dot(armDirection, side);
            float sideComponentTarget =
                outwardSign * Mathf.Sin(lateralTarget * Mathf.Deg2Rad);
            Vector3 desiredDirection = armDirection +
                side * (sideComponentTarget - sideComponentNow);
            if (desiredDirection.sqrMagnitude < 0.0001f)
                return;
            desiredDirection.Normalize();

            // Rigid rotation at the shoulder: swing plane ratio and elbow
            // angle are preserved, only the sideways tilt shrinks.
            Quaternion correction = Quaternion.FromToRotation(
                armDirection, desiredDirection);
            shoulder.rotation = correction * shoulder.rotation;
        }

        private void ApplyLegFix(bool leftSide, Vector3 side, float amount)
        {
            Transform thigh = AnimatorComponent.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftUpperLeg : HumanBodyBones.RightUpperLeg);
            Transform knee = AnimatorComponent.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftLowerLeg : HumanBodyBones.RightLowerLeg);
            Transform hips = AnimatorComponent.GetBoneTransform(
                HumanBodyBones.Hips);
            if (thigh == null || knee == null || hips == null)
                return;

            Vector3 legDirection = knee.position - thigh.position;
            if (legDirection.sqrMagnitude < 0.0001f)
                return;
            legDirection.Normalize();

            float outwardSign = Mathf.Sign(
                Vector3.Dot(thigh.position - hips.position, side));
            if (Mathf.Abs(outwardSign) < 0.01f)
                return;
            float lateralNow = Mathf.Asin(Mathf.Clamp(
                Vector3.Dot(legDirection, side) * outwardSign, -1f, 1f)) *
                Mathf.Rad2Deg;
            if (lateralNow <= 0.5f)
                return;

            // Legs stay near the sagittal plane: keep 45% of any sideways
            // tilt at full run amount and hard-cap the peak at 15 deg.
            // Knee flexion is untouched (rigid rotation at the hip only).
            float lateralTarget = lateralNow * (1f - 0.55f * amount);
            float peakCap = Mathf.Lerp(90f, 15f, amount);
            lateralTarget = Mathf.Min(lateralTarget, peakCap);
            if (lateralTarget >= lateralNow - 0.05f)
                return;

            float sideComponentNow = Vector3.Dot(legDirection, side);
            float sideComponentTarget =
                outwardSign * Mathf.Sin(lateralTarget * Mathf.Deg2Rad);
            Vector3 desiredDirection = legDirection +
                side * (sideComponentTarget - sideComponentNow);
            if (desiredDirection.sqrMagnitude < 0.0001f)
                return;
            desiredDirection.Normalize();

            Quaternion correction = Quaternion.FromToRotation(
                legDirection, desiredDirection);
            thigh.rotation = correction * thigh.rotation;
        }
    }
}
