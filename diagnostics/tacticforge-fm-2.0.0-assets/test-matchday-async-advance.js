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
const preparePath = process.argv[3] || "scripts/ci/prepare-android-project.sh";
const app = fs.readFileSync(appPath, "utf8");
const prepare = fs.readFileSync(preparePath, "utf8");

assert.ok(app.includes("advanceToDateAsync:advanceToDateAsync"),
  "The public game API must expose asynchronous calendar advancement.");
assert.ok(prepare.includes("api.advanceToDateAsync(targetDate, onProgress"),
  "The overview match button must use asynchronous progression.");
assert.ok(prepare.includes("window.TFMatchAdvanceInProgress = true"),
  "The match transition must prevent duplicate taps.");
assert.ok(prepare.includes('nextEventButton.textContent = "Подготовка · "'),
  "The match button must display live calendar progress.");
assert.ok(prepare.includes("window.TFMatchAdvanceInProgress === true"),
  "The overview updater must preserve the progress state instead of resetting the button.");

const declarations = [
  "let tfScheduleDateIndex=null;let tfScheduleDateIndexSource=null;let tfScheduleDateIndexArrays=null;",
  "let tfManagedFixtureIndex=null;let tfManagedFixtureIndexSource=null;let tfManagedFixtureIndexArrays=null;let tfManagedFixtureIndexClubId=null;",
  extractFunction(app, "tfGetManagedFixturesForClub"),
  extractFunction(app, "tfGetMatchesForDate"),
  extractFunction(app, "getManagedFixtureOnDate"),
  extractFunction(app, "getNextManagedFixture"),
  extractFunction(app, "advanceToDateAsync")
].join("\n");

function makeContext(options) {
  options = options || {};
  const fixture = {
    id: "manager-match", date: "2026-08-22",
    homeId: "manager", awayId: "opponent", played: false
  };
  const state = {
    date: options.startDate || "2026-07-03",
    managedClubId: "manager",
    week: 1,
    schedule: { league: [fixture] }
  };
  const calls = {
    run: 0, training: 0, development: 0, recovery: 0,
    transfers: 0, staff: 0, academy: 0, saves: 0, renders: 0,
    progress: [], errors: []
  };
  const context = {
    state,
    DAY: 86400000,
    window: {
      TFAcademy: { processWeekly() { calls.academy += 1; } },
      TFStaff: { processDay() { calls.staff += 1; } }
    },
    blockDayAdvanceForPendingMessages() { return !!options.blocked; },
    runDate(date) {
      calls.run += 1;
      if (options.throwOnDate === date) throw new Error("test failure on " + date);
    },
    processTraining() { calls.training += 1; },
    processWorldDevelopmentAsync() { calls.development += 1; return Promise.resolve({ improved: 0, declined: 0 }); },
    processPlayerRecovery() { calls.recovery += 1; },
    processTransferMarket() { calls.transfers += 1; },
    addDays(date, count) {
      const value = new Date(date + "T12:00:00Z");
      value.setUTCDate(value.getUTCDate() + count);
      return value.toISOString().slice(0, 10);
    },
    financeSettleMonth() {},
    seasonReset() {},
    save() { calls.saves += 1; },
    renderAll() { calls.renders += 1; },
    progressProbe(date, requested, days) { calls.progress.push({ date, requested, days }); },
    errorProbe(error, date) { calls.errors.push({ message: error.message, date }); },
    setTimeout,
    console, Date, String, Number, Math, Object, Array, RegExp, Promise
  };
  vm.createContext(context);
  vm.runInContext(declarations, context);
  return { context, state, fixture, calls };
}

(async function main() {
  const full = makeContext();
  const result = await vm.runInContext(
    'advanceToDateAsync("2026-08-22", function(date, requested, days){ progressProbe(date, requested, days); })',
    full.context
  );
  assert.equal(result, true, "The asynchronous jump must reach the requested matchday.");
  assert.equal(full.state.date, "2026-08-22", "The calendar did not reach 22 August.");
  assert.equal(full.fixture.played, false, "The managed match must remain unplayed at the pre-match screen.");
  assert.equal(full.calls.run, 50, "Every intervening date must be simulated.");
  assert.equal(full.calls.training, 50, "Training must process each intervening date.");
  assert.equal(full.calls.development, 50, "World development must process each intervening date.");
  assert.equal(full.calls.recovery, 50, "Player recovery must process each intervening date.");
  assert.equal(full.calls.transfers, 50, "Transfer-market processing must process each intervening date.");
  assert.equal(full.calls.staff, 50, "Staff processing must process each intervening date.");
  assert.ok(full.calls.academy > 0, "Weekly academy processing must run during the jump.");
  assert.ok(full.calls.progress.length > 0, "The jump must emit visible progress callbacks.");
  assert.ok(full.calls.saves >= 2, "Progress must be saved during and after a long jump.");
  assert.equal(full.calls.renders, 1, "The interface should re-render once, not once per simulated day.");

  const blocked = makeContext({ blocked: true });
  const blockedResult = await vm.runInContext('advanceToDateAsync("2026-08-22")', blocked.context);
  assert.equal(blockedResult, false, "A pending required inbox reply must still block progression.");
  assert.equal(blocked.state.date, "2026-07-03", "An inbox lock must not advance the calendar.");
  assert.equal(blocked.calls.run, 0, "A blocked transition must not simulate any date.");

  const failed = makeContext({ throwOnDate: "2026-07-05" });
  const failureResult = await vm.runInContext(
    'advanceToDateAsync("2026-08-22", null, function(error, date){ errorProbe(error, date); })',
    failed.context
  );
  assert.equal(failureResult, false, "A failed daily simulation must stop the jump cleanly.");
  assert.equal(failed.state.date, "2026-07-05", "A failed date must not be silently skipped.");
  assert.equal(failed.calls.errors.length, 1, "The failure callback must expose the failed date.");
  assert.equal(failed.calls.renders, 1, "The partial state must be rendered after an error.");

  console.log("MATCHDAY ASYNC ADVANCE TESTS PASSED: responsive multi-week calendar progression, preserved simulation, inbox guard and error reporting.");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
