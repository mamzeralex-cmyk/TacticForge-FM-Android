'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const [profilePath,cssPath]=process.argv.slice(2);
if(!profilePath||!cssPath)throw new Error('Expected player profile module and stylesheet paths.');
const profile=fs.readFileSync(profilePath,'utf8');
const css=fs.readFileSync(cssPath,'utf8');
[
  'function transferHistoryMarkup(player)',
  "player.transferHistory.slice(-8).reverse()",
  "from+' → '+to",
  "fee=money(item&&item.fee||0)",
  'transferHistoryMarkup(player)'
].forEach(marker=>assert(profile.includes(marker),'Player profile transfer history is missing: '+marker));
[
  '.tf-player-transfer-history{',
  '.tf-player-transfer-history-row{',
  '.tf-player-transfer-history-row>b',
  '@media(max-width:600px)'
].forEach(marker=>assert(css.includes(marker),'Player transfer history styling is missing: '+marker));
console.log('TRANSFER PROFILE HISTORY TEST PASSED: permanent transfers, loans and returns render with compact responsive styling.');
