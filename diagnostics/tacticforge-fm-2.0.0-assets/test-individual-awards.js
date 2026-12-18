"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const path=process.argv[2];if(!path)throw new Error("Expected tf-awards.js path.");
const source=fs.readFileSync(path,"utf8");
const players=[
{id:"p-fw",name:"World Star",clubId:"club-a",age:26,group:"FW",primaryPosition:"ST"},
{id:"p-mf",name:"Young Creator",clubId:"club-a",age:20,group:"MF",primaryPosition:"CM"},
{id:"p-gk",name:"Safe Hands",clubId:"club-a",age:29,group:"GK",primaryPosition:"GK"},
{id:"p-df1",name:"Centre Back One",clubId:"club-a",age:27,group:"DF",primaryPosition:"CB"},
{id:"p-df2",name:"Centre Back Two",clubId:"club-a",age:25,group:"DF",primaryPosition:"CB"},
{id:"p-df3",name:"Left Back",clubId:"club-a",age:24,group:"DF",primaryPosition:"LB"},
{id:"p-df4",name:"Right Back",clubId:"club-a",age:23,group:"DF",primaryPosition:"RB"},
{id:"p-mf2",name:"Midfielder Two",clubId:"club-a",age:24,group:"MF",primaryPosition:"DM"},
{id:"p-mf3",name:"Midfielder Three",clubId:"club-a",age:25,group:"MF",primaryPosition:"AM"},
{id:"p-fw2",name:"Forward Two",clubId:"club-a",age:27,group:"FW",primaryPosition:"LW"},
{id:"p-fw3",name:"Forward Three",clubId:"club-a",age:22,group:"FW",primaryPosition:"RW"}
];
const stats={
"p-fw":{playerId:"p-fw",name:"World Star",clubId:"club-a",role:"FW",appearances:28,minutesPlayed:2450,goals:27,assists:10,ratingTotal:235.2,averageRating:8.4,cleanSheets:0,saves:0,tackles:6,interceptions:3,yellowCards:1,redCards:0},
"p-mf":{playerId:"p-mf",name:"Young Creator",clubId:"club-a",role:"MF",appearances:26,minutesPlayed:2200,goals:9,assists:17,ratingTotal:210.6,averageRating:8.1,cleanSheets:0,saves:0,tackles:40,interceptions:22,yellowCards:2,redCards:0},
"p-gk":{playerId:"p-gk",name:"Safe Hands",clubId:"club-a",role:"GK",appearances:27,minutesPlayed:2430,goals:0,assists:0,ratingTotal:210.6,averageRating:7.8,cleanSheets:14,saves:82,tackles:0,interceptions:0,yellowCards:0,redCards:0},
"p-df1":{playerId:"p-df1",name:"Centre Back One",clubId:"club-a",role:"DF",appearances:25,minutesPlayed:2200,goals:3,assists:1,ratingTotal:190,averageRating:7.6,cleanSheets:10,saves:0,tackles:65,interceptions:48,yellowCards:3,redCards:0},
"p-df2":{playerId:"p-df2",name:"Centre Back Two",clubId:"club-a",role:"DF",appearances:24,minutesPlayed:2100,goals:2,assists:2,ratingTotal:182.4,averageRating:7.6,cleanSheets:9,saves:0,tackles:59,interceptions:44,yellowCards:2,redCards:0},
"p-df3":{playerId:"p-df3",name:"Left Back",clubId:"club-a",role:"DF",appearances:23,minutesPlayed:1950,goals:1,assists:6,ratingTotal:174.8,averageRating:7.6,cleanSheets:8,saves:0,tackles:55,interceptions:33,yellowCards:4,redCards:0},
"p-df4":{playerId:"p-df4",name:"Right Back",clubId:"club-a",role:"DF",appearances:22,minutesPlayed:1850,goals:1,assists:5,ratingTotal:166.1,averageRating:7.55,cleanSheets:8,saves:0,tackles:52,interceptions:31,yellowCards:3,redCards:0},
"p-mf2":{playerId:"p-mf2",name:"Midfielder Two",clubId:"club-a",role:"MF",appearances:21,minutesPlayed:1700,goals:4,assists:5,ratingTotal:151.2,averageRating:7.2,cleanSheets:0,saves:0,tackles:48,interceptions:25,yellowCards:4,redCards:0},
"p-mf3":{playerId:"p-mf3",name:"Midfielder Three",clubId:"club-a",role:"MF",appearances:20,minutesPlayed:1650,goals:5,assists:6,ratingTotal:146,averageRating:7.3,cleanSheets:0,saves:0,tackles:30,interceptions:15,yellowCards:2,redCards:0},
"p-fw2":{playerId:"p-fw2",name:"Forward Two",clubId:"club-a",role:"FW",appearances:22,minutesPlayed:1700,goals:11,assists:6,ratingTotal:165,averageRating:7.5,cleanSheets:0,saves:0,tackles:4,interceptions:2,yellowCards:1,redCards:0},
"p-fw3":{playerId:"p-fw3",name:"Forward Three",clubId:"club-a",role:"FW",appearances:19,minutesPlayed:1450,goals:8,assists:4,ratingTotal:140.6,averageRating:7.4,cleanSheets:0,saves:0,tackles:2,interceptions:2,yellowCards:1,redCards:0}
};
const state={date:"2027-06-30",seasonYear:2026,clubs:[{id:"club-a",name:"TacticForge United"}],leagues:[{id:"eng-pl",name:"TacticForge Premier Division"}],cups:[],continentalCups:[],players:players,trophyCabinet:[{competitionId:"league-eng-pl",season:"2026/27",clubId:"club-a"}],competitionStats:{version:1,seasonYear:2026,competitions:{"eng-pl":{players:stats}}}};
const win={TFGame:{get state(){return state;}}},sandbox={window:win,document:null,console:console};
vm.createContext(sandbox);vm.runInContext(source,sandbox);
const api=win.TFAwards;assert(api,"TFAwards API must be exposed.");
const preview=api.buildPreview(state);
assert.equal(preview.awards.find(a=>a.id==="golden-ball").winner.id,"p-fw","Golden Ball must follow actual player output.");
assert.equal(preview.awards.find(a=>a.id==="golden-boy").winner.id,"p-mf","Golden Boy must be restricted to players aged 21 or younger.");
assert.equal(preview.awards.find(a=>a.id==="golden-boot").winner.id,"p-fw","Golden Boot must select the top scorer.");
assert.equal(preview.awards.find(a=>a.id==="best-assistant").winner.id,"p-mf","Best Assistant must select the player with most assists.");
assert.equal(preview.awards.find(a=>a.id==="best-playmaker").winner.id,"p-mf","Playmaker award must be calculated among midfielders.");
assert.equal(preview.awards.find(a=>a.id==="best-goalkeeper").winner.id,"p-gk","Goalkeeper award must select a goalkeeper.");
assert.equal(preview.awards.find(a=>a.id==="best-defender").winner.id,"p-df1","Defender award must use defensive statistics.");
assert.equal(preview.teamOfSeason.length,11,"Team of the Season must contain eleven players.");
assert.equal(preview.competitions[0].topScorer.id,"p-fw","Competition top scorer must use competition-specific statistics.");
assert.equal(api.archiveSeason(state),true,"The first season archive must be saved.");
assert.equal(state.individualAwardHistory.length,1,"The season award history must be persisted.");
assert.equal(api.archiveSeason(state),false,"Archiving the same season twice must not duplicate awards.");
assert.equal(api.getPlayerAwards("p-fw",state).some(a=>a.name==="Золотой мяч"),true,"Player awards must be available to the profile.");

/* The tab buttons are siblings of tfAwardsRoot, so clicks must bubble to the awards page. */
function fakeAwardsNode(id) {
  const values = new Set();
  return {
    id:id, dataset:{}, attrs:{}, listeners:{}, children:[], parentElement:null,
    classList:{
      toggle(name,force){if(force===undefined)force=!values.has(name);if(force)values.add(name);else values.delete(name);return force;},
      contains(name){return values.has(name);}
    },
    addEventListener(name,fn){this.listeners[name]=fn;},
    setAttribute(name,value){this.attrs[name]=String(value);},
    getAttribute(name){if(name==="data-tf-awards-tab")return this.dataTab||null;if(name==="data-page")return this.dataPage||null;return this.attrs[name]||null;},
    appendChild(child){this.children.push(child);child.parentElement=this;return child;},
    insertAdjacentElement(position,child){this.appendChild(child);return child;}
  };
}
const pageNode=fakeAwardsNode("page-awards");
const resultsNode=fakeAwardsNode("tfAwardsRoot");
const worldTab=fakeAwardsNode("world-tab");worldTab.dataTab="world";
const competitionsTab=fakeAwardsNode("competitions-tab");competitionsTab.dataTab="competitions";
const historyTab=fakeAwardsNode("history-tab");historyTab.dataTab="history";
const tabNodes=[worldTab,competitionsTab,historyTab];
const awardsNav=fakeAwardsNode("awards-nav");
const awardsButton=fakeAwardsNode("awards-button");awardsButton.dataPage="awards";awardsButton.parentElement=awardsNav;
awardsNav.querySelector=function(selector){return selector==='button[data-page="awards"]'?awardsButton:null;};
const mainNode=fakeAwardsNode("main");
const domState={date:"2026-07-01",seasonYear:2026,players:[],clubs:[],leagues:[],cups:[],continentalCups:[],trophyCabinet:[]};
const domWin={TFGame:{state:domState}};
const domDoc={
  getElementById(id){return id==="page-awards"?pageNode:(id==="tfAwardsRoot"?resultsNode:null);},
  querySelector(selector){return selector===".layout main"?mainNode:(selector===".layout > nav.nav"||selector==="nav.nav"?awardsNav:null);},
  querySelectorAll(selector){return selector==="[data-tf-awards-tab]"?tabNodes:[];},
  createElement(){throw new Error("This test does not expect new elements to be created.");}
};
vm.createContext({window:domWin,document:domDoc,console:console});
const domSandbox=vm.createContext({window:domWin,document:domDoc,console:console});
vm.runInContext(source,domSandbox);
assert.equal(typeof pageNode.listeners.click,"function","Award tabs must delegate clicks from their shared page container.");
assert.equal(resultsNode.listeners.click,undefined,"The results block must not own tab controls placed outside it.");
function clickAwardTab(tab){pageNode.listeners.click({target:{closest(selector){return selector==="[data-tf-awards-tab]"?tab:null;}}});}
clickAwardTab(competitionsTab);
assert.equal(competitionsTab.classList.contains("active"),true,"The Tournament tab must become active.");
assert(resultsNode.innerHTML.includes("Пока нет турнирных наград"),"The Tournament tab must render its own empty state.");
clickAwardTab(historyTab);
assert.equal(historyTab.classList.contains("active"),true,"The History tab must become active.");
assert(resultsNode.innerHTML.includes("История пока пуста"),"The History tab must render its own empty state.");

console.log("INDIVIDUAL AWARDS TESTS PASSED: world awards, eligibility, tournament awards, XI, season archive, profile history and working tabs.");
