const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname, '../js/guitar.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../css/guitar.css'), 'utf8');
const code = js.slice(js.indexOf('  function swipeFretAt('), js.indexOf("  grid.addEventListener('click'"));

const shapeFretCode = js.slice(js.indexOf('  const shapeFret ='), js.indexOf('  const physicalFret ='));

function harness(rotated, capoFret = 0) {
  const callbacks = {};
  const row = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 40, height: 40 }) };
  const target = (string, fret, isFret = true) => ({
    dataset: { string, fret },
    disabled: isFret && fret < capoFret,
    closest(selector) {
      return selector === '.guitar-string' ? row : isFret ? this : null;
    }
  });
  const taps = [];
  let hit;
  const grid = {
    classList: { contains: name => name === 'swipe-enabled' || (rotated && name === 'rotated') },
    addEventListener: (name, callback) => { callbacks[name] = callback; },
    contains: () => true
  };
  vm.runInNewContext('let gesture = null; let suppressClick = false;\n' + shapeFretCode + code, {
    capo: () => capoFret,
    grid, swipeString: string => taps.push(string),
    startSlide: drag => taps.push(drag.startFret),
    slideTo: (_, button) => taps.push(button.dataset.fret),
    commitFretEdit() {},
    document: { addEventListener: grid.addEventListener, elementFromPoint: () => hit },
    window: { addEventListener: grid.addEventListener }
  });
  const event = { button: 0, pointerId: 1, clientX: 0, clientY: 0 };
  const down = node => callbacks.pointerdown({ ...event, target: node });
  const move = (node, along = false) => {
    hit = node;
    callbacks.pointermove({ ...event, clientX: along === !rotated ? 20 : 0, clientY: along === rotated ? 20 : 0 });
  };
  return { target, down, move, taps };
}

for (const rotated of [false, true]) {
  test(`Guitar Swipe uses only frets: rotated=${rotated}`, () => {
    let { target, down, move, taps } = harness(rotated);
    down(target(0, 0, false)); // Open/mute strip.
    move(target(2, 3));
    assert.deepEqual(taps, []);

    ({ target, down, move, taps } = harness(rotated));
    down(target(0, 1));
    move(target(2, 0, false)); // Leaving the fretboard must not strum.
    assert.deepEqual(taps, []);
    move(target(2, 3));
    assert.deepEqual(taps, [0, 1, 2]);

    ({ target, down, move, taps } = harness(rotated));
    down(target(0, 1));
    move(target(0, 3), true);
    assert.deepEqual(taps, [1, 3]);
  });
}

test('Guitar Swipe ignores frets behind the capo and starts at the relative fret', () => {
  const { target, down, move, taps } = harness(false, 2);
  down(target(0, 1));
  move(target(0, 5), true);
  assert.deepEqual(taps, []);
  down(target(0, 3));
  move(target(0, 5), true);
  assert.deepEqual(taps, [1, 5]);
});

test('Guitar Swipe only overrides native touch gestures on frets', () => {
  const rules = [...css.matchAll(/([^{}]+)\{\s*touch-action:\s*none;/g)];
  assert.deepEqual(rules.map(match => match[1].trim()).filter(s => s.includes('swipe-enabled')), [
    '.guitar-neck.swipe-enabled .guitar-fret'
  ]);
});
