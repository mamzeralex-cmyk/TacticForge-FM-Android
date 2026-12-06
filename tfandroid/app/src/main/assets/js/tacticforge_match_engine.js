/* TacticForge FM 2D Match Engine Core
           * Standalone first-stage engine module. No external libraries required.
           * Integrates through window.TacticForgeMatchEngine.
           */
          (function (global) {
            "use strict";
          
            const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
            const rand = (min, max) => min + Math.random() * (max - min);
          
            const FORMATIONS = {
              "4-3-3": [
                ["GK", 0.06, 0.50], ["LB", 0.24, 0.15], ["LCB", 0.20, 0.39],
                ["RCB", 0.20, 0.61], ["RB", 0.24, 0.85], ["DM", 0.39, 0.50],
                ["LCM", 0.48, 0.32], ["RCM", 0.48, 0.68], ["LW", 0.70, 0.17],
                ["ST", 0.77, 0.50], ["RW", 0.70, 0.83]
              ],
              "4-2-3-1": [
                ["GK", 0.06, 0.50], ["LB", 0.24, 0.15], ["LCB", 0.20, 0.39],
                ["RCB", 0.20, 0.61], ["RB", 0.24, 0.85], ["LDM", 0.38, 0.39],
                ["RDM", 0.38, 0.61], ["LW", 0.61, 0.17], ["CAM", 0.65, 0.50],
                ["RW", 0.61, 0.83], ["ST", 0.79, 0.50]
              ],
              "4-4-2": [
                ["GK", 0.06, 0.50], ["LB", 0.24, 0.15], ["LCB", 0.20, 0.39],
                ["RCB", 0.20, 0.61], ["RB", 0.24, 0.85], ["LM", 0.43, 0.13],
                ["LCM", 0.43, 0.40], ["RCM", 0.43, 0.60], ["RM", 0.43, 0.87],
                ["LST", 0.76, 0.38], ["RST", 0.78, 0.62]
              ]
            };
          
            function playerDefaults(player, index, teamId) {
              const a = player.attributes || {};
              return {
                id: String(player.id ?? `${teamId}-${index + 1}`),
                name: player.name || `Player ${index + 1}`,
                role: player.role || "CM",
                x: 0, y: 0, tx: 0, ty: 0,
                speed: clamp(Number(a.pace ?? a.speed ?? 60), 1, 100),
                passing: clamp(Number(a.passing ?? 60), 1, 100),
                shooting: clamp(Number(a.shooting ?? 60), 1, 100),
                defending: clamp(Number(a.defending ?? 60), 1, 100),
                stamina: clamp(Number(a.stamina ?? 85), 1, 100),
                decision: clamp(Number(a.decisions ?? a.vision ?? 60), 1, 100),
                side: teamId
              };
            }
          
            class MatchEngine {
              constructor(options) {
                const opts = options || {};
                this.canvas = typeof opts.canvas === "string"
                  ? document.querySelector(opts.canvas) : opts.canvas;
                if (!this.canvas || !this.canvas.getContext) {
                  throw new Error("MatchEngine requires a canvas element.");
                }
                this.ctx = this.canvas.getContext("2d");
                this.width = 1050;
                this.height = 680;
                this.minute = 0;
                this.second = 0;
                this.speed = 1;
                this.paused = true;
                this.finished = false;
                this.events = [];
                this.score = [0, 0];
                this.lastFrame = 0;
                this.frameHandle = null;
                this.ball = { x: 0.5, y: 0.5, vx: 0, vy: 0, owner: null, target: null };
                this.settings = Object.assign({
                  homeName: "Home", awayName: "Away",
                  homeColor: "#e34b58", awayColor: "#4b83d5",
                  formationHome: "4-3-3", formationAway: "4-2-3-1",
                  minutes: 90, onEvent: null, onScore: null, onMinute: null
                }, opts);
                this.teams = [
                  this.makeTeam(opts.homePlayers, 0, this.settings.formationHome),
                  this.makeTeam(opts.awayPlayers, 1, this.settings.formationAway)
                ];
                this.ball.x = this.width / 2;
                this.ball.y = this.height / 2;
                this.resize();
                this.draw();
              }
          
              makeTeam(input, side, formationName) {
                const source = Array.isArray(input) ? input.slice(0, 11) : [];
                while (source.length < 11) source.push({ name: `Player ${source.length + 1}` });
                const formation = FORMATIONS[formationName] || FORMATIONS["4-3-3"];
                const players = source.map((p, i) => playerDefaults(p, i, side));
                players.forEach((p, i) => {
                  const spot = formation[i];
                  let x = spot[1] * this.width;
                  let y = spot[2] * this.height;
                  if (side === 1) x = this.width - x;
                  p.role = p.role || spot[0];
                  p.homeX = x; p.homeY = y;
                  p.x = x; p.y = y; p.tx = x; p.ty = y;
                });
                return { side, players, formation: formationName };
              }
          
              resize() {
                const rect = this.canvas.getBoundingClientRect();
                const dpr = Math.max(1, global.devicePixelRatio || 1);
                const w = Math.max(320, Math.floor(rect.width || this.width));
                const h = Math.floor(w * 0.648);
                this.canvas.width = Math.floor(w * dpr);
                this.canvas.height = Math.floor(h * dpr);
                this.canvas.style.height = `${h}px`;
                this.ctx.setTransform(dpr * w / this.width, 0, 0, dpr * h / this.height, 0, 0);
                this.draw();
              }
          
              start() {
                if (this.finished) return;
                this.paused = false;
                this.lastFrame = 0;
                if (!this.frameHandle) this.frameHandle = requestAnimationFrame(t => this.loop(t));
              }
          
              pause() { this.paused = true; }
              resume() { if (!this.finished) this.start(); }
              setSpeed(value) { this.speed = clamp(Number(value) || 1, 1, 4); }
              destroy() {
                if (this.frameHandle) cancelAnimationFrame(this.frameHandle);
                this.frameHandle = null;
                global.removeEventListener("resize", this._resizeHandler);
              }
          
              loop(timestamp) {
                this.frameHandle = null;
                if (!this.paused && !this.finished) {
                  const dt = this.lastFrame ? Math.min(0.05, (timestamp - this.lastFrame) / 1000) : 0;
                  this.lastFrame = timestamp;
                  this.update(dt * this.speed);
                  this.draw();
                  this.frameHandle = requestAnimationFrame(t => this.loop(t));
                }
              }
          
              update(dt) {
                this.clockAccumulator = (this.clockAccumulator || 0) + dt;
                while (this.clockAccumulator >= 1) {
                  this.clockAccumulator -= 1;
                  this.second += 1;
                  if (this.second >= 60) {
                    this.second = 0;
                    this.minute += 1;
                    if (typeof this.settings.onMinute === "function") this.settings.onMinute(this.minute);
                    if (this.minute === 45) this.addEvent("half-time", "Перерыв");
                    if (this.minute >= this.settings.minutes) {
                      this.finished = true; this.paused = true;
                      this.addEvent("full-time", "Матч завершён");
                      break;
                    }
                  }
                }
                this.updateTactics(dt);
                this.updateBall(dt);
                this.updatePlayers(dt);
                this.checkPossession();
              }
          
              updateTactics(dt) {
                const b = this.ball;
                const owner = b.owner;
                this.teams.forEach(team => team.players.forEach(p => {
                  const attackDirection = team.side === 0 ? 1 : -1;
                  const isOwnerTeam = owner && owner.side === team.side;
                  let targetX = p.homeX, targetY = p.homeY;
                  if (p.role === "GK") targetX += attackDirection * 5;
                  if (isOwnerTeam && p !== owner) {
                    targetX += attackDirection * (p.role.includes("ST") || p.role === "LW" || p.role === "RW" ? 65 : 28);
                    targetY += (b.y - this.height / 2) * 0.18;
                  } else if (owner && !isOwnerTeam) {
                    targetX += (b.x - p.homeX) * 0.12;
                    targetY += (b.y - p.homeY) * 0.12;
                  }
                  if (p === owner) { targetX = b.x; targetY = b.y; }
                  p.tx = clamp(targetX, 28, this.width - 28);
                  p.ty = clamp(targetY, 35, this.height - 35);
                }));
              }
          
              updatePlayers(dt) {
                this.teams.forEach(team => team.players.forEach(p => {
                  if (p === this.ball.owner) { p.x = this.ball.x; p.y = this.ball.y; return; }
                  const dx = p.tx - p.x, dy = p.ty - p.y;
                  const distance = Math.hypot(dx, dy);
                  const step = (42 + p.speed * 1.15) * dt;
                  if (distance > 1) {
                    const move = Math.min(distance, step);
                    p.x += dx / distance * move;
                    p.y += dy / distance * move;
                  }
                }));
              }
          
              updateBall(dt) {
                const b = this.ball;
                if (b.target) {
                  const dx = b.target.x - b.x, dy = b.target.y - b.y;
                  const d = Math.hypot(dx, dy);
                  const move = Math.min(d, 520 * dt);
                  if (d > 2) { b.x += dx / d * move; b.y += dy / d * move; }
                  else { b.owner = b.target; b.target = null; b.vx = 0; b.vy = 0; }
                } else if (!b.owner) {
                  b.x += b.vx * dt; b.y += b.vy * dt;
                  b.vx *= 0.985; b.vy *= 0.985;
                  if (b.x < 18 || b.x > this.width - 18) b.vx *= -0.65;
                  if (b.y < 18 || b.y > this.height - 18) b.vy *= -0.65;
                  b.x = clamp(b.x, 18, this.width - 18);
                  b.y = clamp(b.y, 18, this.height - 18);
                } else {
                  const owner = b.owner;
                  b.x = owner.x + (owner.side === 0 ? 10 : -10);
                  b.y = owner.y;
                  if (Math.random() < 0.0025 * dt * 60) this.chooseAction(owner);
                }
              }
          
              chooseAction(owner) {
                const team = this.teams[owner.side];
                const attackDirection = owner.side === 0 ? 1 : -1;
                const goalDistance = owner.side === 0 ? this.width - owner.x : owner.x;
                const pressure = this.nearestOpponent(owner).distance;
                const shootChance = clamp((owner.shooting / 100) * (1 - goalDistance / this.width) * 0.75, 0.03, 0.62);
                if (goalDistance < 255 && Math.random() < shootChance) {
                  this.shoot(owner);
                  return;
                }
                const teammates = team.players.filter(p => p !== owner);
                const forward = teammates.filter(p => (p.x - owner.x) * attackDirection > 18);
                const pool = forward.length && Math.random() < 0.68 ? forward : teammates;
                const target = pool.reduce((best, p) => {
                  const score = p.passing + p.decision * 0.4 - Math.abs(p.y - owner.y) * 0.04;
                  return !best || score > best.score ? { p, score } : best;
                }, null);
                if (target && (pressure < 90 || Math.random() < 0.28)) this.pass(owner, target.p);
                else {
                  owner.tx = clamp(owner.x + attackDirection * rand(35, 85), 25, this.width - 25);
                  owner.ty = clamp(owner.y + rand(-35, 35), 25, this.height - 25);
                }
              }
          
              nearestOpponent(player) {
                let best = { distance: Infinity, player: null };
                this.teams[1 - player.side].players.forEach(p => {
                  const d = Math.hypot(p.x - player.x, p.y - player.y);
                  if (d < best.distance) best = { distance: d, player: p };
                });
                return best;
              }
          
              pass(from, to) {
                this.ball.owner = null;
                this.ball.target = to;
                this.addEvent("pass", `${from.name} отдаёт пас`);
              }
          
              shoot(player) {
                const goalX = player.side === 0 ? this.width - 12 : 12;
                const goalY = this.height / 2 + rand(-48, 48);
                const accuracy = player.shooting / 100;
                const targetY = goalY + rand(-1, 1) * (1 - accuracy) * 120;
                this.ball.owner = null; this.ball.target = null;
                const dx = goalX - this.ball.x, dy = targetY - this.ball.y;
                const d = Math.max(1, Math.hypot(dx, dy));
                this.ball.vx = dx / d * 490; this.ball.vy = dy / d * 490;
                this.addEvent("shot", `${player.name} наносит удар`);
                const goalRoll = Math.random();
                const goalProbability = clamp((player.shooting / 100) * (1 - Math.abs(targetY - this.height / 2) / this.height) * 0.19, 0.015, 0.16);
                if (goalRoll < goalProbability) {
                  this.score[player.side] += 1;
                  this.addEvent("goal", `ГОЛ! ${player.name}`, { side: player.side, playerId: player.id });
                  if (typeof this.settings.onScore === "function") this.settings.onScore(this.score.slice());
                  this.resetAfterGoal();
                } else {
                  const keeper = this.teams[1 - player.side].players[0];
                  this.ball.owner = keeper;
                  this.addEvent("save", "Вратарь отражает удар");
                }
              }
          
              resetAfterGoal() {
                this.ball = { x: this.width / 2, y: this.height / 2, vx: 0, vy: 0, owner: null, target: null };
                this.teams.forEach(team => team.players.forEach(p => {
                  p.x = p.homeX; p.y = p.homeY; p.tx = p.homeX; p.ty = p.homeY;
                }));
                const kickoff = this.teams[1 - (this.score[0] > this.score[1] ? 0 : 1)].players[9];
                this.ball.owner = kickoff || null;
              }
          
              checkPossession() {
                if (this.ball.owner || this.ball.target) return;
                let nearest = null, distance = 25;
                this.teams.forEach(team => team.players.forEach(p => {
                  const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
                  if (d < distance) { nearest = p; distance = d; }
                }));
                if (nearest) { this.ball.owner = nearest; this.ball.vx = 0; this.ball.vy = 0; }
              }
          
              addEvent(type, text, data) {
                const event = Object.assign({ type, text, minute: this.minute }, data || {});
                this.events.push(event);
                if (typeof this.settings.onEvent === "function") this.settings.onEvent(event);
              }
          
              draw() {
                const c = this.ctx, w = this.width, h = this.height;
                c.clearRect(0, 0, w, h);
                c.fillStyle = "#176b43"; c.fillRect(0, 0, w, h);
                c.strokeStyle = "rgba(255,255,255,.78)"; c.lineWidth = 3;
                c.strokeRect(18, 18, w - 36, h - 36);
                c.beginPath(); c.moveTo(w / 2, 18); c.lineTo(w / 2, h - 18); c.stroke();
                c.beginPath(); c.arc(w / 2, h / 2, 78, 0, Math.PI * 2); c.stroke();
                c.strokeRect(18, h / 2 - 150, 145, 300);
                c.strokeRect(w - 163, h / 2 - 150, 145, 300);
                c.strokeRect(18, h / 2 - 70, 48, 140);
                c.strokeRect(w - 66, h / 2 - 70, 48, 140);
                c.fillStyle = "rgba(255,255,255,.16)";
                for (let i = 1; i < 8; i++) c.fillRect(w * i / 8, 18, 1, h - 36);
                this.teams.forEach(team => team.players.forEach(p => this.drawPlayer(p)));
                c.fillStyle = "#fff"; c.beginPath(); c.arc(this.ball.x, this.ball.y, 7, 0, Math.PI * 2); c.fill();
                c.strokeStyle = "#222"; c.lineWidth = 1; c.stroke();
                c.fillStyle = "rgba(0,0,0,.62)"; c.fillRect(w / 2 - 72, 24, 144, 38);
                c.fillStyle = "#fff"; c.font = "bold 22px Arial"; c.textAlign = "center";
                c.fillText(`${this.score[0]}  :  ${this.score[1]}`, w / 2, 51);
                c.font = "14px Arial";
                c.fillText(`${this.minute}'`, w / 2, 78);
              }
          
              drawPlayer(p) {
                const c = this.ctx;
                const color = p.side === 0 ? this.settings.homeColor : this.settings.awayColor;
                c.fillStyle = "rgba(0,0,0,.28)";
                c.beginPath(); c.ellipse(p.x + 2, p.y + 5, 12, 7, 0, 0, Math.PI * 2); c.fill();
                c.fillStyle = color; c.beginPath(); c.arc(p.x, p.y, 12, 0, Math.PI * 2); c.fill();
                c.strokeStyle = "#fff"; c.lineWidth = 2; c.stroke();
                c.fillStyle = "#fff"; c.font = "bold 9px Arial"; c.textAlign = "center";
                c.fillText(p.role.slice(0, 3), p.x, p.y + 3);
              }
          
              getState() {
                return {
                  minute: this.minute, second: this.second, score: this.score.slice(),
                  paused: this.paused, finished: this.finished,
                  events: this.events.slice(),
                  teams: this.teams.map(t => t.players.map(p => ({
                    id: p.id, name: p.name, x: p.x, y: p.y, role: p.role
                  })))
                };
              }
            }
          
            global.TacticForgeMatchEngine = {
              MatchEngine,
              formations: Object.keys(FORMATIONS),
              version: "0.1.0-core"
            };
          })(window);
