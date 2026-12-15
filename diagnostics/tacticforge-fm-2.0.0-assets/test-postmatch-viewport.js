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
assert.equal(statsEl.scrollTop, 0, 'The statistics pane must reset to its first row.');


const layoutStart = workflow.lastIndexOf('/* Keep the report readable on short landscape screens:');
assert(layoutStart >= 0, 'The non-collapsing post-match report layout must be present.');
const layoutEnd = workflow.indexOf('</style>', layoutStart);
assert(layoutEnd > layoutStart, 'The post-match layout CSS must remain inside the application stylesheet.');
const layoutCss = workflow.slice(layoutStart, layoutEnd);
assert(layoutCss.includes('#tf-postmatch-stage:not(.hidden) {') &&
  layoutCss.includes('overflow-y:auto !important;'),
  'The report page must scroll when the full report exceeds the viewport.');
assert(layoutCss.includes('.tf-postmatch-stats-card {') &&
  layoutCss.includes('min-height:190px !important;') &&
  layoutCss.includes('flex:0 0 auto !important;'),
  'The statistics card must retain a real minimum height.');
assert(layoutCss.includes('#tf-postmatch-stage #tfLiveStats {') &&
  layoutCss.includes('min-height:150px !important;') &&
  layoutCss.includes('overflow-y:auto !important;'),
  'The statistics rows must have their own non-collapsing scroll area.');
assert(layoutCss.includes('.tf-postmatch-actions {') &&
  layoutCss.includes('position:sticky !important;') &&
  layoutCss.includes('bottom:0 !important;'),
  'The action buttons must remain reachable at the bottom of the report.');

console.log('POST-MATCH VIEWPORT TEST PASSED: page scroll, guaranteed statistics height and sticky actions.');
