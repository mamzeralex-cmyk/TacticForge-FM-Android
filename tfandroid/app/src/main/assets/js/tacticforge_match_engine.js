(function (global) {
  "use strict";

  const FORMATIONS = {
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

  const TACTIC_PROFILES = {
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

  class MatchEngine {
    constructor(options = {}) {
      this.canvas = options.canvas || null;
      this.width = options.width || (this.canvas ? this.canvas.width : 1050);
      this.height = options.height || (this.canvas ? this.canvas.height : 680);
      this.onFx = typeof options.onFx === "function" ? options.onFx : null;
      this.onAfterDraw = typeof options.onAfterDraw === "function" ? options.onAfterDraw : null;
      this.onStateChange = typeof options.onStateChange === "function" ? options.onStateChange : null;

      this.padX = 42;
      this.padY = 34;
      this.pitchWidth = this.width - this.padX * 2;
      this.pitchHeight = this.height - this.padY * 2;

      this.tactics = {
        home: {
          formation: FORMATIONS[options.homeFormation] ? options.homeFormation : "4-3-3",
          mentality: TACTIC_PROFILES[options.homeMentality] ? options.homeMentality : "balanced"
        },
        away: {
          formation: FORMATIONS[options.awayFormation] ? options.awayFormation : "4-4-2",
          mentality: TACTIC_PROFILES[options.awayMentality] ? options.awayMentality : "balanced"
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
      this.createTeams(options.homePlayers, options.awayPlayers);
      this.assignInitialPossession("home");
    }

    setTeamTactic(side, { formation, mentality } = {}) {
      if (!this.tactics[side]) return;
      if (formation && FORMATIONS[formation]) {
        this.tactics[side].formation = formation;
        const tplList = FORMATIONS[formation];
        const sidePlayers = this.players.filter((p) => p.side === side);
        sidePlayers.forEach((p, idx) => {
          const tpl = tplList[idx];
          if (!tpl) return;
          p.role = tpl.role;
          p.baseNormX = side === "home" ? tpl.homeX : 1 - tpl.homeX;
          p.baseNormY = tpl.homeY;
        });
      }
      if (mentality && TACTIC_PROFILES[mentality]) {
        this.tactics[side].mentality = mentality;
      }
      this.recordEvent(
        `${this.getMinute()}' Тактика (${side === "home" ? "ХОЗ" : "ГОС"}): ${this.tactics[side].formation} · ${TACTIC_PROFILES[this.tactics[side].mentality].label}`
      );
    }

    getProfile(side) {
      const key = this.tactics[side] ? this.tactics[side].mentality : "balanced";
      return TACTIC_PROFILES[key] || TACTIC_PROFILES.balanced;
    }

    createTeams(customHome, customAway) {
      this.players = [];

      const buildSide = (side, customList) => {
        const isHome = side === "home";
        const formationName = this.tactics[side].formation;
        const baseFormation = FORMATIONS[formationName] || FORMATIONS["4-4-2"];
        const source = Array.isArray(customList) && customList.length === 11
          ? customList.map((item, i) => ({ ...baseFormation[i], ...item }))
          : baseFormation;

        source.forEach((tpl, idx) => {
          const normX = typeof tpl.homeX === "number"
            ? (isHome ? tpl.homeX : 1 - tpl.homeX)
            : (isHome ? baseFormation[idx].homeX : 1 - baseFormation[idx].homeX);
          const normY = typeof tpl.homeY === "number" ? tpl.homeY : baseFormation[idx].homeY;
          const px = this.padX + normX * this.pitchWidth;
          const py = this.padY + normY * this.pitchHeight;
          const role = tpl.role || "CM";
          const rating = Number(tpl.rating || tpl.overall || 75);
          const pace = Number(tpl.pace || tpl.speed || rating);
          const passing = Number(tpl.passing || tpl.pass || rating);
          const shooting = Number(tpl.shooting || tpl.shot || rating);
          const gkSkill = Number(tpl.gk || tpl.reflexes || rating);

          this.players.push({
            id: `${side}-${idx + 1}`,
            side: side,
            number: tpl.number || idx + 1,
            name: tpl.name || `${isHome ? "Хоз." : "Гост."} #${idx + 1}`,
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
            rating,
            passing,
            shooting,
            gkSkill
          });
        });
      };

      buildSide("home", customHome);
      buildSide("away", customAway);
    }

    resetPositionsForKickoff(kickoffSide) {
      this.players.forEach((p) => {
        const px = this.padX + p.baseNormX * this.pitchWidth;
        const py = this.padY + p.baseNormY * this.pitchHeight;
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
    }

    assignInitialPossession(side) {
      const candidates = this.players.filter((p) => p.side === side && p.role !== "GK");
      const kicker =
        candidates.find((p) => p.role === "CAM" || p.role === "CM" || p.role === "ST") ||
        candidates[0];
      if (kicker) {
        this.ball.ownerId = kicker.id;
        kicker.x = this.width / 2 + (side === "home" ? -16 : 16);
        kicker.y = this.height / 2;
        this.ball.x = kicker.x;
        this.ball.y = kicker.y;
      }
    }

    getPlayerById(id) {
      return this.players.find((p) => p.id === id) || null;
    }

    getGoalCenter(attackingSide) {
      return {
        x: attackingSide === "home" ? this.padX + this.pitchWidth : this.padX,
        y: this.height / 2
      };
    }

    getOwnGoalCenter(side) {
      return {
        x: side === "home" ? this.padX : this.padX + this.pitchWidth,
        y: this.height / 2
      };
    }

    // Положительное значение означает продвижение к чужим воротам
    getForwardProgress(side, fromPoint, toPoint) {
      const dir = side === "home" ? 1 : -1;
      return (toPoint.x - fromPoint.x) * dir;
    }

    emitFx(payload) {
      if (this.onFx) {
        this.onFx(payload);
      }
    }

    recordEvent(text) {
      this.lastEvent = text;
      if (this.onStateChange) {
        this.onStateChange(this.getSnapshot());
      }
    }

    getMinute() {
      return Math.min(90, Math.floor(this.matchSeconds / 60) + 1);
    }

    getSnapshot() {
      return {
        minute: this.getMinute(),
        score: { ...this.score },
        statusText: this.statusText,
        lastEvent: this.lastEvent,
        tactics: {
          home: { ...this.tactics.home },
          away: { ...this.tactics.away }
        }
      };
    }

    step(dt = 1 / 60) {
      this.update(dt);
      this.draw();
    }

    update(dt = 1 / 60) {
      const safeDt = clamp(dt, 0.001, 0.05);

      if (this.resetCooldown > 0) {
        this.resetCooldown = Math.max(0, this.resetCooldown - safeDt);
        this.updatePlayersMovement(safeDt);
        return;
      }

      this.matchSeconds = Math.min(this.durationSeconds, this.matchSeconds + safeDt * this.timeScale);
      if (this.matchSeconds >= this.durationSeconds) {
        this.statusText = "Матч завершён";
        this.recordEvent(`Финальный свисток: ${this.score.home} : ${this.score.away}`);
        return;
      }

      if (this.actionCooldown > 0) {
        this.actionCooldown = Math.max(0, this.actionCooldown - safeDt);
      }

      this.updateBall(safeDt);
      this.updatePlayersMovement(safeDt);

      if (this.onStateChange) {
        this.onStateChange(this.getSnapshot());
      }
    }

    hasClearLane(from, to, ownerSide) {
      const opponents = this.players.filter((p) => p.side !== ownerSide && p.role !== "GK");
      const segLenSq = (to.x - from.x) ** 2 + (to.y - from.y) ** 2 || 1;
      for (const opp of opponents) {
        const proj = clamp(
          ((opp.x - from.x) * (to.x - from.x) + (opp.y - from.y) * (to.y - from.y)) / segLenSq,
          0,
          1
        );
        const cx = from.x + proj * (to.x - from.x);
        const cy = from.y + proj * (to.y - from.y);
        if (Math.hypot(opp.x - cx, opp.y - cy) < 16) {
          return false;
        }
      }
      return true;
    }

    updateBall(dt) {
      if (this.ball.inFlight) {
        this.ball.flightTime += dt;
        const t = clamp(this.ball.flightTime / Math.max(0.05, this.ball.flightDuration), 0, 1);
        const smoothT = t * (2 - t);
        this.ball.x = this.ball.startX + (this.ball.endX - this.ball.startX) * smoothT;
        this.ball.y = this.ball.startY + (this.ball.endY - this.ball.startY) * smoothT;

        if (t >= 1) {
          this.resolveBallArrival();
        }
        return;
      }

      const owner = this.getPlayerById(this.ball.ownerId);
      if (!owner) {
        const nearest = [...this.players]
          .filter((p) => p.role !== "GK")
          .sort((a, b) => dist(a, this.ball) - dist(b, this.ball))[0];
        if (nearest) {
          this.ball.ownerId = nearest.id;
        }
        return;
      }

      const profile = this.getProfile(owner.side);
      const goal = this.getGoalCenter(owner.side);
      const dirX = goal.x - owner.x;
      const dirY = goal.y - owner.y;
      const len = Math.hypot(dirX, dirY) || 1;
      const nx = dirX / len;
      const ny = dirY / len;

      const closestOpp = this.players
        .filter((p) => p.side !== owner.side && p.role !== "GK")
        .sort((a, b) => dist(a, owner) - dist(b, owner))[0];

      // Игрок с мячом целенаправленно двигается к чужим воротам
      const dribblePush = (isDefenderRole(owner.role) ? 55 : 95) * profile.forwardBias;
      let lateralAvoid = Math.sin(this.matchSeconds * 0.45 + owner.number) * 20;
      if (closestOpp && dist(closestOpp, owner) < 44) {
        lateralAvoid += closestOpp.y > owner.y ? -46 : 46;
      }

      owner.targetX = clamp(
        owner.x + nx * dribblePush,
        this.padX + 26,
        this.padX + this.pitchWidth - 26
      );
      owner.targetY = clamp(
        owner.y + ny * 32 + lateralAvoid,
        this.padY + 24,
        this.padY + this.pitchHeight - 24
      );

      this.ball.x = owner.x + nx * 10;
      this.ball.y = owner.y + ny * 10;
      this.dribbleTimer += dt;

      if (this.actionCooldown > 0) return;

      const distToGoal = dist(owner, goal);
      const inShootingZone = distToGoal < this.pitchWidth * 0.28;

      // Удар по воротам в атакующей зоне
      if (inShootingZone && !isDefenderRole(owner.role) && this.hasClearLane(owner, goal, owner.side) && Math.random() < profile.shotChance) {
        this.performShot(owner);
        return;
      }

      // Отбор мяча соперником при сближении
      if (closestOpp && dist(closestOpp, owner) < 20 && Math.random() < 0.024) {
        this.ball.ownerId = closestOpp.id;
        this.dribbleTimer = 0;
        this.actionCooldown = 0.5;
        this.recordEvent(`${this.getMinute()}' Отбор: ${closestOpp.name}`);
        return;
      }

      // Передача вперёд / в развитие атаки
      const underPressure = closestOpp && dist(closestOpp, owner) < 38;
      if (this.dribbleTimer > profile.passInterval || underPressure || (isDefenderRole(owner.role) && this.dribbleTimer > 0.35)) {
        this.performPass(owner);
      }
    }

    performPass(passer) {
      const teammates = this.players.filter(
        (p) => p.side === passer.side && p.id !== passer.id && p.role !== "GK"
      );
      if (!teammates.length) return;

      const profile = this.getProfile(passer.side);
      const goal = this.getGoalCenter(passer.side);
      const opponents = this.players.filter((p) => p.side !== passer.side && p.role !== "GK");
      const inOwnThird = passer.side === "home"
        ? passer.x < this.padX + this.pitchWidth * 0.32
        : passer.x > this.padX + this.pitchWidth * 0.68;

      const scored = teammates
        .map((mate) => {
          const d = dist(passer, mate);
          const forwardGain = this.getForwardProgress(passer.side, passer, mate);
          const nearestOppToMate = opponents.reduce(
            (minD, opp) => Math.min(minD, dist(opp, mate)),
            999
          );
          const openBonus = clamp(nearestOppToMate * 0.8, 0, 90);
          const laneBonus = this.hasClearLane(passer, mate, passer.side) ? 55 : -70;

          // В своей трети поля строго штрафуем пасы назад к своим воротам
          let backPassPenalty = 0;
          if (forwardGain < -12) {
            backPassPenalty = inOwnThird ? -260 : -85;
          }

          const lineProgressionBonus = forwardGain > 15 ? forwardGain * 1.15 * profile.forwardBias : 0;
          const distancePenalty = d > this.pitchWidth * 0.52 ? -120 : 0;

          return {
            mate,
            score:
              lineProgressionBonus +
              openBonus +
              laneBonus +
              backPassPenalty +
              distancePenalty -
              d * 0.12 +
              Math.random() * 24
          };
        })
        .sort((a, b) => b.score - a.score);

      const target = scored[0].mate;
      const from = { x: this.ball.x, y: this.ball.y };
      const to = { x: target.x, y: target.y };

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

      this.emitFx({ type: "pass", from, to, player: passer, target });
    }

    performShot(shooter) {
      const defendingSide = shooter.side === "home" ? "away" : "home";
      const goal = this.getGoalCenter(shooter.side);
      const gk = this.players.find((p) => p.side === defendingSide && p.role === "GK");

      const gkY = gk ? gk.y : this.height / 2;
      const spread = clamp(36 - (shooter.shooting - 75) * 0.4, 14, 42);
      const aimOffset = gkY > goal.y ? -spread : spread;
      const targetY = clamp(goal.y + aimOffset + (Math.random() - 0.5) * 18, goal.y - 42, goal.y + 42);
      const from = { x: this.ball.x, y: this.ball.y };
      const to = { x: goal.x, y: targetY };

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
      this.pendingShot = { shooter, defendingSide, gk, to };

      this.emitFx({ type: "shot", from, to, player: shooter });
      this.recordEvent(`${this.getMinute()}' Удар по воротам: ${shooter.name}`);
    }

    resolveBallArrival() {
      const shotInfo = this.pendingShot;
      this.pendingShot = null;
      this.ball.inFlight = false;

      if (shotInfo) {
        const { shooter, defendingSide, gk, to } = shotInfo;
        const gkDist = gk ? Math.abs((gk.y || this.height / 2) - to.y) : 999;
        const saveChance = clamp(0.45 + ((gk ? gk.gkSkill : 75) - (shooter.shooting || 75
