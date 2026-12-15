"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "../../..");
const workflow = fs.readFileSync(path.join(root, "scripts/ci/prepare-android-project.sh"), "utf8");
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

const defaultsStart = requireIndex(tacticsSource, "const defaultRoles = {", roleListStart);
const ensureTacticsStart = requireIndex(tacticsSource, "function ensureTactics() {", defaultsStart);
vm.runInContext(
  tacticsSource.slice(defaultsStart, ensureTacticsStart) +
    "\nthis.autoAssignLineup = autoAssign;" +
    "\nthis.defaultRolesForTest = defaultRoles;" +
    "\nthis.lineupPositionList = positionList;" +
    "\nthis.lineupCompatibility = compatibility;",
  context
);

const selectionRoster = [
  { id: "gk", primaryPosition: "GK", positions: ["GK"], group: "GK", ca: 70 },
  { id: "lb", primaryPosition: "LB", positions: ["LB", "LWB"], group: "DF", ca: 73 },
  { id: "cb-one", primaryPosition: "CB", positions: ["CB"], group: "DF", ca: 75 },
  { id: "cb-two", primaryPosition: "CB", positions: ["CB"], group: "DF", ca: 74 },
  { id: "rb", primaryPosition: "RB", positions: ["RB", "RWB"], group: "DF", ca: 72 },
  { id: "dm", primaryPosition: "DM", positions: ["DM", "CM"], group: "MF", ca: 76 },
  { id: "cm-one", primaryPosition: "CM", positions: ["CM", "AM"], group: "MF", ca: 78 },
  { id: "cm-two", primaryPosition: "CM", positions: ["CM"], group: "MF", ca: 77 },
  { id: "lw", primaryPosition: "lw", positions: ["lw", "am"], group: "FW", ca: 80 },
  { id: "rw", primaryPosition: "RW", positions: ["RW"], group: "FW", ca: 79 },
  { id: "st", primaryPosition: "ST", positions: ["ST", "CF"], group: "FW", ca: 81 },
  { id: "elite-cm", primaryPosition: "cm", positions: ["cm", "am"], group: "MF", ca: 195 }
];
const recommendedTactics = {
  formation: "4-3-3",
  lineup: {},
  roles: {},
  captain: { captainId: "", viceCaptainId: "" },
  setPieces: { penaltyTaker: "", freeKickTaker: "", cornerTaker: "" }
};
context.autoAssignLineup(recommendedTactics, selectionRoster);
const selectedBySlot = Object.fromEntries(selectionRoster.map((player) => [player.id, player]));
const selectedPlayer = (slot) => selectedBySlot[recommendedTactics.lineup[slot]];
const selectedIds = Object.values(recommendedTactics.lineup);
assert.equal(selectedIds.length, 11, "Position-aware auto-pick must fill all eleven slots.");
assert.equal(new Set(selectedIds).size, 11, "Position-aware auto-pick must not duplicate players.");
assert.equal(selectedPlayer("GK").id, "gk", "The goalkeeper must be assigned to GK.");
assert.equal(selectedPlayer("LB").id, "lb", "A natural left-back must not lose LB to a high-CA midfielder.");
assert.equal(selectedPlayer("RB").id, "rb", "A natural right-back must be preferred at RB.");
assert.deepEqual(
  [selectedPlayer("LCB").id, selectedPlayer("RCB").id].sort(),
  ["cb-one", "cb-two"],
  "Both centre-back slots must use the available natural centre-backs."
);
assert.equal(selectedPlayer("DM").id, "dm", "The natural defensive midfielder must be assigned to DM.");
assert.ok(
  [selectedPlayer("LCM").id, selectedPlayer("RCM").id].includes("elite-cm"),
  "The elite central midfielder must be used in a central-midfield slot, not at full-back."
);
assert.equal(selectedPlayer("LW").id, "lw", "Lowercase player-position data must normalize correctly.");
assert.equal(selectedPlayer("RW").id, "rw", "The right winger must be assigned to RW.");
assert.equal(selectedPlayer("ST").id, "st", "The striker must be assigned to ST.");
assert.ok(tacticsSource.includes('data-tft-action="auto-lineup"'), "The tactical centre must expose an explicit auto-pick button.");
assert.ok(tacticsSource.includes("else if (name === 'auto-lineup') autoAssignStartingXI();"),
  "The auto-pick button must invoke the lineup recommender.");
assert.ok(tacticsSource.includes("if (incomplete || duplicates) autoAssign(tactics, roster);"),
  "A valid saved or manually edited lineup must not be silently overwritten.");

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

assert.ok(workflow.includes("button.disabled = !player;"),
  "A valid starter must remain selectable for an in-match substitution.");
assert.ok(workflow.includes("button.disabled = false;"),
  "Bench players must remain selectable while the match is live.");
assert.ok(workflow.includes("function substituteCareerMatchPlayer(slot, playerId)"),
  "The Pre-Match Hub must route live substitutions into the active match engine.");
assert.ok(workflow.includes('engine.substitutePlayer("home", outgoingEnginePlayer.id, incomingMatchPlayer)'),
  "A live substitution must replace the player in the actual 2D match engine.");
assert.ok(workflow.includes("window.TFTactics.setStartingPlayer(slot, previousPlayerId);"),
  "A failed engine substitution must roll back the saved lineup change.");
assert.ok(workflow.includes("var selectedPreMatchBenchId = \"\";"),
  "The selected reserve must be remembered when the reserve is tapped first.");
assert.ok(workflow.includes("selectedPreMatchBenchId === String(player.id) ? \" is-selected\" : \"\""),
  "The selected reserve must remain visibly highlighted after re-render.");
assert.ok(workflow.includes("if (selectedPreMatchBenchId) {") &&
  workflow.includes("performPreMatchSubstitution(slot, selectedPreMatchBenchId, matchLocked)"),
  "Selecting the starter after the reserve must complete the substitution immediately.");
assert.ok(workflow.includes("selectedPreMatchSlot = selectedPreMatchSlot === slot ? \"\" : slot;") &&
  workflow.includes("performPreMatchSubstitution(selectedPreMatchSlot, playerId, matchLocked)"),
  "The reverse order, starter first then reserve, must also complete the substitution.");
assert.ok(workflow.includes("Выбран запасной ") &&
  workflow.includes("Выбери игрока основы и запасного в любом порядке"),
  "The interface must explain the two-order substitution flow.");
assert.ok(workflow.includes("if (selForm) selForm.disabled = false;") &&
  workflow.includes("if (selMent) selMent.disabled = false;"),
  "Formation and mentality controls must remain editable during the live match.");
assert.ok(workflow.includes('engine.setTeamTactic("home", { formation: selForm.value });') &&
  workflow.includes('engine.setTeamTactic("home", { mentality: selMent.value });'),
  "Pre-Match tactical selectors must update the running match engine.");
assert.ok(!workflow.includes('<span id=' + '"tfLiveMin"'),
  "The LIVE scoreboard must not show a second match clock.");
assert.ok(workflow.includes("var validManagerXI = !!(managerStartingXI && managerStartingXI.length === 11"),
  "The match must validate a complete starting XI before creating the engine.");

const liveFormationState = {
  formation: "4-3-3",
  lineup: Object.fromEntries(context.tacticalLayouts["4-3-3"].map((entry, index) =>
    [entry[0], "live-player-" + index])),
  roles: Object.fromEntries(context.tacticalLayouts["4-3-3"].map((entry, index) =>
    [entry[0], "custom-role-" + index])),
  positions: Object.fromEntries(context.tacticalLayouts["4-3-3"].map((entry, index) =>
    [entry[0], { x: 10 + index, y: 20 + index }]))
};
const originalLivePlayerIds = Object.values(liveFormationState.lineup).slice().sort();
let autoAssignDuringLiveChange = 0;
const liveSyncContext = {
  layouts: context.tacticalLayouts,
  defaultRoles: context.defaultRolesForTest,
  clone: (value) => JSON.parse(JSON.stringify(value)),
  ensureTactics: () => liveFormationState,
  autoAssign: () => { autoAssignDuringLiveChange += 1; },
  squad: () => selectionRoster,
  save: () => true,
  page: null,
  dirty: false
};
vm.createContext(liveSyncContext);
const syncStart = requireIndex(tacticsSource, "function matchTacticsFromEngine(");
const syncEnd = requireIndex(tacticsSource, "\n  try {", syncStart);
vm.runInContext(
  tacticsSource.slice(syncStart, syncEnd) + "\nthis.syncLiveTactics = matchTacticsFromEngine;",
  liveSyncContext
);
liveSyncContext.syncLiveTactics("4-2-3-1", "attacking");
assert.equal(liveFormationState.formation, "4-2-3-1",
  "A live formation change must update the stored tactical formation.");
assert.deepEqual(Object.values(liveFormationState.lineup).slice().sort(), originalLivePlayerIds,
  "Changing formation during a match must preserve all eleven current players.");
assert.equal(new Set(Object.values(liveFormationState.lineup)).size, 11,
  "A live formation change must never duplicate a starter.");
assert.equal(liveFormationState.roles["DM1"], "custom-role-5",
  "Existing role assignments must follow their player into the corresponding new slot.");
assert.deepEqual(liveFormationState.positions["DM1"], { x: 15, y: 25 },
  "Saved player positioning must remain attached to its player when the shape changes.");
assert.equal(liveFormationState.mentality, "attacking",
  "A live mentality change must update the tactical plan.");
assert.equal(autoAssignDuringLiveChange, 0,
  "A valid live starting XI must not be silently replaced by automatic squad selection.");

console.log("PRE-MATCH / LIVE LINEUP TEST PASSED: formation mapping, in-match substitutions, tactical changes and XI preservation.");
