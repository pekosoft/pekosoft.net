const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'guides.js'), 'utf8');

function createTabs() {
  const values = new Map();
  const pending = [];
  const writes = [];
  const tabs = [];

  function createTab(slug, moduleIds = []) {
    const windowListeners = new Map();
    const documentListeners = new Map();
    const inputs = new Map(['guides', 'bright-guides', 'rulers'].map(id => [id, { checked: false }]));
    const settingsButtons = new Map();
    const moduleButtons = moduleIds.map(id => createButton(id, id !== 'instrument-guides-button'));
    const tab = { changes: [], moduleButtons, inputs };
    tabs.push(tab);

    function createButton(id, enabled) {
      const classes = new Set(enabled ? ['button-on'] : []);
      return {
        id,
        classList: {
          contains: name => classes.has(name),
          toggle(name, state) {
            if (state) classes.add(name);
            else classes.delete(name);
          }
        },
        setAttribute() {},
        closest() { return this; },
        click() {
          const next = !classes.has('button-on');
          this.classList.toggle('button-on', next);
          tab.changes.push({ id, enabled: next });
          const key = id === 'tool-guides-button' ? `meters.${slug}.guides`
            : id === 'instrument-guides-button' ? `${slug}.instrument_guides` : `${slug}.show_guides`;
          if (id === 'synth-guides') localStorage.setItem('synthesizer.timeline', JSON.stringify({ guides: next }));
          else localStorage.setItem(key, String(next));
          documentListeners.get('click')?.forEach(listener => listener({ target: this }));
        }
      };
    }

    ['guides', 'bright-guides', 'rulers'].forEach(id => settingsButtons.set(id, createButton('', false)));
    const localStorage = {
      get length() { return values.size; },
      key(index) { return [...values.keys()][index] ?? null; },
      getItem(key) { return values.get(key) ?? null; },
      setItem(key, value) {
        value = String(value);
        const oldValue = this.getItem(key);
        if (oldValue === value) return;
        values.set(key, value);
        writes.push({ tab, key, value });
        tabs.filter(other => other !== tab).forEach(other => pending.push(() => other.storage({ key, oldValue, newValue: value })));
      },
      removeItem(key) {
        const oldValue = this.getItem(key);
        if (oldValue === null) return;
        values.delete(key);
        tabs.filter(other => other !== tab).forEach(other => pending.push(() => other.storage({ key, oldValue, newValue: null })));
      }
    };
    const window = {
      location: { pathname: `/${slug}` },
      addEventListener(type, listener) {
        if (!windowListeners.has(type)) windowListeners.set(type, []);
        windowListeners.get(type).push(listener);
      },
      dispatchEvent(event) {
        windowListeners.get(event.type)?.forEach(listener => listener(event));
      }
    };
    const document = {
      getElementById: id => inputs.get(id) ?? null,
      querySelector(selector) {
        const id = selector.match(/data-setting-toggle="([^"]+)"/)?.[1];
        return settingsButtons.get(id) ?? null;
      },
      querySelectorAll: () => moduleButtons,
      addEventListener(type, listener) {
        if (!documentListeners.has(type)) documentListeners.set(type, []);
        documentListeners.get(type).push(listener);
      }
    };
    class CustomEvent {
      constructor(type, options) {
        this.type = type;
        this.detail = options.detail;
      }
    }
    vm.runInNewContext(source, { window, document, localStorage, CustomEvent });
    tab.window = window;
    tab.storage = event => windowListeners.get('storage')?.forEach(listener => listener(event));
    return tab;
  }

  function settle() {
    let processed = 0;
    while (pending.length) {
      assert.ok(processed++ < 1000, 'Cross-tab storage events must settle instead of toggling forever');
      pending.shift()();
    }
  }

  return { createTab, settle, values, writes };
}

test('global Guides changes are atomic and settle across tabs', () => {
  const browser = createTabs();
  const player = browser.createTab('player', ['tool-guides-button', 'guides-button']);
  const other = browser.createTab('drum_machine', ['tool-guides-button', 'timeline-guides-button']);
  browser.createTab('help');
  for (const enabled of [false, true, false, true]) {
    const start = browser.writes.length;
    player.window.PekoGuides.setGlobal(enabled);
    const globalWrites = browser.writes.slice(start).filter(write => write.key === 'global.guides');
    assert.deepEqual(globalWrites.map(write => write.value), [String(enabled)], 'No intermediate global states');
    browser.settle();
    assert.equal(browser.values.get('global.guides'), String(enabled));
    for (const tab of [player, other]) {
      assert.equal(tab.inputs.get('guides').checked, enabled);
      tab.moduleButtons.forEach(button => assert.equal(button.classList.contains('button-on'), enabled));
    }
    assert.equal(browser.writes.slice(start).filter(write => write.key === 'global.guides').length, 1, 'Receiving tabs must not rebroadcast');
  }
});

test('global Bright clears Instrument overrides along with other module overrides', () => {
  const browser = createTabs();
  const tapPad = browser.createTab('tap_pad');
  const localKeys = ['tap_pad.bright', 'player.instrument_bright', 'metronome.instrument_bright', 'bpm_curve.instrument_bright', 'tap_pad.timeline_bright', 'meters.tap_pad.bright', 'icons.preview_bright'];
  for (const key of localKeys) browser.values.set(key, 'true');
  browser.values.set('tap_pad.blink', '1');

  tapPad.window.PekoBrightGuides.setGlobal(false);
  for (const key of localKeys) assert.equal(browser.values.has(key), false);
  assert.equal(browser.values.get('tap_pad.blink'), '1');
  assert.equal(tapPad.window.PekoBrightGuides.getGlobal(), false);
});

test('queued storage events apply the latest state without writing it back', () => {
  const browser = createTabs();
  const player = browser.createTab('player', ['tool-guides-button', 'guides-button']);
  const other = browser.createTab('drum_machine', ['tool-guides-button', 'timeline-guides-button']);
  for (const [api, key] of [
    ['PekoGuides', 'global.guides'],
    ['PekoBrightGuides', 'global.bright_guides'],
    ['PekoRulers', 'global.rulers']
  ]) {
    player.window[api].setGlobal(false);
    player.window[api].setGlobal(true);
    const start = browser.writes.length;
    browser.settle();
    assert.equal(browser.values.get(key), 'true');
    assert.equal(other.window[api].getGlobal(), true);
    assert.equal(browser.writes.slice(start).filter(write => write.key === key).length, 0);
  }
});

test('local Guides toggles retain independent module states', () => {
  const browser = createTabs();
  const player = browser.createTab('player', ['tool-guides-button', 'guides-button']);
  player.window.PekoGuides.setGlobal(false);
  player.moduleButtons[0].click();
  assert.equal(player.inputs.get('guides').checked, true);
  assert.equal(player.moduleButtons[1].classList.contains('button-on'), false);
  player.moduleButtons[0].click();
  assert.equal(player.inputs.get('guides').checked, false);
});

test('Metronome Instrument guides remain independent until Settings Guides changes', () => {
  const browser = createTabs();
  const tab = browser.createTab('metronome', ['guides-button', 'instrument-guides-button']);
  tab.window.PekoGuides.setGlobal(false);
  tab.moduleButtons[1].click();
  assert.equal(tab.moduleButtons[0].classList.contains('button-on'), false);
  assert.equal(tab.moduleButtons[1].classList.contains('button-on'), true);
  const registry = JSON.parse(browser.values.get('global.guides.modules'));
  assert.equal(registry['metronome.show_guides'], false);
  assert.equal(registry['metronome.instrument_guides'], true);
  tab.window.PekoGuides.setGlobal(false);
  assert.equal(tab.moduleButtons[1].classList.contains('button-on'), false);
});

test('Metronome Instrument guides default off without losing explicit global or local choices', () => {
  const browser = createTabs();
  const key = 'metronome.instrument_guides';
  const other = browser.createTab('player', ['guides-button']);
  other.window.PekoGuides.syncPageRegistry();
  assert.equal(other.window.PekoGuides.getModuleState(key, false), false);
  const tab = browser.createTab('metronome', ['guides-button', 'instrument-guides-button']);
  assert.equal(tab.window.PekoGuides.getGlobal(), true);
  assert.equal(tab.window.PekoGuides.getModuleState(key, false), false);
  tab.window.PekoGuides.syncPageRegistry();
  assert.equal(tab.window.PekoGuides.getModuleState(key, false), false);
  tab.window.PekoGuides.setGlobal(true);
  assert.equal(tab.window.PekoGuides.getModuleState(key, false), true);
  browser.values.delete(key);
  const reopened = browser.createTab('metronome');
  assert.equal(reopened.window.PekoGuides.getModuleState(key, false), true);
  browser.values.set(key, 'false');
  assert.equal(reopened.window.PekoGuides.getModuleState(key, false), false);
  browser.values.clear();
  assert.equal(reopened.window.PekoGuides.getModuleState(key, false), false);
});

test('sitewide display controls clear Audio Calculator Instrument overrides from other pages', () => {
  const browser = createTabs();
  const tab = browser.createTab('tap_pad');
  for (const [name, key] of [['PekoGuides', 'guides'], ['PekoBrightGuides', 'bright'], ['PekoRulers', 'rulers']]) {
    const override = 'audio_calculator.instrument_' + key;
    browser.values.set(override, 'true');
    tab.window[name].setGlobal(false);
    assert.equal(browser.values.has(override), false, override);
  }
});

test('global Rulers clears Drum Machine Timeline override in other tabs', () => {
  const browser = createTabs();
  const settings = browser.createTab('tap_pad');
  const drum = browser.createTab('drum_machine');
  browser.values.set('drum_machine.rulers', 'true');
  browser.values.set('drum_machine.timeline_bright', 'true');
  settings.window.PekoRulers.setGlobal(false);
  browser.settle();
  assert.equal(browser.values.has('drum_machine.rulers'), false);
  assert.equal(browser.values.get('drum_machine.timeline_bright'), 'true');
  assert.equal(drum.window.PekoRulers.getGlobal(), false);
});

test('Turntable Instrument guides default off and follow a later sitewide choice', () => {
  const browser = createTabs();
  const tab = browser.createTab('player', ['guides-button']);
  const key = 'turntable.instrument_guides';
  tab.window.PekoGuides.syncPageRegistry();
  assert.equal(tab.window.PekoGuides.getModuleState(key, false), false);
  tab.window.PekoGuides.setGlobal(true);
  assert.equal(tab.window.PekoGuides.getModuleState(key, false), true);
  for (const [control, suffix] of [['PekoRulers', 'rulers'], ['PekoBrightGuides', 'bright']]) {
    const override = 'turntable.instrument_' + suffix;
    browser.values.set(override, 'true');
    tab.window[control].setGlobal(false);
    assert.equal(browser.values.has(override), false);
  }
});

test('Circle Instrument guides default off and explicit global display changes clear local overrides', () => {
  const browser = createTabs();
  const tab = browser.createTab('player', ['guides-button']);
  tab.window.PekoGuides.syncPageRegistry();
  const circle = browser.createTab('circle_of_fifths');
  const guide = 'circle_of_fifths.instrument_guides';
  assert.equal(circle.window.PekoGuides.getModuleState(guide, false), false);
  tab.window.PekoGuides.setGlobal(true);
  assert.equal(circle.window.PekoGuides.getModuleState(guide, false), true);
  browser.values.set(guide, 'false');
  assert.equal(circle.window.PekoGuides.getModuleState(guide, false), false);
  const ruler = 'circle_of_fifths.instrument_rulers';
  browser.values.set(ruler, 'true');
  tab.window.PekoRulers.setGlobal(false);
  assert.equal(browser.values.has(ruler), false);
});


test('Synthesizer Timeline Guides use the shared registry and clear nested local overrides', () => {
  const browser = createTabs();
  const settings = browser.createTab('player', ['guides-button']);
  settings.window.PekoGuides.setGlobal(false);
  const synth = browser.createTab('synthesizer', ['synth-guides']);
  const key = 'synthesizer.timeline_guides';
  const button = synth.moduleButtons[0];
  assert.equal(synth.window.PekoGuides.getModuleState(key, true), false);
  synth.window.PekoGuides.setGlobal(false);
  browser.settle();
  assert.equal(button.classList.contains('button-on'), false);
  button.click();
  assert.equal(JSON.parse(browser.values.get('global.guides.modules'))[key], true);
  assert.equal(JSON.parse(browser.values.get('synthesizer.timeline')).guides, true);
  assert.equal(synth.inputs.get('guides').checked, true);
  synth.window.PekoGuides.setGlobal(false);
  browser.settle();
  assert.equal(button.classList.contains('button-on'), false);
  synth.window.PekoGuides.setGlobal(true);
  browser.settle();
  assert.equal(button.classList.contains('button-on'), true);
  assert.equal(JSON.parse(browser.values.get('global.guides.modules'))[key], true);
});

test('explicit global Guides and Rulers clear Synthesizer overrides from other pages', () => {
  const browser = createTabs();
  const settings = browser.createTab('tap_pad');
  browser.values.set('synthesizer.timeline', JSON.stringify({ guides: false, unrelated: true }));
  browser.values.set('synthesizer.rulers', 'false');
  settings.window.PekoGuides.setGlobal(true);
  assert.deepEqual(JSON.parse(browser.values.get('synthesizer.timeline')), { unrelated: true });
  assert.equal(settings.window.PekoGuides.getModuleState('synthesizer.timeline_guides', false), true);
  settings.window.PekoRulers.setGlobal(true);
  assert.equal(browser.values.has('synthesizer.rulers'), false);
});


test('Global Guides clears Video Player Timeline and every shared Meters override in other tools', () => {
  const browser = createTabs();
  const settings = browser.createTab('clock');
  const affected = [
    'video_player.show_guides',
    'meters.guitar.guides',
    'meters.synthesizer.guides',
    'meters.video_player.guides',
    'player.show_guides',
    'meters.player.guides'
  ];
  for (const enabled of [true, false]) {
    for (const key of affected) browser.values.set(key, String(!enabled));
    browser.values.set('video_player.rulers', String(!enabled));
    browser.values.set('meters.video_player.mode', 'spectrogram');
    browser.values.set('player.rulers', String(!enabled));
    settings.window.PekoGuides.setGlobal(enabled);
    const registry = JSON.parse(browser.values.get('global.guides.modules'));
    for (const key of affected) {
      assert.equal(browser.values.has(key), false, key);
      assert.equal(registry[key], enabled, key);
    }
    assert.equal(browser.values.get('video_player.rulers'), String(!enabled));
    assert.equal(browser.values.get('player.rulers'), String(!enabled));
    assert.equal(browser.values.get('meters.video_player.mode'), 'spectrogram');
  }
});

test('Video and Audio Player Guides register Timeline and Meters independently before the next global change', () => {
  const browser = createTabs();
  const video = browser.createTab('video_player', ['guides-button', 'tool-guides-button']);
  const audio = browser.createTab('player', ['guides-button', 'tool-guides-button']);
  video.window.PekoGuides.setGlobal(true);
  browser.settle();
  video.moduleButtons[0].click();
  const registry = () => JSON.parse(browser.values.get('global.guides.modules'));
  assert.equal(registry()['video_player.show_guides'], false);
  for (const key of ['meters.video_player.guides', 'player.show_guides', 'meters.player.guides']) {
    assert.equal(registry()[key], true, key);
  }
  for (const button of audio.moduleButtons) assert.equal(button.classList.contains('button-on'), true);
  video.moduleButtons[1].click();
  assert.equal(registry()['meters.video_player.guides'], false);
  assert.equal(registry()['meters.player.guides'], true);
  video.window.PekoGuides.setGlobal(true);
  browser.settle();
  assert.equal(registry()['video_player.show_guides'], true);
  assert.equal(registry()['meters.video_player.guides'], true);
});

test('Global Rulers clears both Player Timelines and all Meters ruler overrides, not Guides or other settings', () => {
  const browser = createTabs();
  const settings = browser.createTab('clock');
  for (const enabled of [true, false]) {
    const affected = ['video_player.rulers', 'player.rulers',
      'meters.video_player.rulers', 'meters.guitar.rulers', 'meters.synthesizer.rulers'];
    for (const key of affected) browser.values.set(key, String(!enabled));
    browser.values.set('video_player.show_guides', String(!enabled));
    browser.values.set('video_player.seconds_ruler', String(!enabled));
    browser.values.set('meters.guitar.guides', 'on');
    settings.window.PekoRulers.setGlobal(enabled);
    for (const key of affected) assert.equal(browser.values.has(key), false, key);
    assert.equal(browser.values.get('video_player.show_guides'), String(!enabled));
    assert.equal(browser.values.get('video_player.seconds_ruler'), String(!enabled));
    assert.equal(browser.values.get('meters.guitar.guides'), 'on');
  }
});
