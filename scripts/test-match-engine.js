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
  tempo: "fast"
});
assert.strictEqual(match.tactics.home.formation, "4-2-3-1", "Formation change failed");
assert.strictEqual(match.tactics.home.mentality, "attacking", "Mentality change failed");
assert.ok(match.getAvailablePlayerRoles("GK").includes("sweeper_keeper"), "Goalkeeper role API failed");
assert.ok(match.getAvailablePlayerInstructions().includes("shoot_more"), "Player instruction API failed");

const keeper = match.players.find((player) => player.side === "home" && player.role === "GK");
assert.ok(keeper, "Home goalkeeper is missing");
assert.strictEqual(match.setPlayerRole("home", keeper.id, "sweeper_keeper"), true, "Goalkeeper role assignment failed");
assert.strictEqual(match.setPlayerInstruction("home", keeper.id, "hold_position"), true, "Player instruction assignment failed");

const outgoing = match.players.find((player) => player.side === "home" && player.role !== "GK");
assert.ok(outgoing, "No outfield player available for substitution");
assert.strictEqual(match.substitutePlayer("home", outgoing.id, {
  sourceId: "bench-home-12",
  name: "Test Substitute",
  rating: 81,
  pace: 82,
  passing: 80,
  shooting: 79
}), true, "Substitution failed");
assert.strictEqual(match.getPlayerById(outgoing.id).name, "Test Substitute", "Substitute did not replace the outgoing player");
assert.strictEqual(match.substitutePlayer("home", outgoing.id, {
  sourceId: "bench-home-12",
  name: "Duplicate Substitute"
}), false, "Duplicate substitute was incorrectly accepted");

let matchEndCalls = 0;
const fullMatch = new MatchEngine({
  width: 1050,
  height: 680,
  homePlayers: makePlayers("full-home"),
  awayPlayers: makePlayers("full-away"),
  onMatchEnd(snapshot) {
    matchEndCalls++;
    assert.strictEqual(snapshot.statusText, "Матч завершён", "Final snapshot has the wrong status");
  }
});

for (let i = 0; i < 2500 && !fullMatch.finished; i++) {
  fullMatch.update(0.05);
}

assert.strictEqual(fullMatch.finished, true, "A full 90-minute simulation did not finish");
assert.strictEqual(fullMatch.matchSeconds, fullMatch.durationSeconds, "Match clock did not reach 90 minutes");
assert.strictEqual(matchEndCalls, 1, "Match-end callback must fire exactly once");
assert.ok(fullMatch.getSnapshot().score.home >= 0 && fullMatch.getSnapshot().score.away >= 0, "Score became invalid");
fullMatch.players.forEach((player) => {
  assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y), "Player position became invalid: " + player.name);
});

console.log(
  "2D MATCH ENGINE TESTS PASSED: 22 players, stadium, supporters, both benches, canvas rendering, " +
  "simulation, formation, mentality, player roles, instructions, substitution, duplicate-substitution guard, " +
  "full 90-minute match and final callback."
);
