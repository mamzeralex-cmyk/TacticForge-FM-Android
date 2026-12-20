'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function extractFunction(source, name) {
  const match = new RegExp('\\bfunction\\s+' + name + '\\s*\\(').exec(source);
  if (!match) throw new Error('Missing production function: ' + name);
  const open = source.indexOf('{', match.index + match[0].length);
  let depth = 0, quote = null, escaped = false, line = false, block = false;
  for (let i = open; i < source.length; i += 1) {
    const ch = source[i], next = source[i + 1];
    if (line) { if (ch === '\n') line = false; continue; }
    if (block) { if (ch === '*' && next === '/') { block = false; i += 1; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (ch === '\\') { escaped = true; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '/' && next === '/') { line = true; i += 1; continue; }
    if (ch === '/' && next === '*') { block = true; i += 1; continue; }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; continue; }
    if (ch === '{') depth += 1;
    if (ch === '}' && --depth === 0) return source.slice(match.index, i + 1);
  }
  throw new Error('Unclosed production function: ' + name);
}

const appPath = process.argv[2];
if (!appPath) throw new Error('Expected production app.js path.');
const app = fs.readFileSync(appPath, 'utf8');
const htmlPath = require('node:path').join(__dirname, 'index.html');
const indexHtml = fs.readFileSync(htmlPath, 'utf8');

const leaguePanelStart = indexHtml.indexOf('<section id="tableLeaguesPanel"');
const standingsTableStart = indexHtml.indexOf('<div class="tablewrap"><table>', leaguePanelStart);
const tournamentStatsMount = indexHtml.indexOf('<div id="leagueCompetitionStats"></div>', leaguePanelStart);
assert(leaguePanelStart >= 0 && standingsTableStart > leaguePanelStart &&
  tournamentStatsMount > standingsTableStart,
  'The standings table must appear before the tournament statistics panel.');

const names = [
  'ensureCompetitionStatsState',
  'recordCompetitionPlayerRows',
  'recordCompetitionPlayerPerformance',
  'simulateAICompetitionPlayerRows',
  'competitionTeamStatistics',
  'renderCompetitionStatisticsPanel',
  'hash',
  'scoreMatch'
];
const declarations = names.map(name => extractFunction(app, name)).join('\n');

const managed = [
  { id: 'm-gk', name: 'Manager Keeper', clubId: 'managed', group: 'GK', ca: 75 },
  { id: 'm-fw', name: 'Manager Striker', clubId: 'managed', group: 'FW', ca: 82 },
  { id: 'm-mf', name: 'Manager Creator', clubId: 'managed', group: 'MF', ca: 80 },
  { id: 'm-df', name: 'Manager Defender', clubId: 'managed', group: 'DF', ca: 78 }
];
const rival = [
  { id: 'r-gk', name: 'Rival Keeper', clubId: 'rival', group: 'GK', ca: 76 },
  { id: 'r-fw', name: 'Rival Striker', clubId: 'rival', group: 'FW', ca: 81 },
  { id: 'r-mf', name: 'Rival Creator', clubId: 'rival', group: 'MF', ca: 79 },
  { id: 'r-df', name: 'Rival Defender', clubId: 'rival', group: 'DF', ca: 77 }
];
for (const clubId of ['managed', 'rival']) {
  const roster = clubId === 'managed' ? managed : rival;
  for (let i = 0; i < 12; i += 1) {
    const groups = ['GK', 'DF', 'MF', 'FW'];
    roster.push({
      id: clubId + '-extra-' + i, name: clubId + ' Extra ' + i,
      clubId, group: groups[i % groups.length], ca: 58 + i
    });
  }
}
const third = [], fourth = [];
for (const clubId of ['third', 'fourth']) {
  for (let i = 0; i < 15; i += 1) {
    const groups = ['GK', 'DF', 'MF', 'FW'];
    (clubId === 'third' ? third : fourth).push({
      id: clubId + '-' + i, name: clubId + ' Player ' + i,
      clubId, group: groups[i % groups.length], ca: 55 + i
    });
  }
}
const clubs = [
  { id: 'managed', name: 'Manager FC', shortName: 'Manager', strength: 70 },
  { id: 'rival', name: 'Rival FC', shortName: 'Rival', strength: 70 },
  { id: 'third', name: 'Third FC', shortName: 'Third', strength: 70 },
  { id: 'fourth', name: 'Fourth FC', shortName: 'Fourth', strength: 70 }
];
const state = {
  date: '2026-07-01',
  seasonYear: 2026,
  managedClubId: 'managed',
  players: managed.concat(rival, third, fourth),
  schedule: {
    'league-test': [
      { id: 'l1', played: true, homeId: 'managed', awayId: 'rival', homeGoals: 2, awayGoals: 0 },
      { id: 'l2', played: true, homeId: 'rival', awayId: 'third', homeGoals: 1, awayGoals: 1 },
      { id: 'l3', played: true, homeId: 'third', awayId: 'managed', homeGoals: 0, awayGoals: 3 }
    ]
  },
  standings: {},
  dynamics: {}
};
const context = {
  state,
  clubById: new Map(clubs.map(club => [club.id, club])),
  hash(value) {
    let h = 2166136261;
    for (let i = 0; i < String(value).length; i += 1) h = Math.imul(h ^ String(value).charCodeAt(i), 16777619);
    return h >>> 0;
  },
  clamp(value, min, max) { return Math.max(min, Math.min(max, value)); },
  rand() { return 0.5; },
  esc(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); },
  finalizeNationalCupFixture(match) { match.winnerId = Number(match.homeGoals) >= Number(match.awayGoals) ? match.homeId : match.awayId; },
  finalizeContinentalCupFixture(match) { match.winnerId = Number(match.homeGoals) >= Number(match.awayGoals) ? match.homeId : match.awayId; },
  Math, String, Number, Object, Array, RegExp
};
vm.createContext(context);
vm.runInContext(declarations, context);

const snapshot = {
  score: { home: 2, away: 1 },
  playerStats: [
    { playerId: 'm-fw', side: 'home', name: 'Manager Striker', role: 'FW', minutesPlayed: 90, goals: 2, assists: 0, rating: 8.9, shots: 4, shotsOnTarget: 3 },
    { playerId: 'm-mf', side: 'home', name: 'Manager Creator', role: 'MF', minutesPlayed: 90, goals: 0, assists: 1, rating: 8.1, completedPasses: 45 },
    { playerId: 'm-gk', side: 'home', name: 'Manager Keeper', role: 'GK', minutesPlayed: 90, goals: 0, assists: 0, rating: 7.0 },
    { playerId: 'r-fw', side: 'away', name: 'Rival Striker', role: 'FW', minutesPlayed: 90, goals: 1, assists: 0, rating: 7.4 },
    { playerId: 'r-gk', side: 'away', name: 'Rival Keeper', role: 'GK', minutesPlayed: 90, goals: 0, assists: 0, rating: 5.8 }
  ]
};
const meta = {
  fixtureId: 'managed-cup-final', competitionId: 'cup-test',
  managedClubId: 'managed', opponentClubId: 'rival',
  managedGoals: 2, opponentGoals: 1
};
assert.equal(context.recordCompetitionPlayerPerformance(snapshot, meta, state), true,
  'A managed 2D match must be recorded under its exact tournament.');
const cupPlayers = state.competitionStats.competitions['cup-test'].players;
assert.equal(cupPlayers['m-fw'].goals, 2);
assert.equal(cupPlayers['m-mf'].assists, 1);
assert.equal(cupPlayers['r-fw'].goals, 1, 'Opponent players must be counted too.');
assert.equal(cupPlayers['m-gk'].cleanSheets, 0);
assert.equal(context.recordCompetitionPlayerPerformance(snapshot, meta, state), false,
  'The same tournament fixture cannot be counted twice.');
assert.equal(cupPlayers['m-fw'].appearances, 1, 'Duplicate finalization must not double-count appearances.');

const secondMeta = Object.assign({}, meta, { fixtureId: 'same-player-league-match', competitionId: 'league-test' });
assert.equal(context.recordCompetitionPlayerPerformance(snapshot, secondMeta, state), true);
assert.equal(state.competitionStats.competitions['league-test'].players['m-fw'].goals, 2);
assert.equal(state.competitionStats.competitions['cup-test'].players['m-fw'].appearances, 1,
  'League and cup player statistics must remain isolated.');

const simulated = context.simulateAICompetitionPlayerRows(state, {
  id: 'ai-fixture', homeId: 'managed', awayId: 'rival'
}, 3, 1);
assert.equal(simulated.length, 22, 'AI matches must record an 11-player lineup for each club.');
assert.equal(simulated.filter(row => row.clubId === 'managed').reduce((sum, row) => sum + row.goals, 0), 3,
  'AI scorer credits must add up to the exact home score.');
assert.equal(simulated.filter(row => row.clubId === 'rival').reduce((sum, row) => sum + row.goals, 0), 1,
  'AI scorer credits must add up to the exact away score.');
assert.ok(simulated.every(row => row.minutesPlayed === 90 && row.rating >= 4.5 && row.rating <= 10));
assert.equal(context.recordCompetitionPlayerRows(state, 'continental-test', 'ai-fixture', simulated), true);
assert.equal(Object.keys(state.competitionStats.competitions['continental-test'].players).length, 22);

const standings = context.competitionTeamStatistics(state, 'league-test');
const managerTeam = standings.find(row => row.clubId === 'managed');
assert.deepEqual(
  { played: managerTeam.played, w: managerTeam.w, d: managerTeam.d, l: managerTeam.l, gf: managerTeam.gf, ga: managerTeam.ga, gd: managerTeam.gd, pts: managerTeam.pts, cleanSheets: managerTeam.cleanSheets },
  { played: 2, w: 2, d: 0, l: 0, gf: 5, ga: 0, gd: 5, pts: 6, cleanSheets: 2 },
  'Competition team tables must be calculated from that competition only.'
);

const panel = context.renderCompetitionStatisticsPanel('cup-test');
assert.ok(panel.includes('Статистика турнира'));
assert.ok(panel.includes('Командная статистика'));
assert.ok(panel.includes('Бомбардиры'));
assert.ok(panel.includes('Ассистенты'));
assert.ok(panel.includes('Manager Striker'));
assert.ok(panel.includes('Rival Striker'));

const leaguePanelStart = indexHtml.indexOf('<section id="tableLeaguesPanel"');
const cupPanelStart = indexHtml.indexOf('<section id="tableCupsPanel"');
assert.ok(leaguePanelStart >= 0 && cupPanelStart > leaguePanelStart, 'League table panel must exist.');
const leaguePanelHtml = indexHtml.slice(leaguePanelStart, cupPanelStart);
const leagueStatsPosition = leaguePanelHtml.indexOf('<div id="leagueCompetitionStats"></div>');
const leagueTablePosition = leaguePanelHtml.indexOf('<div class="tablewrap">');
assert.ok(leagueStatsPosition >= 0 && leagueStatsPosition < leagueTablePosition,
  'League tournament statistics must appear above the standings table.');

const nationalRenderer = extractFunction(app, 'renderCompetitions');
const nationalTitlePosition = nationalRenderer.indexOf("+'</h3>");
const nationalStatsPosition = nationalRenderer.indexOf('renderCompetitionStatisticsPanel(cup.id)');
const nationalDetailsPosition = nationalRenderer.indexOf('tf-competition-trophy');
assert.ok(nationalTitlePosition >= 0 && nationalTitlePosition < nationalStatsPosition && nationalStatsPosition < nationalDetailsPosition,
  'National cup statistics must appear near the top of each cup card.');

const continentalRenderer = extractFunction(app, 'renderContinentalCompetitions');
const continentalTitlePosition = continentalRenderer.indexOf("+'</h3>");
const continentalStatsPosition = continentalRenderer.indexOf('renderCompetitionStatisticsPanel(cup.id)');
const continentalDetailsPosition = continentalRenderer.indexOf('tf-competition-trophy');
assert.ok(continentalTitlePosition >= 0 && continentalTitlePosition < continentalStatsPosition && continentalStatsPosition < continentalDetailsPosition,
  'Continental cup statistics must appear near the top of each cup card.');

const aiState = {
  managedClubId: 'not-involved', seasonYear: 2026,
  players: managed.concat(rival),
  standings: {},
  schedule: { 'cup-ai': [] }
};
context.state = aiState;
const aiMatch = { id: 'ai-cup-game', competitionId: 'cup-ai', leagueId: 'league-test',
  competitionType: 'domestic-cup', homeId: 'managed', awayId: 'rival', played: false };
assert.equal(context.scoreMatch(aiMatch), true, 'An AI cup fixture must still use the normal result simulator.');
assert.equal(aiMatch.played, true);
const aiCup = aiState.competitionStats.competitions['cup-ai'];
assert.ok(aiCup && aiCup.processedFixtures.includes('ai-cup-game'),
  'AI tournament fixtures must feed their own tournament-stat bucket.');
assert.equal(Object.values(aiCup.players).reduce((sum, row) => sum + row.goals, 0),
  aiMatch.homeGoals + aiMatch.awayGoals,
  'AI tournament player goals must reconcile to the match score.');

console.log('TOURNAMENT STATISTICS TEST PASSED: per-competition player stats, AI scoreline reconciliation, opponent attribution, clean sheets, duplicate protection, isolated league/cup/continental ledgers and tournament panel rendering.');
