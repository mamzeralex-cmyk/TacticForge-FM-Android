'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function extractFunction(source, name) {
  const match = new RegExp('\\bfunction\\s+' + name + '\\s*\\(').exec(source);
  if (!match) throw new Error('Missing production function: ' + name);
  const open = source.indexOf('{', match.index + match[0].length);
  if (open < 0) throw new Error('Missing function body: ' + name);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i];
    const next = source[i + 1];
    if (lineComment) { if (ch === '\n') lineComment = false; continue; }
    if (blockComment) { if (ch === '*' && next === '/') { blockComment = false; i += 1; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { lineComment = true; i += 1; continue; }
    if (ch === '/' && next === '*') { blockComment = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch === '\u0060') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(match.index, i + 1);
    }
  }
  throw new Error('Unclosed function body: ' + name);
}

const appPath = process.argv[2];
const htmlPath = process.argv[3];
const profilePath = process.argv[4];
if (!appPath || !htmlPath || !profilePath) throw new Error('Expected app.js, index.html and manager profile paths.');

const app = fs.readFileSync(appPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const profile = fs.readFileSync(profilePath, 'utf8');

for (const marker of [
  'function getManagedFixtureOnDate(date)',
  'function getNextManagedFixture(fromDate)',
  'function advanceToDate(targetDate)',
  'if(match.homeId===managedId||match.awayId===managedId)continue;',
  'const blockedFixture=getManagedFixtureOnDate(state.date);',
  'advanceToDate:advanceToDate'
]) assert.ok(app.includes(marker), 'Missing game-engine guard: ' + marker);
assert.ok(html.includes('handleManagedMatchdayNextDay'), 'Next Day UI interception is missing.');
assert.ok(html.includes('showPreMatchHub(false, false)'), 'Matchday click does not open the pre-match hub.');
assert.ok(profile.includes('Отпуск остановлен: сегодня матч вашей команды.'), 'Vacation does not stop with a clear matchday message.');

const names = [
  'getManagedFixtureOnDate', 'getNextManagedFixture', 'scoreMatch', 'hash',
  'runDate', 'advanceToDate', 'processDay', 'nextMatch'
];
const declarations = names.map((name) => extractFunction(app, name)).join('\n');

const managed = {
  id: 'manager-fixture', leagueId: 'league-a', date: '2026-09-09',
  homeId: 'manager', awayId: 'rival', played: false,
  homeGoals: null, awayGoals: null
};
const neutral = {
  id: 'neutral-fixture', leagueId: 'league-a', date: '2026-09-09',
  homeId: 'other-a', awayId: 'other-b', played: false,
  homeGoals: null, awayGoals: null
};
const blankStats = () => ({ played: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 });
const state = {
  date: '2026-09-08',
  managedClubId: 'manager',
  schedule: { 'league-a': [managed, neutral] },
  standings: { 'league-a': {
    manager: blankStats(), rival: blankStats(),
    'other-a': blankStats(), 'other-b': blankStats()
  }},
  week: 10
};
const trainingDates = [];
const news = [];
let saves = 0;
let renders = 0;
const context = {
  state,
  W: { leagues: [{ id: 'league-a' }] },
  DAY: 86400000,
  clubById: new Map([
    ['manager', { id: 'manager', strength: 70 }],
    ['rival', { id: 'rival', strength: 66 }],
    ['other-a', { id: 'other-a', strength: 61 }],
    ['other-b', { id: 'other-b', strength: 58 }]
  ]),
  clamp: (n, low, high) => Math.max(low, Math.min(high, n)),
  rand: (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); },
  addDays: (date, n) => new Date(new Date(date + 'T12:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10),
  processTraining: (date) => trainingDates.push(date),
  financeSettleMonth: () => {},
  seasonReset: () => {},
  save: () => { saves += 1; },
  renderAll: () => { renders += 1; },
  worldNewsAdd: (item) => news.push(item),
  worldNewsBuildMatchday: (date, leagueId, matches) => ({ id: date + '-' + leagueId, matches: matches.map((match) => match.id) }),
  Object, String, Number, Math, Date, Array, RegExp
};
vm.createContext(context);
vm.runInContext(declarations, context);

context.managed = managed;
const result = vm.runInContext('scoreMatch(managed)', context);
assert.equal(result, false, 'Direct automatic scoring must reject the manager fixture.');
assert.equal(managed.played, false, 'The manager fixture was incorrectly scored directly.');

vm.runInContext('runDate("2026-09-09")', context);
assert.equal(managed.played, false, 'runDate auto-played the manager fixture.');
assert.equal(neutral.played, true, 'Other clubs should continue to be simulated.');
assert.equal(JSON.stringify(news[0].matches), JSON.stringify(['neutral-fixture']), 'Matchday news must exclude the manager fixture.');

// A manual day advance on the manager matchday must be a hard stop.
neutral.played = false;
neutral.homeGoals = null;
neutral.awayGoals = null;
state.date = '2026-09-09';
const trainingBeforeBlock = trainingDates.length;
const blocked = vm.runInContext('processDay()', context);
assert.equal(blocked, false, 'processDay must report a blocked manager matchday.');
assert.equal(state.date, '2026-09-09', 'The calendar moved past the manager matchday.');
assert.equal(managed.played, false, 'The manager fixture was played during the blocked day.');
assert.equal(neutral.played, false, 'Other fixtures should remain queued until the user finishes this match.');
assert.equal(trainingDates.length, trainingBeforeBlock, 'Training must not be processed before the matchday is completed.');

// Batch advancement to a date beyond the fixture must stop exactly on the matchday.
state.date = '2026-09-08';
const advancedToBoundary = vm.runInContext('advanceToDate("2026-09-12")', context);
assert.equal(advancedToBoundary, false, 'Batch advancement must report that the requested date was not reached.');
assert.equal(state.date, "2026-09-09", "Batch advancement passed the user's fixture.");
assert.equal(managed.played, false, 'Batch advancement auto-played the user's fixture.');
assert.equal(neutral.played, false, 'Batch advancement processed same-day matches before the user match.');

// Simulate the user completing the match. The rest of the matchday can now be processed.
managed.homeGoals = 2;
managed.awayGoals = 1;
managed.played = true;
const userResult = [managed.homeGoals, managed.awayGoals].join(':');
const advancedOneDay = vm.runInContext('processDay()', context);
assert.equal(advancedOneDay, true, 'The calendar should advance after the user fixture is completed.');
assert.equal(state.date, '2026-09-10', 'The calendar did not resume after the user fixture.');
assert.equal([managed.homeGoals, managed.awayGoals].join(':'), userResult, "The user's match result was overwritten.");
assert.equal(neutral.played, true, 'Other games on the same matchday were not simulated after completion.');

const advancedAfterMatch = vm.runInContext('advanceToDate("2026-09-12")', context);
assert.equal(advancedAfterMatch, true, 'Batch advancement should resume after the managed fixture is played.');
assert.equal(state.date, '2026-09-12', 'The calendar did not continue after match completion.');

console.log('MANAGED MATCH PROTECTION TEST PASSED: own fixtures cannot be auto-scored or skipped; other fixtures resume after the user match.');
