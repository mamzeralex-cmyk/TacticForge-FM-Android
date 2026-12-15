#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const workflowPath=process.argv[2],enginePath=process.argv[3];
if(!workflowPath||!enginePath)throw new Error('Expected match integration source and engine paths.');
const workflow=fs.readFileSync(workflowPath,'utf8'),source=fs.readFileSync(enginePath,'utf8');
for(const id of ['tfCmReplay','tfPostMatchReplay','tfHalftimePanel','tfResumeSecondHalf'])
 assert(workflow.includes('id="'+id+'"'),'The Android match UI is missing '+id+'.');
assert(workflow.includes('function showHalftimePanel()')&&workflow.includes('function resumeSecondHalf()')&&
 workflow.includes('resumeSecondHalfBtn.addEventListener("click", resumeSecondHalf)'),
 'Half-time must stop the match and expose a second-half action.');
assert(workflow.includes('function playGoalReplay(fromPostMatch, replayIndex)')&&workflow.includes('replayBtn.addEventListener("click"')&&
 workflow.includes('postMatchReplayBtn.addEventListener("click"'),'Goal replay must be reachable in-match and post-match.');
assert(workflow.includes('СТАТИСТИКА ФУТБОЛИСТОВ')&&workflow.includes('snapshot.playerStats'),
 'The final report must show individual player match statistics.');
assert(workflow.includes('data-tf-postmatch-view="players"')&&workflow.includes('tfPostMatchGoalList'),
 'The final report must separate team/player stats and list every goal replay.');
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
