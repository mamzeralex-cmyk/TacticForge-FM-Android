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
 PLAYER_ATTRIBUTE_KEYS:['crossing','dribbling','finishing','firstTouch','longShots','heading','marking','tackling','passing','technique','freeKicks','corners','aggression','anticipation','decisions','bravery','composure','concentration','positioning','offTheBall','vision','workRate','leadership','teamwork','acceleration','pace','agility','balance','jumping','strength','stamina','naturalFitness']
});
function install(name){vm.runInContext(extractFunction(app,name)+'\nthis.'+name+'='+name+';',context,{timeout:1000});}
install('ensurePlayerDynamics');install('recoverPlayerDynamics');install('applyPlayerMatchProgress');install('recordMatchPerformance');
const p={id:'test-player',age:20,clubId:'managed',primaryPosition:'ST',group:'FW',ca:80,pa:100,attributes:{finishing:14,composure:13,offTheBall:12,decisions:12}};
context.ensurePlayerDynamics(p);const initial={condition:p.condition,sharpness:p.sharpness,morale:p.morale};
for(const key of ['condition','sharpness','morale','fatigue'])assert.ok(p[key]>=0&&p[key]<=100,key+' range');
context.ensurePlayerDynamics(p);assert.deepEqual({condition:p.condition,sharpness:p.sharpness,morale:p.morale},initial,'Existing saves must not reroll state');
const condition=p.condition,fatigue=p.fatigue;
assert.equal(context.applyPlayerMatchProgress(p,{minutesPlayed:90,rating:8.1,goals:1,shotsOnTarget:3},1,'2026-07-04','fixture-001'),true);
assert.equal(p.seasonStats.appearances,1);assert.equal(p.seasonStats.minutesPlayed,90);
assert.ok(p.condition<condition);assert.ok(p.fatigue>fatigue);assert.ok(p.morale>initial.morale);assert.ok(p.ca<=p.pa);
const matchFatigue=p.fatigue;assert.equal(context.recoverPlayerDynamics(p,'2026-07-04'),false);assert.equal(p.fatigue,matchFatigue);
assert.equal(context.recoverPlayerDynamics(p,'2026-07-05'),true);assert.ok(p.condition>condition-25);assert.ok(p.fatigue<matchFatigue);
const rested=p.fatigue;assert.equal(context.recoverPlayerDynamics(p,'2026-07-05'),false);assert.equal(p.fatigue,rested);
const cap={id:'cap',age:19,primaryPosition:'ST',group:'FW',ca:99,pa:100,matchXP:.99,attributes:{finishing:19,composure:19,offTheBall:19,decisions:19}};
context.ensurePlayerDynamics(cap);context.applyPlayerMatchProgress(cap,{minutesPlayed:90,rating:9.2,goals:2,shotsOnTarget:4},1,'2026-07-04','fixture-cap');
assert.ok(cap.ca<=cap.pa,'CA cannot exceed PA');
const managed={id:'managed-player',age:21,clubId:'managed',primaryPosition:'CM',group:'MF',ca:80,pa:100,attributes:{passing:14,vision:13,firstTouch:12,decisions:12}};
context.state={date:'2026-07-04',managedClubId:'managed',players:[managed],dynamics:{}};
const snap={score:{home:2,away:1},playerStats:[{playerId:'managed-player',side:'home',minutesPlayed:25,rating:7.8,assists:1,completedPasses:18}]};
const meta={fixtureId:'fixture-002',date:'2026-07-04',managedGoals:2,opponentGoals:1};
const first=context.recordMatchPerformance(snap,meta);assert.equal(first.processed,true);assert.equal(first.players,1);
assert.equal(managed.seasonStats.minutesPlayed,25);
assert.equal(context.recordMatchPerformance(snap,meta).duplicate,true);
assert.equal(managed.seasonStats.appearances,1,'A fixture cannot award development twice');
assert.equal(app.split('processPlayerRecovery(old);').length-1,2,'Both calendar paths process recovery');
assert.ok(prepare.includes('api.recordMatchPerformance(snapshot'));assert.ok(prepare.includes('tfCareerMatchReadiness(player)'));
assert.ok(engine.includes('playerId: tpl.playerId || null'));assert.ok(engine.includes('minutesPlayed:minutesPlayed'));
assert.ok(profile.includes('playerDynamicsMarkup(player)'));assert.ok(css.includes('.tf-player-dynamics-grid'));
console.log('PLAYER DYNAMICS TESTS PASSED.');
