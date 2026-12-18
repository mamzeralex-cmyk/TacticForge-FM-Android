#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const appPath = process.argv[2];
const htmlPath = process.argv[3];
if (!appPath || !htmlPath) throw new Error("Pass app.js and index.html paths.");
const source = fs.readFileSync(appPath, "utf8");
const html = fs.readFileSync(htmlPath, "utf8");

assert.ok(html.includes('id="tfBackButton"'), "The global back button must exist in the top bar.");
assert.ok(html.includes('aria-label="Назад к предыдущему разделу"'), "The back control must have an accessible label.");
assert.ok(html.includes(".topmeta .tf-back-button[hidden]"), "The back button must support its hidden home state.");
assert.ok(source.includes("window.history.pushState({tfAppNavigation:true,tfPage:name}"), "Main-page navigation must create WebView history entries.");
assert.ok(source.includes("window.addEventListener('popstate'"), "Browser and Android WebView back must restore the previous main page.");
assert.ok(source.includes("window.TFHandleBackNavigation=tfHandleBackNavigation"), "The app must expose its shared back handler.");
assert.ok(source.includes("tfInitBackNavigation();ensureWorldNewsState();"), "Back navigation must initialize before the first full render.");

function extractFunction(src, name) {
  const marker = "function " + name + "(";
  const start = src.indexOf(marker);
  assert.notEqual(start, -1, "Missing " + name);
  const open = src.indexOf("{", start + marker.length);
  let depth = 0, quote = "", escaped = false, regex = false, regexClass = false;
  for (let i = open; i < src.length; i += 1) {
    const ch = src[i], next = src[i + 1];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (regex) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === "[") regexClass = true;
      else if (ch === "]") regexClass = false;
      else if (ch === "/" && !regexClass) regex = false;
      continue;
    }
    if (ch === "/" && next === "/") {
      const end = src.indexOf("\n", i);
      i = end < 0 ? src.length : end;
      continue;
    }
    if (ch === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 1;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === "/" && (i === open + 1 || /[=(:,;!&|?{}]/.test(src.slice(0, i).trim().slice(-1)))) { regex = true; continue; }
    if (ch === "{") depth += 1;
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error("Unclosed function " + name);
}

const names = ["tfActivePageName", "tfSyncBackButton", "tfHandleBackNavigation", "tfInitBackNavigation", "showPage"];
const declarations = names.map(name => extractFunction(source, name)).join("\n") +
  "\nwindow.TFHandleBackNavigation=tfHandleBackNavigation;";

function classList(initial = []) {
  const values = new Set(initial);
  return {
    contains(name) { return values.has(name); },
    add(name) { values.add(name); },
    remove(name) { values.delete(name); },
    toggle(name, force) {
      if (force === undefined) {
        if (values.has(name)) values.delete(name); else values.add(name);
      } else if (force) values.add(name); else values.delete(name);
      return values.has(name);
    }
  };
}
function makeElement(id, active = false) {
  const element = {
    id,
    hidden: false,
    scrollTop: 0,
    dataset: { page: id.replace(/^page-/, "") },
    attributes: {},
    listeners: {},
    classList: classList(active ? ["active"] : []),
    addEventListener(name, callback) { this.listeners[name] = callback; },
    setAttribute(name, value) { this.attributes[name] = value; }
  };
  return element;
}

const pages = ["home", "squad", "table", "finance"].map((name, index) => makeElement("page-" + name, index === 0));
const navButtons = ["home", "squad", "table", "finance"].map(name => makeElement("nav-" + name));
const backButton = makeElement("tfBackButton");
const mainScroll = { scrollTop: 0 };
const byId = Object.fromEntries(pages.map(page => [page.id, page]));
byId.tfBackButton = backButton;

const document = {
  querySelector(selector) {
    if (selector === ".page.active") return pages.find(page => page.classList.contains("active")) || null;
    if (selector === ".layout main") return mainScroll;
    return null;
  },
  querySelectorAll(selector) {
    if (selector === ".page") return pages;
    if (selector === ".nav button") return navButtons;
    return [];
  }
};

const popstateListeners = [];
const entries = [{ state: null, url: "file:///android_asset/index.html" }];
let cursor = 0;
const history = {
  get state() { return entries[cursor].state; },
  get length() { return entries.length; },
  replaceState(state, _title, url) { entries[cursor] = { state, url }; },
  pushState(state, _title, url) {
    entries.splice(cursor + 1);
    entries.push({ state, url });
    cursor += 1;
  },
  back() {
    if (cursor <= 0) return;
    cursor -= 1;
    const event = { state: entries[cursor].state };
    popstateListeners.forEach(listener => listener(event));
  }
};
const window = {
  history,
  location: { href: "file:///android_asset/index.html" },
  scrollTo() {},
  addEventListener(name, callback) {
    if (name === "popstate") popstateListeners.push(callback);
  }
};
const context = {
  window,
  document,
  $: id => byId[id] || null,
  renderClubs() {},
  renderPlayers() {},
  renderTraining() {},
  renderCalendar() {},
  renderTable() {},
  renderTransfers() {},
  renderFinance() {},
  save() {},
  state: { date: "2026-07-01" },
  calendarMonthManuallyChanged: false,
  console,
  String,
  Object
};
vm.createContext(context);
vm.runInContext(declarations, context);

context.tfInitBackNavigation();
assert.equal(history.state.tfPage, "home", "The initial WebView entry must identify the home page.");
assert.equal(backButton.hidden, true, "The back control must be hidden on the home page.");

context.showPage("squad");
context.showPage("table");
assert.equal(history.length, 3, "Each real page change must create exactly one history entry.");
assert.equal(history.state.tfPage, "table");
assert.equal(backButton.hidden, false, "The back control must appear on an inner page.");
assert.equal(pages.find(page => page.classList.contains("active")).id, "page-table");

let prevented = false;
backButton.listeners.click({ preventDefault() { prevented = true; } });
assert.equal(prevented, true, "The back button must prevent accidental form navigation.");
assert.equal(history.state.tfPage, "squad", "The back button must restore the previous page.");
assert.equal(pages.find(page => page.classList.contains("active")).id, "page-squad");
assert.equal(backButton.hidden, false);

history.back(); // Same popstate path used by the native Android WebView back handler.
assert.equal(history.state.tfPage, "home");
assert.equal(pages.find(page => page.classList.contains("active")).id, "page-home");
assert.equal(backButton.hidden, true, "The control must hide again at the home page.");
assert.equal(context.tfHandleBackNavigation(), false, "Back on the home page must be left to Android to exit.");

console.log("BACK NAVIGATION TEST PASSED: visible in-app back button, page history, popstate restoration, Android WebView history path and home-state visibility.");
