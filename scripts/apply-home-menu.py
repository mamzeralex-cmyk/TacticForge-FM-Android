#!/usr/bin/env python3
"""Apply a focused, touch-friendly redesign to the TacticForge home screen."""
from pathlib import Path
import sys

assets = Path(sys.argv[1] if len(sys.argv) > 1 else "project/app/src/main/assets")
html_path = assets / "index.html"
if not html_path.is_file():
    raise SystemExit("Home menu redesign requires assets/index.html")

html = html_path.read_text(encoding="utf-8")
required = [
    'id="page-home"',
    'id="welcome"',
    'id="clubSummary"',
    'id="nextDay"',
    'id="nextEvent"',
    'class="metrics"',
    'id="homeEvents"',
]
missing = [item for item in required if item not in html]
if missing:
    raise SystemExit("Home menu source structure changed; missing: " + ", ".join(missing))

# Add a clear manager-desk identity without replacing the live game data bindings.
eyebrow = '<div class="tf-home-eyebrow"><span class="tf-home-monogram">TF</span><span><b>MANAGER CONTROL ROOM</b><small>ТВОЯ КАРЬЕРА · ТВОИ РЕШЕНИЯ</small></span><span class="tf-home-live">КАРЬЕРА АКТИВНА</span></div>'
if 'class="tf-home-eyebrow"' not in html:
    html = html.replace('<h1 id="welcome">', eyebrow + '\n<h1 id="welcome">', 1)

quick_nav = r'''<section id="tfHomeQuickNav" class="tf-home-quicknav" aria-label="Быстрые разделы">
  <div class="tf-home-section-heading"><div><span>БЫСТРЫЙ ДОСТУП</span><small>Основные инструменты менеджера</small></div><span class="tf-home-section-mark">04 РАЗДЕЛА</span></div>
  <div class="tf-home-quickgrid">
    <button type="button" class="tf-home-shortcut" data-tf-home-page="squad"><span class="tf-home-shortcut-icon">♙</span><span class="tf-home-shortcut-copy"><b>Состав</b><small>Игроки и развитие</small></span><span class="tf-home-shortcut-arrow">↗</span></button>
    <button type="button" class="tf-home-shortcut" data-tf-home-page="calendar"><span class="tf-home-shortcut-icon">▦</span><span class="tf-home-shortcut-copy"><b>Календарь</b><small>Матчи и события</small></span><span class="tf-home-shortcut-arrow">↗</span></button>
    <button type="button" class="tf-home-shortcut" data-tf-home-page="table"><span class="tf-home-shortcut-icon">♜</span><span class="tf-home-shortcut-copy"><b>Турнирная таблица</b><small>Позиция в чемпионате</small></span><span class="tf-home-shortcut-arrow">↗</span></button>
    <button type="button" class="tf-home-shortcut" data-tf-home-page="transfers"><span class="tf-home-shortcut-icon">⇄</span><span class="tf-home-shortcut-copy"><b>Трансферы</b><small>Усиление команды</small></span><span class="tf-home-shortcut-arrow">↗</span></button>
  </div>
</section>'''
if 'id="tfHomeQuickNav"' not in html:
    events_panel = '<div class="panel"><h2>Ближайшие события</h2><div id="homeEvents"></div></div>'
    if events_panel not in html:
        raise SystemExit("Could not locate the home events panel for shortcut insertion")
    html = html.replace(events_panel, quick_nav + '\n' + events_panel, 1)

style = r"""
<style id="tf-home-menu-redesign">
#page-home{display:flex;flex-direction:column;gap:12px}
#page-home .hero{
  position:relative;isolation:isolate;overflow:hidden;min-height:218px;
  grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);gap:18px;
  padding:20px;border:1px solid rgba(89,139,190,.42);border-radius:17px;
  background:
    radial-gradient(ellipse at 92% 8%,rgba(160,45,82,.35),transparent 36%),
    radial-gradient(ellipse at 4% 100%,rgba(42,112,176,.25),transparent 44%),
    linear-gradient(125deg,#102b4b 0%,#10213b 56%,#27172f 100%);
  box-shadow:0 15px 34px rgba(0,0,0,.24)
}
#page-home .hero:after{
  content:"";position:absolute;z-index:-1;right:17%;top:-90px;width:230px;height:230px;
  border:1px solid rgba(190,211,239,.08);border-radius:50%;
  box-shadow:0 0 0 24px rgba(190,211,239,.025),0 0 0 50px rgba(190,211,239,.018)
}
#page-home .hero>div:first-child{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-width:0}
.tf-home-eyebrow{display:flex;align-items:center;gap:9px;margin-bottom:12px;min-width:0}
.tf-home-monogram{width:37px;height:37px;display:grid;place-items:center;flex-shrink:0;border-radius:11px;background:linear-gradient(140deg,#27639c 0 48%,#8d2449 52%);border:1px solid rgba(231,192,209,.38);color:#fff;font-size:13px;font-weight:1000;letter-spacing:1px;box-shadow:0 5px 15px #030b18}
.tf-home-eyebrow>span:nth-child(2){display:flex;flex-direction:column;gap:3px}
.tf-home-eyebrow b{font-size:9px;letter-spacing:1.55px;color:#e3edf9}
.tf-home-eyebrow small{font-size:8px;letter-spacing:.8px;color:#9eb4cf}
.tf-home-live{margin-left:auto;white-space:nowrap;padding:6px 9px;border:1px solid rgba(91,191,155,.34);border-radius:20px;background:rgba(21,92,72,.25);color:#9ce7c8;font-size:8px;font-weight:900;letter-spacing:.65px}
.tf-home-live:before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;border-radius:50%;background:#67dca5;box-shadow:0 0 8px #67dca5}
#page-home .hero h1{max-width:760px;margin:4px 0 7px;font-size:clamp(25px,3.4vw,39px);line-height:1.08;letter-spacing:-.7px;color:#f7f9ff}
#page-home #clubSummary{max-width:680px;margin:0 0 15px;color:#b5c7dc;font-size:12px;line-height:1.5}
#page-home .hero .pill{margin:0 0 3px;padding:5px 9px;background:rgba(28,66,103,.58);border-color:#42668b;color:#b8d9f5;font-size:9px;letter-spacing:.6px}
#page-home .hero .row{width:100%;max-width:390px;gap:8px}
#page-home .hero .row button{min-height:39px;padding:9px 13px;border-radius:8px;font-size:11px}
#page-home .hero .row #nextDay{background:linear-gradient(110deg,#27649b,#1d4b78)!important;border:1px solid #5b8cbb!important;box-shadow:0 5px 14px rgba(3,10,20,.2)}
#page-home .hero .row #nextEvent{background:linear-gradient(110deg,#63213f,#85294c)!important;border:1px solid #a34a6c!important}
#page-home .hero>.panel{
  align-self:stretch;display:flex;flex-direction:column;justify-content:center;gap:8px;
  margin:0;padding:15px;background:rgba(5,16,31,.48)!important;
  border:1px solid rgba(126,157,191,.28)!important;border-radius:12px!important;
  box-shadow:inset 0 1px rgba(255,255,255,.035)!important
}
#page-home .hero>.panel h2{margin:0;font-size:13px;letter-spacing:.2px}
#page-home .hero>.panel label{font-size:9px;color:#9fb4ce;font-weight:800;letter-spacing:.7px;text-transform:uppercase}
#page-home .hero>.panel select{min-height:38px;background:#0b1c31!important;border-color:#385777!important;font-size:11px}
#page-home #nextFixture{margin:0;padding:10px 11px;background:linear-gradient(100deg,rgba(32,77,119,.44),rgba(92,30,57,.26))!important;border:1px solid rgba(96,140,183,.28)!important;border-left:3px solid #bd4d72!important;border-radius:8px;color:#d9e7f6;font-size:10px;line-height:1.55}
#page-home .hero>.panel>p{margin:0;font-size:9px;line-height:1.4;color:#829ab6}
#page-home .metrics{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0}
#page-home .metric{position:relative;overflow:hidden;min-width:0;padding:12px 13px 11px;background:linear-gradient(145deg,#102944,#0b1d34)!important;border:1px solid #294968!important;border-radius:11px!important;box-shadow:0 6px 16px rgba(0,0,0,.14)}
#page-home .metric:before{content:"";position:absolute;left:0;top:0;width:100%;height:2px;background:linear-gradient(90deg,#3679b5,#8d294e)}
#page-home .metric small{font-size:8px;letter-spacing:.75px;color:#9db3cc}
#page-home .metric b{margin:5px 0 3px;font-size:clamp(17px,2vw,23px);line-height:1.1;color:#f6f8fc}
#page-home .metric span{font-size:9px;line-height:1.25}
#tfHomeQuickNav{padding:13px;background:linear-gradient(145deg,#10243d,#0c1b30);border:1px solid #29445f;border-radius:13px;box-shadow:0 7px 20px rgba(0,0,0,.15)}
.tf-home-section-heading{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
.tf-home-section-heading>div{display:flex;flex-direction:column;gap:3px}
.tf-home-section-heading>div>span{font-size:9px;font-weight:900;letter-spacing:1.3px;color:#d77b98}
.tf-home-section-heading small{font-size:9px;color:#94a9c2}
.tf-home-section-mark{padding:5px 7px;border-radius:6px;background:#142e4b;border:1px solid #355675;color:#9fc6e8;font-size:8px;font-weight:900;letter-spacing:.6px}
.tf-home-quickgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.tf-home-shortcut{
  display:flex;align-items:center;gap:9px;min-width:0;min-height:61px;padding:9px 10px!important;
  text-align:left!important;background:linear-gradient(130deg,#142f4d,#10223b)!important;
  border:1px solid #2e4d6c!important;border-radius:9px!important;color:#edf5ff!important;
  box-shadow:none!important;transform:none!important
}
.tf-home-shortcut:hover{background:linear-gradient(130deg,#1c4268,#182941)!important;border-color:#5683ac!important;filter:none}
.tf-home-shortcut-icon{width:31px;height:31px;display:grid;place-items:center;flex-shrink:0;border-radius:8px;background:linear-gradient(145deg,#245b8d,#5d2343);color:#fff;font-size:17px}
.tf-home-shortcut-copy{display:flex;flex-direction:column;gap:3px;min-width:0}
.tf-home-shortcut-copy b{font-size:10px;line-height:1.2;color:#f1f6fc}
.tf-home-shortcut-copy small{font-size:8px;line-height:1.2;color:#94abc5;white-space:normal}
.tf-home-shortcut-arrow{margin-left:auto;align-self:flex-start;color:#82a8cd;font-size:12px}
#page-home> .panel{padding:13px;background:linear-gradient(145deg,#10243d,#0b1b30)!important;border-color:#29445f!important;border-radius:12px!important}
#page-home> .panel h2{font-size:13px;margin-bottom:8px}
#page-home .event{grid-template-columns:78px minmax(0,1fr) auto;gap:8px;padding:9px 4px;border-color:#263e59}
#page-home .event .day{font-size:10px;color:#9dc9ed}
#page-home .event .match{font-size:10px;color:#e5edf7}
#page-home .event .result{font-size:9px;color:#d78ba3}
#page-home>.notice{margin:0;background:#0d2036!important;border-color:#294968!important;color:#91a9c4!important;font-size:9px}
@media(max-width:900px){
  #page-home .hero{grid-template-columns:minmax(0,1fr) minmax(220px,.8fr);gap:10px;padding:14px}
  #page-home .hero>.panel{padding:11px}
  .tf-home-quickgrid{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(max-width:620px){
  #page-home .hero{grid-template-columns:minmax(0,1fr);padding:13px}
  #page-home .hero:after{right:-70px;top:-105px}
  #page-home .hero>.panel{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px}
  #page-home .hero>.panel h2,#page-home .hero>.panel label,#page-home .hero>.panel select,#page-home .hero>.panel p{grid-column:1/-1}
  #page-home #nextFixture{grid-column:1/-1}
  #page-home .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
  .tf-home-quickgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  .tf-home-shortcut{min-height:55px;padding:7px!important;gap:7px}
  .tf-home-shortcut-icon{width:28px;height:28px}
}
@media(max-height:520px) and (orientation:landscape){
  #page-home .hero{min-height:0;padding:10px;grid-template-columns:minmax(0,1.2fr) minmax(220px,.8fr)}
  .tf-home-eyebrow{margin-bottom:5px}
  .tf-home-monogram{width:29px;height:29px}
  #page-home .hero h1{font-size:22px}
  #page-home #clubSummary{margin-bottom:7px;font-size:10px}
  #page-home .hero>.panel{padding:8px}
  #page-home .metrics{gap:5px}
  #page-home .metric{padding:7px}
  #tfHomeQuickNav{padding:8px}
  .tf-home-shortcut{min-height:43px;padding:5px 7px!important}
  .tf-home-shortcut-icon{width:25px;height:25px;font-size:14px}
}
</style>
"""
if 'id="tf-home-menu-redesign"' not in html:
    if "</head>" in html:
        html = html.replace("</head>", style + "\n</head>", 1)
    else:
        html = style + "\n" + html

runtime = r"""
<script id="tf-home-menu-runtime">
(function(){
  "use strict";
  var buttons=document.querySelectorAll("[data-tf-home-page]");
  buttons.forEach(function(button){
    button.addEventListener("click",function(){
      var page=button.getAttribute("data-tf-home-page");
      var target=document.querySelector('.nav button[data-page="'+page+'"]');
      if(!target)target=document.querySelector('#tf-fm-rail [data-tf-key="'+({squad:"футболисты",calendar:"календарь",table:"турнирная таблица",transfers:"трансферы"}[page]||"")+'"]');
      if(target)target.click();
    });
  });
})();
</script>
"""
if 'id="tf-home-menu-runtime"' not in html:
    html = html.replace("</body>", runtime + "\n</body>", 1)

html_path.write_text(html, encoding="utf-8")
print("Applied TacticForge home menu redesign:", html_path)
