const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "js", "circle_of_fifths.js"), "utf8");
const start = source.indexOf("    drawTimeline() {");
const end = source.indexOf("    getTimelineRowTop(", start);
assert.ok(start >= 0 && end > start);
const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js", "svg_timeline.js"), "utf8"), { window });
const draw = vm.runInNewContext(`(function ${source.slice(start, end).trim()})`, {
  window,
  performance: { now: () => 0 },
  TIMELINE_ROW_COUNT: 25,
  TIMELINE_START_MIDI: 48,
  TIMELINE_END_MIDI: 72,
});

for (const rulers of [true, false]) {
  for (const guides of [true, false]) {
    test(`Timeline rulers ${rulers}, guides ${guides} render independently`, () => {
      const labels = [];
      const lines = [];
      const blocks = [];
      const context = {
        setTransform() {}, clearRect() {}, beginPath() {},
        moveTo(x, y) { lines.push([x, y]); },
        lineTo(x, y) { lines.at(-1)?.push(x, y); }, stroke() {}, closePath() {},
        fillText(text) { labels.push(text); },
        fillRect(x) { blocks.push(x); },
      };
      draw.call({
        timelineCanvas: { width: 500, height: 250 },
        timelineContext: context,
        resizeTimeline() {},
        getRootColors: () => ({}),
        guidesOn: guides,
        timelineRulers: rulers,
        timelineEvents: [{ time: 0, midis: [60] }],
        timelineWindowMs: 30000,
        getTimelineNoteY: (midi, height) => (72 - midi + 0.5) * height,
        getTimelineRowTop: () => 10,
        midiToTimelineNoteName: (midi) => String(midi),
      });
      if (rulers) assert.ok(labels.length > 0 && labels.length < 25);
      else assert.equal(labels.length, 0);
      assert.equal(lines.length > 0, guides || rulers);
      if (rulers && !guides) {
        assert.ok(lines.every(([x1, y1, x2, y2]) => x1 === 34 && x2 === 500 && y1 === y2));
      }
      assert.equal(blocks.length, 1);
    });
  }
}

test('center arrows are commands and never use a grey selected or hover state', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'circle_of_fifths.css'), 'utf8');
  assert.match(css, /\.center-triangle\s*\{[^}]*fill:\s*var\(--white\)/);
  assert.doesNotMatch(css, /\.center-triangle(?:\.button-on|:hover)[^{]*\{[^}]*fill:\s*var\(--grey/);
  assert.doesNotMatch(source, /this\.arrow(?:Up|Down|Left|Right)Button\?\.classList\.toggle\("button-on"/);
});

test('radial guides follow all twelve chord boundaries and extend to the viewport edge', () => {
  const begin = source.indexOf('    renderRadialGuides() {');
  const finish = source.indexOf('    renderAngularRuler()', begin);
  const constants = { WHEEL_CENTER: 320, WHEEL_OUTER_RADIUS: 300, FULL_CIRCLE: Math.PI * 2, KEYS: Array(12), SVG_NS: 'svg' };
  const document = { createElementNS: () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }) };
  const drawGuides = vm.runInNewContext(`(function ${source.slice(begin, finish).trim()})`, { ...constants, document });
  for (const padding of [0, 32, 50, 80]) {
    const createGroup = () => ({ children: [], visible: null, bright: false, setAttribute(k,v) { this[k] = v; },
      classList: { toggle() {} }, replaceChildren() { this.children = []; }, appendChild(n) { this.children.push(n); } });
    const group = createGroup(), inner = createGroup();
    const instance = { radialGuidesGroup: group, innerGuidesGroup: inner, instrumentGuides: true, instrumentBright: true,
      getRadialGuideRadius: () => Math.SQRT2 * (320 + padding) + 1, polar: (x,y,r,a) => ({x:x+r*Math.cos(a), y:y+r*Math.sin(a)}) };
    drawGuides.call(instance);
    assert.equal(group.children.length, 12);
    assert.equal(inner.children.length, 12);
    for (const [slot, {attrs}] of group.children.entries()) {
      const inside = inner.children[slot].attrs;
      assert.equal(Number(inside.x1), 320); assert.equal(Number(inside.y1), 320);
      assert.ok(Math.abs(Math.hypot(Number(attrs.x1)-320, Number(attrs.y1)-320)-299)<.02);
      assert.ok(Math.abs(Math.hypot(Number(inside.x2)-320, Number(inside.y2)-320)-301)<.02);
      const dx = Number(attrs.x2) - 320, dy = Number(attrs.y2) - 320;
      assert.ok(Math.max(Math.abs(dx), Math.abs(dy)) >= 320 + padding);
      const expected = -Math.PI / 2 - Math.PI / 12 + slot * Math.PI / 6;
      assert.ok(Math.abs(Math.sin(Math.atan2(dy,dx) - expected)) < 0.0001);
    }
    instance.instrumentGuides = false;
    drawGuides.call(instance);
    assert.equal(group.display, 'none');
    assert.equal(group.children.length, 0);
    assert.equal(inner.children.length, 0);
  }
});

test('radial guide canvas spans rectangular module bounds and remains stationary during rotation', () => {
  const begin = source.indexOf('    getRadialGuideRadius() {');
  const finish = source.indexOf('    renderRadialGuides()', begin);
  const radius = vm.runInNewContext(`(function ${source.slice(begin, finish).trim()})`, { WHEEL_CENTER: 320 });
  for (const [width, height] of [[1200, 400], [400, 1000], [400, 400]]) {
    let view;
    const size = Math.min(width, height) - 16;
    const guideCanvas = { getBoundingClientRect: () => ({ left: 20, top: 30, width, height }),
      setAttribute(key, value) { assert.equal(key, 'viewBox'); view = value.split(' ').map(Number); } };
    const svg = { getBoundingClientRect: () => ({ left: 20 + (width - size) / 2, top: 30 + (height - size) / 2, width: size, height: size }) };
    const r = radius.call({ guideCanvas, svg, getRulerPadding: () => 50 });
    const [x,y,w,h] = view;
    assert.ok(Math.abs(x + w / 2 - 320) < 1e-9);
    assert.ok(Math.abs(y + h / 2 - 320) < 1e-9);
    assert.ok(Math.abs(w/h - width/height) < 1e-9);
    assert.ok(r > Math.hypot(w/2, h/2));
  }
  const rotatingGroups = source.slice(source.indexOf('    setWheelRotationAngle('), source.indexOf('    stopWheelAnimation()'));
  assert.doesNotMatch(rotatingGroups, /radialGuidesGroup|innerGuidesGroup|angularRulerGroup/);
});
