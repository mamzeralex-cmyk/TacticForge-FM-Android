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
assert.match(app, /ensureWorldClubData\(s\);[\\s\\S]*?ensureLeagueScheduleState\(s\);[\\s\\S]*?ensureNationalCupState\(s\);[\\s\\S]*?ensureContinentalCupState\(s\);[\\s\\S]*?return s;/, 'World, national cup, and continental cup migrations must run in order for saved careers.');
assert.match(app, /function ensureWorldClubData\(target\)[\s\S]*?completePlayerProfiles\(target\.players\)/, 'World migration must also preserve the player-profile migration.');
assert.match(app, /ensureNationalCupState\(state\);\s*ensureContinentalCupState\(state\);\s*return state;/, 'New careers must initialise both domestic and continental competitions.');
assert.match(app, /function ensureContinentalCupState\(target\)/, 'The continental competition migration must be available for saved careers.');
assert.match(app, /function ensureNationalCupState\(target\)/, 'The save migration must initialize the original competitions.');
assert.match(app, /current!==null&&current!==undefined&&current!==''&&Number\.isFinite\(Number\(current\)\)/,
  'Existing zero attributes must be preserved during migration.');
assert.match(profile, /function attributeGroupMarkup\(group, estimates\)/, 'Player profile must consume scout estimates rather than hidden raw values.');
assert.match(profile, /const range = estimates && estimates\[key\]/, 'Player profile must render an observed attribute range.');
assert.match(profile, /const display = midpoint === null \? '—' : low \+ '–' \+ high/, 'Player profile must display a range, not an exact hidden attribute.');
assert.match(profile, /Подробные характеристики скрыты/, 'Unscouted player profiles must keep detailed skills hidden.');
console.log('ATTRIBUTE SCALE TEST PASSED: all 32 attributes, scouted-profile attribute preservation, safe save migration, and zero rendering.');
