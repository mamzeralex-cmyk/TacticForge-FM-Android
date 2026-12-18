'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const [appPath,preparePath,enginePath,profilePath,cssPath]=process.argv.slice(2);
const app=fs.readFileSync(appPath||'diagnostics/tacticforge-fm-2.0.0-assets/app.js','utf8');
const prepare=fs.readFileSync(preparePath||'scripts/ci/prepare-android-project.sh','utf8');
const engine=fs.readFileSync(enginePath||'tfandroid/app/src/main/assets/js/tacticforge_match_engine.js','utf8');
const profile=fs.readFileSync(profilePath||'diagnostics/recovered-2.5.1/assets/tf-player-cards.js','utf8');
const css=fs.readFileSync(cssPath||'diagnostics/recovered-2.5.1/assets/tf-player-cards.css','utf8');
function extractFunction(source,name){
 const marker='function '+name+'(',start=source.indexOf(marker);assert.ok(start>=0,'Missing '+name);
 const open=source.indexOf('{',start+marker.length);let depth=0,quote='',escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch==='\n')line=false;continue;}
  if(block){if(ch==='*'&&next==='/'){block=false;i++;}continue;}
  if(quote){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch===quote)quote='';continue;}
  if(ch==='/'&&next==='/'){line=true;i++;continue;}if(ch==='/'&&next==='*'){block=true;i++;continue;}
  if(ch==='"'||ch==="'"||ch==='`'){quote=ch;continue;}
  if(ch==='{')depth++;else if(ch==='}'&&--depth===0)return source.slice(start,i+1);
 }throw Error('Unbalanced '+name);
}
const context=vm.createContext({
 clamp:(n,min,max)=>Math.max(min,Math.min(max,n)),
 hash:value=>{let h=2166136261;for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;},
 rand:seed=>{const x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x);},DAY:86400000,
 PLAYER_ATTRIBUTE_KEYS:['crossing','dribbling','finishing','firstTouch','longShots','heading','marking','tackling','passing','technique','freeKicks','corners','aggression','anticipation','decisions','bravery','composure','concentration','positioning','offTheBall','vision','workRate','leadership','teamwork','acceleration','pace','agility','balance','jumping','strength','stamina','naturalFitness'],
 refreshPlayerMarketValue:player=>{player.marketValue=Math.round((Number(player.ca)||0)*1000);return player.marketValue;}
});
function install(name){vm.runInContext(extractFunction(app,name)+'\nthis.'+name+'='+name+';',context,{timeout:1000});}
install('ensurePlayerDynamics');install('recoverPlayerDynamics');install('applyPlayerMatchProgress');install('recordMatchPerformance');install('processTraining');install('processPlayerRecovery');
const p={id:'test-player',age:20,clubId:'managed',primaryPosition:'ST',group:'FW',ca:80,pa:100,attributes:{finishing:14,composure:13,offTheBall:12,decisions:12}};
context.ensurePlayerDynamics(p);const initial={condition:p.condition,sharpness:p.sharpness,morale:p.morale};
for(const key of ['condition','sharpness','morale','fatigue'])assert.ok(p[key]>=0&&p[key]<=100,key+' range');
context.ensurePlayerDynamics(p);assert.deepEqual({condition:p.condition,sharpness:p.sharpness,morale:p.morale},initial,'Existing saves must not reroll state');
const condition=p.condition,fatigue=p.fatigue,sharpnessBeforeMatch=p.sharpness;
assert.equal(context.applyPlayerMatchProgress(p,{minutesPlayed:90,rating:8.1,goals:1,shotsOnTarget:3},1,'2026-07-04','fixture-001'),true);
assert.ok(p.sharpness>sharpnessBeforeMatch,'A full match must increase sharpness without rounding away fractional values.');
const matchSharpness=p.sharpness;context.ensurePlayerDynamics(p);assert.equal(p.sharpness,matchSharpness,'Save normalization must preserve fractional sharpness.');
assert.equal(p.seasonStats.appearances,1);assert.equal(p.seasonStats.minutesPlayed,90);
assert.ok(p.condition<condition);assert.ok(p.fatigue>fatigue);assert.ok(p.morale>initial.morale);assert.ok(p.ca<=p.pa);
const matchFatigue=p.fatigue;assert.equal(context.recoverPlayerDynamics(p,'2026-07-04'),false);assert.equal(p.fatigue,matchFatigue);
assert.equal(context.recoverPlayerDynamics(p,'2026-07-05'),true);assert.ok(p.condition>condition-25);assert.ok(p.fatigue<matchFatigue);
const rested=p.fatigue;assert.equal(context.recoverPlayerDynamics(p,'2026-07-05'),false);assert.equal(p.fatigue,rested);

const inactive={id:'sharpness-decay',age:24,sharpness:70,lastTrainingDate:'2026-07-01',attributes:{}};
context.ensurePlayerDynamics(inactive);
assert.equal(context.recoverPlayerDynamics(inactive,'2026-07-08'),true,'An inactive player must enter daily recovery after a long gap.');
assert.equal(inactive.sharpness,69.75,'Sharpness must decay by 0.25 after more than six inactive days.');
context.ensurePlayerDynamics(inactive);
assert.equal(inactive.sharpness,69.75,'Save normalization must retain the fractional sharpness decay.');

// High-intensity weekday training must create load; the same date must not also recover it.
context.TRAINING_DEFAULT_PLAN=['physical','technical','tactical','attacking','recovery'];
context.TRAINING_DAYS=['Понедельник','Вторник','Среда','Четверг','Пятница'];
context.TRAINING_FOCUSES={
  physical:{keys:['pace','stamina','strength','workRate']},
  technical:{keys:['passing','dribbling','firstTouch','technique']},
  tactical:{keys:['vision','decisions','positioning','passing']},
  attacking:{keys:['finishing','composure','vision','decisions']},
  recovery:{keys:['stamina','composure','workRate','positioning']}
};
context.ensureTrainingState=()=>{};
context.hasManagedFixtureOnDate=()=>false;
context.trainingWeekStart=()=> '2026-07-06';
context.trainingFocusLabel=(focus)=>focus;
context.worldNewsAdd=()=>{};
const trainee={id:'high-load',age:20,clubId:'managed',primaryPosition:'CM',group:'MF',ca:80,pa:100,
  condition:90,fatigue:10,sharpness:70,morale:70,attributes:{pace:12,stamina:13,strength:12,workRate:13}};
context.state={date:'2026-07-06',managedClubId:'managed',players:[trainee],calendarNotes:[],training:{
  weekPlan:['physical','technical','tactical','attacking','recovery'],intensity:'high',individualPlans:{},
  weekKey:'2026-07-06',lastSessionDate:'',totalSessions:0,totalImprovements:0,weeklyImprovements:0,log:[]
}};
context.processTraining('2026-07-06');
const afterHighTraining={condition:trainee.condition,fatigue:trainee.fatigue};
assert.ok(afterHighTraining.condition<90,'High-intensity training must reduce condition');
assert.ok(afterHighTraining.fatigue>10,'High-intensity training must add fatigue');
assert.equal(context.processPlayerRecovery('2026-07-06'),0,'Training day must not be recovered immediately');
assert.deepEqual({condition:trainee.condition,fatigue:trainee.fatigue},afterHighTraining,'Training load must remain until a rest day');
assert.equal(context.processPlayerRecovery('2026-07-07'),1,'The next idle day must recover the player');
assert.ok(trainee.condition>afterHighTraining.condition,'Rest must restore condition');
assert.ok(trainee.fatigue<afterHighTraining.fatigue,'Rest must reduce fatigue');

// An individual recovery programme restores condition and reduces fatigue during that session.
const recoveryPlayer={id:'recovery-plan',age:22,clubId:'managed',primaryPosition:'CM',group:'MF',ca:80,pa:100,
  condition:60,fatigue:30,sharpness:70,morale:70,attributes:{stamina:12,composure:12,workRate:12,positioning:12}};
context.state={date:'2026-07-08',managedClubId:'managed',players:[recoveryPlayer],calendarNotes:[],training:{
  weekPlan:['physical','technical','tactical','attacking','recovery'],intensity:'high',individualPlans:{'recovery-plan':'recovery'},
  weekKey:'2026-07-06',lastSessionDate:'',totalSessions:0,totalImprovements:0,weeklyImprovements:0,log:[]
}};
const sharpnessBeforeRecoverySession=recoveryPlayer.sharpness;
context.processTraining('2026-07-08');
assert.equal(recoveryPlayer.sharpness,sharpnessBeforeRecoverySession+0.25,'Recovery focus must add 0.25 sharpness.');
assert.ok(recoveryPlayer.condition>60,'Recovery focus must restore condition');
assert.ok(recoveryPlayer.fatigue<30,'Recovery focus must reduce fatigue');
assert.equal(context.processPlayerRecovery('2026-07-08'),0,'Recovery must not be applied twice on its training day');

const cap={id:'cap',age:19,primaryPosition:'ST',group:'FW',ca:99,pa:100,matchXP:.99,attributes:{finishing:19,composure:19,offTheBall:19,decisions:19}};
context.ensurePlayerDynamics(cap);context.applyPlayerMatchProgress(cap,{minutesPlayed:90,rating:9.2,goals:2,shotsOnTarget:4},1,'2026-07-04','fixture-cap');
assert.ok(cap.ca<=cap.pa,'CA cannot exceed PA');
assert.ok(cap.marketValue>0,'Player market value must refresh when match development raises CA.');
assert.ok(app.includes('function refreshPlayerMarketValue(player)'),'Central market value refresh helper must exist.');
assert.ok(app.includes('refreshPlayerMarketValue(p)'),'World development must refresh player market value.');
const managed={id:'managed-player',age:21,clubId:'managed',primaryPosition:'CM',group:'MF',ca:80,pa:100,attributes:{passing:14,vision:13,firstTouch:12,decisions:12}};
context.state={date:'2026-07-04',managedClubId:'managed',players:[managed],dynamics:{}};
const snap={score:{home:2,away:1},playerStats:[{playerId:'managed-player',side:'home',minutesPlayed:25,rating:7.8,assists:1,completedPasses:18}]};
const meta={fixtureId:'fixture-002',date:'2026-07-04',managedGoals:2,opponentGoals:1};
const first=context.recordMatchPerformance(snap,meta);assert.equal(first.processed,true);assert.equal(first.players,1);
assert.equal(managed.seasonStats.minutesPlayed,25);
assert.equal(context.recordMatchPerformance(snap,meta).duplicate,true);
assert.equal(managed.seasonStats.appearances,1,'A fixture cannot award development twice');
const recoveryCalls = app.match(/processPlayerRecovery\\(old\\);/g) || [];
assert.equal(recoveryCalls.length,3,'Single-day, synchronous batch and asynchronous batch paths must process recovery');
const asyncAdvanceStart = app.indexOf('function advanceToDateAsync(');
const asyncAdvanceEnd = app.indexOf('\\nfunction processDay()', asyncAdvanceStart);
assert.ok(asyncAdvanceStart >= 0 && asyncAdvanceEnd > asyncAdvanceStart,
  'Asynchronous calendar advancement must be present for matchday jumps');
assert.ok(app.slice(asyncAdvanceStart,asyncAdvanceEnd).includes('processPlayerRecovery(old);'),
  'Asynchronous matchday advancement must recover players on every simulated day');
assert.ok(prepare.includes('api.recordMatchPerformance(snapshot'));assert.ok(prepare.includes('tfCareerMatchReadiness(player)'));
assert.ok(engine.includes('playerId: tpl.playerId || null'));assert.ok(engine.includes('minutesPlayed:minutesPlayed'));
assert.ok(engine.includes('tfGetElapsedMatchMinute(this)'),'Substitution and snapshot minutes must use elapsed match time.');
const minuteContext=vm.createContext({clamp:(n,min,max)=>Math.max(min,Math.min(max,n))});
minuteContext.tfGetElapsedMatchMinute=vm.runInContext('('+extractFunction(engine,'tfGetElapsedMatchMinute')+')',minuteContext);
assert.equal(minuteContext.tfGetElapsedMatchMinute({matchSeconds:0,getMinute:()=>1}),0,'Kickoff is zero elapsed minutes.');
assert.equal(minuteContext.tfGetElapsedMatchMinute({matchSeconds:3600,getMinute:()=>61}),60,'Displayed 61st minute is 60 minutes played.');
assert.equal(minuteContext.tfGetElapsedMatchMinute({matchSeconds:2700,getMinute:()=>45}),45,'Halftime is exactly 45 minutes.');
assert.equal(minuteContext.tfGetElapsedMatchMinute({getMinute:()=>61}),60,'Fallback minute display must be converted to elapsed time.');
assert.ok(app.includes('ensurePlayerDynamics(youth)'),'New season youth must be ready for profiles and matches immediately.');
assert.ok(profile.includes('playerDynamicsMarkup(player)'));assert.ok(css.includes('.tf-player-dynamics-grid'));
console.log('PLAYER DYNAMICS TESTS PASSED.');
