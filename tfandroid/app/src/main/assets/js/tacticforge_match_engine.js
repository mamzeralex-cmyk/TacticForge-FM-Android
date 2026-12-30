(function (global) {
  "use strict";

  var FORMATIONS = {
    "4-4-2": [
      { number: 1, name: "GK", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "LB", role: "LB", homeX: 0.22, homeY: 0.16 },
      { number: 4, name: "LCB", role: "CB", homeX: 0.20, homeY: 0.37 },
      { number: 5, name: "RCB", role: "CB", homeX: 0.20, homeY: 0.63 },
      { number: 2, name: "RB", role: "RB", homeX: 0.22, homeY: 0.84 },
      { number: 7, name: "LM", role: "LM", homeX: 0.46, homeY: 0.17 },
      { number: 8, name: "LCM", role: "CM", homeX: 0.43, homeY: 0.39 },
      { number: 6, name: "RCM", role: "CM", homeX: 0.43, homeY: 0.61 },
      { number: 11, name: "RM", role: "RM", homeX: 0.46, homeY: 0.83 },
      { number: 9, name: "LST", role: "ST", homeX: 0.70, homeY: 0.37 },
      { number: 10, name: "RST", role: "ST", homeX: 0.70, homeY: 0.63 }
    ],
    "4-3-3": [
      { number: 1, name: "GK", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "LB", role: "LB", homeX: 0.22, homeY: 0.16 },
      { number: 4, name: "LCB", role: "CB", homeX: 0.20, homeY: 0.37 },
      { number: 5, name: "RCB", role: "CB", homeX: 0.20, homeY: 0.63 },
      { number: 2, name: "RB", role: "RB", homeX: 0.22, homeY: 0.84 },
      { number: 8, name: "LCM", role: "CM", homeX: 0.45, homeY: 0.28 },
      { number: 6, name: "CDM", role: "CDM", homeX: 0.35, homeY: 0.50 },
      { number: 10, name: "RCM", role: "CAM", homeX: 0.50, homeY: 0.72 },
      { number: 7, name: "LW", role: "LW", homeX: 0.69, homeY: 0.18 },
      { number: 9, name: "ST", role: "ST", homeX: 0.75, homeY: 0.50 },
      { number: 11, name: "RW", role: "RW", homeX: 0.69, homeY: 0.82 }
    ],
    "4-2-3-1": [
      { number: 1, name: "GK", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "LB", role: "LB", homeX: 0.22, homeY: 0.16 },
      { number: 4, name: "LCB", role: "CB", homeX: 0.20, homeY: 0.37 },
      { number: 5, name: "RCB", role: "CB", homeX: 0.20, homeY: 0.63 },
      { number: 2, name: "RB", role: "RB", homeX: 0.22, homeY: 0.84 },
      { number: 6, name: "LDM", role: "CDM", homeX: 0.36, homeY: 0.37 },
      { number: 8, name: "RDM", role: "CDM", homeX: 0.36, homeY: 0.63 },
      { number: 7, name: "LAM", role: "LAM", homeX: 0.57, homeY: 0.21 },
      { number: 10, name: "CAM", role: "CAM", homeX: 0.59, homeY: 0.50 },
      { number: 11, name: "RAM", role: "RAM", homeX: 0.57, homeY: 0.79 },
      { number: 9, name: "ST", role: "ST", homeX: 0.75, homeY: 0.50 }
    ],
    "3-4-2-1": [
      { number: 1, name: "GK", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 4, name: "LCB", role: "CB", homeX: 0.19, homeY: 0.30 },
      { number: 5, name: "CB", role: "CB", homeX: 0.17, homeY: 0.50 },
      { number: 6, name: "RCB", role: "CB", homeX: 0.19, homeY: 0.70 },
      { number: 3, name: "LWB", role: "LB", homeX: 0.41, homeY: 0.12 },
      { number: 8, name: "LCM", role: "CM", homeX: 0.40, homeY: 0.38 },
      { number: 7, name: "RCM", role: "CM", homeX: 0.40, homeY: 0.62 },
      { number: 2, name: "RWB", role: "RB", homeX: 0.41, homeY: 0.88 },
      { number: 10, name: "LAM", role: "LAM", homeX: 0.62, homeY: 0.34 },
      { number: 11, name: "RAM", role: "RAM", homeX: 0.62, homeY: 0.66 },
      { number: 9, name: "ST", role: "ST", homeX: 0.76, homeY: 0.50 }
    ],
    "4-1-4-1": [
      { number: 1, name: "GK", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "LB", role: "LB", homeX: 0.22, homeY: 0.16 },
      { number: 4, name: "LCB", role: "CB", homeX: 0.20, homeY: 0.37 },
      { number: 5, name: "RCB", role: "CB", homeX: 0.20, homeY: 0.63 },
      { number: 2, name: "RB", role: "RB", homeX: 0.22, homeY: 0.84 },
      { number: 6, name: "DM", role: "CDM", homeX: 0.35, homeY: 0.50 },
      { number: 7, name: "LM", role: "LM", homeX: 0.50, homeY: 0.14 },
      { number: 8, name: "LCM", role: "CM", homeX: 0.46, homeY: 0.38 },
      { number: 10, name: "RCM", role: "CM", homeX: 0.46, homeY: 0.62 },
      { number: 11, name: "RM", role: "RM", homeX: 0.50, homeY: 0.86 },
      { number: 9, name: "ST", role: "ST", homeX: 0.76, homeY: 0.50 }
    ]
  };

  var TACTIC_PROFILES = {
    balanced: {
      label: "Баланс",
      attackShiftX: 0.25,
      defenseShiftX: 0.16,
      lateralShiftY: 0.16,
      pressRadius: 150,
      passInterval: 0.68,
      shotChance: 0.065,
      forwardBias: 1.20,
      speedMult: 1.03
    },
    attacking: {
      label: "Атака",
      attackShiftX: 0.35,
      defenseShiftX: 0.21,
      lateralShiftY: 0.20,
      pressRadius: 185,
      passInterval: 0.55,
      shotChance: 0.09,
      forwardBias: 1.55,
      speedMult: 1.09
    },
    defensive: {
      label: "Оборона",
      attackShiftX: 0.17,
      defenseShiftX: 0.10,
      lateralShiftY: 0.13,
      pressRadius: 115,
      passInterval: 0.76,
      shotChance: 0.045,
      forwardBias: 0.88,
      speedMult: 1.00
    }
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function normalizeSkillAttribute(value, fallback) {
    var parsed = value === undefined || value === null || value === ""
      ? Number(fallback) : Number(value);
    if (!isFinite(parsed)) parsed = Number(fallback);
    if (!isFinite(parsed)) parsed = 70;
    if (parsed >= 0 && parsed <= 20) parsed *= 5;
    return clamp(parsed, 25, 100);
  }

  function clampSideNormX(value, side, min, max) {
    return side === "away"
      ? clamp(value, 1 - max, 1 - min)
      : clamp(value, min, max);
  }

  function getPressCoverTarget(ball, receiver, direction, pressIndex) {
    var laneX = receiver.x - ball.x;
    var laneY = receiver.y - ball.y;
    var laneLength = Math.hypot(laneX, laneY) || 1;
    var perpendicularX = -direction * laneY / laneLength;
    var perpendicularY = direction * laneX / laneLength;
    var sideOffset = pressIndex % 2 === 1 ? -24 : 24;
    if (sideOffset < 0) {
      perpendicularX = -perpendicularX;
      perpendicularY = -perpendicularY;
    }
    var laneCoverDistance = Math.max(64, laneLength * 0.48);
    return {
      x: ball.x + (laneX / laneLength) * laneCoverDistance + perpendicularX * sideOffset,
      y: ball.y + (laneY / laneLength) * laneCoverDistance + perpendicularY * sideOffset
    };
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function isDefenderRole(role) {
    return role === "CB" || role === "LB" || role === "RB" || role === "CDM";
  }

  function isMidfielderRole(role) {
    return role === "CM" || role === "CDM" || role === "CAM" || role === "LM" || role === "RM" || role === "LAM" || role === "RAM";
  }

  function isAttackerRole(role) {
    return role === "ST" || role === "LW" || role === "RW" || role === "LM" || role === "RM" || role === "CAM" || role === "LAM" || role === "RAM";
  }

  function MatchEngine(options) {
    var opts = options || {};
    this.canvas = opts.canvas || null;
    this.flipHorizontal = opts.flipHorizontal === true;
    this.width = opts.width || (this.canvas ? this.canvas.width : 1050);
    this.height = opts.height || (this.canvas ? this.canvas.height : 680);
    this.onFx = typeof opts.onFx === "function" ? opts.onFx : null;
    this.onAfterDraw = typeof opts.onAfterDraw === "function" ? opts.onAfterDraw : null;
    this.onStateChange = typeof opts.onStateChange === "function" ? opts.onStateChange : null;
    this.teamColors = {
      home: opts.homeColor || "#e64e58",
      away: opts.awayColor || "#378ef0"
    };
    this.teamTrimColors = {
      home: opts.homeSecondaryColor || "#ffffff",
      away: opts.awaySecondaryColor || "#ffffff"
    };
    this.teamNumberColors = {
      home: opts.homeNumberColor || "#ffffff",
      away: opts.awayNumberColor || "#ffffff"
    };
    this.keeperColors = {
      home: opts.homeKeeperColor || "#c8ef83",
      away: opts.awayKeeperColor || "#f6c453"
    };

    // Broadcast camera: preserve a full stadium surround while keeping all player,
    // ball and goal coordinates relative to the real playing surface.
    this.padX = Math.round(this.width * 0.14);
    this.padY = Math.max(12, Math.round(this.height * 0.045));
    this.pitchWidth = this.width - this.padX * 2;
    this.pitchHeight = this.height - this.padY * 2;
    this.goalHalfHeight = this.pitchHeight * 0.08;

    this.tactics = {
      home: {
        formation: FORMATIONS[opts.homeFormation] ? opts.homeFormation : "4-3-3",
        mentality: TACTIC_PROFILES[opts.homeMentality] ? opts.homeMentality : "balanced",
        instructions: opts.homeInstructions || null,
        setPieces: opts.homeSetPieces && typeof opts.homeSetPieces === "object"
          ? Object.assign({}, opts.homeSetPieces) : {}
      },
      away: {
        formation: FORMATIONS[opts.awayFormation] ? opts.awayFormation : "4-3-3",
        mentality: TACTIC_PROFILES[opts.awayMentality] ? opts.awayMentality : "balanced",
        instructions: opts.awayInstructions || null,
        setPieces: opts.awaySetPieces && typeof opts.awaySetPieces === "object"
          ? Object.assign({}, opts.awaySetPieces) : {}
      }
    };

    this.score = { home: 0, away: 0 };
    this.stats = {
      home: { shots: 0, onTarget: 0, passes: 0, saves: 0, possessionSeconds: 0, dribblesAttempted: 0, dribblesCompleted: 0, dribblesLost: 0 },
      away: { shots: 0, onTarget: 0, passes: 0, saves: 0, possessionSeconds: 0, dribblesAttempted: 0, dribblesCompleted: 0, dribblesLost: 0 }
    };

    this.matchSeconds = 0;
    this.durationSeconds = 90 * 60;
    this.timeScale = 45;
    this.actionCooldown = 0;
    this.dribbleTimer = 0;
    this.resetCooldown = 0;
    this.goalCelebration = null;
    this.statusText = "Матч идёт";
    this.lastEvent = "Стартовый свисток";
    this.pendingAction = null;

    this.ball = {
      x: this.width / 2,
      y: this.height / 2,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: null,
      passToId: null,
      inFlight: false,
      flightTime: 0,
      flightDuration: 0,
      startX: this.width / 2,
      startY: this.height / 2,
      endX: this.width / 2,
      endY: this.height / 2,
      arcHeight: 0
    };

    this.players = [];
    this.selectedPlayerId = null;
    this.createTeams(opts.homePlayers, opts.awayPlayers);
    this.assignInitialPossession("home");
  }

  MatchEngine.prototype.setTeamTactic = function (side, cfg) {
    var self = this;
    var tacticCfg = cfg || {};
    if (!this.tactics[side]) return;
    if (tacticCfg.formation && FORMATIONS[tacticCfg.formation]) {
      this.tactics[side].formation = tacticCfg.formation;
      var tplList = FORMATIONS[tacticCfg.formation];
      var sidePlayers = this.players.filter(function (p) { return p.side === side; });
      sidePlayers.forEach(function (p, idx) {
        var tpl = tplList[idx];
        if (!tpl) return;
        p.role = tpl.role;
        p.baseNormX = side === "home" ? tpl.homeX : 1 - tpl.homeX;
        p.baseNormY = tpl.homeY;
        p.targetX = self.padX + p.baseNormX * self.pitchWidth;
        p.targetY = self.padY + p.baseNormY * self.pitchHeight;
        // Before kickoff, place the markers on their new formation slots immediately
        // so the pre-match tactical preview reflects the selected shape.
        if (self.matchSeconds <= 0) {
          p.x = p.targetX;
          p.y = p.targetY;
        }
      });
    }
    if (tacticCfg.mentality && TACTIC_PROFILES[tacticCfg.mentality]) {
      this.tactics[side].mentality = tacticCfg.mentality;
    }
    if (tacticCfg.instructions && typeof tacticCfg.instructions === "object") {
      this.tactics[side].instructions = tacticCfg.instructions;
    }
    if (tacticCfg.setPieces && typeof tacticCfg.setPieces === "object") {
      this.tactics[side].setPieces = Object.assign(
        {}, this.tactics[side].setPieces || {}, tacticCfg.setPieces
      );
    }
    this.recordEvent(
      this.getMinute() + "' Тактика (" + (side === "home" ? "ХОЗ" : "ГОС") + "): " +
      this.tactics[side].formation + " · " + TACTIC_PROFILES[this.tactics[side].mentality].label
    );
  };

  MatchEngine.prototype.substitutePlayer = function (side, outgoingId, incoming) {
    if ((side !== "home" && side !== "away") || !incoming || !incoming.name) return false;
    var playerIndex = -1;
    for (var i = 0; i < this.players.length; i++) {
      if (this.players[i].side === side && this.players[i].id === outgoingId) {
        playerIndex = i;
        break;
      }
    }
    if (playerIndex < 0) return false;

    var outgoing = this.players[playerIndex];
    var rating = Number(incoming.rating || incoming.overall || 74);
    var pace = normalizeSkillAttribute(incoming.pace !== undefined ? incoming.pace : incoming.speed, rating);
    var passing = normalizeSkillAttribute(incoming.passing !== undefined ? incoming.passing : incoming.pass, rating);
    var shooting = normalizeSkillAttribute(incoming.shooting !== undefined ? incoming.shooting : incoming.shot, rating);
    var gkSkill = normalizeSkillAttribute(incoming.gk !== undefined ? incoming.gk : incoming.reflexes, rating);
    var role = outgoing.role;
    var replacement = {
      id: side + "-sub-" + String(incoming.number || (playerIndex + 12)),
      side: side,
      number: Number(incoming.number || outgoing.number),
      name: String(incoming.name),
      role: role,
      baseNormX: outgoing.baseNormX,
      baseNormY: outgoing.baseNormY,
      x: outgoing.x,
      y: outgoing.y,
      targetX: outgoing.targetX,
      targetY: outgoing.targetY,
      speed: role === "GK"
        ? 112 + (gkSkill - 75) * 0.65
        : (142 + (pace - 75) * 0.95) * (isAttackerRole(role) ? 1.08 : 1.0),
      rating: rating,
      passing: passing,
      shooting: shooting,
      gkSkill: gkSkill,
      acceleration: normalizeSkillAttribute(incoming.acceleration, pace),
      dribbling: normalizeSkillAttribute(incoming.dribbling, rating),
      technique: normalizeSkillAttribute(incoming.technique, rating),
      agility: normalizeSkillAttribute(incoming.agility, rating),
      balance: normalizeSkillAttribute(incoming.balance, rating),
      flair: normalizeSkillAttribute(incoming.flair, rating),
      anticipation: normalizeSkillAttribute(incoming.anticipation, rating),
      tackling: normalizeSkillAttribute(incoming.tackling, rating),
      positioning: normalizeSkillAttribute(incoming.positioning, rating),
      decisions: normalizeSkillAttribute(incoming.decisions, rating),
      vision: normalizeSkillAttribute(incoming.vision, passing),
      offBall: normalizeSkillAttribute(incoming.offBall, rating),
      firstTouch: normalizeSkillAttribute(incoming.firstTouch, rating),
      composure: normalizeSkillAttribute(incoming.composure, rating),
      stamina: normalizeSkillAttribute(incoming.stamina, 82),
      workRate: normalizeSkillAttribute(incoming.workRate, rating),
      strength: normalizeSkillAttribute(incoming.strength, rating),
      longShots: normalizeSkillAttribute(incoming.longShots, shooting),
      crossing: normalizeSkillAttribute(incoming.crossing, passing * 0.72 + rating * 0.28),
      corners: normalizeSkillAttribute(incoming.corners, passing),
      freeKickTaking: normalizeSkillAttribute(
        incoming.freeKickTaking !== undefined ? incoming.freeKickTaking : incoming.freeKicks, shooting
      ),
      penaltyTaking: normalizeSkillAttribute(
        incoming.penaltyTaking !== undefined ? incoming.penaltyTaking : incoming.penalties, shooting
      ),
      heading: normalizeSkillAttribute(incoming.heading, rating),
      jumping: normalizeSkillAttribute(incoming.jumping, rating),
      preferredFoot: String(incoming.preferredFoot || incoming.foot || "right").toLowerCase()
    };

    if (this.ball.ownerId === outgoing.id) this.ball.ownerId = replacement.id;
    if (this.ball.passToId === outgoing.id) this.ball.passToId = replacement.id;
    this.players[playerIndex] = replacement;
    this.recordEvent(this.getMinute() + "' Замена (" + (side === "home" ? "ХОЗ" : "ГОС") +
      "): " + outgoing.name + " → " + replacement.name);
    this.draw();
    return true;
  };

  MatchEngine.prototype.getProfile = function (side) {
    var tactics = this.tactics[side] || {};
    var key = tactics.mentality || "balanced";
    var profile = Object.assign({}, TACTIC_PROFILES[key] || TACTIC_PROFILES.balanced);
    var instructions = tactics.instructions || {};
    var shape = instructions.shape || {};
    var defence = instructions.defence || {};
    var attack = instructions.attack || {};

    if (shape.tempo === "low") profile.passInterval *= 1.18;
    else if (shape.tempo === "medium") profile.passInterval *= 1.08;
    else if (shape.tempo === "high") profile.passInterval *= 0.94;
    else if (shape.tempo === "veryHigh") profile.passInterval *= 0.84;

    if (shape.width === "narrow") profile.lateralShiftY *= 0.82;
    else if (shape.width === "wide") profile.lateralShiftY *= 1.15;
    if (shape.passing === "direct") profile.forwardBias *= 1.13;
    else if (shape.passing === "short") profile.forwardBias *= 0.94;
    if (shape.buildUp === "quick") profile.forwardBias *= 1.08;
    else if (shape.buildUp === "patient") profile.passInterval *= 1.06;
    if (shape.creativity === "expressive") profile.forwardBias *= 1.04;
    else if (shape.creativity === "disciplined") profile.forwardBias *= 0.96;

    if (defence.press === "low") profile.pressRadius *= 0.78;
    else if (defence.press === "medium") profile.pressRadius *= 0.92;
    else if (defence.press === "high") profile.pressRadius *= 1.08;
    else if (defence.press === "veryHigh") profile.pressRadius *= 1.18;
    if (defence.line === "deep") profile.defenseShiftX *= 0.82;
    else if (defence.line === "high") profile.defenseShiftX *= 1.14;
    if (defence.block === "low") profile.defenseShiftX *= 0.88;
    else if (defence.block === "high") profile.defenseShiftX *= 1.08;
    if (defence.tackling === "aggressive") profile.pressRadius *= 1.04;
    else if (defence.tackling === "stay") profile.pressRadius *= 0.96;

    if (attack.finalThird === "early") profile.shotChance *= 1.16;
    else if (attack.finalThird === "work") profile.shotChance *= 0.92;
    if (attack.dribbling === "more") profile.speedMult *= 1.035;
    else if (attack.dribbling === "less") profile.speedMult *= 0.97;
    if (attack.overlap === "both") profile.lateralShiftY *= 1.08;
    else if (attack.overlap === "none") profile.lateralShiftY *= 0.9;
    if (attack.counter === "on") profile.forwardBias *= 1.07;
    else if (attack.counter === "off") profile.forwardBias *= 0.94;
    if (attack.passIntoSpace) profile.forwardBias *= 1.05;

    return profile;
  };

  MatchEngine.prototype.createTeams = function (customHome, customAway) {
    var self = this;
    this.players = [];

    function buildSide(side, customList) {
      var isHome = side === "home";
      var formationName = self.tactics[side].formation;
      var baseFormation = FORMATIONS[formationName] || FORMATIONS["4-4-2"];
      var source = Array.isArray(customList) && customList.length === 11
        ? customList.map(function (item, i) {
            var merged = {};
            var base = baseFormation[i] || {};
            var k;
            for (k in base) merged[k] = base[k];
            for (k in item) merged[k] = item[k];
            return merged;
          })
        : baseFormation;

      source.forEach(function (tpl, idx) {
        var baseTpl = baseFormation[idx] || { homeX: 0.5, homeY: 0.5, role: "CM" };
        var normX = typeof tpl.homeX === "number"
          ? (isHome ? tpl.homeX : 1 - tpl.homeX)
          : (isHome ? baseTpl.homeX : 1 - baseTpl.homeX);
        var normY = typeof tpl.homeY === "number" ? tpl.homeY : baseTpl.homeY;
        var px = self.padX + normX * self.pitchWidth;
        var py = self.padY + normY * self.pitchHeight;
        var role = tpl.role || "CM";
        var rating = Number(tpl.rating || tpl.overall || 76);
        var pace = normalizeSkillAttribute(tpl.pace !== undefined ? tpl.pace : tpl.speed, rating);
        var passing = normalizeSkillAttribute(tpl.passing !== undefined ? tpl.passing : tpl.pass, rating);
        var shooting = normalizeSkillAttribute(tpl.shooting !== undefined ? tpl.shooting : tpl.shot, rating);
        var gkSkill = normalizeSkillAttribute(tpl.gk !== undefined ? tpl.gk : tpl.reflexes, rating);

        self.players.push({
          id: side + "-" + (idx + 1),
          playerId: tpl.playerId || null,
          side: side,
          number: tpl.number || idx + 1,
          name: tpl.name || ((isHome ? "Хоз." : "Гост.") + " #" + (idx + 1)),
          role: role,
          baseNormX: normX,
          baseNormY: normY,
          x: px,
          y: py,
          targetX: px,
          targetY: py,
          speed: role === "GK"
            ? 112 + (gkSkill - 75) * 0.65
            : (142 + (pace - 75) * 0.95) * (isAttackerRole(role) ? 1.08 : 1.0),
          rating: rating,
          passing: passing,
          shooting: shooting,
          gkSkill: gkSkill,
          acceleration: normalizeSkillAttribute(tpl.acceleration, pace),
          dribbling: normalizeSkillAttribute(tpl.dribbling, rating),
          technique: normalizeSkillAttribute(tpl.technique, rating),
          agility: normalizeSkillAttribute(tpl.agility, rating),
          balance: normalizeSkillAttribute(tpl.balance, rating),
          flair: normalizeSkillAttribute(tpl.flair, rating),
          anticipation: normalizeSkillAttribute(tpl.anticipation, rating),
          tackling: normalizeSkillAttribute(tpl.tackling, rating),
          positioning: normalizeSkillAttribute(tpl.positioning, rating),
          decisions: normalizeSkillAttribute(tpl.decisions, rating),
          vision: normalizeSkillAttribute(tpl.vision, passing),
          offBall: normalizeSkillAttribute(tpl.offBall, rating),
          firstTouch: normalizeSkillAttribute(tpl.firstTouch, rating),
          composure: normalizeSkillAttribute(tpl.composure, rating),
          stamina: normalizeSkillAttribute(tpl.stamina, 82),
          workRate: normalizeSkillAttribute(tpl.workRate, rating),
          strength: normalizeSkillAttribute(tpl.strength, rating),
          longShots: normalizeSkillAttribute(tpl.longShots, shooting),
          crossing: normalizeSkillAttribute(tpl.crossing, passing * 0.72 + rating * 0.28),
          corners: normalizeSkillAttribute(tpl.corners, tpl.crossing !== undefined ? tpl.crossing : passing),
          freeKickTaking: normalizeSkillAttribute(
            tpl.freeKickTaking !== undefined ? tpl.freeKickTaking : tpl.freeKicks, tpl.longShots !== undefined ? tpl.longShots : shooting
          ),
          penaltyTaking: normalizeSkillAttribute(
            tpl.penaltyTaking !== undefined ? tpl.penaltyTaking : tpl.penalties, shooting
          ),
          heading: normalizeSkillAttribute(tpl.heading, rating),
          jumping: normalizeSkillAttribute(tpl.jumping, rating),
          preferredFoot: String(tpl.preferredFoot || tpl.foot || "right").toLowerCase()
        });
      });
    }

    buildSide("home", customHome);
    buildSide("away", customAway);
  };

  MatchEngine.prototype.resetPositionsForKickoff = function (kickoffSide) {
    var self = this;
    this.players.forEach(function (p) {
      var px = self.padX + p.baseNormX * self.pitchWidth;
      var py = self.padY + p.baseNormY * self.pitchHeight;
      p.x = px;
      p.y = py;
      p.targetX = px;
      p.targetY = py;
    });

    this.ball.x = this.width / 2;
    this.ball.y = this.height / 2;
    this.ball.z = 0;
    this.ball.inFlight = false;
    this.ball.passToId = null;
    this.ball.arcHeight = 0;
    this.pendingAction = null;
    this._tfAttackPattern = null;
    this._tfWallRun = null;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.35;
    this.assignInitialPossession(kickoffSide || "home");
  };

  MatchEngine.prototype.beginGoalCelebration = function (scorer, kickoffSide, goalPoint) {
    if (!scorer) return;

    var self = this;
    var direction = scorer.side === "home" ? 1 : -1;
    var duration = 3.15;
    var centerX = clamp(
      scorer.x - direction * 18,
      this.padX + 24,
      this.padX + this.pitchWidth - 24
    );
    var centerY = clamp(scorer.y, this.padY + 24, this.padY + this.pitchHeight - 24);
    var teammates = this.players.filter(function (player) {
      return player.side === scorer.side && player.id !== scorer.id && player.role !== "GK";
    });
    teammates.sort(function (a, b) { return dist(a, scorer) - dist(b, scorer); });

    var participants = [scorer];
    var offsets = [
      { x: 30, y: -25 },
      { x: 30, y: 25 },
      { x: 58, y: 0 }
    ];

    scorer.targetX = centerX;
    scorer.targetY = centerY;
    teammates.slice(0, 3).forEach(function (player, index) {
      var offset = offsets[index];
      player.targetX = clamp(
        centerX - direction * offset.x,
        self.padX + 20,
        self.padX + self.pitchWidth - 20
      );
      player.targetY = clamp(
        centerY + offset.y,
        self.padY + 20,
        self.padY + self.pitchHeight - 20
      );
      participants.push(player);
    });

    this.players.forEach(function (player) {
      if (participants.indexOf(player) < 0) {
        player.targetX = player.x;
        player.targetY = player.y;
      }
    });

    this.goalCelebration = {
      scorerId: scorer.id,
      scorerName: scorer.name,
      side: scorer.side,
      kickoffSide: kickoffSide || (scorer.side === "home" ? "away" : "home"),
      elapsed: 0,
      duration: duration,
      centerX: centerX,
      centerY: centerY,
      participantIds: participants.map(function (player) { return player.id; }),
      goalX: goalPoint && typeof goalPoint.x === "number" ? goalPoint.x : centerX,
      goalY: goalPoint && typeof goalPoint.y === "number" ? goalPoint.y : centerY
    };

    this.resetCooldown = 0;
    this.actionCooldown = 0;
    this.dribbleTimer = 0;
    this.pendingAction = null;
    this.ball.x = this.goalCelebration.goalX;
    this.ball.y = this.goalCelebration.goalY;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.inFlight = false;
    this.ball.flightTime = 0;
    this.ball.flightDuration = 0;
    this.ball.passToId = null;
    this.ball.ownerId = null;
    this._tfAttackPattern = null;
    this._tfWallRun = null;
  };

  MatchEngine.prototype.updateGoalCelebration = function (dt) {
    var celebration = this.goalCelebration;
    if (!celebration) return;

    celebration.elapsed = Math.min(celebration.duration, celebration.elapsed + dt);
    this.players.forEach(function (player) {
      var dx = player.targetX - player.x;
      var dy = player.targetY - player.y;
      var distance = Math.hypot(dx, dy);
      if (distance > 0.8) {
        var speed = Math.max(80, Number(player.speed) || 140) * 1.18;
        var stepDistance = Math.min(distance, speed * dt);
        player.x += dx / distance * stepDistance;
        player.y += dy / distance * stepDistance;
      }
    });

    if (celebration.elapsed >= celebration.duration) {
      var kickoffSide = celebration.kickoffSide;
      this.goalCelebration = null;
      this.resetPositionsForKickoff(kickoffSide);
      this.resetCooldown = 0.45;
    }
  };

  MatchEngine.prototype.assignInitialPossession = function (side) {
    var candidates = this.players.filter(function (p) { return p.side === side && p.role !== "GK"; });
    var kicker = null;
    var i;
    for (i = 0; i < candidates.length; i++) {
      if (candidates[i].role === "CAM" || candidates[i].role === "CM" || candidates[i].role === "ST") {
        kicker = candidates[i];
        break;
      }
    }
    if (!kicker) kicker = candidates[0];
    if (kicker) {
      this.ball.ownerId = kicker.id;
      kicker.x = this.width / 2 + (side === "home" ? -14 : 14);
      kicker.y = this.height / 2;
      this.ball.x = kicker.x;
      this.ball.y = kicker.y;
      this.ball.z = 0;
    }
  };

  MatchEngine.prototype.getPlayerById = function (id) {
    for (var i = 0; i < this.players.length; i++) {
      if (this.players[i].id === id) return this.players[i];
    }
    return null;
  };

  MatchEngine.prototype.getGoalCenter = function (attackingSide) {
    return {
      x: attackingSide === "home" ? this.padX + this.pitchWidth : this.padX,
      y: this.height / 2
    };
  };

  MatchEngine.prototype.getOwnGoalCenter = function (side) {
    return {
      x: side === "home" ? this.padX : this.padX + this.pitchWidth,
      y: this.height / 2
    };
  };

  MatchEngine.prototype.getForwardProgress = function (side, fromPoint, toPoint) {
    var dir = side === "home" ? 1 : -1;
    return (toPoint.x - fromPoint.x) * dir;
  };

  MatchEngine.prototype.emitFx = function (payload) {
    if (!this.onFx) return;
    if (!this.flipHorizontal || !payload) {
      this.onFx(payload);
      return;
    }
    var visualPayload = Object.assign({}, payload);
    if (visualPayload.from) visualPayload.from = Object.assign({}, visualPayload.from, { x: this.width - visualPayload.from.x });
    if (visualPayload.to) visualPayload.to = Object.assign({}, visualPayload.to, { x: this.width - visualPayload.to.x });
    if (typeof visualPayload.x === "number") visualPayload.x = this.width - visualPayload.x;
    this.onFx(visualPayload);
  };

  MatchEngine.prototype.recordEvent = function (text) {
    this.lastEvent = text;
    if (this.onStateChange) this.onStateChange(this.getSnapshot());
  };

  MatchEngine.prototype.getMinute = function () {
    return Math.min(90, Math.floor(this.matchSeconds / 60) + 1);
  };

  MatchEngine.prototype.getSnapshot = function () {
    var totalPossessionSeconds = this.stats.home.possessionSeconds + this.stats.away.possessionSeconds;
    var homePoss = totalPossessionSeconds > 0
      ? Math.round((this.stats.home.possessionSeconds / totalPossessionSeconds) * 100)
      : 50;
    var awayPoss = 100 - homePoss;

    return {
      minute: this.getMinute(),
      score: { home: this.score.home, away: this.score.away },
      statusText: this.statusText,
      lastEvent: this.lastEvent,
      tactics: {
        home: { formation: this.tactics.home.formation, mentality: this.tactics.home.mentality },
        away: { formation: this.tactics.away.formation, mentality: this.tactics.away.mentality }
      },
      stats: {
        home: {
          shots: this.stats.home.shots,
          onTarget: this.stats.home.onTarget,
          offTarget: Math.max(0, this.stats.home.shots - this.stats.home.onTarget),
          passes: this.stats.home.passes,
          saves: this.stats.home.saves,
          dribblesAttempted: this.stats.home.dribblesAttempted,
          dribblesCompleted: this.stats.home.dribblesCompleted,
          dribblesLost: this.stats.home.dribblesLost,
          possession: homePoss
        },
        away: {
          shots: this.stats.away.shots,
          onTarget: this.stats.away.onTarget,
          offTarget: Math.max(0, this.stats.away.shots - this.stats.away.onTarget),
          passes: this.stats.away.passes,
          saves: this.stats.away.saves,
          dribblesAttempted: this.stats.away.dribblesAttempted,
          dribblesCompleted: this.stats.away.dribblesCompleted,
          dribblesLost: this.stats.away.dribblesLost,
          possession: awayPoss
        }
      }
    };
  };

  MatchEngine.prototype.step = function (dt) {
    var requestedDt = dt === undefined ? 1 / 60 : Number(dt);
    if (!isFinite(requestedDt)) requestedDt = 1 / 60;

    // Keep each physics update capped at 50 ms, but consume the complete
    // frame delta. The live match speed control can request up to 4x (200 ms).
    var remaining = clamp(requestedDt, 0.001, 0.20);
    while (remaining > 0.000001) {
      var safeStep = Math.min(0.05, remaining);
      this.update(safeStep);
      remaining = Math.max(0, remaining - safeStep);
      if (this.statusText === "Матч завершён" || this.statusText === "Перерыв") break;
    }
    this.draw();
  };

  MatchEngine.prototype.update = function (dt) {
    var safeDt = clamp(dt === undefined ? 1 / 60 : dt, 0.001, 0.05);

    if (this.goalCelebration) {
      this.updateGoalCelebration(safeDt);
      if (this.onStateChange) this.onStateChange(this.getSnapshot());
      return;
    }

    if (this.resetCooldown > 0) {
      this.resetCooldown = Math.max(0, this.resetCooldown - safeDt);
      this.updatePlayersMovement(safeDt);
      return;
    }

    this.matchSeconds = Math.min(this.durationSeconds, this.matchSeconds + safeDt * this.timeScale);
    if (this.matchSeconds >= this.durationSeconds) {
      this.statusText = "Матч завершён";
      this.recordEvent("Финальный свисток: " + this.score.home + " : " + this.score.away);
      return;
    }

    if (this.actionCooldown > 0) {
      this.actionCooldown = Math.max(0, this.actionCooldown - safeDt);
    }

    this.updateBall(safeDt);
    this.updatePlayersMovement(safeDt);

    if (this.onStateChange) this.onStateChange(this.getSnapshot());
  };

  MatchEngine.prototype.hasClearLane = function (from, to, ownerSide) {
    var opponents = this.players.filter(function (p) { return p.side !== ownerSide && p.role !== "GK"; });
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    var segLenSq = dx * dx + dy * dy || 1;
    for (var i = 0; i < opponents.length; i++) {
      var opp = opponents[i];
      var proj = clamp(((opp.x - from.x) * dx + (opp.y - from.y) * dy) / segLenSq, 0, 1);
      var cx = from.x + proj * dx;
      var cy = from.y + proj * dy;
      if (Math.hypot(opp.x - cx, opp.y - cy) < 15) return false;
    }
    return true;
  };

  MatchEngine.prototype.updateBall = function (dt) {
    var self = this;
    if (this.ball.inFlight) {
      this.ball.flightTime += dt;
      var t = clamp(this.ball.flightTime / Math.max(0.05, this.ball.flightDuration), 0, 1);
      var smoothT = t * (2 - t);
      this.ball.x = this.ball.startX + (this.ball.endX - this.ball.startX) * smoothT;
      this.ball.y = this.ball.startY + (this.ball.endY - this.ball.startY) * smoothT;
      this.ball.z = Math.sin(t * Math.PI) * (this.ball.arcHeight || 0);

      if (t >= 1) this.resolveBallArrival();
      return;
    }

    this.ball.z = 0;
    var owner = this.getPlayerById(this.ball.ownerId);
    if (!owner) {
      var nearest = null, nearestDistance = Infinity;
      this.players.forEach(function (player) {
        if (player.role === "GK") return;
        var distance = dist(player, self.ball);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = player;
        }
      });
      if (nearest) this.ball.ownerId = nearest.id;
      return;
    }

    if (this.stats[owner.side]) {
      this.stats[owner.side].possessionSeconds += dt * this.timeScale;
    }

    var profile = this.getProfile(owner.side);
    var goal = this.getGoalCenter(owner.side);
    var dirX = goal.x - owner.x;
    var dirY = goal.y - owner.y;
    var len = Math.hypot(dirX, dirY) || 1;
    var nx = dirX / len;
    var ny = dirY / len;

    var closestOpp = null, closestOppDistance = Infinity;
    this.players.forEach(function (player) {
      if (player.side === owner.side || player.role === "GK") return;
      var distance = dist(player, owner);
      if (distance < closestOppDistance) {
        closestOppDistance = distance;
        closestOpp = player;
      }
    });

    // Вратарь быстро вводит мяч в игру
    if (owner.role === "GK" && this.dribbleTimer > 0.22) {
      this.performPass(owner);
      return;
    }

    var dribblePush = (isDefenderRole(owner.role) ? 62 : 102) * profile.forwardBias;
    var lateralAvoid = Math.sin(this.matchSeconds * 0.5 + owner.number) * 22;
    if (closestOpp && dist(closestOpp, owner) < 46) {
      lateralAvoid += closestOpp.y > owner.y ? -48 : 48;
    }

    owner.targetX = clamp(owner.x + nx * dribblePush, this.padX + 24, this.padX + this.pitchWidth - 24);
    owner.targetY = clamp(owner.y + ny * 34 + lateralAvoid, this.padY + 22, this.padY + this.pitchHeight - 22);

    this.ball.x = owner.x + nx * 11;
    this.ball.y = owner.y + ny * 11;
    this.dribbleTimer += dt;

    if (this.actionCooldown > 0) return;

    var distToGoal = dist(owner, goal);
    var inShootingZone = distToGoal < this.pitchWidth * 0.29;
    var angleFactor = Math.max(0.25, 1 - Math.abs(owner.y - goal.y) / (this.pitchHeight * 0.65));

    if (
      inShootingZone &&
      !isDefenderRole(owner.role) &&
      this.hasClearLane(owner, goal, owner.side) &&
      Math.random() < profile.shotChance * angleFactor
    ) {
      this.performShot(owner);
      return;
    }

    if (closestOpp && dist(closestOpp, owner) < 19 && Math.random() < 0.025) {
      this.ball.ownerId = closestOpp.id;
      this.dribbleTimer = 0;
      this.actionCooldown = 0.45;
      this.recordEvent(this.getMinute() + "' Отбор: " + closestOpp.name);
      return;
    }

    var underPressure = closestOpp && dist(closestOpp, owner) < 40;
    if (
      this.dribbleTimer > profile.passInterval ||
      underPressure ||
      (isDefenderRole(owner.role) && this.dribbleTimer > 0.34)
    ) {
      this.performPass(owner);
    }
  };

  MatchEngine.prototype.performPass = function (passer) {
    var self = this;
    var teammates = this.players.filter(function (p) {
      return p.side === passer.side && p.id !== passer.id && p.role !== "GK";
    });
    if (!teammates.length) return;

    var profile = this.getProfile(passer.side);
    var opponents = this.players.filter(function (p) { return p.side !== passer.side && p.role !== "GK"; });
    var inOwnThird = passer.side === "home"
      ? passer.x < this.padX + this.pitchWidth * 0.32
      : passer.x > this.padX + this.pitchWidth * 0.68;

    var scored = teammates.map(function (mate) {
      var d = dist(passer, mate);
      var forwardGain = self.getForwardProgress(passer.side, passer, mate);
      var nearestOppToMate = opponents.reduce(function (minD, opp) {
        return Math.min(minD, dist(opp, mate));
      }, 999);
      var openBonus = clamp(nearestOppToMate * 0.85, 0, 95);
      var laneBonus = self.hasClearLane(passer, mate, passer.side) ? 60 : -75;

      var backPassPenalty = 0;
      if (forwardGain < -10) {
        backPassPenalty = inOwnThird ? -280 : -90;
      }

      var lineProgressionBonus = forwardGain > 12 ? forwardGain * 1.2 * profile.forwardBias : 0;
      var switchFlankBonus = Math.abs(mate.y - passer.y) > self.pitchHeight * 0.36 && forwardGain > -20 ? 35 : 0;
      var distancePenalty = d > self.pitchWidth * 0.56 ? -115 : 0;

      return {
        mate: mate,
        score:
          lineProgressionBonus +
          openBonus +
          laneBonus +
          switchFlankBonus +
          backPassPenalty +
          distancePenalty -
          d * 0.1 +
          Math.random() * 22
      };
    }).sort(function (a, b) { return b.score - a.score; });

    var target = scored[0].mate;
    var passDist = dist(passer, target);
    var from = { x: this.ball.x, y: this.ball.y };
    var to = { x: target.x, y: target.y };

    if (this.stats[passer.side]) {
      this.stats[passer.side].passes += 1;
    }

    this.ball.ownerId = null;
    this.ball.inFlight = true;
    this.ball.passToId = target.id;
    this.ball.flightTime = 0;
    this.ball.flightDuration = clamp(passDist / 650, 0.16, 0.52);
    this.ball.startX = from.x;
    this.ball.startY = from.y;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.ball.arcHeight = passDist > 240 ? 14 : 4;
    this.pendingAction = { type: "pass", passer: passer, target: target, from: from, to: to };
    this.dribbleTimer = 0;
    this.actionCooldown = 0.32;

    this.emitFx({ type: "pass", from: from, to: to, player: passer, target: target });
  };

  MatchEngine.prototype.performShot = function (shooter) {
    var defendingSide = shooter.side === "home" ? "away" : "home";
    var goal = this.getGoalCenter(shooter.side);
    var gk = null;
    for (var i = 0; i < this.players.length; i++) {
      if (this.players[i].side === defendingSide && this.players[i].role === "GK") {
        gk = this.players[i];
        break;
      }
    }

    if (this.stats[shooter.side]) {
      this.stats[shooter.side].shots += 1;
    }

    var gkY = gk ? gk.y : this.height / 2;
    var inaccuracy = clamp((92 - (shooter.shooting || 76)) * 0.55, 6, 36);
    var aimSide = gkY > goal.y ? -1 : 1;
    var rawTargetY = goal.y + aimSide * (18 + Math.random() * 24) + (Math.random() - 0.5) * inaccuracy;
    var onTarget = Math.abs(rawTargetY - goal.y) <= this.goalHalfHeight + 4;

    if (onTarget && this.stats[shooter.side]) {
      this.stats[shooter.side].onTarget += 1;
    }

    var targetY = clamp(rawTargetY, goal.y - this.goalHalfHeight - 18, goal.y + this.goalHalfHeight + 18);
    var from = { x: this.ball.x, y: this.ball.y };
    var to = { x: goal.x, y: targetY };

    this.ball.ownerId = null;
    this.ball.inFlight = true;
    this.ball.passToId = null;
    this.ball.flightTime = 0;
    this.ball.flightDuration = clamp(dist(from, to) / 860, 0.15, 0.36);
    this.ball.startX = from.x;
    this.ball.startY = from.y;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.ball.arcHeight = 9;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.6;
    this.pendingAction = {
      type: "shot",
      shooter: shooter,
      defendingSide: defendingSide,
      gk: gk,
      to: to,
      onTarget: onTarget
    };

    this.emitFx({ type: "shot", from: from, to: to, player: shooter });
    this.recordEvent(this.getMinute() + "' Удар по воротам: " + shooter.name);
  };

  MatchEngine.prototype.resolveBallArrival = function () {
    var act = this.pendingAction;
    this.pendingAction = null;
    this.ball.inFlight = false;
    this.ball.z = 0;
    this.ball.arcHeight = 0;

    if (act && act.type === "shot") {
      var shooter = act.shooter;
      var defendingSide = act.defendingSide;
      var gk = act.gk;
      var to = act.to;
      var inFrame = Math.abs(to.y - this.height / 2) <= this.goalHalfHeight;

      if (!inFrame) {
        this.recordEvent(this.getMinute() + "' Мимо ворот: " + shooter.name);
        var gkKick = gk || this.players.find(function (p) { return p.side === defendingSide && p.role === "GK"; });
        if (gkKick) {
          this.ball.ownerId = gkKick.id;
        }
        this.dribbleTimer = 0;
        this.actionCooldown = 0.4;
        return;
      }

      var gkDist = gk ? Math.abs((gk.y || this.height / 2) - to.y) : 999;
      var saveChance = clamp(0.42 + ((gk ? gk.gkSkill : 76) - (shooter.shooting || 76)) * 0.008, 0.22, 0.70);
      var saved = gk && gkDist < 40 && Math.random() < saveChance;

      if (saved) {
        if (this.stats[defendingSide]) {
          this.stats[defendingSide].saves += 1;
        }
        this.emitFx({ type: "save", x: to.x, y: to.y, player: gk });
        this.recordEvent(this.getMinute() + "' Сейв вратаря: " + gk.name + "!");
        var defender = null;
        for (var i = 0; i < this.players.length; i++) {
          if (this.players[i].side === defendingSide && (this.players[i].role === "CB" || this.players[i].role === "CDM")) {
            defender = this.players[i];
            break;
          }
        }
        this.ball.ownerId = defender ? defender.id : gk.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.42;
        return;
      }

      if (shooter.side === "home") this.score.home += 1;
      else this.score.away += 1;

      this.emitFx({
        type: "goal",
        x: to.x,
        y: to.y,
        player: shooter,
        side: shooter.side,
        celebrationDuration: 4.8
      });
      this.recordEvent(
        this.getMinute() + "' ГОЛ! " + shooter.name + " (" + this.score.home + " : " + this.score.away + ")"
      );
      this.beginGoalCelebration(shooter, defendingSide, to);
      return;
    }

    var intended = this.getPlayerById(this.ball.passToId);
    this.ball.passToId = null;

    if (intended) {
      var interceptor = null;
      for (var j = 0; j < this.players.length; j++) {
        var cand = this.players[j];
        if (cand.side !== intended.side && cand.role !== "GK" && dist(cand, this.ball) < 17) {
          interceptor = cand;
          break;
        }
      }
      var interceptChance = clamp(0.22 - ((intended.passing || 76) - 76) * 0.004, 0.10, 0.34);
      if (interceptor && Math.random() < interceptChance) {
        this.ball.ownerId = interceptor.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.38;
        this.recordEvent(this.getMinute() + "' Перехват: " + interceptor.name);
        return;
      }
      this.ball.ownerId = intended.id;
      this.dribbleTimer = 0;
      this.actionCooldown = 0.25;
    }
  };

  MatchEngine.prototype.updatePlayersMovement = function (dt) {
    var self = this;
    var ballNormX = clamp((this.ball.x - this.padX) / this.pitchWidth, 0, 1);
    var ballNormY = clamp((this.ball.y - this.padY) / this.pitchHeight, 0, 1);
    var owner = this.getPlayerById(this.ball.ownerId);
    var ballOwnerSide = owner ? owner.side : null;

    var closestBySide = { home: null, away: null };
    var closestDistanceBySide = { home: Infinity, away: Infinity };
    this.players.forEach(function (p) {
      if (p.role === "GK") return;
      var distance = dist(p, self.ball);
      if (distance < closestDistanceBySide[p.side]) {
        closestDistanceBySide[p.side] = distance;
        closestBySide[p.side] = p;
      }
    });

    this.players.forEach(function (p) {
      var profile = self.getProfile(p.side);
      var hasTeamBall = ballOwnerSide === p.side;
      var dirSign = p.side === "home" ? 1 : -1;
      var shiftX = (hasTeamBall ? profile.attackShiftX : -profile.defenseShiftX) * dirSign;
      var shiftY = (ballNormY - 0.5) * profile.lateralShiftY;

      if (p.role === "GK") {
        var ownGoal = self.getOwnGoalCenter(p.side);
        var gkX = ownGoal.x + (p.side === "home" ? 26 : -26);
        var gkY = clamp(
          self.height / 2 + (self.ball.y - self.height / 2) * 0.42,
          self.height / 2 - self.goalHalfHeight,
          self.height / 2 + self.goalHalfHeight
        );
        p.targetX = gkX;
        p.targetY = gkY;
      } else if (p.id !== self.ball.ownerId) {
        var zoneNormX = clamp(p.baseNormX + shiftX, 0.13, 0.89);
        var zoneNormY = clamp(p.baseNormY + shiftY, 0.12, 0.88);

        if (hasTeamBall) {
          var blendToBall = isAttackerRole(p.role) ? 0.26 : (isMidfielderRole(p.role) ? 0.18 : 0.10);
          zoneNormX = clamp(zoneNormX * (1 - blendToBall) + ballNormX * blendToBall + 0.05 * dirSign, 0.16, 0.90);
          zoneNormY = clamp(zoneNormY + Math.sin(self.matchSeconds * 0.55 + p.number) * 0.07, 0.12, 0.88);
        } else if (isDefenderRole(p.role)) {
          zoneNormX = clamp(p.baseNormX - 0.04 * dirSign, 0.13, 0.72);
        }

        var tx = self.padX + zoneNormX * self.pitchWidth;
        var ty = self.padY + zoneNormY * self.pitchHeight;

        if (!hasTeamBall && closestBySide[p.side] && closestBySide[p.side].id === p.id) {
          if (dist(p, self.ball) < profile.pressRadius * 3.0) {
            tx = self.ball.x;
            ty = self.ball.y;
          }
        }

        p.targetX = clamp(tx, self.padX + 18, self.padX + self.pitchWidth - 18);
        p.targetY = clamp(ty, self.padY + 18, self.padY + self.pitchHeight - 18);
      }

      var dx = p.targetX - p.x;
      var dy = p.targetY - p.y;
      var d = Math.hypot(dx, dy);
      if (d > 1) {
        var stepDist = Math.min(d, p.speed * profile.speedMult * dt);
        p.x += (dx / d) * stepDist;
        p.y += (dy / d) * stepDist;
      }
    });
  };

  MatchEngine.prototype.drawPitch = function (ctx) {
    var left = this.padX, top = this.padY;
    var right = left + this.pitchWidth, bottom = top + this.pitchHeight;
    var midX = left + this.pitchWidth / 2, midY = top + this.pitchHeight / 2;
    var lineWidth = clamp(this.pitchHeight * 0.0044, 1.6, 2.4);
    var penW = this.pitchWidth * 0.16, penH = this.pitchHeight * 0.57;
    var sixW = this.pitchWidth * 0.055, sixH = this.pitchHeight * 0.27;
    var penTop = midY - penH / 2, sixTop = midY - sixH / 2;
    var spotOffset = this.pitchWidth * 0.105, arcRadius = this.pitchHeight * 0.135;
    var goalDepth = Math.max(18, this.padX * 0.17);
    var goalTop = midY - this.goalHalfHeight, goalHeight = this.goalHalfHeight * 2;

    // Stadium bowl with dense, deterministic crowd seating on all four sides.
    var stands = ctx.createLinearGradient(0, 0, this.width, this.height);
    stands.addColorStop(0, "#263e51"); stands.addColorStop(0.48, "#52677a");
    stands.addColorStop(1, "#1c3348");
    ctx.fillStyle = stands; ctx.fillRect(0, 0, this.width, this.height);

    var crowdPalette = [
      "rgba(226,235,241,.88)", "rgba(177,197,211,.88)", "rgba(89,133,164,.92)",
      "rgba(50,91,126,.95)", "rgba(238,241,232,.88)", "rgba(129,153,169,.92)",
      "rgba(168,76,82,.80)", "rgba(49,67,84,.95)"
    ];
    var sideBands = [
      { x: 5, width: Math.max(0, left - 10), side: 0 },
      { x: right + 5, width: Math.max(0, this.width - right - 10), side: 1 }
    ];
    sideBands.forEach(function (band) {
      var rows = 22, seats = 20;
      for (var row = 0; row < rows; row++) {
        var seatY = top + 7 + row * Math.max(1, (this.pitchHeight - 14) / (rows - 1));
        for (var col = 0; col < seats; col++) {
          // A few gaps form stair aisles and keep the stands from looking tiled.
          if ((col === 6 || col === 13) && row % 4 !== 0) continue;
          var seatX = band.x + 3 + col * Math.max(1, (band.width - 7) / (seats - 1));
          var paletteIndex = (row * 5 + col * 3 + band.side * 2) % crowdPalette.length;
          ctx.fillStyle = crowdPalette[paletteIndex];
          ctx.fillRect(seatX, seatY, 2.8, 4.2);
        }
      }
    }, this);

    // Crowd rows behind the near and far touchlines.
    for (var edgeRow = 0; edgeRow < 3; edgeRow++) {
      for (var edgeSeat = 0; edgeSeat < 142; edgeSeat++) {
        var edgeX = 5 + edgeSeat * (this.width - 10) / 142;
        var edgeColor = crowdPalette[(edgeSeat * 3 + edgeRow * 5) % crowdPalette.length];
        ctx.fillStyle = edgeColor;
        ctx.fillRect(edgeX, 2 + edgeRow * 6, 3, 3);
        ctx.fillRect(edgeX, this.height - 5 - edgeRow * 6, 3, 3);
      }
    }

    [0.12, 0.30, 0.70, 0.88].forEach(function (ratio) {
      var railY = this.height * ratio;
      ctx.fillStyle = "rgba(8,21,32,.34)";
      ctx.fillRect(0, railY, left - 5, 4);
      ctx.fillRect(right + 5, railY, this.width - right - 5, 4);
    }, this);

    // Match-day LED advertising strips in the stadium wings.
    var boardW = Math.max(38, this.padX * 0.62);
    var boardY = top + this.pitchHeight * 0.055, boardH = this.pitchHeight * 0.89;
    var boardColors = ["#123a5a", "#b99b43", "#147d83", "#162a43", "#b8a54b", "#174c6b"];
    var boardLabels = ["TFM", "TACTIC", "FORGE", "LIVE", "MATCH", "TFM"];
    ["left", "right"].forEach(function (side) {
      var boardX = side === "left" ? (left - boardW) / 2
        : right + (this.width - right - boardW) / 2;
      ctx.fillStyle = "rgba(15,29,38,.28)";
      ctx.fillRect(boardX - 3, boardY - 3, boardW + 6, boardH + 6);
      var segmentH = boardH / boardColors.length;
      for (var segment = 0; segment < boardColors.length; segment++) {
        var y = boardY + segment * segmentH;
        ctx.fillStyle = boardColors[segment]; ctx.fillRect(boardX, y, boardW, segmentH - 2);
        ctx.strokeStyle = "rgba(236,248,245,.34)"; ctx.lineWidth = 1;
        ctx.strokeRect(boardX + 1, y + 1, boardW - 2, segmentH - 4);
        ctx.fillStyle = "#f4f8e9";
        ctx.font = "bold " + Math.max(6, Math.round(this.height * 0.018)) + "px Arial";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(boardLabels[segment], boardX + boardW / 2, y + segmentH / 2);
      }
    }, this);

    // Layered turf, mowing lanes and subtle grass texture.
    ctx.save(); ctx.shadowColor = "rgba(16,36,24,.38)"; ctx.shadowBlur = 15;
    ctx.fillStyle = "#5b984e";
    ctx.fillRect(left - 2, top - 2, this.pitchWidth + 4, this.pitchHeight + 4);
    ctx.restore();
    var grass = ctx.createLinearGradient(left, top, right, bottom);
    grass.addColorStop(0, "#78b462"); grass.addColorStop(0.52, "#6da957");
    grass.addColorStop(1, "#5f9a4f");
    ctx.fillStyle = grass; ctx.fillRect(left, top, this.pitchWidth, this.pitchHeight);
    var stripes = 12, stripeW = this.pitchWidth / stripes;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0
        ? "rgba(221,246,190,.105)" : "rgba(20,67,33,.075)";
      ctx.fillRect(left + i * stripeW, top, stripeW, this.pitchHeight);
    }
    ctx.save(); ctx.beginPath(); ctx.rect(left, top, this.pitchWidth, this.pitchHeight); ctx.clip();
    ctx.strokeStyle = "rgba(245,255,232,.035)"; ctx.lineWidth = 1;
    for (var turfY = top + 5; turfY < bottom; turfY += 9) {
      ctx.beginPath(); ctx.moveTo(left, turfY); ctx.lineTo(right, turfY); ctx.stroke();
    }
    ctx.restore();

    // Regulation markings, penalty areas, six-yard boxes and penalty arcs.
    ctx.strokeStyle = "rgba(247,255,241,.88)"; ctx.lineWidth = lineWidth;
    ctx.strokeRect(left, top, this.pitchWidth, this.pitchHeight);
    ctx.beginPath(); ctx.moveTo(midX, top); ctx.lineTo(midX, bottom); ctx.stroke();
    ctx.beginPath(); ctx.arc(midX, midY, this.pitchHeight * 0.135, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(midX, midY, Math.max(2.2, lineWidth * 1.35), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(247,255,241,.92)"; ctx.fill();
    ctx.strokeRect(left, penTop, penW, penH);
    ctx.strokeRect(right - penW, penTop, penW, penH);
    ctx.strokeRect(left, sixTop, sixW, sixH);
    ctx.strokeRect(right - sixW, sixTop, sixW, sixH);
    ctx.beginPath();
    ctx.arc(left + spotOffset, midY, 2.6, 0, Math.PI * 2);
    ctx.arc(right - spotOffset, midY, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.save(); ctx.beginPath();
    ctx.rect(left + penW, top, this.pitchWidth - penW * 2, this.pitchHeight); ctx.clip();
    ctx.beginPath(); ctx.arc(left + spotOffset, midY, arcRadius, -1.28, 1.28); ctx.stroke();
    ctx.beginPath();
    ctx.arc(right - spotOffset, midY, arcRadius, Math.PI - 1.28, Math.PI + 1.28); ctx.stroke();
    ctx.restore();
    var cornerR = this.pitchHeight * 0.024;
    ctx.beginPath();
    ctx.arc(left, top, cornerR, 0, Math.PI / 2);
    ctx.arc(right, top, cornerR, Math.PI / 2, Math.PI);
    ctx.arc(right, bottom, cornerR, Math.PI, Math.PI * 1.5);
    ctx.arc(left, bottom, cornerR, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();

    // Both goals show depth, white posts and a visible net grid.
    ["left", "right"].forEach(function (side) {
      var goalX = side === "left" ? left - goalDepth : right;
      ctx.fillStyle = "rgba(235,246,240,.30)";
      ctx.fillRect(goalX, goalTop, goalDepth, goalHeight);
      ctx.strokeStyle = "rgba(238,249,244,.86)"; ctx.lineWidth = 1;
      for (var netX = 1; netX < 5; netX++) {
        var gx = goalX + goalDepth * netX / 5;
        ctx.beginPath(); ctx.moveTo(gx, goalTop); ctx.lineTo(gx, goalTop + goalHeight); ctx.stroke();
      }
      for (var netY = 1; netY < 4; netY++) {
        var gy = goalTop + goalHeight * netY / 4;
        ctx.beginPath(); ctx.moveTo(goalX, gy); ctx.lineTo(goalX + goalDepth, gy); ctx.stroke();
      }
      ctx.strokeStyle = "#f8fff7"; ctx.lineWidth = 3;
      ctx.strokeRect(goalX, goalTop, goalDepth, goalHeight);
      ctx.lineWidth = 2.5; ctx.beginPath();
      ctx.moveTo(side === "left" ? left : right, goalTop);
      ctx.lineTo(side === "left" ? left : right, goalTop + goalHeight); ctx.stroke();
    });
    ctx.strokeStyle = "rgba(246,250,244,.55)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, top - 5); ctx.lineTo(this.width, top - 5);
    ctx.moveTo(0, bottom + 5); ctx.lineTo(this.width, bottom + 5); ctx.stroke();
  };

  MatchEngine.prototype.drawPlayers = function (ctx) {
    var self = this;
    var tokenRadius = clamp(this.pitchHeight * 0.028, 10, 14);
    // Full broadcast figures need path tracing; lightweight test doubles and
    // stripped contexts keep the exact legacy token rendering below.
    var hasPath = typeof ctx.moveTo === "function" && typeof ctx.lineTo === "function";
    var hasEllipse = typeof ctx.ellipse === "function";
    var skinTones = ["#ffdbac", "#f1c27d", "#e0ac69", "#c68642", "#d9a066", "#8d5524"];
    var hairTones = ["#17110c", "#2b2118", "#4a3220", "#6b4a2a", "#3a3a3a"];
    var ordered = this.players.slice().sort(function (a, b) { return a.y - b.y; });

    function groundRing(cx, cy, rx, ry) {
      ctx.beginPath();
      if (hasEllipse) ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      else ctx.arc(cx, cy, rx, 0, Math.PI * 2);
    }

    if (!hasPath) {
      this.players.forEach(function (p) {
        var isHome = p.side === "home", hasBall = p.id === self.ball.ownerId;
        var renderX = self.flipHorizontal ? self.width - p.x : p.x;
        var isKeeper = p.role === "GK";
        var teamColor = isHome ? self.teamColors.home : self.teamColors.away;
        var teamTrimColor = isHome ? self.teamTrimColors.home : self.teamTrimColors.away;
        var numberColor = isHome ? self.teamNumberColors.home : self.teamNumberColors.away;
        var keeperColor = isHome ? self.keeperColors.home : self.keeperColors.away;
        if (hasBall) {
          ctx.beginPath(); ctx.arc(renderX, p.y, tokenRadius + 8, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(250,204,21,.18)"; ctx.fill();
          ctx.beginPath(); ctx.arc(renderX, p.y, tokenRadius + 5, 0, Math.PI * 2);
          ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,226,116,.88)"; ctx.stroke();
        }
        if (self.selectedPlayerId === p.id) {
          ctx.beginPath(); ctx.arc(renderX, p.y, tokenRadius + 5, 0, Math.PI * 2);
          ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff2a8"; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(renderX, p.y, tokenRadius + 1, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(8,26,28,.38)"; ctx.fill();
        ctx.beginPath(); ctx.arc(renderX, p.y, tokenRadius, 0, Math.PI * 2);
        ctx.fillStyle = isKeeper ? keeperColor : teamColor; ctx.fill();
        ctx.lineWidth = hasBall ? 2.8 : 2;
        ctx.strokeStyle = hasBall ? "#ffe082" : teamTrimColor; ctx.stroke();
        ctx.beginPath(); ctx.arc(renderX, p.y, tokenRadius - 2.6, 0, Math.PI * 2);
        ctx.lineWidth = 1;
        ctx.strokeStyle = isKeeper ? "rgba(28,76,46,.72)" : "rgba(8,28,48,.38)";
        ctx.stroke();
        ctx.fillStyle = isKeeper ? "#163a2b" : numberColor;
        ctx.font = "bold " + Math.max(8, Math.round(tokenRadius * 0.72)) + "px Arial";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(String(p.number || "•"), renderX, p.y + 0.2);
      });
      return;
    }

    try { ctx.lineCap = "round"; ctx.lineJoin = "round"; } catch (e) { /* plain doubles */ }

    ordered.forEach(function (p) {
      var isHome = p.side === "home", hasBall = p.id === self.ball.ownerId;
      var renderX = self.flipHorizontal ? self.width - p.x : p.x;
      var feetY = p.y;
      var isKeeper = p.role === "GK";
      var teamColor = isHome ? self.teamColors.home : self.teamColors.away;
      var teamTrimColor = isHome ? self.teamTrimColors.home : self.teamTrimColors.away;
      var numberColor = isHome ? self.teamNumberColors.home : self.teamNumberColors.away;
      var keeperColor = isHome ? self.keeperColors.home : self.keeperColors.away;
      var jerseyColor = isKeeper ? keeperColor : teamColor;
      var shortsColor = teamTrimColor;
      var sockColor = isKeeper ? teamTrimColor : teamColor;
      var numColor = isKeeper ? "#163a2b" : numberColor;

      // Broadcast depth: far-touchline players are slightly smaller, near ones
      // slightly larger. Feet always stay on the logical (x, y) point.
      var depthT = clamp((p.y - self.padY) / Math.max(1, self.pitchHeight), 0, 1);
      var baseH = clamp(self.pitchHeight * 0.082, 28, 50);
      var H = baseH * (0.86 + 0.26 * depthT);
      if (isKeeper) H *= 1.03;

      // Visual-only gait state. Simulation coordinates are never written here:
      // phase advances with distance travelled, facing smooths toward travel.
      var anim = p._tfFigure;
      if (!anim || typeof anim.phase !== "number") {
        anim = p._tfFigure = {
          phase: 0, amp: 0,
          faceX: isHome ? 1 : -1, faceY: 0,
          x: p.x, y: p.y
        };
      }
      var dx = p.x - anim.x, dy = p.y - anim.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      var teleported = !(dist >= 0) || dist > 90;
      if (teleported) {
        anim.phase = 0; anim.amp = 0; dist = 0;
      } else if (dist > 0.001) {
        var tx = dx / dist, ty = dy / dist;
        anim.faceX += (tx - anim.faceX) * 0.35;
        anim.faceY += (ty - anim.faceY) * 0.35;
        var fl = Math.sqrt(anim.faceX * anim.faceX + anim.faceY * anim.faceY);
        if (fl > 0.001) { anim.faceX /= fl; anim.faceY /= fl; }
        anim.phase += dist * (5.7 / Math.max(12, H));
      }
      anim.x = p.x; anim.y = p.y;
      var ampTarget = teleported ? 0 : (dist > 0.05 ? 1 : 0);
      anim.amp += (ampTarget - anim.amp) * 0.18;
      if (!isFinite(anim.phase)) anim.phase = 0;
      if (!isFinite(anim.amp)) anim.amp = 0;
      if (!isFinite(anim.faceX) || !isFinite(anim.faceY)) {
        anim.faceX = isHome ? 1 : -1; anim.faceY = 0;
      }
      var amp = clamp(anim.amp, 0, 1);

      var renderFx = self.flipHorizontal ? -anim.faceX : anim.faceX;
      var toeSign = renderFx >= 0 ? 1 : -1;
      var skin = skinTones[(Math.abs(Number(p.number) || 0) * 7 +
        String(p.id || "").length * 3 + (isHome ? 0 : 2)) % skinTones.length];
      var hair = hairTones[(Math.abs(Number(p.number) || 0) * 5 +
        (isHome ? 1 : 3)) % hairTones.length];

      var phase = anim.phase;
      var swingL = Math.sin(phase), swingR = -swingL;
      var bobY = -Math.abs(Math.sin(phase)) * H * 0.018 * amp;
      var leanX = renderFx * H * 0.055 * amp;
      var hipY = feetY - H * 0.47;
      var hipCX = renderX + leanX * 0.35;
      var shoulderY = feetY - H * 0.80 + bobY;
      var shoulderCX = renderX + leanX;
      var torsoHalfTop = H * 0.155, torsoHalfBottom = H * 0.125;
      var headR = H * 0.068;
      var headX = shoulderCX + renderFx * H * 0.02;
      var headY = shoulderY - H * 0.085;

      function limbPoints(sideSign, swing, liftKind) {
        var lift = liftKind === "L"
          ? Math.max(0, Math.cos(phase)) * H * 0.075 * amp
          : Math.max(0, -Math.cos(phase)) * H * 0.075 * amp;
        var strideAmp = H * 0.17 * (0.30 + 0.70 * Math.abs(renderFx)) * amp;
        var spread = (isKeeper && amp < 0.3 ? H * 0.105 : H * 0.07) * (1 - amp * 0.35);
        var hipX = hipCX + sideSign * H * 0.065;
        var ankleX = renderX + sideSign * spread + swing * strideAmp;
        var ankleY = feetY - H * 0.045 - lift;
        var kneeX = (hipX + ankleX) / 2 + renderFx * H * 0.045 * (0.4 + 0.6 * (lift / Math.max(1, H * 0.075)));
        var kneeY = (hipY + ankleY) / 2 - H * 0.012;
        if (isKeeper && amp < 0.3) {
          kneeX += renderFx * H * 0.03;
          kneeY += H * 0.015;
        }
        var toeX = ankleX + toeSign * H * 0.075;
        var toeY = ankleY + H * 0.035;
        return { hipX: hipX, hipY: hipY, kneeX: kneeX, kneeY: kneeY,
          ankleX: ankleX, ankleY: ankleY, toeX: toeX, toeY: toeY };
      }

      function drawLeg(leg, sockCol) {
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(leg.hipX, leg.hipY); ctx.lineTo(leg.kneeX, leg.kneeY);
        ctx.strokeStyle = skin; ctx.lineWidth = Math.max(2, H * 0.105); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(leg.kneeX, leg.kneeY); ctx.lineTo(leg.ankleX, leg.ankleY);
        ctx.strokeStyle = sockCol; ctx.lineWidth = Math.max(2, H * 0.085); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(leg.ankleX, leg.ankleY); ctx.lineTo(leg.toeX, leg.toeY);
        ctx.strokeStyle = "#14181d"; ctx.lineWidth = Math.max(2, H * 0.09); ctx.stroke();
      }

      function drawArm(sideSign, swing) {
        var shX = shoulderCX + sideSign * torsoHalfTop * 0.92;
        var shY = shoulderY + H * 0.02;
        var handSwing = -swing * H * 0.10 * amp * (0.30 + 0.70 * Math.abs(renderFx));
        var wide = isKeeper && amp < 0.3 ? H * 0.065 : H * 0.02;
        var elX = shX + sideSign * H * 0.035 + handSwing * 0.4 + renderFx * H * 0.025;
        var elY = shY + H * 0.13;
        var haX = shX + sideSign * wide + handSwing;
        var haY = shY + H * 0.24 - Math.abs(swing) * H * 0.035 * amp;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(shX, shY); ctx.lineTo(elX, elY);
        ctx.strokeStyle = jerseyColor; ctx.lineWidth = Math.max(2, H * 0.11); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(elX, elY); ctx.lineTo(haX, haY);
        ctx.strokeStyle = skin; ctx.lineWidth = Math.max(2, H * 0.08); ctx.stroke();
      }

      var legL = limbPoints(-1, swingL, "L");
      var legR = limbPoints(1, swingR, "R");
      var farLeg = renderFx >= 0 ? legL : legR;
      var nearLeg = renderFx >= 0 ? legR : legL;
      var farSwing = renderFx >= 0 ? swingL : swingR;
      var nearSwing = renderFx >= 0 ? swingR : swingL;

      // Contact shadow and carrier/selection rings stay on the ground plane.
      ctx.beginPath();
      if (hasEllipse) ctx.ellipse(renderX, feetY + H * 0.012, H * 0.21, H * 0.052, 0, 0, Math.PI * 2);
      else ctx.arc(renderX, feetY + H * 0.012, H * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(8,26,16,.32)"; ctx.fill();
      if (hasBall) {
        groundRing(renderX, feetY, H * 0.36, H * 0.12);
        ctx.fillStyle = "rgba(250,204,21,.18)"; ctx.fill();
        groundRing(renderX, feetY, H * 0.33, H * 0.105);
        ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,226,116,.95)"; ctx.stroke();
      }
      if (self.selectedPlayerId === p.id) {
        groundRing(renderX, feetY, H * 0.30, H * 0.095);
        ctx.lineWidth = 2.5; ctx.strokeStyle = "#fff2a8"; ctx.stroke();
      }

      drawArm(renderFx >= 0 ? -1 : 1, farSwing);
      drawLeg(farLeg, sockColor);

      // Shorts (mid-thigh) over the top of both thighs.
      ctx.beginPath();
      ctx.moveTo(hipCX - torsoHalfBottom * 1.08, hipY - H * 0.015);
      ctx.lineTo(hipCX + torsoHalfBottom * 1.08, hipY - H * 0.015);
      ctx.lineTo(hipCX + torsoHalfBottom * 1.02, hipY + H * 0.105);
      ctx.lineTo(hipCX - torsoHalfBottom * 1.02, hipY + H * 0.105);
      ctx.closePath();
      ctx.fillStyle = shortsColor; ctx.fill();
      ctx.lineWidth = Math.max(1, H * 0.022);
      ctx.strokeStyle = "rgba(8,28,48,.38)"; ctx.stroke();

      // Torso: jersey trapezoid, trim chest band and side stripe.
      ctx.beginPath();
      ctx.moveTo(shoulderCX - torsoHalfTop, shoulderY);
      ctx.lineTo(shoulderCX + torsoHalfTop, shoulderY);
      ctx.lineTo(hipCX + torsoHalfBottom, hipY + H * 0.01);
      ctx.lineTo(hipCX - torsoHalfBottom, hipY + H * 0.01);
      ctx.closePath();
      ctx.fillStyle = jerseyColor; ctx.fill();
      ctx.lineWidth = Math.max(1, H * 0.022);
      ctx.strokeStyle = "rgba(8,28,48,.35)"; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(shoulderCX - torsoHalfTop * 0.96, shoulderY + H * 0.045);
      ctx.lineTo(shoulderCX + torsoHalfTop * 0.96, shoulderY + H * 0.045);
      ctx.strokeStyle = teamTrimColor; ctx.lineWidth = Math.max(1.2, H * 0.04); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(shoulderCX + toeSign * torsoHalfTop * 0.88, shoulderY + H * 0.03);
      ctx.lineTo(hipCX + toeSign * torsoHalfBottom * 0.88, hipY);
      ctx.strokeStyle = teamTrimColor; ctx.lineWidth = Math.max(1.2, H * 0.035); ctx.stroke();

      drawLeg(nearLeg, sockColor);
      // Redraw shorts front edge so the near thigh does not paint over the kit.
      ctx.beginPath();
      ctx.moveTo(hipCX - torsoHalfBottom * 1.08, hipY + H * 0.055);
      ctx.lineTo(hipCX + torsoHalfBottom * 1.08, hipY + H * 0.055);
      ctx.lineTo(hipCX + torsoHalfBottom * 1.02, hipY + H * 0.105);
      ctx.lineTo(hipCX - torsoHalfBottom * 1.02, hipY + H * 0.105);
      ctx.closePath();
      ctx.fillStyle = shortsColor; ctx.fill();

      // Neck and head with hair cap.
      ctx.fillStyle = skin;
      ctx.fillRect(headX - headR * 0.45, headY + headR * 0.55, headR * 0.9, H * 0.05);
      ctx.beginPath(); ctx.arc(headX, headY, headR, 0, Math.PI * 2);
      ctx.fillStyle = skin; ctx.fill();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(8,28,48,.25)"; ctx.stroke();
      ctx.beginPath();
      ctx.arc(headX, headY - headR * 0.14, headR * 1.04, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fillStyle = hair; ctx.fill();

      drawArm(renderFx >= 0 ? 1 : -1, nearSwing);

      ctx.fillStyle = numColor;
      ctx.font = "bold " + Math.max(7, Math.round(H * 0.21)) + "px Arial";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(p.number || "•"), shoulderCX, (shoulderY + hipY) / 2 + H * 0.015);

      // Broadcast name tag for the selected player and current ball carrier.
      if (hasBall || self.selectedPlayerId === p.id) {
        var nameLabel = String(p.name || "").trim();
        if (nameLabel.length > 17) nameLabel = nameLabel.slice(0, 16) + "…";
        if (nameLabel) {
          var labelWidth = clamp(nameLabel.length * 5.7 + 12, 42, 116);
          var labelX = clamp(renderX - labelWidth / 2, self.padX + 2,
            self.padX + self.pitchWidth - labelWidth - 2);
          var labelY = clamp(feetY - H - 19, self.padY + 2,
            self.padY + self.pitchHeight - 17);
          ctx.fillStyle = "rgba(5,16,27,.88)";
          ctx.fillRect(labelX, labelY, labelWidth, 15);
          ctx.strokeStyle = hasBall ? "#f6d46e" : "rgba(225,241,250,.72)";
          ctx.lineWidth = 1;
          ctx.strokeRect(labelX, labelY, labelWidth, 15);
          ctx.fillStyle = "#f7fbff";
          ctx.font = "bold 8px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(nameLabel, labelX + labelWidth / 2, labelY + 7.5);
        }
      }
    });
  };

  MatchEngine.prototype.drawBall = function (ctx) {
    var zLift = this.ball.z || 0;
    var renderX = this.flipHorizontal ? this.width - this.ball.x : this.ball.x;
    if (zLift > 0.5) {
      ctx.beginPath();
      ctx.arc(renderX, this.ball.y + 4, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fill();
    }

    var radius = 6.5 + Math.min(3.5, zLift * 0.2);
    ctx.beginPath();
    ctx.arc(renderX, this.ball.y - zLift, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();
  };

  MatchEngine.prototype.draw = function () {
    if (!this.canvas) return;
    var ctx = this.canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, this.width, this.height);
    var pitchKey = [
      this.width, this.height, this.padX, this.padY,
      this.pitchWidth, this.pitchHeight, this.goalHalfHeight
    ].join(":");
    var cache = this._tfPitchCache;
    if (!cache || cache.key !== pitchKey) {
      var cachedCanvas = null, cachedContext = null;
      try {
        var ownerDocument = ctx.canvas && ctx.canvas.ownerDocument;
        if (ownerDocument && typeof ownerDocument.createElement === "function") {
          cachedCanvas = ownerDocument.createElement("canvas");
        } else if (typeof OffscreenCanvas !== "undefined") {
          cachedCanvas = new OffscreenCanvas(
            Math.max(1, Math.ceil(this.width)), Math.max(1, Math.ceil(this.height))
          );
        }
        if (cachedCanvas) {
          cachedCanvas.width = Math.max(1, Math.ceil(this.width));
          cachedCanvas.height = Math.max(1, Math.ceil(this.height));
          cachedContext = cachedCanvas.getContext("2d");
        }
        if (cachedContext) {
          this.drawPitch(cachedContext);
          cache = { key: pitchKey, canvas: cachedCanvas };
          this._tfPitchCache = cache;
        } else {
          cache = null;
          this._tfPitchCache = null;
        }
      } catch (cacheError) {
        cache = null;
        this._tfPitchCache = null;
      }
    }
    if (cache) {
      try {
        ctx.drawImage(cache.canvas, 0, 0, this.width, this.height);
      } catch (drawCacheError) {
        this._tfPitchCache = null;
        this.drawPitch(ctx);
      }
    } else {
      this.drawPitch(ctx);
    }

    this.drawPlayers(ctx);
    this.drawBall(ctx);

    if (this.onAfterDraw) this.onAfterDraw(ctx);
  };


  // ---------------------------------------------------------------------------
  // Intelligent match AI 0.3: attribute-aware decisions, positional support,
  // coordinated pressing, safe forward runs and context-aware finishing.
  // Kept as prototype overrides so older callers retain the same public API.
  // ---------------------------------------------------------------------------
  function tfSkill(value, fallback) {
    var hasValue = value !== null && value !== undefined && value !== "";
    var score = hasValue ? Number(value) : Number(fallback);
    if (!isFinite(score)) score = Number(fallback);
    if (!isFinite(score)) score = 70;
    if (score >= 0 && score <= 20) score *= 5;
    return clamp(Math.round(score), 25, 100);
  }

  function tfOpposite(side) {
    return side === "home" ? "away" : "home";
  }

  var tfOriginalCreateTeams = MatchEngine.prototype.createTeams;
  MatchEngine.prototype.createTeams = function (customHome, customAway) {
    tfOriginalCreateTeams.call(this, customHome, customAway);
    var self = this;
    var sideIndexes = { home: 0, away: 0 };
    this.players.forEach(function (player) {
      var sideList = player.side === "home" ? customHome : customAway;
      var sideIndex = sideIndexes[player.side] || 0;
      sideIndexes[player.side] = sideIndex + 1;
      var fallbackFormation = FORMATIONS[self.tactics[player.side].formation] || FORMATIONS["4-4-2"];
      var template = Array.isArray(sideList) && sideList.length === 11
        ? (sideList[sideIndex] || {})
        : (fallbackFormation[sideIndex] || {});
      player.rating = tfSkill(player.rating, 76);
      player.pace = tfSkill(template.pace !== undefined && template.pace !== null ? template.pace : template.speed, player.pace !== undefined && player.pace !== null ? player.pace : player.rating);
      player.passing = tfSkill(template.passing !== undefined && template.passing !== null ? template.passing : template.pass, player.passing !== undefined && player.passing !== null ? player.passing : player.rating);
      player.shooting = tfSkill(template.shooting !== undefined && template.shooting !== null ? template.shooting : template.shot, player.shooting !== undefined && player.shooting !== null ? player.shooting : player.rating);
      player.gkSkill = tfSkill(template.gk !== undefined && template.gk !== null ? template.gk : template.reflexes, player.gkSkill !== undefined && player.gkSkill !== null ? player.gkSkill : player.rating);
      player.vision = tfSkill(template.vision, player.passing);
      player.decisions = tfSkill(template.decisions, player.rating);
      player.technique = tfSkill(template.technique, player.rating);
      player.dribbling = tfSkill(template.dribbling, player.technique);
      player.acceleration = tfSkill(template.acceleration, player.pace);
      player.agility = tfSkill(template.agility, player.dribbling);
      player.balance = tfSkill(template.balance, player.dribbling);
      player.flair = tfSkill(template.flair, player.technique);
      player.anticipation = tfSkill(template.anticipation, player.positioning);
      player.tackling = tfSkill(template.tackling, player.rating);
      player.positioning = tfSkill(template.positioning, player.rating);
      player.offBall = tfSkill(template.offBall, player.positioning);
      player.dribbleCooldownUntil = 0;
      player.dribbleBurstUntil = 0;
      player.dribbleTargetX = player.x;
      player.dribbleTargetY = player.y;
      player.dribbleMovesAttempted = 0;
      player.dribbleMovesCompleted = 0;
      player.dribblesFaced = 0;
      player.firstTouch = tfSkill(template.firstTouch, player.technique);
      player.composure = tfSkill(template.composure, player.rating);
      player.stamina = tfSkill(template.stamina, 75);
      player.workRate = tfSkill(template.workRate, 70);
      player.strength = tfSkill(template.strength, player.rating);
      player.longShots = tfSkill(template.longShots, player.shooting);
      player.playerId = template.playerId === undefined || template.playerId === null
        ? null : String(template.playerId);
      player.slot = String(template.slot || template.name || player.role || "CM");
      player.tacticalRole = String(template.tacticalRole || "");
      player.speed = player.role === "GK"
        ? 112 + (player.gkSkill - 75) * 0.65
        : (142 + (player.pace - 75) * 0.95) * (isAttackerRole(player.role) ? 1.08 : 1.0);
    });
  };

  var tfOriginalSubstitutePlayer = MatchEngine.prototype.substitutePlayer;
  MatchEngine.prototype.substitutePlayer = function (side, outgoingId, incoming) {
    var outgoing = this.players.find(function (player) {
      return player.side === side && player.id === outgoingId;
    });
    var oldProfile = outgoing ? Object.assign({}, outgoing) : null;
    var result = tfOriginalSubstitutePlayer.call(this, side, outgoingId, incoming);
    if (!result || !oldProfile) return result;
    var replacement = this.players.find(function (player) {
      return player.side === side && player.id !== outgoingId &&
        player.number === Number(incoming.number || oldProfile.number);
    });
    if (!replacement) return result;
    replacement.playerId = incoming.playerId === undefined || incoming.playerId === null
      ? (oldProfile.playerId || null) : String(incoming.playerId);
    replacement.slot = String(incoming.slot || oldProfile.slot || "");
    replacement.tacticalRole = String(incoming.tacticalRole || oldProfile.tacticalRole || "");
    replacement.vision = tfSkill(incoming.vision, oldProfile.vision);
    replacement.decisions = tfSkill(incoming.decisions, oldProfile.decisions);
    replacement.technique = tfSkill(incoming.technique, oldProfile.technique);
    replacement.dribbling = tfSkill(incoming.dribbling, oldProfile.dribbling);
    replacement.acceleration = tfSkill(incoming.acceleration, oldProfile.acceleration);
    replacement.agility = tfSkill(incoming.agility, oldProfile.agility);
    replacement.balance = tfSkill(incoming.balance, oldProfile.balance);
    replacement.flair = tfSkill(incoming.flair, oldProfile.flair);
    replacement.anticipation = tfSkill(incoming.anticipation, oldProfile.anticipation);
    replacement.dribbleCooldownUntil = 0;
    replacement.dribbleBurstUntil = 0;
    replacement.dribbleTargetX = replacement.x;
    replacement.dribbleTargetY = replacement.y;
    replacement.dribbleMovesAttempted = 0;
    replacement.dribbleMovesCompleted = 0;
    replacement.dribblesFaced = 0;
    replacement.tackling = tfSkill(incoming.tackling, oldProfile.tackling);
    replacement.positioning = tfSkill(incoming.positioning, oldProfile.positioning);
    replacement.offBall = tfSkill(incoming.offBall, oldProfile.offBall);
    replacement.firstTouch = tfSkill(incoming.firstTouch, oldProfile.firstTouch);
    replacement.composure = tfSkill(incoming.composure, oldProfile.composure);
    replacement.stamina = tfSkill(incoming.stamina, oldProfile.stamina);
    replacement.workRate = tfSkill(incoming.workRate, oldProfile.workRate);
    replacement.strength = tfSkill(incoming.strength, oldProfile.strength);
    replacement.longShots = tfSkill(incoming.longShots, oldProfile.longShots);
    replacement.crossing = tfSkill(incoming.crossing, oldProfile.crossing || oldProfile.passing);
    replacement.heading = tfSkill(incoming.heading, oldProfile.heading || oldProfile.rating);
    replacement.jumping = tfSkill(incoming.jumping, oldProfile.jumping || oldProfile.rating);
    replacement.preferredFoot = String(incoming.preferredFoot || incoming.foot ||
      oldProfile.preferredFoot || "right").toLowerCase();
    replacement.pace = tfSkill(incoming.pace || incoming.speed, oldProfile.pace);
    replacement.passing = tfSkill(incoming.passing || incoming.pass, oldProfile.passing);
    replacement.shooting = tfSkill(incoming.shooting || incoming.shot, oldProfile.shooting);
    replacement.gkSkill = tfSkill(incoming.gk || incoming.reflexes, oldProfile.gkSkill);
    replacement.speed = replacement.role === "GK"
      ? 112 + (replacement.gkSkill - 75) * 0.65
      : (142 + (replacement.pace - 75) * 0.95) * (isAttackerRole(replacement.role) ? 1.08 : 1.0);
    return result;
  };

  var tfOriginalGetProfile = MatchEngine.prototype.getProfile;
  MatchEngine.prototype.getProfile = function (side) {
    var profile = tfOriginalGetProfile.call(this, side);
    var tactics = this.tactics[side] || {};
    var instructions = tactics.instructions || {};
    var shape = instructions.shape || {};
    var defence = instructions.defence || {};
    var attack = instructions.attack || {};
    var press = defence.press || "medium";
    profile.pressPlayers = press === "veryHigh" ? 3 : (press === "high" ? 2 : (press === "medium" ? 2 : 1));
    if (tactics.mentality === "attacking") profile.pressPlayers = Math.min(3, profile.pressPlayers + 1);
    profile.defensiveCompactness = defence.block === "high" ? 0.48 :
      (defence.block === "low" ? 0.18 : 0.32);
    if (shape.width === "wide") profile.widthFactor = 1.16;
    else if (shape.width === "narrow") profile.widthFactor = 0.82;
    else profile.widthFactor = 1;
    profile.riskTolerance = clamp(
      0.42 + ((profile.forwardBias || 1) - 1) * 0.28 +
      (shape.creativity === "expressive" ? 0.12 : 0) -
      (shape.creativity === "disciplined" ? 0.08 : 0),
      0.25, 0.85
    );
    profile.defensiveLineStyle = defence.line === "high" ? "high" :
      ((defence.line === "deep" || defence.line === "low") ? "deep" : "standard");
    profile.lineHeight = profile.defensiveLineStyle === "high" ? 0.72 :
      (profile.defensiveLineStyle === "deep" ? 0.30 : 0.50);
    profile.overlap = attack.overlap || "none";
    return profile;
  };

  // A real defensive line moves as a unit relative to the ball, rather than
  // applying one fixed positional nudge regardless of where the attack is.
  MatchEngine.prototype.getDefensiveLineTarget = function (side) {
    if (side !== "home" && side !== "away") return null;
    var profile = this.getProfile(side);
    var ballNormX = clamp((this.ball.x - this.padX) / this.pitchWidth, 0, 1);
    var ownGoalProgress = side === "home" ? ballNormX : 1 - ballNormX;
    var style = profile.defensiveLineStyle || "standard";
    var depth;
    if (style === "high") {
      depth = clamp(0.38 + (ownGoalProgress - 0.5) * 0.18, 0.27, 0.47);
    } else if (style === "deep") {
      depth = clamp(0.19 + (ownGoalProgress - 0.5) * 0.10, 0.14, 0.24);
    } else {
      depth = clamp(0.285 + (ownGoalProgress - 0.5) * 0.15, 0.20, 0.37);
    }
    var defenders = this.players.filter(function (player) {
      return player.side === side &&
        (player.role === "CB" || player.role === "LB" || player.role === "RB");
    });
    var baseDepth = defenders.length
      ? defenders.reduce(function (total, player) {
          return total + (side === "home" ? player.baseNormX : 1 - player.baseNormX);
        }, 0) / defenders.length
      : 0.21;
    var normX = side === "home" ? depth : 1 - depth;
    return {
      side: side,
      style: style,
      progress: ownGoalProgress,
      depth: depth,
      baseDepth: baseDepth,
      normX: normX,
      worldX: this.padX + normX * this.pitchWidth
    };
  };
  MatchEngine.prototype.defensiveLineAIversion = "0.1.0-ball-relative-backline";
  MatchEngine.prototype.passTargetingAIversion = "0.1.0-predictive-recipient-and-lane";


  function tfDefaultRoleForSlot(slot) {
    var defaults = {GK:"Sweeper Keeper (Support)",LB:"Wing-Back (Support)",RB:"Wing-Back (Support)",LWB:"Wing-Back (Attack)",RWB:"Wing-Back (Support)",LCB:"Ball-Playing Defender",CB:"Central Defender",RCB:"Central Defender",DM:"Anchor",DM1:"Deep-Lying Playmaker",DM2:"Defensive Midfielder (Defend)",CDM:"Anchor",LCM:"Box-to-Box Midfielder",RCM:"Advanced Playmaker",CM:"Central Midfielder",CAM:"Attacking Midfielder",LM:"Winger (Support)",RM:"Winger (Attack)",LW:"Inside Forward",RW:"Winger (Attack)",LAM:"Inside Forward",RAM:"Attacking Midfielder",ST:"Advanced Forward",ST1:"Advanced Forward",ST2:"Target Forward",LST:"Advanced Forward",RST:"Target Forward"};
    return defaults[slot] || "Central Midfielder";
  }
  var tfOriginalSetTeamTactic = MatchEngine.prototype.setTeamTactic;
  MatchEngine.prototype.setTeamTactic = function (side,cfg) {
    tfOriginalSetTeamTactic.call(this,side,cfg);
    if(!cfg||!cfg.formation||!FORMATIONS[cfg.formation]||!this.tactics[side])return;
    var templates=FORMATIONS[this.tactics[side].formation];
    this.players.filter(function(p){return p.side===side;}).forEach(function(player,index){
      var template=templates[index]; if(!template)return;
      var nextSlot=String(template.name||template.role||player.role||"CM");
      if(player.slot!==nextSlot){player.slot=nextSlot;player.tacticalRole=tfDefaultRoleForSlot(nextSlot);}
    });
  };
  MatchEngine.prototype.getOffsideLine = function (attackingSide) {
    var defenders = this.players.filter(function (player) {
      return player.side !== attackingSide;
    });
    if (defenders.length < 2) return this.getGoalCenter(attackingSide).x;
    defenders.sort(function (a, b) {
      return attackingSide === "home" ? b.x - a.x : a.x - b.x;
    });
    return defenders[1].x;
  };

  MatchEngine.prototype.isOffsidePosition = function (receiver, passer, attackingSide) {
    if (!receiver || !passer || receiver.side !== attackingSide) return false;
    var direction = attackingSide === "home" ? 1 : -1;
    var halfway = this.width / 2;
    var inOpponentHalf = direction * (receiver.x - halfway) > 0;
    if (!inOpponentHalf) return false;
    var aheadOfBall = direction * (receiver.x - passer.x) > 8;
    if (!aheadOfBall) return false;
    var line = this.getOffsideLine(attackingSide);
    return direction * (receiver.x - line) > 6;
  };

  // Predict where a moving player can realistically be when a pass arrives.
  // Use measured movement first, then blend a little toward the current tactical target.
  MatchEngine.prototype.predictPlayerPosition = function (player, secondsAhead) {
    if (!player) return null;
    var x = Number(player.x);
    var y = Number(player.y);
    if (!isFinite(x)) x = this.width / 2;
    if (!isFinite(y)) y = this.height / 2;
    var seconds = clamp(Number(secondsAhead) || 0, 0, 0.68);
    if (seconds <= 0) return { x: x, y: y };

    var playerProfile = this.getProfile(player.side);
    var speedMultiplier = playerProfile && Number(playerProfile.speedMult);
    if (!isFinite(speedMultiplier)) speedMultiplier = 1;
    var maxSpeed = clamp((Number(player.speed) || 140) * speedMultiplier, 55, 225);

    var velocityX = Number(player._tfMoveVx);
    var velocityY = Number(player._tfMoveVy);
    if (!isFinite(velocityX)) velocityX = 0;
    if (!isFinite(velocityY)) velocityY = 0;

    var targetX = Number(player.targetX);
    var targetY = Number(player.targetY);
    var hasTarget = isFinite(targetX) && isFinite(targetY);
    var targetDx = hasTarget ? targetX - x : 0;
    var targetDy = hasTarget ? targetY - y : 0;
    var targetDistance = Math.hypot(targetDx, targetDy);
    var desiredX = targetDistance > 2 ? targetDx / targetDistance * maxSpeed : 0;
    var desiredY = targetDistance > 2 ? targetDy / targetDistance * maxSpeed : 0;
    var observedSpeed = Math.hypot(velocityX, velocityY);

    if (observedSpeed < maxSpeed * 0.10) {
      velocityX = desiredX;
      velocityY = desiredY;
    } else if (targetDistance > 8) {
      velocityX = velocityX * 0.82 + desiredX * 0.18;
      velocityY = velocityY * 0.82 + desiredY * 0.18;
    }

    var velocityLength = Math.hypot(velocityX, velocityY);
    var velocityLimit = maxSpeed * 1.08;
    if (velocityLength > velocityLimit) {
      velocityX = velocityX / velocityLength * velocityLimit;
      velocityY = velocityY / velocityLength * velocityLimit;
    }

    var moveX = velocityX * seconds * 0.92;
    var moveY = velocityY * seconds * 0.92;
    var moveLength = Math.hypot(moveX, moveY);
    var maxMove = maxSpeed * seconds * 0.94;
    if (moveLength > maxMove && moveLength > 0) {
      moveX *= maxMove / moveLength;
      moveY *= maxMove / moveLength;
      moveLength = maxMove;
    }

    // Do not predict a player far beyond the tactical destination already assigned.
    var movingTowardTarget = targetDistance > 2 &&
      velocityX * targetDx + velocityY * targetDy > 0;
    if (movingTowardTarget && moveLength > targetDistance + 8) {
      var targetLimitedMove = targetDistance + 8;
      moveX *= targetLimitedMove / moveLength;
      moveY *= targetLimitedMove / moveLength;
    }

    return {
      x: clamp(x + moveX, this.padX + 18, this.padX + this.pitchWidth - 18),
      y: clamp(y + moveY, this.padY + 18, this.padY + this.pitchHeight - 18)
    };
  };

  // Check the pass corridor over time, not against a frozen snapshot of defenders.
  MatchEngine.prototype.hasClearPassLane = function (from, to, ownerSide, flightDuration) {
    if (!from || !to) return false;
    var opponents = this.players.filter(function (player) {
      return player.side !== ownerSide && player.role !== "GK";
    });
    var duration = clamp(Number(flightDuration) || 0.30, 0.12, 0.72);
    var dx = to.x - from.x;
    var dy = to.y - from.y;
    var pathDistance = Math.hypot(dx, dy);
    var samples = clamp(Math.ceil(pathDistance / 24), 6, 32);

    for (var i = 0; i < opponents.length; i += 1) {
      var opponent = opponents[i];
      for (var step = 1; step <= samples; step += 1) {
        // Sample at equal distances along the pass, then invert the ball's ease-out
        // curve to get the matching point in simulated flight time.
        var ballProgress = step / samples;
        var timeFraction = 1 - Math.sqrt(1 - ballProgress);
        var ballX = from.x + dx * ballProgress;
        var ballY = from.y + dy * ballProgress;
        var futureOpponent = this.predictPlayerPosition(opponent, duration * timeFraction);
        if (Math.hypot(futureOpponent.x - ballX, futureOpponent.y - ballY) < 18) {
          return false;
        }
      }
    }
    return true;
  };

  MatchEngine.prototype.getBestPassOption = function (passer) {
    if (!passer) return null;
    var self = this;
    var profile = this.getProfile(passer.side);
    var opponents = this.players.filter(function (player) {
      return player.side !== passer.side && player.role !== "GK";
    });
    var teammates = this.players.filter(function (player) {
      return player.side === passer.side && player.id !== passer.id && player.role !== "GK" &&
        !self.isOffsidePosition(player, passer, passer.side);
    });
    if (!teammates.length) return null;
    var inOwnThird = passer.side === "home"
      ? passer.x < this.padX + this.pitchWidth * 0.32
      : passer.x > this.padX + this.pitchWidth * 0.68;
    var options = teammates.map(function (mate) {
      var origin = {
        x: isFinite(Number(self.ball.x)) ? Number(self.ball.x) : passer.x,
        y: isFinite(Number(self.ball.y)) ? Number(self.ball.y) : passer.y
      };
      var passSpeed = 590 + passer.passing * 1.2;
      var flightTime = clamp(dist(origin, mate) / passSpeed, 0.16, 0.62);
      var projectedMate = self.predictPlayerPosition(mate, flightTime * 0.86);
      flightTime = clamp(dist(origin, projectedMate) / passSpeed, 0.16, 0.62);
      projectedMate = self.predictPlayerPosition(mate, flightTime * 0.88);

      var distance = dist(passer, projectedMate);
      var forwardGain = self.getForwardProgress(passer.side, passer, projectedMate);
      var nearestOpponent = opponents.reduce(function (minimum, opponent) {
        var projectedOpponent = self.predictPlayerPosition(opponent, flightTime * 0.84);
        return Math.min(minimum, dist(projectedOpponent, projectedMate));
      }, 999);
      var laneClear = self.hasClearPassLane(origin, projectedMate, passer.side, flightTime);
      var openSpace = clamp(nearestOpponent - 18, 0, 120);
      var progressive = forwardGain > 0
        ? forwardGain * (0.46 + profile.forwardBias * 0.16)
        : forwardGain * (inOwnThird ? 1.05 : 0.62);
      var safeLane = laneClear ? 42 : -92;
      var distancePenalty = Math.max(0, distance - self.pitchWidth * 0.30) *
        (0.20 + (100 - passer.vision) * 0.002);
      var pressurePenalty = nearestOpponent < 27 ? (27 - nearestOpponent) * 1.55 : 0;
      var receiverMovement = Math.max(0, self.getForwardProgress(
        passer.side, mate, projectedMate
      )) * (mate.offBall / 100) * 0.18;
      var receiverQuality = (mate.firstTouch + mate.decisions + mate.offBall) / 300;
      var backPassPenalty = forwardGain < -12 ? (inOwnThird ? -62 : -28) : 0;
      var roleBonus = isAttackerRole(mate.role) && forwardGain > 20 ? 13 : 0;
      var decisionBonus = ((passer.vision + passer.decisions + passer.passing) / 300) * 15;
      var plan = self._tfAttackPattern && self._tfAttackPattern.side === passer.side
        ? self._tfAttackPattern : null;
      var passerProgress = passer.side === "home"
        ? (passer.x - self.padX) / self.pitchWidth
        : (self.padX + self.pitchWidth - passer.x) / self.pitchWidth;
      var passerWide = ["LW", "RW", "LM", "RM", "LB", "RB", "LWB", "RWB"].indexOf(passer.role) >= 0 ||
        Math.abs(passer.y - self.height / 2) > self.pitchHeight * 0.25;
      var centralReceiver = ["ST", "CAM", "LAM", "RAM", "CM", "CDM"].indexOf(mate.role) >= 0 ||
        Math.abs(projectedMate.y - self.height / 2) < self.pitchHeight * 0.23;
      var passVariantBonus = 0;
      var mateMovesForward = self.getForwardProgress(
        passer.side, mate, { x: mate.targetX, y: mate.targetY }
      );
      var mateMovesInside = Math.abs(mate.targetY - self.height / 2) <
        Math.abs(mate.y - self.height / 2);
      var mateMovesOutside = Math.abs(mate.targetY - self.height / 2) >
        Math.abs(mate.y - self.height / 2) + 6;
      var mateIsFullBack = ["LB", "RB", "LWB", "RWB"].indexOf(mate.role) >= 0;
      var mateIsWide = ["LW", "RW", "LM", "RM"].indexOf(mate.role) >= 0;
      if (plan && plan.type === "underlapRuns" && mateIsFullBack &&
          mateMovesForward > 8 && mateMovesInside) {
        passVariantBonus += 34;
      }
      if (plan && plan.type === "thirdManCombination" &&
          ["CAM", "CM", "ST", "LAM", "RAM"].indexOf(mate.role) >= 0 &&
          mateMovesForward > 10 && mate.offBall >= 62) {
        passVariantBonus += 29;
      }
      if (plan && plan.type === "diagonalRuns" && mateIsWide &&
          Math.abs(mate.y - passer.y) > self.pitchHeight * 0.22 &&
          mateMovesForward > 8) {
        passVariantBonus += 31;
      }
      if (passerWide && centralReceiver && passerProgress > 0.58 && laneClear) {
        passVariantBonus += passerProgress > 0.76 && forwardGain < self.pitchWidth * 0.08 ? 34 : 18;
      }
      if (plan && plan.type === "switchPlay" &&
          Math.abs(mate.y - passer.y) > self.pitchHeight * 0.34 &&
          ["LW", "RW", "LM", "RM"].indexOf(mate.role) >= 0) {
        passVariantBonus += 26;
      }
      if (plan && plan.type === "falseNineRotation") {
        if (mate.role === "ST" && mateMovesForward < -2) passVariantBonus += 42;
        if (["LW", "RW", "LM", "RM"].indexOf(mate.role) >= 0 &&
            mateMovesForward > 12) passVariantBonus += 34;
      }
      if (plan && plan.type === "overlapCutback" && mateIsFullBack &&
          mateMovesForward > 8 && mateMovesOutside) {
        // An overlap is an outside burst; rewarding an inward move here made
        // the planner prefer the wrong full-back run and hide the pattern.
        passVariantBonus += 48;
      }
      if (plan && plan.type === "wingOverload" && mateIsFullBack &&
          mateMovesForward > 8 && mateMovesOutside) {
        passVariantBonus += 24;
      }
      if (plan && plan.type === "earlyCrossing" && passerWide &&
          passerProgress >= 0.42 &&
          (mate.role === "ST" || isAttackerRole(mate.role)) &&
          Math.abs(mate.y - self.height / 2) < self.pitchHeight * 0.32) {
        passVariantBonus += 34;
      }
      if (plan && plan.type === "wideIsolation" && mateIsWide &&
          mate.offBall >= 58 && nearestOpponent > 30) {
        passVariantBonus += 34;
      }
      if (laneClear && forwardGain > self.pitchWidth * 0.085 &&
          mate.offBall >= 64 && nearestOpponent > 38) {
        passVariantBonus += 18;
      }
      var wallRunBonus = self._tfWallRun &&
        self._tfWallRun.side === passer.side &&
        self._tfWallRun.playerId === mate.id &&
        self.matchSeconds <= self._tfWallRun.expiresAt ? 42 : 0;
      var riskPenalty = distance > self.pitchWidth * 0.42
        ? (1 - profile.riskTolerance) * (distance - self.pitchWidth * 0.42) * 0.20
        : 0;
      var score = progressive + openSpace * 0.46 + safeLane + receiverMovement +
        receiverQuality * 12 + roleBonus + decisionBonus + passVariantBonus +
        wallRunBonus + backPassPenalty - distancePenalty - pressurePenalty -
        riskPenalty + Math.random() * 5;
      return {
        mate: mate,
        targetPoint: projectedMate,
        flightTime: flightTime,
        score: score,
        distance: distance,
        forwardGain: forwardGain,
        openSpace: openSpace,
        laneClear: laneClear
      };
    });
    options.sort(function (a, b) { return b.score - a.score; });
    return options[0] || null;
  };

  MatchEngine.prototype.getShotAngleQuality = function (shooter) {
    if (!shooter) return 0;
    var goal = this.getGoalCenter(shooter.side);
    var horizontalDistance = Math.max(12, Math.abs(goal.x - shooter.x));
    var topAngle = Math.atan2(goal.y - this.goalHalfHeight - shooter.y, horizontalDistance);
    var bottomAngle = Math.atan2(goal.y + this.goalHalfHeight - shooter.y, horizontalDistance);
    var visibleGoalAngle = Math.abs(bottomAngle - topAngle);
    return clamp(visibleGoalAngle / 0.58, 0, 1);
  };

  MatchEngine.prototype.getShotLaneQuality = function (shooter) {
    if (!shooter) return 0;
    var goal = this.getGoalCenter(shooter.side);
    var dx = goal.x - shooter.x;
    var dy = goal.y - shooter.y;
    var lengthSquared = dx * dx + dy * dy || 1;
    var nearestClearance = 999;
    this.players.forEach(function (player) {
      if (player.side === shooter.side || player.role === "GK") return;
      var projection = ((player.x - shooter.x) * dx +
        (player.y - shooter.y) * dy) / lengthSquared;
      if (projection <= 0.06 || projection >= 0.97) return;
      var closestX = shooter.x + projection * dx;
      var closestY = shooter.y + projection * dy;
      nearestClearance = Math.min(nearestClearance,
        Math.hypot(player.x - closestX, player.y - closestY));
    });
    if (nearestClearance === 999) return 1;
    return clamp((nearestClearance - 6) / 58, 0.08, 1);
  };

  MatchEngine.prototype.getShotQuality = function (shooter) {
    if (!shooter) return 0;
    var goal = this.getGoalCenter(shooter.side);
    var nearest = this.players.filter(function (player) {
      return player.side !== shooter.side && player.role !== "GK";
    }).reduce(function (best, player) {
      return Math.min(best, dist(player, shooter));
    }, 999);
    var distanceRatio = dist(shooter, goal) / Math.max(1, this.pitchWidth);
    var distanceQuality = 1 - clamp((distanceRatio - 0.09) / 0.42, 0, 1) * 0.70;
    var angleQuality = this.getShotAngleQuality(shooter);
    var laneQuality = this.getShotLaneQuality(shooter);
    var pressure = clamp((62 - nearest) / 62, 0, 1);
    var skill = shooter.shooting * 0.42 + shooter.composure * 0.20 +
      shooter.technique * 0.11 + shooter.longShots * 0.12 +
      shooter.decisions * 0.15;
    return clamp((skill / 100) * 0.32 + distanceQuality * 0.27 +
      angleQuality * 0.26 + laneQuality * 0.15 - pressure * 0.18, 0.08, 1);
  };

  MatchEngine.prototype.performPass = function (passer) {
    var option = this.getBestPassOption(passer);
    if (!option || !option.mate) {
      this.actionCooldown = Math.max(this.actionCooldown, 0.18);
      return false;
    }
    var target = option.mate;
    var optionTargetPoint = option.targetPoint &&
      isFinite(Number(option.targetPoint.x)) && isFinite(Number(option.targetPoint.y))
      ? option.targetPoint : { x: target.x, y: target.y };
    var passDistance = dist(passer, optionTargetPoint);
    var direction = passer.side === "home" ? 1 : -1;
    var attackPattern = this.getAttackPattern(passer.side, passer);
    var passerProgress = passer.side === "home"
      ? (passer.x - this.padX) / this.pitchWidth
      : (this.padX + this.pitchWidth - passer.x) / this.pitchWidth;
    var wideRoles = ["LW", "RW", "LM", "RM", "LB", "RB", "LWB", "RWB"];
    var centralRoles = ["ST", "CAM", "LAM", "RAM", "CM", "CDM"];
    var sourceWide = wideRoles.indexOf(passer.role) >= 0 ||
      Math.abs(passer.y - this.height / 2) > this.pitchHeight * 0.25;
    var centralTarget = centralRoles.indexOf(target.role) >= 0 ||
      Math.abs(target.y - this.height / 2) < this.pitchHeight * 0.23;
    var activeWallRun = this._tfWallRun &&
      this._tfWallRun.side === passer.side &&
      this.matchSeconds <= this._tfWallRun.expiresAt;
    var wallReturn = activeWallRun && this._tfWallRun.playerId === target.id;
    var passType = "ground";
    var passLabel = "";

    if (wallReturn) {
      passType = "wallReturn";
      passLabel = "Возврат после стенки";
    } else if (attackPattern && attackPattern.type === "falseNineRotation" &&
        passer.role === "ST" &&
        ["LW", "RW", "LM", "RM", "CAM", "LAM", "RAM"].indexOf(target.role) >= 0 &&
        option.forwardGain > this.pitchWidth * 0.035 &&
        option.laneClear && option.openSpace > 24) {
      passType = "thirdMan";
      passLabel = "Сброс ложной девятки";
    } else if (attackPattern && attackPattern.type === "underlapRuns" &&
        sourceWide && ["LB", "RB", "LWB", "RWB"].indexOf(target.role) >= 0 &&
        option.laneClear && option.forwardGain > this.pitchWidth * 0.015 &&
        passDistance < this.pitchWidth * 0.34) {
      passType = "underlap";
      passLabel = "Передача под забегание";
    } else if (attackPattern && attackPattern.type === "thirdManCombination" &&
        centralRoles.indexOf(passer.role) >= 0 &&
        (centralRoles.indexOf(target.role) >= 0 || isAttackerRole(target.role)) &&
        option.forwardGain > this.pitchWidth * 0.04 &&
        option.laneClear && option.openSpace > 28) {
      passType = "thirdMan";
      passLabel = "Передача третьему игроку";
    } else if (attackPattern && attackPattern.type === "diagonalRuns" &&
        centralRoles.indexOf(passer.role) >= 0 &&
        wideRoles.indexOf(target.role) >= 0 &&
        Math.abs(target.y - passer.y) > this.pitchHeight * 0.22 &&
        option.forwardGain > this.pitchWidth * 0.06 && option.laneClear) {
      passType = "diagonal";
      passLabel = "Диагональ за спину";
    } else if (attackPattern && attackPattern.type === "overlapCutback" &&
        sourceWide && ["LB", "RB", "LWB", "RWB"].indexOf(passer.role) >= 0 &&
        passerProgress >= 0.70 && centralTarget && option.laneClear) {
      passType = "cutback";
      passLabel = "Прострел после забегания";
    } else if (attackPattern && attackPattern.type === "earlyCrossing" &&
        sourceWide && passerProgress >= 0.48 && centralTarget &&
        option.laneClear && option.forwardGain > -this.pitchWidth * 0.16) {
      passType = "cross";
      passLabel = "Ранний навес";
    } else if (sourceWide && passerProgress >= 0.75 && centralTarget &&
        option.laneClear && option.forwardGain < this.pitchWidth * 0.08) {
      passType = "cutback";
      passLabel = "Прострел под удар";
    } else if (sourceWide && passerProgress >= 0.58 && centralTarget &&
        option.laneClear && option.forwardGain > -this.pitchWidth * 0.12) {
      passType = "cross";
      passLabel = "Навес";
    } else if (attackPattern && attackPattern.type === "switchPlay" &&
        Math.abs(target.y - passer.y) > this.pitchHeight * 0.34 &&
        passDistance > this.pitchWidth * 0.22) {
      passType = "switch";
      passLabel = "Диагональный перевод";
    } else if (option.forwardGain > this.pitchWidth * 0.075 &&
        option.laneClear && option.openSpace > 34 &&
        target.offBall >= 58) {
      passType = "through";
      passLabel = "Пас вразрез";
    } else if (!activeWallRun && attackPattern &&
        attackPattern.type === "centralCombination" &&
        passDistance < this.pitchWidth * 0.24 &&
        option.forwardGain > this.pitchWidth * 0.015 &&
        centralRoles.indexOf(passer.role) >= 0 &&
        centralTarget && passer.vision + passer.decisions >= 132) {
      passType = "wallPass";
      passLabel = "Стенка";
    }

    if (!passLabel && attackPattern && attackPattern.type === "overlapCutback" &&
        ["LB", "RB", "LWB", "RWB"].indexOf(target.role) >= 0 &&
        option.forwardGain > this.pitchWidth * 0.015) {
      passLabel = "Подключение крайнего защитника";
    }

    var from = { x: this.ball.x, y: this.ball.y };
    var aerialPass = passType === "cross" || passType === "switch" || passType === "diagonal";
    var passSpeed = aerialPass
      ? 520 + passer.passing * 1.15
      : 590 + passer.passing * 1.2;
    var flightBonus = aerialPass ? 0.055 : 0;
    var estimatePoint = optionTargetPoint || { x: target.x, y: target.y };
    var estimatedFlightTime = clamp(dist(from, estimatePoint) / passSpeed + flightBonus, 0.16, 0.62);
    var predictionFactor = passType === "through" ? 0.98 :
      (passType === "diagonal" ? 0.95 :
      (passType === "thirdMan" ? 0.92 :
      (passType === "underlap" ? 0.88 :
      (passType === "switch" ? 0.90 :
      (passType === "cross" ? 0.90 :
      (passType === "cutback" ? 0.78 :
      (passType === "wallPass" ? 0.62 :
      (passType === "wallReturn" ? 0.84 : 0.88))))))));
    var forecastPoint = this.predictPlayerPosition(target, estimatedFlightTime * predictionFactor);
    if (option.targetPoint) {
      forecastPoint = {
        x: forecastPoint.x * 0.82 + option.targetPoint.x * 0.18,
        y: forecastPoint.y * 0.82 + option.targetPoint.y * 0.18
      };
    }

    var runLeadFactor = passType === "through" ? 0.62 :
      (passType === "diagonal" ? 0.52 :
      (passType === "thirdMan" ? 0.56 :
      (passType === "underlap" ? 0.48 : 0)));
    var tacticalTargetX = isFinite(Number(target.targetX)) ? Number(target.targetX) : target.x;
    var tacticalTargetY = isFinite(Number(target.targetY)) ? Number(target.targetY) : target.y;
    var runTargetX = target.x + (tacticalTargetX - target.x) * runLeadFactor;
    var runTargetY = target.y + (tacticalTargetY - target.y) * runLeadFactor;
    var predictedTargetX = runLeadFactor > 0
      ? forecastPoint.x * 0.62 + runTargetX * 0.38
      : forecastPoint.x;
    var predictedTargetY = runLeadFactor > 0
      ? forecastPoint.y * 0.62 + runTargetY * 0.38
      : forecastPoint.y;

    var lead = clamp((target.offBall - 65) * 0.10 +
      (passer.vision - 70) * 0.06, 0, 8);
    if (passType === "through") {
      lead = clamp(5 + (target.offBall - 55) * 0.18 +
        (passer.vision - 65) * 0.08, 5, 14);
    } else if (passType === "switch" || passType === "diagonal") {
      lead = clamp(4 + (target.offBall - 55) * 0.12, 4, 10);
    } else if (passType === "wallPass" || passType === "wallReturn") {
      lead = clamp(3 + (target.offBall - 55) * 0.08, 3, 8);
    } else if (passType === "underlap" || passType === "thirdMan") {
      lead = clamp(4 + (target.offBall - 55) * 0.12, 4, 10);
    }

    var to = {
      x: clamp(predictedTargetX + direction * lead,
        this.padX + 10, this.padX + this.pitchWidth - 10),
      y: clamp(predictedTargetY,
        this.padY + 10, this.padY + this.pitchHeight - 10)
    };
    var arcHeight = passDistance > 240 ? 14 : 4;
    if (passType === "cross") {
      to.x = clamp(predictedTargetX + direction * 4,
        this.padX + 10, this.padX + this.pitchWidth - 10);
      to.y = clamp(predictedTargetY + (this.height / 2 - predictedTargetY) * 0.10,
        this.padY + 10, this.padY + this.pitchHeight - 10);
      arcHeight = clamp(22 + passer.vision * 0.07, 25, 31);
    } else if (passType === "cutback") {
      to.x = clamp(predictedTargetX - direction * 4,
        this.padX + 10, this.padX + this.pitchWidth - 10);
      to.y = clamp(predictedTargetY + (this.height / 2 - predictedTargetY) * 0.16,
        this.padY + 10, this.padY + this.pitchHeight - 10);
      arcHeight = 3;
    } else if (passType === "switch") {
      arcHeight = 28;
    } else if (passType === "diagonal") {
      arcHeight = clamp(15 + passer.vision * 0.07, 18, 23);
    } else if (passType === "through") {
      arcHeight = passDistance > this.pitchWidth * 0.24 ? 13 : 7;
    } else if (passType === "wallPass" || passType === "wallReturn" ||
        passType === "underlap" || passType === "thirdMan") {
      arcHeight = 4;
    }

    if (this.stats[passer.side]) this.stats[passer.side].passes += 1;
    if (passType === "wallReturn") {
      this._tfWallRun = null;
    } else if (passType === "wallPass") {
      var wallTargetX = passer.x + direction * this.pitchWidth * 0.15;
      var wallOffsideLine = this.getOffsideLine(passer.side);
      wallTargetX = direction > 0
        ? Math.min(wallTargetX, wallOffsideLine - 22)
        : Math.max(wallTargetX, wallOffsideLine + 22);
      this._tfWallRun = {
        side: passer.side,
        playerId: passer.id,
        targetX: wallTargetX,
        targetY: clamp(target.y + (this.height / 2 - target.y) * 0.24,
          this.padY + 18, this.padY + this.pitchHeight - 18),
        expiresAt: this.matchSeconds + 20
      };
    }

    this.ball.ownerId = null;
    this.ball.inFlight = true;
    this.ball.passToId = target.id;
    this.ball.flightTime = 0;
    this.ball.flightDuration = clamp(dist(from, to) / passSpeed + flightBonus, 0.16, 0.62);
    this.ball.startX = from.x;
    this.ball.startY = from.y;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.ball.arcHeight = arcHeight;
    this.pendingAction = {
      type: "pass", passer: passer, target: target, from: from, to: to,
      passType: passType
    };
    this.dribbleTimer = 0;
    this.actionCooldown = 0.30;
    this.emitFx({
      type: "pass", from: from, to: to, player: passer, target: target,
      passType: passType, moveName: passLabel
    });

    var targetAttackProgress = target.side === "home"
      ? (to.x - this.padX) / this.pitchWidth
      : (this.padX + this.pitchWidth - to.x) / this.pitchWidth;
    var breaksIntoFinalThird = targetAttackProgress >= 0.66;
    if (passType === "through" && breaksIntoFinalThird &&
        option.openSpace > 35 && option.laneClear) {
      passLabel = "Проникающая передача — пас вразрез";
    }
    if (passLabel) {
      this.recordEvent(this.getMinute() + "' " + passLabel + ": " +
        passer.name + " → " + target.name);
    } else if (option.forwardGain > Math.max(86, this.pitchWidth * 0.105) &&
        option.openSpace > 35 && option.laneClear && breaksIntoFinalThird) {
      this.recordEvent(this.getMinute() + "' Проникающая передача: " + passer.name);
    }
    return true;
  };

  MatchEngine.prototype.performShot = function (shooter) {
    var defendingSide = tfOpposite(shooter.side);
    var goal = this.getGoalCenter(shooter.side);
    var gk = this.players.find(function (player) {
      return player.side === defendingSide && player.role === "GK";
    }) || null;
    var nearest = this.players.filter(function (player) {
      return player.side === defendingSide && player.role !== "GK";
    }).reduce(function (best, player) {
      return Math.min(best, dist(player, shooter));
    }, 999);
    var pressure = clamp((54 - nearest) / 54, 0, 1);
    var shotQuality = this.getShotQuality(shooter);
    var shotSkill = shooter.shooting * 0.55 + shooter.composure * 0.18 +
      shooter.technique * 0.15 + shooter.longShots * 0.12;
    var distancePenalty = clamp((dist(shooter, goal) / this.pitchWidth - 0.20) * 26, 0, 18);
    // Skill, pressure and range all affect placement; shots should not automatically find the frame.
    var staminaPenalty = clamp((78 - (Number(shooter.stamina) || 75)) / 42, 0, 1) * 8;
    var inaccuracy = clamp((14 + (88 - shotSkill) * 0.42 +
      pressure * 18 + distancePenalty + staminaPenalty) * 4.0, 28, 120);
    var keeperY = gk ? gk.y : this.height / 2;
    var aimSide = keeperY > goal.y ? -1 : 1;
    var targetOffset = this.goalHalfHeight * (0.45 + Math.random() * 0.85);
    var rawTargetY = goal.y + aimSide * targetOffset +
      (Math.random() - 0.5) * inaccuracy;
    var onTarget = Math.abs(rawTargetY - goal.y) <= this.goalHalfHeight;
    if (onTarget) this.stats[shooter.side].onTarget += 1;
    var targetY = clamp(rawTargetY, goal.y - this.goalHalfHeight - 18,
      goal.y + this.goalHalfHeight + 18);
    var from = { x: this.ball.x, y: this.ball.y };
    var to = { x: goal.x, y: targetY };
    this.stats[shooter.side].shots += 1;
    this.ball.ownerId = null;
    this.ball.inFlight = true;
    this.ball.passToId = null;
    this.ball.flightTime = 0;
    this.ball.flightDuration = clamp(dist(from, to) / (790 + shooter.shooting * 1.4), 0.15, 0.38);
    this.ball.startX = from.x;
    this.ball.startY = from.y;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.ball.arcHeight = 9;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.62;
    this.pendingAction = {
      type: "shot", shooter: shooter, defendingSide: defendingSide,
      gk: gk, to: to, onTarget: onTarget,
      quality: shotQuality, pressure: pressure
    };
    this.emitFx({ type: "shot", from: from, to: to, player: shooter });
    this.recordEvent(this.getMinute() + "' Удар по воротам: " + shooter.name);
    return true;
  };

  MatchEngine.prototype.attemptDribbleMove = function (carrier, defender, pressureDistance) {
    if (!carrier || !defender || carrier.side === defender.side ||
        carrier.role === "GK" || this.ball.ownerId !== carrier.id) return false;

    var attacking = (carrier.dribbling * 0.32) +
      (carrier.technique * 0.18) +
      (carrier.agility * 0.15) +
      (carrier.balance * 0.09) +
      (carrier.flair * 0.12) +
      (carrier.decisions * 0.08) +
      (carrier.acceleration * 0.06);
    var defending = (defender.tackling * 0.32) +
      (defender.positioning * 0.19) +
      (defender.anticipation * 0.16) +
      (defender.strength * 0.12) +
      (defender.pace * 0.08) +
      (defender.workRate * 0.07) +
      (defender.balance * 0.06);
    var pressureModifier = clamp(((Number(pressureDistance) || 42) - 42) * 0.0012, -0.035, 0.035);
    var successChance = clamp(0.555 + (attacking - defending) * 0.0068 + pressureModifier, 0.18, 0.86);
    var moveName = "Финт корпусом";
    if (carrier.dribbling >= 88 && carrier.technique >= 86 && carrier.flair >= 86) {
      moveName = "Эластико";
    } else if (carrier.agility >= 92 && carrier.technique >= 84 && carrier.flair >= 82) {
      moveName = "Марсельская рулетка";
    } else if (carrier.technique >= 85 && carrier.decisions >= 80 &&
        carrier.dribbling >= 78 && carrier.flair >= 76) {
      moveName = "Финт Кройфа";
    } else if (carrier.dribbling >= 82 && carrier.technique >= 80 && carrier.flair >= 78) {
      moveName = "Двойной степовер";
    } else if (carrier.technique >= 84 && carrier.agility >= 82 && carrier.flair >= 78) {
      moveName = "Рулетка";
    } else if (carrier.dribbling >= 74 && carrier.technique >= 74) {
      moveName = "Степовер";
    } else if (carrier.flair >= 72 && carrier.technique >= 70) {
      moveName = "Ложный замах";
    } else if (carrier.acceleration >= 80 && carrier.pace >= 78) {
      moveName = "Резкий рывок";
    }

    var direction = carrier.side === "home" ? 1 : -1;
    var dribbleGoal = this.getGoalCenter(carrier.side);
    var goalwardDistance = direction * (dribbleGoal.x - carrier.x);
    var penaltyBoxDepth = this.pitchWidth * 0.16;
    var penaltyBoxHalfWidth = this.pitchHeight * 0.25;
    var boxEntryApproach = goalwardDistance > penaltyBoxDepth * 0.55 &&
      goalwardDistance <= this.pitchWidth * 0.40 &&
      Math.abs(carrier.y - dribbleGoal.y) <= this.pitchHeight * 0.46;
    var forwardDistance = clamp(31 + (carrier.acceleration - 55) * 0.28, 27, 46);
    var lateralDistance = clamp(27 + (carrier.agility - 55) * 0.22, 24, 40);
    var targetX = clamp(carrier.x + direction * forwardDistance *
      (boxEntryApproach ? 1.20 : 1),
      this.padX + 18, this.padX + this.pitchWidth - 18);
    var candidates = [
      clamp(carrier.y - lateralDistance, this.padY + 18, this.padY + this.pitchHeight - 18),
      clamp(carrier.y + lateralDistance, this.padY + 18, this.padY + this.pitchHeight - 18)
    ];
    if (boxEntryApproach) {
      var boxLaneY = dribbleGoal.y + (carrier.y >= dribbleGoal.y ? 1 : -1) *
        penaltyBoxHalfWidth * 0.82;
      candidates.push(clamp(boxLaneY,
        this.padY + 18, this.padY + this.pitchHeight - 18));
    }
    var bestY = candidates[0];
    var bestSpace = -Infinity;
    var escapeSide = defender.y > carrier.y ? -1 : 1;
    for (var i = 0; i < candidates.length; i += 1) {
      var candidatePoint = { x: targetX, y: candidates[i] };
      var nearestSpace = this.players.filter(function (player) {
        return player.side !== carrier.side && player.role !== "GK";
      }).reduce(function (minimum, opponent) {
        return Math.min(minimum, dist(candidatePoint, opponent));
      }, 999);
      var boundarySpace = Math.min(candidates[i] - this.padY,
        this.padY + this.pitchHeight - candidates[i]);
      var moveSide = candidates[i] < carrier.y ? -1 : 1;
      var escapeBonus = moveSide === escapeSide ? 18 : 0;
      var laneScore = nearestSpace + boundarySpace * 0.12 + escapeBonus;
      if (boxEntryApproach) {
        var currentOutsideBox = Math.max(0,
          Math.abs(carrier.y - dribbleGoal.y) - penaltyBoxHalfWidth);
        var candidateOutsideBox = Math.max(0,
          Math.abs(candidates[i] - dribbleGoal.y) - penaltyBoxHalfWidth);
        laneScore += (currentOutsideBox - candidateOutsideBox) * 0.72;
        var candidateGoalGap = direction * (dribbleGoal.x - targetX);
        var entersPenaltyArea = candidateGoalGap >= this.pitchWidth * 0.035 &&
          candidateGoalGap <= penaltyBoxDepth &&
          Math.abs(candidates[i] - dribbleGoal.y) <= penaltyBoxHalfWidth;
        if (entersPenaltyArea) laneScore += 48;
        laneScore += clamp(direction * (targetX - carrier.x) * 0.18, 0, 10);
      }
      if (laneScore > bestSpace) {
        bestSpace = laneScore;
        bestY = candidates[i];
      }
    }
    var from = { x: carrier.x, y: carrier.y };
    var to = { x: targetX, y: bestY };
    var sideStats = this.stats[carrier.side];
    sideStats.dribblesAttempted += 1;
    carrier.dribbleMovesAttempted = (carrier.dribbleMovesAttempted || 0) + 1;
    defender.dribblesFaced = (defender.dribblesFaced || 0) + 1;
    carrier.dribbleCooldownUntil = this.matchSeconds + clamp(15 - carrier.flair * 0.05, 10, 14);

    if (Math.random() < successChance) {
      sideStats.dribblesCompleted += 1;
      carrier.dribbleMovesCompleted = (carrier.dribbleMovesCompleted || 0) + 1;
      carrier.dribbleTargetX = to.x;
      carrier.dribbleTargetY = to.y;
      carrier.dribbleBurstUntil = this.matchSeconds + clamp(7.5 + carrier.acceleration * 0.025, 8, 10);
      carrier.targetX = to.x;
      carrier.targetY = to.y;
      this.ball.x = from.x;
      this.ball.y = from.y;
      this.dribbleTimer = 0.05;
      this.actionCooldown = 0.06;
      this.emitFx({
        type: "dribble",
        from: from,
        to: to,
        player: carrier,
        moveName: moveName,
        success: true
      });
      this.recordEvent(this.getMinute() + "' " + moveName + ": " +
        carrier.name + " обыгрывает " + defender.name + "!");
      return true;
    }

    var turnoverChance = clamp(0.24 + (defending - attacking) * 0.009, 0.12, 0.66);
    this.emitFx({
      type: "dribble-failed",
      from: from,
      to: to,
      player: carrier,
      moveName: moveName,
      success: false
    });
    if (Math.random() < turnoverChance) {
      sideStats.dribblesLost += 1;
      this.ball.ownerId = defender.id;
      this.dribbleTimer = 0;
      this.actionCooldown = 0.42;
      this.recordEvent(this.getMinute() + "' Потеря после финта: " +
        carrier.name + " — отбор " + defender.name);
    } else {
      this.actionCooldown = 0.18;
      this.recordEvent(this.getMinute() + "' Неудачный финт: " + carrier.name);
    }
    return true;
  };

  MatchEngine.prototype.resolveBallArrival = function () {
    var action = this.pendingAction;
    this.pendingAction = null;
    this.ball.inFlight = false;
    this.ball.z = 0;
    this.ball.arcHeight = 0;

    if (action && action.type === "shot") {
      var shooter = action.shooter;
      var defendingSide = action.defendingSide;
      var keeper = action.gk || this.players.find(function (player) {
        return player.side === defendingSide && player.role === "GK";
      });
      var target = action.to;
      var inFrame = Math.abs(target.y - this.height / 2) <= this.goalHalfHeight;
      if (!inFrame) {
        this.recordEvent(this.getMinute() + "' Мимо ворот: " + shooter.name);
        this.ball.ownerId = keeper ? keeper.id : null;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.42;
        return;
      }
      var keeperDistance = keeper ? Math.abs((keeper.y || this.height / 2) - target.y) : 999;
      var keeperSkill = keeper ? (keeper.gkSkill * 0.68 + keeper.positioning * 0.32) : 70;
      var shotQuality = clamp(Number(action.quality) || 0.35, 0.08, 1);
      var keeperReach = clamp(this.goalHalfHeight * 1.65 + (keeperSkill - 70) * 0.16, 46, 72);
      var keeperSetBonus = clamp(1 - keeperDistance / keeperReach, 0, 1) * 0.075;
      var saveChance = clamp(0.73 + (keeperSkill - shooter.shooting) * 0.0045 +
        (0.56 - shotQuality) * 0.20 + keeperSetBonus, 0.22, 0.90);
      var saved = keeper && keeperDistance < keeperReach && Math.random() < saveChance;
      if (saved) {
        this.stats[defendingSide].saves += 1;
        this.emitFx({ type: "save", x: target.x, y: target.y, player: keeper });
        this.recordEvent(this.getMinute() + "' Сейв вратаря: " + keeper.name + "!");
        this.ball.ownerId = keeper.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.42;
        return;
      }
      if (shooter.side === "home") this.score.home += 1;
      else this.score.away += 1;
      this.emitFx({
        type: "goal",
        x: target.x,
        y: target.y,
        player: shooter,
        side: shooter.side,
        celebrationDuration: 4.8
      });
      this.recordEvent(this.getMinute() + "' ГОЛ! " + shooter.name + " (" +
        this.score.home + " : " + this.score.away + ")");
      this.beginGoalCelebration(shooter, defendingSide, target);
      return;
    }

    var intended = action && action.target
      ? action.target
      : this.getPlayerById(this.ball.passToId);
    this.ball.passToId = null;
    if (!intended) return;
    var passer = action && action.passer;
    var passFrom = action && action.from ? action.from : (passer || this.ball);
    var passTo = action && action.to ? action.to : this.ball;
    var segmentX = passTo.x - passFrom.x;
    var segmentY = passTo.y - passFrom.y;
    var segmentLengthSquared = segmentX * segmentX + segmentY * segmentY || 1;
    var interceptor = null;
    var interceptionDistance = 38;
    for (var i = 0; i < this.players.length; i += 1) {
      var candidate = this.players[i];
      if (candidate.side === intended.side || candidate.role === "GK") continue;
      var projection = clamp(((candidate.x - passFrom.x) * segmentX +
        (candidate.y - passFrom.y) * segmentY) / segmentLengthSquared, 0, 1);
      var closestX = passFrom.x + projection * segmentX;
      var closestY = passFrom.y + projection * segmentY;
      var candidateDistance = Math.hypot(candidate.x - closestX, candidate.y - closestY);
      if (candidateDistance < interceptionDistance) {
        interceptionDistance = candidateDistance;
        interceptor = candidate;
      }
    }
    if (interceptor) {
      var passerSkill = passer ? (passer.passing * 0.70 + passer.vision * 0.30) : 72;
      var controlSkill = intended.firstTouch * 0.65 + intended.decisions * 0.35;
      var interceptionChance = clamp(0.21 +
        (interceptor.tackling - controlSkill) * 0.0030 +
        (74 - passerSkill) * 0.0012, 0.05, 0.44);
      if (Math.random() < interceptionChance) {
        this.ball.ownerId = interceptor.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.38;
        this.recordEvent(this.getMinute() + "' Перехват: " + interceptor.name);
        return;
      }
    }
    this.ball.ownerId = intended.id;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.24;
  };

  MatchEngine.prototype.updateBall = function (dt) {
    var self = this;
    var possessionPlayer = null;
    if (this.ball.inFlight && this.pendingAction) {
      possessionPlayer = this.pendingAction.type === "pass"
        ? this.pendingAction.passer
        : (this.pendingAction.type === "shot" ? this.pendingAction.shooter : null);
    } else {
      possessionPlayer = this.getPlayerById(this.ball.ownerId);
    }
    var possessionSide = possessionPlayer && possessionPlayer.side;
    if (possessionSide && this.stats[possessionSide]) {
      this.stats[possessionSide].possessionSeconds += dt * this.timeScale;
    }

    if (this.ball.inFlight) {
      this.ball.flightTime += dt;
      var t = clamp(this.ball.flightTime / Math.max(0.05, this.ball.flightDuration), 0, 1);
      var smoothT = t * (2 - t);
      this.ball.x = this.ball.startX + (this.ball.endX - this.ball.startX) * smoothT;
      this.ball.y = this.ball.startY + (this.ball.endY - this.ball.startY) * smoothT;
      if (this.pendingAction && (this.pendingAction.type === "corner" ||
          this.pendingAction._tfCorner === true ||
          this.pendingAction.passType === "corner" ||
          this.pendingAction._tfFreeKickCross === true)) {
        this.ball.y += Math.sin(t * Math.PI) * (Number(this.pendingAction.swing) || 0);
      }
      this.ball.z = Math.sin(t * Math.PI) * (this.ball.arcHeight || 0);
      if (t >= 1) this.resolveBallArrival();
      return;
    }

    this.ball.z = 0;
    var owner = this.getPlayerById(this.ball.ownerId);
    if (!owner) {
      var looseBallPlayer = this.players.filter(function (player) {
        return player.role !== "GK";
      }).sort(function (a, b) {
        return dist(a, self.ball) - dist(b, self.ball);
      })[0];
      if (looseBallPlayer) this.ball.ownerId = looseBallPlayer.id;
      return;
    }
    var profile = this.getProfile(owner.side);
    var goal = this.getGoalCenter(owner.side);
    var dx = goal.x - owner.x;
    var dy = goal.y - owner.y;
    var length = Math.hypot(dx, dy) || 1;
    var directionX = dx / length;
    var directionY = dy / length;
    var opponents = this.players.filter(function (player) {
      return player.side !== owner.side && player.role !== "GK";
    });
    var closestOpponent = opponents.sort(function (a, b) {
      return dist(a, owner) - dist(b, owner);
    })[0] || null;
    var pressureDistance = closestOpponent ? dist(closestOpponent, owner) : 999;
    var attackDirection = owner.side === "home" ? 1 : -1;
    var goalwardDistance = attackDirection * (goal.x - owner.x);
    var penaltyBoxDepth = this.pitchWidth * 0.16;
    var penaltyBoxHalfWidth = this.pitchHeight * 0.25;
    // Start the inward-carry decision earlier so it can develop before defenders are on top of the carrier.
    var boxEntryApproach = goalwardDistance > penaltyBoxDepth * 0.55 &&
      goalwardDistance <= this.pitchWidth * 0.40 &&
      Math.abs(owner.y - goal.y) <= this.pitchHeight * 0.46;
    var insidePenaltyArea = goalwardDistance <= penaltyBoxDepth &&
      Math.abs(owner.y - goal.y) <= penaltyBoxHalfWidth;
    // A defender can be a viable take-on target before entering the tight 1v1 radius.
    var dribbleDefender = opponents.filter(function (player) {
      var forwardGap = directionX * (player.x - owner.x);
      var forwardReach = boxEntryApproach ? 176 : 124;
      var lateralReach = boxEntryApproach ? 0.48 : 0.40;
      return forwardGap >= -14 && forwardGap <= forwardReach &&
        Math.abs(player.y - owner.y) <= self.pitchHeight * lateralReach;
    }).sort(function (a, b) {
      return dist(a, owner) - dist(b, owner);
    })[0] || null;
    var dribblePressureDistance = dribbleDefender ? dist(dribbleDefender, owner) : 999;
    var nearBoxTakeOnOpportunity = boxEntryApproach && dribbleDefender &&
      dribblePressureDistance >= 18 && dribblePressureDistance <= 164 &&
      !isDefenderRole(owner.role) && owner.dribbling >= 58;

    if (owner.role === "GK" && this.dribbleTimer > 0.22) {
      this.performPass(owner);
      return;
    }

    var activeDribbleBurst = owner.dribbleBurstUntil > this.matchSeconds;
    var takeOnReach = boxEntryApproach ? 128 : 104;
    var takeOnReach = boxEntryApproach ? 164 : 110;
    if (!activeDribbleBurst && dribbleDefender &&
        dribblePressureDistance >= 18 && dribblePressureDistance <= takeOnReach &&
        this.matchSeconds >= (owner.dribbleCooldownUntil || 0) &&
        this.dribbleTimer > 0.10 && this.actionCooldown <= 0) {
      // Skilled attackers take on an isolated marker; congested lanes favour a pass.
      var dribbleRate = 0.0102 +
        (owner.dribbling - 50) * 0.000075 +
        (owner.flair - 50) * 0.000045 +
        (owner.agility - 50) * 0.00003;
      var wideOneOnOne = owner.role === "LW" || owner.role === "RW" ||
        owner.role === "LM" || owner.role === "RM";
      if (wideOneOnOne || owner.role === "CAM" || owner.role === "ST") {
        dribbleRate += wideOneOnOne ? 0.0040 : 0.0030;
      }
      var carryActionProfile = this.getBallActionProfile(owner, null, {
        pressureDistance: dribblePressureDistance
      });
      // Count defenders who actually obstruct the forward take-on lane, not markers
      // who happen to be close behind or wide of the carrier.
      var nearbyDefenderCount = opponents.reduce(function (count, defender) {
        var forwardGap = attackDirection * (defender.x - owner.x);
        var lateralGap = Math.abs(defender.y - owner.y);
        return count + (dist(defender, owner) < 104 &&
          forwardGap >= -18 && forwardGap <= 138 &&
          lateralGap <= self.pitchHeight * 0.31 ? 1 : 0);
      }, 0);
      if (wideOneOnOne && dribblePressureDistance > 34 &&
          dribblePressureDistance < 90 && nearbyDefenderCount <= 2) {
        dribbleRate *= 1.25;
      }
      var activeAttackPattern = this._tfAttackPattern &&
        this._tfAttackPattern.side === owner.side &&
        this.matchSeconds <= this._tfAttackPattern.expiresAt
        ? this._tfAttackPattern : null;
      if (activeAttackPattern && activeAttackPattern.type === "wideIsolation" &&
          wideOneOnOne && nearbyDefenderCount <= 2) {
        // The isolated winger should attack the defender, not just hold a wide lane.
        dribbleRate *= 1.45;
      }
      if (nearbyDefenderCount >= 3) dribbleRate *= 0.65;
      else if (nearbyDefenderCount === 2) dribbleRate *= 0.86;
      var ownerProgress = owner.side === "home"
        ? (owner.x - this.padX) / this.pitchWidth
        : (this.padX + this.pitchWidth - owner.x) / this.pitchWidth;
      if (ownerProgress > 0.56 && nearbyDefenderCount <= 2) dribbleRate *= 1.08;
      // In the final approach, encourage a controlled take-on instead of an early recycle pass.
      if (boxEntryApproach && nearbyDefenderCount <= 2) dribbleRate *= 1.65;
      else if (insidePenaltyArea && nearbyDefenderCount <= 2) dribbleRate *= 1.25;
      if (isDefenderRole(owner.role)) dribbleRate *= 0.58;
      var dribbleInstructions = this.tactics[owner.side] &&
        this.tactics[owner.side].instructions
        ? this.tactics[owner.side].instructions.attack || {}
        : {};
      if (dribbleInstructions.dribbling === "more") dribbleRate *= 1.25;
      else if (dribbleInstructions.dribbling === "less") dribbleRate *= 0.60;
      dribbleRate *= carryActionProfile.dribbleRateMultiplier;
      dribbleRate = clamp(dribbleRate, 0.0015, 0.032);
      var dribbleAttemptChance = 1 - Math.exp(-dribbleRate * dt * this.timeScale);
      if (Math.random() < dribbleAttemptChance) {
        this.attemptDribbleMove(owner, dribbleDefender, dribblePressureDistance);
        return;
      }
    }

    var ballControl = (owner.dribbling * 0.42 + owner.firstTouch * 0.22 +
      owner.technique * 0.16 + owner.balance * 0.10 + owner.pace * 0.10) / 100;
    var dribblePush = (isDefenderRole(owner.role) ? 54 : 94) *
      profile.forwardBias * (0.76 + ballControl * 0.38);
    if (boxEntryApproach) dribblePush *= 1.20;
    else if (insidePenaltyArea) dribblePush *= 1.05;
    var lateralAvoid = Math.sin(this.matchSeconds * 0.5 + owner.number) * 18;
    if (closestOpponent && pressureDistance < 48) {
      lateralAvoid += closestOpponent.y > owner.y ? -36 : 36;
    }
    if (activeDribbleBurst) {
      owner.targetX = owner.dribbleTargetX;
      owner.targetY = owner.dribbleTargetY;
      var burstDx = owner.targetX - owner.x;
      var burstDy = owner.targetY - owner.y;
      var burstLength = Math.hypot(burstDx, burstDy) || 1;
      this.ball.x = owner.x + burstDx / burstLength * 11;
      this.ball.y = owner.y + burstDy / burstLength * 11;
    } else {
      owner.targetX = clamp(owner.x + directionX * dribblePush,
        this.padX + 24, this.padX + this.pitchWidth - 24);
      var movementTargetY = owner.y + directionY * 25 + lateralAvoid;
      if (boxEntryApproach &&
          Math.abs(owner.y - goal.y) > penaltyBoxHalfWidth * 0.82) {
        var boxLaneY = goal.y + (owner.y >= goal.y ? 1 : -1) *
          penaltyBoxHalfWidth * 0.82;
        var centerwardStep = clamp(boxLaneY - owner.y, -40, 40);
        movementTargetY = owner.y + centerwardStep * 0.72 +
          directionY * 10 + lateralAvoid * 0.25;
      } else if (insidePenaltyArea) {
        movementTargetY = owner.y + directionY * 28 + lateralAvoid * 0.55;
      }
      owner.targetY = clamp(movementTargetY,
        this.padY + 22, this.padY + this.pitchHeight - 22);
      this.ball.x = owner.x + directionX * 11;
      this.ball.y = owner.y + directionY * 11;
    }
    this.dribbleTimer += dt;

    if (this.actionCooldown > 0) return;

    var decisionLevel = (owner.vision + owner.decisions) / 200;
    var passDelay = profile.passInterval * clamp(1.16 - (decisionLevel - 0.50) * 0.36,
      0.84, 1.18);
    // When a dribbler has a real marker to attack near the box, allow the duel
    // to develop before recycling an otherwise available forward pass.
    if (nearBoxTakeOnOpportunity) passDelay *= 1.35;
    var distanceToGoal = dist(owner, goal);
    var inShootingZone = distanceToGoal < this.pitchWidth * 0.43;
    if (inShootingZone && !isDefenderRole(owner.role)) {
      var shotAngleQuality = this.getShotAngleQuality(owner);
      var shotLaneQuality = this.getShotLaneQuality(owner);
      var shotQuality = this.getShotQuality(owner);
      var bestPass = this.getBestPassOption(owner);
      var actionProfile = this.getBallActionProfile(owner, bestPass, {
        shotQuality: shotQuality,
        shotAngleQuality: shotAngleQuality,
        shotLaneQuality: shotLaneQuality,
        pressureDistance: pressureDistance,
        distanceToGoal: distanceToGoal
      });
      var attackInstructions = this.tactics[owner.side] &&
        this.tactics[owner.side].instructions
        ? this.tactics[owner.side].instructions.attack || {}
        : {};
      var mentality = this.tactics[owner.side]
        ? this.tactics[owner.side].mentality : "balanced";
      var shotThreshold = mentality === "attacking" ? 0.32 :
        (mentality === "defensive" ? 0.42 : 0.35);
      if (attackInstructions.finalThird === "early") shotThreshold -= 0.045;
      else if (attackInstructions.finalThird === "work") shotThreshold += 0.045;
      if (owner.role === "ST" || owner.role === "LW" || owner.role === "RW") {
        shotThreshold -= 0.015;
      }
      if (distanceToGoal > this.pitchWidth * 0.25 && owner.longShots < 68) {
        shotThreshold += 0.035;
      } else if (distanceToGoal > this.pitchWidth * 0.25 && owner.longShots >= 82) {
        shotThreshold -= 0.015;
      }
      // Demand a slightly better opening before attempting to finish; retain skill-based differences.
      shotThreshold += 0.05;
      shotThreshold = clamp(shotThreshold, 0.34, 0.61);
      shotThreshold = clamp(
        shotThreshold + actionProfile.shotThresholdAdjustment, 0.32, 0.64
      );

      var hasShootingOpportunity = shotQuality >= shotThreshold &&
        shotAngleQuality >= 0.34 && shotLaneQuality >= 0.12;
      var closeRangeShot = distanceToGoal < this.pitchWidth * 0.30;
      var betterChanceMargin = closeRangeShot ? 0.18 : 0.12;
      var teammateHasClearlyBetterChance = bestPass && bestPass.laneClear &&
        bestPass.forwardGain > 10 && bestPass.openSpace > 28 &&
        bestPass.score > 88 &&
        this.getShotQuality(bestPass.mate) > shotQuality + betterChanceMargin;
      // Prioritize shots in close range or when the carrier has an exceptional
      // shooting opportunity; preserve combinations from the edge of the final third.
      var decisiveShotQuality = shotQuality >= 0.84 ||
        (actionProfile.preferredAction === "shot" && shotQuality >= 0.72);
      var closeRangeFinishingQuality = shotQuality >= Math.max(0.62, shotThreshold + 0.18) ||
        (actionProfile.preferredAction === "shot" && shotQuality >= 0.70);
      var prioritizeShot = hasShootingOpportunity &&
        (decisiveShotQuality || (closeRangeShot && closeRangeFinishingQuality)) &&
        !teammateHasClearlyBetterChance;

      var clearForwardPass = bestPass && (
        (bestPass.forwardGain > 42 && bestPass.openSpace > 38 && bestPass.score > 120) ||
        (actionProfile.preferredAction === "pass" && bestPass.laneClear &&
          bestPass.forwardGain > 18 && bestPass.openSpace > 25)
      );
      if (!prioritizeShot && clearForwardPass &&
          this.dribbleTimer > passDelay * 0.62 && pressureDistance > 28) {
        this.performPass(owner);
        return;
      }

      // Finish decisively when the lane is genuinely good, but let marginal openings develop into combinations.
      // Keep finishing selective after adding more ball-carrying entries into the area.
      var shotRate = profile.shotChance * (0.30 + shotQuality * 0.52) *
        (0.45 + shotLaneQuality * 0.55) * 2.20;
      var shotUrgency = distanceToGoal < this.pitchWidth * 0.22 ? 1.55 :
        (distanceToGoal < this.pitchWidth * 0.30 ? 1.20 : 1);
      var shotProbability = 1 - Math.exp(-shotRate * dt * this.timeScale * shotUrgency * actionProfile.shotProbabilityMultiplier);
      if (hasShootingOpportunity && !teammateHasClearlyBetterChance &&
          Math.random() < shotProbability) {
        this.performShot(owner);
        return;
      }
    }

    if (closestOpponent && pressureDistance < 44) {
      var defensiveSkill = closestOpponent.tackling * 0.58 +
        closestOpponent.workRate * 0.24 + closestOpponent.positioning * 0.18;
      var protectionSkill = owner.dribbling * 0.42 +
        owner.firstTouch * 0.30 + owner.strength * 0.16 + owner.decisions * 0.12;
      var defensiveInstructions = this.tactics[closestOpponent.side] &&
        this.tactics[closestOpponent.side].instructions;
      var tackleStyle = defensiveInstructions && defensiveInstructions.defence
        ? defensiveInstructions.defence.tackling : "";
      var tackleStyleBonus = tackleStyle === "aggressive" ? 0.035 :
        (tackleStyle === "stay" ? -0.025 : 0);
      var duelRate = clamp(0.14 + (defensiveSkill - protectionSkill) * 0.0015 +
        tackleStyleBonus, 0.06, 0.23);
      var tackleChance = 1 - Math.exp(-duelRate * dt * this.timeScale);
      if (Math.random() < tackleChance) {
        this.ball.ownerId = closestOpponent.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.44;
        this.recordEvent(this.getMinute() + "' Отбор: " + closestOpponent.name);
        return;
      }
    }

    // Keep possession for another decision tick when a clear shot is available.
    // Defenders can still win the ball through the tackle resolution above.
    if (prioritizeShot) return;

    var underPressure = pressureDistance < Math.max(34, profile.pressRadius * 0.30);
    if (this.dribbleTimer > passDelay || underPressure ||
        (isDefenderRole(owner.role) && this.dribbleTimer > 0.40)) {
      this.performPass(owner);
    }
  };

  MatchEngine.prototype.updatePlayersMovement = function (dt) {
    var self = this;
    var ballNormX = clamp((this.ball.x - this.padX) / this.pitchWidth, 0, 1);
    var ballNormY = clamp((this.ball.y - this.padY) / this.pitchHeight, 0, 1);
    var owner = this.getPlayerById(this.ball.ownerId);
    var pendingPasser = this.ball.inFlight && this.pendingAction &&
      (this.pendingAction.type === "pass" || this.pendingAction.type === "corner")
      ? this.pendingAction.passer : null;
    var ballOwnerSide = owner ? owner.side : (pendingPasser ? pendingPasser.side : null);
    var attackCarrier = owner || pendingPasser;
    var attackPattern = attackCarrier
      ? this.getAttackPattern(attackCarrier.side, attackCarrier)
      : this.getAttackPattern(null, null);
    if (this._tfWallRun &&
        (this._tfWallRun.side !== ballOwnerSide ||
         this.matchSeconds > this._tfWallRun.expiresAt)) {
      this._tfWallRun = null;
    }
    var profiles = {
      home: this.getProfile("home"),
      away: this.getProfile("away")
    };
    var defensiveLines = {
      home: this.getDefensiveLineTarget("home"),
      away: this.getDefensiveLineTarget("away")
    };
    var pressersBySide = { home: {}, away: {} };
    var pressCoverTargetsBySide = { home: {}, away: {} };

    ["home", "away"].forEach(function (side) {
      if (ballOwnerSide === side) return;
      var defenders = self.players.filter(function (player) {
        return player.side === side && player.role !== "GK";
      }).sort(function (a, b) {
        return dist(a, self.ball) - dist(b, self.ball);
      });
      var profile = profiles[side];
      if (!defenders.length || dist(defenders[0], self.ball) > profile.pressRadius * 3.0) return;
      var pressCount = Math.min(profile.pressPlayers, defenders.length);
      var receivers = self.players.filter(function (player) {
        return player.side !== side && player.role !== "GK" && player.id !== self.ball.ownerId;
      }).sort(function (a,b) {
        var av=dist(a,self.ball)-(isAttackerRole(a.role)?22:0)-(a.offBall||50)*0.12-(a.decisions||50)*0.035;
        var bv=dist(b,self.ball)-(isAttackerRole(b.role)?22:0)-(b.offBall||50)*0.12-(b.decisions||50)*0.035;
        return av-bv;
      });
      for(var i=0;i<pressCount;i+=1){
        var presser=defenders[i];pressersBySide[side][presser.id]=i;
        if(i>0&&receivers.length){
          var receiver=receivers[Math.min(i-1,receivers.length-1)];
          var laneX=receiver.x-self.ball.x,laneY=receiver.y-self.ball.y;
          var laneLength=Math.hypot(laneX,laneY)||1;
          var direction = side === "home" ? 1 : -1;
          var receiver = receivers[Math.min(i - 1, receivers.length - 1)];
          pressCoverTargetsBySide[side][presser.id] = getPressCoverTarget(
            self.ball, receiver, direction, i
          );
        }
      }
    });

    this.players.forEach(function (player) {
      var side = player.side;
      var profile = profiles[side];
      var hasTeamBall = ballOwnerSide === side;
      var direction = side === "home" ? 1 : -1;
      var tacticalRole = String(player.tacticalRole || "").toLowerCase();
      var isWide = player.role === "LW" || player.role === "RW" ||
        player.role === "LM" || player.role === "RM";
      var isFullBack = player.role === "LB" || player.role === "RB";
      var isInsideForward = /inside forward|inverted winger/.test(tacticalRole);
      var isInvertedBack = /inverted wing-back/.test(tacticalRole);
      var isOverlapRole = /wing-back|full-back/.test(tacticalRole) && !isInvertedBack;
      var isMezzala = /mezzala/.test(tacticalRole);
      var isBoxToBox = /box-to-box/.test(tacticalRole);
      var isDeepPlaymaker = /deep-lying playmaker/.test(tacticalRole);
      var isAnchor = /anchor|half back|defensive midfielder/.test(tacticalRole);
      var isAdvancedPlaymaker = /advanced playmaker|attacking midfielder/.test(tacticalRole);
      var isTargetForward = /target forward/.test(tacticalRole);
      var slot = String(player.slot || "");
      var wingSide = /^(LB|LWB|LM|LW|LAM|LCM|LCB|LST)$/.test(slot)
        ? "left" : (/^(RB|RWB|RM|RW|RAM|RCM|RCB|RST)$/.test(slot) ? "right" : "");
      var shiftY = (ballNormY - 0.5) * profile.lateralShiftY * profile.widthFactor;

      if (player.role === "GK") {
        var ownGoal = self.getOwnGoalCenter(side);
        var keeperX = ownGoal.x + (side === "home" ? 26 : -26);
        var keeperY = clamp(self.height / 2 + (self.ball.y - self.height / 2) * 0.42,
          self.height / 2 - self.goalHalfHeight, self.height / 2 + self.goalHalfHeight);
        player.targetX = keeperX;
        player.targetY = keeperY;
      } else if (player.id !== self.ball.ownerId) {
        var zoneNormX = clampSideNormX(player.baseNormX + (hasTeamBall
          ? profile.attackShiftX * direction
          : -profile.defenseShiftX * direction), side, 0.12, 0.90);
        var zoneNormY = clamp(player.baseNormY + shiftY, 0.10, 0.90);

        if (hasTeamBall) {
          if (isAttackerRole(player.role)) {
            zoneNormX = clampSideNormX(zoneNormX * 0.62 +
              (ballNormX + direction * 0.07) * 0.38, side, 0.13, 0.91);
          } else if (isMidfielderRole(player.role)) {
            // Midfield support must arrive close enough to combine with the carrier,
            // while box-to-box and mezzala roles make measured forward runs.
            var supportBlend = isBoxToBox ? 0.38 : (isMezzala ? 0.34 : 0.27);
            var supportLead = isBoxToBox ? 0.045 : (isMezzala ? 0.035 : -0.015);
            zoneNormX = clampSideNormX(zoneNormX * (1 - supportBlend) +
              (ballNormX + direction * supportLead) * supportBlend, side, 0.12, 0.88);
          }

          if (player.role === "ST") {
            var offsideLine = self.getOffsideLine(side);
            var runTargetX = self.ball.x + direction *
              (34 + profile.forwardBias * 18 + player.offBall * 0.12);
            var safeRunX = offsideLine - direction * 20;
            if (direction > 0) runTargetX = Math.min(runTargetX, safeRunX);
            else runTargetX = Math.max(runTargetX, safeRunX);
            var runNormX = clampSideNormX((runTargetX - self.padX) / self.pitchWidth, side, 0.13, 0.91);
            zoneNormX = clampSideNormX(zoneNormX * 0.30 + runNormX * 0.70, side, 0.13, 0.91);
          }

          if (isWide) {
            var wideY = player.baseNormY < 0.5 ? 0.095 : 0.905;
            if (isInsideForward) wideY = player.baseNormY < 0.5 ? 0.30 : 0.70;
            zoneNormY = zoneNormY * 0.28 + wideY * 0.72;
            // Keep the touchline outlet available, but let wingers support the ball-side attack.
            zoneNormX = clampSideNormX(zoneNormX * 0.78 +
              (ballNormX + direction * 0.055) * 0.22, side, 0.13, 0.91);
          }

          if (player.role === "CAM" || player.role === "LAM" || player.role === "RAM") {
            // Keep the attacking midfielder between the lines instead of collapsing onto the carrier.
            zoneNormX = clampSideNormX(ballNormX + direction * 0.065, side, 0.14, 0.88);
            zoneNormY = zoneNormY * 0.60 + ballNormY * 0.40;
          }

          if (player.role === "CDM") {
            var behindBallX = ballNormX - direction * 0.09;
            if (direction * (zoneNormX - behindBallX) > 0) zoneNormX = behindBallX;
            zoneNormY = zoneNormY * 0.68 + 0.5 * 0.32;
          }
          if (isMezzala) {
            var halfSpace=player.baseNormY<0.5?0.32:0.68;
            zoneNormY=zoneNormY*0.42+halfSpace*0.58;
            zoneNormX=clampSideNormX(zoneNormX+direction*0.035,side,0.12,0.90);
          }
          if (isBoxToBox) zoneNormX=clampSideNormX(zoneNormX*0.64+(ballNormX+direction*0.10)*0.36,side,0.12,0.90);
          if (isDeepPlaymaker||isAnchor) {
            var screenDistance=isAnchor?0.13:0.085;
            var supportX=ballNormX-direction*screenDistance;
            zoneNormX=clampSideNormX(zoneNormX*0.58+supportX*0.42,side,0.12,0.88);
            zoneNormY=zoneNormY*0.72+0.5*0.28;
          }
          if (isAdvancedPlaymaker) {
            zoneNormX=clampSideNormX(zoneNormX*0.56+(ballNormX+direction*0.06)*0.44,side,0.14,0.90);
            zoneNormY=zoneNormY*0.58+ballNormY*0.42;
          }
          if (isTargetForward&&player.role==="ST") {
            zoneNormX=clampSideNormX(zoneNormX*0.70+(ballNormX+direction*0.035)*0.30,side,0.13,0.90);
            zoneNormY=zoneNormY*0.65+0.5*0.35;
          }

          if (isFullBack && isOverlapRole && profile.overlap !== "none") {
            var canOverlap = profile.overlap === "both" ||
              (profile.overlap === "left" && wingSide === "left") ||
              (profile.overlap === "right" && wingSide === "right");
            if (canOverlap && direction * (ballNormX - player.baseNormX) > -0.02) {
              zoneNormX = clampSideNormX(zoneNormX + direction * 0.075, side, 0.12, 0.91);
              zoneNormY = player.baseNormY < 0.5 ? 0.13 : 0.87;
            }
          }
          if (isInvertedBack) {
            zoneNormY = zoneNormY * 0.62 + 0.5 * 0.38;
          }

          // Dynamic team patterns add coordinated runs without discarding the selected formation.
          if (attackPattern && hasTeamBall) {
            var patternLaneUpper = attackPattern.laneNormY < 0.5;
            var playerOnPatternLane = (player.baseNormY < 0.5) === patternLaneUpper;
            var patternWideY = player.baseNormY < 0.5 ? 0.095 : 0.905;
            var patternInsideY = player.baseNormY < 0.5 ? 0.33 : 0.67;
            var patternChannelY = patternLaneUpper ? 0.37 : 0.63;
            var patternRunAhead = 0;
            if (attackPattern.type === "wingOverload") {
              if (isFullBack && playerOnPatternLane) {
                var fullbackOverlap = profile.overlap === "both" ||
                  (profile.overlap === "left" && player.baseNormY < 0.5) ||
                  (profile.overlap === "right" && player.baseNormY >= 0.5);
                patternRunAhead = fullbackOverlap ? 0.105 : 0.045;
                var fullbackRunX = clampSideNormX(ballNormX + direction * patternRunAhead,
                  side, 0.12, 0.91);
                zoneNormX = direction > 0 ? Math.max(zoneNormX, fullbackRunX) :
                  Math.min(zoneNormX, fullbackRunX);
                zoneNormY = patternWideY;
              }
              if (isWide) {
                zoneNormY = zoneNormY * 0.30 +
                  (playerOnPatternLane ? patternInsideY : patternWideY) * 0.70;
                patternRunAhead = playerOnPatternLane ? 0.045 : 0.075;
              }
              if (player.role === "ST") {
                patternRunAhead = 0.075;
                zoneNormY = zoneNormY * 0.78 + 0.50 * 0.22;
              }
              if (isBoxToBox || isMezzala) {
                patternRunAhead = Math.max(patternRunAhead, 0.075);
                var overloadHalfSpace = player.baseNormY < 0.5 ? 0.38 : 0.62;
                zoneNormY = zoneNormY * 0.48 + overloadHalfSpace * 0.52;
              }
            } else if (attackPattern.type === "underlapRuns") {
              if (isFullBack && playerOnPatternLane) {
                patternRunAhead = 0.13;
                var underlapHalfSpace = player.baseNormY < 0.5 ? 0.39 : 0.61;
                zoneNormY = zoneNormY * 0.24 + underlapHalfSpace * 0.76;
              } else if (isWide) {
                patternRunAhead = playerOnPatternLane ? 0.025 : 0.065;
                zoneNormY = zoneNormY * 0.20 + patternWideY * 0.80;
              } else if (player.role === "ST") {
                patternRunAhead = 0.09;
                zoneNormY = zoneNormY * 0.36 + patternChannelY * 0.64;
              } else if (isMidfielderRole(player.role)) {
                patternRunAhead = (isBoxToBox || isMezzala) ? 0.095 : 0.025;
                var underlapSupportY = player.baseNormY < 0.5 ? 0.38 : 0.62;
                zoneNormY = zoneNormY * 0.40 + underlapSupportY * 0.60;
              }
            } else if (attackPattern.type === "thirdManCombination") {
              if (player.role === "ST") {
                var thirdManDropX = clampSideNormX(ballNormX + direction * 0.025,
                  side, 0.12, 0.90);
                zoneNormX = zoneNormX * 0.38 + thirdManDropX * 0.62;
                zoneNormY = zoneNormY * 0.56 + 0.50 * 0.44;
                patternRunAhead = 0.025;
              } else if (player.role === "CAM" || player.role === "LAM" || player.role === "RAM") {
                patternRunAhead = 0.14;
                zoneNormY = zoneNormY * 0.34 + patternChannelY * 0.66;
              } else if (player.role === "CM") {
                patternRunAhead = (isBoxToBox || isMezzala) ? 0.12 : 0.045;
                zoneNormY = zoneNormY * 0.46 + patternChannelY * 0.54;
              } else if (isWide) {
                patternRunAhead = playerOnPatternLane ? 0.035 : 0.12;
                zoneNormY = zoneNormY * 0.28 +
                  (playerOnPatternLane ? patternWideY : patternChannelY) * 0.72;
              } else if (isFullBack && playerOnPatternLane && profile.overlap !== "none") {
                patternRunAhead = 0.045;
                zoneNormY = patternWideY;
              }
            } else if (attackPattern.type === "diagonalRuns") {
              if (player.role === "ST") {
                patternRunAhead = 0.14;
                zoneNormY = zoneNormY * 0.30 + patternChannelY * 0.70;
              } else if (isWide) {
                patternRunAhead = playerOnPatternLane ? 0.035 : 0.13;
                var farPostLaneY = player.baseNormY < 0.5 ? 0.43 : 0.57;
                zoneNormY = zoneNormY * 0.24 +
                  (playerOnPatternLane ? patternWideY : farPostLaneY) * 0.76;
              } else if (isMidfielderRole(player.role)) {
                patternRunAhead = (isBoxToBox || isMezzala) ? 0.10 : 0.035;
                zoneNormY = zoneNormY * 0.48 + 0.50 * 0.52;
              }
            } else if (attackPattern.type === "channelRuns") {
              if (player.role === "ST") {
                patternRunAhead = 0.15;
                zoneNormY = zoneNormY * 0.34 + patternChannelY * 0.66;
              } else if (isWide) {
                patternRunAhead = playerOnPatternLane ? 0.055 : 0.13;
                var wingerRunY = playerOnPatternLane ? patternWideY :
                  (patternLaneUpper ? 0.43 : 0.57);
                zoneNormY = zoneNormY * 0.24 + wingerRunY * 0.76;
              } else if (isFullBack && playerOnPatternLane && profile.overlap !== "none") {
                patternRunAhead = 0.055;
                zoneNormY = patternWideY;
              }
              if (isBoxToBox || isMezzala) {
                patternRunAhead = Math.max(patternRunAhead, 0.105);
                zoneNormY = zoneNormY * 0.42 +
                  (player.baseNormY < 0.5 ? 0.38 : 0.62) * 0.58;
              }
            } else if (attackPattern.type === "centralCombination") {
              if (player.role === "ST") {
                var dropTargetX = clampSideNormX(ballNormX + direction * 0.055,
                  side, 0.12, 0.90);
                zoneNormX = zoneNormX * 0.34 + dropTargetX * 0.66;
                zoneNormY = zoneNormY * 0.52 + 0.50 * 0.48;
              } else if (player.role === "CAM" || player.role === "LAM" || player.role === "RAM") {
                var pocketTargetX = clampSideNormX(ballNormX + direction * 0.105,
                  side, 0.14, 0.90);
                zoneNormX = zoneNormX * 0.36 + pocketTargetX * 0.64;
                zoneNormY = zoneNormY * 0.42 + ballNormY * 0.58;
              } else if (player.role === "CM") {
                patternRunAhead = (isBoxToBox || isMezzala) ? 0.105 : 0.025;
                zoneNormY = zoneNormY * 0.56 + ballNormY * 0.44;
              }
              if (isWide) {
                zoneNormY = zoneNormY * 0.32 +
                  (playerOnPatternLane ? patternInsideY : patternWideY) * 0.68;
                patternRunAhead = Math.max(patternRunAhead, 0.045);
              }
            } else if (attackPattern.type === "switchPlay") {
              if (isWide) {
                patternRunAhead = playerOnPatternLane ? 0.035 : 0.135;
                zoneNormY = zoneNormY * 0.22 + patternWideY * 0.78;
              } else if (isFullBack && !playerOnPatternLane && profile.overlap !== "none") {
                patternRunAhead = 0.07;
                zoneNormY = patternWideY;
              } else if (player.role === "CAM" || isMidfielderRole(player.role)) {
                patternRunAhead = 0.035;
                zoneNormY = zoneNormY * 0.54 + 0.50 * 0.46;
              }
              if (player.role === "ST") patternRunAhead = Math.max(patternRunAhead, 0.08);
            } else if (attackPattern.type === "counterAttack") {
              if (isAttackerRole(player.role)) {
                patternRunAhead = player.role === "ST" ? 0.17 : (isWide ? 0.145 : 0.115);
                if (player.role === "ST") {
                  zoneNormY = zoneNormY * 0.38 + 0.50 * 0.62;
                } else if (isWide) {
                  zoneNormY = zoneNormY * 0.30 + patternChannelY * 0.70;
                }
              }
              if (isBoxToBox || isMezzala) {
                patternRunAhead = Math.max(patternRunAhead, 0.11);
                zoneNormY = zoneNormY * 0.44 +
                  (player.baseNormY < 0.5 ? 0.39 : 0.61) * 0.56;
              }
            } else if (attackPattern.type === "falseNineRotation") {
              if (player.role === "ST") {
                var falseNineCheckX = clampSideNormX(
                  ballNormX - direction * 0.070, side, 0.14, 0.82
                );
                zoneNormX = zoneNormX * 0.38 + falseNineCheckX * 0.62;
                zoneNormY = zoneNormY * 0.62 + 0.50 * 0.38;
              } else if (isWide) {
                if (playerOnPatternLane) {
                  zoneNormY = zoneNormY * 0.24 + patternWideY * 0.76;
                  patternRunAhead = 0.025;
                } else {
                  zoneNormY = zoneNormY * 0.28 + patternChannelY * 0.72;
                  patternRunAhead = 0.14;
                }
              } else if (player.role === "CAM" || player.role === "LAM" ||
                  player.role === "RAM") {
                zoneNormY = zoneNormY * 0.42 + patternChannelY * 0.58;
                patternRunAhead = 0.12;
              } else if (isBoxToBox || isMezzala) {
                zoneNormY = zoneNormY * 0.48 + 0.50 * 0.52;
                patternRunAhead = 0.085;
              }
            } else if (attackPattern.type === "overlapCutback") {
              if (isFullBack && playerOnPatternLane) {
                zoneNormY = patternWideY;
                patternRunAhead = 0.17;
              } else if (isWide && playerOnPatternLane) {
                zoneNormY = zoneNormY * 0.24 + patternInsideY * 0.76;
                patternRunAhead = 0.035;
              } else if (isWide) {
                var overlapFarPostY = player.baseNormY < 0.5 ? 0.43 : 0.57;
                zoneNormY = zoneNormY * 0.24 + overlapFarPostY * 0.76;
                patternRunAhead = 0.13;
              } else if (player.role === "ST") {
                zoneNormY = zoneNormY * 0.30 + patternChannelY * 0.70;
                patternRunAhead = 0.14;
              } else if (player.role === "CAM" || isMidfielderRole(player.role)) {
                zoneNormY = zoneNormY * 0.46 + 0.50 * 0.54;
                patternRunAhead = (isBoxToBox || isMezzala) ? 0.12 : 0.065;
              }
            } else if (attackPattern.type === "wideIsolation") {
              if (isWide && playerOnPatternLane) {
                zoneNormY = zoneNormY * 0.16 + patternWideY * 0.84;
                patternRunAhead = 0.075;
              } else if (isWide) {
                zoneNormY = zoneNormY * 0.25 + patternChannelY * 0.75;
                patternRunAhead = 0.13;
              } else if (isFullBack && playerOnPatternLane) {
                zoneNormY = zoneNormY * 0.30 + patternWideY * 0.70;
                patternRunAhead = 0.012;
              } else if (player.role === "ST") {
                zoneNormY = zoneNormY * 0.34 + patternChannelY * 0.66;
                patternRunAhead = 0.11;
              } else if (isBoxToBox || isMezzala) {
                zoneNormY = zoneNormY * 0.48 + 0.50 * 0.52;
                patternRunAhead = 0.075;
              }
            } else if (attackPattern.type === "earlyCrossing") {
              if (isWide && playerOnPatternLane) {
                zoneNormY = zoneNormY * 0.16 + patternWideY * 0.84;
                patternRunAhead = 0.045;
              } else if (isWide) {
                var earlyFarPostY = player.baseNormY < 0.5 ? 0.42 : 0.58;
                zoneNormY = zoneNormY * 0.22 + earlyFarPostY * 0.78;
                patternRunAhead = 0.16;
              } else if (isFullBack && playerOnPatternLane &&
                  profile.overlap !== "none") {
                zoneNormY = patternWideY;
                patternRunAhead = 0.13;
              } else if (player.role === "ST") {
                zoneNormY = zoneNormY * 0.30 + patternChannelY * 0.70;
                patternRunAhead = 0.16;
              } else if (isMidfielderRole(player.role)) {
                zoneNormY = zoneNormY * 0.44 + 0.50 * 0.56;
                patternRunAhead = (isBoxToBox || isMezzala) ? 0.13 : 0.075;
              }
            }
            if (patternRunAhead > 0) {
              var coordinatedRunX = clampSideNormX(
                ballNormX + direction * patternRunAhead, side, 0.12, 0.91
              );
              zoneNormX = direction > 0 ? Math.max(zoneNormX, coordinatedRunX) :
                Math.min(zoneNormX, coordinatedRunX);
            }
          }

          if (self._tfWallRun && self._tfWallRun.side === side &&
              self._tfWallRun.playerId === player.id &&
              self.matchSeconds <= self._tfWallRun.expiresAt) {
            var wallRunWorldX = self._tfWallRun.targetX;
            var wallRunOffsideLine = self.getOffsideLine(side);
            wallRunWorldX = direction > 0
              ? Math.min(wallRunWorldX, wallRunOffsideLine - 20)
              : Math.max(wallRunWorldX, wallRunOffsideLine + 20);
            zoneNormX = clampSideNormX(
              (wallRunWorldX - self.padX) / self.pitchWidth, side, 0.12, 0.91
            );
            zoneNormY = clamp((self._tfWallRun.targetY - self.padY) /
              self.pitchHeight, 0.12, 0.88);
          }

          if (isAttackerRole(player.role)) {
            var line = self.getOffsideLine(side);
            var forwardLimit = line - direction * 18;
            var targetX = self.padX + zoneNormX * self.pitchWidth;
            if (direction * (targetX - forwardLimit) > 0) {
              zoneNormX = clampSideNormX((forwardLimit - self.padX) / self.pitchWidth, side, 0.12, 0.91);
            }
          }
        } else {
          var lineShift = profile.lineHeight === 0.72 ? 0.035 :
            (profile.lineHeight === 0.30 ? -0.055 : 0);
          zoneNormX = clampSideNormX(zoneNormX + direction * lineShift, side, 0.11, 0.83);
          zoneNormY = 0.5 + (zoneNormY - 0.5) *
            (1 - profile.defensiveCompactness * 0.48) +
            (ballNormY - 0.5) * profile.lateralShiftY * 0.28;

          if (player.role === "CDM") {
            var ownGoalNorm = side === "home" ? 0.02 : 0.98;
            var screenX = ballNormX + (ownGoalNorm - ballNormX) * 0.27;
            zoneNormX = zoneNormX * 0.42 + screenX * 0.58;
            zoneNormY = zoneNormY * 0.44 + (ballNormY * 0.42 + 0.07) * 0.56;
          }
          if (isDefenderRole(player.role)) {
            zoneNormX = clampSideNormX(zoneNormX - direction * 0.025, side, 0.10, 0.82);
          }
        }

        var pressIndex = pressersBySide[side][player.id];
        var targetXWorld = self.padX + zoneNormX * self.pitchWidth;
        var targetYWorld = self.padY + zoneNormY * self.pitchHeight;
        if (pressIndex !== undefined && !hasTeamBall) {
          if (pressIndex === 0) {
            targetXWorld = self.ball.x; targetYWorld = self.ball.y;
          } else {
            var coverTarget = pressCoverTargetsBySide[side][player.id];
            if (coverTarget) { targetXWorld=coverTarget.x; targetYWorld=coverTarget.y; }
            else {
              var laneOffset=pressIndex===1?28:54;
              var verticalOffset=player.y<=self.ball.y?-34:34;
              targetXWorld=self.ball.x-direction*laneOffset;targetYWorld=self.ball.y+verticalOffset;
            }
          }
        }
        // Keep the centre-backs connected as the reference line. Full-backs may
        // still step out to press, but otherwise hold the same ball-relative line.
        if (!hasTeamBall && (player.role === "CB" ||
            ((player.role === "LB" || player.role === "RB") && pressIndex === undefined))) {
          var lineShape = defensiveLines[side];
          if (lineShape) {
            var playerDepth = side === "home" ? player.baseNormX : 1 - player.baseNormX;
            var slotOffset = playerDepth - lineShape.baseDepth;
            var alignedDepth = clamp(lineShape.depth + slotOffset, 0.10, 0.49);
            var alignedNormX = side === "home" ? alignedDepth : 1 - alignedDepth;
            targetXWorld = self.padX + alignedNormX * self.pitchWidth;
          }
        }
        // Once the team has possession, let each supporting player make a small,
        // attribute-aware adjustment toward a safer and more useful passing pocket.
        if (hasTeamBall && owner && player.role !== "GK") {
          var offBallTarget = self.getOffBallSpaceTarget(player, owner, targetXWorld, targetYWorld);
          targetXWorld = offBallTarget.x;
          targetYWorld = offBallTarget.y;
        }
        var activeCornerPlan = self._tfCornerRoutineActive;
        if (activeCornerPlan && self.matchSeconds <= activeCornerPlan.expiresAt &&
            player._tfCornerSetPieceTarget) {
          targetXWorld = player._tfCornerSetPieceTarget.x;
          targetYWorld = player._tfCornerSetPieceTarget.y;
        }
        var activeFreeKickPlan = self._tfFreeKickRoutineActive;
        if (activeFreeKickPlan && self.matchSeconds <= activeFreeKickPlan.expiresAt &&
            player._tfFreeKickSetPieceTarget) {
          targetXWorld = player._tfFreeKickSetPieceTarget.x;
          targetYWorld = player._tfFreeKickSetPieceTarget.y;
        }
        player.targetX = clamp(targetXWorld, self.padX + 18, self.padX + self.pitchWidth - 18);
        player.targetY = clamp(targetYWorld, self.padY + 18, self.padY + self.pitchHeight - 18);
      }

      var spacingPressIndex=pressersBySide[side][player.id];
      if(player.role!=="GK"&&spacingPressIndex!==0){
        var repelX=0,repelY=0,playerIndex=self.players.indexOf(player);
        for(var otherIndex=0;otherIndex<self.players.length;otherIndex+=1){
          var teammate=self.players[otherIndex];
          if(teammate.side!==side||teammate.id===player.id||teammate.role==="GK")continue;
          var awayX=player.x-teammate.x,awayY=player.y-teammate.y;
          var awayDistance=Math.hypot(awayX,awayY);
          var safeDistance=clamp(self.pitchHeight*0.135,54,62);
          if(awayDistance>=safeDistance)continue;
          if(awayDistance<0.5){
            var fallbackAngle=playerIndex<otherIndex?Math.PI/2:-Math.PI/2;
            awayX=Math.cos(fallbackAngle);awayY=Math.sin(fallbackAngle);awayDistance=1;
          }
          var repulsion=(safeDistance-awayDistance)/safeDistance;
          repelX+=(awayX/awayDistance)*repulsion;repelY+=(awayY/awayDistance)*repulsion;
        }
        var repelLength=Math.hypot(repelX,repelY);
        if(repelLength>0.001){
          var repelScale=Math.min(30,repelLength*26)/repelLength;
          player.targetX=clamp(player.targetX+repelX*repelScale,self.padX+18,self.padX+self.pitchWidth-18);
          player.targetY=clamp(player.targetY+repelY*repelScale,self.padY+18,self.padY+self.pitchHeight-18);
        }
      }
      var moveX=player.targetX-player.x,moveY=player.targetY-player.y;
      var moveDistance=Math.hypot(moveX,moveY);
      if(moveDistance>1){
        var workRateFactor=clamp(0.88+(player.workRate-50)*0.0024,0.82,1.10);
        var matchProgress=clamp(self.matchSeconds/Math.max(1,self.durationSeconds),0,1);
        var endurance=clamp((player.stamina||70)/100,0.25,1);
        var fatigueFactor=clamp(1-matchProgress*(1-endurance)*0.85,0.72,1);
        var pressSpeedFactor = pressIndex === 0 && !hasTeamBall ? 1.18 : 1;
        var dribbleBurstFactor = player.id === self.ball.ownerId &&
          player.dribbleBurstUntil > self.matchSeconds
          ? clamp(1 + ((player.acceleration || 65) - 65) * 0.0025, 1, 1.13) : 1;
        var stepDistance=Math.min(moveDistance,player.speed*profile.speedMult*workRateFactor*fatigueFactor*pressSpeedFactor*dribbleBurstFactor*dt);
        player.x+=(moveX/moveDistance)*stepDistance;player.y+=(moveY/moveDistance)*stepDistance;
      }
    });
  };

  MatchEngine.prototype.resolvePlayerOverlaps = function () {
    var inGoalHuddle = !!this.goalCelebration;
    var restart = this._tfRestart && this._tfRestart.type;
    var inSetPieceShape = !!this._tfCornerRoutineActive ||
      !!this._tfFreeKickRoutineActive || restart === "corner" || restart === "freeKick";
    // Normal play uses wider spacing. Preserve compact geometry for celebrations
    // and rehearsed set-piece positions, where nearby markers are intentional.
    var teammateDistance = inGoalHuddle ? 35 :
      (inSetPieceShape ? 36 : clamp(this.pitchHeight * 0.14, 54, 64));
    var opponentDistance = inGoalHuddle ? 31 :
      (inSetPieceShape ? 32 : clamp(this.pitchHeight * 0.09, 36, 44));
    var correctionFactor = inSetPieceShape || inGoalHuddle ? 0.88 : 0.94;
    for (var pass = 0; pass < 12; pass += 1) {
      for (var i = 0; i < this.players.length; i += 1) {
        var a = this.players[i];
        for (var j = i + 1; j < this.players.length; j += 1) {
          var b = this.players[j];
          var keeperA = a.role === "GK";
          var keeperB = b.role === "GK";
          if (keeperA && keeperB) continue;
          var minDistance = a.side === b.side ? teammateDistance : opponentDistance;
          var dx = a.x - b.x;
          var dy = a.y - b.y;
          var distance = Math.hypot(dx, dy);
          if (distance >= minDistance) continue;
          if (distance < 0.001) {
            var angle = (((i + 1) * 7 + (j + 1) * 13) % 16) * Math.PI / 8;
            dx = Math.cos(angle);
            dy = Math.sin(angle);
            distance = 1;
          }
          var ownerA = a.id === this.ball.ownerId;
          var ownerB = b.id === this.ball.ownerId;
          var weightA = keeperA ? 0 : (ownerA ? 0.12 : 0.50);
          var weightB = keeperB ? 0 : (ownerB ? 0.12 : 0.50);
          var weightTotal = weightA + weightB;
          if (weightTotal <= 0) continue;
          weightA /= weightTotal;
          weightB /= weightTotal;
          var correction = (minDistance - distance) * correctionFactor;
          var nx = dx / distance;
          var ny = dy / distance;
          var shiftAX = nx * correction * weightA;
          var shiftAY = ny * correction * weightA;
          var shiftBX = -nx * correction * weightB;
          var shiftBY = -ny * correction * weightB;
          a.x = clamp(a.x + shiftAX, this.padX + 16, this.padX + this.pitchWidth - 16);
          a.y = clamp(a.y + shiftAY, this.padY + 16, this.padY + this.pitchHeight - 16);
          b.x = clamp(b.x + shiftBX, this.padX + 16, this.padX + this.pitchWidth - 16);
          b.y = clamp(b.y + shiftBY, this.padY + 16, this.padY + this.pitchHeight - 16);
          if (!keeperA) {
            a.targetX = clamp(a.targetX + shiftAX, this.padX + 16, this.padX + this.pitchWidth - 16);
            a.targetY = clamp(a.targetY + shiftAY, this.padY + 16, this.padY + this.pitchHeight - 16);
          }
          if (!keeperB) {
            b.targetX = clamp(b.targetX + shiftBX, this.padX + 16, this.padX + this.pitchWidth - 16);
            b.targetY = clamp(b.targetY + shiftBY, this.padY + 16, this.padY + this.pitchHeight - 16);
          }
        }
      }
    }
  };

  var tfMatchOriginalMovement = MatchEngine.prototype.updatePlayersMovement;
  MatchEngine.prototype.updatePlayersMovement = function (dt) {
    var self = this;
    var safeDelta = clamp(Number(dt) || 0, 0, 0.05);
    var paused = this.resetCooldown > 0 || this.matchSeconds >= this.durationSeconds;
    var before = this.players.map(function (player) {
      return { x: player.x, y: player.y };
    });

    tfMatchOriginalMovement.call(this, dt);
    this.resolvePlayerOverlaps();

    this.players.forEach(function (player, index) {
      if (safeDelta > 0) {
        player._tfMoveVx = (player.x - before[index].x) / safeDelta;
        player._tfMoveVy = (player.y - before[index].y) / safeDelta;
      } else {
        player._tfMoveVx = 0;
        player._tfMoveVy = 0;
      }
    });

    if (paused || safeDelta <= 0) return;
    var gameMinutes = safeDelta * this.timeScale / 60;
    this.players.forEach(function (player, index) {
      var stamina = Number(player.stamina);
      if (!isFinite(stamina)) stamina = 75;
      var drainRate = 0.005;

      if (player.role !== "GK") {
        var moved = Math.hypot(
          player.x - before[index].x,
          player.y - before[index].y
        );
        var movementCapacity = Math.max(1, (Number(player.speed) || 140) * safeDelta);
        var effort = clamp(moved / movementCapacity, 0, 1.1);
        var instructions = self.tactics[player.side] &&
          self.tactics[player.side].instructions;
        var defence = instructions && instructions.defence ? instructions.defence : {};
        var press = defence.press || "medium";
        var pressMultiplier = press === "veryHigh" ? 1.48 :
          (press === "high" ? 1.26 : (press === "low" ? 0.84 : 1));
        var workRate = clamp(0.90 + ((Number(player.workRate) || 70) - 70) * 0.004,
          0.76, 1.10);
        var carrierMultiplier = player.id === self.ball.ownerId ? 1.08 : 1;
        drainRate = (0.012 + effort * 0.14) *
          pressMultiplier * workRate * carrierMultiplier;
      }

      player.stamina = clamp(stamina - gameMinutes * drainRate, 25, 100);
    });
  };

  MatchEngine.prototype.setSelectedPlayer = function (playerId) {
    var player = this.getPlayerById(playerId);
    this.selectedPlayerId = player ? player.id : null;
    if (this.canvas) this.draw();
    return player;
  };


  // Match presentation features: individual match records, replay capture and half-time.
  function tfBlankPlayerMatchStats() {
    return {goals:0,assists:0,shots:0,shotsOnTarget:0,passes:0,completedPasses:0,
      tackles:0,interceptions:0,saves:0,dribblesAttempted:0,dribblesCompleted:0,dribblesLost:0};
  }
  function tfEnsurePlayerMatchStats(player) {
    if (!player) return null;
    if (!player.matchStats) player.matchStats=tfBlankPlayerMatchStats();
    return player.matchStats;
  }
  MatchEngine.prototype.captureReplayFrame=function(){
    return {
      players:this.players.map(function(p){return{id:p.id,side:p.side,number:p.number,name:p.name,role:p.role,x:p.x,y:p.y};}),
      ball:{x:this.ball.x,y:this.ball.y,z:this.ball.z||0,ownerId:this.ball.ownerId,inFlight:!!this.ball.inFlight}
    };
  };
  MatchEngine.prototype.recordReplayFrame=function(){
    if(this.replayActive||this.statusText!=="Матч идёт")return false;
    this.replayHistory=this.replayHistory||[];
    this.replayHistory.push(this.captureReplayFrame());
    if(this.replayHistory.length>36)this.replayHistory.shift();
    return true;
  };
  function tfGetElapsedMatchMinute(match) {
    var seconds = Number(match && match.matchSeconds);
    if (isFinite(seconds)) return clamp(Math.floor(seconds / 60), 0, 90);
    var displayedMinute = match && typeof match.getMinute === "function" ? Number(match.getMinute()) || 0 : 0;
    return clamp(Math.round(displayedMinute) - 1, 0, 90);
  }
  var tfOriginalCreateTeamsWithMatchStats=MatchEngine.prototype.createTeams;
  MatchEngine.prototype.createTeams=function(homePlayers,awayPlayers){
    tfOriginalCreateTeamsWithMatchStats.call(this,homePlayers,awayPlayers);
    this.players.forEach(function(player){tfEnsurePlayerMatchStats(player);player.matchEntryMinute=0;player.matchExitMinute=null;});
    this.matchPlayers=this.players.slice();
    this.replayHistory=[];this.lastGoalReplay=[];this.lastGoal=null;this.goalReplays=[];
    this.replayCaptureAccumulator=0;this.replayFrameInterval=0.10;
    this.replayActive=false;this.replayElapsed=0;this.replayFrameIndex=0;this.replayFramesActive=null;
    this.halftimeReached=false;this.secondHalf=false;this.lastAssistCandidate=null;
    this.recordReplayFrame();
  };
  var tfOriginalSubstituteForMatchStats=MatchEngine.prototype.substitutePlayer;
  MatchEngine.prototype.substitutePlayer=function(side,outgoingId,incoming){
    var priorRecord = incoming && incoming.playerId !== undefined && incoming.playerId !== null
      ? (this.matchPlayers || []).find(function(p){
          return p.side===side && p.playerId !== undefined && String(p.playerId)===String(incoming.playerId);
        }) : null;
    var outgoingRecord=(this.matchPlayers||[]).find(function(p){return p.side===side&&p.id===outgoingId;});
    var substitutionMinute=tfGetElapsedMatchMinute(this);
    var changed=tfOriginalSubstituteForMatchStats.call(this,side,outgoingId,incoming);
    if(!changed)return changed;
    if(outgoingRecord&&outgoingRecord.matchExitMinute===null)outgoingRecord.matchExitMinute=substitutionMinute;
    var replacement=this.players.find(function(p){
      return p.side===side && p.id!==outgoingId &&
        (incoming && incoming.playerId !== undefined && incoming.playerId !== null
          ? String(p.playerId)===String(incoming.playerId)
          : p.number===Number(incoming.number||p.number));
    });
    if(replacement){
      if(priorRecord && priorRecord.matchStats) replacement.matchStats=priorRecord.matchStats;
      tfEnsurePlayerMatchStats(replacement);
      this.matchPlayers=this.matchPlayers||[];
      if(priorRecord){
        var priorIndex=this.matchPlayers.indexOf(priorRecord);
        if(priorIndex>=0)this.matchPlayers[priorIndex]=replacement;
        else if(this.matchPlayers.indexOf(replacement)<0)this.matchPlayers.push(replacement);
      }else if(this.matchPlayers.indexOf(replacement)<0){this.matchPlayers.push(replacement);}
      if(!priorRecord)replacement.matchEntryMinute=substitutionMinute;
      replacement.matchExitMinute=null;
    }
    return changed;
  };
  var tfOriginalGetSnapshotWithPlayerStats=MatchEngine.prototype.getSnapshot;
  MatchEngine.prototype.getSnapshot=function(){
    var snapshot=tfOriginalGetSnapshotWithPlayerStats.call(this);
    var roster=Array.isArray(this.matchPlayers)?this.matchPlayers:this.players;
    var currentMatchMinute=tfGetElapsedMatchMinute(this);
    snapshot.playerStats=roster.map(function(player){
      var s=tfEnsurePlayerMatchStats(player);
      var rating=clamp(6+s.goals*1.6+s.assists+s.shotsOnTarget*.08+s.completedPasses*.006+
        s.tackles*.08+s.interceptions*.08+s.saves*.28+s.dribblesCompleted*.12-s.dribblesLost*.05,4.5,10);
      var entryMinute=Math.max(0,Number(player.matchEntryMinute)||0);
      var exitMinute=player.matchExitMinute===null||player.matchExitMinute===undefined?currentMatchMinute:Number(player.matchExitMinute);
      var minutesPlayed=Math.max(0,Math.min(120,Math.round(exitMinute-entryMinute)));
      return{id:player.id,playerId:player.playerId||null,side:player.side,number:player.number,name:player.name,
        minutesPlayed:minutesPlayed,role:player.tacticalRole||player.role||player.slot||"—",
        goals:s.goals,assists:s.assists,shots:s.shots,shotsOnTarget:s.shotsOnTarget,
        passes:s.passes,completedPasses:s.completedPasses,tackles:s.tackles,
        interceptions:s.interceptions,saves:s.saves,dribblesAttempted:s.dribblesAttempted,
        dribblesCompleted:s.dribblesCompleted,dribblesLost:s.dribblesLost,
        rating:Number(rating.toFixed(1))};
    });
    snapshot.hasGoalReplay=!!(this.lastGoalReplay&&this.lastGoalReplay.length>1);
    snapshot.lastGoal=this.lastGoal?Object.assign({},this.lastGoal):null;
    snapshot.goalReplays=(this.goalReplays||[]).map(function(item,index){
      return {index:index,minute:item.goal.minute,side:item.goal.side,scorer:item.goal.scorer,assist:item.goal.assist||""};
    });
    snapshot.isSecondHalf=this.secondHalf===true;
    return snapshot;
  };
  var tfOriginalGetMinuteWithHalftime=MatchEngine.prototype.getMinute;
  MatchEngine.prototype.getMinute=function(){
    if(this.statusText==="Перерыв"||(this.halftimeReached&&!this.secondHalf))return 45;
    return tfOriginalGetMinuteWithHalftime.call(this);
  };
  var tfOriginalUpdateWithHalftime=MatchEngine.prototype.update;
  MatchEngine.prototype.update=function(dt){
    if(this.statusText==="Перерыв"||this.statusText==="Матч завершён"||this.replayActive)return;
    var safeDt=clamp(dt===undefined?1/60:Number(dt),.001,.05);
    var halftimeAt=this.durationSeconds/2;
    if(!this.secondHalf&&!this.halftimeReached&&this.matchSeconds<halftimeAt&&
       this.matchSeconds+safeDt*this.timeScale>=halftimeAt){
      var remaining=halftimeAt-this.matchSeconds;
      tfOriginalUpdateWithHalftime.call(this,remaining/Math.max(1,this.timeScale));
      this.matchSeconds=halftimeAt;this.halftimeReached=true;this.statusText="Перерыв";
      this.actionCooldown=0;this.recordEvent("Свисток на перерыв");return;
    }
    tfOriginalUpdateWithHalftime.call(this,dt);
    if(this.statusText==="Матч идёт"){
      this.replayCaptureAccumulator=(this.replayCaptureAccumulator||0)+safeDt;
      while(this.replayCaptureAccumulator>=this.replayFrameInterval){
        this.replayCaptureAccumulator-=this.replayFrameInterval;
        this.recordReplayFrame();
      }
    }
  };
  MatchEngine.prototype.resumeSecondHalf=function(){
    if(!this.halftimeReached||this.secondHalf||this.statusText!=="Перерыв")return false;
    this.secondHalf=true;this.statusText="Матч идёт";
    this.lastAssistCandidate=null;
    this.resetPositionsForKickoff("away");this.actionCooldown=.55;
    this.recordEvent("Начался второй тайм");return true;
  };
  var tfOriginalPerformPassWithPlayerStats=MatchEngine.prototype.performPass;
  MatchEngine.prototype.performPass=function(passer){
    var side=passer&&passer.side,before=side&&this.stats[side]?this.stats[side].passes:0;
    var result=tfOriginalPerformPassWithPlayerStats.call(this,passer);
    var after=side&&this.stats[side]?this.stats[side].passes:before;
    if(passer&&after>before)tfEnsurePlayerMatchStats(passer).passes+=after-before;
    return result;
  };
  var tfOriginalPerformShotWithPlayerStats=MatchEngine.prototype.performShot;
  MatchEngine.prototype.performShot=function(shooter){
    var side=shooter&&shooter.side;
    var shots=side&&this.stats[side]?this.stats[side].shots:0;
    var onTarget=side&&this.stats[side]?this.stats[side].onTarget:0;
    var result=tfOriginalPerformShotWithPlayerStats.call(this,shooter);
    if(shooter&&this.stats[side]){
      var s=tfEnsurePlayerMatchStats(shooter);
      s.shots+=Math.max(0,this.stats[side].shots-shots);
      s.shotsOnTarget+=Math.max(0,this.stats[side].onTarget-onTarget);
    }
    return result;
  };
  var tfOriginalAttemptDribbleWithPlayerStats=MatchEngine.prototype.attemptDribbleMove;
  MatchEngine.prototype.attemptDribbleMove=function(carrier,defender,pressureDistance){
    var side=carrier&&carrier.side;
    var a=side&&this.stats[side]?this.stats[side].dribblesAttempted:0;
    var c=side&&this.stats[side]?this.stats[side].dribblesCompleted:0;
    var l=side&&this.stats[side]?this.stats[side].dribblesLost:0;
    var result=tfOriginalAttemptDribbleWithPlayerStats.call(this,carrier,defender,pressureDistance);
    if(carrier&&this.stats[side]){
      var s=tfEnsurePlayerMatchStats(carrier);
      s.dribblesAttempted+=Math.max(0,this.stats[side].dribblesAttempted-a);
      s.dribblesCompleted+=Math.max(0,this.stats[side].dribblesCompleted-c);
      s.dribblesLost+=Math.max(0,this.stats[side].dribblesLost-l);
    }
    return result;
  };
  var tfOriginalResolveBallArrivalWithMatchStats=MatchEngine.prototype.resolveBallArrival;
  MatchEngine.prototype.resolveBallArrival=function(){
    var action=this.pendingAction,oldHomeGoals=this.score.home,oldAwayGoals=this.score.away;
    var oldHomeSaves=this.stats.home.saves,oldAwaySaves=this.stats.away.saves;
    var replayBeforeGoal=this.captureReplayFrame(),oldEvent=this.lastEvent;
    tfOriginalResolveBallArrivalWithMatchStats.call(this);
    if(action&&action.type==="pass"&&action.passer&&action.target){
      if(this.ball.ownerId===action.target.id){
        tfEnsurePlayerMatchStats(action.passer).completedPasses+=1;
        this.lastAssistCandidate={side:action.passer.side,player:action.passer,matchSeconds:this.matchSeconds};
      }else if(this.lastAssistCandidate&&this.lastAssistCandidate.side===action.passer.side){
        this.lastAssistCandidate=null;
      }
    }
    var saveDelta=(this.stats.home.saves-oldHomeSaves)+(this.stats.away.saves-oldAwaySaves);
    if(saveDelta>0&&action&&action.type==="shot"){
      var keeper=action.gk||this.players.find(function(p){return p.side!==action.shooter.side&&p.role==="GK";});
      if(keeper)tfEnsurePlayerMatchStats(keeper).saves+=saveDelta;
    }
    var scoredSide=this.score.home>oldHomeGoals?"home":(this.score.away>oldAwayGoals?"away":null);
    if(scoredSide&&action&&action.type==="shot"&&action.shooter){
      tfEnsurePlayerMatchStats(action.shooter).goals+=1;
      var assistName="";
      if(this.lastAssistCandidate&&this.lastAssistCandidate.side===scoredSide&&
         this.matchSeconds-this.lastAssistCandidate.matchSeconds<=12*60){
        var assistPlayer=this.lastAssistCandidate.player;
        if(assistPlayer&&assistPlayer.id!==action.shooter.id){
          tfEnsurePlayerMatchStats(assistPlayer).assists+=1;assistName=assistPlayer.name;
        }
      }
      var frames=(this.replayHistory||[]).slice();frames.push(replayBeforeGoal);
      if(frames.length<2)frames.unshift(replayBeforeGoal);
      var goalReplayFrames=frames.slice(-36);
      var goalReplayInfo={minute:this.getMinute(),side:scoredSide,scorer:action.shooter.name,assist:assistName};
      this.lastGoalReplay=goalReplayFrames;
      this.lastGoal=goalReplayInfo;
      this.goalReplays=this.goalReplays||[];
      this.goalReplays.push({goal:Object.assign({},goalReplayInfo),frames:goalReplayFrames.slice()});
      if(this.goalReplays.length>12)this.goalReplays.shift();
      this.lastAssistCandidate=null;
    }else if(action&&action.type==="shot"){
      // A saved or missed shot ends the previous assist opportunity.
      this.lastAssistCandidate=null;
    }
    if(this.lastEvent!==oldEvent&&this.ball.ownerId){
      var newOwner=this.getPlayerById(this.ball.ownerId);
      if(newOwner&&this.lastEvent.indexOf("Перехват:")>=0)tfEnsurePlayerMatchStats(newOwner).interceptions+=1;
      else if(newOwner&&this.lastEvent.indexOf("Отбор:")>=0)tfEnsurePlayerMatchStats(newOwner).tackles+=1;
    }
  };
  var tfOriginalStepWithReplay=MatchEngine.prototype.step;
  MatchEngine.prototype.step=function(dt){
    if(this.replayActive){
      var elapsed=clamp(Number(dt)||1/60,.001,.20);
      this.replayElapsed+=elapsed;
      var frames=this.replayFramesActive||this.lastGoalReplay||[],duration=Math.max(.10,(frames.length-1)*this.replayFrameInterval);
      this.replayFrameIndex=Math.min(Math.max(0,frames.length-1),
        Math.floor(this.replayElapsed/duration*Math.max(0,frames.length-1)));
      if(this.replayElapsed>=duration){this.replayActive=false;this.replayFrameIndex=0;this.replayFramesActive=null;}
      this.draw();return;
    }
    if(this.statusText==="Перерыв"){this.draw();return;}
    return tfOriginalStepWithReplay.call(this,dt);
  };
  MatchEngine.prototype.playLastGoalReplay=function(index){
    var clip=typeof index==="number"&&this.goalReplays&&this.goalReplays[index]
      ? this.goalReplays[index].frames : this.lastGoalReplay;
    if(!clip||clip.length<2||this.replayActive)return false;
    this.replayFramesActive=clip;
    this.replayElapsed=0;this.replayFrameIndex=0;this.replayActive=true;return true;
  };
  var tfOriginalDrawWithReplay=MatchEngine.prototype.draw;
  MatchEngine.prototype.draw=function(){
    var replayFrames=this.replayFramesActive||this.lastGoalReplay;
    if(!this.replayActive||!replayFrames||!replayFrames.length)return tfOriginalDrawWithReplay.call(this);
    var frame=replayFrames[this.replayFrameIndex]||replayFrames[replayFrames.length-1];
    var livePlayers=this.players,liveBall=this.ball;
    this.players=frame.players.map(function(p){return Object.assign({},p);});
    this.ball=Object.assign({},this.ball,frame.ball);
    try{return tfOriginalDrawWithReplay.call(this);}finally{this.players=livePlayers;this.ball=liveBall;}
  };

  MatchEngine.prototype.aiVersion = "0.25.0-individual-dribble-skills";


  // Match rules layer: set pieces, fouls, discipline and event history.
  function tfRulesOtherSide(side) {
    return side === "home" ? "away" : "home";
  }
  function tfRulesGetSetPieceConfig(engine, side) {
    var tactics = engine && engine.tactics && engine.tactics[side] || {};
    var instructions = tactics.instructions || {};
    return Object.assign({}, instructions.setPieces || {}, tactics.setPieces || {});
  }
  function tfRulesEnsureSideStats(engine) {
    ["home", "away"].forEach(function (side) {
      if (!engine.stats[side]) return;
      ["corners", "freeKicks", "throwIns", "penalties", "yellowCards", "redCards", "fouls"].forEach(function (key) {
        if (!isFinite(Number(engine.stats[side][key]))) engine.stats[side][key] = 0;
      });
    });
  }
  function tfRulesEnsurePlayerStats(player) {
    var stats = tfEnsurePlayerMatchStats(player);
    if (!stats) return null;
    ["yellowCards", "redCards", "foulsCommitted", "foulsSuffered"].forEach(function (key) {
      if (!isFinite(Number(stats[key]))) stats[key] = 0;
    });
    return stats;
  }
  function tfRulesPushEvent(engine, type, side, player, text) {
    if (!engine.matchEvents) engine.matchEvents = [];
    var event = {
      minute: engine.getMinute(),
      type: String(type || "event"),
      side: side === "home" || side === "away" ? side : null,
      playerId: player && player.id ? player.id : null,
      playerName: player && player.name ? String(player.name) : "",
      number: player && player.number ? Number(player.number) : null,
      text: String(text || "")
    };
    engine.matchEvents.push(event);
    if (engine.matchEvents.length > 80) engine.matchEvents.shift();
    return event;
  }
  function tfRulesLegacyEventType(text) {
    var value = String(text || "");
    if (value.indexOf("ГОЛ!") >= 0) return "goal";
    if (value.indexOf("Удар по воротам:") >= 0) return "shot";
    if (value.indexOf("Сейв вратаря:") >= 0) return "save";
    if (value.indexOf("Перехват:") >= 0) return "interception";
    if (value.indexOf("Отбор:") >= 0 || value.indexOf("Потеря после финта:") >= 0) return "tackle";
    return "";
  }

  var tfRulesOriginalCreateTeams = MatchEngine.prototype.createTeams;
  MatchEngine.prototype.createTeams = function (homePlayers, awayPlayers) {
    tfRulesOriginalCreateTeams.call(this, homePlayers, awayPlayers);
    tfRulesEnsureSideStats(this);
    (this.matchPlayers || this.players || []).forEach(tfRulesEnsurePlayerStats);
    this.matchEvents = [];
    this._tfRestart = null;
    this._tfCornerRoutineActive = null;
    this._tfFreeKickRoutineActive = null;
    this._tfLastFoulAt = -100000;
  };

  var tfRulesOriginalRecordEvent = MatchEngine.prototype.recordEvent;
  MatchEngine.prototype.recordEvent = function (text) {
    if (!this._tfWritingStructuredEvent && this.matchEvents) {
      var type = tfRulesLegacyEventType(text);
      if (type) {
        var value = String(text || "");
        var roster = this.matchPlayers || this.players || [];
        var actor = roster.find(function (player) {
          return player && player.name && value.indexOf(player.name) >= 0;
        }) || null;
        tfRulesPushEvent(this, type, actor ? actor.side : null, actor, value);
      }
    }
    return tfRulesOriginalRecordEvent.call(this, text);
  };
  MatchEngine.prototype.recordMatchEvent = function (type, side, player, text) {
    tfRulesPushEvent(this, type, side, player, text);
    this._tfWritingStructuredEvent = true;
    try {
      return tfRulesOriginalRecordEvent.call(this, text);
    } finally {
      this._tfWritingStructuredEvent = false;
    }
  };

  MatchEngine.prototype.getCornerAerialScore = function (player) {
    if (!player) return 0;
    var heading = Number(player.heading) || Number(player.rating) || 60;
    var jumping = Number(player.jumping) || Number(player.rating) || 60;
    var strength = Number(player.strength) || Number(player.rating) || 60;
    var anticipation = Number(player.anticipation) || Number(player.rating) || 60;
    var positioning = Number(player.positioning) || Number(player.rating) || 60;
    return heading * 0.34 + jumping * 0.28 + strength * 0.18 +
      anticipation * 0.12 + positioning * 0.08;
  };

  MatchEngine.prototype.getCornerDeliveryScore = function (player) {
    if (!player) return 0;
    var corners = Number(player.corners) || Number(player.crossing) || 60;
    var crossing = Number(player.crossing) || Number(player.passing) || 60;
    var passing = Number(player.passing) || 60;
    var vision = Number(player.vision) || 60;
    var technique = Number(player.technique) || 60;
    return corners * 0.42 + crossing * 0.28 + passing * 0.13 +
      vision * 0.10 + technique * 0.07;
  };

  MatchEngine.prototype.createCornerRoutine = function (side, spot, taker) {
    if ((side !== "home" && side !== "away") || !taker) return null;
    var attack = this.tactics[side] && this.tactics[side].instructions
      ? this.tactics[side].instructions.attack || {} : {};
    var setPieces = tfRulesGetSetPieceConfig(this, side);
    var routineAliases = {
      near: "nearPost", far: "farPost", penalty: "penaltySpot",
      nearPost: "nearPost", farPost: "farPost", penaltySpot: "penaltySpot", short: "short"
    };
    var requestedRoutine = String(setPieces.cornerRoutine || attack.cornerRoutine || "near");
    var routine = routineAliases[requestedRoutine] || "nearPost";
    var requestedDelivery = String(setPieces.cornerDelivery || attack.cornerDelivery || "auto").toLowerCase();
    if (requestedDelivery !== "inswing" && requestedDelivery !== "outswing") {
      requestedDelivery = "auto";
    }
    var upperCorner = Number(spot.y) < this.height / 2;
    var foot = String(taker.preferredFoot || "right").toLowerCase();
    var delivery = requestedDelivery === "auto"
      ? (((upperCorner && foot === "right") || (!upperCorner && foot === "left"))
        ? "inswing" : "outswing")
      : requestedDelivery;
    var direction = side === "home" ? 1 : -1;
    var goal = this.getGoalCenter(side);
    var midY = this.height / 2;
    var laneSign = upperCorner ? -1 : 1;
    var nearY = clamp(midY + laneSign * this.goalHalfHeight * 1.05,
      this.padY + 28, this.padY + this.pitchHeight - 28);
    var farY = clamp(midY - laneSign * this.goalHalfHeight * 1.05,
      this.padY + 28, this.padY + this.pitchHeight - 28);
    var targetX = goal.x - direction * this.pitchWidth *
      (routine === "nearPost" ? 0.085 :
        (routine === "farPost" ? 0.145 : 0.115));
    var targetY = routine === "nearPost" ? nearY :
      (routine === "farPost" ? farY : midY);
    var targetPoint = {
      x: clamp(targetX, this.padX + 26, this.padX + this.pitchWidth - 26),
      y: targetY
    };
    var attackers = this.players.filter(function (player) {
      return player.side === side && player.role !== "GK" &&
        player.id !== taker.id && !player.sentOff;
    }).sort(function (a, b) {
      return this.getCornerAerialScore(b) - this.getCornerAerialScore(a);
    }.bind(this));
    var defenders = this.players.filter(function (player) {
      return player.side !== side && player.role !== "GK" && !player.sentOff;
    }).sort(function (a, b) {
      return this.getCornerAerialScore(b) - this.getCornerAerialScore(a);
    }.bind(this));
    var shortPoint = {
      x: clamp(spot.x - direction * this.pitchWidth * 0.055,
        this.padX + 20, this.padX + this.pitchWidth - 20),
      y: clamp(spot.y + (upperCorner ? 1 : -1) * this.pitchHeight * 0.085,
        this.padY + 20, this.padY + this.pitchHeight - 20)
    };
    var shortTarget = attackers.slice().sort(function (a, b) {
      var scoreA = Math.hypot(a.x - shortPoint.x, a.y - shortPoint.y) -
        (Number(a.passing) || 60) * 0.12 - (Number(a.firstTouch) || 60) * 0.08;
      var scoreB = Math.hypot(b.x - shortPoint.x, b.y - shortPoint.y) -
        (Number(b.passing) || 60) * 0.12 - (Number(b.firstTouch) || 60) * 0.08;
      return scoreA - scoreB;
    })[0] || null;
    return {
      side: side,
      takerId: taker.id,
      cornerSide: upperCorner ? "upper" : "lower",
      routine: routine,
      delivery: delivery,
      direction: direction,
      targetPoint: targetPoint,
      shortPoint: shortPoint,
      primaryTarget: attackers[0] || null,
      shortTarget: shortTarget,
      attackers: attackers,
      defenders: defenders,
      createdAt: this.matchSeconds,
      expiresAt: this.matchSeconds + 8
    };
  };

  MatchEngine.prototype.positionCornerRoutine = function (plan, taker, spot) {
    if (!plan || !taker || !spot) return false;
    var self = this;
    var side = plan.side;
    var direction = plan.direction;
    var goal = this.getGoalCenter(side);
    var midY = this.padY + this.pitchHeight / 2;
    var minPlayerSpacing = Math.max(28, Math.min(34, this.pitchHeight * 0.066));
    var occupied = [];
    var attackingPositions = [];
    var defendingPositions = [];

    // A set-piece routine owns every target until the delivery resolves. Clear
    // stale assignments first so a second corner cannot inherit the previous shape.
    this.players.forEach(function (player) {
      player._tfCornerSetPieceTarget = null;
    });

    function distanceBetween(a, b) {
      return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function isClear(point, minimumDistance) {
      var required = Number(minimumDistance) || minPlayerSpacing;
      for (var i = 0; i < occupied.length; i += 1) {
        if (distanceBetween(point, occupied[i]) < required) return false;
      }
      return true;
    }

    function place(player, point) {
      if (!player || !point) return false;
      var x = clamp(point.x, self.padX + 18, self.padX + self.pitchWidth - 18);
      var y = clamp(point.y, self.padY + 18, self.padY + self.pitchHeight - 18);
      player.x = x;
      player.y = y;
      player.targetX = x;
      player.targetY = y;
      player._tfCornerSetPieceTarget = { x: x, y: y };
      occupied.push({ x: x, y: y, player: player });
      return true;
    }

    function createSlotGrid(depthFractions, lateralFractions, rowStagger) {
      var slots = [];
      depthFractions.forEach(function (depth, rowIndex) {
        lateralFractions.forEach(function (lateral) {
          var stagger = rowIndex % 2 === 0 ? 0 : rowStagger;
          slots.push({
            x: clamp(
              goal.x - direction * self.pitchWidth * depth,
              self.padX + 24,
              self.padX + self.pitchWidth - 24
            ),
            y: clamp(
              midY + self.pitchHeight * lateral + stagger,
              self.padY + 24,
              self.padY + self.pitchHeight - 24
            ),
            row: rowIndex
          });
        });
      });
      return slots;
    }

    // The goalkeeper and corner taker are fixed reference points. All other
    // players must receive a target at least one visible token-width away.
    place(taker, spot);
    var defendingGoal = this.getOwnGoalCenter(tfRulesOtherSide(side));
    var keeper = this.players.find(function (player) {
      return player.side !== side && player.role === "GK";
    });
    if (keeper) {
      place(keeper, {
        x: defendingGoal.x + (side === "home" ? 1 : -1) * 18,
        y: midY
      });
    }

    var target = plan.targetPoint;
    var shortTarget = plan.shortTarget;
    if (plan.routine === "short" && shortTarget && plan.shortPoint) {
      place(shortTarget, plan.shortPoint);
    } else if (plan.primaryTarget) {
      place(plan.primaryTarget, target);
    }

    // Five lanes across the penalty area and several staggered depth lines
    // replace the old seven fixed positions. The third and later lines are
    // deliberate reserve-ball / edge-of-box positions, not duplicate fallbacks.
    var attackingSlots = createSlotGrid(
      [0.065, 0.145, 0.225, 0.305, 0.385],
      [-0.20, -0.10, 0, 0.10, 0.20],
      this.pitchHeight * 0.035
    );
    plan.attackers.forEach(function (player) {
      if (!player || player._tfCornerSetPieceTarget) return;
      var slot = null;
      for (var i = 0; i < attackingSlots.length; i += 1) {
        if (isClear(attackingSlots[i])) {
          slot = attackingSlots[i];
          break;
        }
      }
      if (!slot) {
        // Extremely narrow custom pitches still get a deterministic fallback
        // grid with more lateral lanes rather than stacking players on one point.
        var fallbackSlots = createSlotGrid(
          [0.42, 0.48, 0.54, 0.60],
          [-0.30, -0.225, -0.15, -0.075, 0, 0.075, 0.15, 0.225, 0.30],
          self.pitchHeight * 0.025
        );
        for (var fallbackIndex = 0; fallbackIndex < fallbackSlots.length; fallbackIndex += 1) {
          if (isClear(fallbackSlots[fallbackIndex])) {
            slot = fallbackSlots[fallbackIndex];
            break;
          }
        }
      }
      if (slot && place(player, slot)) {
        attackingPositions.push({ x: player.x, y: player.y, player: player });
      }
    });
    if (plan.primaryTarget && plan.primaryTarget._tfCornerSetPieceTarget &&
        !attackingPositions.some(function (entry) { return entry.player === plan.primaryTarget; })) {
      attackingPositions.unshift({
        x: plan.primaryTarget.x,
        y: plan.primaryTarget.y,
        player: plan.primaryTarget
      });
    }
    if (plan.routine === "short" && shortTarget && shortTarget._tfCornerSetPieceTarget &&
        !attackingPositions.some(function (entry) { return entry.player === shortTarget; })) {
      attackingPositions.unshift({ x: shortTarget.x, y: shortTarget.y, player: shortTarget });
    }

    // Defenders use a finer, interleaved grid. Candidate points are ranked by
    // distance to the nearest attacker, then rejected if they would overlap any
    // already-positioned attacker, goalkeeper, taker or defender.
    var defendingSlots = createSlotGrid(
      [0.105, 0.185, 0.265, 0.345, 0.425],
      [-0.24, -0.16, -0.08, 0, 0.08, 0.16, 0.24],
      this.pitchHeight * 0.04
    );
    var rowLimit = Math.max(4, Math.ceil(plan.defenders.length / 2));
    var defendersPlaced = 0;
    for (var row = 0; row < 5 && defendersPlaced < plan.defenders.length; row += 1) {
      var rowCandidates = defendingSlots.filter(function (candidate) {
        return candidate.row === row;
      }).map(function (candidate) {
        var nearest = Infinity;
        attackingPositions.forEach(function (attacker) {
          nearest = Math.min(nearest, distanceBetween(candidate, attacker));
        });
        return { point: candidate, nearestAttacker: nearest };
      }).sort(function (a, b) {
        return a.nearestAttacker - b.nearestAttacker;
      });
      var placedInRow = 0;
      for (var candidateIndex = 0;
           candidateIndex < rowCandidates.length &&
           placedInRow < rowLimit &&
           defendersPlaced < plan.defenders.length;
           candidateIndex += 1) {
        var candidate = rowCandidates[candidateIndex].point;
        if (!isClear(candidate)) continue;
        var defender = plan.defenders[defendersPlaced];
        if (place(defender, candidate)) {
          defendingPositions.push({ x: defender.x, y: defender.y, player: defender });
          defendersPlaced += 1;
          placedInRow += 1;
        }
      }
    }

    // Keep an emergency fallback for unusual custom team sizes. It searches
    // progressively deeper rows and never reuses a coordinate.
    if (defendersPlaced < plan.defenders.length) {
      var emergencySlots = createSlotGrid(
        [0.49, 0.55, 0.61, 0.67, 0.73],
        [-0.30, -0.225, -0.15, -0.075, 0, 0.075, 0.15, 0.225, 0.30],
        this.pitchHeight * 0.025
      );
      for (var emergencyIndex = 0;
           emergencyIndex < emergencySlots.length &&
           defendersPlaced < plan.defenders.length;
           emergencyIndex += 1) {
        var emergencyPoint = emergencySlots[emergencyIndex];
        if (!isClear(emergencyPoint)) continue;
        var emergencyDefender = plan.defenders[defendersPlaced];
        if (place(emergencyDefender, emergencyPoint)) {
          defendingPositions.push({
            x: emergencyDefender.x,
            y: emergencyDefender.y,
            player: emergencyDefender
          });
          defendersPlaced += 1;
        }
      }
    }

    plan.attackingSlots = attackingSlots;
    plan.defendingSlots = defendingSlots;
    plan.attackingPositions = attackingPositions;
    plan.defendingPositions = defendingPositions;
    plan.minPlayerSpacing = minPlayerSpacing;
    return defendersPlaced === plan.defenders.length &&
      plan.attackers.every(function (player) { return !!player._tfCornerSetPieceTarget; });
  };

  MatchEngine.prototype.performCornerRestart = function (restart, taker) {
    if (!restart || !taker || restart.type !== "corner") return false;
    var plan = restart.cornerPlan || this.createCornerRoutine(restart.side, restart.spot, taker);
    if (!plan) return false;
    this.ball.x = restart.spot.x;
    this.ball.y = restart.spot.y;
    this.ball.z = 0;
    this.ball.ownerId = null;
    this.ball.passToId = null;
    this.ball.inFlight = true;
    this.ball.flightTime = 0;
    this.ball.startX = restart.spot.x;
    this.ball.startY = restart.spot.y;
    this.dribbleTimer = 0;
    this.actionCooldown = 0;
    var from = { x: restart.spot.x, y: restart.spot.y };
    if (plan.routine === "short" && plan.shortTarget) {
      var shortTarget = plan.shortTarget;
      var shortTo = { x: plan.shortPoint.x, y: plan.shortPoint.y };
      this.ball.passToId = shortTarget.id;
      this.ball.endX = shortTo.x;
      this.ball.endY = shortTo.y;
      this.ball.arcHeight = 3;
      this.ball.flightDuration = clamp(
        Math.hypot(shortTo.x - from.x, shortTo.y - from.y) /
          (570 + (Number(taker.passing) || 65)), 0.13, 0.28
      );
      this.stats[restart.side].passes += 1;
      this.pendingAction = {
        type: "pass", passer: taker, target: shortTarget,
        from: from, to: shortTo, passType: "shortCorner",
        cornerRoutine: plan.routine
      };
      this._tfCornerRoutineActive = null;
      this.recordMatchEvent("cornerShort", restart.side, taker,
        this.getMinute() + "' Короткий розыгрыш углового: " +
        taker.name + " → " + shortTarget.name);
      this.emitFx({
        type: "pass", from: from, to: shortTo,
        player: taker, target: shortTarget,
        passType: "shortCorner", moveName: "Короткий угловой"
      });
      return true;
    }

    var targetPlayer = plan.primaryTarget;
    if (!targetPlayer) {
      targetPlayer = this.players.find(function (player) {
        return player.side === restart.side && player.role !== "GK" && player.id !== taker.id;
      }) || taker;
    }
    var to = { x: plan.targetPoint.x, y: plan.targetPoint.y };
    var inward = plan.cornerSide === "upper" ? 1 : -1;
    var swing = (plan.delivery === "inswing" ? inward : -inward) *
      clamp(9 + (this.getCornerDeliveryScore(taker) - 60) * 0.16, 7, 17);
    this.ball.passToId = targetPlayer.id;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.ball.arcHeight = clamp(24 + (Number(taker.crossing) || taker.passing || 60) * 0.065, 27, 35);
    this.ball.flightDuration = clamp(
      Math.hypot(to.x - from.x, to.y - from.y) /
        (470 + this.getCornerDeliveryScore(taker) * 1.25) + 0.08, 0.28, 0.68
    );
    this.pendingAction = {
      type: "pass", passer: taker, target: targetPlayer,
      from: from, to: to, passType: "corner",
      _tfCorner: true, cornerPlan: plan, swing: swing,
      flightDuration: this.ball.flightDuration
    };
    plan.expiresAt = this.matchSeconds + this.ball.flightDuration * this.timeScale + 0.8;
    this._tfCornerRoutineActive = plan;
    this.recordMatchEvent("cornerDelivery", restart.side, taker,
      this.getMinute() + "' Подача углового (" +
      (plan.delivery === "inswing" ? "с подкруткой к воротам" : "с подкруткой от ворот") +
      "): " + taker.name);
    this.emitFx({
      type: "corner", from: from, to: to,
      player: taker, target: targetPlayer,
      delivery: plan.delivery, routine: plan.routine,
      moveName: "Подача углового"
    });
    return true;
  };

  MatchEngine.prototype.getFreeKickSkillScore = function (player) {
    if (!player) return 0;
    var taking = Number(player.freeKickTaking) || Number(player.freeKicks) ||
      Number(player.longShots) || Number(player.shooting) || 60;
    var longShots = Number(player.longShots) || Number(player.shooting) || 60;
    var technique = Number(player.technique) || 60;
    var passing = Number(player.passing) || 60;
    var composure = Number(player.composure) || 60;
    return taking * 0.48 + longShots * 0.20 + technique * 0.16 +
      composure * 0.10 + passing * 0.06;
  };

  MatchEngine.prototype.createFreeKickRoutine = function (side, spot, taker) {
    if ((side !== "home" && side !== "away") || !spot || !taker) return null;
    var config = tfRulesGetSetPieceConfig(this, side);
    var requestedStyle = String(config.freeKickStyle || "cross").toLowerCase();
    if (["direct", "cross", "short"].indexOf(requestedStyle) < 0) requestedStyle = "cross";
    var goal = this.getGoalCenter(side);
    var direction = side === "home" ? 1 : -1;
    var distance = dist(spot, goal);
    var centrality = Math.abs(Number(spot.y) - goal.y);
    var directRange = distance <= this.pitchWidth * 0.32 &&
      centrality <= this.pitchHeight * 0.36;
    var style = requestedStyle === "direct" && !directRange ? "cross" : requestedStyle;
    var attackers = this.players.filter(function (player) {
      return player.side === side && player.role !== "GK" &&
        player.id !== taker.id && !player.sentOff;
    }).sort(function (a, b) {
      return this.getCornerAerialScore(b) - this.getCornerAerialScore(a);
    }.bind(this));
    var defenders = this.players.filter(function (player) {
      return player.side !== side && player.role !== "GK" && !player.sentOff;
    }).sort(function (a, b) {
      return this.getCornerAerialScore(b) - this.getCornerAerialScore(a);
    }.bind(this));
    var shortPoint = {
      x: clamp(spot.x + direction * this.pitchWidth * 0.075,
        this.padX + 20, this.padX + this.pitchWidth - 20),
      y: clamp(spot.y + (spot.y < this.height / 2 ? 1 : -1) *
        this.pitchHeight * 0.045, this.padY + 20, this.padY + this.pitchHeight - 20)
    };
    var shortTarget = attackers.slice().sort(function (a, b) {
      var scoreA = Math.hypot(a.x - shortPoint.x, a.y - shortPoint.y) -
        (Number(a.passing) || 60) * 0.10 - (Number(a.decisions) || 60) * 0.06;
      var scoreB = Math.hypot(b.x - shortPoint.x, b.y - shortPoint.y) -
        (Number(b.passing) || 60) * 0.10 - (Number(b.decisions) || 60) * 0.06;
      return scoreA - scoreB;
    })[0] || null;
    var targetPoint = {
      x: clamp(goal.x - direction * this.pitchWidth * 0.12,
        this.padX + 24, this.padX + this.pitchWidth - 24),
      y: clamp(goal.y + (spot.y < goal.y ? -1 : 1) * this.pitchHeight * 0.055,
        this.padY + this.pitchHeight * 0.28,
        this.padY + this.pitchHeight * 0.72)
    };
    var wallCount = clamp(Math.round(3 + (distance / this.pitchWidth) * 4), 3, 5);
    var wallPlayers = defenders.slice(0, wallCount);
    var lineX = goal.x - spot.x;
    var lineY = goal.y - spot.y;
    var lineLength = Math.hypot(lineX, lineY) || 1;
    var unitX = lineX / lineLength, unitY = lineY / lineLength;
    var perpendicularX = -unitY, perpendicularY = unitX;
    var wallCenterDistance = Math.min(this.pitchWidth * 0.082, distance * 0.38);
    var wallGap = clamp(this.pitchHeight * 0.036, 13, 21);
    var wallSlots = wallPlayers.map(function (_, index) {
      var offset = (index - (wallPlayers.length - 1) / 2) * wallGap;
      return {
        x: clamp(spot.x + unitX * wallCenterDistance + perpendicularX * offset,
          this.padX + 18, this.padX + this.pitchWidth - 18),
        y: clamp(spot.y + unitY * wallCenterDistance + perpendicularY * offset,
          this.padY + 18, this.padY + this.pitchHeight - 18)
      };
    }, this);
    return {
      side: side, takerId: taker.id, style: style, requestedStyle: requestedStyle,
      direction: direction, spot: { x: spot.x, y: spot.y }, goal: goal,
      targetPoint: targetPoint, shortPoint: shortPoint, shortTarget: shortTarget,
      primaryTarget: attackers[0] || null, attackers: attackers,
      defenders: defenders, wallPlayers: wallPlayers, wallSlots: wallSlots,
      createdAt: this.matchSeconds, expiresAt: this.matchSeconds + 8
    };
  };

  MatchEngine.prototype.positionFreeKickRoutine = function (plan, taker, spot) {
    if (!plan || !taker || !spot) return false;
    var self = this;
    function place(player, point) {
      if (!player || !point) return;
      var x = clamp(point.x, self.padX + 18, self.padX + self.pitchWidth - 18);
      var y = clamp(point.y, self.padY + 18, self.padY + self.pitchHeight - 18);
      player.x = x; player.y = y; player.targetX = x; player.targetY = y;
      player._tfFreeKickSetPieceTarget = { x: x, y: y };
    }
    place(taker, spot);
    if (plan.style === "direct") {
      plan.wallPlayers.forEach(function (player, index) {
        place(player, plan.wallSlots[index]);
      });
      return true;
    }
    if (plan.style === "short") {
      if (plan.shortTarget) place(plan.shortTarget, plan.shortPoint);
      return true;
    }
    var goal = plan.goal;
    var direction = plan.direction;
    var midY = this.height / 2;
    var attackingSlots = [
      plan.targetPoint,
      { x: goal.x - direction * this.pitchWidth * 0.075, y: midY - this.pitchHeight * 0.075 },
      { x: goal.x - direction * this.pitchWidth * 0.145, y: midY + this.pitchHeight * 0.075 },
      { x: goal.x - direction * this.pitchWidth * 0.22, y: midY },
      { x: goal.x - direction * this.pitchWidth * 0.28, y: midY - this.pitchHeight * 0.13 },
      { x: goal.x - direction * this.pitchWidth * 0.28, y: midY + this.pitchHeight * 0.13 }
    ];
    plan.attackers.forEach(function (player, index) {
      place(player, attackingSlots[Math.min(index, attackingSlots.length - 1)]);
    });
    plan.defenders.forEach(function (player, index) {
      var marked = plan.attackers[index] || plan.primaryTarget;
      var point = marked && marked._tfFreeKickSetPieceTarget
        ? marked._tfFreeKickSetPieceTarget : plan.targetPoint;
      place(player, {
        x: point.x + direction * 14,
        y: point.y + (index % 2 === 0 ? -8 : 8)
      });
    });
    var keeper = this.players.find(function (player) {
      return player.side !== plan.side && player.role === "GK";
    });
    if (keeper) place(keeper, {
      x: goal.x + (plan.side === "home" ? 1 : -1) * 16, y: midY
    });
    return true;
  };

  MatchEngine.prototype.performFreeKickRestart = function (restart, taker) {
    if (!restart || !taker || restart.type !== "freeKick") return false;
    var plan = restart.freeKickPlan || this.createFreeKickRoutine(restart.side, restart.spot, taker);
    if (!plan) return false;
    var from = { x: restart.spot.x, y: restart.spot.y };
    this._tfFreeKickRoutineActive = plan;
    this.ball.x = from.x; this.ball.y = from.y; this.ball.z = 0;
    this.ball.ownerId = null; this.ball.passToId = null;
    this.ball.inFlight = false; this.dribbleTimer = 0; this.actionCooldown = 0;

    if (plan.style === "direct") {
      this.ball.ownerId = taker.id;
      this.performShot(taker);
      var shot = this.pendingAction;
      if (shot && shot.type === "shot") {
        var kickSkill = this.getFreeKickSkillScore(taker);
        shot._tfDirectFreeKick = true;
        shot.freeKickSkill = kickSkill;
        shot.freeKickPlan = plan;
        shot.quality = clamp((Number(shot.quality) || 0.35) *
          clamp(0.78 + (kickSkill - 65) * 0.0045, 0.68, 1.16), 0.08, 1);
        plan.expiresAt = this.matchSeconds + this.ball.flightDuration * this.timeScale + 0.8;
      } else {
        this._tfFreeKickRoutineActive = null;
        this.players.forEach(function (player) { player._tfFreeKickSetPieceTarget = null; });
      }
      this.recordMatchEvent("freeKickDirect", restart.side, taker,
        this.getMinute() + "' Прямой штрафной: " + taker.name);
      return true;
    }

    var targetPlayer = plan.style === "short" ? plan.shortTarget : plan.primaryTarget;
    if (!targetPlayer) {
      targetPlayer = this.players.find(function (player) {
        return player.side === restart.side && player.role !== "GK" &&
          player.id !== taker.id && !player.sentOff;
      }) || taker;
    }
    var to = plan.style === "short" ? plan.shortPoint : plan.targetPoint;
    this.ball.inFlight = true;
    this.ball.flightTime = 0;
    this.ball.startX = from.x; this.ball.startY = from.y;
    this.ball.endX = to.x; this.ball.endY = to.y;
    this.ball.passToId = targetPlayer.id;
    this.ball.arcHeight = plan.style === "short" ? 3 :
      clamp(25 + (Number(taker.crossing) || Number(taker.passing) || 60) * 0.075, 28, 36);
    this.ball.flightDuration = clamp(
      Math.hypot(to.x - from.x, to.y - from.y) /
        (plan.style === "short" ? 610 : 475 + this.getFreeKickSkillScore(taker) * 1.15),
      plan.style === "short" ? 0.13 : 0.28,
      plan.style === "short" ? 0.30 : 0.72
    );
    this.stats[restart.side].passes += 1;
    this.pendingAction = {
      type: "pass", passer: taker, target: targetPlayer,
      from: from, to: { x: to.x, y: to.y },
      passType: plan.style === "short" ? "freeKickShort" : "freeKickCross",
      _tfFreeKickCross: plan.style === "cross",
      freeKickPlan: plan,
      swing: plan.style === "cross" ? (taker.preferredFoot === "left" ? -9 : 9) : 0,
      flightDuration: this.ball.flightDuration
    };
    plan.expiresAt = this.matchSeconds + this.ball.flightDuration * this.timeScale + 0.8;
    this.recordMatchEvent(plan.style === "short" ? "freeKickShort" : "freeKickCross",
      restart.side, taker, this.getMinute() + (plan.style === "short"
        ? "' Короткий розыгрыш штрафного: " : "' Подача со штрафного: ") +
        taker.name + " → " + targetPlayer.name);
    this.emitFx({
      type: "pass", from: from, to: to, player: taker, target: targetPlayer,
      passType: plan.style === "short" ? "freeKickShort" : "freeKickCross",
      moveName: plan.style === "short" ? "Короткий штрафной" : "Подача со штрафного"
    });
    return true;
  };

  MatchEngine.prototype.resolveFreeKickCrossArrival = function (action) {
    action = action || this.pendingAction;
    if (!action || action._tfFreeKickCross !== true) return false;
    var plan = action.freeKickPlan || {};
    this._tfFreeKickRoutineActive = null;
    var target = this.getPlayerById(action.target && action.target.id) || action.target;
    var point = action.to || this.ball;
    var attackingSide = action.passer ? action.passer.side : plan.side;
    var defendingSide = tfRulesOtherSide(attackingSide);
    this.pendingAction = null;
    this.ball.inFlight = false; this.ball.z = 0; this.ball.arcHeight = 0;
    this.ball.passToId = null;
    this.players.forEach(function (player) { player._tfFreeKickSetPieceTarget = null; });
    this.ball.x = point.x; this.ball.y = point.y;
    if (!target || target.side !== attackingSide) {
      this.ball.ownerId = null; this.actionCooldown = 0.12;
      return true;
    }
    target.x = point.x; target.y = point.y;
    var defender = this.players.filter(function (player) {
      return player.side === defendingSide && player.role !== "GK" && !player.sentOff;
    }).sort(function (a, b) {
      return Math.hypot(a.x - point.x, a.y - point.y) -
        Math.hypot(b.x - point.x, b.y - point.y);
    })[0] || null;
    var attackerAerial = this.getCornerAerialScore(target);
    var defenderAerial = defender ? this.getCornerAerialScore(defender) : 35;
    var deliveryQuality = this.getFreeKickSkillScore(action.passer);
    var contestChance = clamp(0.49 + (attackerAerial - defenderAerial) * 0.006 +
      (deliveryQuality - 65) * 0.0015, 0.18, 0.80);
    if (Math.random() < contestChance) {
      this.ball.ownerId = target.id; this.dribbleTimer = 0; this.actionCooldown = 0;
      var headerChance = clamp(0.58 + (Number(target.heading) - 65) * 0.002 +
        (Number(target.decisions) - 60) * 0.0015, 0.38, 0.80);
      if (Math.random() < headerChance) {
        this.performShot(target);
        if (this.pendingAction && this.pendingAction.type === "shot") {
          this.pendingAction._tfHeader = true;
          this.pendingAction.headerPlayerId = target.id;
          this.pendingAction.quality = clamp((Number(this.pendingAction.quality) || 0.35) *
            clamp(0.80 + (attackerAerial - 65) * 0.003, 0.68, 1.08), 0.08, 1);
          this.recordMatchEvent("header", attackingSide, target,
            this.getMinute() + "' Удар головой после штрафного: " + target.name);
        }
      } else {
        this.recordMatchEvent("freeKickLayoff", attackingSide, target,
          this.getMinute() + "' Скидка после штрафного: " + target.name);
      }
      return true;
    }
    if (defender && Math.hypot(defender.x - point.x, defender.y - point.y) < 86) {
      this.ball.ownerId = defender.id; this.actionCooldown = 0.2; this.dribbleTimer = 0;
      this.recordMatchEvent("freeKickClearance", defendingSide, defender,
        this.getMinute() + "' Вынос после штрафного: " + defender.name);
      return true;
    }
    this.ball.ownerId = null; this.actionCooldown = 0.08; this.dribbleTimer = 0;
    this.recordMatchEvent("freeKickSecondBall", attackingSide, target,
      this.getMinute() + "' Подбор после штрафного: свободный мяч в штрафной");
    return true;
  };

  MatchEngine.prototype.resolveCornerArrival = function (action) {
    action = action || this.pendingAction;
    if (!action || !(action.type === "corner" || action._tfCorner === true ||
        (action.type === "pass" && action.passType === "corner"))) return false;
    var plan = action.cornerPlan || {};
    var target = this.getPlayerById(action.target && action.target.id) || action.target;
    var point = action.to || this.ball;
    var attackingSide = action.passer ? action.passer.side : plan.side;
    var defendingSide = tfRulesOtherSide(attackingSide);
    this.pendingAction = null;
    this.ball.inFlight = false;
    this.ball.z = 0;
    this.ball.arcHeight = 0;
    this.ball.passToId = null;
    this._tfCornerRoutineActive = null;
    this.players.forEach(function (player) {
      player._tfCornerSetPieceTarget = null;
    });
    this.ball.x = point.x;
    this.ball.y = point.y;
    if (!target || target.side !== attackingSide) {
      this.ball.ownerId = null;
      this.actionCooldown = 0.12;
      return true;
    }
    target.x = point.x;
    target.y = point.y;
    var defender = this.players.filter(function (player) {
      return player.side === defendingSide && player.role !== "GK" && !player.sentOff;
    }).sort(function (a, b) {
      return Math.hypot(a.x - point.x, a.y - point.y) -
        Math.hypot(b.x - point.x, b.y - point.y);
    })[0] || null;
    var attackerAerial = this.getCornerAerialScore(target);
    var defenderAerial = defender ? this.getCornerAerialScore(defender) : 35;
    var deliveryQuality = this.getCornerDeliveryScore(action.passer);
    var contestChance = clamp(0.52 + (attackerAerial - defenderAerial) * 0.0065 +
      (deliveryQuality - 65) * 0.0015, 0.18, 0.82);
    var tightContest = Math.abs(attackerAerial - defenderAerial) < 5;
    if (tightContest && Math.random() < 0.28) {
      this.ball.ownerId = null;
      this.ball.x = clamp(point.x - plan.direction * 16,
        this.padX + 18, this.padX + this.pitchWidth - 18);
      this.ball.y = clamp(point.y + (Math.random() < 0.5 ? -1 : 1) * 18,
        this.padY + 18, this.padY + this.pitchHeight - 18);
      this.actionCooldown = 0.08;
      this.dribbleTimer = 0;
      this.recordMatchEvent("cornerSecondBall", attackingSide, target,
        this.getMinute() + "' Борьба за угловой: свободный мяч после верховой дуэли");
      return true;
    }
    if (Math.random() < contestChance) {
      this.ball.ownerId = target.id;
      this.dribbleTimer = 0;
      this.actionCooldown = 0;
      var headerChance = clamp(0.62 + (Number(target.decisions || 60) - 60) * 0.002 +
        (Number(target.heading || 60) - 65) * 0.0015, 0.42, 0.82);
      if (Math.random() < headerChance) {
        this.performShot(target);
        if (this.pendingAction && this.pendingAction.type === "shot") {
          var headerSkill = (Number(target.heading) || 60) * 0.58 +
            (Number(target.jumping) || 60) * 0.22 +
            (Number(target.composure) || 60) * 0.12 +
            (Number(target.decisions) || 60) * 0.08;
          var headerAccuracy = clamp(0.82 + (headerSkill - 65) * 0.0035, 0.72, 1.08);
          this.pendingAction.quality = clamp(
            (Number(this.pendingAction.quality) || 0.35) * headerAccuracy, 0.08, 1
          );
          this.pendingAction._tfHeader = true;
          this.pendingAction.headerPlayerId = target.id;
          this.recordMatchEvent("header", attackingSide, target,
            this.getMinute() + "' Удар головой после углового: " + target.name);
        }
      } else {
        this.recordMatchEvent("cornerLayoff", attackingSide, target,
          this.getMinute() + "' Скидка головой после углового: " + target.name);
      }
      return true;
    }
    if (defender && Math.hypot(defender.x - point.x, defender.y - point.y) < 78) {
      this.ball.ownerId = defender.id;
      this.actionCooldown = 0.2;
      this.dribbleTimer = 0;
      this.recordMatchEvent("cornerClearance", defendingSide, defender,
        this.getMinute() + "' Вынос после углового: " + defender.name);
      return true;
    }
    this.ball.ownerId = null;
    this.actionCooldown = 0.08;
    this.dribbleTimer = 0;
    this.recordMatchEvent("cornerSecondBall", attackingSide, target,
      this.getMinute() + "' Подбор после углового: свободный мяч в штрафной");
    return true;
  };

  MatchEngine.prototype.awardRestart = function (type, side, spot, takerId) {
    var statKeys = {
      corner: "corners",
      freeKick: "freeKicks",
      throwIn: "throwIns",
      penalty: "penalties"
    };
    var statKey = statKeys[type];
    if (!statKey || (side !== "home" && side !== "away") || this.statusText !== "Матч идёт") return false;
    tfRulesEnsureSideStats(this);
    var candidates = this.players.filter(function (player) {
      return player.side === side && player.role !== "GK" && !player.sentOff;
    });
    if (!candidates.length) return false;
    var setPieceConfig = tfRulesGetSetPieceConfig(this, side);
    var configuredTakerId = type === "corner" ? setPieceConfig.cornerTaker
      : (type === "freeKick" ? setPieceConfig.freeKickTaker
        : (type === "penalty" ? setPieceConfig.penaltyTaker : ""));
    var requestedTakerId = takerId || configuredTakerId;
    var taker = candidates.find(function (player) {
      return requestedTakerId != null && requestedTakerId !== "" &&
        (String(player.id) === String(requestedTakerId) ||
         (player.playerId != null && String(player.playerId) === String(requestedTakerId)));
    }) || null;
    if (!taker) {
      candidates.sort(function (a, b) {
        function score(player) {
          if (type === "penalty") {
            return (Number(player.penaltyTaking) || Number(player.shooting) || 60) * 0.46 +
              (Number(player.composure) || 60) * 0.30 +
              (Number(player.shooting) || 60) * 0.24;
          }
          if (type === "freeKick") return this.getFreeKickSkillScore(player);
          if (type === "corner") return this.getCornerDeliveryScore(player);
          return (Number(player.passing) || 0) * 0.72 + (Number(player.vision) || 0) * 0.28;
        }
        return score.call(this, b) - score.call(this, a);
      }.bind(this));
      taker = candidates[0];
    }
    var top = this.padY, bottom = this.padY + this.pitchHeight;
    var left = this.padX, right = this.padX + this.pitchWidth;
    var midY = this.height / 2;
    var point = spot || { x: this.width / 2, y: midY };
    var restartSpot;
    if (type === "corner") {
      var attackingGoal = this.getGoalCenter(side);
      restartSpot = {
        x: side === "home" ? right - 8 : left + 8,
        y: Number(point.y) < midY ? top + 8 : bottom - 8
      };
    } else if (type === "throwIn") {
      restartSpot = {
        x: clamp(Number(point.x) || this.width / 2, left + 16, right - 16),
        y: Number(point.y) < midY ? top + 4 : bottom - 4
      };
    } else if (type === "penalty") {
      var goal = this.getGoalCenter(side);
      restartSpot = {
        x: goal.x - (side === "home" ? 1 : -1) * this.pitchWidth * 0.115,
        y: midY
      };
    } else {
      restartSpot = {
        x: clamp(Number(point.x) || this.width / 2, left + 20, right - 20),
        y: clamp(Number(point.y) || midY, top + 18, bottom - 18)
      };
    }
    this.stats[side][statKey] += 1;
    this.lastAssistCandidate = null;
    taker.x = restartSpot.x;
    taker.y = restartSpot.y;
    taker.targetX = restartSpot.x;
    taker.targetY = restartSpot.y;
    this.ball.x = restartSpot.x;
    this.ball.y = restartSpot.y;
    this.ball.z = 0;
    this.ball.ownerId = taker.id;
    this.ball.passToId = null;
    this.ball.inFlight = false;
    this.ball.flightTime = 0;
    this.ball.startX = restartSpot.x;
    this.ball.startY = restartSpot.y;
    this.ball.endX = restartSpot.x;
    this.ball.endY = restartSpot.y;
    this.pendingAction = null;
    this.dribbleTimer = 0;
    this.actionCooldown = 0;
    this._tfRestart = {
      type: type,
      side: side,
      takerId: taker.id,
      spot: restartSpot,
      waitRemaining: 0.28
    };
    if (type === "corner") {
      this._tfRestart.cornerPlan = this.createCornerRoutine(side, restartSpot, taker);
      this.positionCornerRoutine(this._tfRestart.cornerPlan, taker, restartSpot);
    } else if (type === "freeKick") {
      this._tfRestart.freeKickPlan = this.createFreeKickRoutine(side, restartSpot, taker);
      this.positionFreeKickRoutine(this._tfRestart.freeKickPlan, taker, restartSpot);
    }
    var labels = {
      corner: "Угловой",
      freeKick: "Штрафной",
      throwIn: "Аут",
      penalty: "ПЕНАЛЬТИ"
    };
    this.recordMatchEvent(type, side, taker, this.getMinute() + "' " + labels[type] + ": " + taker.name);
    return true;
  };

  MatchEngine.prototype.awardCard = function (player, cardType, reason) {
    if (!player || player.sentOff || (cardType !== "yellow" && cardType !== "red")) return false;
    tfRulesEnsureSideStats(this);
    var playerStats = tfRulesEnsurePlayerStats(player);
    var sideStats = this.stats[player.side];
    var isSecondYellow = cardType === "yellow" && playerStats.yellowCards >= 1;
    if (cardType === "yellow") {
      playerStats.yellowCards += 1;
      sideStats.yellowCards += 1;
    }
    if (cardType === "red" || isSecondYellow) {
      playerStats.redCards += 1;
      sideStats.redCards += 1;
      player.sentOff = true;
      player.sentOffMinute = this.getMinute();
      this.players = this.players.filter(function (active) { return active.id !== player.id; });
      var redText = isSecondYellow
        ? this.getMinute() + "' Вторая жёлтая и красная карточка: " + player.name + " удалён с поля"
        : this.getMinute() + "' КРАСНАЯ КАРТОЧКА: " + player.name + " удалён с поля";
      this.recordMatchEvent("redCard", player.side, player, redText + (reason ? " · " + reason : ""));
      return true;
    }
    var yellowText = this.getMinute() + "' ЖЁЛТАЯ КАРТОЧКА: " + player.name;
    this.recordMatchEvent("yellowCard", player.side, player, yellowText + (reason ? " · " + reason : ""));
    return true;
  };

  MatchEngine.prototype.awardFoul = function (offender, fouledPlayer, spot) {
    if (!offender || !fouledPlayer || offender.side === fouledPlayer.side ||
        this.statusText !== "Матч идёт") return false;
    if (this.matchSeconds - (this._tfLastFoulAt || -100000) < 30) return false;
    this._tfLastFoulAt = this.matchSeconds;
    tfRulesEnsureSideStats(this);
    var point = spot || { x: fouledPlayer.x, y: fouledPlayer.y };
    var offenderStats = tfRulesEnsurePlayerStats(offender);
    var victimStats = tfRulesEnsurePlayerStats(fouledPlayer);
    this.stats[offender.side].fouls += 1;
    offenderStats.foulsCommitted += 1;
    victimStats.foulsSuffered += 1;
    this.recordMatchEvent("foul", offender.side, offender,
      this.getMinute() + "' Фол: " + offender.name + " нарушил правила на " + fouledPlayer.name);
    var targetGoal = this.getGoalCenter(fouledPlayer.side);
    var inPenaltyArea = Math.abs(point.x - targetGoal.x) <= this.pitchWidth * 0.16 &&
      Math.abs(point.y - this.height / 2) <= this.pitchHeight * 0.25;
    if (inPenaltyArea) {
      this.awardRestart("penalty", fouledPlayer.side, point);
    } else {
      this.awardRestart("freeKick", fouledPlayer.side, point);
    }
    var cardRoll = Math.random();
    if (cardRoll < 0.17) this.awardCard(offender, "yellow", "Фол");
    else if (cardRoll < 0.18) this.awardCard(offender, "red", "Серьёзное нарушение");
    return true;
  };

  var tfRulesOriginalSubstitute = MatchEngine.prototype.substitutePlayer;
  MatchEngine.prototype.substitutePlayer = function (side, outgoingId, incoming) {
    var result = tfRulesOriginalSubstitute.call(this, side, outgoingId, incoming);
    if (result) (this.matchPlayers || this.players || []).forEach(tfRulesEnsurePlayerStats);
    return result;
  };

  var tfRulesOriginalGetSnapshot = MatchEngine.prototype.getSnapshot;
  MatchEngine.prototype.getSnapshot = function () {
    var snapshot = tfRulesOriginalGetSnapshot.call(this);
    tfRulesEnsureSideStats(this);
    ["home", "away"].forEach(function (side) {
      var target = snapshot.stats[side];
      var source = this.stats[side];
      ["corners", "freeKicks", "throwIns", "penalties", "yellowCards", "redCards", "fouls"].forEach(function (key) {
        target[key] = Math.max(0, Number(source[key]) || 0);
      });
    }, this);
    var roster = this.matchPlayers || this.players || [];
    snapshot.playerStats = (snapshot.playerStats || []).map(function (row) {
      var player = roster.find(function (candidate) { return candidate.id === row.id; });
      if (!player) return row;
      var stats = tfRulesEnsurePlayerStats(player);
      row.yellowCards = stats.yellowCards;
      row.redCards = stats.redCards;
      row.foulsCommitted = stats.foulsCommitted;
      row.foulsSuffered = stats.foulsSuffered;
      row.sentOff = !!player.sentOff;
      row.rating = Number(clamp(Number(row.rating) - stats.yellowCards * 0.22 -
        stats.redCards * 1.35 - stats.foulsCommitted * 0.025, 4.0, 10).toFixed(1));
      return row;
    });
    snapshot.matchEvents = (this.matchEvents || []).map(function (event) {
      return Object.assign({}, event);
    });
    return snapshot;
  };

  var tfRulesOriginalUpdateBallWithFoulDetection = MatchEngine.prototype.updateBall;
  MatchEngine.prototype.updateBall = function (dt) {
    var previousOwner = this.getPlayerById(this.ball.ownerId);
    var result;
    result = tfRulesOriginalUpdateBallWithFoulDetection.call(this, dt);
    var currentOwner = this.getPlayerById(this.ball.ownerId);
    if (previousOwner && currentOwner && previousOwner.side !== currentOwner.side) {
      this.lastAssistCandidate = null;
    }
    var eventText = String(this.lastEvent || "");
    var isTackle = eventText.indexOf("Отбор:") >= 0 ||
      eventText.indexOf("Потеря после финта:") >= 0;
    if (previousOwner && currentOwner && previousOwner.side !== currentOwner.side &&
        isTackle && this.statusText === "Матч идёт" && Math.random() < 0.30) {
      this.awardFoul(currentOwner, previousOwner, { x: previousOwner.x, y: previousOwner.y });
    }
    return result;
  };

  var tfRulesOriginalPerformPass = MatchEngine.prototype.performPass;
  MatchEngine.prototype.performPass = function (passer) {
    var result = tfRulesOriginalPerformPass.call(this, passer);
    var action = this.pendingAction;
    if (action && action.type === "pass" && action.target && passer && !action._tfThrowIn) {
      var skill = (Number(passer.passing) || 70) * 0.72 + (Number(passer.vision) || 70) * 0.28;
      var opponents = this.players.filter(function (player) {
        return player.side !== passer.side && player.role !== "GK";
      });
      var pressure = opponents.reduce(function (nearest, player) {
        return Math.min(nearest, dist(player, passer));
      }, 999);
      var nearTouchline = Math.min(action.target.y - this.padY,
        this.padY + this.pitchHeight - action.target.y) < this.pitchHeight * 0.22;
      var errorChance = clamp(0.022 + Math.max(0, 72 - skill) * 0.00040 +
        (pressure < 38 ? 0.008 : 0) + (nearTouchline ? 0.006 : 0), 0.015, 0.052);
      if (Math.random() < errorChance) {
        var upperLine = action.target.y < this.height / 2;
        var edgeY = upperLine ? this.padY - 7 : this.padY + this.pitchHeight + 7;
        action._tfThrowIn = {
          spot: {
            x: clamp(action.target.x, this.padX + 16, this.padX + this.pitchWidth - 16),
            y: upperLine ? this.padY + 4 : this.padY + this.pitchHeight - 4
          }
        };
        action.to.y = edgeY;
        this.ball.endY = edgeY;
      }
    }
    return result;
  };

  var tfRulesOriginalResolveBallArrival = MatchEngine.prototype.resolveBallArrival;
  MatchEngine.prototype.resolveBallArrival = function () {
    var action = this.pendingAction;
    if (action && action._tfFreeKickCross === true) {
      this.resolveFreeKickCrossArrival(action);
      return;
    }
    if (action && action.passType === "freeKickShort") {
      var shortFreeKickResult = tfRulesOriginalResolveBallArrival.call(this);
      this._tfFreeKickRoutineActive = null;
      this.players.forEach(function (player) { player._tfFreeKickSetPieceTarget = null; });
      return shortFreeKickResult;
    }
    if (action && (action.type === "corner" || action._tfCorner === true ||
        (action.type === "pass" && action.passType === "corner"))) {
      this.resolveCornerArrival(action);
      return;
    }
    if (action && action.type === "pass" && action._tfThrowIn) {
      this.lastAssistCandidate = null;
      this.pendingAction = null;
      this.ball.inFlight = false;
      this.ball.z = 0;
      this.ball.arcHeight = 0;
      this.ball.passToId = null;
      var throwInSide = action.passer ? tfRulesOtherSide(action.passer.side) : "home";
      this.awardRestart("throwIn", throwInSide, action._tfThrowIn.spot);
      return;
    }
    var savesBefore = this.stats.home.saves + this.stats.away.saves;
    var penaltyKeeper = action && action._tfPenalty
      ? (action.gk || this.players.find(function (player) {
          return player.side === action.defendingSide && player.role === "GK";
        }))
      : null;
    var oldKeeperSkill = penaltyKeeper ? penaltyKeeper.gkSkill : null;
    var oldKeeperPositioning = penaltyKeeper ? penaltyKeeper.positioning : null;
    if (penaltyKeeper) {
      // A penalty remains dangerous: the keeper still has a save chance, but not a routine-shot rate.
      penaltyKeeper.gkSkill = -35;
      penaltyKeeper.positioning = -35;
    }
    var result;
    try {
      result = tfRulesOriginalResolveBallArrival.call(this);
    } finally {
      if (penaltyKeeper) {
        penaltyKeeper.gkSkill = oldKeeperSkill;
        penaltyKeeper.positioning = oldKeeperPositioning;
      }
    }
    if (action && action._tfDirectFreeKick === true) {
      this._tfFreeKickRoutineActive = null;
      this.players.forEach(function (player) { player._tfFreeKickSetPieceTarget = null; });
    }
    var savesAfter = this.stats.home.saves + this.stats.away.saves;
    if (action && action.type === "shot" && action.shooter && savesAfter > savesBefore &&
        this.statusText === "Матч идёт") {
      var keeper = action.gk || this.players.find(function (player) {
        return player.side === action.defendingSide && player.role === "GK";
      });
      var keeperSkill = keeper
        ? (Number(keeper.gkSkill) || 65) * 0.58 + (Number(keeper.positioning) || 60) * 0.22 +
          (Number(keeper.decisions) || 60) * 0.20
        : 60;
      var parryChance = clamp(0.12 + (Number(action.quality) || 0.4) * 0.36 +
        (Number(action.pressure) || 0) * 0.08 - (keeperSkill - 65) * 0.0015,
        0.08, 0.52);
      if (Math.random() < parryChance) {
      var cornerSide = action.shooter.side;
      this.recordMatchEvent("keeperParry", action.defendingSide, keeper,
        this.getMinute() + "' Вратарь отбивает мяч за лицевую линию: угловой.");
      this.awardRestart("corner", cornerSide, {
        x: this.getGoalCenter(cornerSide).x,
        y: Math.random() < 0.5 ? this.padY + 8 : this.padY + this.pitchHeight - 8
      });
      }
    }
    return result;
  };

  var tfRulesOriginalUpdate = MatchEngine.prototype.update;
  MatchEngine.prototype.update = function (dt) {
    var restart = this._tfRestart;
    if (restart && this.statusText === "Матч идёт" && !this.replayActive) {
      var safeDt = clamp(dt === undefined ? 1 / 60 : Number(dt), 0.001, 0.05);
      restart.waitRemaining = Math.max(0, restart.waitRemaining - safeDt);
      if (restart.waitRemaining > 0) return;
      this._tfRestart = null;
      var taker = this.getPlayerById(restart.takerId);
      if (!taker) {
        taker = this.players.find(function (player) {
          return player.side === restart.side && player.role !== "GK";
        }) || null;
      }
      if (!taker) return;
      this.ball.ownerId = taker.id;
      this.ball.x = restart.spot.x;
      this.ball.y = restart.spot.y;
      this.actionCooldown = 0;
      this.dribbleTimer = 0;
      if (restart.type === "corner") {
        this.performCornerRestart(restart, taker);
        return;
      }
      if (restart.type === "penalty") {
        var sideOnTargetBefore = this.stats[restart.side].onTarget;
        this.performShot(taker);
        var penaltyAction = this.pendingAction;
        if (penaltyAction && penaltyAction.type === "shot") {
          if (this.stats[restart.side].onTarget === sideOnTargetBefore) {
            this.stats[restart.side].onTarget += 1;
            tfRulesEnsurePlayerStats(taker).shotsOnTarget += 1;
          }
          var penaltyGoal = this.getGoalCenter(restart.side);
          var penaltyOffset = (Math.random() - 0.5) * this.goalHalfHeight * 1.10;
          var penaltyTarget = {
            x: penaltyGoal.x,
            y: clamp(this.height / 2 + penaltyOffset,
              this.height / 2 - this.goalHalfHeight * 0.82,
              this.height / 2 + this.goalHalfHeight * 0.82)
          };
          penaltyAction.to = penaltyTarget;
          penaltyAction.onTarget = true;
          penaltyAction.quality = 1;
          penaltyAction._tfPenalty = true;
          this.ball.endX = penaltyTarget.x;
          this.ball.endY = penaltyTarget.y;
        }
        return;
      }
      if (restart.type === "freeKick") {
        this.performFreeKickRestart(restart, taker);
        return;
      }
      this.performPass(taker);
      return;
    }
    return tfRulesOriginalUpdate.call(this, dt);
  };

  // Coordinated attacking AI: preserve a pattern during a possession, then vary it.
  MatchEngine.prototype.getAttackPattern = function (side, owner) {
    if (!side || !owner || owner.side !== side || owner.role === "GK") {
      if (!side) this._tfAttackPattern = null;
      return null;
    }
    var current = this._tfAttackPattern;
    if (current && current.side === side && this.matchSeconds < current.expiresAt) {
      return current;
    }
    var instructions = this.tactics[side] && this.tactics[side].instructions
      ? this.tactics[side].instructions : {};
    var attack = instructions.attack || {};
    var shape = instructions.shape || {};
    var choices = [
      { type: "wingOverload", weight: 1.9 },
      { type: "channelRuns", weight: 1.9 },
      { type: "centralCombination", weight: 1.8 },
      { type: "switchPlay", weight: 1.25 },
      { type: "counterAttack", weight: 1.35 },
      { type: "underlapRuns", weight: 1.3 },
      { type: "thirdManCombination", weight: 1.45 },
      { type: "diagonalRuns", weight: 1.35 },
      { type: "falseNineRotation", weight: 1.35 },
      { type: "overlapCutback", weight: 1.25 },
      { type: "wideIsolation", weight: 1.40 },
      { type: "earlyCrossing", weight: 1.15 }
    ];
    function addAttackWeight(type, amount) {
      var choice = choices.find(function (entry) { return entry.type === type; });
      if (choice) choice.weight = Math.max(0.05, choice.weight + amount);
    }
    var sidePlayers = this.players.filter(function (player) {
      return player.side === side && player.role !== "GK";
    });
    var wideAttackers = sidePlayers.filter(function (player) {
      return ["LW", "RW", "LM", "RM"].indexOf(player.role) >= 0;
    });
    var attackingFullbacks = sidePlayers.filter(function (player) {
      return ["LB", "RB", "LWB", "RWB"].indexOf(player.role) >= 0;
    });
    var striker = sidePlayers.find(function (player) { return player.role === "ST"; });
    var wideSkill = wideAttackers.length
      ? wideAttackers.reduce(function (sum, player) {
          return sum + (Number(player.dribbling) || 50) * 0.55 +
            (Number(player.pace) || 50) * 0.45;
        }, 0) / wideAttackers.length
      : 50;
    var fullbackDelivery = attackingFullbacks.length
      ? attackingFullbacks.reduce(function (sum, player) {
          return sum + (Number(player.crossing) || 50) * 0.55 +
            (Number(player.pace) || 50) * 0.45;
        }, 0) / attackingFullbacks.length
      : 50;
    var strikerLinkSkill = striker
      ? (Number(striker.vision) || 50) * 0.35 +
        (Number(striker.firstTouch) || 50) * 0.35 +
        (Number(striker.passing) || 50) * 0.30
      : 50;
    if (wideAttackers.length) {
      addAttackWeight("wideIsolation", clamp((wideSkill - 55) * 0.025, 0, 0.95));
      addAttackWeight("earlyCrossing", clamp((fullbackDelivery - 58) * 0.012, 0, 0.45));
    }
    if (attackingFullbacks.length && attack.overlap !== "none") {
      addAttackWeight("overlapCutback", 0.35 +
        clamp((fullbackDelivery - 60) * 0.018, 0, 0.55));
    }
    if (striker && wideAttackers.length >= 1) {
      addAttackWeight("falseNineRotation",
        0.20 + clamp((strikerLinkSkill - 58) * 0.018, 0, 0.70));
    }
    if (attack.finalThird === "early") addAttackWeight("earlyCrossing", 0.75);
    if (attack.overlap && attack.overlap !== "none") {
      choices[0].weight += 0.55;
      choices[5].weight += 0.55;
      addAttackWeight("overlapCutback", 0.45);
    }
    if (attack.passIntoSpace) {
      choices[1].weight += 0.55;
      choices[7].weight += 0.45;
    }
    if (attack.counter === "on") choices[4].weight += 0.95;
    if (attack.counter === "off") choices[4].weight *= 0.55;
    if (shape.creativity === "expressive") {
      choices[2].weight += 0.45;
      choices[6].weight += 0.55;
    }
    if (shape.width === "wide") {
      choices[0].weight += 0.45;
      choices[3].weight += 0.45;
      choices[7].weight += 0.25;
      addAttackWeight("earlyCrossing", 0.25);
      addAttackWeight("overlapCutback", 0.25);
    } else if (shape.width === "narrow") {
      choices[5].weight += 0.30;
      choices[6].weight += 0.25;
      addAttackWeight("falseNineRotation", 0.30);
    }
    var ballNormX = side === "home"
      ? (this.ball.x - this.padX) / this.pitchWidth
      : (this.padX + this.pitchWidth - this.ball.x) / this.pitchWidth;
    var ballNormY = (this.ball.y - this.padY) / this.pitchHeight;
    if (ballNormX >= 0.64) {
      choices[0].weight += 0.35;
      choices[5].weight += 0.35;
      choices[6].weight += 0.25;
      choices[4].weight *= 0.70;
      addAttackWeight("overlapCutback", 0.40);
    } else if (ballNormX <= 0.36) {
      choices[4].weight += 0.35;
      choices[1].weight += 0.20;
      addAttackWeight("earlyCrossing", 0.12);
    }
    if (ballNormY <= 0.24 || ballNormY >= 0.76) {
      choices[0].weight += 0.35;
      choices[5].weight += 0.25;
      choices[7].weight += 0.20;
      addAttackWeight("wideIsolation", 0.30);
    } else {
      choices[2].weight += 0.30;
      choices[6].weight += 0.30;
      choices[7].weight += 0.15;
      addAttackWeight("falseNineRotation", 0.18);
    }
    var historyBySide = this._tfAttackPatternHistory ||
      (this._tfAttackPatternHistory = {});
    var sideHistory = historyBySide[side] || (historyBySide[side] = []);
    var recentPatternTypes = sideHistory.slice(-2);
    var variedChoices = choices.filter(function (choice) {
      return recentPatternTypes.indexOf(choice.type) < 0;
    });
    if (variedChoices.length >= 3) choices = variedChoices;
    var totalWeight = choices.reduce(function (sum, choice) {
      return sum + choice.weight;
    }, 0);
    var roll = Math.random() * totalWeight;
    var selectedIndex = 0;
    for (var i = 0; i < choices.length; i += 1) {
      roll -= choices[i].weight;
      if (roll <= 0) {
        selectedIndex = i;
        break;
      }
    }
    if (current && current.side === side && choices.length > 1 &&
        choices[selectedIndex].type === current.type) {
      selectedIndex = (selectedIndex + 1) % choices.length;
    }
    var selectedType = choices[selectedIndex].type;
    sideHistory.push(selectedType);
    if (sideHistory.length > 4) sideHistory.shift();
    var ballNormY = clamp((this.ball.y - this.padY) / this.pitchHeight, 0, 1);
    var laneNormY = ballNormY < 0.38 ? 0.27 :
      (ballNormY > 0.62 ? 0.73 : (Math.random() < 0.5 ? 0.27 : 0.73));
    this._tfAttackPattern = {
      side: side,
      type: selectedType,
      laneNormY: laneNormY,
      createdAt: this.matchSeconds,
      expiresAt: this.matchSeconds + clamp(118 + (Number(owner.decisions) || 70) * 0.5, 145, 165)
    };
    return this._tfAttackPattern;
  };

  // Off-ball support movement: choose a nearby pocket using pressure, passing-lane,
  // teammate spacing and role-specific forward support. The search is deterministic
  // and bounded so it does not create frame-to-frame target jitter or abrupt runs.
  MatchEngine.prototype.getOffBallSpaceTarget = function (player, carrier, preferredX, preferredY) {
    var fallback = {
      x: clamp(Number(preferredX) || this.padX + this.pitchWidth * 0.5,
        this.padX + 18, this.padX + this.pitchWidth - 18),
      y: clamp(Number(preferredY) || this.padY + this.pitchHeight * 0.5,
        this.padY + 18, this.padY + this.pitchHeight - 18)
    };
    if (!player || !carrier || player.id === carrier.id || player.side !== carrier.side) {
      return fallback;
    }

    var self = this;
    var side = player.side;
    var direction = side === "home" ? 1 : -1;
    var width = Math.max(1, this.pitchWidth);
    var height = Math.max(1, this.pitchHeight);
    var held = player._tfOffBallSpaceTarget;
    var matchTime = Number(this.matchSeconds) || 0;
    if (held && held.carrierId === carrier.id &&
        matchTime < Number(held.refreshAt) &&
        Math.hypot(carrier.x - Number(held.carrierX), carrier.y - Number(held.carrierY)) < 34 &&
        Math.hypot(this.ball.x - Number(held.ballX), this.ball.y - Number(held.ballY)) < 34 &&
        Math.hypot(fallback.x - Number(held.preferredX), fallback.y - Number(held.preferredY)) < 42) {
      return { x: held.x, y: held.y };
    }
    var opponents = this.players.filter(function (candidate) {
      return candidate.side !== side && candidate.role !== "GK";
    });
    if (!opponents.length) return fallback;

    // Include the ball carrier in the spacing map: a support runner must not
    // choose the carrier's pocket as a second destination. Other teammates are
    // measured at their assigned targets so earlier decisions this frame are
    // visible to the next player instead of sending everyone to one spot.
    var teammates = this.players.filter(function (candidate) {
      return candidate.side === side && candidate.role !== "GK" &&
        candidate.id !== player.id;
    });
    var rawOffBall = Number(player.offBall);
    var rawDecisions = Number(player.decisions);
    if (!isFinite(rawOffBall)) rawOffBall = 50;
    if (!isFinite(rawDecisions)) rawDecisions = 50;
    var awareness = clamp((rawOffBall * 0.72 + rawDecisions * 0.28) / 100, 0.25, 1);
    var idealLead = player.role === "ST" ? 0.16 :
      ((player.role === "LW" || player.role === "RW" || player.role === "LM" || player.role === "RM")
        ? 0.13 : (isMidfielderRole(player.role) ? 0.12 : 0.035));

    var choices = [
      { dx: 0, dy: 0 },
      { dx: 0.035, dy: 0 },
      { dx: 0.035, dy: -0.055 },
      { dx: 0.035, dy: 0.055 },
      { dx: -0.025, dy: -0.055 },
      { dx: -0.025, dy: 0.055 },
      { dx: 0, dy: -0.085 },
      { dx: 0, dy: 0.085 },
      { dx: 0, dy: -0.13 },
      { dx: 0, dy: 0.13 },
      { dx: 0, dy: -0.18 },
      { dx: 0, dy: 0.18 },
      { dx: 0.065, dy: -0.105 },
      { dx: 0.065, dy: 0.105 },
      { dx: -0.055, dy: -0.105 },
      { dx: -0.055, dy: 0.105 }
    ];
    if (held && held.carrierId === carrier.id &&
        matchTime <= Number(held.expiresAt)) {
      choices.push({ worldX: held.x, worldY: held.y, held: true });
    }

    var offsideLine = isAttackerRole(player.role) ? this.getOffsideLine(side) : null;
    var activePattern = self._tfAttackPattern &&
      self._tfAttackPattern.side === side &&
      matchTime <= Number(self._tfAttackPattern.expiresAt);
    var baseLaneY = self.padY + clamp(Number(player.baseNormY) || 0.5, 0, 1) * height;
    var patternLaneIntent = fallback.y - baseLaneY;
    var preservePatternLane = !!activePattern &&
      Math.abs(patternLaneIntent) > height * 0.025;
    var best = fallback;
    var bestScore = -Infinity;
    choices.forEach(function (choice, index) {
      var x = choice.worldX !== undefined
        ? Number(choice.worldX)
        : fallback.x + choice.dx * width * direction;
      var y = choice.worldY !== undefined
        ? Number(choice.worldY)
        : fallback.y + choice.dy * height;
      x = clamp(x, self.padX + 18, self.padX + self.pitchWidth - 18);
      y = clamp(y, self.padY + 18, self.padY + self.pitchHeight - 18);

      // A space search may refine a coordinated run, but must not reverse its
      // deliberate inward/outward lane movement selected by the team pattern.
      if (preservePatternLane &&
          (y - fallback.y) * patternLaneIntent < -0.5) return;

      // Supporting attackers must stay onside while moving toward the next pocket.
      if (offsideLine !== null) {
        var safeForwardLimit = offsideLine - direction * 22;
        if (direction * (x - safeForwardLimit) > 0) x = safeForwardLimit;
        x = clamp(x, self.padX + 18, self.padX + self.pitchWidth - 18);
      }

      var nearestOpponent = opponents.reduce(function (nearest, opponent) {
        return Math.min(nearest, Math.hypot(opponent.x - x, opponent.y - y));
      }, width);
      var nearestTeammate = teammates.reduce(function (nearest, mate) {
        var mateX = mate.id === carrier.id ? carrier.x :
          (isFinite(Number(mate.targetX)) ? Number(mate.targetX) : mate.x);
        var mateY = mate.id === carrier.id ? carrier.y :
          (isFinite(Number(mate.targetY)) ? Number(mate.targetY) : mate.y);
        return Math.min(nearest, Math.hypot(mateX - x, mateY - y));
      }, width);
      var passingDistance = Math.hypot(carrier.x - x, carrier.y - y);
      var laneClear = self.hasClearLane(carrier, { x: x, y: y }, side);
      var spaceScore = clamp((nearestOpponent - 22) / 105, 0, 1) * 32;
      var laneScore = laneClear ? 25 : -20;
      var preferredPassingDistance = width * (isAttackerRole(player.role) ? 0.19 : 0.16);
      var passingRangeScore = clamp(
        1 - Math.abs(passingDistance - preferredPassingDistance) / (width * 0.30),
        0, 1
      ) * 18;
      var spacingFloor = clamp(height * 0.14, 58, 68);
      var teammateSpacingScore = clamp(
        (nearestTeammate - spacingFloor) / (spacingFloor * 1.35), 0, 1
      ) * 34;
      var crowdPenalty = Math.max(0, spacingFloor - nearestTeammate) * 0.42;
      var forwardLead = direction * (x - carrier.x) / width;
      var leadScore = clamp(18 - Math.abs(forwardLead - idealLead) * 110, -8, 18);
      var pocketBonus = isMidfielderRole(player.role) &&
        forwardLead >= 0.035 && forwardLead <= 0.16 ? 6 : 0;
      var movementCost = Math.hypot(x - fallback.x, y - fallback.y) / width * 26;
      var awarenessWeight = 0.72 + awareness * 0.28;
      var score = spaceScore * awarenessWeight + laneScore * awarenessWeight +
        passingRangeScore + teammateSpacingScore + leadScore + pocketBonus -
        crowdPenalty - movementCost;
      if (index === 0) score += 4; // Prefer the tactical slot unless another pocket is clearly better.
      if (choice.held) score += 5; // Brief hysteresis prevents small target oscillations.
      if (score > bestScore) {
        bestScore = score;
        best = { x: x, y: y };
      }
    });

    player._tfOffBallSpaceTarget = {
      x: best.x,
      y: best.y,
      carrierId: carrier.id,
      carrierX: carrier.x,
      carrierY: carrier.y,
      ballX: this.ball.x,
      ballY: this.ball.y,
      preferredX: fallback.x,
      preferredY: fallback.y,
      refreshAt: matchTime + 4.5,
      expiresAt: matchTime + 7.5
    };
    return best;
  };

  // On-ball decision profile: compare a viable shot, a teammate chance and a take-on
  // using the carrier's technical and mental attributes. This returns small biases
  // for the existing match loop rather than replacing its established action system.
  MatchEngine.prototype.getBallActionProfile = function (carrier, bestPass, situation) {
    if (!carrier) {
      return {
        preferredAction: "carry", shotScore: 0, passScore: 0, dribbleScore: 0,
        shotThresholdAdjustment: 0, shotProbabilityMultiplier: 1,
        dribbleRateMultiplier: 1
      };
    }
    var data = situation || {};
    var shotQuality = clamp(Number(data.shotQuality) || 0, 0, 1);
    var angleQuality = clamp(Number(data.shotAngleQuality) || 0, 0, 1);
    var laneQuality = clamp(Number(data.shotLaneQuality) || 0, 0, 1);
    var pressureDistance = isFinite(Number(data.pressureDistance))
      ? Number(data.pressureDistance) : 999;
    var distanceToGoal = isFinite(Number(data.distanceToGoal))
      ? Number(data.distanceToGoal) : dist(carrier, this.getGoalCenter(carrier.side));
    var goal = this.getGoalCenter(carrier.side);
    var direction = carrier.side === "home" ? 1 : -1;
    var opponents = this.players.filter(function (player) {
      return player.side !== carrier.side && player.role !== "GK";
    });
    var forwardMarkers = 0;
    var nearestForwardSpace = this.pitchWidth;
    opponents.forEach(function (opponent) {
      var forwardGap = direction * (opponent.x - carrier.x);
      var lateralGap = Math.abs(opponent.y - carrier.y);
      if (forwardGap >= -20 && forwardGap <= 150 &&
          lateralGap <= this.pitchHeight * 0.30) {
        forwardMarkers += 1;
      }
      if (forwardGap > 0 && forwardGap <= 190 &&
          lateralGap <= this.pitchHeight * 0.22) {
        nearestForwardSpace = Math.min(nearestForwardSpace, forwardGap);
      }
    }, this);

    var decisionQuality = clamp(
      ((Number(carrier.decisions) || 50) * 0.42 +
       (Number(carrier.vision) || 50) * 0.28 +
       (Number(carrier.composure) || 50) * 0.30) / 100,
      0.25, 1
    );
    var longShotSkill = Number(carrier.longShots) || 50;
    var shotScore = shotQuality * 50 + angleQuality * 27 + laneQuality * 23;
    if (distanceToGoal > this.pitchWidth * 0.25) {
      shotScore += clamp((longShotSkill - 68) * 0.22, -9, 7);
    }
    if (carrier.role === "ST") shotScore += 3;
    if (carrier.role === "LW" || carrier.role === "RW") shotScore += 1.5;
    shotScore = clamp(shotScore, 0, 100);

    var passScore = 0;
    if (bestPass && bestPass.mate) {
      passScore = clamp((Number(bestPass.score) + 30) * 0.42, 0, 76);
      if (bestPass.laneClear) passScore += 12;
      else passScore -= 28;
      var forwardGain = Number(bestPass.forwardGain) || 0;
      passScore += clamp(forwardGain / Math.max(1, this.pitchWidth * 0.10) * 8, -9, 12);
      passScore += clamp((Number(bestPass.openSpace) || 0) * 0.12, 0, 9);
      var receiver = bestPass.mate;
      var receiverFinishing = (Number(receiver.shooting) || 50) * 0.62 +
        (Number(receiver.composure) || 50) * 0.38;
      if (receiverFinishing >= (Number(carrier.shooting) || 50) + 8) passScore += 4;
      if (isAttackerRole(receiver.role) && forwardGain > 12) passScore += 3;
      passScore *= 0.88 + decisionQuality * 0.12;
    }

    var dribbleSkill = (Number(carrier.dribbling) || 50) * 0.30 +
      (Number(carrier.technique) || 50) * 0.18 +
      (Number(carrier.agility) || 50) * 0.15 +
      (Number(carrier.flair) || 50) * 0.12 +
      (Number(carrier.balance) || 50) * 0.08 +
      (Number(carrier.acceleration) || 50) * 0.07 +
      (Number(carrier.decisions) || 50) * 0.10;
    var isolationBonus = pressureDistance >= 28 && pressureDistance <= 118 ? 12 : 0;
    var pressurePenalty = pressureDistance < 24 ? 16 :
      (pressureDistance < 36 ? 8 : 0);
    var crowdPenalty = Math.max(0, forwardMarkers - 1) * 10;
    var runSpaceBonus = clamp((nearestForwardSpace - 22) / 5, 0, 16);
    var dribbleScore = clamp(dribbleSkill * 0.62 + isolationBonus +
      runSpaceBonus - pressurePenalty - crowdPenalty, 0, 100);
    var activePattern = this._tfAttackPattern &&
      this._tfAttackPattern.side === carrier.side &&
      this.matchSeconds <= this._tfAttackPattern.expiresAt
      ? this._tfAttackPattern : null;
    var wideCarrier = ["LW", "RW", "LM", "RM"].indexOf(carrier.role) >= 0;
    if (activePattern && activePattern.type === "wideIsolation" && wideCarrier &&
        pressureDistance >= 24 && pressureDistance <= 140) {
      dribbleScore = clamp(dribbleScore + 14, 0, 100);
    }

    var preferredAction = "carry";
    if (shotScore >= 70 && shotScore >= passScore + 5 &&
        shotScore >= dribbleScore + 9) {
      preferredAction = "shot";
    } else if (bestPass && bestPass.laneClear && passScore >= 55 &&
        passScore >= shotScore - 4 && passScore >= dribbleScore + 4) {
      preferredAction = "pass";
    } else if (dribbleScore >= 58 && dribbleScore >= passScore + 5 &&
        dribbleScore >= shotScore + 4 && pressureDistance >= 24) {
      preferredAction = "dribble";
    } else if (bestPass && bestPass.laneClear && passScore >= 48 &&
        passScore >= dribbleScore + 3) {
      preferredAction = "pass";
    }

    var rivalScore = Math.max(passScore, dribbleScore);
    var shotEdge = shotScore - rivalScore;
    var shotThresholdAdjustment = clamp(
      (passScore - shotScore) * 0.00032 * (0.72 + decisionQuality * 0.28),
      -0.022, 0.022
    );
    var shotProbabilityMultiplier = clamp(
      0.94 + shotEdge * 0.0042 +
      ((Number(carrier.composure) || 50) - 70) * 0.0012,
      0.78, 1.22
    );
    var dribbleRateMultiplier = clamp(
      0.90 + (dribbleScore - 45) * 0.008,
      0.68, 1.20
    );
    if (preferredAction === "dribble") {
      dribbleRateMultiplier = Math.min(1.24, dribbleRateMultiplier + 0.045);
    }
    return {
      preferredAction: preferredAction,
      shotScore: shotScore,
      passScore: clamp(passScore, 0, 100),
      dribbleScore: dribbleScore,
      decisionQuality: decisionQuality,
      shotThresholdAdjustment: shotThresholdAdjustment,
      shotProbabilityMultiplier: shotProbabilityMultiplier,
      dribbleRateMultiplier: dribbleRateMultiplier
    };
  };

  MatchEngine.prototype.attackAIversion = "0.32.0-pattern-execution-variation";
  MatchEngine.prototype.offBallAIversion = "0.33.0-coordinated-player-spacing";
  MatchEngine.prototype.onBallAIversion = "0.11.0-wide-isolation-decisions";

  
  // Goal presentation v2: a larger, faster-moving team huddle around the scorer.
  // Kept at the end of the engine so it overrides legacy goal-presentation hooks.
  MatchEngine.prototype.beginGoalCelebration = function (scorer, kickoffSide, goalPoint) {
    if (!scorer) return;

    var self = this;
    var direction = scorer.side === "home" ? 1 : -1;
    var duration = 4.8;
    var centerX = clamp(
      scorer.x - direction * 22,
      this.padX + 28,
      this.padX + this.pitchWidth - 28
    );
    var centerY = clamp(scorer.y, this.padY + 28, this.padY + this.pitchHeight - 28);
    var teammates = this.players.filter(function (player) {
      return player.side === scorer.side && player.id !== scorer.id && player.role !== "GK";
    });
    teammates.sort(function (a, b) { return dist(a, scorer) - dist(b, scorer); });

    var participants = [scorer];
    var offsets = [
      { x: 28, y: -24 },
      { x: 28, y: 24 },
      { x: 52, y: -42 },
      { x: 52, y: 42 },
      { x: 76, y: 0 }
    ];

    scorer.targetX = centerX;
    scorer.targetY = centerY;
    teammates.slice(0, 5).forEach(function (player, index) {
      var offset = offsets[index];
      player.targetX = clamp(
        centerX - direction * offset.x,
        self.padX + 22,
        self.padX + self.pitchWidth - 22
      );
      player.targetY = clamp(
        centerY + offset.y,
        self.padY + 22,
        self.padY + self.pitchHeight - 22
      );
      participants.push(player);
    });

    this.players.forEach(function (player) {
      if (participants.indexOf(player) < 0) {
        player.targetX = player.x;
        player.targetY = player.y;
      }
    });

    this.goalCelebration = {
      scorerId: scorer.id,
      scorerName: scorer.name,
      side: scorer.side,
      kickoffSide: kickoffSide || (scorer.side === "home" ? "away" : "home"),
      elapsed: 0,
      duration: duration,
      centerX: centerX,
      centerY: centerY,
      participantIds: participants.map(function (player) { return player.id; }),
      goalX: goalPoint && typeof goalPoint.x === "number" ? goalPoint.x : centerX,
      goalY: goalPoint && typeof goalPoint.y === "number" ? goalPoint.y : centerY
    };

    this.resetCooldown = 0;
    this.actionCooldown = 0;
    this.dribbleTimer = 0;
    this.pendingAction = null;
    this.ball.x = this.goalCelebration.goalX;
    this.ball.y = this.goalCelebration.goalY;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.inFlight = false;
    this.ball.flightTime = 0;
    this.ball.flightDuration = 0;
    this.ball.passToId = null;
    this.ball.ownerId = null;
    this._tfAttackPattern = null;
    this._tfWallRun = null;
  };

  MatchEngine.prototype.updateGoalCelebration = function (dt) {
    var celebration = this.goalCelebration;
    if (!celebration) return;

    celebration.elapsed = Math.min(celebration.duration, celebration.elapsed + dt);
    this.players.forEach(function (player) {
      var dx = player.targetX - player.x;
      var dy = player.targetY - player.y;
      var distance = Math.hypot(dx, dy);
      if (distance > 0.8) {
        // Faster approach makes the huddle read clearly before the presentation ends.
        var speed = Math.max(130, Number(player.speed) || 160) * 1.6;
        var stepDistance = Math.min(distance, speed * dt);
        player.x += dx / distance * stepDistance;
        player.y += dy / distance * stepDistance;
      }
    });

    if (celebration.elapsed >= celebration.duration) {
      var kickoffSide = celebration.kickoffSide;
      this.goalCelebration = null;
      this.resetPositionsForKickoff(kickoffSide);
      this.resetCooldown = 0.45;
    }
  };


  // Pre-match broadcast sequence: preview -> walkout -> lineup -> tactical positions -> kickoff.
  MatchEngine.prototype.beginMatchIntro = function (options) {
    if (this._tfMatchIntro) return true;
    if (!Array.isArray(this.players) || this.players.length < 2) return false;
    var opts = options || {};
    var sideIndexes = { home: 0, away: 0 };
    var centerX = this.padX + this.pitchWidth / 2;
    var pitchBottom = this.padY + this.pitchHeight;
    var entries = [];

    this.players.forEach(function (player) {
      var side = player.side === "away" ? "away" : "home";
      var index = sideIndexes[side]++;
      var formationX = Number(player.x);
      var formationY = Number(player.y);
      if (!isFinite(formationX)) formationX = Number(player.targetX) || centerX;
      if (!isFinite(formationY)) formationY = Number(player.targetY) || this.height / 2;
      var lineupX = centerX + (side === "home" ? -30 : 30);
      var lineupY = this.padY + this.pitchHeight * (0.13 + index * 0.074);
      var entryX = centerX + (side === "home" ? -34 : 34) + ((index % 3) - 1) * 9;
      var entryY = Math.min(this.height - 16, pitchBottom + 5 + Math.floor(index / 3) * 3);
      entries.push({
        player: player, index: index,
        entryX: entryX, entryY: entryY,
        lineupX: lineupX, lineupY: lineupY,
        formationX: formationX, formationY: formationY
      });
      player.x = entryX;
      player.y = entryY;
      player.targetX = lineupX;
      player.targetY = lineupY;
    }, this);

    this._tfMatchIntro = {
      phase: "preview",
      elapsed: 0,
      phaseElapsed: 0,
      kickoffSide: opts.kickoffSide === "away" ? "away" : "home",
      previewDuration: clamp(Number(opts.previewDuration) || 2.0, 0.8, 3.0),
      walkoutDuration: clamp(Number(opts.walkoutDuration) || 3.8, 1.5, 6.0),
      lineupDuration: clamp(Number(opts.lineupDuration) || 1.7, 0.6, 3.0),
      formationDuration: clamp(Number(opts.formationDuration) || 2.5, 1.0, 4.0),
      entries: entries
    };
    this.ball.ownerId = null;
    this.ball.passToId = null;
    this.ball.inFlight = false;
    this.ball.x = centerX;
    this.ball.y = this.height / 2;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.pendingAction = null;
    this.actionCooldown = 0;
    this.dribbleTimer = 0;
    this.statusText = "Предматчевая презентация";
    this.lastEvent = "Предматчевое превью";
    return true;
  };

  MatchEngine.prototype.completeMatchIntro = function () {
    var intro = this._tfMatchIntro;
    if (!intro) return false;
    intro.entries.forEach(function (entry) {
      var player = entry.player;
      player.x = entry.formationX;
      player.y = entry.formationY;
      player.targetX = entry.formationX;
      player.targetY = entry.formationY;
    });
    this._tfMatchIntro = null;
    this.statusText = "Матч идёт";
    this.assignInitialPossession(intro.kickoffSide);
    var kicker = this.getPlayerById(this.ball.ownerId);
    if (kicker) {
      kicker.targetX = kicker.x;
      kicker.targetY = kicker.y;
    }
    this.lastEvent = "Стартовый свисток";
    return true;
  };

  MatchEngine.prototype.skipMatchIntro = function () {
    return this.completeMatchIntro();
  };

  MatchEngine.prototype.updateMatchIntro = function (dt) {
    var intro = this._tfMatchIntro;
    if (!intro) return false;
    var safeDt = clamp(dt === undefined ? 1 / 60 : Number(dt), 0.001, 0.05);
    intro.elapsed += safeDt;
    intro.phaseElapsed += safeDt;
    function easeOut(value) {
      var t = clamp(value, 0, 1);
      return 1 - Math.pow(1 - t, 3);
    }
    function easeInOut(value) {
      var t = clamp(value, 0, 1);
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    if (intro.phase === "preview") {
      if (intro.phaseElapsed >= intro.previewDuration) {
        intro.phase = "walkout";
        intro.phaseElapsed = 0;
      }
      return true;
    }
    if (intro.phase === "walkout") {
      var walkoutProgress = easeOut(intro.phaseElapsed / intro.walkoutDuration);
      intro.entries.forEach(function (entry) {
        var stagger = entry.index * 0.018;
        var progress = easeOut((intro.phaseElapsed - stagger) /
          Math.max(0.1, intro.walkoutDuration - stagger));
        entry.player.x = entry.entryX + (entry.lineupX - entry.entryX) * progress;
        entry.player.y = entry.entryY + (entry.lineupY - entry.entryY) * progress;
      });
      if (intro.phaseElapsed >= intro.walkoutDuration || walkoutProgress >= 1) {
        intro.entries.forEach(function (entry) {
          entry.player.x = entry.lineupX;
          entry.player.y = entry.lineupY;
        });
        intro.phase = "lineup";
        intro.phaseElapsed = 0;
      }
      return true;
    }
    if (intro.phase === "lineup") {
      if (intro.phaseElapsed >= intro.lineupDuration) {
        intro.phase = "formation";
        intro.phaseElapsed = 0;
      }
      return true;
    }
    if (intro.phase === "formation") {
      var formationProgress = easeInOut(intro.phaseElapsed / intro.formationDuration);
      intro.entries.forEach(function (entry) {
        entry.player.x = entry.lineupX + (entry.formationX - entry.lineupX) * formationProgress;
        entry.player.y = entry.lineupY + (entry.formationY - entry.lineupY) * formationProgress;
      });
      if (intro.phaseElapsed >= intro.formationDuration || formationProgress >= 1) {
        this.completeMatchIntro();
      }
      return true;
    }
    this.completeMatchIntro();
    return true;
  };

  var tfMatchIntroOriginalUpdate = MatchEngine.prototype.update;
  MatchEngine.prototype.update = function (dt) {
    if (this._tfMatchIntro) {
      this.updateMatchIntro(dt);
      return;
    }
    return tfMatchIntroOriginalUpdate.call(this, dt);
  };

  var tfMatchIntroOriginalGetSnapshot = MatchEngine.prototype.getSnapshot;
  MatchEngine.prototype.getSnapshot = function () {
    var snapshot = tfMatchIntroOriginalGetSnapshot.call(this);
    if (this._tfMatchIntro) {
      snapshot.matchIntro = {
        phase: this._tfMatchIntro.phase,
        elapsed: this._tfMatchIntro.elapsed,
        kickoffSide: this._tfMatchIntro.kickoffSide
      };
    } else {
      snapshot.matchIntro = null;
    }
    return snapshot;
  };

  global.TacticForgeMatchEngine = MatchEngine;
  global.TacticForgeMatchEngine.version = "0.25.0-individual-dribble-skills";
  global.TacticForgeMatchEngine.MatchEngine = MatchEngine;
  global.TacticForgeMatchEngine.clampSideNormX = clampSideNormX;
  global.TacticForgeMatchEngine.getPressCoverTarget = getPressCoverTarget;
})(typeof window !== "undefined" ? window : globalThis);
