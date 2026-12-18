'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function extractFunction(source, name) {
  const match = new RegExp('\\bfunction\\s+' + name + '\\s*\\(').exec(source);
  if (!match) throw new Error('Missing production function: ' + name);
  const open = source.indexOf('{', match.index + match[0].length);
  let depth = 0, quote = null, escaped = false, line = false, block = false;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i], next = source[i + 1];
    if (line) { if (ch === '\n') line = false; continue; }
    if (block) { if (ch === '*' && next === '/') { block = false; i += 1; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { line = true; i += 1; continue; }
    if (ch === '/' && next === '*') { block = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch === '\u0060') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}' && --depth === 0) return source.slice(match.index, i + 1);
  }
  throw new Error('Unclosed production function: ' + name);
}

const appPath = process.argv[2];
if (!appPath) throw new Error('Expected production app.js path.');
const app = fs.readFileSync(appPath, 'utf8');
for (const marker of [
  'function getPendingInboxReplies()',
  'function blockDayAdvanceForPendingMessages()',
  'if(blockDayAdvanceForPendingMessages())return false;',
  'function advanceToDate(targetDate)',
  'function processDay()'
]) assert.ok(app.includes(marker), 'Missing production inbox/day lock: ' + marker);

const declarations = [
  'getPendingInboxReplies',
  'blockDayAdvanceForPendingMessages',
  'advanceToDate',
  'processDay',
  'nextMatch'
].map((name) => extractFunction(app, name)).join('\n');

const state = {
  date: '2026-07-01',
  managedClubId: 'managed',
  tfInbox: [{
    id: 'urgent-board-message',
    requiresAction: true,
    repliedAt: null,
    archived: false,
    priority: 'high',
    date: '2026-07-01',
    responseDueDate: '2026-07-02'
  }]
};
const opened = [];
let saves = 0, renders = 0, simulated = 0;
const context = {
  state,
  window: {
    TFInbox: { openMessage(id) { opened.push(id); return true; } },
    TFAcademy: null,
    TFStaff: null
  },
  document: { querySelector() { return null; } },
  getManagedFixtureOnDate() { return null; },
  getNextManagedFixture() { return { date: '2026-07-05' }; },
  runDate() { simulated += 1; },
  processTraining() { simulated += 1; },
  processWorldDevelopment() { simulated += 1; },
  processPlayerRecovery() { simulated += 1; },
  processTransferMarket() { simulated += 1; },
  save() { saves += 1; },
  renderAll() { renders += 1; },
  addDays(date, count) {
    const next = new Date(date + 'T12:00:00Z');
    next.setUTCDate(next.getUTCDate() + count);
    return next.toISOString().slice(0, 10);
  },
  financeSettleMonth() {},
  seasonReset() {},
  DAY: 86400000,
  Math, Date, String, Number, Object, Array, RegExp
};
vm.createContext(context);
vm.runInContext(declarations, context);

assert.equal(vm.runInContext('processDay()', context), false,
  'The ordinary Next Day action must be blocked by an unanswered message.');
assert.equal(state.date, '2026-07-01', 'The date must not move when an actionable message is pending.');
assert.equal(simulated, 0, 'No training or world simulation may run before the reply.');
assert.equal(opened.at(-1), 'urgent-board-message', 'The blocking message must be opened automatically.');

assert.equal(vm.runInContext('advanceToDate("2026-07-04")', context), false,
  'Batch/calendar advancement must be blocked by an unanswered message.');
assert.equal(state.date, '2026-07-01', 'Batch advancement must not bypass the inbox lock.');
assert.equal(opened.at(-1), 'urgent-board-message', 'Batch lock must direct the manager to the blocking message.');

state.tfInbox[0].archived = true;
assert.equal(vm.runInContext('processDay()', context), false,
  'Archiving must not bypass the day lock.');
assert.equal(state.tfInbox[0].archived, true,
  'The core day guard must not mutate saved message flags.');

state.tfInbox.push({
  id: 'informational-message',
  requiresAction: false,
  repliedAt: null,
  date: '2026-07-01'
});
assert.equal(vm.runInContext('processDay()', context), false,
  'An informational notification must not override an actionable message lock.');

state.tfInbox[0].repliedAt = '2026-07-01';
state.tfInbox[0].archived = false;
assert.equal(vm.runInContext('getPendingInboxReplies().length', context), 0,
  'A replied message must be removed from the blocking set.');
assert.equal(vm.runInContext('processDay()', context), true,
  'The next day must advance after all required replies are sent.');
assert.equal(state.date, '2026-07-02', 'The date should advance exactly one day after the reply.');
assert.ok(simulated > 0, 'Normal daily simulation should resume after the reply.');

state.tfInbox.push({
  id: 'second-unanswered',
  requiresAction: true,
  repliedAt: null,
  date: '2026-07-02',
  responseDueDate: '2026-07-03'
});
assert.equal(vm.runInContext('nextMatch()', context), false,
  'Jump-to-next-match must use the same inbox guard.');
assert.equal(state.date, '2026-07-02', 'Jump-to-match must not skip unanswered inbox messages.');
assert.equal(opened.at(-1), 'second-unanswered', 'Jump-to-match must open the blocking message.');

console.log('INBOX DAY-ADVANCE GUARD TEST PASSED: Next Day, batch calendar advance and jump-to-match are blocked until actionable messages are answered; informational notices do not block.');
