'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('scripts/integrate_settings.py', 'utf8');
const jsMatch = source.match(/SETTINGS_JS = r"""([\s\S]*?)"""/);
const pageMatch = source.match(/SETTINGS_PAGE = r'''([\s\S]*?)'''/);
assert(jsMatch, 'Settings controller source must exist.');
assert(pageMatch, 'Settings page source must exist.');
assert(pageMatch[1].includes('id="tf-settings-save-career"'),
  'Settings page must expose the Save Career button.');
assert(pageMatch[1].includes('Сохранить карьеру'),
  'The button must have a clear Russian label.');
const saveSectionStart=pageMatch[1].indexOf('<h2>Сохранение и данные</h2>');
const saveSectionEnd=pageMatch[1].indexOf('</section>', saveSectionStart);
assert(saveSectionStart >= 0 && saveSectionEnd > saveSectionStart &&
  pageMatch[1].slice(saveSectionStart, saveSectionEnd).includes('id="tf-settings-feedback"'),
  'Save status must be directly inside the Save and Data card, beside the save button.');

function runSettings(game) {
  const elements = Object.create(null);
  function element() {
    return {
      checked: false,
      textContent: '',
      listeners: Object.create(null),
      addEventListener(name, callback) { this.listeners[name] = callback; },
      click() { if (this.listeners.click) this.listeners.click({ target: this }); }
    };
  }
  const saveButton = elements['tf-settings-save-career'] = element();
  const feedback = elements['tf-settings-feedback'] = element();
  const settingsNav = element();
  const classes = { toggle() {} };
  const document = {
    documentElement: { classList: classes },
    getElementById(id) { return elements[id] || null; },
    querySelector() { return settingsNav; }
  };
  const store = new Map();
  const window = {
    TFGame: game,
    localStorage: {
      getItem(key) { return store.has(key) ? store.get(key) : null; },
      setItem(key, value) { store.set(key, String(value)); },
      removeItem(key) { store.delete(key); }
    }
  };
  vm.runInNewContext(jsMatch[1], { window, document, Date, String, Number, Math });
  saveButton.click();
  return { feedback: feedback.textContent };
}

let saves = 0;
const success = runSettings({
  state: { managedClubId: 'club-1', date: '2026-12-18', version: '2.5.1' },
  save() { saves += 1; return true; }
});
assert.equal(saves, 1, 'Clicking Save Career must call TFGame.save exactly once.');
assert(success.feedback.includes('Карьера сохранена'),
  'Successful save must show a confirmation in Settings.');

const failed = runSettings({
  state: { managedClubId: 'club-1', date: '2026-12-18' },
  save() { return false; }
});
assert(failed.feedback.includes('Не удалось сохранить'),
  'A failed storage write must not show a false success confirmation.');

const unavailable = runSettings(null);
assert(unavailable.feedback.includes('Нет активной карьеры'),
  'The button must explain when no active career is available.');
console.log('SETTINGS SAVE TEST PASSED: real TFGame.save call, success, failure and no-career states.');
