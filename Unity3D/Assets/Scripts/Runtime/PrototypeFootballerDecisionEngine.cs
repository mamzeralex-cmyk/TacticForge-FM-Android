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

    [Serializable]
    public struct PrototypeDecisionPlayer
    {
        public int PlayerId;
        public PrototypePlayerRole Role;
        public Vector3 Position;
        public Vector3 HomePosition;
        public bool IsGoalkeeper;
        public bool IsOnside;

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
    }

    [Serializable]
    public sealed class PrototypeFootballDecisionContext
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
            if (context == null)
                return CreateDecision(PrototypeFootballAction.HoldPosition, -1,
                    Vector3.zero, 0f, "No decision context");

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

            Vector3 target = decision.TargetPosition;
            target.y = 0f;
            Vector3 constrained = Vector3.MoveTowards(zoneAnchor, target, maxRadius);

            // Local separation is a second layer over role zoning. It considers
            // every nearby teammate (including the current ball carrier) so two
            // players cannot keep converging on the same small patch of grass.
            const float minimumTeammateGap = 6.0f;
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
            PrototypeFootballDecision best = CreateDecision(
                PrototypeFootballAction.ShieldBall, -1, self.Position, 0f, "Protect possession");

            // Shooting is considered only when the player is facing the attacking half
            // and is close enough for a realistic attempt.
            float forwardToGoal = direction * (context.OpponentGoalPosition.z - self.Position.z);
            if (goalDistance <= 29f && forwardToGoal > 0f)
            {
                float shotLaneRisk = LaneRisk(self.Position,
                    context.OpponentGoalPosition, context.Opponents, 2.2f);
                float shotScore = 48f +
                    Skill(self.Shooting) * 0.34f +
                    Skill(self.Composure) * 0.10f +
                    Skill(self.Decisions) * 0.08f -
                    goalDistance * 1.15f -
                    shotLaneRisk * 2.1f -
                    pressure * 0.45f;

                if (goalDistance < 15f)
                    shotScore += 8f;

                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.Shoot, -1,
                    context.OpponentGoalPosition, shotScore, "Shooting opportunity");
            }

            // Evaluate every available teammate. A pass is rewarded for useful
            // progression, receiver space and a clear passing lane, not just distance.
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

                    float forwardProgress = direction * (receiver.Position.z - self.Position.z);
                    float receiverSpace = NearestOpponentDistance(context.Opponents, receiver.Position);
                    float laneRisk = LaneRisk(self.Position, receiver.Position, context.Opponents, 2.0f);
                    float lateralChange = Mathf.Abs(receiver.Position.x - self.Position.x);

                    float passScore = 42f +
                        Mathf.Clamp(forwardProgress, -12f, 22f) * 0.82f +
                        Mathf.Clamp(receiverSpace, 0f, 12f) * 1.45f +
                        Skill(self.Passing) * 0.13f +
                        Skill(self.Vision) * 0.16f +
                        Skill(self.Decisions) * 0.10f -
                        distance * 0.34f -
                        laneRisk * 3.2f;

                    PrototypeFootballAction passAction = PrototypeFootballAction.Pass;
                    string passReason = "Pass to available teammate";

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

                    Consider(ref best, ref bestScore, passAction,
                        receiver.PlayerId, receiver.Position, passScore, passReason);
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
                float crossScore = 49f +
                    Skill(self.Passing) * 0.20f +
                    Skill(self.Vision) * 0.13f -
                    crossRisk * 2.0f -
                    distanceToGoalLine * 0.32f;

                bool nearByline = distanceToGoalLine < 12f;
                Consider(ref best, ref bestScore,
                    nearByline ? PrototypeFootballAction.Cutback : PrototypeFootballAction.Cross,
                    -1, boxTarget, crossScore,
                    nearByline ? "Cut back from the byline" : "Cross into the penalty area");
            }

            // Dribbling is chosen when there is a useful lane and the player has
            // the technical ability to exploit it. Try the central and both half-spaces.
            Vector3[] dribbleTargets = BuildDribbleTargets(self.Position,
                context.OpponentGoalPosition, direction);

            for (int i = 0; i < dribbleTargets.Length; i++)
            {
                Vector3 target = dribbleTargets[i];
                float laneSpace = NearestOpponentDistance(context.Opponents, target);
                float laneRisk = LaneRisk(self.Position, target, context.Opponents, 2.5f);
                float dribbleScore = 39f +
                    Skill(self.Dribbling) * 0.27f +
                    Skill(self.Pace) * 0.12f +
                    Skill(self.Decisions) * 0.08f +
                    Mathf.Clamp(laneSpace, 0f, 12f) * 1.45f -
                    laneRisk * 2.0f -
                    pressure * 0.55f;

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
            target = FindBestSupportTarget(context, self, target, direction);
            target = SeparateSupportTarget(target, context.Teammates, self.PlayerId);

            float ballDistance = FlatDistance(self.Position, context.BallPosition);
            float forwardRun = direction * (target.z - self.Position.z);
            float score = 56f +
                Skill(self.Positioning) * 0.16f +
                Skill(self.Decisions) * 0.12f +
                Skill(self.Pace) * 0.08f +
                Mathf.Clamp(forwardRun, -6f, 12f) * 0.45f -
                Mathf.Max(0f, 5f - ballDistance) * 2.0f;

            return CreateDecision(PrototypeFootballAction.SupportRun, -1,
                target, Mathf.Clamp01(score / 100f),
                "Create a passing lane and preserve team width");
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
            // Goalkeepers hold their own line and must not prevent an outfield
            // defender from becoming the active presser.
            float nearestDefenderDistance = NearestTeammateDistance(
                context.Teammates, self.PlayerId, context.BallPosition);

            float bestScore = float.MinValue;
            Vector3 initialCoverTarget = DefensiveShapeTarget(context, self);
            PrototypeFootballDecision best = CreateDecision(
                PrototypeFootballAction.CoverSpace, -1,
                initialCoverTarget, 0.4f, "Hold the defensive block and protect the lane");

            // One outfield player presses the ball. The remaining players move as
            // a connected block instead of standing on their kickoff coordinates.
            bool isNearestDefender = distanceToBall <= nearestDefenderDistance + 0.35f;
            if (isNearestDefender)
            {
                Vector3 pressTarget = Vector3.MoveTowards(
                    context.BallPosition, ownGoal, 1.8f);
                float pressScore = 72f +
                    Skill(self.Tackling) * 0.16f +
                    Skill(self.Pace) * 0.08f -
                    distanceToBall * 0.62f;

                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.Press, hasCarrier ? carrier.PlayerId : -1,
                    pressTarget, pressScore, "Nearest outfield defender closes the ball carrier");
            }
            else
            {
                Vector3 predictedBall = context.BallPosition + context.BallVelocity * 0.38f;
                float interceptDistance = FlatDistance(self.Position, predictedBall);
                float interceptScore = 47f +
                    Skill(self.Positioning) * 0.15f +
                    Skill(self.Decisions) * 0.12f +
                    Mathf.Clamp(context.BallVelocity.magnitude, 0f, 14f) * 1.1f -
                    interceptDistance * 0.95f;

                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.Intercept, -1,
                    predictedBall, interceptScore, "Step into the predicted passing lane");

                // Mark the opponent nearest to THIS defender, not the same ball
                // carrier for every defender. This distributes the back line and
                // midfield screen across several attacking threats.
                PrototypeDecisionPlayer nearestThreat;
                if (FindNearestPlayer(context.Opponents, self.Position, out nearestThreat))
                {
                    Vector3 goalSide = ownGoal - nearestThreat.Position;
                    goalSide.y = 0f;
                    if (goalSide.sqrMagnitude > 0.001f)
                        goalSide.Normalize();
                    else
                        goalSide = new Vector3(0f, 0f, -SafeDirection(context.AttackDirection));

                    Vector3 markTarget = nearestThreat.Position + goalSide * 3.0f;
                    float markDistance = FlatDistance(self.Position, markTarget);
                    float markScore = 60f +
                        Skill(self.Positioning) * 0.16f +
                        Skill(self.Decisions) * 0.09f -
                        markDistance * 0.68f;

                    if (hasCarrier && nearestThreat.PlayerId == carrier.PlayerId)
                        markScore += 2.5f;

                    Consider(ref best, ref bestScore,
                        PrototypeFootballAction.Mark, nearestThreat.PlayerId,
                        markTarget, markScore, "Track the nearest opponent while staying goal-side");
                }

                Vector3 coverTarget = DefensiveShapeTarget(context, self);
                float coverDistance = FlatDistance(self.Position, coverTarget);
                float coverScore = 58f +
                    Skill(self.Positioning) * 0.17f -
                    coverDistance * 0.40f;

                if (self.Role == PrototypePlayerRole.CentreBack)
                    coverScore += 3.0f;
                else if (self.Role == PrototypePlayerRole.FullBack)
                    coverScore += 1.5f;

                Consider(ref best, ref bestScore,
                    PrototypeFootballAction.CoverSpace, -1,
                    coverTarget, coverScore, "Recover the role-specific defensive shape");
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

                    float score =
                        Mathf.Min(opponentSpace, 16f) * 0.92f +
                        Mathf.Min(teammateSpace, 15f) * 0.72f +
                        Mathf.Clamp(forwardProgress, -6f, 12f) * 0.24f -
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

        private static Vector3[] BuildDribbleTargets(
            Vector3 start, Vector3 goal, int direction)
        {
            Vector3 towardGoal = goal - start;
            towardGoal.y = 0f;
            if (towardGoal.sqrMagnitude < 0.01f)
                towardGoal = new Vector3(0f, 0f, direction);
            towardGoal.Normalize();

            Vector3 forward = towardGoal * 7.5f;
            Vector3 left = new Vector3(-towardGoal.z, 0f, towardGoal.x) * 4.5f;

            return new[]
            {
                ClampPitch(start + forward),
                ClampPitch(start + forward + left),
                ClampPitch(start + forward - left)
            };
        }

        private static float LaneRisk(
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

        private static float Skill(float value)
        {
            return Mathf.Clamp(value, 0f, 100f);
        }

        private static int SafeDirection(int direction)
        {
            return direction < 0 ? -1 : 1;
        }

        private static float FlatDistance(Vector3 a, Vector3 b)
        {
            a.y = 0f;
            b.y = 0f;
            return Vector3.Distance(a, b);
        }

        private static Vector3 ClampPitch(Vector3 position)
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
}
