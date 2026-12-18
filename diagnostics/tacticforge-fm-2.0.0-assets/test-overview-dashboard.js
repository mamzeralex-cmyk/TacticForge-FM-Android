"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const scriptPath = process.argv[2] || "scripts/ci/prepare-android-project.sh";
const source = fs.readFileSync(scriptPath, "utf8");

const styleStart = source.indexOf('<style id="tf-career-match-style">');
const styleEnd = source.indexOf("</style>", styleStart);
const scriptStart = source.indexOf('<script id="tf-career-match-script">');

assert.ok(styleStart >= 0, "Career match style block must exist");
assert.ok(styleEnd > styleStart, "Career match style block must close");
assert.ok(scriptStart > styleEnd, "Career match script must follow its style block");

const styles = source.slice(styleStart, styleEnd);
[
  ".tf-overview-stat-strip",
  ".tf-overview-stat-card",
  "grid-template-columns:repeat(4,minmax(0,1fr))",
  "@media(orientation:landscape) and (max-height:520px)",
  "@media(max-width:680px)"
].forEach((marker) => {
  assert.ok(styles.includes(marker), "Overview refresh is missing CSS marker: " + marker);
});

const script = source.slice(scriptStart);
[
  'id="tfOverviewPosition"',
  'id="tfOverviewPoints"',
  'id="tfOverviewRecord"',
  'id="tfOverviewGoals"'
].forEach((marker) => {
  assert.ok(script.includes(marker), "Overview renderer is missing metric element: " + marker);
});
assert.equal((script.match(/function renderOverviewStats\(home\)/g) || []).length, 1,
  "Overview statistics renderer must be defined exactly once");
assert.ok(script.includes('strip.setAttribute("aria-label", "Показатели сезона")'),
  "Overview statistics must have an accessible label");
assert.ok(script.includes("api.sortedTable(club.leagueId)"),
  "Overview statistics must read the managed club's real league table");
assert.ok(script.includes('renderOverviewStats(home);'),
  "Overview statistics must be reconciled by the existing home overview updater");
assert.ok(script.includes('update("tfOverviewGoals", goalsFor + ":" + goalsAgainst)'),
  "Overview goals must show the live goals for and against values");
assert.ok(script.includes('update("tfOverviewRecord", wins + "–" + draws + "–" + losses)'),
  "Overview record must show wins, draws and losses");

console.log("OVERVIEW DASHBOARD TESTS PASSED: responsive KPI strip and live league-table metrics.");
