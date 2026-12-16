'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const appPath=process.argv[2],worldPath=process.argv[3];
if(!appPath||!worldPath)throw new Error('Expected app.js and world.json paths.');
const source=fs.readFileSync(appPath,'utf8');
const world=JSON.parse(fs.readFileSync(worldPath,'utf8'));
function extractFunction(name){
 const hit=new RegExp('\\bfunction\\s+'+name+'\\s*\\(').exec(source);
 assert(hit,'Missing production function '+name);
 const open=source.indexOf('{',hit.index+hit[0].length);
 let depth=0,quote=null,escaped=false,line=false,block=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i],next=source[i+1];
  if(line){if(ch.charCodeAt(0)===10)line=false;continue}
  if(block){if(ch==='*'&&next==='/'){block=false;i++}continue}
  if(quote){if(escaped){escaped=false;continue}if(ch.charCodeAt(0)===92){escaped=true;continue}if(ch===quote)quote=null;continue}
  if(ch==='/'&&next==='/'){line=true;i++;continue}
  if(ch==='/'&&next==='*'){block=true;i++;continue}
  if(ch==="'"||ch==='"'||ch==='`'){quote=ch;continue}
  if(ch==='{')depth++;
  if(ch==='}'&&--depth===0)return source.slice(hit.index,i+1);
 }
 throw new Error('Unclosed production function '+name);
}
const definitionsStart=source.indexOf('const NATIONAL_CUP_CATALOG=');
const definitionsEnd=source.indexOf('const rand=',definitionsStart);
assert(definitionsStart>=0&&definitionsEnd>definitionsStart,'Competition definitions are missing or out of order.');
const definitions=source.slice(definitionsStart,definitionsEnd);
const declarations=['nationalCupRoundName','nationalCupRoundDate','makeNationalCupRound','ensureNationalCupState','finalizeNationalCupFixture','awardTrophy','advanceNationalCupProgression']
 .map(extractFunction).join(String.fromCharCode(10));
const clubs=world.clubs.map(c=>({...c}));
const clubById=new Map(clubs.map(c=>[c.id,c]));
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function addDays(date,n){return new Date(new Date(date+'T12:00:00Z').getTime()+n*86400000).toISOString().slice(0,10)}
const state={
 date:'2026-07-01',seasonYear:2026,managedClubId:'eng-pl-02',
 schedule:Object.fromEntries(world.leagues.map(l=>[l.id,[]])),
 standings:Object.fromEntries(world.leagues.map(l=>[l.id,Object.fromEntries(clubs.filter(c=>c.leagueId===l.id).map(c=>[c.id,{played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}]))])),
 trophyCabinet:[],cups:[],competitionSeason:0
};
const context={W:world,state,clubById,hash,addDays,worldNewsAdd:()=>true,String,Number,Math,Date,Array,Object,Map,RegExp,JSON};
vm.createContext(context);
vm.runInContext(definitions+String.fromCharCode(10)+declarations,context);
assert.equal(vm.runInContext('ensureNationalCupState(state)',context),true);
assert.equal(state.cups.length,5,'All five represented national associations need one original cup.');
for(const cup of state.cups){
 assert(cup.teams.length>=18,'Each cup includes all clubs in its represented association: '+cup.id);
 assert.equal(cup.rounds.length,1,'Each new competition starts with one round.');
 assert(state.schedule[cup.id].length>0,'Cup fixtures must share the unified game schedule.');
 assert(state.schedule[cup.id].every(m=>m.competitionType==='domestic-cup'&&m.competitionId===cup.id));
 const expectedFirstRound=context.nationalCupRoundDate(cup,0,'2026-07-01');
 assert.equal(cup.rounds[0].date,expectedFirstRound,'Each national cup must use its country-specific first-round date.');
 const round=cup.rounds[0],entrants=new Set(round.entrants),used=new Set();
 for(const match of state.schedule[cup.id]){
  assert(entrants.has(match.homeId)&&entrants.has(match.awayId));
  assert(!used.has(match.homeId)&&!used.has(match.awayId),'A club appears twice in round one.');
  used.add(match.homeId);used.add(match.awayId);
 }
 for(const bye of round.byeIds)assert(!used.has(bye),'A bye team cannot also have a fixture.');
 assert.equal(used.size+round.byeIds.length,cup.teams.length,'Every entrant must have exactly one first-round path.');
}
assert.equal(state.cups.find(c=>c.id==='cup-eng').teams.length,44,'English cup includes both represented divisions.');
const cupSummary=state.cups.map(c=>({id:c.id,teams:c.teams.length,firstRoundFixtures:state.schedule[c.id].length}));
 // Drive every generated cup through to its final and verify progression, winners and honours.
 for(const cup of state.cups){
  let guard=0;
  while(!cup.championId&&guard<10){
   guard++;
   const round=cup.rounds[cup.roundIndex];
   assert(round,'Cup must always have a current round until its final.');
   const matches=state.schedule[cup.id].filter(match=>round.matchIds.includes(match.id));
   assert(matches.length>0,'Every round must contain a fixture.');
   matches.forEach(function(match,index){
    match.played=true;
    if(round.name==='Финал'){match.homeGoals=1;match.awayGoals=1;}
    else{match.homeGoals=index%2?0:2;match.awayGoals=index%2?1:0;}
   });
   vm.runInContext('advanceNationalCupProgression()',context);
  }
  assert(cup.championId,'Every national cup must produce a champion.');
 }
 assert.equal(state.trophyCabinet.length,5,'All five cup winners must be written to the honours archive.');
 assert(state.cups.every(cup=>cup.rounds[cup.roundIndex].completed),'Every final round must be marked complete.');

// Save migration adds competitions but leaves every existing league schedule intact.
const oldLeagueFixture={id:'legacy-league-fixture',homeId:'eng-pl-02',awayId:'eng-pl-01',date:'2026-11-03',played:false};
const legacyState={date:'2026-11-02',seasonYear:2026,schedule:{'eng-pl':[oldLeagueFixture]},trophyCabinet:null,cups:null,competitionSeason:0};
context.state=legacyState;
vm.runInContext('ensureNationalCupState(state)',context);
assert.equal(legacyState.schedule['eng-pl'][0],oldLeagueFixture,'Migration must preserve existing fixture objects.');
assert.equal(legacyState.cups.length,5,'Old saves receive the five cups.');
// A drawn final gets a deterministic penalty winner and the trophy is archived.
const finalCup={id:'test-cup',name:'Test National Cup',seasonYear:2026,trophy:'TacticForge Test Cup Trophy',
 rounds:[{index:0,name:'Финал',byeIds:[],matchIds:['test-final'],completed:false}],roundIndex:0,championId:null,championshipAwarded:false};
const final={id:'test-final',competitionId:'test-cup',competitionType:'domestic-cup',homeId:'eng-pl-02',awayId:'eng-pl-01',played:true,homeGoals:1,awayGoals:1,winnerId:null};
legacyState.cups=[finalCup];legacyState.schedule['test-cup']=[final];legacyState.trophyCabinet=[];
vm.runInContext('advanceNationalCupProgression()',context);
assert(final.winnerId===final.homeId||final.winnerId===final.awayId);
assert.equal(final.decidedBy,'penalties');
assert.notEqual(final.penalties.home,final.penalties.away);
assert.equal(finalCup.championId,final.winnerId,'Final winner must be advanced as cup champion.');
assert.equal(legacyState.trophyCabinet.length,1,'The champion must be added to the trophy cabinet.');
assert.equal(legacyState.trophyCabinet[0].trophy,'TacticForge Test Cup Trophy');
assert(world.leagues.every(l=>!['Premier League','La Liga','Bundesliga','Serie A','Ligue 1','Championship'].includes(l.name)));
assert(world.clubs.every(c=>c.continentalOnly===true?(c.leagueId==='uefa-pool'&&c.league==='Континентальные турниры'):world.leagues.some(l=>l.id===c.leagueId&&l.name===c.league)));
console.log('DOMESTIC CUP TESTS PASSED',JSON.stringify({
 cups:cupSummary,
 legacyMigration:'preserves existing league fixtures',
 knockoutDraw:'penalties + trophy awarded',
 worldLabels:'original descriptive names'
}));
