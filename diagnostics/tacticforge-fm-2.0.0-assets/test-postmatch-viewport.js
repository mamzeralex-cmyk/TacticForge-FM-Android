#!/usr/bin/env node
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const workflowPath = process.argv[2];
if (!workflowPath) throw new Error('Expected the build workflow path.');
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
const modal = {
  scrollTop: 45,
  querySelector(selector) {
    assert.equal(selector, '.tf-cm-box');
    return box;
  }
};
const context = { modal, postMatchStage };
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

console.log('POST-MATCH VIEWPORT TEST PASSED: modal, content box and report scroll positions reset together.');
