'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const [appPath]=process.argv.slice(2);
if(!appPath)throw new Error('Expected canonical app.js path.');
const app=fs.readFileSync(appPath,'utf8');
function extractFunction(source,name){
 const start=source.indexOf('function '+name+'(');assert(start>=0,'Missing '+name);
 const open=source.indexOf('{',start);let depth=0,quote='',escaped=false;
 for(let i=open;i<source.length;i++){
  const ch=source[i];
  if(quote){if(escaped)escaped=false;else if(ch.charCodeAt(0)===92)escaped=true;else if(ch===quote)quote='';continue;}
  if(ch==='"'||ch==="'"||ch.charCodeAt(0)===96){quote=ch;continue;}
  if(ch==='{')depth++;else if(ch==='}'&&--depth===0)return source.slice(start,i+1);
 }
 throw new Error('Unbalanced '+name);
}
const state={
 date:'2026-09-02',managedClubId:'managed',cash:900000,
 players:[
  {id:'club-counter-player',name:'Club Counter Player',clubId:'seller-a',freeAgent:false},
  {id:'player-counter-player',name:'Player Counter Player',clubId:'seller-b',freeAgent:false},
  {id:'personal-contract-player',name:'Personal Contract Player',clubId:'seller-c',freeAgent:false},
  {id:'free-agent-player',name:'Free Agent Player',clubId:null,freeAgent:true}
 ],
 transferOffers:[
  {id:'club-counter',date:'2026-08-29',playerId:'club-counter-player',playerName:'Club Counter Player',fromClubId:'seller-a',fromClub:'Seller A',toClubId:'managed',fee:220000,counterFee:280000,status:'counter',dealType:'transfer'},
  {id:'player-counter',date:'2026-08-30',playerId:'player-counter-player',playerName:'Player Counter Player',fromClubId:'seller-b',fromClub:'Seller B',toClubId:'managed',fee:190000,acceptedFee:210000,status:'player-counter',dealType:'transfer',playerCounterWage:16000},
  {id:'personal-contract',date:'2026-08-31',playerId:'personal-contract-player',playerName:'Personal Contract Player',fromClubId:'seller-c',fromClub:'Seller C',toClubId:'managed',fee:300000,acceptedFee:300000,status:'player-negotiation',dealType:'transfer'},
  {id:'free-agent-counter',date:'2026-08-31',playerId:'free-agent-player',playerName:'Free Agent Player',fromClubId:'former-club',fromClub:'Свободный агент',toClubId:'managed',fee:0,acceptedFee:0,status:'player-counter',dealType:'transfer',playerCounterWage:12000}
 ]
};
const panel={innerHTML:'',querySelectorAll:()=>[]};
const feedback=[];
const context={
 state,DAY:86400000,ensureTransferState:()=>{},save:()=>true,renderTransfers:()=>{},
 tfTransferFeedback:(message,type)=>feedback.push({message,type}),
 tfTransferIsFreeAgent:player=>!!(player&&player.freeAgent),
 fmtDate:value=>String(value||''),esc:value=>String(value===undefined||value===null?'':value),
 tfTransferMoney:value=>'€'+Math.round(Number(value)||0),
 tfTransferGetMyOutgoingOffers:()=>state.transferOffers.filter(offer=>offer.toClubId===state.managedClubId&&offer.fromClubId!==state.managedClubId&&['transfer','loan'].includes(offer.dealType)&&offer.status!=='incoming').slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))),
 $:id=>id==='transferActivity'?panel:null
};
vm.createContext(context);
const functions=['tfTransferWindowOpenForDate','tfTransferCanNegotiate','tfTransferNextWindowDate','tfTransferWindowHoldMessage',
 'tfTransferNegotiationHoldMessage','tfTransferOfferStatusLabel','tfTransferRenderMyOffers','tfTransferAcceptCounter',
 'tfTransferAcceptPlayerCounter','tfTransferOpenPlayerContract'];
for(const name of functions)vm.runInContext(extractFunction(app,name)+';this.'+name+'='+name,context,{timeout:1500});
assert.equal(context.tfTransferWindowOpenForDate('2026-09-02'),false,'The September transfer window must be closed.');
assert.equal(context.tfTransferNextWindowDate('2026-09-02'),'2027-01-01','A September negotiation must resume on 1 January of the next year.');
assert.equal(context.tfTransferNextWindowDate('2026-03-20'),'2026-07-01','A spring negotiation must resume on 1 July of the same year.');
assert.equal(context.tfTransferNextWindowDate('2026-07-10'),'','An open transfer window must not produce a hold date.');
assert.equal(context.tfTransferCanNegotiate(state.players[3]),true,'Free agents must remain negotiable outside a transfer window.');
const clubCounter=state.transferOffers.find(offer=>offer.id==='club-counter');
const playerCounter=state.transferOffers.find(offer=>offer.id==='player-counter');
const personal=state.transferOffers.find(offer=>offer.id==='personal-contract');
assert.match(context.tfTransferWindowHoldMessage(state.date),/2027-01-01/,'The hold message must show the exact next opening date.');
assert.equal(context.tfTransferOfferStatusLabel(clubCounter),'Ожидает открытия трансферного окна');
assert.equal(context.tfTransferOfferStatusLabel(playerCounter),'Условия игрока · ждём открытия окна');
assert.equal(context.tfTransferOfferStatusLabel(personal),'Клуб согласен · ждём открытия окна');
assert.equal(context.tfTransferNegotiationHoldMessage(state.transferOffers[3]),'','Free-agent negotiations must not be suspended.');
context.tfTransferRenderMyOffers();
assert(panel.innerHTML.includes('Трансферное окно закрыто. Переговоры можно продолжить с 2027-01-01.'),'My Offers must explain when the window opens again.');
assert((panel.innerHTML.match(/disabled title=/g)||[]).length===3,'Club counter, player counter and personal contract controls must all be disabled while the window is closed.');
assert(panel.innerHTML.includes('Ожидает открытия трансферного окна'),'Closed-window status must be visible instead of a silent disabled button.');
feedback.length=0;
context.tfTransferAcceptCounter('club-counter');
assert.equal(clubCounter.status,'counter','A closed-window click must preserve the club counteroffer.');
assert.match(feedback.at(-1).message,/2027-01-01/,'Club counter action must explain when it can be accepted.');
feedback.length=0;
context.tfTransferAcceptPlayerCounter('player-counter');
assert.equal(playerCounter.status,'player-counter','A closed-window click must preserve the player counteroffer.');
assert.match(feedback.at(-1).message,/2027-01-01/,'Player counter action must explain when it can be accepted.');
feedback.length=0;
context.tfTransferOpenPlayerContract(personal);
assert.match(feedback.at(-1).message,/2027-01-01/,'Personal contract action must explain the delayed negotiation.');
state.date='2027-01-01';
assert.equal(context.tfTransferNextWindowDate(state.date),'','The winter window must be open on 1 January.');
assert.equal(context.tfTransferNegotiationHoldMessage(clubCounter),'','Existing counteroffers must become actionable when the window opens.');
assert.equal(context.tfTransferOfferStatusLabel(clubCounter),'Клуб прислал встречную цену','The original counteroffer state must be restored in the new window.');
context.tfTransferRenderMyOffers();
assert(!panel.innerHTML.includes('disabled title='),'Negotiation actions must be enabled again after the window opens.');
console.log('TRANSFER WINDOW HOLD TEST PASSED: counteroffers persist through closed windows and resume on the next official date.');
