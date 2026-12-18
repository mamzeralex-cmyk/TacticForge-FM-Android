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

  function normalizeDisplayOrder(order) {
    if (!order || (order.homeSide !== "home" && order.homeSide !== "away") ||
        (order.awaySide !== "home" && order.awaySide !== "away") ||
        order.homeSide === order.awaySide) {
      return { homeSide: "home", awaySide: "away" };
    }
    return { homeSide: order.homeSide, awaySide: order.awaySide };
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
      goalDuration: 4.8,
      showTicker: true,
      tickerId: "tfLiveTicker"
    }, options || {});
    this.displayOrder = normalizeDisplayOrder(this.options.displayOrder);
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

  MatchFX.prototype.setDisplayOrder = function (displayOrder) {
    this.displayOrder = normalizeDisplayOrder(displayOrder);
    return {
      homeSide: this.displayOrder.homeSide,
      awaySide: this.displayOrder.awaySide
    };
  };

  MatchFX.prototype.pushFx = function (payload) {
    if (!payload || !payload.type) return;
    var requestedGoalDuration = Number(payload.celebrationDuration);
    var ttl = payload.type === "goal"
      ? clamp(Math.max(
          isFinite(requestedGoalDuration) && requestedGoalDuration > 0 ? requestedGoalDuration : 0,
          this.options.goalDuration
        ), 4.8, 5.8)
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
    var celebration = this.engine.goalCelebration;
    this.effects = this.effects.filter(function (effect) {
      // Goal presentation follows the actual match simulation, not wall-clock
      // time. This keeps the banner, flash and particles aligned at 1x–4x speed
      // and freezes them when the match is paused during a goal sequence.
      if (effect.type === "goal" && celebration &&
          (!effect.playerId || celebration.scorerId === effect.playerId)) {
        effect.syncedToCelebration = true;
        effect.age = clamp(Number(celebration.elapsed) || 0, 0, effect.ttl);
        return true;
      }
      // A synchronized goal effect ends on the same frame as the on-pitch
      // celebration, so it cannot cover live play after the kickoff restarts.
      if (effect.type === "goal" && effect.syncedToCelebration && !celebration) {
        return false;
      }
      effect.age += delta;
      return effect.age < effect.ttl;
    });
  };


  MatchFX.prototype.showMatchIntro = function (info) {
    var doc = global.document;
    var stage = doc && typeof doc.getElementById === "function"
      ? doc.getElementById("tf-live-stage") : null;
    if (!stage || typeof doc.createElement !== "function") return false;
    if (this.introOverlay && this.introOverlay.parentNode) {
      this.introOverlay.parentNode.removeChild(this.introOverlay);
    }
    stage.style.position = stage.style.position || "relative";

    var overlay = doc.createElement("section");
    overlay.id = "tfMatchIntroOverlay";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.style.position = "absolute";
    overlay.style.zIndex = "35";
    overlay.style.top = "34px";
    overlay.style.left = "50%";
    overlay.style.transform = "translateX(-50%)";
    overlay.style.width = "min(1000px, calc(100% - 24px))";
    overlay.style.maxWidth = "1000px";
    overlay.style.pointerEvents = "none";
    overlay.style.boxSizing = "border-box";

    var panel = doc.createElement("div");
    panel.style.position = "relative";
    panel.style.padding = "12px 16px 13px";
    panel.style.border = "1px solid rgba(119,203,196,.52)";
    panel.style.borderRadius = "11px";
    panel.style.background = "linear-gradient(112deg,rgba(5,16,30,.97),rgba(14,39,57,.96) 52%,rgba(5,16,30,.97))";
    panel.style.boxShadow = "0 10px 30px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.08)";
    panel.style.color = "#f4f8fc";
    panel.style.textAlign = "center";
    panel.style.pointerEvents = "auto";
    panel.style.fontFamily = "Arial,sans-serif";

    var kicker = doc.createElement("div");
    kicker.textContent = "TACTICFORGE FM  ·  ПРЯМОЙ ЭФИР";
    kicker.style.color = "#8cd9ca";
    kicker.style.fontSize = "8px";
    kicker.style.fontWeight = "900";
    kicker.style.letterSpacing = ".16em";
    kicker.style.marginBottom = "6px";

    var phase = doc.createElement("div");
    phase.id = "tfMatchIntroPhase";
    phase.textContent = "ПРЕДМАТЧЕВОЕ ПРЕВЬЮ";
    phase.style.color = "#f4d28a";
    phase.style.fontSize = "10px";
    phase.style.fontWeight = "950";
    phase.style.letterSpacing = ".13em";
    phase.style.marginBottom = "7px";

    var teams = doc.createElement("div");
    teams.style.display = "grid";
    teams.style.gridTemplateColumns = "minmax(0,1fr) auto minmax(0,1fr)";
    teams.style.gap = "10px";
    teams.style.alignItems = "center";

    var home = doc.createElement("div");
    home.id = "tfMatchIntroHome";
    home.textContent = String(info && info.homeName || "Хозяева");
    home.style.fontSize = "clamp(13px,2.1vw,20px)";
    home.style.fontWeight = "950";
    home.style.overflow = "hidden";
    home.style.textOverflow = "ellipsis";

    var homeShape = doc.createElement("div");
    var homeShapeSide = this.displayOrder.homeSide;
    var homeTactics = this.engine && this.engine.tactics && this.engine.tactics[homeShapeSide];
    homeShape.id = "tfMatchIntroHomeShape";
    homeShape.textContent = "СХЕМА " + String(homeTactics && homeTactics.formation || "4-3-3");
    homeShape.style.marginTop = "3px";
    homeShape.style.color = "#9ec6d7";
    homeShape.style.fontSize = "8px";
    homeShape.style.fontWeight = "900";
    home.appendChild(homeShape);

    var versus = doc.createElement("div");
    versus.textContent = "VS";
    versus.style.color = "#8da9bb";
    versus.style.fontSize = "10px";
    versus.style.fontWeight = "950";
    versus.style.letterSpacing = ".12em";

    var away = doc.createElement("div");
    away.id = "tfMatchIntroAway";
    away.textContent = String(info && info.awayName || "Гости");
    away.style.fontSize = "clamp(13px,2.1vw,20px)";
    away.style.fontWeight = "950";
    away.style.overflow = "hidden";
    away.style.textOverflow = "ellipsis";

    var awayShape = doc.createElement("div");
    var awayShapeSide = this.displayOrder.awaySide;
    var awayTactics = this.engine && this.engine.tactics && this.engine.tactics[awayShapeSide];
    awayShape.id = "tfMatchIntroAwayShape";
    awayShape.textContent = "СХЕМА " + String(awayTactics && awayTactics.formation || "4-3-3");
    awayShape.style.marginTop = "3px";
    awayShape.style.color = "#9ec6d7";
    awayShape.style.fontSize = "8px";
    awayShape.style.fontWeight = "900";
    away.appendChild(awayShape);

    teams.appendChild(home);
    teams.appendChild(versus);
    teams.appendChild(away);

    var tacticsView = doc.createElement("div");
    tacticsView.id = "tfMatchIntroTactics";
    tacticsView.setAttribute("role", "img");
    tacticsView.setAttribute("aria-label", "Тактические расстановки обеих команд");
    tacticsView.style.position = "relative";
    tacticsView.style.width = "100%";
    tacticsView.style.height = "clamp(145px, 32vh, 210px)";
    tacticsView.style.margin = "10px auto 0";
    tacticsView.style.overflow = "hidden";
    tacticsView.style.boxSizing = "border-box";
    tacticsView.style.border = "1px solid rgba(220,244,232,.72)";
    tacticsView.style.borderRadius = "7px";
    tacticsView.style.background = "repeating-linear-gradient(90deg,#267b48 0,#267b48 10%,#2d8750 10%,#2d8750 20%)";

    function addPitchMark(mark) {
      mark.style.position = "absolute";
      mark.style.pointerEvents = "none";
      mark.style.boxSizing = "border-box";
      tacticsView.appendChild(mark);
    }
    var pitchOutline = doc.createElement("div");
    pitchOutline.style.left = "3px";
    pitchOutline.style.right = "3px";
    pitchOutline.style.top = "3px";
    pitchOutline.style.bottom = "3px";
    pitchOutline.style.border = "1px solid rgba(238,250,240,.75)";
    pitchOutline.style.borderRadius = "2px";
    addPitchMark(pitchOutline);
    var halfway = doc.createElement("div");
    halfway.style.top = "3px";
    halfway.style.bottom = "3px";
    halfway.style.left = "50%";
    halfway.style.borderLeft = "1px solid rgba(238,250,240,.72)";
    addPitchMark(halfway);
    var centreCircle = doc.createElement("div");
    centreCircle.style.width = "50px";
    centreCircle.style.height = "50px";
    centreCircle.style.left = "50%";
    centreCircle.style.top = "50%";
    centreCircle.style.transform = "translate(-50%,-50%)";
    centreCircle.style.border = "1px solid rgba(238,250,240,.7)";
    centreCircle.style.borderRadius = "50%";
    addPitchMark(centreCircle);
    var leftBox = doc.createElement("div");
    leftBox.style.left = "3px";
    leftBox.style.top = "25%";
    leftBox.style.bottom = "25%";
    leftBox.style.width = "8%";
    leftBox.style.border = "1px solid rgba(238,250,240,.65)";
    addPitchMark(leftBox);
    var rightBox = doc.createElement("div");
    rightBox.style.right = "3px";
    rightBox.style.top = "25%";
    rightBox.style.bottom = "25%";
    rightBox.style.width = "8%";
    rightBox.style.border = "1px solid rgba(238,250,240,.65)";
    addPitchMark(rightBox);

    var introEngine = this.engine;
    var pitchPlayers = introEngine && Array.isArray(introEngine.players) ? introEngine.players : [];
    var pitchPadX = Number(introEngine && introEngine.padX) || 0;
    var pitchPadY = Number(introEngine && introEngine.padY) || 0;
    var pitchWidth = Math.max(1, Number(introEngine && introEngine.pitchWidth) || Number(introEngine && introEngine.width) || 1);
    var pitchHeight = Math.max(1, Number(introEngine && introEngine.pitchHeight) || Number(introEngine && introEngine.height) || 1);
    pitchPlayers.forEach(function (player) {
      if (!player) return;
      var side = player.side === "away" ? "away" : "home";
      var actualX = Number(player.x);
      var actualY = Number(player.y);
      if (!isFinite(actualX) || !isFinite(actualY)) return;
      var renderedX = introEngine.flipHorizontal ? introEngine.width - actualX : actualX;
      var x = clamp((renderedX - pitchPadX) / pitchWidth, 0.035, 0.965);
      var y = clamp((actualY - pitchPadY) / pitchHeight, 0.07, 0.93);
      var isKeeper = player.role === "GK";
      var marker = doc.createElement("span");
      marker.className = "tf-match-intro-player";
      marker.setAttribute("data-team-side", side);
      marker.setAttribute("data-player-id", String(player.id));
      marker.setAttribute("data-player-number", String(player.number || ""));
      marker.setAttribute("aria-label", String(player.name || "Игрок") + " · " + String(player.role || ""));
      marker.title = String(player.name || "Игрок") + " · " + String(player.role || "");
      marker.textContent = String(player.number || "•");
      marker.style.position = "absolute";
      marker.style.left = (3 + x * 94) + "%";
      marker.style.top = (7 + y * 86) + "%";
      marker.style.transform = "translate(-50%,-50%)";
      marker.style.display = "flex";
      marker.style.alignItems = "center";
      marker.style.justifyContent = "center";
      marker.style.width = "24px";
      marker.style.height = "24px";
      marker.style.borderRadius = "50%";
      marker.style.boxSizing = "border-box";
      marker.style.background = introEngine.teamColors && introEngine.teamColors[side] || (side === "home" ? "#e64e58" : "#378ef0");
      marker.style.border = (isKeeper ? "2px solid " : "1.5px solid ") +
        (introEngine.teamTrimColors && introEngine.teamTrimColors[side] || "#ffffff");
      marker.style.color = introEngine.teamNumberColors && introEngine.teamNumberColors[side] || "#ffffff";
      marker.style.font = "900 9px/1 Arial,sans-serif";
      marker.style.textShadow = "0 1px 2px rgba(0,0,0,.7)";
      marker.style.boxShadow = "0 1px 3px rgba(0,0,0,.45)";
      tacticsView.appendChild(marker);
    });

    var details = doc.createElement("div");
    details.id = "tfMatchIntroDetails";
    details.textContent = [
      info && info.competition ? String(info.competition) : "МАТЧ ЧЕМПИОНАТА",
      info && info.date ? String(info.date) : "",
      info && info.venue ? String(info.venue) : ""
    ].filter(Boolean).join("  ·  ");
    details.style.marginTop = "7px";
    details.style.color = "#9fb3c5";
    details.style.fontSize = "8px";
    details.style.fontWeight = "800";
    details.style.letterSpacing = ".04em";

    var skip = doc.createElement("button");
    skip.id = "tfMatchIntroSkip";
    skip.type = "button";
    skip.textContent = "Пропустить выход";
    skip.setAttribute("aria-label", "Пропустить выход команд и начать матч");
    skip.style.position = "absolute";
    skip.style.right = "8px";
    skip.style.top = "7px";
    skip.style.padding = "5px 8px";
    skip.style.border = "1px solid rgba(158,190,205,.36)";
    skip.style.borderRadius = "6px";
    skip.style.background = "rgba(36,62,81,.88)";
    skip.style.color = "#e5f1f8";
    skip.style.fontSize = "8px";
    skip.style.fontWeight = "900";
    skip.style.cursor = "pointer";
    skip.addEventListener("click", function () {
      if (this.engine && typeof this.engine.skipMatchIntro === "function") {
        this.engine.skipMatchIntro();
      }
      this._syncMatchIntro();
    }.bind(this));

    panel.appendChild(kicker);
    panel.appendChild(phase);
    panel.appendChild(teams);
    panel.appendChild(tacticsView);
    panel.appendChild(details);
    panel.appendChild(skip);
    overlay.appendChild(panel);
    stage.appendChild(overlay);
    this.introOverlay = overlay;
    this.introPhaseLabel = phase;
    this.introTacticsView = tacticsView;
    this._syncMatchIntro();
    return true;
  };

  MatchFX.prototype._syncMatchIntro = function () {
    if (!this.introOverlay) return;
    var intro = this.engine && this.engine._tfMatchIntro;
    if (!intro) {
      this.introOverlay.hidden = true;
      this.introOverlay.style.display = "none";
      return;
    }
    this.introOverlay.hidden = false;
    this.introOverlay.style.display = "block";
    var labels = {
      preview: "ПРЕДМАТЧЕВОЕ ПРЕВЬЮ",
      walkout: "КОМАНДЫ ВЫХОДЯТ НА ПОЛЕ",
      lineup: "СТАРТОВЫЕ СОСТАВЫ",
      formation: "КОМАНДЫ ЗАНИМАЮТ ПОЗИЦИИ"
    };
    if (this.introPhaseLabel) {
      this.introPhaseLabel.textContent = labels[intro.phase] || "ПОДГОТОВКА К СТАРТОВОМУ СВИСТКУ";
    }
    if (this.introTacticsView) {
      this.introTacticsView.style.display = intro.phase === "preview" ? "block" : "none";
      this.introTacticsView.hidden = intro.phase !== "preview";
    }
  };

  MatchFX.prototype.draw = function () {
    this._syncMatchIntro();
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
          ctx.arc(playerX, player.y, 22 + pulse * 8 + (index === 0 ? 5 : 0), 0, Math.PI * 2);
          ctx.strokeStyle = index === 0
            ? "rgba(255,222,128," + (alpha * 1.0) + ")"
            : "rgba(255,255,255," + (alpha * 0.88) + ")";
          ctx.lineWidth = index === 0 ? 4.2 : 2.8;
          ctx.stroke();
        });

        var teamColor = engine.teamColors && engine.teamColors[effect.side]
          ? engine.teamColors[effect.side] : "#e8bd62";
        var flashAlpha = clamp(1 - effect.age / 0.42, 0, 1) * 0.20;
        if (flashAlpha > 0 && typeof ctx.fillRect === "function") {
          ctx.save();
          ctx.globalAlpha = flashAlpha;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }

        // A broad light bloom and stadium fascia pulse make the goal readable
        // even on a small phone display.
        var bloomAlpha = clamp(1 - effect.age / 1.65, 0, 1) * 0.36;
        if (bloomAlpha > 0 && typeof ctx.createRadialGradient === "function") {
          ctx.save();
          var bloom = ctx.createRadialGradient(effect.x, effect.y, 10, effect.x, effect.y, Math.max(width, height) * 0.46);
          bloom.addColorStop(0, "rgba(255,231,151,.62)");
          bloom.addColorStop(0.34, "rgba(255,196,86,.18)");
          bloom.addColorStop(1, "rgba(255,196,86,0)");
          ctx.globalAlpha = bloomAlpha;
          ctx.fillStyle = bloom;
          ctx.fillRect(0, 0, width, height);
          ctx.restore();
        }
        var fasciaAlpha = clamp(1 - effect.age / 1.8, 0, 1) * 0.9;
        if (fasciaAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = fasciaAlpha;
          ctx.fillStyle = teamColor;
          ctx.fillRect(0, 0, width, 5);
          ctx.fillRect(0, height - 5, width, 5);
          ctx.restore();
        }

        var burstAlpha = clamp(1 - effect.age / 1.9, 0, 1);
        if (burstAlpha > 0 && typeof ctx.fillRect === "function") {
          ctx.save();
          ctx.globalAlpha = burstAlpha;
          for (var spark = 0; spark < 38; spark++) {
            var angle = spark * 2.399963 + effect.age * 1.1;
            var spread = clamp(effect.age / 1.25, 0, 1);
            var distance = 14 + spread * (46 + (spark % 7) * 13);
            var sparkX = effect.x + Math.cos(angle) * distance;
            var sparkY = effect.y + Math.sin(angle) * distance * 0.68 + spread * spread * 18;
            var sparkSize = 2 + (spark % 3);
            ctx.fillStyle = spark % 4 === 0 ? teamColor : (spark % 3 === 0 ? "#fff0b0" : "#e8bd62");
            ctx.fillRect(sparkX - sparkSize / 2, sparkY - sparkSize / 2, sparkSize, sparkSize);
          }
          ctx.restore();
        }
      }
    });

    var goal = null;
    for (var goalIndex = 0; goalIndex < this.effects.length; goalIndex += 1) {
      if (this.effects[goalIndex].type === "goal") goal = this.effects[goalIndex];
    }
    if (goal && typeof goal.x === "number" && typeof goal.y === "number") {
      var goalFade = clamp(Math.min(
        1,
        (goal.ttl - goal.age) / 0.72
      ), 0, 1);
      var intro = clamp(goal.age / 0.30, 0, 1);
      var teamAccent = engine.teamColors && engine.teamColors[goal.side]
        ? engine.teamColors[goal.side] : "#e8bd62";
      var boxWidth = Math.min(560, width * 0.70);
      var boxHeight = Math.min(116, height * 0.29);
      var boxX = (width - boxWidth) / 2;
      var boxY = Math.max(12, height * 0.085 - (1 - intro) * 28);
      var displayOrder = this.displayOrder;
      var scoreText = engine.score
        ? String(engine.score[displayOrder.homeSide]) + " : " + String(engine.score[displayOrder.awaySide])
        : "";
      var displayedGoalSide = goal.side === displayOrder.homeSide ? "home" : "away";
      var minuteText = typeof engine.getMinute === "function"
        ? String(engine.getMinute()) + "' МИН"
        : "МАТЧ";
      ctx.save();
      ctx.globalAlpha = goalFade;

      // Shadow + cinematic dark glass panel.
      ctx.fillStyle = "rgba(0,0,0,.42)";
      ctx.fillRect(boxX - 5, boxY + 7, boxWidth + 10, boxHeight + 4);
      var panelGradient = typeof ctx.createLinearGradient === "function"
        ? ctx.createLinearGradient(boxX, boxY, boxX + boxWidth, boxY + boxHeight)
        : null;
      if (panelGradient) {
        panelGradient.addColorStop(0, "rgba(5,16,30,.97)");
        panelGradient.addColorStop(0.52, "rgba(13,25,42,.96)");
        panelGradient.addColorStop(1, "rgba(5,16,30,.97)");
        ctx.fillStyle = panelGradient;
      } else {
        ctx.fillStyle = "rgba(5,16,30,.97)";
      }
      ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
      ctx.strokeStyle = teamAccent;
      ctx.lineWidth = 3;
      ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);
      ctx.fillStyle = teamAccent;
      ctx.fillRect(boxX, boxY, 8, boxHeight);
      ctx.fillRect(boxX + boxWidth - 8, boxY, 8, boxHeight);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,226,145,.96)";
      ctx.font = "bold 11px Arial";
      ctx.fillText("ГОЛ  •  " + minuteText, boxX + boxWidth * 0.50, boxY + 17);

      ctx.fillStyle = "#fff2c4";
      ctx.font = "900 38px Arial";
      ctx.fillText("ГОЛ!", boxX + boxWidth * 0.25, boxY + 53);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 18px Arial";
      ctx.fillText(goal.playerName || "Автор гола", boxX + boxWidth * 0.25, boxY + 84);

      ctx.fillStyle = "rgba(255,255,255,.72)";
      ctx.font = "bold 9px Arial";
      ctx.fillText(displayedGoalSide === "home" ? "ХОЗЯЕВА" : "ГОСТИ", boxX + boxWidth * 0.25, boxY + 103);

      ctx.strokeStyle = "rgba(255,255,255,.24)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(boxX + boxWidth * 0.52, boxY + 25);
      ctx.lineTo(boxX + boxWidth * 0.52, boxY + boxHeight - 18);
      ctx.stroke();

      ctx.fillStyle = "rgba(255,226,145,.9)";
      ctx.font = "bold 10px Arial";
      ctx.fillText("НОВЫЙ СЧЁТ", boxX + boxWidth * 0.76, boxY + 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 34px Arial";
      ctx.fillText(scoreText, boxX + boxWidth * 0.76, boxY + 69);
      ctx.restore();
    }

    ctx.restore();
  };

  MatchFX.prototype.clear = function () {
    this.effects.length = 0;
    this.lastDrawAt = 0;
  };

  MatchFX.prototype.destroy = function () {
    this.clear();
    if (this.introOverlay && this.introOverlay.parentNode) {
      this.introOverlay.parentNode.removeChild(this.introOverlay);
    }
    this.introOverlay = null;
    this.introPhaseLabel = null;
    this.introTacticsView = null;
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
    version: "1.4.0-two-team-tactical-preview"
  };
})(typeof window !== "undefined" ? window : globalThis);
