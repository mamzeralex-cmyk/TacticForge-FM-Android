#!/usr/bin/env python3
from pathlib import Path
import re
import sys

assets = Path(sys.argv[1])
html_path = assets / "index.html"
app_path = assets / "app.js"
if not html_path.is_file() or not app_path.is_file():
    raise SystemExit("Manager dashboard integration requires index.html and app.js")
html = html_path.read_text(encoding="utf-8")
app = app_path.read_text(encoding="utf-8")

# Keep exactly one Settings entry in the main navigation.
html = re.sub(r'<button\b[^>]*data-page\s*=\s*(["\'])settings\1[^>]*>.*?</button>', '', html, flags=re.S)
save_button = '<button data-page="save">💾 Сохранение</button>'
if save_button not in html:
    raise SystemExit("Could not locate the main navigation save entry")
html = html.replace(save_button, '<button data-page="settings">⚙️ Настройки</button>' + save_button, 1)

# Provide a real destination for the Settings navigation entry.
settings_page = """<section class="page" id="page-settings">
  <div class="panel tf-settings-panel">
    <h2>Настройки игры</h2>
    <p class="muted">Параметры интерфейса и защиты сохранения. Изменения сохраняются автоматически.</p>
    <label class="tf-setting"><span><b>Подтверждать сброс карьеры</b><small>Защита от случайного удаления сохранения.</small></span><input id="tfSettingReset" type="checkbox"></label>
    <label class="tf-setting"><span><b>Уменьшить анимацию</b><small>Более спокойная работа интерфейса.</small></span><input id="tfSettingMotion" type="checkbox"></label>
    <button type="button" class="secondary" id="tfSettingsReset">Сбросить настройки</button>
    <div id="tfSettingsSaved" class="notice" aria-live="polite">Настройки загружаются…</div>
  </div>
</section>
"""
if 'id="page-settings"' not in html:
    save_page = '<section class="page" id="page-save">'
    if save_page not in html:
        raise SystemExit("Could not locate save page to add a Settings destination")
    html = html.replace(save_page, settings_page + "\\n" + save_page, 1)

# A focused manager dashboard, inserted once below the main KPI row.
dashboard = '''<section id="tfSmartDashboard" class="tf-smart-dashboard" aria-label="Панель менеджера">
<div class="tf-dashboard-heading"><div><span class="tf-kicker">MANAGER DESK</span><h2>Центр управления клубом</h2><p>Ключевые показатели, форма команды и ближайшая задача.</p></div><span class="tf-live-dot">КАРЬЕРА АКТИВНА</span></div>
<div id="tfDashboardGrid" class="tf-dashboard-grid"><div class="tf-dashboard-card tf-next-match-card"><span class="tf-card-label">СЛЕДУЮЩИЙ МАТЧ</span><h3>Загружаем календарь…</h3></div></div>
</section>
'''
events_panel = '<div class="panel"><h2>Ближайшие события</h2><div id="homeEvents"></div></div>'
if 'id="tfSmartDashboard"' not in html:
    if events_panel not in html:
        raise SystemExit("Could not locate the home screen events panel")
    html = html.replace(events_panel, dashboard + events_panel, 1)

style = r"""
<style id="tf-smart-dashboard-style">
body.tf-reduce-motion *,body.tf-reduce-motion *:before,body.tf-reduce-motion *:after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}
.tf-smart-dashboard{margin:13px 0 15px}
.tf-dashboard-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:12px;margin:0 2px 10px}
.tf-dashboard-heading h2{margin:3px 0;font-size:19px}
.tf-dashboard-heading p{margin:0;color:#9eb0c8;font-size:11px}
.tf-live-dot{white-space:nowrap;border:1px solid #2d765f;background:#123d38;color:#8ee4bf;border-radius:20px;padding:6px 10px;font-size:9px;font-weight:900;letter-spacing:.7px}
.tf-live-dot:before{content:"";display:inline-block;width:6px;height:6px;background:#67dca5;border-radius:50%;margin-right:6px;box-shadow:0 0 8px #67dca5}
.tf-dashboard-grid{display:grid;grid-template-columns:1.35fr 1fr 1fr;gap:9px}
.tf-dashboard-card{min-width:0;padding:13px;background:linear-gradient(150deg,#102b49,#0b1d35);border:1px solid #294567;border-radius:12px;box-shadow:0 8px 20px #02081733}
.tf-dashboard-card h3{margin:5px 0 8px;font-size:15px;color:#f5f8ff}
.tf-card-label{font-size:9px;font-weight:900;letter-spacing:1.2px;color:#d47794}
.tf-next-match-card{grid-row:span 2;background:radial-gradient(circle at 95% 0,#45203d 0,transparent 42%),linear-gradient(145deg,#15385b,#0d203a)}
.tf-fixture-date{color:#a9bdd5;font-size:11px}
.tf-fixture-opponent{font-size:18px;font-weight:900;line-height:1.25;margin:9px 0}
.tf-fixture-meta{font-size:10px;color:#a8b9cf}
.tf-fixture-actions{display:flex;gap:7px;margin-top:12px;flex-wrap:wrap}
.tf-quick-link{font-size:10px;padding:7px 9px!important;border:1px solid #385b80!important;border-radius:7px!important;background:#183858!important;color:#e8f1fb!important;cursor:pointer}
.tf-quick-link:hover{background:#28527b!important}
.tf-mini-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin-top:10px}
.tf-mini-kpi{padding:9px;background:#091b31;border:1px solid #294567;border-radius:8px;min-width:0}
.tf-mini-kpi small{display:block;color:#9db1c9;font-size:9px;text-transform:uppercase;font-weight:800}
.tf-mini-kpi b{display:block;color:#f5f8ff;font-size:17px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tf-form-row{display:flex;gap:5px;margin:8px 0}
.tf-form-chip{width:24px;height:24px;display:grid;place-items:center;border-radius:6px;font-size:10px;font-weight:900;color:#fff;background:#43536a}
.tf-form-chip.win{background:#176d52}.tf-form-chip.draw{background:#8a6825}.tf-form-chip.loss{background:#8a3048}
.tf-dashboard-foot{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:8px;color:#9eb0c8;font-size:10px}
.tf-standing-line{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #294567;font-size:11px}
.tf-standing-line:last-child{border:0}
.tf-standing-rank{color:#e5a0b5;font-weight:900}
.tf-quick-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}
.tf-dashboard-empty{color:#a8b9cf;font-size:11px;padding:8px 0}
@media(max-width:1050px){.tf-dashboard-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.tf-next-match-card{grid-row:span 2}}
@media(max-width:650px){.tf-dashboard-grid{grid-template-columns:1fr}.tf-next-match-card{grid-row:auto}.tf-dashboard-heading{align-items:flex-start;flex-direction:column}}
@media(max-height:650px) and (orientation:landscape){.tf-dashboard-card{padding:9px}.tf-dashboard-grid{gap:7px}.tf-mini-kpi{padding:6px}}
</style>
"""
runtime = r"""
<script id="tf-smart-dashboard-runtime">
(function(){
"use strict";
var KEY="tf_fm_settings_v1",defaults={compact:false,showTraining:true,confirmTransfers:true,confirmReset:true,reduceMotion:false,calendarView:"year"},settings=window.TFSettings||{};
try{Object.assign(settings,defaults,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){Object.assign(settings,defaults)}
window.TFSettings=settings;
function saveSettings(){window.TFSettings=settings;localStorage.setItem(KEY,JSON.stringify(settings));document.body.classList.toggle("tf-reduce-motion",!!settings.reduceMotion);var note=document.getElementById("tfSettingsSaved");if(note)note.textContent="Сохранено автоматически";}
function bind(id,key){var el=document.getElementById(id);if(!el)return;el.checked=!!settings[key];el.addEventListener("change",function(){settings[key]=el.checked;saveSettings()})}
bind("tfSettingReset","confirmReset");bind("tfSettingMotion","reduceMotion");
var resetAll=document.getElementById("tfSettingsReset");if(resetAll)resetAll.addEventListener("click",function(){setTimeout(function(){settings=window.TFSettings||settings;Object.assign(settings,defaults);window.TFSettings=settings;var resetControl=document.getElementById("tfSettingReset"),motionControl=document.getElementById("tfSettingMotion");if(resetControl)resetControl.checked=!!settings.confirmReset;if(motionControl)motionControl.checked=!!settings.reduceMotion;saveSettings()},0)});
saveSettings();
var game=window.TFGame,world=game&&game.getWorld?game.getWorld():null;
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function render(){
 var grid=document.getElementById("tfDashboardGrid"),state=window.TFGame&&window.TFGame.state,db=window.TFGame&&window.TFGame.getWorld?window.TFGame.getWorld():null;
 if(!grid||!state||!db)return;
 var clubs={};(db.clubs||[]).forEach(function(c){clubs[c.id]=c});
 var club=clubs[state.managedClubId];if(!club)return;
 var matches=(state.matchArchive||[]).slice();Object.values(state.schedule||{}).forEach(function(list){matches=matches.concat(list||[])});
 var next=matches.filter(function(m){return !m.played&&m.date>=state.date&&(m.homeId===club.id||m.awayId===club.id)}).sort(function(a,b){return a.date.localeCompare(b.date)})[0];
 var played=matches.filter(function(m){return m.played&&(m.homeId===club.id||m.awayId===club.id)}).sort(function(a,b){return b.date.localeCompare(a.date)}).slice(0,5).reverse();
 var squad=(state.players||[]).filter(function(p){return p.clubId===club.id}),age=squad.length?squad.reduce(function(n,p){return n+(Number(p.age)||0)},0)/squad.length:0,ca=squad.length?squad.reduce(function(n,p){return n+(Number(p.ca)||0)},0)/squad.length:0;
 var league=(db.leagues||[]).find(function(l){return l.id===club.leagueId}),table=state.standings&&state.standings[club.leagueId]||{};
 var ranked=Object.keys(table).map(function(id){var x=table[id];return{id:id,pts:x.pts||0,gd:(x.gf||0)-(x.ga||0),gf:x.gf||0}}).sort(function(a,b){return b.pts-a.pts||b.gd-a.gd||b.gf-a.gf});
 var rank=ranked.findIndex(function(x){return x.id===club.id})+1,place=rank?rank+" / "+ranked.length:"—",mine=table[club.id]||{};
 var form=played.map(function(m){var home=m.homeId===club.id,a=home?m.homeGoals:m.awayGoals,b=home?m.awayGoals:m.homeGoals;return a>b?"W":a===b?"D":"L"});
 var formHtml=form.map(function(x){return '<span class="tf-form-chip '+(x==="W"?"win":x==="D"?"draw":"loss")+'">'+(x==="W"?"В":x==="D"?"Н":"П")+'</span>'}).join("")||'<span class="tf-dashboard-empty">Пока нет сыгранных матчей</span>';
 var opponent=next?clubs[next.homeId===club.id?next.awayId:next.homeId]:null;
 var date=next?new Date(next.date+"T12:00:00Z").toLocaleDateString("ru-RU",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}):"Нет будущих матчей в расписании";
 var cash=Number(state.cash||0).toLocaleString("ru-RU",{maximumFractionDigits:0});
 grid.innerHTML=
 '<article class="tf-dashboard-card tf-next-match-card"><span class="tf-card-label">СЛЕДУЮЩИЙ МАТЧ</span><div class="tf-fixture-date">'+esc(date)+'</div><div class="tf-fixture-opponent">'+esc(opponent?opponent.name:"Календарь свободен")+'</div><div class="tf-fixture-meta">'+(next?(next.homeId===club.id?"Дома":"В гостях")+" · "+esc(league?league.name:"Чемпионат"):"Проверь расписание сезона")+'</div><div class="tf-fixture-actions"><button type="button" class="tf-quick-link" data-tf-page="calendar">Открыть календарь</button><button type="button" class="tf-quick-link" data-tf-page="clubs">Клубы и соперники</button></div><div class="tf-mini-kpis"><div class="tf-mini-kpi"><small>Позиция в лиге</small><b>'+place+'</b></div><div class="tf-mini-kpi"><small>Бюджет клуба</small><b>€'+cash+'</b></div></div></article>'+
 '<article class="tf-dashboard-card"><span class="tf-card-label">ФОРМА КОМАНДЫ</span><h3>Последние результаты</h3><div class="tf-form-row">'+formHtml+'</div><div class="tf-dashboard-foot"><span>Последние 5 матчей</span><b>'+(form.length?form.filter(function(x){return x==="W"}).length+" побед":"—")+'</b></div></article>'+
 '<article class="tf-dashboard-card"><span class="tf-card-label">СОСТАВ</span><h3>Глубина команды</h3><div class="tf-mini-kpis"><div class="tf-mini-kpi"><small>Футболистов</small><b>'+squad.length+'</b></div><div class="tf-mini-kpi"><small>Средний возраст</small><b>'+age.toFixed(1)+'</b></div><div class="tf-mini-kpi"><small>Средний CA</small><b>'+ca.toFixed(0)+'</b></div><div class="tf-mini-kpi"><small>Чемпионат</small><b>'+esc(league?league.name:"—")+'</b></div></div><div class="tf-quick-actions"><button type="button" class="tf-quick-link" data-tf-page="squad">Открыть состав</button></div></article>'+
 '<article class="tf-dashboard-card"><span class="tf-card-label">ТУРНИРНАЯ ЦЕЛЬ</span><h3>'+esc(league?league.name:"Лига")+'</h3><div class="tf-standing-line"><span>Текущая позиция</span><b class="tf-standing-rank">'+place+'</b></div><div class="tf-standing-line"><span>Очки</span><b>'+(mine.pts||0)+'</b></div><div class="tf-standing-line"><span>Разница мячей</span><b>'+((mine.gf||0)-(mine.ga||0))+'</b></div><div class="tf-quick-actions"><button type="button" class="tf-quick-link" data-tf-page="table">Таблица</button><button type="button" class="tf-quick-link" data-tf-page="transfers">Трансферы</button></div></article>';
 grid.querySelectorAll("[data-tf-page]").forEach(function(b){b.addEventListener("click",function(){if(typeof window.TFNavigateToPage==="function")window.TFNavigateToPage(b.getAttribute("data-tf-page"));else{var nav=document.querySelector('.nav button[data-page="'+b.getAttribute("data-tf-page")+'"]');if(nav)nav.click()}})});
}
function refresh(){setTimeout(render,40)}
["nextDay","nextEvent","managedClub"].forEach(function(id){var el=document.getElementById(id);if(el){el.addEventListener("click",refresh);el.addEventListener("change",refresh)}});
document.querySelectorAll('.nav button[data-page="home"]').forEach(function(b){b.addEventListener("click",refresh)});
render();
})();
</script>
"""
if 'id="tf-smart-dashboard-style"' not in html:
    html = html.replace("</body>", style + "\n" + runtime + "\n</body>", 1)
elif 'id="tf-smart-dashboard-runtime"' not in html:
    html = html.replace("</body>", runtime + "\n</body>", 1)

reset_old = "if(!confirm('Сбросить текущую карьеру и начать заново? Сохранение будет заменено.'))return;"
reset_new = "if((!window.TFSettings||window.TFSettings.confirmReset!==false)&&!confirm('Сбросить текущую карьеру и начать заново? Сохранение будет заменено.'))return;"
if reset_old in app:
    app = app.replace(reset_old, reset_new, 1)
elif reset_new not in app:
    raise SystemExit("Could not safely locate career reset confirmation")

app_path.write_text(app, encoding="utf-8")
html_path.write_text(html, encoding="utf-8")
# Apply the dedicated home-screen redesign after the shared dashboard and settings exist.
import subprocess
subprocess.run(
    [sys.executable, str(Path(__file__).with_name("apply-home-menu.py")), str(assets)],
    check=True,
)
print("Applied smart manager dashboard, single Settings entry, reset protection and reduced-motion preferences.")
