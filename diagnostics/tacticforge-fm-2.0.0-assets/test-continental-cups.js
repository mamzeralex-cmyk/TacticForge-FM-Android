#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const appPath=process.argv[2],worldPath=process.argv[3];
if(!appPath||!worldPath)throw new Error("Pass app.js and data/world.json.");
const source=fs.readFileSync(appPath,"utf8"),world=JSON.parse(fs.readFileSync(worldPath,"utf8"));
function extractFunction(name){
 const hit=new RegExp("\\bfunction\\s+"+name+"\\s*\\(").exec(source);assert(hit,"Missing "+name);
 const open=source.indexOf("{",hit.index+hit[0].length);let depth=0,quote=null,escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch.charCodeAt(0)===10)line=false;continue;}
  if(block){if(ch==="*"&&next==="/"){block=false;i++;}continue;}
  if(quote){if(escaped){escaped=false;continue;}if(ch.charCodeAt(0)===92){escaped=true;continue;}if(ch===quote)quote=null;continue;}
  if(ch==="/"&&next==="/"){line=true;i++;continue;}if(ch==="/"&&next==="*"){block=true;i++;continue;}
  if(ch==="'"||ch==='"'||ch==="`"){quote=ch;continue;}
  if(ch==="{")depth++;if(ch==="}"&&--depth===0)return source.slice(hit.index,i+1);
 }
 throw new Error("Unclosed "+name);
}
const start=source.indexOf("const NATIONAL_CUP_CATALOG=");
const end=source.indexOf("const rand=",start);
assert(start>=0&&end>start,"Competition catalogue definitions are missing.");
const definitions=source.slice(start,end);
const names=[
 "nationalCupRoundName","makeNationalCupRound","ensureNationalCupState",
 "buildContinentalPreviousRankings","continentalLeagueOrder","continentalCupEntrants","buildContinentalGroups",
 "nextContinentalCupDate","calendarShiftToWeekday","calendarFixtureDistance","calendarFixtureHasClubRestConflict","calendarFindAvailableFixtureDate","leagueKickoffTime","rescheduleWorldLeagueFixturesAroundCups","makeContinentalGroupStage","continentalGroupTable","continentalRoundName",
 "makeContinentalCupRound","ensureContinentalCupState","finalizeContinentalCupFixture",
 "awardTrophy","advanceNationalCupProgression","advanceContinentalCupProgression",
 "cupForFixture","leagueBrandName","fixtureCompetitionName"
];
const declarations=names.map(extractFunction).join("\n");
const clubs=world.clubs.map(club=>({...club})),clubById=new Map(clubs.map(club=>[club.id,club]));
function hash(value){let h=2166136261;const text=String(value);for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;}
function addDays(date,days){return new Date(new Date(date+"T12:00:00Z").getTime()+days*86400000).toISOString().slice(0,10);}
const state={
 schema:2,date:"2026-07-01",seasonYear:2026,managedClubId:"eng-pl-02",clubs,leagues:world.leagues,
 schedule:Object.fromEntries(world.leagues.map(league=>[league.id,[]])),
 standings:Object.fromEntries(world.leagues.map(league=>[league.id,Object.fromEntries(clubs.filter(club=>club.leagueId===league.id).map(club=>[club.id,{played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}]))])),
 trophyCabinet:[],cups:[],competitionSeason:0,continentalCups:[],continentalCompetitionSeason:0
};
const context={W:world,state,clubById,hash,addDays,DAY:86400000,worldNewsAdd:()=>true};
vm.createContext(context);
vm.runInContext(definitions+"\n"+declarations,context);
assert.equal(vm.runInContext("ensureContinentalCupState(state)",context),true);
assert.equal(vm.runInContext("ensureNationalCupState(state)",context),true);
vm.runInContext("rescheduleWorldLeagueFixturesAroundCups(state)",context);
assert.equal(state.continentalCups.length,3,"Exactly three continental competitions must be created.");
assert.equal(Array.from(state.continentalCups,cup=>cup.name).join("|"),["Высшая континентальная лига","Континентальная лига","Лига претендентов"].join("|"),"All three fictional continental competition names must match.");
const allTeams=[];
for(const cup of state.continentalCups){
 assert.equal(cup.teams.length,16,cup.name+" must contain sixteen qualified clubs.");
 assert.equal(cup.groups.length,4,cup.name+" must have four groups.");
 assert(cup.groups.every(group=>group.teams.length===4),"Each group must contain four clubs.");
 assert(cup.groups.every(group=>new Set(group.teams.map(id=>clubById.get(id).countryCode)).size===4),"Each group must spread the participating associations.");
 assert.equal(cup.groupMatchdays.length,3,"Each competition must schedule three group matchdays.");
 assert.equal(state.schedule[cup.id].length,24,"Each group stage must schedule 24 fixtures.");
 assert(state.schedule[cup.id].every(match=>match.competitionType==="continental-cup"&&match.competitionId===cup.id));
 for(const day of cup.groupMatchdays){
  const matches=state.schedule[cup.id].filter(match=>day.matchIds.includes(match.id));
  assert.equal(matches.length,8,"Every group matchday must contain eight fixtures.");
  const participants=matches.flatMap(match=>[match.homeId,match.awayId]);
  assert.equal(new Set(participants).size,16,"A club must appear only once per matchday.");
  for(const id of participants){
   const sameDay=Object.values(state.schedule).flat().filter(match=>match.date===day.date&&(match.homeId===id||match.awayId===id));
   assert.equal(sameDay.length,1,"Continental fixtures must not clash with national fixtures for "+id);
    const currentFixture=matches.find(match=>match.homeId===id||match.awayId===id);
    const nearby=Object.values(state.schedule).flat().filter(match=>match.id!==currentFixture.id&&(match.homeId===id||match.awayId===id)&&Math.abs((new Date(match.date+"T12:00:00Z")-new Date(day.date+"T12:00:00Z"))/86400000)<3);
    assert.equal(nearby.length,0,"Continental matchdays must leave at least three days between a participating club's fixtures for "+id);
  }
 }
 allTeams.push(...cup.teams);
}
assert.equal(new Set(allTeams).size,48,"No club can qualify for more than one continental tier.");
const firstContinentalFixture=state.schedule[state.continentalCups[0].id][0];
assert.equal(vm.runInContext("fixtureCompetitionName("+JSON.stringify(firstContinentalFixture)+")",context),state.continentalCups[0].name,"Fixture labels must resolve to the original fictional competition name.");
for(const cup of state.continentalCups){
 for(let dayIndex=0;dayIndex<cup.groupMatchdays.length;dayIndex++){
  const day=cup.groupMatchdays[dayIndex],matches=state.schedule[cup.id].filter(match=>day.matchIds.includes(match.id));
  matches.forEach((match,index)=>{match.played=true;match.homeGoals=(index+dayIndex)%4;match.awayGoals=(index+2*dayIndex+1)%3;});
  vm.runInContext("advanceContinentalCupProgression(state)",context);
  if(dayIndex<2)assert.equal(cup.stage,"groups","A competition must wait for all three group matchdays.");
 }
 assert.equal(cup.stage,"knockout","Eight group qualifiers must advance to the quarter-finals.");
 assert.equal(cup.rounds[0].name,"Четвертьфинал");
 assert.equal(cup.rounds[0].matchIds.length,4);
 for(const group of cup.groups)assert.equal(group.qualified.length,2,"Top two clubs from every group must qualify.");
 let guard=0,lastFinal=null;
 while(!cup.championId&&guard<4){
  const round=cup.rounds[cup.roundIndex];assert(round,"Knockout stage must always have a current round.");
  const matches=state.schedule[cup.id].filter(match=>round.matchIds.includes(match.id));assert(matches.length>0);
  matches.forEach((match,index)=>{
   match.played=true;
   if(round.name==="Финал"){match.homeGoals=1;match.awayGoals=1;lastFinal=match;}
   else{match.homeGoals=index%2?0:2;match.awayGoals=index%2?1:0;}
  });
  vm.runInContext("advanceContinentalCupProgression(state)",context);
  if(round.name==="Четвертьфинал"){
   const expectedSemiPairs=[[matches[0].winnerId,matches[2].winnerId],[matches[1].winnerId,matches[3].winnerId]];
   const semi=cup.rounds[1];
   assert(semi,"Semi-finals must be created after the quarter-finals.");
   const semiMatches=state.schedule[cup.id].filter(match=>semi.matchIds.includes(match.id));
   assert.equal(semiMatches.length,2);
   assert.equal(semiMatches.map(match=>match.homeId+"|"+match.awayId).join(";"),expectedSemiPairs.map(pair=>pair.join("|")).join(";"),
    "Semi-finals must preserve the quarter-final bracket.");
  }
  guard++;
 }
 assert(cup.championId,"Each continental competition must produce a winner.");
 assert.equal(cup.stage,"finished");
 assert.equal(cup.championshipAwarded,true);
 assert.equal(guard,3,"The path must contain quarter-finals, semi-finals and final.");
 assert(lastFinal&&lastFinal.decidedBy==="penalties","A drawn continental final must be resolved by penalties.");
 assert.equal(cup.rounds.length,3);
}
assert.equal(state.trophyCabinet.filter(item=>String(item.competitionId).startsWith("continental-")).length,3,"Every continental champion must enter the trophy archive.");
const existingFixture={id:"legacy-fixture",homeId:"eng-pl-02",awayId:"eng-pl-01",date:"2026-11-03",played:false};
const legacyState={date:"2026-11-02",seasonYear:2026,clubs,standings:{},schedule:{"eng-pl":[existingFixture]},trophyCabinet:[],continentalCups:null,continentalCompetitionSeason:0};
context.state=legacyState;
vm.runInContext("ensureContinentalCupState(state)",context);
assert.equal(legacyState.schedule["eng-pl"][0],existingFixture,"Migration must preserve all existing league fixtures.");
assert.equal(legacyState.continentalCups.length,3,"Existing saves must receive the three continental competitions.");
assert.equal(legacyState.continentalCompetitionSeason,2026);
assert(legacyState.continentalCups.every(cup=>(legacyState.schedule[cup.id]||[]).every(match=>match.date>=legacyState.date)),
 "A migrated career must never receive continental fixtures dated in the past.");
const lateState={date:"2027-06-01",seasonYear:2026,clubs,standings:state.standings,schedule:{"eng-pl":[]},trophyCabinet:[],continentalCups:null,continentalCompetitionSeason:0};
context.state=lateState;
vm.runInContext("ensureContinentalCupState(state)",context);
assert.equal(lateState.continentalCups.length,0,"Do not start a new continental tournament too late to finish before season rollover.");
lateState.date="2027-06-30";lateState.seasonYear=2027;lateState.continentalCups=[];lateState.continentalCompetitionSeason=0;
vm.runInContext("ensureContinentalCupState(state)",context);
assert.equal(lateState.continentalCups.length,3,"The competitions must initialise normally at the next season rollover.");
const snapshot=vm.runInContext("buildContinentalPreviousRankings(state)",context);
assert(world.leagues.every(league=>Array.isArray(snapshot[league.id])),"Previous domestic placements must be retained for next-season qualification.");
console.log("CONTINENTAL CUP TESTS PASSED",JSON.stringify({
 competitions:state.continentalCups.map(cup=>cup.name),
 clubsPerCompetition:16,groupStageFixturesPerCompetition:24,
 knockoutRounds:["Четвертьфинал","Полуфинал","Финал"],trophyArchive:"3 champions",
 legacySaveMigration:"preserved domestic fixtures"
}));
