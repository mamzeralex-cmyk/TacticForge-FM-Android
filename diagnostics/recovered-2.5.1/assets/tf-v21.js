(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const game = window.TFGame;
  const world = game && typeof game.getWorld === 'function' ? game.getWorld() : null;
  const nav = document.querySelector('.nav');
  const home = byId('page-home');
  if (!nav || !home || !world || !game) {
    console.error('TacticForge 2.1 UI: required game elements were not found.');
    return;
  }

  const icon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
  const navItems = {
    home: [icon('<path d="m3 10 9-7 9 7"/><path d="M5 9.5V21h14V9.5M9 21v-7h6v7"/>'), 'Главная'],
    clubs: [icon('<path d="M12 2.5 4.5 5.3v6.1c0 4.7 3.1 8.3 7.5 10.1 4.4-1.8 7.5-5.4 7.5-10.1V5.3L12 2.5Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/>'), 'Клубы и лиги'],
    squad: [icon('<circle cx="9" cy="8" r="3.2"/><path d="M2.8 20c.5-3.5 2.5-5.3 6.2-5.3s5.7 1.8 6.2 5.3"/><path d="M16 5.2a3.1 3.1 0 0 1 0 5.9M17.3 15c2.2.5 3.4 2.1 3.9 5"/>'), 'Футболисты'],
    calendar: [icon('<rect x="3" y="4.5" width="18" height="17" rx="2"/><path d="M7 2.5v4M17 2.5v4M3 9h18M7 13h3M14 13h3M7 17h3"/>'), 'Календарь'],
    table: [icon('<path d="M4 20V9M10 20V4M16 20v-7M22 20H2"/><path d="M2 9h4M8 4h4M14 13h4"/>'), 'Турнирная таблица'],
    transfers: [icon('<path d="M4 7h15l-3.5-3.5M20 17H5l3.5 3.5"/><path d="M19 7v4M5 17v-4"/>'), 'Трансферы'],
    save: [icon('<path d="M5 3h12l4 4v14H3V3h2Z"/><path d="M7 3v6h9V3M7 21v-7h10v7"/>'), 'Сохранение']
  };

  if (!nav.querySelector('.tf-nav-heading')) {
    const heading = document.createElement('div');
    heading.className = 'tf-nav-heading';
    heading.textContent = 'МЕНЮ МЕНЕДЖЕРА';
    nav.prepend(heading);
  }

  if (!nav.querySelector('.tf-nav-toggle')) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'tf-nav-toggle';
    toggle.innerHTML = '<span aria-hidden="true">›</span>';
    toggle.title = 'Развернуть или свернуть меню';
    toggle.setAttribute('aria-label', 'Развернуть или свернуть меню');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const expanded = document.body.classList.toggle('tf-nav-expanded');
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.querySelector('span').textContent = expanded ? '‹' : '›';
    });
    nav.prepend(toggle);
  }

  nav.querySelectorAll('button[data-page]').forEach((button) => {
    const key = button.dataset.page;
    const item = navItems[key];
    if (!item) return;
    button.innerHTML = `<span class="tf-nav-icon" aria-hidden="true">${item[0]}</span><span class="tf-nav-label">${item[1]}</span>`;
    button.title = item[1];
    button.setAttribute('aria-label', item[1]);
  });

  if (!nav.querySelector('.tf-nav-footer')) {
    const footer = document.createElement('div');
    footer.className = 'tf-nav-footer';
    footer.innerHTML = 'TACTICFORGE FM<br>MANAGER DESK · 2.5.0';
    nav.append(footer);
  }

  const intro = home.querySelector('.hero > div:first-child');
  if (intro && !intro.querySelector('.tf-crest')) {
    const crest = document.createElement('div');
    crest.className = 'tf-crest';
    crest.setAttribute('aria-label', 'Эмблема клуба');
    crest.textContent = 'TF';
    intro.prepend(crest);
  }

  const pill = home.querySelector('.hero .pill');
  if (pill) pill.textContent = 'КАРЬЕРА МЕНЕДЖЕРА · СЕЗОН';
  const nextEventButton = byId('nextEvent');
  const nextDayButton = byId('nextDay');
  if (nextEventButton) nextEventButton.textContent = 'К следующему матчу  →';
  if (nextDayButton) nextDayButton.textContent = 'Следующий день';

  const metrics = home.querySelector('.metrics');
  let summary = home.querySelector('.tf-summary-grid');
  if (!summary && metrics) {
    summary = document.createElement('div');
    summary.className = 'tf-summary-grid';
    summary.innerHTML = `
      <article class="tf-summary-card"><span class="tf-summary-label">БЮДЖЕТ КЛУБА</span><strong class="tf-summary-value" id="tf21-budget">—</strong><small class="tf-summary-note">Доступно на трансферы</small></article>
      <article class="tf-summary-card"><span class="tf-summary-label">СОСТАВ КОМАНДЫ</span><strong class="tf-summary-value" id="tf21-squad">—</strong><small class="tf-summary-note" id="tf21-squad-note">Футболисты основного клуба</small></article>
      <article class="tf-summary-card"><span class="tf-summary-label">СИЛА КЛУБА</span><strong class="tf-summary-value" id="tf21-strength">—</strong><small class="tf-summary-note" id="tf21-league">Текущий чемпионат</small></article>`;
    metrics.insertAdjacentElement('afterend', summary);
  }

  const events = byId('homeEvents');
  const eventsPanel = events && events.closest('.panel');
  let lower = home.querySelector('.tf-home-lower');
  if (!lower && eventsPanel) {
    lower = document.createElement('div');
    lower.className = 'tf-home-lower';
    eventsPanel.parentNode.insertBefore(lower, eventsPanel);
    lower.append(eventsPanel);
    const news = document.createElement('section');
    news.className = 'panel tf-news-panel';
    news.innerHTML = '<span class="tf-news-kicker">КЛУБНЫЙ ЦЕНТР</span><h2>Новости и дела клуба</h2><div id="tf21-news-list"></div>';
    lower.append(news);
  }

  const money = (value) => {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return '—';
    if (amount >= 1000000000) return `€${(amount / 1000000000).toFixed(2).replace('.', ',')} млрд`;
    if (amount >= 1000000) return `€${(amount / 1000000).toFixed(1).replace('.', ',')} млн`;
    return `€${Math.round(amount).toLocaleString('ru-RU')}`;
  };
  const safe = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const initials = (name) => String(name || 'TF').trim().split(/\s+/).slice(0, 3).map((part) => part[0] || '').join('').toUpperCase();

  function refreshDashboard() {
    const state = game.state;
    if (!state) return;
    const club = world.clubs.find((item) => item.id === state.managedClubId);
    if (!club) return;

    const crest = home.querySelector('.tf-crest');
    if (crest) crest.textContent = initials(club.shortName || club.name);

    const budget = byId('tf21-budget');
    if (budget) budget.textContent = money(state.cash);

    const squad = state.players.filter((player) => player.clubId === club.id);
    const squadValue = byId('tf21-squad');
    if (squadValue) squadValue.textContent = squad.length.toLocaleString('ru-RU');
    const squadNote = byId('tf21-squad-note');
    if (squadNote) {
      const averageAge = squad.length ? (squad.reduce((total, player) => total + Number(player.age || 0), 0) / squad.length) : 0;
      squadNote.textContent = squad.length ? `Средний возраст ${averageAge.toFixed(1).replace('.', ',')} года` : 'В клубе пока нет игроков';
    }

    const strength = byId('tf21-strength');
    if (strength) strength.textContent = `${club.strength} / 100`;
    const league = byId('tf21-league');
    if (league) league.textContent = `${club.league} · ${club.city}`;

    const badge = document.querySelector('.topmeta .badge');
    if (badge) badge.textContent = 'MANAGER DESK · 2.5.0';
    const footer = document.querySelector('.foot');
    if (footer) footer.textContent = 'TACTICFORGE FM 2.5.0 · ОФЛАЙН-КАРЬЕРА · СОХРАНЕНИЕ НА УСТРОЙСТВЕ';

    const newsList = byId('tf21-news-list');
    if (newsList) {
      const lastTransfer = Array.isArray(state.transferLog) && state.transferLog.length
        ? state.transferLog[state.transferLog.length - 1]
        : null;
      const windowStatus = byId('metricWindow')?.textContent || 'Неизвестно';
      const nextFixture = byId('nextFixture')?.innerText?.replace(/\s+/g, ' ').trim() || 'Календарь обновляется';
      const activityTitle = lastTransfer ? 'Последняя трансферная сделка' : 'Трансферная активность';
      const activityText = lastTransfer
        ? `${lastTransfer.player}: ${lastTransfer.from} → ${lastTransfer.to}. Сумма ${money(lastTransfer.fee)}.`
        : 'Пока нет завершённых сделок. Изучите рынок и подготовьте предложения.';
      newsList.innerHTML = `
        <article class="tf-news-item"><b>Ближайший матч</b><span>${safe(nextFixture)}</span></article>
        <article class="tf-news-item"><b>${safe(activityTitle)}</b><span>${safe(activityText)}</span></article>
        <article class="tf-news-item"><b>Трансферное окно</b><span>${safe(windowStatus)}. Бюджет клуба: ${safe(money(state.cash))}.</span></article>`;
    }
  }

  refreshDashboard();
  const watchedIds = ['welcome', 'clubSummary', 'topDate', 'topSeason', 'metricDate', 'metricWeek', 'metricPlayers', 'metricClubs', 'metricWindow', 'windowDates', 'nextFixture', 'homeEvents', 'saveInfo'];
  const observer = new MutationObserver(() => {
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(() => {
      refreshQueued = false;
      refreshDashboard();
    });
  });
  let refreshQueued = false;
  watchedIds.map(byId).filter(Boolean).forEach((element) => observer.observe(element, {
    childList: true, characterData: true, subtree: true
  }));
  window.addEventListener('storage', refreshDashboard);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshDashboard();
  });

  if (typeof game.selfTest === 'function') {
    const test = game.selfTest();
    if (!test.ok) console.warn('TacticForge career self-test reported issues:', test.errors);
    else console.info('TacticForge FM 2.5.0 UI connected to career engine:', test.clubs, 'clubs,', test.players, 'players.');
  }
})();
