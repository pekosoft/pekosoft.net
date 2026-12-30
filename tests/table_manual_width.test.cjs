const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'resize_table.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'index.css'), 'utf8');
function createTable({ saved = null, last = null, compact = true, updates = false, parentWidth = 800 } = {}) {
  const storage = new Map(), observers = [];
  const url = updates ? '/updates' : '/reference';
  const key = 'site.table-column-widths.v1:' + url + ':table-0';
  if (saved) storage.set(key, JSON.stringify(saved));
  if (last) storage.set(key + ':last-resized', last);
  function element(width = 110, height = 40) {
    const classes = new Set(), attrs = new Set(), listeners = new Map();
    const style = { removeProperty(name) { delete this[name]; }, setProperty(name, value) { this[name] = value; } };
    return {
      style, dataset: {}, children: [], textContent: '',
      classList: {
        contains: name => classes.has(name), add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }
      },
      hasAttribute: key => attrs.has(key), setAttribute: key => attrs.add(key),
      toggleAttribute(key, enabled) { if (enabled) attrs.add(key); else attrs.delete(key); },
      querySelector() { return null; }, querySelectorAll() { return []; }, closest() { return null; },
      addEventListener(name, cb) { if (!listeners.has(name)) listeners.set(name, []); listeners.get(name).push(cb); },
      dispatch(name, event = {}) { for (const cb of listeners.get(name) || []) cb(event); },
      getBoundingClientRect() { const w = parseFloat(style.width) || width; return { width: w, height, right: w, left: 0 }; },
      get clientWidth() { return this.getBoundingClientRect().width; },
      setPointerCapture() {}
    };
  }
  const table = element(parentWidth);
  const header = names => names.map(name => Object.assign(element(), { textContent: name, dataset: { columnLabel: name } }));
  const headers = header(compact ? ['BPM','Writing','Play'] : ['BPM','Writing','Parity']);
  if (compact) headers[2].dataset.compactColumn = '';
  const row = {cells: headers};
  headers.forEach(h => { h.parentElement = row; h.closest = name => name === 'th' ? h : null; });
  table.rows = []; table.tBodies = [];
  table.parentElement = { clientWidth: parentWidth };
  table.clientLeft = 0;
  table.tHead = { querySelector: () => headers[0], contains: h => headers.includes(h) };
  if (updates) table.id = 'updates-table';
  else table.id = '';
  if (updates && saved) { storage.set('site.table-column-widths.v1:' + url + ':updates-table', JSON.stringify(saved)); storage.delete(key); }
  table.querySelectorAll = selector => selector === 'thead th' ? headers
    : selector === 'thead th[data-compact-column]' && compact ? [headers[2]] : [];
  const frames = [];
  const context = vm.createContext({
    window: { location: { pathname: url }, requestAnimationFrame: cb => frames.push(cb) },
    document: { addEventListener() {}, querySelectorAll: () => [table], getElementById: () => null },
    localStorage: {
      getItem: k => storage.get(k) ?? null, setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)
    },
    getComputedStyle: target => ({ display: target.style.display || 'table-cell', minWidth: '0px', paddingLeft: '0px', paddingRight: '0px' }),
    MutationObserver: class { observe() {} },
    ResizeObserver: class { constructor(cb) { this.cb=cb; observers.push(cb); } observe() {} disconnect() {} },
    setTimeout() {}
  });
  vm.runInContext(source + '\nsetupResizableTables();', context);
  const drain = () => { while (frames.length) frames.shift()(); };
  drain();
  return {
    table, headers, context, storage, key: updates ? 'site.table-column-widths.v1:' + url + ':updates-table' : key,
    widths: () => headers.map(h => Number(h.dataset.columnWidth)),
    drag(index, target) {
      const h = headers[index], x = h.getBoundingClientRect().right, width = h.getBoundingClientRect().width;
      table.dispatch('pointerdown', {target: h, button:0, pointerType:'mouse', pointerId:1, clientX:x, preventDefault() {}});
      table.dispatch('pointermove', {clientX:x + target - width});
      table.dispatch('pointerup', {pointerType:'mouse'});
      drain();
    },
    resizeViewport(width) { table.parentElement.clientWidth = width; observers.forEach(cb => cb()); drain(); },
    reset() { context.window.TableControls.reset(); drain(); }
  };
}
test('resizable tables retain the CSS minimum and have no maximum width', () => {
  const tableRule = css.match(/table\.resizable-columns\s*\{([^}]+)\}/)[1];
  assert.match(tableRule, /min-width:\s*100%/);
  assert.match(tableRule, /max-width:\s*none/);
  assert.doesNotMatch(css, /table\.resizable-columns\.compact-columns-only\s*\{[^}]*min-width:\s*0/);
});

test('Reference first fill column narrows to the requested width and only another column absorbs the deficit', () => {
  const f = createTable({ compact: true, parentWidth: 1000 });
  const before = f.widths();
  assert.ok(before[0] > 600);
  f.drag(0, 60);
  assert.equal(f.widths()[0], 60);
  assert.equal(f.widths()[2], before[2]);
  assert.equal(f.widths().reduce((a,b) => a+b,0), 1000);
  assert.equal(parseFloat(f.table.style.width), 1000);
  assert.equal(f.storage.get(f.key + ':last-resized'), 'BPM');
});

test('middle and last columns can narrow while total width remains at least the viewport', () => {
  for (const index of [1,2]) {
    const f = createTable({ compact:true,parentWidth:1000 });
    f.drag(index, 24);
    assert.equal(f.widths()[index], 24);
    assert.equal(f.widths().reduce((a,b) => a+b,0), 1000);
  }
});

test('custom widths preserve latest target after reload and viewport growth, expanding without an upper width cap', () => {
  const f = createTable({ saved: {BPM:60,Writing:900,Play:40}, last:'BPM',parentWidth:1000 });
  assert.deepEqual(f.widths(), [60,900,40]);
  f.resizeViewport(1600);
  assert.equal(f.widths()[0], 60);
  assert.equal(f.widths().reduce((a,b)=>a+b,0),1600);
  f.drag(0, 5000);
  assert.equal(f.widths()[0],5000);
  assert.ok(parseFloat(f.table.style.width)>1600);
});

test('noncompact table does not rebase a saved target into surplus space', () => {
  const f = createTable({ compact: false, saved: {BPM: 60, Writing: 48, Parity: 80}, last:'BPM',parentWidth: 1000 });
  assert.equal(f.widths()[0],60);
  assert.equal(f.widths().reduce((a,b)=>a+b,0),1000);
});

test('Updates keeps its full width and allows first-column narrowing', () => {
  const f = createTable({updates: true, compact: false, parentWidth: 1000});
  f.drag(0,60);
  assert.equal(f.widths()[0],60);
  assert.equal(parseFloat(f.table.style.width),1000);
});

test('Reset clears custom widths and target metadata, restoring full auto fill', () => {
  const f = createTable({ saved: {BPM:60,Writing:900,Play:40},last:'BPM',parentWidth:1000 });
  f.reset();
  assert.equal(f.storage.has(f.key),false);
  assert.equal(f.storage.has(f.key+':last-resized'),false);
  assert.equal(parseFloat(f.table.style.width),1000);
});
