const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const source = read('js/reference.js');
const referenceSource = source.slice(0, source.indexOf("modeButtons.bpm.addEventListener('click'"));

function setup() {
  const classes = () => {
    const set = new Set();
    return {
      contains: name => set.has(name),
      toggle(name, enabled) { if (enabled) set.add(name); else set.delete(name); }
    };
  };
  function button(index) {
    const icon = { attributes: { href: '/icons.svg#asterisk' },
      getAttribute(name) { return this.attributes[name]; },
      setAttribute(name, value) { this.attributes[name] = value; } };
    const label = { textContent: 'COL ' + (index + 1) };
    return { hidden: index >= 11, title: 'Toggle column ' + (index + 1),
      classList: classes(), attributes: {},
      querySelector: selector => selector === 'use' ? icon : label,
      setAttribute(name, value) { this.attributes[name] = value; } };
  }
  const buttons = Array.from({ length: 19 }, (_, index) => button(index));
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, { classList: classes(), closest: () => ({}) });
      return elements.get(id);
    },
    querySelectorAll: () => buttons,
    querySelector: () => ({})
  };
  const storage = new Map();
  const context = vm.createContext({ document, window: {}, localStorage: {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value)
  }, console });
  vm.runInContext(read('js/tempi.js') + '\n' + read('js/cables.js') + '\n' + referenceSource, context);
  // Exercise the actual mode and column-toggle handlers; table rendering is covered by reference_grid.test.cjs.
  vm.runInContext('renderView = () => {}; updateReferenceUrl = () => {};', context);
  return { context, buttons, storage };
}

test('Reference hidden column buttons explicitly override the shared square-button display', () => {
  const commonCss = read('css/index.css');
  const referenceCss = read('css/reference.css');
  assert.match(commonCss, /\.square\s*\{\s*display:\s*flex\s*;/);
  assert.match(referenceCss, /\.reference-column-buttons\s+button\[hidden\]\s*\{\s*display:\s*none\s*;/,
    'UA hidden is overridden by .square in Icon mode unless a higher-specificity author rule hides it.');
});

test('Reference menu shows all and only valid columns as switching between Cable, BPM and shorter tables', () => {
  const { context, buttons, storage } = setup();
  for (const [mode, expected] of [['cables', 19], ['bpm', 11], ['tempi', 3], ['notes', 8],
    ['scales', 6], ['chords', 6], ['prefixes', 5], ['cables', 19]]) {
    context.setMode(mode);
    const visible = buttons.filter(button => !button.hidden);
    assert.equal(visible.length, expected, mode);
    assert.ok(visible.every(button => !/^Toggle column \d+$/.test(button.title)));
    assert.ok(visible.every(button => button.querySelector('use').getAttribute('href') !== '/icons.svg#asterisk'));
    assert.equal(buttons.findIndex(button => button.hidden), expected === 19 ? -1 : expected);
    if (mode === 'bpm') {
      assert.ok(visible.some(button => /^Toggle Prime factors column$/i.test(button.title)));
      assert.equal(visible[10].title, 'Toggle Play column');
    }
  }
  context.toggleColumn(18);
  assert.equal(buttons[18].attributes['aria-pressed'], 'false');
  context.setMode('bpm');
  assert.equal(buttons[18].hidden, true);
  context.toggleColumn(18);
  context.setMode('cables');
  assert.equal(buttons[18].hidden, false);
  assert.equal(buttons[18].attributes['aria-pressed'], 'false');
  assert.equal(JSON.parse(storage.get('reference.column_visibility')).cables[18], false);
});
