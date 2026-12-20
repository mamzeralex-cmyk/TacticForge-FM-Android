set -euo pipefail
cat <<'EOF' > /tmp/tf_start_menu_block.html
<style id="tf-start-menu-style">
  body.tf-start-menu-open { overflow:hidden !important; }
  #tf-start-menu {
    position:fixed; inset:0; z-index:100100; display:flex; align-items:center;
    justify-content:center; overflow:auto; padding:clamp(10px,2.4vh,24px);
    background:radial-gradient(ellipse at 50% 4%,rgba(53,128,157,.24),transparent 42%),linear-gradient(145deg,#050c17 0%,#091727 48%,#07111d 100%);
    color:#f2f7fc; font-family:Arial,system-ui,sans-serif; isolation:isolate;
  }
  #tf-start-menu[hidden] { display:none !important; }
  #tf-start-menu .tf-menu-stage {
    position:relative; isolation:isolate; display:grid;
    grid-template-columns:minmax(0,1.08fr) minmax(280px,.82fr);
    grid-template-areas:"edition save" "headline save" "tagline actions" "divider divider" "utilities utilities" "online online" "footer footer";
    column-gap:clamp(24px,4.2vw,58px); row-gap:0; align-content:center;
    width:min(100%,1080px); min-height:min(690px,calc(100vh - 32px)); max-height:calc(100vh - 20px);
    overflow:auto; padding:clamp(24px,4.4vw,54px);
    border:1px solid rgba(133,183,208,.26); border-radius:24px;
    background:linear-gradient(90deg,rgba(4,12,23,.82) 0%,rgba(5,14,26,.76) 42%,rgba(7,17,31,.96) 100%);
    box-shadow:0 34px 100px rgba(0,0,0,.62),inset 0 1px 0 rgba(255,255,255,.07);
    animation:tf-menu-enter .48s cubic-bezier(.2,.8,.2,1) both;
  }
  #tf-start-menu .tf-menu-stage::before {
    content:""; position:absolute; z-index:-1; inset:0; pointer-events:none;
    background:linear-gradient(180deg,rgba(3,10,19,.14),rgba(3,10,19,.12) 48%,rgba(3,10,19,.86)),linear-gradient(90deg,transparent 0%,rgba(4,12,22,.20) 48%,rgba(4,12,22,.72) 100%),repeating-linear-gradient(90deg,transparent 0 11.8%,rgba(204,230,240,.035) 12% 12.15%,transparent 12.3% 24%);
  }
  #tf-start-menu .tf-menu-stage::after {
    content:""; position:absolute; left:0; right:0; bottom:0; height:5px;
    background:linear-gradient(90deg,#35c3b0 0%,#237d9c 48%,#d1a85d 100%); opacity:.95; pointer-events:none;
  }
  #tf-start-menu .tf-menu-brand-splash {
    position:absolute; z-index:-2; inset:0; display:block; width:100%; height:100%;
    max-height:none; margin:0; border:0; border-radius:inherit; background:#071321;
    object-fit:cover; object-position:center 38%; opacity:.78; filter:saturate(.76) contrast(1.08);
  }
  #tf-start-menu .tf-menu-brand-splash.tf-menu-brand-fallback { object-fit:contain; padding:8%; }
  #tf-start-menu .tf-menu-edition {
    grid-area:edition; align-self:end; margin:0 0 13px; color:#82d8c8;
    font-size:9px; font-weight:950; letter-spacing:.24em; text-transform:uppercase;
  }
  #tf-start-menu .tf-menu-headline { grid-area:headline; align-self:center; min-width:0; }
  #tf-start-menu .tf-menu-headline h1 {
    margin:0; color:#f7fbff; font-size:clamp(42px,6.1vw,76px); font-weight:950;
    letter-spacing:-.075em; line-height:.92; text-shadow:0 8px 34px rgba(0,0,0,.42);
  }
  #tf-start-menu .tf-menu-headline h1 span { display:inline-block; margin-left:5px; color:#69d0bc; font-size:.72em; letter-spacing:-.055em; }
  #tf-start-menu .tf-menu-headline p { margin:15px 0 0; color:#d5e0eb; font-size:clamp(12px,1.25vw,15px); font-weight:650; letter-spacing:.015em; }
  #tf-start-menu .tf-menu-tagline { grid-area:tagline; align-self:start; margin:14px 0 0; color:#91a9bf; font-size:9px; font-weight:850; letter-spacing:.16em; }
  #tf-start-menu .tf-menu-save {
    grid-area:save; align-self:center; display:grid; grid-template-columns:54px minmax(0,1fr) auto;
    align-items:center; gap:13px; width:100%; min-height:92px; margin:0 0 15px; padding:16px;
    border:1px solid rgba(118,203,197,.48); border-radius:15px;
    background:linear-gradient(120deg,rgba(15,83,99,.96),rgba(17,48,72,.97) 58%,rgba(35,47,72,.98));
    color:#f4f9ff; text-align:left; cursor:pointer;
    box-shadow:0 14px 38px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.12);
    transition:transform .18s ease,border-color .18s ease,filter .18s ease;
  }
  #tf-start-menu .tf-menu-save:hover { transform:translateY(-2px); border-color:#8ae3d2; filter:brightness(1.08); }
  #tf-start-menu .tf-menu-save-icon {
    display:grid; place-items:center; width:48px; height:48px; border:1px solid rgba(210,242,242,.5);
    border-radius:14px; background:linear-gradient(145deg,#20a59d,#15507b); color:#f0fffc;
    font-size:24px; box-shadow:0 5px 16px rgba(0,0,0,.2);
  }
  #tf-start-menu .tf-menu-save-copy { min-width:0; }
  #tf-start-menu .tf-menu-save-copy b { display:block; margin-bottom:6px; color:#f4fffc; font-size:12px; font-weight:950; letter-spacing:.075em; }
  #tf-start-menu .tf-menu-save-copy small { display:block; overflow:hidden; color:#c0d5df; font-size:10px; text-overflow:ellipsis; white-space:nowrap; }
  #tf-start-menu .tf-menu-save-arrow { color:#b5eee2; font-size:25px; }
  #tf-start-menu .tf-menu-actions { grid-area:actions; display:grid; align-self:start; gap:9px; }
  #tf-start-menu .tf-menu-action {
    display:flex; align-items:center; justify-content:space-between; gap:10px; width:100%; min-height:45px;
    padding:12px 15px; border:1px solid rgba(166,190,211,.2); border-radius:10px;
    background:rgba(22,39,59,.88); color:#e7f0f8; font-size:10px; font-weight:950;
    letter-spacing:.055em; text-align:left; cursor:pointer; backdrop-filter:blur(8px);
    transition:background .16s ease,border-color .16s ease,transform .16s ease;
  }
  #tf-start-menu .tf-menu-action:hover,#tf-start-menu .tf-menu-action:focus-visible { border-color:#68cbb8; background:rgba(27,65,78,.96); outline:none; }
  #tf-start-menu .tf-menu-action:active { transform:translateY(1px); }
  #tf-start-menu .tf-menu-action.primary { border-color:rgba(83,204,175,.5); background:linear-gradient(100deg,rgba(21,119,111,.96),rgba(26,144,126,.94)); color:#f2fffb; }
  #tf-start-menu .tf-menu-action.primary:hover { background:linear-gradient(100deg,#168d84,#25a98f); }
  #tf-start-menu .tf-menu-action .tf-menu-action-mark { color:#a5e8d9; font-size:16px; }
  #tf-start-menu .tf-menu-divider { grid-area:divider; height:1px; margin:24px 0 13px; background:linear-gradient(90deg,rgba(105,201,187,.42),rgba(120,151,179,.17),transparent); }
  #tf-start-menu .tf-menu-utilities { grid-area:utilities; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:8px; }
  #tf-start-menu .tf-menu-utility {
    min-height:38px; padding:9px 10px; border:1px solid rgba(151,180,202,.16); border-radius:9px;
    background:rgba(11,28,47,.78); color:#cbd9e6; font-size:9px; font-weight:850; cursor:pointer;
    transition:border-color .16s ease,background .16s ease;
  }
  #tf-start-menu .tf-menu-utility:hover { border-color:#5bb7ad; background:rgba(28,57,69,.92); }
  #tf-start-menu .tf-menu-online-note { grid-area:online; margin:12px 0 0; padding:8px 10px; border:1px solid rgba(100,147,169,.18); border-radius:8px; background:rgba(6,19,33,.56); color:#89a4b9; font-size:8px; font-weight:850; letter-spacing:.08em; text-align:center; }
  #tf-start-menu .tf-menu-footer { grid-area:footer; display:flex; justify-content:space-between; gap:10px; margin-top:12px; color:#748da5; font-size:8px; font-weight:800; letter-spacing:.12em; }
  #tf-start-menu .tf-menu-dialog { position:absolute; inset:0; z-index:3; display:flex; align-items:center; justify-content:center; padding:12px; border-radius:inherit; background:rgba(3,8,17,.82); backdrop-filter:blur(9px); }
  #tf-start-menu .tf-menu-dialog[hidden] { display:none !important; }
  #tf-start-menu .tf-menu-dialog-card { width:min(100%,410px); max-height:100%; overflow:auto; padding:19px; border:1px solid #42667d; border-radius:14px; background:linear-gradient(145deg,#15283e,#101c30); box-shadow:0 18px 50px rgba(0,0,0,.5); }
  #tf-start-menu .tf-menu-dialog-card h2 { margin:0 0 10px; color:#f2f7fb; font-size:18px; }
  #tf-start-menu .tf-menu-dialog-card p,#tf-start-menu .tf-menu-dialog-card li { color:#afc1d1; font-size:11px; line-height:1.55; }
  #tf-start-menu .tf-menu-dialog-card ul { padding-left:18px; }
  #tf-start-menu .tf-menu-dialog-card .tf-menu-dialog-close { width:100%; margin-top:10px; padding:10px; border:1px solid #42627b; border-radius:8px; background:#29445d; color:#f1f7fc; font-weight:900; }
  @keyframes tf-menu-enter { from { opacity:0; transform:translateY(12px) scale(.992); } to { opacity:1; transform:translateY(0) scale(1); } }
  @media (max-width:720px) {
    #tf-start-menu { padding:8px; }
    #tf-start-menu .tf-menu-stage {
      width:min(100%,560px); min-height:0; max-height:calc(100vh - 16px);
      grid-template-columns:minmax(0,1fr);
      grid-template-areas:"edition" "headline" "tagline" "save" "actions" "divider" "utilities" "online" "footer";
      padding:clamp(18px,5vw,28px); border-radius:18px;
    }
    #tf-start-menu .tf-menu-edition { margin-bottom:10px; font-size:8px; }
    #tf-start-menu .tf-menu-headline h1 { font-size:clamp(34px,10vw,52px); }
    #tf-start-menu .tf-menu-headline p { margin-top:9px; font-size:12px; }
    #tf-start-menu .tf-menu-tagline { margin-top:8px; font-size:8px; }
    #tf-start-menu .tf-menu-save { min-height:68px; margin:16px 0 10px; padding:10px; }
    #tf-start-menu .tf-menu-save-icon { width:42px; height:42px; }
    #tf-start-menu .tf-menu-action { min-height:40px; padding:10px 12px; }
    #tf-start-menu .tf-menu-divider { margin:16px 0 10px; }
    #tf-start-menu .tf-menu-stage::after { height:4px; }
  }
  @media (orientation:landscape) and (max-height:620px) and (min-width:721px) {
    #tf-start-menu { padding:7px; }
    #tf-start-menu .tf-menu-stage { width:min(100%,1000px); min-height:0; max-height:calc(100vh - 14px); padding:16px 28px; border-radius:16px; }
    #tf-start-menu .tf-menu-headline h1 { font-size:clamp(34px,5vw,52px); }
    #tf-start-menu .tf-menu-headline p { margin-top:8px; }
    #tf-start-menu .tf-menu-divider { margin:13px 0 8px; }
    #tf-start-menu .tf-menu-utility { min-height:32px; padding:6px; }
    #tf-start-menu .tf-menu-online-note { margin-top:7px; padding:5px; }
    #tf-start-menu .tf-menu-footer { margin-top:7px; }
  }
  html.tf-reduced-motion *,html.tf-reduced-motion *::before,html.tf-reduced-motion *::after { transition:none !important; animation:none !important; scroll-behavior:auto !important; }
  @media (prefers-reduced-motion:reduce) { #tf-start-menu *,#tf-start-menu *::before,#tf-start-menu *::after { transition:none !important; animation:none !important; } }
</style>
<section id="tf-start-menu" role="dialog" aria-modal="true" aria-label="Главное меню TacticForge FM">
  <div class="tf-menu-stage">
    <img class="tf-menu-brand-splash" src="./branding/tf-splash.webp" alt="TacticForge FM — официальная эмблема на стадионе" onerror="this.onerror=null;this.classList.add('tf-menu-brand-fallback');this.src='./branding/tf-launcher.webp';" width="640" height="360">
    <div class="tf-menu-edition">FOOTBALL MANAGEMENT SIMULATION · 2026</div>
    <div class="tf-menu-headline"><h1>TACTICFORGE <span>FM</span></h1><p>Создай клуб. Построй династию.</p></div>
    <p class="tf-menu-tagline">ТВОЯ КОМАНДА · ТВОИ РЕШЕНИЯ · ТВОЯ ИСТОРИЯ</p>
    <button type="button" class="tf-menu-save" id="tf-menu-continue">
      <span class="tf-menu-save-icon" aria-hidden="true">◉</span>
      <span class="tf-menu-save-copy"><b id="tf-menu-save-title">ПОСЛЕДНЯЯ КАРЬЕРА</b><small id="tf-menu-save-detail">Продолжить сохранённую игру</small></span>
      <span class="tf-menu-save-arrow" aria-hidden="true">›</span>
    </button>
    <div class="tf-menu-actions">
      <button type="button" class="tf-menu-action primary" id="tf-menu-new">НАЧАТЬ НОВУЮ КАРЬЕРУ <span class="tf-menu-action-mark">＋</span></button>
      <button type="button" class="tf-menu-action" id="tf-menu-load">ЗАГРУЗИТЬ СОХРАНЕНИЕ <span class="tf-menu-action-mark">↥</span></button>
    </div>
    <div class="tf-menu-divider"></div>
    <div class="tf-menu-utilities">
      <button type="button" class="tf-menu-utility" id="tf-menu-settings">Настройки</button>
      <button type="button" class="tf-menu-utility" id="tf-menu-guide">Руководство</button>
      <button type="button" class="tf-menu-utility" id="tf-menu-about">О проекте</button>
    </div>
    <div class="tf-menu-online-note">ОФЛАЙН-КАРЬЕРА · ОНЛАЙН-РЕЖИМ ПОКА НЕ ДОСТУПЕН</div>
    <div class="tf-menu-footer"><span>TACTICFORGE FM · 2.1.0</span><span>WORLD DATABASE</span></div>
    <div class="tf-menu-dialog" id="tf-menu-dialog" hidden>
      <div class="tf-menu-dialog-card">
        <h2 id="tf-menu-dialog-title">TacticForge FM</h2>
        <div id="tf-menu-dialog-content"></div>
        <button type="button" class="tf-menu-dialog-close" id="tf-menu-dialog-close">ЗАКРЫТЬ</button>
      </div>
    </div>
  </div>
</section>
<script id="tf-start-menu-script">
(function () {
  "use strict";
  var menu = document.getElementById("tf-start-menu");
  if (!menu || menu.dataset.ready === "1") return;
  menu.dataset.ready = "1";
  // Reveal the application only after the start menu is mounted over it.
  document.documentElement.classList.add("tf-startup-menu-mounted");
  document.body.classList.add("tf-start-menu-open");
  var byId = function (id) { return document.getElementById(id); };
  var dialog = byId("tf-menu-dialog");
  var title = byId("tf-menu-dialog-title");
  var content = byId("tf-menu-dialog-content");
  function closeMenu() {
    menu.hidden = true;
    document.body.classList.remove("tf-start-menu-open");
  }
  function openDialog(heading, html) {
    title.textContent = heading;
    content.innerHTML = html;
    dialog.hidden = false;
    var close = byId("tf-menu-dialog-close");
    if (close) close.focus();
  }
  function getCareerSummary() {
    var api = window.TFGame;
    if (!api || !api.state) return "Игровая база загружена";
    var state = api.state;
    var club = (state.clubs || []).filter(function (item) { return item.id === state.managedClubId; })[0];
    var clubName = club ? club.name : "Клуб не выбран";
    var year = Number(String(state.date || "2026-07-01").slice(0,4));
    var month = Number(String(state.date || "2026-07-01").slice(5,7));
    var season = month >= 7 ? year + "/" + String(year + 1).slice(-2) : (year - 1) + "/" + String(year).slice(-2);
    return clubName + " · " + season + " · " + String(state.date || "").split("-").reverse().join(".");
  }
  function finishNewCareer() {
    var previousBrowserCareer = null;
    var previousCreateManager = null;
    var previousSelectClub = null;
    var browserSnapshotReady = false;

    function restoreBrowserItem(key, value) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
    function rollbackCareerStart() {
      try {
        if (browserSnapshotReady) {
          restoreBrowserItem("tacticforge_career_v2", previousBrowserCareer);
          restoreBrowserItem("tf_new_career_create_manager", previousCreateManager);
          restoreBrowserItem("tf_new_career_select_club", previousSelectClub);
        } else {
          localStorage.removeItem("tf_new_career_create_manager");
          localStorage.removeItem("tf_new_career_select_club");
        }
      } catch (rollbackError) {}
    }
    try {
      // Snapshot the browser fallback before changing any storage. If Android
      // cannot confirm the reset, restore the previous browser copy and flags.
      previousBrowserCareer = localStorage.getItem("tacticforge_career_v2");
      previousCreateManager = localStorage.getItem("tf_new_career_create_manager");
      previousSelectClub = localStorage.getItem("tf_new_career_select_club");
      browserSnapshotReady = true;

      // Store the profile step before clearing anything so a storage error cannot
      // accidentally turn a failed "new career" request into a partial reset.
      localStorage.setItem("tf_new_career_create_manager", "1");
      localStorage.removeItem("tf_new_career_select_club");
      localStorage.removeItem("tacticforge_career_v2");
      if (localStorage.getItem("tacticforge_career_v2") !== null) {
        throw new Error("Browser career storage did not confirm removal.");
      }

      // Android saves live in SharedPreferences/AtomicFile, not localStorage.
      // Verify the native copy as well. Android WebView may surface a nullable
      // Kotlin String as either null or undefined, so both mean "no saved data".
      var nativeStorage = window.TFNativeStorage;
      if (nativeStorage && typeof nativeStorage.clearCareer === "function") {
        var clearResult = nativeStorage.clearCareer();
        if (clearResult !== true && clearResult !== "OK") {
          throw new Error("Android storage did not confirm career removal.");
        }
        if (typeof nativeStorage.loadCareer !== "function") {
          throw new Error("Android storage cannot verify career removal.");
        }
        var remainingCareer = nativeStorage.loadCareer();
        if (remainingCareer != null && remainingCareer !== "") {
          throw new Error("The previous Android career is still present.");
        }
      }
    } catch (e) {
      rollbackCareerStart();
      openDialog("Не удалось начать карьеру",
        "<p>Не удалось подтвердить очистку предыдущего сохранения. Новая карьера не запущена.</p>");
      return;
    }
    window.location.reload();
  }
  function startNewCareer() {
    var menuWasHidden = menu.hidden;
    menu.hidden = false;
    document.body.classList.add("tf-start-menu-open");
    openDialog("Начать новую карьеру?", "<p>Текущее сохранение будет заменено. Сначала ты создашь профиль нового менеджера, затем выберешь клуб.</p><div style='display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px'><button type='button' class='tf-menu-action primary' id='tf-menu-confirm-new'>ПРОДОЛЖИТЬ</button><button type='button' class='tf-menu-action' id='tf-menu-cancel-new'>ОТМЕНА</button></div>");

    var confirmButton = byId("tf-menu-confirm-new");
    var cancelButton = byId("tf-menu-cancel-new");
    var closeButton = byId("tf-menu-dialog-close");
    if (confirmButton) confirmButton.addEventListener("click", function () {
      confirmButton.disabled = true;
      confirmButton.textContent = "ПОДГОТОВКА...";
      finishNewCareer();
    }, { once: true });
    if (cancelButton) cancelButton.addEventListener("click", function () {
      dialog.hidden = true;
      if (menuWasHidden) closeMenu();
    }, { once: true });
    if (closeButton && menuWasHidden) closeButton.addEventListener("click", closeMenu, { once: true });
    if (menuWasHidden) dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeMenu();
    }, { once: true });
  }
  window.TFRequestNewCareer = startNewCareer;
  byId("tf-menu-continue").addEventListener("click", closeMenu);
  byId("tf-menu-new").addEventListener("click", startNewCareer);
  byId("tf-menu-load").addEventListener("click", function () {
    var picker = byId("importSave");
    if (picker) picker.click();
    else openDialog("Загрузка сохранения", "<p>Кнопка импорта сохранения пока недоступна.</p>");
  });
  byId("tf-menu-settings").addEventListener("click", function () {
    var reduced = false;
    try { reduced = localStorage.getItem("tf_reduce_motion") === "1"; } catch (e) {}
    openDialog("Настройки", '<p>Настройки интерфейса TacticForge FM.</p><label style="display:flex;align-items:center;gap:10px;color:#e4edf5;font-size:12px"><input id="tf-menu-reduced-motion" type="checkbox" style="width:auto" ' + (reduced ? "checked" : "") + '> Уменьшить анимацию интерфейса</label><p>Игровое время и симуляция продолжают работать независимо от этих настроек.</p>');
    var toggle = byId("tf-menu-reduced-motion");
    if (toggle) toggle.addEventListener("change", function () {
      try { localStorage.setItem("tf_reduce_motion", toggle.checked ? "1" : "0"); } catch (e) {}
      document.documentElement.classList.toggle("tf-reduced-motion", toggle.checked);
    });
  });
  byId("tf-menu-guide").addEventListener("click", function () {
    openDialog("Краткое руководство", "<p><b>Продолжить карьеру</b> — открыть текущую команду и календарь.</p><p><b>Новая карьера</b> — начать заново и выбрать клуб в разделе «Клубы и лиги».</p><p><b>Загрузить сохранение</b> — импортировать резервную копию JSON, созданную в разделе «Сохранение».</p><p>Внутри игры используйте левую панель навигации для перехода к составу, календарю, таблице и трансферам.</p>");
  });
  byId("tf-menu-about").addEventListener("click", function () {
    var world = window.TFGame && typeof window.TFGame.getWorld === "function" ? window.TFGame.getWorld() : null;
    var clubs = world && world.clubs ? world.clubs.length : 137;
    var leagues = world && world.leagues ? world.leagues.length : 6;
    var players = window.TFGame && window.TFGame.state ? window.TFGame.state.players.length : 3000;
    openDialog("О TacticForge FM", "<p>Футбольный менеджер с локальной карьерой и симуляцией игрового мира.</p><p><b>" + clubs + "</b> клубов · <b>" + leagues + "</b> чемпионатов · <b>" + players.toLocaleString("ru-RU") + "</b> футболистов в базе.</p><p>Сохранения хранятся на устройстве. Экспортируйте резервную копию перед переносом игры.</p>");
  });
  byId("tf-menu-dialog-close").addEventListener("click", function () { dialog.hidden = true; });
  dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.hidden = true; });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      if (!dialog.hidden) dialog.hidden = true;
    }
  });
  var importInput = byId("importSave");
  if (importInput && typeof importInput.onchange === "function") {
    var originalImportHandler = importInput.onchange;
    importInput.onchange = async function (event) {
      var previousCareerState = window.TFGame && window.TFGame.state;
      await originalImportHandler.call(this, event);
      if (window.TFGame && window.TFGame.state && window.TFGame.state !== previousCareerState) {
        closeMenu();
      }
    };
  }
  var saveDetail = byId("tf-menu-save-detail");
  var saveTitle = byId("tf-menu-save-title");
  if (saveDetail) saveDetail.textContent = getCareerSummary();
  if (saveTitle) saveTitle.textContent = "ПРОДОЛЖИТЬ КАРЬЕРУ";
  try {
    // Keep the game unobstructed while the manager form or club picker is active.
    if (localStorage.getItem("tf_new_career_create_manager") === "1" ||
        localStorage.getItem("tf_new_career_select_club") === "1") closeMenu();
  } catch (e) {}
  try {
    document.documentElement.classList.toggle("tf-reduced-motion", localStorage.getItem("tf_reduce_motion") === "1");
  } catch (e) {}
})();
</script>
EOF

ASSETS_DIR="$ASSETS_DIR" python3 - <<'PY'
import os
from pathlib import Path

assets = Path(os.environ["ASSETS_DIR"])
index_path = assets / "index.html"
app_path = assets / "app.js"
menu_block = Path("/tmp/tf_start_menu_block.html").read_text(encoding="utf-8")
career_block_path = Path("/tmp/tf_career_match_block.html")
if not career_block_path.is_file():
    raise SystemExit("Cannot find the FM rail and match integration source block.")
career_block = career_block_path.read_text(encoding="utf-8")
if not index_path.is_file():
    raise SystemExit("Cannot find app index.html for start menu injection: " + str(index_path))
if not app_path.is_file():
    raise SystemExit("Cannot find the game app.js: " + str(app_path))

html = index_path.read_text(encoding="utf-8")
startup_guard = """<style id="tf-startup-paint-guard">
html:not(.tf-startup-menu-mounted) body > :not(#tf-start-menu):not(script):not(style) {
  visibility: hidden !important;
}
</style>"""
guard_id = 'id="tf-startup-paint-guard"'
if html.count(guard_id) > 1:
    raise SystemExit("Expected at most one startup paint guard.")
if guard_id not in html:
    head_start = html.lower().find("<head")
    head_end = html.find(">", head_start)
    if head_start < 0 or head_end < 0:
        raise SystemExit("Cannot install startup paint guard: HTML head is missing.")
    html = html[:head_end + 1] + chr(10) + startup_guard + html[head_end + 1:]
else:
    guard_start = html.find("<style", html.find(guard_id) - 24)
    guard_end = html.find("</style>", guard_start)
    if guard_start < 0 or guard_end < 0:
        raise SystemExit("Startup paint guard is malformed.")
    html = html[:guard_start] + startup_guard + html[guard_end + len("</style>"):]
if 'id="tf-career-match-script"' not in html:
    if "</body>" in html:
        html = html.replace("</body>", career_block + "\n</body>", 1)
    else:
        html += career_block
    print("Restored missing FM rail and match integration.")
if 'id="tf-start-menu"' not in html:
    if "</body>" in html:
        html = html.replace("</body>", menu_block + "\n</body>", 1)
    else:
        html += menu_block
    print("Injected TacticForge FM start menu into:", index_path)
else:
    # The source archive may already contain an older menu. Refresh its
    # script instead of silently keeping the stale confirmation handler.
    menu_marker = '<script id="tf-start-menu-script">'
    if menu_block.count(menu_marker) != 1 or html.count(menu_marker) != 1:
        raise SystemExit("Expected exactly one existing and one replacement start-menu script.")
    source_start = menu_block.find(menu_marker)
    source_end = menu_block.find("</script>", source_start)
    current_start = html.find(menu_marker)
    current_end = html.find("</script>", current_start)
    if source_start < 0 or source_end < 0 or current_start < 0 or current_end < 0:
        raise SystemExit("Could not locate the complete start-menu script for replacement.")
    replacement_script = menu_block[source_start:source_end + len("</script>")]
    html = html[:current_start] + replacement_script + html[current_end + len("</script>"):]
    print("Updated existing TacticForge FM start menu script:", index_path)
if html.count('id="tf-career-match-script"') != 1:
    raise SystemExit("Expected exactly one FM career/match integration script.")
if html.count('id="tf-start-menu-script"') != 1:
    raise SystemExit("Expected exactly one TacticForge start menu script.")

def replace_match_ui_once(source, old, new, label):
    count = source.count(old)
    if count == 1:
        return source.replace(old, new, 1)

    # Source archives may ship a different whitespace/overflow variant.
    # Normalize the live-stage rule structurally instead of failing on formatting.
    if label == "separate live scroll viewport":
        import re
        pattern = r"(?m)^\s*#tf-live-stage:not\(\.hidden\)\s*\{[^}]*\}"
        matches = list(re.finditer(pattern, source))
        if len(matches) == 1:
            return source[:matches[0].start()] + new.strip() + source[matches[0].end():]
        raise SystemExit(
            "Expected one live-stage CSS rule for " + label +
            ", found " + str(len(matches)) +
            " (literal source matches: " + str(count) + ")"
        )

    if label == "fixed live HUD outside the scroll viewport":
        # Source archives may use a different .tf-cm-bar declaration.
        # Add a narrowly scoped final override instead of relying on exact CSS text.
        hud_override = """<style id="tf-live-hud-layout-override">
#tf-live-stage .tf-cm-bar {
  position: relative !important;
  top: auto !important;
  z-index: 20 !important;
  flex: 0 0 auto !important;
}
  /* Hide the player hint until a player is actually selected; keep pitch touch targets clear. */
  #tf-live-stage #tfSelectedPlayerInfo:not(.is-selected) {
    display:none !important;
  }
  #tf-live-stage #tfSelectedPlayerInfo.is-selected {
    position:absolute !important;
    left:8px !important;
    right:auto !important;
    top:auto !important;
    bottom:8px !important;
    width:clamp(120px,22vw,176px) !important;
    max-width:calc(100% - 24px) !important;
    max-height:34px !important;
    padding:5px 7px !important;
    font-size:7px !important;
    line-height:1.2 !important;
    z-index:24 !important;
  }
  /* The pitch stays clear; only a small tactical shortcut floats in the corner. */
  #tf-live-stage #tfLiveSidePanel {
    width:clamp(54px,7vw,64px) !important;
    min-width:54px !important;
    max-width:18vw !important;
    gap:2px !important;
  }
  #tf-live-stage #tfLiveControlDrawer summary {
    min-height:38px !important;
    padding:7px 4px !important;
    justify-content:center !important;
  }
  #tf-live-stage #tfLiveControlDrawer summary span {
    font-size:7.5px !important;
    line-height:1 !important;
    letter-spacing:.04em !important;
    text-align:center !important;
  }
  #tf-live-stage #tfLiveControlDrawer summary small {
    display:none !important;
  }
  @media (orientation:landscape) and (max-width:799px) {
    #tf-live-stage #tfLiveSidePanel {
      width:clamp(88px,11vw,100px) !important;
      max-width:24vw !important;
    }
  }
  @media (orientation:landscape) and (max-height:520px) {
    #tf-live-stage #tfLiveSidePanel {
      width:clamp(92px,8vw,108px) !important;
    }
    #tf-live-stage #tfSelectedPlayerInfo {
      max-height:26px !important;
      padding:3px 5px !important;
      font-size:6.5px !important;
    }
  }
</style>"""
        if hud_override not in source:
            if "</body>" in source:
                return source.replace("</body>", hud_override + "\\n</body>", 1)
            return source + "\\n" + hud_override

    if label == "live scroll area opening" or label == "live scroll area closing":
        # Build the scroll wrapper from the live DOM in the script below.
        # The source archive may store the canvas as generated markup rather than a literal tag.
        return source

    if label == "live scroll area reference":
        import re
        has_scroll_area = re.search(r'\bvar\s+liveScrollArea\s*=', source)
        has_side_panel = re.search(r'\bvar\s+liveSidePanel\s*=', source)
        if has_scroll_area and has_side_panel:
            return source
        match = re.search(
            r"""(?m)^([ \t]*)var\s+liveStage\s*=\s*document\.getElementById\(["']tf-live-stage["']\)\s*;""",
            source
        )
        if match:
            indent = match.group(1)
            declarations = []
            if not has_scroll_area:
                declarations.append('var liveScrollArea = document.getElementById("tfLiveScrollArea");')
            if not has_side_panel:
                declarations.append('var liveSidePanel = document.getElementById("tfLiveSidePanel");')
            insertion = "".join("\n" + indent + declaration for declaration in declarations)
            return source[:match.end()] + insertion + source[match.end():]
        raise SystemExit("Cannot locate the liveStage declaration to add live match panel references.")

    if label == "fixture-aware home and away scoreboard mapping":
        import re
        sync_match = re.search(r'function\s+syncHud\s*\(\s*snap\s*\)\s*\{', source)
        if not sync_match:
            raise SystemExit("Cannot locate syncHud for fixture-aware scoreboard mapping.")
        mapping_helpers = r"""            function getMatchDisplayOrder(fixture, managerClubName, opponentClubName) {
    var managerIsHome = !fixture || fixture.managedIsHome !== false;
    return {
      homeName: fixture && fixture.homeName ? fixture.homeName : managerClubName,
      awayName: fixture && fixture.awayName ? fixture.awayName : opponentClubName,
      homeSide: managerIsHome ? "home" : "away",
      awaySide: managerIsHome ? "away" : "home"
    };
  }

  function formatMatchEventForDisplay(eventText, snapshot, matchOrder, fixture) {
    var message = String(eventText || "");
    if (snapshot && snapshot.score) {
      var engineScore = snapshot.score.home + " : " + snapshot.score.away;
      var displayScore = snapshot.score[matchOrder.homeSide] + " : " + snapshot.score[matchOrder.awaySide];
      if (engineScore !== displayScore) message = message.replace(engineScore, displayScore);
    }
    if (fixture && fixture.managedIsHome === false) {
      message = message.replace(/\((ХОЗ|ГОС)\)/g, function (match, side) {
        return "(" + (side === "ХОЗ" ? "ГОС" : "ХОЗ") + ")";
      });
    }
    return message;
  }

"""
        if "function getMatchDisplayOrder(" not in source:
            source = source[:sync_match.start()] + mapping_helpers + source[sync_match.start():]
        sync_match = re.search(r'function\s+syncHud\s*\(\s*snap\s*\)\s*\{', source)
        guard = re.search(r'if\s*\(\s*!snap\s*\)\s*return\s*;', source[sync_match.end():])
        if not guard:
            raise SystemExit("Cannot locate syncHud snapshot guard.")
        guard_end = sync_match.end() + guard.end()
        match_order_line = "var matchOrder = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);"
        sync_end_match = re.search(r'\n[ \t]*function\s+syncHudSafely\s*\(', source[guard_end:])
        if not sync_end_match:
            raise SystemExit("Cannot locate syncHud end before the guarded HUD updater.")
        sync_end = guard_end + sync_end_match.start()
        sync_region = source[sync_match.start():sync_end]
        if match_order_line not in sync_region:
            source = source[:guard_end] + "\n              " + match_order_line + source[guard_end:]
        display_order_line = 'if (fx && typeof fx.setDisplayOrder === "function") fx.setDisplayOrder(matchOrder);'
        if display_order_line not in sync_region:
            order_line_pos = source.find(match_order_line, sync_match.start())
            if order_line_pos >= 0:
                order_line_end = order_line_pos + len(match_order_line)
                source = source[:order_line_end] + "\n              " + display_order_line + source[order_line_end:]
        score_pattern = r'scoreEl\.textContent\s*=\s*snap\.score\.home\s*\+\s*["\']\s*:\s*["\']\s*\+\s*snap\.score\.away\s*;'
        source, score_replacements = re.subn(
            score_pattern,
            'scoreEl.textContent = snap.score[matchOrder.homeSide] + " : " + snap.score[matchOrder.awaySide];',
            source,
            count=1
        )
        if score_replacements == 0 and "snap.score[matchOrder.homeSide]" not in source:
            guard_pos = source.find("if (!snap) return;", sync_match.start())
            if guard_pos >= 0:
                pos = guard_pos + len("if (!snap) return;")
                source = source[:pos] + '\n              if (scoreEl && snap.score) scoreEl.textContent = snap.score[matchOrder.homeSide] + " : " + snap.score[matchOrder.awaySide];' + source[pos:]
        source = source.replace("var h = snap.stats.home;", "var h = snap.stats[matchOrder.homeSide];", 1)
        source = source.replace("var a = snap.stats.away;", "var a = snap.stats[matchOrder.awaySide];", 1)
        return source

    if label == "actual fixture team names in pre-match and live HUD":
        import re
        replacements = (
            (r'(?m)^([ \t]*)if\s*\(\s*hubHomeName\s*\)\s*hubHomeName\.textContent\s*=\s*currentClub\s*;', r'\1if (hubHomeName) hubHomeName.textContent = matchOrder.homeName;'),
            (r'(?m)^([ \t]*)if\s*\(\s*hubAwayName\s*\)\s*hubAwayName\.textContent\s*=\s*currentRival\.name\s*;', r'\1if (hubAwayName) hubAwayName.textContent = matchOrder.awayName;'),
            (r'(?m)^([ \t]*)if\s*\(\s*homeEl\s*\)\s*homeEl\.textContent\s*=\s*currentClub\s*;', r'\1if (homeEl) homeEl.textContent = matchOrder.homeName;'),
            (r'(?m)^([ \t]*)if\s*\(\s*awayEl\s*\)\s*awayEl\.textContent\s*=\s*currentRival\.name\s*;', r'\1if (awayEl) awayEl.textContent = matchOrder.awayName;')
        )
        first_assignment = None
        for pattern, replacement in replacements:
            found = re.search(pattern, source)
            if found:
                if first_assignment is None:
                    first_assignment = found
                source = re.sub(pattern, replacement, source, count=1)
        if first_assignment and "getMatchDisplayOrder(fixture, currentClub, currentRival.name)" not in source:
            source = source[:first_assignment.start()] + first_assignment.group(1) + "var matchOrder = getMatchDisplayOrder(fixture, currentClub, currentRival.name);\n" + source[first_assignment.start():]
        return source

    if label in ("fixture-ordered live match statistics", "fixture-ordered match log heading"):
        # The fixture-aware mapping fallback above already remaps the scoreboard,
        # statistics and event display for the refreshed integration block.
        return source

    raise SystemExit("Expected exactly one match UI source for " + label + ", found " + str(count))

html = replace_match_ui_once(
    html,
    """            #tf-live-stage:not(.hidden) {
      display: flex;
      flex-direction: column;
      flex: 1 1 0;
      min-height: 0;
      height: 100%;
      overflow: hidden;
      overscroll-behavior: contain;
    }""",
    """            #tf-live-stage:not(.hidden) {
      display: flex;
      flex-direction: column;
      overflow: hidden;
      overscroll-behavior: contain;
    }
    #tf-live-stage .tf-live-scroll-area {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      overflow-x: hidden;
      overscroll-behavior: contain;
    }""",
    "separate live scroll viewport"
)
html = replace_match_ui_once(
    html,
    """            #tf-live-stage .tf-cm-bar {
      position: sticky;
      top: 0;
      z-index: 20;
      flex: 0 0 auto;""",
    """            #tf-live-stage .tf-cm-bar {
      position: relative;
      z-index: 20;
      flex: 0 0 auto;""",
    "fixed live HUD outside the scroll viewport"
)
html = replace_match_ui_once(
    html,
    """                  <span id="tfLiveStatus" class="tf-cm-status">Матч идёт</span>
        <button id="tfCmReplay" type="button" disabled hidden>▶ Повтор гола</button>
      </div>
      <section id="tfHalftimePanel" class="tf-halftime-panel hidden" role="dialog" aria-label="Перерыв">
        <div class="tf-halftime-kicker">45' · ПЕРЕРЫВ</div>
        <h2>Командная установка</h2>
        <p id="tfHalftimeScore">0 : 0</p>
        <span>Первый тайм завершён. Подготовьте команду ко второму тайму.</span>
        <button id="tfResumeSecondHalf" type="button">Начать второй тайм</button>
      </section>
      <div id="tfLiveScrollArea" class="tf-live-scroll-area">
      <canvas id="tfCareerCanvas""",
    """                  <span id="tfLiveStatus" class="tf-cm-status">Матч идёт</span>
        <button id="tfCmReplay" type="button" disabled hidden>▶ Повтор гола</button>
      </div>
      <section id="tfHalftimePanel" class="tf-halftime-panel hidden" role="dialog" aria-label="Перерыв">
        <div class="tf-halftime-kicker">45' · ПЕРЕРЫВ</div>
        <h2>Командная установка</h2>
        <p id="tfHalftimeScore">0 : 0</p>
        <span>Первый тайм завершён. Подготовьте команду ко второму тайму.</span>
        <button id="tfResumeSecondHalf" type="button">Начать второй тайм</button>
      </section>
      <div id="tfLiveScrollArea" class="tf-live-scroll-area">
      <canvas id="tfCareerCanvas""" ,
    "live scroll area opening"
)
html = replace_match_ui_once(
    html,
    """                <div id="tfLiveLog" class="tf-cm-log">Стартовый свисток</div>
    </div>""",
    """                <div id="tfLiveLog" class="tf-cm-log">Стартовый свисток</div>
      </div>
    </div>""",
    "live scroll area closing"
)
html = replace_match_ui_once(
    html,
    """            var prematchStage = document.getElementById("tf-prematch-stage");
  var liveStage = document.getElementById("tf-live-stage");""",
    """            var prematchStage = document.getElementById("tf-prematch-stage");
  var liveStage = document.getElementById("tf-live-stage");
  var postMatchStage = document.getElementById("tf-postmatch-stage");
  var liveScrollArea = document.getElementById("tfLiveScrollArea");
  var liveSidePanel = document.getElementById("tfLiveSidePanel");""",
    "live scroll area reference"
)

live_scroll_reset_marker = "if (liveStage) liveStage.scrollTop = 0;"
if html.count(live_scroll_reset_marker) < 2:
    raise SystemExit("Live match viewport reset hooks are missing.")
html = html.replace(
    live_scroll_reset_marker,
    "if (liveSidePanel) liveSidePanel.scrollTop = 0; if (liveScrollArea) liveScrollArea.scrollTop = 0; else if (liveStage) liveStage.scrollTop = 0;"
)

canvas_ref_marker = 'var canvas = document.getElementById("tfCareerCanvas");'
if html.count(canvas_ref_marker) != 1:
    raise SystemExit("Expected exactly one live match canvas reference for dynamic scroll wrapper.")
dynamic_scroll_wrapper = """var canvas = document.getElementById("tfCareerCanvas");
var selectedPlayerInfoEl = document.getElementById("tfSelectedPlayerInfo");
if (!liveScrollArea && canvas && canvas.parentNode) {
  liveScrollArea = document.createElement("div");
  liveScrollArea.id = "tfLiveScrollArea";
  liveScrollArea.className = "tf-live-scroll-area";
  var liveScrollParent = canvas.parentNode;
  liveScrollParent.insertBefore(liveScrollArea, canvas);
  var liveScrollNode = canvas;
  while (liveScrollNode) {
    var nextLiveScrollNode = liveScrollNode.nextSibling;
    liveScrollArea.appendChild(liveScrollNode);
    if (liveScrollNode === logEl) break;
    liveScrollNode = nextLiveScrollNode;
  }
}
if (liveScrollArea && canvas && !document.getElementById("tfLivePitchColumn")) {
  var livePitchColumn = document.createElement("div");
  livePitchColumn.id = "tfLivePitchColumn";
  livePitchColumn.className = "tf-live-pitch-column";
  liveSidePanel = document.createElement("div");
  liveSidePanel.id = "tfLiveSidePanel";
  liveSidePanel.className = "tf-live-side-panel";
  liveScrollArea.appendChild(livePitchColumn);
  liveScrollArea.appendChild(liveSidePanel);
  livePitchColumn.appendChild(canvas);
  if (selectedPlayerInfoEl) livePitchColumn.appendChild(selectedPlayerInfoEl);
  var liveSideNodes = [
    document.getElementById("tfLiveControlDrawer"),
    logEl
  ];
  liveSideNodes.forEach(function (liveSideNode) {
    if (liveSideNode) liveSidePanel.appendChild(liveSideNode);
  });
  /* Match statistics stay inside the post-match report, away from the live pitch. */
} else if (liveScrollArea) {
  liveSidePanel = document.getElementById("tfLiveSidePanel");
}"""
html = html.replace(canvas_ref_marker, dynamic_scroll_wrapper, 1)

html = replace_match_ui_once(
    html,
    """            function syncHud(snap) {
    if (!snap) return;
    if (scoreEl && snap.score) scoreEl.textContent = snap.score.home + " : " + snap.score.away;""",
    """            function getMatchDisplayOrder(fixture, managerClubName, opponentClubName) {
    var managerIsHome = !fixture || fixture.managedIsHome !== false;
    return {
      homeName: fixture && fixture.homeName ? fixture.homeName : managerClubName,
      awayName: fixture && fixture.awayName ? fixture.awayName : opponentClubName,
      homeSide: managerIsHome ? "home" : "away",
      awaySide: managerIsHome ? "away" : "home"
    };
  }

  function formatMatchEventForDisplay(eventText, snapshot, matchOrder, fixture) {
    var message = String(eventText || "");
    if (snapshot && snapshot.score) {
      var engineScore = snapshot.score.home + " : " + snapshot.score.away;
      var displayScore = snapshot.score[matchOrder.homeSide] + " : " + snapshot.score[matchOrder.awaySide];
      if (engineScore !== displayScore) message = message.replace(engineScore, displayScore);
    }
    if (fixture && fixture.managedIsHome === false) {
      message = message.replace(/\\((ХОЗ|ГОС)\\)/g, function (match, side) {
        return "(" + (side === "ХОЗ" ? "ГОС" : "ХОЗ") + ")";
      });
    }
    return message;
  }

  function syncHud(snap) {
    if (!snap) return;
    var matchOrder = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);
    if (scoreEl && snap.score) {
      scoreEl.textContent = snap.score[matchOrder.homeSide] + " : " + snap.score[matchOrder.awaySide];
    }""",
    "fixture-aware home and away scoreboard mapping"
)
html = replace_match_ui_once(
    html,
    """              if (hubHomeName) hubHomeName.textContent = currentClub;
    if (hubAwayName) hubAwayName.textContent = currentRival.name;
    if (homeEl) homeEl.textContent = currentClub;
    if (awayEl) awayEl.textContent = currentRival.name;""",
    """              var matchOrder = getMatchDisplayOrder(fixture, currentClub, currentRival.name);
    if (hubHomeName) hubHomeName.textContent = matchOrder.homeName;
    if (hubAwayName) hubAwayName.textContent = matchOrder.awayName;
    if (homeEl) homeEl.textContent = matchOrder.homeName;
    if (awayEl) awayEl.textContent = matchOrder.awayName;""",
    "actual fixture team names in pre-match and live HUD"
)
html = replace_match_ui_once(
    html,
    """              if (statsEl && snap.stats) {
      var h = snap.stats.home;
      var a = snap.stats.away;""",
    """              if (statsEl && snap.stats) {
      var h = snap.stats[matchOrder.homeSide];
      var a = snap.stats[matchOrder.awaySide];""",
    "fixture-ordered live match statistics"
)

# The live HUD runs every animation frame. Keep the report element out of that
# hot path and fill it once in renderPostMatchReport() after the final whistle.
career_script_open = '<script id="tf-career-match-script">'
career_script_tag_start = html.find(career_script_open)
if career_script_tag_start < 0:
    raise SystemExit("Cannot locate the career match script before deferring post-match statistics.")
career_script_body_start = career_script_tag_start + len(career_script_open)
career_script_end = html.find("</script>", career_script_body_start)
if career_script_end < 0:
    raise SystemExit("Career match script is not closed before deferring post-match statistics.")
career_script = html[career_script_body_start:career_script_end]
sync_start_marker = "function syncHud(snap) {"
sync_end_marker = "function syncHudSafely(snapshot) {"
sync_start = career_script.find(sync_start_marker)
sync_end = career_script.find(sync_end_marker, sync_start + len(sync_start_marker))
if sync_start < 0 or sync_end < 0:
    raise SystemExit("Cannot safely locate the live HUD function boundaries.")
stats_marker = "if (statsEl && snap.stats) {"
stats_start = career_script.find(stats_marker, sync_start, sync_end)
if stats_start < 0 or career_script.find(stats_marker, stats_start + len(stats_marker), sync_end) >= 0:
    raise SystemExit("Expected exactly one statistics-rendering block inside syncHud().")

# Match the block's braces while ignoring JavaScript strings and comments.
stats_open_brace = career_script.find("{", stats_start)
depth = 0
quote = None
escaped = False
line_comment = False
block_comment = False
stats_close = -1
scan = stats_open_brace
while scan < sync_end:
    ch = career_script[scan]
    nxt = career_script[scan + 1] if scan + 1 < sync_end else ""
    if line_comment:
        if ch == "\n":
            line_comment = False
    elif block_comment:
        if ch == "*" and nxt == "/":
            block_comment = False
            scan += 1
    elif quote:
        if escaped:
            escaped = False
        elif ch == "\\":
            escaped = True
        elif ch == quote:
            quote = None
    elif ch == "/" and nxt == "/":
        line_comment = True
        scan += 1
    elif ch == "/" and nxt == "*":
        block_comment = True
        scan += 1
    elif ch in ("'", '"', "`"):
        quote = ch
    elif ch == "{":
        depth += 1
    elif ch == "}":
        depth -= 1
        if depth == 0:
            stats_close = scan
            break
    scan += 1
if stats_close < 0:
    raise SystemExit("Cannot find the end of the live statistics block safely.")

stats_line_start = career_script.rfind("\n", 0, stats_start) + 1
stats_indent = career_script[stats_line_start:stats_start]
report_only_comment = stats_indent + "/* Full match statistics are rendered once in the post-match report. */"
career_script = career_script[:stats_line_start] + report_only_comment + career_script[stats_close + 1:]
if "statsEl.innerHTML" in career_script[sync_start:sync_end]:
    raise SystemExit("Live HUD still rewrites the post-match statistics element.")
report_start = career_script.find("function renderPostMatchReport(snapshot)")
report_end = career_script.find("function returnToPostMatchPitch()", report_start)
if report_start < 0 or report_end < 0 or "statsEl.innerHTML" not in career_script[report_start:report_end]:
    raise SystemExit("Post-match report no longer owns the full statistics renderer.")
html = html[:career_script_body_start] + career_script + html[career_script_end:]

html = replace_match_ui_once(
    html,
    """              pushLog("Матч #" + matchCounter + ": " + currentClub + " — " + currentRival.name);""",
    """              var matchOrder = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);
    pushLog("Матч #" + matchCounter + ": " + matchOrder.homeName + " — " + matchOrder.awayName);""",
    "fixture-ordered match log heading"
)

# Install the broadcast preview and walkout immediately after the manager confirms the Pre-Match Hub.
kickoff_marker = """    if (engine && typeof engine.assignInitialPossession === "function") {
      engine.assignInitialPossession(matchCounter % 2 === 0 ? "away" : "home");
    }"""
if html.count(kickoff_marker) != 1:
    raise SystemExit("Expected exactly one initial kickoff assignment before the walkout.")
html = html.replace(kickoff_marker, """    var kickoffSide = matchCounter % 2 === 0 ? "away" : "home";
    if (engine && typeof engine.assignInitialPossession === "function") {
      engine.assignInitialPossession(matchCounter % 2 === 0 ? "away" : "home");
    }""", 1)

fx_attach_marker = """    if (engine && window.TacticForgeMatchFX && typeof window.TacticForgeMatchFX.attach === "function") {
      fx = window.TacticForgeMatchFX.attach(engine);
    }

    if (modal) {"""
if html.count(fx_attach_marker) != 1:
    raise SystemExit("Expected exactly one MatchFX attachment point for the walkout overlay.")
html = html.replace(fx_attach_marker, """    if (engine && window.TacticForgeMatchFX && typeof window.TacticForgeMatchFX.attach === "function") {
      fx = window.TacticForgeMatchFX.attach(engine);
    }
    var introOrder = getMatchDisplayOrder(currentCareerFixture, currentClub, currentRival.name);
    if (fx && typeof fx.setDisplayOrder === "function") fx.setDisplayOrder(introOrder);
    if (fx && typeof fx.showMatchIntro === "function") {
      fx.showMatchIntro({
        homeName: introOrder.homeName,
        awayName: introOrder.awayName,
        competition: currentCareerFixture && currentCareerFixture.leagueName,
        venue: currentCareerFixture && currentCareerFixture.homeStadium,
        date: currentCareerFixture ? formatCareerFixtureDate(currentCareerFixture.date) : ""
      });
    }
    if (engine && typeof engine.beginMatchIntro === "function") {
      engine.beginMatchIntro({
        kickoffSide: kickoffSide,
        previewDuration: 2.0,
        walkoutDuration: 3.8,
        lineupDuration: 1.7,
        formationDuration: 2.5
      });
    }

    if (modal) {""", 1)

hud_status_marker = """    if (statusEl) {
      var matchHasEnded = snap.statusText === "Матч завершён";
      statusEl.textContent = snap.statusText === "Перерыв" ? "Перерыв" :
        (matchHasEnded ? snap.statusText : (replayPlaybackActive ? "Повтор гола" : (running ? "Матч идёт" : "Пауза")));
    }"""
if html.count(hud_status_marker) != 1:
    raise SystemExit("Expected exactly one live HUD status block for match intro controls.")
html = html.replace(hud_status_marker, """    var matchIntroActive = !!snap.matchIntro;
    if (statusEl) {
      var matchHasEnded = snap.statusText === "Матч завершён";
      var introLabels = {
        preview: "Предматчевое превью",
        walkout: "Выход команд на поле",
        lineup: "Стартовые составы",
        formation: "Подготовка к стартовому свистку"
      };
      statusEl.textContent = matchIntroActive
        ? (introLabels[snap.matchIntro.phase] || "Предматчевая презентация")
        : (snap.statusText === "Перерыв" ? "Перерыв" :
          (matchHasEnded ? snap.statusText : (replayPlaybackActive ? "Повтор гола" : (running ? "Матч идёт" : "Пауза"))));
    }
    if (typeof toggleBtn !== "undefined" && toggleBtn) {
      toggleBtn.disabled = matchIntroActive || snap.statusText === "Перерыв" ||
        snap.statusText === "Матч завершён" || replayPlaybackActive;
      toggleBtn.textContent = matchIntroActive ? "Выход команд" :
        (snap.statusText === "Перерыв" ? "Перерыв" : (running ? "Пауза" : "Продолжить"));
    }
    if (typeof speedBtn !== "undefined" && speedBtn) {
      speedBtn.disabled = matchIntroActive || snap.statusText !== "Матч идёт" || replayPlaybackActive;
    }
    if (typeof switchHubBtn !== "undefined" && switchHubBtn) switchHubBtn.disabled = matchIntroActive;""", 1)

index_path.write_text(html, encoding="utf-8")

app_js = app_path.read_text(encoding="utf-8")
calendar_start = app_js.find("function renderCalendar()")
day_start = app_js.find("function renderDayEvents(date)", calendar_start)
day_end = app_js.find("let tableViewMode", day_start)
if calendar_start < 0 or day_start < 0 or day_end < 0:
    raise SystemExit("The match calendar renderers are missing.")
calendar_renderers = app_js[calendar_start:day_end]
for marker in ("training", "трениров", "calendarNotes", "state.training", "hasManagedFixtureOnDate"):
    if marker.lower() in calendar_renderers.lower():
        raise SystemExit("The calendar must show match fixtures only, without training entries.")
if "if(day===0||day===6||state.training.lastSessionDate===date||hasManagedFixtureOnDate(date))return 0" not in app_js:
    raise SystemExit("Training simulation must run once on weekdays and skip weekends.")
print("Calendar shows matches only; the separate training engine retains its weekday schedule.")

# Batch calendar progression: do not re-render the complete 3,000-player UI for every day.
advance_function = """function advanceToDate(targetDate){
  var requested = String(targetDate || "");
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(requested)) return false;
  var nextManaged = getNextManagedFixture(state.date);
  var target = nextManaged && String(nextManaged.date) < requested ? String(nextManaged.date) : requested;
  var safety = 0;
  while (state.date < target && safety < 450) {
    if (getManagedFixtureOnDate(state.date)) break;
    var oldDate = state.date;
    runDate(oldDate);
    processTraining(oldDate);
    state.date = addDays(state.date, 1);
    if (oldDate.slice(0, 7) !== state.date.slice(0, 7)) financeSettleMonth(oldDate.slice(0, 7));
    state.week = Math.floor((new Date(state.date + 'T12:00:00Z') - new Date('2026-07-01T12:00:00Z')) / (7 * DAY)) + 1;
    if (oldDate.endsWith('30') && oldDate.slice(5, 7) === '06') {
      seasonReset(Number(oldDate.slice(0, 4)) + 1);
    }
    safety += 1;
  }
  save();
  renderAll();
  return state.date >= requested;
}
"""
if "function advanceToDate(targetDate)" not in app_js:
    app_js = app_js.replace("function resetCareer(){", advance_function + "\nfunction resetCareer(){", 1)
import re
managed_match_markers = (
    "function getManagedFixtureOnDate(date)",
    "function getNextManagedFixture(fromDate)",
    "function advanceToDate(targetDate)",
    "if(match.homeId===managedId||match.awayId===managedId)continue;",
    "const blockedFixture=getManagedFixtureOnDate(state.date);",
    "if(blockedFixture)return false;",
    "advanceToDate:advanceToDate"
)
missing_managed_match = [marker for marker in managed_match_markers if marker not in app_js]
if missing_managed_match:
    raise SystemExit("Managed-match calendar protection is incomplete: " + ", ".join(missing_managed_match))
if "advanceToDate:advanceToDate" not in app_js:
    export_matches = list(re.finditer(r"advanceDay\s*:\s*processDay\s*,?", app_js))
    if len(export_matches) != 1:
        raise SystemExit("Expected one TFGame advanceDay export to extend; found " + str(len(export_matches)))
    export_match = export_matches[0]
    app_js = app_js[:export_match.start()] + "advanceDay:processDay,advanceToDate:advanceToDate," + app_js[export_match.end():]
    app_path.write_text(app_js, encoding="utf-8")
    print("Exposed batched calendar advancement on TFGame.")
if app_js.count("advanceToDate:advanceToDate") != 1:
    raise SystemExit("Expected exactly one batched career date advancement API export.")

# Android WebView needs an explicit onShowFileChooser implementation for <input type=file>.
main_dir = Path(os.environ["MAIN_DIR"])
activity_files = list(main_dir.glob("**/MainActivity.kt"))
if len(activity_files) != 1:
    raise SystemExit("Expected one MainActivity.kt for native save-file support; found " + str(len(activity_files)))
activity_path = activity_files[0]
activity_source = activity_path.read_text(encoding="utf-8")
if "tfFileChooserClient = TacticForgeFileChooserWebChromeClient(this)" not in activity_source:
    if "override fun onActivityResult(" in activity_source:
        if "tfFileChooserClient?.handleActivityResult(requestCode, resultCode, data)" not in activity_source:
            raise SystemExit("MainActivity already has a different onActivityResult handler; refusing an unsafe patch.")
    if activity_source.count("WebChromeClient()") != 1:
        raise SystemExit("Expected one default WebChromeClient() in MainActivity.kt.")
    if "webView.webChromeClient = WebChromeClient()" in activity_source:
        activity_source = activity_source.replace(
            "webView.webChromeClient = WebChromeClient()",
            "tfFileChooserClient = TacticForgeFileChooserWebChromeClient(this)\n        webView.webChromeClient = tfFileChooserClient",
            1
        )
    elif "webView.setWebChromeClient(WebChromeClient())" in activity_source:
        activity_source = activity_source.replace(
            "webView.setWebChromeClient(WebChromeClient())",
            "tfFileChooserClient = TacticForgeFileChooserWebChromeClient(this)\n        webView.setWebChromeClient(tfFileChooserClient)",
            1
        )
    else:
        raise SystemExit("Unsupported WebChromeClient setup in MainActivity.kt.")
    class_close = activity_source.rfind("}")
    if class_close < 0:
        raise SystemExit("Cannot locate MainActivity class closing brace.")
    native_members = ""
    if "private var tfFileChooserClient:" not in activity_source:
        native_members += """
    private var tfFileChooserClient: TacticForgeFileChooserWebChromeClient? = null
    """
    if "override fun onActivityResult(" not in activity_source:
        native_members += """
    override fun onActivityResult(
        requestCode: Int,
        resultCode: Int,
        data: android.content.Intent?
    ) {
        super.onActivityResult(requestCode, resultCode, data)
        tfFileChooserClient?.handleActivityResult(requestCode, resultCode, data)
    }
    """
    activity_source = activity_source[:class_close] + native_members + activity_source[class_close:]
    activity_path.write_text(activity_source, encoding="utf-8")
    print("Connected Android WebView file chooser callback in MainActivity.kt.")


# Attach the durable app-private career store after the WebView is fully
# configured and attached to the Activity, but before its first page navigation.
# Normalize any earlier registration so the bridge is installed exactly once.
storage_bridge_line = 'webView.addJavascriptInterface(TacticForgeCareerStorage(this), "TFNativeStorage")'
activity_lines = [
    line for line in activity_source.splitlines()
    if line.strip() != storage_bridge_line
]
activity_source = "\n".join(activity_lines) + "\n"
content_view_anchor = "setContentView(webView)"
if activity_source.count(content_view_anchor) != 1:
    raise SystemExit("Expected exactly one setContentView(webView) call before career bridge registration.")
activity_source = activity_source.replace(
    content_view_anchor,
    content_view_anchor + "\n        " + storage_bridge_line,
    1,
)
if activity_source.count(storage_bridge_line) != 1:
    raise SystemExit("Android career storage bridge must be registered exactly once.")
if activity_source.index(storage_bridge_line) < activity_source.index(content_view_anchor):
    raise SystemExit("Career storage bridge must be registered after setContentView(webView).")

if "webView.settings.domStorageEnabled = true" not in activity_source:
    javascript_setting = "webView.settings.javaScriptEnabled = true"
    if javascript_setting not in activity_source:
        raise SystemExit("Cannot enable WebView DOM storage for career-save fallback.")
    activity_source = activity_source.replace(
        javascript_setting,
        javascript_setting + "\n        webView.settings.domStorageEnabled = true",
        1,
    )

activity_path.write_text(activity_source, encoding="utf-8")
print("Connected durable Android AtomicFile career storage to MainActivity.kt.")

helper_path = activity_path.parent / "TacticForgeFileChooserWebChromeClient.kt"
helper_source = """package com.mamzerov.tacticforge

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView

class TacticForgeFileChooserWebChromeClient(
    private val hostActivity: Activity
) : WebChromeClient() {
    private var pendingFileCallback: ValueCallback<Array<Uri>>? = null

    override fun onShowFileChooser(
        webView: WebView?,
        filePathCallback: ValueCallback<Array<Uri>>?,
        fileChooserParams: WebChromeClient.FileChooserParams?
    ): Boolean {
        pendingFileCallback?.onReceiveValue(null)
        pendingFileCallback = filePathCallback
        if (filePathCallback == null) return false

        val pickerIntent = try {
            fileChooserParams?.createIntent()
                ?: Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = "application/json"
                }
        } catch (error: Exception) {
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            return false
        }

        return try {
            hostActivity.startActivityForResult(
                Intent.createChooser(pickerIntent, "Выберите сохранение TacticForge FM"),
                FILE_CHOOSER_REQUEST_CODE
            )
            true
        } catch (error: Exception) {
            pendingFileCallback?.onReceiveValue(null)
            pendingFileCallback = null
            false
        }
    }

    fun handleActivityResult(requestCode: Int, resultCode: Int, data: Intent?): Boolean {
        if (requestCode != FILE_CHOOSER_REQUEST_CODE) return false
        val callback = pendingFileCallback
        pendingFileCallback = null
        val result = if (resultCode == Activity.RESULT_OK && data != null) {
            WebChromeClient.FileChooserParams.parseResult(resultCode, data)
        } else {
            null
        }
        callback?.onReceiveValue(result)
        return true
    }

    companion object {
        private const val FILE_CHOOSER_REQUEST_CODE = 19041
    }
}
"""
existing_helper = helper_path.read_text(encoding="utf-8") if helper_path.is_file() else ""
if existing_helper != helper_source:
    helper_path.write_text(helper_source, encoding="utf-8")
    print("Installed complete native WebView JSON file chooser helper.")
def extract_script(source, script_id):
    marker = '<script id="' + script_id + '">'
    start = source.find(marker)
    if start < 0:
        raise SystemExit("Missing source script: " + script_id)
    start += len(marker)
    end = source.find("</script>", start)
    if end < 0:
        raise SystemExit("Unclosed source script: " + script_id)
    return source[start:end]

# Test the final script after all compatibility patches have been applied to index.html.
career_script = extract_script(html, "tf-career-match-script")
if "function getMatchDisplayOrder(" not in career_script:
    event_formatter_marker = "function formatMatchEventForDisplay("
    if career_script.count(event_formatter_marker) != 1:
        raise SystemExit("Cannot install fixture-aware match ordering: expected one event formatter.")
    match_display_helper = """function getMatchDisplayOrder(fixture, managerClubName, opponentClubName) {
  var managerIsHome = !fixture || fixture.managedIsHome !== false;
  return {
    homeName: fixture && fixture.homeName ? fixture.homeName : managerClubName,
    awayName: fixture && fixture.awayName ? fixture.awayName : opponentClubName,
    homeSide: managerIsHome ? "home" : "away",
    awaySide: managerIsHome ? "away" : "home"
  };
}

"""
    career_script = career_script.replace(
        event_formatter_marker,
        match_display_helper + event_formatter_marker,
        1
    )
    script_marker = '<script id="tf-career-match-script">'
    script_start = html.find(script_marker)
    if script_start < 0:
        raise SystemExit("Cannot save fixture-aware helper: career-match script tag is missing.")
    script_body_start = script_start + len(script_marker)
    script_end = html.find("</script>", script_body_start)
    if script_end < 0:
        raise SystemExit("Cannot save fixture-aware helper: career-match script is not closed.")
    html = html[:script_body_start] + career_script + html[script_end:]
    index_path.write_text(html, encoding="utf-8")
    print("Installed fixture-aware match display helper in final Android index.html.")
menu_script = extract_script(menu_block, "tf-start-menu-script")
Path("/tmp/tf-career-match-script.js").write_text(career_script, encoding="utf-8")
Path("/tmp/tf-start-menu-script.js").write_text(menu_script, encoding="utf-8")

PY
node --check "$ASSETS_DIR/app.js"
node --check "$ASSETS_DIR/data/world.js"
node --check /tmp/tf-career-match-script.js
node diagnostics/test-match-display-order.js /tmp/tf-career-match-script.js
node --check /tmp/tf-start-menu-script.js
python3 - <<'PY'
from pathlib import Path
import os
import re
assets = Path(os.environ["ASSETS_DIR"])
html = (assets / "index.html").read_text(encoding="utf-8")
required_ids = (
    "tf-start-menu", "tf-start-menu-script",
    "tf-menu-continue", "tf-menu-new", "tf-menu-load",
    "tf-menu-settings", "tf-menu-guide", "tf-menu-about",
    "tf-fm-rail", "tfCareerNavGroup",
    "tf-career-match-modal", "tf-career-match-script",
    "tfNavHub", "tfNavTactics", "tfNavMatch",
    "tfStart2DBtn", "tfCmToggle", "tfSwitchHubBtn", "tfCareerCanvas",
    "tfPostMatchContinue",
    "importSave", "tfTopNextDay", "nextEvent",
    "page-finance", "financeBalance", "financeLastNet",
    "financeWeeklyPayroll", "financeMonthlyPayroll",
    "financeStatement", "financeTransactions",
    "page-training", "trainingIntensity", "trainingSearch",
    "trainingRoster", "trainingHistory", "trainingCareerGrowth"
)
missing = [item for item in required_ids if not re.search(r'id="' + re.escape(item) + r'"', html)]
if "tfPlayerProfileScreen" not in html:
    missing.append("tfPlayerProfileScreen profile renderer")
if '<button id="tfSwitchHubBtn" type="button" title="Открыть тактический центр">Тактика</button>' not in html:
    missing.append("live match Тактика button")
if '<button id="tfCmToggle" type="button">Пауза</button>' not in html:
    missing.append("live match clock Пауза button")
if 'id="tfLiveStatus" class="tf-cm-status tf-sr-only-status"' not in html:
    missing.append("accessible non-clipping live match status")
if 'id="tfCmClose"' in html:
    missing.append("obsolete tfCmClose career-return button")
if missing:
    raise SystemExit("Required UI elements missing from final HTML: " + ", ".join(missing))
branding_markers = (
    'class="tf-menu-brand-splash"',
    'src="./branding/tf-splash.webp"',
    'src="./branding/tf-launcher.webp"'
)
missing_branding = [marker for marker in branding_markers if marker not in html]
if missing_branding:
    raise SystemExit("Official TacticForge branding is missing from the start screen: " + ", ".join(missing_branding))
for startup_marker in (
    'id="tf-startup-paint-guard"',
    'html:not(.tf-startup-menu-mounted) body >',
    'document.documentElement.classList.add("tf-startup-menu-mounted")',
    'class="tf-menu-headline"',
    'grid-template-areas:',
    '@keyframes tf-menu-enter'
):
    if startup_marker not in html:
        raise SystemExit("Start screen launch polish is incomplete: " + startup_marker)
for script_id in ("tf-start-menu-script", "tf-career-match-script"):
    matches = re.findall(r'<script\b[^>]*id="' + re.escape(script_id) + r'"', html)
    if len(matches) != 1:
        raise SystemExit("Expected exactly one instance of " + script_id)
if "await originalImportHandler.call(this, event)" not in html:
    raise SystemExit("Startup menu does not wait for async save import.")
if 'localStorage.setItem("tf_new_career_create_manager", "1")' not in html:
    raise SystemExit("New-career button is not connected to manager profile creation.")
if '<link rel="stylesheet" href="./tf-manager-profile.css">' not in html:
    raise SystemExit("Manager profile stylesheet is not linked.")
if '<link rel="stylesheet" href="./tf-inbox.css">' not in html:
    raise SystemExit("Inbox stylesheet is not linked.")
if '<link rel="stylesheet" href="./tf-tactics.css">' not in html:
    raise SystemExit("Tactics stylesheet is not linked.")
if '<link rel="stylesheet" href="./tf-transfer-center.css">' not in html:
    raise SystemExit("Transfer centre stylesheet is not linked.")
if '<link rel="stylesheet" href="./tf-club-finance.css">' not in html:
    raise SystemExit("Club finance stylesheet is not linked.")
if '<link rel="stylesheet" href="./tf-training-center.css">' not in html:
    raise SystemExit("Training centre stylesheet is not linked.")
if '<link rel="stylesheet" href="./tf-rankings.css">' not in html:
    raise SystemExit("World rankings stylesheet is not linked.")
training_css_path = assets / "tf-training-center.css"
if not training_css_path.is_file():
    raise SystemExit("Training centre stylesheet was not copied into Android assets.")
training_css_text = training_css_path.read_text(encoding="utf-8")
for css_marker in (".tf-training-page", ".tf-training-week", ".tf-training-player", ".tf-training-history"):
    if css_marker not in training_css_text:
        raise SystemExit("Training centre style is incomplete: " + css_marker)
finance_css_path = assets / "tf-club-finance.css"
if not finance_css_path.is_file():
    raise SystemExit("Club finance stylesheet was not copied into Android assets.")
finance_css_text = finance_css_path.read_text(encoding="utf-8")
for css_marker in (".tf-finance-page", ".tf-finance-summary", ".tf-finance-statement", ".tf-finance-transactions"):
    if css_marker not in finance_css_text:
        raise SystemExit("Club finance style is incomplete: " + css_marker)
transfer_css_path = assets / "tf-transfer-center.css"
if not transfer_css_path.is_file():
    raise SystemExit("Transfer centre stylesheet was not copied into Android assets.")
transfer_css_text = transfer_css_path.read_text(encoding="utf-8")
for css_marker in (".tf-transfer-page", ".tf-transfer-overview", ".tf-transfer-card", ".tf-transfer-profile", ".tf-transfer-modal", ".tf-transfer-activity"):
    if css_marker not in transfer_css_text:
        raise SystemExit("Transfer centre style is incomplete: " + css_marker)
transfer_html_ids = (
    'id="transferBudget"', 'id="transferMarketCount"', 'id="transferShortlistCount"',
    'id="transferNegotiationCount"', 'id="transferFocus"', 'id="transferSort"',
    'id="transferFeedback"', 'data-transfer-view="market"',
    'data-transfer-view="shortlist"', 'data-transfer-view="squad"',
    'data-transfer-view="activity"'
)
missing_transfer_html = [marker for marker in transfer_html_ids if marker not in html]
if missing_transfer_html:
    raise SystemExit("Transfer centre interface is incomplete: " + ", ".join(missing_transfer_html))
app_js_path = assets / "app.js"
app_js = app_js_path.read_text(encoding="utf-8")
tf_game_api_marker = "window.TFGame={"
if app_js.count(tf_game_api_marker) != 1:
    raise SystemExit("The game API must be initialized exactly once before the match can refresh Overview.")
if "refreshHome:renderHome" not in app_js:
    app_js = app_js.replace(tf_game_api_marker, tf_game_api_marker + "refreshHome:renderHome,", 1)
    app_js_path.write_text(app_js, encoding="utf-8")
if "refreshHome:renderHome" not in app_js:
    raise SystemExit("The TFGame API is missing its Overview refresh method.")
if app_js.count("function renderTransfers()") != 1 or app_js.count("function tfTransferSubmitOffer(") != 1:
    raise SystemExit("The updated base app.js transfer logic was not staged exactly once.")
training_focus_decl = app_js.find("const TRAINING_FOCUSES=")
training_default_decl = app_js.find("const TRAINING_DEFAULT_PLAN=")
training_state_fn = app_js.find("function ensureTrainingState(){")
training_init_call = app_js.find("ensureTrainingState();")
training_label_fn = app_js.find("function trainingFocusLabel(focus){")
if not (0 <= training_focus_decl < training_default_decl < training_state_fn < training_init_call < training_label_fn):
    raise SystemExit("Training state is initialized before its const declarations; this would stop app.js startup.")
if "function handlePrimaryNavClick(event)" not in app_js or "document.addEventListener('click', handlePrimaryNavClick, true)" not in app_js:
    raise SystemExit("Delegated main navigation click handling is missing.")
required_training_logic = (
    "function ensureTrainingState()",
    "function processTraining(date)",
    "function renderTraining()",
    "function renderTrainingRoster()",
    "TRAINING_DEFAULT_PLAN",
    "state.training.weekPlan",
    "document.querySelectorAll('[data-training-day]')",
    "state.training.weekPlan[index]",
    "state.training.individualPlans",
    "state.training.totalImprovements",
    "if(day===0||day===6||state.training.lastSessionDate===date||hasManagedFixtureOnDate(date))return 0",
    "if(name==='training')renderTraining()",
    "function trainingFocusLabel",
    "notice.innerHTML='<strong>Следующая сессия:",
)
missing_training_logic = [marker for marker in required_training_logic if marker not in app_js]
if missing_training_logic:
    raise SystemExit("Training centre behaviour is incomplete: " + ", ".join(missing_training_logic))
required_finance_logic = (
    "function ensureFinanceState()",
    "function financePost(",
    "function financePayroll()",
    "function financeSettleMonth(",
    "function renderFinance()",
    "state.finance.monthlyStatements",
    "financePost(state.date,'Трансферы'",
    "financeSettleMonth(old.slice(0,7))"
)
missing_finance_logic = [marker for marker in required_finance_logic if marker not in app_js]
if missing_finance_logic:
    raise SystemExit("Club finance behaviour is incomplete: " + ", ".join(missing_finance_logic))
required_transfer_logic = (
    "function ensureTransferState()",
    "function tfTransferPlayerProfile(",
    "function tfTransferOpenOffer(",
    "function tfTransferSubmitOffer(",
    "function tfTransferComplete(",
    "function tfTransferAcceptCounter(",
    "function tfTransferRejectCounter(",
    "function tfTransferRenderActivity(",
    "state.transferShortlist",
    "state.transferOffers",
    "counterFee",
    "function buyPlayer(id){tfTransferOpenOffer(id)}"
)
missing_transfer_logic = [marker for marker in required_transfer_logic if marker not in app_js]
if missing_transfer_logic:
    raise SystemExit("Transfer centre behaviour is incomplete: " + ", ".join(missing_transfer_logic))
profile_script_tag = '<script src="./tf-manager-profile.js"></script>'
inbox_script_tag = '<script src="./tf-inbox.js"></script>'
tactics_script_tag = '<script src="./tf-tactics.js"></script>'
opponent_script_tag = '<script src="./tf-opponent-analysis.js"></script>'
rankings_script_tag = '<script src="./tf-rankings.js"></script>'
rail_script_tag = '<script id="tf-career-match-script">'
if profile_script_tag not in html or inbox_script_tag not in html or tactics_script_tag not in html or opponent_script_tag not in html or rankings_script_tag not in html:
    raise SystemExit("Manager profile, inbox, tactics, opponent-analysis or rankings script is missing.")
if not (html.find(profile_script_tag) < html.find(inbox_script_tag) < html.find(tactics_script_tag) < html.find(opponent_script_tag) < html.find(rankings_script_tag) < html.find(rail_script_tag)):
    raise SystemExit("Rankings must load after opponent analysis and before the FM rail router.")
opponent_js_path = assets / "tf-opponent-analysis.js"
opponent_css_path = assets / "tf-opponent-analysis.css"
if not opponent_js_path.is_file() or not opponent_css_path.is_file():
    raise SystemExit("Opponent-analysis module files were not copied into Android assets.")
opponent_js = opponent_js_path.read_text(encoding="utf-8")
opponent_css = opponent_css_path.read_text(encoding="utf-8")
for marker in ("page-opponent", "data-page", "tfOpponentAnalysisContent", "state.schedule", "state.standings", "state.players"):
    if marker not in opponent_js:
        raise SystemExit("Opponent-analysis module is incomplete: " + marker)
for marker in (".tf-opponent-page", ".tf-opponent-metrics", ".tf-opponent-match", ".tf-opponent-player-list"):
    if marker not in opponent_css:
        raise SystemExit("Opponent-analysis stylesheet is incomplete: " + marker)
rankings_js_path = assets / "tf-rankings.js"
rankings_css_path = assets / "tf-rankings.css"
if not rankings_js_path.is_file() or not rankings_css_path.is_file():
    raise SystemExit("World rankings files were not copied into Android assets.")
rankings_js = rankings_js_path.read_text(encoding="utf-8")
rankings_css = rankings_css_path.read_text(encoding="utf-8")
for marker in ("page-rankings", "buildManagerRanking", "buildPlayerRanking", "managerProfile", "managerPerformance", "playerCurrentAbility"):
    if marker not in rankings_js:
        raise SystemExit("World rankings module is incomplete: " + marker)
for marker in (".tf-rankings-page", ".tf-ranking-podium", ".tf-ranking-table", 'button[data-page="rankings"]', 'mask-image:url("data:image/svg+xml'):
    if marker not in rankings_css:
        raise SystemExit("World rankings stylesheet is incomplete: " + marker)
profile_js_path = assets / "tf-manager-profile.js"
profile_css_path = assets / "tf-manager-profile.css"
if not profile_js_path.is_file() or not profile_css_path.is_file():
    raise SystemExit("Manager profile module files were not copied into Android assets.")
manager_js = profile_js_path.read_text(encoding="utf-8")
required_manager_flow = (
    "tf_new_career_create_manager",
    "tf_new_career_select_club",
    "activatePage();",
    "game.save()",
    "window.location.reload();"
)
missing_manager_flow = [marker for marker in required_manager_flow if marker not in manager_js]
if missing_manager_flow:
    raise SystemExit("Manager profile flow is incomplete: " + ", ".join(missing_manager_flow))
if "managerButton.dataset.page = 'manager'" not in manager_js:
    raise SystemExit("Manager profile navigation entry is missing.")

inbox_js_path = assets / "tf-inbox.js"
inbox_css_path = assets / "tf-inbox.css"
if not inbox_js_path.is_file() or not inbox_css_path.is_file():
    raise SystemExit("Inbox module files were not copied into Android assets.")
inbox_js = inbox_js_path.read_text(encoding="utf-8")
required_inbox_flow = (
    "waitingForNewCareerSetup()",
    "tf_new_career_create_manager",
    "tf_new_career_select_club",
    "subject: 'Добро пожаловать в клуб'",
    "Первые задачи на сезон",
    "Входящие сообщения",
    "data-tf-option",
    "pendingWelcomeNotification"
)
missing_inbox_flow = [marker for marker in required_inbox_flow if marker not in inbox_js]
if missing_inbox_flow:
    raise SystemExit("Inbox message flow is incomplete: " + ", ".join(missing_inbox_flow))
if "tf-inbox-nav-count" not in inbox_js or "Входящие" not in inbox_js:
    raise SystemExit("Inbox navigation or unread counter is missing.")

tactics_js_path = assets / "tf-tactics.js"
tactics_css_path = assets / "tf-tactics.css"
if not tactics_js_path.is_file() or not tactics_css_path.is_file():
    raise SystemExit("Tactical workspace files were not copied into Android assets.")
tactics_js = tactics_js_path.read_text(encoding="utf-8")
required_tactics_flow = (
    "page-tactics", "4-3-3", "4-2-3-1", "3-4-2-1", "4-4-2", "4-1-4-1",
    "tft-marker-role", "data-slot-role", "setPieces", "captainId",
    "tft-report-card", "savedTactics", "tf:tactics-applied", "TFTactics",
    "function openInMatch()", "function closeInMatch()", "tfHalftimeTacticsHost",
    "tf-halftime-tactics-apply", "tfNavTactics", "Применить тактику",
    "function installPrimaryRailOrder()", "installPrimaryRailOrder();",
    "nav.appendChild(button)", "paddingLeft = '12px'",
    "nav.querySelector('[data-page=\"manager\"]')",
    "nav.querySelector('[data-page=\"save\"]')",
    "nav.querySelector('[data-page=\"training\"]')",
    "nav.querySelector('[data-page=\"inbox\"]')",
    "nav.querySelector('[data-page=\"finance\"]')"
)
missing_tactics_flow = [marker for marker in required_tactics_flow if marker not in tactics_js]
if missing_tactics_flow:
    raise SystemExit("Tactical workspace or shared rail layout is incomplete: " + ", ".join(missing_tactics_flow))
order_start = tactics_js.find("const order = [")
order_end = tactics_js.find("];", order_start)
if order_start < 0 or order_end < 0:
    raise SystemExit("Primary sidebar order array is missing.")
primary_order = (
    'nav.querySelector(\'[data-page="home"]\')',
    'nav.querySelector(\'[data-page="squad"]\')',
    'nav.querySelector(\'[data-page="training"]\')',
    'nav.querySelector(\'[data-page="inbox"]\')',
    'tacticsButton',
    'nav.querySelector(\'[data-page="table"]\')',
    'nav.querySelector(\'[data-page="calendar"]\')',
    'nav.querySelector(\'[data-page="transfers"]\')',
    'nav.querySelector(\'[data-page="finance"]\')'
)
order_source = tactics_js[order_start:order_end]
order_positions = [order_source.find(item) for item in primary_order]
if any(position < 0 for position in order_positions) or any(
    order_positions[index] >= order_positions[index + 1]
    for index in range(len(order_positions) - 1)
):
    raise SystemExit("Sidebar order does not match: Overview, Squad, Training, Inbox, Tactics, Table, Calendar, Transfer Centre, Finance.")
tactics_css_text = tactics_css_path.read_text(encoding="utf-8")
required_rail_css = (
    "body.tf-fm-has-rail > .app",
    "padding-left:12px !important",
    "#tfCareerNavGroup > .nav.tf-fm-native-nav"
)
missing_rail_css = [marker for marker in required_rail_css if marker not in tactics_css_text]
if missing_rail_css:
    raise SystemExit("Shared left-rail layout CSS is incomplete: " + ", ".join(missing_rail_css))
match_engine_path = assets / "js" / "tacticforge_match_engine.js"
if not match_engine_path.is_file():
    raise SystemExit("Tactical match engine asset is missing.")
match_engine_js = match_engine_path.read_text(encoding="utf-8")
for formation in ('"3-4-2-1": [', '"4-1-4-1": ['):
    if formation not in match_engine_js:
        raise SystemExit("2D match engine is missing formation " + formation)
if "homeInstructions" not in match_engine_js or "tactics.instructions" not in match_engine_js:
    raise SystemExit("2D match engine does not apply the tactical instruction profile.")
if '0.25.0-individual-dribble-skills' not in match_engine_js:
    raise SystemExit("2D match engine matchday viewport version is missing.")
for viewport_marker in (
    '#tf-career-match-modal.open',
    '.tf-cm-box',
    '#tf-live-stage:not(.hidden)',
    '#tf-live-stage .tf-cm-bar',
    '#tf-live-stage .tf-live-scroll-area',
    '#tf-live-stage .tf-live-pitch-column',
    '#tf-live-stage .tf-live-side-panel',
    'grid-template-columns:minmax(0,1.9fr) minmax(300px,1fr) !important;',
    'grid-template-rows:minmax(0,1fr) !important;',
    'overflow-y:auto !important;',
    'height:100% !important;',
    'livePitchColumn.appendChild(canvas)',
    '#tf-career-match-modal.tf-live-mode .tf-cm-topbar {',
    'height:0 !important;',
    'position:absolute !important;',
    'padding:1px 150px 1px 4px !important;',
    '#tf-career-match-modal .tf-cm-topbar {',
    '#tf-live-stage .tf-cm-bar > button',
    'min-height: 28px !important;',
    'max-width: clamp(34px, 11vw, 108px) !important;',
    'text-overflow: ellipsis !important;',
    'position: relative;',
    'modal.scrollTop = 0;',
    'liveScrollArea.scrollTop = 0;',
    '#page-home .tf-fixture-team { min-height:86px !important;'
):
    if viewport_marker not in html:
        raise SystemExit("Compact match viewport integration is missing: " + viewport_marker)

if '.tf-live-tool-card[aria-label="Тактика во время матча"] .tf-live-tool-grid' not in html:
    raise SystemExit("Live tactical controls must use a full-width stacked layout.")
if 'min-height:30px !important;' not in html:
    raise SystemExit("Live tactical select controls are too short for touch input.")

if 'width="1050" height="500"' not in html:
    raise SystemExit("Compact 2D pitch dimensions are missing from the live match view.")
if ' · Центр матча' not in html:
    raise SystemExit("Live match header does not switch from the pre-match hub title.")

if "id='tf-menu-confirm-new'" not in html or "id='tf-menu-cancel-new'" not in html:
    raise SystemExit("In-game new-career confirmation controls are missing.")
if "window.TFRequestNewCareer = startNewCareer" not in html:
    raise SystemExit("Save-page new-career button has no confirmation handler.")
if "window.confirm(" + '"Начать новую карьеру?' in html:
    raise SystemExit("New-career flow still uses the native WebView confirm dialog.")
if "var flag = \"tf_new_career_select_club\"" not in html or 'closest("[data-take]")' not in html:
    raise SystemExit("Club-selection recovery or selection completion handler is missing.")
if "tf_new_career_create_manager" not in html or "tf-manager-setup" not in html:
    raise SystemExit("New-manager step is not connected to the career setup screen.")
if '#tfCareerNavGroup button[data-page="inbox"]::before' not in html:
    raise SystemExit("Inbox icon is missing from the FM navigation rail.")
if "var inboxBadge = button.querySelector(\".tf-inbox-nav-count\")" not in html:
    raise SystemExit("FM rail does not preserve the inbox unread counter.")
if "window.TFTactics.open()" not in html:
    raise SystemExit("The dedicated left-rail tactics button is not connected to the tactical workspace.")
if 'saveRailButton.nextElementSibling !== navTactics' not in html:
    raise SystemExit("Tactics rail ordering is not idempotent under the navigation observer.")
if 'if (!navTactics.querySelector(".tf-tactics-nav-icon"))' not in html:
    raise SystemExit("Tactics sidebar icon is recreated during every observer pass.")
if 'saveRailButton.insertAdjacentElement("afterend", navTactics)' not in html:
    raise SystemExit("Tactics is not placed third in the left navigation after Save.")
if "tf-tactics-nav-icon" not in html:
    raise SystemExit("The tactical board sidebar icon is missing.")
for nav_marker in (
    'class="tf-fm-brand"',
    'class="tf-fm-brand-mark" src="./branding/tf-launcher.webp"',
    'navShortLabels',
    'button.dataset.tfLabel',
    'navHub.dataset.tfLabel = "Матч"',
    'navMatch.dataset.tfLabel = "2D поле"',
    'careerNavSep.style.display = "block"',
    'TacticForge FM 2.2',
    'button[data-page="calendar"]::before',
    'tf-fm-legacy-tactics-hidden',
    '#tfNavHub::before',
    '#tfNavMatch::before',
    '#tfNavMatch .ico::before',
    '#tfCareerNavGroup button[data-page="finance"]::before',
    '#tfCareerNavGroup button[data-page="training"]::before',
    'training: "Тренировки"',
    'rankings: "Рейтинг"',
    'page-training',
    'finance: "Финансы"'
):
    if nav_marker not in html:
        raise SystemExit("Refreshed left navigation is missing: " + nav_marker)
if "@media (orientation:landscape) and (max-height:760px)" not in tactics_css_text:
    raise SystemExit("Compact landscape tactical layout rules are missing.")
if ".tft-squad-row { grid-template-columns:34px" not in tactics_css_text:
    raise SystemExit("Compact squad row rules are missing.")
if "tf:tactics-applied" not in html or "tf:tactics-open" not in html:
    raise SystemExit("Tactical workspace events are not connected to the match hub.")
if "buildTacticalMatchPlayers" not in html or "homePlayers: managerStartingXI" not in html:
    raise SystemExit("Tactical starting XI is not connected to the 2D match engine.")
for match_ui_marker in (
    'id="tfLiveControlDrawer"',
    'id="tf-postmatch-stage"',
    'id="tfPostMatchReturnPitch"',
    'id="tfPostMatchNextMatch"',
    'id="tfPostMatchContinue"',
    'function continueToCareerHome()',
    'function renderPostMatchReport(snapshot)',
    'renderPostMatchReport(snapshot)',
    'renderPostMatchReport(engine.getSnapshot())',
    'function returnToPostMatchPitch()',
    'id="tfPrematchStarters"',
    'id="tfPrematchBench"',
    'function renderPreMatchSquad(statusMessage, statusIsError)',
    'function performPreMatchSubstitution(slot, playerId, matchLocked)',
    'window.TFTactics.setStartingPlayer(slot, playerId)',
    'data-tf-prematch-slot',
    'data-tf-prematch-bench',
    'id="tfSelectedPlayerInfo"',
    'function openPlayerProfile(player, clubName)',
    'openPlayerProfile(selected, clubName)',
    'grid-template-columns:minmax(0,1.25fr) minmax(168px,.9fr) !important;',
    'content:"ТРИБУНЫ · HOME END" !important;',
    'function findNearestCanvasPlayer(x, y)',
    'if (engine.flipHorizontal) x = engine.width - x;',
    'function handleCanvasPlayerTap(event)',
    'canvas.addEventListener("pointerup", handleCanvasPlayerTap)',
    'selectedPlayerInfoEl.addEventListener("click"',
    'selectedPlayerInfoEl.addEventListener("keydown"',
    'function tfBenchPlayerNumber(player, index)',
    'number: tfBenchPlayerNumber(player, index)',
    'function buildTacticalMatchBench(tacticalPlan, selectedXI)',
    'if (applyLiveTacticBtn) applyLiveTacticBtn.addEventListener("click", applyLiveTactic);',
    'var identityParts = ["#" + selected.number, playerName];',
    'identityParts.join(" · ")',
    'function getMatchDisplayOrder(fixture, managerClubName, opponentClubName)',
    'flipHorizontal: currentCareerFixture && currentCareerFixture.managedIsHome === false',
    'function formatMatchEventForDisplay(eventText, snapshot, matchOrder, fixture)',
    'formatMatchEventForDisplay(snap.lastEvent, snap, matchOrder, currentCareerFixture)',
    'snap.score[matchOrder.homeSide]',
    'snapshot.stats[matchOrder.homeSide]',
    'snapshot.stats[matchOrder.awaySide]',
    'liveScrollArea.id = "tfLiveScrollArea"',
    'liveScrollArea.className = "tf-live-scroll-area"',
    'var liveSidePanel = document.getElementById("tfLiveSidePanel")',
    'livePitchColumn.id = "tfLivePitchColumn"',
    'livePitchColumn.className = "tf-live-pitch-column"',
    'liveSidePanel.id = "tfLiveSidePanel"',
    'liveSidePanel.className = "tf-live-side-panel"',
    'livePitchColumn.appendChild(canvas)',
    'livePitchColumn.appendChild(selectedPlayerInfoEl)',
    'liveSidePanel.appendChild(liveSideNode)',
    'if (liveSidePanel) liveSidePanel.scrollTop = 0;',
    'function openNextCareerMatch(',
    'api.advanceToDate(targetDate)',
    'showPreMatchHub(false, false)',
    'function openMatchTactics()',
    'window.TFTactics.openInMatch()',
    'if (switchHubBtn) switchHubBtn.addEventListener',
    'document.getElementById("tfTopNextDay")',
    'window.addEventListener("tf:open-managed-match"',
    'engine.beginMatchIntro({',
    'fx.showMatchIntro({',
    'var matchIntroActive = !!snap.matchIntro;',
    'Выход команд на поле',
    'nextEvent.disabled = !nextFixture',
    'if (!matchAdvanceInProgress && nextEvent.textContent !== nextEventLabel)'
):
    if match_ui_marker not in html:
        raise SystemExit("Improved match interface is incomplete: " + match_ui_marker)
if 'id="tfOpenHalftimeTactics"' in html or "Открыть полную тактику · состав и роли" in html:
    raise SystemExit("The separate halftime tactics button must be removed; use the live Pause control.")
if "function openMatchTactics()" not in html or "window.TFTactics.openInMatch()" not in html:
    raise SystemExit("The live Pause control is not connected to the full match tactics workspace.")
if 'id="tfHubOppTitle"' in html:
    raise SystemExit("The right-hand opponent scouting panel must not be shown in Pre-Match Hub.")
if 'liveScrollArea.appendChild(statsEl)' in html:
    raise SystemExit("Match statistics must not be placed over the live 2D pitch.")
if 'id="tfSubOut"' in html or 'id="tfSubIn"' in html or 'id="tfApplySub"' in html:
    raise SystemExit("Live 2D match still contains substitution controls; substitutions belong in Pre-Match Hub.")
if "Резерв " + chr(35) + "12" in html or "Резерв " + chr(35) + "18" in html:
    raise SystemExit("Hard-coded placeholder substitutes remain in the match screen.")
match_skill_markers = (
    "vision: tfMatchAttribute(attributes.vision, rating)",
    "decisions: tfMatchAttribute(attributes.decisions, rating)",
    "technique: tfMatchAttribute(attributes.technique, rating)",
    "dribbling: tfMatchAttribute(attributes.dribbling, rating)",
    "tackling: tfMatchAttribute(attributes.tackling, rating)",
    "positioning: tfMatchAttribute(attributes.positioning, rating)",
    "firstTouch: tfMatchAttribute(attributes.firstTouch, rating)",
    "composure: tfMatchAttribute(attributes.composure, rating)",
    "stamina: tfMatchAttribute(attributes.stamina, rating)"
)
missing_match_skills = [marker for marker in match_skill_markers if marker not in html]
if missing_match_skills:
    raise SystemExit("2D match is missing player intelligence attributes: " + ", ".join(missing_match_skills))
if "var fixtureReady = prepareNextCareerFixture(true)" not in html:
    raise SystemExit("2D Match start is not tied to a real career fixture.")
final_app_js = (assets / "app.js").read_text(encoding="utf-8")
if "refreshHome:renderHome" not in final_app_js:
    raise SystemExit("The post-match Continue action cannot refresh the career Overview.")
calendar_start = final_app_js.find("function renderCalendar()")
day_start = final_app_js.find("function renderDayEvents(date)", calendar_start)
day_end = final_app_js.find("let tableViewMode", day_start)
if calendar_start < 0 or day_start < 0 or day_end < 0:
    raise SystemExit("The final Android calendar renderers are missing.")
calendar_renderers = final_app_js[calendar_start:day_end]
for marker in ("training", "трениров", "calendarNotes", "state.training", "hasManagedFixtureOnDate"):
    if marker.lower() in calendar_renderers.lower():
        raise SystemExit("The packaged calendar must contain only match fixtures, not training entries.")
if "if(day===0||day===6||state.training.lastSessionDate===date||hasManagedFixtureOnDate(date))return 0" not in final_app_js:
    raise SystemExit("Training simulation is not limited to one session per weekday.")
if "advanceToDate:advanceToDate" not in final_app_js:
    raise SystemExit("Batched calendar advancement API is missing from the game.")
if "matchButton.disabled=!fixture" not in final_app_js:
    raise SystemExit("Next Match remains disabled before the actual matchday.")
if "matchButton.textContent=isMatchDay?'Открыть матч':'Перейти к матчу'" not in final_app_js:
    raise SystemExit("Next Match does not provide a clear jump-to-match action.")
if "nextMatch:nextMatch" not in final_app_js:
    raise SystemExit("The tested next-match transition is not exposed to the match hub.")
if "$('tfTopNextDay')" not in final_app_js or "window.dispatchEvent(new Event('tf:open-managed-match'))" not in final_app_js:
    raise SystemExit("The permanent header day button is not wired to the daily calendar transition.")
profile_js = (assets / "tf-manager-profile.js").read_text(encoding="utf-8")
if "Отпуск остановлен: сегодня матч вашей команды." not in profile_js:
    raise SystemExit("Manager vacation does not stop with a clear message at the managed club matchday.")
if 'id="tfTopNextDay"' not in html:
    raise SystemExit("Permanent Next Day button is missing from the global app header.")
if 'nextDay.title = "Продвинуть календарь ровно на один день"' in html or 'nextDay.setAttribute("aria-label", "Следующий день")' in html:
    raise SystemExit("Overview enhancer still references the removed Next Day element and would abort match handlers.")
if 'topNextDay.title = "Продвинуть календарь ровно на один день"' not in html or 'topNextDay.setAttribute("aria-label", "Следующий день")' not in html:
    raise SystemExit("Permanent Next Day header button metadata is not wired correctly.")
if 'nextEventButton.addEventListener("click"' not in html:
    raise SystemExit("Open Match click handler was not installed in the career match module.")
if "$('tfTopNextDay')" not in final_app_js:
    raise SystemExit("Permanent Next Day button is not wired to the career calendar.")
if 'tf:open-managed-match' not in html or 'window.dispatchEvent(new Event(\'tf:open-managed-match\'))' not in final_app_js:
    raise SystemExit("Managed matchday does not open Pre-Match Hub from the permanent Next Day control.")
print("Final integration check passed:", len(required_ids), "UI controls and gameplay connections.")
PY
