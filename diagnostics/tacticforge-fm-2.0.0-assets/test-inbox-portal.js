'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const modulePath = process.argv[2];
if (!modulePath) throw new Error('Expected the inbox module path.');
const source = fs.readFileSync(modulePath, 'utf8');

class FakeElement {
  constructor() {
    this.dataset = {};
    this.className = '';
    this.classList = { toggle() {}, add() {}, remove() {}, contains() { return false; } };
    this.listeners = {};
    this.children = [];
    this.attributes = {};
    this.value = '';
    this.hidden = false;
    this.innerHTML = '';
    this.textContent = '';
    this.id = '';
  }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  insertBefore(child) { this.children.push(child); }
  append(child) { this.children.push(child); }
  appendChild(child) { this.children.push(child); }
  querySelector() { return null; }
  querySelectorAll() { return []; }
  matches() { return false; }
  focus() {}
  setSelectionRange() {}
  click() { (this.listeners.click || []).forEach((fn) => fn({ target: this, preventDefault() {} })); }
  remove() {}
}

const page = new FakeElement();
page.id = 'page-inbox';
const main = new FakeElement();
const nav = new FakeElement();
const navButton = new FakeElement();
navButton.className = 'tf-inbox-nav';
const otherPage = new FakeElement();
otherPage.id = 'page-home';
const navHome = new FakeElement();
navHome.dataset.page = 'home';
const navTransfers = new FakeElement();
navTransfers.dataset.page = 'transfers';
const navButtons = [navHome, navTransfers];
const document = {
  visibilityState: 'hidden',
  hidden: true,
  body: new FakeElement(),
  querySelector(selector) {
    if (selector === '.nav') return nav;
    if (selector === '.layout main') return main;
    if (selector === '#page-inbox') return page;
    if (selector === '.tf-inbox-nav') return navButton;
    if (selector === '.tf-inbox-nav-count') return null;
    if (selector === '.nav button[data-page="transfers"]') return navTransfers;
    return null;
  },
  querySelectorAll(selector) {
    if (selector === '.page') return [otherPage, page];
    if (selector === '.nav button') return navButtons;
    return [];
  },
  createElement() { return new FakeElement(); },
  addEventListener() {}
};
const state = {
  managedClubId: 'club-1',
  date: '2026-07-01',
  players: [{ id: 'player-1', clubId: 'club-1', name: 'Alex Forward', ca: 90 }],
  schedule: {},
  standings: {},
  transferOffers: [],
  transferLog: []
};
const world = { clubs: [{ id: 'club-1', name: 'Test FC' }] };
let saves = 0;
const game = {
  get state() { return state; },
  getWorld() { return world; },
  save() { saves += 1; return true; },
  openPlayerProfile() { return true; }
};
const window = {
  TFGame: game,
  localStorage: { getItem() { return null; } },
  setInterval() { return 1; },
  addEventListener() {},
  confirm() { return true; },
  TFOpenPlayerProfileFromPage() { return true; }
};
const context = vm.createContext({ window, document, console, Date, Math, Map, Set, Intl });
vm.runInContext(source, context, { timeout: 5000 });

const inbox = window.TFInbox;
assert(inbox, 'Inbox must publish the manager communication API.');
assert.equal(inbox.getMessages().length, 4, 'A new career must retain the four initial welcome and briefing messages.');
assert(inbox.getMessages().every((message) => message.category && typeof message.starred === 'boolean' && typeof message.archived === 'boolean'),
  'Every initial message must receive category, important and archive metadata.');
assert(inbox.getMessages().every((message) => message.responseDueDate),
  'Actionable opening messages must receive a response deadline.');

const searchable = inbox.addMessage({
  type: 'player',
  category: 'players',
  sender: 'Alex Forward',
  role: 'Нападающий',
  subject: 'Запрос по игровому времени',
  body: 'Игрок просит обсудить игровую роль.',
  personId: 'player-1',
  options: [{ label: 'Обещать шанс', reply: 'Вернусь к вопросу игрового времени.', effect: { relationship: 3, morale: 4 }, promise: { title: 'Вернуться к обсуждению игровой роли', dueDays: 2, category: 'players', kind: 'player-role-review' } }]
});
assert.equal(inbox.getVisibleMessages('all', 'players', 'игровому времени').some((message) => message.id === searchable.id), true,
  'Search must find message body content within a selected category.');
assert.equal(inbox.getVisibleMessages('all', 'management', '').some((message) => message.id === searchable.id), false,
  'Category selection must exclude unrelated messages.');

assert(inbox.toggleImportant(searchable.id), 'Important flag must be toggleable.');
assert(inbox.getVisibleMessages('important', 'all', '').some((message) => message.id === searchable.id),
  'Important folder must show starred messages.');
assert.equal(inbox.toggleArchive(searchable.id), false,
  'A manager must not archive an actionable message before replying.');
assert(inbox.getVisibleMessages('tasks', 'all', '').some((message) => message.id === searchable.id),
  'An unanswered actionable message must remain in the task folder.');
assert(inbox.reply(searchable.id, 0), 'A manager must be able to reply to a message with an explicit promise.');
assert(inbox.toggleArchive(searchable.id), 'A replied message must be archivable.');
assert.equal(inbox.getVisibleMessages('all', 'all', '').some((message) => message.id === searchable.id), false,
  'Archived messages must be hidden from the normal inbox.');
assert(inbox.getVisibleMessages('archive', 'all', '').some((message) => message.id === searchable.id),
  'Archive folder must retain archived messages.');
assert(inbox.toggleArchive(searchable.id), 'An archived message must be restorable.');
const promise = inbox.getPromises().find((item) => item.sourceMessageId === searchable.id);
assert(promise, 'The reply must create a persisted manager promise.');
assert.equal(promise.dueDate, '2026-07-03', 'Promise due date must be based on the in-game date.');
inbox.processDate('2026-07-03');
const reminder = inbox.getMessages().find((message) => message.promiseId === promise.id && message.isPromiseReminder);
assert(reminder, 'An overdue promise must generate a follow-up message.');
assert.equal(promise.status, 'overdue', 'The promise must be marked overdue until resolved.');
assert(reminder.options.some((option) => option.promiseAction === 'complete'), 'Promise reminder must offer completion.');
assert(inbox.reply(reminder.id, 0), 'The manager must be able to close a promise reminder.');
assert.equal(promise.status, 'completed', 'Confirming completion must close the persisted promise.');
assert.equal(inbox.getPendingReplyMessages().some((message) => message.id === searchable.id), false,
  'A replied message must no longer block the next career day.');

state.transferOffers.push({
  id: 'incoming-test-offer',
  date: '2026-07-04',
  playerId: 'player-1',
  playerName: 'Alex Forward',
  fromClubId: 'club-2',
  fromClub: 'Rival FC',
  toClubId: 'club-1',
  fee: 250000,
  status: 'incoming',
  dealType: 'sale'
});
assert(inbox.syncTransfers(), 'A real incoming transfer offer must create a message.');
assert.equal(inbox.syncTransfers(), false, 'Repeated transfer sync must not create duplicates.');
const transferMessage = inbox.getMessages().find((message) => message.transferOfferId === 'incoming-test-offer');
assert(transferMessage, 'Incoming offer message must keep its transfer offer reference.');
assert.equal(transferMessage.category, 'transfers');
assert.equal(transferMessage.relatedPage, 'transfers');
assert.equal(transferMessage.requiresAction, false, 'Transfer decisions remain in the transfer centre, not in a duplicate inbox workflow.');

state.transferLog.push({
  date: '2026-07-04',
  player: 'Alex Forward',
  playerId: 'player-1',
  from: 'Test FC',
  to: 'Rival FC',
  fromClubId: 'club-1',
  toClubId: 'club-2',
  fee: 400000,
  type: 'Продажа'
});
assert(inbox.syncTransfers(), 'A completed outgoing transfer must create a message.');
assert.equal(inbox.syncTransfers(), false, 'Transfer log cursor must suppress duplicate operation messages.');
assert(inbox.getMessages().some((message) => message.subject.includes('Игрок покинул клуб: Alex Forward')),
  'Completed player departures must appear in the inbox.');

const deadlineMessage = inbox.addMessage({
  type: 'club',
  sender: 'Совет директоров',
  subject: 'Срочный ответ',
  body: 'Проверка срока ответа.',
  responseDays: 1,
  options: [{ label: 'Ответить', reply: 'Принято.', effect: { board: 1 } }]
});
inbox.processDate('2026-07-06');
assert.equal(deadlineMessage.taskStatus, 'overdue', 'Unanswered messages must become overdue after their response deadline.');
assert(inbox.getVisibleMessages('tasks', 'all', '').some((message) => message.id === deadlineMessage.id),
  'Overdue items must remain in the actionable task folder.');
assert(saves > 0, 'Inbox changes must persist through the game save API.');
console.log('MANAGER COMMUNICATION HUB TEST PASSED: search, categories, important/archive, response deadlines, promise follow-ups, transfer offer/departure notices and duplicate suppression.');
