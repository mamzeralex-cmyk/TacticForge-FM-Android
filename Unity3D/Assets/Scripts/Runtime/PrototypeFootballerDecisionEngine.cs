using System;
using UnityEngine;

namespace TacticForge.Unity3D
{
    // Live decision layer for the 3D prototype.
    // PrototypeMatchController builds current player/ball contexts and applies
    // each returned movement intent to the corresponding footballer agent.

    public enum PrototypePlayerRole
    {
        Goalkeeper,
        CentreBack,
        FullBack,
        DefensiveMidfielder,
        CentralMidfielder,
        AttackingMidfielder,
        Winger,
        Striker
    }

    public enum PrototypeFootballAction
    {
        HoldPosition,
        Pass,
        ThroughPass,
        SwitchPlay,
        Cross,
        Cutback,
        Shoot,
        Dribble,
        ShieldBall,
        SupportRun,
        Press,
        Intercept,
        Mark,
        CoverSpace,
        GoalkeeperRush,
        GoalkeeperHold
    }

    public enum PrototypeAttackPattern
    {
        Direct,
        ThirdManCombination,
        OverloadAndSwitch,
        WideOverlap,
        CutbackAttack,
        CounterAttack,
        PositionalRotation,
        FourPlayerCombination,
        WallPass
    }

    public enum PrototypeAttackPhase
    {
        BuildUp = 0,
        Progression = 1,
        FinalThird = 2,
        BoxEntry = 3,
        ChanceCreation = 4
    }

    public enum PrototypeAttackingPlayerStyle
    {
        Balanced,
        Playmaker,
        DirectRunner,
        BallCarrier,
        Finisher,
        WideCreator
    }

    [Serializable]
    public struct PrototypeDecisionPlayer
    {
        public int PlayerId;
        public PrototypePlayerRole Role;
        public Vector3 Position;
        public Vector3 HomePosition;
        public Vector3 Velocity;
        public Vector3 FacingDirection;
        public Vector3 MovementTarget;
        public bool HasMovementTarget;
        public bool HasBall;
        public bool IsGoalkeeper;
        public bool IsOnside;
        public int PreferredFoot;
        public PrototypeAttackingPlayerStyle AttackingStyle;
        [Range(0f, 100f)] public float FirstTouch;
        [Range(0f, 100f)] public float WeakFootQuality;
        [Range(0f, 100f)] public float DribbleTendency;
        [Range(0f, 100f)] public float ThroughPassTendency;
        [Range(0f, 100f)] public float ShootingTendency;
        [Range(0f, 100f)] public float CrossingTendency;
        [Range(0f, 100f)] public float OffBallMovementTendency;

        // Ratings use a 0-100 scale. The integration layer should populate
        // these from the player's attributes rather than using random values.
        [Range(0f, 100f)] public float Passing;
        [Range(0f, 100f)] public float Vision;
        [Range(0f, 100f)] public float Dribbling;
        [Range(0f, 100f)] public float Shooting;
        [Range(0f, 100f)] public float Pace;
        [Range(0f, 100f)] public float Composure;
        [Range(0f, 100f)] public float Decisions;
        [Range(0f, 100f)] public float Positioning;
        [Range(0f, 100f)] public float Tackling;
        [Range(0f, 100f)] public float Stamina;
        [Range(0f, 100f)] public float Acceleration;
        [Range(0f, 100f)] public float Agility;
    }

    [Serializable]
    public struct PrototypeTeamTacticalPlan
    {
        public int PrimaryPresserId;
        public int CoverShadowId;
        public int OverlapRunnerId;
        public int UnderlapRunnerId;
        public int BetweenLinesRunnerId;
        public int StrikerRunnerId;
        public int FarPostRunnerId;
        public int CombinationReceiverId;
        public int ThirdManRunnerId;
        public int CombinationOutletId;
        public int TriangleLeftId;
        public int TriangleRightId;
        public int InsideRunnerId;
        public int RotationSupportId;
        public int DecoyRunnerId;
        public int AttackingSide;
        public PrototypeAttackPattern AttackPattern;
        public Vector3 CoverShadowTarget;
        public int CoverShadowThreatId;
        public int DefensiveBalancerId;
        public Vector3 DefensiveBalancerTarget;
        public bool IsCounterAttack;
        public PrototypeAttackPhase Phase;
        public int NearPostRunnerId;
        public int PenaltySpotRunnerId;
        public int CutbackEdgeRunnerId;
        public int ReboundRunnerId;
        public int SecondBallRunnerId;
        public int WallPassInitiatorId;
        public int WallPassLinkId;
        public PrototypeFootballAction PredictedCarrierAction;
        public int PredictedReceiverId;
        public Vector3 PredictedReceivePosition;
        public float PredictedActionConfidence;
        [Range(0f, 1f)] public float WidthInstruction;
        [Range(0f, 1f)] public float DirectnessInstruction;
        [Range(0f, 1f)] public float TempoInstruction;
        [Range(0f, 1f)] public float DribbleFreedomInstruction;
        [Range(0f, 1f)] public float CrossingInstruction;
    }

    [Serializable]
    public struct PrototypeFootballDecisionContext
    {
        public PrototypeDecisionPlayer Self;
        public PrototypeDecisionPlayer[] Teammates;
        public PrototypeDecisionPlayer[] Opponents;

        public Vector3 BallPosition;
        public Vector3 BallVelocity;
        public Vector3 OwnGoalPosition;
        public Vector3 OpponentGoalPosition;

        // Use +1 when this team attacks toward positive Z, otherwise -1.
        public int AttackDirection = 1;
        public bool TeamHasPossession;
        public bool SelfHasBall;
        public float MatchMinute;
        public PrototypeTeamTacticalPlan TeamPlan;
    }

    [Serializable]
    public struct PrototypeFootballDecision
    {
        public PrototypeFootballAction Action;
        public int TargetPlayerId;
        public Vector3 TargetPosition;
        public float Confidence;
        public string Reason;

        public bool HasTargetPlayer
        {
            get { return TargetPlayerId >= 0; }
        }
    }

    /// <summary>
    /// Scores football decisions from the current match situation.
    /// It does not move players or animate the ball; it only returns an intent
    /// for the match controller to execute.
    /// </summary>
    public static class PrototypeFootballerDecisionEngine
    {
        private const float PitchHalfWidth = 34f;
        private const float PitchHalfLength = 52.5f;
        private const float MinimumPassDistance = 4f;
        private const float MaximumUsefulPassDistance = 38f;

        public static PrototypeFootballDecision Decide(PrototypeFootballDecisionContext context)
        {
            if (context.Teammates == null || context.Opponents == null)
                return CreateDecision(PrototypeFootballAction.HoldPosition, -1,
                    Vector3.zero, 0f, "Incomplete decision context");

            if (context.Self.IsGoalkeeper ||
                context.Self.Role == PrototypePlayerRole.Goalkeeper)
            {
                if (!context.TeamHasPossession)
                    return DecideGoalkeeper(context);
            }

            if (context.SelfHasBall)
                return DecideOnBall(context);

            PrototypeFootballDecision decision = context.TeamHasPossession
                ? DecideAttackingMovement(context)
                : DecideDefending(context);

            // Tactical decisions may pull a player toward the ball or an opponent.
            // Keep that freedom inside a role-specific radius around the player's
            // moving formation slot so the whole team does not collapse into one pocket.
            return ConstrainToRoleZone(context, decision);
        }

        private static PrototypeFootballDecision ConstrainToRoleZone(
            PrototypeFootballDecisionContext context,
            PrototypeFootballDecision decision)
        {
            PrototypeDecisionPlayer self = context.Self;
            if (self.IsGoalkeeper || self.Role == PrototypePlayerRole.Goalkeeper)
                return decision;

            Vector3 zoneAnchor = FormationZoneAnchor(context, self);
            float maxRadius = RoleZoneRadius(self.Role);

            // The one active presser and a true interception get extra freedom.
            // Marking and support runs remain tied to their own tactical corridor.
            if (decision.Action == PrototypeFootballAction.Press)
                maxRadius += 6.0f;
            else if (decision.Action == PrototypeFootballAction.Intercept)
                maxRadius += 3.0f;

            if (decision.Action == PrototypeFootballAction.SupportRun)
            {
                // Forward runners must be allowed to leave their starting slot.
                // Keep centre-backs and the holding midfielder conservative while
                // giving the front five enough room to attack the space ahead.
                switch (self.Role)
                {
                    case PrototypePlayerRole.Striker:
                        maxRadius += 16f;
                        break;
                    case PrototypePlayerRole.Winger:
                        maxRadius += 12f;
                        break;
                    case PrototypePlayerRole.AttackingMidfielder:
                        maxRadius += 11f;
                        break;
                    case PrototypePlayerRole.CentralMidfielder:
                        maxRadius += 8f;
                        break;
                    case PrototypePlayerRole.FullBack:
                        maxRadius += 8f;
                        break;
                    case PrototypePlayerRole.DefensiveMidfielder:
                        maxRadius += 3f;
                        break;
                    default:
                        maxRadius += 1f;
                        break;
                }

                PrototypeTeamTacticalPlan attackPlan = context.TeamPlan;
                bool selectedAttackingRunner = false;
                float runnerMovementRadius = 0f;

                if ((int)attackPlan.Phase >= (int)PrototypeAttackPhase.FinalThird &&
                    (self.PlayerId == attackPlan.StrikerRunnerId ||
                     self.PlayerId == attackPlan.FarPostRunnerId ||
                     self.PlayerId == attackPlan.OverlapRunnerId ||
                     self.PlayerId == attackPlan.UnderlapRunnerId ||
                     self.PlayerId == attackPlan.BetweenLinesRunnerId ||
                     self.PlayerId == attackPlan.InsideRunnerId ||
                     self.PlayerId == attackPlan.NearPostRunnerId ||
                     self.PlayerId == attackPlan.PenaltySpotRunnerId ||
                     self.PlayerId == attackPlan.CutbackEdgeRunnerId ||
                     self.PlayerId == attackPlan.ReboundRunnerId ||
                     self.PlayerId == attackPlan.SecondBallRunnerId))
                {
                    selectedAttackingRunner = true;
                    runnerMovementRadius = 42f;
                }
                else if (attackPlan.AttackPattern == PrototypeAttackPattern.CutbackAttack)
                {
                    selectedAttackingRunner =
                        self.PlayerId == attackPlan.StrikerRunnerId ||
                        self.PlayerId == attackPlan.BetweenLinesRunnerId ||
                        self.PlayerId == attackPlan.FarPostRunnerId ||
                        self.PlayerId == attackPlan.OverlapRunnerId ||
                        self.PlayerId == attackPlan.UnderlapRunnerId ||
                        self.PlayerId == attackPlan.NearPostRunnerId ||
                        self.PlayerId == attackPlan.CutbackEdgeRunnerId ||
                        self.PlayerId == attackPlan.ReboundRunnerId ||
                        self.PlayerId == attackPlan.SecondBallRunnerId;
                    runnerMovementRadius = 42f;
                }
                else if (attackPlan.AttackPattern == PrototypeAttackPattern.OverloadAndSwitch)
                {
                    selectedAttackingRunner =
                        self.PlayerId == attackPlan.FarPostRunnerId ||
                        self.PlayerId == attackPlan.OverlapRunnerId ||
                        self.PlayerId == attackPlan.UnderlapRunnerId;
                    runnerMovementRadius = self.PlayerId == attackPlan.FarPostRunnerId
                        ? 46f : 34f;
                }
                else if (attackPlan.AttackPattern == PrototypeAttackPattern.WideOverlap)
                {
                    selectedAttackingRunner =
                        self.PlayerId == attackPlan.OverlapRunnerId ||
                        self.PlayerId == attackPlan.UnderlapRunnerId ||
                        self.PlayerId == attackPlan.StrikerRunnerId;
                    runnerMovementRadius = self.PlayerId == attackPlan.OverlapRunnerId
                        ? 38f : 30f;
                }
                else if (attackPlan.AttackPattern == PrototypeAttackPattern.ThirdManCombination)
                {
                    selectedAttackingRunner =
                        self.PlayerId == attackPlan.StrikerRunnerId ||
                        self.PlayerId == attackPlan.CombinationReceiverId ||
                        self.PlayerId == attackPlan.OverlapRunnerId;
                    runnerMovementRadius = self.PlayerId == attackPlan.StrikerRunnerId
                        ? 34f : 28f;
                }
                else if (attackPlan.AttackPattern == PrototypeAttackPattern.WallPass)
                {
                    selectedAttackingRunner =
                        self.PlayerId == attackPlan.WallPassInitiatorId ||
                        self.PlayerId == attackPlan.WallPassLinkId;
                    runnerMovementRadius = 42f;
                }
                else if (attackPlan.AttackPattern == PrototypeAttackPattern.CounterAttack)
                {
                    selectedAttackingRunner =
                        self.Role == PrototypePlayerRole.Striker ||
                        self.Role == PrototypePlayerRole.Winger ||
                        self.PlayerId == attackPlan.OverlapRunnerId ||
                        self.PlayerId == attackPlan.UnderlapRunnerId;
                    runnerMovementRadius = 42f;
                }

                if (selectedAttackingRunner)
                {
                    // Use the live position as the local movement anchor for assigned
                    // runners. Their tactical target is recalculated with the ball;
                    // a fixed formation anchor would permanently clip long forward
                    // runs even after the player had already advanced.
                    zoneAnchor = self.Position;
                    maxRadius = Mathf.Max(maxRadius, runnerMovementRadius);
                }
            }

            Vector3 target = decision.TargetPosition;
            target.y = 0f;
            Vector3 constrained = Vector3.MoveTowards(zoneAnchor, target, maxRadius);

            // Local separation is a second layer over role zoning. It considers
            // every nearby teammate (including the current ball carrier) so two
            // players cannot keep converging on the same small patch of grass.
            const float minimumTeammateGap = 4.5f;
            for (int pass = 0; pass < 2; pass++)
            {
                if (context.Teammates == null)
                    break;

                for (int i = 0; i < context.Teammates.Length; i++)
                {
                    PrototypeDecisionPlayer teammate = context.Teammates[i];
                    if (teammate.PlayerId == self.PlayerId || teammate.IsGoalkeeper)
                        continue;

                    Vector3 away = constrained - teammate.Position;
                    away.y = 0f;
                    float distance = away.magnitude;
                    if (distance >= minimumTeammateGap)
                        continue;

                    if (distance < 0.01f)
                    {
                        away = self.HomePosition - teammate.HomePosition;
                        away.y = 0f;
                        if (away.sqrMagnitude < 0.01f)
                            away = new Vector3(self.PlayerId < teammate.PlayerId ? -1f : 1f, 0f, 0f);
                        distance = 0f;
                    }

                    constrained += away.normalized *
                        ((minimumTeammateGap - distance) * 0.78f);
                }
            }

            // Separation may bend a target slightly outside its nominal zone,
            // but never lets it abandon its role corridor completely.
            constrained = Vector3.MoveTowards(
                zoneAnchor, constrained, maxRadius + 2.0f);
            decision.TargetPosition = ClampPitch(constrained);
            return decision;
        }

        private static float RoleZoneRadius(PrototypePlayerRole role)
        {
            switch (role)
            {
                case PrototypePlayerRole.CentreBack: return 7.0f;
                case PrototypePlayerRole.FullBack: return 9.0f;
                case PrototypePlayerRole.DefensiveMidfielder: return 8.5f;
                case PrototypePlayerRole.CentralMidfielder: return 9.5f;
                case PrototypePlayerRole.AttackingMidfielder: return 10.5f;
                case PrototypePlayerRole.Winger: return 11.0f;
                case PrototypePlayerRole.Striker: return 12.0f;
                default: return 8.0f;
            }
        }

        private static Vector3 FormationZoneAnchor(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer self)
        {
            int direction = SafeDirection(context.AttackDirection);
            Vector3 home = self.HomePosition;

            // Fall back to the live position for older test contexts that do not
            // provide a formation slot. Runtime players always provide HomePosition.
            if (home.sqrMagnitude < 0.001f && self.Position.sqrMagnitude > 0.001f)
                home = self.Position;

            float ballProgress = direction * context.BallPosition.z;
            float blockShift = context.TeamHasPossession
                ? Mathf.Clamp(ballProgress * 0.22f, -4.0f, 10.0f)
                : Mathf.Clamp(ballProgress * 0.25f, -10.0f, 4.0f);

            float shiftWeight = 1.0f;
            float lateralBallWeight = 0.20f;
            float attackingDepthBonus = 0f;

            switch (self.Role)
            {
                case PrototypePlayerRole.CentreBack:
                    shiftWeight = 0.72f;
                    lateralBallWeight = 0.14f;
                    break;
                case PrototypePlayerRole.FullBack:
                    shiftWeight = 0.84f;
                    lateralBallWeight = 0.10f;
                    attackingDepthBonus = context.TeamHasPossession ? 2.5f : 0f;
                    break;
                case PrototypePlayerRole.DefensiveMidfielder:
                    shiftWeight = 0.94f;
                    lateralBallWeight = 0.34f;
                    attackingDepthBonus = context.TeamHasPossession ? 0.8f : 0f;
                    break;
                case PrototypePlayerRole.CentralMidfielder:
                    shiftWeight = 1.0f;
                    lateralBallWeight = 0.27f;
                    attackingDepthBonus = context.TeamHasPossession ? 1.2f : 0f;
                    break;
                case PrototypePlayerRole.AttackingMidfielder:
                    shiftWeight = 1.04f;
                    lateralBallWeight = 0.20f;
                    attackingDepthBonus = context.TeamHasPossession ? 2.2f : 0f;
                    break;
                case PrototypePlayerRole.Winger:
                    shiftWeight = 1.06f;
                    lateralBallWeight = 0.08f;
                    attackingDepthBonus = context.TeamHasPossession ? 2.0f : 0f;
                    break;
                case PrototypePlayerRole.Striker:
                    shiftWeight = 1.08f;
                    lateralBallWeight = 0.12f;
                    attackingDepthBonus = context.TeamHasPossession ? 2.8f : 0f;
                    break;
            }

            float homeDepth = direction * home.z;
            float targetDepth = homeDepth +
                blockShift * shiftWeight + attackingDepthBonus;
            float targetZ = direction * targetDepth;

            float ballX = Mathf.Clamp(context.BallPosition.x, -30f, 30f);
            float targetX = Mathf.Lerp(home.x, ballX, lateralBallWeight);
            targetX = Mathf.Clamp(targetX, -31f, 31f);

            return ClampPitch(new Vector3(targetX, 0f, targetZ));
        }

        private static PrototypeFootballDecision DecideOnBall(
            PrototypeFootballDecisionContext context)
        {
            PrototypeDecisionPlayer self = context.Self;
            int direction = SafeDirection(context.AttackDirection);
            float pressure = NearestOpponentDistance(context.Opponents, self.Position);
            float goalDistance = FlatDistance(self.Position, context.OpponentGoalPosition);
            float bestScore = float.MinValue;
            bool clearBoxFinishingChance = false;
            Vector3 clearBoxShotTarget = context.OpponentGoalPosition;
            float clearBoxShotConfidence = 0f;
            PrototypeFootballDecision best = CreateDecision(
                PrototypeFootballAction.ShieldBall, -1, self.Position, 0f, "Protect possession");

            // Shooting is considered only when the player is facing the attacking half
            // and is close enough for a realistic attempt. The range bonus makes a clear
            // scoring chance competitive with a safe sideways pass, especially inside the box.
            float forwardToGoal = direction * (context.OpponentGoalPosition.z - self.Position.z);
            if (goalDistance <= 34f && forwardToGoal > 0f)
            {
                float shotLaneRisk = LaneRisk(self.Position,
                    context.OpponentGoalPosition, context.Opponents, 2.2f);
                float targetQuality;
                Vector3 selectedShotTarget = SelectBestShotTarget(
                    context, self, out targetQuality);
                Vector3 leftPost = context.OpponentGoalPosition +
                    Vector3.left * 3.66f;
                Vector3 rightPost = context.OpponentGoalPosition +
                    Vector3.right * 3.66f;
                float visibleGoalAngle = Vector3.Angle(
                    leftPost - self.Position, rightPost - self.Position);
                float anglePenalty = Mathf.Max(0f, 18f - visibleGoalAngle) * 0.95f;

                float expectedGoalValue = EstimateExpectedGoalValue(
                    self, goalDistance, visibleGoalAngle, shotLaneRisk);
                float styleFinisherBonus =
                    self.AttackingStyle == PrototypeAttackingPlayerStyle.Finisher
                        ? 4.5f : 0f;
                float shotScore = 48f + styleFinisherBonus +
                    Skill(self.Shooting) * 0.34f +
                    Skill(self.ShootingTendency) * 0.09f +
                    Skill(self.Composure) * 0.10f +
                    Skill(self.Decisions) * 0.08f +
                    expectedGoalValue * 24f +
                    targetQuality -
                    goalDistance * 1.15f -
                    shotLaneRisk * 2.1f -
                    anglePenalty -
                    pressure * 0.45f;

                // Make a clear penalty-area chance compete with the attractive
                // short-pass bonuses in combination patterns. A player should
                // finish when the goal is open, not keep recycling forever.
                float goalLineDepth = direction *
                    (context.OpponentGoalPosition.z - self.Position.z);
                bool insidePenaltyArea = goalLineDepth >= 0f &&
                    goalLineDepth <= 16.5f &&
                    Mathf.Abs(self.Position.x) <= 20.16f;
                if (insidePenaltyArea)
                    shotScore += 18f;
                else if (goalDistance <= 23f)
                    shotScore += 8f;

                if (goalDistance > 29f)
                    shotScore -= (goalDistance - 29f) * 4.2f;
                if (goalDistance <= 32f && shotLaneRisk <= 1.8f &&
                    Skill(self.Shooting) >= 68f)
                    shotScore += 7f;
                if (Mathf.Abs(self.Position.x) <= 9f &&
                    goalDistance <= 27f)
                    shotScore += 6f;
                if (pressure <= 2.5f && goalDistance <= 22f)
                    shotScore += 4f;

                if (goalDistance <= 24f)
                {
                    float closeRangeBonus = Mathf.Lerp(
                        22f, 38f, Mathf.InverseLerp(24f, 10f, goalDistance));
                    shotScore += closeRangeBonus;
                }

                if (goalDistance < 14f)
                    shotScore += 8f;

                // Reward an open sight of goal without forcing speculative shots
                // through a crowded defensive line.
                if (shotLaneRisk < 1.0f)
                    shotScore += 8f;

                // The video showed repeated carries inside the box despite an open
                // route to goal. A clear central box chance is now a finishing action,
                // not just another score competing with every combination-pass bonus.
                bool insideBox = forwardToGoal <= 18.5f &&
                    Mathf.Abs(self.Position.x) <= 20.16f;
                bool clearCentralLane = goalDistance <= 22.5f &&
                    Mathf.Abs(self.Position.x) <= 18.0f &&
                    visibleGoalAngle >= 13f &&
                    shotLaneRisk <= 2.75f;
                if (insideBox && clearCentralLane)
                {
                    clearBoxFinishingChance = true;
                    clearBoxShotTarget = selectedShotTarget;
                    clearBoxShotConfidence = Mathf.Clamp01(
                        0.78f + Skill(self.Shooting) * 0.0016f +
                        Skill(self.Composure) * 0.0008f -
                        shotLaneRisk * 0.030f);
                    shotScore += Mathf.Lerp(
                        30f, 42f, Mathf.InverseLerp(22.5f, 7.5f, goalDistance));
                }
                else if (goalDistance <= 25f && visibleGoalAngle >= 20f &&
                    shotLaneRisk <= 1.35f && Skill(self.Shooting) >= 62f)
                {
                    // Good long-range shooting opportunities remain available, but
                    // only when the shooter has the technique and a genuinely clear lane.
                    shotScore += 22f;
                }

                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.Shoot, -1,
                    selectedShotTarget, shotScore,
                    visibleGoalAngle < 25f
                        ? "Shoot across the keeper from a tight angle"
                        : "Choose the open side of goal");
            }

            // Evaluate every available teammate. A pass is rewarded for useful
            // progression, receiver space and a clear passing lane, not just distance.
            PrototypeTeamTacticalPlan teamPlan = context.TeamPlan;
            PrototypeDecisionPlayer[] teammates = context.Teammates;
            if (teammates != null)
            {
                for (int i = 0; i < teammates.Length; i++)
                {
                    PrototypeDecisionPlayer receiver = teammates[i];
                    if (receiver.PlayerId == self.PlayerId || receiver.IsGoalkeeper || !receiver.IsOnside)
                        continue;

                    float distance = FlatDistance(self.Position, receiver.Position);
                    if (distance < MinimumPassDistance || distance > MaximumUsefulPassDistance)
                        continue;

                    Vector3 intendedReceivePosition = receiver.HasMovementTarget
                        ? receiver.MovementTarget : receiver.Position;
                    Vector3 runReceivePoint = Vector3.Lerp(
                        receiver.Position, intendedReceivePosition, 0.30f) +
                        receiver.Velocity * 0.08f;
                    Vector3 receivePoint = ClampOnsideReceivePoint(
                        context, runReceivePoint, direction);
                    float forwardProgress = direction * (receivePoint.z - self.Position.z);
                    float receiverRunProgress = direction *
                        (intendedReceivePosition.z - receiver.Position.z);
                    float receiverSpace = NearestOpponentDistance(context.Opponents, receivePoint);
                    float estimatedPassFlight = Mathf.Clamp(distance / 10.5f, 0.18f, 1.55f);
                    float currentLaneRisk = LaneRisk(
                        self.Position, receivePoint, context.Opponents, 2.0f);
                    float futureLaneRisk = PredictedLaneRisk(
                        self.Position, receivePoint, context.Opponents,
                        estimatedPassFlight, 2.0f);
                    // A lane is not safe just because it is open at the instant
                    // of release. Compare current blockers with where they can
                    // move before the ball reaches the receiving corridor.
                    float laneRisk = Mathf.Max(
                        currentLaneRisk, futureLaneRisk * 0.86f);
                    float lateralChange = Mathf.Abs(receivePoint.x - self.Position.x);
                    float receiverReachTime = TimeToReach(receiver, receivePoint);
                    float opponentReachTime = NearestOpponentReachTime(
                        context.Opponents, receivePoint);
                    float controlAdvantage = Mathf.Clamp(
                        opponentReachTime - receiverReachTime, -1.5f, 2.5f);

                    float triangleBonus = EvaluateTrianglePassOption(
                        self.Position, receivePoint, teammates, receiver.PlayerId);
                    float threatGain = EvaluateExpectedThreat(
                        receivePoint, context.OpponentGoalPosition) -
                        EvaluateExpectedThreat(self.Position, context.OpponentGoalPosition);
                    float continuationValue = EstimateContinuationValue(
                        context, receiver, receivePoint);
                    float passScore = 42f +
                        Mathf.Clamp(forwardProgress, -12f, 22f) *
                            (0.82f + Skill(teamPlan.DirectnessInstruction) * 0.20f) +
                        threatGain * 20f +
                        continuationValue * 0.62f +
                        Skill(receiver.FirstTouch) * 0.025f +
                        Skill(self.ThroughPassTendency) * 0.035f +
                        Mathf.Clamp(receiverSpace, 0f, 12f) * 1.10f +
                        controlAdvantage * 7.5f +
                        Skill(self.Passing) * 0.13f +
                        Skill(self.Vision) * 0.16f +
                        Skill(self.Decisions) * 0.10f -
                        distance * 0.34f -
                        laneRisk * 3.2f +
                        Mathf.Clamp(receiverRunProgress, 0f, 14f) * 0.38f +
                        triangleBonus;

                    PrototypeFootballAction passAction = PrototypeFootballAction.Pass;
                    string passReason = "Pass to available teammate";
                    if (self.AttackingStyle == PrototypeAttackingPlayerStyle.Playmaker)
                        passScore += 3.8f;

                    if (forwardProgress > 8f && distance > 8f)
                    {
                        passAction = PrototypeFootballAction.ThroughPass;
                        passReason = "Play teammate in behind";
                        passScore += 5f + Skill(self.Vision) * 0.05f;
                    }
                    else if (lateralChange > 18f && laneRisk < 2.5f)
                    {
                        passAction = PrototypeFootballAction.SwitchPlay;
                        passReason = "Switch to free side";
                        passScore += 4f;
                    }

                    // The carrier, link player and striker form the core of the
                    // combination. In a four-player pattern the far winger remains
                    // a fourth outlet, so the move can continue or switch if blocked.
                    bool coordinatedCombination =
                        teamPlan.AttackPattern == PrototypeAttackPattern.ThirdManCombination ||
                        teamPlan.AttackPattern == PrototypeAttackPattern.FourPlayerCombination;
                    if (coordinatedCombination)
                    {
                        if (self.PlayerId == teamPlan.CombinationReceiverId &&
                            receiver.PlayerId == teamPlan.ThirdManRunnerId &&
                            laneRisk < 2.8f && forwardProgress > 2f)
                        {
                            passAction = PrototypeFootballAction.ThroughPass;
                            passReason = "Third-man release behind the defence";
                            passScore += 21f + Skill(self.Vision) * 0.08f;
                        }
                        else if (self.PlayerId != teamPlan.ThirdManRunnerId &&
                            receiver.PlayerId == teamPlan.CombinationReceiverId &&
                            laneRisk < 3.0f)
                        {
                            passReason = "Start the third-man combination";
                            passScore += 13f + Skill(self.Decisions) * 0.06f;
                        }
                        else if (teamPlan.AttackPattern == PrototypeAttackPattern.FourPlayerCombination &&
                            receiver.PlayerId == teamPlan.CombinationOutletId &&
                            receiverSpace >= 6f && laneRisk < 3.1f)
                        {
                            passAction = PrototypeFootballAction.SwitchPlay;
                            passReason = "Use the fourth player as the free outlet";
                            passScore += 9f + Skill(self.Vision) * 0.05f;
                        }
                    }

                    if (teamPlan.AttackPattern == PrototypeAttackPattern.PositionalRotation &&
                        receiver.PlayerId == teamPlan.InsideRunnerId &&
                        forwardProgress > 3f && laneRisk < 3.0f)
                    {
                        passAction = PrototypeFootballAction.ThroughPass;
                        passReason = "Find the winger rotating into the inside channel";
                        passScore += 14f + Skill(self.Vision) * 0.06f;
                    }

                    // When opponents crowd the ball side, reward the available
                    // far-side winger and prefer a real switch over another short pass.
                    if (teamPlan.AttackPattern == PrototypeAttackPattern.OverloadAndSwitch &&
                        receiver.PlayerId == teamPlan.FarPostRunnerId &&
                        receiverSpace >= 7f && laneRisk < 3.0f)
                    {
                        passAction = PrototypeFootballAction.SwitchPlay;
                        passReason = "Switch through the open far-side channel";
                        passScore += 13f + Skill(self.Vision) * 0.05f;
                    }

                    if (teamPlan.AttackPattern == PrototypeAttackPattern.WideOverlap &&
                        receiver.PlayerId == teamPlan.OverlapRunnerId &&
                        forwardProgress > 2f && laneRisk < 3.0f)
                    {
                        passAction = PrototypeFootballAction.ThroughPass;
                        passReason = "Release the overlapping full-back";
                        passScore += 10f + Skill(self.Passing) * 0.04f;
                    }

                    if (teamPlan.AttackPattern == PrototypeAttackPattern.CounterAttack &&
                        forwardProgress > 5f && receiverReachTime < opponentReachTime + 0.3f)
                    {
                        passScore += 8f + Skill(self.Decisions) * 0.04f;
                    }

                    if (teamPlan.WallPassInitiatorId == self.PlayerId &&
                        receiver.PlayerId == teamPlan.WallPassLinkId)
                    {
                        passScore += 17f + Skill(self.OffBallMovementTendency) * 0.035f;
                        passAction = PrototypeFootballAction.Pass;
                        passReason = "Start a timed wall pass";
                    }
                    else if (teamPlan.WallPassLinkId == self.PlayerId &&
                        receiver.PlayerId == teamPlan.WallPassInitiatorId &&
                        forwardProgress > 1f && laneRisk < 3.2f)
                    {
                        passScore += 25f + Skill(self.Vision) * 0.06f;
                        passAction = PrototypeFootballAction.ThroughPass;
                        passReason = "Return the one-two into the runner's path";
                    }

                    // Preserve the scored run/space point for every pass type.
                    // Previously only through-balls used it; ordinary passes threw
                    // away the predicted route and aimed at the receiver's current feet.
                    Vector3 selectedReceivePoint = receivePoint;
                    Consider(ref best, ref bestScore, passAction,
                        receiver.PlayerId, selectedReceivePoint, passScore, passReason);
                }
            }

            // Wide players can cross into the penalty area; a player close to the
            // byline can instead cut the ball back toward the central scoring zone.
            float distanceToGoalLine = Mathf.Abs(
                context.OpponentGoalPosition.z - self.Position.z);
            if (Mathf.Abs(self.Position.x) >= 17f && distanceToGoalLine <= 31f)
            {
                Vector3 boxTarget = new Vector3(
                    0f, 0f,
                    context.OpponentGoalPosition.z - direction * 10f);
                float crossRisk = LaneRisk(self.Position, boxTarget, context.Opponents, 2.4f);
                float crossStyleBonus =
                    self.AttackingStyle == PrototypeAttackingPlayerStyle.WideCreator
                        ? 4.5f : 0f;
                float crossScore = 49f + crossStyleBonus +
                    Skill(self.Passing) * 0.20f +
                    Skill(self.Vision) * 0.13f +
                    Skill(self.CrossingTendency) * 0.055f +
                    Skill(teamPlan.CrossingInstruction) * 8f -
                    crossRisk * 2.0f -
                    distanceToGoalLine * 0.32f;

                bool nearByline = distanceToGoalLine < 12f;
                // The live ball position is more important than a cached attack
                // pattern here: the plan may still be inside its combination hold
                // window even though the carrier has already reached the byline.
                if (nearByline)
                    crossScore += 18f;
                if (teamPlan.AttackPattern == PrototypeAttackPattern.CutbackAttack &&
                    nearByline)
                    crossScore += 16f;

                boxTarget = SelectBestBoxDeliveryTarget(
                    context, self, direction, nearByline);
                Consider(ref best, ref bestScore,
                    nearByline ? PrototypeFootballAction.Cutback : PrototypeFootballAction.Cross,
                    -1, boxTarget, crossScore,
                    nearByline ? "Cut back from the byline" : "Cross into the penalty area");
            }

            // In the final wide channel, stop rewarding another dribble once the
            // carrier is within crossing distance. Prefer the actual box runner's
            // lane, not a stale pattern label or a fixed point in an empty box.
            float attackingGoalDepth = direction *
                (context.OpponentGoalPosition.z - self.Position.z);
            bool wideFinalThird = Mathf.Abs(self.Position.x) >= 15.5f &&
                attackingGoalDepth > 0f && attackingGoalDepth <= 22.5f;
            if (wideFinalThird)
            {
                int penaltyAreaRunnerCount = 0;
                if (teammates != null)
                {
                    for (int i = 0; i < teammates.Length; i++)
                    {
                        PrototypeDecisionPlayer runner = teammates[i];
                        if (runner.PlayerId == self.PlayerId ||
                            runner.IsGoalkeeper || !runner.IsOnside)
                            continue;

                        Vector3 runnerTarget = runner.HasMovementTarget
                            ? runner.MovementTarget : runner.Position;
                        float runnerGoalDepth = direction *
                            (context.OpponentGoalPosition.z - runnerTarget.z);
                        if (Mathf.Abs(runnerTarget.x) <= 20.16f &&
                            runnerGoalDepth >= -0.1f &&
                            runnerGoalDepth <= 16.7f &&
                            FlatDistance(self.Position, runnerTarget) <= 36f)
                            penaltyAreaRunnerCount++;
                    }
                }

                bool nearByline = attackingGoalDepth <= 12f;
                if (penaltyAreaRunnerCount > 0)
                {
                    Vector3 deliveryTarget = SelectBestBoxDeliveryTarget(
                        context, self, direction, nearByline);
                    float deliveryDistance = FlatDistance(
                        self.Position, deliveryTarget);
                    float deliveryHorizon = Mathf.Clamp(
                        deliveryDistance / 17f, 0.20f, 1.10f);
                    float deliveryRisk = Mathf.Max(
                        LaneRisk(self.Position, deliveryTarget,
                            context.Opponents, 2.4f),
                        PredictedLaneRisk(self.Position, deliveryTarget,
                            context.Opponents, deliveryHorizon, 2.4f) * 0.88f);

                    if (deliveryRisk <= 4.0f)
                    {
                        float deliveryConfidence = Mathf.Clamp01(
                            0.62f + Skill(self.Passing) * 0.0014f +
                            Skill(self.Vision) * 0.0010f +
                            Mathf.Min(penaltyAreaRunnerCount, 3) * 0.035f -
                            deliveryRisk * 0.025f);
                        return CreateDecision(
                            nearByline ? PrototypeFootballAction.Cutback :
                                PrototypeFootballAction.Cross,
                            -1, deliveryTarget, deliveryConfidence,
                            nearByline
                                ? "Final-third priority: cut back to a live box runner"
                                : "Final-third priority: deliver to a live box runner");
                    }
                }
            }

            // Dribbling competes with passing when a carrier has a real 1v1 lane.
            // A nearby defender creates a duel opportunity; a blocked lane never gets
            // rewarded, so the player does not blindly run into the opponent.
            Vector3[] dribbleTargets = BuildDribbleTargets(self.Position,
                context.OpponentGoalPosition, direction);

            for (int i = 0; i < dribbleTargets.Length; i++)
            {
                Vector3 target = dribbleTargets[i];
                float laneSpace = NearestOpponentDistance(context.Opponents, target);
                float predictionHorizon = Mathf.Clamp(
                    0.20f + FlatDistance(self.Position, target) / 18f,
                    0.20f, 0.70f);
                float laneRisk = PredictedLaneRisk(
                    self.Position, target, context.Opponents,
                    predictionHorizon, 2.5f);
                if (laneSpace < 3.2f || laneRisk > 3.0f)
                    continue;

                float duelBonus = pressure >= 2.2f && pressure <= 8.5f
                    ? Mathf.Lerp(5f, 9f,
                        Mathf.Clamp01(1f - Mathf.Abs(pressure - 5f) / 3.5f))
                    : 0f;
                float wideLaneBonus = Mathf.Abs(self.Position.x) > 13f ? 2f : 0f;
                float forwardProgress = direction * (target.z - self.Position.z);
                float progressionBonus =
                    Mathf.Clamp(forwardProgress, 0f, 14f) * 0.58f;
                float openLaneBonus = Mathf.Clamp(laneSpace - 3.2f, 0f, 8f) * 0.35f;

                float threatGain = EvaluateExpectedThreat(
                    target, context.OpponentGoalPosition) -
                    EvaluateExpectedThreat(self.Position, context.OpponentGoalPosition);
                float carryContinuation = EstimateContinuationValue(
                    context, self, target);
                float dribbleStyleBonus =
                    self.AttackingStyle == PrototypeAttackingPlayerStyle.BallCarrier
                        ? 5.0f : 0f;
                float dribbleScore = 39f + dribbleStyleBonus +
                    threatGain * 18f +
                    carryContinuation * 0.45f +
                    Skill(self.Dribbling) * 0.27f +
                    Skill(self.DribbleTendency) * 0.045f +
                    Skill(teamPlan.DribbleFreedomInstruction) * 5f +
                    Skill(self.Pace) * 0.10f +
                    Skill(self.Decisions) * 0.07f +
                    Mathf.Clamp(laneSpace, 0f, 10f) * 1.0f +
                    openLaneBonus -
                    laneRisk * 2.2f -
                    pressure * 0.45f +
                    duelBonus + wideLaneBonus + progressionBonus;

                // Near the wide byline the next useful action is normally a
                // cutback, cross or recycle pass. Penalise carrying toward the
                // boundary so a player cannot dribble the ball out while waiting
                // for a cached attack pattern to refresh.
                if (Mathf.Abs(self.Position.x) >= 15.5f &&
                    attackingGoalDepth > 0f && attackingGoalDepth <= 9.0f)
                    dribbleScore -= 26f;

                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.Dribble, -1, target,
                    dribbleScore, "Carry into the available lane");
            }

            // Shielding is a sensible fallback when the player is under heavy pressure
            // and neither a safe pass nor a shooting option is available.
            float shieldScore = 35f +
                Mathf.Max(0f, 7f - pressure) * 3.0f +
                Skill(self.Composure) * 0.16f +
                Skill(self.Decisions) * 0.08f;

            Consider(ref best, ref bestScore,
                PrototypeFootballAction.ShieldBall, -1, self.Position,
                shieldScore, "Shield the ball and wait for support");

            if (clearBoxFinishingChance)
            {
                // Commit to the high-value shot rather than allowing repeated
                // dribble/pass scores to suppress every attempt in the penalty area.
                PrototypeFootballDecision finish = CreateDecision(
                    PrototypeFootballAction.Shoot, -1, clearBoxShotTarget,
                    clearBoxShotConfidence,
                    "Clear central penalty-area chance — finish now");
                finish.Confidence = clearBoxShotConfidence;
                return finish;
            }

            best.Confidence = Mathf.Clamp01((bestScore + 10f) / 100f);
            return best;
        }

        private static PrototypeFootballDecision DecideAttackingMovement(
            PrototypeFootballDecisionContext context)
        {
            PrototypeDecisionPlayer self = context.Self;
            if (Skill(self.Stamina) < 14f)
            {
                return CreateDecision(PrototypeFootballAction.HoldPosition, -1,
                    self.Position, 0.55f, "Conserve energy and keep team shape");
            }

            int direction = SafeDirection(context.AttackDirection);
            Vector3 target = FormationZoneAnchor(context, self);
            string reason = "Maintain the role lane and offer a passing option";
            float confidenceBonus = 0f;
            int side = Mathf.Abs(context.BallPosition.x) > 2f
                ? (context.BallPosition.x > 0f ? 1 : -1)
                : (self.HomePosition.x >= 0f ? 1 : -1);
            PrototypeTeamTacticalPlan plan = context.TeamPlan;

            bool advancedAttackPhase =
                (int)plan.Phase >= (int)PrototypeAttackPhase.FinalThird;
            if (advancedAttackPhase && self.PlayerId == plan.NearPostRunnerId)
            {
                target = new Vector3(
                    plan.AttackingSide * 4.8f, 0f,
                    context.OpponentGoalPosition.z - direction * 8.0f);
                reason = "Attack the near-post lane";
                confidenceBonus = 0.14f;
            }
            else if (advancedAttackPhase && self.PlayerId == plan.PenaltySpotRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x * 0.18f, -3.2f, 3.2f),
                    0f, context.OpponentGoalPosition.z - direction * 11.2f);
                reason = "Occupy the penalty-spot finishing zone";
                confidenceBonus = 0.15f;
            }
            else if (advancedAttackPhase && self.PlayerId == plan.CutbackEdgeRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x * 0.12f, -4.5f, 4.5f),
                    0f, context.OpponentGoalPosition.z - direction * 17.5f);
                reason = "Arrive at the cutback edge of the box";
                confidenceBonus = 0.10f;
            }
            else if (advancedAttackPhase && self.PlayerId == plan.ReboundRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x * 0.30f, -8f, 8f),
                    0f, context.OpponentGoalPosition.z - direction * 14.8f);
                reason = "Attack the goalkeeper rebound zone";
                confidenceBonus = 0.08f;
            }
            else if (advancedAttackPhase && self.PlayerId == plan.SecondBallRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(-context.BallPosition.x * 0.18f, -9f, 9f),
                    0f, context.OpponentGoalPosition.z - direction * 22f);
                reason = "Hold the second-ball zone outside the box";
                confidenceBonus = 0.07f;
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.WallPass &&
                self.PlayerId == plan.WallPassLinkId && !self.HasBall)
            {
                PrototypeDecisionPlayer carrier = default(PrototypeDecisionPlayer);
                bool hasCarrier = false;
                if (context.Teammates != null)
                {
                    for (int i = 0; i < context.Teammates.Length; i++)
                    {
                        if (context.Teammates[i].HasBall)
                        {
                            carrier = context.Teammates[i];
                            hasCarrier = true;
                            break;
                        }
                    }
                }

                if (hasCarrier)
                {
                    Vector3 carrierFacing = carrier.FacingDirection;
                    carrierFacing.y = 0f;
                    if (carrierFacing.sqrMagnitude < 0.001f)
                        carrierFacing = Vector3.forward * direction;
                    carrierFacing.Normalize();
                    Vector3 supportSide =
                        Vector3.Cross(Vector3.up, carrierFacing).normalized;
                    target = carrier.Position + carrierFacing * 2.8f +
                        supportSide * (self.Position.x >= carrier.Position.x ? 4.2f : -4.2f);
                }
                else
                {
                    target = self.Position;
                }
                reason = "Show diagonally as the wall-pass link player";
                confidenceBonus = 0.12f;
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.WallPass &&
                self.PlayerId == plan.WallPassInitiatorId && !self.HasBall)
            {
                target = BuildOnsideStrikerRunTarget(
                    context, self, direction, true);
                reason = "Sprint beyond the defender after the wall pass";
                confidenceBonus = 0.16f;
            }
            else if ((plan.PredictedCarrierAction == PrototypeFootballAction.Pass ||
                      plan.PredictedCarrierAction == PrototypeFootballAction.ThroughPass ||
                      plan.PredictedCarrierAction == PrototypeFootballAction.SwitchPlay) &&
                self.PlayerId == plan.PredictedReceiverId &&
                plan.PredictedActionConfidence >= 0.32f)
            {
                target = plan.PredictedReceivePosition;
                reason = "Move early into the predicted passing lane";
                confidenceBonus = 0.11f;
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.PositionalRotation &&
                self.PlayerId == plan.DecoyRunnerId)
            {
                // False-nine style check: the striker briefly drops toward the ball
                // to drag a centre-back away from the lane the winger is attacking.
                target = new Vector3(
                    Mathf.Clamp(Mathf.Lerp(self.Position.x, context.BallPosition.x, 0.55f),
                        -12f, 12f),
                    0f, context.BallPosition.z - direction * 3.5f);
                reason = "Decoy check toward the ball to open the inside run";
                confidenceBonus = 0.10f;
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.PositionalRotation &&
                self.PlayerId == plan.InsideRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x - plan.AttackingSide * 8.5f,
                        -15f, 15f),
                    0f, context.BallPosition.z + direction * 10f);
                reason = "Winger rotates inside behind the decoy run";
                confidenceBonus = 0.12f;
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.PositionalRotation &&
                self.PlayerId == plan.RotationSupportId)
            {
                target = new Vector3(
                    Mathf.Clamp(plan.AttackingSide * 29f, -31f, 31f),
                    0f, context.BallPosition.z + direction * 12f);
                reason = "Full-back replaces the winger in the wide lane";
                confidenceBonus = 0.10f;
            }
            else if ((plan.AttackPattern == PrototypeAttackPattern.Direct ||
                      plan.AttackPattern == PrototypeAttackPattern.FourPlayerCombination) &&
                self.PlayerId == plan.TriangleLeftId &&
                self.PlayerId != plan.CombinationReceiverId)
            {
                target = BuildTriangleSupportTarget(
                    context, self, direction, true);
                reason = "Offer the left diagonal outlet in the passing triangle";
                confidenceBonus = 0.06f;
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.Direct &&
                self.PlayerId == plan.TriangleRightId &&
                self.PlayerId != plan.CombinationReceiverId)
            {
                target = BuildTriangleSupportTarget(
                    context, self, direction, false);
                reason = "Offer the right diagonal outlet in the passing triangle";
                confidenceBonus = 0.06f;
            }
            else if (self.PlayerId == plan.StrikerRunnerId)
            {
                if (plan.AttackPattern == PrototypeAttackPattern.CutbackAttack)
                {
                    target = new Vector3(
                        Mathf.Clamp(context.BallPosition.x * 0.18f, -5f, 5f),
                        0f, context.OpponentGoalPosition.z - direction * 11f);
                    reason = "Striker attacks the central cutback zone";
                }
                else
                {
                    target = BuildOnsideStrikerRunTarget(
                        context, self, direction, plan.IsCounterAttack ||
                            plan.AttackPattern == PrototypeAttackPattern.CounterAttack);
                    reason = plan.AttackPattern == PrototypeAttackPattern.ThirdManCombination
                        ? "Third-man runner attacks beyond the link player"
                        : "Striker attacks the central channel behind the defence";
                }
                confidenceBonus = 0.12f;
            }
            else if ((plan.AttackPattern == PrototypeAttackPattern.ThirdManCombination ||
                      plan.AttackPattern == PrototypeAttackPattern.FourPlayerCombination) &&
                self.PlayerId == plan.CombinationReceiverId)
            {
                // The link player checks toward the ball, creating a short first pass
                // while the striker continues beyond the defensive line.
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x * 0.42f, -14f, 14f),
                    0f, context.BallPosition.z + direction * 4.5f);
                reason = "Show between lines for the third-man wall pass";
                confidenceBonus = 0.10f;
            }
            else if (self.PlayerId == plan.OverlapRunnerId)
            {
                target = new Vector3(Mathf.Clamp(side * 29f, -31f, 31f), 0f,
                    context.BallPosition.z + direction * (plan.IsCounterAttack ? 16f : 11f));
                reason = plan.AttackPattern == PrototypeAttackPattern.PositionalRotation
                    ? "Overlap outside to replace the inside winger"
                    : "Overlap into the outside channel";
                confidenceBonus = 0.10f;
            }
            else if (self.PlayerId == plan.UnderlapRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x - side * 5.5f, -25f, 25f),
                    0f,
                    context.BallPosition.z + direction * (plan.IsCounterAttack ? 15f : 9f));
                reason = "Underlap into the half-space";
                confidenceBonus = 0.06f;
            }
            else if (self.PlayerId == plan.BetweenLinesRunnerId)
            {
                target = new Vector3(Mathf.Lerp(self.Position.x, context.BallPosition.x, 0.30f),
                    0f, context.BallPosition.z + direction * 9.5f);
                reason = "Find space between midfield and defence";
                confidenceBonus = 0.05f;
            }
            else if (self.PlayerId == plan.FarPostRunnerId)
            {
                if (plan.AttackPattern == PrototypeAttackPattern.FourPlayerCombination)
                {
                    target = new Vector3(
                        Mathf.Clamp(-plan.AttackingSide * 27f, -30f, 30f),
                        0f, context.BallPosition.z + direction * 7.5f);
                    reason = "Fourth player holds width as the switch outlet";
                    confidenceBonus = 0.08f;
                }
                else if (plan.AttackPattern == PrototypeAttackPattern.OverloadAndSwitch)
                {
                    target = new Vector3(-plan.AttackingSide * 26f, 0f,
                        context.BallPosition.z + direction * 8f);
                    reason = "Stay wide in the far-side switch lane";
                    confidenceBonus = 0.08f;
                }
                else
                {
                    target = new Vector3(Mathf.Clamp(-side * 17f, -25f, 25f),
                        0f, context.OpponentGoalPosition.z - direction * 7.5f);
                    reason = "Attack the far-post space";
                    confidenceBonus = 0.05f;
                }
            }
            else if (plan.AttackPattern == PrototypeAttackPattern.CutbackAttack &&
                self.PlayerId == plan.BetweenLinesRunnerId)
            {
                target = new Vector3(
                    Mathf.Clamp(context.BallPosition.x * 0.12f, -5f, 5f),
                    0f, context.OpponentGoalPosition.z - direction * 17f);
                reason = "Arrive late at the edge of the box for the cutback";
                confidenceBonus = 0.07f;
            }
            else
            {
                target = FindBestSupportTarget(context, self, target, direction);
                target = SeparateSupportTarget(target, context.Teammates, self.PlayerId);
            }

            // Rest defence: centre-backs and the holding midfielder stay goal-side
            // so a turnover does not expose the whole team.
            if (self.Role == PrototypePlayerRole.CentreBack ||
                self.Role == PrototypePlayerRole.DefensiveMidfielder)
            {
                Vector3 restPosition = FormationZoneAnchor(context, self);
                float forwardLimit = context.BallPosition.z -
                    direction * (self.Role == PrototypePlayerRole.CentreBack ? 9f : 5f);
                if (direction * (target.z - forwardLimit) > 0f)
                    target.z = forwardLimit;
                target = Vector3.Lerp(target, restPosition, 0.35f);
                reason = "Hold rest-defence cover behind the attack";
            }

            float ballDistance = FlatDistance(self.Position, context.BallPosition);
            float forwardRun = direction * (target.z - self.Position.z);
            float runStyleBonus =
                self.AttackingStyle == PrototypeAttackingPlayerStyle.DirectRunner
                    ? 3.5f : 0f;
            float score = 56f + runStyleBonus +
                Skill(context.TeamPlan.TempoInstruction) * 5f +
                Skill(self.OffBallMovementTendency) * 0.04f +
                Skill(self.Positioning) * 0.16f +
                Skill(self.Decisions) * 0.12f +
                Skill(self.Pace) * 0.08f +
                Mathf.Clamp(forwardRun, -6f, 18f) * 0.72f -
                Mathf.Max(0f, 5f - ballDistance) * 1.2f;

            return CreateDecision(PrototypeFootballAction.SupportRun, -1,
                ClampPitch(target), Mathf.Clamp01(score / 100f + confidenceBonus), reason);
        }

        private static Vector3 BuildOnsideStrikerRunTarget(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer striker,
            int direction,
            bool counterAttack)
        {
            float ballProgress = direction * context.BallPosition.z;
            float highestDefender = float.NegativeInfinity;
            float secondHighestDefender = float.NegativeInfinity;

            if (context.Opponents != null)
            {
                for (int i = 0; i < context.Opponents.Length; i++)
                {
                    float progress = direction * context.Opponents[i].Position.z;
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

            // Stay behind the second-last opponent and the ball line. The one-metre
            // safety margin avoids repeated offside toggles while the defence moves.
            if (float.IsNegativeInfinity(secondHighestDefender))
                secondHighestDefender = 52.5f;
            float offsideLine = Mathf.Max(ballProgress, secondHighestDefender);
            // Keep every check-to-feet and spin-behind target onside using the
            // same safety margin as the initial striker run target.
            float safeOffsideProgress = offsideLine - 0.9f;
            float runDistance = counterAttack ? 17f : 11.5f;
            float targetProgress = Mathf.Min(
                ballProgress + runDistance, safeOffsideProgress);
            targetProgress = Mathf.Max(ballProgress - 1f, targetProgress);

            float centralLaneX = Mathf.Clamp(
                Mathf.Lerp(striker.Position.x, context.BallPosition.x * 0.18f, 0.42f),
                -6.5f, 6.5f);
            Vector3 behindTarget = ClampPitch(new Vector3(
                centralLaneX, 0f, direction * targetProgress));

            // Time the run against the carrier's body orientation and pressure.
            // When the passer cannot release, the striker checks toward the ball;
            // once the passing lane opens, the striker spins behind the defence.
            PrototypeDecisionPlayer carrier = default(PrototypeDecisionPlayer);
            bool hasCarrier = false;
            if (context.Teammates != null)
            {
                for (int i = 0; i < context.Teammates.Length; i++)
                {
                    if (context.Teammates[i].HasBall)
                    {
                        carrier = context.Teammates[i];
                        hasCarrier = true;
                        break;
                    }
                }
            }

            if (hasCarrier)
            {
                Vector3 attackingForward = Vector3.forward * direction;
                Vector3 carrierFacing = carrier.FacingDirection;
                carrierFacing.y = 0f;
                if (carrierFacing.sqrMagnitude > 0.001f)
                    carrierFacing.Normalize();
                float facingForward = Vector3.Dot(carrierFacing, attackingForward);
                float carrierPressure = NearestOpponentDistance(
                    context.Opponents, carrier.Position);
                float passDistance = FlatDistance(carrier.Position, behindTarget);
                float passFlightTime = passDistance /
                    Mathf.Lerp(15f, 21f, Skill(carrier.Passing) / 100f);
                float runTime = TimeToReach(striker, behindTarget);
                bool hasReleaseWindow = facingForward > 0.28f &&
                    carrierPressure > 3.4f &&
                    runTime >= passFlightTime - 0.20f;

                if (!hasReleaseWindow)
                {
                    Vector3 checkToFeet = new Vector3(
                        Mathf.Lerp(striker.Position.x, carrier.Position.x, 0.38f),
                        0f, carrier.Position.z - direction * 3.0f);
                    float checkProgress = Mathf.Min(
                        direction * checkToFeet.z, safeOffsideProgress);
                    checkToFeet.z = direction * checkProgress;
                    return ClampPitch(checkToFeet);
                }

                if (runTime > passFlightTime + 1.15f)
                {
                    Vector3 adjusted = Vector3.MoveTowards(
                        striker.Position, behindTarget,
                        Mathf.Max(0f, runTime - passFlightTime - 0.55f) * 2.0f);
                    adjusted.z = Mathf.Min(
                        direction * adjusted.z, safeOffsideProgress) * direction;
                    behindTarget = ClampPitch(adjusted);
                }
            }

            return behindTarget;
        }

        private static PrototypeFootballDecision DecideDefending(
            PrototypeFootballDecisionContext context)
        {
            PrototypeDecisionPlayer self = context.Self;
            if (self.IsGoalkeeper || self.Role == PrototypePlayerRole.Goalkeeper)
                return DecideGoalkeeper(context);

            PrototypeDecisionPlayer carrier;
            bool hasCarrier = FindNearestPlayer(context.Opponents,
                context.BallPosition, out carrier);
            Vector3 ownGoal = context.OwnGoalPosition;
            float distanceToBall = FlatDistance(self.Position, context.BallPosition);
            PrototypeTeamTacticalPlan plan = context.TeamPlan;
            float bestScore = float.MinValue;
            Vector3 coverTarget = DefensiveShapeTarget(context, self);
            PrototypeFootballDecision best = CreateDecision(
                PrototypeFootballAction.CoverSpace, -1,
                coverTarget, 0.45f, "Keep the defensive block compact");

            if (self.PlayerId == plan.PrimaryPresserId)
            {
                Vector3 pressDirection = hasCarrier
                    ? carrier.Position - ownGoal
                    : context.BallPosition - ownGoal;
                pressDirection.y = 0f;
                if (pressDirection.sqrMagnitude > 0.001f)
                    pressDirection.Normalize();
                else
                    pressDirection = new Vector3(0f, 0f,
                        SafeDirection(context.AttackDirection));

                // Approach goal-side and show the carrier toward the touchline.
                Vector3 pressTarget = context.BallPosition - pressDirection * 1.35f;
                float touchlineSign = context.BallPosition.x >= 0f ? -1f : 1f;
                pressTarget.x += touchlineSign * 0.22f * Mathf.Clamp01(
                    (32f - Mathf.Abs(context.BallPosition.x)) / 12f);
                float pressScore = 78f +
                    Skill(self.Tackling) * 0.14f +
                    Skill(self.Decisions) * 0.12f +
                    Skill(self.Pace) * 0.08f -
                    distanceToBall * 0.48f;
                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.Press, hasCarrier ? carrier.PlayerId : -1,
                    ClampPitch(pressTarget), pressScore,
                    "Primary presser closes from the goal side and forces play outside");
            }
            else if (self.PlayerId == plan.CoverShadowId)
            {
                Vector3 shadowTarget = plan.CoverShadowTarget;
                float shadowDistance = FlatDistance(self.Position, shadowTarget);
                float coverScore = 76f +
                    Skill(self.Positioning) * 0.18f +
                    Skill(self.Decisions) * 0.12f - shadowDistance * 0.32f;
                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.CoverSpace, plan.CoverShadowThreatId,
                    shadowTarget, coverScore,
                    "Cover the passing shadow behind the first presser");
            }
            else if (self.PlayerId == plan.DefensiveBalancerId)
            {
                Vector3 balanceTarget = plan.DefensiveBalancerTarget;
                float balanceDistance = FlatDistance(self.Position, balanceTarget);
                float balanceScore = 74f +
                    Skill(self.Positioning) * 0.16f +
                    Skill(self.Decisions) * 0.12f -
                    balanceDistance * 0.30f;
                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.CoverSpace, -1,
                    balanceTarget, balanceScore,
                    "Hold central balance and protect the switch lane");
            }
            else
            {
                Vector3 predictedBall = context.BallPosition + context.BallVelocity * 0.32f;
                float interceptDistance = FlatDistance(self.Position, predictedBall);
                float opponentArrival = NearestOpponentReachTime(context.Opponents, predictedBall);
                float ownArrival = TimeToReach(self, predictedBall);
                float interceptScore = 46f +
                    Skill(self.Positioning) * 0.13f +
                    Skill(self.Decisions) * 0.13f +
                    (opponentArrival - ownArrival) * 5f -
                    interceptDistance * 0.60f;
                if (interceptDistance < 14f && ownArrival < opponentArrival + 0.25f)
                {
                    Consider(ref best, ref bestScore,
                        PrototypeFootballAction.Intercept, -1,
                        predictedBall, interceptScore,
                        "Step into the pass when arrival time gives an advantage");
                }

                PrototypeDecisionPlayer nearestThreat;
                if (FindNearestOutfieldPlayer(
                    context.Opponents, self.Position, out nearestThreat))
                {
                    Vector3 goalSide = ownGoal - nearestThreat.Position;
                    goalSide.y = 0f;
                    if (goalSide.sqrMagnitude > 0.001f)
                        goalSide.Normalize();
                    else
                        goalSide = new Vector3(0f, 0f,
                            -SafeDirection(context.AttackDirection));
                    Vector3 markTarget = nearestThreat.Position + goalSide * 3.2f;
                    float markDistance = FlatDistance(self.Position, markTarget);
                    float markScore = 61f +
                        Skill(self.Positioning) * 0.16f +
                        Skill(self.Decisions) * 0.10f - markDistance * 0.55f;
                    if (hasCarrier && nearestThreat.PlayerId == carrier.PlayerId)
                        markScore += 1.5f;
                    Consider(ref best, ref bestScore,
                        PrototypeFootballAction.Mark, nearestThreat.PlayerId,
                        markTarget, markScore,
                        "Track a local threat while staying between opponent and goal");
                }

                float coverDistance = FlatDistance(self.Position, coverTarget);
                float shapeScore = 61f +
                    Skill(self.Positioning) * 0.18f +
                    Skill(self.Decisions) * 0.10f - coverDistance * 0.35f;
                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.CoverSpace, -1,
                    coverTarget, shapeScore,
                    "Recover the compact role-specific defensive block");
            }

            best.Confidence = Mathf.Clamp01((bestScore + 10f) / 100f);
            return best;
        }

        private static Vector3 DefensiveShapeTarget(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer self)
        {
            int direction = SafeDirection(context.AttackDirection);
            float ballToGoal = FlatDistance(context.BallPosition, context.OwnGoalPosition);
            float lineDepth = Mathf.Clamp(ballToGoal * 0.42f, 10f, 30f);
            float lineZ = context.OwnGoalPosition.z + direction * lineDepth;
            float ballX = Mathf.Clamp(context.BallPosition.x, -26f, 26f);
            float side = Mathf.Sign(self.Position.x);
            if (Mathf.Abs(side) < 0.1f)
                side = self.PlayerId % 2 == 0 ? -1f : 1f;

            float targetX = self.Position.x;
            float targetZ = lineZ;
            switch (self.Role)
            {
                case PrototypePlayerRole.CentreBack:
                    targetX = Mathf.Lerp(self.Position.x, ballX * 0.38f, 0.24f);
                    break;
                case PrototypePlayerRole.FullBack:
                    targetX = Mathf.Clamp(side * 27f + ballX * 0.12f, -30f, 30f);
                    targetZ += direction * 5.5f;
                    break;
                case PrototypePlayerRole.DefensiveMidfielder:
                    targetX = Mathf.Lerp(self.Position.x, ballX, 0.48f);
                    targetZ += direction * 10f;
                    break;
                case PrototypePlayerRole.CentralMidfielder:
                    targetX = Mathf.Lerp(self.Position.x, ballX, 0.38f);
                    targetZ += direction * 16f;
                    break;
                case PrototypePlayerRole.AttackingMidfielder:
                    targetX = Mathf.Lerp(self.Position.x, ballX, 0.25f);
                    targetZ += direction * 21f;
                    break;
                case PrototypePlayerRole.Winger:
                    targetX = Mathf.Clamp(side * 24f + ballX * 0.10f, -30f, 30f);
                    targetZ += direction * 23f;
                    break;
                case PrototypePlayerRole.Striker:
                    targetX = Mathf.Lerp(self.Position.x, ballX, 0.16f);
                    targetZ += direction * 28f;
                    break;
            }

            return ClampPitch(new Vector3(targetX, 0f, targetZ));
        }

        private static PrototypeFootballDecision DecideGoalkeeper(
            PrototypeFootballDecisionContext context)
        {
            PrototypeDecisionPlayer keeper = context.Self;
            float ballToGoal = FlatDistance(context.BallPosition, context.OwnGoalPosition);
            float keeperToBall = FlatDistance(keeper.Position, context.BallPosition);

            if (ballToGoal < 23f && keeperToBall < 17f)
            {
                Vector3 rushTarget = Vector3.MoveTowards(
                    context.BallPosition, context.OwnGoalPosition, 2.5f);
                float score = 68f + Skill(keeper.Decisions) * 0.12f -
                    keeperToBall * 0.75f;

                return CreateDecision(PrototypeFootballAction.GoalkeeperRush, -1,
                    rushTarget, Mathf.Clamp01(score / 100f),
                    "Close the angle and attack the loose ball");
            }

            Vector3 linePosition = context.OwnGoalPosition;
            // Keep the keeper central to the ball's lateral lane and let them
            // step off the goal line as the attack approaches the penalty area.
            linePosition.x = Mathf.Clamp(context.BallPosition.x * 0.42f, -5.5f, 5.5f);
            float danger = Mathf.InverseLerp(42f, 12f, ballToGoal);
            linePosition.z += SafeDirection(context.AttackDirection) *
                Mathf.Lerp(1.7f, 4.2f, danger);

            return CreateDecision(PrototypeFootballAction.GoalkeeperHold, -1,
                linePosition, 0.72f, "Keep goal-side and adjust with the ball");
        }

        private static Vector3 SupportPosition(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer self,
            int direction)
        {
            Vector3 ball = context.BallPosition;
            float homeLane = Mathf.Sign(self.Position.x);
            if (Mathf.Abs(homeLane) < 0.1f)
                homeLane = self.PlayerId % 2 == 0 ? -1f : 1f;

            float targetX;
            float depth;

            switch (self.Role)
            {
                case PrototypePlayerRole.Goalkeeper:
                    return self.Position;
                case PrototypePlayerRole.CentreBack:
                    targetX = Mathf.Lerp(self.Position.x, ball.x, 0.18f);
                    depth = -13f;
                    break;
                case PrototypePlayerRole.FullBack:
                    targetX = homeLane * 26f;
                    depth = 1f;
                    break;
                case PrototypePlayerRole.DefensiveMidfielder:
                    targetX = Mathf.Lerp(self.Position.x, ball.x, 0.42f);
                    depth = -7f;
                    break;
                case PrototypePlayerRole.CentralMidfielder:
                    targetX = Mathf.Lerp(self.Position.x, ball.x, 0.55f);
                    depth = 2f;
                    break;
                case PrototypePlayerRole.AttackingMidfielder:
                    targetX = Mathf.Lerp(self.Position.x, ball.x * 0.55f, 0.50f);
                    depth = 10f;
                    break;
                case PrototypePlayerRole.Winger:
                    targetX = homeLane * 25f;
                    depth = 9f;
                    break;
                default:
                    targetX = Mathf.Lerp(self.Position.x, ball.x * 0.35f, 0.45f);
                    depth = 14f;
                    break;
            }

            float staminaFactor = Mathf.Lerp(0.55f, 1f, Skill(self.Stamina) / 100f);
            targetX = Mathf.Lerp(self.Position.x, targetX, staminaFactor);
            float targetZ = ball.z + direction * depth;

            return ClampPitch(new Vector3(targetX, 0f, targetZ));
        }

        internal static float EvaluateExpectedThreat(
            Vector3 position, Vector3 opponentGoal)
        {
            float goalDistance = FlatDistance(position, opponentGoal);
            float depth = Mathf.Clamp01((52.5f - goalDistance) / 46f);
            float centrality = 1f - Mathf.Clamp01(Mathf.Abs(position.x) / 34f);
            return Mathf.Clamp01(
                Mathf.Pow(depth, 1.55f) * (0.66f + centrality * 0.34f));
        }

        private static float EstimateExpectedGoalValue(
            PrototypeDecisionPlayer shooter, float distance,
            float visibleAngle, float laneRisk)
        {
            float range = Mathf.Clamp01((30f - distance) / 27f);
            float angle = Mathf.Clamp01(visibleAngle / 62f);
            float technical = Skill(shooter.Shooting) / 100f;
            float composure = Skill(shooter.Composure) / 100f;
            float blocked = Mathf.Clamp01(laneRisk / 4f);
            return Mathf.Clamp01(
                0.015f + Mathf.Pow(range, 1.35f) *
                (0.10f + angle * 0.22f + technical * 0.12f +
                 composure * 0.045f) * (1f - blocked * 0.72f));
        }

        // Two-ply utility search after a proposed pass: estimate the receiver's
        // best immediate shot, carry or next pass. It runs only at decision time.
        private static float EstimateContinuationValue(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer receiver, Vector3 receivePoint)
        {
            float startThreat = EvaluateExpectedThreat(
                receivePoint, context.OpponentGoalPosition);
            float best = 0f;
            float shotDistance = FlatDistance(
                receivePoint, context.OpponentGoalPosition);
            if (shotDistance <= 22f)
            {
                float shotLane = LaneRisk(
                    receivePoint, context.OpponentGoalPosition,
                    context.Opponents, 2.0f);
                best = Mathf.Max(best,
                    Mathf.Clamp01((22f - shotDistance) / 22f) * 5.5f -
                    shotLane * 0.75f);
            }

            if (context.Teammates == null)
                return Mathf.Clamp(best, 0f, 10f);

            for (int i = 0; i < context.Teammates.Length; i++)
            {
                PrototypeDecisionPlayer outlet = context.Teammates[i];
                if (outlet.PlayerId == receiver.PlayerId ||
                    outlet.PlayerId == context.Self.PlayerId ||
                    outlet.IsGoalkeeper || !outlet.IsOnside)
                    continue;

                Vector3 target = outlet.HasMovementTarget
                    ? outlet.MovementTarget
                    : outlet.Position + outlet.Velocity * 0.20f;
                target = ClampPitch(target);
                float distance = FlatDistance(receivePoint, target);
                if (distance < 4f || distance > 30f)
                    continue;

                float laneRisk = LaneRisk(
                    receivePoint, target, context.Opponents, 2.0f);
                float opponentSpace = NearestOpponentDistance(
                    context.Opponents, target);
                float ownArrival = TimeToReach(outlet, target);
                float opponentArrival = NearestOpponentReachTime(
                    context.Opponents, target);
                float controlAdvantage = Mathf.Clamp(
                    opponentArrival - ownArrival, -1.5f, 2f);
                float threatGain = EvaluateExpectedThreat(
                    target, context.OpponentGoalPosition) - startThreat;
                float score = threatGain * 24f +
                    Mathf.Clamp(opponentSpace, 0f, 10f) * 0.30f +
                    controlAdvantage * 1.8f -
                    laneRisk * 1.7f - distance * 0.045f +
                    Skill(receiver.Vision) * 0.012f;
                best = Mathf.Max(best, score);
            }

            Vector3 forward = Vector3.forward * SafeDirection(context.AttackDirection);
            Vector3 carryPoint = receivePoint + forward * 5.5f;
            float carrySpace = NearestOpponentDistance(context.Opponents, carryPoint);
            float carryRisk = LaneRisk(
                receivePoint, carryPoint, context.Opponents, 2.4f);
            float carryGain = EvaluateExpectedThreat(
                carryPoint, context.OpponentGoalPosition) - startThreat;
            best = Mathf.Max(best,
                carryGain * 22f + Mathf.Clamp(carrySpace, 0f, 9f) * 0.28f -
                carryRisk * 1.5f);

            return Mathf.Clamp(best, 0f, 10f);
        }

        internal static float PredictedLaneRisk(
            Vector3 start, Vector3 end,
            PrototypeDecisionPlayer[] opponents,
            float predictionHorizon, float dangerRadius)
        {
            if (opponents == null)
                return 0f;

            float risk = 0f;
            float safePredictionTime = Mathf.Clamp(predictionHorizon, 0f, 1.30f);
            for (int i = 0; i < opponents.Length; i++)
            {
                // Project the defender toward the time the ball is expected to
                // pass through the lane, but cap the straight-line estimate so a
                // player cannot unrealistically teleport through a sharp turn.
                Vector3 predictedDisplacement = Vector3.ClampMagnitude(
                    opponents[i].Velocity * safePredictionTime, 5.2f);
                Vector3 predicted = opponents[i].Position + predictedDisplacement;
                float distance = DistanceToSegment(predicted, start, end);
                if (distance < dangerRadius)
                    risk += (dangerRadius - distance) / dangerRadius;
            }
            return risk;
        }

        private static float EvaluateTrianglePassOption(
            Vector3 carrierPosition,
            Vector3 receiverPosition,
            PrototypeDecisionPlayer[] teammates,
            int receiverId)
        {
            if (teammates == null)
                return 0f;

            Vector3 carrierToReceiver = receiverPosition - carrierPosition;
            carrierToReceiver.y = 0f;
            if (carrierToReceiver.sqrMagnitude < 0.01f)
                return 0f;

            float bestBonus = 0f;
            for (int i = 0; i < teammates.Length; i++)
            {
                PrototypeDecisionPlayer support = teammates[i];
                if (support.PlayerId == receiverId || support.IsGoalkeeper)
                    continue;

                Vector3 carrierToSupport = support.Position - carrierPosition;
                carrierToSupport.y = 0f;
                float supportDistance = carrierToSupport.magnitude;
                float receiverSupportGap =
                    FlatDistance(receiverPosition, support.Position);
                if (supportDistance < 4.5f || supportDistance > 24f ||
                    receiverSupportGap < 4.5f || receiverSupportGap > 20f)
                    continue;

                float angle = Vector3.Angle(carrierToReceiver, carrierToSupport);
                if (angle < 32f || angle > 148f)
                    continue;

                float angleQuality = 1f - Mathf.Abs(90f - angle) / 90f;
                float spacingQuality = Mathf.Clamp01(
                    (receiverSupportGap - 4.5f) / 8f);
                bestBonus = Mathf.Max(bestBonus,
                    2.5f + angleQuality * 3.0f + spacingQuality * 1.5f);
            }

            return bestBonus;
        }

        private static float TriangleGeometryBonus(
            Vector3 ballPosition,
            Vector3 candidate,
            PrototypeDecisionPlayer[] teammates,
            int selfId)
        {
            if (teammates == null)
                return 0f;

            float bonus = 0f;
            Vector3 fromBall = candidate - ballPosition;
            fromBall.y = 0f;
            if (fromBall.sqrMagnitude < 0.01f)
                return 0f;

            for (int i = 0; i < teammates.Length; i++)
            {
                PrototypeDecisionPlayer teammate = teammates[i];
                if (teammate.PlayerId == selfId || teammate.IsGoalkeeper)
                    continue;

                Vector3 otherRay = teammate.Position - ballPosition;
                otherRay.y = 0f;
                float otherDistance = otherRay.magnitude;
                float gap = FlatDistance(candidate, teammate.Position);
                if (otherDistance < 4f || otherDistance > 22f ||
                    gap < 4.5f || gap > 20f)
                    continue;

                float angle = Vector3.Angle(fromBall, otherRay);
                if (angle >= 35f && angle <= 145f)
                    bonus = Mathf.Max(bonus,
                        1.5f + Mathf.Clamp01(1f - Mathf.Abs(90f - angle) / 90f) * 3f);
            }

            return bonus;
        }

        private static Vector3 SelectBestShotTarget(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer shooter,
            out float targetQuality)
        {
            int direction = SafeDirection(context.AttackDirection);
            Vector3 goalCenter = context.OpponentGoalPosition;
            Vector3 leftTarget = new Vector3(-2.65f, 0.55f,
                goalCenter.z + direction * 0.12f);
            Vector3 rightTarget = new Vector3(2.65f, 0.55f,
                goalCenter.z + direction * 0.12f);

            PrototypeDecisionPlayer goalkeeper = default(PrototypeDecisionPlayer);
            bool hasGoalkeeper = false;
            float nearestGoalkeeper = float.MaxValue;
            if (context.Opponents != null)
            {
                for (int i = 0; i < context.Opponents.Length; i++)
                {
                    if (!context.Opponents[i].IsGoalkeeper)
                        continue;
                    float distance = FlatDistance(
                        context.Opponents[i].Position, goalCenter);
                    if (distance < nearestGoalkeeper)
                    {
                        nearestGoalkeeper = distance;
                        goalkeeper = context.Opponents[i];
                        hasGoalkeeper = true;
                    }
                }
            }

            float shotDistance = FlatDistance(shooter.Position, goalCenter);
            float estimatedShotTime = Mathf.Clamp(shotDistance / 24f, 0.16f, 0.95f);
            float leftRisk = Mathf.Max(
                LaneRisk(shooter.Position, leftTarget, context.Opponents, 1.9f),
                PredictedLaneRisk(
                    shooter.Position, leftTarget, context.Opponents,
                    estimatedShotTime, 1.9f) * 0.88f);
            float rightRisk = Mathf.Max(
                LaneRisk(shooter.Position, rightTarget, context.Opponents, 1.9f),
                PredictedLaneRisk(
                    shooter.Position, rightTarget, context.Opponents,
                    estimatedShotTime, 1.9f) * 0.88f);
            float leftScore = -leftRisk * 4.4f;
            float rightScore = -rightRisk * 4.4f;

            Vector3 predictedKeeperPosition = goalkeeper.Position;
            if (hasGoalkeeper)
            {
                Vector3 keeperDisplacement = Vector3.ClampMagnitude(
                    goalkeeper.Velocity * estimatedShotTime, 3.2f);
                predictedKeeperPosition += keeperDisplacement;
                predictedKeeperPosition.x = Mathf.Clamp(
                    predictedKeeperPosition.x, -4.1f, 4.1f);
                float keeperDepthLimitA = goalCenter.z - direction * 2.6f;
                float keeperDepthLimitB = goalCenter.z + direction * 0.7f;
                predictedKeeperPosition.z = Mathf.Clamp(
                    predictedKeeperPosition.z,
                    Mathf.Min(keeperDepthLimitA, keeperDepthLimitB),
                    Mathf.Max(keeperDepthLimitA, keeperDepthLimitB));

                leftScore += Mathf.Min(
                    FlatDistance(leftTarget, predictedKeeperPosition), 7f) * 1.55f;
                rightScore += Mathf.Min(
                    FlatDistance(rightTarget, predictedKeeperPosition), 7f) * 1.55f;
            }

            // Aim across the keeper's predicted movement, not only his current
            // position. This avoids repeatedly shooting into the keeper's set stance.
            if (hasGoalkeeper)
            {
                if (predictedKeeperPosition.x < -0.55f)
                    rightScore += 2.8f;
                else if (predictedKeeperPosition.x > 0.55f)
                    leftScore += 2.8f;
            }

            targetQuality = Mathf.Max(leftScore, rightScore);
            return leftScore >= rightScore ? leftTarget : rightTarget;
        }

        private static Vector3 SelectBestBoxDeliveryTarget(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer carrier,
            int direction,
            bool cutback)
        {
            float goalZ = context.OpponentGoalPosition.z;
            float depth = cutback ? 13.5f : 9.5f;
            Vector3 best = new Vector3(0f, 0f, goalZ - direction * depth);
            float bestScore = float.MinValue;

            // Prefer a moving teammate's actual attacking lane over a fixed
            // landing coordinate. Each candidate is checked against defenders,
            // interception lanes and the receiver's arrival advantage.
            if (context.Teammates != null)
            {
                for (int i = 0; i < context.Teammates.Length; i++)
                {
                    PrototypeDecisionPlayer receiver = context.Teammates[i];
                    if (receiver.PlayerId == carrier.PlayerId ||
                        receiver.IsGoalkeeper || !receiver.IsOnside)
                        continue;

                    Vector3 candidate = receiver.HasMovementTarget
                        ? receiver.MovementTarget
                        : receiver.Position + receiver.Velocity * 0.25f;
                    candidate.y = 0f;
                    float goalDepth = direction * (goalZ - candidate.z);
                    bool insidePenaltyArea =
                        Mathf.Abs(candidate.x) <= 20.16f &&
                        goalDepth >= -0.1f && goalDepth <= 16.7f;
                    if (!insidePenaltyArea)
                        continue;

                    float laneRisk = LaneRisk(
                        carrier.Position, candidate, context.Opponents, 2.2f);
                    float opponentSpace = NearestOpponentDistance(
                        context.Opponents, candidate);
                    float receiverArrival = TimeToReach(receiver, candidate);
                    float opponentArrival = NearestOpponentReachTime(
                        context.Opponents, candidate);
                    float arrivalAdvantage = Mathf.Clamp(
                        opponentArrival - receiverArrival, -1.5f, 2.5f);
                    float threat = EvaluateExpectedThreat(
                        candidate, context.OpponentGoalPosition);
                    float targetScore = threat * 18f +
                        Mathf.Clamp(opponentSpace, 0f, 13f) * 0.8f +
                        arrivalAdvantage * 3.2f -
                        laneRisk * 2.4f -
                        Mathf.Max(0f, FlatDistance(carrier.Position, candidate) - 28f) * 0.25f;

                    if (cutback &&
                        (receiver.PlayerId == context.TeamPlan.CutbackEdgeRunnerId ||
                         receiver.PlayerId == context.TeamPlan.ReboundRunnerId))
                        targetScore += 4.5f;
                    if (!cutback &&
                        (receiver.PlayerId == context.TeamPlan.NearPostRunnerId ||
                         receiver.PlayerId == context.TeamPlan.FarPostRunnerId ||
                         receiver.PlayerId == context.TeamPlan.PenaltySpotRunnerId))
                        targetScore += 4.5f;

                    if (targetScore > bestScore)
                    {
                        bestScore = targetScore;
                        best = candidate;
                    }
                }
            }

            // Spatial fallback keeps a sensible cross target when no runner
            // has entered the box at the moment the ball carrier evaluates play.
            float[] lateralTargets = { -5.2f, 0f, 5.2f };
            for (int i = 0; i < lateralTargets.Length; i++)
            {
                Vector3 candidate = new Vector3(
                    lateralTargets[i], 0f, goalZ - direction * depth);
                float opponentSpace = NearestOpponentDistance(
                    context.Opponents, candidate);
                float laneRisk = LaneRisk(
                    carrier.Position, candidate, context.Opponents, 2.2f);
                float threat = EvaluateExpectedThreat(
                    candidate, context.OpponentGoalPosition);
                float score = threat * 18f +
                    Mathf.Min(opponentSpace, 14f) * 0.75f -
                    laneRisk * 2.2f -
                    Mathf.Abs(candidate.x - carrier.Position.x) * 0.12f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = candidate;
                }
            }

            return ClampPitch(best);
        }

        private static Vector3 BuildTriangleSupportTarget(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer self,
            int direction,
            bool leftSide)
        {
            float lateralOffset = Mathf.Lerp(
                4.5f, 11f,
                Mathf.Clamp01(context.TeamPlan.WidthInstruction)) *
                Mathf.Lerp(0.86f, 1.10f,
                    Mathf.Clamp01(FlatDistance(self.Position, context.BallPosition) / 22f));
            float depthOffset = leftSide ? 5.2f : 7.6f;
            float side = leftSide ? -1f : 1f;

            Vector3 target = new Vector3(
                context.BallPosition.x + side * lateralOffset,
                0f,
                context.BallPosition.z + direction * depthOffset);
            return ClampPitch(target);
        }

        private static Vector3 FindBestSupportTarget(
            PrototypeFootballDecisionContext context,
            PrototypeDecisionPlayer self,
            Vector3 baseTarget,
            int direction)
        {
            Vector3 bestTarget = baseTarget;
            float bestScore = float.MinValue;

            // Probe nearby receiving lanes in both dimensions. The small search
            // keeps role shape while avoiding defenders and teammates.
            for (int xStep = -2; xStep <= 2; xStep++)
            {
                for (int zStep = -1; zStep <= 1; zStep++)
                {
                    Vector3 candidate = ClampPitch(baseTarget + new Vector3(
                        xStep * 4f, 0f, zStep * direction * 3.5f));

                    float opponentSpace = NearestOpponentDistance(
                        context.Opponents, candidate);
                    float teammateSpace = NearestTeammateDistance(
                        context.Teammates, self.PlayerId, candidate);
                    float forwardProgress = direction *
                        (candidate.z - self.Position.z);
                    float roleLanePenalty = Mathf.Abs(candidate.x - baseTarget.x) * 0.62f +
                        Mathf.Abs(candidate.z - baseTarget.z) * 0.28f;

                    // Prefer a pocket our own player can reach before the opponent.
                    // This is a lightweight pitch-control estimate using live velocity,
                    // pace, acceleration and turn cost rather than distance alone.
                    float ownArrival = TimeToReach(self, candidate);
                    float opponentArrival = NearestOpponentReachTime(
                        context.Opponents, candidate);
                    float controlAdvantage = Mathf.Clamp(
                        opponentArrival - ownArrival, -2f, 2.5f);

                    float triangleGeometry = TriangleGeometryBonus(
                        context.BallPosition, candidate,
                        context.Teammates, self.PlayerId);
                    float score =
                        Mathf.Min(opponentSpace, 16f) * 0.72f +
                        Mathf.Min(teammateSpace, 15f) * 0.58f +
                        controlAdvantage * 5.2f +
                        Mathf.Clamp(forwardProgress, -6f, 12f) * 0.24f +
                        triangleGeometry -
                        roleLanePenalty;

                    if (score > bestScore)
                    {
                        bestScore = score;
                        bestTarget = candidate;
                    }
                }
            }

            return bestTarget;
        }

        private static Vector3 SeparateSupportTarget(
            Vector3 target, PrototypeDecisionPlayer[] teammates, int selfId)
        {
            if (teammates == null)
                return target;

            for (int i = 0; i < teammates.Length; i++)
            {
                PrototypeDecisionPlayer teammate = teammates[i];
                if (teammate.PlayerId == selfId)
                    continue;

                if (FlatDistance(target, teammate.Position) < 7f)
                {
                    float side = target.x >= teammate.Position.x ? 1f : -1f;
                    target.x += side * 5.5f;
                    target = ClampPitch(target);
                }
            }
            return target;
        }

        internal static Vector3[] BuildDribbleTargets(
            Vector3 start, Vector3 goal, int direction)
        {
            Vector3 towardGoal = goal - start;
            towardGoal.y = 0f;
            if (towardGoal.sqrMagnitude < 0.01f)
                towardGoal = new Vector3(0f, 0f, direction);
            towardGoal.Normalize();

            Vector3 forward = towardGoal * 7.5f;
            Vector3 left = new Vector3(-towardGoal.z, 0f, towardGoal.x) * 4.5f;

            // Multiple carry lanes let the AI compare straight bursts, inside/outside
            // touches and shorter escape touches under changing defender pressure.
            return new[]
            {
                ClampPitch(start + forward),
                ClampPitch(start + forward + left),
                ClampPitch(start + forward - left),
                ClampPitch(start + towardGoal * 5.0f + left * 1.55f),
                ClampPitch(start + towardGoal * 5.0f - left * 1.55f),
                ClampPitch(start + towardGoal * 9.0f + left * 0.55f),
                ClampPitch(start + towardGoal * 9.0f - left * 0.55f),
                ClampPitch(start + towardGoal * 3.6f - left * 1.9f),
                ClampPitch(start + towardGoal * 3.6f + left * 1.9f)
            };
        }

        internal static float LaneRisk(
            Vector3 start, Vector3 end,
            PrototypeDecisionPlayer[] opponents, float dangerRadius)
        {
            if (opponents == null)
                return 0f;

            float risk = 0f;
            for (int i = 0; i < opponents.Length; i++)
            {
                float distance = DistanceToSegment(
                    opponents[i].Position, start, end);
                if (distance < dangerRadius)
                    risk += (dangerRadius - distance) / dangerRadius;
            }
            return risk;
        }

        private static float DistanceToSegment(Vector3 point, Vector3 start, Vector3 end)
        {
            Vector3 segment = end - start;
            segment.y = 0f;
            Vector3 relative = point - start;
            relative.y = 0f;

            float lengthSquared = segment.sqrMagnitude;
            if (lengthSquared < 0.001f)
                return relative.magnitude;

            float t = Mathf.Clamp01(Vector3.Dot(relative, segment) / lengthSquared);
            Vector3 nearest = start + segment * t;
            return FlatDistance(point, nearest);
        }

        private static float NearestOpponentDistance(
            PrototypeDecisionPlayer[] opponents, Vector3 position)
        {
            if (opponents == null || opponents.Length == 0)
                return 18f;

            float nearest = float.MaxValue;
            for (int i = 0; i < opponents.Length; i++)
                nearest = Mathf.Min(nearest, FlatDistance(position, opponents[i].Position));

            return nearest == float.MaxValue ? 18f : nearest;
        }

        private static float NearestTeammateDistance(
            PrototypeDecisionPlayer[] teammates, int selfId, Vector3 position)
        {
            if (teammates == null)
                return float.MaxValue;

            float nearest = float.MaxValue;
            for (int i = 0; i < teammates.Length; i++)
            {
                if (teammates[i].PlayerId == selfId || teammates[i].IsGoalkeeper)
                    continue;

                nearest = Mathf.Min(nearest,
                    FlatDistance(position, teammates[i].Position));
            }
            return nearest;
        }

        private static bool FindNearestPlayer(
            PrototypeDecisionPlayer[] players, Vector3 position,
            out PrototypeDecisionPlayer nearestPlayer)
        {
            nearestPlayer = default(PrototypeDecisionPlayer);
            if (players == null || players.Length == 0)
                return false;

            float bestDistance = float.MaxValue;
            bool found = false;
            for (int i = 0; i < players.Length; i++)
            {
                float distance = FlatDistance(position, players[i].Position);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    nearestPlayer = players[i];
                    found = true;
                }
            }
            return found;
        }

        internal static float TimeToReach(
            PrototypeDecisionPlayer player, Vector3 target)
        {
            Vector3 toTarget = target - player.Position;
            toTarget.y = 0f;
            float distance = toTarget.magnitude;
            float maxSpeed = Mathf.Lerp(4.8f, 7.8f, Skill(player.Pace) / 100f);
            float acceleration = Mathf.Lerp(3.2f, 8.5f,
                Skill(player.Acceleration) / 100f);
            float currentSpeed = player.Velocity.magnitude;
            float turnPenalty = 0f;
            if (currentSpeed > 0.35f && distance > 0.1f)
            {
                float angle = Vector3.Angle(player.Velocity, toTarget);
                turnPenalty = angle / 180f * Mathf.Lerp(
                    0.42f, 0.18f, Skill(player.Agility) / 100f);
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

        internal static float NearestOpponentReachTime(
            PrototypeDecisionPlayer[] opponents, Vector3 target)
        {
            if (opponents == null || opponents.Length == 0)
                return 3f;
            float best = float.MaxValue;
            for (int i = 0; i < opponents.Length; i++)
                best = Mathf.Min(best, TimeToReach(opponents[i], target));
            return best == float.MaxValue ? 3f : best;
        }

        private static bool FindNearestOutfieldPlayer(
            PrototypeDecisionPlayer[] players, Vector3 position,
            out PrototypeDecisionPlayer nearestPlayer)
        {
            nearestPlayer = default(PrototypeDecisionPlayer);
            if (players == null || players.Length == 0)
                return false;

            float bestDistance = float.MaxValue;
            bool found = false;
            for (int i = 0; i < players.Length; i++)
            {
                if (players[i].IsGoalkeeper ||
                    players[i].Role == PrototypePlayerRole.Goalkeeper)
                    continue;

                float distance = FlatDistance(position, players[i].Position);
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    nearestPlayer = players[i];
                    found = true;
                }
            }
            return found;
        }

        internal static float Skill(float value)
        {
            return Mathf.Clamp(value, 0f, 100f);
        }

        private static int SafeDirection(int direction)
        {
            return direction < 0 ? -1 : 1;
        }

        private static Vector3 ClampOnsideReceivePoint(
            PrototypeFootballDecisionContext context,
            Vector3 receivePoint,
            int direction)
        {
            float ballProgress = direction * context.BallPosition.z;
            float highestOpponent = float.NegativeInfinity;
            float secondHighestOpponent = float.NegativeInfinity;

            if (context.Opponents != null)
            {
                for (int i = 0; i < context.Opponents.Length; i++)
                {
                    float progress = direction * context.Opponents[i].Position.z;
                    if (progress > highestOpponent)
                    {
                        secondHighestOpponent = highestOpponent;
                        highestOpponent = progress;
                    }
                    else if (progress > secondHighestOpponent)
                    {
                        secondHighestOpponent = progress;
                    }
                }
            }

            if (float.IsNegativeInfinity(secondHighestOpponent))
                secondHighestOpponent = ballProgress;

            float safeOffsideProgress =
                Mathf.Max(ballProgress, secondHighestOpponent) - 0.75f;
            float targetProgress = direction * receivePoint.z;
            if (targetProgress > safeOffsideProgress)
                receivePoint.z = direction * safeOffsideProgress;

            receivePoint.y = 0f;
            return receivePoint;
        }

        private static float FlatDistance(Vector3 a, Vector3 b)
        {
            a.y = 0f;
            b.y = 0f;
            return Vector3.Distance(a, b);
        }

        internal static Vector3 ClampPitch(Vector3 position)
        {
            position.x = Mathf.Clamp(position.x, -PitchHalfWidth + 2f, PitchHalfWidth - 2f);
            position.z = Mathf.Clamp(position.z, -PitchHalfLength + 2f, PitchHalfLength - 2f);
            position.y = 0f;
            return position;
        }

        private static void Consider(
            ref PrototypeFootballDecision best,
            ref float bestScore,
            PrototypeFootballAction action,
            int targetPlayerId,
            Vector3 targetPosition,
            float score,
            string reason)
        {
            if (score <= bestScore)
                return;

            bestScore = score;
            best = CreateDecision(action, targetPlayerId,
                targetPosition, score, reason);
        }

        private static PrototypeFootballDecision CreateDecision(
            PrototypeFootballAction action,
            int targetPlayerId,
            Vector3 targetPosition,
            float confidence,
            string reason)
        {
            PrototypeFootballDecision decision = new PrototypeFootballDecision();
            decision.Action = action;
            decision.TargetPlayerId = targetPlayerId;
            decision.TargetPosition = targetPosition;
            decision.Confidence = Mathf.Clamp01(confidence);
            decision.Reason = reason;
            return decision;
        }
    }

    /// <summary>
    /// Selects one coherent team attack pattern from live ball position and
    /// opponent spacing. The controller supplies role-based runner assignments;
    /// this coordinator gives those assignments a shared purpose for a short
    /// tactical window instead of letting every player solve in isolation.
    /// </summary>
    public static class PrototypeAttackPatternCoordinator
    {
        public static void Coordinate(
            ref PrototypeTeamTacticalPlan plan,
            PrototypeDecisionPlayer[] team,
            PrototypeDecisionPlayer[] opponents,
            Vector3 ballPosition,
            int attackDirection)
        {
            int direction = attackDirection < 0 ? -1 : 1;
            plan.AttackingSide = Mathf.Abs(ballPosition.x) > 2f
                ? (ballPosition.x > 0f ? 1 : -1) : 1;
            plan.Phase = DetermineAttackPhase(ballPosition, direction);
            plan.NearPostRunnerId = -1;
            plan.PenaltySpotRunnerId = -1;
            plan.CutbackEdgeRunnerId = -1;
            plan.ReboundRunnerId = -1;
            plan.SecondBallRunnerId = -1;
            plan.WallPassInitiatorId = -1;
            plan.WallPassLinkId = -1;
            plan.PredictedCarrierAction = PrototypeFootballAction.HoldPosition;
            plan.PredictedReceiverId = -1;
            plan.PredictedReceivePosition = ballPosition;
            plan.PredictedActionConfidence = 0f;

            // Validate every assigned runner against the live XI before the plan
            // is consumed by the movement and passing decisions.
            if (!ContainsPlayer(team, plan.StrikerRunnerId))
                plan.StrikerRunnerId = -1;
            if (!ContainsPlayer(team, plan.BetweenLinesRunnerId))
                plan.BetweenLinesRunnerId = -1;
            if (!ContainsPlayer(team, plan.OverlapRunnerId))
                plan.OverlapRunnerId = -1;
            if (!ContainsPlayer(team, plan.UnderlapRunnerId))
                plan.UnderlapRunnerId = -1;
            if (!ContainsPlayer(team, plan.FarPostRunnerId))
                plan.FarPostRunnerId = -1;
            if (!ContainsPlayer(team, plan.UnderlapRunnerId))
                plan.UnderlapRunnerId = -1;
            if (!ContainsPlayer(team, plan.BetweenLinesRunnerId))
                plan.BetweenLinesRunnerId = -1;

            PopulatePredictedCarrierIntent(
                ref plan, team, opponents, ballPosition, direction);

            // Convert the selected role runners into a four-player attacking
            // structure: two angled outlets, a link player and a forward runner.
            plan.TriangleLeftId = -1;
            plan.TriangleRightId = -1;
            if (plan.UnderlapRunnerId >= 0 && plan.BetweenLinesRunnerId >= 0)
            {
                PrototypeDecisionPlayer firstSupport = FindPlayer(
                    team, plan.UnderlapRunnerId);
                PrototypeDecisionPlayer secondSupport = FindPlayer(
                    team, plan.BetweenLinesRunnerId);
                if (firstSupport.Position.x <= secondSupport.Position.x)
                {
                    plan.TriangleLeftId = plan.UnderlapRunnerId;
                    plan.TriangleRightId = plan.BetweenLinesRunnerId;
                }
                else
                {
                    plan.TriangleLeftId = plan.BetweenLinesRunnerId;
                    plan.TriangleRightId = plan.UnderlapRunnerId;
                }
            }
            else
            {
                plan.TriangleLeftId = plan.UnderlapRunnerId >= 0
                    ? plan.UnderlapRunnerId : plan.BetweenLinesRunnerId;
            }

            plan.InsideRunnerId = -1;
            plan.RotationSupportId = plan.OverlapRunnerId;
            plan.DecoyRunnerId = plan.StrikerRunnerId;
            plan.CombinationOutletId = plan.FarPostRunnerId;
            float bestInsideScore = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.Role != PrototypePlayerRole.Winger ||
                    player.PlayerId == plan.FarPostRunnerId)
                    continue;

                int playerSide = player.HomePosition.x >= 0f ? 1 : -1;
                float score = player.Dribbling * 0.30f +
                    player.Agility * 0.24f + player.Decisions * 0.20f +
                    player.Acceleration * 0.14f -
                    FlatDistance(player.Position, ballPosition) * 0.10f;
                if (playerSide == plan.AttackingSide)
                    score += 12f;
                if (score > bestInsideScore)
                {
                    bestInsideScore = score;
                    plan.InsideRunnerId = player.PlayerId;
                }
            }

            plan.CombinationReceiverId = -1;
            plan.ThirdManRunnerId = plan.StrikerRunnerId;
            if (plan.StrikerRunnerId >= 0 &&
                plan.BetweenLinesRunnerId >= 0 &&
                plan.BetweenLinesRunnerId != plan.StrikerRunnerId)
                plan.CombinationReceiverId = plan.BetweenLinesRunnerId;

            // Six penalty-area roles: near post, penalty spot, far post,
            // cutback edge, rebound and second-ball protection.
            plan.NearPostRunnerId = plan.InsideRunnerId >= 0
                ? plan.InsideRunnerId : plan.OverlapRunnerId;
            plan.PenaltySpotRunnerId = plan.StrikerRunnerId;
            plan.CutbackEdgeRunnerId = plan.BetweenLinesRunnerId;
            plan.ReboundRunnerId = plan.UnderlapRunnerId;
            plan.SecondBallRunnerId = SelectSecondBallRunner(team, plan);

            float distanceToGoal = 52.5f - direction * ballPosition.z;
            bool wideChannel = Mathf.Abs(ballPosition.x) >= 17f;
            if (wideChannel && distanceToGoal <= 12f)
            {
                // In the final byline zone, a low cutback is more useful than
                // continuing a generic counter pattern.
                plan.AttackPattern = PrototypeAttackPattern.CutbackAttack;
                return;
            }

            if (plan.IsCounterAttack)
            {
                plan.AttackPattern = PrototypeAttackPattern.CounterAttack;
                return;
            }

            if (TryAssignWallPass(
                ref plan, team, opponents, ballPosition, direction))
            {
                plan.AttackPattern = PrototypeAttackPattern.WallPass;
                return;
            }

            int ballSidePressure = 0;
            if (opponents != null)
            {
                for (int i = 0; i < opponents.Length; i++)
                {
                    PrototypeDecisionPlayer opponent = opponents[i];
                    int opponentSide = opponent.Position.x >= 0f ? 1 : -1;
                    float distance = FlatDistance(opponent.Position, ballPosition);
                    if (opponentSide == plan.AttackingSide &&
                        distance <= 19f &&
                        Mathf.Abs(opponent.Position.x - ballPosition.x) <= 16f)
                        ballSidePressure++;
                }
            }

            Vector3 farSideLane = new Vector3(
                -plan.AttackingSide * 26f, 0f,
                ballPosition.z + direction * 8f);
            float farSideSpace = NearestOpponentDistance(opponents, farSideLane);
            if (ballSidePressure >= 2 && farSideSpace >= 8.5f &&
                plan.FarPostRunnerId >= 0)
            {
                plan.AttackPattern = PrototypeAttackPattern.OverloadAndSwitch;
                return;
            }

            float centralLaneSpace = NearestOpponentDistance(
                opponents, new Vector3(
                    Mathf.Clamp(ballPosition.x * 0.22f, -7f, 7f),
                    0f, ballPosition.z + direction * 10f));
            bool rotationWindow = plan.InsideRunnerId >= 0 &&
                plan.RotationSupportId >= 0 &&
                plan.DecoyRunnerId >= 0 &&
                Mathf.Abs(ballPosition.x) >= 8f &&
                Mathf.Abs(ballPosition.x) <= 25f &&
                distanceToGoal > 17f && distanceToGoal < 37f &&
                centralLaneSpace >= 6.5f;
            if (rotationWindow)
            {
                plan.AttackPattern = PrototypeAttackPattern.PositionalRotation;
                return;
            }

            if (wideChannel)
            {
                plan.AttackPattern = PrototypeAttackPattern.WideOverlap;
                return;
            }

            bool fourPlayerShape = plan.CombinationReceiverId >= 0 &&
                plan.ThirdManRunnerId >= 0 &&
                plan.CombinationOutletId >= 0 &&
                plan.TriangleLeftId >= 0 && plan.TriangleRightId >= 0;
            if (fourPlayerShape && centralLaneSpace >= 5.5f)
            {
                plan.AttackPattern = PrototypeAttackPattern.FourPlayerCombination;
                return;
            }

            if (plan.CombinationReceiverId >= 0 &&
                plan.ThirdManRunnerId >= 0)
            {
                plan.AttackPattern = PrototypeAttackPattern.ThirdManCombination;
                return;
            }

            plan.AttackPattern = PrototypeAttackPattern.Direct;
        }

        private static PrototypeAttackPhase DetermineAttackPhase(
            Vector3 ballPosition, int direction)
        {
            float distanceToGoal = 52.5f - direction * ballPosition.z;
            if (distanceToGoal <= 16.5f && Mathf.Abs(ballPosition.x) <= 20.16f)
                return PrototypeAttackPhase.BoxEntry;
            if (distanceToGoal <= 24f)
                return PrototypeAttackPhase.ChanceCreation;
            if (distanceToGoal <= 36f)
                return PrototypeAttackPhase.FinalThird;
            if (direction * ballPosition.z > -5f)
                return PrototypeAttackPhase.Progression;
            return PrototypeAttackPhase.BuildUp;
        }

        private static void PopulatePredictedCarrierIntent(
            ref PrototypeTeamTacticalPlan plan,
            PrototypeDecisionPlayer[] team,
            PrototypeDecisionPlayer[] opponents,
            Vector3 ballPosition,
            int direction)
        {
            PrototypeDecisionPlayer carrier = default(PrototypeDecisionPlayer);
            bool foundCarrier = false;
            if (team == null)
                return;

            for (int i = 0; i < team.Length; i++)
            {
                if (team[i].HasBall)
                {
                    carrier = team[i];
                    foundCarrier = true;
                    break;
                }
            }
            if (!foundCarrier || carrier.IsGoalkeeper)
                return;

            Vector3 goal = new Vector3(0f, 0f, direction * 52.5f);
            float goalDistance = FlatDistance(carrier.Position, goal);
            float pressure = NearestOpponentDistance(opponents, carrier.Position);
            float shotRisk = PrototypeFootballerDecisionEngine.LaneRisk(carrier.Position, goal, opponents, 2.0f);
            if (goalDistance <= 23f && shotRisk < 1.9f &&
                Mathf.Abs(carrier.Position.x) < 23f)
            {
                plan.PredictedCarrierAction = PrototypeFootballAction.Shoot;
                plan.PredictedReceivePosition = goal;
                plan.PredictedActionConfidence = Mathf.Clamp01(
                    (24f - goalDistance) / 24f * 0.65f +
                    (1.9f - shotRisk) * 0.12f);
                return;
            }

            float bestPass = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer receiver = team[i];
                if (receiver.PlayerId == carrier.PlayerId ||
                    receiver.IsGoalkeeper || !receiver.IsOnside)
                    continue;

                Vector3 target = receiver.HasMovementTarget
                    ? receiver.MovementTarget
                    : receiver.Position + receiver.Velocity * 0.22f;
                target = PrototypeFootballerDecisionEngine.ClampPitch(target);
                float distance = FlatDistance(carrier.Position, target);
                if (distance < 4f || distance > 34f)
                    continue;
                float forward = direction * (target.z - carrier.Position.z);
                float space = NearestOpponentDistance(opponents, target);
                float lane = PrototypeFootballerDecisionEngine.LaneRisk(carrier.Position, target, opponents, 2.0f);
                float ownArrival = PrototypeFootballerDecisionEngine.TimeToReach(receiver, target);
                float opponentArrival = PrototypeFootballerDecisionEngine.NearestOpponentReachTime(opponents, target);
                float control = Mathf.Clamp(opponentArrival - ownArrival, -1.5f, 2f);
                float score = forward * 0.55f +
                    Mathf.Clamp(space, 0f, 12f) * 0.65f +
                    control * 2.5f - lane * 2.4f -
                    distance * 0.14f +
                    (PrototypeFootballerDecisionEngine.EvaluateExpectedThreat(target, goal) -
                     PrototypeFootballerDecisionEngine.EvaluateExpectedThreat(carrier.Position, goal)) * 18f +
                    PrototypeFootballerDecisionEngine.Skill(receiver.FirstTouch) * 0.018f;
                if (score > bestPass)
                {
                    bestPass = score;
                    plan.PredictedReceiverId = receiver.PlayerId;
                    plan.PredictedReceivePosition = target;
                }
            }

            float bestDribble = float.MinValue;
            Vector3 bestCarryPoint = carrier.Position;
            Vector3[] carryTargets = PrototypeFootballerDecisionEngine.BuildDribbleTargets(
                carrier.Position, goal, direction);
            for (int i = 0; i < carryTargets.Length; i++)
            {
                Vector3 target = carryTargets[i];
                float horizon = Mathf.Clamp(
                    0.20f + FlatDistance(carrier.Position, target) / 18f,
                    0.20f, 0.70f);
                float lane = PrototypeFootballerDecisionEngine.PredictedLaneRisk(
                    carrier.Position, target, opponents, horizon, 2.5f);
                float space = NearestOpponentDistance(opponents, target);
                float score = direction * (target.z - carrier.Position.z) * 0.6f +
                    Mathf.Clamp(space, 0f, 10f) * 0.7f - lane * 2.3f +
                    (PrototypeFootballerDecisionEngine.EvaluateExpectedThreat(target, goal) -
                     PrototypeFootballerDecisionEngine.EvaluateExpectedThreat(carrier.Position, goal)) * 16f;
                if (score > bestDribble)
                {
                    bestDribble = score;
                    bestCarryPoint = target;
                }
            }

            if ((bestPass <= 0f && bestDribble > 0f) ||
                (pressure < 5f && bestDribble > bestPass + 1.5f))
            {
                plan.PredictedCarrierAction = PrototypeFootballAction.Dribble;
                plan.PredictedReceiverId = -1;
                plan.PredictedReceivePosition = bestCarryPoint;
                plan.PredictedActionConfidence = Mathf.Clamp01(
                    (bestDribble + 8f) / 38f);
            }
            else if (plan.PredictedReceiverId >= 0)
            {
                float forwardProgress = direction *
                    (plan.PredictedReceivePosition.z - carrier.Position.z);
                plan.PredictedCarrierAction = forwardProgress > 7f
                    ? PrototypeFootballAction.ThroughPass
                    : (Mathf.Abs(plan.PredictedReceivePosition.x - carrier.Position.x) > 16f
                        ? PrototypeFootballAction.SwitchPlay
                        : PrototypeFootballAction.Pass);
                plan.PredictedActionConfidence = Mathf.Clamp01(
                    (bestPass + 10f) / 42f);
            }
            else
            {
                plan.PredictedCarrierAction = PrototypeFootballAction.HoldPosition;
                plan.PredictedActionConfidence = 0.20f;
            }
        }

        private static bool TryAssignWallPass(
            ref PrototypeTeamTacticalPlan plan,
            PrototypeDecisionPlayer[] team,
            PrototypeDecisionPlayer[] opponents,
            Vector3 ballPosition,
            int direction)
        {
            PrototypeDecisionPlayer carrier = default(PrototypeDecisionPlayer);
            bool foundCarrier = false;
            if (team == null || opponents == null)
                return false;

            for (int i = 0; i < team.Length; i++)
            {
                if (team[i].HasBall)
                {
                    carrier = team[i];
                    foundCarrier = true;
                    break;
                }
            }
            if (!foundCarrier || carrier.IsGoalkeeper)
                return false;

            float distanceToGoal = 52.5f - direction * ballPosition.z;
            float pressure = NearestOpponentDistance(opponents, carrier.Position);
            if (distanceToGoal < 17f || distanceToGoal > 48f ||
                pressure < 2.1f || pressure > 9.5f ||
                Mathf.Abs(ballPosition.x) > 22f)
                return false;

            float bestScore = float.MinValue;
            int linkId = -1;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer link = team[i];
                if (link.PlayerId == carrier.PlayerId || link.IsGoalkeeper ||
                    !link.IsOnside)
                    continue;
                if (link.Role != PrototypePlayerRole.CentralMidfielder &&
                    link.Role != PrototypePlayerRole.AttackingMidfielder &&
                    link.Role != PrototypePlayerRole.Winger)
                    continue;

                float gap = FlatDistance(carrier.Position, link.Position);
                if (gap < 5.5f || gap > 14.5f)
                    continue;
                float lane = PrototypeFootballerDecisionEngine.LaneRisk(carrier.Position, link.Position, opponents, 2.1f);
                float space = NearestOpponentDistance(opponents, link.Position);
                if (lane > 2.8f || space < 2.2f)
                    continue;
                float score = link.Vision * 0.22f +
                    link.FirstTouch * 0.18f +
                    link.Decisions * 0.20f +
                    link.Passing * 0.12f +
                    Mathf.Clamp(space, 0f, 10f) * 1.1f -
                    gap * 0.35f - lane * 3f;
                if (score > bestScore)
                {
                    bestScore = score;
                    linkId = link.PlayerId;
                }
            }

            if (linkId < 0)
                return false;
            plan.WallPassInitiatorId = carrier.PlayerId;
            plan.WallPassLinkId = linkId;
            return true;
        }

        private static int SelectSecondBallRunner(
            PrototypeDecisionPlayer[] team, PrototypeTeamTacticalPlan plan)
        {
            if (team == null)
                return -1;
            PrototypeDecisionPlayer best = default(PrototypeDecisionPlayer);
            float bestScore = float.MinValue;
            for (int i = 0; i < team.Length; i++)
            {
                PrototypeDecisionPlayer player = team[i];
                if (player.IsGoalkeeper ||
                    player.PlayerId == plan.StrikerRunnerId ||
                    player.PlayerId == plan.FarPostRunnerId ||
                    player.PlayerId == plan.OverlapRunnerId ||
                    player.PlayerId == plan.UnderlapRunnerId ||
                    player.PlayerId == plan.BetweenLinesRunnerId ||
                    player.PlayerId == plan.InsideRunnerId)
                    continue;
                if (player.Role != PrototypePlayerRole.DefensiveMidfielder &&
                    player.Role != PrototypePlayerRole.CentralMidfielder)
                    continue;
                float score = player.Decisions * 0.34f +
                    player.Positioning * 0.32f +
                    player.Stamina * 0.16f +
                    player.Vision * 0.10f -
                    FlatDistance(player.Position, player.HomePosition) * 0.12f;
                if (player.Role == PrototypePlayerRole.DefensiveMidfielder)
                    score += 7f;
                if (score > bestScore)
                {
                    bestScore = score;
                    best = player;
                }
            }
            return bestScore == float.MinValue ? -1 : best.PlayerId;
        }

        private static PrototypeDecisionPlayer FindPlayer(
            PrototypeDecisionPlayer[] players, int playerId)
        {
            if (players != null)
            {
                for (int i = 0; i < players.Length; i++)
                    if (players[i].PlayerId == playerId)
                        return players[i];
            }
            return default(PrototypeDecisionPlayer);
        }

        private static bool ContainsPlayer(
            PrototypeDecisionPlayer[] players, int playerId)
        {
            if (players == null || playerId < 0)
                return false;
            for (int i = 0; i < players.Length; i++)
                if (players[i].PlayerId == playerId)
                    return true;
            return false;
        }

        private static float FlatDistance(Vector3 a, Vector3 b)
        {
            a.y = 0f;
            b.y = 0f;
            return Vector3.Distance(a, b);
        }

        private static float NearestOpponentDistance(
            PrototypeDecisionPlayer[] opponents, Vector3 point)
        {
            if (opponents == null || opponents.Length == 0)
                return 18f;

            float nearest = float.MaxValue;
            for (int i = 0; i < opponents.Length; i++)
                nearest = Mathf.Min(nearest, FlatDistance(opponents[i].Position, point));
            return nearest == float.MaxValue ? 18f : nearest;
        }
    }

}