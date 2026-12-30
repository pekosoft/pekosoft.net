const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const template = read('tools/bpm_calculator.php');
const resizeSource = read('js/resize_table.js');
const calculatorSource = read('js/bpm_calculator.js');
const widthKey = 'site.table-column-widths.v1:/bpm_calculator:table-0';
const unrelatedKey = 'site.table-column-widths.v1:/audio_player:track-table';

function element(naturalWidth = 100, height = 44) {
  const style = { removeProperty(name) { delete this[name]; }, setProperty(name, value) { this[name] = value; } };
  const classes = new Set();
  const attrs = new Set();
  const listeners = new Map();
  return {
    dataset: {}, style,
    classList: {
      contains: key => classes.has(key), add: key => classes.add(key),
      remove: (...keys) => keys.forEach(key => classes.delete(key)),
      toggle(key, enabled) { if (enabled) classes.add(key); else classes.delete(key); }
    },
    hasAttribute: key => attrs.has(key), setAttribute: key => attrs.add(key),
    toggleAttribute(key, enabled) { if (enabled) attrs.add(key); else attrs.delete(key); },
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener(name, callback) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(callback); },
    dispatch(name, event = {}) { for (const callback of listeners.get(name) || []) callback(event); },
    getBoundingClientRect() { const width = parseFloat(style.width) || naturalWidth; return { width, height, right: width, left: 0 }; },
    get clientWidth() { return this.getBoundingClientRect().width; },
    setPointerCapture() {}, closest() { return null; }
  };
}

function fixture({ grid = false, custom = true, otherTable = false } = {}) {
  const table = element(400);
  const resetButton = element();
  const headers = [
    Object.assign(element(44), { textContent: 'Play', dataset: { compactColumn: '' } }),
    Object.assign(element(110), { textContent: 'Value', dataset: { columnBaseWidth: '110' } }),
    Object.assign(element(130), { textContent: 'Ms' }),
    Object.assign(element(120), { textContent: 'Hz' })
  ];
  const headerRow = { cells: headers };
  headers.forEach(header => { header.parentElement = headerRow; header.closest = name => name === 'th' ? header : null; });
  headers[3].style.display = 'none';
  table.rows = [];
  table.tBodies = [];
  table.tHead = { querySelector: () => headers[0], contains: header => headers.includes(header) };
  table.parentElement = { clientWidth: 284 };
  table.clientLeft = 0;
  table.querySelectorAll = selector => selector === 'thead th' ? headers : selector === 'thead th[data-compact-column]' ? [headers[0]] : [];
  if (!otherTable && /<table\b[^>]*\bdata-reset-column-widths(?:[\s=>])/.test(template)) table.setAttribute('data-reset-column-widths');
  if (grid) table.classList.add('table-grid');

  const storage = new Map([[unrelatedKey, '{"Title":300}']]);
  if (custom) storage.set(widthKey, JSON.stringify({ Play: 100, Value: 200, Ms: 300, Hz: 250 }));
  const frames = [];
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  };
  let orderReset = false;
  const context = vm.createContext({
    document: { addEventListener() {}, getElementById: id => id === 'reset-button' ? resetButton : null,
      querySelectorAll: selector => selector === 'table' || selector === 'table.resizable-columns' ? [table] : [] },
    window: { location: { pathname: '/bpm_calculator' }, requestAnimationFrame: fn => frames.push(fn),
      TableColumnOrder: { setup() {}, reset() { orderReset = true; } } },
    localStorage, setTimeout() {},
    getComputedStyle: element => ({ display: element.style.display || 'table-cell', minWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }),
    MutationObserver: class { observe() {} disconnect() {} },
    ResizeObserver: class { observe() {} disconnect() {} }
  });
  // The Calculator itself restores defaults in its Reset handler before the shared
  // table handlers run. Extract and exercise that exact event handler as well.
  const start = calculatorSource.indexOf("resetButton.addEventListener('click'");
  const end = calculatorSource.indexOf('// HOLD', start);
  assert.ok(start >= 0 && end > start);
  const noop = () => {};
  Object.assign(context, { resetButton, stopPlayback: noop, timelineStartTime: 1, state: {},
    createDefaultState: () => ({}), timelineFollow: null, bpmTimelineRulers: null,
    volumeSlider: null, beatSoundSelect: null, toneTypeSelect: null, resultTable: {},
    calculateValues() { headers[3].style.display = 'none'; }, updateMasterOutputMute: noop,
    updateSoundButton: noop, updateLoopButton: noop, updatePlayheadButton: noop, updateGuidesButton: noop, updateFollowButton: noop });
  vm.runInContext(calculatorSource.slice(start, end), context);
  // TableViews resets Grid before resizable tables' rAF initialization.
  resetButton.addEventListener('click', () => { table.classList.remove('table-grid'); table.dispatch('tableviewchange'); });
  vm.runInContext(resizeSource + '\nsetupResizableTables();', context);
  while (frames.length) frames.shift()();
  return { context, table, headers, resetButton, storage, orderReset: () => orderReset };
}

for (const grid of [false, true]) {
  test(`BPM Calculator Reset removes persisted and inline custom widths from ${grid ? 'Grid' : 'Table'} mode`, () => {
    const f = fixture({ grid });
    if (!grid) assert.deepEqual(f.headers.slice(0, 3).map(h => h.style.width), ['100px', '200px', '300px']);
    f.resetButton.dispatch('click');
    assert.ok(f.orderReset());
    assert.equal(f.table.classList.contains('table-grid'), false);
    assert.equal(f.storage.has(widthKey), false);
    assert.deepEqual(f.headers.slice(0, 3).map(h => h.style.width), ['44px', '110px', '130px']);
    assert.equal(f.headers[3].dataset.columnWidth, undefined);
    assert.equal(f.table.style.width, '284px');
    f.headers[3].style.display = '';
    f.table.dispatch('tablecolumnchange');
    assert.equal(f.headers[3].style.width, '120px');
    assert.equal(f.storage.get(unrelatedKey), '{"Title":300}');
  });
}

test('BPM Calculator column widths can be resized and saved again after Reset', () => {
  const f = fixture();
  f.resetButton.dispatch('click');
  const value = f.headers[1];
  assert.equal(value.style.width, '110px');
  f.table.dispatch('pointerdown', { button: 0, target: value, clientX: 110, pointerId: 1, pointerType: 'mouse', preventDefault() {} });
  f.table.dispatch('pointermove', { clientX: 170 });
  f.table.dispatch('pointerup', { pointerType: 'mouse' });
  assert.equal(value.style.width, '170px');
  assert.equal(JSON.parse(f.storage.get(widthKey)).Value, 170);
  f.resetButton.dispatch('click');
  assert.equal(value.style.width, '110px');
  assert.equal(f.storage.has(widthKey), false);
});

test('the shared Reset button does not change widths of tables without the new opt-in', () => {
  const f = fixture({ otherTable: true });
  f.resetButton.dispatch('click');
  assert.ok(f.orderReset());
  assert.equal(f.headers[1].style.width, '200px');
  assert.equal(JSON.parse(f.storage.get(widthKey)).Value, 200);
});
