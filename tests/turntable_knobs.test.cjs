const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('js/turntable.js');

test('Controls menus and shared knobs stay in sync with independent record settings', () => {
  const make = () => {
    const attrs = new Map(), classes = new Set(), listeners = new Map();
    return {
      attrs, classes, style: { setProperty(name, value) { attrs.set(name, value); } },
      hasAttribute(name) { return attrs.has(name); },
      setAttribute(name, value) { attrs.set(name, value); },
      addEventListener(name, callback) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(callback); },
      dispatchEvent(event) { for (const fn of listeners.get(event.type) || []) fn(event); },
      classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); } },
      toggleAttribute(name, value) { if (value) attrs.set(name, ''); else attrs.delete(name); }
    };
  };
  const nodes = new Map();
  for (const [name, choices, defaultIndex] of [
    ['record', [['0','Off'],['7','7″'],['10','10″'],['12','12″']], 3],
    ['label', [['off','Off'],['small','Small'],['large','Large']], 0],
    ['hole', [['off','Off'],['standard','Standard'],['large','Large']], 1]
  ]) {
    const menu = make();
    menu.options = choices.map(([value, label], i) => ({ value, label, defaultSelected: i === defaultIndex, selected: i === defaultIndex, matches: () => false }));
    Object.defineProperty(menu, 'value', {
      get: () => menu.options.find(option => option.selected)?.value,
      set: value => menu.options.forEach(option => { option.selected = option.value === value; })
    });
    nodes.set('turntable-' + name + '-value', menu);
    nodes.set('turntable-' + name + '-knob', make());
  }
  const context = vm.createContext({
    window: {}, Event, MutationObserver: class { observe() {} },
    recordSize: 12, labelMode: 'off', holeMode: 'standard', jukeboxAdapterEnabled: false,
    platterWrapper: { dataset: {} }, labelSmall: make(), labelLarge: make(), centerHole: make(), jukeboxAdapter: make(), jukeboxButton: make(),
    document: { getElementById(id) { return nodes.get(id); } },
    bindKnobControl(button, handlers) { button.handlers = handlers; },
    saveSettings() {}
  });
  const shared = read('js/index.js');
  const start = shared.indexOf('const controlMenuKnobUpdates');
  vm.runInContext(shared.slice(start, shared.indexOf("document.addEventListener('DOMContentLoaded'", start)), context);
  vm.runInContext(js.slice(js.indexOf('const sizeMenus ='), js.indexOf('// Limits')), context);
  context.setupSizeMenus();
  for (const name of ['record', 'label', 'hole']) context.bindControlMenuKnob(nodes.get('turntable-' + name + '-knob'), nodes.get('turntable-' + name + '-value'));
  const record = nodes.get('turntable-record-knob'), label = nodes.get('turntable-label-knob'), hole = nodes.get('turntable-hole-knob');
  const recordMenu = nodes.get('turntable-record-value'), labelMenu = nodes.get('turntable-label-value'), holeMenu = nodes.get('turntable-hole-value');
  record.handlers.home(); assert.equal(context.recordSize, 0); assert.equal(recordMenu.value, '0');
  record.handlers.nudge(1); assert.equal(context.recordSize, 7);
  record.handlers.nudge(1); assert.equal(record.attrs.get('aria-description'), '10″');
  record.handlers.drag(0, 42); assert.equal(context.recordSize, 12);
  record.handlers.nudge(1); assert.equal(context.recordSize, 12);
  recordMenu.value = '7'; recordMenu.dispatchEvent(new Event('change'));
  assert.equal(context.recordSize, 7); assert.equal(record.attrs.get('aria-description'), '7″');
  record.handlers.reset(); assert.equal(recordMenu.value, '12');
  label.handlers.end(); assert.equal(context.labelMode, 'large'); assert.equal(context.labelSmall.classes.has('hidden'), true);
  labelMenu.value = 'small'; labelMenu.dispatchEvent(new Event('change')); assert.equal(context.labelMode, 'small'); assert.equal(label.attrs.get('aria-description'), 'Small');
  label.handlers.reset(); assert.equal(context.labelMode, 'off'); assert.equal(label.attrs.get('aria-description'), 'Off');
  assert.equal(context.restoreLabelMode(null,'true','true'), 'large');
  assert.equal(context.restoreLabelMode(null,'true',null), 'small');
  assert.equal(context.restoreLabelMode('off','true','true'), 'off');
  context.applyHoleMode('large', true);
  assert.equal(hole.attrs.get('aria-description'), 'Large'); assert.equal(holeMenu.value, 'large');
  assert.equal(context.jukeboxAdapterEnabled, true);
  hole.handlers.home(); assert.equal(context.holeMode, 'off'); assert.equal(context.jukeboxAdapterEnabled, false);
  hole.handlers.reset(); assert.equal(context.holeMode, 'standard'); assert.equal(holeMenu.value, 'standard');
});

test('Instrument retains the centered display and Artwork, with all size menus and knobs in Controls', () => {
  const markup = read('tools/turntable.php'), css = read('css/turntable.css');
  const instrument = markup.split('<!-- CONTROLS -->')[0];
  const controls = markup.split('<!-- CONTROLS -->')[1].split('<!-- TIMELINE -->')[0];
  assert.doesNotMatch(instrument, /controls-knobs|turntable-(record|label|hole)-value/);
  assert.match(instrument, /class="module-footer wrapper colored">[\s\S]*?<button id="jukebox-button"/);
  assert.equal((instrument.match(/class="module-panel-menu-row"/g) || []).length, 1);
  assert.match(instrument, /title="Artwork">Artwork:/);
  for (const name of ['record','label','hole']) {
    assert.ok(controls.indexOf('id="turntable-' + name + '-value"') > controls.indexOf('class="controls-values wrapper"'));
    assert.ok(controls.indexOf('id="turntable-' + name + '-value"') < controls.indexOf('class="controls-sliders"'));
    assert.match(controls, new RegExp('id="turntable-' + name + '-knob"[^>]*aria-controls="turntable-' + name + '-value"[^>]*data-control-menu-knob'));
  }
  assert.doesNotMatch(css, /turntable-instrument-knobs|turntable-knob-value/);
  assert.match(js, /localStorage.setItem\('turntable.label_mode', labelMode\)/);
});
