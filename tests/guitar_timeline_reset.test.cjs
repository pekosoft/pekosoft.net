const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
const guitar = read('guitar.js');
function section(start, end) {
  const first = guitar.indexOf(start);
  const last = guitar.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return guitar.slice(first, last);
}

function fixture(globalRulers) {
  const storage = new Map([
    ['global.rulers', String(globalRulers)],
    ['guitar.rulers', String(!globalRulers)],
    ['guitar.timeline_rulers', String(!globalRulers)],
    ['piano.rulers', 'true']
  ]);
  const nodes = new Map();
  function element(name = 'div') {
    const classes = new Set();
    const listeners = new Map();
    return {
      name, attributes: {}, children: [], clientWidth: 640, clientHeight: 240, scrollLeft: 0,
      classList: {
        contains: key => classes.has(key),
        toggle(key, value = !classes.has(key)) {
          if (value) classes.add(key); else classes.delete(key);
          return value;
        }
      },
      style: { setProperty(key, value) { this[key] = value; } },
      setAttribute(key, value) { this.attributes[key] = String(value); },
      appendChild(node) { this.children.push(node); return node; },
      replaceChildren() { this.children = []; },
      querySelectorAll() { return []; },
      addEventListener(key, callback) { listeners.set(key, callback); },
      click(event = {}) { listeners.get('click')(event); }
    };
  }
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, element(id));
    return nodes.get(id);
  }
  const layout = element('timeline-ruler-layout');
  node('timeline-container').querySelector = () => layout;
  const document = {
    getElementById: node,
    createElementNS: (ns, name) => element(name),
    createDocumentFragment: () => element('fragment')
  };
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: key => storage.delete(key)
  };
  const noop = () => {};
  const window = { addEventListener: noop, PekoGuides: { getGlobal: () => false },
    PekoRulers: { getGlobal: () => storage.get('global.rulers') === 'true' },
    PekoBrightGuides: { getTimelineBright: () => false } };
  const context = vm.createContext({
    window, document, localStorage, performance: { now: () => 1000 }, ResizeObserver: class { observe() {} },
    swipe: node('guitar-swipe'), leftHanded: node('guitar-left'), rotate: node('guitar-rotate'),
    rulers: node('guitar-rulers'), bright: node('guitar-bright'), grid: node('guitar-grid'), updateRotation: noop,
    voices: [], samples: new Map(), guitarSettings: [], activeChordKey: 'guitar.chord',
    capoControl: {}, root: {}, type: {}, tuning: {}, direction: {}, speed: {}, volume: {}
  });
  for (const key of ['setLoop', 'releaseBend', 'stopPendingStrum', 'selectDefaultChord', 'updateFretCount',
    'updateTuningLabels', 'applySound', 'updateShapes', 'resetFretHistory']) context[key] = noop;

  vm.runInContext(read('svg_timeline.js') + '\n' + read('guitar_timeline.js'), context);
  context.timeline = window.createGuitarTimeline({ noteName: midi => String(midi), useAudio: () => false, getAudioTime: () => 0 });
  vm.runInContext(section('  function getInstrumentToggle(key)', '  for (const [menu, key, fallback] of guitarSettings)') +
    section("  document.getElementById('reset-button').addEventListener", '\n  updateFretCount();'), context);

  return { storage, layout, timeline: node('rulers-button'), instrument: node('guitar-rulers'),
    grid: node('guitar-grid'), reset: node('reset-button'), plot: node('guitar-timeline-plot'),
    vertical: node('guitar-timeline-pitch') };
}

function assertVisibility(f, timeline, instrument) {
  assert.equal(f.layout.classList.contains('timeline-rulers-hidden'), !timeline);
  assert.equal(f.timeline.classList.contains('button-on'), timeline);
  assert.equal(f.timeline.attributes['aria-pressed'], String(timeline));
  assert.equal(f.grid.classList.contains('show-rulers'), instrument);
  assert.equal(f.instrument.attributes['aria-pressed'], String(instrument));
}

for (const globalRulers of [false, true]) {
  test('Guitar Reset restores both independently overridden Rulers to global ' + globalRulers, () => {
    const f = fixture(globalRulers);
    assertVisibility(f, !globalRulers, !globalRulers);
    f.reset.click();
    assertVisibility(f, globalRulers, globalRulers);
    assert.equal(f.storage.has('guitar.timeline_rulers'), false);
    assert.equal(f.storage.has('guitar.rulers'), false);
    assert.equal(f.storage.get('global.rulers'), String(globalRulers));
    assert.equal(f.storage.get('piano.rulers'), 'true');
    assert.equal(f.plot.attributes.viewBox, '0 0 640 240');
    if (globalRulers) assert.ok(f.vertical.children.length > 0);
    f.timeline.click();
    assertVisibility(f, !globalRulers, globalRulers);
    assert.equal(f.storage.get('guitar.timeline_rulers'), String(!globalRulers));
    assert.equal(f.storage.has('guitar.rulers'), false);
    f.reset.click();
    assertVisibility(f, globalRulers, globalRulers);
    assert.equal(f.storage.has('guitar.timeline_rulers'), false);
  });

  test('Guitar Reset help clicks do not change either ruler override when global is ' + globalRulers, () => {
    const f = fixture(globalRulers);
    f.reset.click({ ctrlKey: true });
    f.reset.click({ metaKey: true });
    assertVisibility(f, !globalRulers, !globalRulers);
    assert.equal(f.storage.get('guitar.timeline_rulers'), String(!globalRulers));
    assert.equal(f.storage.get('guitar.rulers'), String(!globalRulers));
  });
}
