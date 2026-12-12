(() => {
  'use strict';
  const game = window.TFGame;
  if (!game || !game.state || typeof game.save !== 'function') {
    console.error('TacticForge tactics: career engine is unavailable.');
    return;
  }
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const dayLabel = (value) => {
    const parts = String(value || '').split('-');
    return parts.length === 3 ? parts[2] + '.' + parts[1] + '.' + parts[0] : '—';
  };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0));

  const layouts = {
    '4-3-3': [
      ['GK', 50, 91], ['LB', 17, 72], ['LCB', 38, 72], ['RCB', 62, 72], ['RB', 83, 72],
      ['DM', 50, 58], ['LCM', 34, 43], ['RCM', 66, 43], ['LW', 17, 23], ['ST', 50, 17], ['RW', 83, 23]
    ],
    '4-2-3-1': [
      ['GK', 50, 91], ['LB', 17, 72], ['LCB', 38, 72], ['RCB', 62, 72], ['RB', 83, 72],
      ['DM1', 40, 58], ['DM2', 60, 58], ['LW', 17, 35], ['AM', 50, 38], ['RW', 83, 35], ['ST', 50, 17]
    ],
    '3-4-2-1': [
      ['GK', 50, 91], ['LCB', 28, 72], ['CB', 50, 72], ['RCB', 72, 72], ['LWB', 12, 53],
      ['LCM', 38, 55], ['RCM', 62, 55], ['RWB', 88, 53], ['LAM', 34, 35], ['RAM', 66, 35], ['ST', 50, 17]
    ],
    '4-4-2': [
      ['GK', 50, 91], ['LB', 17, 72], ['LCB', 38, 72], ['RCB', 62, 72], ['RB', 83, 72],
      ['LM', 17, 52], ['LCM', 40, 52], ['RCM', 60, 52], ['RM', 83, 52], ['ST1', 40, 17], ['ST2', 60, 17]
    ],
    '4-1-4-1': [
      ['GK', 50, 91], ['LB', 17, 72], ['LCB', 38, 72], ['RCB', 62, 72], ['RB', 83, 72],
      ['DM', 50, 60], ['LM', 17, 40], ['LCM', 38, 40], ['RCM', 62, 40], ['RM', 83, 40], ['ST', 50, 17]
    ]
  };

  const roles = [
    ['Goalkeeper', 'Вратарь', 'G'], ['Sweeper Keeper (Support)', 'Вратарь-либеро · поддержка', 'SK'],
    ['Full-Back (Defend)', 'Крайний защитник · оборона', 'FB'], ['Full-Back (Support)', 'Крайний защитник · поддержка', 'FB'],
    ['Wing-Back (Support)', 'Фланговый защитник · поддержка', 'WB'], ['Wing-Back (Attack)', 'Фланговый защитник · атака', 'WB+'],
    ['Inverted Wing-Back', 'Инвертированный защитник', 'IWB'], ['Central Defender', 'Центральный защитник', 'CD'],
    ['Ball-Playing Defender', 'Розыгрывающий защитник', 'BPD'], ['Stopper', 'Стоппер', 'STP'],
    ['Defensive Midfielder (Defend)', 'Опорный полузащитник', 'DM'], ['Anchor', 'Якорь', 'ANC'],
    ['Half Back', 'Полузащитник глубины', 'HB'], ['Deep-Lying Playmaker', 'Глубинный плеймейкер', 'DLP'],
    ['Box-to-Box Midfielder', 'Центральный полузащитник box-to-box', 'B2B'], ['Central Midfielder', 'Центральный полузащитник', 'CM'],
    ['Advanced Playmaker', 'Выдвинутый плеймейкер', 'AP'], ['Mezzala', 'Меццала', 'MEZ'],
    ['Winger (Attack)', 'Вингер · атака', 'W'], ['Winger (Support)', 'Вингер · поддержка', 'W'],
    ['Inside Forward', 'Инсайд-форвард', 'IF'], ['Inverted Winger', 'Инвертированный вингер', 'IW'],
    ['Wide Playmaker', 'Фланговый плеймейкер', 'WP'], ['Attacking Midfielder', 'Атакующий полузащитник', 'AM'],
    ['Shadow Striker', 'Оттянутый нападающий', 'SS'], ['Pressing Forward', 'Прессингующий форвард', 'PF'],
    ['Advanced Forward', 'Выдвинутый форвард', 'AF'], ['Complete Forward', 'Универсальный форвард', 'CF'],
    ['Target Forward', 'Столб', 'TF']
  ];

  const tabs = [
    ['formation', 'Расстановка', '▦'], ['shape', 'Форма игры', '◇'], ['defence', 'Оборона', '⬟'],
    ['attack', 'Атака', '↗'], ['setpieces', 'Стандарты', '⚑'], ['captain', 'Капитан', '★']
  ];

  const optionSets = {
    'shape.width': [['narrow', 'Узко'], ['standard', 'Стандартно'], ['wide', 'Широко']],
    'shape.passing': [['short', 'Короткий пас'], ['mixed', 'Смешанный пас'], ['direct', 'Прямой пас']],
    'shape.tempo': [['low', 'Низкий'], ['medium', 'Средний'], ['high', 'Высокий'], ['veryHigh', 'Очень высокий']],
    'shape.buildUp': [['patient', 'Терпеливый розыгрыш'], ['mixed', 'Смешанный'], ['quick', 'Быстрый выход']],
    'shape.creativity': [['disciplined', 'Строго по плану'], ['balanced', 'Сбалансированно'], ['expressive', 'Больше свободы']],
    'defence.press': [['low', 'Низкий'], ['medium', 'Средний'], ['high', 'Высокий'], ['veryHigh', 'Очень высокий']],
    'defence.line': [['deep', 'Низкая'], ['standard', 'Средняя'], ['high', 'Высокая']],
    'defence.block': [['low', 'Низкий блок'], ['mid', 'Средний блок'], ['high', 'Высокий блок']],
    'defence.tackling': [['stay', 'Сдерживать'], ['normal', 'Обычные отборы'], ['aggressive', 'Жёстче вступать в отбор']],
    'defence.trap': [['outside', 'Направлять на фланг'], ['inside', 'Направлять в центр'], ['none', 'Без направления']],
    'attack.finalThird': [['work', 'Разыгрывать до момента'], ['mixed', 'Смешанный подход'], ['early', 'Быстрее завершать атаки']],
    'attack.crosses': [['low', 'Низкие подачи'], ['mixed', 'Смешанные подачи'], ['high', 'Навесы'], ['cutback', 'Прострелы назад']],
    'attack.dribbling': [['less', 'Реже обыгрывать'], ['balanced', 'По ситуации'], ['more', 'Чаще идти в обводку']],
    'attack.overlap': [['both', 'Подключать оба фланга'], ['left', 'Левый фланг'], ['right', 'Правый фланг'], ['none', 'Без специальных подключений']],
    'attack.counter': [['on', 'Контратаковать'], ['balanced', 'По ситуации'], ['off', 'Не ускорять переход']],
    'setPieces.cornerRoutine': [['near', 'Ближняя штанга'], ['far', 'Дальняя штанга'], ['penalty', 'На точку пенальти'], ['short', 'Короткий розыгрыш']],
    'setPieces.freeKickStyle': [['direct', 'Прямой удар'], ['cross', 'Подача в штрафную'], ['short', 'Короткий розыгрыш']]
  };

  const defaultRoles = {
    GK: 'Sweeper Keeper (Support)', LB: 'Wing-Back (Support)', RB: 'Wing-Back (Support)',
    LCB: 'Ball-Playing Defender', RCB: 'Central Defender', CB: 'Central Defender',
    DM: 'Anchor', DM1: 'Deep-Lying Playmaker', DM2: 'Defensive Midfielder (Defend)',
    LCM: 'Box-to-Box Midfielder', RCM: 'Advanced Playmaker', LM: 'Winger (Support)', RM: 'Winger (Attack)',
    LW: 'Inside Forward', RW: 'Winger (Attack)', AM: 'Attacking Midfielder', LAM: 'Inside Forward',
    RAM: 'Attacking Midfielder', LWB: 'Wing-Back (Attack)', RWB: 'Wing-Back (Support)',
    ST: 'Advanced Forward', ST1: 'Advanced Forward', ST2: 'Target Forward'
  };

  let activeTab = 'formation';
  let selectedSlot = null;
  let dragging = null;
  let page = null;
  let dirty = false;
  let lastReport = null;

  function club() {
    const world = game.getWorld();
    return (world.clubs || []).find((item) => item.id === game.state.managedClubId) || null;
  }
  function squad() {
    return (game.state.players || []).filter((player) =>
      player.clubId === game.state.managedClubId && !player.retired
    ).sort((a, b) => Number(b.ca || 0) - Number(a.ca || 0));
  }
  function positionList(player) {
    const result = Array.isArray(player.positions) ? player.positions.slice() : [];
    if (player.primaryPosition && !result.includes(player.primaryPosition)) result.unshift(player.primaryPosition);
    return result;
  }
  function slotTargets(slot) {
    const targets = {
      GK: ['GK'], LB: ['LB', 'LWB', 'RB', 'RWB'], RB: ['RB', 'RWB', 'LB', 'LWB'],
      LCB: ['CB', 'LB', 'RB'], RCB: ['CB', 'RB', 'LB'], CB: ['CB'],
      DM: ['DM', 'CM'], DM1: ['DM', 'CM'], DM2: ['DM', 'CM'],
      LCM: ['CM', 'DM', 'AM'], RCM: ['CM', 'AM', 'DM'],
      LM: ['LM', 'LW', 'LB'], RM: ['RM', 'RW', 'RB'],
      LW: ['LW', 'RW', 'AM'], RW: ['RW', 'LW', 'AM'], LWB: ['LWB', 'LB', 'LM'], RWB: ['RWB', 'RB', 'RM'],
      AM: ['AM', 'CM', 'CF'], LAM: ['AM', 'LW', 'CF'], RAM: ['AM', 'RW', 'CF'],
      ST: ['ST', 'CF'], ST1: ['ST', 'CF'], ST2: ['ST', 'CF']
    };
    return targets[slot] || [];
  }
  function compatibility(player, slot) {
    const list = positionList(player);
    const group = String(player.group || '').toUpperCase();
    const wanted = slotTargets(slot);
    let bonus = 0;
    if (list.includes(slot)) bonus = 46;
    else if (wanted.some((item) => list.includes(item))) bonus = 30;
    else if (slot === 'GK' && group === 'GK') bonus = 24;
    else if (/^(LB|RB|LCB|RCB|CB|LWB|RWB)$/.test(slot) && group === 'DF') bonus = 10;
    else if (/^(DM|DM1|DM2|LCM|RCM|LM|RM|LW|RW|AM|LAM|RAM)$/.test(slot) && group === 'MF') bonus = 10;
    else if (/^(ST|ST1|ST2)$/.test(slot) && group === 'FW') bonus = 10;
    if (slot === 'GK' && group !== 'GK' && !list.includes('GK')) bonus -= 45;
    if (slot !== 'GK' && group === 'GK') bonus -= 80;
    return Number(player.ca || 0) + bonus;
  }

  function freshDefaults() {
    return {
      formation: '4-3-3', mentality: 'balanced', style: 'pos', strength: '', weakness: '',
      lineup: {}, roles: {}, positions: {},
      shape: { width: 'wide', passing: 'short', tempo: 'high', buildUp: 'patient', creativity: 'balanced' },
      defence: { press: 'high', line: 'high', block: 'high', tackling: 'normal', trap: 'outside' },
      attack: { finalThird: 'work', crosses: 'low', dribbling: 'balanced', overlap: 'both', counter: 'on', passIntoSpace: true },
      setPieces: { cornerTaker: '', freeKickTaker: '', penaltyTaker: '', cornerRoutine: 'near', freeKickStyle: 'cross' },
      captain: { captainId: '', viceCaptainId: '' },
      savedTactics: [], updatedAt: ''
    };
  }

  function autoAssign(tactics, roster) {
    const layout = layouts[tactics.formation] || layouts['4-3-3'];
    const remaining = roster.slice();
    const nextLineup = {};
    layout.slice().sort((a, b) => (a[0] === 'GK' ? -1 : b[0] === 'GK' ? 1 : 0)).forEach((entry) => {
      const slot = entry[0];
      let bestIndex = -1;
      let bestScore = -Infinity;
      for (let i = 0; i < remaining.length; i += 1) {
        const score = compatibility(remaining[i], slot);
        if (score > bestScore) { bestScore = score; bestIndex = i; }
      }
      if (bestIndex >= 0) nextLineup[slot] = remaining.splice(bestIndex, 1)[0].id;
      if (!tactics.roles[slot]) tactics.roles[slot] = defaultRoles[slot] || 'Central Midfielder';
    });
    tactics.lineup = nextLineup;
    const starters = Object.values(nextLineup);
    if (!tactics.captain.captainId && starters.length) tactics.captain.captainId = starters[0];
    if (!tactics.captain.viceCaptainId && starters.length > 1) tactics.captain.viceCaptainId = starters[1];
    if (!tactics.setPieces.penaltyTaker && starters.length) tactics.setPieces.penaltyTaker = starters[0];
    if (!tactics.setPieces.freeKickTaker && starters.length) tactics.setPieces.freeKickTaker = starters[1] || starters[0];
    if (!tactics.setPieces.cornerTaker && starters.length) tactics.setPieces.cornerTaker = starters[1] || starters[0];
  }

  function ensureTactics() {
    const state = game.state;
    const defaults = freshDefaults();
    if (!state.tfTactics || typeof state.tfTactics !== 'object') state.tfTactics = defaults;
    const tactics = state.tfTactics;
    Object.keys(defaults).forEach((key) => {
      if (tactics[key] == null) tactics[key] = clone(defaults[key]);
    });
    ['shape', 'defence', 'attack', 'setPieces', 'captain'].forEach((key) => {
      tactics[key] = Object.assign({}, defaults[key], tactics[key] || {});
    });
    if (!layouts[tactics.formation]) tactics.formation = '4-3-3';
    if (!Array.isArray(tactics.savedTactics)) tactics.savedTactics = [];
    if (!tactics.lineup || typeof tactics.lineup !== 'object') tactics.lineup = {};
    if (!tactics.roles || typeof tactics.roles !== 'object') tactics.roles = {};
    if (!tactics.positions || typeof tactics.positions !== 'object') tactics.positions = {};
    const roster = squad();
    const layout = layouts[tactics.formation];
    const validIds = new Set(roster.map((player) => player.id));
    const assigned = Object.values(tactics.lineup).filter((id) => validIds.has(id));
    const duplicates = assigned.length !== new Set(assigned).size;
    const incomplete = layout.some((entry) => !tactics.lineup[entry[0]] || !validIds.has(tactics.lineup[entry[0]]));
    if (incomplete || duplicates) autoAssign(tactics, roster);
    if (!roster.some((player) => player.id === tactics.captain.captainId)) tactics.captain.captainId = '';
    if (!roster.some((player) => player.id === tactics.captain.viceCaptainId) ||
        tactics.captain.viceCaptainId === tactics.captain.captainId) tactics.captain.viceCaptainId = '';
    if (!roster.some((player) => player.id === tactics.setPieces.penaltyTaker)) tactics.setPieces.penaltyTaker = tactics.captain.captainId;
    if (!roster.some((player) => player.id === tactics.setPieces.freeKickTaker)) tactics.setPieces.freeKickTaker = tactics.captain.captainId;
    if (!roster.some((player) => player.id === tactics.setPieces.cornerTaker)) tactics.setPieces.cornerTaker = tactics.captain.captainId;
    return tactics;
  }
  function save() {
    const tactics = ensureTactics();
    tactics.updatedAt = game.state.date;
    const ok = game.save();
    dirty = !ok;
    updateSavedIndicator();
    return ok;
  }
  function currentLineupPlayer(slot) {
    const id = ensureTactics().lineup[slot];
    return squad().find((player) => player.id === id) || null;
  }
  function playerName(player) { return player ? String(player.name || 'Игрок') : 'Не назначен'; }
  function shortName(player) {
    if (!player) return '—';
    const parts = String(player.name || '').trim().split(/\s+/);
    return parts.length > 1 ? parts[parts.length - 1] : parts[0] || 'Игрок';
  }
  function roleInfo(value) {
    return roles.find((item) => item[0] === value) || [value || 'Central Midfielder', value || 'Центральный полузащитник', '—'];
  }
  function playerOptions(selected, includeEmpty) {
    let html = includeEmpty ? '<option value="">Не назначен</option>' : '';
    html += squad().map((player) => '<option value="' + esc(player.id) + '"' +
      (selected === player.id ? ' selected' : '') + '>' + esc(player.name) + ' · ' +
      esc(player.primaryPosition || player.group || '—') + ' · CA ' + Number(player.ca || 0) + '</option>').join('');
    return html;
  }
  function selectControl(path, label, value, options) {
    return '<label class="tft-control"><span>' + esc(label) + '</span><select data-tft-setting="' + esc(path) + '">' +
      options.map((option) => '<option value="' + esc(option[0]) + '"' + (value === option[0] ? ' selected' : '') + '>' + esc(option[1]) + '</option>').join('') +
      '</select></label>';
  }
  function textControl(path, label, value, placeholder) {
    return '<label class="tft-control"><span>' + esc(label) + '</span><input type="text" maxlength="160" data-tft-setting="' +
      esc(path) + '" value="' + esc(value || '') + '" placeholder="' + esc(placeholder || '') + '"></label>';
  }
  function renderTabs() {
    $('#tft-tabs', page).innerHTML = tabs.map((tab) =>
      '<button type="button" class="tft-tab' + (activeTab === tab[0] ? ' active' : '') +
      '" data-tft-tab="' + tab[0] + '" role="tab" aria-selected="' + (activeTab === tab[0]) + '">' +
      '<span>' + tab[2] + '</span>' + esc(tab[1]) + '</button>'
    ).join('');
  }

  function renderControls() {
    const t = ensureTactics();
    let html = '';
    if (activeTab === 'formation') {
      html = '<div class="tft-control-grid">' +
        selectControl('formation', 'Расстановка', t.formation, Object.keys(layouts).map((value) => [value, value])) +
        selectControl('mentality', 'Ментальность', t.mentality, [['defensive', 'Осторожная'], ['balanced', 'Баланс'], ['attacking', 'Атакующая']]) +
        selectControl('style', 'Философия', t.style, [['pos', 'Владение + контрпрессинг'], ['press', 'Высокий прессинг'], ['counter', 'Контратаки'], ['direct', 'Прямой футбол'], ['balanced', 'Сбалансированно']]) +
        '</div><p class="tft-control-note">Схема формирует стартовые позиции. Игроков можно менять в списке справа, а маркеры — перетаскивать по полю.</p>';
    } else if (activeTab === 'shape') {
      html = '<div class="tft-control-grid">' +
        selectControl('shape.width', 'Ширина атаки', t.shape.width, optionSets['shape.width']) +
        selectControl('shape.passing', 'Короткий / прямой пас', t.shape.passing, optionSets['shape.passing']) +
        selectControl('shape.tempo', 'Темп игры', t.shape.tempo, optionSets['shape.tempo']) +
        selectControl('shape.buildUp', 'Выход из обороны', t.shape.buildUp, optionSets['shape.buildUp']) +
        selectControl('shape.creativity', 'Свобода действий', t.shape.creativity, optionSets['shape.creativity']) +
        textControl('strength', 'Сильные стороны команды', t.strength, 'Скорость, техника, пас…') +
        textControl('weakness', 'Слабые стороны команды', t.weakness, 'Медленная защита, короткая скамейка…') +
        '</div><p class="tft-control-note">Настройки формы игры и профиля команды используются в тактическом отчёте.</p>';
    } else if (activeTab === 'defence') {
      html = '<div class="tft-control-grid">' +
        selectControl('defence.press', 'Интенсивность прессинга', t.defence.press, optionSets['defence.press']) +
        selectControl('defence.line', 'Линия обороны', t.defence.line, optionSets['defence.line']) +
        selectControl('defence.block', 'Высота блока', t.defence.block, optionSets['defence.block']) +
        selectControl('defence.tackling', 'Отборы', t.defence.tackling, optionSets['defence.tackling']) +
        selectControl('defence.trap', 'Направление прессинга', t.defence.trap, optionSets['defence.trap']) +
        '</div><p class="tft-control-note">Высокая линия требует скорости центральных защитников и слаженного давления на мяч.</p>';
    } else if (activeTab === 'attack') {
      html = '<div class="tft-control-grid">' +
        selectControl('attack.finalThird', 'Решения в финальной трети', t.attack.finalThird, optionSets['attack.finalThird']) +
        selectControl('attack.crosses', 'Тип передач с фланга', t.attack.crosses, optionSets['attack.crosses']) +
        selectControl('attack.dribbling', 'Обводка', t.attack.dribbling, optionSets['attack.dribbling']) +
        selectControl('attack.overlap', 'Подключения флангов', t.attack.overlap, optionSets['attack.overlap']) +
        selectControl('attack.counter', 'Контратаки', t.attack.counter, optionSets['attack.counter']) +
        '<label class="tft-check"><input type="checkbox" data-tft-setting="attack.passIntoSpace"' +
          (t.attack.passIntoSpace ? ' checked' : '') + '><span>Передачи в свободные зоны</span></label>' +
        '</div><p class="tft-control-note">Выбирай поведение атаки с учётом ролей крайних защитников и вингеров.</p>';
    } else if (activeTab === 'setpieces') {
      html = '<div class="tft-control-grid">' +
        selectControl('setPieces.cornerRoutine', 'Розыгрыш углового', t.setPieces.cornerRoutine, optionSets['setPieces.cornerRoutine']) +
        selectControl('setPieces.freeKickStyle', 'Розыгрыш штрафного', t.setPieces.freeKickStyle, optionSets['setPieces.freeKickStyle']) +
        '<label class="tft-control"><span>Исполнитель угловых</span><select data-tft-setting="setPieces.cornerTaker">' + playerOptions(t.setPieces.cornerTaker, true) + '</select></label>' +
        '<label class="tft-control"><span>Исполнитель штрафных</span><select data-tft-setting="setPieces.freeKickTaker">' + playerOptions(t.setPieces.freeKickTaker, true) + '</select></label>' +
        '<label class="tft-control"><span>Пенальтист</span><select data-tft-setting="setPieces.penaltyTaker">' + playerOptions(t.setPieces.penaltyTaker, true) + '</select></label>' +
        '</div><p class="tft-control-note">Исполнители выбираются из футболистов текущего клуба и сохраняются в карьере.</p>';
    } else if (activeTab === 'captain') {
      html = '<div class="tft-control-grid">' +
        '<label class="tft-control"><span>Капитан команды</span><select data-tft-setting="captain.captainId">' + playerOptions(t.captain.captainId, true) + '</select></label>' +
        '<label class="tft-control"><span>Вице-капитан</span><select data-tft-setting="captain.viceCaptainId">' + playerOptions(t.captain.viceCaptainId, true) + '</select></label>' +
        '</div><p class="tft-control-note">Капитан и вице-капитан должны быть разными игроками из состава клуба.</p>';
    }
    $('#tft-controls', page).innerHTML = html;
  }

  function renderPitch() {
    const t = ensureTactics();
    const target = $('#tft-markers', page);
    const layout = layouts[t.formation] || layouts['4-3-3'];
    target.innerHTML = layout.map((entry) => {
      const slot = entry[0];
      const coordinates = t.positions[slot] || { x: entry[1], y: entry[2] };
      const player = currentLineupPlayer(slot);
      const role = roleInfo(t.roles[slot]);
      return '<button type="button" class="tft-marker' + (selectedSlot === slot ? ' selected' : '') +
        '" data-tft-slot="' + esc(slot) + '" style="left:' + clamp(coordinates.x, 4, 96) +
        '%;top:' + clamp(coordinates.y, 5, 95) + '%" aria-label="' + esc(slot + ' · ' + playerName(player) + ' · ' + role[1]) + '">' +
        '<span class="tft-marker-role">' + esc(role[2]) + '</span><strong>' + esc(shortName(player)) +
        '</strong><small>' + esc(slot) + '</small></button>';
    }).join('');
    $('#tft-formation-label', page).textContent = t.formation;
    $('#tft-board-title', page).textContent = t.formation + ' · Тактическое поле';
  }

  function currentLineupPlayer(slot) {
    const id = ensureTactics().lineup[slot];
    return squad().find((player) => player.id === id) || null;
  }
  function playerName(player) { return player ? String(player.name || 'Игрок') : 'Не назначен'; }
  function shortName(player) {
    if (!player) return '—';
    const parts = String(player.name || '').trim().split(/\s+/);
    return parts.length > 1 ? parts[parts.length - 1] : parts[0] || 'Игрок';
  }
  function roleInfo(value) {
    return roles.find((item) => item[0] === value) || [value || 'Central Midfielder', value || 'Центральный полузащитник', '—'];
  }
  function renderSquad() {
    const t = ensureTactics();
    const roster = squad();
    const layout = layouts[t.formation] || layouts['4-3-3'];
    $('#tft-squad-list', page).innerHTML = layout.map((entry) => {
      const slot = entry[0];
      const player = currentLineupPlayer(slot);
      const role = roleInfo(t.roles[slot]);
      return '<div class="tft-squad-row' + (selectedSlot === slot ? ' selected' : '') + '" data-tft-row="' + esc(slot) + '">' +
        '<span class="tft-position-badge">' + esc(slot) + '</span><div class="tft-squad-player">' +
        '<select data-slot-player="' + esc(slot) + '" aria-label="Игрок на позиции ' + esc(slot) + '">' +
        playerOptions(t.lineup[slot], true) + '</select><small>' +
        esc(player ? (player.primaryPosition || player.group || '—') + ' · ' + Number(player.age || 0) + ' лет · CA ' + Number(player.ca || 0) : 'Игрок не назначен') +
        '</small></div><select class="tft-role-select" data-slot-role="' + esc(slot) + '" aria-label="Роль ' + esc(slot) + '">' +
        roles.map((item) => '<option value="' + esc(item[0]) + '"' + (item[0] === role[0] ? ' selected' : '') + '>' + esc(item[1]) + '</option>').join('') +
        '</select></div>';
    }).join('');
    const starters = new Set(Object.values(t.lineup));
    const bench = roster.filter((player) => !starters.has(player.id)).slice(0, 7);
    $('#tft-bench-list', page).innerHTML = '<div class="tft-bench-title">Резерв · ' + Math.max(0, roster.length - layout.length) + ' игроков</div>' +
      '<div class="tft-bench-items">' + (bench.length ? bench.map((player) =>
        '<span title="' + esc(player.name) + ' · CA ' + Number(player.ca || 0) + '">' +
        esc(player.name.split(/\s+/).slice(-1)[0]) + ' <b>' + esc(player.primaryPosition || player.group || '—') + '</b></span>'
      ).join('') : '<small>Нет свободных игроков</small>') + '</div>';
    $('#tft-squad-count', page).textContent = Object.values(t.lineup).filter(Boolean).length + ' / 11';
    $('#tft-roster-count', page).textContent = roster.length + ' в составе';
  }

  function playerOptions(selected, includeEmpty) {
    let html = includeEmpty ? '<option value="">Не назначен</option>' : '';
    html += squad().map((player) => '<option value="' + esc(player.id) + '"' +
      (selected === player.id ? ' selected' : '') + '>' + esc(player.name) + ' · ' +
      esc(player.primaryPosition || player.group || '—') + ' · CA ' + Number(player.ca || 0) + '</option>').join('');
    return html;
  }
  function selectControl(path, label, value, options) {
    return '<label class="tft-control"><span>' + esc(label) + '</span><select data-tft-setting="' + esc(path) + '">' +
      options.map((option) => '<option value="' + esc(option[0]) + '"' + (value === option[0] ? ' selected' : '') + '>' + esc(option[1]) + '</option>').join('') +
      '</select></label>';
  }
  function textControl(path, label, value, placeholder) {
    return '<label class="tft-control"><span>' + esc(label) + '</span><input type="text" maxlength="160" data-tft-setting="' +
      esc(path) + '" value="' + esc(value || '') + '" placeholder="' + esc(placeholder || '') + '"></label>';
  }
  function renderTabs() {
    $('#tft-tabs', page).innerHTML = tabs.map((tab) =>
      '<button type="button" class="tft-tab' + (activeTab === tab[0] ? ' active' : '') +
      '" data-tft-tab="' + tab[0] + '" role="tab" aria-selected="' + (activeTab === tab[0]) + '">' +
      '<span>' + tab[2] + '</span>' + esc(tab[1]) + '</button>'
    ).join('');
  }
  function renderControls() {
    const t = ensureTactics();
    let html = '';
    if (activeTab === 'formation') {
      html = '<div class="tft-control-grid">' +
        selectControl('formation', 'Расстановка', t.formation, Object.keys(layouts).map((value) => [value, value])) +
        selectControl('mentality', 'Ментальность', t.mentality, [['defensive', 'Осторожная'], ['balanced', 'Баланс'], ['attacking', 'Атакующая']]) +
        selectControl('style', 'Философия', t.style, [['pos', 'Владение + контрпрессинг'], ['press', 'Высокий прессинг'], ['counter', 'Контратаки'], ['direct', 'Прямой футбол'], ['balanced', 'Сбалансированно']]) +
        '</div><p class="tft-control-note">Схема формирует стартовые позиции. Игроков можно менять в списке справа, а маркеры — перетаскивать по полю.</p>';
    } else if (activeTab === 'shape') {
      html = '<div class="tft-control-grid">' +
        selectControl('shape.width', 'Ширина атаки', t.shape.width, [['narrow', 'Узко'], ['standard', 'Стандартно'], ['wide', 'Широко']]) +
        selectControl('shape.passing', 'Пас', t.shape.passing, [['short', 'Короткий'], ['mixed', 'Смешанный'], ['direct', 'Прямой']]) +
        selectControl('shape.tempo', 'Темп игры', t.shape.tempo, [['low', 'Низкий'], ['medium', 'Средний'], ['high', 'Высокий'], ['veryHigh', 'Очень высокий']]) +
        selectControl('shape.buildUp', 'Выход из обороны', t.shape.buildUp, [['patient', 'Терпеливый розыгрыш'], ['mixed', 'Смешанный'], ['quick', 'Быстрый выход']]) +
        selectControl('shape.creativity', 'Свобода действий', t.shape.creativity, [['disciplined', 'Строго по плану'], ['balanced', 'Сбалансированно'], ['expressive', 'Больше свободы']]) +
        textControl('strength', 'Сильные стороны команды', t.strength, 'Скорость, техника, пас…') +
        textControl('weakness', 'Слабые стороны команды', t.weakness, 'Медленная защита, короткая скамейка…') +
        '</div><p class="tft-control-note">Настройки формы игры и профиля команды используются в тактическом отчёте.</p>';
    } else if (activeTab === 'defence') {
      html = '<div class="tft-control-grid">' +
        selectControl('defence.press', 'Интенсивность прессинга', t.defence.press, [['low', 'Низкий'], ['medium', 'Средний'], ['high', 'Высокий'], ['veryHigh', 'Очень высокий']]) +
        selectControl('defence.line', 'Линия обороны', t.defence.line, [['deep', 'Низкая'], ['standard', 'Средняя'], ['high', 'Высокая']]) +
        selectControl('defence.block', 'Высота блока', t.defence.block, [['low', 'Низкий блок'], ['mid', 'Средний блок'], ['high', 'Высокий блок']]) +
        selectControl('defence.tackling', 'Отборы', t.defence.tackling, [['stay', 'Сдерживать'], ['normal', 'Обычные отборы'], ['aggressive', 'Жёстче вступать в отбор']]) +
        selectControl('defence.trap', 'Направление прессинга', t.defence.trap, [['outside', 'Направлять на фланг'], ['inside', 'Направлять в центр'], ['none', 'Без направления']]) +
        '</div><p class="tft-control-note">Высокая линия требует скорости центральных защитников и слаженного давления на мяч.</p>';
    } else if (activeTab === 'attack') {
      html = '<div class="tft-control-grid">' +
        selectControl('attack.finalThird', 'Решения в финальной трети', t.attack.finalThird, [['work', 'Разыгрывать до момента'], ['mixed', 'Смешанный подход'], ['early', 'Быстрее завершать атаки']]) +
        selectControl('attack.crosses', 'Тип передач с фланга', t.attack.crosses, [['low', 'Низкие подачи'], ['mixed', 'Смешанные подачи'], ['high', 'Навесы'], ['cutback', 'Прострелы назад']]) +
        selectControl('attack.dribbling', 'Обводка', t.attack.dribbling, [['less', 'Реже обыгрывать'], ['balanced', 'По ситуации'], ['more', 'Чаще идти в обводку']]) +
        selectControl('attack.overlap', 'Подключения флангов', t.attack.overlap, [['both', 'Оба фланга'], ['left', 'Левый фланг'], ['right', 'Правый фланг'], ['none', 'Без специальных подключений']]) +
        selectControl('attack.counter', 'Контратаки', t.attack.counter, [['on', 'Контратаковать'], ['balanced', 'По ситуации'], ['off', 'Не ускорять переход']]) +
        '<label class="tft-check"><input type="checkbox" data-tft-setting="attack.passIntoSpace"' +
          (t.attack.passIntoSpace ? ' checked' : '') + '><span>Передачи в свободные зоны</span></label>' +
        '</div><p class="tft-control-note">Выбирай поведение атаки с учётом ролей крайних защитников и вингеров.</p>';
    } else if (activeTab === 'setpieces') {
      html = '<div class="tft-control-grid">' +
        selectControl('setPieces.cornerRoutine', 'Розыгрыш углового', t.setPieces.cornerRoutine, [['near', 'Ближняя штанга'], ['far', 'Дальняя штанга'], ['penalty', 'На точку пенальти'], ['short', 'Короткий розыгрыш']]) +
        selectControl('setPieces.freeKickStyle', 'Розыгрыш штрафного', t.setPieces.freeKickStyle, [['direct', 'Прямой удар'], ['cross', 'Подача в штрафную'], ['short', 'Короткий розыгрыш']]) +
        '<label class="tft-control"><span>Исполнитель угловых</span><select data-tft-setting="setPieces.cornerTaker">' + playerOptions(t.setPieces.cornerTaker, true) + '</select></label>' +
        '<label class="tft-control"><span>Исполнитель штрафных</span><select data-tft-setting="setPieces.freeKickTaker">' + playerOptions(t.setPieces.freeKickTaker, true) + '</select></label>' +
        '<label class="tft-control"><span>Пенальтист</span><select data-tft-setting="setPieces.penaltyTaker">' + playerOptions(t.setPieces.penaltyTaker, true) + '</select></label>' +
        '</div><p class="tft-control-note">Исполнители выбираются из футболистов текущего клуба и сохраняются в карьере.</p>';
    } else if (activeTab === 'captain') {
      html = '<div class="tft-control-grid">' +
        '<label class="tft-control"><span>Капитан команды</span><select data-tft-setting="captain.captainId">' + playerOptions(t.captain.captainId, true) + '</select></label>' +
        '<label class="tft-control"><span>Вице-капитан</span><select data-tft-setting="captain.viceCaptainId">' + playerOptions(t.captain.viceCaptainId, true) + '</select></label>' +
        '</div><p class="tft-control-note">Капитан и вице-капитан должны быть разными игроками из состава клуба.</p>';
    }
    $('#tft-controls', page).innerHTML = html;
  }

  function renderSquad() {
    const t = ensureTactics();
    const roster = squad();
    const layout = layouts[t.formation] || layouts['4-3-3'];
    $('#tft-squad-list', page).innerHTML = layout.map((entry) => {
      const slot = entry[0];
      const player = currentLineupPlayer(slot);
      const role = roleInfo(t.roles[slot]);
      return '<div class="tft-squad-row' + (selectedSlot === slot ? ' selected' : '') + '" data-tft-row="' + esc(slot) + '">' +
        '<span class="tft-position-badge">' + esc(slot) + '</span><div class="tft-squad-player">' +
        '<select data-slot-player="' + esc(slot) + '" aria-label="Игрок на позиции ' + esc(slot) + '">' +
        playerOptions(t.lineup[slot], true) + '</select><small>' +
        esc(player ? (player.primaryPosition || player.group || '—') + ' · ' + Number(player.age || 0) + ' лет · CA ' + Number(player.ca || 0) : 'Игрок не назначен') +
        '</small></div><select class="tft-role-select" data-slot-role="' + esc(slot) + '" aria-label="Роль ' + esc(slot) + '">' +
        roles.map((item) => '<option value="' + esc(item[0]) + '"' + (item[0] === role[0] ? ' selected' : '') + '>' + esc(item[1]) + '</option>').join('') +
        '</select></div>';
    }).join('');
    const starters = new Set(Object.values(t.lineup));
    const bench = roster.filter((player) => !starters.has(player.id)).slice(0, 7);
    $('#tft-bench-list', page).innerHTML = '<div class="tft-bench-title">Резерв · ' + Math.max(0, roster.length - layout.length) + ' игроков</div>' +
      '<div class="tft-bench-items">' + (bench.length ? bench.map((player) =>
        '<span title="' + esc(player.name) + ' · CA ' + Number(player.ca || 0) + '">' +
        esc(player.name.split(/\s+/).slice(-1)[0]) + ' <b>' + esc(player.primaryPosition || player.group || '—') + '</b></span>'
      ).join('') : '<small>Нет свободных игроков</small>') + '</div>';
    $('#tft-squad-count', page).textContent = Object.values(t.lineup).filter(Boolean).length + ' / 11';
    $('#tft-roster-count', page).textContent = roster.length + ' в составе';
  }

  function updateSavedIndicator() {
    const indicator = $('#tft-save-state', page);
    if (indicator) {
      indicator.textContent = dirty ? 'Есть несохранённые изменения' : 'Сохранено в карьере';
      indicator.classList.toggle('unsaved', dirty);
    }
  }
  function showToast(message) {
    let toast = $('#tft-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'tft-toast';
      toast.className = 'tft-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove('visible'), 2300);
  }
  function renderSaved() {
    const t = ensureTactics();
    const target = $('#tft-saved-list', page);
    if (!t.savedTactics.length) {
      target.innerHTML = '<div class="tft-empty">Сохранённых тактик пока нет. Сохрани текущий план кнопкой внизу.</div>';
      return;
    }
    target.innerHTML = t.savedTactics.map((item, index) =>
      '<div class="tft-saved-row"><div><strong>' + esc(item.name) + '</strong><small>' +
      esc(item.formation) + ' · ' + esc(dayLabel(item.date)) + '</small></div><div class="tft-saved-actions">' +
      '<button type="button" data-tft-load="' + index + '">Открыть</button>' +
      '<button type="button" class="subtle" data-tft-delete="' + index + '">Удалить</button></div></div>'
    ).join('');
  }
  function render() {
    const t = ensureTactics();
    const currentClub = club();
    $('#tft-club-name', page).textContent = currentClub ? currentClub.name : 'Клуб не выбран';
    $('#tft-club-meta', page).textContent = (currentClub ? currentClub.league : 'Чемпионат') +
      ' · ' + dayLabel(game.state.date) + ' · Сезон менеджера';
    $('#tft-club-crest', page).textContent = currentClub
      ? String(currentClub.shortName || currentClub.name).replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 3).toUpperCase()
      : 'TF';
    $('#tft-formation-label', page).textContent = t.formation;
    renderTabs();
    renderControls();
    renderPitch();
    renderSquad();
    renderSaved();
    updateSavedIndicator();
  }

  function setPath(object, path, value) {
    const parts = path.split('.');
    let target = object;
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (!target[parts[i]] || typeof target[parts[i]] !== 'object') target[parts[i]] = {};
      target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = value;
  }
  function save() {
    const tactics = ensureTactics();
    tactics.updatedAt = game.state.date;
    const ok = game.save();
    dirty = !ok;
    updateSavedIndicator();
    return ok;
  }
  function changeFormation(value) {
    const t = ensureTactics();
    if (!layouts[value] || t.formation === value) return;
    t.formation = value;
    t.positions = {};
    t.roles = {};
    autoAssign(t, squad());
    selectedSlot = null;
    lastReport = null;
    dirty = true;
    save();
    render();
  }
  function onSettingChange(target) {
    const t = ensureTactics();
    const path = target.getAttribute('data-tft-setting');
    if (!path) return;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    if (path === 'formation') { changeFormation(value); return; }
    if (path === 'captain.viceCaptainId' && value && value === t.captain.captainId) {
      showToast('Капитан и вице-капитан должны быть разными.');
      render();
      return;
    }
    if (path === 'captain.captainId' && value && value === t.captain.viceCaptainId) {
      showToast('Этот игрок уже выбран вице-капитаном.');
      render();
      return;
    }
    setPath(t, path, value);
    dirty = true;
    lastReport = null;
    save();
    renderControls();
    renderPitch();
    renderSquad();
  }
  function onPlayerChange(target) {
    const t = ensureTactics();
    const slot = target.getAttribute('data-slot-player');
    if (slot) {
      const id = target.value;
      if (id && Object.keys(t.lineup).some((key) => key !== slot && t.lineup[key] === id)) {
        showToast('Один футболист не может занимать две позиции в стартовом составе.');
        renderSquad();
        return;
      }
      t.lineup[slot] = id;
      if (!t.roles[slot]) t.roles[slot] = defaultRoles[slot] || 'Central Midfielder';
      selectedSlot = slot;
      dirty = true;
      save();
      renderPitch();
      renderSquad();
      return;
    }
    const roleSlot = target.getAttribute('data-slot-role');
    if (roleSlot) {
      t.roles[roleSlot] = target.value;
      selectedSlot = roleSlot;
      dirty = true;
      lastReport = null;
      save();
      renderPitch();
      renderSquad();
    }
  }
  function resetPositions() {
    const t = ensureTactics();
    t.positions = {};
    selectedSlot = null;
    dirty = true;
    save();
    renderPitch();
    showToast('Позиции игроков возвращены к схеме ' + t.formation + '.');
  }

  function reportTactic() {
    const t = ensureTactics();
    const layout = layouts[t.formation] || layouts['4-3-3'];
    const roleValues = layout.map((entry) => String(t.roles[entry[0]] || '').toLowerCase());
    const has = (words) => roleValues.some((role) => words.some((word) => role.includes(word)));
    const count = (words) => roleValues.filter((role) => words.some((word) => role.includes(word))).length;
    const attacking = count(['inside forward', 'advanced forward', 'shadow striker', 'attacking midfielder', 'winger (attack)']);
    const creators = count(['advanced playmaker', 'deep-lying playmaker', 'wide playmaker']);
    const runners = count(['box-to-box', 'mezzala', 'wing-back (attack)']);
    const protectors = count(['anchor', 'half back', 'defensive midfielder (defend)', 'central defender', 'stopper']);
    const notes = [];
    const fixes = [];
    let score = 70;
    if (t.formation === '4-3-3' && has(['anchor', 'defensive midfielder', 'half back'])) {
      score += 5; notes.push('Опорная зона имеет профильную защитную роль.');
    } else if (t.formation === '4-3-3') {
      score -= 7; notes.push('Неочевидно, кто закрывает пространство перед центральными защитниками.');
      fixes.push('Рассмотри опорника с защитной задачей.');
    }
    if (t.formation === '4-2-3-1' && count(['deep-lying playmaker', 'anchor', 'defensive midfielder']) >= 2) {
      score += 5; notes.push('Двойная опорная зона выглядит достаточно защищённой.');
    }
    if (attacking >= 5) { score -= 8; notes.push('Много атакующих ролей одновременно.'); fixes.push('Сделай одну роль более сбалансированной.'); }
    if (creators >= 3) { score -= 5; notes.push('Несколько плеймейкеров могут занимать похожие зоны.'); fixes.push('Разведи функции созидателей по линиям.'); }
    if (runners >= 3) { score -= 4; notes.push('Много активных забеганий.'); fixes.push('Оставь 2–3 игроков в страховочной структуре.'); }
    if (protectors >= 4) { score += 3; notes.push('В тактике есть несколько ролей для страховки и защиты.'); }
    if (has(['wing-back (attack)']) && has(['inside forward'])) {
      score += 2; notes.push('Атакующий латераль и инсайд могут создавать динамику фланга.');
      fixes.push('Проверь, кто прикрывает канал за латералем при потере.');
    }
    if (t.defence.line === 'high' && /медлен|низк.*скорост/.test(String(t.weakness).toLowerCase())) {
      score -= 12; notes.push('Высокая линия рискованна при медленных защитниках.');
      fixes.push('Опусти линию обороны до средней.');
    }
    if (t.defence.press === 'veryHigh' && /мало|коротк.*состав|глубин/.test(String(t.weakness).toLowerCase())) {
      score -= 8; notes.push('Очень интенсивный прессинг может перегружать короткую скамейку.');
      fixes.push('Снизь интенсивность прессинга.');
    }
    const coords = layout.map((entry) => t.positions[entry[0]] || { x: entry[1], y: entry[2] });
    const front = coords.filter((point) => point.y <= 32).length;
    const middle = coords.filter((point) => point.y > 32 && point.y < 65).length;
    const left = coords.filter((point) => point.x < 30).length;
    const right = coords.filter((point) => point.x > 70).length;
    if (front >= 4) { score -= 2; notes.push('Передняя зона перегружена (' + front + ' игроков).'); fixes.push('Проверь расстояния между линиями.'); }
    if (middle <= 2) { score -= 5; notes.push('Мало игроков в средней зоне.'); fixes.push('Верни одного игрока ближе к центральной зоне.'); }
    if (Math.abs(left - right) >= 4) { score -= 3; notes.push('Расстановка заметно смещена на один фланг.'); fixes.push('Проверь баланс противоположного фланга.'); }
    if (!notes.length) notes.push('Явных структурных рисков по базовым правилам не найдено.');
    if (!fixes.length) fixes.push('Проверь тактику в нескольких матчах и сравни потери, удары и допущенные атаки.');
    score = clamp(score, 35, 95);
    lastReport = { score, notes, fixes };
    $('#tft-report', page).innerHTML =
      '<section class="tft-report-card"><div class="tft-report-head"><div><span>TACTIC CHECK</span><h3>Тактический отчёт</h3></div>' +
      '<strong>' + score + '<small>/100</small></strong></div><div class="tft-score-track"><i style="width:' + score + '%"></i></div>' +
      '<div class="tft-report-columns"><div><b>Что работает / требует внимания</b><ul>' +
      notes.map((item) => '<li>' + esc(item) + '</li>').join('') + '</ul></div><div><b>Что попробовать</b><ul>' +
      fixes.map((item) => '<li>' + esc(item) + '</li>').join('') + '</ul></div></div>' +
      '<p>Эвристическая оценка схемы и ролей. Это не результат матчевой симуляции и не анализ скрытых игровых данных.</p>' +
      '<button type="button" data-tft-action="fix">Применить осторожные рекомендации</button></section>';
    $('#tft-report', page).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function applySuggestedFixes() {
    const t = ensureTactics();
    const changes = [];
    if (t.defence.line === 'high' && /медлен|низк.*скорост/.test(String(t.weakness).toLowerCase())) {
      t.defence.line = 'standard'; changes.push('Линия обороны → средняя');
    }
    if (t.defence.press === 'veryHigh' && /мало|коротк.*состав|глубин/.test(String(t.weakness).toLowerCase())) {
      t.defence.press = 'high'; changes.push('Прессинг → высокий');
    }
    const attacking = Object.keys(t.roles).filter((key) => /Attack/i.test(t.roles[key] || ''));
    if (attacking.length >= 4) {
      const candidate = ['LB', 'RB', 'LWB', 'RWB', 'LCM', 'RCM', 'LM', 'RM'].find((key) => t.roles[key] && /Attack/i.test(t.roles[key]));
      if (candidate) { t.roles[candidate] = t.roles[candidate].replace('(Attack)', '(Support)'); changes.push(candidate + ' → задача поддержки'); }
    }
    dirty = true;
    save();
    render();
    showToast(changes.length ? 'Применено: ' + changes.join('; ') : 'Автоматические изменения не требуются.');
    if (lastReport) reportTactic();
  }
  function saveTactic() {
    const t = ensureTactics();
    const snapshot = clone(t);
    delete snapshot.savedTactics;
    t.savedTactics.unshift({ name: t.formation + ' · ' + dayLabel(game.state.date), formation: t.formation, date: game.state.date, data: snapshot });
    t.savedTactics = t.savedTactics.slice(0, 30);
    dirty = true;
    save();
    renderSaved();
    showToast('Тактика сохранена в текущей карьере.');
  }
  function loadSaved(index) {
    const t = ensureTactics();
    const item = t.savedTactics[Number(index)];
    if (!item || !item.data || !layouts[item.data.formation]) return;
    const saved = clone(item.data);
    const archive = t.savedTactics;
    Object.keys(saved).forEach((key) => { t[key] = saved[key]; });
    t.savedTactics = archive;
    selectedSlot = null;
    dirty = true;
    save();
    render();
    showToast('Сохранённая тактика загружена.');
  }
  function deleteSaved(index) {
    const t = ensureTactics();
    t.savedTactics.splice(Number(index), 1);
    save();
    renderSaved();
  }
  function matchFormation(value) {
    return value === '4-4-2' || value === '4-2-3-1' ? value : '4-3-3';
  }
  function applyTactics() {
    const t = ensureTactics();
    if (!Object.values(t.lineup).filter(Boolean).length) { showToast('Сначала назначь игроков в стартовый состав.'); return; }
    save();
    window.dispatchEvent(new CustomEvent('tf:tactics-applied', { detail: {
      formation: matchFormation(t.formation), tacticalFormation: t.formation, mentality: t.mentality,
      roles: clone(t.roles), lineup: clone(t.lineup),
      instructions: clone({ shape: t.shape, defence: t.defence, attack: t.attack })
    } }));
    showToast('Тактика сохранена и передана в настройки 2D-матча.');
  }
  function syncFromMatch(formation, mentality) {
    const t = ensureTactics();
    if (layouts[formation] && t.formation !== formation) {
      t.formation = formation; t.positions = {}; t.roles = {}; autoAssign(t, squad());
    }
    if (mentality) t.mentality = mentality;
    dirty = true;
    save();
    if (page && page.classList.contains('active')) render();
  }

  function renderTabs() {
    $('#tft-tabs', page).innerHTML = tabs.map((tab) =>
      '<button type="button" class="tft-tab' + (activeTab === tab[0] ? ' active' : '') +
      '" data-tft-tab="' + tab[0] + '" role="tab" aria-selected="' + (activeTab === tab[0]) + '">' +
      '<span>' + tab[2] + '</span>' + esc(tab[1]) + '</button>'
    ).join('');
  }
  function renderPitch() {
    const t = ensureTactics();
    const layout = layouts[t.formation] || layouts['4-3-3'];
    $('#tft-markers', page).innerHTML = layout.map((entry) => {
      const slot = entry[0];
      const coordinates = t.positions[slot] || { x: entry[1], y: entry[2] };
      const player = currentLineupPlayer(slot);
      const role = roleInfo(t.roles[slot]);
      return '<button type="button" class="tft-marker' + (selectedSlot === slot ? ' selected' : '') +
        '" data-tft-slot="' + esc(slot) + '" style="left:' + clamp(coordinates.x, 4, 96) +
        '%;top:' + clamp(coordinates.y, 5, 95) + '%" aria-label="' + esc(slot + ' · ' + playerName(player) + ' · ' + role[1]) + '">' +
        '<span class="tft-marker-role">' + esc(role[2]) + '</span><strong>' + esc(shortName(player)) +
        '</strong><small>' + esc(slot) + '</small></button>';
    }).join('');
    $('#tft-formation-label', page).textContent = t.formation;
    $('#tft-board-title', page).textContent = t.formation + ' · Тактическое поле';
  }
  function updateSavedIndicator() {
    const indicator = $('#tft-save-state', page);
    if (indicator) {
      indicator.textContent = dirty ? 'Есть несохранённые изменения' : 'Сохранено в карьере';
      indicator.classList.toggle('unsaved', dirty);
    }
  }
  function showToast(message) {
    let toast = $('#tft-toast');
    if (!toast) {
      toast = document.createElement('div'); toast.id = 'tft-toast'; toast.className = 'tft-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = message; toast.classList.add('visible');
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove('visible'), 2300);
  }
  function renderSaved() {
    const t = ensureTactics();
    const target = $('#tft-saved-list', page);
    if (!t.savedTactics.length) {
      target.innerHTML = '<div class="tft-empty">Сохранённых тактик пока нет. Сохрани текущий план кнопкой внизу.</div>';
      return;
    }
    target.innerHTML = t.savedTactics.map((item, index) =>
      '<div class="tft-saved-row"><div><strong>' + esc(item.name) + '</strong><small>' +
      esc(item.formation) + ' · ' + esc(dayLabel(item.date)) + '</small></div><div class="tft-saved-actions">' +
      '<button type="button" data-tft-load="' + index + '">Открыть</button>' +
      '<button type="button" class="subtle" data-tft-delete="' + index + '">Удалить</button></div></div>'
    ).join('');
  }
  function render() {
    const t = ensureTactics();
    const currentClub = club();
    $('#tft-club-name', page).textContent = currentClub ? currentClub.name : 'Клуб не выбран';
    $('#tft-club-meta', page).textContent = (currentClub ? currentClub.league : 'Чемпионат') + ' · ' +
      dayLabel(game.state.date) + ' · Сезон менеджера';
    $('#tft-club-crest', page).textContent = currentClub
      ? String(currentClub.shortName || currentClub.name).replace(/[^A-Za-zА-Яа-я0-9]/g, '').slice(0, 3).toUpperCase() : 'TF';
    $('#tft-formation-label', page).textContent = t.formation;
    renderTabs(); renderControls(); renderPitch(); renderSquad(); renderSaved(); updateSavedIndicator();
  }
  function setPath(object, path, value) {
    const parts = path.split('.');
    let target = object;
    for (let i = 0; i < parts.length - 1; i += 1) {
      if (!target[parts[i]] || typeof target[parts[i]] !== 'object') target[parts[i]] = {};
      target = target[parts[i]];
    }
    target[parts[parts.length - 1]] = value;
  }
  function save() {
    const tactics = ensureTactics();
    tactics.updatedAt = game.state.date;
    const ok = game.save();
    dirty = !ok;
    updateSavedIndicator();
    return ok;
  }
  function changeFormation(value) {
    const t = ensureTactics();
    if (!layouts[value] || t.formation === value) return;
    t.formation = value; t.positions = {}; t.roles = {};
    autoAssign(t, squad()); selectedSlot = null; lastReport = null; dirty = true;
    save(); render();
  }
  function onSettingChange(target) {
    const t = ensureTactics();
    const path = target.getAttribute('data-tft-setting');
    if (!path) return;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    if (path === 'formation') { changeFormation(value); return; }
    if ((path === 'captain.viceCaptainId' && value && value === t.captain.captainId) ||
        (path === 'captain.captainId' && value && value === t.captain.viceCaptainId)) {
      showToast('Капитан и вице-капитан должны быть разными.');
      render(); return;
    }
    setPath(t, path, value); dirty = true; lastReport = null; save();
    renderControls(); renderPitch(); renderSquad();
  }
  function onPlayerChange(target) {
    const t = ensureTactics();
    const slot = target.getAttribute('data-slot-player');
    if (slot) {
      const id = target.value;
      if (id && Object.keys(t.lineup).some((key) => key !== slot && t.lineup[key] === id)) {
        showToast('Один футболист не может занимать две позиции в стартовом составе.');
        renderSquad(); return;
      }
      t.lineup[slot] = id;
      if (!t.roles[slot]) t.roles[slot] = defaultRoles[slot] || 'Central Midfielder';
      selectedSlot = slot; dirty = true; save(); renderPitch(); renderSquad(); return;
    }
    const roleSlot = target.getAttribute('data-slot-role');
    if (roleSlot) {
      t.roles[roleSlot] = target.value; selectedSlot = roleSlot; dirty = true; lastReport = null;
      save(); renderPitch(); renderSquad();
    }
  }
  function resetPositions() {
    const t = ensureTactics();
    t.positions = {}; selectedSlot = null; dirty = true; save(); renderPitch();
    showToast('Позиции игроков возвращены к схеме ' + t.formation + '.');
  }
  function reportTactic() {
    const t = ensureTactics();
    const layout = layouts[t.formation] || layouts['4-3-3'];
    const roleValues = layout.map((entry) => String(t.roles[entry[0]] || '').toLowerCase());
    const has = (words) => roleValues.some((role) => words.some((word) => role.includes(word)));
    const count = (words) => roleValues.filter((role) => words.some((word) => role.includes(word))).length;
    const attacking = count(['inside forward', 'advanced forward', 'shadow striker', 'attacking midfielder', 'winger (attack)']);
    const creators = count(['advanced playmaker', 'deep-lying playmaker', 'wide playmaker']);
    const runners = count(['box-to-box', 'mezzala', 'wing-back (attack)']);
    const protectors = count(['anchor', 'half back', 'defensive midfielder (defend)', 'central defender', 'stopper']);
    const notes = []; const fixes = []; let score = 70;
    if (t.formation === '4-3-3' && has(['anchor', 'defensive midfielder', 'half back'])) { score += 5; notes.push('Опорная зона имеет профильную защитную роль.'); }
    else if (t.formation === '4-3-3') { score -= 7; notes.push('Неочевидно, кто закрывает пространство перед центральными защитниками.'); fixes.push('Рассмотри опорника с защитной задачей.'); }
    if (t.formation === '4-2-3-1' && count(['deep-lying playmaker', 'anchor', 'defensive midfielder']) >= 2) { score += 5; notes.push('Двойная опорная зона выглядит достаточно защищённой.'); }
    if (attacking >= 5) { score -= 8; notes.push('Много атакующих ролей одновременно.'); fixes.push('Сделай одну роль более сбалансированной.'); }
    if (creators >= 3) { score -= 5; notes.push('Несколько плеймейкеров могут занимать похожие зоны.'); fixes.push('Разведи функции созидателей по линиям.'); }
    if (runners >= 3) { score -= 4; notes.push('Много активных забеганий.'); fixes.push('Оставь 2–3 игроков в страховочной структуре.'); }
    if (protectors >= 4) { score += 3; notes.push('В тактике есть несколько ролей для страховки и защиты.'); }
    if (has(['wing-back (attack)']) && has(['inside forward'])) { score += 2; notes.push('Атакующий латераль и инсайд могут создавать динамику фланга.'); fixes.push('Проверь, кто прикрывает канал за латералем при потере.'); }
    if (t.defence.line === 'high' && /медлен|низк.*скорост/.test(String(t.weakness).toLowerCase())) { score -= 12; notes.push('Высокая линия рискованна при медленных защитниках.'); fixes.push('Опусти линию обороны до средней.'); }
    if (t.defence.press === 'veryHigh' && /мало|коротк.*состав|глубин/.test(String(t.weakness).toLowerCase())) { score -= 8; notes.push('Очень интенсивный прессинг может перегружать короткую скамейку.'); fixes.push('Снизь интенсивность прессинга.'); }
    const coords = layout.map((entry) => t.positions[entry[0]] || { x: entry[1], y: entry[2] });
    const front = coords.filter((point) => point.y <= 32).length;
    const middle = coords.filter((point) => point.y > 32 && point.y < 65).length;
    const left = coords.filter((point) => point.x < 30).length;
    const right = coords.filter((point) => point.x > 70).length;
    if (front >= 4) { score -= 2; notes.push('Передняя зона перегружена (' + front + ' игроков).'); fixes.push('Проверь расстояния между линиями.'); }
    if (middle <= 2) { score -= 5; notes.push('Мало игроков в средней зоне.'); fixes.push('Верни одного игрока ближе к центральной зоне.'); }
    if (Math.abs(left - right) >= 4) { score -= 3; notes.push('Расстановка заметно смещена на один фланг.'); fixes.push('Проверь баланс противоположного фланга.'); }
    if (!notes.length) notes.push('Явных структурных рисков по базовым правилам не найдено.');
    if (!fixes.length) fixes.push('Проверь тактику в нескольких матчах и сравни потери, удары и допущенные атаки.');
    score = clamp(score, 35, 95); lastReport = { score, notes, fixes };
    $('#tft-report', page).innerHTML =
      '<section class="tft-report-card"><div class="tft-report-head"><div><span>TACTIC CHECK</span><h3>Тактический отчёт</h3></div>' +
      '<strong>' + score + '<small>/100</small></strong></div><div class="tft-score-track"><i style="width:' + score + '%"></i></div>' +
      '<div class="tft-report-columns"><div><b>Что работает / требует внимания</b><ul>' +
      notes.map((item) => '<li>' + esc(item) + '</li>').join('') + '</ul></div><div><b>Что попробовать</b><ul>' +
      fixes.map((item) => '<li>' + esc(item) + '</li>').join('') + '</ul></div></div>' +
      '<p>Эвристическая оценка схемы и ролей. Это не результат матчевой симуляции и не анализ скрытых игровых данных.</p>' +
      '<button type="button" data-tft-action="fix">Применить осторожные рекомендации</button></section>';
    $('#tft-report', page).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
  function applySuggestedFixes() {
    const t = ensureTactics(); const changes = [];
    if (t.defence.line === 'high' && /медлен|низк.*скорост/.test(String(t.weakness).toLowerCase())) { t.defence.line = 'standard'; changes.push('Линия обороны → средняя'); }
    if (t.defence.press === 'veryHigh' && /мало|коротк.*состав|глубин/.test(String(t.weakness).toLowerCase())) { t.defence.press = 'high'; changes.push('Прессинг → высокий'); }
    const attacking = Object.keys(t.roles).filter((key) => /Attack/i.test(t.roles[key] || ''));
    if (attacking.length >= 4) {
      const candidate = ['LB', 'RB', 'LWB', 'RWB', 'LCM', 'RCM', 'LM', 'RM'].find((key) => t.roles[key] && /Attack/i.test(t.roles[key]));
      if (candidate) { t.roles[candidate] = t.roles[candidate].replace('(Attack)', '(Support)'); changes.push(candidate + ' → задача поддержки'); }
    }
    dirty = true; save(); render();
    showToast(changes.length ? 'Применено: ' + changes.join('; ') : 'Автоматические изменения не требуются.');
    if (lastReport) reportTactic();
  }
  function saveTactic() {
    const t = ensureTactics(); const snapshot = clone(t); delete snapshot.savedTactics;
    t.savedTactics.unshift({ name: t.formation + ' · ' + dayLabel(game.state.date), formation: t.formation, date: game.state.date, data: snapshot });
    t.savedTactics = t.savedTactics.slice(0, 30); dirty = true; save(); renderSaved();
    showToast('Тактика сохранена в текущей карьере.');
  }
  function loadSaved(index) {
    const t = ensureTactics(); const item = t.savedTactics[Number(index)];
    if (!item || !item.data || !layouts[item.data.formation]) return;
    const saved = clone(item.data); const archive = t.savedTactics;
    Object.keys(saved).forEach((key) => { t[key] = saved[key]; });
    t.savedTactics = archive; selectedSlot = null; dirty = true; save(); render();
    showToast('Сохранённая тактика загружена.');
  }
  function deleteSaved(index) {
    const t = ensureTactics(); t.savedTactics.splice(Number(index), 1); save(); renderSaved();
  }
  function matchFormation(value) { return value === '4-4-2' || value === '4-2-3-1' ? value : '4-3-3'; }
  function applyTactics() {
    const t = ensureTactics();
    if (!Object.values(t.lineup).filter(Boolean).length) { showToast('Сначала назначь игроков в стартовый состав.'); return; }
    save();
    window.dispatchEvent(new CustomEvent('tf:tactics-applied', { detail: {
      formation: matchFormation(t.formation), tacticalFormation: t.formation, mentality: t.mentality,
      roles: clone(t.roles), lineup: clone(t.lineup),
      instructions: clone({ shape: t.shape, defence: t.defence, attack: t.attack })
    } }));
    showToast('Тактика сохранена и передана в настройки 2D-матча.');
  }
  function syncFromMatch(formation, mentality) {
    const t = ensureTactics();
    if (layouts[formation] && t.formation !== formation) { t.formation = formation; t.positions = {}; t.roles = {}; autoAssign(t, squad()); }
    if (mentality) t.mentality = mentality;
    dirty = true; save();
    if (page && page.classList.contains('active')) render();
  }
  function activateRail() {
    document.querySelectorAll('#tf-fm-rail .tf-fm-rail-btn').forEach((button) =>
      button.classList.toggle('active', button.id === 'tfNavTactics'));
  }
  function close() {
    if (page) page.classList.remove('active');
    document.body.classList.remove('tf-tactics-open');
    const button = $('#tfNavTactics');
    if (button) button.classList.remove('active');
  }
  function open() {
    ensureTactics();
    document.querySelectorAll('.page').forEach((item) => item.classList.toggle('active', item === page));
    document.querySelectorAll('.nav button').forEach((button) => button.classList.remove('active'));
    if ($('#tf-career-match-modal')) $('#tf-career-match-modal').classList.remove('open');
    document.body.classList.add('tf-tactics-open');
    activateRail(); render();
    window.dispatchEvent(new CustomEvent('tf:tactics-open'));
  }
  function createPage() {
    const main = document.querySelector('.layout main');
    if (!main) throw new Error('Main career content container was not found.');
    page = $('#page-tactics');
    if (!page) {
      page = document.createElement('section'); page.id = 'page-tactics'; page.className = 'page';
      main.appendChild(page);
    }
    page.innerHTML =
      '<div class="tft-topbar"><div class="tft-club-identity"><div class="tft-crest" id="tft-club-crest">TF</div>' +
      '<div><div class="tft-brandline">TACTICFORGE FM <span>· TACTICAL CENTRE</span></div><h1>Тактика команды</h1>' +
      '<p id="tft-club-meta">Текущий клуб · Дата карьеры</p></div></div>' +
      '<div class="tft-top-status"><strong id="tft-club-name">Мой клуб</strong><span id="tft-formation-label">4-3-3</span>' +
      '<small id="tft-save-state">Сохранено в карьере</small></div></div>' +
      '<div class="tft-tabs" id="tft-tabs" role="tablist" aria-label="Разделы тактики"></div>' +
      '<div class="tft-layout"><section class="tft-board-card"><div class="tft-board-head"><div><span>TACTICAL BOARD</span>' +
      '<h2 id="tft-board-title">4-3-3 · Тактическое поле</h2></div><div class="tft-team-count"><b id="tft-squad-count">11 / 11</b>' +
      '<small id="tft-roster-count">Состав</small></div></div>' +
      '<div class="tft-pitch"><div class="tft-pitch-lines"><div class="tft-halfway"></div><div class="tft-centre-circle"></div>' +
      '<div class="tft-box top"></div><div class="tft-box bottom"></div><div class="tft-six top"></div><div class="tft-six bottom"></div>' +
      '<div class="tft-spot top"></div><div class="tft-spot bottom"></div></div><div id="tft-markers"></div></div>' +
      '<div class="tft-pitch-foot"><span>Перетаскивай игроков по полю · выбери роль в списке состава</span>' +
      '<button type="button" data-tft-action="reset-positions">Сброс позиций</button></div>' +
      '<div id="tft-controls" class="tft-controls"></div></section>' +
      '<aside class="tft-squad-card"><div class="tft-squad-header"><div><span>SQUAD MANAGEMENT</span><h2>Стартовый состав</h2></div>' +
      '<b>ТЕКУЩАЯ РОЛЬ</b></div><div class="tft-squad-legend"><span>Позиция</span><span>Игрок / основная позиция</span><span>Роль</span></div>' +
      '<div id="tft-squad-list" class="tft-squad-list"></div><div id="tft-bench-list" class="tft-bench-list"></div></aside></div>' +
      '<div id="tft-saved-panel" class="tft-saved-panel"><div class="tft-saved-head"><b>Сохранённые тактики</b>' +
      '<button type="button" class="subtle" data-tft-action="close-saved">Закрыть</button></div><div id="tft-saved-list"></div></div>' +
      '<div id="tft-report" class="tft-report"></div>' +
      '<div class="tft-actionbar"><button type="button" data-tft-action="save">Сохранить тактику</button>' +
      '<button type="button" class="secondary" data-tft-action="saved">Сохранённые</button>' +
      '<button type="button" class="secondary" data-tft-action="report">Отчёт команды</button>' +
      '<button type="button" class="primary" data-tft-action="apply">Применить тактику</button></div>';

    page.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-tft-tab]');
      if (tab) { activeTab = tab.getAttribute('data-tft-tab'); renderTabs(); renderControls(); return; }
      const marker = event.target.closest('[data-tft-slot]');
      if (marker) { selectedSlot = marker.getAttribute('data-tft-slot'); renderPitch(); renderSquad(); return; }
      const load = event.target.closest('[data-tft-load]');
      if (load) { loadSaved(load.getAttribute('data-tft-load')); return; }
      const remove = event.target.closest('[data-tft-delete]');
      if (remove) { deleteSaved(remove.getAttribute('data-tft-delete')); return; }
      const action = event.target.closest('[data-tft-action]');
      if (!action) return;
      const name = action.getAttribute('data-tft-action');
      if (name === 'save') saveTactic();
      else if (name === 'saved') { $('#tft-saved-panel', page).classList.toggle('open'); renderSaved(); }
      else if (name === 'close-saved') $('#tft-saved-panel', page).classList.remove('open');
      else if (name === 'report') reportTactic();
      else if (name === 'fix') applySuggestedFixes();
      else if (name === 'apply') applyTactics();
      else if (name === 'reset-positions') resetPositions();
    });
    page.addEventListener('change', (event) => {
      const target = event.target;
      if (target.matches('[data-tft-setting]')) onSettingChange(target);
      else if (target.matches('[data-slot-player], [data-slot-role]')) onPlayerChange(target);
    });
    const pitch = $('.tft-pitch', page);
    pitch.addEventListener('pointerdown', (event) => {
      const marker = event.target.closest('[data-tft-slot]');
      if (!marker) return;
      dragging = { slot: marker.getAttribute('data-tft-slot'), pointerId: event.pointerId, moved: false };
      if (marker.setPointerCapture) marker.setPointerCapture(event.pointerId);
    });
    pitch.addEventListener('pointermove', (event) => {
      if (!dragging || dragging.pointerId !== event.pointerId) return;
      const marker = pitch.querySelector('[data-tft-slot="' + dragging.slot + '"]');
      if (!marker) return;
      const rect = pitch.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left) / rect.width * 100, 4, 96);
      const y = clamp((event.clientY - rect.top) / rect.height * 100, 5, 95);
      marker.style.left = x + '%'; marker.style.top = y + '%'; dragging.moved = true;
      ensureTactics().positions[dragging.slot] = { x, y };
    });
    pitch.addEventListener('pointerup', (event) => {
      if (!dragging || dragging.pointerId !== event.pointerId) return;
      if (dragging.moved) { dirty = true; save(); }
      dragging = null;
    });
    pitch.addEventListener('pointercancel', () => { dragging = null; });
    const nativeNav = document.querySelector('.nav');
    if (nativeNav) nativeNav.addEventListener('click', (event) => {
      if (event.target.closest('button[data-page]')) close();
    });
    ['tfNavHub', 'tfNavMatch'].forEach((id) => {
      const button = $('#' + id);
      if (button) button.addEventListener('click', close);
    });
  }

  function matchTacticsFromEngine(formation, mentality) {
    const t = ensureTactics();
    if (layouts[formation] && t.formation !== formation) {
      t.formation = formation; t.positions = {}; t.roles = {}; autoAssign(t, squad());
    }
    if (mentality) t.mentality = mentality;
    dirty = true; save();
    if (page && page.classList.contains('active')) render();
  }

  try {
    createPage();
    window.TFTactics = {
      open, close, save: saveTactic, report: reportTactic, apply: applyTactics,
      getCurrent: () => clone(ensureTactics()), syncFromMatch: matchTacticsFromEngine
    };
    console.info('TacticForge FM full tactical centre module loaded.');
  } catch (error) {
    console.error('TacticForge FM tactical centre initialization failed:', error);
  }
})();