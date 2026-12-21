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

const matchHeaderStart = html.indexOf('<div class="tf-cm-topbar">');
const matchHeaderEnd = html.indexOf('</div>\n\n    <div id="tf-prematch-stage">', matchHeaderStart);
assert.ok(matchHeaderStart >= 0 && matchHeaderEnd > matchHeaderStart,
  "The match top bar must be present in the generated Android UI.");
const matchHeader = html.slice(matchHeaderStart, matchHeaderEnd);
assert.ok(matchHeader.includes('<button id="tfSwitchHubBtn" type="button" title="Открыть тактический центр">Тактика</button>'),
  "The right-side action must be labelled Тактика because it opens the tactical workspace.");
assert.ok(html.includes('#tf-live-stage #tfLiveSidePanel {\n    display:none !important;\n  }') &&
  html.includes('#tf-live-stage #tfLiveControlDrawer {\n    display:none !important;\n  }'),
  "The duplicate left-side tactics dock must be hidden while the right-side top-bar action remains available.");
assert.ok(html.includes('<button id="tfCmToggle" type="button">Пауза</button>'),
  "The left-side clock control must remain labelled Пауза.");
assert.ok(html.includes('class="tf-cm-status tf-sr-only-status"') &&
  html.includes('#tf-live-stage .tf-cm-status.tf-sr-only-status'),
  "The live status must not render as a clipped single letter in the match header.");
assert.ok(!matchHeader.includes('tfCmClose') && !matchHeader.includes('В карьеру'),
  "The career-return button must not be shown in the match top bar.");
assert.ok(matchHeader.includes('id="tfStart2DBtn"'),
  "The start/resume-match action must remain in the match top bar.");
assert.equal(count(html, 'switchHubBtn.textContent = "Тактика";'), 2,
  "Entering or returning to live play must restore the Тактика entry label.");
assert.equal(count(html, 'toggleBtn.textContent = running ? "Пауза" : "Продолжить";'), 1,
  "The separate clock control must remain responsible for pausing and resuming match time.");
assert.ok(html.includes('function openMatchTactics() {') &&
  html.includes('window.TFTactics.openInMatch()') &&
  html.includes('running = false;' + String.fromCharCode(10) + '    stopLoop();'),
  "The Пауза button must stop the match and open the full tactics workspace.");
const pauseClickStart = html.indexOf('if (switchHubBtn) switchHubBtn.addEventListener("click", function () {');
const pauseClickEnd = html.indexOf(String.fromCharCode(10) + "  if (start2DBtn)", pauseClickStart);
assert.ok(pauseClickStart >= 0 && pauseClickEnd > pauseClickStart,
  "The top-bar Пауза action must be present.");
const pauseClickHandler = html.slice(pauseClickStart, pauseClickEnd);
assert.ok(pauseClickHandler.includes('openMatchTactics();') &&
  !pauseClickHandler.includes('showPreMatchHub(false, false);'),
  "The top-bar Пауза action must open tactics directly.");
assert.ok(!html.includes('id="tfOpenHalftimeTactics"'),
  "The separate halftime tactics button must not be present.");
const topbarStart = html.indexOf('<div class="tf-cm-topbar">');
const topbarEnd = html.indexOf('<div id="tf-prematch-stage">', topbarStart);
assert.ok(topbarStart >= 0 && topbarEnd > topbarStart,
  "The fixed match header must be present.");
const topbarMarkup = html.slice(topbarStart, topbarEnd);
const topbarActionsStart = topbarMarkup.indexOf('<div class="tf-cm-actions">');
const topbarActionsEnd = topbarMarkup.indexOf('</div>', topbarActionsStart);
assert.ok(topbarActionsStart >= 0 && topbarActionsEnd > topbarActionsStart &&
  topbarMarkup.slice(topbarActionsStart, topbarActionsEnd).includes('id="tfPostMatchContinue"'),
  "The Continue button must be placed in the top-right fixed match header.");
const postMatchActionsStart = html.indexOf('<div class="tf-postmatch-actions">');
const postMatchActionsEnd = html.indexOf('</div>', postMatchActionsStart);
assert.ok(postMatchActionsStart >= 0 && postMatchActionsEnd > postMatchActionsStart &&
  !html.slice(postMatchActionsStart, postMatchActionsEnd).includes('tfPostMatchContinue'),
  "The Continue button must not remain in the scroll-to-bottom action row.");
assert.ok(html.includes('.tf-cm-actions #tfPostMatchContinue[hidden]') &&
  html.includes('min-width: 112px') && html.includes('white-space: nowrap'),
  "The top-right Continue control must have a compact, stable layout.");
assert.ok(html.includes('postMatchContinueBtn.hidden = false;') &&
  html.includes('postMatchContinueBtn.hidden = true;'),
  "The top-right Continue control must appear only for the full-time report.");
assert.ok(html.includes('function continueToCareerHome() {') &&
  html.includes('window.TFGame.refreshHome()'),
  "Continue must close the match workspace and refresh the career Overview.");
assert.ok(html.includes('postMatchContinueBtn.addEventListener("click", continueToCareerHome)'),
  "The Continue button must be connected to the home-navigation action.");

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
    },
    querySelector(selector) {
      if (selector === '[data-tf-postmatch-pane="match"]') return matchPane;
      if (selector === '[data-tf-postmatch-pane="players"]') return playerPane;
      return null;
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
matchPane.offsetTop = 96;
playerPane.offsetTop = 142;
matchPane.scrollIntoView = options => {
  matchPane.scrollOptions = options;
  postMatchStage.scrollTop = matchPane.offsetTop;
};
playerPane.scrollIntoView = options => {
  playerPane.scrollOptions = options;
  postMatchStage.scrollTop = playerPane.offsetTop;
};

const nodes = {
  tfLiveStats: statsEl,
  tfPostMatchGoalList: goalList,
  tfPostMatchHomeName: makeElement("homeName"),
  tfPostMatchAwayName: makeElement("awayName"),
  tfPostMatchScore: makeElement("score"),
  tfPostMatchResult: makeElement("result"),
  tfPostMatchNextMatch: makeElement("next"),
  tfPostMatchContinue: makeElement("continue")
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
  postMatchContinueBtn: nodes.tfPostMatchContinue,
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
  resetPostMatchViewport() {
    statsEl.scrollTop = 0;
    postMatchStage.scrollTop = 0;
  },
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
      saves: 4, dribblesAttempted: 10, dribblesCompleted: 6, dribblesLost: 4,
      corners: 5, freeKicks: 8, throwIns: 9, penalties: 1, yellowCards: 2, redCards: 0, fouls: 7
    },
    away: {
      possession: 48, shots: 12, onTarget: 5, offTarget: 7, passes: 320,
      saves: 4, dribblesAttempted: 8, dribblesCompleted: 5, dribblesLost: 3,
      corners: 3, freeKicks: 6, throwIns: 8, penalties: 0, yellowCards: 1, redCards: 1, fouls: 5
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
      dribblesCompleted: 2, dribblesAttempted: 3, yellowCards: 1, redCards: 0
    },
    {
      side: "home", number: 10, name: "Arsenal Forward", role: "ST", rating: 7.6,
      goals: 1, assists: 0, shots: 3, shotsOnTarget: 2, completedPasses: 21,
      passes: 27, tackles: 0, interceptions: 1, saves: 0,
      dribblesCompleted: 3, dribblesAttempted: 4, yellowCards: 0, redCards: 0
    }
  ],
  matchEvents: [
    { type: "corner", side: "home", minute: 12, text: "12' Угловой: Arsenal" },
    { type: "freeKick", side: "away", minute: 34, text: "34' Штрафной: Brighton" },
    { type: "yellowCard", side: "away", minute: 58, text: "58' ЖЁЛТАЯ КАРТОЧКА: Brighton Striker" },
    { type: "redCard", side: "away", minute: 76, text: "76' КРАСНАЯ КАРТОЧКА: Brighton Striker" }
  ]
};
context.__renderReport(snapshot);
assert.equal(nodes.tfPostMatchContinue.hidden, false,
  "Rendering the full-time report must reveal Continue in the fixed top header.");
assert.ok(context.hubHeaderClub.textContent.includes("Brighton & Hove Albion 1–1 Arsenal"),
  "The compact match header must identify both teams and the final score.");

postMatchStage.scrollTop = 140;
assert.ok(playerTab.listeners.click && playerTab.listeners.click.length === 1,
  "The individual-player tab must have a working click handler.");
playerTab.listeners.click[0]();
assert.equal(postMatchStage.scrollTop, playerPane.offsetTop,
  "Switching to player statistics must align the first player card beneath the sticky tabs.");
assert.equal(playerPane.scrollOptions && playerPane.scrollOptions.block, "start",
  "The player pane must use block-start alignment.");
assert.equal(playerPane.scrollOptions && playerPane.scrollOptions.behavior, "auto",
  "The player pane must scroll without animation or a nested scroll area.");
assert.equal(matchPane.hidden, true, "The match pane must hide after selecting player statistics.");
assert.equal(playerPane.hidden, false, "The player pane must become visible after selection.");
postMatchStage.scrollTop = 360;
matchTab.listeners.click[0]();
assert.equal(postMatchStage.scrollTop, matchPane.offsetTop,
  "Switching back to match statistics must align the selected pane beneath the sticky tabs.");
assert.equal(matchPane.scrollOptions && matchPane.scrollOptions.block, "start",
  "The match pane must use block-start alignment.");
assert.equal(matchPane.scrollOptions && matchPane.scrollOptions.behavior, "auto",
  "The match pane must use the same non-animated scroll-root navigation.");

assert.equal(statsEl.getAttribute("data-report-ready"), "true",
  "The statistics block must be explicitly marked as rendered.");
assert.ok(statsEl.innerHTML.includes('data-tf-postmatch-view="match"'),
  "The team-match statistics tab must be present.");
assert.ok(statsEl.innerHTML.includes('data-tf-postmatch-view="players"'),
  "The individual-player tab must be present.");
assert.ok(statsEl.innerHTML.includes('data-tf-postmatch-pane="match"') &&
  !statsEl.innerHTML.includes('data-tf-postmatch-pane="match" hidden'),
  "The team-match statistics pane must be visible by default.");
assert.equal(count(statsEl.innerHTML, 'class="tf-postmatch-stat-row"'), 16,
  "All sixteen team statistics, including set pieces and discipline, must be rendered.");
assert.ok(statsEl.innerHTML.includes("Угловые") && statsEl.innerHTML.includes("Штрафные") &&
  statsEl.innerHTML.includes("Ауты") && statsEl.innerHTML.includes("Пенальти") &&
  statsEl.innerHTML.includes("Жёлтые карточки") && statsEl.innerHTML.includes("Красные карточки"),
  "The team report must include every requested set-piece and discipline metric.");
assert.ok(statsEl.innerHTML.includes("tf-postmatch-timeline") &&
  statsEl.innerHTML.includes("ХРОНОЛОГИЯ СОБЫТИЙ") &&
  statsEl.innerHTML.includes("КРАСНАЯ КАРТОЧКА"),
  "The match report must render its structured event timeline.");
assert.equal(count(statsEl.innerHTML, 'class="tf-postmatch-stat-bars"'), 16,
  "All match metrics must retain their team comparison bars.");
assert.ok(statsEl.innerHTML.includes("ЖК / КК"),
  "Individual player cards must show yellow and red card totals.");
assert.ok(statsEl.innerHTML.includes("Brighton &amp; Hove Albion") &&
  statsEl.innerHTML.includes("Arsenal"),
  "The displayed home/away headings must follow the actual fixture order.");
assert.ok(statsEl.innerHTML.includes("Brighton Striker") &&
  statsEl.innerHTML.includes("Arsenal Forward"),
  "Both teams' player cards must be rendered.");
assert.equal(goalList.children.length, 3,
  "The report must show the replay heading and both scored goals.");

const reportCssStart = html.lastIndexOf("/* The report page owns scrolling;");
assert.ok(reportCssStart >= 0, "The final non-collapsing post-match CSS override is missing.");
const reportCssEnd = html.indexOf("</style>", reportCssStart);
const reportCss = html.slice(reportCssStart, reportCssEnd);
assert.ok(reportCss.includes("overflow-y:auto !important"),
  "The post-match page and statistics content must remain scrollable.");
assert.ok(reportCss.includes("min-height:190px !important") &&
  reportCss.includes("min-height:160px !important"),
  "The statistics card must retain a minimum height on regular and short landscape screens.");
assert.ok(reportCss.includes("min-height:150px !important") &&
  reportCss.includes("min-height:118px !important"),
  "The statistics container must never collapse to zero height.");
assert.ok(reportCss.includes("position:sticky !important") &&
  reportCss.includes("bottom:0 !important"),
  "The post-match action buttons must stay reachable.");
const landscapeCssStart = html.indexOf("/* TacticForge landscape readability pass:");
assert.ok(landscapeCssStart >= 0, "The generated landscape CSS override block must be present.");
const landscapeCssEnd = html.indexOf("</style>", landscapeCssStart);
assert.ok(landscapeCssEnd > landscapeCssStart,
  "The generated landscape CSS override block must be closed inside its own stylesheet.");
const landscapeCss = html.slice(landscapeCssStart, landscapeCssEnd);
assert.ok(landscapeCss.includes("#tf-postmatch-stage #tfLiveStats {") &&
  landscapeCss.includes("max-height:none !important") &&
  landscapeCss.includes("overflow:visible !important"),
  "The statistics must use the report page as their only scroll container.");
assert.ok(!renderer.includes("statsEl.scrollTop = 0;"),
  "Post-match tab handlers must not target an obsolete nested scroll container.");
assert.ok(renderer.includes('activePane.scrollIntoView({ block: "start", behavior: "auto" })'),
  "Changing report tabs must align the selected pane beneath the sticky tabs.");
assert.ok(landscapeCss.includes("#tf-postmatch-stage .tf-postmatch-tabs {") &&
  landscapeCss.includes("top:0 !important") &&
  landscapeCss.includes("z-index:20 !important"),
  "The report tabs must remain visible above statistics without clipping their first row.");

const continueStart = html.indexOf("function continueToCareerHome() {");
const continueEnd = html.indexOf("function setMatchSpeed(", continueStart);
assert.ok(continueStart >= 0 && continueEnd > continueStart,
  "The post-match Continue navigation helper must be available.");
const continueSource = html.slice(continueStart, continueEnd);
const homeButton = makeElement("homeButton");
homeButton.clickCount = 0;
homeButton.click = function () { this.clickCount += 1; };
const stateFlags = { running: true, stopped: 0, refreshed: 0, profileClosed: 0, activeNav: null };
const classState = initial => {
  const values = new Set(initial || []);
  return {
    add(name) { values.add(name); },
    remove(...names) { names.forEach(name => values.delete(name)); },
    toggle(name, force) {
      if (force === undefined) { if (values.has(name)) values.delete(name); else values.add(name); }
      else if (force) values.add(name); else values.delete(name);
      return values.has(name);
    },
    contains(name) { return values.has(name); }
  };
};
const continueContext = {
  running: true,
  replayPlaybackActive: true,
  replayReturnToReport: true,
  replayResumeMatch: true,
  stopLoop() { stateFlags.stopped += 1; },
  closePlayerProfile() { stateFlags.profileClosed += 1; },
  setActiveNav(button) { stateFlags.activeNav = button; },
  careerNavGroup: { querySelector(selector) {
    assert.equal(selector, '.nav button[data-page="home"]');
    return homeButton;
  }},
  postMatchStage: { classList: classState() },
  liveStage: { classList: classState() },
  prematchStage: { classList: classState(['hidden']) },
  halftimePanel: { classList: classState() },
  modal: { classList: classState(['open','tf-live-mode','tf-postmatch-mode']) },
  document: {
    querySelector() { return null; },
    getElementById(id) { return id === 'page-home' ? { classList: classState() } : null; },
    querySelectorAll() { return []; }
  },
  window: { TFGame: { refreshHome() { stateFlags.refreshed += 1; } } }
};
vm.createContext(continueContext);
vm.runInContext(continueSource + String.fromCharCode(10) + 'this.__continueToCareerHome = continueToCareerHome;', continueContext);
assert.equal(vm.runInContext("__continueToCareerHome()", continueContext), true,
  "Continue must complete the return to the career home page.");
assert.equal(continueContext.running, false, "Continue must leave match simulation stopped.");
assert.equal(stateFlags.stopped, 1, "Continue must stop the match animation loop.");
assert.equal(stateFlags.profileClosed, 1, "Continue must close any remaining player profile overlay.");
assert.equal(stateFlags.refreshed, 1, "Continue must refresh home-screen career data.");
assert.equal(homeButton.clickCount, 1, "Continue must activate the native Overview navigation button.");
assert.equal(stateFlags.activeNav, homeButton, "The Overview navigation item must be highlighted.");
assert.equal(continueContext.replayPlaybackActive, false, "Continue must clear replay playback state.");
assert.equal(continueContext.replayReturnToReport, false, "Continue must clear replay report-return state.");
assert.equal(continueContext.replayResumeMatch, false, "Continue must clear replay resume state.");
assert.equal(continueContext.modal.classList.contains('open'), false, "Continue must close the match modal.");
assert.equal(continueContext.modal.classList.contains('tf-live-mode'), false, "Continue must clear live-match modal styling.");
assert.equal(continueContext.modal.classList.contains('tf-postmatch-mode'), false, "Continue must clear post-match modal styling.");
assert.equal(continueContext.postMatchStage.classList.contains('hidden'), true, "Continue must hide the match report.");
assert.equal(continueContext.liveStage.classList.contains('hidden'), true, "Continue must hide the 2D pitch.");
assert.equal(continueContext.prematchStage.classList.contains('hidden'), false, "Continue must reset the match modal to its pre-match stage.");

console.log("POST-MATCH REPORT TEST PASSED: team/player tabs, report rendering, replay controls and return-to-home navigation.");
