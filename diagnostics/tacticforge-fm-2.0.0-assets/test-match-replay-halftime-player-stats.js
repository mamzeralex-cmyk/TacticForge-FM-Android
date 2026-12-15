#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const workflowPath=process.argv[2],enginePath=process.argv[3];
if(!workflowPath||!enginePath)throw new Error('Expected match integration source and engine paths.');
const workflow=fs.readFileSync(workflowPath,'utf8'),source=fs.readFileSync(enginePath,'utf8');
for(const id of ['tfCmReplay','tfPostMatchReplay','tfHalftimePanel','tfHalftimeStats',
 'tfHalftimePlanStatus','tfResumeSecondHalf'])
 assert(workflow.includes('id="'+id+'"'),'The Android match UI is missing '+id+'.');
assert(workflow.includes('function showHalftimePanel()')&&workflow.includes('function resumeSecondHalf()')&&
 workflow.includes('resumeSecondHalfBtn.addEventListener("click", resumeSecondHalf)'),
 'Half-time must stop the match and expose a second-half action.');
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
const summaryContext={
 halftimePanel:{
  classList:{remove(){}},
  querySelectorAll(){return previewButtons;}
 },
 halftimeScoreEl:{textContent:''},
 halftimeStatsEl:{innerHTML:''},
 halftimePlanStatusEl:{textContent:''},
 engine:{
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

// Match rules: corner and throw-in restarts, foul decisions, penalties and discipline.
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
console.log('MATCH FEATURES TEST PASSED: half-time, goal replays, corners, throw-ins, free kicks, penalties, yellow/red cards and player match statistics.');
