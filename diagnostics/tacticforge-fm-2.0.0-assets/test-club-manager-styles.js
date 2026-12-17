#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const appPath = process.argv[2];
const worldPath = process.argv[3];
if (!appPath || !worldPath) throw new Error("Pass app.js and data/world.json.");
const source = fs.readFileSync(appPath, "utf8");
const world = JSON.parse(fs.readFileSync(worldPath, "utf8"));
function extractFunction(name) {
  const hit = new RegExp("\\bfunction\\s+" + name + "\\s*\\(").exec(source);
  assert(hit, "Missing " + name);
  const open = source.indexOf("{", hit.index + hit[0].length);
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
    if (ch === "}" && --depth === 0) return source.slice(hit.index, i + 1);
  }
  throw new Error("Unclosed " + name);
}
const catalogStart = source.indexOf("const CLUB_MANAGER_STYLES = ");
const catalogEnd = source.indexOf(";\nfunction ensureClubManagerData", catalogStart);
assert(catalogStart >= 0 && catalogEnd > catalogStart, "Manager style catalog must be declared before assignment.");
const catalog = source.slice(catalogStart, catalogEnd + 1);
const hashFn = extractFunction("hash");
const ensureFn = extractFunction("ensureClubManagerData");
const context = { W: world };
vm.createContext(context);
vm.runInContext(catalog + "\n" + hashFn + "\n" + ensureFn +
  "\nglobalThis.assignManagers=ensureClubManagerData;globalThis.styles=CLUB_MANAGER_STYLES;", context);
const target = {managers:{}};
context.assignManagers(target);
const ids = world.clubs.map(club => club.id);
assert(ids.length >= 100, "The complete club world must be tested, including continental entrants.");
assert.equal(Object.keys(target.managers).length, ids.length, "Every world club must receive a manager.");
assert(ids.every(id => target.managers[id]), "A club is missing its assigned manager.");
const assigned = ids.map(id => target.managers[id]);
assert(assigned.every(manager => manager.name && manager.styleName && manager.philosophy),
  "Every manager must have a name, style and tactical philosophy.");
assert.equal(new Set(assigned.map(manager => manager.name)).size, ids.length,
  "Generated manager names must be unique across clubs.");
assert.equal(new Set(assigned.map(manager => manager.styleId)).size, context.styles.length,
  "The world must use every defined manager style.");
assert(assigned.every(manager => ["4-3-3","4-2-3-1","3-4-2-1","4-1-4-1"].includes(manager.formation)),
  "AI managers must use supported tactical formations other than 4-4-2.");
assert(assigned.every(manager => manager.instructions && manager.instructions.shape &&
  manager.instructions.defence && manager.instructions.attack),
  "Every manager must have complete tactical instructions.");
const savedNames = Object.fromEntries(ids.map(id => [id, target.managers[id].name]));
context.assignManagers(target);
assert(ids.every(id => target.managers[id].name === savedNames[id]),
  "Manager assignments must remain stable when an existing career is loaded again.");
const chosenClub = world.clubs[0];
target.managers[chosenClub.id] = {id:"manager-custom",name:"Custom Manager",clubId:chosenClub.id,
  styleId:"custom",styleName:"Пользовательская философия",formation:"4-3-3",
  instructions:{shape:{},defence:{},attack:{}}};
context.assignManagers(target);
assert.equal(target.managers[chosenClub.id].name, "Custom Manager",
  "Valid existing manager profiles must not be overwritten.");
console.log("CLUB MANAGER STYLES TEST PASSED: " + ids.length + " clubs, " +
  context.styles.length + " philosophies, no AI 4-4-2 defaults.");
