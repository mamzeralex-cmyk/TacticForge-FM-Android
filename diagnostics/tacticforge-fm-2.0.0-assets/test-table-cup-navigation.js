#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const appPath=process.argv[2],htmlPath=process.argv[3];
if(!appPath||!htmlPath)throw new Error("Pass the TacticForge app.js and index.html paths.");
const app=fs.readFileSync(appPath,"utf8"),html=fs.readFileSync(htmlPath,"utf8");
function countMatches(source,expression){return Array.from(source.matchAll(expression)).length;}
function extractFunction(source,name){
 const marker="function "+name+"(",start=source.indexOf(marker);
 assert.notEqual(start,-1,"Missing "+name);
 const open=source.indexOf("{",start+marker.length);let depth=0,quote="",escaped=false,lineComment=false,blockComment=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(lineComment){if(ch==="\n")lineComment=false;continue;}
  if(blockComment){if(ch==="*"&&next==="/"){blockComment=false;i++;}continue;}
  if(quote){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch===quote)quote="";continue;}
  if(ch==="/"&&next==="/"){lineComment=true;i++;continue;}
  if(ch==="/"&&next==="*"){blockComment=true;i++;continue;}
  if(ch==="'"||ch==='"'||ch==="`"){quote=ch;continue;}
  if(ch==="{")depth++;if(ch==="}"&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error("Unclosed function "+name);
}
assert.equal(countMatches(html,/id="page-competitions"/g),0,"Cups must not have a standalone page.");
assert.equal(countMatches(html,/data-page="competitions"/g),0,"Cups must not have a standalone sidebar item.");
assert.equal(countMatches(html,/data-page="table"/g),1,"There must be exactly one Table navigation item.");
const tableStart=html.indexOf('<section class="page" id="page-table">');
const transferStart=html.indexOf('<section class="page" id="page-transfers">',tableStart);
assert(tableStart>=0&&transferStart>tableStart,"Combined Table page must exist before Transfers.");
const tableMarkup=html.slice(tableStart,transferStart);
for(const [mode,id] of [["leagues","tableLeaguesPanel"],["cups","tableCupsPanel"],["continental","tableContinentalPanel"]]){
 assert.equal(countMatches(tableMarkup,new RegExp('data-table-view="'+mode+'"',"g")),1,"Expected exactly one "+mode+" tab.");
 assert.equal(countMatches(tableMarkup,new RegExp('id="'+id+'"',"g")),1,"Expected exactly one "+id+" panel.");
}
assert.match(tableMarkup,/role="tablist"/,"All inner tabs must be inside one accessible tablist.");
assert.match(tableMarkup,/data-table-view="leagues"[^>]*aria-selected="true"[^>]*tabindex="0"/,"League tab must be selected by default.");
assert.match(tableMarkup,/data-table-view="cups"[^>]*aria-selected="false"[^>]*tabindex="-1"/,"National Cups tab must be inactive by default.");
assert.match(tableMarkup,/data-table-view="continental"[^>]*aria-selected="false"[^>]*tabindex="-1"/,"Continental tab must be inactive by default.");
assert.match(tableMarkup,/id="tableCupsPanel"[^>]*hidden/,"National Cups panel must be hidden until selected.");
assert.match(tableMarkup,/id="tableContinentalPanel"[^>]*hidden/,"Continental panel must be hidden until selected.");
assert.match(tableMarkup,/id="tableCupsTab"[^>]*>Национальные кубки</,"National competition label must be explicit.");
assert.match(tableMarkup,/id="tableContinentalTab"[^>]*>Континентальные кубки</,"Continental competition label must be explicit.");
for(const id of ["competitionSeasonLabel","competitionGrid","trophyCabinet","continentalCompetitionSeasonLabel","continentalCompetitionGrid","continentalTrophyCabinet"]){
 assert(tableMarkup.includes('id="'+id+'"'),"Competition panel must preserve "+id+".");
}
assert.match(html,/\[data-table-panel\]\[hidden\]\{display:none!important\}/,"Inactive tab panels must be hidden.");
assert.equal(countMatches(html,/<style\b/g),countMatches(html,/<\/style>/g),"HTML style blocks must be balanced.");
assert(app.includes("document.querySelectorAll('[data-table-view]').forEach(button=>{button.addEventListener('click',()=>setTableView(button.dataset.tableView));button.addEventListener('keydown',handleTableTabKeydown)});"),"All three tabs must be wired for taps and keyboard.");
assert(!app.includes("$('page-competitions')"),"App must not reference the removed standalone page.");
assert(!extractFunction(app,"showPage").includes("competitions"),"Standalone route must remain removed.");
assert(app.includes("else if(tableViewMode==='continental')renderContinentalCompetitions();"),"Continental tab must call its production renderer.");
assert(app.includes("function renderContinentalCompetitions()"),"Continental UI renderer is missing.");
assert(app.includes("if(tableViewMode==='cups')renderCompetitions();"),"National Cup rendering must be preserved.");
assert(app.includes("function renderLeagueTable()"),"League table renderer must remain available.");
function makeButton(mode){
 return {dataset:{tableView:mode},attributes:{},selected:false,tabIndex:mode==="leagues"?0:-1,focused:false,
  classList:{toggle(name,active){if(name==="active")this.owner.selected=active;},owner:null},
  setAttribute(name,value){this.attributes[name]=value;},focus(){this.focused=true;}};
}
const buttons=["leagues","cups","continental"].map(makeButton);buttons.forEach(button=>{button.classList.owner=button;});
const panels=[
 {dataset:{tablePanel:"leagues"},hidden:false},
 {dataset:{tablePanel:"cups"},hidden:true},
 {dataset:{tablePanel:"continental"},hidden:true}
];
let cupRenders=0,continentalRenders=0,leagueRenders=0;
const context={document:{querySelectorAll(selector){if(selector==="[data-table-view]")return buttons;if(selector==="[data-table-panel]")return panels;throw new Error("Unexpected selector "+selector);}},
 renderCompetitions(){cupRenders++;},renderContinentalCompetitions(){continentalRenders++;},renderLeagueTable(){leagueRenders++;}};
vm.createContext(context);
const declarations="let tableViewMode='leagues';\n"+extractFunction(app,"setTableView")+"\n"+extractFunction(app,"handleTableTabKeydown")+"\n"+extractFunction(app,"renderTable")+"\nglobalThis.getTableView=()=>tableViewMode;";
vm.runInContext(declarations,context);
assert.equal(context.getTableView(),"leagues");
context.setTableView("cups");
assert.equal(context.getTableView(),"cups");
assert.deepEqual(panels.map(panel=>panel.hidden),[true,false,true]);
assert.equal(buttons[1].attributes["aria-selected"],"true");
assert.equal(buttons[1].tabIndex,0);
assert.equal(cupRenders,1);assert.equal(leagueRenders,0);
context.setTableView("continental");
assert.equal(context.getTableView(),"continental");
assert.deepEqual(panels.map(panel=>panel.hidden),[true,true,false]);
assert.equal(continentalRenders,1);
context.setTableView("leagues");
assert.deepEqual(panels.map(panel=>panel.hidden),[false,true,true]);
assert.equal(leagueRenders,1);
function keydown(button,key){
 let prevented=false;
 const result=context.handleTableTabKeydown({key,target:{closest(selector){assert.equal(selector,"[data-table-view]");return button;}},preventDefault(){prevented=true;}});
 return {result,prevented};
}
let keyboard=keydown(buttons[0],"ArrowRight");
assert.deepEqual(keyboard,{result:true,prevented:true});assert.equal(context.getTableView(),"cups");
keyboard=keydown(buttons[1],"ArrowRight");
assert.deepEqual(keyboard,{result:true,prevented:true});assert.equal(context.getTableView(),"continental");
keyboard=keydown(buttons[2],"ArrowRight");
assert.deepEqual(keyboard,{result:true,prevented:true});assert.equal(context.getTableView(),"leagues","Right arrow must wrap from the last tab.");
keyboard=keydown(buttons[0],"ArrowLeft");
assert.deepEqual(keyboard,{result:true,prevented:true});assert.equal(context.getTableView(),"continental","Left arrow must wrap to the last tab.");
keyboard=keydown(buttons[0],"End");
assert.deepEqual(keyboard,{result:true,prevented:true});assert.equal(context.getTableView(),"continental");
keyboard=keydown(buttons[2],"Home");
assert.deepEqual(keyboard,{result:true,prevented:true});assert.equal(context.getTableView(),"leagues");
keyboard=keydown(buttons[0],"Enter");
assert.deepEqual(keyboard,{result:false,prevented:false},"Unrelated keys must not be intercepted.");
context.renderTable();assert.equal(context.getTableView(),"leagues");
console.log("TABLE COMPETITIONS NAVIGATION TESTS PASSED: three nested tabs, panel states, rendering, accessibility and keyboard navigation.");
