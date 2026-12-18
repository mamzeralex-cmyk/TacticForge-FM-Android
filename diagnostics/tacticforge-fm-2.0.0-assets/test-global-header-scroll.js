"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");

const cssPath = process.argv[2] || "diagnostics/tacticforge-fm-2.0.0-assets/styles.css";
const htmlPath = process.argv[3] || "diagnostics/tacticforge-fm-2.0.0-assets/index.html";
const css = fs.readFileSync(cssPath, "utf8");
const html = fs.readFileSync(htmlPath, "utf8");

// The app-level date/season header must remain in normal document flow.
// Only the global app header is changed; internal match/profile toolbars are untouched.
assert.match(
  css,
  /\.app\s*>\s*\.top\s*\{[^}]*position:\s*static\s*!important;[^}]*top:\s*auto\s*!important;[^}]*z-index:\s*auto\s*!important;/s,
  "The global app header must not stick over scrolling page content."
);
assert.match(html, /<header\s+class="top"/, "The global app header must remain present.");
assert.match(html, /id="topDate"/, "Career date must remain visible in the global header.");
assert.match(html, /id="topSeason"/, "Season must remain visible in the global header.");
assert.match(html, /id="tfTopNextDay"/, "Next Day action must remain available.");

console.log("GLOBAL HEADER SCROLL REGRESSION TEST PASSED.");
