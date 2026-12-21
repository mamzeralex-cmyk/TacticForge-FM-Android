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
const SKILL_LABELS={coaching:'Тренерская работа',tactical:'Тактика',technical:'Техника',attacking:'Атака',defending:'Оборона',goalkeeping:'Вратарская игра',fitness:'Физподготовка',analysis:'Аналитика',setPieces:'Стандарты',youthDevelopment:'Развитие молодёжи',motivation:'Мотивация',discipline:'Дисциплина'};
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
function pad2(value){return String(value).padStart(2,'0');}
function validDate(value){return /^\d{4}-\d{2}-\d{2}$/.test(String(value||''));}
function ageAtDate(birthDate,date){
 if(!validDate(birthDate)||!validDate(date))return 0;
 const birth=new Date(birthDate+'T12:00:00Z'),current=new Date(date+'T12:00:00Z');
 let age=current.getUTCFullYear()-birth.getUTCFullYear();
 if(current.getUTCMonth()<birth.getUTCMonth()||(current.getUTCMonth()===birth.getUTCMonth()&&current.getUTCDate()<birth.getUTCDate()))age--;
 return Math.max(0,age);
}
function birthDateForAge(seed,age,date){
 const current=new Date((validDate(date)?date:'2026-07-01')+'T12:00:00Z');
 const month=hash(seed+':birth-month')%12,day=hash(seed+':birth-day')%28+1;
 let year=current.getUTCFullYear()-Math.max(16,Number(age)||35);
 if(month>current.getUTCMonth()||(month===current.getUTCMonth()&&day>current.getUTCDate()))year--;
 return String(year)+'-'+pad2(month+1)+'-'+pad2(day);
}
function yearsBefore(date,years){
 const value=new Date((validDate(date)?date:'2026-07-01')+'T12:00:00Z');
 value.setUTCFullYear(value.getUTCFullYear()-Math.max(0,Number(years)||0));
 return value.toISOString().slice(0,10);
}
function elapsedYears(start,date){
 if(!validDate(start)||!validDate(date))return 0;
 const a=new Date(start+'T12:00:00Z'),b=new Date(date+'T12:00:00Z');
 let years=b.getUTCFullYear()-a.getUTCFullYear();
 if(b.getUTCMonth()<a.getUTCMonth()||(b.getUTCMonth()===a.getUTCMonth()&&b.getUTCDate()<a.getUTCDate()))years--;
 return Math.max(0,years);
}
function ensureCoachDynamics(coach,date,refreshAge){
 if(!coach||typeof coach!=='object')return coach;
 const today=validDate(date)?date:(validDate(state().date)?state().date:'2026-07-01'),seed=String(coach.id||coach.name||'coach');
 if(!coach.attributes||typeof coach.attributes!=='object'||Array.isArray(coach.attributes))coach.attributes={};
 SKILLS.forEach(function(key,index){
  if(!Number.isFinite(Number(coach.attributes[key])))coach.attributes[key]=clamp(Math.round(Number(coach.rating)||55),25,99);
  coach.attributes[key]=clamp(Math.round(Number(coach.attributes[key])||0),25,99);
 });
 if(!coach.birthDate||!validDate(coach.birthDate))coach.birthDate=birthDateForAge(seed,Number(coach.age)||35,today);
 if(refreshAge||!Number.isFinite(Number(coach.age)))coach.age=ageAtDate(coach.birthDate,today);
 if(!coach.coachingSince||!validDate(coach.coachingSince))coach.coachingSince=yearsBefore(today,Number(coach.experience)||Math.max(0,coach.age-26));
 coach.experience=elapsedYears(coach.coachingSince,today);
 const legacyInitialRole=!coach.roleTenureMigrated&&coach.source==='Сгенерированный тренерский штаб'&&validDate(coach.contractFrom)&&validDate(coach.roleSince)&&coach.roleSince===coach.contractFrom;
 if(legacyInitialRole||!coach.roleSince||!validDate(coach.roleSince)){
  const experience=Math.max(0,Number(coach.experience)||0);
  const tenure=experience?Math.min(experience,Math.max(1,Math.floor(experience*(.38+random(seed+':role-tenure')*.5)))):0;
  coach.roleSince=yearsBefore(today,tenure);
 }
 coach.roleTenureMigrated=true;
 coach.yearsInRole=elapsedYears(coach.roleSince,today);
 if(!coach.potential||typeof coach.potential!=='object'||Array.isArray(coach.potential))coach.potential={};
 SKILLS.forEach(function(key,index){
  const current=Number(coach.attributes[key])||25;
  if(key==='motivation'){coach.potential[key]=99;return;}
  if(!Number.isFinite(Number(coach.potential[key]))){
   const ageRoom=coach.age<35?17:coach.age<48?13:coach.age<58?8:4;
   coach.potential[key]=Math.min(99,current+2+(hash(seed+':potential:'+key+':'+index)%Math.max(2,ageRoom)));
  }
  coach.potential[key]=clamp(Math.max(current,Math.round(Number(coach.potential[key])||current)),current,99);
 });
 if(!Number.isFinite(Number(coach.ambition)))coach.ambition=45+hash(seed+':ambition')%51;
 if(!Number.isFinite(Number(coach.professionalism)))coach.professionalism=45+hash(seed+':professionalism')%51;
 if(!Number.isFinite(Number(coach.adaptability)))coach.adaptability=40+hash(seed+':adaptability')%56;
 if(!Number.isFinite(Number(coach.morale)))coach.morale=clamp(Number(coach.attributes.motivation)||55,25,95);
 if(!Number.isFinite(Number(coach.reputation)))coach.reputation=clamp(Math.round(roleRating(coach,coach.role)*.62+coach.experience*.45),20,95);
 if(!Number.isFinite(Number(coach.retirementAge)))coach.retirementAge=63+hash(seed+':retirement')%7;
 if(!coach.developmentXP||typeof coach.developmentXP!=='object'||Array.isArray(coach.developmentXP))coach.developmentXP={};
 SKILLS.forEach(function(key){coach.developmentXP[key]=Math.max(0,Math.min(0.999,Number(coach.developmentXP[key])||0));});
 coach.ambition=clamp(Math.round(Number(coach.ambition)||50),25,99);
 coach.professionalism=clamp(Math.round(Number(coach.professionalism)||50),25,99);
 coach.adaptability=clamp(Math.round(Number(coach.adaptability)||50),25,99);
 coach.morale=clamp(Math.round(Number(coach.morale)||55),25,95);
 coach.reputation=clamp(Math.round(Number(coach.reputation)||40),20,99);
 coach.attributes.motivation=coach.morale;coach.rating=roleRating(coach,coach.role);
 coach.qualification=qualification(role(coach.role)||ROLES[0],coach.rating);
 return coach;
}
function developmentSkills(roleId){
 const map={assistant:['tactical','discipline'],attacking:['technical','tactical'],defensive:['tactical','discipline'],
  goalkeeper:['technical','discipline'],fitness:['technical','discipline'],analyst:['tactical','technical'],
  setPiece:['tactical','technical'],youthDirector:['coaching','discipline'],
  u15Coach:['coaching','discipline'],u17Coach:['coaching','discipline'],u19Coach:['coaching','discipline'],u21Coach:['coaching','discipline']};
 return map[roleId]||['tactical','discipline'];
}
function performanceSignal(clubId){
 const s=state(),club=(world().clubs||[]).find(function(item){return String(item.id)===String(clubId);});
 if(!club||!club.leagueId||!s.standings)return 0;
 const league=s.standings[String(club.leagueId)],standing=league&&(league[String(clubId)]||league[clubId]);
 if(!standing)return 0;
 const played=Number(standing.played)||0,points=Number(standing.pts!==undefined?standing.pts:standing.points)||0;
 if(played<5)return 0;
 const rate=clamp(points/(played*3),0,1);
 return rate>=.68?1:rate>=.58?.5:rate<=.32?-1:rate<=.42?-.5:0;
}
function averagePotential(coach){
 const definition=role(coach&&coach.role);if(!coach||!definition)return 0;
 const primary=Number(coach.potential&&coach.potential[definition.skill])||0;
 const general=Number(coach.potential&&coach.potential.coaching)||primary;
 return Math.round(primary*.7+general*.3);
}
function skillLabel(key){return SKILL_LABELS[key]||'Профиль';}
function skillValue(coach,key){return Math.round(Number(coach&&coach.attributes&&coach.attributes[key])||0);}
function visibleSkillKeys(coach){
 const definition=role(coach&&coach.role);if(!coach||!definition)return[];
 const seen=new Set(),keys=[definition.skill].concat(developmentSkills(coach.role),['coaching','motivation']);
 return keys.filter(function(key){if(!SKILLS.includes(key)||seen.has(key))return false;seen.add(key);return true;});
}
function coachAttributesMarkup(coach,extraClass){
 const keys=visibleSkillKeys(coach);
 return'<div class="tf-staff-attributes'+(extraClass?' '+extraClass:'')+'">'+keys.map(function(key){
  return'<span>'+skillLabel(key)+': <b>'+skillValue(coach,key)+'/100</b></span>';
 }).join('')+'</div>';
}
function pushDevelopmentHistory(coach,clubId,skill,oldValue,newValue){
 if(String(clubId||'')!==String(state().managedClubId||''))return;
 pushHistory('development',coach,clubId,'Навык «'+skillLabel(skill)+'»: '+oldValue+' → '+newValue);
}
function pushHistory(type,coach,clubId,details){
 const s=state();if(!Array.isArray(s.staff.history))s.staff.history=[];
 const club=(world().clubs||[]).find(function(item){return String(item.id)===String(clubId);});
 s.staff.history.unshift({date:String(s.date||''),type:type,coachId:coach&&coach.id||'',coachName:coach&&coach.name||'',
  role:coach&&coach.role||'',roleLabel:coach&&coach.roleLabel||'',clubId:String(clubId||''),clubName:club&&club.name||'',details:String(details||'')});
 s.staff.history=s.staff.history.slice(0,160);
}
function ensureFreeAgentPool(s,newlyCreated){
 const known=new Set();
 (s.staff.members||[]).concat(s.staff.freeAgents||[],s.staff.retired||[]).forEach(function(coach){if(coach&&coach.id)known.add(String(coach.id));});
 let sequence=Math.max(0,Number(s.staff.nextFreeAgentNumber)||0);
 ROLES.forEach(function(definition){
  for(let i=0;i<8;i++){
   const id='free-'+definition.id+'-'+i;if(known.has(id))continue;
   const club={id:'free-market-'+definition.id+'-'+i,name:'Свободный рынок',reputation:53+(i%5)*5,strength:53+(i%5)*5};
   const coach=makeCoach(id,definition.id,club,'free:'+definition.id+':'+i,true);
   s.staff.freeAgents.push(coach);if(newlyCreated)newlyCreated.push(coach);known.add(id);
  }
  let available=s.staff.freeAgents.filter(function(coach){return coach&&coach.status==='free'&&coach.role===definition.id;}).length;
  while(available<8){
   const id='free-'+definition.id+'-regen-'+sequence++;if(known.has(id))continue;
   const rep=54+(sequence%7)*5,club={id:'free-market-'+sequence,name:'Свободный рынок',reputation:rep,strength:rep};
   const coach=makeCoach(id,definition.id,club,'free:'+definition.id+':regen:'+sequence,true);
   s.staff.freeAgents.push(coach);if(newlyCreated)newlyCreated.push(coach);known.add(id);available++;
  }
 });
 s.staff.nextFreeAgentNumber=sequence;s.staff.freeAgentPoolChecked=true;
}
function ensure(target){
 const s=target||state(),clubs=world().clubs||[];if(!s||!Array.isArray(clubs))return null;
 if(!s.staff||typeof s.staff!=='object'||Array.isArray(s.staff))s.staff={version:2,members:[],freeAgents:[],retired:[],history:[],lastProcessedDate:'',lastDynamicsDate:'',identityRepairDone:false,dynamicsInitialized:false,freeAgentPoolChecked:false};
 if(!Array.isArray(s.staff.members))s.staff.members=[];
 if(!Array.isArray(s.staff.freeAgents))s.staff.freeAgents=[];
 if(!Array.isArray(s.staff.retired))s.staff.retired=[];
 if(!Array.isArray(s.staff.history))s.staff.history=[];
 if(!s.staff.initializedClubs||typeof s.staff.initializedClubs!=='object')s.staff.initializedClubs={};
 if(!s.staff.identityRepairDone){
  const activeIds=new Set();
  s.staff.members=s.staff.members.filter(function(coach){if(!coach||!coach.id||activeIds.has(String(coach.id)))return false;activeIds.add(String(coach.id));coach.status='employed';return true;});
  const freeIds=new Set(activeIds);
  s.staff.freeAgents=s.staff.freeAgents.filter(function(coach){if(!coach||!coach.id||freeIds.has(String(coach.id)))return false;freeIds.add(String(coach.id));coach.status='free';return true;});
  const retiredIds=new Set(freeIds);
  s.staff.retired=s.staff.retired.filter(function(coach){if(!coach||!coach.id||retiredIds.has(String(coach.id)))return false;retiredIds.add(String(coach.id));coach.status='retired';return true;});
  s.staff.identityRepairDone=true;
 }
 const occupied=new Set(),newlyCreatedCoaches=[];
 s.staff.members.forEach(function(coach){if(coach&&coach.clubId&&coach.role)occupied.add(String(coach.clubId)+':'+String(coach.role));});
 clubs.forEach(function(club){
  if(!club||!club.id)return;
  const clubKey=String(club.id),alreadyInitialized=s.staff.initializedClubs[clubKey]===true;
  ROLES.forEach(function(definition){
   const key=clubKey+':'+definition.id;
   if(occupied.has(key)||alreadyInitialized)return;
   const coach=makeCoach('coach-'+club.id+'-'+definition.id,definition.id,club,'club:'+club.id+':'+definition.id,false);
   s.staff.members.push(coach);newlyCreatedCoaches.push(coach);occupied.add(key);
  });
  s.staff.initializedClubs[clubKey]=true;
 });
 if(!s.staff.freeAgentPoolChecked)ensureFreeAgentPool(s,newlyCreatedCoaches);
 const needsDynamics=!s.staff.dynamicsInitialized;
 const needsRoleHistory=Number(s.staff.roleHistoryVersion||0)<1;
 if(needsDynamics||needsRoleHistory){
  s.staff.members.concat(s.staff.freeAgents).forEach(function(coach){ensureCoachDynamics(coach,s.date);});
  if(needsDynamics)s.staff.dynamicsInitialized=true;
  if(needsRoleHistory)s.staff.roleHistoryVersion=1;
 }else if(newlyCreatedCoaches.length){
  newlyCreatedCoaches.forEach(function(coach){ensureCoachDynamics(coach,s.date);});
 }
 s.staff.version=3;return s.staff;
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
 s.staff.freeAgentPoolChecked=false;
 coach.clubId=String(clubId);coach.clubName=club.name;coach.status='employed';
 coach.contractFrom=String(s.date||'');coach.contractUntil=addYears(s.date||'2026-07-01',clamp(Number(years)||2,1,3));
 coach.weeklyWage=salary;coach.unit=definition.unit;coach.squad=definition.squad;coach.roleSince=String(s.date||'');coach.roleTenureMigrated=true;coach.yearsInRole=0;
 coach.roleLabel=definition.label;coach.morale=clamp((Number(coach.morale)||55)+8,25,95);coach.attributes=coach.attributes||{};coach.attributes.motivation=coach.morale;
 coach.rating=roleRating(coach,coach.role);coach.qualification=qualification(definition,coach.rating);coach.availableSince='';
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
function retireCoach(coach,clubId,date){
 const s=state();if(!coach||coach.status==='retired')return false;
 const oldClubId=String(clubId||coach.clubId||'');
 s.staff.members=s.staff.members.filter(function(item){return item!==coach;});
 s.staff.freeAgents=s.staff.freeAgents.filter(function(item){return item!==coach;});
 s.staff.freeAgentPoolChecked=false;
 coach.clubId='';coach.clubName='Завершил карьеру';coach.status='retired';coach.contractUntil='';coach.retiredAt=String(date||s.date||'');
 if(!s.staff.retired.some(function(item){return item&&String(item.id)===String(coach.id);}))s.staff.retired.unshift(coach);
 s.staff.retired=s.staff.retired.slice(0,500);
 pushHistory('retired',coach,oldClubId,'Завершение тренерской карьеры в возрасте '+coach.age+' лет');
 return true;
}
function applyBirthdayChanges(coach,oldAge,newAge,clubId){
 if(!coach||newAge<=oldAge)return 0;
 let changes=0;
 for(let age=oldAge+1;age<=newAge;age++){
  if(age>=60&&(age-60)%2===1){
   const before=Number(coach.attributes.fitness)||25;
   if(before>25){coach.attributes.fitness=before-1;if(coach.potential)coach.potential.fitness=Math.max(before-1,(Number(coach.potential.fitness)||before)-1);changes++;pushDevelopmentHistory(coach,clubId,'Физическая подготовка',before,before-1);}
  }
  if(age>=66&&(age-66)%2===1){
   const before=Number(coach.attributes.technical)||25;
   if(before>25){coach.attributes.technical=before-1;if(coach.potential)coach.potential.technical=Math.max(before-1,(Number(coach.potential.technical)||before)-1);changes++;pushDevelopmentHistory(coach,clubId,'Техническая работа',before,before-1);}
  }
 }
 return changes;
}
function applySkillProgress(coach,skill,gain,clubId){
 if(!coach||!SKILLS.includes(skill))return 0;
 const current=Number(coach.attributes[skill])||25,potential=Number(coach.potential[skill])||current;
 if(current>=potential)return 0;
 coach.developmentXP[skill]=(Number(coach.developmentXP[skill])||0)+Math.max(0,gain);
 const points=Math.min(Math.floor(coach.developmentXP[skill]),potential-current);
 if(points<=0)return 0;
 const next=current+points;coach.attributes[skill]=next;coach.developmentXP[skill]-=points;
 if(next>=potential)coach.developmentXP[skill]=0;
 pushDevelopmentHistory(coach,clubId,skill,current,next);
 return points;
}
function processWeeklyDevelopment(date){
 const s=state();let improved=0,retired=0;
 const coaches=s.staff.members.slice().concat(s.staff.freeAgents.slice()),performance={};
 coaches.forEach(function(coach){
  if(!coach||coach.status==='retired')return;
  const clubId=String(coach.clubId||''),employed=coach.status==='employed'&&!!clubId;
  if(employed&&!Object.prototype.hasOwnProperty.call(performance,clubId))performance[clubId]=performanceSignal(clubId);
  const signal=employed?performance[clubId]:0;
  const daysFree=coach.availableSince?Math.max(0,Math.floor((new Date(date+'T12:00:00Z')-new Date(coach.availableSince+'T12:00:00Z'))/86400000)):0;
  const professionalFactor=clamp(.72+(Number(coach.professionalism)||50)/250+(Number(coach.ambition)||50)/500+(Number(coach.adaptability)||50)/700,.88,1.28);
  const resultFactor=signal>0?1.08:signal<0?.88:1,baseRole=role(coach.role),primary=baseRole?baseRole.skill:'coaching';
  const secondary=developmentSkills(coach.role),skills=[];
  [primary,'coaching'].concat(secondary).forEach(function(key){if(SKILLS.includes(key)&&!skills.includes(key))skills.push(key);});
  if(!employed){
   coach.morale=clamp((Number(coach.morale)||55)-(.12+Math.min(1,daysFree/365)*.2),25,95);
   skills.slice(0,2).forEach(function(key,index){improved+=applySkillProgress(coach,key,(index===0?.016:.008)*professionalFactor,'');});
  }else{
   const contractDays=coach.contractUntil?Math.floor((new Date(coach.contractUntil+'T12:00:00Z')-new Date(date+'T12:00:00Z'))/86400000):9999;
   const moraleDelta=signal>0?.34:signal<0?-.42:(Number(coach.professionalism)-60)*.003;
   coach.morale=clamp((Number(coach.morale)||55)+moraleDelta+(contractDays<120?-.08:0),25,95);
   skills.forEach(function(key,index){
    const rate=key===primary?.056:key==='coaching'?.032:.024;
    improved+=applySkillProgress(coach,key,rate*professionalFactor*resultFactor,clubId);
   });
   const club=(world().clubs||[]).find(function(item){return String(item.id)===clubId;}),clubRep=Number(club&&(club.reputation||club.strength))||50;
   const target=clamp(roleRating(coach,coach.role)*.58+Math.min(100,Number(coach.experience)||0)*.42+clubRep*.12,20,99);
   coach.reputation=clamp((Number(coach.reputation)||40)+(target-(Number(coach.reputation)||40))*.003+signal*.045,20,99);
  }
  coach.morale=clamp(Math.round(coach.morale*100)/100,25,95);
  coach.attributes.motivation=Math.round(coach.morale);
  coach.rating=roleRating(coach,coach.role);
  coach.qualification=qualification(role(coach.role)||ROLES[0],coach.rating);
 });
 s.staff.lastDynamicsDate=String(date);
 return{improved:improved,retired:retired};
}
function processDay(date){
 const s=state();ensure(s);const day=String(date||s.date||'');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||String(s.staff.lastProcessedDate||'')>=day)return{expired:0,replaced:0,developed:0,retired:0};
 let expired=0,replaced=0,retired=0,developed=0;
 const retirementVacancies=[],all=s.staff.members.slice().concat(s.staff.freeAgents.slice()),monthDay=day.slice(5);
 all.forEach(function(coach){
  if(!coach||coach.status==='retired')return;
  const clubId=String(coach.clubId||'');
  if(!validDate(coach.birthDate)||!coach.potential||!coach.developmentXP)ensureCoachDynamics(coach,day,true);
  else{
   if(coach.birthDate.slice(5)===monthDay){
    const oldAge=Number(coach.age)||0,newAge=ageAtDate(coach.birthDate,day);
    coach.age=newAge;applyBirthdayChanges(coach,oldAge,newAge,clubId);
    coach.rating=roleRating(coach,coach.role);coach.qualification=qualification(role(coach.role)||ROLES[0],coach.rating);
   }
   if(validDate(coach.coachingSince)&&coach.coachingSince.slice(5)===monthDay)coach.experience=elapsedYears(coach.coachingSince,day);
   if(validDate(coach.roleSince)&&coach.roleSince.slice(5)===monthDay)coach.yearsInRole=elapsedYears(coach.roleSince,day);
  }
  if(Number(coach.age)>=Number(coach.retirementAge||68)){
   if(retireCoach(coach,clubId,day)){retired++;if(clubId&&clubId!==String(s.managedClubId))retirementVacancies.push({clubId:clubId,role:coach.role});}
  }
 });
 s.staff.members.slice().forEach(function(coach){
  if(!coach||coach.status!=='employed'||!coach.contractUntil||String(coach.contractUntil)>=day)return;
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
 retirementVacancies.forEach(function(vacancy){
  const candidate=getFreeAgents(vacancy.role).find(function(item){return weeklyPayroll(vacancy.clubId)+Number(item.weeklyWage)<=payrollCap(vacancy.clubId);});
  if(candidate&&hireInternal(candidate,vacancy.clubId,2,false,true))replaced++;
 });
 if(new Date(day+'T12:00:00Z').getUTCDay()===1&&String(s.staff.lastDynamicsDate||'')<day){
  const result=processWeeklyDevelopment(day);developed=result.improved;retired+=result.retired;
 }
 if(!s.staff.freeAgentPoolChecked)ensureFreeAgentPool(s);
 s.staff.lastProcessedDate=day;return{expired:expired,replaced:replaced,developed:developed,retired:retired};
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
  freeAgents:state().staff.freeAgents.filter(function(coach){return coach&&coach.status==='free';}).length,retired:(state().staff.retired||[]).length,firstTeam:members.filter(function(coach){return coach.unit==='first-team';}).length,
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
 setText('staffFreeCount',stats.freeAgents+' свободных тренеров в мире');
 const notice=doc.getElementById('staffNotice');
 if(notice)notice.textContent=managed?'Тренеры развиваются по игровым неделям: навыки, мотивация, репутация и опыт меняются от результатов клуба и карьеры. Можно продлевать контракты и приглашать свободных специалистов.':'Просмотр штаба другого клуба. Подписание, увольнение и продление доступны только в твоём клубе.';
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
    coachAttributesMarkup(coach)+
    '<div class="tf-staff-attributes tf-staff-dynamics"><span>Потенциал роли: <b>'+averagePotential(coach)+'/100</b></span><span>Репутация: <b>'+Math.round(Number(coach.reputation)||0)+'/100</b></span><span>Профессионализм: <b>'+Math.round(Number(coach.professionalism)||0)+'/100</b></span><span>Адаптивность: <b>'+Math.round(Number(coach.adaptability)||0)+'/100</b></span><span>Опыт в роли: <b>'+Math.round(Number(coach.yearsInRole)||0)+' лет</b></span></div>'+
    '<div class="tf-staff-contract"><span>'+esc(contractStatus(coach))+'</span><b>'+money(coach.weeklyWage)+' / нед.</b></div>'+
    (managed?'<div class="tf-staff-actions"><button type="button" class="secondary" data-staff-renew="'+esc(coach.id)+'">Продлить на год</button><button type="button" class="danger" data-staff-fire="'+esc(coach.id)+'">Уволить</button></div>':'')+'</article>';
  }).join('')||'<div class="tf-staff-empty">В штабе пока нет сотрудников.</div>';
  roster.querySelectorAll('[data-staff-renew]').forEach(function(button){button.onclick=function(){renew(button.dataset.staffRenew,1);};});
  roster.querySelectorAll('[data-staff-fire]').forEach(function(button){button.onclick=function(){if(global.confirm&&!global.confirm('Уволить тренера? Он станет свободным агентом.'))return;fire(button.dataset.staffFire);};});
 }
 const market=doc.getElementById('staffFreeAgents');
 if(market&&activeView==='market'){
  const filter=doc.getElementById('staffRoleFilter'),search=doc.getElementById('staffSearch');
  const coaches=getFreeAgents(filter?filter.value:'all',search?search.value:'').slice(0,120);
  market.innerHTML=coaches.map(function(coach){
   const rating=roleRating(coach,coach.role),definition=role(coach.role);
   return'<article class="tf-staff-card tf-staff-free-card"><div class="tf-staff-card-head"><div><span class="tf-staff-role">Свободный агент · '+esc(definition.label)+'</span><strong>'+esc(coach.name)+'</strong><small>'+Number(coach.age)+' лет · '+esc(coach.nationality)+' · стаж '+Number(coach.experience)+' лет</small></div><b class="tf-staff-rating">'+rating+'<small>/100</small></b></div>'+
    '<div class="tf-staff-meta"><span>'+esc(coach.qualification)+'</span><span>Профиль: '+rating+'/100</span></div>'+
    coachAttributesMarkup(coach)+
    '<div class="tf-staff-attributes"><span>Потенциал роли: <b>'+averagePotential(coach)+'/100</b></span><span>Репутация: <b>'+Math.round(Number(coach.reputation)||0)+'/100</b></span></div>'+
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
   const label=item.type==='hired'?'Подписание':item.type==='renewed'?'Продление':item.type==='expired'?'Истечение контракта':item.type==='replaced'?'Замена':item.type==='fired'?'Увольнение':item.type==='retired'?'Завершение карьеры':item.type==='development'?'Развитие навыка':'Изменение';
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
 processWeeklyDevelopment:processWeeklyDevelopment,performanceSignal:performanceSignal,averagePotential:averagePotential,
 summary:summary,visibleSkillKeys:visibleSkillKeys,get roles(){return ROLES.slice();},get state(){return state().staff;}
};
})(window);