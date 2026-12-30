const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'modules.js'), 'utf8');
function section(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return source.slice(first, last);
}

function createModule({ locked = false, wide = false } = {}) {
  function element(initial = []) {
    const classes = new Set(initial);
    return {
      hidden: false, attributes: {}, handlers: {},
      classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        contains: name => classes.has(name),
        toggle(name, enabled = !classes.has(name)) {
          if (enabled) classes.add(name); else classes.delete(name);
          return enabled;
        }
      },
      setAttribute(name, value) { this.attributes[name] = value; },
      addEventListener(name, fn) { this.handlers[name] = fn; },
      click() { return this.handlers.click(); }
    };
  }
  const buttons = Object.fromEntries(
    ['iconBtn', 'moreBtn', 'minimizeBtn', 'maximizeBtn', 'fullscreenBtn', 'closeBtn', 'header', 'actions', 'titleEl']
      .map(name => [name, element()])
  );
  const container = element(locked ? ['one-module-tool'] : []);
  const child = element(), root = element(), other = element();
  container.contains = target => target === container || target === child;
  container.querySelector = selector => ({
    '.module-minimize-btn': buttons.minimizeBtn,
    '.module-maximize-btn': buttons.maximizeBtn,
    '.module-fullscreen-btn': buttons.fullscreenBtn
  })[selector] || null;
  const iconPanel = element();
  const pageButton = element(['button-on']), tocButton = element(['button-on']);
  const values = new Map(), handlers = {}, exits = [];
  const document = {
    fullscreenElement: null,
    documentElement: root,
    createElement: () => ({ querySelector: () => element() }),
    addEventListener(name, fn) { handlers[name] = fn; },
    getElementById(id) {
      return ({ 'controls-container': container, 'controls-toggle': pageButton, 'controls-toggle-toc-button': tocButton })[id] || null;
    },
    exitFullscreen() {
      return new Promise((resolve, reject) => exits.push({
        finish(next = null) { document.fullscreenElement = next; handlers.fullscreenchange(); resolve(); },
        reject
      }));
    }
  };
  container.requestFullscreen = async () => { document.fullscreenElement = container; handlers.fullscreenchange(); };
  const context = vm.createContext({
    ...buttons, container, id: 'controls', iconPanel, document,
    Node: class {}, window: { addEventListener() {} }, console: { warn() {} },
    localStorage: { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) },
    updateIconPanelInset() {}, updateMinimizeButtonState() {},
    isTwoColumnLayoutActive: () => wide, syncModuleMoreButtonState() {},
    syncFirstModule() {}, syncMaximizedModuleState() {}
  });
  vm.runInContext(section('function isLockedModule(', 'function normalizeModuleOrder(') +
    section('  function collapseMore() {', '  const body = container.querySelector'), context);
  return {
    container, child, root, other, document, buttons, exits, values, pageButton, tocButton,
    toggle: () => context.toggleModule('controls'),
    fullscreen: () => buttons.fullscreenBtn.click(),
    setFullscreen(el) { document.fullscreenElement = el; handlers.fullscreenchange(); }
  };
}
for (const [name, action, cls, key, state] of [
  ['Close', p => p.buttons.closeBtn.click(), 'hidden', 'module_controls', 'hidden'],
  ['TOC toggle', p => p.toggle(), 'hidden', 'module_controls', 'hidden'],
  ['Minimize', p => p.buttons.minimizeBtn.click(), 'module-minimized', 'module_controls_state', 'minimized']
]) {
  test(name + ' waits for browser fullscreen exit before hiding or minimizing', async () => {
    const p = createModule();
    await p.fullscreen();
    const pending = action(p);
    assert.equal(p.exits.length, 1);
    assert.equal(p.container.classList.contains(cls), false);
    assert.equal(p.values.has(key), false);
    p.exits[0].finish();
    await pending;
    assert.equal(p.document.fullscreenElement, null);
    assert.equal(p.container.classList.contains(cls), true);
    assert.equal(p.values.get(key), state);
    assert.equal(p.buttons.fullscreenBtn.classList.contains('button-on'), false);
    if (cls === 'hidden') {
      assert.equal(p.pageButton.classList.contains('button-on'), false);
      assert.equal(p.tocButton.classList.contains('button-on'), false);
      await p.toggle();
      assert.equal(p.container.classList.contains('hidden'), false);
      assert.equal(p.values.get('module_controls_state'), 'normal');
    }
  });
}

test('module close exits a fullscreen descendant and module but preserves page fullscreen', async () => {
  const p = createModule();
  p.setFullscreen(p.child);
  const pending = p.buttons.closeBtn.click();
  p.exits[0].finish(p.container);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(p.exits.length, 2);
  assert.equal(p.container.classList.contains('hidden'), false);
  p.exits[1].finish(p.root);
  await pending;
  assert.equal(p.document.fullscreenElement, p.root);
  assert.equal(p.container.classList.contains('hidden'), true);
});

test('unrelated and page-wide fullscreen remain untouched', async () => {
  for (const key of ['root', 'other']) {
    const p = createModule();
    p.setFullscreen(p[key]);
    await p.buttons.closeBtn.click();
    assert.equal(p.exits.length, 0);
    assert.equal(p.document.fullscreenElement, p[key]);
    assert.equal(p.container.classList.contains('hidden'), true);
  }
});

test('failed fullscreen exit leaves the current module visible and unminimized', async () => {
  for (const control of ['closeBtn', 'minimizeBtn']) {
    const p = createModule();
    await p.fullscreen();
    const pending = p.buttons[control].click();
    p.exits[0].reject(new Error('Browser rejected exit'));
    await pending;
    assert.equal(p.container.classList.contains('hidden'), false);
    assert.equal(p.container.classList.contains('module-minimized'), false);
    assert.equal(p.values.size, 0);
    assert.equal(p.document.fullscreenElement, p.container);
  }
});

test('disabled close and minimize leave fullscreen untouched', async () => {
  const locked = createModule({ locked: true });
  await locked.fullscreen();
  await locked.buttons.closeBtn.click();
  await locked.buttons.minimizeBtn.click();
  assert.equal(locked.exits.length, 0);
  const wide = createModule({ wide: true });
  await wide.fullscreen();
  await wide.buttons.minimizeBtn.click();
  assert.equal(wide.exits.length, 0);
});
