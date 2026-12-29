const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', 'js', name), 'utf8');

function makeStorage(initial = []) {
  const values = new Map(initial);
  return {
    get length() { return values.size; },
    key(index) { return [...values.keys()][index] ?? null; },
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}

test('Guitar Instrument settings inherit only explicit global choices; local overrides are independent', () => {
  const source = read('guitar.js');
  const localStorage = makeStorage();
  const context = vm.createContext({ localStorage });
  vm.runInContext(source.slice(source.indexOf('function getInstrumentToggle('), source.indexOf('  function setToggle(')), context);
  const readToggle = key => context.getInstrumentToggle(key);
  assert.equal(readToggle('rulers'), false);
  assert.equal(readToggle('bright'), false);
  localStorage.setItem('global.rulers', 'true');
  localStorage.setItem('global.bright_guides', 'true');
  assert.equal(readToggle('rulers'), true);
  assert.equal(readToggle('bright'), true);
  localStorage.setItem('guitar.rulers', 'false');
  assert.equal(readToggle('rulers'), false);
  assert.equal(readToggle('bright'), true);
  localStorage.setItem('global.bright_guides', 'false');
  assert.equal(readToggle('bright'), false);
  localStorage.removeItem('guitar.rulers');
  assert.equal(readToggle('rulers'), true);
  assert.match(source, /addEventListener\('pekosoft:rulers-global-change', syncInstrumentRulers\)/);
  assert.match(source, /addEventListener\('pekosoft:bright-guides-global-change', syncInstrumentBright\)/);
});

test('Icons Rulers defaults off, inherits explicit global settings or uses local choice', () => {
  const source = read('icons.js');
  const localStorage = makeStorage();
  const context = vm.createContext({ localStorage, previewRulersStorageKey: 'icons.preview_rulers' });
  vm.runInContext(source.slice(source.indexOf('function getPreviewRulers()'), source.indexOf('function applyPreviewToggles()')), context);
  assert.equal(context.getPreviewRulers(), false);
  localStorage.setItem('global.rulers', 'true');
  assert.equal(context.getPreviewRulers(), true);
  localStorage.setItem('icons.preview_rulers', 'false');
  assert.equal(context.getPreviewRulers(), false);
  localStorage.removeItem('icons.preview_rulers');
  assert.equal(context.getPreviewRulers(), true);
  localStorage.setItem('global.rulers', 'false');
  assert.equal(context.getPreviewRulers(), false);
  assert.match(source, /addEventListener\("pekosoft:rulers-global-change", applyPreviewToggles\)/);
});

test('Global Rulers and Bright clear Guitar and Icons overrides without touching their independent Grid and Radius', () => {
  const localStorage = makeStorage([
    ['guitar.rulers', 'true'], ['icons.preview_rulers', 'true'],
    ['guitar.bright', 'true'], ['icons.preview_bright', 'true'],
    ['icons.preview_grid', 'true'], ['icons.preview_radius', 'true']
  ]);
  const window = { addEventListener() {}, dispatchEvent() {}, location: { pathname: '/guitar' } };
  const document = { getElementById() { return null; }, querySelector() { return null; }, addEventListener() {} };
  const context = vm.createContext({ window, document, localStorage, CustomEvent: class {} });
  vm.runInContext(read('guides.js'), context);
  window.PekoRulers.setGlobal(false);
  assert.equal(localStorage.getItem('guitar.rulers'), null);
  assert.equal(localStorage.getItem('icons.preview_rulers'), null);
  assert.equal(localStorage.getItem('guitar.bright'), 'true');
  window.PekoBrightGuides.setGlobal(false);
  assert.equal(localStorage.getItem('guitar.bright'), null);
  assert.equal(localStorage.getItem('icons.preview_bright'), null);
  assert.equal(localStorage.getItem('icons.preview_grid'), 'true');
  assert.equal(localStorage.getItem('icons.preview_radius'), 'true');
});
