#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const appPath = process.argv[2];
const indexPath = process.argv[3];
if (!appPath || !indexPath) throw new Error("Pass the TacticForge app.js and index.html paths.");
const source = fs.readFileSync(appPath, "utf8");
const html = fs.readFileSync(indexPath, "utf8");
assert.ok(html.includes('class="page" id="page-settings"'), "The Settings page must exist as a navigable game page.");
assert.ok(html.includes('<script src="./tf-settings.js"></script>'), "Settings controls must have their controller loaded.");
assert.ok(source.includes("document.addEventListener('click', handlePrimaryNavClick, true)"), "Document-level click delegation must be installed.");
assert.ok(!source.includes("document.querySelectorAll('.nav button').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)))"), "Static one-time button binding must be removed.");
function extractFunction(src, name) {
  const marker = "function " + name + "(";
  const start = src.indexOf(marker);
  assert.notEqual(start, -1, "Missing " + name);
  const open = src.indexOf("{", start + marker.length);
  assert.notEqual(open, -1, "Missing body for " + name);
  let depth = 0, quote = "", escaped = false;
  for (let i = open; i < src.length; i += 1) {
    const ch = src[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === "{") depth += 1;
    if (ch === "}") { depth -= 1; if (depth === 0) return src.slice(start, i + 1); }
  }
  throw new Error("Unclosed function " + name);
}
const routed = [];
const available = new Set(["home", "clubs", "squad", "training", "calendar", "table", "transfers", "finance", "save", "settings"]);
const context = { $: (id) => available.has(id.slice(5)) ? { id } : null, showPage: (name) => routed.push(name) };
vm.createContext(context);
vm.runInContext(extractFunction(source, "handlePrimaryNavClick"), context);
function send(page, options = {}) {
  const button = { dataset: { page }, disabled: !!options.disabled };
  const event = { target: { nodeType: 1, closest: (selector) => { assert.equal(selector, ".nav button[data-page]"); return button; } } };
  return context.handlePrimaryNavClick(event);
}
for (const page of ["training", "calendar", "transfers", "squad", "table", "finance", "save", "clubs", "settings"]) {
  assert.equal(send(page), true, page + " must be routed.");
  assert.equal(routed.pop(), page);
}
for (const page of ["inbox", "manager", "tactics", "opponent", "unknown"]) assert.equal(send(page), false, page + " must stay with its own handler or be ignored.");
assert.equal(send("squad", { disabled: true }), false, "Disabled buttons must be ignored.");
assert.equal(routed.length, 0, "Ignored buttons must not trigger routes.");
console.log("NAVIGATION DELEGATION TEST PASSED: Settings and standard pages route; dedicated modules remain untouched.");
