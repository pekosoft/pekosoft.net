const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = filename => fs.readFileSync(path.join(__dirname, '..', 'js', filename), 'utf8');
const source = read('metronome.js');
function segment(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return source.slice(first, last);
}
function element(id, on = false) {
  const classes = new Set(on ? ['button-on'] : []);
  return {
    id, style: {}, attributes: {},
    classList: {
      add: name => classes.add(name), remove: name => classes.delete(name),
      contains: name => classes.has(name),
      toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); }
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    getAttribute(name) { return this.attributes[name]; },
    getBoundingClientRect: () => ({ width: 0, height: 0 })
  };
}
for (const globalOn of [true, false]) {
  test('Metronome Reset restores Instrument off, Timeline Guides and Rulers global ' + globalOn, () => {
    const registry = { 'metronome.instrument_guides': true, 'metronome.show_guides': !globalOn, 'tap_pad.show_guides': globalOn };
    const storage = new Map([
      ['global.guides', String(globalOn)],
      ['global.rulers', String(globalOn)],
      ['global.bright_guides', 'true'],
      ['global.guides.modules', JSON.stringify(registry)],
      ['metronome.show_guides', String(!globalOn)],
      ['metronome.rulers', String(!globalOn)],
      ['other_tool.settings', 'unchanged']
    ]);
    const instrument = element('instrument-guides-button', true);
    const timeline = element('guides-button', !globalOn);
    const bright = element('instrument-bright-button');
    const overlay = element('metronome-instrument-guides');
    const buttons = [instrument, timeline, bright];
    let reset, visible = !globalOn;
    const noop = () => {};
    const context = vm.createContext({
      document: {
        body: { dataset: { toolStorage: 'metronome' } },
        querySelectorAll: () => buttons,
        getElementById: id => buttons.find(b => b.id === id) || null,
        querySelector: () => null, addEventListener() {}
      },
      window: { location: { pathname: '/metronome' }, matchMedia: () => ({ matches: false }), addEventListener() {}, dispatchEvent() {} },
      CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } },
      localStorage: {
        getItem: key => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, String(value)),
        removeItem: key => storage.delete(key)
      },
      instrumentGuides: overlay, instrumentGuidesButton: instrument,
      instrumentBrightButton: bright,
      btnGuides: timeline, btnHaptic: element('haptic-button'), resetButton: { addEventListener(name, handler) { reset = handler; } },
      stopMetronome: noop, finishTempoBend: noop, tempoBend: { setEnabled: noop },
      beatSoundSelect: {}, signatureSelect: null, updateBPM: noop,
      updateMasterSoundOutput: noop, updateSoundButton: noop, updateBlinkButton: noop,
      metronomeTimelineFollow: null, updateTimelineControlButtons: noop, volumeSlider: null,
      updateToggleButtons: noop,
      metronomeTimelineRulers: { setVisible(v, persist) { visible = v; assert.equal(persist, false); } },
      clearBeatSessionData: noop, updateBaseText: noop
    });
    vm.runInContext(read('guides.js'), context);
    vm.runInContext(segment('function updateInstrumentGuides(', "instrumentGuidesButton.addEventListener('click'") +
      segment("resetButton.addEventListener('click'", "togglePlayButton.addEventListener('click'"), context);
    // The stale registry is enough to keep guides enabled even without a direct override.
    assert.equal(context.window.PekoGuides.getModuleState('metronome.instrument_guides', false), true);
    reset();
    assert.equal(context.show_guides, globalOn);
    assert.equal(timeline.classList.contains('button-on'), globalOn);
    assert.equal(timeline.attributes['aria-pressed'], String(globalOn));
    assert.equal(visible, globalOn);
    assert.equal(instrument.classList.contains('button-on'), false);
    assert.equal(instrument.attributes['aria-pressed'], 'false');
    assert.equal(overlay.style.display, 'none');
    assert.equal(bright.classList.contains('button-on'), true);
    assert.equal(storage.has('metronome.instrument_guides'), false);
    assert.equal(storage.has('metronome.rulers'), false);
    assert.equal(storage.get('other_tool.settings'), 'unchanged');
    assert.equal(storage.get('global.guides'), String(globalOn));
    assert.equal(storage.get('global.rulers'), String(globalOn));
    assert.equal(JSON.parse(storage.get('global.guides.modules'))['metronome.instrument_guides'], false);
    // Simulates a subsequent resize/repaint and a reload: the registry no longer restores stale guides.
    context.updateInstrumentGuides();
    assert.equal(context.window.PekoGuides.getModuleState('metronome.instrument_guides', false), false);
    assert.equal(overlay.style.display, 'none');
  });
}
