#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const [appPath, htmlPath, cssPath] = process.argv.slice(2);
if (!appPath || !htmlPath || !cssPath) {
  throw new Error('Usage: node test-calendar-matches-only.js <app.js> <index.html> <styles.css>');
}
const app = fs.readFileSync(appPath, 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const calendarStart = app.indexOf('function renderCalendar()');
const dayStart = app.indexOf('function renderDayEvents(date)', calendarStart);
const nextFunction = app.indexOf('\nlet tableViewMode', dayStart);
assert.ok(calendarStart >= 0 && dayStart > calendarStart, 'Calendar rendering functions must exist');
assert.ok(nextFunction > dayStart, 'Calendar day renderer boundary must exist');
const renderCalendar = app.slice(calendarStart, dayStart);
const renderDayEvents = app.slice(dayStart, nextFunction);
assert.match(renderCalendar, /calendarMatches\(filter\)/, 'Calendar grid must use scheduled fixtures');
assert.match(renderCalendar, /cal-match-count/, 'Calendar must show match counts');
assert.match(renderCalendar, /cal-cup-count/, 'Calendar must show cup-match counts');
assert.match(renderDayEvents, /fixtureRows/, 'Selected day must list actual fixtures');
assert.match(renderDayEvents, /Предстоящий матч|match\.played/, 'Selected day must show match status or result');
assert.doesNotMatch(renderCalendar, /training|трениров|calendarNotes|state\.training|hasManagedFixtureOnDate/i,
  'Calendar grid must not include training logic or notes');
assert.doesNotMatch(renderDayEvents, /training|трениров|calendarNotes|state\.training|hasManagedFixtureOnDate/i,
  'Selected-day schedule must not include training logic or notes');
const pageStart = html.indexOf('<section class="page" id="page-calendar">');
const pageEnd = html.indexOf('<section class="page" id="page-table">', pageStart);
assert.ok(pageStart >= 0 && pageEnd > pageStart, 'Calendar page must exist');
const calendarMarkup = html.slice(pageStart, pageEnd);
assert.match(calendarMarkup, /Чемпионаты/, 'Calendar legend must identify league fixtures');
assert.match(calendarMarkup, /Национальные кубки/, 'Calendar legend must identify domestic cup fixtures');
assert.match(calendarMarkup, /Еврокубки/, 'Calendar legend must identify continental fixtures');
assert.doesNotMatch(calendarMarkup, /трениров|training|🏃/i, 'Calendar markup must not mention training');
assert.match(html, /id="page-training"/, 'The separate Training tab must remain available');
assert.match(app, /function renderTraining\(/, 'Training page renderer must remain intact');
assert.doesNotMatch(css, /\.cal-training|\.tf-calendar-training|\.tf-calendar-matchday/,
  'Calendar must not retain training-only styles');
assert.match(app, /String\(state\.date\)\.slice\(0,7\)/, 'Calendar opens at the current career month');
assert.match(app, /calendarMonthManuallyChanged/, 'Manual month navigation state must be tracked');
assert.match(app, /calendarMonthManuallyChanged=false;renderCalendar\(\)/, 'Today action must return to the live career month');
assert.match(html, /id="currentMonth"/, 'Calendar must include a return-to-current-month action');
assert.match(css, /#calendarGrid \.cal-empty\{min-height:70px\}/, 'Mobile empty cells must match day-cell height');
console.log('PASS: calendar contains match fixtures only; the separate Training tab remains intact.');
