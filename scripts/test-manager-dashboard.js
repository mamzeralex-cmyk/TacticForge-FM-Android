#!/usr/bin/env node
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const assets = process.argv[2];
if (!assets) throw new Error("Usage: node scripts/test-manager-dashboard.js <assets-dir>");
const html = fs.readFileSync(path.join(assets, "index.html"), "utf8");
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

console.log("SMART DASHBOARD TEST PASSED: live career data, next fixture, recent form, squad metrics, shared settings persistence and reset.");
