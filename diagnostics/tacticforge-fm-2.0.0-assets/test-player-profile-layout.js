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
assert(prepare.includes('position:sticky') && prepare.includes('tf-player-profile-tabs'), 'Profile tabs must remain available while scrolling.');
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
assert(readabilityCss.includes('scroll-margin-top:124px !important;'),
  'Player profile tab targets must clear the fixed header and sticky tab strip.');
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


assert(prepare.includes('TF_PLAYER_PROFILE_PINNED_TABS_2'),
  'The fixed player-profile tab dock must be installed.');
const pinnedTabsStartMarker = '/* TF_PLAYER_PROFILE_PINNED_TABS_2:';
const pinnedTabsEndMarker = '/* End TF_PLAYER_PROFILE_PINNED_TABS_2. */';
const pinnedTabsAt = prepare.indexOf(pinnedTabsStartMarker);
const pinnedTabsEnd = prepare.indexOf(pinnedTabsEndMarker, pinnedTabsAt);
assert(pinnedTabsAt > readabilityAt && pinnedTabsEnd > pinnedTabsAt,
  'The fixed tab dock must override earlier responsive styles and have a complete CSS boundary.');
const pinnedTabsCss = prepare.slice(pinnedTabsAt, pinnedTabsEnd);
assert(pinnedTabsCss.includes('position:relative !important;') &&
  pinnedTabsCss.includes('top:auto !important;'),
  'The original tab strip must stay in normal document flow as a stable placeholder.');
assert(pinnedTabsCss.includes('.tf-player-profile-tabs.tf-player-profile-tabs-fixed') &&
  pinnedTabsCss.includes('position:fixed !important;') &&
  pinnedTabsCss.includes('z-index:99997 !important;'),
  'The portal tab dock must use fixed viewport positioning above profile content.');
assert(pinnedTabsCss.includes('background:#091827 !important;') &&
  pinnedTabsCss.includes('box-shadow:0 7px 14px rgba(0,0,0,.48) !important;'),
  'The fixed tab dock must have an opaque surface and clear visual separation.');
assert(prepare.includes('var dock = sourceTabs.cloneNode(true);') &&
  prepare.includes('document.body.appendChild(dock);'),
  'The fixed tab dock must be mounted outside the scrolling profile container.');
assert(prepare.includes('document.addEventListener("scroll", refreshProfilePinnedTabs, true)') &&
  prepare.includes('window.addEventListener("resize", refreshProfilePinnedTabs'),
  'The fixed dock must follow scrolling and viewport changes.');
assert(prepare.includes('nextDayRect.bottom + 8') &&
  prepare.includes('dock.style.top = top + "px";') &&
  prepare.includes('dock.style.left = left + "px";'),
  'The fixed dock must align below the live global header and with the profile content column.');
assert(prepare.includes('sourceTabs.style.visibility = "hidden";') &&
  prepare.includes('target.style.setProperty("scroll-margin-top", anchorOffset + "px", "important");'),
  'The in-flow placeholder must preserve layout and section links must clear the dock even over earlier important CSS.');
assert(prepare.includes('screen._tfPinnedTabsCleanup') &&
  prepare.includes('screen._tfPinnedTabsCleanup();'),
  'The fixed dock and scroll listeners must be disposed when the profile is rerendered or closed.');

console.log('PLAYER PROFILE REFINEMENT TEST PASSED: readable FM layout, 0–20 attributes, roles, portrait slot and player style.');
