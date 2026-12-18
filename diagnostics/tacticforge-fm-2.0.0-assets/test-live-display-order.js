#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const workflow = [
  fs.readFileSync('scripts/ci/add-tacticforge-start-screen.sh', 'utf8'),
  fs.readFileSync('scripts/ci/prepare-android-project.sh', 'utf8')
].join('\n');
const helperStart = workflow.indexOf('function getMatchDisplayOrder(fixture, managerClubName, opponentClubName)');
assert(helperStart >= 0, 'Fixture-aware display-order helper must exist in the APK integration workflow.');
const helperEnd = workflow.indexOf('function syncHud(snap)', helperStart);
assert(helperEnd > helperStart, 'Display-order helper block must end before syncHud.');

const helperBlock = workflow.slice(helperStart, helperEnd);
const pythonTemplateEnd = helperBlock.indexOf('"""');
assert(pythonTemplateEnd >= 0, 'Fixture-aware helper block must be delimited inside the workflow template.');
const helperSource = helperBlock.slice(0, pythonTemplateEnd).trim();
const context = {};
vm.createContext(context);
vm.runInContext(
  helperSource + '\nthis.getMatchDisplayOrder = getMatchDisplayOrder; this.formatMatchEventForDisplay = formatMatchEventForDisplay;',
  context,
  { filename: 'fixture-aware-live-display.js' }
);

const awayManagedFixture = {
  managedIsHome: false,
  homeName: 'Newcastle United',
  awayName: 'Arsenal'
};
const awayOrder = context.getMatchDisplayOrder(
  awayManagedFixture,
  'Arsenal',
  'Newcastle United'
);
assert.equal(awayOrder.homeSide, 'away',
  'The managed away club must appear first in the manager-oriented HUD.');
assert.equal(awayOrder.awaySide, 'home',
  'The opponent hosting the match must appear second in the manager-oriented HUD.');
assert.equal(awayOrder.homeName, 'Newcastle United',
  'The home fixture name must remain the left-side team label.');
assert.equal(awayOrder.awayName, 'Arsenal',
  'The away fixture name must remain the right-side team label.');

const snapshot = { score: { home: 0, away: 1 } };
const rawGoalEvent = "3' ГОЛ! Artem Reed (0 : 1)";
assert.equal(
  context.formatMatchEventForDisplay(rawGoalEvent, snapshot, awayOrder, awayManagedFixture),
  "3' ГОЛ! Artem Reed (1 : 0)",
  'Goal commentary must use the same displayed order as the scoreboard for an away managed fixture.'
);

const liveEventWithMinute = "38' Тактическая замена: игрок вышел на поле";
assert.equal(
  context.formatMatchEventForDisplay(liveEventWithMinute, { score: { home: 1, away: 0 } }, awayOrder, null),
  liveEventWithMinute,
  'The LIVE commentary must retain the minute prefix even after the duplicate scoreboard clock is removed.'
);

const homeOrder = context.getMatchDisplayOrder({
  managedIsHome: true,
  homeName: 'Arsenal',
  awayName: 'Newcastle United'
}, 'Arsenal', 'Newcastle United');
assert.equal(
  context.formatMatchEventForDisplay("8' ГОЛ! Felix Novak (1 : 0)", { score: { home: 1, away: 0 } }, homeOrder, null),
  "8' ГОЛ! Felix Novak (1 : 0)",
  'Home managed fixture score order must remain unchanged.'
);

assert(workflow.includes('scoreEl.textContent = snap.score[matchOrder.homeSide] + " : " + snap.score[matchOrder.awaySide];'),
  'The live scoreboard must use fixture display order.');
assert(workflow.includes('fx.setTickerText(displayEvent);'),
  'The live HUD must pass its formatted event to the ticker.');
assert(workflow.includes('if (fx && typeof fx.setDisplayOrder === "function") fx.setDisplayOrder(matchOrder);'),
  'The live HUD must synchronize goal-banner side and score with the fixture display order.');
assert(!workflow.includes('<span id=' + '"tfLiveMin"'),
  'A duplicate minute indicator must not appear beside the LIVE score.');
assert(workflow.includes('#tf-live-stage #tfSelectedPlayerInfo:not(.is-selected)'),
  'The default player hint must be hidden until a player is selected.');

console.log('LIVE DISPLAY ORDER TEST PASSED: away/home score mapping, goal commentary order and compact player hint.');
