#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const htmlPath = process.argv[2];
if (!htmlPath) throw new Error("Expected the generated Android index.html path.");
const html = fs.readFileSync(htmlPath, "utf8");

function count(source, value) {
  return source.split(value).length - 1;
}
assert.equal(count(html, 'id="tfLiveStats"'), 1,
  "The generated report must contain one unique statistics container.");

const rendererStart = html.indexOf("function renderPostMatchReport(snapshot)");
const rendererEnd = html.indexOf("function returnToPostMatchPitch()", rendererStart);
assert.ok(rendererStart >= 0 && rendererEnd > rendererStart,
  "The generated report renderer must be present.");
const renderer = html.slice(rendererStart, rendererEnd);
assert.ok(renderer.includes('postMatchStage.querySelector("#tfLiveStats")'),
  "The report must re-resolve its statistics element when rendering.");
assert.ok(renderer.includes('statsEl.setAttribute("data-report-ready", "true")'),
  "The report must expose its successful render state.");

function makeElement(id) {
  const attributes = Object.create(null);
  const el = {
    id: id || "",
    className: "",
    textContent: "",
    innerHTML: "",
    hidden: false,
    disabled: false,
    style: {},
    children: [],
    listeners: Object.create(null),
    classList: {
      add() {},
      remove() {}
    },
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return attributes[name] || null; },
    removeAttribute(name) { delete attributes[name]; },
    addEventListener(name, callback) {
      (this.listeners[name] || (this.listeners[name] = [])).push(callback);
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    querySelectorAll(selector) {
      if (selector === "button[data-tf-postmatch-view]") return [matchTab, playerTab];
      if (selector === "[data-tf-postmatch-pane]") return [matchPane, playerPane];
      return [];
    }
  };
  return el;
}

const statsEl = makeElement("tfLiveStats");
const goalList = makeElement("tfPostMatchGoalList");
const postMatchStage = makeElement("tf-postmatch-stage");
const statsCard = makeElement("tf-postmatch-stats-card");
postMatchStage.querySelector = selector => selector === "#tfLiveStats" ? statsEl :
  (selector === ".tf-postmatch-stats-card" ? statsCard : null);
const matchTab = makeElement("matchTab");
matchTab.getAttribute = name => name === "data-tf-postmatch-view" ? "match" : null;
const playerTab = makeElement("playerTab");
playerTab.getAttribute = name => name === "data-tf-postmatch-view" ? "players" : null;
const matchPane = makeElement("matchPane");
matchPane.getAttribute = name => name === "data-tf-postmatch-pane" ? "match" : null;
const playerPane = makeElement("playerPane");
playerPane.getAttribute = name => name === "data-tf-postmatch-pane" ? "players" : null;

const nodes = {
  tfLiveStats: statsEl,
  tfPostMatchGoalList: goalList,
  tfPostMatchHomeName: makeElement("homeName"),
  tfPostMatchAwayName: makeElement("awayName"),
  tfPostMatchScore: makeElement("score"),
  tfPostMatchResult: makeElement("result"),
  tfPostMatchNextMatch: makeElement("next")
};
const document = {
  getElementById(id) { return nodes[id] || null; },
  createElement(tag) { return makeElement(tag); }
};
const context = {
  document,
  statsEl,
  postMatchStage,
  prematchStage: makeElement("prematch"),
  liveStage: makeElement("live"),
  modal: makeElement("modal"),
  switchHubBtn: null,
  start2DBtn: null,
  hubHeaderClub: makeElement("clubHeader"),
  hubHeaderDate: makeElement("dateHeader"),
  postMatchNextBtn: nodes.tfPostMatchNextMatch,
  navMatch: null,
  currentClub: "Arsenal",
  currentRival: { name: "Brighton & Hove Albion" },
  currentCareerFixture: {
    managedIsHome: false,
    homeName: "Brighton & Hove Albion",
    awayName: "Arsenal",
    date: "2026-10-02",
    leagueName: "Premier League"
  },
  getMatchDisplayOrder() {
    return {
      homeName: "Brighton & Hove Albion",
      awayName: "Arsenal",
      homeSide: "away",
      awaySide: "home"
    };
  },
  formatCareerFixtureDate() { return "02.10.2026"; },
  getNextCareerFixture() { return null; },
  resetPostMatchViewport() {},
  setActiveNav() {},
  playGoalReplay() {},
  requestAnimationFrame() { return 1; }
};
vm.createContext(context);
vm.runInContext(renderer + "\nthis.__renderReport = renderPostMatchReport;", context, {
  filename: "generated-post-match-renderer.js"
});

const snapshot = {
  score: { home: 1, away: 1 },
  statusText: "Матч завершён",
  stats: {
    home: {
      possession: 52, shots: 14, onTarget: 6, offTarget: 8, passes: 350,
      saves: 4, dribblesAttempted: 10, dribblesCompleted: 6, dribblesLost: 4
    },
    away: {
      possession: 48, shots: 12, onTarget: 5, offTarget: 7, passes: 320,
      saves: 4, dribblesAttempted: 8, dribblesCompleted: 5, dribblesLost: 3
    }
  },
  goalReplays: [
    { side: "home", minute: 58, scorer: "Erik Ali" },
    { side: "away", minute: 90, scorer: "Marek Novak" }
  ],
  playerStats: [
    {
      side: "away", number: 9, name: "Brighton Striker", role: "ST", rating: 7.8,
      goals: 1, assists: 0, shots: 4, shotsOnTarget: 2, completedPasses: 18,
      passes: 24, tackles: 1, interceptions: 2, saves: 0,
      dribblesCompleted: 2, dribblesAttempted: 3
    },
    {
      side: "home", number: 10, name: "Arsenal Forward", role: "ST", rating: 7.6,
      goals: 1, assists: 0, shots: 3, shotsOnTarget: 2, completedPasses: 21,
      passes: 27, tackles: 0, interceptions: 1, saves: 0,
      dribblesCompleted: 3, dribblesAttempted: 4
    }
  ]
};
context.__renderReport(snapshot);

assert.equal(statsEl.getAttribute("data-report-ready"), "true",
  "The statistics block must be explicitly marked as rendered.");
assert.ok(statsEl.innerHTML.includes('data-tf-postmatch-view="match"'),
  "The team-match statistics tab must be present.");
assert.ok(statsEl.innerHTML.includes('data-tf-postmatch-view="players"'),
  "The individual-player tab must be present.");
assert.equal(count(statsEl.innerHTML, 'class="tf-postmatch-stat-row"'), 9,
  "All nine team statistics must be rendered.");
assert.ok(statsEl.innerHTML.includes("Brighton &amp; Hove Albion") &&
  statsEl.innerHTML.includes("Arsenal"),
  "The displayed home/away headings must follow the actual fixture order.");
assert.ok(statsEl.innerHTML.includes("Brighton Striker") &&
  statsEl.innerHTML.includes("Arsenal Forward"),
  "Both teams' player cards must be rendered.");
assert.equal(goalList.children.length, 3,
  "The report must show the replay heading and both scored goals.");

const stageRuleStart = html.lastIndexOf("#tf-postmatch-stage:not(.hidden)");
const stageRuleEnd = html.indexOf("}", stageRuleStart);
const stageRule = html.slice(stageRuleStart, stageRuleEnd);
assert.ok(stageRule.includes("overflow-y:auto !important"),
  "The post-match page must scroll when report content exceeds the landscape viewport.");
const cardRuleStart = html.lastIndexOf("#tf-postmatch-stage .tf-postmatch-stats-card");
const cardRuleEnd = html.indexOf("}", cardRuleStart);
const cardRule = html.slice(cardRuleStart, cardRuleEnd);
assert.ok(/min-height:\s*160px\s*!important/.test(html.slice(cardRuleStart, html.indexOf("}", cardRuleStart + 1))) ||
  /min-height:\s*190px\s*!important/.test(cardRule),
  "The statistics card must not collapse to its heading.");
const statsRuleStart = html.lastIndexOf("#tf-postmatch-stage #tfLiveStats");
const statsRuleEnd = html.indexOf("}", statsRuleStart);
const statsRule = html.slice(statsRuleStart, statsRuleEnd);
assert.ok(/min-height:\s*(118|150)px\s*!important/.test(statsRule),
  "The statistics content must have a guaranteed visible scroll area.");
assert.ok(/overflow-y:auto\s*!important/.test(statsRule),
  "The full statistics report must remain scrollable.");

console.log("POST-MATCH REPORT TEST PASSED: both tabs, nine team metrics, both teams' player cards, goal replays and a non-collapsing scroll area.");
