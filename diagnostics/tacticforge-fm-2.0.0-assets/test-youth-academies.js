'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const [modulePath,worldPath]=process.argv.slice(2);
if(!modulePath||!worldPath)throw new Error('Expected academy module and world database paths.');
const moduleSource=fs.readFileSync(modulePath,'utf8');
const world=JSON.parse(fs.readFileSync(worldPath,'utf8'));
const state={
 schema:2,date:'2026-07-01',seasonYear:2026,managedClubId:world.clubs[0].id,cash:50000000,
 players:[],academies:{},finance:{transactions:[]},
 transferAI:{clubFinances:{},clubBudgets:{}}
};
const game={get state(){return state;},getWorld:()=>world,save:()=>true,openPlayerProfile:()=>true};
const context={window:{TFGame:game},document:{getElementById:()=>null,querySelectorAll:()=>[]},console,Date,Math,Map,Set};
vm.createContext(context);
vm.runInContext(moduleSource,context,{timeout:5000});
const academy=context.window.TFAcademy;
assert(academy,'Academy module must register a public game API.');
assert.equal(Object.keys(state.academies).length,world.clubs.length,'All world clubs must receive an academy.');
assert.equal(world.clubs.length,137,'World academy coverage must match the game database.');
assert.equal(state.players.length,world.clubs.length*12,'Every club must begin with twelve academy prospects.');
assert.equal(new Set(state.players.map(p=>p.id)).size,state.players.length,'Academy player IDs must be unique.');
for(const club of world.clubs){
 const record=state.academies[club.id];
 assert(record,'Missing academy for '+club.name);
 assert(record.level>=1&&record.level<=5,'Invalid academy quality for '+club.name);
 assert(record.facilityQuality>=1&&record.facilityQuality<=20,'Invalid facilities for '+club.name);
 for(const band of ['u15','u17','u19','u21']){
  const prospects=academy.getPlayers(club.id,band);
  assert.equal(prospects.length,3,'Every club must have three initial '+band+' prospects: '+club.name);
  for(const player of prospects){
   assert.equal(player.academyClubId,club.id);
   assert.equal(player.isAcademyPlayer,true);
   assert(player.age>=14&&player.age<=21);
   assert(Number.isInteger(player.ca)&&player.ca>=1&&player.ca<=player.pa&&player.pa<=195);
   assert(Object.values(player.attributes).every(v=>Number.isInteger(v)&&v>=0&&v<=20));
  }
 }
 assert(record.annualBudget>0,'Every academy must have an annual operating budget.');
}
const firstCount=state.players.length;
academy.ensure();
academy.ensure();
assert.equal(state.players.length,firstCount,'Repeated migration must not duplicate academy prospects.');
const managed=world.clubs[0],managedAcademy=state.academies[managed.id];
const youth=academy.getPlayers(managed.id,'u17')[0];
youth.ca=50;youth.pa=70;youth.academyXP=.99;
Object.keys(youth.attributes).forEach(key=>{youth.attributes[key]=8;});
const beforeCa=youth.ca;
const weekly=academy.processWeekly('2026-07-06');
assert(weekly.participants>0,'Monday academy development must process prospects.');
assert.equal(academy.processWeekly('2026-07-06').participants,0,'A club academy must not train twice on the same Monday.');
assert(youth.ca>=beforeCa&&youth.ca<=youth.pa,'Academy development must respect player potential.');
const cost1=academy.monthlyCost(managed.id,'2026-07');
const cost2=academy.monthlyCost(managed.id,'2026-07');
assert(cost1>0,'Academy must incur monthly operating costs.');
assert.equal(cost2,0,'Academy costs must not be charged twice in one month.');
const promoteTarget=academy.getPlayers(managed.id,'u17')[0];
assert(academy.promote(promoteTarget.id),'A managed club must be able to promote an eligible youth player.');
assert.equal(promoteTarget.isAcademyPlayer,false,'Promoted player must leave the academy squad.');
assert.equal(promoteTarget.academyStatus,'first-team');
for(let i=0;i<29;i++)state.players.push({id:'senior-cap-'+i,clubId:managed.id,retired:false,isAcademyPlayer:false});
const blockedPromotion=academy.getPlayers(managed.id,'u17')[0];
assert.equal(academy.promote(blockedPromotion.id),false,'Academy promotion must respect the 30-player senior squad limit.');
const aging=academy.getPlayers(managed.id,'u21')[0];
aging.age=22;
const newPlayers=academy.onSeasonRollover(2027);
assert.equal(aging.isAcademyPlayer,false,'Players over U21 must graduate from the academy.');
assert(newPlayers>=world.clubs.length*3,'Every club must receive a new youth intake at season rollover.');
assert.equal(managedAcademy.lastIntakeSeason,2027,'Academy intake season must be persisted.');
const afterRollover=state.players.length;
assert.equal(academy.onSeasonRollover(2027),0,'The same season intake must not be repeated.');
assert.equal(state.players.length,afterRollover,'Repeated season rollover must not duplicate prospects.');
console.log('WORLD YOUTH ACADEMY TEST PASSED: 137 club academies, four age groups, unique intake, player development, monthly costs, promotion and annual intake.');
