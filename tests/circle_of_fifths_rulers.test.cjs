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
  const constants = { WHEEL_CENTER: 320, FULL_CIRCLE: Math.PI * 2, KEYS: Array(12), SVG_NS: 'svg' };
  const document = { createElementNS: () => ({ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }) };
  const drawGuides = vm.runInNewContext(`(function ${source.slice(begin, finish).trim()})`, { ...constants, document });
  for (const padding of [0, 32, 50, 80]) {
    const group = { children: [], visible: null, bright: false, setAttribute(k,v) { this[k] = v; },
      classList: { toggle() {} }, replaceChildren() { this.children = []; }, appendChild(n) { this.children.push(n); } };
    const instance = { radialGuidesGroup: group, instrumentGuides: true, instrumentBright: true,
      getRulerPadding: () => padding, polar: (x,y,r,a) => ({x:x+r*Math.cos(a), y:y+r*Math.sin(a)}) };
    drawGuides.call(instance);
    assert.equal(group.children.length, 12);
    for (const [slot, {attrs}] of group.children.entries()) {
      assert.equal(Number(attrs.x1), 320); assert.equal(Number(attrs.y1), 320);
      const dx = Number(attrs.x2) - 320, dy = Number(attrs.y2) - 320;
      assert.ok(Math.max(Math.abs(dx), Math.abs(dy)) >= 320 + padding);
      const expected = -Math.PI / 2 - Math.PI / 12 + slot * Math.PI / 6;
      assert.ok(Math.abs(Math.sin(Math.atan2(dy,dx) - expected)) < 0.0001);
    }
    instance.instrumentGuides = false;
    drawGuides.call(instance);
    assert.equal(group.display, 'none');
    assert.equal(group.children.length, 0);
  }
});
