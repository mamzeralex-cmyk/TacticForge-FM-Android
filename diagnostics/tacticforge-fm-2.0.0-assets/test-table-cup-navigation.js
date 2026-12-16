#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const appPath = process.argv[2];
const htmlPath = process.argv[3];
if (!appPath || !htmlPath) {
  throw new Error("Pass the TacticForge app.js and index.html paths.");
}

const app = fs.readFileSync(appPath, "utf8");
const html = fs.readFileSync(htmlPath, "utf8");

function countMatches(source, expression) {
  return Array.from(source.matchAll(expression)).length;
}

function extractFunction(source, name) {
  const marker = "function " + name + "(";
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, "Missing " + name);
  const open = source.indexOf("{", start + marker.length);
  assert.notEqual(open, -1, "Missing body for " + name);

  let depth = 0;
  let quote = "";
  let escaped = false;
  let lineComment = false;
  let blockComment = false;

  for (let i = open; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];

    if (lineComment) {
      if (ch === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === "*" && next === "/") {
        blockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") {
      lineComment = true;
      i += 1;
      continue;
    }
    if (ch === "/" && next === "*") {
      blockComment = true;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "\`") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth += 1;
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }

  throw new Error("Unclosed function " + name);
}

// The old standalone page and navigation item must never return.
assert.equal(countMatches(html, /id="page-competitions"/g), 0,
  "Cups must not have a standalone page.");
assert.equal(countMatches(html, /data-page="competitions"/g), 0,
  "Cups must not have a standalone sidebar item.");
assert.equal(countMatches(html, /data-page="table"/g), 1,
  "There must be exactly one Table navigation item.");

const tableStart = html.indexOf('<section class="page" id="page-table">');
const transferStart = html.indexOf('<section class="page" id="page-transfers">', tableStart);
assert(tableStart >= 0 && transferStart > tableStart,
  "The combined Table page must exist before the Transfer page.");
const tableMarkup = html.slice(tableStart, transferStart);

assert.equal(countMatches(tableMarkup, /data-table-view="leagues"/g), 1,
  "The League tab must appear exactly once.");
assert.equal(countMatches(tableMarkup, /data-table-view="cups"/g), 1,
  "The Cups tab must appear exactly once.");
assert.equal(countMatches(tableMarkup, /id="tableCupsPanel"/g), 1,
  "The Cups panel must appear exactly once.");
assert.match(tableMarkup, /role="tablist"/,
  "League and Cups buttons must be inside an accessible tablist.");
assert.match(tableMarkup, /data-table-view="leagues"[^>]*aria-selected="true"[^>]*tabindex="0"/,
  "The League tab must be selected and keyboard-focusable by default.");
assert.match(tableMarkup, /data-table-view="cups"[^>]*aria-selected="false"[^>]*tabindex="-1"/,
  "The Cups tab must be unselected and excluded from the initial tab order.");
assert.match(tableMarkup, /id="tableCupsPanel"[^>]*hidden/,
  "The Cups panel must be hidden until selected.");
for (const id of ["competitionSeasonLabel", "competitionGrid", "trophyCabinet"]) {
  assert(tableMarkup.includes('id="' + id + '"'),
    "The Cups panel must preserve " + id + ".");
}
assert.match(html, /\[data-table-panel\]\[hidden\]\{display:none!important\}/,
  "The inactive tab panel must be hidden even if other styles override display.");
assert.equal(countMatches(html, /<style\b/g), countMatches(html, /<\/style>/g),
  "HTML style blocks must be balanced.");

assert(app.includes("document.querySelectorAll('[data-table-view]').forEach(button=>{button.addEventListener('click',()=>setTableView(button.dataset.tableView));button.addEventListener('keydown',handleTableTabKeydown)});"),
  "Both tabs must respond to taps and keyboard input.");
assert(!app.includes("$('page-competitions')"),
  "The main app must not try to render the deleted page.");
const showPage = extractFunction(app, "showPage");
assert(!showPage.includes("competitions"),
  "The old standalone route must be removed from showPage.");
assert(app.includes("if(tableViewMode==='cups')renderCompetitions();"),
  "Selecting Cups must render the original cup and trophy views.");
assert(app.includes("function renderLeagueTable()"),
  "The original standings renderer must remain available.");

// Exercise the production tab-switching functions with a small DOM test double.
function makeButton(mode) {
  return {
    dataset: { tableView: mode },
    attributes: {},
    selected: false,
    tabIndex: mode === "leagues" ? 0 : -1,
    focused: false,
    classList: {
      toggle(name, active) {
        if (name === "active") this.owner.selected = active;
      },
      owner: null
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    },
    focus() {
      this.focused = true;
    }
  };
}

const buttons = [makeButton("leagues"), makeButton("cups")];
buttons.forEach((button) => { button.classList.owner = button; });
const panels = [
  { dataset: { tablePanel: "leagues" }, hidden: false },
  { dataset: { tablePanel: "cups" }, hidden: true }
];

let cupRenders = 0;
let leagueRenders = 0;
const context = {
  document: {
    querySelectorAll(selector) {
      if (selector === "[data-table-view]") return buttons;
      if (selector === "[data-table-panel]") return panels;
      throw new Error("Unexpected selector: " + selector);
    }
  },
  renderCompetitions() { cupRenders += 1; },
  renderLeagueTable() { leagueRenders += 1; }
};

vm.createContext(context);
const declarations = "let tableViewMode = 'leagues';\n" +
  extractFunction(app, "setTableView") + "\n" +
  extractFunction(app, "handleTableTabKeydown") + "\n" +
  extractFunction(app, "renderTable") + "\n" +
  "globalThis.getTableView = function(){ return tableViewMode; };";
vm.runInContext(declarations, context);

assert.equal(context.getTableView(), "leagues");
context.setTableView("cups");
assert.equal(context.getTableView(), "cups");
assert.equal(buttons[0].attributes["aria-selected"], "false");
assert.equal(buttons[1].attributes["aria-selected"], "true");
assert.equal(buttons[0].tabIndex, -1);
assert.equal(buttons[1].tabIndex, 0);
assert.equal(buttons[0].selected, false);
assert.equal(buttons[1].selected, true);
assert.equal(panels[0].hidden, true);
assert.equal(panels[1].hidden, false);
assert.equal(cupRenders, 1);
assert.equal(leagueRenders, 0);

context.setTableView("leagues");
assert.equal(context.getTableView(), "leagues");
assert.equal(panels[0].hidden, false);
assert.equal(panels[1].hidden, true);
assert.equal(cupRenders, 1);
assert.equal(leagueRenders, 1);

// Keyboard navigation must wrap left/right and support Home/End.
function keydown(button, key) {
  let prevented = false;
  const result = context.handleTableTabKeydown({
    key,
    target: { closest(selector) {
      assert.equal(selector, "[data-table-view]");
      return button;
    } },
    preventDefault() { prevented = true; }
  });
  return { result, prevented };
}

let keyboard = keydown(buttons[0], "ArrowRight");
assert.deepEqual(keyboard, { result: true, prevented: true });
assert.equal(context.getTableView(), "cups");
assert.equal(buttons[1].focused, true);

buttons[0].focused = false;
keyboard = keydown(buttons[1], "ArrowRight");
assert.deepEqual(keyboard, { result: true, prevented: true });
assert.equal(context.getTableView(), "leagues",
  "ArrowRight from the last tab must wrap to the first tab.");
assert.equal(buttons[0].focused, true);

keyboard = keydown(buttons[0], "End");
assert.deepEqual(keyboard, { result: true, prevented: true });
assert.equal(context.getTableView(), "cups");

keyboard = keydown(buttons[1], "Home");
assert.deepEqual(keyboard, { result: true, prevented: true });
assert.equal(context.getTableView(), "leagues");

keyboard = keydown(buttons[0], "Enter");
assert.deepEqual(keyboard, { result: false, prevented: false },
  "Unrelated keys must not be intercepted.");

assert.equal(typeof context.renderTable, "function");
context.renderTable();
assert.equal(context.getTableView(), "leagues");

console.log("TABLE/CUPS NAVIGATION TEST PASSED: single sidebar entry, nested panels, tab state, rendering, and keyboard navigation.");
