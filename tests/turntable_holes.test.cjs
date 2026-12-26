const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('js/turntable.js');

function element() {
  const classes = new Set(), attrs = new Map();
  return {
    classes, attrs,
    classList: { toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); } },
    toggleAttribute(name, enabled) { if (enabled) attrs.set(name, ''); else attrs.delete(name); },
    setAttribute(name, value) { attrs.set(name, value); },
    addEventListener(name, callback) { this[name] = callback; }
  };
}

test('Standard, Large and Jukebox preserve the expected hole and adapter state', () => {
  const context = vm.createContext({
    holeMode: 'standard', jukeboxAdapterEnabled: false,
    centerHole: element(), jukeboxAdapter: element(),
    jukeboxButton: element(),
    syncInstrumentKnob(name) { assert.equal(name, 'hole'); },
    saveSettings() {}
  });
  vm.runInContext(js.slice(js.indexOf('function applyHoleMode('), js.indexOf('// Limits')), context);
  vm.runInContext(js.slice(js.indexOf("jukeboxButton.addEventListener('click'"), js.indexOf("btnGuides.addEventListener('click'")), context);
  const { centerHole, jukeboxAdapter, jukeboxButton } = context;
  function state(mode, adapter) {
    assert.equal(context.holeMode, mode);
    assert.equal(context.jukeboxAdapterEnabled, adapter);
    assert.equal(centerHole.classes.has('hidden'), mode === 'off');
    assert.equal(centerHole.classes.has('large-hole'), mode === 'large');
    assert.equal(jukeboxAdapter.attrs.has('hidden'), !adapter);
    assert.equal(jukeboxButton.attrs.get('aria-pressed'), String(adapter));
  }
  context.applyHoleMode('standard'); state('standard', false);
  jukeboxButton.click(); state('large', true);
  jukeboxButton.click(); state('large', false);
  context.applyHoleMode('off'); state('off', false);
  jukeboxButton.click(); state('large', true);
  context.applyHoleMode('large'); state('large', false);
  jukeboxButton.click(); context.applyHoleMode('standard', true); state('standard', false);
  context.applyHoleMode('off'); state('off', false);
  assert.equal(context.restoreHoleMode('jukebox', false), 'large');
  assert.equal(context.restoreHoleMode(null, true), 'large');
  assert.equal(context.restoreHoleMode('off', true), 'off');
  assert.equal(context.restoreHoleMode(null, false), 'standard');
  context.applyHoleMode('large', true); state('large', true);
  context.applyHoleMode('standard'); state('standard', false);
});

test('Jukebox reuses the three-arm icon on the rotating record and its control', () => {
  const markup = read('tools/turntable.php'), css = read('css/turntable.css');
  assert.match(markup, /class="turntable">\s*<div class="rotation-line"><\/div>[\s\S]*?<div class="diameter-overlay record-diameters">\s*<div class="center-hole">\s*<svg id="jukebox-adapter"[^>]*hidden[^>]*>\s*<use href="\/icons.svg#jukebox"/);
  assert.match(markup, /class="module-footer wrapper colored">[\s\S]*?<button id="jukebox-button"[^>]*>[\s\S]*?<use href="\/icons.svg#jukebox"/);
  assert.match(css, /#jukebox-adapter\s*\{[^}]*fill: var\(--grey2\)/);
  assert.match(js, /localStorage.setItem\('turntable.jukebox_adapter', String\(jukeboxAdapterEnabled\)\)/);
  assert.match(js, /applyHoleMode\(restoreHoleMode\(savedHoleMode, savedJukebox\), savedAdapter\)/);
  assert.match(js, /'turntable.jukebox_adapter',/);
});
