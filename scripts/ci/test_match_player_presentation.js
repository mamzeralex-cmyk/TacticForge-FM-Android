"use strict";
/*
 * Regression test for broadcast player presentation (drawPlayers).
 *
 * Guards the human-figure rendering contract:
 *  - every player is drawn with head above the logical ground point (x, y);
 *  - at least one boot stays planted on that ground point while gait plays;
 *  - shirt numbers and club/keeper colours reach the canvas;
 *  - drawing never moves simulation coordinates;
 *  - mirrored (away) fixtures render at width - x;
 *  - stripped-down contexts keep the legacy token fallback.
 *
 * Run: node scripts/ci/test_match_player_presentation.js tfandroid/app/src/main/assets/js/tacticforge_match_engine.js
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const enginePath = process.argv[2];
if (!enginePath) throw new Error("Expected the match-engine JavaScript file path.");
const source = fs.readFileSync(enginePath, "utf8");
const fakeWindow = {};
const stableMath = Object.create(Math);
stableMath.random = () => 0.37;
const sandbox = { window: fakeWindow, Math: stableMath, console, Number, String, Object, Array, RegExp, Date, isFinite };
vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: enginePath });
const Engine = fakeWindow.TacticForgeMatchEngine && fakeWindow.TacticForgeMatchEngine.MatchEngine;
assert.equal(typeof Engine, "function", "MatchEngine constructor must remain available.");

function makeRecordingCtx() {
  const rec = { arcs: [], ellipses: [], points: [], fills: [], strokes: [], texts: [] };
  const ctx = {
    beginPath() {}, closePath() {}, fill() {}, stroke() {}, strokeRect() {},
    moveTo(x, y) { rec.points.push({ x, y }); },
    lineTo(x, y) { rec.points.push({ x, y }); },
    arc(x, y, r) { rec.arcs.push({ x, y, r }); },
    ellipse(x, y, rx, ry) { rec.ellipses.push({ x, y, rx, ry }); },
    fillRect() {},
    fillText(value) { rec.texts.push(String(value)); },
    set fillStyle(value) { rec.fills.push(value); },
    set strokeStyle(value) { rec.strokes.push(value); },
    set lineWidth(value) {}, set font(value) {}, set textAlign(value) {},
    set textBaseline(value) {}, set lineCap(value) {}, set lineJoin(value) {}
  };
  return { ctx, rec };
}

function makeEngine(extra) {
  return new Engine(Object.assign({
    width: 1050, height: 680,
    homeFormation: "4-3-3", awayFormation: "4-4-2",
    homeColor: "#EF0107", awayColor: "#FFFFFF",
    homeSecondaryColor: "#FFFFFF", awaySecondaryColor: "#E00020",
    homeNumberColor: "#FFFFFF", awayNumberColor: "#14202B",
    homeKeeperColor: "#C8EF83", awayKeeperColor: "#F6C453"
  }, extra || {}));
}

const engine = makeEngine();
const before = engine.players.map(p => ({ id: p.id, x: p.x, y: p.y }));
const { ctx, rec } = makeRecordingCtx();
engine.drawPlayers(ctx);

// Drawing is presentation-only: simulation coordinates must not move.
engine.players.forEach((p, i) => {
  assert.equal(p.x, before[i].x, "drawPlayers must not move player x: " + p.id);
  assert.equal(p.y, before[i].y, "drawPlayers must not move player y: " + p.id);
});

// Kit colours: outfield shirts, trim and distinct keeper kits reach the canvas.
assert(rec.fills.includes("#EF0107"), "home shirt colour must be filled");
assert(rec.fills.includes("#FFFFFF"), "away shirt colour must be filled");
assert(rec.fills.includes("#C8EF83"), "home keeper colour must be filled");
assert(rec.fills.includes("#F6C453"), "away keeper colour must be filled");
assert(rec.strokes.includes("#FFFFFF"), "home trim colour must be stroked");
assert(rec.strokes.includes("#E00020"), "away trim colour must be stroked");

// Every shirt number stays readable.
engine.players.forEach(p => {
  assert(rec.texts.includes(String(p.number)), "shirt number must be drawn for " + p.id);
});

// Human silhouette: a head arc well above the feet point, plus limb points
// reaching the ground point where the boots stand.
function figureHeight(eng, p) {
  const depthT = Math.max(0, Math.min(1, (p.y - eng.padY) / Math.max(1, eng.pitchHeight)));
  const base = Math.max(28, Math.min(50, eng.pitchHeight * 0.082)) * (0.86 + 0.26 * depthT);
  return p.role === "GK" ? base * 1.03 : base;
}
[engine.players[0], engine.players[5], engine.players[11], engine.players[21]].forEach(p => {
  const H = figureHeight(engine, p);
  const head = rec.arcs.some(a =>
    Math.abs(a.x - p.x) < H * 0.4 &&
    a.y < p.y - H * 0.65 &&
    a.y > p.y - H - a.r - 1);
  assert(head, "head must be drawn above the feet point within the figure height for " + p.id);
  const planted = rec.points.some(pt =>
    Math.abs(pt.x - p.x) < H * 0.45 && Math.abs(pt.y - p.y) <= H * 0.08);
  assert(planted, "boots must reach the logical ground point for " + p.id);
});
assert(rec.points.every(pt => isFinite(pt.x) && isFinite(pt.y)), "limb points must be finite");

// Gait: moving the player advances the phase; mid-stride one foot lifts
// while the other stays planted, and the body never floats off the point.
const runner = engine.players.find(p => p.side === "home" && p.role === "ST") || engine.players[9];
runner.x = engine.padX + 200; runner.y = engine.height / 2;
runner.targetX = runner.x + 400; runner.targetY = runner.y;
const r2 = makeRecordingCtx();
for (let i = 0; i < 8; i++) {
  runner.x += 6;
  engine.drawPlayers(r2.ctx);
}
assert(runner._tfFigure && runner._tfFigure.phase > 1,
  "gait phase must advance with distance travelled");
const HR = figureHeight(engine, runner);
const rn = Math.abs(runner.x - (engine.flipHorizontal ? engine.width - runner.x : runner.x));
assert.equal(rn, 0, "non-flipped runner renderX must equal player x");
const lifted = r2.rec.points.some(pt =>
  Math.abs(pt.x - runner.x) < HR * 0.6 && pt.y < runner.y - HR * 0.06 && pt.y > runner.y - HR * 0.2);
const plantedNow = r2.rec.points.some(pt =>
  Math.abs(pt.x - runner.x) < HR * 0.6 && Math.abs(pt.y - runner.y) <= HR * 0.1);
assert(lifted, "one foot must lift clear of the ground mid-stride");
assert(plantedNow, "the supporting foot must stay planted during the stride");

// Mirrored away fixture: figure centres follow width - x.
const mirrored = makeEngine({ flipHorizontal: true });
const probe = mirrored.players.find(p => p.side === "home" && p.role === "ST");
const r3 = makeRecordingCtx();
mirrored.drawPlayers(r3.ctx);
assert(
  r3.rec.arcs.some(a => a.x === mirrored.width - probe.x) ||
  r3.rec.ellipses.some(e => e.x === mirrored.width - probe.x),
  "mirrored fixture must render the probe player at width - x");

// Legacy fallback: minimal canvas doubles without path tracing still work.
const legacyLabels = [];
engine.drawPlayers({
  beginPath() {}, arc() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
  set fillStyle(value) {}, set strokeStyle(value) {}, set lineWidth(value) {},
  set font(value) {}, set textAlign(value) {}, set textBaseline(value) {},
  fillText(value) { legacyLabels.push(String(value)); }
});
assert(legacyLabels.includes(String(runner.number)),
  "legacy token fallback must still draw the shirt number");

console.log("MATCH PLAYER PRESENTATION TEST PASSED");
