'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeContext() {
  const calls = { fillRect: 0, strokeRect: 0, stroke: 0, fillText: 0, textValues: [] };
  return {
    calls,
    clearRect() {},
    fillRect() { calls.fillRect += 1; },
    strokeRect() { calls.strokeRect += 1; },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    fill() {},
    stroke() { calls.stroke += 1; },
    save() {},
    restore() {},
    rect() {},
    clip() {},
    setLineDash() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    fillText(value) { calls.fillText += 1; calls.textValues.push(String(value)); },
    set fillStyle(value) {},
    set strokeStyle(value) {},
    set lineWidth(value) {},
    set shadowColor(value) {},
    set shadowBlur(value) {},
    set font(value) {},
    set textAlign(value) {},
    set textBaseline(value) {},
    set globalAlpha(value) {}
  };
}

function makeDocument() {
  const elements = Object.create(null);
  function Element(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = Object.create(null);
    this.style = {};
    this.textContent = '';
    this.id = '';
  }
  Element.prototype.setAttribute = function (name, value) {
    this.attributes[name] = String(value);
  };
  Element.prototype.addEventListener = function (name, callback) {
    this.listeners = this.listeners || Object.create(null);
    this.listeners[name] = callback;
  };
  Element.prototype.appendChild = function (child) {
    if (child.parentNode) child.parentNode.removeChild(child);
    this.children.push(child);
    child.parentNode = this;
    if (child.id) elements[child.id] = child;
    return child;
  };
  Element.prototype.insertBefore = function (child, reference) {
    if (child.parentNode) child.parentNode.removeChild(child);
    const index = this.children.indexOf(reference);
    this.children.splice(index < 0 ? this.children.length : index, 0, child);
    child.parentNode = this;
    if (child.id) elements[child.id] = child;
    return child;
  };
  Element.prototype.removeChild = function (child) {
    const index = this.children.indexOf(child);
    if (index >= 0) this.children.splice(index, 1);
    child.parentNode = null;
    if (child.id) delete elements[child.id];
    return child;
  };
  const doc = {
    createElement(tag) { return new Element(tag); },
    getElementById(id) { return elements[id] || null; }
  };
  doc.head = new Element('head');
  doc.documentElement = new Element('html');
  const stage = new Element('section');
  stage.id = 'tf-live-stage';
  elements[stage.id] = stage;
  const scrollArea = new Element('div');
  scrollArea.id = 'tfLiveScrollArea';
  stage.appendChild(scrollArea);
  const stats = new Element('div');
  stats.id = 'tfLiveStats';
  scrollArea.appendChild(stats);
  return { doc, elements, stage, scrollArea, stats };
}

const engineSource = fs.readFileSync(
  'tfandroid/app/src/main/assets/js/tacticforge_match_engine.js', 'utf8'
);
const fxSource = fs.readFileSync(
  'tfandroid/app/src/main/assets/js/tacticforge_match_fx.js', 'utf8'
);
const fakeWindow = {};
const dom = makeDocument();
fakeWindow.document = dom.doc;
const math = Object.create(Math);
math.random = () => 0.37;
const context = {
  window: fakeWindow,
  document: dom.doc,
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
vm.runInContext(engineSource, context, { filename: 'tacticforge_match_engine.js' });
vm.runInContext(fxSource, context, { filename: 'tacticforge_match_fx.js' });

const Engine = fakeWindow.TacticForgeMatchEngine.MatchEngine;
const drawContext = makeContext();
const canvas = {
  width: 1050,
  height: 500,
  getContext(type) {
    assert.equal(type, '2d');
    return drawContext;
  }
};
const engine = new Engine({ canvas, width: canvas.width, height: canvas.height });
assert.equal(typeof fakeWindow.TacticForgeMatchFX.attach, 'function',
  'FX module must expose the attach() API expected by the match screen.');
assert.equal(fakeWindow.TacticForgeMatchFX.version, '1.4.0-two-team-tactical-preview');
const beforeScore = JSON.stringify(engine.score);
const beforeOwner = engine.ball.ownerId;
const fx = fakeWindow.TacticForgeMatchFX.attach(engine);
assert(fx && typeof fx.pushFx === 'function' && typeof fx.draw === 'function',
  'attach() must return a presentation controller.');
assert.equal(typeof fx.setDisplayOrder, 'function',
  'The broadcast layer must accept the same fixture order as the live HUD.');
assert(dom.elements.tfLiveTicker, 'Live commentary ticker must be mounted.');

// The opening broadcast preview must show both starting elevens together.
const previewCanvas = {
  width: 1050,
  height: 500,
  getContext() { return makeContext(); }
};
const previewEngine = new Engine({
  canvas: previewCanvas,
  width: previewCanvas.width,
  height: previewCanvas.height,
  flipHorizontal: true,
  homeFormation: '4-3-3',
  awayFormation: '4-2-3-1',
  homeColor: '#c92d42',
  awayColor: '#2869cf',
  homeSecondaryColor: '#ffffff',
  awaySecondaryColor: '#ffffff'
});
const previewFx = fakeWindow.TacticForgeMatchFX.attach(previewEngine, { showTicker: false });
previewFx.setDisplayOrder({ homeSide: 'away', awaySide: 'home' });
assert.equal(previewFx.showMatchIntro({
  homeName: 'Real Home Club',
  awayName: 'Managed Away Club',
  competition: 'League',
  date: '18.12.2026',
  venue: 'Home Stadium'
}), true, 'A complete pre-match tactical preview must be created.');
assert.equal(dom.elements.tfMatchIntroHome.textContent, 'Real Home Club');
assert.equal(dom.elements.tfMatchIntroAway.textContent, 'Managed Away Club');
const homeShape = dom.elements.tfMatchIntroHome.children.find(child => child.id === 'tfMatchIntroHomeShape');
const awayShape = dom.elements.tfMatchIntroAway.children.find(child => child.id === 'tfMatchIntroAwayShape');
assert.equal(homeShape && homeShape.textContent, 'СХЕМА 4-2-3-1',
  'The real home club must use the engine away-side formation when the managed club plays away.');
assert.equal(awayShape && awayShape.textContent, 'СХЕМА 4-3-3',
  'The real away club must use the managed club formation.');
const previewBoard = dom.elements.tfMatchIntroTactics;
assert(previewBoard, 'The preview must contain a dedicated mini pitch.');
const previewMarkers = previewBoard.children.filter(child =>
  child.className === 'tf-match-intro-player'
);
assert.equal(previewMarkers.length, 22,
  'The preview mini pitch must display all twenty-two starting players simultaneously.');
assert.equal(previewMarkers.filter(marker =>
  marker.attributes['data-team-side'] === 'home').length, 11,
  'The preview must show eleven players for the engine home side.');
assert.equal(previewMarkers.filter(marker =>
  marker.attributes['data-team-side'] === 'away').length, 11,
  'The preview must show eleven players for the engine away side.');
const realHomeKeeper = previewMarkers.find(marker =>
  marker.attributes['data-team-side'] === 'away' && marker.title.includes('GK')
);
const realAwayKeeper = previewMarkers.find(marker =>
  marker.attributes['data-team-side'] === 'home' && marker.title.includes('GK')
);
assert(realHomeKeeper && Number.parseFloat(realHomeKeeper.style.left) < 50,
  'For a managed-away fixture, the real home goalkeeper must appear on the left.');
assert(realAwayKeeper && Number.parseFloat(realAwayKeeper.style.left) > 50,
  'For a managed-away fixture, the real away goalkeeper must appear on the right.');
previewEngine.beginMatchIntro({ kickoffSide: 'home' });
previewFx.draw();
assert.equal(previewBoard.style.display, 'block',
  'Both formations must be visible during the opening preview phase.');
for (let frame = 0; frame < 42; frame += 1) previewEngine.step(0.05);
previewFx.draw();
assert.equal(previewEngine._tfMatchIntro.phase, 'walkout');
assert.equal(previewBoard.style.display, 'none',
  'The tactical diagram must leave the screen when the live walkout starts.');
previewFx.destroy();
assert.equal(typeof fx.setTickerText, 'function', 'The HUD must be able to provide fixture-ordered commentary.');
fx.setTickerText("3' ГОЛ! Artem Reed (1 : 0)");
assert.equal(dom.elements.tfLiveTicker.textContent, "3' ГОЛ! Artem Reed (1 : 0)",
  'The ticker must display the formatted event supplied by the live HUD, not the raw engine event.');
engine.recordEvent("4' Передача: Felix Novak");
fx.draw();
assert.equal(dom.elements.tfLiveTicker.textContent, "3' ГОЛ! Artem Reed (1 : 0)",
  'A raw engine event must not overwrite the fixture-ordered ticker override.');
fx.setTickerText(null);
fx.draw();
assert.equal(dom.elements.tfLiveTicker.textContent, "4' Передача: Felix Novak",
  'Clearing the override must restore the engine event fallback.');
const tickerStyle = dom.elements.tfLiveTickerStyle;
assert(tickerStyle && tickerStyle.textContent, 'Ticker layout stylesheet must be installed.');
assert(tickerStyle.textContent.includes('top:5px!important'), 'Ticker must stay in the top stadium fascia.');
assert(tickerStyle.textContent.includes('bottom:auto!important'), 'Ticker must not cover the lower touchline or stats.');
assert(tickerStyle.textContent.includes('width:min(440px,calc(100% - 190px))!important'), 'Ticker must remain compact instead of spanning the pitch.');
assert.equal(dom.elements.tfLiveTicker.parentNode, dom.scrollArea,
  'Ticker must be inside the live pitch scroll area.');
assert.equal(dom.scrollArea.children.indexOf(dom.elements.tfLiveTicker),
  dom.scrollArea.children.indexOf(dom.stats) - 1,
  'Commentary ticker must sit immediately above the match statistics bar.');

engine.recordEvent("17' Передача в свободную зону");
fx.draw();
assert.equal(dom.elements.tfLiveTicker.textContent, "17' Передача в свободную зону",
  'Ticker must show the latest match event.');
fx.pushFx({
  type: 'shot',
  from: { x: 400, y: 250 },
  to: { x: 880, y: 245 },
  player: { name: 'Forward' }
});
fx.pushFx({
  type: 'goal',
  x: 900,
  y: 250,
  player: { name: 'Forward' }
});
fx.pushFx({
  type: 'dribble',
  from: { x: 450, y: 260 },
  to: { x: 505, y: 225 },
  player: { name: 'Skillful winger' },
  moveName: 'Эластико',
  success: true
});
fx.draw();
const dribbleEffect = fx.effects.find((effect) => effect.type === 'dribble');
assert(dribbleEffect && dribbleEffect.moveName === 'Эластико' && dribbleEffect.success,
  'The broadcast layer must retain the individual skill-move name and outcome.');

assert(drawContext.calls.stroke > 0, 'Match effects must render on the engine canvas.');
assert(drawContext.calls.fillText > 0, 'Player identifiers and goal banners must render.');
engine.draw();
assert(drawContext.calls.fillRect > 300, 'Stadium seating must render as a dense crowd texture.');
assert.equal(JSON.stringify(engine.score), beforeScore,
  'Presentation effects must never modify the match score.');
assert.equal(engine.ball.ownerId, beforeOwner,
  'Presentation effects must never replace or steal ball possession.');

fx.clear();
assert.equal(fx.effects.length, 0);

// A scored goal must create a real on-pitch huddle of circular player markers,
// freeze match time during the celebration, then resume with the conceding side.
const goalFxEvents = [];
const goalDrawContext = makeContext();
const goalCanvas = {
  width: 1050,
  height: 500,
  getContext() { return goalDrawContext; }
};
const goalEngine = new Engine({
  canvas: goalCanvas,
  width: goalCanvas.width,
  height: goalCanvas.height,
  onFx(payload) { goalFxEvents.push(payload); }
});
const goalScorer = goalEngine.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const goalKeeper = goalEngine.players.find((player) =>
  player.side === 'away' && player.role === 'GK'
);
assert(goalScorer && goalKeeper,
  'Both the home striker and away goalkeeper must exist for the celebration regression test.');
// Keep the keeper outside the save radius so this fixture always exercises a goal.
goalKeeper.y = goalEngine.height / 2 + goalEngine.goalHalfHeight * 3;
const matchTimeBeforeGoal = goalEngine.matchSeconds;
goalEngine.pendingAction = {
  type: 'shot',
  shooter: goalScorer,
  defendingSide: 'away',
  gk: null,
  to: { x: goalEngine.padX + goalEngine.pitchWidth, y: goalEngine.height / 2 },
  onTarget: true
};
goalEngine.resolveBallArrival();

assert.equal(goalEngine.score.home, 1, 'The goal must still update the score exactly once.');
assert(goalEngine.goalCelebration, 'A goal must start the celebration phase.');
assert.equal(goalEngine.goalCelebration.side, 'home');
assert.equal(goalEngine.goalCelebration.kickoffSide, 'away');
assert.equal(goalEngine.goalCelebration.participantIds.length, 6,
  'The scorer and five closest outfield teammates must join the huddle.');
assert.equal(goalEngine.goalCelebration.duration, 4.8,
  'The goal huddle must remain long enough to read as a celebration.');
assert.equal(goalEngine.ball.ownerId, null,
  'The ball must not be assigned to either side during the celebration.');
const goalPayload = goalFxEvents.find((payload) => payload.type === 'goal');
assert(goalPayload, 'The goal must emit a presentation event.');
assert.equal(goalPayload.side, 'home');
assert.equal(goalPayload.celebrationDuration, 4.8);

const goalFx = fakeWindow.TacticForgeMatchFX.attach(goalEngine, { showTicker: false });
goalFx.pushFx(goalPayload);
goalFx.draw();
assert(goalDrawContext.calls.textValues.includes('1 : 0'),
  'A home-order goal banner must retain the engine home-away score.');
assert(goalDrawContext.calls.textValues.includes('ХОЗЯЕВА'),
  'A home-order goal banner must label the scorer as the hosts.');
goalFx.setDisplayOrder({ homeSide: 'away', awaySide: 'home' });
goalDrawContext.calls.textValues.length = 0;
goalFx.draw();
assert(goalDrawContext.calls.textValues.includes('0 : 1'),
  'An away-managed fixture must reverse the goal-banner score to match the live scoreboard.');
assert(goalDrawContext.calls.textValues.includes('ГОСТИ'),
  'An away-managed fixture must label the engine home-side scorer as the away team.');
assert(goalDrawContext.calls.stroke > 0,
  'The celebration must draw halo rings around the joining player markers.');
assert(goalDrawContext.calls.fillRect > 0,
  'The celebration must draw its restrained confetti particles and goal banner.');
assert(goalDrawContext.calls.fillText > 0,
  'The celebration banner must show the scorer and goal message.');
assert.equal(goalFx.effects[0].ttl, 4.8,
  'The cinematic goal presentation duration must match the on-pitch celebration.');
assert.equal(goalFx.effects[0].age, 0,
  'The goal overlay must start at the beginning of the on-pitch celebration.');

const joiningPlayer = goalEngine.getPlayerById(goalEngine.goalCelebration.participantIds[1]);
const joinDistanceBefore = Math.hypot(
  joiningPlayer.targetX - joiningPlayer.x,
  joiningPlayer.targetY - joiningPlayer.y
);
goalEngine.update(0.05);
goalFx.update(0);
const joinDistanceAfter = Math.hypot(
  joiningPlayer.targetX - joiningPlayer.x,
  joiningPlayer.targetY - joiningPlayer.y
);
assert(joinDistanceAfter < joinDistanceBefore,
  'Teammate markers must visibly move toward the scorer during the celebration.');
assert.equal(goalEngine.matchSeconds, matchTimeBeforeGoal,
  'The match clock must remain frozen while the goal celebration is active.');
assert.equal(goalFx.effects[0].age, 0.05,
  'Goal presentation must advance by the first simulated 50 ms step.');

// Simulate four additional 50 ms physics slices: equivalent to one 200 ms frame at 4x.
// Presentation age must follow simulation time, not the wall-clock delta.
for (let frame = 0; frame < 4; frame += 1) goalEngine.update(0.05);
goalFx.update(0);
assert(Math.abs(goalFx.effects[0].age - 0.25) < 0.000001,
  'Goal effects must advance by simulated time when match speed is 4x.');

// A pause can still trigger a redraw/update, but must not advance the goal scene.
const pausedGoalAge = goalFx.effects[0].age;
goalFx.update(0.10);
assert.equal(goalFx.effects[0].age, pausedGoalAge,
  'Goal presentation must freeze while the match simulation is paused.');

assert(goalDrawContext.calls.textValues.includes('ГОЛ!'),
  'The goal presentation must render a large headline.');
assert(goalDrawContext.calls.textValues.includes('0 : 1'),
  'The goal presentation must render the updated score in the reversed fixture order.');
assert(goalDrawContext.calls.textValues.includes(goalScorer.name),
  'The goal presentation must identify the scorer.');

let celebrationFrames = 0;
while (goalEngine.goalCelebration && celebrationFrames < 100) {
  goalEngine.update(0.05);
  celebrationFrames += 1;
}
assert(celebrationFrames < 100,
  'The goal celebration must finish within its configured duration.');
assert.equal(goalEngine.goalCelebration, null,
  'The celebration phase must end automatically.');
goalFx.update(0);
assert.equal(goalFx.effects.some((effect) => effect.type === 'goal'), false,
  'The goal overlay must disappear when kickoff resumes, not linger over live play.');
assert.equal(goalEngine.score.home, 1,
  'Finishing the celebration must not change the score again.');
const kickoffPlayer = goalEngine.getPlayerById(goalEngine.ball.ownerId);
assert(kickoffPlayer && kickoffPlayer.side === 'away',
  'After the celebration, the side that conceded must restart from the centre.');

// The live HUD requests 0.20 seconds at 4x speed. Physics must still run in
// <=50 ms slices, while all requested simulation time is consumed in one frame.
const speedProbe = {
  updates: [],
  drawCalls: 0,
  update(dt) { this.updates.push(dt); },
  draw() { this.drawCalls += 1; }
};
Engine.prototype.step.call(speedProbe, 0.20);
assert.deepEqual(speedProbe.updates, [0.05, 0.05, 0.05, 0.05],
  'A 4x frame must be processed as four safe physics updates, not truncated to one.');
assert.equal(speedProbe.updates.reduce((total, dt) => total + dt, 0), 0.20,
  'The complete 4x frame delta must be consumed.');
assert.equal(speedProbe.drawCalls, 1,
  'The broadcast canvas should redraw once after all physics substeps.');

const fractionalSpeedProbe = {
  updates: [],
  drawCalls: 0,
  update(dt) { this.updates.push(dt); },
  draw() { this.drawCalls += 1; }
};
Engine.prototype.step.call(fractionalSpeedProbe, 0.067);
assert.deepEqual(fractionalSpeedProbe.updates, [0.05, 0.017],
  'Fractional frame deltas must be preserved when split into safe physics steps.');
assert.equal(fractionalSpeedProbe.drawCalls, 1);

console.log('MATCH FX + SPEED TEST PASSED: presentation effects, isolated simulation state and full 4x frame-time consumption.');
