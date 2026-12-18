'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const app=fs.readFileSync(process.argv[2]||'diagnostics/tacticforge-fm-2.0.0-assets/app.js','utf8');
function extractFunction(source,name){
  const start=source.indexOf('function '+name+'(');
  assert(start>=0,'Missing '+name);
  const open=source.indexOf('{',start);
  let depth=0,quote='',escaped=false;
  for(let i=open;i<source.length;i++){
    const ch=source[i];
    if(quote){
      if(escaped)escaped=false;
      else if(ch==='\\')escaped=true;
      else if(ch===quote)quote='';
      continue;
    }
    if(ch==='"'||ch==="'"||ch==='\x60'){quote=ch;continue;}
    if(ch==='{')depth++;
    else if(ch==='}'&&--depth===0)return source.slice(start,i+1);
  }
  throw new Error('Unbalanced '+name);
}
const clubs=[
{id:'managed',name:'TacticForge United',tier:1,reputation:94,strength:88},
{id:'seller',name:'Harbor Athletic',tier:2,reputation:70,strength:68},
{id:'buyer',name:'Northbridge FC',tier:2,reputation:67,strength:65},
{id:'third',name:'Valley Town',tier:3,reputation:54,strength:55}
];
function makePlayer(id,clubId,group,ca,extra){
 const club=clubs.find(c=>c.id===clubId);
 return Object.assign({id,name:id,clubId,clubName:club?club.name:'Свободный агент',age:24,group,
 primaryPosition:group==='FW'?'ST':group==='DF'?'CB':group==='GK'?'GK':'CM',
 positions:[group==='FW'?'ST':group==='DF'?'CB':group==='GK'?'GK':'CM'],
 ca,pa:Math.min(190,ca+35),weeklyWage:22000,contractUntil:'2028-06-30',marketValue:0,
 listed:false,attributes:{finishing:13,passing:13,dribbling:13,stamina:13}},extra||{});
}
const managedPlayers=[
 makePlayer('managed-fw-1','managed','FW',91),makePlayer('managed-fw-2','managed','FW',74),
 makePlayer('managed-df-1','managed','DF',81),makePlayer('managed-gk-1','managed','GK',79),
 ...Array.from({length:16},(_,i)=>makePlayer('managed-'+i,'managed',i%3===0?'DF':i%3===1?'MF':'FW',58+i%10))
];
const sellerPlayers=[
 makePlayer('seller-target','seller','FW',82,{age:23,pa:145,weeklyWage:26000,listed:true}),
 makePlayer('seller-ai-target','seller','MF',72,{age:29,pa:90,weeklyWage:18000,listed:true}),
 ...Array.from({length:18},(_,i)=>makePlayer('seller-'+i,'seller',i%4===0?'GK':i%4===1?'DF':i%4===2?'MF':'FW',54+i%13))
];
const buyerPlayers=[
 makePlayer('buyer-fw-1','buyer','FW',62),makePlayer('buyer-fw-2','buyer','FW',59),
 ...Array.from({length:18},(_,i)=>makePlayer('buyer-'+i,'buyer',i%4===0?'GK':i%4===1?'DF':i%4===2?'MF':'FW',52+i%12))
];
const state={schema:2,date:'2026-07-01',managedClubId:'managed',cash:50000000,
 players:managedPlayers.concat(sellerPlayers,buyerPlayers),transferShortlist:[],transferOffers:[],
 transferLog:[],calendarNotes:[],finance:{transactions:[],monthlyStatements:[],lastSettledMonth:'2026-06'},
 transferAI:{lastProcessedDate:'',budgetSeason:'2026',clubBudgets:{managed:15000000,seller:8000000,buyer:10000000,third:4000000}}};
for(const club of clubs){for(let i=0;i<12;i++){const youth=makePlayer('academy-'+club.id+'-'+i,club.id,['GK','DF','MF','FW'][i%4],44+i%8,{age:14+i%8,pa:Math.min(150,70+i%18),isAcademyPlayer:true,academyClubId:club.id,academyBand:'u17'});state.players.push(youth);}}

const news=[],finance=[],uiValues=Object.create(null);
const modalNode={classList:{remove:()=>{}}};
const context=vm.createContext({
 state,W:{clubs},clubById:new Map(clubs.map(c=>[c.id,c])),DAY:86400000,
 clamp:(n,min,max)=>Math.max(min,Math.min(max,n)),
 hash:value=>{let h=2166136261;for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;},
 estimatePlayerFinancials:(caValue,paValue,ageValue,club)=>{
  const ca=Math.max(1,Math.min(200,Number(caValue)||0)),pa=Math.max(ca,Math.min(200,Number(paValue)||ca));
  const age=Math.max(16,Math.min(45,Number(ageValue)||25)),rep=Math.max(40,Math.min(100,Number(club&&club.reputation)||70));
  const gap=Math.min(25,Math.max(0,pa-ca)),marketAge=age<=20?1.28:age<=23?1.18:age<=26?1.12:age<=29?1.02:age<=32?.90:.75;
  const wageAge=age<=20?.72:age<=23?.84:age<=26?.98:age<=30?1:age<=33?.94:.82;
  return{marketValue:Math.max(10000,Math.round(ca*ca*1150*marketAge*(1+gap*.012)*(.86+rep/350))),
  weeklyWage:Math.max(100,Math.round((ca*ca*8+200)*wageAge*(.96+Math.min(20,gap)*.004)*(.90+rep/650)))};
 },
 myClub:()=>clubs.find(c=>c.id===state.managedClubId),financePayroll:()=>({weekly:340000,monthly:1473333}),
 refreshPlayerMarketValue:player=>{const club=clubs.find(c=>c.id===player.clubId)||null;player.marketValue=context.estimatePlayerFinancials(player.ca,player.pa,player.age,club).marketValue;return player.marketValue;},
 financePost:(date,category,description,amount)=>finance.push({date,category,description,amount}),
 worldNewsAdd:item=>news.push(item),save:()=>true,renderTransfers:()=>{},tfTransferFeedback:()=>{},
 fmtDate:value=>String(value),seasonLabel:()=> '2026/27',isWindowOpen:()=>true,
 tfTransferMoney:value=>'€'+Math.max(0,Math.round(Number(value)||0)).toLocaleString('ru-RU'),
 esc:value=>String(value),$:(id)=>uiValues[id]||(id==='modal'?modalNode:{classList:{remove:()=>{},contains:()=>false},hidden:false,textContent:'',innerHTML:'',querySelectorAll:()=>[]})
});
const names=['ensureTransferState','tfTransferEnsureScouting','tfTransferBuildRosterStats','tfTransferGetClubScoutReport','tfTransferAdvanceScouting','tfTransferScheduleAIScouting','tfTransferDaysLeft','tfTransferIsFreeAgent','tfTransferWindowOpenForDate',
'tfTransferCanNegotiate','tfTransferMarketValue','tfTransferSquadDepth','tfTransferAskPrice','tfTransferSellerResponse',
'tfTransferRoleScore','tfTransferRoleLabel','tfTransferExpectedRole','tfTransferRequiredWage','tfTransferMaximumWeeklyWage',
'tfTransferContractEndDate','tfTransferAddMonths','tfTransferComplete','tfTransferSubmitPlayerTerms','tfTransferAcceptPlayerCounter','tfTransferApplyRenewal','tfTransferSubmitRenewal','tfTransferAcceptRenewalCounter','tfTransferCompleteLoan','tfTransferReturnLoans',
'tfTransferProcessAI','tfTransferProcessContractExpiries','processTransferMarket','tfTransferAcceptIncoming','tfTransferRejectIncoming'];
for(const name of names)vm.runInContext(extractFunction(app,name)+';this.'+name+'='+name+';',context,{timeout:1000});
context.transferViewMode='market';
context.ensureTransferState();
const managedRosterStats=context.tfTransferBuildRosterStats(context.state.players,false).get('managed');
assert.equal(managedRosterStats.count,20,'Roster indexing must exclude academy players.');
assert.equal(managedRosterStats.groups.get('FW').count,7,'Roster index must retain positional group counts.');
assert.equal(managedRosterStats.groups.get('FW').totalCA,475,'Roster index must retain aggregate ability for squad-fit calculations.');
assert.equal(context.state.players.filter(p=>p.clubId==='managed'&&!p.isAcademyPlayer).length,20,'Youth prospects must not count toward the first-team squad size.');
assert.equal(context.state.players.filter(p=>p.clubId==='managed'&&p.isAcademyPlayer).length,12,'Academy prospects must remain in their separate development group.');
const target=context.state.players.find(p=>p.id==='seller-target');
const fair=context.tfTransferMarketValue(target),asking=context.tfTransferAskPrice(target);
assert(fair>100000,'A first-team player must have a meaningful market value.');
assert(asking>fair,'A young unlisted player should carry a seller premium.');
assert.equal(context.tfTransferWindowOpenForDate('2026-11-15'),false,'Autumn must be outside the registration window.');
assert.equal(context.tfTransferWindowOpenForDate('2027-01-15'),true,'January must be an open transfer window.');
assert.equal(context.tfTransferCanNegotiate(Object.assign({},target,{freeAgent:true})),true,'Free agents may be approached outside transfer windows.');
assert.equal(context.tfTransferSellerResponse(target,Math.round(asking*.35),0).decision,'reject','A very low bid must be rejected.');
assert.equal(context.tfTransferSellerResponse(target,Math.round(asking*.88),0).decision,'counter','A credible but insufficient bid must receive a counter.');
assert.equal(context.tfTransferSellerResponse(target,Math.round(asking*1.35),0).decision,'accept','A sufficiently strong bid must be accepted by the selling club.');
const expected=context.tfTransferExpectedRole(target,'managed');
assert.equal(expected.role,'key','A strong recruit should be offered an important role.');
const required=context.tfTransferRequiredWage(target,'managed');
assert(required>=target.weeklyWage,'Salary expectations must respect existing wages.');
const fee=Math.round(asking*1.35),cashBefore=context.state.cash,sellerBudgetBefore=Number(context.state.transferAI.clubBudgets.seller)||0;
assert.equal(context.tfTransferComplete(target,fee,{id:'transfer-accepted',fromClubId:'seller'},
{weeklyWage:Math.round(required*1.08),years:3,role:expected.role}),true,'A valid fee and contract must complete the transfer.');
assert.equal(target.clubId,'managed','Permanent transfer must update ownership.');
assert.equal(target.weeklyWage,Math.round(required*1.08),'Negotiated salary must be applied.');
assert.equal(target.contractUntil,'2029-07-01','A three-year contract must end on the matching calendar date.');
assert.equal(target.marketValue,context.estimatePlayerFinancials(target.ca,target.pa,target.age,clubs[0]).marketValue,'Market value must refresh after joining the new club.');
assert.equal(context.state.cash,cashBefore-fee,'Transfer fee must be deducted exactly once.');
assert.equal(context.state.transferAI.clubBudgets.seller,sellerBudgetBefore+fee,'The selling club must receive the transfer fee in its AI budget.');
assert.equal(context.state.transferLog.at(-1).type,'Покупка','Permanent transfer must be recorded.');

const renewalPlayer=context.state.players.find(p=>p.id==='managed-fw-2');
const renewalWage=context.tfTransferRequiredWage(renewalPlayer,'managed');
const renewalRole=context.tfTransferExpectedRole(renewalPlayer,'managed').role;
const renewalOldCash=context.state.cash,renewalOldClub=renewalPlayer.clubId;
uiValues.tfTransferContractWage={value:String(Math.round(renewalWage*1.02))};
uiValues.tfTransferContractYears={value:'3'};
uiValues.tfTransferContractRole={value:renewalRole};
assert.equal(context.tfTransferSubmitRenewal(renewalPlayer.id),undefined,'Renewal submission should complete through the negotiated terms.');
assert.equal(renewalPlayer.clubId,renewalOldClub,"Renewal must retain the player club.");
assert.equal(renewalPlayer.contractUntil,'2031-06-30','A three-year renewal must extend the existing contract end date.');
assert.equal(renewalPlayer.weeklyWage,Math.round(renewalWage*1.02),'A direct renewal must apply the negotiated weekly wage.');
assert.equal(context.state.cash,renewalOldCash,'A contract renewal must not charge a transfer fee.');
assert.equal(renewalPlayer.transferHistory.at(-1).type,'Продление контракта','A renewal must be recorded in player history.');

const counterRenewalPlayer=context.state.players.find(p=>p.id==='managed-df-1');
const counterRenewalWage=context.tfTransferRequiredWage(counterRenewalPlayer,'managed');
const counterRenewalRole=context.tfTransferExpectedRole(counterRenewalPlayer,'managed').role;
uiValues.tfTransferContractWage={value:String(Math.round(counterRenewalWage*.90))};
uiValues.tfTransferContractYears={value:'3'};
uiValues.tfTransferContractRole={value:counterRenewalRole};
context.tfTransferSubmitRenewal(counterRenewalPlayer.id);
const renewalCounter=context.state.transferOffers.find(item=>item.status==='renewal-counter');
assert(renewalCounter,'A credible but insufficient renewal offer must receive a player counter.');
assert(renewalCounter.playerCounterWage>=counterRenewalWage,'The renewal counter must reflect the requested salary.');
context.tfTransferAcceptRenewalCounter(renewalCounter.id);
assert.equal(renewalCounter.status,'accepted','The manager must be able to accept a renewal counter.');
assert.equal(counterRenewalPlayer.contractUntil,'2031-06-30','Accepting the renewal counter must extend the existing contract.');
assert.equal(counterRenewalPlayer.weeklyWage,renewalCounter.playerCounterWage,'The countered renewal salary must be applied.');

const agreedPlayer=makePlayer('agreed-player','seller','FW',82,{age:23,pa:145,weeklyWage:26000});
context.state.players.push(agreedPlayer);
const agreedOffer={id:'player-terms-agreed',playerId:agreedPlayer.id,fromClubId:'seller',fee:200000,acceptedFee:200000,status:'player-negotiation'};
context.state.transferOffers.push(agreedOffer);
const agreedWage=context.tfTransferRequiredWage(agreedPlayer,'managed');
const agreedRole=context.tfTransferExpectedRole(agreedPlayer,'managed').role;
uiValues.tfTransferContractWage={value:String(Math.round(agreedWage*1.02))};
uiValues.tfTransferContractYears={value:'3'};
uiValues.tfTransferContractRole={value:agreedRole};
context.tfTransferSubmitPlayerTerms(agreedOffer.id);
assert.equal(agreedOffer.status,'accepted','The player must accept fair salary and a suitable squad role.');
assert.equal(agreedPlayer.clubId,'managed','An agreed personal contract must complete the transfer.');
assert.equal(agreedPlayer.weeklyWage,Math.round(agreedWage*1.02),'The agreed salary must be applied.');

const counterPlayer=makePlayer('counter-player','seller','FW',78,{age:24,pa:125,weeklyWage:25000});
context.state.players.push(counterPlayer);
const playerCounter={id:'player-terms-counter',playerId:counterPlayer.id,fromClubId:'seller',fee:180000,acceptedFee:180000,status:'player-negotiation'};
context.state.transferOffers.push(playerCounter);
const counterWage=context.tfTransferRequiredWage(counterPlayer,'managed');
const counterRole=context.tfTransferExpectedRole(counterPlayer,'managed').role;
uiValues.tfTransferContractWage={value:String(Math.round(counterWage*.90))};
uiValues.tfTransferContractYears={value:'3'};
uiValues.tfTransferContractRole={value:counterRole};
context.tfTransferSubmitPlayerTerms(playerCounter.id);
assert.equal(playerCounter.status,'player-counter','A credible but insufficient personal offer must trigger an agent counter.');
assert(playerCounter.playerCounterWage>=counterWage,'The counter-offer must reflect the agent wage demand.');
context.tfTransferAcceptPlayerCounter(playerCounter.id);
assert.equal(playerCounter.status,'accepted','The manager must be able to accept the agent counter.');
assert.equal(counterPlayer.clubId,'managed','Accepting the agent counter must complete the transfer.');
assert.equal(counterPlayer.weeklyWage,playerCounter.playerCounterWage,'The countered salary must be applied exactly.');

const refusingPlayer=makePlayer('refusing-player','seller','FW',74,{age:25,pa:110,weeklyWage:24000});
context.state.players.push(refusingPlayer);
const refusingOffer={id:'player-terms-refused',playerId:refusingPlayer.id,fromClubId:'seller',fee:150000,acceptedFee:150000,status:'player-negotiation'};
context.state.transferOffers.push(refusingOffer);
const refusingWage=context.tfTransferRequiredWage(refusingPlayer,'managed');
const refusingRole=context.tfTransferExpectedRole(refusingPlayer,'managed').role;
uiValues.tfTransferContractWage={value:String(Math.round(refusingWage*.70))};
uiValues.tfTransferContractYears={value:'3'};
uiValues.tfTransferContractRole={value:refusingRole};
context.tfTransferSubmitPlayerTerms(refusingOffer.id);
assert.equal(refusingOffer.status,'player-rejected','A clearly insufficient contract must be rejected by the player.');
assert.equal(refusingPlayer.clubId,'seller','A refused personal contract must not transfer the player.');
assert.equal(target.transferHistory.at(-1).to,'TacticForge United','Player history must identify the destination club.');
assert(finance.some(item=>item.amount===-fee),'Finance ledger must record the transfer fee.');
const stale=makePlayer('stale-offer','buyer','MF',68);context.state.players.push(stale);
assert.equal(context.tfTransferComplete(stale,100000,{fromClubId:'seller'},{weeklyWage:10000,years:2,role:'rotation'}),false,
'A stale offer must not transfer a player after his club changes.');
const loan=makePlayer('loan-target','seller','DF',70,{weeklyWage:30000});context.state.players.push(loan);
const loanCash=context.state.cash,loanSellerBudget=context.state.transferAI.clubBudgets.seller;
const loanOffer={id:'loan-regression',fromClubId:'seller'};
assert.equal(context.tfTransferCompleteLoan(loan,50000,6,60,loanOffer),true,'A valid loan must be registered.');
assert.equal(loanOffer.acceptedFee,50000,'The normalized loan fee must be recorded on the offer.');
assert.equal(loan.transferHistory.at(-1).fee,50000,'The normalized loan fee must be recorded in player history.');
assert.equal(loan.clubId,'managed','Loaned player must join the borrowing club temporarily.');
assert.equal(loan.weeklyWage,18000,'Agreed wage share must be reflected in payroll.');
assert.equal(loan.loanUntil,'2027-01-01','Six-month loan expiry must be calculated correctly.');
assert.equal(context.state.cash,loanCash-50000,'Loan fee must be deducted exactly once.');
assert.equal(context.state.transferAI.clubBudgets.seller,loanSellerBudget+50000,'The parent club must receive the loan fee.');
assert.equal(context.tfTransferReturnLoans('2026-12-31'),0,'Loan must not return before expiry.');
assert.equal(context.tfTransferReturnLoans('2027-01-01'),1,'Player must return on the expiry date.');
assert.equal(loan.clubId,'seller','Parent club must regain player ownership.');
assert.equal(loan.weeklyWage,30000,'Original wage must be restored after loan.');
assert.equal(loan.loanParentClubId,undefined,'Loan metadata must be cleared after return.');
const free=makePlayer('free-agent',null,'FW',66,{freeAgent:true,clubName:'Свободный агент',contractUntil:'2026-01-01'});
context.state.players.push(free);const freeCash=context.state.cash;
assert.equal(context.tfTransferIsFreeAgent(free),true,'Free-agent status must be recognised.');
assert(context.tfTransferMarketValue(free)>0,'A free agent must retain an ability-based market valuation.');
assert.equal(context.tfTransferAskPrice(free),0,'A free agent must not require a transfer fee.');
assert.equal(context.tfTransferComplete(free,0,{fromClubId:null},{weeklyWage:12000,years:2,role:'rotation'}),true,
'Free agent must be signed without a transfer fee.');
assert.equal(free.clubId,'managed','Signed free agent must join the managed club.');
assert.equal(context.state.cash,freeCash,'Free transfer must not deduct a transfer fee.');
target.listed=false;
const sellerAICandidate=context.state.players.find(p=>p.id==='seller-ai-target');sellerAICandidate.listed=false;
const aiPlayer=makePlayer('ai-transfer-target','seller','MF',74,{age:29,listed:true});context.state.players.push(aiPlayer);
context.ensureTransferState();
context.state.scouting.clubReports.buyer=context.state.scouting.clubReports.buyer||{};
context.state.scouting.clubReports.third=context.state.scouting.clubReports.third||{};
for(const clubId of ['buyer','third']){
  context.state.scouting.clubReports[clubId][aiPlayer.id]={
    playerId:aiPlayer.id,clubId:clubId,stage:'final',scoutName:'Test scout',
    currentAbility:{min:70,max:78},potential:{min:92,max:108},recommendation:'Есть перспектива',reportDate:'2026-07-05'
  };
}
let rosterIndexBuilds=0;
const originalRosterIndexBuilder=context.tfTransferBuildRosterStats;
context.tfTransferBuildRosterStats=function(players,excludeLoans){rosterIndexBuilds++;return originalRosterIndexBuilder(players,excludeLoans);};
const aiBefore=aiPlayer.clubId,aiMoved=context.tfTransferProcessAI('2026-07-06');
assert.equal(rosterIndexBuilds,1,'AI transfer processing must build club rosters in one global pass.');
assert(aiMoved>=1&&aiMoved<=3,'AI must produce a bounded number of weekly market events during an open window.');
assert.notEqual(aiPlayer.clubId,aiBefore,'An available AI player should be able to move to a club that needs his position.');
const logCount=context.state.transferLog.length;
assert.equal(context.tfTransferProcessAI('2026-07-06'),0,'Same week must not process the AI market twice.');
assert.equal(context.state.transferLog.length,logCount,'Repeated AI processing must not duplicate transfers.');

const saleCandidate=context.state.players.find(p=>p.id==='managed-fw-2');
saleCandidate.listed=true;
context.state.transferAI.lastProcessedDate='2026-07-06';
context.state.transferAI.clubBudgets=Object.fromEntries(context.W.clubs.map(club=>[club.id,1]));
context.tfTransferProcessAI('2026-07-27');
assert.equal(context.state.transferOffers.filter(item=>item.status==='incoming').length,0,'AI must not send an incoming bid that its club cannot afford.');
context.state.transferAI.clubBudgets.buyer=10000000;
context.state.transferAI.clubBudgets.buyer=10000000;
const incoming={id:'incoming-window-test',date:context.state.date,playerId:saleCandidate.id,playerName:saleCandidate.name,
  fromClubId:'buyer',fromClub:'Northbridge FC',toClubId:'managed',fee:250000,status:'incoming',dealType:'sale'};
context.state.transferOffers.push(incoming);
const cashBeforeWindow=context.state.cash,budgetBeforeWindow=context.state.transferAI.clubBudgets.buyer;
context.state.date='2026-11-15';
context.tfTransferAcceptIncoming(incoming.id);
assert.equal(saleCandidate.clubId,'managed','An incoming bid must not be accepted outside a registration window.');
assert.equal(incoming.status,'incoming','A blocked incoming offer must remain available for the next window.');
assert.equal(context.state.cash,cashBeforeWindow,'A blocked offer must not change club cash.');
assert.equal(context.state.transferAI.clubBudgets.buyer,budgetBeforeWindow,'A blocked offer must not consume the buyer budget.');
context.state.date='2027-01-15';
context.tfTransferAcceptIncoming(incoming.id);
assert.equal(saleCandidate.clubId,'buyer','A valid incoming bid must move the player to the buying club.');
assert.equal(incoming.status,'accepted','The incoming offer must be resolved after completion.');
assert.equal(context.state.cash,cashBeforeWindow+250000,'Sale proceeds must be credited to club cash.');
assert.equal(context.state.transferAI.clubBudgets.buyer,budgetBeforeWindow-250000,'Sale proceeds must be deducted from the AI budget.');
assert.equal(saleCandidate.marketValue,context.estimatePlayerFinancials(saleCandidate.ca,saleCandidate.pa,saleCandidate.age,clubs.find(c=>c.id==='buyer')).marketValue,'Player market value must refresh after an AI purchase.');


const expiring=makePlayer('contract-expiry','seller','MF',68,{contractUntil:'2027-06-30',weeklyWage:18000});
context.state.players.push(expiring);
assert.equal(context.tfTransferProcessContractExpiries('2027-06-30'),0,'A player remains contracted through the stated expiry date.');
assert.equal(context.tfTransferProcessContractExpiries('2027-07-01'),1,'An expired player must leave the former club on the following day.');
assert.equal(expiring.clubId,null,'The expired player must no longer belong to the former club.');
assert.equal(expiring.freeAgent,true,'An expired player must become a free agent.');
assert.equal(expiring.weeklyWage,0,"The former club must stop paying the expired player wage.");
assert.equal(expiring.transferHistory.at(-1).type,'Истечение контракта',"Contract expiry must be visible in the player career history.");
assert.equal(context.tfTransferProcessContractExpiries('2027-07-01'),0,'The same expired contract must not be processed twice.');

const transferDaySource = extractFunction(app, "processTransferMarket");
const scoutingDaySource = extractFunction(app, "tfTransferScheduleAIScouting");
const expiryDaySource = extractFunction(app, "tfTransferProcessContractExpiries");
const aiDaySource = extractFunction(app, "tfTransferProcessAI");
const advanceScoutingSource = extractFunction(app, "tfTransferAdvanceScouting");
assert.ok(transferDaySource.includes("ensureTransferState();"),
  "The daily transfer pipeline must initialize financial and scouting state once.");
for (const marker of [
  "tfTransferAdvanceScouting(date,true,lookupIndexes,true)",
  "tfTransferScheduleAIScouting(date,true,true)",
  "tfTransferProcessContractExpiries(date,true,true)",
  "tfTransferProcessAI(date,true,true)"
]) assert.ok(transferDaySource.includes(marker),
  "The daily transfer pipeline must reuse prepared state and defer nested saves: " + marker);
assert.ok(transferDaySource.includes("if(changed&&!deferSave&&typeof save==='function')save()"),
  "The daily transfer pipeline must coalesce scouting, loan, expiry and AI transfer mutations into one save.");
for (const [source, label] of [
  [scoutingDaySource, "AI scouting"],
  [expiryDaySource, "contract expiry"],
  [aiDaySource, "AI transfers"],
  [advanceScoutingSource, "scouting report advancement"]
]) assert.ok(source.includes("if(!statePrepared)"),
  label + " must still initialize when called independently, but skip duplicate daily initialization.");
assert.ok(aiDaySource.includes("if(completedTransfers&&typeof tfClubFinanceEnsureWorld==='function')"),
  "A scouting-only or incoming-offer-only day must not rebuild every club's finance profile.");

console.log('TRANSFER MARKET TESTS PASSED: pricing, seller responses, contracts, finances, loans, free agents, AI trading, window enforcement, transfer budgets and contract expiries.');
