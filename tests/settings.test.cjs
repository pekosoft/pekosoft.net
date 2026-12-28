const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'settings.js'), 'utf8');

function createResetEnvironment() {
  class Storage {
    constructor(entries) { this.values = new Map(Object.entries(entries)); }
    get length() { return this.values.size; }
    key(index) { return [...this.values.keys()][index] ?? null; }
    getItem(key) { return this.values.get(key) ?? null; }
    setItem(key, value) { this.values.set(key, String(value)); }
    removeItem(key) { this.values.delete(key); }
    clear() { this.values.clear(); }
  }
  const localStorage = new Storage({
    'global.module_order': '["meters","tool"]',
    'global.theme': 'light',
    'global.maxwidth': 'false',
    'module_tool_state': 'maximized',
    'module_controls': 'hidden',
    'player.volume': '20',
    'notepad.text': 'Saved text'
  });
  const sessionStorage = new Storage({ 'player.recording': 'saved', 'meters.player.mode': 'level' });
  const events = [];
  const context = vm.createContext({
    Storage, localStorage, sessionStorage,
    document: {
      addEventListener() {},
      getElementById: id => id === 'stop-button' ? { click: () => events.push('stop') } : null
    },
    stopSitePlay: () => events.push('stop-site'),
    location: { reload: () => events.push('reload') },
    clearBackgroundImageSetting: () => new Promise(resolve => {
      context.finishBackgroundRemoval = () => { events.push('background-cleared'); resolve(); };
    })
  });
  const head = fs.readFileSync(path.join(__dirname, '..', 'elements', 'head.php'), 'utf8');
  const guardStart = head.indexOf("const resetStorageLockKey =");
  vm.runInContext(head.slice(guardStart, head.indexOf('} catch', guardStart)), context);
  vm.runInContext(source.slice(source.indexOf('  // Reset settings to defaults'), source.indexOf('  function normalizeGridSize(')), context);
  return { context, localStorage, sessionStorage, events };
}

test('Global Reset clears every stored scope and waits for background removal before reloading', async () => {
  const { context, localStorage, sessionStorage, events } = createResetEnvironment();
  const pending = context.resetSettings();
  assert.deepEqual([...localStorage.values], []);
  assert.deepEqual([...sessionStorage.values], [['pekosoft.reset-storage-lock', '1']]);
  assert.deepEqual(events, ['stop-site', 'stop']);
  localStorage.setItem('global.module_order', '["meters","tool"]');
  localStorage.setItem('notepad.text', 'Stale unload save');
  assert.deepEqual([...localStorage.values], []);
  context.finishBackgroundRemoval();
  await pending;
  assert.deepEqual(events, ['stop-site', 'stop', 'background-cleared', 'reload']);
  assert.deepEqual([...localStorage.values], []);
});

test('Global Reset does not reload before a failed background removal can be reported', async () => {
  const { context, events } = createResetEnvironment();
  context.clearBackgroundImageSetting = () => Promise.reject(new Error('Storage unavailable'));
  await assert.rejects(context.resetSettings(), /Storage unavailable/);
  assert.ok(!events.includes('reload'));
});

test('Global Reset confirms and then clears archived Audio Player files', async () => {
  const { context, localStorage, events } = createResetEnvironment();
  localStorage.setItem('player.playlist_records', 'saved audio');
  let confirmed = false;
  context.window = {
    location: context.location,
    confirm() { return confirmed; },
    AudioPlaylistMedia: { async clear() { events.push('audio-cleared'); } }
  };
  await context.resetSettings();
  assert.equal(localStorage.getItem('player.playlist_records'), 'saved audio');
  assert.deepEqual(events, []);
  confirmed = true;
  const pending = context.resetSettings();
  context.finishBackgroundRemoval();
  await pending;
  assert.equal(localStorage.getItem('player.playlist_records'), null);
  assert.deepEqual(events.slice(-3), ['background-cleared', 'audio-cleared', 'reload']);
});

test('Global Reset confirms and clears Video Player archives without touching unrelated stores', async () => {
  const { context, localStorage, events } = createResetEnvironment();
  localStorage.setItem('video_player.playlist_records', 'saved video');
  let confirmed = false;
  context.window = {
    location: context.location,
    confirm() { return confirmed; },
    AudioPlaylistMedia: { async clear() { events.push('audio-cleared'); } },
    VideoPlaylistMedia: { async clear() { events.push('video-cleared'); } }
  };
  await context.resetSettings();
  assert.equal(localStorage.getItem('video_player.playlist_records'), 'saved video');
  confirmed = true;
  const pending = context.resetSettings();
  context.finishBackgroundRemoval();
  await pending;
  assert.deepEqual(events.slice(-3), ['background-cleared', 'video-cleared', 'reload']);
  assert.equal(localStorage.getItem('video_player.playlist_records'), null);
});

test('selected background photos gain an overlay and removal restores the supplied background', () => {
  const classes = new Set();
  const properties = new Map();
  const revoked = [];
  const context = vm.createContext({
    Blob,
    URL: {
      createObjectURL: () => 'blob:photo',
      revokeObjectURL: url => revoked.push(url)
    },
    document: { documentElement: { style: {
      setProperty: (key, value) => properties.set(key, value),
      removeProperty: key => properties.delete(key)
    } } },
    backgroundBitmap: { classList: { toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name) } },
    settings: { backgroundImagePicker: { textContent: '' } }
  });
  vm.runInContext('let backgroundImageUrl = "";', context);
  vm.runInContext(source.slice(source.indexOf('  function applyBackgroundImageSetting('), source.indexOf('  // Reset settings to defaults')), context);
  context.applyBackgroundImageSetting(new Blob(['photo']));
  assert.equal(classes.has('background-photo'), true);
  assert.equal(properties.get('--selected-background-image'), 'url("blob:photo")');
  context.applyBackgroundImageSetting();
  assert.equal(classes.has('background-photo'), false);
  assert.equal(properties.has('--selected-background-image'), false);
  assert.deepEqual(revoked, ['blob:photo']);
});

test('pages without the developer Size control retain the saved grid size', () => {
  const context = vm.createContext({
    settings: { gridSizeValue: null },
    defaults: { gridSize: 16 },
    gridSizes: [8, 16, 32, 64],
    localStorage: { getItem: () => '64' },
    document: { documentElement: { style: { setProperty: (key, value) => { context.gridSize = value; } } } }
  });
  for (const [start, end] of [
    ['function normalizeGridSize(', 'function normalizeFontSize('],
    ['function getCurrentGridSize(', 'function setGridSize('],
    ['function applyGridSizeSetting(', 'function applyButtonTextSetting(']
  ]) {
    vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end)), context);
  }
  context.applyGridSizeSetting();
  assert.equal(context.gridSize, '64px');
  context.settings.gridSizeValue = { value: '32' };
  context.applyGridSizeSetting();
  assert.equal(context.gridSize, '32px');
});

test('the saved interface color applies before rendering and changes only grey1', () => {
  const colorSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'interface_color.js'), 'utf8');
  const values = new Map([['global.interface_color', 'blue']]);
  const style = new Map([['--grey2', '#444'], ['--color1', '#0080ff'], ['--color2', '#ff00ff']]);
  const classes = new Set();
  const events = [];
  const window = { dispatchEvent: event => events.push(event) };
  vm.runInNewContext(colorSource, {
    window,
    CustomEvent: class { constructor(type, { detail }) { Object.assign(this, { type, detail }); } },
    localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
    document: { documentElement: {
      style: { getPropertyValue: key => style.get(key), setProperty: (key, value) => style.set(key, value) },
      classList: { toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name) }
    } }
  });
  assert.equal(window.InterfaceColor.current(), 'blue');
  assert.equal(style.get('--grey1'), '#222233');

  values.set('global.alpha', 'true');
  window.InterfaceColor.apply();
  window.InterfaceColor.save('purple');
  assert.equal(values.get('global.interface_color'), 'purple');
  assert.equal(style.get('--grey1'), '#33223380');
  assert.ok(classes.has('alpha-enabled'));
  assert.equal(events.at(-1).detail.color, '#33223380');
  assert.equal(events.at(-1).type, 'interface-color-change');

  values.delete('global.alpha');
  window.InterfaceColor.apply();
  assert.equal(style.get('--grey1'), '#332233');
  const palette = new Set();
  const toc = fs.readFileSync(path.join(__dirname, '..', 'elements', 'toc.php'), 'utf8');
  const menu = toc.match(/<select id="interface-color-selector">([\s\S]*?)<\/select>/)[1];
  const options = Array.from(menu.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g),
    ([, id, label]) => [id, label]);
  assert.deepEqual(options, [['grey', 'Grey'], ['purple', 'Pink'], ['blue', 'Purple']]);
  for (const [name] of options) {
    window.InterfaceColor.save(name);
    assert.equal(window.InterfaceColor.current(), name);
    const color = style.get('--grey1');
    assert.match(color, /^#(?:22|33){3}$/);
    assert.ok(!palette.has(color), name);
    palette.add(color);
  }
  assert.deepEqual([...palette], ["#222222", "#332233", "#222233"]);
  values.set('global.interface_color', 'pink');
  assert.equal(window.InterfaceColor.current(), 'purple');
  for (const removed of ['red', 'green', 'teal', 'yellow', 'brown', 'orange']) {
    values.set('global.interface_color', removed);
    assert.equal(window.InterfaceColor.current(), 'grey');
  }
  window.InterfaceColor.save('constructor');
  assert.equal(window.InterfaceColor.current(), 'grey');
  assert.equal(style.get('--grey1'), '#222222');
  assert.equal(style.get('--grey2'), '#444');
  assert.equal(style.get('--color1'), '#0080ff');
  assert.equal(style.get('--color2'), '#ff00ff');
});

test('Screen saver uses Pekosoft floppy on general pages and keeps tool icons', () => {
  const start = source.indexOf('  function getScreenSaverIconName()');
  const end = source.indexOf('  function activateScreenSaver(', start);
  assert.ok(start >= 0 && end > start);
  const location = { pathname: '/', search: '' };
  const context = vm.createContext({ window: { location }, URLSearchParams, screenSaverToolIcons: ['piano'] });
  vm.runInContext(source.slice(start, end), context);
  for (const [pathname, search, icon] of [
    ['/', '', 'index'],
    ['/updates', '', 'index'],
    ['/help', '', 'index'],
    ['/help', '?t=piano', 'piano'],
    ['/piano', '', 'piano'],
    ['/audio_player', '', 'player'],
    ['/about', '?t=video_player', 'film']
  ]) {
    Object.assign(location, { pathname, search });
    assert.equal(context.getScreenSaverIconName(), icon, pathname + search);
  }
});

test('Settings Volume and Beat controls target General Help and reuse the knob interactions', () => {
  const toc = fs.readFileSync(path.join(__dirname, '..', 'elements', 'toc.php'), 'utf8');
  for (const [id, name, kind] of [['output-volume', 'Volume', 'field'], ['default-beat', 'Beat', 'menu']]) {
    for (const selector of [id, `${id}-knob`]) {
      const attrs = toc.match(new RegExp(`<[^>]+id="${selector}"[^>]*>`))?.[0];
      assert.ok(attrs, selector);
      assert.ok(attrs.includes(`data-help-entry="${name}"`), selector);
      assert.ok(attrs.includes(`data-help-kind="${kind}"`), selector);
      assert.ok(attrs.includes('data-help-release="index"'), selector);
    }
  }

  const defaults = new Map();
  const context = vm.createContext({
    window: {},
    localStorage: { getItem: key => defaults.get(key) },
  });
  vm.runInContext(source.slice(0, source.indexOf('const backgroundImageDatabaseName')), context);
  assert.equal(context.window.getDefaultBeatSound(), 'click');
  defaults.set('global.default_beat', 'hat');
  assert.equal(context.window.getDefaultBeatSound(), 'hat');
  defaults.set('global.default_beat', 'sticks');
  assert.equal(context.window.getDefaultBeatSound(), 'sticks');
  defaults.set('global.default_beat', 'invalid');
  assert.equal(context.window.getDefaultBeatSound(), 'click');
});

test('a numeric Settings knob starts dragging at zero, not at its default', () => {
  let handlers;
  const knob = {};
  const input = { value: '0', addEventListener() {} };
  const context = vm.createContext({
    getInputDecimals: () => 0,
    getStepValue: () => 1,
    syncNumericKnobAngle: () => {},
    attachKnobBehavior: (_, behavior) => { handlers = behavior; },
  });
  const start = source.indexOf('  function initNumericKnob(');
  vm.runInContext(source.slice(start, source.indexOf('  function initDiscreteKnob(', start)), context);
  context.initNumericKnob(knob, input, { defaultValue: 100, dragPixelsPerStep: 2 });
  assert.equal(handlers.onDragStart(), 0);
  input.value = '';
  assert.equal(handlers.onDragStart(), 100);
});

test('Max width defaults to off and preserves saved capped and full-width layouts', () => {
  const { localStorage } = createResetEnvironment();
  localStorage.removeItem('global.maxwidth');
  const input = { checked: false };
  const classes = new Set();
  const syncStates = [];
  const context = vm.createContext({
    localStorage,
    settings: { maxwidth: input },
    document: { documentElement: { classList: {
      toggle(name, enabled) { enabled ? classes.add(name) : classes.delete(name); }
    } } },
    syncToggleButtonState(control) { syncStates.push(control.checked); }
  });
  const start = source.indexOf('  function syncMaxwidth()');
  vm.runInContext(source.slice(start, source.indexOf('  // Save to localStorage', start)), context);

  context.syncMaxwidth();
  assert.equal(input.checked, false);
  assert.equal(classes.has('maxwidth-off'), false);
  localStorage.setItem('global.maxwidth', 'false');
  context.syncMaxwidth();
  assert.equal(input.checked, true);
  assert.equal(classes.has('maxwidth-off'), true);
  localStorage.setItem('global.maxwidth', 'true');
  context.syncMaxwidth();
  assert.equal(classes.has('maxwidth-off'), false);
  assert.deepEqual(syncStates, [false, true, false]);
});

test('menu knobs use existing choices, change handling and defaults', () => {
  const index = fs.readFileSync(path.join(__dirname, '..', 'js', 'index.js'), 'utf8');
  const start = index.indexOf('const controlMenuKnobUpdates');
  const end = index.indexOf("document.addEventListener('DOMContentLoaded'", start);
  const options = [
    { label: 'Click', value: 'click', defaultSelected: true },
    { label: 'Kick', value: 'kick' },
    { label: 'Hi-hat', value: 'hat' }
  ].map(option => ({ ...option, matches: () => false }));
  let handlers, observe, value = 'kick', changeCount = 0;
  const menu = {
    id: 'beat-sound-type',
    options,
    disabled: false,
    addEventListener(name, listener) { this[name] = listener; },
    dispatchEvent(event) { assert.equal(event.type, 'change'); changeCount++; this.change(); },
    get value() { return value; },
    set value(next) { value = next; options.forEach(option => { option.selected = option.value === next; }); }
  };
  const attributes = new Map();
  const knob = { style: { setProperty() {} }, hasAttribute: name => attributes.has(name), setAttribute: (name, label) => attributes.set(name, label) };
  const window = { getDefaultBeatSound: () => 'hat' };
  const context = vm.createContext({
    window, Event, MutationObserver: class { constructor(sync) { observe = sync; } observe() {} },
    bindKnobControl(control, options) { assert.equal(control, knob); handlers = options; }
  });
  vm.runInContext(index.slice(start, end), context);
  menu.value = 'kick';
  context.bindControlMenuKnob(knob, menu);
  assert.equal(attributes.get('aria-description'), 'Kick');
  handlers.nudge(-1);
  assert.equal(menu.value, 'click');
  assert.equal(changeCount, 1);
  handlers.home();
  assert.equal(changeCount, 1);
  handlers.reset();
  assert.equal(menu.value, 'hat');
  assert.equal(changeCount, 2);
  menu.value = 'kick';
  window.syncControlMenuKnob(menu);
  assert.equal(attributes.get('aria-description'), 'Kick');
  assert.equal(changeCount, 2);
  menu.disabled = true;
  observe();
  assert.equal(knob.disabled, true);
  handlers.nudge(-1);
  assert.equal(menu.value, 'kick');
  assert.equal(changeCount, 2);
  menu.disabled = false;
  menu.id = 'tone-type';
  observe();
  handlers.reset();
  assert.equal(menu.value, 'click');

  menu.id = 'length-select';
  options.splice(0, options.length,
    { label: '7.25 (recorded)', value: 'custom', matches: () => true },
    { label: '4', value: '4', matches: () => false },
    { label: '8', value: '8', defaultSelected: true, matches: () => false });
  menu.value = 'custom';
  window.syncControlMenuKnob(menu);
  assert.equal(attributes.get('aria-description'), '7.25 (recorded)');
  handlers.home();
  assert.equal(menu.value, '4');
  handlers.reset();
  assert.equal(menu.value, '8');
});

test('all numeric Settings fields follow the phone keyboard guard', () => {
  const toc = fs.readFileSync(path.join(__dirname, '..', 'elements', 'toc.php'), 'utf8');
  const fields = [...toc.matchAll(/<input\b[^>]*\btype="number"[^>]*>/g)].map(([field]) => field);
  assert.equal(fields.length, 5);
  for (const id of ['output-volume', 'default_bpm', 'default_rpm', 'a4_hz', 'speed_of_sound']) {
    const field = fields.find(field => field.includes(`id="${id}"`));
    assert.ok(field, id);
    assert.match(field, /\binputmode="none"/);
  }
  assert.doesNotMatch(toc, /\bsettings-native-field\b/);
  assert.match(toc, /class="setting-row settings-native-menu"[^>]*>\s*<label for="default-beat"/);
  assert.match(source, /setting-row:not\(\.background-image-row, \.settings-native-menu\) :is\(label, input, select\)/);
});

test('Font settings reduce body text without changing fixed headings', () => {
  const values = new Map();
  const context = vm.createContext({
    window: {},
    document: { documentElement: { style: { setProperty: (key, value) => values.set(key, value) } } }
  });
  vm.runInContext(source.slice(source.indexOf('window.applyFontSize = function')), context);
  for (const [size, expected] of [['small', '16px'], ['medium', '20px'], ['large', '24px'], ['invalid', '20px']]) {
    context.window.applyFontSize(size);
    assert.deepEqual([...values], [['--font-size', expected]]);
  }
});
