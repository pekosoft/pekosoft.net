const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const source = read('js/piano.js');
const sharedGuides = read('js/guides.js');
const registryKey = 'global.guides.modules';

function fixture(guides, rulers) {
  const storage = new Map(Object.entries({
    'global.guides': String(!guides),
    'global.rulers': String(rulers),
    'global.default_bpm': '90',
    'piano.settings': JSON.stringify({ timelineGuides: !guides, volume: 75 }),
    'piano.rulers': String(!rulers),
    'global.bright_guides': String(rulers),
    'piano.timeline_bright': String(!rulers),
    [registryKey]: JSON.stringify({ 'piano.timeline_guides': !guides, 'audio_calculator.instrument_guides': guides })
  }));
  const nodes = new Map();
  const events = [];
  const node = id => {
    if (!nodes.has(id)) {
      const classes = new Set();
      const attrs = new Map();
      const listeners = new Map();
      nodes.set(id, {
        id, classList: {
          add: (...keys) => keys.forEach(key => classes.add(key)),
          remove: (...keys) => keys.forEach(key => classes.delete(key)),
          contains: key => classes.has(key),
          toggle(key, enabled) { if (enabled) classes.add(key); else classes.delete(key); }
        },
        addEventListener(name, callback) { listeners.set(name, callback); },
        click() { listeners.get('click')?.(); },
        setAttribute: (key, val) => attrs.set(key, val),
        getAttribute: key => attrs.get(key),
        querySelector: () => null
      });
    }
    return nodes.get(id);
  };
  const window = { location: { pathname: '/piano' }, addEventListener() {}, dispatchEvent() {}, PekoSvgTimeline: {
    drawTickExtensions() { events.push('guides-rendered'); }, getGuideStrokeWidth: () => 2
  } };
  const document = { documentElement: {}, body: { dataset: { toolStorage: 'piano' } }, addEventListener() {},
    getElementById: node, querySelector: () => null,
    querySelectorAll: selector => selector === 'button' ? [node('timeline-guides-button')] : [],
    createElementNS: () => ({ setAttribute() {} })
  };
  const context = vm.createContext({
    document, window, localStorage: { getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)), removeItem: key => storage.delete(key) },
    getComputedStyle: () => ({ getPropertyValue: () => '' }), clearTimeout() {}, setTimeout: () => 1
  });
  vm.runInContext(sharedGuides, context);
  vm.runInContext(source + '\nglobalThis.PianoClass = Piano;', context);
  const piano = Object.assign(Object.create(context.PianoClass.prototype), {
    recordingNotesHeld: new Set(), activeRollNotes: new Map(),
    timelineGuides: !guides, timelineBright: !rulers,
    rollScroll: { clientWidth: 800, clientHeight: 200, scrollTop: 0 },
    rollWindowMs: 8000, rollKeys: [{ note: 'C4' }], rollRowHeight: 24,
    rollGuidePlot: { replaceChildren() { events.push('clear-plot'); }, appendChild() {} },
    timelineRulers: { setVisible(enabled, persist) { events.push(['rulers', enabled, persist]); }, render() {}, getVisible: () => rulers }
  });
  const noop = () => {};
  for (const name of ['stopGuide', 'stopPlayback', 'releasePlaybackNotes', 'applyRangeMode', 'updateMasterGain',
    'updateNoteLabels', 'updateOctaveLabels', 'savePlaylistSelection', 'renderPlaylist', 'syncRecordingControls',
    'updateRecordingText', 'updateActionButtonStates']) piano[name] = noop;
  piano.initTimelineButtons();
  piano.initResetButton();
  // Settings can change after Piano is initialized. Reset must read the current shared value.
  storage.set('global.guides', String(guides));
  return { piano, storage, events, node, window };
}

for (const guides of [false, true]) for (const rulers of [false, true]) {
  test(`Piano Reset uses current Guides=${guides}, Rulers=${rulers} and syncs timeline immediately`, () => {
    const { piano, storage, events, node, window } = fixture(guides, rulers);
    assert.equal(node('timeline-guides-button').classList.contains('button-on'), !guides);
    node('reset-button').click();
    assert.equal(piano.timelineGuides, guides);
    assert.equal(node('timeline-guides-button').classList.contains('button-on'), guides);
    assert.equal(node('timeline-guides-button').getAttribute('aria-pressed'), String(guides));
    assert.ok(events.includes('clear-plot'));
    assert.equal(events.includes('guides-rendered'), guides);
    assert.deepEqual(events.find(event => Array.isArray(event)), ['rulers', rulers, false]);
    assert.equal(storage.has('piano.settings'), false);
    assert.equal(storage.has('piano.rulers'), false);
    assert.equal(storage.get('global.rulers'), String(rulers));
    assert.equal(storage.get('global.guides'), String(guides));
    const registry = JSON.parse(storage.get(registryKey));
    assert.equal(registry['piano.timeline_guides'], guides);
    assert.equal(registry['audio_calculator.instrument_guides'], guides);
    assert.equal(storage.has('piano.timeline_bright'), false);
    assert.equal(piano.timelineBright, storage.get('global.bright_guides') === 'true');
    assert.equal(node('timeline-bright-button').classList.contains('button-on'), piano.timelineBright);
    assert.equal(piano.bpm, 90);
    // A manual toggle after Reset must still keep the button and drawing in sync.
    events.length = 0;
    node('timeline-guides-button').click();
    assert.equal(piano.timelineGuides, !guides);
    assert.equal(node('timeline-guides-button').getAttribute('aria-pressed'), String(!guides));
    assert.equal(JSON.parse(storage.get('piano.settings')).timelineGuides, !guides);
    assert.equal(events.includes('guides-rendered'), !guides);
  });
}
