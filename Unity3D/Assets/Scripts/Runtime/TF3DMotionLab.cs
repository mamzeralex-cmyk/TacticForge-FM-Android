using UnityEngine;

namespace TacticForge.Unity3D
{
    /// <summary>
    /// Motion Lab: on-device A/B playground for gait inspection. One player
    /// runs a circle on an otherwise frozen pitch (match tactical updates are
    /// gated in the controller, other bodies are kinematic, the ball is
    /// parked). Nothing here runs during a normal match unless the player
    /// opens the lab from the HUD "MOTION LAB" button.
    ///
    /// Drive model: the lab caps the player's own movement motor
    /// (LabSpeedCapOverride) and feeds it targets on a circle, so blend
    /// parameter, playback rate and facing all come from the real match code
    /// paths at exactly the chosen speed. Toggles flip the runtime A/B flags
    /// on the player agent (procedural lean overlay, procedural dribble/kick/
    /// challenge arms, two-bone leg IK, cadence compensation).
    /// </summary>
    [DefaultExecutionOrder(1000)]
    public sealed class TF3DMotionLab : MonoBehaviour
    {
        private const float CircleRadius = 6f;
        private const float FixedStepSeconds = 1f / 60f;
        private static readonly float[] LabSpeeds = { 1.5f, 2.5f, 3.5f, 5.0f };

        private PrototypeMatchController controller;
        private PrototypeFootballerAgent labPlayer;
        private Animator labAnimator;
        private TF3DPerformanceMonitor performanceMonitor;
        private bool active;
        private bool sideCamera;
        private bool sideCameraSnapped;
        private bool paused;
        private int speedIndex = 1;
        private float slowMotion = 1f;
        private float driveSpeed;
        private float cadenceCompensation = 0.65f;
        private Vector3 savedCameraPosition;
        private Quaternion savedCameraRotation;
        private bool cameraSaved;
        private GUIStyle panelStyle;
        private GUIStyle buttonStyle;
        private GUIStyle labelStyle;

        public void Bind(PrototypeMatchController labController)
        {
            controller = labController;
            performanceMonitor = FindFirstObjectByType<TF3DPerformanceMonitor>();
        }

        public void Toggle()
        {
            if (active)
                Deactivate();
            else
                Activate();
        }

        private void Activate()
        {
            if (controller == null)
                return;

            labPlayer = null;
            foreach (PrototypeFootballerAgent player in controller.MotionLabPlayers)
            {
                if (player != null && player.IsHome && player.HybridLocomotionEnabled)
                {
                    labPlayer = player;
                    break;
                }
            }
            if (labPlayer == null)
            {
                foreach (PrototypeFootballerAgent player in controller.MotionLabPlayers)
                {
                    if (player != null && player.HybridLocomotionEnabled)
                    {
                        labPlayer = player;
                        break;
                    }
                }
            }
            if (labPlayer == null)
            {
                foreach (PrototypeFootballerAgent player in controller.MotionLabPlayers)
                {
                    if (player != null && player.IsHome)
                    {
                        labPlayer = player;
                        break;
                    }
                }
            }
            if (labPlayer == null)
            {
                foreach (PrototypeFootballerAgent player in controller.MotionLabPlayers)
                {
                    if (player != null)
                    {
                        labPlayer = player;
                        break;
                    }
                }
            }
            if (labPlayer == null)
            {
                Debug.LogWarning("[TF3D][MOTIONLAB] no player available to drive");
                return;
            }

            labPlayer.SetLocomotionAnimatorEnabled(true);
            Debug.Log("[TF3D][MOTIONLAB] activated player #" +
                labPlayer.ShirtNumber + " hybrid=" +
                labPlayer.HybridLocomotionEnabled);

            labAnimator = labPlayer.GetComponentInChildren<Animator>();

            Transform cam = controller.BroadcastCameraTransform;
            if (cam != null)
            {
                savedCameraPosition = cam.position;
                savedCameraRotation = cam.rotation;
                cameraSaved = true;
            }

            controller.SetMotionLabActive(true);
            foreach (PrototypeFootballerAgent player in controller.MotionLabPlayers)
            {
                if (player != null && player != labPlayer)
                {
                    player.SetBodyKinematic(true);
                    // Hide frozen match players: the lab drives one character on
                    // an empty circle, and standing bodies at the centre spot
                    // crossed the side-camera view during measurement.
                    player.SetVisualActive(false);
                }
            }
            labPlayer.SetBodyKinematic(false);
            controller.ParkBallAtCentreForLab();
            controller.SetBallVisibleForLab(false);

            float startY = labPlayer.transform.position.y;
            labPlayer.TeleportBody(new Vector3(CircleRadius, startY, 0f));
            labPlayer.SetLabBodyVelocity(Vector3.zero);
            labPlayer.SetFacingDirection(new Vector3(0f, 0f, 1f));
            labPlayer.SetTarget(labPlayer.transform.position + new Vector3(0f, 0f, 2f));
            labPlayer.ProceduralLeanEnabled = true;
            labPlayer.ProceduralArmsEnabled = true;
            labPlayer.LegIkEnabled = true;
            cadenceCompensation = 0.65f;
            labPlayer.CadenceCompensationOverride = cadenceCompensation;
            labPlayer.LabSpeedCapOverride = 0f;

            driveSpeed = 0f;
            paused = false;
            slowMotion = 1f;
            Time.timeScale = 1f;
            active = true;
        }

        private void Deactivate()
        {
            if (labPlayer != null)
            {
                labPlayer.SetLabBodyVelocity(Vector3.zero);
                labPlayer.LabSpeedCapOverride = -1f;
                labPlayer.ProceduralLeanEnabled = true;
                labPlayer.ProceduralArmsEnabled = true;
                labPlayer.LegIkEnabled = true;
                labPlayer.CadenceCompensationOverride = -1f;
                labPlayer.SetTarget(labPlayer.transform.position);
            }
            foreach (PrototypeFootballerAgent player in controller.MotionLabPlayers)
            {
                if (player != null)
                {
                    player.SetBodyKinematic(false);
                    player.SetVisualActive(true);
                }
            }
            controller.RestoreBallAfterLab();
            controller.SetBallVisibleForLab(true);
            if (cameraSaved && controller.BroadcastCameraTransform != null)
            {
                controller.BroadcastCameraTransform.position = savedCameraPosition;
                controller.BroadcastCameraTransform.rotation = savedCameraRotation;
            }
            if (performanceMonitor != null)
                performanceMonitor.debugStateLabel = null;
            controller.RestoreMatchSpeedFromLab();
            controller.SetMotionLabActive(false);
            Debug.Log("[TF3D][MOTIONLAB] deactivated");
            active = false;
            paused = false;
        }

        private void AdvanceDrive(float deltaTime)
        {
            driveSpeed = Mathf.MoveTowards(
                driveSpeed, LabSpeeds[speedIndex], 4f * deltaTime);
            labPlayer.LabSpeedCapOverride = driveSpeed;
            Vector3 position = labPlayer.transform.position;
            float angle = Mathf.Atan2(position.z, position.x);
            float lookAhead = Mathf.Max(0.6f, driveSpeed * 0.55f) / CircleRadius;
            float ahead = angle + lookAhead;
            Vector3 targetPoint = new Vector3(
                Mathf.Cos(ahead) * CircleRadius, position.y,
                Mathf.Sin(ahead) * CircleRadius);
            labPlayer.SetTarget(targetPoint);
            Vector3 tangent = new Vector3(-Mathf.Sin(angle), 0f, Mathf.Cos(angle));
            labPlayer.SetFacingDirection(tangent);
        }

        private void StepOnce()
        {
            AdvanceDrive(FixedStepSeconds);
            Vector3 position = labPlayer.transform.position;
            float angle = Mathf.Atan2(position.z, position.x);
            Vector3 tangent = new Vector3(-Mathf.Sin(angle), 0f, Mathf.Cos(angle));
            labPlayer.SetLabBodyVelocity(tangent * driveSpeed);
            Physics.Simulate(FixedStepSeconds);
            if (labAnimator != null)
                labAnimator.Update(FixedStepSeconds);
        }

        private void FixedUpdate()
        {
            if (!active || labPlayer == null || paused)
                return;
            AdvanceDrive(Time.fixedDeltaTime);
        }

        private void Update()
        {
            if (!active)
                return;
            // Android Back (and Escape key) leaves the lab.
            if (Input.GetKeyDown(KeyCode.Escape))
            {
                Deactivate();
                return;
            }
            if (paused)
                return;
            Time.timeScale = slowMotion;
        }

        private void LateUpdate()
        {
            if (!active || labPlayer == null)
                return;

            Transform cam = controller.BroadcastCameraTransform;
            if (cam != null)
            {
                Vector3 agentPosition = labPlayer.transform.position;
                if (sideCamera)
                {
                    Vector3 heading = labPlayer.CurrentVelocity;
                    heading.y = 0f;
                    if (heading.sqrMagnitude < 0.01f)
                    {
                        float angle = Mathf.Atan2(agentPosition.z, agentPosition.x);
                        heading = new Vector3(-Mathf.Sin(angle), 0f, Mathf.Cos(angle));
                    }
                    heading.Normalize();
                    Vector3 right = Vector3.Cross(Vector3.up, heading);
                    // The broadcast camera uses a narrow telephoto FOV (about
                    // 22 degrees horizontal), so a 7 m side offset cropped the
                    // 2.16 m player out of frame. 16 m keeps the whole body and
                    // the ground contact patch inside the measured frame.
                    Vector3 desired = agentPosition + right * 16f +
                        new Vector3(0f, 3f, 0f);
                    if (!sideCameraSnapped)
                    {
                        // Snap on the first side-camera frame: lerping in from
                        // the far broadcast position left the camera inside the
                        // centre-spot group for the first screenshots.
                        cam.position = desired;
                        sideCameraSnapped = true;
                    }
                    else
                    {
                        float blend = 1f - Mathf.Exp(-8f * Time.unscaledDeltaTime);
                        cam.position = Vector3.Lerp(cam.position, desired, blend);
                    }
                    cam.LookAt(agentPosition + new Vector3(0f, 1.05f, 0f));
                }
                else if (cameraSaved)
                {
                    cam.position = savedCameraPosition;
                    cam.rotation = savedCameraRotation;
                }
            }

            if (performanceMonitor != null)
            {
                float animatorRate = labPlayer.AnimatorPlaybackSpeed;
                performanceMonitor.debugStateLabel =
                    "LAB " + labPlayer.GetAnimatorStateDebug() +
                    " v=" + labPlayer.CurrentVelocity.magnitude.ToString("0.0") +
                    " rate=" + (animatorRate >= 0f
                        ? animatorRate : labPlayer.LocomotionPlaybackRate)
                        .ToString("0.00") +
                    " comp=" + cadenceCompensation.ToString("0.00");
            }
        }

        private void OnGUI()
        {
            if (!active || labPlayer == null)
                return;

            if (panelStyle == null)
            {
                panelStyle = new GUIStyle(GUI.skin.box);
                buttonStyle = new GUIStyle(GUI.skin.button);
                buttonStyle.fontSize = Mathf.Clamp(Screen.width / 72, 12, 20);
                labelStyle = new GUIStyle(GUI.skin.label);
                labelStyle.fontSize = Mathf.Clamp(Screen.width / 72, 12, 20);
                labelStyle.normal.textColor = Color.white;
            }

            float panelWidth = Mathf.Min(Screen.width * 0.44f, 560f);
            float panelX = 12f;
            float panelY = Screen.height * 0.16f;
            float rowH = Mathf.Max(36f, Screen.height * 0.052f);
            GUI.Box(new Rect(panelX, panelY, panelWidth, rowH * 8.1f),
                GUIContent.none, panelStyle);

            GUI.Label(new Rect(panelX + 10f, panelY + 4f, panelWidth - 20f, rowH * 0.8f),
                "MOTION LAB — player #" + labPlayer.ShirtNumber, labelStyle);

            float speedButtonWidth = (panelWidth - 20f) / LabSpeeds.Length;
            for (int i = 0; i < LabSpeeds.Length; i++)
            {
                string text = (i == speedIndex ? ">" : "") +
                    LabSpeeds[i].ToString("0.0") + " m/s";
                if (GUI.Button(new Rect(panelX + 10f + i * speedButtonWidth,
                        panelY + rowH * 0.95f, speedButtonWidth - 4f, rowH * 0.85f),
                        text, buttonStyle))
                {
                    speedIndex = i;
                    Debug.Log("[TF3D][MOTIONLAB] speed=" +
                        LabSpeeds[i].ToString("0.0"));
                }
            }

            float halfWidth = (panelWidth - 20f) * 0.5f;
            if (GUI.Button(new Rect(panelX + 10f, panelY + rowH * 1.95f,
                    halfWidth - 4f, rowH * 0.85f),
                    (!sideCamera ? ">" : "") + "Game camera", buttonStyle))
            {
                sideCamera = false;
                sideCameraSnapped = false;
                Debug.Log("[TF3D][MOTIONLAB] camera=game");
            }
            if (GUI.Button(new Rect(panelX + 10f + halfWidth, panelY + rowH * 1.95f,
                    halfWidth - 4f, rowH * 0.85f),
                    (sideCamera ? ">" : "") + "Side camera", buttonStyle))
            {
                sideCamera = true;
                sideCameraSnapped = false;
                Debug.Log("[TF3D][MOTIONLAB] camera=side");
            }

            float timeButtonWidth = (panelWidth - 20f) / 5f;
            string[] timeLabels = { "0.1x", "0.25x", "1x", "Pause", "Step" };
            for (int i = 0; i < timeLabels.Length; i++)
            {
                if (GUI.Button(new Rect(panelX + 10f + i * timeButtonWidth,
                        panelY + rowH * 2.95f, timeButtonWidth - 4f, rowH * 0.85f),
                        timeLabels[i], buttonStyle))
                {
                    if (i == 0) { slowMotion = 0.1f; paused = false; }
                    else if (i == 1) { slowMotion = 0.25f; paused = false; }
                    else if (i == 2) { slowMotion = 1f; paused = false; }
                    else if (i == 3)
                    {
                        paused = !paused;
                        if (paused) Time.timeScale = 0f;
                        Debug.Log("[TF3D][MOTIONLAB] paused=" + paused);
                    }
                    else if (paused)
                    {
                        StepOnce();
                        Debug.Log("[TF3D][MOTIONLAB] step");
                    }
                }
            }

            float toggleWidth = (panelWidth - 20f) / 3f;
            bool leanToggle = GUI.Toggle(
                new Rect(panelX + 10f, panelY + rowH * 3.95f, toggleWidth, rowH * 0.85f),
                labPlayer.ProceduralLeanEnabled,
                (labPlayer.ProceduralLeanEnabled ? ">" : "") + "Lean overlay", labelStyle);
            if (leanToggle != labPlayer.ProceduralLeanEnabled)
            {
                labPlayer.ProceduralLeanEnabled = leanToggle;
                Debug.Log("[TF3D][MOTIONLAB] lean=" + leanToggle);
            }
            bool armsToggle = GUI.Toggle(
                new Rect(panelX + 10f + toggleWidth, panelY + rowH * 3.95f,
                    toggleWidth, rowH * 0.85f),
                labPlayer.ProceduralArmsEnabled,
                (labPlayer.ProceduralArmsEnabled ? ">" : "") + "Proc. arms", labelStyle);
            if (armsToggle != labPlayer.ProceduralArmsEnabled)
            {
                labPlayer.ProceduralArmsEnabled = armsToggle;
                Debug.Log("[TF3D][MOTIONLAB] arms=" + armsToggle);
            }
            bool ikToggle = GUI.Toggle(
                new Rect(panelX + 10f + toggleWidth * 2f, panelY + rowH * 3.95f,
                    toggleWidth, rowH * 0.85f),
                labPlayer.LegIkEnabled,
                (labPlayer.LegIkEnabled ? ">" : "") + "Leg IK", labelStyle);
            if (ikToggle != labPlayer.LegIkEnabled)
            {
                labPlayer.LegIkEnabled = ikToggle;
                Debug.Log("[TF3D][MOTIONLAB] ik=" + ikToggle);
            }

            GUI.Label(new Rect(panelX + 10f, panelY + rowH * 4.9f,
                    panelWidth - 20f, rowH * 0.7f),
                "Cadence compensation " + cadenceCompensation.ToString("0.00"), labelStyle);
            float newCompensation = GUI.HorizontalSlider(
                new Rect(panelX + 10f, panelY + rowH * 5.55f,
                    panelWidth - 20f, rowH * 0.7f),
                cadenceCompensation, 0.5f, 1.0f);
            if (!Mathf.Approximately(newCompensation, cadenceCompensation))
            {
                cadenceCompensation = newCompensation;
                labPlayer.CadenceCompensationOverride = newCompensation;
            }

            float panelRate = labPlayer.AnimatorPlaybackSpeed;
            string stateText = labPlayer.GetAnimatorStateDebug()
                .Replace("HumanArmature|HumanArmature|", "")
                .Replace("TF_Locomotion_", "");
            GUI.Label(new Rect(panelX + 10f, panelY + rowH * 6.35f,
                    panelWidth - 20f, rowH * 0.7f),
                stateText +
                "  v=" + labPlayer.CurrentVelocity.magnitude.ToString("0.00") + " m/s" +
                "  rate=" + (panelRate >= 0f
                    ? panelRate : labPlayer.LocomotionPlaybackRate).ToString("0.00") +
                (paused ? "  PAUSED" : ""), labelStyle);

            if (GUI.Button(new Rect(panelX + 10f, panelY + rowH * 7.1f,
                    panelWidth - 20f, rowH * 0.85f),
                    "< BACK TO MATCH", buttonStyle))
            {
                Deactivate();
            }
        }
    }
}
