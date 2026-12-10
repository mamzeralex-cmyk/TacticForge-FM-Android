#!/usr/bin/env node
"use strict";

const assert = require("assert");
const fs = require("fs");
const vm = require("vm");

const enginePath = process.argv[2] || "tfandroid/app/src/main/assets/js/tacticforge_match_engine.js";
const source = fs.readFileSync(enginePath, "utf8");
global.window = global;
vm.runInThisContext(source, { filename: enginePath });

const MatchEngine = global.TacticForgeMatchEngine;
assert.strictEqual(typeof MatchEngine, "function", "Match engine constructor was not exported");

const drawStats = { fills: 0, strokes: 0, arcs: 0, labels: [] };
const context = {
  clearRect() {},
  fillRect() { drawStats.fills++; },
  strokeRect() { drawStats.strokes++; },
  beginPath() {},
  moveTo() {},
  lineTo() {},
  stroke() {},
  arc() { drawStats.arcs++; },
  fill() {},
  fillText(label) { drawStats.labels.push(String(label)); }
};
const canvas = { width: 1050, height: 680, getContext: () => context };
const makePlayers = (prefix) => Array.from({ length: 11 }, (_, i) => ({
  id: prefix + "-" + (i + 1),
  name: prefix + " Player " + (i + 1),
  number: i + 1,
  rating: 72 + (i % 12),
  pace: 75,
  passing: 74,
  shooting: 73,
  gk: 76
}));

const match = new MatchEngine({
  canvas,
  width: canvas.width,
  height: canvas.height,
  homeFormation: "4-3-3",
  awayFormation: "4-4-2",
  homePlayers: makePlayers("home"),
  awayPlayers: makePlayers("away")
});

assert.strictEqual(match.players.length, 22, "A match must contain 22 players");
assert.ok(match.ball.ownerId, "Kick-off possession was not assigned");
match.draw();
assert.ok(drawStats.fills > 20, "Stadium, pitch and dugout layers were not drawn");
assert.ok(drawStats.arcs > 40, "Supporters and bench occupants were not drawn");
assert.ok(drawStats.labels.includes("HOME SUBS"), "Home substitutes bench label is missing");
assert.ok(drawStats.labels.includes("AWAY SUBS"), "Away substitutes bench label is missing");
assert.ok(typeof match.drawStadium === "function", "Stadium renderer is unavailable");
for (let i = 0; i < 180; i++) match.step(1 / 60);
assert.ok(match.matchSeconds > 0, "Match clock did not advance");
assert.ok(match.getSnapshot().score, "Match snapshot is unavailable");
match.setTeamTactic("home", {
  formation: "4-2-3-1",
  mentality: "attacking",
  style: "possession",
  pressing: "high",
  tempo: "high"
});
assert.strictEqual(match.tactics.home.formation, "4-2-3-1", "Formation change failed");
assert.ok(match.getAvailablePlayerRoles("GK").length > 0, "Player role API failed");
console.log("2D MATCH ENGINE SMOKE TEST PASSED: stadium, supporters, both dugouts, 22 players, canvas draw, 3 seconds simulation, tactics and role API.");
