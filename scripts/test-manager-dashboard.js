#!/usr/bin/env node
"use strict";
// Regression coverage for unified navigation between every game section.

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const assets = process.argv[2];
if (!assets) throw new Error("Usage: node scripts/test-manager-dashboard.js <assets-dir>");
const html = fs.readFileSync(path.join(assets, "index.html"), "utf8");
const appRouter = fs.readFileSync(path.join(assets, "app.js"), "utf8");
assert.ok(appRouter.includes("window.TFNavigateToPage=showPage"), "Shared page navigation function is not exposed");
assert.ok(html.includes('id="page-settings"'), "Settings navigation points to a missing page");
assert.ok(html.includes('id="tfSettingReset"'), "Reset confirmation control is missing");
assert.ok(html.includes('id="tfSettingMotion"'), "Reduced-motion control is missing");
assert.ok(html.includes('id="tfSettingsReset"'), "Settings reset button is missing");
assert.ok(/function showPage\\(name\\)\\{if\\(!document\\.getElementById\\('page-'\\+name\\)\\)return;/.test(appRouter), "Page router must reject unknown destinations without hiding every page");
const match = html.match(/<script id="tf-smart-dashboard-runtime">([\s\S]*?)<\/script>/);
assert.ok(match, "Smart dashboard runtime is missing");

const handlers = {};
const elements = {};
function element(id) {
  return elements[id] || (elements[id] = {
    id,
    checked: false,
    textContent: "",
    innerHTML: "",
    listeners: {},
    addEventListener(name, fn) { this.listeners[name] = fn; },
    querySelectorAll() { return []; }
  });
}
const grid = element("tfDashboardGrid");
const navHome = element("homeNav");
const originalSettings = {
  compact: false,
  showTraining: true,
  confirmTransfers: false,
  confirmReset: true,
  reduceMotion: false,
  calendarView: "year"
};
const stored = JSON.stringify(originalSettings);
const local = { value: stored };
const club = { id: "club-a", name: "North FC", leagueId: "league-a" };
const opponent = { id: "club-b", name: "South FC", leagueId: "league-a" };
const state = {
  date: "2026-07-01",
  managedClubId: "club-a",
  cash: 1250000,
  matchArchive: [],
  schedule: {
    "league-a": [
      { id: "old", date: "2026-06-20", homeId: "club-a", awayId: "club-b", played: true, homeGoals: 2, awayGoals: 1 },
      { id: "next", date: "2026-07-10", homeId: "club-a", awayId: "club-b", played: false }
    ]
  },
  standings: {
    "league-a": {
      "club-a": { pts: 3, gf: 2, ga: 1 },
      "club-b": { pts: 0, gf: 1, ga: 2 }
    }
  },
  players: [
    { clubId: "club-a", age: 25, ca: 80 },
    { clubId: "club-a", age: 27, ca: 90 },
    { clubId: "club-b", age: 24, ca: 70 }
  ]
};
const world = {
  clubs: [club, opponent],
  leagues: [{ id: "league-a", name: "Test League" }]
};
const windowObject = {
  TFSettings: originalSettings,
  TFGame: { state, getWorld: () => world }
};
const documentObject = {
  body: { classList: { toggle() {} } },
  getElementById(id) { return element(id); },
  querySelectorAll(selector) { return selector.indexOf('data-page="home"') >= 0 ? [navHome] : []; },
  querySelector() { return null; }
};
const context = {
  window: windowObject,
  document: documentObject,
  localStorage: {
    getItem() { return local.value; },
    setItem(key, value) { local.value = value; }
  },
  setTimeout(fn) { fn(); },
  console,
  Date,
  JSON,
  Object,
  Array,
  String,
  Math
};
vm.runInNewContext(match[1], context, { filename: "tf-smart-dashboard-runtime.js" });

assert.strictEqual(windowObject.TFSettings, originalSettings, "Settings runtime must reuse the shared preferences object");
assert.ok(grid.innerHTML.includes("South FC"), "Next fixture opponent was not rendered");
assert.ok(grid.innerHTML.includes("Последние результаты"), "Recent form card was not rendered");
assert.ok(grid.innerHTML.includes("North FC") === false, "Dashboard should not duplicate the managed club as opponent");

originalSettings.compact = true;
originalSettings.confirmTransfers = false;
element("tfSettingMotion").checked = true;
element("tfSettingMotion").listeners.change();
const saved = JSON.parse(local.value);
assert.strictEqual(saved.reduceMotion, true, "Reduced motion setting was not persisted");
assert.strictEqual(saved.compact, true, "Existing compact setting was lost");
assert.strictEqual(saved.confirmTransfers, false, "Existing transfer preference was lost");
assert.strictEqual(saved.confirmReset, true, "Reset protection preference was lost");

element("tfSettingsReset").listeners.click();
assert.strictEqual(windowObject.TFSettings, originalSettings, "Reset must preserve the shared settings object");
assert.strictEqual(originalSettings.confirmReset, true, "Reset must restore reset confirmation");
assert.strictEqual(originalSettings.reduceMotion, false, "Reset must restore reduced motion default");
assert.strictEqual(originalSettings.confirmTransfers, true, "Reset must restore transfer confirmation default");


const homeMarkup = html.match(/<section id="tfHomeQuickNav"[\s\S]*?<\/section>/);
assert.ok(homeMarkup, "Redesigned home quick navigation is missing");
for (const page of ["squad", "calendar", "table", "transfers"]) {
  assert.ok(homeMarkup[0].includes('data-tf-home-page="' + page + '"'), "Missing home shortcut: " + page);
}
assert.ok(html.includes('id="tf-home-menu-redesign"'), "Home menu visual redesign stylesheet is missing");
const builtApp = fs.readFileSync(path.join(assets, "app.js"), "utf8");
assert.ok((builtApp.match(/training=wd===1/g) || []).length >= 2, "Calendar and day details must show training only on Mondays");
assert.ok(/function isTraining\(date\)\{var dow=new Date\(date\+"T12:00:00Z"\)\.getUTCDay\(\);return dow===1\}/.test(html), "Annual calendar training markers must match the career simulation schedule");

const homeRuntime = html.match(/<script id="tf-home-menu-runtime">([\s\S]*?)<\/script>/);
assert.ok(homeRuntime, "Home menu navigation runtime is missing");
let shortcutHandler;
let shortcutClicked = false;
const shortcut = {
  getAttribute(name) { return name === "data-tf-home-page" ? "squad" : null; },
  addEventListener(name, fn) { if (name === "click") shortcutHandler = fn; }
};
const targetNav = { click() { shortcutClicked = true; } };
vm.runInNewContext(homeRuntime[1], {
  window: {},
  document: {
    addEventListener() {},
    querySelectorAll() { return [shortcut]; },
    querySelector(selector) {
      return selector === '.nav button[data-page="squad"]' ? targetNav : null;
    }
  }
}, { filename: "tf-home-menu-runtime.js" });
assert.strictEqual(typeof shortcutHandler, "function", "Home shortcut click handler was not attached");
shortcutHandler();
assert.strictEqual(shortcutClicked, true, "Home shortcut did not navigate to the requested section");


const touchRuntime = html.match(/<script id="tf-android-touch-runtime">([\s\S]*?)<\/script>/);
assert.ok(touchRuntime, "Android WebView touch fallback is missing");
const touchListeners = {};
const scheduled = [];
let clickCount = 0;
const touchTarget = {
  disabled: false,
  isConnected: true,
  getAttribute() { return null; },
  closest() { return this; },
  contains() { return false; },
  click() {
    clickCount++;
    (touchListeners.click || []).forEach(fn => fn({ target: this }));
  }
};
const touchDocument = {
  addEventListener(name, fn) {
    (touchListeners[name] || (touchListeners[name] = [])).push(fn);
  }
};
const touchContext = {
  document: touchDocument,
  setTimeout(fn) { scheduled.push(fn); return scheduled.length; },
  clearTimeout() {},
  Math,
  Date
};
vm.runInNewContext(touchRuntime[1], touchContext, { filename: "tf-android-touch-runtime.js" });
const dispatchTouch = (name, event) => (touchListeners[name] || []).forEach(fn => fn(event));
dispatchTouch("touchstart", { target: touchTarget, touches: [{ clientX: 10, clientY: 10 }] });
dispatchTouch("touchend", { target: touchTarget, changedTouches: [{ clientX: 10, clientY: 10 }] });
scheduled.shift()();
assert.strictEqual(clickCount, 1, "Touch without a native click must activate the button once");

clickCount = 0;
dispatchTouch("touchstart", { target: touchTarget, touches: [{ clientX: 10, clientY: 10 }] });
dispatchTouch("touchend", { target: touchTarget, changedTouches: [{ clientX: 10, clientY: 10 }] });
(touchListeners.click || []).forEach(fn => fn({ target: touchTarget }));
scheduled.shift()();
assert.strictEqual(clickCount, 0, "A native click must not be duplicated by the touch fallback");

clickCount = 0;
dispatchTouch("touchstart", { target: touchTarget, touches: [{ clientX: 10, clientY: 10 }] });
dispatchTouch("touchmove", { target: touchTarget, touches: [{ clientX: 40, clientY: 10 }] });
dispatchTouch("touchend", { target: touchTarget, changedTouches: [{ clientX: 40, clientY: 10 }] });
assert.strictEqual(scheduled.length, 0, "Scrolling a page must not activate a button");
assert.strictEqual(clickCount, 0, "A scrolling gesture must not activate a button");

const landscapeCss = fs.readFileSync(path.join(__dirname, "..", "tf-landscape.css"), "utf8");

assert.ok(/#tf-career-match-modal:not\(\.open\)\s*\{[^}]*pointer-events:\s*none\s*!important/s.test(landscapeCss), "Closed match overlay must never intercept taps");
assert.ok(/#tf-career-match-modal\.open\s*\{[^}]*pointer-events:\s*auto\s*!important/s.test(landscapeCss), "Open match overlay must receive taps");
assert.ok(/body button,[\s\S]*?touch-action:\s*manipulation/s.test(landscapeCss), "Game controls must support reliable Android WebView touch input");

console.log("SMART DASHBOARD TEST PASSED: shared page router, dashboard data, home shortcuts and settings persistence.");

assert.ok(landscapeCss.includes("width: calc(100% - 78px) !important;"), "Match panel must account for the 78px desktop navigation rail");
assert.ok(landscapeCss.includes("width: calc(100% - 68px) !important;"), "Match panel must account for the 68px compact landscape navigation rail");
assert.ok(/\.tf-cm-topbar\s*\{[^}]*flex-wrap:\s*wrap/s.test(landscapeCss), "Match top bar must wrap on narrow landscape screens");
assert.ok(/\.tf-cm-actions\s*\{[^}]*flex-wrap:\s*wrap/s.test(landscapeCss), "Match action buttons must wrap instead of clipping");
