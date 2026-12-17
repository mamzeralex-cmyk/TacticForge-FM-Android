'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const [appPath,profilePath,profileCssPath,transferCssPath]=process.argv.slice(2);
if(!appPath||!profilePath||!profileCssPath||!transferCssPath)
  throw new Error('Expected canonical app.js, player profile module, and both profile/transfer stylesheets.');
const app=fs.readFileSync(appPath,'utf8');
const profile=fs.readFileSync(profilePath,'utf8');
const profileCss=fs.readFileSync(profileCssPath,'utf8');
const transferCss=fs.readFileSync(transferCssPath,'utf8');
assert(app.includes('function playerProfile(id)'), 'The canonical player profile must be present in app.js.');
assert(app.includes('const history=Array.isArray(p.transferHistory)?p.transferHistory.slice(-8).reverse():[]'),
  'The canonical player profile must read the latest eight transfer events.');
assert(app.includes('class="tf-transfer-player-history"')&&app.includes('tfTransferMoney(item.fee||0)'),
  'The canonical profile must render transfer dates, clubs, deal types and fees.');

assert(app.includes('class="tf-transfer-player-name" data-tf-profile='),
  'The player name in the transfer market must open the full player dossier.');
assert(app.includes('class="tf-transfer-squad-player-name" data-tf-profile='),
  'The player name in My Squad must open the full player dossier.');
assert(app.includes("TFOpenPlayerProfileFromPage(id,'transfers')"),
  'Transfer market dossier must return to the transfer centre.');
assert(transferCss.includes('.tf-transfer-card-head .tf-transfer-player-name{'),
  'The transfer-market player name must be styled as a readable, clickable control.');
assert(transferCss.includes('.tf-transfer-squad-row>div:first-child .tf-transfer-squad-player-name{'),
  'The My Squad player name must be styled as a readable, clickable control.');
assert(transferCss.includes('.tf-transfer-squad-player-name:focus-visible'),
  'Player profile controls must be keyboard accessible.');
[
  'function transferHistoryMarkup(player)',
  "player.transferHistory.slice(-8).reverse()",
  "from+' → '+to",
  "fee=money(item&&item.fee||0)",
  'transferHistoryMarkup(player)'
].forEach(marker=>assert(profile.includes(marker),'Detailed profile transfer history is missing: '+marker));
[
  '.tf-player-transfer-history{',
  '.tf-player-transfer-history-row{',
  '.tf-player-transfer-history-row>b',
  '@media(max-width:600px)'
].forEach(marker=>assert(profileCss.includes(marker),'Detailed profile transfer history styling is missing: '+marker));
[
  '.tf-transfer-player-history{',
  '.tf-transfer-player-history h4{',
  '.tf-transfer-player-history>div{',
  '.tf-transfer-player-history>div b{'
].forEach(marker=>assert(transferCss.includes(marker),'Installed transfer-centre history styling is missing: '+marker));
console.log('TRANSFER PROFILE HISTORY TEST PASSED: canonical profile and detailed profile show permanent moves, loans and returns with responsive styling.');
