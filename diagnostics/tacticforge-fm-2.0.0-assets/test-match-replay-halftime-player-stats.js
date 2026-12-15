#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const workflowPath=process.argv[2],enginePath=process.argv[3],tacticsPath=process.argv[4];
if(!workflowPath||!enginePath||!tacticsPath)throw new Error('Expected match integration source, engine and full tactics module paths.');
const workflow=fs.readFileSync(workflowPath,'utf8'),source=fs.readFileSync(enginePath,'utf8'),tacticsSource=fs.readFileSync(tacticsPath,'utf8');
for(const id of ['tfCmReplay','tfPostMatchReplay','tfHalftimePanel','tfHalftimeStats',
 'tfHalftimePlanStatus','tfResumeSecondHalf'])
 assert(workflow.includes('id="'+id+'"'),'The Android match UI is missing '+id+'.');
assert(!workflow.includes('id="tfOpenHalftimeTactics"')&&
 !workflow.includes('Открыть полную тактику · состав и роли'),
 'The separate halftime tactics button must be removed from the match UI.');
assert(workflow.includes('#tf-live-stage .tf-halftime-panel.hidden { display:none !important; }'),
 'A hidden halftime overlay must override the live-stage display rule after the second-half action.');
assert(workflow.includes('id="tfHalftimeStatsWrap"')&&
 workflow.includes('document.getElementById("tfHalftimeStats")'),
 'The halftime statistics renderer must find or recreate the current live stats node.');
assert(workflow.includes('engine.statusText === "Перерыв" ||\n          engine.statusText === "Матч завершён" || replayPlaybackActive'),
 'Match speed must remain locked while the halftime or replay overlay is active.');
assert(workflow.includes('function showHalftimePanel()')&&workflow.includes('function resumeSecondHalf()')&&
 workflow.includes('resumeSecondHalfBtn.addEventListener("click", resumeSecondHalf)'),
 'Half-time must stop the match and expose a second-half action.');
assert(workflow.includes('<button id="tfCmToggle" type="button">Пауза</button>') &&
 workflow.includes('<button id="tfSwitchHubBtn" type="button" title="Открыть тактический центр">Тактика</button>'),
 'The clock pause and tactical workspace actions must have distinct Russian labels.');
assert(workflow.includes('class="tf-cm-status tf-sr-only-status"') &&
 workflow.includes('#tf-live-stage .tf-cm-status.tf-sr-only-status'),
 'The clipped live status must remain accessible without squeezing the match header.');
assert(tacticsSource.includes('ТАКТИЧЕСКИЙ ЦЕНТР') &&
 tacticsSource.includes('ТАКТИЧЕСКАЯ ДОСКА') &&
 tacticsSource.includes('УПРАВЛЕНИЕ СОСТАВОМ') &&
 !tacticsSource.includes('TACTICAL CENTRE') &&
 !tacticsSource.includes('TACTICAL BOARD') &&
 !tacticsSource.includes('SQUAD MANAGEMENT'),
 'The tactical workspace headings must be fully localized in Russian.');
assert(tacticsSource.includes('function openInMatch()')&&
 tacticsSource.includes('function closeInMatch()')&&
 tacticsSource.includes("overlay.id = 'tfHalftimeTacticsHost'")&&
 tacticsSource.includes('data-tft-action="apply"'),
 'The existing full tactical centre must be reusable as a halftime overlay.');
assert(workflow.includes('function applyTacticalPlanToLiveMatch(detail, formation, mentality)')&&
 workflow.includes('engine.substitutePlayer("home", outgoing.id, planned)')&&
 workflow.includes('Удалённый игрок остаётся вне поля'),
 'Applying halftime tactics must update live players through match-safe substitutions and keep sent-off players excluded.');
assert(workflow.includes('function openMatchTactics()')&&
 workflow.includes('window.TFTactics.openInMatch()')&&
 workflow.includes('window.TFTactics.hasPendingMatchChanges()')&&
 workflow.includes('window.TFTactics.markCurrentPlanApplied()'),
 'The live Pause control, in-match tactics overlay and pending tactical plan must be connected.');
const pauseClickStart=workflow.indexOf('if (switchHubBtn) switchHubBtn.addEventListener("click", function () {');
const pauseClickEnd=workflow.indexOf(String.fromCharCode(10)+"  if (start2DBtn)",pauseClickStart);
assert(pauseClickStart>=0&&pauseClickEnd>pauseClickStart,
 'The top-bar Pause click handler must be present.');
const pauseClickHandler=workflow.slice(pauseClickStart,pauseClickEnd);
assert(pauseClickHandler.includes('openMatchTactics();')&&!pauseClickHandler.includes('showPreMatchHub(false, false);'),
 'The top-bar Pause control must open tactics directly instead of returning to Pre-Match Hub.');
assert(tacticsSource.includes('Изменения применятся после возвращения на поле')&&
 tacticsSource.includes('Назад к матчу')&&
 tacticsSource.includes('Тактика сохранена и применена к текущему матчу.'),
 'The in-match tactical workspace must use match-minute-neutral wording.');

const pauseHelperStart=workflow.indexOf('function openMatchTactics() {');
const pauseHelperEnd=workflow.indexOf(String.fromCharCode(10)+"  if (switchHubBtn)",pauseHelperStart);
assert(pauseHelperStart>=0&&pauseHelperEnd>pauseHelperStart,
 'The match Pause action must have a dedicated tactics-entry helper.');
const pauseHelperSource=workflow.slice(pauseHelperStart,pauseHelperEnd);
let liveOpenCalls=0,liveStopCalls=0,liveDrawCalls=0;
const livePauseLogs=[];
const livePauseContext={
 engine:{statusText:'Матч идёт',draw(){liveDrawCalls+=1;}},
 running:true,
 toggleBtn:{disabled:false,textContent:'Пауза'},
 statusEl:{textContent:'Матч идёт'},
 stopLoop(){liveStopCalls+=1;},
 pushLog(message){livePauseLogs.push(message);},
 window:{TFTactics:{openInMatch(){liveOpenCalls+=1;return true;}}}
};
vm.createContext(livePauseContext);
vm.runInContext(pauseHelperSource+String.fromCharCode(10)+'this.__openMatchTactics=openMatchTactics;',livePauseContext);
assert.equal(vm.runInContext('__openMatchTactics()',livePauseContext),true,
 'The Pause control must successfully open the tactical workspace during active play.');
assert.equal(livePauseContext.running,false,
 'Opening tactics must pause the live match without advancing its minute.');
assert.equal(liveStopCalls,1,'Opening tactics must stop the match animation loop.');
assert.equal(liveDrawCalls,1,'The pitch must be redrawn in its paused state.');
assert.equal(liveOpenCalls,1,'The full tactical workspace must open exactly once.');
assert.equal(livePauseContext.toggleBtn.textContent,'Продолжить',
 'Returning from tactics must leave the match paused until the manager resumes it.');
assert.equal(livePauseContext.toggleBtn.disabled,false,
 'The manager must be able to resume a match after leaving tactics.');
assert.equal(livePauseContext.statusEl.textContent,'Пауза · настройки тактики');

let halfOpenCalls=0,halfStopCalls=0;
const halftimePauseContext={
 engine:{statusText:'Перерыв',draw(){}},
 running:false,
 toggleBtn:{disabled:true,textContent:'Перерыв'},
 statusEl:{textContent:'Перерыв'},
 stopLoop(){halfStopCalls+=1;},
 pushLog(){},
 window:{TFTactics:{openInMatch(){halfOpenCalls+=1;return true;}}}
};
vm.createContext(halftimePauseContext);
vm.runInContext(pauseHelperSource+String.fromCharCode(10)+'this.__openMatchTactics=openMatchTactics;',halftimePauseContext);
assert.equal(vm.runInContext('__openMatchTactics()',halftimePauseContext),true,
 'The same Pause control must open tactics during halftime.');
assert.equal(halftimePauseContext.running,false,
 'Opening tactics at halftime must not resume the second half automatically.');
assert.equal(halfOpenCalls,1,'The tactical workspace must open once during halftime.');
assert.equal(halfStopCalls,1,'The simulation loop must remain stopped at halftime.');
assert.equal(halftimePauseContext.toggleBtn.disabled,true,
 'The normal resume control must remain locked until the second-half action.');
assert.equal(halftimePauseContext.toggleBtn.textContent,'Перерыв');
assert.equal(halftimePauseContext.statusEl.textContent,'Перерыв · настройки тактики');
for(const mentality of ['balanced','attacking','defensive'])
 assert(workflow.includes('data-tf-halftime-mentality="'+mentality+'"'),
  'The half-time screen must offer the '+mentality+' tactical plan.');
assert(workflow.includes('function syncHalftimePlanButtons(')&&
 workflow.includes('function selectHalftimeMentality(')&&
 workflow.includes('halftimePanel.addEventListener("click"'),
 'Half-time tactical choices must update the existing live team mentality.');
assert(workflow.includes('function playGoalReplay(fromPostMatch, replayIndex)')&&workflow.includes('replayBtn.addEventListener("click"')&&
 workflow.includes('postMatchReplayBtn.addEventListener("click"'),'Goal replay must be reachable in-match and post-match.');
assert(workflow.includes('СТАТИСТИКА ФУТБОЛИСТОВ')&&workflow.includes('snapshot.playerStats'),
 'The final report must show individual player match statistics.');
assert(workflow.includes('data-tf-postmatch-view="players"')&&workflow.includes('tfPostMatchGoalList'),
 'The final report must separate team/player stats and list every goal replay.');
assert(workflow.includes('activePane.scrollIntoView({ block: "start", behavior: "auto" })'),
 'Switching player and match tabs must bring the selected pane below the sticky tab strip.');
assert(source.includes('snapshot.goalReplays=')&&source.includes('this.goalReplays.push'),
 'The match engine must retain an archive for all scored goals.');
const reportStart=workflow.indexOf('function renderPostMatchReport(snapshot)');
const reportEnd=workflow.indexOf('function returnToPostMatchPitch()',reportStart);
assert(reportStart>=0&&reportEnd>reportStart,'The final report renderer must have valid function boundaries.');
const reportSource=workflow.slice(reportStart,reportEnd);
assert(reportSource.includes('renderPlayerSection(matchOrder.awaySide, awayName);'),
 'Both teams must be included in the player-statistics report.');
assert(!reportSource.includes('\\n              }\\n              }\\n              if (prematchStage)'),
 'The post-match report must not contain a duplicate closing block.');

const halfRenderStart=workflow.indexOf('function showHalftimePanel() {');
const halfRenderEnd=workflow.indexOf('function resumeSecondHalf()',halfRenderStart);
assert(halfRenderStart>=0&&halfRenderEnd>halfRenderStart,'The half-time renderer must be available for a direct UI check.');
const previewButtons=['balanced','attacking','defensive'].map(value=>{
 const attrs={'data-tf-halftime-mentality':value};
 return {attrs,setAttribute(name,next){attrs[name]=String(next);},getAttribute(name){return attrs[name]||null;}};
});
const staleHalftimePanel={classList:{remove(){}},querySelectorAll(){return previewButtons;}};
const staleScoreEl={textContent:'stale score'};
const staleStatsEl={innerHTML:'detached stats'};
const staleStatusEl={textContent:'stale status'};
const currentScoreEl={textContent:''};
const currentStatsEl={
 innerHTML:'',
 attributes:Object.create(null),
 setAttribute(name,value){this.attributes[name]=String(value);},
 getAttribute(name){return this.attributes[name]||null;}
};
const currentStatusEl={textContent:''};
const currentHalftimePanel={
 classList:{remove(){}},
 querySelector(selector){
  if(selector==='#tfHalftimeScore')return currentScoreEl;
  if(selector==='#tfHalftimeStats')return null;
  if(selector==='#tfHalftimePlanStatus')return currentStatusEl;
  return null;
 },
 querySelectorAll(){return previewButtons;}
};
const halftimeNodes={
 tfHalftimePanel:currentHalftimePanel,
 tfHalftimeScore:currentScoreEl,
 tfHalftimeStats:currentStatsEl,
 tfHalftimePlanStatus:currentStatusEl
};
const halftimeRefreshQueue=[];
const summaryContext={
 halftimeRefreshGuard:false,
 halftimePanel:staleHalftimePanel,
 halftimeScoreEl:staleScoreEl,
 halftimeStatsEl:staleStatsEl,
 halftimePlanStatusEl:staleStatusEl,
 liveStage:{setAttribute(name,value){this[name]=value;}},
 document:{getElementById(id){return halftimeNodes[id]||null;}},
 window:{requestAnimationFrame(callback){halftimeRefreshQueue.push(callback);}},
 engine:{
  statusText:'Перерыв',
  lastGoalReplay:[{},{}],
  getSnapshot(){return {
   score:{home:0,away:1},
   stats:{
    home:{possession:48,shots:5,onTarget:2,passes:120,corners:3,freeKicks:4,fouls:2,yellowCards:1},
    away:{possession:52,shots:7,onTarget:3,passes:150,corners:5,freeKicks:6,fouls:3,yellowCards:2}
   },
   tactics:{home:{mentality:'attacking'}}
  };}
 },
 currentCareerFixture:{managedIsHome:true},
 currentClub:'Leeds United',
 currentRival:{name:'Arsenal'},
 getMatchDisplayOrder(){return {homeName:'Leeds United',awayName:'Arsenal',homeSide:'home',awaySide:'away'};},
 toggleBtn:{disabled:false,textContent:''},
 speedBtn:{disabled:false},
 statusEl:{textContent:''},
 replayBtn:{disabled:false},
 syncHalftimePlanButtons(value){
  previewButtons.forEach(button=>button.setAttribute('aria-pressed',
   button.getAttribute('data-tf-halftime-mentality')===value?'true':'false'));
  this.halftimePlanStatusEl.textContent='Текущая установка: '+value;
 }
};
// showHalftimePanel is extracted from its closure in this unit test, so bind the
// fixture callback to the same context it uses in the integrated WebView.
summaryContext.syncHalftimePlanButtons = summaryContext.syncHalftimePlanButtons.bind(summaryContext);
vm.createContext(summaryContext);
vm.runInContext(workflow.slice(halfRenderStart,halfRenderEnd)+
 '\nthis.__showHalftimePanel=showHalftimePanel;',summaryContext);
summaryContext.__showHalftimePanel();
assert.equal(summaryContext.halftimeScoreEl.textContent,'Leeds United 0 : 1 Arsenal');
assert(summaryContext.halftimeStatsEl.innerHTML.includes('Владение')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('48% <i>—</i> 52%')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('Удары')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('В створ')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('Пасы')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('Угловые')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('3 <i>—</i> 5')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('Штрафные')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('4 <i>—</i> 6')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('Фолы')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('2 <i>—</i> 3')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('Жёлтые карточки')&&
 summaryContext.halftimeStatsEl.innerHTML.includes('1 <i>—</i> 2'),
 'The half-time panel must show first-half possession, shots, passing and discipline/set-piece counts in fixture order.');
assert.equal(previewButtons[1].getAttribute('aria-pressed'),'true',
 'The half-time panel must select the manager current mentality at the interval.');

assert.equal(summaryContext.halftimePanel,currentHalftimePanel,
 'The halftime renderer must re-resolve the visible panel after a WebView DOM replacement.');
assert.equal(summaryContext.halftimeScoreEl,currentScoreEl,
 'The halftime renderer must re-resolve the visible score element.');
assert.equal(summaryContext.halftimeStatsEl,currentStatsEl,
 'The halftime renderer must not write into a detached statistics element.');
assert.equal(summaryContext.halftimePlanStatusEl,currentStatusEl,
 'The halftime renderer must re-resolve its plan-status element.');
assert.equal(staleStatsEl.innerHTML,'detached stats',
 'The detached statistics element must remain untouched.');
assert.equal(currentStatsEl.getAttribute('data-render-ready'),'true',
 'The active halftime statistics node must expose its successful render state.');

// Simulate the WebView replacing the live-stage subtree after the first
// halftime render, but before the browser has settled the next two frames.
assert.equal(halftimeRefreshQueue.length,1,
 'The first halftime render must schedule a deferred DOM-stability refresh.');
halftimeRefreshQueue.shift()();
assert.equal(halftimeRefreshQueue.length,1,
 'The halftime refresh must wait for a second layout frame before rebinding.');
const delayedScoreEl={textContent:''};
const delayedStatsEl={
 innerHTML:'',
 attributes:Object.create(null),
 setAttribute(name,value){this.attributes[name]=String(value);},
 getAttribute(name){return this.attributes[name]||null;}
};
const delayedStatusEl={textContent:''};
const delayedHalftimePanel={
 classList:{remove(){}},
 querySelector(selector){
  if(selector==='#tfHalftimeScore')return delayedScoreEl;
  if(selector==='#tfHalftimeStats')return delayedStatsEl;
  if(selector==='#tfHalftimePlanStatus')return delayedStatusEl;
  return null;
 },
 querySelectorAll(){return previewButtons;}
};
halftimeNodes.tfHalftimePanel=delayedHalftimePanel;
halftimeNodes.tfHalftimeScore=delayedScoreEl;
halftimeNodes.tfHalftimeStats=delayedStatsEl;
halftimeNodes.tfHalftimePlanStatus=delayedStatusEl;
halftimeRefreshQueue.shift()();
assert.equal(summaryContext.halftimePanel,delayedHalftimePanel,
 'The deferred halftime refresh must rebind to the panel inserted after the initial state change.');
assert.equal(summaryContext.halftimeScoreEl,delayedScoreEl,
 'The deferred halftime refresh must update the visible replacement score node.');
assert.equal(summaryContext.halftimeStatsEl,delayedStatsEl,
 'The deferred halftime refresh must update the visible replacement statistics node.');
assert.equal(delayedScoreEl.textContent,'Leeds United 0 : 1 Arsenal');
assert.equal(delayedStatsEl.innerHTML.split('class="tf-halftime-stat"').length-1,8,
 'The replacement halftime panel must receive all eight statistics rows.');
assert(delayedStatsEl.innerHTML.includes('48% <i>—</i> 52%'),
 'The replacement halftime panel must receive the first-half statistics values.');
assert.equal(delayedStatsEl.getAttribute('data-render-ready'),'true');
halftimeNodes.tfHalftimePanel=currentHalftimePanel;
halftimeNodes.tfHalftimeScore=currentScoreEl;
halftimeNodes.tfHalftimeStats=currentStatsEl;
halftimeNodes.tfHalftimePlanStatus=currentStatusEl;
summaryContext.__showHalftimePanel();

const originalHalftimeSnapshot=summaryContext.engine.getSnapshot;
summaryContext.engine.getSnapshot=()=>({
 score:{home:0,away:1},
 stats:null,
 tactics:{home:{mentality:'attacking'}}
});
summaryContext.__showHalftimePanel();
assert.equal(currentStatsEl.innerHTML.split('class="tf-halftime-stat"').length-1,8,
 'The halftime statistics card must remain populated when individual stat data is unavailable.');
assert(currentStatsEl.innerHTML.includes('— <i>—</i> —'),
 'Unavailable halftime metrics must use explicit placeholders rather than leaving the card blank.');
summaryContext.engine.getSnapshot=originalHalftimeSnapshot;


const resumeStart=workflow.indexOf('function resumeSecondHalf() {');
const resumeEnd=workflow.indexOf('function playGoalReplay(',resumeStart);
assert(resumeStart>=0&&resumeEnd>resumeStart,'Second-half resume helper must have valid function boundaries.');
let stalePanelHideCount=0, activePanelHideCount=0;
const activePanelForResume={
 classList:{add(name){if(name==='hidden')activePanelHideCount+=1;}}
};
const resumeContext={
 engine:{
  statusText:'Перерыв',
  resumeSecondHalf(){this.statusText='Матч идёт';return true;},
  getSnapshot(){return {statusText:'Матч идёт',score:{home:0,away:0},stats:{home:{},away:{}}};}
 },
 document:{getElementById(id){return id==='tfHalftimePanel'?activePanelForResume:null;}},
 halftimePanel:{classList:{add(){stalePanelHideCount+=1;}}},
 liveStage:{setAttribute(name,value){this[name]=value;}},
 window:{TFTactics:null},
 running:false,rafId:7,
 toggleBtn:{disabled:true,textContent:'Перерыв'},
 speedBtn:{disabled:true},statusEl:{textContent:'Перерыв'},
 syncHudSafely(){},performance:{now(){return 100;}},
 requestAnimationFrame(){throw new Error('A running frame must not be duplicated.');}
};
vm.createContext(resumeContext);
vm.runInContext(workflow.slice(resumeStart,resumeEnd)+
 '\nthis.__resumeSecondHalf=resumeSecondHalf;',resumeContext);
assert.equal(resumeContext.__resumeSecondHalf(),true);
assert.equal(activePanelHideCount,1,
 'Resuming the second half must hide the panel currently present in the document.');
assert.equal(stalePanelHideCount,0,
 'Resuming the second half must not only hide a detached stale panel reference.');
assert.equal(resumeContext.liveStage['data-match-phase'],'second-half');
assert.equal(resumeContext.engine.statusText,'Матч идёт');

const tacticStart=workflow.indexOf('function applyLiveTactic()');
const tacticEnd=workflow.indexOf('var TF_MATCH_SLOT_ORDER',tacticStart);
assert(tacticStart>=0&&tacticEnd>tacticStart,'Live tactic helpers must remain available for the half-time plan.');
const tacticButtons=['balanced','attacking','defensive'].map(value=>{
 const attrs={'data-tf-halftime-mentality':value};
 return {attrs,setAttribute(name,next){attrs[name]=String(next);},getAttribute(name){return attrs[name]||null;}};
});
const applied=[];
const tacticContext={
 engine:{
  setTeamTactic(side,cfg){applied.push({side,cfg});},
  draw(){},
  getSnapshot(){return {score:{home:0,away:1},stats:{home:{possession:48},away:{possession:52}}};}
 },
 liveFormationEl:{value:'4-3-3'},
 liveMentalityEl:{value:'balanced'},
 liveFormationChoiceSync(){},
 liveMentalityChoiceSync(){},
 liveTacticStatusEl:{textContent:''},
 selForm:{value:'4-3-3'},
 selMent:{value:'balanced'},
 running:false,
 window:{TFTactics:null},
 currentClub:'Leeds United',
 currentRival:{name:'Arsenal'},
 halftimePanel:{querySelectorAll(){return tacticButtons;}},
 halftimePlanStatusEl:{textContent:''},
 populatePreMatchHub(){},
 syncHudSafely(){}
};
vm.createContext(tacticContext);
vm.runInContext(workflow.slice(tacticStart,tacticEnd)+
 '\nthis.__selectHalftimeMentality=selectHalftimeMentality;',tacticContext);
assert.equal(tacticContext.__selectHalftimeMentality('attacking'),true);
assert.equal(tacticContext.liveMentalityEl.value,'attacking');
assert.equal(applied.length,1);
assert.equal(applied[0].side,'home');
assert.equal(applied[0].cfg.mentality,'attacking');
assert.equal(tacticButtons[1].getAttribute('aria-pressed'),'true');
assert.equal(tacticContext.halftimePlanStatusEl.textContent,'На второй тайм: Атака');
assert.equal(tacticContext.__selectHalftimeMentality('invalid'),false,
 'Unsupported half-time instructions must be rejected safely.');

const fakeWindow={},stableMath=Object.create(Math);stableMath.random=()=>.99;
const context={window:fakeWindow,Math:stableMath,console,Number,String,Object,Array,RegExp,Date,isFinite};
vm.createContext(context);vm.runInContext(source,context,{filename:enginePath});
const Engine=fakeWindow.TacticForgeMatchEngine&&fakeWindow.TacticForgeMatchEngine.MatchEngine;
assert.equal(typeof Engine,'function');assert.equal(fakeWindow.TacticForgeMatchEngine.version,'0.25.0-individual-dribble-skills');
const half=new Engine({width:1050,height:500});half.matchSeconds=half.durationSeconds/2-1.5;half.update(.05);
assert.equal(half.statusText,'Перерыв');assert.equal(half.matchSeconds,half.durationSeconds/2);assert.equal(half.getMinute(),45);
const stopped=half.matchSeconds;half.step(.12);assert.equal(half.matchSeconds,stopped);
assert.equal(half.resumeSecondHalf(),true);assert.equal(half.secondHalf,true);half.update(.05);
assert(half.matchSeconds>stopped);assert.equal(half.resumeSecondHalf(),false);
const match=new Engine({width:1050,height:500});
const scorer=match.players.find(p=>p.side==='home'&&p.role==='ST');
const assister=match.players.find(p=>p.side==='home'&&p.role==='CM');
const keeper=match.players.find(p=>p.side==='away'&&p.role==='GK');
assert(scorer&&assister&&keeper);
match.recordReplayFrame();scorer.x+=8;match.recordReplayFrame();
match.lastAssistCandidate={side:'home',player:assister,matchSeconds:100};keeper.y=25;
match.performShot(scorer);assert(match.pendingAction&&match.pendingAction.type==='shot');
match.pendingAction.to={x:match.getGoalCenter('home').x,y:match.height/2};match.pendingAction.quality=1;
match.resolveBallArrival();
assert.equal(match.score.home,1);assert.equal(scorer.matchStats.goals,1);assert.equal(scorer.matchStats.shots,1);
assert.equal(assister.matchStats.assists,1);assert(match.lastGoalReplay.length>=2);
assert.equal(match.getSnapshot().hasGoalReplay,true);
assert.equal(match.getSnapshot().playerStats.find(p=>p.id===scorer.id).goals,1);
assert.equal(match.playLastGoalReplay(),true);const before=match.matchSeconds;match.step(.05);
assert.equal(match.matchSeconds,before);
for(let f=0;f<80&&match.replayActive;f++)match.step(.1);
assert.equal(match.replayActive,false);
const awayScorer=match.players.find(p=>p.side==='away'&&p.role==='ST');
assert(awayScorer);
match.matchSeconds=52*60;
match.recordReplayFrame();awayScorer.x+=8;match.recordReplayFrame();
match.performShot(awayScorer);
assert(match.pendingAction&&match.pendingAction.type==='shot');
match.pendingAction.to={x:match.getGoalCenter('away').x,y:match.height/2};match.pendingAction.quality=1;
match.resolveBallArrival();
const archived=match.getSnapshot().goalReplays;
assert.equal(archived.length,2);
assert.equal(archived[0].side,'home');assert.equal(archived[1].side,'away');
assert.equal(match.playLastGoalReplay(0),true);
assert.equal(match.replayFramesActive,match.goalReplays[0].frames);
assert.equal(match.lastGoal.side,'away','Selecting an older replay must not overwrite the latest goal.');
for(let f=0;f<80&&match.replayActive;f++)match.step(.1);
assert.equal(match.replayActive,false);


const applyStart=workflow.indexOf('function applyTacticalPlanToLiveMatch(detail, formation, mentality) {');
const applyEnd=workflow.indexOf('window.addEventListener("tf:tactics-applied"',applyStart);
assert(applyStart>=0&&applyEnd>applyStart,'The live tactical-plan applier must have a complete function boundary.');
const homeRoster=Array.from({length:11},(_,i)=>({
 id:'home-'+(i+1),side:'home',playerId:'career-'+(i+1),number:i+1,name:'Starter '+(i+1),
 role:'CM',slot:'S'+(i+1),tacticalRole:'Central Midfielder',matchStats:{goals:i===0?1:0}
}));
const awayRoster=Array.from({length:11},(_,i)=>({id:'away-'+(i+1),side:'away',playerId:'opponent-'+(i+1),number:i+1,name:'Away '+(i+1),role:'CM'}));
const desiredPlan=Array.from({length:11},(_,i)=>({
 playerId:'career-'+(i===10?12:i+1),number:i===10?12:i+1,name:i===10?'Halftime Substitute':'Starter '+(i+1),
 slot:'S'+(i+1),tacticalRole:i===10?'Winger (Attack)':'Central Midfielder',role:i===10?'RW':'CM',
 rating:75,pace:80,passing:76,shooting:72,vision:74,decisions:75,technique:75,dribbling:80,
 tackling:70,positioning:72,offBall:72,firstTouch:75,composure:73,stamina:82,workRate:74,strength:70,longShots:68,
 ...(i===0?{homeX:.15,homeY:.25}:{})
}));
const calls=[];
const liveEngine={
 players:homeRoster.concat(awayRoster),matchPlayers:homeRoster.slice(),
 padX:10,padY:5,pitchWidth:100,pitchHeight:100,
 substitutePlayer(side,outgoingId,incoming){
  if(side!=='home')return false;
  const index=this.players.findIndex(p=>p.side===side&&p.id===outgoingId);
  if(index<0)return false;
  const old=this.players[index];
  const replacement=Object.assign({},incoming,{id:'home-sub-'+incoming.number,side:'home',
    playerId:String(incoming.playerId),matchStats:{goals:0}});
  this.players[index]=replacement;this.matchPlayers.push(replacement);
  calls.push({type:'sub',outgoing:old.playerId,incoming:replacement.playerId});return true;
 },
 setTeamTactic(side,config){calls.push({type:'tactic',side,config});},
 draw(){calls.push({type:'draw'});},
 getSnapshot(){return {score:{home:1,away:0},stats:{home:{},away:{}}};}
};
const applyContext={
 engine:liveEngine,engineMatchCounter:7,matchCounter:7,running:false,
 liveFormationEl:{value:'4-3-3'},liveMentalityEl:{value:'balanced'},
 buildTacticalMatchPlayers(){return desiredPlan;},
 pushLog(value){calls.push({type:'log',value});},
 syncHudSafely(){},populatePreMatchHub(){},renderHomeFormationPreview(){}
};
vm.createContext(applyContext);
vm.runInContext(workflow.slice(applyStart,applyEnd)+'\nthis.__applyTacticsToLive=applyTacticalPlanToLiveMatch;',applyContext);
assert.equal(applyContext.__applyTacticsToLive({lineup:{},instructions:{shape:{tempo:'high'}}},'4-3-3','attacking'),true);
const activeHome=liveEngine.players.filter(p=>p.side==='home');
assert.equal(activeHome.length,11,'Halftime tactical editing must preserve exactly eleven active players.');
assert(activeHome.some(p=>String(p.playerId)==='career-12'),'A selected substitute must enter the live match.');
assert(!activeHome.some(p=>String(p.playerId)==='career-11'),'The outgoing player must leave the live pitch.');
const newWinger=activeHome.find(p=>String(p.playerId)==='career-12');
assert.equal(newWinger.slot,'S11');assert.equal(newWinger.tacticalRole,'Winger (Attack)');assert.equal(newWinger.role,'RW');
const movedPlayer=activeHome.find(p=>String(p.playerId)==='career-1');
assert(Math.abs(movedPlayer.baseNormX-.15)<1e-9&&Math.abs(movedPlayer.baseNormY-.25)<1e-9,
 'Custom tactical-board positions must carry into the second half.');
assert(calls.some(c=>c.type==='tactic'&&c.config.mentality==='attacking'),
 'The chosen formation and mentality must be applied to the live engine.');

const redCarded=activeHome.find(p=>String(p.playerId)==='career-12');
redCarded.sentOff=true;liveEngine.players=liveEngine.players.filter(p=>String(p.playerId)!=='career-12');
desiredPlan[10].playerId='career-12';
const playerCountBefore=liveEngine.players.filter(p=>p.side==='home').length;
assert.equal(applyContext.__applyTacticsToLive({lineup:{},instructions:{}},'4-3-3','balanced'),true,
 'A red-carded player in the saved career lineup must be excluded while the remaining ten continue.');
assert.equal(liveEngine.players.filter(p=>p.side==='home').length,playerCountBefore);
assert(!liveEngine.players.some(p=>String(p.playerId)==='career-12'),
 'A sent-off player must never be returned to the pitch by halftime tactics.');
assert(calls.some(c=>c.type==='log'&&String(c.value).includes('Удалённый игрок остаётся вне поля')),
 'The manager must be told that a sent-off player remains unavailable.');

// Match rules: corner and throw-in restarts, foul decisions, penalties and discipline.
const identityMatch=new Engine({width:1050,height:500,homePlayers:Array.from({length:11},(_,i)=>({
 playerId:'identity-'+(i+1),slot:'I'+(i+1),tacticalRole:'Test Role',number:i+1,name:'Identity '+(i+1),role:'CM',rating:75
}))});
const identityStarter=identityMatch.players.find(p=>p.side==='home');
assert.equal(identityStarter.playerId,'identity-1','The match engine must retain the career player ID from the starting XI.');
identityStarter.matchStats.goals=1;
assert.equal(identityMatch.substitutePlayer('home',identityStarter.id,{
 playerId:'identity-bench',slot:'LW',tacticalRole:'Winger (Attack)',number:19,name:'Identity Bench',role:'RW',rating:78
}),true);
const identityReplacement=identityMatch.players.find(p=>p.side==='home'&&p.playerId==='identity-bench');
assert(identityReplacement,'A halftime substitution must retain its career player ID.');
assert.equal(identityReplacement.slot,'LW');assert.equal(identityReplacement.tacticalRole,'Winger (Attack)');
assert(identityMatch.getSnapshot().playerStats.some(p=>p.name==='Identity 1'&&p.goals===1),
 'Substituting a player must not erase the outgoing player match record.');

const rulesMatch=new Engine({width:1050,height:500});
const rulesHomeForward=rulesMatch.players.find(p=>p.side==='home'&&p.role==='ST');
const rulesAwayDefender=rulesMatch.players.find(p=>p.side==='away'&&p.role!=='GK');
assert(rulesHomeForward&&rulesAwayDefender);
assert.equal(rulesMatch.awardRestart('corner','home',{x:rulesMatch.padX+rulesMatch.pitchWidth,y:rulesMatch.padY+8},rulesHomeForward.id),true);
assert.equal(rulesMatch.stats.home.corners,1);
for(let f=0;f<10&&rulesMatch._tfRestart;f++)rulesMatch.update(.05);
assert.equal(rulesMatch._tfRestart,null,'A corner must restart play after its short set-piece pause.');
assert(rulesMatch.pendingAction&&rulesMatch.pendingAction.type==='pass','A corner must be delivered back into play.');

rulesMatch.pendingAction=null;rulesMatch.ball.inFlight=false;rulesMatch.ball.ownerId=rulesAwayDefender.id;
const savedRandom=stableMath.random;
stableMath.random=()=>0;
rulesMatch.performPass(rulesAwayDefender);
stableMath.random=savedRandom;
assert(rulesMatch.pendingAction&&rulesMatch.pendingAction._tfThrowIn,'A misplaced pass must be able to cross the touchline.');
rulesMatch.resolveBallArrival();
assert.equal(rulesMatch.stats.home.throwIns,1,'The opponent must receive the throw-in after the away side plays the ball out.');

rulesMatch.matchSeconds+=60;
assert.equal(rulesMatch.awardFoul(rulesAwayDefender,rulesHomeForward,{x:rulesMatch.padX+rulesMatch.pitchWidth*.5,y:rulesMatch.height/2}),true);
assert.equal(rulesMatch.stats.away.fouls,1);
assert.equal(rulesMatch.stats.home.freeKicks,1,'A foul outside the penalty area must award a free kick.');

rulesMatch.matchSeconds+=60;
const homeGoal=rulesMatch.getGoalCenter('home');
assert.equal(rulesMatch.awardFoul(rulesAwayDefender,rulesHomeForward,{x:homeGoal.x-rulesMatch.pitchWidth*.10,y:rulesMatch.height/2}),true);
assert.equal(rulesMatch.stats.home.penalties,1,'A foul inside the penalty area must award a penalty.');
assert.equal(rulesMatch._tfRestart.type,'penalty');
assert.equal(rulesMatch.awardCard(rulesAwayDefender,'yellow'),true);
assert.equal(rulesMatch.awardCard(rulesAwayDefender,'yellow'),true);
assert.equal(rulesMatch.stats.away.yellowCards,2);
assert.equal(rulesMatch.stats.away.redCards,1,'A second yellow must become a red card.');
assert.equal(rulesAwayDefender.sentOff,true);
assert(!rulesMatch.players.some(p=>p.id===rulesAwayDefender.id),'A red-carded player must leave the active pitch.');
assert(rulesMatch.getSnapshot().matchEvents.some(event=>event.type==='redCard'));
assert.equal(rulesMatch.getSnapshot().playerStats.find(p=>p.id===rulesAwayDefender.id).yellowCards,2);
assert.equal(rulesMatch.getSnapshot().playerStats.find(p=>p.id===rulesAwayDefender.id).redCards,1);
for(let f=0;f<10&&rulesMatch._tfRestart;f++)rulesMatch.update(.05);
assert(rulesMatch.pendingAction&&rulesMatch.pendingAction.type==='shot'&&rulesMatch.pendingAction._tfPenalty,
 'The penalty restart must create an on-target penalty attempt.');
for(let f=0;f<20&&rulesMatch.score.home===0;f++)rulesMatch.update(.05);
assert.equal(rulesMatch.score.home,1,'A high-quality penalty against a goalkeeper must be able to score.');
assert(rulesMatch.getSnapshot().goalReplays.length>=1,'A scored penalty must be added to the goal-replay archive.');
console.log('MATCH FEATURES TEST PASSED: full halftime tactics, live substitutions, role/position changes, red-card protection, goal replays, set pieces and player stats.');
