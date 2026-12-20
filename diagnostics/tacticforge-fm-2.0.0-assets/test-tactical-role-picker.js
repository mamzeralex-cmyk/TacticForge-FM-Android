#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const jsPath = process.argv[2];
const cssPath = process.argv[3];
if (!jsPath || !cssPath) throw new Error("Expected tf-tactics.js and tf-tactics.css paths.");
const source = fs.readFileSync(jsPath, "utf8");
const css = fs.readFileSync(cssPath, "utf8");

function extractFunction(text, name) {
  const marker = "function " + name + "(";
  const start = text.indexOf(marker);
  assert.notEqual(start, -1, "Missing function " + name);
  const open = text.indexOf("{", start + marker.length);
  let depth = 0, quote = "", escaped = false, line = false, block = false;
  for (let i = open; i < text.length; i += 1) {
    const ch = text[i], next = text[i + 1];
    if (line) { if (ch === "\n") line = false; continue; }
    if (block) { if (ch === "*" && next === "/") { block = false; i += 1; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") { line = true; i += 1; continue; }
    if (ch === "/" && next === "*") { block = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth += 1;
    else if (ch === "}" && --depth === 0) return text.slice(start, i + 1);
  }
  throw new Error("Unclosed function " + name);
}

const rolesDecl = source.match(/const roles = \[[\s\S]*?\n  \];/);
const slotsDecl = source.match(/const roleSlots = \{[\s\S]*?\n  \};/);
const defaultsDecl = source.match(/const defaultRoles = \{[\s\S]*?\n  \};/);
assert(rolesDecl, "The canonical tactical role catalogue must exist.");
assert(slotsDecl, "Position-specific role mapping must exist.");
assert(defaultsDecl, "Default tactical roles must exist.");

const helper = extractFunction(source, "getRoleOptionsForSlot");
const context = vm.createContext({});
vm.runInContext(
  rolesDecl[0] + "\n" + slotsDecl[0] + "\n" + defaultsDecl[0] + "\n" +
  helper + "\n" +
  "globalThis.roleOptions = getRoleOptionsForSlot; globalThis.defaultRoles = defaultRoles;",
  context
);
function names(slot) {
  return JSON.parse(JSON.stringify(context.roleOptions(slot).map((item) => item[0])));
}
function assertDefaultsAreValid() {
  const defaults = JSON.parse(JSON.stringify(context.defaultRoles));
  for (const [slot, role] of Object.entries(defaults)) {
    assert(names(slot).includes(role), "Default role " + role + " must be valid for " + slot + ".");
  }
}
assert.deepEqual(names("GK"), ["Goalkeeper", "Sweeper Keeper (Support)"]);
assert(names("CB").includes("Ball-Playing Defender"));
assert(!names("CB").includes("Advanced Playmaker"), "Centre-backs must not be offered playmaker roles.");
assert(names("DM").includes("Anchor"));
assert(!names("DM").includes("Target Forward"), "Defensive midfielders must not be offered striker roles.");
assert(names("LW").includes("Inside Forward"));
assert(names("LW").includes("Winger (Support)"));
assert(!names("LW").includes("Deep-Lying Playmaker"), "Wide forwards must not be offered central-midfield roles.");
assert(names("LCM").includes("Mezzala"));
assert(names("ST").includes("Pressing Forward"));
assert(names("ST").includes("Complete Forward"));
assert(!names("ST").includes("Goalkeeper"));
assert.deepEqual(names("UNKNOWN"), []);
assertDefaultsAreValid();

const picker = extractFunction(source, "openRolePicker");
assert(picker.includes("getRoleOptionsForSlot(slot)"), "The modal must use the position-specific catalogue.");
assert(picker.includes("data-tft-role-value"), "The custom role buttons must expose their values.");
assert(!/<select\b/i.test(picker), "The role modal must not render a native HTML select.");
assert(!picker.includes("roles.map("), "The role modal must not expose the unfiltered catalogue.");
assert(picker.includes("availableRoles.map("), "Only compatible role options should be rendered.");
assert(picker.includes("selectedRole"), "The selected role must be retained until save.");
assert(picker.includes("save()"), "Saving a role must persist it through the career engine.");

assert(css.includes(".tft-role-options{"), "The compact scrollable role list needs its layout styles.");
assert(css.includes(".tft-role-option.selected{"), "The selected role needs a visible selected state.");
assert(!css.includes(".tft-role-field select{"), "The old native-select styling must be removed.");

console.log("TACTICAL ROLE PICKER TEST PASSED: position filtering, saved defaults, custom compact controls, and no Android native select.");
