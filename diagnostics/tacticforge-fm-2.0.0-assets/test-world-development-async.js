"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function extractFunction(source, name) {
  const marker = "function " + name + "(";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "Missing production function " + name);
  const open = source.indexOf("{", start + marker.length);
  let depth = 0, quote = "", escaped = false, line = false, block = false;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i], next = source[i + 1];
    if (line) { if (ch === "\n") line = false; continue; }
    if (block) { if (ch === "*" && next === "/") { block = false; i += 1; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") { line = true; i += 1; continue; }
    if (ch === "/" && next === "*") { block = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch === String.fromCharCode(96)) { quote = ch; continue; }
    if (ch === "{") depth += 1;
    if (ch === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("Unclosed production function " + name);
}

const appPath = process.argv[2] || "diagnostics/tacticforge-fm-2.0.0-assets/app.js";
const app = fs.readFileSync(appPath, "utf8");
const declarations = [
  extractFunction(app, "processWorldDevelopmentPlayer"),
  extractFunction(app, "finalizeWorldDevelopment"),
  extractFunction(app, "processWorldDevelopment"),
  extractFunction(app, "processWorldDevelopmentAsync")
].join("\n");

const players = Array.from({ length: 1200 }, (_, index) => ({
  id: "player-" + index, age: 19, ca: 50, pa: 70, retired: false,
  clubId: "club", primaryPosition: "CM", attributes: { passing: 10 }
}));
const state = {
  players,
  managedClubId: "club",
  managers: {},
  standings: { league: { club: { played: 5, pts: 10 } } },
  managerProfile: { age: 40, specialty: "молодые игроки", qualification: "Pro License", attributes: {} }
};
const W = { clubs: [{ id: "club", leagueId: "league", reputation: 70 }] };
const timers = [];
const progress = [];
let marketRefreshes = 0;
const context = {
  state, W, progress,
  hash(value) { let h = 2166136261; const s = String(value); for (let i=0;i<s.length;i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; },
  rand() { return 0.01; },
  clamp(value, min, max) { return Math.max(min, Math.min(max, value)); },
  refreshPlayerMarketValue() { marketRefreshes += 1; },
  setTimeout(callback) { timers.push(callback); return timers.length; },
  console, Date, String, Number, Math, Object, Array, RegExp, Promise
};
vm.createContext(context);
vm.runInContext(declarations, context);

(async function main() {
  const pending = vm.runInContext(
    'processWorldDevelopmentAsync("2026-07-06", function(done,total){ progress.push({done:done,total:total}); })',
    context
  );
  let yields = 0;
  while (timers.length) {
    const callback = timers.shift();
    callback();
    yields += 1;
  }
  const result = await pending;
  assert.equal(result.improved, 1200, "Every eligible player must receive the weekly development pass.");
  assert.equal(result.declined, 0, "Young-player fixture must not generate declines.");
  assert.equal(marketRefreshes, 1200, "Market values must refresh for every improved player.");
  assert.equal(yields, 3, "1200 players must be processed in four larger batches with three UI yields.");
  assert.equal(progress.length, 4, "A progress update must be emitted for each player batch.");
  assert.equal(progress.at(-1).done, 1200, "The final progress update must report all players processed.");
  assert.equal(state.managerProfile.developmentUpdated, "2026-07-06", "Manager profile development must still be applied after player batches.");
  assert.equal(state.managerProfile.attributes.playerDevelopment, 49.12, "Manager development focus must be preserved.");
  assert(players.every((player) => player.attributes.passing === 11 && player.ca === 51),
    "Player attributes and current ability must be updated after chunked processing.");

  const skipped = await vm.runInContext('processWorldDevelopmentAsync("2026-07-07")', context);
  assert.equal(skipped.improved, 0, "Non-Monday dates must skip world development.");
  assert.equal(marketRefreshes, 1200, "Non-Monday dates must not process players.");

  console.log("WORLD DEVELOPMENT ASYNC TEST PASSED: 1,200 players processed in 4 batches with 3 UI yields; player, market-value and manager development preserved.");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
