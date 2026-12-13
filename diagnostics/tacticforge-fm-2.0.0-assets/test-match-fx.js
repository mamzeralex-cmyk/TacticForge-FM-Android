'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function makeContext() {
  const calls = { fillRect: 0, strokeRect: 0, stroke: 0, fillText: 0 };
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
    fillText() { calls.fillText += 1; },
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
assert.equal(fakeWindow.TacticForgeMatchFX.version, '1.0.0-broadcast');
const beforeScore = JSON.stringify(engine.score);
const beforeOwner = engine.ball.ownerId;
const fx = fakeWindow.TacticForgeMatchFX.attach(engine);
assert(fx && typeof fx.pushFx === 'function' && typeof fx.draw === 'function',
  'attach() must return a presentation controller.');
assert(dom.elements.tfLiveTicker, 'Live commentary ticker must be mounted.');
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
