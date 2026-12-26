const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname, '../js/turntable.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../css/turntable.css'), 'utf8');
const draw = js.slice(js.indexOf('function drawDiameterGuides()'), js.indexOf('function updateInstrumentGuides()'));

function render(platterSize, showGuides = true, showRulers = true) {
  const result = {};
  const instrumentGuides = {
    hasAttribute: () => !showGuides && !showRulers,
    getBoundingClientRect: () => ({ top: 0, left: 0, width: platterSize + 64, height: platterSize + 48 }),
    classList: { contains: name => ({ 'show-guides': showGuides, 'show-rulers': showRulers })[name] },
    setAttribute() {}, replaceChildren() {}, appendChild() {}
  };
  const platterWrapper = {
    getBoundingClientRect: () => ({
      top: 36, left: 52, width: platterSize, height: platterSize
    })
  };
  vm.runInNewContext(draw + '\ndrawDiameterGuides();', {
    instrumentGuides, platterWrapper,
    getComputedStyle: node => ({
      color: 'white',
      getPropertyValue: name => node === platterWrapper
        ? css.match(new RegExp(name + ': ([0-9.]+%)'))?.[1]
        : ({ '--diameter-ruler-left': '40px', '--diameter-ruler-top': '24px' })[name]
    }),
    window: {
      PekoSvgUtils: { createElement: () => ({ setAttribute() {} }), setAttributes() {} },
      PekoSvgTimeline: {
        measureRulerText: label => label.length * 7 - (label.includes('.') ? 3 : 0),
        drawTickExtensions: (_, options) => { result.guides = options; },
        drawRulerCorner() {},
        drawHorizontalRuler: (_, options) => { result.horizontal = options.ticks; },
        drawVerticalRuler: (_, options) => { result.vertical = options.ticks; }
      }
    }
  });
  return result;
}

for (const size of [248, 320, 760]) {
  test(`label and spindle-hole ruler marks align with guide lines at ${size}px`, () => {
    const { guides, horizontal, vertical } = render(size);
    assert.equal(guides.horizontal, horizontal);
    assert.equal(guides.vertical, vertical);
    assert.equal(horizontal.length, 15);
    assert.equal(vertical.length, 15);
    assert.equal(horizontal.filter(tick => tick.label).length, size === 248 ? 6 : 7);
    assert.equal(vertical.filter(tick => tick.label).length, 7);
    const center = horizontal[0].position;
    for (const percentage of [32.79, 27.54, 12.46, 2.3]) {
      const radius = size * percentage / 200;
      assert.ok(horizontal.some(tick => tick.position === center - radius));
      assert.ok(horizontal.some(tick => tick.position === center + radius));
    }
  });
}

test('Turntable rulers and guides are independent', () => {
  const rulers = render(248, false);
  assert.ok(rulers.horizontal);
  assert.ok(!rulers.guides);
  const guides = render(248, true, false);
  assert.equal(guides.guides.horizontal.length, 15);
  assert.ok(!guides.horizontal);
  assert.deepEqual(render(248, false, false), {});
});

test('Instrument rulers default off, with an explicit global preference respected', () => {
  let saved = null;
  const instrumentDisplay = vm.runInNewContext(js.slice(js.indexOf('const instrumentDisplay ='), js.indexOf('function drawDiameterGuides()')) + '\ninstrumentDisplay', {
    localStorage: { getItem: key => key === 'global.rulers' ? saved : null },
    document: { getElementById: () => ({}) },
    window: { PekoBrightGuides: { getGlobal: () => false } }
  });
  const rulers = instrumentDisplay.find(control => control.name === 'rulers');
  assert.equal(rulers.fallback(), false);
  saved = 'true';
  assert.equal(rulers.fallback(), true);
  saved = 'false';
  assert.equal(rulers.fallback(), false);
});
