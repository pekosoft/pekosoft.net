const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../js/pointer_hold.js'), 'utf8');
function target() {
  const listeners = new Map();
  return {
    addEventListener(name, fn) { listeners.set(name, [...(listeners.get(name) || []), fn]); },
    fire(name, event = {}) { for (const fn of listeners.get(name) || []) fn(event); },
    setPointerCapture() {},
    releasePointerCapture(id) { this.fire('lostpointercapture', { pointerId: id }); },
  };
}
function setup() {
  const window = target(), document = target(), timers = new Map();
  let timerId = 0;
  function add(fn, repeating) { timers.set(++timerId, {fn, repeating}); return timerId; }
  function remove(id) { timers.delete(id); }
  function tick() {
    for (const [id, timer] of [...timers]) {
      if (!timers.has(id)) continue;
      if (!timer.repeating) timers.delete(id);
      timer.fn();
    }
  }
  const setInterval = fn => add(fn, true), setTimeout = fn => add(fn, false);
  Object.assign(window, {setInterval, clearInterval: remove});
  vm.runInNewContext(source, {window, document, setInterval, setTimeout, clearTimeout: remove,
    clearInterval: remove, Event: class { constructor(type) { this.type = type; } }});
  return {window, document, timers, tick};
}
const pointer = (id, extra = {}) => ({pointerId: id, button: 0, isPrimary: true, preventDefault() {}, ...extra});
test('repeat stops on release, cancellation, capture loss, blur, pagehide and hidden document', () => {
  for (const kind of ['pointerup','pointercancel','lostpointercapture','blur','pagehide','visibilitychange']) {
    const {window, document, timers, tick} = setup(), button = target();
    let count = 0;
    window.bindPekosoftRepeat(button, () => count++);
    button.fire('pointerdown', pointer(1)); tick();
    assert.equal(count, 2, kind);
    button.fire('pointerdown', pointer(2, {isPrimary:false})); tick();
    assert.equal(count, 3, kind);
    window.fire('pointerup', pointer(2)); tick(); assert.equal(count, 4, kind);
    if (kind === 'visibilitychange') { document.hidden = true; document.fire(kind); }
    else if (kind === 'lostpointercapture') button.fire(kind, pointer(1));
    else window.fire(kind, pointer(1));
    assert.equal(timers.size, 0, kind); tick(); assert.equal(count, 4, kind);
  }
});
test('delayed range repeat and keyboard click share safe cancel semantics', () => {
  const {window, document, timers, tick} = setup(), down = target(), up = target();
  let value = 50, changes = 0;
  const slider = {stepUp() { value++; }, stepDown() { value--; }, dispatchEvent() { changes++; }};
  window.bindPekosoftRangeButtons(slider, down, up);
  up.fire('pointerdown', pointer(1)); tick(); tick();
  assert.equal(value, 52);
  document.hidden = true; document.fire('visibilitychange'); tick();
  assert.equal(timers.size, 0); assert.equal(value, 52);
  up.fire('click', {detail: 1, preventDefault() {}}); assert.equal(value, 52);
  down.fire('click', {detail: 0}); assert.equal(value, 51);
  up.fire('pointerdown', pointer(3)); down.fire('pointerdown', pointer(4));
  assert.equal(timers.size, 1);
  window.fire('pointerup', pointer(3)); assert.equal(timers.size, 0);
  assert.equal(changes, 3);
});
test('control modifier and nonprimary pointer cannot start a repeat', () => {
  const {window, timers} = setup(), button = target();
  let starts = 0;
  window.bindPekosoftRepeat(button, () => starts++);
  for (const extra of [{ctrlKey: true}, {metaKey: true}, {isPrimary: false}, {button: 2}])
    button.fire('pointerdown', pointer(1, extra));
  assert.equal(starts, 0); assert.equal(timers.size, 0);
});


test('drag only follows the initiating pointer, and cannot survive a cancelled touch', () => {
  const {window} = setup(), knob = target();
  let starts = 0, stops = 0;
  const gesture = window.bindPekosoftPointerHold(knob, () => starts++, () => stops++);
  knob.fire('pointerdown', pointer(8));
  assert(gesture.owns(pointer(8))); assert(!gesture.owns(pointer(9)));
  knob.fire('pointerdown', pointer(9));
  assert.equal(starts, 1);
  knob.fire('blur');
  assert.equal(stops, 1); assert(!gesture.owns(pointer(8))); assert(!gesture.active);
});
test('BPM Circle arrows honor the authored slider limits rather than a hardcoded 300', () => {
  const source = fs.readFileSync(path.join(__dirname, '../js/bpm_circle.js'), 'utf8').replace(/\r\n/g, '\n');
  const start = source.indexOf('  initTempoControls() {');
  const end = source.indexOf('\n  }', start) + 4;
  const classSource = 'class Tool {' + source.slice(start, end) + '}; new Tool();';
  const actions = new Map(), window = { bindPekosoftRepeat(button, action) { actions.set(button, action); } };
  const tool = vm.runInNewContext(classSource, {window});
  const slider = {min:'1',max:'320',value:'319',addEventListener() {}};
  Object.assign(tool, {tempoSlider:slider, bpmInput:{value:'319'}, tempoIncreaseButton:'up', tempoDecreaseButton:'down', updateBPM() {}});
  tool.initTempoControls(); actions.get('up')(); assert.equal(tool.bpmInput.value, 320);
  actions.get('up')(); assert.equal(tool.bpmInput.value, 320);
  tool.bpmInput.value = 1; actions.get('down')(); assert.equal(tool.bpmInput.value, 1);
});
