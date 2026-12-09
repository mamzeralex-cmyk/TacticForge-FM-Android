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
      { number: 8, name: "Центр. хав Л", role: "CM", homeX: 0.42, homeY: 0.28 },
      { number: 6, name: "Опорник", role: "CDM", homeX: 0.36, homeY: 0.50 },
      { number: 10, name: "Центр. хав П", role: "CAM", homeX: 0.48, homeY: 0.72 },
      { number: 7, name: "Левый вингер", role: "LW", homeX: 0.67, homeY: 0.20 },
      { number: 9, name: "Центрфорвард", role: "ST", homeX: 0.72, homeY: 0.50 },
      { number: 11, "name": "Правый вингер", role: "RW", homeX: 0.67, homeY: 0.80 }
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
      lineShift: 0.24,
      lateralShift: 0.16,
      pressRadius: 120,
      passBias: 0.036,
      shotChance: 0.044,
      forwardBonus: 1.0,
      speedMult: 1.0
    },
    attacking: {
      label: "Атака",
      lineShift: 0.34,
      lateralShift: 0.20,
      pressRadius: 155,
      passBias: 0.042,
      shotChance: 0.062,
      forwardBonus: 1.45,
      speedMult: 1.07
    },
    defensive: {
      label: "Оборона",
      lineShift: 0.14,
      lateralShift: 0.13,
      pressRadius: 95,
      passBias: 0.030,
      shotChance: 0.028,
      forwardBonus: 0.65,
      speedMult: 0.98
    }
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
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
      this.resetCooldown = 0;
      this.statusText = "Матч идёт";
      this.lastEvent = "Стартовый свисток";
      this.pendingShot = null;

      this.ball = {
        x: this.width / 2,
        y: this.height / 2,
        vx: 0,
        vy: 0,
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
            speed: role === "GK" ? 110 : (role === "ST" || role === "LW" || role === "RW") ? 152 : 140,
            rating: tpl.rating || 76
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
      this.actionCooldown = 0.45;
      this.assignInitialPossession(kickoffSide || "home");
    }

    assignInitialPossession(side) {
      const candidates = this.players.filter(
        (p) => p.side === side && p.role !== "GK"
      );
      const kicker =
        candidates.find((p) => p.role === "ST" || p.role === "CAM" || p.role === "CM") ||
        candidates[0];
      if (kicker) {
        this.ball.ownerId = kicker.id;
        kicker.x = this.width / 2 + (side === "home" ? -14 : 14);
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
        if (Math.hypot(opp.x - cx, opp.y - cy) < 17) {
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

      // Ведение мяча с учётом тактики и обхода ближайшего прессингующего
      const closestOpp = this.players
        .filter((p) => p.side !== owner.side && p.role !== "GK")
        .sort((a, b) => dist(a, owner) - dist(b, owner))[0];

      let lateralAvoid = Math.cos(this.matchSeconds * 0.35 + owner.number) * 24;
      if (closestOpp && dist(closestOpp, owner) < 48) {
        lateralAvoid += closestOpp.y > owner.y ? -42 : 42;
      }

      const advanceStep = 65 * profile.forwardBonus;
      owner.targetX = clamp(
        owner.x + nx * advanceStep,
        this.padX + 26,
        this.padX + this.pitchWidth - 26
      );
      owner.targetY = clamp(
        owner.y + ny * 36 + lateralAvoid,
        this.padY + 24,
        this.padY + this.pitchHeight - 24
      );

      this.ball.x = owner.x + nx * 10;
      this.ball.y = owner.y + ny * 10;

      if (this.actionCooldown > 0) return;

      const distToGoal = dist(owner, goal);
      const inShootingZone = distToGoal < this.pitchWidth * (owner.side === "home" && profile === TACTIC_PROFILES.attacking ? 0.31 : 0.26);

      if (inShootingZone && this.hasClearLane(owner, goal, owner.side) && Math.random() < profile.shotChance) {
        this.performShot(owner);
        return;
      }

      if (closestOpp && dist(closestOpp, owner) < 20 && Math.random() < 0.024) {
        this.ball.ownerId = closestOpp.id;
        this.actionCooldown = 0.55;
        this.recordEvent(`${this.getMinute()}' Отбор мяча: ${closestOpp.name}`);
        return;
      }

      const underPressure = closestOpp && dist(closestOpp, owner) < 36;
      const passProbability = underPressure ? profile.passBias * 2.1 : profile.passBias;
      if (Math.random() < passProbability) {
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
      const currentGoalDist = dist(passer, goal);
      const opponents = this.players.filter((p) => p.side !== passer.side && p.role !== "GK");

      const scored = teammates
        .map((mate) => {
          const d = dist(passer, mate);
          const forwardGain = (currentGoalDist - dist(mate, goal)) * profile.forwardBonus;
          const nearestOppToMate = opponents.reduce(
            (minD, opp) => Math.min(minD, dist(opp, mate)),
            999
          );
          const openBonus = clamp(nearestOppToMate * 0.85, 0, 95);
          const laneBonus = this.hasClearLane(passer, mate, passer.side) ? 55 : -65;
          const tooFarPenalty = d > this.pitchWidth * 0.46 ? -130 : 0;
          return {
            mate,
            score: forwardGain + openBonus + laneBonus + tooFarPenalty - d * 0.14 + Math.random() * 28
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
      this.ball.flightDuration = clamp(dist(from, to) / 590, 0.20, 0.60);
      this.ball.startX = from.x;
      this.ball.startY = from.y;
      this.ball.endX = to.x;
      this.ball.endY = to.y;
      this.actionCooldown = 0.42;

      this.emitFx({ type: "pass", from, to, player: passer, target });
    }

    performShot(shooter) {
      const defendingSide = shooter.side === "home" ? "away" : "home";
      const goal = this.getGoalCenter(shooter.side);
      const gk = this.players.find((p) => p.side === defendingSide && p.role === "GK");

      // Целимся в угол, противоположный положению вратаря
      const gkY = gk ? gk.y : this.height / 2;
      const aimOffset = gkY > goal.y ? -26 - Math.random() * 14 : 26 + Math.random() * 14;
      const targetY = clamp(goal.y + aimOffset, goal.y - 42, goal.y + 42);
      const from = { x: this.ball.x, y: this.ball.y };
      const to = { x: goal.x, y: targetY };

      this.ball.ownerId = null;
      this.ball.inFlight = true;
      this.ball.passToId = null;
      this.ball.flightTime = 0;
      this.ball.flightDuration = clamp(dist(from, to) / 780, 0.18, 0.42);
      this.ball.startX = from.x;
      this.ball.startY = from.y;
      this.ball.endX = to.x;
      this.ball.endY = to.y;
      this.actionCooldown = 0.75;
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
        const saved = gk && gkDist < 34 && Math.random() < 0.56;

        if (saved) {
          this.emitFx({ type: "save", x: to.x, y: to.y, player: gk });
          this.recordEvent(`${this.getMinute()}' Сейв вратаря: ${gk.name}!`);
          const defender =
            this.players.find((p) => p.side === defendingSide && (p.role === "CB" || p.role === "CDM")) || gk;
          this.ball.ownerId = defender.id;
          this.actionCooldown = 0.5;
          return;
        }

        if (shooter.side === "home") {
          this.score.home += 1;
        } else {
          this.score.away += 1;
        }

        this.emitFx({ type: "goal", x: to.x, y: to.y, player: shooter });
        this.recordEvent(
          `${this.getMinute()}' ГОЛ! ${shooter.name} (${this.score.home} : ${this.score.away})`
        );
        this.resetCooldown = 1.25;
        this.resetPositionsForKickoff(defendingSide);
        return;
      }

      const intended = this.getPlayerById(this.ball.passToId);
      this.ball.passToId = null;

      if (intended) {
        const interceptor = this.players.find(
          (p) => p.side !== intended.side && p.role !== "GK" && dist(p, this.ball) < 19
        );
        if (interceptor && Math.random() < 0.30) {
          this.ball.ownerId = interceptor.id;
          this.actionCooldown = 0.45;
          this.recordEvent(`${this.getMinute()}' Перехват: ${interceptor.name}`);
          return;
        }
        this.ball.ownerId = intended.id;
        this.actionCooldown = 0.32;
      }
    }

    updatePlayersMovement(dt) {
      const ballNormX = clamp((this.ball.x - this.padX) / this.pitchWidth, 0, 1);
      const ballNormY = clamp((this.ball.y - this.padY) / this.pitchHeight, 0, 1);
      const owner = this.getPlayerById(this.ball.ownerId);
      const ballOwnerSide = owner ? owner.side : null;

      // Находим ближайшего полевого игрока каждой команды к мячу для умного прессинга
      const closestBySide = { home: null, away: null };
      ["home", "away"].forEach((side) => {
        const fieldPlayers = this.players.filter((p) => p.side === side && p.role !== "GK");
        fieldPlayers.sort((a, b) => dist(a, this.ball) - dist(b, this.ball));
        closestBySide[side] = fieldPlayers[0] || null;
      });

      this.players.forEach((p) => {
        const profile = this.getProfile(p.side);
        const shiftX = (ballNormX - 0.5) * profile.lineShift;
        const shiftY = (ballNormY - 0.5) * profile.lateralShift;

        if (p.role === "GK") {
          const ownGoal = this.getOwnGoalCenter(p.side);
          const gkX = ownGoal.x + (p.side === "home" ? 28 : -28);
          const gkY = clamp(
            this.height / 2 + (this.ball.y - this.height / 2) * 0.38,
            this.height / 2 - 52,
            this.height / 2 + 52
          );
          p.targetX = gkX;
          p.targetY = gkY;
        } else if (p.id !== this.ball.ownerId) {
          let zoneNormX = clamp(p.baseNormX + shiftX, 0.11, 0.89);
          let zoneNormY = clamp(p.baseNormY + shiftY, 0.11, 0.89);

          // Если команда владеет мячом — атакующие/хавы делают рывки в свободные зоны
          if (ballOwnerSide === p.side && (p.role === "ST" || p.role === "LW" || p.role === "RW" || p.role === "CAM" || p.role === "LAM" || p.role === "RAM")) {
            const forwardDir = p.side === "home" ? 0.09 : -0.09;
            zoneNormX = clamp(zoneNormX + forwardDir * profile.forwardBonus, 0.15, 0.90);
            zoneNormY = clamp(zoneNormY + Math.sin(this.matchSeconds * 0.4 + p.number) * 0.08, 0.12, 0.88);
          }

          let tx = this.padX + zoneNormX * this.pitchWidth;
          let ty = this.padY + zoneNormY * this.pitchHeight;

          // Если мяч у соперника — ближайший игрок выдвигается в прессинг по тактике
          if (ballOwnerSide && ballOwnerSide !== p.side && closestBySide[p.side] && closestBySide[p.side].id === p.id) {
            const dBall = dist(p, this.ball);
            if (dBall < profile.pressRadius * 2.1) {
              tx = this.ball.x;
              ty = this.ball.y;
            }
          }

          p.targetX = clamp(tx, this.padX + 20, this.padX + this.pitchWidth - 20);
          p.targetY = clamp(ty, this.padY + 20, this.padY + this.pitchHeight - 20);
        }

        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const stepDist = Math.min(d, p.speed * profile.speedMult * dt);
          p.x += (dx / d) * stepDist;
          p.y += (dy / d) * stepDist;
        }
      });
    }

    drawPitch(ctx) {
      const stripes = 10;
      const stripeW = this.pitchWidth / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
        ctx.fillRect(this.padX + i * stripeW, this.padY, stripeW, this.pitchHeight);
      }

      ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
      ctx.lineWidth = 3;
      ctx.strokeRect(this.padX, this.padY, this.pitchWidth, this.pitchHeight);

      const midX = this.padX + this.pitchWidth / 2;
      const midY = this.padY + this.pitchHeight / 2;
      ctx.beginPath();
      ctx.moveTo(midX, this.padY);
      ctx.lineTo(midX, this.padY + this.pitchHeight);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(midX, midY, 68, 0, Math.PI * 2);
      ctx.stroke();

      const penW = this.pitchWidth * 0.16;
      const penH = this.pitchHeight * 0.56;
      const penTop = midY - penH / 2;
      ctx.strokeRect(this.padX, penTop, penW, penH);
      ctx.strokeRect(this.padX + this.pitchWidth - penW, penTop, penW, penH);

      const goalH = 92;
      const goalTop = midY - goalH / 2;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#f8fafc";
      ctx.strokeRect(this.padX - 14, goalTop, 14, goalH);
      ctx.strokeRect(this.padX + this.pitchWidth, goalTop, 14, goalH);
    }

    drawPlayers(ctx) {
      this.players.forEach((p) => {
        const isHome = p.side === "home";
        const hasBall = p.id === this.ball.ownerId;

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
    }

    drawBall(ctx) {
      ctx.beginPath();
      ctx.arc(this.ball.x, this.ball.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#0f172a";
      ctx.stroke();
    }

    draw() {
      if (!this.canvas) return;
      const ctx = this.canvas.getContext("2d");
      if (!ctx) return;

      ctx.clearRect(0, 0, this.width, this.height);
      this.drawPitch(ctx);
      this.drawPlayers(ctx);
      this.drawBall(ctx);

      if (this.onAfterDraw) {
        this.onAfterDraw(ctx);
      }
    }
  }

  global.TacticForgeMatchEngine = MatchEngine;
  global.TacticForgeMatchEngine.MatchEngine = MatchEngine;
})(typeof window !== "undefined" ? window : globalThis);
