'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const [appPath, preparePath] = process.argv.slice(2);
if (!appPath || !preparePath) throw new Error('Expected canonical app.js and prepare-android-project.sh.');
const app = fs.readFileSync(appPath, 'utf8');
const prepare = fs.readFileSync(preparePath, 'utf8');
assert(prepare.includes('TF_PLAYER_PROFILE_FINAL_LAYOUT'), 'Final FM player profile CSS override must be present.');
assert(prepare.includes('TF_PLAYER_PROFILE_REFINEMENT_2'), 'Second player profile refinement must be present.');
const finalLayoutAt = prepare.lastIndexOf('TF_PLAYER_PROFILE_FINAL_LAYOUT');
const legacyLandscapeAt = prepare.lastIndexOf('grid-template-columns: minmax(128px,.72fr) minmax(0,1.35fr) minmax(168px,.92fr)');
assert(finalLayoutAt > legacyLandscapeAt, 'Final profile layout must come after legacy landscape overrides.');
assert(prepare.includes('grid-template-columns:minmax(0,1.55fr) minmax(245px,1fr) !important'), 'Two-column profile header is required.');
assert(prepare.includes('grid-template-columns:minmax(150px,.72fr) minmax(0,2.42fr) minmax(170px,.86fr) !important'),
  'Position, wide attribute columns, and radar must use landscape space efficiently.');
assert(prepare.includes('overflow-wrap:normal !important') && prepare.includes('hyphens:none !important'),
  'Attribute and role labels must not break inside words.');
assert(prepare.includes('var portraitImageMarkup = portraitUrl'), 'A player-photo URL must be supported.');
assert(prepare.includes("'<img src=\"' + tfEscapePlayerHtml(portraitUrl)"), 'The portrait URL must be placed into an escaped image source.');
assert(prepare.includes('.tf-player-avatar.tf-player-portrait img'), 'The player-photo image must be cropped inside the portrait frame.');
assert(prepare.includes('tf-player-role-item-head'), 'Role rows must show readable names with star ratings.');
assert(prepare.includes('TF_PLAYER_PROFILE_TABS_REMOVED_1'),
  'The player profile must use the simplified continuous-scroll layout without section tabs.');
assert(!prepare.includes('tf-player-profile-tabs') &&
  !prepare.includes('tf-player-profile-tab') &&
  !prepare.includes('data-tf-profile-target') &&
  !prepare.includes('PinnedTabs'),
  'No inline tabs, cloned floating dock, or tab scroll handlers may remain in the profile.');
["tf-profile-overview","tf-profile-attributes","tf-profile-statistics","tf-profile-contract","tf-profile-development","tf-profile-reports"].forEach(function(sectionId) {
  assert(prepare.includes('id="' + sectionId + '"'),
    'Player profile section must remain available after tab removal: ' + sectionId);
});
assert(prepare.includes('if (tfPlayerListPanel) tfPlayerListPanel.classList.add("tf-player-list-hidden");') &&
  prepare.includes('screen.classList.add("open");'),
  'Opening a player profile must still hide the squad list and display the profile screen.');
assert(prepare.includes('id="tfPlayerProfileBack"') &&
  prepare.includes('id="tfPlayerProfileBackBottom"'),
  'Both profile return controls must remain available after tab removal.');

assert(prepare.includes('window.TFOpenPlayerProfileFromPage = function (playerId, returnPage)'),
  'A shared player-profile entry point must be available from every game section.');
assert(prepare.includes('var tfPlayerProfileReturnPage = "squad";') &&
  prepare.includes('var tfPlayerProfileReturnMainY = 0;'),
  'The profile must retain the origin section and its scroll position.');
assert(prepare.includes('var requestedPage = String(returnPage || activeName || "squad");'),
  'Opening a dossier must remember the exact active page unless a caller provides its origin.');
assert(prepare.includes('function tfClosePlayerProfile(restoreOrigin)') &&
  prepare.includes('document.getElementById("page-" + tfPlayerProfileReturnPage)'),
  'The back action must restore the exact page that opened the dossier.');
assert(prepare.includes('mainScroll.scrollTop = tfPlayerProfileReturnMainY') &&
  prepare.includes('window.scrollTo(0, tfPlayerProfileReturnWindowY)'),
  'Returning from the dossier must restore both main-panel and window scroll positions.');
assert(prepare.includes('window.TFClosePlayerProfile = function (restoreOrigin)') &&
  prepare.includes('window.TFClosePlayerProfile(false)'),
  'Primary navigation must close the dossier cleanly without restoring the previous page over the new destination.');
assert(prepare.includes('position:sticky !important;') &&
  prepare.includes('top:0 !important;') &&
  prepare.includes('tf-player-profile-toolbar button'),
  'The dossier back control must remain visible while the profile is scrolled.');
assert(prepare.includes('event.key === "Escape"') &&
  prepare.includes('tfClosePlayerProfile(true);'),
  'Escape must close the dossier and return to the origin page.');
assert(prepare.includes('window.TFOpenPlayerProfileFromRankings = function (playerId)') &&
  prepare.includes('return window.TFOpenPlayerProfileFromPage(playerId, "rankings");'),
  'Ranking profile links must use the same return-navigation system.');
assert(app.includes("window.TFOpenPlayerProfileFromPage(id,'transfers')"),
  'Transfer dossiers must open the full player profile with Transfers as their return target.');
assert(app.includes('class="tf-transfer-player-name" data-tf-profile='),
  'Transfer-list player names must be actionable profile links.');
assert(app.includes('class="tf-transfer-squad-player-name" data-tf-profile='),
  'The managed-squad roster must also expose clickable player profiles.');
assert(app.includes("if(typeof window.TFClosePlayerProfile==='function')window.TFClosePlayerProfile(false);"),
  'Changing the main navigation must dismiss an open profile instead of leaving a stale hidden dossier.');
assert(prepare.includes('CF: [50, 28], ST: [50, 13]'), 'Central forward position markers must not overlap.');
assert(app.includes("player.seasonStats={appearances:0,goals:0,assists:0,xG:0,xA:0,averageRating:null}"),
  'Player season statistics must remain truthful when no matches have been played.');
assert(app.includes("player.traits=styleCandidates.slice(0,3).map(function(item){return item.label;});"),
  'Empty player trait lists must be upgraded from the player attributes.');
assert(prepare.includes('TF_PLAYER_PROFILE_TOUCH_READABILITY_3'),
  'Touch-friendly player profile readability overrides must be present.');
const readabilityAt = prepare.lastIndexOf('TF_PLAYER_PROFILE_TOUCH_READABILITY_3');
assert(readabilityAt > finalLayoutAt,
  'Touch-friendly profile overrides must be applied after all legacy and final layout rules.');
const readabilityCss = prepare.slice(readabilityAt);
assert(!readabilityCss.includes('scroll-margin-top:124px !important;'),
  'Removing profile tabs must also remove the oversized tab-specific scroll gap.');
assert(readabilityCss.includes('font-size:9.5px !important;'),
  'Landscape player attributes and roles must remain readable on a short phone display.');
assert(readabilityCss.includes('white-space:normal !important') &&
  readabilityCss.includes('text-overflow:clip !important'),
  'Long player-role names must wrap instead of being clipped with ellipses.');


assert(prepare.includes('.tf-pitch-box.is-top') && prepare.includes('.tf-pitch-box.is-bottom'),
  'Pitch penalty-area boxes must use scoped modifier classes, not global top/bottom utility names.');
assert(prepare.includes('.tf-pitch-small-box.is-top') && prepare.includes('.tf-pitch-small-box.is-bottom'),
  'Pitch six-yard boxes must use scoped modifier classes.');
assert(prepare.includes('class="tf-pitch-box is-top"') && prepare.includes('class="tf-pitch-box is-bottom"'),
  'Penalty-area markup must match its scoped CSS modifiers.');
assert(prepare.includes('class="tf-pitch-small-box is-top"') && prepare.includes('class="tf-pitch-small-box is-bottom"'),
  'Six-yard-box markup must match its scoped CSS modifiers.');
assert(!prepare.includes('tf-pitch-box top') && !prepare.includes('tf-pitch-box bottom') &&
  !prepare.includes('tf-pitch-small-box top') && !prepare.includes('tf-pitch-small-box bottom'),
  'Generic .top/.bottom CSS classes must not be used by the mini pitch.');


assert(prepare.includes('TF_PLAYER_PROFILE_TABS_REMOVED_1') &&
  !prepare.includes('TF_PLAYER_PROFILE_PINNED_TABS_1') &&
  !prepare.includes('TF_PLAYER_PROFILE_PINNED_TABS_2'),
  'The old sticky and fixed tab implementations must be removed from the profile source.');
assert(!prepare.includes('scroll-margin-top:124px !important;'),
  'The continuous-scroll profile must not retain tab-specific anchor spacing.');

console.log('PLAYER PROFILE REFINEMENT TEST PASSED: readable FM layout, 0–20 attributes, roles, portrait slot and player style.');
