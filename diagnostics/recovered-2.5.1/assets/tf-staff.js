(function(global){
'use strict';
const game=global.TFGame;
if(!game||!game.state||typeof game.getWorld!=='function')throw new Error('TacticForge game API is required for the staff module.');
const doc=global.document;
const ROLES=[
 {id:'assistant',label:'Ассистент главного тренера',unit:'first-team',squad:'Первая команда',skill:'coaching',share:.0035},
 {id:'attacking',label:'Тренер по атаке',unit:'first-team',squad:'Первая команда',skill:'attacking',share:.0027},
 {id:'defensive',label:'Тренер по обороне',unit:'first-team',squad:'Первая команда',skill:'defending',share:.0027},
 {id:'goalkeeper',label:'Тренер вратарей',unit:'first-team',squad:'Первая команда',skill:'goalkeeping',share:.0022},
 {id:'fitness',label:'Тренер по физподготовке',unit:'first-team',squad:'Первая команда',skill:'fitness',share:.0027},
 {id:'analyst',label:'Тактический аналитик',unit:'first-team',squad:'Первая команда',skill:'analysis',share:.0020},
 {id:'setPiece',label:'Тренер стандартных положений',unit:'first-team',squad:'Первая команда',skill:'setPieces',share:.0018},
 {id:'youthDirector',label:'Руководитель развития молодёжи',unit:'academy',squad:'Академия',skill:'youthDevelopment',share:.0025},
 {id:'u15Coach',label:'Тренер U15',unit:'academy',squad:'U15',skill:'youthDevelopment',share:.0012},
 {id:'u17Coach',label:'Тренер U17',unit:'academy',squad:'U17',skill:'youthDevelopment',share:.0014},
 {id:'u19Coach',label:'Тренер U19',unit:'academy',squad:'U19',skill:'youthDevelopment',share:.0016},
 {id:'u21Coach',label:'Тренер U21',unit:'academy',squad:'U21',skill:'youthDevelopment',share:.0018}
];
const ROLE_BY_ID=Object.fromEntries(ROLES.map(function(role){return[role.id,role];}));
const FIRST=['Marco','Thomas','Daniel','Miguel','Luca','Andre','Martin','David','Rafael','Oliver','Stefan','Nicolas','Patrick','Javier','Matteo','Alexander','Leon','Milan','Erik','Jan','Marek','Ivan','Davit','Enzo','Hugo','Felix','Oscar','Amir','Samir','Louis','Antoine','Jonas','Emil','Artem','Yusuf','Noah','Theo','Elias','Rayan','Adam'];
const LAST=['Keller','Moreau','Bellini','Silva','Schneider','Martin','Romero','Fischer','Costa','Weber','Laurent','Muller','Novak','Petrov','Ivanov','Santos','Garcia','Lopez','Dubois','Hansen','Larsen','Nielsen','Andersson','Berg','Khan','Ali','Diallo','Mensah','Popescu','Jovanovic','Markovic','Baumann','Rossi','Bianchi'];
const NATIONS=['Англия','Испания','Германия','Италия','Франция','Португалия','Нидерланды','Шотландия','Дания','Сербия','Хорватия','Бельгия','Эстония','Россия','Бразилия','Аргентина'];
const SKILLS=['coaching','tactical','technical','attacking','defending','goalkeeping','fitness','analysis','setPieces','youthDevelopment','motivation','discipline'];
let selectedClubId=null,activeView='club';
function state(){return game.state;}
function world(){return game.getWorld();}
function clamp(value,min,max){return Math.max(min,Math.min(max,value));}
function hash(value){let h=2166136261;const s=String(value);for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0;}
function random(seed){return(hash(seed)%100000)/100000;}
function money(value){
 const amount=Math.max(0,Number(value)||0);
 if(amount>=1000000000)return'€'+(amount/1000000000).toFixed(2)+' млрд';
 if(amount>=1000000)return'€'+(amount/1000000).toFixed(1)+' млн';
 if(amount>=1000)return'€'+Math.round(amount/1000)+' тыс.';
 return'€'+Math.round(amount).toLocaleString('ru-RU');
}
function esc(value){return String(value===undefined||value===null?'':value).replace(/[&<>"']/g,function(ch){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];});}
function addYears(date,years){
 const value=new Date(String(date||state().date||'2026-07-01')+'T12:00:00Z');
 value.setUTCFullYear(value.getUTCFullYear()+Number(years||1));
 value.setUTCDate(value.getUTCDate()-1);
 return value.toISOString().slice(0,10);
}
function clubRevenue(clubId){
 const s=state(),account=s.transferAI&&s.transferAI.clubFinances&&s.transferAI.clubFinances[String(clubId)];
 if(account&&Number(account.annualRevenue)>0)return Number(account.annualRevenue);
 const club=(world().clubs||[]).find(function(item){return String(item.id)===String(clubId);});
 const tier=Number(club&&club.tier)||3,rep=Number(club&&(club.reputation||club.strength))||50;
 const base=tier===1?85000000:tier===2?26000000:14000000;
 return Math.max(3000000,Math.round(base*(.72+rep/250)));
}
function role(id){return ROLE_BY_ID[id]||null;}
function roleRating(coach,roleId){
 const definition=role(roleId);if(!coach||!definition)return 0;
 const attrs=coach.attributes||{},primary=Number(attrs[definition.skill])||Number(coach.rating)||50;
 return clamp(Math.round(primary*.7+(Number(attrs.coaching)||primary)*.3),1,100);
}
function qualification(definition,rating){
 if(definition.id==='goalkeeper')return rating>=82?'UEFA A · Goalkeeping':'UEFA B · Goalkeeping';
 if(definition.id==='fitness')return'Performance & Fitness Diploma';
 if(definition.id==='analyst')return'Performance Analysis Diploma';
 if(definition.unit==='academy')return rating>=82?'UEFA A · Youth':'UEFA B · Youth';
 return rating>=88?'UEFA Pro':rating>=73?'UEFA A':rating>=58?'UEFA B':'UEFA C';
}
function coachAttributes(seed,level,roleId){
 const attrs={};
 SKILLS.forEach(function(key,index){
  const base=Number(level)||60,bias=key===role(roleId).skill?10:key==='coaching'?5:0;
  attrs[key]=clamp(Math.round(base*.72+random(seed+':'+key+':'+index)*25-7+bias),25,99);
 });
 return attrs;
}
function makeCoach(id,roleId,club,seed,freeAgent){
 const definition=role(roleId),reputation=clamp(Number(club&&(club.reputation||club.strength))||55,25,100);
 const level=clamp(Math.round(42+reputation*.37+random(seed+':quality')*24),38,96);
 const attributes=coachAttributes(seed,level,roleId),rating=roleRating({attributes:attributes,rating:level},roleId);
 const age=freeAgent?33+hash(seed+':age')%30:35+hash(seed+':age')%24,experience=clamp(age-26,3,35);
 const wageBase=club?clubRevenue(club.id)*definition.share/52:0;
 const weeklyWage=freeAgent
  ?Math.max(180,Math.round((30000000*definition.share/52)*(.82+rating/220)))
  :Math.max(180,Math.round(wageBase*(.82+rating/220)));
 const first=FIRST[hash(seed+':first')%FIRST.length],last=LAST[hash(seed+':last')%LAST.length];
 const country=NATIONS[hash(seed+':nation')%NATIONS.length];
 return{
  id:String(id),name:first+' '+last,age:Number(age),nationality:country,
  role:roleId,roleLabel:definition.label,unit:definition.unit,squad:definition.squad,
  attributes:attributes,rating:rating,qualification:qualification(definition,rating),
  experience:experience,weeklyWage:weeklyWage,contractUntil:freeAgent?'':addYears(state().date||'2026-07-01',2+hash(seed+':term')%3),
  contractFrom:freeAgent?'':String(state().date||'2026-07-01'),
  clubId:freeAgent?'':String(club.id),clubName:freeAgent?'Свободный агент':String(club.name||''),
  status:freeAgent?'free':'employed',availableSince:freeAgent?String(state().date||'2026-07-01'):'',
  source:freeAgent?'Свободный рынок TacticForge':'Сгенерированный тренерский штаб'
 };
}
function pushHistory(type,coach,clubId,details){
 const s=state();if(!Array.isArray(s.staff.history))s.staff.history=[];
 const club=(world().clubs||[]).find(function(item){return String(item.id)===String(clubId);});
 s.staff.history.unshift({date:String(s.date||''),type:type,coachId:coach&&coach.id||'',coachName:coach&&coach.name||'',
  role:coach&&coach.role||'',roleLabel:coach&&coach.roleLabel||'',clubId:String(clubId||''),clubName:club&&club.name||'',details:String(details||'')});
 s.staff.history=s.staff.history.slice(0,160);
}
function ensure(target){
 const s=target||state(),clubs=world().clubs||[];if(!s||!Array.isArray(clubs))return null;
 if(!s.staff||typeof s.staff!=='object'||Array.isArray(s.staff))s.staff={version:1,members:[],freeAgents:[],history:[],lastProcessedDate:''};
 if(!Array.isArray(s.staff.members))s.staff.members=[];
 if(!Array.isArray(s.staff.freeAgents))s.staff.freeAgents=[];
 if(!Array.isArray(s.staff.history))s.staff.history=[];
 if(!s.staff.initializedClubs||typeof s.staff.initializedClubs!=='object')s.staff.initializedClubs={};
 const occupied=new Set();
 s.staff.members.forEach(function(coach){if(coach&&coach.clubId&&coach.role)occupied.add(String(coach.clubId)+':'+String(coach.role));});
 clubs.forEach(function(club){
  if(!club||!club.id)return;
  const clubKey=String(club.id),alreadyInitialized=s.staff.initializedClubs[clubKey]===true;
  ROLES.forEach(function(definition){
   const key=clubKey+':'+definition.id;
   if(occupied.has(key)||alreadyInitialized)return;
   const coach=makeCoach('coach-'+club.id+'-'+definition.id,definition.id,club,'club:'+club.id+':'+definition.id,false);
   s.staff.members.push(coach);occupied.add(key);
  });
  s.staff.initializedClubs[clubKey]=true;
 });
 ROLES.forEach(function(definition){
  for(let i=0;i<8;i++){
   const id='free-'+definition.id+'-'+i;
   if(s.staff.freeAgents.some(function(coach){return coach&&String(coach.id)===id;}))continue;
   const club={id:'free-market-'+definition.id+'-'+i,name:'Свободный рынок',reputation:53+(i%5)*5,strength:53+(i%5)*5};
   s.staff.freeAgents.push(makeCoach(id,definition.id,club,'free:'+definition.id+':'+i,true));
  }
 });
 s.staff.version=1;return s.staff;
}
function getMembers(clubId,unit){
 const s=state();ensure(s);
 return s.staff.members.filter(function(coach){return coach&&String(coach.clubId)===String(clubId)&&(!unit||coach.unit===unit);})
 .sort(function(a,b){const ar=ROLES.findIndex(function(item){return item.id===a.role;});const br=ROLES.findIndex(function(item){return item.id===b.role;});return ar-br||String(a.name).localeCompare(String(b.name));});
}
function getFreeAgents(roleId,search){
 const s=state();ensure(s);const q=String(search||'').trim().toLowerCase();
 return s.staff.freeAgents.filter(function(coach){
  if(!coach||coach.status!=='free'||(roleId&&roleId!=='all'&&coach.role!==roleId))return false;
  return !q||[coach.name,coach.nationality,coach.roleLabel,coach.qualification].join(' ').toLowerCase().includes(q);
 }).sort(function(a,b){return roleRating(b,b.role)-roleRating(a,a.role)||Number(a.weeklyWage)-Number(b.weeklyWage);});
}
function weeklyPayroll(clubId){return getMembers(clubId).reduce(function(total,coach){return total+Math.max(0,Number(coach.weeklyWage)||0);},0);}
function monthlyPayroll(clubId){return Math.round(weeklyPayroll(clubId)*52/12);}
function payrollCap(clubId){return Math.max(900,Math.round(clubRevenue(clubId)*.04/52));}
function averageRating(clubId){
 const members=getMembers(clubId);if(!members.length)return 0;
 return Math.round(members.reduce(function(total,coach){return total+roleRating(coach,coach.role);},0)/members.length);
}
function freeCoach(coach,clubId,reason){
 const s=state();coach.clubId='';coach.clubName='Свободный агент';coach.status='free';
 coach.contractFrom='';coach.contractUntil='';coach.availableSince=String(s.date||'');
 coach.weeklyWage=Math.max(180,Math.round((Number(coach.weeklyWage)||0)*.92));
 if(!s.staff.freeAgents.some(function(item){return item&&String(item.id)===String(coach.id);}))s.staff.freeAgents.push(coach);
 pushHistory(reason||'released',coach,clubId,reason==='expired'?'Контракт завершён':'Тренер покинул клуб');
}
function hireInternal(coach,clubId,years,replaceExisting,allowAI){
 const s=state(),club=(world().clubs||[]).find(function(item){return String(item.id)===String(clubId);});
 if(!coach||!club||(!allowAI&&String(clubId)!==String(s.managedClubId)))return false;
 const definition=role(coach.role);if(!definition)return false;
 const current=s.staff.members.find(function(item){return item&&String(item.clubId)===String(clubId)&&item.role===coach.role;});
 if(current&&!replaceExisting)return false;
 const salary=Math.max(180,Math.round(Number(coach.weeklyWage)||0));
 const currentPayroll=weeklyPayroll(clubId)-(current?Number(current.weeklyWage)||0:0);
 if(currentPayroll+salary>payrollCap(clubId))return false;
 if(current){
  s.staff.members=s.staff.members.filter(function(item){return item!==current;});
  freeCoach(current,clubId,'replaced');
 }
 s.staff.freeAgents=s.staff.freeAgents.filter(function(item){return item&&String(item.id)!==String(coach.id);});
 coach.clubId=String(clubId);coach.clubName=club.name;coach.status='employed';
 coach.contractFrom=String(s.date||'');coach.contractUntil=addYears(s.date||'2026-07-01',clamp(Number(years)||2,1,3));
 coach.weeklyWage=salary;coach.unit=definition.unit;coach.squad=definition.squad;
 coach.roleLabel=definition.label;coach.qualification=qualification(definition,roleRating(coach,coach.role));coach.availableSince='';
 s.staff.members.push(coach);
 pushHistory('hired',coach,clubId,'Контракт до '+coach.contractUntil+' · '+money(salary*52)+' в год');
 if(typeof game.save==='function')game.save();
 return true;
}
function hire(coachId,clubId,years,replaceExisting){
 const s=state();ensure(s);if(String(clubId||s.managedClubId)!==String(s.managedClubId))return false;
 const coach=s.staff.freeAgents.find(function(item){return item&&String(item.id)===String(coachId)&&item.status==='free';});
 if(!coach)return false;return hireInternal(coach,String(s.managedClubId),years,!!replaceExisting,false);
}
function fire(coachId){
 const s=state();ensure(s);
 const index=s.staff.members.findIndex(function(item){return item&&String(item.id)===String(coachId)&&String(item.clubId)===String(s.managedClubId);});
 if(index<0)return false;
 const coach=s.staff.members.splice(index,1)[0];freeCoach(coach,s.managedClubId,'fired');
 if(typeof game.save==='function')game.save();render();return true;
}
function renew(coachId,years){
 const s=state();ensure(s);
 const coach=s.staff.members.find(function(item){return item&&String(item.id)===String(coachId)&&String(item.clubId)===String(s.managedClubId);});
 if(!coach)return false;
 const duration=clamp(Number(years)||1,1,3),start=String(coach.contractUntil||s.date||'');
 coach.contractUntil=addYears(start,duration);coach.weeklyWage=Math.round((Number(coach.weeklyWage)||0)*1.05);
 pushHistory('renewed',coach,s.managedClubId,'Новый срок до '+coach.contractUntil);
 if(typeof game.save==='function')game.save();render();return true;
}
function processDay(date){
 const s=state();ensure(s);const day=String(date||s.date||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||String(s.staff.lastProcessedDate||'')>=day)return{expired:0,replaced:0};
 let expired=0,replaced=0;
 s.staff.members.slice().forEach(function(coach){
  if(!coach||!coach.contractUntil||String(coach.contractUntil)>=day)return;
  const clubId=String(coach.clubId||'');
  if(clubId!==String(s.managedClubId)){
   const candidate=getFreeAgents(coach.role).find(function(item){return weeklyPayroll(clubId)+Number(item.weeklyWage)<=payrollCap(clubId);});
   if(candidate){
    s.staff.members=s.staff.members.filter(function(item){return item!==coach;});
    freeCoach(coach,clubId,'expired');
    if(hireInternal(candidate,clubId,2,false,true))replaced++;
    expired++;
   }else{
    coach.contractUntil=addYears(day,1);coach.weeklyWage=Math.round((Number(coach.weeklyWage)||0)*1.03);
    pushHistory('renewed',coach,clubId,'Автоматическое продление контракта');
   }
  }else{
   s.staff.members=s.staff.members.filter(function(item){return item!==coach;});
   freeCoach(coach,clubId,'expired');expired++;
  }
 });
 s.staff.lastProcessedDate=day;return{expired:expired,replaced:replaced};
}
function staffForRole(clubId,roleId){return getMembers(clubId).find(function(coach){return coach.role===roleId;})||null;}
function trainingModifier(clubId,focus){
 const map={physical:['fitness','assistant'],recovery:['fitness'],attacking:['attacking','assistant'],defending:['defensive','assistant'],
  tactical:['assistant','analyst'],technical:['attacking','defensive','assistant'],goalkeeper:['goalkeeper'],setPieces:['setPiece']};
 const ids=map[focus]||['assistant'];
 const values=ids.map(function(id){const coach=staffForRole(clubId,id);return coach?roleRating(coach,id):58;});
 const average=values.reduce(function(total,value){return total+value;},0)/Math.max(1,values.length);
 return clamp(.95+(average-60)*.002,.90,1.10);
}
function academyTrainingModifier(clubId,age){
 const group=Number(age)<=15?'u15Coach':Number(age)<=17?'u17Coach':Number(age)<=19?'u19Coach':'u21Coach';
 const coach=staffForRole(clubId,group),director=staffForRole(clubId,'youthDirector');
 const values=[coach?roleRating(coach,group):58,director?roleRating(director,'youthDirector'):58];
 return clamp(.95+((values[0]+values[1])/2-60)*.002,.90,1.10);
}
function summary(clubId){
 const members=getMembers(clubId),occupied=new Set(members.map(function(coach){return coach.role;}));
 return{total:members.length,required:ROLES.length,vacancies:ROLES.length-members.length,
  weeklyPayroll:weeklyPayroll(clubId),monthlyPayroll:monthlyPayroll(clubId),averageRating:averageRating(clubId),
  freeAgents:state().staff.freeAgents.length,firstTeam:members.filter(function(coach){return coach.unit==='first-team';}).length,
  academy:members.filter(function(coach){return coach.unit==='academy';}).length,occupiedRoles:Array.from(occupied)};
}
function contractStatus(coach){
 const until=String(coach.contractUntil||'');if(!until)return'Без контракта';
 const days=Math.round((new Date(until+'T12:00:00Z')-new Date(String(state().date)+'T12:00:00Z'))/86400000);
 return days<0?'Истёк':days<=180?'Истекает через '+days+' дн.':'До '+until;
}
function managerMarkup(clubId){
 const manager=state().managers&&state().managers[String(clubId)];
 if(!manager)return'<div class="tf-staff-manager"><span>Главный тренер</span><b>Профиль не назначен</b></div>';
 return'<article class="tf-staff-manager"><div><small>ГЛАВНЫЙ ТРЕНЕР · MANAGER</small><strong>'+esc(manager.name||'Главный тренер')+'</strong><span>'+esc(manager.styleName||'Игровая философия не указана')+' · '+esc(manager.formation||'')+'</span></div><b>'+Math.round(Number(manager.ability)||0)+'/100</b></article>';
}
function render(){
 const root=doc&&doc.getElementById('staffPage');if(!root)return;
 const s=state();ensure(s);const clubs=world().clubs||[];
 if(!selectedClubId||!clubs.some(function(club){return String(club.id)===String(selectedClubId);}))selectedClubId=String(s.managedClubId);
 const club=clubs.find(function(item){return String(item.id)===String(selectedClubId);})||clubs[0];if(!club)return;
 const managed=String(club.id)===String(s.managedClubId),stats=summary(club.id);
 const select=doc.getElementById('staffClubSelect');
 if(select){
  if(!select.dataset.ready){
   select.innerHTML=clubs.slice().sort(function(a,b){return String(a.name).localeCompare(String(b.name),'ru');}).map(function(item){return'<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>';}).join('');
   select.dataset.ready='1';select.onchange=function(){selectedClubId=select.value;render();};
  }
  select.value=selectedClubId;
 }
 const setText=function(id,value){const node=doc.getElementById(id);if(node)node.textContent=String(value);};
 setText('staffClubTitle',club.name);setText('staffCount',stats.total+' / '+stats.required);
 setText('staffFirstTeamCount',stats.firstTeam);setText('staffAcademyCount',stats.academy);
 setText('staffAverageRating',stats.averageRating+'/100');setText('staffPayroll',money(stats.weeklyPayroll)+' / нед.');
 setText('staffFreeCount',stats.freeAgents+' свободных');
 const notice=doc.getElementById('staffNotice');
 if(notice)notice.textContent=managed?'Управляй штабом первой команды и академии. Можно увольнять специалистов, продлевать контракты и приглашать тренеров с рынка свободных агентов.':'Просмотр штаба другого клуба. Подписание, увольнение и продление доступны только в твоём клубе.';
 const manager=doc.getElementById('staffManager');if(manager)manager.innerHTML=managerMarkup(club.id);
 doc.querySelectorAll('[data-staff-view]').forEach(function(button){
  button.classList.toggle('active',button.dataset.staffView===activeView);
  button.onclick=function(){activeView=button.dataset.staffView;render();};
 });
 const clubPanel=doc.getElementById('staffClubPanel'),marketPanel=doc.getElementById('staffMarketPanel'),historyPanel=doc.getElementById('staffHistoryPanel');
 if(clubPanel)clubPanel.hidden=activeView!=='club';if(marketPanel)marketPanel.hidden=activeView!=='market';if(historyPanel)historyPanel.hidden=activeView!=='history';
 const roster=doc.getElementById('staffRoster');
 if(roster&&activeView==='club'){
  roster.innerHTML=getMembers(club.id).map(function(coach){
   const definition=role(coach.role),rating=roleRating(coach,coach.role);
   return'<article class="tf-staff-card"><div class="tf-staff-card-head"><div><span class="tf-staff-role">'+esc(coach.roleLabel||definition.label)+'</span><strong>'+esc(coach.name)+'</strong><small>'+Number(coach.age)+' лет · '+esc(coach.nationality)+' · стаж '+Number(coach.experience)+' лет</small></div><b class="tf-staff-rating">'+rating+'<small>/100</small></b></div>'+
    '<div class="tf-staff-meta"><span>'+esc(coach.qualification||'Лицензия не указана')+'</span><span>'+esc(coach.squad||'Первая команда')+'</span></div>'+
    '<div class="tf-staff-attributes"><span>Профиль: <b>'+rating+'/100</b></span><span>Мотивация: <b>'+Math.round(Number(coach.attributes&&coach.attributes.motivation)||0)+'/100</b></span><span>Общая работа: <b>'+Math.round(Number(coach.attributes&&coach.attributes.coaching)||0)+'/100</b></span></div>'+
    '<div class="tf-staff-contract"><span>'+esc(contractStatus(coach))+'</span><b>'+money(coach.weeklyWage)+' / нед.</b></div>'+
    (managed?'<div class="tf-staff-actions"><button type="button" class="secondary" data-staff-renew="'+esc(coach.id)+'">Продлить на год</button><button type="button" class="danger" data-staff-fire="'+esc(coach.id)+'">Уволить</button></div>':'')+'</article>';
  }).join('')||'<div class="tf-staff-empty">В штабе пока нет сотрудников.</div>';
  roster.querySelectorAll('[data-staff-renew]').forEach(function(button){button.onclick=function(){renew(button.dataset.staffRenew,1);};});
  roster.querySelectorAll('[data-staff-fire]').forEach(function(button){button.onclick=function(){if(global.confirm&&!global.confirm('Уволить тренера? Он станет свободным агентом.'))return;fire(button.dataset.staffFire);};});
 }
 const market=doc.getElementById('staffFreeAgents');
 if(market&&activeView==='market'){
  const filter=doc.getElementById('staffRoleFilter'),search=doc.getElementById('staffSearch');
  const coaches=getFreeAgents(filter?filter.value:'all',search?search.value:'').slice(0,90);
  market.innerHTML=coaches.map(function(coach){
   const rating=roleRating(coach,coach.role),definition=role(coach.role);
   return'<article class="tf-staff-card tf-staff-free-card"><div class="tf-staff-card-head"><div><span class="tf-staff-role">Свободный агент · '+esc(definition.label)+'</span><strong>'+esc(coach.name)+'</strong><small>'+Number(coach.age)+' лет · '+esc(coach.nationality)+' · стаж '+Number(coach.experience)+' лет</small></div><b class="tf-staff-rating">'+rating+'<small>/100</small></b></div>'+
    '<div class="tf-staff-meta"><span>'+esc(coach.qualification)+'</span><span>Профиль: '+rating+'/100</span></div>'+
    '<div class="tf-staff-contract"><span>Запрашиваемая зарплата</span><b>'+money(coach.weeklyWage)+' / нед.</b></div>'+
    '<button type="button" class="tf-staff-hire" data-staff-hire="'+esc(coach.id)+'" '+(!managed?'disabled':'')+'>Предложить контракт</button></article>';
  }).join('')||'<div class="tf-staff-empty">Подходящих свободных тренеров не найдено.</div>';
  market.querySelectorAll('[data-staff-hire]').forEach(function(button){
   button.onclick=function(){
    const candidate=s.staff.freeAgents.find(function(item){return item&&String(item.id)===String(button.dataset.staffHire);});
    if(!candidate)return;
    const existing=staffForRole(s.managedClubId,candidate.role);
    const yearsNode=doc.getElementById('staffContractYears'),years=yearsNode?Number(yearsNode.value)||2:2;
    if(existing&&global.confirm&&!global.confirm('В должности уже работает '+existing.name+'. Заменить его новым специалистом?'))return;
    if(!hire(candidate.id,s.managedClubId,years,!!existing)&&global.alert)global.alert('Не удалось подписать тренера: проверь зарплатный лимит и доступность кандидата.');
    render();
   };
  });
 }
 const history=doc.getElementById('staffHistory');
 if(history&&activeView==='history'){
  const rows=s.staff.history.filter(function(item){return !item.clubId||String(item.clubId)===String(club.id);}).slice(0,50);
  history.innerHTML=rows.map(function(item){
   const label=item.type==='hired'?'Подписание':item.type==='renewed'?'Продление':item.type==='expired'?'Истечение контракта':item.type==='replaced'?'Замена':item.type==='fired'?'Увольнение':'Изменение';
   return'<article class="tf-staff-history-row"><time>'+esc(item.date)+'</time><div><b>'+esc(label)+' · '+esc(item.coachName)+'</b><small>'+esc(item.roleLabel)+' · '+esc(item.details)+'</small></div></article>';
  }).join('')||'<div class="tf-staff-empty">История работы с тренерами появится после первых изменений.</div>';
 }
}
function initControls(){
 const search=doc&&doc.getElementById('staffSearch'),filter=doc&&doc.getElementById('staffRoleFilter');
 if(search)search.oninput=function(){if(activeView==='market')render();};
 if(filter)filter.onchange=function(){if(activeView==='market')render();};
}
ensure();if(typeof game.save==='function')game.save();initControls();
global.TFStaff={
 ensure:ensure,render:render,getMembers:getMembers,getFreeAgents:getFreeAgents,
 hire:hire,fire:fire,renew:renew,processDay:processDay,
 weeklyPayroll:weeklyPayroll,monthlyPayroll:monthlyPayroll,payrollCap:payrollCap,
 trainingModifier:trainingModifier,academyTrainingModifier:academyTrainingModifier,
 summary:summary,get roles(){return ROLES.slice();},get state(){return state().staff;}
};
})(window);