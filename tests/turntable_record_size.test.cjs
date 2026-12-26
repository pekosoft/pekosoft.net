const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('js/turntable.js');

test('Record size selects a single diameter and migrates old outline choices', () => {
  const context = vm.createContext({
    recordSize: 12, platterWrapper: { dataset: {} },
    syncInstrumentKnob(name) { assert.equal(name, 'record'); }
  });
  vm.runInContext(js.slice(js.indexOf('function applyRecordSize('), js.indexOf('function applyHoleMode(')), context);
  for (const size of [0, 7, 10, 12, 0, 7, 1]) {
    const expected = [0, 7, 10, 12].includes(size) ? size : 12;
    context.applyRecordSize(size);
    assert.equal(context.recordSize, expected);
    assert.equal(context.platterWrapper.dataset.recordSize, String(expected));

  }
  assert.equal(context.restoreRecordSize('0', 'true', 'true'), 0);
  assert.equal(context.restoreRecordSize('', null, null), 12);
  assert.equal(context.restoreRecordSize('12', 'true', 'true'), 12);
  assert.equal(context.restoreRecordSize(null, 'true', 'true'), 7);
  assert.equal(context.restoreRecordSize(null, 'false', 'true'), 10);
  assert.equal(context.restoreRecordSize(null, null, null), 12);
});

test('Record sizes reveal the oversized platter without altering guide or spindle proportions', () => {
  const css = read('css/turntable.css'), markup = read('tools/turntable.php'), help = read('help/turntable.php');
  assert.match(markup, /class="turntable-wrapper" data-record-size="12"/);
  assert.match(markup, /\["record", "Record", "Record size", "12″", 3, 3\]/);
  assert.doesNotMatch(markup, /diameter-ring|Toggle \d+ inch outline/);
  assert.match(css, /\.turntable-stage::before\s*\{[^}]*width:\s*var\(--platter-size\)[^}]*background:\s*var\(--grey1\)[^}]*z-index:\s*3/);
  assert.match(css, /\.turntable-wrapper\s*\{[^}]*width:\s*calc\(var\(--platter-size\) \* 12 \/ 12\.5\)/);
  assert.match(css, /\.turntable\s*\{[^}]*background:\s*var\(--black\)/);
  assert.match(css, /data-record-size="0"\] \.turntable \{[^}]*background:\s*transparent/);
  assert.match(css, /data-record-size="0"\] :is\(#turntable-label-art, \.diameter-overlay\) \{[^}]*display:\s*none/);
  assert.match(css, /\.turntable\s*\{[^}]*clip-path:\s*circle\(calc\(var\(--record-size\) \/ 2\) at 50% 50%\)/);
  for (const size of [7, 10]) assert.match(css, new RegExp('data-record-size="' + size + '"\\] \\{\\s*--record-size: calc\\(100% \\* ' + size + ' / 12\\)'));
  assert.match(css, /#turntable-label-art\s*\{[^}]*width: var\(--record-size\);[^}]*height: var\(--record-size\)/);
  assert.match(js, /localStorage.setItem\('turntable.record_size', String\(recordSize\)\)/);
  assert.match(js, /applyRecordSize\(12\);/);
  assert.match(help, /Selects Off or a 7″, 10″ or 12″ record/);
});

test('Center labels use palette white without covering imported artwork', () => {
  const css = read('css/turntable.css');
  assert.match(css, /\.label-overlay\s*\{[^}]*background:\s*var\(--white\)/);
  assert.match(css, /#turntable-label-art:not\(\[hidden\]\)\) \.diameter-overlay \.label-overlay\s*\{[^}]*background:\s*transparent;[^}]*box-shadow: inset 0 0 0 1px var\(--white\)/);
});
