(() => {
  'use strict';

  const game = window.TFGame;
  if (!game || !game.state || typeof game.save !== 'function') {
    console.error('TacticForge Inbox: career engine is unavailable.');
    return;
  }

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const clamp = (value, min = 0, max = 100) => Math.max(min, Math.min(max, Number(value) || 0));
  const dateLabel = (date) => new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
  const addOneDay = (date) => {
    const value = new Date(`${date}T12:00:00Z`);
    value.setUTCDate(value.getUTCDate() + 1);
    return value.toISOString().slice(0, 10);
  };
  const addDays = (date, days) => {
    const value = new Date(String(date || '').slice(0, 10) + 'T12:00:00Z');
    if (Number.isNaN(value.getTime())) return String(date || '');
    value.setUTCDate(value.getUTCDate() + Math.max(0, Math.round(Number(days) || 0)));
    return value.toISOString().slice(0, 10);
  };
  const hash = (value) => {
    let result = 2166136261;
    const text = String(value);
    for (let index = 0; index < text.length; index += 1) {
      result = Math.imul(result ^ text.charCodeAt(index), 16777619);
    }
    return result >>> 0;
  };

  let activeFilter = 'all';
  let activeCategory = 'all';
  let searchQuery = '';
  let selectedId = null;
  let lastRenderedUnread = -1;
  let pendingWelcomeNotification = false;

  function waitingForNewCareerSetup() {
    try {
      return window.localStorage.getItem('tf_new_career_create_manager') === '1' ||
        window.localStorage.getItem('tf_new_career_select_club') === '1';
    } catch (error) {
      // Fail closed: never attach first-career messages to the default club
      // when the app cannot determine whether setup is still in progress.
      return true;
    }
  }

  function currentState() {
    return game.state;
  }

  function socialData(state) {
    if (!state.tfSocial || typeof state.tfSocial !== 'object') {
      state.tfSocial = {};
    }
    const social = state.tfSocial;
    if (!social.relationships || typeof social.relationships !== 'object') social.relationships = {};
    if (!social.playerMorale || typeof social.playerMorale !== 'object') social.playerMorale = {};
    if (!Array.isArray(social.shortlist)) social.shortlist = [];
    if (!Number.isFinite(Number(social.boardConfidence))) social.boardConfidence = 60;
    if (!Number.isFinite(Number(social.managerReputation))) social.managerReputation = 50;
    return social;
  }

  function addMessage(state, data) {
    if (!Array.isArray(state.tfInbox)) state.tfInbox = [];
    state.tfInboxSeq = (Number(state.tfInboxSeq) || 0) + 1;
    const requiresAction = data.requiresAction !== false;
    const message = {
      id: `tf-msg-${state.date}-${state.tfInboxSeq}`,
      date: state.date,
      type: data.type || 'club',
      sender: data.sender || 'Клуб',
      role: data.role || 'Сообщение',
      subject: data.subject || 'Новое сообщение',
      body: data.body || '',
      personId: data.personId || null,
      targetPlayerId: data.targetPlayerId || null,
      transferOfferId: data.transferOfferId || null,
      relatedPage: data.relatedPage || null,
      sourceId: data.sourceId || null,
      category: data.category || categoryForMessage(data),
      priority: data.priority || 'normal',
      requiresAction,
      responseDueDate: data.responseDueDate || (requiresAction ? addDays(state.date, data.responseDays || (data.priority === 'high' ? 5 : 7)) : ''),
      taskStatus: requiresAction ? 'pending' : 'none',
      starred: Boolean(data.starred),
      archived: Boolean(data.archived),
      promiseId: data.promiseId || null,
      createdPromiseId: null,
      isPromiseReminder: Boolean(data.isPromiseReminder),
      unread: true,
      repliedAt: null,
      selectedReply: null,
      responses: [],
      options: Array.isArray(data.options) ? data.options : []
    };
    state.tfInbox.push(message);
    if (state.tfInbox.length > 240) state.tfInbox.splice(0, state.tfInbox.length - 240);
    return message;
  }

  function seedInbox(state) {
    const world = game.getWorld();
    const club = (world.clubs || []).find((item) => item.id === state.managedClubId);
    const squad = (state.players || [])
      .filter((player) => player.clubId === state.managedClubId)
      .sort((a, b) => Number(b.ca || 0) - Number(a.ca || 0));
    const leader = squad[0] || null;

    addMessage(state, {
      type: 'club', sender: 'Совет директоров', role: club ? club.name : 'Руководство клуба',
      subject: 'Добро пожаловать в клуб', priority: 'high',
      body: `Добро пожаловать в ${club ? club.name : 'наш клуб'}! Мы рады начать совместную работу. Хотим видеть понятный план развития команды: объединить раздевалку, выстроить стиль игры и постепенно добиваться результата. Ждём вашего ответа.`,
      options: [
        { label: 'Принимаю ответственность', reply: 'Я принимаю ответственность. Сделаю всё, чтобы команда двигалась вперёд.', effect: { relationship: 4, board: 5, reputation: 2 } },
        { label: 'Давайте обсудим реалистичные цели', reply: 'Хочу согласовать реалистичные цели и ресурсы. Так мы избежим пустых обещаний.', effect: { relationship: 2, board: 1, reputation: 1 } },
        { label: 'Мне нужно время на оценку состава', reply: 'Сначала я внимательно оценю состав и инфраструктуру, после чего представлю план.', effect: { relationship: 1, board: -1, reputation: 1 } }
      ]
    });

    addMessage(state, {
      type: 'player', sender: leader ? leader.name : 'Лидер команды', role: 'Игрок первой команды',
      personId: leader ? leader.id : null,
      subject: 'Разговор о команде',
      body: `${leader ? `${leader.name}, ` : ''}тренер, ребята хотят понимать, какой футбол мы будем строить. Нам важно чувствовать, что у команды есть общий план и что каждый знает свою роль.`,
      options: [
        { label: 'Объяснить свою философию', reply: 'Мы будем работать как единая команда. Я объясню каждому его роль и буду открыт к разговору.', effect: { relationship: 5, morale: 6, reputation: 1 } },
        { label: 'Пусть всё решает работа', reply: 'Слова важны, но место в составе и доверие нужно подтверждать работой.', effect: { relationship: 1, morale: 2, reputation: 1 } },
        { label: 'Потребовать дисциплины', reply: 'Сначала дисциплина и полная самоотдача. Тогда мы сможем чего-то добиться.', effect: { relationship: -2, morale: -1, reputation: 0 } }
      ]
    });

    addMessage(state, {
      type: 'scout', sender: 'Скаутский отдел', role: 'Отчёт по составу',
      subject: 'Первичный анализ команды',
      body: 'Мы начинаем оценку состава и рынка. Предлагаем определить приоритетные позиции, а затем подготовить список футболистов для наблюдения. Пока это предварительная рекомендация, а не готовое трансферное предложение.',
      options: [
        { label: 'Подготовьте список по слабым позициям', reply: 'Сначала оцените слабые позиции нашего состава и подготовьте список кандидатов.', effect: { relationship: 3, reputation: 1 } },
        { label: 'Ищите молодых игроков с потенциалом', reply: 'Сделайте акцент на молодых футболистах с хорошим потенциалом.', effect: { relationship: 2, reputation: 1 } },
        { label: 'Пока сосредоточьтесь на нашей команде', reply: 'Пока не расширяем поиск. Сначала хочу разобраться с теми, кто уже есть в клубе.', effect: { relationship: 1 } }
      ]
    });

    addMessage(state, {
      type: 'club', sender: 'Совет директоров', role: club ? club.name : 'Руководство клуба',
      subject: 'Первые задачи на сезон', priority: 'high',
      body: 'На старте мы хотим согласовать рабочие приоритеты. Оцените сильные и слабые стороны состава, определите основной стиль игры и подготовьте план развития команды. Отдельно просим уделить внимание атмосфере в раздевалке и перспективным молодым футболистам. Какой курс вы выбираете?',
      options: [
        { label: 'Сделать упор на результат', reply: 'Главный приоритет — конкурентоспособная команда и результат в каждом матче. При этом будем сохранять разумный баланс развития.', effect: { relationship: 3, board: 4, reputation: 2 } },
        { label: 'Баланс результата и развития', reply: 'Будем строить устойчивую команду: добиваться результата, развивать игроков и постепенно усиливать состав.', effect: { relationship: 4, board: 3, reputation: 2 }, promise: { title: 'Представить руководству план работы команды', dueDays: 21, category: 'management', kind: 'board-plan' } },
        { label: 'Приоритет — молодые игроки', reply: 'Хочу уделить особое внимание развитию молодых футболистов и формированию команды на перспективу.', effect: { relationship: 2, board: 1, reputation: 3 } }
      ]
    });

    state.tfInboxInitialized = true;
    state.tfInboxLastDate = state.date;
  }

  function ensureState() {
    const state = currentState();
    if (!state) return null;
    if (!Array.isArray(state.tfInbox)) state.tfInbox = [];
    if (!Array.isArray(state.tfInboxPromises)) state.tfInboxPromises = [];
    socialData(state);
    if (!Number.isInteger(Number(state.tfInboxSeq))) state.tfInboxSeq = state.tfInbox.length;
    state.tfInbox.forEach((message) => {
      if (!message || typeof message !== 'object') return;
      if (!message.category) message.category = categoryForMessage(message);
      if (typeof message.starred !== 'boolean') message.starred = false;
      if (typeof message.archived !== 'boolean') message.archived = false;
      if (message.requiresAction !== false && !message.repliedAt) message.archived = false;
      if (!message.responseDueDate && message.requiresAction && !message.repliedAt) message.responseDueDate = addDays(message.date || state.date, 7);
      if (message.repliedAt) message.taskStatus = 'completed';
      else if (message.requiresAction && message.responseDueDate && String(state.date) > String(message.responseDueDate)) message.taskStatus = 'overdue';
      else if (message.requiresAction) message.taskStatus = 'pending';
    });
    let seededNow = false;
    if (!state.tfInboxInitialized && !waitingForNewCareerSetup()) {
      // The first inbox is seeded only after the player has selected the actual club.
      seedInbox(state);
      seededNow = true;
    }
    if (!state.tfInboxLastDate) state.tfInboxLastDate = state.date;
    const externalMessagesAdded = syncExternalTransferMessages(state);
    if (seededNow || externalMessagesAdded) {
      game.save();
      if (seededNow) pendingWelcomeNotification = true;
    }
    return state;
  }

  function getClub(state) {
    return (game.getWorld().clubs || []).find((club) => club.id === state.managedClubId) || null;
  }

  function randomPlayer(state, salt) {
    const squad = (state.players || []).filter((player) => player.clubId === state.managedClubId && !player.retired);
    if (!squad.length) return null;
    return squad[hash(`${state.managedClubId}:${salt}`) % squad.length];
  }

  function addPlayerConversation(state, date) {
    const player = randomPlayer(state, date);
    if (!player) return;
    const variation = hash(`${date}:player-message`) % 3;
    const topics = [
      {
        subject: 'Хочу обсудить свою роль',
        body: `${player.name}: Тренер, я хотел бы поговорить о своей роли в команде. Мне важно понимать, на что мне обратить внимание и как заслужить больше доверия.`,
        options: [
          { label: 'Обещать шанс', reply: 'Я вижу твои старания. Продолжай работать, и я обязательно дам тебе возможность проявить себя.', effect: { relationship: 5, morale: 7, reputation: 1 }, promise: { title: 'Вернуться к разговору об игровой роли', dueDays: 14, category: 'players', kind: 'player-role-review' } },
          { label: 'Поставить конкретные задачи', reply: 'Сосредоточься на тренировках и выполнении тактических задач. Вернёмся к разговору позже.', effect: { relationship: 2, morale: 3, reputation: 1 } },
          { label: 'Жёстко обозначить конкуренцию', reply: 'В команде высокая конкуренция. Никто не получит место только по просьбе.', effect: { relationship: -3, morale: -5, reputation: 0 } }
        ]
      },
      {
        subject: 'Нужна обратная связь',
        body: `${player.name}: Мне хотелось бы получить честную оценку моей игры и понять, что я могу улучшить. Я готов работать над своими недостатками.`,
        options: [
          { label: 'Поддержать игрока', reply: 'Я ценю твоё отношение. У тебя есть качества, которые нужны команде. Продолжай развиваться.', effect: { relationship: 5, morale: 6, reputation: 1 } },
          { label: 'Назвать зоны роста', reply: 'Есть над чем работать. Мы разберём твои сильные стороны и ошибки на тренировке.', effect: { relationship: 3, morale: 2, reputation: 1 } },
          { label: 'Пусть доказывает на поле', reply: 'Ответ ты можешь дать только своей игрой. Покажи, что готов конкурировать.', effect: { relationship: 0, morale: -1 } }
        ]
      },
      {
        subject: 'Разговор о настроении в раздевалке',
        body: `${player.name}: В команде сейчас много ожиданий. Думаю, нам поможет короткое собрание, чтобы все понимали общий курс.`,
        options: [
          { label: 'Провести собрание', reply: 'Хорошая мысль. Соберём команду и ещё раз проговорим наши цели.', effect: { relationship: 4, morale: 5, reputation: 1 } },
          { label: 'Обсудить лично', reply: 'Давай сначала поговорим лично, а потом решим, нужно ли общее собрание.', effect: { relationship: 3, morale: 2 } },
          { label: 'Не отвлекаться от работы', reply: 'Сейчас важнее сосредоточиться на тренировках и подготовке к матчу.', effect: { relationship: -1, morale: -1 } }
        ]
      }
    ];
    const topic = topics[variation];
    addMessage(state, {
      type: 'player', sender: player.name, role: 'Футболист первой команды', personId: player.id,
      subject: topic.subject, body: topic.body, options: topic.options
    });
  }

  function addBoardMessage(state) {
    const club = getClub(state);
    if (!club) return;
    const table = state.standings && state.standings[club.leagueId] ? state.standings[club.leagueId][club.id] : null;
    const points = table ? Number(table.pts || 0) : 0;
    const played = table ? Number(table.played || 0) : 0;
    addMessage(state, {
      type: 'club', sender: 'Совет директоров', role: club.name,
      subject: 'Оценка работы команды', priority: 'high',
      body: `Хотим обсудить текущий ход сезона. На данный момент в чемпионате сыграно ${played} матчей, команда набрала ${points} очков. Нам важно понимать, как вы оцениваете ситуацию и какие шаги планируете предпринять.`,
      options: [
        { label: 'Взять ответственность', reply: 'Я отвечаю за результат. Продолжим работу и постараемся улучшить положение команды.', effect: { relationship: 4, board: 5, reputation: 2 } },
        { label: 'Попросить время', reply: 'Команде нужно время, чтобы привыкнуть к требованиям. Прошу оценивать работу на дистанции.', effect: { relationship: 1, board: 1, reputation: 1 } },
        { label: 'Попросить поддержку', reply: 'Для следующего шага нам понадобятся дополнительные ресурсы и поддержка руководства.', effect: { relationship: 0, board: -1, reputation: 0 } }
      ]
    });
  }

  function addStaffMessage(state, date) {
    const types = [
      {
        sender: 'Тренерский штаб', role: 'Помощник главного тренера', subject: 'Предложение по подготовке',
        body: 'Мы хотим согласовать ближайший тренировочный цикл. Предлагаем уделить больше внимания сыгранности и пониманию командных перемещений.',
        options: [
          { label: 'Согласовать план', reply: 'Согласен. Подготовьте план и объясните команде задачи на ближайшую неделю.', effect: { relationship: 3, reputation: 1 } },
          { label: 'Сделать упор на тактику', reply: 'Главный приоритет сейчас тактическая дисциплина. Скорректируйте план в эту сторону.', effect: { relationship: 2, reputation: 1 } },
          { label: 'Оставить текущий курс', reply: 'Пока не меняем план. Сначала оценим результаты текущей работы.', effect: { relationship: 1 } }
        ]
      },
      {
        type: 'medical',
        sender: 'Медицинский штаб', role: 'Медицинский отдел', subject: 'Рекомендации по восстановлению',
        body: 'Напоминаем, что нагрузку команды важно планировать разумно. Предлагаем регулярно оценивать усталость футболистов и не перегружать игроков дополнительной работой.',
        options: [
          { label: 'Поддержать рекомендации', reply: 'Согласен. Здоровье игроков важнее лишней нагрузки. Учитывайте восстановление при подготовке.', effect: { relationship: 4, reputation: 1 } },
          { label: 'Соблюдать баланс', reply: 'Найдём баланс между восстановлением и интенсивностью тренировок.', effect: { relationship: 2, reputation: 1 } },
          { label: 'Потребовать максимальной готовности', reply: 'Нам нужна высокая готовность команды, но не допускайте неоправданного риска.', effect: { relationship: 0 } }
        ]
      }
    ];
    const item = types[hash(`${date}:staff-message`) % types.length];
    addMessage(state, { type: 'staff', ...item });
  }

  function addScoutMessage(state, date) {
    const world = game.getWorld();
    const candidates = (state.players || []).filter((player) => player.clubId !== state.managedClubId && player.listed && !player.retired);
    const candidate = candidates.length ? candidates[hash(`${date}:scout-target`) % candidates.length] : null;
    const club = getClub(state);
    addMessage(state, {
      type: 'scout', sender: 'Скаутский отдел', role: 'Отчёт по рынку',
      subject: candidate ? `Кандидат для наблюдения: ${candidate.name}` : 'Обновление скаутинга',
      targetPlayerId: candidate ? candidate.id : null,
      body: candidate
        ? `Мы рекомендуем обратить внимание на ${candidate.name} из клуба ${candidate.clubName}. Игрок выставлен на трансфер. Это предварительная рекомендация: перед любыми переговорами потребуется полноценная оценка.`
        : `Мы продолжаем изучать рынок и искать футболистов, которые могут усилить ${club ? club.name : 'нашу команду'}. Предлагаем уточнить приоритетные позиции.`,
      options: [
        { label: 'Добавить в список наблюдения', reply: 'Добавьте кандидата в список наблюдения и подготовьте более подробный отчёт.', effect: { relationship: 3, reputation: 1 }, watch: Boolean(candidate) },
        { label: 'Продолжайте поиск', reply: 'Продолжайте поиск и предлагайте только тех, кто действительно подходит нашей философии.', effect: { relationship: 2, reputation: 1 } },
        { label: 'Сейчас не приоритет', reply: 'Пока сосредоточимся на текущем составе. К этому вопросу вернёмся позже.', effect: { relationship: 0 } }
      ]
    });
  }

  function addRivalMessage(state, date) {
    const world = game.getWorld();
    const club = getClub(state);
    const rivals = (world.clubs || []).filter((item) => item.id !== state.managedClubId && (!club || item.leagueId === club.leagueId));
    if (!rivals.length) return;
    const rival = rivals[hash(`${date}:rival`) % rivals.length];
    addMessage(state, {
      type: 'other', sender: rival.name, role: 'Представитель другого клуба',
      subject: 'Контакт от другого клуба',
      body: `Представитель ${rival.name} предлагает поддерживать контакт между клубами и готов обсуждать возможное сотрудничество в будущем. Пока это предварительный разговор, не официальное трансферное предложение.`,
      options: [
        { label: 'Открыт к сотрудничеству', reply: 'Мы открыты к профессиональному диалогу. Будем рады обсудить конкретные предложения.', effect: { relationship: 4, reputation: 1 } },
        { label: 'Сначала конкретика', reply: 'Готовы рассмотреть конкретное предложение, когда оно появится.', effect: { relationship: 2 } },
        { label: 'Отказаться от контакта', reply: 'Спасибо за обращение, но сейчас мы не заинтересованы в сотрудничестве.', effect: { relationship: -2 } }
      ]
    });
  }

  function addMatchMessage(state, match) {
    const club = getClub(state);
    if (!club) return;
    const home = (state.clubs || []).find((item) => item.id === match.homeId);
    const away = (state.clubs || []).find((item) => item.id === match.awayId);
    if (!home || !away) return;
    const isHome = match.homeId === state.managedClubId;
    const scored = Number(isHome ? match.homeGoals : match.awayGoals);
    const conceded = Number(isHome ? match.awayGoals : match.homeGoals);
    const opponent = isHome ? away.name : home.name;
    const result = scored > conceded ? 'победу' : scored < conceded ? 'поражение' : 'ничью';
    const won = scored > conceded;
    const drew = scored === conceded;
    const title = won ? 'Команда благодарит за результат' : drew ? 'Реакция команды на матч' : 'Команде нужна поддержка';
    addMessage(state, {
      type: 'player', sender: 'Командный чат', role: 'Реакция после матча',
      subject: title, priority: won ? 'normal' : 'high',
      body: `После матча с ${opponent} команда получила ${result} со счётом ${scored}:${conceded}. Игроки ждут вашей реакции и хотят понимать, как двигаться дальше.`,
      options: won ? [
        { label: 'Похвалить команду', reply: 'Отличная работа. Сегодня мы добились результата вместе. Продолжаем в том же духе.', effect: { relationship: 4, morale: 5, reputation: 2 } },
        { label: 'Сразу думать о следующем матче', reply: 'Порадоваться можно, но завтра начинаем готовиться к следующей игре.', effect: { relationship: 1, morale: 1, reputation: 1 } },
        { label: 'Указать на ошибки', reply: 'Результат хороший, но ошибки никуда не исчезли. Разберём их на тренировке.', effect: { relationship: 0, morale: -1, reputation: 1 } }
      ] : drew ? [
        { label: 'Поблагодарить за борьбу', reply: 'Спасибо за самоотдачу. Есть над чем работать, но мы движемся вперёд.', effect: { relationship: 3, morale: 3, reputation: 1 } },
        { label: 'Требовать большего', reply: 'Мы должны лучше использовать свои возможности. В следующий раз нужна победа.', effect: { relationship: 0, morale: -2, reputation: 1 } },
        { label: 'Разобрать игру спокойно', reply: 'Без эмоций разберём матч и поймём, что нужно изменить.', effect: { relationship: 2, morale: 1, reputation: 1 } }
      ] : [
        { label: 'Взять ответственность на себя', reply: 'Ответственность за результат лежит на мне. Мы вместе разберём ошибки и исправим их.', effect: { relationship: 5, morale: 5, reputation: 2, board: 1 } },
        { label: 'Потребовать реакции', reply: 'Такой результат нас не устраивает. От каждого жду правильной реакции на тренировках.', effect: { relationship: -1, morale: -3, reputation: 1 } },
        { label: 'Поддержать игроков', reply: 'Не опускаем головы. Один матч не определяет весь сезон. Держимся вместе.', effect: { relationship: 4, morale: 6, reputation: 1 } }
      ]
    });
  }

  function processCareerDate(state, date) {
    const fixtures = Object.values(state.schedule || {}).flat().filter((match) =>
      match.date === date && match.played && (match.homeId === state.managedClubId || match.awayId === state.managedClubId)
    );
    fixtures.forEach((match) => addMatchMessage(state, match));
    const roll = hash(`${date}:${state.managedClubId}:inbox`) % 100;
    if (roll < 3) addPlayerConversation(state, date);
    else if (roll < 6) addStaffMessage(state, date);
    else if (roll < 8) addBoardMessage(state);
    else if (roll < 11) addScoutMessage(state, date);
    else if (roll < 13) addRivalMessage(state, date);
    processManagerPromises(state, date);
    refreshMessageTaskStatuses(state, date);
    syncExternalTransferMessages(state);
  }

  const CATEGORY_LABELS = {
    all: 'Все категории',
    management: 'Руководство',
    players: 'Игроки',
    staff: 'Тренерский штаб',
    medical: 'Медицина',
    scouting: 'Скаутинг',
    transfers: 'Трансферы',
    other: 'Другие'
  };

  function categoryForMessage(message) {
    const allowed = Object.keys(CATEGORY_LABELS);
    const explicit = String(message && message.category || '').toLowerCase();
    if (explicit && allowed.includes(explicit) && explicit !== 'all') return explicit;
    const type = String(message && message.type || '').toLowerCase();
    if (type === 'medical') return 'medical';
    if (type === 'transfer') return 'transfers';
    if (type === 'player') return 'players';
    if (type === 'club') return 'management';
    if (type === 'scout') return 'scouting';
    if (type === 'staff') {
      const text = [message.sender, message.role, message.subject, message.body].join(' ').toLowerCase();
      return /(медицин|восстанов|травм|физиотерап)/i.test(text) ? 'medical' : 'staff';
    }
    return 'other';
  }

  function refreshMessageTaskStatuses(state, date) {
    (state.tfInbox || []).forEach((message) => {
      if (!message || !message.requiresAction) return;
      if (message.repliedAt) message.taskStatus = 'completed';
      else if (message.responseDueDate && String(date) > String(message.responseDueDate)) message.taskStatus = 'overdue';
      else message.taskStatus = 'pending';
    });
  }

  function createManagerPromise(state, message, data) {
    if (!data || !message || message.createdPromiseId) return null;
    if (!Array.isArray(state.tfInboxPromises)) state.tfInboxPromises = [];
    const dueDays = Math.max(2, Math.min(90, Math.round(Number(data.dueDays) || 14)));
    const promise = {
      id: 'tf-promise-' + message.id,
      kind: String(data.kind || 'manager-follow-up'),
      title: String(data.title || 'Вернуться к договорённости'),
      category: data.category || categoryForMessage(message),
      playerId: message.personId || message.targetPlayerId || null,
      sender: message.sender,
      sourceMessageId: message.id,
      createdAt: state.date,
      dueDate: addDays(state.date, dueDays),
      status: 'pending',
      reminderSentAt: '',
      extensionCount: 0
    };
    state.tfInboxPromises.push(promise);
    message.createdPromiseId = promise.id;
    return promise;
  }

  function resolvePromiseAction(state, message, action, extendDays) {
    if (!message || !message.promiseId || !Array.isArray(state.tfInboxPromises)) return false;
    const promise = state.tfInboxPromises.find((item) => item.id === message.promiseId);
    if (!promise || promise.status === 'completed') return false;
    if (action === 'complete') {
      promise.status = 'completed';
      promise.completedAt = state.date;
      promise.reminderSentAt = '';
      return true;
    }
    if (action === 'extend' && Number(promise.extensionCount) < 2) {
      promise.extensionCount = (Number(promise.extensionCount) || 0) + 1;
      promise.status = 'pending';
      promise.dueDate = addDays(state.date, Math.max(3, Math.min(21, Number(extendDays) || 7)));
      promise.reminderSentAt = '';
      return true;
    }
    return false;
  }

  function processManagerPromises(state, date) {
    if (!Array.isArray(state.tfInboxPromises)) state.tfInboxPromises = [];
    state.tfInboxPromises.forEach((promise) => {
      if (!promise || promise.status !== 'pending' || promise.reminderSentAt || String(date) < String(promise.dueDate)) return;
      const player = promise.playerId && (state.players || []).find((item) => item.id === promise.playerId);
      const isPlayerPromise = promise.category === 'players' || promise.category === 'medical';
      const options = [
        { label: 'Обещание выполнено', reply: 'Я выполнил договорённость: ' + promise.title + '. Прошу зафиксировать результат.', effect: { relationship: 2, morale: 3, board: 2, reputation: 1 }, promiseAction: 'complete' }
      ];
      if (Number(promise.extensionCount) < 2) options.push({
        label: 'Нужно ещё время',
        reply: 'Мне нужно немного больше времени. Я не снимаю с себя обязательство и вернусь к нему в ближайшее время.',
        effect: { relationship: -1, morale: -1, board: -1 },
        promiseAction: 'extend',
        extendDays: 7
      });
      const reminder = addMessage(state, {
        type: isPlayerPromise ? 'player' : 'club',
        category: promise.category,
        sender: isPlayerPromise ? (player ? player.name : promise.sender || 'Футболист') : 'Совет директоров',
        role: 'Контроль договорённости',
        subject: 'Срок договорённости: ' + promise.title,
        body: 'Ранее вы взяли на себя обязательство: «' + promise.title + '». Срок наступил. Отметьте выполнение или перенесите срок, чтобы договорённость оставалась под контролем.',
        personId: promise.playerId || null,
        priority: 'high',
        responseDays: 5,
        requiresAction: true,
        promiseId: promise.id,
        isPromiseReminder: true,
        options
      });
      reminder.date = date;
      reminder.responseDueDate = addDays(date, 5);
      promise.status = 'overdue';
      promise.reminderSentAt = date;
    });
  }

  function formatInboxMoney(value) {
    const amount = Math.round(Number(value) || 0);
    return amount > 0 ? amount.toLocaleString('ru-RU') + ' €' : 'без трансферной суммы';
  }

  function syncExternalTransferMessages(state) {
    if (!state || !Array.isArray(state.tfInbox)) return false;
    if (!Array.isArray(state.transferOffers)) state.transferOffers = [];
    if (!Array.isArray(state.transferLog)) state.transferLog = [];
    let changed = false;
    const managedId = String(state.managedClubId || '');
    state.transferOffers.forEach((offer, index) => {
      if (!offer || offer.status !== 'incoming' || String(offer.toClubId || '') !== managedId) return;
      const sourceId = 'transfer-offer:' + String(offer.id || (offer.playerId + ':' + offer.date + ':' + index));
      if (state.tfInbox.some((message) => message.sourceId === sourceId)) return;
      const player = (state.players || []).find((item) => item.id === offer.playerId);
      const playerName = offer.playerName || (player && player.name) || 'Футболист';
      const message = addMessage(state, {
        type: 'transfer',
        category: 'transfers',
        sender: offer.fromClub || 'Другой клуб',
        role: 'Входящее трансферное предложение',
        subject: 'Предложение по игроку: ' + playerName,
        body: (offer.fromClub || 'Другой клуб') + ' направил официальное предложение за ' + playerName + ' на сумму ' + formatInboxMoney(offer.fee) + '. Откройте трансферный центр, чтобы изучить условия и принять решение.',
        priority: 'high',
        requiresAction: false,
        responseDays: 0,
        transferOfferId: offer.id || null,
        targetPlayerId: offer.playerId || null,
        relatedPage: 'transfers',
        sourceId
      });
      message.date = offer.date || state.date;
      changed = true;
    });

    if (!Number.isInteger(state.tfInboxTransferLogCursor)) state.tfInboxTransferLogCursor = state.transferLog.length;
    const start = Math.max(0, Math.min(state.transferLog.length, state.tfInboxTransferLogCursor));
    const club = getClub(state);
    state.transferLog.slice(start).forEach((item) => {
      if (!item) return;
      const involvesManagedClub = String(item.fromClubId || '') === managedId ||
        String(item.toClubId || '') === managedId ||
        Boolean(club && (item.from === club.name || item.to === club.name));
      if (!involvesManagedClub) return;
      const sourceId = 'transfer-log:' + [item.date, item.playerId || item.player, item.type, item.fromClubId, item.toClubId].join(':');
      if (state.tfInbox.some((message) => message.sourceId === sourceId)) return;
      const departed = String(item.fromClubId || '') === managedId || Boolean(club && item.from === club.name);
      const message = addMessage(state, {
        type: 'transfer',
        category: 'transfers',
        sender: 'Трансферный отдел',
        role: 'Завершённая трансферная операция',
        subject: (departed ? 'Игрок покинул клуб: ' : 'Новое приобретение: ') + (item.player || 'Футболист'),
        body: (item.player || 'Футболист') + ': ' + (item.from || 'Неизвестный клуб') + ' → ' + (item.to || 'Неизвестный клуб') + '. Тип операции: ' + (item.type || 'Трансфер') + '. Сумма: ' + formatInboxMoney(item.fee) + '.',
        requiresAction: false,
        relatedPage: 'transfers',
        sourceId
      });
      message.date = item.date || state.date;
      changed = true;
    });
    state.tfInboxTransferLogCursor = state.transferLog.length;
    return changed;
  }

  function visibleMessages(state, filter, category, query) {
    const folder = filter || 'all';
    const categoryKey = category || 'all';
    const needle = String(query || '').trim().toLocaleLowerCase('ru-RU');
    return (state.tfInbox || []).filter((message) => {
      if (!message) return false;
      if (folder === 'archive' ? !message.archived : message.archived) return false;
      if (folder === 'unread' && !message.unread) return false;
      if (folder === 'tasks' && (!message.requiresAction || message.repliedAt)) return false;
      if (folder === 'important' && !message.starred) return false;
      if (folder === 'new') {
        const age = (Date.parse(String(state.date).slice(0, 10) + 'T12:00:00Z') - Date.parse(String(message.date).slice(0, 10) + 'T12:00:00Z')) / 86400000;
        if (!(age >= 0 && age <= 7)) return false;
      }
      if (categoryKey !== 'all' && categoryForMessage(message) !== categoryKey) return false;
      if (needle) {
        const haystack = [message.sender, message.role, message.subject, message.body].join(' ').toLocaleLowerCase('ru-RU');
        if (!haystack.includes(needle)) return false;
      }
      return true;
    }).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
  }

  function setMessageFlag(messageId, flag, value) {
    const state = ensureState();
    const message = state && state.tfInbox.find((item) => item.id === messageId);
    if (!message || !['starred', 'archived'].includes(flag)) return false;
    const nextValue = typeof value === 'boolean' ? value : !message[flag];
    if (flag === 'archived' && nextValue && message.requiresAction !== false && !message.repliedAt) return false;
    message[flag] = nextValue;
    game.save();
    renderPortal();
    return true;
  }

  function formatSenderKey(message) {
    return message.personId ? `player:${message.personId}` : `${message.type}:${message.sender}`;
  }

  function applyEffects(state, message, effect = {}) {
    const social = socialData(state);
    const key = formatSenderKey(message);
    social.relationships[key] = clamp((Number(social.relationships[key]) || 50) + (Number(effect.relationship) || 0));
    social.managerReputation = clamp(social.managerReputation + (Number(effect.reputation) || 0));
    if (message.type === 'club') social.boardConfidence = clamp(social.boardConfidence + (Number(effect.board) || 0));
    if (message.personId) {
      const current = Number(social.playerMorale[message.personId]);
      social.playerMorale[message.personId] = clamp((Number.isFinite(current) ? current : 60) + (Number(effect.morale) || 0));
    }
    if (effect.watch && message.targetPlayerId && !social.shortlist.includes(message.targetPlayerId)) {
      social.shortlist.push(message.targetPlayerId);
    }
  }

  function reactionText(message, tone) {
    if (tone > 0) {
      if (message.type === 'player') return 'Спасибо, тренер. Для меня важно понимать, что вы нам доверяете. Буду работать ещё усерднее.';
      if (message.type === 'club') return 'Принято. Нам важно видеть последовательный план и готовность отвечать за решения.';
      return 'Спасибо за ответ. Мы учтём вашу позицию и продолжим работу.';
    }
    if (tone < 0) {
      if (message.type === 'player') return 'Я услышал вас, тренер. Надеюсь, мы ещё сможем спокойно вернуться к этому разговору.';
      if (message.type === 'club') return 'Мы приняли к сведению вашу позицию. Рассчитываем увидеть подтверждение делом.';
      return 'Понял. Жаль, что мы не пришли к общему мнению.';
    }
    return 'Понял вашу позицию. Спасибо за ответ. Будем держать связь.';
  }

  function finishReply(message, replyText, effect, tone, optionLabel, promiseData, promiseAction, extendDays) {
    const state = ensureState();
    if (!state || message.repliedAt) return;
    applyEffects(state, message, effect);
    if (promiseData) createManagerPromise(state, message, promiseData);
    if (promiseAction) resolvePromiseAction(state, message, promiseAction, extendDays);
    message.unread = false;
    message.repliedAt = state.date;
    message.taskStatus = 'completed';
    message.selectedReply = optionLabel || 'Собственный ответ';
    message.responses = [
      { from: 'Вы', role: 'Главный тренер', text: replyText, date: state.date },
      { from: message.sender, role: message.role, text: reactionText(message, tone), date: state.date }
    ];
    game.save();
    activeFilter = 'all';
    renderPortal();
  }

  function classifyText(text) {
    const value = String(text || '').toLocaleLowerCase('ru-RU');
    const negative = /(позор|провал|уволю|увольн|уходи|не нужен|не устраива|бесполез|разочарован|виноват|продам)/i.test(value);
    const positive = /(поддерж|верю|довер|шанс|спасибо|соглас|обсуд|помог|постара|ценю|вместе|развива|продолж)/i.test(value);
    if (negative) return -1;
    if (positive) return 1;
    return 0;
  }

  function effectFromTone(message, tone) {
    if (message.type === 'player') return { relationship: tone > 0 ? 3 : tone < 0 ? -4 : 1, morale: tone > 0 ? 4 : tone < 0 ? -5 : 1, reputation: tone > 0 ? 1 : 0 };
    if (message.type === 'club') return { relationship: tone > 0 ? 3 : tone < 0 ? -3 : 1, board: tone > 0 ? 3 : tone < 0 ? -4 : 1, reputation: tone > 0 ? 1 : tone < 0 ? -1 : 0 };
    return { relationship: tone > 0 ? 3 : tone < 0 ? -3 : 1, reputation: tone > 0 ? 1 : 0 };
  }

  const typeNames = {
    club: 'Руководство клуба',
    player: 'Игроки',
    staff: 'Тренерский штаб',
    medical: 'Медицинский штаб',
    scout: 'Скаутинг',
    transfer: 'Трансферы',
    other: 'Другие клубы'
  };

  function unreadCount(state) {
    return state.tfInbox.filter((message) => message.unread && !message.archived).length;
  }

  function updateBadge() {
    const state = ensureState();
    if (!state) return;
    const count = unreadCount(state);
    const badge = $('.tf-inbox-nav-count');
    if (badge) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
    }
    const inboxButton = $('.tf-inbox-nav');
    if (inboxButton) inboxButton.setAttribute('aria-label', `Входящие сообщения, непрочитанных: ${count}`);
    lastRenderedUnread = count;
  }

  function renderThread(message) {
    if (!message) return '<div class="tf-inbox-empty"><b>Выберите сообщение</b><span>Здесь появятся переписка, задачи и договорённости.</span></div>';
    const state = currentState();
    const category = categoryForMessage(message);
    const categoryLabel = CATEGORY_LABELS[category] || typeNames[message.type] || 'Сообщение';
    const responses = (message.responses || []).map((reply) =>
      '<div class="tf-inbox-reply ' + (reply.from === 'Вы' ? 'is-manager' : '') + '">' +
        '<div><b>' + esc(reply.from) + '</b><small>' + esc(dateLabel(reply.date)) + '</small></div>' +
        '<p>' + esc(reply.text) + '</p></div>'
    ).join('');
    const options = !message.repliedAt && message.requiresAction
      ? '<div class="tf-inbox-answer-title">Выберите решение</div><div class="tf-inbox-options">' +
          (message.options || []).map((option, index) =>
            '<button type="button" class="tf-inbox-option" data-tf-option="' + index + '">' +
              '<span>' + esc(option.label) + '</span><b>›</b></button>'
          ).join('') + '</div>' +
          (!message.isPromiseReminder
            ? '<div class="tf-inbox-custom"><label for="tf-inbox-custom-text">Или напишите собственный ответ</label>' +
              '<textarea id="tf-inbox-custom-text" maxlength="500" rows="3" placeholder="Введите ответ..." aria-label="Собственный ответ"></textarea>' +
              '<div class="tf-inbox-custom-foot"><small>До 500 символов</small><button type="button" class="tf-inbox-send" data-tf-send-custom>Отправить</button></div></div>'
            : '')
      : (message.repliedAt
        ? '<div class="tf-inbox-closed">Ответ отправлен' + (message.repliedAt ? ' · ' + esc(dateLabel(message.repliedAt)) : '') + '. Решение сохранено в карьере.</div>'
        : '<div class="tf-inbox-closed tf-inbox-note">Это уведомление. Ответ не требуется — при необходимости перейдите в связанный раздел клуба.</div>');
    const dueMarkup = message.requiresAction && !message.repliedAt && message.responseDueDate
      ? '<div class="tf-inbox-deadline ' + (message.taskStatus === 'overdue' ? 'is-overdue' : '') + '">' +
          '<b>' + (message.taskStatus === 'overdue' ? 'Срок ответа пропущен' : 'Срок ответа') + '</b>' +
          '<span>' + esc(dateLabel(message.responseDueDate)) + '</span></div>'
      : '';
    const createdPromise = message.createdPromiseId && state && Array.isArray(state.tfInboxPromises)
      ? state.tfInboxPromises.find((item) => item.id === message.createdPromiseId)
      : null;
    const linkedPromise = message.promiseId && state && Array.isArray(state.tfInboxPromises)
      ? state.tfInboxPromises.find((item) => item.id === message.promiseId)
      : null;
    const promise = linkedPromise || createdPromise;
    const promiseMarkup = promise
      ? '<div class="tf-inbox-promise ' + (promise.status === 'completed' ? 'is-complete' : promise.status === 'overdue' ? 'is-overdue' : '') + '">' +
          '<b>' + (promise.status === 'completed' ? 'Договорённость выполнена' : promise.status === 'overdue' ? 'Договорённость просрочена' : 'Обещание зафиксировано') + '</b>' +
          '<span>' + esc(promise.title) + '</span><small>Срок: ' + esc(dateLabel(promise.dueDate)) + '</small></div>'
      : '';
    const playerId = message.personId || message.targetPlayerId;
    const profileLink = playerId
      ? '<button type="button" class="tf-inbox-related" data-tf-player-profile="' + esc(playerId) + '">Открыть профиль игрока</button>'
      : '';
    const jumpPage = message.relatedPage || (category === 'transfers' ? 'transfers' : (category === 'medical' ? 'squad' : ''));
    const jumpLink = jumpPage
      ? '<button type="button" class="tf-inbox-related" data-tf-jump="' + esc(jumpPage) + '">' +
          (jumpPage === 'transfers' ? 'Открыть трансферный центр' : jumpPage === 'squad' ? 'Открыть состав' : 'Перейти в раздел клуба') +
        '</button>'
      : '';
    const canArchive = message.repliedAt || message.requiresAction === false;
    const threadActions =
      '<div class="tf-inbox-thread-actions">' +
        '<button type="button" data-tf-star="' + esc(message.id) + '" aria-pressed="' + String(Boolean(message.starred)) + '">' +
          (message.starred ? '★ Важное' : '☆ В важное') + '</button>' +
        '<button type="button" data-tf-archive="' + esc(message.id) + '"' + (canArchive ? '' : ' disabled title="Сначала ответьте на сообщение"') + '>' +
          (message.archived ? 'Вернуть из архива' : canArchive ? 'В архив' : 'Ответьте перед архивом') + '</button>' +
      '</div>';
    const links = profileLink || jumpLink ? '<div class="tf-inbox-related-links">' + profileLink + jumpLink + '</div>' : '';
    return '<article class="tf-inbox-thread">' +
      '<div class="tf-inbox-thread-top"><div class="tf-inbox-thread-meta"><span>' + esc(categoryLabel) + '</span><span>' + esc(dateLabel(message.date)) + '</span></div>' +
      threadActions + '</div>' +
      '<h3>' + esc(message.subject) + '</h3>' +
      '<div class="tf-inbox-sender"><b>' + esc(message.sender) + '</b><span>' + esc(message.role) + '</span></div>' +
      dueMarkup + promiseMarkup +
      '<p class="tf-inbox-body">' + esc(message.body) + '</p>' +
      links +
      (responses ? '<div class="tf-inbox-conversation"><h4>История разговора</h4>' + responses + '</div>' : '') +
      options + '</article>';
  }

  function renderPortal() {
    const state = ensureState();
    const page = $('#page-inbox');
    if (!state || !page) return;
    const messages = visibleMessages(state, activeFilter, activeCategory, searchQuery);
    if (!messages.some((message) => message.id === selectedId)) selectedId = messages.length ? messages[0].id : null;
    const selected = state.tfInbox.find((message) => message.id === selectedId) || null;
    const markedRead = Boolean(selected && selected.unread);
    if (markedRead) selected.unread = false;
    const social = socialData(state);
    const moraleValues = Object.values(social.playerMorale).map(Number).filter(Number.isFinite);
    const moraleAverage = moraleValues.length ? Math.round(moraleValues.reduce((sum, value) => sum + value, 0) / moraleValues.length) : 60;
    const pendingReplies = state.tfInbox.filter((message) => message && message.requiresAction !== false && !message.repliedAt).length;
    const pendingPromises = (state.tfInboxPromises || []).filter((item) => item.status === 'pending' || item.status === 'overdue').length;
    const overduePromises = (state.tfInboxPromises || []).filter((item) => item.status === 'overdue').length;
    const counts = {
      all: visibleMessages(state, 'all', 'all', '').length,
      new: visibleMessages(state, 'new', 'all', '').length,
      unread: visibleMessages(state, 'unread', 'all', '').length,
      tasks: visibleMessages(state, 'tasks', 'all', '').length,
      important: visibleMessages(state, 'important', 'all', '').length,
      archive: visibleMessages(state, 'archive', 'all', '').length
    };
    const filters = [
      ['all', 'Все'], ['new', 'Новые'], ['unread', 'Непрочитанные'],
      ['tasks', 'Требуют ответа'], ['important', 'Важные'], ['archive', 'Архив']
    ];
    const filterMarkup = filters.map(([key, label]) =>
      '<button type="button" role="tab" aria-selected="' + String(activeFilter === key) + '" class="' +
      (activeFilter === key ? 'active' : '') + '" data-tf-filter="' + key + '">' +
      label + '<span>' + counts[key] + '</span></button>'
    ).join('');
    const categoryMarkup = Object.keys(CATEGORY_LABELS).map((key) =>
      '<option value="' + key + '"' + (activeCategory === key ? ' selected' : '') + '>' + CATEGORY_LABELS[key] + '</option>'
    ).join('');
    const iconByType = { player: '♟', club: '⌂', scout: '◎', staff: '✚', medical: '✚', transfer: '⇄', other: '⚑' };
    const listMarkup = messages.length ? messages.map((message) => {
      const overdue = message.requiresAction && !message.repliedAt && message.taskStatus === 'overdue';
      return '<button type="button" class="tf-inbox-row ' +
        (message.id === selectedId ? 'selected ' : '') +
        (message.unread ? 'unread ' : '') + (overdue ? 'overdue ' : '') +
        '" data-tf-open="' + esc(message.id) + '">' +
        '<span class="tf-inbox-row-icon type-' + esc(message.type) + '">' + (iconByType[message.type] || '⚑') + '</span>' +
        '<span class="tf-inbox-row-main"><b>' + esc(message.sender) + '</b><strong>' +
        (message.starred ? '<em class="tf-inbox-row-star">★</em> ' : '') + esc(message.subject) + '</strong>' +
        '<small>' + esc(String(message.body || '').slice(0, 88)) + (String(message.body || '').length > 88 ? '…' : '') + '</small></span>' +
        '<span class="tf-inbox-row-date">' + esc(dateLabel(message.date)) +
        (overdue ? '<b class="tf-inbox-overdue-label">СРОК</b>' : '') + '</span>' +
        (message.requiresAction && !message.repliedAt ? '<i class="tf-inbox-task-dot" title="Требуется ответ"></i>' : '') +
        '</button>';
    }).join('') : '<div class="tf-inbox-empty-list"><b>Сообщений нет</b><span>Измените папку, категорию или поисковый запрос.</span></div>';
    page.innerHTML =
      '<div class="tf-inbox-head"><div><div class="tf-inbox-kicker">MANAGER COMMUNICATION HUB</div><h2>Входящие сообщения</h2><p>Переписка с руководством, футболистами, штабом и другими клубами.</p></div>' +
        '<div class="tf-inbox-head-stat"><b>' + unreadCount(state) + '</b><span>непрочитано</span></div></div>' +
      '<div class="tf-inbox-metrics"><div><small>Доверие руководства</small><b>' + Math.round(social.boardConfidence) + '/100</b></div>' +
        '<div><small>Репутация менеджера</small><b>' + Math.round(social.managerReputation) + '/100</b></div>' +
        '<div><small>Мораль игроков</small><b>' + moraleAverage + '/100</b></div></div>' +
      '<div class="tf-inbox-workload"><span class="' + (pendingReplies ? 'is-overdue' : '') + '"><b>' + pendingReplies + '</b> требуют ответа</span>' +
        '<span><b>' + pendingPromises + '</b> активных обещаний</span>' +
        '<span class="' + (overduePromises ? 'is-overdue' : '') + '"><b>' + overduePromises + '</b> просрочено</span></div>' +
      '<div class="tf-inbox-tools"><input type="search" data-tf-search value="' + esc(searchQuery) + '" placeholder="Поиск по отправителю и теме..." aria-label="Поиск сообщений">' +
        '<select data-tf-category aria-label="Категория сообщений">' + categoryMarkup + '</select></div>' +
      '<div class="tf-inbox-filters" role="tablist" aria-label="Папки сообщений">' + filterMarkup + '</div>' +
      '<div class="tf-inbox-layout"><section class="tf-inbox-list" aria-label="Список сообщений">' + listMarkup + '</section>' +
        '<section class="tf-inbox-detail" aria-live="polite">' + renderThread(selected) + '</section></div>' +
      '<div class="tf-inbox-footer"><span>Задачи, сроки и обещания сохраняются в текущей карьере.</span><span>Входящие · TacticForge FM</span></div>';
    if (markedRead) game.save();
    updateBadge();
  }

  function passesByFilter(message, state, filter) {
    return visibleMessages(state, filter, 'all', '').some((item) => item.id === message.id);
  }

  function showInbox() {
    $$('.page').forEach((item) => item.classList.toggle('active', item.id === 'page-inbox'));
    $$('.nav button').forEach((button) => button.classList.toggle('active', button.dataset.page === 'inbox'));
    renderPortal();
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'tf-inbox-toast';
    toast.innerHTML = `<b>Новое сообщение</b><span>${esc(message.sender)}: ${esc(message.subject)}</span><button type="button" aria-label="Открыть портал">Открыть</button>`;
    document.body.append(toast);
    $('button', toast).addEventListener('click', () => {
      toast.remove();
      selectedId = message.id;
      activeFilter = 'all';
      showInbox();
    });
    window.setTimeout(() => toast.classList.add('visible'), 20);
    window.setTimeout(() => toast.remove(), 6500);
  }

  function pollCareerDate() {
    const state = ensureState();
    if (!state || !state.date || waitingForNewCareerSetup()) return;
    if (pendingWelcomeNotification) {
      pendingWelcomeNotification = false;
      updateBadge();
      if (state.tfInbox.length && document.visibilityState === 'visible') showToast(state.tfInbox[0]);
      if ($('#page-inbox') && $('#page-inbox').classList.contains('active')) renderPortal();
      return;
    }
    const previous = state.tfInboxLastDate || state.date;
    if (state.date <= previous) {
      if (state.date < previous) state.tfInboxLastDate = state.date;
      return;
    }
    const before = state.tfInbox.length;
    let cursor = previous;
    let guard = 0;
    while (cursor < state.date && guard < 740) {
      processCareerDate(state, cursor);
      cursor = addOneDay(cursor);
      guard += 1;
    }
    state.tfInboxLastDate = state.date;
    game.save();
    const newMessages = state.tfInbox.slice(before);
    if (newMessages.length) {
      updateBadge();
      if (document.visibilityState === 'visible') showToast(newMessages[newMessages.length - 1]);
      if ($('#page-inbox') && $('#page-inbox').classList.contains('active')) renderPortal();
    }
  }

  function installPortal() {
    const nav = $('.nav');
    const main = $('.layout main');
    if (!nav || !main) throw new Error('Navigation or main content area was not found.');

    if (!$('#page-inbox')) {
      const page = document.createElement('section');
      page.className = 'page';
      page.id = 'page-inbox';
      main.append(page);
    }

    if (!$('.tf-inbox-nav')) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tf-inbox-nav';
      button.dataset.page = 'inbox';
      button.title = 'Входящие';
      button.setAttribute('aria-label', 'Входящие сообщения');
      button.innerHTML = '<span class="tf-nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="m4 6 8 6 8-6M4 18l5-5M20 18l-5-5"/></svg></span><span class="tf-nav-label">Входящие</span><span class="tf-inbox-nav-count" hidden>0</span>';
      button.addEventListener('click', showInbox);
      const footer = $('.tf-nav-footer', nav);
      nav.insertBefore(button, footer || null);
    }

    const page = $('#page-inbox');
    page.addEventListener('input', (event) => {
      const target = event.target;
      if (!target || !target.matches || !target.matches('[data-tf-search]')) return;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      searchQuery = target.value;
      renderPortal();
      const restored = $('[data-tf-search]', page);
      if (restored) {
        restored.focus();
        if (typeof restored.setSelectionRange === 'function') restored.setSelectionRange(start, end);
      }
    });
    page.addEventListener('change', (event) => {
      const target = event.target;
      if (target && target.matches && target.matches('[data-tf-category]')) {
        activeCategory = target.value || 'all';
        selectedId = null;
        renderPortal();
      }
    });
    page.addEventListener('click', (event) => {
      const filterButton = event.target.closest('[data-tf-filter]');
      if (filterButton) {
        activeFilter = filterButton.dataset.tfFilter;
        selectedId = null;
        renderPortal();
        return;
      }
      const starButton = event.target.closest('[data-tf-star]');
      if (starButton) {
        setMessageFlag(starButton.dataset.tfStar, 'starred');
        return;
      }
      const archiveButton = event.target.closest('[data-tf-archive]');
      if (archiveButton) {
        setMessageFlag(archiveButton.dataset.tfArchive, 'archived');
        return;
      }
      const jumpButton = event.target.closest('[data-tf-jump]');
      if (jumpButton) {
        const destination = String(jumpButton.dataset.tfJump || '');
        if (['squad', 'transfers', 'finance', 'academy', 'staff', 'training', 'calendar', 'table'].includes(destination)) {
          const navButton = $('.nav button[data-page="' + destination + '"]');
          if (navButton && typeof navButton.click === 'function') navButton.click();
        }
        return;
      }
      const profileButton = event.target.closest('[data-tf-player-profile]');
      if (profileButton) {
        const playerId = profileButton.dataset.tfPlayerProfile;
        if (typeof window.TFOpenPlayerProfileFromPage === 'function') window.TFOpenPlayerProfileFromPage(playerId, 'inbox');
        else if (typeof game.openPlayerProfile === 'function') game.openPlayerProfile(playerId);
        return;
      }
      const openButton = event.target.closest('[data-tf-open]');
      if (openButton) {
        selectedId = openButton.dataset.tfOpen;
        renderPortal();
        return;
      }
      const optionButton = event.target.closest('[data-tf-option]');
      if (optionButton) {
        const state = ensureState();
        const message = state.tfInbox.find((item) => item.id === selectedId);
        if (!message || message.repliedAt) return;
        const option = message.options[Number(optionButton.dataset.tfOption)];
        if (!option) return;
        const toneValue = Number(option.effect && (option.effect.morale ?? option.effect.relationship ?? option.effect.board));
        const tone = toneValue > 0 ? 1 : toneValue < 0 ? -1 : 0;
        finishReply(message, option.reply || option.label, { ...(option.effect || {}), watch: Boolean(option.watch) }, tone,
          option.label, option.promise || null, option.promiseAction || null, option.extendDays || 0);
        return;
      }
      const sendButton = event.target.closest('[data-tf-send-custom]');
      if (sendButton) {
        const state = ensureState();
        const message = state.tfInbox.find((item) => item.id === selectedId);
        const input = $('#tf-inbox-custom-text', page);
        const text = String(input ? input.value : '').trim();
        if (!message || message.repliedAt || !text || text.length > 500) return;
        const tone = classifyText(text);
        finishReply(message, text, effectFromTone(message, tone), tone, 'Собственный ответ');
      }
    });
  }

  function replyToMessage(messageId, optionIndex) {
    const state = ensureState();
    const message = state && state.tfInbox.find((item) => item.id === messageId);
    if (!message || message.repliedAt || !message.requiresAction) return false;
    const option = (message.options || [])[Number(optionIndex)];
    if (!option) return false;
    const value = option.effect || {};
    const toneValue = Number(value.morale ?? value.relationship ?? value.board);
    const tone = toneValue > 0 ? 1 : toneValue < 0 ? -1 : 0;
    finishReply(message, option.reply || option.label, { ...value, watch: Boolean(option.watch) }, tone,
      option.label, option.promise || null, option.promiseAction || null, option.extendDays || 0);
    return true;
  }

  function processInboxDate(date) {
    const state = ensureState();
    if (!state || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return [];
    state.date = String(date);
    const before = state.tfInbox.length;
    processCareerDate(state, state.date);
    processManagerPromises(state, state.date);
    refreshMessageTaskStatuses(state, state.date);
    syncExternalTransferMessages(state);
    game.save();
    return state.tfInbox.slice(before);
  }

  window.TFInbox = {
    ensure: ensureState,
    addMessage: (data) => {
      const state = ensureState();
      if (!state) return null;
      const message = addMessage(state, data || {});
      game.save();
      return message;
    },
    getMessages: () => (ensureState() || {}).tfInbox || [],
    getPendingReplyMessages: () => {
      const state = ensureState();
      return state ? state.tfInbox.filter((message) => message && message.requiresAction !== false && !message.repliedAt)
        .slice().sort((a, b) => String(a.responseDueDate || a.date || '').localeCompare(String(b.responseDueDate || b.date || ''))) : [];
    },
    openMessage: (id) => {
      const state = ensureState();
      const message = state && state.tfInbox.find((item) => item.id === id);
      if (!message) return false;
      if (message.requiresAction !== false && !message.repliedAt && message.archived) {
        message.archived = false;
        game.save();
      }
      activeFilter = 'all';
      activeCategory = 'all';
      searchQuery = '';
      selectedId = message.id;
      showInbox();
      return true;
    },
    openFirstPending: () => {
      const state = ensureState();
      if (!state) return false;
      const message = state.tfInbox.filter((item) => item && item.requiresAction !== false && !item.repliedAt)
        .slice().sort((a, b) => String(a.responseDueDate || a.date || '').localeCompare(String(b.responseDueDate || b.date || '')))[0];
      return message ? window.TFInbox.openMessage(message.id) : false;
    },
    getPromises: () => (ensureState() || {}).tfInboxPromises || [],
    getVisibleMessages: (filter, category, query) => visibleMessages(ensureState(), filter || 'all', category || 'all', query || ''),
    getUnreadCount: () => unreadCount(ensureState()),
    syncTransfers: () => {
      const existing = currentState();
      const before = existing && Array.isArray(existing.tfInbox) ? existing.tfInbox.length : 0;
      const state = ensureState();
      const changed = syncExternalTransferMessages(state);
      const added = state.tfInbox.length > before;
      if (changed || added) game.save();
      return changed || added;
    },
    toggleImportant: (id) => setMessageFlag(id, 'starred'),
    toggleArchive: (id) => setMessageFlag(id, 'archived'),
    reply: replyToMessage,
    processDate: processInboxDate
  };

  try {
    ensureState();
    installPortal();
    updateBadge();
    window.setInterval(pollCareerDate, 500);
    window.addEventListener('focus', pollCareerDate);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pollCareerDate();
    });
    console.info('TacticForge FM Manager Communication Hub 2.0 loaded.');
  } catch (error) {
    console.error('TacticForge Inbox initialization failed:', error);
  }
})();
