'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const [appPath, profilePath] = process.argv.slice(2);
if (!appPath || !profilePath) {
  throw new Error('Expected the game app.js and tf-player-cards.js paths.');
}
const app = fs.readFileSync(appPath, 'utf8');
const profile = fs.readFileSync(profilePath, 'utf8');

assert.match(app, /attr\[k\]=clamp\(Math\.round\(ca\/10\+rand\(seed\+i\+8\)\*5-4\),0,20\)/,
  'Generated player attributes must allow the full 0–20 range.');
assert.match(app, /attrs\[k\]=clamp\(Math\.round\(p\.ca\/10\+\(\(i\*7\)%5\)-3\),0,20\)/,
  'Imported verified-player attributes must allow the full 0–20 range.');
assert.match(app, /if\(!Number\.isInteger\(v\)\|\|v<0\|\|v>20\)/,
  'Career self-test must accept zero and reject values outside 0–20.');
assert.match(app, /const valid=Number\.isFinite\(value\)&&value>=0;/,
  'Transfer player profiles must display zero as a valid attribute.');
assert.match(profile, /value === null \|\| value === undefined \|\| value === ''/,
  'Player profile must distinguish missing values from an actual zero.');
assert.match(profile, /const display = value === null \? '—' : String\(Math\.round\(value\)\)/,
  'Player profile must render a genuine zero as 0, not as missing.');
console.log('ATTRIBUTE SCALE TEST PASSED: data, transfer profile, and player profile support 0–20.');
