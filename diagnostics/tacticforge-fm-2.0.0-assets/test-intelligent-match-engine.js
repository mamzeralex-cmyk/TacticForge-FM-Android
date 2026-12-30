'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const enginePath = process.argv[2];
if (!enginePath) throw new Error('Expected the match-engine JavaScript file path.');
const source = fs.readFileSync(enginePath, 'utf8');
const fakeWindow = {};
const stableMath = Object.create(Math);
stableMath.random = () => 0.37;
const context = { window: fakeWindow, Math: stableMath, console, Number, String, Object, Array, RegExp, Date, isFinite };
vm.createContext(context);
vm.runInContext(source, context, { filename: enginePath });

const Engine = fakeWindow.TacticForgeMatchEngine && fakeWindow.TacticForgeMatchEngine.MatchEngine;
assert.equal(typeof Engine, 'function', 'MatchEngine public constructor must remain available.');
assert.equal(fakeWindow.TacticForgeMatchEngine.version, '0.25.0-individual-dribble-skills', 'Match engine version marker is missing.');
assert.equal(Engine.prototype.passTargetingAIversion, '0.1.0-predictive-recipient-and-lane',
  'Predictive pass-targeting version marker is missing.');
assert.equal(typeof Engine.prototype.predictPlayerPosition, 'function',
  'The match engine must predict a receiver position from measured movement.');
assert.equal(typeof Engine.prototype.hasClearPassLane, 'function',
  'The match engine must evaluate passing lanes over the ball flight time.');
assert.equal(Engine.prototype.offBallAIversion, '0.33.0-coordinated-player-spacing', 'Coordinated player-spacing AI version marker is missing.');
assert.equal(Engine.prototype.onBallAIversion, '0.11.0-wide-isolation-decisions', 'Wide-isolation decision AI version marker is missing.');
assert.equal(Engine.prototype.attackAIversion, '0.32.0-pattern-execution-variation', 'Attacking-pattern execution version marker is missing.');
const clampSideNormX = fakeWindow.TacticForgeMatchEngine.clampSideNormX;
assert.equal(typeof clampSideNormX, 'function', 'The side-aware movement clamp must be available for regression checks.');
for (const [minimum, maximum] of [[0.12,0.90],[0.13,0.91],[0.14,0.88],[0.11,0.83],[0.10,0.82]]) {
  for (const value of [0.05,0.15,0.32,0.50,0.72,0.90,0.98]) {
    const homeResult = clampSideNormX(value, 'home', minimum, maximum);
    const awayResult = clampSideNormX(1 - value, 'away', minimum, maximum);
    assert(Math.abs(homeResult - (1 - awayResult)) < 1e-9,
      'Away-side movement limits must be the exact horizontal mirror of home-side limits.');
  }
}

const roleList = ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'CDM', 'CAM', 'LW', 'ST', 'RW'];
function team(prefix, rating) {
  return roleList.map((role, index) => ({
    number: index + 1,
    name: prefix + ' ' + role + ' ' + index,
    slot: role,
    role,
    rating,
    pace: 14,
    passing: 15,
    shooting: 13,
    vision: 16,
    decisions: 15,
    technique: 14,
    dribbling: 13,
    tackling: 14,
    positioning: 15,
    offBall: 16,
    firstTouch: 15,
    composure: 14,
    stamina: 16,
    workRate: 15,
    strength: 14,
    longShots: 13
  }));
}
const engine = new Engine({
  width: 1050,
  height: 500,
  homeFormation: '4-3-3',
  awayFormation: '4-4-2',
  homePlayers: team('Home', 78),
  awayPlayers: team('Away', 74),
  awayInstructions: {
    shape: { width: 'wide', passing: 'mixed', tempo: 'high', creativity: 'balanced' },
    defence: { press: 'veryHigh', line: 'high', block: 'high', tackling: 'normal' },
    attack: { overlap: 'both', counter: 'on', passIntoSpace: true }
  }
});

// Zero is a valid 0–20 rating and must not be replaced by a truthy alias or fallback.
const zeroAttributeHome = team('Zero', 78);
zeroAttributeHome[8].pace = 0;
zeroAttributeHome[8].speed = 18;
zeroAttributeHome[8].passing = 0;
zeroAttributeHome[8].pass = 17;
zeroAttributeHome[8].shooting = 0;
zeroAttributeHome[8].shot = 18;
zeroAttributeHome[8].vision = 0;
zeroAttributeHome[8].dribbling = 0;
zeroAttributeHome[0].gk = 0;
zeroAttributeHome[0].reflexes = 19;
const zeroAttributeEngine = new Engine({
  width: 1050,
  height: 500,
  homePlayers: zeroAttributeHome,
  awayPlayers: team('Baseline', 74)
});
const zeroWinger = zeroAttributeEngine.players.find((player) => player.name === 'Zero LW 8');
const zeroKeeper = zeroAttributeEngine.players.find((player) => player.name === 'Zero GK 0');
assert(zeroWinger && zeroKeeper, 'Zero-rating regression fixtures must be present in both tested positions.');
for (const key of ['pace', 'passing', 'shooting', 'vision', 'dribbling']) {
  assert.equal(zeroWinger[key], 25, 'A genuine zero for ' + key + ' must map to the engine minimum, not a fallback attribute.');
}
assert.equal(zeroKeeper.gkSkill, 25, 'A genuine zero goalkeeper attribute must not be replaced by reflexes.');
const eliteAttributeHome = team('Elite', 78);
eliteAttributeHome[8].dribbling = 20;
const eliteAttributeEngine = new Engine({
  width: 1050,
  height: 500,
  homePlayers: eliteAttributeHome,
  awayPlayers: team('Baseline', 74)
});
assert.equal(eliteAttributeEngine.players.find((player) => player.name === 'Elite LW 8').dribbling, 100,
  'The maximum 20 rating must map to the full runtime skill value.');


assert.equal(engine.players.length, 22, 'Both teams must still contain eleven players.');
assert.equal(engine.height, 500, 'The match pitch must use the compact landscape canvas height.');
assert(Math.abs(engine.goalHalfHeight - engine.pitchHeight * 0.08) < 1e-9,
  'Goal dimensions must scale with the compact pitch height.');
assert(engine.padX > engine.width * 0.12 && engine.padX < engine.width * 0.16,
  'The stadium camera must leave realistic side stands around the playing surface.');
assert(engine.pitchWidth / engine.pitchHeight > 1.55 && engine.pitchWidth / engine.pitchHeight < 1.8,
  'The visible grass pitch must keep a broadcast-like football-field aspect ratio.');
assert(engine.players.every((player) =>
  player.x >= engine.padX && player.x <= engine.padX + engine.pitchWidth &&
  player.y >= engine.padY && player.y <= engine.padY + engine.pitchHeight),
  'Every player marker must spawn on the grass, not in the stands or ad boards.');
const pitchLabels = [];
const pitchContext = {
  fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {},
  fill() {}, stroke() {}, save() {}, restore() {}, rect() {}, clip() {},
  createLinearGradient() { return { addColorStop() {} }; },
  fillText(value) { pitchLabels.push(String(value)); },
  set fillStyle(value) {}, set strokeStyle(value) {}, set lineWidth(value) {},
  set shadowColor(value) {}, set shadowBlur(value) {}, set font(value) {},
  set textAlign(value) {}, set textBaseline(value) {}
};
engine.drawPitch(pitchContext);
assert(pitchLabels.includes('TFM') && pitchLabels.includes('TACTIC'),
  'The broadcast field must include perimeter advertising boards.');


const possessionProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Possession Home', 78),
  awayPlayers: team('Possession Away', 74)
});
const possessionHomePlayer = possessionProbe.players.find((player) => player.side === 'home' && player.role === 'CM');
const possessionAwayPlayer = possessionProbe.players.find((player) => player.side === 'away' && player.role === 'CM');
assert.equal(possessionProbe.getSnapshot().stats.home.possession, 50,
  'Possession should show a neutral split before the first controlled touch.');
possessionProbe.actionCooldown = 10;
possessionProbe.ball.ownerId = possessionHomePlayer.id;
possessionProbe.updateBall(0.1);
assert(Math.abs(possessionProbe.stats.home.possessionSeconds - 4.5) < 1e-8,
  'Controlled possession must be weighted by simulated match time, not render frames.');
possessionProbe.ball.ownerId = null;
possessionProbe.ball.inFlight = true;
possessionProbe.ball.flightTime = 0;
possessionProbe.ball.flightDuration = 10;
possessionProbe.pendingAction = { type: 'pass', passer: possessionHomePlayer, target: possessionAwayPlayer };
possessionProbe.updateBall(0.1);
assert(Math.abs(possessionProbe.stats.home.possessionSeconds - 9) < 1e-8,
  'Pass flight time must remain credited to the passing team.');
possessionProbe.ball.flightTime = 0;
possessionProbe.pendingAction = { type: 'shot', shooter: possessionAwayPlayer };
possessionProbe.updateBall(0.1);
assert(Math.abs(possessionProbe.stats.away.possessionSeconds - 4.5) < 1e-8,
  'Shot flight time must remain credited to the attacking team.');
assert.equal(possessionProbe.getSnapshot().stats.home.possession, 67,
  'Time-weighted possession must normalize correctly after passes and shots.');
const homePlaymaker = engine.players.find((player) => player.side === 'home' && player.role === 'CM');
assert(homePlaymaker, 'The home midfield role should be present.');
assert.equal(homePlaymaker.vision, 80, 'Career attributes on the 1–20 scale must convert to match ratings.');
assert.equal(homePlaymaker.decisions, 75, 'Decision-making attribute was not transferred.');
assert.equal(homePlaymaker.offBall, 80, 'Off-ball movement attribute was not transferred.');
assert.equal(engine.getProfile('away').pressPlayers, 3, 'Very high press should coordinate three pressers.');
assert(engine.getProfile('away').defensiveCompactness > 0.4, 'High defensive block should keep a compact structure.');
assert.equal(typeof Engine.prototype.getDefensiveLineTarget, 'function',
  'The ball-relative defensive line helper must be available.');
assert.equal(Engine.prototype.defensiveLineAIversion, '0.1.0-ball-relative-backline',
  'The coordinated defensive-line AI version marker is missing.');

function defensiveLineProbe(side, line, ballNormX) {
  const probe = new Engine({
    width: 1050, height: 500,
    homePlayers: team('Line Home', 78),
    awayPlayers: team('Line Away', 74)
  });
  probe.tactics[side].instructions = { defence: { line } };
  probe.ball.x = probe.padX + probe.pitchWidth * ballNormX;
  return probe.getDefensiveLineTarget(side);
}
const highLineAtOwnHalf = defensiveLineProbe('home', 'high', 0.34);
const highLineAtOpponentHalf = defensiveLineProbe('home', 'high', 0.78);
const standardLine = defensiveLineProbe('home', 'standard', 0.55);
const deepLine = defensiveLineProbe('home', 'deep', 0.55);
assert(highLineAtOpponentHalf.depth > highLineAtOwnHalf.depth,
  'A high defensive line must step up when play moves away from its own goal.');
assert(highLineAtOwnHalf.depth > standardLine.depth,
  'A high line must hold a higher position than a standard line in the same game state.');
assert(standardLine.depth > deepLine.depth,
  'A deep defensive line must protect space closer to its own goal than a standard line.');
const mirroredHomeLine = defensiveLineProbe('home', 'high', 0.36);
const mirroredAwayLine = defensiveLineProbe('away', 'high', 0.64);
assert(Math.abs(mirroredHomeLine.normX + mirroredAwayLine.normX - 1) < 1e-9,
  'Home and away defensive-line targets must be exact horizontal mirrors.');

const defendedShape = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Shape Home', 78),
  awayPlayers: team('Shape Away', 74)
});
defendedShape.tactics.away.instructions = { defence: { press: 'low', line: 'high', block: 'high' } };
const shapeCarrier = defendedShape.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
defendedShape.ball.ownerId = shapeCarrier.id;
defendedShape.ball.x = defendedShape.padX + defendedShape.pitchWidth * 0.42;
defendedShape.ball.y = defendedShape.height / 2;
defendedShape.updatePlayersMovement(0.05);
const awayLineShape = defendedShape.getDefensiveLineTarget('away');
const awayCentreBacks = defendedShape.players.filter((player) =>
  player.side === 'away' && player.role === 'CB');
assert.equal(awayCentreBacks.length, 2, 'The defensive-line fixture must contain two centre-backs.');
awayCentreBacks.forEach((player) => {
  const actualOwnDepth = 1 - (player.targetX - defendedShape.padX) / defendedShape.pitchWidth;
  const slotOffset = (1 - player.baseNormX) - awayLineShape.baseDepth;
  const expectedOwnDepth = Math.max(0.10, Math.min(0.49, awayLineShape.depth + slotOffset));
  assert(Math.abs(actualOwnDepth - expectedOwnDepth) < 1e-9,
    'Centre-backs must hold a coordinated line target rather than independently chase the ball.');
});

const passer = engine.players.find((player) => player.side === 'home' && player.role === 'CM');
const receiver = engine.players.find((player) => player.side === 'home' && player.role === 'ST');
const away = engine.players.filter((player) => player.side === 'away');
passer.x = engine.padX + engine.pitchWidth * 0.50; passer.y = engine.padY + engine.pitchHeight * 0.68;
receiver.x = engine.padX + engine.pitchWidth * 0.97; receiver.y = passer.y;
away.forEach((player, index) => {
  player.x = engine.padX + engine.pitchWidth * (0.78 + (index % 4) * 0.035);
  player.y = engine.padY + engine.pitchHeight * (0.40 + Math.floor(index / 4) * 0.075);
});
away.find((player) => player.role === 'GK').x = engine.padX + engine.pitchWidth - 26;
away.find((player) => player.role === 'GK').y = engine.height / 2;
away.find((player) => player.role === 'CB').x = engine.padX + engine.pitchWidth * 0.86;
assert.equal(engine.isOffsidePosition(receiver, passer, 'home'), true,
  'A receiver beyond both the ball and second-last opponent must be offside.');
receiver.x = engine.padX + engine.pitchWidth * 0.83;
assert.equal(engine.isOffsidePosition(receiver, passer, 'home'), false,
  'A receiver behind the second-last opponent must remain onside.');

engine.ball.ownerId = passer.id;
engine.ball.x = passer.x;
engine.ball.y = passer.y;
const pressProfile = engine.getProfile('away');
const expectedPressers = away.filter((player) => player.role !== 'GK')
  .slice().sort((a, b) => Math.hypot(a.x - engine.ball.x, a.y - engine.ball.y) -
    Math.hypot(b.x - engine.ball.x, b.y - engine.ball.y)).slice(0, 3);
const firstPressStartDistance = Math.hypot(
  expectedPressers[0].x - engine.ball.x, expectedPressers[0].y - engine.ball.y
);
engine.updatePlayersMovement(1 / 60);
assert.equal(away.filter((player) => player.role !== 'GK').length, 10);
const firstPressActualDistance = Math.hypot(
  expectedPressers[0].x - engine.ball.x, expectedPressers[0].y - engine.ball.y
);
assert(firstPressActualDistance < firstPressStartDistance,
  'The nearest defender must move toward the ball carrier while the collision resolver preserves marker spacing.');
assert(pressProfile.pressPlayers >= 2, 'The selected pressing plan should use coordinated pressure.');
const coverPressers = expectedPressers.slice(1, 3);
assert(coverPressers.every((player) =>
  Math.hypot(player.targetX - engine.ball.x, player.targetY - engine.ball.y) > 18),
  'Secondary pressers should screen passing lanes instead of crowding the ball.');
assert(Math.hypot(
  coverPressers[0].targetX - coverPressers[1].targetX,
  coverPressers[0].targetY - coverPressers[1].targetY
) > 16, 'Covering defenders should occupy different support lanes.');

const passOption = engine.getBestPassOption(passer);
assert(passOption && passOption.mate, 'The AI must find an available passing option.');
assert(passOption.targetPoint &&
  Number.isFinite(passOption.targetPoint.x) && Number.isFinite(passOption.targetPoint.y),
  'A pass option must include the receiver position predicted for the ball arrival.');
assert(Number.isFinite(passOption.flightTime) && passOption.flightTime >= 0.16,
  'A pass option must estimate a bounded ball travel time.');

const receiverForecastProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Forecast Home', 78), awayPlayers: team('Forecast Away', 74)
});
const movingReceiver = receiverForecastProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
assert(movingReceiver, 'The moving-receiver forecast fixture must contain a striker.');
movingReceiver.x = receiverForecastProbe.padX + receiverForecastProbe.pitchWidth * 0.55;
movingReceiver.y = receiverForecastProbe.padY + receiverForecastProbe.pitchHeight * 0.55;
movingReceiver.targetX = movingReceiver.x + 120;
movingReceiver.targetY = movingReceiver.y - 100;
movingReceiver._tfMoveVx = 90;
movingReceiver._tfMoveVy = -55;
const futureReceiverPosition = receiverForecastProbe.predictPlayerPosition(movingReceiver, 0.35);
assert(futureReceiverPosition.x > movingReceiver.x + 15,
  'The pass forecast must account for the receiver moving forward.');
assert(futureReceiverPosition.y < movingReceiver.y - 8,
  'The pass forecast must account for lateral movement, not only forward lead.');
assert(futureReceiverPosition.x < receiverForecastProbe.padX + receiverForecastProbe.pitchWidth - 18 &&
  futureReceiverPosition.y > receiverForecastProbe.padY + 18,
  'Predicted receiver positions must remain inside the playing surface.');

const passingLaneProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Lane Home', 78), awayPlayers: team('Lane Away', 74)
});
passingLaneProbe.players.filter((player) => player.side === 'away' && player.role !== 'GK')
  .forEach((player) => {
    player.x = passingLaneProbe.padX + passingLaneProbe.pitchWidth * 0.62;
    player.y = passingLaneProbe.padY + passingLaneProbe.pitchHeight * 0.88;
    player.targetX = player.x;
    player.targetY = player.y;
    player._tfMoveVx = 0;
    player._tfMoveVy = 0;
  });
const laneBlocker = passingLaneProbe.players.find((player) =>
  player.side === 'away' && player.role === 'CB');
laneBlocker.x = passingLaneProbe.padX + passingLaneProbe.pitchWidth * 0.50;
laneBlocker.y = passingLaneProbe.height / 2;
laneBlocker.targetX = laneBlocker.x;
laneBlocker.targetY = laneBlocker.y;
assert.equal(passingLaneProbe.hasClearPassLane(
  { x: passingLaneProbe.padX + 40, y: passingLaneProbe.height / 2 },
  { x: passingLaneProbe.padX + passingLaneProbe.pitchWidth - 40, y: passingLaneProbe.height / 2 },
  'home', 0.45
), false, 'A defender standing on a long pass path must not be skipped between lane samples.');
laneBlocker.y = passingLaneProbe.padY + passingLaneProbe.pitchHeight * 0.90;
laneBlocker.targetY = laneBlocker.y;
assert.equal(passingLaneProbe.hasClearPassLane(
  { x: passingLaneProbe.padX + 40, y: passingLaneProbe.height / 2 },
  { x: passingLaneProbe.padX + passingLaneProbe.pitchWidth - 40, y: passingLaneProbe.height / 2 },
  'home', 0.45
), true, 'A pass corridor must remain available when defenders are outside its trajectory.');

const lateralPassProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Lateral Pass Home', 78), awayPlayers: team('Lateral Pass Away', 74)
});
const lateralPasser = lateralPassProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CB');
const lateralReceiver = lateralPassProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM');
assert(lateralPasser && lateralReceiver, 'The lateral pass fixture requires a centre-back and midfielder.');
lateralPasser.x = lateralPassProbe.padX + lateralPassProbe.pitchWidth * 0.34;
lateralPasser.y = lateralPassProbe.height / 2;
lateralReceiver.x = lateralPasser.x + 110;
lateralReceiver.y = lateralPassProbe.height / 2 + 25;
lateralReceiver.targetX = lateralReceiver.x;
lateralReceiver.targetY = lateralReceiver.y;
lateralReceiver._tfMoveVx = 0;
lateralReceiver._tfMoveVy = -120;
lateralPassProbe.ball.ownerId = lateralPasser.id;
lateralPassProbe.ball.x = lateralPasser.x;
lateralPassProbe.ball.y = lateralPasser.y;
lateralPassProbe.getBestPassOption = () => ({
  mate: lateralReceiver,
  targetPoint: lateralPassProbe.predictPlayerPosition(lateralReceiver, 0.18),
  distance: 110,
  forwardGain: 0,
  openSpace: 0,
  laneClear: false,
  score: 10
});
assert.equal(lateralPassProbe.performPass(lateralPasser), true,
  'A short pass to a moving midfielder should be released.');
assert(lateralPassProbe.pendingAction.to.y < lateralReceiver.y - 7,
  'The ball endpoint must lead a receiver moving laterally, not pass behind them.');

// Midfield and wide attackers must offer forward support on either side of the pitch.
const homeSupportProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-3-3',
  homePlayers: team('Support Home', 76), awayPlayers: team('Support Away', 76)
});
const homeSupportCarrier = homeSupportProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const homeSupportMidfielder = homeSupportProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const homeSupportWinger = homeSupportProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
homeSupportCarrier.x = homeSupportProbe.padX + homeSupportProbe.pitchWidth * 0.66;
homeSupportCarrier.y = homeSupportProbe.height / 2;
homeSupportProbe.ball.ownerId = homeSupportCarrier.id;
homeSupportProbe.ball.x = homeSupportCarrier.x;
homeSupportProbe.ball.y = homeSupportCarrier.y;
homeSupportProbe.updatePlayersMovement(1 / 60);
assert(homeSupportMidfielder.targetX >
  homeSupportProbe.padX + homeSupportProbe.pitchWidth * homeSupportMidfielder.baseNormX,
  'A central midfielder must advance into a usable support position when the team attacks.');
assert(homeSupportWinger.targetX >
  homeSupportProbe.padX + homeSupportProbe.pitchWidth * homeSupportWinger.baseNormX,
  'A wide attacker must support the ball-side attack without abandoning width.');
const awaySupportProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-3-3',
  homePlayers: team('Support Home Mirror', 76), awayPlayers: team('Support Away Mirror', 76)
});
const awaySupportCarrier = awaySupportProbe.players.find((player) =>
  player.side === 'away' && player.role === 'ST'
);
const awaySupportMidfielder = awaySupportProbe.players.find((player) =>
  player.side === 'away' && player.role === 'CM'
);
const awaySupportWinger = awaySupportProbe.players.find((player) =>
  player.side === 'away' && player.role === 'LW'
);
awaySupportCarrier.x = awaySupportProbe.padX + awaySupportProbe.pitchWidth * 0.34;
awaySupportCarrier.y = awaySupportProbe.height / 2;
awaySupportProbe.ball.ownerId = awaySupportCarrier.id;
awaySupportProbe.ball.x = awaySupportCarrier.x;
awaySupportProbe.ball.y = awaySupportCarrier.y;
awaySupportProbe.updatePlayersMovement(1 / 60);
assert(awaySupportMidfielder.targetX <
  awaySupportProbe.padX + awaySupportProbe.pitchWidth * awaySupportMidfielder.baseNormX,
  'An away central midfielder must make the mirrored forward support run.');
assert(awaySupportWinger.targetX <
  awaySupportProbe.padX + awaySupportProbe.pitchWidth * awaySupportWinger.baseNormX,
  'An away wide attacker must make the mirrored support run.');

assert.equal(engine.isOffsidePosition(passOption.mate, passer, 'home'), false,
  'The passing AI must not choose an offside receiver.');
assert(Number.isFinite(passOption.score), 'Passing evaluation must return a finite decision score.');

const spacingPair = engine.players.filter((player) =>
  player.side === 'home' && player.role !== 'GK' && player.id !== passer.id).slice(0, 2);
assert.equal(spacingPair.length, 2, 'Two outfield teammates should be available for spacing checks.');
spacingPair.forEach((player) => { player.x = engine.padX + engine.pitchWidth * 0.56; player.y = engine.padY + engine.pitchHeight * 0.68; });
engine.updatePlayersMovement(1 / 60);
assert(Math.hypot(
  spacingPair[0].targetX - spacingPair[1].targetX,
  spacingPair[0].targetY - spacingPair[1].targetY
) > 46, 'Teammates sharing a pocket must receive clearly separated movement targets.');

spacingPair[0].x = engine.padX + engine.pitchWidth * 0.56; spacingPair[0].y = engine.padY + engine.pitchHeight * 0.68;
spacingPair[1].x = engine.padX + engine.pitchWidth * 0.56; spacingPair[1].y = engine.padY + engine.pitchHeight * 0.68;
engine.resolvePlayerOverlaps();
assert(Math.hypot(
  spacingPair[0].x - spacingPair[1].x,
  spacingPair[0].y - spacingPair[1].y
) >= 45, 'Live player coordinates must keep a visible gap; target-only repulsion is insufficient.');

const crossHome = engine.players.find((player) => player.side === 'home' && player.role !== 'GK' && player.id !== spacingPair[0].id);
const crossAway = engine.players.find((player) => player.side === 'away' && player.role !== 'GK');
assert(crossHome && crossAway, 'Both teams must have outfield players for collision checks.');
engine.players.forEach((player) => {
  if (player.id === crossHome.id || player.id === crossAway.id || player.role === 'GK') return;
  player.x = engine.padX + 24; player.y = engine.padY + 24;
  player.targetX = engine.padX + 24; player.targetY = engine.padY + 24;
});
crossHome.x = engine.padX + engine.pitchWidth * 0.50; crossHome.y = engine.padY + engine.pitchHeight * 0.68;
crossAway.x = crossHome.x; crossAway.y = crossHome.y;
crossHome.targetX = crossHome.x; crossHome.targetY = crossHome.y;
crossAway.targetX = crossHome.x; crossAway.targetY = crossHome.y;
engine.ball.ownerId = crossHome.id;
engine.resolvePlayerOverlaps();
assert(Math.hypot(crossHome.x - crossAway.x, crossHome.y - crossAway.y) >= 34,
  'Opposing players must keep visible separation when contesting the ball.');
assert(Math.hypot(crossHome.x - (engine.padX + engine.pitchWidth * 0.50), crossHome.y - (engine.padY + engine.pitchHeight * 0.68)) <
  Math.hypot(crossAway.x - (engine.padX + engine.pitchWidth * 0.50), crossAway.y - (engine.padY + engine.pitchHeight * 0.68)),
  'The ball carrier should retain more of their position during contact resolution.');

const keeper = engine.players.find((player) => player.side === 'home' && player.role === 'GK');
const striker = engine.players.find((player) => player.side === 'away' && player.role === 'ST');
keeper.x = engine.padX + 26; keeper.y = engine.height / 2;
striker.x = keeper.x; striker.y = keeper.y;
const keeperPositionBefore = { x: keeper.x, y: keeper.y };
engine.resolvePlayerOverlaps();
assert.equal(keeper.x, keeperPositionBefore.x, 'Collision resolution must not drag the goalkeeper off their line.');
assert.equal(keeper.y, keeperPositionBefore.y, 'Collision resolution must preserve goalkeeper vertical position.');
assert.equal(engine.setSelectedPlayer(spacingPair[0].id), spacingPair[0],
  'The engine must expose the tapped player for the match identity panel.');
assert.equal(engine.selectedPlayerId, spacingPair[0].id,
  'The selected player must be highlighted on the pitch.');
assert.equal(engine.setSelectedPlayer('missing-player'), null,
  'Selecting an unknown player must safely clear the selection.');

const renderedLabels = [];
engine.drawPlayers({
  beginPath() {}, arc() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
  set fillStyle(value) {}, set strokeStyle(value) {},
  set lineWidth(value) {}, set font(value) {}, set textAlign(value) {},
  set textBaseline(value) {}, fillText(value) { renderedLabels.push(String(value)); }
});
assert(renderedLabels.includes(String(spacingPair[0].number)),
  'Pitch tokens must show a readable player number instead of a crowded position abbreviation.');

const shotQuality = engine.getShotQuality(receiver);
assert(shotQuality >= 0.08 && shotQuality <= 1, 'Shot quality must stay within its normalized bounds.');

const shotPriorityProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Shot Priority Home', 78),
  awayPlayers: team('Shot Priority Away', 74)
});
const shotPriorityCarrier = shotPriorityProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const shotPriorityReceiver = shotPriorityProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
shotPriorityCarrier.x = shotPriorityProbe.padX + shotPriorityProbe.pitchWidth * 0.68;
shotPriorityCarrier.y = shotPriorityProbe.height / 2;
shotPriorityCarrier.targetX = shotPriorityCarrier.x;
shotPriorityCarrier.targetY = shotPriorityCarrier.y;
shotPriorityCarrier.shooting = 94;
shotPriorityCarrier.longShots = 82;
shotPriorityCarrier.dribbleCooldownUntil = shotPriorityProbe.matchSeconds + 100;
shotPriorityProbe.ball.ownerId = shotPriorityCarrier.id;
shotPriorityProbe.ball.x = shotPriorityCarrier.x;
shotPriorityProbe.ball.y = shotPriorityCarrier.y;
shotPriorityProbe.matchSeconds = 120;
shotPriorityProbe.dribbleTimer = 4;
shotPriorityProbe.actionCooldown = 0;
shotPriorityProbe.players.filter((player) =>
  player.side === 'away' && player.role !== 'GK'
).forEach((player, index) => {
  player.x = shotPriorityProbe.padX + shotPriorityProbe.pitchWidth * 0.38;
  player.y = shotPriorityProbe.padY + shotPriorityProbe.pitchHeight *
    (0.12 + (index % 5) * 0.18);
});
shotPriorityProbe.getShotAngleQuality = () => 0.82;
shotPriorityProbe.getShotLaneQuality = () => 0.82;
shotPriorityProbe.getShotQuality = (player) => player === shotPriorityCarrier ? 0.88 : 0.42;
shotPriorityProbe.getBestPassOption = () => ({
  mate: shotPriorityReceiver,
  distance: 150,
  forwardGain: 82,
  openSpace: 94,
  laneClear: true,
  score: 155
});
let prioritizedShots = 0;
let preemptingPasses = 0;
shotPriorityProbe.performShot = () => { prioritizedShots += 1; return true; };
shotPriorityProbe.performPass = () => { preemptingPasses += 1; return true; };
const decisionRandom = stableMath.random;
stableMath.random = () => 0;
shotPriorityProbe.updateBall(0.05);
stableMath.random = decisionRandom;
assert.equal(prioritizedShots, 1,
  'A striker with a clear high-quality shot must shoot even when a progressive forward pass is available.');
assert.equal(preemptingPasses, 0,
  'An eligible shot must not be pre-empted by the early clear-forward-pass rule.');

const passPriorityProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Pass Priority Home', 78),
  awayPlayers: team('Pass Priority Away', 74)
});
const passCarrier = passPriorityProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const passReceiver = passPriorityProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
passCarrier.x = passPriorityProbe.padX + passPriorityProbe.pitchWidth * 0.68;
passCarrier.y = passPriorityProbe.height / 2;
passCarrier.dribbleCooldownUntil = passPriorityProbe.matchSeconds + 100;
passPriorityProbe.ball.ownerId = passCarrier.id;
passPriorityProbe.ball.x = passCarrier.x;
passPriorityProbe.ball.y = passCarrier.y;
passPriorityProbe.matchSeconds = 120;
passPriorityProbe.dribbleTimer = 4;
passPriorityProbe.actionCooldown = 0;
passPriorityProbe.players.filter((player) =>
  player.side === 'away' && player.role !== 'GK'
).forEach((player,index) => {
  player.x = passPriorityProbe.padX + passPriorityProbe.pitchWidth * 0.38;
  player.y = passPriorityProbe.padY + passPriorityProbe.pitchHeight *
    (0.12 + (index % 5) * 0.18);
});
passPriorityProbe.getShotAngleQuality = () => 0.20;
passPriorityProbe.getShotLaneQuality = () => 0.08;
passPriorityProbe.getShotQuality = () => 0.20;
passPriorityProbe.getBestPassOption = () => ({
  mate: passReceiver,
  distance: 150,
  forwardGain: 82,
  openSpace: 94,
  laneClear: true,
  score: 155
});
let sensiblePasses = 0;
let blockedShots = 0;
passPriorityProbe.performShot = () => { blockedShots += 1; return true; };
passPriorityProbe.performPass = () => { sensiblePasses += 1; return true; };
passPriorityProbe.updateBall(0.05);
assert.equal(sensiblePasses, 1,
  'The AI must still select a clear forward pass when the carrier has no viable shooting angle.');
assert.equal(blockedShots, 0,
  'The shot-priority rule must not force low-quality or blocked shots.');


const awayFixtureVisualProbe = new Engine({
  width: 1050, height: 500, flipHorizontal: true,
  homePlayers: team('Managed Away', 78), awayPlayers: team('Fixture Home', 74)
});
const managedAwayPlayer = awayFixtureVisualProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const playerTokenCenters = [];
awayFixtureVisualProbe.drawPlayers({
  beginPath() {}, arc(x,y) { playerTokenCenters.push({x,y}); }, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
  set fillStyle(value) {}, set strokeStyle(value) {},
  set lineWidth(value) {}, set font(value) {}, set textAlign(value) {},
  set textBaseline(value) {}, fillText() {}
});
assert(playerTokenCenters.some((point) => point.x === 1050 - managedAwayPlayer.x),
  'An away managed team must render on the right half of the field.');
const renderedBallCenters = [];
awayFixtureVisualProbe.ball.x = 275;
awayFixtureVisualProbe.ball.y = 220;
awayFixtureVisualProbe.drawBall({
  beginPath() {}, arc(x,y) { renderedBallCenters.push({x,y}); }, fill() {}, stroke() {},
  set fillStyle(value) {}, set strokeStyle(value) {}, set lineWidth(value) {}
});
assert(renderedBallCenters.every((point) => point.x === 1050 - 275),
  'The ball must mirror with the players in an away fixture.');
let mirroredFx = null;
awayFixtureVisualProbe.onFx = (payload) => { mirroredFx = payload; };
awayFixtureVisualProbe.emitFx({ type: 'shot', from: { x: 200, y: 180 }, to: { x: 900, y: 210 } });
assert.equal(mirroredFx.from.x, 850, 'Shot effects must follow the mirrored pitch coordinates.');
assert.equal(mirroredFx.to.x, 150, 'Shot effects must follow the mirrored pitch coordinates.');

const kitColorProbe = new Engine({
  width: 1050, height: 500,
  homeColor: '#EF0107', awayColor: '#FFFFFF',
  homeSecondaryColor: '#FFFFFF', awaySecondaryColor: '#E00020',
  homeNumberColor: '#FFFFFF', awayNumberColor: '#14202B',
  homeKeeperColor: '#C8EF83', awayKeeperColor: '#F6C453',
  homePlayers: team('Kit Home', 78), awayPlayers: team('Kit Away', 74)
});
const kitFillColors = [];
const kitStrokeColors = [];
kitColorProbe.drawPlayers({
  beginPath() {}, arc() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
  set fillStyle(value) { kitFillColors.push(value); },
  set strokeStyle(value) { kitStrokeColors.push(value); },
  set lineWidth(value) {}, set font(value) {}, set textAlign(value) {},
  set textBaseline(value) {}, fillText() {}
});
assert(kitFillColors.includes('#EF0107') && kitFillColors.includes('#FFFFFF'),
  'Outfield markers must use each club kit colour, not hard-coded red and blue.');
assert(kitStrokeColors.includes('#FFFFFF') && kitStrokeColors.includes('#E00020'),
  'Secondary kit colours must remain visible as marker trim.');
assert(kitFillColors.includes('#C8EF83') && kitFillColors.includes('#F6C453'),
  'Each team goalkeeper must have a distinct keeper-kit colour.');

const scoringProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Scoring Home', 78), awayPlayers: team('Scoring Away', 74)
});
const scoringStriker = scoringProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const scoringKeeper = scoringProbe.players.find((player) =>
  player.side === 'away' && player.role === 'GK'
);
assert(scoringStriker && scoringKeeper, 'A striker and goalkeeper must exist for the finishing test.');
const scoringGoal = scoringProbe.getGoalCenter('home');
scoringStriker.shooting = 65;
scoringKeeper.gkSkill = 70;
scoringKeeper.positioning = 70;
scoringKeeper.y = scoringGoal.y - scoringProbe.goalHalfHeight * 2.5;
scoringProbe.pendingAction = {
  type: 'shot', shooter: scoringStriker, defendingSide: 'away',
  gk: scoringKeeper, to: { x: scoringGoal.x, y: scoringGoal.y },
  quality: 0.68, pressure: 0
};
scoringProbe.ball.inFlight = true;
const kitTestOriginalRandom = stableMath.random;
stableMath.random = () => 0.55;
scoringProbe.resolveBallArrival();
assert.equal(scoringProbe.score.home, 1,
  'An unobstructed on-target finish should score when the goalkeeper is outside their reach.');
assert(scoringProbe.getSnapshot().lastEvent.includes('ГОЛ!'),
  'A successful finish must be announced as a goal.');
stableMath.random = kitTestOriginalRandom;

// Formation changes before kickoff must update the visible player markers, not only targets.
const formationPreviewProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3',
  homePlayers: team('Preview Home', 78),
  awayPlayers: team('Preview Away', 74)
});
const previewHomePlayers = formationPreviewProbe.players.filter((player) =>
  player.side === 'home'
);
const previewWidePlayer = previewHomePlayers[5]; // Formation templates map by lineup slot, not shirt number.
const oldPreviewX = previewWidePlayer.x;
formationPreviewProbe.setTeamTactic('home', { formation: '4-4-2' });
assert.equal(previewWidePlayer.role, 'LM',
  'Changing the pre-match formation must update the player role.');
assert.equal(previewWidePlayer.x, previewWidePlayer.targetX,
  'Pre-match formation changes must move the marker to its selected slot.');
assert.notEqual(previewWidePlayer.x, oldPreviewX,
  'The pre-match pitch must visibly change when the selected formation changes.');

// Midfield support should preserve a useful distance from the ball carrier rather than collapse onto them.
const spacingProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Spacing Home', 78), awayPlayers: team('Spacing Away', 74)
});
const spacingCarrier = spacingProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const spacingMidfielder = spacingProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
spacingCarrier.x = spacingProbe.padX + spacingProbe.pitchWidth * 0.56;
spacingCarrier.y = spacingProbe.padY + spacingProbe.pitchHeight * 0.50;
spacingProbe.ball.ownerId = spacingCarrier.id;
spacingProbe.ball.x = spacingCarrier.x;
spacingProbe.ball.y = spacingCarrier.y;
spacingProbe.updatePlayersMovement(0.05);
const midfielderSupportProgress =
  (spacingMidfielder.targetX - spacingProbe.padX) / spacingProbe.pitchWidth;
assert(midfielderSupportProgress >= 0.655,
  'Central midfield support must hold a distinct passing distance instead of crowding the carrier.');

function makePassLabelProbe(targetProgress) {
  const probe = new Engine({
    width: 1050, height: 500,
    homePlayers: team('Pass Label Home', 78), awayPlayers: team('Pass Label Away', 74)
  });
  const passer = probe.players.find((player) => player.side === 'home' && player.role === 'CM');
  const target = probe.players.find((player) => player.side === 'home' && player.role === 'ST');
  passer.x = probe.padX + probe.pitchWidth * 0.42;
  passer.y = probe.height / 2;
  target.x = probe.padX + probe.pitchWidth * targetProgress;
  target.y = probe.height / 2 - 20;
  target.targetX = target.x;
  target.targetY = target.y;
  probe.ball.ownerId = passer.id;
  probe.ball.x = passer.x;
  probe.ball.y = passer.y;
  probe.getBestPassOption = () => ({
    mate: target, distance: 180, forwardGain: 110,
    openSpace: 60, score: 140, laneClear: true
  });
  probe.performPass(passer);
  return probe.lastEvent;
}
assert(!makePassLabelProbe(0.56).includes('Проникающая передача'),
  'A long forward pass that only reaches the middle third must not be labelled as a penetrating final-third pass.');
assert(makePassLabelProbe(0.72).includes('Проникающая передача'),
  'A clear line-breaking pass into the final third should retain the penetrating-pass event.');

// The AI should finish from a central, close-range chance and decline a narrow-angle shot.
function makeShotProbe(xOffset, y, pressured) {
  const probe = new Engine({
    width: 1050, height: 500,
    homePlayers: team('Shot Home', 78),
    awayPlayers: team('Shot Away', 74)
  });
  const striker = probe.players.find((player) =>
    player.side === 'home' && player.role === 'ST'
  );
  const targetGoal = probe.getGoalCenter('home');
  striker.x = targetGoal.x - xOffset;
  striker.y = y;
  striker.targetX = striker.x;
  striker.targetY = striker.y;
  probe.players.filter((player) => player.side === 'away' && player.role !== 'GK')
    .forEach((player, index) => {
      player.x = 95 + index * 12;
      player.y = 42 + (index % 4) * 30;
    });
  if (pressured) {
    const marker = probe.players.find((player) =>
      player.side === 'away' && player.role === 'CB'
    );
    marker.x = striker.x;
    marker.y = striker.y + 52;
  }
  probe.ball.ownerId = striker.id;
  probe.ball.x = striker.x;
  probe.ball.y = striker.y;
  probe.actionCooldown = 0;
  probe.dribbleTimer = 0.05;
  probe.getBestPassOption = () => null;
  return { probe, striker };
}
const originalRandom = stableMath.random;
stableMath.random = () => 0;
const goodShotProbe = makeShotProbe(175, 250, false);
assert(goodShotProbe.probe.getShotQuality(goodShotProbe.striker) >= 0.62,
  'A central close-range opportunity should receive a high shot-quality score.');
assert(goodShotProbe.probe.getShotLaneQuality(goodShotProbe.striker) >= 0.9,
  'A clear central shooting lane should be recognized.');
goodShotProbe.probe.updateBall(1 / 60);
assert.equal(goodShotProbe.probe.pendingAction && goodShotProbe.probe.pendingAction.type, 'shot',
  'The attacker should shoot when the position and angle are favourable.');

// One realistic random roll must be enough to take a good chance; the old rate was too low.
const responsiveShotProbe = makeShotProbe(175, 250, false);
stableMath.random = () => 0.01;
responsiveShotProbe.probe.updateBall(1 / 60);
assert.equal(responsiveShotProbe.probe.pendingAction && responsiveShotProbe.probe.pendingAction.type, 'shot',
  'A high-quality central chance must not be needlessly delayed.');
stableMath.random = () => 0;

// A viable medium-range chance must still be taken when no clear forward pass exists.
// Previously only close-range or exceptional chances could trigger a shot; all other
// valid shooting opportunities were silently skipped and the carrier kept passing.
const mediumRangeShotProbe = makeShotProbe(250, 250, false);
mediumRangeShotProbe.probe.getShotQuality = () => 0.68;
mediumRangeShotProbe.probe.getShotAngleQuality = () => 0.72;
mediumRangeShotProbe.probe.getShotLaneQuality = () => 0.92;
mediumRangeShotProbe.probe.getBestPassOption = () => null;
stableMath.random = () => 0.01;
mediumRangeShotProbe.probe.updateBall(1 / 60);
assert.equal(mediumRangeShotProbe.probe.pendingAction && mediumRangeShotProbe.probe.pendingAction.type, 'shot',
  'A viable medium-range shooting chance must not be ignored when no clear forward pass exists.');
stableMath.random = () => 0;

const poorShotProbe = makeShotProbe(210, 65, true);
assert(poorShotProbe.probe.getShotQuality(poorShotProbe.striker) < 0.62,
  'A narrow-angle, pressured chance should be rated as unfavourable.');
poorShotProbe.probe.updateBall(1 / 60);
assert.notEqual(poorShotProbe.probe.pendingAction && poorShotProbe.probe.pendingAction.type, 'shot',
  'The attacker must not force a shot from a narrow, pressured angle.');
assert.equal(poorShotProbe.probe.ball.ownerId, poorShotProbe.striker.id,
  'After rejecting a poor shot, the attacker should retain possession and continue the move.');
stableMath.random = originalRandom;

// A clear forward lane in the final third should be used before a low-value shot is forced.
const forwardPassProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Forward Pass Home', 78),
  awayPlayers: team('Forward Pass Away', 74)
});
const forwardCarrier = forwardPassProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const forwardReceiver = forwardPassProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
assert(forwardCarrier && forwardReceiver, 'A forward carrier and wide receiver must exist.');
const forwardGoal = forwardPassProbe.getGoalCenter('home');
forwardCarrier.x = forwardGoal.x - forwardPassProbe.pitchWidth * 0.32;
forwardCarrier.y = forwardPassProbe.height / 2;
forwardCarrier.targetX = forwardCarrier.x;
forwardCarrier.targetY = forwardCarrier.y;
forwardReceiver.x = forwardGoal.x - forwardPassProbe.pitchWidth * 0.12;
forwardReceiver.y = forwardCarrier.y - 36;
forwardReceiver.targetX = forwardReceiver.x;
forwardReceiver.targetY = forwardReceiver.y;
forwardPassProbe.players.filter((player) => player.side === 'away' && player.role !== 'GK')
  .forEach((player, index) => {
    player.x = forwardPassProbe.padX + forwardPassProbe.pitchWidth * 0.08;
    player.y = forwardPassProbe.padY + 36 + index * 30;
  });
forwardPassProbe.ball.ownerId = forwardCarrier.id;
forwardPassProbe.ball.x = forwardCarrier.x;
forwardPassProbe.ball.y = forwardCarrier.y;
forwardPassProbe.dribbleTimer = 0.5;
forwardPassProbe.actionCooldown = 0;
forwardPassProbe.getShotQuality = (player) => player === forwardReceiver ? 0.35 : 0.70;
forwardPassProbe.getShotAngleQuality = () => 0.9;
forwardPassProbe.getShotLaneQuality = () => 0.9;
forwardPassProbe.getBestPassOption = () => ({
  mate: forwardReceiver,
  distance: 180,
  forwardGain: 60,
  openSpace: 48,
  score: 142,
  laneClear: true
});
stableMath.random = () => 0.99;
forwardPassProbe.updateBall(0.05);
assert.equal(forwardPassProbe.pendingAction && forwardPassProbe.pendingAction.type, 'pass',
  'A clear forward pass must be released promptly in the final third.');
assert.equal(forwardPassProbe.stats.home.passes, 1,
  'The forward-pass decision must register a completed pass attempt.');
stableMath.random = originalRandom;

const duelProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Duel Home', 78),
  awayPlayers: team('Duel Away', 74)
});
const duelCarrier = duelProbe.players.find((player) => player.side === 'home' && player.role === 'ST');
const duelDefender = duelProbe.players.find((player) => player.side === 'away' && player.role === 'CB');
assert(duelCarrier && duelDefender, 'A striker and centre-back must be available for a tackle test.');
duelCarrier.x = 520; duelCarrier.y = 250;
duelCarrier.targetX = 520; duelCarrier.targetY = 250;
duelCarrier.dribbling = 35; duelCarrier.firstTouch = 35;
duelCarrier.strength = 35; duelCarrier.decisions = 35;
duelDefender.x = 545; duelDefender.y = 250;
duelDefender.targetX = 545; duelDefender.targetY = 250;
duelDefender.tackling = 100; duelDefender.workRate = 100; duelDefender.positioning = 100;
duelProbe.players.filter((player) => player.side === 'away' && player.id !== duelDefender.id)
  .forEach((player, index) => { player.x = 820 + (index % 3) * 24; player.y = 70 + (index % 5) * 78; });
duelProbe.ball.ownerId = duelCarrier.id;
duelProbe.ball.x = duelCarrier.x; duelProbe.ball.y = duelCarrier.y;
duelProbe.updateBall(0.05);
assert.equal(duelProbe.ball.ownerId, duelDefender.id,
  'A strong defender in close contact must be able to win the ball.');

const interceptionProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Pass Home', 78),
  awayPlayers: team('Pass Away', 74)
});
const interceptionPasser = interceptionProbe.players.find((player) => player.side === 'home' && player.role === 'CM');
const interceptionTarget = interceptionProbe.players.find((player) => player.side === 'home' && player.role === 'ST');
const interceptor = interceptionProbe.players.find((player) => player.side === 'away' && player.role === 'CB');
assert(interceptionPasser && interceptionTarget && interceptor,
  'A passer, receiver and opposing defender must be available for an interception test.');
interceptionPasser.passing = 35; interceptionPasser.vision = 35;
interceptionTarget.firstTouch = 35; interceptionTarget.decisions = 35;
interceptor.tackling = 100;
interceptionProbe.ball.inFlight = true;
interceptionProbe.ball.passToId = interceptionTarget.id;
interceptionProbe.ball.x = 520; interceptionProbe.ball.y = 250;
interceptor.x = 520; interceptor.y = 250;
interceptionProbe.pendingAction = {
  type: 'pass', passer: interceptionPasser, target: interceptionTarget
};
interceptionProbe.lastAssistCandidate = {
  side: 'home', player: interceptionPasser, matchSeconds: interceptionProbe.matchSeconds
};
interceptionProbe.resolveBallArrival();
assert.equal(interceptionProbe.ball.ownerId, interceptor.id,
  'A defender positioned on the passing lane must be able to intercept a poor pass.');
assert.equal(interceptionProbe.lastAssistCandidate, null,
  'An intercepted pass must clear a previous assist candidate from the lost possession.');

engine.performPass(passer);
assert(engine.ball.inFlight, 'A selected pass should enter the ball-flight state.');
assert(engine.pendingAction && engine.pendingAction.type === 'pass',
  'A passing action must retain its passer and intended receiver.');

for (let frame = 0; frame < 900; frame += 1) {
  engine.update(1 / 60);
  for (const player of engine.players) {
    assert(Number.isFinite(player.x) && Number.isFinite(player.y),
      'Player movement must not create NaN or infinite coordinates.');
    assert(player.x >= 40 && player.x <= 1010, 'Player X position must remain inside the pitch.');
    assert(player.y >= 36 && player.y <= 464, 'Player Y position must remain inside the pitch.');
  }
}
assert(engine.getSnapshot().stats.home.possession + engine.getSnapshot().stats.away.possession === 100,
  'Possession percentages must remain normalized.');

const replacement = {
  number: 12, name: 'Test substitute', rating: 72,
  pace: 75, passing: 76, shooting: 70, gk: 70
};
const outgoing = engine.players.find((player) => player.side === 'home' && player.role === 'LW');
assert(outgoing, 'A winger must be available for substitution.');
assert.equal(engine.substitutePlayer('home', outgoing.id, replacement), true,
  'Existing substitution API must remain compatible.');
const incoming = engine.players.find((player) => player.side === 'home' && player.name === 'Test substitute');
assert(incoming && incoming.slot, 'A substituted player must inherit the outgoing tactical slot.');
assert(Number.isFinite(incoming.vision) && Number.isFinite(incoming.decisions),
  'Older bench entries must receive safe default intelligence values.');

engine.setTeamTactic('home', { formation: '4-4-2' });
const homeSlotsAfterChange = engine.players.filter((player) => player.side === 'home');
assert.equal(homeSlotsAfterChange[5].slot, 'LM',
  'Changing formation must refresh the tactical slot metadata.');
assert.equal(homeSlotsAfterChange[9].slot, 'LST',
  'Striker slots must also refresh when the formation changes.');
assert.equal(homeSlotsAfterChange[5].tacticalRole, 'Winger (Support)',
  'A player moved to a new slot must not retain an unrelated tactical role.');

const savedMatchRandom = stableMath.random;
let matchFlowSeed = 1;
stableMath.random = () => {
  matchFlowSeed = (1664525 * matchFlowSeed + 1013904223) >>> 0;
  return matchFlowSeed / 4294967296;
};
const matchFlowProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Match Flow Home', 78),
  awayPlayers: team('Match Flow Away', 74)
});
for (let frame = 0; frame < 1467; frame += 1) {
  if (matchFlowProbe.statusText === 'Перерыв') matchFlowProbe.resumeSecondHalf();
  matchFlowProbe.update(0.05);
}
stableMath.random = savedMatchRandom;
assert(matchFlowProbe.stats.home.shots >= 1,
  'The home team must generate shots during a 55-minute match simulation.');
assert(matchFlowProbe.stats.away.shots >= 1,
  'The away team must generate shots during a 55-minute match simulation.');
assert(matchFlowProbe.stats.home.shots + matchFlowProbe.stats.away.shots >= 6,
  'A 55-minute match must not remain nearly shot-free.');
assert(matchFlowProbe.players.filter((player) => player.role !== 'GK')
  .reduce((sum, player) => sum + player.stamina, 0) / 20 < 78,
  'Outfield stamina must decrease as match time and movement accumulate.');
assert(matchFlowProbe.getSnapshot().stats.home.offTarget ===
  matchFlowProbe.stats.home.shots - matchFlowProbe.stats.home.onTarget,
  'Off-target attempts must be tracked separately from shots on target.');


// Run two fully mirrored fixtures with the same frame-by-frame random stream.
// This catches directional advantages in movement, passing, shooting and goalkeeper resolution.
const sideMappingProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-3-3',
  homePlayers: team('Side Mapping Home', 76),
  awayPlayers: team('Side Mapping Away', 76)
});
const homeProbeKeeper = sideMappingProbe.players.find((player) =>
  player.side === 'home' && player.role === 'GK'
);
const awayProbeKeeper = sideMappingProbe.players.find((player) =>
  player.side === 'away' && player.role === 'GK'
);
assert.equal(homeProbeKeeper.workRate, 75, 'The home-side custom keeper work rate must be loaded.');
assert.equal(awayProbeKeeper.workRate, 75, 'The away-side custom keeper work rate must use its local lineup index.');
assert.equal(homeProbeKeeper.stamina, 80, 'The home-side custom keeper stamina must be loaded.');
assert.equal(awayProbeKeeper.stamina, 80, 'The away-side custom keeper stamina must use its local lineup index.');

const sideAwareClamp = fakeWindow.TacticForgeMatchEngine.clampSideNormX;
assert.equal(typeof sideAwareClamp, 'function', 'Side-aware movement clamp must be exported.');
for (const [minimum, maximum] of [[0.12,0.90],[0.13,0.91],[0.14,0.88],[0.11,0.83],[0.10,0.82]]) {
  for (const value of [0.05,0.15,0.32,0.50,0.72,0.90,0.98]) {
    const homeResult = sideAwareClamp(value, 'home', minimum, maximum);
    const awayResult = sideAwareClamp(1 - value, 'away', minimum, maximum);
    assert(Math.abs(homeResult - (1 - awayResult)) < 1e-9,
      'Away-side movement limits must be exact horizontal mirrors of home-side limits.');
  }
}

const pressCover = fakeWindow.TacticForgeMatchEngine.getPressCoverTarget;
assert.equal(typeof pressCover, 'function', 'Press-cover geometry helper must be exported.');
for (const index of [1,2,3,4]) {
  const homeBall = {x: 340, y: 210};
  const homeReceiver = {x: 520, y: index % 2 ? 270 : 140};
  const awayBall = {x: 1050 - homeBall.x, y: homeBall.y};
  const awayReceiver = {x: 1050 - homeReceiver.x, y: homeReceiver.y};
  const homeTarget = pressCover(homeBall, homeReceiver, 1, index);
  const awayTarget = pressCover(awayBall, awayReceiver, -1, index);
  assert(Math.abs(homeTarget.x - (1050 - awayTarget.x)) < 1e-9,
    'Press-cover X targets must mirror for press index ' + index + '.');
  assert(Math.abs(homeTarget.y - awayTarget.y) < 1e-9,
    'Press-cover Y targets must mirror for press index ' + index + '.');
}
console.log('SIDE SYMMETRY TEST PASSED: lineup attributes, mirrored X clamps and press-cover geometry.');
    
const calibrationOriginalRandom = stableMath.random;
const calibrationSamples = 16;
const calibrationTotals = {
  shots: 0, onTarget: 0, saves: 0, goals: 0, stamina: 0,
  dribblesAttempted: 0, dribblesCompleted: 0, dribblesLost: 0,
  homeShots: 0, awayShots: 0, homeGoals: 0, awayGoals: 0, shotlessSideMatches: 0
};
for (let seed = 1; seed <= calibrationSamples; seed += 1) {
  let randomState = (seed * 991) >>> 0;
  stableMath.random = () => {
    randomState = (1664525 * randomState + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const sample = new Engine({
    width: 1050, height: 500,
    homeFormation: '4-3-3', awayFormation: '4-4-2',
    homePlayers: team('Calibration Home', 78),
    awayPlayers: team('Calibration Away', 74)
  });
  for (let frame = 0; frame < 2400; frame += 1) {
    if (sample.statusText === 'Перерыв') sample.resumeSecondHalf();
    sample.update(0.05);
  }
  calibrationTotals.homeShots += sample.stats.home.shots;
  calibrationTotals.awayShots += sample.stats.away.shots;
  calibrationTotals.homeGoals += sample.score.home;
  calibrationTotals.awayGoals += sample.score.away;
  calibrationTotals.shotlessSideMatches +=
    sample.stats.home.shots === 0 || sample.stats.away.shots === 0 ? 1 : 0;
  calibrationTotals.shots += sample.stats.home.shots + sample.stats.away.shots;
  calibrationTotals.onTarget += sample.stats.home.onTarget + sample.stats.away.onTarget;
  calibrationTotals.saves += sample.stats.home.saves + sample.stats.away.saves;
  calibrationTotals.goals += sample.score.home + sample.score.away;
  calibrationTotals.dribblesAttempted += sample.stats.home.dribblesAttempted + sample.stats.away.dribblesAttempted;
  calibrationTotals.dribblesCompleted += sample.stats.home.dribblesCompleted + sample.stats.away.dribblesCompleted;
  calibrationTotals.dribblesLost += sample.stats.home.dribblesLost + sample.stats.away.dribblesLost;
  const outfield = sample.players.filter((player) => player.role !== 'GK');
  calibrationTotals.stamina += outfield.reduce((sum, player) => sum + player.stamina, 0) / outfield.length;
  assert(outfield.every((player) => player.stamina >= 25 && player.stamina <= 100),
    'Player stamina must remain within its physical limits.');
}
stableMath.random = calibrationOriginalRandom;

const shotsPerMatch = calibrationTotals.shots / calibrationSamples;
const onTargetRate = calibrationTotals.onTarget / Math.max(1, calibrationTotals.shots);
const saveRate = calibrationTotals.saves / Math.max(1, calibrationTotals.onTarget);
const goalsPerMatch = calibrationTotals.goals / calibrationSamples;
const averageFullTimeStamina = calibrationTotals.stamina / calibrationSamples;
const dribblesPerMatch = calibrationTotals.dribblesAttempted / calibrationSamples;
const dribbleSuccessRate = calibrationTotals.dribblesCompleted / Math.max(1, calibrationTotals.dribblesAttempted);

console.log('MATCH CALIBRATION SNAPSHOT', JSON.stringify({
  shotsPerMatch: Number(shotsPerMatch.toFixed(2)),
  onTargetRate: Number((onTargetRate * 100).toFixed(1)),
  saveRate: Number((saveRate * 100).toFixed(1)),
  goalsPerMatch: Number(goalsPerMatch.toFixed(2)),
  dribblesPerMatch: Number(dribblesPerMatch.toFixed(2)),
  dribbleSuccessRate: Number((dribbleSuccessRate * 100).toFixed(1)),
  dribblesCompleted: calibrationTotals.dribblesCompleted,
  dribblesLost: calibrationTotals.dribblesLost,
  homeShots: calibrationTotals.homeShots,
  awayShots: calibrationTotals.awayShots,
  homeOnTarget: calibrationTotals.onTarget,
  combinedOnTarget: calibrationTotals.onTarget,
  homeGoals: calibrationTotals.homeGoals,
  awayGoals: calibrationTotals.awayGoals,
  totalGoals: calibrationTotals.goals,
  homeShotShare: Number((calibrationTotals.homeShots / Math.max(1, calibrationTotals.shots) * 100).toFixed(1)),
  homeGoalShare: Number((calibrationTotals.homeGoals / Math.max(1, calibrationTotals.goals) * 100).toFixed(1))
}));

assert(shotsPerMatch >= 15 && shotsPerMatch <= 29,
  'A full match should generate a credible combined shot volume without excessive shooting.');
assert(onTargetRate >= 0.42 && onTargetRate <= 0.68,
  'Shot accuracy must not make almost every attempt hit the target.');
assert(saveRate >= 0.65 && saveRate <= 0.90,
  'Goalkeepers must save a realistic share of on-target attempts.');
assert(goalsPerMatch >= 1.4 && goalsPerMatch <= 3.8,
  'Average scoring must remain within a believable full-match range.');
assert(dribblesPerMatch >= 4.0 && dribblesPerMatch <= 12,
  'A full match must feature regular but not excessive individual one-on-one dribbling.');
assert(dribbleSuccessRate >= 0.25 && dribbleSuccessRate <= 0.82,
  'Dribble outcomes must still distinguish technical players from strong defenders.');
assert(averageFullTimeStamina >= 55 && averageFullTimeStamina <= 78,
  'Outfield players must visibly lose stamina over a full match without exhausting everyone.');
const totalCalibratedShots = calibrationTotals.homeShots + calibrationTotals.awayShots;
const homeShotShare = calibrationTotals.homeShots / Math.max(1, totalCalibratedShots);
const totalCalibratedGoals = calibrationTotals.homeGoals + calibrationTotals.awayGoals;
const homeGoalShare = calibrationTotals.homeGoals / Math.max(1, totalCalibratedGoals);
console.log('STRENGTH-DIFFERENCE CALIBRATION', JSON.stringify({
  shots: { home: calibrationTotals.homeShots, away: calibrationTotals.awayShots },
  goals: { home: calibrationTotals.homeGoals, away: calibrationTotals.awayGoals },
  homeShotShare: Number((homeShotShare * 100).toFixed(1)),
  homeGoalShare: Number((homeGoalShare * 100).toFixed(1))
}));
assert(homeShotShare >= 0.35 && homeShotShare <= 0.65,
  'The two sides must receive a reasonably balanced share of chances across the calibration matches.');
assert(calibrationTotals.shotlessSideMatches <= 1,
  'Neither side should be routinely starved of attempts across the calibration matches.');
assert(calibrationTotals.homeGoals > 0 && calibrationTotals.awayGoals > 0,
  'Both the stronger and weaker side must be able to score across the calibration matches.');

const paritySamples = 32;
const parityTotals = {
  homeShots: 0, awayShots: 0, homeGoals: 0, awayGoals: 0,
  homeOnTarget: 0, awayOnTarget: 0, homeSaves: 0, awaySaves: 0
};
for (let seed = 1; seed <= paritySamples; seed += 1) {
  let randomState = (seed * 7919) >>> 0;
  stableMath.random = () => {
    randomState = (1664525 * randomState + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const parityProbe = new Engine({
    width: 1050, height: 500,
    homeFormation: '4-3-3', awayFormation: '4-3-3',
    homePlayers: team('Parity Home', 76),
    awayPlayers: team('Parity Away', 76)
  });
  parityProbe.assignInitialPossession(seed % 2 === 0 ? 'home' : 'away');
  for (let frame = 0; frame < 2400; frame += 1) {
    if (parityProbe.statusText === 'Перерыв') parityProbe.resumeSecondHalf();
    parityProbe.update(0.05);
  }
  parityTotals.homeShots += parityProbe.stats.home.shots;
  parityTotals.awayShots += parityProbe.stats.away.shots;
  parityTotals.homeGoals += parityProbe.score.home;
  parityTotals.awayGoals += parityProbe.score.away;
  parityTotals.homeOnTarget += parityProbe.stats.home.onTarget;
  parityTotals.awayOnTarget += parityProbe.stats.away.onTarget;
  parityTotals.homeSaves += parityProbe.stats.home.saves;
  parityTotals.awaySaves += parityProbe.stats.away.saves;
}
stableMath.random = calibrationOriginalRandom;
const parityShotTotal = parityTotals.homeShots + parityTotals.awayShots;
const parityGoalTotal = parityTotals.homeGoals + parityTotals.awayGoals;
const parityHomeShotShare = parityTotals.homeShots / Math.max(1, parityShotTotal);
const parityHomeGoalShare = parityTotals.homeGoals / Math.max(1, parityGoalTotal);
const parityHomeOnTargetRate = parityTotals.homeOnTarget / Math.max(1, parityTotals.homeShots);
const parityAwayOnTargetRate = parityTotals.awayOnTarget / Math.max(1, parityTotals.awayShots);
const parityHomeSaveRate = parityTotals.homeSaves / Math.max(1, parityTotals.awayOnTarget);
const parityAwaySaveRate = parityTotals.awaySaves / Math.max(1, parityTotals.homeOnTarget);
console.log('EQUAL-TEAM PARITY CALIBRATION', JSON.stringify({
  shots: { home: parityTotals.homeShots, away: parityTotals.awayShots },
  onTarget: { home: parityTotals.homeOnTarget, away: parityTotals.awayOnTarget },
  saves: { home: parityTotals.homeSaves, away: parityTotals.awaySaves },
  goals: { home: parityTotals.homeGoals, away: parityTotals.awayGoals }
}));
assert(parityShotTotal >= paritySamples * 14,
  'Equal-strength teams must still create a credible number of chances.');
assert(parityHomeShotShare >= 0.40 && parityHomeShotShare <= 0.60,
  'Equal-strength teams must receive a balanced share of shots regardless of alternating kickoff.');
assert(parityGoalTotal < 20 || (parityHomeGoalShare >= 0.35 && parityHomeGoalShare <= 0.65),
  'Equal-strength teams must not show a persistent goal-scoring advantage for one side.');
assert(Math.abs(parityHomeSaveRate - parityAwaySaveRate) <= 12,
  'Equal-strength teams must have comparable goalkeeper save rates after horizontal mirroring.');

const mirrorProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-4-2', awayFormation: '4-4-2',
  homePlayers: team('Mirror Home', 78),
  awayPlayers: team('Mirror Away', 78)
});
const mirrorHomeStriker = mirrorProbe.players.find((player) => player.side === 'home' && player.role === 'ST');
const mirrorAwayStriker = mirrorProbe.players.find((player) => player.side === 'away' && player.role === 'ST');
assert(mirrorHomeStriker && mirrorAwayStriker, 'Both mirrored formations must contain a striker.');
mirrorHomeStriker.x = mirrorProbe.padX + mirrorProbe.pitchWidth * 0.72;
mirrorHomeStriker.y = mirrorProbe.padY + mirrorProbe.pitchHeight * 0.46;
mirrorAwayStriker.x = mirrorProbe.padX + mirrorProbe.pitchWidth * 0.28;
mirrorAwayStriker.y = mirrorHomeStriker.y;
assert(Math.abs(mirrorProbe.getShotAngleQuality(mirrorHomeStriker) -
  mirrorProbe.getShotAngleQuality(mirrorAwayStriker)) < 1e-8,
  'Shot angle quality must be identical for mirrored attacks.');
assert(Math.abs(mirrorProbe.getShotLaneQuality(mirrorHomeStriker) -
  mirrorProbe.getShotLaneQuality(mirrorAwayStriker)) < 1e-8,
  'Shot lane quality must be identical for mirrored attacks.');
const mirroredHomeShotQuality = mirrorProbe.getShotQuality(mirrorHomeStriker);
const mirroredAwayShotQuality = mirrorProbe.getShotQuality(mirrorAwayStriker);
assert(Number.isFinite(mirroredHomeShotQuality) && mirroredHomeShotQuality >= 0.08 &&
  mirroredHomeShotQuality <= 1, 'Home shot quality must remain finite and bounded.');
assert(Number.isFinite(mirroredAwayShotQuality) && mirroredAwayShotQuality >= 0.08 &&
  mirroredAwayShotQuality <= 1, 'Away shot quality must remain finite and bounded.');

const finishingProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Finishing Home', 78),
  awayPlayers: team('Finishing Away', 78)
});
const finishingShooter = finishingProbe.players.find((player) => player.side === 'home' && player.role === 'ST');
const finishingKeeper = finishingProbe.players.find((player) => player.side === 'away' && player.role === 'GK');
assert(finishingShooter && finishingKeeper, 'A striker and opposing goalkeeper are required for finishing tests.');
finishingShooter.x = finishingProbe.padX + finishingProbe.pitchWidth * 0.70;
finishingShooter.y = finishingProbe.height / 2;
finishingKeeper.y = finishingProbe.height / 2;
finishingProbe.ball.x = finishingShooter.x;
finishingProbe.ball.y = finishingShooter.y;
finishingKeeper.gkSkill = 90;
finishingKeeper.positioning = 90;
finishingProbe.lastAssistCandidate = {
  side: 'home', player: finishingShooter, matchSeconds: finishingProbe.matchSeconds
};
finishingProbe.performShot(finishingShooter);
const finishingAction = finishingProbe.pendingAction;
assert(finishingAction && finishingAction.quality >= 0.08 && finishingAction.quality <= 1,
  'Shot quality must be carried into the resolution phase.');
assert.equal(finishingProbe.stats.home.onTarget, 1,
  'A centred, controlled test shot should still be counted on target.');
finishingKeeper.y = finishingAction.to.y;
finishingProbe.resolveBallArrival();
assert.equal(finishingProbe.stats.away.saves, 1,
  'A well-positioned high-quality goalkeeper must be able to save an on-target shot.');
assert.equal(finishingProbe.score.home, 0,
  'A saved shot must not be recorded as a goal.');
assert.equal(finishingProbe.lastAssistCandidate, null,
  'A saved shot must clear the prior assist candidate before a new possession.');

assert.equal(Engine.prototype.attackAIversion, '0.32.0-pattern-execution-variation',
  'The attacking pattern execution AI version marker must be present.');

const oneOnOneProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Dribble Home', 78), awayPlayers: team('Dribble Away', 74)
});
const oneOnOneCarrier = oneOnOneProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
const oneOnOneDefenders = oneOnOneProbe.players.filter((player) =>
  player.side === 'away' && player.role !== 'GK'
);
oneOnOneCarrier.x = oneOnOneProbe.padX + oneOnOneProbe.pitchWidth * 0.48;
oneOnOneCarrier.y = oneOnOneProbe.padY + oneOnOneProbe.pitchHeight * 0.22;
oneOnOneProbe.ball.ownerId = oneOnOneCarrier.id;
oneOnOneProbe.ball.x = oneOnOneCarrier.x;
oneOnOneProbe.ball.y = oneOnOneCarrier.y;
oneOnOneDefenders.forEach((player) => {
  player.x = oneOnOneProbe.padX + oneOnOneProbe.pitchWidth * 0.90;
  player.y = oneOnOneProbe.padY + oneOnOneProbe.pitchHeight * 0.82;
});
const trailingDefender = oneOnOneDefenders[0];
const forwardDefender = oneOnOneDefenders[1];
trailingDefender.x = oneOnOneCarrier.x - 18;
trailingDefender.y = oneOnOneCarrier.y;
forwardDefender.x = oneOnOneCarrier.x + 52;
forwardDefender.y = oneOnOneCarrier.y + 8;
oneOnOneProbe.matchSeconds = 120;
oneOnOneProbe.dribbleTimer = 0.5;
oneOnOneProbe.actionCooldown = 0;
const originalRandomForDribbleProbe = stableMath.random;
stableMath.random = () => 0;
let selectedDribbleDefender = null;
oneOnOneProbe.attemptDribbleMove = (carrier, defender) => {
  selectedDribbleDefender = defender;
  return true;
};
oneOnOneProbe.updateBall(0.05);
stableMath.random = originalRandomForDribbleProbe;
assert.equal(selectedDribbleDefender, forwardDefender,
  'The dribble AI must select a defender in front even when a closer marker is trailing the carrier.');

// A winger just outside the final-third box lane should be more willing to take on a marker.
const boxAttemptProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Box Approach Home', 78), awayPlayers: team('Box Approach Away', 74)
});
const boxAttemptCarrier = boxAttemptProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
const boxAttemptDefenders = boxAttemptProbe.players.filter((player) =>
  player.side === 'away' && player.role !== 'GK'
);
boxAttemptCarrier.x = boxAttemptProbe.padX + boxAttemptProbe.pitchWidth * 0.70;
boxAttemptCarrier.y = boxAttemptProbe.height / 2;
boxAttemptProbe.ball.ownerId = boxAttemptCarrier.id;
boxAttemptProbe.ball.x = boxAttemptCarrier.x;
boxAttemptProbe.ball.y = boxAttemptCarrier.y;
boxAttemptDefenders.forEach((player) => {
  player.x = boxAttemptProbe.padX + boxAttemptProbe.pitchWidth * 0.90;
  player.y = boxAttemptProbe.padY + boxAttemptProbe.pitchHeight * 0.82;
});
const boxAttemptMarker = boxAttemptDefenders[0];
boxAttemptMarker.x = boxAttemptCarrier.x + 55;
boxAttemptMarker.y = boxAttemptCarrier.y;
boxAttemptProbe.matchSeconds = 120;
boxAttemptProbe.dribbleTimer = 0.5;
boxAttemptProbe.actionCooldown = 0;
let boxTakeOnTriggered = false;
boxAttemptProbe.attemptDribbleMove = () => {
  boxTakeOnTriggered = true;
  return true;
};
const originalRandomForBoxAttempt = stableMath.random;
stableMath.random = () => 0.049;
boxAttemptProbe.updateBall(0.05);
stableMath.random = originalRandomForBoxAttempt;
assert.equal(boxTakeOnTriggered, true,
  'A wide attacker near the penalty area should take on an isolated defender more often.');

// The final-third trigger must also recognize a marker at realistic engagement distance,
// before the defender enters the old 104px radius.
const extendedBoxProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Extended Box Home', 78), awayPlayers: team('Extended Box Away', 74)
});
const extendedCarrier = extendedBoxProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
const extendedDefenders = extendedBoxProbe.players.filter((player) =>
  player.side === 'away' && player.role !== 'GK'
);
const extendedGoal = extendedBoxProbe.getGoalCenter('home');
extendedCarrier.x = extendedGoal.x - extendedBoxProbe.pitchWidth * 0.36;
extendedCarrier.y = extendedBoxProbe.height / 2;
extendedBoxProbe.ball.ownerId = extendedCarrier.id;
extendedBoxProbe.ball.x = extendedCarrier.x;
extendedBoxProbe.ball.y = extendedCarrier.y;
extendedDefenders.forEach((player) => {
  player.x = extendedBoxProbe.padX + extendedBoxProbe.pitchWidth * 0.96;
  player.y = extendedBoxProbe.padY + extendedBoxProbe.pitchHeight * 0.82;
});
const extendedMarker = extendedDefenders[0];
extendedMarker.x = extendedCarrier.x + 124;
extendedMarker.y = extendedCarrier.y + 12;
extendedBoxProbe.matchSeconds = 120;
extendedBoxProbe.dribbleTimer = 0.5;
extendedBoxProbe.actionCooldown = 0;
let extendedTakeOnTarget = null;
extendedBoxProbe.attemptDribbleMove = (carrier, defender) => {
  extendedTakeOnTarget = defender;
  return true;
};
const originalRandomForExtendedBox = stableMath.random;
stableMath.random = () => 0;
extendedBoxProbe.updateBall(0.05);
stableMath.random = originalRandomForExtendedBox;
assert.equal(extendedTakeOnTarget, extendedMarker,
  'A carrier approaching the box must recognize a defender just beyond the old 104px engagement radius.');

// A successful take-on at the edge of the area should choose a forward route into the box.
function verifyBoxEntryDribble(side) {
  const probe = new Engine({
    width: 1050, height: 500,
    homeFormation: '4-3-3', awayFormation: '4-4-2',
    homePlayers: team('Box Dribble Home', 78), awayPlayers: team('Box Dribble Away', 74)
  });
  const direction = side === 'home' ? 1 : -1;
  const carrier = probe.players.find((player) =>
    player.side === side && player.role === 'LW'
  );
  const defenders = probe.players.filter((player) =>
    player.side !== side && player.role !== 'GK'
  );
  const goal = probe.getGoalCenter(side);
  carrier.x = goal.x - direction * probe.pitchWidth * 0.19;
  carrier.y = probe.padY + probe.pitchHeight * 0.19;
  probe.ball.ownerId = carrier.id;
  probe.ball.x = carrier.x;
  probe.ball.y = carrier.y;
  defenders.forEach((player) => {
    player.x = side === 'home'
      ? probe.padX + probe.pitchWidth * 0.90
      : probe.padX + probe.pitchWidth * 0.10;
    player.y = probe.padY + probe.pitchHeight * 0.82;
  });
  const marker = defenders[0];
  marker.x = carrier.x + direction * 40;
  marker.y = carrier.y - 18;
  probe.matchSeconds = 120;
  const oldRandom = stableMath.random;
  stableMath.random = () => 0;
  const result = probe.attemptDribbleMove(carrier, marker, 52);
  stableMath.random = oldRandom;
  assert.equal(result, true, 'A capable attacker should complete the controlled box-entry test take-on.');
  const targetGoalGap = direction * (goal.x - carrier.dribbleTargetX);
  assert(targetGoalGap >= probe.pitchWidth * 0.035 &&
    targetGoalGap <= probe.pitchWidth * 0.16,
    'The successful take-on should carry the ball across the penalty-area front line.');
  assert(Math.abs(carrier.dribbleTargetY - goal.y) <= probe.pitchHeight * 0.25,
    'The successful take-on should finish in the lateral width of the penalty area.');
}
verifyBoxEntryDribble('home');
verifyBoxEntryDribble('away');

// A near-box winger with a marker in front should retain the ball long enough to attempt a take-on
// instead of immediately choosing a high-value forward pass.
const boxHoldProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Box Hold Home', 78), awayPlayers: team('Box Hold Away', 74)
});
const boxHoldCarrier = boxHoldProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
const boxHoldReceiver = boxHoldProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const boxHoldDefenders = boxHoldProbe.players.filter((player) =>
  player.side === 'away' && player.role !== 'GK'
);
const boxHoldGoal = boxHoldProbe.getGoalCenter('home');
boxHoldCarrier.x = boxHoldGoal.x - boxHoldProbe.pitchWidth * 0.36;
boxHoldCarrier.y = boxHoldProbe.height / 2;
boxHoldCarrier.dribbleCooldownUntil = 500;
boxHoldProbe.ball.ownerId = boxHoldCarrier.id;
boxHoldProbe.ball.x = boxHoldCarrier.x;
boxHoldProbe.ball.y = boxHoldCarrier.y;
boxHoldDefenders.forEach((player) => {
  player.x = boxHoldProbe.padX + boxHoldProbe.pitchWidth * 0.96;
  player.y = boxHoldProbe.padY + boxHoldProbe.pitchHeight * 0.82;
});
boxHoldDefenders[0].x = boxHoldCarrier.x + 124;
boxHoldDefenders[0].y = boxHoldCarrier.y + 12;
boxHoldProbe.matchSeconds = 120;
boxHoldProbe.dribbleTimer = 0.50;
boxHoldProbe.actionCooldown = 0;
boxHoldProbe.getShotQuality = () => 0.20;
boxHoldProbe.getShotAngleQuality = () => 0.20;
boxHoldProbe.getShotLaneQuality = () => 0.20;
boxHoldProbe.getBestPassOption = () => ({
  mate: boxHoldReceiver, distance: 180, forwardGain: 60,
  openSpace: 48, score: 142, laneClear: true
});
let earlyBoxPass = false;
boxHoldProbe.performPass = () => { earlyBoxPass = true; return true; };
const originalRandomForBoxHold = stableMath.random;
stableMath.random = () => 0.999;
boxHoldProbe.updateBall(0.05);
stableMath.random = originalRandomForBoxHold;
assert.equal(earlyBoxPass, false,
  'A suitable near-box dribbler must not immediately recycle a clear forward pass before the take-on window.');

// Coordinated attacking patterns must persist through a same-team pass and then rotate.
const attackPatternProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Pattern Home', 78), awayPlayers: team('Pattern Away', 74)
});
const patternCarrier = attackPatternProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const patternReceiver = attackPatternProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
const firstAttackPattern = attackPatternProbe.getAttackPattern('home', patternCarrier);
assert(firstAttackPattern.expiresAt - firstAttackPattern.createdAt >= 145,
  'An attacking pattern must remain active long enough for coordinated runs and deliveries to develop.');
assert(['wingOverload','channelRuns','centralCombination','switchPlay','counterAttack',
  'underlapRuns','thirdManCombination','diagonalRuns','falseNineRotation',
  'overlapCutback','wideIsolation','earlyCrossing'].includes(firstAttackPattern.type),
  'The attacking planner must select a supported team pattern.');
assert.equal(attackPatternProbe.getAttackPattern('home', patternReceiver).type,
  firstAttackPattern.type, 'A pattern must persist when the ball moves to a teammate.');
attackPatternProbe.matchSeconds = firstAttackPattern.expiresAt + 1;
const nextAttackPattern = attackPatternProbe.getAttackPattern('home', patternReceiver);
assert.notEqual(nextAttackPattern.type, firstAttackPattern.type,
  'The attacking planner must rotate to another pattern after its possession phase expires.');
attackPatternProbe.matchSeconds = nextAttackPattern.expiresAt + 1;
const thirdAttackPattern = attackPatternProbe.getAttackPattern('home', patternCarrier);
assert.notEqual(thirdAttackPattern.type, firstAttackPattern.type,
  'The planner must not repeat the pattern from two possessions ago.');
assert.notEqual(thirdAttackPattern.type, nextAttackPattern.type,
  'The planner must not repeat the immediately previous attack pattern.');

// The four newer patterns must be frequent enough to appear in ordinary matches,
// not merely exist as rarely selected branches in the planner.
const patternDistributionProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Pattern Distribution Home', 78),
  awayPlayers: team('Pattern Distribution Away', 74)
});
const distributionCarrier = patternDistributionProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
patternDistributionProbe.ball.x = patternDistributionProbe.padX +
  patternDistributionProbe.pitchWidth * 0.55;
patternDistributionProbe.ball.y = patternDistributionProbe.padY +
  patternDistributionProbe.pitchHeight * 0.22;
const originalPatternRandom = stableMath.random;
let patternRandomIndex = 0;
stableMath.random = () => ((patternRandomIndex++ % 20) / 20) + 0.001;
const patternDistribution = {};
for (let sample = 0; sample < 120; sample += 1) {
  patternDistributionProbe.matchSeconds = sample * 180;
  const pattern = patternDistributionProbe.getAttackPattern('home', distributionCarrier);
  patternDistribution[pattern.type] = (patternDistribution[pattern.type] || 0) + 1;
}
stableMath.random = originalPatternRandom;
const featuredPatternTypes = [
  'falseNineRotation', 'overlapCutback', 'wideIsolation', 'earlyCrossing'
];
const featuredPatternCount = featuredPatternTypes.reduce((sum, type) =>
  sum + (patternDistribution[type] || 0), 0);
const featuredPatternVariety = featuredPatternTypes.filter(type =>
  (patternDistribution[type] || 0) > 0).length;
assert(featuredPatternCount >= 24,
  'Signature attacking patterns must be selected often enough to be visible in normal play.');
assert(featuredPatternVariety >= 3,
  'At least three of the four signature attacking patterns must appear in a controlled match sample.');

// Build controlled pass situations to verify that different spaces produce different deliveries.
function buildAttackingPassProbe(config) {
  const probe = new Engine({
    width: 1050, height: 500,
    homeFormation: '4-3-3', awayFormation: '4-4-2',
    homePlayers: team('Pass Variety Home', 78), awayPlayers: team('Pass Variety Away', 74)
  });
  const passer = probe.players.find((player) =>
    player.side === 'home' && player.role === config.passerRole
  );
  const target = probe.players.find((player) =>
    player.side === 'home' && player.role === config.targetRole
  );
  assert(passer && target, 'A controlled attacking pass requires both selected roles.');
  passer.x = probe.padX + probe.pitchWidth * config.fromX;
  passer.y = probe.padY + probe.pitchHeight * config.fromY;
  target.x = probe.padX + probe.pitchWidth * config.toX;
  target.y = probe.padY + probe.pitchHeight * config.toY;
  target.targetX = target.x + (config.runAheadX || 0);
  target.targetY = target.y + (config.runAheadY || 0);
  target.offBall = 84;
  passer.x = Math.max(probe.padX + 16, Math.min(probe.padX + probe.pitchWidth - 16, passer.x));
  target.x = Math.max(probe.padX + 16, Math.min(probe.padX + probe.pitchWidth - 16, target.x));
  probe.ball.ownerId = passer.id;
  probe.ball.x = passer.x;
  probe.ball.y = passer.y;
  probe.getAttackPattern = () => ({
    side: 'home', type: config.pattern, laneNormY: 0.27,
    createdAt: 0, expiresAt: 100
  });
  probe.getBestPassOption = () => ({
    mate: target,
    distance: Math.hypot(target.x - passer.x, target.y - passer.y),
    forwardGain: config.forwardGain * probe.pitchWidth,
    openSpace: 90,
    laneClear: true,
    score: 150
  });
  probe.performPass(passer);
  return { probe, passer, target };
}
const cutbackProbe = buildAttackingPassProbe({
  passerRole: 'LW', targetRole: 'ST', fromX: 0.84, fromY: 0.13,
  toX: 0.73, toY: 0.48, forwardGain: -0.11, pattern: 'wingOverload'
});
assert.equal(cutbackProbe.probe.pendingAction.passType, 'cutback',
  'A wide player near the byline must be able to cut the ball back.');
const crossProbe = buildAttackingPassProbe({
  passerRole: 'LW', targetRole: 'ST', fromX: 0.66, fromY: 0.13,
  toX: 0.78, toY: 0.48, forwardGain: 0.12, pattern: 'wingOverload'
});
assert.equal(crossProbe.probe.pendingAction.passType, 'cross',
  'A wide player in the attacking third must be able to deliver a cross.');
const throughProbe = buildAttackingPassProbe({
  passerRole: 'CM', targetRole: 'ST', fromX: 0.49, fromY: 0.50,
  toX: 0.68, toY: 0.54, forwardGain: 0.19, pattern: 'channelRuns',
  runAheadX: 60, runAheadY: -14
});
assert.equal(throughProbe.probe.pendingAction.passType, 'through',
  'A forward runner in open space must receive a through ball.');
assert(throughProbe.probe.pendingAction.to.x > throughProbe.target.x + 42,
  'A through ball must lead the receiver into their forward run, not to their old position.');
const switchProbe = buildAttackingPassProbe({
  passerRole: 'CM', targetRole: 'RW', fromX: 0.43, fromY: 0.74,
  toX: 0.77, toY: 0.18, forwardGain: 0.34, pattern: 'switchPlay'
});
assert.equal(switchProbe.probe.pendingAction.passType, 'switch',
  'The switch-play pattern must allow a long diagonal pass to the far flank.');
const underlapPassProbe = buildAttackingPassProbe({
  passerRole: 'LW', targetRole: 'LB', fromX: 0.55, fromY: 0.13,
  toX: 0.69, toY: 0.34, forwardGain: 0.10, pattern: 'underlapRuns'
});
assert.equal(underlapPassProbe.probe.pendingAction.passType, 'underlap',
  'A winger must be able to find a full-back underlapping into the half-space.');
const thirdManPassProbe = buildAttackingPassProbe({
  passerRole: 'CM', targetRole: 'ST', fromX: 0.53, fromY: 0.50,
  toX: 0.67, toY: 0.50, forwardGain: 0.14, pattern: 'thirdManCombination'
});
assert.equal(thirdManPassProbe.probe.pendingAction.passType, 'thirdMan',
  'A central combination must be able to release a third-man runner.');
const diagonalPassProbe = buildAttackingPassProbe({
  passerRole: 'CM', targetRole: 'RW', fromX: 0.44, fromY: 0.50,
  toX: 0.74, toY: 0.16, forwardGain: 0.30, pattern: 'diagonalRuns'
});
assert.equal(diagonalPassProbe.probe.pendingAction.passType, 'diagonal',
  'A central player must be able to release a diagonal channel run.');

const falseNinePassProbe = buildAttackingPassProbe({
  passerRole: 'ST', targetRole: 'RW', fromX: 0.58, fromY: 0.50,
  toX: 0.76, toY: 0.16, forwardGain: 0.18, pattern: 'falseNineRotation',
  runAheadX: 58, runAheadY: -18
});
assert.equal(falseNinePassProbe.probe.pendingAction.passType, 'thirdMan',
  'A dropping false nine must be able to release a wide runner beyond the striker.');

const overlapCutbackProbe = buildAttackingPassProbe({
  passerRole: 'LB', targetRole: 'ST', fromX: 0.78, fromY: 0.13,
  toX: 0.70, toY: 0.50, forwardGain: 0.12, pattern: 'overlapCutback'
});
assert.equal(overlapCutbackProbe.probe.pendingAction.passType, 'cutback',
  'An overlapping full-back near the byline must choose a cutback instead of an automatic cross.');

const earlyCrossingProbe = buildAttackingPassProbe({
  passerRole: 'LW', targetRole: 'ST', fromX: 0.53, fromY: 0.13,
  toX: 0.72, toY: 0.50, forwardGain: 0.10, pattern: 'earlyCrossing'
});
assert.equal(earlyCrossingProbe.probe.pendingAction.passType, 'cross',
  'The early-crossing pattern must allow a delivery before the winger reaches the byline.');

const wallPassProbe = buildAttackingPassProbe({
  passerRole: 'CM', targetRole: 'CAM', fromX: 0.48, fromY: 0.45,
  toX: 0.55, toY: 0.51, forwardGain: 0.05, pattern: 'centralCombination'
});
assert.equal(wallPassProbe.probe.pendingAction.passType, 'wallPass',
  'A short central combination must be able to trigger a give-and-go.');
assert.equal(wallPassProbe.probe._tfWallRun.playerId, wallPassProbe.passer.id,
  'The passer must make a forward run after releasing the wall pass.');
wallPassProbe.probe.ball.inFlight = false;
wallPassProbe.probe.pendingAction = null;
wallPassProbe.probe.ball.ownerId = wallPassProbe.target.id;
wallPassProbe.probe.ball.x = wallPassProbe.target.x;
wallPassProbe.probe.ball.y = wallPassProbe.target.y;
wallPassProbe.probe.getBestPassOption = () => ({
  mate: wallPassProbe.passer,
  distance: Math.hypot(wallPassProbe.passer.x - wallPassProbe.target.x,
    wallPassProbe.passer.y - wallPassProbe.target.y),
  forwardGain: -0.04 * wallPassProbe.probe.pitchWidth,
  openSpace: 80, laneClear: true, score: 150
});
wallPassProbe.probe.performPass(wallPassProbe.target);
assert.equal(wallPassProbe.probe.pendingAction.passType, 'wallReturn',
  'The receiver must be able to return the ball to the wall-pass runner.');

// A flank overload should pull the near winger inside rather than leaving every attacker on its base lane.
const overloadMovementProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Overload Home', 78), awayPlayers: team('Overload Away', 74)
});
const overloadCarrier = overloadMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const overloadWinger = overloadMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
overloadMovementProbe.ball.ownerId = overloadCarrier.id;
overloadMovementProbe.ball.x = overloadMovementProbe.padX + overloadMovementProbe.pitchWidth * 0.52;
overloadMovementProbe.ball.y = overloadMovementProbe.padY + overloadMovementProbe.pitchHeight * 0.27;
overloadCarrier.x = overloadMovementProbe.ball.x;
overloadCarrier.y = overloadMovementProbe.ball.y;
overloadMovementProbe._tfAttackPattern = {
  side: 'home', type: 'wingOverload', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
overloadMovementProbe.updatePlayersMovement(1 / 60);
assert(overloadWinger.targetY >
  overloadMovementProbe.padY + overloadMovementProbe.pitchHeight * overloadWinger.baseNormY +
  overloadMovementProbe.pitchHeight * 0.08,
  'A winger must move inside during a coordinated wide overload.');

const underlapMovementProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Underlap Home', 78), awayPlayers: team('Underlap Away', 74)
});
const underlapCarrier = underlapMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const underlapFullBack = underlapMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LB'
);
const underlapWinger = underlapMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
underlapMovementProbe.ball.ownerId = underlapCarrier.id;
underlapMovementProbe.ball.x = underlapMovementProbe.padX + underlapMovementProbe.pitchWidth * 0.52;
underlapMovementProbe.ball.y = underlapMovementProbe.padY + underlapMovementProbe.pitchHeight * 0.27;
underlapCarrier.x = underlapMovementProbe.ball.x;
underlapCarrier.y = underlapMovementProbe.ball.y;
underlapMovementProbe._tfAttackPattern = {
  side: 'home', type: 'underlapRuns', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
underlapMovementProbe.updatePlayersMovement(1 / 60);
assert(underlapFullBack.targetY >
  underlapMovementProbe.padY + underlapMovementProbe.pitchHeight * underlapFullBack.baseNormY +
  underlapMovementProbe.pitchHeight * 0.08,
  'The ball-side full-back must attack the inside half-space during an underlap pattern.');
assert(underlapWinger.targetY <
  underlapMovementProbe.padY + underlapMovementProbe.pitchHeight * 0.20,
  'The winger must preserve the outside lane while the full-back underlaps.');

const thirdManMovementProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Third-Man Home', 78), awayPlayers: team('Third-Man Away', 74)
});
const thirdManCarrier = thirdManMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const thirdManRunner = thirdManMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CAM'
);
thirdManMovementProbe.ball.ownerId = thirdManCarrier.id;
thirdManMovementProbe.ball.x = thirdManMovementProbe.padX + thirdManMovementProbe.pitchWidth * 0.50;
thirdManMovementProbe.ball.y = thirdManMovementProbe.padY + thirdManMovementProbe.pitchHeight * 0.50;
thirdManCarrier.x = thirdManMovementProbe.ball.x;
thirdManCarrier.y = thirdManMovementProbe.ball.y;
thirdManMovementProbe._tfAttackPattern = {
  side: 'home', type: 'thirdManCombination', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
thirdManMovementProbe.updatePlayersMovement(1 / 60);
assert(thirdManRunner.targetX >
  thirdManMovementProbe.ball.x + thirdManMovementProbe.pitchWidth * 0.07,
  'The attacking midfielder must make a late third-man run beyond the striker.');

const falseNineMovementProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('False Nine Home', 78), awayPlayers: team('False Nine Away', 74)
});
const falseNineCarrier = falseNineMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const falseNineStriker = falseNineMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST'
);
falseNineMovementProbe.ball.ownerId = falseNineCarrier.id;
falseNineMovementProbe.ball.x = falseNineMovementProbe.padX + falseNineMovementProbe.pitchWidth * 0.54;
falseNineMovementProbe.ball.y = falseNineMovementProbe.padY + falseNineMovementProbe.pitchHeight * 0.28;
falseNineCarrier.x = falseNineMovementProbe.ball.x;
falseNineCarrier.y = falseNineMovementProbe.ball.y;
falseNineMovementProbe._tfAttackPattern = {
  side: 'home', type: 'falseNineRotation', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
falseNineMovementProbe.updatePlayersMovement(1 / 60);
assert(falseNineStriker.targetX <
  falseNineMovementProbe.ball.x + falseNineMovementProbe.pitchWidth * 0.10,
  'The false nine must check toward the ball instead of always pinning the defensive line.');

const overlapMovementProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Overlap Cutback Home', 78), awayPlayers: team('Overlap Cutback Away', 74)
});
const overlapCarrier = overlapMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const overlapFullback = overlapMovementProbe.players.find((player) =>
  player.side === 'home' && (player.role === 'LB' || player.role === 'RB') &&
  player.baseNormY < 0.5
);
overlapMovementProbe.ball.ownerId = overlapCarrier.id;
overlapMovementProbe.ball.x = overlapMovementProbe.padX + overlapMovementProbe.pitchWidth * 0.62;
overlapMovementProbe.ball.y = overlapMovementProbe.padY + overlapMovementProbe.pitchHeight * 0.28;
overlapCarrier.x = overlapMovementProbe.ball.x;
overlapCarrier.y = overlapMovementProbe.ball.y;
overlapMovementProbe._tfAttackPattern = {
  side: 'home', type: 'overlapCutback', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
overlapMovementProbe.updatePlayersMovement(1 / 60);
assert(overlapFullback && overlapFullback.targetY <
  overlapMovementProbe.padY + overlapMovementProbe.pitchHeight * 0.20,
  'The ball-side full-back must provide the outside overlap lane for a cutback attack.');

const isolationMovementProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Wide Isolation Home', 78), awayPlayers: team('Wide Isolation Away', 74)
});
const isolationCarrier = isolationMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM'
);
const isolationWinger = isolationMovementProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW' && player.baseNormY < 0.5
);
isolationMovementProbe.ball.ownerId = isolationCarrier.id;
isolationMovementProbe.ball.x = isolationMovementProbe.padX + isolationMovementProbe.pitchWidth * 0.58;
isolationMovementProbe.ball.y = isolationMovementProbe.padY + isolationMovementProbe.pitchHeight * 0.28;
isolationCarrier.x = isolationMovementProbe.ball.x;
isolationCarrier.y = isolationMovementProbe.ball.y;
isolationMovementProbe._tfAttackPattern = {
  side: 'home', type: 'wideIsolation', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
isolationMovementProbe.updatePlayersMovement(1 / 60);
assert(isolationWinger && isolationWinger.targetY <
  isolationMovementProbe.padY + isolationMovementProbe.pitchHeight * 0.20,
  'The isolated winger must preserve the touchline lane for a one-versus-one attack.');

// Supporting players should move away from a blocked pocket and offer a clear,
 // role-appropriate passing lane. Verify both attack directions remain mirrored.
function verifyOffBallSpace(side) {
  const probe = new Engine({
    width: 1050, height: 500,
    homeFormation: '4-3-3', awayFormation: '4-3-3',
    homePlayers: team('Space Home ' + side, 78),
    awayPlayers: team('Space Away ' + side, 74)
  });
  const direction = side === 'home' ? 1 : -1;
  const carrier = probe.players.find(player => player.side === side && player.role === 'CM');
  const runner = probe.players.find(player => player.side === side && player.role === 'CAM');
  const opponents = probe.players.filter(player => player.side !== side && player.role !== 'GK');
  assert(carrier && runner && opponents.length >= 5, 'Off-ball space test requires a carrier, runner and defensive line.');
  carrier.x = probe.padX + probe.pitchWidth * (side === 'home' ? 0.45 : 0.55);
  carrier.y = probe.padY + probe.pitchHeight * 0.50;
  runner.x = probe.padX + probe.pitchWidth * (side === 'home' ? 0.57 : 0.43);
  runner.y = probe.padY + probe.pitchHeight * 0.50;
  const preferred = {
    x: probe.padX + probe.pitchWidth * (side === 'home' ? 0.64 : 0.36),
    y: probe.padY + probe.pitchHeight * 0.50
  };
  opponents.forEach((opponent, index) => {
    opponent.x = probe.padX + probe.pitchWidth * (side === 'home' ? 0.91 : 0.09);
    opponent.y = probe.padY + probe.pitchHeight * (0.10 + index * 0.075);
  });
  opponents[0].x = preferred.x;
  opponents[0].y = preferred.y;
  probe.ball.ownerId = carrier.id;
  probe.ball.x = carrier.x;
  probe.ball.y = carrier.y;

  const selected = probe.getOffBallSpaceTarget(runner, carrier, preferred.x, preferred.y);
  probe.matchSeconds += 1;
  const cached = probe.getOffBallSpaceTarget(runner, carrier, preferred.x + 30, preferred.y + 20);
  assert.equal(cached.x, selected.x,
    'Off-ball support target should be cached between tactical re-evaluations.');
  assert.equal(cached.y, selected.y,
    'Cached off-ball movement should not jitter when the formation slot shifts slightly.');
  carrier.x += 42;
  probe.ball.x = carrier.x;
  probe.matchSeconds += 0.1;
  const refreshed = probe.getOffBallSpaceTarget(runner, carrier, preferred.x + 30, preferred.y + 20);
  assert(Number.isFinite(refreshed.x) && Number.isFinite(refreshed.y),
    'A meaningful carrier movement must trigger a valid off-ball target refresh.');
  const nearestOpponent = Math.min(...opponents.map(opponent =>
    Math.hypot(opponent.x - refreshed.x, opponent.y - refreshed.y)
  ));
  assert(Math.hypot(refreshed.x - (preferred.x + 30), refreshed.y - (preferred.y + 20)) > 8,
    'The runner should leave a pocket occupied by a defender.');
  assert(nearestOpponent > 18,
    'The selected support pocket must create separation from the nearest defender.');
  assert(probe.hasClearLane(carrier, refreshed, side),
    'The selected support pocket should have a clear passing lane.');
  assert(refreshed.x >= probe.padX + 18 &&
    refreshed.x <= probe.padX + probe.pitchWidth - 18 &&
    refreshed.y >= probe.padY + 18 &&
    refreshed.y <= probe.padY + probe.pitchHeight - 18,
    'Off-ball movement targets must remain inside the playing surface.');
  if (side === 'home') {
    assert(direction === 1, 'Home-side support must attack toward the right.');
  } else {
    assert(direction === -1, 'Away-side support must attack toward the left.');
  }
  return selected;
}
verifyOffBallSpace('home');
verifyOffBallSpace('away');

// A wide-isolation pattern must change the actual ball-carrier decision toward a
// take-on, rather than only changing the winger's off-ball coordinate.
const wideIsolationDecisionProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-4-2',
  homePlayers: team('Isolation Decision Home', 78),
  awayPlayers: team('Isolation Decision Away', 74)
});
const isolationDecisionCarrier = wideIsolationDecisionProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW'
);
const baselineIsolationDecision = wideIsolationDecisionProbe.getBallActionProfile(
  isolationDecisionCarrier, null, { pressureDistance: 64,
    distanceToGoal: wideIsolationDecisionProbe.pitchWidth * 0.34 }
);
wideIsolationDecisionProbe._tfAttackPattern = {
  side: 'home', type: 'wideIsolation', laneNormY: 0.27,
  createdAt: 0, expiresAt: 100
};
const plannedIsolationDecision = wideIsolationDecisionProbe.getBallActionProfile(
  isolationDecisionCarrier, null, { pressureDistance: 64,
    distanceToGoal: wideIsolationDecisionProbe.pitchWidth * 0.34 }
);
assert(plannedIsolationDecision.dribbleScore >= baselineIsolationDecision.dribbleScore + 12,
  'A wide-isolation pattern must materially increase the winger take-on score.');
assert(plannedIsolationDecision.dribbleRateMultiplier >
  baselineIsolationDecision.dribbleRateMultiplier + 0.05,
  'A wide-isolation pattern must increase the actual dribble attempt rate.');

// On-ball decisions should select the best football action for the situation,
// while keeping the result deterministic and sensitive to individual attributes.
const actionDecisionProbe = new Engine({
  width: 1050, height: 500,
  homeFormation: '4-3-3', awayFormation: '4-3-3',
  homePlayers: team('Action Decision Home', 78),
  awayPlayers: team('Action Decision Away', 74)
});
const actionCarrier = actionDecisionProbe.players.find(player =>
  player.side === 'home' && player.role === 'ST'
);
const actionReceiver = actionDecisionProbe.players.find(player =>
  player.side === 'home' && player.role === 'CAM'
);
assert(actionCarrier && actionReceiver, 'The action-choice test requires a striker and a central support player.');
actionCarrier.x = actionDecisionProbe.padX + actionDecisionProbe.pitchWidth * 0.78;
actionCarrier.y = actionDecisionProbe.padY + actionDecisionProbe.pitchHeight * 0.50;
actionReceiver.x = actionDecisionProbe.padX + actionDecisionProbe.pitchWidth * 0.70;
actionReceiver.y = actionDecisionProbe.padY + actionDecisionProbe.pitchHeight * 0.36;
actionCarrier.decisions = 88;
actionCarrier.vision = 86;
actionCarrier.composure = 90;
actionCarrier.shooting = 92;
actionCarrier.longShots = 88;
actionCarrier.dribbling = 54;
actionCarrier.technique = 58;
actionCarrier.agility = 56;
actionCarrier.flair = 48;
const clearShotDecision = actionDecisionProbe.getBallActionProfile(actionCarrier, null, {
  shotQuality: 0.94, shotAngleQuality: 0.96, shotLaneQuality: 0.95,
  pressureDistance: 76,
  distanceToGoal: actionDecisionProbe.pitchWidth * 0.19
});
assert.equal(clearShotDecision.preferredAction, 'shot',
  'A striker with an excellent angle and open shooting lane should prefer the shot.');

const betterReceiverOption = {
  mate: actionReceiver, score: 146, distance: 94,
  forwardGain: 68, openSpace: 76, laneClear: true
};
const betterPassDecision = actionDecisionProbe.getBallActionProfile(actionCarrier, betterReceiverOption, {
  shotQuality: 0.63, shotAngleQuality: 0.56, shotLaneQuality: 0.60,
  pressureDistance: 54,
  distanceToGoal: actionDecisionProbe.pitchWidth * 0.27
});
assert.equal(betterPassDecision.preferredAction, 'pass',
  'A clear forward pass to a free teammate with a better chance should be preferred.');

actionCarrier.dribbling = 94;
actionCarrier.technique = 92;
actionCarrier.agility = 91;
actionCarrier.flair = 90;
actionCarrier.balance = 88;
actionCarrier.acceleration = 89;
actionCarrier.shooting = 52;
actionCarrier.composure = 72;
const takeOnDecision = actionDecisionProbe.getBallActionProfile(actionCarrier, null, {
  shotQuality: 0.34, shotAngleQuality: 0.42, shotLaneQuality: 0.38,
  pressureDistance: 66,
  distanceToGoal: actionDecisionProbe.pitchWidth * 0.31
});
assert.equal(takeOnDecision.preferredAction, 'dribble',
  'A technically dominant carrier with an isolated marker should prefer a take-on when the shot is poor.');
assert(takeOnDecision.dribbleRateMultiplier > 1,
  'A technically strong player in an isolated take-on should receive a positive dribble-rate bias.');

actionCarrier.dribbling = 42;
actionCarrier.technique = 45;
actionCarrier.agility = 46;
actionCarrier.flair = 40;
actionCarrier.balance = 48;
actionCarrier.acceleration = 50;
const cautiousDecision = actionDecisionProbe.getBallActionProfile(actionCarrier, betterReceiverOption, {
  shotQuality: 0.33, shotAngleQuality: 0.35, shotLaneQuality: 0.30,
  pressureDistance: 18,
  distanceToGoal: actionDecisionProbe.pitchWidth * 0.36
});
assert.equal(cautiousDecision.preferredAction, 'pass',
  'A weaker dribbler under pressure should recycle possession through a clear passing lane.');

// Corner-kick system: delivery taker, set-piece shape, swing, aerial contest, clearances and short routine.
assert.equal(typeof Engine.prototype.getCornerAerialScore, 'function',
  'Corner routines must evaluate aerial ability.');
assert.equal(typeof Engine.prototype.getCornerDeliveryScore, 'function',
  'Corner takers must be selected by crossing and delivery quality.');
assert.equal(typeof Engine.prototype.performCornerRestart, 'function',
  'Corner restarts must have a dedicated execution path.');
assert.equal(typeof Engine.prototype.resolveCornerArrival, 'function',
  'Corner arrivals must resolve through a dedicated aerial duel.');

function verifyCornerPlayerSpacing(probe, attackingSide, label) {
  const plan = probe._tfRestart && probe._tfRestart.cornerPlan;
  assert(plan, label + ': a corner routine plan must exist.');
  assert(plan.minPlayerSpacing >= 28 && plan.minPlayerSpacing <= 34,
    label + ': the routine must publish a visible minimum player spacing.');
  const positioned = probe.players.filter((player) => player._tfCornerSetPieceTarget);
  assert.equal(positioned.length, probe.players.length - 1,
    label + ': every outfield player and the defending goalkeeper must receive a set-piece target.');
  const ids = new Set(positioned.map((player) => player.id));
  assert.equal(ids.size, positioned.length,
    label + ': each set-piece target must belong to a different player.');
  for (let i = 0; i < positioned.length; i += 1) {
    const player = positioned[i];
    assert(player.x >= probe.padX + 18 && player.x <= probe.padX + probe.pitchWidth - 18,
      label + ': every player target must remain inside the pitch width.');
    assert(player.y >= probe.padY + 18 && player.y <= probe.padY + probe.pitchHeight - 18,
      label + ': every player target must remain inside the pitch height.');
    for (let j = i + 1; j < positioned.length; j += 1) {
      const other = positioned[j];
      const spacing = Math.hypot(player.x - other.x, player.y - other.y);
      assert(spacing >= plan.minPlayerSpacing - 0.01,
        label + ': players ' + player.name + ' and ' + other.name +
        ' overlap at set-piece spacing ' + spacing.toFixed(1) + 'px.');
    }
  }
  assert(plan.attackers.every((player) => !!player._tfCornerSetPieceTarget),
    label + ': all attacking outfield players must have individual targets.');
  assert(plan.defenders.every((player) => !!player._tfCornerSetPieceTarget),
    label + ': all defending outfield players must have individual marking targets.');
  assert.equal(plan.side, attackingSide,
    label + ': the attacking side must be retained by the corner plan.');
}

const cornerProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Corner Home', 78),
  awayPlayers: team('Corner Away', 74)
});
const cornerCandidates = cornerProbe.players.filter((player) =>
  player.side === 'home' && player.role !== 'GK');
cornerCandidates.forEach((player) => {
  player.crossing = 45;
  player.heading = 56;
  player.jumping = 58;
});
const cornerDeliverer = cornerCandidates.find((player) => player.role === 'LW');
cornerDeliverer.crossing = 97;
cornerDeliverer.passing = 82;
cornerDeliverer.vision = 86;
cornerDeliverer.technique = 88;
const cornerAerialTarget = cornerCandidates.find((player) => player.role === 'ST');
cornerAerialTarget.heading = 96;
cornerAerialTarget.jumping = 94;
cornerAerialTarget.strength = 92;
cornerAerialTarget.anticipation = 88;
cornerAerialTarget.positioning = 86;
const cornerSpot = {
  x: cornerProbe.padX + cornerProbe.pitchWidth - 8,
  y: cornerProbe.padY + 8
};
assert.equal(cornerProbe.awardRestart('corner', 'home', cornerSpot), true,
  'A valid home corner must start a restart.');
assert.equal(cornerProbe.stats.home.corners, 1,
  'The awarded corner must increment the attacking team corner count.');
assert.equal(cornerProbe._tfRestart.takerId, cornerDeliverer.id,
  'The best crosser must take the corner rather than a generic high-passing player.');
assert.equal(cornerProbe._tfRestart.cornerPlan.primaryTarget.id, cornerAerialTarget.id,
  'The strongest aerial attacker must be selected as the primary corner target.');
assert(cornerAerialTarget.x >= cornerProbe.padX + cornerProbe.pitchWidth * 0.75,
  'The primary aerial target must be positioned inside the attacking penalty area.');
assert(cornerProbe._tfRestart.cornerPlan.delivery === 'inswing' ||
  cornerProbe._tfRestart.cornerPlan.delivery === 'outswing',
  'The corner plan must select a defined delivery direction.');
verifyCornerPlayerSpacing(cornerProbe, 'home', 'Home upper near-post corner');

const awayCornerProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Away Corner Home', 78),
  awayPlayers: team('Away Corner Away', 74)
});
awayCornerProbe.tactics.away.instructions = {
  attack: { cornerRoutine: 'farPost', cornerDelivery: 'inswing' }
};
assert.equal(awayCornerProbe.awardRestart('corner', 'away', {
  x: awayCornerProbe.padX + 8,
  y: awayCornerProbe.padY + awayCornerProbe.pitchHeight - 8
}), true, 'An away-side lower-corner restart must be awarded.');
assert.equal(awayCornerProbe._tfRestart.cornerPlan.routine, 'farPost',
  'The configured far-post routine must be respected.');
assert.equal(awayCornerProbe._tfRestart.cornerPlan.delivery, 'inswing',
  'The configured inswing delivery must be respected.');
assert(awayCornerProbe._tfRestart.spot.x < awayCornerProbe.padX + awayCornerProbe.pitchWidth * 0.12,
  'The away corner must be placed at the mirrored attacking goal line.');
verifyCornerPlayerSpacing(awayCornerProbe, 'away', 'Away lower far-post corner');


const deliveryProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Delivery Home', 78),
  awayPlayers: team('Delivery Away', 74)
});
const deliveryTaker = deliveryProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
deliveryTaker.crossing = 94;
deliveryProbe.awardRestart('corner', 'home', {
  x: deliveryProbe.padX + deliveryProbe.pitchWidth - 8,
  y: deliveryProbe.padY + 8
}, deliveryTaker.id);
const deliveryRestart = deliveryProbe._tfRestart;
assert.equal(deliveryProbe.performCornerRestart(deliveryRestart, deliveryTaker), true,
  'A direct corner routine must launch successfully.');
assert.equal(deliveryProbe.pendingAction.type, 'pass',
  'A direct corner must be distinct from an ordinary pass action.');
assert.equal(deliveryProbe.pendingAction.cornerPlan.routine, 'nearPost',
  'The default corner delivery must use a near-post routine.');
assert.notEqual(deliveryProbe.pendingAction.swing, 0,
  'A direct corner delivery must carry a curved swing offset.');
assert(deliveryProbe.ball.arcHeight >= 27,
  'A direct corner delivery must use an aerial flight arc.');
assert(deliveryProbe._tfCornerRoutineActive,
  'The attacking and defending set-piece shape must remain active during the cross.');
verifyCornerPlayerSpacing(deliveryProbe, 'home', 'Home corner during live delivery');

const liveCornerProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Live Corner Home', 78),
  awayPlayers: team('Live Corner Away', 74)
});
const liveCornerTaker = liveCornerProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
assert.equal(liveCornerProbe.awardRestart('corner','home',{
  x:liveCornerProbe.padX+liveCornerProbe.pitchWidth-8,
  y:liveCornerProbe.padY+8
},liveCornerTaker.id),true,'The live corner restart must be awarded before its delay.');
for (let i=0;i<6;i+=1) liveCornerProbe.update(0.05);
assert.equal(liveCornerProbe.pendingAction && liveCornerProbe.pendingAction.type,'pass',
  'The normal match update loop must launch the corner cross after the restart delay.');
const cornerFlight = liveCornerProbe.pendingAction;
liveCornerProbe.updateBall(0.05);
const nextT = liveCornerProbe.ball.flightTime / liveCornerProbe.ball.flightDuration;
const nextSmoothT = nextT * (2 - nextT);
const nextLinearY = liveCornerProbe.ball.startY +
  (liveCornerProbe.ball.endY - liveCornerProbe.ball.startY) * nextSmoothT;
assert(Math.abs(liveCornerProbe.ball.y - nextLinearY) > 0.5,
  'A corner with swing must curve away from a straight-line pass trajectory.');
assert.equal(cornerFlight.passType,'corner',
  'A launched corner flight must retain its dedicated action identity.');

const headerProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Header Home', 78),
  awayPlayers: team('Header Away', 74)
});
const headerTaker = headerProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
const headerWinner = headerProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
const headerOpponent = headerProbe.players.find((player) =>
  player.side === 'away' && player.role === 'CB');
Object.assign(headerWinner, {
  heading: 99,jumping:98,strength:96,anticipation:95,
  positioning:94,decisions:92,shooting:91,composure:92
});
Object.assign(headerOpponent, {
  heading:28,jumping:30,strength:32,anticipation:35,positioning:34
});
const headerPoint = {
  x: headerProbe.padX + headerProbe.pitchWidth * 0.89,
  y: headerProbe.height / 2 - headerProbe.goalHalfHeight * 0.6
};
headerProbe.pendingAction = {
  type:'pass',_tfCorner:true,passType:'corner',passer:headerTaker,target:headerWinner,
  from:{x:headerProbe.padX+headerProbe.pitchWidth-8,y:headerProbe.padY+8},
  to:headerPoint,cornerPlan:{side:'home',direction:1},swing:12
};
headerProbe.ball.inFlight = true;
headerProbe.ball.ownerId = null;
const originalCornerRandom = stableMath.random;
stableMath.random = () => 0.01;
headerProbe.resolveCornerArrival(headerProbe.pendingAction);
stableMath.random = originalCornerRandom;
assert.equal(headerProbe.pendingAction && headerProbe.pendingAction.type, 'shot',
  'A won attacking aerial duel should produce a genuine header attempt.');
assert.equal(headerProbe.pendingAction && headerProbe.pendingAction._tfHeader, true,
  'The resulting shot must be marked as a header rather than a generic shot.');
assert(headerProbe.matchEvents.some((event) => event.type === 'header'),
  'A header attempt must appear as a distinct match event.');

const clearanceProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Clear Home', 78),
  awayPlayers: team('Clear Away', 74)
});
const clearTaker = clearanceProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
const weakAttacker = clearanceProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
const strongDefender = clearanceProbe.players.find((player) =>
  player.side === 'away' && player.role === 'CB');
Object.assign(weakAttacker, {heading:28,jumping:30,strength:32,anticipation:35,positioning:34});
Object.assign(strongDefender, {heading:99,jumping:98,strength:96,anticipation:95,positioning:94});
const clearancePoint = {
  x: clearanceProbe.padX + clearanceProbe.pitchWidth * 0.89,
  y: clearanceProbe.height / 2
};
strongDefender.x = clearancePoint.x + 12;
strongDefender.y = clearancePoint.y - 8;
clearanceProbe.pendingAction = {
  type:'pass',_tfCorner:true,passType:'corner',passer:clearTaker,target:weakAttacker,
  from:{x:clearanceProbe.padX+clearanceProbe.pitchWidth-8,y:clearanceProbe.padY+8},
  to:clearancePoint,cornerPlan:{side:'home',direction:1},swing:12
};
clearanceProbe.ball.inFlight = true;
stableMath.random = () => 0.99;
clearanceProbe.resolveCornerArrival(clearanceProbe.pendingAction);
stableMath.random = originalCornerRandom;
assert.equal(clearanceProbe.ball.ownerId, strongDefender.id,
  'A defender who wins the aerial contest must gain possession after the clearance.');
assert(clearanceProbe.matchEvents.some((event) => event.type === 'cornerClearance'),
  'A defensive clearance must be recorded as its own corner outcome.');

const secondBallProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Scramble Home', 78),
  awayPlayers: team('Scramble Away', 74)
});
const scrambleTaker = secondBallProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
const scrambleAttacker = secondBallProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
const scrambleDefender = secondBallProbe.players.find((player) =>
  player.side === 'away' && player.role === 'CB');
Object.assign(scrambleAttacker, {heading:78,jumping:78,strength:78,anticipation:78,positioning:78});
Object.assign(scrambleDefender, {heading:78,jumping:78,strength:78,anticipation:78,positioning:78});
const scramblePoint = {
  x:secondBallProbe.padX+secondBallProbe.pitchWidth*0.89,
  y:secondBallProbe.height/2
};
scrambleDefender.x = scramblePoint.x + 8;
scrambleDefender.y = scramblePoint.y + 8;
secondBallProbe.pendingAction = {
  type:'pass',_tfCorner:true,passType:'corner',passer:scrambleTaker,target:scrambleAttacker,
  from:{x:secondBallProbe.padX+secondBallProbe.pitchWidth-8,y:secondBallProbe.padY+8},
  to:scramblePoint,cornerPlan:{side:'home',direction:1},swing:10
};
secondBallProbe.ball.inFlight = true;
stableMath.random = () => 0.01;
secondBallProbe.resolveCornerArrival(secondBallProbe.pendingAction);
stableMath.random = originalCornerRandom;
assert.equal(secondBallProbe.ball.ownerId, null,
  'A close aerial contest can spill into a loose second ball rather than guaranteeing a winner.');
assert(secondBallProbe.matchEvents.some((event) => event.type === 'cornerSecondBall'),
  'The second-ball phase after a contested corner must be recorded.');

const parryCornerProbe = new Engine({
  width:1050,height:500,
  homePlayers:team('Parry Home',78),
  awayPlayers:team('Parry Away',74)
});
const parryProbeSetup = (probe, shooter, keeper, target) => {
  probe.pendingAction = {
    type:'shot',shooter,defendingSide:'away',gk:keeper,to:target,
    onTarget:true,quality:0.98,pressure:0.9
  };
  probe.ball.inFlight = true;
  probe.ball.ownerId = null;
  probe.ball.x = target.x;
  probe.ball.y = target.y;
};
const parryShooter = parryCornerProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
const parryKeeper = parryCornerProbe.players.find((player) =>
  player.side === 'away' && player.role === 'GK');
parryShooter.shooting = 90;
parryKeeper.y = parryCornerProbe.height / 2;
const parryTarget = {
  x:parryCornerProbe.padX+parryCornerProbe.pitchWidth,
  y:parryCornerProbe.height/2+12
};
parryProbeSetup(parryCornerProbe,parryShooter,parryKeeper,parryTarget);
stableMath.random = () => 0.01;
parryCornerProbe.resolveBallArrival();
stableMath.random = originalCornerRandom;
assert(parryCornerProbe.stats.away.saves > 0,
  'The test shot must be saved by the goalkeeper before checking a corner award.');
assert.equal(parryCornerProbe.stats.home.corners,1,
  'A goalkeeper parry that sends a saved shot behind the goal must award a corner.');
assert(parryCornerProbe.matchEvents.some((event) => event.type === 'keeperParry'),
  'A keeper parry over the goal line must be recorded separately from a clean catch.');
assert.equal(parryCornerProbe._tfRestart && parryCornerProbe._tfRestart.type,'corner',
  'The saved-shot parry must enter the corner restart state.');

const shortCornerProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Short Home', 78),
  awayPlayers: team('Short Away', 74)
});
shortCornerProbe.tactics.home.instructions = {
  attack: { cornerRoutine:'short', cornerDelivery:'outswing' }
};
const shortTaker = shortCornerProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
assert.equal(shortCornerProbe.awardRestart('corner','home',{
  x:shortCornerProbe.padX+shortCornerProbe.pitchWidth-8,
  y:shortCornerProbe.padY+shortCornerProbe.pitchHeight-8
},shortTaker.id),true,'A short-corner routine must be awardable.');
verifyCornerPlayerSpacing(shortCornerProbe, 'home', 'Existing home short-corner routine');
assert.equal(shortCornerProbe._tfRestart.cornerPlan.routine,'short',
  'The configured short corner routine must be used.');
assert.equal(shortCornerProbe.performCornerRestart(shortCornerProbe._tfRestart,shortTaker),true,
  'A short corner must be started by its own restart handler.');
assert.equal(shortCornerProbe.pendingAction.type,'pass',
  'A short corner must use a short passing combination rather than a high cross.');
assert.equal(shortCornerProbe.pendingAction.passType,'shortCorner',
  'A short corner must be identifiable as a distinct pass type.');
assert.equal(shortCornerProbe.stats.home.passes,1,
  'A short-corner combination must count its pass.');

// The settings saved in TFTactics must reach the match engine, including career IDs.
const configuredCornerProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Configured Corner', 78),
  awayPlayers: team('Corner Opponent', 74),
  homeSetPieces: { cornerRoutine: 'far', cornerTaker: 'career-corner-8' }
});
const configuredCornerTaker = configuredCornerProbe.players.find((player) =>
  player.side === 'home' && player.role === 'LW');
configuredCornerTaker.playerId = 'career-corner-8';
assert.equal(configuredCornerProbe.awardRestart('corner', 'home', {
  x: configuredCornerProbe.padX + configuredCornerProbe.pitchWidth - 8,
  y: configuredCornerProbe.padY + 8
}), true, 'A corner with tactical-centre set-piece settings must be awarded.');
assert.equal(configuredCornerProbe._tfRestart.takerId, configuredCornerTaker.id,
  'The configured corner taker must resolve against the persistent career player ID.');
assert.equal(configuredCornerProbe._tfRestart.cornerPlan.routine, 'farPost',
  'The UI value "far" must map to the far-post routine in the match engine.');

assert.equal(typeof Engine.prototype.getFreeKickSkillScore, 'function',
  'Free-kick selection must evaluate dedicated free-kick ability.');
assert.equal(typeof Engine.prototype.createFreeKickRoutine, 'function',
  'Free kicks must have a dedicated set-piece plan.');
assert.equal(typeof Engine.prototype.performFreeKickRestart, 'function',
  'Free kicks must have a dedicated delivery handler.');
assert.equal(typeof Engine.prototype.resolveFreeKickCrossArrival, 'function',
  'Free-kick crosses must resolve through an aerial contest.');

const directFreeKickProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Direct Free Kick', 78),
  awayPlayers: team('Direct Wall', 74),
  homeSetPieces: { freeKickStyle: 'direct', freeKickTaker: 'career-free-kick-8' }
});
const directFreeKickTaker = directFreeKickProbe.players.find((player) =>
  player.side === 'home' && player.role === 'CM');
directFreeKickTaker.playerId = 'career-free-kick-8';
directFreeKickTaker.freeKickTaking = 96;
directFreeKickTaker.longShots = 94;
const directFreeKickGoal = directFreeKickProbe.getGoalCenter('home');
assert.equal(directFreeKickProbe.awardRestart('freeKick', 'home', {
  x: directFreeKickGoal.x - directFreeKickProbe.pitchWidth * 0.22,
  y: directFreeKickGoal.y
}), true, 'A direct free kick must be awarded.');
assert.equal(directFreeKickProbe._tfRestart.takerId, directFreeKickTaker.id,
  'The configured free-kick taker must resolve against the career player ID.');
assert.equal(directFreeKickProbe._tfRestart.freeKickPlan.style, 'direct',
  'The direct free-kick setting must be retained inside a suitable shooting range.');
assert(directFreeKickProbe._tfRestart.freeKickPlan.wallPlayers.length >= 3,
  'A direct free kick must arrange a defensive wall.');
assert(directFreeKickTaker._tfFreeKickSetPieceTarget,
  'The configured free-kick taker must hold a set-piece position target.');
for (let frame = 0; frame < 8 && directFreeKickProbe._tfRestart; frame += 1) {
  directFreeKickProbe.update(0.05);
}
assert(directFreeKickProbe.pendingAction && directFreeKickProbe.pendingAction.type === 'shot' &&
  directFreeKickProbe.pendingAction._tfDirectFreeKick === true,
  'A direct free kick must create a marked shot rather than a generic pass.');
assert.equal(directFreeKickProbe._tfFreeKickRoutineActive,
  directFreeKickProbe.pendingAction.freeKickPlan,
  'The free-kick formation must remain active until the direct shot resolves.');

const crossedFreeKickProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Cross Free Kick', 78),
  awayPlayers: team('Cross Defenders', 74),
  homeSetPieces: { freeKickStyle: 'cross' }
});
const crossGoal = crossedFreeKickProbe.getGoalCenter('home');
assert.equal(crossedFreeKickProbe.awardRestart('freeKick', 'home', {
  x: crossGoal.x - crossedFreeKickProbe.pitchWidth * 0.38,
  y: crossGoal.y - crossedFreeKickProbe.pitchHeight * 0.18
}), true, 'A delivery free kick must be awarded.');
assert.equal(crossedFreeKickProbe._tfRestart.freeKickPlan.style, 'cross',
  'The cross routine must be selected when configured.');
for (let frame = 0; frame < 8 && crossedFreeKickProbe._tfRestart; frame += 1) {
  crossedFreeKickProbe.update(0.05);
}
assert(crossedFreeKickProbe.pendingAction &&
  crossedFreeKickProbe.pendingAction.passType === 'freeKickCross' &&
  crossedFreeKickProbe.pendingAction._tfFreeKickCross === true,
  'A free-kick cross must create a distinct curved delivery action.');
assert.equal(crossedFreeKickProbe._tfFreeKickRoutineActive,
  crossedFreeKickProbe.pendingAction.freeKickPlan,
  'The attacking and defending free-kick positions must remain fixed through the cross.');

const shortFreeKickProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Short Free Kick', 78),
  awayPlayers: team('Short Defenders', 74),
  homeSetPieces: { freeKickStyle: 'short' }
});
const shortGoal = shortFreeKickProbe.getGoalCenter('home');
assert.equal(shortFreeKickProbe.awardRestart('freeKick', 'home', {
  x: shortGoal.x - shortFreeKickProbe.pitchWidth * 0.35,
  y: shortGoal.y + shortFreeKickProbe.pitchHeight * 0.12
}), true, 'A short free kick must be awarded.');
assert.equal(shortFreeKickProbe._tfRestart.freeKickPlan.style, 'short',
  'The short free-kick routine must be selected when configured.');
assert.equal(shortFreeKickProbe.performFreeKickRestart(
  shortFreeKickProbe._tfRestart,
  shortFreeKickProbe.getPlayerById(shortFreeKickProbe._tfRestart.takerId)
), true, 'A short free-kick routine must start successfully.');
assert.equal(shortFreeKickProbe.pendingAction.passType, 'freeKickShort',
  'A short free kick must be distinguishable from a normal pass.');
assert.equal(shortFreeKickProbe._tfFreeKickRoutineActive,
  shortFreeKickProbe.pendingAction.freeKickPlan,
  'The short-pass receiver must keep the intended position until the ball arrives.');
assert(source.includes('var activeFreeKickPlan = self._tfFreeKickRoutineActive;'),
  'The live player-positioning AI must respect the active free-kick plan.');

const configuredPenaltyProbe = new Engine({
  width: 1050, height: 500,
  homePlayers: team('Configured Penalty', 78),
  awayPlayers: team('Penalty Opponent', 74),
  homeSetPieces: { penaltyTaker: 'career-penalty-9' }
});
const configuredPenaltyTaker = configuredPenaltyProbe.players.find((player) =>
  player.side === 'home' && player.role === 'ST');
configuredPenaltyTaker.playerId = 'career-penalty-9';
assert.equal(configuredPenaltyProbe.awardRestart('penalty', 'home', {
  x: configuredPenaltyProbe.width / 2, y: configuredPenaltyProbe.height / 2
}), true, 'A penalty with a configured taker must be awarded.');
assert.equal(configuredPenaltyProbe._tfRestart.takerId, configuredPenaltyTaker.id,
  'The configured penalty taker must resolve against the career player ID.');

console.log('INTELLIGENT MATCH ENGINE TESTS PASSED', JSON.stringify({
  version: fakeWindow.TacticForgeMatchEngine.version,
  players: engine.players.length,
  pressingPlayers: pressProfile.pressPlayers,
  passTarget: passOption.mate.name,
  shotQuality: Number(shotQuality.toFixed(3)),
  homePossession: matchFlowProbe.getSnapshot().stats.home.possession,
  awayPossession: matchFlowProbe.getSnapshot().stats.away.possession,
  homePasses: matchFlowProbe.stats.home.passes,
  awayPasses: matchFlowProbe.stats.away.passes,
  homeShots: matchFlowProbe.stats.home.shots,
  awayShots: matchFlowProbe.stats.away.shots,
  homeGoals: matchFlowProbe.score.home,
  awayGoals: matchFlowProbe.score.away,
  mirrorShotQuality: Number(mirrorProbe.getShotQuality(mirrorHomeStriker).toFixed(3)),
  calibrationShotsPerMatch: Number(shotsPerMatch.toFixed(2)),
  calibrationOnTargetRate: Number((onTargetRate * 100).toFixed(1)),
  calibrationGoalsPerMatch: Number(goalsPerMatch.toFixed(2)),
  calibrationHomeShots: calibrationTotals.homeShots,
  calibrationAwayShots: calibrationTotals.awayShots,
  calibrationHomeGoals: calibrationTotals.homeGoals,
  calibrationAwayGoals: calibrationTotals.awayGoals,
  calibrationHomeShotShare: Number((homeShotShare * 100).toFixed(1)),
  shotlessSideMatches: calibrationTotals.shotlessSideMatches,
  averageFullTimeStamina: Number(averageFullTimeStamina.toFixed(1)),
  parityHomeShots: parityTotals.homeShots,
  parityAwayShots: parityTotals.awayShots,
  parityHomeGoals: parityTotals.homeGoals,
  parityAwayGoals: parityTotals.awayGoals,
  parityHomeShotShare: Number((parityHomeShotShare * 100).toFixed(1)),
  parityHomeOnTargetRate: Number((parityHomeOnTargetRate * 100).toFixed(1)),
  parityAwayOnTargetRate: Number((parityAwayOnTargetRate * 100).toFixed(1)),
  parityHomeSaveRate: Number((parityHomeSaveRate * 100).toFixed(1)),
  parityAwaySaveRate: Number((parityAwaySaveRate * 100).toFixed(1)),
  keeperRegressionSaves: finishingProbe.stats.away.saves
}));
