"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const [worldPath,worldJsPath,appPath,playerProfilePath,playerCssPath,rankingsPath,preparePath]=process.argv.slice(2);
if(!worldPath||!worldJsPath||!appPath||!playerProfilePath||!playerCssPath||!rankingsPath||!preparePath){
  throw new Error("Expected world.json/world.js, app.js, player profile JS/CSS, rankings JS and Android prepare script paths.");
}
const vm=require("node:vm");
const world=JSON.parse(fs.readFileSync(worldPath,"utf8"));
const worldJs=fs.readFileSync(worldJsPath,"utf8");
const runtime={window:{}};
vm.runInNewContext(worldJs,runtime);
const runtimeWorld=runtime.window.TF_WORLD;
assert(runtimeWorld,"The Android runtime world.js must initialise TF_WORLD.");
assert.equal(runtimeWorld.scoutedPlayers.length,world.scoutedPlayers.length,"world.js and world.json must contain the same scouted profiles.");
assert.equal(runtimeWorld.scoutedManagers.length,world.scoutedManagers.length,"world.js and world.json must contain the same scouted managers.");
assert(!worldJs.includes("Donyell Malen")&&!worldJs.includes("Marcus Thuram")&&!worldJs.includes("Nikola Krstović")&&!worldJs.includes("Antonio Raimondo"),
  "The Android runtime asset must not retain old real-player identities.");
const app=fs.readFileSync(appPath,"utf8");
const playerProfile=fs.readFileSync(playerProfilePath,"utf8");
const playerCss=fs.readFileSync(playerCssPath,"utf8");
const rankings=fs.readFileSync(rankingsPath,"utf8");
const prepare=fs.readFileSync(preparePath,"utf8");
const clubs=new Map(world.clubs.map(club=>[club.id,club]));
const scouted=world.scoutedPlayers;
assert.equal(world.clubs.length,137,"The world must retain all 137 clubs.");
assert.equal(world.leagues.length,6,"The game must retain the existing league database.");
assert(Array.isArray(scouted)&&scouted.length>=60,"The database must contain at least 60 fictionalised scouting profiles.");
assert(!Object.prototype.hasOwnProperty.call(world,"verifiedPlayers"),"The obsolete real-player collection must be removed.");
assert(world.scoutingMetadata&&world.scoutingMetadata.cutoffDate==="2026-12-16","The scouting cutoff date must be explicit.");
const ids=new Set(),names=new Set();
for(const player of scouted){
  assert.match(player.id,/^scout-player-\d{3}$/,"Scouted profiles must use fictional database IDs.");
  assert(!ids.has(player.id),"Scouted player IDs must be unique.");ids.add(player.id);
  assert(!names.has(player.name),"Scouted player aliases must be unique.");names.add(player.name);
  assert.equal(player.isReal,false,"A scouted alias must never be flagged as a real person.");
  assert.equal(player.isScoutedStar,true,"A scouted alias must be marked as a scouted star.");
  assert(clubs.has(player.clubId),"A scouted player must map to a club in the game database.");
  assert.equal(player.clubName,clubs.get(player.clubId).name,"Player club name and club ID must agree.");
  assert(Number.isInteger(player.ca)&&player.ca>=1&&player.ca<=200,"Current ability must use the game's 1–200 scale.");
  assert(Number.isInteger(player.pa)&&player.pa>=player.ca&&player.pa<=200,"Potential must be at least CA and at most 200.");
  assert(Array.isArray(player.positions)&&player.positions.includes(player.primaryPosition),"Every primary position must be listed.");
  assert(player.attributes&&typeof player.attributes==="object","Every scouted player must have a positional attribute model.");
  const attributeKeys=Object.keys(player.attributes);
  assert.equal(attributeKeys.length,32,"The player profile must include all 32 game attributes.");
  for(const [key,value] of Object.entries(player.attributes)){
    assert(Number.isInteger(value)&&value>=0&&value<=20,"Attribute "+key+" must be an integer on the 0–20 scouting scale.");
  }
  if(player.scoutSnapshot){
    assert.equal(player.scoutSnapshot.period,"rolling-12m to 2026-12-16","Player performance snapshots need a defined time window.");
    if(player.scoutSnapshot.minutes!==null)assert(Number(player.scoutSnapshot.minutes)>=0,"Minutes must not be negative.");
    if(player.scoutSnapshot.rankingScore!==null)assert(Number(player.scoutSnapshot.rankingScore)>=0,"Ranking score must not be negative.");
  }
}
assert(Array.isArray(world.scoutedManagers)&&world.scoutedManagers.length>=20,"The world must include a broad anonymised top-manager cohort.");
const managerIds=new Set(),managerNames=new Set();
for(const manager of world.scoutedManagers){
  assert.match(manager.id,/^scout-manager-\d{3}$/,"Scouted managers must use fictional database IDs.");
  assert(!managerIds.has(manager.id),"Scouted manager IDs must be unique.");managerIds.add(manager.id);
  assert(!managerNames.has(manager.name),"Scouted manager aliases must be unique.");managerNames.add(manager.name);
  assert(clubs.has(manager.clubId),"Every scouted manager must belong to an in-game club.");
  assert.equal(manager.clubName,clubs.get(manager.clubId).name,"Manager club name and ID must agree.");
  assert(Number(manager.worldRank)>0&&Number(manager.coachRating)>0,"Manager world rank and CWR rating must be retained.");
  assert(manager.styleId&&manager.formation&&manager.formation!=="4-4-2","Scouted managers must retain a real tactical style and a valid chosen shape.");
  assert(!/\b(Arteta|Guardiola|Ancelotti|Enrique|Emery|Simeone|Mourinho|Flick|Kompany|Amorim|Alonso|Slot|Allegri|Conte)\b/i.test(manager.name),
    "A public real manager name must not be exposed in the game database.");
}
assert(app.includes("function applyScoutedPlayerProfiles(players)"),"Existing saves must have a player anonymisation migration.");
assert(app.includes("function estimatePlayerFinancials(caValue,paValue,ageValue,club)"),"Player finance must use the shared age/potential/club valuation model.");
assert(app.includes("marketValue:financials.marketValue")&&app.includes("weeklyWage:financials.weeklyWage"),"New generated players must use individualized financial estimates.");
assert(app.includes("estimatePlayerFinancials(profile.ca,profile.pa,profile.age,club)"),"Scouted player upgrades must recalculate missing financial values on existing saves.");
const financeStart=app.indexOf("function estimatePlayerFinancials(caValue,paValue,ageValue,club)");
const financeEnd=app.indexOf("\n}",financeStart);
assert(financeStart>=0&&financeEnd>financeStart,"Player finance helper must be available for deterministic tests.");
const financeSource=app.slice(financeStart,financeEnd+2);
const financeContext={clamp:function(value,min,max){return Math.max(min,Math.min(max,value));}};
vm.runInNewContext(financeSource+"\nthis.estimatePlayerFinancials=estimatePlayerFinancials;",financeContext);
const estimate=financeContext.estimatePlayerFinancials;
const aurel=scouted.find(player=>player.name==="Aurel Kessler"),enzo=scouted.find(player=>player.name==="Enzo Llorente"),aldric=scouted.find(player=>player.name==="Aldric Voss");
assert(aurel&&enzo&&aldric,"The finance regression fixtures must exist in the fictionalised world.");
assert.equal(aurel.ca,enzo.ca,"The comparison must hold current ability constant.");
const aurelFinance=estimate(aurel.ca,aurel.pa,aurel.age,clubs.get(aurel.clubId));
const enzoFinance=estimate(enzo.ca,enzo.pa,enzo.age,clubs.get(enzo.clubId));
const aldricFinance=estimate(aldric.ca,aldric.pa,aldric.age,clubs.get(aldric.clubId));
assert(aurelFinance.marketValue!==enzoFinance.marketValue,"Same-CA footballers of different ages/potentials/clubs must not share the same valuation.");
assert(aurelFinance.weeklyWage!==enzoFinance.weeklyWage,"Same-CA footballers of different ages/potentials/clubs must not share the same wage.");
assert(aurelFinance.marketValue!==aldricFinance.marketValue&&aurelFinance.weeklyWage!==aldricFinance.weeklyWage,"A 24-year-old high-potential player must be valued differently from a 33-year-old veteran.");
assert(app.includes("players[i].isReal===true||/^real-/i.test")&&app.includes("players.splice(i,1)"),"Existing real-name player rows and legacy real IDs must be removed when loading a save.");
assert(app.includes("W.scoutedPlayers"),"New and existing saves must use the fictional scouting database.");
assert(app.includes("scoutedManager:true")&&app.includes("ensureClubManagerData(x);ensureWorldClubData(x)"),"Existing and imported manager records must be upgraded with scouted aliases.");
assert(app.includes("if(state.players.some(p=>p&&p.isReal===true))"),"The game self-test must reject real-name player records.");
assert(playerProfile.includes("player.isScoutedStar"),"Detailed player profiles must distinguish fictionalised scouting entries.");
assert(playerProfile.includes("scoutSnapshot"),"Real-world performance snapshots must be visible separately from game-season statistics.");
assert(playerProfile.includes("attributeGroups")&&playerProfile.includes("attributeGroupMarkup"),"The detailed profile must retain role-based football attribute groups.");
assert(playerCss.includes(".tf-player-source.scouted"),"Scouted players must have a distinct profile source marker.");
assert(rankings.includes("worldRank:n(raw.worldRank,0)")&&rankings.includes("coachRating:n(raw.coachRating,0)"),
  "Manager profiles must retain coach world rank and CWR rating.");
assert(rankings.includes("Мировое место тренера")&&rankings.includes("Рейтинг тренера (CWR)"),
  "Manager dossiers must display sourced coach ranking facts.");
assert(prepare.includes("var sourceLabel = player.isScoutedStar")&&prepare.includes("var scoutSnapshot = player.scoutSnapshot")&&prepare.includes("СКАУТСКАЯ ВЫБОРКА · ПОСЛЕДНИЕ 12 МЕСЯЦЕВ"),
  "The main Android player dossier must display the fictional scouting label and sourced performance snapshot.");
console.log("WORLD SCOUTING TEST PASSED: "+scouted.length+" fictionalised players, "+world.scoutedManagers.length+" anonymised managers, "+world.clubs.length+" clubs; no real-name player entries remain.");
