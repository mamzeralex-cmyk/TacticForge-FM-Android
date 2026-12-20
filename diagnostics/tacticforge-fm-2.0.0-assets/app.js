(()=>{'use strict';
const W=window.TF_WORLD;if(!W||W.schema!==1)throw new Error('World database is missing or invalid.');
const $=id=>document.getElementById(id),KEY='tacticforge_career_v2',DAY=86400000;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),fmtDate=d=>new Date(d+'T12:00:00Z').toLocaleDateString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'}),iso=d=>new Date(d).toISOString().slice(0,10),addDays=(date,n)=>iso(new Date(new Date(date+'T12:00:00Z').getTime()+n*DAY));
const firstNames=['Liam','Noah','Oliver','Mateo','Lucas','Ethan','Leo','Theo','Hugo','Milan','Adam','Daniel','Alex','Nico','Rayan','Ibrahim','Yusuf','Oscar','Felix','Arthur','Jan','Marek','Ivan','Davit','Marco','Andrea','Lorenzo','Enzo','Hector','Diego','Pablo','Iker','Sergio','João','Rafael','Tiago','Antoine','Louis','Mathis','Kylian','Elias','Jonas','Emil','Erik','Oskar','Artem','Maksim','Amir','Samir','Tariq'];
const surnames=['Smith','Brown','Wilson','Taylor','Walker','Bennett','Reed','Parker','Carter','Miller','Novak','Kovac','Petrov','Ivanov','Santos','Silva','Costa','Rossi','Bianchi','Romano','Garcia','Lopez','Moreno','Ruiz','Martin','Dubois','Moreau','Laurent','Schmidt','Weber','Fischer','Meyer','Wagner','Hansen','Larsen','Nielsen','Andersson','Berg','Khan','Ali','Diallo','Traore','Mensah','Okafor','Popescu','Ionescu','Jovanovic','Markovic','Keller','Baumann'];
const nations={ENG:['Англия','Шотландия','Уэльс','Ирландия'],ESP:['Испания','Аргентина','Уругвай','Бразилия'],GER:['Германия','Австрия','Швейцария','Дания'],ITA:['Италия','Франция','Бразилия','Аргентина'],FRA:['Франция','Сенегал','Алжир','Марокко'],POR:['Португалия','Бразилия','Ангола','Мозамбик'],SCO:['Шотландия','Англия','Ирландия','Уэльс'],NED:['Нидерланды','Суринам','Бельгия','Гана'],AUT:['Австрия','Германия','Хорватия','Сербия'],BEL:['Бельгия','Конго','Марокко','Франция'],GRE:['Греция','Албания','Сербия','Кипр'],DEN:['Дания','Швеция','Норвегия','Исландия'],TUR:['Турция','Германия','Нидерланды','Азербайджан'],SRB:['Сербия','Черногория','Босния и Герцеговина','Хорватия'],CRO:['Хорватия','Босния и Герцеговина','Сербия','Словения']};
const posSets=[['GK'],['RB','CB','LB'],['CB','DM'],['LB','LM'],['RB','RM'],['DM','CM'],['CM','AM'],['CM','DM'],['AM','LW','RW'],['RW','ST'],['LW','ST'],['ST','CF']];

const NATIONAL_CUP_CATALOG=[
{id:'cup-eng',name:'TacticForge · Национальный кубок Англии',countryCode:'ENG',country:'Англия',trophy:'Оригинальный трофей TacticForge · Англия',design:'Серебряная чаша с тёмно-синим основанием и геометрической гравировкой'},
{id:'cup-esp',name:'TacticForge · Национальный кубок Испании',countryCode:'ESP',country:'Испания',trophy:'Оригинальный трофей TacticForge · Испания',design:'Узкий серебряный кубок с сапфировыми вставками'},
{id:'cup-ger',name:'TacticForge · Национальный кубок Германии',countryCode:'GER',country:'Германия',trophy:'Оригинальный трофей TacticForge · Германия',design:'Стальная чаша с рельефным восьмиугольным орнаментом'},
{id:'cup-ita',name:'TacticForge · Национальный кубок Италии',countryCode:'ITA',country:'Италия',trophy:'Оригинальный трофей TacticForge · Италия',design:'Высокий полированный кубок с гранёной ножкой'},
{id:'cup-fra',name:'TacticForge · Национальный кубок Франции',countryCode:'FRA',country:'Франция',trophy:'Оригинальный трофей TacticForge · Франция',design:'Серебряный кубок с лаконичной золотой окантовкой'}
];

const CONTINENTAL_CUP_CATALOG=[
{id:'continental-high',name:'Высшая континентальная лига',level:1,trophy:'Трофей TacticForge · Высшая континентальная лига',design:'Главный континентальный трофей с серебряной чашей и сапфировой отделкой'},
{id:'continental-league',name:'Континентальная лига',level:2,trophy:'Трофей TacticForge · Континентальная лига',design:'Континентальный трофей с серебряной чашей и бронзовой окантовкой'},
{id:'continental-challengers',name:'Лига претендентов',level:3,trophy:'Трофей TacticForge · Лига претендентов',design:'Трофей претендентов с геометрическим рельефом и тёмно-синим основанием'}
];
const CONTINENTAL_SEEDS_2026={
'continental-high':['eng-pl-02','eng-pl-14','eng-pl-15','eng-pl-16','esp-1-02','esp-1-07','esp-1-15','esp-1-16','ger-1-01','ger-1-02','ger-1-03','ita-1-08','ita-1-14','ita-1-16','fra-1-14','fra-1-08'],
'continental-league':['ita-1-09','ita-1-12','esp-1-17','esp-1-04','ger-1-06','ger-1-05','fra-1-10','fra-1-09','eng-pl-08','eng-pl-19','eu-por-benfica','eu-sco-celtic','eu-ned-az','eu-aut-salzburg','eu-bel-anderlecht','eu-gre-olympiacos'],
'continental-challengers':['ita-1-01','eng-pl-05','esp-1-08','ger-1-07','fra-1-11','eu-ned-ajax','eu-ned-twente','eu-por-braga','eu-bel-gent','eu-den-copenhagen','eu-den-midtjylland','eu-gre-panathinaikos','eu-tur-trabzonspor','eu-srb-crvena-zvezda','eu-sco-hearts','eu-cro-hajduk']
};
const CONTINENTAL_SEED_VERSION=1;
const LEAGUE_BRANDING={
'eng-pl':{name:'Премьер-дивизион Англии',trophy:'Трофей TacticForge · Премьер-дивизион Англии'},
'eng-ch':{name:'Второй дивизион Англии',trophy:'Трофей TacticForge · Второй дивизион Англии'},
'esp-1':{name:'Первый дивизион Испании',trophy:'Трофей TacticForge · Испания'},
'ger-1':{name:'Первый дивизион Германии',trophy:'Трофей TacticForge · Германия'},
'ita-1':{name:'Первый дивизион Италии',trophy:'Трофей TacticForge · Италия'},
'fra-1':{name:'Первый дивизион Франции',trophy:'Трофей TacticForge · Франция'}
};

const rand=(seed)=>{let x=Math.sin(seed*127.1+311.7)*43758.5453;return x-Math.floor(x)};

const PLAYER_ATTRIBUTE_KEYS = ['crossing','dribbling','finishing','firstTouch','longShots','heading','marking','tackling','passing','technique','freeKicks','corners','aggression','anticipation','decisions','bravery','composure','concentration','positioning','offTheBall','vision','workRate','leadership','teamwork','acceleration','pace','agility','balance','jumping','strength','stamina','naturalFitness'];

function ensurePlayerDynamics(player){
  if(!player||typeof player!=="object")return null;
  const seed=hash(String(player.id||player.name||"player")+":player-dynamics");
  function numberField(key,fallback,min,max,shift,precision){
    const raw=player[key],value=raw!==null&&raw!==undefined&&raw!==""&&Number.isFinite(Number(raw))
      ?Number(raw):fallback+Math.round((rand(seed+shift)-.5)*Math.max(0,(max-min)*.36));
    const scale=precision?Math.pow(10,precision):1;
    player[key]=clamp(Math.round(value*scale)/scale,min,max);
  }
  numberField("condition",91,45,100,11);numberField("sharpness",73,20,100,23,2);
  numberField("morale",72,20,100,37);numberField("form",0,-5,5,49);numberField("fatigue",4,0,100,61);
  if(!Number.isFinite(Number(player.matchXP)))player.matchXP=0;
  player.matchXP=Math.max(0,Math.min(1.5,Number(player.matchXP)||0));
  if(!Number.isFinite(Number(player.trainingXP)))player.trainingXP=0;
  ["lastMatchDate","lastTrainingDate","lastRecoveryDate"].forEach(function(key){
    const value=player[key],valid=typeof value==="string"&&value.length===10&&value.charAt(4)==="-"&&value.charAt(7)==="-";
    if(!valid)player[key]=null;
  });
  player.lastMatchRating=player.lastMatchRating!==null&&player.lastMatchRating!==undefined&&player.lastMatchRating!==""
    ?clamp(Number(player.lastMatchRating)||6,0,10):null;
  if(!player.seasonStats||typeof player.seasonStats!=="object"||Array.isArray(player.seasonStats))
    player.seasonStats={appearances:0,goals:0,assists:0,xG:0,xA:0,averageRating:null};
  const stats=player.seasonStats;
  ["appearances","goals","assists","minutesPlayed"].forEach(function(key){stats[key]=Math.max(0,Math.round(Number(stats[key])||0));});
  if(!Number.isFinite(Number(stats.ratingTotal)))
    stats.ratingTotal=stats.averageRating!==null&&stats.averageRating!==undefined&&Number.isFinite(Number(stats.averageRating))
      ?Number(stats.averageRating)*stats.appearances:6*stats.appearances;
  stats.ratingTotal=Math.max(0,Number(stats.ratingTotal)||0);
  // Mark the normalized record so the daily recovery pass does not rebuild
  // and validate the same fields for every player on every simulated date.
  player.dynamicsVersion=1;
  return player;
}
function recoverPlayerDynamics(player,date){
  if(!player||!date)return false;
  if(player.dynamicsVersion!==1)ensurePlayerDynamics(player);
  if(player.lastRecoveryDate===date)return false;
  if(player.lastMatchDate===date||player.lastTrainingDate===date){player.lastRecoveryDate=date;return false;}
  player.condition=clamp(Math.round(Number(player.condition)+(Number(player.fatigue)>45?5.5:7.5)),45,100);
  player.fatigue=clamp(Math.round(Number(player.fatigue)-12),0,100);
  const lastActive=[player.lastTrainingDate,player.lastMatchDate].filter(Boolean).sort().pop();
  if(lastActive){const gap=(Date.parse(date+"T12:00:00Z")-Date.parse(lastActive+"T12:00:00Z"))/DAY;
    if(Number.isFinite(gap)&&gap>6)player.sharpness=clamp(Math.round((Number(player.sharpness)-.25)*100)/100,20,100);}
  player.lastRecoveryDate=date;return true;
}
function applyPlayerMatchProgress(player,row,result,date,fixtureId){
  if(!player||!row)return false;ensurePlayerDynamics(player);
  const minutes=clamp(Math.round(Number(row.minutesPlayed)||0),0,120);if(minutes<=0)return false;
  const rating=clamp(Number(row.rating)||6,4.5,10),goals=Math.max(0,Math.round(Number(row.goals)||0)),assists=Math.max(0,Math.round(Number(row.assists)||0));
  const stats=player.seasonStats;stats.appearances+=1;stats.minutesPlayed+=minutes;stats.goals+=goals;stats.assists+=assists;
  stats.ratingTotal+=rating;stats.averageRating=Number((stats.ratingTotal/stats.appearances).toFixed(2));
  player.lastMatchRating=Number(rating.toFixed(1));player.lastMatchDate=date;player.lastRecoveryDate=null;
  player.condition=clamp(Math.round(Number(player.condition)-minutes*.18),45,100);
  player.fatigue=clamp(Math.round(Number(player.fatigue)+minutes*.38),0,100);
  player.sharpness=clamp(Math.round((Number(player.sharpness)+Math.min(3,minutes/90*3))*100)/100,20,100);
  let moraleShift=result>0?2:result===0?1:-2;if(rating>=7.5)moraleShift+=1;else if(rating<=5.4)moraleShift-=1;
  player.morale=clamp(Math.round(Number(player.morale)+moraleShift),20,100);
  let formShift=result>0?1:result<0?-1:0;if(rating>=7.5)formShift+=1;else if(rating<=5.4)formShift-=1;
  player.form=clamp(Number(player.form)+formShift,-5,5);
  if(!Array.isArray(player.matchHistory))player.matchHistory=[];
  player.matchHistory.unshift({date:date,fixtureId:String(fixtureId||""),minutes:minutes,rating:Number(rating.toFixed(1)),goals:goals,assists:assists,result:result>0?"W":result<0?"L":"D"});
  player.matchHistory=player.matchHistory.slice(0,20);
  const age=Number(player.age)||0,ca=Number(player.ca)||0,pa=Number(player.pa)||ca;
  if(age<=28&&ca<pa){
    const ageRate=age<=21?.085:age<=25?.06:.025,performance=clamp(.65+(rating-5)*.11,.65,1.2);
    player.matchXP=clamp((Number(player.matchXP)||0)+(minutes/90)*ageRate*performance,0,1.5);
    if(player.matchXP>=1){
      let candidates;const keeper=String(player.primaryPosition||"")==="GK"||String(player.group||"")==="GK";
      if(keeper)candidates=["positioning","composure","decisions","technique"];
      else if(goals>0||Number(row.shotsOnTarget)>0)candidates=["finishing","composure","offTheBall","decisions"];
      else if(assists>0||Number(row.completedPasses)>8)candidates=["passing","vision","firstTouch","decisions"];
      else if(Number(row.dribblesCompleted)>0)candidates=["dribbling","technique","firstTouch","agility"];
      else if(Number(row.tackles)>0||Number(row.interceptions)>0)candidates=["tackling","positioning","anticipation","strength"];
      else if(String(player.group||"")==="DF")candidates=["positioning","marking","tackling","anticipation"];
      else if(String(player.group||"")==="FW")candidates=["offTheBall","finishing","composure","acceleration"];
      else candidates=["vision","passing","decisions","teamwork"];
      let eligible=candidates.filter(key=>player.attributes&&Number.isFinite(Number(player.attributes[key]))&&Number(player.attributes[key])<20);
      if(!eligible.length)eligible=PLAYER_ATTRIBUTE_KEYS.filter(key=>player.attributes&&Number.isFinite(Number(player.attributes[key]))&&Number(player.attributes[key])<20);
      if(eligible.length){
        const index=Math.min(eligible.length-1,Math.floor(rand(hash(String(player.id)+":"+date+":"+String(fixtureId||"match")+":match-growth"))*eligible.length));
        const key=eligible[index];player.attributes[key]=clamp(Number(player.attributes[key])+1,0,20);
        player.ca=Math.min(pa,ca+1);player.matchXP-=1;refreshPlayerMarketValue(player);
      }
    }
  }
  return true;
}

function ensureCompetitionStatsState(target){
 target=target||state;if(!target||typeof target!=='object')return null;
 const year=Number(target.seasonYear)||Number(String(target.date||'').slice(0,4))||2026;
 let root=target.competitionStats;
 if(!root||typeof root!=='object'||Number(root.version)!==1||Number(root.seasonYear)!==year||!root.competitions||typeof root.competitions!=='object')
  root=target.competitionStats={version:1,seasonYear:year,competitions:{}};
 return root;
}
function recordCompetitionPlayerRows(target,competitionId,fixtureId,rows){
 target=target||state;const id=String(competitionId||''),fixture=String(fixtureId||'');
 if(!target||!id||!fixture||!Array.isArray(rows))return false;
 const root=ensureCompetitionStatsState(target),bucket=root.competitions[id]||(root.competitions[id]={players:{},processedFixtures:[]});
 if(!bucket.players||typeof bucket.players!=='object')bucket.players={};
 if(!Array.isArray(bucket.processedFixtures))bucket.processedFixtures=[];
 if(bucket.processedFixtures.indexOf(fixture)>=0)return false;
 const seen=Object.create(null);
 rows.forEach(function(row){
  if(!row||row.playerId===null||row.playerId===undefined)return;
  const pid=String(row.playerId),clubId=String(row.clubId||'');
  if(!pid||!clubId||seen[pid])return;seen[pid]=true;
  const minutes=Math.max(0,Math.round(Number(row.minutesPlayed)||0));if(minutes<=0)return;
  let p=bucket.players[pid];
  if(!p)p=bucket.players[pid]={playerId:pid,clubId:clubId,name:String(row.name||pid),role:String(row.group||row.role||''),
   appearances:0,goals:0,assists:0,minutesPlayed:0,ratingTotal:0,averageRating:0,cleanSheets:0,
   shots:0,shotsOnTarget:0,tackles:0,interceptions:0,saves:0,yellowCards:0,redCards:0};
  p.clubId=clubId;if(row.name)p.name=String(row.name);if(row.group||row.role)p.role=String(row.group||row.role);
  const rating=Number.isFinite(Number(row.rating))?Math.max(4.5,Math.min(10,Number(row.rating))):6;
  p.appearances++;p.minutesPlayed+=minutes;p.goals+=Math.max(0,Math.round(Number(row.goals)||0));
  p.assists+=Math.max(0,Math.round(Number(row.assists)||0));p.ratingTotal+=rating;
  p.averageRating=Number((p.ratingTotal/p.appearances).toFixed(2));
  p.cleanSheets+=Math.max(0,Math.round(Number(row.cleanSheets)||0));
  ['shots','shotsOnTarget','tackles','interceptions','saves','yellowCards','redCards'].forEach(function(k){p[k]+=Math.max(0,Math.round(Number(row[k])||0));});
 });
 bucket.processedFixtures.push(fixture);
 if(bucket.processedFixtures.length>5000)bucket.processedFixtures=bucket.processedFixtures.slice(-5000);
 return true;
}
function recordCompetitionPlayerPerformance(snapshot,meta,target){
 target=target||state;
 if(!snapshot||!snapshot.score||!Array.isArray(snapshot.playerStats)||!meta||!meta.fixtureId)return false;
 const managed=String(meta.managedClubId||target.managedClubId||''),opponent=String(meta.opponentClubId||'');
 if(!managed||!opponent)return false;
 const mg=Math.max(0,Number(meta.managedGoals)||0),og=Math.max(0,Number(meta.opponentGoals)||0);
 const rows=snapshot.playerStats.map(function(row){
  if(!row||row.playerId===null||row.playerId===undefined)return null;
  const isManaged=row.side==='home',conceded=isManaged?og:mg,role=String(row.group||row.position||row.role||'');
  return Object.assign({},row,{playerId:String(row.playerId),clubId:isManaged?managed:opponent,group:role,
   cleanSheets:/^(GK|G|GOALKEEPER)/i.test(role)&&conceded===0?1:0});
 }).filter(Boolean);
 return recordCompetitionPlayerRows(target,meta.competitionId||meta.leagueId,meta.fixtureId,rows);
}
function simulateAICompetitionPlayerRows(target,match,homeGoals,awayGoals,rosterIndex){
 if(!target||!match)return [];const all=Array.isArray(target.players)?target.players:[];
 function groupOf(p){
  const g=String(p&&p.group||'');if(['GK','DF','MF','FW'].indexOf(g)>=0)return g;
  const pos=String(p&&p.primaryPosition||'').toUpperCase();
  if(pos==='GK')return 'GK';if(['CB','RB','LB','RWB','LWB'].indexOf(pos)>=0)return 'DF';
  if(['ST','CF','LW','RW'].indexOf(pos)>=0)return 'FW';return 'MF';
 }
 function squad(clubId){
  const indexed=rosterIndex&&rosterIndex.get(String(clubId));
  const available=Array.isArray(indexed)
   ?indexed.filter(p=>p&&!p.retired&&!p.isAcademyPlayer)
   :all.filter(p=>p&&!p.retired&&!p.isAcademyPlayer&&String(p.clubId)===String(clubId));
  const used=Object.create(null),selected=[];
  function take(group,count){
   available.filter(p=>!used[String(p.id)]&&groupOf(p)===group)
    .sort((a,b)=>(Number(b.ca||b.currentAbility||50)-Number(a.ca||a.currentAbility||50))||
      hash(String(match.id)+':'+clubId+':'+a.id)-hash(String(match.id)+':'+clubId+':'+b.id))
    .slice(0,count).forEach(p=>{used[String(p.id)]=true;selected.push(p);});
  }
  [['GK',1],['DF',4],['MF',3],['FW',3]].forEach(s=>take(s[0],s[1]));
  if(selected.length<11)available.filter(p=>!used[String(p.id)])
   .sort((a,b)=>Number(b.ca||50)-Number(a.ca||50)).slice(0,11-selected.length)
   .forEach(p=>{used[String(p.id)]=true;selected.push(p);});
  return selected.slice(0,11);
 }
 function sideRows(clubId,goals,conceded,side){
  const rows=squad(clubId).map(p=>({playerId:String(p.id),clubId:String(clubId),name:String(p.name||p.id),
   group:groupOf(p),minutesPlayed:90,goals:0,assists:0,rating:6.2,
   cleanSheets:groupOf(p)==='GK'&&conceded===0?1:0}));
  const attackers=rows.filter(p=>p.group==='FW'||p.group==='MF'),pool=attackers.length?attackers:rows;
  for(let i=0;i<Math.max(0,Math.min(8,Number(goals)||0));i++){
   if(!pool.length)break;const scorer=pool[hash(String(match.id)+':'+side+':goal:'+i)%pool.length];scorer.goals++;
   if(rows.length>1&&hash(String(match.id)+':'+side+':assist:'+i)%100<74){
    const helpers=rows.filter(p=>p.playerId!==scorer.playerId);
    if(helpers.length)helpers[hash(String(match.id)+':'+side+':helper:'+i)%helpers.length].assists++;
   }
  }
  const result=goals>conceded?1:goals<conceded?-1:0;
  rows.forEach(p=>{const variation=(hash(String(match.id)+':'+side+':rating:'+p.playerId)%900)/1000-.45;
   p.rating=Math.max(4.5,Math.min(10,Number((6.15+(result>0?.35:result<0?-.2:0)+p.goals*.48+p.assists*.24+variation).toFixed(1))));});
  return rows;
 }
 return sideRows(match.homeId,Number(homeGoals)||0,Number(awayGoals)||0,'home')
  .concat(sideRows(match.awayId,Number(awayGoals)||0,Number(homeGoals)||0,'away'));
}
function competitionTeamStatistics(target,competitionId){
 target=target||state;
 const matches=(target&&target.schedule&&target.schedule[competitionId]||[]).filter(m=>m&&m.played),teams=Object.create(null);
 function getTeam(clubId){
  const id=String(clubId||'');
  if(!teams[id]){const club=typeof clubById!=='undefined'&&clubById.get?clubById.get(id):null;
   teams[id]={clubId:id,clubName:club?(club.shortName||club.name):id,played:0,w:0,d:0,l:0,gf:0,ga:0,gd:0,pts:0,cleanSheets:0};}
  return teams[id];
 }
 matches.forEach(m=>{
  const h=getTeam(m.homeId),a=getTeam(m.awayId),hg=Math.max(0,Number(m.homeGoals)||0),ag=Math.max(0,Number(m.awayGoals)||0);
  h.played++;a.played++;h.gf+=hg;h.ga+=ag;a.gf+=ag;a.ga+=hg;if(ag===0)h.cleanSheets++;if(hg===0)a.cleanSheets++;
  if(hg>ag){h.w++;h.pts+=3;a.l++;}else if(ag>hg){a.w++;a.pts+=3;h.l++;}
  else if(m.winnerId===m.homeId){h.w++;h.pts+=3;a.l++;}else if(m.winnerId===m.awayId){a.w++;a.pts+=3;h.l++;}
  else{h.d++;a.d++;h.pts++;a.pts++;}
 });
 return Object.values(teams).map(t=>{t.gd=t.gf-t.ga;return t;})
  .sort((a,b)=>b.w-a.w||b.gd-a.gd||b.gf-a.gf||a.clubName.localeCompare(b.clubName));
}
function renderCompetitionStatisticsPanel(competitionId){
 const target=state,fixtures=(target.schedule&&target.schedule[competitionId]||[]).filter(m=>m&&m.played);
 const goals=fixtures.reduce((sum,m)=>sum+Math.max(0,Number(m.homeGoals)||0)+Math.max(0,Number(m.awayGoals)||0),0);
 const teams=competitionTeamStatistics(target,competitionId),root=ensureCompetitionStatsState(target);
 const bucket=root.competitions[String(competitionId)]||{players:{}};
 const players=Object.values(bucket.players||{}).filter(p=>p&&Number(p.appearances)>0);
 function leaderRows(rows,value){
  return rows.slice(0,5).map((p,i)=>{
   const club=typeof clubById!=='undefined'&&clubById.get?clubById.get(p.clubId):null;
   return '<div class="tf-ts-leader"><b>'+(i+1)+'</b><span><strong>'+esc(p.name)+'</strong><small>'+
    esc(club?(club.shortName||club.name):p.clubId)+'</small></span><em>'+esc(String(value(p)))+'</em></div>';
  }).join('')||'<div class="tf-ts-empty">Пока нет данных</div>';
 }
 const scorers=players.slice().sort((a,b)=>b.goals-a.goals||b.assists-a.assists||b.averageRating-a.averageRating);
 const assists=players.slice().sort((a,b)=>b.assists-a.assists||b.goals-a.goals||b.averageRating-a.averageRating);
 const ratings=players.filter(p=>p.appearances>=3).sort((a,b)=>b.averageRating-a.averageRating||b.appearances-a.appearances);
 const keepers=players.filter(p=>p.cleanSheets>0).sort((a,b)=>b.cleanSheets-a.cleanSheets||b.averageRating-a.averageRating);
 const clean=teams.reduce((sum,t)=>sum+t.cleanSheets,0);
 const teamRows=teams.map(t=>'<tr><td>'+esc(t.clubName)+'</td><td>'+t.played+'</td><td>'+t.w+'</td><td>'+t.d+
  '</td><td>'+t.l+'</td><td>'+t.gf+':'+t.ga+'</td><td>'+(t.gd>0?'+'+t.gd:t.gd)+'</td><td>'+t.cleanSheets+'</td></tr>').join('')||
  '<tr><td colspan="8">Матчи ещё не сыграны.</td></tr>';
 const note=fixtures.length&&!players.length?'<p class="tf-ts-note">Персональные показатели накапливаются с матчей этой версии. Старые результаты сохраняются без выдуманной статистики игроков.</p>':'';
 return '<details class="tf-tournament-stats"><summary><span>Статистика турнира</span><small>'+fixtures.length+' матч. · '+goals+' голов</small></summary>'+
  '<div class="tf-ts-body"><div class="tf-ts-metrics"><div><small>Сыграно матчей</small><b>'+fixtures.length+'</b></div>'+
  '<div><small>Забито мячей</small><b>'+goals+'</b></div><div><small>Голов за матч</small><b>'+
  (fixtures.length?(goals/fixtures.length).toFixed(2).replace('.',','):'0,00')+'</b></div><div><small>Сухие матчи клубов</small><b>'+clean+'</b></div></div>'+
  '<h4>Командная статистика</h4><div class="tf-ts-table-wrap"><table class="tf-ts-table"><thead><tr><th>Клуб</th><th>И</th><th>В</th><th>Н</th><th>П</th><th>Мячи</th><th>РМ</th><th>СМ</th></tr></thead><tbody>'+teamRows+'</tbody></table></div>'+
  '<div class="tf-ts-leaders"><section><h4>Бомбардиры</h4>'+leaderRows(scorers,p=>p.goals)+'</section>'+
  '<section><h4>Ассистенты</h4>'+leaderRows(assists,p=>p.assists)+'</section>'+
  '<section><h4>Средняя оценка · от 3 матчей</h4>'+leaderRows(ratings,p=>Number(p.averageRating).toFixed(2).replace('.',','))+'</section>'+
  '<section><h4>Вратари · сухие матчи</h4>'+leaderRows(keepers,p=>p.cleanSheets)+'</section></div>'+note+'</div></details>';
}

function recordMatchPerformance(snapshot,meta){
  if(!snapshot||!snapshot.score||!Array.isArray(snapshot.playerStats)||!meta||!meta.fixtureId)return {processed:false,players:0};
  if(typeof recordCompetitionPlayerPerformance==='function')recordCompetitionPlayerPerformance(snapshot,meta,state);
  if(!state.dynamics||typeof state.dynamics!=="object")state.dynamics={};
  if(!Array.isArray(state.dynamics.processedMatchIds))state.dynamics.processedMatchIds=[];
  const date=String(meta.date||state.date||""),fixtureId=date+":"+String(meta.fixtureId);
  if(state.dynamics.processedMatchIds.indexOf(fixtureId)>=0)return {processed:false,duplicate:true,players:0};
  const managedGoals=Number.isFinite(Number(meta.managedGoals))?Number(meta.managedGoals):Number(snapshot.score.home)||0;
  const opponentGoals=Number.isFinite(Number(meta.opponentGoals))?Number(meta.opponentGoals):Number(snapshot.score.away)||0;
  const result=managedGoals>opponentGoals?1:managedGoals<opponentGoals?-1:0,seen=Object.create(null);
  let updated=0;
  snapshot.playerStats.forEach(function(row){
    if(!row||row.side!=="home"||row.playerId===null||row.playerId===undefined)return;
    const id=String(row.playerId);if(seen[id])return;seen[id]=true;
    const player=state.players.find(item=>String(item.id)===id&&item.clubId===state.managedClubId&&!item.retired);
    if(player&&applyPlayerMatchProgress(player,row,result,date,fixtureId))updated++;
  });
  state.dynamics.processedMatchIds.push(fixtureId);state.dynamics.processedMatchIds=state.dynamics.processedMatchIds.slice(-200);
  state.dynamics.lastProcessedMatchDate=date;return {processed:true,players:updated,result:result};
}

function completePlayerProfiles(players){
  const personalities=['Решительный','Профессионал','Спокойный','Амбициозный','Уверенный','Уравновешенный','Лидер'];
  (Array.isArray(players)?players:[]).forEach(function(player){
    if(!player||typeof player!=='object')return;
    if(!player.attributes||typeof player.attributes!=='object'||Array.isArray(player.attributes))player.attributes={};
    const attrs=player.attributes;
    const existing=Object.keys(attrs).map(function(key){return Number(attrs[key]);}).filter(function(value){return Number.isFinite(value)&&value>=0&&value<=20;});
    const ca=Number(player.ca);
    const base=existing.length?existing.reduce(function(sum,value){return sum+value;},0)/existing.length:(Number.isFinite(ca)?ca/10:10);
    const id=String(player.id||player.name||'player');
    const seed=id.split('').reduce(function(sum,char,index){return sum+char.charCodeAt(0)*(index+1);},37);
    const position=String(player.primaryPosition||'');
    const group=String(player.group||'');
    PLAYER_ATTRIBUTE_KEYS.forEach(function(key,index){
      const current=attrs[key];
      if(current!==null&&current!==undefined&&current!==''&&Number.isFinite(Number(current))){
        attrs[key]=clamp(Math.round(Number(current)),0,20);
        return;
      }
      let bias=0;
      if((key==='crossing'||key==='dribbling'||key==='acceleration'||key==='pace')&&['RB','LB','RWB','LWB','RW','LW','RM','LM'].includes(position))bias=2;
      if((key==='heading'||key==='jumping'||key==='strength'||key==='marking')&&['CB','GK'].includes(position))bias=2;
      if((key==='finishing'||key==='offTheBall'||key==='longShots')&&['ST','CF','LW','RW'].includes(position))bias=2;
      if((key==='vision'||key==='passing'||key==='technique')&&['CM','AM','DM'].includes(position))bias=2;
      attrs[key]=clamp(Math.round(base+Math.round((rand(seed+index*31+911)-0.5)*6)+bias),0,20);
    });
    if(!player.preferredFoot&&!player.foot)player.preferredFoot=rand(seed+1201)>.27?'Правая':'Левая';
    const currentHeight=Number(player.heightCm||player.height);
    if(!Number.isFinite(currentHeight)||currentHeight<140){
      const heightBase=position==='GK'?189:position==='CB'?186:group==='DF'?181:group==='FW'?179:178;
      player.heightCm=heightBase+Math.round((rand(seed+1202)-0.5)*16);
    }else player.heightCm=Math.round(currentHeight);
    const height=Number(player.heightCm)||178;
    const currentWeight=Number(player.weightKg||player.weight);
    if(!Number.isFinite(currentWeight)||currentWeight<40)player.weightKg=Math.round((height/100)*(height/100)*22+(rand(seed+1203)-0.5)*7);
    else player.weightKg=Math.round(currentWeight);
    if(!player.personality&&!player.character)player.personality=personalities[Math.floor(rand(seed+1204)*personalities.length)];
    if(player.reputation===null||player.reputation===undefined||player.reputation==='')player.reputation=clamp(Math.round((Number.isFinite(ca)?ca:100)/38),1,5);
    if(!Array.isArray(player.traits))player.traits=[];
    if(player.traits.length===0){
      const styleCandidates=[];
      if(attrs.dribbling>=9)styleCandidates.push({score:attrs.dribbling,label:'Любит обыгрывать'});
      if(attrs.longShots>=9)styleCandidates.push({score:attrs.longShots,label:'Бьёт издали'});
      if(attrs.crossing>=9)styleCandidates.push({score:attrs.crossing,label:'Часто навешивает'});
      if(attrs.offTheBall>=10)styleCandidates.push({score:attrs.offTheBall,label:'Открывается за спину'});
      if(attrs.passing>=10)styleCandidates.push({score:attrs.passing,label:'Играет в пас'});
      if(attrs.acceleration>=10)styleCandidates.push({score:attrs.acceleration,label:'Резко ускоряется'});
      if(attrs.heading>=10)styleCandidates.push({score:attrs.heading,label:'Играет головой'});
      if(!styleCandidates.length){
        const fallbacks={
          GK:['Играет на линии','Контролирует штрафную'],
          DF:['Сохраняет позицию','Играет просто и надёжно'],
          MF:['Помогает в центре поля','Участвует в розыгрыше мяча'],
          FW:['Ищет свободное пространство','Играет на острие атаки']
        };
        const options=fallbacks[player.group]||fallbacks.MF;
        styleCandidates.push({score:2,label:options[Math.floor(rand(seed+1301)*options.length)]});
      }
      styleCandidates.sort(function(a,b){return b.score-a.score;});
      player.traits=styleCandidates.slice(0,3).map(function(item){return item.label;});
    }
    if(!player.seasonStats||typeof player.seasonStats!=='object')player.seasonStats={appearances:0,goals:0,assists:0,xG:0,xA:0,averageRating:null};
    ensurePlayerDynamics(player);
    refreshPlayerMarketValue(player);
  });
}

function estimatePlayerFinancials(caValue,paValue,ageValue,club){
 const ca=clamp(Number(caValue)||0,1,200);
 const pa=clamp(Number(paValue)||ca,ca,200);
 const age=clamp(Number(ageValue)||25,16,45);
 const reputation=clamp(Number(club&&club.reputation)||Number(club&&club.strength)||70,40,100);
 const potentialGap=Math.min(25,Math.max(0,pa-ca));
 const marketAgeFactor=age<=20?1.28:age<=23?1.18:age<=26?1.12:age<=29?1.02:age<=32?0.90:0.75;
 const marketPotentialFactor=1+potentialGap*0.012;
 const clubValueFactor=0.86+reputation/350;
 const wageAgeFactor=age<=20?0.72:age<=23?0.84:age<=26?0.98:age<=30?1:age<=33?0.94:0.82;
 const wagePotentialFactor=0.96+Math.min(20,potentialGap)*0.004;
 const clubWageFactor=0.90+reputation/650;
 return {
  marketValue:Math.max(10000,Math.round(ca*ca*1150*marketAgeFactor*marketPotentialFactor*clubValueFactor)),
  weeklyWage:Math.max(100,Math.round((ca*ca*8+200)*wageAgeFactor*wagePotentialFactor*clubWageFactor))
 };
}

function seededPlayer(club,index,seasonYear=2026){let seed=club.id.split('').reduce((s,c)=>s+c.charCodeAt(0),0)*991+index*71+seasonYear*13;let age=16+Math.floor(rand(seed)*19),pos=posSets[Math.floor(rand(seed+1)*posSets.length)],base=club.strength-10+rand(seed+2)*22,ca=clamp(Math.round(base+(rand(seed+3)-.5)*16),52,club.tier===1?174:150),pa=clamp(ca+Math.round(rand(seed+4)*48),ca,195);let attr={};PLAYER_ATTRIBUTE_KEYS.forEach((k,i)=>attr[k]=clamp(Math.round(ca/10+rand(seed+i+8)*5-4),0,20));let primary=pos[0],financials=estimatePlayerFinancials(ca,pa,age,club);return{id:`gen-${club.id}-${seasonYear}-${index}`,name:firstNames[Math.floor(rand(seed+5)*firstNames.length)]+' '+surnames[Math.floor(rand(seed+6)*surnames.length)],clubId:club.id,clubName:club.name,age,nationality:(nations[club.countryCode]||['Иностранный игрок'])[Math.floor(rand(seed+7)*(nations[club.countryCode]||['Иностранный игрок']).length)],positions:pos,primaryPosition:primary,group:primary==='GK'?'GK':(['CB','RB','LB','RWB','LWB'].includes(primary)?'DF':(['ST','CF','LW','RW'].includes(primary)?'FW':'MF')),ca,pa,attributes:attr,weeklyWage:financials.weeklyWage,marketValue:financials.marketValue,contractUntil:`${seasonYear+1+Math.floor(rand(seed+9)*4)}-06-30`,trainingXP:0,source:'generated',isReal:false,listed:rand(seed+10)>.88};}
const clubById=new Map(W.clubs.map(c=>[c.id,c]));const clubByName=new Map(W.clubs.map(c=>[c.name,c]));
function refreshPlayerMarketValue(player){
  if(!player)return 0;
  const club=clubById.get(player.clubId)||null;
  const financials=estimatePlayerFinancials(player.ca,player.pa,player.age,club);
  player.marketValue=financials.marketValue;
  return player.marketValue;
}
function leagueScheduleBreak(date,countryCode,seasonYear){
 const year=Number(seasonYear)||Number(date.slice(0,4));
 const fixed=[[year+"-09-21",year+"-10-06"],[year+"-11-09",year+"-11-17"],[(year+1)+"-03-22",(year+1)+"-03-30"]];
 if(fixed.some(range=>date>=range[0]&&date<=range[1]))return true;
 if(countryCode==="GER"&&date>=year+"-12-21"&&date<=(year+1)+"-01-07")return true;
 if(countryCode==="FRA"&&date>=year+"-12-14"&&date<=(year+1)+"-01-02")return true;
 if(countryCode==="ESP"&&date>=year+"-12-20"&&date<=(year+1)+"-01-02")return true;
 if(countryCode==="ITA"&&date>=year+"-12-24"&&date<=(year+1)+"-01-03")return true;
 return false;
}
function makeSchedule(league,seasonStart,notBefore){
 const teams=W.clubs.filter(c=>c.leagueId===league.id);let arr=teams.slice();const n=arr.length,rounds=[];
 if(n<2)return [];
 if(n%2)arr.push(null);
 const count=arr.length,roundCount=count-1,totalRounds=roundCount*2,year=Number(String(seasonStart).slice(0,4)),countryCode=league.countryCode||"",leagueId=league.id;
 const starts={"eng-pl":"08-21","eng-ch":"08-14","esp-1":"08-14","ger-1":"08-28","ita-1":"08-22","fra-1":"08-22"};
 let firstDate=year+"-"+(starts[leagueId]||"08-15"),weekday=new Date(firstDate+"T12:00:00Z").getUTCDay();
 if(weekday!==6)firstDate=addDays(firstDate,(6-weekday+7)%7);
 if(notBefore&&String(notBefore)>=firstDate){
  const next=addDays(String(notBefore),1),nextDay=new Date(next+"T12:00:00Z").getUTCDay();
  firstDate=addDays(next,(6-nextDay+7)%7);
 }
 const midweekRounds=new Set(),restWeekRounds=new Set(),fixedMidweekDates={};
 if(leagueId==="eng-pl"){
  [3].forEach(r=>midweekRounds.add(r));
 }else if(leagueId==="eng-ch"){
  [3,5,7,10,13,16,19,22,25,28,31,35,39].forEach(r=>midweekRounds.add(r));
 }else if(leagueId==="esp-1"){
  [8,18,28].forEach(r=>midweekRounds.add(r));
 }else if(leagueId==="ger-1"){
  fixedMidweekDates[16]=(year+1)+"-01-19";
  fixedMidweekDates[22]=(year+1)+"-03-03";
 }else if(leagueId==="ita-1"){
  [2,11,20,29].forEach(r=>midweekRounds.add(r));
  fixedMidweekDates[8]=year+"-10-28";
  fixedMidweekDates[17]=(year+1)+"-01-06";
 }
 const roundDates=[];
 let cursor=firstDate;
 for(let r=0;r<totalRounds;r++){
  if(r>0){
   const previousWeekday=new Date(cursor+"T12:00:00Z").getUTCDay(),fixedDate=fixedMidweekDates[r];
   if(fixedDate&&fixedDate>cursor&&fixedDate>roundDates[r-1])cursor=fixedDate;
   else if(midweekRounds.has(r))cursor=addDays(cursor,previousWeekday===6?3:4);
   else if(previousWeekday===2)cursor=addDays(cursor,4);
   else if(previousWeekday===3)cursor=addDays(cursor,3);
   else cursor=addDays(cursor,7);
   if(restWeekRounds.has(r))cursor=addDays(cursor,7);
  }
  let guard=0;
  while(leagueScheduleBreak(cursor,countryCode,year)&&guard++<10)cursor=addDays(cursor,7);
  if(roundDates.length&&cursor<=roundDates[roundDates.length-1])cursor=addDays(roundDates[roundDates.length-1],7);
  roundDates.push(cursor);
 }
 for(let r=0;r<roundCount;r++){
  const games=[];
  for(let i=0;i<count/2;i++){
   const a=arr[i],b=arr[count-1-i];
   if(a&&b){
    const home=(r+i)%2===0?a:b,away=home===a?b:a,base=roundDates[r],baseDay=new Date(base+"T12:00:00Z").getUTCDay(),midweek=baseDay===2||baseDay===3,finalRound=r===roundCount-1&&['eng-ch','ger-1','fra-1'].includes(leagueId),sunday=!midweek&&i%5===4&&!finalRound&&!leagueScheduleBreak(addDays(base,1),countryCode,year),date=sunday?addDays(base,1):base;
    games.push({id:league.id+"-"+(r+1)+"-"+i,leagueId:league.id,competitionId:league.id,competitionType:"league",homeId:home.id,awayId:away.id,date,roundIndex:r,fixtureIndex:i,roundName:"Тур "+(r+1),kickoff:midweek?"20:00":(sunday?"16:30":(i%4===0?"17:30":"15:00")),played:false,homeGoals:null,awayGoals:null});
   }
  }
  rounds.push(games);
  arr=[arr[0],arr[count-1],...arr.slice(1,count-1)];
 }
 const first=rounds.flat(),second=[];
 rounds.forEach((games,r)=>games.forEach(match=>{
  const secondRound=r+roundCount,base=roundDates[secondRound],gameIndex=Number(match.fixtureIndex)||0,baseDay=new Date(base+"T12:00:00Z").getUTCDay(),midweek=baseDay===2||baseDay===3,finalRound=secondRound===totalRounds-1&&['eng-ch','ger-1','fra-1'].includes(leagueId),sunday=!midweek&&gameIndex%5===4&&!finalRound&&!leagueScheduleBreak(addDays(base,1),countryCode,year),date=sunday?addDays(base,1):base;
  second.push({...match,id:match.id+"-2",homeId:match.awayId,awayId:match.homeId,date,roundIndex:secondRound,roundName:"Тур "+(secondRound+1),kickoff:midweek?"20:00":(sunday?"16:30":match.kickoff),played:false,homeGoals:null,awayGoals:null});
 }));
 return first.concat(second).sort((a,b)=>a.date.localeCompare(b.date)||String(a.kickoff).localeCompare(String(b.kickoff)));
}
function ensureLeagueScheduleState(target){
 if(!target||!target.schedule)return false;
 const version=Number(target.leagueScheduleVersion||0),year=Number(target.seasonYear)||2026;
 if(version>=4)return true;
 const leagueIds=new Set(W.leagues.map(league=>league.id));
 const existing=Object.keys(target.schedule).flatMap(id=>leagueIds.has(id)?(target.schedule[id]||[]):[]);
 const hasPlayed=existing.some(match=>match&&match.played);
 if(!hasPlayed)W.leagues.forEach(league=>{target.schedule[league.id]=makeSchedule(league,year+"-07-01",target.date);});
 target.leagueScheduleVersion=4;
 return true;
}
const CLUB_MANAGER_STYLES = [
 {id:"possession",name:"Контроль мяча",philosophy:"Разыгрывать мяч через короткий пас, создавать свободные зоны и управлять темпом.",formation:"4-3-3",mentality:"balanced",
  instructions:{shape:{width:"wide",tempo:"medium",passing:"short",buildUp:"patient",creativity:"expressive"},defence:{press:"high",line:"high",block:"low",tackling:"normal"},attack:{finalThird:"work",overlap:"both",counter:"off",passIntoSpace:false,dribbling:"more"}}},
 {id:"gegenpress",name:"Контрпрессинг",philosophy:"Мгновенно возвращать мяч после потери и атаковать до того, как соперник перестроится.",formation:"4-2-3-1",mentality:"attacking",
  instructions:{shape:{width:"wide",tempo:"high",passing:"short",buildUp:"quick",creativity:"expressive"},defence:{press:"high",line:"high",block:"low",tackling:"aggressive"},attack:{finalThird:"early",overlap:"both",counter:"on",passIntoSpace:true,dribbling:"more"}}},
 {id:"low-block",name:"Низкий блок и контратаки",philosophy:"Сохранять компактность, закрывать центр и быстро выходить в свободное пространство.",formation:"4-1-4-1",mentality:"defensive",
  instructions:{shape:{width:"narrow",tempo:"medium",passing:"direct",buildUp:"quick",creativity:"disciplined"},defence:{press:"low",line:"deep",block:"high",tackling:"normal"},attack:{finalThird:"early",overlap:"none",counter:"on",passIntoSpace:true,dribbling:"less"}}},
 {id:"wing-play",name:"Фланговая игра",philosophy:"Растягивать оборону шириной, подключать фланговых защитников и создавать численное преимущество у бровки.",formation:"3-4-2-1",mentality:"balanced",
  instructions:{shape:{width:"wide",tempo:"high",passing:"direct",buildUp:"quick",creativity:"expressive"},defence:{press:"medium",line:"standard",block:"low",tackling:"normal"},attack:{finalThird:"work",overlap:"both",counter:"on",passIntoSpace:true,dribbling:"more"}}},
 {id:"vertical",name:"Вертикальный футбол",philosophy:"Быстро доставлять мяч вперёд, атаковать пространство и ускорять переходы.",formation:"4-3-3",mentality:"attacking",
  instructions:{shape:{width:"wide",tempo:"high",passing:"direct",buildUp:"quick",creativity:"disciplined"},defence:{press:"medium",line:"high",block:"low",tackling:"normal"},attack:{finalThird:"early",overlap:"both",counter:"on",passIntoSpace:true,dribbling:"more"}}},
 {id:"compact-control",name:"Компактный контроль",philosophy:"Держать короткие расстояния между линиями, безопасно владеть мячом и контролировать центр.",formation:"4-2-3-1",mentality:"balanced",
  instructions:{shape:{width:"narrow",tempo:"medium",passing:"short",buildUp:"patient",creativity:"disciplined"},defence:{press:"medium",line:"standard",block:"high",tackling:"normal"},attack:{finalThird:"work",overlap:"one",counter:"off",passIntoSpace:false,dribbling:"less"}}},
 {id:"high-press",name:"Высокий прессинг",philosophy:"Встречать соперника высоко, навязывать борьбу и вынуждать ошибаться при выходе из обороны.",formation:"4-1-4-1",mentality:"attacking",
  instructions:{shape:{width:"wide",tempo:"high",passing:"short",buildUp:"quick",creativity:"disciplined"},defence:{press:"high",line:"high",block:"low",tackling:"aggressive"},attack:{finalThird:"early",overlap:"one",counter:"on",passIntoSpace:true,dribbling:"less"}}},
 {id:"fluid-attack",name:"Подвижная атака",philosophy:"Использовать ротации между атакующими полузащитниками, перегружать зоны и менять направление атаки.",formation:"3-4-2-1",mentality:"attacking",
  instructions:{shape:{width:"wide",tempo:"high",passing:"short",buildUp:"patient",creativity:"expressive"},defence:{press:"medium",line:"high",block:"low",tackling:"normal"},attack:{finalThird:"work",overlap:"both",counter:"on",passIntoSpace:true,dribbling:"more"}}}
];
function ensureClubManagerData(target){
 if(!target)return false;
 if(!target.managers||typeof target.managers!=="object"||Array.isArray(target.managers))target.managers={};
 const firstNames=["Marco","Thomas","Daniel","Miguel","Luca","Andre","Martin","David","Rafael","Oliver","Stefan","Nicolas","Patrick","Javier","Matteo","Alexander"];
 const surnames=["Keller","Moreau","Bellini","Silva","Schneider","Martin","Romero","Fischer","Costa","Weber","Laurent","Muller"];
 (W.clubs||[]).forEach(function(club,index){
  if(!club||!club.id)return;
  const current=target.managers[club.id];
  if(current&&current.name&&current.styleId&&current.formation&&current.formation!=="4-4-2"&&current.instructions)return;
  const style=CLUB_MANAGER_STYLES[index%CLUB_MANAGER_STYLES.length];
  const name=firstNames[index%firstNames.length]+" "+surnames[Math.floor(index/firstNames.length)%surnames.length];
  target.managers[club.id]={
   id:"manager-"+club.id,name:name,clubId:club.id,
   styleId:style.id,styleName:style.name,philosophy:style.philosophy,
   formation:style.formation,mentality:style.mentality,
   instructions:JSON.parse(JSON.stringify(style.instructions)),
   ability:Math.max(58,Math.min(92,Math.round(Number(club.reputation||club.strength||70)*0.72+18+(hash(String(club.id)+":manager-ability")%9)-4))),
   experience:4+(hash(String(club.id)+":manager-experience")%24)
  };
 });
 // Apply data-backed fictional manager identities to new careers and existing saves.
 (Array.isArray(W.scoutedManagers)?W.scoutedManagers:[]).forEach(function(profile){
  if(!profile||!profile.clubId||!target.managers[profile.clubId])return;
  const current=target.managers[profile.clubId];
  const style=CLUB_MANAGER_STYLES.find(function(item){return item.id===profile.styleId;})||CLUB_MANAGER_STYLES[0];
  target.managers[profile.clubId]=Object.assign({},current,{
   id:"manager-"+profile.clubId,name:String(profile.name||current.name),clubId:profile.clubId,
   styleId:style.id,styleName:style.name,philosophy:style.philosophy,
   formation:String(profile.formation||style.formation),mentality:style.mentality,
   instructions:JSON.parse(JSON.stringify(style.instructions)),
   ability:Math.max(55,Math.min(96,Number(profile.ability)||current.ability)),
   coachRating:Number(profile.coachRating)||0,
   worldRank:Number(profile.worldRank)||0,
   matchesAtClub:Number(profile.matchesAtClub)||0,
   experienceText:String(profile.experienceText||current.experience+" лет опыта"),
   scoutedManager:true,source:String(profile.source||"Scouting profile 2026/27")
  });
 });
 return true;
}
function blankStats(){return{played:0,w:0,d:0,l:0,gf:0,ga:0,pts:0}}
function makeStandings(){let o={};for(const l of W.leagues){o[l.id]={};for(const c of W.clubs.filter(x=>x.leagueId===l.id))o[l.id][c.id]=blankStats()}return o}
function applyScoutedPlayerProfiles(players){
 if(!Array.isArray(players))return false;
 // Remove legacy named entries from existing career saves before assigning the anonymised profiles.
 for(let i=players.length-1;i>=0;i--){
  if(players[i]&&(players[i].isReal===true||/^real-/i.test(String(players[i].id||""))))players.splice(i,1);
 }
 (Array.isArray(W.scoutedPlayers)?W.scoutedPlayers:[]).forEach(function(profile){
  if(!profile||!profile.id||!profile.clubName)return;
  const club=clubByName.get(profile.clubName);
  if(!club)return;
  let slot=players.findIndex(function(item){return item&&String(item.id)===String(profile.id);});
  if(slot<0)slot=players.findIndex(function(item){
   return item&&item.clubId===club.id&&item.primaryPosition===profile.primaryPosition&&
    item.isScoutedStar!==true&&item.source==="generated";
  });
  if(slot<0)slot=players.findIndex(function(item){
   return item&&item.clubId===club.id&&item.isScoutedStar!==true&&item.source==="generated";
  });
  const base=slot>=0?players[slot]:{};
  const financials=estimatePlayerFinancials(profile.ca,profile.pa,profile.age,club);
  const group=profile.primaryPosition==="GK"?"GK":(["CB","RB","LB","RWB","LWB"].includes(profile.primaryPosition)?"DF":(["ST","CF","LW","RW"].includes(profile.primaryPosition)?"FW":"MF"));
  const upgraded=Object.assign({},base,profile,{
   id:String(profile.id),clubId:club.id,clubName:club.name,group:profile.group||group,
   isReal:false,isScoutedStar:true,listed:false,
   source:String(profile.source||"Скаутская оценка по открытым данным 2026/27"),
   weeklyWage:Number(profile.weeklyWage)>0?Math.round(Number(profile.weeklyWage)):financials.weeklyWage,
   marketValue:Number(profile.marketValue)>0?Math.round(Number(profile.marketValue)):financials.marketValue,
   contractUntil:profile.contractUntil||base.contractUntil||"2029-06-30"
  });
  if(slot>=0)players[slot]=upgraded;else players.push(upgraded);
 });
 return true;
}
function makeInitial(){
 let players=[];
 for(const club of W.clubs)for(let index=0;index<25;index++)players.push(seededPlayer(club,index));
 applyScoutedPlayerProfiles(players);
 completePlayerProfiles(players);
 let leagueSchedules={};
 for(const league of W.leagues)leagueSchedules[league.id]=makeSchedule(league,'2026-07-01');
 let startClub=clubByName.get('Arsenal')||W.clubs[0];
 let state={schema:2,scoutingVersion:2,version:'2.1.0',date:'2026-07-01',managedClubId:startClub.id,seasonYear:2026,players,leagues:W.leagues,clubs:W.clubs,schedule:leagueSchedules,leagueScheduleVersion:4,standings:makeStandings(),history:[],trophyCabinet:[],cups:[],competitionSeason:2026,cupScheduleVersion:2,continentalCups:[],continentalCompetitionSeason:0,continentalPreviousRankings:null,transferLog:[],calendarNotes:[],cash:Math.round(tfClubFinanceBaseRevenue(startClub).annualRevenue*.14),week:1,lastProcessedDate:'2026-06-30',managers:{}};
 ensureClubManagerData(state);
 ensureNationalCupState(state);
 ensureContinentalCupState(state);
 return state;
}
function ensureWorldClubData(target){
 if(!target||!Array.isArray(target.players))return false;
 target.clubs=W.clubs;
 target.leagues=W.leagues;
 const players=target.players;
 const present=new Set(players.map(function(player){return player&&player.clubId;}).filter(Boolean));
 const missingClubs=(W.clubs||[]).filter(function(club){return club&&club.id&&!present.has(club.id);});
 const scoutingVersion=Number(target.scoutingVersion||0);
 // Current saves already contain the anonymised scouting profiles and normalized
 // attributes. Avoid walking every player and recalculating market values at boot.
 if(scoutingVersion>=2&&missingClubs.length===0)return true;
 const playerIds=new Set(players.map(function(player){return player&&String(player.id||"");}).filter(Boolean));
 const addedPlayers=[];
 missingClubs.forEach(function(club){
  for(let index=0;index<25;index++){
   const player=seededPlayer(club,index,Number(target.seasonYear)||2026);
   const id=String(player&&player.id||"");
   if(!id||playerIds.has(id))continue;
   players.push(player);
   addedPlayers.push(player);
   playerIds.add(id);
  }
  present.add(club.id);
 });
 if(scoutingVersion<2){
  if(typeof applyScoutedPlayerProfiles==="function")applyScoutedPlayerProfiles(players);
  else target.players=players.filter(function(player){return player&&player.isReal!==true&&!/^real-/i.test(String(player.id||""));});
  completePlayerProfiles(target.players);
 }else if(addedPlayers.length){
  // Only newly-generated records need normalization in an otherwise current save.
  completePlayerProfiles(addedPlayers);
 }
 target.scoutingVersion=2;
 return true;
}
// Declare the save codec marker before safeLoad() executes during startup.
const TF_CAREER_SAVE_PREFIX="TFCAREER-LZ1:";
let state;function safeLoad(){
 const hostWindow=typeof window!=="undefined"?window:null;
 const failures=[];
 let candidates=[];
 let restoreStage="read";
 let restoreHasPayload=false;
 if(hostWindow){
  hostWindow.TFCareerLoadedFromNative=false;
  hostWindow.TFCareerNeedsMigrationSave=false;
  hostWindow.TFCareerLoadError="";
  hostWindow.TFCareerRestoreFailed=false;
  hostWindow.TFCareerRestoreHadPayload=false;
  hostWindow.TFCareerRestoreStage="read";
  hostWindow.TFCareerRestoreError="";
  hostWindow.TFCareerRestoreSource="none";
 }
 try{
  candidates=tfCareerStorageReadCandidates(true);
  restoreHasPayload=candidates.some(function(candidate){
   return candidate&&(candidate.hadPayload===true||
    typeof candidate.value==="string"&&candidate.value.length>0);
  });
 }catch(error){
  failures.push("storage read: "+String(error&&error.message||error));
 }
 for(let candidateIndex=0;candidateIndex<candidates.length;candidateIndex++){
  const candidate=candidates[candidateIndex];
  const source=String(candidate&&candidate.source||"unknown");
  let candidateStage=candidate&&candidate.readError?"native-decode":
   candidate&&candidate.readStage||"decompress";
  let raw=null;
  if(hostWindow){
   hostWindow.TFCareerRestoreStage=candidateStage;
   hostWindow.TFCareerRestoreSource=source;
  }
  try{
   if(candidate&&candidate.readError)throw new Error(candidate.readError);
   raw=candidate&&typeof candidate.read==="function"?candidate.read.call(candidate):candidate&&candidate.value;
   candidateStage=candidate&&candidate.readStage||candidateStage;
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   if(candidate&&candidate.hadPayload===true)restoreHasPayload=true;
   if(typeof raw!=="string"||!raw.length){
    if(candidate&&candidate.lazy===true&&!candidate.hadPayload)continue;
    throw new Error("Пустая запись сохранения.");
   }
   restoreHasPayload=true;
   const unpacked=tfCareerUnpackSave(raw);
   candidateStage="json-parse";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   const s=JSON.parse(unpacked);
   candidateStage="validate";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   const hasSchedule=!!(s&&s.schedule&&typeof s.schedule==="object");
   const hasStandings=!!(s&&s.standings&&typeof s.standings==="object");
   const hasManagedClub=!!(s&&s.managedClubId&&clubById.has(s.managedClubId));
   const valid=s&&s.schema===2&&Array.isArray(s.players)&&s.players.length>=500&&
    hasSchedule&&hasStandings&&hasManagedClub;
   if(!valid){
    throw new Error("Сохранение не прошло проверку структуры: schema="+String(s&&s.schema)+
      ", players="+String(s&&Array.isArray(s.players)?s.players.length:"invalid")+
      ", schedule="+String(hasSchedule)+", standings="+String(hasStandings)+
      ", club="+String(s&&s.managedClubId||"missing")+", clubKnown="+String(hasManagedClub)+".");
   }
   const needsMigration=Number(s.scoutingVersion||0)<2;
   candidateStage="club-manager";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   ensureClubManagerData(s);
   candidateStage="world-normalization";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   ensureWorldClubData(s);
   candidateStage="league-schedule";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   ensureLeagueScheduleState(s);
   candidateStage="national-cups";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   ensureNationalCupState(s);
   candidateStage="continental-cups";
   if(hostWindow)hostWindow.TFCareerRestoreStage=candidateStage;
   ensureContinentalCupState(s);
   if(hostWindow){
    hostWindow.TFCareerLoadedFromNative=source==="native";
    hostWindow.TFCareerNeedsMigrationSave=needsMigration||source!=="native";
    hostWindow.TFCareerLoadError="";
    hostWindow.TFCareerRestoreFailed=false;
    hostWindow.TFCareerRestoreHadPayload=true;
    hostWindow.TFCareerRestoreStage="complete";
    hostWindow.TFCareerRestoreError="";
    hostWindow.TFCareerRestoreSource=source;
   }
   return s;
  }catch(error){
   if(candidate&&candidate.hadPayload===true)restoreHasPayload=true;
   const reason=String(error&&error.message||error);
   failures.push(source+" ["+candidateStage+"]: "+reason);
   restoreStage=candidateStage;
  }
 }
 if(hostWindow){
  const reason=failures.length?failures.join(" | "):"Сохранение карьеры не найдено в доступном хранилище.";
  hostWindow.TFCareerLoadedFromNative=false;
  hostWindow.TFCareerNeedsMigrationSave=false;
  hostWindow.TFCareerLoadError=reason;
  hostWindow.TFCareerRestoreFailed=restoreHasPayload;
  hostWindow.TFCareerRestoreHadPayload=restoreHasPayload;
  hostWindow.TFCareerRestoreStage=restoreHasPayload?restoreStage:"empty";
  hostWindow.TFCareerRestoreError=restoreHasPayload?reason:"";
  hostWindow.TFCareerRestoreSource="none";
 }
 if(failures.length)console.warn("Career save candidates could not be restored; original data was left untouched.",failures);
 return makeInitial();
}

const TF_CLUB_REVENUE_BENCHMARKS_2024_25={
 'esp-1-16':1161000000,'esp-1-07':974800000,'ger-1-01':860600000,'fra-1-14':837000000,
 'eng-pl-14':836100000,'eng-pl-15':829300000,'eng-pl-02':821700000,'eng-pl-16':793100000,
 'eng-pl-20':672600000,'eng-pl-06':584100000,'ita-1-08':537500000,'ger-1-02':531300000,
 'esp-1-02':454500000,'eng-pl-03':450200000,'ita-1-12':410400000,'ita-1-09':401700000,
 'eng-pl-17':398400000,'ger-1-04':296300000,'eu-por-benfica':283400000,'eng-ch-22':276000000
};
const TF_CLUB_REVENUE_BASES={
 'eng-pl':145000000,'eng-ch':36000000,'esp-1':88000000,'ger-1':85000000,
 'ita-1':70000000,'fra-1':65000000
};
const TF_CLUB_COUNTRY_REVENUE_BASES={
 'Португалия':32000000,'Шотландия':36000000,'Нидерланды':44000000,'Австрия':24000000,
 'Бельгия':29000000,'Греция':19000000,'Дания':17000000,'Турция':31000000,
 'Сербия':12000000,'Хорватия':12000000
};
function tfClubFinanceBaseRevenue(club){
  if(!club)return{annualRevenue:10000000,reportedRevenue:0,source:'Модель TacticForge',sourceSeason:'',confidence:'estimated'};
  const reputation=clamp(Number(club.reputation)||55,35,100),strength=clamp(Number(club.strength)||50,35,100);
  const reported=Number(TF_CLUB_REVENUE_BENCHMARKS_2024_25[club.id])||0;
  if(reported>0){
    const divisionFactor=Number(club.tier)>=2?.58:1;
    return{
      annualRevenue:Math.round(reported*divisionFactor),
      reportedRevenue:reported,
      source:'Deloitte Football Money League 2026',
      sourceSeason:'2024/25',
      confidence:'reported',
      projectionNote:divisionFactor<1?'Оценка дохода с учётом второго дивизиона':'Доход по опубликованной отчётности 2024/25'
    };
  }
  const base=Number(TF_CLUB_REVENUE_BASES[club.leagueId])||Number(TF_CLUB_COUNTRY_REVENUE_BASES[club.country])||18000000;
  const reputationFactor=clamp(.72+reputation/250,.86,1.12);
  const strengthFactor=clamp(.88+strength/500,1,1.10);
  return{
    annualRevenue:Math.max(3000000,Math.round(base*reputationFactor*strengthFactor)),
    reportedRevenue:0,
    source:'Модель TacticForge · лига, репутация и сила состава',
    sourceSeason:'',
    confidence:'estimated',
    projectionNote:'Расчётная оценка, не опубликованная отчётность'
  };
}
function tfClubFinanceBuildRosterIndex(players){
  const index=new Map();
  (Array.isArray(players)?players:[]).forEach(function(player){
    if(!player||player.retired)return;
    const id=String(player.clubId);
    let account=index.get(id);
    if(!account){
      account={players:0,weeklyPayroll:0,squadMarketValue:0};
      index.set(id,account);
    }
    account.players++;
    account.weeklyPayroll+=Math.max(0,Number(player.weeklyWage)||0);
    account.squadMarketValue+=Math.max(0,Number(player.marketValue)||0);
  });
  index.forEach(function(account){
    // Preserve the original calculation: annual wages use the unrounded payroll total.
    account.annualPlayerWages=Math.round(account.weeklyPayroll*52);
    account.weeklyPayroll=Math.round(account.weeklyPayroll);
    account.squadMarketValue=Math.round(account.squadMarketValue);
  });
  return index;
}
function tfClubFinanceRosterMetrics(clubId,rosterIndex){
  if(rosterIndex&&typeof rosterIndex.get==='function'){
    const indexed=rosterIndex.get(String(clubId))||{players:0,weeklyPayroll:0,annualPlayerWages:0,squadMarketValue:0};
    return{
      players:indexed.players,
      weeklyPayroll:indexed.weeklyPayroll,
      annualPlayerWages:indexed.annualPlayerWages,
      squadMarketValue:indexed.squadMarketValue
    };
  }
  const roster=state.players.filter(function(player){
    return player&&String(player.clubId)===String(clubId)&&!player.retired;
  });
  const weeklyPayroll=roster.reduce(function(total,player){return total+Math.max(0,Number(player.weeklyWage)||0);},0);
  const squadMarketValue=roster.reduce(function(total,player){return total+Math.max(0,Number(player.marketValue)||0);},0);
  return{
    players:roster.length,
    weeklyPayroll:Math.round(weeklyPayroll),
    annualPlayerWages:Math.round(weeklyPayroll*52),
    squadMarketValue:Math.round(squadMarketValue)
  };
}
function tfClubFinanceHealthLabel(expenseRatio,debtRatio,cashBalance,annualRevenue){
  const liquidityRatio=Number(cashBalance)/Math.max(1,Number(annualRevenue)||1);
  if(Number(expenseRatio)>1.12||Number(debtRatio)>.68||liquidityRatio<.015)return'Кризис';
  if(Number(expenseRatio)>.98||Number(debtRatio)>.50||liquidityRatio<.045)return'Под давлением';
  if(Number(expenseRatio)>.86||Number(debtRatio)>.37)return'Осторожно';
  return'Стабильно';
}
function tfClubFinanceBuildProfile(club,rosterIndex){
  const base=tfClubFinanceBaseRevenue(club),roster=tfClubFinanceRosterMetrics(club.id,rosterIndex);
  const seed=(hash(String(club.id)+':club-finance')%10000)/10000;
  const debtRatio=.08+seed*.24+(Number(club.tier)>=2?.035:0);
  const salaryAndBenefits=roster.annualPlayerWages*1.45;
  const staffCosts=base.annualRevenue*.16;
  const operatingCosts=base.annualRevenue*.34;
  const amortization=Math.min(roster.squadMarketValue*.07,base.annualRevenue*.12);
  const interest=base.annualRevenue*debtRatio*.055;
  const annualExpenses=Math.round(salaryAndBenefits+staffCosts+operatingCosts+amortization+interest);
  const expenseRatio=annualExpenses/Math.max(1,base.annualRevenue);
  const wageRatio=salaryAndBenefits/Math.max(1,base.annualRevenue);
  const initialCash=Math.round(base.annualRevenue*(.10+seed*.06));
  const estimatedDebt=Math.round(base.annualRevenue*debtRatio);
  const allowanceRate=Number(club.tier)>=2?.045:.065;
  const healthFactor=clamp(1.12-Math.max(0,expenseRatio-.82)*1.25-debtRatio*.24,.30,1.12);
  const annualTransferAllowance=Math.max(150000,Math.round(base.annualRevenue*allowanceRate*healthFactor));
  return Object.assign({},base,roster,{
    estimatedDebt:estimatedDebt,initialCash:initialCash,
    annualWageBudget:Math.round(base.annualRevenue*.72),
    annualStaffCosts:Math.round(staffCosts),
    annualOperatingCosts:Math.round(operatingCosts),
    annualAmortization:Math.round(amortization),
    annualInterest:Math.round(interest),
    annualProjectedExpenses:annualExpenses,
    projectedOperatingNet:Math.round(base.annualRevenue-annualExpenses),
    expenseRatio:expenseRatio,wageRatio:wageRatio,debtRatio:debtRatio,
    annualTransferAllowance:annualTransferAllowance,
    financialHealth:tfClubFinanceHealthLabel(expenseRatio,debtRatio,initialCash,base.annualRevenue)
  });
}
function tfClubFinanceEnsureWorld(force){
  if(!state.transferAI||typeof state.transferAI!=='object')state.transferAI={lastProcessedDate:'',clubBudgets:{}};
  if(!state.transferAI.clubBudgets||typeof state.transferAI.clubBudgets!=='object')state.transferAI.clubBudgets={};
  if(!state.transferAI.clubFinances||typeof state.transferAI.clubFinances!=='object')state.transferAI.clubFinances={};
  const date=String(state.date||'2026-07-01'),year=Number(date.slice(0,4))||2026,month=Number(date.slice(5,7))||7;
  const season=String(month>=7?year:year-1),previousSeason=String(state.transferAI.budgetSeason||'');
  const isNewSeason=!!previousSeason&&previousSeason!==season;
  const weekday=new Date(date+'T12:00:00Z').getUTCDay();
  const mondayOffset=(weekday+6)%7;
  const refreshDate=addDays(date,-mondayOffset);
  const refreshKey=season+':'+refreshDate;
  if(!force&&state.transferAI.clubFinanceRefreshKey===refreshKey&&
    Object.keys(state.transferAI.clubFinances).length>=(W.clubs||[]).length){
    return state.transferAI.clubFinances;
  }
  const rosterIndex=tfClubFinanceBuildRosterIndex(state.players);
  (W.clubs||[]).forEach(function(club){
    const id=String(club.id),profile=tfClubFinanceBuildProfile(club,rosterIndex);
    let account=state.transferAI.clubFinances[id];
    if(!account){
      const legacyBudget=Number(state.transferAI.clubBudgets[id]);
      const oldBase=Number(club.tier)>=2?7500000:18000000;
      const migratedBudget=Number.isFinite(legacyBudget)
        ?Math.min(profile.annualTransferAllowance,Math.max(0,legacyBudget/oldBase*profile.annualTransferAllowance))
        :profile.annualTransferAllowance;
      account={
        clubId:id,annualRevenue:profile.annualRevenue,reportedRevenue:profile.reportedRevenue,
        revenueSource:profile.source,revenueSeason:profile.sourceSeason,confidence:profile.confidence,
        cashBalance:id===String(state.managedClubId)?Math.round(Number(state.cash)||0):profile.initialCash,
        debtBalance:profile.estimatedDebt,annualPlayerWages:profile.annualPlayerWages,
        weeklyPayroll:profile.weeklyPayroll,squadMarketValue:profile.squadMarketValue,
        playerCount:profile.players,annualWageBudget:profile.annualWageBudget,
        annualTransferAllowance:profile.annualTransferAllowance,transferBudget:migratedBudget,
        annualTransferIncome:0,annualTransferSpend:0,transferNet:0,
        annualOperatingCosts:profile.annualOperatingCosts,lastSettledMonth:financePreviousMonth(date),
        lastMonthlyStatement:null,season:season,expenseRatio:profile.expenseRatio,
        wageRatio:profile.wageRatio,financialHealth:profile.financialHealth,modelVersion:1
      };
      state.transferAI.clubFinances[id]=account;
      if(id!==String(state.managedClubId))state.transferAI.clubBudgets[id]=migratedBudget;
    }else{
      account.annualRevenue=profile.annualRevenue;
      account.reportedRevenue=profile.reportedRevenue;
      account.revenueSource=profile.source;
      account.revenueSeason=profile.sourceSeason;
      account.confidence=profile.confidence;
      account.annualPlayerWages=profile.annualPlayerWages;
      account.weeklyPayroll=profile.weeklyPayroll;
      account.squadMarketValue=profile.squadMarketValue;
      account.playerCount=profile.players;
      account.annualWageBudget=profile.annualWageBudget;
      account.annualTransferAllowance=profile.annualTransferAllowance;
      account.annualOperatingCosts=profile.annualOperatingCosts;
      account.expenseRatio=profile.expenseRatio;
      account.wageRatio=profile.wageRatio;
      if(!Number.isFinite(Number(account.debtBalance)))account.debtBalance=profile.estimatedDebt;
      if(!Number.isFinite(Number(account.cashBalance)))account.cashBalance=id===String(state.managedClubId)?Math.round(Number(state.cash)||0):profile.initialCash;
      if(!Number.isFinite(Number(account.transferBudget)))account.transferBudget=Number(state.transferAI.clubBudgets[id])||profile.annualTransferAllowance;
      if(!Number.isFinite(Number(account.annualTransferIncome)))account.annualTransferIncome=0;
      if(!Number.isFinite(Number(account.annualTransferSpend)))account.annualTransferSpend=0;
      if(!account.lastSettledMonth)account.lastSettledMonth=financePreviousMonth(date);
    }
    if(id===String(state.managedClubId)){
      account.cashBalance=Math.round(Number(state.cash)||0);
      account.transferBudget=account.cashBalance;
    }else if(isNewSeason){
      const current=Math.max(0,Number(state.transferAI.clubBudgets[id])||Number(account.transferBudget)||0);
      const cashCap=Math.max(0,Number(account.cashBalance)||0)*.55;
      const replenished=Math.min(Number(account.annualTransferAllowance)||0,current+(Number(account.annualTransferAllowance)||0)*.22,cashCap);
      account.transferBudget=Math.max(0,Math.round(replenished));
      account.annualTransferIncome=0;
      account.annualTransferSpend=0;
      account.transferNet=0;
      account.season=season;
      state.transferAI.clubBudgets[id]=account.transferBudget;
    }else{
      const budget=Math.max(0,Number(state.transferAI.clubBudgets[id])||Number(account.transferBudget)||0);
      account.transferBudget=Math.max(0,Math.round(Math.min(budget,Math.max(0,Number(account.cashBalance)||0)*.65,Number(account.annualTransferAllowance)||budget)));
      state.transferAI.clubBudgets[id]=Math.round(account.transferBudget);
    }
    account.financialHealth=tfClubFinanceHealthLabel(
      account.expenseRatio,Number(account.debtBalance)/Math.max(1,Number(account.annualRevenue)||1),
      account.cashBalance,account.annualRevenue
    );
  });
  state.transferAI.budgetSeason=season;
  state.transferAI.clubFinanceVersion=1;
  state.transferAI.clubFinanceRefreshKey=refreshKey;
  return state.transferAI.clubFinances;
}
function tfClubFinanceEnsureManagedAccount(){
  tfClubFinanceEnsureWorld();
  const id=String(state.managedClubId||''),account=state.transferAI.clubFinances[id];
  if(!state.finance||typeof state.finance!=='object')return account;
  if(!Number.isFinite(Number(state.finance.debtBalance)))state.finance.debtBalance=account?Math.max(0,Number(account.debtBalance)||0):0;
  if(!Number.isFinite(Number(state.finance.annualRevenue)))state.finance.annualRevenue=account?Number(account.annualRevenue)||0:0;
  if(account){
    account.cashBalance=Math.round(Number(state.cash)||0);
    account.debtBalance=Math.max(0,Number(state.finance.debtBalance)||0);
    account.transferBudget=account.cashBalance;
  }
  return account;
}
function tfClubFinanceSnapshot(club){
  const id=String(club&&club.id||''),account=state.transferAI.clubFinances[id]||{},profile=tfClubFinanceBuildProfile(club);
  const managed=id===String(state.managedClubId);
  const cash=managed?Math.round(Number(state.cash)||0):Math.round(Number(account.cashBalance)||0);
  const debt=managed?Math.round(Number(state.finance&&state.finance.debtBalance)||Number(account.debtBalance)||0):Math.round(Number(account.debtBalance)||0);
  const budget=managed?cash:Math.round(Number(state.transferAI.clubBudgets[id])||Number(account.transferBudget)||0);
  return Object.assign({},profile,{
    cashBalance:cash,debtBalance:debt,transferBudget:budget,
    financialHealth:tfClubFinanceHealthLabel(profile.expenseRatio,debt/Math.max(1,profile.annualRevenue),cash,profile.annualRevenue),
    transferNet:Number(account.transferNet)||0,
    annualTransferIncome:Number(account.annualTransferIncome)||0,
    annualTransferSpend:Number(account.annualTransferSpend)||0,
    lastMonthlyStatement:account.lastMonthlyStatement||null
  });
}
function tfClubFinanceCanBuy(club,player,fee){
  if(!club||!player)return false;
  const id=String(club.id);
  if(id===String(state.managedClubId))return true;
  const account=state.transferAI.clubFinances&&state.transferAI.clubFinances[id];
  const budget=Math.max(0,Number(state.transferAI.clubBudgets[id])||0),amount=Math.max(0,Number(fee)||0);
  if(!account||budget<amount||Number(account.cashBalance)<amount)return false;
  const financials=estimatePlayerFinancials(player.ca,player.pa,player.age,club);
  const projectedPayroll=(Math.max(0,Number(account.annualPlayerWages)||0)+Math.max(0,Number(financials.weeklyWage)||0)*52)*1.45;
  return projectedPayroll<=Math.max(0,Number(account.annualWageBudget)||0);
}
function tfClubFinanceRecordTransfer(clubId,amount,player,annualWageDelta){
  const id=String(clubId||'');
  if(!id||id===String(state.managedClubId))return false;
  const account=state.transferAI.clubFinances&&state.transferAI.clubFinances[id];
  if(!account)return false;
  const value=Math.round(Number(amount)||0),budget=Math.max(0,Number(state.transferAI.clubBudgets[id])||0);
  account.cashBalance=Math.round((Number(account.cashBalance)||0)+value);
  if(value<0){
    account.annualTransferSpend=(Number(account.annualTransferSpend)||0)+Math.abs(value);
    state.transferAI.clubBudgets[id]=Math.max(0,budget-Math.abs(value));
  }else if(value>0){
    account.annualTransferIncome=(Number(account.annualTransferIncome)||0)+value;
    state.transferAI.clubBudgets[id]=Math.min(Number(account.annualTransferAllowance)||0,budget+value*.55);
  }
  if(Number.isFinite(Number(annualWageDelta)))account.annualPlayerWages=Math.max(0,Math.round((Number(account.annualPlayerWages)||0)+Number(annualWageDelta)));
  if(player&&Number.isFinite(Number(player.marketValue))){
    const delta=value<0?Number(player.marketValue):value>0?-Number(player.marketValue):0;
    account.squadMarketValue=Math.max(0,Math.round((Number(account.squadMarketValue)||0)+delta));
  }
  account.transferBudget=state.transferAI.clubBudgets[id];
  account.transferNet=(Number(account.annualTransferIncome)||0)-(Number(account.annualTransferSpend)||0);
  account.lastFinancialEvent=state.date;
  account.financialHealth=tfClubFinanceHealthLabel(Number(account.expenseRatio)||0,Number(account.debtBalance)/Math.max(1,Number(account.annualRevenue)||1),Number(account.cashBalance),Number(account.annualRevenue)||1);
  return true;
}
function tfClubFinanceRecordScoutingCost(clubId,cost){
  const id=String(clubId||''),amount=Math.max(0,Math.round(Number(cost)||0));
  if(!id||id===String(state.managedClubId)||!amount)return false;
  const account=state.transferAI.clubFinances&&state.transferAI.clubFinances[id];
  if(!account)return false;
  account.cashBalance=Math.max(0,Math.round((Number(account.cashBalance)||0)-amount));
  state.transferAI.clubBudgets[id]=Math.max(0,(Number(state.transferAI.clubBudgets[id])||0)-amount);
  account.transferBudget=state.transferAI.clubBudgets[id];
  account.scoutingSpend=(Number(account.scoutingSpend)||0)+amount;
  account.lastFinancialEvent=state.date;
  return true;
}
function tfClubFinanceSettleWorldMonth(month){
  if(!month)return 0;
  tfClubFinanceEnsureWorld(true);
  const rosterIndex=tfClubFinanceBuildRosterIndex(state.players);
  let settled=0;
  (W.clubs||[]).forEach(function(club){
    if(String(club.id)===String(state.managedClubId))return;
    const account=state.transferAI.clubFinances[String(club.id)];
    if(!account||String(account.lastSettledMonth||'')>=String(month))return;
    const profile=tfClubFinanceBuildProfile(club,rosterIndex),schedule=state.schedule&&state.schedule[club.leagueId]||[];
    const homeSeason=schedule.filter(function(match){return match&&match.homeId===club.id;}).length;
    const homeMonth=schedule.filter(function(match){return match&&match.homeId===club.id&&match.played&&String(match.date||'').slice(0,7)===String(month);}).length;
    const matchday=homeSeason>0?Math.round(profile.annualRevenue*.19*homeMonth/homeSeason):Math.round(profile.annualRevenue*.19/12);
    const commercial=Math.round(profile.annualRevenue*.43/12),broadcast=Math.round(profile.annualRevenue*.38/12);
    const revenue=commercial+broadcast+matchday;
    const wages=Math.round(profile.annualPlayerWages/12*1.45);
    const staffPool=Math.round(profile.annualRevenue*.16/12);
    const coachingPayroll=typeof window!=='undefined'&&window.TFStaff?Math.min(staffPool,window.TFStaff.monthlyPayroll(club.id)):0;
    const staffCosts=Math.max(0,staffPool-coachingPayroll),operations=Math.round(profile.annualRevenue*.34/12);
    const amortization=Math.round(Math.min(profile.squadMarketValue*.07,profile.annualRevenue*.12)/12);
    const interest=Math.round(Math.max(0,Number(account.debtBalance)||0)*.055/12);
    const academyCosts=typeof window!=='undefined'&&window.TFAcademy?window.TFAcademy.monthlyCost(club.id,month):0;
    const expenses=wages+staffCosts+coachingPayroll+operations+amortization+interest+academyCosts,net=revenue-expenses;
    const cashBefore=Math.round(Number(account.cashBalance)||0),debtBefore=Math.round(Number(account.debtBalance)||0);
    let cashAfter=cashBefore+net,debtAfter=debtBefore;
    if(cashAfter<0){debtAfter+=Math.abs(cashAfter);cashAfter=0;}
    else if(net>0&&debtAfter>0){const repayment=Math.min(debtAfter,Math.round(net*.12));debtAfter-=repayment;cashAfter-=repayment;}
    account.cashBalance=Math.round(cashAfter);account.debtBalance=Math.round(debtAfter);
    const previousBudget=Math.max(0,Number(state.transferAI.clubBudgets[club.id])||0);
    const budgetDelta=net>0?net*.18:-Math.abs(net)*.60;
    const cashLimit=Math.max(0,account.cashBalance*.55);
    const newBudget=clamp(previousBudget+budgetDelta,0,Math.min(Number(profile.annualTransferAllowance)||0,cashLimit));
    state.transferAI.clubBudgets[club.id]=Math.round(newBudget);account.transferBudget=Math.round(newBudget);
    account.annualRevenue=profile.annualRevenue;account.reportedRevenue=profile.reportedRevenue;
    account.revenueSource=profile.source;account.revenueSeason=profile.sourceSeason;account.confidence=profile.confidence;
    account.weeklyPayroll=profile.weeklyPayroll;account.annualPlayerWages=profile.annualPlayerWages;
    account.playerCount=profile.players;account.squadMarketValue=profile.squadMarketValue;
    account.expenseRatio=profile.expenseRatio;account.wageRatio=profile.wageRatio;
    account.annualWageBudget=profile.annualWageBudget;account.annualTransferAllowance=profile.annualTransferAllowance;
    account.lastSettledMonth=String(month);
    account.lastMonthlyStatement={month:String(month),commercial:commercial,broadcast:broadcast,matchday:matchday,
      revenue:revenue,wages:wages,staffCosts:staffCosts,coachingPayroll:coachingPayroll,operations:operations,amortization:amortization,
      interest:interest,academyCosts:academyCosts,expenses:expenses,net:net,cashBefore:cashBefore,cashAfter:account.cashBalance,
      debtBefore:debtBefore,debtAfter:account.debtBalance,homeMatches:homeMonth};
    account.financialHealth=tfClubFinanceHealthLabel(expenses/Math.max(1,revenue),account.debtBalance/Math.max(1,account.annualRevenue),account.cashBalance,account.annualRevenue);
    settled++;
  });
  return settled;
}
function tfClubFinanceCompactMoney(value){
  const amount=Number(value)||0,absolute=Math.abs(amount),sign=amount<0?'−':'';
  if(absolute>=1000000000)return sign+'€'+(absolute/1000000000).toFixed(2).replace('.',',')+' млрд';
  if(absolute>=1000000)return sign+'€'+(absolute/1000000).toFixed(1).replace('.',',')+' млн';
  if(absolute>=1000)return sign+'€'+Math.round(absolute/1000).toLocaleString('ru-RU')+' тыс.';
  return sign+'€'+Math.round(absolute).toLocaleString('ru-RU');
}
function tfClubFinanceRenderWorld(){
  const panel=$('financeWorldBoard');
  if(!panel)return;
  tfClubFinanceEnsureManagedAccount();
  const search=String(($('financeWorldSearch')&&$('financeWorldSearch').value)||'').trim().toLowerCase();
  const sort=String(($('financeWorldSort')&&$('financeWorldSort').value)||'revenue');
  const filter=String(($('financeWorldFilter')&&$('financeWorldFilter').value)||'all');
  let clubs=(W.clubs||[]).map(function(club){return{club:club,finance:tfClubFinanceSnapshot(club)};});
  if(search)clubs=clubs.filter(function(item){return [item.club.name,item.club.shortName,item.club.country,item.club.league].join(' ').toLowerCase().includes(search);});
  if(filter!=='all')clubs=clubs.filter(function(item){return filter==='reported'?item.finance.confidence==='reported':item.finance.confidence!=='reported';});
  clubs.sort(function(a,b){
    if(sort==='wages')return b.finance.annualPlayerWages-a.finance.annualPlayerWages;
    if(sort==='budget')return b.finance.transferBudget-a.finance.transferBudget;
    if(sort==='debt')return b.finance.debtBalance-a.finance.debtBalance;
    if(sort==='cash')return b.finance.cashBalance-a.finance.cashBalance;
    return b.finance.annualRevenue-a.finance.annualRevenue;
  });
  const count=$('financeWorldCount');
  if(count)count.textContent=clubs.length+' из '+W.clubs.length+' клубов';
  panel.innerHTML=clubs.length?clubs.map(function(item){
    const f=item.finance,health=f.financialHealth||'Стабильно';
    const healthClass=health==='Кризис'?'danger':health==='Под давлением'?'warning':health==='Осторожно'?'caution':'healthy';
    const source=f.confidence==='reported'?'ОТЧЁТ 24/25':'МОДЕЛЬ';
    return'<article class="tf-finance-world-row"><div class="tf-finance-world-club"><strong>'+esc(item.club.name)+'</strong><small>'+esc(item.club.country)+' · '+esc(item.club.league||item.club.leagueId)+'</small></div>'+
      '<div><b>'+tfClubFinanceCompactMoney(f.annualRevenue)+'</b><small>Доход / год</small></div>'+
      '<div><b>'+tfClubFinanceCompactMoney(f.annualPlayerWages)+'</b><small>Зарплаты / год</small></div>'+
      '<div><b>'+tfClubFinanceCompactMoney(f.transferBudget)+'</b><small>Трансферный фонд</small></div>'+
      '<div><b>'+tfClubFinanceCompactMoney(f.cashBalance)+'</b><small>Деньги на счету</small></div>'+
      '<div><b>'+tfClubFinanceCompactMoney(f.debtBalance)+'</b><small>Долг</small></div>'+
      '<div class="tf-finance-world-status"><span class="'+healthClass+'">'+esc(health)+'</span><small>'+source+'</small></div></article>';
  }).join(''):'<div class="tf-finance-empty">Клубы по заданным условиям не найдены.</div>';
}

state=safeLoad();
function financePreviousMonth(month){
  const parts=String(month||state.date).slice(0,7).split('-').map(Number);
  let year=parts[0],monthNumber=parts[1]-1;
  if(monthNumber<1){monthNumber=12;year--}
  return year+'-'+String(monthNumber).padStart(2,'0');
}
function ensureFinanceState(){
  if(!state.finance||typeof state.finance!=='object'){
    const legacy=(Array.isArray(state.transferLog)?state.transferLog:[]).slice(-80).reverse().map(function(item,index){
      return{date:item.date||state.date,category:'Трансферы',description:'Покупка: '+(item.player||'Футболист'),amount:-Math.abs(Number(item.fee)||0),legacyId:'legacy-transfer-'+index};
    });
    state.finance={transactions:legacy,monthlyStatements:[],lastSettledMonth:financePreviousMonth(state.date),createdAt:state.date};
  }
  if(!Array.isArray(state.finance.transactions))state.finance.transactions=[];
  if(!Array.isArray(state.finance.monthlyStatements))state.finance.monthlyStatements=[];
  if(!state.finance.lastSettledMonth)state.finance.lastSettledMonth=financePreviousMonth(state.date);
  if(!Number.isFinite(Number(state.cash)))state.cash=0;
}
ensureFinanceState();
// Build the world-wide club finance model after the first screen is painted.
// This work is derived data and can safely be initialized lazily by finance/transfer actions.

function financePost(date,category,description,amount){
  ensureFinanceState();
  const value=Math.round(Number(amount)||0);
  if(!value)return;
  state.finance.transactions.unshift({date:date||state.date,category:String(category||'Прочее'),description:String(description||''),amount:value});
  if(state.finance.transactions.length>160)state.finance.transactions.length=160;
}
function financePayroll(){
  const roster=state.players.filter(function(player){return player.clubId===state.managedClubId});
  const weekly=roster.reduce(function(total,player){return total+Math.max(0,Number(player.weeklyWage)||0)},0);
  return{players:roster.length,weekly:Math.round(weekly),monthly:Math.round(weekly*52/12)};
}
function financeSettleMonth(month){
  ensureFinanceState();
  if(!month)return false;
  if(state.finance.lastSettledMonth>=month){
    tfClubFinanceSettleWorldMonth(month);
    return false;
  }
  const club=myClub();
  if(!club)return false;
  const payroll=financePayroll();
  const profile=tfClubFinanceBuildProfile(club);
  tfClubFinanceEnsureManagedAccount();
  const debtBefore=Math.max(0,Number(state.finance.debtBalance)||0);
  const schedule=state.schedule[club.leagueId]||[];
  const homeSeason=schedule.filter(function(match){return match&&match.homeId===club.id;}).length;
  const matches=schedule.filter(function(match){
    return match&&match.homeId===club.id&&match.played&&String(match.date||'').slice(0,7)===month;
  });
  const commercial=Math.round(profile.annualRevenue*.43/12);
  const broadcast=Math.round(profile.annualRevenue*.38/12);
  const matchday=homeSeason>0
    ?Math.round(profile.annualRevenue*.19*matches.length/homeSeason)
    :Math.round(profile.annualRevenue*.19/12);
  const revenue=commercial+broadcast+matchday;
  const wages=Math.round(payroll.monthly*1.45);
  const staffPool=Math.round(profile.annualRevenue*.16/12);
  const coachingPayroll=typeof window!=='undefined'&&window.TFStaff?Math.min(staffPool,window.TFStaff.monthlyPayroll(club.id)):0;
  const staffCosts=Math.max(0,staffPool-coachingPayroll);
  const operations=Math.round(profile.annualRevenue*.34/12);
  const amortization=Math.round(Math.min(profile.squadMarketValue*.07,profile.annualRevenue*.12)/12);
  const interest=Math.round(debtBefore*.055/12);
  const academyCosts=typeof window!=='undefined'&&window.TFAcademy?window.TFAcademy.monthlyCost(club.id,month):0;
  const expenses=wages+staffCosts+coachingPayroll+operations+amortization+interest+academyCosts;
  const net=revenue-expenses;
  const balanceBefore=Math.round(Number(state.cash)||0);
  state.cash=balanceBefore+net;
  let debtAfter=debtBefore,repayment=0;
  if(state.cash<0){
    debtAfter+=Math.abs(state.cash);
    state.cash=0;
  }else if(net>0&&debtAfter>0){
    repayment=Math.min(debtAfter,Math.round(net*.12));
    debtAfter-=repayment;
    state.cash=Math.max(0,state.cash-repayment);
  }
  state.finance.debtBalance=Math.round(debtAfter);
  state.finance.annualRevenue=profile.annualRevenue;
  const parts=month.split('-').map(Number);
  const lastDay=new Date(Date.UTC(parts[0],parts[1],0)).getUTCDate();
  const transactionDate=month+'-'+String(lastDay).padStart(2,'0');
  financePost(transactionDate,'Коммерция','Спонсорские и коммерческие доходы',commercial);
  financePost(transactionDate,'Телеправа','Телевизионные права и призовые выплаты',broadcast);
  if(matchday)financePost(transactionDate,'Матчдэй','Доходы от '+matches.length+' домашних матч(ей)',matchday);
  financePost(transactionDate,'Зарплаты','Игроки, бонусы и начисления · '+payroll.players+' футболистов',-wages);
  financePost(transactionDate,'Тренерский штаб','Заработная плата тренерского штаба',-coachingPayroll);
  financePost(transactionDate,'Персонал','Административный и прочий персонал',-staffCosts);
  financePost(transactionDate,'Содержание клуба','Стадион, поездки и операционные расходы',-operations);
  financePost(transactionDate,'Амортизация','Амортизация трансферных активов',-amortization);
  if(interest)financePost(transactionDate,'Финансирование','Проценты по клубным обязательствам',-interest);
  if(academyCosts)financePost(transactionDate,'Молодёжная академия','Содержание академии и возрастных команд',-academyCosts);
  if(repayment)financePost(transactionDate,'Финансирование','Погашение долга',-repayment);
  const statement={
    month:month,sponsor:commercial,broadcast:broadcast,matchday:matchday,homeMatches:matches.length,
    wages:wages,staffCosts:staffCosts,coachingPayroll:coachingPayroll,operations:operations,amortization:amortization,interest:interest,academyCosts:academyCosts,
    revenue:revenue,expenses:expenses,net:net,balanceBefore:balanceBefore,balanceAfter:state.cash,
    debtBefore:debtBefore,debtAfter:debtAfter,players:payroll.players,weeklyPlayerPayroll:payroll.weekly
  };
  state.finance.monthlyStatements.unshift(statement);
  if(state.finance.monthlyStatements.length>24)state.finance.monthlyStatements.length=24;
  state.finance.lastSettledMonth=month;
  tfClubFinanceEnsureManagedAccount();
  tfClubFinanceSettleWorldMonth(month);
  return true;
}
function renderFinance(){
  ensureFinanceState();
  const club=myClub();
  const payroll=financePayroll();
  const statement=state.finance.monthlyStatements[0]||null;
  const balance=Math.round(Number(state.cash)||0);
  $('financeBalance').textContent=tfTransferMoney(balance);
  $('financeWeeklyPayroll').textContent=tfTransferMoney(payroll.weekly);
  $('financeMonthlyPayroll').textContent=tfTransferMoney(payroll.monthly);
  $('financeSquadCount').textContent=payroll.players+' футболистов · по действующим контрактам';
  const worldFinance=tfClubFinanceSnapshot(club);
  $('financeAnnualRevenue').textContent=tfClubFinanceCompactMoney(worldFinance.annualRevenue);
  $('financeDebtBalance').textContent=tfClubFinanceCompactMoney(worldFinance.debtBalance);
  $('financeSeason').textContent=seasonLabel()+' · '+(club?club.name:'Клуб');
  const health=$('financeHealth');
  const notice=$('financeNotice');
  const net=statement?Number(statement.net)||0:null;
  if(health){
    health.textContent=balance<0?'Дефицит':(net!==null&&net<0?'Под давлением':'Стабильно');
    health.className=balance<0?'danger':(net!==null&&net<0?'warning':'');
  }
  if(notice){
    notice.className='tf-finance-notice'+(balance<0?' danger':(net!==null&&net<0?' warning':''));
    notice.innerHTML=balance<0
      ?'<strong>Клуб в дефиците.</strong> Баланс отрицательный. Сократи расходы или дождись следующих поступлений.'
      :(net!==null&&net<0
        ?'<strong>Расходы превысили доходы.</strong> Прошлый месяц завершился с отрицательным сальдо. Следи за зарплатной ведомостью и трансферными расходами.'
        :'<strong>Финансы клуба под контролем.</strong> Трансферные операции и ежемесячные начисления учитываются на одном балансе.');
  }
  const lastNet=$('financeLastNet');
  lastNet.textContent=statement?(net>=0?'+':'−')+tfTransferMoney(Math.abs(net)):'—';
  lastNet.className=statement?(net>=0?'positive':'negative'):'';
  $('financeLastMonth').textContent=statement
    ?new Date(statement.month+'-01T12:00:00Z').toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})
    :'Первый отчёт появится после завершения игрового месяца';
  $('financeStatementPeriod').textContent=statement
    ?new Date(statement.month+'-01T12:00:00Z').toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})
    :'Ожидание расчёта';
  const statementBox=$('financeStatement');
  const expenseBox=$('financeExpenseBreakdown');
  if(statement){
    const money=(value)=>tfTransferMoney(value);
    statementBox.innerHTML=
      '<div class="tf-finance-statement-group"><h4>ДОХОДЫ</h4>'+
      '<div class="tf-finance-line"><span>Спонсоры</span><strong class="income">+'+money(statement.sponsor)+'</strong></div>'+
      '<div class="tf-finance-line"><span>Телеправа</span><strong class="income">+'+money(statement.broadcast)+'</strong></div>'+
      '<div class="tf-finance-line"><span>Домашние матчи · '+statement.homeMatches+'</span><strong class="income">+'+money(statement.matchday)+'</strong></div>'+
      '<div class="tf-finance-total"><span>Всего доходов</span><strong class="positive">'+money(statement.revenue)+'</strong></div></div>'+
      '<div class="tf-finance-statement-group"><h4>РАСХОДЫ</h4>'+
      '<div class="tf-finance-line"><span>Зарплаты</span><strong class="expense">−'+money(statement.wages)+'</strong></div>'+
      '<div class="tf-finance-line"><span>Содержание клуба</span><strong class="expense">−'+money(statement.operations)+'</strong></div>'+
      '<div class="tf-finance-total"><span>Всего расходов</span><strong class="negative">'+money(statement.expenses)+'</strong></div></div>'+
      '<div class="tf-finance-total" style="grid-column:1/-1"><span>ИТОГ МЕСЯЦА</span><strong class="'+(statement.net>=0?'positive':'negative')+'">'+(statement.net>=0?'+':'−')+money(Math.abs(statement.net))+'</strong></div>';
    const total=Math.max(1,Number(statement.expenses)||0);
    const wageShare=Math.min(100,Math.round((Number(statement.wages)||0)/total*100));
    const operationShare=Math.max(0,100-wageShare);
    expenseBox.innerHTML=
      '<div class="tf-finance-breakdown-row"><div class="tf-finance-breakdown-label"><span>Зарплаты игроков · '+wageShare+'%</span><strong>'+money(statement.wages)+'</strong></div><div class="tf-finance-bar"><i style="--share:'+wageShare+'%"></i></div></div>'+
      '<div class="tf-finance-breakdown-row"><div class="tf-finance-breakdown-label"><span>Операционные расходы · '+operationShare+'%</span><strong>'+money(statement.operations)+'</strong></div><div class="tf-finance-bar"><i style="--share:'+operationShare+'%"></i></div></div>';
    $('financeExpenseTotal').textContent=money(statement.expenses);
  }else{
    statementBox.innerHTML='<div class="tf-finance-empty" style="grid-column:1/-1">Первый отчёт будет сформирован автоматически в конце текущего игрового месяца. До этого здесь отображается фактический баланс и текущая зарплатная ведомость.</div>';
    expenseBox.innerHTML='<div class="tf-finance-empty">Структура расходов появится после первого месячного расчёта.</div>';
    $('financeExpenseTotal').textContent='—';
  }
  const transactions=state.finance.transactions.slice(0,30);
  $('financeTransactionCount').textContent=transactions.length+' операций';
  $('financeTransactions').innerHTML=transactions.length?transactions.map(function(item){
    const amount=Number(item.amount)||0;
    return '<div class="tf-finance-transaction"><span class="tf-finance-transaction-date">'+esc(fmtDate(item.date||state.date))+'</span>'+
      '<div class="tf-finance-transaction-main"><strong>'+esc(item.category||'Операция')+'</strong><small>'+esc(item.description||'Движение средств')+'</small></div>'+
      '<span class="tf-finance-transaction-amount '+(amount>=0?'income':'expense')+'">'+(amount>=0?'+':'−')+tfTransferMoney(Math.abs(amount))+'</span></div>';
  }).join(''):'<div class="tf-finance-empty">Операции появятся после первых трансферов и ежемесячного расчёта клуба.</div>';
  tfClubFinanceRenderWorld();
}

function tfCareerCompressText(input){
 input=String(input||"");
 const output=[];
 const hashSize=1<<18,hashMask=hashSize-1,limit=4095;
 // A bounded hash-chain index avoids millions of temporary three-character strings.
 const heads=new Int32Array(hashSize);
 heads.fill(-1);
 const previous=new Int32Array(4096);
 previous.fill(-1);
 function hashAt(at){
  return ((((input.charCodeAt(at)*251)+input.charCodeAt(at+1))*251)+input.charCodeAt(at+2))&hashMask;
 }
 function remember(from,to){
  for(let at=from;at<to&&at+2<input.length;at++){
   const hash=hashAt(at);
   previous[at&4095]=heads[hash];
   heads[hash]=at;
  }
 }
 let position=0;
 while(position<input.length){
  const flagIndex=output.length;
  output.push(0);
  let flags=0;
  for(let bit=0;bit<8&&position<input.length;bit++){
   let bestLength=0,bestOffset=0;
   if(position+2<input.length){
    const hash=hashAt(position);
    let candidate=heads[hash],searched=0;
    while(candidate>=0&&position-candidate<=limit&&searched<16){
     if(input.charCodeAt(candidate)===input.charCodeAt(position)&&
        input.charCodeAt(candidate+1)===input.charCodeAt(position+1)&&
        input.charCodeAt(candidate+2)===input.charCodeAt(position+2)){
      const offset=position-candidate;
      let length=3;
      while(length<18&&position+length<input.length&&
        input.charCodeAt(position+length)===input.charCodeAt(position+length-offset))length++;
      if(length>bestLength){bestLength=length;bestOffset=offset;}
      if(bestLength===18)break;
     }
     candidate=previous[candidate&4095];
     searched++;
    }
   }
   if(bestLength>=4){
    output.push((bestOffset<<4)|(bestLength-3));
    flags|=1<<bit;
    const nextPosition=position+bestLength;
    remember(position,nextPosition);
    position=nextPosition;
   }else{
    output.push(input.charCodeAt(position));
    const nextPosition=position+1;
    remember(position,nextPosition);
    position=nextPosition;
   }
  }
  output[flagIndex]=flags;
 }
 const chunks=[];
 for(let index=0;index<output.length;index+=8192){
  chunks.push(String.fromCharCode.apply(null,output.slice(index,index+8192)));
 }
 return chunks.join("");
}
function tfCareerDecompressText(input){
 input=String(input||"");
 const maxOutputLength=64*1024*1024;
 let cursor=0,outputLength=0;
 // Validate the stream and count its exact decoded size before allocating output.
 // This also rejects corrupt offsets and oversized payloads without a large heap spike.
 while(cursor<input.length){
  const flags=input.charCodeAt(cursor++);
  for(let bit=0;bit<8&&cursor<input.length;bit++){
   const token=input.charCodeAt(cursor++);
   if(flags&(1<<bit)){
    const offset=token>>>4,length=(token&15)+3;
    if(!offset||offset>outputLength)throw new Error("Повреждено сжатое сохранение карьеры.");
    outputLength+=length;
   }else outputLength++;
   if(outputLength>maxOutputLength)throw new Error("Сохранение карьеры слишком большое или повреждено.");
  }
 }
 if(!outputLength)return "";
 // The LZ1 format uses a maximum back-reference distance of 4095 UTF-16 units.
 // A fixed ring buffer replaces the old multi-million-element JavaScript number array.
 const history=new Uint16Array(4096);
 const chunk=new Uint16Array(8192);
 const chunks=[];
 let position=0,chunkLength=0;
 function flush(){
  if(!chunkLength)return;
  chunks.push(String.fromCharCode.apply(null,chunk.subarray(0,chunkLength)));
  chunkLength=0;
 }
 function append(code){
  history[position&4095]=code;
  chunk[chunkLength++]=code;
  position++;
  if(chunkLength===chunk.length)flush();
 }
 cursor=0;
 while(cursor<input.length){
  const flags=input.charCodeAt(cursor++);
  for(let bit=0;bit<8&&cursor<input.length;bit++){
   const token=input.charCodeAt(cursor++);
   if(flags&(1<<bit)){
    const offset=token>>>4,length=(token&15)+3;
    if(!offset||offset>position)throw new Error("Повреждено сжатое сохранение карьеры.");
    for(let index=0;index<length;index++)append(history[(position-offset)&4095]);
   }else append(token);
  }
 }
 if(position!==outputLength)throw new Error("Повреждено сжатое сохранение карьеры: неверная длина.");
 flush();
 return chunks.join("");
}
function tfCareerPackSave(serialized){
 const compressed=tfCareerCompressText(serialized);
 return compressed.length+TF_CAREER_SAVE_PREFIX.length<serialized.length
  ?TF_CAREER_SAVE_PREFIX+compressed:serialized;
}
function tfCareerUnpackSave(stored){
 if(typeof stored!=="string"||stored.slice(0,TF_CAREER_SAVE_PREFIX.length)!==TF_CAREER_SAVE_PREFIX)return stored;
 return tfCareerDecompressText(stored.slice(TF_CAREER_SAVE_PREFIX.length));
}
// The LZ compressor emits arbitrary UTF-16 code units, including isolated surrogates.
// Encode each code unit explicitly as UTF-16LE before crossing the Android Java bridge.
function tfCareerNativeEncode(value){
 const text=String(value);
 const chunks=[];
 // 4095 UTF-16 units produce 8190 bytes, an exact multiple of 3,
 // so independently encoded Base64 chunks can be safely concatenated.
 const chunkUnits=4095;
 for(let offset=0;offset<text.length;offset+=chunkUnits){
  const count=Math.min(chunkUnits,text.length-offset);
  const bytes=new Uint8Array(count*2);
  for(let index=0;index<count;index++){
   const code=text.charCodeAt(offset+index),byteIndex=index*2;
   bytes[byteIndex]=code&255;
   bytes[byteIndex+1]=(code>>>8)&255;
  }
  chunks.push(btoa(String.fromCharCode.apply(null,bytes)));
 }
 return chunks.join("");
}
function tfCareerNativeDecode(encoded){
 const binary=atob(String(encoded||""));
 if(binary.length%2!==0)throw new Error("Повреждено нативное сохранение: неверная длина UTF-16.");
 const chunks=[];
 const codes=new Uint16Array(4096);
 let count=0;
 for(let index=0;index<binary.length;index+=2){
  codes[count++]=binary.charCodeAt(index)|(binary.charCodeAt(index+1)<<8);
  if(count===codes.length){
   chunks.push(String.fromCharCode.apply(null,codes));
   count=0;
  }
 }
 if(count)chunks.push(String.fromCharCode.apply(null,codes.subarray(0,count)));
 return chunks.join("");
}
function tfCareerStorageReadCandidates(deferFallbacks){
 const lazy=deferFallbacks===true||!!(deferFallbacks&&deferFallbacks.deferFallbacks);
 const hostWindow=typeof window!=="undefined"?window:null;
 const candidates=[];
 const seen=new Set();
 function add(source,value){
  if(typeof value!=="string"||!value.length||seen.has(value))return;
  seen.add(value);
  candidates.push({source:source,value:value,hadPayload:true});
 }
 function addEncoded(source,encoded){
  if(typeof encoded!=="string"||!encoded.length)return;
  try{add(source,tfCareerNativeDecode(encoded));}
  catch(error){
   candidates.push({source:source,value:null,hadPayload:true,readError:String(error&&error.message||error)});
  }
 }
 function addLazy(source,read,readStage){
  candidates.push({source:source,value:null,hadPayload:false,lazy:true,readStage:readStage,read:read});
 }
 const bridge=hostWindow?hostWindow.TFNativeStorage:null;
 // The current native save is the primary source and is read immediately.
 if(bridge&&typeof bridge.loadCareer==="function"){
  try{addEncoded("native",bridge.loadCareer());}
  catch(error){candidates.push({source:"native",value:null,hadPayload:true,readError:String(error&&error.message||error)});}
 }
 // Legacy and browser copies are backups. Do not copy/decode multi-megabyte data
 // unless the primary native save fails validation.
 if(bridge&&typeof bridge.loadLegacyCareer==="function"){
  if(lazy){
   addLazy("native-legacy",function(){
    this.readStage="native-decode";
    try{
     const encoded=bridge.loadLegacyCareer();
     if(typeof encoded!=="string"||!encoded.length){this.readStage="decompress";return null;}
     this.hadPayload=true;
     const decoded=tfCareerNativeDecode(encoded);
     this.readStage="decompress";
     return decoded;
    }catch(error){this.hadPayload=true;throw error;}
   },"native-decode");
  }else{
   try{addEncoded("native-legacy",bridge.loadLegacyCareer());}
   catch(error){candidates.push({source:"native-legacy",value:null,hadPayload:true,readError:String(error&&error.message||error)});}
  }
 }
 if(lazy){
  addLazy("browser",function(){
   this.readStage="decompress";
   try{
    const browserValue=localStorage.getItem(KEY);
    if(typeof browserValue==="string"&&browserValue.length)this.hadPayload=true;
    return browserValue;
   }catch(error){console.warn("TacticForge: browser career storage read failed.",error);return null;}
  },"decompress");
 }else{
  try{add("browser",localStorage.getItem(KEY));}
  catch(error){console.warn("TacticForge: browser career storage read failed.",error);}
 }
 if(hostWindow)hostWindow.TFCareerStorageSource=candidates.length?candidates[0].source:"none";
 return candidates;
}
function tfCareerStorageRead(){
 const candidates=tfCareerStorageReadCandidates();
 return candidates.length?candidates[0].value:null;
}
function tfCareerStorageWrite(packed){
 const value=String(packed);
 const bridge=typeof window!=="undefined"?window.TFNativeStorage:null;
 if(bridge&&typeof bridge.saveCareer==="function"){
  const nativeEncoded=tfCareerNativeEncode(value);
  let accepted;
  try{accepted=bridge.saveCareer(nativeEncoded);}
  catch(error){throw new Error("Android storage write failed: "+String(error&&error.message||error));}
  // Android returns OK only after AtomicFile has been re-read and byte-compared.
  // Do not call loadCareer here: that would Base64-encode and transfer the entire
  // multi-megabyte save back through WebView immediately after writing it.
  if(accepted!=="OK")throw new Error("Android storage did not confirm the saved career data ("+String(accepted||"empty response") + ").");
  return true;
 }
 try{
  localStorage.setItem(KEY,value);
  if(localStorage.getItem(KEY)!==value)throw new Error("Проверка локального сохранения не пройдена.");
  return true;
 }catch(error){
  throw new Error("Browser storage write failed: "+String(error&&error.message||error));
 }
}
function tfCareerStorageRemove(){
 try{localStorage.removeItem(KEY);}catch(error){}
 try{
  const bridge=typeof window!=="undefined"?window.TFNativeStorage:null;
  if(bridge&&typeof bridge.clearCareer==="function")bridge.clearCareer();
 }catch(error){}
}

function save(){
 try{
  if(typeof window!=="undefined"&&window.TFCareerRestoreFailed===true){
   throw new Error("Найденное сохранение не удалось восстановить ("+
    String(window.TFCareerRestoreError||window.TFCareerRestoreStage||"неизвестная ошибка")+
    "). Запись заблокирована, чтобы не затереть данные. Для новой карьеры используй явный сброс.");
  }
  const serialized=JSON.stringify(state);
  if(typeof serialized!=="string"||!serialized)throw new Error("Состояние карьеры пустое.");
  const packed=tfCareerPackSave(serialized);
  tfCareerStorageWrite(packed);
  // tfCareerStorageWrite verifies the exact native/browser bytes after every write.
  const saveInfo=$("saveInfo");
  if(saveInfo)saveInfo.textContent=`Сохранено: ${new Date().toLocaleTimeString('ru-RU')} · ${state.players.length.toLocaleString('ru-RU')} футболистов · ${state.date}`;
  if(typeof window!=="undefined"){
   window.TFLastSaveError="";
   window.TFCareerLoadError="";
   window.TFCareerNeedsMigrationSave=false;
   window.TFCareerInitialSaveComplete=true;
   if(window.TFCareerInitialSaveTimer!==null&&window.TFCareerInitialSaveTimer!==undefined){
    clearTimeout(window.TFCareerInitialSaveTimer);
    window.TFCareerInitialSaveTimer=null;
   }
  }
  return true;
 }catch(error){
  if(typeof window!=="undefined")window.TFLastSaveError=String(error&&error.message||error);
  console.error("TacticForge: career save failed.",error);
  return false;
 }
}
const myClub=()=>clubById.get(state.managedClubId);const isWindowOpen=()=>{let m=Number(state.date.slice(5,7)),d=Number(state.date.slice(8,10));return (m===7||m===8&&d<=31)||(m===1&&d<=31)};
function windowText(){let m=Number(state.date.slice(5,7)),d=Number(state.date.slice(8,10));if(m===7||(m===8&&d<=31))return'Открыто · лето';if(m===1&&d<=31)return'Открыто · зима';return'Закрыто'}
function seasonLabel(){let y=Number(state.date.slice(0,4));return state.date.slice(5,7)>='07'?`${y}/${String(y+1).slice(-2)}`:`${y-1}/${String(y).slice(-2)}`}
function getManagedFixtureOnDate(date){
  const target=String(date||'');
  const managedId=state.managedClubId;
  if(!target||!managedId)return null;
  return tfGetMatchesForDate(target).find(function(match){
    return match&&!match.played&&(match.homeId===managedId||match.awayId===managedId);
  })||null;
}
let tfManagedFixtureIndex=null;
let tfManagedFixtureIndexSource=null;
let tfManagedFixtureIndexArrays=null;
let tfManagedFixtureIndexClubId=null;
function tfGetManagedFixturesForClub(){
  const schedule=state.schedule||{},keys=Object.keys(schedule),managedId=state.managedClubId;
  let rebuild=!tfManagedFixtureIndex||tfManagedFixtureIndexSource!==schedule||
    tfManagedFixtureIndexClubId!==managedId||!tfManagedFixtureIndexArrays||
    tfManagedFixtureIndexArrays.size!==keys.length;
  if(!rebuild){
    for(const id of keys){
      const fixtures=Array.isArray(schedule[id])?schedule[id]:[];
      const indexed=tfManagedFixtureIndexArrays.get(id);
      if(!indexed||indexed.source!==fixtures||indexed.length!==fixtures.length){rebuild=true;break;}
    }
  }
  if(rebuild){
    const fixtures=[],arrays=new Map();
    for(const id of keys){
      const source=Array.isArray(schedule[id])?schedule[id]:[];
      arrays.set(id,{source:source,length:source.length});
      for(let index=0;index<source.length;index++){
        const match=source[index];
        if(match&&(match.homeId===managedId||match.awayId===managedId))fixtures.push(match);
      }
    }
    fixtures.sort(function(a,b){return String(a.date).localeCompare(String(b.date));});
    tfManagedFixtureIndex=fixtures;
    tfManagedFixtureIndexArrays=arrays;
    tfManagedFixtureIndexSource=schedule;
    tfManagedFixtureIndexClubId=managedId;
  }
  return tfManagedFixtureIndex||[];
}
function getNextManagedFixture(fromDate){
  const from=String(fromDate||state.date);
  if(!state.managedClubId)return null;
  const fixtures=tfGetManagedFixturesForClub();
  for(let index=0;index<fixtures.length;index++){
    const match=fixtures[index];
    if(match&&!match.played&&String(match.date)>=from)return match;
  }
  return null;
}
function scoreMatch(match,rosterIndex){
 if(!match||match.played||match.homeId===state.managedClubId||match.awayId===state.managedClubId)return false;
 const h=clubById.get(match.homeId),a=clubById.get(match.awayId);
 if(!h||!a)return false;
 const powerH=h.strength+(rand(hash(match.id))*12),powerA=a.strength+(rand(hash(match.id+'x'))*12);
 const home=clamp(Math.round(rand(hash(match.id+'h'))*2.7+(powerH-powerA)/26),0,6);
 const away=clamp(Math.round(rand(hash(match.id+'a'))*2.5+(powerA-powerH)/29),0,6);
 match.homeGoals=home;match.awayGoals=away;match.played=true;
 const competitionId=String(match.competitionId||match.leagueId||'');
 recordCompetitionPlayerRows(state,competitionId,match.id,simulateAICompetitionPlayerRows(state,match,home,away,rosterIndex));
 if(match.competitionType==='domestic-cup'){finalizeNationalCupFixture(match);return true;}if(match.competitionType==='continental-cup'){finalizeContinentalCupFixture(match);return true;}
 const table=state.standings[match.leagueId];if(!table)return true;
 const sh=table[match.homeId],sa=table[match.awayId];if(!sh||!sa)return true;
 for(const entry of [sh,sa])entry.played++;
 sh.gf+=home;sh.ga+=away;sa.gf+=away;sa.ga+=home;
 if(home>away){sh.w++;sh.pts+=3;sa.l++}
 else if(home<away){sa.w++;sa.pts+=3;sh.l++}
 else{sh.d++;sa.d++;sh.pts++;sa.pts++}
 return true;
}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
let tfScheduleDateIndex=null;
let tfScheduleDateIndexSource=null;
let tfScheduleDateIndexArrays=null;
function tfGetMatchesForDate(date){
  const schedule=state.schedule||{},keys=Object.keys(schedule);
  let rebuild=!tfScheduleDateIndex||tfScheduleDateIndexSource!==schedule||
    !tfScheduleDateIndexArrays||tfScheduleDateIndexArrays.size!==keys.length;
  if(!rebuild){
    for(const id of keys){
      const fixtures=Array.isArray(schedule[id])?schedule[id]:[];
      const indexed=tfScheduleDateIndexArrays.get(id);
      if(!indexed||indexed.source!==fixtures||indexed.length!==fixtures.length){rebuild=true;break;}
    }
  }
  if(rebuild){
    const index=new Map(),arrays=new Map();
    keys.forEach(function(id){
      const fixtures=Array.isArray(schedule[id])?schedule[id]:[];
      arrays.set(id,{source:fixtures,length:fixtures.length});
      fixtures.forEach(function(match){
        if(!match||!match.date)return;
        const day=String(match.date);
        let bucket=index.get(day);
        if(!bucket){bucket=[];index.set(day,bucket);}
        bucket.push(match);
      });
    });
    tfScheduleDateIndex=index;
    tfScheduleDateIndexArrays=arrays;
    tfScheduleDateIndexSource=schedule;
  }
  return tfScheduleDateIndex.get(String(date))||[];
}
function tfBuildMatchdayRosterIndex(players){
 const index=new Map(),source=Array.isArray(players)?players:[];
 for(let i=0;i<source.length;i++){
  const player=source[i];
  if(!player||player.clubId===null||player.clubId===undefined)continue;
  const clubId=String(player.clubId);
  let roster=index.get(clubId);
  if(!roster){roster=[];index.set(clubId,roster);}
  roster.push(player);
 }
 return index;
}
function runDate(date){
  const resultsByLeague={};
  const managedId=state.managedClubId;
  const todaysMatches=tfGetMatchesForDate(date);
  let rosterIndex=null;
  for(const match of todaysMatches){
    if(match.played)continue;
    if(match.homeId===managedId||match.awayId===managedId)continue;
    if(!rosterIndex)rosterIndex=tfBuildMatchdayRosterIndex(state.players);
    if(scoreMatch(match,rosterIndex)===false)continue;
    if(match.competitionType==='domestic-cup'||match.competitionType==='continental-cup')continue;
    if(!resultsByLeague[match.leagueId])resultsByLeague[match.leagueId]=[];
    resultsByLeague[match.leagueId].push(match);
  }
  Object.keys(resultsByLeague).forEach(function(leagueId){
    worldNewsAdd(worldNewsBuildMatchday(date,leagueId,resultsByLeague[leagueId]));
  });
  if(typeof advanceNationalCupProgression==='function')advanceNationalCupProgression();
  if(typeof advanceContinentalCupProgression==='function')advanceContinentalCupProgression();
}

function worldNewsAdd(item){
  if(!Array.isArray(state.worldNews))state.worldNews=[];
  if(!item||!item.id||state.worldNews.some(function(entry){return entry.id===item.id}))return false;
  state.worldNews.unshift({
    id:String(item.id),date:String(item.date||state.date),type:String(item.type||'world'),
    category:String(item.category||'МИР'),title:String(item.title||'Футбольные новости'),
    summary:String(item.summary||''),leagueId:item.leagueId||''
  });
  state.worldNews=state.worldNews.slice(0,60);
  return true;
}
function worldNewsResultText(match){
  const home=clubById.get(match.homeId),away=clubById.get(match.awayId);
  return (home?home.name:'Клуб')+' '+match.homeGoals+':'+match.awayGoals+' '+(away?away.name:'Клуб');
}
function worldNewsBuildMatchday(date,leagueId,matches){
  const league=W.leagues.find(function(item){return item.id===leagueId});
  const managedId=state.managedClubId;
  const managedMatch=matches.find(function(match){return match.homeId===managedId||match.awayId===managedId});
  const ranked=matches.slice().sort(function(a,b){
    const aManaged=a.homeId===managedId||a.awayId===managedId?1:0;
    const bManaged=b.homeId===managedId||b.awayId===managedId?1:0;
    if(aManaged!==bManaged)return bManaged-aManaged;
    const aGoals=Number(a.homeGoals)+Number(a.awayGoals);
    const bGoals=Number(b.homeGoals)+Number(b.awayGoals);
    if(aGoals!==bGoals)return bGoals-aGoals;
    return Math.abs(Number(b.homeGoals)-Number(b.awayGoals))-Math.abs(Number(a.homeGoals)-Number(a.awayGoals));
  });
  const featured=managedMatch||ranked[0];
  const featuredText=featured?worldNewsResultText(featured):'';
  let title=(league?league.name:'Чемпионат')+': итоги игрового дня';
  let type='results';
  if(managedMatch){
    const managedHome=managedMatch.homeId===managedId;
    const goalsFor=Number(managedHome?managedMatch.homeGoals:managedMatch.awayGoals);
    const goalsAgainst=Number(managedHome?managedMatch.awayGoals:managedMatch.homeGoals);
    const outcome=goalsFor>goalsAgainst?'Победа':goalsFor<goalsAgainst?'Поражение':'Ничья';
    title=outcome+': '+myClub().name+' · '+goalsFor+':'+goalsAgainst;
    type=goalsFor>goalsAgainst?'club-win':goalsFor<goalsAgainst?'club-loss':'club-draw';
  }else if(featured&&Number(featured.homeGoals)+Number(featured.awayGoals)>=6){
    title='Голевая перестрелка в чемпионате';
  }else if(featured&&Math.abs(Number(featured.homeGoals)-Number(featured.awayGoals))>=3){
    title='Крупная победа в чемпионате';
  }
  const highlights=ranked.slice(0,3).map(worldNewsResultText).join(' · ');
  const extra=matches.length>3?' · и ещё '+(matches.length-3)+' матч(ей)':'';
  return{
    id:'matchday-'+leagueId+'-'+date,date:date,type:type,category:'РЕЗУЛЬТАТЫ',leagueId:leagueId,title:title,
    summary:(featuredText?featuredText+'. ':'')+(league?league.name:'Чемпионат')+
      ' · сыграно '+matches.length+' матч(ей). '+(highlights||'Результаты игрового дня обновлены.')+extra
  };
}
function ensureWorldNewsState(){
  if(!Array.isArray(state.worldNews))state.worldNews=[];
  if(state.worldNewsInitialized)return;
  const grouped={};
  Object.keys(state.schedule||{}).forEach(function(leagueId){
    (state.schedule[leagueId]||[]).forEach(function(match){
      if(!match.played)return;
      const key=leagueId+'|'+match.date;
      if(!grouped[key])grouped[key]=[];
      grouped[key].push(match);
    });
  });
  Object.keys(grouped).map(function(key){
    const parts=key.split('|');
    return{key:key,leagueId:parts[0],date:parts[1],matches:grouped[key]};
  }).sort(function(a,b){return b.date.localeCompare(a.date)}).slice(0,36).forEach(function(group){
    worldNewsAdd(worldNewsBuildMatchday(group.date,group.leagueId,group.matches));
  });
  (Array.isArray(state.transferLog)?state.transferLog:[]).slice(-12).forEach(function(item,index){
    const player=item.player||'Футболист';
    worldNewsAdd({
      id:'transfer-archive-'+String(item.date||state.date)+'-'+index,
      date:item.date||state.date,type:'transfer',category:'ТРАНСФЕРЫ',
      title:'Подтверждён переход: '+player,
      summary:(item.from||'Прежний клуб')+' → '+(item.to||'Новый клуб')+
        (Number(item.fee)>0?' · сумма сделки '+tfTransferMoney(item.fee):'')
    });
  });
  if(!state.worldNews.length){
    const upcoming=Object.values(state.schedule||{}).flat().filter(function(match){
      return !match.played&&match.date>=state.date;
    }).sort(function(a,b){return a.date.localeCompare(b.date)});
    const nextDate=upcoming[0]?upcoming[0].date:state.date;
    const nextDayMatches=upcoming.filter(function(match){return match.date===nextDate});
    const sample=nextDayMatches.slice(0,3).map(function(match){
      const home=clubById.get(match.homeId),away=clubById.get(match.awayId);
      return (home?home.name:'Клуб')+' — '+(away?away.name:'Клуб');
    }).join(' · ');
    worldNewsAdd({
      id:'world-preview-'+state.date,date:state.date,type:'preview',category:'ПЕРЕД ТУРОМ',
      title:'Футбольный мир готовится к матчам',
      summary:W.leagues.length+' чемпионатов и '+W.clubs.length+
        ' клубов в базе карьеры. Ближайший игровой день — '+fmtDate(nextDate)+
        (sample?'. В календаре: '+sample:'')+
        '. Результаты появятся здесь после продвижения игрового дня.'
    });
  }
  state.worldNewsInitialized=true;
  state.worldNews.sort(function(a,b){return String(b.date).localeCompare(String(a.date))});
}
function renderWorldNews(){
  ensureWorldNewsState();
  const lead=$('worldNewsLead'),list=$('worldNewsList');
  if(!lead||!list)return;
  const news=state.worldNews.slice(0,5);
  const label=function(item){
    return '<span class="tf-world-news-tag '+esc(item.type)+'">'+esc(item.category)+'</span>';
  };
  if(!news.length){
    lead.innerHTML='<div class="tf-world-news-empty">Новости появятся после первых матчей игрового мира.</div>';
    list.innerHTML='';
  }else{
    const first=news[0];
    lead.innerHTML='<div class="tf-world-news-lead-meta">'+label(first)+
      '<time>'+esc(fmtDate(first.date))+'</time></div>'+
      '<h3>'+esc(first.title)+'</h3><p>'+esc(first.summary)+'</p>'+
      '<span class="tf-world-news-lead-foot">ГЛАВНАЯ НОВОСТЬ · '+esc(first.type==='transfer'?'ТРАНСФЕРНЫЙ РЫНОК':first.type==='preview'?'ПРЕДМАТЧЕВАЯ СВОДКА':'МИРОВОЙ ФУТБОЛ')+'</span>';
    list.innerHTML=news.slice(1).map(function(item){
      return '<article class="tf-world-news-item"><div class="tf-world-news-item-meta">'+label(item)+
        '<time>'+esc(fmtDate(item.date))+'</time></div><strong>'+esc(item.title)+'</strong>'+
        '<p>'+esc(item.summary)+'</p></article>';
    }).join('')||'<div class="tf-world-news-empty">Новые сводки появятся после следующего игрового дня.</div>';
  }
  const status=$('worldNewsStatus');
  const count=$('worldNewsCount');
  if(status)status.textContent=news.length?'Лента карьеры · '+W.leagues.length+' чемпионатов':'Лента готовится';
  if(count)count.textContent=state.worldNews.length+' публикаций в архиве · показаны последние '+news.length;
}

function seasonReset(nextYear){archiveSeasonTrophies();if(typeof window!=='undefined'&&window.TFAwards&&typeof window.TFAwards.archiveSeason==='function')window.TFAwards.archiveSeason(state);state.continentalPreviousRankings=buildContinentalPreviousRankings(state);state.seasonYear=nextYear;state.schedule={};for(const l of W.leagues)state.schedule[l.id]=makeSchedule(l,`${nextYear}-07-01`);state.leagueScheduleVersion=4;state.standings=makeStandings();state.cups=[];state.competitionSeason=0;state.cupScheduleVersion=2;ensureNationalCupState(state);state.continentalCups=[];state.continentalCompetitionSeason=0;ensureContinentalCupState(state);state.history.push({season:`${nextYear}/${String(nextYear+1).slice(-2)}`,champions:Object.fromEntries(W.leagues.map(l=>[l.id,sortedTable(l.id)[0]?.clubId||null]))});
worldNewsAdd({id:'season-'+nextYear,date:state.date,type:'season',category:'НОВЫЙ СЕЗОН',
  title:'Стартовал сезон '+nextYear+'/'+String(nextYear+1).slice(-2),
  summary:'Во всех '+W.leagues.length+' чемпионатах начинается новый сезон. Клубы обновляют составы и готовятся к борьбе за трофеи.'});
// Annual aging, development, retirement and new youth generation.
for(let p of state.players){p.age++;if(p.age<28&&p.ca<p.pa&&rand(hash(p.id+nextYear))>.53){p.ca=Math.min(p.pa,p.ca+1);for(const k of Object.keys(p.attributes||{}))if(rand(hash(p.id+k+nextYear))>.97)p.attributes[k]=Math.min(20,p.attributes[k]+1)}if(p.age>=38||(p.age>=35&&rand(hash(p.id+nextYear+'retire'))>.72))p.retired=true;refreshPlayerMarketValue(p);}
state.players=state.players.filter(p=>!p.retired);for(const c of W.clubs){let current=state.players.filter(p=>p.clubId===c.id);let n=Math.max(0,25-current.length);for(let i=0;i<n;i++){const youth=seededPlayer(c,i,nextYear);ensurePlayerDynamics(youth);state.players.push(youth);}}
state.calendarNotes.push({date:`${nextYear}-07-01`,text:`Начался сезон ${nextYear}/${nextYear+1}. Молодые футболисты пополнили клубы.`});if(typeof window!=='undefined'&&window.TFAcademy)window.TFAcademy.onSeasonRollover(nextYear);}
const TRAINING_FOCUSES={
  technical:{label:'Техника',keys:['passing','dribbling','firstTouch','technique']},
  attacking:{label:'Атака',keys:['finishing','composure','vision','decisions']},
  defending:{label:'Оборона',keys:['tackling','positioning','strength','decisions']},
  physical:{label:'Физическая подготовка',keys:['pace','stamina','strength','workRate']},
  tactical:{label:'Тактика',keys:['vision','decisions','positioning','passing']},
  goalkeeper:{label:'Подготовка вратарей',keys:['positioning','decisions','composure','technique']},
  recovery:{label:'Восстановление',keys:['stamina','composure','workRate','positioning']}
};
const TRAINING_DAYS=['Понедельник','Вторник','Среда','Четверг','Пятница'];
const TRAINING_DEFAULT_PLAN=['physical','technical','tactical','attacking','recovery'];
function ensureTrainingState(){
  if(!state.training||typeof state.training!=='object')state.training={};
  if(!Array.isArray(state.training.weekPlan))state.training.weekPlan=TRAINING_DEFAULT_PLAN.slice();
  while(state.training.weekPlan.length<5)state.training.weekPlan.push(TRAINING_DEFAULT_PLAN[state.training.weekPlan.length]);
  state.training.weekPlan=state.training.weekPlan.slice(0,5).map(function(focus,index){
    return TRAINING_FOCUSES[focus]?focus:TRAINING_DEFAULT_PLAN[index];
  });
  if(!['light','normal','high'].includes(state.training.intensity))state.training.intensity='normal';
  if(!state.training.individualPlans||typeof state.training.individualPlans!=='object')state.training.individualPlans={};
  if(!Array.isArray(state.training.log))state.training.log=[];
  state.training.log=state.training.log.slice(0,40);
  if(!Number.isFinite(Number(state.training.totalSessions)))state.training.totalSessions=0;
  if(!Number.isFinite(Number(state.training.totalImprovements)))state.training.totalImprovements=0;
  if(!Number.isFinite(Number(state.training.weeklyImprovements)))state.training.weeklyImprovements=0;
  if(!state.training.weekKey)state.training.weekKey=addDays(state.date,-((new Date(state.date+'T12:00:00Z').getUTCDay()+6)%7));
  if(!state.training.lastSessionDate)state.training.lastSessionDate='';
}
// Initialise only after the training constants and function are defined.
ensureTrainingState();
function trainingFocusLabel(focus){
  return TRAINING_FOCUSES[focus]?.label||TRAINING_FOCUSES.tactical.label;
}
function trainingWeekStart(date){
  const day=new Date(date+'T12:00:00Z').getUTCDay();
  return addDays(date,-((day+6)%7));
}
function hasManagedFixtureOnDate(date){
  const managedId=state.managedClubId;
  if(!managedId)return false;
  return tfGetMatchesForDate(date).some(function(match){
    return match&&(match.homeId===managedId||match.awayId===managedId);
  });
}
function processWorldDevelopmentPlayer(p,date,clubs){
  if(!p||p.retired||p.isAcademyPlayer)return 0;
  const age=Number(p.age)||0,ca=Number(p.ca)||0,pa=Number(p.pa)||ca;
  const club=clubs.get(p.clubId),reputation=Number(club&&club.reputation)||Number(club&&club.strength)||60;
  const seed=hash(String(p.id)+':world-development:'+date);
  if(age>=16&&age<=28&&ca<pa&&rand(seed)<(age<=21?.20:age<=25?.12:.055)){
    const keys=Object.keys(p.attributes||{}).filter(function(k){return Number(p.attributes[k])<20});
    if(keys.length){
      const position=String(p.primaryPosition||'');
      const preferred=keys.filter(function(k){return position==='GK'?['handling','reflexes','oneOnOnes','aerialReach','commandOfArea','communication','kicking','throwing'].includes(k):['finishing','passing','dribbling','technique','decisions','anticipation','stamina','strength','pace','acceleration','positioning','vision'].includes(k)});
      const pool=preferred.length?preferred:keys;
      const key=pool[Math.floor(rand(seed+17)*pool.length)];
      p.attributes[key]=Math.min(20,Number(p.attributes[key])+1);
      p.ca=Math.min(pa,ca+1);
      refreshPlayerMarketValue(p);
      p.worldDevelopmentXP=Number(p.worldDevelopmentXP)||0;
      return 1;
    }
  }else if(age>=32&&ca>Math.max(1,pa-4)&&rand(seed+31)<(age>=36?.14:age>=34?.07:.025)){
    const keys=Object.keys(p.attributes||{}).filter(function(k){return Number(p.attributes[k])>1&&['pace','acceleration','agility','stamina','naturalFitness','balance','jumping'].includes(k)});
    if(keys.length){const key=keys[Math.floor(rand(seed+43)*keys.length)];p.attributes[key]=Math.max(1,Number(p.attributes[key])-1);p.ca=Math.max(1,ca-1);refreshPlayerMarketValue(p);return -1;}
  }
  return 0;
}
function finalizeWorldDevelopment(date,clubs,improved,declined){
  for(const club of W.clubs){
    const manager=state.managers&&state.managers[club.id];if(!manager)continue;
    const standing=state.standings&&state.standings[club.leagueId]&&state.standings[club.leagueId][club.id];
    const played=Number(standing&&standing.played)||0;
    if(played<3)continue;
    const points=Number(standing&&standing.pts)||0;
    const rate=points/(played*3);
    const target=clamp(Math.round(52+rate*38+(Number(club.reputation)||60)*.08),45,98);
    const current=clamp(Number(manager.ability)||60,35,100);
    const delta=target>current?.18:target<current?-.10:0;
    manager.ability=Math.round(clamp(current+delta,35,100)*100)/100;
    manager.developmentUpdated=date;
  }
  const profile=state.managerProfile;
  if(profile&&typeof profile==='object'){
    const club=clubs.get(state.managedClubId),standing=club&&state.standings&&state.standings[club.leagueId]&&state.standings[club.leagueId][club.id];
    const played=Number(standing&&standing.played)||0,rate=played?Number(standing.pts||0)/(played*3):.5;
    const attributes=profile.attributes&&typeof profile.attributes==='object'?profile.attributes:(profile.attributes={});
    const names=['tacticalKnowledge','playerDevelopment','motivation','manManagement','adaptability','recruitment'];
    const specialty=String(profile.specialty||'').toLowerCase();
    const focus=specialty.includes('молод')?'playerDevelopment':specialty.includes('мотива')?'motivation':specialty.includes('трансфер')?'recruitment':specialty.includes('оборон')?'tacticalKnowledge':specialty.includes('атак')?'adaptability':'tacticalKnowledge';
    names.forEach(function(k,i){if(!Number.isFinite(Number(attributes[k])))attributes[k]=clamp(35+(Number(profile.age)||35)*.35+(i===0?Number(profile.qualification==='Pro License')*25:0),30,85);});
    const current=Number(attributes[focus])||50;
    if(rate>.62)attributes[focus]=Math.min(100,Math.round((current+.12)*100)/100);
    else if(rate<.32&&played>5)attributes[focus]=Math.max(25,Math.round((current-.08)*100)/100);
    profile.attributes=attributes;
    profile.overallAbility=Math.round(names.reduce(function(sum,k){return sum+Number(attributes[k]||0)},0)/names.length*100)/100;
    profile.developmentUpdated=date;
  }
  return {improved:improved,declined:declined};
}
function processWorldDevelopment(date){
  const day=new Date(date+'T12:00:00Z').getUTCDay();
  if(day!==1)return {improved:0,declined:0};
  const clubs=new Map(W.clubs.map(function(c){return[c.id,c]}));
  let improved=0,declined=0;
  for(const p of state.players){
    const result=processWorldDevelopmentPlayer(p,date,clubs);
    if(result>0)improved++;else if(result<0)declined++;
  }
  return finalizeWorldDevelopment(date,clubs,improved,declined);
}
// Long calendar jumps use small player batches so Monday world development
// yields to Android WebView instead of monopolising the UI thread.
function processWorldDevelopmentAsync(date,onProgress){
  const day=new Date(date+'T12:00:00Z').getUTCDay();
  if(day!==1)return Promise.resolve({improved:0,declined:0});
  const clubs=new Map(W.clubs.map(function(c){return[c.id,c]}));
  const players=Array.isArray(state.players)?state.players:[];
  // A larger chunk cuts timer churn substantially while still yielding to
  // Android WebView regularly during long calendar jumps.
  const batchSize=360;
  let cursor=0,improved=0,declined=0;
  return new Promise(function(resolve,reject){
    function processBatch(){
      try{
        const end=Math.min(players.length,cursor+batchSize);
        for(;cursor<end;cursor++){
          const result=processWorldDevelopmentPlayer(players[cursor],date,clubs);
          if(result>0)improved++;else if(result<0)declined++;
        }
        if(typeof onProgress==='function'){
          try{onProgress(cursor,players.length);}catch(progressError){console.warn('TacticForge: world development progress callback failed.',progressError);}
        }
        if(cursor<players.length){
          setTimeout(processBatch,0);
          return;
        }
        resolve(finalizeWorldDevelopment(date,clubs,improved,declined));
      }catch(error){reject(error);}
    }
    processBatch();
  });
}
function processTraining(date){
  ensureTrainingState();
  const day=new Date(date+'T12:00:00Z').getUTCDay();
  if(day===0||day===6||state.training.lastSessionDate===date||hasManagedFixtureOnDate(date))return 0;
  const dayIndex=day-1,teamFocus=state.training.weekPlan[dayIndex]||TRAINING_DEFAULT_PLAN[dayIndex];
  const intensity=state.training.intensity||'normal';
  const intensityMultiplier={light:.72,normal:1,high:1.2}[intensity]||1;
  const workloadBase={light:1.1,normal:2.0,high:3.7}[intensity]||2.0;
  const weekKey=trainingWeekStart(date);
  if(state.training.weekKey!==weekKey){state.training.weekKey=weekKey;state.training.weeklyImprovements=0;}
  let improved=0,participants=0;
  for(const player of state.players){
    if(player.clubId!==state.managedClubId||player.retired||player.isAcademyPlayer)continue;
    ensurePlayerDynamics(player);
    const individual=state.training.individualPlans[player.id];
    const focus=individual&&individual!=='team'&&TRAINING_FOCUSES[individual]?individual:teamFocus;
    const focusData=TRAINING_FOCUSES[focus]||TRAINING_FOCUSES.tactical,recoveryFocus=focus==='recovery';
    const workload=workloadBase*(recoveryFocus ? 0.30 : 1)*(player.lastMatchDate===date ? 0.6 : 1);
    if(recoveryFocus){
      player.fatigue=clamp(Math.round(Number(player.fatigue)-5),0,100);
      player.condition=clamp(Math.round(Number(player.condition)+2),45,100);
    }else{
      player.fatigue=clamp(Math.round(Number(player.fatigue)+workload),0,100);
      player.condition=clamp(Math.round(Number(player.condition)-workload*.42),45,100);
    }
    player.sharpness=clamp(Math.round((Number(player.sharpness)+(recoveryFocus ? 0.25 : (focus==='tactical' ? 0.9 : 0.55)))*100)/100,20,100);
    player.lastTrainingDate=date;participants++;
    if(Number(player.age)>=31||Number(player.ca)>=Number(player.pa))continue;
    const attributes=player.attributes||{};
    const keys=focusData.keys.filter(key=>Number.isFinite(Number(attributes[key]))&&Number(attributes[key])<20);
    if(!keys.length)continue;
    const staffModifier=typeof window!=='undefined'&&window.TFStaff?window.TFStaff.trainingModifier(player.clubId,focus):1;
    const ageRate=(player.age<=21?.026:player.age<=25?.018:.007)*staffModifier;
    const recoveryMultiplier=recoveryFocus?.48:1,variance=.88+rand(hash(player.id+date+focus))*0.24;
    const readiness=clamp((Number(player.condition)||90)/100-(Number(player.fatigue)||0)*.0018,.62,1.02);
    player.trainingXP=(Number(player.trainingXP)||0)+ageRate*intensityMultiplier*recoveryMultiplier*variance*readiness;
    if(player.trainingXP>=1){
      const key=keys[Math.floor(rand(hash(player.id+date+'skill'+focus))*keys.length)];
      if(Number(attributes[key])<20){attributes[key]=Number(attributes[key])+1;player.ca=Math.min(Number(player.pa),Number(player.ca)+1);refreshPlayerMarketValue(player);improved++;}
      player.trainingXP-=1;
    }
  }
  state.training.lastSessionDate=date;state.training.totalSessions++;
  state.training.totalImprovements+=improved;state.training.weeklyImprovements+=improved;
  const session={date:date,day:TRAINING_DAYS[dayIndex],focus:teamFocus,focusLabel:trainingFocusLabel(teamFocus),intensity:intensity,participants:participants,improved:improved};
  state.training.log.unshift(session);state.training.log=state.training.log.slice(0,40);
  if(improved>0)worldNewsAdd({id:'training-'+date,date:date,type:'club',category:'НОВОСТИ КЛУБА',
    title:'Тренировочный центр сообщает о прогрессе',
    summary:'За занятие «'+trainingFocusLabel(teamFocus)+'» зафиксировано улучшений характеристик: '+improved+'.'});
  state.calendarNotes.push({date:date,text:'Тренировка: '+trainingFocusLabel(teamFocus)+'. Нагрузка: '+({light:'лёгкая',normal:'обычная',high:'высокая'}[intensity])+'.'});
  if(state.calendarNotes.length>160)state.calendarNotes=state.calendarNotes.slice(-160);
  return improved;
}
function processPlayerRecovery(date){
  let recovered=0;
  for(const player of state.players){if(!player||player.retired)continue;if(recoverPlayerDynamics(player,date))recovered++;}
  return recovered;
}
const TRAINING_INDIVIDUAL_OPTIONS=[
  ['team','Командный план'],['technical','Техника'],['attacking','Атака'],
  ['defending','Оборона'],['physical','Физическая подготовка'],
  ['tactical','Тактика'],['goalkeeper','Подготовка вратарей'],['recovery','Восстановление']
];
function renderTrainingRoster(){
  ensureTrainingState();
  const search=($('trainingSearch').value||'').trim().toLowerCase();
  const sort=$('trainingRosterSort').value||'potential';
  const players=state.players.filter(function(player){
    return player.clubId===state.managedClubId&&!player.isAcademyPlayer&&[player.name,player.primaryPosition,player.nationality].join(' ').toLowerCase().includes(search);
  });
  players.sort(function(a,b){
    if(sort==='ca')return Number(b.ca)-Number(a.ca);
    if(sort==='age')return Number(a.age)-Number(b.age);
    if(sort==='name')return String(a.name).localeCompare(String(b.name),'ru');
    return (Number(b.pa)-Number(b.ca))-(Number(a.pa)-Number(a.ca));
  });
  $('trainingRosterCount').textContent=players.length+' игроков';
  $('trainingRoster').innerHTML=players.map(function(player){
    const value=Math.max(0,Math.min(100,Math.round(Number(player.ca)/Math.max(1,Number(player.pa))*100)));
    const growth=Math.max(0,Number(player.pa)-Number(player.ca));
    const individual=state.training.individualPlans[player.id]||'team';
    const options=TRAINING_INDIVIDUAL_OPTIONS.map(function(option){
      return '<option value="'+option[0]+'" '+(individual===option[0]?'selected':'')+'>'+option[1]+'</option>';
    }).join('');
    return '<article class="tf-training-player"><div class="tf-training-player-main"><strong>'+esc(player.name)+'</strong><small>'+
      esc(player.primaryPosition||'Игрок')+' · '+Number(player.age||0)+' лет · запас роста '+growth+'</small></div>'+
      '<div class="tf-training-ca"><div class="tf-training-ca-line"><span>Развитие</span><strong>CA '+Number(player.ca)+' / PA '+Number(player.pa)+'</strong></div>'+
      '<div class="tf-training-ca-bar"><i style="--growth:'+value+'%"></i></div></div>'+
      '<select aria-label="Индивидуальная программа: '+esc(player.name)+'" data-training-player="'+esc(player.id)+'">'+options+'</select></article>';
  }).join('')||'<div class="tf-training-empty">В составе клуба пока нет футболистов, соответствующих поиску.</div>';
  $('trainingRoster').querySelectorAll('[data-training-player]').forEach(function(select){
    select.onchange=function(){
      const playerId=select.dataset.trainingPlayer;
      if(select.value==='team')delete state.training.individualPlans[playerId];
      else state.training.individualPlans[playerId]=select.value;
      save();
    };
  });
}
function renderTraining(){
  ensureTrainingState();
  const roster=state.players.filter(function(player){return player.clubId===state.managedClubId});
  const intensity=state.training.intensity;
  const badge=$('trainingLoadBadge');
  badge.textContent={light:'Лёгкая нагрузка',normal:'Обычная нагрузка',high:'Высокая нагрузка'}[intensity];
  badge.className=intensity;
  $('trainingSeason').textContent=seasonLabel()+' · '+myClub().name;
  $('trainingPlayerCount').textContent=roster.length.toLocaleString('ru-RU');
  $('trainingWeeklyGrowth').textContent=Number(state.training.weeklyImprovements||0).toLocaleString('ru-RU');
  $('trainingCareerGrowth').textContent=Number(state.training.totalImprovements||0).toLocaleString('ru-RU');
  $('trainingIntensity').value=intensity;
  document.querySelectorAll('[data-training-day]').forEach(function(select){
    const index=Number(select.dataset.trainingDay);
    select.innerHTML=Object.keys(TRAINING_FOCUSES).map(function(key){
      return '<option value="'+key+'">'+TRAINING_FOCUSES[key].label+'</option>';
    }).join('');
    select.value=state.training.weekPlan[index];
    select.onchange=function(){
      state.training.weekPlan[index]=select.value;
      save();
      renderTraining();
    };
  });
  const upcomingDay=new Date(state.date+'T12:00:00Z').getUTCDay();
  const notice=$('trainingNotice');
  const nextFocus=upcomingDay>=1&&upcomingDay<=5?state.training.weekPlan[upcomingDay-1]:state.training.weekPlan[0];
  notice.innerHTML='<strong>Следующая сессия: '+esc(trainingFocusLabel(nextFocus))+'.</strong> План действует с понедельника по пятницу. Суббота и воскресенье оставлены для отдыха и восстановления.';
  if(intensity==='high')notice.innerHTML+='<br>Высокая нагрузка ускоряет накопление опыта, но используйте её осознанно и чередуйте с восстановлением.';
  $('trainingIntensity').onchange=function(){state.training.intensity=$('trainingIntensity').value;save();renderTraining()};
  $('trainingSearch').oninput=renderTrainingRoster;
  $('trainingRosterSort').onchange=renderTrainingRoster;
  renderTrainingRoster();
  const sessions=state.training.log.slice(0,8);
  $('trainingLogCount').textContent=state.training.totalSessions+' сессий';
  $('trainingHistory').innerHTML=sessions.length?sessions.map(function(session){
    return '<article class="tf-training-session"><span class="tf-training-session-date">'+esc(fmtDate(session.date))+'</span>'+
      '<div class="tf-training-session-main"><strong>'+esc(session.focusLabel)+' · '+({light:'лёгкая',normal:'обычная',high:'высокая'}[session.intensity]||'обычная')+' нагрузка</strong>'+
      '<small>'+Number(session.participants||0)+' игроков участвовали'+(session.improved?' · улучшений: '+session.improved:'')+'</small></div>'+
      '<span class="tf-training-session-result">'+(session.improved?'+'+session.improved:'Сессия')+'</span></article>';
  }).join(''):'<div class="tf-training-empty">История занятий появится после ближайшей игровой тренировки.</div>';
}
function getPendingInboxReplies(){
  if(!state||!Array.isArray(state.tfInbox))return [];
  return state.tfInbox.filter(function(message){
    return message&&message.requiresAction!==false&&!message.repliedAt;
  }).slice().sort(function(a,b){
    const dueA=String(a.responseDueDate||a.date||'');
    const dueB=String(b.responseDueDate||b.date||'');
    return dueA.localeCompare(dueB)||String(a.date||'').localeCompare(String(b.date||''));
  });
}
function blockDayAdvanceForPendingMessages(){
  const pending=getPendingInboxReplies();
  if(!pending.length)return false;
  const first=pending[0];
  if(typeof window!=='undefined'&&window.TFInbox&&typeof window.TFInbox.openMessage==='function'){
    window.TFInbox.openMessage(first.id);
  }else if(typeof document!=='undefined'){
    const inboxButton=document.querySelector('.tf-inbox-nav');
    if(inboxButton&&typeof inboxButton.click==='function')inboxButton.click();
  }
  return true;
}
function advanceToDate(targetDate){
  const requested=String(targetDate||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(requested))return false;
  if(blockDayAdvanceForPendingMessages())return false;
  const nextManaged=getNextManagedFixture(state.date);
  const target=nextManaged&&String(nextManaged.date)<requested?String(nextManaged.date):requested;
  let safety=0;
  while(state.date<target&&safety<450){
    if(getManagedFixtureOnDate(state.date))break;
    const old=state.date;
    runDate(old);
    processTraining(old);
    processWorldDevelopment(old);
    if(typeof window!=='undefined'&&window.TFAcademy)window.TFAcademy.processWeekly(old);
    processPlayerRecovery(old);
    processTransferMarket(old,true);
    if(typeof window!=='undefined'&&window.TFStaff)window.TFStaff.processDay(old);
    state.date=addDays(state.date,1);
    if(old.slice(0,7)!==state.date.slice(0,7))financeSettleMonth(old.slice(0,7));
    state.week=Math.floor((new Date(state.date+'T12:00:00Z')-new Date('2026-07-01T12:00:00Z'))/(7*DAY))+1;
    if(old.endsWith('30')&&old.slice(5,7)==='06')seasonReset(Number(old.slice(0,4))+1);
    safety++;
  }
  save();
  renderAll();
  return state.date>=requested;
}
function advanceToDateAsync(targetDate,onProgress,onError){
  const requested=String(targetDate||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(requested))return Promise.resolve(false);
  if(blockDayAdvanceForPendingMessages())return Promise.resolve(false);
  const nextManaged=getNextManagedFixture(state.date);
  const target=nextManaged&&String(nextManaged.date)<requested?String(nextManaged.date):requested;
  return new Promise(function(resolve){
    let safety=0,settled=false;
    function finish(ok,error){
      if(settled)return;
      settled=true;
      try{save();}catch(saveError){console.error('TacticForge: failed to save calendar progress.',saveError);}
      try{renderAll();}catch(renderError){console.error('TacticForge: failed to refresh after calendar progress.',renderError);}
      if(error){
        console.error('TacticForge: calendar transition failed on '+String(state.date)+'.',error);
        if(typeof onError==='function'){
          try{onError(error,String(state.date));}catch(callbackError){console.error('TacticForge: calendar error callback failed.',callbackError);}
        }
      }
      resolve(!!ok&&String(state.date)>=requested);
    }
    function reportProgress(){
      if(typeof onProgress==='function'){
        try{onProgress(String(state.date),requested,safety);}catch(progressError){console.warn('TacticForge: calendar progress callback failed.',progressError);}
      }
    }
    function completeBatch(){
      reportProgress();
      if(String(state.date)>=target){
        finish(String(state.date)>=requested);
        return;
      }
      if(safety>=450){
        finish(false,new Error('Ограничение перехода по календарю: обработано 450 дней.'));
        return;
      }
      // Career snapshots are large; keep periodic recovery points without
      // serializing/compressing the whole world every five simulated days.
      if(safety%12===0){
        try{save();}catch(saveError){console.error('TacticForge: intermediate calendar save failed.',saveError);}
      }
      // Yield after at most four simulated days even when no weekly work is due.
      setTimeout(step,0);
    }
    function processOneDay(processedInBatch){
      try{
        if(String(state.date)>=target||safety>=450){
          completeBatch();
          return;
        }
        if(getManagedFixtureOnDate(state.date)){
          finish(false);
          return;
        }
        const old=state.date;
        runDate(old);
        processTraining(old);
        processWorldDevelopmentAsync(old,function(done,total){
          if(typeof onProgress!=='function')return;
          const percent=total?Math.round(done/total*100):100;
          try{
            onProgress(String(old),requested,safety,{
              stage:'world-development',processed:done,total:total,percent:percent
            });
          }catch(progressError){console.warn('TacticForge: world development progress callback failed.',progressError);}
        }).then(function(){
          try{
            if(typeof window!=='undefined'&&window.TFAcademy)window.TFAcademy.processWeekly(old);
            processPlayerRecovery(old);
            processTransferMarket(old,true);
            if(typeof window!=='undefined'&&window.TFStaff)window.TFStaff.processDay(old);
            state.date=addDays(state.date,1);
            if(old.slice(0,7)!==state.date.slice(0,7))financeSettleMonth(old.slice(0,7));
            state.week=Math.floor((new Date(state.date+'T12:00:00Z')-new Date('2026-07-01T12:00:00Z'))/(7*DAY))+1;
            if(old.endsWith('30')&&old.slice(5,7)==='06')seasonReset(Number(old.slice(0,4))+1);
            safety++;
            if(processedInBatch+1<4&&String(state.date)<target&&safety<450){
              processOneDay(processedInBatch+1);
            }else{
              completeBatch();
            }
          }catch(error){finish(false,error);}
        },function(error){finish(false,error);});
      }catch(error){finish(false,error);}
    }
    function step(){processOneDay(0);}
    if(String(state.date)>=target){
      finish(String(state.date)>=requested);
      return;
    }
    setTimeout(step,0);
  });
}
function processDay(){
  if(blockDayAdvanceForPendingMessages())return false;
  const blockedFixture=getManagedFixtureOnDate(state.date);
  if(blockedFixture)return false;
  const old=state.date;
  runDate(old);
  processTraining(old);
  function finishDayAdvance(){
    if(typeof window!=='undefined'&&window.TFAcademy)window.TFAcademy.processWeekly(old);
    processPlayerRecovery(old);
    processTransferMarket(old,true);
    if(typeof window!=='undefined'&&window.TFStaff)window.TFStaff.processDay(old);
    state.date=addDays(state.date,1);
    if(old.slice(0,7)!==state.date.slice(0,7))financeSettleMonth(old.slice(0,7));
    state.week=Math.floor((new Date(state.date+'T12:00:00Z')-new Date('2026-07-01T12:00:00Z'))/(7*DAY))+1;
    if(old.endsWith('30')&&old.slice(5,7)==='06')seasonReset(Number(old.slice(0,4))+1);
    save();
    renderAll();
    return true;
  }
  // Monday's world-development pass touches the full global player database.
  // Run it in the same small yielding batches as matchday preparation so the
  // ordinary Next Day button cannot freeze Android WebView.
  if(new Date(old+'T12:00:00Z').getUTCDay()===1){
    return processWorldDevelopmentAsync(old,function(done,total){
      if(typeof window!=='undefined'&&typeof window.TFDayAdvanceProgress==='function'){
        try{window.TFDayAdvanceProgress(done,total);}catch(progressError){console.warn('TacticForge: daily development progress callback failed.',progressError);}
      }
    }).then(function(){
      return finishDayAdvance();
    });
  }
  processWorldDevelopment(old);
  return finishDayAdvance();
}
function nextMatch(){
  const fixture=getNextManagedFixture(state.date);
  if(!fixture)return false;
  // Reach the matchday, but never process the matchday itself automatically.
  return advanceToDate(fixture.date);
}
function sortedTable(leagueId){return Object.entries(state.standings[leagueId]||{}).map(([id,s])=>({clubId:id,...s,gd:s.gf-s.ga})).sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf)}

function nationalCupRoundName(n,index){
 if(n<=2)return 'Финал';
 if(n<=4)return 'Полуфинал';
 if(n<=8)return 'Четвертьфинал';
 if(n<=16)return 'Раунд 1/8 финала';
 if(n<=32)return 'Раунд 1/16 финала';
 if(index===0)return 'Первый раунд';
 return 'Раунд '+(Number(index)+1);
}
function nationalCupRoundDate(cup,roundIndex,minimumDate){
 const year=Number(cup.seasonYear)||2026,code=cup.countryCode||'';
 const plans={
  ENG:['11-07','12-05','01-09','02-13','04-24','05-22'],
  GER:['08-21','10-27','12-02','02-03','04-21','05-29'],
  ITA:['09-02','12-02','02-03','04-21','05-19'],
  ESP:['10-28','12-16','01-27','04-14','05-15'],
  FRA:['11-07','12-19','01-16','02-06','05-15']
 };
 const dates=plans[code]||plans.ENG,slot=dates[Math.min(Number(roundIndex)||0,dates.length-1)].split('-').map(Number);
 let date=(slot[0]>=7?year:year+1)+'-'+String(slot[0]).padStart(2,'0')+'-'+String(slot[1]).padStart(2,'0');
 const minimum=String(minimumDate||String(year)+'-07-01');
 if(date<minimum){
  date=minimum;
  const weekday=(code==='GER'||code==='ITA')?3:6;
  let guard=0;
  while(new Date(date+'T12:00:00Z').getUTCDay()!==weekday&&guard++<7)date=addDays(date,1);
 }
 return date;
}
function makeNationalCupRound(target,cup,entrants,roundIndex,requestedDate){
 const valid=(entrants||[]).filter(id=>clubById.has(id));if(valid.length<2)return false;
 const ordered=valid.slice().sort((a,b)=>hash(cup.id+':'+cup.seasonYear+':'+roundIndex+':'+a)-hash(cup.id+':'+cup.seasonYear+':'+roundIndex+':'+b));
 const byes=[];if(ordered.length%2)byes.push(ordered.pop());
 let date=String(requestedDate||nationalCupRoundDate(cup,roundIndex,addDays(String(target.date||cup.seasonYear+'-07-01'),7))),guard=0;
 const matches=Object.values(target.schedule||{}).flat();
 const dayDistance=function(a,b){return Math.abs(Math.round((new Date(a+'T12:00:00Z').getTime()-new Date(b+'T12:00:00Z').getTime())/86400000));};
 while(guard<60&&matches.some(match=>match&&valid.some(id=>id===match.homeId||id===match.awayId)&&dayDistance(match.date,date)<3)){
  date=addDays(date,1);guard++;
 }
 const matchIds=[];
 for(let i=0;i<ordered.length;i+=2){
  const homeId=ordered[i],awayId=ordered[i+1],home=clubById.get(homeId),id=cup.id+'-'+cup.seasonYear+'-r'+(roundIndex+1)+'-'+(i/2+1);
  target.schedule[cup.id].push({id,leagueId:home.leagueId,competitionId:cup.id,competitionType:'domestic-cup',roundIndex,roundName:nationalCupRoundName(valid.length,roundIndex),homeId,awayId,date,kickoff:(cup.countryCode==='GER'||cup.countryCode==='ITA')?'20:45':'19:45',played:false,homeGoals:null,awayGoals:null,winnerId:null,penalties:null});matchIds.push(id);
 }
 cup.rounds.push({index:roundIndex,name:nationalCupRoundName(valid.length,roundIndex),date,entrants:valid.slice(),byeIds:byes,matchIds,completed:false});cup.roundIndex=roundIndex;return true;
}
function ensureNationalCupState(target){
 if(!target||!target.schedule)return false;
 if(!Array.isArray(target.trophyCabinet))target.trophyCabinet=[];
 const year=Number(target.seasonYear)||2026,hasCurrentSeason=Array.isArray(target.cups)&&Number(target.competitionSeason)===year;
 const hasPlayedNationalCup=NATIONAL_CUP_CATALOG.some(function(definition){
  return (target.schedule[definition.id]||[]).some(function(match){return match&&match.played;});
 });
 if(hasCurrentSeason&&Number(target.cupScheduleVersion||0)<2&&!hasPlayedNationalCup&&!target.cups.some(function(cup){return cup&&cup.championId;})){
  target.cups=[];target.competitionSeason=0;
  NATIONAL_CUP_CATALOG.forEach(function(definition){target.schedule[definition.id]=[];});
 }
 if(!Array.isArray(target.cups)||Number(target.competitionSeason)!==year){
  target.cups=[];
  NATIONAL_CUP_CATALOG.forEach(function(definition){
   const teamIds=W.clubs.filter(c=>c.countryCode===definition.countryCode).map(c=>c.id);
   const cup={id:definition.id,name:definition.name,countryCode:definition.countryCode,country:definition.country,trophy:definition.trophy,trophyDesign:definition.design,seasonYear:year,teams:teamIds,rounds:[],roundIndex:0,championId:null,championshipAwarded:false};
   target.cups.push(cup);target.schedule[cup.id]=[];
   const current=String(target.date||String(year)+'-07-01'),minimum=current>String(year)+'-07-01'?addDays(current,7):String(year)+'-07-01';
   makeNationalCupRound(target,cup,teamIds,0,nationalCupRoundDate(cup,0,minimum));
  });
  target.competitionSeason=year;
 }
 target.cups.forEach(c=>{if(!Array.isArray(c.rounds))c.rounds=[];if(!Array.isArray(c.teams))c.teams=[];if(!Array.isArray(target.schedule[c.id]))target.schedule[c.id]=[];});
 target.cupScheduleVersion=2;
 return true;
}
function leagueBrandName(id){const b=LEAGUE_BRANDING[id];return b?b.name:(W.leagues.find(l=>l.id===id)||{}).name||'Национальный чемпионат'}
function cupForFixture(match){return match&&match.competitionId?([...(state.cups||[]),...(state.continentalCups||[])]).find(c=>c.id===match.competitionId)||null:null}
function fixtureCompetitionName(match){const cup=cupForFixture(match);return cup?cup.name:leagueBrandName(match&&match.leagueId)}
function finalizeNationalCupFixture(match){
 if(!match||!match.played||match.competitionType!=='domestic-cup'||match.winnerId)return false;
 if(Number(match.homeGoals)>Number(match.awayGoals))match.winnerId=match.homeId;
 else if(Number(match.awayGoals)>Number(match.homeGoals))match.winnerId=match.awayId;
 else{const hw=hash(match.id+':penalties')%2===0;match.winnerId=hw?match.homeId:match.awayId;match.decidedBy='penalties';match.penalties=hw?{home:5,away:4}:{home:4,away:5}}
 return true;
}
function awardTrophy(record){
 if(!record||!record.clubId)return false;if(!Array.isArray(state.trophyCabinet))state.trophyCabinet=[];
 if(state.trophyCabinet.some(x=>x.competitionId===record.competitionId&&x.season===record.season))return false;
 state.trophyCabinet.unshift({competitionId:String(record.competitionId),competitionName:String(record.competitionName),season:String(record.season),clubId:String(record.clubId),clubName:clubById.get(record.clubId)?.name||String(record.clubId),trophy:String(record.trophy||'TacticForge Trophy'),date:String(record.date||state.date)});
 state.trophyCabinet=state.trophyCabinet.slice(0,100);return true;
}
function advanceNationalCupProgression(){
 if(!Array.isArray(state.cups))return;
 state.cups.forEach(cup=>{
  if(cup.championId)return;const round=cup.rounds[cup.roundIndex];if(!round||round.completed)return;
  const matches=(state.schedule[cup.id]||[]).filter(m=>round.matchIds.includes(m.id));matches.forEach(finalizeNationalCupFixture);
  if(matches.some(m=>!m.played||!m.winnerId))return;round.completed=true;
  const winners=round.byeIds.concat(matches.map(m=>m.winnerId)).filter(Boolean);
  if(winners.length===1){cup.championId=winners[0];if(!cup.championshipAwarded){const club=clubById.get(cup.championId);
   awardTrophy({competitionId:cup.id,competitionName:cup.name,season:String(cup.seasonYear)+'/'+String(cup.seasonYear+1).slice(-2),clubId:cup.championId,trophy:cup.trophy,date:state.date});
   cup.championshipAwarded=true;if(typeof worldNewsAdd==='function')worldNewsAdd({id:'cup-winner-'+cup.id+'-'+cup.seasonYear,date:state.date,type:'season',category:'КУБОК',title:cup.name+': '+(club?club.name:'Победитель')+' — обладатель трофея',summary:(club?club.name:'Клуб')+' выиграл национальный кубок. Трофей внесён в историю карьеры.'})}
  }else if(winners.length>=2){const nextRound=cup.roundIndex+1,minimum=addDays(round.date,14);makeNationalCupRound(state,cup,winners,nextRound,nationalCupRoundDate(cup,nextRound,minimum));}
 });
}

function buildContinentalPreviousRankings(target){
 const result={};
 W.leagues.forEach(league=>{
  const table=target.standings&&target.standings[league.id]||{};
  result[league.id]=Object.keys(table).sort((a,b)=>{
   const x=table[a]||{},y=table[b]||{},cx=clubById.get(a)||{},cy=clubById.get(b)||{};
   return Number(y.pts||0)-Number(x.pts||0)||(Number(y.gf||0)-Number(y.ga||0))-(Number(x.gf||0)-Number(x.ga||0))||Number(y.gf||0)-Number(x.gf||0)||Number(cy.reputation||0)-Number(cx.reputation||0)||a.localeCompare(b);
  });
 });
 return result;
}
function continentalLeagueOrder(target,leagueId,seedSalt){
 const clubs=(target.clubs||W.clubs).filter(c=>c.leagueId===leagueId);
 const ids=new Set(clubs.map(c=>c.id)),previous=target.continentalPreviousRankings&&target.continentalPreviousRankings[leagueId];
 if(Array.isArray(previous)&&previous.length){const ordered=previous.filter(id=>ids.has(id));clubs.forEach(c=>{if(!ordered.includes(c.id))ordered.push(c.id)});return ordered;}
 const table=target.standings&&target.standings[leagueId]||{},hasResults=Object.values(table).some(row=>Number(row&&row.played)>0);
 return clubs.sort((a,b)=>{
  if(hasResults){const x=table[a.id]||{},y=table[b.id]||{};return Number(y.pts||0)-Number(x.pts||0)||(Number(y.gf||0)-Number(y.ga||0))-(Number(x.gf||0)-Number(x.ga||0))||Number(y.gf||0)-Number(x.gf||0)||Number(b.reputation||0)-Number(a.reputation||0)||a.id.localeCompare(b.id);}
  return Number(b.reputation||0)-Number(a.reputation||0)||Number(b.strength||0)-Number(a.strength||0)||hash(String(seedSalt||'continental')+':'+a.id)-hash(String(seedSalt||'continental')+':'+b.id)||a.id.localeCompare(b.id);
 }).map(c=>c.id);
}
function continentalCupEntrants(target,definition){
 if(Number(target&&target.seasonYear)===2026){const seeded=CONTINENTAL_SEEDS_2026[definition.id];if(Array.isArray(seeded)&&seeded.length===16&&seeded.every(id=>clubById.has(id)))return seeded.slice();}
 const englishTop=W.leagues.find(l=>l.countryCode==='ENG'&&Number(l.tier)===1);
 const englishSecond=W.leagues.find(l=>l.countryCode==='ENG'&&Number(l.tier)===2);
 const otherTop=W.leagues.filter(l=>l.countryCode!=='ENG'&&Number(l.tier)===1).sort((a,b)=>a.countryCode.localeCompare(b.countryCode));
 const pick=(league,start,count)=>league?continentalLeagueOrder(target,league.id,definition.id).slice(start,start+count):[];
 let ids=[];
 if(definition.id==='continental-high'){ids=pick(englishTop,0,4);otherTop.forEach(l=>ids.push(...pick(l,0,3)));}
 else if(definition.id==='continental-league'){ids=pick(englishTop,4,4);otherTop.forEach(l=>ids.push(...pick(l,3,3)));}
 else{ids=pick(englishSecond,0,4);otherTop.forEach(l=>ids.push(...pick(l,6,3)));}
 const unique=Array.from(new Set(ids)).filter(id=>clubById.has(id));
 if(unique.length<16){const used=new Set(unique);const fallback=(target.clubs||W.clubs).filter(c=>!used.has(c.id)).sort((a,b)=>Number(b.reputation||0)-Number(a.reputation||0)||Number(b.strength||0)-Number(a.strength||0)||a.id.localeCompare(b.id));fallback.slice(0,16-unique.length).forEach(c=>unique.push(c.id));}
 return unique.slice(0,16);
}
function buildContinentalGroups(cup){
 const groups=['A','B','C','D'].map(id=>({id,name:'Группа '+id,teams:[],qualified:[]})),buckets={};
 cup.teams.forEach(id=>{const club=clubById.get(id);if(!club)return;const code=club.countryCode||'UNK';if(!buckets[code])buckets[code]=[];buckets[code].push(id);});
 Object.keys(buckets).sort((a,b)=>a.localeCompare(b)).forEach(code=>{
  buckets[code].sort((a,b)=>hash(cup.id+':'+cup.seasonYear+':'+code+':'+a)-hash(cup.id+':'+cup.seasonYear+':'+code+':'+b));
  buckets[code].forEach(id=>{const available=groups.filter(group=>group.teams.length<4&&!group.teams.some(existing=>(clubById.get(existing)||{}).countryCode===code));available.sort((a,b)=>a.teams.length-b.teams.length||hash(cup.id+':'+a.id)-hash(cup.id+':'+b.id));if(available[0])available[0].teams.push(id);});
 });
 return groups;
}
function continentalWeekdayDate(year,monthDay,weekday){
 const parts=monthDay.split('-').map(Number);
 let date=String(year)+'-'+String(parts[0]).padStart(2,'0')+'-'+String(parts[1]).padStart(2,'0'),guard=0;
 while(new Date(date+'T12:00:00Z').getUTCDay()!==weekday&&guard++<7)date=addDays(date,1);
 return date;
}
function continentalNextWeekday(date,weekday){
 let value=String(date),guard=0;
 while(new Date(value+'T12:00:00Z').getUTCDay()!==weekday&&guard++<7)value=addDays(value,1);
 return value;
}
function nextContinentalCupDate(target,teamIds,requestedDate){
 let date=String(requestedDate||target.date||'2026-07-01'),matches=Object.values(target.schedule||{}).flat(),guard=0;
 const dayDistance=function(a,b){return Math.abs(Math.round((new Date(a+'T12:00:00Z').getTime()-new Date(b+'T12:00:00Z').getTime())/86400000));};
 while(guard<60&&matches.some(match=>match&&teamIds.some(id=>id===match.homeId||id===match.awayId)&&dayDistance(match.date,date)<3)){
  date=addDays(date,1);guard++;
 }
 return date;
}
function continentalGroupMatchdayDates(cup,current){
 const year=Number(cup.seasonYear)||2026,weekday=Number(cup.level)===1?2:4;
 const slots=Number(cup.level)===1?
  [['09','08'],['10','13'],['10','20'],['11','03'],['11','24'],['12','08']]:
  Number(cup.level)===2?
  [['09','17'],['10','15'],['10','22'],['11','05'],['11','26'],['12','10']]:
  [['10','15'],['10','22'],['11','05'],['11','26'],['12','10'],['12','17']];
 if(String(current)<=year+'-08-01')return slots.map(slot=>continentalWeekdayDate(year,slot.join('-'),weekday));
 let next=continentalNextWeekday(addDays(String(current),7),weekday);
 const dates=[];
 for(let index=0;index<6;index++){dates.push(next);next=continentalNextWeekday(addDays(next,14),weekday);}
 return dates;
}
function makeContinentalGroupStage(target,cup,cupIndex){
 cup.groups=buildContinentalGroups(cup);cup.groupMatchdays=[];
 const current=String(target.date||String(cup.seasonYear)+'-07-01'),groupDates=continentalGroupMatchdayDates(cup,current);
 const pairings=[
  [[0,3],[1,2]],[[0,2],[3,1]],[[0,1],[2,3]],
  [[3,0],[2,1]],[[2,0],[1,3]],[[1,0],[3,2]]
 ];
 for(let matchdayIndex=0;matchdayIndex<6;matchdayIndex++){
  const desired=groupDates[matchdayIndex],date=nextContinentalCupDate(target,cup.teams,desired),matchIds=[];
  cup.groups.forEach(group=>{const teams=group.teams;pairings[matchdayIndex].forEach((pair,pairIndex)=>{
   const homeId=teams[pair[0]],awayId=teams[pair[1]],home=clubById.get(homeId);if(!home||!clubById.has(awayId))return;
   const id=cup.id+'-'+cup.seasonYear+'-g'+group.id+'-m'+(matchdayIndex+1)+'-'+(pairIndex+1);
   target.schedule[cup.id].push({id,leagueId:home.leagueId,competitionId:cup.id,competitionType:'continental-cup',stage:'group',groupId:group.id,matchdayIndex,roundName:'Групповой этап · Тур '+(matchdayIndex+1),homeId,awayId,date,kickoff:'20:00',played:false,homeGoals:null,awayGoals:null,winnerId:null});matchIds.push(id);
  });});
  cup.groupMatchdays.push({index:matchdayIndex,name:'Тур '+(matchdayIndex+1),date,matchIds,completed:false});
 }
}
function continentalGroupTable(target,cup,group){
 const rows=group.teams.map(clubId=>({clubId,played:0,w:0,d:0,l:0,gf:0,ga:0,gd:0,pts:0})),byId=new Map(rows.map(row=>[row.clubId,row]));
 (target.schedule[cup.id]||[]).filter(match=>match.stage==='group'&&match.groupId===group.id&&match.played).forEach(match=>{
  const home=byId.get(match.homeId),away=byId.get(match.awayId);if(!home||!away)return;
  const hg=Number(match.homeGoals)||0,ag=Number(match.awayGoals)||0;home.played++;away.played++;home.gf+=hg;home.ga+=ag;away.gf+=ag;away.ga+=hg;
  if(hg>ag){home.w++;home.pts+=3;away.l++;}else if(hg<ag){away.w++;away.pts+=3;home.l++;}else{home.d++;away.d++;home.pts++;away.pts++;}
 });
 rows.forEach(row=>row.gd=row.gf-row.ga);
 return rows.sort((a,b)=>b.pts-a.pts||b.gd-a.gd||b.gf-a.gf||hash(cup.id+':'+a.clubId)-hash(cup.id+':'+b.clubId));
}
function continentalKnockoutDate(cup,roundIndex,target){
 const year=Number(cup.seasonYear)||2026,plans={
  'continental-high':['04-06','04-27','06-05'],
  'continental-league':['04-08','04-29','05-26'],
  'continental-challengers':['04-08','04-29','06-02']
 },raw=(plans[cup.id]||plans['continental-high'])[Math.min(roundIndex,2)].split('-').map(Number);
 let date=String(year+1)+'-'+String(raw[0]).padStart(2,'0')+'-'+String(raw[1]).padStart(2,'0');
 const minimum=addDays(String(target&&target.date||cup.groupMatchdays&&cup.groupMatchdays[cup.groupMatchdays.length-1]&&cup.groupMatchdays[cup.groupMatchdays.length-1].date||year+'-12-01'),7);
 if(date<minimum){
  date=minimum;const weekday=Number(cup.level)===1?2:4;let guard=0;
  while(new Date(date+'T12:00:00Z').getUTCDay()!==weekday&&guard++<7)date=addDays(date,1);
 }
 return date;
}
function continentalRoundName(index){return index===0?'Четвертьфинал':index===1?'Полуфинал':'Финал'}
function makeContinentalCupRound(target,cup,pairs,roundIndex,requestedDate){
 const validPairs=(pairs||[]).filter(pair=>Array.isArray(pair)&&pair.length===2&&clubById.has(pair[0])&&clubById.has(pair[1]));if(!validPairs.length)return false;
 const teamIds=validPairs.flat(),date=nextContinentalCupDate(target,teamIds,requestedDate),matchIds=[];
 validPairs.forEach((pair,index)=>{
  const homeId=pair[0],awayId=pair[1],home=clubById.get(homeId),id=cup.id+'-'+cup.seasonYear+'-k'+(roundIndex+1)+'-'+(index+1);
  target.schedule[cup.id].push({id,leagueId:home.leagueId,competitionId:cup.id,competitionType:'continental-cup',stage:'knockout',roundIndex,roundName:continentalRoundName(roundIndex),homeId,awayId,date,kickoff:'20:00',played:false,homeGoals:null,awayGoals:null,winnerId:null,penalties:null});matchIds.push(id);
 });
 cup.rounds.push({index:roundIndex,name:continentalRoundName(roundIndex),date,entrants:teamIds.slice(),matchIds,completed:false});cup.roundIndex=roundIndex;return true;
}
function ensureContinentalCupState(target){
 if(!target||!target.schedule)return false;if(!Array.isArray(target.trophyCabinet))target.trophyCabinet=[];
 const year=Number(target.seasonYear)||2026,hasCurrentSeason=Array.isArray(target.continentalCups)&&Number(target.continentalCompetitionSeason)===year;
 const hasPlayedContinentalMatch=CONTINENTAL_CUP_CATALOG.some(function(definition){return (target.schedule[definition.id]||[]).some(function(match){return match&&match.played;});});
 if(hasCurrentSeason&&((year===2026&&Number(target.continentalSeedVersion||0)<CONTINENTAL_SEED_VERSION)||Number(target.continentalScheduleVersion||0)<3)&&!hasPlayedContinentalMatch){target.continentalCups=[];target.continentalCompetitionSeason=0;CONTINENTAL_CUP_CATALOG.forEach(function(definition){target.schedule[definition.id]=[];});}
 if(!Array.isArray(target.continentalCups)||Number(target.continentalCompetitionSeason)!==Number(target.seasonYear)){
  target.continentalCups=[];const year=Number(target.seasonYear)||2026,seasonEnd=String(year+1)+'-06-30',current=String(target.date||String(year)+'-07-01');
  const remaining=Math.floor((new Date(seasonEnd+'T12:00:00Z').getTime()-new Date(current+'T12:00:00Z').getTime())/86400000);
  if(current>String(year)+'-07-01'&&remaining<160){target.continentalCompetitionSeason=year;return true;}
  CONTINENTAL_CUP_CATALOG.forEach((definition,index)=>{
   const teams=continentalCupEntrants(target,definition),cup={id:definition.id,name:definition.name,level:definition.level,continent:'Европа',trophy:definition.trophy,trophyDesign:definition.design,seasonYear:year,teams,groups:[],groupMatchdays:[],rounds:[],roundIndex:0,stage:'groups',championId:null,championshipAwarded:false};
   target.continentalCups.push(cup);target.schedule[cup.id]=[];makeContinentalGroupStage(target,cup,index);
  });target.continentalCompetitionSeason=year;target.continentalSeedVersion=CONTINENTAL_SEED_VERSION;target.continentalScheduleVersion=3;
 }
 if(Number(target.continentalSeedVersion||0)<CONTINENTAL_SEED_VERSION)target.continentalSeedVersion=CONTINENTAL_SEED_VERSION;target.continentalScheduleVersion=3;
 target.continentalCups.forEach(cup=>{if(!Array.isArray(cup.groups))cup.groups=[];if(!Array.isArray(cup.groupMatchdays))cup.groupMatchdays=[];if(!Array.isArray(cup.rounds))cup.rounds=[];if(!Array.isArray(target.schedule[cup.id]))target.schedule[cup.id]=[];});
 return true;
}
function finalizeContinentalCupFixture(match){
 if(!match||!match.played||match.competitionType!=='continental-cup'||match.stage!=='knockout'||match.winnerId)return false;
 if(Number(match.homeGoals)>Number(match.awayGoals))match.winnerId=match.homeId;
 else if(Number(match.awayGoals)>Number(match.homeGoals))match.winnerId=match.awayId;
 else{const hw=hash(match.id+':continental-penalties')%2===0;match.winnerId=hw?match.homeId:match.awayId;match.decidedBy='penalties';match.penalties=hw?{home:5,away:4}:{home:4,away:5};}
 return true;
}
function advanceContinentalCupProgression(target){
 target=target||state;if(!Array.isArray(target.continentalCups))return;
 target.continentalCups.forEach(cup=>{
  if(cup.championId)return;
  if(cup.stage==='groups'){
   cup.groupMatchdays.forEach(matchday=>{if(matchday.completed)return;const matches=(target.schedule[cup.id]||[]).filter(match=>matchday.matchIds.includes(match.id));if(matches.length&&matches.every(match=>match.played))matchday.completed=true;});
   if(!cup.groupMatchdays.length||!cup.groupMatchdays.every(matchday=>matchday.completed))return;
   const qualifiedGroups=cup.groups.map(group=>{group.table=continentalGroupTable(target,cup,group);group.qualified=group.table.slice(0,2).map(row=>row.clubId);return group.qualified;});
   if(qualifiedGroups.some(group=>group.length!==2))return;
   const pairs=[[qualifiedGroups[0][0],qualifiedGroups[1][1]],[qualifiedGroups[1][0],qualifiedGroups[0][1]],[qualifiedGroups[2][0],qualifiedGroups[3][1]],[qualifiedGroups[3][0],qualifiedGroups[2][1]]];
   cup.stage='knockout';cup.rounds=[];makeContinentalCupRound(target,cup,pairs,0,continentalKnockoutDate(cup,0,target));
  }
  if(cup.stage==='knockout'){
   const round=cup.rounds[cup.roundIndex];if(!round||round.completed)return;
   const matches=(target.schedule[cup.id]||[]).filter(match=>round.matchIds.includes(match.id));matches.forEach(finalizeContinentalCupFixture);
   if(!matches.length||matches.some(match=>!match.played||!match.winnerId))return;
   round.completed=true;const winners=matches.map(match=>match.winnerId).filter(Boolean);
   if(winners.length===1){
    cup.championId=winners[0];cup.stage='finished';
    if(!cup.championshipAwarded){
     const club=clubById.get(cup.championId);awardTrophy({competitionId:cup.id,competitionName:cup.name,season:String(cup.seasonYear)+'/'+String(cup.seasonYear+1).slice(-2),clubId:cup.championId,trophy:cup.trophy,date:target.date});cup.championshipAwarded=true;
     if(typeof worldNewsAdd==='function')worldNewsAdd({id:'continental-winner-'+cup.id+'-'+cup.seasonYear,date:target.date,type:'season',category:'КОНТИНЕНТАЛЬНЫЙ ТУРНИР',title:cup.name+': '+(club?club.name:'Победитель')+' — обладатель трофея',summary:(club?club.name:'Клуб')+' выиграл континентальный турнир TacticForge.'});
    }
   }else if(winners.length>=2){
    let pairs=[];
    if(round.index===0&&winners.length===4){
     // Preserve the quarter-final bracket: QF1 vs QF3, QF2 vs QF4.
     pairs=[[winners[0],winners[2]],[winners[1],winners[3]]];
    }else if(round.index===1&&winners.length===2){
     pairs=[[winners[0],winners[1]]];
    }else{
     const ordered=winners.slice().sort((a,b)=>hash(cup.id+':'+cup.seasonYear+':'+round.index+':'+a)-hash(cup.id+':'+cup.seasonYear+':'+round.index+':'+b));
     for(let i=0;i<ordered.length;i+=2)if(ordered[i+1])pairs.push([ordered[i],ordered[i+1]]);
    }
    makeContinentalCupRound(target,cup,pairs,round.index+1,continentalKnockoutDate(cup,round.index+1,target));
   }
  }
 });
}

function archiveSeasonTrophies(){
 const season=String(state.seasonYear)+'/'+String(state.seasonYear+1).slice(-2);
 W.leagues.forEach(league=>{const matches=state.schedule[league.id]||[];if(!matches.length||!matches.every(m=>m.played))return;const winner=sortedTable(league.id)[0],brand=LEAGUE_BRANDING[league.id]||{};if(winner)awardTrophy({competitionId:'league-'+league.id,competitionName:leagueBrandName(league.id),season,clubId:winner.clubId,trophy:brand.trophy||('TacticForge '+leagueBrandName(league.id)+' Trophy'),date:state.date})});
 (state.cups||[]).forEach(cup=>{if(cup.championId&&!cup.championshipAwarded){awardTrophy({competitionId:cup.id,competitionName:cup.name,season,clubId:cup.championId,trophy:cup.trophy,date:state.date});cup.championshipAwarded=true}});
 (state.continentalCups||[]).forEach(cup=>{if(cup.championId&&!cup.championshipAwarded){awardTrophy({competitionId:cup.id,competitionName:cup.name,season,clubId:cup.championId,trophy:cup.trophy,date:state.date});cup.championshipAwarded=true}});
}
function renderCompetitions(){
 $('competitionSeasonLabel').textContent=seasonLabel();
 ensureNationalCupState(state);const grid=$('competitionGrid'),cabinet=$('trophyCabinet');if(!grid||!cabinet)return;
 grid.innerHTML=state.cups.map(cup=>{
  const round=cup.rounds[cup.roundIndex],matches=state.schedule[cup.id]||[],played=matches.filter(m=>m.played).length;
  const next=matches.filter(m=>!m.played).sort((a,b)=>a.date.localeCompare(b.date))[0],winner=cup.championId?clubById.get(cup.championId):null;
  const path=(round&&round.matchIds||[]).map(id=>matches.find(m=>m.id===id)).filter(Boolean),managed=path.find(m=>m.homeId===state.managedClubId||m.awayId===state.managedClubId);
  return '<article class="tf-competition-card"><div class="tf-competition-card-top"><span class="tf-competition-symbol">✦</span><span class="tf-competition-country">'+esc(cup.country)+'</span></div><h3>'+esc(cup.name)+'</h3>'+renderCompetitionStatisticsPanel(cup.id)+'<div class="tf-competition-trophy">'+esc(cup.trophy)+'</div><div class="tf-competition-stage">'+(winner?'Завершён · победитель':(round?esc(round.name):'Подготовка'))+'</div><div class="tf-competition-winner">'+(winner?esc(winner.name):'Победитель ещё не определён')+'</div><div class="tf-competition-progress"><i style="--progress:'+Math.min(100,Math.round(played/Math.max(1,matches.length)*100))+'%"></i></div><small>'+played+' матчей сыграно · '+matches.length+' в расписании</small>'+(managed?'<small class="tf-competition-managed">Матч вашего клуба: '+esc(fmtDate(managed.date))+'</small>':next?'<small>Следующая встреча: '+esc(fmtDate(next.date))+'</small>':'<small>Ожидание следующего раунда</small>')+'<div class="tf-competition-design">'+esc(cup.trophyDesign)+'</div>'+'</article>';
 }).join('');
 const honours=(state.trophyCabinet||[]).slice(0,12);
 cabinet.innerHTML=honours.length?honours.map(x=>'<article class="tf-honour-item"><span class="tf-honour-mark">✦</span><div><strong>'+esc(x.competitionName)+'</strong><small>'+esc(x.clubName)+' · '+esc(x.season)+'</small></div><b>'+esc(x.trophy)+'</b></article>').join(''):'<div class="tf-competition-empty">Трофеи появятся здесь после завершения национальных чемпионатов и кубков.</div>';
}


function renderContinentalCompetitions(){
 $('continentalCompetitionSeasonLabel').textContent=seasonLabel();ensureContinentalCupState(state);
 const grid=$('continentalCompetitionGrid'),cabinet=$('continentalTrophyCabinet');if(!grid||!cabinet)return;
 grid.innerHTML=state.continentalCups.map(cup=>{
  const matches=state.schedule[cup.id]||[],played=matches.filter(match=>match.played).length,total=matches.length;
  const progress=Math.min(100,Math.round(played/Math.max(1,total)*100));
  const stage=cup.stage==='finished'?'Завершён · победитель':cup.stage==='knockout'?(cup.rounds[cup.roundIndex]?cup.rounds[cup.roundIndex].name:'Плей-офф'):'Групповой этап';
  const winner=cup.championId?clubById.get(cup.championId):null;
  const groups=(cup.groups||[]).map(group=>{
   const rows=continentalGroupTable(state,cup,group);
   return '<section class="tf-continental-group"><h4>'+esc(group.name)+'</h4><table><thead><tr><th>#</th><th>Клуб</th><th>И</th><th>РМ</th><th>О</th></tr></thead><tbody>'+rows.map((row,index)=>{
    const club=clubById.get(row.clubId),name=club?(club.shortName||club.name):row.clubId;
    return '<tr><td>'+(index+1)+'</td><td>'+esc(name)+'</td><td>'+row.played+'</td><td>'+(row.gd>0?'+'+row.gd:row.gd)+'</td><td><b>'+row.pts+'</b></td></tr>';
   }).join('')+'</tbody></table></section>';
  }).join('');
  const pending=matches.filter(match=>!match.played).sort((a,b)=>{
   const am=a.homeId===state.managedClubId||a.awayId===state.managedClubId,bm=b.homeId===state.managedClubId||b.awayId===state.managedClubId;
   return Number(bm)-Number(am)||a.date.localeCompare(b.date);
  });
  const fixtures=(pending.length?pending:matches.filter(match=>match.played).sort((a,b)=>b.date.localeCompare(a.date))).slice(0,4);
  const fixtureRows=fixtures.map(match=>{
   const home=clubById.get(match.homeId),away=clubById.get(match.awayId),homeName=home?(home.shortName||home.name):match.homeId,awayName=away?(away.shortName||away.name):match.awayId;
   const label=match.stage==='group'?'Группа '+match.groupId+' · '+match.roundName:match.roundName;
   return '<div class="tf-continental-fixture"><span>'+esc(fmtDate(match.date))+'</span><b>'+esc(homeName)+' — '+esc(awayName)+'</b><strong>'+(match.played?match.homeGoals+':'+match.awayGoals:'—')+'</strong><small>'+esc(label)+'</small></div>';
  }).join('');
  const qualified=(cup.groups||[]).filter(group=>Array.isArray(group.qualified)&&group.qualified.length===2).length;
  return '<article class="tf-continental-card"><div class="tf-continental-card-top"><span class="tf-competition-symbol">✦</span><span class="tf-competition-country">'+esc(cup.continent||'Континентальный турнир')+' · Уровень '+cup.level+'</span></div><h3>'+esc(cup.name)+'</h3>'+renderCompetitionStatisticsPanel(cup.id)+'<div class="tf-competition-trophy">'+esc(cup.trophy)+'</div><div class="tf-competition-stage">'+esc(stage)+'</div><div class="tf-competition-winner">'+(winner?esc(winner.name):'Победитель ещё не определён')+'</div><div class="tf-competition-progress"><i style="--progress:'+progress+'%"></i></div><small>'+played+' / '+total+' матчей сыграно · '+(cup.stage==='groups'?'4 группы':qualified+'/4 групп завершено')+'</small><div class="tf-continental-groups">'+groups+'</div><div class="tf-continental-fixtures">'+(fixtureRows||'<div class="tf-competition-empty">Расписание плей-офф будет опубликовано после группового этапа.</div>')+'</div><div class="tf-competition-design">'+esc(cup.trophyDesign)+'</div>'+'</article>';
 }).join('');
 const honours=(state.trophyCabinet||[]).filter(item=>String(item.competitionId||'').indexOf('continental-')===0).slice(0,12);
 cabinet.innerHTML=honours.length?honours.map(item=>'<article class="tf-honour-item"><span class="tf-honour-mark">✦</span><div><strong>'+esc(item.competitionName)+'</strong><small>'+esc(item.clubName)+' · '+esc(item.season)+'</small></div><b>'+esc(item.trophy)+'</b></article>').join(''):'<div class="tf-competition-empty">История континентальных трофеев появится после первых финалов.</div>';
}

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function modal(html){$('modalContent').innerHTML=html;$('modal').classList.add('open')}
function tfActivePageName(){
 const active=document.querySelector('.page.active');
 const id=active?String(active.id||''):'';
 return id.indexOf('page-')===0?id.slice(5):'home';
}
function tfSyncBackButton(){
 const button=$('tfBackButton');
 if(!button)return;
 const isHome=tfActivePageName()==='home';
 button.hidden=isHome;
 button.setAttribute('aria-hidden',isHome?'true':'false');
}
function tfHandleBackNavigation(){
 const current=tfActivePageName();
 if(current==='home')return false;
 const navState=window.history&&window.history.state;
 if(navState&&navState.tfAppNavigation===true&&window.history.length>1&&typeof window.history.back==='function'){
  window.history.back();
  return true;
 }
 showPage('home',{fromHistory:true});
 return true;
}
function tfInitBackNavigation(){
 if(window.history&&typeof window.history.replaceState==='function'){
  const currentState=window.history.state;
  if(!currentState||currentState.tfAppNavigation!==true||!currentState.tfPage){
   window.history.replaceState({tfAppNavigation:true,tfPage:tfActivePageName()},'',window.location.href);
  }
 }
 const button=$('tfBackButton');
 if(button)button.addEventListener('click',function(event){
  if(event&&typeof event.preventDefault==='function')event.preventDefault();
  tfHandleBackNavigation();
 });
 window.addEventListener('popstate',function(event){
  const entry=event&&event.state;
  let nextPage=entry&&entry.tfAppNavigation===true?String(entry.tfPage||'home'):'home';
  if(!$('page-'+nextPage))nextPage='home';
  showPage(nextPage,{fromHistory:true});
 });
 tfSyncBackButton();
}
function showPage(name,options){
 options=options||{};
 name=String(name||'home');
 const currentName=tfActivePageName();
 if(currentName!==name&&!options.fromHistory&&window.history&&typeof window.history.pushState==='function'){
  try{
   window.history.pushState({tfAppNavigation:true,tfPage:name},'','#tf-page-'+encodeURIComponent(name));
  }catch(error){
   console.warn('TacticForge: page history could not be updated.',error);
  }
 }
 if(typeof window.TFClosePlayerProfile==='function')window.TFClosePlayerProfile(false);
 document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));
 document.querySelectorAll('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===name));
 window.scrollTo(0,0);
 var mainScroll=document.querySelector('.layout main');
 if(mainScroll)mainScroll.scrollTop=0;
 if(name==='clubs')renderClubs();
 if(name==='squad')renderPlayers();
 if(name==='training')renderTraining();
 if(name==='calendar'){
  if(!calendarMonthManuallyChanged&&/^\d{4}-\d{2}-\d{2}$/.test(String(state.date||'')))calendarMonth=String(state.date).slice(0,7);
  renderCalendar();
 }
 if(name==='table')renderTable();
 if(name==='transfers')renderTransfers();
 if(name==='finance')renderFinance();
 if(name==='academy'&&window.TFAcademy)window.TFAcademy.render();
 if(name==='staff'&&window.TFStaff)window.TFStaff.render();
 if(name==='save')save();
 if(name==='awards'&&window.TFAwards)window.TFAwards.render();
 tfSyncBackButton();
 return true;
}
window.TFHandleBackNavigation=tfHandleBackNavigation;

function initSelects(){for(const l of W.leagues){let opt=document.createElement('option');opt.value=l.id;opt.textContent=l.name+' · '+l.country;$('leagueFilter').append(opt.cloneNode(true));$('tableLeague').append(opt.cloneNode(true));}let european=document.createElement('option');european.value='uefa-pool';european.textContent='Континентальные участники';$('leagueFilter').append(european);$('tableLeague').value='eng-pl'}
function renderHome(){
  const club=myClub();
  $('topDate').textContent=fmtDate(state.date);
  $('topSeason').textContent=seasonLabel();
  const fixture=getNextManagedFixture(state.date);
  const isMatchDay=!!fixture&&fixture.date===state.date;
  const matchButton=$('nextEvent');
  if(matchButton){
    matchButton.hidden=!fixture;
    matchButton.disabled=!fixture;
    matchButton.textContent=isMatchDay?'Открыть матч':'Перейти к матчу';
    matchButton.title=isMatchDay?'Открыть предматчевый центр':'Перейти к дате ближайшего матча';
    matchButton.setAttribute('aria-label',isMatchDay?'Открыть предматчевый центр':
      'Перейти к ближайшему матчу · '+(fixture?fmtDate(fixture.date):'нет запланированных матчей'));
    matchButton.dataset.matchDate=fixture?fixture.date:'';
  }
  const details=$('tfNextMatchContent');
  if(details){
    if(!fixture){
      details.innerHTML='<div class="tf-next-match-empty">В календаре пока нет предстоящих матчей.</div>';
    }else{
      const home=clubById.get(fixture.homeId);
      const away=clubById.get(fixture.awayId);
      const league=W.leagues.find(function(item){return item.id===fixture.leagueId});
      const competitionLabel=fixtureCompetitionName(fixture);
      const daysUntil=Math.max(0,Math.round(
        (Date.parse(fixture.date+'T12:00:00Z')-Date.parse(state.date+'T12:00:00Z'))/DAY
      ));
      const countdown=daysUntil===0?'Сегодня':daysUntil===1?'Завтра':'Через '+daysUntil+' дн.';
      const initials=function(team){
        return String(team.shortName||team.name.split(/\\s+/).map(function(part){return part.charAt(0)}).slice(0,3).join(' '));
      };
      const venue=home&&home.stadium?home.stadium:'Стадион не указан';
      const location=home?[home.city,home.country].filter(Boolean).join(' · '):'';
      details.innerHTML=
        '<div class="tf-next-match-meta">'+
          '<span class="tf-match-date">'+esc(fmtDate(fixture.date))+'</span>'+
          '<span class="tf-match-competition">'+esc(competitionLabel||leagueBrandName(fixture.leagueId)||(club.league||'Чемпионат'))+'</span>'+
          '<span class="tf-match-countdown">'+esc(countdown)+'</span>'+
        '</div>'+
        '<div class="tf-fixture-teams">'+
          '<div class="tf-fixture-team is-home"><span class="tf-team-side">ХОЗЯЕВА</span>'+
            '<span class="tf-team-mark">'+esc(home?initials(home):'ДОМ')+'</span>'+
            '<strong>'+esc(home?home.name:'Домашняя команда')+'</strong></div>'+
          '<span class="tf-fixture-versus">VS</span>'+
          '<div class="tf-fixture-team is-away"><span class="tf-team-side">ГОСТИ</span>'+
            '<span class="tf-team-mark">'+esc(away?initials(away):'ГОСТ')+'</span>'+
            '<strong>'+esc(away?away.name:'Гостевая команда')+'</strong></div>'+
        '</div>'+
        '<div class="tf-next-match-venue"><span class="tf-venue-label">МЕСТО ПРОВЕДЕНИЯ</span>'+
          '<strong>'+esc(venue)+'</strong>'+(location?'<small>'+esc(location)+'</small>':'')+'</div>';
    }
  }
  renderWorldNews();
}
function renderClubs(){
 let f=$('leagueFilter').value||'all',q=$('clubSearch').value.toLowerCase(),managers=state.managers||{};
 $('clubsGrid').innerHTML=W.clubs.filter(c=>(f==='all'||c.leagueId===f)&&[c.name,c.shortName,c.city,c.stadium,c.country].join(' ').toLowerCase().includes(q)).map(c=>{
  const manager=managers[c.id];
  return '<article class="club"><strong>'+esc(c.name)+'</strong><small>'+esc(c.city)+', '+esc(c.country)+'</small><small>🏟 '+esc(c.stadium)+'</small><small>👔 Менеджер: '+esc(manager?manager.name:'—')+'</small><small>Стиль: '+esc(manager?manager.styleName:'—')+' · '+esc(manager?manager.formation:'')+'</small><span class="pill">'+esc(c.league)+'</span><span class="pill">Сила '+c.strength+'</span>'+(c.continentalOnly?'<button class="secondary" disabled style="width:100%;margin-top:8px">Только еврокубки</button>':'<button class="secondary" data-take="'+c.id+'" style="width:100%;margin-top:8px">Выбрать клуб</button>')+'</article>';
 }).join('')||'<div class="empty">Клубы не найдены.</div>';
 document.querySelectorAll('[data-take]').forEach(b=>b.onclick=()=>{state.managedClubId=b.dataset.take;save();renderAll();showPage('home')});
}
function renderPlayers(){let filter=$('playerClubFilter').value,q=$('playerSearch').value.toLowerCase(),club=state.managedClubId;let arr=state.players.filter(p=>(filter==='all'||p.clubId===club)&&[p.name,p.nationality,p.primaryPosition,p.clubName].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.ca-a.ca);$('playerCount').textContent=`Показано ${arr.length.toLocaleString('ru-RU')} из ${state.players.length.toLocaleString('ru-RU')} записей.`;$('playersGrid').innerHTML=arr.slice(0,180).map(p=>`<article class="playercard"><strong>${p.isScoutedStar?'✦ ':p.isReal?'✓ ':''}${esc(p.name)}</strong>${p.isAcademyPlayer?`<small class="good">Академия · ${esc(String(p.academyBand||'').toUpperCase())}</small>`:''}<small class="muted">${esc(p.clubName)} · ${esc(p.nationality)} · ${p.age} лет</small><div class="stats"><div class="stat"><b>${p.ca}</b><small>CA</small></div><div class="stat"><b>${p.pa}</b><small>PA</small></div><div class="stat"><b>${esc(p.primaryPosition)}</b><small>Позиция</small></div><div class="stat"><b>${(p.marketValue/1000000).toFixed(1)}м</b><small>€</small></div><div class="stat"><b>${p.freeAgent?'Свободный агент':fmtDate(p.contractUntil)}</b><small>Контракт</small></div></div>${p.isScoutedStar?'<small class="good">Скаутский профиль · открытые данные 2026/27</small>':p.isReal?`<small class="good">Проверенная запись · ${esc(p.source)}</small>`:'<small class="muted">Сгенерированный игрок мира</small>'}<button class="secondary" data-player="${p.id}" style="width:100%;margin-top:8px">Профиль</button></article>`).join('')||'<div class="empty">Футболисты не найдены.</div>';document.querySelectorAll('[data-player]').forEach(b=>b.onclick=()=>playerProfile(b.dataset.player));}
function playerProfile(id){
 let p=state.players.find(x=>x.id===id);if(!p)return;
 if(typeof window!=='undefined'&&typeof window.TFOpenPlayerProfileFromPage==='function'&&window.TFOpenPlayerProfileFromPage(id))return;
 const history=Array.isArray(p.transferHistory)?p.transferHistory.slice(-8).reverse():[];
 const historyHtml=history.length
  ?'<section class="tf-transfer-player-history"><h4>ИСТОРИЯ ТРАНСФЕРОВ · '+history.length+' записей</h4>'+
   history.map(function(item){
    return '<div><span>'+esc(item.date||'—')+' · '+esc(item.from||'—')+' → '+esc(item.to||'—')+' · '+esc(item.type||'Переход')+'</span><b>'+tfTransferMoney(item.fee||0)+'</b></div>';
   }).join('')+'</section>'
  :'';
 modal('<h3>'+(p.isScoutedStar?'✦ ':p.isReal?'✓ ':'')+esc(p.name)+'</h3>'+
  '<p>'+esc(p.clubName||'Свободный агент')+' · '+esc(p.nationality||'Страна не указана')+' · '+p.age+' лет</p>'+
  '<p>Позиции: '+(Array.isArray(p.positions)?p.positions.map(esc).join(' / '):esc(p.primaryPosition||'—'))+'</p>'+
  '<p>CA '+p.ca+' · PA '+p.pa+' · Стоимость €'+Math.round(p.marketValue||0).toLocaleString('ru-RU')+'</p>'+
  '<p>'+(p.freeAgent?'Свободный агент':p.contractUntil?'Контракт до '+fmtDate(p.contractUntil):'Контракт не указан')+'</p>'+
  '<p class="muted">'+(p.isScoutedStar?'Скаутский профиль · открытые данные 2026/27. Игровые атрибуты — позиционная скаутская оценка.':'Источник: '+esc(p.source||'Генератор игрового мира'))+'</p>'+
  historyHtml);
}
let calendarMonth=(/^\d{4}-\d{2}-\d{2}$/.test(String(state.date||''))?String(state.date).slice(0,7):'2026-07'),calendarSelectedDate='',calendarMonthManuallyChanged=false;
function calendarFilterValue(){const select=$('calendarCompetitionFilter');return select?select.value:'all';}
function calendarFilterOptions(){
 const select=$('calendarCompetitionFilter');if(!select)return;
 const value=select.value||'all',options=[['all','Все соревнования'],...W.leagues.map(league=>['league:'+league.id,league.name])];
 (state.cups||[]).forEach(cup=>options.push(['cup:'+cup.id,cup.name]));
 (state.continentalCups||[]).forEach(cup=>options.push(['cup:'+cup.id,cup.name]));
 if(select.options.length!==options.length||options.some((option,index)=>!select.options[index]||select.options[index].value!==option[0])){
  select.innerHTML=options.map(option=>'<option value="'+esc(option[0])+'">'+esc(option[1])+'</option>').join('');
 }
 select.value=options.some(option=>option[0]===value)?value:'all';
}
function calendarMatches(filter){
 return Object.values(state.schedule||{}).flat().filter(match=>{
  if(!match||!match.date)return false;
  if(filter==='all')return true;
  if(filter.startsWith('league:'))return match.leagueId===filter.slice(7)&&match.competitionType!=='domestic-cup'&&match.competitionType!=='continental-cup';
  if(filter.startsWith('cup:'))return match.competitionId===filter.slice(4);
  return false;
 });
}
function calendarSelectionForMonth(events,month,currentDate,selectedDate){
 if(selectedDate&&String(selectedDate).startsWith(month))return String(selectedDate);
 const dates=(events||[]).map(match=>String(match&&match.date||'')).filter(date=>date.startsWith(month)).sort();
 const current=String(currentDate||'');
 return dates.find(date=>!current||date>=current)||dates[0]||(current.startsWith(month)?current:month+'-01');
}
function renderCalendar(){
 calendarFilterOptions();
 const [y,m]=calendarMonth.split('-').map(Number),first=new Date(Date.UTC(y,m-1,1)),offset=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(y,m,0)).getUTCDate(),filter=calendarFilterValue();
 $('monthLabel').textContent=first.toLocaleDateString('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'});
 $('calendarHead').innerHTML=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<div class="cal-head">'+x+'</div>').join('');
 const events=calendarMatches(filter).filter(match=>String(match.date).startsWith(calendarMonth));
 calendarSelectedDate=calendarSelectionForMonth(events,calendarMonth,state.date,calendarSelectedDate);
 const byDate={};
 events.forEach(match=>{(byDate[match.date]||(byDate[match.date]=[])).push(match);});
 let cells='';
 for(let i=0;i<offset;i++)cells+='<div class="cal-cell cal-empty"></div>';
 for(let d=1;d<=days;d++){
  const date=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'),matches=byDate[date]||[],today=state.date===date;
  const leagueCount=matches.filter(match=>match.competitionType!=='domestic-cup'&&match.competitionType!=='continental-cup').length,cupCount=matches.length-leagueCount,managed=matches.some(match=>match.homeId===state.managedClubId||match.awayId===state.managedClubId);
  cells+='<button type="button" class="cal-cell cal-day '+(today?'today ':'')+(calendarSelectedDate===date?'selected ':'')+(matches.length?'has-matches':'')+'" data-date="'+date+'">'+
   '<span class="n">'+d+'</span>'+
   (matches.length?'<span class="cal-match-count">⚽ '+matches.length+' матч.</span>':'')+
   (cupCount?'<span class="cal-cup-count">🏆 '+cupCount+' куб.</span>':'')+
   (managed?'<span class="cal-my-match">★ Мой клуб</span>':'')+
   '</button>';
 }
 $('calendarGrid').innerHTML=cells;
 document.querySelectorAll('#calendarGrid [data-date]').forEach(el=>el.onclick=()=>{calendarSelectedDate=el.dataset.date;renderCalendar();renderDayEvents(calendarSelectedDate);});
 renderDayEvents(calendarSelectedDate);
}
function renderDayEvents(date){
 calendarSelectedDate=date;
 const filter=calendarFilterValue(),found=calendarMatches(filter).filter(match=>match.date===date).sort((a,b)=>String(a.kickoff||'15:00').localeCompare(String(b.kickoff||'15:00'))||String(a.competitionId||a.leagueId).localeCompare(String(b.competitionId||b.leagueId)));
 
 const fixtureRows=found.map(match=>{
  const home=clubById.get(match.homeId),away=clubById.get(match.awayId),isManaged=match.homeId===state.managedClubId||match.awayId===state.managedClubId;
  const type=match.competitionType==='continental-cup'?'Еврокубок':match.competitionType==='domestic-cup'?'Национальный кубок':'Чемпионат';
  return '<div class="tf-calendar-fixture '+(isManaged?'is-managed':'')+'">'+
   '<div class="tf-calendar-fixture-meta"><span>'+esc(type)+'</span><span>'+esc(match.kickoff||'15:00')+'</span></div>'+
   '<div class="tf-calendar-fixture-teams"><strong>'+esc(home?home.name:'Клуб')+'</strong><span>—</span><strong>'+esc(away?away.name:'Клуб')+'</strong></div>'+
   '<div class="tf-calendar-fixture-result">'+(match.played?esc(match.homeGoals+':'+match.awayGoals):'Предстоящий матч')+'</div>'+
   '<div class="tf-calendar-fixture-competition">'+esc(fixtureCompetitionName(match))+(match.roundName?' · '+esc(match.roundName):'')+'</div></div>';
 }).join('');
 $('dayEvents').innerHTML='<div class="tf-calendar-day-head"><h3>'+esc(fmtDate(date))+'</h3><span>'+found.length+' матч(ей)</span></div>'+
  (fixtureRows||'<div class="empty">На эту дату матчей по выбранному фильтру нет.</div>');
}
let tableViewMode='leagues';
function setTableView(mode){
 tableViewMode=mode==='cups'?'cups':mode==='continental'?'continental':'leagues';
 document.querySelectorAll('[data-table-view]').forEach(button=>{
  const active=button.dataset.tableView===tableViewMode;
  button.classList.toggle('active',active);
  button.setAttribute('aria-selected',active?'true':'false');
  button.tabIndex=active?0:-1;
 });
 document.querySelectorAll('[data-table-panel]').forEach(panel=>{panel.hidden=panel.dataset.tablePanel!==tableViewMode;});
 if(tableViewMode==='cups')renderCompetitions();
 else if(tableViewMode==='continental')renderContinentalCompetitions();
 else renderLeagueTable();
}
function handleTableTabKeydown(event){
 const current=event&&event.target&&event.target.closest?event.target.closest('[data-table-view]'):null;
 if(!current)return false;
 const buttons=Array.from(document.querySelectorAll('[data-table-view]'));
 const index=buttons.indexOf(current);
 if(index<0||buttons.length<2)return false;
 let nextIndex=index;
 if(event.key==='ArrowRight')nextIndex=(index+1)%buttons.length;
 else if(event.key==='ArrowLeft')nextIndex=(index-1+buttons.length)%buttons.length;
 else if(event.key==='Home')nextIndex=0;
 else if(event.key==='End')nextIndex=buttons.length-1;
 else return false;
 if(typeof event.preventDefault==='function')event.preventDefault();
 const next=buttons[nextIndex];
 setTableView(next.dataset.tableView);
 if(typeof next.focus==='function')next.focus();
 return true;
}
function renderLeagueTable(){let id=$('tableLeague').value||'eng-pl';$('tableBody').innerHTML=sortedTable(id).map((s,i)=>`<tr><td>${i+1}</td><td>${esc(clubById.get(s.clubId).name)}</td><td>${s.played}</td><td>${s.w}</td><td>${s.d}</td><td>${s.l}</td><td>${s.gf}:${s.ga}</td><td>${s.gd}</td><td><b>${s.pts}</b></td></tr>`).join('');const stats=$('leagueCompetitionStats');if(stats)stats.innerHTML=renderCompetitionStatisticsPanel(id)}
function renderTable(){setTableView(tableViewMode)}
let transferViewMode='market';
function ensureTransferState(){
  if(!Array.isArray(state.transferShortlist))state.transferShortlist=[];
  if(!Array.isArray(state.transferOffers))state.transferOffers=[];
  if(!Array.isArray(state.transferLog))state.transferLog=[];
  if(!state.transferAI||typeof state.transferAI!=='object')state.transferAI={lastProcessedDate:'',clubBudgets:{}};
  if(!state.transferAI.clubBudgets||typeof state.transferAI.clubBudgets!=='object')state.transferAI.clubBudgets={};
  if(typeof tfClubFinanceEnsureWorld==='function')tfClubFinanceEnsureWorld();
  tfTransferEnsureScouting();
}


function tfTransferEnsureScouting(){
  const current=state.scouting;
  if(current&&current.normalizedVersion===2&&Array.isArray(current.staff)&&
    Array.isArray(current.assignments)&&current.reports&&current.clubReports){
    return current;
  }
  const managedId=String(state.managedClubId||'');
  if(!state.scouting||typeof state.scouting!=='object'){
    state.scouting={version:2,staff:[
      {id:'scout-miller',name:'Jack Miller',nationality:'Англия',judgingAbility:15,judgingPotential:17,adaptability:14,style:'Молодые игроки',clubId:managedId,isAI:false},
      {id:'scout-carvalho',name:'Luis Carvalho',nationality:'Португалия',judgingAbility:18,judgingPotential:13,adaptability:16,style:'Готовые игроки',clubId:managedId,isAI:false},
      {id:'scout-berg',name:'Jonas Berg',nationality:'Швеция',judgingAbility:13,judgingPotential:19,adaptability:15,style:'Поиск талантов',clubId:managedId,isAI:false}
    ],assignments:[],reports:{},clubReports:{},lastProcessedDate:'',lastAIScheduleDate:''};
  }
  const scouting=state.scouting;
  if(!Array.isArray(scouting.staff))scouting.staff=[];
  if(!Array.isArray(scouting.assignments))scouting.assignments=[];
  if(!scouting.reports||typeof scouting.reports!=='object')scouting.reports={};
  if(!scouting.clubReports||typeof scouting.clubReports!=='object')scouting.clubReports={};
  if(typeof scouting.lastProcessedDate!=='string')scouting.lastProcessedDate='';
  if(typeof scouting.lastAIScheduleDate!=='string')scouting.lastAIScheduleDate='';
  if(!Number.isFinite(Number(scouting.version)))scouting.version=1;
  scouting.staff.forEach(function(scout){
    if(!scout||typeof scout!=='object')return;
    if(!scout.clubId)scout.clubId=managedId;
    scout.clubId=String(scout.clubId);
    scout.isAI=scout.clubId!==managedId;
  });
  if(Object.keys(scouting.reports).length){
    if(!scouting.clubReports[managedId])scouting.clubReports[managedId]={};
    Object.keys(scouting.reports).forEach(function(playerId){
      if(!scouting.clubReports[managedId][playerId])scouting.clubReports[managedId][playerId]=scouting.reports[playerId];
    });
  }
  scouting.assignments.forEach(function(task){
    if(task&&!task.clubId){
      const worker=scouting.staff.find(function(s){return s&&s.id===task.scoutId;});
      task.clubId=worker?worker.clubId:managedId;
      task.isAI=task.clubId!==managedId;
    }
  });
  const countryNames={
    ENG:['Oliver Reed','Thomas Bennett','Ethan Clarke','Harry Lawson','Samuel Brooks','Jack Whitmore','Daniel Foster','Callum Hayes','Ryan Mercer','Lewis Carter','Adam Fletcher','George Ellis'],
    ESP:['Daniel Soler','Mateo Rivas','Adrian Vega','Hugo Navarro','Pablo Serrano','Iker Molina','Lucas Fuentes','Sergio Vidal','Mario Ortega','Diego Santos'],
    GER:['Lukas Brandt','Jonas Keller','Felix Hartmann','Leon Fischer','Nils Wagner','Tobias Neumann','Maximilian Berger','Paul Kruger','Florian Beck','Simon Adler'],
    FRA:['Adrien Moreau','Lucas Perrin','Theo Laurent','Hugo Garnier','Maxime Dubois','Antoine Leroy','Nicolas Bernard','Julien Fontaine','Mathis Chevalier','Romain Petit'],
    ITA:['Marco Bellini','Luca Romano','Matteo Conti','Alessio Moretti','Fabio Greco','Davide Rinaldi','Andrea Costa','Stefano Galli','Riccardo Bianchi','Nicolo Ferri'],
    POR:['Tiago Neves','Rui Carvalho','Joao Mendes','Diogo Costa','Goncalo Reis','Andre Ferreira','Miguel Lopes','Nuno Silva','Bruno Tavares','Pedro Matos'],
    NED:['Daan Vermeer','Milan de Vries','Jesse Visser','Lars Bakker','Thijs Smit','Sem van Dijk','Bram Jansen','Finn Bos','Mees Kok','Luuk Willems'],
    BEL:['Mats Peeters','Noah Maes','Louis Verhoeven','Arthur Janssens','Liam Claes','Victor De Smet','Milan Wouters','Julien Goossens'],
    SWE:['Jonas Lind','Erik Bergstrom','Oscar Nyberg','Emil Hallberg','Albin Sjostrom','Viktor Lund','Axel Holm','Isak Ek'],
    RUS:['Mikhail Orlov','Dmitri Volkov','Nikita Belov','Artem Sokolov','Ilya Morozov','Roman Petrov','Kirill Lebedev','Maxim Fedorov'],
    TUR:['Emre Yilmaz','Kerem Demir','Arda Kaya','Mert Aydin','Can Ozkan','Efe Arslan','Bora Celik','Deniz Acar']
  };
  const defaultNames=['Alex Morgan','Noah Bennett','Leo Martin','Elias Turner','Milan Kovac','Gabriel Costa','Oskar Nilsson','David Laurent','Luca Weber','Nico Santos','Daniel Novak','Tomas Varga','Adrian Cole','Marek Dvorak'];
  const styles=['Поиск молодых талантов','Анализ готовых игроков','Региональная разведка'];
  const clubs=Array.isArray(W&&W.clubs)?W.clubs:[];
  clubs.forEach(function(club){
    if(!club||!club.id)return;
    if(scouting.staff.some(function(scout){return scout&&String(scout.clubId)===String(club.id);}))return;
    const seed=hash(String(club.id)+':tacticforge-club-scout');
    const names=countryNames[String(club.countryCode||'').toUpperCase()]||defaultNames;
    const reputation=clamp(Number(club.reputation)||Number(club.strength)||55,35,100);
    const tierBonus=Number(club.tier)===1?2:Number(club.tier)===2?1:0;
    const base=clamp(7+Math.round(reputation/9)+tierBonus,8,19);
    scouting.staff.push({
      id:'club-scout-'+String(club.id),name:names[seed%names.length],
      nationality:club.country||'Международная',
      judgingAbility:clamp(base+(seed%3)-1,7,20),
      judgingPotential:clamp(base+((Math.floor(seed/7)%5)-2),7,20),
      adaptability:clamp(8+Math.round(reputation/12)+(Math.floor(seed/13)%4),7,20),
      style:styles[Math.floor(seed/17)%styles.length],clubId:String(club.id),isAI:String(club.id)!==managedId
    });
  });
  scouting.version=2;
  scouting.normalizedVersion=2;
}

function tfTransferScoutAssignment(playerId){
  tfTransferEnsureScouting();
  return state.scouting.assignments.find(function(task){
    return task&&task.playerId===playerId&&task.status==='active'&&String(task.clubId||state.managedClubId)===String(state.managedClubId);
  })||null;
}

function tfTransferGetScoutReport(playerId){
  tfTransferEnsureScouting();
  const local=state.scouting.reports[playerId];
  if(local)return local;
  const reports=state.scouting.clubReports[String(state.managedClubId)]||{};
  return reports[playerId]||null;
}

function tfTransferBuildRosterStats(players,excludeLoanPlayers){
  const stats=new Map();
  (Array.isArray(players)?players:[]).forEach(function(player){
    if(!player||player.clubId===null||player.clubId===undefined||player.clubId===''||
      player.retired||player.isAcademyPlayer||(excludeLoanPlayers&&player.loanParentClubId))return;
    let entry=stats.get(player.clubId);
    if(!entry){
      entry={count:0,groups:new Map(),normalizedGroups:new Map()};
      stats.set(player.clubId,entry);
    }
    entry.count++;
    const rawGroup=player.group;
    let raw=entry.groups.get(rawGroup);
    if(!raw){raw={count:0,totalCA:0};entry.groups.set(rawGroup,raw);}
    raw.count++;
    raw.totalCA+=Number(player.ca)||0;
    const normalized=String(player.group||'MF');
    let normalizedEntry=entry.normalizedGroups.get(normalized);
    if(!normalizedEntry){normalizedEntry={count:0};entry.normalizedGroups.set(normalized,normalizedEntry);}
    normalizedEntry.count++;
  });
  return stats;
}
function tfTransferGetClubScoutReport(clubId,playerId){
  // Scouting state is normalised once before the AI candidate loop.
  if(!state.scouting||typeof state.scouting!=='object'||
    !state.scouting.clubReports||typeof state.scouting.clubReports!=='object'){
    tfTransferEnsureScouting();
  }
  const reports=state.scouting.clubReports[String(clubId)]||{};
  return reports[playerId]||null;
}
function tfTransferScoutAddDays(date,days){const d=new Date(String(date||state.date)+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+Math.max(0,Number(days)||0));return d.toISOString().slice(0,10);}
function tfTransferScoutEstimate(actual,radius,seed,scale){const max=Number(scale)||200,spread=Math.max(1,Math.floor(radius/2)),offset=(hash(String(seed))%(spread*2+1))-spread,centre=clamp(Math.round(Number(actual)||1)+offset,1,max);return{min:clamp(centre-radius,1,max),max:clamp(centre+radius,1,max)};}
function tfTransferScoutAttributesForPlayer(player){
 const g=String(player&&player.group||'MF');
 if(g==='GK')return[['Реакция','reflexes'],['Игра руками','handling'],['Позиционирование','positioning'],['Пас','passing']];
 if(g==='DF')return[['Отбор','tackling'],['Позиционирование','positioning'],['Сила','strength'],['Скорость','pace'],['Пас','passing']];
 if(g==='FW')return[['Завершение','finishing'],['Скорость','pace'],['Дриблинг','dribbling'],['Первое касание','firstTouch'],['Хладнокровие','composure']];
 return[['Пас','passing'],['Видение поля','vision'],['Техника','technique'],['Выносливость','stamina'],['Решения','decisions']];
}

function tfTransferBuildScoutReport(player,scout,stage,date){
  const final=stage==='final',jca=clamp(Number(scout.judgingAbility)||10,1,20),jpa=clamp(Number(scout.judgingPotential)||10,1,20);
  const caRadius=final?Math.max(2,Math.ceil((20-jca)*.42+1)):Math.max(7,Math.ceil((20-jca)*.55+5));
  const currentAbility=tfTransferScoutEstimate(player.ca,caRadius,player.id+':'+scout.id+':'+date+':ca',200),attributes={};
  const ar=final?Math.max(1,Math.ceil((20-jca)/7)):2;
  tfTransferScoutAttributesForPlayer(player).forEach(function(item){
    const value=Number(player.attributes&&player.attributes[item[1]]);
    if(Number.isFinite(value))attributes[item[1]]=tfTransferScoutEstimate(value,ar,player.id+':'+scout.id+':'+date+':'+item[1],20);
  });
  let potential=null,recommendation='Предварительная оценка · нужно больше наблюдений';
  if(final){
    const radius=Math.max(5,Math.ceil(5+(20-jpa)*1.05));
    potential=tfTransferScoutEstimate(player.pa,radius,player.id+':'+scout.id+':'+date+':pa',200);
    const growth=potential.min-currentAbility.max;
    recommendation=growth>=18?'Высокий потенциал':growth>=8?'Есть перспектива':growth>=0?'Ограниченный запас роста':'Игрок с небольшим резервом развития';
  }
  return{playerId:player.id,scoutId:scout.id,scoutName:scout.name,clubId:String(scout.clubId||state.managedClubId),
    stage:final?'final':'preliminary',reportDate:String(date||state.date),currentAbility:currentAbility,potential:potential,
    attributes:attributes,recommendation:recommendation,confidence:Math.round((jca+jpa)/40*100),
    note:final?'Итоговая оценка основана на наблюдениях скаута.':'Первичный отчёт готов. Для оценки потенциала требуется завершить наблюдение.'};
}

function tfTransferStartScouting(playerId,scoutId){
  ensureTransferState();tfTransferEnsureScouting();
  const player=state.players.find(function(item){return item.id===playerId;});
  if(!player)return{ok:false,message:'Футболист не найден.'};
  if(tfTransferScoutAssignment(playerId))return{ok:false,message:'За этим футболистом уже наблюдает наш скаут.'};
  const scout=state.scouting.staff.find(function(item){return item.id===scoutId;});
  if(!scout)return{ok:false,message:'Выбранный скаут не найден.'};
  if(String(scout.clubId)!==String(state.managedClubId))return{ok:false,message:'Этот специалист работает в другом клубе.'};
  if(state.scouting.assignments.some(function(item){return item.scoutId===scoutId&&item.status==='active';}))
    return{ok:false,message:'Этот скаут уже находится на задании.'};
  const average=(Number(scout.judgingAbility||10)+Number(scout.judgingPotential||10))/2;
  const duration=clamp(5+Math.round((20-average)/4),5,8);
  const cost=duration*(220+(Number(scout.judgingAbility||10)+Number(scout.judgingPotential||10))*8);
  if(Number(state.cash)<cost)return{ok:false,message:'Недостаточно средств на разведку. Требуется '+tfTransferMoney(cost)+'.'};
  const task={id:'scout-'+String(state.managedClubId)+'-'+String(playerId)+'-'+String(hash(String(state.date)+':'+String(scoutId))),
    clubId:String(state.managedClubId),isAI:false,playerId:playerId,playerName:player.name,scoutId:scout.id,scoutName:scout.name,
    assignedDate:String(state.date),preliminaryDate:tfTransferScoutAddDays(state.date,3),dueDate:tfTransferScoutAddDays(state.date,duration),
    duration:duration,cost:cost,preliminaryReady:false,status:'active'};
  state.scouting.assignments.push(task);state.cash=Math.max(0,Number(state.cash)-cost);
  if(typeof financePost==='function')financePost(state.date,'Скаутинг','Разведка: '+player.name+' · '+scout.name,-cost);
  save();if(typeof renderTransfers==='function')renderTransfers();
  return{ok:true,message:'Скаут '+scout.name+' отправлен. Первичный отчёт ожидается '+fmtDate(task.preliminaryDate)+', итоговый — '+fmtDate(task.dueDate)+'.',assignment:task};
}

function tfTransferBuildLookupIndexes(){
  const playersById=new Map(),scoutsById=new Map();
  (Array.isArray(state.players)?state.players:[]).forEach(function(player){
    if(player&&player.id!==null&&player.id!==undefined)playersById.set(String(player.id),player);
  });
  (state.scouting&&Array.isArray(state.scouting.staff)?state.scouting.staff:[]).forEach(function(scout){
    if(scout&&scout.id!==null&&scout.id!==undefined)scoutsById.set(String(scout.id),scout);
  });
  return{players:playersById,scouts:scoutsById};
}
function tfTransferAdvanceScouting(date,statePrepared,lookupIndexes,deferSave){
  if(!statePrepared)tfTransferEnsureScouting();
  const currentDate=String(date||state.date);
  if(state.scouting.lastProcessedDate===currentDate)return 0;
  const assignments=state.scouting.assignments||[];
  if(!assignments.some(function(task){return task&&task.status==='active';})){
    state.scouting.lastProcessedDate=currentDate;
    return 0;
  }
  const indexes=lookupIndexes||tfTransferBuildLookupIndexes();
  const playersById=indexes.players,scoutsById=indexes.scouts;
  let changed=0;
  assignments.forEach(function(task){
    if(!task||task.status!=='active')return;
    const player=playersById.get(String(task.playerId));
    const scout=scoutsById.get(String(task.scoutId));
    if(!player||!scout){task.status='cancelled';changed++;return;}
    const clubId=String(task.clubId||scout.clubId||state.managedClubId);
    if(String(scout.clubId)!==clubId){task.status='cancelled';changed++;return;}
    if(!task.preliminaryReady&&currentDate>=String(task.preliminaryDate)){
      const report=tfTransferBuildScoutReport(player,scout,'preliminary',currentDate);
      report.clubId=clubId;
      if(!state.scouting.clubReports[clubId])state.scouting.clubReports[clubId]={};
      state.scouting.clubReports[clubId][player.id]=report;
      if(clubId===String(state.managedClubId))state.scouting.reports[player.id]=report;
      task.preliminaryReady=true;task.preliminaryReportDate=currentDate;changed++;
    }
    if(currentDate>=String(task.dueDate)){
      const report=tfTransferBuildScoutReport(player,scout,'final',currentDate);
      report.clubId=clubId;
      if(!state.scouting.clubReports[clubId])state.scouting.clubReports[clubId]={};
      state.scouting.clubReports[clubId][player.id]=report;
      if(clubId===String(state.managedClubId))state.scouting.reports[player.id]=report;
      task.status='completed';task.completedDate=currentDate;changed++;
    }
  });
  state.scouting.lastProcessedDate=currentDate;
  if(changed&&!deferSave&&typeof save==='function')save();
  if(changed&&!deferSave&&typeof renderTransfers==='function'&&
    $('page-transfers')&&$('page-transfers').classList.contains('active'))renderTransfers();
  return changed;
}


function tfTransferScheduleAIScouting(date,statePrepared,deferSave){
  if(!statePrepared)ensureTransferState();
  const currentDate=String(date||state.date);
  if(new Date(currentDate+'T12:00:00Z').getUTCDay()!==1||state.scouting.lastAIScheduleDate===currentDate)return 0;
  state.scouting.lastAIScheduleDate=currentDate;

  const rosterStats=tfTransferBuildRosterStats(state.players,true);
  const reserved=new Set(state.scouting.assignments.filter(function(task){
    return task&&task.status==='active';
  }).map(function(task){return task.playerId;}));
  const scoutsByClub=new Map();
  state.scouting.staff.forEach(function(scout){
    if(scout&&!scoutsByClub.has(String(scout.clubId)))scoutsByClub.set(String(scout.clubId),scout);
  });
  const activeScoutIds=new Set(state.scouting.assignments.filter(function(task){
    return task&&task.status==='active';
  }).map(function(task){return task.scoutId;}));
  // Keep only players who can possibly be considered by at least one club.
  // Age is retained for the club-specific youth/ability check below; calculating
  // contract days for older, unlisted players is still required for expiry targets.
  const candidates=state.players.reduce(function(result,player){
    if(!player||!player.id||player.retired||player.loanParentClubId)return result;
    const age=Number(player.age)||0,listed=player.listed===true;
    const free=player.clubId===null||player.clubId===undefined||player.freeAgent===true;
    let daysLeft=9999;
    if(!listed&&!free&&age>21&&player.contractUntil){
      daysLeft=tfTransferDaysLeft(player,currentDate);
    }
    if(!listed&&!free&&daysLeft>365&&age>21)return result;
    result.push({
      player:player,free:free,daysLeft:daysLeft,listed:listed,
      age:age,ca:Number(player.ca)||0,group:String(player.group||'MF')
    });
    return result;
  },[]);

  let scheduled=0;
  W.clubs.forEach(function(club){
    if(!club||String(club.id)===String(state.managedClubId))return;
    const scout=scoutsByClub.get(String(club.id));
    if(!scout||activeScoutIds.has(scout.id))return;
    const clubRoster=rosterStats.get(club.id);
    const groupCounts=clubRoster?clubRoster.normalizedGroups:new Map();
    let target=null,targetScore=-Infinity;
    candidates.forEach(function(candidate){
      const player=candidate.player;
      if(player.clubId===club.id||reserved.has(player.id))return;
      const young=candidate.age<=21&&candidate.ca<=Number(club.strength||0)+20;
      if(!(candidate.listed||candidate.free||candidate.daysLeft<=365||young))return;
      const previous=tfTransferGetClubScoutReport(club.id,player.id);
      if(previous&&previous.stage==='final'){
        const age=Math.floor((Date.parse(currentDate+'T12:00:00Z')-Date.parse(String(previous.reportDate)+'T12:00:00Z'))/DAY);
        if(Number.isFinite(age)&&age>=0&&age<120)return;
      }
      const depthEntry=groupCounts.get(candidate.group)||{count:0};
      const depth=depthEntry.count;
      if(depth>=10&&candidate.ca<=Number(club.strength||0))return;
      const urgency=candidate.listed?40:candidate.free?38:candidate.daysLeft<=180?29:candidate.daysLeft<=365?21:0;
      const youth=candidate.age<=19?27:candidate.age<=21?21:candidate.age<=24?12:0;
      const need=Math.max(0,9-depth)*4;
      const fit=Math.max(0,32-Math.abs(candidate.ca-Number(club.strength||0)));
      const score=urgency+youth+need+fit+(hash(String(club.id)+':'+String(player.id)+':'+currentDate)%17);
      if(score>targetScore){target=player;targetScore=score;}
    });
    if(!target)return;
    const avg=(Number(scout.judgingAbility||10)+Number(scout.judgingPotential||10))/2;
    const duration=clamp(5+Math.round((20-avg)/4),5,8);
    const cost=duration*(280+(Number(scout.judgingAbility||10)+Number(scout.judgingPotential||10))*22);
    const budget=Number(state.transferAI.clubBudgets[club.id])||0;
    const finance=state.transferAI.clubFinances&&state.transferAI.clubFinances[club.id];
    const financeEnabled=typeof tfClubFinanceEnsureWorld==='function';
    if(budget<cost||(financeEnabled&&(!finance||Number(finance.cashBalance)<cost)))return;
    if(typeof tfClubFinanceRecordScoutingCost==='function')tfClubFinanceRecordScoutingCost(club.id,cost);
    else state.transferAI.clubBudgets[club.id]=budget-cost;
    state.scouting.assignments.push({
      id:'ai-scout-'+String(club.id)+'-'+String(target.id)+'-'+currentDate,
      clubId:String(club.id),isAI:true,playerId:target.id,playerName:target.name||'Футболист',
      scoutId:scout.id,scoutName:scout.name,assignedDate:currentDate,
      preliminaryDate:tfTransferScoutAddDays(currentDate,3),dueDate:tfTransferScoutAddDays(currentDate,duration),
      duration:duration,cost:cost,preliminaryReady:false,status:'active'
    });
    reserved.add(target.id);scheduled++;
  });
  if(scheduled&&!deferSave&&typeof save==='function')save();
  return scheduled;
}




function tfTransferOpenScoutingPicker(playerId){
  tfTransferEnsureScouting();
  const player=state.players.find(function(item){return item.id===playerId;});
  if(!player)return;
  const active=tfTransferScoutAssignment(playerId);
  const available=state.scouting.staff.filter(function(scout){
    return String(scout.clubId)===String(state.managedClubId)&&
      !state.scouting.assignments.some(function(task){return task.scoutId===scout.id&&task.status==='active';});
  });
  const report=tfTransferGetScoutReport(playerId);
  let html='<div class="tf-transfer-modal tf-scout-picker"><h3>Отправить скаута</h3><p>'+esc(player.name)+' · '+esc(player.clubName||'Без клуба')+'</p>';
  if(active)html+='<div class="tf-transfer-scout-locked">Игрок уже находится под наблюдением у '+esc(active.scoutName)+'. Итоговый отчёт ожидается '+fmtDate(active.dueDate)+'.</div>';
  else if(!available.length)html+='<div class="tf-transfer-scout-locked">Все наши скауты заняты. Проверь текущие задания в отделе скаутинга.</div>';
  else{
    html+='<p class="muted">Выбери специалиста своего клуба. Точность оценки зависит от его навыков.</p><div class="tf-scout-choice-list">';
    html+=available.map(function(scout){
      const duration=clamp(5+Math.round((20-(Number(scout.judgingAbility)+Number(scout.judgingPotential))/2)/4),5,8);
      const cost=duration*(220+(Number(scout.judgingAbility)+Number(scout.judgingPotential))*8);
      return'<button type="button" class="tf-scout-choice" data-tf-choose-scout="'+esc(scout.id)+'"><span><b>'+esc(scout.name)+'</b><small>'+esc(scout.style)+' · CA '+Number(scout.judgingAbility)+'/20 · PA '+Number(scout.judgingPotential)+'/20</small></span><strong>'+duration+' дн.<small>'+tfTransferMoney(cost)+'</small></strong></button>';
    }).join('')+'</div>';
  }
  if(report&&report.stage==='final')html+='<p class="muted">Уже есть итоговый отчёт. Можно назначить второго специалиста для независимой проверки.</p>';
  html+='<div class="tf-offer-actions"><button type="button" class="secondary" id="tfScoutPickerClose">Закрыть</button></div></div>';
  modal(html);
  const close=$('tfScoutPickerClose');
  if(close)close.onclick=function(){$('modal').classList.remove('open');};
  document.querySelectorAll('[data-tf-choose-scout]').forEach(function(button){
    button.onclick=function(){
      const result=tfTransferStartScouting(playerId,button.dataset.tfChooseScout);
      $('modal').classList.remove('open');
      if(typeof tfTransferFeedback==='function')tfTransferFeedback(result.message,result.ok?'':'warning');
      if(result.ok)tfTransferPlayerProfile(playerId);
    };
  });
}

function tfTransferRenderScouting(){
  tfTransferEnsureScouting();
  const panel=$('transferScouting');
  if(!panel)return;
  const club=W.clubs.find(function(item){return String(item.id)===String(state.managedClubId);});
  const localStaff=state.scouting.staff.filter(function(scout){return String(scout.clubId)===String(state.managedClubId);});
  const active=state.scouting.assignments.filter(function(task){return task.status==='active'&&String(task.clubId||state.managedClubId)===String(state.managedClubId);});
  const reports=Object.keys(state.scouting.reports).map(function(id){return state.scouting.reports[id];})
    .sort(function(a,b){return String(b.reportDate||'').localeCompare(String(a.reportDate||''));});
  const covered=W.clubs.filter(function(team){return state.scouting.staff.some(function(scout){return String(scout.clubId)===String(team.id);});}).length;
  const worldTasks=state.scouting.assignments.filter(function(task){return task.status==='active'&&String(task.clubId||state.managedClubId)!==String(state.managedClubId);}).length;
  const aiTeams=Math.max(0,W.clubs.length-(club?1:0));
  let html='<section class="tf-scouting-heading"><div><span>RECRUITMENT INTELLIGENCE</span><h3>Скаутский отдел · '+esc(club?club.name:'Наш клуб')+'</h3><p>Твои специалисты ведут разведку; остальные клубы мира работают со своими скаутами автоматически.</p></div><b>'+covered+'/'+W.clubs.length+' КЛУБОВ СО СКАУТАМИ</b></section>';
  html+='<section class="tf-scouting-network"><div><strong>Скаутская сеть мирового футбола</strong><small>У каждого клуба есть собственный закреплённый специалист. Клубы ИИ самостоятельно выбирают цели, проводят разведку и сохраняют отчёты.</small></div><div class="tf-scout-network-metrics"><span><b>'+aiTeams+'</b> клубов ИИ</span><span><b>'+worldTasks+'</b> активных заданий</span></div></section>';
  html+='<div class="tf-scouting-section-head"><h4>Наши скауты</h4><b>'+localStaff.length+'</b></div><div class="tf-scout-staff-grid">';
  html+=localStaff.map(function(scout){
    const task=active.find(function(item){return item.scoutId===scout.id;});
    return'<article class="tf-scout-staff-card"><div class="tf-scout-staff-top"><span class="tf-scout-avatar">'+esc(scout.name.split(' ').map(function(part){return part[0]||'';}).slice(0,2).join(''))+'</span><div><b>'+esc(scout.name)+'</b><small>'+esc(scout.nationality)+' · '+esc(scout.style)+'</small></div><span class="tf-scout-status '+(task?'busy':'available')+'">'+(task?'НА ЗАДАНИИ':'СВОБОДЕН')+'</span></div><div class="tf-scout-ratings"><span>Оценка способностей <b>'+Number(scout.judgingAbility)+'/20</b></span><span>Оценка потенциала <b>'+Number(scout.judgingPotential)+'/20</b></span><span>Адаптация <b>'+Number(scout.adaptability)+'/20</b></span></div>'+(task?'<div class="tf-scout-current-task">Разведывает: <strong>'+esc(task.playerName)+'</strong><small>Отчёт: '+fmtDate(task.dueDate)+'</small></div>':'<div class="tf-scout-current-task is-free">Готов к новому заданию</div>')+'</article>';
  }).join('');
  html+='</div><div class="tf-scouting-section-head"><h4>Текущая разведка нашего клуба</h4><b>'+active.length+'</b></div>';
  html+=active.length?active.map(function(task){
    const total=Math.max(1,Math.round((Date.parse(task.dueDate+'T12:00:00Z')-Date.parse(task.assignedDate+'T12:00:00Z'))/DAY));
    const remaining=Math.max(0,Math.ceil((Date.parse(task.dueDate+'T12:00:00Z')-Date.parse(state.date+'T12:00:00Z'))/DAY));
    const progress=clamp(Math.round((total-remaining)/total*100),0,100);
    return'<article class="tf-scout-task"><div><strong>'+esc(task.playerName)+'</strong><small>'+esc(task.scoutName)+' · '+remaining+' дн. до завершения</small></div><div class="tf-scout-progress"><i style="width:'+progress+'%"></i></div><small>'+(task.preliminaryReady?'Первичный отчёт готов':'Первичный отчёт через '+Math.max(0,Math.ceil((Date.parse(task.preliminaryDate+'T12:00:00Z')-Date.parse(state.date+'T12:00:00Z'))/DAY))+' дн.')+' · Итоговый отчёт '+fmtDate(task.dueDate)+'</small><button type="button" data-tf-scout-profile="'+esc(task.playerId)+'">Открыть досье</button></article>';
  }).join(''):'<div class="tf-transfer-empty">Наши скауты свободны. Открой профиль кандидата на рынке и назначь разведку.</div>';
  html+='<div class="tf-scouting-section-head"><h4>Отчёты нашего клуба</h4><b>'+reports.length+'</b></div>';
  html+=reports.length?'<div class="tf-scout-report-grid">'+reports.map(function(report){
    const player=state.players.find(function(item){return item.id===report.playerId;});
    return'<article class="tf-scout-report-card"><div><strong>'+esc(player?player.name:report.playerId)+'</strong><small>'+esc(report.scoutName)+' · '+fmtDate(report.reportDate)+'</small></div><span class="tf-scout-report-stage">'+(report.stage==='final'?'ИТОГОВЫЙ ОТЧЁТ':'ПЕРВИЧНЫЙ ОТЧЁТ')+'</span><p>Текущий уровень: '+report.currentAbility.min+'–'+report.currentAbility.max+'</p><p>Потенциал: '+(report.potential?report.potential.min+'–'+report.potential.max:'ещё оценивается')+'</p><button type="button" data-tf-scout-profile="'+esc(report.playerId)+'">Открыть досье</button></article>';
  }).join('')+'</div>':'<div class="tf-transfer-empty">Отчёты появятся здесь после первых заданий.</div>';
  panel.innerHTML=html;
  panel.querySelectorAll('[data-tf-scout-profile]').forEach(function(button){button.onclick=function(){tfTransferPlayerProfile(button.dataset.tfScoutProfile);};});
}
function tfTransferMoney(value){
  return '€'+Math.max(0,Math.round(Number(value)||0)).toLocaleString('ru-RU');
}
function tfTransferDaysLeft(player,date){
  const value=String(player&&player.contractUntil||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return 3650;
  const now=Date.parse(String(date||state.date)+'T12:00:00Z');
  const end=Date.parse(value+'T12:00:00Z');
  const days=Math.ceil((end-now)/DAY);
  return Number.isFinite(days)?days:3650;
}
function tfTransferIsFreeAgent(player){
  if(!player)return false;
  return player.freeAgent===true||!player.clubId||tfTransferDaysLeft(player)<0;
}
function tfTransferWindowOpenForDate(date){
  const value=String(date||state.date),month=Number(value.slice(5,7)),day=Number(value.slice(8,10));
  return (month===7)||(month===8&&day<=31)||(month===1&&day<=31);
}
function tfTransferCanNegotiate(player){
  return !!player&&(tfTransferIsFreeAgent(player)||tfTransferWindowOpenForDate(state.date));
}
function tfTransferNextWindowDate(date){
  const value=String(date||state.date||'');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||tfTransferWindowOpenForDate(value))return '';
  const year=Number(value.slice(0,4)),month=Number(value.slice(5,7));
  if(month>=2&&month<=6)return String(year)+'-07-01';
  return String(year+1)+'-01-01';
}
function tfTransferWindowHoldMessage(date){
  const opening=tfTransferNextWindowDate(date);
  return opening?'Трансферное окно закрыто. Переговоры можно продолжить с '+fmtDate(opening)+'.':'';
}
function tfTransferNegotiationHoldMessage(offer){
  if(!offer||!['counter','player-counter','player-negotiation'].includes(String(offer.status||'')))return '';
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  return player&&!tfTransferCanNegotiate(player)?tfTransferWindowHoldMessage(state.date):'';
}
function tfTransferMarketValue(player,clubOverride){
  if(!player)return 0;
  const club=clubOverride||clubById.get(player.clubId)||null;
  const age=Number(player.age)||25,ca=Number(player.ca)||1,pa=Math.max(ca,Number(player.pa)||ca);
  const base=estimatePlayerFinancials(ca,pa,age,club).marketValue;
  const days=tfTransferDaysLeft(player);
  const contractFactor=days<0?.85:days<=180?.62:days<=365?.76:days<=730?.90:1;
  return Math.max(0,Math.round(base*contractFactor));
}
function tfTransferSquadDepth(player,clubId){
  const roster=state.players.filter(function(item){
    return item&&item.clubId===clubId&&!item.retired&&!item.isAcademyPlayer&&!item.loanParentClubId&&item.group===(player&&player.group);
  }).sort(function(a,b){return Number(b.ca||0)-Number(a.ca||0);});
  return{count:roster.length,rank:Math.max(1,roster.findIndex(function(item){return item.id===player.id;})+1)};
}
function tfTransferAskPrice(player){
  if(tfTransferIsFreeAgent(player))return 0;
  const value=tfTransferMarketValue(player);
  const depth=tfTransferSquadDepth(player,player.clubId);
  let multiplier=player.listed?.94:1.22;
  if(depth.rank<=2)multiplier+=.18;
  const days=tfTransferDaysLeft(player);
  if(days<=365)multiplier-=.16;
  if(days<=180)multiplier-=.10;
  if(Number(player.age)>=30)multiplier-=.08;
  return Math.max(10000,Math.round(value*clamp(multiplier,.58,1.65)));
}
function tfTransferSellerResponse(player,fee,round){
  if(tfTransferIsFreeAgent(player))return{decision:'accept',counterFee:0,askingPrice:0};
  const askingPrice=tfTransferAskPrice(player);
  const ratio=askingPrice>0?Number(fee)/askingPrice:0;
  const depth=tfTransferSquadDepth(player,player.clubId);
  let acceptance=player.listed?.98:1.16;
  if(depth.rank<=2)acceptance+=.10;
  if(tfTransferDaysLeft(player)<=365)acceptance-=.14;
  if(tfTransferDaysLeft(player)<=180)acceptance-=.08;
  if(Number(player.age)>=30)acceptance-=.06;
  acceptance=clamp(acceptance,.82,1.32);
  if(ratio>=acceptance)return{decision:'accept',counterFee:0,askingPrice:askingPrice};
  if(ratio>=.76){
    const counter=Math.ceil(Math.max(Number(fee)*1.12,askingPrice*acceptance*(round?1.02:.98))/1000)*1000;
    return{decision:'counter',counterFee:counter,askingPrice:askingPrice};
  }
  return{decision:'reject',counterFee:0,askingPrice:askingPrice};
}
function tfTransferRoleScore(role){
  return({prospect:0,rotation:1,regular:2,key:3,star:4})[String(role||'rotation')]||0;
}
function tfTransferRoleLabel(role){
  return({prospect:'Перспективный игрок',rotation:'Ротация',regular:'Игрок основы',key:'Важный игрок',star:'Ключевой игрок'})[role]||'Ротация';
}
function tfTransferExpectedRole(player,buyerClubId){
  const group=player&&player.group||'MF';
  const roster=state.players.filter(function(item){
    return item&&item.clubId===buyerClubId&&!item.retired&&!item.isAcademyPlayer&&!item.loanParentClubId&&item.group===group&&item.id!==player.id;
  }).sort(function(a,b){return Number(b.ca||0)-Number(a.ca||0);});
  const stronger=roster.filter(function(item){return Number(item.ca||0)>Number(player.ca||0)}).length;
  let role=stronger<=1?'key':stronger<=4?'regular':'rotation';
  if(Number(player.age)<=20&&Number(player.ca||0)<Number((clubById.get(buyerClubId)||{}).strength||0)-8&&role==='rotation')role='prospect';
  return{role:role,score:tfTransferRoleScore(role),groupCount:roster.length};
}
function tfTransferRequiredWage(player,buyerClubId){
  const buyer=clubById.get(buyerClubId)||myClub();
  const seller=clubById.get(player.clubId)||null;
  const estimate=estimatePlayerFinancials(player.ca,player.pa,player.age,buyer).weeklyWage;
  const current=Math.max(0,Number(player.weeklyWage)||0);
  const repDifference=(Number(buyer&&buyer.reputation)||60)-(Number(seller&&seller.reputation)||60);
  return Math.max(100,Math.round(Math.max(current,estimate)*clamp(1+repDifference*.002,0.90,1.14)));
}
function tfTransferMaximumWeeklyWage(player){
  const payroll=typeof financePayroll==='function'?financePayroll().weekly:0;
  const current=Number(player&&player.weeklyWage)||0;
  return Math.max(5000,Math.round(Math.max(payroll*.35,(Number(state.cash)||0)/520,current*2.5)));
}
function tfTransferContractEndDate(date,years){
  const value=new Date(String(date||state.date)+'T12:00:00Z');
  value.setUTCFullYear(value.getUTCFullYear()+clamp(Math.round(Number(years)||3),1,5));
  return value.toISOString().slice(0,10);
}
function tfTransferAddMonths(date,months){
  const value=new Date(String(date||state.date)+'T12:00:00Z');
  const day=value.getUTCDate();
  value.setUTCDate(1);
  value.setUTCMonth(value.getUTCMonth()+clamp(Math.round(Number(months)||6),1,24));
  const lastDay=new Date(Date.UTC(value.getUTCFullYear(),value.getUTCMonth()+1,0)).getUTCDate();
  value.setUTCDate(Math.min(day,lastDay));
  return value.toISOString().slice(0,10);
}
function tfTransferContract(player){
  if(tfTransferIsFreeAgent(player))return 'Свободный агент';
  if(!player.contractUntil)return 'Контракт не указан';
  const days=tfTransferDaysLeft(player);
  if(days<0)return 'Контракт истёк';
  if(days<=365)return 'Контракт заканчивается через '+days+' дн.';
  return 'Контракт до '+fmtDate(player.contractUntil);
}
function tfTransferGroupLabel(group){
  return({GK:'Вратарь',DF:'Защитник',MF:'Полузащитник',FW:'Нападающий'})[group]||'Футболист';
}
function tfTransferBadge(player){
  if(tfTransferIsFreeAgent(player))return'<span class="tf-transfer-badge free">Свободный агент</span>';
  return player.isScoutedStar?'<span class="tf-transfer-badge verified">Приоритет скаутинга</span>':'<span class="tf-transfer-badge">База мира</span>';
}



function tfTransferCard(player,watchView){
  const watched=state.transferShortlist.includes(player.id);
  const position=(player.positions||[player.primaryPosition||'—']).filter(Boolean).join(' / ');
  const report=tfTransferGetScoutReport(player.id);
  const assignment=tfTransferScoutAssignment(player.id);
  const free=tfTransferIsFreeAgent(player);
  const canNegotiate=tfTransferCanNegotiate(player);
  const offerDisabled=!canNegotiate||Number(state.cash)<=0||player.clubId===state.managedClubId;
  const value=tfTransferMarketValue(player);
  const asking=tfTransferAskPrice(player);
  const clubLabel=free?'Свободный агент':(player.clubName||'Клуб не указан');
  const scoutingLabel=assignment?'РАЗВЕДКА · '+esc(assignment.scoutName):
    report&&report.stage==='final'&&report.potential?'ОТЧЁТ · PA '+report.potential.min+'–'+report.potential.max:
    report?'ПЕРВИЧНЫЙ ОТЧЁТ':'НЕ РАЗВЕДАН';
  const scoutingClass=assignment?'scouting-active':report?'scouting-done':'scouting-none';
  return '<article class="tf-transfer-card">'+
    '<div class="tf-transfer-card-head"><div style="min-width:0"><button type="button" class="tf-transfer-player-name" data-tf-profile="'+esc(player.id)+'">'+esc(player.name)+'</button>'+
    '<small class="tf-transfer-player-club">'+esc(clubLabel)+' · '+esc(player.nationality||'Страна не указана')+'</small></div>'+tfTransferBadge(player)+'</div>'+
    '<div class="tf-transfer-meta"><span>'+esc(position)+'</span><span>'+Number(player.age||0)+' лет</span>'+
    '<span>'+esc(tfTransferGroupLabel(player.group))+'</span><span class="tf-transfer-scout-tag '+scoutingClass+'">'+scoutingLabel+'</span></div>'+
    '<div class="tf-transfer-stats"><div class="tf-transfer-stat"><b>'+Number(player.ca||0)+'</b><small>Текущий уровень</small></div>'+
    '<div class="tf-transfer-stat"><b>'+(report&&report.stage==='final'&&report.potential?report.potential.min+'–'+report.potential.max:'—')+'</b>'+
    '<small>'+(report&&report.stage==='final'?'Оценка PA':'Потенциал · не раскрыт')+'</small></div>'+
    '<div class="tf-transfer-stat price"><b>'+tfTransferMoney(value)+'</b><small>Оценка рынка</small></div>'+
    '<div class="tf-transfer-stat"><b>'+tfTransferMoney(player.weeklyWage||0)+'</b><small>Зарплата / нед.</small></div></div>'+
    '<div class="tf-transfer-contract"><span>'+esc(tfTransferContract(player))+'</span>'+
    '<strong>'+(free?'Без компенсации':player.listed?'Выставлен на рынок':tfTransferMoney(asking)+' · запрос клуба')+'</strong></div>'+
    '<div class="tf-transfer-actions"><button type="button" data-tf-profile="'+esc(player.id)+'">Досье</button>'+
    '<button type="button" class="watch '+(watched?'active':'')+'" data-tf-watch="'+esc(player.id)+'">'+(watched?'★ В списке':'☆ Наблюдать')+'</button>'+
    '<button type="button" class="scout" data-tf-scout="'+esc(player.id)+'" '+(assignment?'disabled':'')+'>'+
    (assignment?'Скаут в пути':report&&report.stage==='final'?'Второй отчёт':'Разведать')+'</button>'+
    '<button type="button" class="offer" data-tf-offer="'+esc(player.id)+'" '+(offerDisabled?'disabled':'')+'>'+
    (free?'Предложить контракт':'Купить')+'</button>'+
    '<button type="button" data-tf-loan="'+esc(player.id)+'" '+(!canNegotiate||free||player.clubId===state.managedClubId?'disabled':'')+'>Аренда</button></div></article>';
}

function tfTransferSkillGroup(title,items,attributes){
  return '<section class="tf-transfer-skill-group"><h4>'+title+'</h4>'+items.map(function(item){
    const raw=attributes[item[1]];
    const value=raw===null||raw===undefined||raw===''?NaN:Number(raw);
    const valid=Number.isFinite(value)&&value>=0;
    const score=valid?clamp(value,0,20):0;
    return '<div class="tf-transfer-skill"><span>'+item[0]+'</span><b>'+(valid?score+'/20':'—')+'</b>'+
      '<i style="--skill:'+(score*5)+'%"></i></div>';
  }).join('')+'</section>';
}

function tfTransferPlayerProfile(id){
  ensureTransferState();
  const player=state.players.find(function(item){return item.id===id;});
  if(!player)return;
  if(typeof window!=='undefined'&&typeof window.TFOpenPlayerProfileFromPage==='function'&&window.TFOpenPlayerProfileFromPage(id,'transfers'))return;
  const watched=state.transferShortlist.includes(player.id),currentClub=clubById.get(player.clubId);
  const positions=(player.positions||[player.primaryPosition||'—']).filter(Boolean).join(' / ');
  const report=tfTransferGetScoutReport(player.id),task=tfTransferScoutAssignment(player.id);
  const potentialLabel=report&&report.stage==='final'&&report.potential?'PA '+report.potential.min+'–'+report.potential.max:'Не разведан';
  const skillRows=report&&report.attributes?tfTransferScoutAttributesForPlayer(player).map(function(item){
    const range=report.attributes[item[1]];
    return'<div class="tf-transfer-skill"><span>'+esc(item[0])+'</span><b>'+(range?range.min+'–'+range.max:'—')+'</b></div>';
  }).join(''):'<div class="tf-transfer-scout-locked"><b>Подробные характеристики скрыты</b><span>Отправь скаута, чтобы получить предварительную оценку основных качеств.</span></div>';
  const history=Array.isArray(player.transferHistory)?player.transferHistory.slice(-4).reverse():[];
  const historyHtml=history.length?'<div class="tf-transfer-player-history"><h4>ИСТОРИЯ ПЕРЕХОДОВ</h4>'+history.map(function(item){
    return'<div><span>'+esc(item.date||'—')+' · '+esc(item.from||'—')+' → '+esc(item.to||'—')+'</span><b>'+tfTransferMoney(item.fee||0)+'</b></div>';
  }).join('')+'</div>':'';
  const scoutStatus=task
    ?'<div class="tf-transfer-scout-locked"><b>Скаут изучает футболиста</b><span>'+esc(task.scoutName)+' · итоговый отчёт '+fmtDate(task.dueDate)+'</span></div>'
    :report&&report.stage==='final'
      ?'<div class="tf-transfer-scout-locked"><b>Итоговый отчёт · '+esc(report.scoutName)+'</b><span>'+esc(report.recommendation)+' · точность '+Number(report.confidence)+'%</span></div>'
      :'<div class="tf-transfer-scout-locked"><b>Потенциал пока неизвестен</b><span>Отправь специалиста своего клуба. Точное внутреннее значение не отображается.</span></div>';
  const html='<div class="tf-transfer-profile"><div class="tf-transfer-profile-head"><div><h3>'+esc(player.name)+'</h3>'+
    '<p>'+esc(tfTransferIsFreeAgent(player)?'Свободный агент':(currentClub?currentClub.name:player.clubName||'Без клуба'))+' · '+esc(player.nationality||'Страна не указана')+' · '+Number(player.age||0)+' лет</p></div>'+
    tfTransferBadge(player)+'</div><div class="tf-transfer-profile-kpis"><div><b>CA '+Number(player.ca||0)+'</b><small>Текущий уровень</small></div>'+
    '<div><b>'+potentialLabel+'</b><small>Оценка потенциала</small></div><div><b>'+tfTransferMoney(tfTransferMarketValue(player))+'</b><small>Рыночная оценка</small></div></div>'+
    '<div class="tf-transfer-meta"><span>Позиции: '+esc(positions)+'</span><span>'+esc(tfTransferGroupLabel(player.group))+'</span><span>Зарплата: '+tfTransferMoney(player.weeklyWage||0)+' / нед.</span></div>'+
    scoutStatus+'<div class="tf-transfer-scout-skills">'+skillRows+'</div>'+
    '<div class="tf-transfer-contract"><span>'+esc(tfTransferContract(player))+'</span><strong>'+(player.listed?'Клуб выставил игрока':tfTransferIsFreeAgent(player)?'Можно подписать без компенсации':'Доступность зависит от предложения')+'</strong></div>'+
    historyHtml+'<div class="tf-transfer-profile-actions"><button type="button" id="tfTransferProfileWatch">'+(watched?'Убрать из наблюдения':'Добавить в наблюдение')+'</button>'+
    '<button type="button" id="tfTransferProfileScout" '+(task?'disabled':'')+'>'+(task?'Скаут работает':'Отправить скаута')+'</button>'+
    '<button type="button" class="offer" id="tfTransferProfileOffer" '+(!tfTransferCanNegotiate(player)||Number(state.cash)<=0||player.clubId===state.managedClubId?'disabled':'')+'>'+(tfTransferIsFreeAgent(player)?'Предложить контракт':'Купить')+'</button></div></div>';
  modal(html);
  const watchButton=$('tfTransferProfileWatch'),scoutButton=$('tfTransferProfileScout'),offerButton=$('tfTransferProfileOffer');
  if(watchButton)watchButton.onclick=function(){tfTransferToggleWatch(player.id);tfTransferPlayerProfile(player.id);};
  if(scoutButton)scoutButton.onclick=function(){tfTransferOpenScoutingPicker(player.id);};
  if(offerButton)offerButton.onclick=function(){tfTransferOpenOffer(player.id);};
}
function tfTransferToggleWatch(id){
  ensureTransferState();
  const index=state.transferShortlist.indexOf(id);
  if(index>=0)state.transferShortlist.splice(index,1);
  else state.transferShortlist.push(id);
  save();
  renderTransfers();
}
function tfTransferFeedback(message,type){
  const box=$('transferFeedback');
  if(!box)return;
  box.hidden=false;
  box.className='tf-transfer-feedback'+(type?' '+type:'');
  box.textContent=message;
}
function tfTransferOpenOffer(id){
  ensureTransferState();
  const player=state.players.find(function(item){return item.id===id;});
  if(!player||player.clubId===state.managedClubId)return;
  const free=tfTransferIsFreeAgent(player);
  if(!tfTransferCanNegotiate(player)){
    tfTransferFeedback('Трансферное окно закрыто. Новые переговоры откроются в ближайшее официальное окно.','warning');
    return;
  }
  if(Number(state.cash)<=0&&!free){
    tfTransferFeedback('В трансферном фонде нет доступных средств.','error');
    return;
  }
  const value=tfTransferMarketValue(player),asking=tfTransferAskPrice(player);
  const defaultFee=free?0:Math.min(Math.round(asking),Math.floor(Number(state.cash)));
  const html='<div class="tf-transfer-modal"><h3>'+(free?'Предложение свободному агенту':'Предложение по трансферу')+'</h3>'+
    '<p>'+esc(player.name)+' · '+esc(tfTransferIsFreeAgent(player)?'Свободный агент':player.clubName)+'</p>'+
    '<div class="tf-offer-summary"><div><small>Рыночная оценка</small><b>'+tfTransferMoney(value)+'</b></div>'+
    '<div><small>Запрос клуба</small><b>'+tfTransferMoney(asking)+'</b></div>'+
    '<div><small>Наш фонд</small><b>'+tfTransferMoney(state.cash)+'</b></div></div>'+
    '<label for="tfTransferOfferFee">Предлагаемая сумма (€)</label>'+
    '<input id="tfTransferOfferFee" type="number" min="'+(free?'0':'1')+'" max="'+Math.floor(Number(state.cash))+'" step="1000" value="'+defaultFee+'" '+(free?'disabled':'')+'>'+
    '<p class="muted" style="font-size:8px">Сначала клуб согласует компенсацию. Затем откроются отдельные переговоры с футболистом по зарплате, сроку и роли в составе.</p>'+
    '<div class="tf-offer-actions"><button type="button" class="secondary" id="tfTransferOfferCancel">Отмена</button>'+
    '<button type="button" id="tfTransferOfferSend">Отправить предложение</button></div></div>';
  modal(html);
  $('tfTransferOfferCancel').onclick=function(){$('modal').classList.remove('open')};
  $('tfTransferOfferSend').onclick=function(){tfTransferSubmitOffer(player.id)};
}
function tfTransferOpenPlayerContract(offer){
  if(!offer)return;
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  if(!player)return;
  if(!tfTransferCanNegotiate(player)){
    tfTransferFeedback(tfTransferWindowHoldMessage(state.date),'warning');
    return;
  }
  const expectation=tfTransferExpectedRole(player,state.managedClubId);
  const required=tfTransferRequiredWage(player,state.managedClubId);
  const maxWage=tfTransferMaximumWeeklyWage(player);
  if(required>maxWage){
    offer.status='player-rejected';offer.resolvedDate=state.date;save();renderTransfers();
    tfTransferFeedback('Финансовые условия клуба не позволяют предложить футболисту ожидаемую зарплату.','error');
    return;
  }
  const defaultWage=Math.min(maxWage,Math.round(required*1.04));
  const roles=['prospect','rotation','regular','key','star'];
  const options=roles.map(function(role){return'<option value="'+role+'" '+(role===expectation.role?'selected':'')+'>'+tfTransferRoleLabel(role)+'</option>';}).join('');
  const years=Number(player.age)<=23?4:Number(player.age)>=30?2:3;
  const html='<div class="tf-transfer-modal"><h3>Переговоры с футболистом</h3>'+
    '<p>'+esc(player.name)+' · '+esc(tfTransferRoleLabel(expectation.role)+' в планах клуба')+'</p>'+
    '<div class="tf-offer-summary"><div><small>Текущая зарплата</small><b>'+tfTransferMoney(player.weeklyWage||0)+'/нед.</b></div>'+
    '<div><small>Ожидания игрока</small><b>'+tfTransferMoney(required)+'/нед.</b></div>'+
    '<div><small>Максимум клуба</small><b>'+tfTransferMoney(maxWage)+'/нед.</b></div></div>'+
    '<label for="tfTransferContractWage">Предлагаемая зарплата в неделю (€)</label>'+
    '<input id="tfTransferContractWage" type="number" min="100" max="'+maxWage+'" step="100" value="'+defaultWage+'">'+
    '<label for="tfTransferContractYears">Срок контракта</label>'+
    '<select id="tfTransferContractYears"><option value="1">1 год</option><option value="2">2 года</option><option value="3" selected>3 года</option><option value="4" '+(years===4?'selected':'')+'>4 года</option><option value="5">5 лет</option></select>'+
    '<label for="tfTransferContractRole">Роль в команде</label><select id="tfTransferContractRole">'+options+'</select>'+
    '<p class="muted" style="font-size:8px">Футболист оценивает не только зарплату, но и обещанную роль. Завышенные обещания будут сохранены в контракте.</p>'+
    '<div class="tf-offer-actions"><button type="button" class="secondary" id="tfTransferContractCancel">Отмена</button>'+
    '<button type="button" id="tfTransferContractSend">Согласовать контракт</button></div></div>';
  modal(html);
  $('tfTransferContractCancel').onclick=function(){$('modal').classList.remove('open')};
  $('tfTransferContractSend').onclick=function(){tfTransferSubmitPlayerTerms(offer.id)};
}
function tfTransferSubmitOffer(id){
  ensureTransferState();
  const player=state.players.find(function(item){return item.id===id;});
  const input=$('tfTransferOfferFee');
  if(!player||!tfTransferCanNegotiate(player))return;
  const free=tfTransferIsFreeAgent(player);
  const fee=free?0:Math.round(Number(input&&input.value));
  if(!Number.isFinite(fee)||fee<0||(!free&&fee<=0)){
    tfTransferFeedback('Укажи корректную сумму предложения.','error');
    return;
  }
  if(fee>Number(state.cash)){
    tfTransferFeedback('Предложение превышает доступный трансферный фонд.','error');
    return;
  }
  const offer={
    id:'offer-'+player.id+'-'+state.date+'-'+(state.transferOffers.length+1),
    date:state.date,playerId:player.id,playerName:player.name,
    fromClubId:player.clubId,fromClub:tfTransferIsFreeAgent(player)?'Свободный агент':player.clubName,
    toClubId:state.managedClubId,fee:fee,counterFee:0,status:'pending',dealType:'transfer',round:0
  };
  state.transferOffers.push(offer);
  const response=tfTransferSellerResponse(player,fee,0);
  let message='',kind='';
  if(response.decision==='accept'){
    offer.status='player-negotiation';offer.acceptedFee=fee;
    message='Клуб согласовал сумму. Теперь обсуди личный контракт с футболистом.';
    kind='';
    save();
    $('modal').classList.remove('open');
    transferViewMode='offers';renderTransfers();
    tfTransferOpenPlayerContract(offer);
    return;
  }
  if(response.decision==='counter'){
    offer.status='counter';offer.counterFee=response.counterFee;
    message=offer.fromClub+' запросил '+tfTransferMoney(offer.counterFee)+'. Решение доступно во вкладке «Мои предложения».';
    kind='warning';
  }else{
    offer.status='rejected';offer.resolvedDate=state.date;
    message=offer.fromClub+' отклонил предложение. Сумма слишком мала для сделки.';
    kind='error';
  }
  save();
  $('modal').classList.remove('open');
  transferViewMode='offers';renderTransfers();
  tfTransferFeedback(message,kind);
}
function tfTransferComplete(player,fee,offer,terms){
  ensureTransferState();
  if(!player||player.clubId===state.managedClubId||player.retired||player.isAcademyPlayer)return false;
  const free=tfTransferIsFreeAgent(player);
  if(offer&&offer.fromClubId&&!free&&String(player.clubId)!==String(offer.fromClubId))return false;
  const amount=free?0:Math.round(Number(fee)||0);
  if(!free&&!tfTransferWindowOpenForDate(state.date))return false;
  if(!Number.isFinite(amount)||amount<0||(!free&&amount<=0)||Number(state.cash)<amount)return false;
  if(state.players.filter(function(item){return item.clubId===state.managedClubId&&!item.retired&&!item.isAcademyPlayer;}).length>=30)return false;
  const currentClub=clubById.get(player.clubId);
  const oldName=free?'Свободный агент':(currentClub?currentClub.name:(player.clubName||'Другой клуб'));
  const newClub=myClub();
  const contract=terms||{weeklyWage:tfTransferRequiredWage(player,state.managedClubId),years:3,role:tfTransferExpectedRole(player,state.managedClubId).role};
  const wage=Math.round(Number(contract.weeklyWage)||0);
  if(wage<100||wage>tfTransferMaximumWeeklyWage(player))return false;
  const fromClubId=player.clubId;
  player.clubId=state.managedClubId;
  player.clubName=newClub.name;
  player.freeAgent=false;
  player.listed=false;
  player.weeklyWage=wage;
  player.contractUntil=tfTransferContractEndDate(state.date,contract.years);
  player.contractRole=String(contract.role||'rotation');
  player.contractSignedDate=state.date;
  player.marketValue=estimatePlayerFinancials(player.ca,player.pa,player.age,newClub).marketValue;
  if(amount>0){
    state.cash-=amount;
    if(currentClub){
      const sellingWage=Math.max(0,Number(player.weeklyWage)||0)*52;
      if(typeof tfClubFinanceRecordTransfer==='function')tfClubFinanceRecordTransfer(currentClub.id,amount,player,-sellingWage);
      else state.transferAI.clubBudgets[currentClub.id]=(Number(state.transferAI.clubBudgets[currentClub.id])||0)+amount;
    }
    financePost(state.date,'Трансферы','Покупка игрока: '+player.name,-amount);
  }
  if(!Array.isArray(player.transferHistory))player.transferHistory=[];
  const logItem={date:state.date,player:player.name,playerId:player.id,from:oldName,to:newClub.name,fromClubId:fromClubId,toClubId:state.managedClubId,fee:amount,type:'Покупка',weeklyWage:wage,contractYears:contract.years};
  player.transferHistory.push({date:state.date,from:oldName,to:newClub.name,fee:amount,type:'Покупка'});
  player.transferHistory=player.transferHistory.slice(-12);
  state.transferLog.push(logItem);
  state.transferLog=state.transferLog.slice(-200);
  worldNewsAdd({id:'transfer-'+(offer&&offer.id?offer.id:player.id+'-'+state.date),
    date:state.date,type:'transfer',category:'ТРАНСФЕРЫ',
    title:free?'Подписан свободный агент: '+player.name:'Подтверждён переход: '+player.name,
    summary:oldName+' → '+newClub.name+' · '+(amount?tfTransferMoney(amount):'без компенсации')+' · зарплата '+tfTransferMoney(wage)+'/нед.'});
  state.transferShortlist=state.transferShortlist.filter(function(playerId){return playerId!==player.id});
  if(offer){offer.status='accepted';offer.acceptedFee=amount;offer.resolvedDate=state.date;offer.weeklyWage=wage;offer.contractYears=contract.years;offer.contractRole=contract.role;}
  if(typeof tfClubFinanceEnsureManagedAccount==='function')tfClubFinanceEnsureManagedAccount();
  save();
  return true;
}
function tfTransferSubmitPlayerTerms(id){
  ensureTransferState();
  const offer=state.transferOffers.find(function(item){return item.id===id&&item.status==='player-negotiation';});
  if(!offer)return;
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  if(!player||(!tfTransferIsFreeAgent(player)&&player.clubId!==offer.fromClubId)){
    offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();
    tfTransferFeedback('Футболист больше недоступен: его контрактная ситуация изменилась.','error');
    return;
  }
  const wage=Math.round(Number($('tfTransferContractWage')&&$('tfTransferContractWage').value));
  const years=clamp(Math.round(Number($('tfTransferContractYears')&&$('tfTransferContractYears').value)||3),1,5);
  const role=String($('tfTransferContractRole')&&$('tfTransferContractRole').value||'rotation');
  const required=tfTransferRequiredWage(player,state.managedClubId);
  const expected=tfTransferExpectedRole(player,state.managedClubId);
  const offeredRole=tfTransferRoleScore(role);
  const maxWage=tfTransferMaximumWeeklyWage(player);
  if(!Number.isFinite(wage)||wage<100||wage>maxWage){
    tfTransferFeedback('Зарплата должна быть в пределах возможностей клуба: до '+tfTransferMoney(maxWage)+' в неделю.','error');
    return;
  }
  const wageRatio=wage/Math.max(1,required);
  if(offeredRole>=expected.score&&wageRatio>=.96){
    const success=tfTransferComplete(player,offer.acceptedFee,offer,{weeklyWage:wage,years:years,role:role});
    if(success){
      $('modal').classList.remove('open');transferViewMode='offers';renderTransfers();
      tfTransferFeedback('Контракт согласован. '+player.name+' присоединился к команде.','');
    }else tfTransferFeedback('Не удалось завершить переход. Проверь фонд, размер состава и окно.','error');
    return;
  }
  if(offeredRole>=expected.score-1&&wageRatio>=.82){
    offer.status='player-counter';
    offer.playerCounterWage=Math.min(maxWage,Math.ceil(required*1.04/100)*100);
    offer.playerCounterRole=expected.role;
    offer.playerCounterYears=Math.max(2,years);
    offer.resolvedDate='';
    save();$('modal').classList.remove('open');transferViewMode='offers';renderTransfers();
    tfTransferFeedback('Агент просит '+tfTransferMoney(offer.playerCounterWage)+' в неделю и роль «'+tfTransferRoleLabel(offer.playerCounterRole)+'».','warning');
    return;
  }
  offer.status='player-rejected';offer.resolvedDate=state.date;
  save();$('modal').classList.remove('open');transferViewMode='offers';renderTransfers();
  tfTransferFeedback('Футболист отклонил личные условия контракта.','error');
}
function tfTransferAcceptCounter(id){
  ensureTransferState();
  const offer=state.transferOffers.find(function(item){return item.id===id&&item.status==='counter';});
  if(!offer)return;
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  if(!player||(!tfTransferIsFreeAgent(player)&&player.clubId!==offer.fromClubId)){
    offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();
    tfTransferFeedback('Сделка больше недоступна: игрок сменил клуб.','error');return;
  }
  if(!tfTransferCanNegotiate(player)){
    tfTransferFeedback(tfTransferWindowHoldMessage(state.date),'warning');return;
  }
  if(Number(state.cash)<Number(offer.counterFee)){
    tfTransferFeedback('Недостаточно средств для принятия встречного предложения.','error');return;
  }
  offer.status='player-negotiation';offer.acceptedFee=Number(offer.counterFee);offer.round=(Number(offer.round)||0)+1;
  save();renderTransfers();tfTransferOpenPlayerContract(offer);
}
function tfTransferAcceptPlayerCounter(id){
  ensureTransferState();
  const offer=state.transferOffers.find(function(item){return item.id===id&&item.status==='player-counter';});
  if(!offer)return;
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  if(!player||(!tfTransferIsFreeAgent(player)&&player.clubId!==offer.fromClubId)){
    offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();return;
  }
  if(!tfTransferCanNegotiate(player)){
    tfTransferFeedback(tfTransferWindowHoldMessage(state.date),'warning');return;
  }
  const success=tfTransferComplete(player,offer.acceptedFee,offer,{
    weeklyWage:offer.playerCounterWage,years:offer.playerCounterYears||3,role:offer.playerCounterRole||'rotation'
  });
  if(success){
    transferViewMode='offers';renderTransfers();
    tfTransferFeedback('Требования агента приняты. Контракт подписан.','');
  }else tfTransferFeedback('Не удалось завершить сделку: проверь бюджет и условия.','error');
}
function tfTransferRejectCounter(id){
  ensureTransferState();
  const offer=state.transferOffers.find(function(item){return item.id===id&&(item.status==='counter'||item.status==='player-counter'||item.status==='loan-counter'||item.status==='renewal-counter');});
  if(!offer)return;
  offer.status='rejected';offer.resolvedDate=state.date;
  save();renderTransfers();tfTransferFeedback('Встречное предложение отклонено.');
}
function tfTransferOpenLoan(id){
  ensureTransferState();
  const player=state.players.find(function(item){return item.id===id;});
  if(!player||player.clubId===state.managedClubId||tfTransferIsFreeAgent(player))return;
  if(!tfTransferWindowOpenForDate(state.date)){
    tfTransferFeedback('Арендные переговоры открыты во время трансферного окна.','warning');return;
  }
  const value=tfTransferMarketValue(player),defaultFee=Math.min(Math.round(value*.06),Math.floor(Number(state.cash)));
  const html='<div class="tf-transfer-modal"><h3>Переговоры об аренде</h3>'+
    '<p>'+esc(player.name)+' · '+esc(player.clubName)+'</p>'+
    '<div class="tf-offer-summary"><div><small>Рыночная оценка</small><b>'+tfTransferMoney(value)+'</b></div>'+
    '<div><small>Зарплата</small><b>'+tfTransferMoney(player.weeklyWage||0)+'/нед.</b></div>'+
    '<div><small>Фонд клуба</small><b>'+tfTransferMoney(state.cash)+'</b></div></div>'+
    '<label for="tfTransferLoanFee">Плата за аренду (€)</label><input id="tfTransferLoanFee" type="number" min="0" max="'+Math.floor(Number(state.cash))+'" step="1000" value="'+defaultFee+'">'+
    '<label for="tfTransferLoanMonths">Срок аренды</label><select id="tfTransferLoanMonths"><option value="6">6 месяцев</option><option value="12">12 месяцев</option></select>'+
    '<label for="tfTransferLoanShare">Доля зарплаты, которую платит наш клуб</label><select id="tfTransferLoanShare"><option value="50">50%</option><option value="60" selected>60%</option><option value="75">75%</option><option value="100">100%</option></select>'+
    '<p class="muted" style="font-size:8px">Игрок вернётся в родной клуб автоматически по завершении срока аренды. Зарплата будет включена в ведомость клуба.</p>'+
    '<div class="tf-offer-actions"><button type="button" class="secondary" id="tfTransferLoanCancel">Отмена</button><button type="button" id="tfTransferLoanSend">Предложить аренду</button></div></div>';
  modal(html);
  $('tfTransferLoanCancel').onclick=function(){$('modal').classList.remove('open')};
  $('tfTransferLoanSend').onclick=function(){tfTransferSubmitLoan(player.id)};
}
function tfTransferCompleteLoan(player,fee,months,share,offer){
  ensureTransferState();
  if(!player||player.clubId===state.managedClubId||player.retired||player.isAcademyPlayer||player.loanParentClubId)return false;
  if(offer&&offer.fromClubId&&String(player.clubId)!==String(offer.fromClubId))return false;
  const loanFee=Number(fee),salaryShare=Math.round(Number(share));
  if(!tfTransferWindowOpenForDate(state.date)||!Number.isFinite(loanFee)||loanFee<0||Number(state.cash)<loanFee)return false;
  if(state.players.filter(function(item){return item.clubId===state.managedClubId&&!item.retired&&!item.isAcademyPlayer;}).length>=30)return false;
  if(!Number.isFinite(salaryShare)||salaryShare<50||salaryShare>100)return false;
  const parent=clubById.get(player.clubId);
  const destination=myClub();
  const oldName=parent?parent.name:(player.clubName||'Другой клуб');
  const originalWage=Math.max(0,Number(player.weeklyWage)||0);
  const loanUntil=tfTransferAddMonths(state.date,months);
  player.loanParentClubId=player.clubId;player.loanParentClubName=oldName;
  player.loanOriginalWeeklyWage=originalWage;player.loanOriginalListed=!!player.listed;
  player.loanSalaryShare=salaryShare;player.loanUntil=loanUntil;
  player.clubId=state.managedClubId;player.clubName=destination.name;
  player.weeklyWage=Math.round(originalWage*salaryShare/100);player.listed=false;
  if(loanFee>0){
    state.cash-=loanFee;
    if(parent){
      if(typeof tfClubFinanceRecordTransfer==='function')tfClubFinanceRecordTransfer(parent.id,loanFee,null,-Math.round(originalWage*(salaryShare/100)*52));
      else state.transferAI.clubBudgets[parent.id]=(Number(state.transferAI.clubBudgets[parent.id])||0)+loanFee;
    }
    financePost(state.date,'Трансферы','Аренда игрока: '+player.name,-loanFee);
  }
  const log={date:state.date,player:player.name,playerId:player.id,from:oldName,to:destination.name,fee:loanFee,type:'Аренда',loanUntil:loanUntil,wageShare:salaryShare};
  state.transferLog.push(log);state.transferLog=state.transferLog.slice(-200);
  if(!Array.isArray(player.transferHistory))player.transferHistory=[];
  player.transferHistory.push({date:state.date,from:oldName,to:destination.name,fee:loanFee,type:'Аренда'});
  player.transferHistory=player.transferHistory.slice(-12);
  if(offer){offer.status='accepted';offer.acceptedFee=loanFee;offer.loanUntil=loanUntil;offer.resolvedDate=state.date;}
  worldNewsAdd({id:'loan-'+player.id+'-'+state.date,date:state.date,type:'transfer',category:'АРЕНДЫ',
    title:'Оформлена аренда: '+player.name,summary:oldName+' → '+destination.name+' · до '+fmtDate(loanUntil)+'.'});
  save();return true;
}
function tfTransferSubmitLoan(id){
  const player=state.players.find(function(item){return item.id===id;});
  if(!player||player.clubId===state.managedClubId||!tfTransferWindowOpenForDate(state.date))return;
  const fee=Math.round(Number($('tfTransferLoanFee')&&$('tfTransferLoanFee').value));
  const months=Number($('tfTransferLoanMonths')&&$('tfTransferLoanMonths').value)||6;
  const share=Number($('tfTransferLoanShare')&&$('tfTransferLoanShare').value)||50;
  if(!Number.isFinite(fee)||fee<0||fee>Number(state.cash)){tfTransferFeedback('Проверь плату за аренду и доступный фонд.','error');return;}
  if(share<50||share>100){tfTransferFeedback('Наш клуб должен покрывать не менее 50% зарплаты.','error');return;}
  const value=tfTransferMarketValue(player),minimum=Math.round(value*(player.listed?.04:.08));
  if(!player.listed&&fee<minimum){
    tfTransferFeedback('Клуб не готов отпускать игрока в аренду за такую сумму. Ориентир: '+tfTransferMoney(minimum)+'.','warning');return;
  }
  const offer={id:'loan-'+player.id+'-'+state.date+'-'+(state.transferOffers.length+1),date:state.date,
    playerId:player.id,playerName:player.name,fromClubId:player.clubId,fromClub:player.clubName,
    toClubId:state.managedClubId,fee:fee,status:'pending-loan',dealType:'loan'};
  state.transferOffers.push(offer);
  const success=tfTransferCompleteLoan(player,fee,months,share,offer);
  $('modal').classList.remove('open');
  if(success){transferViewMode='offers';renderTransfers();tfTransferFeedback('Аренда согласована. '+player.name+' присоединится до '+fmtDate(player.loanUntil)+'.');}
  else{offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();tfTransferFeedback('Не удалось согласовать аренду.','error');}
}
function tfTransferReturnLoans(date,deferSave){
  let returned=0;
  for(const player of state.players){
    if(!player||!player.loanParentClubId||!player.loanUntil||String(date)<String(player.loanUntil))continue;
    if(player.clubId===state.managedClubId){
      const parent=clubById.get(player.loanParentClubId);
      const oldClub=myClub();
      player.clubId=player.loanParentClubId;player.clubName=parent?parent.name:(player.loanParentClubName||'Родной клуб');
      player.weeklyWage=Math.max(0,Number(player.loanOriginalWeeklyWage)||0);
      player.listed=!!player.loanOriginalListed;
      if(!Array.isArray(player.transferHistory))player.transferHistory=[];
      player.transferHistory.push({date:date,from:oldClub?oldClub.name:'Наш клуб',to:player.clubName,fee:0,type:'Возврат из аренды'});
      player.transferHistory=player.transferHistory.slice(-12);
      state.transferLog.push({date:date,player:player.name,playerId:player.id,from:oldClub?oldClub.name:'Наш клуб',to:player.clubName,fromClubId:state.managedClubId,toClubId:player.clubId,fee:0,type:'Возврат из аренды'});
      state.transferLog=state.transferLog.slice(-200);
      worldNewsAdd({id:'loan-return-'+player.id+'-'+date,date:date,type:'transfer',category:'АРЕНДЫ',
        title:'Завершилась аренда: '+player.name,summary:'Футболист вернулся в '+player.clubName+'.'});
      delete player.loanParentClubId;delete player.loanParentClubName;delete player.loanOriginalWeeklyWage;
      delete player.loanOriginalListed;delete player.loanSalaryShare;delete player.loanUntil;
      returned++;
    }
  }
  if(returned&&!deferSave)save();
  return returned;
}
function tfTransferProcessContractExpiries(date,statePrepared,deferSave){
  if(!statePrepared)ensureTransferState();
  const value=String(date||state.date);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||state.transferAI.lastContractCheckDate===value)return 0;
  state.transferAI.lastContractCheckDate=value;
  let expired=0;
  for(const player of state.players){
    if(!player||player.retired||!player.clubId||player.freeAgent||player.loanParentClubId)continue;
    const contractUntil=String(player.contractUntil||'');
    if(!/^\d{4}-\d{2}-\d{2}$/.test(contractUntil)||value<=contractUntil)continue;
    const formerClubId=String(player.clubId),formerClub=clubById.get(player.clubId),formerClubName=formerClub?formerClub.name:(player.clubName||'Клуб');
    player.clubId=null;player.clubName='Свободный агент';player.freeAgent=true;
    player.freeAgentSince=value;player.contractExpiredDate=value;player.listed=false;player.weeklyWage=0;
    refreshPlayerMarketValue(player);
    if(!Array.isArray(player.transferHistory))player.transferHistory=[];
    player.transferHistory.push({date:value,from:formerClubName,to:'Свободный агент',fee:0,type:'Истечение контракта'});
    player.transferHistory=player.transferHistory.slice(-12);
    state.transferLog.push({date:value,player:player.name,playerId:player.id,from:formerClubName,to:'Свободный агент',fromClubId:formerClubId,toClubId:'',fee:0,type:'Истечение контракта'});
    state.transferLog=state.transferLog.slice(-200);
    worldNewsAdd({id:'contract-expiry-'+player.id+'-'+value,date:value,type:'transfer',category:'СВОБОДНЫЕ АГЕНТЫ',
      title:'Контракт завершён: '+player.name,summary:player.name+' покинул '+formerClubName+' и стал свободным агентом.'});
    expired++;
  }
  if(expired&&!deferSave){
    save();
    if($('page-transfers')&&$('page-transfers').classList.contains('active'))renderTransfers();
  }
  return expired;
}
function tfTransferSetListing(id){
  const player=state.players.find(function(item){return item.id===id&&item.clubId===state.managedClubId;});
  if(!player||player.isAcademyPlayer||player.loanParentClubId)return;
  const roster=state.players.filter(function(item){return item.clubId===state.managedClubId&&!item.retired&&!item.isAcademyPlayer;});
  if(!player.listed&&roster.length<=18){
    tfTransferFeedback('Нельзя выставить игрока: в составе должно остаться не менее 18 футболистов.','warning');return;
  }
  player.listed=!player.listed;
  save();renderTransfers();
  tfTransferFeedback(player.listed?player.name+' выставлен на трансфер.':'Игрок снят с трансферного рынка.');
}
function tfTransferApplyRenewal(player,terms,offer){
  if(!player||player.clubId!==state.managedClubId||player.retired||player.isAcademyPlayer||player.loanParentClubId||tfTransferIsFreeAgent(player))return false;
  const wage=Math.round(Number(terms&&terms.weeklyWage)||0);
  const years=clamp(Math.round(Number(terms&&terms.years)||3),1,5);
  const role=String(terms&&terms.role||'rotation');
  if(!Number.isFinite(wage)||wage<100||wage>tfTransferMaximumWeeklyWage(player))return false;
  const club=myClub();
  if(!club)return false;
  const oldContract=player.contractUntil||'';
  player.weeklyWage=wage;
  const currentContractEnd=String(player.contractUntil||'');
  const renewalBaseDate=/^\d{4}-\d{2}-\d{2}$/.test(currentContractEnd)&&currentContractEnd>String(state.date)
    ?currentContractEnd:String(state.date);
  player.contractUntil=tfTransferContractEndDate(renewalBaseDate,years);
  player.contractRole=role;
  player.contractSignedDate=state.date;
  player.lastContractRenewalDate=state.date;
  player.freeAgent=false;
  refreshPlayerMarketValue(player);
  if(!Array.isArray(player.transferHistory))player.transferHistory=[];
  const event={date:state.date,from:club.name,to:club.name,fee:0,type:'Продление контракта',weeklyWage:wage,contractUntil:player.contractUntil};
  player.transferHistory.push(event);
  player.transferHistory=player.transferHistory.slice(-12);
  state.transferLog.push({date:state.date,player:player.name,playerId:player.id,from:club.name,to:club.name,fee:0,type:'Продление контракта',weeklyWage:wage,contractUntil:player.contractUntil});
  state.transferLog=state.transferLog.slice(-200);
  worldNewsAdd({id:'renewal-'+player.id+'-'+state.date,date:state.date,type:'transfer',category:'КОНТРАКТЫ',
    title:'Новый контракт: '+player.name,
    summary:player.name+' продлил соглашение с '+club.name+' до '+fmtDate(player.contractUntil)+'. Зарплата: '+tfTransferMoney(wage)+'/нед.'});
  if(offer){offer.status='accepted';offer.resolvedDate=state.date;offer.weeklyWage=wage;offer.contractYears=years;offer.contractRole=role;offer.previousContractUntil=oldContract;}
  save();
  return true;
}
function tfTransferOpenRenewal(id){
  ensureTransferState();
  const player=state.players.find(function(item){return item.id===id&&item.clubId===state.managedClubId&&!item.retired;});
  if(!player||player.loanParentClubId||tfTransferIsFreeAgent(player)){
    tfTransferFeedback('Продлить можно только действующий контракт футболиста нашего клуба.','warning');return;
  }
  const required=tfTransferRequiredWage(player,state.managedClubId);
  const maxWage=tfTransferMaximumWeeklyWage(player);
  if(required>maxWage){
    tfTransferFeedback('Финансовые условия клуба пока не позволяют выполнить ожидания игрока.','error');return;
  }
  const expectation=tfTransferExpectedRole(player,state.managedClubId);
  const defaultWage=Math.min(maxWage,Math.round(required*1.04));
  const options=['prospect','rotation','regular','key','star'].map(function(role){
    return'<option value="'+role+'" '+(role===expectation.role?'selected':'')+'>'+tfTransferRoleLabel(role)+'</option>';
  }).join('');
  const years=Number(player.age)<=23?4:Number(player.age)>=30?2:3;
  const html='<div class="tf-transfer-modal"><h3>Переговоры о продлении</h3>'+
    '<p>'+esc(player.name)+' · '+esc(tfTransferRoleLabel(expectation.role))+'</p>'+
    '<div class="tf-offer-summary"><div><small>Текущая зарплата</small><b>'+tfTransferMoney(player.weeklyWage||0)+'/нед.</b></div>'+
    '<div><small>Ожидания игрока</small><b>'+tfTransferMoney(required)+'/нед.</b></div>'+
    '<div><small>Контракт до</small><b>'+(player.contractUntil?fmtDate(player.contractUntil):'—')+'</b></div></div>'+
    '<label for="tfTransferContractWage">Новая зарплата в неделю (€)</label>'+
    '<input id="tfTransferContractWage" type="number" min="100" max="'+maxWage+'" step="100" value="'+defaultWage+'">'+
    '<label for="tfTransferContractYears">Новый срок контракта</label>'+
    '<select id="tfTransferContractYears"><option value="1">1 год</option><option value="2">2 года</option><option value="3" '+(years===3?'selected':'')+'>3 года</option><option value="4" '+(years===4?'selected':'')+'>4 года</option><option value="5">5 лет</option></select>'+
    '<label for="tfTransferContractRole">Роль в команде</label><select id="tfTransferContractRole">'+options+'</select>'+
    '<p class="muted" style="font-size:8px">Игрок оценивает зарплату, длительность соглашения и своё место в команде. Агент может запросить улучшенные условия.</p>'+
    '<div class="tf-offer-actions"><button type="button" class="secondary" id="tfTransferRenewCancel">Отмена</button>'+
    '<button type="button" id="tfTransferRenewSend">Предложить продление</button></div></div>';
  modal(html);
  $('tfTransferRenewCancel').onclick=function(){$('modal').classList.remove('open')};
  $('tfTransferRenewSend').onclick=function(){tfTransferSubmitRenewal(player.id)};
}
function tfTransferSubmitRenewal(id){
  ensureTransferState();
  const player=state.players.find(function(item){return item.id===id&&item.clubId===state.managedClubId&&!item.retired;});
  if(!player||player.loanParentClubId||tfTransferIsFreeAgent(player))return;
  const wage=Math.round(Number($('tfTransferContractWage')&&$('tfTransferContractWage').value));
  const years=clamp(Math.round(Number($('tfTransferContractYears')&&$('tfTransferContractYears').value)||3),1,5);
  const role=String($('tfTransferContractRole')&&$('tfTransferContractRole').value||'rotation');
  const required=tfTransferRequiredWage(player,state.managedClubId);
  const expected=tfTransferExpectedRole(player,state.managedClubId);
  const offeredRole=tfTransferRoleScore(role);
  const maxWage=tfTransferMaximumWeeklyWage(player);
  if(!Number.isFinite(wage)||wage<100||wage>maxWage){
    tfTransferFeedback('Зарплата должна быть в пределах возможностей клуба: до '+tfTransferMoney(maxWage)+' в неделю.','error');return;
  }
  const ratio=wage/Math.max(1,required);
  if(offeredRole>=expected.score&&ratio>=.96){
    const success=tfTransferApplyRenewal(player,{weeklyWage:wage,years:years,role:role});
    if(success){$('modal').classList.remove('open');renderTransfers();tfTransferFeedback('Новый контракт согласован с '+player.name+'.','');}
    else tfTransferFeedback('Не удалось оформить продление. Проверь статус игрока и бюджет зарплат.','error');
    return;
  }
  if(offeredRole>=expected.score-1&&ratio>=.82){
    const offer={id:'renewal-'+player.id+'-'+state.date+'-'+(state.transferOffers.length+1),date:state.date,
      playerId:player.id,playerName:player.name,fromClubId:state.managedClubId,fromClub:myClub().name,
      toClubId:state.managedClubId,fee:0,acceptedFee:0,status:'renewal-counter',dealType:'renewal',
      playerCounterWage:Math.min(maxWage,Math.ceil(required*1.04/100)*100),
      playerCounterRole:expected.role,playerCounterYears:Math.max(2,years)};
    state.transferOffers.push(offer);
    save();$('modal').classList.remove('open');renderTransfers();
    tfTransferFeedback('Агент '+player.name+' просит '+tfTransferMoney(offer.playerCounterWage)+'/нед. и роль «'+tfTransferRoleLabel(offer.playerCounterRole)+'».','warning');
    return;
  }
  player.morale=clamp(Number(player.morale||70)-3,20,100);
  player.lastRenewalRejectedDate=state.date;
  save();$('modal').classList.remove('open');renderTransfers();
  tfTransferFeedback('Игрок отклонил условия продления контракта. Его мораль немного снизилась.','error');
}
function tfTransferAcceptRenewalCounter(id){
  ensureTransferState();
  const offer=state.transferOffers.find(function(item){return item.id===id&&item.status==='renewal-counter';});
  if(!offer)return;
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  if(!player||player.clubId!==state.managedClubId||player.loanParentClubId||player.retired||tfTransferIsFreeAgent(player)){
    offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();
    tfTransferFeedback('Продление больше недоступно: изменился статус футболиста.','error');return;
  }
  const success=tfTransferApplyRenewal(player,{weeklyWage:offer.playerCounterWage,years:offer.playerCounterYears||3,role:offer.playerCounterRole||'rotation'},offer);
  if(success){renderTransfers();transferViewMode='activity';renderTransfers();tfTransferFeedback('Условия агента приняты. Контракт продлён.','');}
  else tfTransferFeedback('Не удалось принять условия продления.','error');
}
function tfTransferRenderMySquad(){
  ensureTransferState();
  const players=state.players.filter(function(player){return player.clubId===state.managedClubId&&!player.retired&&!player.isAcademyPlayer;})
    .slice().sort(function(a,b){return Number(b.ca||0)-Number(a.ca||0);});
  $('transferGrid').innerHTML=players.map(function(player){
    const status=player.loanParentClubId?'Аренда до '+fmtDate(player.loanUntil):player.listed?'Выставлен на трансфер':'В составе';
    const renew= !player.loanParentClubId&&!tfTransferIsFreeAgent(player)&&tfTransferDaysLeft(player)<=730
      ?'<button type="button" class="renew" data-tf-renew-contract="'+esc(player.id)+'">Продлить контракт</button>':'';
    return'<article class="tf-transfer-squad-row"><div><button type="button" class="tf-transfer-squad-player-name" data-tf-profile="'+esc(player.id)+'">'+esc(player.name)+'</button><small>'+esc((player.positions||[]).join(' / '))+' · '+Number(player.age||0)+' лет · CA '+Number(player.ca||0)+'</small><small>'+esc(status)+'</small></div>'+
      '<div><b>'+tfTransferMoney(tfTransferMarketValue(player))+'</b>'+renew+'<button type="button" data-tf-list-player="'+esc(player.id)+'" '+(player.loanParentClubId?'disabled':'')+'>'+(player.listed?'Снять с рынка':'Выставить')+'</button></div></article>';
  }).join('')||'<div class="tf-transfer-empty">В составе пока нет футболистов.</div>';
  $('transferGrid').querySelectorAll('[data-tf-profile]').forEach(function(button){
    button.onclick=function(){tfTransferPlayerProfile(button.dataset.tfProfile)};
  });
  $('transferGrid').querySelectorAll('[data-tf-list-player]').forEach(function(button){
    button.onclick=function(){tfTransferSetListing(button.dataset.tfListPlayer)};
  });
  $('transferGrid').querySelectorAll('[data-tf-renew-contract]').forEach(function(button){
    button.onclick=function(){tfTransferOpenRenewal(button.dataset.tfRenewContract)};
  });
}
function tfTransferAcceptIncoming(id){
  ensureTransferState();
  const offer=state.transferOffers.find(function(item){return item.id===id&&item.status==='incoming';});
  if(!offer)return;
  if(!tfTransferWindowOpenForDate(state.date)){
    tfTransferFeedback('Трансферное окно закрыто. Предложение ИИ больше нельзя принять.','warning');return;
  }
  const player=state.players.find(function(item){return item.id===offer.playerId;});
  const buyer=clubById.get(offer.fromClubId);
  if(!player||player.isAcademyPlayer||player.clubId!==state.managedClubId||!buyer||player.loanParentClubId){
    offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();
    tfTransferFeedback('Переход больше недоступен: изменилась ситуация игрока.','error');return;
  }
  const roster=state.players.filter(function(item){return item.clubId===state.managedClubId&&!item.retired&&!item.isAcademyPlayer;});
  if(roster.length<=18){
    tfTransferFeedback('Нельзя продавать игрока: в клубе должно остаться не менее 18 футболистов.','warning');return;
  }
  const fee=Math.round(Number(offer.fee)||0),budget=Number(state.transferAI.clubBudgets[buyer.id])||0;
  const buyerRoster=state.players.filter(function(item){return item.clubId===buyer.id&&!item.retired&&!item.isAcademyPlayer;}).length;
  const financeCanBuy=typeof tfClubFinanceCanBuy!=='function'||tfClubFinanceCanBuy(buyer,player,fee);
  if(!tfTransferWindowOpenForDate(state.date)||fee<=0||budget<fee||buyerRoster>=28||roster.length<=18||!financeCanBuy)return;
  const formerWeeklyWage=Math.max(0,Number(player.weeklyWage)||0);
  const buyerFinancials=estimatePlayerFinancials(player.ca,player.pa,player.age,buyer);
  if(typeof tfClubFinanceRecordTransfer==='function')tfClubFinanceRecordTransfer(buyer.id,-fee,player,Math.max(0,Number(buyerFinancials.weeklyWage)||0)*52);
  else state.transferAI.clubBudgets[buyer.id]=budget-fee;
  state.cash+=fee;
  financePost(state.date,'Трансферы','Продажа игрока: '+player.name,fee);
  const oldName=myClub().name;
  player.clubId=buyer.id;player.clubName=buyer.name;player.listed=false;
  player.weeklyWage=buyerFinancials.weeklyWage;
  player.marketValue=buyerFinancials.marketValue;
  player.contractUntil=tfTransferContractEndDate(state.date,3);
  player.freeAgent=false;
  if(!Array.isArray(player.transferHistory))player.transferHistory=[];
  player.transferHistory.push({date:state.date,from:oldName,to:buyer.name,fee:fee,type:'Продажа'});
  player.transferHistory=player.transferHistory.slice(-12);
  state.transferLog.push({date:state.date,player:player.name,playerId:player.id,from:oldName,to:buyer.name,fromClubId:state.managedClubId,toClubId:buyer.id,fee:fee,type:'Продажа'});
  state.transferLog=state.transferLog.slice(-200);
  offer.status='accepted';offer.resolvedDate=state.date;offer.acceptedFee=fee;
  worldNewsAdd({id:'sale-'+offer.id,date:state.date,type:'transfer',category:'ТРАНСФЕРЫ',
    title:'Продажа согласована: '+player.name,summary:oldName+' → '+buyer.name+' · '+tfTransferMoney(fee)+'.'});
  save();renderTransfers();tfTransferFeedback('Продажа завершена. Средства зачислены в трансферный фонд.');
}
function tfTransferRejectIncoming(id){
  const offer=state.transferOffers.find(function(item){return item.id===id&&item.status==='incoming';});
  if(!offer)return;
  offer.status='rejected';offer.resolvedDate=state.date;save();renderTransfers();
  tfTransferFeedback('Предложение '+offer.fromClub+' по игроку отклонено.');
}
function tfTransferProcessAI(date,statePrepared,deferSave){
  if(!statePrepared)ensureTransferState();
  const value=String(date||state.date);
  if(new Date(value+'T12:00:00Z').getUTCDay()!==1||!tfTransferWindowOpenForDate(value)||state.transferAI.lastProcessedDate===value)return 0;
  state.transferAI.lastProcessedDate=value;
  let changed=0,completedTransfers=0;

  // One pass over the global database replaces per-player, per-club roster scans.
  const rosterStats=tfTransferBuildRosterStats(state.players,false);
  const ownListed=state.players.filter(function(player){
    return player&&player.clubId===state.managedClubId&&player.listed&&!player.retired&&!player.isAcademyPlayer&&!player.loanParentClubId;
  });
  const activeIncoming=state.transferOffers.some(function(offer){return offer.status==='incoming';});
  if(ownListed.length&&!activeIncoming&&(hash(value+':managed-incoming')%3===0)){
    const player=ownListed.slice().sort(function(a,b){return Number(a.ca||0)-Number(b.ca||0);})[0];
    const askingFee=player?Math.round(tfTransferMarketValue(player)*(.86+(hash(player.id+value)%9)/100)):0;
    const buyers=player?W.clubs.filter(function(club){
      if(club.id===state.managedClubId)return false;
      const roster=rosterStats.get(club.id);
      const report=tfTransferGetClubScoutReport(club.id,player.id);
      const affordable=typeof tfClubFinanceCanBuy!=='function'||tfClubFinanceCanBuy(club,player,askingFee);
      return (roster?roster.count:0)<28&&affordable&&report&&report.stage==='final';
    }).sort(function(a,b){return Number(b.reputation||0)-Number(a.reputation||0);}):[];
    if(player&&buyers.length){
      const buyer=buyers[hash(value+player.id)%buyers.length];
      const fee=askingFee;
      state.transferOffers.push({id:'incoming-'+player.id+'-'+value,date:value,playerId:player.id,playerName:player.name,
        fromClubId:buyer.id,fromClub:buyer.name,toClubId:state.managedClubId,fee:fee,status:'incoming',dealType:'sale'});
      changed++;
    }
  }

  const touched=new Set();
  const daysLeftByPlayer=new Map();
  const candidates=state.players.filter(function(player){
    if(!player||!player.clubId||player.clubId===state.managedClubId||player.retired||player.isAcademyPlayer||player.loanParentClubId||tfTransferIsFreeAgent(player))return false;
    const seller=clubById.get(player.clubId);
    if(!seller)return false;
    const roster=rosterStats.get(player.clubId);
    if(!roster||roster.count<=18)return false;
    const daysLeft=tfTransferDaysLeft(player,value);
    daysLeftByPlayer.set(player,daysLeft);
    return player.listed||daysLeft<=365||
      (Number(player.age)>=30&&Number(player.ca||0)<Number(seller.strength||0)*1.08);
  }).sort(function(a,b){
    const priorityA=(a.listed?0:1)+Math.max(0,daysLeftByPlayer.get(a)||0)/10000;
    const priorityB=(b.listed?0:1)+Math.max(0,daysLeftByPlayer.get(b)||0)/10000;
    return priorityA-priorityB;
  });

  for(const player of candidates){
    if(changed>=3)break;
    const seller=clubById.get(player.clubId);
    if(!seller||touched.has(seller.id))continue;
    const fair=tfTransferMarketValue(player);
    if(fair<=0)continue;
    const buyers=W.clubs.filter(function(club){
      if(club.id===seller.id||club.id===state.managedClubId||touched.has(club.id))return false;
      const roster=rosterStats.get(club.id);
      if(!roster||roster.count>=28)return false;
      const budget=Number(state.transferAI.clubBudgets[club.id])||0;
      const affordable=typeof tfClubFinanceCanBuy!=='function'||tfClubFinanceCanBuy(club,player,Math.round(fair*.78));
      if(budget<fair*.55||!affordable)return false;
      const scoutReport=tfTransferGetClubScoutReport(club.id,player.id);
      if(!scoutReport||scoutReport.stage!=='final'||scoutReport.recommendation==='Игрок с небольшим резервом развития')return false;
      const observedCA=Math.round((Number(scoutReport.currentAbility.min||0)+Number(scoutReport.currentAbility.max||0))/2);
      if(observedCA>Number(club.strength||0)+28)return false;
      const group=roster.groups.get(player.group)||{count:0,totalCA:0};
      const average=group.count?group.totalCA/group.count:0;
      return group.count<9||average<observedCA-2;
    }).sort(function(a,b){
      const da=Math.abs(Number(a.strength||0)-Number(player.ca||0));
      const db=Math.abs(Number(b.strength||0)-Number(player.ca||0));
      return da-db;
    });
    if(!buyers.length)continue;
    const buyer=buyers[hash(value+':'+player.id+':buyer')%buyers.length];
    const fee=Math.round(fair*(player.listed?.84:.78));
    const budget=Number(state.transferAI.clubBudgets[buyer.id])||0;
    const financials=estimatePlayerFinancials(player.ca,player.pa,player.age,buyer);
    const affordable=typeof tfClubFinanceCanBuy!=='function'||tfClubFinanceCanBuy(buyer,player,fee);
    if(budget<fee||!affordable)continue;
    const oldWeeklyWage=Math.max(0,Number(player.weeklyWage)||0);
    if(typeof tfClubFinanceRecordTransfer==='function'){
      tfClubFinanceRecordTransfer(buyer.id,-fee,player,Math.max(0,Number(financials.weeklyWage)||0)*52);
      tfClubFinanceRecordTransfer(seller.id,fee,player,-oldWeeklyWage*52);
    }else{
      state.transferAI.clubBudgets[buyer.id]=budget-fee;
      state.transferAI.clubBudgets[seller.id]=(Number(state.transferAI.clubBudgets[seller.id])||0)+fee;
    }
    const oldName=seller.name;
    player.clubId=buyer.id;player.clubName=buyer.name;player.listed=false;player.freeAgent=false;
    player.marketValue=financials.marketValue;player.weeklyWage=financials.weeklyWage;
    player.contractUntil=tfTransferContractEndDate(value,Number(player.age)<=23?4:3);
    if(!Array.isArray(player.transferHistory))player.transferHistory=[];
    player.transferHistory.push({date:value,from:oldName,to:buyer.name,fee:fee,type:'Трансфер'});
    player.transferHistory=player.transferHistory.slice(-12);
    state.transferLog.push({date:value,player:player.name,playerId:player.id,from:oldName,to:buyer.name,fee:fee,type:'Переход ИИ'});
    state.transferLog=state.transferLog.slice(-200);
    worldNewsAdd({id:'ai-transfer-'+player.id+'-'+value,date:value,type:'transfer',category:'ТРАНСФЕРЫ',
      title:'Сделка на трансферном рынке: '+player.name,summary:oldName+' → '+buyer.name+' · '+tfTransferMoney(fee)+'.'});
    touched.add(seller.id);touched.add(buyer.id);changed++;completedTransfers++;
  }
  if(changed&&!deferSave){
    if(completedTransfers&&typeof tfClubFinanceEnsureWorld==='function')tfClubFinanceEnsureWorld(true);
    save();
    if($('page-transfers')&&$('page-transfers').classList.contains('active'))renderTransfers();
  }
  return changed;
}
function processTransferMarket(date,deferSave){
  ensureTransferState();
  const activeAssignments=(state.scouting.assignments||[]).some(function(task){return task&&task.status==='active';});
  const lookupIndexes=activeAssignments?tfTransferBuildLookupIndexes():null;
  const reports=tfTransferAdvanceScouting(date,true,lookupIndexes,true);
  const scheduled=tfTransferScheduleAIScouting(date,true,true);
  const returned=tfTransferReturnLoans(date,true);
  const expired=tfTransferProcessContractExpiries(date,true,true);
  const moved=tfTransferProcessAI(date,true,true);
  if((returned||expired||moved)&&typeof tfClubFinanceEnsureWorld==='function'){
    tfClubFinanceEnsureWorld(true);
  }
  const changed=reports+scheduled+returned+expired+moved;
  if(changed&&!deferSave&&typeof save==='function')save();
  if(changed&&!deferSave&&$('page-transfers')&&$('page-transfers').classList.contains('active'))renderTransfers();
  return returned+expired+moved;
}
function tfTransferGetMyOutgoingOffers(){
  const managedId=String(state.managedClubId||'');
  return (Array.isArray(state.transferOffers)?state.transferOffers:[]).filter(function(offer){
    return offer&&String(offer.toClubId||'')===managedId&&String(offer.fromClubId||'')!==managedId&&
      ['transfer','loan'].includes(String(offer.dealType||''))&&offer.status!=='incoming';
  }).slice().sort(function(a,b){return String(b.date||'').localeCompare(String(a.date||''));});
}
function tfTransferGetMyDepartures(){
  const managedId=String(state.managedClubId||''),club=myClub(),clubName=String(club&&club.name||'');
  return (Array.isArray(state.transferLog)?state.transferLog:[]).filter(function(item){
    if(!item)return false;
    if(item.fromClubId!==undefined&&item.fromClubId!==null&&item.fromClubId!=='')
      return String(item.fromClubId)===managedId&&String(item.toClubId||'')!==managedId;
    return !!clubName&&String(item.from||'')===clubName&&String(item.to||'')!==clubName&&item.type!=='Продление контракта';
  }).slice().reverse();
}
function tfTransferOfferStatusLabel(offer){
  const status=String(offer&&offer.status||''),hold=tfTransferNegotiationHoldMessage(offer);
  if(hold){
    if(status==='counter')return'Ожидает открытия трансферного окна';
    if(status==='player-counter')return'Условия игрока · ждём открытия окна';
    if(status==='player-negotiation')return'Клуб согласен · ждём открытия окна';
  }
  const labels={pending:'Отправлено · ждём ответ','pending-loan':'Ожидает решения по аренде',counter:'Клуб прислал встречную цену',
    'player-negotiation':'Клуб согласен · личный контракт','player-counter':'Игрок выдвинул условия',accepted:'Сделка завершена',
    rejected:'Клуб отклонил предложение','player-rejected':'Игрок отказался'};
  return labels[status]||'Переговоры';
}
function tfTransferRenderMyOffers(){
  ensureTransferState();
  const panel=$('transferActivity'),offers=tfTransferGetMyOutgoingOffers();
  if(!panel)return;
  let html='<div class="tf-transfer-management-head"><div><h3>Мои предложения</h3><p>Все отправленные нами заявки на покупку и аренду, ответы клубов и решения футболистов.</p></div><b>'+offers.length+'</b></div>';
  html+=offers.length?offers.map(function(offer){
    const player=state.players.find(function(item){return item.id===offer.playerId;});
    const isPlayerCounter=offer.status==='player-counter',isClubCounter=offer.status==='counter',isPlayerNegotiation=offer.status==='player-negotiation';
    const windowHold=tfTransferNegotiationHoldMessage(offer);
    const canAccept=isPlayerCounter?tfTransferCanNegotiate(player)&&Number(offer.acceptedFee)<=Number(state.cash):isClubCounter?tfTransferCanNegotiate(player)&&Number(state.cash)>=Number(offer.counterFee):false;
    let details='Предложено: '+tfTransferMoney(offer.fee||0);
    if(isClubCounter)details+=' · Встречная цена: '+tfTransferMoney(offer.counterFee||0);
    if(isPlayerCounter)details+=' · Зарплата: '+tfTransferMoney(offer.playerCounterWage||0)+'/нед.';
    if(offer.acceptedFee&&offer.status==='accepted')details+=' · Сумма сделки: '+tfTransferMoney(offer.acceptedFee);
    const actions=[];
    if(isClubCounter)actions.push('<button type="button" data-tf-counter-accept="'+esc(offer.id)+'" '+(canAccept?'':'disabled')+'>Принять цену</button>');
    if(isPlayerCounter)actions.push('<button type="button" data-tf-counter-accept="'+esc(offer.id)+'" '+(canAccept?'':'disabled')+'>Принять условия</button>');
    if(isPlayerNegotiation)actions.push('<button type="button" data-tf-player-continue="'+esc(offer.id)+'" '+(windowHold?'disabled title="'+esc(windowHold)+'"':'')+'>Продолжить контракт</button>');
    if(isClubCounter||isPlayerCounter)actions.push('<button type="button" class="reject" data-tf-counter-reject="'+esc(offer.id)+'">Отклонить</button>');
    if(player)actions.push('<button type="button" class="secondary" data-tf-my-offer-profile="'+esc(player.id)+'">Досье</button>');
    const statusClass=offer.status==='accepted'?'success':offer.status==='rejected'||offer.status==='player-rejected'?'negative':isClubCounter||isPlayerCounter?'counter':'pending';
    return'<article class="tf-transfer-activity-card tf-transfer-outgoing-card"><div class="tf-transfer-outgoing-main"><strong>'+esc(offer.playerName||player&&player.name||'Футболист')+'</strong>'+
      '<small>'+esc(offer.dealType==='loan'?'Аренда':'Покупка')+' · '+esc(offer.fromClub||'Клуб не указан')+' · '+fmtDate(offer.date)+'</small>'+
      '<p>'+details+'</p><span class="tf-transfer-outgoing-status '+statusClass+'">'+esc(tfTransferOfferStatusLabel(offer))+'</span></div>'+
      (windowHold?'<small class="tf-transfer-window-hold">'+esc(windowHold)+'</small>':'')+
      (actions.length?'<div class="tf-transfer-activity-actions">'+actions.join('')+'</div>':'')+'</article>';
  }).join(''):'<div class="tf-transfer-empty">Ты ещё не отправлял предложения. Выбери футболиста на рынке и нажми «Купить» или «Аренда».</div>';
  panel.innerHTML=html;
  panel.querySelectorAll('[data-tf-player-continue]').forEach(function(button){
    button.onclick=function(){const offer=state.transferOffers.find(function(item){return item.id===button.dataset.tfPlayerContinue&&item.status==='player-negotiation';});if(offer)tfTransferOpenPlayerContract(offer);};
  });
  panel.querySelectorAll('[data-tf-counter-accept]').forEach(function(button){
    button.onclick=function(){const offer=state.transferOffers.find(function(item){return item.id===button.dataset.tfCounterAccept;});
      if(offer&&offer.status==='player-counter')tfTransferAcceptPlayerCounter(offer.id);else if(offer)tfTransferAcceptCounter(offer.id);};
  });
  panel.querySelectorAll('[data-tf-counter-reject]').forEach(function(button){button.onclick=function(){tfTransferRejectCounter(button.dataset.tfCounterReject);};});
  panel.querySelectorAll('[data-tf-my-offer-profile]').forEach(function(button){button.onclick=function(){tfTransferPlayerProfile(button.dataset.tfMyOfferProfile);};});
}
function tfTransferRenderDepartures(){
  ensureTransferState();
  const panel=$('transferActivity'),items=tfTransferGetMyDepartures();
  if(!panel)return;
  const labels={'Продажа':'Продажа игрока','Переход ИИ':'Переход из клуба','Трансфер':'Переход','Возврат из аренды':'Возврат в родной клуб','Истечение контракта':'Уход свободным агентом'};
  let html='<div class="tf-transfer-management-head"><div><h3>Уходы игроков</h3><p>Подтверждённые уходы из нашего клуба: продажи, возвраты после аренды и завершение контрактов.</p></div><b>'+items.length+'</b></div>';
  html+=items.length?items.map(function(item){
    const type=labels[String(item.type||'')]||String(item.type||'Уход из клуба'),destination=String(item.to||'Новый клуб не указан');
    return'<article class="tf-transfer-activity-card tf-transfer-departure-card"><div><strong>'+esc(item.player||'Футболист')+'</strong>'+
      '<small>'+esc(type)+' · '+fmtDate(item.date)+' · '+esc(destination)+'</small><p>'+esc(item.from||myClub().name)+' → '+esc(destination)+'</p></div>'+
      '<span class="state">'+tfTransferMoney(item.fee||0)+'</span></article>';
  }).join(''):'<div class="tf-transfer-empty">Пока никто не покинул наш клуб. Подтверждённые продажи и другие уходы появятся здесь автоматически.</div>';
  panel.innerHTML=html;
}
function tfTransferRenderActivity(){
  ensureTransferState();
  const incoming=state.transferOffers.filter(function(item){return item.status==='incoming';}).slice().reverse();
  const pendingContracts=state.transferOffers.filter(function(item){return item.status==='player-negotiation';}).slice().reverse();
  const counters=state.transferOffers.filter(function(item){return item.status==='counter'||item.status==='player-counter'||item.status==='renewal-counter';}).slice().reverse();
  const recentOffers=state.transferOffers.filter(function(item){return ['accepted','rejected','player-rejected'].includes(item.status);}).slice(-10).reverse();
  const completed=state.transferLog.slice(-10).reverse();
  let html='';
  html+='<h3>Предложения по нашим игрокам · '+incoming.length+'</h3>';
  html+=incoming.length?incoming.map(function(offer){
    const hold=!tfTransferWindowOpenForDate(state.date)?tfTransferWindowHoldMessage(state.date):'';
    return'<article class="tf-transfer-activity-card"><div><strong>'+esc(offer.playerName)+'</strong>'+
      '<small>'+esc(offer.fromClub)+' · '+fmtDate(offer.date)+'</small><p>Предложение: '+tfTransferMoney(offer.fee)+'.</p>'+
      (hold?'<small class="tf-transfer-window-hold">'+esc(hold)+'</small>':'')+'</div>'+
      '<div class="tf-transfer-activity-actions"><button type="button" data-tf-incoming-accept="'+esc(offer.id)+'" '+(hold?'disabled title="'+esc(hold)+'"':'')+'>Принять</button>'+
      '<button type="button" class="reject" data-tf-incoming-reject="'+esc(offer.id)+'">Отклонить</button></div></article>';
  }).join(''):'<div class="tf-transfer-empty">Входящих предложений по нашим футболистам пока нет. Выставь игрока на рынок во вкладке «Мой состав».</div>';
  html+='<h3>Личные контракты · '+pendingContracts.length+'</h3>';
  html+=pendingContracts.length?pendingContracts.map(function(offer){
    const player=state.players.find(function(item){return item.id===offer.playerId;}),hold=player&&!tfTransferCanNegotiate(player)?tfTransferWindowHoldMessage(state.date):'';
    return'<article class="tf-transfer-activity-card"><div><strong>'+esc(offer.playerName)+'</strong><small>Клуб согласовал сумму '+tfTransferMoney(offer.acceptedFee)+'. Нужно завершить переговоры с игроком.</small>'+
      (hold?'<small class="tf-transfer-window-hold">'+esc(hold)+'</small>':'')+'</div><div class="tf-transfer-activity-actions"><button type="button" data-tf-player-continue="'+esc(offer.id)+'" '+(hold?'disabled title="'+esc(hold)+'"':'')+'>Продолжить</button></div></article>';
  }).join(''):'<div class="tf-transfer-empty">Нет ожидающих личных контрактов.</div>';
  html+='<h3>Встречные предложения · '+counters.length+'</h3>';
  html+=counters.length?counters.map(function(offer){
    const playerCounter=offer.status==='player-counter';
    const renewalCounter=offer.status==='renewal-counter';
    const player=state.players.find(function(p){return p.id===offer.playerId;}),hold=!renewalCounter&&player&&!tfTransferCanNegotiate(player)?tfTransferWindowHoldMessage(state.date):'';
    const canAccept=renewalCounter?true:playerCounter
      ?tfTransferCanNegotiate(player)&&Number(offer.acceptedFee)<=Number(state.cash)
      :tfTransferCanNegotiate(player)&&Number(state.cash)>=Number(offer.counterFee);
    return'<article class="tf-transfer-activity-card"><div><strong>'+esc(offer.playerName)+'</strong>'+
      '<small>'+esc(offer.fromClub)+' · наше предложение '+tfTransferMoney(offer.fee)+'</small>'+
      '<p>'+(renewalCounter?'Футболист просит продление на '+(offer.playerCounterYears||3)+' г. · '+tfTransferMoney(offer.playerCounterWage)+'/нед. · '+esc(tfTransferRoleLabel(offer.playerCounterRole)):playerCounter?'Агент просит '+tfTransferMoney(offer.playerCounterWage)+'/нед. · '+esc(tfTransferRoleLabel(offer.playerCounterRole)):'Клуб запрашивает '+tfTransferMoney(offer.counterFee))+'.</p>'+
      (hold?'<small class="tf-transfer-window-hold">'+esc(hold)+'</small>':'')+'</div>'+
      '<div class="tf-transfer-activity-actions"><button type="button" data-tf-counter-accept="'+esc(offer.id)+'" '+(canAccept?'':'disabled title="'+esc(hold||'Недостаточно средств или переговоры недоступны')+'"')+'>Принять</button>'+
      '<button type="button" class="reject" data-tf-counter-reject="'+esc(offer.id)+'">Отклонить</button></div></article>';
  }).join(''):'<div class="tf-transfer-empty">Нет встречных предложений.</div>';
  html+='<h3>Последние переговоры</h3>';
  html+=recentOffers.length?recentOffers.map(function(offer){
    const status=offer.status==='accepted'?'Принято':offer.status==='player-rejected'?'Игрок отказался':'Отклонено';
    return'<article class="tf-transfer-activity-card"><div><strong>'+esc(offer.playerName)+'</strong>'+
      '<small>'+esc(offer.fromClub)+' · '+fmtDate(offer.date)+'</small>'+
      '<p>Предложение: '+tfTransferMoney(offer.fee)+(offer.acceptedFee?' · Сделка: '+tfTransferMoney(offer.acceptedFee):'')+'</p></div>'+
      '<span class="state">'+status+'</span></article>';
  }).join(''):'<div class="tf-transfer-empty">История переговоров появится после первых предложений.</div>';
  html+='<h3>Завершённые сделки</h3>';
  html+=completed.length?completed.map(function(item){
    return'<article class="tf-transfer-activity-card"><div><strong>'+esc(item.player)+'</strong>'+
      '<small>'+esc(item.from)+' → '+esc(item.to)+' · '+fmtDate(item.date)+' · '+esc(item.type||'Трансфер')+'</small></div>'+
      '<span class="state">'+tfTransferMoney(item.fee)+'</span></article>';
  }).join(''):'<div class="tf-transfer-empty">Пока нет завершённых трансферов.</div>';
  $('transferActivity').innerHTML=html;
  $('transferActivity').querySelectorAll('[data-tf-player-continue]').forEach(function(button){
    button.onclick=function(){const offer=state.transferOffers.find(function(item){return item.id===button.dataset.tfPlayerContinue&&item.status==='player-negotiation';});if(offer)tfTransferOpenPlayerContract(offer)};
  });
  $('transferActivity').querySelectorAll('[data-tf-counter-accept]').forEach(function(button){
    button.onclick=function(){
      const offer=state.transferOffers.find(function(item){return item.id===button.dataset.tfCounterAccept;});
      if(offer&&offer.status==='renewal-counter')tfTransferAcceptRenewalCounter(offer.id);
      else if(offer&&offer.status==='player-counter')tfTransferAcceptPlayerCounter(offer.id);
      else tfTransferAcceptCounter(button.dataset.tfCounterAccept);
    };
  });
  $('transferActivity').querySelectorAll('[data-tf-counter-reject]').forEach(function(button){
    button.onclick=function(){tfTransferRejectCounter(button.dataset.tfCounterReject)};
  });
  $('transferActivity').querySelectorAll('[data-tf-incoming-accept]').forEach(function(button){
    button.onclick=function(){tfTransferAcceptIncoming(button.dataset.tfIncomingAccept)};
  });
  $('transferActivity').querySelectorAll('[data-tf-incoming-reject]').forEach(function(button){
    button.onclick=function(){tfTransferRejectIncoming(button.dataset.tfIncomingReject)};
  });
}
function renderTransfers(){
  ensureTransferState();
  const search=($('transferSearch').value||'').trim().toLowerCase();
  const position=$('transferPosition').value||'all';
  const focus=$('transferFocus').value||'all';
  const sort=$('transferSort').value||'value';
  const marketable=function(player){return player&&player.clubId!==state.managedClubId&&(player.listed||tfTransferIsFreeAgent(player)||tfTransferDaysLeft(player)<=365);};
  const listedCount=state.players.filter(marketable).length;
  const shortlistPlayers=state.players.filter(function(player){return state.transferShortlist.includes(player.id)&&marketable(player);});
  const activeCounters=state.transferOffers.filter(function(offer){return ['counter','player-counter','player-negotiation','renewal-counter','incoming'].includes(offer.status);}).length;
  const season=$('transferSeason'),windowTag=$('transferWindowTag');
  if(season)season.textContent=seasonLabel();
  if(windowTag){windowTag.textContent=isWindowOpen()?'ОКНО ОТКРЫТО':'ОКНО ЗАКРЫТО';windowTag.classList.toggle('closed',!isWindowOpen());}
  $('transferBudget').textContent=tfTransferMoney(state.cash);
  $('transferMarketCount').textContent=listedCount.toLocaleString('ru-RU');
  $('transferShortlistCount').textContent=shortlistPlayers.length.toLocaleString('ru-RU');
  $('transferNegotiationCount').textContent=activeCounters.toLocaleString('ru-RU');
  $('transferMyOffersTabCount').textContent=tfTransferGetMyOutgoingOffers().length.toLocaleString('ru-RU');
  $('transferDeparturesTabCount').textContent=tfTransferGetMyDepartures().length.toLocaleString('ru-RU');
  $('transferIncomingTabCount').textContent=state.transferOffers.filter(function(offer){return offer.status==='incoming';}).length.toLocaleString('ru-RU');
  $('transferMarketTabCount').textContent=listedCount.toLocaleString('ru-RU');
  $('transferShortlistTabCount').textContent=shortlistPlayers.length.toLocaleString('ru-RU');
  const windowMessage=isWindowOpen()
    ?'<strong>Трансферное окно открыто.</strong> Доступны постоянные переходы и аренды.'
    :'<strong>Трансферное окно закрыто.</strong> Можно изучать рынок и наблюдать за игроками; новые сделки откроются в январе или июле.';
  const hint=isWindowOpen()
    ?(Number(state.date.slice(5,7))===1?'Зимнее окно · до 31 января':'Летнее окно · до 31 августа')
    :'Следующее окно: '+(Number(state.date.slice(5,7))<7?'1 июля':'1 января')+' · свободных агентов можно подписывать без компенсации';
  $('transferStatus').innerHTML='<div>'+windowMessage+'</div><small>'+hint+'</small>';
  const market=state.players.filter(function(player){
    return player&&player.clubId!==state.managedClubId&&
      (transferViewMode==='shortlist'?state.transferShortlist.includes(player.id):marketable(player));
  }).filter(function(player){
    const haystack=[player.name,player.clubName,player.primaryPosition,player.nationality,(player.positions||[]).join(' ')].join(' ').toLowerCase();
    if(search&&!haystack.includes(search))return false;
    if(position!=='all'&&player.group!==position)return false;
    if(focus==='young'&&Number(player.age)>21)return false;
    const scoutReport=tfTransferGetScoutReport(player.id);if(focus==='recommended'&&(!scoutReport||scoutReport.stage!=='final'||scoutReport.recommendation!=='Высокий потенциал'))return false;
    if(focus==='affordable'&&tfTransferAskPrice(player)>Number(state.cash))return false;
    return true;
  });
  market.sort(function(a,b){
    if(sort==='valueDesc')return tfTransferMarketValue(b)-tfTransferMarketValue(a);
    if(sort==='ca')return Number(b.ca)-Number(a.ca);
    if(sort==='scouted'){const ar=tfTransferGetScoutReport(a.id),br=tfTransferGetScoutReport(b.id);return Number(br&&br.potential&&br.potential.min||0)-Number(ar&&ar.potential&&ar.potential.min||0);}
    if(sort==='age')return Number(a.age)-Number(b.age)||Number(b.ca)-Number(a.ca);
    if(sort==='contract')return tfTransferDaysLeft(a)-tfTransferDaysLeft(b);
    return tfTransferMarketValue(a)-tfTransferMarketValue(b);
  });
  document.querySelectorAll('.tf-transfer-tabs button').forEach(function(button){
    button.classList.toggle('active',button.dataset.transferView===transferViewMode);
  });
  const resultCount=$('transferResultCount'),resultHint=$('transferResultHint'),grid=$('transferGrid'),activity=$('transferActivity');
  const scoutingPanel=$('transferScouting');
  const toolbar=$('transferToolbar');
  if(toolbar)toolbar.hidden=!['market','shortlist'].includes(transferViewMode);
  if(typeof tfTransferEnsureScouting==='function')tfTransferEnsureScouting();
  if(transferViewMode==='offers'){
    grid.hidden=true;activity.hidden=false;if(scoutingPanel)scoutingPanel.hidden=true;
    resultCount.textContent='Мои предложения';resultHint.textContent='Исходящие предложения по трансферам и арендам, встречные условия и решения.';
    tfTransferRenderMyOffers();return;
  }
  if(transferViewMode==='departures'){
    grid.hidden=true;activity.hidden=false;if(scoutingPanel)scoutingPanel.hidden=true;
    resultCount.textContent='Уходы игроков';resultHint.textContent='Подтверждённые переходы из нашего клуба и завершение контрактов.';
    tfTransferRenderDepartures();return;
  }
  if(transferViewMode==='scouts'){
    grid.hidden=true;activity.hidden=true;if(scoutingPanel)scoutingPanel.hidden=false;
    resultCount.textContent='Скаутский отдел';resultHint.textContent='Скауты, текущие задания и готовые отчёты.';
    tfTransferRenderScouting();return;
  }
  if(scoutingPanel)scoutingPanel.hidden=true;
  if(transferViewMode==='activity'){
    grid.hidden=true;activity.hidden=false;resultCount.textContent='Предложения и история';
    resultHint.textContent='Входящие предложения, встречные цены, контракты, аренды и завершённые сделки.';
    tfTransferRenderActivity();return;
  }
  grid.hidden=false;activity.hidden=true;
  if(transferViewMode==='squad'){
    resultCount.textContent='Состав клуба · '+state.players.filter(function(p){return p.clubId===state.managedClubId&&!p.retired&&!p.isAcademyPlayer;}).length;
    resultHint.textContent='Выставляй игроков на рынок и рассматривай предложения других клубов.';
    tfTransferRenderMySquad();return;
  }
  const title=transferViewMode==='shortlist'?'В списке наблюдения':'Кандидаты на трансфер';
  resultCount.textContent=title+' · '+market.length;
  resultHint.textContent=transferViewMode==='shortlist'?'Список сохраняется в текущей карьере.':'Рынок показывает выставленных игроков и футболистов с приближающимся окончанием контракта.';
  grid.innerHTML=market.slice(0,120).map(function(player){return tfTransferCard(player,transferViewMode==='shortlist')}).join('')||
    '<div class="tf-transfer-empty">'+(transferViewMode==='shortlist'?'Список наблюдения пока пуст. Добавляй игроков кнопкой «Наблюдать».':'По заданным условиям кандидаты не найдены. Измени фильтры или сортировку.')+'</div>';
  grid.querySelectorAll('[data-tf-profile]').forEach(function(button){button.onclick=function(){tfTransferPlayerProfile(button.dataset.tfProfile)};});
  grid.querySelectorAll('[data-tf-watch]').forEach(function(button){button.onclick=function(){tfTransferToggleWatch(button.dataset.tfWatch)};});
  grid.querySelectorAll('[data-tf-scout]').forEach(function(button){button.onclick=function(){tfTransferOpenScoutingPicker(button.dataset.tfScout)};});
  grid.querySelectorAll('[data-tf-offer]').forEach(function(button){button.onclick=function(){tfTransferOpenOffer(button.dataset.tfOffer)};});
  grid.querySelectorAll('[data-tf-loan]').forEach(function(button){button.onclick=function(){tfTransferOpenLoan(button.dataset.tfLoan)};});
}
if(typeof window!=='undefined')window.TFOpenScoutingForPlayer=tfTransferOpenScoutingPicker;
function buyPlayer(id){tfTransferOpenOffer(id)}

function renderAll(){renderHome();if($('page-clubs').classList.contains('active'))renderClubs();if($('page-squad').classList.contains('active'))renderPlayers();if($('page-academy')&&$('page-academy').classList.contains('active')&&window.TFAcademy)window.TFAcademy.render();if($('page-staff')&&$('page-staff').classList.contains('active')&&window.TFStaff)window.TFStaff.render();if($('page-training').classList.contains('active'))renderTraining();if($('page-calendar').classList.contains('active'))renderCalendar();if($('page-table').classList.contains('active'))renderTable();if($('page-transfers').classList.contains('active'))renderTransfers();if($('page-finance').classList.contains('active'))renderFinance();if($('page-opponent')&&$('page-opponent').classList.contains('active')&&window.TFOpponentAnalysis)window.TFOpponentAnalysis.render();if($('page-awards')&&$('page-awards').classList.contains('active')&&window.TFAwards)window.TFAwards.render()}
function resetCareer(){if(!confirm('Сбросить текущую карьеру и начать заново? Сохранение будет заменено.'))return;tfCareerStorageRemove();window.TFCareerRestoreFailed=false;window.TFCareerRestoreHadPayload=false;window.TFCareerRestoreError='';window.TFCareerRestoreStage='reset';state=makeInitial();if(window.TFAcademy)window.TFAcademy.ensure(state);if(window.TFStaff)window.TFStaff.ensure(state);calendarMonth=String(state.date||'2026-07-01').slice(0,7);calendarSelectedDate='';calendarMonthManuallyChanged=false;save();location.reload()}
// Wire UI.
function handlePrimaryNavClick(event){
  const target=event&&event.target&&event.target.nodeType===1?event.target:(event&&event.target?event.target.parentElement:null);
  const button=target&&typeof target.closest==='function'?target.closest('.nav button[data-page]'):null;
  if(!button||button.disabled)return false;
  const pageName=String(button.dataset&&button.dataset.page||'');
  if(!pageName||['inbox','manager','tactics','opponent'].includes(pageName))return false;
  if(!$('page-'+pageName))return false;
  showPage(pageName);
  return true;
}
document.addEventListener('click', handlePrimaryNavClick, true);
const tfTopNextDayButton=$('tfTopNextDay');
if(tfTopNextDayButton){
  tfTopNextDayButton.addEventListener('click',function(event){
    event.preventDefault();
    if(window.TFMatchAdvanceInProgress||window.TFDayAdvanceInProgress)return;
    const beforeDate=String(state.date);
    const originalLabel=tfTopNextDayButton.textContent||'Следующий день ▶';
    function finishDayButton(advanced){
      window.TFDayAdvanceInProgress=false;
      window.TFDayAdvanceProgress=null;
      tfTopNextDayButton.disabled=false;
      tfTopNextDayButton.setAttribute('aria-busy','false');
      tfTopNextDayButton.textContent=originalLabel;
      if(advanced===false){
        if(getManagedFixtureOnDate(state.date)){
          window.dispatchEvent(new Event('tf:open-managed-match'));
        }else{
          console.error('TacticForge: Next Day was blocked without a managed fixture.',beforeDate,state.date);
        }
        return;
      }
      if(String(state.date)===beforeDate){
        console.error('TacticForge: Next Day button did not change the date.',beforeDate);
      }
    }
    window.TFDayAdvanceInProgress=true;
    tfTopNextDayButton.disabled=true;
    tfTopNextDayButton.setAttribute('aria-busy','true');
    tfTopNextDayButton.textContent='Обработка дня…';
    let advanced;
    try{
      window.TFDayAdvanceProgress=function(done,total){
        const percent=total?Math.round(done/total*100):100;
        tfTopNextDayButton.textContent='Игроки · '+percent+'%';
      };
      advanced=processDay();
    }catch(error){
      finishDayButton(false);
      console.error('TacticForge: Next Day processing failed.',error);
      return;
    }
    if(advanced&&typeof advanced.then==='function'){
      advanced.then(finishDayButton).catch(function(error){
        window.TFDayAdvanceInProgress=false;
        window.TFDayAdvanceProgress=null;
        tfTopNextDayButton.disabled=false;
        tfTopNextDayButton.setAttribute('aria-busy','false');
        tfTopNextDayButton.textContent=originalLabel;
        tfTopNextDayButton.title='Ошибка обработки дня. Повтори переход после проверки.';
        console.error('TacticForge: asynchronous Next Day processing failed.',error);
      });
      return;
    }
    finishDayButton(advanced);
  });
}
$('leagueFilter').onchange=renderClubs;$('clubSearch').oninput=renderClubs;$('playerClubFilter').onchange=renderPlayers;$('playerSearch').oninput=renderPlayers;$('tableLeague').onchange=renderTable;$('calendarCompetitionFilter').onchange=()=>{calendarSelectedDate='';renderCalendar()};document.querySelectorAll('[data-table-view]').forEach(button=>{button.addEventListener('click',()=>setTableView(button.dataset.tableView));button.addEventListener('keydown',handleTableTabKeydown)});$('transferSearch').oninput=renderTransfers;$('transferPosition').onchange=renderTransfers;$('transferFocus').onchange=renderTransfers;$('transferSort').onchange=renderTransfers;$('financeWorldSearch').oninput=tfClubFinanceRenderWorld;$('financeWorldSort').onchange=tfClubFinanceRenderWorld;$('financeWorldFilter').onchange=tfClubFinanceRenderWorld;document.querySelectorAll('.tf-transfer-tabs button').forEach(b=>b.addEventListener('click',()=>{transferViewMode=b.dataset.transferView;renderTransfers()}));$('prevMonth').onclick=()=>{calendarMonthManuallyChanged=true;let [y,m]=calendarMonth.split('-').map(Number);m--;if(m<1){m=12;y--}calendarMonth=`${y}-${String(m).padStart(2,'0')}`;renderCalendar()};$('nextMonth').onclick=()=>{calendarMonthManuallyChanged=true;let [y,m]=calendarMonth.split('-').map(Number);m++;if(m>12){m=1;y++}calendarMonth=`${y}-${String(m).padStart(2,'0')}`;renderCalendar()};$('currentMonth').onclick=()=>{calendarMonth=String(state.date||'2026-07-01').slice(0,7);calendarSelectedDate='';calendarMonthManuallyChanged=false;renderCalendar()};$('modalClose').onclick=()=>$('modal').classList.remove('open');$('modal').onclick=e=>{if(e.target===$('modal'))$('modal').classList.remove('open')};$('exportSave').onclick=()=>{let blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`tacticforge-save-${state.date}.json`;a.click();URL.revokeObjectURL(url)};$('importSave').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let x=JSON.parse(await f.text());if(x.schema!==2||!Array.isArray(x.players)||!x.schedule||!x.standings||!clubById.has(x.managedClubId))throw Error('Неверный формат сохранения');ensureClubManagerData(x);ensureWorldClubData(x);ensureLeagueScheduleState(x);ensureNationalCupState(x);ensureContinentalCupState(x);state=x;if(window.TFAcademy)window.TFAcademy.ensure(state);if(window.TFStaff)window.TFStaff.ensure(state);save();renderAll();alert('Сохранение импортировано.')}catch(err){alert('Не удалось импортировать: '+err.message)}e.target.value=''};$('resetCareer').onclick=resetCareer;
tfInitBackNavigation();ensureWorldNewsState();initSelects();calendarMonth=state.date.slice(0,7);
const tfCareerRestoreBlocked=typeof window!=="undefined"&&window.TFCareerRestoreFailed===true;
const tfCareerNeedsInitialSave=!tfCareerRestoreBlocked&&(
 typeof window==="undefined"||window.TFCareerLoadedFromNative!==true||
 (typeof window!=="undefined"&&window.TFCareerNeedsMigrationSave===true));
renderAll();
// Defer derived club-finance calculations until the first game screen has painted.
setTimeout(function(){
 try{
  tfClubFinanceEnsureWorld();
  tfClubFinanceEnsureManagedAccount();
 }catch(error){console.error("TacticForge: deferred club-finance initialization failed.",error);}
},250);
// A fresh/migrated career needs one persistent write, but compressing the entire world
// immediately after render can make the first launch feel frozen. Give the UI time to
// become interactive, and skip this task when the user has already saved manually.
window.TFCareerInitialSaveComplete=false;
window.TFCareerInitialSaveTimer=null;
if(tfCareerRestoreBlocked){
 console.error("TacticForge: existing native career was not restored; automatic overwrite is blocked.",
  window.TFCareerRestoreStage||"",window.TFCareerRestoreError||"");
}
if(tfCareerNeedsInitialSave){
 window.TFCareerInitialSaveTimer=setTimeout(function(){
  window.TFCareerInitialSaveTimer=null;
  if(window.TFCareerInitialSaveComplete===true)return;
  if(!save())console.error("TacticForge: initial career save or storage migration failed.",window.TFLastSaveError||"");
 },2500);
}
/* Persist the current career when Android backgrounds or hides the WebView.
 * The explicit Settings save remains available; this is a final safety net,
 * not a substitute for saving after a game-state change.
 */
let tfLastBackgroundSaveAt=0;
function tfSaveCareerOnBackground(reason){
 const hostWindow=typeof window!=="undefined"?window:null;
 if(!hostWindow)return false;
 const game=hostWindow.TFGame;
 if(!game||!game.state||!game.state.managedClubId||typeof game.save!=="function")return false;
 const now=Date.now();
 // Android may dispatch visibilitychange and pagehide for the same backgrounding.
 if(tfLastBackgroundSaveAt&&now-tfLastBackgroundSaveAt<1500)
  return hostWindow.TFCareerBackgroundSaveResult===true;
 tfLastBackgroundSaveAt=now;
 let saved=false;
 try{saved=game.save()===true;}
 catch(error){hostWindow.TFLastSaveError=String(error&&error.message||error);}
 hostWindow.TFCareerBackgroundSaveResult=saved;
 hostWindow.TFCareerBackgroundSaveReason=String(reason||"background");
 hostWindow.TFCareerBackgroundSaveAt=now;
 hostWindow.TFCareerBackgroundSaveError=saved?"":String(hostWindow.TFLastSaveError||"Career save returned false.");
 if(!saved)console.error("TacticForge: background career save failed.",hostWindow.TFCareerBackgroundSaveError);
 return saved;
}
if(typeof document!=="undefined"&&document.addEventListener){
 document.addEventListener("visibilitychange",function(){
  if(document.visibilityState==="hidden"||document.hidden===true)
   tfSaveCareerOnBackground("visibilitychange");
 });
}
if(typeof window!=="undefined"&&window.addEventListener){
 window.addEventListener("pagehide",function(){tfSaveCareerOnBackground("pagehide");});
}

// Small test surface for automated verification.
window.TFGame={refreshHome:renderHome,refreshCompetitions:renderCompetitions,get state(){return state},getWorld:()=>W,openPlayerProfile:playerProfile,getFixtureCompetitionName:fixtureCompetitionName,getPlayer:id=>state.players.find(p=>p.id===id)||null,getWorldNews:()=>state.worldNews.slice(),recordMatchPerformance:recordMatchPerformance,ensurePlayerDynamics:ensurePlayerDynamics,advanceDay:processDay,advanceToDate:advanceToDate,advanceToDateAsync:advanceToDateAsync,nextMatch:nextMatch,sortedTable,makeSchedule,save,isTransferWindowOpen:isWindowOpen,selfTest(){let errors=[];if(W.clubs.length!==137)errors.push(`Expected 137 clubs, got ${W.clubs.length}`);const continentalOnly=W.clubs.filter(c=>c.continentalOnly);if(continentalOnly.length!==17)errors.push(`Expected 17 European-only clubs, got ${continentalOnly.length}`);if(continentalOnly.some(c=>!state.players.some(p=>p.clubId===c.id)))errors.push('A continental-only club has no generated squad');if(new Set(state.players.map(p=>p.id)).size!==state.players.length)errors.push('Player IDs are not unique');if(state.players.length<3000)errors.push('Fewer than 3000 player records');if(state.players.some(p=>p&&p.isReal===true))errors.push('Real-name player entries were not anonymised');if(!state.players.some(p=>p&&p.isScoutedStar))errors.push('Scouted player profiles were not migrated');if(window.TFAcademy&&Object.keys(state.academies||{}).length!==W.clubs.length)errors.push('Not every club has a youth academy');if(window.TFStaff&&W.clubs.some(function(club){return window.TFStaff.getMembers(club.id).length!==window.TFStaff.roles.length;}))errors.push('Every club must have a complete coaching staff');for(const l of W.leagues){let n=W.clubs.filter(c=>c.leagueId===l.id).length;if(!n)errors.push('Empty league: '+l.id);let played=Object.values(state.standings[l.id]).every(s=>s.played>=0);if(!played)errors.push('Invalid standings: '+l.id);let matches=state.schedule[l.id]||[];if(matches.length!==n*(n-1))errors.push(`Wrong fixture count in ${l.name}: ${matches.length}`);let appearances={};for(const m of matches){appearances[m.homeId]=(appearances[m.homeId]||0)+1;appearances[m.awayId]=(appearances[m.awayId]||0)+1}if(Object.values(appearances).some(v=>v!==2*(n-1)))errors.push('Unequal matches per club: '+l.name)}for(const p of state.players.slice(0,200)){if(!Number.isInteger(p.ca)||p.ca<1||p.ca>200||!Number.isInteger(p.pa)||p.pa<p.ca||p.pa>200)errors.push('Invalid CA/PA: '+p.id);if(!Array.isArray(p.positions)||!p.positions.length)errors.push('Missing position: '+p.id);for(const v of Object.values(p.attributes||{})){if(!Number.isInteger(v)||v<0||v>20){errors.push('Invalid attribute: '+p.id);break}}}return{ok:errors.length===0,errors,clubs:W.clubs.length,players:state.players.length,leagues:W.leagues.length,cups:(state.cups||[]).length,scoutedPlayers:state.players.filter(p=>p.isScoutedStar).length,date:state.date,careerLimit:'none'}}};
})();