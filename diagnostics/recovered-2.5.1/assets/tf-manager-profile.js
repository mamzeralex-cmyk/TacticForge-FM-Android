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

  function profileMarkup(profile) {
    const fullName = `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
    const club = game.state.clubs.find((item) => item.id === game.state.managedClubId);
    const clubName = club ? club.name : 'Клуб не выбран';
    const avatar = validAvatar(profile.avatarDataUrl);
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
      <div class="tfm-save-note">Профиль хранится вместе с карьерой. При экспорте сохранения он попадёт в резервную копию.</div>`;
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
    content.innerHTML = profileMarkup(profile);
    $('#tfm-edit-profile', content).addEventListener('click', () => renderForm(profile));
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

  if (isCreatingManagerForNewCareer()) {
    // Open the manager identity form immediately after a confirmed new career.
    activatePage();
  }

  console.info('TacticForge FM manager profile module loaded.');
})();
