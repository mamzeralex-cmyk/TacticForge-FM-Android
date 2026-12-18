#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const [appPath,preparePath]=process.argv.slice(2);
if(!appPath||!preparePath)throw new Error("Expected app.js and prepare-android-project.sh.");
const app=fs.readFileSync(appPath,"utf8");
const prepare=fs.readFileSync(preparePath,"utf8");
function extractFunction(source,name){
 const marker="function "+name+"(",start=source.indexOf(marker);
 assert.notEqual(start,-1,"Missing production function "+name);
 assert.equal(source.indexOf(marker,start+marker.length),-1,"Duplicate production function "+name);
 const open=source.indexOf("{",start+marker.length);let depth=0,quote="",escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch==="\n")line=false;continue;}
  if(block){if(ch==="*"&&next==="/"){block=false;i++;}continue;}
  if(quote){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch===quote)quote="";continue;}
  if(ch==="/"&&next==="/"){line=true;i++;continue;}
  if(ch==="/"&&next==="*"){block=true;i++;continue;}
  if(ch==="'"||ch==='"'||ch==="`"){quote=ch;continue;}
  if(ch==="{")depth++;
  else if(ch==="}"&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error("Unclosed production function "+name);
}
assert.match(app,/getFixtureCompetitionName:fixtureCompetitionName/,
 "The career API must expose the same competition-name resolver used by the game.");
assert.match(app,/ensureNationalCupState\(x\);ensureContinentalCupState\(x\);state=x/,
 "Imported career saves must initialize both national and continental competitions.");
const getNextSource=extractFunction(prepare,"getNextCareerFixture");
const finalizeSource=extractFunction(prepare,"finalizeCareerFixture");
assert.match(getNextSource,/scheduleId: selected\.scheduleId/,
 "Pre-Match must retain the actual schedule key where the fixture lives.");
assert.match(finalizeSource,/currentCareerFixture\.scheduleId \|\| currentCareerFixture\.leagueId/,
 "Match finalization must use the competition schedule key, with legacy fallback.");
assert.match(finalizeSource,/if \(fixture\.competitionType !== "domestic-cup" &&\s*fixture\.competitionType !== "continental-cup"\)/,
 "Cup fixtures must not update domestic league standings.");
async function runScenario(type,asyncAdvance){
 const manager="club-managed",opponent="club-opponent",date="2026-10-12";
 const isLeague=type==="league";
 const scheduleId=isLeague?"eng-pl":type==="domestic-cup"?"cup-eng":"continental-high";
 const competitionId=scheduleId;
 const competitionName=isLeague?"Премьер-дивизион Англии":type==="domestic-cup"?"Национальный кубок Англии":"Высшая континентальная лига";
 const fixture={
  id:"managed-"+type,leagueId:"eng-pl",competitionId,competitionType:isLeague?"league":type,
  stage:type==="continental-cup"?"group":undefined,homeId:manager,awayId:opponent,date,
  played:false,homeGoals:null,awayGoals:null,winnerId:null
 };
 const homeStats={played:4,w:2,d:1,l:1,gf:6,ga:4,pts:7};
 const awayStats={played:4,w:1,d:1,l:2,gf:4,ga:6,pts:4};
 const before=JSON.stringify({homeStats,awayStats});
 const state={
  date:"2026-10-10",managedClubId:manager,
  clubs:[{id:manager,name:"Managed Club",stadium:"Home Ground"},{id:opponent,name:"Opponent FC",stadium:"Away Ground"}],
  leagues:[{id:"eng-pl",name:"Премьер-дивизион Англии"}],
  cups:type==="domestic-cup"?[{id:"cup-eng",name:competitionName}]:[],
  continentalCups:type==="continental-cup"?[{id:"continental-high",name:competitionName}]:[],
  schedule:{[scheduleId]:[fixture]},
  standings:{"eng-pl":{[manager]:homeStats,[opponent]:awayStats}}
 };
 let saveCalls=0,advanceCalls=0,advanceToDateCalls=0,persistedState=null;
 const logs=[];
 const api={
  state,
  getFixtureCompetitionName(match){
   const item=[...(state.cups||[]),...(state.continentalCups||[])].find(cup=>cup.id===match.competitionId);
   return item?item.name:(state.leagues.find(league=>league.id===match.leagueId)||{}).name||"Чемпионат";
  },
  getWorld(){return {clubs:state.clubs};},
  advanceToDate(target){advanceToDateCalls++;state.date=target;return true;},
  save(){saveCalls++;persistedState=JSON.parse(JSON.stringify(state));return true;},
  advanceDay(){
   advanceCalls++;
   if(asyncAdvance)return Promise.resolve().then(()=>{state.date="2026-10-13";});
   state.date="2026-10-13";
   return true;
  }
 };
 const context={
  window:{TFGame:api},
  currentCareerFixture:null,
  careerFixtureFinalized:false,
  pushLog(message){logs.push(message);}
 };
 vm.createContext(context);
 vm.runInContext(getNextSource+"\n"+finalizeSource,context);
 const next=vm.runInContext("getNextCareerFixture()",context);
 assert(next,"The managed "+type+" fixture must be discoverable.");
 assert.equal(next.scheduleId,scheduleId,"The true schedule key must be retained for "+type+".");
 assert.equal(next.leagueId,"eng-pl","Domestic club affiliation must remain available.");
 assert.equal(next.leagueName,competitionName,"Pre-Match must display the competition name, not the home club's league.");
 assert.equal(next.competitionType,isLeague?"league":type);
 context.currentCareerFixture=next;
 const finalized=await vm.runInContext("finalizeCareerFixture({score:{home:2,away:1}})",context);
 assert.equal(finalized,true,"The manager's "+type+" match must save successfully.");
 assert.equal(fixture.played,true);
 assert.equal(fixture.homeGoals,2);
 assert.equal(fixture.awayGoals,1);
 assert.equal(saveCalls,2,"The result and the completed calendar transition must both be persisted.");
 assert.equal(advanceCalls,1,"The game day must progress after recording the match.");
 assert.equal(state.date,"2026-10-13","The career must continue on the day after the managed match.");
 assert(persistedState,"The final career snapshot must be written.");
 assert.equal(persistedState.date,"2026-10-13","The last persisted snapshot must contain the advanced career date.");
 assert.equal(persistedState.schedule[scheduleId][0].played,true,
  "The last persisted snapshot must retain the Sunderland-style managed fixture as played.");
 assert.equal(advanceToDateCalls,1,"The finalizer must confirm the saved matchday before writing the result.");
 if(isLeague){
  assert.equal(homeStats.played,5,"League match must update the domestic matches-played count.");
  assert.equal(homeStats.pts,10,"League win must award three points.");
  assert.equal(awayStats.played,5);
 }else{
  assert.equal(JSON.stringify({homeStats,awayStats}),before,
   type+" fixture must not change either club's domestic league standings.");
 }
 assert(logs.some(message=>message.includes("2 : 1")),"The saved score must be reported to the match log.");
 return {type,scheduleId,competitionName,domesticTableChanged:isLeague};
}
(async function main(){
 const results=[
  await runScenario("league"),
  await runScenario("domestic-cup"),
  await runScenario("continental-cup"),
  await runScenario("league",true)
 ];
 console.log("MANAGED MATCH COMPETITION TESTS PASSED",JSON.stringify({
  fixtures:results,
  asyncCalendarAdvance:"awaited and persisted after completion",
  importedSaveMigration:"both competition types",
  scheduleRouting:"league and cup schedule keys",
  leagueIsolation:"national and continental cups do not change league points"
 }));
})().catch(error=>{console.error(error);process.exitCode=1;});
