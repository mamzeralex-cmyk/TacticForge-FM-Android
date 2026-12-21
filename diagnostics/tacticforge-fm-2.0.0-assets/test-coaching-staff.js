'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const [modulePath,worldPath]=process.argv.slice(2);
if(!modulePath||!worldPath)throw new Error('Expected staff module and world database paths.');
const source=fs.readFileSync(modulePath,'utf8');
const world=JSON.parse(fs.readFileSync(worldPath,'utf8'));
const state={schema:2,date:'2026-07-01',seasonYear:2026,managedClubId:world.clubs[0].id,players:[],managers:{},cash:50000000,standings:{},transferAI:{clubFinances:{},clubBudgets:{}},finance:{transactions:[]}};
for(const club of world.clubs){state.transferAI.clubFinances[club.id]={annualRevenue:85000000+(Number(club.reputation)||50)*1000000};const leagueId=String(club.leagueId||'test-league');if(!state.standings[leagueId])state.standings[leagueId]={};state.standings[leagueId][club.id]={played:10,pts:27};}
const game={get state(){return state;},getWorld:()=>world,save:()=>true};
const window={TFGame:game,document:{getElementById:()=>null,querySelectorAll:()=>[]},confirm:()=>true,alert:()=>{}};
const context=vm.createContext({window,Date,Math,Map,Set,console});
vm.runInContext(source,context,{timeout:15000});
const staff=window.TFStaff;
assert(staff,'Staff module must register a public API.');
assert.equal(world.clubs.length,137,'World staff coverage must match the game database.');
assert.equal(staff.roles.length,12,'Every club must have first-team and academy coaching roles.');
assert.equal(state.staff.members.length,world.clubs.length*12,'Every club must start with twelve staff members.');
assert.equal(state.staff.freeAgents.length,96,'Every coaching role must have a free-agent pool.');
assert.equal(new Set(state.staff.members.map(c=>c.id)).size,state.staff.members.length,'Staff IDs must be unique.');
assert.equal(new Set(state.staff.freeAgents.map(c=>c.id)).size,state.staff.freeAgents.length,'Free-agent IDs must be unique.');
for(const club of world.clubs){
 const members=staff.getMembers(club.id);
 assert.equal(members.length,12,'Missing staff member for '+club.name);
 assert.equal(new Set(members.map(c=>c.role)).size,12,'Duplicate role for '+club.name);
 assert(members.every(c=>c.status==='employed'&&c.contractUntil&&c.weeklyWage>0),'Invalid employment terms for '+club.name);
}
const managed=world.clubs[0],initial=staff.getMembers(managed.id),free=staff.getFreeAgents('assistant')[0];
assert(free,'A free assistant coach must be available.');
assert(Object.keys(free.potential||{}).length===12,'All coaches need a per-skill potential profile.');
assert(staff.visibleSkillKeys(free).length===new Set(staff.visibleSkillKeys(free)).size,'Displayed coaching attributes must never repeat.');
assert(staff.getMembers(managed.id).every(c=>c.yearsInRole>0&&c.yearsInRole<=c.experience),'Existing club staff must inherit a realistic previous role tenure.');
const legacyCoach=staff.getMembers(managed.id).find(c=>c.role==='assistant');
legacyCoach.roleTenureMigrated=false;legacyCoach.roleSince=legacyCoach.contractFrom;legacyCoach.yearsInRole=0;
state.staff.roleHistoryVersion=0;staff.ensure();
assert(legacyCoach.yearsInRole>0&&legacyCoach.yearsInRole<=legacyCoach.experience,'Legacy coach role history must migrate from prior career experience.');
assert(staff.visibleSkillKeys(legacyCoach).length===new Set(staff.visibleSkillKeys(legacyCoach)).size,'Assistant must not display coaching ability twice.');
assert(Number.isFinite(free.birthDate&&Date.parse(free.birthDate)),'A coach needs a stable birth date for aging.');
assert(Number.isFinite(Number(free.professionalism))&&Number.isFinite(Number(free.adaptability)),'Dynamic personality attributes must be initialized.');
assert.equal(staff.hire(free.id,managed.id,2,false),false,'A filled position must not be overwritten without explicit replacement.');
const oldAssistant=initial.find(c=>c.role==='assistant');
assert(staff.hire(free.id,managed.id,2,true),'A free coach must be signable as a replacement.');
assert(!state.staff.members.some(c=>c.id===oldAssistant.id),'The replaced coach must leave the club.');
assert(state.staff.freeAgents.some(c=>c.id===oldAssistant.id),'The replaced coach must return to the free-agent pool.');
assert.equal(staff.getMembers(managed.id).length,12,'Replacing a coach must keep the staff headcount stable.');
const newAssistant=staff.getMembers(managed.id).find(c=>c.role==='assistant');
assert.equal(newAssistant.id,free.id,'The selected candidate must join the managed club.');
staff.ensure();assert(!state.staff.freeAgents.some(c=>c.id===free.id),'Hiring must not recreate the same coach as a free agent.');
assert(newAssistant.contractUntil>'2027-01-01','The new contract must have a future end date.');
assert.equal(newAssistant.yearsInRole,0,'A newly appointed coach must start with zero years in the new role.');
assert.equal(newAssistant.roleTenureMigrated,true,'New appointments must be protected from legacy role-tenure migration.');
staff.ensure();assert.equal(newAssistant.yearsInRole,0,'A newly appointed coach must retain zero role tenure after migration.');
assert(staff.weeklyPayroll(managed.id)>0&&staff.monthlyPayroll(managed.id)>0,'Coach wages must be included in the payroll model.');
assert(staff.trainingModifier(managed.id,'attacking')>=.9&&staff.trainingModifier(managed.id,'attacking')<=1.1,'First-team coaches must affect training in a bounded range.');
assert(staff.academyTrainingModifier(managed.id,17)>=.9&&staff.academyTrainingModifier(managed.id,17)<=1.1,'Age-group coaches must affect youth development in a bounded range.');
assert(staff.fire(newAssistant.id),'A managed club must be able to release a coach.');
assert(!staff.getMembers(managed.id).some(c=>c.role==='assistant'),'Firing a coach must create a vacancy.');
assert(staff.getFreeAgents('assistant').some(c=>c.id===newAssistant.id),'A released coach must be available on the free market.');
const replacement=staff.getFreeAgents('assistant')[0];
assert(staff.hire(replacement.id,managed.id,1,false),'A vacant position must accept a suitable free agent.');
const expiring=staff.getMembers(managed.id).find(c=>c.role==='fitness');
expiring.contractUntil='2026-06-30';
const expired=staff.processDay('2026-07-02');
assert(expired.expired>=1,'Expired staff contracts must release their holders.');
assert(!staff.getMembers(managed.id).some(c=>c.id===expiring.id),'An expired contract must leave the squad.');
assert(state.staff.history.some(item=>item.type==='hired'),'Hiring must be recorded in the staff history.');
assert(state.staff.history.some(item=>item.type==='fired'),'Dismissals must be recorded in the staff history.');
assert(state.staff.history.some(item=>item.type==='expired'),'Contract expiry must be recorded in the staff history.');
const count=state.staff.members.length,freeCount=state.staff.freeAgents.length;
staff.ensure();staff.ensure();
assert.equal(state.staff.members.length,count,'Repeated migration must not duplicate existing staff.');
assert(!staff.getMembers(managed.id).some(c=>c.role==='fitness'),'An intentional vacancy must remain vacant after migration.');
assert.equal(state.staff.freeAgents.length,freeCount,'Repeated migration must not duplicate free agents.');

// AI clubs automatically replace an expired contract within their payroll limit.
const aiContractClub=world.clubs.find(c=>String(c.id)!==String(managed.id));
const aiContractCoach=staff.getMembers(aiContractClub.id).find(c=>c.role==='assistant');
aiContractCoach.contractUntil='2026-07-01';state.date='2026-07-03';
const aiContractResult=staff.processDay('2026-07-03');
assert(aiContractResult.replaced>=1,'AI clubs must automatically recruit after contract expiry when a suitable candidate exists.');
assert.equal(staff.getMembers(aiContractClub.id).length,12,'AI contract replacement must preserve full staff coverage.');
assert(!staff.getMembers(aiContractClub.id).some(c=>c.id===aiContractCoach.id),'An expired AI coach must leave active employment.');

// Skills, potential, and morale progress across an entire game season.
const tracked=staff.getMembers(managed.id);
const before=tracked.map(c=>({id:c.id,attributes:{...c.attributes},morale:c.morale}));
for(let d=new Date('2026-07-06T12:00:00Z');d<=new Date('2027-06-28T12:00:00Z');d.setUTCDate(d.getUTCDate()+7)){
 const date=d.toISOString().slice(0,10);state.date=date;staff.processDay(date);
}
const after=staff.getMembers(managed.id);
assert(after.some(c=>{const old=before.find(x=>x.id===c.id);return old&&Object.keys(old.attributes).some(k=>Number(c.attributes[k])>Number(old.attributes[k]));}),'Coaches must improve relevant attributes over a simulated season.');
assert(after.every(c=>Object.keys(c.potential).every(k=>k==='motivation'||c.attributes[k]<=c.potential[k])),'Skill development must never exceed individual potential.');
assert(after.every(c=>c.attributes.motivation===Math.round(c.morale)),'Displayed motivation must stay in sync with dynamic morale.');
assert(state.staff.history.some(item=>item.type==='development'),'Managed-coach development must be recorded in career history.');
const repeatBefore=JSON.stringify(after.map(c=>({id:c.id,attributes:c.attributes,morale:c.morale,rep:c.reputation})));
staff.processDay('2027-06-28');
assert.equal(JSON.stringify(staff.getMembers(managed.id).map(c=>({id:c.id,attributes:c.attributes,morale:c.morale,rep:c.reputation}))),repeatBefore,'Processing the same game date twice must not progress staff twice.');

// Aging lowers fitness and its potential permanently; AI retirement creates a vacancy and recruits a successor.
const retiree=staff.getFreeAgents('goalkeeper')[0];
retiree.birthDate='1964-07-05';retiree.age=62;retiree.retirementAge=63;
const oldFitness=Number(retiree.attributes.fitness)||25,oldPotential=Number(retiree.potential.fitness)||oldFitness;
const aiRetiree=staff.getMembers(aiContractClub.id).find(c=>c.role==='fitness');
aiRetiree.birthDate='1964-07-05';aiRetiree.age=62;aiRetiree.retirementAge=63;
const aiOldFitness=Number(aiRetiree.attributes.fitness)||25,aiOldPotential=Number(aiRetiree.potential.fitness)||aiOldFitness;
state.date='2027-06-28';
const retirement=staff.processDay('2027-07-05');
assert(retirement.retired>=2,'Coaches reaching retirement age must leave active employment/market.');
assert(state.staff.retired.some(c=>c.id===retiree.id)&&!state.staff.freeAgents.some(c=>c.id===retiree.id),'Retired free agents must be archived, not returned to the market.');
assert(Number(retiree.attributes.fitness)<=oldFitness-1&&Number(retiree.potential.fitness)<=oldPotential-1,'Age-sensitive coaching attributes and their potential must decline permanently.');
assert(state.staff.retired.some(c=>c.id===aiRetiree.id)&&!staff.getMembers(aiContractClub.id).some(c=>c.id===aiRetiree.id),'An AI retiree must leave active employment.');
assert.equal(staff.getMembers(aiContractClub.id).length,12,'AI clubs must automatically recruit a replacement after retirement.');
assert(Number(aiRetiree.attributes.fitness)<=aiOldFitness-1&&Number(aiRetiree.potential.fitness)<=aiOldPotential-1,'AI coaches must retain permanent age-related decline.');
assert(state.staff.history.some(item=>item.type==='retired'),'Retirement must be recorded in staff history.');

// Poor league results gradually reduce the staff morale.
const moraleCoach=staff.getMembers(managed.id).find(c=>c.role==='attacking');
assert(moraleCoach,'A current attacking coach must remain available for the poor-results morale test.');
const moraleBefore=Number(moraleCoach.morale);
const managedLeague=String(managed.leagueId||'test-league');
state.standings[managedLeague][managed.id]={played:24,pts:6};
assert.equal(staff.performanceSignal(managed.id),-1,'Poor points return must create a negative performance signal.');
for(let d=new Date('2027-07-12T12:00:00Z');d<=new Date('2027-09-06T12:00:00Z');d.setUTCDate(d.getUTCDate()+7)){
 const date=d.toISOString().slice(0,10);state.date=date;staff.processDay(date);
}
assert(Number(moraleCoach.morale)<moraleBefore,'Poor team performance must reduce staff morale over time.');
assert(state.staff.freeAgents.filter(c=>c.status==='free').length>=96,'The worldwide free-agent market must replenish after hiring, dismissal, and retirement.');
const careerIds=state.staff.members.concat(state.staff.freeAgents,state.staff.retired).map(c=>c.id);
assert.equal(new Set(careerIds).size,careerIds.length,'Coach IDs must remain unique across active, free-agent, and retired states.');

console.log('WORLD COACHING STAFF TEST PASSED: 137 clubs, 12 roles per club, 96 free agents, contracts, replacement, dismissal, payroll and development effects.');
