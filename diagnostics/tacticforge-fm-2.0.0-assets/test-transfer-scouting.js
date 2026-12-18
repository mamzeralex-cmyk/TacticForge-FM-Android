'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const [appPath]=process.argv.slice(2);
const app=fs.readFileSync(appPath,'utf8');
function extractFunction(source,name){
 const start=source.indexOf('function '+name+'(');assert(start>=0,'Missing '+name);
 const open=source.indexOf('{',start);let depth=0,quote='',escaped=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i];
  if(quote){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch===quote)quote='';continue;}
  if(ch==='"'||ch==="'"||ch==='\x60'){quote=ch;continue;}
  if(ch==='{')depth++;else if(ch==='}'&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error('Unbalanced '+name);
}
const clubs=[
 {id:'home',name:'Home FC',country:'Англия',countryCode:'ENG',tier:1,reputation:86,strength:80},
 {id:'seller',name:'Seller FC',country:'Испания',countryCode:'ESP',tier:1,reputation:80,strength:76},
 {id:'buyer',name:'Buyer FC',country:'Германия',countryCode:'GER',tier:2,reputation:72,strength:68},
 {id:'third',name:'Third FC',country:'Италия',countryCode:'ITA',tier:2,reputation:69,strength:65}
];
const players=[];
function addPlayer(id,clubId,group,age,ca,listed){
 const owner=clubs.find(c=>c.id===clubId);
 const player={id,name:'Player '+id,clubId,clubName:owner?owner.name:'',age,group,primaryPosition:group==='FW'?'ST':group==='DF'?'CB':group==='GK'?'GK':'CM',
  positions:[group==='FW'?'ST':group==='DF'?'CB':group==='GK'?'GK':'CM'],ca,pa:Math.min(190,ca+32),listed:!!listed,
  freeAgent:false,weeklyWage:10000,contractUntil:'2027-06-30',
  attributes:{finishing:13,passing:13,dribbling:13,firstTouch:13,pace:13,stamina:13,strength:13,workRate:13,vision:13,decisions:13,positioning:13,composure:13}};
 players.push(player);return player;
}
clubs.forEach(club=>{for(let i=0;i<20;i++)addPlayer(club.id+'-squad-'+i,club.id,['GK','DF','MF','FW'][i%4],23+i%8,55+i%15,false);});
const candidates=[];
for(let i=0;i<12;i++)candidates.push(addPlayer('market-'+i,i%2?'seller':'home',['FW','MF','DF','GK'][i%4],18+i%8,65+i%12,true));
const state={date:'2026-07-06',managedClubId:'home',cash:5000000,players,transferShortlist:[],transferOffers:[],transferLog:[],
 transferAI:{lastProcessedDate:'',budgetSeason:'2026',clubBudgets:{home:1000000,seller:1000000,buyer:1000000,third:1000000}},scouting:null};
const finance=[];
const context={state,W:{clubs},clubById:new Map(clubs.map(c=>[c.id,c])),DAY:86400000,
 clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),
 hash:value=>{let h=2166136261;for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;},
 fmtDate:value=>String(value),tfTransferMoney:value=>'€'+Math.round(Number(value)||0),financePost:(d,c,t,a)=>finance.push({d,c,t,a}),
 save:()=>true,renderTransfers:()=>{},tfTransferFeedback:()=>{},esc:value=>String(value),
 $:()=>({classList:{contains:()=>false}}),
 tfTransferDaysLeft:(player,date)=>Math.floor((Date.parse(String(player.contractUntil||'2099-12-31')+'T12:00:00Z')-Date.parse(String(date||state.date)+'T12:00:00Z'))/86400000),
 document:{querySelectorAll:()=>[]},window:{},tfTransferBadge:()=>'',tfTransferGroupLabel:()=> 'Футболист',tfTransferContract:()=> 'Контракт до 2027',
 tfTransferMarketValue:()=>1000000,tfTransferAskPrice:()=>1000000,tfTransferIsFreeAgent:p=>!p.clubId||p.freeAgent,tfTransferCanNegotiate:()=>true};
vm.createContext(context);
const names=['ensureTransferState','tfTransferEnsureScouting','tfTransferBuildRosterStats','tfTransferScoutAssignment','tfTransferGetScoutReport','tfTransferGetClubScoutReport',
 'tfTransferScoutAddDays','tfTransferScoutEstimate','tfTransferScoutAttributesForPlayer','tfTransferBuildScoutReport',
 'tfTransferBuildLookupIndexes','tfTransferStartScouting','tfTransferAdvanceScouting','tfTransferScheduleAIScouting'];
for(const name of names)vm.runInContext(extractFunction(app,name)+';this.'+name+'='+name,context,{timeout:1500});
let ensureScoutingCalls=0;
const originalEnsureScouting=context.tfTransferEnsureScouting;
context.tfTransferEnsureScouting=function(){ensureScoutingCalls++;return originalEnsureScouting();};
context.ensureTransferState();
ensureScoutingCalls=0;
for(let i=0;i<1000;i++)context.tfTransferGetClubScoutReport('buyer','missing-'+i);
assert.equal(ensureScoutingCalls,0,'A normal club report lookup must not reinitialize every club scout.');
const clubIds=new Set(context.state.scouting.staff.map(s=>s.clubId));
assert.equal(clubIds.size,clubs.length,'Every club must have its own scouting staff.');
for(const club of clubs)assert(context.state.scouting.staff.some(s=>s.clubId===club.id),'Missing scout for '+club.name);
assert(context.state.scouting.staff.filter(s=>s.clubId==='home').length>=1,'The managed club must retain its own scout.');
assert.equal(context.state.scouting.staff.filter(s=>s.isAI).length,clubs.length-1,'Every rival club must have an AI-controlled scout.');
const homeScout=context.state.scouting.staff.find(s=>s.clubId==='home');
const assigned=context.tfTransferStartScouting(candidates[0].id,homeScout.id);
assert.equal(assigned.ok,true,'The managed club must be able to send its own scout.');
assert.equal(assigned.assignment.clubId,'home','A user assignment must be attached to the user club.');
const rivalScout=context.state.scouting.staff.find(s=>s.clubId==='buyer');
assert.equal(context.tfTransferStartScouting(candidates[1].id,rivalScout.id).ok,false,"The user cannot dispatch another club scout.");
const ensureCallsBeforeAIScouting=ensureScoutingCalls;
const scheduled=context.tfTransferScheduleAIScouting('2026-07-06');
assert.equal(ensureScoutingCalls-ensureCallsBeforeAIScouting,1,
 'AI scouting must normalize scouting data once at entry, not once per candidate player.');
assert.equal(scheduled,clubs.length-1,'Every AI club with an available scout and budget must start scouting.');
for(const club of clubs.filter(c=>c.id!=='home')){
 const task=context.state.scouting.assignments.find(t=>t.clubId===club.id&&t.status==='active');
 assert(task&&task.isAI,'AI team '+club.name+' must have its own active scouting task.');
}
for(let day=7;day<=16;day++)context.tfTransferAdvanceScouting('2026-07-'+String(day).padStart(2,'0'));
for(const club of clubs.filter(c=>c.id!=='home')){
 const reports=context.state.scouting.clubReports[club.id]||{};
 assert(Object.values(reports).some(r=>r.stage==='final'),'AI club '+club.name+' must receive its own completed report.');
}
const buyerReport=context.state.scouting.clubReports.buyer||{};
assert(Object.keys(buyerReport).length>0,'AI club reports must be queryable independently of the managed club.');
assert.equal(context.tfTransferScoutAssignment(candidates[0].id),null,'A completed assignment must release the managed club scout.');
console.log('WORLDWIDE CLUB SCOUTING TEST PASSED: every club owns a scout and AI scouting reports progress independently.');
