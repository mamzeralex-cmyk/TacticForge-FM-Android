'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const [appPath,indexPath,cssPath]=process.argv.slice(2);
if(!appPath||!indexPath||!cssPath)throw new Error('Expected canonical app.js, index.html and transfer-centre stylesheet.');
const app=fs.readFileSync(appPath,'utf8'),html=fs.readFileSync(indexPath,'utf8'),css=fs.readFileSync(cssPath,'utf8');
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
['market','shortlist','squad','offers','departures','activity','scouts'].forEach(view=>assert(html.includes('data-transfer-view="'+view+'"'),'Missing transfer tab: '+view));
['transferMyOffersTabCount','transferDeparturesTabCount','transferIncomingTabCount','transferToolbar'].forEach(id=>assert(html.includes('id="'+id+'"'),'Missing transfer-centre control: '+id));
assert(html.includes('Входящие и история'),'Incoming activity tab label is missing.');
[
 'function tfTransferGetMyOutgoingOffers()','function tfTransferGetMyDepartures()','function tfTransferRenderMyOffers()','function tfTransferRenderDepartures()',
 "transferViewMode==='offers'","transferViewMode==='departures'","fromClubId:state.managedClubId,toClubId:buyer.id","fromClubId:formerClubId"
].forEach(marker=>assert(app.includes(marker),'Missing outgoing/departure feature: '+marker));
['.tf-transfer-management-head{','.tf-transfer-outgoing-status.success','.tf-transfer-outgoing-status.counter','.tf-transfer-departure-card'].forEach(marker=>assert(css.includes(marker),'Missing transfer UI styling: '+marker));
const state={managedClubId:'managed',cash:1000000,transferOffers:[
 {id:'offer-buy',date:'2026-07-10',playerId:'p1',playerName:'Target One',fromClubId:'club-a',fromClub:'Club A',toClubId:'managed',fee:250000,counterFee:300000,status:'counter',dealType:'transfer'},
 {id:'offer-loan',date:'2026-07-09',playerId:'p2',playerName:'Target Two',fromClubId:'club-b',fromClub:'Club B',toClubId:'managed',fee:50000,status:'accepted',dealType:'loan'},
 {id:'incoming',date:'2026-07-08',playerId:'p3',playerName:'Our Player',fromClubId:'club-c',fromClub:'Club C',toClubId:'managed',fee:900000,status:'incoming',dealType:'sale'},
 {id:'renewal',date:'2026-07-07',playerId:'p4',playerName:'Our Player Two',fromClubId:'managed',fromClub:'Managed FC',toClubId:'managed',fee:0,status:'renewal-counter',dealType:'renewal'},
 {id:'offer-rejected',date:'2026-07-06',playerId:'p5',playerName:'Target Three',fromClubId:'club-d',fromClub:'Club D',toClubId:'managed',fee:100000,status:'player-rejected',dealType:'transfer'}],
 transferLog:[
 {date:'2026-07-05',player:'Sold Player',playerId:'old1',from:'Managed FC',to:'Rival FC',fromClubId:'managed',toClubId:'rival',fee:600000,type:'Продажа'},
 {date:'2026-07-04',player:'Loan Return',playerId:'old2',from:'Managed FC',to:'Parent FC',fee:0,type:'Возврат из аренды'},
 {date:'2026-07-03',player:'Incoming Player',playerId:'in1',from:'Other FC',to:'Managed FC',fromClubId:'other',toClubId:'managed',fee:300000,type:'Покупка'},
 {date:'2026-07-02',player:'Renewed Player',playerId:'stay1',from:'Managed FC',to:'Managed FC',fromClubId:'managed',toClubId:'managed',fee:0,type:'Продление контракта'}],
 players:[{id:'p1',name:'Target One'},{id:'p2',name:'Target Two'},{id:'p3',name:'Our Player'},{id:'p4',name:'Our Player Two'},{id:'p5',name:'Target Three'}]};
const panel={innerHTML:'',querySelectorAll:()=>[]};
const context={state,ensureTransferState:()=>{},myClub:()=>({name:'Managed FC'}),fmtDate:value=>String(value),esc:value=>String(value),
 tfTransferMoney:value=>'€'+Math.round(Number(value)||0),tfTransferCanNegotiate:()=>true,$:id=>id==='transferActivity'?panel:null};
vm.createContext(context);
['tfTransferGetMyOutgoingOffers','tfTransferGetMyDepartures','tfTransferNegotiationHoldMessage','tfTransferOfferStatusLabel','tfTransferRenderMyOffers','tfTransferRenderDepartures']
 .forEach(name=>vm.runInContext(extractFunction(app,name)+';this.'+name+'='+name,context,{timeout:1500}));
const offers=context.tfTransferGetMyOutgoingOffers();
assert.equal(offers.length,3,'Only our purchase/loan offers are shown; incoming bids and renewals stay separate.');
assert.equal(offers[0].id,'offer-buy','Outgoing offers must be sorted newest first.');
assert.equal(context.tfTransferGetMyDepartures().length,2,'Only confirmed departures from our managed club must be included; renewals are not departures.');
context.tfTransferRenderMyOffers();
assert(panel.innerHTML.includes('Target One')&&panel.innerHTML.includes('Принять цену'),'Counteroffers must display actionable accept controls.');
assert(panel.innerHTML.includes('Target Two')&&panel.innerHTML.includes('Сделка завершена'),'Completed loans must remain visible in our offer history.');
assert(!panel.innerHTML.includes('Our Player'),'Incoming offers and renewals must not be mixed into outgoing proposals.');
context.tfTransferRenderDepartures();
assert(panel.innerHTML.includes('Sold Player')&&panel.innerHTML.includes('Loan Return'),'Confirmed sales and loan returns must appear in departures.');
assert(!panel.innerHTML.includes('Incoming Player')&&!panel.innerHTML.includes('Renewed Player'),'Incoming players and internal contract renewals must not appear in departures.');
console.log('TRANSFER MANAGEMENT VIEWS TEST PASSED: outgoing offers, incoming bids and confirmed club departures are separated.');
