(function(global){
'use strict';
const game=global.TFGame;
if(!game||!game.state||typeof game.getWorld!=='function')throw new Error('TacticForge game API is required for the academy module.');
const doc=global.document;
const BANDS=[
 {id:'u15',label:'U15',ages:[14,15],description:'Базовое техническое развитие'},
 {id:'u17',label:'U17',ages:[16,17],description:'Тактическая и физическая подготовка'},
 {id:'u19',label:'U19',ages:[18,19],description:'Подготовка к взрослому футболу'},
 {id:'u21',label:'U21',ages:[20,21],description:'Переход в первую команду'}
];
const POSITIONS=[
 ['GK'],['RB','CB','LB'],['CB','DM'],['LB','LM'],['RB','RM'],['DM','CM'],
 ['CM','AM'],['CM','DM'],['AM','LW','RW'],['RW','ST'],['LW','ST'],['ST','CF']
];
const FIRST_NAMES=['Liam','Noah','Oliver','Mateo','Lucas','Ethan','Leo','Theo','Hugo','Milan','Adam','Daniel','Alex','Nico','Rayan','Ibrahim','Yusuf','Oscar','Felix','Arthur','Jan','Marek','Ivan','Davit','Marco','Andrea','Lorenzo','Enzo','Hector','Diego','Pablo','Iker','Sergio','Joao','Rafael','Tiago','Antoine','Louis','Mathis','Elias','Jonas','Emil','Erik','Oskar','Artem','Maksim','Amir','Samir','Tariq'];
const SURNAMES=['Smith','Brown','Wilson','Taylor','Walker','Bennett','Reed','Parker','Carter','Miller','Novak','Kovac','Petrov','Ivanov','Santos','Silva','Costa','Rossi','Bianchi','Romano','Garcia','Lopez','Moreno','Ruiz','Martin','Dubois','Moreau','Laurent','Schmidt','Weber','Fischer','Meyer','Wagner','Hansen','Larsen','Nielsen','Andersson','Berg','Khan','Ali','Diallo','Traore','Mensah','Okafor','Popescu','Ionescu','Jovanovic','Markovic','Keller','Baumann'];
const NATIONS={
 ENG:['Англия','Шотландия','Уэльс','Ирландия'],ESP:['Испания','Аргентина','Уругвай','Бразилия'],
 GER:['Германия','Австрия','Швейцария','Дания'],ITA:['Италия','Франция','Бразилия','Аргентина'],
 FRA:['Франция','Сенегал','Алжир','Марокко'],POR:['Португалия','Бразилия','Ангола','Мозамбик'],
 SCO:['Шотландия','Англия','Ирландия','Уэльс'],NED:['Нидерланды','Суринам','Бельгия','Гана'],
 AUT:['Австрия','Германия','Хорватия','Сербия'],BEL:['Бельгия','Конго','Марокко','Франция'],
 GRE:['Греция','Албания','Сербия','Кипр'],DEN:['Дания','Швеция','Норвегия','Исландия'],
 TUR:['Турция','Германия','Нидерланды','Азербайджан'],SRB:['Сербия','Черногория','Босния и Герцеговина','Хорватия'],
 CRO:['Хорватия','Босния и Герцеговина','Сербия','Словения']
};
const FOCUS={
 technical:['passing','dribbling','firstTouch','technique'],
 tactical:['vision','decisions','positioning','anticipation'],
 physical:['pace','acceleration','stamina','strength','agility'],
 attacking:['finishing','composure','longShots','offTheBall'],
 defending:['tackling','marking','positioning','heading'],
 goalkeeper:['reflexes','handling','oneOnOnes','aerialReach','commandOfArea']
};
const FOCUS_LABELS={technical:'Техника',tactical:'Тактика',physical:'Физическая подготовка',attacking:'Атака',defending:'Оборона',goalkeeper:'Вратари'};
const ATTRIBUTE_LABELS={passing:'Пас',dribbling:'Дриблинг',firstTouch:'Первое касание',technique:'Техника',vision:'Видение',decisions:'Решения',positioning:'Позиционирование',anticipation:'Предугадывание',pace:'Скорость',acceleration:'Ускорение',stamina:'Выносливость',strength:'Сила',agility:'Ловкость',finishing:'Завершение',composure:'Хладнокровие',longShots:'Удары издали',offTheBall:'Игра без мяча',tackling:'Отбор',marking:'Опека',heading:'Игра головой',reflexes:'Реакция',handling:'Ловля мяча',oneOnOnes:'Игра один на один',aerialReach:'Игра на выходах',commandOfArea:'Контроль штрафной'};
let activeBand='u15',selectedClubId=null;
function currentState(){return game.state;}
function world(){return game.getWorld();}
function clamp(value,min,max){return Math.max(min,Math.min(max,value));}
function hash(value){let h=2166136261;const text=String(value);for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619);return h>>>0;}
function random(seed){return(hash(seed)%100000)/100000;}
function seasonOf(state){return Number(state.seasonYear)||Number(String(state.date||'2026-07-01').slice(0,4))||2026;}
function bandForAge(age){const value=Number(age)||0;if(value<=15)return'u15';if(value<=17)return'u17';if(value<=19)return'u19';if(value<=21)return'u21';return'graduate';}
function clubLevel(club){
 const reputation=clamp(Number(club&&club.reputation)||Number(club&&club.strength)||45,30,100);
 return clamp(1+Math.floor((reputation-30)/15),1,5);
}
function baseBudget(state,club,academy){
 const account=state.transferAI&&state.transferAI.clubFinances&&state.transferAI.clubFinances[String(club.id)];
 const revenue=Math.max(1000000,Number(account&&account.annualRevenue)||Number(academy.estimatedRevenue)||18000000);
 const level=clamp(Number(academy.level)||clubLevel(club),1,5);
 const facility=clamp(Number(academy.facilityQuality)||8,1,20);
 const coaching=clamp(Number(academy.coachingQuality)||8,1,20);
 return Math.max(18000,Math.round(revenue*(.0009+level*.00042+Math.max(0,facility-8)*.000025+Math.max(0,coaching-8)*.000015)));
}
function defaultAcademy(club,state){
 const level=clubLevel(club);
 const seed=hash(String(club.id)+':academy-profile');
 const facility=clamp(5+level*2+(seed%4),1,20);
 const coaching=clamp(5+level*2+(Math.floor(seed/11)%4),1,20);
 const recruitment=clamp(4+level*3+(Math.floor(seed/19)%4),1,20);
 const academy={
  version:1,clubId:String(club.id),level:level,category:level>=5?'Элитная':level>=4?'Сильная':level>=3?'Региональная':level>=2?'Базовая':'Начальная',
  facilityQuality:facility,coachingQuality:coaching,recruitmentQuality:recruitment,
  reach:level>=5?'Международный':level>=4?'Национальный':level>=3?'Региональный':'Местный',
  focus:'technical',annualBudget:0,annualSpent:0,budgetYear:seasonOf(state),
  totalGraduates:0,totalPromotions:0,lastIntakeSeason:0,lastIntakeCount:0,lastWeeklyDate:'',
  lastMonthlyCostMonth:'',squadIds:{u15:[],u17:[],u19:[],u21:[]},
  directorName:FIRST_NAMES[seed%FIRST_NAMES.length]+' '+SURNAMES[Math.floor(seed/7)%SURNAMES.length],
  directorAbility:clamp(7+level*2+(Math.floor(seed/17)%4),1,20),
  initialized:false
 };
 academy.annualBudget=baseBudget(state,club,academy);
 return academy;
}
function playerAttributeKeys(state){
 const sample=(state.players||[]).find(function(player){return player&&player.attributes&&Object.keys(player.attributes).length;});
 return sample?Object.keys(sample.attributes):[
  'crossing','finishing','heading','longShots','marking','passing','tackling','technique','dribbling',
  'firstTouch','freeKickTaking','longThrows','penaltyTaking','corners','aggression','anticipation',
  'bravery','composure','concentration','decisions','determination','flair','leadership','offTheBall',
  'positioning','teamwork','vision','workRate','acceleration','agility','balance','jumping','naturalFitness',
  'pace','stamina','strength','handling','reflexes','oneOnOnes','aerialReach','commandOfArea','communication','kicking','throwing'
 ];
}
function createProspect(state,club,academy,year,band,index){
 const ageRange=BANDS.find(function(item){return item.id===band;}).ages;
 const seed=String(club.id)+':youth:'+year+':'+band+':'+index;
 const age=ageRange[hash(seed+':age')%ageRange.length];
 const level=clamp(Number(academy.level)||1,1,5),reputation=clamp(Number(club.reputation)||Number(club.strength)||50,30,100);
 const positionSet=POSITIONS[hash(seed+':position')%POSITIONS.length].slice();
 const primary=positionSet[0];
 const ca=clamp(Math.round(31+level*4.4+reputation*.075+random(seed+':ca')*13),28,78);
 let pa=clamp(ca+Math.round(13+random(seed+':pa')*38+level*2),ca,190);
 const starChance=.012+level*.009;
 const elite=random(seed+':elite')<starChance;
 if(elite)pa=clamp(pa+Math.round(18+random(seed+':elite-gap')*22),ca,195);
 const attributes={};
 playerAttributeKeys(state).forEach(function(key,i){
  let base=ca/10+random(seed+':attr:'+key+':'+i)*5-2.5;
  if(primary==='GK'&&['handling','reflexes','oneOnOnes','aerialReach','commandOfArea','kicking'].includes(key))base+=2;
  if(primary!=='GK'&&['handling','reflexes','oneOnOnes','aerialReach','commandOfArea','kicking'].includes(key))base-=2;
  attributes[key]=clamp(Math.round(base),0,20);
 });
 const group=primary==='GK'?'GK':(['CB','RB','LB','RWB','LWB'].includes(primary)?'DF':(['ST','CF','LW','RW'].includes(primary)?'FW':'MF'));
 const countryNames=NATIONS[String(club.countryCode||'').toUpperCase()]||[club.country||'Международный'];
 const first=FIRST_NAMES[hash(seed+':first')%FIRST_NAMES.length];
 const last=SURNAMES[hash(seed+':last')%SURNAMES.length];
 const weeklyWage=Math.max(100,Math.round(ca*ca*.15));
 const marketValue=Math.max(5000,Math.round(ca*ca*350*(1+Math.max(0,pa-ca)*.006)));
 return{
  id:'academy-'+String(club.id)+'-'+year+'-'+band+'-'+index,
  name:first+' '+last,clubId:String(club.id),clubName:club.name,age:age,
  nationality:countryNames[hash(seed+':nation')%countryNames.length],
  positions:positionSet,primaryPosition:primary,group:group,ca:ca,pa:pa,attributes:attributes,
  weeklyWage:weeklyWage,marketValue:marketValue,
  contractUntil:String(year+2+hash(seed+':contract')%3)+'-06-30',
  trainingXP:0,academyXP:random(seed+':xp')*.35,
  source:'TacticForge Youth Academy',isReal:false,isAcademyPlayer:true,
  academyClubId:String(club.id),academyBand:band,academyJoinedSeason:year,
  academyEliteProspect:elite,academyStatus:'prospect',listed:false,
  seasonStats:{appearances:0,goals:0,assists:0,xG:0,xA:0,averageRating:null}
 };
}
function addProspect(state,club,academy,year,band,index){
 const id='academy-'+String(club.id)+'-'+year+'-'+band+'-'+index;
 if(state.players.some(function(player){return player&&String(player.id)===id;}))return null;
 const player=createProspect(state,club,academy,year,band,index);
 state.players.push(player);
 return player;
}
function syncSquads(state,club,academy){
 const squads={u15:[],u17:[],u19:[],u21:[]};
 (state.players||[]).forEach(function(player){
  if(!player||!player.isAcademyPlayer||String(player.academyClubId||player.clubId)!==String(club.id))return;
  const band=bandForAge(player.age);
  if(band==='graduate'){player.isAcademyPlayer=false;player.academyStatus='graduated';player.academyGraduated=true;return;}
  player.academyClubId=String(club.id);player.academyBand=band;
  squads[band].push(String(player.id));
 });
 academy.squadIds=squads;
 return squads;
}
function ensure(target){
 const state=target||currentState(),clubs=world().clubs||[];
 if(!state||!Array.isArray(state.players))return null;
 if(!state.academies||typeof state.academies!=='object')state.academies={};
 const year=seasonOf(state);
 clubs.forEach(function(club){
  if(!club||!club.id)return;
  const id=String(club.id);
  let academy=state.academies[id];
  if(!academy||typeof academy!=='object')academy=state.academies[id]=defaultAcademy(club,state);
  const defaults=defaultAcademy(club,state);
  ['level','category','facilityQuality','coachingQuality','recruitmentQuality','reach','focus','annualBudget','annualSpent','budgetYear','totalGraduates','totalPromotions','lastIntakeSeason','lastIntakeCount','lastWeeklyDate','lastMonthlyCostMonth','directorName','directorAbility','initialized'].forEach(function(key){
   if(academy[key]===undefined||academy[key]===null)academy[key]=defaults[key];
  });
  academy.clubId=id;
  academy.level=clamp(Number(academy.level)||defaults.level,1,5);
  academy.facilityQuality=clamp(Number(academy.facilityQuality)||defaults.facilityQuality,1,20);
  academy.coachingQuality=clamp(Number(academy.coachingQuality)||defaults.coachingQuality,1,20);
  academy.recruitmentQuality=clamp(Number(academy.recruitmentQuality)||defaults.recruitmentQuality,1,20);
  academy.focus=FOCUS[academy.focus]?academy.focus:'technical';
  if(!Number.isFinite(Number(academy.annualBudget))||Number(academy.annualBudget)<=0)academy.annualBudget=baseBudget(state,club,academy);
  let existing=state.players.filter(function(player){return player&&player.isAcademyPlayer&&String(player.academyClubId||player.clubId)===id;});
  if(!academy.initialized){
   if(existing.length===0){
    BANDS.forEach(function(band){for(let i=0;i<3;i++)addProspect(state,club,academy,year,band.id,i);});
   }else{
    existing.forEach(function(player){player.academyClubId=id;player.academyBand=bandForAge(player.age);});
   }
   academy.initialized=true;
   academy.lastIntakeSeason=year;
   academy.lastIntakeCount=12;
  }
  if(!Number(academy.lastIntakeSeason))academy.lastIntakeSeason=year;
  if(String(academy.budgetYear)!==String(year)){academy.budgetYear=year;academy.annualSpent=0;academy.lastMonthlyCostMonth='';}
  academy.category=academy.level>=5?'Элитная':academy.level>=4?'Сильная':academy.level>=3?'Региональная':academy.level>=2?'Базовая':'Начальная';
  academy.reach=academy.level>=5?'Международный':academy.level>=4?'Национальный':academy.level>=3?'Региональный':'Местный';
  academy.squadIds=academy.squadIds&&typeof academy.squadIds==='object'?academy.squadIds:{};
  syncSquads(state,club,academy);
 });
 return state.academies;
}
function intakeSize(academy){
 const quality=clamp(Number(academy&&academy.recruitmentQuality)||8,1,20);
 return clamp(3+Math.floor(Math.max(0,quality-8)/4),3,6);
}
function focusKeys(player,focus){
 const keys=FOCUS[focus]||FOCUS.technical;
 const available=keys.filter(function(key){return player.attributes&&Number.isFinite(Number(player.attributes[key]))&&Number(player.attributes[key])<20;});
 if(available.length)return available;
 return Object.keys(player.attributes||{}).filter(function(key){return Number.isFinite(Number(player.attributes[key]))&&Number(player.attributes[key])<20;});
}
function recalcValue(player){
 const gap=Math.max(0,Number(player.pa)-Number(player.ca));
 player.marketValue=Math.max(5000,Math.round(Number(player.ca||1)*Number(player.ca||1)*350*(1+gap*.006)));
}
function processWeekly(date){
 const state=currentState();
 if(!state||!Array.isArray(state.players))return{improved:0,participants:0};
 if(new Date(String(date)+'T12:00:00Z').getUTCDay()!==1)return{improved:0,participants:0};
 if(String(state.academyLastWeeklyDate||'')===String(date))return{improved:0,participants:0};
 state.academyLastWeeklyDate=String(date);
 ensure(state);
 let improved=0,participants=0;
 const clubs=new Map(world().clubs.map(function(club){return[String(club.id),club];}));
 state.players.forEach(function(player){
  if(!player||!player.isAcademyPlayer||player.retired)return;
  const club=clubs.get(String(player.academyClubId||player.clubId)),academy=state.academies[String(player.academyClubId||player.clubId)];
  if(!club||!academy||Number(player.ca)>=Number(player.pa)||Number(player.age)>21)return;
  if(Number(player.injuryDays)>0||Number(player.fatigue)>94)return;
  const band=bandForAge(player.age),ageFactor=band==='u15'?1.18:band==='u17'?1.05:band==='u19'?.88:.72;
  const qualityFactor=.72+(Number(academy.coachingQuality)||8)*.018+(Number(academy.facilityQuality)||8)*.012;
  const focus=FOCUS[player.academyTrainingFocus]?player.academyTrainingFocus:(academy.focus||'technical');
  const focusMultiplier=focus==='physical'&&band==='u15'?.92:1;
  const staffMultiplier=global.TFStaff&&typeof global.TFStaff.academyTrainingModifier==='function'?global.TFStaff.academyTrainingModifier(player.academyClubId||player.clubId,player.age):1;
  player.academyXP=(Number(player.academyXP)||0)+(.075*ageFactor*qualityFactor*focusMultiplier*staffMultiplier);
  participants++;
  if(player.academyXP>=1){
   const keys=focusKeys(player,focus);
   if(keys.length){
    const seed=hash(String(player.id)+':academy-session:'+date);
    const key=keys[seed%keys.length];
    const previousAttribute=Number(player.attributes[key])||0,previousCA=Number(player.ca)||0;
    player.attributes[key]=clamp(previousAttribute+1,0,20);
    player.ca=Math.min(Number(player.pa),previousCA+1);
    player.academyXP-=1;player.academyLastImprovement=date;player.academyLastImprovementAttribute=key;
    if(!Array.isArray(player.academyDevelopmentHistory))player.academyDevelopmentHistory=[];
    player.academyDevelopmentHistory.push({date:date,focus:focus,attribute:key,from:previousAttribute,to:Number(player.attributes[key]),caBefore:previousCA,caAfter:Number(player.ca)});
    if(player.academyDevelopmentHistory.length>10)player.academyDevelopmentHistory.splice(0,player.academyDevelopmentHistory.length-10);
    recalcValue(player);improved++;
   }else player.academyXP=0;
  }
 });
 return{improved:improved,participants:participants};
}
function onSeasonRollover(nextYear){
 const state=currentState();if(!state)return 0;
 ensure(state);
 const year=Number(nextYear)||seasonOf(state),clubs=new Map(world().clubs.map(function(club){return[String(club.id),club];}));
 let intake=0;
 state.players.forEach(function(player){
  if(!player||!player.isAcademyPlayer)return;
  const band=bandForAge(player.age);
  if(band==='graduate'){
   player.isAcademyPlayer=false;player.academyStatus='graduated';player.academyGraduated=true;
   player.academyGraduatedDate=String(year)+'-07-01';
   const academy=state.academies[String(player.academyClubId||player.clubId)];
   if(academy)academy.totalGraduates=(Number(academy.totalGraduates)||0)+1;
  }else player.academyBand=band;
 });
 world().clubs.forEach(function(club){
  const academy=state.academies[String(club.id)];
  if(!academy||Number(academy.lastIntakeSeason)>=year)return;
  const intakeCount=intakeSize(academy);
  let clubIntake=0;
  for(let i=0;i<intakeCount;i++)if(addProspect(state,club,academy,year,'u15',i)){intake++;clubIntake++;}
  academy.lastIntakeSeason=year;academy.lastIntakeCount=clubIntake;academy.budgetYear=year;academy.annualSpent=0;academy.lastMonthlyCostMonth='';
  academy.annualBudget=baseBudget(state,club,academy);
 });
 ensure(state);
 return intake;
}
function monthlyCost(clubId,month){
 const state=currentState();if(!state)return 0;
 if(!state.academies||!state.academies[String(clubId)])ensure(state);
 const academy=state.academies[String(clubId)];
 if(!academy)return 0;
 const key=String(month||state.date||'').slice(0,7);
 if(!/^\d{4}-\d{2}$/.test(key)||academy.lastMonthlyCostMonth===key)return 0;
 const year=Number(key.slice(0,4));
 if(Number(academy.budgetYear)!==year){academy.budgetYear=year;academy.annualSpent=0;academy.lastMonthlyCostMonth='';}
 const amount=Math.max(0,Math.round(Number(academy.annualBudget||0)/12));
 academy.annualSpent=Math.round((Number(academy.annualSpent)||0)+amount);
 academy.lastMonthlyCostMonth=key;
 return amount;
}
function getPlayers(clubId,band){
 const state=currentState();if(!state)return[];
 if(!state.academies||!state.academies[String(clubId)])ensure(state);
 return state.players.filter(function(player){
  return player&&player.isAcademyPlayer&&String(player.academyClubId||player.clubId)===String(clubId)&&(!band||bandForAge(player.age)===band);
 }).sort(function(a,b){return Number(b.pa)-Number(b.ca)-(Number(a.pa)-Number(a.ca))||Number(a.age)-Number(b.age)||String(a.name).localeCompare(String(b.name));});
}
function financeAccountForManaged(state){
 const id=String(state.managedClubId||''),account=state.transferAI&&state.transferAI.clubFinances&&state.transferAI.clubFinances[id];
 if(account){account.cashBalance=Math.round(Number(state.cash)||0);account.transferBudget=account.cashBalance;}
 if(state.transferAI&&state.transferAI.clubBudgets)state.transferAI.clubBudgets[id]=Math.round(Number(state.cash)||0);
}
function recordInvestment(state,description,amount){
 const value=Math.round(Number(amount)||0);
 if(!value||Number(state.cash)<value)return false;
 state.cash=Math.round(Number(state.cash)-value);financeAccountForManaged(state);
 if(!state.finance||typeof state.finance!=='object')state.finance={transactions:[],monthlyStatements:[],lastSettledMonth:''};
 if(!Array.isArray(state.finance.transactions))state.finance.transactions=[];
 state.finance.transactions.unshift({date:state.date,category:'Молодёжная академия',description:description,amount:-value});
 state.finance.transactions=state.finance.transactions.slice(0,160);
 return true;
}
function upgradeFacility(){
 const state=currentState();ensure(state);
 const academy=state.academies[String(state.managedClubId)];
 if(!academy||academy.facilityQuality>=20)return false;
 const next=academy.facilityQuality+1,cost=next*125000;
 if(!recordInvestment(state,'Модернизация базы академии · уровень '+next,cost))return false;
 academy.facilityQuality=next;academy.annualBudget=baseBudget(state,world().clubs.find(c=>String(c.id)===String(state.managedClubId)),academy);
 if(typeof game.save==='function')game.save();render();return true;
}
function upgradeRecruitment(){
 const state=currentState();ensure(state);
 const academy=state.academies[String(state.managedClubId)];
 if(!academy||academy.recruitmentQuality>=20)return false;
 const next=academy.recruitmentQuality+1,cost=next*95000;
 if(!recordInvestment(state,'Расширение сети поиска талантов · уровень '+next,cost))return false;
 academy.recruitmentQuality=next;academy.annualBudget=baseBudget(state,world().clubs.find(c=>String(c.id)===String(state.managedClubId)),academy);
 if(typeof game.save==='function')game.save();render();return true;
}
function setFocus(focus){
 const state=currentState();ensure(state);
 const academy=state.academies[String(state.managedClubId)];
 if(!academy||!FOCUS[focus])return false;
 academy.focus=focus;if(typeof game.save==='function')game.save();render();return true;
}
function setPlayerFocus(playerId,focus){
 const state=currentState();ensure(state);
 const player=state.players.find(function(item){return item&&String(item.id)===String(playerId);});
 if(!player||!player.isAcademyPlayer||String(player.academyClubId||player.clubId)!==String(state.managedClubId))return false;
 if(focus==='academy'||focus==='')delete player.academyTrainingFocus;
 else if(FOCUS[focus])player.academyTrainingFocus=focus;
 else return false;
 if(typeof game.save==='function')game.save();render();return true;
}
function upgradeCoaching(){
 const state=currentState();ensure(state);
 const academy=state.academies[String(state.managedClubId)];
 if(!academy||academy.coachingQuality>=20)return false;
 const next=academy.coachingQuality+1,cost=next*145000;
 if(!recordInvestment(state,'Усиление тренерского штаба академии · уровень '+next,cost))return false;
 academy.coachingQuality=next;
 academy.annualBudget=baseBudget(state,world().clubs.find(function(club){return String(club.id)===String(state.managedClubId);}),academy);
 if(typeof game.save==='function')game.save();render();return true;
}
function promote(playerId){
 const state=currentState();ensure(state);
 const player=state.players.find(function(item){return item&&String(item.id)===String(playerId);});
 if(!player||!player.isAcademyPlayer||String(player.academyClubId||player.clubId)!==String(state.managedClubId)||Number(player.age)<16)return false;
 const seniorSquadSize=state.players.filter(function(item){return item&&item.clubId===state.managedClubId&&!item.retired&&!item.isAcademyPlayer;}).length;
 if(seniorSquadSize>=30)return false;
 player.isAcademyPlayer=false;player.academyStatus='first-team';player.academyPromotedDate=state.date;
 player.academyGraduated=true;
 player.weeklyWage=Math.max(Number(player.weeklyWage)||0,Math.round(Number(player.ca||30)*Number(player.ca||30)*.22));
 player.contractUntil=String(Number(String(state.date).slice(0,4))+3)+'-06-30';
 const academy=state.academies[String(state.managedClubId)];
 academy.totalPromotions=(Number(academy.totalPromotions)||0)+1;
 if(typeof game.save==='function')game.save();
 render();
 if(typeof game.openPlayerProfile==='function')game.openPlayerProfile(player.id);
 return true;
}
function esc(value){
 return String(value===undefined||value===null?'':value).replace(/[&<>"']/g,function(char){
  return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char];
 });
}
function money(value){
 const amount=Math.max(0,Number(value)||0);
 if(amount>=1000000000)return'€'+(amount/1000000000).toFixed(2)+' млрд';
 if(amount>=1000000)return'€'+(amount/1000000).toFixed(1)+' млн';
 if(amount>=1000)return'€'+Math.round(amount/1000)+' тыс.';
 return'€'+Math.round(amount).toLocaleString('ru-RU');
}
function render(){
 const root=doc&&doc.getElementById('academyPage');
 if(!root)return;
 const state=currentState();if(!state)return;
 ensure(state);
 const clubs=world().clubs||[];
 if(!selectedClubId||!clubs.some(function(club){return String(club.id)===String(selectedClubId);}))selectedClubId=String(state.managedClubId);
 const selected=clubs.find(function(club){return String(club.id)===String(selectedClubId);})||clubs[0];
 const academy=state.academies[String(selected.id)],players=getPlayers(selected.id,activeBand);
 const isManaged=String(selected.id)===String(state.managedClubId);
 const select=doc.getElementById('academyClubSelect');
 if(select){
  const value=selectedClubId;
  if(!select.dataset.ready){
   select.innerHTML=clubs.slice().sort(function(a,b){return String(a.name).localeCompare(String(b.name),'ru');}).map(function(club){
    return'<option value="'+esc(club.id)+'">'+esc(club.name)+'</option>';
   }).join('');
   select.dataset.ready='1';
   select.onchange=function(){selectedClubId=select.value;render();};
  }
  select.value=value;
 }
 const title=doc.getElementById('academyClubTitle');if(title)title.textContent=selected.name;
 const level=doc.getElementById('academyLevel');if(level)level.textContent=academy.category+' · '+academy.level+'/5';
 const youthCount=state.players.filter(function(player){return player&&player.isAcademyPlayer&&String(player.academyClubId||player.clubId)===String(selected.id);}).length;
 const summary=doc.getElementById('academyYouthCount');if(summary)summary.textContent=String(youthCount);
 const budget=doc.getElementById('academyBudget');if(budget)budget.textContent=money(academy.annualBudget);
 const quality=doc.getElementById('academyFacility');if(quality)quality.textContent=academy.facilityQuality+'/20';
 const coach=doc.getElementById('academyCoaching');if(coach)coach.textContent=academy.coachingQuality+'/20';
 const reach=doc.getElementById('academyReach');if(reach)reach.textContent=academy.reach;
 const director=doc.getElementById('academyDirector');if(director)director.textContent=academy.directorName+' · '+academy.directorAbility+'/20';
 const spent=doc.getElementById('academySpent');if(spent)spent.textContent=money(academy.annualSpent)+' / '+money(academy.annualBudget);
 const promotionCount=doc.getElementById('academyPromotions');if(promotionCount)promotionCount.textContent=String(academy.totalPromotions||0);
 const focus=doc.getElementById('academyFocus');if(focus){focus.value=academy.focus||'technical';focus.disabled=!isManaged;focus.onchange=function(){setFocus(focus.value);};}
 const note=doc.getElementById('academyNotice');
 if(note)note.textContent=isManaged?'Управляй базой, развивай воспитанников и продвигай готовых игроков в первую команду.':'Просмотр академии соперника. Управление доступно только академией твоего клуба.';
 const upgradeFacility=doc.getElementById('academyUpgradeFacility');
 const upgradeCoachingButton=doc.getElementById('academyUpgradeCoaching');
 const upgradeRecruitment=doc.getElementById('academyUpgradeRecruitment');
 if(upgradeFacility){upgradeFacility.disabled=!isManaged||academy.facilityQuality>=20||Number(state.cash)<(academy.facilityQuality+1)*125000;upgradeFacility.textContent='Улучшить базу · '+money((academy.facilityQuality+1)*125000);upgradeFacility.onclick=upgradeFacilityAction;}
 if(upgradeCoachingButton){upgradeCoachingButton.disabled=!isManaged||academy.coachingQuality>=20||Number(state.cash)<(academy.coachingQuality+1)*145000;upgradeCoachingButton.textContent='Улучшить тренеров · '+money((academy.coachingQuality+1)*145000);upgradeCoachingButton.onclick=upgradeCoachingAction;}
 if(upgradeRecruitment){upgradeRecruitment.disabled=!isManaged||academy.recruitmentQuality>=20||Number(state.cash)<(academy.recruitmentQuality+1)*95000;upgradeRecruitment.textContent='Улучшить поиск · '+money((academy.recruitmentQuality+1)*95000);upgradeRecruitment.onclick=upgradeRecruitmentAction;}
 const tabs=doc.querySelectorAll('[data-academy-band]');
 tabs.forEach(function(button){
  button.classList.toggle('active',button.dataset.academyBand===activeBand);
  button.onclick=function(){activeBand=button.dataset.academyBand;render();};
 });
 const roster=doc.getElementById('academyRoster');
 if(roster){
  const seniorSquadSize=state.players.filter(function(item){return item&&item.clubId===state.managedClubId&&!item.retired&&!item.isAcademyPlayer;}).length;
  const seniorSquadFull=seniorSquadSize>=30;
  roster.innerHTML=players.map(function(player){
   const progress=Math.round(Number(player.ca)/Math.max(1,Number(player.pa))*100);
   const potential=Number(player.pa)-Number(player.ca);
   const prospect=player.academyEliteProspect?'Высокий потенциал':potential>=35?'Есть большой запас роста':potential>=18?'Перспективный':'Развивается';
   const canPromote=isManaged&&Number(player.age)>=16;
   const playerFocus=FOCUS[player.academyTrainingFocus]?player.academyTrainingFocus:'academy';
   const focusOptions=Object.keys(FOCUS).filter(function(key){return key!=='goalkeeper'||String(player.primaryPosition||'')==='GK';}).map(function(key){
    return'<option value="'+key+'"'+(playerFocus===key?' selected':'')+'>'+esc(FOCUS_LABELS[key])+'</option>';
   }).join('');
   const lastGrowth=player.academyLastImprovement
    ?'Последний рост: '+esc(ATTRIBUTE_LABELS[player.academyLastImprovementAttribute]||player.academyLastImprovementAttribute||'характеристика')+' · '+esc(player.academyLastImprovement)
    :'План применяется при еженедельном развитии';
   return'<article class="tf-academy-player">'+
    '<div class="tf-academy-player-head"><div><strong>'+esc(player.name)+'</strong><small>'+esc(player.primaryPosition||'Игрок')+' · '+Number(player.age)+' лет · '+esc(player.nationality||'')+'</small></div>'+
    '<span class="tf-academy-prospect">'+esc(prospect)+'</span></div>'+
    '<div class="tf-academy-player-progress"><div><span>Текущий уровень</span><b>CA '+Number(player.ca)+' / PA '+Number(player.pa)+'</b></div><i><span style="width:'+clamp(progress,0,100)+'%"></span></i></div>'+
    '<div class="tf-academy-player-plan"><label>Индивидуальный план<select data-academy-player-focus="'+esc(player.id)+'" '+(!isManaged?'disabled':'')+'><option value="academy"'+(playerFocus==='academy'?' selected':'')+'>Фокус академии</option>'+focusOptions+'</select></label><small>'+lastGrowth+'</small></div>'+
    '<div class="tf-academy-player-actions"><button type="button" class="secondary" data-academy-profile="'+esc(player.id)+'">Профиль</button>'+
    (canPromote?'<button type="button" data-academy-promote="'+esc(player.id)+'" '+(seniorSquadFull?'disabled title="В первой команде уже 30 игроков"':'')+'>'+(seniorSquadFull?'Лимит основы · 30/30':'В первую команду')+'</button>':'')+'</div></article>';
  }).join('')||'<div class="tf-academy-empty">В этой возрастной группе пока нет игроков.</div>';
  roster.querySelectorAll('[data-academy-player-focus]').forEach(function(select){select.onchange=function(){setPlayerFocus(select.dataset.academyPlayerFocus,select.value);};});
  roster.querySelectorAll('[data-academy-profile]').forEach(function(button){button.onclick=function(){if(typeof game.openPlayerProfile==='function')game.openPlayerProfile(button.dataset.academyProfile);};});
  roster.querySelectorAll('[data-academy-promote]').forEach(function(button){button.onclick=function(){promote(button.dataset.academyPromote);};});
 }
 const intake=doc.getElementById('academyLastIntake');if(intake)intake.textContent='Последний набор: '+academy.lastIntakeSeason+' · '+(Number(academy.lastIntakeCount)||0)+' игроков';
}
function upgradeFacilityAction(){upgradeFacility();}
function upgradeCoachingAction(){upgradeCoaching();}
function upgradeRecruitmentAction(){upgradeRecruitment();}
function seasonIntakeSummary(){const state=currentState();ensure(state);return world().clubs.reduce(function(total,club){return total+getPlayers(club.id).length;},0);}
ensure();
if(typeof game.save==='function')game.save();
global.TFAcademy={
 ensure:ensure,render:render,processWeekly:processWeekly,onSeasonRollover:onSeasonRollover,
 monthlyCost:monthlyCost,getPlayers:getPlayers,promote:promote,upgradeFacility:upgradeFacility,
 upgradeRecruitment:upgradeRecruitment,upgradeCoaching:upgradeCoaching,setFocus:setFocus,setPlayerFocus:setPlayerFocus,seasonIntakeSummary:seasonIntakeSummary,
 get state(){return currentState().academies;}
};
})(window);
