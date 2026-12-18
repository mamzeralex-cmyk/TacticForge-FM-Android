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
  "#tf-fm-rail",
  "#page-home .tf-overview-dashboard",
  "#page-home .tf-overview-match-card",
  "#page-home .tf-world-news-sidebar",
  "#tfTopNextDay",
  "--tf-bg:#0a1118",
  "#172b35",
  "#67c6b0",
  "@media(orientation:landscape) and (max-height:520px)"
].forEach((marker) => {
  assert.ok(styles.includes(marker), "Visual theme is missing marker: " + marker);
});
assert.ok(!styles.includes(".tf-overview-stat-strip"),
  "The redundant top KPI strip must be removed from the visual layer");

const script = source.slice(scriptStart);
assert.ok(!script.includes("function renderOverviewStats(home)"),
  "The redundant overview KPI renderer must be removed");
assert.ok(!script.includes("tfOverviewStats"),
  "No overview KPI strip should be injected");
assert.ok(!script.includes("renderOverviewStats(home);"),
  "The overview updater must not recreate the redundant KPI strip");
assert.ok(script.includes('home.classList.add("tf-overview-page")'),
  "The existing overview navigation state must remain connected");
assert.ok(script.includes('nextEvent.style.pointerEvents = nextFixture && !matchAdvanceInProgress ? "auto" : "none"'),
  "The nearest-match action must remain usable");
assert.ok(script.includes('topNextDay.style.pointerEvents = matchAdvanceInProgress ? "none" : "auto"'),
  "The next-day action must remain usable");

console.log("OVERVIEW THEME TESTS PASSED: redundant KPI strip removed, graphite/teal palette installed, key actions preserved.");
