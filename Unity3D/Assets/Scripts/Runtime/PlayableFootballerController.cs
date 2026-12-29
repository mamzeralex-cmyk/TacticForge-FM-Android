using System;
using System.Collections.Generic;
using UnityEngine;

namespace TacticForge.Unity3D
{
    public enum PlayableSpeedMode
    {
        Idle = 0,
        Walk = 1,
        Jog = 2,
        Run = 3,
        Sprint = 4
    }

    public enum PlayablePassStyle
    {
        InsideFoot = 0,
        OutsideFoot = 1,
        ThroughBall = 2,
        Cross = 3
    }

    /// <summary>One perceived actor (teammate, opponent or goalkeeper mannequin).</summary>
    [Serializable]
    public sealed class PlayablePerceptionActor
    {
        public Transform Root;
        public bool IsOpponent;
        public bool IsGoalkeeper;
        public PrototypePlayerRole Role = PrototypePlayerRole.CentralMidfielder;
        public Vector3 HomePosition;
        [NonSerialized] public Vector3 Velocity;
        [NonSerialized] public Vector3 PreviousPosition;
        [NonSerialized] public bool Initialized;
    }

    /// <summary>
    /// Playable single-footballer controller for the reference player
    /// (Ara/MakeHuman HUMANoid, HOME #9). One component owns the three things
    /// the old model-only prototype lacked:
    ///
    ///  1. A velocity motor whose acceleration, braking and turn rate are
    ///     limited by agility/balance, so animation speed is derived from the
    ///     real rigid-body velocity every frame (no teleports, no skating:
    ///     Animator playback is retimed to the clip's recorded stride speed).
    ///  2. Physical ball ownership. The ball is never parented to the boot:
    ///     dribble touches launch it ahead of the run direction with a power
    ///     that depends on player speed, touch spacing and opponent pressure;
    ///     receiving cushions the incoming velocity into an exit touch;
    ///     passes and shots solve a launch velocity for the desired arrival
    ///     speed and only fire at the football clip's authored contact time.
    ///  3. Decisions. At 4 Hz the existing PrototypeFootballerDecisionEngine
    ///     scores pass / through / cross / shoot / dribble / shield / support
    ///     against teammates, opponents, ball and role zone; the chosen
    ///     intent is executed by (2). Removing the ball, pressure or a lane
    ///     changes the decision, which the scenario runner verifies.
    ///
    /// Ball and body integrate manually (kinematic root + analytic ball
    /// flight with drag, rolling resistance and bounce) so the same code
    /// drives the editor scenario tests deterministically and the runtime
    /// scene identically. Cost is O(actors) per fixed step at 50 Hz plus one
    /// decision build at 4 Hz: negligible next to skinning one 42k-triangle
    /// mesh, and designed for exactly one reference player.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class PlayableFootballerController : MonoBehaviour
    {
        // Recorded Ara clip ground speeds (travel / duration from the clip
        // library): Walk 1.4916 m / 1.075 s, Run 3.6532 m / 0.7333 s.
        public const float WalkClipSpeed = 1.39f;
        public const float RunClipSpeed = 4.98f;
        public const float BallRadius = 0.11f;
        private const float Gravity = 9.81f;
        private const float AirDragPerSecond = 0.09f;
        private const float GroundRollingDeceleration = 1.8f;
        private const float MaxSprintSpeed = 7.4f;

        // Authored contact times (seconds) from the Ara sports clips:
        // shoot meets the ball at 0.30 s, straight pass at 0.22 s, side
        // passes at 0.24 s. Launches happen at these moments, not at trigger.
        private const float ShootContactTime = 0.30f;
        private const float PassContactTime = 0.22f;
        private const float SidePassContactTime = 0.24f;
        private const float ReceiveContactTime = 0.16f;
        private const float HeaderContactTime = 0.32f;

        [Header("Rig")]
        public Animator AnimatorComponent;
        public Transform LeanPivot;
        public Transform Ball;

        // > 0 when the locomotion blend's top clip is a measured in-place
        // sprint clip (training mode: KayKit Running_B, matched speed
        // 7.39 m/s on the measured skeleton). The blend position already
        // encodes that speed, so playback stays at 1x instead of the legacy
        // run-only retime below. Default 0 keeps the match/test behaviour
        // (Ara Run clip retimed x1.49 toward sprint).
        public float MeasuredSprintClipSpeed;

        // Training-only step-locked dribbling: the ball's velocity changes
        // only on a detected swing-foot contact (TryTrainingStepTouch) and
        // the player slows/returns for a loose ball instead of running past
        // it. Default false: the match/test scenes keep legacy behaviour.
        public bool StepLockedDribbleEnabled;

        // Training-only CMU mocap dribble: the player runs from a real
        // motion-capture clip with root motion (applyRootMotion=true;
        // deltas applied via CmuRunMotionDriver.OnAnimatorMove) and the
        // ball is impulsed only on the clip's foot-touchdown Animation
        // Events (OnCmuStepContact) when that foot is next to the ball.
        // Legacy timer touches and the step-locked touch are fully
        // skipped while enabled; the training scene replaces them, it
        // does not layer on top.
        public bool CmuRootMotionDribbleEnabled;
        public float CmuNativeSpeed = 3.606f;
        public float CmuCruiseSpeed = 4.9f;
        public float CmuRootScale = 1f;

        // Foot-touchdown moments on the CMU clip as fractions of its
        // loop (segment frames 8 and 51 of 85 intervals: 8/85, 51/85).
        // Fallback detection only; the clip's Animation Events are the
        // primary contact source.
        public const float CmuRightContactNormalized = 0.0941f;
        public const float CmuLeftContactNormalized = 0.6000f;

        [Header("Perception")]
        public List<PlayablePerceptionActor> Actors = new List<PlayablePerceptionActor>();
        public PrototypePlayerRole Role = PrototypePlayerRole.Striker;
        public bool AiEnabled;

        [Header("Pitch (test scene)")]
        public Vector3 OwnGoalPosition = new Vector3(0f, 0f, -28f);
        public Vector3 AttackGoalPosition = new Vector3(0f, 0f, 28f);
        public float PitchHalfWidth = 20f;
        public float PitchHalfLength = 30f;

        [Header("Ratings 0-100")]
        [Range(1f, 100f)] public float PaceRating = 86f;
        [Range(1f, 100f)] public float AccelerationRating = 82f;
        [Range(1f, 100f)] public float AgilityRating = 84f;
        [Range(1f, 100f)] public float PassingRating = 84f;
        [Range(1f, 100f)] public float VisionRating = 82f;
        [Range(1f, 100f)] public float DribblingRating = 84f;
        [Range(1f, 100f)] public float ShootingRating = 85f;
        [Range(1f, 100f)] public float FirstTouchRating = 84f;
        [Range(1f, 100f)] public float ComposureRating = 82f;

        private Vector3 velocity;
        private Vector3 previousVelocity;
        private Vector3 facingDirection = Vector3.forward;
        private bool hasExplicitFacing;
        private Vector3 explicitFacingDirection = Vector3.forward;

        private Vector3 moveTarget;
        private bool hasMoveTarget;
        private PlayableSpeedMode speedMode = PlayableSpeedMode.Idle;
        private float arriveRadius = 0.35f;
        private bool dribbleTargetActive;
        private Vector3 dribbleTarget;
        private PlayableSpeedMode dribbleSpeedMode = PlayableSpeedMode.Run;

        private Vector3 ballVelocity;
        private bool hasBall;
        private bool receiveArmed;
        private Vector3 receiveExitDirection = Vector3.forward;
        private bool receiveShield;
        private float dribbleDistanceSinceTouch;
        private bool turnTouchApplied;
        private float feintCooldownUntil;
        private float actionCooldownUntil;

        private string activeAction = string.Empty;
        private float activeActionElapsed;
        private float activeActionDuration;
        private float activeActionContactTime;
        private bool activeActionContactDone;
        private Action activeActionContact;

        private float decisionTimer;
        private float turnClipCooldownUntil;
        private float gaitDistance;
        private float touchFootBallDistanceSum;
        private int touchFootBallDistanceCount;
        private Transform leftFootBone;
        private Transform rightFootBone;
        private Transform leftToeBone;
        private Transform rightToeBone;
        private Vector3 previousLeftFootPoint;
        private Vector3 previousRightFootPoint;
        private Vector3 leftFootPointVelocity;
        private Vector3 rightFootPointVelocity;
        private bool footTrackingInitialized;
        private int lastTouchFootIndex = -1;
        private float lastTouchFootTime = -10f;
        private float simTime;
        private float animatorSpeedFactor = 1f;
        private float cmuDesiredSpeed;
        private Vector3 cmuActualVelocity;
        private bool cmuEventTouchSeen;
        private float cmuLastContactTimeLeft = -10f;
        private float cmuLastContactTimeRight = -10f;
        private float cmuPrevNormalized = -1f;
        private float cmuLeanSum;
        private int cmuLeanCount;
        private float cmuSlipSum;
        private int cmuSlipCount;
        private Transform cmuHipsBone;
        private Transform cmuChestBone;

        public Vector3 Velocity { get { return velocity; } }
        public float Speed { get { return new Vector2(velocity.x, velocity.z).magnitude; } }
        public float MaxSpeed { get { return MaxSprintSpeed * Mathf.Lerp(0.82f, 1f, PaceRating / 100f); } }
        public Vector3 Facing { get { return facingDirection; } }
        public bool HasBall { get { return hasBall; } }
        public Vector3 BallPosition { get { return Ball != null ? Ball.position : Vector3.zero; } }
        public Vector3 BallVelocity { get { return ballVelocity; } }
        public bool IsActionActive { get { return activeAction.Length > 0; } }
        public string ActiveAction { get { return activeAction; } }

        // Scenario metrics (reset per test).
        public int DribbleTouchCount { get; private set; }
        public float MaxBallSeparation { get; private set; }
        public float BallSeparationTime { get; private set; }
        public float MaxSpeedObserved { get; private set; }
        public int DecisionsEvaluated { get; private set; }
        public int PassesExecuted { get; private set; }
        public int PossessionsGained { get; private set; }
        public bool LastShotScored { get; private set; }
        public float LastShotCrossingSpeed { get; private set; }
        public PrototypeFootballAction CurrentDecisionAction { get; private set; }
        public string CurrentDecisionReason { get; private set; }
        public string LastEvent { get; private set; }
        public float EstimatedFootSlipRatio { get; private set; }

        // Foot/ball contact measurements (all modes; recorded at every
        // dribble touch and while owned). Training uses them for the
        // step-locked gate below and for diagnostics/training-mode results.
        public float LastTouchFootBallDistance { get; private set; }
        public float MeanTouchFootBallDistance { get; private set; }
        public float MaxTouchFootBallDistance { get; private set; }
        public float MaxFootBallDistanceDuringDribble { get; private set; }
        public int TrainingRecoveryCount { get; private set; }
        public bool TrainingRecovering { get; private set; }

        // CMU training measurements (dribble phase only): torso lean
        // from the hips->chest bone vector, absolute stance-foot ground
        // speed while planted, and total root-motion travel.
        public float CmuTorsoLeanMean { get; private set; }
        public float CmuTorsoLeanMax { get; private set; }
        public float CmuStanceSlipMeanMps { get; private set; }
        public float CmuStanceSlipMaxMps { get; private set; }
        public float CmuRootTravel { get; private set; }
        public float CmuActualSpeed
        {
            get { return new Vector2(cmuActualVelocity.x, cmuActualVelocity.z).magnitude; }
        }

        private int AttackSign
        {
            get
            {
                float dz = AttackGoalPosition.z - OwnGoalPosition.z;
                return dz < 0f ? -1 : 1;
            }
        }

        private void Awake()
        {
            if (AnimatorComponent == null)
                AnimatorComponent = GetComponentInChildren<Animator>(true);
            if (AnimatorComponent != null)
            {
                AnimatorComponent.applyRootMotion = false;
                if (CmuRootMotionDribbleEnabled)
                    AnimatorComponent.applyRootMotion = true;
                AnimatorComponent.cullingMode = AnimatorCullingMode.AlwaysAnimate;
            }
            facingDirection = transform.forward;
            facingDirection.y = 0f;
            if (facingDirection.sqrMagnitude < 0.001f) facingDirection = Vector3.forward;
            facingDirection.Normalize();
            LastEvent = "init";
            CurrentDecisionReason = string.Empty;
        }

        private void OnEnable()
        {
            UpdateActorVelocities(0f, true);
        }

        // ------------------------------------------------------------------
        // Public commands (used by the scenario runner and by AI execution)
        // ------------------------------------------------------------------

        public void ResetForScenario()
        {
            turnTouchApplied = false;
            velocity = Vector3.zero;
            previousVelocity = Vector3.zero;
            hasMoveTarget = false;
            dribbleTargetActive = false;
            speedMode = PlayableSpeedMode.Idle;
            hasBall = false;
            receiveArmed = false;
            activeAction = string.Empty;
            activeActionContact = null;
            ballVelocity = Vector3.zero;
            hasExplicitFacing = false;
            ResetMetrics();
        }

        public void ResetMetrics()
        {
            DribbleTouchCount = 0;
            MaxBallSeparation = 0f;
            BallSeparationTime = 0f;
            MaxSpeedObserved = 0f;
            DecisionsEvaluated = 0;
            PassesExecuted = 0;
            PossessionsGained = 0;
            LastShotScored = false;
            LastShotCrossingSpeed = 0f;
            EstimatedFootSlipRatio = 0f;
            LastTouchFootBallDistance = 0f;
            MeanTouchFootBallDistance = 0f;
            MaxTouchFootBallDistance = 0f;
            MaxFootBallDistanceDuringDribble = 0f;
            TrainingRecoveryCount = 0;
            TrainingRecovering = false;
            touchFootBallDistanceSum = 0f;
            touchFootBallDistanceCount = 0;
            footTrackingInitialized = false;
            lastTouchFootIndex = -1;
            lastTouchFootTime = -10f;
            dribbleDistanceSinceTouch = 0f;
            cmuDesiredSpeed = 0f;
            cmuActualVelocity = Vector3.zero;
            cmuEventTouchSeen = false;
            cmuLastContactTimeLeft = -10f;
            cmuLastContactTimeRight = -10f;
            cmuPrevNormalized = -1f;
            cmuLeanSum = 0f;
            cmuLeanCount = 0;
            cmuSlipSum = 0f;
            cmuSlipCount = 0;
            CmuTorsoLeanMean = 0f;
            CmuTorsoLeanMax = 0f;
            CmuStanceSlipMeanMps = 0f;
            CmuStanceSlipMaxMps = 0f;
            CmuRootTravel = 0f;
        }

        public void Teleport(Vector3 position, Vector3 facing)
        {
            transform.position = new Vector3(position.x, 0f, position.z);
            velocity = Vector3.zero;
            previousVelocity = Vector3.zero;
            facing.y = 0f;
            if (facing.sqrMagnitude > 0.001f)
            {
                facingDirection = facing.normalized;
                transform.rotation = Quaternion.LookRotation(facingDirection, Vector3.up);
            }
            hasExplicitFacing = false;
            footTrackingInitialized = false;
            cmuActualVelocity = Vector3.zero;
            cmuPrevNormalized = -1f;
        }

        public void SetBallState(Vector3 position, Vector3 ballVelocityValue, bool owned)
        {
            if (Ball == null) return;
            Ball.position = position;
            ballVelocity = ballVelocityValue;
            hasBall = owned;
            if (owned)
            {
                footTrackingInitialized = false;
                lastTouchFootIndex = -1;
                lastTouchFootTime = -10f;
            }
            dribbleDistanceSinceTouch = 0f;
        }

        public void ApplyExternalBallVelocity(Vector3 newBallVelocity)
        {
            ballVelocity = newBallVelocity;
            hasBall = false;
            receiveArmed = true;
        }

        public void CommandMoveTo(Vector3 target, PlayableSpeedMode mode, float arrive = 0.35f)
        {
            moveTarget = new Vector3(
                Mathf.Clamp(target.x, -PitchHalfWidth, PitchHalfWidth), 0f,
                Mathf.Clamp(target.z, -PitchHalfLength, PitchHalfLength));
            hasMoveTarget = true;
            dribbleTargetActive = false;
            speedMode = mode;
            arriveRadius = arrive;
            hasExplicitFacing = false;
        }

        public void CommandDribbleTo(Vector3 target, PlayableSpeedMode mode)
        {
            dribbleTarget = new Vector3(
                Mathf.Clamp(target.x, -PitchHalfWidth, PitchHalfWidth), 0f,
                Mathf.Clamp(target.z, -PitchHalfLength, PitchHalfLength));
            dribbleTargetActive = true;
            hasMoveTarget = false;
            dribbleSpeedMode = mode;
            hasExplicitFacing = false;
        }

        public void CommandStop()
        {
            hasMoveTarget = false;
            dribbleTargetActive = false;
            speedMode = PlayableSpeedMode.Idle;
        }

        public void CommandFace(Vector3 direction)
        {
            direction.y = 0f;
            if (direction.sqrMagnitude < 0.001f) return;
            explicitFacingDirection = direction.normalized;
            hasExplicitFacing = true;
        }

        public void CommandReceive(Vector3 exitDirection, bool shield)
        {
            exitDirection.y = 0f;
            receiveExitDirection = exitDirection.sqrMagnitude > 0.001f
                ? exitDirection.normalized : Vector3.forward;
            receiveShield = shield;
            receiveArmed = true;
        }

        public bool CommandPassTo(Vector3 targetPoint, PlayablePassStyle style, float power = 1f)
        {
            if (IsActionActive || simTime < actionCooldownUntil) return false;
            if (!HasBallOrBallAtFeetClose()) return false;
            Vector3 dir = targetPoint - BallPosition;
            dir.y = 0f;
            if (dir.sqrMagnitude < 0.04f) return false;
            dir.Normalize();
            CommandStop();
            CommandFace(dir);
            facingDirection = dir;
            transform.rotation = Quaternion.LookRotation(dir, Vector3.up);

            string trigger;
            float contactTime;
            float duration;
            SelectPassClip(dir, style, out trigger, out contactTime, out duration);
            Vector3 launchTarget = targetPoint;
            PlayablePassStyle capturedStyle = style;
            float capturedPower = power;
            TriggerAction(trigger, "Pass", duration, contactTime, delegate
            {
                LaunchGroundPass(launchTarget, capturedStyle, capturedPower);
                PassesExecuted++;
                hasBall = false;
                actionCooldownUntil = simTime + 0.55f;
                LastEvent = "pass " + capturedStyle + " launched";
            });
            return true;
        }

        public bool CommandCrossTo(Vector3 targetPoint)
        {
            if (IsActionActive || simTime < actionCooldownUntil) return false;
            if (!HasBallOrBallAtFeetClose()) return false;
            Vector3 dir = targetPoint - BallPosition;
            dir.y = 0f;
            if (dir.sqrMagnitude < 0.04f) return false;
            dir.Normalize();
            CommandStop();
            CommandFace(dir);
            facingDirection = dir;
            transform.rotation = Quaternion.LookRotation(dir, Vector3.up);
            Vector3 launchTarget = targetPoint;
            TriggerAction("PassForward", "Cross", 0.75f, SidePassContactTime, delegate
            {
                LaunchCross(launchTarget);
                PassesExecuted++;
                hasBall = false;
                actionCooldownUntil = simTime + 0.55f;
                LastEvent = "cross launched";
            });
            return true;
        }

        public bool CommandShootAt(Vector3 targetPoint, float power = 1f)
        {
            if (IsActionActive || simTime < actionCooldownUntil) return false;
            if (!HasBallOrBallAtFeetClose()) return false;
            Vector3 dir = targetPoint - BallPosition;
            if (dir.sqrMagnitude < 0.04f) return false;
            CommandStop();
            Vector3 flatDir = dir; flatDir.y = 0f; flatDir.Normalize();
            CommandFace(flatDir);
            facingDirection = flatDir;
            transform.rotation = Quaternion.LookRotation(flatDir, Vector3.up);
            Vector3 launchTarget = targetPoint;
            float capturedPower = power;
            TriggerAction("Shoot", "Shoot", 0.95f, ShootContactTime, delegate
            {
                LaunchShot(launchTarget, capturedPower);
                hasBall = false;
                actionCooldownUntil = simTime + 0.8f;
                LastEvent = "shot launched";
            });
            return true;
        }

        public bool CommandHeader(Vector3 exitDirection)
        {
            if (IsActionActive) return false;
            if (Ball == null) return false;
            exitDirection.y = 0f;
            if (exitDirection.sqrMagnitude < 0.001f) exitDirection = facingDirection;
            Vector3 exit = exitDirection.normalized;
            TriggerAction("Header", "Header", 0.8f, HeaderContactTime, delegate
            {
                if (Ball != null)
                {
                    ballVelocity = exit * 7.5f + Vector3.up * 2.2f;
                    hasBall = false;
                }
                LastEvent = "header contact";
            });
            return true;
        }

        // ------------------------------------------------------------------
        // Simulation
        // ------------------------------------------------------------------

        private void FixedUpdate()
        {
            SimulateStep(Time.fixedDeltaTime);
        }

        public void SimulateStep(float dt)
        {
            if (dt <= 0f) return;
            simTime += dt;
            UpdateActorVelocities(dt, false);

            if (AiEnabled && !IsActionActive)
            {
                decisionTimer -= dt;
                if (decisionTimer <= 0f)
                {
                    decisionTimer = 0.25f;
                    DecideAndExecute();
                }
            }

            Vector3 desiredDirection;
            float desiredSpeed;
            ComputeDesiredMotion(dt, out desiredDirection, out desiredSpeed);
            if (CmuRootMotionDribbleEnabled)
            {
                // In CMU mode the clip's root motion is the translation
                // source: clamp the wish speed to the cruise band; the
                // animator playback rate follows it in UpdateAnimation.
                cmuDesiredSpeed = Mathf.Clamp(desiredSpeed, 0f,
                    CmuCruiseSpeed + 0.7f);
            }

            // Motor: accelerate / brake / rotate toward the desired velocity
            // with agility-limited turn rate (sharp cuts slow the player).
            Vector3 currentVelocity = velocity;
            float currentSpeed = currentVelocity.magnitude;
            float acceleration = Mathf.Lerp(3.6f, 7.6f, AccelerationRating / 100f);
            float braking = Mathf.Lerp(5.0f, 8.6f, AgilityRating / 100f);
            float response = desiredSpeed < currentSpeed - 0.05f ? braking : acceleration;
            Vector3 desiredVelocity = desiredDirection * desiredSpeed;
            Vector3 nextVelocity;
            if (currentSpeed > 0.12f && desiredVelocity.sqrMagnitude > 0.0025f)
            {
                float turnRate = Mathf.Lerp(95f, 185f, AgilityRating / 100f);
                if (desiredSpeed < 0.1f) turnRate *= 0.55f;
                nextVelocity = Vector3.RotateTowards(currentVelocity, desiredVelocity,
                    turnRate * Mathf.Deg2Rad * dt, response * dt);
            }
            else
            {
                nextVelocity = Vector3.MoveTowards(currentVelocity, desiredVelocity, response * dt);
            }
            velocity = nextVelocity;
            velocity.y = 0f;

            if (!CmuRootMotionDribbleEnabled)
            {
                Vector3 newPosition = transform.position + velocity * dt;
                newPosition.x = Mathf.Clamp(newPosition.x, -PitchHalfWidth, PitchHalfWidth);
                newPosition.z = Mathf.Clamp(newPosition.z, -PitchHalfLength, PitchHalfLength);
                newPosition.y = 0f;
                transform.position = newPosition;
            }
            else
            {
                // Root motion (OnCmuAnimatorMove) already translated the
                // player this step; only keep it inside the pitch.
                Vector3 clamped = transform.position;
                clamped.x = Mathf.Clamp(clamped.x, -PitchHalfWidth, PitchHalfWidth);
                clamped.z = Mathf.Clamp(clamped.z, -PitchHalfLength, PitchHalfLength);
                clamped.y = 0f;
                transform.position = clamped;
            }

            UpdateFacing(dt);
            IntegrateBall(dt);
            UpdateBallControl(dt);
            AdvanceAction(dt);
            UpdateAnimation(dt);

            float speed = Speed;
            if (speed > MaxSpeedObserved) MaxSpeedObserved = speed;
            previousVelocity = velocity;
        }

        private void ComputeDesiredMotion(float dt, out Vector3 desiredDirection, out float desiredSpeed)
        {
            desiredDirection = Vector3.zero;
            desiredSpeed = 0f;

            // Receiving a loose ball takes priority: run to the predicted
            // intercept point instead of chasing the ball's current position.
            if (!hasBall && Ball != null && receiveArmed && !IsActionActive)
            {
                Vector3 intercept = PredictInterceptPoint(2.2f);
                Vector3 toBall = intercept - transform.position;
                toBall.y = 0f;
                float dist = toBall.magnitude;
                if (dist > 0.05f)
                {
                    desiredDirection = toBall / dist;
                    float ballSpeed = new Vector2(ballVelocity.x, ballVelocity.z).magnitude;
                    desiredSpeed = dist > 3.5f || ballSpeed > 5f
                        ? MaxSpeed
                        : SpeedForMode(PlayableSpeedMode.Run);
                    if (dist < arriveRadius * 0.6f) desiredSpeed = Mathf.Min(desiredSpeed, 1.6f);
                    speedMode = desiredSpeed > SpeedForMode(PlayableSpeedMode.Run)
                        ? PlayableSpeedMode.Sprint : PlayableSpeedMode.Run;
                    return;
                }
            }

            Vector3 target;
            PlayableSpeedMode mode;
            bool dribbling = false;
            if (dribbleTargetActive)
            {
                target = dribbleTarget;
                mode = dribbleSpeedMode;
                dribbling = true;
            }
            else if (hasMoveTarget)
            {
                target = moveTarget;
                mode = speedMode;
            }
            else
            {
                return;
            }

            Vector3 toTarget = target - transform.position;
            toTarget.y = 0f;
            float remaining = toTarget.magnitude;
            float arrive = dribbling ? 0.45f : arriveRadius;
            if (remaining <= arrive)
            {
                if (!dribbling) hasMoveTarget = false;
                else dribbleTargetActive = false;
                return;
            }
            desiredDirection = toTarget / remaining;
            float cruise = SpeedForMode(mode);
            if (dribbling && hasBall)
                cruise *= PressureSpeedFactor();
            float brakingSpeed = Mathf.Sqrt(2f * brakingDecel() *
                Mathf.Max(0f, remaining - arrive));
            desiredSpeed = dribbling
                ? Mathf.Min(cruise, Mathf.Max(brakingSpeed, cruise * 0.45f))
                : Mathf.Min(cruise, brakingSpeed);
            if (IsActionActive && activeAction != "Receive")
                desiredSpeed *= 0.15f;

            if (dribbling && hasBall && Ball != null)
            {
                Vector3 toBallNow = Ball.position - transform.position;
                toBallNow.y = 0f;
                float ballSeparationNow = toBallNow.magnitude;
                float turnAngleNow = Vector3.SignedAngle(
                    facingDirection, desiredDirection, Vector3.up);
                if (CmuRootMotionDribbleEnabled)
                {
                    // CMU straight-lane pace control (replaces the legacy
                    // governor and the step-locked recovery): stay beside
                    // the ball's pace, never outrun it by more than a
                    // step, and steer back toward it when it drifts wide
                    // or drops behind. No touches are issued here; ball
                    // impulses come only from foot-contact events.
                    Vector3 laneDir = desiredDirection;
                    Vector3 laneSide = Vector3.Cross(Vector3.up, laneDir);
                    float along = Vector3.Dot(toBallNow, laneDir);
                    float lateral = Vector3.Dot(toBallNow, laneSide);
                    float ballAlongSpeed = Vector2.Dot(
                        new Vector2(ballVelocity.x, ballVelocity.z),
                        new Vector2(laneDir.x, laneDir.z));
                    float target = Mathf.Min(cruise, CmuCruiseSpeed);
                    if (along > 1.25f)
                        target = Mathf.Min(cruise + 0.7f, CmuCruiseSpeed + 0.7f);
                    else if (along < 0.45f)
                        target = Mathf.Clamp(ballAlongSpeed + 0.25f, 2.4f, target);
                    desiredSpeed = target;
                    Vector3 steer = laneDir +
                        laneSide * Mathf.Clamp(lateral * 0.55f, -0.55f, 0.55f);
                    if (along < 0.1f && ballSeparationNow > 0.05f)
                        steer += (toBallNow / ballSeparationNow) * 0.55f;
                    if (steer.sqrMagnitude > 0.001f)
                        desiredDirection = steer.normalized;
                    return;
                }
                if (StepLockedDribbleEnabled)
                {
                    // Training step-locked dribble: keep the ball in the
                    // swing-foot pocket. Loose ball -> run to its intercept
                    // point (from behind, along the dribble lane) and slow
                    // near it so a foot, not the body, regains control.
                    // Close ball -> never outrun the ball by more than a
                    // step's worth of pace, and stay light in turns so the
                    // next swing foot reaches it. No timer touches here:
                    // UpdateDribble only impulses on foot contact.
                    float ballSpeedNow = new Vector2(ballVelocity.x, ballVelocity.z).magnitude;
                    if (ballSeparationNow > 1.0f)
                    {
                        if (!TrainingRecovering)
                            TrainingRecoveryCount++;
                        TrainingRecovering = true;
                        Vector3 intercept = PredictInterceptPoint(1.8f);
                        Vector3 recoveryPoint = intercept - desiredDirection * 0.35f;
                        recoveryPoint.y = 0f;
                        Vector3 toRecovery = recoveryPoint - transform.position;
                        toRecovery.y = 0f;
                        float recoveryDist = toRecovery.magnitude;
                        if (recoveryDist > 0.05f)
                        {
                            desiredDirection = toRecovery / recoveryDist;
                            if (recoveryDist > 3f)
                            {
                                desiredSpeed = Mathf.Max(cruise,
                                    Mathf.Min(MaxSpeed, ballSpeedNow + 2.0f));
                            }
                            else if (recoveryDist > 1.2f)
                            {
                                desiredSpeed = Mathf.Min(
                                    Mathf.Max(cruise, ballSpeedNow + 1.2f),
                                    SpeedForMode(PlayableSpeedMode.Run));
                            }
                            else
                            {
                                desiredSpeed = Mathf.Min(desiredSpeed, 2.4f);
                            }
                        }
                    }
                    else
                    {
                        TrainingRecovering = false;
                        if (ballSeparationNow > 0.55f)
                        {
                            float ballAlongDir = Vector2.Dot(
                                new Vector2(ballVelocity.x, ballVelocity.z),
                                new Vector2(desiredDirection.x, desiredDirection.z));
                            desiredSpeed = Mathf.Min(desiredSpeed,
                                Mathf.Max(0.9f, ballAlongDir) + 0.75f);
                            Vector3 toBallDir = toBallNow / ballSeparationNow;
                            if (Vector3.Dot(desiredDirection, toBallDir) < 0.92f)
                            {
                                desiredDirection = (desiredDirection * 0.7f +
                                    toBallDir * 0.3f).normalized;
                            }
                        }
                        if (Mathf.Abs(turnAngleNow) > 100f)
                            desiredSpeed = Mathf.Min(desiredSpeed, 2.2f);
                        else if (Mathf.Abs(turnAngleNow) > 55f)
                            desiredSpeed = Mathf.Min(desiredSpeed, 3.4f);
                    }
                }
                else if (ballSeparationNow > 1.7f)
                {
                    // The owned ball ran loose (heavy touch, tackle): go back
                    // and collect it instead of sprinting away from it.
                    desiredDirection = toBallNow / ballSeparationNow;
                    desiredSpeed = Mathf.Min(cruise, 4.0f);
                }
                else if (ballSeparationNow > 0.55f)
                {
                    // Pace governor: while the owned ball is within stride
                    // reach, never demand more speed than the ball itself
                    // has (+1.6 m/s). This kills the run-through failure
                    // (soft first touch, player accelerates past the ball
                    // and must loop back metres to collect it) at every
                    // pace: at sprint the ball's pace after a touch exceeds
                    // cruise so the governor never binds; during
                    // acceleration it binds continuously and the pair
                    // leapfrog faster touch by touch.
                    float ballSpeedNow = new Vector2(ballVelocity.x, ballVelocity.z).magnitude;
                    desiredSpeed = Mathf.Min(desiredSpeed, ballSpeedNow + 1.6f);
                }
                else if (Mathf.Abs(turnAngleNow) > 100f && !turnTouchApplied)
                {
                    // Turning with the ball: stay light on the first step so
                    // the wrap-around touch (UpdateDribble) can roll the ball
                    // around the body instead of leaving it behind.
                    desiredSpeed = Mathf.Min(desiredSpeed, 0.9f);
                }
            }

            // Opponent avoidance: bend the run lane away from the nearest
            // marker and, with the ball, trigger a feint touch when beaten.
            desiredDirection = AvoidOpponents(desiredDirection, dribbling);
            if (dribbling && hasBall)
                TryFeint(desiredDirection);
        }

        private float brakingDecel()
        {
            return Mathf.Lerp(5.0f, 8.6f, AgilityRating / 100f);
        }

        private float SpeedForMode(PlayableSpeedMode mode)
        {
            float max = MaxSpeed;
            switch (mode)
            {
                case PlayableSpeedMode.Walk: return Mathf.Min(1.55f, max * 0.24f);
                case PlayableSpeedMode.Jog: return Mathf.Min(3.1f, max * 0.45f);
                case PlayableSpeedMode.Run: return Mathf.Min(5.3f, max * 0.72f);
                case PlayableSpeedMode.Sprint: return max;
                default: return 0f;
            }
        }

        private float PressureSpeedFactor()
        {
            float nearest = NearestOpponentDistance(out _);
            if (nearest < 1.3f) return 0.55f;
            if (nearest < 2.2f) return 0.78f;
            return 1f;
        }

        private Vector3 AvoidOpponents(Vector3 desiredDirection, bool dribbling)
        {
            Vector3 result = desiredDirection;
            Vector3 pos = transform.position;
            for (int i = 0; i < Actors.Count; i++)
            {
                PlayablePerceptionActor actor = Actors[i];
                if (actor == null || actor.Root == null || !actor.IsOpponent) continue;
                Vector3 future = actor.Root.position + actor.Velocity * 0.45f;
                Vector3 toOpp = future - pos;
                toOpp.y = 0f;
                float dist = toOpp.magnitude;
                float range = 2.0f + Speed * 0.35f;
                if (dist > range || dist < 0.001f) continue;
                Vector3 dirToOpp = toOpp / dist;
                float ahead = Vector3.Dot(desiredDirection, dirToOpp);
                if (ahead < 0.15f) continue;
                float strength = (1f - dist / range) * ahead;
                Vector3 side = Vector3.Cross(Vector3.up, dirToOpp);
                float sideSign = Vector3.Dot(side, result) >= 0f ? 1f : -1f;
                // Steer around the marker on the side with more pitch space.
                float spaceRight = PitchHalfWidth - pos.x;
                float spaceLeft = pos.x + PitchHalfWidth;
                Vector3 steerSide = side * sideSign;
                if (Vector3.Dot(steerSide, Vector3.right) > 0f && spaceRight < 2.5f) steerSide = -steerSide;
                if (Vector3.Dot(steerSide, Vector3.right) < 0f && spaceLeft < 2.5f) steerSide = -steerSide;
                result += steerSide * strength * 1.7f - dirToOpp * strength * 0.45f;
            }
            if (result.sqrMagnitude < 0.001f) return desiredDirection;
            result.Normalize();
            return result;
        }

        private void TryFeint(Vector3 desiredDirection)
        {
            if (simTime < feintCooldownUntil || IsActionActive) return;
            float nearest = NearestOpponentDistance(out Vector3 nearestPos);
            if (nearest > 1.7f || Speed < 1.8f) return;
            Vector3 toOpp = nearestPos - transform.position;
            toOpp.y = 0f;
            if (toOpp.sqrMagnitude < 0.001f) return;
            Vector3 side = Vector3.Cross(Vector3.up, toOpp.normalized);
            float spaceRight = PitchHalfWidth - transform.position.x;
            float spaceLeft = transform.position.x + PitchHalfWidth;
            if (spaceRight < spaceLeft) side = -side;
            Vector3 feintDir = (desiredDirection * 0.35f + side * 0.95f).normalized;
            // Shoulder-drop: body shapes one way (turn clip), touch goes the other.
            string trigger = Vector3.Dot(side, Vector3.Cross(Vector3.up, facingDirection)) > 0f
                ? "TurnLeft45" : "TurnRight45";
            TriggerAction(trigger, "Feint", 0.95f, 0.22f, delegate
            {
                ApplyDribbleTouch(feintDir, 1f);
                LastEvent = "feint touch away from pressure";
            });
            feintCooldownUntil = simTime + 1.6f;
        }

        private void UpdateFacing(float dt)
        {
            Vector3 desired = facingDirection;
            bool explicitNow = hasExplicitFacing;
            if (IsActionActive && (activeAction == "Pass" || activeAction == "Cross" ||
                activeAction == "Shoot" || activeAction == "Header"))
            {
                desired = explicitFacingDirection;
                explicitNow = true;
            }
            else if (explicitNow)
            {
                desired = explicitFacingDirection;
            }
            else if (Speed > 0.25f)
            {
                desired = velocity.normalized;
            }
            desired.y = 0f;
            if (desired.sqrMagnitude < 0.001f) return;
            desired.Normalize();

            float angle = Vector3.SignedAngle(facingDirection, desired, Vector3.up);
            // Sharp reorientation at low speed plays the authored turn clips
            // (45/90/180 in place) instead of snapping the root.
            if (Mathf.Abs(angle) >= 62f && Speed < 1.5f && !IsActionActive &&
                simTime >= turnClipCooldownUntil)
            {
                string trigger = TurnTriggerForAngle(angle);
                TriggerAction(trigger, "Turn", Mathf.Abs(angle) > 135f ? 1.8f : 0.95f, 999f, null);
                turnClipCooldownUntil = simTime + 2.2f;
            }
            float turnRate = Mathf.Lerp(120f, 240f, AgilityRating / 100f) *
                (Speed > 3f ? 0.62f : 1f);
            if (IsActionActive && activeAction == "Turn")
                turnRate = Mathf.Abs(angle) / Mathf.Max(0.4f, activeActionDuration) * 1.15f;
            facingDirection = RotateTowardsAngle(facingDirection, desired, turnRate * dt);
            transform.rotation = Quaternion.LookRotation(facingDirection, Vector3.up);
        }

        private static string TurnTriggerForAngle(float signedAngle)
        {
            float abs = Mathf.Abs(signedAngle);
            bool left = signedAngle > 0f;
            if (abs > 135f) return left ? "TurnLeft180" : "TurnRight180";
            if (abs > 67f) return left ? "TurnLeft90" : "TurnRight90";
            return left ? "TurnLeft45" : "TurnRight45";
        }

        private static Vector3 RotateTowardsAngle(Vector3 from, Vector3 to, float maxDegrees)
        {
            float angle = Vector3.SignedAngle(from, to, Vector3.up);
            float clamped = Mathf.Clamp(angle, -maxDegrees, maxDegrees);
            return Quaternion.AngleAxis(clamped, Vector3.up) * from;
        }

        private void IntegrateBall(float dt)
        {
            if (Ball == null) return;
            Vector3 pos = Ball.position;
            Vector3 vel = ballVelocity;

            bool grounded = pos.y <= BallRadius + 0.02f && vel.y <= 0.05f;
            vel *= Mathf.Exp(-AirDragPerSecond * dt);
            vel.y -= Gravity * dt;
            pos += vel * dt;

            if (pos.y < BallRadius)
            {
                pos.y = BallRadius;
                if (vel.y < 0f)
                {
                    vel.y = -vel.y * 0.52f;
                    if (Mathf.Abs(vel.y) < 0.65f) vel.y = 0f;
                }
            }
            grounded = pos.y <= BallRadius + 0.02f;
            if (grounded)
            {
                Vector2 flat = new Vector2(vel.x, vel.z);
                float speed = flat.magnitude;
                float nextSpeed = Mathf.Max(0f, speed - GroundRollingDeceleration * dt);
                if (speed > 0.001f)
                {
                    flat = flat / speed * nextSpeed;
                    vel.x = flat.x;
                    vel.z = flat.y;
                }
                vel.y = 0f;
            }

            // Pitch walls (goal line is open only inside the goal mouth).
            if (pos.x < -PitchHalfWidth + BallRadius)
            {
                pos.x = -PitchHalfWidth + BallRadius;
                vel.x = Mathf.Abs(vel.x) * 0.45f;
            }
            else if (pos.x > PitchHalfWidth - BallRadius)
            {
                pos.x = PitchHalfWidth - BallRadius;
                vel.x = -Mathf.Abs(vel.x) * 0.45f;
            }

            float sign = AttackSign;
            float goalZ = AttackGoalPosition.z;
            float goalX = AttackGoalPosition.x;
            bool crossingAttack = sign > 0 ? pos.z >= goalZ : pos.z <= goalZ;
            bool wasInside = sign > 0
                ? (pos.z - vel.z * dt) < goalZ
                : (pos.z - vel.z * dt) > goalZ;
            if (crossingAttack && wasInside)
            {
                bool inMouth = Mathf.Abs(pos.x - goalX) <= 3.66f - BallRadius &&
                    pos.y - BallRadius <= 2.44f;
                if (inMouth)
                {
                    LastShotScored = true;
                    LastShotCrossingSpeed = new Vector2(vel.x, vel.z).magnitude;
                    LastEvent = "GOAL at " + new Vector2(vel.x, vel.z).magnitude.ToString("0.0") + " m/s";
                    // Let the ball run into the net area decelerating fast.
                    vel *= 0.35f;
                    pos.z = goalZ + sign * 0.9f;
                }
                else
                {
                    pos.z = goalZ - sign * BallRadius;
                    vel.z = -vel.z * 0.45f;
                }
            }
            if (sign > 0 ? pos.z < -PitchHalfLength + BallRadius
                         : pos.z > PitchHalfLength - BallRadius)
            {
                pos.z = sign > 0
                    ? -PitchHalfLength + BallRadius
                    : PitchHalfLength - BallRadius;
                vel.z = Mathf.Abs(vel.z) * 3f * 0.15f * sign;
            }

            ballVelocity = vel;
            Ball.position = pos;
            if (Ball.rotation != Quaternion.identity)
            {
                Vector3 axis = Vector3.Cross(Vector3.up, new Vector3(vel.x, 0f, vel.z));
                if (axis.sqrMagnitude > 0.001f && grounded)
                    Ball.Rotate(axis.normalized, new Vector2(vel.x, vel.z).magnitude / BallRadius * Mathf.Rad2Deg * dt, Space.World);
            }
        }

        private void UpdateBallControl(float dt)
        {
            if (Ball == null) return;
            Vector3 ballPos = Ball.position;
            Vector3 toBall = ballPos - transform.position;
            toBall.y = 0f;
            float separation = toBall.magnitude;

            if (hasBall)
            {
                if (separation > MaxBallSeparation) MaxBallSeparation = separation;
                if (separation > 2.8f) BallSeparationTime += dt;
                UpdateTrainingFootTracking(dt);
                UpdateDribble(dt);
                return;
            }

            // Body block: a free ball striking the capsule deflects instead
            // of passing through the player.
            float ballFlatSpeed = new Vector2(ballVelocity.x, ballVelocity.z).magnitude;
            if (separation < 0.34f && ballPos.y < 1.7f && ballFlatSpeed > 1.2f && !receiveArmed)
            {
                Vector3 normal = separation > 0.01f ? toBall / separation : -facingDirection;
                Vector3 reflected = Vector3.Reflect(ballVelocity, normal);
                ballVelocity = reflected * 0.38f;
                ballVelocity.y = Mathf.Max(ballVelocity.y, 0.4f);
                LastEvent = "body block";
                return;
            }

            if (!receiveArmed || IsActionActive) return;
            float receiveRadius = ballPos.y < 0.75f ? 0.62f
                : ballPos.y < 1.55f ? 0.58f : 0.52f;
            if (separation > receiveRadius) return;

            bool aerial = ballPos.y >= 1.55f;
            bool chest = !aerial && ballPos.y >= 0.75f;
            Vector3 exitDir = receiveExitDirection;
            if (receiveShield)
            {
                Vector3 awayFromBall = transform.position - ballPos;
                awayFromBall.y = 0f;
                if (awayFromBall.sqrMagnitude > 0.001f)
                {
                    // Ball taken on the far side from the nearest opponent:
                    // receiver's back to pressure, exit touch past its shoulder.
                    exitDir = (exitDir * 0.35f + awayFromBall.normalized * 0.65f).normalized;
                }
            }
            string trigger = aerial ? "Header" : chest ? "ChestControl" : "Receive";
            string actionName = aerial ? "Header" : chest ? "Chest" : "Receive";
            float duration = aerial ? 0.8f : chest ? 0.9f : 0.7f;
            float contactTime = aerial ? HeaderContactTime : ReceiveContactTime;
            Vector3 capturedExit = exitDir;
            bool capturedAerial = aerial;
            TriggerAction(trigger, actionName, duration, contactTime, delegate
            {
                // Cushion: kill most incoming pace, then play the exit touch
                // in the chosen direction at first-touch quality speed.
                float cushion = Mathf.Lerp(1.1f, 2.4f, FirstTouchRating / 100f);
                Vector3 exitVelocity = capturedExit * cushion + velocity * 0.42f;
                if (capturedAerial)
                    exitVelocity += Vector3.up * 1.6f;
                ballVelocity = exitVelocity;
                hasBall = true;
                footTrackingInitialized = false;
                lastTouchFootIndex = -1;
                lastTouchFootTime = -10f;
                PossessionsGained++;
                receiveArmed = false;
                dribbleDistanceSinceTouch = 0f;
                actionCooldownUntil = simTime + 0.35f;
                LastEvent = (capturedAerial ? "header control" : "receive") +
                    " exit " + capturedExit;
            });
        }

        private void UpdateDribble(float dt)
        {
            if (CmuRootMotionDribbleEnabled)
            {
                // CMU training dribble: touches come only from the clip's
                // foot-touchdown events (OnCmuStepContact). The legacy
                // distance-timer touch and the step-locked touch are both
                // disabled in this mode.
                return;
            }
            float speed = Speed;
            dribbleDistanceSinceTouch += speed * dt;
            float nearest = NearestOpponentDistance(out _);
            float pressure = nearest < 1.4f ? 1f : nearest < 2.6f ? 0.55f : 0f;
            // Touch spacing grows with pace (long touches at sprint, short
            // close-control touches under pressure). First touch after a
            // receive is short so possession is secured before opening up.
            float spacing = Mathf.Clamp(0.8f + speed * 0.17f, 0.9f, 2.1f);
            spacing *= 1f - pressure * 0.38f;
            spacing *= Mathf.Lerp(1.12f, 0.88f, DribblingRating / 100f);
            if (DribbleTouchCount == 0) spacing *= 0.62f;

            Vector3 desiredDir = dribbleTargetActive
                ? (dribbleTarget - transform.position)
                : (hasMoveTarget ? moveTarget - transform.position : velocity);
            desiredDir.y = 0f;
            if (desiredDir.sqrMagnitude < 0.001f) desiredDir = facingDirection;
            desiredDir.Normalize();
            if (speed > 0.4f) desiredDir = AvoidOpponents(desiredDir, true);

            Vector3 ballPos = Ball.position;
            Vector3 toBallFlat = ballPos - transform.position;
            toBallFlat.y = 0f;
            float ballSeparation = toBallFlat.magnitude;
            float turnAngle = Vector3.SignedAngle(facingDirection, desiredDir, Vector3.up);

            if (StepLockedDribbleEnabled)
            {
                // No distance-timer touches in training: the ball keeps the
                // velocity of the last foot contact (matched to the run)
                // until the next swing foot reaches it.
                if (speed > 0.25f && !IsActionActive)
                    TryTrainingStepTouch(desiredDir, turnAngle);
                return;
            }

            // Turn with the ball at the feet: roll one diagonal wrap-around
            // touch around the body toward the new lane, instead of running
            // away from a stationary ball (the classic failure of scripted
            // 180s). Re-arms once the body has come round.
            if (Mathf.Abs(turnAngle) < 40f) turnTouchApplied = false;
            if (Mathf.Abs(turnAngle) > 100f && !turnTouchApplied &&
                ballSeparation < 0.95f && speed < 3f && !IsActionActive)
            {
                Vector3 side = Vector3.Cross(Vector3.up, desiredDir).normalized;
                float spaceRight = PitchHalfWidth - transform.position.x;
                float spaceLeft = transform.position.x + PitchHalfWidth;
                if (spaceLeft > spaceRight) side = -side;
                Vector3 wrapDir = (desiredDir * 0.82f + side * 0.55f).normalized;
                ApplyDribbleTouch(wrapDir, 0.85f);
                turnTouchApplied = true;
                return;
            }

            // Touch direction blends body facing with travel direction, so a
            // ball played into the stride is pushed where the chest points
            // when cutting, and where the run goes when sprinting straight.
            Vector3 touchDir = desiredDir;
            if (Mathf.Abs(turnAngle) > 75f)
                touchDir = (facingDirection + desiredDir).normalized;

            Vector3 controlPoint = transform.position + facingDirection * 0.42f;
            float ballAheadOfBody = Vector3.Dot(toBallFlat, facingDirection);
            float ballDistance = Vector3.Distance(
                new Vector3(ballPos.x, 0f, ballPos.z),
                new Vector3(controlPoint.x, 0f, controlPoint.z));

            bool dueByDistance = dribbleDistanceSinceTouch >= spacing;
            bool ballClose = ballDistance < 1.5f &&
                (ballAheadOfBody > -0.35f || ballSeparation < 1.2f);
            if (speed < 0.25f)
            {
                // Standing with the ball: leave it at the feet. Repeated
                // standing touches would only jitter the ball and inflate
                // the touch count the scenario metrics report.
                return;
            }
            if (dueByDistance && ballClose && !IsActionActive)
            {
                ApplyDribbleTouch(touchDir, 1f);
            }
        }

        // Foot contact point between ankle and toes (midfoot). The bones
        // are cached after first resolve; null bones retry next step.
        private bool TryGetFootContactPoints(out Vector3 leftPoint, out Vector3 rightPoint)
        {
            leftPoint = Vector3.zero;
            rightPoint = Vector3.zero;
            if (AnimatorComponent == null)
                return false;
            if (leftFootBone == null)
                leftFootBone = AnimatorComponent.GetBoneTransform(HumanBodyBones.LeftFoot);
            if (rightFootBone == null)
                rightFootBone = AnimatorComponent.GetBoneTransform(HumanBodyBones.RightFoot);
            if (leftToeBone == null)
                leftToeBone = AnimatorComponent.GetBoneTransform(HumanBodyBones.LeftToes);
            if (rightToeBone == null)
                rightToeBone = AnimatorComponent.GetBoneTransform(HumanBodyBones.RightToes);
            if (leftFootBone == null || rightFootBone == null)
                return false;
            leftPoint = leftToeBone != null
                ? Vector3.Lerp(leftFootBone.position, leftToeBone.position, 0.55f)
                : leftFootBone.position;
            rightPoint = rightToeBone != null
                ? Vector3.Lerp(rightFootBone.position, rightToeBone.position, 0.55f)
                : rightFootBone.position;
            return true;
        }

        // Runs once per owned-ball step before UpdateDribble: foot-point
        // velocities (swing vs stance), the max foot-to-ball distance while
        // dribbling, and a real stance-slip estimate (stance foot world
        // speed relative to root speed) used in training instead of the
        // legacy nominal-speed estimate in UpdateAnimation.
        private void UpdateTrainingFootTracking(float dt)
        {
            Vector3 leftPoint;
            Vector3 rightPoint;
            if (!TryGetFootContactPoints(out leftPoint, out rightPoint))
            {
                footTrackingInitialized = false;
                leftFootPointVelocity = Vector3.zero;
                rightFootPointVelocity = Vector3.zero;
                return;
            }
            if (footTrackingInitialized && dt > 0f)
            {
                leftFootPointVelocity = (leftPoint - previousLeftFootPoint) / dt;
                rightFootPointVelocity = (rightPoint - previousRightFootPoint) / dt;
            }
            else
            {
                leftFootPointVelocity = Vector3.zero;
                rightFootPointVelocity = Vector3.zero;
            }
            previousLeftFootPoint = leftPoint;
            previousRightFootPoint = rightPoint;
            footTrackingInitialized = true;

            if (Ball == null)
                return;

            if (Speed > 0.45f && !IsActionActive)
            {
                float nearest = Mathf.Min(
                    Vector3.Distance(leftPoint, Ball.position),
                    Vector3.Distance(rightPoint, Ball.position));
                if (nearest > MaxFootBallDistanceDuringDribble)
                    MaxFootBallDistanceDuringDribble = nearest;
            }

            if (CmuRootMotionDribbleEnabled && Speed > 1.2f && !IsActionActive)
            {
                if (cmuHipsBone == null)
                    cmuHipsBone = AnimatorComponent.GetBoneTransform(
                        HumanBodyBones.Hips);
                if (cmuChestBone == null)
                {
                    cmuChestBone = AnimatorComponent.GetBoneTransform(
                        HumanBodyBones.Chest);
                    if (cmuChestBone == null)
                        cmuChestBone = AnimatorComponent.GetBoneTransform(
                            HumanBodyBones.UpperChest);
                }
                if (cmuHipsBone != null && cmuChestBone != null)
                {
                    Vector3 torso = cmuChestBone.position - cmuHipsBone.position;
                    if (torso.sqrMagnitude > 0.0001f)
                    {
                        float lean = Vector3.Angle(
                            Vector3.up, torso.normalized);
                        cmuLeanSum += lean;
                        cmuLeanCount++;
                        CmuTorsoLeanMean = cmuLeanSum /
                            Mathf.Max(1, cmuLeanCount);
                        if (lean > CmuTorsoLeanMax)
                            CmuTorsoLeanMax = lean;
                    }
                }
            }

            if ((StepLockedDribbleEnabled || CmuRootMotionDribbleEnabled) &&
                Speed > 1.2f && !IsActionActive)
            {
                Vector3 sideAxis = Vector3.Cross(Vector3.up, facingDirection);
                for (int foot = 0; foot < 2; foot++)
                {
                    Vector3 point = foot == 0 ? leftPoint : rightPoint;
                    Vector3 pointVelocity = foot == 0
                        ? leftFootPointVelocity : rightFootPointVelocity;
                    if (point.y > 0.20f)
                        continue;
                    float relLongitudinal = Vector3.Dot(
                        pointVelocity - velocity, facingDirection);
                    float relLateral = Vector3.Dot(
                        pointVelocity - velocity, sideAxis);
                    // Stance: planted foot moves backward relative to root.
                    if (relLongitudinal > -0.35f || Mathf.Abs(relLateral) > 1.2f)
                        continue;
                    float slip = new Vector2(pointVelocity.x, pointVelocity.z).magnitude / Speed;
                    EstimatedFootSlipRatio = Mathf.Lerp(EstimatedFootSlipRatio, slip, 0.3f);
                    if (CmuRootMotionDribbleEnabled)
                    {
                        float stanceSpeed = new Vector2(
                            pointVelocity.x, pointVelocity.z).magnitude;
                        cmuSlipSum += stanceSpeed;
                        cmuSlipCount++;
                        CmuStanceSlipMeanMps = cmuSlipSum /
                            Mathf.Max(1, cmuSlipCount);
                        if (stanceSpeed > CmuStanceSlipMaxMps)
                            CmuStanceSlipMaxMps = stanceSpeed;
                    }
                }
            }
        }

        // Records the foot-to-ball distance for one touch (footIndex 0/1,
        // or -1 for the nearer foot). Returns -1 when no rig is available.
        private float RecordTouchFootDistance(int footIndex)
        {
            Vector3 leftPoint;
            Vector3 rightPoint;
            if (Ball == null || !TryGetFootContactPoints(out leftPoint, out rightPoint))
                return -1f;
            float distance;
            if (footIndex == 0)
                distance = Vector3.Distance(leftPoint, Ball.position);
            else if (footIndex == 1)
                distance = Vector3.Distance(rightPoint, Ball.position);
            else
                distance = Mathf.Min(
                    Vector3.Distance(leftPoint, Ball.position),
                    Vector3.Distance(rightPoint, Ball.position));
            LastTouchFootBallDistance = distance;
            touchFootBallDistanceSum += distance;
            touchFootBallDistanceCount++;
            MeanTouchFootBallDistance = touchFootBallDistanceSum /
                Mathf.Max(1, touchFootBallDistanceCount);
            if (distance > MaxTouchFootBallDistance)
                MaxTouchFootBallDistance = distance;
            return distance;
        }

        // Training dribble touch: fires only when a swing foot (moving
        // forward relative to the root, low, closing on the ball) reaches
        // the ball inside the pocket ahead of the body. Feet alternate.
        // The impulse matches the player's current run velocity along the
        // dribble lane plus a small step lead, so between touches the ball
        // travels with the player instead of rolling away on its own, and
        // in a turn the lane (and lead) already bend with the next steps.
        private bool TryTrainingStepTouch(Vector3 desiredDir, float turnAngle)
        {
            if (!footTrackingInitialized || IsActionActive || Ball == null)
                return false;
            float speed = Speed;
            if (speed < 0.45f)
                return false;
            if (simTime - lastTouchFootTime < 0.14f)
                return false;

            Vector3 ballPos = Ball.position;
            if (ballPos.y > 0.55f)
                return false;

            Vector3 sideAxis = Vector3.Cross(Vector3.up, facingDirection);
            int bestFoot = -1;
            float bestDistance = float.MaxValue;
            Vector3 bestPoint = Vector3.zero;
            for (int foot = 0; foot < 2; foot++)
            {
                if (foot == lastTouchFootIndex &&
                    simTime - lastTouchFootTime < 0.45f)
                    continue;
                Vector3 point = foot == 0 ? previousLeftFootPoint : previousRightFootPoint;
                Vector3 pointVelocity = foot == 0
                    ? leftFootPointVelocity : rightFootPointVelocity;
                if (point.y > 0.50f)
                    continue;
                Vector3 toBall = ballPos - point;
                float distance = toBall.magnitude;
                if (distance > 0.42f || distance >= bestDistance)
                    continue;
                Vector3 fromRoot = point - transform.position;
                fromRoot.y = 0f;
                float longitudinal = Vector3.Dot(fromRoot, facingDirection);
                if (longitudinal < -0.15f || longitudinal > 1.0f)
                    continue;
                if (Mathf.Abs(Vector3.Dot(fromRoot, sideAxis)) > 0.45f)
                    continue;
                Vector3 relativeVelocity = pointVelocity - velocity;
                float forwardSwing = Vector3.Dot(relativeVelocity, facingDirection);
                if (forwardSwing < 0.55f)
                    continue;
                Vector3 toBallFlat = toBall;
                toBallFlat.y = 0f;
                if (toBallFlat.sqrMagnitude < 0.0001f)
                    continue;
                float closing = Vector3.Dot(
                    pointVelocity - ballVelocity, toBallFlat.normalized);
                if (closing < 0.15f)
                    continue;
                bestFoot = foot;
                bestDistance = distance;
                bestPoint = point;
            }
            if (bestFoot < 0)
                return false;

            Vector3 footToBall = ballPos - bestPoint;
            footToBall.y = 0f;
            Vector3 touchDir = desiredDir;
            if (footToBall.sqrMagnitude > 0.0001f)
            {
                touchDir = (desiredDir * 0.65f +
                    footToBall.normalized * 0.35f).normalized;
            }
            float playerAlongDir = Vector3.Dot(velocity, touchDir);
            float lead = Mathf.Clamp(0.38f + speed * 0.045f, 0.42f, 0.72f);
            if (Mathf.Abs(turnAngle) > 50f)
                lead *= 0.55f;
            if (TrainingRecovering)
                lead *= 0.75f;
            float touchSpeed = Mathf.Clamp(playerAlongDir + lead, 0.85f, speed + 0.85f);
            ballVelocity = touchDir * touchSpeed;
            ballVelocity.y = 0f;
            dribbleDistanceSinceTouch = 0f;
            DribbleTouchCount++;
            lastTouchFootIndex = bestFoot;
            lastTouchFootTime = simTime;
            RecordTouchFootDistance(bestFoot);
            LastEvent = "training foot touch " + (bestFoot == 0 ? "L" : "R") +
                " foot-ball " + bestDistance.ToString("0.00") + "m" +
                " speed " + touchSpeed.ToString("0.0");
            return true;
        }

        // Root-motion delta for this animator step (CMU training mode).
        // Called by CmuRunMotionDriver.OnAnimatorMove on the Animator
        // GameObject; translates the player root by the clip's own XZ
        // travel so the planted feet keep the ground they were captured
        // on. Y is dropped: the humanoid pose carries the bob.
        public void OnCmuAnimatorMove(Animator animator)
        {
            if (!CmuRootMotionDribbleEnabled || animator == null)
                return;
            Vector3 delta = animator.deltaPosition;
            delta.y = 0f;
            delta *= CmuRootScale;
            if (delta.sqrMagnitude < 1e-10f)
                return;
            Vector3 pos = transform.position + delta;
            pos.x = Mathf.Clamp(pos.x, -PitchHalfWidth, PitchHalfWidth);
            pos.z = Mathf.Clamp(pos.z, -PitchHalfLength, PitchHalfLength);
            pos.y = 0f;
            transform.position = pos;
            CmuRootTravel += delta.magnitude;
            float dt = Mathf.Max(Time.deltaTime, 0.0001f);
            Vector3 frameVelocity = delta / dt;
            cmuActualVelocity = Vector3.Lerp(cmuActualVelocity,
                frameVelocity, 0.35f);
            cmuActualVelocity.y = 0f;
        }

        // Animation Event from the CMU clip (forwarded by
        // CmuRunMotionDriver): the named foot's touchdown frame. The
        // ball is impulsed only when that foot is low and next to it.
        public void OnCmuStepContact(string foot)
        {
            int footIndex = string.Equals(foot, "Left",
                System.StringComparison.OrdinalIgnoreCase) ? 0 : 1;
            TryCmuContact(footIndex, true);
        }

        private bool TryCmuContact(int footIndex, bool fromEvent)
        {
            if (!CmuRootMotionDribbleEnabled || !hasBall || Ball == null)
                return false;
            if (IsActionActive || Speed < 0.8f)
                return false;
            float lastTime = footIndex == 0
                ? cmuLastContactTimeLeft : cmuLastContactTimeRight;
            if (simTime - lastTime < 0.18f)
                return false;
            Vector3 ballPos = Ball.position;
            if (ballPos.y > 0.5f)
                return false;
            Vector3 leftPoint;
            Vector3 rightPoint;
            if (!TryGetFootContactPoints(out leftPoint, out rightPoint))
                return false;
            Vector3 point = footIndex == 0 ? leftPoint : rightPoint;
            if (point.y > 0.45f)
                return false;
            float distance = Vector3.Distance(point, ballPos);
            if (distance > 0.62f)
                return false;

            Vector3 footToBall = ballPos - point;
            footToBall.y = 0f;
            Vector3 touchDir = facingDirection;
            if (footToBall.sqrMagnitude > 0.0001f)
            {
                touchDir = (facingDirection * 0.75f +
                    footToBall.normalized * 0.45f).normalized;
            }
            float playerAlongDir = Vector3.Dot(cmuActualVelocity, touchDir);
            if (playerAlongDir < 0.4f)
                playerAlongDir = Vector3.Dot(velocity, touchDir);
            float touchSpeed = Mathf.Clamp(playerAlongDir + 0.55f, 1.8f,
                CmuCruiseSpeed + 1.0f);
            ballVelocity = touchDir * touchSpeed;
            ballVelocity.y = 0f;
            dribbleDistanceSinceTouch = 0f;
            DribbleTouchCount++;
            if (footIndex == 0)
                cmuLastContactTimeLeft = simTime;
            else
                cmuLastContactTimeRight = simTime;
            if (fromEvent)
                cmuEventTouchSeen = true;
            RecordTouchFootDistance(footIndex);
            LastEvent = "cmu foot touch " + (footIndex == 0 ? "L" : "R") +
                " foot-ball " + distance.ToString("0.00") + "m" +
                " speed " + touchSpeed.ToString("0.0") +
                (fromEvent ? " (event)" : " (normalized-time)");
            return true;
        }

        // Fallback contact detection from the locomotion state's
        // normalized time (thresholds = the touchdown frames above), in
        // case the clip's Animation Events do not fire. Once an event
        // touch has succeeded, events are authoritative and this stays
        // silent so a touch is never doubled.
        private void UpdateCmuContactFallback()
        {
            if (!hasBall || IsActionActive || Speed < 0.8f)
            {
                cmuPrevNormalized = -1f;
                return;
            }
            AnimatorStateInfo state =
                AnimatorComponent.GetCurrentAnimatorStateInfo(0);
            float frac = state.normalizedTime -
                Mathf.Floor(state.normalizedTime);
            if (cmuPrevNormalized >= 0f && !cmuEventTouchSeen)
            {
                if (CrossedThreshold(cmuPrevNormalized, frac,
                        CmuRightContactNormalized))
                    TryCmuContact(1, false);
                if (CrossedThreshold(cmuPrevNormalized, frac,
                        CmuLeftContactNormalized))
                    TryCmuContact(0, false);
            }
            cmuPrevNormalized = frac;
        }

        private static bool CrossedThreshold(float prev, float now, float threshold)
        {
            if (now >= prev)
                return prev < threshold && now >= threshold;
            // Wrapped past the loop end: a threshold sits in the seam.
            return prev < threshold || now >= threshold;
        }

        private void ApplyDribbleTouch(Vector3 direction, float powerScale)
        {
            if (Ball == null) return;
            direction.y = 0f;
            if (direction.sqrMagnitude < 0.001f) direction = facingDirection;
            direction.Normalize();
            float touchFootBallDistance = RecordTouchFootDistance(-1);
            float speed = Speed;
            float nearest = NearestOpponentDistance(out _);
            // The ball leaves the foot only slightly faster than the player
            // runs: rolling resistance (1.8 m/s^2) then settles it back to
            // stride distance within a fraction of a second, so separation
            // stays bounded at any pace and during acceleration. (The old
            // speed*1.12+0.85 formula launched the ball +2.3 m/s clear at
            // sprint; CI measured 17.45 m separation.) Under pressure the
            // lead shrinks: short touches keep the ball glued to the feet.
            float lead = Mathf.Lerp(0.55f, 1.35f,
                Mathf.Clamp01(speed / Mathf.Max(1f, MaxSpeed)));
            if (nearest < 1.4f) lead *= 0.5f;
            else if (nearest < 2.6f) lead *= 0.78f;
            float firstTouchFactor = DribbleTouchCount == 0 ? 0.75f : 1f;
            float touchSpeed = Mathf.Clamp(
                (speed + lead) * firstTouchFactor * powerScale, 0.8f, 12f);
            ballVelocity = direction * touchSpeed;
            ballVelocity.y = 0f;
            dribbleDistanceSinceTouch = 0f;
            DribbleTouchCount++;
            LastEvent = "dribble touch #" + DribbleTouchCount +
                " speed " + touchSpeed.ToString("0.0") +
                (touchFootBallDistance >= 0f
                    ? " foot-ball " + touchFootBallDistance.ToString("0.00") + "m"
                    : "");
        }

        private void AdvanceAction(float dt)
        {
            if (!IsActionActive) return;
            activeActionElapsed += dt;
            if (!activeActionContactDone && activeActionContact != null &&
                activeActionElapsed >= activeActionContactTime)
            {
                activeActionContactDone = true;
                Action contact = activeActionContact;
                activeActionContact = null;
                contact();
            }
            if (activeActionElapsed >= activeActionDuration)
            {
                activeAction = string.Empty;
                activeActionContact = null;
                if (AnimatorComponent != null) AnimatorComponent.speed = 1f;
            }
        }

        private bool TriggerAction(string trigger, string actionName,
            float duration, float contactTime, Action contact)
        {
            if (IsActionActive) return false;
            activeAction = actionName;
            activeActionElapsed = 0f;
            activeActionDuration = duration;
            activeActionContactTime = contactTime;
            activeActionContactDone = false;
            activeActionContact = contact;
            if (AnimatorComponent != null && AnimatorComponent.runtimeAnimatorController != null)
            {
                AnimatorComponent.SetTrigger(Animator.StringToHash(trigger));
                AnimatorComponent.speed = 1f;
            }
            return true;
        }

        private void SelectPassClip(Vector3 dir, PlayablePassStyle style,
            out string trigger, out float contactTime, out float duration)
        {
            duration = 0.7f;
            contactTime = PassContactTime;
            trigger = "Pass";
            if (style == PlayablePassStyle.OutsideFoot)
            {
                // The Ara library has no dedicated outside-foot take; the
                // straight pass clip is used with the ball launched off the
                // outside of the boot (contact offset in LaunchGroundPass).
                return;
            }
            Vector3 local = transform.InverseTransformDirection(dir);
            local.y = 0f;
            if (local.sqrMagnitude < 0.001f) return;
            float angle = Vector3.SignedAngle(Vector3.forward, local.normalized, Vector3.up);
            if (Mathf.Abs(angle) <= 38f)
            {
                trigger = "Pass";
                duration = 0.7f;
                contactTime = PassContactTime;
            }
            else if (local.x < -0.35f)
            {
                trigger = "PassLeft";
                duration = 0.75f;
                contactTime = SidePassContactTime;
            }
            else if (local.x > 0.35f)
            {
                trigger = "PassRight";
                duration = 0.75f;
                contactTime = SidePassContactTime;
            }
            else
            {
                trigger = "PassForward";
                duration = 0.75f;
                contactTime = SidePassContactTime;
            }
        }

        private void LaunchGroundPass(Vector3 targetPoint, PlayablePassStyle style, float power)
        {
            if (Ball == null) return;
            Vector3 from = Ball.position;
            Vector3 to = targetPoint - from;
            to.y = 0f;
            float distance = to.magnitude;
            if (distance < 0.05f) return;
            Vector3 dir = to / distance;
            float arrivalSpeed;
            switch (style)
            {
                case PlayablePassStyle.ThroughBall:
                    arrivalSpeed = 9.5f * power;
                    break;
                case PlayablePassStyle.OutsideFoot:
                    arrivalSpeed = 5.0f * power;
                    break;
                case PlayablePassStyle.Cross:
                    arrivalSpeed = 8.0f * power;
                    break;
                default:
                    arrivalSpeed = 6.5f * power;
                    break;
            }
            // Compensate rolling resistance + drag so the ball arrives at the
            // requested pace instead of dying two metres short.
            float launchSpeed = Mathf.Clamp(arrivalSpeed * 1.28f + distance * 0.12f, 3.5f, 26f);
            Vector3 launchDir = dir;
            if (style == PlayablePassStyle.OutsideFoot)
            {
                // Outside-of-boot contact: launch slightly across the body.
                Vector3 right = Vector3.Cross(Vector3.up, dir);
                launchDir = (dir + right * 0.10f).normalized;
            }
            ballVelocity = launchDir * launchSpeed + velocity * 0.22f;
            ballVelocity.y = 0f;
            Ball.position = new Vector3(from.x, BallRadius, from.z);
        }

        private void LaunchCross(Vector3 targetPoint)
        {
            if (Ball == null) return;
            Vector3 from = Ball.position;
            Vector3 flat = targetPoint - from;
            float distance = new Vector2(flat.x, flat.z).magnitude;
            float flightTime = Mathf.Clamp(distance / 13f, 0.8f, 1.9f);
            Vector3 horizontal = flat;
            horizontal.y = 0f;
            horizontal = horizontal.normalized * (distance / flightTime * 1.08f);
            float vy = (0.5f * Gravity * flightTime +
                (targetPoint.y - from.y)) / flightTime;
            ballVelocity = horizontal + Vector3.up * vy + velocity * 0.15f;
            Ball.position = new Vector3(from.x, Mathf.Max(from.y, BallRadius), from.z);
        }

        private void LaunchShot(Vector3 targetPoint, float power)
        {
            if (Ball == null) return;
            Vector3 from = Ball.position;
            Vector3 dir = targetPoint - from;
            float distance = dir.magnitude;
            if (distance < 0.05f) return;
            dir.Normalize();
            float speed = Mathf.Clamp(17f + distance * 0.55f, 19f, 31f) * power;
            ballVelocity = dir * speed + velocity * 0.12f;
            Ball.position = new Vector3(from.x, Mathf.Max(from.y, BallRadius), from.z);
        }

        private bool HasBallOrBallAtFeetClose()
        {
            if (Ball == null) return false;
            if (hasBall) return true;
            Vector3 toBall = Ball.position - transform.position;
            toBall.y = 0f;
            return toBall.magnitude < 0.85f && Ball.position.y < 0.9f;
        }

        private Vector3 PredictInterceptPoint(float horizonSeconds)
        {
            if (Ball == null) return transform.position;
            // Simulate the ball (gravity, drag, bounce, rolling) forward and
            // pick the earliest point the player can reach at sprint speed.
            Vector3 pos = Ball.position;
            Vector3 vel = ballVelocity;
            float step = 0.08f;
            Vector3 best = pos;
            float bestTime = float.MaxValue;
            float maxSpeed = MaxSpeed;
            for (float t = step; t <= horizonSeconds; t += step)
            {
                vel *= Mathf.Exp(-AirDragPerSecond * step);
                vel.y -= Gravity * step;
                pos += vel * step;
                if (pos.y < BallRadius)
                {
                    pos.y = BallRadius;
                    if (vel.y < 0f) vel.y = Math.Abs(vel.y) < 0.65f ? 0f : -vel.y * 0.52f;
                    if (pos.y <= BallRadius + 0.02f)
                    {
                        Vector2 flat = new Vector2(vel.x, vel.z);
                        float flatSpeed = flat.magnitude;
                        float nextSpeed = Mathf.Max(0f, flatSpeed - GroundRollingDeceleration * step);
                        if (flatSpeed > 0.001f)
                        {
                            flat = flat / flatSpeed * nextSpeed;
                            vel.x = flat.x; vel.z = flat.y;
                        }
                        vel.y = 0f;
                    }
                }
                Vector2 flatPos = new Vector2(pos.x - transform.position.x, pos.z - transform.position.z);
                float reachSpeed = flatPos.magnitude / t;
                if (reachSpeed <= maxSpeed && t < bestTime)
                {
                    bestTime = t;
                    best = pos;
                }
            }
            if (bestTime == float.MaxValue)
            {
                // Ball cannot be reached inside the horizon: go to where it stops.
                float guard = 0f;
                while (new Vector2(vel.x, vel.z).magnitude > 0.05f && guard < 8f)
                {
                    vel *= Mathf.Exp(-AirDragPerSecond * step);
                    vel.y -= Gravity * step;
                    pos += vel * step;
                    if (pos.y < BallRadius)
                    {
                        pos.y = BallRadius;
                        vel.y = 0f;
                        Vector2 flat = new Vector2(vel.x, vel.z);
                        float flatSpeed = flat.magnitude;
                        float nextSpeed = Mathf.Max(0f, flatSpeed - GroundRollingDeceleration * step);
                        if (flatSpeed > 0.001f)
                        {
                            flat = flat / flatSpeed * nextSpeed;
                            vel.x = flat.x; vel.z = flat.y;
                        }
                    }
                    guard += step;
                }
                best = pos;
            }
            best.y = 0f;
            best.x = Mathf.Clamp(best.x, -PitchHalfWidth, PitchHalfWidth);
            best.z = Mathf.Clamp(best.z, -PitchHalfLength, PitchHalfLength);
            return best;
        }

        // ------------------------------------------------------------------
        // Decisions (existing engine) + role behaviour
        // ------------------------------------------------------------------

        public Vector3 ComputeRoleHome()
        {
            int s = AttackSign;
            float u;          // distance from own goal toward attack goal
            float x = 0f;
            switch (Role)
            {
                case PrototypePlayerRole.Goalkeeper: u = 2f; break;
                case PrototypePlayerRole.CentreBack: u = 17f; x = -2.8f; break;
                case PrototypePlayerRole.FullBack: u = 24f; x = -14f; break;
                case PrototypePlayerRole.DefensiveMidfielder: u = 30f; break;
                case PrototypePlayerRole.CentralMidfielder: u = 37f; break;
                case PrototypePlayerRole.AttackingMidfielder: u = 44f; x = -4f; break;
                case PrototypePlayerRole.Winger: u = 41f; x = -15f; break;
                default: u = 48f; break; // Striker rides the last line
            }
            float ballU = (BallPosition.z - OwnGoalPosition.z) * s;
            bool teamHasBall = hasBall;
            if (Role == PrototypePlayerRole.Striker && !teamHasBall && !receiveArmed)
            {
                // Stay onside and offer the cutback lane instead of chasing back.
                x = Mathf.Clamp(BallPosition.x * 0.35f, -5f, 5f);
                u = 48f;
            }
            else if (teamHasBall)
            {
                u += 5f;
                x += Mathf.Clamp(BallPosition.x * 0.18f, -4f, 4f);
            }
            else
            {
                // Compact defensive block goal-side of the ball.
                u = Mathf.Clamp(ballU - 7f, 6f, u);
                if (Role == PrototypePlayerRole.CentreBack ||
                    Role == PrototypePlayerRole.DefensiveMidfielder)
                    x = Mathf.Clamp(BallPosition.x * 0.55f, -8f, 8f);
                else if (Role == PrototypePlayerRole.FullBack)
                    x = BallPosition.x < 0f ? -13f : 13f;
                else if (Role == PrototypePlayerRole.Winger)
                    x = BallPosition.x * 0.6f;
            }
            Vector3 home = new Vector3(x, 0f, OwnGoalPosition.z + u * s);
            home.x = Mathf.Clamp(home.x, -PitchHalfWidth + 1f, PitchHalfWidth - 1f);
            home.z = Mathf.Clamp(home.z, -PitchHalfLength + 1f, PitchHalfLength - 1f);
            return home;
        }

        private void DecideAndExecute()
        {
            DecisionsEvaluated++;
            PrototypeFootballDecisionContext context = BuildDecisionContext();
            PrototypeFootballDecision decision =
                PrototypeFootballerDecisionEngine.Decide(context);
            CurrentDecisionAction = decision.Action;
            CurrentDecisionReason = decision.Reason ?? string.Empty;
            LastEvent = "AI " + decision.Action + ": " + CurrentDecisionReason;

            if (hasBall)
            {
                switch (decision.Action)
                {
                    case PrototypeFootballAction.Pass:
                        CommandPassTo(decision.TargetPosition, PlayablePassStyle.InsideFoot, 1f);
                        break;
                    case PrototypeFootballAction.ThroughPass:
                        CommandPassTo(decision.TargetPosition, PlayablePassStyle.ThroughBall, 1f);
                        break;
                    case PrototypeFootballAction.SwitchPlay:
                        CommandPassTo(decision.TargetPosition, PlayablePassStyle.InsideFoot, 1.15f);
                        break;
                    case PrototypeFootballAction.Cross:
                    case PrototypeFootballAction.Cutback:
                        CommandCrossTo(decision.TargetPosition);
                        break;
                    case PrototypeFootballAction.Shoot:
                        CommandShootAt(ChooseShotTarget(), 1f);
                        break;
                    case PrototypeFootballAction.ShieldBall:
                        ReceiveShieldIdle();
                        break;
                    default:
                        CommandDribbleTo(decision.TargetPosition, PlayableSpeedMode.Run);
                        break;
                }
            }
            else
            {
                Vector3 target = decision.TargetPosition;
                if (decision.Action == PrototypeFootballAction.HoldPosition)
                    target = ComputeRoleHome();
                float dist = Vector3.Distance(transform.position, target);
                PlayableSpeedMode mode = dist > 11f ? PlayableSpeedMode.Sprint
                    : dist > 4f ? PlayableSpeedMode.Run : PlayableSpeedMode.Jog;
                CommandMoveTo(target, mode, 0.4f);
                if (!receiveArmed && Ball != null)
                {
                    Vector2 ballFlat = new Vector2(ballVelocity.x, ballVelocity.z);
                    if (ballFlat.magnitude > 2f)
                        CommandReceive(
                            (AttackGoalPosition - transform.position).normalized, false);
                }
            }
        }

        private void ReceiveShieldIdle()
        {
            float nearest = NearestOpponentDistance(out Vector3 nearestPos);
            CommandStop();
            if (nearest < 6f)
            {
                Vector3 toOpp = nearestPos - transform.position;
                toOpp.y = 0f;
                if (toOpp.sqrMagnitude > 0.001f)
                    CommandFace(toOpp.normalized); // back to pressure, ball protected
            }
        }

        private Vector3 ChooseShotTarget()
        {
            float goalX = AttackGoalPosition.x;
            float goalZ = AttackGoalPosition.z;
            int s = AttackSign;
            // Far corner from the nearest goal-area opponent (keeper proxy).
            float keeperX = goalX;
            float bestDist = float.MaxValue;
            for (int i = 0; i < Actors.Count; i++)
            {
                PlayablePerceptionActor actor = Actors[i];
                if (actor == null || actor.Root == null || !actor.IsOpponent) continue;
                float d = Mathf.Abs(actor.Root.position.z - goalZ);
                if (actor.IsGoalkeeper || d < 6f)
                {
                    float dist = Vector3.Distance(actor.Root.position, AttackGoalPosition);
                    if (dist < bestDist)
                    {
                        bestDist = dist;
                        keeperX = actor.Root.position.x;
                    }
                }
            }
            float targetX = keeperX > goalX ? goalX - 2.7f : goalX + 2.7f;
            return new Vector3(targetX, 1.55f, goalZ + s * 0.4f);
        }

        private PrototypeFootballDecisionContext BuildDecisionContext()
        {
            var teammates = new List<PrototypeDecisionPlayer>();
            var opponents = new List<PrototypeDecisionPlayer>();
            int id = 1;
            for (int i = 0; i < Actors.Count; i++)
            {
                PlayablePerceptionActor actor = Actors[i];
                if (actor == null || actor.Root == null) continue;
                PrototypeDecisionPlayer player = MakeDecisionPlayer(id++, actor);
                if (actor.IsOpponent) opponents.Add(player);
                else teammates.Add(player);
            }
            PrototypeDecisionPlayer self = MakeDecisionPlayer(0, null);
            return new PrototypeFootballDecisionContext
            {
                Self = self,
                Teammates = teammates.ToArray(),
                Opponents = opponents.ToArray(),
                BallPosition = BallPosition,
                BallVelocity = ballVelocity,
                OwnGoalPosition = OwnGoalPosition,
                OpponentGoalPosition = AttackGoalPosition,
                AttackDirection = AttackSign,
                TeamHasPossession = hasBall,
                SelfHasBall = hasBall,
                MatchMinute = simTime / 60f,
                TeamPlan = new PrototypeTeamTacticalPlan
                {
                    AttackingSide = AttackSign,
                    AttackPattern = PrototypeAttackPattern.PositionalRotation,
                    PredictedReceiverId = -1,
                    CombinationReceiverId = -1,
                    StrikerRunnerId = -1,
                    WallPassInitiatorId = -1,
                    WallPassLinkId = -1,
                    InsideRunnerId = -1,
                    FarPostRunnerId = -1,
                    OverlapRunnerId = -1
                }
            };
        }

        private PrototypeDecisionPlayer MakeDecisionPlayer(int id, PlayablePerceptionActor actor)
        {
            Transform root = actor != null ? actor.Root : transform;
            bool isSelf = actor == null;
            PrototypePlayerRole role = isSelf ? Role : actor.Role;
            Vector3 pos = root.position;
            Vector3 vel = isSelf ? velocity : actor.Velocity;
            Vector3 facing = isSelf ? facingDirection :
                (vel.sqrMagnitude > 0.04f ? vel.normalized : root.forward);
            Vector3 home = isSelf ? ComputeRoleHome() :
                (actor.HomePosition.sqrMagnitude > 0.001f ? actor.HomePosition : pos);
            return new PrototypeDecisionPlayer
            {
                PlayerId = id,
                Role = role,
                Position = pos,
                HomePosition = home,
                Velocity = vel,
                FacingDirection = facing,
                MovementTarget = pos,
                HasMovementTarget = false,
                HasBall = isSelf && hasBall,
                IsGoalkeeper = role == PrototypePlayerRole.Goalkeeper,
                IsOnside = true,
                PreferredFoot = 1,
                AttackingStyle = PrototypeAttackingPlayerStyle.BallCarrier,
                FirstTouch = isSelf ? FirstTouchRating : 75f,
                WeakFootQuality = 72f,
                DribbleTendency = role == PrototypePlayerRole.Winger ? 85f : 65f,
                ThroughPassTendency = 65f,
                ShootingTendency = role == PrototypePlayerRole.Striker ? 88f : 60f,
                CrossingTendency = role == PrototypePlayerRole.Winger ||
                    role == PrototypePlayerRole.FullBack ? 85f : 40f,
                OffBallMovementTendency = 78f,
                Passing = isSelf ? PassingRating : 78f,
                Vision = isSelf ? VisionRating : 76f,
                Dribbling = isSelf ? DribblingRating : 74f,
                Shooting = isSelf ? ShootingRating : 72f,
                Pace = isSelf ? PaceRating : 78f,
                Composure = isSelf ? ComposureRating : 76f,
                Decisions = isSelf ? 84f : 76f,
                Positioning = isSelf ? 84f : 78f,
                Tackling = 68f,
                Stamina = 82f,
                Acceleration = isSelf ? AccelerationRating : 78f,
                Agility = isSelf ? AgilityRating : 78f
            };
        }

        // ------------------------------------------------------------------
        // Animation feeding
        // ------------------------------------------------------------------

        private void UpdateAnimation(float dt)
        {
            AnimatorComponent = AnimatorComponent != null ? AnimatorComponent
                : GetComponentInChildren<Animator>(true);
            if (AnimatorComponent == null || AnimatorComponent.runtimeAnimatorController == null)
                return;

            float speed = Speed;
            Vector3 localVelocity = transform.InverseTransformDirection(velocity);
            localVelocity.y = 0f;
            float maxSpeed = Mathf.Max(MaxSpeed, 0.1f);
            AnimatorComponent.SetFloat("MoveSpeed",
                Mathf.Clamp01(speed / maxSpeed), 0.1f, dt);
            AnimatorComponent.SetFloat("SpeedMs", speed, 0.1f, dt);
            AnimatorComponent.SetFloat("MoveZ",
                Mathf.Clamp(localVelocity.z / WalkClipSpeed, -1.4f, 5.6f), 0.08f, dt);
            AnimatorComponent.SetFloat("MoveX",
                Mathf.Clamp(localVelocity.x / WalkClipSpeed, -1.4f, 1.4f), 0.08f, dt);

            if (IsActionActive)
            {
                AnimatorComponent.speed = 1f;
            }
            else
            {
                // Retiming: playback speed = actual speed / the recorded
                // stride speed of the clip the blend is currently showing.
                float nominal = WalkClipSpeed;
                float dominant = Mathf.Abs(localVelocity.z);
                if (localVelocity.z >= 0f)
                {
                    // Measured in-place top clip (training): its blend slot
                    // sits at matched-speed/WalkClipSpeed, so interpolating
                    // toward it already interpolates the no-skate speed and
                    // 1x playback is correct at every forward speed.
                    nominal = MeasuredSprintClipSpeed > 0f
                        ? Mathf.Max(localVelocity.z, 0.4f)
                        : (localVelocity.z <= WalkClipSpeed * 3.6f
                            ? Mathf.Max(localVelocity.z, 0.4f)
                            : RunClipSpeed);
                }
                else
                {
                    nominal = WalkClipSpeed;
                }
                if (Mathf.Abs(localVelocity.x) > dominant)
                    nominal = 0.95f; // strafe side-step cadence
                float targetFactor = speed > 0.2f
                    ? Mathf.Clamp(speed / Mathf.Max(nominal, 0.2f), 0.62f, 1.62f)
                    : 1f;
                animatorSpeedFactor = Mathf.Lerp(animatorSpeedFactor, targetFactor,
                    1f - Mathf.Exp(-6f * dt));
                AnimatorComponent.speed = animatorSpeedFactor;

                if (speed > 1.2f && !StepLockedDribbleEnabled)
                {
                    float expected = nominal * animatorSpeedFactor;
                    float slip = Mathf.Abs(speed - expected) / Mathf.Max(speed, expected);
                    EstimatedFootSlipRatio = Mathf.Lerp(EstimatedFootSlipRatio, slip,
                        1f - Mathf.Exp(-3f * dt));
                }
            }

            if (CmuRootMotionDribbleEnabled)
            {
                // CMU root-motion clip: playback rate = clamped wish
                // speed / the clip's recorded ground speed, so the
                // deltaPosition magnitude matches the motor plan and
                // the planted foot does not skate.
                float cmuFactor = cmuDesiredSpeed < 0.05f
                    ? 0f
                    : Mathf.Clamp(cmuDesiredSpeed /
                        Mathf.Max(CmuNativeSpeed, 0.2f), 0.15f, 1.8f);
                AnimatorComponent.speed = cmuFactor;
                UpdateCmuContactFallback();
            }

            if (!CmuRootMotionDribbleEnabled && LeanPivot != null)
            {
                Vector3 accel = dt > 0f ? (velocity - previousVelocity) / dt : Vector3.zero;
                Vector3 localAccel = transform.InverseTransformDirection(accel);
                localAccel.y = 0f;
                float pitch = Mathf.Clamp(localAccel.z * 0.55f + speed * 0.35f, -4f, 10f);
                float roll = Mathf.Clamp(-localAccel.x * 0.8f, -8f, 8f);
                if (hasBall && speed > 2f)
                {
                    float turnLean = Mathf.Clamp(
                        Vector3.SignedAngle(facingDirection, velocity.normalized, Vector3.up) * 0.12f,
                        -9f, 9f);
                    roll += turnLean;
                    pitch += 2.5f;
                }
                Quaternion target = Quaternion.Euler(pitch, 0f, roll);
                LeanPivot.localRotation = Quaternion.Slerp(LeanPivot.localRotation, target,
                    1f - Mathf.Exp(-7f * dt));
            }
            gaitDistance += speed * dt;
        }

        // ------------------------------------------------------------------
        // Helpers
        // ------------------------------------------------------------------

        private float NearestOpponentDistance(out Vector3 nearestPosition)
        {
            float best = float.MaxValue;
            nearestPosition = transform.position;
            for (int i = 0; i < Actors.Count; i++)
            {
                PlayablePerceptionActor actor = Actors[i];
                if (actor == null || actor.Root == null || !actor.IsOpponent) continue;
                float d = Vector3.Distance(
                    new Vector3(actor.Root.position.x, 0f, actor.Root.position.z),
                    new Vector3(transform.position.x, 0f, transform.position.z));
                if (d < best)
                {
                    best = d;
                    nearestPosition = actor.Root.position;
                }
            }
            return best;
        }

        private void UpdateActorVelocities(float dt, bool reset)
        {
            for (int i = 0; i < Actors.Count; i++)
            {
                PlayablePerceptionActor actor = Actors[i];
                if (actor == null || actor.Root == null) continue;
                Vector3 pos = actor.Root.position;
                pos.y = 0f;
                if (reset || !actor.Initialized || dt <= 0f)
                {
                    actor.Velocity = Vector3.zero;
                    actor.PreviousPosition = pos;
                    actor.Initialized = true;
                }
                else
                {
                    Vector3 measured = (pos - actor.PreviousPosition) / dt;
                    actor.Velocity = Vector3.Lerp(actor.Velocity, measured, 0.45f);
                    actor.PreviousPosition = pos;
                }
                actor.Velocity.y = 0f;
            }
        }
    }
}
