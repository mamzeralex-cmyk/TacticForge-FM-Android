#!/usr/bin/env node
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

const Engine = fakeWindow.TacticForgeMatchEngine.MatchEngine;
assert.equal(fakeWindow.TacticForgeMatchEngine.version, '0.18.0-attribute-driven-dribbling-frequency');
assert.equal(typeof Engine.prototype.attemptDribbleMove, 'function',
  'The engine must expose its attribute-based one-on-one resolution.');

const roles = ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'CDM', 'CAM', 'LW', 'ST', 'RW'];
function team(prefix, specialRole, specialProfile) {
  return roles.map((role, index) => {
    const base = {
      number: index + 1,
      name: prefix + ' ' + role + ' ' + index,
      slot: role,
      role,
      rating: 72,
      pace: 14,
      acceleration: 14,
      passing: 14,
      shooting: 13,
      vision: 14,
      decisions: 14,
      technique: 14,
      dribbling: 13,
      agility: 13,
      balance: 13,
      flair: 13,
      anticipation: 14,
      tackling: 14,
      positioning: 14,
      offBall: 14,
      firstTouch: 14,
      composure: 14,
      stamina: 16,
      workRate: 14,
      strength: 14,
      longShots: 13
    };
    if (role === specialRole && specialProfile) Object.assign(base, specialProfile);
    return base;
  });
}

function makeDuel(attackerProfile, defenderProfile, onFx) {
  const engine = new Engine({
    width: 1050,
    height: 500,
    homeFormation: '4-3-3',
    awayFormation: '4-4-2',
    homePlayers: team('Home', 'ST', attackerProfile),
    awayPlayers: team('Away', 'CB', defenderProfile),
    onFx
  });
  const carrier = engine.players.find((player) => player.side === 'home' && player.role === 'ST');
  const defender = engine.players.find((player) => player.side === 'away' && player.role === 'CB');
  carrier.x = 520; carrier.y = 250;
  carrier.targetX = carrier.x; carrier.targetY = carrier.y;
  defender.x = 555; defender.y = 250;
  defender.targetX = defender.x; defender.targetY = defender.y;
  engine.players.filter((player) => player.side === 'away' && player.id !== defender.id)
    .forEach((player, index) => {
      player.x = 820 + (index % 3) * 22;
      player.y = 65 + (index % 5) * 78;
      player.targetX = player.x; player.targetY = player.y;
    });
  engine.ball.ownerId = carrier.id;
  engine.ball.x = carrier.x;
  engine.ball.y = carrier.y;
  engine.matchSeconds = 120;
  engine.actionCooldown = 0;
  engine.dribbleTimer = 0.5;
  return { engine, carrier, defender };
}

const emitted = [];
const elite = makeDuel({
  dribbling: 19, technique: 19, agility: 19, balance: 18,
  flair: 19, acceleration: 19, decisions: 18, pace: 19
}, {
  tackling: 8, positioning: 9, anticipation: 8, strength: 9,
  pace: 9, workRate: 9, balance: 9
}, (payload) => emitted.push(payload));
assert.equal(elite.carrier.dribbling, 95, 'FM 1–20 dribbling ratings must normalize to the engine 0–100 scale.');
assert.equal(elite.carrier.agility, 95, 'Agility must be imported as an individual attribute.');
assert.equal(elite.carrier.balance, 90, 'Balance must be imported as an individual attribute.');
assert.equal(elite.carrier.flair, 95, 'Flair must be imported as an individual attribute.');
assert.equal(elite.carrier.acceleration, 95, 'Acceleration must be imported as an individual attribute.');

const originalRandom = stableMath.random;
stableMath.random = () => 0;
assert.equal(elite.engine.attemptDribbleMove(elite.carrier, elite.defender, 35), true);
assert.equal(elite.engine.ball.ownerId, elite.carrier.id,
  'A technically superior dribbler should retain possession after a successful skill move.');
assert.equal(elite.engine.stats.home.dribblesAttempted, 1);
assert.equal(elite.engine.stats.home.dribblesCompleted, 1);
assert.equal(elite.carrier.dribbleMovesCompleted, 1);
assert.equal(elite.carrier.dribbleTargetX > elite.carrier.x, true,
  'A successful dribble must create a forward escape target, not only a commentary event.');
assert.notEqual(elite.carrier.dribbleTargetY, elite.carrier.y,
  'A successful feint must shift the carrier into a different lane.');
assert(elite.engine.getSnapshot().stats.home.dribblesCompleted === 1,
  'Completed dribbles must be exposed in the match snapshot.');
assert(emitted.some((payload) => payload.type === 'dribble' && payload.moveName === 'Эластико' && payload.success),
  'An elite player must emit an identifiable Elástico effect.');
assert(elite.engine.lastEvent.includes('Эластико'),
  'A successful individual move must be recorded with its move name and player.');


const rouletteFx = [];
const roulette = makeDuel({
  dribbling: 17, technique: 18, agility: 19, balance: 18,
  flair: 17, acceleration: 16, decisions: 18, pace: 18
}, {
  tackling: 8, positioning: 9, anticipation: 8, strength: 9,
  pace: 9, workRate: 9, balance: 9
}, (payload) => rouletteFx.push(payload));
stableMath.random = () => 0;
roulette.engine.attemptDribbleMove(roulette.carrier, roulette.defender, 35);
assert(rouletteFx.some((payload) => payload.type === 'dribble' && payload.moveName === 'Марсельская рулетка' && payload.success),
  'High agility, technique and flair should unlock the Marseille roulette move.');

const cruyffFx = [];
const cruyff = makeDuel({
  dribbling: 17, technique: 18, agility: 17, balance: 17,
  flair: 16, acceleration: 16, decisions: 18, pace: 17
}, {
  tackling: 8, positioning: 9, anticipation: 8, strength: 9,
  pace: 9, workRate: 9, balance: 9
}, (payload) => cruyffFx.push(payload));
stableMath.random = () => 0;
cruyff.engine.attemptDribbleMove(cruyff.carrier, cruyff.defender, 35);
assert(cruyffFx.some((payload) => payload.type === 'dribble' && payload.moveName === 'Финт Кройфа' && payload.success),
  'High technique, decisions and dribbling should unlock the Cruyff turn.');

const weak = makeDuel({
  dribbling: 5, technique: 5, agility: 5, balance: 5,
  flair: 5, acceleration: 6, decisions: 5, pace: 8
}, {
  tackling: 20, positioning: 20, anticipation: 20, strength: 20,
  pace: 18, workRate: 20, balance: 20
});
let rolls = [0.99, 0];
stableMath.random = () => rolls.length ? rolls.shift() : 0;
assert.equal(weak.engine.attemptDribbleMove(weak.carrier, weak.defender, 32), true);
assert.equal(weak.engine.ball.ownerId, weak.defender.id,
  'A poor dribbler must be vulnerable to a strong defender winning the ball.');
assert.equal(weak.engine.stats.home.dribblesAttempted, 1);
assert.equal(weak.engine.stats.home.dribblesCompleted, 0);
assert.equal(weak.engine.stats.home.dribblesLost, 1);
assert(weak.engine.lastEvent.includes('Потеря после финта'),
  'A failed one-on-one must be reflected in the event feed.');

const automatic = makeDuel({
  dribbling: 18, technique: 18, agility: 18, balance: 18,
  flair: 18, acceleration: 18, decisions: 18, pace: 18
}, {
  tackling: 8, positioning: 8, anticipation: 8, strength: 8,
  pace: 8, workRate: 8, balance: 8
});
stableMath.random = () => 0;
automatic.engine.updateBall(0.05);
assert.equal(automatic.engine.stats.home.dribblesAttempted, 1,
  'The live decision loop must automatically look for a one-on-one move when a defender closes down.');
assert.equal(automatic.engine.stats.home.dribblesCompleted, 1,
  'The live decision loop must resolve the dribble and keep the ball with the successful carrier.');

stableMath.random = originalRandom;
console.log('INDIVIDUAL DRIBBLING TEST PASSED: player-specific skill, feint choice, success/turnover, live decision and FX payload.');
