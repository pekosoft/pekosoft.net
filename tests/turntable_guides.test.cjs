const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname, '../js/turntable.js'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../css/turntable.css'), 'utf8');
const rulerWindow = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/svg_timeline.js'), 'utf8'), { window: rulerWindow });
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
        rulerSpanFits: rulerWindow.PekoSvgTimeline.rulerSpanFits,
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
    const horizontalLabels = horizontal.filter(tick => tick.label);
    const verticalLabels = vertical.filter(tick => tick.label);
    assert.ok(horizontalLabels.length > 0 && horizontalLabels.length <= 7);
    assert.ok(verticalLabels.length > 0 && verticalLabels.length <= 7);
    const width = size + 24, height = size + 24;
    const snapX = position => Math.max(0.5, Math.min(width - 0.5, Math.round(position) + 0.5));
    const snapY = position => Math.max(0.5, Math.min(height + 0.5, Math.floor(position) + 0.5));
    for (const tick of horizontalLabels) {
      const x = snapX(tick.position), span = tick.label.length * 7 - (tick.label.includes('.') ? 3 : 0);
      const start = tick.labelPosition === 'before' ? x - 3 - span : x + 3;
      assert.ok(rulerWindow.PekoSvgTimeline.rulerSpanFits(start, start + span, 0, width, horizontal.map(t => snapX(t.position))));
    }
    for (const tick of verticalLabels) {
      const y = Math.max(12, Math.min(height - 4, snapY(tick.position) + tick.labelOffset));
      assert.ok(rulerWindow.PekoSvgTimeline.rulerSpanFits(y - 11, y + 3, 0, height, vertical.map(t => snapY(t.position))));
    }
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

test('Turntable restores more diameter numbers when the platter has more space', () => {
  const small = render(160), large = render(760);
  assert.equal(small.horizontal.length, large.horizontal.length);
  assert.equal(small.vertical.length, large.vertical.length);
  assert.ok(large.horizontal.filter(t => t.label).length > small.horizontal.filter(t => t.label).length);
  assert.ok(large.vertical.filter(t => t.label).length > small.vertical.filter(t => t.label).length);
});
