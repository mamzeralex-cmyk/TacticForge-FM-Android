#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const workflowPath = process.argv[2];
if (!workflowPath) throw new Error('Expected the match integration source path.');
const workflow = fs.readFileSync(workflowPath, 'utf8');

const helperStart = workflow.lastIndexOf('function resetPostMatchViewport() {');
const helperEnd = workflow.indexOf('function renderPostMatchReport(snapshot) {', helperStart);
assert(helperStart >= 0 && helperEnd > helperStart,
  'The dedicated post-match viewport reset helper must be present before report rendering.');

const reportStart = helperEnd;
const reportEnd = workflow.indexOf('function returnToPostMatchPitch() {', reportStart);
assert(reportEnd > reportStart, 'The post-match report function must remain complete.');
const reportSource = workflow.slice(reportStart, reportEnd);
assert(reportSource.includes('resetPostMatchViewport();'),
  'Opening the post-match report must reset its scroll position immediately.');
assert(reportSource.includes('requestAnimationFrame(resetPostMatchViewport)'),
  'Opening the post-match report must reset scrolling again after the layout is committed.');
assert(!reportSource.includes('statsEl.scrollTop = 0;'),
  'The report must not manipulate a nested statistics scroller when switching tabs.');
assert(reportSource.includes('matchOrder.homeName + " " + homeGoals + "–" + awayGoals + " " + matchOrder.awayName'),
  'The compact post-match header must identify both teams and the final score.');

const box = { scrollTop: 91 };
const postMatchStage = { scrollTop: 62 };
const statsEl = { scrollTop: 37 };
const modal = {
  scrollTop: 45,
  querySelector(selector) {
    assert.equal(selector, '.tf-cm-box');
    return box;
  }
};
const context = { modal, postMatchStage, statsEl };
vm.createContext(context);
vm.runInContext(
  workflow.slice(helperStart, helperEnd) +
    '\nthis.__resetPostMatchViewport = resetPostMatchViewport;',
  context
);

context.__resetPostMatchViewport();
assert.equal(modal.scrollTop, 0, 'The outer match modal must return to the top.');
assert.equal(box.scrollTop, 0, 'The match content box must return to the top.');
assert.equal(postMatchStage.scrollTop, 0, 'The post-match report must return to its score summary.');
assert.equal(statsEl.scrollTop, 37,
  'The statistics element is not a scroll container; only the outer report page is reset.');

const layoutStart = workflow.indexOf('/* TacticForge landscape readability pass:');
assert(layoutStart >= 0, 'The final landscape readability overrides must be present.');
const layoutEnd = workflow.indexOf('"""', layoutStart);
assert(layoutEnd > layoutStart, 'The landscape CSS block must be complete.');
const layoutCss = workflow.slice(layoutStart, layoutEnd);
assert(layoutCss.includes('#tf-live-stage #tfLiveControlDrawer[open] {') &&
  layoutCss.includes('width:min(148px,36vw) !important;') &&
  layoutCss.includes('max-height:calc(100vh - 88px) !important;'),
  'The expanded live tactics drawer must be compact and scrollable on short landscape screens.');
assert(layoutCss.includes('#tf-postmatch-stage:not(.hidden) {') &&
  layoutCss.includes('overflow-y:auto !important;') &&
  layoutCss.includes('overscroll-behavior:contain !important;'),
  'The post-match page must remain the single scroll container with contained touch scrolling.');
assert(layoutCss.includes('#tf-postmatch-stage .tf-postmatch-stats-card {') &&
  layoutCss.includes('overflow:visible !important;'),
  'The statistics card must not clip its sticky tab strip.');
assert(layoutCss.includes('#tf-postmatch-stage #tfLiveStats {') &&
  layoutCss.includes('max-height:none !important;') &&
  layoutCss.includes('overflow:visible !important;'),
  'The statistics must not create a nested scroll area.');
assert(layoutCss.includes('#tf-postmatch-stage .tf-postmatch-tabs {') &&
  layoutCss.includes('position:sticky !important;') &&
  layoutCss.includes('top:0 !important;') &&
  layoutCss.includes('z-index:20 !important;') &&
  layoutCss.includes('scroll-margin-top:48px !important;'),
  'The report tabs and active pane must align without clipping the first player row.');
assert(layoutCss.includes('#tf-live-stage .tf-halftime-panel:not(.hidden) {') &&
  layoutCss.includes('display:grid !important;') &&
  layoutCss.includes('#tf-live-stage .tf-halftime-plan-options {') &&
  layoutCss.includes('grid-template-columns:repeat(3,minmax(0,1fr)) !important;'),
  'The half-time screen must fit its summary and three tactical choices on a landscape phone.');
assert(workflow.includes('.tf-postmatch-actions {') &&
  workflow.includes('position:sticky !important;') &&
  workflow.includes('bottom:0 !important;'),
  'The post-match action buttons must remain reachable at the bottom of the report.');


const nextDayRuleStart = workflow.indexOf('.top .topmeta #tfTopNextDay {');
const nextDayRule = workflow.slice(nextDayRuleStart, workflow.indexOf('}', nextDayRuleStart) + 1);
assert(nextDayRuleStart >= 0 &&
  nextDayRule.includes('position:absolute !important;') &&
  nextDayRule.includes('top:50% !important;') &&
  nextDayRule.includes('right:14px !important;'),
  'The Next Day action must stay at the top-right and not push the date/season.');

const liveDockStart = workflow.indexOf('#tf-live-stage #tfLiveSidePanel {', 170000);
const liveDockRule = workflow.slice(liveDockStart, workflow.indexOf('}', liveDockStart) + 1);
assert(liveDockStart >= 0 &&
  liveDockRule.includes('left:7px !important;') &&
  liveDockRule.includes('right:auto !important;'),
  'The live-match side tab must be docked on the left side of the pitch.');

const tacticsDrawerStart = workflow.indexOf('#tf-live-stage #tfLiveControlDrawer[open] {', liveDockStart);
const tacticsDrawerRule = workflow.slice(tacticsDrawerStart, workflow.indexOf('}', tacticsDrawerStart) + 1);
assert(tacticsDrawerStart >= 0 &&
  tacticsDrawerRule.includes('left:0 !important;') &&
  tacticsDrawerRule.includes('right:auto !important;'),
  'The expanded live tactics drawer must open inward from the left edge.');

console.log('POST-MATCH VIEWPORT TEST PASSED: compact live tactics, one report scroll root, visible tabs and sticky actions.');
