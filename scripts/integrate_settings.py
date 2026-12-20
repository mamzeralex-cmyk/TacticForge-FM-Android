#!/usr/bin/env python3
"""Install the TacticForge Settings page into the prepared Android asset tree."""
from pathlib import Path
import sys

def replace_once(source: str, old: str, new: str, label: str) -> str:
    count = source.count(old)
    if count != 1:
        raise SystemExit(f'Expected one {label}; found {count}.')
    return source.replace(old, new, 1)

def add_nav_mapping(source: str, mapping_name: str) -> str:
    lines = source.splitlines()
    start = next((i for i, line in enumerate(lines) if f'var {mapping_name} = {{' in line), -1)
    if start < 0:
        raise SystemExit(f'Missing {mapping_name} in the FM rail script.')
    end = next((i for i in range(start + 1, len(lines)) if lines[i].strip() == '};'), -1)
    if end < 0:
        raise SystemExit(f'Unterminated {mapping_name} map.')
    if any(line.strip().startswith('settings:') for line in lines[start + 1:end]):
        return source
    if not lines[end - 1].rstrip().endswith(','):
        lines[end - 1] = lines[end - 1].rstrip() + ','
    lines.insert(end, '  settings: "Настройки"')
    return '\n'.join(lines)

def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit('Usage: integrate_settings.py ASSETS_DIR')
    assets = Path(sys.argv[1]).resolve()
    index_path = assets / 'index.html'
    tactics_path = assets / 'tf-tactics.js'
    if not index_path.is_file() or not tactics_path.is_file():
        raise SystemExit('Settings integration requires index.html and tf-tactics.js.')
    html = index_path.read_text(encoding='utf-8')
    tactics = tactics_path.read_text(encoding='utf-8')

    if 'id="page-settings"' not in html:
        nav_start = html.find('<nav class="nav"')
        nav_end = html.find('</nav>', nav_start)
        if nav_start < 0 or nav_end < 0:
            raise SystemExit('Cannot locate the primary sidebar for the Settings button.')
        button = '<button type="button" data-page="settings">Настройки</button>'
        html = html[:nav_end] + button + html[nav_end:]
        if html.count('</main>') != 1:
            raise SystemExit('Cannot safely locate the game pages container for Settings.')
        html = html.replace('</main>', SETTINGS_PAGE + '\n</main>', 1)

    html = add_nav_mapping(html, 'navNames')
    html = add_nav_mapping(html, 'navShortLabels')
    style_tag = '<link rel="stylesheet" href="./tf-settings.css">'
    if style_tag not in html:
        if '</head>' not in html:
            raise SystemExit('Cannot link Settings styles: </head> is missing.')
        html = html.replace('</head>', style_tag + '\n</head>', 1)
    script_tag = '<script src="./tf-settings.js"></script>'
    if script_tag not in html:
        if '</body>' not in html:
            raise SystemExit('Cannot load Settings controller: </body> is missing.')
        html = html.replace('</body>', script_tag + '\n</body>', 1)

    old_order = '''      nav.querySelector('[data-page="clubs"]')
    ];'''
    new_order = '''      nav.querySelector('[data-page="clubs"]'),
      nav.querySelector('[data-page="settings"]')
    ];'''
    if 'nav.querySelector(\'[data-page="settings"]\')' not in tactics:
        tactics = replace_once(tactics, old_order, new_order, 'primary sidebar order ending at Clubs')

    (assets / 'tf-settings.css').write_text(SETTINGS_CSS, encoding='utf-8')
    (assets / 'tf-settings.js').write_text(SETTINGS_JS, encoding='utf-8')
    tactics_path.write_text(tactics, encoding='utf-8')
    index_path.write_text(html, encoding='utf-8')

    required_html = ('page-settings', 'tf-setting-reduced-motion', 'tf-setting-compact-ui',
                     'tf-settings-save-career', 'tf-settings-export', 'tf-settings-import', 'tf-settings-reset',
                     'settings: "Настройки"', style_tag, script_tag,
                     'data-page="settings"')
    missing = [marker for marker in required_html if marker not in html]
    if missing:
        raise SystemExit('Settings HTML integration incomplete: ' + ', '.join(missing))
    if tactics.count('nav.querySelector(\'[data-page="settings"]\')') != 1:
        raise SystemExit('Settings must appear exactly once in the primary navigation order.')
    print('Settings page integrated: navigation, preferences, backup controls and local-only reset.')

SETTINGS_CSS = r"""#page-settings { padding:2px; }
#page-settings .tf-settings-shell { max-width:1120px; margin:0 auto; }
#page-settings .tf-settings-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:14px; margin:0 0 14px; padding:4px 2px; }
#page-settings .tf-settings-kicker { color:#68bce8; font:800 9px/1.2 system-ui,sans-serif; letter-spacing:.16em; text-transform:uppercase; }
#page-settings .tf-settings-heading h1 { margin:5px 0 4px; color:#f1f7ff; font-size:clamp(20px,2.4vw,27px); }
#page-settings .tf-settings-heading p { margin:0; color:#91a8c2; font-size:11px; line-height:1.5; }
#page-settings .tf-settings-version { flex:0 0 auto; padding:7px 10px; border:1px solid #2d4d69; border-radius:9px; background:#10263b; color:#a9c5db; font:800 9px/1.2 system-ui,sans-serif; white-space:nowrap; }
#page-settings .tf-settings-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:11px; }
#page-settings .tf-settings-card { min-width:0; padding:14px; border:1px solid #29445f; border-radius:13px; background:linear-gradient(155deg,#12263b,#0c1a2b 82%); box-shadow:0 7px 22px rgba(0,0,0,.12); }
#page-settings .tf-settings-card h2 { margin:0 0 4px; color:#edf6ff; font-size:14px; font-weight:900; }
#page-settings .tf-settings-card .tf-settings-subtitle { margin:0 0 12px; color:#88a2bc; font-size:10px; line-height:1.45; }
#page-settings .tf-settings-option { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:11px 0; border-top:1px solid rgba(112,151,185,.16); color:#e7f0fa; cursor:pointer; }
#page-settings .tf-settings-option:first-of-type { border-top:0; }
#page-settings .tf-settings-option-copy { min-width:0; display:block; }
#page-settings .tf-settings-option-copy b { display:block; margin-bottom:3px; font-size:11px; font-weight:850; }
#page-settings .tf-settings-option-copy small { display:block; color:#8da7bf; font-size:9px; line-height:1.4; }
#page-settings .tf-settings-option input[type="checkbox"] { flex:0 0 42px; width:42px !important; min-width:42px; height:23px; margin:0; accent-color:#45d99b; cursor:pointer; }
#page-settings .tf-settings-status-row { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px; margin:9px 0; border:1px solid #28533f; border-radius:9px; background:rgba(37,111,75,.13); }
#page-settings .tf-settings-status-row b { display:block; color:#e5fff2; font-size:11px; }
#page-settings .tf-settings-status-row small { display:block; margin-top:3px; color:#9ab9aa; font-size:9px; }
#page-settings .tf-settings-status { color:#73e8a9; font:900 8px/1 system-ui,sans-serif; letter-spacing:.08em; }
#page-settings .tf-settings-note { margin:8px 0 0; color:#8fa7bf; font-size:9px; line-height:1.5; }
#page-settings .tf-settings-actions { display:flex; flex-wrap:wrap; gap:7px; margin-top:11px; }
#page-settings .tf-settings-actions button { flex:1 1 135px; min-height:36px; padding:8px 10px; border-radius:8px; background:#1b9b70; color:#041e17; font-size:10px; font-weight:900; }
#page-settings .tf-settings-actions button.secondary { background:#263e59; color:#eaf4ff; }
#page-settings #tf-settings-save-career { background:linear-gradient(135deg,#29b987,#6ee7ad); border:1px solid #65e1b5; color:#06291d; font-weight:950; }
#page-settings .tf-settings-info-list { display:grid; gap:8px; margin:9px 0; }
#page-settings .tf-settings-info { display:flex; justify-content:space-between; align-items:center; gap:10px; padding-bottom:7px; border-bottom:1px solid rgba(112,151,185,.14); color:#91a8c2; font-size:10px; }
#page-settings .tf-settings-info b { color:#e3edf8; text-align:right; }
#page-settings #tf-settings-reset { margin-top:8px; padding:8px 10px; border:1px solid #46546a; border-radius:8px; background:#202f43; color:#d5e0ed; font-size:9px; font-weight:800; }
#page-settings #tf-settings-feedback { min-height:15px; margin:9px 2px 0; color:#7de2ae; font-size:9px; }
html.tf-compact-ui .panel, html.tf-compact-ui .card { padding:10px !important; margin-bottom:8px !important; }
html.tf-compact-ui .hero { padding:12px !important; gap:10px !important; }
html.tf-compact-ui .metric { padding:8px !important; }
html.tf-compact-ui .event { padding:7px !important; }
html.tf-compact-ui .tf-settings-card { padding:11px !important; }
@media (max-width:720px) { #page-settings .tf-settings-grid { grid-template-columns:1fr; } #page-settings .tf-settings-heading { gap:8px; } #page-settings .tf-settings-version { padding:6px 7px; font-size:8px; } }
@media (orientation:landscape) and (max-height:520px) { #page-settings .tf-settings-heading { margin-bottom:8px; } #page-settings .tf-settings-card { padding:10px; } #page-settings .tf-settings-option { padding:8px 0; } }
#tfCareerNavGroup > .nav.tf-fm-native-nav > button[data-page="settings"].tf-fm-rail-btn::before {
  content:"⚙" !important;
  background:transparent !important;
  -webkit-mask-image:none !important;
  mask-image:none !important;
  font-size:20px !important;
  line-height:1 !important;
}
html.tf-reduced-motion *,html.tf-reduced-motion *::before,html.tf-reduced-motion *::after {
  transition:none !important; animation:none !important; scroll-behavior:auto !important;
}
"""

SETTINGS_JS = r"""(function () {
  "use strict";
  var reducedKey = "tf_reduce_motion";
  var compactKey = "tf_compact_ui";
  function readFlag(key) {
    try { return window.localStorage.getItem(key) === "1"; }
    catch (error) { return false; }
  }
  function writeFlag(key, enabled) {
    try { window.localStorage.setItem(key, enabled ? "1" : "0"); return true; }
    catch (error) { setFeedback("Не удалось сохранить настройку на устройстве."); return false; }
  }
  function setFeedback(message) {
    var target = document.getElementById("tf-settings-feedback");
    if (target) target.textContent = message || "";
  }
  function careerDateLabel() {
    var gameState = window.TFGame && window.TFGame.state;
    var date = gameState && gameState.date ? String(gameState.date) : "";
    var parts = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return parts ? parts[3] + "." + parts[2] + "." + parts[1] : "Карьера ещё не загружена";
  }
  function syncControls() {
    var reduced = readFlag(reducedKey);
    var compact = readFlag(compactKey);
    var reducedInput = document.getElementById("tf-setting-reduced-motion");
    var compactInput = document.getElementById("tf-setting-compact-ui");
    if (reducedInput) reducedInput.checked = reduced;
    if (compactInput) compactInput.checked = compact;
    document.documentElement.classList.toggle("tf-reduced-motion", reduced);
    document.documentElement.classList.toggle("tf-compact-ui", compact);
    var date = document.getElementById("tf-settings-career-date");
    if (date) date.textContent = careerDateLabel();
    var version = document.getElementById("tf-settings-version");
    var gameState = window.TFGame && window.TFGame.state;
    var gameVersion = gameState && gameState.version ? gameState.version : "2.5.1";
    if (version) version.textContent = "TACTICFORGE FM · " + gameVersion;
  }
  var reducedInput = document.getElementById("tf-setting-reduced-motion");
  if (reducedInput) reducedInput.addEventListener("change", function () {
    if (writeFlag(reducedKey, reducedInput.checked)) {
      document.documentElement.classList.toggle("tf-reduced-motion", reducedInput.checked);
      setFeedback("Настройка анимации сохранена.");
    }
  });
  var compactInput = document.getElementById("tf-setting-compact-ui");
  if (compactInput) compactInput.addEventListener("change", function () {
    if (writeFlag(compactKey, compactInput.checked)) {
      document.documentElement.classList.toggle("tf-compact-ui", compactInput.checked);
      setFeedback("Плотность интерфейса обновлена.");
    }
  });
  var saveCareerButton = document.getElementById("tf-settings-save-career");
  if (saveCareerButton) saveCareerButton.addEventListener("click", function () {
    var game = window.TFGame;
    if (!game || !game.state || !game.state.managedClubId || typeof game.save !== "function") {
      setFeedback("Нет активной карьеры для сохранения.");
      return;
    }
    try {
      var saved = game.save();
      if (saved === false) {
        var reason = window.TFLastSaveError ? " Причина: " + String(window.TFLastSaveError).slice(0, 180) : "";
        setFeedback("Не удалось сохранить карьеру на устройстве." + reason);
        return;
      }
      var time = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
      setFeedback("Карьера сохранена · " + time);
    } catch (error) {
      setFeedback("Ошибка сохранения карьеры: " + String(error && error.message || error).slice(0, 180));
    }
  });
  var exportButton = document.getElementById("tf-settings-export");
  if (exportButton) exportButton.addEventListener("click", function () {
    var existing = document.getElementById("exportSave");
    if (existing) existing.click(); else setFeedback("Экспорт сохранения сейчас недоступен.");
  });
  var importButton = document.getElementById("tf-settings-import");
  if (importButton) importButton.addEventListener("click", function () {
    var picker = document.getElementById("importSave");
    if (picker) picker.click(); else setFeedback("Импорт сохранения сейчас недоступен.");
  });
  var resetButton = document.getElementById("tf-settings-reset");
  if (resetButton) resetButton.addEventListener("click", function () {
    try {
      window.localStorage.removeItem(reducedKey);
      window.localStorage.removeItem(compactKey);
      syncControls();
      setFeedback("Настройки интерфейса сброшены. Карьера не затронута.");
    } catch (error) { setFeedback("Не удалось сбросить настройки интерфейса."); }
  });
  var settingsNav = document.querySelector('.nav button[data-page="settings"]');
  if (settingsNav) settingsNav.addEventListener("click", syncControls);
  syncControls();
})();
"""

SETTINGS_PAGE = r'''<section class="page" id="page-settings" aria-label="Настройки игры">
  <div class="tf-settings-shell">
    <div class="tf-settings-heading">
      <div>
        <div class="tf-settings-kicker">TACTICFORGE FM / PREFERENCES</div>
        <h1>Настройки игры</h1>
        <p>Управление интерфейсом, сохранениями и параметрами карьеры.</p>
      </div>
      <div class="tf-settings-version" id="tf-settings-version">TACTICFORGE FM · 2.5.1</div>
    </div>
    <div class="tf-settings-grid">
      <section class="tf-settings-card">
        <h2>Интерфейс</h2>
        <p class="tf-settings-subtitle">Настрой отображение игры под свой экран.</p>
        <label class="tf-settings-option" for="tf-setting-reduced-motion">
          <span class="tf-settings-option-copy"><b>Уменьшить анимацию</b><small>Отключает декоративные переходы и движение элементов интерфейса.</small></span>
          <input type="checkbox" id="tf-setting-reduced-motion">
        </label>
        <label class="tf-settings-option" for="tf-setting-compact-ui">
          <span class="tf-settings-option-copy"><b>Компактный интерфейс</b><small>Уменьшает отступы и показывает больше информации на экране.</small></span>
          <input type="checkbox" id="tf-setting-compact-ui">
        </label>
      </section>
      <section class="tf-settings-card">
        <h2>Сохранение и данные</h2>
        <p class="tf-settings-subtitle">Резервная копия помогает перенести карьеру на другое устройство.</p>
        <div class="tf-settings-status-row">
          <div><b>Хранение карьеры</b><small>Данные карьеры сохраняются локально на устройстве.</small></div>
          <span class="tf-settings-status">ЛОКАЛЬНО</span>
        </div>
        <div class="tf-settings-actions">
          <button type="button" id="tf-settings-save-career">Сохранить карьеру</button>
          <button type="button" class="secondary" id="tf-settings-export">Экспортировать копию</button>
          <button type="button" class="secondary" id="tf-settings-import">Импортировать копию</button>
        </div>
        <div id="tf-settings-feedback" aria-live="polite"></div>
        <p class="tf-settings-note">«Сохранить карьеру» записывает текущее состояние на устройстве. Экспорт создаёт отдельную резервную копию файлом.</p>
      </section>
      <section class="tf-settings-card">
        <h2>Игровой процесс</h2>
        <p class="tf-settings-subtitle">Основные правила управления карьерой.</p>
        <div class="tf-settings-info-list">
          <div class="tf-settings-info"><span>Дата карьеры</span><b id="tf-settings-career-date">—</b></div>
          <div class="tf-settings-info"><span>Переход дня</span><b>Вручную</b></div>
          <div class="tf-settings-info"><span>Проведение матча</span><b>По дате календаря</b></div>
          <div class="tf-settings-info"><span>Режим</span><b>Офлайн-карьера</b></div>
        </div>
        <p class="tf-settings-note">Настройки интерфейса не меняют результаты матчей, расписание, тренировки или состояние игроков.</p>
      </section>
      <section class="tf-settings-card">
        <h2>Об игре</h2>
        <p class="tf-settings-subtitle">TacticForge FM · футбольный менеджер для Android.</p>
        <div class="tf-settings-info-list">
          <div class="tf-settings-info"><span>Состояние карьеры</span><b>Локально на устройстве</b></div>
          <div class="tf-settings-info"><span>Сброс карьеры</span><b>Отдельно в «Сохранении»</b></div>
        </div>
        <button type="button" id="tf-settings-reset">Сбросить только настройки интерфейса</button>

      </section>
    </div>
  </div>
'''

if __name__ == '__main__':
    main()