"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function extractFunction(source, name) {
  const marker = "async function " + name + "(";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "Missing async production function " + name);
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
    if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("Unclosed production function " + name);
}

const profilePath = process.argv[2] || "diagnostics/recovered-2.5.1/assets/tf-manager-profile.js";
const preparePath = process.argv[3] || "scripts/ci/prepare-android-project.sh";
const source = fs.readFileSync(profilePath, "utf8");
const prepare = fs.readFileSync(preparePath, "utf8");
assert.ok(prepare.includes("if (window.TFMatchAdvanceInProgress || window.TFDayAdvanceInProgress) return;"),
  "The match transition must be blocked while a daily advance or vacation is active.");
const vacationFunction = extractFunction(source, "runManagerVacation");

const state = {
  date: "2026-07-05",
  managedClubId: "manager",
  schedule: {}
};
const profile = { managerStatus: "active", managerLog: [] };
const vacationProgress = { textContent: "" };
const dialog = {
  isConnected: false,
  querySelector(selector) {
    if (selector === "#tfm-vacation-confirm") return { disabled: false, textContent: "" };
    if (selector === "#tfm-vacation-days") return { disabled: false };
    if (selector === "#tfm-vacation-progress") return vacationProgress;
    return null;
  }
};
const saves = [];
const context = {
  stateProfile() { return profile; },
  managerVacationRunning: false,
  game: {
    state,
    save() { saves.push(state.date); return true; },
    advanceDay() {
      const current = state.date;
      if (current === "2026-07-06") {
        assert.equal(context.window.TFDayAdvanceInProgress, true,
          "The vacation must hold the shared calendar lock during asynchronous day processing.");
        return Promise.resolve().then(() => {
          state.date = "2026-07-07";
          return true;
        });
      }
      const next = new Date(current + "T12:00:00Z");
      next.setUTCDate(next.getUTCDate() + 1);
      state.date = next.toISOString().slice(0, 10);
      return true;
    }
  },
  managerDateLabel(value) { return String(value); },
  addManagerLog(target, entry) { target.managerLog.push(entry); },
  esc(value) { return String(value); },
  renderProfile() {},
  window: {
    TFDayAdvanceInProgress: false,
    TFMatchAdvanceInProgress: false,
    setTimeout(callback) { callback(); }
  },
  dialog, Date, String, Number, Math, Object, Array, RegExp, Promise, console
};
vm.createContext(context);
vm.runInContext("let managerVacationRunning = false;\n" + vacationFunction + "\nthis.runManagerVacation = runManagerVacation;", context);

(async function main() {
  await vm.runInContext("runManagerVacation(7, dialog)", context);
  assert.equal(state.date, "2026-07-12",
    "The vacation must continue after awaiting the Monday asynchronous day advance.");
  assert.equal(profile.lastVacation.days, 7,
    "The vacation must count every completed day, including the asynchronous Monday.");
  assert.equal(profile.lastVacation.startDate, "2026-07-05");
  assert.equal(profile.lastVacation.endDate, "2026-07-12");
  assert.equal(profile.activeVacation, undefined,
    "The active vacation marker must be cleared after successful completion.");
  assert.equal(profile.managerLog.at(-1).title, "Отпуск завершён",
    "A completed vacation must be logged as successful.");
  assert.equal(saves.length, 2,
    "The vacation must save its active marker and final result.");
  assert.equal(vm.runInContext("managerVacationRunning", context), false,
    "The vacation lock must be released after completion.");
  assert.equal(context.window.TFDayAdvanceInProgress, false,
    "The global calendar lock must be released after vacation completion.");

  context.window.TFDayAdvanceInProgress = true;
  const blockedDate = state.date;
  await vm.runInContext("runManagerVacation(7, dialog)", context);
  assert.equal(state.date, blockedDate,
    "A vacation must not start while another calendar transition is active.");
  assert.match(vacationProgress.textContent, /Отпуск не начат/,
    "The manager must be told why the vacation was not started.");
  context.window.TFDayAdvanceInProgress = false;

  context.game.save = () => false;
  await vm.runInContext("runManagerVacation(7, dialog)", context);
  assert.equal(context.window.TFDayAdvanceInProgress, false,
    "A failed vacation save must release the global calendar lock.");
  assert.equal(vm.runInContext("managerVacationRunning", context), false,
    "A failed vacation save must release the manager vacation lock.");
  assert.equal(profile.activeVacation, undefined,
    "A failed vacation save must not leave an active vacation record.");

  console.log("MANAGER VACATION ASYNC TEST PASSED: Monday Promise awaited, shared calendar lock enforced, and locks released on success or save failure.");
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
