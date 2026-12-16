/* TacticForge FM broadcast match presentation layer.
 * Uses the current MatchEngine API without changing match simulation or scoring.
 */
(function (global) {
  "use strict";

  var api = global.TacticForgeMatchEngine;
  if (!api || !api.MatchEngine) return;

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function clockNow() {
    return global.performance && typeof global.performance.now === "function"
      ? global.performance.now()
      : Date.now();
  }

  function MatchFX(engine, options) {
    if (!engine || !engine.canvas || typeof engine.canvas.getContext !== "function") {
      throw new Error("TacticForgeMatchFX requires a MatchEngine with a canvas.");
    }
    this.engine = engine;
    this.canvas = engine.canvas;
    this.ctx = this.canvas.getContext("2d");
    this.options = Object.assign({
      duration: 0.72,
      goalDuration: 3.15,
      showTicker: true,
      tickerId: "tfLiveTicker"
    }, options || {});
    this.effects = [];
    this.lastDrawAt = 0;
    this.lastTickerText = "";
    this.tickerTextOverride = null;
    this.ticker = null;
    this._ensureTicker();
    this._syncTicker();
  }

  MatchFX.prototype._ensureTicker = function () {
    if (!this.options.showTicker || !global.document) return;
    var doc = global.document;
    var existing = doc.getElementById(this.options.tickerId);
    if (existing) {
      this.ticker = existing;
      return;
    }
    var stage = doc.getElementById("tf-live-stage");
    if (!stage) return;

    var ticker = doc.createElement("div");
    ticker.id = this.options.tickerId;
    ticker.className = "tf-live-commentary-ticker";
    ticker.setAttribute("role", "status");
    ticker.setAttribute("aria-live", "polite");
    ticker.textContent = "СТАРТОВЫЙ СВИСТОК · МАТЧ НАЧАЛСЯ";

    var target = doc.getElementById("tfLiveScrollArea") || stage;
    var stats = doc.getElementById("tfLiveStats");
    if (stats && stats.parentNode === target && typeof target.insertBefore === "function") {
      target.insertBefore(ticker, stats);
    } else {
      target.appendChild(ticker);
    }
    this.ticker = ticker;

    if (!doc.getElementById("tfLiveTickerStyle")) {
      var style = doc.createElement("style");
      style.id = "tfLiveTickerStyle";
      style.textContent =
        "#tf-live-stage #tfLiveTicker{" +
        "position:absolute!important;z-index:12!important;left:8px!important;right:auto!important;top:5px!important;" +
        "width:min(440px,calc(100% - 190px))!important;bottom:auto!important;display:flex!important;align-items:center!important;min-width:0!important;" +
        "height:23px!important;margin:0!important;padding:0 10px 0 42px!important;box-sizing:border-box!important;" +
        "overflow:hidden!important;border:1px solid rgba(255,220,226,.34)!important;border-radius:4px!important;" +
        "background:linear-gradient(90deg,rgba(88,19,39,.96),rgba(145,36,61,.96) 45%,rgba(83,18,37,.96))!important;" +
        "box-shadow:0 3px 12px rgba(0,0,0,.24)!important;color:#fff4f5!important;" +
        "font:800 9px/1.1 Arial,sans-serif!important;letter-spacing:.025em!important;" +
        "white-space:nowrap!important;text-overflow:ellipsis!important;pointer-events:none!important;" +
        "}" +
        "#tf-live-stage #tfLiveTicker:before{" +
        "content:'LIVE';position:absolute!important;left:0!important;top:0!important;bottom:0!important;" +
        "display:flex!important;align-items:center!important;justify-content:center!important;width:34px!important;" +
        "background:#e8b64e!important;color:#241a0b!important;font:950 8px/1 Arial,sans-serif!important;" +
        "letter-spacing:.12em!important;border-right:1px solid rgba(255,255,255,.25)!important;" +
        "}" +
        "@media (orientation:landscape) and (max-height:520px){" +
        "#tf-live-stage #tfLiveTicker{top:4px!important;bottom:auto!important;width:min(360px,calc(100% - 150px))!important;height:21px!important;font-size:8px!important;}" +
        "}";
      (doc.head || doc.documentElement || stage).appendChild(style);
    }
  };

  MatchFX.prototype._syncTicker = function () {
    if (!this.ticker) return;
    var sourceText = this.tickerTextOverride !== null ? this.tickerTextOverride : this.engine.lastEvent;
    var text = String(sourceText || "МАТЧ ИДЁТ").replace(/\s+/g, " ").trim();
    if (!text) text = "МАТЧ ИДЁТ";
    if (text !== this.lastTickerText) {
      this.ticker.textContent = text;
      this.lastTickerText = text;
    }
  };

  MatchFX.prototype.setTickerText = function (text) {
    this.tickerTextOverride = text === null || text === undefined ? null : String(text);
    this._syncTicker();
  };

  MatchFX.prototype.pushFx = function (payload) {
    if (!payload || !payload.type) return;
    var requestedGoalDuration = Number(payload.celebrationDuration);
    var ttl = payload.type === "goal"
      ? clamp(isFinite(requestedGoalDuration) && requestedGoalDuration > 0
          ? requestedGoalDuration : this.options.goalDuration, 2.8, 4.0)
      : this.options.duration;
    this.effects.push({
      type: String(payload.type),
      from: payload.from ? { x: Number(payload.from.x), y: Number(payload.from.y) } : null,
      to: payload.to ? { x: Number(payload.to.x), y: Number(payload.to.y) } : null,
      x: typeof payload.x === "number" ? payload.x : null,
      y: typeof payload.y === "number" ? payload.y : null,
      playerName: payload.player && payload.player.name ? String(payload.player.name) : "",
      playerId: payload.player && payload.player.id !== undefined ? String(payload.player.id) : "",
      side: payload.side === "away" ? "away" : (payload.side === "home" ? "home" : ""),
      moveName: payload.moveName ? String(payload.moveName) : "",
      success: payload.success !== false,
      age: 0,
      ttl: ttl
    });
    if (this.effects.length > 18) this.effects.splice(0, this.effects.length - 18);
  };

  MatchFX.prototype.update = function (dt) {
    var delta = clamp(Number(dt) || 0, 0, 0.1);
    if (!delta) return;
    this.effects = this.effects.filter(function (effect) {
      effect.age += delta;
      return effect.age < effect.ttl;
    });
  };

  MatchFX.prototype.draw = function () {
    this._syncTicker();
    var now = clockNow();
    var delta = this.lastDrawAt ? clamp((now - this.lastDrawAt) / 1000, 0, 0.1) : 0;
    this.lastDrawAt = now;
    this.update(delta);

    var ctx = this.ctx;
    if (!ctx) return;
    var width = this.engine.width || this.canvas.width || 1050;
    var height = this.engine.height || this.canvas.height || 500;
    var engine = this.engine;
    if (typeof ctx.save !== "function") return;
    ctx.save();

    this.effects.forEach(function (effect) {
      var progress = clamp(effect.age / effect.ttl, 0, 1);
      var alpha = 1 - progress;
      if ((effect.type === "dribble" || effect.type === "dribble-failed") &&
          effect.from && effect.to) {
        var midX = (effect.from.x + effect.to.x) / 2;
        var midY = (effect.from.y + effect.to.y) / 2;
        var wiggle = effect.success ? -13 : 10;
        ctx.beginPath();
        ctx.moveTo(effect.from.x, effect.from.y);
        ctx.lineTo(midX - 5, midY + wiggle);
        ctx.lineTo(midX + 6, midY - wiggle);
        ctx.lineTo(effect.to.x, effect.to.y);
        ctx.strokeStyle = effect.success
          ? "rgba(255,220,105," + (alpha * 0.94) + ")"
          : "rgba(255,112,112," + (alpha * 0.78) + ")";
        ctx.lineWidth = effect.success ? 3 : 2.2;
        ctx.stroke();
        if (effect.moveName && typeof ctx.fillText === "function") {
          ctx.fillStyle = effect.success
            ? "rgba(255,239,180," + (alpha * 0.96) + ")"
            : "rgba(255,190,190," + (alpha * 0.88) + ")";
          ctx.font = "bold 9px Arial";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(effect.moveName, midX, midY - 15);
        }
      } else if ((effect.type === "pass" || effect.type === "shot") && effect.from && effect.to) {
        ctx.beginPath();
        ctx.moveTo(effect.from.x, effect.from.y);
        ctx.lineTo(effect.to.x, effect.to.y);
        ctx.strokeStyle = effect.type === "shot"
          ? "rgba(255,211,91," + (alpha * 0.92) + ")"
          : "rgba(245,250,255," + (alpha * 0.76) + ")";
        ctx.lineWidth = effect.type === "shot" ? 3.2 : 2;
        if (typeof ctx.setLineDash === "function") {
          ctx.setLineDash(effect.type === "shot" ? [] : [7, 5]);
        }
        ctx.stroke();
        if (typeof ctx.setLineDash === "function") ctx.setLineDash([]);
      } else if (typeof effect.x === "number" && typeof effect.y === "number") {
        var radius = effect.type === "goal" ? 15 + progress * 56 : 10 + progress * 28;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = effect.type === "goal"
          ? "rgba(255,219,101," + (alpha * 0.96) + ")"
          : "rgba(153,220,255," + (alpha * 0.9) + ")";
        ctx.lineWidth = effect.type === "goal" ? 4 : 2.5;
        ctx.stroke();
      }
      if (effect.type === "goal") {
        var celebration = engine.goalCelebration;
        var participantIds = celebration && celebration.scorerId === effect.playerId
          ? celebration.participantIds : (effect.playerId ? [effect.playerId] : []);
        var pulse = 0.5 + Math.sin(effect.age * 8) * 0.5;
        participantIds.forEach(function (playerId, index) {
          var player = engine.players.find(function (item) { return String(item.id) === playerId; });
          if (!player) return;
          var playerX = engine.flipHorizontal ? width - player.x : player.x;
          ctx.beginPath();
          ctx.arc(playerX, player.y, 18 + pulse * 4 + (index === 0 ? 3 : 0), 0, Math.PI * 2);
          ctx.strokeStyle = index === 0
            ? "rgba(255,222,128," + (alpha * 0.92) + ")"
            : "rgba(255,255,255," + (alpha * 0.62) + ")";
          ctx.lineWidth = index === 0 ? 2.8 : 1.7;
          ctx.stroke();
        });

        var burstAlpha = clamp(1 - effect.age / 1.35, 0, 1);
        if (burstAlpha > 0 && typeof ctx.fillRect === "function") {
          ctx.save();
          ctx.globalAlpha = burstAlpha;
          for (var spark = 0; spark < 14; spark++) {
            var angle = spark * (Math.PI * 2 / 14) + effect.age * 1.7;
            var distance = 20 + Math.min(effect.age, 0.9) * (48 + (spark % 3) * 7);
            var sparkX = effect.x + Math.cos(angle) * distance;
            var sparkY = effect.y + Math.sin(angle) * distance * 0.62;
            ctx.fillStyle = spark % 3 === 0 ? "#fff0b0" : "#e8bd62";
            ctx.fillRect(sparkX - 2, sparkY - 2, 4, 4);
          }
          ctx.restore();
        }
      }
    });

    var goal = this.effects.length ? this.effects[this.effects.length - 1] : null;
    if (goal && goal.type === "goal") {
      var fade = clamp(1 - goal.age / goal.ttl, 0, 1);
      var boxWidth = Math.min(280, width * 0.42);
      var boxHeight = goal.playerName ? 64 : 44;
      var x = (width - boxWidth) / 2;
      var y = height * 0.16;
      ctx.globalAlpha = fade;
      ctx.fillStyle = "rgba(8,18,29,.88)";
      ctx.fillRect(x, y, boxWidth, boxHeight);
      ctx.strokeStyle = "#f4c85a";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, boxWidth, boxHeight);
      ctx.fillStyle = "#ffdf83";
      ctx.font = "950 23px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ГОЛ!", width / 2, y + 19);
      if (goal.playerName) {
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px Arial";
        ctx.fillText(goal.playerName, width / 2, y + 37);
        ctx.fillStyle = "rgba(255,237,192,.88)";
        ctx.font = "bold 8px Arial";
        ctx.fillText("КОМАНДНОЕ ПРАЗДНОВАНИЕ", width / 2, y + 53);
      }
    }

    ctx.restore();
  };

  MatchFX.prototype.clear = function () {
    this.effects.length = 0;
    this.lastDrawAt = 0;
  };

  MatchFX.prototype.destroy = function () {
    this.clear();
    if (this.ticker && this.ticker.parentNode) {
      this.ticker.parentNode.removeChild(this.ticker);
    }
    this.ticker = null;
  };

  function attach(engine, options) {
    return new MatchFX(engine, options);
  }

  global.TacticForgeMatchFX = {
    MatchFX: MatchFX,
    attach: attach,
    version: "1.1.0-circle-celebration"
  };
})(typeof window !== "undefined" ? window : globalThis);
