'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const scriptPath = process.argv[2];
if (!scriptPath) throw new Error('Expected the extracted FM match script path.');
const source = fs.readFileSync(scriptPath, 'utf8');
const start = source.indexOf('function getMatchDisplayOrder(');
const end = source.indexOf(String.fromCharCode(10) + '            function formatMatchEventForDisplay(', start);
assert(start >= 0 && end > start, 'Fixture-aware match display helper must exist before the event formatter.');

const declaration = source.slice(start, end).trim();
const getMatchDisplayOrder = vm.runInNewContext('(' + declaration + ')');

const awayFixture = {
  homeName: 'Sunderland',
  awayName: 'Arsenal',
  managedIsHome: false
};
const awayOrder = getMatchDisplayOrder(awayFixture, 'Arsenal', 'Sunderland');
assert.equal(awayOrder.homeName, 'Sunderland');
assert.equal(awayOrder.awayName, 'Arsenal');
assert.equal(awayOrder.homeSide, 'away',
  'When the manager is away, the engine away score/statistics must appear under the real home team.');
assert.equal(awayOrder.awaySide, 'home',
  'When the manager is away, the engine home score/statistics must appear under the real away team.');

const homeFixture = {
  homeName: 'Arsenal',
  awayName: 'Sunderland',
  managedIsHome: true
};
const homeOrder = getMatchDisplayOrder(homeFixture, 'Arsenal', 'Sunderland');
assert.equal(homeOrder.homeName, 'Arsenal');
assert.equal(homeOrder.awayName, 'Sunderland');
assert.equal(homeOrder.homeSide, 'home');
assert.equal(homeOrder.awaySide, 'away');

const fallbackOrder = getMatchDisplayOrder(null, 'Arsenal', 'Chelsea');
assert.equal(fallbackOrder.homeName, 'Arsenal');
assert.equal(fallbackOrder.awayName, 'Chelsea');
assert.equal(fallbackOrder.homeSide, 'home');
assert.equal(fallbackOrder.awaySide, 'away');

const eventStart = source.indexOf('function formatMatchEventForDisplay(');
const eventEnd = source.indexOf(String.fromCharCode(10) + '            function syncHud(', eventStart);
assert(eventStart >= 0 && eventEnd > eventStart, 'Fixture-aware event formatter must exist before syncHud.');
const formatMatchEventForDisplay = vm.runInNewContext(
  '(' + source.slice(eventStart, eventEnd).trim() + ')'
);
const awayGoalEvent = formatMatchEventForDisplay(
  "25' ГОЛ! Away striker (2 : 0)",
  { score: { home: 2, away: 0 } },
  awayOrder,
  awayFixture
);
assert.equal(awayGoalEvent, "25' ГОЛ! Away striker (0 : 2)",
  'Goal event score must follow the real home-away order for an away fixture.');
assert.equal(
  formatMatchEventForDisplay("60' Тактика (ХОЗ): 4-4-2", null, awayOrder, awayFixture),
  "60' Тактика (ГОС): 4-4-2",
  'Internal home/away labels must be translated when the managed club plays away.'
);

console.log('MATCH DISPLAY ORDER TESTS PASSED', JSON.stringify({
  awayFixture: [awayOrder.homeName, awayOrder.awayName],
  homeFixture: [homeOrder.homeName, homeOrder.awayName],
  awayGoalEvent
}));
