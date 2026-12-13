"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../../..");
const workflow = fs.readFileSync(path.join(root, ".github/workflows/build-apk.yml"), "utf8");
const tacticsSource = fs.readFileSync(path.join(root, "diagnostics/recovered-2.5.1/assets/tf-tactics.js"), "utf8");

function requireIndex(source, marker, fromIndex) {
  const index = source.indexOf(marker, fromIndex || 0);
  assert.notEqual(index, -1, "Missing source marker: " + marker);
  return index;
}

const context = {};
vm.createContext(context);

const rowsStart = workflow.lastIndexOf("var HOME_FORMATION_ROWS = {");
assert.notEqual(rowsStart, -1, "Pre-Match formation rows are missing.");
const mapStart = requireIndex(workflow, "var HOME_FORMATION_SLOT_MAP = {", rowsStart);
const previewStart = requireIndex(workflow, "function renderHomeFormationPreview()", mapStart);
vm.runInContext(
  workflow.slice(rowsStart, previewStart) +
    "\nthis.homeRows = HOME_FORMATION_ROWS;" +
    "this.homeSlotMap = HOME_FORMATION_SLOT_MAP;" +
    "this.resolveHomeTacticalSlot = resolveHomeTacticalSlot;",
  context
);

const matchOrderStart = workflow.lastIndexOf("var TF_MATCH_SLOT_ORDER = {");
assert.notEqual(matchOrderStart, -1, "2D match formation slot order is missing.");
const matchRoleStart = requireIndex(workflow, "function tfMatchRole(", matchOrderStart);
vm.runInContext(workflow.slice(matchOrderStart, matchRoleStart) + "\nthis.matchSlotOrder = TF_MATCH_SLOT_ORDER;", context);

const layoutsStart = tacticsSource.indexOf("const layouts = {");
assert.notEqual(layoutsStart, -1, "Tactical formation layouts are missing.");
const roleListStart = requireIndex(tacticsSource, "const roles = [", layoutsStart);
vm.runInContext(tacticsSource.slice(layoutsStart, roleListStart) + "\nthis.tacticalLayouts = layouts;", context);

for (const formation of Object.keys(context.matchSlotOrder)) {
  const displaySlots = Array.from(context.homeRows[formation].reduce((all, row) => all.concat(row), []));
  const visualToTactical = displaySlots.map((slot) => context.resolveHomeTacticalSlot(formation, slot));
  const engineSlots = Array.from(context.matchSlotOrder[formation]);
  const tacticalSlots = Array.from(context.tacticalLayouts[formation], (entry) => entry[0]);

  assert.equal(displaySlots.length, 11, formation + " must display eleven positions.");
  assert.equal(new Set(displaySlots).size, 11, formation + " has duplicate display positions.");
  assert.equal(new Set(visualToTactical).size, 11, formation + " maps two positions to one tactical slot.");
  assert.deepEqual(visualToTactical.slice().sort(), engineSlots.slice().sort(),
    formation + " Pre-Match positions must map to the 2D engine slot IDs.");
  assert.deepEqual(visualToTactical.slice().sort(), tacticalSlots.slice().sort(),
    formation + " Pre-Match positions must map to the TFTactics layout.");

  const lineup = Object.fromEntries(visualToTactical.map((slot, index) => [slot, "player-" + index]));
  const renderedPlayers = displaySlots.map((slot) => lineup[context.resolveHomeTacticalSlot(formation, slot)]);
  assert.equal(new Set(renderedPlayers).size, 11, formation + " must render eleven distinct starters.");
}

const lockStart = workflow.lastIndexOf("function isCurrentCareerMatchInProgress() {");
assert.notEqual(lockStart, -1, "The current-match roster lock helper is missing.");
const lockEnd = requireIndex(workflow, "function closePlayerProfile()", lockStart);
const lockContext = { engine: { statusText: "Матч идёт" }, engineMatchCounter: 42, matchCounter: 42 };
vm.createContext(lockContext);
vm.runInContext(
  workflow.slice(lockStart, lockEnd) + "\nthis.checkCurrentMatchLock = isCurrentCareerMatchInProgress;",
  lockContext
);
assert.equal(lockContext.checkCurrentMatchLock(), true, "An active match must lock Pre-Match editing.");
lockContext.engine.statusText = "Пауза";
assert.equal(lockContext.checkCurrentMatchLock(), true, "A paused active match must remain locked.");
lockContext.engine.statusText = "Матч завершён";
assert.equal(lockContext.checkCurrentMatchLock(), false, "A finished match must release the lineup lock.");
lockContext.engine.statusText = "Матч идёт";
lockContext.engineMatchCounter = 41;
assert.equal(lockContext.checkCurrentMatchLock(), false, "A previous match must not lock the next fixture.");

assert.ok(workflow.includes("button.disabled = !player || matchLocked;"),
  "Starting XI controls must be disabled while the current match is active.");
assert.ok(workflow.includes("button.disabled = matchLocked;"),
  "Substitute controls must be disabled while the current match is active.");
assert.ok(workflow.includes("if (isCurrentCareerMatchInProgress()) {"),
  "Pre-Match click actions must reject edits after kick-off.");
assert.ok(workflow.includes("var validManagerXI = !!(managerStartingXI && managerStartingXI.length === 11"),
  "The match must validate a complete starting XI before creating the engine.");

console.log("PRE-MATCH LINEUP TEST PASSED: all five formations map 11 unique positions; active-match edits are locked; incomplete XIs are rejected.");
