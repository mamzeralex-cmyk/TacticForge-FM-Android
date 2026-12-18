"use strict";
const assert=require("node:assert/strict");const fs=require("node:fs");const vm=require("node:vm");
function extractFunction(source,name){
 const marker="function "+name+"(",start=source.indexOf(marker);assert.notEqual(start,-1,"Missing function "+name);
 const open=source.indexOf("{",start+marker.length);let depth=0,quote="",escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){const ch=source[i],next=source[i+1];
  if(line){if(ch==="\n")line=false;continue}
  if(block){if(ch==="*"&&next==="/"){block=false;i++}continue}
  if(quote){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch===quote)quote="";continue}
  if(ch==="/"&&next==="/"){line=true;i++;continue}
  if(ch==="/"&&next==="*"){block=true;i++;continue}
  if(ch==="'"||ch==='"'||ch===String.fromCharCode(96)){quote=ch;continue}
  if(ch==="{")depth++;else if(ch==="}"&&--depth===0)return source.slice(start,i+1);
 }throw new Error("Unclosed function "+name);
}
const appPath=process.argv[2]||"diagnostics/tacticforge-fm-2.0.0-assets/app.js",app=fs.readFileSync(appPath,"utf8");
const fixtureA={id:"league-today",date:"2026-07-01",leagueId:"league",homeId:"a",awayId:"b",played:false};
const fixtureB={id:"league-tomorrow",date:"2026-07-02",leagueId:"league",homeId:"a",awayId:"c",played:false};
const managed={id:"managed",date:"2026-07-01",leagueId:"league",homeId:"managed",awayId:"b",played:false};
const cupFixture={id:"cup-today",date:"2026-07-01",leagueId:"cup",homeId:"x",awayId:"y",competitionType:"domestic-cup",played:false};
const state={managedClubId:"managed",schedule:{league:[fixtureA,fixtureB,managed],cup:[cupFixture]},standings:{}},scored=[],news=[];
const context={state,Map,Object,String,Array,scoreMatch(match){scored.push(match.id);match.played=true;return true;},
 worldNewsAdd(item){news.push(item)},worldNewsBuildMatchday(date,leagueId,matches){return{date,leagueId,ids:matches.map(x=>x.id)}},
 advanceNationalCupProgression(){},advanceContinentalCupProgression(){}};
vm.createContext(context);
const source=["let tfScheduleDateIndex=null;let tfScheduleDateIndexSource=null;let tfScheduleDateIndexArrays=null;",
 extractFunction(app,"tfGetMatchesForDate"),extractFunction(app,"tfBuildMatchdayRosterIndex"),extractFunction(app,"runDate"),
 "globalThis.runDate=runDate;globalThis.tfGetMatchesForDate=tfGetMatchesForDate;"].join("\n");
vm.runInContext(source,context);context.runDate("2026-07-01");
assert.deepEqual(scored,["league-today","cup-today"]);assert.equal(news.length,1);
assert.deepEqual(Array.from(context.tfGetMatchesForDate("2026-07-02")).map(x=>x.id),["league-tomorrow"]);
state.schedule.cup.push({id:"new-cup-round",date:"2026-07-02",leagueId:"cup",homeId:"x",awayId:"z",competitionType:"domestic-cup",played:false});
assert.deepEqual(Array.from(context.tfGetMatchesForDate("2026-07-02")).map(x=>x.id),["league-tomorrow","new-cup-round"]);
state.schedule.league=[{id:"replacement",date:"2026-07-03",leagueId:"league",homeId:"q",awayId:"r",played:false},fixtureB,managed];
assert.deepEqual(Array.from(context.tfGetMatchesForDate("2026-07-03")).map(x=>x.id),["replacement"]);
console.log("CALENDAR DATE INDEX TEST PASSED");
