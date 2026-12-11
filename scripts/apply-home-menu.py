#!/usr/bin/env python3
"""Apply a compact, polished and touch-friendly TacticForge home screen."""
from pathlib import Path
import sys

assets = Path(sys.argv[1] if len(sys.argv) > 1 else "project/app/src/main/assets")
html_path = assets / "index.html"
if not html_path.is_file():
    raise SystemExit("Home menu redesign requires assets/index.html")

html = html_path.read_text(encoding="utf-8")
app_path = assets / "app.js"
if not app_path.is_file():
    raise SystemExit("Home menu navigation fix requires assets/app.js")
app = app_path.read_text(encoding="utf-8")
required = [
    'id="page-home"', 'id="welcome"', 'id="clubSummary"',
    'id="nextDay"', 'id="nextEvent"', 'class="metrics"', 'id="homeEvents"',
]
missing = [item for item in required if item not in html]
if missing:
    raise SystemExit("Home menu source structure changed; missing: " + ", ".join(missing))

eyebrow = (
    '<div class="tf-home-eyebrow">'
    '<span class="tf-home-monogram">TF</span>'
    '<span class="tf-home-brand"><b>TACTICFORGE FM</b><small>ЦЕНТР УПРАВЛЕНИЯ КЛУБОМ</small></span>'
    '<span class="tf-home-live">КАРЬЕРА АКТИВНА</span></div>'
)
if 'class="tf-home-eyebrow"' not in html:
    html = html.replace('<h1 id="welcome">', eyebrow + '\n<h1 id="welcome">', 1)

quick_nav = r'''<section id="tfHomeQuickNav" class="tf-home-quicknav" aria-label="Быстрые разделы">
  <div class="tf-home-section-heading"><b>БЫСТРЫЙ ДОСТУП</b><span>Все важные разделы под рукой</span></div>
  <div class="tf-home-quickgrid">
    <button type="button" class="tf-home-shortcut" data-tf-home-page="squad"><span class="tf-home-shortcut-icon">♙</span><span><b>Состав</b><small>Игроки и роли</small></span><i>›</i></button>
    <button type="button" class="tf-home-shortcut" data-tf-home-page="calendar"><span class="tf-home-shortcut-icon">▦</span><span><b>Календарь</b><small>Матчи и события</small></span><i>›</i></button>
    <button type="button" class="tf-home-shortcut" data-tf-home-page="table"><span class="tf-home-shortcut-icon">♜</span><span><b>Таблица</b><small>Место в лиге</small></span><i>›</i></button>
    <button type="button" class="tf-home-shortcut" data-tf-home-page="transfers"><span class="tf-home-shortcut-icon">⇄</span><span><b>Трансферы</b><small>Новые игроки</small></span><i>›</i></button>
  </div>
</section>'''
if 'id="tfHomeQuickNav"' not in html:
    events_panel = '<div class="panel"><h2>Ближайшие события</h2><div id="homeEvents"></div></div>'
    if events_panel not in html:
        raise SystemExit("Could not locate the home events panel")
    html = html.replace(events_panel, quick_nav + '\n' + events_panel, 1)

style = r"""
<style id="tf-home-menu-redesign">
#page-home{display:flex;flex-direction:column;gap:10px}
#page-home .hero{position:relative;isolation:isolate;overflow:hidden;display:grid;grid-template-columns:minmax(0,1.3fr) minmax(230px,.7fr);gap:12px;min-height:0;padding:15px;background:radial-gradient(ellipse at 92% 5%,rgba(151,42,79,.28),transparent 38%),linear-gradient(120deg,#102d4d 0%,#10233c 62%,#29182f 100%);border:1px solid #345575;border-radius:14px;box-shadow:0 9px 24px rgba(0,0,0,.2)}
#page-home .hero:after{content:"";position:absolute;z-index:-1;right:28%;top:-120px;width:210px;height:210px;border:1px solid rgba(180,205,232,.08);border-radius:50%;box-shadow:0 0 0 22px rgba(180,205,232,.025),0 0 0 46px rgba(180,205,232,.018)}
#page-home .hero>div:first-child{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;min-width:0}
.tf-home-eyebrow{display:flex;align-items:center;gap:8px;margin:0 0 8px;min-width:0}
.tf-home-monogram{width:32px;height:32px;display:grid;place-items:center;flex-shrink:0;border-radius:9px;background:linear-gradient(140deg,#28699f 0 48%,#8d294e 52%);border:1px solid #6487a9;color:#fff;font-size:11px;font-weight:1000;letter-spacing:1px}
.tf-home-brand{display:flex;flex-direction:column;gap:2px}
.tf-home-brand b{font-size:9px;letter-spacing:1.2px;color:#eaf2fc}
.tf-home-brand small{font-size:8px;letter-spacing:.5px;color:#9eb4ce}
.tf-home-live{margin-left:auto;white-space:nowrap;padding:5px 8px;border:1px solid #316c5b;border-radius:20px;background:#123d36;color:#9ce7c8;font-size:8px;font-weight:900;letter-spacing:.4px}
.tf-home-live:before{content:"";display:inline-block;width:5px;height:5px;margin-right:5px;border-radius:50%;background:#67dca5}
#page-home .hero .pill{margin:0 0 5px;padding:4px 7px;background:#1a4568;border:1px solid #426b8d;color:#c5e0f7;font-size:8px;letter-spacing:.5px}
#page-home .hero h1{max-width:680px;margin:2px 0 5px;font-size:clamp(21px,2.7vw,31px);line-height:1.08;letter-spacing:-.5px;color:#f7f9ff}
#page-home #clubSummary{max-width:620px;margin:0 0 10px;color:#b5c7dc;font-size:10px;line-height:1.4}
#page-home .hero .row{width:100%;max-width:340px;gap:7px}
#page-home .hero .row button{min-height:34px;padding:7px 10px;border-radius:7px;font-size:10px}
#page-home .hero .row #nextDay{background:linear-gradient(110deg,#28689f,#1d4b78)!important;border:1px solid #578cba!important}
#page-home .hero .row #nextEvent{background:linear-gradient(110deg,#63213f,#842b4e)!important;border:1px solid #9c4a69!important}
#page-home .hero>.panel{align-self:stretch;display:flex;flex-direction:column;justify-content:center;gap:6px;margin:0;padding:11px;background:rgba(5,16,31,.45)!important;border:1px solid rgba(126,157,191,.28)!important;border-radius:10px!important;box-shadow:none!important}
#page-home .hero>.panel h2{margin:0;font-size:12px}
#page-home .hero>.panel label{font-size:8px;color:#9fb4ce;font-weight:800;letter-spacing:.6px;text-transform:uppercase}
#page-home .hero>.panel select{min-height:32px;padding:6px 8px;background:#0b1c31!important;border-color:#385777!important;font-size:10px}
#page-home #nextFixture{margin:0;padding:8px 9px;background:linear-gradient(100deg,rgba(32,77,119,.44),rgba(92,30,57,.26))!important;border:1px solid rgba(96,140,183,.28)!important;border-left:3px solid #bd4d72!important;border-radius:7px;color:#d9e7f6;font-size:9px;line-height:1.4}
#page-home .hero>.panel>p{margin:0;font-size:8px;line-height:1.3;color:#829ab6}
#page-home .metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;margin:0}
#page-home .metric{position:relative;overflow:hidden;min-width:0;padding:9px 11px;background:linear-gradient(145deg,#102944,#0b1d34)!important;border:1px solid #294968!important;border-radius:9px!important;box-shadow:0 4px 12px rgba(0,0,0,.12)}
#page-home .metric:before{content:"";position:absolute;left:0;top:0;width:100%;height:2px;background:linear-gradient(90deg,#3679b5,#8d294e)}
#page-home .metric small{font-size:8px;letter-spacing:.45px;color:#9db3cc}
#page-home .metric b{display:block;margin:4px 0 2px;font-size:clamp(15px,1.7vw,20px);line-height:1.1;color:#f6f8fc}
#page-home .metric span{font-size:8px;line-height:1.2}
#tfHomeQuickNav{padding:10px 11px;background:linear-gradient(145deg,#10243d,#0c1b30);border:1px solid #29445f;border-radius:11px;box-shadow:0 5px 15px rgba(0,0,0,.13)}
.tf-home-section-heading{display:flex;align-items:center;gap:9px;margin:0 0 8px}
.tf-home-section-heading b{font-size:8px;letter-spacing:1px;color:#d77b98}
.tf-home-section-heading span{font-size:8px;color:#94a9c2}
.tf-home-quickgrid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
.tf-home-shortcut{display:flex;align-items:center;gap:8px;min-width:0;min-height:48px;padding:7px 8px!important;text-align:left!important;background:linear-gradient(130deg,#142f4d,#10223b)!important;border:1px solid #2e4d6c!important;border-radius:8px!important;color:#edf5ff!important;box-shadow:none!important}
.tf-home-shortcut:hover{background:linear-gradient(130deg,#1c4268,#182941)!important;border-color:#5683ac!important}
.tf-home-shortcut-icon{width:28px;height:28px;display:grid;place-items:center;flex-shrink:0;border-radius:7px;background:linear-gradient(145deg,#245b8d,#5d2343);color:#fff;font-size:15px;font-style:normal}
.tf-home-shortcut>span:nth-child(2){display:flex;flex-direction:column;gap:2px;min-width:0}
.tf-home-shortcut b{font-size:9px;line-height:1.15;color:#f1f6fc}
.tf-home-shortcut small{font-size:8px;line-height:1.15;color:#94abc5;white-space:normal}
.tf-home-shortcut i{margin-left:auto;color:#82a8cd;font-size:15px;font-style:normal}
#page-home>.panel{padding:10px 12px;background:linear-gradient(145deg,#10243d,#0b1b30)!important;border:1px solid #29445f!important;border-radius:10px!important}
#page-home>.panel h2{margin:0 0 6px;font-size:12px}
#page-home .event{grid-template-columns:70px minmax(0,1fr) auto;gap:7px;padding:7px 3px;border-color:#263e59}
#page-home .event .day{font-size:9px;color:#9dc9ed}
#page-home .event .match{font-size:9px;color:#e5edf7}
#page-home .event .result{font-size:8px;color:#d78ba3}
#page-home>.notice{margin:0;padding:8px 10px;background:#0d2036!important;border-color:#294968!important;color:#91a9c4!important;font-size:8px}
@media(max-width:850px){#page-home .hero{grid-template-columns:minmax(0,1fr) minmax(200px,.8fr);gap:8px;padding:11px}.tf-home-quickgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){#page-home .hero{grid-template-columns:minmax(0,1fr);padding:11px}#page-home .hero>.panel{display:flex;padding:9px}.tf-home-live{font-size:7px;padding:4px 6px}#page-home .metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.tf-home-quickgrid{grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}.tf-home-shortcut{min-height:45px;padding:6px!important}}
@media(max-height:520px) and (orientation:landscape){#page-home{gap:7px}#page-home .hero{grid-template-columns:minmax(0,1.3fr) minmax(210px,.7fr);padding:8px;gap:8px}#page-home .hero h1{font-size:20px}#page-home #clubSummary{margin-bottom:6px;font-size:9px}.tf-home-eyebrow{margin-bottom:5px}#page-home .hero>.panel{padding:7px}#page-home .metric{padding:6px 8px}#tfHomeQuickNav{padding:7px 9px}.tf-home-shortcut{min-height:38px;padding:5px 7px!important}}
</style>
"""
# Expose the game's own page router so every entry point uses one navigation path.
old_router = "function showPage(name){document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));"
new_router = "function showPage(name){if(!document.getElementById('page-'+name))return;document.querySelectorAll('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+name));"
if old_router in app:
    app = app.replace(old_router, new_router, 1)
elif new_router not in app:
    raise SystemExit("Could not locate the original page router; refusing unsafe navigation patch")

# Export the router immediately after its declaration, not from inside its first call.
router_end = "if(name==='save')save()}"
router_export = router_end + "\nwindow.TFNavigateToPage=showPage;"
if router_export not in app:
    if router_end not in app:
        raise SystemExit("Could not locate the end of the page router; refusing unsafe navigation patch")
    app = app.replace(router_end, router_export, 1)
app_path.write_text(app, encoding="utf-8")

if 'id="tf-home-menu-redesign"' not in html:
    html = html.replace("</head>", style + "\n</head>", 1)

runtime = r"""
<script id="tf-home-menu-runtime">
(function(){
  "use strict";
  function navigate(page){
    if(typeof window.TFNavigateToPage==="function"){window.TFNavigateToPage(page);return;}
    var target=document.querySelector('.nav button[data-page="'+page+'"]');
    if(target)target.click();
  }
  // Do not intercept the game's primary navigation. app.js owns those click handlers.
  // Home shortcuts call the shared router or fall back to the original nav button.
  document.querySelectorAll("[data-tf-home-page]").forEach(function(button){
    button.addEventListener("click",function(){navigate(button.getAttribute("data-tf-home-page"));});
  });
})();
</script>
"""
if 'id="tf-home-menu-runtime"' not in html:
    html = html.replace("</body>", runtime + "\n</body>", 1)


# Android WebView fallback: synthesize a click only when a touch did not produce one.
touch_runtime = r"""<script id="tf-android-touch-runtime">
(function () {
  "use strict";
  var pending = null;
  var timer = null;

  function actionTarget(node) {
    return node && node.closest
      ? node.closest("button, a, [role='button'], label[for]")
      : null;
  }

  function clearPending() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pending = null;
  }

  document.addEventListener("touchstart", function (event) {
    var target = actionTarget(event.target);
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") {
      clearPending();
      return;
    }
    var point = event.touches && event.touches[0];
    pending = {
      target: target,
      x: point ? point.clientX : 0,
      y: point ? point.clientY : 0,
      moved: false
    };
  }, { capture: true, passive: true });

  document.addEventListener("touchmove", function (event) {
    if (!pending) return;
    var point = event.touches && event.touches[0];
    if (point && (Math.abs(point.clientX - pending.x) > 12 || Math.abs(point.clientY - pending.y) > 12)) {
      pending.moved = true;
      if (timer !== null) clearTimeout(timer);
      timer = null;
    }
  }, { capture: true, passive: true });

  document.addEventListener("click", function (event) {
    if (!pending) return;
    var clicked = actionTarget(event.target);
    if (clicked === pending.target || (pending.target.contains && pending.target.contains(event.target))) {
      clearPending();
    }
  }, true);

  document.addEventListener("touchend", function () {
    var touch = pending;
    if (!touch) return;
    if (touch.moved) {
      clearPending();
      return;
    }
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(function () {
      if (pending !== touch) return;
      pending = null;
      timer = null;
      if (touch.target.isConnected && !touch.target.disabled &&
          touch.target.getAttribute("aria-disabled") !== "true") {
        touch.target.click();
      }
    }, 600);
  }, { capture: true, passive: true });

  document.addEventListener("touchcancel", clearPending, true);
})();
</script>"""
if 'id="tf-android-touch-runtime"' not in html:
    html = html.replace("</body>", touch_runtime + "\\n</body>", 1)

html_path.write_text(html, encoding="utf-8")
print("Applied compact TacticForge home menu redesign:", html_path)
