(function (global) {
  "use strict";

  const DEFAULT_SQUAD = [
    { number: 1, name: "Вратарь", role: "GK", homeX: 0.06, homeY: 0.50 },
    { number: 3, name: "Левый защ.", role: "LB", homeX: 0.22, homeY: 0.18 },
    { number: 4, name: "Центр. защ. Л", role: "CB", homeX: 0.20, homeY: 0.39 },
    { number: 5, name: "Центр. защ. П", role: "CB", homeX: 0.20, homeY: 0.61 },
    { number: 2, name: "Правый защ.", role: "RB", homeX: 0.22, homeY: 0.82 },
    { number: 7, name: "Левый хав", role: "LM", homeX: 0.44, homeY: 0.20 },
    { number: 8, name: "Центр. хав Л", role: "CM", homeX: 0.42, homeY: 0.41 },
    { number: 6, name: "Центр. хав П", role: "CM", homeX: 0.42, homeY: 0.59 },
    { number: 11, name: "Правый хав", role: "RM", homeX: 0.44, homeY: 0.80 },
    { number: 9, name: "Нападающий Л", role: "ST", homeX: 0.66, homeY: 0.36 },
    { number: 10, name: "Нападающий П", role: "ST", homeX: 0.66, homeY: 0.64 }
  ];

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

      this.score = { home: 0, away: 0 };
      this.matchSeconds = 0;
      this.durationSeconds = 90 * 60;
      this.timeScale = 45; // 45 игровых секунд за реальную секунду по умолчанию
      this.actionCooldown = 0;
      this.resetCooldown = 0;
      this.statusText = "Матч идёт";
      this.lastEvent = "Стартовый свисток";

      this.ball = {
        x: this.width / 2,
        y: this.height / 2,
        vx: 0,
        vy: 0,
        ownerId: null,
        targetPos: null,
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

    createTeams(customHome, customAway) {
      this.players = [];

      const buildSide = (side, customList) => {
        const isHome = side === "home";
        const source = Array.isArray(customList) && customList.length === 11
          ? customList
          : DEFAULT_SQUAD;

        source.forEach((tpl, idx) => {
          const normX = isHome ? tpl.homeX : 1 - tpl.homeX;
          const normY = tpl.homeY;
          const px = this.padX + normX * this.pitchWidth;
          const py = this.padY + normY * this.pitchHeight;

          this.players.push({
            id: `${side}-${idx + 1}`,
            side: side,
            number: tpl.number || idx + 1,
            name: tpl.name || `${side === "home" ? "Хоз." : "Гост."} #${idx + 1}`,
            role: tpl.role || "CM",
            baseNormX: normX,
            baseNormY: normY,
            x: px,
            y: py,
            targetX: px,
            targetY: py,
            vx: 0,
            vy: 0,
            speed: tpl.role === "GK" ? 105 : tpl.role === "ST" ? 148 : 138,
            rating: tpl.rating || 75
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
      this.actionCooldown = 0.45;
      this.assignInitialPossession(kickoffSide || "home");
    }

    assignInitialPossession(side) {
      const candidates = this.players.filter(
        (p) => p.side === side && (p.role === "ST" || p.role === "CM")
      );
      const kicker = candidates[0] || this.players.find((p) => p.side === side);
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
        lastEvent: this.lastEvent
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

      // Мяч движется в ногах у владельца по направлению к чужим воротам
      const goal = this.getGoalCenter(owner.side);
      const dirX = goal.x - owner.x;
      const dirY = goal.y - owner.y;
      const len = Math.hypot(dirX, dirY) || 1;
      const nx = dirX / len;
      const ny = dirY / len;

      owner.targetX = clamp(
        owner.x + nx * 70 + Math.sin(this.matchSeconds * 0.25 + owner.number) * 18,
        this.padX + 24,
        this.padX + this.pitchWidth - 24
      );
      owner.targetY = clamp(
        owner.y + ny * 45 + Math.cos(this.matchSeconds * 0.3 + owner.number) * 22,
        this.padY + 20,
        this.padY + this.pitchHeight - 20
      );

      this.ball.x = owner.x + nx * 10;
      this.ball.y = owner.y + ny * 10;

      if (this.actionCooldown > 0) return;

      // Проверяем, не накрыл ли ближайший соперник
      const closestOpp = this.players
        .filter((p) => p.side !== owner.side && p.role !== "GK")
        .sort((a, b) => dist(a, owner) - dist(b, owner))[0];

      const distToGoal = dist(owner, goal);
      const inShootingZone = distToGoal < this.pitchWidth * 0.27;

      // Решение об ударе по воротам
      if (inShootingZone && Math.random() < 0.045) {
        this.performShot(owner);
        return;
      }

      // Потеря мяча при жёстком прессинге соперника
      if (closestOpp && dist(closestOpp, owner) < 22 && Math.random() < 0.025) {
        this.ball.ownerId = closestOpp.id;
        this.actionCooldown = 0.55;
        this.recordEvent(`${this.getMinute()}' Перехват: ${closestOpp.name}`);
        return;
      }

      // Передача партнёру
      if (Math.random() < 0.035) {
        this.performPass(owner);
      }
    }

    performPass(passer) {
      const teammates = this.players.filter(
        (p) => p.side === passer.side && p.id !== passer.id && p.role !== "GK"
      );
      if (!teammates.length) return;

      const goal = this.getGoalCenter(passer.side);
      const currentGoalDist = dist(passer, goal);

      // Предпочитаем игроков впереди или ближе к воротам соперника
      const scored = teammates
        .map((mate) => {
          const d = dist(passer, mate);
          const forwardGain = currentGoalDist - dist(mate, goal);
          const distancePenalty = d > this.pitchWidth * 0.45 ? -140 : 0;
          return { mate, score: forwardGain + distancePenalty - d * 0.15 + Math.random() * 45 };
        })
        .sort((a, b) => b.score - a.score);

      const target = scored[0].mate;
      const from = { x: this.ball.x, y: this.ball.y };
      const to = { x: target.x, y: target.y };

      this.ball.ownerId = null;
      this.ball.inFlight = true;
      this.ball.passToId = target.id;
      this.ball.flightTime = 0;
      this.ball.flightDuration = clamp(dist(from, to) / 560, 0.22, 0.65);
      this.ball.startX = from.x;
      this.ball.startY = from.y;
      this.ball.endX = to.x;
      this.ball.endY = to.y;
      this.actionCooldown = 0.45;

      this.emitFx({ type: "pass", from, to, player: passer, target });
    }

    performShot(shooter) {
      const defendingSide = shooter.side === "home" ? "away" : "home";
      const goal = this.getGoalCenter(shooter.side);
      const gk = this.players.find((p) => p.side === defendingSide && p.role === "GK");

      const targetY = clamp(
        goal.y + (Math.random() - 0.5) * 76,
        goal.y - 42,
        goal.y + 42
      );
      const from = { x: this.ball.x, y: this.ball.y };
      const to = { x: goal.x, y: targetY };

      this.ball.ownerId = null;
      this.ball.inFlight = true;
      this.ball.passToId = null;
      this.ball.flightTime = 0;
      this.ball.flightDuration = clamp(dist(from, to) / 760, 0.18, 0.45);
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
        const saved = gk && gkDist < 34 && Math.random() < 0.58;

        if (saved) {
          this.emitFx({ type: "save", x: to.x, y: to.y, player: gk });
          this.recordEvent(`${this.getMinute()}' Сейв вратаря: ${gk.name}!`);
          const defender =
            this.players.find((p) => p.side === defendingSide && p.role === "CB") || gk;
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
        // Проверяем перехват соперником по пути
        const interceptor = this.players.find(
          (p) => p.side !== intended.side && p.role !== "GK" && dist(p, this.ball) < 20
        );
        if (interceptor && Math.random() < 0.35) {
          this.ball.ownerId = interceptor.id;
          this.actionCooldown = 0.45;
          this.recordEvent(`${this.getMinute()}' Перехват: ${interceptor.name}`);
          return;
        }
        this.ball.ownerId = intended.id;
        this.actionCooldown = 0.35;
      }
    }

    updatePlayersMovement(dt) {
      const ballNormX = clamp((this.ball.x - this.padX) / this.pitchWidth, 0, 1);
      const ballNormY = clamp((this.ball.y - this.padY) / this.pitchHeight, 0, 1);
      const shiftX = (ballNormX - 0.5) * 0.24;
      const shiftY = (ballNormY - 0.5) * 0.16;

      this.players.forEach((p) => {
        if (p.role === "GK") {
          const ownGoal = this.getOwnGoalCenter(p.side);
          const gkX = ownGoal.x + (p.side === "home" ? 28 : -28);
          const gkY = clamp(
            this.height / 2 + (this.ball.y - this.height / 2) * 0.35,
            this.height / 2 - 52,
            this.height / 2 + 52
          );
          p.targetX = gkX;
          p.targetY = gkY;
        } else if (p.id !== this.ball.ownerId) {
          const zoneNormX = clamp(p.baseNormX + shiftX, 0.10, 0.90);
          const zoneNormY = clamp(p.baseNormY + shiftY, 0.10, 0.90);
          p.targetX = this.padX + zoneNormX * this.pitchWidth;
          p.targetY = this.padY + zoneNormY * this.pitchHeight;
        }

        const dx = p.targetX - p.x;
        const dy = p.targetY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 1) {
          const stepDist = Math.min(d, p.speed * dt);
          p.x += (dx / d) * stepDist;
          p.y += (dy / d) * stepDist;
        }
      });
    }

    drawPitch(ctx) {
      // Полосы газона
      const stripes = 10;
      const stripeW = this.pitchWidth / stripes;
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#15803d" : "#166534";
        ctx.fillRect(this.padX + i * stripeW, this.padY, stripeW, this.pitchHeight);
      }

      ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
      ctx.lineWidth = 3;
      ctx.strokeRect(this.padX, this.padY, this.pitchWidth, this.pitchHeight);

      // Центральная линия и круг
      const midX = this.padX + this.pitchWidth / 2;
      const midY = this.padY + this.pitchHeight / 2;
      ctx.beginPath();
      ctx.moveTo(midX, this.padY);
      ctx.lineTo(midX, this.padY + this.pitchHeight);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(midX, midY, 68, 0, Math.PI * 2);
      ctx.stroke();

      // Штрафные площади
      const penW = this.pitchWidth * 0.16;
      const penH = this.pitchHeight * 0.56;
      const penTop = midY - penH / 2;
      ctx.strokeRect(this.padX, penTop, penW, penH);
      ctx.strokeRect(this.padX + this.pitchWidth - penW, penTop, penW, penH);

      // Ворота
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
