#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const [appPath,worldPath,indexPath,stylesPath]=process.argv.slice(2);
if(!appPath||!worldPath||!indexPath||!stylesPath)throw new Error("Pass app.js, world.json, index.html and styles.css.");

const app=fs.readFileSync(appPath,"utf8");
const world=JSON.parse(fs.readFileSync(worldPath,"utf8"));
const markup=fs.readFileSync(indexPath,"utf8");
const styles=fs.readFileSync(stylesPath,"utf8");

function addDays(date,days){
 return new Date(new Date(String(date)+"T12:00:00Z").getTime()+days*86400000).toISOString().slice(0,10);
}
function dayDifference(first,second){
 return Math.round((new Date(first+"T12:00:00Z").getTime()-new Date(second+"T12:00:00Z").getTime())/86400000);
}
function extractCalendarBlock(){
 const start=app.indexOf("const WORLD_FIXTURE_CALENDAR_VERSION=2;");
 const end=app.indexOf("function blankStats()",start);
 assert(start>=0&&end>start,"The production fixture-calendar generator must exist.");
 return app.slice(start,end);
}

const context={
 W:world,
 DAY:86400000,
 addDays,
 NATIONAL_CUP_CATALOG:[{id:"cup-eng"},{id:"cup-esp"},{id:"cup-ger"},{id:"cup-ita"},{id:"cup-fra"}],
 CONTINENTAL_CUP_CATALOG:[{id:"continental-high"},{id:"continental-league"},{id:"continental-challengers"}],
 CONTINENTAL_SEED_VERSION:1
};
vm.createContext(context);
vm.runInContext(extractCalendarBlock(),context);

const expectedLeagueMatches={
 "eng-pl":380,"eng-ch":552,"esp-1":380,
 "ger-1":306,"ita-1":380,"fra-1":306
};
let totalMatches=0;
const domesticByLeague={};

for(const league of world.leagues){
 const clubs=world.clubs.filter(function(club){return club.leagueId===league.id;});
 const matches=context.makeSchedule(league,"2026-07-01");
 const expected=clubs.length*(clubs.length-1);
 assert.equal(matches.length,expected,league.id+" must contain a complete home-and-away season.");
 assert.equal(matches.length,expectedLeagueMatches[league.id],"The expected 2026/27 fixture volume must remain stable.");
 totalMatches+=matches.length;
 domesticByLeague[league.id]=matches;

 const table=Object.fromEntries(clubs.map(function(club){
  return[club.id,{home:0,away:0,dates:[]}];
 }));
 const rounds=new Map();
 matches.forEach(function(match){
  assert(match.id&&match.homeId&&match.awayId&&match.date&&match.roundDate,"Every fixture must have stable IDs and dates.");
  assert.equal(match.leagueId,league.id);
  assert.equal(match.competitionType,"league");
  assert(match.date<="2027-06-30",league.id+" fixtures must finish before the season boundary.");
  assert(Number.isInteger(match.roundNumber)&&match.roundNumber>=1&&match.roundNumber<=2*(clubs.length-1));
  assert.equal(match.roundName,"Тур "+match.roundNumber);
  assert.match(match.kickoffTime,/^\d{2}:\d{2}$/,"Every fixture must have a kickoff time.");
  const weekday=new Date(match.date+"T12:00:00Z").getUTCDay();
  assert([0,3,5,6].includes(weekday),"League fixtures should use weekend dates or planned Wednesday rounds.");
  assert(table[match.homeId]&&table[match.awayId],"A fixture must only involve clubs from its own league.");
  table[match.homeId].home++;
  table[match.awayId].away++;
  table[match.homeId].dates.push(match.date);
  table[match.awayId].dates.push(match.date);
  if(!rounds.has(match.roundNumber))rounds.set(match.roundNumber,[]);
  rounds.get(match.roundNumber).push(match);
 });

 assert.equal(rounds.size,2*(clubs.length-1),league.id+" must have the correct number of rounds.");
 for(let round=1;round<=2*(clubs.length-1);round++){
  const fixtures=rounds.get(round)||[];
  assert.equal(fixtures.length,clubs.length/2,league.id+" round "+round+" must include every club exactly once.");
  const participants=fixtures.flatMap(function(match){return[match.homeId,match.awayId];});
  assert.equal(new Set(participants).size,clubs.length,"A club cannot play twice in one round.");
 }
 const finalRound=rounds.get(2*(clubs.length-1))||[];
 assert.equal(new Set(finalRound.map(function(match){return match.date;})).size,1,league.id+" final-round fixtures must share one season-end matchday.");
 Object.keys(table).forEach(function(clubId){
  const record=table[clubId];
  assert.equal(record.home,clubs.length-1,clubId+" must have one home match against every opponent.");
  assert.equal(record.away,clubs.length-1,clubId+" must have one away match against every opponent.");
  const dates=record.dates.slice().sort();
  assert.equal(new Set(dates).size,dates.length,clubId+" cannot have two league matches on the same day.");
  for(let index=1;index<dates.length;index++){
   assert(dayDifference(dates[index],dates[index-1])>=3,clubId+" must have at least three days between league fixtures.");
  }
 });
}
assert.equal(totalMatches,2304,"All six national leagues must schedule 2,304 home-and-away fixtures.");

const italian=world.leagues.find(function(league){return league.id==="ita-1";});
const italianRoundDates=Array.from(context.leagueCalendarRoundDates(italian,"2026-07-01",38));
assert(italianRoundDates.includes("2026-10-28"),"Serie A must retain the planned October midweek round.");
assert(italianRoundDates.includes("2027-01-06"),"Serie A must retain the planned January midweek round.");

const legacyFixture=domesticByLeague["eng-pl"][0];
const playedFixture=Object.assign({},legacyFixture,{
 date:"2026-09-04",roundDate:"2026-09-04",played:true,homeGoals:2,awayGoals:1
});
const oldSchedule={};
world.leagues.forEach(function(league){
 oldSchedule[league.id]=domesticByLeague[league.id].map(function(match){
  return match.id===legacyFixture.id?playedFixture:Object.assign({},match,{date:"2026-07-01"});
 });
});
oldSchedule["cup-eng"]=[{id:"old-cup",homeId:legacyFixture.homeId,awayId:legacyFixture.awayId,date:"2026-09-10",played:false}];
const migrated={
 date:"2026-11-02",seasonYear:2026,fixtureCalendarVersion:1,schedule:oldSchedule,
 cups:[{id:"old-cup"}],competitionSeason:2026,
 continentalCups:[{id:"old-cont"}],continentalCompetitionSeason:2026
};
assert.equal(context.ensureWorldFixtureCalendar(migrated),true,"Legacy saves must be upgraded to the current world fixture calendar.");
assert.equal(migrated.fixtureCalendarVersion,2);
assert.equal(migrated.schedule["eng-pl"].length,380);
const preserved=migrated.schedule["eng-pl"].find(function(match){return match.id===playedFixture.id;});
assert(preserved&&preserved.played,"Already played league fixtures must be preserved during migration.");
assert.equal(preserved.homeGoals,2);
assert.equal(preserved.awayGoals,1);
assert.equal(preserved.date,"2026-09-04","Played matches must retain their historical match date.");
assert.equal(migrated.cups.length,0,"Only unplayed cup schedules may be regenerated.");
assert.equal(migrated.continentalCups.length,0,"Only unplayed continental schedules may be regenerated.");
assert.equal(migrated.schedule["cup-eng"].length,0,"Stale unplayed domestic cup fixtures must be rebuilt.");
assert.equal(context.ensureWorldFixtureCalendar(migrated),false,"A migrated save must not be migrated a second time.");

const conflictFixture=domesticByLeague["eng-pl"].find(function(match){return match.roundNumber===4;});
const fixedCupDate=conflictFixture.date;
const conflictSchedule=Object.fromEntries(world.leagues.map(function(league){
 return[league.id,domesticByLeague[league.id].map(function(match){return Object.assign({},match);})];
}));
conflictSchedule["cup-eng"]=[{
 id:"played-national-cup",competitionType:"domestic-cup",
 homeId:conflictFixture.homeId,awayId:conflictFixture.awayId,
 date:fixedCupDate,played:true,homeGoals:1,awayGoals:0
}];
const playedCupState={
 date:"2026-11-02",seasonYear:2026,fixtureCalendarVersion:1,
 schedule:conflictSchedule,cups:[{id:"cup-eng"}],competitionSeason:2026,
 continentalCups:[],continentalCompetitionSeason:0
};
context.ensureWorldFixtureCalendar(playedCupState);
const movedFixture=playedCupState.schedule["eng-pl"].find(function(match){return match.id===conflictFixture.id;});
assert.notEqual(movedFixture.date,fixedCupDate,"Unplayed league fixtures must move away from a played cup fixture.");
assert.equal(playedCupState.schedule["cup-eng"][0].date,fixedCupDate,"Played cup dates must remain unchanged.");
assert.equal(playedCupState.schedule["cup-eng"][0].homeGoals,1,"Played cup scores must be preserved.");
assert(!calendarConflict(playedCupState,movedFixture),"A migrated league fixture cannot share a date with another fixture for either club.");

function calendarConflict(target,fixture){
 return Object.keys(target.schedule).some(function(scheduleId){
  return(Array.isArray(target.schedule[scheduleId])?target.schedule[scheduleId]:[]).some(function(other){
   return other&&other!==fixture&&other.date===fixture.date&&
    (other.homeId===fixture.homeId||other.awayId===fixture.homeId||other.homeId===fixture.awayId||other.awayId===fixture.awayId);
  });
 });
}

[
 "calendarCompetitionFilter","calendarClubFilter","calendarNextFixtures",
 "calendarMatchCount","calendarMonthMatchCount","calendarSeasonLabel"
].forEach(function(id){
 assert(markup.includes('id="'+id+'"'),"Calendar markup must provide "+id+".");
});
assert(markup.includes('id="calendarGrid"')&&markup.includes('id="dayEvents"'),
 "The global calendar must show a monthly grid and selected-day fixture list.");
assert(app.includes("function calendarVisibleFixtures()")&&app.includes("function calendarFixtureVisible(match)"),
 "The calendar must render the global fixture pool, not only the managed club.");
assert(app.includes("$('calendarCompetitionFilter').onchange")&&
 app.includes("$('calendarClubFilter').onchange")&&app.includes("$('calendarNextFixtures').onclick"),
 "Calendar filters and the nearest-fixtures shortcut must be connected.");
assert(app.includes("ensureWorldFixtureCalendar(s)")&&app.includes("ensureWorldFixtureCalendar(x)"),
 "Existing and imported careers must be migrated through the same fixture-calendar upgrade.");
assert(app.includes("['2026-09-08','2026-10-13','2026-11-24']")&&
 app.includes("['2026-09-17','2026-10-22','2026-11-26']"),
 "Continental group matchdays must use the planned European midweek windows.");
assert(app.includes("'-03-09'")&&app.includes("'-04-13'")&&app.includes("'-05-19'"),
 "Continental knockout rounds must be spread across spring.");
assert.match(styles,/#calendarHead,#calendarGrid\s*\{[^}]*grid-template-columns:repeat\(7,minmax\(0,1fr\)/,
 "The match calendar must retain seven equal weekday columns.");
assert.match(styles,/\.tf-calendar-fixture-list\s*\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)/,
 "The selected matchday must display fixtures in a compact two-column layout.");

console.log("GLOBAL FIXTURE CALENDAR TESTS PASSED",JSON.stringify({
 leagues:world.leagues.length,clubs:world.clubs.filter(function(club){return!!club.leagueId;}).length,
 domesticMatches:totalMatches,homeAway:"balanced",minimumRestDays:3,
 migration:"played league and cup results retained",filters:"all competitions and all clubs",
 continentalMatchdayWindows:["2026-09-08","2026-10-13","2026-11-24","2026-09-17","2026-10-22","2026-11-26"],
 knockoutWindows:["2027-03-09","2027-04-13","2027-05-19"]
}));
