#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const jsPath = process.argv[2];
const cssPath = process.argv[3];
if (!jsPath || !cssPath) throw new Error("Pass the opponent analysis JS and CSS paths.");
const source = fs.readFileSync(jsPath, "utf8");
const styles = fs.readFileSync(cssPath, "utf8");
function extractFunction(name) {
  const match = new RegExp("\\bfunction\\s+" + name + "\\s*\\(").exec(source);
  assert(match, "Missing " + name);
  const open = source.indexOf("{", match.index + match[0].length);
  let depth = 0, quote = null, escaped = false, line = false, block = false;
  for (let i = open; i < source.length; i++) {
    const ch = source[i], next = source[i + 1];
    if (line) { if (ch === "\n") line = false; continue; }
    if (block) { if (ch === "*" && next === "/") { block = false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === "\\") { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") { line = true; i++; continue; }
    if (ch === "/" && next === "*") { block = true; i++; continue; }
    if (ch === "'" || ch === '"' || ch === "\x60") { quote = ch; continue; }
    if (ch === "{") depth++;
    if (ch === "}" && --depth === 0) return source.slice(match.index, i + 1);
  }
  throw new Error("Unclosed " + name);
}
const context = {
  esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, ch =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  }
};
vm.createContext(context);
vm.runInContext(extractFunction("managerHtml") + "\nglobalThis.renderManager=managerHtml;", context);
const manager = {
  name: "Luca Bellini",
  styleName: "Контроль мяча",
  philosophy: "Короткий пас, позиционная атака и управление темпом.",
  formation: "4-3-3",
  mentality: "balanced",
  instructions: {
    shape: { tempo: "medium", passing: "short" },
    defence: { press: "high", line: "high" },
    attack: { counter: "off", overlap: "both" }
  }
};
const html = context.renderManager({state:{managers:{atletico:manager}}},{id:"atletico"});
for (const value of ["Luca Bellini","Контроль мяча","4-3-3","Сбалансированная","Высокий","Короткий пас","Позиционная атака"]) {
  assert(html.includes(value), "Manager card must display " + value);
}
assert(html.includes("tf-opponent-manager"), "Manager card must use its dedicated component style.");
const safe = context.renderManager({state:{managers:{x:{...manager,name:"Coach <script>alert(1)</script>"}}}},{id:"x"});
assert(!safe.includes("<script>"), "Manager-controlled text must be HTML-escaped.");
assert(safe.includes("&lt;script&gt;"), "Escaped manager text must remain readable.");
const missing = context.renderManager({state:{managers:{}}},{id:"missing"});
assert(missing.includes("Профиль пока недоступен"), "Older or incomplete saves must render a safe fallback.");
assert(source.includes("managerHtml(data, opponent) +"),
  "The opponent profile must be visible in the selected club's analysis page.");
assert(source.includes("data.state.managers"),
  "The displayed profile must come from the active career save, not hard-coded sample data.");
assert(!source.includes("не записывает схему, стиль прессинга или тренера каждого соперника"),
  "The outdated scouting disclaimer must be removed now that profiles exist.");
assert(styles.includes(".tf-opponent-manager{") && styles.includes("@media(max-width:620px)"),
  "The manager card must have dedicated responsive styles.");
console.log("OPPONENT MANAGER PROFILE TEST PASSED: live saved manager, philosophy, formation, instructions, safe text and mobile layout.");
