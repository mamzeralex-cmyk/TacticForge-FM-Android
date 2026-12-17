"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),pathUtil=require("node:path");
const path=process.argv[2]||"diagnostics/recovered-2.5.1/assets/tf-rankings.js",src=fs.readFileSync(path,"utf8"),preparePath=process.argv[3]||"scripts/ci/prepare-android-project.sh",prepare=fs.readFileSync(preparePath,"utf8");
const css=fs.readFileSync(pathUtil.join(pathUtil.dirname(path),"tf-rankings.css"),"utf8");
const clubs=[{id:"a",name:"North",leagueId:"L"},{id:"b",name:"South",leagueId:"L"},{id:"c",name:"East",leagueId:"L"}];
const state={clubs,leagues:[{id:"L",name:"Premier"}],managedClubId:"c",managers:{
a:{name:"Top",ability:91,experience:25,styleName:"Press"},b:{name:"Mid",ability:72,experience:12},c:{name:"AI",ability:60,experience:4}},
standings:{L:{a:{played:10,pts:27,gf:24,ga:5},b:{played:10,pts:15,gf:15,ga:14},c:{played:10,pts:3,gf:5,ga:25}}},
players:[{id:"young",name:"Young Prospect",clubId:"a",ca:100,pa:195,primaryPosition:"ST",group:"FW",age:17,scoutSnapshot:{rankingScore:80}},{id:"best",name:"Best Player",clubId:"b",ca:170,pa:176,primaryPosition:"CM",group:"MF",age:28,scoutSnapshot:{rankingScore:90}},{id:"eliteA",name:"Elite A",clubId:"a",ca:190,pa:196,primaryPosition:"RW",group:"FW",age:24,scoutSnapshot:{rankingScore:99.8}},{id:"eliteB",name:"Elite B",clubId:"b",ca:190,pa:193,primaryPosition:"ST",group:"FW",age:27,scoutSnapshot:{rankingScore:82.6}},{id:"retired",name:"Retired",clubId:"c",ca:190,pa:190,retired:true}],
managerProfile:{id:"user",firstName:"Alex",lastName:"Manager",qualification:"Pro License",experience:"Более 15 лет",philosophy:"Attack"}};
const ctx={window:{TFGame:{state}},document:{querySelector:()=>null,getElementById:()=>null},Map,Math,Number,String,Array,Object,isFinite};
vm.createContext(ctx);vm.runInContext(src,ctx);const api=ctx.window.TFRankings;assert(api);
const mr=api.buildManagerRanking(state);assert.equal(mr.length,3);assert.equal(mr[0].clubId,"a");assert(mr[0].rating>mr[1].rating);assert.equal(mr.find(x=>x.isUser).name,"Alex Manager");
const pr=api.buildPlayerRanking(state);assert.equal(pr.length,4);assert.equal(pr[0].id,"eliteA");assert.equal(pr[0].rating,95.96);assert.equal(pr[0].ca,190);assert.equal(pr[1].id,"eliteB");assert.equal(pr[1].rating,92.52);assert.equal(pr[2].id,"best");assert.equal(pr[2].rating,86);assert.equal(pr[3].id,"young");assert.equal(pr[3].rating,56);assert.equal(api.playerCurrentAbility({ca:100,pa:200}),100);const fallback=api.buildPlayerRanking({players:[{id:"fallback",ca:100,pa:120}]})[0];assert.equal(fallback.rating,50,"Players without a scouting index must retain the CA/2 fallback.");assert.equal(pr[0].performanceScore,99.8,"Observed performance must remain visible in the ranking model.");
const topManager=mr[0],managerCard=api.managerProfileData(state,topManager.id);
assert.equal(managerCard.name,"Top","Manager profile must resolve the selected manager.");
assert.equal(managerCard.clubName,"North","Manager profile must identify the manager's club.");
assert.equal(managerCard.rank,1,"Manager profile must show its global ranking position.");
assert.equal(managerCard.ability,91,"Manager profile must show source managerial ability.");
assert.equal(api.managerProfileData(state,"missing"),null,"Unknown manager IDs must not open another manager's profile.");
assert(src.includes('var profileKind=kind==="managers"?"manager":"player"') &&
  src.includes("data-tf-rank-open="),
  "Both manager and player ranking rows must be clickable profile entry points.");
assert(src.includes("function openManagerProfile(id)") && src.includes("function openPlayerProfileFromRanking(id)"),
  "The ranking page must provide manager and player profile openers.");
assert(prepare.includes("window.TFOpenPlayerProfileFromRankings = function (playerId)") &&
  prepare.includes("tfRenderPlayerProfile(playerId);"),
  "Ranking player links must open the existing full player dossier.");
assert(prepare.includes("tfPlayerProfileRankingReturn") && prepare.includes('getElementById("page-rankings")') &&
  prepare.includes('backButton.textContent = "← Вернуться к рейтингу"'),
  "Closing a player dossier opened from rankings must return to the rankings page with a matching return label.");
const secondPage=api.pageSlice(Array.from({length:235},(_,i)=>i+1),2,100);
assert.equal(secondPage.items.length,35,"The final ranking page must include all remaining players.");
assert.equal(secondPage.items[0],201,"Page two must continue after the first 100 entries.");
assert.equal(secondPage.items[34],235,"The last ranked player must be reachable.");
assert.equal(secondPage.pageCount,3,"A 235-player ranking must create three pages.");
assert.equal(api.pageSlice([1,2],99,100).page,0,"Page index must be clamped for short filtered results.");
assert(src.includes("function formatRating(v)")&&src.includes("formatRating(x.rating)"),"Fractional player ratings must be shown to two decimals in the podium and table.");
assert(src.includes('if(t){var nextKind=t.getAttribute("data-tf-rank-tab")==="players"?"players":"managers";if(nextKind!==kind){kind=nextKind;pageIndex=0;render()}scrollRankingsToTop()}'),"Switching or reselecting a manager/player tab must reset every ranking scroll container.");
assert(css.includes("@media(max-height:680px) and (min-width:701px)")&&css.includes(".tf-ranking-podium-card{min-height:66px")&&css.includes(".tf-ranking-table td{padding:6px 7px"),"Short landscape screens must use the compact ranking layout.");
function makeScrollContext(page,scrollingElement,body,documentElement){const localDocument={querySelector:()=>null,getElementById:id=>id==="page-rankings"?page:null,scrollingElement,body,documentElement};const localWindow={TFGame:{state},document:localDocument,scrollTo:()=>{localWindow.wasWindowScrolled=true}};const localContext={window:localWindow,document:localDocument,Map,Math,Number,String,Array,Object,isFinite};vm.createContext(localContext);vm.runInContext(src,localContext);return localWindow.TFRankings}
const outerScroller={scrollTop:540,parentElement:null};const mainScroller={scrollTop:280,parentElement:outerScroller};const nestedPage={scrollTop:70,parentElement:mainScroller};const documentScroller={scrollTop:390};const bodyScroller={scrollTop:320};const htmlScroller={scrollTop:210};const nestedApi=makeScrollContext(nestedPage,documentScroller,bodyScroller,htmlScroller);assert.equal(nestedApi.scrollRankingsToTop(),true);assert.equal(nestedPage.scrollTop,0,"The ranking section itself must be reset.");assert.equal(mainScroller.scrollTop,0,"The main-content scroll position must be reset.");assert.equal(outerScroller.scrollTop,0,"Outer app wrappers must also be reset even if overflow styling hides the active scroller.");assert.equal(documentScroller.scrollTop,0,"The document scrolling element must be reset.");assert.equal(bodyScroller.scrollTop,0,"The body scroll position must be reset for Android WebView variants.");assert.equal(htmlScroller.scrollTop,0,"The root HTML scroll position must be reset.");
const secondMain={scrollTop:445,parentElement:null};const scrollOnlyPage={scrollTop:0,parentElement:secondMain};const documentApi=makeScrollContext(scrollOnlyPage,null,null,null);assert.equal(documentApi.scrollRankingsToTop(),true);assert.equal(secondMain.scrollTop,0,"The nearest scrollable app container must return to the top when no document scroller is supplied.");console.log("WORLD RANKINGS TEST PASSED: CA/performance weighting, tie-breaking, and missing-data fallback.");
