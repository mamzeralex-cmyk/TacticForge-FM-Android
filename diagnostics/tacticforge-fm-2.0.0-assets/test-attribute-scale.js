'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const [appPath, profilePath] = process.argv.slice(2);
if (!appPath || !profilePath) throw new Error('Expected the game app.js and tf-player-cards.js paths.');
const app = fs.readFileSync(appPath, 'utf8');
const profile = fs.readFileSync(profilePath, 'utf8');
const expected = [
  'crossing','dribbling','finishing','firstTouch','longShots','heading','marking','tackling','passing','technique','freeKicks','corners',
  'aggression','anticipation','decisions','bravery','composure','concentration','positioning','offTheBall','vision','workRate','leadership','teamwork',
  'acceleration','pace','agility','balance','jumping','strength','stamina','naturalFitness'
];
assert.match(app, /PLAYER_ATTRIBUTE_KEYS = \[/, 'The career database must define the complete player attribute set.');
for (const key of expected) assert.match(app, new RegExp("'" + key + "'"), 'Missing attribute: ' + key);
assert.match(app, /PLAYER_ATTRIBUTE_KEYS\.forEach\(\(k,i\)=>attr\[k\]=clamp\(Math\.round\(ca\/10\+rand\(seed\+i\+8\)\*5-4\),0,20\)\)/,
  'Generated players must use the full 0–20 attribute range.');
assert.match(app, /function applyScoutedPlayerProfiles\(players\)[\s\S]*?Object\.assign\(\{\},base,profile,\{[\s\S]*?isScoutedStar:true/,
  'Scouted profiles must retain their supplied role-specific attributes when merged into career squads.');
assert.match(app, /function completePlayerProfiles\(players\)/, 'The profile migration must exist.');
assert.match(app, /ensureWorldClubData\(s\);ensureLeagueScheduleState\(s\);ensureNationalCupState\(s\);ensureContinentalCupState\(s\);return s;/, 'World, national cup, and continental cup migrations must run for saved careers.');
assert.match(app, /function ensureWorldClubData\(target\)[\s\S]*?completePlayerProfiles\(target\.players\)/, 'World migration must also preserve the player-profile migration.');
assert.match(app, /ensureNationalCupState\(state\);\s*ensureContinentalCupState\(state\);\s*return state;/, 'New careers must initialise both domestic and continental competitions.');
assert.match(app, /function ensureContinentalCupState\(target\)/, 'The continental competition migration must be available for saved careers.');
assert.match(app, /function ensureNationalCupState\(target\)/, 'The save migration must initialize the original competitions.');
assert.match(app, /current!==null&&current!==undefined&&current!==''&&Number\.isFinite\(Number\(current\)\)/,
  'Existing zero attributes must be preserved during migration.');
assert.match(profile, /value === null \|\| value === undefined \|\| value === ''/, 'A real zero must not be interpreted as a missing value.');
assert.match(profile, /const display = value === null \? '—' : String\(Math\.round\(value\)\)/, 'Player profile must render a real zero as 0.');
console.log('ATTRIBUTE SCALE TEST PASSED: all 32 attributes, scouted-profile attribute preservation, safe save migration, and zero rendering.');
