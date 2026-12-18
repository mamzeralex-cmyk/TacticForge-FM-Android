'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeElement(tagName) {
  return {
    tagName: String(tagName || 'div').toUpperCase(),
    id: '',
    type: '',
    hidden: false,
    textContent: '',
    style: {},
    attributes: Object.create(null),
    children: [],
    parentNode: null,
    listeners: Object.create(null),
    setAttribute(name, value) { this.attributes[name] = String(value); },
    addEventListener(name, callback) { this.listeners[name] = callback; },
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      this.children.push(child);
      child.parentNode = this;
      if (child.id) elements[child.id] = child;
      return child;
    },
    removeChild(child) {
      const index = this.children.indexOf(child);
      if (index >= 0) this.children.splice(index, 1);
      child.parentNode = null;
      if (child.id) delete elements[child.id];
      return child;
    },
    click() {
      if (this.listeners.click) this.listeners.click({ target: this });
    }
  };
}
const elements = Object.create(null);
const stage = makeElement('section');
stage.id = 'tf-live-stage';
elements[stage.id] = stage;
const doc = {
  head: makeElement('head'),
  documentElement: makeElement('html'),
  createElement: makeElement,
  getElementById(id) { return elements[id] || null; }
};
const fakeWindow = { document: doc };
const math = Object.create(Math);
math.random = () => 0.31;
const context = {
  window: fakeWindow,
  document: doc,
  Math: math,
  Date,
  Number,
  String,
  Object,
  Array,
  RegExp,
  isFinite,
  console
};
vm.createContext(context);

const engineSource = fs.readFileSync(
  'tfandroid/app/src/main/assets/js/tacticforge_match_engine.js', 'utf8'
);
const fxSource = fs.readFileSync(
  'tfandroid/app/src/main/assets/js/tacticforge_match_fx.js', 'utf8'
);
vm.runInContext(engineSource, context, { filename: 'tacticforge_match_engine.js' });
vm.runInContext(fxSource, context, { filename: 'tacticforge_match_fx.js' });

const Engine = fakeWindow.TacticForgeMatchEngine.MatchEngine;
const engine = new Engine({ width: 1050, height: 500 });
engine.assignInitialPossession('away');
const expectedFormation = engine.players.map(player => ({
  id: player.id, side: player.side, x: player.x, y: player.y
}));
const originalClock = engine.matchSeconds;

assert.equal(engine.players.length, 22, 'The presentation must include both starting elevens.');
assert.equal(engine.beginMatchIntro({ kickoffSide: 'away' }), true);
assert.equal(engine.statusText, 'Предматчевая презентация');
assert.equal(engine.matchSeconds, originalClock, 'The match clock must not start during the preview.');
assert.equal(engine.ball.ownerId, null, 'The ball must remain unclaimed during the walkout.');
assert.equal(engine.getSnapshot().matchIntro.phase, 'preview');
assert.equal(engine._tfMatchIntro.previewDuration, 2.0);
assert.equal(engine._tfMatchIntro.walkoutDuration, 3.8);
assert.equal(engine._tfMatchIntro.lineupDuration, 1.7);
assert.equal(engine._tfMatchIntro.formationDuration, 2.5);
assert.equal(engine._tfMatchIntro.readyDuration, 2.0);
assert(engine.players.some(player => {
  const original = expectedFormation.find(row => row.id === player.id);
  return original && Math.abs(player.x - original.x) + Math.abs(player.y - original.y) > 10;
}), 'Players must leave their tactical starting positions for the tunnel/lineup sequence.');

const seenPhases = new Set();
let readyFrames = 0;
let frames = 0;
while (engine._tfMatchIntro && frames < 500) {
  seenPhases.add(engine._tfMatchIntro.phase);
  engine.step(0.05);
  assert.equal(engine.matchSeconds, originalClock,
    'The simulation clock must stay frozen until every presentation phase is complete.');
  if (engine._tfMatchIntro && engine._tfMatchIntro.phase === 'ready') {
    readyFrames += 1;
    engine._tfMatchIntro.entries.forEach(entry => {
      assert(Math.abs(entry.player.x - entry.formationX) < 0.01 &&
        Math.abs(entry.player.y - entry.formationY) < 0.01,
        'All players must remain on their exact tactical formation slots during the ready phase.');
    });
  }
  frames += 1;
}
assert(frames < 500, 'The pre-match sequence must complete automatically.');
assert(Math.abs(frames * 0.05 - 12.0) < 0.001,
  'The complete pre-match sequence must last approximately twelve seconds.');
assert.equal(readyFrames, 40,
  'The tactical formation must remain visible for the full two-second ready phase.');
for (const phase of ['preview', 'walkout', 'lineup', 'formation', 'ready']) {
  assert(seenPhases.has(phase), 'Missing pre-match phase: ' + phase);
}
assert.equal(engine._tfMatchIntro, null);
assert.equal(engine.statusText, 'Матч идёт');
assert.equal(engine.lastEvent, 'Стартовый свисток');
assert.equal(engine.score.home, 0);
assert.equal(engine.score.away, 0);
assert.equal(engine.getPlayerById(engine.ball.ownerId).side, 'away',
  'The configured kickoff side must receive possession only after the presentation.');
expectedFormation.forEach(row => {
  const player = engine.getPlayerById(row.id);
  if (player.side === 'away' && player.id === engine.ball.ownerId) return;
  assert(Math.abs(player.x - row.x) < 0.01 && Math.abs(player.y - row.y) < 0.01,
    'Every player must return to the saved tactical formation before kickoff.');
});
engine.step(0.05);
assert(engine.matchSeconds > originalClock,
  'The match clock must begin advancing on the first frame after the whistle.');

// The skip control must end the sequence immediately and restore the correct kickoff.
const skipEngine = new Engine({ width: 1050, height: 500 });
assert.equal(skipEngine.beginMatchIntro({ kickoffSide: 'home' }), true);
skipEngine.canvas = {
  width: 1050,
  height: 500,
  getContext() { return { save() {}, restore() {} }; }
};
const fx = fakeWindow.TacticForgeMatchFX.attach(skipEngine, { showTicker: false });
assert.equal(fx.showMatchIntro({
  homeName: 'Sunderland',
  awayName: 'Arsenal',
  competition: 'Premier League',
  date: '18.12.2026',
  venue: 'Stadium of Light'
}), true);
assert.equal(doc.getElementById('tfMatchIntroHome').textContent, 'Sunderland');
assert.equal(doc.getElementById('tfMatchIntroAway').textContent, 'Arsenal');
assert(doc.getElementById('tfMatchIntroDetails').textContent.includes('Stadium of Light'));
assert.equal(doc.getElementById('tfMatchIntroOverlay').hidden, false);
doc.getElementById('tfMatchIntroSkip').click();
assert.equal(skipEngine._tfMatchIntro, null, 'Skip must finish the presentation.');
assert.equal(skipEngine.matchSeconds, 0, 'Skipping must not consume any match time.');
assert.equal(skipEngine.statusText, 'Матч идёт');
assert.equal(skipEngine.getPlayerById(skipEngine.ball.ownerId).side, 'home');
assert.equal(doc.getElementById('tfMatchIntroOverlay').hidden, true,
  'The broadcast overlay must disappear when the user skips the walkout.');

const oldOverlay = doc.getElementById('tfMatchIntroOverlay');
fx.destroy();
assert.equal(oldOverlay.parentNode, null,
  'Destroying the previous match FX must remove its old intro overlay.');
const nextEngine = new Engine({ width: 1050, height: 500 });
nextEngine.canvas = {
  width: 1050,
  height: 500,
  getContext() { return { save() {}, restore() {} }; }
};
assert.equal(nextEngine.beginMatchIntro({ kickoffSide: 'away' }), true);
const nextFx = fakeWindow.TacticForgeMatchFX.attach(nextEngine, { showTicker: false });
assert.equal(nextFx.showMatchIntro({
  homeName: 'Arsenal',
  awayName: 'Sunderland',
  competition: 'Premier League'
}), true);
assert.equal(stage.children.filter(child => child.id === 'tfMatchIntroOverlay').length, 1,
  'A new match must not inherit duplicate intro overlays from the previous fixture.');
nextFx.destroy();

const integration = fs.readFileSync('scripts/ci/add-tacticforge-start-screen.sh', 'utf8');
const prepareSource = fs.readFileSync('scripts/ci/prepare-android-project.sh', 'utf8');
assert(prepareSource.includes('if (fx && typeof fx.destroy === "function") fx.destroy();'),
  'The next match must destroy the previous broadcast controller before attaching a new one.');
assert(integration.includes('previewDuration: 2.0') && integration.includes('walkoutDuration: 3.8') &&
  integration.includes('lineupDuration: 1.7') && integration.includes('formationDuration: 2.5') &&
  integration.includes('readyDuration: 2.0'),
  'The real match launch must use the ten-second preview and walkout timing.');
assert(integration.includes('engine.beginMatchIntro({'),
  'The actual 2D match launch must start the engine-owned pre-match sequence.');
assert(integration.includes('fx.showMatchIntro({'),
  'The actual match launch must display the broadcast fixture preview.');
assert(integration.includes('ready: "Расстановка команд"'),
  'The live HUD must clearly label the tactical formation hold.');
assert(integration.includes('toggleBtn.disabled = matchIntroActive'),
  'Pause and speed actions must be locked while teams walk out.');
console.log('MATCH INTRO TEST PASSED: broadcast preview, tunnel walkout, team lineup, tactical formation, whistle, frozen clock and skip control.');
