#!/usr/bin/env python3
from pathlib import Path
import sys

assets = Path(sys.argv[1])
index_path = assets / "index.html"
app_path = assets / "app.js"
if not index_path.is_file() or not app_path.is_file():
    raise SystemExit("TacticForge assets are incomplete: index.html/app.js missing")

html = index_path.read_text(encoding="utf-8")
app = app_path.read_text(encoding="utf-8")

# Preserve prior seasons so a January-December calendar can show the full year.
safe_old = "if(s.schema===2&&Array.isArray(s.players)&&s.players.length>=500&&s.schedule&&s.standings&&clubById.has(s.managedClubId))return s;"
safe_new = "if(s.schema===2&&Array.isArray(s.players)&&s.players.length>=500&&s.schedule&&s.standings&&clubById.has(s.managedClubId)){if(!Array.isArray(s.matchArchive))s.matchArchive=[];return s;}"
if safe_old in app:
    app = app.replace(safe_old, safe_new, 1)
elif safe_new not in app:
    raise SystemExit("Could not safely locate career save loader")

initial_old = "schedule:leagueSchedules,standings:makeStandings(),history:[]"
initial_new = "schedule:leagueSchedules,matchArchive:[],standings:makeStandings(),history:[]"
if initial_old in app:
    app = app.replace(initial_old, initial_new, 1)
elif initial_new not in app:
    raise SystemExit("Could not safely locate initial career state")

reset_old = "function seasonReset(nextYear){state.seasonYear=nextYear;state.schedule={};"
reset_new = "function seasonReset(nextYear){state.matchArchive=(state.matchArchive||[]).concat(Object.values(state.schedule||{}).flat().map(m=>({...m})));state.seasonYear=nextYear;state.schedule={};"
if reset_old in app:
    app = app.replace(reset_old, reset_new, 1)
elif reset_new not in app:
    raise SystemExit("Could not safely locate season rollover")

buy_old = '''if(!confirm(`Купить ${p.name} за €${p.marketValue.toLocaleString('ru-RU')}?`))return;'''
buy_new = '''if((!window.TFSettings||window.TFSettings.confirmTransfers!==false)&&!confirm(`Купить ${p.name} за €${p.marketValue.toLocaleString('ru-RU')}?`))return;'''
if buy_old in app:
    app = app.replace(buy_old, buy_new, 1)
elif buy_new not in app:
    raise SystemExit("Could not safely locate transfer confirmation")

app_path.write_text(app, encoding="utf-8")

nav_old = '<button data-page="save">💾 Сохранение</button>'
nav_new = '<button data-page="settings">⚙️ Настройки</button><button data-page="save">💾 Сохранение</button>'
if nav_old in html and 'data-page="settings"' not in html:
    html = html.replace(nav_old, nav_new, 1)
elif 'data-page="settings"' not in html:
    raise SystemExit("Could not locate main navigation")

calendar_old = '<button class="secondary" id="prevMonth">◀</button><b id="monthLabel"></b><button class="secondary" id="nextMonth">▶</button>'
calendar_new = '<button class="secondary" id="prevMonth" aria-label="Назад">◀</button><b id="monthLabel"></b><button class="secondary" id="nextMonth" aria-label="Вперёд">▶</button><button class="secondary" id="calendarViewToggle">Месяц</button>'
if calendar_old in html and 'id="calendarViewToggle"' not in html:
    html = html.replace(calendar_old, calendar_new, 1)
elif 'id="calendarViewToggle"' not in html:
    raise SystemExit("Could not locate calendar navigation")

settings_page = '''
<section class="page" id="page-settings">
  <div class="panel tf-settings-panel">
    <div class="tf-settings-heading"><div><span class="tf-kicker">TACTICFORGE FM</span><h2>Настройки игры</h2><p class="muted">Настрой интерфейс и календарь под свой стиль управления.</p></div><div class="tf-settings-mark">TF</div></div>
    <div class="tf-settings-grid">
      <label class="tf-setting"><span><b>Компактный интерфейс</b><small>Больше полезной информации на экране.</small></span><input id="tfSettingCompact" type="checkbox"></label>
      <label class="tf-setting"><span><b>Показывать тренировки</b><small>Отмечать тренировочные дни в календаре.</small></span><input id="tfSettingTraining" type="checkbox"></label>
      <label class="tf-setting"><span><b>Подтверждать покупки</b><small>Запрашивать подтверждение перед трансфером.</small></span><input id="tfSettingTransfers" type="checkbox"></label>
      <label class="tf-setting"><span><b>Вид календаря при открытии</b><small>Годовой обзор или подробный месяц.</small></span><select id="tfSettingCalendar"><option value="year">Весь год</option><option value="month">Один месяц</option></select></label>
    </div>
    <div class="tf-settings-footer"><span id="tfSettingsSaved">Настройки сохраняются автоматически.</span><button class="secondary" id="tfSettingsReset">Сбросить настройки</button></div>
  </div>
</section>
'''
if 'id="page-settings"' not in html:
    html = html.replace('</main>', settings_page + '\n</main>', 1)

style = r"""
<style id="tf-blue-granate-theme">
:root{color-scheme:dark;--tf-navy:#07152b;--tf-navy2:#0b2140;--tf-panel:#102744;--tf-panel2:#142e50;--tf-granate:#761b3a;--tf-granate2:#9b2449;--tf-blue:#24558b;--tf-blue2:#3678b9;--tf-line:#294567;--tf-text:#f3f6fc;--tf-muted:#a8b7cc}
html,body{background:var(--tf-navy)!important;color:var(--tf-text)!important}
body{font-family:Inter,Roboto,"Segoe UI",Arial,sans-serif!important}
.app{background:linear-gradient(145deg,#07152b 0%,#0b1c35 58%,#101b35 100%)!important}
.top{background:linear-gradient(100deg,#081a34,#102b4c 62%,#42162e)!important;border-bottom:1px solid #34506f!important;box-shadow:0 8px 26px #02081766}
.brand{font-weight:900!important;letter-spacing:1.4px!important;color:#fff!important}
.brand span{color:#d34b70!important}
.topmeta .badge,.pill{background:#182f4d!important;border:1px solid #345779!important;color:#dce9f8!important}
.nav{background:#091a31!important;border-right:1px solid #29415f!important}
.nav button{color:#b4c4d8!important;border:1px solid transparent!important;border-radius:9px!important;transition:.18s ease}
.nav button:hover{background:#153455!important;color:#fff!important}
.nav button.active{background:linear-gradient(100deg,#1d4775,#551b38)!important;color:#fff!important;border-color:#41628a!important;box-shadow:inset 3px 0 #d34b70}
main{background:transparent!important}
.panel,.metric,.club,.playercard,.hero>div,.modalbox{background:linear-gradient(155deg,#102744,#0d203a)!important;border:1px solid var(--tf-line)!important;border-radius:13px!important;box-shadow:0 8px 24px #02081744!important}
h1,h2,h3,b,strong{color:#f5f8ff}
h2{letter-spacing:.15px}
p,.muted,small{color:var(--tf-muted)}
button{background:linear-gradient(110deg,#24558b,#183e69)!important;border:1px solid #4774a2!important;color:#fff!important;border-radius:8px!important;font-weight:700!important;transition:filter .15s,transform .15s}
button:hover{filter:brightness(1.16);transform:translateY(-1px)}
button.secondary{background:linear-gradient(110deg,#3b1a34,#67203c)!important;border-color:#98415f!important}
input,select,textarea{background:#091a30!important;color:#f5f8ff!important;border:1px solid #355372!important;border-radius:8px!important}
input:focus,select:focus,textarea:focus{outline:2px solid #3678b9!important;outline-offset:1px}
.notice,.event{background:#102b49!important;border:1px solid #2c4c6e!important;border-left:3px solid #9b2449!important;border-radius:8px!important;color:#e5edf8!important}
.metric b{color:#fff!important}
.calendar-grid{gap:5px!important}
.cal-head{background:#193a5d!important;color:#e8f0fb!important;border-radius:6px;padding:7px!important}
.cal-cell{background:#0d2039!important;border:1px solid #294567!important;border-radius:7px!important;color:#eaf1fa!important}
.cal-cell.today{border:2px solid #d34b70!important;background:#351c36!important}
.cal-cell .ev{color:#c6d8ed!important}
table{color:#edf4fc!important}th{background:#183655!important;color:#f4f7fc!important}td{border-color:#294567!important}
.foot{color:#8498b3!important}
.modal{background:#020817cc!important}
#tf-career-match-modal{background:#07152b!important;color:#f3f6fc!important}
.tf-cm-box,.tf-hub-card,.tf-cm-topbar,.tf-cm-stats,.tf-cm-log{background:#102744!important;border-color:#294567!important}
.tf-cm-box button.tf-go-btn{background:linear-gradient(110deg,#24558b,#761b3a)!important;border-color:#9b5470!important}
.tf-hub-comp,.tf-view-mode-heading{color:#e06a8c!important}
.tf-fm-rail{background:#081a32!important;border-color:#294567!important}
.tf-fm-rail-btn.active,.tf-fm-rail-btn:hover{background:#193d63!important;color:#fff!important}
.tf-fm-rail-btn.active:before{background:#d34b70!important}
.tf-settings-panel{max-width:1000px;margin:0 auto}
.tf-settings-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:16px}
.tf-settings-heading h2{margin:4px 0}
.tf-kicker{font-size:10px;font-weight:900;letter-spacing:2px;color:#d86a89}
.tf-settings-mark{width:54px;height:54px;display:grid;place-items:center;border-radius:14px;background:linear-gradient(145deg,#24558b 0 48%,#761b3a 52%);border:1px solid #a34a68;font-weight:1000;font-size:18px;letter-spacing:1px;box-shadow:0 8px 22px #02081766}
.tf-settings-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.tf-setting{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px;background:#0b1e37;border:1px solid #294567;border-radius:10px;cursor:pointer}
.tf-setting span{display:flex;flex-direction:column;gap:4px}
.tf-setting small{font-size:11px;line-height:1.35}
.tf-setting input[type=checkbox]{width:20px;height:20px;accent-color:#a52a50;flex-shrink:0}
.tf-setting select{max-width:145px;padding:7px}
.tf-settings-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:14px;color:#9eb0c8;font-size:11px}
.tf-annual-calendar{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
.tf-year-month{min-width:0;padding:9px;background:#0b1f39;border:1px solid #294567;border-radius:9px}
.tf-year-month h3{margin:0 0 7px;color:#e5edf8;font-size:12px;text-transform:capitalize}
.tf-mini-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px}
.tf-mini-week,.tf-mini-day{min-width:0;text-align:center;font-size:9px;padding:4px 0;border-radius:4px}
.tf-mini-week{color:#8fa7c3;font-weight:800}
.tf-mini-day{background:#132d4b;color:#dbe7f5;cursor:pointer;position:relative}
.tf-mini-day.empty{background:transparent;cursor:default}
.tf-mini-day.match{background:#64213d;color:#fff;font-weight:900}
.tf-mini-day.today{outline:2px solid #d85d81;outline-offset:-1px}
.tf-mini-day.training:after{content:"";position:absolute;width:3px;height:3px;border-radius:50%;background:#76a9da;bottom:1px;left:calc(50% - 1.5px)}
.tf-mini-day:hover{filter:brightness(1.35)}
.tf-calendar-month-title{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px}
.tf-calendar-legend{display:flex;flex-wrap:wrap;gap:12px;color:#9eb0c8;font-size:10px;margin:8px 0}
.tf-legend-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;background:#9b2449}
.tf-legend-dot.training{background:#76a9da}
.tf-day-detail{padding:10px;background:#0b1e37;border:1px solid #294567;border-radius:9px;margin-top:10px}
.tf-day-detail h3{margin:0 0 8px;font-size:14px}
.tf-day-event{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid #294567;font-size:12px}
body.tf-compact-ui .panel,body.tf-compact-ui .metric,body.tf-compact-ui .club,body.tf-compact-ui .playercard{padding:10px!important}
body.tf-compact-ui .nav button{padding:6px!important}
@media(max-width:850px){.tf-annual-calendar{grid-template-columns:repeat(3,minmax(0,1fr))}.tf-settings-grid{grid-template-columns:1fr}}
@media(max-width:560px){.tf-annual-calendar{grid-template-columns:repeat(2,minmax(0,1fr))}.tf-settings-footer{align-items:flex-start;flex-direction:column}.tf-settings-heading{margin-bottom:10px}}
</style>
"""
runtime = r"""
<script id="tf-blue-granate-runtime">
(function(){
"use strict";
var KEY="tf_fm_settings_v1";
var defaults={compact:false,showTraining:true,confirmTransfers:true,calendarView:"year"};
var settings;
try{settings=Object.assign({},defaults,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){settings=Object.assign({},defaults)}
window.TFSettings=settings;
function saveSettings(){window.TFSettings=settings;localStorage.setItem(KEY,JSON.stringify(settings));document.body.classList.toggle("tf-compact-ui",!!settings.compact);var label=document.getElementById("tfSettingsSaved");if(label)label.textContent="Сохранено автоматически · "+new Date().toLocaleTimeString("ru-RU");}
function bindSetting(id,key){var el=document.getElementById(id);if(!el)return;el.checked=!!settings[key];el.addEventListener("change",function(){settings[key]=el.checked;saveSettings();if(key==="showTraining")renderCalendar();});}
bindSetting("tfSettingCompact","compact");bindSetting("tfSettingTraining","showTraining");bindSetting("tfSettingTransfers","confirmTransfers");
var calendarSetting=document.getElementById("tfSettingCalendar");if(calendarSetting){calendarSetting.value=settings.calendarView;calendarSetting.addEventListener("change",function(){settings.calendarView=calendarSetting.value;saveSettings();calendarMode=settings.calendarView;renderCalendar();});}
var reset=document.getElementById("tfSettingsReset");if(reset)reset.addEventListener("click",function(){settings=Object.assign({},defaults);window.TFSettings=settings;localStorage.setItem(KEY,JSON.stringify(settings));document.body.classList.remove("tf-compact-ui");bindRefresh();calendarMode=settings.calendarView;renderCalendar();});
function bindRefresh(){var map=[["tfSettingCompact","compact"],["tfSettingTraining","showTraining"],["tfSettingTransfers","confirmTransfers"]];map.forEach(function(pair){var el=document.getElementById(pair[0]);if(el)el.checked=!!settings[pair[1]]});if(calendarSetting)calendarSetting.value=settings.calendarView;saveSettings();}
saveSettings();
var state=window.TFGame&&window.TFGame.state,world=window.TFGame&&window.TFGame.getWorld?window.TFGame.getWorld():null;
if(!state||!world)return;
var clubs={};(world.clubs||[]).forEach(function(c){clubs[c.id]=c.name});
var calendarMode=settings.calendarView==="month"?"month":"year";
var currentYear=Number((state.date||"2026-07-01").slice(0,4));
var currentMonth=Number((state.date||"2026-07-01").slice(5,7));
var selectedDate=state.date;
var months=["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
var weekdays=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"];
var head=document.getElementById("calendarHead"),grid=document.getElementById("calendarGrid"),label=document.getElementById("monthLabel");
var prev=document.getElementById("prevMonth"),next=document.getElementById("nextMonth"),toggle=document.getElementById("calendarViewToggle");
var dayBox=document.getElementById("dayEvents");
function dateKey(y,m,d){return y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0")}
function matches(){return (state.matchArchive||[]).concat.apply([],Object.values(state.schedule||{}))}
function matchAt(date){return matches().filter(function(m){return m.date===date&&(m.homeId===state.managedClubId||m.awayId===state.managedClubId)})}
function isTraining(date){var dow=new Date(date+"T12:00:00Z").getUTCDay();return dow>=1&&dow<=5}
function windowDay(m,d){return (m===7)||(m===8&&d<=31)||(m===1)}
function showDay(date){
 selectedDate=date;var y=Number(date.slice(0,4)),m=Number(date.slice(5,7)),d=Number(date.slice(8,10)),found=matchAt(date),notes=(state.calendarNotes||[]).filter(function(n){return n.date===date});
 var out='<div class="tf-day-detail"><h3>'+new Date(date+"T12:00:00Z").toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"})+'</h3>';
 if(found.length){found.forEach(function(x){out+='<div class="tf-day-event"><span>⚽ '+(clubs[x.homeId]||"Хозяева")+' — '+(clubs[x.awayId]||"Гости")+'</span><b>'+(x.played?x.homeGoals+":"+x.awayGoals:"Предстоящий")+'</b></div>'})}
 if(settings.showTraining&&isTraining(date)&&!found.length)out+='<div class="tf-day-event"><span>🏃 Командная тренировка</span><b>План</b></div>';
 if(windowDay(m,d))out+='<div class="tf-day-event"><span>↔ Трансферное окно</span><b>'+(m===7||m===8?"Лето":"Зима")+'</b></div>';
 notes.forEach(function(n){out+='<div class="tf-day-event"><span>✦ '+String(n.text||"Событие")+'</span></div>'});
 if(!found.length&&!(settings.showTraining&&isTraining(date))&&!windowDay(m,d)&&!notes.length)out+='<div class="tf-day-event"><span>Нет запланированных событий</span></div>';
 out+='</div>';dayBox.innerHTML=out;
}
function monthMarkup(y,m,mini){
 var first=new Date(Date.UTC(y,m-1,1)),offset=(first.getUTCDay()+6)%7,days=new Date(Date.UTC(y,m,0)).getUTCDate();
 var out='<div class="'+(mini?"tf-year-month":"")+'">';
 if(mini)out+='<h3>'+months[m-1]+'</h3>';else out+='<div class="tf-calendar-month-title"><h3>'+months[m-1]+' '+y+'</h3><span class="muted">Выбери день</span></div>';
 out+='<div class="tf-mini-days">'+weekdays.map(function(w){return '<span class="tf-mini-week">'+w+'</span>'}).join("");
 for(var i=0;i<offset;i++)out+='<span class="tf-mini-day empty"></span>';
 for(var d=1;d<=days;d++){
  var date=dateKey(y,m,d),has=matchAt(date).length>0,training=settings.showTraining&&isTraining(date);
  var cls="tf-mini-day"+(has?" match":"")+(training&&!has?" training":"")+(date===state.date?" today":"");
  out+='<button type="button" class="'+cls+'" data-tf-date="'+date+'">'+d+'</button>';
 }
 out+='</div></div>';return out;
}
function bindDays(){grid.querySelectorAll("[data-tf-date]").forEach(function(b){b.addEventListener("click",function(){showDay(b.getAttribute("data-tf-date"))})})}
function renderCalendar(){
 if(!grid||!label)return;
 head.style.display="none";
 if(calendarMode==="year"){
  label.textContent=currentYear+" · весь календарный год";
  grid.className="tf-annual-calendar";
  grid.innerHTML=months.map(function(_,i){return monthMarkup(currentYear,i+1,true)}).join("");
  if(toggle)toggle.textContent="Один месяц";
 }else{
  label.textContent=months[currentMonth-1]+" "+currentYear;
  grid.className="tf-month-calendar";
  grid.innerHTML=monthMarkup(currentYear,currentMonth,false);
  if(toggle)toggle.textContent="Весь год";
 }
 bindDays();
 if(selectedDate&&selectedDate.slice(0,4)===String(currentYear))showDay(selectedDate);else showDay(dateKey(currentYear,currentMonth,1));
}
function move(delta){if(calendarMode==="year")currentYear+=delta;else{currentMonth+=delta;if(currentMonth>12){currentMonth=1;currentYear++}if(currentMonth<1){currentMonth=12;currentYear--}}renderCalendar()}
if(prev){prev.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();move(-1)},true)}
if(next){next.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();move(1)},true)}
if(toggle)toggle.addEventListener("click",function(e){e.preventDefault();e.stopImmediatePropagation();if(calendarMode==="year"){calendarMode="month";currentMonth=Number((selectedDate||state.date).slice(5,7))}else calendarMode="year";settings.calendarView=calendarMode;saveSettings();if(calendarSetting)calendarSetting.value=calendarMode;renderCalendar()},true);
var lastCareerDate=state.date;function refreshCareerCalendar(){setTimeout(function(){var live=window.TFGame&&window.TFGame.state;if(!live)return;state=live;if(live.date!==lastCareerDate){lastCareerDate=live.date;currentYear=Number(live.date.slice(0,4));currentMonth=Number(live.date.slice(5,7));selectedDate=live.date;}var page=document.getElementById("page-calendar");if(page&&page.classList.contains("active"))renderCalendar();},0)}var calendarNav=document.querySelector('.nav button[data-page="calendar"]');if(calendarNav)calendarNav.addEventListener("click",refreshCareerCalendar);["nextDay","nextEvent"].forEach(function(id){var b=document.getElementById(id);if(b)b.addEventListener("click",refreshCareerCalendar)});var clubSelect=document.getElementById("managedClub");if(clubSelect)clubSelect.addEventListener("change",refreshCareerCalendar);
var settingsNav=document.querySelector('.nav button[data-page="settings"]');if(settingsNav)settingsNav.addEventListener("click",function(){bindRefresh()});
renderCalendar();
})();
</script>
"""
if 'id="tf-blue-granate-theme"' not in html:
    html = html.replace("</body>", style + "\n" + runtime + "\n</body>", 1)
elif 'id="tf-blue-granate-runtime"' not in html:
    html = html.replace("</body>", runtime + "\n</body>", 1)

index_path.write_text(html, encoding="utf-8")
print("Applied blue-granate theme, settings and annual calendar to", assets)
