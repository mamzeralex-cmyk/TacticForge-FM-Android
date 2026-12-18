'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const [appPath,worldPath,indexPath,cssPath]=process.argv.slice(2);
if(!appPath||!worldPath||!indexPath||!cssPath)throw new Error('Expected app.js, world.json, index.html and finance CSS.');
const app=fs.readFileSync(appPath,'utf8');
const world=JSON.parse(fs.readFileSync(worldPath,'utf8'));
const html=fs.readFileSync(indexPath,'utf8');
const css=fs.readFileSync(cssPath,'utf8');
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
[
 'function tfClubFinanceBaseRevenue','function tfClubFinanceBuildRosterIndex','function tfClubFinanceBuildProfile','function tfClubFinanceEnsureWorld',
 'function tfClubFinanceSnapshot','function tfClubFinanceCanBuy','function tfClubFinanceRecordTransfer',
 'function tfClubFinanceRecordScoutingCost','function tfClubFinanceSettleWorldMonth',
 'function tfClubFinanceCompactMoney','function tfClubFinanceRenderWorld'
].forEach(marker=>assert(app.includes(marker),'Missing club finance feature '+marker));
[
 'financeAnnualRevenue','financeDebtBalance','financeWorldSearch','financeWorldSort','financeWorldFilter','financeWorldBoard'
].forEach(id=>assert(html.includes('id="'+id+'"'),'Missing finance UI control '+id));
['.tf-finance-world-tools{','.tf-finance-world-board{','.tf-finance-world-status span.danger'].forEach(marker=>assert(css.includes(marker),'Missing finance styling '+marker));
assert(app.includes("cash:Math.round(tfClubFinanceBaseRevenue(startClub).annualRevenue*.14)"),'New career starting cash must depend on chosen club.');
assert(!app.includes("const base=Number(club.tier)===1?18000000:Number(club.tier)===2?7500000:2800000"),'Old fixed AI budget model must be removed.');
const players=[
 {id:'arsenal-player',clubId:'eng-pl-02',weeklyWage:60000,marketValue:50000000,retired:false},
 {id:'city-player',clubId:'eng-pl-15',weeklyWage:80000.25,marketValue:70000000,retired:false}
];
const state={
 date:'2026-07-01',managedClubId:'eng-pl-02',cash:120000000,players,
 transferAI:{budgetSeason:'2026',clubBudgets:{'eng-pl-02':18000000,'eng-pl-15':18000000,'eng-ch-22':7500000},clubFinances:{}},
 finance:{transactions:[],monthlyStatements:[],lastSettledMonth:'2026-06',debtBalance:0},
 schedule:{}
};
const context={
 state,W:world,clamp:(n,a,b)=>Math.max(a,Math.min(b,n)),
 addDays:(date,days)=>new Date(Date.parse(String(date)+'T12:00:00Z')+Number(days)*86400000).toISOString().slice(0,10),
 hash:value=>{let h=2166136261;for(const ch of String(value))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;},
 estimatePlayerFinancials:(ca,pa,age,club)=>({marketValue:Math.max(10000,(Number(ca)||50)**2*1000),weeklyWage:Math.max(100,Math.round((Number(ca)||50)**2*8))}),
 financePreviousMonth:date=>{const [y,m]=String(date).slice(0,7).split('-').map(Number);let yy=y,mm=m-1;if(mm<1){yy--;mm=12;}return yy+'-'+String(mm).padStart(2,'0');},
 fmtDate:value=>String(value||''),esc:value=>String(value||''),
 tfTransferMoney:value=>'€'+Math.round(Number(value)||0),
 financePost:()=>{}
};
vm.createContext(context);
['TF_CLUB_REVENUE_BENCHMARKS_2024_25','TF_CLUB_REVENUE_BASES','TF_CLUB_COUNTRY_REVENUE_BASES'].forEach(name=>{
 const start=app.indexOf('const '+name+'=');
 assert(start>=0,'Missing finance constant '+name);
 const end=app.indexOf('};',start);
 assert(end>start,'Malformed finance constant '+name);
 vm.runInContext(app.slice(start,end+2),context,{timeout:1000});
});
[
 'tfClubFinanceBaseRevenue','tfClubFinanceBuildRosterIndex','tfClubFinanceRosterMetrics','tfClubFinanceHealthLabel','tfClubFinanceBuildProfile',
 'tfClubFinanceEnsureWorld','tfClubFinanceEnsureManagedAccount','tfClubFinanceSnapshot','tfClubFinanceCanBuy',
 'tfClubFinanceRecordTransfer','tfClubFinanceRecordScoutingCost','tfClubFinanceSettleWorldMonth','tfClubFinanceCompactMoney'
].forEach(name=>{
 const fn=extractFunction(app,name);
 vm.runInContext(fn+';this.'+name+'='+name,context,{timeout:2000});
});
let financeRosterIndexBuilds=0;
const originalFinanceRosterIndexBuilder=context.tfClubFinanceBuildRosterIndex;
context.tfClubFinanceBuildRosterIndex=function(players){financeRosterIndexBuilds++;return originalFinanceRosterIndexBuilder(players);};
context.tfClubFinanceEnsureWorld();
assert.equal(financeRosterIndexBuilds,1,'World finance refresh must aggregate all player rosters in one pass.');
assert.equal(Object.keys(state.transferAI.clubFinances).length,world.clubs.length,'All world clubs need their own finance account.');
const realCases=[
 ['esp-1-16',1161000000],['esp-1-07',974800000],['ger-1-01',860600000],
 ['fra-1-14',837000000],['eng-pl-14',836100000],['eng-pl-15',829300000],
 ['eng-pl-02',821700000],['eng-pl-16',793100000],['eng-pl-20',672600000],
 ['eng-pl-06',584100000],['ita-1-08',537500000],['ger-1-02',531300000],
 ['esp-1-02',454500000],['eng-pl-03',450200000],['ita-1-12',410400000],
 ['ita-1-09',401700000],['eng-pl-17',398400000],['ger-1-04',296300000],
 ['eu-por-benfica',283400000],['eng-ch-22',276000000]
];
for(const [id,revenue] of realCases){
 const club=world.clubs.find(item=>item.id===id);assert(club,'Missing benchmark club '+id);
 const profile=context.tfClubFinanceBaseRevenue(club);
 assert.equal(profile.reportedRevenue,revenue,'Incorrect reported benchmark for '+id);
 assert.equal(profile.confidence,'reported','Reported club must carry reported source confidence.');
 assert.equal(profile.annualRevenue,Math.round(revenue*(Number(club.tier)>=2?.58:1)),'Displayed annual revenue must match the published figure (or second-tier adjustment) for '+id);
}
const westHam=world.clubs.find(c=>c.id==='eng-ch-22');
assert(context.tfClubFinanceBaseRevenue(westHam).annualRevenue<276000000,'Second-tier revenue must be adjusted from its previous top-flight disclosure.');
const city=world.clubs.find(c=>c.id==='eng-pl-15');
const cityAccount=state.transferAI.clubFinances[city.id];
const indexedRosters=context.tfClubFinanceBuildRosterIndex(state.players);
const directRoster=context.tfClubFinanceRosterMetrics('eng-pl-15');
const indexedRoster=context.tfClubFinanceRosterMetrics('eng-pl-15',indexedRosters);
assert.equal(indexedRoster.players,directRoster.players,'Indexed roster count must match the original per-club calculation.');
assert.equal(indexedRoster.weeklyPayroll,directRoster.weeklyPayroll,'Indexed weekly payroll must match the original calculation.');
assert.equal(indexedRoster.annualPlayerWages,directRoster.annualPlayerWages,'Indexed annual wages must match the original calculation.');
assert.equal(cityAccount.annualPlayerWages,4160013,'Annual payroll must use the unrounded weekly total before rounding the year.');
assert.equal(indexedRoster.squadMarketValue,directRoster.squadMarketValue,'Indexed squad value must match the original calculation.');

assert(cityAccount.annualPlayerWages>=4160000,'Current player wage commitments must be included in annual payroll.');
assert(cityAccount.cashBalance>0&&cityAccount.debtBalance>0,'AI club accounts need separate liquidity and debt.');
assert.equal(state.transferAI.clubBudgets[city.id],cityAccount.transferBudget,'The world budget index must match the club-specific finance account.');
assert(cityAccount.transferBudget>0&&cityAccount.transferBudget<=cityAccount.annualTransferAllowance,'A migrated transfer budget must stay within its annual allowance and available liquidity.');
const modeledClub=world.clubs.find(c=>c.id==='eng-pl-01');
assert.equal(context.tfClubFinanceBaseRevenue(modeledClub).confidence,'estimated','Clubs without audited benchmark data must be marked as estimated.');
cityAccount.annualWageBudget=9000000;
const affordable={id:'affordable-target',age:22,ca:60,pa:100};
assert.equal(context.tfClubFinanceCanBuy(city,affordable,100000),true,'An affordable transfer within wage room should pass.');
const unaffordable={id:'unaffordable-target',age:22,ca:200,pa:200};
assert.equal(context.tfClubFinanceCanBuy(city,unaffordable,100000),false,'A transfer that breaches payroll headroom must fail.');
const beforeCash=cityAccount.cashBalance,beforeBudget=state.transferAI.clubBudgets[city.id];
context.tfClubFinanceRecordTransfer(city.id,-1000000,affordable,2500000);
assert.equal(cityAccount.cashBalance,beforeCash-1000000,'Transfer spending must reduce club cash.');
assert.equal(state.transferAI.clubBudgets[city.id],beforeBudget-1000000,'Transfer spending must reduce transfer funds.');
assert.equal(cityAccount.annualTransferSpend,1000000,'Transfer spend must be tracked seasonally.');
const settled=context.tfClubFinanceSettleWorldMonth('2026-07');
assert.equal(settled,world.clubs.length-1,'All AI clubs must complete their monthly financial settlement.');
assert.equal(context.tfClubFinanceSettleWorldMonth('2026-07'),0,'A club must not be settled twice for the same month.');
assert(state.transferAI.clubFinances[city.id].lastMonthlyStatement,'AI club monthly statements must persist.');
assert(context.tfClubFinanceSnapshot(city).transferBudget>=0,'Transfer funds cannot become negative.');
const previousAllowance=Number(cityAccount.annualTransferAllowance)||0;
state.transferAI.clubBudgets[city.id]=1000;cityAccount.transferBudget=1000;
state.date='2027-07-01';context.tfClubFinanceEnsureWorld();
assert.equal(state.transferAI.budgetSeason,'2027','The finance model must advance club budgets to the new season.');
assert(state.transferAI.clubBudgets[city.id]>1000&&state.transferAI.clubBudgets[city.id]<=previousAllowance,'The next season must replenish the AI transfer budget within its allowance.');
assert.equal(cityAccount.annualTransferSpend,0,'Season rollover must reset transfer spending.');
assert.equal(cityAccount.annualTransferIncome,0,'Season rollover must reset transfer income.');
console.log('WORLD CLUB FINANCE TEST PASSED: reported revenue anchors, estimated club accounts, debt, liquidity, payroll, transfer constraints and monthly AI settlements.');
