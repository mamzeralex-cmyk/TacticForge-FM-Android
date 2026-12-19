#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const workflowPath = process.argv[2];
const enginePath = process.argv[3];
if (!workflowPath || !enginePath) {
  throw new Error('Expected workflow and match-engine paths.');
}
const workflow = fs.readFileSync(workflowPath, 'utf8');
const engineSource = fs.readFileSync(enginePath, 'utf8');

assert(workflow.includes('id="tfCmSpeed"') &&
  workflow.includes('aria-label="Скорость матча: 1x"'),
  'The live match speed control must be visible and accessible.');
assert(workflow.includes('id="tfCmToggle"') && workflow.includes('id="tfCmSpeed"'),
  'Both pause and match-speed controls must be present in the live HUD.');
assert(workflow.includes('#tf-live-stage #tfCmToggle { order:0 !important; min-width:38px !important; }') &&
  workflow.includes('#tf-live-stage #tfCmSpeed { order:1 !important; }') &&
  workflow.includes('#tf-live-stage .tf-cm-score { order:2 !important; }'),
  'Pause and speed buttons must appear before the flexible score row so mobile overflow cannot hide them.');

const compactPanelMarker = workflow.indexOf('/* TacticForge landscape readability pass:');
assert(compactPanelMarker >= 0, 'The final compact tactics override must be present.');
const compactPanelEnd = workflow.indexOf('"""', compactPanelMarker);
assert(compactPanelEnd > compactPanelMarker, 'The final compact tactics CSS must be complete.');
const compactPanelCss = workflow.slice(compactPanelMarker, compactPanelEnd);
assert(compactPanelCss.includes('width:min(148px,36vw) !important;') &&
  compactPanelCss.includes('max-width:calc(100vw - 112px) !important;') &&
  compactPanelCss.includes('max-height:calc(100vh - 48px) !important;'),
  'The final expanded tactics drawer must stay compact and scrollable on a landscape phone.');

assert(workflow.includes('function setMatchSpeed(nextSpeed)') &&
  workflow.includes('function cycleMatchSpeed()') &&
  workflow.includes('cycleMatchSpeed();'),
  'The match speed control must expose and use the 1x / 2x / 4x cycle.');

const speedStart = workflow.indexOf('function setMatchSpeed(nextSpeed) {');
const frameStart = workflow.indexOf('function stepFrame(now) {', speedStart);
assert(speedStart >= 0 && frameStart > speedStart,
  'The speed control helpers must appear before the live match frame loop.');
const speedContext = {
  speed: 1,
  speedBtn: {
    textContent: '',
    title: '',
    attributes: {},
    setAttribute(name, value) { this.attributes[name] = String(value); }
  }
};
vm.createContext(speedContext);
vm.runInContext(
  workflow.slice(speedStart, frameStart) +
  '\nthis.__setMatchSpeed = setMatchSpeed; this.__cycleMatchSpeed = cycleMatchSpeed;',
  speedContext
);
assert.equal(speedContext.__cycleMatchSpeed(), 2);
assert.equal(speedContext.speedBtn.textContent, '2x');
assert.equal(speedContext.speedBtn.attributes['aria-label'], 'Скорость матча: 2x');
assert.equal(speedContext.__cycleMatchSpeed(), 4);
assert.equal(speedContext.speedBtn.attributes['data-match-speed'], '4');
assert.equal(speedContext.__cycleMatchSpeed(), 1);
assert.equal(speedContext.__setMatchSpeed(3), 1,
  'Unsupported speed values must safely fall back to normal speed.');

const frameEnd = workflow.indexOf('function bindLiveChoice(', frameStart);
assert(frameEnd > frameStart, 'The live frame-loop extraction boundary must exist.');
const frameCalls = [];
const frameContext = {
  rafId: null,
  running: true,
  engine: {
    statusText: 'Матч идёт',
    step(dt) { frameCalls.push(dt); },
    getSnapshot() { return { statusText: 'Матч идёт' }; }
  },
  lastTs: 100,
  lastHudSyncAt: 0,
  lastHudStatus: "",
  speed: 1,
  performance: { now: () => 116 },
  syncHudSafely() {},
  stopLoop() { this.rafId = null; },
  requestAnimationFrame() { return 7; },
  cancelAnimationFrame() {},
  Math,
  Number,
  isFinite
};
vm.createContext(frameContext);
vm.runInContext(
  workflow.slice(frameStart, frameEnd) + '\nthis.__stepFrame = stepFrame;',
  frameContext
);
frameContext.speed = 1;
frameContext.lastTs = 100;
frameContext.__stepFrame(116);
frameContext.speed = 2;
frameContext.lastTs = 116;
frameContext.__stepFrame(132);
frameContext.speed = 4;
frameContext.lastTs = 132;
frameContext.__stepFrame(148);
assert.deepEqual(frameCalls, [0.016, 0.032, 0.064],
  'The live animation loop must pass the selected speed multiplier into the simulation.');

const fakeWindow = {};
const stableMath = Object.create(Math);
stableMath.random = () => 0.5;
const engineContext = {
  window: fakeWindow, Math: stableMath, console, Number, String, Object, Array,
  RegExp, Date, isFinite
};
vm.createContext(engineContext);
vm.runInContext(engineSource, engineContext, { filename: enginePath });
const Engine = fakeWindow.TacticForgeMatchEngine &&
  fakeWindow.TacticForgeMatchEngine.MatchEngine;
assert.equal(typeof Engine, 'function', 'The live MatchEngine constructor must remain available.');

function simulateFrameSpeed(multiplier) {
  const engine = new Engine({ width: 1050, height: 500 });
  const carrier = engine.players.find((player) =>
    player.side === 'home' && player.role === 'ST'
  );
  assert(carrier, 'A home striker must be present for the movement-speed probe.');
  engine.ball.ownerId = carrier.id;
  engine.ball.x = carrier.x;
  engine.ball.y = carrier.y;
  engine.actionCooldown = 10;
  const before = { x: carrier.x, y: carrier.y };
  engine.step(0.016 * multiplier);
  return {
    seconds: engine.matchSeconds,
    movement: Math.hypot(carrier.x - before.x, carrier.y - before.y)
  };
}
const normal = simulateFrameSpeed(1);
const double = simulateFrameSpeed(2);
const quadruple = simulateFrameSpeed(4);
assert(Math.abs(double.seconds - normal.seconds * 2) < 1e-8);
assert(Math.abs(quadruple.seconds - normal.seconds * 4) < 1e-8);
assert(normal.movement > 0 && double.movement > normal.movement &&
  quadruple.movement > double.movement,
  'Players must physically move faster as match speed increases, not only the match clock.');

assert(!workflow.includes('onStateChange: syncHudSafely'),
  'Production match simulation must not update the DOM from every physics substep.');
assert(workflow.includes('frameTime - lastHudSyncAt >= 100'),
  'The HUD must be throttled independently from the per-frame canvas simulation.');
const movementStart = engineSource.indexOf('MatchEngine.prototype.updatePlayersMovement = function');
const movementEnd = engineSource.indexOf('MatchEngine.prototype.updateBall = function', movementStart);
const movementBody = engineSource.slice(movementStart, movementEnd);
const ballStart = engineSource.indexOf('MatchEngine.prototype.updateBall = function');
const ballEnd = engineSource.indexOf('MatchEngine.prototype.performPass = function', ballStart);
const ballBody = engineSource.slice(ballStart, ballEnd);
const drawStart = engineSource.indexOf('MatchEngine.prototype.draw = function');
const drawEnd = engineSource.indexOf('MatchEngine.prototype.drawPitch = function', drawStart);
const drawBody = engineSource.slice(drawStart, drawEnd);
assert(movementStart >= 0 && movementEnd > movementStart &&
  !movementBody.includes('.filter(') && !movementBody.includes('.sort('),
  'Player movement must not allocate and sort nearest-player arrays every frame.');
assert(ballStart >= 0 && ballEnd > ballStart &&
  !ballBody.includes('.filter(') && !ballBody.includes('.sort('),
  'Ball possession logic must locate nearby players in a single pass.');
assert(drawBody.includes('_tfPitchCache') && drawBody.includes('ctx.drawImage'),
  'Static stadium and pitch artwork must be cached instead of redrawn every frame.');

const fakeCacheContext = {};
const fakeCacheCanvas = {width:0,height:0,getContext(){return fakeCacheContext;}};
let pitchPaints=0,cacheBlits=0;
const mainCanvas = {
 ownerDocument:{createElement(name){assert.equal(name,'canvas');return fakeCacheCanvas;}},
 getContext(){return{canvas:mainCanvas,clearRect(){},drawImage(){cacheBlits++;}};}
};
const cacheProbe=Object.create(Engine.prototype);
Object.assign(cacheProbe,{
 canvas:mainCanvas,width:1050,height:500,padX:40,padY:30,pitchWidth:970,pitchHeight:440,goalHalfHeight:35,
 drawPitch(){pitchPaints++;},drawPlayers(){},drawBall(){}
});
Engine.prototype.draw.call(cacheProbe);
Engine.prototype.draw.call(cacheProbe);
assert.equal(pitchPaints,1,'The static stadium and pitch must be painted once into an offscreen canvas.');
assert.equal(cacheBlits,2,'The cached pitch must be reused for each subsequent frame.');
cacheProbe.width+=20;
Engine.prototype.draw.call(cacheProbe);
assert.equal(pitchPaints,2,'A pitch dimension change must invalidate the offscreen cache.');

console.log('MATCH SPEED TEST PASSED: accessible 1x/2x/4x speed, single-pass proximity scans, cached stadium and throttled HUD.');
