(() => {
  'use strict';

  const game = window.TFGame;
  const nav = document.querySelector('.nav');
  const main = document.querySelector('main');
  const homePage = document.getElementById('page-home');

  if (!game || !nav || !main || !homePage || !game.state) {
    console.error('TacticForge manager profile: required game elements are unavailable.');
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const profileKey = 'managerProfile';

  const createCareerFlag = 'tf_new_career_create_manager';
  const selectClubFlag = 'tf_new_career_select_club';

  function isCreatingManagerForNewCareer() {
    try {
      return window.localStorage.getItem(createCareerFlag) === '1';
    } catch (error) {
      return false;
    }
  }

  function restorePreviousProfile(previous) {
    if (previous) game.state[profileKey] = previous;
    else delete game.state[profileKey];
  }
  const countries = [
    'Россия', 'Англия', 'Шотландия', 'Уэльс', 'Ирландия', 'Испания', 'Португалия',
    'Франция', 'Германия', 'Италия', 'Нидерланды', 'Бельгия', 'Швейцария',
    'Австрия', 'Польша', 'Украина', 'Сербия', 'Хорватия', 'Бразилия', 'Аргентина',
    'Уругвай', 'США', 'Канада', 'Япония', 'Южная Корея', 'Марокко', 'Сенегал',
    'Нигерия', 'Австралия', 'Другая страна'
  ];
  const choices = {
    qualification: ['Без лицензии', 'National C', 'National B', 'National A', 'Continental B', 'Continental A', 'Pro License'],
    experience: ['Начинающий', 'Любительский футбол', '1–3 года', '4–7 лет', '8–15 лет', 'Более 15 лет'],
    philosophy: ['Сбалансированный футбол', 'Атакующий футбол', 'Владение мячом', 'Быстрые контратаки', 'Организованная оборона', 'Высокий прессинг'],
    specialty: ['Тактическая подготовка', 'Мотивация команды', 'Развитие молодых игроков', 'Работа с обороной', 'Атакующая игра', 'Трансферы и переговоры']
  };

  let page = document.getElementById('page-manager');
  if (!page) {
    page = document.createElement('section');
    page.className = 'page';
    page.id = 'page-manager';
    page.setAttribute('aria-labelledby', 'tfm-page-title');
    page.innerHTML = `
      <div class="tfm-page-heading">
        <div><span class="tfm-kicker">PERSONAL MANAGER CENTRE</span><h2 id="tfm-page-title">Профиль менеджера</h2><p>Твоя личность, футбольная философия и тренерский путь.</p></div>
        <span class="tfm-page-mark">TF<span>FM</span></span>
      </div>
      <div id="tfm-manager-content" aria-live="polite"></div>`;
    main.append(page);
  }

  let managerButton = nav.querySelector('[data-page="manager"]');
  if (!managerButton) {
    managerButton = document.createElement('button');
    managerButton.type = 'button';
    managerButton.dataset.page = 'manager';
    managerButton.title = 'Мой менеджер';
    managerButton.setAttribute('aria-label', 'Мой менеджер');
    managerButton.innerHTML = '<span class="tf-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="7" r="3.6"></circle><path d="M4.2 21c.6-4.1 3.2-6.3 7.8-6.3s7.2 2.2 7.8 6.3"></path><path d="m9 15.2 3 3 3-3"></path></svg></span><span class="tf-nav-label">Мой менеджер</span>';
    const saveButton = nav.querySelector('[data-page="save"]');
    if (saveButton) saveButton.insertAdjacentElement('beforebegin', managerButton);
    else nav.append(managerButton);
  }

  function activatePage() {
    $$('.page').forEach((item) => item.classList.toggle('active', item === page));
    $$('.nav button[data-page]').forEach((item) => item.classList.toggle('active', item === managerButton));
    render();
  }

  managerButton.addEventListener('click', activatePage);

  const content = $('#tfm-manager-content', page);
  const stateProfile = () => {
    const current = game.state && game.state[profileKey];
    if (!current || typeof current !== 'object') return null;
    return current;
  };

  function initials(profile) {
    return `${String(profile.firstName || '').trim().charAt(0)}${String(profile.lastName || '').trim().charAt(0)}`.toUpperCase() || 'TF';
  }

  function validAvatar(value) {
    return typeof value === 'string' && /^data:image\/(?:png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value)
      ? value : '';
  }

  function selectOptions(items, selected) {
    return items.map((item) => `<option value="${esc(item)}"${item === selected ? ' selected' : ''}>${esc(item)}</option>`).join('');
  }

  let managerVacationRunning = false;

  function managerSocial() {
    const state = game.state;
    if (!state.tfSocial || typeof state.tfSocial !== 'object') state.tfSocial = {};
    const social = state.tfSocial;
    if (!social.relationships || typeof social.relationships !== 'object') social.relationships = {};
    if (!social.playerMorale || typeof social.playerMorale !== 'object') social.playerMorale = {};
    if (!Array.isArray(social.shortlist)) social.shortlist = [];
    if (!Number.isFinite(Number(social.boardConfidence))) social.boardConfidence = 60;
    if (!Number.isFinite(Number(social.managerReputation))) social.managerReputation = 50;
    social.boardConfidence = managerClampScore(social.boardConfidence);
    social.managerReputation = managerClampScore(social.managerReputation);
    return social;
  }

  function managerClampScore(value) {
    return Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  }

  function managerDateLabel(value) {
    const date = String(value || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return '—';
    return new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  function managerDateDifference(from, to) {
    const first = Date.parse(`${String(from || '')}T12:00:00Z`);
    const last = Date.parse(`${String(to || '')}T12:00:00Z`);
    if (!Number.isFinite(first) || !Number.isFinite(last)) return 0;
    return Math.round((last - first) / 86400000);
  }

  function managerMoney(value) {
    return `€${Math.max(0, Math.round(Number(value) || 0)).toLocaleString('ru-RU')}`;
  }

  function managerCareerStats(profile) {
    const state = game.state;
    const club = Array.isArray(state.clubs) ? state.clubs.find((item) => item.id === state.managedClubId) : null;
    const table = club && club.leagueId && typeof game.sortedTable === 'function' ? game.sortedTable(club.leagueId) : [];
    const positionIndex = table.findIndex((item) => item.clubId === state.managedClubId);
    const standing = club && state.standings && state.standings[club.leagueId] ? state.standings[club.leagueId][club.id] || {} : {};
    const started = profile.createdAt || state.date;
    const social = managerSocial();
    return { club, position: positionIndex >= 0 ? positionIndex + 1 : 0, leagueSize: table.length,
      played: Number(standing.played) || 0, points: Number(standing.pts) || 0, wins: Number(standing.w) || 0,
      draws: Number(standing.d) || 0, losses: Number(standing.l) || 0,
      tenureDays: Math.max(1, managerDateDifference(started, state.date) + 1),
      boardConfidence: social.boardConfidence, managerReputation: social.managerReputation };
  }

  function managerBoardCooldown(profile) {
    if (!profile.lastBoardRequestDate) return 0;
    const elapsed = managerDateDifference(profile.lastBoardRequestDate, game.state.date);
    return elapsed < 0 ? 14 : Math.max(0, 14 - elapsed);
  }

  function managerCareerOverviewMarkup(profile) {
    const stats = managerCareerStats(profile);
    const resigned = profile.managerStatus === 'resigned';
    const clubName = stats.club ? stats.club.name : 'Клуб не выбран';
    const position = stats.position ? `${stats.position} / ${stats.leagueSize}` : '—';
    return `
      <section class="tfm-career-overview">
        <div class="tfm-career-overview-head"><div><span class="tfm-kicker">CAREER STATUS</span><h3>Моя карьера</h3></div>
          <span class="tfm-employment-status ${resigned ? 'is-paused' : 'is-active'}">${resigned ? 'В ОТСТАВКЕ · ПАУЗА' : 'ГЛАВНЫЙ ТРЕНЕР'}</span></div>
        <div class="tfm-career-tiles">
          <article><span>В КЛУБЕ</span><b>${stats.tenureDays} дн.</b><small>${esc(clubName)}</small></article>
          <article><span>ПОЗИЦИЯ В ЛИГЕ</span><b>${position}</b><small>${esc(stats.club ? stats.club.league : 'Чемпионат')}</small></article>
          <article><span>МАТЧИ</span><b>${stats.played}</b><small>${stats.wins} В · ${stats.draws} Н · ${stats.losses} П</small></article>
          <article><span>ОЧКИ</span><b>${stats.points}</b><small>Текущий сезон</small></article>
        </div>
        ${resigned ? `<div class="tfm-resigned-notice">Ты завершил работу в клубе ${esc(profile.resignedClubName || clubName)}. Игровой календарь приостановлен, сохранение карьеры не удалено.</div>` : ''}
      </section>`;
  }

  function managerControlsMarkup(profile) {
    const social = managerSocial();
    const resigned = profile.managerStatus === 'resigned';
    const cooldown = managerBoardCooldown(profile);
    const holidayDisabled = resigned || managerVacationRunning;
    return `
      <section class="tfm-management-grid">
        <article class="tfm-board-card">
          <div class="tfm-management-heading"><div><span class="tfm-kicker">BOARD & REPUTATION</span><h3>Отношения с руководством</h3></div><span class="tfm-management-mark">◆</span></div>
          <div class="tfm-manager-meter"><div><span>Доверие руководства</span><b>${social.boardConfidence} / 100</b></div><i><span style="width:${social.boardConfidence}%"></span></i></div>
          <div class="tfm-manager-meter reputation"><div><span>Репутация менеджера</span><b>${social.managerReputation} / 100</b></div><i><span style="width:${social.managerReputation}%"></span></i></div>
          <p>Показатели меняются в зависимости от результатов, решений и диалога с руководством.</p>
        </article>
        <article class="tfm-actions-card">
          <div class="tfm-management-heading"><div><span class="tfm-kicker">MANAGER DESK</span><h3>Действия менеджера</h3></div></div>
          <div class="tfm-action-list">
            <button type="button" class="tfm-action-button" id="tfm-holiday-action" ${holidayDisabled ? 'disabled' : ''}><span class="tfm-action-icon">☀</span><span><b>Уйти в отпуск</b><small>7, 14 или 28 дней · матчи пройдут автоматически</small></span><i>›</i></button>
            <button type="button" class="tfm-action-button" id="tfm-board-action" ${resigned || cooldown > 0 ? 'disabled' : ''}><span class="tfm-action-icon">✉</span><span><b>Обратиться к руководству</b><small>${cooldown > 0 ? `Повторное обращение через ${cooldown} дн.` : 'Запросить бюджет или поддержку проекта'}</small></span><i>›</i></button>
            <button type="button" class="tfm-action-button ${resigned ? 'is-return' : 'is-warning'}" id="tfm-resign-action"><span class="tfm-action-icon">${resigned ? '↩' : 'Ⅱ'}</span><span><b>${resigned ? 'Вернуться к управлению' : 'Уйти в отставку'}</b><small>${resigned ? 'Возобновить карьеру в текущем клубе' : 'Приостановить календарь и сохранить карьеру'}</small></span><i>›</i></button>
          </div>
        </article>
      </section>`;
  }

  function managerActivityMarkup(profile) {
    const entries = Array.isArray(profile.managerLog) ? profile.managerLog.slice(0, 5) : [];
    const iconFor = (type) => type === 'vacation' ? '☀' : type === 'board' ? '✉' : type === 'resignation' ? 'Ⅱ' : '◆';
    return `
      <section class="tfm-activity-card"><div class="tfm-management-heading"><div><span class="tfm-kicker">CAREER JOURNAL</span><h3>Последние события</h3></div><span class="tfm-activity-count">${entries.length} / 5</span></div>
        ${entries.length ? `<div class="tfm-activity-list">${entries.map((entry) => `<article class="tfm-activity-entry"><span>${iconFor(entry.type)}</span><div><b>${esc(entry.title || 'Событие карьеры')}</b><small>${esc(entry.detail || '')}</small></div><time>${esc(managerDateLabel(entry.date))}</time></article>`).join('')}</div>` : '<div class="tfm-activity-empty">Здесь появятся отпуска, обращения к руководству и карьерные решения.</div>'}
      </section>`;
  }

  function addManagerLog(profile, entry) {
    if (!Array.isArray(profile.managerLog)) profile.managerLog = [];
    profile.managerLog.unshift({ id: `manager-event-${Date.now()}`, date: String(entry.date || game.state.date),
      type: String(entry.type || 'career'), title: String(entry.title || 'Событие карьеры'), detail: String(entry.detail || '') });
    profile.managerLog = profile.managerLog.slice(0, 20);
  }

  function managerIsResigned() {
    const profile = stateProfile();
    return Boolean(profile && profile.managerStatus === 'resigned');
  }

  function showManagerDialog(title, bodyHtml, onReady) {
    const previous = $('#tfm-action-dialog', content);
    if (previous) previous.remove();
    const dialog = document.createElement('div');
    dialog.id = 'tfm-action-dialog';
    dialog.className = 'tfm-action-backdrop';
    dialog.innerHTML = `<section class="tfm-action-dialog" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="tfm-dialog-top"><span>TACTICFORGE FM · MANAGER DESK</span><button type="button" class="tfm-dialog-close" aria-label="Закрыть">×</button></div>
      <h3>${esc(title)}</h3><div class="tfm-dialog-content">${bodyHtml}</div></section>`;
    content.append(dialog);
    const close = dialog.querySelector('.tfm-dialog-close');
    if (close) close.addEventListener('click', () => { if (!managerVacationRunning) dialog.remove(); });
    dialog.addEventListener('click', (event) => { if (event.target === dialog && !managerVacationRunning) dialog.remove(); });
    if (typeof onReady === 'function') onReady(dialog);
    return dialog;
  }

  function recoverInterruptedVacation(profile) {
    if (!profile || !profile.activeVacation) return;
    const record = profile.activeVacation;
    delete profile.activeVacation;
    const completed = Math.max(0, Number(record.completedDays) || 0);
    addManagerLog(profile, { type: 'vacation', title: completed ? 'Отпуск прерван' : 'Отпуск не завершён',
      detail: completed ? `Прошло ${completed} из ${Number(record.plannedDays) || completed} дней до закрытия игры.` : 'Приложение было закрыто до начала отпуска.' });
    game.save();
  }

  function openVacationDialog() {
    const profile = stateProfile();
    if (!profile || profile.managerStatus === 'resigned' || managerVacationRunning) return;
    showManagerDialog('Запланировать отпуск', `
      <p class="tfm-dialog-lead">На время отпуска календарь будет идти автоматически. Тренировки и матчи других клубов обработаются автоматически; перед матчем вашей команды отпуск остановится.</p>
      <form id="tfm-vacation-form" class="tfm-dialog-form"><label>Продолжительность<select id="tfm-vacation-days"><option value="7">7 дней · короткий отдых</option><option value="14" selected>14 дней · две недели</option><option value="28">28 дней · четыре недели</option></select></label>
        <div class="tfm-dialog-warning">Когда наступит матч вашей команды, отпуск остановится до его проведения.</div>
        <div class="tfm-vacation-progress" id="tfm-vacation-progress" aria-live="polite"></div><button type="submit" class="tfm-dialog-primary" id="tfm-vacation-confirm">Подтвердить отпуск</button></form>`, (dialog) => {
      const form = dialog.querySelector('#tfm-vacation-form');
      if (form) form.addEventListener('submit', (event) => { event.preventDefault(); const days = Number(dialog.querySelector('#tfm-vacation-days').value); if ([7, 14, 28].includes(days)) runManagerVacation(days, dialog); });
    });
  }

  async function runManagerVacation(days, dialog) {
    const profile = stateProfile();
    if (!profile || profile.managerStatus === 'resigned' || managerVacationRunning) return;
    if (typeof window !== 'undefined' &&
        (window.TFDayAdvanceInProgress === true || window.TFMatchAdvanceInProgress === true)) {
      const progress = dialog.querySelector('#tfm-vacation-progress');
      if (progress) progress.textContent = 'Сейчас выполняется переход календаря. Отпуск не начат.';
      return;
    }
    if (typeof game.advanceDay !== 'function') { const progress = dialog.querySelector('#tfm-vacation-progress'); if (progress) progress.textContent = 'Переход игрового дня недоступен. Отпуск не начат.'; return; }
    managerVacationRunning = true;
    if (typeof window !== 'undefined') window.TFDayAdvanceInProgress = true;
    const startDate = String(game.state.date);
    const record = { startDate, plannedDays: days, completedDays: 0 };
    profile.activeVacation = record;
    if (!game.save()) {
      delete profile.activeVacation;
      managerVacationRunning = false;
      if (typeof window !== 'undefined') {
        window.TFDayAdvanceInProgress = false;
        window.TFDayAdvanceProgress = null;
      }
      const progress = dialog.querySelector('#tfm-vacation-progress');
      if (progress) progress.textContent = 'Не удалось сохранить отпуск. Проверь свободное место на устройстве.';
      return;
    }
    const confirm = dialog.querySelector('#tfm-vacation-confirm');
    const selector = dialog.querySelector('#tfm-vacation-days');
    const progress = dialog.querySelector('#tfm-vacation-progress');
    if (confirm) { confirm.disabled = true; confirm.textContent = 'ОТПУСК ИДЁТ…'; }
    if (selector) selector.disabled = true;
    let completed = 0;
    let failure = '';
    try {
      for (let day = 0; day < days; day += 1) {
        const before = String(game.state.date);
        const dayAdvance = game.advanceDay();
        const advanced = dayAdvance && typeof dayAdvance.then === 'function'
          ? await dayAdvance : dayAdvance;
        const after = String(game.state.date);
        if (advanced === false || after === before) {
          const managedClubId = game.state.managedClubId;
          const matchToday = Object.values(game.state.schedule || {}).flat().some((match) =>
            !match.played && String(match.date) === before &&
            (match.homeId === managedClubId || match.awayId === managedClubId));
          throw new Error(matchToday
            ? 'Отпуск остановлен: сегодня матч вашей команды. Проведите матч, затем возобновите отпуск.'
            : 'Игровая дата не изменилась. Отпуск остановлен.');
        }
        completed += 1;
        record.completedDays = completed;
        if (progress) progress.textContent = `Прошло ${completed} из ${days} дней · ${managerDateLabel(after)}`;
        await new Promise((resolve) => window.setTimeout(resolve, 35));
      }
    } catch (error) { failure = error && error.message ? error.message : 'Не удалось завершить отпуск.'; }
    const currentProfile = stateProfile();
    if (currentProfile) {
      delete currentProfile.activeVacation;
      if (completed > 0) {
        currentProfile.lastVacation = { startDate, endDate: String(game.state.date), days: completed };
        addManagerLog(currentProfile, { type: 'vacation', title: failure ? 'Отпуск завершён досрочно' : 'Отпуск завершён',
          detail: `${completed} дн. · ${managerDateLabel(startDate)} — ${managerDateLabel(game.state.date)}` });
      }
      game.save();
    }
    managerVacationRunning = false;
    if (typeof window !== 'undefined') {
      window.TFDayAdvanceInProgress = false;
      window.TFDayAdvanceProgress = null;
    }
    if (dialog.isConnected) {
      const panel = dialog.querySelector('.tfm-dialog-content');
      if (panel) panel.innerHTML = `<div class="tfm-dialog-result ${failure ? 'is-warning' : 'is-success'}"><b>${failure ? 'Отпуск прерван' : 'С возвращением!'}</b>
        <p>${completed ? `Отработано ${completed} из ${days} дней. Новая дата карьеры: ${managerDateLabel(game.state.date)}.` : esc(failure || 'Отпуск не был начат.')}</p>
        ${failure ? `<small>${esc(failure)}</small>` : '<small>Матчи и тренировки за этот период обработаны игровым календарём.</small>'}<button type="button" class="tfm-dialog-primary" id="tfm-vacation-finish">Готово</button></div>`;
      const done = dialog.querySelector('#tfm-vacation-finish');
      if (done) done.addEventListener('click', () => { dialog.remove(); renderProfile(); });
    } else { renderProfile(); }
  }

  function openBoardRequestDialog() {
    const profile = stateProfile();
    if (!profile || profile.managerStatus === 'resigned') return;
    const cooldown = managerBoardCooldown(profile);
    if (cooldown > 0) { showManagerDialog('Обращение уже отправлено', `<p class="tfm-dialog-lead">Следующее обращение к руководству будет доступно через ${cooldown} игровых дней.</p>`); return; }
    showManagerDialog('Обращение к руководству', `
      <p class="tfm-dialog-lead">Выбери, какую поддержку запросить у руководства клуба. Решение будет зависеть от доверия, репутации и результатов команды.</p>
      <form id="tfm-board-form" class="tfm-dialog-form"><label>Тема обращения<select id="tfm-board-request-type"><option value="budget">Дополнительный трансферный бюджет</option><option value="patience">Больше времени на развитие проекта</option></select></label>
        <label>Обоснование <small>(необязательно, до 240 символов)</small><textarea id="tfm-board-reason" maxlength="240" rows="3" placeholder="Кратко объясни руководству, почему это важно для клуба…"></textarea></label>
        <button type="submit" class="tfm-dialog-primary">Отправить обращение</button></form>`, (dialog) => {
      const form = dialog.querySelector('#tfm-board-form');
      if (form) form.addEventListener('submit', (event) => { event.preventDefault(); const type = String(dialog.querySelector('#tfm-board-request-type').value || 'budget'); const reason = String(dialog.querySelector('#tfm-board-reason').value || '').trim().slice(0, 240); resolveBoardRequest(type, reason, dialog); });
    });
  }

  function resolveBoardRequest(type, reason, dialog) {
    const profile = stateProfile();
    if (!profile || profile.managerStatus === 'resigned') return;
    const social = managerSocial();
    const stats = managerCareerStats(profile);
    const positionBonus = stats.position > 0 && stats.position <= 3 ? 8 : stats.position > 0 && stats.position <= Math.ceil(stats.leagueSize / 2) ? 4 : -4;
    const baseChance = type === 'patience' ? 50 : 42;
    const chance = managerClampScore(baseChance + (social.boardConfidence - 50) * 0.45 + (social.managerReputation - 50) * 0.25 + positionBonus);
    const accepted = Math.random() * 100 < chance;
    const state = game.state;
    let amount = 0;
    let detail = '';
    if (type === 'budget' && accepted) {
      const balance = Math.max(0, Number(state.cash) || 0);
      amount = Math.max(500000, Math.min(4000000, Math.round(balance * 0.025)));
      state.cash = balance + amount;
      if (!state.finance || typeof state.finance !== 'object') state.finance = { transactions: [], monthlyStatements: [], lastSettledMonth: null, createdAt: state.date };
      if (!Array.isArray(state.finance.transactions)) state.finance.transactions = [];
      state.finance.transactions.unshift({ date: state.date, category: 'Решение руководства', description: 'Дополнительный трансферный бюджет по запросу менеджера', amount });
      state.finance.transactions = state.finance.transactions.slice(0, 160);
      social.boardConfidence = managerClampScore(social.boardConfidence + 3);
      social.managerReputation = managerClampScore(social.managerReputation + 2);
      detail = `Руководство одобрило ${managerMoney(amount)}. Сумма добавлена к средствам клуба.`;
    } else if (type === 'patience' && accepted) {
      social.boardConfidence = managerClampScore(social.boardConfidence + 9);
      social.managerReputation = managerClampScore(social.managerReputation + 2);
      detail = 'Руководство подтвердило доверие и согласилось дать проекту больше времени.';
    } else {
      social.boardConfidence = managerClampScore(social.boardConfidence - (type === 'patience' ? 3 : 5));
      social.managerReputation = managerClampScore(social.managerReputation - 2);
      detail = type === 'patience' ? 'Руководство пока не готово продлить период доверия. Придётся укрепить результаты.' : 'Руководство отклонило запрос. Повторное обращение будет возможно через 14 игровых дней.';
    }
    profile.lastBoardRequestDate = String(state.date);
    const entryDetail = `${accepted ? 'Одобрено' : 'Отклонено'} · ${detail}${reason ? ` Причина: ${reason}` : ''}`;
    addManagerLog(profile, { type: 'board', title: accepted ? 'Руководство одобрило запрос' : 'Руководство отклонило запрос', detail: entryDetail });
    const saved = game.save();
    const panel = dialog.querySelector('.tfm-dialog-content');
    if (panel) panel.innerHTML = `<div class="tfm-dialog-result ${accepted && saved ? 'is-success' : 'is-warning'}"><b>${saved ? (accepted ? 'Запрос одобрен' : 'Запрос отклонён') : 'Не удалось сохранить решение'}</b>
      <p>${esc(saved ? detail : 'Решение обработано, но сохранение не подтвердилось. Проверь хранилище карьеры.')}</p>
      <small>Доверие руководства: ${social.boardConfidence}/100 · Репутация: ${social.managerReputation}/100 · Шанс одобрения: ${chance}%</small><button type="button" class="tfm-dialog-primary" id="tfm-board-finish">Готово</button></div>`;
    const done = dialog.querySelector('#tfm-board-finish');
    if (done) done.addEventListener('click', () => { dialog.remove(); renderProfile(); });
  }

  function openResignationDialog() {
    const profile = stateProfile();
    if (!profile) return;
    if (profile.managerStatus === 'resigned') {
      showManagerDialog('Вернуться к управлению?', `<p class="tfm-dialog-lead">Ты снова возглавишь ${esc(profile.resignedClubName || 'текущий клуб')}. Игровой календарь продолжит движение с даты ${esc(managerDateLabel(game.state.date))}.</p>
        <div class="tfm-dialog-actions"><button type="button" class="tfm-dialog-secondary" id="tfm-return-cancel">Остаться в отставке</button><button type="button" class="tfm-dialog-primary" id="tfm-return-confirm">Вернуться в клуб</button></div>`, (dialog) => {
        const confirm = dialog.querySelector('#tfm-return-confirm');
        if (confirm) confirm.addEventListener('click', () => {
          profile.managerStatus = 'active';
          profile.lastReturnDate = String(game.state.date);
          addManagerLog(profile, { type: 'resignation', title: 'Возвращение к работе', detail: `Возобновлена работа в клубе ${profile.resignedClubName || ''}.` });
          delete profile.resignedAt;
          if (!game.save()) return;
          dialog.remove(); syncResignationLock(); renderProfile();
        });
        const cancel = dialog.querySelector('#tfm-return-cancel');
        if (cancel) cancel.addEventListener('click', () => dialog.remove());
      });
      return;
    }
    const stats = managerCareerStats(profile);
    const clubName = stats.club ? stats.club.name : 'текущем клубе';
    showManagerDialog('Уйти в отставку?', `<p class="tfm-dialog-lead">Ты завершишь работу в клубе <b>${esc(clubName)}</b>. Игровой календарь будет приостановлен, а сохранение останется на устройстве.</p>
      <div class="tfm-dialog-warning">Отставка не удаляет карьеру. Позже можно вернуться к управлению этим же клубом.</div>
      <div class="tfm-dialog-actions"><button type="button" class="tfm-dialog-secondary" id="tfm-resign-cancel">Остаться в клубе</button><button type="button" class="tfm-dialog-danger" id="tfm-resign-confirm">Подтвердить отставку</button></div>`, (dialog) => {
      const confirm = dialog.querySelector('#tfm-resign-confirm');
      if (confirm) confirm.addEventListener('click', () => {
        profile.managerStatus = 'resigned';
        profile.resignedAt = String(game.state.date);
        profile.resignedClubName = clubName;
        addManagerLog(profile, { type: 'resignation', title: 'Уход в отставку', detail: `Завершена работа в клубе ${clubName}. Календарь карьеры приостановлен.` });
        if (!game.save()) { profile.managerStatus = 'active'; delete profile.resignedAt; return; }
        dialog.remove(); syncResignationLock(); renderProfile();
      });
      const cancel = dialog.querySelector('#tfm-resign-cancel');
      if (cancel) cancel.addEventListener('click', () => dialog.remove());
    });
  }

  function syncResignationLock() {
    const resigned = managerIsResigned();
    if (document.body) document.body.classList.toggle('tfm-manager-resigned', resigned);
  }

  function installManagerAdvanceGuard() {
    if (typeof game.advanceDay === 'function' && !game.__tfManagerAdvanceGuard) {
      const originalAdvanceDay = game.advanceDay;
      game.advanceDay = function (...args) { if (managerIsResigned()) return false; return originalAdvanceDay.apply(game, args); };
      game.__tfManagerAdvanceGuard = true;
    }
    if (!window.__tfManagerClickGuard) {
      document.addEventListener('click', (event) => {
        if (!managerIsResigned()) return;
        const target = event.target && event.target.nodeType === 1 ? event.target : event.target && event.target.parentElement;
        const button = target && target.closest ? target.closest('button,[role="button"],input[type="button"],input[type="submit"]') : null;
        if (!button) return;
        const hints = [button.id, button.textContent, button.getAttribute('aria-label'), button.getAttribute('title')].filter(Boolean).join(' ');
        if (button.id === 'nextDay' || button.dataset.tfNextDaySource === 'true' || button.closest('#tf-next-day-control') || /следующ(?:ий|его)\s+день|next\s+day/i.test(hints)) {
          event.preventDefault(); event.stopPropagation(); if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
        }
      }, true);
      window.__tfManagerClickGuard = true;
    }
    syncResignationLock();
    window.setInterval(syncResignationLock, 900);
  }

  function profileMarkup(profile) {
    const fullName = `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
    const club = game.state.clubs.find((item) => item.id === game.state.managedClubId);
    const clubName = club ? club.name : 'Клуб не выбран';
    const avatar = validAvatar(profile.avatarDataUrl);
    const managerAttributes=profile.attributes&&typeof profile.attributes==='object'?profile.attributes:{};
    const managerSkills=[['Тактические знания','tacticalKnowledge'],['Развитие игроков','playerDevelopment'],['Мотивация','motivation'],['Управление составом','manManagement'],['Адаптивность','adaptability'],['Подбор игроков','recruitment']];
    const managerOverall=Number(profile.overallAbility)||Math.round(managerSkills.reduce((sum,item)=>sum+(Number(managerAttributes[item[1]])||50),0)/managerSkills.length);
    const portrait = avatar
      ? `<img src="${avatar}" alt="Фото менеджера">`
      : `<span>${esc(initials(profile))}</span>`;
    return `
      <section class="tfm-profile-hero">
        <div class="tfm-manager-id-card">
          <div class="tfm-id-top"><b>TACTICFORGE</b><span>MANAGER CARD</span></div>
          <div class="tfm-manager-portrait">${portrait}</div>
          <div class="tfm-id-role">HEAD COACH · 01</div>
          <h3>${esc(fullName)}</h3>
          <p>${esc(profile.nationality || 'Страна не указана')}</p>
          <div class="tfm-id-bottom"><span>CAREER PROFILE</span><b>TF / FM</b></div>
        </div>
        <div class="tfm-profile-summary">
          <span class="tfm-kicker">МЕНЕДЖЕР КЛУБА</span>
          <h3>${esc(fullName)}</h3>
          <p class="tfm-profile-club">🏟 ${esc(clubName)}</p>
          <div class="tfm-profile-chips"><span>${esc(profile.nationality)}</span><span>${Number(profile.age)} лет</span><span>${esc(profile.qualification)}</span></div>
          <div class="tfm-profile-summary-line"><small>ФУТБОЛЬНАЯ ФИЛОСОФИЯ</small><b>${esc(profile.philosophy)}</b></div>
          <div class="tfm-profile-summary-line"><small>ОПЫТ РАБОТЫ</small><b>${esc(profile.experience)}</b></div>
          <button type="button" class="tfm-primary-button" id="tfm-edit-profile">Редактировать профиль</button>
        </div>
      </section>
      <section class="tfm-details-grid">
        <article class="tfm-detail-card"><span>ВОЗРАСТ</span><b>${Number(profile.age)} лет</b><small>Личные данные</small></article>
        <article class="tfm-detail-card"><span>ЛИЦЕНЗИЯ</span><b>${esc(profile.qualification)}</b><small>Тренерская квалификация</small></article>
        <article class="tfm-detail-card"><span>СТАЖ</span><b>${esc(profile.experience)}</b><small>Опыт в футболе</small></article>
        <article class="tfm-detail-card"><span>СИЛЬНАЯ СТОРОНА</span><b>${esc(profile.specialty)}</b><small>Главный профессиональный фокус</small></article>
      </section>
      <section class="tfm-details-grid tfm-manager-skills"><article class="tfm-detail-card"><span>ОБЩИЙ УРОВЕНЬ</span><b>${managerOverall.toFixed(1)} / 100</b><small>Меняется от результатов сезона</small></article>${managerSkills.map(([label,key])=>`<article class="tfm-detail-card"><span>${label.toUpperCase()}</span><b>${(Number(managerAttributes[key])||50).toFixed(1)} / 100</b><small>${profile.developmentUpdated?'Обновлено '+esc(profile.developmentUpdated):'Стартовая оценка'}</small></article>`).join('')}</section>
      <div class="tfm-save-note">Профиль хранится вместе с карьерой. При экспорте сохранения он попадёт в резервную копию.</div>
      ${managerCareerOverviewMarkup(profile)}
      ${managerControlsMarkup(profile)}
      ${managerActivityMarkup(profile)}`;
  }

  function formMarkup(profile = {}) {
    const selectedCountry = countries.includes(profile.nationality) ? profile.nationality : 'Россия';
    const avatar = validAvatar(profile.avatarDataUrl);
    return `
      <section class="tfm-form-layout">
        <aside class="tfm-form-intro">
          <span class="tfm-kicker">YOUR CAREER STARTS HERE</span>
          <h3>Сначала создай<br>своего менеджера.</h3>
          <p>${isCreatingManagerForNewCareer()
            ? 'Заполни профиль нового менеджера. После сохранения откроется выбор клуба для твоей первой карьеры.'
            : 'Укажи личные данные и выбери, каким тренером ты хочешь стать. Профиль можно изменить в любой момент.'}</p>
          <div class="tfm-intro-stamp">YOUR<br>FOOTBALL<br>STORY</div>
        </aside>
        <section class="tfm-form-panel">
          <form id="tfm-manager-form" novalidate>
            <div class="tfm-form-title"><div><span class="tfm-kicker">MANAGER IDENTITY</span><h3>${profile.firstName ? 'Редактирование профиля' : 'Создание профиля'}</h3></div><span class="tfm-step">01 / 01</span></div>
            <div class="tfm-avatar-row">
              <div class="tfm-avatar-preview" id="tfm-avatar-preview">${avatar ? `<img src="${avatar}" alt="Фото менеджера">` : '<span>TF</span>'}</div>
              <div class="tfm-avatar-control"><label for="tfm-avatar-file">Фотография менеджера</label><input id="tfm-avatar-file" type="file" accept="image/*"><small>Необязательно. Изображение автоматически уменьшится для сохранения на устройстве.</small></div>
            </div>
            <div class="tfm-fields-grid">
              <label class="tfm-field"><span>Имя *</span><input name="firstName" maxlength="40" autocomplete="given-name" placeholder="Например, Александр" required value="${esc(profile.firstName || '')}"></label>
              <label class="tfm-field"><span>Фамилия *</span><input name="lastName" maxlength="40" autocomplete="family-name" placeholder="Например, Мамзеров" required value="${esc(profile.lastName || '')}"></label>
              <label class="tfm-field"><span>Национальность</span><select name="nationality">${selectOptions(countries, selectedCountry)}</select></label>
              <label class="tfm-field"><span>Возраст</span><input name="age" type="number" min="18" max="80" step="1" inputmode="numeric" value="${Number.isInteger(Number(profile.age)) ? Number(profile.age) : 35}"></label>
              <label class="tfm-field"><span>Тренерская лицензия</span><select name="qualification">${selectOptions(choices.qualification, profile.qualification || 'Без лицензии')}</select></label>
              <label class="tfm-field"><span>Опыт в футболе</span><select name="experience">${selectOptions(choices.experience, profile.experience || 'Начинающий')}</select></label>
              <label class="tfm-field"><span>Футбольная философия</span><select name="philosophy">${selectOptions(choices.philosophy, profile.philosophy || 'Сбалансированный футбол')}</select></label>
              <label class="tfm-field"><span>Сильная сторона</span><select name="specialty">${selectOptions(choices.specialty, profile.specialty || 'Тактическая подготовка')}</select></label>
            </div>
            <p class="tfm-form-error" id="tfm-form-error" role="alert"></p>
            <div class="tfm-form-actions"><button class="tfm-primary-button" type="submit">${profile.firstName ? 'Сохранить изменения' : 'Создать профиль менеджера'}</button><span>Профиль не изменяет состав, календарь или результаты карьеры.</span></div>
          </form>
        </section>
      </section>`;
  }

  function renderProfile() {
    const profile = stateProfile();
    if (!profile) { renderForm({}); return; }
    if (!profile.managerStatus) profile.managerStatus = 'active';
    recoverInterruptedVacation(profile);
    content.innerHTML = profileMarkup(profile);
    const editButton = $('#tfm-edit-profile', content);
    if (editButton) editButton.addEventListener('click', () => renderForm(profile));
    const holidayButton = $('#tfm-holiday-action', content);
    if (holidayButton) holidayButton.addEventListener('click', openVacationDialog);
    const boardButton = $('#tfm-board-action', content);
    if (boardButton) boardButton.addEventListener('click', openBoardRequestDialog);
    const resignationButton = $('#tfm-resign-action', content);
    if (resignationButton) resignationButton.addEventListener('click', openResignationDialog);
    syncResignationLock();
  }

  function resizeAvatar(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type || !file.type.startsWith('image/')) {
        reject(new Error('Выбери файл изображения.'));
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        reject(new Error('Размер изображения должен быть меньше 10 МБ.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Не удалось прочитать изображение.'));
      reader.onload = () => {
        const image = new Image();
        image.onerror = () => reject(new Error('Файл не удалось открыть как изображение.'));
        image.onload = () => {
          const maxSide = 420;
          const ratio = Math.min(1, maxSide / Math.max(image.naturalWidth || image.width, image.naturalHeight || image.height));
          const width = Math.max(1, Math.round((image.naturalWidth || image.width) * ratio));
          const height = Math.max(1, Math.round((image.naturalHeight || image.height) * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const context = canvas.getContext('2d');
          if (!context) {
            reject(new Error('Обработка изображения не поддерживается этим устройством.'));
            return;
          }
          context.drawImage(image, 0, 0, width, height);
          try {
            resolve(canvas.toDataURL('image/jpeg', 0.78));
          } catch (error) {
            reject(new Error('Не удалось подготовить фотографию.'));
          }
        };
        image.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  function renderForm(profile = {}) {
    let avatarDataUrl = validAvatar(profile.avatarDataUrl);
    content.innerHTML = formMarkup(profile);
    const form = $('#tfm-manager-form', content);
    const fileInput = $('#tfm-avatar-file', form);
    const preview = $('#tfm-avatar-preview', form);
    const errorBox = $('#tfm-form-error', form);

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      errorBox.textContent = '';
      try {
        avatarDataUrl = await resizeAvatar(file);
        preview.innerHTML = `<img src="${avatarDataUrl}" alt="Предпросмотр фото менеджера">`;
      } catch (error) {
        fileInput.value = '';
        errorBox.textContent = error.message || 'Не удалось обработать фотографию.';
      }
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(form);
      const firstName = String(data.get('firstName') || '').trim();
      const lastName = String(data.get('lastName') || '').trim();
      const age = Number(data.get('age'));
      if (!firstName || !lastName) {
        errorBox.textContent = 'Укажи имя и фамилию менеджера.';
        return;
      }
      if (firstName.length > 40 || lastName.length > 40) {
        errorBox.textContent = 'Имя и фамилия не должны быть длиннее 40 символов.';
        return;
      }
      if (!Number.isInteger(age) || age < 18 || age > 80) {
        errorBox.textContent = 'Возраст менеджера должен быть от 18 до 80 лет.';
        return;
      }

      const previous = stateProfile();
      const isNewCareerSetup = isCreatingManagerForNewCareer();
      game.state[profileKey] = {
        schema: 1,
        id: previous && previous.id ? previous.id : `manager-${Date.now()}`,
        firstName,
        lastName,
        nationality: String(data.get('nationality') || 'Россия'),
        age,
        qualification: String(data.get('qualification') || choices.qualification[0]),
        experience: String(data.get('experience') || choices.experience[0]),
        philosophy: String(data.get('philosophy') || choices.philosophy[0]),
        specialty: String(data.get('specialty') || choices.specialty[0]),
        avatarDataUrl,
        managerStatus: previous && previous.managerStatus ? previous.managerStatus : 'active',
        managerLog: previous && Array.isArray(previous.managerLog) ? previous.managerLog : [],
        lastBoardRequestDate: previous && previous.lastBoardRequestDate ? previous.lastBoardRequestDate : null,
        lastVacation: previous && previous.lastVacation ? previous.lastVacation : null,
        resignedAt: previous && previous.resignedAt ? previous.resignedAt : null,
        resignedClubName: previous && previous.resignedClubName ? previous.resignedClubName : null,
        createdAt: previous && previous.createdAt ? previous.createdAt : game.state.date,
        updatedAt: game.state.date
      };

      if (isNewCareerSetup) {
        try {
          // The manager profile is saved before the game opens club selection.
          localStorage.setItem(selectClubFlag, '1');
          localStorage.removeItem(createCareerFlag);
        } catch (storageError) {
          restorePreviousProfile(previous);
          errorBox.textContent = 'Не удалось подготовить выбор клуба. Проверь доступность хранилища и повтори сохранение.';
          return;
        }
      }

      if (!game.save()) {
        restorePreviousProfile(previous);
        if (isNewCareerSetup) {
          try {
            localStorage.removeItem(selectClubFlag);
            localStorage.setItem(createCareerFlag, '1');
          } catch (rollbackError) {}
        }
        errorBox.textContent = 'Не удалось сохранить профиль. Проверь свободное место в хранилище приложения.';
        return;
      }

      if (isNewCareerSetup) {
        window.location.reload();
        return;
      }
      renderProfile();
    });
  }

  function render() {
    const profile = stateProfile();
    if (profile && profile.firstName && profile.lastName) renderProfile();
    else renderForm(profile || {});
  }

  installManagerAdvanceGuard();

  if (isCreatingManagerForNewCareer()) {
    // Open the manager identity form immediately after a confirmed new career.
    activatePage();
  }

  console.info('TacticForge FM manager profile module loaded.');
})();
