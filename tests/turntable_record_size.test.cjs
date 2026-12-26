const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('js/turntable.js');

function button() {
  const classes = new Set(), attrs = new Map();
  return {
    classes, attrs,
    classList: { toggle(name, value) { if (value) classes.add(name); else classes.delete(name); } },
    setAttribute(name, value) { attrs.set(name, value); }
  };
}

test('Record size selects a single diameter and migrates old outline choices', () => {
  const context = vm.createContext({
    recordSize: 12, platterWrapper: { dataset: {} },
    btn7in: button(), btn10in: button(), btn12in: button()
  });
  vm.runInContext(js.slice(js.indexOf('function applyRecordSize('), js.indexOf('function applyHoleMode(')), context);
  for (const size of [7, 10, 12, 7, 7, 1]) {
    const expected = [7, 10, 12].includes(size) ? size : 12;
    context.applyRecordSize(size);
    assert.equal(context.recordSize, expected);
    assert.equal(context.platterWrapper.dataset.recordSize, String(expected));
    for (const [n, b] of [[7, context.btn7in], [10, context.btn10in], [12, context.btn12in]]) {
      assert.equal(b.classes.has('button-on'), n === expected);
      assert.equal(b.attrs.get('aria-pressed'), String(n === expected));
    }
  }
  assert.equal(context.restoreRecordSize('12', 'true', 'true'), 12);
  assert.equal(context.restoreRecordSize(null, 'true', 'true'), 7);
  assert.equal(context.restoreRecordSize(null, 'false', 'true'), 10);
  assert.equal(context.restoreRecordSize(null, null, null), 12);
});

test('Record masks the unused platter without altering guide or spindle measurements', () => {
  const css = read('css/turntable.css'), markup = read('tools/turntable.php'), help = read('help/turntable.php');
  assert.match(markup, /class="turntable-wrapper" data-record-size="12"/);
  assert.match(markup, /title="Record size">Record:/);
  assert.doesNotMatch(markup, /diameter-ring|Toggle \d+ inch outline/);
  assert.match(css, /\.turntable-wrapper\s*\{[^}]*background:\s*var\(--black\)/);
  assert.match(css, /\.turntable\s*\{[^}]*clip-path:\s*circle\(calc\(var\(--record-size\) \/ 2\) at 50% 50%\)/);
  for (const size of [7, 10]) assert.match(css, new RegExp('data-record-size="' + size + '"\\] \\{\\s*--record-size: calc\\(100% \\* ' + size + ' / 12\\)'));
  assert.match(css, /#turntable-label-art\s*\{[^}]*width: var\(--record-size\);[^}]*height: var\(--record-size\)/);
  assert.match(js, /localStorage.setItem\('turntable.record_size', String\(recordSize\)\)/);
  assert.match(js, /applyRecordSize\(12\);/);
  assert.match(help, /Selects a 7&quot; record/);
});
