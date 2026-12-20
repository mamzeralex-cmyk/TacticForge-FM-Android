#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const appPath=process.argv[2]||"diagnostics/tacticforge-fm-2.0.0-assets/app.js";
const app=fs.readFileSync(appPath,"utf8");

function extractFunction(source,name){
 const marker="function "+name+"(",start=source.indexOf(marker);
 assert.notEqual(start,-1,"Missing production function "+name);
 assert.equal(source.indexOf(marker,start+marker.length),-1,"Duplicate production function "+name);
 const open=source.indexOf("{",start+marker.length);
 let depth=0,quote="",escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch==="\n")line=false;continue;}
  if(block){if(ch==="*"&&next==="/"){block=false;i++;}continue;}
  if(quote){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch===quote)quote="";continue;}
  if(ch==="/"&&next==="/"){line=true;i++;continue;}
  if(ch==="/"&&next==="*"){block=true;i++;continue;}
  if(ch==="'"||ch==='"'||ch===String.fromCharCode(96)){quote=ch;continue;}
  if(ch==="{")depth++;
  else if(ch==="}"&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error("Unclosed production function "+name);
}

const makeInitialSource=extractFunction(app,"makeInitial");
assert(makeInitialSource.includes("scoutingVersion:2"),
 "New careers must be marked as fully normalized so they are not reprocessed on every launch.");
const safeLoadSource=extractFunction(app,"safeLoad");
const compressorSource=extractFunction(app,"tfCareerCompressText");
assert(compressorSource.includes("new Int32Array(hashSize)") &&
  compressorSource.includes("new Int32Array(4096)") &&
  !compressorSource.includes("new Map()") &&
  !compressorSource.includes("input.slice(at,at+3)"),
  "Large saves must use a bounded hash-chain compressor instead of allocating a Map of temporary substring keys.");
const decompressorSource=extractFunction(app,"tfCareerDecompressText");
assert(decompressorSource.includes("new Uint16Array(4096)") &&
  decompressorSource.includes("history[(position-offset)&4095]") &&
  !decompressorSource.includes("const output=[]"),
  "Career decompression must use a bounded UTF-16 ring buffer, not a huge boxed-number array.");
assert(safeLoadSource.includes("tfCareerStorageReadCandidates(true)"),
  "The cold-start restore must lazily read fallback copies.");
assert(safeLoadSource.includes("TFCareerLoadError")&&safeLoadSource.includes("TFCareerNeedsMigrationSave"),
 "A failed native restore must expose diagnostics and mark old saves for one-time migration.");
const worldDataSource=extractFunction(app,"ensureWorldClubData");
assert(worldDataSource.includes("scoutingVersion>=2&&missingClubs.length===0"),
 "Current careers must bypass full player normalization after first successful migration.");
const homeSource=extractFunction(app,"renderHome");
assert(homeSource.includes("getNextManagedFixture(state.date)")&&!homeSource.includes("Object.values(state.schedule||{}).flat()"),
 "Overview rendering must reuse the cached managed fixture index.");

const batchSource=extractFunction(app,"processWorldDevelopmentAsync");
assert(batchSource.includes("const batchSize=360"),
 "Weekly world development must process 360 players per UI yield.");
const processed=[];
const progress=[];
const players=Array.from({length:1001},(_,id)=>({id}));
const batchContext=vm.createContext({
 W:{clubs:[{id:"club-1"}]},
 state:{players},
 Date,Map,Array,Promise,Math,Number,String,console,setTimeout,
 processWorldDevelopmentPlayer(player){processed.push(player.id);return player.id%2?1:0;},
 finalizeWorldDevelopment(date,clubs,improved,declined){return{date,improved,declined};}
});
vm.runInContext(batchSource+"\nglobalThis.runWorldDevelopment=processWorldDevelopmentAsync;",batchContext);
(async function main(){
 const result=await batchContext.runWorldDevelopment("2026-07-06",(done,total)=>progress.push({done,total}));
 assert.equal(processed.length,1001,"Every world player must still be processed.");
 assert.equal(new Set(processed).size,1001,"No player may be processed twice in the weekly development pass.");
 assert.deepEqual(progress.map(item=>item.done),[360,720,1001],
  "Player development must yield in three predictable batches instead of hundreds of tiny UI turns.");
 assert.equal(result.improved,500);
 assert.equal(result.declined,0);

 const dynamicSource=extractFunction(app,"ensurePlayerDynamics")+"\n"+
  extractFunction(app,"recoverPlayerDynamics")+
  "\nglobalThis.ensurePlayerDynamics=ensurePlayerDynamics;globalThis.recoverPlayerDynamics=recoverPlayerDynamics;";
 const dynamicContext=vm.createContext({
  clamp:(value,min,max)=>Math.max(min,Math.min(max,value)),
  hash:(value)=>{let h=2166136261;for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;},
  rand:(seed)=>{const x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x);},
  DAY:86400000,Date,Math,Number,String,Array,Object
 });
 vm.runInContext(dynamicSource,dynamicContext);
 const player={id:"already-normalized",age:23,condition:80,sharpness:72.25,morale:70,form:1,fatigue:24,
  matchXP:0,trainingXP:0,lastRecoveryDate:null,lastTrainingDate:null,lastMatchDate:null,lastMatchRating:null,
  seasonStats:{appearances:1,goals:0,assists:0,minutesPlayed:90,ratingTotal:7.1,averageRating:7.1}};
 dynamicContext.ensurePlayerDynamics(player);
 assert.equal(player.dynamicsVersion,1,"Normalized player data must carry a version marker.");
 dynamicContext.ensurePlayerDynamics=()=>{throw new Error("Repeated full normalization must be skipped.");};
 assert.equal(dynamicContext.recoverPlayerDynamics(player,"2026-07-07"),true,
  "An already-normalized player must still receive the daily recovery update.");
 assert.equal(player.condition,88);
 assert.equal(player.fatigue,12);

 const advanceSource=extractFunction(app,"advanceToDateAsync");
 assert(advanceSource.includes("processedInBatch+1<4"),
  "The calendar jump must simulate four dates per event-loop chunk.");
 assert(advanceSource.includes("safety%12===0"),
  "Large full-career snapshots must be checkpointed every twelve simulated days, then at completion.");
 const scoutingSource=extractFunction(app,"tfTransferScheduleAIScouting");
 assert(scoutingSource.includes("if(!listed&&!free&&daysLeft>365&&age>21)return result;"),
  "AI scouting must prune players who cannot qualify for any club before the club-by-player scan.");

 console.log("CAREER PERFORMANCE TEST PASSED:",JSON.stringify({
  weeklyPlayersProcessed:processed.length,weeklyBatches:progress.length,
  batchSizes:progress.map(item=>item.done),
  repeatedPlayerNormalization:"skipped",
  dailyRecovery:"preserved",
  calendarDaysPerYield:4,
  checkpointIntervalDays:12,
  aiScoutingCandidates:"pre-filtered"
 }));
})().catch(error=>{console.error(error);process.exitCode=1;});

const getManagedFixtureSource=extractFunction(app,"getManagedFixtureOnDate");
assert(getManagedFixtureSource.includes("tfGetMatchesForDate(target)") &&
  !getManagedFixtureSource.includes("Object.values(state.schedule"),
  "Managed match lookup must use the shared date index rather than flattening every competition.");
const hasManagedFixtureSource=extractFunction(app,"hasManagedFixtureOnDate");
assert(hasManagedFixtureSource.includes("tfGetMatchesForDate(date)") &&
  !hasManagedFixtureSource.includes("Object.values(state.schedule"),
  "Training-day match checks must use the shared date index.");
const rosterIndexSource=extractFunction(app,"tfBuildMatchdayRosterIndex");
const rosterContext=vm.createContext({Map,Array,String});
vm.runInContext(rosterIndexSource+"\nglobalThis.buildRosterIndex=tfBuildMatchdayRosterIndex;",rosterContext);
const indexedPlayers=[
 {id:"a1",clubId:"club-a"},{id:"a2",clubId:"club-a"},
 {id:"b1",clubId:"club-b"},{id:"no-club"}
];
const rosterIndex=rosterContext.buildRosterIndex(indexedPlayers);
assert.equal(rosterIndex.get("club-a").length,2);
assert.equal(rosterIndex.get("club-b").length,1);
assert.equal(rosterIndex.has("undefined"),false);
const runDateFastSource=extractFunction(app,"runDate");
assert(runDateFastSource.includes("let rosterIndex=null") &&
  runDateFastSource.includes("tfBuildMatchdayRosterIndex(state.players)") &&
  runDateFastSource.includes("scoreMatch(match,rosterIndex)"),
  "All AI fixtures on one matchday must reuse a single player-by-club index.");
const scoreMatchSource=extractFunction(app,"scoreMatch");
assert(scoreMatchSource.includes("simulateAICompetitionPlayerRows(state,match,home,away,rosterIndex)"));
const aiRowsSource=extractFunction(app,"simulateAICompetitionPlayerRows");
assert(aiRowsSource.includes("rosterIndex&&rosterIndex.get(String(clubId))") &&
  aiRowsSource.includes("Array.isArray(indexed)") &&
  aiRowsSource.includes("?indexed.filter") &&
  aiRowsSource.includes(":all.filter") ,
  "AI lineups must select players from the cached club roster instead of scanning the entire world database per fixture.");
const dateIndexSource=extractFunction(app,"tfGetMatchesForDate");
const managedIndexSource=extractFunction(app,"tfGetManagedFixturesForClub");
const managedNextSource=extractFunction(app,"getNextManagedFixture");
assert(managedIndexSource.includes("tfManagedFixtureIndexArrays")&&
 managedIndexSource.includes("fixtures.sort")&&!managedIndexSource.includes("Object.values(state.schedule||{}).flat()"),
 "Managed fixture list must be sorted once and cached until the schedule or managed club changes.");
assert(managedNextSource.includes("tfGetManagedFixturesForClub()")&&!managedNextSource.includes(".filter(")&&
 !managedNextSource.includes(".sort("),
 "Repeated next-match lookups must scan the cached managed fixtures without flattening and sorting all competitions.");
const managedState={managedClubId:"club-a",date:"2026-07-01",schedule:{
 league:[{id:"m2",date:"2026-08-03",homeId:"club-a",awayId:"x",played:false},
         {id:"m1",date:"2026-07-10",homeId:"x",awayId:"club-a",played:false},
         {id:"other",date:"2026-07-02",homeId:"x",awayId:"y",played:false}]
}};
const managedContext=vm.createContext({state:managedState,Map,Object,String,Array});
vm.runInContext("let tfManagedFixtureIndex=null;let tfManagedFixtureIndexSource=null;let tfManagedFixtureIndexArrays=null;let tfManagedFixtureIndexClubId=null;"+
 managedIndexSource+"\n"+managedNextSource+"\nglobalThis.nextManaged=getNextManagedFixture;",managedContext);
assert.equal(managedContext.nextManaged("2026-07-01").id,"m1");
managedState.schedule.league[1].played=true;
assert.equal(managedContext.nextManaged("2026-07-01").id,"m2",
 "Match played-state changes must be observed without rebuilding the fixture index.");
managedState.schedule.league.push({id:"m3",date:"2026-07-05",homeId:"club-a",awayId:"z",played:false});
assert.equal(managedContext.nextManaged("2026-07-01").id,"m3",
 "Appending a fixture must invalidate the cached schedule index.");
managedState.managedClubId="club-b";
managedState.schedule.league.push({id:"m4",date:"2026-07-04",homeId:"club-b",awayId:"z",played:false});
assert.equal(managedContext.nextManaged("2026-07-01").id,"m4",
 "Changing the managed club must invalidate the fixture index.");
const runDateSource=extractFunction(app,"runDate");
assert(runDateSource.includes("tfGetMatchesForDate(date)"));
assert(!runDateSource.includes("Object.keys(state.schedule||{})"));
const financeSource=extractFunction(app,"tfClubFinanceEnsureWorld");
assert(financeSource.includes("state.transferAI.clubFinanceRefreshKey===refreshKey"));
assert(financeSource.includes("if(!force&&"));
assert(extractFunction(app,"tfClubFinanceSettleWorldMonth").includes("tfClubFinanceEnsureWorld(true)"));
const scoutingEnsureSource=extractFunction(app,"tfTransferEnsureScouting");
assert(scoutingEnsureSource.includes("current.normalizedVersion===2"));
const scoutingAdvanceSource=extractFunction(app,"tfTransferAdvanceScouting");
assert(scoutingAdvanceSource.includes("playersById.get(String(task.playerId))") &&
  scoutingAdvanceSource.includes("scoutsById.get(String(task.scoutId))") &&
  !scoutingAdvanceSource.includes("state.players.find"));
const marketSource=extractFunction(app,"processTransferMarket");
assert(marketSource.includes("tfTransferAdvanceScouting(date,true,lookupIndexes,true)") &&
  marketSource.includes("tfTransferReturnLoans(date,true)") &&
  marketSource.includes("tfTransferProcessContractExpiries(date,true,true)") &&
  marketSource.includes("tfTransferProcessAI(date,true,true)"));
assert(marketSource.includes("if(changed&&!deferSave&&typeof save==='function')save()"));
assert.equal(app.split("processTransferMarket(old,true);").length-1,3);
assert(dateIndexSource.includes("tfScheduleDateIndexArrays.get(id)") &&
  dateIndexSource.includes("indexed.length!==fixtures.length"));
