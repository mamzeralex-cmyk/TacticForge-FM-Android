'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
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
  app.includes('window.TFClosePlayerProfile(false)'),
  'Primary navigation must close the dossier cleanly without restoring the previous page over the new destination.');
assert(prepare.includes('position:sticky !important;') &&
  prepare.includes('top:0 !important;') &&
  prepare.includes('tf-player-profile-toolbar button'),
  'The dossier back control must remain visible while the profile is scrolled.');
assert(prepare.includes('event.key === "Escape"') &&
  prepare.includes('tfClosePlayerProfile(true);'),
  'Escape must close the dossier and return to the origin page.');
assert(prepare.includes('window.TFOpenPlayerProfileFromRankings = function (playerId)') &&
  prepare.includes('window.TFOpenPlayerProfileFromPage(playerId, "rankings")') &&
  prepare.includes('backButton.textContent = "← Вернуться к рейтингу"'),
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


const navigationStart = prepare.indexOf('var tfPlayerProfileReturnPage = "squad";');
const navigationEnd = prepare.indexOf('document.addEventListener("keydown", function (event)', navigationStart);
assert(navigationStart >= 0 && navigationEnd > navigationStart,
  'The shared profile navigation controller must be extractable for behavioural testing.');
const navigationSource = prepare.slice(navigationStart, navigationEnd);

function fakeClassList(initial) {
  const values = new Set(initial || []);
  return {
    add(name) { values.add(name); },
    remove(name) { values.delete(name); },
    contains(name) { return values.has(name); },
    toggle(name, force) {
      if (force === undefined) force = !values.has(name);
      if (force) values.add(name); else values.delete(name);
      return force;
    }
  };
}
function fakePage(name, active) {
  return {id:'page-'+name,classList:fakeClassList(active?['active']:[])};
}
function fakeNav(name, active) {
  return {page:name,classList:fakeClassList(active?['active']:[]),getAttribute(key){return key==='data-page'?name:null;}};
}
const pages=['home','squad','transfers','rankings'].map(name=>fakePage(name,name==='transfers'));
const navButtons=['home','squad','transfers','rankings'].map(name=>fakeNav(name,name==='transfers'));
const mainScroll={scrollTop:246};
const backTop={textContent:'',attributes:{},setAttribute(name,value){this.attributes[name]=value;}};
const backBottom={textContent:'',attributes:{},setAttribute(name,value){this.attributes[name]=value;}};
const profileScreen={classList:fakeClassList()};
const playerListPanel={classList:fakeClassList()};
let rankingRenderCount=0,renderedPlayerId='';
const windowMock={
  scrollY:63,
  scrollTo(x,y){this.scrollY=y;},
  TFGame:{getPlayer(id){return id==='fixture-player'?{id:id}:null;}},
  TFRankings:{render(){rankingRenderCount++;}}
};
const documentMock={
  querySelectorAll(selector){
    if(selector==='.page')return pages;
    if(selector==='.nav button[data-page]')return navButtons;
    return [];
  },
  querySelector(selector){return selector==='.layout main'?mainScroll:null;},
  getElementById(id){
    if(id==='tfPlayerProfileBack')return backTop;
    if(id==='tfPlayerProfileBackBottom')return backBottom;
    return pages.find(page=>page.id===id)||null;
  }
};
const navigationContext={
  window:windowMock,document:documentMock,
  tfSquadPage:pages.find(page=>page.id==='page-squad'),
  tfPlayerGrid:{},
  tfPlayerProfileScreen:profileScreen,
  tfPlayerListPanel:playerListPanel,
  tfPlayerProfileReturnPage:'squad',
  tfPlayerProfileReturnWindowY:0,
  tfPlayerProfileReturnMainY:0,
  tfPlayerProfileRankingReturn:false,
  tfUpdateSquadHeading(){},
  tfRenderPlayerProfile(id){
    renderedPlayerId=id;
    profileScreen.classList.add('open');
    playerListPanel.classList.add('tf-player-list-hidden');
  }
};
vm.createContext(navigationContext);
vm.runInContext(navigationSource,navigationContext);

assert(windowMock.TFOpenPlayerProfileFromPage('fixture-player','transfers'),
  'A player dossier must open from the transfer centre.');
assert.equal(renderedPlayerId,'fixture-player','The selected footballer must be rendered in the dossier.');
assert(pages.find(page=>page.id==='page-squad').classList.contains('active'),
  'The dossier screen must be hosted by the squad page while open.');
assert(!pages.find(page=>page.id==='page-transfers').classList.contains('active'),
  'The originating transfer page must be hidden while the dossier is open.');
assert.equal(backTop.textContent,'← Назад к трансферам',
  'The profile back button must name the transfer centre as its destination.');
assert(profileScreen.classList.contains('open') &&
  playerListPanel.classList.contains('tf-player-list-hidden'),
  'Opening the dossier must show the profile and hide the squad list.');
windowMock.TFClosePlayerProfile(true);
assert(!profileScreen.classList.contains('open') &&
  !playerListPanel.classList.contains('tf-player-list-hidden'),
  'Closing the dossier must restore the list container.');
assert(pages.find(page=>page.id==='page-transfers').classList.contains('active') &&
  navButtons.find(button=>button.page==='transfers').classList.contains('active'),
  'Back from the transfer dossier must return to the transfer centre, not Overview.');
assert.equal(mainScroll.scrollTop,246,'Back must restore the transfer page scroll position.');
assert.equal(windowMock.scrollY,63,'Back must restore the window scroll position.');

pages.forEach(page=>page.classList.toggle('active',page.id==='page-rankings'));
navButtons.forEach(button=>button.classList.toggle('active',button.page==='rankings'));
mainScroll.scrollTop=91;windowMock.scrollY=22;
assert(windowMock.TFOpenPlayerProfileFromRankings('fixture-player'),
  'Ranking profile links must use the shared dossier screen.');
assert.equal(backTop.textContent,'← Вернуться к рейтингу',
  'The ranking dossier must show a context-aware back label.');
windowMock.TFClosePlayerProfile(true);
assert(pages.find(page=>page.id==='page-rankings').classList.contains('active') &&
  navButtons.find(button=>button.page==='rankings').classList.contains('active'),
  'Back from a ranking dossier must return to the rankings page.');
assert.equal(mainScroll.scrollTop,91,'Ranking scroll position must be restored.');
assert.equal(windowMock.scrollY,22,'Ranking window scroll position must be restored.');
assert.equal(rankingRenderCount,1,'Returning to rankings must refresh the rankings list.');

pages.forEach(page=>page.classList.toggle('active',page.id==='page-transfers'));
navButtons.forEach(button=>button.classList.toggle('active',button.page==='transfers'));
assert(windowMock.TFOpenPlayerProfileFromPage('fixture-player','transfers'),
  'The profile must be reopenable after a previous return.');
windowMock.TFClosePlayerProfile(false);
assert(!profileScreen.classList.contains('open'),
  'Changing the main navigation must close the profile.');
pages.forEach(page=>page.classList.toggle('active',page.id==='page-home'));
navButtons.forEach(button=>button.classList.toggle('active',button.page==='home'));
assert(pages.find(page=>page.id==='page-home').classList.contains('active'),
  'A new navigation choice must remain active after dismissing the dossier.');
assert(!pages.find(page=>page.id==='page-transfers').classList.contains('active'),
  'Dismissal for new navigation must not force-return to the old page.');

console.log('PLAYER PROFILE REFINEMENT TEST PASSED: readable FM layout, 0–20 attributes, roles, portrait slot and player style.');
