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
  const hash = (value) => {
    let result = 2166136261;
    const text = String(value);
    for (let index = 0; index < text.length; index += 1) {
      result = Math.imul(result ^ text.charCodeAt(index), 16777619);
    }
    return result >>> 0;
  };

  let activeFilter = 'all';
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
      priority: data.priority || 'normal',
      requiresAction: data.requiresAction !== false,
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
        { label: 'Баланс результата и развития', reply: 'Будем строить устойчивую команду: добиваться результата, развивать игроков и постепенно усиливать состав.', effect: { relationship: 4, board: 3, reputation: 2 } },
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
    socialData(state);
    if (!Number.isInteger(Number(state.tfInboxSeq))) state.tfInboxSeq = state.tfInbox.length;
    let seededNow = false;
    if (!state.tfInboxInitialized && !waitingForNewCareerSetup()) {
      // The first inbox is seeded only after the player has selected the actual club.
      seedInbox(state);
      seededNow = true;
    }
    if (!state.tfInboxLastDate) state.tfInboxLastDate = state.date;
    if (seededNow) {
      game.save();
      pendingWelcomeNotification = true;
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
          { label: 'Обещать шанс', reply: 'Я вижу твои старания. Продолжай работать, и я обязательно дам тебе возможность проявить себя.', effect: { relationship: 5, morale: 7, reputation: 1 } },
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

  function finishReply(message, replyText, effect, tone, optionLabel) {
    const state = ensureState();
    if (!state || message.repliedAt) return;
    applyEffects(state, message, effect);
    message.unread = false;
    message.repliedAt = state.date;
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
    club: 'Руководство клуба', player: 'Игроки', staff: 'Персонал', scout: 'Скаутинг', other: 'Другие клубы'
  };

  function unreadCount(state) {
    return state.tfInbox.filter((message) => message.unread).length;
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

  function passesFilter(message, state) {
    if (activeFilter === 'unread') return message.unread;
    if (activeFilter === 'tasks') return message.requiresAction && !message.repliedAt;
    if (activeFilter === 'new') {
      const age = (Date.parse(`${state.date}T12:00:00Z`) - Date.parse(`${message.date}T12:00:00Z`)) / 86400000;
      return age >= 0 && age <= 7;
    }
    return true;
  }

  function renderThread(message) {
    if (!message) return '<div class="tf-inbox-empty"><b>Выберите сообщение</b><span>Здесь появятся переписка и варианты ответа.</span></div>';
    const typeLabel = typeNames[message.type] || 'Сообщение';
    const responses = (message.responses || []).map((reply) => `
      <div class="tf-inbox-reply ${reply.from === 'Вы' ? 'is-manager' : ''}">
        <div><b>${esc(reply.from)}</b><small>${esc(dateLabel(reply.date))}</small></div>
        <p>${esc(reply.text)}</p>
      </div>`).join('');
    const options = !message.repliedAt && message.requiresAction
      ? `<div class="tf-inbox-answer-title">Выберите ответ</div><div class="tf-inbox-options">${message.options.map((option, index) => `<button type="button" class="tf-inbox-option" data-tf-option="${index}"><span>${esc(option.label)}</span><b>›</b></button>`).join('')}</div>
         <div class="tf-inbox-custom"><label for="tf-inbox-custom-text">Или напишите собственный ответ</label><textarea id="tf-inbox-custom-text" maxlength="500" rows="3" placeholder="Введите ответ..." aria-label="Собственный ответ"></textarea><div class="tf-inbox-custom-foot"><small>До 500 символов</small><button type="button" class="tf-inbox-send" data-tf-send-custom>Отправить</button></div></div>`
      : `<div class="tf-inbox-closed">Ответ отправлен${message.repliedAt ? ` · ${esc(dateLabel(message.repliedAt))}` : ''}. Решение сохранено в карьере.</div>`;
    return `<article class="tf-inbox-thread"><div class="tf-inbox-thread-meta"><span>${esc(typeLabel)}</span><span>${esc(dateLabel(message.date))}</span></div><h3>${esc(message.subject)}</h3><div class="tf-inbox-sender"><b>${esc(message.sender)}</b><span>${esc(message.role)}</span></div><p class="tf-inbox-body">${esc(message.body)}</p>${responses ? `<div class="tf-inbox-conversation"><h4>История разговора</h4>${responses}</div>` : ''}${options}</article>`;
  }

  function renderPortal() {
    const state = ensureState();
    const page = $('#page-inbox');
    if (!state || !page) return;
    const messages = state.tfInbox.filter((message) => passesFilter(message, state)).sort((a, b) =>
      b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id))
    );
    if (!messages.some((message) => message.id === selectedId)) selectedId = messages.length ? messages[0].id : null;
    const selected = state.tfInbox.find((message) => message.id === selectedId) || null;
    const markedRead = Boolean(selected && selected.unread);
    if (markedRead) selected.unread = false;
    const social = socialData(state);
    const moraleValues = Object.values(social.playerMorale).map(Number).filter(Number.isFinite);
    const moraleAverage = moraleValues.length ? Math.round(moraleValues.reduce((sum, value) => sum + value, 0) / moraleValues.length) : 60;
    const counts = {
      all: state.tfInbox.length,
      new: state.tfInbox.filter((message) => passesByFilter(message, state, 'new')).length,
      unread: unreadCount(state),
      tasks: state.tfInbox.filter((message) => message.requiresAction && !message.repliedAt).length
    };
    const filters = [
      ['all', 'Все'], ['new', 'Новые'], ['unread', 'Непрочитанные'], ['tasks', 'Требуют ответа']
    ];
    page.innerHTML = `
      <div class="tf-inbox-head"><div><div class="tf-inbox-kicker">MANAGER COMMUNICATION HUB</div><h2>Входящие сообщения</h2><p>Переписка с руководством, футболистами, тренерским штабом и скаутами.</p></div><div class="tf-inbox-head-stat"><b>${unreadCount(state)}</b><span>непрочитано</span></div></div>
      <div class="tf-inbox-metrics"><div><small>Доверие руководства</small><b>${Math.round(social.boardConfidence)}/100</b></div><div><small>Репутация менеджера</small><b>${Math.round(social.managerReputation)}/100</b></div><div><small>Мораль игроков</small><b>${moraleAverage}/100</b></div></div>
      <div class="tf-inbox-filters" role="tablist" aria-label="Фильтры сообщений">${filters.map(([key, label]) => `<button type="button" role="tab" aria-selected="${activeFilter === key}" class="${activeFilter === key ? 'active' : ''}" data-tf-filter="${key}">${label}<span>${counts[key]}</span></button>`).join('')}</div>
      <div class="tf-inbox-layout"><section class="tf-inbox-list" aria-label="Список сообщений">${messages.length ? messages.map((message) => `
        <button type="button" class="tf-inbox-row ${message.id === selectedId ? 'selected' : ''} ${message.unread ? 'unread' : ''}" data-tf-open="${esc(message.id)}">
          <span class="tf-inbox-row-icon type-${esc(message.type)}">${message.type === 'player' ? '♟' : message.type === 'club' ? '⌂' : message.type === 'scout' ? '◎' : message.type === 'staff' ? '✚' : '⚑'}</span>
          <span class="tf-inbox-row-main"><b>${esc(message.sender)}</b><strong>${esc(message.subject)}</strong><small>${esc(message.body.slice(0, 88))}${message.body.length > 88 ? '…' : ''}</small></span>
          <span class="tf-inbox-row-date">${esc(dateLabel(message.date))}</span>
          ${message.requiresAction && !message.repliedAt ? '<i class="tf-inbox-task-dot" title="Требуется ответ"></i>' : ''}
        </button>`).join('') : '<div class="tf-inbox-empty-list">В этой папке пока нет сообщений.</div>'}</section>
        <section class="tf-inbox-detail" aria-live="polite">${renderThread(selected)}</section></div>
      <div class="tf-inbox-footer"><span>Ответы и отношения сохраняются внутри текущей карьеры.</span><span>Входящие · TacticForge FM</span></div>`;
    if (markedRead) game.save();
    updateBadge();
  }

  function passesByFilter(message, state, filter) {
    if (filter === 'unread') return message.unread;
    if (filter === 'tasks') return message.requiresAction && !message.repliedAt;
    if (filter === 'new') {
      const age = (Date.parse(`${state.date}T12:00:00Z`) - Date.parse(`${message.date}T12:00:00Z`)) / 86400000;
      return age >= 0 && age <= 7;
    }
    return true;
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
    page.addEventListener('click', (event) => {
      const filterButton = event.target.closest('[data-tf-filter]');
      if (filterButton) {
        activeFilter = filterButton.dataset.tfFilter;
        selectedId = null;
        renderPortal();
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
        const tone = Number(option.effect && (option.effect.morale ?? option.effect.relationship ?? option.effect.board)) > 0 ? 1
          : Number(option.effect && (option.effect.morale ?? option.effect.relationship ?? option.effect.board)) < 0 ? -1 : 0;
        finishReply(message, option.reply || option.label, { ...(option.effect || {}), watch: Boolean(option.watch) }, tone, option.label);
        return;
      }
      const sendButton = event.target.closest('[data-tf-send-custom]');
      if (sendButton) {
        const state = ensureState();
        const message = state.tfInbox.find((item) => item.id === selectedId);
        const input = $('#tf-inbox-custom-text', page);
        const text = String(input ? input.value : '').trim();
        if (!message || message.repliedAt || !text) return;
        if (text.length > 500) return;
        const tone = classifyText(text);
        finishReply(message, text, effectFromTone(message, tone), tone, 'Собственный ответ');
      }
    });
  }

  try {
    ensureState();
    installPortal();
    updateBadge();
    window.setInterval(pollCareerDate, 500);
    window.addEventListener('focus', pollCareerDate);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) pollCareerDate();
    });
    console.info('TacticForge FM inbox, manager messages and dialogue system loaded.');
  } catch (error) {
    console.error('TacticForge Inbox initialization failed:', error);
  }
})();
