const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('js/turntable.js');

test('Instrument knobs have discrete detents, current values, independent defaults and shared interaction', () => {
  const make = () => {
    const attrs = new Map(), classes = new Set();
    return {
      attrs, classes, style: { setProperty(name, value) { attrs.set(name, value); } },
      setAttribute(name, value) { attrs.set(name, value); },
      classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); } },
      toggleAttribute(name, value) { if (value) attrs.set(name, ''); else attrs.delete(name); }
    };
  };
  const nodes = new Map();
  const context = vm.createContext({
    recordSize: 12, labelMode: 'off', holeMode: 'standard', jukeboxAdapterEnabled: false,
    platterWrapper: { dataset: {} }, labelSmall: make(), labelLarge: make(), centerHole: make(), jukeboxAdapter: make(), jukeboxButton: make(),
    document: { getElementById(id) { if (!nodes.has(id)) nodes.set(id, make()); return nodes.get(id); } },
    bindKnobControl(button, handlers) { button.handlers = handlers; },
    saveSettings() {}
  });
  vm.runInContext(js.slice(js.indexOf('const instrumentKnobs ='), js.indexOf('// Limits')), context);
  context.setupInstrumentKnobs();
  const record = nodes.get('turntable-record-knob'), label = nodes.get('turntable-label-knob'), hole = nodes.get('turntable-hole-knob');
  record.handlers.home(); assert.equal(context.recordSize, 0);
  assert.equal(record.attrs.get('aria-valuetext'), 'Off');
  record.handlers.nudge(1); assert.equal(context.recordSize, 7);
  record.handlers.nudge(1); assert.equal(record.attrs.get('aria-valuetext'), '10″');
  record.handlers.drag(0, 42); assert.equal(context.recordSize, 12);
  record.handlers.nudge(1); assert.equal(context.recordSize, 12);
  label.handlers.end(); assert.equal(context.labelMode, 'large'); assert.equal(context.labelSmall.classes.has('hidden'), true);
  label.handlers.nudge(-1); assert.equal(context.labelMode, 'small'); assert.equal(context.labelLarge.classes.has('hidden'), true);
  label.handlers.reset(); assert.equal(context.labelMode, 'off'); assert.equal(label.attrs.get('aria-valuetext'), 'Off');
  assert.equal(context.restoreLabelMode(null,'true','true'), 'large');
  assert.equal(context.restoreLabelMode(null,'true',null), 'small');
  assert.equal(context.restoreLabelMode('off','true','true'), 'off');
  context.applyHoleMode('large', true);
  assert.equal(hole.attrs.get('aria-valuetext'), 'Large');
  assert.equal(context.jukeboxAdapterEnabled, true);
  hole.handlers.home(); assert.equal(context.holeMode, 'off'); assert.equal(context.jukeboxAdapterEnabled, false);
  hole.handlers.reset(); assert.equal(context.holeMode, 'standard');
});

test('Instrument display and size knobs are separate sections and Artwork remains in More', () => {
  const markup = read('tools/turntable.php'), css = read('css/turntable.css');
  assert.match(markup, /class="turntable-display">[\s\S]*?class="controls-knobs wrapper turntable-instrument-knobs">/);
  assert.match(markup, /class="module-footer wrapper colored">[\s\S]*?<button id="jukebox-button"/);
  assert.equal((markup.match(/class="module-panel-menu-row"/g) || []).length, 1);
  assert.match(markup, /title="Artwork">Artwork:/);
  assert.match(css, /\.turntable-instrument-knobs\s*\{[^}]*border-top: 4px solid var\(--grey1\)/);
  assert.match(js, /localStorage.setItem\('turntable.label_mode', labelMode\)/);
});
