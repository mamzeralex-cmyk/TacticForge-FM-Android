'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const [appPath, preparePath] = process.argv.slice(2);
if (!appPath || !preparePath) throw new Error('Expected canonical app.js and prepare-android-project.sh.');
const app = fs.readFileSync(appPath, 'utf8');
const prepare = fs.readFileSync(preparePath, 'utf8');

assert(prepare.includes('TF_PLAYER_PROFILE_FINAL_LAYOUT'),
  'Final FM player profile CSS override must be present.');
const finalLayoutAt = prepare.lastIndexOf('TF_PLAYER_PROFILE_FINAL_LAYOUT');
const legacyLandscapeAt = prepare.lastIndexOf(
  'grid-template-columns: minmax(128px,.72fr) minmax(0,1.35fr) minmax(168px,.92fr)'
);
assert(finalLayoutAt > legacyLandscapeAt,
  'Final profile layout must come after legacy landscape overrides.');
assert(prepare.includes('grid-template-columns:minmax(0,1.55fr) minmax(245px,1fr) !important'),
  'Player identity and club facts must share a usable two-column header.');
assert(prepare.includes('grid-template-columns:minmax(160px,.76fr) minmax(0,2.15fr) minmax(175px,.9fr) !important'),
  'Positions, attributes and radar must be in one landscape row.');
assert(prepare.includes('overflow-wrap:normal !important'),
  'Player names must not wrap vertically one character at a time.');
assert(prepare.includes('tf-player-avatar tf-player-portrait'),
  'Player profile must render a portrait rather than initials.');
assert(app.includes("player.seasonStats={appearances:0,goals:0,assists:0,xG:0,xA:0,averageRating:null}"),
  'Players must have a truthful empty season-stat line.');
console.log('PLAYER PROFILE LAYOUT TEST PASSED: portrait, stable header, attribute columns and radar.');
