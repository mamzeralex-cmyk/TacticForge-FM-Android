(() => {
  'use strict';

  const game = window.TFGame;
  if (!game || typeof game.getPlayer !== 'function') {
    console.error('TacticForge player profiles: game API is unavailable.');
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const number = (value) => value === null || value === undefined || value === ''
    ? null : Number.isFinite(Number(value)) ? Number(value) : null;
  const initials = (name) => String(name || 'TF').trim().split(/\s+/).slice(0, 2).map((part) => part[0] || '').join('').toUpperCase();
  const positionNames = {
    GK: 'Вратарь', RB: 'Правый защитник', RWB: 'Правый латераль', CB: 'Центральный защитник',
    LB: 'Левый защитник', LWB: 'Левый латераль', DM: 'Опорный полузащитник', CM: 'Центральный полузащитник',
    LM: 'Левый полузащитник', RM: 'Правый полузащитник', AM: 'Атакующий полузащитник',
    LW: 'Левый вингер', RW: 'Правый вингер', CF: 'Оттянутый нападающий', ST: 'Нападающий'
  };
  const flags = {
    'Англия': '🇬🇧', 'Шотландия': '🇬🇧', 'Уэльс': '🇬🇧', 'Ирландия': '🇮🇪', 'Испания': '🇪🇸',
    'Аргентина': '🇦🇷', 'Уругвай': '🇺🇾', 'Бразилия': '🇧🇷', 'Германия': '🇩🇪', 'Австрия': '🇦🇹',
    'Швейцария': '🇨🇭', 'Дания': '🇩🇰', 'Италия': '🇮🇹', 'Франция': '🇫🇷', 'Сенегал': '🇸🇳',
    'Алжир': '🇩🇿', 'Марокко': '🇲🇦'
  };
  const attributeGroups = [
    { title: 'Техника', note: 'Работа с мячом', keys: [
      ['firstTouch', 'Первое касание'], ['passing', 'Пас'], ['dribbling', 'Дриблинг'],
      ['technique', 'Техника'], ['finishing', 'Завершение'], ['tackling', 'Отбор']
    ]},
    { title: 'Ментальность', note: 'Игровое мышление', keys: [
      ['vision', 'Видение поля'], ['decisions', 'Решения'], ['positioning', 'Выбор позиции'],
      ['workRate', 'Работоспособность'], ['composure', 'Хладнокровие']
    ]},
    { title: 'Физика', note: 'Атлетические качества', keys: [
      ['pace', 'Скорость'], ['stamina', 'Выносливость'], ['strength', 'Сила']
    ]}
  ];
  const pitchCoords = {
    GK: [160, 158], RB: [273, 119], RWB: [260, 104], CB: [205, 132], LB: [47, 119], LWB: [60, 104],
    DM: [160, 111], CM: [160, 86], LM: [56, 76], RM: [264, 76], AM: [160, 57],
    LW: [60, 34], RW: [260, 34], CF: [160, 22], ST: [160, 13]
  };

  function money(value) {
    const amount = number(value);
    if (amount === null) return 'Нет данных';
    if (amount >= 1_000_000_000) return `€${(amount / 1_000_000_000).toFixed(2).replace('.', ',')} млрд`;
    if (amount >= 1_000_000) return `€${(amount / 1_000_000).toFixed(1).replace('.', ',')} млн`;
    if (amount >= 1_000) return `€${Math.round(amount).toLocaleString('ru-RU')}`;
    return `€${Math.round(amount)}`;
  }

  function contractDate(value) {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return 'Нет данных';
    const [year, month, day] = value.split('-');
    return `${day}.${month}.${year}`;
  }

  function ratingClass(value) {
    if (value === null) return '';
    if (value <= 8) return 'tf-rating-low';
    if (value <= 12) return 'tf-rating-mid';
    if (value <= 16) return 'tf-rating-good';
    return 'tf-rating-elite';
  }

  function pitchMarkup(positions) {
    const markers = positions.map((position) => {
      const point = pitchCoords[position];
      if (!point) return '';
      return `<circle cx="${point[0]}" cy="${point[1]}" r="7" fill="#8c76ff" stroke="#fff" stroke-width="2"><title>${esc(positionNames[position] || position)}</title></circle>`;
    }).join('');
    return `<svg class="tf-player-pitch" viewBox="0 0 320 180" role="img" aria-label="Позиции игрока на поле">
      <rect x="8" y="8" width="304" height="164" rx="3" fill="none" stroke="rgba(225,239,255,.65)" stroke-width="1.5"/>
      <path d="M8 90H312M95 8V45H225V8M95 172V135H225V172M125 8V29H195V8M125 172V151H195V172" fill="none" stroke="rgba(225,239,255,.42)" stroke-width="1.2"/>
      <circle cx="160" cy="90" r="21" fill="none" stroke="rgba(225,239,255,.42)" stroke-width="1.2"/>
      <circle cx="160" cy="90" r="2" fill="rgba(225,239,255,.5)"/>${markers}</svg>`;
  }

  function attributeGroupMarkup(group, estimates) {
    const rows = group.keys.map(([key, label]) => {
      const range = estimates && estimates[key];
      const low = number(range && range.min), high = number(range && range.max);
      const midpoint = low === null || high === null ? null : Math.round((low + high) / 2);
      const display = midpoint === null ? '—' : low + '–' + high;
      return `<div class="tf-player-attribute-row"><span>${label}</span><b class="${ratingClass(midpoint)}">${display}</b></div>`;
    }).join('');
    return `<section class="tf-player-attribute-group"><div class="tf-player-attribute-heading">${group.title}<span>Оценка скаута · диапазон</span></div>${rows}</section>`;
  }

  function playerDynamicsMarkup(player) {
    const metrics=[['Готовность','condition','Физическое состояние'],['Игровой тонус','sharpness','Готовность к игровым нагрузкам'],['Мораль','morale','Психологическое состояние'],['Усталость','fatigue','Накопленная нагрузка']];
    const bars=metrics.map(([label,key,note])=>{
      const raw=number(player&&player[key]),value=raw===null?0:Math.max(0,Math.min(100,Math.round(raw)));
      const display=raw===null?'—':value+'%',tired=key==='fatigue',fill=value;
      return '<article class="tf-player-dynamic"><div><span>'+label+'</span><b>'+display+'</b></div><small>'+note+'</small><div class="tf-player-dynamic-track"><i class="'+(tired?'is-fatigue':'')+'" style="width:'+fill+'%"></i></div></article>';
    }).join('');
    const formRaw=number(player&&player.form),form=formRaw===null?0:Math.max(-5,Math.min(5,Math.round(formRaw)));
    const formLabel=form>0?'+'+form:String(form),formWidth=(form+5)*10,latestRating=number(player&&player.lastMatchRating);
    const season=player&&player.seasonStats&&typeof player.seasonStats==='object'?player.seasonStats:{};
    return '<section class="tf-player-dynamics"><div class="tf-player-dynamics-head"><strong>ФОРМА И ФИЗИЧЕСКОЕ СОСТОЯНИЕ</strong><span>Динамика карьеры</span></div>'+
      '<div class="tf-player-dynamics-grid">'+bars+'</div><div class="tf-player-dynamics-foot">'+
      '<div><small>ТЕКУЩАЯ ФОРМА</small><b>'+formLabel+' / 5</b><div class="tf-player-form-track"><i style="width:'+formWidth+'%"></i></div></div>'+
      '<div><small>ПОСЛЕДНЯЯ ОЦЕНКА</small><b>'+(latestRating===null?'—':latestRating.toFixed(1)+' / 10')+'</b></div>'+
      '<div><small>МИНУТЫ В СЕЗОНЕ</small><b>'+(Number(season.minutesPlayed)||0).toLocaleString('ru-RU')+'</b></div>'+
      '<div><small>МАТЧИ</small><b>'+(Number(season.appearances)||0)+'</b></div></div></section>';
  }

  function transferHistoryMarkup(player) {
    const history=Array.isArray(player&&player.transferHistory)?player.transferHistory.slice(-8).reverse():[];
    if(!history.length)return '';
    const rows=history.map(function(item){
      const date=esc(item&&item.date||'—');
      const from=esc(item&&item.from||'—');
      const to=esc(item&&item.to||'—');
      const type=esc(item&&item.type||'Переход');
      const fee=money(item&&item.fee||0);
      return '<article class="tf-player-transfer-history-row"><div><strong>'+from+' → '+to+'</strong><small>'+date+' · '+type+'</small></div><b>'+fee+'</b></article>';
    }).join('');
    return '<section class="tf-player-transfer-history"><div class="tf-player-transfer-history-head"><strong>ИСТОРИЯ ТРАНСФЕРОВ</strong><span>'+history.length+' записей</span></div>'+rows+'</section>';
  }

  function profileMarkup(player) {
    const positions = Array.isArray(player.positions) && player.positions.length
      ? player.positions.filter((position) => typeof position === 'string') : [];
    const primary = player.primaryPosition || positions[0] || '—';
    const nationality = player.nationality || 'Не указана';
    const flag = flags[nationality] || '🌍';
    const age = number(player.age);
    const currentAbility = number(player.ca);
    const scouting = game.state && game.state.scouting && game.state.scouting.reports ? game.state.scouting.reports[player.id] : null;
    const potential = scouting && scouting.stage === 'final' ? scouting.potential : null;
    const activeScoutingTask = game.state && game.state.scouting && Array.isArray(game.state.scouting.assignments)
      ? game.state.scouting.assignments.find((task) => task.playerId === player.id && task.status === 'active') : null;
    const value = money(player.marketValue);
    const wage = money(player.weeklyWage);
    const contract = contractDate(player.contractUntil);
    const club = player.clubName || 'Без клуба';
    const role = positionNames[primary] || primary;
    const dataSource = player.isScoutedStar
      ? 'Скаутский профиль · открытые данные 2026/27'
      : player.isReal
        ? `Проверенная запись${player.source ? ` · ${esc(player.source)}` : ''}`
        : 'Сгенерированный игрок игрового мира';
    const sourceClass = player.isScoutedStar ? 'scouted' : player.isReal ? 'verified' : 'generated';
    const snapshot = player.scoutSnapshot && typeof player.scoutSnapshot === 'object' ? player.scoutSnapshot : null;
    const scoutNumbers = snapshot && Number.isFinite(Number(snapshot.minutes))
      ? '<section class="tf-player-scout-snapshot"><div><span>СКАУТСКАЯ ВЫБОРКА · ПОСЛЕДНИЕ 12 МЕСЯЦЕВ</span><b>Данные по игровому времени и результативности</b></div><div class="tf-player-scout-metrics">' +
        [['Минуты', snapshot.minutes], ['Голы', snapshot.goals], ['Ассисты', snapshot.assists], ['Индекс', snapshot.rankingScore]].map(function(item) {
          return '<article><small>' + item[0] + '</small><strong>' + (item[1] == null ? '—' : Number(item[1]).toLocaleString('ru-RU')) + '</strong></article>';
        }).join('') + '</div><small>Публичная статистическая выборка до 16.12.2026 · не статистика текущего игрового сезона</small></section>'
      : snapshot && Number.isFinite(Number(snapshot.formScore))
        ? '<section class="tf-player-scout-snapshot"><div><span>ФОРМА СЕЗОНА 2026/27</span><b>Средняя оценка выступлений</b></div><div class="tf-player-scout-form">' + Number(snapshot.formScore).toFixed(2).replace('.', ',') + ' / 10</div><small>Внешняя оценка формы · не статистика текущего игрового сохранения</small></section>'
        : '';
    const tags = positions.map((position) => `<span class="tf-player-tag">${esc(position)} · ${esc(positionNames[position] || position)}</span>`).join('');
    const attrs = scouting && scouting.attributes
      ? attributeGroups.map((group) => attributeGroupMarkup(group, scouting.attributes)).join('')
      : '<section class="tf-player-scout-locked"><b>Подробные характеристики скрыты</b><span>Отправь скаута, чтобы открыть оценки основных качеств. Точные значения игрока не показываются.</span></section>';
    const scoutingPanel = '<section class="tf-player-scout-access"><div><strong>СКАУТСКИЙ ОТЧЁТ</strong><small>' +
      (activeScoutingTask ? 'Скаут '+esc(activeScoutingTask.scoutName)+' изучает футболиста до '+esc(contractDate(activeScoutingTask.dueDate))+'.' :
        scouting ? (scouting.stage === 'final' ? 'Итоговый отчёт · '+esc(scouting.scoutName) : 'Первичный отчёт · потенциал ещё оценивается') :
        'Потенциал игрока пока неизвестен.') + '</small></div>' +
      '<button type="button" data-tf-scout-player="'+esc(player.id)+'" '+(activeScoutingTask?'disabled':'')+'>' +
      (activeScoutingTask ? 'Скаут работает' : scouting && scouting.stage === 'final' ? 'Второе мнение' : 'Отправить скаута') + '</button></section>';
    const shirt = `<svg viewBox="0 0 100 112" aria-hidden="true"><path d="M29 12 39 5h22l10 7 22 12-10 23-13-7v65H30V40l-13 7L7 24Z" fill="#253d70" stroke="rgba(255,255,255,.78)" stroke-width="2.5"/><path d="M39 5q11 13 22 0" fill="none" stroke="#d7e4ff" stroke-width="3"/><path d="M32 46h36M32 55h36" stroke="rgba(255,255,255,.15)" stroke-width="2"/><text x="50" y="78" fill="#fff" font-size="25" font-weight="900" text-anchor="middle">${esc(initials(player.name))}</text></svg>`;

    return `<div class="tf-player-profile">
      <div class="tf-player-top">
        <section class="tf-player-collectible" aria-label="Карточка футболиста">
          <div class="tf-player-card-brand">TACTICFORGE · PLAYER</div>
          <div class="tf-player-card-art">${shirt}</div>
          <div class="tf-player-card-name">${esc(player.name || 'Без имени')}</div>
          <div class="tf-player-card-role">${esc(role)}</div>
          <div class="tf-player-card-grade">${currentAbility === null ? 'CA —' : `CA ${currentAbility}`} · ${potential ? `PA ${potential.min}–${potential.max}` : 'PA ?'}</div>
        </section>
        <section class="tf-player-identity">
          <div class="tf-player-kicker">Профиль футболиста</div>
          <h2 class="tf-player-name">${esc(player.name || 'Без имени')}</h2>
          <div class="tf-player-subline"><span>${flag} ${esc(nationality)}</span><span>${age === null ? 'Возраст не указан' : `${age} лет`}</span><span>🏟 ${esc(club)}</span></div>
          <div class="tf-player-tags">${tags || '<span class="tf-player-tag">Позиция не указана</span>'}</div>
          <div class="tf-player-facts">
            <div class="tf-player-fact"><small>Рыночная стоимость</small><b>${value}</b></div>
            <div class="tf-player-fact"><small>Зарплата в неделю</small><b>${wage}</b></div>
            <div class="tf-player-fact"><small>Контракт до</small><b>${contract}</b></div>
            <div class="tf-player-fact"><small>Оценка потенциала скаутом</small><b>${potential ? `PA ${potential.min}–${potential.max}` : 'Не разведан'}</b></div>
          </div>
        </section>
        <section class="tf-player-pitch-box">
          <div class="tf-player-pitch-title">Позиции на футбольном поле</div>
          ${pitchMarkup(positions)}
          <div class="tf-player-pitch-note">Подсвечены все доступные позиции игрока</div>
        </section>
      </div>
      ${playerDynamicsMarkup(player)}
      ${scoutingPanel}
      <div class="tf-player-attributes">${attrs}</div>
      ${scoutNumbers}
      ${transferHistoryMarkup(player)}
      <div class="tf-player-profile-foot"><span class="tf-player-source ${sourceClass}">${dataSource}</span><span>Данные карьеры · профиль игрока</span></div>
    </div>`;
  }

  function openProfile(player) {
    if (!player) return;
    const modal = $('#modal');
    const box = $('.modalbox', modal);
    const content = $('#modalContent');
    if (!modal || !box || !content) {
      console.error('TacticForge player profiles: modal container is missing.');
      return;
    }
    box.classList.add('tf-player-modal');
    content.innerHTML = profileMarkup(player);
    modal.classList.add('open');
    modal.setAttribute('aria-label', `Профиль футболиста ${player.name || ''}`);
  }

  function decoratePlayerCards(root = document) {
    $$('.playercard', root).forEach((card) => {
      const trigger = $('[data-player]', card);
      if (!trigger || card.dataset.tfPlayerDecorated === 'true') return;
      const player = game.getPlayer(trigger.dataset.player);
      if (!player) return;
      card.dataset.tfPlayerDecorated = 'true';
      card.classList.add('tf-player-list-card');
      const smalls = $$('small', card);
      if (smalls.length > 1) smalls[1].classList.add('tf-player-source-line');
      const portrait = document.createElement('div');
      portrait.className = 'tf-player-card-portrait';
      portrait.setAttribute('aria-hidden', 'true');
      portrait.innerHTML = `<span>${esc(initials(player.name))}</span><i class="tf-player-card-position">${esc(player.primaryPosition || '—')}</i>`;
      card.prepend(portrait);
      trigger.textContent = 'Открыть профиль  ↗';
      trigger.setAttribute('aria-label', `Открыть профиль ${player.name || 'футболиста'}`);
    });
  }

  function addTransferProfileButtons(root = document) {
    $$('#transferGrid .playercard', root).forEach((card) => {
      const purchase = $('[data-buy]', card);
      if (!purchase || $('[data-player]', card)) return;
      const player = game.state.players.find((item) => item.id === purchase.dataset.buy);
      if (!player) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'secondary';
      button.dataset.player = player.id;
      button.textContent = 'Профиль игрока';
      button.style.cssText = 'width:100%;margin-top:8px';
      purchase.before(button);
    });
  }

  document.addEventListener('click', (event) => {
    const trigger = event.target && event.target.closest ? event.target.closest('[data-tf-scout-player]') : null;
    if (!trigger) return;
    event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
    if (typeof window.TFOpenScoutingForPlayer === 'function') window.TFOpenScoutingForPlayer(trigger.dataset.tfScoutPlayer);
  }, true);

  // Capture before the original list handler so the upgraded profile replaces the legacy text modal.
  document.addEventListener('click', (event) => {
    const trigger = event.target && event.target.closest ? event.target.closest('[data-player]') : null;
    if (!trigger) return;
    const player = game.getPlayer(trigger.dataset.player);
    if (!player) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    openProfile(player);
  }, true);

  const modal = $('#modal');
  const modalClose = $('#modalClose');
  if (modalClose) modalClose.addEventListener('click', () => {
    const box = $('.modalbox', modal);
    if (box) box.classList.remove('tf-player-modal');
  });
  if (modal) modal.addEventListener('click', (event) => {
    if (event.target === modal) {
      const box = $('.modalbox', modal);
      if (box) box.classList.remove('tf-player-modal');
    }
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal && modal.classList.contains('open')) {
      modal.classList.remove('open');
      const box = $('.modalbox', modal);
      if (box) box.classList.remove('tf-player-modal');
    }
  });

  const playerGrid = $('#playersGrid');
  const transferGrid = $('#transferGrid');
  if (playerGrid) {
    decoratePlayerCards(playerGrid);
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => decoratePlayerCards(playerGrid)).observe(playerGrid, { childList: true });
    }
  }
  if (transferGrid) {
    addTransferProfileButtons();
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(() => addTransferProfileButtons()).observe(transferGrid, { childList: true, subtree: true });
    }
  }

  console.info('TacticForge FM player profile module loaded.');
})();
