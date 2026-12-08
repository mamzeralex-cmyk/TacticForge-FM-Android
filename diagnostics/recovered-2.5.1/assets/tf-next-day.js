(() => {
  'use strict';

  const ID = 'tf-next-day-control';
  const LABEL_PATTERN = /следующ(?:ий|его)?\s+день|след\.?\s*день|next\s+day|advance\s+day/i;
  let sourceButton = null;
  let busyUntil = 0;
  let observer = null;

  const normalize = (value) => String(value || '').replace(/\s+/g, ' ').trim();

  function elementLabel(element) {
    return normalize([
      element.textContent,
      element.getAttribute('aria-label'),
      element.getAttribute('title'),
      element.value
    ].filter(Boolean).join(' '));
  }

  function findSourceButton() {
    const candidates = Array.from(document.querySelectorAll(
      'button, [role="button"], a, input[type="button"], input[type="submit"]'
    )).filter((element) =>
      element.isConnected &&
      element.dataset.tfNextDaySource !== 'true' &&
      !element.closest(`#${ID}`)
    );

    const byLabel = candidates.find((element) => LABEL_PATTERN.test(elementLabel(element)));
    if (byLabel) return byLabel;

    const byHook = candidates.find((element) => {
      const hints = normalize([
        element.id,
        typeof element.className === 'string' ? element.className : '',
        element.getAttribute('data-action'),
        element.getAttribute('data-testid')
      ].join(' '));
      return /(?:next|advance)[-_ ]?day|day[-_ ]?next/i.test(hints);
    });

    return byHook || null;
  }

  function moveSourceOffscreen(element) {
    if (!element || element.dataset.tfNextDaySource === 'true') return;
    element.dataset.tfNextDaySource = 'true';
    element.setAttribute('aria-hidden', 'true');
    element.style.setProperty('position', 'fixed', 'important');
    element.style.setProperty('left', '-10000px', 'important');
    element.style.setProperty('top', '0', 'important');
    element.style.setProperty('width', '1px', 'important');
    element.style.setProperty('height', '1px', 'important');
    element.style.setProperty('min-width', '1px', 'important');
    element.style.setProperty('min-height', '1px', 'important');
    element.style.setProperty('padding', '0', 'important');
    element.style.setProperty('margin', '0', 'important');
    element.style.setProperty('opacity', '0', 'important');
    element.style.setProperty('overflow', 'hidden', 'important');
    element.style.setProperty('pointer-events', 'none', 'important');
  }

  function currentDate() {
    const state = window.TFGame && window.TFGame.state;
    return state && state.date ? String(state.date) : '';
  }

  function ensureControl() {
    let host = document.getElementById(ID);
    if (!host) {
      host = document.createElement('div');
      host.id = ID;
      host.innerHTML = '<button type="button" class="tf-next-day-button" aria-label="Перейти к следующему дню"><span aria-hidden="true">▶</span><b>Следующий день</b></button>';
      document.body.appendChild(host);
      host.querySelector('button').addEventListener('click', () => {
        sync();
        if (!sourceButton || !sourceButton.isConnected || sourceButton.disabled ||
            sourceButton.getAttribute('aria-disabled') === 'true' || Date.now() < busyUntil) {
          return;
        }
        const before = currentDate();
        busyUntil = Date.now() + 5000;
        sync();
        sourceButton.click();
        const startedAt = Date.now();
        const waitForChange = window.setInterval(() => {
          const after = currentDate();
          if ((before && after && before !== after) || Date.now() - startedAt > 5000) {
            window.clearInterval(waitForChange);
            busyUntil = 0;
            sync();
          }
        }, 250);
      });
    }
    return host.querySelector('button');
  }

  function sync() {
    const control = ensureControl();
    if (!sourceButton || !sourceButton.isConnected) {
      sourceButton = findSourceButton();
      if (sourceButton) moveSourceOffscreen(sourceButton);
    }

    const disabled = !sourceButton ||
      sourceButton.disabled ||
      sourceButton.getAttribute('aria-disabled') === 'true' ||
      Date.now() < busyUntil;

    control.disabled = Boolean(disabled);
    control.title = sourceButton
      ? 'Перейти к следующему игровому дню'
      : 'Кнопка перехода станет доступна после загрузки игрового экрана';
    control.setAttribute('aria-busy', Date.now() < busyUntil ? 'true' : 'false');
  }

  function start() {
    if (!document.body) {
      window.setTimeout(start, 50);
      return;
    }
    sync();
    if (!observer && document.documentElement) {
      observer = new MutationObserver(() => sync());
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    window.setInterval(sync, 900);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
  console.info('TacticForge FM 2.5.1 next-day control loaded.');
})();
