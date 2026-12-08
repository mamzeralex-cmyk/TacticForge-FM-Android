(function (global) {
  "use strict";
  const api = global.TacticForgeMatchEngine;
  if (!api || !api.MatchEngine) return;
  const proto = api.MatchEngine.prototype;
  if (proto._tfFxPatched) return;
  proto._tfFxPatched = true;

  const origShoot = proto.shoot;
  const origUpdateBall = proto.updateBall;
  const origDraw = proto.draw;
  const origDrawPlayer = proto.drawPlayer;

  function fxOf(self) {
    if (!self._fx) self._fx = { trail: [], shot: null };
    return self._fx;
  }

  proto.shoot = function (player) {
    const fx = fxOf(this);
    const goalX = player.side === 0 ? this.width - 18 : 18;
    const goalY = this.height / 2 + (Math.random() * 96 - 48);
    const acc = Math.max(0.1, Math.min(1, (player.shooting || 60) / 100));
    const targetY = Math.max(24, Math.min(this.height - 24, goalY + (Math.random() * 2 - 1) * (1 - acc) * 90));
    const dx = goalX - this.ball.x, dy = targetY - this.ball.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    if (typeof origShoot === "function") origShoot.call(this, player);
    this.ball.owner = null;
    this.ball.target = null;
    this.ball.vx = (dx / dist) * 520;
    this.ball.vy = (dy / dist) * 520;
    fx.shot = { shooter: player, side: player.side };
  };

  proto.updateBall = function (dt) {
    const fx = fxOf(this);
    if (typeof origUpdateBall === "function") origUpdateBall.call(this, dt);
    const b = this.ball;
    if (!b) return;
    fx.trail.push({ x: b.x, y: b.y });
    if (fx.trail.length > 10) fx.trail.shift();

    if (fx.shot && !b.owner && !b.target) {
      const inGoalY = Math.abs(b.y - this.height / 2) <= 68;
      const keeper = this.teams?.[1 - fx.shot.side]?.players?.[0] || null;
      const hitRight = fx.shot.side === 0 && b.x >= this.width - 24;
      const hitLeft = fx.shot.side === 1 && b.x <= 24;
      if (hitRight || hitLeft) {
        const shooter = fx.shot.shooter;
        const side = fx.shot.side;
        fx.shot = null;
        if (inGoalY) {
          const saved = keeper && Math.abs(b.y - keeper.y) <= 28;
          if (!saved && Math.random() < 0.72) {
            this.score[side] = (this.score[side] || 0) + 1;
            this.addEvent?.("goal", `ГОЛ! ${shooter.name}`, { side, playerId: shooter.id });
            this.settings?.onScore?.(this.score.slice());
            this.resetAfterGoal?.();
          } else if (keeper) {
            b.owner = keeper; b.vx = 0; b.vy = 0;
            this.addEvent?.("save", "Вратарь отражает удар");
          }
        }
      }
    }
  };

  proto.drawPlayer = function (p) {
    const c = this.ctx;
    if (c && this.ball?.owner === p) {
      c.save();
      c.strokeStyle = "#fde047";
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(p.x, p.y, 16.5, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }
    origDrawPlayer?.call(this, p);
  };

  proto.draw = function () {
    origDraw?.call(this);
    const fx = fxOf(this);
    const c = this.ctx;
    if (!c) return;
    c.save();
    for (let i = 1; i < fx.trail.length; i++) {
      const a = fx.trail[i - 1], b = fx.trail[i];
      c.strokeStyle = `rgba(255,255,255,${(i / fx.trail.length) * 0.35})`;
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    c.restore();
  };

  api.fxVersion = "0.2.0-fx";
})(window);
         
