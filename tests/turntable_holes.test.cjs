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
    standardHoleButton: element(), largeHoleButton: element(), jukeboxButton: element(),
    saveSettings() {}
  });
  vm.runInContext(js.slice(js.indexOf('function applyHoleMode('), js.indexOf('// Limits')), context);
  vm.runInContext(js.slice(js.indexOf("standardHoleButton?.addEventListener('click'"), js.indexOf("btnLabelS.addEventListener('click'")), context);
  const { centerHole, jukeboxAdapter, standardHoleButton, largeHoleButton, jukeboxButton } = context;
  function state(mode, adapter) {
    assert.equal(context.holeMode, mode);
    assert.equal(context.jukeboxAdapterEnabled, adapter);
    assert.equal(centerHole.classes.has('hidden'), mode === 'off');
    assert.equal(centerHole.classes.has('large-hole'), mode === 'large');
    assert.equal(jukeboxAdapter.attrs.has('hidden'), !adapter);
    assert.deepEqual([standardHoleButton, largeHoleButton, jukeboxButton].map(b => b.attrs.get('aria-pressed')),
      [mode === 'standard', mode === 'large' && !adapter, adapter].map(String));
  }
  context.applyHoleMode('standard'); state('standard', false);
  jukeboxButton.click(); state('large', true);
  jukeboxButton.click(); state('large', false);
  largeHoleButton.click(); state('off', false);
  jukeboxButton.click(); state('large', true);
  largeHoleButton.click(); state('large', false);
  jukeboxButton.click(); standardHoleButton.click(); state('standard', false);
  standardHoleButton.click(); state('off', false);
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
  assert.match(markup, /id="large-hole-button"[^>]*>[\s\S]*?<use href="\/icons.svg#large_hole"[^>]*>[\s\S]*?<span class="button-text">Large<\/span>/);
  assert.match(css, /#jukebox-adapter\s*\{[^}]*fill: var\(--grey2\)/);
  assert.match(js, /localStorage.setItem\('turntable.jukebox_adapter', String\(jukeboxAdapterEnabled\)\)/);
  assert.match(js, /applyHoleMode\(restoreHoleMode\(savedHoleMode, savedJukebox\), savedAdapter\)/);
  assert.match(js, /'turntable.jukebox_adapter',/);
});
