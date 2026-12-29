const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');

test('TOC inserts before or after the intended row without changing the source order', () => {
  const context = vm.createContext({});
  vm.runInContext(read('drag.js'), context);
  const original = ['tool', 'controls', 'timeline', 'panel'];
  const move = (source, target, after) =>
    Array.from(context.moveModuleOrderEntry(original, source, target, after));
  assert.deepEqual(move('tool', 'panel', true), ['controls', 'timeline', 'panel', 'tool']);
  assert.deepEqual(move('panel', 'tool', false), ['panel', 'tool', 'controls', 'timeline']);
  assert.deepEqual(move('timeline', 'timeline', true), original);
  assert.deepEqual(move('timeline', 'missing', true), original);
  assert.deepEqual(original, ['tool', 'controls', 'timeline', 'panel']);
});

test('shared module reorder saves and applies the same order while preserving absent module slots', () => {
  const source = read('modules.js');
  const start = source.indexOf('function commitModuleOrder(');
  const end = source.indexOf('function isTwoColumnLayoutEnabled(', start);
  assert.ok(start >= 0 && end > start);
  const saved = ['tool', 'controls', 'timeline', 'markers', 'playlist', 'history', 'panel', 'meters'];
  const calls = [];
  const context = vm.createContext({
    loadModuleOrder: () => saved,
    saveModuleOrder: order => calls.push(Array.from(order)),
    applyModuleOrder: order => calls.push(Array.from(order))
  });
  vm.runInContext(source.slice(start, end), context);
  context.commitModuleOrder(['panel', 'controls', 'timeline', 'tool']);
  const expected = ['panel', 'controls', 'timeline', 'markers', 'playlist', 'history', 'tool', 'meters'];
  assert.deepEqual(calls, [expected, expected]);
});

test('every module type hides its content when minimized, including Markers', () => {
  const moduleIds = JSON.parse(read('modules.js').match(/const moduleIds = (\[[^\n]+\]);/)[1]);
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'index.css'), 'utf8');
  const rules = css.match(/\/\* Minimized: hide everything except the header \*\/([\s\S]*?)\.container\.module-minimized \{/)[1];
  for (const id of moduleIds) {
    assert.match(rules, new RegExp(`body > #${id}-container\\.module-minimized > \\*:not\\(\\.module-header\\)`), id);
  }
});

test('module dragging is blocked only for maximized or module-fullscreen layout', () => {
  const document = { fullscreenElement: null };
  const context = vm.createContext({ document });
  vm.runInContext(read('drag.js'), context);
  let maximized = false;
  const module = { classList: { contains: name => name === 'module-maximized' && maximized } };
  assert.equal(context.isModuleDragDisabled(module), false);
  document.fullscreenElement = module;
  assert.equal(context.isModuleDragDisabled(module), true);
  document.fullscreenElement = { id: 'page-fullscreen' };
  assert.equal(context.isModuleDragDisabled(module), false);
  maximized = true;
  assert.equal(context.isModuleDragDisabled(module), true);
  document.fullscreenElement = null;
  maximized = false;
  assert.equal(context.isModuleDragDisabled(module), false);
});
