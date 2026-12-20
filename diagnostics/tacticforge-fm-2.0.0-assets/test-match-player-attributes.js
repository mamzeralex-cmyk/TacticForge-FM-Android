#!/usr/bin/env node
"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const scriptPath = process.argv[2] || "scripts/ci/prepare-android-project.sh";
const source = fs.readFileSync(scriptPath, "utf8");
const start = source.indexOf("var TF_MATCH_SLOT_ORDER =");
const end = source.indexOf("var TF_CAREER_CLUB_KITS =", start);
assert(start >= 0 && end > start, "The match-player builder block must be present in the Android preparation script.");

const context = vm.createContext({
  window: {
    TFGame: {
      state: {
        managedClubId: "test-club",
        players: []
      }
    }
  }
});
vm.runInContext(source.slice(start, end), context, { filename: "career-match-player-builder.js" });

const formation = "4-3-3";
const slots = context.TF_MATCH_SLOT_ORDER[formation];
assert.equal(slots.length, 11, "The fixture must cover all eleven starters.");

const attributes = {
  pace: 13, passing: 12, finishing: 11, vision: 14, decisions: 15,
  technique: 16, dribbling: 17, tackling: 8, positioning: 5, offTheBall: 19,
  acceleration: 18, agility: 17, balance: 16, anticipation: 14,
  firstTouch: 12, composure: 13, stamina: 15, workRate: 14,
  strength: 12, longShots: 11, reflexes: 16
};
const players = slots.map((slot, index) => ({
  id: "player-" + index,
  clubId: "test-club",
  name: "Player " + index,
  ca: 80,
  condition: 94,
  sharpness: 82,
  morale: 76,
  form: 1,
  fatigue: 7,
  primaryPosition: slot,
  attributes: Object.assign({}, attributes)
}));
context.window.TFGame.state.players = players;

const lineup = {};
slots.forEach((slot, index) => { lineup[slot] = players[index].id; });
const plan = {
  lineup,
  roles: { LW: "Inside Forward", RW: "Winger (Attack)" },
  positions: {}
};
const matchPlayers = context.buildTacticalMatchPlayers(plan, formation);
assert(Array.isArray(matchPlayers), "The builder must return a complete matchday XI.");
assert.equal(matchPlayers.length, 11);
assert.equal(new Set(matchPlayers.map(player => player.playerId)).size, 11);

const first = matchPlayers[0];
const sourcePlayer = players[0];
const expected = {
  offBall: "offTheBall",
  acceleration: "acceleration",
  agility: "agility",
  balance: "balance",
  anticipation: "anticipation"
};
for (const [engineField, careerField] of Object.entries(expected)) {
  assert.equal(
    first[engineField],
    context.tfCareerMatchAttribute(sourcePlayer, attributes[careerField], first.rating),
    engineField + " must be imported from the matching career attribute."
  );
}
assert.notEqual(
  first.offBall,
  context.tfCareerMatchAttribute(sourcePlayer, attributes.positioning, first.rating),
  "Off-ball movement must not silently reuse the separate positioning attribute."
);
assert.equal(matchPlayers[8].role, "LW", "The 2D engine role must remain position-aware.");
assert.equal(matchPlayers[8].tacticalRole, "Inside Forward", "The selected FM role label must be retained.");

const opponentStart = source.indexOf("function buildCareerOpponentMatchPlayers(");
const opponentEnd = source.indexOf("function positionList(player)", opponentStart);
assert(opponentStart >= 0 && opponentEnd > opponentStart, "The opponent XI builder must remain available.");
const opponentBuilder = source.slice(opponentStart, opponentEnd);
for (const field of ["attributes.offTheBall", "attributes.acceleration", "attributes.agility", "attributes.balance", "attributes.anticipation"]) {
  assert(opponentBuilder.includes(field), "The opponent player builder must import " + field + ".");
}
console.log("MATCH PLAYER ATTRIBUTE BRIDGE PASSED: managed XI and opponent XI import distinct player skills.");
