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
const processDaySource = extractFunction(app, "processDay");

assert.ok(processDaySource.includes("processWorldDevelopmentAsync(old"),
  "The ordinary Next Day path must use asynchronous world development on Mondays.");
assert.ok(app.includes("advanced&&typeof advanced.then==='function'"),
  "The global Next Day button must await asynchronous daily processing.");
assert.ok(app.includes("window.TFDayAdvanceProgress=function(done,total)"),
  "The global Next Day button must register a player-progress callback.");
assert.ok(app.includes("window.TFDayAdvanceInProgress=true"),
  "The global Next Day button must prevent duplicate clicks during async processing.");
assert.ok(prepare.includes("window.TFDayAdvanceInProgress === true"),
  "The overview refresh must preserve the daily-processing lock.");
assert.ok(prepare.includes('topDateNode.textContent = matchDate[3] + "." + matchDate[2] + "." + matchDate[1]'),
  "Match preparation progress must keep the global date header synchronized with the simulated calendar.");

// Execute the exact production regular expression. This catches accidental
// double escaping that a simple source-presence assertion would miss.
const dateParserLine = prepare.split(/\r?\n/).find(line => line.includes("var matchDate = dateText.match"));
assert.ok(dateParserLine, "The match preparation date parser must be present.");
const dateRegexStart = dateParserLine.indexOf("match(") + 6;
const dateRegexEnd = dateParserLine.lastIndexOf(");");
const dateRegexLiteral = dateParserLine.slice(dateRegexStart, dateRegexEnd);
const dateRegexClosingSlash = dateRegexLiteral.lastIndexOf("/");
const dateRegex = new RegExp(
  dateRegexLiteral.slice(1, dateRegexClosingSlash),
  dateRegexLiteral.slice(dateRegexClosingSlash + 1)
);
assert.deepEqual(Array.from("2026-08-22".match(dateRegex) || []),
  ["2026-08-22", "2026", "08", "22"],
  "Match preparation must parse yyyy-mm-dd dates with real digit classes.");
assert.equal("22.08.2026".match(dateRegex), null,
  "The match preparation parser must reject formatted display dates.");

function makeContext(date, blockedFixture) {
  const calls = [];
  const progress = [];
  const state = { date };
  const context = {
    state, calls, progress, DAY: 86400000,
    blockDayAdvanceForPendingMessages() { calls.push("inbox-guard"); return false; },
    getManagedFixtureOnDate() { return blockedFixture ? { id: "manager-match" } : null; },
    runDate(value) { calls.push("run:" + value); },
    processTraining(value) { calls.push("training:" + value); },
    processWorldDevelopment(value) { calls.push("world-sync:" + value); },
    processWorldDevelopmentAsync(value, callback) {
      calls.push("world-async:" + value);
      if (callback) callback(120, 1200);
      return Promise.resolve({ improved: 12, declined: 0 });
    },
    window: {
      TFDayAdvanceProgress(done,total) { progress.push({ done, total }); },
      TFAcademy: { processWeekly(value) { calls.push("academy:" + value); } },
      TFStaff: { processDay(value) { calls.push("staff:" + value); } }
    },
    processPlayerRecovery(value) { calls.push("recovery:" + value); },
    processTransferMarket(value) { calls.push("transfers:" + value); },
    addDays(value, count) {
      const next = new Date(value + "T12:00:00Z");
      next.setUTCDate(next.getUTCDate() + count);
      return next.toISOString().slice(0, 10);
    },
    financeSettleMonth(value) { calls.push("settle:" + value); },
    seasonReset() { calls.push("season-reset"); },
    save() { calls.push("save"); },
    renderAll() { calls.push("render"); },
    Date, String, Number, Math, Object, Array, RegExp, Promise, console
  };
  vm.createContext(context);
  vm.runInContext(processDaySource, context);
  return { context, state, calls, progress };
}

(async function main() {
  const monday = makeContext("2026-07-06", false);
  const result = vm.runInContext("processDay()", monday.context);
  assert.equal(typeof result.then, "function",
    "Monday Next Day must return a promise while the player batch runs.");
  assert.equal(monday.state.date, "2026-07-06",
    "The calendar date must not move before the Monday player pass finishes.");
  assert.ok(monday.calls.includes("world-async:2026-07-06"),
    "Monday must use the asynchronous player pass.");
  assert.ok(!monday.calls.some((item) => item.startsWith("world-sync:")),
    "Monday must not call the old synchronous full-database pass.");
  assert.deepEqual(monday.progress, [{ done: 120, total: 1200 }],
    "The daily pass must report player-batch progress.");
  assert.ok(!monday.calls.includes("academy:2026-07-06"),
    "The rest of the day must wait until world development is complete.");
  assert.equal(await result, true, "Monday processing must resolve successfully.");
  assert.equal(monday.state.date, "2026-07-07",
    "Monday processing must advance exactly one day after development.");
  const mondayOrder = monday.calls.map((item) => item.split(":")[0]);
  assert.deepEqual(mondayOrder.slice(0, 9),
    ["inbox-guard", "run", "training", "world-async", "academy", "recovery", "transfers", "staff", "save"],
    "Daily systems must preserve their original order.");
  assert.equal(monday.calls.at(-1), "render", "The dashboard must render after the daily save.");

  const tuesday = makeContext("2026-07-07", false);
  const syncResult = vm.runInContext("processDay()", tuesday.context);
  assert.equal(syncResult, true,
    "Non-Monday Next Day should preserve the existing immediate return behavior.");
  assert.ok(tuesday.calls.includes("world-sync:2026-07-07"),
    "Non-Monday world development must retain the existing synchronous no-op path.");
  assert.ok(!tuesday.calls.some((item) => item.startsWith("world-async:")),
    "Non-Monday days must not start a player batch.");
  assert.equal(tuesday.state.date, "2026-07-08",
    "Non-Monday Next Day must still advance one day.");

  const blocked = makeContext("2026-07-06", true);
  assert.equal(vm.runInContext("processDay()", blocked.context), false,
    "A managed matchday must still block the ordinary Next Day button.");
  assert.equal(blocked.state.date, "2026-07-06",
    "The calendar must not advance through a managed fixture.");
  assert.equal(blocked.calls.length, 1,
    "No simulation work may start when a managed matchday is blocked.");

  console.log("NEXT DAY ASYNC TEST PASSED: Monday world development yields asynchronously; UI progress, system order, date lock, and non-Monday behavior preserved.");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
