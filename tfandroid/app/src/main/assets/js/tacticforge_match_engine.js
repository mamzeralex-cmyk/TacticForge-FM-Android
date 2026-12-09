(function (global) {
  "use strict";

  var FORMATIONS = {
    "4-4-2": [
      { number: 1, name: "Вратарь", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "Левый защ.", role: "LB", homeX: 0.22, homeY: 0.17 },
      { number: 4, name: "Центр. защ. Л", role: "CB", homeX: 0.20, homeY: 0.38 },
      { number: 5, name: "Центр. защ. П", role: "CB", homeX: 0.20, homeY: 0.62 },
      { number: 2, name: "Правый защ.", role: "RB", homeX: 0.22, homeY: 0.83 },
      { number: 7, name: "Левый хав", role: "LM", homeX: 0.45, homeY: 0.18 },
      { number: 8, name: "Центр. хав Л", role: "CM", homeX: 0.43, homeY: 0.40 },
      { number: 6, name: "Центр. хав П", role: "CM", homeX: 0.43, homeY: 0.60 },
      { number: 11, name: "Правый хав", role: "RM", homeX: 0.45, homeY: 0.82 },
      { number: 9, name: "Нападающий Л", role: "ST", homeX: 0.68, homeY: 0.36 },
      { number: 10, name: "Нападающий П", role: "ST", homeX: 0.68, homeY: 0.64 }
    ],
    "4-3-3": [
      { number: 1, name: "Вратарь", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "Левый защ.", role: "LB", homeX: 0.22, homeY: 0.17 },
      { number: 4, name: "Центр. защ. Л", role: "CB", homeX: 0.20, homeY: 0.38 },
      { number: 5, name: "Центр. защ. П", role: "CB", homeX: 0.20, homeY: 0.62 },
      { number: 2, name: "Правый защ.", role: "RB", homeX: 0.22, homeY: 0.83 },
      { number: 8, name: "Центр. хав Л", role: "CM", homeX: 0.44, homeY: 0.29 },
      { number: 6, name: "Опорник", role: "CDM", homeX: 0.35, homeY: 0.50 },
      { number: 10, name: "Центр. хав П", role: "CAM", homeX: 0.50, homeY: 0.70 },
      { number: 7, name: "Левый вингер", role: "LW", homeX: 0.68, homeY: 0.19 },
      { number: 9, name: "Центрфорвард", role: "ST", homeX: 0.73, homeY: 0.50 },
      { number: 11, name: "Правый вингер", role: "RW", homeX: 0.68, homeY: 0.81 }
    ],
    "4-2-3-1": [
      { number: 1, name: "Вратарь", role: "GK", homeX: 0.06, homeY: 0.50 },
      { number: 3, name: "Левый защ.", role: "LB", homeX: 0.22, homeY: 0.17 },
      { number: 4, name: "Центр. защ. Л", role: "CB", homeX: 0.20, homeY: 0.38 },
      { number: 5, name: "Центр. защ. П", role: "CB", homeX: 0.20, homeY: 0.62 },
      { number: 2, name: "Правый защ.", role: "RB", homeX: 0.22, homeY: 0.83 },
      { number: 6, name: "Опорник Л", role: "CDM", homeX: 0.36, homeY: 0.38 },
      { number: 8, name: "Опорник П", role: "CDM", homeX: 0.36, homeY: 0.62 },
      { number: 7, name: "Левый инсайд", role: "LAM", homeX: 0.56, homeY: 0.22 },
      { number: 10, name: "Атакующий хав", role: "CAM", homeX: 0.58, homeY: 0.50 },
      { number: 11, name: "Правый инсайд", role: "RAM", homeX: 0.56, homeY: 0.78 },
      { number: 9, name: "Нападающий", role: "ST", homeX: 0.73, homeY: 0.50 }
    ]
  };

  var TACTIC_PROFILES = {
    balanced: {
      label: "Баланс",
      attackShiftX: 0.26,
      defenseShiftX: 0.16,
      lateralShiftY: 0.16,
      pressRadius: 135,
      passInterval: 0.72,
      shotChance: 0.055,
      forwardBias: 1.15,
      speedMult: 1.02
    },
    attacking: {
      label: "Атака",
      attackShiftX: 0.36,
      defenseShiftX: 0.22,
      lateralShiftY: 0.20,
      pressRadius: 170,
      passInterval: 0.58,
      shotChance: 0.075,
      forwardBias: 1.55,
      speedMult: 1.09
    },
    defensive: {
      label: "Оборона",
      attackShiftX: 0.18,
      defenseShiftX: 0.10,
      lateralShiftY: 0.13,
      pressRadius: 105,
      passInterval: 0.80,
      shotChance: 0.036,
      forwardBias: 0.80,
      speedMult: 0.99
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

  function isAttackerRole(role) {
    return role === "ST" || role === "LW" || role === "RW" || role === "CAM" || role === "LAM" || role === "RAM";
  }

  function MatchEngine(options) {
    var opts = options || {};
    this.canvas = opts.canvas || null;
    this.width = opts.width || (this.canvas ? this.canvas.width : 1050);
    this.height = opts.height || (this.canvas ? this.canvas.height : 680);
    this.onFx = typeof opts.onFx === "function" ? opts.onFx : null;
    this.onAfterDraw = typeof opts.onAfterDraw === "function" ? opts.onAfterDraw : null;
    this.onStateChange = typeof opts.onStateChange === "function" ? opts.onStateChange : null;

    this.padX = 42;
    this.padY = 34;
    this.pitchWidth = this.width - this.padX * 2;
    this.pitchHeight = this.height - this.padY * 2;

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
    this.matchSeconds = 0;
    this.durationSeconds = 90 * 60;
    this.timeScale = 45;
    this.actionCooldown = 0;
    this.dribbleTimer = 0;
    this.resetCooldown = 0;
    this.statusText = "Матч идёт";
    this.lastEvent = "Стартовый свисток";
    this.pendingShot = null;

    this.ball = {
      x: this.width / 2,
      y: this.height / 2,
      ownerId: null,
      passToId: null,
      inFlight: false,
      flightTime: 0,
      flightDuration: 0,
      startX: this.width / 2,
      startY: this.height / 2,
      endX: this.width / 2,
      endY: this.height / 2
    };

    this.players = [];
    this.createTeams(opts.homePlayers, opts.awayPlayers);
    this.assignInitialPossession("home");
  }

  MatchEngine.prototype.setTeamTactic = function (side, cfg) {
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
      });
    }
    if (tacticCfg.mentality && TACTIC_PROFILES[tacticCfg.mentality]) {
      this.tactics[side].mentality = tacticCfg.mentality;
    }
    this.recordEvent(
      this.getMinute() + "' Тактика (" + (side === "home" ? "ХОЗ" : "ГОС") + "): " +
      this.tactics[side].formation + " · " + TACTIC_PROFILES[this.tactics[side].mentality].label
    );
  };

  MatchEngine.prototype.getProfile = function (side) {
    var key = this.tactics[side] ? this.tactics[side].mentality : "balanced";
    return TACTIC_PROFILES[key] || TACTIC_PROFILES.balanced;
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
        var rating = Number(tpl.rating || tpl.overall || 75);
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
          baseNormX: normX,
          baseNormY: normY,
          x: px,
          y: py,
          targetX: px,
          targetY: py,
          speed: role === "GK"
            ? 105 + (gkSkill - 75) * 0.6
            : (132 + (pace - 75) * 0.9) * (isAttackerRole(role) ? 1.07 : 1.0),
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
    this.ball.inFlight = false;
    this.ball.passToId = null;
    this.pendingShot = null;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.4;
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
      kicker.x = this.width / 2 + (side === "home" ? -16 : 16);
      kicker.y = this.height / 2;
      this.ball.x = kicker.x;
      this.ball.y = kicker.y;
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
    return {
      minute: this.getMinute(),
      score: { home: this.score.home, away: this.score.away },
      statusText: this.statusText,
      lastEvent: this.lastEvent,
      tactics: {
        home: { formation: this.tactics.home.formation, mentality: this.tactics.home.mentality },
        away: { formation: this.tactics.away.formation, mentality: this.tactics.away.mentality }
      }
    };
  };

  MatchEngine.prototype.step = function (dt) {
    this.update(dt === undefined ? 1 / 60 : dt);
    this.draw();
  };

  MatchEngine.prototype.update = function (dt) {
    var safeDt = clamp(dt === undefined ? 1 / 60 : dt, 0.001, 0.05);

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
      if (Math.hypot(opp.x - cx, opp.y - cy) < 16) return false;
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

      if (t >= 1) this.resolveBallArrival();
      return;
    }

    var owner = this.getPlayerById(this.ball.ownerId);
    if (!owner) {
      var nearest = this.players
        .filter(function (p) { return p.role !== "GK"; })
        .sort(function (a, b) { return dist(a, self.ball) - dist(b, self.ball); })[0];
      if (nearest) this.ball.ownerId = nearest.id;
      return;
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

    var dribblePush = (isDefenderRole(owner.role) ? 55 : 95) * profile.forwardBias;
    var lateralAvoid = Math.sin(this.matchSeconds * 0.45 + owner.number) * 20;
    if (closestOpp && dist(closestOpp, owner) < 44) {
      lateralAvoid += closestOpp.y > owner.y ? -46 : 46;
    }

    owner.targetX = clamp(owner.x + nx * dribblePush, this.padX + 26, this.padX + this.pitchWidth - 26);
    owner.targetY = clamp(owner.y + ny * 32 + lateralAvoid, this.padY + 24, this.padY + this.pitchHeight - 24);

    this.ball.x = owner.x + nx * 10;
    this.ball.y = owner.y + ny * 10;
    this.dribbleTimer += dt;

    if (this.actionCooldown > 0) return;

    var distToGoal = dist(owner, goal);
    var inShootingZone = distToGoal < this.pitchWidth * 0.28;

    if (inShootingZone && !isDefenderRole(owner.role) && this.hasClearLane(owner, goal, owner.side) && Math.random() < profile.shotChance) {
      this.performShot(owner);
      return;
    }

    if (closestOpp && dist(closestOpp, owner) < 20 && Math.random() < 0.024) {
      this.ball.ownerId = closestOpp.id;
      this.dribbleTimer = 0;
      this.actionCooldown = 0.5;
      this.recordEvent(this.getMinute() + "' Отбор: " + closestOpp.name);
      return;
    }

    var underPressure = closestOpp && dist(closestOpp, owner) < 38;
    if (this.dribbleTimer > profile.passInterval || underPressure || (isDefenderRole(owner.role) && this.dribbleTimer > 0.35)) {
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
      var openBonus = clamp(nearestOppToMate * 0.8, 0, 90);
      var laneBonus = self.hasClearLane(passer, mate, passer.side) ? 55 : -70;
      var backPassPenalty = 0;
      if (forwardGain < -12) {
        backPassPenalty = inOwnThird ? -260 : -85;
      }
      var lineProgressionBonus = forwardGain > 15 ? forwardGain * 1.15 * profile.forwardBias : 0;
      var distancePenalty = d > self.pitchWidth * 0.52 ? -120 : 0;

      return {
        mate: mate,
        score: lineProgressionBonus + openBonus + laneBonus + backPassPenalty + distancePenalty - d * 0.12 + Math.random() * 24
      };
    }).sort(function (a, b) { return b.score - a.score; });

    var target = scored[0].mate;
    var from = { x: this.ball.x, y: this.ball.y };
    var to = { x: target.x, y: target.y };

    this.ball.ownerId = null;
    this.ball.inFlight = true;
    this.ball.passToId = target.id;
    this.ball.flightTime = 0;
    this.ball.flightDuration = clamp(dist(from, to) / 620, 0.18, 0.55);
    this.ball.startX = from.x;
    this.ball.startY = from.y;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.35;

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

    var gkY = gk ? gk.y : this.height / 2;
    var spread = clamp(36 - (shooter.shooting - 75) * 0.4, 14, 42);
    var aimOffset = gkY > goal.y ? -spread : spread;
    var targetY = clamp(goal.y + aimOffset + (Math.random() - 0.5) * 18, goal.y - 42, goal.y + 42);
    var from = { x: this.ball.x, y: this.ball.y };
    var to = { x: goal.x, y: targetY };

    this.ball.ownerId = null;
    this.ball.inFlight = true;
    this.ball.passToId = null;
    this.ball.flightTime = 0;
    this.ball.flightDuration = clamp(dist(from, to) / 820, 0.16, 0.38);
    this.ball.startX = from.x;
    this.ball.startY = from.y;
    this.ball.endX = to.x;
    this.ball.endY = to.y;
    this.dribbleTimer = 0;
    this.actionCooldown = 0.65;
    this.pendingShot = { shooter: shooter, defendingSide: defendingSide, gk: gk, to: to };

    this.emitFx({ type: "shot", from: from, to: to, player: shooter });
    this.recordEvent(this.getMinute() + "' Удар по воротам: " + shooter.name);
  };

  MatchEngine.prototype.resolveBallArrival = function () {
    var shotInfo = this.pendingShot;
    this.pendingShot = null;
    this.ball.inFlight = false;

    if (shotInfo) {
      var shooter = shotInfo.shooter;
      var defendingSide = shotInfo.defendingSide;
      var gk = shotInfo.gk;
      var to = shotInfo.to;
      var gkDist = gk ? Math.abs((gk.y || this.height / 2) - to.y) : 999;
      var saveChance = clamp(0.45 + ((gk ? gk.gkSkill : 75) - (shooter.shooting || 75)) * 0.008, 0.25, 0.72);
      var saved = gk && gkDist < 36 && Math.random() < saveChance;

      if (saved) {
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
        this.actionCooldown = 0.45;
        return;
      }

      if (shooter.side === "home") this.score.home += 1;
      else this.score.away += 1;

      this.emitFx({ type: "goal", x: to.x, y: to.y, player: shooter });
      this.recordEvent(
        this.getMinute() + "' ГОЛ! " + shooter.name + " (" + this.score.home + " : " + this.score.away + ")"
      );
      this.resetCooldown = 1.2;
      this.resetPositionsForKickoff(defendingSide);
      return;
    }

    var intended = this.getPlayerById(this.ball.passToId);
    this.ball.passToId = null;

    if (intended) {
      var interceptor = null;
      for (var j = 0; j < this.players.length; j++) {
        var cand = this.players[j];
        if (cand.side !== intended.side && cand.role !== "GK" && dist(cand, this.ball) < 18) {
          interceptor = cand;
          break;
        }
      }
      var interceptChance = clamp(0.24 - ((intended.passing || 75) - 75) * 0.004, 0.12, 0.35);
      if (interceptor && Math.random() < interceptChance) {
        this.ball.ownerId = interceptor.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.4;
        this.recordEvent(this.getMinute() + "' Перехват: " + interceptor.name);
        return;
      }
      this.ball.ownerId = intended.id;
      this.dribbleTimer = 0;
      this.actionCooldown = 0.28;
    }
  };

  MatchEngine.prototype.updatePlayersMovement = function (dt) {
    var self = this;
    var ballNormX = clamp((this.ball.x - this.padX) / this.pitchWidth, 0, 1);
    var ballNormY = clamp((this.ball.y - this.padY) / this.pitchHeight, 0, 1);
    var owner = this.getPlayerById(this.ball.ownerId);
    var ballOwnerSide = owner ? owner.side : null;

    var closestBySide = { home: null, away: null };
    ["home", "away"].forEach(function (side) {
      var fieldPlayers = self.players.filter(function (p) { return p.side === side && p.role !== "GK"; });
      fieldPlayers.sort(function (a, b) { return dist(a, self.ball) - dist(b, self.ball); });
      closestBySide[side] = fieldPlayers[0] || null;
    });

    this.players.forEach(function (p) {
      var profile = self.getProfile(p.side);
      var hasTeamBall = ballOwnerSide === p.side;
      var dirSign = p.side === "home" ? 1 : -1;
      var shiftX = (hasTeamBall ? profile.attackShiftX : -profile.defenseShiftX) * dirSign;
      var shiftY = (ballNormY - 0.5) * profile.lateralShiftY;

      if (p.role === "GK") {
        var ownGoal = self.getOwnGoalCenter(p.side);
        var gkX = ownGoal.x + (p.side === "home" ? 28 : -28);
        var gkY = clamp(
          self.height / 2 + (self.ball.y - self.height / 2) * 0.38,
          self.height / 2 - 52,
          self.height / 2 + 52
        );
        p.targetX = gkX;
        p.targetY = gkY;
      } else if (p.id !== self.ball.ownerId) {
        var zoneNormX = clamp(p.baseNormX + shiftX, 0.12, 0.88);
        var zoneNormY = clamp(p.baseNormY + shiftY, 0.12, 0.88);

        if (hasTeamBall) {
          var blendToBall = isAttackerRole(p.role) ? 0.24 : 0.16;
          zoneNormX = clamp(zoneNormX * (1 - blendToBall) + ballNormX * blendToBall + 0.05 * dirSign, 0.16, 0.90);
          zoneNormY = clamp(zoneNormY + Math.sin(self.matchSeconds * 0.5 + p.number) * 0.06, 0.12, 0.88);
        } else if (isDefenderRole(p.role)) {
          zoneNormX = clamp(p.baseNormX - 0.05 * dirSign, 0.12, 0.72);
        }

        var tx = self.padX + zoneNormX * self.pitchWidth;
        var ty = self.padY + zoneNormY * self.pitchHeight;

        if (!hasTeamBall && closestBySide[p.side] && closestBySide[p.side].id === p.id) {
          if (dist(p, self.ball) < profile.pressRadius * 2.2) {
            tx = self.ball.x;
            ty = self.ball.y;
          }
        }

        p.targetX = clamp(tx, self.padX + 20, self.padX + self.pitchWidth - 20);
        p.targetY = clamp(ty, self.padY + 20, self.padY + self.pitchHeight - 20);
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
    var stripes = 10;
    var stripeW = this.pitchWidth / stripes;
    for (var i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
      ctx.fillRect(this.padX + i * stripeW, this.padY, stripeW, this.pitchHeight);
    }

    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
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

    var goalH = 92;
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
        ctx.fillStyle = "rgba(250, 204, 21, 0.28)";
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
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, 6.5, 0, Math.PI * 2);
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
    this.drawPitch(ctx);
    this.drawPlayers(ctx);
    this.drawBall(ctx);

    if (this.onAfterDraw) this.onAfterDraw(ctx);
  };

  global.TacticForgeMatchEngine = MatchEngine;
  global.TacticForgeMatchEngine.MatchEngine = MatchEngine;
})(typeof window !== "undefined" ? window : globalThis);
