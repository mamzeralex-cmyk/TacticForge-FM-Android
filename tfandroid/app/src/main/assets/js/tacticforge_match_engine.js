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
      shotChance: 0.095,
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
      shotChance: 0.13,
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
      shotChance: 0.065,
      forwardBias: 0.88,
      speedMult: 1.00
    }
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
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
    return role === "ST" || role === "LW" || role === "RW" || role === "CAM" || role === "LAM" || role === "RAM";
  }

  // Tactical duties add individual behaviour without replacing the player's base position.
  var PLAYER_DUTIES = {
    GK: ["sweeper_keeper", "traditional_keeper"],
    CB: ["central_defender", "stopper", "cover_defender", "ball_playing_defender"],
    FB: ["full_back", "wing_back", "inverted_full_back"],
    DM: ["anchor", "half_back", "ball_winning_midfielder", "deep_lying_playmaker", "regista"],
    CM: ["central_midfielder", "box_to_box", "mezzala", "advanced_playmaker", "carrilero"],
    AM: ["attacking_midfielder", "trequartista", "shadow_striker"],
    W: ["winger", "inverted_winger", "inside_forward", "wide_playmaker"],
    ST: ["advanced_forward", "poacher", "target_forward", "pressing_forward", "deep_lying_forward", "false_nine"]
  };

  function defaultDutyForPosition(role) {
    if (role === "GK") return "traditional_keeper";
    if (role === "CB") return "central_defender";
    if (role === "LB" || role === "RB") return "full_back";
    if (role === "CDM") return "anchor";
    if (role === "CM") return "central_midfielder";
    if (role === "CAM" || role === "LAM" || role === "RAM") return "attacking_midfielder";
    if (role === "LW" || role === "RW" || role === "LM" || role === "RM") return "winger";
    return "advanced_forward";
  }

  function isWideDuty(duty) {
    return duty === "winger" || duty === "wide_playmaker" || duty === "wing_back";
  }

  function MatchEngine(options) {
    var opts = options || {};
    this.canvas = opts.canvas || null;
    this.width = opts.width || (this.canvas ? this.canvas.width : 1050);
    this.height = opts.height || (this.canvas ? this.canvas.height : 680);
    this.onFx = typeof opts.onFx === "function" ? opts.onFx : null;
    this.onAfterDraw = typeof opts.onAfterDraw === "function" ? opts.onAfterDraw : null;
    this.onStateChange = typeof opts.onStateChange === "function" ? opts.onStateChange : null;
    this.onMatchEnd = typeof opts.onMatchEnd === "function" ? opts.onMatchEnd : null;

    // Reserve room around the pitch for stadium stands, supporters and dugouts.
    this.padX = Math.max(58, Math.round(this.width * 0.065));
    this.padY = Math.max(76, Math.round(this.height * 0.115));
    this.pitchWidth = Math.max(220, this.width - this.padX * 2);
    this.pitchHeight = Math.max(150, this.height - this.padY - Math.max(66, Math.round(this.height * 0.12)));
    this.goalHalfHeight = 48;

    this.tactics = {
      home: {
        formation: FORMATIONS[opts.homeFormation] ? opts.homeFormation : "4-3-3",
        mentality: TACTIC_PROFILES[opts.homeMentality] ? opts.homeMentality : "balanced"
      },
      away: {
        formation: FORMATIONS[opts.awayFormation] ? opts.awayFormation : "4-4-2",
        mentality: TACTIC_PROFILES[opts.awayMentality] ? opts.awayMentality : "balanced"
      }
    };

    this.score = { home: 0, away: 0 };
    this.stats = {
      home: { shots: 0, onTarget: 0, passes: 0, saves: 0, possessionTicks: 0 },
      away: { shots: 0, onTarget: 0, passes: 0, saves: 0, possessionTicks: 0 }
    };

    this.matchSeconds = 0;
    this.durationSeconds = 90 * 60;
    this.timeScale = 45;
    this.actionCooldown = 0;
    this.dribbleTimer = 0;
    this.resetCooldown = 0;
    this.statusText = "Матч идёт";
    this.lastEvent = "Стартовый свисток";
    this.pendingAction = null;
    this.finished = false;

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
        var compatibleDuties = self.getAvailablePlayerRoles(p.role);
        if (compatibleDuties.indexOf(p.duty) === -1) {
          p.duty = defaultDutyForPosition(p.role);
        }
        p.baseNormX = side === "home" ? tpl.homeX : 1 - tpl.homeX;
        p.baseNormY = tpl.homeY;
      });
    }
    if (tacticCfg.mentality && TACTIC_PROFILES[tacticCfg.mentality]) {
      this.tactics[side].mentality = tacticCfg.mentality;
    }
    if (tacticCfg.style) this.tactics[side].style = tacticCfg.style;
    if (tacticCfg.pressing) this.tactics[side].pressing = tacticCfg.pressing;
    if (tacticCfg.tempo) this.tactics[side].tempo = tacticCfg.tempo;
    if (typeof tacticCfg.motivation === "number") this.tactics[side].motivation = clamp(tacticCfg.motivation, 0.94, 1.10);
    this.recordEvent(
      this.getMinute() + "' Тактика (" + (side === "home" ? "ХОЗ" : "ГОС") + "): " +
      this.tactics[side].formation + " · " + TACTIC_PROFILES[this.tactics[side].mentality].label
    );
  };

  MatchEngine.prototype.setPlayerRole = function (side, playerId, duty) {
    var player = this.getPlayerById(playerId);
    if (!player || player.side !== side || typeof duty !== "string") return false;
    var allowedGroup = player.role === "GK" ? "GK"
      : player.role === "CB" ? "CB"
      : (player.role === "LB" || player.role === "RB") ? "FB"
      : player.role === "CDM" ? "DM"
      : (player.role === "CM") ? "CM"
      : (player.role === "CAM" || player.role === "LAM" || player.role === "RAM") ? "AM"
      : (player.role === "LW" || player.role === "RW" || player.role === "LM" || player.role === "RM") ? "W" : "ST";
    if (PLAYER_DUTIES[allowedGroup].indexOf(duty) === -1) return false;
    player.duty = duty;
    this.recordEvent(this.getMinute() + "' Роль изменена: " + player.name);
    return true;
  };

  MatchEngine.prototype.getAvailablePlayerRoles = function (position) {
    var group = position === "GK" ? "GK"
      : position === "CB" ? "CB"
      : (position === "LB" || position === "RB") ? "FB"
      : position === "CDM" ? "DM"
      : position === "CM" ? "CM"
      : (position === "CAM" || position === "LAM" || position === "RAM") ? "AM"
      : (position === "LW" || position === "RW" || position === "LM" || position === "RM") ? "W" : "ST";
    return (PLAYER_DUTIES[group] || []).slice();
  };

  var PLAYER_INSTRUCTIONS = ["balanced","hold_position","get_forward","move_inside","press_more","safer_passing","shoot_more"];

  MatchEngine.prototype.setPlayerInstruction = function (side, playerId, instruction) {
    var player = this.getPlayerById(playerId);
    if (!player || player.side !== side || PLAYER_INSTRUCTIONS.indexOf(instruction) === -1) return false;
    player.instruction = instruction;
    this.recordEvent(this.getMinute() + "' Инструкция изменена: " + player.name);
    return true;
  };

  MatchEngine.prototype.getAvailablePlayerInstructions = function () {
    return PLAYER_INSTRUCTIONS.slice();
  };

  MatchEngine.prototype.substitutePlayer = function (side, outgoingId, replacement) {
    var outgoing = this.getPlayerById(outgoingId);
    if (!outgoing || outgoing.side !== side || !replacement || this.finished) return false;
    var incomingId = replacement.sourceId || replacement.id || replacement.playerId || replacement.name;
    if (incomingId && this.players.some(function (p) { return p.side === side && p.sourceId === incomingId; })) return false;
    var slot = {
      id: outgoing.id, side: outgoing.side, number: outgoing.number, role: outgoing.role,
      duty: outgoing.duty, instruction: outgoing.instruction,
      baseNormX: outgoing.baseNormX, baseNormY: outgoing.baseNormY,
      x: outgoing.x, y: outgoing.y, targetX: outgoing.targetX, targetY: outgoing.targetY
    };
    var rating = Number(replacement.rating || replacement.ca || 75);
    var pace = Number(replacement.pace || rating);
    var incoming = {
      id: slot.id, side: slot.side, number: slot.number,
      name: replacement.name || "Запасной",
      role: slot.role, duty: slot.duty || defaultDutyForPosition(slot.role),
      instruction: slot.instruction || "balanced",
      baseNormX: slot.baseNormX, baseNormY: slot.baseNormY,
      x: slot.x, y: slot.y, targetX: slot.targetX, targetY: slot.targetY,
      sourceId: incomingId || null,
      rating: rating,
      passing: Number(replacement.passing || rating),
      shooting: Number(replacement.shooting || rating),
      gkSkill: Number(replacement.gk || rating),
      speed: slot.role === "GK" ? 112 + (Number(replacement.gk || rating) - 75) * 0.65
        : (142 + (pace - 75) * 0.95) * (isAttackerRole(slot.role) ? 1.08 : 1)
    };
    var index = this.players.indexOf(outgoing);
    this.players[index] = incoming;
    if (this.ball.ownerId === outgoing.id) this.ball.ownerId = incoming.id;
    this.recordEvent(this.getMinute() + "' Замена: " + outgoing.name + " → " + incoming.name);
    return true;
  };

  MatchEngine.prototype.getProfile = function (side) {
    var key = this.tactics[side] ? this.tactics[side].mentality : "balanced";
    var base = TACTIC_PROFILES[key] || TACTIC_PROFILES.balanced;
    var tactic = this.tactics[side] || {};
    var profile = {};
    Object.keys(base).forEach(function(k) { profile[k] = base[k]; });
    if (tactic.pressing === "high") profile.pressRadius *= 1.28;
    if (tactic.pressing === "low") profile.pressRadius *= 0.72;
    if (tactic.tempo === "fast") { profile.passInterval *= 0.82; profile.speedMult *= 1.08; }
    if (tactic.tempo === "slow") { profile.passInterval *= 1.22; profile.speedMult *= 0.94; }
    if (tactic.style === "direct") { profile.forwardBias *= 1.22; profile.passInterval *= 0.92; }
    if (tactic.style === "counter") { profile.forwardBias *= 1.16; profile.shotChance *= 1.08; }
    if (tactic.style === "wide") profile.lateralShiftY *= 1.28;
    if (typeof tactic.motivation === "number") {
      profile.shotChance *= tactic.motivation;
      profile.forwardBias *= 1 + (tactic.motivation - 1) * 0.45;
    }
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
        var pace = Number(tpl.pace || tpl.speed || rating);
        var passing = Number(tpl.passing || tpl.pass || rating);
        var shooting = Number(tpl.shooting || tpl.shot || rating);
        var gkSkill = Number(tpl.gk || tpl.reflexes || rating);

        self.players.push({
          id: side + "-" + (idx + 1),
          side: side,
          number: tpl.number || idx + 1,
          name: tpl.name || ((isHome ? "Хоз." : "Гост.") + " #" + (idx + 1)),
          role: role,
          duty: tpl.duty || tpl.playerRole || defaultDutyForPosition(role),
          baseNormX: normX,
          baseNormY: normY,
          x: px,
          y: py,
          targetX: px,
          targetY: py,
          speed: role === "GK"
            ? 112 + (gkSkill - 75) * 0.65
            : (142 + (pace - 75) * 0.95) * (isAttackerRole(role) ? 1.08 : 1.0),
          sourceId: tpl.sourceId || tpl.id || tpl.playerId || tpl.name || null,
          rating: rating,
          passing: passing,
          shooting: shooting,
          gkSkill: gkSkill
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
    this.dribbleTimer = 0;
    this.actionCooldown = 0.35;
    this.assignInitialPossession(kickoffSide || "home");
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
    if (this.onFx) this.onFx(payload);
  };

  MatchEngine.prototype.recordEvent = function (text) {
    this.lastEvent = text;
    if (this.onStateChange) this.onStateChange(this.getSnapshot());
  };

  MatchEngine.prototype.getMinute = function () {
    return Math.min(90, Math.floor(this.matchSeconds / 60) + 1);
  };

  MatchEngine.prototype.getSnapshot = function () {
    var totalTicks = Math.max(1, this.stats.home.possessionTicks + this.stats.away.possessionTicks);
    var homePoss = Math.round((this.stats.home.possessionTicks / totalTicks) * 100);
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
          passes: this.stats.home.passes,
          saves: this.stats.home.saves,
          possession: homePoss
        },
        away: {
          shots: this.stats.away.shots,
          onTarget: this.stats.away.onTarget,
          passes: this.stats.away.passes,
          saves: this.stats.away.saves,
          possession: awayPoss
        }
      }
    };
  };

  MatchEngine.prototype.step = function (dt) {
    this.update(dt === undefined ? 1 / 60 : dt);
    this.draw();
  };

  MatchEngine.prototype.update = function (dt) {
    if (this.finished) return;
    var safeDt = clamp(dt === undefined ? 1 / 60 : dt, 0.001, 0.05);

    if (this.resetCooldown > 0) {
      this.resetCooldown = Math.max(0, this.resetCooldown - safeDt);
      this.updatePlayersMovement(safeDt);
      return;
    }

    this.matchSeconds = Math.min(this.durationSeconds, this.matchSeconds + safeDt * this.timeScale);
    if (this.matchSeconds >= this.durationSeconds) {
      this.finished = true;
      this.statusText = "Матч завершён";
      this.recordEvent("Финальный свисток: " + this.score.home + " : " + this.score.away);
      if (this.onMatchEnd) this.onMatchEnd(this.getSnapshot());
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

      // Intercept passes while the ball is travelling, not only at the destination.
      if (this.pendingAction && this.pendingAction.type === "pass") {
        var receiver = this.pendingAction.target;
        var interceptors = this.players.filter(function (p) {
          return receiver && p.side !== receiver.side && p.role !== "GK";
        });
        var bestInterceptor = null;
        var bestDistance = 18;
        for (var ii = 0; ii < interceptors.length; ii++) {
          var candidate = interceptors[ii];
          var candidateDistance = dist(candidate, this.ball);
          if (candidateDistance < bestDistance) {
            bestDistance = candidateDistance;
            bestInterceptor = candidate;
          }
        }
        if (bestInterceptor) {
          var receiverSkill = receiver ? (receiver.passing || receiver.rating || 76) : 76;
          var tackleSkill = bestInterceptor.rating || 76;
          var interceptionChance = clamp(0.18 + (tackleSkill - receiverSkill) * 0.006, 0.08, 0.42);
          if (Math.random() < interceptionChance * Math.min(1, dt * 18)) {
            var interceptedPasser = this.pendingAction.passer;
            this.pendingAction = null;
            this.ball.inFlight = false;
            this.ball.passToId = null;
            this.ball.ownerId = bestInterceptor.id;
            this.ball.z = 0;
            this.dribbleTimer = 0;
            this.actionCooldown = 0.42;
            this.recordEvent(this.getMinute() + "' Перехват в центре поля: " + bestInterceptor.name);
            return;
          }
        }
      }

      if (t >= 1) this.resolveBallArrival();
      return;
    }

    this.ball.z = 0;
    var owner = this.getPlayerById(this.ball.ownerId);
    if (!owner) {
      var nearest = this.players
        .filter(function (p) { return p.role !== "GK"; })
        .sort(function (a, b) { return dist(a, self.ball) - dist(b, self.ball); })[0];
      if (nearest) this.ball.ownerId = nearest.id;
      return;
    }

    if (this.stats[owner.side]) {
      this.stats[owner.side].possessionTicks += 1;
    }

    var profile = this.getProfile(owner.side);
    var goal = this.getGoalCenter(owner.side);
    var dirX = goal.x - owner.x;
    var dirY = goal.y - owner.y;
    var len = Math.hypot(dirX, dirY) || 1;
    var nx = dirX / len;
    var ny = dirY / len;

    var closestOpp = this.players
      .filter(function (p) { return p.side !== owner.side && p.role !== "GK"; })
      .sort(function (a, b) { return dist(a, owner) - dist(b, owner); })[0];

    // Вратарь быстро вводит мяч в игру
    if (owner.role === "GK" && this.dribbleTimer > 0.22) {
      this.performPass(owner);
      return;
    }

    var ownerDuty = owner.duty || defaultDutyForPosition(owner.role);
    var dribbleFactor = ownerDuty === "regista" || ownerDuty === "deep_lying_playmaker" || ownerDuty === "advanced_playmaker" ? 0.78
      : ownerDuty === "inside_forward" || ownerDuty === "inverted_winger" || ownerDuty === "mezzala" ? 1.18
      : ownerDuty === "target_forward" ? 0.88 : 1;
    var dribblePush = (isDefenderRole(owner.role) ? 62 : 102) * profile.forwardBias * dribbleFactor;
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
    var shootMore = owner.instruction === "shoot_more";
    var inShootingZone = distToGoal < this.pitchWidth * (shootMore ? 0.43 : 0.36);
    var angleFactor = Math.max(0.25, 1 - Math.abs(owner.y - goal.y) / (this.pitchHeight * 0.65));

    if (
      inShootingZone &&
      !isDefenderRole(owner.role) &&
      this.hasClearLane(owner, goal, owner.side) &&
      Math.random() < profile.shotChance * angleFactor * (shootMore ? 1.9 : 1)
    ) {
      this.performShot(owner);
      return;
    }

    if (closestOpp && dist(closestOpp, owner) < 25 && Math.random() < 0.035) {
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
      var mateDuty = mate.duty || defaultDutyForPosition(mate.role);
      var receiverRoleBonus = (isAttackerRole(mate.role) && forwardGain > 5 ? 24 : 0) +
        (mateDuty === "advanced_playmaker" || mateDuty === "regista" || mateDuty === "deep_lying_playmaker" ? 28 : 0) +
        (mateDuty === "poacher" || mateDuty === "advanced_forward" || mateDuty === "inside_forward" ? 20 : 0) +
        (mateDuty === "target_forward" && d < 180 ? 18 : 0);
      var pressuredReceiverPenalty = nearestOppToMate < 24 ? -55 : 0;
      var safePassAdjustment = passer.instruction === "safer_passing" ? (nearestOppToMate > 42 ? 28 : -35) - Math.max(0, d - 150) * 0.22 : 0;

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
          receiverRoleBonus +
          pressuredReceiverPenalty +
          safePassAdjustment +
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
    this.pendingAction = { type: "pass", passer: passer, target: target };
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

      this.emitFx({ type: "goal", x: to.x, y: to.y, player: shooter });
      this.recordEvent(
        this.getMinute() + "' ГОЛ! " + shooter.name + " (" + this.score.home + " : " + this.score.away + ")"
      );
      this.resetCooldown = 1.1;
      this.resetPositionsForKickoff(defendingSide);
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
    var secondBySide = { home: null, away: null };

    ["home", "away"].forEach(function (side) {
      var fieldPlayers = self.players.filter(function (p) { return p.side === side && p.role !== "GK"; });
      fieldPlayers.sort(function (a, b) { return dist(a, self.ball) - dist(b, self.ball); });
      closestBySide[side] = fieldPlayers[0] || null;
      secondBySide[side] = fieldPlayers[1] || null;
    });

    this.players.forEach(function (p) {
      var profile = self.getProfile(p.side);
      var hasTeamBall = ballOwnerSide === p.side;
      var dirSign = p.side === "home" ? 1 : -1;
      var ownGoal = self.getOwnGoalCenter(p.side);
      var goal = self.getGoalCenter(p.side);
      var shiftX = (hasTeamBall ? profile.attackShiftX : -profile.defenseShiftX) * dirSign;
      var shiftY = (ballNormY - 0.5) * profile.lateralShiftY;

      if (p.role === "GK") {
        var keeperDuty = p.duty || "traditional_keeper";
        var keeperStep = keeperDuty === "sweeper_keeper" && (hasTeamBall || Math.abs(ballNormX - (p.side === "home" ? 0 : 1)) > 0.18) ? 58 : 26;
        p.targetX = ownGoal.x + (p.side === "home" ? keeperStep : -keeperStep);
        p.targetY = clamp(
          self.height / 2 + (self.ball.y - self.height / 2) * 0.42,
          self.height / 2 - self.goalHalfHeight,
          self.height / 2 + self.goalHalfHeight
        );
      } else if (p.id !== self.ball.ownerId) {
        var zoneNormX = clamp(p.baseNormX + shiftX, 0.13, 0.89);
        var zoneNormY = clamp(p.baseNormY + shiftY, 0.12, 0.88);
        var tx;
        var ty;

        if (hasTeamBall) {
          // Possession: create passing angles and make purposeful runs beyond the ball.
          var blendToBall = isAttackerRole(p.role) ? 0.30 : (isMidfielderRole(p.role) ? 0.22 : 0.12);
          zoneNormX = clamp(zoneNormX * (1 - blendToBall) + ballNormX * blendToBall + 0.045 * dirSign, 0.14, 0.91);
          // Keep distinct attacking lanes: wide players stretch the pitch while central players stagger.
          var laneSide = p.baseNormY < 0.5 ? -1 : 1;
          var wideRole = p.role === "LW" || p.role === "RW" || p.role === "LM" || p.role === "RM";
          var laneWidth = wideRole ? 0.085 : (isMidfielderRole(p.role) ? 0.025 : 0.012);
          zoneNormY = clamp(
            zoneNormY + laneSide * laneWidth + Math.sin(self.matchSeconds * 0.32 + p.number) * 0.012,
            0.07, 0.93
          );

          if (isAttackerRole(p.role)) {
            var runDistance = p.role === "ST" ? 0.125 : 0.085;
            var ballAhead = (ballNormX - p.baseNormX) * dirSign;
            var runTrigger = ballAhead > 0.08 ? runDistance : runDistance * 0.45;
            // Make diagonal runs beyond the ball without dragging every attacker into the same lane.
            zoneNormX = clamp(zoneNormX + dirSign * runTrigger, 0.15, 0.95);
            if (p.role === "LW" || p.role === "LAM") {
              zoneNormY = clamp(zoneNormY - (p.role === "LW" ? 0.025 : 0.012), 0.06, 0.94);
            }
            if (p.role === "RW" || p.role === "RAM") {
              zoneNormY = clamp(zoneNormY + (p.role === "RW" ? 0.025 : 0.012), 0.06, 0.94);
            }
            if (p.role === "ST") {
              // Centre-forward alternates between the central channel and a shoulder run.
              zoneNormY = clamp(zoneNormY + Math.sin(self.matchSeconds * 0.22 + p.number) * 0.035, 0.20, 0.80);
            }
          } else if (isMidfielderRole(p.role)) {
            var supportDirection = (p.role === "CDM" ? 0.005 : (p.role === "CAM" ? 0.065 : 0.035)) * dirSign;
            zoneNormX = clamp(zoneNormX + supportDirection, 0.13, 0.90);
          } else if (p.role === "LB" || p.role === "RB") {
            // Full-backs provide a measured overlap when the team is established in possession.
            var ballInAdvancedHalf = (ballNormX - 0.48) * dirSign > 0;
            if (ballInAdvancedHalf) zoneNormX = clamp(zoneNormX + dirSign * 0.055, 0.14, 0.86);
          }
        } else {
          // Out of possession: one player presses, the next screens the passing lane.
          // Keep the block compact around the ball while preserving each player's line.
          var compactness = isDefenderRole(p.role) ? 0.14 : (isMidfielderRole(p.role) ? 0.24 : 0.08);
          var defensiveLaneSide = p.baseNormY < 0.5 ? -1 : 1;
          var defensiveWidth = (p.role === "LB" || p.role === "RB" || p.role === "LW" || p.role === "RW") ? 0.035 : 0.008;
          zoneNormY = clamp(
            zoneNormY * (1 - compactness) + ballNormY * compactness + defensiveLaneSide * defensiveWidth,
            0.08, 0.92
          );
          if (owner) {
            var ballCarrierNormX = clamp((owner.x - self.padX) / self.pitchWidth, 0, 1);
            var linePull = isDefenderRole(p.role) ? 0.10 : 0.055;
            zoneNormX = clamp(zoneNormX * (1 - linePull) + ballCarrierNormX * linePull, 0.12, 0.82);
          }
          if (isDefenderRole(p.role)) {
            zoneNormX = clamp(p.baseNormX - 0.025 * dirSign, 0.12, 0.73);
          }
          if (closestBySide[p.side] && closestBySide[p.side].id === p.id) {
            var pressRange = profile.pressRadius * (p.instruction === "press_more" ? 2.05 : 1.65);
            if (dist(p, self.ball) < pressRange) {
              // Approach from the goal side instead of running directly into the carrier.
              var pressDx = ownGoal.x - self.ball.x;
              var pressDy = ownGoal.y - self.ball.y;
              var pressLen = Math.hypot(pressDx, pressDy) || 1;
              tx = self.ball.x + (pressDx / pressLen) * 20;
              ty = self.ball.y + (pressDy / pressLen) * 20;
            }
          } else if (secondBySide[p.side] && secondBySide[p.side].id === p.id && owner) {
            // The second defender screens the forward passing lane and protects the centre.
            tx = owner.x + (ownGoal.x - owner.x) * 0.38;
            ty = owner.y + (self.height / 2 - owner.y) * 0.24;
          }
        }

        // Individual tactical duties shape off-ball movement in possession and defence.
        var instruction = p.instruction || "balanced";
        if (instruction === "hold_position") {
          zoneNormX = clamp(zoneNormX * 0.30 + p.baseNormX * 0.70, 0.12, 0.88);
          zoneNormY = clamp(zoneNormY * 0.30 + p.baseNormY * 0.70, 0.08, 0.92);
        } else if (instruction === "get_forward" && hasTeamBall) {
          zoneNormX = clamp(zoneNormX + dirSign * 0.085, 0.14, 0.95);
        } else if (instruction === "move_inside" && hasTeamBall) {
          zoneNormY = clamp(zoneNormY * 0.48 + 0.5 * 0.52, 0.16, 0.84);
        }
        var duty = p.duty || defaultDutyForPosition(p.role);
        if (hasTeamBall) {
          if (duty === "advanced_playmaker" || duty === "regista" || duty === "trequartista") {
            zoneNormY = clamp(zoneNormY * 0.78 + 0.5 * 0.22, 0.16, 0.84);
            zoneNormX = clamp(zoneNormX - dirSign * (duty === "regista" ? 0.045 : 0.005), 0.14, 0.84);
          } else if (duty === "shadow_striker") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.105, 0.18, 0.96);
          } else if (duty === "carrilero") {
            zoneNormY = clamp(p.baseNormY + (p.baseNormY < 0.5 ? -0.085 : 0.085), 0.04, 0.96);
          } else if (duty === "winger" || duty === "wide_playmaker") {
            zoneNormY = clamp(p.baseNormY + (p.baseNormY < 0.5 ? -0.07 : 0.07), 0.04, 0.96);
          } else if (duty === "inverted_winger" || duty === "inside_forward") {
            zoneNormY = clamp(zoneNormY * 0.72 + 0.5 * 0.28, 0.18, 0.82);
            zoneNormX = clamp(zoneNormX + dirSign * (duty === "inside_forward" ? 0.075 : 0.045), 0.15, 0.94);
          } else if (duty === "false_nine" || duty === "deep_lying_forward") {
            zoneNormX = clamp(zoneNormX - dirSign * 0.075, 0.18, 0.86);
          } else if (duty === "poacher" || duty === "advanced_forward") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.065, 0.18, 0.96);
          } else if (duty === "target_forward") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.035, 0.18, 0.93);
          } else if (duty === "mezzala") {
            zoneNormY = clamp(zoneNormY + (p.baseNormY < 0.5 ? -0.065 : 0.065), 0.06, 0.94);
            zoneNormX = clamp(zoneNormX + dirSign * 0.045, 0.15, 0.92);
          } else if (duty === "box_to_box") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.055, 0.14, 0.92);
          } else if (duty === "anchor" || duty === "half_back") {
            zoneNormX = clamp(zoneNormX - dirSign * 0.055, 0.12, 0.72);
          } else if (duty === "wing_back") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.085, 0.16, 0.91);
            zoneNormY = clamp(p.baseNormY + (p.baseNormY < 0.5 ? -0.055 : 0.055), 0.04, 0.96);
          } else if (duty === "inverted_full_back") {
            zoneNormY = clamp(zoneNormY * 0.62 + 0.5 * 0.38, 0.22, 0.78);
            zoneNormX = clamp(zoneNormX + dirSign * 0.015, 0.14, 0.82);
          } else if (duty === "stopper") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.035, 0.12, 0.78);
          } else if (duty === "cover_defender" || duty === "half_back") {
            zoneNormX = clamp(zoneNormX - dirSign * 0.045, 0.10, 0.72);
          }
        } else {
          if (duty === "ball_winning_midfielder" || duty === "pressing_forward" || duty === "stopper") {
            zoneNormX = clamp(zoneNormX + dirSign * 0.035, 0.12, 0.84);
          }
          if (duty === "anchor" || duty === "cover_defender" || duty === "half_back") {
            zoneNormX = clamp(zoneNormX - dirSign * 0.035, 0.10, 0.74);
          }
        }

        if (tx === undefined) tx = self.padX + zoneNormX * self.pitchWidth;
        if (ty === undefined) ty = self.padY + zoneNormY * self.pitchHeight;

        // Nearby attackers offer a short passing option instead of clustering on the ball.
        if (hasTeamBall && owner && isMidfielderRole(p.role) && dist(p, owner) < 70) {
          ty += (p.baseNormY < 0.5 ? -1 : 1) * 22;
        }

        p.targetX = clamp(tx, self.padX + 18, self.padX + self.pitchWidth - 18);
        p.targetY = clamp(ty, self.padY + 18, self.padY + self.pitchHeight - 18);
      }

      var dx = p.targetX - p.x;
      var dy = p.targetY - p.y;
      var d = Math.hypot(dx, dy);
      if (d > 1) {
        var movementBoost = (!hasTeamBall && p.id === (closestBySide[p.side] && closestBySide[p.side].id)) ? (p.instruction === "press_more" ? 1.28 : 1.12) : 1;
        var stepDist = Math.min(d, p.speed * profile.speedMult * movementBoost * dt);
        p.x += (dx / d) * stepDist;
        p.y += (dy / d) * stepDist;
      }
    });

    // Lightweight separation prevents teammates and opponents from occupying the same spot.
    for (var i = 0; i < this.players.length; i++) {
      for (var j = i + 1; j < this.players.length; j++) {
        var a = this.players[i];
        var b = this.players[j];
        var dx2 = b.x - a.x;
        var dy2 = b.y - a.y;
        var d2 = Math.hypot(dx2, dy2);
        if (d2 > 0 && d2 < 23) {
          var push = (23 - d2) * 0.22;
          var px = (dx2 / d2) * push;
          var py = (dy2 / d2) * push;
          if (a.id !== this.ball.ownerId) { a.x -= px; a.y -= py; }
          if (b.id !== this.ball.ownerId) { b.x += px; b.y += py; }
          a.x = clamp(a.x, this.padX + 8, this.padX + this.pitchWidth - 8);
          b.x = clamp(b.x, this.padX + 8, this.padX + this.pitchWidth - 8);
          a.y = clamp(a.y, this.padY + 8, this.padY + this.pitchHeight - 8);
          b.y = clamp(b.y, this.padY + 8, this.padY + this.pitchHeight - 8);
        }
      }
    }
  };

  MatchEngine.prototype.drawStadium = function (ctx) {
    var w = this.width;
    var h = this.height;
    var left = Math.max(5, this.padX - 56);
    var right = Math.min(w - 5, this.padX + this.pitchWidth + 56);
    var top = 5;
    var bottom = Math.min(h - 5, this.padY + this.pitchHeight + 58);
    var pitchBottom = this.padY + this.pitchHeight;

    // Stadium bowl, stand tiers and roof beams.
    ctx.fillStyle = "#0b1422";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#263449";
    ctx.fillRect(left, top, Math.max(1, right - left), Math.max(1, bottom - top));
    ctx.fillStyle = "#40516a";
    ctx.fillRect(left + 5, top + 5, Math.max(1, right - left - 10), 12);
    ctx.fillRect(left + 5, bottom - 17, Math.max(1, right - left - 10), 12);
    ctx.fillRect(left + 5, top + 5, 12, Math.max(1, bottom - top - 10));
    ctx.fillRect(right - 17, top + 5, 12, Math.max(1, bottom - top - 10));
    ctx.fillStyle = "#718096";
    ctx.fillRect(left + 20, top + 20, 3, 5);
    ctx.fillRect(right - 23, top + 20, 3, 5);

    // Crowd sectors: home colours on the left, away colours on the right.
    var homeCrowd = ["#dc5265", "#b83250", "#e7eaf0", "#d7a85a"];
    var awayCrowd = ["#4778b8", "#285b99", "#e7eaf0", "#d7a85a"];
    var seed = 17;
    function random() {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    }
    function supporter(x, y, palette) {
      ctx.beginPath();
      ctx.arc(x, y, 1.3 + random() * 1.35, 0, Math.PI * 2);
      ctx.fillStyle = palette[Math.floor(random() * palette.length)];
      ctx.fill();
    }
    for (var x = left + 22; x < right - 18; x += 10) {
      var palette = x < (left + right) / 2 ? homeCrowd : awayCrowd;
      for (var ty = 24; ty < Math.max(25, this.padY - 12); ty += 9) supporter(x, ty, palette);
      for (var by = pitchBottom + 10; by < bottom - 23; by += 9) supporter(x, by, palette);
    }
    for (var y = top + 22; y < bottom - 18; y += 10) {
      for (var lx = left + 22; lx < this.padX - 12; lx += 9) supporter(lx, y, homeCrowd);
      for (var rx = this.padX + this.pitchWidth + 12; rx < right - 18; rx += 9) supporter(rx, y, awayCrowd);
    }

    // Two separate dugouts, each with five visible substitute silhouettes.
    var benchY = Math.min(h - 48, pitchBottom + 17);
    var benchW = Math.max(74, Math.min(150, this.pitchWidth * 0.27));
    var gap = Math.max(10, Math.min(26, this.pitchWidth * 0.05));
    var totalW = benchW * 2 + gap;
    var firstX = Math.max(4, (w - totalW) / 2);
    var teams = [
      { x: firstX, color: "#dc5265", label: "HOME SUBS" },
      { x: firstX + benchW + gap, color: "#4778b8", label: "AWAY SUBS" }
    ];
    teams.forEach(function (team) {
      ctx.fillStyle = "rgba(7, 13, 24, 0.98)";
      ctx.fillRect(team.x, benchY, benchW, 24);
      ctx.strokeStyle = team.color;
      ctx.lineWidth = 2;
      ctx.strokeRect(team.x, benchY, benchW, 24);
      ctx.fillStyle = "#64748b";
      ctx.fillRect(team.x + 5, benchY + 16, benchW - 10, 3);
      for (var i = 0; i < 5; i++) {
        var sx = team.x + 12 + i * ((benchW - 24) / 4);
        ctx.beginPath();
        ctx.arc(sx, benchY + 7, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = team.color;
        ctx.fill();
        ctx.fillStyle = "#dbe4ef";
        ctx.fillRect(sx - 2.5, benchY + 11, 5, 4);
      }
      ctx.font = "bold 7px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "#e2e8f0";
      ctx.fillText(team.label, team.x + benchW / 2, Math.min(h - 5, benchY + 34));
    });
  };

  MatchEngine.prototype.drawPitch = function (ctx) {
    var stripes = 10;
    var stripeW = this.pitchWidth / stripes;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
      ctx.fillRect(this.padX + i * stripeW, this.padY, stripeW, this.pitchHeight);
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 3;
    ctx.strokeRect(this.padX, this.padY, this.pitchWidth, this.pitchHeight);

    var midX = this.padX + this.pitchWidth / 2;
    var midY = this.padY + this.pitchHeight / 2;
    ctx.beginPath();
    ctx.moveTo(midX, this.padY);
    ctx.lineTo(midX, this.padY + this.pitchHeight);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(midX, midY, 68, 0, Math.PI * 2);
    ctx.stroke();

    var penW = this.pitchWidth * 0.16;
    var penH = this.pitchHeight * 0.56;
    var penTop = midY - penH / 2;
    ctx.strokeRect(this.padX, penTop, penW, penH);
    ctx.strokeRect(this.padX + this.pitchWidth - penW, penTop, penW, penH);

    var goalH = this.goalHalfHeight * 2;
    var goalTop = midY - goalH / 2;
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f8fafc";
    ctx.strokeRect(this.padX - 14, goalTop, 14, goalH);
    ctx.strokeRect(this.padX + this.pitchWidth, goalTop, 14, goalH);
  };

  MatchEngine.prototype.drawPlayers = function (ctx) {
    var self = this;
    this.players.forEach(function (p) {
      var isHome = p.side === "home";
      var hasBall = p.id === self.ball.ownerId;

      if (hasBall) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(250, 204, 21, 0.30)";
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fillStyle = isHome ? "#ef4444" : "#3b82f6";
      ctx.fill();
      ctx.lineWidth = hasBall ? 3 : 2;
      ctx.strokeStyle = hasBall ? "#facc15" : "#ffffff";
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.role, p.x, p.y);
    });
  };

  MatchEngine.prototype.drawBall = function (ctx) {
    var zLift = this.ball.z || 0;
    if (zLift > 0.5) {
      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y + 4, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fill();
    }

    var radius = 6.5 + Math.min(3.5, zLift * 0.2);
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y - zLift, radius, 0, Math.PI * 2);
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
    this.drawStadium(ctx);
    this.drawPitch(ctx);
    this.drawPlayers(ctx);
    this.drawBall(ctx);

    if (this.onAfterDraw) this.onAfterDraw(ctx);
  };

  global.TacticForgeMatchEngine = MatchEngine;
  global.TacticForgeMatchEngine.MatchEngine = MatchEngine;
})(typeof window !== "undefined" ? window : globalThis);
