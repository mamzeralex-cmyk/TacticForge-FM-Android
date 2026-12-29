using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace TacticForge.Unity3D
{
    public enum PrototypeFootSide
    {
        Left,
        Right
    }

    public enum PrototypeKickStyle
    {
        InsideFootPass,
        DrivenInstep,
        LoftedInstep,
        InstepShot,
        OutsideFootTouch,
        OutsideFootPass,
        FinesseShot,
        ChipShot,
        VolleyInstep
    }

    public enum PrototypeReceiveSurface
    {
        InsideFoot,
        OutsideFoot,
        Thigh,
        Chest,
        Head
    }

    public enum PrototypeFirstTouchIntent
    {
        Cushion,
        TouchIntoSpace,
        Shield,
        TurnOut,
        AerialSettle
    }

    public enum PrototypeChallengeType
    {
        Contain,
        PokeTackle,
        StandingBlock,
        ShoulderDuel,
        SlideTackle,
        ShotBlock
    }

    public enum PrototypeAerialAction
    {
        HeaderPass,
        HeaderClearance,
        HeaderShot,
        FlickOn,
        GoalkeeperClaim,
        GoalkeeperPunch
    }

    /// <summary>
    /// Builds a lightweight, self-contained 3D football broadcast prototype at runtime.
    /// Geometry is procedural so the first APK does not depend on licensed third-party assets.
    /// </summary>
    [DefaultExecutionOrder(-200)]
    public sealed class PrototypeMatchController : MonoBehaviour
    {
        private enum MatchPeriod
        {
            FirstHalf,
            HalfTime,
            SecondHalf,
            FullTime
        }

        private const float MatchHalfDurationSeconds = 45f * 60f;
        private const float MatchFullDurationSeconds = 90f * 60f;
        private const float MatchClockSecondsPerSimulationSecond = 15f;
        private const float HalfTimeBreakUnscaledSeconds = 4f;

        private sealed class CentreKickoffPassResult
        {
            public bool Controlled;
            public bool Intercepted;
            public PrototypeFootballerAgent ControllingPlayer;
        }

        private MatchPeriod matchPeriod = MatchPeriod.FirstHalf;
        private float halfTimeBreakRemaining;

        private const float PitchLength = 105f;
        private const float PitchWidth = 68f;
        private const float GoalLineZ = 52.5f;
        private const float GoalDepth = 2.5f;
        private const float GoalInsideHalfWidth = 3.66f;
        private const float GoalClearHeight = 2.44f;
        private const float BallRadius = 0.11f;
        // The match ball stays regulation-sized for physics, while its TV-camera
        // render is enlarged modestly so it remains trackable on a phone display.
        private const float BallVisualDiameter = 0.275f;
        private const float BallAirDensity = 1.225f;
        private const float BallCrossSectionArea = 0.038013f;
        // Ground-pass solver remains calibrated against this coefficient.
        // Airborne drag uses the measured speed-dependent drag-crisis curve below.
        private const float BallDragCoefficient = 0.22f;
        private const float BallDragTransitionSpeed = 12.19f;
        private const float BallDragTransitionSlope = 1.309f;
        private const float BallMinimumAirDragCoefficient = 0.155f;
        private const float BallMaximumMagnusCoefficient = 0.32f;
        private const float BallRollingResistanceAcceleration = 0.22f;
        private const float BallGroundContactVerticalSpeed = 0.45f;
        private const float GroundBallControlContactTolerance = 0.30f;
        private const float AerialBallControlContactTolerance = 0.38f;
        private const float DribbleControlGraceSeconds = 0.28f;
        // Aim the ball at the receiving boot's natural contact lane, not the
        // centre of the receiver's pelvis. This removes the common pass-behind-foot miss.
        // Low side-line TV camera calibrated from the supplied 16:9 reference:
        // approximately 14.4 degrees downward, a 26.2-degree wide horizontal lens,
        // and roughly 53 metres of pitch length across the screen at midfield.
        // Zoom tightens near the attacking area without changing the regulation pitch.
        // Only the visual camera moves; pitch dimensions and player physics stay fixed.
        private const float BroadcastCameraBaseX = 110f;
        private const float BroadcastCameraBaseY = 28.2f;
        private const float BroadcastCameraLookAheadMeters = 10f;
        private const float BroadcastCameraWideBaseX = 112f;
        private const float BroadcastCameraWideBaseY = 28.9f;
        private const float BroadcastCameraWideLookAheadMeters = 10f;
        private const float BroadcastCameraMaxPanZ = 52f;
        private const float BroadcastCameraGoalFocusFactor = 0.08f;
        private const float BroadcastCameraVelocityLookAheadTime = 0.55f;
        private const float BroadcastCameraSmoothTime = 0.55f;
        private const float BroadcastCameraMaxFocusX = 4.5f;
        private const float BroadcastCameraFocusXFactor = 0.11f;
        private const float BroadcastCameraFocusXSmoothTime = 0.62f;
        private const float BroadcastCameraZoomInGoalDistance = 12f;
        private const float BroadcastCameraZoomOutGoalDistance = 56f;
        private const float BroadcastCameraZoomSmoothTime = 0.82f;
        private const float BroadcastCameraAttackDirectionSmoothTime = 1.65f;
        private const float BroadcastCameraTightHorizontalFov = 22f;
        private const float BroadcastCameraWideHorizontalFov = 26.2f;

        [Header("Team attacking instructions")]
        [SerializeField, Range(0f, 1f)] private float attackWidthInstruction = 0.62f;
        [SerializeField, Range(0f, 1f)] private float attackDirectnessInstruction = 0.48f;
        [SerializeField, Range(0f, 1f)] private float attackTempoInstruction = 0.58f;
        [SerializeField, Range(0f, 1f)] private float attackDribbleFreedomInstruction = 0.50f;
        [SerializeField, Range(0f, 1f)] private float attackCrossingInstruction = 0.46f;

        private enum OutOfPlayRestartType
        {
            ThrowIn,
            CornerKick,
            GoalKick
        }

        private enum PrototypeCornerRoutine
        {
            NearPostInswinger,
            FarPostOutswinger,
            PenaltySpotDelivery,
            ShortCorner,
            LowCutback
        }

        private enum PrototypeFreeKickRoutine
        {
            NearPost,
            FarPost,
            PenaltySpot,
            LowCutback,
            ShortPass
        }

        private readonly List<PrototypeFootballerAgent> homeTeam = new List<PrototypeFootballerAgent>();
        private readonly List<PrototypeFootballerAgent> awayTeam = new List<PrototypeFootballerAgent>();
        private static readonly PrototypeDecisionPlayer[] EmptyDecisionPlayers =
            new PrototypeDecisionPlayer[0];
        private PrototypeDecisionPlayer[] homeDecisionPlayerBuffer =
            new PrototypeDecisionPlayer[11];
        private PrototypeDecisionPlayer[] awayDecisionPlayerBuffer =
            new PrototypeDecisionPlayer[11];
        private readonly List<PrototypeFootballerAgent> homeBench = new List<PrototypeFootballerAgent>();
        private readonly List<PrototypeFootballerAgent> awayBench = new List<PrototypeFootballerAgent>();
        private readonly HashSet<PrototypeFootballerAgent> permanentlySubstitutedOut =
            new HashSet<PrototypeFootballerAgent>();
        private readonly List<Vector3> pitchMarkingVertices = new List<Vector3>();
        private readonly List<int> pitchMarkingTriangles = new List<int>();

        private Material grassMaterial;
        private Material lineMaterial;
        private Material homeMaterial;
        private Material awayMaterial;
        private Material homeKeeperMaterial;
        private Material awayKeeperMaterial;
        private Material skinMaterial;
        private Material kitShortsMaterial;
        private Material kitTrimMaterial;
        private Material jerseyNumberHomeMaterial;
        private Material jerseyNumberAwayMaterial;
        private Material homeSockMaterial;
        private Material awaySockMaterial;
        private Material eyeIrisMaterial;
        private Material[] bootMaterials;
        private Material[] skinToneMaterials;
        private Material[] hairToneMaterials;
        private readonly Dictionary<string, Mesh> footballerMeshCache =
            new Dictionary<string, Mesh>();
        // One segmented mesh is shared by the full roster. The source FBX has a
        // single Material_0 slot, so semantic regions must be split by triangles.
        private readonly Dictionary<Mesh, Mesh> riggedKitMeshCache =
            new Dictionary<Mesh, Mesh>();
        private readonly Dictionary<Mesh, int[]> riggedKitTriangleCountsCache =
            new Dictionary<Mesh, int[]>();
        private const int RiggedPlayerSkinSlot = 0;
        private const int RiggedPlayerShirtSlot = 1;
        private const int RiggedPlayerShortsSlot = 2;
        private const int RiggedPlayerHairSlot = 3;
        private const int RiggedPlayerKitSlotCount = 4;
        // Baseline Android rendering disables shadow maps entirely. Ambient
        // Trilight lighting keeps player volume without the full-pitch shadow pass.
        private const int MobilePlayerShadowBudget = 0;
        private const float MobileShadowBudgetInterval = 0.40f;
        private const float MobileShadowDistance = 0f;
        private const float MobileRenderScale = 0.70f;
        private const float MobileFullDetailAnimationRadius = 30f;
        internal const float MobileFullDetailAnimationRadiusSquared =
            MobileFullDetailAnimationRadius * MobileFullDetailAnimationRadius;
        private const float FarPlayerVisualScaleIntervalSeconds = 0.25f;
        private RenderTexture mobileMatchRenderTexture;
        private int mobileMatchRenderTextureScreenWidth;
        private int mobileMatchRenderTextureScreenHeight;
        private bool mobileMatchRenderTextureCreationFailed;
        private readonly List<PrototypeFootballerAgent> mobileShadowBudgetPlayers =
            new List<PrototypeFootballerAgent>(34);
        private readonly List<SkinnedMeshRenderer> mobileShadowBudgetRenderers =
            new List<SkinnedMeshRenderer>(34);
        private readonly int[] mobileShadowTopPlayerIndices =
            new int[MobilePlayerShadowBudget];
        private readonly float[] mobileShadowTopPlayerDistances =
            new float[MobilePlayerShadowBudget];
        private float nextMobileShadowBudgetUpdate;
        private int anatomicalFootballerModelsBuilt;
        private int riggedBenchFootballerModelsBuilt;
        private Material ballMaterial;
        private Material darkMaterial;
        private Material standMaterial;
        private Material crowdMaterial;
        private readonly List<MeshRenderer> stadiumCrowdRenderers = new List<MeshRenderer>();
        private MaterialPropertyBlock crowdPropertyBlock;
        private float crowdCheerUntil;
        private float crowdCheerStrength = 0.16f;
        private float nextStadiumCrowdUpdateTime;
        private const float StadiumCrowdUpdateInterval = 0.10f;
        private Transform ball;
        private Transform ballVisualRoot;
        private Rigidbody ballBody;
        private float ballVisualDiameter = BallVisualDiameter;
        private Vector3 previousBallVisualPosition;
        private bool hasPreviousBallVisualPosition;
        private PhysicsMaterial ballPhysicsMaterial;
        private PhysicsMaterial goalFramePhysicsMaterial;
        private PhysicsMaterial turfPhysicsMaterial;
        private PhysicsMaterial goalkeeperPhysicsMaterial;
        private PhysicsMaterial playerPhysicsMaterial;
        private PhysicsMaterial netPhysicsMaterial;
        private bool shotInProgress;
        private bool goalAwardedForCurrentShot;
        private bool shotGoalkeeperContact;
        private bool shotGoalkeeperCaught;
        private bool shotDefenderBlocked;
        private bool activeShotHomeTeam;
        private int activeShotDirection;
        private PrototypeFootballerAgent activeShotShooter;
        private Vector3 previousPhysicsBallPosition;
        private bool hasPreviousPhysicsBallPosition;
        private PrototypeGoalNet positiveGoalNet;
        private PrototypeGoalNet negativeGoalNet;
        private Transform broadcastCamera;
        private Camera broadcastCameraComponent;
        private float sharedPlayerVisualScale = 1f;
        private float broadcastCameraPanZ;
        private float broadcastCameraPanVelocity;
        private float broadcastCameraFocusX;
        private float broadcastCameraFocusXVelocity;
        private float broadcastCameraZoom = 1f;
        private float broadcastCameraZoomVelocity;
        private float broadcastCameraAttackDirection = 1f;
        private float broadcastCameraAttackDirectionVelocity;
        private float lastBroadcastAspect = -1f;
        private float lastBroadcastZoom = -1f;
        private Transform staticGeometryRoot;
        private bool useStaticGeometryRoot;
        private bool buildingBenchRosters;
        private PrototypeFootballerAgent ballOwner;
        private bool homePossession = true;
        private bool passInProgress;
        private bool ballCarrierDribbleActive;
        private float nextBallTouchTime;
        private bool ballDribbleTouchPending;
        private float ballDribbleTouchStartedAt;
        private float dribbleControlLostAt = -1f;
        private float pendingDribbleContactAt;
        private PrototypeFootSide pendingDribbleFoot;
        private PrototypeKickStyle pendingDribbleStyle;
        private float pendingDribbleControlQuality;
        private Vector3 pendingDribbleDirection;
        private float pendingDribblePressure;
        private Vector3 pendingDribbleEscapeDirection;
        private float firstTouchUntil;
        private int homeScore;
        private int awayScore;
        private float nextPassTime;
        private float nextTackleEvaluationTime;
        private float nextAerialAttemptTime;
        private bool aerialResolutionInProgress;
        private bool challengeResolutionInProgress;
        private bool advantageActive;
        private bool advantageHomeTeam;
        private float advantageStartedAt;
        private Vector3 advantageRestartPosition;
        private Vector3 advantageInitialBallPosition;
        private PrototypeFootballerAgent advantageOffender;
        private PrototypeFootballerAgent advantageFouledPlayer;
        private bool advantageStraightRed;
        private bool advantageCaution;
        private float advantageFromBehind;
        private PrototypeFootballerAgent pendingAdvantageOffender;
        private bool pendingAdvantageStraightRed;
        private bool pendingAdvantageCaution;
        private readonly HashSet<int> offsideAtLastKick =
            new HashSet<int>();
        private bool offsideSnapshotValid;
        private bool offsideSnapshotHomeAttack;
        private PrototypeFootballerAgent lastOffsideKicker;
        private int homeSubstitutionsUsed;
        private int awaySubstitutionsUsed;
        private const int MaximumSubstitutionsPerTeam = 5;
        private const float TacticalDecisionInterval = 0.25f;
        private const float TackleEvaluationInterval = 0.06f;
        private static readonly float[] MatchSpeedMultipliers =
            { 1f, 1.5f, 2f, 3f };
        private static readonly string[] MatchSpeedLabels =
            { "1x", "1.5x", "2x", "3x" };
        private int selectedMatchSpeedIndex;
        private const float MobileMatchFixedDeltaTime = 0.02f;
        private const float MobileMaximumAllowedDeltaTime = 0.10f;
        private float originalFixedDeltaTime;
        private float originalMaximumDeltaTime;
        private float matchBaseFixedDeltaTime = MobileMatchFixedDeltaTime;
        private float nextTacticalDecisionTime;
        private Vector3 lastObservedBallPosition;
        private Vector3 observedBallVelocity;
        private bool hasObservedBallPosition;
        private PrototypeTeamTacticalPlan homeTeamPlanCache;
        private PrototypeTeamTacticalPlan awayTeamPlanCache;
        private Vector3 homeTeamPlanBallPosition;
        private Vector3 awayTeamPlanBallPosition;
        private float homeTeamPlanNextRefresh;
        private float awayTeamPlanNextRefresh;
        private bool homeTeamPlanPossession;
        private bool awayTeamPlanPossession;
        private bool homeTeamPlanInitialized;
        private bool awayTeamPlanInitialized;
        private PrototypeFootballerAgent intendedReceiver;
        private readonly HashSet<PrototypeFootballerAgent> cornerRoutineLockedPlayers =
            new HashSet<PrototypeFootballerAgent>();
        private readonly HashSet<PrototypeFootballerAgent> centreKickoffLockedPlayers =
            new HashSet<PrototypeFootballerAgent>();
        private bool centreKickoffSequenceActive;
        private float cornerRoutineLockUntil;
        private bool looseBall;
        private bool lastTouchHomeTeam = true;
        private bool deadBallRestartInProgress;
        private float looseBallStartedAt = -1f;
        private float nextFoulEvaluationTime;
        private readonly Dictionary<int, int> yellowCardsByPlayer =
            new Dictionary<int, int>();
        private readonly HashSet<int> sentOffPlayerIds =
            new HashSet<int>();
        private int homeYellowCards;
        private int awayYellowCards;
        private int homeRedCards;
        private int awayRedCards;
        private float matchSeconds;
        private string lastActionLabel = "KICK-OFF";
        private GUIStyle hudBoxStyle;
        private GUIStyle hudTextStyle;
        private GUIStyle hudClockStyle;
        private GUIStyle hudSpeedButtonStyle;
        private GUIStyle hudSpeedSelectedButtonStyle;
        private string startupError;
        private TF3DPerformanceMonitor performanceMonitor;
        private float nextPoseDiagnosticTime;
        private bool matchPaused;
        private float nextPlayerVisibilityCheck;
        private float nextFarPlayerVisualScaleUpdate;
        private int lastPlayerVisibilityCount = -1;
        private int lastPlayerOverlapPairs = -1;
        private int lastPlayersFullyOnScreen = -1;
        private int lastPlayersBelowReadableHeight = -1;
        private int lastPlayersWithoutVisibleRenderer = -1;
        private int lastPlayersMissingVisualRoot = -1;
        private float lastMinimumPlayerPixelHeight = -1f;

        private void Awake()
        {
            performanceMonitor = GetComponent<TF3DPerformanceMonitor>();
            if (performanceMonitor == null)
                performanceMonitor = gameObject.AddComponent<TF3DPerformanceMonitor>();

            // Ball/player calibration validates a fixed step between 0.015 and
            // 0.025 game-seconds. Keep Unity's calibrated 0.02-second (50 Hz) step;
            // render pacing is independent and remains targeted at 30 FPS.
            // Cap long-frame catch-up so an overloaded frame cannot trigger an
            // unbounded burst of physics and per-player FixedUpdate calls.
            originalFixedDeltaTime = Time.fixedDeltaTime;
            originalMaximumDeltaTime = Time.maximumDeltaTime;
            matchBaseFixedDeltaTime = MobileMatchFixedDeltaTime;
            Time.fixedDeltaTime = matchBaseFixedDeltaTime;
            Time.maximumDeltaTime = MobileMaximumAllowedDeltaTime;
            Time.timeScale = 1f;
            selectedMatchSpeedIndex = 0;

            // Lock the runtime player to landscape before the first rendered frame.
            Screen.autorotateToPortrait = false;
            Screen.autorotateToPortraitUpsideDown = false;
            Screen.autorotateToLandscapeLeft = true;
            Screen.autorotateToLandscapeRight = true;
            Screen.orientation = ScreenOrientation.LandscapeLeft;
        }

        private void OnDestroy()
        {
            // Do not leak fast-forward into another scene or a restarted match.
            Time.timeScale = 1f;
            if (originalFixedDeltaTime > 0f)
                Time.fixedDeltaTime = originalFixedDeltaTime;
            if (originalMaximumDeltaTime > 0f)
                Time.maximumDeltaTime = originalMaximumDeltaTime;
            ReleaseMobileMatchRenderTexture();
        }

        private void SetMatchSpeed(int speedIndex)
        {
            int safeIndex = Mathf.Clamp(
                speedIndex, 0, MatchSpeedMultipliers.Length - 1);
            selectedMatchSpeedIndex = safeIndex;

            // Keep the validated 0.02 game-second physics step during fast-forward.
            // Match speed changes through timeScale, not by enlarging the step;
            // the ball keeps continuous collision detection.
            Time.fixedDeltaTime = matchBaseFixedDeltaTime;
            Time.timeScale = matchPeriod == MatchPeriod.HalfTime ||
                matchPeriod == MatchPeriod.FullTime
                    ? 0f
                    : MatchSpeedMultipliers[safeIndex];

            float gamePhysicsHz = 1f / Mathf.Max(0.001f, matchBaseFixedDeltaTime);
            float realPhysicsHz = gamePhysicsHz * Time.timeScale;
            Debug.Log("[TF3D][SPEED] Match speed=" +
                MatchSpeedLabels[safeIndex] +
                ", fixed timestep=" + matchBaseFixedDeltaTime.ToString("0.000") +
                " game-seconds, physics=" + realPhysicsHz.ToString("0") +
                " steps/real-second. AI decision interval remains " +
                TacticalDecisionInterval.ToString("0.00") + " game-seconds.");
        }

        private PrototypeFootballerAgent FindCentreKickoffOption(
            List<PrototypeFootballerAgent> team,
            PrototypeFootballerAgent excludedA,
            PrototypeFootballerAgent excludedB,
            PrototypeFootballerAgent excludedC,
            PrototypeFootballerAgent excludedD,
            Vector3 desiredPosition,
            PrototypePlayerRole preferredRole,
            PrototypePlayerRole secondaryRole)
        {
            if (team == null)
                return null;

            PrototypeFootballerAgent best = null;
            float bestScore = float.MaxValue;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent candidate = team[i];
                if (candidate == null || candidate == excludedA ||
                    candidate == excludedB || candidate == excludedC ||
                    candidate == excludedD || IsPlayerSentOff(candidate) ||
                    candidate.Role == PrototypePlayerRole.Goalkeeper)
                    continue;

                float score = FlatDistance(candidate.HomePosition, desiredPosition);
                if (candidate.Role == preferredRole)
                    score -= 3.2f;
                else if (candidate.Role == secondaryRole)
                    score -= 1.7f;

                if (score < bestScore)
                {
                    bestScore = score;
                    best = candidate;
                }
            }
            return best;
        }

        private float EvaluateCentreKickoffLanePressure(
            List<PrototypeFootballerAgent> opponents,
            int laneSide,
            int attackDirection)
        {
            Vector3 laneStart = new Vector3(0f, 0f, -attackDirection * 3f);
            Vector3 laneEnd = new Vector3(
                laneSide * 12f, 0f, attackDirection * 17f);
            Vector3 laneSegment = laneEnd - laneStart;
            float segmentLengthSquared = Mathf.Max(
                0.001f, laneSegment.sqrMagnitude);
            float pressure = 0f;

            for (int i = 0; i < opponents.Count; i++)
            {
                PrototypeFootballerAgent opponent = opponents[i];
                if (opponent == null || IsPlayerSentOff(opponent))
                    continue;

                Vector3 relative = opponent.transform.position - laneStart;
                relative.y = 0f;
                float along = Mathf.Clamp01(
                    Vector3.Dot(relative, laneSegment) / segmentLengthSquared);
                Vector3 nearestLanePoint = laneStart + laneSegment * along;
                float distance = FlatDistance(
                    opponent.transform.position, nearestLanePoint);
                float proximity = 1f - Mathf.Clamp01(distance / 7f);
                float forwardThreat = Mathf.Lerp(
                    0.75f, 1.25f,
                    Mathf.Clamp01(
                        attackDirection * opponent.transform.position.z / 28f));
                pressure += proximity * forwardThreat;
            }

            return pressure;
        }

        private int SelectCentreKickoffLane(
            List<PrototypeFootballerAgent> opponents,
            int attackDirection)
        {
            float negativeSidePressure = EvaluateCentreKickoffLanePressure(
                opponents, -1, attackDirection);
            float positiveSidePressure = EvaluateCentreKickoffLanePressure(
                opponents, 1, attackDirection);
            return negativeSidePressure <= positiveSidePressure ? -1 : 1;
        }

        private float FindCentreKickoffOnsideDepth(
            List<PrototypeFootballerAgent> opponents,
            int attackDirection,
            float maximumDepth)
        {
            float highestDefender = float.NegativeInfinity;
            float secondHighestDefender = float.NegativeInfinity;

            for (int i = 0; i < opponents.Count; i++)
            {
                PrototypeFootballerAgent opponent = opponents[i];
                if (opponent == null || IsPlayerSentOff(opponent))
                    continue;

                float progress = attackDirection * opponent.transform.position.z;
                if (progress > highestDefender)
                {
                    secondHighestDefender = highestDefender;
                    highestDefender = progress;
                }
                else if (progress > secondHighestDefender)
                {
                    secondHighestDefender = progress;
                }
            }

            if (float.IsNegativeInfinity(secondHighestDefender))
                return Mathf.Clamp(maximumDepth, 1.5f, 18f);

            // Keep the run a few metres behind the second-last opponent. The
            // margin leaves room for defenders to step forward during the routine.
            return Mathf.Clamp(
                Mathf.Min(maximumDepth, secondHighestDefender - 3.2f),
                1.5f, maximumDepth);
        }

        private void PositionTeamsForCentreKickoff(
            bool kickoffHome,
            PrototypeFootballerAgent taker,
            PrototypeFootballerAgent receiver,
            PrototypeFootballerAgent thirdReceiver,
            PrototypeFootballerAgent forwardRunner,
            PrototypeFootballerAgent decoyRunner,
            int laneSide,
            int attackDirection)
        {
            const float ownHalfBuffer = 1.15f;
            const float opponentCircleRadius = 9.65f;

            Vector3 receiverPosition = new Vector3(
                laneSide * 2.8f, 0f, -attackDirection * 4.25f);
            Vector3 thirdPosition = new Vector3(
                laneSide * 7.1f, 0f, -attackDirection * 8.6f);
            Vector3 runnerPosition = new Vector3(
                laneSide * 10.2f, 0f, -attackDirection * 13.1f);
            Vector3 decoyPosition = new Vector3(
                -laneSide * 9.3f, 0f, -attackDirection * 10.7f);

            for (int teamIndex = 0; teamIndex < 2; teamIndex++)
            {
                List<PrototypeFootballerAgent> team = teamIndex == 0
                    ? homeTeam : awayTeam;
                bool isKickingTeam = teamIndex == 0
                    ? kickoffHome : !kickoffHome;

                for (int i = 0; i < team.Count; i++)
                {
                    PrototypeFootballerAgent player = team[i];
                    if (player == null || IsPlayerSentOff(player))
                        continue;

                    Vector3 position = player.HomePosition;
                    position.y = 0f;
                    position.x = Mathf.Clamp(
                        position.x, -(PitchWidth * 0.5f) + 1.5f,
                        (PitchWidth * 0.5f) - 1.5f);

                    if (player == taker)
                    {
                        position = new Vector3(0f, 0f, -attackDirection * 0.72f);
                    }
                    else if (player == receiver)
                    {
                        position = receiverPosition;
                    }
                    else if (player == thirdReceiver)
                    {
                        position = thirdPosition;
                    }
                    else if (player == forwardRunner)
                    {
                        position = runnerPosition;
                    }
                    else if (player == decoyRunner)
                    {
                        position = decoyPosition;
                    }
                    else if (isKickingTeam)
                    {
                        // Every other player from the kicking team remains in
                        // their own half until the ball has been kicked.
                        if (position.z * attackDirection > -ownHalfBuffer)
                            position.z = -attackDirection * ownHalfBuffer;
                    }
                    else
                    {
                        // Opponents remain in their own half and at least 9.15m
                        // from the centre mark, with a 0.25m safety margin.
                        float lateralSquared = position.x * position.x;
                        float minimumForwardDepth = Mathf.Sqrt(Mathf.Max(
                            0f, opponentCircleRadius * opponentCircleRadius -
                            lateralSquared)) + 0.25f;
                        float currentOwnHalfDepth = position.z * attackDirection;
                        position.z = attackDirection * Mathf.Max(
                            currentOwnHalfDepth, minimumForwardDepth);
                    }

                    player.TeleportTo(position);
                    player.SetTarget(position);
                    Vector3 facing = player.IsHome
                        ? Vector3.forward : Vector3.back;
                    if (player == taker || player == receiver ||
                        player == thirdReceiver || player == forwardRunner ||
                        player == decoyRunner)
                        facing = Vector3.forward * attackDirection;
                    else if (!isKickingTeam)
                        facing = -Vector3.forward * attackDirection;
                    player.SetFacingDirection(facing);
                }
            }
        }

        private void CompleteCentreKickoffSequence()
        {
            centreKickoffSequenceActive = false;
            centreKickoffLockedPlayers.Clear();
            homeTeamPlanInitialized = false;
            awayTeamPlanInitialized = false;
            nextTacticalDecisionTime = Time.time + 0.05f;
            UpdateTacticalMovement();
        }

        private IEnumerator ExecuteKickoffCombinationPass(
            PrototypeFootballerAgent kicker,
            PrototypeFootballerAgent receiver,
            List<PrototypeFootballerAgent> opponents,
            bool kickoffHome,
            int attackDirection,
            float desiredArrivalSpeed,
            string actionLabel,
            CentreKickoffPassResult result)
        {
            result.Controlled = false;
            result.Intercepted = false;
            result.ControllingPlayer = null;

            if (kicker == null || receiver == null ||
                ball == null || ballBody == null ||
                IsPlayerSentOff(kicker) || IsPlayerSentOff(receiver))
                yield break;

            float firstTouchWait = 0f;
            while (Time.time < firstTouchUntil + 0.035f &&
                firstTouchWait < 0.65f && !deadBallRestartInProgress)
            {
                firstTouchWait += Time.deltaTime;
                yield return null;
            }

            if (deadBallRestartInProgress || ballOwner != kicker ||
                kicker.IsFallen)
                yield break;

            ballCarrierDribbleActive = false;
            SetBallKinematic(true);
            Vector3 kickStart = BallPositionFor(kicker);
            SetBallPosition(kickStart);
            kicker.SetTarget(kicker.transform.position);
            receiver.SetTarget(receiver.transform.position);
            Vector3 intendedDirection =
                receiver.transform.position - kicker.transform.position;
            kicker.PrepareForKick(intendedDirection);

            PrototypeFootSide kickFoot = kicker.SelectKickFoot(
                kickStart, PrototypeKickStyle.InsideFootPass);
            bool kickStarted = kicker.BeginKick(
                kickFoot, kickStart, 0.66f, 0.56f, 0.62f,
                PrototypeKickStyle.InsideFootPass);

            float kickWait = 0f;
            while (kickStarted && !kicker.KickContactTriggered &&
                kickWait < 1.10f)
            {
                SetBallPosition(kicker.KickBallWorldPosition);
                kickWait += Time.deltaTime;
                yield return null;
            }

            if (!kickStarted || !kicker.KickContactTriggered)
            {
                if (kickStarted)
                    kicker.CancelKick();
                ballOwner = kicker;
                SetBallKinematic(true);
                SetBallPosition(BallPositionFor(kicker));
                passInProgress = false;
                intendedReceiver = null;
                looseBall = false;
                nextPassTime = Time.time + 0.12f;
                lastActionLabel = "KICK-OFF — COMBINATION PASS HELD";
                Debug.LogWarning(
                    "[TF3D][KICKOFF] Combination pass retained by #"
                    + kicker.ShirtNumber + " because boot contact was not verified.");
                yield break;
            }

            kickStart = kicker.KickBallWorldPosition;
            SetBallPosition(kickStart);

            float initialDistance = FlatDistance(
                kickStart, receiver.transform.position);
            float predictedFlightTime = EstimateGroundPassFlightTime(
                initialDistance, desiredArrivalSpeed, 19f);
            Vector3 predictedReceiverPosition =
                receiver.transform.position + receiver.CurrentVelocity *
                Mathf.Clamp(predictedFlightTime * 0.72f, 0f, 0.85f);
            predictedReceiverPosition.x = Mathf.Clamp(
                predictedReceiverPosition.x, -31f, 31f);
            predictedReceiverPosition.z = Mathf.Clamp(
                predictedReceiverPosition.z, -49f, 49f);
            Vector3 receivePoint =
                predictedReceiverPosition + Vector3.up * BallRadius;

            Vector3 launchVelocity = SolveGroundPassVelocity(
                kickStart, receivePoint, desiredArrivalSpeed, 19f);
            if (launchVelocity.sqrMagnitude < 0.01f)
                launchVelocity = (receivePoint - kickStart).normalized * 6.8f;

            // Snapshot the offside line at the actual strike, not when the
            // kicker first begins turning toward the receiver.
            CaptureOffsideSnapshot(kickoffHome, kicker);
            SetBallKinematic(false);
            ballBody.linearVelocity = launchVelocity;
            ballBody.angularVelocity = Vector3.zero;
            ApplyRollingSpin(launchVelocity, 0.035f);

            lastTouchHomeTeam = kickoffHome;
            homePossession = kickoffHome;
            ballOwner = null;
            intendedReceiver = receiver;
            looseBall = true;
            looseBallStartedAt = Time.time;
            passInProgress = true;
            lastActionLabel = actionLabel;
            nextTacticalDecisionTime = Time.time + 0.12f;

            Debug.Log("[TF3D][KICKOFF] " + actionLabel +
                ": #" + kicker.ShirtNumber + " -> #" + receiver.ShirtNumber +
                ", distance=" + initialDistance.ToString("0.0") +
                "m, launch=" + launchVelocity.magnitude.ToString("0.0") + "m/s.");

            float receiveWait = 0f;
            float receiveTimeout = Mathf.Clamp(
                predictedFlightTime + 0.75f, 0.95f, 3.0f);
            bool receiverReachedBall = false;

            while (receiveWait < receiveTimeout &&
                !deadBallRestartInProgress)
            {
                receiveWait += Time.deltaTime;

                PrototypeFootballerAgent interceptor = FindPassInterceptor(
                    opponents, ball.position, receiver);
                if (interceptor != null)
                {
                    Vector3 incoming = ballBody.linearVelocity;
                    passInProgress = false;
                    intendedReceiver = null;
                    looseBall = false;
                    ballOwner = interceptor;
                    homePossession = interceptor.IsHome;
                    lastTouchHomeTeam = interceptor.IsHome;
                    ballCarrierDribbleActive = false;
                    firstTouchUntil = 0f;
                    SetBallKinematic(false);
                    if (!ApplyFirstTouch(interceptor, incoming))
                    {
                        ballOwner = null;
                        looseBall = true;
                        looseBallStartedAt = Time.time;
                        result.Controlled = false;
                        result.Intercepted = false;
                        result.ControllingPlayer = null;
                        lastActionLabel = "KICK-OFF — DEFLECTION LOOSE";
                        yield break;
                    }
                    nextPassTime = Time.time + 0.55f;
                    result.Controlled = true;
                    result.Intercepted = true;
                    result.ControllingPlayer = interceptor;
                    lastActionLabel = "KICK-OFF COMBINATION INTERCEPTED";
                    Debug.Log(
                        "[TF3D][KICKOFF] Opponent #"
                        + interceptor.ShirtNumber +
                        " read and intercepted the combination.");
                    yield break;
                }

                if (IsBallWithinReceivingControlRange(receiver, ball.position))
                {
                    receiverReachedBall = true;
                    break;
                }

                if (receiveWait > 0.45f &&
                    ballBody.linearVelocity.magnitude < 0.65f)
                    break;

                yield return null;
            }

            if (deadBallRestartInProgress)
                yield break;

            passInProgress = false;
            intendedReceiver = null;
            if (receiverReachedBall)
            {
                Vector3 incomingVelocity = ballBody.linearVelocity;
                ballOwner = receiver;
                homePossession = kickoffHome;
                looseBall = false;
                receiver.SetFacingDirection(launchVelocity.normalized);
                if (!ApplyFirstTouch(receiver, incomingVelocity))
                {
                    ballOwner = null;
                    looseBall = true;
                    looseBallStartedAt = Time.time;
                    result.Controlled = false;
                    result.ControllingPlayer = null;
                    lastActionLabel = "KICK-OFF — DEFLECTION LOOSE";
                    yield break;
                }
                nextPassTime = Time.time + 0.35f;
                lastActionLabel = actionLabel + " — CONTROLLED";
                result.Controlled = true;
                result.ControllingPlayer = receiver;
                Debug.Log(
                    "[TF3D][KICKOFF] #"
                    + receiver.ShirtNumber + " controlled " + actionLabel + ".");
            }
            else
            {
                ballOwner = null;
                looseBall = true;
                looseBallStartedAt = Time.time;
                nextPassTime = Time.time + 0.18f;
                lastActionLabel = "KICK-OFF — LOOSE BALL";
                Debug.LogWarning(
                    "[TF3D][KICKOFF] " + actionLabel +
                    " was not controlled; the sequence ends in a live contest.");
            }

            nextTacticalDecisionTime = Time.time + 0.08f;
        }

        private IEnumerator ExecuteCentreKickoff(
            bool kickoffHome, bool initialKickoff)
        {
            if (ball == null || ballBody == null)
                yield break;

            centreKickoffSequenceActive = true;
            centreKickoffLockedPlayers.Clear();
            deadBallRestartInProgress = true;
            passInProgress = false;
            ballOwner = null;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            looseBall = false;
            firstTouchUntil = 0f;
            shotInProgress = false;
            goalAwardedForCurrentShot = false;
            ClearOffsideSnapshot();
            SetBallKinematic(true);
            homePossession = kickoffHome;

            int attackDirection = kickoffHome ? 1 : -1;
            List<PrototypeFootballerAgent> kickoffTeam =
                kickoffHome ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> opponents =
                kickoffHome ? awayTeam : homeTeam;

            // Shirt #10 remains the preferred taker; the fallback uses the nearest
            // available outfield support option if that player is unavailable.
            PrototypeFootballerAgent taker = FindTeamPlayerById(kickoffTeam, 10);
            if (taker == null || IsPlayerSentOff(taker) ||
                taker.Role == PrototypePlayerRole.Goalkeeper)
                taker = FindCentreKickoffOption(
                    kickoffTeam, null, null, null, null, Vector3.zero,
                    PrototypePlayerRole.CentralMidfielder,
                    PrototypePlayerRole.DefensiveMidfielder);

            if (taker == null)
            {
                deadBallRestartInProgress = false;
                lastActionLabel = "KICK-OFF ERROR — NO AVAILABLE TAKER";
                CompleteCentreKickoffSequence();
                Debug.LogError("[TF3D][KICKOFF] No eligible player for centre restart.");
                yield break;
            }

            int laneSide = SelectCentreKickoffLane(opponents, attackDirection);
            Vector3 supportPosition = new Vector3(
                laneSide * 2.8f, 0f, -attackDirection * 4.25f);
            Vector3 thirdPosition = new Vector3(
                laneSide * 7.1f, 0f, -attackDirection * 8.6f);
            Vector3 runnerPosition = new Vector3(
                laneSide * 10.2f, 0f, -attackDirection * 13.1f);
            Vector3 decoyPosition = new Vector3(
                -laneSide * 9.3f, 0f, -attackDirection * 10.7f);

            PrototypeFootballerAgent receiver = FindCentreKickoffOption(
                kickoffTeam, taker, null, null, null, supportPosition,
                PrototypePlayerRole.CentralMidfielder,
                PrototypePlayerRole.DefensiveMidfielder);
            PrototypeFootballerAgent thirdReceiver = FindCentreKickoffOption(
                kickoffTeam, taker, receiver, null, null, thirdPosition,
                PrototypePlayerRole.Winger,
                PrototypePlayerRole.CentralMidfielder);
            PrototypeFootballerAgent forwardRunner = FindCentreKickoffOption(
                kickoffTeam, taker, receiver, thirdReceiver, null, runnerPosition,
                PrototypePlayerRole.Striker,
                PrototypePlayerRole.Winger);
            PrototypeFootballerAgent decoyRunner = FindCentreKickoffOption(
                kickoffTeam, taker, receiver, thirdReceiver, forwardRunner,
                decoyPosition, PrototypePlayerRole.Winger,
                PrototypePlayerRole.AttackingMidfielder);

            if (receiver == null)
            {
                deadBallRestartInProgress = false;
                lastActionLabel = "KICK-OFF ERROR — NO SUPPORT PLAYER";
                CompleteCentreKickoffSequence();
                Debug.LogError("[TF3D][KICKOFF] No eligible outfield support player.");
                yield break;
            }

            centreKickoffLockedPlayers.Add(taker);
            centreKickoffLockedPlayers.Add(receiver);
            if (thirdReceiver != null)
                centreKickoffLockedPlayers.Add(thirdReceiver);
            if (forwardRunner != null)
                centreKickoffLockedPlayers.Add(forwardRunner);
            if (decoyRunner != null)
                centreKickoffLockedPlayers.Add(decoyRunner);

            PositionTeamsForCentreKickoff(
                kickoffHome, taker, receiver, thirdReceiver,
                forwardRunner, decoyRunner, laneSide, attackDirection);

            Vector3 openingDirection =
                receiver.transform.position - taker.transform.position;
            receiver.SetFacingDirection(openingDirection);
            if (thirdReceiver != null)
                thirdReceiver.SetFacingDirection(Vector3.forward * attackDirection);
            if (forwardRunner != null)
                forwardRunner.SetFacingDirection(Vector3.forward * attackDirection);
            if (decoyRunner != null)
                decoyRunner.SetFacingDirection(Vector3.forward * attackDirection);

            homeTeamPlanInitialized = false;
            awayTeamPlanInitialized = false;
            nextTacticalDecisionTime = Time.time + 0.35f;
            nextTackleEvaluationTime = Time.time + 0.45f;
            nextPassTime = Time.time + 0.60f;

            // The ball is physically stationary on the centre mark; the taker's
            // first contact is animated before the rolling Rigidbody launch.
            Vector3 kickStart = new Vector3(0f, BallRadius, 0f);
            SetBallKinematic(true);
            SetBallPosition(kickStart);
            lastActionLabel = initialKickoff
                ? "KICK-OFF — MATCH START"
                : "CENTRE KICK-OFF — " + (kickoffHome ? "BLUE" : "RED");

            yield return new WaitForSeconds(initialKickoff ? 0.35f : 0.45f);

            taker.SetTarget(taker.transform.position);
            receiver.SetTarget(receiver.transform.position);
            taker.SetFacingDirection(openingDirection);
            taker.PrepareForKick(openingDirection);

            PrototypeFootSide kickoffFoot = taker.SelectKickFoot(kickStart);
            bool kickStarted = taker.BeginKick(
                kickoffFoot, kickStart, 0.72f, 0.55f, 0.44f);

            float kickWait = 0f;
            while (kickStarted && !taker.KickContactTriggered &&
                kickWait < 1.10f)
            {
                SetBallPosition(taker.KickBallWorldPosition);
                kickWait += Time.deltaTime;
                yield return null;
            }

            if (kickStarted && !taker.KickContactTriggered)
            {
                taker.CancelKick();
                Debug.LogWarning(
                    "[TF3D][KICKOFF] Contact animation timed out; using the centre spot as the fallback strike point.");
            }
            else if (kickStarted)
            {
                kickStart = taker.KickBallWorldPosition;
            }

            if (initialKickoff)
                matchSeconds = 0f;

            Vector3 receivePoint = receiver.transform.position +
                Vector3.up * BallRadius;
            Vector3 launchVelocity = SolveGroundPassVelocity(
                kickStart, receivePoint, 6.2f, 16.5f);
            if (launchVelocity.sqrMagnitude < 0.01f)
                launchVelocity = -Vector3.forward * attackDirection * 7.5f;

            SetBallPosition(kickStart);
            CaptureOffsideSnapshot(kickoffHome, taker);
            SetBallKinematic(false);
            ballBody.linearVelocity = launchVelocity;
            ballBody.angularVelocity = Vector3.zero;
            ApplyRollingSpin(launchVelocity, 0.04f);

            lastTouchHomeTeam = kickoffHome;
            homePossession = kickoffHome;
            ballOwner = null;
            intendedReceiver = receiver;
            looseBall = true;
            looseBallStartedAt = Time.time;
            passInProgress = true;
            deadBallRestartInProgress = false;
            nextTacticalDecisionTime = Time.time + 0.20f;
            lastActionLabel = "KICK-OFF — OPENING DIAGONAL PASS";

            Debug.Log("[TF3D][KICKOFF] " +
                (kickoffHome ? "BLUE" : "RED") +
                " centre routine: taker #" + taker.ShirtNumber +
                " -> support #" + receiver.ShirtNumber +
                (thirdReceiver == null ? string.Empty :
                    " -> third man #" + thirdReceiver.ShirtNumber) +
                (forwardRunner == null ? string.Empty :
                    " -> runner #" + forwardRunner.ShirtNumber) +
                "; selected lane=" + (laneSide < 0 ? "LEFT" : "RIGHT") +
                "; opponent circle radius=9.65m.");

            taker.SetTarget(taker.HomePosition);

            float receiveWait = 0f;
            float receiveTimeout = 1.75f;
            bool receiverReachedBall = false;
            while (receiveWait < receiveTimeout && !deadBallRestartInProgress)
            {
                receiveWait += Time.deltaTime;

                PrototypeFootballerAgent interceptor = FindPassInterceptor(
                    opponents, ball.position, receiver);
                if (interceptor != null)
                {
                    Vector3 incoming = ballBody.linearVelocity;
                    passInProgress = false;
                    intendedReceiver = null;
                    looseBall = false;
                    ballOwner = interceptor;
                    homePossession = interceptor.IsHome;
                    lastTouchHomeTeam = interceptor.IsHome;
                    ballCarrierDribbleActive = false;
                    firstTouchUntil = 0f;
                    SetBallKinematic(false);
                    if (!ApplyFirstTouch(interceptor, incoming))
                    {
                        ballOwner = null;
                        looseBall = true;
                        looseBallStartedAt = Time.time;
                        lastActionLabel = "KICK-OFF — DEFLECTION LOOSE";
                    }
                    else
                    {
                        nextPassTime = Time.time + 0.55f;
                        lastActionLabel = "KICK-OFF PASS INTERCEPTED";
                    }
                    CompleteCentreKickoffSequence();
                    yield break;
                }

                if (IsBallWithinReceivingControlRange(receiver, ball.position))
                {
                    receiverReachedBall = true;
                    break;
                }

                if (receiveWait > 0.45f &&
                    ballBody.linearVelocity.magnitude < 0.65f)
                    break;

                yield return null;
            }

            if (deadBallRestartInProgress)
            {
                CompleteCentreKickoffSequence();
                yield break;
            }

            passInProgress = false;
            intendedReceiver = null;
            ClearOffsideSnapshot();

            if (!receiverReachedBall)
            {
                ballOwner = null;
                looseBall = true;
                looseBallStartedAt = Time.time;
                nextPassTime = Time.time + 0.18f;
                lastActionLabel = "KICK-OFF — OPENING PASS LOOSE";
                CompleteCentreKickoffSequence();
                yield break;
            }

            Vector3 incomingVelocity = ballBody.linearVelocity;
            ballOwner = receiver;
            homePossession = kickoffHome;
            looseBall = false;
            receiver.SetFacingDirection(launchVelocity.normalized);
            if (!ApplyFirstTouch(receiver, incomingVelocity))
            {
                ballOwner = null;
                looseBall = true;
                looseBallStartedAt = Time.time;
                nextPassTime = Time.time + 0.18f;
                lastActionLabel = "KICK-OFF — OPENING TOUCH MISSED";
                CompleteCentreKickoffSequence();
                yield break;
            }
            nextPassTime = Time.time + 0.35f;
            lastActionLabel = "KICK-OFF — OPENING PASS CONTROLLED";

            float onsideRunDepth = FindCentreKickoffOnsideDepth(
                opponents, attackDirection, 15f);
            if (forwardRunner != null)
            {
                forwardRunner.SetTarget(new Vector3(
                    laneSide * 11.6f, 0f, attackDirection * onsideRunDepth));
            }
            if (decoyRunner != null)
            {
                float decoyDepth = Mathf.Max(1.5f, onsideRunDepth - 3.0f);
                decoyRunner.SetTarget(new Vector3(
                    -laneSide * 9.0f, 0f, attackDirection * decoyDepth));
            }

            Debug.Log("[TF3D][KICKOFF] First pass controlled. Forward run depth=" +
                onsideRunDepth.ToString("0.0") +
                "m, with a second runner pulling the opposite channel.");

            if (thirdReceiver != null)
            {
                CentreKickoffPassResult secondPass =
                    new CentreKickoffPassResult();
                yield return StartCoroutine(ExecuteKickoffCombinationPass(
                    receiver, thirdReceiver, opponents, kickoffHome,
                    attackDirection, 7.1f, "KICK-OFF — THIRD-MAN LAYOFF",
                    secondPass));

                if (!secondPass.Controlled ||
                    secondPass.ControllingPlayer != thirdReceiver)
                {
                    CompleteCentreKickoffSequence();
                    yield break;
                }

                if (forwardRunner != null)
                {
                    // Re-check the defensive line just before the through pass.
                    float safeDepth = FindCentreKickoffOnsideDepth(
                        opponents, attackDirection, 15f);
                    float currentProgress =
                        attackDirection * forwardRunner.transform.position.z;
                    if (currentProgress > safeDepth)
                    {
                        forwardRunner.SetTarget(new Vector3(
                            laneSide * 11.6f, 0f,
                            attackDirection * safeDepth));
                    }

                    CentreKickoffPassResult thirdPass =
                        new CentreKickoffPassResult();
                    yield return StartCoroutine(ExecuteKickoffCombinationPass(
                        thirdReceiver, forwardRunner, opponents, kickoffHome,
                        attackDirection, 8.5f,
                        "KICK-OFF — FORWARD RUNNER RELEASE", thirdPass));
                }
            }

            CompleteCentreKickoffSequence();
        }

        private void Start()
        {
            try
            {
                // A stable 30 FPS mobile target is preferable to an unstable 60 FPS
                // request when rendering the full 22-player broadcast match.
                Application.targetFrameRate = 30;
                QualitySettings.vSyncCount = 0;
                QualitySettings.shadowDistance = 24f;
                QualitySettings.shadows = ShadowQuality.Disable;
                Physics.gravity = new Vector3(0f, -9.81f, 0f);
                // Simple capsule-to-capsule player contacts do not need the ball's
                // high solver budget. The ball remains explicitly calibrated at 10/4.
                Physics.defaultSolverIterations = 6;
                Physics.defaultSolverVelocityIterations = 2;
                Physics.defaultContactOffset = 0.01f;
                Screen.orientation = ScreenOrientation.LandscapeLeft;

                Debug.Log("[TF3D] Graphics device: API=" + SystemInfo.graphicsDeviceType +
                    ", GPU=" + SystemInfo.graphicsDeviceName +
                    ", driver=" + SystemInfo.graphicsDeviceVersion);
                Debug.Log("[TF3D][PHYSICS] Mobile fixed timestep=" +
                    matchBaseFixedDeltaTime.ToString("0.000") + "s (" +
                    (1f / matchBaseFixedDeltaTime).ToString("0.0") +
                    "Hz), maximum allowed timestep=" +
                    Time.maximumDeltaTime.ToString("0.000") +
                    "s; ball CCD=ContinuousDynamic.");

                RenderSettings.fog = false;
                RenderSettings.ambientLight = new Color(0.62f, 0.65f, 0.69f);

                CreateMaterials();
                staticGeometryRoot = new GameObject("Static Stadium Geometry").transform;
                useStaticGeometryRoot = true;
                BuildStadium();
                ValidateStadiumPresentation();
                BuildPitch();
                BuildGoals();
                useStaticGeometryRoot = false;

                // Runtime-created primitives are not marked Static. Avoid combining them
                // into a static batch on mobile; leave their renderers independently visible.
                BuildTeams();
                ValidatePlayerModels();
                ValidatePlayerPhysicsConfiguration();
                BuildBenchRosters();
                BuildBall();
                ConfigureMobilePlayerAnimationLod();
                ValidateBallVisualPhysicsSeparation();
                ValidateBallPhysicsConfiguration();
                BuildLighting();
                BuildBroadcastCamera();
                ApplyMobileRenderScale();
                ApplyUniformPlayerVisualScale();
                nextPlayerVisibilityCheck = Time.time + 2f;
                StartCoroutine(LogInitialPlayerVisibilityAfterScale());

                ballOwner = null;
                homePossession = true;
                SetBallKinematic(true);
                SetBallPosition(new Vector3(0f, BallRadius, 0f));
                previousPhysicsBallPosition = ballBody.position;
                hasPreviousPhysicsBallPosition = true;
                lastObservedBallPosition = ball.position;
                hasObservedBallPosition = true;
                nextTacticalDecisionTime = Time.time + 0.15f;
                nextPassTime = Time.time + 2.5f;
                StartCoroutine(ExecuteCentreKickoff(true, true));
                Debug.Log("[TF3D][TACTICS] Live decision engine connected: all 22 players receive role-aware movement updates.");

                Debug.Log("[TF3D] Match scene initialized: pitch, goals, 22 players, ball and broadcast camera.");
            }
            catch (System.Exception exception)
            {
                startupError = exception.GetType().Name + ": " + exception.Message;
                lastActionLabel = "SCENE INIT ERROR";
                Debug.LogError("[TF3D] Runtime scene initialization failed: " + exception);
            }
        }

        private void FixedUpdate()
        {
            if (ball == null || ballBody == null)
                return;

            if (!ballBody.isKinematic)
                ApplyBallAerodynamics();

            // Rigidbody Interpolate is for rendered smoothness only. Match-law
            // boundary checks must sample the authoritative fixed-step position.
            Vector3 currentPosition = ballBody.position;
            if (shotInProgress && !goalAwardedForCurrentShot &&
                hasPreviousPhysicsBallPosition)
            {
                int crossingDirection;
                Vector3 crossingPoint;
                if (TryFindFullGoalCrossing(previousPhysicsBallPosition,
                    currentPosition, out crossingDirection, out crossingPoint))
                {
                    AwardGoalAtLine(crossingDirection, crossingPoint);
                }
            }

            // Detect a complete ball crossing after goal-line scoring has had priority.
            // Without this transition, a missed pass can remain live behind the stands
            // forever while the match clock continues to advance.
            if (!deadBallRestartInProgress && !goalAwardedForCurrentShot &&
                hasPreviousPhysicsBallPosition)
            {
                TryHandleBallOutOfPlay(previousPhysicsBallPosition, currentPosition);
            }

            // A restart may teleport the ball inside out-of-play handling.
            // Retain the post-handler physics position, not the pre-restart sample.
            previousPhysicsBallPosition = ballBody.position;
            hasPreviousPhysicsBallPosition = true;
        }

        private static float CalculateBallAirDragCoefficient(float speed)
        {
            // Empirical drag-crisis curve measured for a football. At low speed
            // the boundary layer is predominantly laminar; above the transition
            // the drag coefficient falls toward the turbulent-flow plateau.
            float exponent = Mathf.Clamp(
                (speed - BallDragTransitionSpeed) / BallDragTransitionSlope,
                -12f, 12f);
            return BallMinimumAirDragCoefficient +
                0.346f / (1f + Mathf.Exp(exponent));
        }

        private static float CalculateBallLiftCoefficient(float speed, float spinRate)
        {
            if (speed < 2f || spinRate < 0.5f)
                return 0f;

            // Spin parameter Sp = omega * R / speed. The lift curve follows
            // the measured spin dependence of a rotating football and is
            // deliberately bounded for stable mobile real-time integration.
            float spinParameter = spinRate * BallRadius / Mathf.Max(speed, 0.1f);
            float lowSpeedDrag = CalculateBallAirDragCoefficient(0f);
            float currentDrag = CalculateBallAirDragCoefficient(speed);
            float transitionRatio = Mathf.Clamp01(
                (lowSpeedDrag - currentDrag) /
                Mathf.Max(0.001f, lowSpeedDrag - BallMinimumAirDragCoefficient));
            float lift = 1.15f * Mathf.Pow(spinParameter, 0.83f) * transitionRatio;
            return Mathf.Clamp(lift, 0f, BallMaximumMagnusCoefficient);
        }

        private void ApplyBallAerodynamics()
        {
            if (ballBody == null || ballBody.isKinematic)
                return;

            Vector3 velocity = ballBody.linearVelocity;
            float speed = velocity.magnitude;
            if (speed < 0.05f)
                return;

            // A ball is treated as rolling only when it is close to the turf
            // and its vertical speed is low. This avoids applying ground drag
            // during a low bounce or a skimming airborne pass.
            bool grounded = ballBody.position.y <= BallRadius + 0.025f &&
                Mathf.Abs(velocity.y) <= BallGroundContactVerticalSpeed;

            float dragCoefficient = grounded
                ? BallDragCoefficient
                : CalculateBallAirDragCoefficient(speed);
            float dynamicPressure = 0.5f * BallAirDensity * speed * speed;
            Vector3 dragForce = -velocity.normalized *
                (dynamicPressure * BallCrossSectionArea * dragCoefficient);
            ballBody.AddForce(dragForce, ForceMode.Force);

            if (grounded)
            {
                // Turf rolling resistance is capped at the speed available in
                // this fixed step so the ball never reverses direction.
                Vector3 groundVelocity = velocity;
                groundVelocity.y = 0f;
                float groundSpeed = groundVelocity.magnitude;
                if (groundSpeed > 0.025f)
                {
                    float rollingDeceleration = Mathf.Min(
                        BallRollingResistanceAcceleration,
                        groundSpeed / Mathf.Max(0.001f, Time.fixedDeltaTime));
                    ballBody.AddForce(-groundVelocity.normalized *
                        (ballBody.mass * rollingDeceleration), ForceMode.Force);
                }
                return;
            }

            Vector3 angularVelocity = ballBody.angularVelocity;
            float spin = angularVelocity.magnitude;
            if (spin > 0.5f)
            {
                Vector3 magnusDirection = Vector3.Cross(
                    angularVelocity / spin, velocity / speed);
                if (magnusDirection.sqrMagnitude > 0.0001f)
                {
                    float liftCoefficient = CalculateBallLiftCoefficient(speed, spin);
                    Vector3 magnusForce = magnusDirection.normalized *
                        (dynamicPressure * BallCrossSectionArea * liftCoefficient);
                    ballBody.AddForce(magnusForce, ForceMode.Force);
                }

                // Aerodynamic surface shear gradually bleeds spin during flight.
                // Keep this separate from Unity's contact friction so a rolling
                // ball can retain the spin required by its ground velocity.
                float spinDecayAcceleration = Mathf.Clamp(
                    0.12f + speed * 0.0105f, 0.12f, 0.42f);
                ballBody.AddTorque(
                    -angularVelocity.normalized * spinDecayAcceleration,
                    ForceMode.Acceleration);
            }
        }

        private Vector3 PredictBallPositionForLaunch(
            Vector3 start, Vector3 initialVelocity, float duration)
        {
            return PredictBallPositionForLaunch(
                start, initialVelocity, duration, Vector3.zero);
        }

        private Vector3 PredictBallPositionForLaunch(
            Vector3 start,
            Vector3 initialVelocity,
            float duration,
            Vector3 initialAngularVelocity)
        {
            Vector3 position = start;
            Vector3 velocity = initialVelocity;
            Vector3 angularVelocity = initialAngularVelocity;
            int steps = Mathf.Clamp(
                Mathf.CeilToInt(duration / 0.015f), 24, 180);
            float step = duration / steps;
            float ballMass = ballBody != null
                ? Mathf.Max(0.05f, ballBody.mass) : 0.43f;

            for (int i = 0; i < steps; i++)
            {
                float speed = velocity.magnitude;
                bool grounded = position.y <= BallRadius + 0.025f &&
                    Mathf.Abs(velocity.y) <= BallGroundContactVerticalSpeed;
                Vector3 acceleration = Physics.gravity;
                if (speed > 0.05f)
                {
                    float dragCoefficient = grounded
                        ? BallDragCoefficient
                        : CalculateBallAirDragCoefficient(speed);
                    float dynamicPressure = 0.5f * BallAirDensity * speed * speed;
                    acceleration -= velocity.normalized *
                        (dynamicPressure * BallCrossSectionArea *
                         dragCoefficient / ballMass);

                    if (grounded)
                    {
                        Vector3 groundVelocity = velocity;
                        groundVelocity.y = 0f;
                        float groundSpeed = groundVelocity.magnitude;
                        if (groundSpeed > 0.025f)
                        {
                            float rollingDeceleration = Mathf.Min(
                                BallRollingResistanceAcceleration,
                                groundSpeed / Mathf.Max(0.001f, step));
                            acceleration -= groundVelocity.normalized *
                                rollingDeceleration;
                        }
                    }
                    else
                    {
                        float spin = angularVelocity.magnitude;
                        if (spin > 0.5f)
                        {
                            Vector3 magnusDirection = Vector3.Cross(
                                angularVelocity / spin, velocity / speed);
                            if (magnusDirection.sqrMagnitude > 0.0001f)
                            {
                                float liftCoefficient =
                                    CalculateBallLiftCoefficient(speed, spin);
                                acceleration += magnusDirection.normalized *
                                    (dynamicPressure * BallCrossSectionArea *
                                     liftCoefficient / ballMass);
                            }

                            float spinDecayAcceleration = Mathf.Clamp(
                                0.12f + speed * 0.0105f, 0.12f, 0.42f);
                            angularVelocity = Vector3.MoveTowards(
                                angularVelocity, Vector3.zero,
                                spinDecayAcceleration * step);
                        }
                    }
                }

                // Semi-implicit integration is stable for the short flight
                // steps used by the pass/shot trajectory solver.
                velocity += acceleration * step;
                position += velocity * step;
            }

            return position;
        }

        private Vector3 SolveGroundPassVelocity(
            Vector3 start,
            Vector3 target,
            float desiredArrivalSpeed,
            float maximumLaunchSpeed)
        {
            Vector3 displacement = target - start;
            displacement.y = 0f;
            float distance = displacement.magnitude;
            if (distance < 0.05f)
                return Vector3.zero;

            float ballMass = ballBody != null
                ? Mathf.Max(0.05f, ballBody.mass) : 0.43f;
            float quadraticDrag = 0.5f * BallAirDensity *
                BallCrossSectionArea * BallDragCoefficient / ballMass;
            float rollingDeceleration = BallRollingResistanceAcceleration;
            float arrivalSpeed = Mathf.Clamp(desiredArrivalSpeed, 2.8f, 12.0f);

            // For dv/dt = -(a + k*v^2), integrate distance analytically:
            // v0^2 = ((a + k*vArrival^2) * exp(2*k*distance) - a) / k.
            // Short passes therefore launch much slower than long switches.
            float exponent = Mathf.Clamp(2f * quadraticDrag * distance, 0f, 2.4f);
            float launchSpeedSquared =
                ((rollingDeceleration + quadraticDrag * arrivalSpeed * arrivalSpeed) *
                    Mathf.Exp(exponent) - rollingDeceleration) /
                Mathf.Max(quadraticDrag, 0.0001f);
            float launchSpeed = Mathf.Sqrt(Mathf.Max(0f, launchSpeedSquared));
            launchSpeed = Mathf.Clamp(launchSpeed, 3.5f, maximumLaunchSpeed);

            return displacement.normalized * launchSpeed;
        }

        private float EstimateGroundPassFlightTime(
            float distance, float desiredArrivalSpeed, float maximumLaunchSpeed)
        {
            if (distance < 0.05f)
                return 0f;

            float ballMass = ballBody != null
                ? Mathf.Max(0.05f, ballBody.mass) : 0.43f;
            float quadraticDrag = 0.5f * BallAirDensity *
                BallCrossSectionArea * BallDragCoefficient / ballMass;
            float rollingDeceleration = BallRollingResistanceAcceleration;
            float arrivalSpeed = Mathf.Clamp(desiredArrivalSpeed, 2.8f, 12.0f);
            float exponent = Mathf.Clamp(
                2f * quadraticDrag * distance, 0f, 2.4f);
            float launchSpeedSquared =
                ((rollingDeceleration + quadraticDrag * arrivalSpeed * arrivalSpeed) *
                    Mathf.Exp(exponent) - rollingDeceleration) /
                Mathf.Max(quadraticDrag, 0.0001f);
            float launchSpeed = Mathf.Sqrt(Mathf.Max(0f, launchSpeedSquared));
            launchSpeed = Mathf.Clamp(launchSpeed, 3.5f, maximumLaunchSpeed);

            // Exact time integral for dv/dt = -(rollingDeceleration + k*v^2).
            float root = Mathf.Sqrt(quadraticDrag /
                Mathf.Max(0.0001f, rollingDeceleration));
            float timeScale = Mathf.Sqrt(
                Mathf.Max(0.000001f, rollingDeceleration * quadraticDrag));
            float flightTime = (
                Mathf.Atan(launchSpeed * root) -
                Mathf.Atan(arrivalSpeed * root)) / timeScale;
            return Mathf.Clamp(flightTime, 0.08f, 5.0f);
        }

        private float CalculateGroundPassArrivalSpeed(
            PrototypeFootballerAgent passer,
            PrototypeFootballerAgent receiver,
            List<PrototypeFootballerAgent> opponents,
            float distance,
            float strikeQuality,
            PrototypeFootballAction action)
        {
            float receiverPressure = NearestOpponentDistance(
                opponents, receiver.transform.position);
            float pressureUrgency = 1f -
                Mathf.InverseLerp(1.5f, 7f, receiverPressure);
            float passerQuality = Mathf.Clamp01(
                passer.PassingRating / 100f);
            float receiverControl = Mathf.Clamp01(
                receiver.FirstTouchRating / 100f);

            // Short ground passes must be cushioned into the receiving player's stride.
            // Do not launch every short pass at a fixed fast minimum: that causes the
            // ball to outrun a receiver who is trying to meet a measured boot contact.
            float distanceBlend = Mathf.InverseLerp(3f, 26f, distance);
            float desiredArrivalSpeed = Mathf.Lerp(4.18f, 7.30f, distanceBlend);
            if (action == PrototypeFootballAction.ThroughPass)
                desiredArrivalSpeed += 1.25f;
            else if (action == PrototypeFootballAction.SwitchPlay)
                desiredArrivalSpeed += 0.65f;
            else if (action == PrototypeFootballAction.Cutback)
                desiredArrivalSpeed += 0.05f;

            desiredArrivalSpeed += Mathf.Lerp(0f, 0.50f, pressureUrgency);
            desiredArrivalSpeed += Mathf.Lerp(-0.10f, 0.30f, passerQuality);
            desiredArrivalSpeed -= Mathf.Lerp(0.15f, 0.55f, receiverControl);
            desiredArrivalSpeed *= Mathf.Lerp(0.94f, 1f, strikeQuality);

            // Slightly cushion normal passes without draining pace from longer balls.
            // Pressured receivers and through runs still receive a firmer delivery.
            float minimumArrivalSpeed = action == PrototypeFootballAction.ThroughPass
                ? 4.2f
                : action == PrototypeFootballAction.SwitchPlay ? 3.5f : 3.3f;
            float maximumArrivalSpeed = action == PrototypeFootballAction.ThroughPass
                ? 9.4f : 8.2f;
            return Mathf.Clamp(desiredArrivalSpeed, minimumArrivalSpeed, maximumArrivalSpeed);
        }

        private Vector3 SolveBallLaunchVelocity(
            Vector3 start,
            Vector3 target,
            float flightTime,
            float maximumLaunchSpeed)
        {
            return SolveBallLaunchVelocity(
                start, target, flightTime, maximumLaunchSpeed,
                false, PrototypeFootSide.Right, 0f, false,
                PrototypeKickStyle.DrivenInstep);
        }

        private Vector3 SolveBallLaunchVelocity(
            Vector3 start,
            Vector3 target,
            float flightTime,
            float maximumLaunchSpeed,
            PrototypeFootSide strikeFoot,
            float strikeTechnique,
            bool powerfulStrike,
            PrototypeKickStyle strikeStyle = PrototypeKickStyle.DrivenInstep)
        {
            return SolveBallLaunchVelocity(
                start, target, flightTime, maximumLaunchSpeed,
                true, strikeFoot, strikeTechnique, powerfulStrike, strikeStyle);
        }

        private Vector3 SolveBallLaunchVelocity(
            Vector3 start,
            Vector3 target,
            float flightTime,
            float maximumLaunchSpeed,
            bool predictStrikeSpin,
            PrototypeFootSide strikeFoot,
            float strikeTechnique,
            bool powerfulStrike,
            PrototypeKickStyle strikeStyle)
        {
            float safeFlightTime = Mathf.Clamp(flightTime, 0.20f, 2.5f);
            Vector3 launchVelocity =
                (target - start -
                    Physics.gravity * (0.5f * safeFlightTime * safeFlightTime)) /
                safeFlightTime;

            // Correct the ballistic estimate against the same speed-dependent
            // drag and Magnus model used by the live Rigidbody. When a foot
            // strike is expected, its off-centre contact spin is included too.
            for (int iteration = 0; iteration < 10; iteration++)
            {
                Vector3 predictedSpin = predictStrikeSpin
                    ? CalculateBootStrikeAngularVelocity(
                        strikeFoot, launchVelocity,
                        launchVelocity.magnitude, strikeTechnique, powerfulStrike,
                        strikeStyle)
                    : Vector3.zero;
                Vector3 predicted = PredictBallPositionForLaunch(
                    start, launchVelocity, safeFlightTime, predictedSpin);
                Vector3 error = target - predicted;
                if (error.sqrMagnitude < 0.0225f)
                    break;

                launchVelocity += error / safeFlightTime * 1.08f;
                if (launchVelocity.magnitude > maximumLaunchSpeed)
                    launchVelocity = launchVelocity.normalized * maximumLaunchSpeed;
            }

            return launchVelocity;
        }

        private bool TryFindFullGoalCrossing(Vector3 previous, Vector3 current,
            out int direction, out Vector3 crossingPoint)
        {
            direction = 0;
            crossingPoint = Vector3.zero;

            if (current.z > previous.z &&
                previous.z < GoalLineZ + BallRadius &&
                current.z >= GoalLineZ + BallRadius)
            {
                direction = 1;
            }
            else if (current.z < previous.z &&
                previous.z > -GoalLineZ - BallRadius &&
                current.z <= -GoalLineZ - BallRadius)
            {
                direction = -1;
            }

            if (direction == 0 || direction != activeShotDirection)
                return false;

            float crossingZ = direction * (GoalLineZ + BallRadius);
            float denominator = current.z - previous.z;
            if (Mathf.Abs(denominator) < 0.0001f)
                return false;

            float progress = Mathf.Clamp01((crossingZ - previous.z) / denominator);
            crossingPoint = Vector3.Lerp(previous, current, progress);

            // The whole sphere must pass between the inner post faces and below
            // the underside of the crossbar, with its bottom above the goal line.
            bool insideWidth = Mathf.Abs(crossingPoint.x) + BallRadius <=
                GoalInsideHalfWidth;
            bool insideHeight = crossingPoint.y - BallRadius >= 0f &&
                crossingPoint.y + BallRadius <= GoalClearHeight;

            return insideWidth && insideHeight;
        }

        private void AwardGoalAtLine(int direction, Vector3 crossingPoint)
        {
            if (!shotInProgress || goalAwardedForCurrentShot ||
                direction != activeShotDirection)
                return;

            goalAwardedForCurrentShot = true;
            if (activeShotHomeTeam)
                homeScore++;
            else
                awayScore++;

            crowdCheerUntil = Time.time + 4.5f;
            TriggerGoalCelebration();
            lastActionLabel = activeShotHomeTeam ? "GOAL — BLUE" : "GOAL — RED";
            Debug.Log("[TF3D][GOAL] Full ball crossed the goal line. Direction=" +
                direction + ", crossing=" + crossingPoint +
                ", score=" + homeScore + "-" + awayScore + ".");
        }

        private void TriggerGoalCelebration()
        {
            List<PrototypeFootballerAgent> scoringTeam =
                activeShotHomeTeam ? homeTeam : awayTeam;
            for (int i = 0; i < scoringTeam.Count; i++)
            {
                PrototypeFootballerAgent player = scoringTeam[i];
                if (player == null ||
                    player.Role == PrototypePlayerRole.Goalkeeper)
                    continue;

                // Celebrate in place. Do not send the whole team into a pile
                // around the scorer; tactical spacing remains intact.
                if (activeShotShooter != null && player != activeShotShooter)
                    player.SetFacingDirection(
                        activeShotShooter.transform.position - player.transform.position);
                player.BeginGoalCelebration(1.15f);
            }
        }

        private void SetBallKinematic(bool kinematic)
        {
            if (ballBody == null)
                return;

            if (kinematic)
            {
                ballBody.linearVelocity = Vector3.zero;
                ballBody.angularVelocity = Vector3.zero;
                ballBody.useGravity = false;
                ballBody.isKinematic = true;
            }
            else
            {
                ballBody.isKinematic = false;
                ballBody.useGravity = true;
                ballBody.WakeUp();
            }
        }

        private void SetBallPosition(Vector3 position)
        {
            if (ballBody != null)
                ballBody.position = position;

            if (ball != null)
                ball.position = position;

            // Keep the crossing segment origin aligned with every scripted
            // kinematic touch/restart teleport. FixedUpdate resumes from this
            // physical point when the ball is released again.
            previousPhysicsBallPosition = ballBody != null
                ? ballBody.position : position;
            hasPreviousPhysicsBallPosition = ballBody != null;
        }

        public void HandleBallCollision(Collision collision)
        {
            if (!shotInProgress || goalAwardedForCurrentShot ||
                shotGoalkeeperContact || shotDefenderBlocked ||
                ballBody == null || collision == null)
                return;

            PrototypeFootballerAgent goalkeeper =
                collision.collider.GetComponentInParent<PrototypeFootballerAgent>();
            if (goalkeeper == null || goalkeeper.IsHome == activeShotHomeTeam)
                return;

            Vector3 contactPoint = collision.contactCount > 0
                ? collision.GetContact(0).point : ball.position;
            float impactSpeed = collision.relativeVelocity.magnitude;
            if (goalkeeper.Role != PrototypePlayerRole.Goalkeeper)
            {
                // Outfield defenders block the real ball with their body/legs.
                // The physics collision has already started the deflection; apply
                // a small skill-based clearance impulse and preserve the rebound.
                shotDefenderBlocked = true;
                lastTouchHomeTeam = goalkeeper.IsHome;
                Vector3 blockNormal = contactPoint - goalkeeper.transform.position;
                blockNormal.y = 0f;
                if (blockNormal.sqrMagnitude < 0.001f)
                    blockNormal = -ballBody.linearVelocity;
                if (blockNormal.sqrMagnitude < 0.001f)
                    blockNormal = Vector3.forward * (goalkeeper.IsHome ? 1f : -1f);
                blockNormal.Normalize();

                float blockQuality = Mathf.Clamp01(
                    (goalkeeper.PositioningRating * 0.36f +
                     goalkeeper.TacklingRating * 0.24f +
                     goalkeeper.BalanceRating * 0.18f +
                     goalkeeper.DecisionMakingRating * 0.22f) / 100f);
                Vector3 deflection = blockNormal * Mathf.Lerp(1.0f, 3.2f, blockQuality);
                deflection.y += Mathf.Lerp(0.35f, 1.65f, blockQuality);
                ballBody.linearVelocity = Vector3.ClampMagnitude(
                    ballBody.linearVelocity + deflection, 25f);
                goalkeeper.BeginChallengeAction(
                    PrototypeChallengeType.ShotBlock, ball.position, 0.48f, 0.62f);
                lastActionLabel = "DEFENDER BLOCK — SECOND BALL";
                Debug.Log("[TF3D][BLOCK] " + (goalkeeper.IsHome ? "HOME" : "AWAY") +
                    " #" + goalkeeper.ShirtNumber +
                    " blocked shot; impact=" + impactSpeed.ToString("0.0") +
                    ", block quality=" + blockQuality.ToString("0.00") + ".");
                return;
            }

            shotGoalkeeperContact = true;
            lastTouchHomeTeam = !activeShotHomeTeam;
            bool catchable = contactPoint.y <= 1.55f && impactSpeed <= 21f;
            float catchChance = Mathf.Lerp(
                0.28f, 0.72f, goalkeeper.GoalkeeperHandling / 100f);
            catchChance *= Mathf.Clamp01(1.18f - impactSpeed / 32f);
            shotGoalkeeperCaught = catchable && Random.value < catchChance;

            if (shotGoalkeeperCaught)
            {
                SetBallKinematic(true);
                SetBallPosition(BallPositionFor(goalkeeper));
                ClearOffsideSnapshot();
                lastActionLabel = "GOALKEEPER CATCH";
            }
            else
            {
                // The physics material supplies the primary rebound. Add a small
                // lateral clearance bias so parries do not fall straight to feet.
                Vector3 rebound = ballBody.linearVelocity;
                List<PrototypeFootballerAgent> attackers =
                    activeShotHomeTeam ? homeTeam : awayTeam;
                PrototypeFootballerAgent nearestAttacker =
                    FindNearestPlayer(attackers, contactPoint);
                float clearSide = nearestAttacker != null &&
                    nearestAttacker.transform.position.x >= contactPoint.x ? -1f : 1f;
                rebound.x += clearSide * 2.6f;
                rebound.y = Mathf.Max(rebound.y, 1.1f);
                ballBody.linearVelocity = Vector3.ClampMagnitude(rebound, 25f);
                lastActionLabel = "GOALKEEPER PARRY";
            }

            Debug.Log("[TF3D][KEEPER] Physical ball contact: " +
                (shotGoalkeeperCaught ? "caught" : "parried") +
                ", impactSpeed=" + impactSpeed.ToString("0.0") + ".");
        }

        private void BeginHalfTime()
        {
            matchPeriod = MatchPeriod.HalfTime;
            halfTimeBreakRemaining = HalfTimeBreakUnscaledSeconds;
            matchSeconds = MatchHalfDurationSeconds;
            lastActionLabel = "HALF TIME — BREAK";
            Time.timeScale = 0f;
            Debug.Log("[TF3D][CLOCK] Half-time at 45:00. Match paused for " +
                HalfTimeBreakUnscaledSeconds.ToString("0") +
                " real seconds; second half will resume at the selected speed.");
        }

        private void BeginSecondHalf()
        {
            matchPeriod = MatchPeriod.SecondHalf;
            halfTimeBreakRemaining = 0f;
            lastActionLabel = "SECOND HALF — PLAY ON";
            SetMatchSpeed(selectedMatchSpeedIndex);
            Debug.Log("[TF3D][CLOCK] Second half started at 45:00.");
        }

        private void FinishMatch()
        {
            matchPeriod = MatchPeriod.FullTime;
            matchSeconds = MatchFullDurationSeconds;
            Time.timeScale = 0f;

            string result = homeScore > awayScore
                ? "BLUE WIN"
                : awayScore > homeScore ? "RED WIN" : "DRAW";
            lastActionLabel = "FULL TIME — " + result;
            Debug.Log("[TF3D][CLOCK] Full time at 90:00. Final score=" +
                homeScore + "-" + awayScore + ".");
        }

        private void Update()
        {
            if (!SystemInfo.supportsDynamicResolution)
                EnsureMobileMatchRenderTexture();
            using (TF3DPerformanceMonitor.VisualScaleMarker.Auto())
                UpdateFarPlayerVisualReadabilityScale();
            using (TF3DPerformanceMonitor.ShadowBudgetMarker.Auto())
                UpdateMobilePlayerShadowBudget();

            // Half-time is a short real-time intermission. Unity's scaled gameplay,
            // physics and coroutines stay frozen; only this countdown uses unscaled time.
            if (matchPeriod == MatchPeriod.HalfTime)
            {
                halfTimeBreakRemaining -= Time.unscaledDeltaTime;
                lastActionLabel = "HALF TIME — " +
                    Mathf.Max(0, Mathf.CeilToInt(halfTimeBreakRemaining)) + "s";
                if (halfTimeBreakRemaining <= 0f)
                    BeginSecondHalf();
                return;
            }

            if (matchPeriod == MatchPeriod.FullTime)
                return;

            using (TF3DPerformanceMonitor.CrowdUpdateMarker.Auto())
                UpdateStadiumCrowd();
            matchSeconds += Time.deltaTime *
                MatchClockSecondsPerSimulationSecond;

            if (matchPeriod == MatchPeriod.FirstHalf &&
                matchSeconds >= MatchHalfDurationSeconds)
            {
                BeginHalfTime();
                return;
            }

            if (matchPeriod == MatchPeriod.SecondHalf &&
                matchSeconds >= MatchFullDurationSeconds)
            {
                FinishMatch();
                return;
            }

            UpdateAdvantageState();
            TryResolveOffsideInterference();

            if (looseBall && looseBallStartedAt < 0f)
                looseBallStartedAt = Time.time;
            else if (!looseBall)
                looseBallStartedAt = -1f;

            if (ballOwner != null && ballOwner.IsFallen)
            {
                Debug.Log("[TF3D][DUEL] Ball carrier fell; possession becomes a live loose ball.");
                ballOwner = null;
                intendedReceiver = null;
                ballCarrierDribbleActive = false;
                firstTouchUntil = 0f;
                looseBall = true;
                if (ballBody != null && ballBody.isKinematic)
                    SetBallKinematic(false);
                nextPassTime = Time.time + 0.25f;
            }

            if (ballOwner != null && Time.time < firstTouchUntil && ball != null)
                ballOwner.UpdateFirstTouchBallTarget(ball.position);

            if (ballOwner != null && !passInProgress)
            {
                if (ballCarrierDribbleActive)
                {
                    UpdatePhysicalDribbleTouches();
                }
                else if (Time.time >= firstTouchUntil)
                {
                    Vector3 expectedControlPoint = BallPositionFor(ballOwner);
                    if (ballBody != null && !ballBody.isKinematic &&
                        (FlatDistance(ball.position, expectedControlPoint) > 1.45f ||
                         ball.position.y > 1.25f))
                    {
                        // A poor first touch can escape the player. Keep it dynamic
                        // and let both teams contest the rebound instead of teleporting
                        // it back to the receiver's boot.
                        ballOwner = null;
                        intendedReceiver = null;
                        looseBall = true;
                        nextPassTime = Time.time + 0.20f;
                        Debug.Log("[TF3D][FIRST-TOUCH] Miscontrol; ball released for a live contest.");
                    }
                    else if (ballOwner.Role == PrototypePlayerRole.Goalkeeper)
                    {
                        if (ballBody != null && !ballBody.isKinematic)
                            SetBallKinematic(true);
                        // Do not overwrite the carrier's tactical facing every frame.
                        // The AI may deliberately face a teammate, shield from pressure,
                        // or carry diagonally while the ball attachment follows that facing.
                        SetBallPosition(expectedControlPoint);
                    }
                    else
                    {
                        // Cushioning is finished: hand the still-live ball to
                        // contact-driven close control instead of pinning it
                        // kinematically to the carry anchor every frame.
                        ballCarrierDribbleActive = true;
                        BeginPhysicalDribble(ballOwner);
                    }
                }

                TryResolveBallCarrierChallenge();
                if (ballOwner != null && !challengeResolutionInProgress &&
                    Time.time >= nextPassTime)
                    StartCoroutine(PlayNextPass());
            }

            if (ball != null)
            {
                float sampleDelta = Mathf.Max(Time.deltaTime, 0.001f);
                observedBallVelocity = hasObservedBallPosition
                    ? (ball.position - lastObservedBallPosition) / sampleDelta
                    : Vector3.zero;
                observedBallVelocity.y = 0f;
                if (observedBallVelocity.magnitude > 22f)
                    observedBallVelocity = observedBallVelocity.normalized * 22f;

                lastObservedBallPosition = ball.position;
                hasObservedBallPosition = true;

                if (!deadBallRestartInProgress && Time.time >= nextTacticalDecisionTime)
                {
                    nextTacticalDecisionTime = Time.time + TacticalDecisionInterval;
                    UpdateTacticalMovement();
                }
            }

            // Side-line broadcast camera: the long axis of the pitch runs across
            // the screen, like a televised football match. Pan gently along that axis.
            if (looseBall && !passInProgress && !deadBallRestartInProgress)
                UpdateLooseBallRecovery();

            UpdateBroadcastCameraTracking();
        }

        private void UpdateBroadcastCameraTracking()
        {
            if (broadcastCamera == null || ball == null)
                return;

            // The ball Rigidbody is authoritative. A short velocity lead lets the
            // camera anticipate passes without following interpolation jitter.
            Vector3 liveBallPosition = ballBody != null
                ? ballBody.position : ball.position;
            Vector3 liveBallVelocity = ballBody != null
                ? ballBody.linearVelocity : Vector3.zero;
            float predictedBallZ = liveBallPosition.z +
                Mathf.Clamp(liveBallVelocity.z * BroadcastCameraVelocityLookAheadTime,
                    -12f, 12f);

            // HOME attacks toward +Z and AWAY toward -Z in the current half.
            // Smooth the direction change so turnovers do not produce a camera snap.
            float desiredAttackDirection = homePossession ? 1f : -1f;
            broadcastCameraAttackDirection = Mathf.SmoothDamp(
                broadcastCameraAttackDirection,
                desiredAttackDirection,
                ref broadcastCameraAttackDirectionVelocity,
                BroadcastCameraAttackDirectionSmoothTime,
                2f,
                Time.deltaTime);
            float attackDirection = Mathf.Clamp(
                broadcastCameraAttackDirection, -1f, 1f);
            if (Mathf.Abs(attackDirection) < 0.025f)
                attackDirection = desiredAttackDirection * 0.025f;

            float attackingGoalZ = attackDirection * GoalLineZ;
            float distanceToAttackingGoal = Mathf.Abs(
                attackingGoalZ - predictedBallZ);

            // A wide tactical picture is used while the ball is far from goal.
            // The camera gradually tightens as play enters the final third/box.
            float targetZoom = Mathf.InverseLerp(
                BroadcastCameraZoomInGoalDistance,
                BroadcastCameraZoomOutGoalDistance,
                distanceToAttackingGoal);
            broadcastCameraZoom = Mathf.SmoothDamp(
                broadcastCameraZoom,
                targetZoom,
                ref broadcastCameraZoomVelocity,
                BroadcastCameraZoomSmoothTime,
                1.8f,
                Time.deltaTime);
            broadcastCameraZoom = Mathf.Clamp01(broadcastCameraZoom);

            // Keep the ball and the attacked goal inside one broadcast composition.
            // The focus sits 30% of the way from the ball toward the goal; the
            // attacking goal remains ahead of play instead of being cropped away.
            float targetPanZ = Mathf.Lerp(
                predictedBallZ,
                attackingGoalZ,
                BroadcastCameraGoalFocusFactor);
            targetPanZ = Mathf.Clamp(
                targetPanZ,
                -BroadcastCameraMaxPanZ,
                BroadcastCameraMaxPanZ);
            float targetFocusX = Mathf.Clamp(
                liveBallPosition.x * BroadcastCameraFocusXFactor,
                -BroadcastCameraMaxFocusX,
                BroadcastCameraMaxFocusX);

            broadcastCameraPanZ = Mathf.SmoothDamp(
                broadcastCameraPanZ,
                targetPanZ,
                ref broadcastCameraPanVelocity,
                BroadcastCameraSmoothTime,
                18f,
                Time.deltaTime);
            broadcastCameraFocusX = Mathf.SmoothDamp(
                broadcastCameraFocusX,
                targetFocusX,
                ref broadcastCameraFocusXVelocity,
                BroadcastCameraFocusXSmoothTime,
                8f,
                Time.deltaTime);

            float cameraX = Mathf.Lerp(
                BroadcastCameraBaseX,
                BroadcastCameraWideBaseX,
                broadcastCameraZoom);
            float cameraY = Mathf.Lerp(
                BroadcastCameraBaseY,
                BroadcastCameraWideBaseY,
                broadcastCameraZoom);
            float cameraLookAhead = Mathf.Lerp(
                BroadcastCameraLookAheadMeters,
                BroadcastCameraWideLookAheadMeters,
                broadcastCameraZoom);

            // The camera stays on the same sideline but turns smoothly with the
            // attacking direction. It therefore sees the goal being attacked,
            // not the goal behind the camera after a turnover.
            broadcastCamera.position = new Vector3(
                cameraX,
                cameraY,
                broadcastCameraPanZ - attackDirection * cameraLookAhead);
            broadcastCamera.LookAt(new Vector3(
                broadcastCameraFocusX,
                0f,
                broadcastCameraPanZ));

            // Update the lens only when the screen aspect or zoom profile changes.
            if (broadcastCameraComponent != null &&
                (Mathf.Abs(broadcastCameraComponent.aspect - lastBroadcastAspect) > 0.001f ||
                 Mathf.Abs(broadcastCameraZoom - lastBroadcastZoom) > 0.002f))
                ApplyBroadcastCameraFraming();

            if (Time.time >= nextPlayerVisibilityCheck)
            {
                nextPlayerVisibilityCheck = Time.time + 2f;
                CheckPlayerVisibility(false);
            }
        }

        private void CreateMaterials()
        {
            grassMaterial = MakeGrassMaterial(new Color(0.055f, 0.31f, 0.075f, 1f));
            lineMaterial = MakeMaterial(new Color(0.92f, 0.95f, 0.88f));
            // The home kit follows the supplied deep-violet/navy reference.
            // Away players keep a strong red contrast for clear broadcast readability.
            homeMaterial = MakePlayerMaterial(new Color(0.18f, 0.12f, 0.43f), 0.10f);
            awayMaterial = MakePlayerMaterial(new Color(0.84f, 0.10f, 0.15f), 0.10f);
            homeKeeperMaterial = MakePlayerMaterial(new Color(0.98f, 0.72f, 0.08f), 0.12f);
            awayKeeperMaterial = MakePlayerMaterial(new Color(0.05f, 0.82f, 0.72f), 0.12f);
            skinMaterial = MakePlayerMaterial(new Color(0.76f, 0.55f, 0.42f), 0.24f);
            kitShortsMaterial = MakePlayerMaterial(new Color(0.91f, 0.92f, 0.90f), 0.08f);
            kitTrimMaterial = MakePlayerMaterial(new Color(0.91f, 0.78f, 0.32f), 0.16f);
            jerseyNumberHomeMaterial = MakePlayerMaterial(new Color(0.98f, 0.84f, 0.36f), 0.14f);
            jerseyNumberAwayMaterial = MakePlayerMaterial(new Color(0.97f, 0.97f, 0.94f), 0.14f);
            homeSockMaterial = MakePlayerMaterial(new Color(0.055f, 0.075f, 0.22f), 0.08f);
            awaySockMaterial = MakePlayerMaterial(new Color(0.20f, 0.055f, 0.075f), 0.08f);
            eyeIrisMaterial = MakePlayerMaterial(new Color(0.25f, 0.14f, 0.075f), 0.22f);
            bootMaterials = new[]
            {
                MakePlayerMaterial(new Color(0.92f, 0.22f, 0.075f), 0.34f),
                MakePlayerMaterial(new Color(0.91f, 0.92f, 0.90f), 0.30f),
                MakePlayerMaterial(new Color(0.075f, 0.085f, 0.105f), 0.28f)
            };
            skinToneMaterials = new[]
            {
                skinMaterial,
                MakePlayerMaterial(new Color(0.91f, 0.70f, 0.55f), 0.24f),
                MakePlayerMaterial(new Color(0.66f, 0.45f, 0.34f), 0.24f),
                MakePlayerMaterial(new Color(0.48f, 0.32f, 0.25f), 0.24f)
            };
            hairToneMaterials = new[]
            {
                MakePlayerMaterial(new Color(0.08f, 0.055f, 0.04f), 0.06f),
                MakePlayerMaterial(new Color(0.24f, 0.13f, 0.065f), 0.06f),
                MakePlayerMaterial(new Color(0.36f, 0.23f, 0.12f), 0.06f),
                MakePlayerMaterial(new Color(0.12f, 0.10f, 0.085f), 0.06f)
            };
            ballMaterial = MakeMaterial(new Color(0.96f, 0.96f, 0.92f));
            darkMaterial = MakeMaterial(new Color(0.035f, 0.055f, 0.085f));
            standMaterial = MakeMaterial(new Color(0.16f, 0.20f, 0.29f));

            Shader crowdShader = Resources.Load<Shader>("TF3D_Crowd");
            if (crowdShader == null || !crowdShader.isSupported)
                throw new System.Exception("Resources/TF3D_Crowd.shader is missing or unsupported.");
            crowdMaterial = new Material(crowdShader);
            crowdPropertyBlock = new MaterialPropertyBlock();

            ballPhysicsMaterial = new PhysicsMaterial("TF3D Ball Contact");
            ballPhysicsMaterial.dynamicFriction = 0.18f;
            ballPhysicsMaterial.staticFriction = 0.22f;
            ballPhysicsMaterial.bounciness = 0.42f;
            ballPhysicsMaterial.frictionCombine = PhysicsMaterialCombine.Average;
            // Do not let the ball override the turf's bounce response. With
            // Average on both surfaces, the combined restitution is predictable.
            ballPhysicsMaterial.bounceCombine = PhysicsMaterialCombine.Average;

            goalFramePhysicsMaterial = new PhysicsMaterial("TF3D Goal Frame");
            goalFramePhysicsMaterial.dynamicFriction = 0.12f;
            goalFramePhysicsMaterial.staticFriction = 0.16f;
            goalFramePhysicsMaterial.bounciness = 0.72f;
            goalFramePhysicsMaterial.frictionCombine = PhysicsMaterialCombine.Minimum;
            goalFramePhysicsMaterial.bounceCombine = PhysicsMaterialCombine.Maximum;

            turfPhysicsMaterial = new PhysicsMaterial("TF3D Pitch Turf");
            turfPhysicsMaterial.dynamicFriction = 0.48f;
            turfPhysicsMaterial.staticFriction = 0.58f;
            turfPhysicsMaterial.bounciness = 0.16f;
            turfPhysicsMaterial.frictionCombine = PhysicsMaterialCombine.Average;
            turfPhysicsMaterial.bounceCombine = PhysicsMaterialCombine.Average;

            goalkeeperPhysicsMaterial = new PhysicsMaterial("TF3D Goalkeeper");
            goalkeeperPhysicsMaterial.dynamicFriction = 0.28f;
            goalkeeperPhysicsMaterial.staticFriction = 0.34f;
            goalkeeperPhysicsMaterial.bounciness = 0.20f;
            goalkeeperPhysicsMaterial.frictionCombine = PhysicsMaterialCombine.Average;
            goalkeeperPhysicsMaterial.bounceCombine = PhysicsMaterialCombine.Average;

            // Outfield and keeper bodies have low bounce and moderate friction so
            // shoulder-to-shoulder contacts separate players without pinballing.
            playerPhysicsMaterial = new PhysicsMaterial("TF3D Footballer Body");
            playerPhysicsMaterial.dynamicFriction = 0.34f;
            playerPhysicsMaterial.staticFriction = 0.42f;
            playerPhysicsMaterial.bounciness = 0.015f;
            playerPhysicsMaterial.frictionCombine = PhysicsMaterialCombine.Average;
            playerPhysicsMaterial.bounceCombine = PhysicsMaterialCombine.Minimum;

            netPhysicsMaterial = new PhysicsMaterial("TF3D Goal Net Backstop");
            netPhysicsMaterial.dynamicFriction = 0.20f;
            netPhysicsMaterial.staticFriction = 0.26f;
            netPhysicsMaterial.bounciness = 0.28f;
            netPhysicsMaterial.frictionCombine = PhysicsMaterialCombine.Average;
            netPhysicsMaterial.bounceCombine = PhysicsMaterialCombine.Average;
        }

        private Material MakePlayerMaterial(Color color, float smoothness)
        {
            Material material = MakeMaterial(color);
            material.SetFloat("_Metallic", 0f);
            material.SetFloat("_Smoothness", Mathf.Clamp01(smoothness));
            return material;
        }

        private Material MakeMaterial(Color color)
        {
            // Load the shader from Resources so Unity packages it in the Android player.
            // Shader.Find alone is not sufficient: unused shaders can be stripped from builds.
            Shader shader = Resources.Load<Shader>("TF3D_LitColor");
            if (shader == null)
            {
                throw new System.Exception(
                    "Resources/TF3D_LitColor.shader was not packaged or could not be loaded.");
            }
            if (!shader.isSupported)
            {
                throw new System.Exception(
                    "The packaged TacticForge/LitColor shader is unsupported by the active graphics API: " +
                    SystemInfo.graphicsDeviceType + ".");
            }

            Material material = new Material(shader);
            material.color = color;
            material.enableInstancing = true;
            return material;
        }

        private Material MakeGrassMaterial(Color color)
        {
            Shader shader = Resources.Load<Shader>("TF3D_Grass");
            if (shader == null || !shader.isSupported)
                throw new System.Exception(
                    "Resources/TF3D_Grass.shader is missing or unsupported.");

            Material material = new Material(shader);
            material.SetColor("_Color", color);
            material.color = color;
            material.SetFloat("_BandLength", 8.75f);
            material.SetFloat("_StripeStrength", 0.13f);
            material.SetFloat("_GrainStrength", 0.22f);
            material.enableInstancing = true;
            return material;
        }

        private GameObject MakePrimitive(PrimitiveType type, string objectName, Vector3 position,
            Vector3 scale, Material material, Transform parent = null)
        {
            if (parent == null && useStaticGeometryRoot)
                parent = staticGeometryRoot;

            GameObject item = GameObject.CreatePrimitive(type);
            item.name = objectName;
            item.transform.SetParent(parent, false);
            item.transform.position = position;
            item.transform.localScale = scale;
            Renderer renderer = item.GetComponent<Renderer>();
            if (renderer != null)
            {
                renderer.sharedMaterial = material;
                renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                renderer.receiveShadows = true;
            }
            Collider collider = item.GetComponent<Collider>();
            if (collider != null) Destroy(collider);
            return item;
        }

        private void BuildStadium()
        {
            MakePrimitive(PrimitiveType.Cube, "Stadium Ground", new Vector3(0f, -0.65f, 0f),
                new Vector3(150f, 0.8f, 150f), darkMaterial);

            // Three visible grandstands frame the pitch. The broadcast-side stand stays
            // open so the existing TV camera never has to look through a foreground roof.
            MakePrimitive(PrimitiveType.Cube, "West Stand Structure",
                new Vector3(-51f, 7f, 0f), new Vector3(13f, 13f, 116f), standMaterial);
            MakePrimitive(PrimitiveType.Cube, "North Stand Structure",
                new Vector3(0f, 7f, 68.5f), new Vector3(92f, 13f, 13f), standMaterial);
            MakePrimitive(PrimitiveType.Cube, "South Stand Structure",
                new Vector3(0f, 7f, -68.5f), new Vector3(92f, 13f, 13f), standMaterial);

            Material seatBlue = MakeMaterial(new Color(0.08f, 0.25f, 0.47f));
            Material seatRed = MakeMaterial(new Color(0.44f, 0.10f, 0.16f));
            Material roofMaterial = MakeMaterial(new Color(0.055f, 0.075f, 0.11f));
            Material trimMaterial = MakeMaterial(new Color(0.28f, 0.34f, 0.43f));
            Material glassMaterial = MakeMaterial(new Color(0.12f, 0.20f, 0.27f));

            // Stepped seating terraces create a visible grandstand profile without
            // adding colliders or per-seat GameObjects.
            for (int row = 0; row < 5; row++)
            {
                float y = 2.35f + row * 1.17f;
                float westX = -42.4f - row * 2.32f;
                float northZ = 56.0f + row * 2.32f;
                float southZ = -56.0f - row * 2.32f;

                MakePrimitive(PrimitiveType.Cube, "West Stand Tier " + row,
                    new Vector3(westX, y, 0f), new Vector3(2.75f, 0.42f, 108f),
                    row % 2 == 0 ? seatBlue : seatRed);
                MakePrimitive(PrimitiveType.Cube, "North Stand Tier " + row,
                    new Vector3(0f, y, northZ), new Vector3(88f, 0.42f, 2.75f),
                    row % 2 == 0 ? seatBlue : seatRed);
                MakePrimitive(PrimitiveType.Cube, "South Stand Tier " + row,
                    new Vector3(0f, y, southZ), new Vector3(88f, 0.42f, 2.75f),
                    row % 2 == 0 ? seatRed : seatBlue);
            }

            // Roofs, fascia and a small set of supports. Stand geometry stays static
            // and does not cast shadows; the mobile shadow budget is reserved for players.
            MakePrimitive(PrimitiveType.Cube, "West Stand Roof",
                new Vector3(-52.5f, 14.0f, 0f), new Vector3(18f, 0.78f, 120f), roofMaterial);
            MakePrimitive(PrimitiveType.Cube, "North Stand Roof",
                new Vector3(0f, 14.0f, 70f), new Vector3(96f, 0.78f, 18f), roofMaterial);
            MakePrimitive(PrimitiveType.Cube, "South Stand Roof",
                new Vector3(0f, 14.0f, -70f), new Vector3(96f, 0.78f, 18f), roofMaterial);
            for (int side = -1; side <= 1; side += 2)
            {
                MakePrimitive(PrimitiveType.Cube, "West Roof Support",
                    new Vector3(-59.2f, 8.5f, side * 52f),
                    new Vector3(0.85f, 11f, 0.85f), trimMaterial);
                MakePrimitive(PrimitiveType.Cube, "North Roof Support",
                    new Vector3(side * 42f, 8.5f, 76.4f),
                    new Vector3(0.85f, 11f, 0.85f), trimMaterial);
                MakePrimitive(PrimitiveType.Cube, "South Roof Support",
                    new Vector3(side * 42f, 8.5f, -76.4f),
                    new Vector3(0.85f, 11f, 0.85f), trimMaterial);
            }

            // A single batched impostor mesh per stand: hundreds of varied spectators,
            // no individual Animator, Rigidbody, or Collider components.
            BuildCrowdSection("West Stand Crowd", new Vector3(-42.45f, 0f, 0f),
                Vector3.forward, Vector3.left, Vector3.right, 70, 5, 0);
            BuildCrowdSection("North Stand Crowd", new Vector3(0f, 0f, 56.0f),
                Vector3.right, Vector3.forward, Vector3.back, 56, 5, 1);
            BuildCrowdSection("South Stand Crowd", new Vector3(0f, 0f, -56.0f),
                Vector3.right, Vector3.back, Vector3.forward, 56, 5, 2);

            // Keep the camera-side touchline low and open.
            MakePrimitive(PrimitiveType.Cube, "Near Touchline LED Board",
                new Vector3(39f, 0.42f, 0f), new Vector3(0.5f, 0.84f, 98f), seatBlue);
            MakePrimitive(PrimitiveType.Cube, "Far Touchline LED Board",
                new Vector3(-35.2f, 0.42f, 0f), new Vector3(0.5f, 0.84f, 98f), seatRed);

            BuildDugout("Home", -24f, homeMaterial, seatBlue, glassMaterial, trimMaterial);
            BuildDugout("Away", 24f, awayMaterial, seatRed, glassMaterial, trimMaterial);

            Debug.Log("[TF3D][STADIUM] Three stepped grandstands, 910 low-cost crowd impostors and two dugouts initialized.");
        }

        private void ValidateStadiumPresentation()
        {
            if (stadiumCrowdRenderers.Count != 5)
                throw new System.InvalidOperationException(
                    "Stadium presentation requires three stand crowd meshes and two dugout meshes; found " +
                    stadiumCrowdRenderers.Count + ".");

            int combinedVertexCount = 0;
            for (int i = 0; i < stadiumCrowdRenderers.Count; i++)
            {
                MeshRenderer renderer = stadiumCrowdRenderers[i];
                MeshFilter filter = renderer != null ? renderer.GetComponent<MeshFilter>() : null;
                if (renderer == null || filter == null || filter.sharedMesh == null ||
                    renderer.sharedMaterial != crowdMaterial)
                    throw new System.InvalidOperationException(
                        "Stadium crowd or dugout mesh " + i + " is missing its renderer, mesh or material.");

                combinedVertexCount += filter.sharedMesh.vertexCount;
            }

            if (combinedVertexCount < 20000)
                throw new System.InvalidOperationException(
                    "Stadium crowd mesh is unexpectedly small: " + combinedVertexCount + " vertices.");

            Debug.Log("[TF3D][STADIUM] Runtime validation passed: 3 crowd sections, 2 dugouts, " +
                combinedVertexCount + " combined vertices; no per-fan physics bodies.");
        }

        private void BuildCrowdSection(string objectName, Vector3 firstRowCenter,
            Vector3 axis, Vector3 rowDepth, Vector3 facing, int peoplePerRow, int rowCount, int standSeed)
        {
            List<Vector3> vertices = new List<Vector3>();
            List<int> triangles = new List<int>();
            List<Color32> colors = new List<Color32>();
            List<Vector2> animationData = new List<Vector2>();

            Color32[] shirtPalette =
            {
                new Color32(20, 72, 132, 255), new Color32(184, 35, 44, 255),
                new Color32(232, 232, 224, 255), new Color32(230, 178, 52, 255),
                new Color32(26, 132, 117, 255), new Color32(89, 65, 138, 255),
                new Color32(214, 106, 34, 255), new Color32(46, 52, 65, 255),
                new Color32(103, 145, 190, 255), new Color32(166, 68, 87, 255)
            };
            Color32[] skinPalette =
            {
                new Color32(214, 171, 137, 255), new Color32(164, 112, 82, 255),
                new Color32(236, 199, 164, 255), new Color32(126, 83, 65, 255)
            };
            Color32 shortsColor = new Color32(29, 34, 43, 255);
            float spacing = 1.17f;

            for (int row = 0; row < rowCount; row++)
            {
                Vector3 rowCenter = firstRowCenter + rowDepth * (row * 2.32f);
                rowCenter.y = 2.48f + row * 1.17f;
                for (int i = 0; i < peoplePerRow; i++)
                {
                    float along = (i - (peoplePerRow - 1) * 0.5f) * spacing;
                    Vector3 personPosition = rowCenter + axis * along;
                    int seed = i * 31 + row * 17 + standSeed * 101;
                    Color32 shirt = shirtPalette[Mathf.Abs(seed * 7 + row) % shirtPalette.Length];
                    Color32 skin = skinPalette[Mathf.Abs(seed * 3 + i) % skinPalette.Length];
                    float phase = (seed % 97) * 0.065f;
                    AddCrowdPerson(vertices, triangles, colors, animationData,
                        personPosition, axis, facing, shirt, skin, shortsColor, phase, seed);
                }
            }

            Mesh mesh = new Mesh();
            mesh.name = objectName + " Combined Mesh";
            if (vertices.Count > 65535)
                mesh.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.SetColors(colors);
            mesh.SetUVs(1, animationData);
            mesh.RecalculateBounds();

            GameObject crowdObject = new GameObject(objectName);
            if (staticGeometryRoot != null)
                crowdObject.transform.SetParent(staticGeometryRoot, false);
            MeshFilter filter = crowdObject.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;
            MeshRenderer renderer = crowdObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = crowdMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
            stadiumCrowdRenderers.Add(renderer);
            mesh.UploadMeshData(true);
        }

        private void AddCrowdPerson(List<Vector3> vertices, List<int> triangles,
            List<Color32> colors, List<Vector2> animationData, Vector3 origin,
            Vector3 axis, Vector3 facing, Color32 shirt, Color32 skin,
            Color32 shorts, float phase, int seed)
        {
            Vector3 front = facing * 0.075f;
            Vector3 up = Vector3.up;

            AppendCrowdQuad(vertices, triangles, colors, animationData,
                origin + up * 0.62f + front, axis, 0.48f, 0.56f, shirt, phase);
            AppendCrowdQuad(vertices, triangles, colors, animationData,
                origin + axis * -0.115f + up * 0.20f + front,
                axis, 0.13f, 0.34f, shorts, phase);
            AppendCrowdQuad(vertices, triangles, colors, animationData,
                origin + axis * 0.115f + up * 0.20f + front,
                axis, 0.13f, 0.34f, shorts, phase);

            AppendCrowdQuad(vertices, triangles, colors, animationData,
                origin + up * 1.04f + front, axis, 0.25f, 0.28f, skin, phase);

            bool cheering = seed % 6 == 0;
            Vector3 leftShoulder = origin - axis * 0.25f + up * 0.79f + front;
            Vector3 rightShoulder = origin + axis * 0.25f + up * 0.79f + front;
            Vector3 leftHand = leftShoulder - axis * 0.08f +
                up * (cheering ? 0.43f : -0.18f);
            Vector3 rightHand = rightShoulder + axis * 0.08f +
                up * (cheering && seed % 2 == 0 ? 0.43f : -0.18f);
            AppendCrowdLimb(vertices, triangles, colors, animationData,
                leftShoulder, leftHand, axis, 0.065f, shirt, phase);
            AppendCrowdLimb(vertices, triangles, colors, animationData,
                rightShoulder, rightHand, axis, 0.065f, shirt, phase);
        }

        private void AppendCrowdQuad(List<Vector3> vertices, List<int> triangles,
            List<Color32> colors, List<Vector2> animationData, Vector3 center,
            Vector3 axis, float width, float height, Color32 color, float phase,
            float motionWeight = 1f)
        {
            int start = vertices.Count;
            Vector3 right = axis.normalized * (width * 0.5f);
            Vector3 up = Vector3.up * (height * 0.5f);
            vertices.Add(center - right - up);
            vertices.Add(center + right - up);
            vertices.Add(center + right + up);
            vertices.Add(center - right + up);
            triangles.Add(start);
            triangles.Add(start + 1);
            triangles.Add(start + 2);
            triangles.Add(start);
            triangles.Add(start + 2);
            triangles.Add(start + 3);
            for (int i = 0; i < 4; i++)
            {
                colors.Add(color);
                animationData.Add(new Vector2(phase, motionWeight));
            }
        }

        private void AppendCrowdLimb(List<Vector3> vertices, List<int> triangles,
            List<Color32> colors, List<Vector2> animationData, Vector3 startPoint,
            Vector3 endPoint, Vector3 axis, float width, Color32 color, float phase,
            float motionWeight = 1f)
        {
            int start = vertices.Count;
            Vector3 side = axis.normalized * (width * 0.5f);
            vertices.Add(startPoint - side);
            vertices.Add(startPoint + side);
            vertices.Add(endPoint + side);
            vertices.Add(endPoint - side);
            triangles.Add(start);
            triangles.Add(start + 1);
            triangles.Add(start + 2);
            triangles.Add(start);
            triangles.Add(start + 2);
            triangles.Add(start + 3);
            for (int i = 0; i < 4; i++)
            {
                colors.Add(color);
                animationData.Add(new Vector2(phase, motionWeight));
            }
        }

        private void UpdateStadiumCrowd()
        {
            if (stadiumCrowdRenderers.Count == 0 || crowdPropertyBlock == null ||
                Time.unscaledTime < nextStadiumCrowdUpdateTime)
                return;

            nextStadiumCrowdUpdateTime =
                Time.unscaledTime + StadiumCrowdUpdateInterval;

            float target = Time.time < crowdCheerUntil ? 1f : 0.16f;
            crowdCheerStrength = Mathf.MoveTowards(crowdCheerStrength, target,
                Time.deltaTime * (target > crowdCheerStrength ? 1.8f : 0.75f));
            for (int i = 0; i < stadiumCrowdRenderers.Count; i++)
            {
                MeshRenderer renderer = stadiumCrowdRenderers[i];
                if (renderer == null)
                    continue;
                renderer.GetPropertyBlock(crowdPropertyBlock);
                crowdPropertyBlock.SetFloat("_CheerAmount", crowdCheerStrength);
                renderer.SetPropertyBlock(crowdPropertyBlock);
            }
        }

        private void BuildDugout(string teamName, float centerZ, Material teamMaterial,
            Material seatMaterial, Material glassMaterial, Material trimMaterial)
        {
            const float centerX = 42.1f;
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Floor",
                new Vector3(centerX, 0.30f, centerZ), new Vector3(5.1f, 0.35f, 10.2f), darkMaterial);
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Roof",
                new Vector3(centerX, 2.90f, centerZ), new Vector3(5.2f, 0.26f, 10.8f), darkMaterial);
            // A low rear screen leaves the substitutes' heads and upper bodies
            // visible from the existing sideline broadcast camera.
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Rear Panel",
                new Vector3(44.55f, 0.78f, centerZ), new Vector3(0.20f, 1.10f, 10.0f), glassMaterial);
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Side Panel Left",
                new Vector3(centerX, 1.52f, centerZ - 5.0f), new Vector3(5.0f, 2.5f, 0.20f), glassMaterial);
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Side Panel Right",
                new Vector3(centerX, 1.52f, centerZ + 5.0f), new Vector3(5.0f, 2.5f, 0.20f), glassMaterial);
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Front Pillar Left",
                new Vector3(39.65f, 1.52f, centerZ - 4.85f), new Vector3(0.22f, 2.5f, 0.22f), trimMaterial);
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Front Pillar Right",
                new Vector3(39.65f, 1.52f, centerZ + 4.85f), new Vector3(0.22f, 2.5f, 0.22f), trimMaterial);
            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Bench Base",
                new Vector3(41.8f, 0.72f, centerZ), new Vector3(1.0f, 0.22f, 8.7f), trimMaterial);

            // One combined mesh contains all eight chairs and eight seated substitutes.
            // This avoids dozens of independent renderers on a mobile device.
            BuildDugoutOccupants(teamName, centerZ, teamMaterial, seatMaterial);

            MakePrimitive(PrimitiveType.Cube, teamName + " Dugout Team Strip",
                new Vector3(44.38f, 2.75f, centerZ), new Vector3(0.08f, 0.12f, 8.4f), teamMaterial);
            Debug.Log("[TF3D][STADIUM] " + teamName + " dugout built with eight seated substitutes.");
        }

        private void BuildDugoutOccupants(string teamName, float centerZ,
            Material teamMaterial, Material seatMaterial)
        {
            List<Vector3> vertices = new List<Vector3>();
            List<int> triangles = new List<int>();
            List<Color32> colors = new List<Color32>();
            List<Vector2> animationData = new List<Vector2>();
            Color32 shirt = (Color32)teamMaterial.color;
            Color32 seat = (Color32)seatMaterial.color;
            Color32 skin = new Color32(205, 157, 123, 255);
            Color32 shorts = new Color32(30, 35, 44, 255);

            for (int i = 0; i < 8; i++)
            {
                float z = centerZ + (i - 3.5f) * 1.08f;
                float phase = i * 0.83f + (teamName == "Home" ? 0f : 1.7f);

                AppendCrowdQuad(vertices, triangles, colors, animationData,
                    new Vector3(41.55f, 0.94f, z), Vector3.forward,
                    0.78f, 0.16f, seat, phase, 0f);
                AppendCrowdQuad(vertices, triangles, colors, animationData,
                    new Vector3(41.24f, 1.20f, z), Vector3.forward,
                    0.78f, 0.48f, seat, phase, 0f);

                AppendCrowdQuad(vertices, triangles, colors, animationData,
                    new Vector3(42.20f, 1.10f, z), Vector3.forward,
                    0.34f, 0.25f, shorts, phase, 0.25f);
                AppendCrowdQuad(vertices, triangles, colors, animationData,
                    new Vector3(42.18f, 1.49f, z), Vector3.forward,
                    0.46f, 0.52f, shirt, phase, 0.25f);
                AppendCrowdQuad(vertices, triangles, colors, animationData,
                    new Vector3(42.18f, 1.92f, z), Vector3.forward,
                    0.25f, 0.27f, skin, phase, 0.25f);

                Vector3 leftShoulder = new Vector3(42.18f, 1.66f, z - 0.24f);
                Vector3 rightShoulder = new Vector3(42.18f, 1.66f, z + 0.24f);
                AppendCrowdLimb(vertices, triangles, colors, animationData,
                    leftShoulder, leftShoulder + new Vector3(-0.02f, -0.30f, -0.06f),
                    Vector3.forward, 0.065f, shirt, phase, 0.25f);
                AppendCrowdLimb(vertices, triangles, colors, animationData,
                    rightShoulder, rightShoulder + new Vector3(-0.02f, -0.30f, 0.06f),
                    Vector3.forward, 0.065f, shirt, phase, 0.25f);
            }

            Mesh mesh = new Mesh();
            mesh.name = teamName + " Dugout Seats and Substitutes";
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.SetColors(colors);
            mesh.SetUVs(1, animationData);
            mesh.RecalculateBounds();

            GameObject occupants = new GameObject(teamName + " Dugout Occupants");
            if (staticGeometryRoot != null)
                occupants.transform.SetParent(staticGeometryRoot, false);
            MeshFilter filter = occupants.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;
            MeshRenderer renderer = occupants.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = crowdMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
            stadiumCrowdRenderers.Add(renderer);
            mesh.UploadMeshData(true);
        }

        private void BuildPitch()
        {
            GameObject pitchBase = MakePrimitive(
                PrimitiveType.Plane, "105 x 68 metre pitch base", Vector3.zero,
                new Vector3(PitchWidth / 10f, 1f, PitchLength / 10f), grassMaterial);
            ValidatePitchMaterial(pitchBase);

            // One thin physical surface matches the visible pitch and keeps the
            // dynamic ball from falling through the procedural Plane.
            GameObject pitchCollision = new GameObject("Pitch Collision Surface");
            if (staticGeometryRoot != null)
                pitchCollision.transform.SetParent(staticGeometryRoot, false);
            BoxCollider pitchCollider = pitchCollision.AddComponent<BoxCollider>();
            pitchCollider.center = new Vector3(0f, -0.05f, 0f);
            pitchCollider.size = new Vector3(PitchWidth, 0.10f, PitchLength);
            pitchCollider.sharedMaterial = turfPhysicsMaterial;

            // Mowing bands and fine turf grain are generated in TF3D_Grass.shader
            // from world coordinates. No overlay cubes are placed over the pitch,
            // so the field markings and the 105 x 68 metre surface remain untouched.

            float halfW = PitchWidth * 0.5f;
            float halfL = PitchLength * 0.5f;
            float y = MarkingY;

            // Complete outer rectangle and halfway line.
            CreateGroundStrip("Touchline West", new Vector3(-halfW, y, -halfL),
                new Vector3(-halfW, y, halfL));
            CreateGroundStrip("Touchline East", new Vector3(halfW, y, -halfL),
                new Vector3(halfW, y, halfL));
            CreateGroundStrip("Goal Line South", new Vector3(-halfW, y, -halfL),
                new Vector3(halfW, y, -halfL));
            CreateGroundStrip("Goal Line North", new Vector3(-halfW, y, halfL),
                new Vector3(halfW, y, halfL));
            CreateGroundStrip("Halfway Line", new Vector3(-halfW, y, 0f),
                new Vector3(halfW, y, 0f));

            // Centre mark and full 9.15 m centre circle.
            CreateGroundDisc("Centre Spot", new Vector3(0f, y, 0f), 0.16f);
            CreateGroundArc("Centre Circle", new Vector3(0f, y, 0f),
                9.15f, 0f, 360f, 96);

            // Regulation penalty areas, six-yard boxes, penalty marks and Ds.
            CreatePenaltyArea(-1f);
            CreatePenaltyArea(1f);
            CreateGoalArea(-1f);
            CreateGoalArea(1f);
            CreateCornerArc(-1f, -1f);
            CreateCornerArc(1f, -1f);
            CreateCornerArc(-1f, 1f);
            CreateCornerArc(1f, 1f);
            CreateCornerFlag(-1f, -1f);
            CreateCornerFlag(1f, -1f);
            CreateCornerFlag(-1f, 1f);
            CreateCornerFlag(1f, 1f);

            // All field markings are emitted as one upward-facing ground mesh.
            // This avoids per-segment cube rotations and prevents missing arc halves.
            FinalizePitchMarkings();
        }

        private void ValidatePitchMaterial(GameObject pitchBase)
        {
            if (pitchBase == null)
                throw new System.InvalidOperationException("Pitch base was not created.");

            Renderer pitchRenderer = pitchBase.GetComponent<Renderer>();
            if (pitchRenderer == null || pitchRenderer.sharedMaterial == null ||
                pitchRenderer.sharedMaterial.shader == null ||
                pitchRenderer.sharedMaterial.shader.name != "TacticForge/Grass" ||
                !pitchRenderer.sharedMaterial.HasProperty("_Color"))
            {
                throw new System.InvalidOperationException(
                    "Pitch renderer is not using the packaged TacticForge/Grass material.");
            }

            Color configuredGrass = pitchRenderer.sharedMaterial.GetColor("_Color");
            if (configuredGrass.g < 0.25f ||
                configuredGrass.g <= configuredGrass.r * 2f ||
                configuredGrass.g <= configuredGrass.b * 1.5f)
            {
                throw new System.InvalidOperationException(
                    "Pitch grass color is not green enough: " + configuredGrass + ".");
            }

            Debug.Log("[TF3D][PITCH] Green turf material confirmed; color=" +
                configuredGrass + ", shader=" + pitchRenderer.sharedMaterial.shader.name +
                ", mowing bands=8.75m.");
        }

        private void CreateCornerFlag(float xSign, float zSign)
        {
            float x = xSign * (PitchWidth * 0.5f);
            float z = zSign * (PitchLength * 0.5f);
            MakePrimitive(PrimitiveType.Cylinder, "Corner Flag Pole",
                new Vector3(x, 0.85f, z), new Vector3(0.045f, 0.85f, 0.045f), lineMaterial);
            Material flag = xSign * zSign > 0f ? homeMaterial : awayMaterial;
            MakePrimitive(PrimitiveType.Cube, "Corner Flag",
                new Vector3(x + xSign * 0.22f, 1.58f, z),
                new Vector3(0.44f, 0.24f, 0.055f), flag);
        }

        private const float MarkingY = 0.085f;
        private const float MarkingWidth = 0.28f;

        // Add one flat quad per line segment. All triangles face upward, independent
        // of segment direction, so the complete 360-degree arcs remain visible.
        private void CreateGroundStrip(string lineName, Vector3 start, Vector3 end)
        {
            start.y = MarkingY;
            end.y = MarkingY;
            Vector3 direction = end - start;
            direction.y = 0f;
            float length = direction.magnitude;
            if (length < 0.001f)
                return;

            Vector3 along = direction / length;
            Vector3 side = new Vector3(-along.z, 0f, along.x) * (MarkingWidth * 0.5f);
            Vector3 extension = along * (MarkingWidth * 0.04f);
            start -= extension;
            end += extension;

            int first = pitchMarkingVertices.Count;
            pitchMarkingVertices.Add(start - side);
            pitchMarkingVertices.Add(start + side);
            pitchMarkingVertices.Add(end + side);
            pitchMarkingVertices.Add(end - side);

            // Winding is explicitly counter-clockwise when viewed from above.
            pitchMarkingTriangles.Add(first);
            pitchMarkingTriangles.Add(first + 1);
            pitchMarkingTriangles.Add(first + 2);
            pitchMarkingTriangles.Add(first);
            pitchMarkingTriangles.Add(first + 2);
            pitchMarkingTriangles.Add(first + 3);
        }

        private void CreateGroundDisc(string discName, Vector3 position, float diameter)
        {
            position.y = MarkingY;
            float radius = diameter * 0.5f;
            const int segments = 24;
            int center = pitchMarkingVertices.Count;
            pitchMarkingVertices.Add(position);

            for (int i = 0; i < segments; i++)
            {
                float angle = (i / (float)segments) * Mathf.PI * 2f;
                pitchMarkingVertices.Add(position + new Vector3(
                    Mathf.Cos(angle) * radius, 0f, Mathf.Sin(angle) * radius));
            }

            for (int i = 0; i < segments; i++)
            {
                int current = center + 1 + i;
                int next = center + 1 + ((i + 1) % segments);
                pitchMarkingTriangles.Add(center);
                pitchMarkingTriangles.Add(next);
                pitchMarkingTriangles.Add(current);
            }
        }

        private void FinalizePitchMarkings()
        {
            if (pitchMarkingVertices.Count == 0 || pitchMarkingTriangles.Count == 0)
                throw new System.InvalidOperationException("Pitch marking mesh is empty.");

            Mesh mesh = new Mesh();
            mesh.name = "Complete Pitch Markings";
            if (pitchMarkingVertices.Count > 65535)
                mesh.indexFormat = UnityEngine.Rendering.IndexFormat.UInt32;

            mesh.SetVertices(pitchMarkingVertices);

            // Validate every triangle's winding before upload. A downward-facing
            // triangle can be back-face culled on mobile and look like a broken line.
            // Correct its indices so every marking segment is rendered from above.
            List<int> correctedTriangles = new List<int>(pitchMarkingTriangles);
            for (int i = 0; i + 2 < correctedTriangles.Count; i += 3)
            {
                int aIndex = correctedTriangles[i];
                int bIndex = correctedTriangles[i + 1];
                int cIndex = correctedTriangles[i + 2];
                Vector3 a = pitchMarkingVertices[aIndex];
                Vector3 b = pitchMarkingVertices[bIndex];
                Vector3 c = pitchMarkingVertices[cIndex];
                if (Vector3.Cross(b - a, c - a).y < 0f)
                {
                    correctedTriangles[i + 1] = cIndex;
                    correctedTriangles[i + 2] = bIndex;
                }
            }
            mesh.SetTriangles(correctedTriangles, 0, false);

            List<Vector3> normals = new List<Vector3>(pitchMarkingVertices.Count);
            for (int i = 0; i < pitchMarkingVertices.Count; i++)
                normals.Add(Vector3.up);
            mesh.SetNormals(normals);
            mesh.RecalculateBounds();

            GameObject markings = new GameObject("Complete Pitch Markings Mesh");
            if (useStaticGeometryRoot && staticGeometryRoot != null)
                markings.transform.SetParent(staticGeometryRoot, false);

            MeshFilter filter = markings.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;
            MeshRenderer renderer = markings.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = lineMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.allowOcclusionWhenDynamic = false;
        }

        private void CreateGroundArc(string arcName, Vector3 center, float radius,
            float startDegrees, float sweepDegrees, int segments)
        {
            Vector3 previous = center + new Vector3(
                Mathf.Cos(startDegrees * Mathf.Deg2Rad) * radius, 0f,
                Mathf.Sin(startDegrees * Mathf.Deg2Rad) * radius);

            for (int i = 1; i <= segments; i++)
            {
                float angle = (startDegrees + sweepDegrees * (i / (float)segments)) * Mathf.Deg2Rad;
                Vector3 next = center + new Vector3(
                    Mathf.Cos(angle) * radius, 0f, Mathf.Sin(angle) * radius);
                CreateGroundStrip(arcName + " Segment " + i, previous, next);
                previous = next;
            }
        }

        private void CreatePenaltyArea(float sign)
        {
            // Standard dimensions: 40.32 m wide and 16.5 m deep from the goal line.
            float halfAreaWidth = 20.16f;
            float goalLineZ = sign * (PitchLength * 0.5f);
            float frontZ = sign * 36.0f;

            CreateGroundStrip("Penalty Area Front",
                new Vector3(-halfAreaWidth, MarkingY, frontZ),
                new Vector3(halfAreaWidth, MarkingY, frontZ));
            CreateGroundStrip("Penalty Area Left",
                new Vector3(-halfAreaWidth, MarkingY, goalLineZ),
                new Vector3(-halfAreaWidth, MarkingY, frontZ));
            CreateGroundStrip("Penalty Area Right",
                new Vector3(halfAreaWidth, MarkingY, goalLineZ),
                new Vector3(halfAreaWidth, MarkingY, frontZ));

            CreatePenaltySpot(sign);
            CreatePenaltyArc(sign);
        }

        private void CreatePenaltySpot(float sign)
        {
            CreateGroundDisc("Penalty Spot",
                new Vector3(0f, MarkingY, sign * 41.5f), 0.28f);
        }

        private void CreatePenaltyArc(float sign)
        {
            // Regulation penalty D: draw only the part OUTSIDE the penalty area.
            // The penalty spot is 11 m from the goal line and the box front is
            // 16.5 m from it, so the circle centre is 5.5 m inside the box.
            const float arcRadius = 9.15f;
            const float spotToBoxFront = 5.5f;
            float sideAngle = Mathf.Asin(spotToBoxFront / arcRadius) * Mathf.Rad2Deg;
            float halfSweep = Mathf.Acos(spotToBoxFront / arcRadius) * Mathf.Rad2Deg;

            // Both arc endpoints now meet the penalty-area front line exactly;
            // the middle of the arc bows out onto the field, never into the box.
            float startAngle = sign > 0f ? 180f + sideAngle : sideAngle;
            float sweepAngle = 2f * halfSweep;

            CreateGroundArc("Penalty D Arc",
                new Vector3(0f, MarkingY, sign * 41.5f),
                arcRadius, startAngle, sweepAngle, 64);
        }

        private void CreateGoalArea(float sign)
        {
            // Standard six-yard box: 18.32 m wide and 5.5 m deep.
            const float halfGoalAreaWidth = 9.16f;
            float goalLineZ = sign * (PitchLength * 0.5f);
            float frontZ = sign * 47.0f;

            CreateGroundStrip("Six Yard Front",
                new Vector3(-halfGoalAreaWidth, MarkingY, frontZ),
                new Vector3(halfGoalAreaWidth, MarkingY, frontZ));
            CreateGroundStrip("Six Yard Left",
                new Vector3(-halfGoalAreaWidth, MarkingY, goalLineZ),
                new Vector3(-halfGoalAreaWidth, MarkingY, frontZ));
            CreateGroundStrip("Six Yard Right",
                new Vector3(halfGoalAreaWidth, MarkingY, goalLineZ),
                new Vector3(halfGoalAreaWidth, MarkingY, frontZ));
        }

        private void CreateCornerArc(float xSign, float zSign)
        {
            // A true quarter-circle, centred exactly on the pitch corner and curving inward.
            Vector3 corner = new Vector3(
                xSign * (PitchWidth * 0.5f), MarkingY,
                zSign * (PitchLength * 0.5f));
            const float radius = 1f;
            const int segments = 16;
            Vector3 previous = corner + new Vector3(-xSign * radius, 0f, 0f);

            for (int i = 1; i <= segments; i++)
            {
                float angle = (Mathf.PI * 0.5f) * (i / (float)segments);
                Vector3 next = corner + new Vector3(
                    -xSign * Mathf.Cos(angle) * radius, 0f,
                    -zSign * Mathf.Sin(angle) * radius);
                CreateGroundStrip("Corner Arc", previous, next);
                previous = next;
            }
        }

        private void BuildGoals()
        {
            BuildGoal(-1f);
            BuildGoal(1f);
        }

        private void BuildGoal(float sign)
        {
            float z = sign * GoalLineZ;
            float netDepth = GoalDepth;
            float signedDepth = sign * netDepth;
            float backZ = z + signedDepth;
            const float frameThickness = 0.16f;
            const float insidePostFace = GoalInsideHalfWidth;
            float postCenterX = insidePostFace + frameThickness * 0.5f;
            float postTop = GoalClearHeight + frameThickness;
            float postWidth = frameThickness;

            GameObject leftPost = MakePrimitive(PrimitiveType.Cube, "Goal Post",
                new Vector3(-postCenterX, postTop * 0.5f, z),
                new Vector3(postWidth, postTop, postWidth), lineMaterial);
            GameObject rightPost = MakePrimitive(PrimitiveType.Cube, "Goal Post",
                new Vector3(postCenterX, postTop * 0.5f, z),
                new Vector3(postWidth, postTop, postWidth), lineMaterial);
            GameObject crossbar = MakePrimitive(PrimitiveType.Cube, "Goal Crossbar",
                new Vector3(0f, GoalClearHeight + frameThickness * 0.5f, z),
                new Vector3(postCenterX * 2f, frameThickness, frameThickness), lineMaterial);
            AddPhysicalBoxCollider(leftPost, goalFramePhysicsMaterial);
            AddPhysicalBoxCollider(rightPost, goalFramePhysicsMaterial);
            AddPhysicalBoxCollider(crossbar, goalFramePhysicsMaterial);

            // Preserve the slim visible net frame; physical net surfaces are separate
            // invisible collision boxes so the spring mesh remains lightweight.
            MakePrimitive(PrimitiveType.Cube, "Goal Net Back Top",
                new Vector3(0f, GoalClearHeight, backZ),
                new Vector3(7.3f, 0.08f, 0.08f), lineMaterial);
            MakePrimitive(PrimitiveType.Cube, "Goal Net Side Top Left",
                new Vector3(-insidePostFace, GoalClearHeight, z + signedDepth * 0.5f),
                new Vector3(0.08f, 0.08f, netDepth), lineMaterial);
            MakePrimitive(PrimitiveType.Cube, "Goal Net Side Top Right",
                new Vector3(insidePostFace, GoalClearHeight, z + signedDepth * 0.5f),
                new Vector3(0.08f, 0.08f, netDepth), lineMaterial);
            MakePrimitive(PrimitiveType.Cube, "Goal Net Side Left",
                new Vector3(-insidePostFace, GoalClearHeight * 0.5f, z + signedDepth * 0.5f),
                new Vector3(0.06f, GoalClearHeight, netDepth), lineMaterial);
            MakePrimitive(PrimitiveType.Cube, "Goal Net Side Right",
                new Vector3(insidePostFace, GoalClearHeight * 0.5f, z + signedDepth * 0.5f),
                new Vector3(0.06f, GoalClearHeight, netDepth), lineMaterial);

            GameObject netRoot = new GameObject(
                "Dynamic Goal Net " + (sign > 0f ? "Positive End" : "Negative End"));
            PrototypeGoalNet dynamicNet = netRoot.AddComponent<PrototypeGoalNet>();
            dynamicNet.Initialize(sign, lineMaterial);

            // Back, side, roof and floor collision surfaces confine a shot inside
            // the goal volume. Their collision relay deforms the visible spring net
            // exactly where the ball makes contact.
            CreateNetCollisionBox(dynamicNet, "Goal Net Back Collision",
                new Vector3(0f, GoalClearHeight * 0.5f, backZ + sign * 0.025f),
                new Vector3(GoalInsideHalfWidth * 2f, GoalClearHeight, 0.05f));
            CreateNetCollisionBox(dynamicNet, "Goal Net Left Side Collision",
                new Vector3(-insidePostFace - 0.04f, GoalClearHeight * 0.5f,
                    z + signedDepth * 0.5f),
                new Vector3(0.08f, GoalClearHeight, netDepth));
            CreateNetCollisionBox(dynamicNet, "Goal Net Right Side Collision",
                new Vector3(insidePostFace + 0.04f, GoalClearHeight * 0.5f,
                    z + signedDepth * 0.5f),
                new Vector3(0.08f, GoalClearHeight, netDepth));
            CreateNetCollisionBox(dynamicNet, "Goal Net Roof Collision",
                new Vector3(0f, GoalClearHeight + 0.04f, z + signedDepth * 0.5f),
                new Vector3(GoalInsideHalfWidth * 2f, 0.08f, netDepth));
            CreateNetCollisionBox(dynamicNet, "Goal Net Floor Collision",
                new Vector3(0f, -0.05f, z + signedDepth * 0.5f),
                new Vector3(GoalInsideHalfWidth * 2f, 0.10f, netDepth));

            if (sign > 0f)
                positiveGoalNet = dynamicNet;
            else
                negativeGoalNet = dynamicNet;
        }

        private void AddPhysicalBoxCollider(GameObject target, PhysicsMaterial material)
        {
            if (target == null)
                throw new System.ArgumentNullException("target");

            BoxCollider collider = target.AddComponent<BoxCollider>();
            collider.sharedMaterial = material;
        }

        private void CreateNetCollisionBox(PrototypeGoalNet net, string objectName,
            Vector3 center, Vector3 size)
        {
            GameObject collisionObject = new GameObject(objectName);
            if (staticGeometryRoot != null)
                collisionObject.transform.SetParent(staticGeometryRoot, true);
            collisionObject.transform.position = center;

            BoxCollider collider = collisionObject.AddComponent<BoxCollider>();
            collider.size = size;
            collider.sharedMaterial = netPhysicsMaterial;

            PrototypeGoalNetCollisionRelay relay =
                collisionObject.AddComponent<PrototypeGoalNetCollisionRelay>();
            relay.Initialize(net);
        }

        private void BuildBenchRosters()
        {
            buildingBenchRosters = true;
            riggedBenchFootballerModelsBuilt = 0;
            int[] reserveNumbers = { 12, 13, 14, 15, 16, 17 };
            for (int i = 0; i < reserveNumbers.Length; i++)
            {
                int shirt = reserveNumbers[i];
                Vector3 homeBenchPosition = new Vector3(
                    -31.0f, 0f, -23.0f + i * 8.0f);
                Vector3 awayBenchPosition = new Vector3(
                    31.0f, 0f, 23.0f - i * 8.0f);
                Material homeShirt = shirt == 12 ? homeKeeperMaterial : homeMaterial;
                Material awayShirt = shirt == 12 ? awayKeeperMaterial : awayMaterial;
                PrototypeFootballerAgent homeReserve = CreatePlayer(
                    "HOME SUB", shirt, homeBenchPosition, homeShirt, true);
                PrototypeFootballerAgent awayReserve = CreatePlayer(
                    "AWAY SUB", shirt, awayBenchPosition, awayShirt, false);
                homeReserve.gameObject.SetActive(false);
                awayReserve.gameObject.SetActive(false);
                homeBench.Add(homeReserve);
                awayBench.Add(awayReserve);
            }
            buildingBenchRosters = false;
            int expectedRiggedBenchPlayers = reserveNumbers.Length * 2;
            if (riggedBenchFootballerModelsBuilt != expectedRiggedBenchPlayers)
                throw new System.InvalidOperationException(
                    "Every reserve must use the imported Humanoid model; expected " +
                    expectedRiggedBenchPlayers + ", built " + riggedBenchFootballerModelsBuilt + ".");
            Debug.Log("[TF3D][SUBS] Bench rosters prepared: HOME " +
                homeBench.Count + ", AWAY " + awayBench.Count +
                "; " + riggedBenchFootballerModelsBuilt +
                " imported Humanoid reserve models, five substitutions available.");
        }

        private void BuildTeams()
        {
            Vector3[] homeFormation =
            {
                new Vector3(0f, 0f, -48f),
                new Vector3(-24f, 0f, -33f), new Vector3(-8f, 0f, -35f),
                new Vector3(8f, 0f, -35f), new Vector3(24f, 0f, -33f),
                new Vector3(-17f, 0f, -16f), new Vector3(0f, 0f, -19f),
                new Vector3(17f, 0f, -16f),
                new Vector3(-20f, 0f, -4f), new Vector3(0f, 0f, -5f),
                new Vector3(20f, 0f, -4f)
            };

            anatomicalFootballerModelsBuilt = 0;
            for (int i = 0; i < homeFormation.Length; i++)
            {
                Material homeShirt = i == 0 ? homeKeeperMaterial : homeMaterial;
                Material awayShirt = i == 0 ? awayKeeperMaterial : awayMaterial;
                homeTeam.Add(CreatePlayer("HOME", i + 1, homeFormation[i], homeShirt, true));
                Vector3 awayPosition = new Vector3(homeFormation[i].x, 0f, -homeFormation[i].z);
                awayTeam.Add(CreatePlayer("AWAY", i + 1, awayPosition, awayShirt, false));
            }

            if (homeFormation.Length != 11 || homeTeam.Count != 11 || awayTeam.Count != 11)
                throw new System.InvalidOperationException(
                    "A full match requires exactly 11 players per team; formation=" +
                    homeFormation.Length + ", home=" + homeTeam.Count + ", away=" + awayTeam.Count);

            if (anatomicalFootballerModelsBuilt != 22)
                throw new System.InvalidOperationException(
                    "All 22 footballers must use the anatomical visual model; built=" +
                    anatomicalFootballerModelsBuilt + ".");

            Debug.Log("[TF3D][MODEL] Full XI visual validation passed: " +
                anatomicalFootballerModelsBuilt +
                " anatomical players; both teams retain their original physics roots, capsules and animation pivots.");
            Debug.Log("[TF3D] Match XI verified: HOME 11 (GK in yellow + 10 outfield), AWAY 11 (GK in cyan + 10 outfield).");
        }

        private PrototypeFootballerAgent CreatePlayer(string side, int number, Vector3 position,
            Material shirt, bool isHome)
        {
            PrototypePlayerRole role = RoleForShirtNumber(number);
            GameObject root = new GameObject(side + " Player " + number.ToString("00"));
            root.transform.position = position;
            // Keep the gameplay root at real world scale. Only the visual child is
            // resized to a screen-space target so player spacing and movement stay real.
            root.transform.localScale = Vector3.one;
            PrototypeFootballerAgent agent = root.AddComponent<PrototypeFootballerAgent>();
            agent.Configure(position, isHome, number, 6.0f,
                role == PrototypePlayerRole.Goalkeeper);
            int footSeed = number * 7 + (isHome ? 3 : 1);
            PrototypeFootSide preferredFoot = footSeed % 5 == 0
                ? PrototypeFootSide.Left : PrototypeFootSide.Right;
            float weakFootQuality = 56f + (footSeed * 13 % 39);
            agent.ConfigureFootedness(preferredFoot, weakFootQuality);
            ConfigurePrototypeMovementProfile(agent, number, isHome);
            agent.ConfigureDecisionAttributes(
                role, number * 31 + (isHome ? 11 : 29));

            // All 22 footballers use one real-scale physical capsule and a dynamic
            // Rigidbody. The visual child can be enlarged for broadcast readability
            // without inflating the actual collision body.
            Rigidbody playerBody = root.AddComponent<Rigidbody>();
            playerBody.mass = agent.PhysicsMass;
            playerBody.useGravity = false;
            playerBody.isKinematic = false;
            playerBody.constraints =
                RigidbodyConstraints.FreezePositionY | RigidbodyConstraints.FreezeRotation;
            playerBody.interpolation = RigidbodyInterpolation.Interpolate;
            playerBody.collisionDetectionMode = CollisionDetectionMode.ContinuousSpeculative;
            playerBody.linearDamping = 0.12f;
            playerBody.angularDamping = 5.0f;
            // Four position iterations and one velocity iteration are sufficient
            // for the 22 simple capsule bodies. The football keeps its own 10/4 budget.
            playerBody.solverIterations = 4;
            playerBody.solverVelocityIterations = 1;

            CapsuleCollider playerBodyCollider = root.AddComponent<CapsuleCollider>();
            playerBodyCollider.center = new Vector3(0f, 0.94f, 0f);
            playerBodyCollider.height = 1.88f;
            playerBodyCollider.radius = role == PrototypePlayerRole.Goalkeeper
                ? 0.39f : 0.34f;
            playerBodyCollider.direction = 1;
            playerBodyCollider.sharedMaterial =
                role == PrototypePlayerRole.Goalkeeper
                    ? goalkeeperPhysicsMaterial : playerPhysicsMaterial;
            agent.ConfigurePhysicsBody(playerBody);

            GameObject visualRoot = new GameObject("Player Visual Model");
            visualRoot.transform.SetParent(root.transform, false);
            visualRoot.transform.localPosition = Vector3.zero;
            visualRoot.transform.localRotation = Quaternion.identity;
            visualRoot.transform.localScale = Vector3.one;
            agent.ConfigureVisualRoot(visualRoot.transform);

            // Every active player and every reserve uses the same validated
            // rigged Humanoid source. The prefab's mesh/material assets are shared,
            // while every footballer gets an independent skeleton, kit tint, number,
            // boots, socks and match animation pivots.
            BuildRiggedFootballerPrototype(
                visualRoot.transform, isHome, number, shirt, agent);
            if (buildingBenchRosters)
                riggedBenchFootballerModelsBuilt++;
            else
                anatomicalFootballerModelsBuilt++;
            ConfigurePlayerVisualLighting(visualRoot.transform);

            SkinnedMeshRenderer mobileShadowRenderer =
                visualRoot.GetComponentInChildren<SkinnedMeshRenderer>(true);
            if (mobileShadowRenderer == null)
                throw new System.InvalidOperationException(
                    "A rigged footballer must provide a skinned renderer for mobile shadow budgeting.");
            mobileShadowBudgetPlayers.Add(agent);
            mobileShadowBudgetRenderers.Add(mobileShadowRenderer);

            return agent;
        }

        private void ConfigurePlayerVisualLighting(Transform visualRoot)
        {
            if (visualRoot == null)
                throw new System.ArgumentNullException("visualRoot");

            Renderer[] renderers = visualRoot.GetComponentsInChildren<Renderer>(true);
            bool containsSkinnedMesh = false;
            int primarySkinnedRenderer = -1;
            float largestSkinnedBounds = 0f;
            for (int i = 0; i < renderers.Length; i++)
            {
                SkinnedMeshRenderer skinned = renderers[i] as SkinnedMeshRenderer;
                if (skinned == null) continue;
                containsSkinnedMesh = true;
                float boundsScore = skinned.bounds.size.sqrMagnitude;
                if (boundsScore > largestSkinnedBounds)
                {
                    largestSkinnedBounds = boundsScore;
                    primarySkinnedRenderer = i;
                }
            }
            if (containsSkinnedMesh)
            {
                if (primarySkinnedRenderer < 0)
                    throw new System.InvalidOperationException(
                        "Imported footballer has no valid primary skinned renderer.");

                for (int i = 0; i < renderers.Length; i++)
                {
                    Renderer renderer = renderers[i];
                    if (renderer == null) continue;
                    renderer.receiveShadows = false;
                    renderer.shadowCastingMode =
                        UnityEngine.Rendering.ShadowCastingMode.Off;

                    SkinnedMeshRenderer skinnedRenderer = renderer as SkinnedMeshRenderer;
                    if (skinnedRenderer != null)
                    {
                        // Two influences are sufficient for this broadcast-scale
                        // model and halve the per-vertex bone transform workload.
                        skinnedRenderer.quality = SkinQuality.Bone2;
                        skinnedRenderer.updateWhenOffscreen = false;
                    }
                }
                return;
            }

            for (int i = 0; i < renderers.Length; i++)
            {
                Renderer renderer = renderers[i];
                if (renderer == null)
                    continue;

                renderer.receiveShadows = false;
                renderer.shadowCastingMode =
                    UnityEngine.Rendering.ShadowCastingMode.Off;
            }

            if (renderers.Length == 0)
                throw new System.InvalidOperationException(
                    "Footballer visual has no renderers: " + visualRoot.parent.name + ".");
        }


        private void BuildRiggedFootballerPrototype(
            Transform visualRoot, bool isHome, int shirtNumber,
            Material shirtMaterial, PrototypeFootballerAgent agent)
        {
            // Exactly one selected player: HOME #9 wears the anatomical
            // reference footballer (Ara/MakeHuman CC0, own kit geometry and
            // number 9, no kit tint/socks/boots overlays) with the KayKit
            // locomotion controller, while the other 21 stock footballers
            // keep the main KinemIQ controller.
            bool comparisonModel = !buildingBenchRosters && isHome && shirtNumber == 9;
            GameObject prefab = Resources.Load<GameObject>(comparisonModel
                ? "TF3D/FootballerReference"
                : "TF3D/FootballerPrototype");
            if (prefab == null)
                throw new System.InvalidOperationException(
                    "The imported humanoid player prefab is missing from Resources/TF3D: " +
                    (comparisonModel ? "TF3D/FootballerReference" : "TF3D/FootballerPrototype") + ".");

            GameObject model = Instantiate(prefab, visualRoot, false);
            model.name = comparisonModel
                ? "Reference Footballer (HOME 9)"
                : "Rigged Footballer Prototype";
            Animator animator = model.GetComponentInChildren<Animator>(true);
            if (animator == null || animator.avatar == null ||
                !animator.avatar.isValid || !animator.avatar.isHuman)
                throw new System.InvalidOperationException(
                    "The imported footballer must have a valid Humanoid Avatar.");
            animator.applyRootMotion = false;
            // The match physics/AI continues independently; stop Mecanim entirely only
            // while all skinned renderers are outside every active camera.
            animator.cullingMode = AnimatorCullingMode.CullCompletely;

            Transform head = RequireHumanoidBone(animator, HumanBodyBones.Head, "Head");
            Transform upperChest = animator.GetBoneTransform(HumanBodyBones.UpperChest);
            Transform chest = animator.GetBoneTransform(HumanBodyBones.Chest);
            Transform spine = animator.GetBoneTransform(HumanBodyBones.Spine);
            Transform torsoBone = upperChest != null ? upperChest :
                (chest != null ? chest : spine);
            if (torsoBone == null)
                throw new System.InvalidOperationException(
                    "The imported Humanoid Avatar has no UpperChest, Chest or Spine bone.");

            Transform leftUpperLeg = RequireHumanoidBone(animator, HumanBodyBones.LeftUpperLeg, "LeftUpperLeg");
            Transform leftLowerLeg = RequireHumanoidBone(animator, HumanBodyBones.LeftLowerLeg, "LeftLowerLeg");
            Transform leftFoot = RequireHumanoidBone(animator, HumanBodyBones.LeftFoot, "LeftFoot");
            Transform rightUpperLeg = RequireHumanoidBone(animator, HumanBodyBones.RightUpperLeg, "RightUpperLeg");
            Transform rightLowerLeg = RequireHumanoidBone(animator, HumanBodyBones.RightLowerLeg, "RightLowerLeg");
            Transform rightFoot = RequireHumanoidBone(animator, HumanBodyBones.RightFoot, "RightFoot");
            Transform leftUpperArm = RequireHumanoidBone(animator, HumanBodyBones.LeftUpperArm, "LeftUpperArm");
            Transform leftLowerArm = RequireHumanoidBone(animator, HumanBodyBones.LeftLowerArm, "LeftLowerArm");
            Transform leftHand = RequireHumanoidBone(animator, HumanBodyBones.LeftHand, "LeftHand");
            Transform rightUpperArm = RequireHumanoidBone(animator, HumanBodyBones.RightUpperArm, "RightUpperArm");
            Transform rightLowerArm = RequireHumanoidBone(animator, HumanBodyBones.RightLowerArm, "RightLowerArm");
            Transform rightHand = RequireHumanoidBone(animator, HumanBodyBones.RightHand, "RightHand");
            Transform leftToes = animator.GetBoneTransform(HumanBodyBones.LeftToes);
            Transform rightToes = animator.GetBoneTransform(HumanBodyBones.RightToes);

            SkinnedMeshRenderer[] skinned =
                model.GetComponentsInChildren<SkinnedMeshRenderer>(true);
            if (skinned.Length == 0)
                throw new System.InvalidOperationException(
                    "The imported footballer contains no SkinnedMeshRenderer.");
            Bounds bounds = skinned[0].bounds;
            for (int i = 1; i < skinned.Length; i++)
                bounds.Encapsulate(skinned[i].bounds);
            if (bounds.size.y < 0.75f || bounds.size.y > 4f)
                throw new System.InvalidOperationException(
                    "Imported footballer height is invalid: " + bounds.size.y.ToString("F3") + "m.");

            // Camera calibration assumes a 2.16m visual body. Only this model child
            // is scaled; the Rigidbody and CapsuleCollider remain unchanged.
            // The reference footballer (HOME #9) uses the same common
            // calibration height as every other player.
            float scale = 2.16f / bounds.size.y;
            float bottomOffset = visualRoot.InverseTransformPoint(
                new Vector3(bounds.center.x, bounds.min.y, bounds.center.z)).y;
            model.transform.localScale = Vector3.one * scale;
            model.transform.localPosition += Vector3.up * (-bottomOffset * scale);

            Transform chestPivot = WrapHumanoidBoneForMotion(torsoBone, "TF Chest Motion Pivot");
            Transform headPivot = WrapHumanoidBoneForMotion(head, "TF Head Motion Pivot");
            Transform leftLegPivot = WrapHumanoidBoneForMotion(leftUpperLeg, "TF Left Hip Motion Pivot");
            Transform leftKneePivot = WrapHumanoidBoneForMotion(leftLowerLeg, "TF Left Knee Motion Pivot");
            Transform leftAnklePivot = WrapHumanoidBoneForMotion(leftFoot, "TF Left Ankle Motion Pivot");
            Transform rightLegPivot = WrapHumanoidBoneForMotion(rightUpperLeg, "TF Right Hip Motion Pivot");
            Transform rightKneePivot = WrapHumanoidBoneForMotion(rightLowerLeg, "TF Right Knee Motion Pivot");
            Transform rightAnklePivot = WrapHumanoidBoneForMotion(rightFoot, "TF Right Ankle Motion Pivot");
            Transform leftArmPivot = WrapHumanoidBoneForMotion(leftUpperArm, "TF Left Shoulder Motion Pivot");
            Transform leftElbowPivot = WrapHumanoidBoneForMotion(leftLowerArm, "TF Left Elbow Motion Pivot");
            Transform leftHandPivot = WrapHumanoidBoneForMotion(leftHand, "TF Left Hand Motion Pivot");
            Transform rightArmPivot = WrapHumanoidBoneForMotion(rightUpperArm, "TF Right Shoulder Motion Pivot");
            Transform rightElbowPivot = WrapHumanoidBoneForMotion(rightLowerArm, "TF Right Elbow Motion Pivot");
            Transform rightHandPivot = WrapHumanoidBoneForMotion(rightHand, "TF Right Hand Motion Pivot");

            agent.ConfigureHumanoidLimbAnimation(
                leftLegPivot, rightLegPivot, leftKneePivot, rightKneePivot,
                leftAnklePivot, rightAnklePivot, leftArmPivot, rightArmPivot,
                leftElbowPivot, rightElbowPivot, leftHandPivot, rightHandPivot,
                chestPivot, headPivot);

            if (!comparisonModel)
            {
                Material sock = isHome ? homeSockMaterial : awaySockMaterial;
                Material boot = bootMaterials[(shirtNumber + (isHome ? 0 : 1)) % bootMaterials.Length];
                BuildImportedFootballerSockAndBoot(leftLowerLeg, leftFoot, leftToes, sock, boot, "Left");
                BuildImportedFootballerSockAndBoot(rightLowerLeg, rightFoot, rightToes, sock, boot, "Right");
                ApplyRiggedFootballerKitTint(
                    model.transform, isHome, shirtMaterial, shirtNumber);
            }

            agent.ConfigureHybridLocomotion(animator);
            if (comparisonModel)
            {
                agent.SetComparisonModel(true);
                BuildComparisonMarker(visualRoot);
            }

            Debug.Log("[TF3D][MODEL] Imported Humanoid prototype assembled: " +
                "SkinnedMeshRenderers=" + skinned.Length + ", avatar=" + animator.avatar.name +
                ", visual height=2.16m, player=" + (isHome ? "HOME" : "AWAY") +
                "#" + shirtNumber.ToString("00") +
                (comparisonModel ? " SELECTED-ReferenceFootballer (KayKit controller + standard post-Animator fixes)" : "") +
                ". Gameplay root, capsule and match physics are unchanged.");
        }

        // Bright ground ring under the comparison player so he is easy to
        // find in a broadcast view. Visual only: collider removed, and
        // ConfigurePlayerVisualLighting disables its shadow flags.
        private void BuildComparisonMarker(Transform visualRoot)
        {
            GameObject marker = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            marker.name = "Comparison Marker Ring";
            Collider markerCollider = marker.GetComponent<Collider>();
            if (markerCollider != null)
                Destroy(markerCollider);
            marker.transform.SetParent(visualRoot, false);
            marker.transform.localPosition = new Vector3(0f, 0.02f, 0f);
            marker.transform.localScale = new Vector3(1.15f, 0.02f, 1.15f);
            Renderer markerRenderer = marker.GetComponent<Renderer>();
            if (markerRenderer != null)
                markerRenderer.sharedMaterial = MakeMaterial(new Color(1f, 0.45f, 0f));
        }

        private Transform RequireHumanoidBone(Animator animator, HumanBodyBones bone, string label)
        {
            Transform result = animator.GetBoneTransform(bone);
            if (result == null)
                throw new System.InvalidOperationException(
                    "Imported Humanoid Avatar is missing required bone " + label + ".");
            return result;
        }

        private Transform WrapHumanoidBoneForMotion(Transform bone, string pivotName)
        {
            if (bone == null || bone.parent == null)
                throw new System.InvalidOperationException(
                    "Cannot create motion pivot for missing/root bone " + pivotName + ".");
            Transform parent = bone.parent;
            Vector3 position = bone.localPosition;
            Quaternion rotation = bone.localRotation;
            Vector3 scale = bone.localScale;

            GameObject pivotObject = new GameObject(pivotName);
            Transform pivot = pivotObject.transform;
            pivot.SetParent(parent, false);
            pivot.localPosition = position;
            pivot.localRotation = Quaternion.identity;
            pivot.localScale = Vector3.one;

            bone.SetParent(pivot, false);
            bone.localPosition = Vector3.zero;
            bone.localRotation = rotation;
            bone.localScale = scale;
            return pivot;
        }

        private static int ClassifyRiggedKitTriangle(
            Vector3 point, Bounds bounds)
        {
            float height = Mathf.InverseLerp(bounds.min.y, bounds.max.y, point.y);
            float lateral = Mathf.Abs(point.x - bounds.center.x) /
                Mathf.Max(0.01f, bounds.size.y);

            // The imported FBX contains one renderer/material for the entire body.
            // Classify triangle centroids in normalized anatomical bands so the
            // original skin, jersey, shorts and hair can receive independent tints.
            if (height >= 0.91f && lateral <= 0.12f)
                return RiggedPlayerHairSlot;

            if (height >= 0.49f && height <= 0.755f &&
                (lateral <= 0.15f ||
                 (height >= 0.57f && height <= 0.75f && lateral <= 0.215f)))
                return RiggedPlayerShirtSlot;

            if (height >= 0.29f && height < 0.49f && lateral <= 0.17f)
                return RiggedPlayerShortsSlot;

            return RiggedPlayerSkinSlot;
        }

        private Mesh GetOrCreateRiggedKitMesh(
            SkinnedMeshRenderer renderer, Transform modelRoot,
            out int[] triangleCounts)
        {
            Mesh sourceMesh = renderer != null ? renderer.sharedMesh : null;
            if (sourceMesh == null || modelRoot == null)
                throw new System.InvalidOperationException(
                    "Cannot segment a missing imported footballer mesh.");

            Mesh cachedMesh;
            if (riggedKitMeshCache.TryGetValue(sourceMesh, out cachedMesh) &&
                cachedMesh != null &&
                riggedKitTriangleCountsCache.TryGetValue(sourceMesh, out triangleCounts))
                return cachedMesh;

            if (!sourceMesh.isReadable)
                throw new System.InvalidOperationException(
                    "Imported footballer mesh is not CPU-readable. Set ModelImporter.isReadable = true before generating the player prefab.");

            Vector3[] vertices = sourceMesh.vertices;
            if (vertices == null || vertices.Length < 3)
                throw new System.InvalidOperationException(
                    "Imported footballer mesh returned fewer than three CPU-readable vertices.");

            // Convert bind-pose vertices to model-local space. This makes the
            // anatomical thresholds independent of the instance's world position
            // and of the 2.16m visual scale applied to its parent.
            Matrix4x4 meshToModel =
                modelRoot.worldToLocalMatrix * renderer.transform.localToWorldMatrix;
            Vector3 firstPoint = meshToModel.MultiplyPoint3x4(vertices[0]);
            Bounds bounds = new Bounds(firstPoint, Vector3.zero);
            for (int vertexIndex = 1; vertexIndex < vertices.Length; vertexIndex++)
                bounds.Encapsulate(
                    meshToModel.MultiplyPoint3x4(vertices[vertexIndex]));

            if (bounds.size.y < 0.1f)
                throw new System.InvalidOperationException(
                    "Imported footballer mesh has invalid anatomical bounds.");

            List<int>[] groupedTriangles = new List<int>[RiggedPlayerKitSlotCount];
            for (int groupIndex = 0; groupIndex < groupedTriangles.Length; groupIndex++)
                groupedTriangles[groupIndex] = new List<int>();

            for (int subMeshIndex = 0;
                subMeshIndex < sourceMesh.subMeshCount; subMeshIndex++)
            {
                if (sourceMesh.GetTopology(subMeshIndex) != MeshTopology.Triangles)
                    throw new System.InvalidOperationException(
                        "Imported footballer kit segmentation requires triangle topology.");

                int[] indices = sourceMesh.GetIndices(subMeshIndex);
                for (int index = 0; index + 2 < indices.Length; index += 3)
                {
                    Vector3 a = meshToModel.MultiplyPoint3x4(vertices[indices[index]]);
                    Vector3 b = meshToModel.MultiplyPoint3x4(vertices[indices[index + 1]]);
                    Vector3 c = meshToModel.MultiplyPoint3x4(vertices[indices[index + 2]]);
                    Vector3 centroid = (a + b + c) / 3f;
                    int group = ClassifyRiggedKitTriangle(centroid, bounds);
                    groupedTriangles[group].Add(indices[index]);
                    groupedTriangles[group].Add(indices[index + 1]);
                    groupedTriangles[group].Add(indices[index + 2]);
                }
            }

            Mesh segmented = UnityEngine.Object.Instantiate(sourceMesh);
            segmented.name = sourceMesh.name + "_TF3D_KitRegions";
            segmented.subMeshCount = RiggedPlayerKitSlotCount;
            triangleCounts = new int[RiggedPlayerKitSlotCount];
            for (int groupIndex = 0; groupIndex < groupedTriangles.Length; groupIndex++)
            {
                segmented.SetTriangles(groupedTriangles[groupIndex], groupIndex, false);
                triangleCounts[groupIndex] = groupedTriangles[groupIndex].Count / 3;
            }
            segmented.RecalculateBounds();

            riggedKitMeshCache[sourceMesh] = segmented;
            riggedKitTriangleCountsCache[sourceMesh] = triangleCounts;
            return segmented;
        }

        private static void SetRiggedKitMaterialTint(
            SkinnedMeshRenderer renderer, Material material,
            int materialIndex, Color tint, MaterialPropertyBlock block)
        {
            if (renderer == null || material == null || block == null)
                throw new System.ArgumentNullException("Rigged footballer material tint");

            renderer.GetPropertyBlock(block, materialIndex);
            if (material.HasProperty("_BaseColor"))
                block.SetColor("_BaseColor", tint);
            if (material.HasProperty("_Color"))
                block.SetColor("_Color", tint);
            renderer.SetPropertyBlock(block, materialIndex);
        }

        private void ApplyRiggedKitGeometryTint(
            SkinnedMeshRenderer renderer, Transform modelRoot,
            Color skinTint, Color shirtTint, Color shortsTint, Color hairTint)
        {
            Material[] originalMaterials = renderer.sharedMaterials;
            if (originalMaterials == null || originalMaterials.Length != 1 ||
                renderer.sharedMesh == null || renderer.sharedMesh.subMeshCount != 1)
                throw new System.InvalidOperationException(
                    "Expected the imported one-material footballer FBX before kit segmentation.");

            Material originalMaterial = originalMaterials[0];
            if (originalMaterial == null)
                throw new System.InvalidOperationException(
                    "Imported footballer source material is missing.");

            int[] triangleCounts;
            renderer.sharedMesh = GetOrCreateRiggedKitMesh(
                renderer, modelRoot, out triangleCounts);
            renderer.sharedMaterials = new[]
            {
                originalMaterial, originalMaterial, originalMaterial, originalMaterial
            };

            MaterialPropertyBlock block = new MaterialPropertyBlock();
            SetRiggedKitMaterialTint(
                renderer, originalMaterial, RiggedPlayerSkinSlot, skinTint, block);
            SetRiggedKitMaterialTint(
                renderer, originalMaterial, RiggedPlayerShirtSlot, shirtTint, block);
            SetRiggedKitMaterialTint(
                renderer, originalMaterial, RiggedPlayerShortsSlot, shortsTint, block);
            SetRiggedKitMaterialTint(
                renderer, originalMaterial, RiggedPlayerHairSlot, hairTint, block);

            Debug.Log("[TF3D][MODEL] Geometry-based kit regions: skin=" +
                triangleCounts[RiggedPlayerSkinSlot] + ", shirt=" +
                triangleCounts[RiggedPlayerShirtSlot] + ", shorts=" +
                triangleCounts[RiggedPlayerShortsSlot] + ", hair=" +
                triangleCounts[RiggedPlayerHairSlot] +
                " triangles; original UVs, skin weights and bind poses retained.");
        }

        private void ApplyRiggedFootballerKitTint(
            Transform modelRoot, bool isHome, Material shirtMaterial, int shirtNumber)
        {
            Color shirtTint = shirtMaterial != null
                ? shirtMaterial.color
                : (isHome
                    ? new Color(0.18f, 0.12f, 0.43f, 1f)
                    : new Color(0.84f, 0.10f, 0.15f, 1f));
            // Subtle deterministic fabric variation keeps teammates from looking
            // like exact color copies without weakening the two team palettes.
            float kitTone = 0.98f + ((shirtNumber * 7 + (isHome ? 3 : 1)) % 5) * 0.01f;
            shirtTint *= kitTone;
            shirtTint.a = 1f;
            Color shortsTint = isHome
                ? new Color(0.11f, 0.15f, 0.42f, 1f)
                : new Color(0.20f, 0.035f, 0.045f, 1f);
            int appearanceSeed = shirtNumber * 7 + (isHome ? 1 : 3);
            Color skinTint = skinToneMaterials[
                appearanceSeed % skinToneMaterials.Length].color;
            Color hairTint = hairToneMaterials[
                (shirtNumber * 3 + (isHome ? 0 : 1)) % hairToneMaterials.Length].color;
            SkinnedMeshRenderer[] renderers =
                modelRoot.GetComponentsInChildren<SkinnedMeshRenderer>(true);
            if (renderers.Length == 1 && renderers[0] != null &&
                renderers[0].sharedMesh != null &&
                renderers[0].sharedMesh.subMeshCount == 1 &&
                renderers[0].sharedMaterials.Length == 1)
            {
                ApplyRiggedKitGeometryTint(
                    renderers[0], modelRoot, skinTint, shirtTint,
                    shortsTint, hairTint);
                return;
            }

            // Keep name-based tint support for future FBX sources that already
            // expose multiple semantic material slots.
            int tintedShirtSlots = 0;
            int tintedShortsSlots = 0;
            MaterialPropertyBlock block = new MaterialPropertyBlock();

            for (int r = 0; r < renderers.Length; r++)
            {
                SkinnedMeshRenderer renderer = renderers[r];
                if (renderer == null || renderer.sharedMesh == null)
                    continue;
                Material[] materials = renderer.sharedMaterials;
                for (int m = 0; m < materials.Length; m++)
                {
                    Material material = materials[m];
                    if (material == null)
                        continue;
                    string semantic = (renderer.name + " " + material.name).ToLowerInvariant();
                    bool skinSlot = semantic.Contains("skin");
                    bool hairSlot = semantic.Contains("hair");
                    if (semantic.Contains("eye") || semantic.Contains("mouth"))
                        continue;

                    bool shirtSlot = semantic.Contains("shirt") || semantic.Contains("jersey") ||
                        semantic.Contains("tshirt") || semantic.Contains("t-shirt") ||
                        semantic.Contains("upper body") || semantic.Contains("top");
                    bool shortsSlot = semantic.Contains("short") || semantic.Contains("trouser") ||
                        semantic.Contains("pants") || semantic.Contains("bottom");
                    if (!shirtSlot && !shortsSlot && m < renderer.sharedMesh.subMeshCount)
                    {
                        Bounds slotBounds = renderer.sharedMesh.GetSubMesh(m).bounds;
                        float slotHeight = modelRoot.InverseTransformPoint(
                            renderer.transform.TransformPoint(slotBounds.center)).y / 2.16f;
                        shirtSlot = slotHeight >= 0.50f && slotHeight <= 0.84f;
                        shortsSlot = !shirtSlot && slotHeight >= 0.31f && slotHeight < 0.50f;
                    }
                    if (!shirtSlot && !shortsSlot && !skinSlot && !hairSlot)
                        continue;
                    if (!material.HasProperty("_BaseColor") && !material.HasProperty("_Color"))
                        continue;

                    renderer.GetPropertyBlock(block, m);
                    Color tint = skinSlot ? skinTint :
                        (hairSlot ? hairTint : (shirtSlot ? shirtTint : shortsTint));
                    if (material.HasProperty("_BaseColor")) block.SetColor("_BaseColor", tint);
                    if (material.HasProperty("_Color")) block.SetColor("_Color", tint);
                    renderer.SetPropertyBlock(block, m);
                    if (shirtSlot) tintedShirtSlots++;
                    if (shortsSlot) tintedShortsSlots++;
                }
            }
            Debug.Log("[TF3D][MODEL] Kit tint slots: shirt=" + tintedShirtSlots +
                ", shorts=" + tintedShortsSlots + ".");
        }

        private void BuildImportedFootballerSockAndBoot(
            Transform lowerLegBone, Transform footBone, Transform toeBone,
            Material sockMaterial, Material bootMaterial, string side)
        {
            if (lowerLegBone == null || footBone == null ||
                sockMaterial == null || bootMaterial == null)
                throw new System.ArgumentNullException("Imported footballer footwear dependencies");

            Vector3 legVector = lowerLegBone.InverseTransformPoint(footBone.position);
            float legLength = legVector.magnitude;
            if (legLength < 0.18f)
                throw new System.InvalidOperationException(
                    side + " lower-leg bone is too short for football socks.");
            Vector3 legDirection = legVector / legLength;
            Quaternion sockRotation = Quaternion.FromToRotation(Vector3.up, legDirection);

            GameObject sock = MakePrimitive(PrimitiveType.Cylinder, side + " Football Sock",
                Vector3.zero, new Vector3(0.112f, legLength * 0.36f, 0.112f),
                sockMaterial, lowerLegBone);
            sock.transform.localPosition = legDirection * (legLength * 0.54f);
            sock.transform.localRotation = sockRotation;
            GameObject band = MakePrimitive(PrimitiveType.Cylinder, side + " Football Sock Band",
                Vector3.zero, new Vector3(0.115f, 0.014f, 0.115f),
                lineMaterial, lowerLegBone);
            band.transform.localPosition = legDirection * (legLength * 0.18f);
            band.transform.localRotation = sockRotation;

            Vector3 toeDirection = toeBone != null
                ? footBone.InverseTransformDirection(toeBone.position - footBone.position)
                : Vector3.zero;
            if (toeDirection.sqrMagnitude < 0.001f) toeDirection = Vector3.forward;
            toeDirection.Normalize();
            Vector3 footUp = footBone.InverseTransformDirection(Vector3.up);
            if (footUp.sqrMagnitude < 0.001f) footUp = Vector3.up;
            footUp.Normalize();
            Quaternion bootRotation = Quaternion.LookRotation(toeDirection, footUp);
            Vector3 bootCenter = toeDirection * 0.105f - footUp * 0.045f;
            // Boot sole sits 0.122m below the ankle: 0.045m center drop,
            // 0.066m sole offset and 0.011m half-thickness.

            GameObject boot = MakePrimitive(PrimitiveType.Sphere, side + " Football Boot Upper",
                Vector3.zero, new Vector3(0.155f, 0.092f, 0.335f),
                bootMaterial, footBone);
            boot.transform.localPosition = bootCenter;
            boot.transform.localRotation = bootRotation;
            GameObject sole = MakePrimitive(PrimitiveType.Cube, side + " Football Boot Sole",
                Vector3.zero, new Vector3(0.148f, 0.022f, 0.305f),
                darkMaterial, footBone);
            sole.transform.localPosition = bootCenter - footUp * 0.066f;
            sole.transform.localRotation = bootRotation;

            for (int lace = 0; lace < 3; lace++)
            {
                GameObject laceStrip = MakePrimitive(PrimitiveType.Cube,
                    side + " Boot Lace " + lace, Vector3.zero,
                    new Vector3(0.075f, 0.008f, 0.015f),
                    lineMaterial, footBone);
                laceStrip.transform.localPosition = bootCenter +
                    toeDirection * (-0.035f + lace * 0.035f) + footUp * 0.042f;
                laceStrip.transform.localRotation = bootRotation;
            }
        }

        private void BuildAnatomicalFootballerVisual(
            Transform visualRoot, Material shirt, bool isHome,
            int shirtNumber, PrototypeFootballerAgent agent)
        {
            // Upper-body pivot remains separate from the gameplay root. The
            // visible body below is rebuilt from smooth, tapered anatomical meshes;
            // hips, knees, ankles and arms retain their existing animation pivots.
            Transform bodyLeanPivot = CreatePivot(visualRoot.transform,
                "Upper Body Lean Pivot", new Vector3(0f, 0.82f, 0f));

            int appearanceSeed = shirtNumber * 7 + (isHome ? 1 : 3);
            Material playerSkin = skinToneMaterials[appearanceSeed % skinToneMaterials.Length];
            Material playerHair = hairToneMaterials[
                (shirtNumber * 3 + (isHome ? 0 : 1)) % hairToneMaterials.Length];
            Material shortsMaterial = kitShortsMaterial;
            Material sockMaterial = isHome ? homeSockMaterial : awaySockMaterial;
            Material numberMaterial = isHome
                ? jerseyNumberHomeMaterial : jerseyNumberAwayMaterial;
            Material bootMaterial = bootMaterials[
                (shirtNumber + (isHome ? 0 : 1)) % bootMaterials.Length];
            bodyLeanPivot.localScale = new Vector3(
                0.965f + ((shirtNumber * 7 + (isHome ? 1 : 2)) % 5) * 0.0175f,
                0.985f + ((shirtNumber * 3 + (isHome ? 2 : 1)) % 4) * 0.008f,
                0.97f + ((shirtNumber * 5 + (isHome ? 1 : 3)) % 5) * 0.015f);

            // Chest, abdomen and shoulders use one continuous loft instead of a
            // scaled capsule. A broader, deeper upper chest and sloped shoulder shelf
            // read as an athletic torso at broadcast distance; the abdomen still tapers
            // cleanly into the waist and the original limb pivots remain untouched.
            MakeLoftPart("Anatomical torso", "Shirt and Torso",
                new Vector3(0f, 0f, 0f), shirt, bodyLeanPivot, 20,
                new BodyProfileRing(-0.04f, 0.17f, 0.109f, 0f),
                new BodyProfileRing(0.02f, 0.201f, 0.125f, 0.005f),
                new BodyProfileRing(0.14f, 0.225f, 0.142f, 0.005f),
                new BodyProfileRing(0.34f, 0.245f, 0.158f, 0.008f),
                new BodyProfileRing(0.54f, 0.285f, 0.181f, 0.008f),
                new BodyProfileRing(0.68f, 0.288f, 0.177f, 0.005f),
                new BodyProfileRing(0.77f, 0.232f, 0.137f, 0f),
                new BodyProfileRing(0.82f, 0.140f, 0.100f, 0f));

            MakeLoftPart("Neck", "Neck", new Vector3(0f, 0.80f, 0f),
                playerSkin, bodyLeanPivot, 16,
                new BodyProfileRing(0f, 0.055f, 0.055f, 0f),
                new BodyProfileRing(0.08f, 0.061f, 0.060f, 0f),
                new BodyProfileRing(0.18f, 0.052f, 0.052f, 0f));

            GameObject head = MakePrimitive(PrimitiveType.Sphere, "Head",
                Vector3.zero, new Vector3(0.255f, 0.305f, 0.255f), playerSkin, bodyLeanPivot);
            head.transform.localPosition = new Vector3(0f, 1.085f, 0.015f);
            MakePrimitive(PrimitiveType.Sphere, "Left Ear",
                Vector3.zero, new Vector3(0.052f, 0.085f, 0.052f), playerSkin, bodyLeanPivot)
                .transform.localPosition = new Vector3(-0.132f, 1.085f, 0.005f);
            MakePrimitive(PrimitiveType.Sphere, "Right Ear",
                Vector3.zero, new Vector3(0.052f, 0.085f, 0.052f), playerSkin, bodyLeanPivot)
                .transform.localPosition = new Vector3(0.132f, 1.085f, 0.005f);

            // Hair cap and short fringe create a more natural head silhouette.
            GameObject hair = MakePrimitive(PrimitiveType.Sphere, "Hair",
                Vector3.zero, new Vector3(0.265f, 0.12f, 0.26f), playerHair, bodyLeanPivot);
            hair.transform.localPosition = new Vector3(0f, 1.255f, -0.025f);
            MakeLoftPart("Hair fringe", "Hair Fringe", new Vector3(0f, 1.185f, 0.225f),
                playerHair, bodyLeanPivot, 14,
                new BodyProfileRing(-0.025f, 0.16f, 0.045f, 0f),
                new BodyProfileRing(0.015f, 0.14f, 0.04f, 0f),
                new BodyProfileRing(0.055f, 0.085f, 0.03f, 0f));

            BuildFootballerFace(
                bodyLeanPivot, playerSkin, playerHair, shirtNumber, isHome);

            // The head and all facial landmarks rotate together around the neck.
            // SetParent(..., true) preserves the existing low-poly model geometry.
            Transform headPivot = CreatePivot(
                bodyLeanPivot, "Head Pivot", new Vector3(0f, 1.085f, 0.015f));
            string[] headPartNames =
            {
                "Head", "Left Ear", "Right Ear", "Hair",
                "Hair Fringe", "Face Details"
            };
            for (int headPartIndex = 0;
                headPartIndex < headPartNames.Length; headPartIndex++)
            {
                Transform headPart = bodyLeanPivot.Find(headPartNames[headPartIndex]);
                if (headPart != null)
                    headPart.SetParent(headPivot, true);
            }

            BuildFootballerKitDetails(
                bodyLeanPivot, shirt, isHome, shirtNumber, numberMaterial);

            // Rounded shorts give a clear waist and upper-leg transition.
            MakeLoftPart("Football shorts", "Football Shorts",
                new Vector3(0f, -0.06f, 0f), shortsMaterial, bodyLeanPivot, 18,
                new BodyProfileRing(-0.15f, 0.235f, 0.14f, 0f),
                new BodyProfileRing(-0.09f, 0.275f, 0.155f, 0f),
                new BodyProfileRing(0.015f, 0.275f, 0.155f, 0f),
                new BodyProfileRing(0.09f, 0.235f, 0.14f, 0f));

            // Arms are shaped as tapered upper-arm and forearm forms. Different
            // shared skin/hair palettes add subtle player-to-player variation.
            Transform leftArmPivot = CreatePivot(bodyLeanPivot, "Left Arm Pivot",
                new Vector3(-0.285f, 0.63f, 0f));
            leftArmPivot.localRotation = Quaternion.Euler(0f, 0f, -14f);
            MakeLoftPart("Sleeve", "Left Sleeve", new Vector3(-0.02f, -0.10f, 0f),
                shirt, leftArmPivot, 14,
                new BodyProfileRing(-0.28f, 0.067f, 0.073f, 0f),
                new BodyProfileRing(-0.18f, 0.088f, 0.087f, 0f),
                new BodyProfileRing(-0.02f, 0.098f, 0.098f, 0f),
                new BodyProfileRing(0.14f, 0.088f, 0.087f, 0f),
                new BodyProfileRing(0.20f, 0.070f, 0.073f, 0f));
            Transform leftElbow = CreatePivot(leftArmPivot, "Left Elbow Pivot",
                new Vector3(-0.02f, -0.28f, 0f));
            MakeLoftPart("Forearm", "Left Forearm", new Vector3(-0.06f, -0.10f, 0.015f),
                playerSkin, leftElbow, 14,
                new BodyProfileRing(-0.22f, 0.049f, 0.053f, 0f),
                new BodyProfileRing(-0.12f, 0.063f, 0.064f, 0f),
                new BodyProfileRing(0.05f, 0.071f, 0.071f, 0f),
                new BodyProfileRing(0.22f, 0.080f, 0.080f, 0f));
            GameObject leftHand = MakePrimitive(PrimitiveType.Sphere, "Left Hand",
                Vector3.zero, new Vector3(0.085f, 0.095f, 0.065f), playerSkin, leftElbow);
            leftHand.transform.localPosition = new Vector3(-0.09f, -0.31f, 0.025f);

            Transform rightArmPivot = CreatePivot(bodyLeanPivot, "Right Arm Pivot",
                new Vector3(0.285f, 0.63f, 0f));
            rightArmPivot.localRotation = Quaternion.Euler(0f, 0f, 14f);
            MakeLoftPart("Sleeve", "Right Sleeve", new Vector3(0.02f, -0.10f, 0f),
                shirt, rightArmPivot, 14,
                new BodyProfileRing(-0.28f, 0.067f, 0.073f, 0f),
                new BodyProfileRing(-0.18f, 0.088f, 0.087f, 0f),
                new BodyProfileRing(-0.02f, 0.098f, 0.098f, 0f),
                new BodyProfileRing(0.14f, 0.088f, 0.087f, 0f),
                new BodyProfileRing(0.20f, 0.070f, 0.073f, 0f));
            Transform rightElbow = CreatePivot(rightArmPivot, "Right Elbow Pivot",
                new Vector3(0.02f, -0.28f, 0f));
            MakeLoftPart("Forearm", "Right Forearm", new Vector3(0.06f, -0.10f, 0.015f),
                playerSkin, rightElbow, 14,
                new BodyProfileRing(-0.22f, 0.049f, 0.053f, 0f),
                new BodyProfileRing(-0.12f, 0.063f, 0.064f, 0f),
                new BodyProfileRing(0.05f, 0.071f, 0.071f, 0f),
                new BodyProfileRing(0.22f, 0.080f, 0.080f, 0f));
            GameObject rightHand = MakePrimitive(PrimitiveType.Sphere, "Right Hand",
                Vector3.zero, new Vector3(0.085f, 0.095f, 0.065f), playerSkin, rightElbow);
            rightHand.transform.localPosition = new Vector3(0.09f, -0.31f, 0.025f);

            // Each leg keeps its existing hip/knee/ankle pivots for the current
            // stride solver, but uses anatomical taper and a rounded boot silhouette.
            Transform leftLeg = CreatePivot(visualRoot.transform, "Left Hip Pivot",
                new Vector3(-0.14f, 0.68f, 0f));
            Transform rightLeg = CreatePivot(visualRoot.transform, "Right Hip Pivot",
                new Vector3(0.14f, 0.68f, 0f));

            Transform leftKnee = CreatePivot(leftLeg, "Left Knee Pivot",
                new Vector3(0f, -0.34f, 0f));
            Transform rightKnee = CreatePivot(rightLeg, "Right Knee Pivot",
                new Vector3(0f, -0.34f, 0f));
            Transform leftAnkle = CreatePivot(leftKnee, "Left Ankle Pivot",
                new Vector3(0f, -0.37f, 0f));
            Transform rightAnkle = CreatePivot(rightKnee, "Right Ankle Pivot",
                new Vector3(0f, -0.37f, 0f));

            MakeLoftPart("Thigh", "Left Thigh", new Vector3(0f, -0.14f, 0f),
                shortsMaterial, leftLeg, 14,
                new BodyProfileRing(-0.28f, 0.077f, 0.094f, 0f),
                new BodyProfileRing(-0.16f, 0.094f, 0.106f, 0f),
                new BodyProfileRing(0.04f, 0.105f, 0.111f, 0f),
                new BodyProfileRing(0.22f, 0.109f, 0.111f, 0f));
            MakeLoftPart("Sock and lower leg", "Left Lower Leg", new Vector3(0f, -0.10f, 0f),
                sockMaterial, leftKnee, 14,
                new BodyProfileRing(-0.28f, 0.060f, 0.070f, 0f),
                new BodyProfileRing(-0.12f, 0.073f, 0.080f, 0f),
                new BodyProfileRing(0.08f, 0.086f, 0.088f, 0f),
                new BodyProfileRing(0.22f, 0.090f, 0.092f, 0f));
            BuildFootballBootAndSockBands(leftKnee, leftAnkle, "Left", bootMaterial);


            MakeLoftPart("Thigh", "Right Thigh", new Vector3(0f, -0.14f, 0f),
                shortsMaterial, rightLeg, 14,
                new BodyProfileRing(-0.28f, 0.077f, 0.094f, 0f),
                new BodyProfileRing(-0.16f, 0.094f, 0.106f, 0f),
                new BodyProfileRing(0.04f, 0.105f, 0.111f, 0f),
                new BodyProfileRing(0.22f, 0.109f, 0.111f, 0f));
            MakeLoftPart("Sock and lower leg", "Right Lower Leg", new Vector3(0f, -0.10f, 0f),
                sockMaterial, rightKnee, 14,
                new BodyProfileRing(-0.28f, 0.060f, 0.070f, 0f),
                new BodyProfileRing(-0.12f, 0.073f, 0.080f, 0f),
                new BodyProfileRing(0.08f, 0.086f, 0.088f, 0f),
                new BodyProfileRing(0.22f, 0.090f, 0.092f, 0f));
            BuildFootballBootAndSockBands(rightKnee, rightAnkle, "Right", bootMaterial);
            BuildBootDetailMesh(visualRoot.transform, leftAnkle, rightAnkle);

            agent.ConfigureLimbAnimation(leftLeg, rightLeg,
                leftKnee, rightKnee, leftAnkle, rightAnkle,
                leftArmPivot, rightArmPivot, bodyLeanPivot, headPivot);
            ValidateFootballerVisualModel(visualRoot.transform);
        }

        private void BuildFootballerFace(
            Transform bodyPivot, Material playerSkin, Material playerHair,
            int shirtNumber, bool isHome)
        {
            if (bodyPivot == null || playerSkin == null || playerHair == null)
                throw new System.ArgumentNullException("Footballer face dependencies");

            GameObject faceRootObject = new GameObject("Face Details");
            Transform faceRoot = faceRootObject.transform;
            faceRoot.SetParent(bodyPivot, false);

            // Low-poly facial landmarks are deliberately subtle at broadcast range,
            // but make the player read as a person in close-up and replay framing.
            Material eyeWhite = lineMaterial;
            Material eyeDark = darkMaterial;
            for (int side = -1; side <= 1; side += 2)
            {
                float x = side * 0.055f;
                MakePrimitive(PrimitiveType.Sphere,
                    side < 0 ? "Left Eye White" : "Right Eye White",
                    Vector3.zero, new Vector3(0.034f, 0.022f, 0.014f),
                    eyeWhite, faceRoot).transform.localPosition =
                        new Vector3(x, 1.125f, 0.139f);
                MakePrimitive(PrimitiveType.Sphere,
                    side < 0 ? "Left Pupil" : "Right Pupil",
                    Vector3.zero, new Vector3(0.013f, 0.016f, 0.009f),
                    eyeIrisMaterial, faceRoot).transform.localPosition =
                        new Vector3(x, 1.124f, 0.151f);

                GameObject brow = MakePrimitive(PrimitiveType.Cube,
                    side < 0 ? "Left Eyebrow" : "Right Eyebrow",
                    Vector3.zero, new Vector3(0.048f, 0.009f, 0.012f),
                    playerHair, faceRoot);
                brow.transform.localPosition =
                    new Vector3(x, 1.158f, 0.137f);
                brow.transform.localRotation = Quaternion.Euler(
                    0f, 0f, side * -5f);
            }

            BuildFacePupilMesh(faceRoot);

            MakePrimitive(PrimitiveType.Sphere, "Nose Bridge",
                Vector3.zero, new Vector3(0.026f, 0.060f, 0.028f),
                playerSkin, faceRoot).transform.localPosition =
                    new Vector3(0f, 1.075f, 0.151f);
            MakePrimitive(PrimitiveType.Sphere, "Nose Tip",
                Vector3.zero, new Vector3(0.033f, 0.026f, 0.025f),
                playerSkin, faceRoot).transform.localPosition =
                    new Vector3(0f, 1.052f, 0.165f);
            MakePrimitive(PrimitiveType.Cube, "Mouth",
                Vector3.zero, new Vector3(0.047f, 0.006f, 0.008f),
                eyeDark, faceRoot).transform.localPosition =
                    new Vector3(0f, 1.022f, 0.147f);

            // Distinct hair silhouettes keep the 22 players from looking cloned.
            int hairStyle = (shirtNumber * 3 + (isHome ? 1 : 2)) % 3;
            if (hairStyle == 0)
            {
                for (int spike = -1; spike <= 1; spike++)
                {
                    MakePrimitive(PrimitiveType.Sphere, "Short Hair Ridge " + spike,
                        Vector3.zero, new Vector3(0.072f, 0.045f, 0.105f),
                        playerHair, faceRoot).transform.localPosition =
                            new Vector3(spike * 0.065f, 1.305f, -0.01f);
                }
            }
            else if (hairStyle == 1)
            {
                MakePrimitive(PrimitiveType.Sphere, "Swept Hair Volume",
                    Vector3.zero, new Vector3(0.19f, 0.075f, 0.18f),
                    playerHair, faceRoot).transform.localPosition =
                        new Vector3(0.035f, 1.295f, -0.045f);
                MakePrimitive(PrimitiveType.Sphere, "Hair Sideburn Left",
                    Vector3.zero, new Vector3(0.035f, 0.095f, 0.07f),
                    playerHair, faceRoot).transform.localPosition =
                        new Vector3(-0.112f, 1.12f, -0.005f);
                MakePrimitive(PrimitiveType.Sphere, "Hair Sideburn Right",
                    Vector3.zero, new Vector3(0.035f, 0.095f, 0.07f),
                    playerHair, faceRoot).transform.localPosition =
                        new Vector3(0.112f, 1.12f, -0.005f);
            }
            else
            {
                for (int curl = 0; curl < 5; curl++)
                {
                    float angle = curl / 5f * Mathf.PI * 2f;
                    MakePrimitive(PrimitiveType.Sphere, "Curled Hair " + curl,
                        Vector3.zero, new Vector3(0.075f, 0.055f, 0.075f),
                        playerHair, faceRoot).transform.localPosition =
                            new Vector3(Mathf.Cos(angle) * 0.13f,
                                1.285f + (curl % 2) * 0.018f,
                                Mathf.Sin(angle) * 0.11f - 0.02f);
                }
            }

            if ((shirtNumber + (isHome ? 0 : 1)) % 5 == 0)
            {
                MakeLoftPart("Short beard shape", "Short Beard",
                    new Vector3(0f, 0.985f, 0.09f), playerHair, faceRoot, 12,
                    new BodyProfileRing(0f, 0.075f, 0.025f, 0f),
                    new BodyProfileRing(0.035f, 0.10f, 0.025f, 0f),
                    new BodyProfileRing(0.07f, 0.075f, 0.025f, 0f));
            }
        }

        private void BuildFacePupilMesh(Transform faceRoot)
        {
            if (faceRoot == null)
                throw new System.ArgumentNullException("faceRoot");

            List<Vector3> vertices = new List<Vector3>(18);
            List<int> triangles = new List<int>(18);
            for (int side = -1; side <= 1; side += 2)
            {
                Vector3 center = new Vector3(side * 0.055f, 1.124f, 0.1605f);
                const int segments = 8;
                int start = vertices.Count;
                vertices.Add(center);
                for (int i = 0; i < segments; i++)
                {
                    float angle = i / (float)segments * Mathf.PI * 2f;
                    vertices.Add(center + new Vector3(
                        Mathf.Cos(angle) * 0.0048f,
                        Mathf.Sin(angle) * 0.0065f,
                        0f));
                }
                for (int i = 0; i < segments; i++)
                {
                    triangles.Add(start);
                    triangles.Add(start + 1 + i);
                    triangles.Add(start + 1 + ((i + 1) % segments));
                }
            }

            Mesh mesh = new Mesh();
            mesh.name = "TF3D Player Eye Pupils";
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            GameObject pupilObject = new GameObject("Eye Pupil Mesh");
            pupilObject.transform.SetParent(faceRoot, false);
            pupilObject.AddComponent<MeshFilter>().sharedMesh = mesh;
            MeshRenderer renderer = pupilObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = darkMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
        }

        private void BuildFootballerKitDetails(
            Transform bodyPivot, Material shirt, bool isHome,
            int shirtNumber, Material numberMaterial)
        {
            if (bodyPivot == null || shirt == null || numberMaterial == null)
                throw new System.ArgumentNullException("Footballer kit dependencies");

            // Collar and sleeve cuffs give the shirt a tailored, layered silhouette.
            MakePrimitive(PrimitiveType.Cylinder, "Jersey Collar Trim",
                Vector3.zero, new Vector3(0.112f, 0.012f, 0.112f),
                kitTrimMaterial, bodyPivot).transform.localPosition =
                    new Vector3(0f, 0.765f, 0.005f);

            Transform leftSleeveBand = MakePrimitive(
                PrimitiveType.Cylinder, "Left Sleeve Cuff",
                Vector3.zero, new Vector3(0.085f, 0.010f, 0.085f),
                kitTrimMaterial, bodyPivot).transform;
            leftSleeveBand.localPosition = new Vector3(-0.30f, 0.54f, 0f);
            leftSleeveBand.localRotation = Quaternion.Euler(0f, 0f, 18f);

            Transform rightSleeveBand = MakePrimitive(
                PrimitiveType.Cylinder, "Right Sleeve Cuff",
                Vector3.zero, new Vector3(0.085f, 0.010f, 0.085f),
                kitTrimMaterial, bodyPivot).transform;
            rightSleeveBand.localPosition = new Vector3(0.30f, 0.54f, 0f);
            rightSleeveBand.localRotation = Quaternion.Euler(0f, 0f, -18f);

            GameObject crest = MakePrimitive(PrimitiveType.Cube, "Club Crest Base",
                Vector3.zero, new Vector3(0.052f, 0.065f, 0.010f),
                kitTrimMaterial, bodyPivot);
            crest.transform.localPosition = new Vector3(-0.115f, 0.385f, 0.183f);
            MakePrimitive(PrimitiveType.Cube, "Club Crest Centre",
                Vector3.zero, new Vector3(0.018f, 0.039f, 0.004f),
                isHome ? jerseyNumberHomeMaterial : jerseyNumberAwayMaterial,
                bodyPivot).transform.localPosition =
                    new Vector3(-0.115f, 0.385f, 0.191f);

            BuildFootballerKitAccentMesh(
                bodyPivot, isHome ? kitTrimMaterial : jerseyNumberAwayMaterial);
            BuildJerseyNumberMesh(bodyPivot, shirtNumber, numberMaterial);
        }

        private void BuildFootballerKitAccentMesh(
            Transform bodyPivot, Material accentMaterial)
        {
            if (bodyPivot == null || accentMaterial == null)
                throw new System.ArgumentNullException("Footballer kit accent dependencies");

            List<Vector3> vertices = new List<Vector3>(128);
            List<int> triangles = new List<int>(192);
            for (int side = -1; side <= 1; side += 2)
            {
                float shirtBottomX = side * 0.205f;
                float shirtTopX = side * 0.245f;
                AppendTwoSidedQuad(vertices, triangles,
                    new Vector3(shirtBottomX, 0.13f, -0.018f),
                    new Vector3(shirtTopX, 0.65f, -0.018f),
                    new Vector3(shirtTopX, 0.65f, 0.018f),
                    new Vector3(shirtBottomX, 0.13f, 0.018f));

                float shortsBottomX = side * 0.235f;
                float shortsTopX = side * 0.272f;
                AppendTwoSidedQuad(vertices, triangles,
                    new Vector3(shortsBottomX, -0.155f, -0.018f),
                    new Vector3(shortsTopX, 0.025f, -0.018f),
                    new Vector3(shortsTopX, 0.025f, 0.018f),
                    new Vector3(shortsBottomX, -0.155f, 0.018f));
            }

            AppendTwoSidedQuad(vertices, triangles,
                new Vector3(-0.15f, 0.045f, 0.145f),
                new Vector3(0.15f, 0.045f, 0.145f),
                new Vector3(0.15f, 0.053f, 0.145f),
                new Vector3(-0.15f, 0.053f, 0.145f));
            AppendTwoSidedQuad(vertices, triangles,
                new Vector3(-0.15f, 0.045f, -0.145f),
                new Vector3(0.15f, 0.045f, -0.145f),
                new Vector3(0.15f, 0.053f, -0.145f),
                new Vector3(-0.15f, 0.053f, -0.145f));

            Mesh mesh = new Mesh();
            mesh.name = "TF3D Tailored Kit Piping";
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            GameObject accentObject = new GameObject("Kit Accent Mesh");
            accentObject.transform.SetParent(bodyPivot, false);
            accentObject.AddComponent<MeshFilter>().sharedMesh = mesh;
            MeshRenderer renderer = accentObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = accentMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = true;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
        }

        private static void AppendTwoSidedQuad(
            List<Vector3> vertices, List<int> triangles,
            Vector3 a, Vector3 b, Vector3 c, Vector3 d)
        {
            int frontStart = vertices.Count;
            vertices.Add(a);
            vertices.Add(b);
            vertices.Add(c);
            vertices.Add(d);
            triangles.Add(frontStart); triangles.Add(frontStart + 1); triangles.Add(frontStart + 2);
            triangles.Add(frontStart); triangles.Add(frontStart + 2); triangles.Add(frontStart + 3);

            // Duplicate the back face vertices so RecalculateNormals does not
            // average opposite normals into a zero vector.
            int backStart = vertices.Count;
            vertices.Add(a);
            vertices.Add(b);
            vertices.Add(c);
            vertices.Add(d);
            triangles.Add(backStart); triangles.Add(backStart + 2); triangles.Add(backStart + 1);
            triangles.Add(backStart); triangles.Add(backStart + 3); triangles.Add(backStart + 2);
        }

        private void BuildJerseyNumberMesh(
            Transform bodyPivot, int shirtNumber, Material numberMaterial)
        {
            List<Vector3> vertices = new List<Vector3>(192);
            List<int> triangles = new List<int>(288);
            string label = Mathf.Clamp(shirtNumber, 0, 99).ToString("00");

            // Front, rear and shorts numbers are built into one small mesh per player.
            AppendJerseyNumber(vertices, triangles, label,
                0f, 0.415f, 0.190f, 0.050f, 0.126f, 0.011f,
                false, true);
            AppendJerseyNumber(vertices, triangles, label,
                0f, 0.415f, -0.190f, 0.050f, 0.126f, 0.011f,
                true, false);
            AppendJerseyNumber(vertices, triangles, label,
                0.125f, -0.075f, 0.145f, 0.022f, 0.055f, 0.006f,
                false, true);

            if (vertices.Count == 0 || triangles.Count == 0)
                throw new System.InvalidOperationException(
                    "Jersey number mesh did not generate any visible geometry.");

            Mesh mesh = new Mesh();
            mesh.name = "TF3D Player " + label + " jersey numbers";
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            GameObject numberObject = new GameObject("Jersey Numbers");
            numberObject.transform.SetParent(bodyPivot, false);
            MeshFilter filter = numberObject.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;
            MeshRenderer renderer = numberObject.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = numberMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = true;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
        }

        private static void AppendJerseyNumber(
            List<Vector3> vertices, List<int> triangles, string label,
            float centerX, float centerY, float z,
            float digitWidth, float digitHeight, float thickness,
            bool rearFacing, bool shortsNumber)
        {
            float spacing = digitWidth * (shortsNumber ? 0.22f : 0.25f);
            float totalWidth = digitWidth * 2f + spacing;
            for (int digitIndex = 0; digitIndex < label.Length; digitIndex++)
            {
                int digit = label[digitIndex] - '0';
                string segments = digit == 0 ? "1110111" :
                    digit == 1 ? "0010010" :
                    digit == 2 ? "1011101" :
                    digit == 3 ? "1011011" :
                    digit == 4 ? "0111010" :
                    digit == 5 ? "1101011" :
                    digit == 6 ? "1101111" :
                    digit == 7 ? "1010010" :
                    digit == 8 ? "1111111" : "1111011";
                float x = centerX - totalWidth * 0.5f +
                    digitWidth * 0.5f + digitIndex * (digitWidth + spacing);
                float topY = centerY + digitHeight * 0.5f;
                float bottomY = centerY - digitHeight * 0.5f;
                float middleY = centerY;

                if (segments[0] == '1')
                    AppendJerseyQuad(vertices, triangles, x, topY - thickness * 0.5f,
                        digitWidth, thickness, z, rearFacing);
                if (segments[1] == '1')
                    AppendJerseyQuad(vertices, triangles,
                        x - digitWidth * 0.5f + thickness * 0.5f,
                        (topY + middleY) * 0.5f,
                        thickness, digitHeight * 0.5f, z, rearFacing);
                if (segments[2] == '1')
                    AppendJerseyQuad(vertices, triangles,
                        x + digitWidth * 0.5f - thickness * 0.5f,
                        (topY + middleY) * 0.5f,
                        thickness, digitHeight * 0.5f, z, rearFacing);
                if (segments[3] == '1')
                    AppendJerseyQuad(vertices, triangles, x, middleY,
                        digitWidth, thickness, z, rearFacing);
                if (segments[4] == '1')
                    AppendJerseyQuad(vertices, triangles,
                        x - digitWidth * 0.5f + thickness * 0.5f,
                        (middleY + bottomY) * 0.5f,
                        thickness, digitHeight * 0.5f, z, rearFacing);
                if (segments[5] == '1')
                    AppendJerseyQuad(vertices, triangles,
                        x + digitWidth * 0.5f - thickness * 0.5f,
                        (middleY + bottomY) * 0.5f,
                        thickness, digitHeight * 0.5f, z, rearFacing);
                if (segments[6] == '1')
                    AppendJerseyQuad(vertices, triangles, x, bottomY + thickness * 0.5f,
                        digitWidth, thickness, z, rearFacing);
            }
        }

        private static void AppendJerseyQuad(
            List<Vector3> vertices, List<int> triangles,
            float centerX, float centerY, float width, float height,
            float z, bool rearFacing)
        {
            int start = vertices.Count;
            float left = rearFacing ? centerX + width * 0.5f : centerX - width * 0.5f;
            float right = rearFacing ? centerX - width * 0.5f : centerX + width * 0.5f;
            float bottom = centerY - height * 0.5f;
            float top = centerY + height * 0.5f;
            vertices.Add(new Vector3(left, bottom, z));
            vertices.Add(new Vector3(right, bottom, z));
            vertices.Add(new Vector3(right, top, z));
            vertices.Add(new Vector3(left, top, z));
            if (!rearFacing)
            {
                triangles.Add(start); triangles.Add(start + 1); triangles.Add(start + 2);
                triangles.Add(start); triangles.Add(start + 2); triangles.Add(start + 3);
            }
            else
            {
                triangles.Add(start); triangles.Add(start + 2); triangles.Add(start + 1);
                triangles.Add(start); triangles.Add(start + 3); triangles.Add(start + 2);
            }
        }

        private void BuildFootballBootAndSockBands(
            Transform kneePivot, Transform anklePivot, string side, Material bootMaterial)
        {
            if (kneePivot == null || anklePivot == null || bootMaterial == null)
                throw new System.ArgumentNullException("Football boot dependencies");

            // Two white hoops echo the classic football sock design in the reference.
            for (int band = 0; band < 2; band++)
            {
                float y = band == 0 ? 0.075f : 0.115f;
                GameObject stripe = MakePrimitive(
                    PrimitiveType.Cylinder, side + " Sock White Stripe " + band,
                    Vector3.zero, new Vector3(0.148f, 0.013f, 0.148f),
                    lineMaterial, kneePivot);
                stripe.transform.localPosition = new Vector3(0f, y, 0f);
            }

            MakeLoftPart("Football boot shape", side + " Boot Upper",
                new Vector3(0f, 0.027f, 0.095f), bootMaterial, anklePivot, 12,
                new BodyProfileRing(0f, 0.070f, 0.120f, 0.015f),
                new BodyProfileRing(0.035f, 0.078f, 0.160f, 0.020f),
                new BodyProfileRing(0.085f, 0.064f, 0.145f, 0.018f));
            MakePrimitive(PrimitiveType.Cube, side + " Boot Sole",
                Vector3.zero, new Vector3(0.145f, 0.018f, 0.285f),
                darkMaterial, anklePivot).transform.localPosition =
                    new Vector3(0f, 0.020f, 0.115f);
            MakePrimitive(PrimitiveType.Sphere, side + " Boot Toe Cap",
                Vector3.zero, new Vector3(0.122f, 0.052f, 0.078f),
                bootMaterial, anklePivot).transform.localPosition =
                    new Vector3(0f, 0.062f, 0.215f);
        }

        private void BuildBootDetailMesh(
            Transform visualRoot, Transform leftAnkle, Transform rightAnkle)
        {
            if (visualRoot == null || leftAnkle == null || rightAnkle == null)
                throw new System.ArgumentNullException("Boot detail dependencies");

            List<Vector3> vertices = new List<Vector3>(256);
            List<int> laceTriangles = new List<int>(96);
            List<int> studTriangles = new List<int>(192);
            Transform[] ankles = { leftAnkle, rightAnkle };

            for (int foot = 0; foot < ankles.Length; foot++)
            {
                Transform ankle = ankles[foot];
                for (int lace = 0; lace < 3; lace++)
                {
                    float z = 0.135f + lace * 0.035f;
                    Vector3 a = visualRoot.InverseTransformPoint(
                        ankle.TransformPoint(new Vector3(-0.034f, 0.118f, z - 0.006f)));
                    Vector3 b = visualRoot.InverseTransformPoint(
                        ankle.TransformPoint(new Vector3(0.034f, 0.118f, z - 0.006f)));
                    Vector3 c = visualRoot.InverseTransformPoint(
                        ankle.TransformPoint(new Vector3(0.034f, 0.118f, z + 0.006f)));
                    Vector3 d = visualRoot.InverseTransformPoint(
                        ankle.TransformPoint(new Vector3(-0.034f, 0.118f, z + 0.006f)));
                    AppendTwoSidedQuad(vertices, laceTriangles, a, b, c, d);
                }

                for (int row = 0; row < 2; row++)
                {
                    for (int side = -1; side <= 1; side += 2)
                    {
                        Vector3 center = new Vector3(
                            side * 0.040f, 0.013f, 0.055f + row * 0.105f);
                        AppendTransformedBox(
                            vertices, studTriangles, visualRoot, ankle,
                            center, new Vector3(0.018f, 0.012f, 0.026f));
                    }
                }
            }

            Mesh mesh = new Mesh();
            mesh.name = "TF3D Boot Laces And Studs";
            mesh.SetVertices(vertices);
            mesh.subMeshCount = 2;
            mesh.SetTriangles(laceTriangles, 0);
            mesh.SetTriangles(studTriangles, 1);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            GameObject details = new GameObject("Boot Detail Mesh");
            details.transform.SetParent(visualRoot, false);
            details.AddComponent<MeshFilter>().sharedMesh = mesh;
            MeshRenderer renderer = details.AddComponent<MeshRenderer>();
            renderer.sharedMaterials = new[] { lineMaterial, darkMaterial };
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
        }

        private static void AppendTransformedBox(
            List<Vector3> vertices, List<int> triangles,
            Transform visualRoot, Transform localRoot,
            Vector3 center, Vector3 size)
        {
            Vector3 half = size * 0.5f;
            Vector3[] local =
            {
                center + new Vector3(-half.x, -half.y, -half.z),
                center + new Vector3( half.x, -half.y, -half.z),
                center + new Vector3( half.x,  half.y, -half.z),
                center + new Vector3(-half.x,  half.y, -half.z),
                center + new Vector3(-half.x, -half.y,  half.z),
                center + new Vector3( half.x, -half.y,  half.z),
                center + new Vector3( half.x,  half.y,  half.z),
                center + new Vector3(-half.x,  half.y,  half.z)
            };
            int start = vertices.Count;
            for (int i = 0; i < local.Length; i++)
                vertices.Add(visualRoot.InverseTransformPoint(
                    localRoot.TransformPoint(local[i])));

            int[] faces =
            {
                0,2,1, 0,3,2, 4,5,6, 4,6,7,
                0,1,5, 0,5,4, 1,2,6, 1,6,5,
                2,3,7, 2,7,6, 3,0,4, 3,4,7
            };
            for (int i = 0; i < faces.Length; i++)
                triangles.Add(start + faces[i]);
        }

        private void BuildLegacyFootballerVisual(
            Transform visualRoot, Material shirt, bool isHome,
            PrototypeFootballerAgent agent)
        {
            Transform bodyLeanPivot = CreatePivot(visualRoot,
                "Upper Body Lean Pivot", new Vector3(0f, 0.82f, 0f));

            GameObject torso = MakePrimitive(PrimitiveType.Capsule, "Shirt and Torso",
                Vector3.zero, new Vector3(0.62f, 0.42f, 0.38f), shirt, bodyLeanPivot);
            torso.transform.localPosition = new Vector3(0f, 0.38f, 0f);

            GameObject neck = MakePrimitive(PrimitiveType.Capsule, "Neck",
                Vector3.zero, new Vector3(0.16f, 0.14f, 0.16f), skinMaterial, bodyLeanPivot);
            neck.transform.localPosition = new Vector3(0f, 0.83f, 0f);

            GameObject head = MakePrimitive(PrimitiveType.Sphere, "Head",
                Vector3.zero, new Vector3(0.38f, 0.42f, 0.38f), skinMaterial, bodyLeanPivot);
            head.transform.localPosition = new Vector3(0f, 1.08f, 0f);

            GameObject hair = MakePrimitive(PrimitiveType.Sphere, "Hair",
                Vector3.zero, new Vector3(0.36f, 0.10f, 0.36f), darkMaterial, bodyLeanPivot);
            hair.transform.localPosition = new Vector3(0f, 1.29f, -0.015f);

            Material shortsMaterial = isHome ? lineMaterial : darkMaterial;
            GameObject shorts = MakePrimitive(PrimitiveType.Cube, "Football Shorts",
                Vector3.zero, new Vector3(0.48f, 0.24f, 0.34f), shortsMaterial, bodyLeanPivot);
            shorts.transform.localPosition = new Vector3(0f, -0.06f, 0f);

            Transform leftArmPivot = CreatePivot(bodyLeanPivot, "Left Arm Pivot",
                new Vector3(-0.34f, 0.62f, 0f));
            leftArmPivot.localRotation = Quaternion.Euler(0f, 0f, -18f);
            MakePrimitive(PrimitiveType.Capsule, "Left Sleeve", Vector3.zero,
                new Vector3(0.19f, 0.25f, 0.19f), shirt, leftArmPivot)
                .transform.localPosition = new Vector3(-0.02f, -0.10f, 0f);
            Transform leftElbow = CreatePivot(leftArmPivot, "Left Elbow Pivot",
                new Vector3(-0.02f, -0.28f, 0f));
            MakePrimitive(PrimitiveType.Capsule, "Left Forearm", Vector3.zero,
                new Vector3(0.15f, 0.23f, 0.15f), skinMaterial, leftElbow)
                .transform.localPosition = new Vector3(-0.06f, -0.10f, 0.015f);
            MakePrimitive(PrimitiveType.Sphere, "Left Hand", Vector3.zero,
                new Vector3(0.14f, 0.14f, 0.14f), skinMaterial, leftElbow)
                .transform.localPosition = new Vector3(-0.09f, -0.31f, 0.02f);

            Transform rightArmPivot = CreatePivot(bodyLeanPivot, "Right Arm Pivot",
                new Vector3(0.34f, 0.62f, 0f));
            rightArmPivot.localRotation = Quaternion.Euler(0f, 0f, 18f);
            MakePrimitive(PrimitiveType.Capsule, "Right Sleeve", Vector3.zero,
                new Vector3(0.19f, 0.25f, 0.19f), shirt, rightArmPivot)
                .transform.localPosition = new Vector3(0.02f, -0.10f, 0f);
            Transform rightElbow = CreatePivot(rightArmPivot, "Right Elbow Pivot",
                new Vector3(0.02f, -0.28f, 0f));
            MakePrimitive(PrimitiveType.Capsule, "Right Forearm", Vector3.zero,
                new Vector3(0.15f, 0.23f, 0.15f), skinMaterial, rightElbow)
                .transform.localPosition = new Vector3(0.06f, -0.10f, 0.015f);
            MakePrimitive(PrimitiveType.Sphere, "Right Hand", Vector3.zero,
                new Vector3(0.14f, 0.14f, 0.14f), skinMaterial, rightElbow)
                .transform.localPosition = new Vector3(0.09f, -0.31f, 0.02f);

            Transform leftLeg = CreatePivot(visualRoot, "Left Hip Pivot",
                new Vector3(-0.14f, 0.68f, 0f));
            Transform rightLeg = CreatePivot(visualRoot, "Right Hip Pivot",
                new Vector3(0.14f, 0.68f, 0f));
            Transform leftKnee = CreatePivot(leftLeg, "Left Knee Pivot",
                new Vector3(0f, -0.34f, 0f));
            Transform rightKnee = CreatePivot(rightLeg, "Right Knee Pivot",
                new Vector3(0f, -0.34f, 0f));
            Transform leftAnkle = CreatePivot(leftKnee, "Left Ankle Pivot",
                new Vector3(0f, -0.37f, 0f));
            Transform rightAnkle = CreatePivot(rightKnee, "Right Ankle Pivot",
                new Vector3(0f, -0.37f, 0f));

            MakePrimitive(PrimitiveType.Capsule, "Left Thigh", Vector3.zero,
                new Vector3(0.22f, 0.24f, 0.21f), darkMaterial, leftLeg)
                .transform.localPosition = new Vector3(0f, -0.14f, 0f);
            MakePrimitive(PrimitiveType.Capsule, "Left Lower Leg", Vector3.zero,
                new Vector3(0.17f, 0.24f, 0.17f), darkMaterial, leftKnee)
                .transform.localPosition = new Vector3(0f, -0.17f, 0f);
            MakePrimitive(PrimitiveType.Cube, "Left Boot", Vector3.zero,
                new Vector3(0.25f, 0.12f, 0.38f), darkMaterial, leftAnkle)
                .transform.localPosition = new Vector3(0f, -0.02f, 0.10f);

            MakePrimitive(PrimitiveType.Capsule, "Right Thigh", Vector3.zero,
                new Vector3(0.22f, 0.24f, 0.21f), darkMaterial, rightLeg)
                .transform.localPosition = new Vector3(0f, -0.14f, 0f);
            MakePrimitive(PrimitiveType.Capsule, "Right Lower Leg", Vector3.zero,
                new Vector3(0.17f, 0.24f, 0.17f), darkMaterial, rightKnee)
                .transform.localPosition = new Vector3(0f, -0.17f, 0f);
            MakePrimitive(PrimitiveType.Cube, "Right Boot", Vector3.zero,
                new Vector3(0.25f, 0.12f, 0.38f), darkMaterial, rightAnkle)
                .transform.localPosition = new Vector3(0f, -0.02f, 0.10f);

            agent.ConfigureLimbAnimation(leftLeg, rightLeg,
                leftKnee, rightKnee, leftAnkle, rightAnkle,
                leftArmPivot, rightArmPivot, bodyLeanPivot);
        }

        private void ConfigurePrototypeMovementProfile(
            PrototypeFootballerAgent agent, int shirtNumber, bool isHome)
        {
            if (agent == null)
                throw new System.ArgumentNullException("agent");

            float acceleration = 70f;
            float pace = 70f;
            float agility = 68f;
            float balance = 68f;
            float strength = 68f;
            float stamina = 76f;

            switch (RoleForShirtNumber(shirtNumber))
            {
                case PrototypePlayerRole.Goalkeeper:
                    acceleration = 48f; pace = 54f; agility = 61f;
                    balance = 79f; strength = 78f; stamina = 67f;
                    break;
                case PrototypePlayerRole.CentreBack:
                    acceleration = 59f; pace = 63f; agility = 57f;
                    balance = 81f; strength = 84f; stamina = 78f;
                    break;
                case PrototypePlayerRole.FullBack:
                    acceleration = 77f; pace = 80f; agility = 77f;
                    balance = 68f; strength = 64f; stamina = 85f;
                    break;
                case PrototypePlayerRole.DefensiveMidfielder:
                    acceleration = 69f; pace = 69f; agility = 72f;
                    balance = 78f; strength = 76f; stamina = 88f;
                    break;
                case PrototypePlayerRole.CentralMidfielder:
                    acceleration = 74f; pace = 72f; agility = 78f;
                    balance = 73f; strength = 66f; stamina = 87f;
                    break;
                case PrototypePlayerRole.AttackingMidfielder:
                    acceleration = 78f; pace = 77f; agility = 83f;
                    balance = 71f; strength = 62f; stamina = 81f;
                    break;
                case PrototypePlayerRole.Winger:
                    acceleration = 86f; pace = 88f; agility = 89f;
                    balance = 70f; strength = 57f; stamina = 84f;
                    break;
                case PrototypePlayerRole.Striker:
                    acceleration = 81f; pace = 82f; agility = 80f;
                    balance = 77f; strength = 76f; stamina = 80f;
                    break;
            }

            // Small deterministic player-to-player variation. These are prototype
            // ratings until the career roster supplies real player attributes.
            int seed = shirtNumber * 17 + (isHome ? 11 : 29);
            float variation = (seed % 9) - 4f;
            agent.ConfigureMovementAttributes(
                acceleration + variation * 0.9f,
                pace + variation * 0.8f,
                agility - variation * 0.65f,
                balance + variation * 0.7f,
                strength - variation * 0.55f,
                stamina + variation * 0.6f);
        }

        private Transform CreatePivot(Transform parent, string pivotName, Vector3 localPosition)
        {
            GameObject pivot = new GameObject(pivotName);
            pivot.transform.SetParent(parent, false);
            pivot.transform.localPosition = localPosition;
            return pivot.transform;
        }

        private struct BodyProfileRing
        {
            public float Y;
            public float RadiusX;
            public float RadiusZ;
            public float CenterZ;

            public BodyProfileRing(float y, float radiusX, float radiusZ, float centerZ)
            {
                Y = y;
                RadiusX = radiusX;
                RadiusZ = radiusZ;
                CenterZ = centerZ;
            }
        }

        private GameObject MakeLoftPart(
            string cacheKey, string objectName, Vector3 localPosition,
            Material material, Transform parent, int segments,
            params BodyProfileRing[] profile)
        {
            if (parent == null || material == null || profile == null || profile.Length < 2)
                throw new System.ArgumentException("A lofted footballer mesh requires a parent, material and two profile rings.");

            Mesh mesh;
            if (!footballerMeshCache.TryGetValue(cacheKey, out mesh) || mesh == null)
            {
                mesh = BuildLoftMesh(cacheKey, profile, segments);
                footballerMeshCache[cacheKey] = mesh;
            }

            GameObject part = new GameObject(objectName);
            part.transform.SetParent(parent, false);
            part.transform.localPosition = localPosition;
            part.transform.localRotation = Quaternion.identity;
            part.transform.localScale = Vector3.one;

            MeshFilter filter = part.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;
            MeshRenderer renderer = part.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = material;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = true;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
            return part;
        }

        private Mesh BuildLoftMesh(
            string meshName, BodyProfileRing[] profile, int requestedSegments)
        {
            int segments = Mathf.Clamp(requestedSegments, 8, 24);
            int ringCount = profile.Length;
            for (int ring = 0; ring < ringCount; ring++)
            {
                if (profile[ring].RadiusX <= 0.001f ||
                    profile[ring].RadiusZ <= 0.001f ||
                    (ring > 0 && profile[ring].Y <= profile[ring - 1].Y))
                {
                    throw new System.InvalidOperationException(
                        "Invalid anatomical mesh profile for " + meshName +
                        " at ring " + ring + ".");
                }
            }

            int sideVertexCount = ringCount * segments;
            Vector3[] vertices = new Vector3[sideVertexCount + 2];
            Vector2[] uvs = new Vector2[vertices.Length];
            int sideTriangleCount = (ringCount - 1) * segments * 6;
            int[] triangles = new int[sideTriangleCount + segments * 6];

            for (int ring = 0; ring < ringCount; ring++)
            {
                BodyProfileRing shape = profile[ring];
                for (int segment = 0; segment < segments; segment++)
                {
                    float angle = segment / (float)segments * Mathf.PI * 2f;
                    int index = ring * segments + segment;
                    vertices[index] = new Vector3(
                        Mathf.Cos(angle) * shape.RadiusX,
                        shape.Y,
                        shape.CenterZ + Mathf.Sin(angle) * shape.RadiusZ);
                    uvs[index] = new Vector2(
                        segment / (float)segments,
                        ring / (float)(ringCount - 1));
                }
            }

            int triangle = 0;
            for (int ring = 0; ring < ringCount - 1; ring++)
            {
                for (int segment = 0; segment < segments; segment++)
                {
                    int next = (segment + 1) % segments;
                    int a = ring * segments + segment;
                    int b = ring * segments + next;
                    int c = (ring + 1) * segments + segment;
                    int d = (ring + 1) * segments + next;
                    triangles[triangle++] = a;
                    triangles[triangle++] = c;
                    triangles[triangle++] = b;
                    triangles[triangle++] = b;
                    triangles[triangle++] = c;
                    triangles[triangle++] = d;
                }
            }

            int bottomCenter = sideVertexCount;
            int topCenter = sideVertexCount + 1;
            vertices[bottomCenter] = new Vector3(0f, profile[0].Y, profile[0].CenterZ);
            vertices[topCenter] = new Vector3(
                0f, profile[ringCount - 1].Y, profile[ringCount - 1].CenterZ);
            uvs[bottomCenter] = new Vector2(0.5f, 0f);
            uvs[topCenter] = new Vector2(0.5f, 1f);

            int bottomRing = 0;
            int topRing = (ringCount - 1) * segments;
            for (int segment = 0; segment < segments; segment++)
            {
                int next = (segment + 1) % segments;
                triangles[triangle++] = bottomCenter;
                triangles[triangle++] = bottomRing + segment;
                triangles[triangle++] = bottomRing + next;

                triangles[triangle++] = topCenter;
                triangles[triangle++] = topRing + next;
                triangles[triangle++] = topRing + segment;
            }

            Mesh mesh = new Mesh();
            mesh.name = "TF3D " + meshName + " loft";
            mesh.vertices = vertices;
            mesh.uv = uvs;
            mesh.triangles = triangles;
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            if (mesh.vertexCount < 32 || mesh.triangles.Length < 96 ||
                mesh.normals == null || mesh.normals.Length != mesh.vertexCount ||
                mesh.bounds.size.sqrMagnitude < 0.001f)
            {
                throw new System.InvalidOperationException(
                    "Anatomical footballer mesh validation failed: " + meshName + ".");
            }

            Debug.Log("[TF3D][MODEL] Built shared smooth mesh " + mesh.name +
                " (" + mesh.vertexCount + " vertices).");
            return mesh;
        }

        private void ValidateFootballerVisualModel(Transform modelRoot)
        {
            if (modelRoot == null)
                throw new System.ArgumentNullException("modelRoot");

            Transform body = modelRoot.Find("Upper Body Lean Pivot/Shirt and Torso");
            Transform leftThigh = modelRoot.Find("Left Hip Pivot/Left Thigh");
            Transform rightThigh = modelRoot.Find("Right Hip Pivot/Right Thigh");
            Transform leftLowerLeg = modelRoot.Find("Left Hip Pivot/Left Knee Pivot/Left Lower Leg");
            Transform rightLowerLeg = modelRoot.Find("Right Hip Pivot/Right Knee Pivot/Right Lower Leg");

            Transform headRig = modelRoot.Find(
                "Upper Body Lean Pivot/Head Pivot/Head");
            Transform faceDetails = modelRoot.Find(
                "Upper Body Lean Pivot/Head Pivot/Face Details/Left Eye White");
            Transform jerseyNumbers = modelRoot.Find(
                "Upper Body Lean Pivot/Jersey Numbers");
            Transform collar = modelRoot.Find(
                "Upper Body Lean Pivot/Jersey Collar Trim");
            Transform kitAccentMesh = modelRoot.Find(
                "Upper Body Lean Pivot/Kit Accent Mesh");
            Transform eyePupilMesh = modelRoot.Find(
                "Upper Body Lean Pivot/Head Pivot/Face Details/Eye Pupil Mesh");
            Transform bootDetailMesh = modelRoot.Find("Boot Detail Mesh");
            Transform leftSockStripe = modelRoot.Find(
                "Left Hip Pivot/Left Knee Pivot/Left Sock White Stripe 0");
            Transform rightSockStripe = modelRoot.Find(
                "Right Hip Pivot/Right Knee Pivot/Right Sock White Stripe 0");

            if (body == null || leftThigh == null || rightThigh == null ||
                leftLowerLeg == null || rightLowerLeg == null ||
                headRig == null || faceDetails == null ||
                jerseyNumbers == null || collar == null ||
                kitAccentMesh == null || eyePupilMesh == null || bootDetailMesh == null ||
                kitAccentMesh.GetComponent<MeshFilter>() == null ||
                eyePupilMesh.GetComponent<MeshFilter>() == null ||
                bootDetailMesh.GetComponent<MeshFilter>() == null ||
                leftSockStripe == null || rightSockStripe == null ||
                jerseyNumbers.GetComponent<MeshFilter>() == null ||
                jerseyNumbers.GetComponent<MeshFilter>().sharedMesh == null ||
                body.GetComponent<MeshFilter>() == null ||
                body.GetComponent<MeshRenderer>() == null ||
                body.GetComponent<MeshFilter>().sharedMesh == null)
            {
                throw new System.InvalidOperationException(
                    "Footballer anatomical body or articulated leg meshes are missing.");
            }

            Mesh torsoMesh = body.GetComponent<MeshFilter>().sharedMesh;
            if (torsoMesh.bounds.size.x < 0.565f ||
                torsoMesh.bounds.size.y < 0.80f ||
                torsoMesh.bounds.size.z < 0.355f)
            {
                throw new System.InvalidOperationException(
                    "Footballer torso profile is too narrow, short or shallow for the broadcast model.");
            }

            MeshRenderer[] renderers = modelRoot.GetComponentsInChildren<MeshRenderer>();
            if (renderers.Length < 18 || footballerMeshCache.Count < 8)
            {
                throw new System.InvalidOperationException(
                    "Footballer visual mesh set is incomplete: renderers=" +
                    renderers.Length + ", sharedMeshes=" + footballerMeshCache.Count + ".");
            }

            // The visual primitives are collider-free after Unity's deferred
            // Destroy pass; gameplay collision remains on the separate root capsule.

            if (!buildingBenchRosters)
                anatomicalFootballerModelsBuilt++;
            Debug.Log("[TF3D][MODEL] Anatomical player visual passed: " +
                renderers.Length + " visual parts and " + footballerMeshCache.Count +
                " shared mesh shapes. Validated " + anatomicalFootballerModelsBuilt +
                "/22 models so far. Gameplay root and colliders remain separate.");
        }

        private void BuildBall()
        {
            // The physics root stays at regulation scale. Only the visual child
            // inherits the screen-space footballer scale; the collider never grows.
            GameObject ballObject = new GameObject("Match Ball Physics Root");
            ballObject.transform.position = new Vector3(0f, BallRadius, -5f);
            ball = ballObject.transform;

            SphereCollider sphere = ballObject.AddComponent<SphereCollider>();
            sphere.radius = BallRadius;
            sphere.sharedMaterial = ballPhysicsMaterial;

            ballBody = ballObject.AddComponent<Rigidbody>();
            ballBody.mass = 0.43f;
            ballBody.linearDamping = 0.015f;
            ballBody.angularDamping = 0.025f;
            ballBody.useGravity = false;
            ballBody.isKinematic = true;
            ballBody.interpolation = RigidbodyInterpolation.Interpolate;
            ballBody.collisionDetectionMode = CollisionDetectionMode.ContinuousDynamic;
            ballBody.solverIterations = 10;
            ballBody.solverVelocityIterations = 4;
            // A rolling football can exceed Unity's default 7 rad/s angular cap.
            ballBody.maxAngularVelocity = 120f;

            ballObject.AddComponent<PrototypeBallCollisionRelay>().Initialize(this);

            // The visual is a world-space follower, not a child of the physical
            // Rigidbody. This prevents the enlarged render ball's ground offset from
            // rotating around the physical centre and keeps it aligned during shots.
            GameObject visualRootObject = new GameObject("Match Ball Visual Root");
            visualRootObject.transform.position = ball.position;
            visualRootObject.transform.rotation = Quaternion.identity;
            visualRootObject.transform.localScale = Vector3.one;
            ballVisualRoot = visualRootObject.transform;
            ballVisualRoot.localScale = Vector3.one * ballVisualDiameter;
            previousBallVisualPosition = ball.position;
            hasPreviousBallVisualPosition = true;

            MakePrimitive(PrimitiveType.Sphere, "Match Ball Visual",
                ballVisualRoot.position, Vector3.one, ballMaterial, ballVisualRoot);

            Material spotMaterial = MakeMaterial(new Color(0.025f, 0.032f, 0.048f));
            BuildFootballPanelMesh(ballVisualRoot, spotMaterial);
            Renderer[] ballRenderers = ballVisualRoot.GetComponentsInChildren<Renderer>(true);
            for (int i = 0; i < ballRenderers.Length; i++)
            {
                if (ballRenderers[i] == null)
                    continue;
                ballRenderers[i].shadowCastingMode =
                    UnityEngine.Rendering.ShadowCastingMode.On;
                ballRenderers[i].receiveShadows = true;
            }

            Debug.Log("[TF3D][BALL] Physical and visible diameter=0.22m. Fixed world-space rendering is independent of player screen compensation; ball follows physical Rigidbody and rolls independently.");
        }

        private void BuildFootballPanelMesh(Transform visualParent, Material panelMaterial)
        {
            if (visualParent == null || panelMaterial == null)
                throw new System.ArgumentNullException("Football panel parent/material");

            // Twelve raised pentagonal panels emulate a classic match ball. They are
            // combined into one mesh and sit just above the sphere surface so the
            // pattern remains visible at broadcast distance.
            const float panelSurfaceRadius = 0.507f;
            const float panelAngularRadius = 0.315f;
            const int panelSides = 5;
            float golden = (1f + Mathf.Sqrt(5f)) * 0.5f;

            Vector3[] directions =
            {
                new Vector3(0f, 1f, golden), new Vector3(0f, -1f, golden),
                new Vector3(0f, 1f, -golden), new Vector3(0f, -1f, -golden),
                new Vector3(1f, golden, 0f), new Vector3(-1f, golden, 0f),
                new Vector3(1f, -golden, 0f), new Vector3(-1f, -golden, 0f),
                new Vector3(golden, 0f, 1f), new Vector3(-golden, 0f, 1f),
                new Vector3(golden, 0f, -1f), new Vector3(-golden, 0f, -1f)
            };

            List<Vector3> vertices = new List<Vector3>(directions.Length * (panelSides + 1));
            List<int> triangles = new List<int>(directions.Length * panelSides * 3);
            for (int panel = 0; panel < directions.Length; panel++)
            {
                Vector3 normal = directions[panel].normalized;
                Vector3 reference = Mathf.Abs(Vector3.Dot(normal, Vector3.up)) > 0.92f
                    ? Vector3.forward : Vector3.up;
                Vector3 tangent = Vector3.Cross(reference, normal).normalized;
                Vector3 bitangent = Vector3.Cross(normal, tangent).normalized;

                int first = vertices.Count;
                vertices.Add(normal * (panelSurfaceRadius + 0.0015f));
                for (int vertex = 0; vertex < panelSides; vertex++)
                {
                    float angle = (vertex / (float)panelSides) * Mathf.PI * 2f;
                    Vector3 around = tangent * Mathf.Cos(angle) + bitangent * Mathf.Sin(angle);
                    Vector3 panelDirection =
                        (normal * Mathf.Cos(panelAngularRadius) +
                         around * Mathf.Sin(panelAngularRadius)).normalized;
                    vertices.Add(panelDirection * (panelSurfaceRadius + 0.0015f));
                }

                for (int vertex = 0; vertex < panelSides; vertex++)
                {
                    triangles.Add(first);
                    triangles.Add(first + 1 + vertex);
                    triangles.Add(first + 1 + ((vertex + 1) % panelSides));
                }
            }

            Mesh mesh = new Mesh();
            mesh.name = "Classic Football Pentagonal Panels";
            mesh.SetVertices(vertices);
            mesh.SetTriangles(triangles, 0);
            mesh.RecalculateNormals();
            mesh.RecalculateBounds();

            GameObject pattern = new GameObject("Ball Pentagonal Panel Mesh");
            pattern.transform.SetParent(visualParent, false);
            pattern.transform.localPosition = Vector3.zero;
            pattern.transform.localRotation = Quaternion.identity;
            pattern.transform.localScale = Vector3.one;
            MeshFilter filter = pattern.AddComponent<MeshFilter>();
            filter.sharedMesh = mesh;
            MeshRenderer renderer = pattern.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = panelMaterial;
            renderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            renderer.lightProbeUsage = UnityEngine.Rendering.LightProbeUsage.Off;
            renderer.reflectionProbeUsage = UnityEngine.Rendering.ReflectionProbeUsage.Off;
            mesh.UploadMeshData(true);
        }

        private void ValidateBallVisualPhysicsSeparation()
        {
            if (ball == null || ballBody == null || ballVisualRoot == null ||
                ballVisualRoot == ball || ballVisualRoot.parent != null)
                throw new System.InvalidOperationException(
                    "Ball requires an independent world-space visual follower and physical root.");

            SphereCollider collider = ball.GetComponent<SphereCollider>();
            Transform visibleSphere = ballVisualRoot.Find("Match Ball Visual");
            Transform visiblePanels = ballVisualRoot.Find("Ball Pentagonal Panel Mesh");
            if (collider == null || Mathf.Abs(collider.radius - BallRadius) > 0.0001f ||
                ball.lossyScale != Vector3.one || visibleSphere == null ||
                visibleSphere.localScale != Vector3.one ||
                Mathf.Abs(ballVisualDiameter - BallVisualDiameter) > 0.0001f ||
                Mathf.Abs(ballVisualRoot.localScale.x - ballVisualDiameter) > 0.0001f ||
                Vector3.Distance(visibleSphere.position, ballVisualRoot.position) > 0.01f ||
                visiblePanels == null || visiblePanels.GetComponent<MeshRenderer>() == null ||
                !hasPreviousBallVisualPosition)
                throw new System.InvalidOperationException(
                    "Ball visual follower, visible panel mesh or physical 0.11m radius is invalid.");

            Debug.Log("[TF3D][BALL] Visual/physics separation passed: physics diameter=" +
                (BallRadius * 2f).ToString("0.00") + "m; visible world diameter=" +
                ballVisualDiameter.ToString("0.000") +
                "m; render is 25% larger, collider radius and ball flight remain regulation-sized.");
        }

        private void ValidateBallPhysicsConfiguration()
        {
            SphereCollider sphere = ball != null
                ? ball.GetComponent<SphereCollider>() : null;
            if (ballBody == null || sphere == null ||
                Mathf.Abs(ballBody.mass - 0.43f) > 0.001f ||
                Mathf.Abs(sphere.radius - BallRadius) > 0.0001f ||
                ballBody.collisionDetectionMode != CollisionDetectionMode.ContinuousDynamic ||
                ballBody.interpolation != RigidbodyInterpolation.Interpolate ||
                ballBody.maxAngularVelocity < 100f ||
                ballBody.solverIterations < 10 ||
                ballBody.solverVelocityIterations < 4)
                throw new System.InvalidOperationException(
                    "Ball physics calibration failed: mass, radius, CCD, interpolation or solver settings are invalid.");

            if (Mathf.Abs(Physics.gravity.y + 9.81f) > 0.01f ||
                Mathf.Abs(Physics.gravity.x) > 0.001f ||
                Mathf.Abs(Physics.gravity.z) > 0.001f)
                throw new System.InvalidOperationException(
                    "Live ball gravity must remain calibrated to 9.81m/s^2 vertically.");

            if (Time.fixedDeltaTime < 0.015f || Time.fixedDeltaTime > 0.025f)
                throw new System.InvalidOperationException(
                    "Physics timestep must remain between 0.015 and 0.025 game seconds for the mobile match profile.");

            Vector3 testStart = new Vector3(0f, BallRadius, 0f);
            Vector3 testTarget = new Vector3(4f, BallRadius, 24f);
            Vector3 testLaunch = SolveBallLaunchVelocity(
                testStart, testTarget, 0.90f, 45f);
            Vector3 testResult = PredictBallPositionForLaunch(
                testStart, testLaunch, 0.90f);
            float trajectoryError = Vector3.Distance(testResult, testTarget);
            if (trajectoryError > 0.45f)
                throw new System.InvalidOperationException(
                    "Drag-aware ball launch solver calibration failed: error=" +
                    trajectoryError.ToString("0.00") + "m.");

            Debug.Log("[TF3D][PHYSICS-CAL] Ball mass=0.43kg, radius=0.11m, " +
                "continuous-dynamic CCD, rolling spin cap=" +
                ballBody.maxAngularVelocity.ToString("0") + "rad/s, " +
                "solver=" + ballBody.solverIterations + "/" +
                ballBody.solverVelocityIterations + ", fixed step=" +
                Time.fixedDeltaTime.ToString("0.000") + "s, " +
                "drag-aware launch solver error=" +
                trajectoryError.ToString("0.000") + "m. Drag/Magnus active only while dynamic.");
        }

        private void ValidatePlayerPhysicsConfiguration()
        {
            int validated = ValidatePlayerPhysicsTeam(homeTeam, "HOME") +
                ValidatePlayerPhysicsTeam(awayTeam, "AWAY");
            if (validated != 22)
                throw new System.InvalidOperationException(
                    "3D physics validation expected 22 dynamic footballers; validated=" +
                    validated + ".");

            if (Mathf.Abs(Physics.gravity.x) > 0.001f ||
                Mathf.Abs(Physics.gravity.y + 9.81f) > 0.01f ||
                Mathf.Abs(Physics.gravity.z) > 0.001f ||
                Physics.defaultSolverIterations < 6 ||
                Physics.defaultSolverVelocityIterations < 2 ||
                Physics.defaultContactOffset > 0.015f)
                throw new System.InvalidOperationException(
                    "Android physics world calibration is outside the validated profile.");

            Debug.Log("[TF3D][PHYSICS-CAL] Player bodies validated: " +
                validated + "/22 dynamic Rigidbody + real-scale capsules; " +
                "global solver=6/2, per-player=4/1, contactOffset=" +
                Physics.defaultContactOffset.ToString("0.000") +
                "m, gravity=" + Physics.gravity + ".");
        }

        private int ValidatePlayerPhysicsTeam(
            List<PrototypeFootballerAgent> team, string side)
        {
            if (team == null || team.Count != 11)
                throw new System.InvalidOperationException(
                    side + " team is incomplete during physics validation.");

            int validated = 0;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent agent = team[i];
                Rigidbody body = agent != null
                    ? agent.GetComponent<Rigidbody>() : null;
                CapsuleCollider capsule = agent != null
                    ? agent.GetComponent<CapsuleCollider>() : null;
                float expectedRadius = agent != null &&
                    agent.Role == PrototypePlayerRole.Goalkeeper
                        ? 0.39f : 0.34f;
                PhysicsMaterial expectedMaterial = agent != null &&
                    agent.Role == PrototypePlayerRole.Goalkeeper
                        ? goalkeeperPhysicsMaterial : playerPhysicsMaterial;

                if (agent == null || body == null || capsule == null ||
                    body.isKinematic || body.useGravity ||
                    Mathf.Abs(body.mass - agent.PhysicsMass) > 0.05f ||
                    body.constraints != (RigidbodyConstraints.FreezePositionY |
                        RigidbodyConstraints.FreezeRotation) ||
                    body.interpolation != RigidbodyInterpolation.Interpolate ||
                    body.collisionDetectionMode !=
                        CollisionDetectionMode.ContinuousSpeculative ||
                    body.solverIterations < 4 ||
                    body.solverVelocityIterations < 1 ||
                    Mathf.Abs(body.linearDamping - 0.12f) > 0.01f ||
                    capsule.isTrigger || capsule.direction != 1 ||
                    Mathf.Abs(capsule.height - 1.88f) > 0.01f ||
                    Mathf.Abs(capsule.radius - expectedRadius) > 0.01f ||
                    capsule.sharedMaterial != expectedMaterial ||
                    !agent.HasCompleteMovementRig)
                {
                    throw new System.InvalidOperationException(
                        side + " player #" + (agent != null
                            ? agent.ShirtNumber.ToString() : "UNKNOWN") +
                        " failed Rigidbody/capsule/foot-rig calibration.");
                }

                validated++;
            }

            return validated;
        }

        private void LateUpdate()
        {
            if (ball == null || ballVisualRoot == null)
                return;

            Vector3 currentPosition = ball.position;
            ballVisualRoot.position = currentPosition +
                Vector3.up * Mathf.Max(0f, ballVisualDiameter * 0.5f - BallRadius);

            // During a physical shot, copy the Rigidbody's actual orientation.
            // While the ball is attached to a player, rotate the graphic from travelled
            // distance so the black panels visibly roll instead of staying static.
            if (ballBody != null && !ballBody.isKinematic)
            {
                ballVisualRoot.rotation = ball.rotation;
            }
            else
            {
                ballVisualRoot.rotation = ball.rotation;
                if (hasPreviousBallVisualPosition && ballOwner != null &&
                    !passInProgress && !shotInProgress && !looseBall)
                {
                    Vector3 displacement = currentPosition - previousBallVisualPosition;
                    displacement.y = 0f;
                    float distance = displacement.magnitude;
                    if (distance > 0.0001f && distance < 0.75f)
                    {
                        Vector3 rollAxis = Vector3.Cross(Vector3.up, displacement / distance);
                        float rollDegrees = distance /
                            Mathf.Max(0.08f, ballVisualDiameter * 0.5f) * Mathf.Rad2Deg;
                        ballVisualRoot.Rotate(rollAxis, rollDegrees, Space.World);
                    }
                }
            }

            previousBallVisualPosition = currentPosition;
            hasPreviousBallVisualPosition = true;
        }

        private void BuildLighting()
        {
            // One directional key light and a restrained ambient gradient give
            // procedural models real volume without adding expensive fill lights.
            GameObject sun = new GameObject("Stadium Key Light");
            Light directional = sun.AddComponent<Light>();
            directional.type = LightType.Directional;
            directional.intensity = 1.08f;
            directional.color = new Color(1.0f, 0.96f, 0.88f);
            directional.shadows = LightShadows.None;
            directional.shadowStrength = 0f;
            directional.shadowBias = 0.075f;
            directional.shadowNormalBias = 0.32f;
            directional.renderMode = LightRenderMode.ForcePixel;
            sun.transform.rotation = Quaternion.Euler(48f, -28f, 0f);

            Debug.Log("[TF3D][PERF] Mobile profile: targetFPS=30, playerSkinning=Bone2, " +
                "shadowMaps=off, shadowCasters=" + MobilePlayerShadowBudget + ".");

            // Disable the directional shadow-map pass on the GPU-bound Android
            // baseline. Trilight ambient lighting retains depth without rendering
            // shadow maps for players, pitch and stadium structures.
            QualitySettings.shadows = ShadowQuality.Disable;
            QualitySettings.shadowResolution = ShadowResolution.Low;
            QualitySettings.shadowProjection = ShadowProjection.StableFit;
            QualitySettings.shadowCascades = 0;
            QualitySettings.shadowDistance = MobileShadowDistance;

            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = new Color(0.53f, 0.61f, 0.72f);
            RenderSettings.ambientEquatorColor = new Color(0.40f, 0.46f, 0.40f);
            RenderSettings.ambientGroundColor = new Color(0.16f, 0.19f, 0.16f);
            RenderSettings.ambientIntensity = 0.92f;
            RenderSettings.reflectionIntensity = 0.18f;
        }

        private void BuildBroadcastCamera()
        {
            GameObject cameraObject = new GameObject("TV Broadcast Camera");
            Camera camera = cameraObject.AddComponent<Camera>();
            cameraObject.tag = "MainCamera";
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = new Color(0.035f, 0.045f, 0.060f);
            camera.cullingMask = ~0;
            camera.targetDisplay = 0;
            camera.rect = new Rect(0f, 0f, 1f, 1f);
            camera.depth = 0f;
            camera.useOcclusionCulling = false;
            camera.renderingPath = RenderingPath.Forward;
            camera.orthographic = false;
            camera.nearClipPlane = 0.1f;
            camera.farClipPlane = 400f;
            camera.allowHDR = false;
            camera.allowMSAA = false;
            camera.allowDynamicResolution = SystemInfo.supportsDynamicResolution;
            camera.enabled = true;

            broadcastCamera = cameraObject.transform;
            broadcastCameraComponent = camera;
            broadcastCameraZoom = 1f;
            broadcastCameraZoomVelocity = 0f;
            broadcastCameraAttackDirection = homePossession ? 1f : -1f;
            broadcastCameraAttackDirectionVelocity = 0f;
            broadcastCameraPanVelocity = 0f;
            broadcastCameraFocusX = 0f;
            broadcastCameraFocusXVelocity = 0f;

            float initialBallZ = ball != null ? ball.position.z : 0f;
            float initialGoalZ = broadcastCameraAttackDirection * GoalLineZ;
            broadcastCameraPanZ = Mathf.Clamp(
                Mathf.Lerp(initialBallZ, initialGoalZ, BroadcastCameraGoalFocusFactor),
                -BroadcastCameraMaxPanZ,
                BroadcastCameraMaxPanZ);

            broadcastCamera.position = new Vector3(
                BroadcastCameraWideBaseX,
                BroadcastCameraWideBaseY,
                broadcastCameraPanZ -
                    broadcastCameraAttackDirection * BroadcastCameraWideLookAheadMeters);
            broadcastCamera.LookAt(new Vector3(
                0f,
                0f,
                broadcastCameraPanZ));

            ApplyBroadcastCameraFraming();
            cameraObject.AddComponent<AudioListener>();
            RenderSettings.skybox = null;
            camera.backgroundColor = new Color(0.015f, 0.025f, 0.045f);
        }

        private void ApplyMobileRenderScale()
        {
            if (broadcastCameraComponent == null)
                return;

            bool supported = SystemInfo.supportsDynamicResolution;
            broadcastCameraComponent.allowDynamicResolution = supported;
            if (supported)
            {
                ReleaseMobileMatchRenderTexture();
                ScalableBufferManager.ResizeBuffers(
                    MobileRenderScale, MobileRenderScale);
            }
            else
            {
                // Android dynamic resolution is Vulkan-only. This prototype keeps
                // its Mali-compatible GLES3 profile, so render the 3D scene into
                // a smaller texture and upscale it before the native-resolution HUD.
                EnsureMobileMatchRenderTexture();
            }

            string renderPath = supported ? "dynamic" :
                (mobileMatchRenderTexture != null ? "manual-render-texture" : "native-fallback");
            Debug.Log("[TF3D][PERF] Mobile render path=" + renderPath +
                ", scale=" + MobileRenderScale.ToString("0.00") +
                ", dynamicResolutionSupported=" + supported +
                ", targetFPS=30, HUD=native-resolution, player solver=4/1, ball solver=10/4.");
        }

        private void EnsureMobileMatchRenderTexture()
        {
            if (broadcastCameraComponent == null || SystemInfo.supportsDynamicResolution)
                return;

            int screenWidth = Mathf.Max(1, Screen.width);
            int screenHeight = Mathf.Max(1, Screen.height);
            bool screenSizeChanged =
                screenWidth != mobileMatchRenderTextureScreenWidth ||
                screenHeight != mobileMatchRenderTextureScreenHeight;

            if (mobileMatchRenderTexture != null && !screenSizeChanged &&
                mobileMatchRenderTexture.IsCreated())
                return;
            if (mobileMatchRenderTextureCreationFailed && !screenSizeChanged)
                return;

            ReleaseMobileMatchRenderTexture();
            mobileMatchRenderTextureScreenWidth = screenWidth;
            mobileMatchRenderTextureScreenHeight = screenHeight;
            mobileMatchRenderTextureCreationFailed = false;

            int renderWidth = Mathf.Max(1,
                Mathf.RoundToInt(screenWidth * MobileRenderScale));
            int renderHeight = Mathf.Max(1,
                Mathf.RoundToInt(screenHeight * MobileRenderScale));
            RenderTexture candidate = new RenderTexture(
                renderWidth, renderHeight, 24, RenderTextureFormat.Default);
            candidate.name = "TF3D Mobile Match Render 0.70x";
            candidate.filterMode = FilterMode.Bilinear;
            candidate.wrapMode = TextureWrapMode.Clamp;
            candidate.useMipMap = false;
            candidate.autoGenerateMips = false;
            candidate.antiAliasing = 1;

            if (!candidate.Create())
            {
                candidate.Release();
                Destroy(candidate);
                mobileMatchRenderTextureCreationFailed = true;
                broadcastCameraComponent.targetTexture = null;
                Debug.LogWarning("[TF3D][PERF] Reduced-resolution RenderTexture could not be created; " +
                    "falling back to native-resolution camera rendering.");
                return;
            }

            mobileMatchRenderTexture = candidate;
            broadcastCameraComponent.allowDynamicResolution = false;
            broadcastCameraComponent.targetTexture = mobileMatchRenderTexture;
            ApplyBroadcastCameraFraming();
            Debug.Log("[TF3D][PERF] Manual GLES3 RenderTexture active: " +
                renderWidth + "x" + renderHeight + " from " +
                screenWidth + "x" + screenHeight + ".");
        }

        private void ReleaseMobileMatchRenderTexture()
        {
            RenderTexture current = mobileMatchRenderTexture;
            if (broadcastCameraComponent != null &&
                broadcastCameraComponent.targetTexture == current)
                broadcastCameraComponent.targetTexture = null;

            mobileMatchRenderTexture = null;
            if (current != null)
            {
                current.Release();
                Destroy(current);
            }
        }

        private void ApplyBroadcastCameraFraming()
        {
            if (broadcastCameraComponent == null || broadcastCamera == null)
                return;

            // Convert an authored horizontal TV lens into Unity's vertical FOV.
            // The camera tightens near the attacking penalty area and widens in midfield.
            float horizontalFieldOfView = Mathf.Lerp(
                BroadcastCameraTightHorizontalFov,
                BroadcastCameraWideHorizontalFov,
                Mathf.Clamp01(broadcastCameraZoom));
            float aspect = Mathf.Max(0.1f, broadcastCameraComponent.aspect);
            float halfHorizontalFov = horizontalFieldOfView * 0.5f * Mathf.Deg2Rad;
            float verticalFieldOfView = 2f *
                Mathf.Atan(Mathf.Tan(halfHorizontalFov) / aspect) * Mathf.Rad2Deg;

            broadcastCameraComponent.fieldOfView = verticalFieldOfView;
            lastBroadcastAspect = aspect;
            lastBroadcastZoom = broadcastCameraZoom;
        }

        private void ValidatePlayerModels()
        {
            if (homeTeam.Count != 11 || awayTeam.Count != 11)
                throw new System.InvalidOperationException(
                    "Player validation requires HOME 11 and AWAY 11; found " +
                    homeTeam.Count + " and " + awayTeam.Count + ".");

            List<Vector3> occupiedStartPositions = new List<Vector3>(22);
            ValidateTeamModels(homeTeam, "HOME", occupiedStartPositions);
            ValidateTeamModels(awayTeam, "AWAY", occupiedStartPositions);

            Debug.Log("[TF3D][VALIDATION] 22 active players, 22 visual roots, 22 dynamic " +
                "Rigidbody bodies, 22 CapsuleColliders, 22 active Humanoid locomotion Animators " +
                "and 22 unique starting positions verified.");
            Debug.Log("[TF3D][PHYSICS] 22 articulated movement rigs verified: individual acceleration, pace, agility, balance, strength and stamina; distance-driven foot planting, two-bone knee/ankle IK and upper-body lean.");
            Debug.Log("[TF3D][PHYSICS] Player motor=mass-sensitive force in FixedUpdate; " +
                "body collision=ContinuousSpeculative; per-player solver=4/1; visuals use an independent child transform.");
            Debug.Log("[TF3D][ANDROID-CAL] 22 player Rigidbody bodies use per-body solver settings; " +
                "ball uses ContinuousDynamic CCD and higher angular resolution; fixed timestep=" +
                Time.fixedDeltaTime.ToString("0.000") + "s; device=" +
                SystemInfo.processorCount + " CPU cores / " +
                SystemInfo.systemMemorySize + "MB RAM.");
        }

        private void ValidateTeamModels(List<PrototypeFootballerAgent> team,
            string teamName, List<Vector3> occupiedStartPositions)
        {
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || !player.gameObject.activeInHierarchy)
                    throw new System.InvalidOperationException(
                        teamName + " player " + (i + 1) + " is missing or inactive.");

                if (!player.HybridLocomotionEnabled)
                    throw new System.InvalidOperationException(
                        teamName + " player #" + player.ShirtNumber +
                        " has no active Humanoid locomotion Animator; refusing procedural-only match startup.");

                Transform visualRoot = player.transform.Find("Player Visual Model");
                if (visualRoot == null || !visualRoot.gameObject.activeInHierarchy)
                    throw new System.InvalidOperationException(
                        teamName + " player " + player.ShirtNumber + " has no active visual root.");

                Rigidbody playerBody = player.GetComponent<Rigidbody>();
                CapsuleCollider playerCapsule = player.GetComponent<CapsuleCollider>();
                RigidbodyConstraints requiredConstraints =
                    RigidbodyConstraints.FreezePositionY |
                    RigidbodyConstraints.FreezeRotation;
                if (playerBody == null || playerBody.isKinematic || playerBody.useGravity ||
                    playerBody.interpolation != RigidbodyInterpolation.Interpolate ||
                    playerBody.collisionDetectionMode != CollisionDetectionMode.ContinuousSpeculative ||
                     playerBody.solverIterations < 4 ||
                     playerBody.solverVelocityIterations < 1 ||
                    (playerBody.constraints & requiredConstraints) != requiredConstraints)
                {
                    throw new System.InvalidOperationException(
                        teamName + " player " + player.ShirtNumber +
                        " has invalid dynamic Rigidbody settings.");
                }
                if (playerCapsule == null || playerCapsule.isTrigger ||
                    playerCapsule.height < 1.70f || playerCapsule.height > 2.05f ||
                    playerCapsule.radius < 0.28f || playerCapsule.radius > 0.42f)
                {
                    throw new System.InvalidOperationException(
                        teamName + " player " + player.ShirtNumber +
                        " has an invalid real-scale CapsuleCollider.");
                }

                if (!player.HasCompleteMovementRig ||
                    player.AccelerationRating < 1f || player.AccelerationRating > 100f ||
                    player.PaceRating < 1f || player.PaceRating > 100f ||
                    player.AgilityRating < 1f || player.AgilityRating > 100f ||
                    player.BalanceRating < 1f || player.BalanceRating > 100f ||
                    player.StrengthRating < 1f || player.StrengthRating > 100f ||
                    player.StaminaRating < 1f || player.StaminaRating > 100f ||
                    player.FirstTouchRating < 25f || player.FirstTouchRating > 98f)
                {
                    throw new System.InvalidOperationException(
                        teamName + " player " + player.ShirtNumber +
                        " has an incomplete articulated rig or invalid movement attributes.");
                }

                bool hasEnabledRenderer = false;
                Renderer[] renderers = player.GetComponentsInChildren<Renderer>(true);
                for (int rendererIndex = 0; rendererIndex < renderers.Length; rendererIndex++)
                {
                    Renderer renderer = renderers[rendererIndex];
                    if (renderer == null)
                        continue;

                    if (!renderer.transform.IsChildOf(visualRoot))
                        throw new System.InvalidOperationException(
                            teamName + " player " + player.ShirtNumber +
                            " has a renderer outside Player Visual Model: " + renderer.name);

                    if (renderer.enabled && renderer.gameObject.activeInHierarchy)
                        hasEnabledRenderer = true;
                }

                if (!hasEnabledRenderer)
                    throw new System.InvalidOperationException(
                        teamName + " player " + player.ShirtNumber +
                        " has no enabled model renderer.");

                Vector3 startPosition = player.transform.position;
                for (int positionIndex = 0; positionIndex < occupiedStartPositions.Count; positionIndex++)
                {
                    if (Vector3.Distance(startPosition, occupiedStartPositions[positionIndex]) < 0.5f)
                        throw new System.InvalidOperationException(
                            teamName + " player " + player.ShirtNumber +
                            " shares a starting position with another player.");
                }
                occupiedStartPositions.Add(startPosition);
            }
        }

        private void ApplyUniformPlayerVisualScale()
        {
            if (broadcastCameraComponent == null)
                throw new System.InvalidOperationException(
                    "The broadcast camera must exist before player visual scale calibration.");

            PrototypeFootballerAgent referencePlayer = null;
            float nearestCentreDistance = float.MaxValue;
            SelectScaleReference(homeTeam, ref referencePlayer, ref nearestCentreDistance);
            SelectScaleReference(awayTeam, ref referencePlayer, ref nearestCentreDistance);

            if (referencePlayer == null)
                throw new System.InvalidOperationException(
                    "Cannot calibrate player visuals: no active reference player was found.");

            // BuildTeams creates all visual roots at unit scale. Measure the player
            // closest to the pitch centre, then apply one identical scale to all 22.
            float referencePixelHeight =
                referencePlayer.GetProjectedHeightPixels(broadcastCameraComponent);
            if (referencePixelHeight <= 0.1f ||
                float.IsNaN(referencePixelHeight) || float.IsInfinity(referencePixelHeight))
                throw new System.InvalidOperationException(
                    "Central-pitch player screen-height calibration is invalid: " +
                    referencePixelHeight);

            // The supplied landscape gameplay capture is 1280x590. A 44px
            // player in that capture is 7.46% of its height. Use a screen fraction
            // so native Android render resolutions and downscaled recordings agree.
            // This establishes one shared baseline; a separate visual-only pass below
            // gently compensates distant silhouettes without scaling physics roots.
            float targetPlayerHeightPixels = Mathf.Max(1f, Screen.height) *
                PrototypeFootballerAgent.TargetPlayerHeightScreenFraction;
            sharedPlayerVisualScale = Mathf.Clamp(
                targetPlayerHeightPixels / referencePixelHeight,
                PrototypeFootballerAgent.MinPlayerVisualScale,
                PrototypeFootballerAgent.MaxPlayerVisualScale);

            int scaledPlayers = 0;
            ApplyUniformVisualScale(homeTeam, sharedPlayerVisualScale, ref scaledPlayers);
            ApplyUniformVisualScale(awayTeam, sharedPlayerVisualScale, ref scaledPlayers);
            if (scaledPlayers != 22)
                throw new System.InvalidOperationException(
                    "Uniform visual scale must be applied to 22 active players; applied " +
                    scaledPlayers + ".");

            float calibratedPlayerHeightPixels =
                referencePlayer.GetProjectedHeightPixels(broadcastCameraComponent);
            if (calibratedPlayerHeightPixels <= 0f ||
                Mathf.Abs(calibratedPlayerHeightPixels - targetPlayerHeightPixels) > 0.75f)
                throw new System.InvalidOperationException(
                    "The 44px player visual target was not reached; calibrated height=" +
                    calibratedPlayerHeightPixels.ToString("F1") + "px.");

            Debug.Log("[TF3D][SCALE] Shared baseline visual scale=" +
                sharedPlayerVisualScale.ToString("F3") + " applied to " + scaledPlayers +
                " players; reference=" + (referencePlayer.IsHome ? "HOME" : "AWAY") +
                "#" + referencePlayer.ShirtNumber.ToString("00") +
                ", calibrated height=" + calibratedPlayerHeightPixels.ToString("F1") +
                "px, target=" + targetPlayerHeightPixels.ToString("0") +
                "px. Far-player visual-only compensation is capped at +40%; " +
                "Rigidbody and CapsuleCollider dimensions remain unchanged.");
        }

        private void UpdateMobilePlayerShadowBudget()
        {
            if (ball == null ||
                Time.unscaledTime < nextMobileShadowBudgetUpdate)
                return;

            nextMobileShadowBudgetUpdate =
                Time.unscaledTime + MobileShadowBudgetInterval;

            int playerCount = Mathf.Min(
                mobileShadowBudgetPlayers.Count,
                mobileShadowBudgetRenderers.Count);
            if (playerCount == 0)
                return;

            Vector3 focus = ballBody != null ? ballBody.position : ball.position;
            for (int slot = 0; slot < MobilePlayerShadowBudget; slot++)
            {
                mobileShadowTopPlayerIndices[slot] = -1;
                mobileShadowTopPlayerDistances[slot] = float.MaxValue;
            }

            // The baseline mobile profile keeps every skinned shadow caster off.
            // This pass still chooses one- or two-bone skinning by ball distance.
            for (int playerIndex = 0; playerIndex < playerCount; playerIndex++)
            {
                PrototypeFootballerAgent player = mobileShadowBudgetPlayers[playerIndex];
                SkinnedMeshRenderer renderer = mobileShadowBudgetRenderers[playerIndex];
                if (player == null || renderer == null ||
                    !player.gameObject.activeInHierarchy)
                    continue;

                float distanceSquared =
                    (player.transform.position - focus).sqrMagnitude;
                for (int slot = 0; slot < MobilePlayerShadowBudget; slot++)
                {
                    if (distanceSquared >= mobileShadowTopPlayerDistances[slot])
                        continue;

                    for (int shift = MobilePlayerShadowBudget - 1;
                        shift > slot; shift--)
                    {
                        mobileShadowTopPlayerDistances[shift] =
                            mobileShadowTopPlayerDistances[shift - 1];
                        mobileShadowTopPlayerIndices[shift] =
                            mobileShadowTopPlayerIndices[shift - 1];
                    }
                    mobileShadowTopPlayerDistances[slot] = distanceSquared;
                    mobileShadowTopPlayerIndices[slot] = playerIndex;
                    break;
                }
            }

            for (int playerIndex = 0; playerIndex < playerCount; playerIndex++)
            {
                SkinnedMeshRenderer renderer = mobileShadowBudgetRenderers[playerIndex];
                if (renderer == null)
                    continue;

                bool shouldCast = false;
                for (int slot = 0; slot < MobilePlayerShadowBudget; slot++)
                {
                    if (mobileShadowTopPlayerIndices[slot] == playerIndex)
                    {
                        shouldCast = true;
                        break;
                    }
                }

                UnityEngine.Rendering.ShadowCastingMode desiredMode = shouldCast
                    ? UnityEngine.Rendering.ShadowCastingMode.On
                    : UnityEngine.Rendering.ShadowCastingMode.Off;
                if (renderer.shadowCastingMode != desiredMode)
                    renderer.shadowCastingMode = desiredMode;

                PrototypeFootballerAgent player =
                    mobileShadowBudgetPlayers[playerIndex];
                Vector3 playerToBall = player != null
                    ? player.transform.position - focus
                    : Vector3.zero;
                playerToBall.y = 0f;
                bool needsFullDetail =
                    player != null &&
                    (playerToBall.sqrMagnitude <= MobileFullDetailAnimationRadiusSquared ||
                     player.RequiresFullDetailAnimation);
                SkinQuality desiredSkinQuality = needsFullDetail
                    ? SkinQuality.Bone2
                    : SkinQuality.Bone1;
                if (renderer.quality != desiredSkinQuality)
                    renderer.quality = desiredSkinQuality;
            }
        }

        private void ConfigureMobilePlayerAnimationLod()
        {
            if (ball == null)
            {
                Debug.LogWarning(
                    "[TF3D][LOD] Live match ball is unavailable; full-detail player animation remains enabled.");
                return;
            }

            int configuredPlayers = 0;
            for (int i = 0; i < mobileShadowBudgetPlayers.Count; i++)
            {
                PrototypeFootballerAgent player = mobileShadowBudgetPlayers[i];
                if (player == null)
                    continue;
                player.ConfigureMobileAnimationLod(ball);
                configuredPlayers++;
            }

            Debug.Log("[TF3D][LOD] Configured ball-relative visual animation LOD for " +
                configuredPlayers + " footballers. Full procedural IK radius=" +
                MobileFullDetailAnimationRadius.ToString("0") +
                "m; distant players retain Humanoid locomotion.");
        }

        private void UpdateFarPlayerVisualReadabilityScale()
        {
            if (broadcastCameraComponent == null || sharedPlayerVisualScale <= 0f ||
                Time.unscaledTime < nextFarPlayerVisualScaleUpdate)
                return;

            nextFarPlayerVisualScaleUpdate = Time.unscaledTime +
                FarPlayerVisualScaleIntervalSeconds;
            float targetHeightPixels = Mathf.Max(1f, Screen.height) * 0.054f;
            UpdateTeamFarPlayerVisualReadabilityScale(homeTeam, targetHeightPixels);
            UpdateTeamFarPlayerVisualReadabilityScale(awayTeam, targetHeightPixels);
        }

        private void UpdateTeamFarPlayerVisualReadabilityScale(
            List<PrototypeFootballerAgent> team, float targetHeightPixels)
        {
            if (team == null)
                return;

            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || !player.HasVisualModel)
                    continue;

                // Freeze screen-space resizing while a foot/body is actively
                // controlling the live ball. IK contact targets must not drift
                // because a TV-readability scale changed halfway through a touch.
                if (player.HasActiveBallContactAnimation)
                    continue;

                float desiredScale = sharedPlayerVisualScale;
                Vector3 viewportCenter = broadcastCameraComponent.WorldToViewportPoint(
                    player.transform.position + Vector3.up);
                bool relevantOnScreen = viewportCenter.z > broadcastCameraComponent.nearClipPlane &&
                    viewportCenter.x >= -0.10f && viewportCenter.x <= 1.10f &&
                    viewportCenter.y >= -0.10f && viewportCenter.y <= 1.10f;

                if (relevantOnScreen)
                {
                    float currentVisualScale = Mathf.Max(0.001f, player.VisualScale);
                    float currentProjectedHeight =
                        player.GetProjectedHeightPixels(broadcastCameraComponent);
                    float baselineProjectedHeight = currentProjectedHeight *
                        sharedPlayerVisualScale / currentVisualScale;

                    if (baselineProjectedHeight > 0.1f &&
                        baselineProjectedHeight < targetHeightPixels)
                    {
                        float compensation = Mathf.Clamp(
                            targetHeightPixels / baselineProjectedHeight,
                            1f, 1.40f);
                        desiredScale = Mathf.Min(
                            PrototypeFootballerAgent.MaxPlayerVisualScale,
                            sharedPlayerVisualScale * compensation);
                    }
                }

                float smoothedScale = Mathf.Lerp(
                    player.VisualScale, desiredScale, 0.32f);
                if (Mathf.Abs(smoothedScale - player.VisualScale) > 0.002f)
                    player.SetVisualScale(smoothedScale);
            }
        }

        private static void SelectScaleReference(
            List<PrototypeFootballerAgent> team,
            ref PrototypeFootballerAgent referencePlayer,
            ref float nearestCentreDistance)
        {
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || !player.HasVisualModel)
                    continue;

                Vector3 pitchPosition = player.transform.position;
                pitchPosition.y = 0f;
                float distance = pitchPosition.sqrMagnitude;
                if (distance < nearestCentreDistance)
                {
                    nearestCentreDistance = distance;
                    referencePlayer = player;
                }
            }
        }

        private static void ApplyUniformVisualScale(
            List<PrototypeFootballerAgent> team, float uniformScale, ref int scaledPlayers)
        {
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || !player.HasVisualModel)
                    throw new System.InvalidOperationException(
                        "All 22 footballers must have a visual model before scale calibration.");

                player.SetVisualScale(uniformScale);
                if (Mathf.Abs(player.VisualScale - uniformScale) > 0.001f)
                    throw new System.InvalidOperationException(
                        "Player " + player.ShirtNumber +
                        " did not retain the shared visual scale.");
                scaledPlayers++;
            }
        }

        private IEnumerator LogInitialPlayerVisibilityAfterScale()
        {
            // Let the individual visual scales settle before measuring the 22 silhouettes.
            yield return new WaitForSeconds(1f);
            CheckPlayerVisibility(true);
        }

        private void CheckPlayerVisibility(bool forceLog)
        {
            if (broadcastCameraComponent == null)
                return;

            Plane[] cameraPlanes = GeometryUtility.CalculateFrustumPlanes(broadcastCameraComponent);
            List<Rect> playerScreenRects = new List<Rect>(22);
            List<string> playerDetails = new List<string>(22);
            int activePlayers = 0;
            int modelsWithRenderers = 0;
            int playersInsideFrustum = 0;
            int playersFullyOnScreen = 0;
            int playersBelowReadableHeight = 0;
            int playersWithoutVisibleRenderer = 0;
            int playersMissingVisualRoot = 0;
            float minimumPlayerPixelHeight = float.MaxValue;
            float maximumPlayerPixelHeight = 0f;

            AccumulatePlayerVisibility(homeTeam, cameraPlanes, playerScreenRects, playerDetails,
                ref activePlayers, ref modelsWithRenderers, ref playersInsideFrustum,
                ref playersFullyOnScreen, ref playersBelowReadableHeight,
                ref playersWithoutVisibleRenderer, ref playersMissingVisualRoot,
                ref minimumPlayerPixelHeight, ref maximumPlayerPixelHeight);
            AccumulatePlayerVisibility(awayTeam, cameraPlanes, playerScreenRects, playerDetails,
                ref activePlayers, ref modelsWithRenderers, ref playersInsideFrustum,
                ref playersFullyOnScreen, ref playersBelowReadableHeight,
                ref playersWithoutVisibleRenderer, ref playersMissingVisualRoot,
                ref minimumPlayerPixelHeight, ref maximumPlayerPixelHeight);

            int overlapPairs = CountSignificantScreenOverlaps(playerScreenRects);
            float minHeightForComparison =
                minimumPlayerPixelHeight == float.MaxValue ? 0f : minimumPlayerPixelHeight;
            bool minimumHeightChanged = lastMinimumPlayerPixelHeight < 0f ||
                Mathf.Abs(minHeightForComparison - lastMinimumPlayerPixelHeight) >= 1f;

            if (forceLog || playersInsideFrustum != lastPlayerVisibilityCount ||
                overlapPairs != lastPlayerOverlapPairs ||
                playersFullyOnScreen != lastPlayersFullyOnScreen ||
                playersBelowReadableHeight != lastPlayersBelowReadableHeight ||
                playersWithoutVisibleRenderer != lastPlayersWithoutVisibleRenderer ||
                playersMissingVisualRoot != lastPlayersMissingVisualRoot ||
                minimumHeightChanged)
            {
                string minHeightText = minimumPlayerPixelHeight == float.MaxValue
                    ? "n/a" : minimumPlayerPixelHeight.ToString("F1");
                string maxHeightText = maximumPlayerPixelHeight <= 0f
                    ? "n/a" : maximumPlayerPixelHeight.ToString("F1");

                // A TV camera deliberately crops the far side of the pitch
                // during close attacks. Validate all 22 player objects/models, and
                // validate readability only for silhouettes inside the current frame.
                bool allPlayerModelsValid = activePlayers == 22 &&
                    modelsWithRenderers == 22 &&
                    playersWithoutVisibleRenderer == 0 &&
                    playersMissingVisualRoot == 0 &&
                    playersBelowReadableHeight == 0;

                string message = "[TF3D][VIS] active=" + activePlayers + "/22, modelsWithRenderers=" +
                    modelsWithRenderers + "/22, insideFrustum=" + playersInsideFrustum +
                    "/22, fullyOnScreen=" + playersFullyOnScreen + "/22, belowReadablePx=" +
                    playersBelowReadableHeight + ", renderersNotVisible=" +
                    playersWithoutVisibleRenderer + ", missingVisualRoot=" +
                    playersMissingVisualRoot + ", playerHeightPx[min/max]=" +
                    minHeightText + "/" + maxHeightText + ", projectedOverlapPairs=" +
                    overlapPairs + " (bounds approximation, not pixel-perfect occlusion).";

                if (allPlayerModelsValid)
                    Debug.Log(message);
                else
                    Debug.LogWarning(message);

                if (forceLog)
                {
                    for (int i = 0; i < playerDetails.Count; i++)
                        Debug.Log(playerDetails[i]);
                }

                lastPlayerVisibilityCount = playersInsideFrustum;
                lastPlayerOverlapPairs = overlapPairs;
                lastPlayersFullyOnScreen = playersFullyOnScreen;
                lastPlayersBelowReadableHeight = playersBelowReadableHeight;
                lastPlayersWithoutVisibleRenderer = playersWithoutVisibleRenderer;
                lastPlayersMissingVisualRoot = playersMissingVisualRoot;
                lastMinimumPlayerPixelHeight = minHeightForComparison;
            }
        }

        private void AccumulatePlayerVisibility(List<PrototypeFootballerAgent> team,
            Plane[] cameraPlanes, List<Rect> screenRects, List<string> playerDetails,
            ref int activePlayers, ref int modelsWithRenderers, ref int playersInsideFrustum,
            ref int playersFullyOnScreen, ref int playersBelowReadableHeight,
            ref int playersWithoutVisibleRenderer, ref int playersMissingVisualRoot,
            ref float minimumPlayerPixelHeight, ref float maximumPlayerPixelHeight)
        {
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null)
                {
                    playerDetails.Add("[TF3D][PLAYER] null player entry at index " + (i + 1));
                    continue;
                }

                if (!player.gameObject.activeInHierarchy)
                {
                    playerDetails.Add("[TF3D][PLAYER] " +
                        (player.IsHome ? "HOME" : "AWAY") + "#" +
                        player.ShirtNumber.ToString("00") + " inactive");
                    continue;
                }

                activePlayers++;
                if (!player.HasVisualModel)
                    playersMissingVisualRoot++;

                Renderer[] renderers = player.GetComponentsInChildren<Renderer>(true);
                Bounds playerBounds = new Bounds(player.transform.position, Vector3.zero);
                bool hasEnabledRenderer = false;
                int enabledRendererCount = 0;
                int visibleRendererCount = 0;

                for (int rendererIndex = 0; rendererIndex < renderers.Length; rendererIndex++)
                {
                    Renderer renderer = renderers[rendererIndex];
                    if (renderer == null || !renderer.enabled ||
                        !renderer.gameObject.activeInHierarchy)
                        continue;

                    enabledRendererCount++;
                    if (renderer.isVisible)
                        visibleRendererCount++;

                    if (!hasEnabledRenderer)
                    {
                        playerBounds = renderer.bounds;
                        hasEnabledRenderer = true;
                    }
                    else
                    {
                        playerBounds.Encapsulate(renderer.bounds);
                    }
                }

                if (enabledRendererCount == 0 || !hasEnabledRenderer)
                {
                    playersWithoutVisibleRenderer++;
                    playerDetails.Add("[TF3D][PLAYER] " +
                        (player.IsHome ? "HOME" : "AWAY") + "#" +
                        player.ShirtNumber.ToString("00") + " has no enabled renderers");
                    continue;
                }

                modelsWithRenderers++;

                bool insideFrustum = GeometryUtility.TestPlanesAABB(cameraPlanes, playerBounds);
                if (insideFrustum)
                {
                    playersInsideFrustum++;
                    if (visibleRendererCount == 0)
                        playersWithoutVisibleRenderer++;
                }

                Rect viewportRect = new Rect();
                bool hasViewportRect = TryGetPlayerViewportRect(playerBounds, out viewportRect);
                bool fullyOnScreen = hasViewportRect &&
                    viewportRect.xMin >= 0f && viewportRect.yMin >= 0f &&
                    viewportRect.xMax <= 1f && viewportRect.yMax <= 1f;

                if (hasViewportRect)
                    screenRects.Add(viewportRect);
                if (fullyOnScreen)
                    playersFullyOnScreen++;

                float pixelHeight = player.GetProjectedHeightPixels(broadcastCameraComponent);
                float minimumReadableHeightPixels = Mathf.Max(1f, Screen.height) *
                    PrototypeFootballerAgent.MinimumReadablePlayerHeightScreenFraction;
                if (fullyOnScreen && pixelHeight < minimumReadableHeightPixels)
                    playersBelowReadableHeight++;
                if (pixelHeight > 0f)
                {
                    minimumPlayerPixelHeight = Mathf.Min(minimumPlayerPixelHeight, pixelHeight);
                    maximumPlayerPixelHeight = Mathf.Max(maximumPlayerPixelHeight, pixelHeight);
                }

                Vector3 viewportCenter = broadcastCameraComponent.WorldToViewportPoint(
                    player.transform.position + Vector3.up * 1.0f);
                string pixelHeightText = pixelHeight < 0f ? "n/a" : pixelHeight.ToString("F1");
                string rectWidthText = hasViewportRect
                    ? (viewportRect.width * Screen.width).ToString("F1") : "n/a";
                string rectHeightText = hasViewportRect
                    ? (viewportRect.height * Screen.height).ToString("F1") : "n/a";

                playerDetails.Add("[TF3D][PLAYER] " +
                    (player.IsHome ? "HOME" : "AWAY") + "#" +
                    player.ShirtNumber.ToString("00") +
                    " pos=" + player.transform.position.ToString("F1") +
                    " viewport=" + viewportCenter.ToString("F3") +
                    " heightPx=" + pixelHeightText +
                    " visualScale=" + player.VisualScale.ToString("F2") +
                    " boundsPx=" + rectWidthText + "x" + rectHeightText +
                    " renderers=" + visibleRendererCount + "/" + enabledRendererCount +
                    " frustum=" + insideFrustum +
                    " fullyOnScreen=" + fullyOnScreen);
            }
        }

        private bool TryGetPlayerViewportRect(Bounds bounds, out Rect viewportRect)
        {
            float minX = float.MaxValue;
            float minY = float.MaxValue;
            float maxX = float.MinValue;
            float maxY = float.MinValue;
            bool hasFrontCorner = false;

            for (int corner = 0; corner < 8; corner++)
            {
                Vector3 worldCorner = new Vector3(
                    (corner & 1) == 0 ? bounds.min.x : bounds.max.x,
                    (corner & 2) == 0 ? bounds.min.y : bounds.max.y,
                    (corner & 4) == 0 ? bounds.min.z : bounds.max.z);
                Vector3 viewportPoint = broadcastCameraComponent.WorldToViewportPoint(worldCorner);
                if (viewportPoint.z <= broadcastCameraComponent.nearClipPlane)
                    continue;

                hasFrontCorner = true;
                minX = Mathf.Min(minX, viewportPoint.x);
                minY = Mathf.Min(minY, viewportPoint.y);
                maxX = Mathf.Max(maxX, viewportPoint.x);
                maxY = Mathf.Max(maxY, viewportPoint.y);
            }

            if (!hasFrontCorner)
            {
                viewportRect = new Rect();
                return false;
            }

            viewportRect = Rect.MinMaxRect(minX, minY, maxX, maxY);
            return true;
        }

        private int CountSignificantScreenOverlaps(List<Rect> screenRects)
        {
            int overlapPairs = 0;
            for (int i = 0; i < screenRects.Count; i++)
            {
                Rect a = screenRects[i];
                float areaA = Mathf.Max(0f, a.width) * Mathf.Max(0f, a.height);
                for (int j = i + 1; j < screenRects.Count; j++)
                {
                    Rect b = screenRects[j];
                    if (!a.Overlaps(b))
                        continue;

                    float overlapWidth = Mathf.Min(a.xMax, b.xMax) - Mathf.Max(a.xMin, b.xMin);
                    float overlapHeight = Mathf.Min(a.yMax, b.yMax) - Mathf.Max(a.yMin, b.yMin);
                    if (overlapWidth <= 0f || overlapHeight <= 0f)
                        continue;

                    float intersectionArea = overlapWidth * overlapHeight;
                    float areaB = Mathf.Max(0f, b.width) * Mathf.Max(0f, b.height);
                    float smallerArea = Mathf.Min(areaA, areaB);
                    if (smallerArea > 0f && intersectionArea / smallerArea >= 0.45f)
                        overlapPairs++;
                }
            }

            return overlapPairs;
        }

        // Feeds the always-visible pose diagnostic line under the FPS chip at
        // HUD refresh cadence (1 Hz). Read-only: it samples the ball owner's
        // animated bones and never alters animation, pose or physics. The
        // commit text is loaded by the monitor from Resources/TF3D/BuildInfo,
        // which the builder stamps at build time.
        private void SetMatchPaused(bool paused)
        {
            matchPaused = paused;
            if (paused)
                Time.timeScale = 0f;
            else
                SetMatchSpeed(selectedMatchSpeedIndex);
        }

        private void UpdatePoseDiagnosticOverlay()
        {
            if (performanceMonitor == null ||
                Time.unscaledTime < nextPoseDiagnosticTime)
                return;
            nextPoseDiagnosticTime = Time.unscaledTime + 1f;

            PrototypeFootballerAgent target = ballOwner;
            if (target == null && homeTeam.Count > 0)
                target = homeTeam[0];
            if (target == null && awayTeam.Count > 0)
                target = awayTeam[0];
            if (target == null)
                return;

            PrototypeFootballerAgent.PoseDiagnosticData diagnostic;
            if (target.TryGetPoseDiagnostic(out diagnostic))
                performanceMonitor.SetPoseDiagnostic(diagnostic);
        }

        private void OnGUI()
        {
            if (mobileMatchRenderTexture != null &&
                Event.current.type == EventType.Repaint)
            {
                using (TF3DPerformanceMonitor.RenderScalePresentMarker.Auto())
                {
                    GUI.DrawTexture(
                        new Rect(0f, 0f, Screen.width, Screen.height),
                        mobileMatchRenderTexture, ScaleMode.StretchToFill, false);
                }
            }

            if (hudBoxStyle == null)
            {
                hudBoxStyle = new GUIStyle(GUI.skin.box);
                hudBoxStyle.normal.textColor = Color.white;
                hudBoxStyle.fontSize = Mathf.Clamp(Screen.width / 58, 15, 25);
                hudBoxStyle.fontStyle = FontStyle.Bold;
                hudTextStyle = new GUIStyle(GUI.skin.label);
                hudTextStyle.normal.textColor = Color.white;
                hudTextStyle.fontSize = Mathf.Clamp(Screen.width / 76, 12, 19);
                hudClockStyle = new GUIStyle(hudTextStyle);
                hudClockStyle.fontSize = Mathf.Clamp(Screen.width / 48, 18, 30);

                hudSpeedButtonStyle = new GUIStyle(GUI.skin.button);
                hudSpeedButtonStyle.alignment = TextAnchor.MiddleCenter;
                hudSpeedButtonStyle.fontSize = Mathf.Clamp(Screen.width / 64, 13, 20);
                hudSpeedButtonStyle.fontStyle = FontStyle.Bold;
                hudSpeedButtonStyle.normal.textColor = Color.white;
                hudSpeedButtonStyle.hover.textColor = Color.white;
                hudSpeedButtonStyle.active.textColor = Color.white;

                hudSpeedSelectedButtonStyle = new GUIStyle(hudSpeedButtonStyle);
                hudSpeedSelectedButtonStyle.normal.textColor =
                    new Color(0.42f, 0.92f, 1f);
                hudSpeedSelectedButtonStyle.hover.textColor =
                    new Color(0.60f, 0.96f, 1f);
                hudSpeedSelectedButtonStyle.active.textColor =
                    new Color(0.42f, 0.92f, 1f);
            }

            float left = Screen.width * 0.035f;
            float top = Screen.height * 0.035f;
            float panelWidth = Screen.width * 0.29f;
            float panelHeight = Screen.height * 0.105f;
            GUI.Box(new Rect(left, top, panelWidth, panelHeight), GUIContent.none, hudBoxStyle);

            int minutes = Mathf.FloorToInt(matchSeconds / 60f);
            int seconds = Mathf.FloorToInt(matchSeconds % 60f);
            string clock = minutes.ToString("00") + ":" + seconds.ToString("00");
            string periodLabel = matchPeriod == MatchPeriod.FirstHalf ? "1ST HALF" :
                matchPeriod == MatchPeriod.HalfTime ? "HALF TIME" :
                matchPeriod == MatchPeriod.SecondHalf ? "2ND HALF" : "FULL TIME";
            GUI.Label(new Rect(left + 12f, top + 5f, panelWidth * 0.28f, panelHeight - 10f),
                periodLabel, hudClockStyle);
            GUI.Label(new Rect(left + panelWidth * 0.30f, top + 6f,
                panelWidth * 0.47f, panelHeight * 0.53f),
                "BLUE  " + homeScore + " - " + awayScore + "  RED", hudBoxStyle);
            GUI.Label(new Rect(left + panelWidth * 0.80f, top + 8f, panelWidth * 0.18f, panelHeight - 12f),
                clock, hudTextStyle);
            string cards = "Y " + homeYellowCards + "-" + awayYellowCards +
                "   R " + homeRedCards + "-" + awayRedCards;
            GUI.Label(new Rect(left + panelWidth * 0.30f,
                top + panelHeight * 0.56f, panelWidth * 0.50f,
                panelHeight * 0.40f), cards, hudTextStyle);

            // Touch-sized match speed control in the opposite HUD corner.
            // OnGUI buttons work with both mouse input in the Editor and touch on Android.
            float speedPanelWidth = Screen.width * 0.34f;
            float speedPanelHeight = Mathf.Max(
                panelHeight, Screen.height * 0.13f);
            float speedPanelLeft = Screen.width -
                Screen.width * 0.035f - speedPanelWidth;
            GUI.Box(new Rect(speedPanelLeft, top, speedPanelWidth,
                speedPanelHeight), GUIContent.none, hudBoxStyle);

            float speedLabelWidth = speedPanelWidth * 0.20f;
            GUI.Label(new Rect(speedPanelLeft + 5f, top + 4f,
                speedLabelWidth - 8f, speedPanelHeight - 8f),
                "SPEED", hudTextStyle);

            float speedButtonsLeft = speedPanelLeft + speedLabelWidth;
            float speedButtonsWidth = speedPanelWidth - speedLabelWidth - 6f;
            float speedButtonWidth = speedButtonsWidth / MatchSpeedLabels.Length;
            float speedButtonHeight = speedPanelHeight - 10f;
            for (int i = 0; i < MatchSpeedLabels.Length; i++)
            {
                Rect speedButtonRect = new Rect(
                    speedButtonsLeft + i * speedButtonWidth,
                    top + 5f,
                    speedButtonWidth - 2f,
                    speedButtonHeight);
                GUIStyle speedStyle = i == selectedMatchSpeedIndex
                    ? hudSpeedSelectedButtonStyle : hudSpeedButtonStyle;
                if (GUI.Button(speedButtonRect, MatchSpeedLabels[i], speedStyle))
                    SetMatchSpeed(i);
            }

            // Pose inspection toggles. Defaults (all ON, not paused) reproduce
            // the stock build plus the RUN FIX pose cleanup; POST-ANIM OFF
            // leaves the pure Animator pose, RUN FIX OFF leaves the stock
            // run pose. Inspection only - not a gameplay feature.
            float diagButtonWidth = Mathf.Clamp(Screen.width * 0.11f, 130f, 190f);
            float diagButtonHeight = 46f;
            float diagButtonLeft = left;
            float diagButtonTop = top + panelHeight + 10f;
            if (GUI.Button(new Rect(diagButtonLeft, diagButtonTop,
                    diagButtonWidth, diagButtonHeight),
                    "LEG IK: " + (PrototypeFootballerAgent.LegIkEnabled ? "ON" : "OFF"),
                    PrototypeFootballerAgent.LegIkEnabled
                        ? hudSpeedSelectedButtonStyle : hudSpeedButtonStyle))
                PrototypeFootballerAgent.LegIkEnabled = !PrototypeFootballerAgent.LegIkEnabled;
            diagButtonTop += diagButtonHeight + 6f;
            if (GUI.Button(new Rect(diagButtonLeft, diagButtonTop,
                    diagButtonWidth, diagButtonHeight),
                    "BODY LEAN: " + (PrototypeFootballerAgent.BodyLeanEnabled ? "ON" : "OFF"),
                    PrototypeFootballerAgent.BodyLeanEnabled
                        ? hudSpeedSelectedButtonStyle : hudSpeedButtonStyle))
                PrototypeFootballerAgent.BodyLeanEnabled = !PrototypeFootballerAgent.BodyLeanEnabled;
            diagButtonTop += diagButtonHeight + 6f;
            if (GUI.Button(new Rect(diagButtonLeft, diagButtonTop,
                    diagButtonWidth, diagButtonHeight),
                    "POST-ANIM: " + (PrototypeFootballerAgent.PostAnimatorEnabled ? "ON" : "OFF"),
                    PrototypeFootballerAgent.PostAnimatorEnabled
                        ? hudSpeedSelectedButtonStyle : hudSpeedButtonStyle))
                PrototypeFootballerAgent.PostAnimatorEnabled = !PrototypeFootballerAgent.PostAnimatorEnabled;
            diagButtonTop += diagButtonHeight + 6f;
            if (GUI.Button(new Rect(diagButtonLeft, diagButtonTop,
                    diagButtonWidth, diagButtonHeight),
                    "RUN FIX: " + (PrototypeFootballerAgent.RunFixEnabled ? "ON" : "OFF"),
                    PrototypeFootballerAgent.RunFixEnabled
                        ? hudSpeedSelectedButtonStyle : hudSpeedButtonStyle))
                PrototypeFootballerAgent.RunFixEnabled = !PrototypeFootballerAgent.RunFixEnabled;
            diagButtonTop += diagButtonHeight + 6f;
            if (GUI.Button(new Rect(diagButtonLeft, diagButtonTop,
                    diagButtonWidth, diagButtonHeight),
                    matchPaused ? "RESUME" : "PAUSE",
                    matchPaused ? hudSpeedSelectedButtonStyle : hudSpeedButtonStyle))
                SetMatchPaused(!matchPaused);
            if (matchPaused && Time.timeScale != 0f)
                Time.timeScale = 0f;

            float barWidth = Screen.width * 0.34f;
            float barHeight = Screen.height * 0.052f;
            float barLeft = (Screen.width - barWidth) * 0.5f;
            float barTop = Screen.height - barHeight - Screen.height * 0.035f;
            GUI.Box(new Rect(barLeft, barTop, barWidth, barHeight), GUIContent.none, hudBoxStyle);
            GUI.Label(new Rect(barLeft + 12f, barTop + 4f, barWidth - 24f, barHeight - 8f),
                lastActionLabel, hudTextStyle);

            if (Screen.width < Screen.height)
            {
                GUI.Label(new Rect(Screen.width * 0.05f, Screen.height * 0.42f,
                    Screen.width * 0.90f, Screen.height * 0.16f),
                    "LANDSCAPE MODE NOT ACTIVE — " + Screen.width + "x" + Screen.height,
                    hudTextStyle);
            }

            if (!string.IsNullOrEmpty(startupError))
            {
                GUI.Label(new Rect(Screen.width * 0.08f, Screen.height * 0.42f,
                    Screen.width * 0.84f, Screen.height * 0.16f),
                    "3D SCENE ERROR: " + startupError, hudTextStyle);
            }

            // Draw performance metrics after the reduced-resolution camera image
            // and every match HUD control so the FPS chip is never covered.
            if (Event.current.type == EventType.Repaint && performanceMonitor != null)
            {
                UpdatePoseDiagnosticOverlay();
                performanceMonitor.DrawHudOverlay();
            }
        }

        private Vector3 SelectDribbleFaceUpDirection(
            PrototypeFootballerAgent carrier,
            List<PrototypeFootballerAgent> defenders,
            Vector3 attackDirection)
        {
            if (carrier == null)
                return attackDirection;

            attackDirection.y = 0f;
            if (attackDirection.sqrMagnitude < 0.001f)
                attackDirection = carrier.IsHome ? Vector3.forward : Vector3.back;
            attackDirection.Normalize();

            // FIFA-style face-up dribbling: when a goal-side defender is close,
            // keep the chest oriented toward that opponent while the movement
            // target and ball touches remain free to travel in any 360-degree lane.
            PrototypeFootballerAgent goalSideDefender = null;
            float bestScore = float.MaxValue;
            float defenderDistance = float.MaxValue;
            if (defenders != null)
            {
                for (int i = 0; i < defenders.Count; i++)
                {
                    PrototypeFootballerAgent opponent = defenders[i];
                    if (opponent == null || IsPlayerSentOff(opponent))
                        continue;

                    Vector3 toOpponent =
                        opponent.transform.position - carrier.transform.position;
                    toOpponent.y = 0f;
                    float distance = toOpponent.magnitude;
                    if (distance < 0.1f || distance > 8.0f)
                        continue;

                    float goalSideAlignment = Vector3.Dot(
                        toOpponent / distance, attackDirection);
                    if (goalSideAlignment < -0.15f)
                        continue;

                    float score = distance +
                        (1f - Mathf.Clamp01(goalSideAlignment)) * 0.90f;
                    if (score < bestScore)
                    {
                        bestScore = score;
                        defenderDistance = distance;
                        goalSideDefender = opponent;
                    }
                }
            }

            if (goalSideDefender == null)
                return attackDirection;

            Vector3 faceOpponent =
                goalSideDefender.transform.position - carrier.transform.position;
            faceOpponent.y = 0f;
            if (faceOpponent.sqrMagnitude < 0.001f)
                return attackDirection;
            faceOpponent.Normalize();

            float faceUpBlend = Mathf.Lerp(
                0.30f, 0.82f,
                Mathf.InverseLerp(8.0f, 1.5f, defenderDistance));
            return Vector3.Slerp(
                attackDirection, faceOpponent, faceUpBlend).normalized;
        }

        private void BeginPhysicalDribble(PrototypeFootballerAgent carrier)
        {
            if (carrier == null || ballBody == null || ball == null)
                return;

            dribbleControlLostAt = -1f;
            // Keep the live ball where the previous touch left it when it is
            // already inside close control; teleporting it to the carry anchor
            // on every dribble start was visible as a jump. Only a genuinely
            // disconnected or still-airborne ball is re-anchored.
            if (FlatDistance(ball.position, carrier.transform.position) > 1.45f ||
                ball.position.y > 1.0f)
                SetBallPosition(BallPositionFor(carrier));
            SetBallKinematic(false);
            Vector3 movementDirection = carrier.GetDesiredMovementDirection();
            movementDirection.y = 0f;
            if (movementDirection.sqrMagnitude < 0.001f)
                movementDirection = carrier.FacingDirection;
            movementDirection.y = 0f;
            if (movementDirection.sqrMagnitude < 0.001f)
                movementDirection = Vector3.forward * (carrier.IsHome ? 1f : -1f);
            movementDirection.Normalize();

            // Start the ball along the actual run lane, not the player's face-up
            // direction. A player can protect the ball while moving laterally.
            // Blend toward that lane with the same bounded impulse used by
            // measured dribble touches instead of overwriting live momentum.
            Vector3 desiredVelocity =
                carrier.CurrentVelocity * 0.88f + movementDirection * 0.24f;
            desiredVelocity = Vector3.ClampMagnitude(desiredVelocity, 8.0f);
            Vector3 velocityCorrection = Vector3.ClampMagnitude(
                desiredVelocity - ballBody.linearVelocity, 4.5f);
            ballBody.AddForceAtPosition(
                velocityCorrection * ballBody.mass,
                ballBody.position - Vector3.up * (BallRadius * 0.5f),
                ForceMode.Impulse);
            ApplyRollingSpin(ballBody.linearVelocity, 0.62f);
            ballDribbleTouchPending = false;
            carrier.CancelDribbleTouch();
            nextBallTouchTime = Time.time + 0.12f;
        }

        private void UpdatePhysicalDribbleTouches()
        {
            if (!ballCarrierDribbleActive || ballOwner == null ||
                ballBody == null || ball == null)
                return;

            PrototypeFootballerAgent carrier = ballOwner;
            List<PrototypeFootballerAgent> defenders = carrier.IsHome ? awayTeam : homeTeam;
            float pressureDistance = NearestOpponentDistance(
                defenders, carrier.transform.position);
            float tightControl = 1f - Mathf.InverseLerp(2.4f, 6.2f, pressureDistance);
            if (ballBody.isKinematic)
                SetBallKinematic(false);

            // A receiver keeps the ball dynamic while the cushioning animation
            // finishes. Do not start a second dribble swing or force a loose-ball
            // decision during that first-touch window.
            if (carrier.IsFirstTouchAnimationActive)
                return;

            // FIFA-style contextual face-up is maintained throughout the carry,
            // not just on the frame the dribble action begins. The body tracks the
            // nearest goal-side defender while movement and ball touches keep their
            // own independent run/exit direction.
            Vector3 attackDirection = carrier.IsHome
                ? Vector3.forward : Vector3.back;
            carrier.SetFacingDirection(SelectDribbleFaceUpDirection(
                carrier, defenders, attackDirection));

            Vector3 expectedTouch = BallPositionFor(carrier);
            float ballToTouchDistance = FlatDistance(ball.position, expectedTouch);
            float maximumControlDistance = Mathf.Lerp(1.43f, 1.22f, tightControl);
            bool ballOutsidePitch =
                Mathf.Abs(ball.position.x) > PitchWidth * 0.5f + 1f ||
                Mathf.Abs(ball.position.z) > PitchLength * 0.5f + 1f;
            bool ballClearlyEscaped =
                ballToTouchDistance > maximumControlDistance + 0.85f;
            if (ballToTouchDistance > maximumControlDistance)
            {
                if (dribbleControlLostAt < 0f)
                    dribbleControlLostAt = Time.time;
            }
            else
            {
                dribbleControlLostAt = -1f;
            }

            // Do not end a dribble because one rendered frame crosses the control
            // radius while the next boot contact is still being animated. Keep the
            // ball dynamic during this short grace window; a clearly escaped ball,
            // high bounce or out-of-pitch ball is still released immediately.
            float controlDistanceExcess = Mathf.Max(
                0f, ballToTouchDistance - maximumControlDistance);
            float controlGrace = Mathf.Lerp(
                DribbleControlGraceSeconds, 0.14f,
                Mathf.Clamp01(controlDistanceExcess / 0.75f));
            bool controlLostTooLong = dribbleControlLostAt >= 0f &&
                Time.time - dribbleControlLostAt >= controlGrace;
            if (ballClearlyEscaped || controlLostTooLong ||
                ball.position.y > 1.65f || ballOutsidePitch)
            {
                carrier.CancelDribbleTouch();
                ballDribbleTouchPending = false;
                dribbleControlLostAt = -1f;
                ballCarrierDribbleActive = false;
                ballOwner = null;
                intendedReceiver = null;
                looseBall = true;
                nextPassTime = Time.time + 0.20f;
                Debug.Log("[TF3D][DRIBBLE] Ball escaped control after measured grace; loose-ball recovery activated.");
                return;
            }

            if (ballDribbleTouchPending && carrier.IsDribbleTouchActive)
            {
                float remainingContactTime = Mathf.Clamp(
                    pendingDribbleContactAt - Time.time, 0f, 0.38f);
                // Use the interpolated Transform pose for both prediction and
                // visual contact checks. Rigidbody.position is one physics step ahead
                // of the render pose when interpolation is enabled.
                Vector3 predictedBallContact = PredictBallPositionForLaunch(
                    ball.position, ballBody.linearVelocity,
                    remainingContactTime, ballBody.angularVelocity);
                carrier.UpdateDribbleTouchBallTarget(
                    predictedBallContact, ball.position);
            }

            if (ballDribbleTouchPending)
            {
                Vector3 actualBootContact;
                Vector3 contactNormal;
                if (carrier.TryConsumeDribbleTouchContact(
                    out actualBootContact, out contactNormal))
                {
                    Vector3 forward = carrier.FacingDirection;
                    forward.y = 0f;
                    if (forward.sqrMagnitude < 0.001f)
                        forward = Vector3.forward * (carrier.IsHome ? 1f : -1f);
                    forward.Normalize();

                    Vector3 desiredDirection = pendingDribbleDirection;
                    desiredDirection.y = 0f;
                    if (desiredDirection.sqrMagnitude < 0.001f)
                        desiredDirection = forward;
                    desiredDirection.Normalize();
                    if (pendingDribblePressure > 0.05f &&
                        pendingDribbleEscapeDirection.sqrMagnitude > 0.001f)
                    {
                        desiredDirection = Vector3.Slerp(
                            desiredDirection, pendingDribbleEscapeDirection,
                            pendingDribblePressure * 0.32f).normalized;
                    }

                    // Keep the chest facing independent from the next ball touch.
                    // Lateral ball impulse is measured from the selected touch lane,
                    // not from the defender-facing torso direction.
                    Vector3 touchLateral = Vector3.Cross(
                        Vector3.up, desiredDirection).normalized;
                    float contactPlayerSpeed = carrier.CurrentVelocity.magnitude;
                    float pressureTouchScale = Mathf.Lerp(
                        1f, 0.48f, pendingDribblePressure);
                    float forwardTap = Mathf.Lerp(
                        0.24f, 0.68f, pendingDribbleControlQuality) * pressureTouchScale;
                    float lateralTap = Mathf.Sin(
                        carrier.GetGaitCycleProgress() * Mathf.PI * 2f) *
                        Mathf.Lerp(0.015f, 0.095f, pendingDribbleControlQuality) *
                        Mathf.Lerp(1f, 1.40f, pendingDribblePressure) *
                        Mathf.Lerp(1f, 0.70f, pendingDribblePressure);
                    Vector3 targetVelocity =
                        carrier.CurrentVelocity * 0.92f +
                        desiredDirection * forwardTap +
                        touchLateral * lateralTap;
                    float maximumCarrySpeed = Mathf.Clamp(
                        contactPlayerSpeed + Mathf.Lerp(0.55f, 1.05f,
                            pendingDribbleControlQuality) *
                            Mathf.Lerp(1f, 0.58f, pendingDribblePressure),
                        1.6f, 8.4f);
                    targetVelocity = Vector3.ClampMagnitude(
                        targetVelocity, maximumCarrySpeed);

                    // A touch changes velocity only after the animated boot surface
                    // reaches the live ball. The impulse is applied at that measured
                    // surface point, creating natural ball spin without magnetic glue.
                    Vector3 velocityCorrection = Vector3.ClampMagnitude(
                        targetVelocity - ballBody.linearVelocity,
                        Mathf.Lerp(0.80f, 2.15f,
                            pendingDribbleControlQuality) *
                            Mathf.Lerp(1f, 0.76f, pendingDribblePressure));
                    Vector3 impulse = velocityCorrection * ballBody.mass;
                    // Apply the impulse at the physical Rigidbody surface, not
                    // at the interpolated render Transform used by the IK contact test.
                    Vector3 physicalContactPoint = ballBody.position -
                        contactNormal * (BallRadius * 0.98f);
                    ballBody.AddForceAtPosition(
                        impulse, physicalContactPoint, ForceMode.Impulse);
                    carrier.RegisterSuccessfulDribbleTouch(pendingDribbleFoot);
                    dribbleControlLostAt = -1f;
                    ApplyRollingSpin(ballBody.linearVelocity, 0.72f);

                    float speedFactor = Mathf.InverseLerp(0f, 7.5f, contactPlayerSpeed);
                    // Let the player carry the ball through a longer sprint stride
                    // in open grass, while pressure still pulls the next touch closer.
                    float touchInterval = Mathf.Lerp(
                        0.46f, 0.30f, pendingDribbleControlQuality);
                    touchInterval *= Mathf.Lerp(1f, 1.28f, speedFactor);
                    touchInterval *= Mathf.Lerp(1f, 0.68f, pendingDribblePressure);
                    touchInterval = Mathf.Clamp(touchInterval, 0.22f, 0.58f);
                    nextBallTouchTime = Time.time + touchInterval;
                    Debug.Log("[TF3D][DRIBBLE] " + pendingDribbleFoot +
                        " " + pendingDribbleStyle + " boot contact; pressure=" +
                        pendingDribblePressure.ToString("0.00") + ", toe error=" +
                        Vector3.Distance(
                            actualBootContact,
                            ball.position - contactNormal * BallRadius).ToString("0.000") +
                        "m, control=" +
                        (pendingDribbleControlQuality * 100f).ToString("0") +
                        "%, ball speed=" +
                        ballBody.linearVelocity.magnitude.ToString("0.0") + "m/s.");
                    ballDribbleTouchPending = false;
                    pendingDribbleContactAt = 0f;
                    return;
                }

                if (carrier.DribbleTouchFailed ||
                    (!carrier.IsDribbleTouchActive &&
                     Time.time - ballDribbleTouchStartedAt > 0.04f) ||
                    Time.time - ballDribbleTouchStartedAt > 0.46f)
                {
                    carrier.CancelDribbleTouch();
                    ballDribbleTouchPending = false;
                    pendingDribbleContactAt = 0f;
                    pendingDribblePressure = 0f;
                    pendingDribbleEscapeDirection = Vector3.zero;
                    nextBallTouchTime = Time.time + 0.075f;
                    Debug.Log("[TF3D][DRIBBLE] Missed boot contact; ball remains fully dynamic.");
                }
                return;
            }

            // Let the follow-through finish before starting another touch. A real
            // dribble alternates contact preparation, support-foot plant and recovery.
            if (carrier.IsDribbleTouchActive || Time.time < nextBallTouchTime)
                return;

            // Outside the ideal touch pocket but still inside the wider
            // control envelope, the next swing-foot touch pushes the ball
            // back into the run lane (boot reach is re-checked by
            // TrySelectDribbleFoot/BeginDribbleTouch). Abandoning it here
            // left a lagging ball behind a sprinting carrier.
            if (ballToTouchDistance > Mathf.Lerp(0.86f, 0.70f, tightControl) &&
                ballToTouchDistance > maximumControlDistance)
            {
                nextBallTouchTime = Time.time + 0.045f;
                return;
            }

            Vector3 facing = carrier.FacingDirection;
            facing.y = 0f;
            if (facing.sqrMagnitude < 0.001f)
                facing = Vector3.forward * (carrier.IsHome ? 1f : -1f);
            facing.Normalize();

            Vector3 carryIntent = carrier.GetDesiredMovementDirection();
            carryIntent.y = 0f;
            if (carryIntent.sqrMagnitude < 0.001f)
                carryIntent = facing;
            else
                carryIntent.Normalize();
            Vector3 lateral = Vector3.Cross(Vector3.up, carryIntent).normalized;
            float turnAngle = Mathf.Abs(Vector3.SignedAngle(
                facing, carryIntent, Vector3.up));
            float sharpTurnBlend = Mathf.Clamp01(
                Mathf.InverseLerp(30f, 100f, turnAngle));
            float turnAwareLead = Mathf.Lerp(1f, 0.62f, sharpTurnBlend);
            float controlLead = Mathf.Lerp(0.86f, 0.42f, tightControl) *
                turnAwareLead;
            float lateralControl = Mathf.Lerp(0.095f, 0.035f, tightControl);
            float gaitSide = Mathf.Sin(
                carrier.GetGaitCycleProgress() * Mathf.PI * 2f) * lateralControl;
            Vector3 nextControlPoint = carrier.transform.position +
                carryIntent * controlLead + lateral * gaitSide;
            Vector3 directionToNextTouch = nextControlPoint - ball.position;
            directionToNextTouch.y = 0f;
            if (directionToNextTouch.sqrMagnitude < 0.04f)
                directionToNextTouch = carryIntent;
            else
                directionToNextTouch.Normalize();
            Vector3 touchDirection = Vector3.Slerp(
                facing, carryIntent, Mathf.Lerp(0.58f, 0.84f, sharpTurnBlend));
            touchDirection = Vector3.Slerp(
                touchDirection, directionToNextTouch, 0.42f).normalized;

            PrototypeFootSide touchFoot;
            if (!carrier.TrySelectDribbleFoot(
                ball.position, out touchFoot, tightControl < 0.24f))
            {
                nextBallTouchTime = Time.time + 0.045f;
                return;
            }
            float footQuality = touchFoot == carrier.PreferredFoot
                ? 1f : Mathf.Clamp01(carrier.WeakFootQuality / 100f);
            float rawControl = Mathf.Clamp01(
                (carrier.DribblingRating * 0.68f +
                 carrier.AgilityRating * 0.18f +
                 carrier.BalanceRating * 0.14f) / 100f);
            float controlQuality = rawControl * Mathf.Lerp(0.68f, 1f, footQuality);

            PrototypeKickStyle touchStyle = carrier.GetDribbleTouchStyle(
                touchFoot, ball.position, tightControl < 0.24f);
            float playerSpeed = carrier.CurrentVelocity.magnitude;
            Vector3 escapeDirection = carryIntent;
            if (tightControl > 0.05f)
            {
                float leftSpace = NearestOpponentDistance(
                    defenders, carrier.transform.position + carryIntent * 1.6f -
                    lateral * 1.15f);
                float rightSpace = NearestOpponentDistance(
                    defenders, carrier.transform.position + carryIntent * 1.6f +
                    lateral * 1.15f);
                float openSide = leftSpace >= rightSpace ? -1f : 1f;
                Vector3 sideStep = (carryIntent * 0.68f +
                    lateral * openSide * 0.72f).normalized;
                escapeDirection = Vector3.Slerp(
                    carryIntent, sideStep, tightControl * 0.72f).normalized;
            }
            touchDirection = Vector3.Slerp(
                touchDirection, escapeDirection, tightControl * 0.56f).normalized;

            // Slightly longer, eased touches let the boot visibly cushion and
            // release the ball instead of flicking through a very short IK cycle.
            float touchDuration = Mathf.Lerp(0.34f, 0.23f, controlQuality) *
                Mathf.Lerp(1.06f, 0.94f, Mathf.InverseLerp(0f, 7f, playerSpeed)) *
                Mathf.Lerp(1f, 1.10f, sharpTurnBlend) *
                Mathf.Lerp(1f, 0.86f, tightControl);

            float predictedContactDelay = touchDuration * Mathf.Lerp(
                0.70f, 0.60f, controlQuality);
            Vector3 predictedDribbleContactPoint = PredictBallPositionForLaunch(
                ball.position, ballBody.linearVelocity,
                predictedContactDelay, ballBody.angularVelocity);
            if (!carrier.BeginDribbleTouch(
                touchFoot, touchStyle, predictedDribbleContactPoint,
                touchDirection, controlQuality, touchDuration))
            {
                nextBallTouchTime = Time.time + 0.08f;
                return;
            }
            carrier.UpdateDribbleTouchBallTarget(
                predictedDribbleContactPoint, ballBody.position);
            pendingDribbleContactAt = Time.time + predictedContactDelay;

            pendingDribbleFoot = touchFoot;
            pendingDribbleStyle = touchStyle;
            pendingDribbleControlQuality = controlQuality;
            pendingDribbleDirection = touchDirection;
            pendingDribblePressure = tightControl;
            pendingDribbleEscapeDirection = escapeDirection;
            ballDribbleTouchStartedAt = Time.time;
            ballDribbleTouchPending = true;
        }

        private void ApplyRollingSpin(Vector3 velocity, float retainedSideSpin)
        {
            if (ballBody == null || velocity.sqrMagnitude < 0.01f)
                return;

            Vector3 horizontal = velocity;
            horizontal.y = 0f;
            float speed = horizontal.magnitude;
            if (speed < 0.05f)
                return;

            Vector3 rollingAxis = Vector3.Cross(Vector3.up, horizontal.normalized);
            Vector3 rollingSpin = rollingAxis *
                (speed / Mathf.Max(BallRadius, 0.01f));
            Vector3 sideSpin = Vector3.up *
                (ballBody.angularVelocity.y * retainedSideSpin);
            ballBody.angularVelocity = Vector3.ClampMagnitude(
                rollingSpin + sideSpin, ballBody.maxAngularVelocity);
        }

        private Vector3 CalculateBootStrikeAngularVelocity(
            PrototypeFootSide foot,
            Vector3 launchDirection,
            float launchSpeed,
            float technique,
            bool powerfulStrike,
            PrototypeKickStyle strikeStyle = PrototypeKickStyle.DrivenInstep)
        {
            if (ballBody == null)
                return Vector3.zero;

            Vector3 direction = launchDirection;
            direction.y = 0f;
            if (direction.sqrMagnitude < 0.001f)
                direction = Vector3.forward;
            direction.Normalize();

            Vector3 lateral = Vector3.Cross(Vector3.up, direction).normalized;
            float footSign = foot == PrototypeFootSide.Right ? 1f : -1f;
            float strikeQuality = Mathf.Clamp01(technique);
            float strikeOffset = Mathf.Lerp(0.003f, 0.009f, strikeQuality);
            if (powerfulStrike)
                strikeOffset *= 1.12f;

            // The ball receives angular momentum at the physical boot lever arm.
            // Finesse strikes bias the contact to the side; chips strike lower and
            // add backspin; volleys retain a smaller under-ball lift component.
            Vector3 contactOffset = lateral * (footSign * strikeOffset) -
                Vector3.up * 0.0045f;
            if (strikeStyle == PrototypeKickStyle.FinesseShot)
            {
                contactOffset += lateral *
                    (footSign * Mathf.Lerp(0.004f, 0.010f, strikeQuality));
            }
            else if (strikeStyle == PrototypeKickStyle.ChipShot)
            {
                contactOffset -= Vector3.up *
                    Mathf.Lerp(0.002f, 0.006f, strikeQuality);
            }
            else if (strikeStyle == PrototypeKickStyle.VolleyInstep)
            {
                contactOffset -= Vector3.up * 0.0025f;
            }
            else if (strikeStyle == PrototypeKickStyle.OutsideFootPass)
            {
                contactOffset += lateral * (footSign * 0.0035f);
            }

            Vector3 linearImpulse = direction *
                (ballBody.mass * Mathf.Max(0f, launchSpeed));
            float sphereInertia = 0.4f * ballBody.mass *
                BallRadius * BallRadius;
            Vector3 angularMomentum = Vector3.Cross(
                contactOffset, linearImpulse);
            Vector3 spin = angularMomentum /
                Mathf.Max(0.0001f, sphereInertia);

            if (strikeStyle == PrototypeKickStyle.FinesseShot)
            {
                spin += Vector3.up * footSign *
                    Mathf.Lerp(5f, 11f, strikeQuality);
            }
            else if (strikeStyle == PrototypeKickStyle.ChipShot)
            {
                spin += Vector3.Cross(direction, Vector3.up) *
                    Mathf.Lerp(5f, 9f, strikeQuality);
            }
            else if (strikeStyle == PrototypeKickStyle.VolleyInstep)
            {
                spin += Vector3.Cross(direction, Vector3.up) *
                    Mathf.Lerp(1.5f, 4f, strikeQuality);
            }
            else if (powerfulStrike)
            {
                spin += Vector3.Cross(direction, Vector3.up) *
                    Mathf.Lerp(1.5f, 4.5f, strikeQuality);
            }

            return Vector3.ClampMagnitude(
                spin, Mathf.Min(32f, ballBody.maxAngularVelocity));
        }

        private void ApplyBootStrikeSpin(
            PrototypeFootSide foot,
            Vector3 launchDirection,
            float launchSpeed,
            float technique,
            bool powerfulStrike,
            PrototypeKickStyle strikeStyle = PrototypeKickStyle.DrivenInstep)
        {
            if (ballBody == null)
                return;

            ballBody.angularVelocity = CalculateBootStrikeAngularVelocity(
                foot, launchDirection, launchSpeed, technique,
                powerfulStrike, strikeStyle);
        }

        private static PrototypeReceiveSurface ReceiveSurfaceForBallHeight(
            float ballHeight)
        {
            if (ballHeight <= 0.34f)
                return PrototypeReceiveSurface.InsideFoot;
            if (ballHeight <= 0.82f)
                return PrototypeReceiveSurface.Thigh;
            if (ballHeight <= 1.52f)
                return PrototypeReceiveSurface.Chest;
            return PrototypeReceiveSurface.Head;
        }

        private float ScoreFirstTouchLane(
            PrototypeFootballerAgent receiver,
            Vector3 candidateDirection,
            Vector3 movementDirection,
            Vector3 facing,
            Vector3 incomingDirection,
            List<PrototypeFootballerAgent> opponents,
            out float laneClearance)
        {
            candidateDirection.y = 0f;
            if (candidateDirection.sqrMagnitude < 0.001f)
                candidateDirection = movementDirection;
            candidateDirection.Normalize();

            Vector3 receiverVelocity = receiver.CurrentVelocity;
            Vector3 predictedReceiverPosition =
                receiver.transform.position +
                receiverVelocity * 0.18f +
                candidateDirection * 0.82f;
            laneClearance = 3.8f;

            if (opponents != null)
            {
                for (int i = 0; i < opponents.Count; i++)
                {
                    PrototypeFootballerAgent opponent = opponents[i];
                    if (opponent == null || IsPlayerSentOff(opponent))
                        continue;

                    Vector3 predictedOpponentPosition =
                        opponent.transform.position + opponent.CurrentVelocity * 0.34f;
                    float clearance = FlatDistance(
                        predictedReceiverPosition, predictedOpponentPosition);
                    laneClearance = Mathf.Min(laneClearance, clearance);
                }
            }

            // Prefer a safe lane, but retain the receiver's intended run and body
            // orientation so the selected touch does not create an unnatural turn.
            float safeSpaceScore = Mathf.Min(laneClearance, 3.8f) * 0.82f;
            float runAlignment = Vector3.Dot(candidateDirection, movementDirection);
            float bodyAlignment = Vector3.Dot(candidateDirection, facing);
            float passFlowAlignment = Vector3.Dot(candidateDirection, incomingDirection);
            return safeSpaceScore + runAlignment * 0.38f +
                bodyAlignment * 0.12f + passFlowAlignment * 0.10f;
        }

        private bool ApplyFirstTouch(
            PrototypeFootballerAgent receiver, Vector3 incomingVelocity)
        {
            if (receiver == null || ballBody == null || ball == null)
                return false;

            Vector3 liveIncomingVelocity = ballBody.linearVelocity.sqrMagnitude > 0.04f
                ? ballBody.linearVelocity : incomingVelocity;
            Vector3 incomingPlanar = liveIncomingVelocity;
            incomingPlanar.y = 0f;
            Vector3 incomingDirection = incomingPlanar;
            if (incomingDirection.sqrMagnitude < 0.01f)
                incomingDirection = receiver.FacingDirection;
            incomingDirection.y = 0f;
            if (incomingDirection.sqrMagnitude < 0.001f)
                incomingDirection = Vector3.forward * (receiver.IsHome ? 1f : -1f);
            incomingDirection.Normalize();

            // Compare body orientation with the ball source, not its travel vector.
            Vector3 sourceDirection = -incomingDirection;
            Vector3 facing = receiver.FacingDirection;
            facing.y = 0f;
            if (facing.sqrMagnitude < 0.001f)
                facing = Vector3.forward * (receiver.IsHome ? 1f : -1f);
            facing.Normalize();

            float incomingAngle = Vector3.Angle(sourceDirection, facing);
            float openBodyQuality = 1f - Mathf.Clamp01(
                Mathf.Abs(incomingAngle - 72f) / 108f);
            Vector3 relativeIncomingPlanar = incomingPlanar - receiver.CurrentVelocity;
            float relativeIncomingSpeed = relativeIncomingPlanar.magnitude;
            float speedStress = Mathf.InverseLerp(6.5f, 16.5f, relativeIncomingSpeed);

            PrototypeReceiveSurface receiveSurface =
                ReceiveSurfaceForBallHeight(ball.position.y);
            PrototypeFootSide touchFoot;
            if (receiveSurface == PrototypeReceiveSurface.InsideFoot ||
                receiveSurface == PrototypeReceiveSurface.OutsideFoot)
            {
                // Pick the nearest of both feet and both ground-contact surfaces.
                // BallControlDistance uses this exact selector, so the nomination
                // gate and the physical first-touch gate cannot disagree.
                receiveSurface = receiver.SelectGroundReceiveSurface(
                    ball.position, out touchFoot);
            }
            else
            {
                touchFoot = receiver.SelectReceiveFoot(
                    receiveSurface, ball.position);
            }
            float footQuality = touchFoot == receiver.PreferredFoot
                ? 1f : Mathf.Clamp01(receiver.WeakFootQuality / 100f);

            List<PrototypeFootballerAgent> opponents =
                receiver.IsHome ? awayTeam : homeTeam;
            PrototypeFootballerAgent nearestPressure = null;
            float pressureDistance = float.MaxValue;
            float pressureClosingSpeed = 0f;
            if (opponents != null)
            {
                Vector3 receiverVelocity = receiver.CurrentVelocity;
                Vector3 receiverPosition = receiver.transform.position;
                for (int i = 0; i < opponents.Count; i++)
                {
                    PrototypeFootballerAgent opponent = opponents[i];
                    if (opponent == null || IsPlayerSentOff(opponent))
                        continue;

                    Vector3 toOpponent = opponent.transform.position - receiverPosition;
                    float actualDistance = toOpponent.magnitude;
                    Vector3 relativeVelocity = opponent.CurrentVelocity - receiverVelocity;
                    float closingSpeed = toOpponent.sqrMagnitude > 0.001f
                        ? Mathf.Max(0f, -Vector3.Dot(
                            relativeVelocity, toOpponent.normalized))
                        : 0f;
                    float relativeSpeedSquared = relativeVelocity.sqrMagnitude;
                    float timeToClosest = relativeSpeedSquared > 0.01f
                        ? Mathf.Clamp(
                            -Vector3.Dot(toOpponent, relativeVelocity) /
                                relativeSpeedSquared,
                            0f, 0.65f)
                        : 0f;
                    Vector3 predictedReceiver =
                        receiverPosition + receiverVelocity * timeToClosest;
                    Vector3 predictedOpponent =
                        opponent.transform.position +
                        opponent.CurrentVelocity * timeToClosest;
                    float projectedDistance = FlatDistance(
                        predictedReceiver, predictedOpponent);
                    float threatDistance = Mathf.Min(actualDistance, projectedDistance);
                    if (threatDistance < pressureDistance)
                    {
                        pressureDistance = threatDistance;
                        pressureClosingSpeed = closingSpeed;
                        nearestPressure = opponent;
                    }
                }
            }

            float technicalQuality = (
                receiver.FirstTouchRating * 0.46f +
                receiver.AgilityRating * 0.14f +
                receiver.BalanceRating * 0.22f +
                receiver.ComposureRating * 0.18f) / 100f;
            float awarenessQuality = (
                receiver.VisionRating + receiver.DecisionMakingRating) / 200f;
            float pressureQuality = pressureDistance == float.MaxValue
                ? 1f
                : Mathf.Lerp(0.68f, 1f,
                    Mathf.Clamp01((pressureDistance - 0.75f) / 3.65f)) *
                    Mathf.Lerp(1f, 0.82f,
                        Mathf.InverseLerp(1.0f, 5.0f, pressureClosingSpeed));
            float footOrAerialQuality =
                receiveSurface == PrototypeReceiveSurface.InsideFoot ||
                receiveSurface == PrototypeReceiveSurface.OutsideFoot
                    ? Mathf.Lerp(0.70f, 1f, footQuality)
                    : Mathf.Lerp(0.72f, 1f,
                        receiver.HeadingRating / 100f);

            float quality = Mathf.Clamp01(
                technicalQuality *
                Mathf.Lerp(0.78f, 1f, openBodyQuality) *
                Mathf.Lerp(1f, 0.82f, speedStress) *
                pressureQuality *
                footOrAerialQuality);

            PrototypeFirstTouchIntent touchIntent;
            if (receiveSurface == PrototypeReceiveSurface.Thigh ||
                receiveSurface == PrototypeReceiveSurface.Chest ||
                receiveSurface == PrototypeReceiveSurface.Head)
            {
                touchIntent = PrototypeFirstTouchIntent.AerialSettle;
            }
            else if (pressureDistance <= 1.65f ||
                (pressureDistance < 3.0f && pressureClosingSpeed >= 3.8f))
            {
                touchIntent = PrototypeFirstTouchIntent.Shield;
            }
            else if (incomingAngle >= 118f && awarenessQuality >= 0.58f &&
                receiver.AgilityRating >= 62f)
            {
                touchIntent = PrototypeFirstTouchIntent.TurnOut;
            }
            else if (pressureDistance >= 3.2f && awarenessQuality >= 0.56f)
            {
                touchIntent = PrototypeFirstTouchIntent.TouchIntoSpace;
            }
            else
            {
                touchIntent = PrototypeFirstTouchIntent.Cushion;
            }

            Vector3 movementDirection = receiver.GetDesiredMovementDirection();
            movementDirection.y = 0f;
            if (movementDirection.sqrMagnitude < 0.001f)
                movementDirection = facing;
            movementDirection.Normalize();

            Vector3 sideDirection = Vector3.Cross(Vector3.up, facing).normalized;
            Vector3 escapeDirection = nearestPressure != null
                ? receiver.transform.position - nearestPressure.transform.position
                : movementDirection;
            escapeDirection.y = 0f;
            if (escapeDirection.sqrMagnitude < 0.001f)
                escapeDirection = movementDirection;
            escapeDirection.Normalize();

            Vector3 exitDirection = movementDirection;
            float laneClearance;
            float bestLaneScore = ScoreFirstTouchLane(
                receiver, movementDirection, movementDirection, facing,
                incomingDirection, opponents, out laneClearance);
            float candidateClearance;
            float candidateScore = ScoreFirstTouchLane(
                receiver, facing, movementDirection, facing,
                incomingDirection, opponents, out candidateClearance);
            if (candidateScore > bestLaneScore)
            {
                bestLaneScore = candidateScore;
                laneClearance = candidateClearance;
                exitDirection = facing;
            }
            candidateScore = ScoreFirstTouchLane(
                receiver, incomingDirection, movementDirection, facing,
                incomingDirection, opponents, out candidateClearance);
            if (candidateScore > bestLaneScore)
            {
                bestLaneScore = candidateScore;
                laneClearance = candidateClearance;
                exitDirection = incomingDirection;
            }
            candidateScore = ScoreFirstTouchLane(
                receiver, sideDirection, movementDirection, facing,
                incomingDirection, opponents, out candidateClearance);
            if (candidateScore > bestLaneScore)
            {
                bestLaneScore = candidateScore;
                laneClearance = candidateClearance;
                exitDirection = sideDirection;
            }
            candidateScore = ScoreFirstTouchLane(
                receiver, -sideDirection, movementDirection, facing,
                incomingDirection, opponents, out candidateClearance);
            if (candidateScore > bestLaneScore)
            {
                bestLaneScore = candidateScore;
                laneClearance = candidateClearance;
                exitDirection = -sideDirection;
            }
            if (nearestPressure != null && pressureDistance < 3.2f)
            {
                candidateScore = ScoreFirstTouchLane(
                    receiver, escapeDirection, movementDirection, facing,
                    incomingDirection, opponents, out candidateClearance);
                if (candidateScore > bestLaneScore)
                {
                    bestLaneScore = candidateScore;
                    laneClearance = candidateClearance;
                    exitDirection = escapeDirection;
                }
            }

            if (touchIntent == PrototypeFirstTouchIntent.Cushion)
                exitDirection = Vector3.Slerp(facing, exitDirection, 0.34f).normalized;
            else if (touchIntent == PrototypeFirstTouchIntent.Shield)
                exitDirection = Vector3.Slerp(
                    exitDirection, escapeDirection, 0.28f).normalized;
            else
                exitDirection.Normalize();

            float retainedSpeed;
            if (touchIntent == PrototypeFirstTouchIntent.TouchIntoSpace)
                retainedSpeed = Mathf.Lerp(0.30f, 0.48f, quality);
            else if (touchIntent == PrototypeFirstTouchIntent.TurnOut)
                retainedSpeed = Mathf.Lerp(0.22f, 0.38f, quality);
            else if (touchIntent == PrototypeFirstTouchIntent.Shield)
                retainedSpeed = Mathf.Lerp(0.16f, 0.07f, quality);
            else
                retainedSpeed = Mathf.Lerp(0.22f, 0.08f, quality);

            float carriedSpeed = Mathf.Max(
                0f, Vector3.Dot(receiver.CurrentVelocity, exitDirection));
            float carryRetention = touchIntent ==
                PrototypeFirstTouchIntent.TouchIntoSpace ? 0.72f :
                touchIntent == PrototypeFirstTouchIntent.TurnOut ? 0.48f : 0.22f;
            float outgoingPlanarSpeed = Mathf.Clamp(
                relativeIncomingSpeed * retainedSpeed +
                    carriedSpeed * carryRetention,
                0.05f, 4.8f);
            Vector3 targetVelocity = exitDirection * outgoingPlanarSpeed;
            float verticalRetention =
                receiveSurface == PrototypeReceiveSurface.InsideFoot ||
                receiveSurface == PrototypeReceiveSurface.OutsideFoot
                    ? Mathf.Lerp(0.34f, 0.12f, quality)
                    : Mathf.Lerp(0.16f, 0.05f, quality);
            targetVelocity.y = Mathf.Clamp(
                liveIncomingVelocity.y * verticalRetention,
                -0.75f, 0.80f);
            targetVelocity = Vector3.ClampMagnitude(targetVelocity, 4.8f);

            Vector3 contactPosition =
                receiver.GetReceiveSurfaceContactPosition(receiveSurface, touchFoot);
            float contactDistance = Vector3.Distance(ball.position, contactPosition);
            float physicalContactTolerance =
                receiveSurface == PrototypeReceiveSurface.InsideFoot ||
                receiveSurface == PrototypeReceiveSurface.OutsideFoot
                    ? GroundBallControlContactTolerance
                    : AerialBallControlContactTolerance;

            // Nomination range does not grant possession; actual surface contact does.
            if (contactDistance > physicalContactTolerance)
            {
                Debug.Log(
                    "[TF3D][FIRST-TOUCH] No physical contact for #" +
                    receiver.ShirtNumber + ", surface=" + receiveSurface +
                    ", distance=" + contactDistance.ToString("0.00") + "m.");
                return false;
            }

            if (ballBody.isKinematic)
                SetBallKinematic(false);

            Vector3 contactOffset = contactPosition - ball.position;
            if (contactOffset.sqrMagnitude < 0.0001f)
                contactOffset = Vector3.down * (BallRadius * 0.55f);
            contactOffset = Vector3.ClampMagnitude(
                contactOffset, BallRadius * 0.88f);

            // A fast ball arriving at a poorly-set receiver must not be
            // silently glued to his boot: shrink the correction under speed
            // stress so it deflects instead of instantly adopting the target
            // velocity, and reject control below when the bounce is wild.
            float bounceStress = speedStress * (1f - quality);
            float correctionLimit =
                Mathf.Lerp(5.5f, 18f, quality) * (1f - 0.55f * bounceStress);
            Vector3 velocityCorrection = Vector3.ClampMagnitude(
                targetVelocity - ballBody.linearVelocity,
                correctionLimit);
            Vector3 impulse = velocityCorrection * ballBody.mass;
            ballBody.AddForceAtPosition(
                impulse, ball.position + contactOffset, ForceMode.Impulse);

            ballBody.angularVelocity *= Mathf.Lerp(0.92f, 0.66f, quality);
            ballBody.angularVelocity = Vector3.ClampMagnitude(
                ballBody.angularVelocity, ballBody.maxAngularVelocity);

            receiver.BeginFirstTouch(
                liveIncomingVelocity, exitDirection, quality, touchFoot,
                ball.position, receiveSurface, touchIntent);
            // Keep the ball dynamic for exactly as long as the receiving-foot
            // cushioning animation is active; otherwise the next frame can snap
            // the ball to the carry anchor before the foot has completed its touch.
            firstTouchUntil = Time.time + Mathf.Lerp(0.34f, 0.20f, quality);
            // Ground-foot receives transition into live, contact-driven close
            // control. Aerial cushions remain under the dedicated landing flow.
            ballCarrierDribbleActive =
                receiveSurface == PrototypeReceiveSurface.InsideFoot ||
                receiveSurface == PrototypeReceiveSurface.OutsideFoot;
            if (ballCarrierDribbleActive)
            {
                dribbleControlLostAt = -1f;
                // Treat the measured reception as the first successful control
                // touch so the next live dribble naturally prefers the opposite boot.
                receiver.RegisterSuccessfulDribbleTouch(touchFoot);
                nextBallTouchTime = Time.time + 0.12f;
            }
            if (relativeIncomingSpeed > 10.5f && quality < 0.45f)
            {
                // Too hot, too poorly cushioned: the partial impulse above
                // deflects the ball and the cushion animation still plays,
                // but possession is not granted — it stays live for a contest.
                ballCarrierDribbleActive = false;
                Debug.Log(
                    "[TF3D][FIRST-TOUCH] Fast ball bounced off #" +
                    receiver.ShirtNumber + " (quality=" +
                    (quality * 100f).ToString("0") + ", relative speed=" +
                    relativeIncomingSpeed.ToString("0.0") + "m/s); no control granted.");
                return false;
            }
            Debug.Log("[TF3D][FIRST-TOUCH] Player #" + receiver.ShirtNumber +
                ", surface=" + receiveSurface +
                ", intent=" + touchIntent +
                ", foot=" + (touchFoot == PrototypeFootSide.Left ? "LEFT" : "RIGHT") +
                ", quality=" + (quality * 100f).ToString("0") +
                ", pressure=" +
                (pressureDistance == float.MaxValue
                    ? "none" : pressureDistance.ToString("0.0") + "m") +
                ", incoming angle=" + incomingAngle.ToString("0") +
                "deg, retained=" + (retainedSpeed * 100f).ToString("0") + "%.");
            return true;
        }

        private Vector3 BallPositionFor(PrototypeFootballerAgent owner)
        {
            // Physical sphere centre is one true ball radius above the pitch.
            // During a carry, alternate small touches across the player's stride
            // instead of pinning the ball to a rigid point in front of the torso.
            Vector3 forward = owner.FacingDirection;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = owner.IsHome ? Vector3.forward : Vector3.back;
            forward.Normalize();

            if (owner == ballOwner && ballCarrierDribbleActive &&
                !passInProgress && !shotInProgress)
            {
                // In a face-up carry, the chest can point at a defender while the
                // feet and ball move sideways. Keep the ball lead on the run vector.
                Vector3 carryDirection = owner.GetDesiredMovementDirection();
                carryDirection.y = 0f;
                if (carryDirection.sqrMagnitude < 0.001f)
                    carryDirection = forward;
                carryDirection.Normalize();
                Vector3 lateral = Vector3.Cross(Vector3.up, carryDirection).normalized;
                float phase = owner.GetGaitCycleProgress() * Mathf.PI * 2f;
                float speedBlend = Mathf.InverseLerp(
                    0f, 6.5f, owner.CurrentVelocity.magnitude);
                float facingTurnAngle = Mathf.Abs(Vector3.SignedAngle(
                    forward, carryDirection, Vector3.up));
                float sharpTurnBlend = Mathf.Clamp01(
                    Mathf.InverseLerp(30f, 100f, facingTurnAngle));
                float turnAwareLead = Mathf.Lerp(1f, 0.62f, sharpTurnBlend);
                // Keep the dribble lane inside anatomical boot reach. A sideways
                // face-up carry shortens the lead instead of stretching the leg
                // across the body; speed and stride still shape each touch.
                float forwardTouch =
                    (Mathf.Lerp(0.34f, 0.54f, speedBlend) +
                     Mathf.Cos(phase * 0.5f) * 0.016f) * turnAwareLead;
                float lateralTouch = Mathf.Sin(phase) *
                    Mathf.Lerp(0.035f, 0.060f, speedBlend) *
                    Mathf.Lerp(1f, 0.72f, sharpTurnBlend);
                return owner.transform.position + carryDirection * forwardTouch +
                    lateral * lateralTouch + Vector3.up * BallRadius;
            }

            // Keep the standing carrier's kick pocket near the planted foot.
            // A 0.65m lead stretched the leg chain before a pass or shot could start.
            return owner.transform.position +
                forward * 0.32f + Vector3.up * BallRadius;
        }

        private PrototypeFootballerAgent FindNearestPlayer(
            List<PrototypeFootballerAgent> team, Vector3 point)
        {
            if (team == null || team.Count == 0)
                return null;

            PrototypeFootballerAgent nearest = null;
            float bestDistance = float.MaxValue;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (IsPlayerSentOff(player))
                    continue;
                float distance =
                    (player.transform.position - point).sqrMagnitude;
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    nearest = player;
                }
            }
            // The goalkeeper is never sent off by the current tackle model, so
            // this fallback also keeps a legal restart taker available.
            return nearest != null ? nearest : team[0];
        }



        private float NearestOpponentDistance(
            List<PrototypeFootballerAgent> opponents, Vector3 position)
        {
            if (opponents == null || opponents.Count == 0)
                return 16f;

            float nearestDistance = float.MaxValue;
            for (int i = 0; i < opponents.Count; i++)
            {
                PrototypeFootballerAgent opponent = opponents[i];
                if (IsPlayerSentOff(opponent))
                    continue;

                nearestDistance = Mathf.Min(nearestDistance,
                    Vector3.Distance(position, opponent.transform.position));
            }
            return nearestDistance == float.MaxValue ? 16f : nearestDistance;
        }



        private float DistanceToMovementSegment(Vector3 point, Vector3 start, Vector3 end)
        {
            point.y = 0f;
            start.y = 0f;
            end.y = 0f;
            Vector3 segment = end - start;
            float lengthSquared = segment.sqrMagnitude;
            if (lengthSquared < 0.001f)
                return Vector3.Distance(point, start);

            float t = Mathf.Clamp01(Vector3.Dot(point - start, segment) / lengthSquared);
            Vector3 nearest = start + segment * t;
            return Vector3.Distance(point, nearest);
        }



        private static PrototypePlayerRole RoleForShirtNumber(int shirtNumber)
        {
            switch (shirtNumber)
            {
                case 1:
                case 12:
                    return PrototypePlayerRole.Goalkeeper;
                case 13:
                    return PrototypePlayerRole.CentreBack;
                case 14:
                    return PrototypePlayerRole.FullBack;
                case 15:
                    return PrototypePlayerRole.DefensiveMidfielder;
                case 16:
                    return PrototypePlayerRole.Winger;
                case 17:
                    return PrototypePlayerRole.Striker;
                case 2:
                case 5:
                    return PrototypePlayerRole.FullBack;
                case 3:
                case 4:
                    return PrototypePlayerRole.CentreBack;
                case 6:
                case 8:
                    return PrototypePlayerRole.CentralMidfielder;
                case 7:
                    return PrototypePlayerRole.DefensiveMidfielder;
                case 9:
                case 11:
                    return PrototypePlayerRole.Winger;
                default:
                    return PrototypePlayerRole.Striker;
            }
        }

        private PrototypeDecisionPlayer BuildDecisionPlayer(
            PrototypeFootballerAgent player)
        {
            PrototypePlayerRole role = player.Role;
            PrototypeDecisionPlayer decisionPlayer = new PrototypeDecisionPlayer();
            decisionPlayer.PlayerId = player.ShirtNumber;
            decisionPlayer.Role = role;
            decisionPlayer.Position = player.transform.position;
            decisionPlayer.HomePosition = player.HomePosition;
            decisionPlayer.Velocity = player.CurrentVelocity;
            decisionPlayer.FacingDirection = player.FacingDirection;
            decisionPlayer.MovementTarget = player.TargetPosition;
            decisionPlayer.HasMovementTarget = true;
            decisionPlayer.HasBall = player == ballOwner;
            decisionPlayer.IsGoalkeeper = role == PrototypePlayerRole.Goalkeeper;
            decisionPlayer.IsOnside = true;
            decisionPlayer.PreferredFoot =
                player.PreferredFoot == PrototypeFootSide.Left ? 0 : 1;
            decisionPlayer.FirstTouch = player.FirstTouchRating;
            decisionPlayer.WeakFootQuality = player.WeakFootQuality;

            // Fatigue and injury affect execution, not just running speed.
            // Keep the underlying squad ratings intact and derive effective
            // in-match values for passing, first touch, decisions and challenges.
            float fatigueFactor = Mathf.Lerp(0.76f, 1f, player.StaminaCondition);
            float injuryFactor = player.IsInjured
                ? Mathf.Lerp(1f, 0.72f, player.InjurySeverity) : 1f;
            float technicalFactor = fatigueFactor * injuryFactor;

            decisionPlayer.FirstTouch = player.FirstTouchRating * technicalFactor;
            decisionPlayer.Passing = player.PassingRating * technicalFactor;
            decisionPlayer.Vision = player.VisionRating * Mathf.Lerp(0.86f, 1f, player.StaminaCondition);
            decisionPlayer.Dribbling = player.DribblingRating * technicalFactor;
            decisionPlayer.Shooting = player.ShootingRating * technicalFactor;
            decisionPlayer.Pace = player.PaceRating * fatigueFactor * injuryFactor;
            decisionPlayer.Composure = player.ComposureRating * Mathf.Lerp(0.90f, 1f, player.StaminaCondition);
            decisionPlayer.Decisions = player.DecisionMakingRating * Mathf.Lerp(0.88f, 1f, player.StaminaCondition);
            decisionPlayer.Positioning = player.PositioningRating * Mathf.Lerp(0.94f, 1f, player.StaminaCondition);
            decisionPlayer.Tackling = player.TacklingRating * technicalFactor;
            decisionPlayer.Stamina = player.CurrentStaminaRating;
            decisionPlayer.Acceleration = player.AccelerationRating * fatigueFactor * injuryFactor;
            decisionPlayer.Agility = player.AgilityRating * fatigueFactor * injuryFactor;

            // Convert actual squad attributes into deterministic individual attack traits.
            decisionPlayer.DribbleTendency = Mathf.Clamp(
                player.DribblingRating * 0.42f +
                player.AgilityRating * 0.22f +
                player.PaceRating * 0.18f +
                player.DecisionMakingRating * 0.18f, 0f, 100f);
            decisionPlayer.ThroughPassTendency = Mathf.Clamp(
                player.VisionRating * 0.45f +
                player.PassingRating * 0.25f +
                player.DecisionMakingRating * 0.30f, 0f, 100f);
            decisionPlayer.ShootingTendency = Mathf.Clamp(
                player.ShootingRating * 0.65f +
                player.ComposureRating * 0.20f +
                player.DecisionMakingRating * 0.15f, 0f, 100f);
            decisionPlayer.CrossingTendency = Mathf.Clamp(
                player.PassingRating * 0.55f +
                player.VisionRating * 0.25f +
                player.WeakFootQuality * 0.20f, 0f, 100f);
            decisionPlayer.OffBallMovementTendency = Mathf.Clamp(
                player.PositioningRating * 0.45f +
                player.PaceRating * 0.20f +
                player.AccelerationRating * 0.20f +
                player.DecisionMakingRating * 0.15f, 0f, 100f);
            decisionPlayer.AttackingStyle = DetermineAttackingStyle(player, role);

            return decisionPlayer;
        }

        private static PrototypeAttackingPlayerStyle DetermineAttackingStyle(
            PrototypeFootballerAgent player, PrototypePlayerRole role)
        {
            if (player == null)
                return PrototypeAttackingPlayerStyle.Balanced;

            float passingVision = player.PassingRating + player.VisionRating;
            float dribblingAgility = player.DribblingRating + player.AgilityRating;
            float paceMovement = player.PaceRating + player.AccelerationRating;

            if ((role == PrototypePlayerRole.Winger ||
                 role == PrototypePlayerRole.FullBack) &&
                passingVision >= 132f)
                return PrototypeAttackingPlayerStyle.WideCreator;
            if (role == PrototypePlayerRole.Striker &&
                player.ShootingRating >= 68f)
                return PrototypeAttackingPlayerStyle.Finisher;
            if (paceMovement >= 145f &&
                player.PositioningRating >= 62f)
                return PrototypeAttackingPlayerStyle.DirectRunner;
            if (dribblingAgility >= 138f)
                return PrototypeAttackingPlayerStyle.BallCarrier;
            if (passingVision >= 138f &&
                player.DecisionMakingRating >= 65f)
                return PrototypeAttackingPlayerStyle.Playmaker;
            return PrototypeAttackingPlayerStyle.Balanced;
        }

        private static float FlatDistance(Vector3 a, Vector3 b)
        {
            a.y = 0f;
            b.y = 0f;
            return Vector3.Distance(a, b);
        }

        private static float NearestDecisionOpponentDistance(
            PrototypeDecisionPlayer[] opponents, Vector3 position)
        {
            if (opponents == null || opponents.Length == 0)
                return 18f;
            float nearest = float.MaxValue;
            for (int i = 0; i < opponents.Length; i++)
                nearest = Mathf.Min(nearest, FlatDistance(opponents[i].Position, position));
            return nearest == float.MaxValue ? 18f : nearest;
        }

        private static void ApplyOffsideFlags(
            PrototypeDecisionPlayer[] attackingTeam,
            PrototypeDecisionPlayer[] defendingTeam,
            Vector3 ballPosition,
            int attackDirection)
        {
            if (attackingTeam == null)
                return;

            int direction = attackDirection < 0 ? -1 : 1;
            float highestDefender = float.NegativeInfinity;
            float secondHighestDefender = float.NegativeInfinity;

            if (defendingTeam != null)
            {
                for (int i = 0; i < defendingTeam.Length; i++)
                {
                    float progress = direction * defendingTeam[i].Position.z;
                    if (progress > highestDefender)
                    {
                        secondHighestDefender = highestDefender;
                        highestDefender = progress;
                    }
                    else if (progress > secondHighestDefender)
                    {
                        secondHighestDefender = progress;
                    }
                }
            }

            // If fewer than two defenders are available, the goal line is the
            // fallback offside reference. The ball line always counts as well.
            if (float.IsNegativeInfinity(secondHighestDefender))
                secondHighestDefender = 52.5f;
            float offsideLine = Mathf.Max(
                direction * ballPosition.z, secondHighestDefender);

            for (int i = 0; i < attackingTeam.Length; i++)
            {
                PrototypeDecisionPlayer player = attackingTeam[i];
                float attackerProgress = direction * player.Position.z;
                player.IsOnside = attackerProgress <= 0f ||
                    attackerProgress <= offsideLine + 0.10f;
                attackingTeam[i] = player;
            }
        }

        private void ClearOffsideSnapshot()
        {
            offsideAtLastKick.Clear();
            offsideSnapshotValid = false;
            lastOffsideKicker = null;
        }

        private void CaptureOffsideSnapshot(
            bool attackingHomeTeam,
            PrototypeFootballerAgent kicker = null)
        {
            List<PrototypeFootballerAgent> attackers =
                attackingHomeTeam ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> defenders =
                attackingHomeTeam ? awayTeam : homeTeam;
            int direction = attackingHomeTeam ? 1 : -1;
            float ballProgress = direction * ball.position.z;
            float highestDefender = float.NegativeInfinity;
            float secondHighestDefender = float.NegativeInfinity;

            for (int i = 0; i < defenders.Count; i++)
            {
                PrototypeFootballerAgent defender = defenders[i];
                if (IsPlayerSentOff(defender))
                    continue;
                float progress = direction * defender.transform.position.z;
                if (progress > highestDefender)
                {
                    secondHighestDefender = highestDefender;
                    highestDefender = progress;
                }
                else if (progress > secondHighestDefender)
                {
                    secondHighestDefender = progress;
                }
            }

            if (float.IsNegativeInfinity(secondHighestDefender))
            {
                // With only one active opponent remaining, that player is the
                // last defender and therefore also the effective second-last
                // opponent for this reduced-player edge case.
                secondHighestDefender = float.IsNegativeInfinity(highestDefender)
                    ? GoalLineZ : highestDefender;
            }

            float offsideLine = Mathf.Max(ballProgress, secondHighestDefender);
            offsideAtLastKick.Clear();
            for (int i = 0; i < attackers.Count; i++)
            {
                PrototypeFootballerAgent attacker = attackers[i];
                if (IsPlayerSentOff(attacker))
                    continue;

                float attackerProgress = direction * attacker.transform.position.z;
                bool inOpponentHalf = attackerProgress > 0f;
                if (inOpponentHalf && attackerProgress > offsideLine + 0.10f)
                    offsideAtLastKick.Add(attacker.ShirtNumber);
            }

            offsideSnapshotHomeAttack = attackingHomeTeam;
            offsideSnapshotValid = true;
            lastOffsideKicker = kicker != null ? kicker : ballOwner;
            Debug.Log("[TF3D][OFFSIDE] Snapshot at kick: " +
                (attackingHomeTeam ? "HOME" : "AWAY") +
                ", line=" + offsideLine.ToString("0.0") +
                "m, attackers beyond line=" + offsideAtLastKick.Count + ".");
        }

        private void TryResolveOffsideInterference()
        {
            if (!offsideSnapshotValid || ball == null ||
                deadBallRestartInProgress || !ball.gameObject.activeInHierarchy)
                return;

            List<PrototypeFootballerAgent> attackers =
                offsideSnapshotHomeAttack ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> defenders =
                offsideSnapshotHomeAttack ? awayTeam : homeTeam;

            // Interference by touching/playing the ball or actively challenging
            // an opponent. Merely standing in an offside position is not penalized.
            for (int i = 0; i < attackers.Count; i++)
            {
                PrototypeFootballerAgent attacker = attackers[i];
                if (attacker == null || attacker == lastOffsideKicker ||
                    !offsideAtLastKick.Contains(attacker.ShirtNumber) ||
                    !attacker.gameObject.activeInHierarchy)
                    continue;

                float distanceToBall = Vector3.Distance(
                    attacker.transform.position + Vector3.up * 0.85f,
                    ball.position);
                if (ballOwner == attacker ||
                    (distanceToBall <= 0.95f && ball.position.y <= 2.45f))
                {
                    BeginOffsideRestart(
                        attacker, attacker.transform.position);
                    return;
                }

                if (ballOwner != null && ballOwner.IsHome != attacker.IsHome &&
                    FlatDistance(attacker.transform.position,
                        ballOwner.transform.position) <= 1.28f)
                {
                    BeginOffsideRestart(
                        attacker, attacker.transform.position);
                    return;
                }

                // Interfering with the goalkeeper's line of vision while a shot
                // is on target is also active involvement, even without a touch.
                if (shotInProgress && defenders.Count > 0)
                {
                    PrototypeFootballerAgent keeper = defenders[0];
                    if (keeper != null &&
                        FlatDistance(attacker.transform.position,
                            keeper.transform.position) <= 1.45f &&
                        FlatDistance(ball.position, keeper.transform.position) <= 14f)
                    {
                        Vector3 shotLine = ball.position - keeper.transform.position;
                        Vector3 attackerLine =
                            attacker.transform.position - keeper.transform.position;
                        if (shotLine.sqrMagnitude > 0.001f &&
                            Vector3.Dot(shotLine.normalized, attackerLine.normalized) > 0.90f)
                        {
                            BeginOffsideRestart(
                                attacker, attacker.transform.position);
                            return;
                        }
                    }
                }
            }
        }

        private bool CheckOffsideInterference(
            PrototypeFootballerAgent player, Vector3 interferencePoint)
        {
            if (!offsideSnapshotValid || player == null ||
                player == lastOffsideKicker ||
                player.IsHome != offsideSnapshotHomeAttack ||
                !offsideAtLastKick.Contains(player.ShirtNumber))
                return false;

            // The position alone is not an offence. The whistle is issued only
            // when the player actually attempts to play/touch the ball, challenges
            // an opponent for it, or gains an advantage from the deflection.
            BeginOffsideRestart(player, interferencePoint);
            return true;
        }

        private void BeginOffsideRestart(
            PrototypeFootballerAgent offendingPlayer,
            Vector3 offencePosition)
        {
            if (offendingPlayer == null)
                return;

            bool restartHome = !offendingPlayer.IsHome;
            int attackDirection = restartHome ? 1 : -1;
            Vector3 restartPosition = new Vector3(
                Mathf.Clamp(offencePosition.x, -30f, 30f),
                0f,
                Mathf.Clamp(offencePosition.z, -49f, 49f));

            ClearOffsideSnapshot();
            if (advantageActive)
                CompleteAdvantage(true);
            else
                ClearAdvantageState();
            StopAllCoroutines();
            challengeResolutionInProgress = false;
            aerialResolutionInProgress = false;
            passInProgress = false;
            ballOwner = null;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            shotInProgress = false;
            goalAwardedForCurrentShot = false;
            shotGoalkeeperContact = false;
            shotGoalkeeperCaught = false;
            shotDefenderBlocked = false;
            looseBall = false;
            looseBallStartedAt = -1f;
            homePossession = restartHome;
            lastTouchHomeTeam = !restartHome;
            deadBallRestartInProgress = true;

            if (ballBody != null)
            {
                SetBallKinematic(true);
                SetBallPosition(restartPosition + Vector3.up * BallRadius);
            }

            string card = ApplyPendingAdvantageDiscipline();
            lastActionLabel = string.IsNullOrEmpty(card)
                ? "OFFSIDE — INDIRECT FREE KICK"
                : card + " — OFFSIDE INDIRECT FREE KICK";
            TryMakeAutomaticSubstitutions();
            Debug.Log("[TF3D][OFFSIDE] Active offside by " +
                (offendingPlayer.IsHome ? "HOME" : "AWAY") +
                " #" + offendingPlayer.ShirtNumber +
                "; indirect free kick at " + restartPosition + ".");
            StartCoroutine(ExecuteOffsideRestart(
                restartHome, restartPosition, attackDirection));
        }

        private IEnumerator ExecuteOffsideRestart(
            bool restartHome, Vector3 restartPosition, int attackDirection)
        {
            yield return new WaitForSeconds(0.42f);
            List<PrototypeFootballerAgent> team =
                restartHome ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> opponents =
                restartHome ? awayTeam : homeTeam;
            PrototypeFootballerAgent taker =
                FindBestSetPieceTaker(team, false);
            if (taker == null || ball == null || ballBody == null)
            {
                deadBallRestartInProgress = false;
                yield break;
            }

            Vector3 kickStart = restartPosition + Vector3.up * BallRadius;
            PrototypeFootballerAgent receiver = FindBestRestartOutlet(
                team, opponents, taker, restartPosition, 4.5f, 18f);
            Vector3 target = receiver != null
                ? receiver.transform.position + receiver.CurrentVelocity * 0.04f
                : restartPosition + Vector3.forward * (attackDirection * 9f);
            target.y = BallRadius;

            taker.SetTarget(taker.transform.position);
            taker.PrepareForKick(target - taker.transform.position);
            SetBallPosition(kickStart);
            bool kickStarted = taker.BeginKick(
                taker.SelectKickFoot(kickStart), kickStart, 0.62f, 0.55f, 0.56f);
            float wait = 0f;
            while (kickStarted && !taker.KickContactTriggered && wait < 0.95f)
            {
                SetBallPosition(taker.KickBallWorldPosition);
                wait += Time.deltaTime;
                yield return null;
            }
            if (kickStarted && !taker.KickContactTriggered)
                taker.CancelKick();
            else if (kickStarted)
                kickStart = taker.KickBallWorldPosition;

            SetBallPosition(kickStart);
            CaptureOffsideSnapshot(restartHome, taker);
            Vector3 launch = SolveBallLaunchVelocity(
                kickStart, target, 0.70f, 18f,
                taker.SelectKickFoot(kickStart),
                taker.PassingRating / 100f, false);
            SetBallKinematic(false);
            ballBody.linearVelocity = launch;
            ApplyBootStrikeSpin(
                taker.SelectKickFoot(kickStart), target - kickStart,
                launch.magnitude, taker.PassingRating / 100f, false);
            lastTouchHomeTeam = restartHome;
            homePossession = restartHome;
            ballOwner = null;
            intendedReceiver = null;
            looseBall = true;
            looseBallStartedAt = Time.time;
            deadBallRestartInProgress = false;
            lastActionLabel = "OFFSIDE INDIRECT FREE KICK — BALL LIVE";
            nextTacticalDecisionTime = Time.time + 0.05f;
            UpdateTacticalMovement();
        }

        private static float EstimateDecisionArrivalTime(
            PrototypeDecisionPlayer player, Vector3 target)
        {
            Vector3 toTarget = target - player.Position;
            toTarget.y = 0f;
            float distance = toTarget.magnitude;
            float maxSpeed = Mathf.Lerp(4.8f, 7.8f,
                Mathf.Clamp01(player.Pace / 100f));
            float acceleration = Mathf.Lerp(3.2f, 8.5f,
                Mathf.Clamp01(player.Acceleration / 100f));
            float currentSpeed = player.Velocity.magnitude;
            float turnPenalty = 0f;

            if (currentSpeed > 0.35f && distance > 0.1f)
            {
                float angle = Vector3.Angle(player.Velocity, toTarget);
                turnPenalty = angle / 180f * Mathf.Lerp(
                    0.42f, 0.18f, Mathf.Clamp01(player.Agility / 100f));
            }

            float accelerateDistance = Mathf.Max(0f,
                (maxSpeed * maxSpeed - currentSpeed * currentSpeed) /
                (2f * Mathf.Max(0.1f, acceleration)));
            float travelTime;
            if (distance <= accelerateDistance)
            {
                float discriminant = currentSpeed * currentSpeed +
                    2f * acceleration * distance;
                travelTime = (Mathf.Sqrt(discriminant) - currentSpeed) /
                    Mathf.Max(0.1f, acceleration);
            }
            else
            {
                float accelerateTime = Mathf.Max(0f,
                    (maxSpeed - currentSpeed) / Mathf.Max(0.1f, acceleration));
                travelTime = accelerateTime +
                    (distance - accelerateDistance) / Mathf.Max(0.1f, maxSpeed);
            }

            return travelTime + turnPenalty + 0.12f;
        }

        private PrototypeTeamTacticalPlan GetCachedTeamTacticalPlan(
            bool teamIsHome,
            PrototypeDecisionPlayer[] team,
            PrototypeDecisionPlayer[] opponents,
            Vector3 ballPosition,
            Vector3 ballVelocity,
            int attackDirection,
            bool teamHasPossession)
        {
            // Keep a chosen combination stable long enough to complete its first
            // and second pass. Ball movement still forces a refresh after a longer
            // carry or a major change of attacking phase.
            const float assignmentHoldSeconds = 2.20f;
            const float combinationHoldSeconds = 3.35f;
            const float forceRefreshDistance = 13f;

            bool initialized = teamIsHome
                ? homeTeamPlanInitialized : awayTeamPlanInitialized;
            bool cachedPossession = teamIsHome
                ? homeTeamPlanPossession : awayTeamPlanPossession;
            Vector3 cachedBall = teamIsHome
                ? homeTeamPlanBallPosition : awayTeamPlanBallPosition;
            float nextRefresh = teamIsHome
                ? homeTeamPlanNextRefresh : awayTeamPlanNextRefresh;

            bool possessionChanged = cachedPossession != teamHasPossession;
            bool ballMovedFar = FlatDistance(cachedBall, ballPosition) >= forceRefreshDistance;
            bool activeCombinationWindow = initialized &&
                teamHasPossession && cachedPossession &&
                Time.time < nextRefresh &&
                (teamIsHome
                    ? homeTeamPlanCache.AttackPattern != PrototypeAttackPattern.Direct
                    : awayTeamPlanCache.AttackPattern != PrototypeAttackPattern.Direct);

            // Do not discard a coordinated pattern in the middle of its first pass.
            // A possession change, expiry or a major movement outside an active
            // combination window still rebuilds the plan immediately.
            bool refresh = !initialized ||
                Time.time >= nextRefresh ||
                possessionChanged ||
                (ballMovedFar && !activeCombinationWindow);

            if (refresh)
            {
                PrototypeTeamTacticalPlan nextPlan = BuildTeamTacticalPlan(
                    team, opponents, ballPosition, ballVelocity,
                    attackDirection, teamHasPossession);
                if (teamHasPossession)
                {
                    Debug.Log("[TF3D][ATTACK] " +
                        (teamIsHome ? "HOME" : "AWAY") +
                        " runners: striker=" + nextPlan.StrikerRunnerId +
                        ", overlap=" + nextPlan.OverlapRunnerId +
                        ", underlap=" + nextPlan.UnderlapRunnerId +
                        ", between-lines=" + nextPlan.BetweenLinesRunnerId +
                        ", far-post=" + nextPlan.FarPostRunnerId +
                        ", link=" + nextPlan.CombinationReceiverId +
                        ", third-man=" + nextPlan.ThirdManRunnerId +
                        ", triangle-left=" + nextPlan.TriangleLeftId +
                        ", triangle-right=" + nextPlan.TriangleRightId +
                        ", inside-runner=" + nextPlan.InsideRunnerId +
                        ", decoy=" + nextPlan.DecoyRunnerId +
                        ", outlet=" + nextPlan.CombinationOutletId +
                        ", box-near=" + nextPlan.NearPostRunnerId +
                        ", box-spot=" + nextPlan.PenaltySpotRunnerId +
                        ", box-far=" + nextPlan.FarPostRunnerId +
                        ", box-cutback=" + nextPlan.CutbackEdgeRunnerId +
                        ", rebound=" + nextPlan.ReboundRunnerId +
                        ", second-ball=" + nextPlan.SecondBallRunnerId +
                        ", predicted=" + nextPlan.PredictedCarrierAction +
                        ", predicted-receiver=" + nextPlan.PredictedReceiverId +
                        ", wall-pass=" + nextPlan.WallPassInitiatorId +
                        "->" + nextPlan.WallPassLinkId +
                        ", phase=" + nextPlan.Phase +
                        ", pattern=" + nextPlan.AttackPattern +
                        ", counter=" + nextPlan.IsCounterAttack + ".");
                }
                float holdSeconds =
                    nextPlan.AttackPattern == PrototypeAttackPattern.FourPlayerCombination ||
                    nextPlan.AttackPattern == PrototypeAttackPattern.PositionalRotation ||
                    nextPlan.AttackPattern == PrototypeAttackPattern.WallPass
                        ? combinationHoldSeconds : assignmentHoldSeconds;
                if (teamIsHome)
                {
                    homeTeamPlanCache = nextPlan;
                    homeTeamPlanBallPosition = ballPosition;
                    homeTeamPlanPossession = teamHasPossession;
                    homeTeamPlanNextRefresh = Time.time + holdSeconds;
                    homeTeamPlanInitialized = true;
                }
                else
                {
                    awayTeamPlanCache = nextPlan;
                    awayTeamPlanBallPosition = ballPosition;
                    awayTeamPlanPossession = teamHasPossession;
                    awayTeamPlanNextRefresh = Time.time + holdSeconds;
                    awayTeamPlanInitialized = true;
                }
            }

            return teamIsHome ? homeTeamPlanCache : awayTeamPlanCache;
        }

        private PrototypeTeamTacticalPlan BuildTeamTacticalPlan(
            PrototypeDecisionPlayer[] team,
            PrototypeDecisionPlayer[] opponents,
            Vector3 ballPosition,
            Vector3 ballVelocity,
            int attackDirection,
            bool teamHasPossession)
        {
            PrototypeTeamTacticalPlan plan = new PrototypeTeamTacticalPlan();
            plan.PrimaryPresserId = -1;
            plan.CoverShadowId = -1;
            plan.OverlapRunnerId = -1;
            plan.UnderlapRunnerId = -1;
            plan.BetweenLinesRunnerId = -1;
            plan.StrikerRunnerId = -1;
            plan.FarPostRunnerId = -1;
            plan.CombinationReceiverId = -1;
            plan.ThirdManRunnerId = -1;
            plan.CombinationOutletId = -1;
            plan.TriangleLeftId = -1;
            plan.TriangleRightId = -1;
            plan.InsideRunnerId = -1;
            plan.RotationSupportId = -1;
            plan.DecoyRunnerId = -1;
            plan.AttackingSide = ballPosition.x >= 0f ? 1 : -1;
            plan.AttackPattern = PrototypeAttackPattern.Direct;
            plan.CoverShadowThreatId = -1;
            plan.CoverShadowTarget = ballPosition;
            plan.DefensiveBalancerId = -1;
            plan.DefensiveBalancerTarget = ballPosition;
            plan.WidthInstruction = Mathf.Clamp01(attackWidthInstruction);
            plan.DirectnessInstruction = Mathf.Clamp01(attackDirectnessInstruction);
            plan.TempoInstruction = Mathf.Clamp01(attackTempoInstruction);
            plan.DribbleFreedomInstruction = Mathf.Clamp01(attackDribbleFreedomInstruction);
            plan.CrossingInstruction = Mathf.Clamp01(attackCrossingInstruction);

            if (team == null || team.Length == 0)
                return plan;

            int direction = attackDirection < 0 ? -1 : 1;
            Vector3 ownGoal = new Vector3(0f, 0f, -direction * GoalLineZ);
            plan.IsCounterAttack = teamHasPossession &&
                direction * ballPosition.z < -7f &&
                (opponents == null ||
                 NearestDecisionOpponentDistance(opponents, ballPosition) > 10f);

            if (!teamHasPossession)
            {
                Vector3 predictedBall = ballPosition + ballVelocity * 0.16f;
                float fastestArrival = float.MaxValue;
                for (int i = 0; i < team.Length; i++)
                {
                    PrototypeDecisionPlayer defender = team[i];
                    if (defender.IsGoalkeeper)
                        continue;

                    float arrival = EstimateDecisionArrivalTime(defender, predictedBall);
                    float pressReadiness =
                        defender.Tackling * 0.0018f +
                        defender.Decisions * 0.0010f +
                        defender.Positioning * 0.0009f +
                        defender.Acceleration * 0.0007f +
                        defender.Pace * 0.0006f;
                    float roleBias =
                        defender.Role == PrototypePlayerRole.DefensiveMidfielder ? -0.12f :
                        defender.Role == PrototypePlayerRole.CentralMidfielder ? -0.05f :
                        defender.Role == PrototypePlayerRole.CentreBack ? -0.03f :
                        defender.Role == PrototypePlayerRole.Striker ? 0.10f :
                        defender.Role == PrototypePlayerRole.Winger ? 0.06f : 0f;
                    float selectionCost = arrival + roleBias - pressReadiness;
                    if (selectionCost < fastestArrival)
                    {
                        fastestArrival = selectionCost;
                        plan.PrimaryPresserId = defender.PlayerId;
                    }
                }

                // The cover-shadow target lies between the carrier and the most
                // dangerous forward option, not simply beside the ball.
                int carrierPlayerId = -1;
                float nearestCarrierDistance = float.MaxValue;
                if (opponents != null)
                {
                    for (int i = 0; i < opponents.Length; i++)
                    {
                        float distance = FlatDistance(opponents[i].Position, ballPosition);
                        if (distance < nearestCarrierDistance)
                        {
                            nearestCarrierDistance = distance;
                            carrierPlayerId = opponents[i].PlayerId;
                        }
                    }
                }
                PrototypeDecisionPlayer threat = default(PrototypeDecisionPlayer);
                bool hasThreat = false;
                float bestThreatScore = float.MinValue;
                if (opponents != null)
                {
                    for (int i = 0; i < opponents.Length; i++)
                    {
                        PrototypeDecisionPlayer candidate = opponents[i];
                        if (candidate.PlayerId == carrierPlayerId ||
                            candidate.IsGoalkeeper)
                            continue;

                        float forwardProgress = -direction *
                            (candidate.Position.z - ballPosition.z);
                        if (forwardProgress < -2f)
                            continue;

                        float separation = FlatDistance(
                            candidate.Position, ballPosition);
                        float centralLane = Mathf.Abs(candidate.Position.x) < 14f ? 3f : 0f;
                        float threatScore = Mathf.Clamp(forwardProgress, -2f, 20f) * 0.65f +
                            centralLane - separation * 0.16f +
                            candidate.Decisions * 0.025f;
                        if (threatScore > bestThreatScore)
                        {
                            bestThreatScore = threatScore;
                            threat = candidate;
                            hasThreat = true;
                        }
                    }
                }

                plan.CoverShadowThreatId = hasThreat ? threat.PlayerId : -1;
                Vector3 shadowTarget = hasThreat
                    ? Vector3.Lerp(ballPosition, threat.Position, 0.43f)
                    : ballPosition + new Vector3(0f, 0f, -direction * 4f);
                shadowTarget.y = 0f;

                float bestCoverArrival = float.MaxValue;
                for (int i = 0; i < team.Length; i++)
                {
                    PrototypeDecisionPlayer defender = team[i];
                    if (defender.IsGoalkeeper ||
                        defender.PlayerId == plan.PrimaryPresserId)
                        continue;

                    float roleBias = defender.Role == PrototypePlayerRole.DefensiveMidfielder
                        ? -0.35f
                        : defender.Role == PrototypePlayerRole.CentralMidfielder
                            ? -0.16f
                            : defender.Role == PrototypePlayerRole.CentreBack
                                ? -0.08f : 0.12f;
                    float arrival = EstimateDecisionArrivalTime(defender, shadowTarget) + roleBias;
                    if (arrival < bestCoverArrival)
                    {
                        bestCoverArrival = arrival;
                        plan.CoverShadowId = defender.PlayerId;
                    }
                }

                plan.CoverShadowTarget = Vector3.ClampMagnitude(
                    shadowTarget, 100f);

                // The third defender balances the press triangle 5-8 metres
                // behind the ball, protecting the central lane and far-side switch.
                float balanceDepth = Mathf.Clamp(
                    FlatDistance(ballPosition, ownGoal) * 0.16f, 5f, 8f);
                Vector3 balancerTarget = ballPosition -
                    Vector3.forward * (direction * balanceDepth);
                balancerTarget.x = Mathf.Clamp(ballPosition.x * 0.30f, -9f, 9f);
                balancerTarget.z = Mathf.Clamp(balancerTarget.z, -49f, 49f);

                float bestBalancerCost = float.MaxValue;
                for (int i = 0; i < team.Length; i++)
                {
                    PrototypeDecisionPlayer defender = team[i];
                    if (defender.IsGoalkeeper ||
                        defender.PlayerId == plan.PrimaryPresserId ||
                        defender.PlayerId == plan.CoverShadowId)
                        continue;

                    float roleBias =
                        defender.Role == PrototypePlayerRole.CentreBack ? -0.24f :
                        defender.Role == PrototypePlayerRole.DefensiveMidfielder ? -0.18f :
                        defender.Role == PrototypePlayerRole.FullBack ? -0.08f :
                        defender.Role == PrototypePlayerRole.CentralMidfielder ? -0.04f :
                        defender.Role == PrototypePlayerRole.Winger ? 0.16f : 0.22f;
                    float decisionBonus =
                        defender.Positioning * 0.0012f +
                        defender.Decisions * 0.0008f;
                    float arrival = EstimateDecisionArrivalTime(
                        defender, balancerTarget);
                    float selectionCost = arrival + roleBias - decisionBonus;
                    if (selectionCost < bestBalancerCost)
                    {
                        bestBalancerCost = selectionCost;
                        plan.DefensiveBalancerId = defender.PlayerId;
                    }
                }

                plan.DefensiveBalancerTarget = balancerTarget;
                return plan;
            }

            int ballSide = Mathf.Abs(ballPosition.x) > 2f
                ? (ballPosition.x > 0f ? 1 : -1) : 1;
            float bestScore = float.MinValue;

            // Choose one full-back on the ball side for an outside overlap.
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.Role != PrototypePlayerRole.FullBack)
                    continue;
                int playerSide = player.HomePosition.x >= 0f ? 1 : -1;
                float score = player.Pace * 0.45f + player.Stamina * 0.25f +
                    player.Decisions * 0.15f -
                    Mathf.Abs(player.Position.x - ballPosition.x) * 0.18f;
                if (playerSide == ballSide)
                    score += 12f;
                if (score > bestScore)
                {
                    bestScore = score;
                    plan.OverlapRunnerId = player.PlayerId;
                }
            }

            // One central or attacking midfielder attacks the inside channel.
            bestScore = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.PlayerId == plan.OverlapRunnerId ||
                    (player.Role != PrototypePlayerRole.CentralMidfielder &&
                     player.Role != PrototypePlayerRole.AttackingMidfielder))
                    continue;

                float score = player.Vision * 0.22f +
                    player.Decisions * 0.26f +
                    player.Agility * 0.16f -
                    FlatDistance(player.Position, ballPosition) * 0.12f;
                if (player.Role == PrototypePlayerRole.AttackingMidfielder)
                    score += 5f;
                if (score > bestScore)
                {
                    bestScore = score;
                    plan.UnderlapRunnerId = player.PlayerId;
                }
            }

            // A second midfielder occupies the pocket between the lines.
            bestScore = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.PlayerId == plan.OverlapRunnerId ||
                    player.PlayerId == plan.UnderlapRunnerId ||
                    (player.Role != PrototypePlayerRole.CentralMidfielder &&
                     player.Role != PrototypePlayerRole.AttackingMidfielder))
                    continue;

                float score = player.Positioning * 0.25f +
                    player.Decisions * 0.24f +
                    player.Vision * 0.20f;
                if (player.Role == PrototypePlayerRole.AttackingMidfielder)
                    score += 4f;
                if (score > bestScore)
                {
                    bestScore = score;
                    plan.BetweenLinesRunnerId = player.PlayerId;
                }
            }

            // The central striker is a dedicated runner, separate from the far-post
            // winger. Choose the most suitable forward and keep them in the central lane.
            bestScore = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.IsGoalkeeper || player.Role != PrototypePlayerRole.Striker)
                    continue;

                float score = player.Positioning * 0.34f +
                    player.Pace * 0.28f +
                    player.Decisions * 0.22f +
                    player.Acceleration * 0.16f -
                    FlatDistance(player.Position, ballPosition) * 0.08f;
                if (score > bestScore)
                {
                    bestScore = score;
                    plan.StrikerRunnerId = player.PlayerId;
                }
            }

            // A winger attacks the far post. Do not assign the central striker here:
            // doing so used to pull the only natural forward away from the scoring lane.
            bestScore = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.PlayerId == plan.OverlapRunnerId ||
                    player.PlayerId == plan.UnderlapRunnerId ||
                    player.PlayerId == plan.BetweenLinesRunnerId ||
                    player.Role != PrototypePlayerRole.Winger)
                    continue;

                int playerSide = player.HomePosition.x >= 0f ? 1 : -1;
                float score = player.Pace * 0.24f +
                    player.Positioning * 0.42f +
                    player.Decisions * 0.16f;
                if (player.Role == PrototypePlayerRole.Winger &&
                    playerSide == -ballSide)
                    score += 10f;
                if (score > bestScore)
                {
                    bestScore = score;
                    plan.FarPostRunnerId = player.PlayerId;
                }
            }

            PrototypeAttackPatternCoordinator.Coordinate(
                ref plan, team, opponents, ballPosition, direction);
            return plan;
        }

        private PrototypeDecisionPlayer[] BuildActiveDecisionPlayers(
            List<PrototypeFootballerAgent> team)
        {
            if (team == null || team.Count == 0)
                return EmptyDecisionPlayers;

            bool isHomeTeam = object.ReferenceEquals(team, homeTeam);
            bool isAwayTeam = object.ReferenceEquals(team, awayTeam);
            if (!isHomeTeam && !isAwayTeam)
                throw new System.InvalidOperationException(
                    "Decision snapshots must come from the active home or away roster.");

            int activeCount = 0;
            for (int i = 0; i < team.Count; i++)
            {
                if (!IsPlayerSentOff(team[i]))
                    activeCount++;
            }

            if (activeCount == 0)
                return EmptyDecisionPlayers;

            PrototypeDecisionPlayer[] buffer = isHomeTeam
                ? homeDecisionPlayerBuffer : awayDecisionPlayerBuffer;
            if (buffer == null || buffer.Length != activeCount)
            {
                buffer = new PrototypeDecisionPlayer[activeCount];
                if (isHomeTeam)
                    homeDecisionPlayerBuffer = buffer;
                else
                    awayDecisionPlayerBuffer = buffer;
            }

            int writeIndex = 0;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (!IsPlayerSentOff(player))
                    buffer[writeIndex++] = BuildDecisionPlayer(player);
            }

            return buffer;
        }

        private PrototypeFootballDecisionContext BuildBallCarrierDecisionContext(
            PrototypeFootballerAgent owner,
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> opponents,
            bool teamIsHome,
            float matchMinute,
            Vector3 ballPosition,
            Vector3 ballVelocity)
        {
            PrototypeDecisionPlayer[] teammateData =
                BuildActiveDecisionPlayers(team);
            PrototypeDecisionPlayer[] opponentData =
                BuildActiveDecisionPlayers(opponents);

            int direction = teamIsHome ? 1 : -1;
            ApplyOffsideFlags(teammateData, opponentData, ballPosition, direction);

            PrototypeFootballDecisionContext context =
                new PrototypeFootballDecisionContext();
            context.Self = BuildDecisionPlayer(owner);
            context.Teammates = teammateData;
            context.Opponents = opponentData;
            context.BallPosition = ballPosition;
            context.BallVelocity = ballVelocity;
            context.OwnGoalPosition = new Vector3(
                0f, 0f, teamIsHome ? -52.5f : 52.5f);
            context.OpponentGoalPosition = new Vector3(
                0f, 0f, teamIsHome ? 52.5f : -52.5f);
            context.AttackDirection = direction;
            context.TeamHasPossession = true;
            context.SelfHasBall = true;
            context.MatchMinute = matchMinute;
            context.TeamPlan = GetCachedTeamTacticalPlan(
                teamIsHome: owner.IsHome,
                team: teammateData,
                opponents: opponentData,
                ballPosition: ballPosition,
                ballVelocity: ballVelocity,
                attackDirection: direction,
                teamHasPossession: true);
            return context;
        }

        private PrototypeFootballerAgent FindTeamPlayerById(
            List<PrototypeFootballerAgent> team, int playerId)
        {
            if (team == null || playerId < 0)
                return null;
            for (int i = 0; i < team.Count; i++)
                if (!IsPlayerSentOff(team[i]) &&
                    team[i].ShirtNumber == playerId)
                    return team[i];
            return null;
        }

        private PrototypeFootballerAgent FindBestReceiverForPoint(
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> opponents,
            PrototypeDecisionPlayer[] decisionTeam,
            PrototypeFootballerAgent passer,
            Vector3 targetPoint)
        {
            PrototypeFootballerAgent best = null;
            float bestScore = float.MinValue;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent candidate = team[i];
                if (IsPlayerSentOff(candidate) || candidate == passer ||
                    candidate.Role == PrototypePlayerRole.Goalkeeper)
                    continue;

                bool onside = true;
                for (int decisionIndex = 0; decisionIndex < decisionTeam.Length; decisionIndex++)
                {
                    if (decisionTeam[decisionIndex].PlayerId == candidate.ShirtNumber)
                    {
                        onside = decisionTeam[decisionIndex].IsOnside;
                        break;
                    }
                }
                if (!onside)
                    continue;

                float targetDistance = Vector3.Distance(
                    candidate.transform.position, targetPoint);
                float opponentSpace = NearestOpponentDistance(
                    opponents, candidate.transform.position);
                float crowdPenalty = 0f;
                for (int j = 0; j < team.Count; j++)
                {
                    if (IsPlayerSentOff(team[j]) ||
                        team[j] == candidate || team[j] == passer)
                        continue;
                    float gap = Vector3.Distance(
                        candidate.transform.position, team[j].transform.position);
                    if (gap < 3.2f)
                        crowdPenalty += (3.2f - gap) * 0.65f;
                }

                float score = -targetDistance * 0.72f +
                    Mathf.Min(opponentSpace, 12f) * 0.85f -
                    crowdPenalty +
                    candidate.PaceRating * 0.025f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = candidate;
                }
            }
            return best;
        }

        private float EstimatePassFlightTime(
            PrototypeFootballerAgent passer,
            PrototypeFootballerAgent receiver,
            List<PrototypeFootballerAgent> opponents,
            float distance,
            PrototypeFootballAction action,
            float strikeQuality)
        {
            if (distance < 0.05f)
                return 0f;

            // Receiver prediction and the released ball must use the same flight
            // profile. Long switches and crosses are airborne; through balls,
            // cutbacks and ordinary passes use the ground-roll solver.
            bool lofted = action == PrototypeFootballAction.Cross ||
                (action == PrototypeFootballAction.SwitchPlay && distance > 17f);
            if (lofted)
            {
                float baseSpeed = action == PrototypeFootballAction.Cross ? 16.0f : 18.5f;
                float loftedSpeed = baseSpeed *
                    Mathf.Lerp(0.88f, 1.10f, passer.PassingRating / 100f) *
                    Mathf.Lerp(0.84f, 1f, strikeQuality);
                return Mathf.Clamp(
                    distance / Mathf.Max(7f, loftedSpeed), 0.48f, 2.15f);
            }

            float desiredArrivalSpeed = CalculateGroundPassArrivalSpeed(
                passer, receiver, opponents, distance, strikeQuality, action);
            float flightTime = EstimateGroundPassFlightTime(
                distance, desiredArrivalSpeed, 20f);
            return flightTime;
        }

        private Vector3 PredictPassReceiverTarget(
            PrototypeFootballerAgent receiver,
            Vector3 tacticalReceivePoint,
            Vector3 ballStart,
            PrototypeFootballAction action,
            float kickContactDelay,
            PrototypeFootballerAgent passer,
            List<PrototypeFootballerAgent> opponents,
            float strikeQuality)
        {
            if (receiver == null || passer == null)
                return tacticalReceivePoint;

            Vector3 receiverPosition = receiver.transform.position;
            receiverPosition.y = 0f;
            Vector3 receiverVelocity = receiver.CurrentVelocity;
            receiverVelocity.y = 0f;

            Vector3 tacticalOffset = tacticalReceivePoint - receiverPosition;
            tacticalOffset.y = 0f;
            tacticalOffset = Vector3.ClampMagnitude(
                tacticalOffset,
                action == PrototypeFootballAction.ThroughPass ? 3.0f : 2.2f);

            Vector3 runDirection = tacticalOffset.sqrMagnitude > 0.04f
                ? tacticalOffset.normalized
                : (receiverVelocity.sqrMagnitude > 0.04f
                    ? receiverVelocity.normalized : Vector3.zero);
            float acceleration = Mathf.Lerp(
                4f, 8f, receiver.AccelerationRating / 100f);
            float maximumSpeed = receiver.MovementSpeed *
                Mathf.Lerp(0.76f, 1f, receiver.StaminaCondition);
            // Ordinary passes lead the receiver into his running lane (the
            // velocity lead is still clamped far below a through ball's), so
            // a moving teammate meets the ball on the move instead of
            // receiving it standing at his starting point.
            float maximumLead = action == PrototypeFootballAction.ThroughPass
                ? 3.2f : 1.80f;
            float tacticalLeadWeight = action == PrototypeFootballAction.ThroughPass
                ? 0.24f : 0.08f;

            Vector3 predicted = tacticalReceivePoint;
            float targetDistance = FlatDistance(ballStart, predicted);
            // Re-evaluate the exact drag-aware ball time after moving the target.
            // This couples receiver acceleration and ball travel rather than using
            // a fixed average-speed guess unrelated to the live ground-pass solver.
            for (int iteration = 0; iteration < 3; iteration++)
            {
                float flightTime = EstimatePassFlightTime(
                    passer, receiver, opponents, targetDistance, action, strikeQuality);
                float leadTime = Mathf.Clamp(
                    kickContactDelay + flightTime, 0.12f, 2.10f);

                Vector3 desiredVelocity = runDirection * maximumSpeed;
                Vector3 projectedVelocity = Vector3.MoveTowards(
                    receiverVelocity, desiredVelocity, acceleration * leadTime);
                Vector3 averageVelocity =
                    (receiverVelocity + projectedVelocity) * 0.5f;
                Vector3 velocityLead = Vector3.ClampMagnitude(
                    averageVelocity * leadTime, maximumLead);

                predicted = receiverPosition +
                    velocityLead + tacticalOffset * tacticalLeadWeight;
                predicted.x = Mathf.Clamp(predicted.x, -31f, 31f);
                predicted.z = Mathf.Clamp(predicted.z, -49f, 49f);
                predicted.y = 0f;
                targetDistance = FlatDistance(ballStart, predicted);
            }

            return predicted;
        }

        private PrototypeFootballerAgent FindPassInterceptor(
            List<PrototypeFootballerAgent> defenders,
            Vector3 ballPosition,
            PrototypeFootballerAgent intendedReceiver)
        {
            if (defenders == null || ballPosition.y > 1.82f)
                return null;

            PrototypeFootballerAgent best = null;
            float bestDistance = float.MaxValue;
            for (int i = 0; i < defenders.Count; i++)
            {
                PrototypeFootballerAgent defender = defenders[i];
                if (defender == null || defender == intendedReceiver ||
                    defender.Role ==
                        PrototypePlayerRole.Goalkeeper ||
                    !IsBallWithinReceivingControlRange(defender, ballPosition))
                    continue;

                float distance = BallControlDistance(defender, ballPosition);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    best = defender;
                }
            }
            return best;
        }

        private float BallControlDistance(
            PrototypeFootballerAgent receiver, Vector3 ballPosition)
        {
            if (receiver == null)
                return float.MaxValue;

            PrototypeReceiveSurface surface =
                ReceiveSurfaceForBallHeight(ballPosition.y);
            if (surface == PrototypeReceiveSurface.InsideFoot ||
                surface == PrototypeReceiveSurface.OutsideFoot)
            {
                PrototypeFootSide receiveFoot;
                surface = receiver.SelectGroundReceiveSurface(
                    ballPosition, out receiveFoot);
                return Vector3.Distance(
                    ballPosition,
                    receiver.GetReceiveSurfaceContactPosition(surface, receiveFoot));
            }

            Vector3 bodyContact = receiver.GetReceiveSurfaceContactPosition(
                surface, PrototypeFootSide.Right);
            return Vector3.Distance(ballPosition, bodyContact);
        }

        private bool IsBallWithinReceivingControlRange(
            PrototypeFootballerAgent receiver, Vector3 ballPosition)
        {
            if (receiver == null || ballPosition.y > 2.10f)
                return false;

            // Keep the possession gate identical to ApplyFirstTouch's measured
            // surface tolerance so the player cannot "win" a ball they cannot touch.
            float controlRange = ballPosition.y <= 0.34f
                ? GroundBallControlContactTolerance
                : AerialBallControlContactTolerance;
            return BallControlDistance(receiver, ballPosition) <= controlRange;
        }

        private void UpdateTacticalMovement()
        {
            using (TF3DPerformanceMonitor.TacticalDecisionMarker.Auto())
                UpdateTacticalMovementInternal();
        }

        private void UpdateTacticalMovementInternal()
        {
            if (ball == null || homeTeam.Count != 11 || awayTeam.Count != 11)
                return;

            if (looseBall)
            {
                // First rebuild both team shapes, then apply the two recovery runs.
                // The old order applied recovery targets first and immediately
                // overwrote them with generic defensive targets in the same tick.
                UpdateTeamTacticalTargets(
                    homeTeam, awayTeam, true, false);
                UpdateTeamTacticalTargets(
                    awayTeam, homeTeam, false, false);
                UpdateLooseBallRecovery();
                return;
            }

            UpdateTeamTacticalTargets(
                homeTeam, awayTeam, true, homePossession);
            UpdateTeamTacticalTargets(
                awayTeam, homeTeam, false, !homePossession);
        }

        private void UpdateTeamTacticalTargets(
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> opponents,
            bool teamIsHome,
            bool teamHasPossession)
        {
            int attackDirection = teamIsHome ? 1 : -1;
            PrototypeDecisionPlayer[] teammateData =
                BuildActiveDecisionPlayers(team);
            PrototypeDecisionPlayer[] opponentData =
                BuildActiveDecisionPlayers(opponents);

            Vector3 ownGoal = new Vector3(0f, 0f, teamIsHome ? -52.5f : 52.5f);
            Vector3 opponentGoal = new Vector3(0f, 0f, teamIsHome ? 52.5f : -52.5f);
            ApplyOffsideFlags(teammateData, opponentData, ball.position, attackDirection);
            PrototypeTeamTacticalPlan teamPlan = GetCachedTeamTacticalPlan(
                teamIsHome, teammateData, opponentData, ball.position,
                observedBallVelocity, attackDirection, teamHasPossession);

            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (IsPlayerSentOff(player) || player == ballOwner)
                    continue;
                if (centreKickoffSequenceActive &&
                    centreKickoffLockedPlayers.Contains(player))
                    continue;

                // Do not let generic team-shape decisions pull the intended receiver
                // away from a live pass or the reserved throw-in landing point.
                if (looseBall && player == intendedReceiver)
                    continue;
                if (teamHasPossession && passInProgress && player == intendedReceiver)
                    continue;
                if (Time.time < cornerRoutineLockUntil &&
                    cornerRoutineLockedPlayers.Contains(player))
                    continue;

                PrototypeFootballDecisionContext context =
                    new PrototypeFootballDecisionContext();
                context.Self = BuildDecisionPlayer(player);
                context.Teammates = teammateData;
                context.Opponents = opponentData;
                context.BallPosition = ball.position;
                context.BallVelocity = observedBallVelocity;
                context.OwnGoalPosition = ownGoal;
                context.OpponentGoalPosition = opponentGoal;
                context.AttackDirection = attackDirection;
                context.TeamHasPossession = teamHasPossession;
                context.SelfHasBall = player == ballOwner;
                context.MatchMinute = matchSeconds / 60f;
                context.TeamPlan = teamPlan;

                PrototypeFootballDecision decision =
                    PrototypeFootballerDecisionEngine.Decide(context);

                Vector3 movementTarget = decision.TargetPosition;
                movementTarget += CalculateImmediatePlayerSeparation(
                    player, team, opponents);
                movementTarget.x = Mathf.Clamp(movementTarget.x, -32f, 32f);
                movementTarget.z = Mathf.Clamp(movementTarget.z, -49f, 49f);
                player.SetTarget(movementTarget);

                Vector3 facing = teamHasPossession
                    ? Vector3.Lerp(
                        ball.position - player.transform.position,
                        Vector3.forward * attackDirection, 0.58f)
                    : ball.position - player.transform.position;
                player.SetFacingDirection(facing);
            }
        }

        private Vector3 CalculateImmediatePlayerSeparation(
            PrototypeFootballerAgent player,
            List<PrototypeFootballerAgent> teammates,
            List<PrototypeFootballerAgent> opponents)
        {
            if (player == null)
                return Vector3.zero;

            Vector3 separation = Vector3.zero;
            Vector3 playerPosition = player.transform.position;

            // Give teammates a little more personal space so the 22-man shape does
            // not collapse into tight piles. Opponents remain close enough to tackle.
            for (int i = 0; i < teammates.Count; i++)
            {
                PrototypeFootballerAgent other = teammates[i];
                if (IsPlayerSentOff(other) || other == player)
                    continue;

                Vector3 away = playerPosition - other.transform.position;
                away.y = 0f;
                const float teammateRadius = 1.35f;
                const float teammateRadiusSquared = teammateRadius * teammateRadius;
                float distanceSquared = away.sqrMagnitude;
                if (distanceSquared > 0.000001f &&
                    distanceSquared < teammateRadiusSquared)
                {
                    float distance = Mathf.Sqrt(distanceSquared);
                    float pressure = 1f - distance / teammateRadius;
                    separation += away * (pressure * 0.80f / distance);
                }
            }

            for (int i = 0; i < opponents.Count; i++)
            {
                PrototypeFootballerAgent other = opponents[i];
                if (IsPlayerSentOff(other))
                    continue;

                Vector3 away = playerPosition - other.transform.position;
                away.y = 0f;
                const float opponentRadius = 0.92f;
                const float opponentRadiusSquared = opponentRadius * opponentRadius;
                float distanceSquared = away.sqrMagnitude;
                if (distanceSquared > 0.000001f &&
                    distanceSquared < opponentRadiusSquared)
                {
                    float distance = Mathf.Sqrt(distanceSquared);
                    float pressure = 1f - distance / opponentRadius;
                    separation += away * (pressure * 0.22f / distance);
                }
            }

            separation.y = 0f;
            return Vector3.ClampMagnitude(separation, 1.1f);
        }







        private static int GetDisciplinePlayerKey(
            PrototypeFootballerAgent player)
        {
            if (player == null)
                return 0;

            // Shirt numbers are unique within each team. A stable team offset
            // avoids Unity Object.GetInstanceID, which is an error in Unity 6000.7.
            return (player.IsHome ? 1000 : 2000) +
                Mathf.Clamp(player.ShirtNumber, 1, 99);
        }

        private bool IsPlayerSentOff(PrototypeFootballerAgent player)
        {
            return player == null || !player.gameObject.activeInHierarchy ||
                sentOffPlayerIds.Contains(GetDisciplinePlayerKey(player));
        }

        private bool IsInsidePenaltyAreaForDefendingTeam(
            bool defendingHome, Vector3 position)
        {
            float distanceTowardOwnGoal = defendingHome
                ? -position.z : position.z;
            return Mathf.Abs(position.x) <= 20.16f &&
                distanceTowardOwnGoal >= GoalLineZ - 16.5f &&
                distanceTowardOwnGoal <= GoalLineZ + 0.05f;
        }

        private string AwardDisciplinaryCard(
            PrototypeFootballerAgent offender, bool straightRed, bool caution)
        {
            if (offender == null)
                return string.Empty;

            int playerId = GetDisciplinePlayerKey(offender);
            int previousYellows;
            yellowCardsByPlayer.TryGetValue(playerId, out previousYellows);
            bool secondYellow = !straightRed && caution && previousYellows >= 1;
            if (caution && !straightRed)
            {
                yellowCardsByPlayer[playerId] = previousYellows + 1;
                if (offender.IsHome)
                    homeYellowCards++;
                else
                    awayYellowCards++;
            }

            bool sendOff = straightRed || secondYellow;
            if (sendOff)
            {
                sentOffPlayerIds.Add(playerId);
                if (offender.IsHome)
                    homeRedCards++;
                else
                    awayRedCards++;

                // Both teams' cached plans contain the dismissed player as a
                // teammate/opponent. Force a rebuild from the remaining 10.
                homeTeamPlanInitialized = false;
                awayTeamPlanInitialized = false;
                offender.gameObject.SetActive(false);
            }

            string side = offender.IsHome ? "BLUE" : "RED";
            if (straightRed)
                return "RED CARD — " + side + " #" + offender.ShirtNumber;
            if (secondYellow)
                return "SECOND YELLOW / RED — " + side + " #" + offender.ShirtNumber;
            if (caution)
                return "YELLOW CARD — " + side + " #" + offender.ShirtNumber;
            return string.Empty;
        }

        private bool TryAwardChallengeFoul(
            PrototypeFootballerAgent offender,
            PrototypeFootballerAgent fouledPlayer,
            float closingSpeed,
            PrototypeChallengeType challengeType,
            float fromBehind,
            bool defenderPlayedBallFirst)
        {
            if (offender == null || fouledPlayer == null ||
                Time.time < nextFoulEvaluationTime ||
                advantageActive)
                return false;

            nextFoulEvaluationTime = Time.time + 0.62f;
            float speedRisk = Mathf.Clamp01((closingSpeed - 2.4f) / 4.8f);
            float techniqueRisk = challengeType == PrototypeChallengeType.SlideTackle
                ? 0.075f
                : challengeType == PrototypeChallengeType.ShoulderDuel
                    ? 0.012f
                    : challengeType == PrototypeChallengeType.StandingBlock
                        ? 0.018f : 0.008f;
            float foulChance = techniqueRisk +
                speedRisk * (challengeType == PrototypeChallengeType.SlideTackle
                    ? 0.105f : 0.052f) +
                fromBehind * (challengeType == PrototypeChallengeType.SlideTackle
                    ? 0.22f : 0.105f);

            // A clean touch on the ball first substantially reduces the chance
            // that a fair challenge is misclassified as a foul.
            if (defenderPlayedBallFirst)
                foulChance *= 0.22f;

            // Shoulder-to-shoulder contact is normally legal when both players
            // are contesting the ball; only excessive force or a late charge risks a whistle.
            if (challengeType == PrototypeChallengeType.ShoulderDuel &&
                closingSpeed < 4.5f && fromBehind < 0.28f)
                foulChance *= 0.18f;

            if (closingSpeed < 1.65f && challengeType != PrototypeChallengeType.SlideTackle)
                return false;

            foulChance = Mathf.Clamp(foulChance, 0.006f, 0.38f);
            if (Random.value > foulChance)
                return false;

            bool excessiveForce = closingSpeed >= 7.0f &&
                (fromBehind >= 0.48f ||
                 challengeType == PrototypeChallengeType.SlideTackle);
            bool dangerousSlide = challengeType == PrototypeChallengeType.SlideTackle &&
                closingSpeed >= 6.0f && fromBehind >= 0.52f;
            bool straightRed = excessiveForce || dangerousSlide;
            bool caution = straightRed ||
                (challengeType == PrototypeChallengeType.SlideTackle &&
                    (closingSpeed >= 4.4f || fromBehind >= 0.36f)) ||
                (closingSpeed >= 5.4f && fromBehind >= 0.38f) ||
                (fromBehind >= 0.66f && closingSpeed >= 3.2f);

            Vector3 foulPosition = ball != null ? ball.position : fouledPlayer.transform.position;
            bool penaltyKick = IsInsidePenaltyAreaForDefendingTeam(
                offender.IsHome, foulPosition);
            if (!straightRed && !penaltyKick &&
                ShouldPlayAdvantage(fouledPlayer, foulPosition))
            {
                BeginAdvantage(
                    offender, fouledPlayer, foulPosition,
                    straightRed, caution, fromBehind);
                return true;
            }

            BeginFoulRestart(
                offender, fouledPlayer, foulPosition,
                straightRed, caution, fromBehind);
            return true;
        }

        private bool ShouldPlayAdvantage(
            PrototypeFootballerAgent fouledPlayer, Vector3 foulPosition)
        {
            if (fouledPlayer == null || ballOwner != fouledPlayer ||
                fouledPlayer.IsFallen)
                return false;

            int direction = fouledPlayer.IsHome ? 1 : -1;
            float distanceToOpponentGoal =
                GoalLineZ - direction * foulPosition.z;
            float nearestOpponent = NearestOpponentDistance(
                fouledPlayer.IsHome ? awayTeam : homeTeam, foulPosition);
            bool hasForwardLane = nearestOpponent > 2.0f ||
                distanceToOpponentGoal <= 24f;
            bool inPromisingArea = distanceToOpponentGoal <= 38f &&
                Mathf.Abs(foulPosition.x) <= 29f;
            return inPromisingArea && hasForwardLane;
        }

        private void BeginAdvantage(
            PrototypeFootballerAgent offender,
            PrototypeFootballerAgent fouledPlayer,
            Vector3 foulPosition,
            bool straightRed,
            bool caution,
            float fromBehind)
        {
            advantageActive = true;
            advantageHomeTeam = fouledPlayer.IsHome;
            advantageStartedAt = Time.time;
            advantageRestartPosition = foulPosition;
            advantageInitialBallPosition = ball != null
                ? ball.position : foulPosition;
            advantageOffender = offender;
            advantageFouledPlayer = fouledPlayer;
            advantageStraightRed = straightRed;
            advantageCaution = caution;
            advantageFromBehind = fromBehind;
            lastActionLabel = "ADVANTAGE — PLAY ON";
            Debug.Log("[TF3D][REFEREE] Advantage to " +
                (advantageHomeTeam ? "HOME" : "AWAY") +
                "; foul by #" + offender.ShirtNumber +
                "; contact=" + fromBehind.ToString("0.00") + " from behind.");
        }

        private void UpdateAdvantageState()
        {
            if (!advantageActive)
                return;

            float elapsed = Time.time - advantageStartedAt;
            if (goalAwardedForCurrentShot ||
                (shotInProgress && activeShotHomeTeam == advantageHomeTeam))
            {
                CompleteAdvantage(true);
                return;
            }

            bool sameTeamControlsBall =
                ballOwner != null && ballOwner.IsHome == advantageHomeTeam;
            bool opponentControlsBall =
                ballOwner != null && ballOwner.IsHome != advantageHomeTeam;
            bool ballHasBeenRecovered = !looseBall && ballOwner != null;
            bool looseBallExpired = looseBall &&
                looseBallStartedAt >= advantageStartedAt &&
                Time.time - looseBallStartedAt > 0.95f;

            int direction = advantageHomeTeam ? 1 : -1;
            float forwardProgress = ball != null
                ? direction * (ball.position.z - advantageInitialBallPosition.z)
                : 0f;

            if (sameTeamControlsBall &&
                elapsed >= 0.78f &&
                (forwardProgress >= 1.35f || elapsed >= 1.25f))
            {
                CompleteAdvantage(true);
                return;
            }

            if (opponentControlsBall || looseBallExpired ||
                (ballHasBeenRecovered && !sameTeamControlsBall) ||
                elapsed >= 2.35f)
            {
                PrototypeFootballerAgent offender = advantageOffender;
                PrototypeFootballerAgent fouled = advantageFouledPlayer;
                Vector3 restart = advantageRestartPosition;
                bool straightRed = advantageStraightRed;
                bool caution = advantageCaution;
                float fromBehind = advantageFromBehind;
                ClearAdvantageState();
                Debug.Log("[TF3D][REFEREE] Advantage did not materialize; play recalled.");
                if (offender != null && fouled != null)
                {
                    BeginFoulRestart(
                        offender, fouled, restart, straightRed, caution, fromBehind);
                }
            }
        }

        private void CompleteAdvantage(bool successful)
        {
            if (!advantageActive)
                return;

            if (successful)
            {
                pendingAdvantageOffender = advantageOffender;
                pendingAdvantageStraightRed = advantageStraightRed;
                pendingAdvantageCaution = advantageCaution;
                lastActionLabel = "ADVANTAGE PLAYED";
                Debug.Log("[TF3D][REFEREE] Advantage materialized; disciplinary decision delayed until next stoppage.");
            }
            ClearAdvantageState();
        }

        private void ClearAdvantageState()
        {
            advantageActive = false;
            advantageOffender = null;
            advantageFouledPlayer = null;
            advantageStraightRed = false;
            advantageCaution = false;
            advantageFromBehind = 0f;
        }

        private string ApplyPendingAdvantageDiscipline()
        {
            if (pendingAdvantageOffender == null)
                return string.Empty;

            string notice = AwardDisciplinaryCard(
                pendingAdvantageOffender,
                pendingAdvantageStraightRed,
                pendingAdvantageCaution);
            pendingAdvantageOffender = null;
            pendingAdvantageStraightRed = false;
            pendingAdvantageCaution = false;
            return notice;
        }

        private void TryMakeAutomaticSubstitutions()
        {
            TryMakeTeamSubstitution(
                homeTeam, homeBench, ref homeSubstitutionsUsed, "HOME");
            TryMakeTeamSubstitution(
                awayTeam, awayBench, ref awaySubstitutionsUsed, "AWAY");
        }

        private bool TryMakeTeamSubstitution(
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> bench,
            ref int substitutionsUsed,
            string side)
        {
            if (team == null || bench == null ||
                substitutionsUsed >= MaximumSubstitutionsPerTeam ||
                bench.Count == 0)
                return false;

            int outgoingIndex = -1;
            float highestUrgency = 0f;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || IsPlayerSentOff(player))
                    continue;

                float urgency = 0f;
                if (player.IsInjured)
                    urgency = 75f + player.InjurySeverity * 35f;

                if (matchSeconds >= 52f * 60f &&
                    player.StaminaCondition <= 0.62f)
                {
                    float fatigueUrgency =
                        (0.62f - player.StaminaCondition) * 90f;
                    urgency = Mathf.Max(urgency, 24f + fatigueUrgency);
                }

                // Do not rotate healthy players early merely because a reserve
                // has a higher rating. Injury and accumulated match fatigue drive it.
                if (urgency > highestUrgency)
                {
                    highestUrgency = urgency;
                    outgoingIndex = i;
                }
            }

            if (outgoingIndex < 0 || highestUrgency < 24f)
                return false;

            PrototypeFootballerAgent outgoing = team[outgoingIndex];
            int benchIndex = -1;
            float bestFit = float.MinValue;
            for (int i = 0; i < bench.Count; i++)
            {
                PrototypeFootballerAgent reserve = bench[i];
                if (reserve == null || reserve.gameObject.activeSelf ||
                    permanentlySubstitutedOut.Contains(reserve) ||
                    reserve.IsInjured || reserve.StaminaCondition < 0.84f)
                    continue;

                float fit = EvaluateSubstitutionRoleFit(
                    outgoing.Role, reserve.Role);
                if (fit < 0f)
                    continue;

                fit += reserve.CurrentStaminaRating * 0.10f +
                    reserve.DecisionMakingRating * 0.04f +
                    reserve.PaceRating * 0.025f;
                if (fit > bestFit)
                {
                    bestFit = fit;
                    benchIndex = i;
                }
            }

            if (benchIndex < 0)
                return false;

            PrototypeFootballerAgent replacement = bench[benchIndex];
            Vector3 slotPosition = outgoing.HomePosition;
            Vector3 livePosition = outgoing.transform.position;
            Vector3 facing = outgoing.FacingDirection;

            replacement.SetFormationHomePosition(slotPosition);
            replacement.gameObject.SetActive(true);
            replacement.TeleportTo(livePosition);
            replacement.SetTarget(slotPosition);
            replacement.SetFacingDirection(facing);
            replacement.SetVisualScale(sharedPlayerVisualScale);

            // Replace the list entry rather than adding/removing a player. This
            // keeps the active XI at exactly eleven and preserves every tactical
            // system that assumes a fixed-size squad on the pitch.
            team[outgoingIndex] = replacement;
            bench[benchIndex] = outgoing;
            permanentlySubstitutedOut.Add(outgoing);
            outgoing.gameObject.SetActive(false);
            substitutionsUsed++;

            homeTeamPlanInitialized = false;
            awayTeamPlanInitialized = false;
            nextTacticalDecisionTime = Time.time + 0.05f;
            lastActionLabel = "SUBSTITUTION — " + side +
                " #" + outgoing.ShirtNumber + " OFF / #" +
                replacement.ShirtNumber + " ON";

            Debug.Log("[TF3D][SUB] " + side +
                " substitution " + substitutionsUsed + "/" +
                MaximumSubstitutionsPerTeam +
                "; off #" + outgoing.ShirtNumber + " (" + outgoing.Role +
                ", stamina=" + outgoing.StaminaCondition.ToString("0.00") +
                ", injured=" + outgoing.IsInjured + ")" +
                "; on #" + replacement.ShirtNumber + " (" +
                replacement.Role + ").");
            return true;
        }

        private static float EvaluateSubstitutionRoleFit(
            PrototypePlayerRole outgoing,
            PrototypePlayerRole incoming)
        {
            if (outgoing == incoming)
                return 100f;

            bool outgoingDefender =
                outgoing == PrototypePlayerRole.CentreBack ||
                outgoing == PrototypePlayerRole.FullBack;
            bool incomingDefender =
                incoming == PrototypePlayerRole.CentreBack ||
                incoming == PrototypePlayerRole.FullBack;
            if (outgoingDefender && incomingDefender)
                return 62f;

            bool outgoingMidfielder =
                outgoing == PrototypePlayerRole.DefensiveMidfielder ||
                outgoing == PrototypePlayerRole.CentralMidfielder ||
                outgoing == PrototypePlayerRole.AttackingMidfielder;
            bool incomingMidfielder =
                incoming == PrototypePlayerRole.DefensiveMidfielder ||
                incoming == PrototypePlayerRole.CentralMidfielder ||
                incoming == PrototypePlayerRole.AttackingMidfielder;
            if (outgoingMidfielder && incomingMidfielder)
                return 58f;

            bool outgoingForward =
                outgoing == PrototypePlayerRole.Winger ||
                outgoing == PrototypePlayerRole.Striker;
            bool incomingForward =
                incoming == PrototypePlayerRole.Winger ||
                incoming == PrototypePlayerRole.Striker;
            if (outgoingForward && incomingForward)
                return 54f;

            // Goalkeepers may only be replaced by another goalkeeper.
            if (outgoing == PrototypePlayerRole.Goalkeeper ||
                incoming == PrototypePlayerRole.Goalkeeper)
                return -1f;
            return -1f;
        }

        private void BeginFoulRestart(
            PrototypeFootballerAgent offender,
            PrototypeFootballerAgent fouledPlayer,
            Vector3 foulPosition,
            bool straightRed,
            bool caution,
            float fromBehind)
        {
            if (offender == null || fouledPlayer == null)
                return;

            ClearOffsideSnapshot();
            bool restartHome = fouledPlayer.IsHome;
            bool penaltyKick = IsInsidePenaltyAreaForDefendingTeam(
                offender.IsHome, foulPosition);
            int attackDirection = restartHome ? 1 : -1;
            Vector3 restartPosition = penaltyKick
                ? new Vector3(0f, 0f, attackDirection * (GoalLineZ - 11f))
                : new Vector3(
                    Mathf.Clamp(foulPosition.x, -30f, 30f),
                    0f,
                    Mathf.Clamp(foulPosition.z, -49f, 49f));

            StopAllCoroutines();
            challengeResolutionInProgress = false;
            aerialResolutionInProgress = false;
            passInProgress = false;
            ballOwner = null;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            shotInProgress = false;
            goalAwardedForCurrentShot = false;
            shotGoalkeeperContact = false;
            shotGoalkeeperCaught = false;
            shotDefenderBlocked = false;
            looseBall = false;
            looseBallStartedAt = -1f;
            homePossession = restartHome;
            lastTouchHomeTeam = !restartHome;
            deadBallRestartInProgress = true;

            string previousAdvantageCard = ApplyPendingAdvantageDiscipline();
            string cardNotice = AwardDisciplinaryCard(
                offender, straightRed, caution);
            string restartName = penaltyKick ? "PENALTY" : "FREE KICK";
            string allCards = string.IsNullOrEmpty(previousAdvantageCard)
                ? cardNotice
                : string.IsNullOrEmpty(cardNotice)
                    ? previousAdvantageCard
                    : previousAdvantageCard + " / " + cardNotice;
            TryMakeAutomaticSubstitutions();
            lastActionLabel = string.IsNullOrEmpty(allCards)
                ? restartName : allCards + " — " + restartName;

            if (ballBody != null)
            {
                SetBallKinematic(true);
                SetBallPosition(restartPosition + Vector3.up * BallRadius);
            }

            Debug.Log("[TF3D][FOUL] " + restartName +
                " awarded to " + (restartHome ? "HOME" : "AWAY") +
                "; offender=" + (offender.IsHome ? "HOME" : "AWAY") +
                " #" + offender.ShirtNumber +
                "; approach=" + fromBehind.ToString("0.00") +
                " behind; card=" + (string.IsNullOrEmpty(cardNotice) ? "none" : cardNotice) + ".");
            StartCoroutine(ExecuteFoulRestart(
                restartHome, restartPosition, penaltyKick));
        }

        private PrototypeFootballerAgent FindBestSetPieceTaker(
            List<PrototypeFootballerAgent> team, bool penaltyKick)
        {
            PrototypeFootballerAgent best = null;
            float bestScore = float.MinValue;
            if (team == null)
                return null;

            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent candidate = team[i];
                if (IsPlayerSentOff(candidate) ||
                    candidate.Role ==
                        PrototypePlayerRole.Goalkeeper)
                    continue;

                float score = candidate.ShootingRating * (penaltyKick ? 0.62f : 0.40f) +
                    candidate.ComposureRating * (penaltyKick ? 0.38f : 0.20f) +
                    candidate.PassingRating * (penaltyKick ? 0f : 0.40f);
                if (score > bestScore)
                {
                    bestScore = score;
                    best = candidate;
                }
            }
            return best;
        }

        private void MovePenaltyPlayersToLegalPositions(
            PrototypeFootballerAgent kicker,
            PrototypeFootballerAgent goalkeeper,
            int attackDirection)
        {
            int lane = 0;
            for (int teamIndex = 0; teamIndex < 2; teamIndex++)
            {
                List<PrototypeFootballerAgent> team =
                    teamIndex == 0 ? homeTeam : awayTeam;
                for (int i = 0; i < team.Count; i++)
                {
                    PrototypeFootballerAgent player = team[i];
                    if (IsPlayerSentOff(player) || player == kicker ||
                        player == goalkeeper ||
                        player.Role ==
                            PrototypePlayerRole.Goalkeeper)
                        continue;

                    float x = -26f + (lane % 12) * 4.7f;
                    float z = attackDirection * (28f + (lane / 12) * 2f);
                    player.TeleportTo(new Vector3(x, 0f, z));
                    player.SetTarget(player.transform.position);
                    lane++;
                }
            }
        }

        private IEnumerator ExecuteFoulRestart(
            bool restartHome, Vector3 restartPosition, bool penaltyKick)
        {
            yield return new WaitForSeconds(0.45f);

            List<PrototypeFootballerAgent> team =
                restartHome ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> defendingTeam =
                restartHome ? awayTeam : homeTeam;
            if (team == null || defendingTeam == null ||
                ball == null || ballBody == null)
            {
                deadBallRestartInProgress = false;
                yield break;
            }

            int attackDirection = restartHome ? 1 : -1;
            PrototypeFootballerAgent kicker =
                FindBestSetPieceTaker(team, penaltyKick);
            PrototypeFootballerAgent goalkeeper =
                defendingTeam.Count > 0 ? defendingTeam[0] : null;
            if (kicker == null || goalkeeper == null)
            {
                deadBallRestartInProgress = false;
                yield break;
            }

            if (penaltyKick)
            {
                Vector3 penaltySpot = new Vector3(
                    0f, 0f, attackDirection * (GoalLineZ - 11f));
                MovePenaltyPlayersToLegalPositions(
                    kicker, goalkeeper, attackDirection);
                Vector3 keeperLine = new Vector3(
                    0f, 0f, attackDirection * (GoalLineZ - 0.65f));
                goalkeeper.SetRestartTarget(keeperLine);
                goalkeeper.SetFacingDirection(
                    penaltySpot - goalkeeper.transform.position);
                float keeperWait = 0f;
                while (keeperWait < 1.25f &&
                    Vector3.Distance(goalkeeper.transform.position, keeperLine) > 0.65f)
                {
                    keeperWait += Time.deltaTime;
                    yield return null;
                }

                Vector3 aim = Vector3.forward * attackDirection;
                kicker.TeleportTo(penaltySpot - aim * 0.66f);
                kicker.PrepareForKick(aim);
                kicker.SetTarget(kicker.transform.position);
                SetBallPosition(penaltySpot + Vector3.up * BallRadius);
                ballOwner = null;
                lastActionLabel = "PENALTY KICK";
                Debug.Log("[TF3D][RESTART] Penalty setup: kicker #" +
                    kicker.ShirtNumber + ", goalkeeper on goal line, " +
                    "other players behind the mark and outside the area.");
                yield return StartCoroutine(AttemptShot(
                    kicker, attackDirection,
                    new Vector3(0f, 0f, attackDirection * GoalLineZ),
                    true, "PENALTY"));
                deadBallRestartInProgress = false;
                nextPassTime = Time.time + 0.8f;
                UpdateTacticalMovement();
                yield break;
            }

            Vector3 goalPosition = new Vector3(
                0f, 0f, attackDirection * GoalLineZ);
            Vector3 aimDirection = goalPosition - restartPosition;
            aimDirection.y = 0f;
            if (aimDirection.sqrMagnitude < 0.001f)
                aimDirection = Vector3.forward * attackDirection;
            aimDirection.Normalize();
            Vector3 lateral = Vector3.Cross(Vector3.up, aimDirection).normalized;
            Vector3 ballSpot = restartPosition;
            List<PrototypeFootballerAgent> wall = new List<PrototypeFootballerAgent>();

            // Build a compact four-player wall 9.3 m from the ball. Other
            // nearby outfielders are moved outside the required 9.15 m radius.
            for (int slot = 0; slot < 4; slot++)
            {
                PrototypeFootballerAgent nearest = null;
                float nearestDistance = float.MaxValue;
                for (int i = 0; i < defendingTeam.Count; i++)
                {
                    PrototypeFootballerAgent candidate = defendingTeam[i];
                    if (IsPlayerSentOff(candidate) || candidate == goalkeeper ||
                        candidate.Role ==
                            PrototypePlayerRole.Goalkeeper || wall.Contains(candidate))
                        continue;
                    float distance = FlatDistance(candidate.transform.position, ballSpot);
                    if (distance < nearestDistance)
                    {
                        nearestDistance = distance;
                        nearest = candidate;
                    }
                }
                if (nearest == null)
                    break;
                wall.Add(nearest);
                Vector3 wallPosition = ballSpot + aimDirection * 9.3f +
                    lateral * ((slot - 1.5f) * 0.82f);
                nearest.TeleportTo(wallPosition);
                nearest.SetTarget(nearest.transform.position);
                nearest.SetFacingDirection(-aimDirection);
            }

            for (int teamIndex = 0; teamIndex < 2; teamIndex++)
            {
                List<PrototypeFootballerAgent> all =
                    teamIndex == 0 ? homeTeam : awayTeam;
                for (int i = 0; i < all.Count; i++)
                {
                    PrototypeFootballerAgent player = all[i];
                    if (IsPlayerSentOff(player) || player == kicker ||
                        player == goalkeeper || wall.Contains(player) ||
                        player.Role ==
                            PrototypePlayerRole.Goalkeeper)
                        continue;
                    Vector3 away = player.transform.position - ballSpot;
                    away.y = 0f;
                    if (away.magnitude < 9.15f)
                    {
                        if (away.sqrMagnitude < 0.001f)
                            away = -aimDirection;
                        player.TeleportTo(ballSpot + away.normalized * 9.25f);
                        player.SetTarget(player.transform.position);
                    }
                }
            }

            kicker.TeleportTo(ballSpot - aimDirection * 0.66f);
            kicker.PrepareForKick(aimDirection);
            kicker.SetTarget(kicker.transform.position);
            SetBallPosition(ballSpot + Vector3.up * BallRadius);
            float distanceToGoal = FlatDistance(ballSpot, goalPosition);

            if (distanceToGoal <= 32f)
            {
                lastActionLabel = "FREE KICK — DIRECT SHOT";
                Debug.Log("[TF3D][RESTART] Direct free-kick shot by #" +
                    kicker.ShirtNumber + ".");
                yield return StartCoroutine(AttemptShot(
                    kicker, attackDirection, goalPosition, false, "FREE KICK"));
                deadBallRestartInProgress = false;
                nextPassTime = Time.time + 0.8f;
                UpdateTacticalMovement();
                yield break;
            }

            // Long-range free kicks use a deliberate tactical routine, with
            // aerial specialists assigned to distinct landing lanes and two players
            // left behind the ball to protect against a counterattack.
            Vector3 kickStart = ballSpot + Vector3.up * BallRadius;
            PrototypeFootballerAgent shortOutlet = FindBestRestartOutlet(
                team, defendingTeam, kicker, ballSpot, 5f, 14f);
            float outletPressure = shortOutlet != null
                ? NearestOpponentDistance(defendingTeam, shortOutlet.transform.position)
                : 0f;
            bool playShort = shortOutlet != null &&
                outletPressure > 3.8f &&
                kicker.PassingRating >= 56f &&
                Random.value < 0.18f;

            HashSet<PrototypeFootballerAgent> assigned =
                new HashSet<PrototypeFootballerAgent>();
            if (shortOutlet != null && playShort)
                assigned.Add(shortOutlet);

            float side = Mathf.Abs(ballSpot.x) > 3.0f
                ? Mathf.Sign(ballSpot.x) : 1f;
            float goalZ = attackDirection * GoalLineZ;
            Vector3 nearTarget = new Vector3(
                side * 4.3f, 0f, goalZ - attackDirection * 7.5f);
            Vector3 farTarget = new Vector3(
                -side * 4.3f, 0f, goalZ - attackDirection * 5.2f);
            Vector3 spotTarget = new Vector3(
                0f, 0f, goalZ - attackDirection * 11.4f);
            Vector3 edgeTarget = new Vector3(
                -side * 5.0f, 0f, goalZ - attackDirection * 19f);

            PrototypeFootballerAgent nearRunner =
                FindBestCornerRunner(team, assigned, nearTarget);
            PrototypeFootballerAgent farRunner =
                FindBestCornerRunner(team, assigned, farTarget);
            PrototypeFootballerAgent spotRunner =
                FindBestCornerRunner(team, assigned, spotTarget);
            PrototypeFootballerAgent edgeRunner =
                FindBestCornerRunner(team, assigned, edgeTarget);
            SetCornerRunner(nearRunner, nearTarget, attackDirection);
            SetCornerRunner(farRunner, farTarget, attackDirection);
            SetCornerRunner(spotRunner, spotTarget, attackDirection);
            SetCornerRunner(edgeRunner, edgeTarget, attackDirection);

            int restDefenceCount = 0;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || assigned.Contains(player) ||
                    player == kicker || player.Role == PrototypePlayerRole.Goalkeeper ||
                    IsPlayerSentOff(player))
                    continue;
                if (player.Role == PrototypePlayerRole.DefensiveMidfielder ||
                    player.Role == PrototypePlayerRole.CentralMidfielder)
                {
                    Vector3 restPosition = new Vector3(
                        restDefenceCount == 0 ? -side * 9f : side * 10f,
                        0f, goalZ - attackDirection * 24f);
                    SetCornerRunner(player, restPosition, attackDirection);
                    restDefenceCount++;
                    if (restDefenceCount >= 2)
                        break;
                }
            }

            PrototypeFreeKickRoutine routine;
            if (playShort)
                routine = PrototypeFreeKickRoutine.ShortPass;
            else if (Mathf.Abs(ballSpot.x) > 18f)
            {
                float draw = Random.value;
                routine = draw < 0.40f
                    ? PrototypeFreeKickRoutine.FarPost
                    : draw < 0.76f
                        ? PrototypeFreeKickRoutine.NearPost
                        : PrototypeFreeKickRoutine.LowCutback;
            }
            else
            {
                float aerialQuality = kicker.HeadingRating;
                if (nearRunner != null)
                    aerialQuality += nearRunner.HeadingRating * 0.25f;
                if (spotRunner != null)
                    aerialQuality += spotRunner.JumpRating * 0.18f;
                routine = aerialQuality >= 106f
                    ? (Random.value < 0.55f
                        ? PrototypeFreeKickRoutine.PenaltySpot
                        : PrototypeFreeKickRoutine.NearPost)
                    : PrototypeFreeKickRoutine.FarPost;
            }

            kicker.PrepareForKick(aimDirection);
            PrototypeFootSide foot = kicker.SelectKickFoot(kickStart);
            bool kickStarted = kicker.BeginKick(
                foot, kickStart, 0.76f, 0.55f, 0.90f);
            float kickWait = 0f;
            while (kickStarted && !kicker.KickContactTriggered && kickWait < 1.10f)
            {
                SetBallPosition(kicker.KickBallWorldPosition);
                kickWait += Time.deltaTime;
                yield return null;
            }
            if (kickStarted && !kicker.KickContactTriggered)
                kicker.CancelKick();
            else if (kickStarted)
                kickStart = kicker.KickBallWorldPosition;

            SetBallPosition(kickStart);
            Vector3 deliveryTarget;
            float deliveryTime;
            if (routine == PrototypeFreeKickRoutine.ShortPass &&
                shortOutlet != null)
            {
                deliveryTarget = shortOutlet.transform.position +
                    shortOutlet.CurrentVelocity * 0.05f + Vector3.up * 0.92f;
                deliveryTime = 0.66f;
                lastActionLabel = "FREE KICK — SHORT PASS";
            }
            else if (routine == PrototypeFreeKickRoutine.NearPost)
            {
                deliveryTarget = nearTarget + Vector3.up * 2.05f;
                deliveryTime = 1.06f;
                lastActionLabel = "FREE KICK — NEAR POST DELIVERY";
            }
            else if (routine == PrototypeFreeKickRoutine.FarPost)
            {
                deliveryTarget = farTarget + Vector3.up * 2.35f;
                deliveryTime = 1.24f;
                lastActionLabel = "FREE KICK — FAR POST DELIVERY";
            }
            else if (routine == PrototypeFreeKickRoutine.LowCutback)
            {
                deliveryTarget = edgeTarget + Vector3.up * 0.82f;
                deliveryTime = 0.88f;
                lastActionLabel = "FREE KICK — LOW CUTBACK";
            }
            else
            {
                deliveryTarget = spotTarget + Vector3.up * 2.10f;
                deliveryTime = 1.14f;
                lastActionLabel = "FREE KICK — PENALTY SPOT";
            }

            CaptureOffsideSnapshot(restartHome, kicker);
            Vector3 launchVelocity = SolveBallLaunchVelocity(
                kickStart, deliveryTarget, deliveryTime, 28f,
                foot, kicker.PassingRating / 100f, false);
            SetBallKinematic(false);
            ballBody.linearVelocity = launchVelocity;
            ApplyBootStrikeSpin(
                foot, deliveryTarget - kickStart, launchVelocity.magnitude,
                kicker.PassingRating / 100f, false);
            lastTouchHomeTeam = restartHome;
            homePossession = restartHome;
            ballOwner = null;
            intendedReceiver = null;
            passInProgress = false;
            looseBall = true;
            looseBallStartedAt = Time.time;
            deadBallRestartInProgress = false;
            nextTacticalDecisionTime = Time.time + 0.05f;
            Debug.Log("[TF3D][SET-PIECE] Free kick=" + routine +
                "; near=" + (nearRunner != null ? nearRunner.ShirtNumber : -1) +
                "; far=" + (farRunner != null ? farRunner.ShirtNumber : -1) +
                "; spot=" + (spotRunner != null ? spotRunner.ShirtNumber : -1) +
                "; edge=" + (edgeRunner != null ? edgeRunner.ShirtNumber : -1) +
                "; outlet=" + (shortOutlet != null ? shortOutlet.ShirtNumber : -1) + ".");
            UpdateTacticalMovement();
        }

        private void ResetTeamShape(List<PrototypeFootballerAgent> team)
        {
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (!IsPlayerSentOff(player))
                    player.SetTarget(player.HomePosition);
            }
        }

        private Vector3 ShotPositionAtProgress(Vector3 start, Vector3 target, float progress)
        {
            float t = Mathf.Clamp01(progress);
            return Vector3.Lerp(start, target, t) +
                Vector3.up * (Mathf.Sin(t * Mathf.PI) * 1.15f);
        }

        private Vector3 GoalkeeperReadyPosition(
            PrototypeFootballerAgent shooter, int attackDirection)
        {
            float distanceToGoal = Mathf.Abs(
                attackDirection * 52.5f - shooter.transform.position.z);
            float stepOut = Mathf.Lerp(
                1.2f, 3.2f, Mathf.InverseLerp(32f, 9f, distanceToGoal));
            float angleBisectorX = Mathf.Clamp(
                shooter.transform.position.x * 0.12f, -1.7f, 1.7f);

            return new Vector3(
                angleBisectorX, 0f,
                attackDirection * (52.5f - stepOut));
        }

        private void TryResolveBallCarrierChallenge()
        {
            if (ballOwner == null || ball == null || ballBody == null ||
                passInProgress || shotInProgress || challengeResolutionInProgress ||
                deadBallRestartInProgress || Time.time < nextTackleEvaluationTime)
                return;

            nextTackleEvaluationTime = Time.time + TackleEvaluationInterval;
            PrototypeFootballerAgent carrier = ballOwner;
            if (carrier.IsFallen || carrier.IsInjured && carrier.InjurySeverity > 0.90f)
                return;

            List<PrototypeFootballerAgent> defenders =
                carrier.IsHome ? awayTeam : homeTeam;
            PrototypeFootballerAgent challenger = null;
            PrototypeChallengeType chosenType = PrototypeChallengeType.Contain;
            float bestCandidateScore = float.MinValue;
            float chosenClosingSpeed = 0f;
            float chosenFromBehind = 0f;
            bool chosenBallExposed = false;

            Vector3 carrierFacing = carrier.FacingDirection;
            carrierFacing.y = 0f;
            if (carrierFacing.sqrMagnitude < 0.001f)
                carrierFacing = Vector3.forward * (carrier.IsHome ? 1f : -1f);
            carrierFacing.Normalize();

            Vector3 ballFromCarrier = ball.position - carrier.transform.position;
            ballFromCarrier.y = 0f;
            float ballExposure = ballFromCarrier.sqrMagnitude > 0.001f
                ? Vector3.Dot(carrierFacing, ballFromCarrier.normalized)
                : 0f;
            bool ballExposed = ballFromCarrier.magnitude > 0.38f ||
                ballExposure < -0.15f;

            for (int i = 0; i < defenders.Count; i++)
            {
                PrototypeFootballerAgent candidate = defenders[i];
                if (IsPlayerSentOff(candidate) || candidate.IsFallen ||
                    candidate.IsInjured && candidate.InjurySeverity > 0.86f ||
                    candidate.Role ==
                        PrototypePlayerRole.Goalkeeper)
                    continue;

                Vector3 toCarrier = carrier.transform.position - candidate.transform.position;
                toCarrier.y = 0f;
                float distanceToCarrier = toCarrier.magnitude;
                if (distanceToCarrier > 1.85f || distanceToCarrier < 0.04f)
                    continue;

                Vector3 toBall = ball.position - candidate.transform.position;
                toBall.y = 0f;
                float distanceToBall = toBall.magnitude;
                if (distanceToBall > 1.65f)
                    continue;
                Vector3 towardBall = toBall.sqrMagnitude > 0.001f
                    ? toBall.normalized : toCarrier.normalized;
                Vector3 relativeVelocity = candidate.CurrentVelocity - carrier.CurrentVelocity;
                float closingSpeed = Vector3.Dot(relativeVelocity, towardBall);
                Vector3 fromCarrierToDefender = candidate.transform.position -
                    carrier.transform.position;
                fromCarrierToDefender.y = 0f;
                float fromBehind = fromCarrierToDefender.sqrMagnitude > 0.001f
                    ? Mathf.Clamp01(-Vector3.Dot(
                        carrierFacing, fromCarrierToDefender.normalized))
                    : 0f;
                float sideOn = 1f - Mathf.Abs(Vector3.Dot(
                    carrierFacing, fromCarrierToDefender.normalized));
                float approachAngle = Vector3.Angle(
                    candidate.FacingDirection, towardBall);

                if (closingSpeed < 0.10f && distanceToBall > 0.78f)
                    continue;

                float fatiguePenalty = (1f - candidate.StaminaCondition) * 13f;
                float injuryPenalty = candidate.IsInjured
                    ? candidate.InjurySeverity * 16f : 0f;
                float candidateScore =
                    candidate.TacklingRating * 0.34f +
                    candidate.DecisionMakingRating * 0.17f +
                    candidate.AgilityRating * 0.12f +
                    candidate.BalanceRating * 0.11f +
                    candidate.StrengthRating * 0.11f +
                    candidate.PositioningRating * 0.11f +
                    candidate.PaceRating * 0.04f +
                    Mathf.Clamp(closingSpeed, 0f, 6f) * 2.2f -
                    distanceToBall * 12f -
                    approachAngle * 0.050f -
                    fatiguePenalty - injuryPenalty;

                if (candidateScore > bestCandidateScore)
                {
                    bestCandidateScore = candidateScore;
                    challenger = candidate;
                    chosenClosingSpeed = closingSpeed;
                    chosenFromBehind = fromBehind;
                    chosenBallExposed = ballExposed;

                    if (distanceToBall <= 0.72f &&
                        sideOn > 0.45f && closingSpeed >= 0.65f)
                    {
                        chosenType = PrototypeChallengeType.ShoulderDuel;
                    }
                    else if (closingSpeed >= 4.2f &&
                        distanceToBall > 0.70f && distanceToBall <= 1.22f &&
                        fromBehind < 0.72f &&
                        candidate.TacklingRating >= 52f &&
                        candidate.BalanceRating >= 55f &&
                        candidate.StaminaCondition > 0.55f)
                    {
                        chosenType = PrototypeChallengeType.SlideTackle;
                    }
                    else if (ballExposed && distanceToBall <= 1.02f &&
                        approachAngle <= 82f && fromBehind < 0.55f)
                    {
                        chosenType = PrototypeChallengeType.PokeTackle;
                    }
                    else if (distanceToBall <= 1.05f &&
                        approachAngle <= 62f && fromBehind < 0.34f)
                    {
                        chosenType = PrototypeChallengeType.StandingBlock;
                    }
                    else
                    {
                        chosenType = PrototypeChallengeType.Contain;
                    }
                }
            }

            if (challenger == null)
                return;

            if (chosenType == PrototypeChallengeType.Contain)
            {
                // Contain first: close the dribbling lane and stay goal-side.
                // Do not turn every close approach into an automatic tackle.
                Vector3 carrierToDefender =
                    challenger.transform.position - carrier.transform.position;
                carrierToDefender.y = 0f;
                Vector3 containTarget = carrier.transform.position +
                    carrierToDefender.normalized * 0.88f;
                challenger.SetTarget(containTarget);
                challenger.SetFacingDirection(
                    ball.position - challenger.transform.position);
                return;
            }

            float challengeDuration = chosenType == PrototypeChallengeType.SlideTackle
                ? 0.60f : chosenType == PrototypeChallengeType.ShoulderDuel
                    ? 0.40f : chosenType == PrototypeChallengeType.PokeTackle
                        ? 0.42f : 0.46f;
            float contactFraction = chosenType == PrototypeChallengeType.SlideTackle
                ? 0.66f : chosenType == PrototypeChallengeType.ShoulderDuel
                    ? 0.54f : chosenType == PrototypeChallengeType.PokeTackle
                        ? 0.55f : 0.58f;

            challengeResolutionInProgress = true;
            ballCarrierDribbleActive = false;
            carrier.SetTarget(carrier.transform.position);
            Vector3 approachDirection = ball.position -
                challenger.transform.position;
            approachDirection.y = 0f;
            if (approachDirection.sqrMagnitude < 0.001f)
                approachDirection = challenger.FacingDirection;
            approachDirection.Normalize();
            Vector3 challengeTarget = ball.position - approachDirection * 0.38f;
            challengeTarget.y = challenger.transform.position.y;
            if (chosenType == PrototypeChallengeType.ShoulderDuel)
            {
                Vector3 shoulderLane = challenger.transform.position -
                    carrier.transform.position;
                shoulderLane.y = 0f;
                if (shoulderLane.sqrMagnitude < 0.001f)
                    shoulderLane = Vector3.right;
                challengeTarget = carrier.transform.position +
                    shoulderLane.normalized * 0.72f;
                challengeTarget.y = challenger.transform.position.y;
            }
            challenger.SetTarget(challengeTarget);
            challenger.SetFacingDirection(ball.position - challenger.transform.position);
            nextPassTime = Time.time + challengeDuration + 0.18f;
            StartCoroutine(ResolvePhysicalChallenge(
                challenger, carrier, chosenType, chosenClosingSpeed,
                chosenFromBehind, chosenBallExposed,
                challengeDuration, contactFraction));
        }

        private Vector3 SelectTackleBallReleaseDirection(
            PrototypeFootballerAgent challenger,
            PrototypeFootballerAgent carrier,
            Vector3 awayFromCarrier,
            bool cleanWin)
        {
            Vector3 attackingForward =
                Vector3.forward * (challenger.IsHome ? 1f : -1f);
            Vector3 lateral = Vector3.Cross(Vector3.up, attackingForward);
            awayFromCarrier.y = 0f;
            if (awayFromCarrier.sqrMagnitude < 0.001f)
                awayFromCarrier = attackingForward;
            awayFromCarrier.Normalize();

            List<PrototypeFootballerAgent> opposingTeam =
                challenger.IsHome ? awayTeam : homeTeam;
            Vector3[] directions =
            {
                attackingForward,
                (attackingForward + awayFromCarrier).normalized,
                (attackingForward + lateral * 0.82f).normalized,
                (attackingForward - lateral * 0.82f).normalized,
                awayFromCarrier,
                (awayFromCarrier + lateral * 0.70f).normalized,
                (awayFromCarrier - lateral * 0.70f).normalized
            };

            Vector3 bestDirection = attackingForward;
            float bestScore = float.MinValue;
            for (int i = 0; i < directions.Length; i++)
            {
                Vector3 direction = directions[i];
                Vector3 projectedPoint = ball.position + direction * 4.2f;
                float opponentSpace = Mathf.Min(
                    NearestOpponentDistance(opposingTeam, projectedPoint), 10f);
                float forwardProgress = Vector3.Dot(direction, attackingForward);
                float escapeQuality = Vector3.Dot(direction, awayFromCarrier);
                float boundaryPenalty =
                    Mathf.Max(0f, Mathf.Abs(projectedPoint.x) - 31.5f) * 1.1f +
                    Mathf.Max(0f, Mathf.Abs(projectedPoint.z) - 51.0f) * 1.4f;
                float score = opponentSpace * 0.28f +
                    forwardProgress * 1.75f +
                    escapeQuality * 0.75f -
                    boundaryPenalty;
                if (score > bestScore)
                {
                    bestScore = score;
                    bestDirection = direction;
                }
            }

            float tacticalReleaseWeight = cleanWin ? 0.68f : 0.38f;
            Vector3 releaseDirection = Vector3.Lerp(
                awayFromCarrier, bestDirection, tacticalReleaseWeight);
            return releaseDirection.sqrMagnitude > 0.001f
                ? releaseDirection.normalized : bestDirection;
        }

        private IEnumerator ResolvePhysicalChallenge(
            PrototypeFootballerAgent challenger,
            PrototypeFootballerAgent carrier,
            PrototypeChallengeType challengeType,
            float initialClosingSpeed,
            float initialFromBehind,
            bool ballWasExposed,
            float duration,
            float contactFraction)
        {
            if (challenger == null || carrier == null || ball == null ||
                ballBody == null || challenger.IsFallen || carrier.IsFallen)
            {
                challengeResolutionInProgress = false;
                yield break;
            }

            challenger.BeginChallengeAction(
                challengeType, ball.position, duration, contactFraction);

            float elapsed = 0f;
            float contactTime = duration * contactFraction;
            while (elapsed < contactTime + 0.12f &&
                !challenger.ChallengeContactTriggered)
            {
                if (ballOwner != carrier || challenger == null || carrier == null ||
                    challenger.IsFallen || carrier.IsFallen)
                {
                    challenger.CancelChallengeAction();
                    challengeResolutionInProgress = false;
                    yield break;
                }

                elapsed += Time.deltaTime;
                float remainingContactTime = Mathf.Max(0f, contactTime - elapsed);
                Vector3 liveBallTarget = ball.position;
                if (ballBody != null && !ballBody.isKinematic)
                    liveBallTarget += ballBody.linearVelocity *
                        Mathf.Min(remainingContactTime, 0.14f);
                challenger.UpdateChallengeBallTarget(liveBallTarget);
                yield return null;
            }

            if (ballOwner != carrier || challenger == null || carrier == null ||
                challenger.IsFallen || carrier.IsFallen ||
                !challenger.ChallengeContactTriggered)
            {
                if (challenger != null)
                    challenger.CancelChallengeAction();
                challengeResolutionInProgress = false;
                nextTackleEvaluationTime = Time.time + 0.08f;
                yield break;
            }

            Vector3 carrierToDefender =
                challenger.transform.position - carrier.transform.position;
            carrierToDefender.y = 0f;
            Vector3 carrierFacing = carrier.FacingDirection;
            carrierFacing.y = 0f;
            if (carrierFacing.sqrMagnitude < 0.001f)
                carrierFacing = Vector3.forward * (carrier.IsHome ? 1f : -1f);
            carrierFacing.Normalize();

            float fromBehind = carrierToDefender.sqrMagnitude > 0.001f
                ? Mathf.Clamp01(-Vector3.Dot(
                    carrierFacing, carrierToDefender.normalized))
                : initialFromBehind;
            Vector3 ballFromCarrier = ball.position - carrier.transform.position;
            ballFromCarrier.y = 0f;
            bool ballExposed = ballFromCarrier.magnitude > 0.40f ||
                ballWasExposed;
            Vector3 toBall = ball.position - challenger.transform.position;
            toBall.y = 0f;
            float closingSpeed = Mathf.Max(0f, Vector3.Dot(
                challenger.CurrentVelocity - carrier.CurrentVelocity,
                toBall.sqrMagnitude > 0.001f ? toBall.normalized : Vector3.zero));
            if (closingSpeed < 0.05f)
                closingSpeed = Mathf.Max(0f, initialClosingSpeed);

            PrototypeKickStyle challengeContactStyle =
                challengeType == PrototypeChallengeType.PokeTackle ||
                challengeType == PrototypeChallengeType.StandingBlock
                    ? PrototypeKickStyle.InsideFootPass
                    : PrototypeKickStyle.DrivenInstep;
            Vector3 actualToeContact = challenger.GetKickBallContactPosition(
                challenger.ChallengeFoot, challengeContactStyle);
            float toeToBallDistance = Vector3.Distance(
                actualToeContact, ball.position);
            bool bootContact = challengeType != PrototypeChallengeType.ShoulderDuel &&
                toeToBallDistance <=
                    PrototypeFootballerAgent.ChallengeToeContactDistance + 0.06f;
            bool bodyContact = FlatDistance(
                challenger.transform.position, carrier.transform.position) <= 0.82f;

            // Do not call a foul unless the defender actually made a physical
            // body/boot contact. A missed tackle is not a whistle.
            if (!bootContact && !bodyContact)
            {
                challenger.CancelChallengeAction();
                challengeResolutionInProgress = false;
                carrier.SetTarget(carrier.transform.position);
                nextPassTime = Time.time + 0.18f;
                lastActionLabel = "TACKLE MISSED — CARRIER RETAINS BALL";
                Debug.Log("[TF3D][DUEL] Missed " + challengeType +
                    "; toe-to-ball=" + toeToBallDistance.ToString("0.00") +
                    "m; no body contact; possession retained.");
                yield break;
            }

            bool defenderPlayedBallFirst = bootContact;
            if (TryAwardChallengeFoul(
                challenger, carrier, closingSpeed, challengeType,
                fromBehind, defenderPlayedBallFirst))
            {
                challenger.CancelChallengeAction();
                challengeResolutionInProgress = false;
                yield break;
            }

            // A shoulder/body duel on the far side of the carrier cannot
            // move a ball it never reaches: without boot contact the ball
            // must genuinely be beside the challenger before it is dislodged.
            if (!bootContact &&
                FlatDistance(ball.position, challenger.transform.position) > 1.05f)
            {
                challenger.CancelChallengeAction();
                challengeResolutionInProgress = false;
                nextPassTime = Time.time + 0.18f;
                lastActionLabel = "DUEL — BALL OUT OF REACH, CARRIER RETAINS";
                Debug.Log("[TF3D][DUEL] Body duel without ball proximity; " +
                    "ball-to-defender=" + FlatDistance(
                        ball.position, challenger.transform.position)
                        .ToString("0.00") + "m; possession retained.");
                yield break;
            }

            PrototypeDecisionPlayer defenderData = BuildDecisionPlayer(challenger);
            PrototypeDecisionPlayer carrierData = BuildDecisionPlayer(carrier);
            float techniqueBonus = challengeType == PrototypeChallengeType.PokeTackle
                ? 6.5f : challengeType == PrototypeChallengeType.StandingBlock
                    ? 4.0f : challengeType == PrototypeChallengeType.SlideTackle
                        ? 2.0f : challengeType == PrototypeChallengeType.ShoulderDuel
                            ? -2.0f : 0f;
            float challengeQuality =
                defenderData.Tackling * 0.27f +
                challenger.StrengthRating * 0.14f +
                challenger.BalanceRating * 0.12f +
                challenger.AgilityRating * 0.12f +
                defenderData.Decisions * 0.13f +
                defenderData.Positioning * 0.08f +
                Mathf.Clamp(closingSpeed, 0f, 6.5f) * 2.5f +
                techniqueBonus;

            float carrierResistance =
                carrierData.Dribbling * 0.24f +
                carrier.BalanceRating * 0.22f +
                carrier.StrengthRating * 0.13f +
                carrierData.Composure * 0.15f +
                carrier.FirstTouchRating * 0.09f +
                carrierData.Decisions * 0.08f;
            if (Vector3.Dot(carrierFacing,
                carrierToDefender.sqrMagnitude > 0.001f
                    ? carrierToDefender.normalized : Vector3.zero) > 0.20f)
                carrierResistance += 7f;

            float fatiguePenalty = (1f - challenger.StaminaCondition) * 10f;
            float injuryPenalty = challenger.IsInjured
                ? challenger.InjurySeverity * 14f : 0f;
            challengeQuality -= fatiguePenalty + injuryPenalty;
            float techniqueOutcomeBonus =
                challengeType == PrototypeChallengeType.PokeTackle ? 0.025f :
                challengeType == PrototypeChallengeType.StandingBlock ? 0.015f :
                challengeType == PrototypeChallengeType.SlideTackle ? -0.015f :
                challengeType == PrototypeChallengeType.ShoulderDuel ? -0.055f : 0f;
            float measuredBallContactBonus = defenderPlayedBallFirst ? 0.04f : -0.02f;
            float cleanWinChance = Mathf.Clamp(
                0.33f + (challengeQuality - carrierResistance) * 0.0060f +
                techniqueOutcomeBonus + measuredBallContactBonus,
                0.08f, challengeType == PrototypeChallengeType.ShoulderDuel
                    ? 0.34f : 0.72f);

            float impactSpeed = Mathf.Clamp(
                1.1f + closingSpeed * 0.36f +
                challenger.StrengthRating * 0.010f -
                carrier.BalanceRating * 0.009f,
                0.9f, challengeType == PrototypeChallengeType.SlideTackle
                    ? 5.5f : 4.8f);

            bool cleanWin = Random.value < cleanWinChance;
            if (challengeType == PrototypeChallengeType.ShoulderDuel)
                cleanWin = cleanWin && Random.value < 0.72f;

            Vector3 knockDirection = carrier.transform.position -
                challenger.transform.position;
            knockDirection.y = 0f;
            if (knockDirection.sqrMagnitude < 0.001f)
                knockDirection = -challenger.FacingDirection;
            knockDirection.Normalize();

            if (bodyContact)
            {
                float carrierImpactScale =
                    challengeType == PrototypeChallengeType.SlideTackle ? 1f :
                    challengeType == PrototypeChallengeType.ShoulderDuel ? 0.72f :
                    challengeType == PrototypeChallengeType.StandingBlock ? 0.42f : 0.28f;
                carrier.ApplyTackleImpact(
                    knockDirection, impactSpeed * carrierImpactScale);

                if (challengeType == PrototypeChallengeType.ShoulderDuel)
                    challenger.ApplyTackleImpact(-knockDirection,
                        Mathf.Clamp(impactSpeed * 0.42f, 0.6f, 2.2f));
            }

            SetBallKinematic(false);
            Vector3 ballEscape = ball.position - carrier.transform.position;
            ballEscape.y = 0f;
            if (ballEscape.sqrMagnitude < 0.001f)
                ballEscape = Vector3.forward * (challenger.IsHome ? 1f : -1f);
            ballEscape.Normalize();
            if (challengeType != PrototypeChallengeType.ShoulderDuel)
                ballEscape = SelectTackleBallReleaseDirection(
                    challenger, carrier, ballEscape, cleanWin);

            float ballImpulseSpeed = cleanWin
                ? Mathf.Lerp(2.2f, 4.8f, cleanWinChance)
                : Mathf.Lerp(0.85f, 2.0f, ballExposed ? 0.8f : 0.25f);
            if (challengeType == PrototypeChallengeType.ShoulderDuel)
                ballImpulseSpeed *= 0.72f;
            Vector3 targetBallVelocity =
                challenger.CurrentVelocity * 0.22f +
                ballEscape * ballImpulseSpeed +
                Vector3.forward * (challenger.IsHome ? 1f : -1f) * 0.38f;
            Vector3 impulse = Vector3.ClampMagnitude(
                (targetBallVelocity - ballBody.linearVelocity) * ballBody.mass,
                ballBody.mass * 4.8f);
            ballBody.AddForceAtPosition(
                impulse, ball.position + Vector3.down * (BallRadius * 0.36f),
                ForceMode.Impulse);
            ApplyRollingSpin(ballBody.linearVelocity, 0.24f);

            ballOwner = null;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            looseBall = true;
            looseBallStartedAt = Time.time;
            homePossession = cleanWin ? challenger.IsHome : carrier.IsHome;
            lastTouchHomeTeam = cleanWin ? challenger.IsHome : carrier.IsHome;
            if (defenderPlayedBallFirst)
                CaptureOffsideSnapshot(challenger.IsHome, challenger);
            firstTouchUntil = Time.time + 0.12f;
            nextPassTime = Time.time + 0.50f;

            string actionLabel = cleanWin
                ? challengeType == PrototypeChallengeType.SlideTackle
                    ? "SLIDE TACKLE — BALL LOOSE"
                    : challengeType == PrototypeChallengeType.ShoulderDuel
                        ? "SHOULDER DUEL — BALL DISLODGED"
                        : "CLEAN TACKLE — LIVE BALL"
                : challengeType == PrototypeChallengeType.StandingBlock
                    ? "STANDING BLOCK — BALL DEFLECTED"
                    : challengeType == PrototypeChallengeType.ShoulderDuel
                        ? "SHOULDER DUEL — CARRIER RETAINS ADVANTAGE"
                        : "POKE ATTEMPT — LOOSE BALL";
            lastActionLabel = actionLabel;

            Debug.Log("[TF3D][DUEL] " + challengeType +
                "; defender #" + challenger.ShirtNumber +
                "; carrier #" + carrier.ShirtNumber +
                "; closing=" + closingSpeed.ToString("0.0") + "m/s" +
                "; fromBehind=" + fromBehind.ToString("0.00") +
                "; ballFirst=" + defenderPlayedBallFirst +
                "; win=" + cleanWin +
                "; probability=" + (cleanWinChance * 100f).ToString("0") + "%.");

            if (challenger != null && !challenger.IsFallen)
                challenger.SetFacingDirection(ball.position - challenger.transform.position);
            UpdateTacticalMovement();

            challengeResolutionInProgress = false;
            yield return null;
        }

        private PrototypeFootballerAgent FindFastestOutfieldArrival(
            List<PrototypeFootballerAgent> team, Vector3 target)
        {
            if (team == null || team.Count == 0)
                return null;

            PrototypeFootballerAgent best = null;
            float bestArrival = float.MaxValue;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent candidate = team[i];
                if (IsPlayerSentOff(candidate) ||
                    candidate.Role ==
                        PrototypePlayerRole.Goalkeeper)
                    continue;

                float arrival = EstimateDecisionArrivalTime(
                    BuildDecisionPlayer(candidate), target);
                if (arrival < bestArrival)
                {
                    bestArrival = arrival;
                    best = candidate;
                }
            }

            return best;
        }


        private bool TryHandleBallOutOfPlay(
            Vector3 previousPosition, Vector3 currentPosition)
        {
            if (ballBody == null || deadBallRestartInProgress)
                return false;

            float halfWidth = PitchWidth * 0.5f;
            float halfLength = GoalLineZ;
            bool crossedSide = Mathf.Abs(currentPosition.x) >= halfWidth + BallRadius - 0.002f;
            bool crossedGoal = Mathf.Abs(currentPosition.z) >= halfLength + BallRadius - 0.002f;
            if (!crossedSide && !crossedGoal)
                return false;

            // Prefer the boundary crossed first in this physics step.
            float sideT = float.MaxValue;
            float goalT = float.MaxValue;
            if (crossedSide)
            {
                float sideDirection = Mathf.Sign(currentPosition.x);
                float previousSide = previousPosition.x * sideDirection;
                float currentSide = currentPosition.x * sideDirection;
                float sideDelta = currentSide - previousSide;
                sideT = Mathf.Abs(sideDelta) > 0.0001f
                    ? Mathf.Clamp01((halfWidth + BallRadius - previousSide) / sideDelta)
                    : 0f;
            }
            if (crossedGoal)
            {
                float goalDirection = Mathf.Sign(currentPosition.z);
                float previousGoal = previousPosition.z * goalDirection;
                float currentGoal = currentPosition.z * goalDirection;
                float goalDelta = currentGoal - previousGoal;
                goalT = Mathf.Abs(goalDelta) > 0.0001f
                    ? Mathf.Clamp01((halfLength + BallRadius - previousGoal) / goalDelta)
                    : 0f;
            }

            bool isGoalLine = crossedGoal && goalT <= sideT;
            Vector3 crossing = Vector3.Lerp(previousPosition, currentPosition,
                isGoalLine ? goalT : sideT);

            OutOfPlayRestartType restartType;
            bool restartHome;
            if (!isGoalLine)
            {
                restartType = OutOfPlayRestartType.ThrowIn;
                restartHome = !lastTouchHomeTeam;
                crossing.x = Mathf.Sign(currentPosition.x) * halfWidth;
                crossing.z = Mathf.Clamp(crossing.z, -halfLength + 1.0f, halfLength - 1.0f);
            }
            else
            {
                bool defendingHome = currentPosition.z < 0f;
                bool lastTouchWasDefender = lastTouchHomeTeam == defendingHome;
                restartType = lastTouchWasDefender
                    ? OutOfPlayRestartType.CornerKick
                    : OutOfPlayRestartType.GoalKick;
                restartHome = lastTouchWasDefender ? !defendingHome : defendingHome;
                crossing.z = Mathf.Sign(currentPosition.z) * halfLength;
                crossing.x = Mathf.Clamp(crossing.x, -halfWidth + 0.7f, halfWidth - 0.7f);

                if (restartType == OutOfPlayRestartType.CornerKick)
                {
                    crossing.x = Mathf.Sign(crossing.x == 0f ? currentPosition.x : crossing.x) *
                        (halfWidth - 0.45f);
                }
                else
                {
                    crossing.x = Mathf.Clamp(crossing.x, -3.2f, 3.2f);
                    crossing.z = defendingHome ? -45.5f : 45.5f;
                }
            }

            BeginOutOfPlayRestart(restartType, restartHome, crossing);
            return true;
        }

        private void BeginOutOfPlayRestart(
            OutOfPlayRestartType restartType, bool restartHome, Vector3 restartPosition)
        {
            ClearOffsideSnapshot();

            // If advantage has not materialized, recall the original foul rather
            // than award a secondary restart for the ball leaving play.
            if (advantageActive)
            {
                PrototypeFootballerAgent offender = advantageOffender;
                PrototypeFootballerAgent fouled = advantageFouledPlayer;
                Vector3 originalFoul = advantageRestartPosition;
                bool straightRed = advantageStraightRed;
                bool caution = advantageCaution;
                float fromBehind = advantageFromBehind;
                ClearAdvantageState();
                if (offender != null && fouled != null)
                {
                    BeginFoulRestart(
                        offender, fouled, originalFoul,
                        straightRed, caution, fromBehind);
                    return;
                }
            }

            // A ball that has left the pitch is dead. Cancel the in-flight action so
            // an older pass coroutine cannot reclaim possession after the restart.
            StopAllCoroutines();
            cornerRoutineLockedPlayers.Clear();
            cornerRoutineLockUntil = 0f;
            challengeResolutionInProgress = false;
            aerialResolutionInProgress = false;
            passInProgress = false;
            ballOwner = null;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            shotInProgress = false;
            goalAwardedForCurrentShot = false;
            shotGoalkeeperContact = false;
            shotGoalkeeperCaught = false;
            shotDefenderBlocked = false;
            looseBall = false;
            looseBallStartedAt = -1f;
            deadBallRestartInProgress = true;

            if (ballBody != null)
            {
                SetBallKinematic(true);
                SetBallPosition(restartPosition + Vector3.up * BallRadius);
            }

            string restartName = restartType == OutOfPlayRestartType.ThrowIn
                ? "THROW-IN"
                : restartType == OutOfPlayRestartType.CornerKick
                    ? "CORNER KICK" : "GOAL KICK";
            string pendingCard = ApplyPendingAdvantageDiscipline();
            TryMakeAutomaticSubstitutions();
            lastActionLabel = string.IsNullOrEmpty(pendingCard)
                ? restartName : pendingCard + " — " + restartName;
            Debug.Log("[TF3D][RESTART] " + restartName +
                " awarded to " + (restartHome ? "HOME" : "AWAY") +
                " at " + restartPosition + ".");

            StartCoroutine(ExecuteOutOfPlayRestart(
                restartType, restartHome, restartPosition));
        }

        private PrototypeFootballerAgent FindNearestThrowInReceiver(
            List<PrototypeFootballerAgent> team,
            PrototypeFootballerAgent taker,
            Vector3 restartPosition)
        {
            if (team == null)
                return null;

            // Prefer the nearest active outfield teammate. Only fall back to the
            // goalkeeper if every outfield option is removed or outside the range.
            for (int includeGoalkeeper = 0; includeGoalkeeper <= 1; includeGoalkeeper++)
            {
                PrototypeFootballerAgent nearest = null;
                float bestDistance = float.MaxValue;
                float minimumDistance = 3.5f;
                float maximumDistance = includeGoalkeeper == 0 ? 22f : 36f;

                for (int i = 0; i < team.Count; i++)
                {
                    PrototypeFootballerAgent candidate = team[i];
                    if (candidate == null || candidate == taker ||
                        IsPlayerSentOff(candidate) || candidate.IsFallen)
                        continue;
                    if (includeGoalkeeper == 0 &&
                        candidate.Role == PrototypePlayerRole.Goalkeeper)
                        continue;
                    if (includeGoalkeeper == 1 &&
                        candidate.Role != PrototypePlayerRole.Goalkeeper)
                        continue;

                    float distance = FlatDistance(
                        candidate.transform.position, restartPosition);
                    if (distance < minimumDistance || distance > maximumDistance)
                        continue;

                    if (distance < bestDistance)
                    {
                        bestDistance = distance;
                        nearest = candidate;
                    }
                }

                if (nearest != null)
                {
                    Debug.Log("[TF3D][THROW-IN] Nearest receiver=#" +
                        nearest.ShirtNumber + ", distance=" +
                        bestDistance.ToString("0.0") + "m, keeperFallback=" +
                        (includeGoalkeeper == 1) + ".");
                    return nearest;
                }
            }

            return null;
        }

        private PrototypeFootballerAgent FindBestRestartOutlet(
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> opponents,
            PrototypeFootballerAgent taker,
            Vector3 restartPosition,
            float minimumDistance,
            float maximumDistance)
        {
            PrototypeFootballerAgent best = null;
            float bestScore = float.MinValue;
            if (team == null)
                return null;

            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent candidate = team[i];
                if (candidate == null || candidate == taker ||
                    IsPlayerSentOff(candidate) || candidate.IsFallen ||
                    candidate.Role == PrototypePlayerRole.Goalkeeper)
                    continue;

                float distance = FlatDistance(candidate.transform.position, restartPosition);
                if (distance < minimumDistance || distance > maximumDistance)
                    continue;
                float pressure = NearestOpponentDistance(
                    opponents, candidate.transform.position);
                float forward = Mathf.Abs(candidate.transform.position.z - restartPosition.z);
                float score =
                    candidate.PassingRating * 0.32f +
                    candidate.VisionRating * 0.20f +
                    candidate.FirstTouchRating * 0.18f +
                    candidate.DecisionMakingRating * 0.14f +
                    Mathf.Clamp(pressure, 0f, 9f) * 1.15f -
                    distance * 0.28f -
                    Mathf.Abs(forward - 5f) * 0.12f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = candidate;
                }
            }
            return best;
        }

        private PrototypeFootballerAgent FindBestCornerRunner(
            List<PrototypeFootballerAgent> team,
            HashSet<PrototypeFootballerAgent> assigned,
            Vector3 target)
        {
            PrototypeFootballerAgent best = null;
            float bestScore = float.MinValue;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || player.Role == PrototypePlayerRole.Goalkeeper ||
                    IsPlayerSentOff(player) || assigned.Contains(player))
                    continue;

                float roleBonus = player.Role == PrototypePlayerRole.Striker
                    ? 5.5f
                    : player.Role == PrototypePlayerRole.CentreBack ? 4.5f
                    : player.Role == PrototypePlayerRole.Winger ? 2f : 0f;
                float score =
                    player.HeadingRating * 0.34f +
                    player.JumpRating * 0.24f +
                    player.StrengthRating * 0.13f +
                    player.PositioningRating * 0.14f +
                    player.CurrentStaminaRating * 0.10f +
                    roleBonus -
                    FlatDistance(player.transform.position, target) * 0.045f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = player;
                }
            }
            if (best != null)
                assigned.Add(best);
            return best;
        }

        private void SetCornerRunner(
            PrototypeFootballerAgent runner, Vector3 target, int attackDirection)
        {
            if (runner == null)
                return;
            target.x = Mathf.Clamp(target.x, -29f, 29f);
            target.z = Mathf.Clamp(target.z, -48f, 48f);
            runner.SetTarget(target);
            runner.SetFacingDirection(new Vector3(
                -target.x * 0.12f, 0f, attackDirection * GoalLineZ - target.z));
            cornerRoutineLockedPlayers.Add(runner);
        }

        private PrototypeCornerRoutine SelectCornerRoutine(
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> opponents,
            PrototypeFootballerAgent taker,
            Vector3 cornerPosition)
        {
            PrototypeFootballerAgent shortOutlet = FindBestRestartOutlet(
                team, opponents, taker, cornerPosition, 5f, 14f);
            float takerPressure = taker != null
                ? NearestOpponentDistance(opponents, taker.transform.position) : 0f;
            if (shortOutlet != null && takerPressure > 2.6f &&
                Random.value < 0.19f)
                return PrototypeCornerRoutine.ShortCorner;

            float attackingAerial = 0f;
            float defendingAerial = 0f;
            int attackingCount = 0;
            int defendingCount = 0;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || player.Role == PrototypePlayerRole.Goalkeeper ||
                    IsPlayerSentOff(player))
                    continue;
                attackingAerial += player.HeadingRating * 0.55f +
                    player.JumpRating * 0.45f;
                attackingCount++;
            }
            for (int i = 0; i < opponents.Count; i++)
            {
                PrototypeFootballerAgent player = opponents[i];
                if (player == null || player.Role == PrototypePlayerRole.Goalkeeper ||
                    IsPlayerSentOff(player))
                    continue;
                defendingAerial += player.HeadingRating * 0.55f +
                    player.JumpRating * 0.45f;
                defendingCount++;
            }
            float aerialAdvantage = attackingCount > 0 && defendingCount > 0
                ? attackingAerial / attackingCount - defendingAerial / defendingCount
                : 0f;
            float draw = Random.value;
            if (aerialAdvantage > 7f)
                return draw < 0.62f
                    ? PrototypeCornerRoutine.NearPostInswinger
                    : PrototypeCornerRoutine.FarPostOutswinger;
            if (aerialAdvantage < -5f)
                return draw < 0.55f
                    ? PrototypeCornerRoutine.LowCutback
                    : PrototypeCornerRoutine.PenaltySpotDelivery;
            if (draw < 0.28f)
                return PrototypeCornerRoutine.NearPostInswinger;
            if (draw < 0.52f)
                return PrototypeCornerRoutine.FarPostOutswinger;
            if (draw < 0.78f)
                return PrototypeCornerRoutine.PenaltySpotDelivery;
            return PrototypeCornerRoutine.LowCutback;
        }

        private void PrepareCornerRoutine(
            List<PrototypeFootballerAgent> team,
            List<PrototypeFootballerAgent> opponents,
            PrototypeFootballerAgent taker,
            Vector3 cornerPosition,
            int attackDirection,
            PrototypeCornerRoutine routine,
            out PrototypeFootballerAgent shortOutlet)
        {
            cornerRoutineLockedPlayers.Clear();
            HashSet<PrototypeFootballerAgent> assigned =
                new HashSet<PrototypeFootballerAgent>();
            shortOutlet = FindBestRestartOutlet(
                team, opponents, taker, cornerPosition, 5f, 14f);
            if (shortOutlet != null)
                assigned.Add(shortOutlet);

            float side = Mathf.Sign(cornerPosition.x);
            if (Mathf.Abs(side) < 0.01f)
                side = 1f;
            float goalZ = attackDirection * GoalLineZ;
            Vector3 nearPost = new Vector3(
                side * 4.4f, 0f, goalZ - attackDirection * 7.0f);
            Vector3 farPost = new Vector3(
                -side * 4.4f, 0f, goalZ - attackDirection * 5.4f);
            Vector3 penaltySpot = new Vector3(
                0f, 0f, goalZ - attackDirection * 11.5f);
            Vector3 cutbackEdge = new Vector3(
                -side * 5.2f, 0f, goalZ - attackDirection * 18.5f);

            PrototypeFootballerAgent nearRunner =
                FindBestCornerRunner(team, assigned, nearPost);
            PrototypeFootballerAgent farRunner =
                FindBestCornerRunner(team, assigned, farPost);
            PrototypeFootballerAgent centralRunner =
                FindBestCornerRunner(team, assigned, penaltySpot);
            PrototypeFootballerAgent edgeRunner =
                FindBestCornerRunner(team, assigned, cutbackEdge);

            SetCornerRunner(nearRunner,
                routine == PrototypeCornerRoutine.NearPostInswinger
                    ? nearPost + Vector3.forward * (attackDirection * 1.2f) : nearPost,
                attackDirection);
            SetCornerRunner(farRunner, farPost, attackDirection);
            SetCornerRunner(centralRunner, penaltySpot, attackDirection);
            SetCornerRunner(edgeRunner, cutbackEdge, attackDirection);
            if (shortOutlet != null)
            {
                Vector3 shortTarget = cornerPosition +
                    new Vector3(-side * 8.0f, 0f, attackDirection * 5.2f);
                SetCornerRunner(shortOutlet, shortTarget, attackDirection);
            }

            // Preserve a small rest-defence structure outside the penalty area:
            // a holding midfielder stays central and another player protects the
            // opposite channel against a first-pass counterattack.
            int restDefence = 0;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || player == taker ||
                    player.Role == PrototypePlayerRole.Goalkeeper ||
                    assigned.Contains(player) || IsPlayerSentOff(player))
                    continue;
                if (player.Role == PrototypePlayerRole.DefensiveMidfielder ||
                    player.Role == PrototypePlayerRole.CentralMidfielder)
                {
                    Vector3 restTarget = new Vector3(
                        restDefence == 0 ? -side * 9f : side * 10f,
                        0f, goalZ - attackDirection * 24f);
                    SetCornerRunner(player, restTarget, attackDirection);
                    restDefence++;
                    if (restDefence >= 2)
                        break;
                }
            }

            Debug.Log("[TF3D][SET-PIECE] Corner routine=" + routine +
                "; near=" + (nearRunner != null ? nearRunner.ShirtNumber : -1) +
                "; far=" + (farRunner != null ? farRunner.ShirtNumber : -1) +
                "; penalty=" + (centralRunner != null ? centralRunner.ShirtNumber : -1) +
                "; edge=" + (edgeRunner != null ? edgeRunner.ShirtNumber : -1) +
                "; short=" + (shortOutlet != null ? shortOutlet.ShirtNumber : -1) + ".");
        }

        private int PositionPlayersForOutOfPlayRestart(
            List<PrototypeFootballerAgent> team,
            PrototypeFootballerAgent taker,
            PrototypeFootballerAgent designatedOutlet,
            OutOfPlayRestartType restartType,
            Vector3 restartPosition,
            int attackDirection,
            bool teamHasRestart,
            PrototypeFootballerAgent firstPressingDefender)
        {
            if (team == null)
                return 0;

            int assigned = 0;
            int outfieldOrdinal = 0;
            float side = Mathf.Sign(restartPosition.x);
            if (Mathf.Abs(side) < 0.01f)
                side = 1f;

            // Keep the selected short outlet available instead of sending it away
            // with the rest of the team shape.
            if (designatedOutlet != null && designatedOutlet != taker &&
                !IsPlayerSentOff(designatedOutlet))
            {
                designatedOutlet.SetTarget(designatedOutlet.transform.position);
                designatedOutlet.SetFacingDirection(
                    restartPosition - designatedOutlet.transform.position);
                assigned++;
            }

            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (player == null || player == taker || player == designatedOutlet ||
                    IsPlayerSentOff(player))
                    continue;

                Vector3 home = player.HomePosition;
                float homeProgress = home.z * attackDirection;
                Vector3 target = Vector3.zero;

                if (player.Role == PrototypePlayerRole.Goalkeeper)
                {
                    float keeperZ = restartType == OutOfPlayRestartType.CornerKick &&
                        !teamHasRestart
                        ? -attackDirection * (GoalLineZ - 0.65f)
                        : -attackDirection * (GoalLineZ - 1.6f);
                    target = new Vector3(0f, 0f, keeperZ);
                }
                else if (restartType == OutOfPlayRestartType.CornerKick)
                {
                    float goalZ = teamHasRestart
                        ? attackDirection * GoalLineZ
                        : -attackDirection * GoalLineZ;
                    float depth;
                    float targetX = home.x * 0.82f;

                    if (teamHasRestart)
                    {
                        float forwardRating = Mathf.InverseLerp(
                            -35f, -5f, homeProgress);
                        depth = Mathf.Lerp(26f, 7f, forwardRating);
                        target.z = goalZ - attackDirection * depth;
                    }
                    else
                    {
                        depth = outfieldOrdinal < 2 ? 5.8f
                            : outfieldOrdinal < 5 ? 9.0f
                            : outfieldOrdinal < 8 ? 14.0f : 20.0f;
                        target.z = goalZ + attackDirection * depth;
                    }

                    target.x = targetX;
                    target.y = 0f;
                    outfieldOrdinal++;
                }
                else if (restartType == OutOfPlayRestartType.GoalKick)
                {
                    float offset;
                    if (teamHasRestart)
                    {
                        offset = homeProgress <= -28f ? 10f
                            : homeProgress <= -12f ? 19f
                            : homeProgress <= -2f ? 28f : 35f;
                        target.z = restartPosition.z + attackDirection * offset;
                    }
                    else
                    {
                        offset = homeProgress <= -28f ? 30f
                            : homeProgress <= -12f ? 24f
                            : homeProgress <= -2f ? 19f : 16f;
                        target.z = restartPosition.z - attackDirection * offset;
                    }

                    target.x = home.x * 0.84f;
                    target.y = 0f;
                }
                else if (restartType == OutOfPlayRestartType.ThrowIn && teamHasRestart)
                {
                    // Throw-in support runs form three staggered lines instead of
                    // leaving ten players frozen on their previous open-play targets.
                    float forwardOffset = homeProgress <= -28f ? -16f
                        : homeProgress <= -12f ? -7f
                        : homeProgress <= -2f ? 3f : 9f;
                    target = new Vector3(
                        home.x * 0.84f, 0f,
                        restartPosition.z + attackDirection * forwardOffset);
                }
                else if (restartType == OutOfPlayRestartType.ThrowIn &&
                    !teamHasRestart && player == firstPressingDefender)
                {
                    // Opponents remain at least two metres inside the touchline and
                    // move into an active, legal pressing distance from the throw.
                    target = new Vector3(
                        side * (PitchWidth * 0.5f - 2.4f),
                        0f,
                        restartPosition.z - attackDirection * 1.2f);
                }
                else if (restartType == OutOfPlayRestartType.ThrowIn)
                {
                    float defensiveOffset = homeProgress <= -28f ? 9f
                        : homeProgress <= -12f ? 4f
                        : homeProgress <= -2f ? -1f : -7f;
                    target = new Vector3(
                        home.x * 0.80f, 0f,
                        restartPosition.z - attackDirection * defensiveOffset);
                }
                else
                {
                    target = player.transform.position;
                }

                target.x = Mathf.Clamp(target.x, -31.5f, 31.5f);
                target.z = Mathf.Clamp(target.z, -47.5f, 47.5f);
                player.SetTarget(target);
                player.SetFacingDirection(teamHasRestart
                    ? Vector3.forward * attackDirection
                    : restartPosition - player.transform.position);
                assigned++;
            }

            return assigned;
        }

        private IEnumerator ExecuteOutOfPlayRestart(
            OutOfPlayRestartType restartType, bool restartHome, Vector3 restartPosition)
        {
            yield return new WaitForSeconds(0.55f);

            List<PrototypeFootballerAgent> team = restartHome ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> opponents = restartHome ? awayTeam : homeTeam;
            if (team == null || team.Count == 0 || ball == null || ballBody == null)
            {
                deadBallRestartInProgress = false;
                yield break;
            }

            int attackDirection = restartHome ? 1 : -1;
            PrototypeFootballerAgent taker = restartType == OutOfPlayRestartType.GoalKick
                ? team[0]
                : FindFastestOutfieldArrival(team, restartPosition);
            if (taker == null)
                taker = FindNearestPlayer(team, restartPosition);

            PrototypeCornerRoutine cornerRoutine =
                restartType == OutOfPlayRestartType.CornerKick
                    ? SelectCornerRoutine(team, opponents, taker, restartPosition)
                    : PrototypeCornerRoutine.PenaltySpotDelivery;
            PrototypeFootballerAgent shortOutlet = null;

            PrototypeFootballerAgent throwReceiver = restartType ==
                OutOfPlayRestartType.ThrowIn
                    ? FindNearestThrowInReceiver(team, taker, restartPosition)
                    : null;
            PrototypeFootballerAgent goalKickReceiver = restartType ==
                OutOfPlayRestartType.GoalKick
                    ? FindBestRestartOutlet(
                        team, opponents, taker, restartPosition, 7f, 25f)
                    : null;

            // Dead-ball play pauses open-play decisions, not player movement. Give
            // both teams explicit restart slots so they jog into shape while the
            // taker approaches the ball and the restart animation is prepared.
            int attackingSetPieceMovers = PositionPlayersForOutOfPlayRestart(
                team, taker, throwReceiver != null ? throwReceiver : goalKickReceiver,
                restartType, restartPosition, attackDirection, true, null);
            PrototypeFootballerAgent firstPressingDefender =
                restartType == OutOfPlayRestartType.ThrowIn
                    ? FindFastestOutfieldArrival(opponents, restartPosition)
                    : null;
            int defendingSetPieceMovers = PositionPlayersForOutOfPlayRestart(
                opponents, null, null, restartType, restartPosition,
                -attackDirection, false, firstPressingDefender);

            if (restartType == OutOfPlayRestartType.CornerKick)
                PrepareCornerRoutine(
                    team, opponents, taker, restartPosition,
                    attackDirection, cornerRoutine, out shortOutlet);

            Debug.Log("[TF3D][RESTART] Set-piece movement targets assigned: attacking=" +
                attackingSetPieceMovers + ", defending=" + defendingSetPieceMovers +
                ", restart=" + restartType + ".");

            Vector3 aimDirection;
            Vector3 takerPosition;
            if (restartType == OutOfPlayRestartType.ThrowIn)
            {
                aimDirection = throwReceiver != null
                    ? (throwReceiver.transform.position - restartPosition).normalized
                    : new Vector3(
                        -Mathf.Sign(restartPosition.x) * 0.22f, 0f, attackDirection).normalized;
                takerPosition = restartPosition -
                    Vector3.right * Mathf.Sign(restartPosition.x) * 0.45f;
            }
            else if (restartType == OutOfPlayRestartType.CornerKick)
            {
                aimDirection = new Vector3(
                    -Mathf.Sign(restartPosition.x) * 0.24f, 0f, attackDirection).normalized;
                takerPosition = restartPosition - aimDirection * 0.48f;
            }
            else
            {
                aimDirection = goalKickReceiver != null
                    ? (goalKickReceiver.transform.position - restartPosition).normalized
                    : new Vector3(
                        Mathf.Clamp(-taker.transform.position.x * 0.025f, -0.22f, 0.22f),
                        0f, attackDirection).normalized;
                takerPosition = restartPosition - aimDirection * 0.48f;
            }

            taker.SetRestartTarget(takerPosition);
            taker.SetFacingDirection(aimDirection);
            float approachElapsed = 0f;
            while (approachElapsed < 2.4f &&
                Vector3.Distance(taker.transform.position, takerPosition) > 1.05f)
            {
                approachElapsed += Time.deltaTime;
                yield return null;
            }

            if (restartType == OutOfPlayRestartType.ThrowIn)
            {
                // The ball follows both hand anchors while the player lifts it,
                // loads it behind the head and drives it forward. Release is read
                // from the animation's one-shot marker, never from a fixed delay.
                SetBallKinematic(true);
                taker.BeginThrowInPose(aimDirection, 1.18f);
                float throwPoseWait = 0f;
                while (!taker.ThrowInReleaseTriggered && throwPoseWait < 2.40f)
                {
                    SetBallPosition(taker.ThrowInBallHoldPosition);
                    throwPoseWait += Time.deltaTime;
                    yield return null;
                }

                Vector3 handRelease;
                if (taker.ThrowInReleaseTriggered)
                {
                    handRelease = taker.ThrowInReleaseWorldPosition;
                }
                else
                {
                    // Fail-safe for a missing/disabled animation update. Use the
                    // real hand position and log the missed marker rather than
                    // teleporting the ball to a fabricated release coordinate.
                    handRelease = taker.ThrowInBallHoldPosition;
                    taker.CancelThrowInPose();
                    Debug.LogWarning("[TF3D][THROW-IN] Release marker timed out; using measured hand position.");
                }
                SetBallPosition(handRelease);
                SetBallKinematic(false);
                if (throwReceiver != null)
                {
                    // A normal throw-in is delivered to the nearest teammate's
                    // current position, not into the space in front of a sprint.
                    Vector3 receiverPosition = throwReceiver.transform.position;
                    receiverPosition.y = 0f;
                    // The receiver's restart-shape target was assigned before
                    // the throw. Hold the current receiving point for this flight.
                    throwReceiver.SetTarget(receiverPosition);
                    throwReceiver.SetFacingDirection(handRelease - receiverPosition);
                    taker.SetFacingDirection(receiverPosition - handRelease);

                    Vector3 target = receiverPosition + Vector3.up * 0.92f;
                    float throwDistance = FlatDistance(handRelease, target);

                    // Keep the throw fast enough to reach an 18m outlet without
                    // flattening the arc into an underpowered, short flight.
                    float throwFlightTime = Mathf.Clamp(
                        throwDistance / 15f, 0.65f, 1.20f);
                    Vector3 launch = SolveBallLaunchVelocity(
                        handRelease, target, throwFlightTime, 18f);
                    ballBody.linearVelocity = Vector3.ClampMagnitude(
                        launch, 18f);
                    lastActionLabel = "THROW-IN — TO #" + throwReceiver.ShirtNumber;
                    Debug.Log("[TF3D][THROW-IN] Delivered to nearest teammate #" +
                        throwReceiver.ShirtNumber + " at " + target +
                        ", flight=" + throwFlightTime.ToString("0.00") +
                        "s, launch=" + ballBody.linearVelocity.magnitude.ToString("0.0") + "m/s.");
                }
                else
                {
                    ballBody.linearVelocity = aimDirection * 8.6f + Vector3.up * 5.1f;
                    lastActionLabel = "LONG THROW-IN — BOX DELIVERY";
                }
            }
            else
            {
                Vector3 kickStart = restartPosition + Vector3.up * BallRadius;
                SetBallPosition(kickStart);
                taker.PrepareForKick(aimDirection);
                PrototypeFootSide foot = taker.SelectKickFoot(kickStart);
                bool kickStarted = taker.BeginKick(
                    foot, kickStart, 0.70f, 0.55f,
                    restartType == OutOfPlayRestartType.CornerKick ? 0.82f : 0.96f);
                float kickWait = 0f;
                while (kickStarted && !taker.KickContactTriggered && kickWait < 1.10f)
                {
                    SetBallPosition(taker.KickBallWorldPosition);
                    kickWait += Time.deltaTime;
                    yield return null;
                }
                if (kickStarted && !taker.KickContactTriggered)
                    taker.CancelKick();
                else if (kickStarted)
                    kickStart = taker.KickBallWorldPosition;

                SetBallPosition(kickStart);
                Vector3 target;
                float flightTime;
                float maximumSpeed;
                if (restartType == OutOfPlayRestartType.CornerKick &&
                    cornerRoutine == PrototypeCornerRoutine.ShortCorner &&
                    shortOutlet != null)
                {
                    target = shortOutlet.transform.position +
                        shortOutlet.CurrentVelocity * 0.05f + Vector3.up * 0.95f;
                    flightTime = 0.62f;
                    maximumSpeed = 18f;
                    lastActionLabel = "SHORT CORNER — QUICK PASS";
                }
                else if (restartType == OutOfPlayRestartType.CornerKick)
                {
                    float cornerSide = Mathf.Sign(restartPosition.x);
                    float goalZ = attackDirection * GoalLineZ;
                    switch (cornerRoutine)
                    {
                        case PrototypeCornerRoutine.NearPostInswinger:
                            target = new Vector3(
                                cornerSide * 4.0f, 2.15f,
                                goalZ - attackDirection * 6.0f);
                            flightTime = 1.10f;
                            maximumSpeed = 25f;
                            lastActionLabel = "CORNER — NEAR POST INSWINGER";
                            break;
                        case PrototypeCornerRoutine.FarPostOutswinger:
                            target = new Vector3(
                                -cornerSide * 4.5f, 2.40f,
                                goalZ - attackDirection * 4.4f);
                            flightTime = 1.32f;
                            maximumSpeed = 25f;
                            lastActionLabel = "CORNER — FAR POST OUTSWINGER";
                            break;
                        case PrototypeCornerRoutine.LowCutback:
                            target = new Vector3(
                                -cornerSide * 3.2f, 0.82f,
                                goalZ - attackDirection * 15.4f);
                            flightTime = 0.88f;
                            maximumSpeed = 24f;
                            lastActionLabel = "CORNER — LOW CUTBACK";
                            break;
                        default:
                            target = new Vector3(
                                0f, 2.05f, goalZ - attackDirection * 10.8f);
                            flightTime = 1.18f;
                            maximumSpeed = 25f;
                            lastActionLabel = "CORNER — PENALTY SPOT DELIVERY";
                            break;
                    }
                }
                else if (restartType == OutOfPlayRestartType.GoalKick &&
                    goalKickReceiver != null)
                {
                    target = goalKickReceiver.transform.position +
                        goalKickReceiver.CurrentVelocity * 0.05f + Vector3.up * 0.85f;
                    flightTime = 0.82f;
                    maximumSpeed = 21f;
                    lastActionLabel = "GOAL KICK — SHORT BUILD-UP";
                }
                else
                {
                    target = new Vector3(
                        Random.Range(-11f, 11f), 2.8f, attackDirection * 12f);
                    flightTime = 2.15f;
                    maximumSpeed = 28f;
                    lastActionLabel = "GOAL KICK — LONG DISTRIBUTION";
                }

                Vector3 launchVelocity = SolveBallLaunchVelocity(
                    kickStart, target, flightTime, maximumSpeed,
                    foot, taker.PassingRating / 100f, false);
                SetBallKinematic(false);
                ballBody.linearVelocity = launchVelocity;
                ApplyBootStrikeSpin(
                    foot, target - kickStart, launchVelocity.magnitude,
                    taker.PassingRating / 100f, false);
            }

            ClearOffsideSnapshot();
            lastTouchHomeTeam = restartHome;
            homePossession = restartHome;
            passInProgress = false;
            ballOwner = null;
            intendedReceiver = restartType == OutOfPlayRestartType.ThrowIn
                ? throwReceiver : null;
            looseBall = true;
            looseBallStartedAt = Time.time;
            deadBallRestartInProgress = false;
            if (restartType == OutOfPlayRestartType.ThrowIn &&
                throwReceiver == null)
                lastActionLabel = "LONG THROW-IN — BALL LIVE";
            else if (restartType == OutOfPlayRestartType.ThrowIn)
                lastActionLabel = "SHORT THROW-IN — BALL LIVE";
            else if (restartType == OutOfPlayRestartType.GoalKick)
                lastActionLabel = goalKickReceiver != null
                    ? "GOAL KICK — SHORT BUILD-UP"
                    : "GOAL KICK — LONG DISTRIBUTION";
            if (restartType == OutOfPlayRestartType.CornerKick)
                cornerRoutineLockUntil = Time.time + 3.2f;
            else
            {
                cornerRoutineLockedPlayers.Clear();
                cornerRoutineLockUntil = 0f;
            }
            nextTacticalDecisionTime = Time.time + 0.05f;
            UpdateTacticalMovement();
        }

        private PrototypeFootballerAgent FindBestAerialContestant(
            List<PrototypeFootballerAgent> team,
            Vector3 interceptPoint,
            float timeToContact,
            bool allowGoalkeeper,
            out float bestScore,
            out float bestArrival,
            PrototypeFootballerAgent requiredReceiver = null,
            bool restrictToRequiredReceiver = false)
        {
            PrototypeFootballerAgent best = null;
            bestScore = float.MinValue;
            bestArrival = float.MaxValue;
            if (team == null)
                return null;

            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent player = team[i];
                if (restrictToRequiredReceiver && player != requiredReceiver)
                    continue;
                if (IsPlayerSentOff(player) || player.IsFallen ||
                    player.IsInjured && player.InjurySeverity > 0.88f)
                    continue;

                bool goalkeeper = player.Role == PrototypePlayerRole.Goalkeeper;
                if (goalkeeper)
                {
                    if (!allowGoalkeeper)
                        continue;
                    float ownGoalZ = player.IsHome ? -GoalLineZ : GoalLineZ;
                    float depth = Mathf.Abs(interceptPoint.z - ownGoalZ);
                    if (Mathf.Abs(interceptPoint.x) > 20.16f || depth > 16.7f)
                        continue;
                }

                float arrival = EstimateDecisionArrivalTime(
                    BuildDecisionPlayer(player), interceptPoint);
                if (arrival > timeToContact + 0.14f)
                    continue;

                float jumpReach = goalkeeper
                    ? player.GoalkeeperJump : player.JumpRating;
                float heading = player.HeadingRating;
                float handling = goalkeeper ? player.GoalkeeperHandling : 0f;
                float positioning = player.PositioningRating;
                float strength = player.StrengthRating;
                float balance = player.BalanceRating;
                float stamina = player.StaminaCondition;
                float fatiguePenalty = (1f - stamina) * 13f;
                float distancePenalty = FlatDistance(
                    player.transform.position, interceptPoint) * 2.8f;
                float roleBonus = goalkeeper ? 7f :
                    player.Role == PrototypePlayerRole.CentreBack ? 2.5f :
                    player.Role == PrototypePlayerRole.Striker ? 1.5f : 0f;
                float score = heading * 0.26f +
                    jumpReach * 0.25f +
                    positioning * 0.16f +
                    strength * 0.10f +
                    balance * 0.08f +
                    handling * 0.10f +
                    roleBonus -
                    Mathf.Max(0f, arrival - timeToContact) * 26f -
                    distancePenalty -
                    fatiguePenalty;

                if (score > bestScore)
                {
                    bestScore = score;
                    bestArrival = arrival;
                    best = player;
                }
            }

            return best;
        }

        private bool TryPredictAerialContactPoint(
            Vector3 startPosition,
            Vector3 initialVelocity,
            Vector3 initialAngularVelocity,
            float contactHeight,
            out float contactTime,
            out Vector3 interceptPoint)
        {
            contactTime = 0f;
            interceptPoint = startPosition;
            if (startPosition.y <= contactHeight)
                return false;

            // Scan the real drag/Magnus prediction in short intervals, then
            // refine the descending height crossing with a bounded binary search.
            float previousTime = 0f;
            float previousHeight = startPosition.y;
            const float sampleStep = 0.06f;
            const float maximumFlightCheck = 1.20f;

            for (float sampleTime = sampleStep;
                sampleTime <= maximumFlightCheck + 0.001f;
                sampleTime += sampleStep)
            {
                Vector3 samplePosition = PredictBallPositionForLaunch(
                    startPosition, initialVelocity, sampleTime,
                    initialAngularVelocity);
                if (previousHeight > contactHeight &&
                    samplePosition.y <= contactHeight)
                {
                    float low = previousTime;
                    float high = sampleTime;
                    for (int iteration = 0; iteration < 6; iteration++)
                    {
                        float middle = (low + high) * 0.5f;
                        Vector3 middlePosition = PredictBallPositionForLaunch(
                            startPosition, initialVelocity, middle,
                            initialAngularVelocity);
                        if (middlePosition.y > contactHeight)
                            low = middle;
                        else
                            high = middle;
                    }

                    contactTime = high;
                    interceptPoint = PredictBallPositionForLaunch(
                        startPosition, initialVelocity, contactTime,
                        initialAngularVelocity);
                    interceptPoint.y = contactHeight;
                    interceptPoint.x = Mathf.Clamp(interceptPoint.x, -31f, 31f);
                    interceptPoint.z = Mathf.Clamp(interceptPoint.z, -49f, 49f);
                    return true;
                }

                previousTime = sampleTime;
                previousHeight = samplePosition.y;
            }

            return false;
        }

        private bool TryResolveAerialDuel()
        {
            if (aerialResolutionInProgress || !looseBall ||
                ball == null || ballBody == null || ballBody.isKinematic ||
                Time.time < nextAerialAttemptTime)
                return false;

            Vector3 velocity = ballBody.linearVelocity;
            if (ball.position.y < 2.25f || velocity.y > 1.6f)
                return false;

            const float contactHeight = 2.04f;
            float timeToContact;
            Vector3 interceptPoint;
            Vector3 angularVelocity = ballBody.angularVelocity;
            if (!TryPredictAerialContactPoint(
                ball.position, velocity, angularVelocity,
                contactHeight, out timeToContact, out interceptPoint))
            {
                nextAerialAttemptTime = Time.time + 0.12f;
                return false;
            }
            if (timeToContact < 0.10f || timeToContact > 1.15f)
            {
                nextAerialAttemptTime = Time.time + 0.12f;
                return false;
            }

            float homeScore;
            float homeArrival;
            float awayScore;
            float awayArrival;
            PrototypeFootballerAgent reservedThrowReceiver =
                intendedReceiver != null && looseBall &&
                intendedReceiver.gameObject.activeInHierarchy &&
                !IsPlayerSentOff(intendedReceiver) && !intendedReceiver.IsFallen
                    ? intendedReceiver : null;
            bool reserveHomeReceiver = reservedThrowReceiver != null &&
                reservedThrowReceiver.IsHome;
            bool reserveAwayReceiver = reservedThrowReceiver != null &&
                !reservedThrowReceiver.IsHome;
            PrototypeFootballerAgent homePlayer = FindBestAerialContestant(
                homeTeam, interceptPoint, timeToContact, true,
                out homeScore, out homeArrival,
                reserveHomeReceiver ? reservedThrowReceiver : null,
                reserveHomeReceiver);
            PrototypeFootballerAgent awayPlayer = FindBestAerialContestant(
                awayTeam, interceptPoint, timeToContact, true,
                out awayScore, out awayArrival,
                reserveAwayReceiver ? reservedThrowReceiver : null,
                reserveAwayReceiver);
            if (homePlayer == null && awayPlayer == null)
                return false;

            PrototypeFootballerAgent winner;
            PrototypeFootballerAgent opponent;
            float winningScore;
            float losingScore;
            if (homePlayer == null)
            {
                winner = awayPlayer;
                opponent = null;
                winningScore = awayScore;
                losingScore = float.MinValue;
            }
            else if (awayPlayer == null)
            {
                winner = homePlayer;
                opponent = null;
                winningScore = homeScore;
                losingScore = float.MinValue;
            }
            else if (Mathf.Abs(homeScore - awayScore) < 7.5f)
            {
                // In a close duel, timing, body position and a little variation
                // decide the contest. Player attributes still dominate the result.
                float homeChance = Mathf.Clamp(
                    0.50f + (homeScore - awayScore) * 0.012f +
                    (awayArrival - homeArrival) * 0.08f, 0.36f, 0.64f);
                bool homeWins = Random.value < homeChance;
                winner = homeWins ? homePlayer : awayPlayer;
                opponent = homeWins ? awayPlayer : homePlayer;
                winningScore = homeWins ? homeScore : awayScore;
                losingScore = homeWins ? awayScore : homeScore;
            }
            else
            {
                bool homeWins = homeScore > awayScore;
                winner = homeWins ? homePlayer : awayPlayer;
                opponent = homeWins ? awayPlayer : homePlayer;
                winningScore = homeWins ? homeScore : awayScore;
                losingScore = homeWins ? awayScore : homeScore;
            }

            if (winner == null)
                return false;

            Vector3 towardBall = interceptPoint - winner.transform.position;
            towardBall.y = 0f;
            winner.SetTarget(interceptPoint);
            winner.SetFacingDirection(towardBall);
            if (opponent != null)
            {
                opponent.SetTarget(interceptPoint + new Vector3(
                    opponent.transform.position.x >= winner.transform.position.x ? 0.55f : -0.55f,
                    0f, 0.0f));
                opponent.SetFacingDirection(interceptPoint - opponent.transform.position);
            }

            float duration = 0.68f;
            float contactFraction = 0.66f;

            bool isGoalkeeper = winner.Role == PrototypePlayerRole.Goalkeeper;
            bool attackingTeam = winner.IsHome == lastTouchHomeTeam;
            int attackDirection = winner.IsHome ? 1 : -1;
            float distanceToOpponentGoal =
                GoalLineZ - attackDirection * interceptPoint.z;
            PrototypeAerialAction action;
            if (isGoalkeeper)
                action = PrototypeAerialAction.GoalkeeperClaim;
            else if (!attackingTeam)
                action = PrototypeAerialAction.HeaderClearance;
            else if (distanceToOpponentGoal < 18.5f &&
                Mathf.Abs(interceptPoint.x) < 22f &&
                winner.ShootingRating >= 56f)
                action = PrototypeAerialAction.HeaderShot;
            else if (distanceToOpponentGoal < 35f &&
                winner.Role == PrototypePlayerRole.Striker &&
                winner.HeadingRating >= 68f)
                action = PrototypeAerialAction.FlickOn;
            else
                action = PrototypeAerialAction.HeaderPass;

            aerialResolutionInProgress = true;
            nextAerialAttemptTime = Time.time + 0.85f;
            StartCoroutine(ResolveAerialContact(
                winner, opponent, action, interceptPoint,
                timeToContact, duration, contactFraction,
                winningScore, losingScore));
            return true;
        }

        private IEnumerator ResolveAerialContact(
            PrototypeFootballerAgent winner,
            PrototypeFootballerAgent opponent,
            PrototypeAerialAction action,
            Vector3 predictedIntercept,
            float timeToContact,
            float animationDuration,
            float contactFraction,
            float winningScore,
            float losingScore)
        {
            // Start the jump so the animated head reaches the ball near the
            // calculated descending interception point, not at the start of flight.
            float waitBeforeJump = Mathf.Max(
                0f, timeToContact - animationDuration * contactFraction);
            float waitElapsed = 0f;
            while (waitElapsed < waitBeforeJump)
            {
                if (winner == null || !winner.gameObject.activeInHierarchy ||
                    !looseBall || ball == null)
                {
                    aerialResolutionInProgress = false;
                    yield break;
                }
                waitElapsed += Time.deltaTime;
                yield return null;
            }

            float jumpHeight = Mathf.Clamp(
                0.16f + (winner.JumpRating - 50f) * 0.0065f,
                0.16f, 0.48f);
            winner.BeginAerialAction(
                action, jumpHeight, animationDuration, contactFraction,
                ball.position - winner.transform.position);
            if (opponent != null &&
                FlatDistance(opponent.transform.position, predictedIntercept) < 1.65f)
            {
                float loserJump = Mathf.Clamp(
                    0.12f + (opponent.JumpRating - 55f) * 0.0045f,
                    0.12f, 0.36f);
                opponent.BeginAerialAction(
                    PrototypeAerialAction.HeaderClearance,
                    loserJump, animationDuration, contactFraction,
                    ball.position - opponent.transform.position);
            }

            float markerElapsed = 0f;
            float markerLimit = animationDuration * contactFraction + 0.16f;
            while (markerElapsed < markerLimit &&
                !winner.AerialContactTriggered)
            {
                if (winner == null || !winner.gameObject.activeInHierarchy ||
                    !looseBall || ball == null)
                {
                    winner.CancelAerialAction();
                    aerialResolutionInProgress = false;
                    yield break;
                }
                markerElapsed += Time.deltaTime;
                yield return null;
            }

            bool isGoalkeeper = winner != null &&
                winner.Role == PrototypePlayerRole.Goalkeeper;
            Vector3 measuredContactPoint = winner != null
                ? isGoalkeeper
                    ? winner.transform.position + Vector3.up * 1.36f
                    : winner.HeadContactPosition
                : Vector3.zero;
            float measuredContactDistance = winner != null && ball != null
                ? Vector3.Distance(measuredContactPoint, ball.position)
                : float.MaxValue;
            float maximumContactDistance = isGoalkeeper ? 0.82f : 0.48f;
            if (winner == null || ball == null || ballBody == null ||
                !looseBall ||
                Mathf.Abs(ball.position.y - predictedIntercept.y) > 0.56f ||
                measuredContactDistance > maximumContactDistance)
            {
                if (winner != null)
                    winner.CancelAerialAction();
                if (opponent != null)
                    opponent.CancelAerialAction();
                aerialResolutionInProgress = false;
                nextAerialAttemptTime = Time.time + 0.12f;
                lastActionLabel = "AERIAL CHALLENGE — MISSED CONTACT";
                Debug.Log("[TF3D][AERIAL] Header/contact not reached; live ball remains in play. " +
                    "Measured surface distance=" +
                    measuredContactDistance.ToString("0.00") + "m.");
                yield break;
            }

            Vector3 targetPoint;
            bool headerShot = action == PrototypeAerialAction.HeaderShot;
            bool keeperClaim = action == PrototypeAerialAction.GoalkeeperClaim;
            bool keeperPunch = action == PrototypeAerialAction.GoalkeeperPunch;

            if (!keeperClaim && CheckOffsideInterference(winner, ball.position))
            {
                winner.CancelAerialAction();
                if (opponent != null)
                    opponent.CancelAerialAction();
                aerialResolutionInProgress = false;
                yield break;
            }
            if (headerShot)
            {
                targetPoint = new Vector3(
                    Mathf.Clamp(-winner.transform.position.x * 0.20f +
                        Random.Range(-1.1f, 1.1f), -3.1f, 3.1f),
                    Random.Range(0.65f, 1.85f),
                    (winner.IsHome ? 1f : -1f) * (GoalLineZ + BallRadius + 0.05f));
            }
            else if (action == PrototypeAerialAction.HeaderPass ||
                action == PrototypeAerialAction.FlickOn)
            {
                PrototypeFootballerAgent receiver =
                    FindBestAerialHeaderReceiver(winner, predictedIntercept);
                targetPoint = receiver != null
                    ? receiver.transform.position + receiver.CurrentVelocity *
                        (action == PrototypeAerialAction.FlickOn ? 0.14f : 0.08f)
                    : predictedIntercept + new Vector3(
                        Random.Range(-7f, 7f), 0f,
                        (winner.IsHome ? 1f : -1f) * 10f);
                targetPoint.y = 1.10f;
            }
            else if (keeperClaim)
            {
                float catchChance = Mathf.Clamp(
                    0.42f + winner.GoalkeeperHandling * 0.004f +
                    winner.GoalkeeperJump * 0.001f, 0.40f, 0.86f);
                bool caught = Random.value < catchChance &&
                    ball.position.y <= 3.1f &&
                    ballBody.linearVelocity.magnitude <= 19f;
                if (caught)
                {
                    SetBallKinematic(true);
                    ballOwner = winner;
                    intendedReceiver = null;
                    homePossession = winner.IsHome;
                    looseBall = false;
                    looseBallStartedAt = -1f;
                    SetBallPosition(BallPositionFor(winner));
                    ClearOffsideSnapshot();
                    lastActionLabel = "GOALKEEPER CLAIM — HIGH BALL";
                }
                else
                {
                    keeperPunch = true;
                    keeperClaim = false;
                    action = PrototypeAerialAction.GoalkeeperPunch;
                    targetPoint = predictedIntercept +
                        new Vector3(
                            Mathf.Sign(winner.transform.position.x == 0f
                                ? 1f : winner.transform.position.x) * 10f,
                            1.6f,
                            winner.IsHome ? 16f : -16f);
                    targetPoint.y = 2.0f;
                    goto ApplyAerialImpulse;
                }

                winner.CancelAerialAction();
                aerialResolutionInProgress = false;
                yield break;
            }
            else if (keeperPunch)
            {
                targetPoint = predictedIntercept + new Vector3(
                    Mathf.Sign(winner.transform.position.x == 0f
                        ? 1f : winner.transform.position.x) * 11f,
                    1.8f, winner.IsHome ? 15f : -15f);
                targetPoint.y = 2.0f;
            }
            else
            {
                // Defensive headers clear toward the touchline and away from
                // the defending goal instead of blindly sending the ball centrally.
                int awayFromOwnGoal = winner.IsHome ? 1 : -1;
                float lateral = Mathf.Sign(
                    predictedIntercept.x == 0f ? 1f : predictedIntercept.x);
                targetPoint = predictedIntercept +
                    new Vector3(lateral * 12f, 1.5f, awayFromOwnGoal * 18f);
                targetPoint.y = 1.2f;
            }

            ApplyAerialImpulse:
            if (ballBody == null || ball == null)
            {
                aerialResolutionInProgress = false;
                yield break;
            }

            if (!keeperClaim)
            {
                // A header or goalkeeper punch is a new deliberate touch and
                // establishes the offside line for the receiving team.
                CaptureOffsideSnapshot(winner.IsHome, winner);
                SetBallKinematic(false);
                float flightTime = headerShot ? 0.72f :
                    keeperPunch ? 1.05f :
                    action == PrototypeAerialAction.HeaderClearance ? 1.10f : 0.78f;
                Vector3 launchVelocity = SolveBallLaunchVelocity(
                    ball.position, targetPoint, flightTime, headerShot ? 24f : 22f);
                float power = Mathf.Clamp01(
                    (winner.HeadingRating * 0.48f + winner.StrengthRating * 0.20f +
                     winner.JumpRating * 0.18f + winner.BalanceRating * 0.14f) / 100f);
                launchVelocity *= Mathf.Lerp(0.78f, 1.08f, power);
                Vector3 impulse = Vector3.ClampMagnitude(
                    (launchVelocity - ballBody.linearVelocity) * ballBody.mass,
                    ballBody.mass * (headerShot ? 8.5f : 7.2f));
                Vector3 strikeSurfacePosition = keeperPunch || isGoalkeeper
                    ? winner.transform.position + Vector3.up * 1.36f
                    : winner.HeadContactPosition;
                Vector3 strikeOffset = Vector3.ClampMagnitude(
                    strikeSurfacePosition - ball.position,
                    BallRadius * 0.82f);
                if (strikeOffset.sqrMagnitude < 0.0001f)
                    strikeOffset = Vector3.down * (BallRadius * 0.45f);
                ballBody.AddForceAtPosition(
                    impulse, ball.position + strikeOffset,
                    ForceMode.Impulse);
                // Do not impose ground-rolling spin on a header in flight.
                // The off-centre head/hand impulse supplies the contact torque.
                ballBody.angularVelocity = Vector3.ClampMagnitude(
                    ballBody.angularVelocity, ballBody.maxAngularVelocity);

                lastTouchHomeTeam = winner.IsHome;
                homePossession = winner.IsHome;
                looseBall = true;
                looseBallStartedAt = Time.time;
                ballOwner = null;
                intendedReceiver = null;
                passInProgress = false;

                if (headerShot)
                {
                    activeShotHomeTeam = winner.IsHome;
                    activeShotShooter = winner;
                    activeShotDirection = winner.IsHome ? 1 : -1;
                    shotInProgress = true;
                    goalAwardedForCurrentShot = false;
                    shotGoalkeeperContact = false;
                    shotGoalkeeperCaught = false;
                    shotDefenderBlocked = false;
                    previousPhysicsBallPosition = ballBody.position;
                    hasPreviousPhysicsBallPosition = true;
                    lastActionLabel = "HEADER SHOT";
                }
                else
                {
                    lastActionLabel = keeperPunch
                        ? "GOALKEEPER PUNCH — BALL CLEARED"
                        : action == PrototypeAerialAction.HeaderClearance
                            ? "DEFENSIVE HEADER — CLEARANCE"
                            : action == PrototypeAerialAction.FlickOn
                                ? "FLICK-ON — SECOND RUNNER"
                                : "HEADER — TEAMMATE TARGET";
                }
            }

            Debug.Log("[TF3D][AERIAL] " + action +
                "; winner #" + winner.ShirtNumber +
                "; score=" + winningScore.ToString("0.0") +
                "; opponent score=" + losingScore.ToString("0.0") +
                "; ball target=" + targetPoint + ".");
            winner.CancelAerialAction();
            if (opponent != null)
                opponent.CancelAerialAction();
            aerialResolutionInProgress = false;
            nextAerialAttemptTime = Time.time + 0.55f;
            yield return null;
        }

        private PrototypeFootballerAgent FindBestAerialHeaderReceiver(
            PrototypeFootballerAgent passer, Vector3 ballPosition)
        {
            List<PrototypeFootballerAgent> team =
                passer.IsHome ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> opponents =
                passer.IsHome ? awayTeam : homeTeam;
            PrototypeFootballerAgent best = null;
            float bestScore = float.MinValue;
            int direction = passer.IsHome ? 1 : -1;
            for (int i = 0; i < team.Count; i++)
            {
                PrototypeFootballerAgent candidate = team[i];
                if (candidate == passer || IsPlayerSentOff(candidate) ||
                    candidate.IsFallen || candidate.Role == PrototypePlayerRole.Goalkeeper)
                    continue;

                Vector3 target = candidate.transform.position +
                    candidate.CurrentVelocity * 0.08f;
                float forward = direction * (target.z - ballPosition.z);
                float distance = FlatDistance(ballPosition, target);
                if (distance < 3.5f || distance > 23f)
                    continue;
                float pressure = NearestOpponentDistance(opponents, target);
                float score = forward * 0.42f +
                    Mathf.Clamp(pressure, 0f, 11f) * 0.65f +
                    candidate.PositioningRating * 0.14f +
                    candidate.HeadingRating * 0.10f -
                    distance * 0.19f -
                    Mathf.Max(0f, forward < -3f ? -forward - 3f : 0f) * 0.8f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = candidate;
                }
            }
            return best;
        }

        private Vector3 PredictLooseBallLandingPoint(Vector3 ballVelocity)
        {
            Vector3 predictedLanding = ball.position +
                new Vector3(ballVelocity.x, 0f, ballVelocity.z) * 0.18f;

            // A thrown or lofted ball must be chased toward its landing point,
            // not merely 18cm of horizontal travel from its current position.
            if (ballBody != null && !ballBody.isKinematic &&
                ball.position.y > BallRadius + 0.12f)
            {
                float gravity = Mathf.Max(0.1f, Mathf.Abs(Physics.gravity.y));
                float height = Mathf.Max(0f, ball.position.y - BallRadius);
                float discriminant = ballVelocity.y * ballVelocity.y +
                    2f * gravity * height;
                if (discriminant > 0.001f)
                {
                    float impactTime =
                        (ballVelocity.y + Mathf.Sqrt(discriminant)) / gravity;
                    if (impactTime > 0.05f)
                    {
                        impactTime = Mathf.Clamp(impactTime, 0.05f, 2.10f);
                        predictedLanding = PredictBallPositionForLaunch(
                            ball.position, ballVelocity, impactTime,
                            ballBody != null ? ballBody.angularVelocity : Vector3.zero);
                    }
                }
            }

            predictedLanding.y = 0f;
            predictedLanding.x = Mathf.Clamp(predictedLanding.x, -32f, 32f);
            predictedLanding.z = Mathf.Clamp(predictedLanding.z, -49f, 49f);
            return predictedLanding;
        }

        private void UpdateLooseBallRecovery()
        {
            // The scripted centre-kick sequence owns its live receiver/interception
            // checks. Generic loose-ball recovery must not steal the ball or redirect
            // the designated runner before that short pattern has resolved.
            if (centreKickoffSequenceActive ||
                ball == null || homeTeam.Count == 0 || awayTeam.Count == 0)
                return;

            if (TryResolveAerialDuel())
                return;

            // Both teams contest the predicted physical landing point. A restart's
            // chosen receiver remains the outlet for their team; opponents can still
            // beat them to the ball and win a genuine interception.
            Vector3 ballVelocity = ballBody != null && !ballBody.isKinematic
                ? ballBody.linearVelocity : observedBallVelocity;
            Vector3 predictedLanding = PredictLooseBallLandingPoint(ballVelocity);
            PrototypeFootballerAgent reservedReceiver =
                intendedReceiver != null &&
                !IsPlayerSentOff(intendedReceiver) &&
                !intendedReceiver.IsFallen ? intendedReceiver : null;
            if (reservedReceiver == null && intendedReceiver != null)
                intendedReceiver = null;

            PrototypeFootballerAgent nearestHome =
                reservedReceiver != null && reservedReceiver.IsHome
                    ? reservedReceiver
                    : FindFastestOutfieldArrival(homeTeam, predictedLanding);
            PrototypeFootballerAgent nearestAway =
                reservedReceiver != null && !reservedReceiver.IsHome
                    ? reservedReceiver
                    : FindFastestOutfieldArrival(awayTeam, predictedLanding);

            if (nearestHome == null || nearestAway == null)
                return;

            nearestHome.SetTarget(predictedLanding);
            nearestAway.SetTarget(predictedLanding);
            nearestHome.SetFacingDirection(ball.position - nearestHome.transform.position);
            nearestAway.SetFacingDirection(ball.position - nearestAway.transform.position);

            float homeArrival = EstimateDecisionArrivalTime(
                BuildDecisionPlayer(nearestHome), predictedLanding);
            float awayArrival = EstimateDecisionArrivalTime(
                BuildDecisionPlayer(nearestAway), predictedLanding);

            // A player must actually reach the ball before the possession
            // changes, and the player granted control is the one genuinely
            // closest to the live ball — not merely the estimated fastest
            // arrival at the predicted landing point. Arrival only breaks
            // a near-exact distance tie. High balls remain loose until they
            // drop into controllable height.
            float homeDistance = BallControlDistance(nearestHome, ball.position);
            float awayDistance = BallControlDistance(nearestAway, ball.position);
            float controlRadius = ball.position.y <= 0.34f
                ? GroundBallControlContactTolerance
                : AerialBallControlContactTolerance;
            bool homeCanControl = homeDistance <= controlRadius;
            bool awayCanControl = awayDistance <= controlRadius;
            if ((!homeCanControl && !awayCanControl) || ball.position.y > 2.10f)
                return;
            PrototypeFootballerAgent winner;
            if (homeCanControl && awayCanControl)
            {
                winner = Mathf.Abs(homeDistance - awayDistance) > 0.08f
                    ? (homeDistance < awayDistance ? nearestHome : nearestAway)
                    : (homeArrival <= awayArrival ? nearestHome : nearestAway);
            }
            else
            {
                winner = homeCanControl ? nearestHome : nearestAway;
            }

            if (CheckOffsideInterference(winner, ball.position))
                return;

            // The legal recovery ends the previous offside phase.
            Vector3 incomingVelocity = ballBody != null
                ? ballBody.linearVelocity : Vector3.zero;
            ClearOffsideSnapshot();
            ballOwner = winner;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            looseBall = false;
            homePossession = winner.IsHome;
            winner.SetTarget(winner.transform.position);
            if (!ApplyFirstTouch(winner, incomingVelocity))
            {
                ballOwner = null;
                looseBall = true;
                looseBallStartedAt = Time.time;
                nextPassTime = Time.time + 0.12f;
                lastActionLabel = "LOOSE BALL — CONTACT NOT CONTROLLED";
                return;
            }
            nextPassTime = Time.time + 0.85f;
            lastActionLabel = homePossession
                ? "HOME TEAM WINS THE LOOSE BALL"
                : "AWAY TEAM WINS THE LOOSE BALL";

            UpdateTacticalMovement();
        }

        private IEnumerator AttemptShot(
            PrototypeFootballerAgent shooter, int direction, Vector3 aimedGoalPoint,
            bool penaltyKick = false, string shotLabel = "SHOT")
        {
            ballCarrierDribbleActive = false;
            PrototypeFootballerAgent defendingGoalkeeper =
                (homePossession ? awayTeam : homeTeam)[0];

            // For a penalty the keeper must start on the goal line. The restart
            // coroutine positions the keeper before the kick is released.
            if (penaltyKick)
            {
                defendingGoalkeeper.SetRestartTarget(new Vector3(
                    0f, 0f, direction * (GoalLineZ - 0.65f)));
            }
            else
            {
                // The keeper first sets an angle, then reacts to the measured ball flight.
                defendingGoalkeeper.SetTarget(
                    GoalkeeperReadyPosition(shooter, direction));
            }
            defendingGoalkeeper.SetFacingDirection(
                shooter.transform.position - defendingGoalkeeper.transform.position);
            yield return new WaitForSeconds(0.10f);

            if (ballBody == null)
            {
                lastActionLabel = "SHOT PHYSICS UNAVAILABLE";
                yield break;
            }

            SetBallKinematic(true);
            bool volleyOpportunity = ball.position.y >= 0.42f &&
                ball.position.y <= 0.95f;
            Vector3 initialBallPosition = volleyOpportunity
                ? ball.position : BallPositionFor(shooter);
            SetBallPosition(initialBallPosition);

            PrototypeDecisionPlayer shooterRatings = BuildDecisionPlayer(shooter);
            PrototypeFootballerAgent defendingKeeper =
                (homePossession ? awayTeam : homeTeam)[0];
            float keeperLateral = defendingKeeper != null
                ? defendingKeeper.transform.position.x : 0f;
            float shootingQuality = Mathf.Clamp01(shooterRatings.Shooting / 100f);
            float composureQuality = Mathf.Clamp01(shooterRatings.Composure / 100f);
            float nearbyPressure = NearestOpponentDistance(
                homePossession ? awayTeam : homeTeam, shooter.transform.position);
            float shooterGoalDistance = FlatDistance(
                shooter.transform.position,
                new Vector3(0f, 0f, direction * GoalLineZ));
            float keeperDistance = defendingKeeper != null
                ? FlatDistance(defendingKeeper.transform.position, shooter.transform.position)
                : 12f;
            bool goalkeeperIsRushing = keeperDistance < 5.5f &&
                shooterGoalDistance < 17f;

            Vector3 leftPost = new Vector3(-3.66f, 0f, direction * GoalLineZ);
            Vector3 rightPost = new Vector3(3.66f, 0f, direction * GoalLineZ);
            float visibleGoalAngle = Vector3.Angle(
                leftPost - shooter.transform.position,
                rightPost - shooter.transform.position);
            PrototypeKickStyle shotStyle = volleyOpportunity
                ? PrototypeKickStyle.VolleyInstep
                : goalkeeperIsRushing && keeperDistance < 8.0f &&
                    shooterGoalDistance < 18.5f
                    ? PrototypeKickStyle.ChipShot
                    : !goalkeeperIsRushing && nearbyPressure >= 1.65f &&
                        shooterGoalDistance >= 10f && visibleGoalAngle <= 43f &&
                        shootingQuality >= 0.58f && composureQuality >= 0.52f
                        ? PrototypeKickStyle.FinesseShot
                        : PrototypeKickStyle.InstepShot;

            PrototypeFootSide shotFoot = shooter.SelectKickFoot(
                initialBallPosition, shotStyle);
            float shotFootQuality = shotFoot == shooter.PreferredFoot
                ? 1f : Mathf.Clamp01(shooter.WeakFootQuality / 100f);
            if (shotStyle == PrototypeKickStyle.FinesseShot &&
                shotFootQuality < 0.68f)
            {
                shotStyle = PrototypeKickStyle.InstepShot;
                shotFoot = shooter.SelectKickFoot(
                    initialBallPosition, shotStyle);
                shotFootQuality = shotFoot == shooter.PreferredFoot
                    ? 1f : Mathf.Clamp01(shooter.WeakFootQuality / 100f);
            }
            float shotStrikeQuality = shotFootQuality;

            float preferredShotX = Mathf.Clamp(
                aimedGoalPoint.x, -2.80f, 2.80f);
            if (Mathf.Abs(preferredShotX) < 0.4f)
                preferredShotX = Mathf.Abs(keeperLateral) > 0.65f
                    ? -Mathf.Sign(keeperLateral) * 2.4f
                    : (shooter.transform.position.x >= 0f ? -2.35f : 2.35f);
            float styleAimError = shotStyle == PrototypeKickStyle.FinesseShot
                ? 0.78f : shotStyle == PrototypeKickStyle.ChipShot
                    ? 1.12f : shotStyle == PrototypeKickStyle.VolleyInstep
                        ? 1.08f : 1f;
            float aimError = Mathf.Lerp(1.05f, 0.24f, shootingQuality) *
                Mathf.Lerp(1.15f, 0.82f, composureQuality) *
                Mathf.Lerp(1f, 1.30f, 1f - shotStrikeQuality) *
                styleAimError;
            float shotX = Mathf.Clamp(
                preferredShotX + Random.Range(-aimError, aimError), -3.25f, 3.25f);

            float lowShotChance = Mathf.Lerp(0.78f, 0.54f, shootingQuality);
            if (nearbyPressure < 1.8f)
                lowShotChance = Mathf.Clamp01(lowShotChance + 0.16f);
            if (goalkeeperIsRushing)
                lowShotChance = Mathf.Clamp01(lowShotChance - 0.35f);

            float shotY;
            if (shotStyle == PrototypeKickStyle.ChipShot)
            {
                shotY = Mathf.Clamp(
                    Mathf.Lerp(1.58f, 2.18f,
                        Mathf.InverseLerp(8.0f, 3.0f, keeperDistance)),
                    1.48f, 2.22f);
            }
            else
            {
                shotY = Random.value < lowShotChance
                    ? Random.Range(0.24f, 0.72f)
                    : Random.Range(1.55f, Mathf.Lerp(2.15f, 2.45f, shootingQuality));
            }
            // Aim at the full-ball crossing plane itself. This keeps the
            // requested shot height aligned with the actual goal-line height;
            // the Rigidbody continues through the goal volume and hits the net.
            Vector3 target = new Vector3(
                shotX, shotY, direction * (GoalLineZ + BallRadius + 0.04f));

            shooter.SetTarget(shooter.transform.position);
            shooter.PrepareForKick(target - shooter.transform.position);
            // The strike pocket rotates with the shooter's facing: recompute
            // it after the turn toward goal so the backswing aims at the ball
            // beside the planted foot, not at the pre-turn anchor. A volley
            // keeps its live ball position instead of a ground pocket.
            if (!volleyOpportunity)
            {
                initialBallPosition = BallPositionFor(shooter);
                SetBallPosition(initialBallPosition);
            }
            shotFoot = shooter.SelectKickFoot(initialBallPosition, shotStyle);
            shotFootQuality = shotFoot == shooter.PreferredFoot
                ? 1f : Mathf.Clamp01(shooter.WeakFootQuality / 100f);
            shotStrikeQuality = shotFootQuality;
            string shotFootLabel = shotFoot == PrototypeFootSide.Left
                ? "LEFT FOOT" : "RIGHT FOOT";
            Vector3 start = initialBallPosition;
            bool shotKickStarted = shooter.BeginKick(
                shotFoot, start, 0.82f, 0.55f, 1.0f, shotStyle);

            float shotKickWait = 0f;
            while (shotKickStarted && !shooter.KickContactTriggered &&
                shotKickWait < 1.20f)
            {
                SetBallPosition(shooter.KickBallWorldPosition);
                shotKickWait += Time.deltaTime;
                yield return null;
            }

            if (!shotKickStarted || !shooter.KickContactTriggered)
            {
                if (shotKickStarted)
                    shooter.CancelKick();

                // A shot is not released unless the selected boot actually reaches
                // the ball. Retain the ball at the player instead of creating a
                // visually disconnected launch from an unverified contact.
                SetBallKinematic(true);
                ballOwner = shooter;
                homePossession = shooter.IsHome;
                intendedReceiver = null;
                looseBall = false;
                ballCarrierDribbleActive = false;
                SetBallPosition(BallPositionFor(shooter));
                lastActionLabel = "SHOT CONTACT MISSED — KEEP POSSESSION";
                nextPassTime = Time.time + 0.65f;
                Debug.LogWarning("[TF3D][KICK] Shot cancelled: no measured boot contact; possession retained.");
                yield break;
            }

            start = shooter.KickBallWorldPosition;
            SetBallPosition(start);
            {
                float measuredPlantQuality = 1f - Mathf.InverseLerp(
                    0.025f, 0.18f, shooter.KickSupportFootError);
                float measuredContactQuality = 1f - Mathf.InverseLerp(
                    0.015f, 0.15f, shooter.KickContactPositionError);
                float footSpeedQuality = Mathf.InverseLerp(
                    2.2f, 9.0f, shooter.KickFootContactSpeed);
                shotStrikeQuality = shotFootQuality *
                    Mathf.Lerp(0.66f, 1f, measuredPlantQuality) *
                    Mathf.Lerp(0.76f, 1f, measuredContactQuality) *
                    Mathf.Lerp(0.82f, 1f, footSpeedQuality);
                float contactDispersion = Mathf.Lerp(
                    0.04f, 0.42f, 1f - shotStrikeQuality);
                target.x = Mathf.Clamp(
                    target.x + Random.Range(-contactDispersion, contactDispersion),
                    -3.25f, 3.25f);
            }
            CaptureOffsideSnapshot(shooter.IsHome, shooter);
            float shotDistance = Vector3.Distance(start, target);
            float launchFootSpeedQuality = Mathf.InverseLerp(
                2.2f, 9.0f, shooter.KickFootContactSpeed);
            float stylePowerScale = shotStyle == PrototypeKickStyle.FinesseShot
                ? 0.88f : shotStyle == PrototypeKickStyle.ChipShot
                    ? 0.76f : shotStyle == PrototypeKickStyle.VolleyInstep
                        ? 0.92f : 1f;
            float shotPowerSpeed = Mathf.Lerp(19f, 29f, shootingQuality) *
                Mathf.Lerp(0.92f, 1.06f, composureQuality) *
                Mathf.Lerp(0.84f, 1f, shotStrikeQuality) *
                stylePowerScale * Mathf.Lerp(0.86f, 1.08f, launchFootSpeedQuality);
            float flightTime = Mathf.Clamp(
                shotDistance / shotPowerSpeed, 0.28f, 1.20f);

            // Chips need a deliberately higher, slower arc; ordinary high shots
            // retain the calibrated ballistic flight-time profile.
            if (shotStyle == PrototypeKickStyle.ChipShot)
                flightTime = Mathf.Max(
                    flightTime, shotDistance / Mathf.Lerp(16f, 20f, shootingQuality));
            else if (shotY > 1.50f)
                flightTime = Mathf.Max(
                    flightTime, shotDistance / Mathf.Lerp(22f, 25f, shootingQuality));

            Vector3 initialVelocity = SolveBallLaunchVelocity(
                start, target, flightTime, 45f,
                shotFoot,
                shooter.ShootingRating / 100f * shotStrikeQuality, true,
                shotStyle);

            activeShotHomeTeam = homePossession;
            lastTouchHomeTeam = activeShotHomeTeam;
            activeShotDirection = direction;
            activeShotShooter = shooter;
            shotInProgress = true;
            goalAwardedForCurrentShot = false;
            shotGoalkeeperContact = false;
            shotGoalkeeperCaught = false;
            shotDefenderBlocked = false;
            previousPhysicsBallPosition = ballBody.position;
            hasPreviousPhysicsBallPosition = true;

            SetBallKinematic(false);
            ballBody.linearVelocity = initialVelocity;
            ApplyBootStrikeSpin(
                shotFoot, target - start, initialVelocity.magnitude,
                shooter.ShootingRating / 100f * shotStrikeQuality, true,
                shotStyle);
            string shotTechniqueLabel = shotStyle ==
                PrototypeKickStyle.FinesseShot ? "FINESSE" :
                shotStyle == PrototypeKickStyle.ChipShot ? "CHIP" :
                shotStyle == PrototypeKickStyle.VolleyInstep ? "VOLLEY" :
                "INSTEP";
            lastActionLabel = (penaltyKick ? "PENALTY — " :
                shotLabel == "SHOT" ? "SHOT — " : shotLabel + " — ") +
                shotTechniqueLabel + " — " + shotFootLabel;
            Debug.Log("[TF3D][KICK] Shot released with " + shotFootLabel +
                ", style=" + shotStyle +
                ", measured foot speed=" + shooter.KickFootContactSpeed.ToString("0.0") +
                "m/s, weak-foot rating=" + shooter.WeakFootQuality.ToString("0") +
                ", toe contact error=" + shooter.KickContactPositionError.ToString("0.000") +
                "m, support-foot slip=" + shooter.KickSupportFootError.ToString("0.000") + "m.");

            float reactionDelay = Mathf.Lerp(
                0.30f, 0.12f, defendingGoalkeeper.GoalkeeperReaction / 100f);
            float elapsed = 0f;
            bool reactionStarted = false;

            // Physics now owns the flight. The goalkeeper predicts from observed
            // position/velocity only; the shot's destination is never given to it.
            while (elapsed < 3.25f &&
                !goalAwardedForCurrentShot && !shotGoalkeeperContact &&
                !shotDefenderBlocked)
            {
                elapsed += Time.deltaTime;

                if (!reactionStarted && elapsed >= reactionDelay)
                {
                    reactionStarted = true;
                    float keeperPlaneZ = direction * 49.0f;
                    float timeToPlane = 0f;
                    if (Mathf.Abs(ballBody.linearVelocity.z) > 0.10f)
                    {
                        timeToPlane = (keeperPlaneZ - ball.position.z) /
                            ballBody.linearVelocity.z;
                    }
                    timeToPlane = Mathf.Clamp(timeToPlane, 0f, 0.85f);

                    Vector3 trajectoryEstimate = ball.position +
                        ballBody.linearVelocity * timeToPlane +
                        Physics.gravity * (0.5f * timeToPlane * timeToPlane);
                    trajectoryEstimate.x = Mathf.Clamp(
                        trajectoryEstimate.x, -4.5f, 4.5f);
                    trajectoryEstimate.y = Mathf.Clamp(
                        trajectoryEstimate.y, 0.10f, 3.2f);

                    float readError = Mathf.Lerp(
                        1.05f, 0.12f,
                        defendingGoalkeeper.GoalkeeperReaction / 100f);
                    float estimatedX = trajectoryEstimate.x +
                        Random.Range(-readError, readError);
                    float currentX = defendingGoalkeeper.transform.position.x;
                    float maxRootTravel = defendingGoalkeeper.MovementSpeed *
                        Mathf.Max(0f, timeToPlane - 0.06f);
                    float plannedStep = Mathf.Clamp(
                        estimatedX - currentX, -maxRootTravel, maxRootTravel);
                    float targetKeeperX = Mathf.Clamp(
                        currentX + plannedStep, -3.25f, 3.25f);

                    defendingGoalkeeper.SetTarget(new Vector3(
                        targetKeeperX, 0f, keeperPlaneZ));
                    defendingGoalkeeper.SetFacingDirection(
                        ball.position - defendingGoalkeeper.transform.position);

                    float diveDirection = Mathf.Abs(estimatedX - targetKeeperX) > 0.16f
                        ? Mathf.Sign(estimatedX - targetKeeperX)
                        : Mathf.Sign(estimatedX - currentX);
                    float diveReach = 0.90f +
                        defendingGoalkeeper.GoalkeeperAgility * 0.012f;
                    float diveHeight = Mathf.Clamp(
                        (trajectoryEstimate.y - 0.70f) * 0.42f, -0.12f, 0.52f);
                    defendingGoalkeeper.BeginGoalkeeperDive(
                        diveDirection, diveReach, diveHeight, 0.82f);
                }

                bool outsidePlayableArea =
                    Mathf.Abs(ball.position.x) > PitchWidth * 0.5f + 3.0f ||
                    Mathf.Abs(ball.position.z) > GoalLineZ + GoalDepth + 3.0f ||
                    ball.position.y < -0.45f;
                bool ballSettled = ballBody.linearVelocity.sqrMagnitude < 0.25f &&
                    ball.position.y <= BallRadius + 0.10f;
                if (outsidePlayableArea || ballSettled)
                    break;

                yield return null;
            }


            if (goalAwardedForCurrentShot)
            {
                // Let the ball reach and deform the net before the centre restart.
                yield return new WaitForSeconds(0.95f);
                shotInProgress = false;
                SetBallKinematic(true);

                homePossession = !activeShotHomeTeam;
                string advantageCard = ApplyPendingAdvantageDiscipline();
                TryMakeAutomaticSubstitutions();
                ResetTeamShape(homeTeam);
                ResetTeamShape(awayTeam);

                ballOwner = null;
                intendedReceiver = null;
                looseBall = false;
                lastActionLabel = (activeShotHomeTeam ? "GOAL — BLUE" : "GOAL — RED") +
                    (string.IsNullOrEmpty(advantageCard) ? string.Empty :
                        " / " + advantageCard);
                yield return StartCoroutine(ExecuteCentreKickoff(homePossession, false));
            }
            else
            {
                shotInProgress = false;
                homePossession = !activeShotHomeTeam;
                ResetTeamShape(homeTeam);
                ResetTeamShape(awayTeam);

                if (shotDefenderBlocked)
                {
                    ballOwner = null;
                    intendedReceiver = null;
                    looseBall = true;
                    looseBallStartedAt = Time.time;
                    lastActionLabel = "DEFENDER BLOCK — SECOND BALL";
                }
                else if (shotGoalkeeperCaught)
                {
                    SetBallKinematic(true);
                    ballOwner = defendingGoalkeeper;
                    SetBallPosition(BallPositionFor(defendingGoalkeeper));
                    looseBall = false;
                    defendingGoalkeeper.SetFacingDirection(Vector3.forward *
                        (homePossession ? 1f : -1f));
                    lastActionLabel = "GOALKEEPER CATCH";
                }
                else
                {
                    ballOwner = null;
                    looseBall = true;

                    bool outOfPlay =
                        Mathf.Abs(ball.position.x) > PitchWidth * 0.5f + 2.0f ||
                        Mathf.Abs(ball.position.z) > GoalLineZ + GoalDepth + 1.5f ||
                        ball.position.y < -0.35f;

                    if (outOfPlay)
                    {
                        SetBallKinematic(true);
                        ballOwner = defendingGoalkeeper;
                        SetBallPosition(BallPositionFor(defendingGoalkeeper));
                        looseBall = false;
                        defendingGoalkeeper.SetTarget(defendingGoalkeeper.HomePosition);
                        lastActionLabel = "SHOT WIDE — GOAL KICK";
                    }
                    else
                    {
                        lastActionLabel = shotGoalkeeperContact
                            ? "GOALKEEPER PARRY — SECOND BALL"
                            : "SHOT MISSED — REBOUND";
                    }
                }
            }

            nextPassTime = Time.time + (looseBall ? 0.55f : 1.8f);
        }

        private IEnumerator ExecuteGoalkeeperPunt(
            PrototypeFootballerAgent goalkeeper,
            bool kickingHome,
            int attackDirection)
        {
            if (goalkeeper == null || ball == null || ballBody == null)
                yield break;

            deadBallRestartInProgress = true;
            ballOwner = null;
            intendedReceiver = null;
            looseBall = false;
            yield return new WaitForSeconds(0.18f);

            List<PrototypeFootballerAgent> team =
                kickingHome ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> opponents =
                kickingHome ? awayTeam : homeTeam;
            Vector3 kickStart = BallPositionFor(goalkeeper);
            PrototypeFootballerAgent outlet = FindBestRestartOutlet(
                team, opponents, goalkeeper, kickStart, 7.0f, 22.0f);
            float outletPressure = outlet != null
                ? NearestOpponentDistance(opponents, outlet.transform.position)
                : 0f;
            bool shortDistribution = outlet != null && outletPressure >= 3.2f &&
                goalkeeper.PassingRating >= 50f &&
                FlatDistance(goalkeeper.transform.position, outlet.transform.position) <= 21f;

            Vector3 target;
            float flightTime;
            float maximumSpeed;
            if (shortDistribution)
            {
                target = outlet.transform.position +
                    outlet.CurrentVelocity * 0.05f + Vector3.up * 0.85f;
                flightTime = Mathf.Clamp(
                    FlatDistance(kickStart, target) / 17f, 0.48f, 0.92f);
                maximumSpeed = 19f;
            }
            else
            {
                float preferredSide = Mathf.Sign(
                    goalkeeper.transform.position.x == 0f
                        ? (kickingHome ? -1f : 1f)
                        : goalkeeper.transform.position.x);
                target = new Vector3(
                    preferredSide * Random.Range(9f, 16f),
                    Random.Range(2.6f, 3.6f),
                    attackDirection * Random.Range(19f, 28f));
                flightTime = 1.85f;
                maximumSpeed = 30f;
            }

            Vector3 aimDirection = target - kickStart;
            goalkeeper.PrepareForKick(aimDirection);
            SetBallPosition(kickStart);
            SetBallKinematic(true);
            PrototypeFootSide foot = goalkeeper.SelectKickFoot(kickStart);
            bool kickStarted = goalkeeper.BeginKick(
                foot, kickStart, 0.82f, 0.55f,
                shortDistribution ? 0.70f : 0.98f);
            float elapsed = 0f;
            while (kickStarted && !goalkeeper.KickContactTriggered && elapsed < 1.15f)
            {
                SetBallPosition(goalkeeper.KickBallWorldPosition);
                elapsed += Time.deltaTime;
                yield return null;
            }
            if (kickStarted && !goalkeeper.KickContactTriggered)
                goalkeeper.CancelKick();
            else if (kickStarted)
                kickStart = goalkeeper.KickBallWorldPosition;

            Vector3 launchVelocity = SolveBallLaunchVelocity(
                kickStart, target, flightTime, maximumSpeed,
                foot, goalkeeper.PassingRating / 100f, false);
            CaptureOffsideSnapshot(kickingHome, goalkeeper);
            float distributionQuality = Mathf.Lerp(
                0.80f, 1.08f, goalkeeper.PassingRating / 100f);
            launchVelocity *= distributionQuality;
            SetBallPosition(kickStart);
            SetBallKinematic(false);
            ballBody.linearVelocity = launchVelocity;
            ApplyBootStrikeSpin(
                foot, target - kickStart, launchVelocity.magnitude,
                goalkeeper.PassingRating / 100f, false);

            lastTouchHomeTeam = kickingHome;
            homePossession = kickingHome;
            ballOwner = null;
            intendedReceiver = null;
            passInProgress = false;
            looseBall = true;
            looseBallStartedAt = Time.time;
            deadBallRestartInProgress = false;
            lastActionLabel = shortDistribution
                ? "GOALKEEPER — SHORT BUILD-UP"
                : "GOALKEEPER PUNT — WIDE DISTRIBUTION";
            nextTacticalDecisionTime = Time.time + 0.05f;
            Debug.Log("[TF3D][KEEPER] " + (shortDistribution
                ? "short distribution to #" + outlet.ShirtNumber
                : "long wide punt") +
                "; passing=" + goalkeeper.PassingRating.ToString("0") +
                "; outlet pressure=" + outletPressure.ToString("0.0") + "m.");
            UpdateTacticalMovement();
        }

        private Vector3 CalculateOpenReceiveFacing(
            PrototypeFootballerAgent receiver,
            PrototypeFootballerAgent passer,
            List<PrototypeFootballerAgent> opponents,
            Vector3 attackDirection)
        {
            if (receiver == null)
                return attackDirection;

            Vector3 sourceDirection = passer != null
                ? passer.transform.position - receiver.transform.position
                : -attackDirection;
            sourceDirection.y = 0f;
            if (sourceDirection.sqrMagnitude < 0.001f)
                sourceDirection = -attackDirection;
            sourceDirection.Normalize();

            attackDirection.y = 0f;
            if (attackDirection.sqrMagnitude < 0.001f)
                attackDirection = Vector3.forward * (receiver.IsHome ? 1f : -1f);
            attackDirection.Normalize();

            // Receive side-on: keep the ball source in peripheral vision while
            // opening the hips toward the attacking direction. Use a signed yaw
            // rotation rather than Vector3.Slerp because exact opposite directions
            // have no unique spherical interpolation axis.
            float openAngle = Vector3.SignedAngle(
                sourceDirection, attackDirection, Vector3.up);
            if (Mathf.Abs(openAngle) > 179.5f)
                openAngle = receiver.PreferredFoot == PrototypeFootSide.Right
                    ? 180f : -180f;
            Vector3 openFacing = Quaternion.AngleAxis(
                openAngle * 0.40f, Vector3.up) * sourceDirection;
            openFacing.y = 0f;
            openFacing.Normalize();

            PrototypeFootballerAgent nearestPressure = null;
            float pressureDistance = float.MaxValue;
            if (opponents != null)
            {
                for (int i = 0; i < opponents.Count; i++)
                {
                    PrototypeFootballerAgent opponent = opponents[i];
                    if (opponent == null || IsPlayerSentOff(opponent))
                        continue;
                    float distance = FlatDistance(
                        receiver.transform.position, opponent.transform.position);
                    if (distance < pressureDistance)
                    {
                        pressureDistance = distance;
                        nearestPressure = opponent;
                    }
                }
            }

            if (nearestPressure != null && pressureDistance < 4.0f)
            {
                Vector3 freeSide = receiver.transform.position -
                    nearestPressure.transform.position;
                freeSide.y = 0f;
                if (freeSide.sqrMagnitude > 0.001f)
                {
                    freeSide.Normalize();
                    float pressureBlend = Mathf.Lerp(
                        0.08f, 0.22f,
                        Mathf.InverseLerp(4.0f, 0.75f, pressureDistance));
                    openFacing = Vector3.Slerp(
                        openFacing, freeSide, pressureBlend).normalized;
                }
            }

            return openFacing;
        }

        private Vector3 BuildPassReceiveBallTarget(
            PrototypeFootballerAgent receiver,
            Vector3 receiverRootTarget,
            Vector3 desiredFacing,
            Vector3 ballStart)
        {
            if (receiver == null)
                return receiverRootTarget + Vector3.up * BallRadius;

            // Choose the receiving boot from the actual incoming lane. This keeps
            // the predicted endpoint aligned with the same side of the body that
            // should meet the ball, instead of always projecting the preferred foot.
            Vector3 incomingFrom = ballStart - receiverRootTarget;
            incomingFrom.y = 0f;
            if (incomingFrom.sqrMagnitude < 0.001f)
            {
                incomingFrom = -desiredFacing;
                incomingFrom.y = 0f;
            }
            if (incomingFrom.sqrMagnitude < 0.001f)
                incomingFrom = Vector3.forward;
            incomingFrom.Normalize();

            Vector3 leftContact = receiver.GetProjectedGroundReceiveContactPosition(
                receiverRootTarget, desiredFacing, PrototypeFootSide.Left);
            Vector3 rightContact = receiver.GetProjectedGroundReceiveContactPosition(
                receiverRootTarget, desiredFacing, PrototypeFootSide.Right);
            Vector3 leftOffset = leftContact - receiverRootTarget;
            Vector3 rightOffset = rightContact - receiverRootTarget;
            leftOffset.y = 0f;
            rightOffset.y = 0f;

            float leftScore = Vector3.Dot(leftOffset, incomingFrom);
            float rightScore = Vector3.Dot(rightOffset, incomingFrom);
            const float preferredFootBias = 0.012f;
            if (receiver.PreferredFoot == PrototypeFootSide.Left)
                leftScore += preferredFootBias;
            else
                rightScore += preferredFootBias;

            Vector3 receiveContact = leftScore >= rightScore
                ? leftContact : rightContact;
            receiveContact.y = receiverRootTarget.y + BallRadius;
            return receiveContact;
        }

        private void ResumeCarrierWithFallbackDribble(
            PrototypeFootballerAgent carrier,
            List<PrototypeFootballerAgent> opponents,
            int attackDirection,
            float retryDelay,
            string reason)
        {
            if (carrier == null || ball == null || ballBody == null)
                return;

            Vector3 attack = Vector3.forward * (attackDirection >= 0 ? 1f : -1f);
            Vector3 lateral = Vector3.Cross(Vector3.up, attack).normalized;
            Vector3 position = carrier.transform.position;
            float leftSpace = NearestOpponentDistance(
                opponents, position + attack * 3.4f - lateral * 2.0f);
            float rightSpace = NearestOpponentDistance(
                opponents, position + attack * 3.4f + lateral * 2.0f);
            float openSide = leftSpace >= rightSpace ? -1f : 1f;
            Vector3 carryDirection =
                (attack * 0.82f + lateral * openSide * 0.46f).normalized;

            Vector3 carryTarget = position + carryDirection * 4.2f;
            carryTarget.x = Mathf.Clamp(carryTarget.x, -30f, 30f);
            carryTarget.z = Mathf.Clamp(carryTarget.z, -47f, 47f);
            carryTarget.y = position.y;

            // A rejected kick must not return to a stationary retry loop. Keep
            // possession, put the ball back in live close control and move away
            // through the clearest nearby lane while the next touch is prepared.
            SetBallKinematic(true);
            ballOwner = carrier;
            homePossession = carrier.IsHome;
            lastTouchHomeTeam = carrier.IsHome;
            intendedReceiver = null;
            looseBall = false;
            looseBallStartedAt = -1f;
            passInProgress = false;

            carrier.SetTarget(carryTarget);
            carrier.SetFacingDirection(SelectDribbleFaceUpDirection(
                carrier, opponents, attack));
            ballCarrierDribbleActive = true;
            BeginPhysicalDribble(carrier);
            nextPassTime = Time.time + Mathf.Clamp(retryDelay, 0.85f, 2.40f);
            lastActionLabel = "PASS BLOCKED — CARRY INTO SPACE";
            UpdateTacticalMovement();

            Debug.LogWarning("[TF3D][ATTACK] Carrier #" + carrier.ShirtNumber +
                " switched to recovery carry after " + reason +
                "; escape lane=" + carryDirection +
                ", left space=" + leftSpace.ToString("0.0") +
                "m, right space=" + rightSpace.ToString("0.0") + "m.");
        }

        private IEnumerator PlayNextPass()
        {
            if (passInProgress || challengeResolutionInProgress ||
                deadBallRestartInProgress || ballOwner == null)
                yield break;

            passInProgress = true;
            ballCarrierDribbleActive = false;
            SetBallKinematic(true);
            List<PrototypeFootballerAgent> team = homePossession ? homeTeam : awayTeam;
            List<PrototypeFootballerAgent> opponents = homePossession ? awayTeam : homeTeam;
            bool attackingHome = homePossession;
            int direction = attackingHome ? 1 : -1;
            PrototypeFootballerAgent passer = ballOwner;

            if (passer.Role ==
                PrototypePlayerRole.Goalkeeper)
            {
                ballOwner = null;
                passInProgress = false;
                yield return StartCoroutine(ExecuteGoalkeeperPunt(
                    passer, attackingHome, direction));
                nextPassTime = Time.time + 0.8f;
                yield break;
            }

            PrototypeFootballDecisionContext context =
                BuildBallCarrierDecisionContext(
                    passer, team, opponents, attackingHome,
                    matchSeconds / 60f, ball.position, observedBallVelocity);
            PrototypeFootballDecision decision =
                PrototypeFootballerDecisionEngine.Decide(context);
            Debug.Log("[TF3D][AI] Carrier #" + passer.ShirtNumber +
                " chose " + decision.Action + " (" + decision.Reason +
                "), pattern=" + context.TeamPlan.AttackPattern +
                ", confidence=" + decision.Confidence.ToString("0.00") + ".");

            // The ball carrier now obeys the evaluated decision model. A shot,
            // dribble or shield action is no longer forced into an automatic pass.
            if (decision.Action == PrototypeFootballAction.Shoot)
            {
                ballOwner = null;
                passInProgress = false;
                lastActionLabel = "SHOT SELECTED BY PLAYER AI";
                yield return StartCoroutine(AttemptShot(
                    passer, direction, decision.TargetPosition));
                nextPassTime = Time.time + 1.1f;
                yield break;
            }

            if (decision.Action == PrototypeFootballAction.Dribble)
            {
                Vector3 carryTarget = decision.TargetPosition;
                carryTarget.x = Mathf.Clamp(carryTarget.x, -30f, 30f);
                carryTarget.z = Mathf.Clamp(carryTarget.z, -47f, 47f);
                carryTarget.y = passer.transform.position.y;
                passer.SetTarget(carryTarget);
                Vector3 faceUpDirection = SelectDribbleFaceUpDirection(
                    passer, opponents, Vector3.forward * direction);
                passer.SetFacingDirection(faceUpDirection);
                // End the pass decision before anchoring the dribble ball so
                // BallPositionFor uses the independent run direction immediately.
                passInProgress = false;
                ballCarrierDribbleActive = true;
                BeginPhysicalDribble(passer);
                UpdateTacticalMovement();
                lastActionLabel = "DRIBBLE — CARRY INTO SPACE";

                float nearestDefenderDistance = float.MaxValue;
                for (int i = 0; i < context.Opponents.Length; i++)
                {
                    float defenderDistance = Vector3.Distance(
                        passer.transform.position, context.Opponents[i].Position);
                    if (defenderDistance < nearestDefenderDistance)
                        nearestDefenderDistance = defenderDistance;
                }

                // Keep carrying through an open lane instead of asking the decision
                // engine for another action every 0.75 seconds. Pressure shortens the
                // carry window; open grass lets the player attack for longer.
                float carryWindow = Mathf.Lerp(
                    1.15f, 2.45f,
                    Mathf.InverseLerp(2.5f, 14f, nearestDefenderDistance));
                nextPassTime = Time.time + carryWindow;
                Debug.Log("[TF3D][ATTACK] Carrier #" + passer.ShirtNumber +
                    " dribble window=" + carryWindow.ToString("0.00") +
                    "s, nearest defender=" +
                    (nearestDefenderDistance == float.MaxValue
                        ? "none" : nearestDefenderDistance.ToString("0.0") + "m") + ".");
                passInProgress = false;
                yield break;
            }

            if (decision.Action == PrototypeFootballAction.ShieldBall ||
                decision.Action == PrototypeFootballAction.HoldPosition)
            {
                PrototypeDecisionPlayer nearestPressure = default(PrototypeDecisionPlayer);
                float nearestPressureDistance = float.MaxValue;
                for (int i = 0; i < context.Opponents.Length; i++)
                {
                    float pressureCandidateDistance = Vector3.Distance(
                        passer.transform.position, context.Opponents[i].Position);
                    if (pressureCandidateDistance < nearestPressureDistance)
                    {
                        nearestPressureDistance = pressureCandidateDistance;
                        nearestPressure = context.Opponents[i];
                    }
                }

                // Shield only while a defender is actually close enough to challenge.
                // With space available, keep play moving instead of repeatedly holding
                // the ball still and waiting for another identical AI decision.
                if (nearestPressureDistance > 2.15f)
                {
                    ResumeCarrierWithFallbackDribble(
                        passer, opponents, direction, 1.45f,
                        "stationary hold with space available");
                    yield break;
                }

                passer.SetTarget(passer.transform.position);
                Vector3 shieldDirection = passer.transform.position - nearestPressure.Position;
                passer.SetFacingDirection(shieldDirection);
                UpdateTacticalMovement();
                lastActionLabel = "SHIELD UNDER PRESSURE";
                nextPassTime = Time.time + 0.42f;
                passInProgress = false;
                yield break;
            }

            PrototypeFootballerAgent receiver = FindTeamPlayerById(
                team, decision.TargetPlayerId);
            bool isCross = decision.Action == PrototypeFootballAction.Cross ||
                decision.Action == PrototypeFootballAction.Cutback;
            Vector3 receiverTarget = decision.TargetPosition;

            if (isCross || receiver == null || receiver == passer)
            {
                receiver = FindBestReceiverForPoint(
                    team, opponents, context.Teammates, passer, decision.TargetPosition);
                if (receiver != null && !isCross)
                    receiverTarget = receiver.transform.position;
            }

            if (receiver == null || receiver == passer)
            {
                ResumeCarrierWithFallbackDribble(
                    passer, opponents, direction, 1.35f,
                    "no usable receiver");
                yield break;
            }

            bool receiverOnside = true;
            for (int i = 0; i < context.Teammates.Length; i++)
            {
                if (context.Teammates[i].PlayerId == receiver.ShirtNumber)
                {
                    receiverOnside = context.Teammates[i].IsOnside;
                    break;
                }
            }

            if (!receiverOnside)
            {
                Vector3 safePoint = receiver.transform.position -
                    Vector3.forward * direction * 3f;
                receiver = FindBestReceiverForPoint(
                    team, opponents, context.Teammates, passer, safePoint);
                if (receiver == null)
                {
                    ResumeCarrierWithFallbackDribble(
                        passer, opponents, direction, 1.25f,
                        "offside pass had no safe alternative");
                    yield break;
                }
                receiverTarget = receiver.transform.position;
            }

            receiverTarget.x = Mathf.Clamp(receiverTarget.x, -31f, 31f);
            receiverTarget.z = Mathf.Clamp(receiverTarget.z, -49f, 49f);
            receiverTarget.y = 0f;

            Vector3 attackFacing = Vector3.forward * direction;
            Vector3 receiverFacing =
                decision.Action == PrototypeFootballAction.Cross ||
                decision.Action == PrototypeFootballAction.Cutback ||
                decision.Action == PrototypeFootballAction.ThroughPass
                    ? attackFacing
                    : CalculateOpenReceiveFacing(
                        receiver, passer, opponents, attackFacing);

            // Align the body before selecting the usable foot. Short passes present
            // the inside surface; driven balls and crosses use the instep.
            Vector3 preliminaryPassDirection = receiverTarget - passer.transform.position;
            preliminaryPassDirection.y = 0f;
            if (preliminaryPassDirection.sqrMagnitude < 0.001f)
                preliminaryPassDirection = Vector3.forward * direction;
            preliminaryPassDirection.Normalize();
            Vector3 originalPassFacing = passer.FacingDirection;
            passer.SetTarget(passer.transform.position);
            passer.PrepareForKick(preliminaryPassDirection);

            float plannedPassDistance = FlatDistance(
                passer.transform.position, receiverTarget);
            bool plannedLoftedPass = decision.Action == PrototypeFootballAction.Cross ||
                (decision.Action == PrototypeFootballAction.SwitchPlay &&
                    plannedPassDistance > 17f);
            float passPressure = NearestOpponentDistance(
                opponents, passer.transform.position);
            float passAlignmentAngle = Vector3.Angle(
                originalPassFacing, preliminaryPassDirection);
            bool useOutsideFootPass = !plannedLoftedPass &&
                plannedPassDistance <= 13f &&
                passPressure < 2.8f &&
                passAlignmentAngle >= 88f && passAlignmentAngle <= 150f &&
                passer.PassingRating >= 72f &&
                passer.WeakFootQuality >= 55f;
            PrototypeKickStyle passKickStyle = useOutsideFootPass
                ? PrototypeKickStyle.OutsideFootPass
                : plannedLoftedPass
                    ? PrototypeKickStyle.LoftedInstep
                    : decision.Action == PrototypeFootballAction.ThroughPass ||
                        plannedPassDistance > 16f
                        ? PrototypeKickStyle.DrivenInstep
                        : PrototypeKickStyle.InsideFootPass;

            // Align the physical ball with the carrier before choosing a boot. Do
            // not score a foot against the previous dribble frame's stale ball pose.
            Vector3 estimatedKickStart = BallPositionFor(passer);
            SetBallPosition(estimatedKickStart);
            PrototypeFootSide passFoot = passer.SelectKickFoot(
                estimatedKickStart, passKickStyle);
            float passFootQuality = passFoot == passer.PreferredFoot
                ? 1f : Mathf.Clamp01(passer.WeakFootQuality / 100f);
            float passPlantQuality = 1f - Mathf.InverseLerp(
                0.04f, 0.22f, passer.SupportFootSlip);
            float passStrikeQuality = passFootQuality *
                Mathf.Lerp(0.72f, 1f, passPlantQuality);

            // Estimate ball arrival using the same rolling-resistance and quadratic-
            // drag model used after release. Include the kick's contact delay and the
            // receiver's acceleration toward the tactical receiving point.
            float passKickContactDelay = 0.66f * 0.55f +
                passer.EstimateKickAlignmentDelay(preliminaryPassDirection);
            Vector3 tacticalReceivePoint = receiverTarget;
            if (!isCross)
            {
                receiverTarget = PredictPassReceiverTarget(
                    receiver, tacticalReceivePoint, estimatedKickStart,
                    decision.Action, passKickContactDelay,
                    passer, opponents, passStrikeQuality);
            }
            receiverTarget.x = Mathf.Clamp(receiverTarget.x, -31f, 31f);
            receiverTarget.z = Mathf.Clamp(receiverTarget.z, -49f, 49f);
            receiverTarget.y = 0f;
            receiver.SetTarget(receiverTarget);
            receiver.SetFacingDirection(receiverFacing);
            intendedReceiver = receiver;
            UpdateTacticalMovement();

            passer.PrepareForKick(receiverTarget - passer.transform.position);
            Vector3 startPosition = BallPositionFor(passer);
            SetBallPosition(startPosition);
            PrototypeFootSide alignedPassFoot = passer.SelectKickFoot(
                startPosition, passKickStyle);
            if (alignedPassFoot != passFoot)
            {
                passFoot = alignedPassFoot;
                passFootQuality = passFoot == passer.PreferredFoot
                    ? 1f : Mathf.Clamp01(passer.WeakFootQuality / 100f);
                passStrikeQuality = passFootQuality *
                    Mathf.Lerp(0.72f, 1f, passPlantQuality);
            }
            string passFootLabel = passFoot == PrototypeFootSide.Left
                ? "LEFT FOOT" : "RIGHT FOOT";
            bool passKickStarted = passer.BeginKick(
                passFoot, startPosition, 0.66f, 0.55f, 0.48f, passKickStyle);

            // Keep the player and ball linked during the run-up. The ball is released
            // only after the selected boot reaches the shared contact-time marker.
            ballOwner = null;
            float passKickWait = 0f;
            while (passKickStarted && !passer.KickContactTriggered &&
                passKickWait < 1.10f)
            {
                SetBallPosition(passer.KickBallWorldPosition);
                passKickWait += Time.deltaTime;
                yield return null;
            }

            if (!passKickStarted || !passer.KickContactTriggered)
            {
                if (passKickStarted)
                    passer.CancelKick();

                // No ghost pass and no stationary possession retry. Move directly
                // into a measured close-control carry so the player remains active.
                string kickFailureReason = !passKickStarted
                    ? "kick start rejected"
                    : "animated boot contact timed out";
                Debug.LogWarning("[TF3D][KICK] Pass cancelled: " +
                    kickFailureReason + "; foot=" + passFootLabel +
                    ", style=" + passKickStyle +
                    ", toe error=" + passer.KickContactPositionError.ToString("0.000") +
                    "m, support error=" + passer.KickSupportFootError.ToString("0.000") +
                    "m. Switching to live recovery dribble.");
                ResumeCarrierWithFallbackDribble(
                    passer, opponents, direction, 1.45f, kickFailureReason);
                yield break;
            }

            startPosition = passer.KickBallWorldPosition;
            SetBallPosition(startPosition);
            {
                float measuredPlantQuality = 1f - Mathf.InverseLerp(
                    0.025f, 0.18f, passer.KickSupportFootError);
                float measuredContactQuality = 1f - Mathf.InverseLerp(
                    0.015f, 0.15f, passer.KickContactPositionError);
                float footSpeedQuality = Mathf.InverseLerp(
                    2.5f, 9.0f, passer.KickFootContactSpeed);
                passStrikeQuality = passFootQuality *
                    Mathf.Lerp(0.66f, 1f, measuredPlantQuality) *
                    Mathf.Lerp(0.76f, 1f, measuredContactQuality) *
                    Mathf.Lerp(0.82f, 1f, footSpeedQuality);
            }

            // The receiver may have accelerated, checked or changed lane during
            // the kicker's turn and backswing. Recalculate from the measured
            // contact frame, using the final strike quality and no extra kick delay.
            if (!isCross)
            {
                receiverTarget = PredictPassReceiverTarget(
                    receiver, tacticalReceivePoint, startPosition, decision.Action,
                    0f, passer, opponents, passStrikeQuality);
                receiverTarget.x = Mathf.Clamp(receiverTarget.x, -31f, 31f);
                receiverTarget.z = Mathf.Clamp(receiverTarget.z, -49f, 49f);
                receiverTarget.y = 0f;
                receiver.SetTarget(receiverTarget);
                receiver.SetFacingDirection(receiverFacing);
            }

            CaptureOffsideSnapshot(attackingHome, passer);
            lastActionLabel = "PASS — " + passFootLabel;
            Debug.Log("[TF3D][KICK] Pass released with " + passFootLabel +
                ", weak-foot rating=" + passer.WeakFootQuality.ToString("0") +
                ", toe contact error=" + passer.KickContactPositionError.ToString("0.000") +
                "m, support-foot slip=" + passer.KickSupportFootError.ToString("0.000") + "m.");

            Vector3 endPosition = BuildPassReceiveBallTarget(
                receiver, receiverTarget, receiverFacing, startPosition);
            Vector3 horizontalPass = endPosition - startPosition;
            horizontalPass.y = 0f;
            float distance = horizontalPass.magnitude;
            bool loftedPass =
                decision.Action == PrototypeFootballAction.Cross ||
                (decision.Action == PrototypeFootballAction.SwitchPlay && distance > 17f);
            float passFlightTime = EstimatePassFlightTime(
                passer, receiver, opponents, distance, decision.Action, passStrikeQuality);
            Vector3 passDirection = horizontalPass.sqrMagnitude > 0.001f
                ? horizontalPass.normalized : Vector3.forward * direction;
            Vector3 launchVelocity;

            if (loftedPass)
            {
                // Crosses and long switches use a ballistic trajectory to the
                // receiving zone; direct ground passes use the rolling solver below.
                launchVelocity = SolveBallLaunchVelocity(
                    startPosition, endPosition, passFlightTime, 28f,
                    passFoot,
                    passer.PassingRating / 100f * passStrikeQuality, false,
                    passKickStyle);
            }
            else
            {
                float desiredArrivalSpeed = CalculateGroundPassArrivalSpeed(
                    passer, receiver, opponents, distance,
                    passStrikeQuality, decision.Action);
                // Ground passes use the action-specific arrival target, not a
                // one-size-fits-all low speed. The 20m/s ceiling leaves headroom
                // for a long, driven pass without forcing every short pass to it.
                launchVelocity = SolveGroundPassVelocity(
                    startPosition, endPosition, desiredArrivalSpeed, 20f);
            }

            lastTouchHomeTeam = attackingHome;
            SetBallKinematic(false);
            SetBallPosition(startPosition);
            // Do not carry angular momentum from a previous cross/shot into a
            // simple ground pass. A fresh rolling spin is derived from this pass.
            ballBody.angularVelocity = Vector3.zero;
            ballBody.linearVelocity = launchVelocity;
            if (loftedPass || passKickStyle == PrototypeKickStyle.OutsideFootPass)
                ApplyBootStrikeSpin(
                    passFoot, passDirection, launchVelocity.magnitude,
                    passer.PassingRating / 100f * passStrikeQuality, false,
                    passKickStyle);
            else
                ApplyRollingSpin(launchVelocity, 0.08f);

            Debug.Log("[TF3D][BALL] Physical pass released: type=" +
                decision.Action + ", style=" + passKickStyle +
                ", measured boot speed=" + passer.KickFootContactSpeed.ToString("0.0") +
                "m/s, speed=" + launchVelocity.magnitude.ToString("0.0") +
                "m/s, loft=" + loftedPass + ", flight target=" +
                endPosition + ".");

            float elapsed = 0f;
            float passTimeout = passFlightTime + 0.70f;
            bool receiverReachedBall = false;
            while (elapsed < passTimeout)
            {
                elapsed += Time.deltaTime;

                PrototypeFootballerAgent interceptor =
                    FindPassInterceptor(opponents, ball.position, receiver);
                if (interceptor != null)
                {
                    Vector3 interceptorIncomingVelocity = ballBody.linearVelocity;
                    ballOwner = interceptor;
                    intendedReceiver = null;
                    ballCarrierDribbleActive = false;
                    firstTouchUntil = 0f;
                    looseBall = false;
                    homePossession = interceptor.IsHome;
                    lastTouchHomeTeam = interceptor.IsHome;
                    ClearOffsideSnapshot();

                    // Interceptions are live first touches, not a teleport to the
                    // carrier anchor. The same measured boot contact and cushioning
                    // animation used for normal receptions must be shown here too.
                    if (!ApplyFirstTouch(interceptor, interceptorIncomingVelocity))
                    {
                        ballOwner = null;
                        ballCarrierDribbleActive = false;
                        looseBall = true;
                        looseBallStartedAt = Time.time;
                        nextPassTime = Time.time + 0.12f;
                        lastActionLabel = "INTERCEPTION — LOOSE BALL";
                    }
                    else
                    {
                        lastActionLabel = "PASS INTERCEPTED — POSSESSION WON";
                        nextPassTime = Time.time + 0.72f;
                    }

                    passInProgress = false;
                    UpdateTacticalMovement();
                    yield break;
                }

                float receiverDistance = BallControlDistance(receiver, ball.position);
                if (IsBallWithinReceivingControlRange(receiver, ball.position))
                {
                    receiverReachedBall = true;
                    break;
                }

                bool passedReceivingZone =
                    Vector3.Dot(ball.position - endPosition, passDirection) > 1.25f;
                if (passedReceivingZone && elapsed > passFlightTime * 0.55f)
                    break;

                yield return null;
            }

            float finalReceiverDistance = BallControlDistance(receiver, ball.position);
            receiverReachedBall = receiverReachedBall ||
                IsBallWithinReceivingControlRange(receiver, ball.position);

            if (!receiverReachedBall)
            {
                // A pass that runs away from the receiver is not silently attached
                // to the player. It remains a live ball for both teams to contest.
                ballOwner = null;
                intendedReceiver = null;
                ballCarrierDribbleActive = false;
                looseBall = true;
                passInProgress = false;
                nextPassTime = Time.time + 0.20f;
                lastActionLabel = "PASS OVERHIT — LOOSE BALL";
                Debug.LogWarning("[TF3D][BALL] Receiver missed the physical pass; loose-ball recovery enabled. Distance=" +
                    finalReceiverDistance.ToString("0.00") + "m.");
                UpdateTacticalMovement();
                yield break;
            }

            if (CheckOffsideInterference(receiver, ball.position))
            {
                passInProgress = false;
                yield break;
            }

            // A legal teammate control ends the previous kick's offside phase;
            // the next pass will capture a fresh line at its own contact marker.
            ClearOffsideSnapshot();
            Vector3 incomingVelocity = ballBody.linearVelocity;
            ballOwner = receiver;
            intendedReceiver = null;
            ballCarrierDribbleActive = false;
            looseBall = false;
            if (!ApplyFirstTouch(receiver, incomingVelocity))
            {
                ballOwner = null;
                looseBall = true;
                looseBallStartedAt = Time.time;
                passInProgress = false;
                nextPassTime = Time.time + 0.18f;
                lastActionLabel = "PASS — FIRST TOUCH MISSED";
                UpdateTacticalMovement();
                yield break;
            }

            switch (decision.Action)
            {
                case PrototypeFootballAction.ThroughPass:
                    lastActionLabel = "THROUGH BALL — " + passFootLabel;
                    break;
                case PrototypeFootballAction.SwitchPlay:
                    lastActionLabel = "SWITCH PLAY — " + passFootLabel;
                    break;
                case PrototypeFootballAction.Cross:
                    lastActionLabel = "CROSS — " + passFootLabel;
                    break;
                case PrototypeFootballAction.Cutback:
                    lastActionLabel = "CUTBACK — " + passFootLabel;
                    break;
                default:
                    lastActionLabel = "PASS — " + passFootLabel;
                    break;
            }

            // A controlled touch temporarily leaves the ball dynamic. It is not
            // pinned to the receiver until the receiving foot has cushioned it.
            nextPassTime = Time.time + 0.72f;
            passInProgress = false;
            UpdateTacticalMovement();
        }

    }

    [DefaultExecutionOrder(200)]
    public sealed class PrototypeFootballerAgent : MonoBehaviour
    {
        private Vector3 homePosition;
        private Vector3 targetPosition;
        private float movementSpeed;
        private Rigidbody physicsBody;
        private Transform leftLegPivot;
        private Transform rightLegPivot;
        private Transform leftKneePivot;
        private Transform rightKneePivot;
        private Transform leftAnklePivot;
        private Transform rightAnklePivot;
        private Transform leftArmPivot;
        private Transform rightArmPivot;
        private Transform leftElbowPivot;
        private Transform rightElbowPivot;
        private Transform bodyLeanPivot;
        private Transform headPivot;
        private Vector3 bodyLeanRestLocalPosition;
        private Quaternion bodyLeanRestLocalRotation = Quaternion.identity;
        private bool bodyLeanRestPoseCaptured;
        // Hybrid locomotion: the Animator owns the actual UpperChest bone
        // (child of the motion-pivot wrapper). Cache its animated pose once
        // per frame so body lean is added on top of it instead of replacing
        // it with the captured bind/rest pose, and repeated SetBodyLean calls
        // within a frame do not compound.
        private Transform bodyLeanAnimatedBone;
        private Vector3 bodyLeanAnimatedLocalPosition;
        private Quaternion bodyLeanAnimatedLocalRotation = Quaternion.identity;
        private int bodyLeanAnimatedPoseFrame = -1;
        private Quaternion bodyLeanHybridLegacyRotation = Quaternion.identity;
        private Transform visualRoot;
        private Animator locomotionAnimator;

        // On-phone pose inspection switches, flipped by the HUD toggle buttons
        // in PrototypeMatchController.OnGUI. Defaults reproduce stock behavior
        // exactly; POST-ANIM off leaves the pure Animator pose for inspection.
        public static bool LegIkEnabled = true;
        public static bool BodyLeanEnabled = true;
        public static bool PostAnimatorEnabled = true;
        public static bool RunFixEnabled = true;

        // RUN FIX blend amount, smoothed toward the speed-driven target so
        // the correction fades in/out without popping (0 = stock pose).
        private float runFixSmoothAmount;

        // One selected player (reference footballer, HOME #9, orange
        // ring): he alone uses the KayKit locomotion controller and otherwise
        // receives the same post-Animator corrections as every other player
        // (leg IK foot planting, body lean, RUN FIX). The only remaining
        // special case is the reduced-motion LOD below: he always stays in
        // the full-detail gait path so his KayKit stride is planted by IK.
        private bool comparisonModel;

        public void SetComparisonModel(bool value)
        {
            comparisonModel = value;
        }

        // Pure-Animator joint angles sampled right after Mecanim evaluation,
        // before this frame's post-animation writes (diagnostic comparison).
        private float nextSourcePoseSampleTime;
        private float sourceElbowLeft = -1f;
        private float sourceElbowRight = -1f;
        private float sourceKneeLeft = -1f;
        private float sourceKneeRight = -1f;
        private float sourceSpineLean = -1f;
        private float sourceAbductionLeft = -1f;
        private float sourceAbductionRight = -1f;
        private Transform mobileAnimationLodBall;
        private bool reducedMobileAnimationActive;
        private bool hybridLocomotionEnabled;
        private static readonly int MoveSpeedParameter =
            Animator.StringToHash("MoveSpeed");
        private static readonly int MoveXParameter =
            Animator.StringToHash("MoveX");
        private static readonly int MoveZParameter =
            Animator.StringToHash("MoveZ");
        private bool hasDirectionalBlend;
        private Vector3 leftNeutralAnkleLocalPosition;
        private Vector3 rightNeutralAnkleLocalPosition;
        private Quaternion leftNeutralAnkleLocalRotation = Quaternion.identity;
        private Quaternion rightNeutralAnkleLocalRotation = Quaternion.identity;
        private bool neutralFootPoseCaptured;
        public const float HumanoidBootAnkleGroundOffset = 0.122f;
        private const float GenericFootAnkleGroundOffset = 0.06f;
        private float footAnkleGroundOffset = GenericFootAnkleGroundOffset;
        private Vector3 movementVelocity;
        private Vector3 previousMovementVelocity;
        private Vector3 movementIntentDirection;
        private Vector3 facingDirection;
        private bool hasExplicitFacingDirection;
        private PrototypeFootSide preferredFoot = PrototypeFootSide.Right;
        private float weakFootQuality = 68f;
        private bool kickActive;
        private bool throwInPoseActive;
        private bool throwInReleaseTriggered;
        private float throwInPoseStartedAt;
        private float throwInPoseDuration;
        private float throwInAlignmentDelay;
        private Vector3 throwInReleaseWorldPosition;
        private Transform leftHandPivot;
        private Transform rightHandPivot;
        private bool kickContactTriggered;
        private PrototypeFootSide activeKickFoot;
        private PrototypeKickStyle activeKickStyle;
        private float kickElapsed;
        private float kickDuration;
        private float kickContactFraction;
        private float kickStrikePower;
        private Vector3 kickBallWorldPosition;
        private Vector3 kickLastRootPosition;
        private Vector3 kickSupportFootStartWorld;
        private Vector3 kickSupportFootWorld;
        private bool kickSupportPlantInitialized;
        private Vector3 kickRestSwingAnkleLocal;
        private Vector3 kickPreviousToeWorldPosition;
        private bool kickHasPreviousToePosition;
        private float kickPeakToeSpeed;
        private float kickContactPositionError;
        private float kickSupportFootError;

        private const float KickToeForwardOffset = 0.25f;
        private const float KickToeVerticalOffset = 0.065f;
        private const float KickBallContactRadius = 0.11f;
        private const float KickToeContactDistance = 0.13f;
        private const float DribbleToeContactDistance = 0.10f;
        private const float KickContactMaximumWait = 0.22f;
        private const float KickContactCorrectionLimit = 0.06f;
        private const float KickMaximumLegReach = 0.695f;
        private const float InsideFootContactBlend = 0.78f;
        private const float OutsideFootContactBlend = 0.66f;
        public const float ChallengeToeContactDistance = 0.22f;

        private float accelerationRating = 70f;
        private float paceRating = 70f;
        private float agilityRating = 68f;
        private float passingRating = 64f;
        private float visionRating = 62f;
        private float dribblingRating = 60f;
        private float shootingRating = 58f;
        private float composureRating = 64f;
        private float decisionMakingRating = 64f;
        private float positioningRating = 64f;
        private float tacklingRating = 60f;
        private float balanceRating = 68f;
        private float strengthRating = 68f;
        private float staminaRating = 76f;
        private float staminaCondition = 1f;
        private float firstTouchRating = 62f;
        private float headingRating = 62f;
        private float jumpRating = 66f;
        private PrototypePlayerRole assignedRole = PrototypePlayerRole.Striker;
        private bool injured;
        private float injurySeverity;
        private float injuryRecoveryDays;
        private float contactStagger;
        private bool challengeAnimationActive;
        private PrototypeChallengeType activeChallengeType;
        private Vector3 challengeBallWorldPosition;
        private float challengeAnimationElapsed;
        private float challengeAnimationDuration;
        private float challengeContactFraction;
        private bool challengeContactTriggered;
        private PrototypeFootSide activeChallengeFoot;
        private bool aerialAnimationActive;
        private PrototypeAerialAction activeAerialAction;
        private float aerialAnimationElapsed;
        private float aerialAnimationDuration;
        private float aerialContactFraction;
        private float aerialJumpHeight;
        private bool aerialContactTriggered;
        private bool controlledFallActive;
        private float controlledFallElapsed;
        private float controlledFallDuration;
        private float lastFallImpactSpeed;
        private Quaternion fallRestLocalRotation;
        private Quaternion fallTargetLocalRotation;
        private Vector3 fallRestLocalPosition;
        private bool firstTouchAnimationActive;
        private float firstTouchAnimationElapsed;
        private float firstTouchAnimationDuration;
        private float firstTouchAnimationApproachFraction;
        private Vector3 firstTouchRestAnkleLocal;
        private PrototypeFootSide firstTouchAnimationFoot;
        private float firstTouchAnimationQuality;
        private Vector3 firstTouchBallWorldPosition;
        private Vector3 firstTouchIncomingDirection;
        private Vector3 firstTouchExitDirection;
        private PrototypeReceiveSurface firstTouchAnimationSurface;
        private PrototypeFirstTouchIntent firstTouchAnimationIntent;
        private bool dribbleTouchAnimationActive;
        private bool dribbleTouchContactTriggered;
        private bool dribbleTouchContactConsumed;
        private bool dribbleTouchFailed;
        private bool dribbleTouchSupportLocked;
        private float dribbleTouchElapsed;
        private float dribbleTouchDuration;
        private float dribbleTouchContactFraction;
        private float dribbleTouchQuality;
        private PrototypeFootSide activeDribbleTouchFoot;
        private PrototypeKickStyle activeDribbleTouchStyle;
        private Vector3 dribbleTouchBallWorldPosition;
        private Vector3 dribbleTouchLiveBallWorldPosition;
        private Vector3 dribbleTouchDesiredDirection;
        private PrototypeFootSide lastSuccessfulDribbleFoot;
        private bool hasSuccessfulDribbleFoot;
        private float lastSuccessfulDribbleTouchTime;
        private Vector3 dribbleTouchContactPoint;
        private Vector3 dribbleTouchContactNormal;
        private Vector3 dribbleTouchRestAnkleLocal;
        private Vector3 dribbleTouchSupportFootWorld;
        private float gaitDistanceTravelled;
        private float gaitCycleProgress;
        private Vector3 lastGaitWorldPosition;
        private bool hasLastGaitWorldPosition;
        private float leftPreviousFootPhase = -1f;
        private float rightPreviousFootPhase = -1f;
        private bool leftFootPlanted;
        private bool rightFootPlanted;
        private float leftFootPlantSlip;
        private float rightFootPlantSlip;
        private float supportFootSlip;
        private Vector3 leftFootPlantWorld;
        private Vector3 rightFootPlantWorld;
        private bool turnPivotPending;
        private bool turnPivotPredictedFootPending;
        private bool turnPivotActive;
        private bool turnPivotLeftSupport;
        private Vector3 turnPivotTargetForward;
        private Vector3 turnPivotPredictedFootWorld;
        private float turnPivotPendingAngle;
        private float turnPivotElapsed;
        private float turnPivotDuration;
        private float turnPivotCooldownUntil;
        private Quaternion turnPivotStartRotation;
        private Quaternion turnPivotTargetRotation;
        private bool turnFacingLock;
        private float turnFacingLockUntil;
        private bool goalkeeperDiveActive;
        private bool goalCelebrationActive;
        private float goalCelebrationStartedAt;
        private float goalCelebrationDuration;
        private float goalkeeperDiveStartedAt;
        private float goalkeeperDiveDuration;
        private float goalkeeperDiveDirection;
        private float goalkeeperDiveWorldDirection;
        private float goalkeeperDiveReach;
        private float goalkeeperDiveHeight;
        private Vector3 goalkeeperDiveRestPosition;
        private Quaternion goalkeeperDiveRestRotation;
        private BoxCollider goalkeeperDiveCollider;

        private const float MovementAcceleration = 10.0f;
        private const float MovementBrakeDeceleration = 9.5f;
        private const float WalkTurnRate = 280f;
        private const float RunTurnRate = 145f;
        private const float PlayerStoppingDistance = 0.10f;

        public const float TargetPlayerHeightScreenFraction = 0.0746f;
        public const float MinimumReadablePlayerHeightScreenFraction = 0.050f;
        public const float MinPlayerVisualScale = 0.65f;
        public const float MaxPlayerVisualScale = 3.3f;

        private const float PlayerTargetHalfWidth = 32f;
        private const float PlayerTargetHalfLength = 50.5f;
        private const float PlayerPhysicsHalfWidth = 33.25f;
        private const float PlayerPhysicsHalfLength = 51.75f;

        public bool IsHome { get; private set; }
        public int ShirtNumber { get; private set; }
        public PrototypeFootSide PreferredFoot { get { return preferredFoot; } }
        public float WeakFootQuality { get { return weakFootQuality; } }
        public bool KickContactTriggered { get { return kickContactTriggered; } }
        public Vector3 KickBallWorldPosition { get { return kickBallWorldPosition; } }
        public bool ThrowInReleaseTriggered { get { return throwInReleaseTriggered; } }
        public Vector3 ThrowInReleaseWorldPosition { get { return throwInReleaseWorldPosition; } }
        public Vector3 ThrowInBallHoldPosition
        {
            get
            {
                if (leftHandPivot != null && rightHandPivot != null)
                {
                    Vector3 handsMidpoint =
                        (leftHandPivot.position + rightHandPivot.position) * 0.5f;
                    Vector3 forward = visualRoot != null
                        ? visualRoot.forward : FacingDirection;
                    return handsMidpoint + forward * 0.055f;
                }

                Vector3 fallbackForward = FacingDirection;
                fallbackForward.y = 0f;
                if (fallbackForward.sqrMagnitude < 0.001f)
                    fallbackForward = Vector3.forward;
                return transform.position + Vector3.up * 1.78f +
                    fallbackForward.normalized * 0.16f;
            }
        }
        public float KickContactPositionError { get { return kickContactPositionError; } }
        public float KickSupportFootError { get { return kickSupportFootError; } }
        public float KickFootContactSpeed { get { return kickPeakToeSpeed; } }
        public float MovementSpeed { get { return movementSpeed; } }
        public Vector3 CurrentVelocity
        {
            get
            {
                if (physicsBody != null)
                {
                    Vector3 velocity = physicsBody.linearVelocity;
                    velocity.y = 0f;
                    return velocity;
                }
                return movementVelocity;
            }
        }
        public float AccelerationRating { get { return accelerationRating; } }
        public float PaceRating { get { return paceRating; } }
        public float AgilityRating { get { return agilityRating; } }
        public float PassingRating { get { return passingRating; } }
        public float VisionRating { get { return visionRating; } }
        public float DribblingRating { get { return dribblingRating; } }
        public float ShootingRating { get { return shootingRating; } }
        public float ComposureRating { get { return composureRating; } }
        public float DecisionMakingRating { get { return decisionMakingRating; } }
        public float PositioningRating { get { return positioningRating; } }
        public float TacklingRating { get { return tacklingRating; } }
        public float FirstTouchRating { get { return firstTouchRating; } }
        public bool IsFallen { get { return controlledFallActive; } }
        public bool IsFirstTouchAnimationActive
        {
            get { return firstTouchAnimationActive; }
        }
        public bool HasActiveBallContactAnimation
        {
            get
            {
                return kickActive || dribbleTouchAnimationActive ||
                    firstTouchAnimationActive || challengeAnimationActive ||
                    aerialAnimationActive;
            }
        }

        public bool RequiresFullDetailAnimation
        {
            get
            {
                return HasActiveBallContactAnimation || controlledFallActive ||
                    goalkeeperDiveActive || throwInPoseActive || goalCelebrationActive ||
                    turnPivotPending || turnPivotActive || turnFacingLock;
            }
        }

        public void ConfigureMobileAnimationLod(Transform matchBall)
        {
            mobileAnimationLodBall = matchBall;
        }
        public float LastFallImpactSpeed { get { return lastFallImpactSpeed; } }
        public float SupportFootSlip { get { return supportFootSlip; } }
        public float CurrentStaminaRating { get { return staminaRating * staminaCondition; } }
        public float StaminaCondition { get { return staminaCondition; } }
        public Vector3 HeadContactPosition
        {
            get
            {
                return headPivot != null
                    ? headPivot.position
                    : transform.position + Vector3.up * 1.82f;
            }
        }
        public bool HasHeadContactRig { get { return headPivot != null; } }
        public float BalanceRating { get { return balanceRating; } }
        public float StrengthRating { get { return strengthRating; } }
        public float HeadingRating { get { return headingRating; } }
        public float JumpRating { get { return jumpRating; } }
        public bool IsInjured { get { return injured; } }
        public float InjurySeverity { get { return injurySeverity; } }
        public float InjuryRecoveryDays { get { return injuryRecoveryDays; } }
        public PrototypePlayerRole Role { get { return assignedRole; } }
        public bool ChallengeContactTriggered { get { return challengeContactTriggered; } }
        public PrototypeFootSide ChallengeFoot { get { return activeChallengeFoot; } }
        public bool AerialContactTriggered { get { return aerialContactTriggered; } }
        public float StaminaRating { get { return staminaRating; } }
        public float PhysicsMass { get { return Mathf.Lerp(68f, 88f, strengthRating / 100f); } }
        public float GoalkeeperReaction { get; private set; }
        public float GoalkeeperAgility { get; private set; }
        public float GoalkeeperHandling { get; private set; }
        public float GoalkeeperJump { get; private set; }
        public Vector3 HomePosition { get { return homePosition; } }
        public Vector3 TargetPosition { get { return targetPosition; } }
        public Vector3 FacingDirection
        {
            get
            {
                // A just-issued tactical facing command must be available immediately
                // to ball attachment and passing code, before the next visual Update.
                if (hasExplicitFacingDirection)
                    return facingDirection;
                return visualRoot != null ? visualRoot.forward : facingDirection;
            }
        }
        public bool HasVisualModel
        {
            get { return visualRoot != null && visualRoot.gameObject.activeInHierarchy; }
        }
        public float VisualScale
        {
            get { return visualRoot != null ? visualRoot.localScale.y : 0f; }
        }
        public bool HybridLocomotionEnabled
        {
            get
            {
                return hybridLocomotionEnabled &&
                    locomotionAnimator != null &&
                    locomotionAnimator.enabled &&
                    locomotionAnimator.runtimeAnimatorController != null;
            }
        }

        public bool HasCompleteMovementRig
        {
            get
            {
                return visualRoot != null &&
                    leftLegPivot != null && rightLegPivot != null &&
                    leftKneePivot != null && rightKneePivot != null &&
                    leftAnklePivot != null && rightAnklePivot != null &&
                    leftArmPivot != null && rightArmPivot != null &&
                    leftElbowPivot != null && rightElbowPivot != null &&
                    bodyLeanPivot != null;
            }
        }

        private static Vector3 ClampPlayablePlayerTarget(Vector3 position)
        {
            position.x = Mathf.Clamp(
                position.x, -PlayerTargetHalfWidth, PlayerTargetHalfWidth);
            position.z = Mathf.Clamp(
                position.z, -PlayerTargetHalfLength, PlayerTargetHalfLength);
            return position;
        }

        public void Configure(
            Vector3 startPosition, bool isHome, int shirtNumber,
            float speed, bool isGoalkeeper = false)
        {
            homePosition = ClampPlayablePlayerTarget(startPosition);
            targetPosition = homePosition;
            IsHome = isHome;
            ShirtNumber = shirtNumber;
            movementSpeed = speed;
            facingDirection = isHome ? Vector3.forward : Vector3.back;
            movementVelocity = Vector3.zero;
            hasExplicitFacingDirection = false;

            // Neutral prototype keeper ratings. These are explicit inputs to the
            // decision model and can later be replaced by real squad attributes.
            GoalkeeperReaction = isGoalkeeper ? 70f : 50f;
            GoalkeeperAgility = isGoalkeeper ? 70f : 50f;
            GoalkeeperHandling = isGoalkeeper ? 70f : 50f;
            GoalkeeperJump = isGoalkeeper ? 70f : 50f;

            if (isGoalkeeper)
            {
                // A compact secondary hitbox extends with the dive animation so
                // the visual goalkeeper reach also exists in the physics scene.
                goalkeeperDiveCollider = gameObject.AddComponent<BoxCollider>();
                goalkeeperDiveCollider.center = new Vector3(0f, 1.05f, 0f);
                goalkeeperDiveCollider.size = new Vector3(1.35f, 0.92f, 0.62f);
                goalkeeperDiveCollider.enabled = false;
            }
        }

        public void ConfigureMovementAttributes(float acceleration, float pace,
            float agility, float balance, float strength, float stamina)
        {
            accelerationRating = Mathf.Clamp(acceleration, 1f, 100f);
            paceRating = Mathf.Clamp(pace, 1f, 100f);
            agilityRating = Mathf.Clamp(agility, 1f, 100f);
            balanceRating = Mathf.Clamp(balance, 1f, 100f);
            strengthRating = Mathf.Clamp(strength, 1f, 100f);
            staminaRating = Mathf.Clamp(stamina, 1f, 100f);

            movementSpeed = Mathf.Lerp(5.25f, 7.40f, paceRating / 100f);
            staminaCondition = 1f;
        }

        public void SetFormationHomePosition(Vector3 formationPosition)
        {
            homePosition = ClampPlayablePlayerTarget(formationPosition);
            homePosition.y = physicsBody != null
                ? physicsBody.position.y : transform.position.y;
            targetPosition = homePosition;
        }

        public void ConfigureDecisionAttributes(PrototypePlayerRole role, int seed)
        {
            assignedRole = role;
            float passing = 62f;
            float heading = 62f;
            float jumping = 66f;
            float vision = 60f;
            float dribbling = 58f;
            float shooting = 58f;
            float composure = 62f;
            float decisions = 62f;
            float positioning = 62f;
            float tackling = 60f;
            float firstTouch = 62f;

            switch (role)
            {
                case PrototypePlayerRole.Goalkeeper:
                    passing = 58f; vision = 60f; dribbling = 38f; shooting = 22f;
                    composure = 74f; decisions = 74f; positioning = 78f; tackling = 48f;
                    firstTouch = 58f; heading = 54f; jumping = 76f;
                    break;
                case PrototypePlayerRole.CentreBack:
                    passing = 64f; vision = 62f; dribbling = 52f; shooting = 38f;
                    composure = 72f; decisions = 76f; positioning = 82f; tackling = 82f;
                    firstTouch = 65f; heading = 86f; jumping = 82f;
                    break;
                case PrototypePlayerRole.FullBack:
                    passing = 69f; vision = 66f; dribbling = 68f; shooting = 48f;
                    composure = 65f; decisions = 70f; positioning = 70f; tackling = 74f;
                    firstTouch = 70f; heading = 64f; jumping = 67f;
                    break;
                case PrototypePlayerRole.DefensiveMidfielder:
                    passing = 72f; vision = 72f; dribbling = 62f; shooting = 55f;
                    composure = 72f; decisions = 79f; positioning = 81f; tackling = 80f;
                    firstTouch = 73f; heading = 74f; jumping = 73f;
                    break;
                case PrototypePlayerRole.CentralMidfielder:
                    passing = 78f; vision = 76f; dribbling = 70f; shooting = 64f;
                    composure = 74f; decisions = 77f; positioning = 74f; tackling = 65f;
                    firstTouch = 80f; heading = 63f; jumping = 66f;
                    break;
                case PrototypePlayerRole.AttackingMidfielder:
                    passing = 76f; vision = 82f; dribbling = 78f; shooting = 70f;
                    composure = 76f; decisions = 79f; positioning = 72f; tackling = 48f;
                    firstTouch = 84f; heading = 52f; jumping = 59f;
                    break;
                case PrototypePlayerRole.Winger:
                    passing = 67f; vision = 70f; dribbling = 83f; shooting = 72f;
                    composure = 67f; decisions = 70f; positioning = 74f; tackling = 42f;
                    firstTouch = 76f; heading = 49f; jumping = 56f;
                    break;
                case PrototypePlayerRole.Striker:
                    passing = 64f; vision = 65f; dribbling = 72f; shooting = 83f;
                    composure = 79f; decisions = 76f; positioning = 81f; tackling = 36f;
                    firstTouch = 79f; heading = 82f; jumping = 84f;
                    break;
            }

            headingRating = AttributeVariation(heading, seed, 43);
            jumpRating = AttributeVariation(jumping, seed, 47);
            passingRating = AttributeVariation(passing, seed, 7);
            visionRating = AttributeVariation(vision, seed, 11);
            dribblingRating = AttributeVariation(dribbling, seed, 13);
            shootingRating = AttributeVariation(shooting, seed, 37);
            composureRating = AttributeVariation(composure, seed, 19);
            decisionMakingRating = AttributeVariation(decisions, seed, 23);
            positioningRating = AttributeVariation(positioning, seed, 29);
            tacklingRating = AttributeVariation(tackling, seed, 31);
            firstTouchRating = AttributeVariation(firstTouch, seed, 41);
        }

        private static float AttributeVariation(float baseRating, int seed, int salt)
        {
            int variation = (seed * salt + 17) % 17;
            return Mathf.Clamp(baseRating + (variation - 8) * 0.85f, 25f, 98f);
        }

        public void ConfigurePhysicsBody(Rigidbody body)
        {
            physicsBody = body;
            if (physicsBody != null)
            {
                lastGaitWorldPosition = physicsBody.position;
                hasLastGaitWorldPosition = true;
            }
        }

        public void TeleportTo(Vector3 worldPosition)
        {
            worldPosition = ClampPlayablePlayerTarget(worldPosition);
            worldPosition.y = homePosition.y;
            if (physicsBody != null)
            {
                physicsBody.position = worldPosition;
                physicsBody.linearVelocity = Vector3.zero;
                physicsBody.angularVelocity = Vector3.zero;
                physicsBody.WakeUp();
            }
            else
            {
                transform.position = worldPosition;
            }

            movementVelocity = Vector3.zero;
            previousMovementVelocity = Vector3.zero;
            movementIntentDirection = Vector3.zero;
            turnPivotPending = false;
            turnPivotPredictedFootPending = false;
            turnPivotActive = false;
            turnFacingLock = false;
            turnPivotElapsed = 0f;
            turnPivotCooldownUntil = 0f;
            turnFacingLockUntil = 0f;
            gaitDistanceTravelled = 0f;
            gaitCycleProgress = 0f;
            hasSuccessfulDribbleFoot = false;
            lastSuccessfulDribbleFoot = preferredFoot;
            lastSuccessfulDribbleTouchTime = 0f;
            contactStagger = 0f;
            supportFootSlip = 0f;
            leftFootPlantSlip = 0f;
            rightFootPlantSlip = 0f;
            leftFootPlanted = false;
            rightFootPlanted = false;
            leftPreviousFootPhase = -1f;
            rightPreviousFootPhase = -1f;
            if (physicsBody != null)
            {
                lastGaitWorldPosition = physicsBody.position;
                hasLastGaitWorldPosition = true;
            }
        }

        public void ConfigureVisualRoot(Transform modelRoot)
        {
            visualRoot = modelRoot;
            if (visualRoot != null)
            {
                // Visual size is calibrated once for the whole team. This root remains
                // independent of the real-scale Rigidbody and CapsuleCollider parent.
                visualRoot.localScale = Vector3.one;
                visualRoot.localRotation = Quaternion.LookRotation(
                    facingDirection, Vector3.up);
            }
        }

        public void SetVisualScale(float scale)
        {
            if (visualRoot == null)
                throw new System.InvalidOperationException(
                    "Cannot set visual scale before the player model is created.");

            float safeScale = Mathf.Clamp(
                scale, MinPlayerVisualScale, MaxPlayerVisualScale);
            visualRoot.localScale = Vector3.one * safeScale;
        }

        public void ConfigureFootedness(PrototypeFootSide dominantFoot, float weakFootRating)
        {
            preferredFoot = dominantFoot;
            weakFootQuality = Mathf.Clamp(weakFootRating, 35f, 100f);
        }

        public void PrepareForKick(Vector3 direction)
        {
            // The visual body now turns through the normal speed/agility-limited
            // rotation in Update(). An instant LookRotation made every strike snap.
            SetFacingDirection(direction);
        }

        public float EstimateKickAlignmentDelay(Vector3 direction)
        {
            if (visualRoot == null)
                return 0f;

            direction.y = 0f;
            if (direction.sqrMagnitude < 0.001f)
                return 0f;

            float angle = Vector3.Angle(visualRoot.forward, direction.normalized);
            Vector3 currentVelocity = physicsBody != null
                ? physicsBody.linearVelocity : movementVelocity;
            currentVelocity.y = 0f;
            float effectiveMaxSpeed = movementSpeed *
                Mathf.Lerp(0.76f, 1f, staminaCondition);
            float normalizedSpeed = Mathf.Clamp01(
                currentVelocity.magnitude / Mathf.Max(0.1f, effectiveMaxSpeed));
            float agilityTurnFactor = Mathf.Lerp(
                0.72f, 1.18f, agilityRating / 100f);
            float turnRate = Mathf.Lerp(
                WalkTurnRate, RunTurnRate, normalizedSpeed) * agilityTurnFactor;
            float requiredTurnAngle = Mathf.Max(0f, angle - 14f);
            return Mathf.Clamp(
                requiredTurnAngle / Mathf.Max(80f, turnRate), 0f, 0.50f);
        }

        public PrototypeFootSide SelectKickFoot(Vector3 ballWorldPosition)
        {
            return SelectKickFoot(
                ballWorldPosition, PrototypeKickStyle.DrivenInstep);
        }

        public PrototypeFootSide SelectKickFoot(
            Vector3 ballWorldPosition, PrototypeKickStyle style)
        {
            if (visualRoot == null || leftLegPivot == null || rightLegPivot == null ||
                leftAnklePivot == null || rightAnklePivot == null)
                return preferredFoot;

            // Score the exact ankle target used by UpdateKickAnimation. Inside-foot
            // passes and instep strikes have different contact normals and offsets;
            // a generic forward-toe estimate can choose the wrong leg.
            float leftReach = KickContactTargetReach(
                PrototypeFootSide.Left, ballWorldPosition, style);
            float rightReach = KickContactTargetReach(
                PrototypeFootSide.Right, ballWorldPosition, style);
            float leftMinimumReach =
                GetLegMinimumReachLocal(PrototypeFootSide.Left);
            float rightMinimumReach =
                GetLegMinimumReachLocal(PrototypeFootSide.Right);
            float leftMaximumReach =
                GetLegMaximumReachLocal(PrototypeFootSide.Left) - 0.015f;
            float rightMaximumReach =
                GetLegMaximumReachLocal(PrototypeFootSide.Right) - 0.015f;
            bool leftReachable =
                leftReach >= leftMinimumReach && leftReach <= leftMaximumReach;
            bool rightReachable =
                rightReach >= rightMinimumReach && rightReach <= rightMaximumReach;

            if (leftReachable && !rightReachable)
                return PrototypeFootSide.Left;
            if (rightReachable && !leftReachable)
                return PrototypeFootSide.Right;

            float weakFootPenalty = Mathf.Lerp(
                0.012f, 0.075f, 1f - weakFootQuality / 100f);
            float leftScore = leftReach +
                (preferredFoot == PrototypeFootSide.Left ? 0f : weakFootPenalty);
            float rightScore = rightReach +
                (preferredFoot == PrototypeFootSide.Right ? 0f : weakFootPenalty);
            return leftScore <= rightScore
                ? PrototypeFootSide.Left : PrototypeFootSide.Right;
        }

        private float KickContactTargetReach(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            PrototypeKickStyle style)
        {
            return GetKickContactAnkleTargetLocal(
                foot, ballWorldPosition, style).magnitude;
        }

        private Vector3 GetKickContactAnkleTargetLocal(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            PrototypeKickStyle style)
        {
            Transform hip = foot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            if (visualRoot == null || hip == null)
                return Vector3.one * 100f;

            float visualScale = Mathf.Max(0.65f, visualRoot.lossyScale.x);
            Vector3 desiredForward = FacingDirection;
            desiredForward.y = 0f;
            if (desiredForward.sqrMagnitude < 0.001f)
                desiredForward = visualRoot.forward;
            desiredForward.y = 0f;
            desiredForward.Normalize();
            Vector3 desiredRight =
                Vector3.Cross(Vector3.up, desiredForward).normalized;

            // Evaluate reach in the body frame the player is turning toward. This
            // keeps foot choice stable during the natural pre-kick body alignment.
            Vector3 ballOffset = ballWorldPosition - visualRoot.position;
            Vector3 ballLocal = new Vector3(
                Vector3.Dot(ballOffset, desiredRight),
                ballOffset.y,
                Vector3.Dot(ballOffset, desiredForward)) / visualScale;
            // hip.localPosition belongs to the visualRoot's CURRENT axes. The
            // ball/contact point above is expressed in the REQUESTED facing axes.
            // Project the hip's world offset into that same requested frame before
            // subtracting it, otherwise a pre-kick body turn corrupts the reach test.
            Vector3 hipOffsetWorld = hip.position - visualRoot.position;
            Vector3 hipLocalInDesiredFrame = new Vector3(
                Vector3.Dot(hipOffsetWorld, desiredRight),
                hipOffsetWorld.y,
                Vector3.Dot(hipOffsetWorld, desiredForward)) / visualScale;

            Vector3 contactSide = foot == PrototypeFootSide.Left
                ? Vector3.right : Vector3.left;
            Vector3 contactNormal;
            Vector3 surfaceOffset;
            if (style == PrototypeKickStyle.InsideFootPass ||
                style == PrototypeKickStyle.OutsideFootTouch)
            {
                bool outsideContact = style == PrototypeKickStyle.OutsideFootTouch;
                if (outsideContact)
                    contactSide = -contactSide;
                float contactBlend = outsideContact
                    ? OutsideFootContactBlend : InsideFootContactBlend;
                contactNormal = (
                    Vector3.forward * (1f - contactBlend) +
                    contactSide * contactBlend).normalized;
                surfaceOffset =
                    Vector3.forward * (KickToeForwardOffset * 0.46f) +
                    contactSide * (KickToeForwardOffset * 0.40f);
            }
            else
            {
                contactNormal = Vector3.forward;
                surfaceOffset = Vector3.forward * KickToeForwardOffset;
            }

            return ballLocal -
                contactNormal * (KickBallContactRadius / visualScale) -
                surfaceOffset -
                Vector3.up * KickToeVerticalOffset -
                hipLocalInDesiredFrame;
        }

        private bool IsKickContactReachable(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            PrototypeKickStyle style)
        {
            float reach = KickContactTargetReach(
                foot, ballWorldPosition, style);
            float minimumReach = GetLegMinimumReachLocal(foot);
            float maximumReach = GetLegMaximumReachLocal(foot) - 0.015f;
            return reach >= minimumReach && reach <= maximumReach;
        }

        public float GetGaitCycleProgress()
        {
            return gaitCycleProgress;
        }

        public PrototypeKickStyle GetDribbleTouchStyle(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            bool openSpace)
        {
            Vector3 localBall = visualRoot != null
                ? visualRoot.InverseTransformPoint(ballWorldPosition)
                : transform.InverseTransformPoint(ballWorldPosition);
            bool ballAheadForInstep = openSpace && localBall.z > 0.44f &&
                CurrentVelocity.magnitude > 4.6f;
            if (ballAheadForInstep)
                return PrototypeKickStyle.DrivenInstep;

            // Positive insideLane means the ball is toward the player's centre.
            // Narrowing this lane selects the outside surface when the ball drifts
            // beyond the chosen boot, instead of forcing inside-foot touches.
            float insideLane = foot == PrototypeFootSide.Left
                ? localBall.x : -localBall.x;
            bool ballOnInsideFootSide = insideLane > -0.015f;
            return ballOnInsideFootSide
                ? PrototypeKickStyle.InsideFootPass
                : PrototypeKickStyle.OutsideFootTouch;
        }

        private float DribbleContactTargetReach(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            PrototypeKickStyle style)
        {
            Transform hip = foot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            if (visualRoot == null || hip == null)
                return float.MaxValue;

            float visualScale = Mathf.Max(0.65f, visualRoot.lossyScale.x);
            Vector3 contactNormal = KickContactNormal(foot, style);
            Vector3 surfaceOffset = KickSurfaceOffset(foot, style, visualScale);
            Vector3 contactAnkleWorld = ballWorldPosition -
                contactNormal * KickBallContactRadius - surfaceOffset -
                Vector3.up * (KickToeVerticalOffset * visualScale);
            Vector3 contactAnkleLocal =
                WorldPointToLegLocalOffset(hip, contactAnkleWorld);
            return contactAnkleLocal.magnitude;
        }

        private bool IsDribbleContactReachable(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            PrototypeKickStyle style)
        {
            float reach = DribbleContactTargetReach(
                foot, ballWorldPosition, style);
            float minimumReach = GetLegMinimumReachLocal(foot);
            float maximumReach = GetLegMaximumReachLocal(foot) - 0.015f;
            return reach >= minimumReach && reach <= maximumReach;
        }

        public bool TrySelectDribbleFoot(
            Vector3 ballWorldPosition, out PrototypeFootSide selectedFoot,
            bool openSpace = false)
        {
            selectedFoot = preferredFoot;
            if (visualRoot == null || leftAnklePivot == null || rightAnklePivot == null)
                return false;

            PrototypeKickStyle leftStyle = GetDribbleTouchStyle(
                PrototypeFootSide.Left, ballWorldPosition, openSpace);
            PrototypeKickStyle rightStyle = GetDribbleTouchStyle(
                PrototypeFootSide.Right, ballWorldPosition, openSpace);
            float leftReach = DribbleContactTargetReach(
                PrototypeFootSide.Left, ballWorldPosition, leftStyle);
            float rightReach = DribbleContactTargetReach(
                PrototypeFootSide.Right, ballWorldPosition, rightStyle);
            float leftMinimumReach =
                GetLegMinimumReachLocal(PrototypeFootSide.Left);
            float rightMinimumReach =
                GetLegMinimumReachLocal(PrototypeFootSide.Right);
            float leftMaximumReach =
                GetLegMaximumReachLocal(PrototypeFootSide.Left) - 0.015f;
            float rightMaximumReach =
                GetLegMaximumReachLocal(PrototypeFootSide.Right) - 0.015f;
            bool leftReachable =
                leftReach >= leftMinimumReach && leftReach <= leftMaximumReach;
            bool rightReachable =
                rightReach >= rightMinimumReach && rightReach <= rightMaximumReach;

            Vector3 leftToe = GetKickBallContactPosition(
                PrototypeFootSide.Left, leftStyle);
            Vector3 rightToe = GetKickBallContactPosition(
                PrototypeFootSide.Right, rightStyle);
            Vector3 leftExpectedContact = ballWorldPosition -
                KickContactNormal(PrototypeFootSide.Left, leftStyle) * KickBallContactRadius;
            Vector3 rightExpectedContact = ballWorldPosition -
                KickContactNormal(PrototypeFootSide.Right, rightStyle) * KickBallContactRadius;
            float leftScore = Vector3.Distance(leftToe, leftExpectedContact);
            float rightScore = Vector3.Distance(rightToe, rightExpectedContact);

            float leftPhase = Mathf.Repeat(gaitCycleProgress, 1f);
            float rightPhase = Mathf.Repeat(leftPhase + 0.5f, 1f);
            bool moving = movementVelocity.magnitude > 0.55f;
            bool leftSwingAvailable = !moving ||
                (!leftFootPlanted && leftPhase >= gaitStanceFraction);
            bool rightSwingAvailable = !moving ||
                (!rightFootPlanted && rightPhase >= gaitStanceFraction);

            float weakFootPenalty = Mathf.Lerp(
                0.025f, 0.14f, 1f - weakFootQuality / 100f);
            if (preferredFoot == PrototypeFootSide.Left)
                rightScore += weakFootPenalty;
            else
                leftScore += weakFootPenalty;

            // Prefer the opposite boot after a confirmed touch. If it remains
            // planted/unreachable for too long, allow a measured same-foot recovery
            // touch rather than letting the ball roll away while the player waits.
            if (hasSuccessfulDribbleFoot)
            {
                selectedFoot = lastSuccessfulDribbleFoot == PrototypeFootSide.Left
                    ? PrototypeFootSide.Right : PrototypeFootSide.Left;
                bool alternatingFootAvailable = selectedFoot == PrototypeFootSide.Left
                    ? leftSwingAvailable && leftReachable
                    : rightSwingAvailable && rightReachable;
                if (alternatingFootAvailable)
                    return true;

                bool previousFootAvailable =
                    lastSuccessfulDribbleFoot == PrototypeFootSide.Left
                        ? leftSwingAvailable && leftReachable
                        : rightSwingAvailable && rightReachable;
                float sameFootRecoveryDelay = openSpace ? 0.21f : 0.12f;
                if (previousFootAvailable &&
                    Time.time - lastSuccessfulDribbleTouchTime >= sameFootRecoveryDelay)
                {
                    selectedFoot = lastSuccessfulDribbleFoot;
                    return true;
                }
                return false;
            }

            bool leftUsable = leftSwingAvailable && leftReachable;
            bool rightUsable = rightSwingAvailable && rightReachable;
            if (!leftUsable && !rightUsable)
                return false;
            if (leftUsable && (!rightUsable || leftScore <= rightScore))
                selectedFoot = PrototypeFootSide.Left;
            else
                selectedFoot = PrototypeFootSide.Right;
            return true;
        }

        public void RegisterSuccessfulDribbleTouch(PrototypeFootSide foot)
        {
            lastSuccessfulDribbleFoot = foot;
            hasSuccessfulDribbleFoot = true;
            lastSuccessfulDribbleTouchTime = Time.time;
        }

        private Vector3 KickContactNormal(
            PrototypeFootSide foot, PrototypeKickStyle style)
        {
            Vector3 forward = visualRoot != null
                ? visualRoot.forward : FacingDirection;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = Vector3.forward;
            forward.Normalize();

            if (visualRoot == null ||
                (style != PrototypeKickStyle.InsideFootPass &&
                 style != PrototypeKickStyle.OutsideFootTouch &&
                 style != PrototypeKickStyle.OutsideFootPass))
                return forward;

            Vector3 contactSide = foot == PrototypeFootSide.Left
                ? visualRoot.right : -visualRoot.right;
            contactSide.y = 0f;
            contactSide.Normalize();
            bool outsideContact = style == PrototypeKickStyle.OutsideFootTouch ||
                style == PrototypeKickStyle.OutsideFootPass;
            if (outsideContact)
                contactSide = -contactSide;
            float contactBlend = outsideContact
                ? OutsideFootContactBlend : InsideFootContactBlend;
            return (forward * (1f - contactBlend) +
                contactSide * contactBlend).normalized;
        }

        private Vector3 KickSurfaceOffset(
            PrototypeFootSide foot, PrototypeKickStyle style, float visualScale)
        {
            Vector3 forward = visualRoot != null
                ? visualRoot.forward : FacingDirection;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = Vector3.forward;
            forward.Normalize();

            if (visualRoot == null ||
                (style != PrototypeKickStyle.InsideFootPass &&
                 style != PrototypeKickStyle.OutsideFootTouch &&
                 style != PrototypeKickStyle.OutsideFootPass))
                return forward * (KickToeForwardOffset * visualScale);

            Vector3 contactSide = foot == PrototypeFootSide.Left
                ? visualRoot.right : -visualRoot.right;
            contactSide.y = 0f;
            contactSide.Normalize();
            if (style == PrototypeKickStyle.OutsideFootTouch ||
                style == PrototypeKickStyle.OutsideFootPass)
                contactSide = -contactSide;
            return forward * (KickToeForwardOffset * visualScale * 0.46f) +
                contactSide * (KickToeForwardOffset * visualScale * 0.40f);
        }

        public Vector3 GetKickBallContactPosition(
            PrototypeFootSide foot, PrototypeKickStyle style)
        {
            Transform ankle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            if (ankle == null)
                return transform.position + FacingDirection * 0.55f +
                    Vector3.up * 0.11f;

            float visualScale = Mathf.Max(0.65f,
                visualRoot != null ? visualRoot.lossyScale.x : 1f);
            return ankle.position +
                KickSurfaceOffset(foot, style, visualScale) +
                Vector3.up * (KickToeVerticalOffset * visualScale);
        }

        public Vector3 GetReceiveBallContactPosition(PrototypeFootSide foot)
        {
            return GetKickBallContactPosition(
                foot, PrototypeKickStyle.InsideFootPass);
        }

        public Vector3 GetReceiveSurfaceContactPosition(
            PrototypeReceiveSurface surface, PrototypeFootSide foot)
        {
            if (surface == PrototypeReceiveSurface.InsideFoot)
                return GetKickBallContactPosition(
                    foot, PrototypeKickStyle.InsideFootPass);
            if (surface == PrototypeReceiveSurface.OutsideFoot)
                return GetKickBallContactPosition(
                    foot, PrototypeKickStyle.OutsideFootTouch);
            if (surface == PrototypeReceiveSurface.Head && headPivot != null)
                return headPivot.position;

            Vector3 forward = FacingDirection;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = IsHome ? Vector3.forward : Vector3.back;
            forward.Normalize();

            float scale = Mathf.Max(0.65f,
                visualRoot != null ? visualRoot.lossyScale.y : 1f);
            float height = surface == PrototypeReceiveSurface.Thigh
                ? 0.84f
                : surface == PrototypeReceiveSurface.Chest ? 1.23f : 1.73f;
            float forwardOffset = surface == PrototypeReceiveSurface.Head
                ? 0.035f : 0.11f;
            return transform.position +
                Vector3.up * (height * scale) +
                forward * (forwardOffset * scale);
        }

        public Vector3 GetProjectedGroundReceiveContactPosition(
            Vector3 rootTarget, Vector3 desiredFacing, PrototypeFootSide foot)
        {
            Transform hip = foot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform knee = foot == PrototypeFootSide.Left
                ? leftKneePivot : rightKneePivot;
            Transform ankle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;

            Vector3 forward = desiredFacing;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = FacingDirection;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = IsHome ? Vector3.forward : Vector3.back;
            forward.Normalize();
            Vector3 right = Vector3.Cross(Vector3.up, forward).normalized;

            if (hip == null || knee == null || ankle == null)
                return rootTarget + forward * 0.14f +
                    right * (foot == PrototypeFootSide.Right ? 0.04f : -0.04f);

            // Imported Humanoid pivots have different parents, so their local
            // positions cannot be added. Use the neutral ankle point captured in
            // visual-root space before gait or contact animation begins.
            Vector3 neutralAnkleLocal = GetNeutralAnkleLocalPosition(foot);
            Vector3 contactSideLocal = foot == PrototypeFootSide.Left
                ? Vector3.right : Vector3.left;
            Vector3 surfaceOffsetLocal =
                Vector3.forward * (KickToeForwardOffset * 0.46f) +
                contactSideLocal * (KickToeForwardOffset * 0.40f);
            float visualScale = Mathf.Max(0.65f,
                visualRoot != null ? visualRoot.lossyScale.x : 1f);
            Vector3 localContactOffset = (
                neutralAnkleLocal + surfaceOffsetLocal +
                Vector3.up * KickToeVerticalOffset) * visualScale;

            return rootTarget +
                right * localContactOffset.x +
                Vector3.up * localContactOffset.y +
                forward * localContactOffset.z;
        }

        public PrototypeFootSide SelectReceiveFoot(
            PrototypeReceiveSurface surface, Vector3 ballWorldPosition)
        {
            if (surface != PrototypeReceiveSurface.InsideFoot &&
                surface != PrototypeReceiveSurface.OutsideFoot)
                return preferredFoot;

            Vector3 leftContact = GetReceiveSurfaceContactPosition(
                surface, PrototypeFootSide.Left);
            Vector3 rightContact = GetReceiveSurfaceContactPosition(
                surface, PrototypeFootSide.Right);
            float leftDistance = Vector3.Distance(ballWorldPosition, leftContact);
            float rightDistance = Vector3.Distance(ballWorldPosition, rightContact);

            // Use the nearest actual receiving surface. Only use the preferred
            // foot to break a near-perfect tie, never to override a closer boot.
            if (Mathf.Abs(leftDistance - rightDistance) <= 0.025f)
                return preferredFoot;
            return leftDistance < rightDistance
                ? PrototypeFootSide.Left : PrototypeFootSide.Right;
        }

        public PrototypeReceiveSurface SelectGroundReceiveSurface(
            Vector3 ballWorldPosition, out PrototypeFootSide selectedFoot)
        {
            selectedFoot = preferredFoot;
            PrototypeReceiveSurface bestSurface = PrototypeReceiveSurface.InsideFoot;
            float bestScore = float.MaxValue;

            // Ground receptions can use the inside or outside of either boot.
            // Choose one physical contact point once and reuse it for both range
            // nomination and the actual first-touch animation/impulse.
            for (int surfaceIndex = 0; surfaceIndex < 2; surfaceIndex++)
            {
                PrototypeReceiveSurface surface = surfaceIndex == 0
                    ? PrototypeReceiveSurface.InsideFoot
                    : PrototypeReceiveSurface.OutsideFoot;
                for (int footIndex = 0; footIndex < 2; footIndex++)
                {
                    PrototypeFootSide foot = footIndex == 0
                        ? PrototypeFootSide.Left : PrototypeFootSide.Right;
                    Vector3 contact = GetReceiveSurfaceContactPosition(surface, foot);
                    float distance = Vector3.Distance(ballWorldPosition, contact);
                    float preferredFootTieBreak = foot == preferredFoot ? 0f : 0.012f;
                    float score = distance + preferredFootTieBreak;
                    if (score < bestScore)
                    {
                        bestScore = score;
                        bestSurface = surface;
                        selectedFoot = foot;
                    }
                }
            }

            return bestSurface;
        }

        public Vector3 GetFootBallContactPosition(PrototypeFootSide foot)
        {
            Transform ankle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            if (ankle == null)
                return transform.position + FacingDirection * 0.55f + Vector3.up * 0.11f;

            float visualScale = Mathf.Max(0.65f,
                visualRoot != null ? visualRoot.lossyScale.x : 1f);
            Vector3 forward = visualRoot != null ? visualRoot.forward : FacingDirection;
            return ankle.position +
                forward * (KickToeForwardOffset * visualScale) +
                Vector3.up * (KickToeVerticalOffset * visualScale);
        }

        public bool BeginKick(
            PrototypeFootSide foot, Vector3 ballWorldPosition,
            float duration, float contactFraction, float strikePower,
            PrototypeKickStyle style = PrototypeKickStyle.DrivenInstep)
        {
            if (visualRoot == null || leftLegPivot == null || rightLegPivot == null ||
                leftKneePivot == null || rightKneePivot == null ||
                leftAnklePivot == null || rightAnklePivot == null)
                return false;

            CancelDribbleTouch();
            if (!IsKickContactReachable(foot, ballWorldPosition, style))
            {
                Debug.LogWarning(
                    "[TF3D][KICK] Rejected unreachable " + style + " contact for " +
                    foot + " foot; ankle reach=" +
                    KickContactTargetReach(foot, ballWorldPosition, style).ToString("0.000") +
                    "m, allowed=" +
                    (KickMaximumLegReach - 0.015f).ToString("0.000") + "m.");
                return false;
            }
            activeKickFoot = foot;
            activeKickStyle = style;
            kickDuration = Mathf.Clamp(duration, 0.40f, 1.25f);
            kickContactFraction = Mathf.Clamp(contactFraction, 0.38f, 0.72f);
            kickStrikePower = Mathf.Clamp01(strikePower);
            kickElapsed = -EstimateKickAlignmentDelay(facingDirection);
            kickContactTriggered = false;
            kickActive = true;
            kickBallWorldPosition = ballWorldPosition;
            kickLastRootPosition = physicsBody != null
                ? physicsBody.position : transform.position;

            Transform swingHip = foot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform swingAnkle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            Transform supportAnkle = foot == PrototypeFootSide.Left
                ? rightAnklePivot : leftAnklePivot;

            kickRestSwingAnkleLocal =
                WorldPointToLegLocalOffset(swingHip, swingAnkle.position);

            // Keep the support boot planted during the body-alignment phase.
            // Its beside-the-ball target is calculated only after the torso has
            // completed its natural turn, then eased into place by the kick timeline.
            kickSupportFootStartWorld = supportAnkle.position;
            kickSupportFootStartWorld.y = physicsBody != null
                ? physicsBody.position.y + 0.035f
                : transform.position.y + 0.035f;
            kickSupportFootWorld = kickSupportFootStartWorld;
            kickSupportPlantInitialized = false;
            kickPreviousToeWorldPosition =
                GetKickBallContactPosition(foot, style);
            kickHasPreviousToePosition = true;
            kickPeakToeSpeed = 0f;

            kickContactPositionError = 0f;
            kickSupportFootError = 0f;
            leftFootPlanted = false;
            rightFootPlanted = false;
            leftPreviousFootPhase = -1f;
            rightPreviousFootPhase = -1f;
            return true;
        }

        public bool IsDribbleTouchActive
        {
            get { return dribbleTouchAnimationActive; }
        }

        public bool DribbleTouchFailed
        {
            get { return dribbleTouchFailed; }
        }

        public bool BeginDribbleTouch(
            PrototypeFootSide foot, PrototypeKickStyle style,
            Vector3 ballWorldPosition, Vector3 touchDirection,
            float quality, float duration)
        {
            if (visualRoot == null || leftLegPivot == null || rightLegPivot == null ||
                leftKneePivot == null || rightKneePivot == null ||
                leftAnklePivot == null || rightAnklePivot == null ||
                kickActive || challengeAnimationActive || aerialAnimationActive ||
                controlledFallActive || goalkeeperDiveActive ||
                goalCelebrationActive || firstTouchAnimationActive)
                return false;

            Transform swingHip = foot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform swingAnkle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            if (!IsDribbleContactReachable(
                foot, ballWorldPosition, style))
                return false;

            float leftPhase = Mathf.Repeat(gaitCycleProgress, 1f);
            float rightPhase = Mathf.Repeat(leftPhase + 0.5f, 1f);
            bool selectedFootCanSwing = foot == PrototypeFootSide.Left
                ? !leftFootPlanted && leftPhase >= gaitStanceFraction
                : !rightFootPlanted && rightPhase >= gaitStanceFraction;
            if (movementVelocity.magnitude > 0.55f && !selectedFootCanSwing)
                return false;

            // BeginDribbleTouch is requested in the controller Update before
            // this agent's Update. Skip that frame's already-elapsed delta so the
            // IK contact clock stays aligned with pendingDribbleContactAt.
            dribbleTouchElapsed = -Time.deltaTime;
            activeDribbleTouchFoot = foot;
            activeDribbleTouchStyle = style;
            dribbleTouchDuration = Mathf.Clamp(duration, 0.16f, 0.38f);
            dribbleTouchContactFraction = Mathf.Lerp(0.70f, 0.60f,
                Mathf.Clamp01(quality));
            dribbleTouchQuality = Mathf.Clamp01(quality);
            dribbleTouchBallWorldPosition = ballWorldPosition;
            dribbleTouchLiveBallWorldPosition = ballWorldPosition;
            dribbleTouchDesiredDirection = touchDirection.sqrMagnitude > 0.001f
                ? touchDirection.normalized : FacingDirection;
            dribbleTouchContactPoint = Vector3.zero;
            dribbleTouchContactNormal = Vector3.zero;
            dribbleTouchContactTriggered = false;
            dribbleTouchContactConsumed = false;
            dribbleTouchFailed = false;
            dribbleTouchAnimationActive = true;
            dribbleTouchRestAnkleLocal =
                WorldPointToLegLocalOffset(swingHip, swingAnkle.position);

            Transform supportHip = foot == PrototypeFootSide.Left
                ? rightLegPivot : leftLegPivot;
            Transform supportAnkle = foot == PrototypeFootSide.Left
                ? rightAnklePivot : leftAnklePivot;
            float supportPhase = foot == PrototypeFootSide.Left
                ? rightPhase : leftPhase;
            dribbleTouchSupportLocked = supportPhase < gaitStanceFraction &&
                supportHip != null && supportAnkle != null;
            if (dribbleTouchSupportLocked)
            {
                bool supportAlreadyPlanted = foot == PrototypeFootSide.Left
                    ? rightFootPlanted : leftFootPlanted;
                dribbleTouchSupportFootWorld = supportAlreadyPlanted
                    ? (foot == PrototypeFootSide.Left
                        ? rightFootPlantWorld : leftFootPlantWorld)
                    : supportAnkle.position;
                if (!supportAlreadyPlanted)
                {
                    dribbleTouchSupportFootWorld.y = physicsBody != null
                        ? physicsBody.position.y + footAnkleGroundOffset
                        : transform.position.y + footAnkleGroundOffset;
                }
                Vector3 supportTargetLocal =
                    WorldPointToLegLocalOffset(
                        supportHip, dribbleTouchSupportFootWorld);
                PrototypeFootSide supportFoot = foot == PrototypeFootSide.Left
                    ? PrototypeFootSide.Right : PrototypeFootSide.Left;
                dribbleTouchSupportLocked =
                    supportTargetLocal.magnitude <=
                    GetLegMaximumReachLocal(supportFoot) * 0.94f;
                if (dribbleTouchSupportLocked)
                {
                    if (foot == PrototypeFootSide.Left)
                    {
                        rightFootPlanted = true;
                        rightFootPlantWorld = dribbleTouchSupportFootWorld;
                        rightPreviousFootPhase = supportPhase;
                    }
                    else
                    {
                        leftFootPlanted = true;
                        leftFootPlantWorld = dribbleTouchSupportFootWorld;
                        leftPreviousFootPhase = supportPhase;
                    }
                }
            }

            if (foot == PrototypeFootSide.Left)
            {
                leftFootPlanted = false;
                leftPreviousFootPhase = -1f;
            }
            else
            {
                rightFootPlanted = false;
                rightPreviousFootPhase = -1f;
            }

            // The touch direction controls the boot/ball impulse only. Keep the
            // torso's independent face-up heading; overwriting it here makes every
            // lateral dribble touch turn the whole player toward the ball's exit lane.
            turnPivotPending = false;
            turnPivotPredictedFootPending = false;
            turnPivotActive = false;
            turnFacingLock = false;
            return true;
        }

        public void UpdateDribbleTouchBallTarget(
            Vector3 predictedBallWorldPosition, Vector3 liveBallWorldPosition)
        {
            if (dribbleTouchAnimationActive)
            {
                dribbleTouchBallWorldPosition = predictedBallWorldPosition;
                dribbleTouchLiveBallWorldPosition = liveBallWorldPosition;
            }
        }

        public bool TryConsumeDribbleTouchContact(
            out Vector3 actualBootContact, out Vector3 contactNormal)
        {
            actualBootContact = dribbleTouchContactPoint;
            contactNormal = dribbleTouchContactNormal;
            if (!dribbleTouchContactTriggered || dribbleTouchContactConsumed)
                return false;

            dribbleTouchContactConsumed = true;
            return true;
        }

        public void CancelDribbleTouch()
        {
            dribbleTouchAnimationActive = false;
            dribbleTouchContactTriggered = false;
            dribbleTouchContactConsumed = false;
            dribbleTouchFailed = false;
            dribbleTouchSupportLocked = false;
        }

        public void CancelKick()
        {
            kickActive = false;
            kickContactTriggered = false;
            kickSupportPlantInitialized = false;
            leftFootPlanted = false;
            rightFootPlanted = false;
            leftPreviousFootPhase = -1f;
            rightPreviousFootPhase = -1f;
        }

        public void ConfigureLimbAnimation(Transform leftLeg, Transform rightLeg,
            Transform leftKnee, Transform rightKnee,
            Transform leftAnkle, Transform rightAnkle,
            Transform leftArm, Transform rightArm, Transform upperBody,
            Transform head = null)
        {
            leftLegPivot = leftLeg;
            rightLegPivot = rightLeg;
            leftKneePivot = leftKnee;
            rightKneePivot = rightKnee;
            leftAnklePivot = leftAnkle;
            rightAnklePivot = rightAnkle;
            leftArmPivot = leftArm;
            rightArmPivot = rightArm;
            leftElbowPivot = leftArm != null ? leftArm.Find("Left Elbow Pivot") : null;
            rightElbowPivot = rightArm != null ? rightArm.Find("Right Elbow Pivot") : null;
            leftHandPivot = leftElbowPivot != null
                ? leftElbowPivot.Find("Left Hand") : null;
            rightHandPivot = rightElbowPivot != null
                ? rightElbowPivot.Find("Right Hand") : null;
            bodyLeanPivot = upperBody;
            headPivot = head;
            CaptureBodyLeanRestPose();
            CaptureNeutralFootPose();
        }

        // Snapshot for the on-screen diagnostic line: dominant blend clip,
        // current joint angles, and the same angles sampled from the pure
        // Animator pose (before this frame's post-animation writes).
        // Angles are interior joint angles in degrees (180 = straight joint);
        // spine lean is hips-to-chest tilt from vertical; shoulder abduction
        // is the angle between the upper arm and the shoulder-to-hips line.
        // Missing bones report -1 (shown "--"). Read-only: never writes pose.
        public struct PoseDiagnosticData
        {
            public string Clip;
            public float ElbowLeft;
            public float ElbowRight;
            public float KneeLeft;
            public float KneeRight;
            public float SpineLean;
            public float AbductionLeft;
            public float AbductionRight;
            public float SourceElbowLeft;
            public float SourceElbowRight;
            public float SourceKneeLeft;
            public float SourceKneeRight;
            public float SourceSpineLean;
            public float SourceAbductionLeft;
            public float SourceAbductionRight;
        }

        public bool TryGetPoseDiagnostic(out PoseDiagnosticData data)
        {
            data = default(PoseDiagnosticData);
            data.Clip = "--";
            data.ElbowLeft = data.ElbowRight = -1f;
            data.KneeLeft = data.KneeRight = -1f;
            data.SpineLean = data.AbductionLeft = data.AbductionRight = -1f;
            data.SourceElbowLeft = sourceElbowLeft;
            data.SourceElbowRight = sourceElbowRight;
            data.SourceKneeLeft = sourceKneeLeft;
            data.SourceKneeRight = sourceKneeRight;
            data.SourceSpineLean = sourceSpineLean;
            data.SourceAbductionLeft = sourceAbductionLeft;
            data.SourceAbductionRight = sourceAbductionRight;
            if (locomotionAnimator == null)
                return false;

            AnimatorClipInfo[] clipInfos =
                locomotionAnimator.GetCurrentAnimatorClipInfo(0);
            float bestWeight = -1f;
            for (int i = 0; i < clipInfos.Length; i++)
            {
                if (clipInfos[i].weight > bestWeight && clipInfos[i].clip != null)
                {
                    bestWeight = clipInfos[i].weight;
                    data.Clip = clipInfos[i].clip.name;
                }
            }

            SamplePoseMetrics(out data.ElbowLeft, out data.ElbowRight,
                out data.KneeLeft, out data.KneeRight, out data.SpineLean,
                out data.AbductionLeft, out data.AbductionRight);
            return true;
        }

        private void SampleSourcePoseDiagnostic()
        {
            if (locomotionAnimator == null ||
                Time.unscaledTime < nextSourcePoseSampleTime)
                return;
            nextSourcePoseSampleTime = Time.unscaledTime + 1f;
            SamplePoseMetrics(out sourceElbowLeft, out sourceElbowRight,
                out sourceKneeLeft, out sourceKneeRight, out sourceSpineLean,
                out sourceAbductionLeft, out sourceAbductionRight);
        }

        private void SamplePoseMetrics(out float elbowLeft, out float elbowRight,
            out float kneeLeft, out float kneeRight, out float spineLean,
            out float abductionLeft, out float abductionRight)
        {
            elbowLeft = JointInteriorAngle(HumanBodyBones.LeftUpperArm,
                HumanBodyBones.LeftLowerArm, HumanBodyBones.LeftHand);
            elbowRight = JointInteriorAngle(HumanBodyBones.RightUpperArm,
                HumanBodyBones.RightLowerArm, HumanBodyBones.RightHand);
            kneeLeft = JointInteriorAngle(HumanBodyBones.LeftUpperLeg,
                HumanBodyBones.LeftLowerLeg, HumanBodyBones.LeftFoot);
            kneeRight = JointInteriorAngle(HumanBodyBones.RightUpperLeg,
                HumanBodyBones.RightLowerLeg, HumanBodyBones.RightFoot);
            spineLean = SpineLeanAngle();
            abductionLeft = ShoulderAbductionAngle(true);
            abductionRight = ShoulderAbductionAngle(false);
        }

        private float JointInteriorAngle(HumanBodyBones proximalBone,
            HumanBodyBones jointBone, HumanBodyBones distalBone)
        {
            Transform proximal = locomotionAnimator.GetBoneTransform(proximalBone);
            Transform joint = locomotionAnimator.GetBoneTransform(jointBone);
            Transform distal = locomotionAnimator.GetBoneTransform(distalBone);
            if (proximal == null || joint == null || distal == null)
                return -1f;
            return Vector3.Angle(proximal.position - joint.position,
                distal.position - joint.position);
        }

        private float SpineLeanAngle()
        {
            Transform hips = locomotionAnimator.GetBoneTransform(HumanBodyBones.Hips);
            Transform chest = bodyLeanAnimatedBone;
            if (chest == null)
                chest = locomotionAnimator.GetBoneTransform(HumanBodyBones.UpperChest);
            if (hips == null || chest == null)
                return -1f;
            Vector3 spine = chest.position - hips.position;
            return spine.sqrMagnitude > 0.0001f
                ? Vector3.Angle(Vector3.up, spine)
                : -1f;
        }

        private float ShoulderAbductionAngle(bool leftSide)
        {
            Transform shoulder = locomotionAnimator.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftUpperArm : HumanBodyBones.RightUpperArm);
            Transform elbow = locomotionAnimator.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftLowerArm : HumanBodyBones.RightLowerArm);
            Transform hips = locomotionAnimator.GetBoneTransform(HumanBodyBones.Hips);
            if (shoulder == null || elbow == null || hips == null)
                return -1f;
            return Vector3.Angle(elbow.position - shoulder.position,
                hips.position - shoulder.position);
        }

        public void ConfigureHybridLocomotion(Animator animator)
        {
            locomotionAnimator = animator;
            hybridLocomotionEnabled = locomotionAnimator != null &&
                locomotionAnimator.avatar != null &&
                locomotionAnimator.avatar.isHuman &&
                locomotionAnimator.runtimeAnimatorController != null;

            turnPivotPending = false;
            turnPivotPredictedFootPending = false;
            turnPivotActive = false;
            turnFacingLock = false;
            leftFootPlanted = false;
            rightFootPlanted = false;
            leftPreviousFootPhase = -1f;
            rightPreviousFootPhase = -1f;

            if (locomotionAnimator != null)
            {
                locomotionAnimator.applyRootMotion = false;
                locomotionAnimator.enabled = hybridLocomotionEnabled;
                hasDirectionalBlend = false;
                if (hybridLocomotionEnabled)
                {
                    locomotionAnimator.SetFloat(MoveSpeedParameter, 0f);
                    // The reference playable controller blends locomotion from
                    // body-local velocity (MoveX/MoveZ); the stock controllers
                    // only expose MoveSpeed, so detection is by parameter name.
                    AnimatorControllerParameter[] parameters =
                        locomotionAnimator.parameters;
                    bool foundX = false;
                    bool foundZ = false;
                    for (int i = 0; i < parameters.Length; i++)
                    {
                        if (parameters[i].name == "MoveX") foundX = true;
                        else if (parameters[i].name == "MoveZ") foundZ = true;
                    }
                    hasDirectionalBlend = foundX && foundZ;
                    if (hasDirectionalBlend)
                    {
                        locomotionAnimator.SetFloat(MoveXParameter, 0f);
                        locomotionAnimator.SetFloat(MoveZParameter, 0f);
                    }
                }
            }

            Debug.Log("[TF3D][ANIMATION] Hybrid Humanoid locomotion " +
                (hybridLocomotionEnabled ? "enabled" : "unavailable; procedural fallback retained") +
                "; post-Animator two-bone gait IK enabled; Animator root motion remains disabled.");
        }

        public void ConfigureHumanoidLimbAnimation(
            Transform leftLeg, Transform rightLeg,
            Transform leftKnee, Transform rightKnee,
            Transform leftAnkle, Transform rightAnkle,
            Transform leftArm, Transform rightArm,
            Transform leftElbow, Transform rightElbow,
            Transform leftHand, Transform rightHand,
            Transform upperBody, Transform head)
        {
            leftLegPivot = leftLeg;
            rightLegPivot = rightLeg;
            leftKneePivot = leftKnee;
            rightKneePivot = rightKnee;
            leftAnklePivot = leftAnkle;
            rightAnklePivot = rightAnkle;
            leftArmPivot = leftArm;
            rightArmPivot = rightArm;
            leftElbowPivot = leftElbow;
            rightElbowPivot = rightElbow;
            leftHandPivot = leftHand;
            rightHandPivot = rightHand;
            bodyLeanPivot = upperBody;
            headPivot = head;
            footAnkleGroundOffset = HumanoidBootAnkleGroundOffset;
            CaptureBodyLeanRestPose();
            CaptureNeutralFootPose();
            if (!HasCompleteMovementRig)
                throw new System.InvalidOperationException(
                    "Imported Humanoid model did not provide the complete football movement rig.");
        }

        private void CaptureNeutralFootPose()
        {
            if (visualRoot == null ||
                leftAnklePivot == null || rightAnklePivot == null)
                return;

            leftNeutralAnkleLocalPosition =
                visualRoot.InverseTransformPoint(leftAnklePivot.position);
            rightNeutralAnkleLocalPosition =
                visualRoot.InverseTransformPoint(rightAnklePivot.position);
            leftNeutralAnkleLocalRotation =
                Quaternion.Inverse(visualRoot.rotation) * leftAnklePivot.rotation;
            rightNeutralAnkleLocalRotation =
                Quaternion.Inverse(visualRoot.rotation) * rightAnklePivot.rotation;
            neutralFootPoseCaptured = true;
        }

        // IK vectors are visual-root-space offsets from the actual hip joint.
        // This supports both flat procedural rigs and nested imported Humanoid bones.
        private Vector3 WorldPointToLegLocalOffset(
            Transform joint, Vector3 worldPoint)
        {
            if (visualRoot == null || joint == null)
                return Vector3.zero;
            return visualRoot.InverseTransformVector(worldPoint - joint.position);
        }

        private Vector3 LegLocalOffsetToWorldPoint(
            Transform joint, Vector3 localOffset)
        {
            if (visualRoot == null || joint == null)
                return transform.position;
            return joint.position + visualRoot.TransformVector(localOffset);
        }

        private bool TryGetLegReachMetrics(
            PrototypeFootSide foot, out float upperLength, out float lowerLength)
        {
            Transform hip = foot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform knee = foot == PrototypeFootSide.Left
                ? leftKneePivot : rightKneePivot;
            Transform ankle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;

            upperLength = 0f;
            lowerLength = 0f;
            if (visualRoot == null || hip == null || knee == null || ankle == null)
                return false;

            upperLength = visualRoot.InverseTransformVector(
                knee.position - hip.position).magnitude;
            lowerLength = visualRoot.InverseTransformVector(
                ankle.position - knee.position).magnitude;
            return upperLength > 0.02f && lowerLength > 0.02f;
        }

        private float GetLegMaximumReachLocal(PrototypeFootSide foot)
        {
            float upperLength, lowerLength;
            return TryGetLegReachMetrics(foot, out upperLength, out lowerLength)
                ? upperLength + lowerLength
                : KickMaximumLegReach;
        }

        private float GetLegMinimumReachLocal(PrototypeFootSide foot)
        {
            float upperLength, lowerLength;
            return TryGetLegReachMetrics(foot, out upperLength, out lowerLength)
                ? Mathf.Abs(upperLength - lowerLength) + 0.025f
                : Mathf.Abs(UpperLegLength - LowerLegLength) + 0.025f;
        }

        private Vector3 GetNeutralAnkleLocalPosition(PrototypeFootSide foot)
        {
            if (neutralFootPoseCaptured)
                return foot == PrototypeFootSide.Left
                    ? leftNeutralAnkleLocalPosition : rightNeutralAnkleLocalPosition;

            Transform ankle = foot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            return visualRoot != null && ankle != null
                ? visualRoot.InverseTransformPoint(ankle.position)
                : Vector3.zero;
        }

        private Quaternion GetNeutralAnkleLocalRotation(PrototypeFootSide foot)
        {
            if (neutralFootPoseCaptured)
                return foot == PrototypeFootSide.Left
                    ? leftNeutralAnkleLocalRotation : rightNeutralAnkleLocalRotation;
            return Quaternion.identity;
        }

        private void CaptureBodyLeanRestPose()
        {
            if (bodyLeanPivot == null) return;
            bodyLeanRestLocalPosition = bodyLeanPivot.localPosition;
            bodyLeanRestLocalRotation = bodyLeanPivot.localRotation;
            bodyLeanRestPoseCaptured = true;
        }

        private Transform ResolveBodyLeanAnimatedBone()
        {
            if (bodyLeanAnimatedBone != null) return bodyLeanAnimatedBone;
            if (locomotionAnimator == null) return null;
            Transform upperChest =
                locomotionAnimator.GetBoneTransform(HumanBodyBones.UpperChest);
            if (upperChest == null)
                upperChest = locomotionAnimator.GetBoneTransform(HumanBodyBones.Chest);
            if (upperChest == null)
                upperChest = locomotionAnimator.GetBoneTransform(HumanBodyBones.Spine);
            bodyLeanAnimatedBone = upperChest;
            return bodyLeanAnimatedBone;
        }

        private bool CacheBodyLeanAnimatedPose()
        {
            if (bodyLeanAnimatedPoseFrame == Time.frameCount)
                return bodyLeanAnimatedBone != null;
            Transform animatedBone = ResolveBodyLeanAnimatedBone();
            if (animatedBone == null) return false;
            bodyLeanAnimatedLocalPosition = animatedBone.localPosition;
            bodyLeanAnimatedLocalRotation = animatedBone.localRotation;
            bodyLeanAnimatedPoseFrame = Time.frameCount;
            return true;
        }

        private void SetBodyLeanLocalPosition(Vector3 legacyPosition)
        {
            // HUD pose-inspection switch: body lean off keeps the pure
            // Animator torso (hybrid layering is transient per frame).
            if (!BodyLeanEnabled || !PostAnimatorEnabled) return;
            if (bodyLeanPivot == null) return;
            if (!bodyLeanRestPoseCaptured) CaptureBodyLeanRestPose();
            Vector3 legacyRestPosition = new Vector3(0f, 0.82f, 0f);
            if (hybridLocomotionEnabled && CacheBodyLeanAnimatedPose())
            {
                bodyLeanAnimatedBone.localPosition =
                    bodyLeanAnimatedLocalPosition +
                    (legacyPosition - legacyRestPosition);
                return;
            }
            bodyLeanPivot.localPosition = bodyLeanRestLocalPosition +
                (legacyPosition - legacyRestPosition);
        }

        private void SetBodyLeanLocalRotation(Quaternion legacyRotation)
        {
            if (!BodyLeanEnabled || !PostAnimatorEnabled) return;
            if (bodyLeanPivot == null) return;
            if (!bodyLeanRestPoseCaptured) CaptureBodyLeanRestPose();
            if (hybridLocomotionEnabled && CacheBodyLeanAnimatedPose())
            {
                bodyLeanHybridLegacyRotation = legacyRotation;
                bodyLeanAnimatedBone.localRotation =
                    bodyLeanAnimatedLocalRotation * legacyRotation;
                return;
            }
            bodyLeanPivot.localRotation = bodyLeanRestLocalRotation * legacyRotation;
        }

        // RUN FIX: pose cleanup layered on top of the Animator while running.
        // Shoulders: only the lateral (sideways) component of each upper-arm
        // direction is scaled toward the torso, so the fore-aft swing plane
        // and the elbow flex stay exactly as animated. Torso: the whole spine
        // chain is rotated about the hips pivot back toward a speed-ramped
        // lean target (jog ~8 deg, sprint ~15 deg). The correction amount
        // blends in smoothly with normalized speed, so the standing/walking
        // pose is untouched. Runs last in LateUpdateInternal, after the
        // hybrid lean and leg IK writes, and measures the resulting pose.
        private void ApplyRunFix(float normalizedSpeed, float deltaTime)
        {
            if (!RunFixEnabled || !PostAnimatorEnabled)
                return;
            if (!hybridLocomotionEnabled || locomotionAnimator == null)
                return;
            if (kickActive || controlledFallActive || goalkeeperDiveActive ||
                throwInPoseActive)
                return;

            float targetAmount = Mathf.SmoothStep(0.35f, 0.65f, normalizedSpeed);
            runFixSmoothAmount = Mathf.MoveTowards(runFixSmoothAmount,
                targetAmount, Mathf.Max(0f, deltaTime) * 3f);
            float amount = runFixSmoothAmount;
            if (amount <= 0.001f)
                return;

            Transform hips = locomotionAnimator.GetBoneTransform(
                HumanBodyBones.Hips);
            Transform chest = bodyLeanAnimatedBone;
            if (chest == null)
                chest = locomotionAnimator.GetBoneTransform(
                    HumanBodyBones.UpperChest);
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

            // Torso lean reduction about the hips pivot.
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
                    locomotionAnimator.GetBoneTransform(HumanBodyBones.Spine),
                    locomotionAnimator.GetBoneTransform(HumanBodyBones.Chest),
                    locomotionAnimator.GetBoneTransform(HumanBodyBones.UpperChest)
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

            ApplyRunFixArm(true, side, amount);
            ApplyRunFixArm(false, side, amount);
        }

        private void ApplyRunFixArm(bool leftSide, Vector3 side, float amount)
        {
            Transform shoulder = locomotionAnimator.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftUpperArm : HumanBodyBones.RightUpperArm);
            Transform elbow = locomotionAnimator.GetBoneTransform(leftSide
                ? HumanBodyBones.LeftLowerArm : HumanBodyBones.RightLowerArm);
            Transform hips = locomotionAnimator.GetBoneTransform(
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

        public void SetTarget(Vector3 target)
        {
            target = ClampPlayablePlayerTarget(target);
            targetPosition = new Vector3(target.x, homePosition.y, target.z);
            hasExplicitFacingDirection = false;
        }

        public Vector3 GetDesiredMovementDirection()
        {
            Vector3 origin = physicsBody != null
                ? physicsBody.position : transform.position;
            Vector3 direction = targetPosition - origin;
            direction.y = 0f;
            if (direction.sqrMagnitude > 0.04f)
                return direction.normalized;

            direction = movementIntentDirection;
            direction.y = 0f;
            if (direction.sqrMagnitude > 0.001f)
                return direction.normalized;
            return FacingDirection;
        }

        public void SetRestartTarget(Vector3 target)
        {
            // Restart takers may approach the touchline/corner arc more closely
            // than normal tactical targets, but still remain inside the physics fence.
            target.x = Mathf.Clamp(target.x,
                -PlayerPhysicsHalfWidth + 0.10f, PlayerPhysicsHalfWidth - 0.10f);
            target.z = Mathf.Clamp(target.z,
                -PlayerPhysicsHalfLength + 0.10f, PlayerPhysicsHalfLength - 0.10f);
            targetPosition = new Vector3(target.x, homePosition.y, target.z);
            hasExplicitFacingDirection = false;
        }

        public void BeginThrowInPose(Vector3 direction, float duration)
        {
            SetTarget(transform.position);
            SetFacingDirection(direction);
            throwInPoseActive = true;
            throwInReleaseTriggered = false;
            throwInReleaseWorldPosition = Vector3.zero;
            throwInPoseStartedAt = Time.time;
            throwInAlignmentDelay = EstimateKickAlignmentDelay(direction);
            throwInPoseDuration = Mathf.Max(0.90f, duration);
        }

        public void CancelThrowInPose()
        {
            throwInPoseActive = false;
            throwInReleaseTriggered = false;
        }

        // Movement and body facing are separate: a player can move laterally
        // while keeping their chest and head oriented toward the ball or goal.
        public void SetFacingDirection(Vector3 direction)
        {
            direction.y = 0f;
            if (direction.sqrMagnitude < 0.001f)
                return;

            facingDirection = direction.normalized;
            hasExplicitFacingDirection = true;
        }

        public void ClearFacingDirection()
        {
            hasExplicitFacingDirection = false;
        }

        public void BeginGoalCelebration(float duration)
        {
            goalCelebrationStartedAt = Time.time;
            goalCelebrationDuration = Mathf.Max(0.25f, duration);
            goalCelebrationActive = true;
        }

        public void BeginGoalkeeperDive(
            float horizontalDirection, float reach, float height, float duration)
        {
            if (visualRoot == null)
                return;

            goalkeeperDiveActive = true;
            if (bodyLeanPivot != null)
            {
                SetBodyLeanLocalRotation(Quaternion.identity);
                SetBodyLeanLocalPosition(new Vector3(0f, 0.82f, 0f));
            }
            goalkeeperDiveStartedAt = Time.time;
            goalkeeperDiveDuration = Mathf.Max(0.25f, duration);
            float worldDiveDirection = Mathf.Clamp(horizontalDirection, -1f, 1f);
            goalkeeperDiveWorldDirection = worldDiveDirection;
            float localDiveDirection = Vector3.Dot(
                visualRoot.InverseTransformDirection(Vector3.right * worldDiveDirection),
                Vector3.right);
            goalkeeperDiveDirection = Mathf.Abs(localDiveDirection) > 0.05f
                ? Mathf.Sign(localDiveDirection) : worldDiveDirection;
            goalkeeperDiveReach = Mathf.Clamp(reach, 0.7f, 2.0f);
            goalkeeperDiveHeight = Mathf.Clamp(height, -0.18f, 0.60f);
            goalkeeperDiveRestPosition = visualRoot.localPosition;
            goalkeeperDiveRestRotation = visualRoot.localRotation;
            if (goalkeeperDiveCollider != null)
            {
                goalkeeperDiveCollider.center = new Vector3(
                    goalkeeperDiveWorldDirection * goalkeeperDiveReach * 0.48f,
                    1.02f + goalkeeperDiveHeight * 0.35f, 0f);
                goalkeeperDiveCollider.size = new Vector3(
                    1.35f + goalkeeperDiveReach * 0.30f, 0.92f, 0.62f);
                goalkeeperDiveCollider.enabled = true;
            }
        }

        private void UpdateGoalkeeperDiveVisual()
        {
            if (!goalkeeperDiveActive || visualRoot == null)
                return;

            float t = Mathf.Clamp01(
                (Time.time - goalkeeperDiveStartedAt) / goalkeeperDiveDuration);
            float launch = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01(t / 0.30f));
            float recover = Mathf.SmoothStep(
                1f, 0f, Mathf.Clamp01((t - 0.62f) / 0.38f));
            float envelope = launch * recover;

            // Rotate around the waist rather than the feet. This keeps the dive
            // looking like a goalkeeper extending sideways, not a player tumbling.
            Quaternion rotation = goalkeeperDiveRestRotation *
                Quaternion.Euler(0f, 0f, -goalkeeperDiveDirection * 66f * envelope);
            Vector3 pivot = new Vector3(0f, 1.02f, 0f);
            Vector3 pivotCompensation = pivot - rotation * pivot;
            Vector3 extension = new Vector3(
                goalkeeperDiveDirection * goalkeeperDiveReach * envelope,
                goalkeeperDiveHeight * envelope,
                0f);

            visualRoot.localRotation = rotation;
            visualRoot.localPosition =
                goalkeeperDiveRestPosition + pivotCompensation + extension;

            if (t >= 1f)
            {
                visualRoot.localRotation = goalkeeperDiveRestRotation;
                visualRoot.localPosition = goalkeeperDiveRestPosition;
                goalkeeperDiveActive = false;
                if (goalkeeperDiveCollider != null)
                    goalkeeperDiveCollider.enabled = false;
            }
        }

        public float GetProjectedHeightPixels(Camera camera)
        {
            if (visualRoot == null || camera == null)
                return -1f;

            Vector3 feetWorld = visualRoot.TransformPoint(new Vector3(0f, 0.02f, 0f));
            Vector3 headWorld = visualRoot.TransformPoint(new Vector3(0f, 2.16f, 0f));
            Vector3 feetScreen = camera.WorldToScreenPoint(feetWorld);
            Vector3 headScreen = camera.WorldToScreenPoint(headWorld);

            if (feetScreen.z <= camera.nearClipPlane ||
                headScreen.z <= camera.nearClipPlane)
                return -1f;

            float displayPixelScale = camera.targetTexture != null
                ? Screen.height / (float)camera.targetTexture.height
                : 1f;
            return Vector2.Distance(
                new Vector2(feetScreen.x, feetScreen.y),
                new Vector2(headScreen.x, headScreen.y)) * displayPixelScale;
        }

        public void BeginChallengeAction(
            PrototypeChallengeType type, Vector3 ballWorldPosition,
            float duration, float contactFraction)
        {
            if (controlledFallActive || goalkeeperDiveActive ||
                goalCelebrationActive || kickActive || aerialAnimationActive)
                return;

            CancelDribbleTouch();
            activeChallengeType = type;
            challengeBallWorldPosition = ballWorldPosition;
            challengeAnimationElapsed = 0f;
            challengeAnimationDuration = Mathf.Clamp(duration, 0.28f, 0.85f);
            challengeContactFraction = Mathf.Clamp(contactFraction, 0.42f, 0.82f);
            challengeContactTriggered = false;
            challengeAnimationActive = true;

            Vector3 localBall = visualRoot != null
                ? visualRoot.InverseTransformPoint(ballWorldPosition)
                : ballWorldPosition - transform.position;
            activeChallengeFoot = localBall.x <= 0f
                ? PrototypeFootSide.Left : PrototypeFootSide.Right;
        }

        public void UpdateChallengeBallTarget(Vector3 ballWorldPosition)
        {
            challengeBallWorldPosition = ballWorldPosition;
        }

        public void CancelChallengeAction()
        {
            challengeAnimationActive = false;
            challengeContactTriggered = false;
        }

        public void BeginAerialAction(
            PrototypeAerialAction action, float jumpHeight,
            float duration, float contactFraction, Vector3 faceDirection)
        {
            if (visualRoot == null || controlledFallActive ||
                goalkeeperDiveActive || goalCelebrationActive ||
                kickActive || challengeAnimationActive)
                return;

            CancelDribbleTouch();
            activeAerialAction = action;
            aerialAnimationElapsed = 0f;
            aerialAnimationDuration = Mathf.Clamp(duration, 0.38f, 0.95f);
            aerialContactFraction = Mathf.Clamp(contactFraction, 0.42f, 0.88f);
            aerialJumpHeight = Mathf.Clamp(jumpHeight, 0.12f, 0.62f);
            aerialContactTriggered = false;
            aerialAnimationActive = true;
            SetFacingDirection(faceDirection);
        }

        public void CancelAerialAction()
        {
            aerialAnimationActive = false;
            aerialContactTriggered = false;
            if (visualRoot != null)
                visualRoot.localPosition = Vector3.zero;
            if (headPivot != null)
                headPivot.localRotation = Quaternion.identity;
        }

        public void MarkInjured(float severity, float recoveryDays)
        {
            injured = true;
            injurySeverity = Mathf.Max(injurySeverity, Mathf.Clamp01(severity));
            injuryRecoveryDays = Mathf.Max(
                injuryRecoveryDays, Mathf.Clamp(recoveryDays, 1f, 42f));
            contactStagger = Mathf.Max(contactStagger, 0.82f);
            Debug.Log("[TF3D][INJURY] " + (IsHome ? "HOME" : "AWAY") +
                " #" + ShirtNumber + " injury severity=" +
                injurySeverity.ToString("0.00") + ", estimated recovery=" +
                injuryRecoveryDays.ToString("0") + " days.");
        }

        private void EvaluateContactInjury(float impactSpeed)
        {
            if (injured || impactSpeed < 5.2f || controlledFallActive)
                return;

            float fatigue = 1f - staminaCondition;
            float risk = Mathf.Clamp01(
                (impactSpeed - 5.2f) * 0.012f + fatigue * 0.12f);
            if (Random.value >= risk)
                return;

            float severity = Mathf.Clamp01(
                0.28f + (impactSpeed - 5.2f) * 0.075f + fatigue * 0.32f);
            float recoveryDays = severity >= 0.72f
                ? Random.Range(14f, 32f)
                : Random.Range(2f, 10f);
            MarkInjured(severity, recoveryDays);
        }

        private void UpdateChallengeAnimation(float deltaTime)
        {
            if (!challengeAnimationActive || visualRoot == null)
                return;

            challengeAnimationElapsed += deltaTime;
            float t = Mathf.Clamp01(
                challengeAnimationElapsed / Mathf.Max(0.01f, challengeAnimationDuration));
            float contactEnvelope = Mathf.Sin(t * Mathf.PI);
            float approach = Mathf.SmoothStep(
                0f, 1f, Mathf.Clamp01(t / Mathf.Max(0.01f, challengeContactFraction)));
            float recovery = 1f - Mathf.SmoothStep(
                0f, 1f, Mathf.Clamp01((t - challengeContactFraction) /
                    Mathf.Max(0.01f, 1f - challengeContactFraction)));
            float envelope = Mathf.Clamp01(Mathf.Max(approach * 0.88f, contactEnvelope * 0.72f)) *
                Mathf.Clamp01(recovery + 0.18f);
            float side = activeChallengeFoot == PrototypeFootSide.Left ? -1f : 1f;
            Transform swingHip = activeChallengeFoot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform swingKnee = activeChallengeFoot == PrototypeFootSide.Left
                ? leftKneePivot : rightKneePivot;
            Transform swingAnkle = activeChallengeFoot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;

            if (activeChallengeType == PrototypeChallengeType.ShotBlock)
            {
                if (bodyLeanPivot != null)
                {
                    SetBodyLeanLocalPosition(new Vector3(0f, 0.82f - 0.07f * envelope, 0f));
                    SetBodyLeanLocalRotation(Quaternion.Euler(
                        -18f * envelope, 0f, side * 4f * envelope));
                }
                if (swingHip != null)
                    swingHip.localRotation = Quaternion.Euler(-28f * envelope, 0f, side * 6f * envelope);
                if (swingKnee != null)
                    swingKnee.localRotation = Quaternion.Euler(-48f * envelope, 0f, 0f);
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(12f * envelope, 0f, -8f * envelope);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(12f * envelope, 0f, 8f * envelope);
            }
            else if (activeChallengeType == PrototypeChallengeType.SlideTackle)
            {
                if (bodyLeanPivot != null)
                {
                    SetBodyLeanLocalPosition(new Vector3(0f, 0.82f - 0.12f * envelope, 0f));
                    SetBodyLeanLocalRotation(Quaternion.Euler(
                        22f * envelope, 0f, -side * 22f * envelope));
                }
                if (swingHip != null)
                    swingHip.localRotation = Quaternion.Euler(-18f * envelope, 0f, side * 16f * envelope);
                if (swingKnee != null)
                    swingKnee.localRotation = Quaternion.Euler(-64f * envelope, 0f, 0f);
                if (swingAnkle != null)
                    swingAnkle.localRotation = Quaternion.Euler(12f * envelope, 0f, 0f);
            }
            else if (activeChallengeType == PrototypeChallengeType.ShoulderDuel)
            {
                if (bodyLeanPivot != null)
                {
                    SetBodyLeanLocalPosition(new Vector3(0f, 0.82f, 0f));
                    SetBodyLeanLocalRotation(Quaternion.Euler(
                        -7f * envelope, 0f, side * 18f * envelope));
                }
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(-12f * envelope, 0f, -54f * envelope);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(12f * envelope, 0f, 54f * envelope);
            }
            else
            {
                if (bodyLeanPivot != null)
                {
                    SetBodyLeanLocalPosition(new Vector3(0f, 0.82f, 0f));
                    SetBodyLeanLocalRotation(Quaternion.Euler(
                        -10f * envelope, 0f, side * 9f * envelope));
                }
                if (swingHip != null)
                    swingHip.localRotation = Quaternion.Euler(-12f * envelope, 0f, side * 7f * envelope);
                if (swingKnee != null)
                    swingKnee.localRotation = Quaternion.Euler(
                        -Mathf.Lerp(22f, 42f, envelope), 0f, 0f);
                if (swingAnkle != null)
                    swingAnkle.localRotation = Quaternion.Euler(
                        activeChallengeType == PrototypeChallengeType.PokeTackle
                            ? 16f * envelope : -8f * envelope, 0f, 0f);
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(-14f * envelope, 0f, -22f * envelope);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(14f * envelope, 0f, 22f * envelope);
            }

            if (activeChallengeType != PrototypeChallengeType.ShoulderDuel &&
                t >= challengeContactFraction - 0.22f &&
                t <= challengeContactFraction + 0.20f &&
                swingHip != null && swingKnee != null && swingAnkle != null)
            {
                float visualScale = Mathf.Max(
                    0.65f, visualRoot.lossyScale.x);
                PrototypeKickStyle challengeKickStyle =
                    activeChallengeType == PrototypeChallengeType.PokeTackle ||
                    activeChallengeType == PrototypeChallengeType.StandingBlock
                        ? PrototypeKickStyle.InsideFootPass
                        : PrototypeKickStyle.DrivenInstep;
                Vector3 contactNormal = KickContactNormal(
                    activeChallengeFoot, challengeKickStyle);
                Vector3 contactSurfaceOffset = KickSurfaceOffset(
                    activeChallengeFoot, challengeKickStyle, visualScale);
                Vector3 ankleContactWorld = challengeBallWorldPosition -
                    contactNormal * KickBallContactRadius -
                    contactSurfaceOffset -
                    Vector3.up * (KickToeVerticalOffset * visualScale);
                Vector3 contactTargetLocal =
                    WorldPointToLegLocalOffset(swingHip, ankleContactWorld);
                Vector3 restTargetLocal = new Vector3(
                    0f, -0.62f, 0f);
                float reachBlend = Mathf.SmoothStep(
                    0f, 1f, Mathf.Clamp01(
                        (t - (challengeContactFraction - 0.22f)) / 0.22f));
                Vector3 ankleTarget = Vector3.Lerp(
                    restTargetLocal, contactTargetLocal, reachBlend);
                float contactPitch = activeChallengeType ==
                    PrototypeChallengeType.PokeTackle ? -15f :
                    activeChallengeType == PrototypeChallengeType.SlideTackle
                        ? -7f : 2f;
                float contactRoll = challengeKickStyle ==
                    PrototypeKickStyle.InsideFootPass
                        ? (activeChallengeFoot == PrototypeFootSide.Left ? -1f : 1f) *
                            16f * envelope
                        : 0f;
                SolveTwoBoneLeg(
                    swingHip, swingKnee, swingAnkle,
                    ankleTarget, contactPitch, contactRoll);
            }

            if (!challengeContactTriggered && t >= challengeContactFraction &&
                activeChallengeType != PrototypeChallengeType.ShoulderDuel)
            {
                PrototypeKickStyle challengeKickStyle =
                    activeChallengeType == PrototypeChallengeType.PokeTackle ||
                    activeChallengeType == PrototypeChallengeType.StandingBlock
                        ? PrototypeKickStyle.InsideFootPass
                        : PrototypeKickStyle.DrivenInstep;
                Vector3 contactNormal = KickContactNormal(
                    activeChallengeFoot, challengeKickStyle);
                Vector3 measuredContact = GetKickBallContactPosition(
                    activeChallengeFoot, challengeKickStyle);
                Vector3 expectedContact = challengeBallWorldPosition -
                    contactNormal * KickBallContactRadius;
                float measuredContactDistance = Vector3.Distance(
                    measuredContact, expectedContact);
                if (measuredContactDistance <= ChallengeToeContactDistance)
                    challengeContactTriggered = true;
            }
            else if (!challengeContactTriggered &&
                t >= challengeContactFraction &&
                activeChallengeType == PrototypeChallengeType.ShoulderDuel)
            {
                challengeContactTriggered = true;
            }

            if (t >= 1f)
            {
                challengeAnimationActive = false;
                challengeContactTriggered = false;
                visualRoot.localPosition = Vector3.zero;
            }
        }

        private void UpdateAerialAnimation(float deltaTime)
        {
            if (!aerialAnimationActive || visualRoot == null)
                return;

            aerialAnimationElapsed += deltaTime;
            float t = Mathf.Clamp01(
                aerialAnimationElapsed / Mathf.Max(0.01f, aerialAnimationDuration));
            float jumpEnvelope = Mathf.Sin(t * Mathf.PI);
            float contactPreparation = Mathf.SmoothStep(0f, 1f,
                Mathf.Clamp01(t / Mathf.Max(0.01f, aerialContactFraction)));
            float leanSign = activeAerialAction == PrototypeAerialAction.HeaderClearance
                ? -1f : 1f;

            visualRoot.localPosition = Vector3.up * (aerialJumpHeight * jumpEnvelope);
            if (bodyLeanPivot != null)
            {
                SetBodyLeanLocalPosition(new Vector3(
                    0f, 0.82f, 0f));
                SetBodyLeanLocalRotation(Quaternion.Euler(
                    Mathf.Lerp(-5f, 15f * leanSign, contactPreparation) * jumpEnvelope,
                    0f, 0f));
            }

            if (headPivot != null)
            {
                // Brace the neck and present the forehead into the flight path.
                // Clearances lean through the ball; flick-ons stay softer.
                float headPitch = activeAerialAction ==
                    PrototypeAerialAction.HeaderClearance ? -12f :
                    activeAerialAction == PrototypeAerialAction.HeaderShot ? -8f :
                    activeAerialAction == PrototypeAerialAction.FlickOn ? 5f : 2f;
                float headYaw = activeAerialAction ==
                    PrototypeAerialAction.FlickOn ? 5f : 0f;
                headPivot.localRotation = Quaternion.Euler(
                    headPitch * contactPreparation * jumpEnvelope,
                    headYaw * contactPreparation * jumpEnvelope, 0f);
            }

            float armLift = 28f * jumpEnvelope;
            if (leftArmPivot != null)
                leftArmPivot.localRotation = Quaternion.Euler(-armLift, 0f, -14f * jumpEnvelope);
            if (rightArmPivot != null)
                rightArmPivot.localRotation = Quaternion.Euler(-armLift, 0f, 14f * jumpEnvelope);
            if (leftKneePivot != null)
                leftKneePivot.localRotation = Quaternion.Euler(-16f * jumpEnvelope, 0f, 0f);
            if (rightKneePivot != null)
                rightKneePivot.localRotation = Quaternion.Euler(-16f * jumpEnvelope, 0f, 0f);

            if (!aerialContactTriggered && t >= aerialContactFraction)
                aerialContactTriggered = true;
            if (t >= 1f)
            {
                aerialAnimationActive = false;
                aerialContactTriggered = false;
                visualRoot.localPosition = Vector3.zero;
                if (headPivot != null)
                    headPivot.localRotation = Quaternion.identity;
            }
        }

        public void ApplyTackleImpact(Vector3 knockDirection, float impactSpeed)
        {
            if (controlledFallActive || goalkeeperDiveActive || goalCelebrationActive)
                return;

            knockDirection.y = 0f;
            if (knockDirection.sqrMagnitude < 0.001f)
                knockDirection = -FacingDirection;
            knockDirection.Normalize();

            float impact = Mathf.Clamp(impactSpeed, 0f, 8f);
            float stagger = Mathf.Clamp01((impact - 1.0f) / 6.5f);
            contactStagger = Mathf.Max(contactStagger, stagger);

            if (physicsBody != null && impact > 0.5f)
            {
                float knockbackSpeed = Mathf.Clamp(
                    (impact - 0.8f) * 0.17f, 0.18f, 1.15f);
                physicsBody.AddForce(
                    knockDirection * (physicsBody.mass * knockbackSpeed),
                    ForceMode.Impulse);
            }

            float fallThreshold = Mathf.Lerp(4.7f, 6.8f,
                (balanceRating * 0.65f + strengthRating * 0.35f) / 100f);
            EvaluateContactInjury(impact);
            if (impact >= fallThreshold)
                BeginControlledFall(-knockDirection * impact, impact);
        }

        private void OnCollisionEnter(Collision collision)
        {
            if (collision == null || physicsBody == null)
                return;

            PrototypeFootballerAgent other =
                collision.collider.GetComponentInParent<PrototypeFootballerAgent>();
            if (other == null || other == this)
                return;

            if (collision.contactCount <= 0)
                return;

            Vector3 collisionNormal = collision.GetContact(0).normal;
            float impactSpeed = Vector3.Project(
                collision.relativeVelocity, collisionNormal).magnitude;
            if (impactSpeed < 1.65f)
                return;

            float rawStagger = Mathf.Clamp01((impactSpeed - 1.65f) / 8.0f);
            float balanceResistance = Mathf.Lerp(1.10f, 0.58f, balanceRating / 100f);
            contactStagger = Mathf.Max(contactStagger,
                Mathf.Clamp01(rawStagger * balanceResistance));

            // A glancing/tangential brush should not produce a fall. Only a
            // substantial normal impact can override balance and take a player down.
            float fallThreshold = Mathf.Lerp(5.25f, 7.35f,
                (balanceRating * 0.65f + strengthRating * 0.35f) / 100f);
            EvaluateContactInjury(impactSpeed);
            if (impactSpeed >= fallThreshold && !controlledFallActive &&
                !goalkeeperDiveActive && !goalCelebrationActive)
                BeginControlledFall(collision.relativeVelocity, impactSpeed);
        }

        private float gaitStanceFraction = 0.58f;
        private const float UpperLegLength = 0.34f;
        private const float LowerLegLength = 0.37f;

        private void UpdateProceduralLeg(
            Transform hip, Transform knee, Transform ankle,
            float phase, ref float previousPhase,
            ref bool footPlanted, ref Vector3 footPlantWorld,
            Vector3 stepOffsetLocal, float visualScale, float normalizedSpeed,
            Vector3 predictedFootPlantWorld = default(Vector3),
            bool hasPredictedFootPlant = false)
        {
            if (hip == null || knee == null || ankle == null || visualRoot == null)
                return;

            bool stance = phase < gaitStanceFraction;
            bool enteringStance = stance &&
                (previousPhase < 0f || previousPhase >= gaitStanceFraction);

            Vector3 bodyPosition = transform.position;
            float groundHeight = bodyPosition.y + footAnkleGroundOffset;
            Vector3 hipLateralOffset = hip.position - bodyPosition;
            hipLateralOffset.y = 0f;
            Vector3 bodyRight = visualRoot.right;
            bodyRight.y = 0f;
            if (bodyRight.sqrMagnitude > 0.001f)
                bodyRight.Normalize();
            hipLateralOffset = bodyRight *
                Vector3.Dot(hipLateralOffset, bodyRight);
            hipLateralOffset = Vector3.ClampMagnitude(hipLateralOffset, 0.24f);

            if (enteringStance || (stance && !footPlanted))
            {
                // Plant against the physical pitch plane. Imported Humanoid hip
                // pivots are nested below pelvis/upper-leg bones and their local
                // positions are not in visual-root space.
                // Swing has already eased toward its prediction. Capture the
                // rendered boot at touchdown so the foot never snaps sideways.
                footPlantWorld = ankle.position;
                footPlantWorld.y = groundHeight;
                footPlanted = true;
            }

            Vector3 ankleTargetLocal;
            float footPitch = 0f;
            if (stance && footPlanted)
            {
                // Keep the planted ankle at one world point while the pelvis moves.
                ankleTargetLocal =
                    WorldPointToLegLocalOffset(hip, footPlantWorld);
                float stanceProgress = Mathf.Clamp01(phase / gaitStanceFraction);
                // Keep the entire sole flat for the main support phase. Heel
                // strike and toe-off are brief, low-angle transitions rather than
                // a long pointed-foot pose that makes the player run on tiptoes.
                float heelStrikeBlend = 1f - Mathf.SmoothStep(0f, 0.12f, stanceProgress);
                float toeOffBlend = Mathf.SmoothStep(0.88f, 1f, stanceProgress);
                footPitch = heelStrikeBlend * 2.5f - toeOffBlend * 3.5f;
                if (comparisonModel)
                {
                    // Selected player only: a real stance roll instead of a
                    // flat sole - heel strike at jog speeds, forefoot plant
                    // at sprint speeds, then plantarflexion through toe-off.
                    float sprintBlendSel = Mathf.SmoothStep(0.45f, 0.95f, normalizedSpeed);
                    float landingPitchSel = Mathf.Lerp(13f, -14f, sprintBlendSel) *
                        (1f - Mathf.SmoothStep(0f, 0.30f, stanceProgress));
                    float toeOffPitchSel = -27f *
                        Mathf.SmoothStep(0.60f, 1f, stanceProgress) *
                        Mathf.Lerp(0.55f, 1f, sprintBlendSel);
                    footPitch = landingPitchSel + toeOffPitchSel;
                }
            }
            else
            {
                footPlanted = false;
                float swingProgress = Mathf.Clamp01(
                    (phase - gaitStanceFraction) / (1f - gaitStanceFraction));
                float smoothSwing = Mathf.SmoothStep(0f, 1f, swingProgress);
                Vector3 swingOffset = Vector3.Lerp(
                    -stepOffsetLocal, stepOffsetLocal, smoothSwing);
                float footLiftWorld = Mathf.Lerp(0.085f, 0.245f,
                    Mathf.SmoothStep(0.02f, 0.72f, normalizedSpeed));

                Vector3 swingFootWorld = bodyPosition +
                    visualRoot.TransformVector(swingOffset);
                if (hasPredictedFootPlant)
                {
                    Vector3 predictedWorld = predictedFootPlantWorld;
                    predictedWorld.y = groundHeight;
                    swingFootWorld = Vector3.Lerp(
                        swingFootWorld, predictedWorld, smoothSwing);
                }
                swingFootWorld.y = groundHeight +
                    Mathf.Sin(swingProgress * Mathf.PI) * footLiftWorld;
                ankleTargetLocal =
                    WorldPointToLegLocalOffset(hip, swingFootWorld);
                // Light dorsiflexion clears the toe without holding the boot
                // in an exaggerated pointed-foot pose throughout the swing.
                footPitch = -Mathf.Sin(swingProgress * Mathf.PI) *
                    Mathf.Lerp(4f, 8f, normalizedSpeed);
                if (comparisonModel)
                {
                    // Selected player only: swing keeps the toe-off
                    // plantarflexion briefly, then recovers - dorsiflexed
                    // for a heel-strike landing at jog speeds, forefoot
                    // ready at sprint speeds.
                    float sprintBlendSel = Mathf.SmoothStep(0.45f, 0.95f, normalizedSpeed);
                    float latePitchSel = Mathf.Lerp(8f, -12f, sprintBlendSel);
                    footPitch = Mathf.Lerp(-10f, latePitchSel,
                        Mathf.SmoothStep(0.05f, 0.60f, swingProgress)) *
                        (1f - 0.5f * Mathf.SmoothStep(0.92f, 1f, swingProgress));
                }
            }

            // Preserve a small left/right corridor in the character's local space.
            // Read the hip's root-space side even when it is nested inside a Humanoid.
            if (!(stance && footPlanted))
            {
                float sideClearanceLocal = 0.045f / Mathf.Max(0.65f, visualScale);
                float hipSideInVisualRoot = visualRoot.InverseTransformPoint(
                    hip.position).x;
                if (hipSideInVisualRoot < 0f)
                {
                    float maximumLeftFootOffset =
                        -sideClearanceLocal - hipSideInVisualRoot;
                    ankleTargetLocal.x = Mathf.Min(
                        ankleTargetLocal.x, maximumLeftFootOffset);
                }
                else
                {
                    float minimumRightFootOffset =
                        sideClearanceLocal - hipSideInVisualRoot;
                    ankleTargetLocal.x = Mathf.Max(
                        ankleTargetLocal.x, minimumRightFootOffset);
                }
            }

            SolveTwoBoneLeg(hip, knee, ankle, ankleTargetLocal, footPitch);
            previousPhase = phase;
        }

        private void BeginControlledFall(Vector3 relativeVelocity, float impactSpeed)
        {
            if (visualRoot == null || controlledFallActive)
                return;

            CancelChallengeAction();
            CancelAerialAction();

            Vector3 knockDirection = -relativeVelocity;
            knockDirection.y = 0f;
            if (knockDirection.sqrMagnitude < 0.001f)
                knockDirection = -movementVelocity;
            if (knockDirection.sqrMagnitude < 0.001f)
                knockDirection = facingDirection;
            knockDirection.Normalize();

            Vector3 localDirection = visualRoot.InverseTransformDirection(knockDirection);
            localDirection.y = 0f;
            localDirection.Normalize();
            Vector3 tiltAxis = Vector3.Cross(localDirection, Vector3.up);
            if (tiltAxis.sqrMagnitude < 0.001f)
                tiltAxis = Vector3.right;
            else
                tiltAxis.Normalize();

            CancelDribbleTouch();
            controlledFallActive = true;
            controlledFallElapsed = 0f;
            controlledFallDuration = Mathf.Clamp(
                0.54f + impactSpeed * 0.035f -
                    (balanceRating + strengthRating) * 0.0011f,
                0.48f, 0.92f);
            lastFallImpactSpeed = impactSpeed;
            fallRestLocalRotation = visualRoot.localRotation;
            fallTargetLocalRotation =
                Quaternion.AngleAxis(68f, tiltAxis) * fallRestLocalRotation;
            fallRestLocalPosition = visualRoot.localPosition;
            contactStagger = 1f;
            supportFootSlip = 0f;
            leftFootPlantSlip = 0f;
            rightFootPlantSlip = 0f;
            firstTouchAnimationActive = false;
            kickActive = false;
            leftFootPlanted = false;
            rightFootPlanted = false;

            Debug.Log("[TF3D][DUEL] Controlled fall: shirt=" + ShirtNumber +
                ", impact=" + impactSpeed.ToString("0.0") +
                "m/s, balance=" + balanceRating.ToString("0") +
                ", recovery=" + controlledFallDuration.ToString("0.00") + "s.");
        }

        private void UpdateControlledFallVisual(float deltaTime)
        {
            if (visualRoot == null)
                return;

            controlledFallElapsed += deltaTime;
            float progress = Mathf.Clamp01(
                controlledFallElapsed / Mathf.Max(0.01f, controlledFallDuration));

            float fallBlend;
            if (progress < 0.24f)
                fallBlend = Mathf.SmoothStep(0f, 1f, progress / 0.24f);
            else if (progress < 0.70f)
                fallBlend = 1f;
            else
                fallBlend = 1f - Mathf.SmoothStep(
                    0f, 1f, (progress - 0.70f) / 0.30f);

            visualRoot.localRotation = Quaternion.Slerp(
                fallRestLocalRotation, fallTargetLocalRotation, fallBlend);
            visualRoot.localPosition = fallRestLocalPosition +
                Vector3.down * (0.22f * fallBlend);

            float armSpread = Mathf.Lerp(0f, 64f, fallBlend);
            if (leftArmPivot != null)
                leftArmPivot.localRotation = Quaternion.Slerp(
                    leftArmPivot.localRotation,
                    Quaternion.Euler(-20f, 0f, -armSpread),
                    Mathf.Clamp01(deltaTime * 12f));
            if (rightArmPivot != null)
                rightArmPivot.localRotation = Quaternion.Slerp(
                    rightArmPivot.localRotation,
                    Quaternion.Euler(20f, 0f, armSpread),
                    Mathf.Clamp01(deltaTime * 12f));

            if (leftKneePivot != null)
                leftKneePivot.localRotation = Quaternion.Slerp(
                    leftKneePivot.localRotation,
                    Quaternion.Euler(-36f * fallBlend, 0f, 0f),
                    Mathf.Clamp01(deltaTime * 10f));
            if (rightKneePivot != null)
                rightKneePivot.localRotation = Quaternion.Slerp(
                    rightKneePivot.localRotation,
                    Quaternion.Euler(-30f * fallBlend, 0f, 0f),
                    Mathf.Clamp01(deltaTime * 10f));

            if (progress >= 1f)
            {
                controlledFallActive = false;
                contactStagger = Mathf.Max(contactStagger, 0.72f);
                if (visualRoot != null)
                {
                    visualRoot.localRotation = fallRestLocalRotation;
                    visualRoot.localPosition = fallRestLocalPosition;
                }
                Debug.Log("[TF3D][DUEL] Recovery complete: shirt=" +
                    ShirtNumber + ", last impact=" +
                    lastFallImpactSpeed.ToString("0.0") + "m/s.");
            }
        }

        public void BeginFirstTouch(
            Vector3 incomingVelocity, Vector3 exitDirection, float controlQuality,
            PrototypeFootSide contactFoot, Vector3 ballWorldPosition,
            PrototypeReceiveSurface contactSurface,
            PrototypeFirstTouchIntent touchIntent)
        {
            CancelDribbleTouch();
            firstTouchAnimationActive = true;
            firstTouchAnimationElapsed = 0f;
            firstTouchAnimationQuality = Mathf.Clamp01(controlQuality);
            firstTouchAnimationDuration = Mathf.Lerp(0.34f, 0.20f,
                firstTouchAnimationQuality);
            firstTouchAnimationApproachFraction = Mathf.Lerp(
                0.50f, 0.42f, firstTouchAnimationQuality);
            firstTouchAnimationFoot = contactFoot;
            firstTouchAnimationSurface = contactSurface;
            firstTouchAnimationIntent = touchIntent;
            firstTouchBallWorldPosition = ballWorldPosition;
            firstTouchIncomingDirection = incomingVelocity;
            firstTouchIncomingDirection.y = 0f;
            if (firstTouchIncomingDirection.sqrMagnitude > 0.001f)
                firstTouchIncomingDirection.Normalize();
            else
                firstTouchIncomingDirection = FacingDirection;

            firstTouchExitDirection = exitDirection;
            firstTouchExitDirection.y = 0f;
            if (firstTouchExitDirection.sqrMagnitude > 0.001f)
                firstTouchExitDirection.Normalize();
            else
                firstTouchExitDirection = FacingDirection;

            Transform receiveHip = contactFoot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform receiveAnkle = contactFoot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            firstTouchRestAnkleLocal = visualRoot != null &&
                receiveHip != null && receiveAnkle != null
                    ? WorldPointToLegLocalOffset(receiveHip, receiveAnkle.position)
                    : Vector3.zero;
        }

        public void UpdateFirstTouchBallTarget(Vector3 ballWorldPosition)
        {
            if (firstTouchAnimationActive)
                firstTouchBallWorldPosition = ballWorldPosition;
        }

        private void UpdateFirstTouchAnimation(float deltaTime)
        {
            if (visualRoot == null)
                return;

            firstTouchAnimationElapsed += deltaTime;
            float progress = Mathf.Clamp01(
                firstTouchAnimationElapsed /
                    Mathf.Max(0.01f, firstTouchAnimationDuration));
            float cushion = Mathf.Sin(progress * Mathf.PI);
            float visualScale = Mathf.Max(0.65f, visualRoot.lossyScale.x);
            Transform swingHip = firstTouchAnimationFoot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform swingKnee = firstTouchAnimationFoot == PrototypeFootSide.Left
                ? leftKneePivot : rightKneePivot;
            Transform swingAnkle = firstTouchAnimationFoot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;

            bool footReceive =
                firstTouchAnimationSurface == PrototypeReceiveSurface.InsideFoot ||
                firstTouchAnimationSurface == PrototypeReceiveSurface.OutsideFoot;

            if (footReceive && swingHip != null &&
                swingKnee != null && swingAnkle != null)
            {
                PrototypeKickStyle receiveStyle =
                    firstTouchAnimationSurface == PrototypeReceiveSurface.OutsideFoot
                        ? PrototypeKickStyle.OutsideFootTouch
                        : PrototypeKickStyle.InsideFootPass;
                Vector3 contactNormal = KickContactNormal(
                    firstTouchAnimationFoot, receiveStyle);
                Vector3 surfaceOffset = KickSurfaceOffset(
                    firstTouchAnimationFoot, receiveStyle, visualScale);
                Vector3 contactSurface = firstTouchBallWorldPosition -
                    contactNormal * KickBallContactRadius;
                Vector3 contactAnkleWorld = contactSurface - surfaceOffset -
                    Vector3.up * (KickToeVerticalOffset * visualScale);
                Vector3 contactAnkleLocal =
                    WorldPointToLegLocalOffset(swingHip, contactAnkleWorld);

                float yieldDistance =
                    Mathf.Lerp(0.085f, 0.025f, firstTouchAnimationQuality);
                if (firstTouchAnimationIntent == PrototypeFirstTouchIntent.Shield)
                    yieldDistance *= 1.18f;
                Vector3 followThroughDirection = firstTouchIncomingDirection;
                if (firstTouchAnimationIntent ==
                        PrototypeFirstTouchIntent.TouchIntoSpace ||
                    firstTouchAnimationIntent ==
                        PrototypeFirstTouchIntent.TurnOut)
                {
                    followThroughDirection = Vector3.Slerp(
                        firstTouchIncomingDirection,
                        firstTouchExitDirection, 0.62f).normalized;
                }
                else if (firstTouchAnimationIntent ==
                    PrototypeFirstTouchIntent.Shield)
                {
                    followThroughDirection = Vector3.Slerp(
                        firstTouchIncomingDirection,
                        firstTouchExitDirection, 0.24f).normalized;
                }
                Vector3 yieldAnkleWorld = contactAnkleWorld +
                    followThroughDirection * yieldDistance;
                Vector3 yieldAnkleLocal =
                    WorldPointToLegLocalOffset(swingHip, yieldAnkleWorld);

                float approachFraction = Mathf.Clamp(
                    firstTouchAnimationApproachFraction, 0.30f, 0.58f);
                Vector3 ankleTargetLocal;
                float anklePitch;
                float ankleRoll = firstTouchAnimationSurface ==
                    PrototypeReceiveSurface.OutsideFoot ? 10f : -7f;
                if (progress < approachFraction)
                {
                    float approach = Mathf.SmoothStep(
                        0f, 1f, progress / Mathf.Max(0.01f, approachFraction));
                    ankleTargetLocal = Vector3.Lerp(
                        firstTouchRestAnkleLocal, contactAnkleLocal, approach);
                    anklePitch = Mathf.Lerp(
                        0f, Mathf.Lerp(-4f, -19f,
                            firstTouchAnimationQuality), approach);
                    ankleRoll *= approach;
                }
                else
                {
                    float cushionProgress = Mathf.SmoothStep(
                        0f, 1f, (progress - approachFraction) /
                            Mathf.Max(0.01f, 1f - approachFraction));
                    ankleTargetLocal = Vector3.Lerp(
                        contactAnkleLocal, yieldAnkleLocal, cushionProgress);
                    anklePitch = Mathf.Lerp(
                        Mathf.Lerp(-4f, -19f, firstTouchAnimationQuality),
                        -2f, cushionProgress);
                    ankleRoll *= 1f - cushionProgress * 0.45f;
                }

                SolveTwoBoneLeg(
                    swingHip, swingKnee, swingAnkle, ankleTargetLocal, anklePitch,
                    (firstTouchAnimationFoot == PrototypeFootSide.Left ? -1f : 1f) *
                        ankleRoll);
            }
            else if (firstTouchAnimationSurface == PrototypeReceiveSurface.Thigh)
            {
                if (swingHip != null)
                    swingHip.localRotation = Quaternion.Euler(
                        -18f * cushion, 0f,
                        (firstTouchAnimationFoot == PrototypeFootSide.Left ? -1f : 1f) *
                            5f * cushion);
                if (swingKnee != null)
                    swingKnee.localRotation = Quaternion.Euler(
                        22f * cushion, 0f, 0f);
            }

            if (firstTouchAnimationSurface == PrototypeReceiveSurface.Head &&
                headPivot != null)
            {
                // A head receive softens the neck at contact, then guides the
                // forehead so the ball drops into the player's next stride.
                float headCushion = Mathf.Lerp(7f, 3f,
                    firstTouchAnimationQuality) * cushion;
                headPivot.localRotation = Quaternion.Euler(
                    headCushion, 0f, 0f);
            }

            if (firstTouchAnimationSurface == PrototypeReceiveSurface.Chest ||
                firstTouchAnimationSurface == PrototypeReceiveSurface.Head)
            {
                float armBrace = firstTouchAnimationSurface ==
                    PrototypeReceiveSurface.Chest ? 18f : 12f;
                if (firstTouchAnimationIntent == PrototypeFirstTouchIntent.Shield)
                    armBrace += 7f;
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(
                        -armBrace * cushion, 0f, -16f * cushion);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(
                        -armBrace * cushion, 0f, 16f * cushion);
            }

            if (bodyLeanPivot != null)
            {
                float pitch = firstTouchAnimationSurface == PrototypeReceiveSurface.Head
                    ? -7f
                    : firstTouchAnimationSurface == PrototypeReceiveSurface.Chest
                        ? 8f
                        : firstTouchAnimationSurface == PrototypeReceiveSurface.Thigh
                            ? 4f : 2f;
                float roll = firstTouchAnimationIntent == PrototypeFirstTouchIntent.Shield
                    ? (firstTouchAnimationFoot == PrototypeFootSide.Left ? -7f : 7f)
                    : firstTouchAnimationIntent == PrototypeFirstTouchIntent.TurnOut
                        ? 5f : 1.5f;
                float yaw = firstTouchAnimationIntent ==
                    PrototypeFirstTouchIntent.TurnOut
                        ? (firstTouchAnimationFoot == PrototypeFootSide.Left ? -7f : 7f)
                        : 0f;
                SetBodyLeanLocalPosition(new Vector3(
                    0f, 0.82f - 0.034f * cushion, 0f));
                SetBodyLeanLocalRotation(Quaternion.Euler(
                    pitch * cushion, yaw * cushion, roll * cushion));
            }

            if (progress >= 1f)
            {
                firstTouchAnimationActive = false;
                if (headPivot != null)
                    headPivot.localRotation = Quaternion.identity;
            }
        }

        private void UpdateDribbleTouchAnimation(float deltaTime)
        {
            if (!dribbleTouchAnimationActive || visualRoot == null)
                return;

            if (kickActive || challengeAnimationActive || aerialAnimationActive ||
                controlledFallActive || goalkeeperDiveActive)
            {
                CancelDribbleTouch();
                return;
            }

            dribbleTouchElapsed += deltaTime;
            float progress = Mathf.Clamp01(
                dribbleTouchElapsed / Mathf.Max(0.01f, dribbleTouchDuration));
            float contactTime = dribbleTouchContactFraction;
            float scale = Mathf.Max(0.65f, visualRoot.lossyScale.x);

            Transform swingHip = activeDribbleTouchFoot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform swingKnee = activeDribbleTouchFoot == PrototypeFootSide.Left
                ? leftKneePivot : rightKneePivot;
            Transform swingAnkle = activeDribbleTouchFoot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            Transform supportHip = activeDribbleTouchFoot == PrototypeFootSide.Left
                ? rightLegPivot : leftLegPivot;
            Transform supportKnee = activeDribbleTouchFoot == PrototypeFootSide.Left
                ? rightKneePivot : leftKneePivot;
            Transform supportAnkle = activeDribbleTouchFoot == PrototypeFootSide.Left
                ? rightAnklePivot : leftAnklePivot;

            if (swingHip == null || swingKnee == null || swingAnkle == null ||
                supportHip == null || supportKnee == null || supportAnkle == null)
            {
                dribbleTouchFailed = true;
                dribbleTouchAnimationActive = false;
                return;
            }

            // Hold the support leg only when its gait phase had already planted it.
            if (dribbleTouchSupportLocked)
            {
                Vector3 supportTargetLocal =
                    WorldPointToLegLocalOffset(
                        supportHip, dribbleTouchSupportFootWorld);
                PrototypeFootSide supportFoot =
                    activeDribbleTouchFoot == PrototypeFootSide.Left
                        ? PrototypeFootSide.Right : PrototypeFootSide.Left;
                if (supportTargetLocal.magnitude <=
                        GetLegMaximumReachLocal(supportFoot) * 0.94f &&
                    progress < 0.92f)
                {
                    SolveTwoBoneLeg(
                        supportHip, supportKnee, supportAnkle, supportTargetLocal, 0f);
                }
                else
                {
                    // Release the support IK before the planted leg is pulled past
                    // its anatomical reach by the moving pelvis.
                    dribbleTouchSupportLocked = false;
                }
            }

            Vector3 contactNormal = KickContactNormal(
                activeDribbleTouchFoot, activeDribbleTouchStyle);
            Vector3 contactSurfaceOffset = KickSurfaceOffset(
                activeDribbleTouchFoot, activeDribbleTouchStyle, scale);
            // Approach the predicted intercept, then blend onto the current
            // interpolated ball pose as the contact instant arrives.
            float liveContactBlend = Mathf.SmoothStep(0f, 1f,
                Mathf.InverseLerp(contactTime - 0.14f, contactTime, progress));
            Vector3 contactBallWorldPosition = Vector3.Lerp(
                dribbleTouchBallWorldPosition,
                dribbleTouchLiveBallWorldPosition, liveContactBlend);
            Vector3 contactAnkleWorld = contactBallWorldPosition -
                contactNormal * KickBallContactRadius -
                contactSurfaceOffset -
                Vector3.up * (KickToeVerticalOffset * scale);
            Vector3 contactAnkleLocal =
                WorldPointToLegLocalOffset(swingHip, contactAnkleWorld);

            float reach = contactAnkleLocal.magnitude;
            float maximumDribbleReach =
                GetLegMaximumReachLocal(activeDribbleTouchFoot) - 0.015f;
            if (reach > maximumDribbleReach)
                contactAnkleLocal *= maximumDribbleReach / Mathf.Max(0.001f, reach);

            float dribbleTechniqueQuality = Mathf.Clamp01(
                (dribblingRating * 0.58f + firstTouchRating * 0.24f +
                 balanceRating * 0.18f) / 100f);
            float personalTouchSignature =
                (((ShirtNumber * 17 + (IsHome ? 11 : 29)) % 9) - 4) * 0.004f;
            float touchSwingScale = Mathf.Clamp(
                Mathf.Lerp(1.12f, 0.90f, dribbleTechniqueQuality) +
                    personalTouchSignature, 0.86f, 1.14f);
            Vector3 backswingLocal = dribbleTouchRestAnkleLocal +
                new Vector3(0f,
                    Mathf.Lerp(0.035f, 0.075f, dribbleTouchQuality) * touchSwingScale,
                    -Mathf.Lerp(0.07f, 0.15f, dribbleTouchQuality) * touchSwingScale);
            Vector3 followThroughLocal = contactAnkleLocal +
                new Vector3(0f, 0.012f,
                    Mathf.Lerp(0.045f, 0.11f, dribbleTouchQuality) * touchSwingScale);

            float outerSideSign =
                activeDribbleTouchFoot == PrototypeFootSide.Left ? -1f : 1f;
            if (activeDribbleTouchStyle == PrototypeKickStyle.OutsideFootTouch)
            {
                backswingLocal += new Vector3(outerSideSign * 0.045f, 0.012f, -0.025f);
                followThroughLocal += new Vector3(outerSideSign * 0.070f, 0.005f, 0.030f);
            }
            else if (activeDribbleTouchStyle == PrototypeKickStyle.DrivenInstep)
            {
                backswingLocal += new Vector3(0f, 0.012f, -0.055f);
                followThroughLocal += new Vector3(0f, 0.010f, 0.075f);
            }

            float backswingPitch = activeDribbleTouchStyle ==
                PrototypeKickStyle.DrivenInstep ? -15f :
                activeDribbleTouchStyle == PrototypeKickStyle.OutsideFootTouch ? -8f : -10f;
            float contactPitch = activeDribbleTouchStyle ==
                PrototypeKickStyle.DrivenInstep ? 15f :
                activeDribbleTouchStyle == PrototypeKickStyle.OutsideFootTouch ? 5f : 7f;
            float recoveryPitch = activeDribbleTouchStyle ==
                PrototypeKickStyle.DrivenInstep ? -12f :
                activeDribbleTouchStyle == PrototypeKickStyle.OutsideFootTouch ? -9f : -5f;

            Vector3 ankleTargetLocal;
            float footPitch;
            float footRoll = 0f;
            if (progress < 0.20f)
            {
                float blend = Mathf.SmoothStep(0f, 1f, progress / 0.20f);
                ankleTargetLocal = Vector3.Lerp(
                    dribbleTouchRestAnkleLocal, backswingLocal, blend);
                footPitch = Mathf.Lerp(0f, backswingPitch, blend);
            }
            else if (progress < contactTime)
            {
                float blend = Mathf.SmoothStep(
                    0f, 1f, (progress - 0.20f) /
                        Mathf.Max(0.01f, contactTime - 0.20f));
                ankleTargetLocal = Vector3.Lerp(
                    backswingLocal, contactAnkleLocal, blend);
                footPitch = Mathf.Lerp(backswingPitch, contactPitch, blend);
            }
            else if (!dribbleTouchContactTriggered && progress < 0.94f)
            {
                // Keep the boot on the measured live-ball contact point for a short
                // correction window. The old timeline always followed through at the
                // nominal contact fraction, even when the ball/boot were still apart.
                // This hold is bounded; a missed touch still exits at 94% of the swing.
                ankleTargetLocal = contactAnkleLocal;
                footPitch = contactPitch;
            }
            else
            {
                float blend = Mathf.SmoothStep(
                    0f, 1f, (progress - contactTime) /
                        Mathf.Max(0.01f, 1f - contactTime));
                ankleTargetLocal = Vector3.Lerp(
                    contactAnkleLocal, followThroughLocal, blend);
                footPitch = Mathf.Lerp(contactPitch, recoveryPitch, blend);
            }

            float touchRollProgress = Mathf.Sin(
                Mathf.Clamp01(progress / Mathf.Max(0.01f, contactTime)) *
                Mathf.PI * 0.5f);
            if (activeDribbleTouchStyle == PrototypeKickStyle.InsideFootPass)
            {
                float insideSide = activeDribbleTouchFoot == PrototypeFootSide.Left
                    ? -1f : 1f;
                footRoll = insideSide * 13f * touchRollProgress;
            }
            else if (activeDribbleTouchStyle == PrototypeKickStyle.OutsideFootTouch)
            {
                footRoll = -outerSideSign * 16f * touchRollProgress;
            }

            SolveTwoBoneLeg(
                swingHip, swingKnee, swingAnkle,
                ankleTargetLocal, footPitch, footRoll);

            if (bodyLeanPivot != null)
            {
                float loadProgress = Mathf.Clamp01(
                    progress / Mathf.Max(0.01f, contactTime));
                float unloadProgress = Mathf.Clamp01(
                    (progress - contactTime) /
                        Mathf.Max(0.01f, 1f - contactTime));
                float supportLoad = Mathf.SmoothStep(0f, 1f, loadProgress) *
                    (1f - Mathf.SmoothStep(0f, 1f, unloadProgress));
                float supportLeanSign =
                    activeDribbleTouchFoot == PrototypeFootSide.Left ? -1f : 1f;
                Vector3 intendedFacing = dribbleTouchDesiredDirection;
                intendedFacing.y = 0f;
                float turnAngle = intendedFacing.sqrMagnitude > 0.001f
                    ? Vector3.SignedAngle(visualRoot.forward,
                        intendedFacing.normalized, Vector3.up)
                    : 0f;
                float turnLoad = Mathf.Clamp(turnAngle, -34f, 34f) *
                    Mathf.Lerp(-0.08f, 0.22f, progress);
                SetBodyLeanLocalPosition(new Vector3(
                    0f, 0.82f - 0.027f * supportLoad, 0f));
                SetBodyLeanLocalRotation(Quaternion.Euler(
                    -3.2f * supportLoad, turnLoad * supportLoad,
                    supportLeanSign * 5.2f * supportLoad));
            }

            if (!dribbleTouchContactTriggered && progress >= contactTime)
            {
                Vector3 actualToeContact = GetKickBallContactPosition(
                    activeDribbleTouchFoot, activeDribbleTouchStyle);
                Vector3 expectedToeContact = dribbleTouchLiveBallWorldPosition -
                    contactNormal * KickBallContactRadius;
                float contactError = Vector3.Distance(
                    actualToeContact, expectedToeContact);
                if (contactError <= DribbleToeContactDistance)
                {
                    dribbleTouchContactPoint = actualToeContact;
                    dribbleTouchContactNormal = contactNormal;
                    dribbleTouchContactTriggered = true;
                    Debug.Log("[TF3D][DRIBBLE-IK] " + activeDribbleTouchFoot +
                        " boot reached the ball; toe error=" +
                        contactError.ToString("0.000") + "m.");
                }
                else if (progress >= 0.94f)
                {
                    dribbleTouchFailed = true;
                    Debug.Log("[TF3D][DRIBBLE-IK] Boot missed live ball; toe error=" +
                        contactError.ToString("0.000") + "m.");
                }
            }

            if (progress >= 1f)
            {
                dribbleTouchAnimationActive = false;
                dribbleTouchSupportLocked = false;
                if (bodyLeanPivot != null)
                {
                    SetBodyLeanLocalPosition(new Vector3(0f, 0.82f, 0f));
                    SetBodyLeanLocalRotation(Quaternion.identity);
                }
            }
        }

        private void UpdateKickAnimation(float deltaTime)
        {
            if (!kickActive || visualRoot == null)
                return;

            Vector3 rootPosition = physicsBody != null
                ? physicsBody.position : transform.position;
            Vector3 rootDelta = rootPosition - kickLastRootPosition;
            rootDelta.y = 0f;
            kickBallWorldPosition += rootDelta;
            kickLastRootPosition = rootPosition;
            kickElapsed += deltaTime;

            Transform swingHip = activeKickFoot == PrototypeFootSide.Left
                ? leftLegPivot : rightLegPivot;
            Transform swingKnee = activeKickFoot == PrototypeFootSide.Left
                ? leftKneePivot : rightKneePivot;
            Transform swingAnkle = activeKickFoot == PrototypeFootSide.Left
                ? leftAnklePivot : rightAnklePivot;
            Transform supportHip = activeKickFoot == PrototypeFootSide.Left
                ? rightLegPivot : leftLegPivot;
            Transform supportKnee = activeKickFoot == PrototypeFootSide.Left
                ? rightKneePivot : leftKneePivot;
            Transform supportAnkle = activeKickFoot == PrototypeFootSide.Left
                ? rightAnklePivot : leftAnklePivot;

            float visualScale = Mathf.Max(0.65f, visualRoot.lossyScale.x);
            float normalizedTime = Mathf.Clamp01(kickElapsed / kickDuration);
            float backSwingEnd = kickContactFraction * 0.46f;

            if (!kickSupportPlantInitialized && kickElapsed >= 0f)
            {
                // Calculate the plant against the final body heading, not the
                // pre-turn heading captured when the kick was requested.
                PrepareKickSupportPlant(supportHip, visualScale);
                kickSupportPlantInitialized = true;
            }

            // The support boot glides into its beside-the-ball plant early in the
            // backswing. It is fully settled before the striking foot reaches contact.
            float supportPlantEndFraction = Mathf.Clamp(
                kickContactFraction * 0.40f, 0.12f, 0.24f);
            float supportPlantProgress = kickSupportPlantInitialized
                ? Mathf.SmoothStep(0f, 1f,
                    Mathf.Clamp01(normalizedTime / supportPlantEndFraction))
                : 0f;
            Vector3 supportPlantWorld = Vector3.Lerp(
                kickSupportFootStartWorld, kickSupportFootWorld,
                supportPlantProgress);
            Vector3 supportTargetLocal =
                WorldPointToLegLocalOffset(supportHip, supportPlantWorld);
            SolveTwoBoneLeg(
                supportHip, supportKnee, supportAnkle,
                supportTargetLocal, 0f);

            Vector3 contactNormal = KickContactNormal(
                activeKickFoot, activeKickStyle);
            Vector3 contactSurfaceOffset = KickSurfaceOffset(
                activeKickFoot, activeKickStyle, visualScale);
            Vector3 contactAnkleWorld = kickBallWorldPosition -
                contactNormal * KickBallContactRadius -
                contactSurfaceOffset -
                Vector3.up * (KickToeVerticalOffset * visualScale);
            Vector3 contactAnkleLocal =
                WorldPointToLegLocalOffset(swingHip, contactAnkleWorld);
            bool shootingStrikeStyle =
                activeKickStyle == PrototypeKickStyle.InstepShot ||
                activeKickStyle == PrototypeKickStyle.FinesseShot ||
                activeKickStyle == PrototypeKickStyle.ChipShot ||
                activeKickStyle == PrototypeKickStyle.VolleyInstep;
            float strikeTechniqueRating =
                shootingStrikeStyle ? shootingRating : passingRating;
            float strikeTechniqueQuality = Mathf.Clamp01(
                strikeTechniqueRating / 100f);
            float personalStrikeSignature =
                (((ShirtNumber * 13 + (IsHome ? 7 : 3)) % 9) - 4) * 0.004f;
            float strikeSwingScale = Mathf.Clamp(
                Mathf.Lerp(1.12f, 0.90f, strikeTechniqueQuality) +
                    personalStrikeSignature, 0.86f, 1.14f);
            Vector3 backSwingLocal = kickRestSwingAnkleLocal +
                new Vector3(
                    0f,
                    Mathf.Lerp(0.10f, 0.18f, kickStrikePower) * strikeSwingScale,
                    Mathf.Lerp(-0.26f, -0.43f, kickStrikePower) * strikeSwingScale);
            Vector3 followThroughLocal = contactAnkleLocal +
                new Vector3(
                    0f,
                    Mathf.Lerp(0.03f, 0.075f, kickStrikePower) * strikeSwingScale,
                    Mathf.Lerp(0.18f, 0.38f, kickStrikePower) * strikeSwingScale);

            float kickSideSign =
                activeKickFoot == PrototypeFootSide.Left ? -1f : 1f;
            if (activeKickStyle == PrototypeKickStyle.InsideFootPass)
            {
                backSwingLocal += new Vector3(kickSideSign * 0.035f, 0f, -0.015f);
                followThroughLocal += new Vector3(kickSideSign * 0.055f, 0f, 0.025f);
            }
            else if (activeKickStyle == PrototypeKickStyle.DrivenInstep)
            {
                backSwingLocal += new Vector3(0f, 0.010f, -0.040f);
                followThroughLocal += new Vector3(0f, 0.015f, 0.055f);
            }
            else if (activeKickStyle == PrototypeKickStyle.LoftedInstep)
            {
                backSwingLocal += new Vector3(0f, 0.060f, -0.020f);
                followThroughLocal += new Vector3(0f, 0.110f, 0.080f);
            }
            else if (activeKickStyle == PrototypeKickStyle.InstepShot)
            {
                backSwingLocal += new Vector3(0f, 0.025f, -0.090f);
                followThroughLocal += new Vector3(0f, 0.070f, 0.120f);
            }
            else if (activeKickStyle == PrototypeKickStyle.OutsideFootPass)
            {
                backSwingLocal += new Vector3(kickSideSign * 0.045f, 0.015f, -0.035f);
                followThroughLocal += new Vector3(-kickSideSign * 0.075f, 0.025f, 0.065f);
            }
            else if (activeKickStyle == PrototypeKickStyle.FinesseShot)
            {
                backSwingLocal += new Vector3(kickSideSign * 0.025f, 0.035f, -0.105f);
                followThroughLocal += new Vector3(-kickSideSign * 0.065f, 0.055f, 0.105f);
            }
            else if (activeKickStyle == PrototypeKickStyle.ChipShot)
            {
                backSwingLocal += new Vector3(0f, 0.105f, -0.055f);
                followThroughLocal += new Vector3(0f, 0.150f, 0.095f);
            }
            else if (activeKickStyle == PrototypeKickStyle.VolleyInstep)
            {
                backSwingLocal += new Vector3(0f, 0.075f, -0.045f);
                followThroughLocal += new Vector3(0f, 0.095f, 0.105f);
            }

            float backswingPitchLow = activeKickStyle ==
                PrototypeKickStyle.InsideFootPass ? -12f :
                activeKickStyle == PrototypeKickStyle.LoftedInstep ||
                activeKickStyle == PrototypeKickStyle.ChipShot ? -18f :
                activeKickStyle == PrototypeKickStyle.FinesseShot ? -16f : -14f;
            float backswingPitchHigh = activeKickStyle ==
                PrototypeKickStyle.InsideFootPass ? -20f :
                activeKickStyle == PrototypeKickStyle.LoftedInstep ||
                activeKickStyle == PrototypeKickStyle.ChipShot ? -31f :
                activeKickStyle == PrototypeKickStyle.FinesseShot ? -30f : -28f;
            float contactPitchLow = activeKickStyle ==
                PrototypeKickStyle.LoftedInstep ||
                activeKickStyle == PrototypeKickStyle.ChipShot ? 14f : 8f;
            float contactPitchHigh = activeKickStyle ==
                PrototypeKickStyle.ChipShot ? 30f :
                activeKickStyle == PrototypeKickStyle.LoftedInstep ? 24f :
                activeKickStyle == PrototypeKickStyle.VolleyInstep ? 13f : 20f;
            float recoveryPitchLow = activeKickStyle ==
                PrototypeKickStyle.InstepShot ||
                activeKickStyle == PrototypeKickStyle.FinesseShot ||
                activeKickStyle == PrototypeKickStyle.VolleyInstep ? -8f : -6f;
            float recoveryPitchHigh = activeKickStyle ==
                PrototypeKickStyle.InstepShot ||
                activeKickStyle == PrototypeKickStyle.FinesseShot ||
                activeKickStyle == PrototypeKickStyle.VolleyInstep ? -14f : -12f;

            Vector3 swingTargetLocal;
            float footPitch;
            if (normalizedTime < backSwingEnd)
            {
                float t = Mathf.SmoothStep(
                    0f, 1f, normalizedTime / Mathf.Max(0.001f, backSwingEnd));
                swingTargetLocal = Vector3.Lerp(
                    kickRestSwingAnkleLocal, backSwingLocal, t);
                footPitch = Mathf.Lerp(
                    0f, Mathf.Lerp(backswingPitchLow, backswingPitchHigh,
                        kickStrikePower), t);
            }
            else if (normalizedTime < kickContactFraction)
            {
                float t = Mathf.Clamp01(
                    (normalizedTime - backSwingEnd) /
                    Mathf.Max(0.001f, kickContactFraction - backSwingEnd));
                t = Mathf.SmoothStep(0f, 1f, t);
                swingTargetLocal = Vector3.Lerp(
                    backSwingLocal, contactAnkleLocal, t);
                footPitch = Mathf.Lerp(
                    Mathf.Lerp(backswingPitchLow, backswingPitchHigh,
                        kickStrikePower),
                    Mathf.Lerp(contactPitchLow, contactPitchHigh,
                        kickStrikePower), t);
            }
            else if (!kickContactTriggered)
            {
                // Hold the boot on the measured contact surface. Do not animate
                // through the ball just because the nominal contact time elapsed.
                swingTargetLocal = contactAnkleLocal;
                footPitch = Mathf.Lerp(
                    contactPitchLow, contactPitchHigh, kickStrikePower);
            }
            else
            {
                float t = Mathf.Clamp01(
                    (normalizedTime - kickContactFraction) /
                    Mathf.Max(0.001f, 1f - kickContactFraction));
                t = Mathf.SmoothStep(0f, 1f, t);
                swingTargetLocal = Vector3.Lerp(
                    contactAnkleLocal, followThroughLocal, t);
                footPitch = Mathf.Lerp(
                    Mathf.Lerp(contactPitchLow, contactPitchHigh,
                        kickStrikePower),
                    Mathf.Lerp(recoveryPitchLow, recoveryPitchHigh,
                        kickStrikePower), t);
            }

            float footRollSign =
                activeKickFoot == PrototypeFootSide.Left ? -1f : 1f;
            float kickFootRoll = activeKickStyle ==
                PrototypeKickStyle.InsideFootPass
                    ? footRollSign * 22f * Mathf.Sin(normalizedTime * Mathf.PI)
                    : activeKickStyle == PrototypeKickStyle.OutsideFootPass
                        ? -footRollSign * 19f * Mathf.Sin(normalizedTime * Mathf.PI)
                        : activeKickStyle == PrototypeKickStyle.FinesseShot
                            ? -footRollSign * 13f * Mathf.Sin(normalizedTime * Mathf.PI)
                            : 0f;
            if (activeKickStyle == PrototypeKickStyle.LoftedInstep ||
                activeKickStyle == PrototypeKickStyle.ChipShot)
                kickFootRoll += footRollSign * 5f *
                    Mathf.Sin(normalizedTime * Mathf.PI);

            SolveTwoBoneLeg(
                swingHip, swingKnee, swingAnkle,
                swingTargetLocal, footPitch, kickFootRoll);

            Vector3 liveToePosition = GetKickBallContactPosition(
                activeKickFoot, activeKickStyle);
            if (kickHasPreviousToePosition && deltaTime > 0.0001f &&
                !kickContactTriggered && kickElapsed >= 0f)
            {
                float measuredToeSpeed =
                    Vector3.Distance(liveToePosition, kickPreviousToeWorldPosition) /
                    deltaTime;
                kickPeakToeSpeed = Mathf.Max(
                    kickPeakToeSpeed, Mathf.Clamp(measuredToeSpeed, 0f, 20f));
            }
            kickPreviousToeWorldPosition = liveToePosition;
            kickHasPreviousToePosition = true;

            if (!kickContactTriggered && normalizedTime >= kickContactFraction)
            {
                // Sample the boot after IK has solved this frame. A contact marker
                // is valid only when the selected foot surface reaches the ball.
                Vector3 actualToeContact = GetKickBallContactPosition(
                    activeKickFoot, activeKickStyle);
                Vector3 expectedToeContact = kickBallWorldPosition -
                    contactNormal * KickBallContactRadius;
                kickContactPositionError = Vector3.Distance(
                    actualToeContact, expectedToeContact);
                kickSupportFootError = Vector3.Distance(
                    supportAnkle.position, kickSupportFootWorld);

                if (kickContactPositionError <= KickToeContactDistance)
                {
                    Vector3 physicalBallCentre = actualToeContact +
                        contactNormal * KickBallContactRadius;
                    Vector3 contactCorrection =
                        physicalBallCentre - kickBallWorldPosition;
                    kickBallWorldPosition += Vector3.ClampMagnitude(
                        contactCorrection, KickContactCorrectionLimit);
                    kickContactTriggered = true;
                    Debug.Log("[TF3D][KICK] " + activeKickFoot +
                        " foot contact; toe error=" +
                        kickContactPositionError.ToString("0.000") +
                        "m, support plant error=" +
                        kickSupportFootError.ToString("0.000") + "m.");
                }
                else if (kickElapsed >=
                    kickDuration * kickContactFraction + KickContactMaximumWait)
                {
                    kickActive = false;
                    leftFootPlanted = false;
                    rightFootPlanted = false;
                    leftPreviousFootPhase = -1f;
                    rightPreviousFootPhase = -1f;
                    Debug.LogWarning("[TF3D][KICK] Physical boot contact missed; " +
                        "ball position left unchanged. Toe error=" +
                        kickContactPositionError.ToString("0.000") + "m.");
                    return;
                }
            }

            if (bodyLeanPivot != null)
            {
                float brace = Mathf.Sin(normalizedTime * Mathf.PI);
                float leanSign = activeKickFoot == PrototypeFootSide.Left ? 1f : -1f;
                float styleLeanBack = activeKickStyle ==
                    PrototypeKickStyle.LoftedInstep ||
                    activeKickStyle == PrototypeKickStyle.ChipShot ? 5.5f :
                    activeKickStyle == PrototypeKickStyle.VolleyInstep ? 3.2f :
                    activeKickStyle == PrototypeKickStyle.InstepShot ? 2.2f :
                    activeKickStyle == PrototypeKickStyle.FinesseShot ? 1.2f : 0f;
                float balanceQuality = Mathf.Clamp01(balanceRating / 100f);
                float bodyBraceScale = Mathf.Lerp(1.10f, 0.88f, balanceQuality);
                SetBodyLeanLocalRotation(Quaternion.Euler(
                    (-Mathf.Lerp(4f, 10f, kickStrikePower) * bodyBraceScale +
                        styleLeanBack) * brace,
                    0f, Mathf.Lerp(3f, 7f, kickStrikePower) *
                        bodyBraceScale * leanSign * brace));
                SetBodyLeanLocalPosition(new Vector3(0f, 0.82f, 0f));
            }

            if (normalizedTime >= 1f && kickContactTriggered)
            {
                kickActive = false;
                leftFootPlanted = false;
                rightFootPlanted = false;
                leftPreviousFootPhase = -1f;
                rightPreviousFootPhase = -1f;
            }
        }

        private void PrepareKickSupportPlant(
            Transform supportHip, float visualScale)
        {
            if (supportHip == null || visualRoot == null)
                return;

            Vector3 forward = visualRoot.forward;
            forward.y = 0f;
            if (forward.sqrMagnitude < 0.001f)
                forward = FacingDirection;
            forward.Normalize();

            Vector3 right = visualRoot.right;
            right.y = 0f;
            if (right.sqrMagnitude < 0.001f)
                right = Vector3.right;
            right.Normalize();

            float supportSide = activeKickFoot == PrototypeFootSide.Left ? 1f : -1f;
            bool fullInstepStrike =
                activeKickStyle == PrototypeKickStyle.InstepShot ||
                activeKickStyle == PrototypeKickStyle.FinesseShot ||
                activeKickStyle == PrototypeKickStyle.ChipShot;
            float supportBackOffset = fullInstepStrike
                ? 0.17f :
                activeKickStyle == PrototypeKickStyle.LoftedInstep ? 0.15f :
                activeKickStyle == PrototypeKickStyle.VolleyInstep ? 0.12f :
                activeKickStyle == PrototypeKickStyle.InsideFootPass ? 0.11f : 0.13f;
            float supportLateralOffset = fullInstepStrike
                ? 0.19f :
                activeKickStyle == PrototypeKickStyle.LoftedInstep ? 0.18f :
                activeKickStyle == PrototypeKickStyle.VolleyInstep ? 0.16f :
                activeKickStyle == PrototypeKickStyle.InsideFootPass ? 0.14f : 0.16f;

            Vector3 desiredSupportPlant =
                kickBallWorldPosition -
                forward * (supportBackOffset * visualScale) +
                right * (supportSide * supportLateralOffset * visualScale);
            desiredSupportPlant.y = physicsBody != null
                ? physicsBody.position.y + footAnkleGroundOffset
                : transform.position.y + footAnkleGroundOffset;

            Vector3 currentSupportPlant = kickSupportFootStartWorld;
            currentSupportPlant.y = desiredSupportPlant.y;
            kickSupportFootStartWorld = currentSupportPlant;
            kickSupportFootWorld = Vector3.MoveTowards(
                currentSupportPlant, desiredSupportPlant, 0.12f * visualScale);

            PrototypeFootSide supportFoot = activeKickFoot == PrototypeFootSide.Left
                ? PrototypeFootSide.Right : PrototypeFootSide.Left;
            Vector3 supportTargetLocal =
                WorldPointToLegLocalOffset(supportHip, kickSupportFootWorld);
            float maximumSupportReach =
                GetLegMaximumReachLocal(supportFoot) - 0.015f;
            float supportReach = supportTargetLocal.magnitude;
            if (supportReach > maximumSupportReach)
            {
                // Keep the IK target and the measured final plant point identical.
                supportTargetLocal =
                    supportTargetLocal.normalized * maximumSupportReach;
                kickSupportFootWorld =
                    LegLocalOffsetToWorldPoint(supportHip, supportTargetLocal);
            }
        }

        private void SolveTwoBoneLeg(Transform hip, Transform knee, Transform ankle,
            Vector3 targetLocal, float footPitch, float footRoll = 0f)
        {
            // HUD pose-inspection switch: leg IK off leaves the pure Animator
            // leg pose (defaults keep stock behavior).
            if (!LegIkEnabled || !PostAnimatorEnabled)
                return;
            if (visualRoot == null || hip == null || knee == null || ankle == null)
                return;

            // targetLocal is a visual-root-space vector measured from the real hip
            // joint. TransformVector includes root scale and matches world bone lengths.
            Vector3 requestedOffsetWorld = visualRoot.TransformVector(targetLocal);
            float rawDistance = requestedOffsetWorld.magnitude;
            if (rawDistance < 0.0001f)
                return;

            // Imported Humanoid limbs do not necessarily match the synthetic rig's
            // 0.34m/0.37m lengths. Measure the live hip-knee-ankle chain instead.
            float upperLength = Vector3.Distance(hip.position, knee.position);
            float lowerLength = Vector3.Distance(knee.position, ankle.position);
            if (upperLength < 0.02f || lowerLength < 0.02f)
                return;

            float minimumReach = Mathf.Abs(upperLength - lowerLength) + 0.015f;
            float maximumReach = upperLength + lowerLength - 0.015f;
            float distance = Mathf.Clamp(rawDistance, minimumReach, maximumReach);
            Vector3 targetDirectionWorld = requestedOffsetWorld / rawDistance;
            Vector3 targetWorld = hip.position + targetDirectionWorld * distance;

            // Select a knee pole that remains anatomical throughout the stride.
            // When the lower leg swings forward, the hip-to-ankle line can become
            // parallel to visualRoot.forward. Projecting forward then collapses to
            // zero; using visualRoot.right as the fallback bends the knee sideways.
            // Character-up gives a natural raised-knee bend in that case. For a
            // planted, near-vertical shin, character-forward is the correct pole.
            Vector3 bendDirection = GetKneeBendDirection(targetDirectionWorld);

            float along = (upperLength * upperLength -
                lowerLength * lowerLength + distance * distance) /
                (2f * distance);
            float perpendicular = Mathf.Sqrt(Mathf.Max(
                0f, upperLength * upperLength - along * along));
            Vector3 desiredKneeWorld = hip.position +
                targetDirectionWorld * along + bendDirection * perpendicular;

            // Rotate each nested joint in world space. This avoids applying a
            // visual-root-local quaternion to a pivot whose parent is a rotated bone.
            Vector3 currentUpperWorld = knee.position - hip.position;
            Vector3 desiredUpperWorld = desiredKneeWorld - hip.position;
            if (currentUpperWorld.sqrMagnitude > 0.0001f &&
                desiredUpperWorld.sqrMagnitude > 0.0001f)
            {
                hip.rotation = Quaternion.FromToRotation(
                    currentUpperWorld, desiredUpperWorld) * hip.rotation;
            }

            Vector3 currentLowerWorld = ankle.position - knee.position;
            Vector3 desiredLowerWorld = targetWorld - knee.position;
            if (currentLowerWorld.sqrMagnitude > 0.0001f &&
                desiredLowerWorld.sqrMagnitude > 0.0001f)
            {
                knee.rotation = Quaternion.FromToRotation(
                    currentLowerWorld, desiredLowerWorld) * knee.rotation;
            }

            PrototypeFootSide foot = hip == leftLegPivot
                ? PrototypeFootSide.Left : PrototypeFootSide.Right;
            ankle.rotation = visualRoot.rotation *
                GetNeutralAnkleLocalRotation(foot) *
                Quaternion.Euler(footPitch, 0f, footRoll);
        }

        private Vector3 GetKneeBendDirection(Vector3 targetDirectionWorld)
        {
            // Prefer a vertical pole when the ankle target is in front of the hip.
            // This lifts the knee instead of folding it out to the side.
            Vector3 bendDirection = Vector3.ProjectOnPlane(visualRoot.up, targetDirectionWorld);
            if (bendDirection.sqrMagnitude < 0.001f)
                bendDirection = Vector3.ProjectOnPlane(visualRoot.forward, targetDirectionWorld);
            if (bendDirection.sqrMagnitude < 0.001f)
                bendDirection = Vector3.ProjectOnPlane(visualRoot.right, targetDirectionWorld);
            if (bendDirection.sqrMagnitude < 0.001f)
                bendDirection = Vector3.ProjectOnPlane(Vector3.up, targetDirectionWorld);
            return bendDirection.normalized;
        }

        private void UpdateGaitDistance(float strideLengthWorld)
        {
            if (physicsBody == null || visualRoot == null)
                return;

            // Rendered Transform is interpolated between physics ticks. Use it for gait phase.
            Vector3 currentPosition = transform.position;
            if (!hasLastGaitWorldPosition)
            {
                lastGaitWorldPosition = currentPosition;
                hasLastGaitWorldPosition = true;
                return;
            }

            Vector3 displacement = currentPosition - lastGaitWorldPosition;
            displacement.y = 0f;
            lastGaitWorldPosition = currentPosition;

            float travelledDistance = displacement.magnitude;
            gaitDistanceTravelled += travelledDistance;

            // Advance the gait by the distance actually travelled, but scale each
            // half-cycle to the player's current stride length. This keeps cadence
            // and foot travel matched at walking, jogging and sprinting speeds.
            gaitCycleProgress = Mathf.Repeat(
                gaitCycleProgress + travelledDistance /
                    (2f * Mathf.Max(0.35f, strideLengthWorld)),
                1f);
        }

        private float GetGaitHorizontalReach(
            Transform hip, Transform knee, Transform ankle, float groundHeight)
        {
            if (hip == null || knee == null || ankle == null)
                return 0f;

            // Measure this player's actual rig in world space. Keep a small reserve
            // instead of allowing the IK solver to stretch the leg to a straight line.
            float upperLength = Vector3.Distance(hip.position, knee.position);
            float lowerLength = Vector3.Distance(knee.position, ankle.position);
            float maximumReach = upperLength + lowerLength;
            if (maximumReach <= 0.04f)
                return 0f;

            float safeReach = maximumReach - Mathf.Max(0.025f, maximumReach * 0.025f);
            float verticalDistance = Mathf.Abs(hip.position.y - groundHeight);
            if (safeReach <= verticalDistance + 0.001f)
                return 0f;

            const float lateralClearance = 0.045f;
            float horizontalReachSquared = safeReach * safeReach -
                verticalDistance * verticalDistance -
                lateralClearance * lateralClearance;
            return Mathf.Sqrt(Mathf.Max(0f, horizontalReachSquared));
        }

        private float GetReachLimitedGaitStanceFraction(
            float desiredFraction, float strideLengthWorld)
        {
            if (visualRoot == null || strideLengthWorld <= 0.01f)
                return desiredFraction;

            float groundHeight = transform.position.y + footAnkleGroundOffset;
            float leftReach = GetGaitHorizontalReach(
                leftLegPivot, leftKneePivot, leftAnklePivot, groundHeight);
            float rightReach = GetGaitHorizontalReach(
                rightLegPivot, rightKneePivot, rightAnklePivot, groundHeight);
            float availableReach = Mathf.Min(leftReach, rightReach);
            if (availableReach <= 0.01f)
                return Mathf.Min(desiredFraction, 0.12f);

            float reachLimitedFraction = availableReach /
                Mathf.Max(0.01f, strideLengthWorld);
            return Mathf.Clamp(
                Mathf.Min(desiredFraction, reachLimitedFraction),
                0.12f, desiredFraction);
        }

        private float GetTurnPivotEntrySpeed()
        {
            float turnQuality = Mathf.Clamp01(
                (agilityRating * 0.65f + balanceRating * 0.35f) / 100f);
            return Mathf.Lerp(1.05f, 1.65f, turnQuality);
        }

        private float GetTimeUntilNextFootPlant(
            float phase, float strideLengthWorld, float horizontalSpeed)
        {
            if (phase < gaitStanceFraction)
                return 0f;

            float remainingSwingFraction =
                (1f - phase) / (1f - gaitStanceFraction);
            float gaitCycleSeconds =
                2f * Mathf.Max(0.35f, strideLengthWorld) /
                Mathf.Max(0.65f, horizontalSpeed);
            return Mathf.Clamp(remainingSwingFraction * gaitCycleSeconds, 0f, 0.28f);
        }

        private Vector3 PredictFootPlantWorld(
            bool leftFoot, float phase, Vector3 stepOffsetLocal,
            float strideLengthWorld, float deltaTime)
        {
            float contactTime = GetTimeUntilNextFootPlant(
                phase, strideLengthWorld, movementVelocity.magnitude);
            contactTime = Mathf.Clamp(contactTime, 0.015f, 0.28f);

            Vector3 acceleration = (movementVelocity - previousMovementVelocity) /
                Mathf.Max(0.001f, deltaTime);
            acceleration.y = 0f;
            acceleration = Vector3.ClampMagnitude(acceleration, 9.5f);

            Vector3 predictedDisplacement =
                movementVelocity * contactTime +
                0.5f * acceleration * contactTime * contactTime;
            predictedDisplacement = Vector3.ClampMagnitude(
                predictedDisplacement, 0.55f);

            Vector3 bodyPosition = transform.position;
            Transform hip = leftFoot ? leftLegPivot : rightLegPivot;
            Vector3 hipLateralOffset = hip != null
                ? hip.position - bodyPosition : Vector3.zero;
            hipLateralOffset.y = 0f;
            Vector3 bodyRight = visualRoot.right;
            bodyRight.y = 0f;
            if (bodyRight.sqrMagnitude > 0.001f)
                bodyRight.Normalize();
            hipLateralOffset = bodyRight *
                Vector3.Dot(hipLateralOffset, bodyRight);
            hipLateralOffset = Vector3.ClampMagnitude(hipLateralOffset, 0.24f);
            Vector3 predictedFoot = bodyPosition + hipLateralOffset +
                visualRoot.TransformVector(stepOffsetLocal) +
                predictedDisplacement;
            predictedFoot.y = bodyPosition.y + footAnkleGroundOffset;
            return predictedFoot;
        }

        private void ActivatePlantTurn(
            bool leftSupport, Vector3 plantedFootWorld,
            Vector3 targetForward, float requestedAngle)
        {
            if (visualRoot == null || targetForward.sqrMagnitude < 0.001f)
                return;

            targetForward.y = 0f;
            targetForward.Normalize();

            turnPivotPending = false;
            turnPivotPredictedFootPending = false;
            turnPivotActive = true;
            turnPivotLeftSupport = leftSupport;
            turnPivotTargetForward = targetForward;
            turnPivotElapsed = 0f;
            float turnQuality = Mathf.Clamp01(
                (agilityRating * 0.65f + balanceRating * 0.35f) / 100f);
            float turnAngleBlend = Mathf.InverseLerp(
                78f, 180f, Mathf.Abs(requestedAngle));
            turnPivotDuration = Mathf.Lerp(0.30f, 0.66f, turnAngleBlend) *
                Mathf.Lerp(1.12f, 0.88f, turnQuality);

            // Match the same local-rotation space used by the normal facing motor.
            // This prevents a parent/root rotation from being applied twice.
            turnPivotStartRotation = visualRoot.localRotation;
            Vector3 targetLocalForward = visualRoot.parent != null
                ? visualRoot.parent.InverseTransformDirection(turnPivotTargetForward)
                : turnPivotTargetForward;
            turnPivotTargetRotation = Quaternion.LookRotation(
                targetLocalForward, Vector3.up);
            turnPivotCooldownUntil = Time.time + turnPivotDuration + 0.30f;
            turnFacingLock = true;
            turnFacingLockUntil = Time.time + 1.05f;

            if (leftSupport)
            {
                leftFootPlanted = true;
                leftFootPlantWorld = plantedFootWorld;
                leftPreviousFootPhase = 0.28f;
            }
            else
            {
                rightFootPlanted = true;
                rightFootPlantWorld = plantedFootWorld;
                rightPreviousFootPhase = 0.28f;
            }

            Debug.Log("[TF3D][TURN] Plant pivot " +
                (leftSupport ? "LEFT" : "RIGHT") +
                "; angle=" + Mathf.Abs(requestedAngle).ToString("0") +
                "deg; contact=" + turnPivotDuration.ToString("0.00") + "s.");
        }

        private void FixedUpdate()
        {
            using (TF3DPerformanceMonitor.PlayerFixedUpdateMarker.Auto())
                FixedUpdateInternal();
        }

        private void FixedUpdateInternal()
        {
            if (physicsBody == null)
                return;

            // Rigidbody momentum can carry a player beyond a valid tactical target.
            // Keep the physical root on the playable surface and cancel only the
            // velocity component that points farther out of bounds.
            Vector3 bodyPosition = physicsBody.position;
            Vector3 boundedPosition = bodyPosition;
            boundedPosition.x = Mathf.Clamp(
                boundedPosition.x, -PlayerPhysicsHalfWidth, PlayerPhysicsHalfWidth);
            boundedPosition.z = Mathf.Clamp(
                boundedPosition.z, -PlayerPhysicsHalfLength, PlayerPhysicsHalfLength);
            if ((boundedPosition - bodyPosition).sqrMagnitude > 0.0001f)
            {
                Vector3 boundaryVelocity = physicsBody.linearVelocity;
                if ((bodyPosition.x > PlayerPhysicsHalfWidth && boundaryVelocity.x > 0f) ||
                    (bodyPosition.x < -PlayerPhysicsHalfWidth && boundaryVelocity.x < 0f))
                    boundaryVelocity.x = 0f;
                if ((bodyPosition.z > PlayerPhysicsHalfLength && boundaryVelocity.z > 0f) ||
                    (bodyPosition.z < -PlayerPhysicsHalfLength && boundaryVelocity.z < 0f))
                    boundaryVelocity.z = 0f;

                physicsBody.position = boundedPosition;
                physicsBody.linearVelocity = boundaryVelocity;
            }

            float deltaTime = Time.fixedDeltaTime;
            if (deltaTime <= 0f)
                return;

            if (controlledFallActive)
            {
                // Let collision momentum decay naturally while the visual skeleton
                // performs the fall and recovery. The motor must not fight the impact.
                Vector3 fallVelocity = physicsBody.linearVelocity;
                fallVelocity.y = 0f;
                fallVelocity = Vector3.MoveTowards(
                    fallVelocity, Vector3.zero,
                    Mathf.Lerp(1.8f, 3.8f, balanceRating / 100f) * deltaTime);
                physicsBody.linearVelocity = new Vector3(
                    fallVelocity.x, physicsBody.linearVelocity.y, fallVelocity.z);
                contactStagger = Mathf.Max(contactStagger, 0.65f);
                movementVelocity = fallVelocity;
                return;
            }

            Vector3 toTarget = targetPosition - physicsBody.position;
            toTarget.y = 0f;
            float remainingDistance = toTarget.magnitude;
            float staminaSpeedFactor = Mathf.Lerp(0.76f, 1f, staminaCondition);
            float injurySpeedFactor = injured
                ? Mathf.Lerp(1f, 0.58f, injurySeverity) : 1f;
            float effectiveMaxSpeed = movementSpeed *
                staminaSpeedFactor * injurySpeedFactor;

            float acceleration = Mathf.Lerp(4.0f, 8.0f, accelerationRating / 100f);
            float brakingDeceleration = Mathf.Lerp(5.5f, 9.0f,
                (agilityRating * 0.55f + balanceRating * 0.45f) / 100f);

            Vector3 desiredDirection = Vector3.zero;
            float desiredSpeed = 0f;
            if (remainingDistance > PlayerStoppingDistance)
            {
                desiredDirection = toTarget / remainingDistance;
                float brakingSpeed = Mathf.Sqrt(
                    2f * brakingDeceleration *
                    Mathf.Max(0f, remainingDistance - PlayerStoppingDistance));
                desiredSpeed = Mathf.Min(effectiveMaxSpeed, brakingSpeed);
            }
            movementIntentDirection = desiredDirection;

            Vector3 currentVelocity = physicsBody.linearVelocity;
            currentVelocity.y = 0f;
            float currentSpeed = currentVelocity.magnitude;

            // Slow into a sharp cut instead of instantly killing the velocity vector.
            // Agility controls how quickly the velocity can arc toward the new run lane.
            float tractionQuality = Mathf.Clamp01(
                (agilityRating * 0.52f + balanceRating * 0.48f) / 100f);
            float plantStability = 1f - Mathf.InverseLerp(
                0.045f, 0.20f, supportFootSlip);
            float turnRate = Mathf.Lerp(100f, 188f, agilityRating / 100f) *
                Mathf.Lerp(0.78f, 1.08f, tractionQuality) *
                Mathf.Lerp(0.68f, 1f, plantStability);
            if (currentSpeed > 0.12f && desiredDirection.sqrMagnitude > 0.001f)
            {
                float turnAngle = Vector3.Angle(
                    currentVelocity.normalized, desiredDirection);
                float hardCut = Mathf.InverseLerp(55f, 165f, turnAngle);
                desiredSpeed *= Mathf.Lerp(1f, 0.36f, hardCut);
            }

            // Contacts briefly reduce motor authority. The Rigidbody solver still
            // resolves the collision; balance controls how quickly the player recovers.
            float contactControl = 1f - contactStagger * 0.34f;
            desiredSpeed *= contactControl *
                Mathf.Lerp(0.86f, 1f, plantStability);

            if (turnPivotPending || turnPivotActive)
            {
                // Preparation keeps the normal gait running while momentum is reduced.
                // The actual pivot begins only once the player reaches a safe support speed.
                float turnQuality = Mathf.Clamp01(
                    (agilityRating * 0.65f + balanceRating * 0.35f) / 100f);
                float plantTurnSpeedCap = turnPivotPending
                    ? GetTurnPivotEntrySpeed()
                    : Mathf.Lerp(0.65f, 0.95f, turnQuality);
                desiredSpeed = Mathf.Min(desiredSpeed, plantTurnSpeedCap);
            }

            float response = desiredSpeed < currentSpeed - 0.05f
                ? brakingDeceleration : acceleration;
            response *= 1f - contactStagger * 0.24f;

            Vector3 desiredVelocity = desiredDirection * desiredSpeed;
            Vector3 nextVelocity;
            if (currentSpeed > 0.12f && desiredVelocity.sqrMagnitude > 0.0025f)
            {
                nextVelocity = Vector3.RotateTowards(
                    currentVelocity, desiredVelocity,
                    turnRate * Mathf.Deg2Rad * deltaTime,
                    response * deltaTime);
            }
            else
            {
                nextVelocity = Vector3.MoveTowards(
                    currentVelocity, desiredVelocity, response * deltaTime);
            }

            Vector3 velocityChange = nextVelocity - currentVelocity;
            if (velocityChange.sqrMagnitude > 0.0001f)
            {
                // Express the motor command as a real force around a reference
                // footballer mass. Stronger/heavier players retain momentum better
                // on contact; the fixed-step braking and acceleration limits remain.
                Vector3 commandedAcceleration = velocityChange / deltaTime;
                physicsBody.AddForce(
                    commandedAcceleration * 78f, ForceMode.Force);
            }

            contactStagger = Mathf.MoveTowards(contactStagger, 0f, deltaTime * 1.75f);
            movementVelocity = physicsBody.linearVelocity;
            movementVelocity.y = 0f;
        }

        // Run after Mecanim evaluation. Procedural contact IK below must be the
        // final writer to leg bones so the boot can still meet the live ball.
        private void LateUpdate()
        {
            using (TF3DPerformanceMonitor.PlayerLateUpdateMarker.Auto())
                LateUpdateInternal();
        }

        private bool ShouldUseReducedMobileAnimation()
        {
            if (comparisonModel)
                return false;
            if (mobileAnimationLodBall == null || !HybridLocomotionEnabled ||
                !HasCompleteMovementRig || RequiresFullDetailAnimation)
                return false;

            Vector3 offset = transform.position - mobileAnimationLodBall.position;
            offset.y = 0f;
            return offset.sqrMagnitude >
                PrototypeMatchController.MobileFullDetailAnimationRadiusSquared;
        }

        // Distant off-ball players keep their physics-driven translation and
        // authored Humanoid locomotion. Expensive procedural gait, two-leg IK,
        // per-joint body lean and arm correction are reserved for the active episode.
        private void UpdateReducedDetailLocomotion(float deltaTime)
        {
            float effectiveMaxSpeed = movementSpeed *
                Mathf.Lerp(0.76f, 1f, staminaCondition);
            float normalizedSpeed = Mathf.Clamp01(
                movementVelocity.magnitude / Mathf.Max(0.1f, effectiveMaxSpeed));

            locomotionAnimator.SetFloat(
                MoveSpeedParameter, normalizedSpeed, 0.12f, deltaTime);

            float accelerationLoad = Mathf.Clamp01(
                Vector3.Distance(movementVelocity, previousMovementVelocity) /
                Mathf.Max(0.01f, deltaTime) / 8.5f);
            if (normalizedSpeed > 0.68f && movementVelocity.magnitude > 3.5f)
            {
                float drain = Mathf.Lerp(0.00050f, 0.00024f, staminaRating / 100f);
                drain *= 1f + accelerationLoad * 0.60f;
                staminaCondition = Mathf.Max(
                    0.50f, staminaCondition - drain * deltaTime);
            }
            else
            {
                float recovery = Mathf.Lerp(0.00007f, 0.00014f, staminaRating / 100f);
                staminaCondition = Mathf.Min(
                    1f, staminaCondition + recovery * deltaTime);
            }

            Vector3 facing = hasExplicitFacingDirection
                ? facingDirection
                : (movementVelocity.sqrMagnitude > 0.04f
                    ? movementVelocity.normalized
                    : FacingDirection);
            facing.y = 0f;
            if (facing.sqrMagnitude > 0.001f && visualRoot != null)
            {
                Quaternion desiredRotation = Quaternion.LookRotation(
                    facing.normalized, Vector3.up);
                float agilityTurnFactor = Mathf.Lerp(
                    0.72f, 1.18f, agilityRating / 100f);
                float turnRate = Mathf.Lerp(
                    WalkTurnRate, RunTurnRate, normalizedSpeed) * agilityTurnFactor;
                visualRoot.localRotation = Quaternion.RotateTowards(
                    visualRoot.localRotation, desiredRotation, turnRate * deltaTime);
            }

            previousMovementVelocity = movementVelocity;
        }

        private void LateUpdateInternal()
        {
            float deltaTime = Time.deltaTime;
            if (deltaTime <= 0f)
                return;

            // Recache the Animator pose after Mecanim evaluation so hybrid
            // body lean is layered on this frame's animated UpperChest pose.
            bodyLeanAnimatedPoseFrame = -1;

            // Snapshot the pure Animator pose for the diagnostic comparison
            // before any post-animation writes this frame (throttled to 1 Hz).
            SampleSourcePoseDiagnostic();

            if (physicsBody != null)
            {
                Vector3 bodyVelocity = physicsBody.linearVelocity;
                movementVelocity = new Vector3(bodyVelocity.x, 0f, bodyVelocity.z);
            }

            if (ShouldUseReducedMobileAnimation())
            {
                reducedMobileAnimationActive = true;
                UpdateReducedDetailLocomotion(deltaTime);
                return;
            }

            if (reducedMobileAnimationActive)
            {
                // Mecanim has owned these bones while far from the ball. Never
                // reuse stale planted-foot world points when procedural IK resumes.
                reducedMobileAnimationActive = false;
                leftFootPlanted = false;
                rightFootPlanted = false;
                leftPreviousFootPhase = -1f;
                rightPreviousFootPhase = -1f;
                leftFootPlantSlip = 0f;
                rightFootPlantSlip = 0f;
                supportFootSlip = 0f;
                hasLastGaitWorldPosition = false;
            }

            if (kickActive || controlledFallActive || goalkeeperDiveActive)
            {
                // A kick, fall or keeper dive owns the limb rig. Do not leave a
                // queued planted turn competing with those contact animations.
                turnPivotPending = false;
                turnPivotPredictedFootPending = false;
                turnPivotActive = false;
                turnFacingLock = false;
            }

            float effectiveMaxSpeed = movementSpeed * Mathf.Lerp(0.76f, 1f, staminaCondition);
            float normalizedSpeed = Mathf.Clamp01(
                movementVelocity.magnitude / Mathf.Max(0.1f, effectiveMaxSpeed));
            if (hybridLocomotionEnabled && locomotionAnimator != null &&
                locomotionAnimator.enabled)
            {
                locomotionAnimator.SetFloat(
                    MoveSpeedParameter, normalizedSpeed, 0.12f, deltaTime);
            }

            // Stride cadence stays distance-driven, but foot contact duration is
            // limited by each player's measured hip-knee-ankle reach. A planted
            // boot must not be dragged farther than the leg can support.
            float strideBlend = Mathf.SmoothStep(0.04f, 0.96f, normalizedSpeed);
            float strideLengthWorld = Mathf.Lerp(0.40f, 1.38f, strideBlend) *
                Mathf.Lerp(0.94f, 1.06f, paceRating / 100f);
            strideLengthWorld = Mathf.Clamp(strideLengthWorld, 0.38f, 1.46f);
            float selectedStanceTarget = -1f;
            if (comparisonModel)
            {
                // Selected player only: cadence-targeted stride. Step length
                // follows actual horizontal speed at a human step frequency
                // (shorter, quicker steps when cutting or on the ball; longer
                // steps in a free sprint), so the body never travels faster
                // than the legs can plant. Stance shortens with speed so real
                // flight appears at run/sprint instead of a flat-footed shuffle.
                float horizontalSpeedSel = movementVelocity.magnitude;
                float cadenceTargetSel = Mathf.Lerp(1.9f, 4.3f,
                    Mathf.SmoothStep(0.05f, 1f, normalizedSpeed));
                float sideRatioSel = 0f;
                if (horizontalSpeedSel > 0.35f && visualRoot != null)
                {
                    float forwardAmountSel = Mathf.Abs(
                        Vector3.Dot(movementVelocity.normalized, visualRoot.forward));
                    sideRatioSel = 1f - Mathf.Clamp01(forwardAmountSel);
                }
                float maneuverSel = Mathf.Clamp01(sideRatioSel * 1.4f
                    + ((turnPivotPending || turnPivotActive) ? 0.7f : 0f)
                    + (dribbleTouchAnimationActive ? 0.55f : 0f));
                cadenceTargetSel *= 1f + 0.28f * maneuverSel;
                float cadenceStrideSel = horizontalSpeedSel /
                    Mathf.Max(cadenceTargetSel, 0.1f);
                strideLengthWorld = Mathf.Clamp(
                    cadenceStrideSel * Mathf.Lerp(0.94f, 1.06f, paceRating / 100f),
                    0.45f, 1.62f);
                selectedStanceTarget = Mathf.Lerp(0.58f, 0.36f,
                    Mathf.SmoothStep(0.10f, 0.90f, normalizedSpeed))
                    * (1f - 0.12f * maneuverSel);
            }
            float visualScaleForGait = Mathf.Max(0.65f, visualRoot != null
                ? visualRoot.lossyScale.x : 1f);

            float targetStanceFraction = selectedStanceTarget >= 0f
                ? selectedStanceTarget
                : Mathf.Lerp(
                    0.62f, 0.44f,
                    Mathf.SmoothStep(0.15f, 0.90f, normalizedSpeed));
            targetStanceFraction = GetReachLimitedGaitStanceFraction(
                targetStanceFraction, strideLengthWorld);
            gaitStanceFraction = Mathf.MoveTowards(
                gaitStanceFraction, targetStanceFraction, deltaTime * 1.8f);

            if (comparisonModel && hybridLocomotionEnabled && locomotionAnimator != null)
            {
                // Selected player only: retime the Animator clip playback to
                // the distance-driven gait cadence so torso/arm swing (from
                // the clip) and the IK legs share one step frequency instead
                // of drifting in and out of phase with each other.
                float gaitCadenceSel = strideLengthWorld > 0.01f
                    ? movementVelocity.magnitude / strideLengthWorld : 0f;
                float syncSpeedSel = Mathf.Clamp(gaitCadenceSel / 2.5f, 0.8f, 1.75f);
                float syncWeightSel = Mathf.SmoothStep(0.12f, 0.45f, normalizedSpeed);
                locomotionAnimator.speed = Mathf.Lerp(1f, syncSpeedSel, syncWeightSel);
            }

            // High-intensity running gradually consumes stamina. Better endurance
            // reduces the drain and restores the player's speed ceiling late in a match.
            float accelerationLoad = Mathf.Clamp01(
                Vector3.Distance(movementVelocity, previousMovementVelocity) /
                Mathf.Max(0.01f, deltaTime) / 8.5f);
            if (normalizedSpeed > 0.68f && movementVelocity.magnitude > 3.5f)
            {
                float drain = Mathf.Lerp(0.00050f, 0.00024f, staminaRating / 100f);
                drain *= 1f + accelerationLoad * 0.60f;
                staminaCondition = Mathf.Max(0.50f, staminaCondition - drain * deltaTime);
            }
            else
            {
                float recovery = Mathf.Lerp(0.00007f, 0.00014f, staminaRating / 100f);
                staminaCondition = Mathf.Min(1f, staminaCondition + recovery * deltaTime);
            }

            // When no explicit look direction is supplied, players naturally face
            // their travel vector. Ball carriers can move laterally while their chest
            // remains oriented toward the attacking direction.
            if (turnFacingLock)
            {
                float velocityAlignment = movementVelocity.sqrMagnitude > 0.25f
                    ? Vector3.Angle(movementVelocity.normalized, turnPivotTargetForward)
                    : 180f;
                if (velocityAlignment < 24f || Time.time >= turnFacingLockUntil)
                    turnFacingLock = false;
            }

            Vector3 facing = turnFacingLock || turnPivotActive
                ? turnPivotTargetForward
                : (hasExplicitFacingDirection
                    ? facingDirection
                    : (movementVelocity.sqrMagnitude > 0.04f
                        ? movementVelocity.normalized
                        : FacingDirection));
            facing.y = 0f;
            if (facing.sqrMagnitude > 0.001f && visualRoot != null &&
                !goalkeeperDiveActive && !controlledFallActive &&
                !dribbleTouchAnimationActive &&
                !turnPivotPending && !turnPivotActive)
            {
                Quaternion desiredRotation = Quaternion.LookRotation(
                    facing.normalized, Vector3.up);
                float agilityTurnFactor = Mathf.Lerp(0.72f, 1.18f, agilityRating / 100f);
                float turnRate = Mathf.Lerp(
                    WalkTurnRate, RunTurnRate, normalizedSpeed) * agilityTurnFactor;
                visualRoot.localRotation = Quaternion.RotateTowards(
                    visualRoot.localRotation, desiredRotation, turnRate * deltaTime);
            }

            Vector3 localVelocity = visualRoot != null
                ? visualRoot.InverseTransformDirection(movementVelocity)
                : movementVelocity;
            float forwardTravel = Mathf.Clamp(
                localVelocity.z / Mathf.Max(0.1f, effectiveMaxSpeed), -1f, 1f);
            float lateralTravel = Mathf.Clamp(
                localVelocity.x / Mathf.Max(0.1f, effectiveMaxSpeed), -1f, 1f);

            if (hasDirectionalBlend && locomotionAnimator != null &&
                locomotionAnimator.enabled)
            {
                // Directional blend input: body-local velocity scaled by the
                // recorded Walk speed (1.39 m/s), matching the blend-tree
                // child positions (walk back -1, walk +1, run +3.6). Backward
                // and side-stepping carriers therefore keep chest-up football
                // posture instead of turning their whole body to travel.
                const float walkReferenceSpeed = 1.39f;
                locomotionAnimator.SetFloat(MoveZParameter,
                    Mathf.Clamp(localVelocity.z / walkReferenceSpeed, -1.4f, 5.6f),
                    0.08f, deltaTime);
                locomotionAnimator.SetFloat(MoveXParameter,
                    Mathf.Clamp(localVelocity.x / walkReferenceSpeed, -1.4f, 1.4f),
                    0.08f, deltaTime);
            }

            UpdateGaitDistance(strideLengthWorld);
            if (turnPivotPending && movementVelocity.magnitude < 0.65f)
            {
                // Finish a queued recovery step after the Rigidbody has almost stopped.
                // This advances the visual gait only; it does not move the physics body.
                gaitCycleProgress = Mathf.Repeat(
                    gaitCycleProgress + deltaTime * 0.42f, 1f);
            }

            float stepLengthLocal = strideLengthWorld / visualScaleForGait;
            float leftPhase = Mathf.Repeat(gaitCycleProgress, 1f);
            float rightPhase = Mathf.Repeat(leftPhase + 0.5f, 1f);

            Vector3 strideDirectionLocal = localVelocity.sqrMagnitude > 0.02f
                ? localVelocity.normalized : Vector3.forward;
            strideDirectionLocal.y = 0f;
            if (strideDirectionLocal.sqrMagnitude < 0.001f)
                strideDirectionLocal = Vector3.forward;
            else
                strideDirectionLocal.Normalize();

            // Place touchdown at the same fraction of stride spent in stance.
            // During stance the pelvis advances by 2 * stride * stanceFraction,
            // so this keeps the boot equally reachable ahead of and behind the hip.
            // Clamp lateral travel before converting to visual-root local space.
            Vector3 stepOffsetWorld =
                strideDirectionLocal * (strideLengthWorld * gaitStanceFraction);
            stepOffsetWorld.x = Mathf.Clamp(
                stepOffsetWorld.x, -0.16f, 0.16f);
            Vector3 stepOffsetLocal = stepOffsetWorld / visualScaleForGait;
            bool kickPoseActive = kickActive;
            if (kickPoseActive)
                UpdateKickAnimation(deltaTime);

            if (comparisonModel && !kickPoseActive && !controlledFallActive &&
                !goalkeeperDiveActive && !dribbleTouchAnimationActive &&
                hybridLocomotionEnabled && locomotionAnimator != null && visualRoot != null)
            {
                // Selected player only: gait-synced pelvis yaw/roll applied
                // before the leg IK solves, so the planted foot stays put
                // while the pelvis rotates over it (KayKit Running_A has no
                // authored pelvis yaw, which reads as a rigid wooden torso).
                float pelvisEnvelopeSel = Mathf.SmoothStep(0.08f, 0.35f, normalizedSpeed);
                if (pelvisEnvelopeSel > 0.001f)
                {
                    Transform hipsBoneSel = locomotionAnimator.GetBoneTransform(
                        HumanBodyBones.Hips);
                    Vector3 upAxisSel = visualRoot.up;
                    Vector3 forwardAxisSel = visualRoot.forward;
                    if (hipsBoneSel != null && upAxisSel.sqrMagnitude > 0.001f &&
                        forwardAxisSel.sqrMagnitude > 0.001f)
                    {
                        float pelvisPhaseSel = leftPhase * Mathf.PI * 2f;
                        float pelvisYawSel = Mathf.Sin(pelvisPhaseSel) *
                            8.5f * pelvisEnvelopeSel;
                        float pelvisRollSel = Mathf.Sin(pelvisPhaseSel + 1.35f) *
                            3.2f * pelvisEnvelopeSel;
                        hipsBoneSel.rotation =
                            Quaternion.AngleAxis(pelvisRollSel, forwardAxisSel.normalized) *
                            Quaternion.AngleAxis(pelvisYawSel, upAxisSel.normalized) *
                            hipsBoneSel.rotation;
                    }
                }
            }

            // A sharp requested heading change first enters a braking/preparation phase.
            // Keep normal gait moving during deceleration; do not pin a foot while the
            // Rigidbody still carries enough momentum to pull the IK chain out of reach.
            if (!kickPoseActive && !controlledFallActive && !goalkeeperDiveActive &&
                !dribbleTouchAnimationActive &&
                !turnPivotPending && !turnPivotActive &&
                Time.time >= turnPivotCooldownUntil &&
                movementVelocity.magnitude >= 0.65f && visualRoot != null)
            {
                Vector3 turnIntent = hasExplicitFacingDirection
                    ? facingDirection : movementIntentDirection;
                turnIntent.y = 0f;
                if (turnIntent.sqrMagnitude > 0.001f)
                {
                    turnIntent.Normalize();
                    float requestedTurnAngle = Vector3.SignedAngle(
                        visualRoot.forward, turnIntent, Vector3.up);
                    if (Mathf.Abs(requestedTurnAngle) >= 78f)
                    {
                        turnPivotPending = true;
                        turnPivotPredictedFootPending = false;
                        turnPivotTargetForward = turnIntent;
                        turnPivotPendingAngle = requestedTurnAngle;
                        Debug.Log("[TF3D][TURN] Preparing plant turn; angle=" +
                            Mathf.Abs(requestedTurnAngle).ToString("0") +
                            "deg; braking before support-foot lock.");
                    }
                }
            }

            // While braking, track the latest tactical/facing target. Cancel stale turns
            // if the requested heading disappears or no longer needs a hard pivot.
            if (turnPivotPending && !turnPivotActive)
            {
                Vector3 currentTurnIntent = hasExplicitFacingDirection
                    ? facingDirection : movementIntentDirection;
                currentTurnIntent.y = 0f;
                if (currentTurnIntent.sqrMagnitude < 0.001f)
                {
                    turnPivotPending = false;
                    turnPivotPredictedFootPending = false;
                }
                else
                {
                    currentTurnIntent.Normalize();
                    float latestTurnAngle = Vector3.SignedAngle(
                        visualRoot.forward, currentTurnIntent, Vector3.up);
                    float targetDrift = Vector3.Angle(
                        turnPivotTargetForward, currentTurnIntent);

                    if (Mathf.Abs(latestTurnAngle) < 52f)
                    {
                        turnPivotPending = false;
                        turnPivotPredictedFootPending = false;
                    }
                    else
                    {
                        if (targetDrift > 24f)
                        {
                            turnPivotTargetForward = currentTurnIntent;
                            turnPivotPendingAngle = latestTurnAngle;
                            turnPivotPredictedFootPending = false;
                        }

                        // Only select/lock the support foot after the motor has reduced
                        // horizontal speed to a range that the two-bone leg can hold.
                        if (!turnPivotPredictedFootPending &&
                            movementVelocity.magnitude <= GetTurnPivotEntrySpeed())
                        {
                            bool leftAvailable = leftFootPlanted &&
                                leftPhase < gaitStanceFraction;
                            bool rightAvailable = rightFootPlanted &&
                                rightPhase < gaitStanceFraction;
                            bool useLeftSupport;
                            if (leftAvailable && rightAvailable)
                                useLeftSupport = leftPhase <= rightPhase;
                            else if (leftAvailable)
                                useLeftSupport = true;
                            else if (rightAvailable)
                                useLeftSupport = false;
                            else
                            {
                                float leftContactTime = GetTimeUntilNextFootPlant(
                                    leftPhase, strideLengthWorld, movementVelocity.magnitude);
                                float rightContactTime = GetTimeUntilNextFootPlant(
                                    rightPhase, strideLengthWorld, movementVelocity.magnitude);
                                useLeftSupport = leftContactTime <= rightContactTime;
                            }

                            turnPivotLeftSupport = useLeftSupport;
                            bool supportAlreadyPlanted = useLeftSupport
                                ? leftAvailable : rightAvailable;
                            if (supportAlreadyPlanted)
                            {
                                Vector3 supportWorld = useLeftSupport
                                    ? leftFootPlantWorld : rightFootPlantWorld;
                                ActivatePlantTurn(
                                    useLeftSupport, supportWorld,
                                    turnPivotTargetForward, turnPivotPendingAngle);
                            }
                            else
                            {
                                turnPivotPredictedFootWorld = PredictFootPlantWorld(
                                    useLeftSupport,
                                    useLeftSupport ? leftPhase : rightPhase,
                                    stepOffsetLocal, strideLengthWorld, deltaTime);
                                turnPivotPredictedFootPending = true;
                                Debug.Log("[TF3D][TURN] Waiting for predicted " +
                                    (useLeftSupport ? "LEFT" : "RIGHT") +
                                    " support contact at " +
                                    movementVelocity.magnitude.ToString("0.0") + "m/s.");
                            }
                        }
                    }
                }
            }

            bool finishPlantTurnThisFrame = false;
            float plantTurnProgress = 0f;
            if (turnPivotActive)
            {
                turnPivotElapsed += deltaTime;
                plantTurnProgress = Mathf.Clamp01(
                    turnPivotElapsed / Mathf.Max(0.01f, turnPivotDuration));
                float easedTurnProgress = Mathf.SmoothStep(0f, 1f, plantTurnProgress);
                visualRoot.localRotation = Quaternion.Slerp(
                    turnPivotStartRotation, turnPivotTargetRotation, easedTurnProgress);
                finishPlantTurnThisFrame = plantTurnProgress >= 1f;

                float supportPhase = 0.28f;
                float recoverySwingPhase = Mathf.Lerp(
                    gaitStanceFraction + 0.015f, 0.985f, plantTurnProgress);
                if (turnPivotLeftSupport)
                {
                    leftPhase = supportPhase;
                    rightPhase = recoverySwingPhase;
                }
                else
                {
                    rightPhase = supportPhase;
                    leftPhase = recoverySwingPhase;
                }
            }

            // Run the distance-driven two-bone solver after Mecanim even when
            // the Humanoid Animator is active. The imported clip supplies the base
            // pose; the motion pivots correct knee bend and keep each boot on the pitch.
            if (!kickPoseActive && !controlledFallActive && !goalkeeperDiveActive &&
                !dribbleTouchAnimationActive &&
                (normalizedSpeed > 0.035f || turnPivotPending || turnPivotActive) &&
                visualRoot != null)
            {
                if (turnPivotActive)
                {
                    // Hold the support boot in world space while the body rotates.
                    // The opposite leg performs one recovery step into the new lane.
                    Vector3 pivotStepLocal = visualRoot.InverseTransformDirection(
                        turnPivotTargetForward * 0.28f) / visualScaleForGait;
                    pivotStepLocal.x = Mathf.Clamp(
                        pivotStepLocal.x, -0.16f / visualScaleForGait,
                        0.16f / visualScaleForGait);

                    if (turnPivotLeftSupport)
                    {
                        leftFootPlanted = true;
                        leftPreviousFootPhase = 0.28f;
                        UpdateProceduralLeg(leftLegPivot, leftKneePivot, leftAnklePivot,
                            leftPhase, ref leftPreviousFootPhase, ref leftFootPlanted,
                            ref leftFootPlantWorld, stepOffsetLocal,
                            visualScaleForGait, normalizedSpeed);
                        UpdateProceduralLeg(rightLegPivot, rightKneePivot, rightAnklePivot,
                            rightPhase, ref rightPreviousFootPhase, ref rightFootPlanted,
                            ref rightFootPlantWorld, pivotStepLocal,
                            visualScaleForGait, normalizedSpeed);
                    }
                    else
                    {
                        rightFootPlanted = true;
                        rightPreviousFootPhase = 0.28f;
                        UpdateProceduralLeg(rightLegPivot, rightKneePivot, rightAnklePivot,
                            rightPhase, ref rightPreviousFootPhase, ref rightFootPlanted,
                            ref rightFootPlantWorld, stepOffsetLocal,
                            visualScaleForGait, normalizedSpeed);
                        UpdateProceduralLeg(leftLegPivot, leftKneePivot, leftAnklePivot,
                            leftPhase, ref leftPreviousFootPhase, ref leftFootPlanted,
                            ref leftFootPlantWorld, pivotStepLocal,
                            visualScaleForGait, normalizedSpeed);
                    }
                }
                else
                {
                    // Predict each ordinary gait touchdown from current velocity and
                    // acceleration. The foot eases toward its future ground contact
                    // throughout swing, then locks to that point through stance.
                    Vector3 leftGaitPlantPrediction = PredictFootPlantWorld(
                        true, leftPhase, stepOffsetLocal, strideLengthWorld, deltaTime);
                    Vector3 rightGaitPlantPrediction = PredictFootPlantWorld(
                        false, rightPhase, stepOffsetLocal, strideLengthWorld, deltaTime);
                    if (turnPivotPending && turnPivotPredictedFootPending)
                    {
                        if (turnPivotLeftSupport)
                            leftGaitPlantPrediction = turnPivotPredictedFootWorld;
                        else
                            rightGaitPlantPrediction = turnPivotPredictedFootWorld;
                    }

                    UpdateProceduralLeg(leftLegPivot, leftKneePivot, leftAnklePivot,
                        leftPhase, ref leftPreviousFootPhase, ref leftFootPlanted,
                        ref leftFootPlantWorld, stepOffsetLocal, visualScaleForGait,
                        normalizedSpeed, leftGaitPlantPrediction, true);
                    UpdateProceduralLeg(rightLegPivot, rightKneePivot, rightAnklePivot,
                        rightPhase, ref rightPreviousFootPhase, ref rightFootPlanted,
                        ref rightFootPlantWorld, stepOffsetLocal, visualScaleForGait,
                        normalizedSpeed, rightGaitPlantPrediction, true);
                }

                if (turnPivotPending && turnPivotPredictedFootPending)
                {
                    bool predictedSupportHasTouchedDown = turnPivotLeftSupport
                        ? leftFootPlanted && leftPhase < gaitStanceFraction
                        : rightFootPlanted && rightPhase < gaitStanceFraction;
                    if (predictedSupportHasTouchedDown)
                    {
                        Vector3 actualPlant = turnPivotLeftSupport
                            ? leftFootPlantWorld : rightFootPlantWorld;
                        ActivatePlantTurn(
                            turnPivotLeftSupport, actualPlant,
                            turnPivotTargetForward, turnPivotPendingAngle);
                    }
                }

                if (finishPlantTurnThisFrame)
                {
                    // Resume the distance-driven gait with the pivot foot in stance
                    // and the recovery foot in swing; this avoids an immediate re-cross.
                    turnPivotActive = false;
                    turnPivotPredictedFootPending = false;
                    gaitCycleProgress = turnPivotLeftSupport ? 0.28f : 0.78f;
                    leftPreviousFootPhase = turnPivotLeftSupport ? 0.28f : 0.78f;
                    rightPreviousFootPhase = turnPivotLeftSupport ? 0.78f : 0.28f;
                    turnFacingLock = true;
                    turnFacingLockUntil = Time.time + 0.85f;
                }

                leftFootPlantSlip = leftFootPlanted && leftAnklePivot != null
                    ? Vector3.Distance(leftAnklePivot.position, leftFootPlantWorld) : 0f;
                rightFootPlantSlip = rightFootPlanted && rightAnklePivot != null
                    ? Vector3.Distance(rightAnklePivot.position, rightFootPlantWorld) : 0f;
                supportFootSlip = Mathf.Max(leftFootPlantSlip, rightFootPlantSlip);
            }
            else if (!hybridLocomotionEnabled && !kickPoseActive && !controlledFallActive)
            {
                // Return both feet to a stable idle stance instead of freezing a foot
                // in mid-air when the tactical target is reached.
                leftFootPlanted = false;
                rightFootPlanted = false;
                leftFootPlantSlip = 0f;
                rightFootPlantSlip = 0f;
                supportFootSlip = 0f;
                leftPreviousFootPhase = -1f;
                rightPreviousFootPhase = -1f;
                if (leftLegPivot != null)
                    leftLegPivot.localRotation = Quaternion.Slerp(
                        leftLegPivot.localRotation, Quaternion.identity, 8f * deltaTime);
                if (rightLegPivot != null)
                    rightLegPivot.localRotation = Quaternion.Slerp(
                        rightLegPivot.localRotation, Quaternion.identity, 8f * deltaTime);
                if (leftKneePivot != null)
                    leftKneePivot.localRotation = Quaternion.Slerp(
                        leftKneePivot.localRotation, Quaternion.identity, 8f * deltaTime);
                if (rightKneePivot != null)
                    rightKneePivot.localRotation = Quaternion.Slerp(
                        rightKneePivot.localRotation, Quaternion.identity, 8f * deltaTime);
                if (leftAnklePivot != null)
                    leftAnklePivot.localRotation = Quaternion.Slerp(
                        leftAnklePivot.localRotation, Quaternion.identity, 8f * deltaTime);
                if (rightAnklePivot != null)
                    rightAnklePivot.localRotation = Quaternion.Slerp(
                        rightAnklePivot.localRotation, Quaternion.identity, 8f * deltaTime);
            }

            if (firstTouchAnimationActive && !controlledFallActive)
                UpdateFirstTouchAnimation(deltaTime);
            if (dribbleTouchAnimationActive && !controlledFallActive)
                UpdateDribbleTouchAnimation(deltaTime);

            // Arms are driven by the same distance phase as the feet, not wall-clock time.
            float gaitPhase = leftPhase * Mathf.PI * 2f;
            float stride = Mathf.Sin(gaitPhase);
            float armAmplitude = 22f * normalizedSpeed;
            float armSwing = stride * armAmplitude * forwardTravel;
            float lateralSwing = 15f * normalizedSpeed * lateralTravel;

            // Estimate horizontal acceleration in body-local space and lean only the
            // upper torso. A small counter-yaw balances lateral running and sharp cuts.
            Vector3 accelerationWorld = (movementVelocity - previousMovementVelocity) /
                Mathf.Max(0.001f, deltaTime);
            Vector3 accelerationLocal = visualRoot != null
                ? visualRoot.InverseTransformDirection(accelerationWorld)
                : accelerationWorld;
            float remainingHeadingAngle = visualRoot != null
                ? Vector3.SignedAngle(visualRoot.forward, facing.normalized, Vector3.up)
                : 0f;
            float turnAnticipation = Mathf.Clamp(remainingHeadingAngle * 0.12f, -9f, 9f);
            float bodyPitch = Mathf.Clamp(
                accelerationLocal.z * 1.55f + normalizedSpeed * 2.8f, -13f, 15f);
            float bodyRoll = Mathf.Clamp(-accelerationLocal.x * 1.85f, -12f, 12f);
            float idleBlend = 1f - Mathf.InverseLerp(0.025f, 0.16f, normalizedSpeed);
            float idlePhase = Time.time * 1.65f + ShirtNumber * 0.37f +
                (IsHome ? 0f : 1.13f);
            float idleSway = Mathf.Sin(idlePhase * 0.72f) * 1.15f * idleBlend;
            float idleBreath = (0.5f + 0.5f * Mathf.Sin(idlePhase)) *
                0.008f * idleBlend;
            float bodyYaw = Mathf.Clamp(
                lateralTravel * 5.2f + turnAnticipation, -13f, 13f);
            if (bodyLeanPivot != null && !goalkeeperDiveActive &&
                !kickPoseActive && !controlledFallActive &&
                !dribbleTouchAnimationActive)
            {
                float leftStanceProgress = Mathf.Clamp01(leftPhase / gaitStanceFraction);
                float rightStanceProgress = Mathf.Clamp01(rightPhase / gaitStanceFraction);
                float leftLandingCompression = leftPhase < gaitStanceFraction
                    ? 1f - Mathf.SmoothStep(0f, 0.20f, leftStanceProgress) : 0f;
                float rightLandingCompression = rightPhase < gaitStanceFraction
                    ? 1f - Mathf.SmoothStep(0f, 0.20f, rightStanceProgress) : 0f;
                float leftToeOffPush = leftPhase < gaitStanceFraction
                    ? Mathf.SmoothStep(0.68f, 1f, leftStanceProgress) : 0f;
                float rightToeOffPush = rightPhase < gaitStanceFraction
                    ? Mathf.SmoothStep(0.68f, 1f, rightStanceProgress) : 0f;
                float landingCompression = Mathf.Max(
                    leftLandingCompression, rightLandingCompression);
                float toeOffPush = Mathf.Max(leftToeOffPush, rightToeOffPush);
                // Selected player only: shoulders counter-rotate against the
                // gait-synced pelvis yaw above instead of the clip's rigid
                // torso line (Running_A has no authored torso yaw).
                float selectedTorsoYaw = comparisonModel
                    ? -Mathf.Sin(gaitPhase) * 7f *
                        Mathf.SmoothStep(0.08f, 0.35f, normalizedSpeed)
                    : 0f;
                Quaternion leanTarget = Quaternion.Euler(
                    bodyPitch, bodyYaw + idleSway * 0.22f + selectedTorsoYaw,
                    bodyRoll + idleSway);
                SetBodyLeanLocalRotation(Quaternion.Slerp(
                    hybridLocomotionEnabled
                        ? bodyLeanHybridLegacyRotation
                        : bodyLeanPivot.localRotation,
                    leanTarget, 1f - Mathf.Exp(-8f * deltaTime)));
                float leftSupportLoad = leftFootPlanted &&
                    leftPhase < gaitStanceFraction
                        ? 1f - 0.52f * leftToeOffPush : 0f;
                float rightSupportLoad = rightFootPlanted &&
                    rightPhase < gaitStanceFraction
                        ? 1f - 0.52f * rightToeOffPush : 0f;
                float totalSupportLoad = leftSupportLoad + rightSupportLoad;
                float lateralSupportBalance = totalSupportLoad > 0.001f
                    ? (rightSupportLoad - leftSupportLoad) / totalSupportLoad
                    : 0f;
                float pelvisSideShift = lateralSupportBalance * 0.022f *
                    Mathf.Lerp(0.35f, 1f, normalizedSpeed);
                float bodyBounce = Mathf.Abs(Mathf.Cos(gaitPhase * 2f)) *
                    0.014f * normalizedSpeed;
                float bodyDrop = 0.030f * landingCompression * normalizedSpeed;
                float pushOffRise = 0.022f * toeOffPush * normalizedSpeed;
                SetBodyLeanLocalPosition(new Vector3(
                    pelvisSideShift,
                    0.82f + bodyBounce - bodyDrop + pushOffRise + idleBreath,
                    0f));
            }

            previousMovementVelocity = movementVelocity;
            float celebration = 0f;
            if (goalCelebrationActive)
            {
                float celebrationTime = Mathf.Clamp01(
                    (Time.time - goalCelebrationStartedAt) /
                    goalCelebrationDuration);
                celebration = Mathf.Sin(celebrationTime * Mathf.PI);
                if (celebrationTime >= 1f)
                    goalCelebrationActive = false;
            }
            float leftArmAngle = Mathf.Lerp(-18f, -112f, celebration);
            float rightArmAngle = Mathf.Lerp(18f, 112f, celebration);
            float idleArmMotion = goalCelebrationActive ? 0f :
                Mathf.Sin(idlePhase * 0.72f + 0.45f) * 2.2f * idleBlend;
            float baseElbowFlex = Mathf.Lerp(11f, 40f, normalizedSpeed);
            float leftElbowFlex = baseElbowFlex + Mathf.Max(0f, -armSwing) * 0.24f;
            float rightElbowFlex = baseElbowFlex + Mathf.Max(0f, armSwing) * 0.24f;
            if (!hybridLocomotionEnabled || goalCelebrationActive)
            {
                if (leftElbowPivot != null)
                    leftElbowPivot.localRotation = Quaternion.Slerp(
                        leftElbowPivot.localRotation,
                        Quaternion.Euler(-leftElbowFlex, 0f, 0f),
                        1f - Mathf.Exp(-12f * deltaTime));
                if (rightElbowPivot != null)
                    rightElbowPivot.localRotation = Quaternion.Slerp(
                        rightElbowPivot.localRotation,
                        Quaternion.Euler(-rightElbowFlex, 0f, 0f),
                        1f - Mathf.Exp(-12f * deltaTime));
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(
                        -armSwing - lateralSwing * 0.35f + idleArmMotion, 0f, leftArmAngle);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(
                        armSwing + lateralSwing * 0.35f - idleArmMotion, 0f, rightArmAngle);
            }
            else if (comparisonModel && !kickPoseActive && !controlledFallActive &&
                !goalkeeperDiveActive && !dribbleTouchAnimationActive)
            {
                // Selected player only: arm swing and elbow flex are driven
                // from the same distance-based gait phase as the IK legs, so
                // arms stay contralateral to the legs at every speed. Elbows
                // bend deeper toward sprint (hands rising) and the arms hang
                // close to the torso instead of the clip's winged carriage;
                // the blend fades in from the clip pose above walk speed.
                float selectedArmBlend = Mathf.SmoothStep(0.04f, 0.22f, normalizedSpeed);
                float selectedArmWrite = (1f - Mathf.Exp(-12f * deltaTime)) *
                    selectedArmBlend;
                float selectedElbowBase = Mathf.Lerp(30f, 84f,
                    Mathf.SmoothStep(0.25f, 1f, normalizedSpeed));
                float leftElbowFlexSel = selectedElbowBase +
                    Mathf.Max(0f, -armSwing) * 0.30f;
                float rightElbowFlexSel = selectedElbowBase +
                    Mathf.Max(0f, armSwing) * 0.30f;
                if (leftElbowPivot != null)
                    leftElbowPivot.localRotation = Quaternion.Slerp(
                        leftElbowPivot.localRotation,
                        Quaternion.Euler(-leftElbowFlexSel, 0f, 0f),
                        selectedArmWrite);
                if (rightElbowPivot != null)
                    rightElbowPivot.localRotation = Quaternion.Slerp(
                        rightElbowPivot.localRotation,
                        Quaternion.Euler(-rightElbowFlexSel, 0f, 0f),
                        selectedArmWrite);
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Slerp(
                        leftArmPivot.localRotation,
                        Quaternion.Euler(
                            -armSwing * 1.12f - lateralSwing * 0.30f + idleArmMotion,
                            0f, -6f),
                        selectedArmWrite);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Slerp(
                        rightArmPivot.localRotation,
                        Quaternion.Euler(
                            armSwing * 1.12f + lateralSwing * 0.30f - idleArmMotion,
                            0f, 6f),
                        selectedArmWrite);
            }

            if (dribbleTouchAnimationActive)
            {
                Vector3 dribbleFacing = dribbleTouchDesiredDirection;
                dribbleFacing.y = 0f;
                float dribbleTurn = dribbleFacing.sqrMagnitude > 0.001f
                    ? Mathf.Clamp(Vector3.SignedAngle(
                        visualRoot.forward, dribbleFacing.normalized, Vector3.up),
                        -34f, 34f)
                    : 0f;
                float dribbleBrace = Mathf.Sin(
                    Mathf.Clamp01(dribbleTouchElapsed /
                        Mathf.Max(0.01f, dribbleTouchDuration)) * Mathf.PI);
                float armCounterBalance = dribbleTurn * 0.24f * dribbleBrace;
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(
                        -armSwing - 7f * dribbleBrace, 0f,
                        -22f - armCounterBalance);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(
                        armSwing + 7f * dribbleBrace, 0f,
                        22f + armCounterBalance);
            }

            if (kickPoseActive)
            {
                float brace = Mathf.Sin(
                    Mathf.Clamp01(kickElapsed / Mathf.Max(0.001f, kickDuration)) * Mathf.PI);
                float armBrace = Mathf.Lerp(8f, 18f, kickStrikePower);
                float armBalance = Mathf.Lerp(12f, 30f, kickStrikePower);
                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(
                        -armBrace * brace, 0f,
                        activeKickFoot == PrototypeFootSide.Right
                            ? -armBalance : armBalance * 0.35f);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(
                        armBrace * brace, 0f,
                        activeKickFoot == PrototypeFootSide.Left
                            ? armBalance : -armBalance * 0.35f);
                float kickElbowFlex = Mathf.Lerp(24f, 40f, kickStrikePower);
                if (leftElbowPivot != null)
                    leftElbowPivot.localRotation = Quaternion.Euler(-kickElbowFlex, 0f, 0f);
                if (rightElbowPivot != null)
                    rightElbowPivot.localRotation = Quaternion.Euler(-kickElbowFlex, 0f, 0f);
            }

            if (throwInPoseActive)
            {
                // Three continuous phases: lift the ball overhead, load it behind
                // the head with flexed elbows and a slight torso lean, then extend
                // both arms through release and finish the follow-through.
                float throwTime = Mathf.Clamp01(
                    (Time.time - throwInPoseStartedAt - throwInAlignmentDelay) /
                    throwInPoseDuration);

                float shoulderPitch;
                float shoulderSpread;
                float elbowFlex;
                float torsoPitch;
                if (throwTime < 0.24f)
                {
                    float lift = Mathf.SmoothStep(0f, 1f, throwTime / 0.24f);
                    // In this rig the upper arm hangs along local -Y. Rotation
                    // around X lifts it overhead; the small Z spread keeps both
                    // hands separated around the ball instead of making a T-pose.
                    shoulderPitch = Mathf.Lerp(0f, -112f, lift);
                    shoulderSpread = Mathf.Lerp(14f, 18f, lift);
                    elbowFlex = Mathf.Lerp(10f, 20f, lift);
                    torsoPitch = Mathf.Lerp(0f, -3f, lift);
                }
                else if (throwTime < 0.52f)
                {
                    float load = Mathf.SmoothStep(
                        0f, 1f, (throwTime - 0.24f) / 0.28f);
                    shoulderPitch = Mathf.Lerp(-112f, -190f, load);
                    shoulderSpread = Mathf.Lerp(18f, 24f, load);
                    elbowFlex = Mathf.Lerp(20f, 54f, load);
                    torsoPitch = Mathf.Lerp(-3f, -8f, load);
                }
                else if (throwTime < 0.68f)
                {
                    float drive = Mathf.SmoothStep(
                        0f, 1f, (throwTime - 0.52f) / 0.16f);
                    shoulderPitch = Mathf.Lerp(-190f, -78f, drive);
                    shoulderSpread = Mathf.Lerp(24f, 14f, drive);
                    elbowFlex = Mathf.Lerp(54f, 8f, drive);
                    torsoPitch = Mathf.Lerp(-8f, 11f, drive);
                }
                else
                {
                    float follow = Mathf.SmoothStep(
                        0f, 1f, (throwTime - 0.68f) / 0.32f);
                    shoulderPitch = Mathf.Lerp(-78f, -52f, follow);
                    shoulderSpread = Mathf.Lerp(14f, 10f, follow);
                    elbowFlex = Mathf.Lerp(8f, 4f, follow);
                    torsoPitch = Mathf.Lerp(11f, 3f, follow);
                }

                if (leftArmPivot != null)
                    leftArmPivot.localRotation = Quaternion.Euler(
                        shoulderPitch, -4f, -shoulderSpread);
                if (rightArmPivot != null)
                    rightArmPivot.localRotation = Quaternion.Euler(
                        shoulderPitch, 4f, shoulderSpread);
                if (leftElbowPivot != null)
                    leftElbowPivot.localRotation = Quaternion.Euler(-elbowFlex, 0f, -3f);
                if (rightElbowPivot != null)
                    rightElbowPivot.localRotation = Quaternion.Euler(-elbowFlex, 0f, 3f);
                if (bodyLeanPivot != null)
                {
                    SetBodyLeanLocalRotation(Quaternion.Euler(
                        torsoPitch, 0f, 0f));
                    SetBodyLeanLocalPosition(new Vector3(
                        0f, 0.82f - 0.0015f * Mathf.Abs(torsoPitch), 0f));
                }

                // Release at the end of the forward arm drive. Store the exact
                // midpoint between the two animated hand anchors for the physics
                // launch performed by the restart coroutine.
                if (!throwInReleaseTriggered && throwTime >= 0.68f)
                {
                    throwInReleaseWorldPosition = ThrowInBallHoldPosition;
                    throwInReleaseTriggered = true;
                    Debug.Log("[TF3D][THROW-IN] Two-hand release marker reached at " +
                        throwInReleaseWorldPosition + ".");
                }

                if (throwTime >= 1f)
                    throwInPoseActive = false;
            }

            if (controlledFallActive)
                UpdateControlledFallVisual(deltaTime);

            UpdateGoalkeeperDiveVisual();
            UpdateChallengeAnimation(deltaTime);
            UpdateAerialAnimation(deltaTime);

            // RUN FIX runs last: it measures the pose left by the lean and
            // leg-IK writes above and cleans up shoulders/torso on top.
            ApplyRunFix(normalizedSpeed, deltaTime);
        }
    }
}
