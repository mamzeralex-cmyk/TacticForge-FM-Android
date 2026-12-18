#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const appPath=process.argv[2],worldPath=process.argv[3],worldJsPath=process.argv[4],indexPath=process.argv[5];
if(!appPath||!worldPath||!worldJsPath||!indexPath)throw new Error("Pass app.js, data/world.json, data/world.js and index.html.");
const source=fs.readFileSync(appPath,"utf8");
const world=JSON.parse(fs.readFileSync(worldPath,"utf8"));
const markup=fs.readFileSync(indexPath,"utf8");
const layoutStyles=fs.readFileSync(path.join(path.dirname(indexPath),"styles.css"),"utf8");
const androidPrepareScript=fs.readFileSync(path.resolve(path.dirname(indexPath),"../../scripts/ci/prepare-android-project.sh"),"utf8");
const stylesPath=path.join(path.dirname(indexPath),"styles.css");
const runtimeContext={window:{}};
vm.runInNewContext(fs.readFileSync(worldJsPath,"utf8"),runtimeContext);
const runtimeWorld=runtimeContext.window.TF_WORLD;
assert(runtimeWorld,"The runtime database must assign window.TF_WORLD.");
assert.equal(runtimeWorld.clubs.length,world.clubs.length,"world.js and world.json must have the same club count.");
assert.deepEqual(Array.from(runtimeWorld.clubs,club=>club.id),world.clubs.map(club=>club.id),"The runtime world.js must match the canonical world.json club order.");
assert.equal(runtimeWorld.clubs.filter(club=>club.continentalOnly===true).length,17,"The runtime world must include all 17 added European-only clubs.");
assert.match(markup, /#continentalCompetitionGrid\s*\{\s*grid-template-columns:\s*minmax\(0,1fr\)\s*\}/,
 "Continental tournaments must use the full content width instead of leaving half the third row empty.");
assert.match(markup, /#continentalCompetitionGrid \.tf-continental-group table\s*\{[^}]*table-layout:\s*fixed/,
 "Continental group tables must use fixed table layout so columns stay inside their cards.");
assert.match(markup, /#continentalCompetitionGrid \.tf-continental-group table\s*\{[^}]*min-width:\s*0\s*!important[^}]*table-layout:\s*fixed/,
 "Continental group tables must override the global 600px table minimum width.");
assert.match(markup, /#continentalCompetitionGrid \.tf-continental-group th\s*\{\s*position:\s*static\s*\}/,
 "Continental group headers must not inherit the global sticky table-header positioning.");
assert.match(layoutStyles, /\.calendar-grid\s*\{[^}]*grid-template-columns:\s*repeat\(7,\s*minmax\(0,\s*1fr\)\)/,
 "The seven career-calendar weekday columns must have equal, shrinkable widths.");
assert.match(layoutStyles, /\.cal-cell\s*\{[^}]*min-width:\s*0[^}]*overflow:\s*hidden/,
 "Calendar day cells must be allowed to shrink without overflowing their columns.");
assert.ok(androidPrepareScript.includes('for filename in ("index.html", "styles.css", "app.js"):'),
 "Android preparation must package the canonical styles.css linked by index.html.");
assert.match(markup, /#continentalCompetitionGrid \.tf-continental-group td:nth-child\(2\)\s*\{[^}]*max-width:\s*none/,
 "Club names must be allowed to use the available width in group tables.");
assert.match(markup, /#continentalCompetitionGrid \.tf-continental-group th:nth-child\(5\),#continentalCompetitionGrid \.tf-continental-group td:nth-child\(5\)\s*\{[^}]*width:\s*34px/,
 "The points column must remain visible and keep a fixed width.");

assert.equal(world.clubs.length,137,"European entrants must be included in the world database.");
const europe=world.clubs.filter(club=>club.continentalOnly===true);
assert.equal(europe.length,17,"Seventeen additional European clubs must be available.");
assert(europe.every(club=>club.leagueId==="uefa-pool"&&club.league==="Континентальные турниры"&&club.country&&club.countryCode&&club.city&&club.stadium),
 "European-only clubs must have stable IDs, country, city, stadium and a dedicated pool.");
const expected={
 "continental-high":[
  "eng-pl-02","eng-pl-14","eng-pl-15","eng-pl-16","esp-1-02","esp-1-07","esp-1-15","esp-1-16",
  "ger-1-01","ger-1-02","ger-1-03","ita-1-08","ita-1-14","ita-1-16","fra-1-14","fra-1-08"
 ],
 "continental-league":[
  "ita-1-09","ita-1-12","esp-1-17","esp-1-04","ger-1-06","ger-1-05","fra-1-10","fra-1-09",
  "eng-pl-08","eng-pl-19","eu-por-benfica","eu-sco-celtic","eu-ned-az","eu-aut-salzburg","eu-bel-anderlecht","eu-gre-olympiacos"
 ],
 "continental-challengers":[
  "ita-1-01","eng-pl-05","esp-1-08","ger-1-07","fra-1-11","eu-ned-ajax","eu-ned-twente","eu-por-braga",
  "eu-bel-gent","eu-den-copenhagen","eu-den-midtjylland","eu-gre-panathinaikos","eu-tur-trabzonspor",
  "eu-srb-crvena-zvezda","eu-sco-hearts","eu-cro-hajduk"
 ]
};
function extractFunction(name){
 const hit=new RegExp("\\bfunction\\s+"+name+"\\s*\\(").exec(source);
 assert(hit,"Missing "+name);
 const open=source.indexOf("{",hit.index+hit[0].length);
 let depth=0,quote=null,escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch.charCodeAt(0)===10)line=false;continue;}
  if(block){if(ch==="*"&&next==="/"){block=false;i++;}continue;}
  if(quote){if(escaped){escaped=false;continue;}if(ch.charCodeAt(0)===92){escaped=true;continue;}if(ch===quote)quote=null;continue;}
  if(ch==="/"&&next==="/"){line=true;i++;continue;}
  if(ch==="/"&&next==="*"){block=true;i++;continue;}
  if(ch==="'"||ch==='"'||ch==="\x60"){quote=ch;continue;}
  if(ch==="{")depth++;
  if(ch==="}"&&--depth===0)return source.slice(hit.index,i+1);
 }
 throw new Error("Unclosed "+name);
}
const seedStart=source.indexOf("const CONTINENTAL_SEEDS_2026=");
const seedEnd=source.indexOf("const CONTINENTAL_SEED_VERSION",seedStart);
assert(seedStart>=0&&seedEnd>seedStart,"2026/27 continental seed catalog is missing.");
const seedSource=source.slice(seedStart,seedEnd);
const clubById=new Map(world.clubs.map(club=>[club.id,club]));
function hash(value){let h=2166136261;const text=String(value);for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;}
const context={W:world,clubById,hash};
vm.createContext(context);
const declarations=[
 extractFunction("continentalCupEntrants"),
 extractFunction("buildContinentalGroups"),
 extractFunction("ensureWorldClubData")
].join("\n");
vm.runInContext(seedSource+"\n"+declarations+"\nglobalThis.seeds=CONTINENTAL_SEEDS_2026;globalThis.entrants=continentalCupEntrants;globalThis.groups=buildContinentalGroups;globalThis.migrateWorld=ensureWorldClubData;",context);
const keys=Object.keys(expected);
assert.equal(keys.length,3);
const all=new Set();
for(const id of keys){
 const wanted=expected[id];
 const actual=Array.from(context.entrants({seasonYear:2026},{id}));
 assert.deepEqual(actual,wanted,id+" must use the curated 2026/27 entrants.");
 assert.equal(actual.length,16);
 assert.equal(new Set(actual).size,16,id+" must not contain duplicate clubs.");
 actual.forEach(clubId=>{
  assert(clubById.has(clubId),"Unknown club "+clubId);
  assert(!all.has(clubId),"A club must not enter two continental competitions: "+clubId);
  all.add(clubId);
 });
 const countryCounts={};
 actual.forEach(clubId=>{
  const code=clubById.get(clubId).countryCode;
  countryCounts[code]=(countryCounts[code]||0)+1;
 });
 assert(Object.values(countryCounts).every(count=>count<=4),id+" must have no more than four clubs from one association.");
 const groups=Array.from(context.groups({id,teams:actual}));
 assert.equal(groups.length,4,id+" must preserve four groups.");
 groups.forEach(group=>{
  assert.equal(group.teams.length,4,id+" groups must contain four clubs.");
  assert.equal(new Set(group.teams.map(teamId=>clubById.get(teamId).countryCode)).size,4,
   id+" must avoid same-association group clashes.");
 });
}
assert.equal(all.size,48,"The three competitions must have 48 unique clubs in total.");
assert(source.includes("target.continentalSeedVersion=CONTINENTAL_SEED_VERSION"),"The seed version must be persisted.");
assert(source.includes("if(hasCurrentSeason&&((year===2026")&&source.includes("!hasPlayedContinentalMatch"),
 "Unplayed legacy 2026/27 saves must be migrated to the curated entrants.");
assert(source.includes("european.value='uefa-pool'"),"The clubs screen must expose the European club pool.");
assert(source.includes("Только еврокубки"),"European-only teams must not be selectable as domestic career clubs.");
const legacyPlayers=world.clubs.filter(club=>!club.continentalOnly).map(club=>({id:"legacy-"+club.id,clubId:club.id}));
context.seededPlayer=(club,index,year)=>({id:"gen-"+club.id+"-"+year+"-"+index,clubId:club.id,clubName:club.name,age:20});
context.completePlayerProfiles=()=>{};
const legacyPlayerCount=legacyPlayers.length;
const legacySave={players:legacyPlayers,seasonYear:2026};
assert.equal(context.migrateWorld(legacySave),true);
assert.strictEqual(legacySave.clubs,world.clubs);
assert.strictEqual(legacySave.leagues,world.leagues);
assert.equal(legacySave.players.length,legacyPlayerCount+17*25,"Existing saves must receive 25 generated players for every new club.");
europe.forEach(club=>assert.equal(legacySave.players.filter(player=>player.clubId===club.id).length,25,
 "Legacy save roster missing for "+club.name));

const scheduleContext={W:world,addDays:(date,days)=>{const value=new Date(date+"T12:00:00Z");value.setUTCDate(value.getUTCDate()+days);return value.toISOString().slice(0,10);}};
vm.createContext(scheduleContext);
vm.runInContext([extractFunction("leagueScheduleBreak"),extractFunction("makeSchedule"),extractFunction("ensureLeagueScheduleState")].join("\n")+"\nglobalThis.makeLeagueSchedule=makeSchedule;globalThis.isLeagueBreak=leagueScheduleBreak;globalThis.migrateLeagueSchedule=ensureLeagueScheduleState;",scheduleContext);
const unplayedLegacySchedule={date:"2026-07-01",seasonYear:2026,leagueScheduleVersion:3,schedule:Object.fromEntries(world.leagues.map(league=>[league.id,[{id:"old-"+league.id,date:"2026-07-05",played:false}]]))};
assert.equal(scheduleContext.migrateLeagueSchedule(unplayedLegacySchedule),true);
assert.equal(unplayedLegacySchedule.leagueScheduleVersion,4,"Unplayed v3 career saves must migrate to the current league schedule version.");
world.leagues.forEach(league=>{
 const regenerated=unplayedLegacySchedule.schedule[league.id];
 assert.equal(regenerated.length,world.clubs.filter(club=>club.leagueId===league.id).length*(world.clubs.filter(club=>club.leagueId===league.id).length-1),"Unplayed legacy league schedules must be regenerated.");
 assert(regenerated.every(match=>!String(match.id).startsWith("old-")),"Stale July fixtures must be removed from unplayed v3 saves.");
 assert(regenerated.every(match=>String(match.date)>="2026-08-01"),"Domestic league fixtures must not remain in the July pre-season.");
});
const playedLegacyFixture={id:"played-legacy",played:true,homeId:"eng-pl-02",awayId:"eng-pl-01",date:"2026-08-15"};
const playedLegacySchedule={date:"2026-08-20",seasonYear:2026,leagueScheduleVersion:3,schedule:{...Object.fromEntries(world.leagues.map(league=>[league.id,[]])),"eng-pl":[playedLegacyFixture]}};
scheduleContext.migrateLeagueSchedule(playedLegacySchedule);
assert.equal(playedLegacySchedule.leagueScheduleVersion,4,"Played legacy schedules must be versioned without being reset.");
assert.strictEqual(playedLegacySchedule.schedule["eng-pl"][0],playedLegacyFixture,"Played career schedules must never be reset during migration.");
const expectedStart={
 "eng-pl":"2026-08-22","eng-ch":"2026-08-15","esp-1":"2026-08-15",
 "ger-1":"2026-08-29","ita-1":"2026-08-22","fra-1":"2026-08-22"
};
const expectedEnd={
 "eng-pl":"2027-05-30","eng-ch":"2027-05-01","esp-1":"2027-05-23",
 "ger-1":"2027-05-22","ita-1":"2027-05-30","fra-1":"2027-05-29"
};
for(const league of world.leagues){
 const fixtures=Array.from(scheduleContext.makeLeagueSchedule(league,"2026-07-01"));
 const teamIds=world.clubs.filter(club=>club.leagueId===league.id).map(club=>club.id);
 assert.equal(fixtures.length,teamIds.length*(teamIds.length-1),league.id+" must have a complete double round-robin season.");
 assert.equal(fixtures[0].date,expectedStart[league.id],league.id+" must begin on its 2026/27 country-specific opening weekend.");
 assert.equal(fixtures[fixtures.length-1].date,expectedEnd[league.id],league.id+" must finish within the real 2026/27 closing window.");
 const pairings=new Set(),pairDirections=new Map(),appearances={};
 fixtures.forEach(match=>{
  assert(teamIds.includes(match.homeId)&&teamIds.includes(match.awayId),"League fixture contains an outsider.");
  assert.notEqual(match.homeId,match.awayId,"A club cannot play itself.");
  assert(!scheduleContext.isLeagueBreak(match.date,league.countryCode,2026),league.id+" must not schedule league fixtures in an international or winter break.");
  const day=new Date(match.date+"T12:00:00Z").getUTCDay();
  assert([2,3,6,0].includes(day),league.id+" fixtures should use Tuesday/Wednesday midweek or weekend dates.");
  const key=[match.homeId,match.awayId].sort().join("|");
  pairings.add(key);
  if(!pairDirections.has(key))pairDirections.set(key,[]);
  pairDirections.get(key).push(match.homeId+"|"+match.awayId);
  appearances[match.homeId]=(appearances[match.homeId]||0)+1;
  appearances[match.awayId]=(appearances[match.awayId]||0)+1;
 });
 assert.equal(pairings.size,teamIds.length*(teamIds.length-1)/2,league.id+" must schedule every opponent pairing.");
 assert(Array.from(pairDirections.values()).every(directions=>directions.length===2&&directions[0]===directions[1].split("|").reverse().join("|")),league.id+" must schedule every opponent twice with home and away reversed.");
 assert(Object.values(appearances).every(count=>count===2*(teamIds.length-1)),league.id+" clubs must all play the same number of fixtures.");
 const playedDates={},clubRounds=new Set();
 fixtures.forEach(match=>{
  for(const id of [match.homeId,match.awayId]){
   const key=id+"|"+match.date;assert(!playedDates[key],id+" has two league fixtures on "+match.date);playedDates[key]=true;
   const roundKey=match.roundIndex+"|"+id;assert(!clubRounds.has(roundKey),id+" must not be scheduled twice in league round "+match.roundIndex+".");clubRounds.add(roundKey);
  }
 });
}
assert.match(source,/function calendarMatches\(filter\)[\s\S]*?Object\.values\(state\.schedule\|\|\{\}\)\.flat\(\)/,
 "The calendar must collect fixtures from every competition, not only the managed club.");
assert.match(source,/function renderDayEvents\(date\)[\s\S]*?calendarMatches\(filter\)\.filter\(match=>match\.date===date\)/,
 "Selecting a calendar day must show all fixtures scheduled that day.");
assert.match(source,/function processTraining\(date\)[\s\S]*?hasManagedFixtureOnDate\(date\)/,
 "A played managed fixture must never trigger a regular training session on the same day.");
assert.match(source,/function renderCalendar\(\)[\s\S]*?calendarSelectedDate=calendarSelectionForMonth\(events,calendarMonth,state\.date,calendarSelectedDate\)/,
 "Changing calendar months must select a visible matchday before rendering the grid.");
const dayRenderer=extractFunction("renderDayEvents");
assert.doesNotMatch(dayRenderer,/training|трениров|calendarNotes|state\.training|hasManagedFixtureOnDate/i,
 "Calendar day details must display scheduled matches only, without training entries.");
const calendarContext={};
vm.createContext(calendarContext);
vm.runInContext(extractFunction("calendarSelectionForMonth"),calendarContext);
const augustFixtures=[{date:"2026-08-22"},{date:"2026-08-29"}];
assert.equal(calendarContext.calendarSelectionForMonth(augustFixtures,"2026-08","2026-07-02","2026-07-02"),"2026-08-22",
 "A newly opened month must select its first upcoming fixture date.");
assert.equal(calendarContext.calendarSelectionForMonth(augustFixtures,"2026-08","2026-08-27","2026-07-02"),"2026-08-29",
 "A month with earlier fixtures passed must select its next upcoming fixture date.");
assert.equal(calendarContext.calendarSelectionForMonth(augustFixtures,"2026-08","2026-09-10","2026-09-10"),"2026-08-22",
 "Browsing a past month must still select its first fixture date.");
assert.equal(calendarContext.calendarSelectionForMonth([],"2026-09","2026-09-10",""),"2026-09-10",
 "An empty current month must fall back to the current date.");
assert.equal(calendarContext.calendarSelectionForMonth(augustFixtures,"2026-08","2026-07-02","2026-08-23"),"2026-08-23",
 "A selected date inside the active month must be preserved.");
const matchdayContext={state:{managedClubId:"manager",schedule:{
 "eng-pl":[{date:"2026-09-08",homeId:"manager",awayId:"opponent",played:true}],
 "cup-eng":[{date:"2026-09-17",homeId:"opponent",awayId:"manager",played:false}],
 "esp-1":[{date:"2026-09-08",homeId:"other",awayId:"other-2",played:false}]
}}};
vm.createContext(matchdayContext);
vm.runInContext([
  "let tfScheduleDateIndex=null;let tfScheduleDateIndexSource=null;let tfScheduleDateIndexArrays=null;",
  extractFunction("tfGetMatchesForDate"),
  extractFunction("hasManagedFixtureOnDate")
].join(String.fromCharCode(10)),matchdayContext);
assert.equal(matchdayContext.hasManagedFixtureOnDate("2026-09-08"),true,
 "A completed manager match remains a matchday and must suppress training.");
assert.equal(matchdayContext.hasManagedFixtureOnDate("2026-09-17"),true,
 "Cup fixtures must also suppress training on the managed club's matchday.");
assert.equal(matchdayContext.hasManagedFixtureOnDate("2026-09-09"),false,
 "A day without a managed fixture must remain eligible for training.");
assert.match(source,/function continentalGroupMatchdayDates\(cup,current\)[\s\S]*?\['09','08'\][\s\S]*?\['12','08'\]/,
 "The highest continental tier must use UEFA-style September-to-December midweeks.");
assert.match(source,/\['09','17'\][\s\S]*?\['12','10'\]/,
 "The second continental tier must use Thursday European matchweeks.");
assert.match(source,/\['10','15'\][\s\S]*?\['12','17'\]/,
 "The third continental tier must use its October-to-December Thursday schedule.");
assert.match(source,/for\(let matchdayIndex=0;matchdayIndex<6;matchdayIndex\+\+\)/,
 "Every continental competition must schedule six group matchdays.");
assert.match(source,/function continentalKnockoutDate\(cup,roundIndex,target\)[\s\S]*?'04-06'[\s\S]*?'04-27'[\s\S]*?'06-05'/,
 "Continental knockout rounds must follow spring quarter-final, semi-final and final windows.");
assert.match(source,/function nextContinentalCupDate\(target,teamIds,requestedDate\)[\s\S]*?dayDistance\(match\.date,date\)<3/,
 "Continental scheduling must leave at least three days between a club's fixtures.");
assert.match(markup,/id="calendarCompetitionFilter"/,"Calendar must include a competition filter.");
assert.match(layoutStyles,/\.tf-calendar-fixture\s*\{/,"Daily fixtures must have dedicated readable styling.");

console.log("UEFA and full-season calendar regression passed: 48 unique continental entrants, 6-game home-away groups, all-league double round robins, country-specific 2026/27 dates, international breaks and save migrations.");
