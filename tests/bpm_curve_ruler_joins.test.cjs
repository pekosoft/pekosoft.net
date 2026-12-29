const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function elem(name) {
  return {
    name, attributes: {}, children: [],
    setAttribute(key, value) { this.attributes[key] = String(value); },
    appendChild(child) { this.children.push(child); },
    replaceChildren(...children) { this.children = children; }
  };
}

for (const dpr of [1, 1.25, 2]) {
  for (const bright of [false, true]) {
    test(`BPM Curve ruler joins remain connected at DPR ${dpr}, Bright ${bright}`, () => {
      const window = { devicePixelRatio: dpr, addEventListener() {} };
      const context = vm.createContext({
        window, document: {
          documentElement: {}, createElementNS: (_, name) => elem(name),
          createDocumentFragment: () => elem('fragment')
        },
        getComputedStyle: () => ({ getPropertyValue: () => bright ? '#ffffff' : '#222222' })
      });
      vm.runInContext(fs.readFileSync(require.resolve('../js/svg_timeline.js'), 'utf8'), context);
      const Curve = vm.runInContext(fs.readFileSync(require.resolve('../js/bpm_curve.js'), 'utf8') + '\nBPMCurve', context);
      const scale = { x: 0.791, y: 0.773 };
      const curve = Object.assign(Object.create(Curve.prototype), {
        svgWidth: 960, svgHeight: 520, padding: { left: 48 / scale.x, right: 68 / scale.x, top: 24 / scale.y, bottom: 9 / scale.y },
        isGuidesVisible: true, isInstrumentRulersVisible: true, isInstrumentBright: bright,
        gridLayer: elem('g'), svgTimeline: window.PekoSvgTimeline,
        getDuration: () => 10, getBpmRange: () => ({ min: 0, max: 280 }),
        getSvgScaleFactors: () => scale, referenceHz: 440
      });
      curve.renderGrid();
      const nodes = curve.gridLayer.children[0].children;
      const lines = nodes.filter(n => n.name === 'line').map(n => n.attributes);
      const verticals = lines.filter(l => l.x1 === l.x2);
      assert.ok(verticals.length > 2);
      assert.ok(verticals.every(l => Number(l.y2) === curve.svgHeight));
      assert.ok(lines.some(l => Number(l.x1) === 0 && Number(l.x2) === curve.svgWidth && l.y1 === l.y2));
      const bottom = nodes.find(n => n.name === 'rect' && Number(n.attributes.y) > 500);
      assert.ok(Math.abs(Number(bottom.attributes.y) + Number(bottom.attributes.height) - curve.svgHeight) < 1e-9);
      const corner = nodes.find(n => n.attributes['data-curve-axis'] === 'corner');
      assert.equal(corner.children.find(n => n.name === 'text').textContent, 'BPM');
      // With rulers hidden, all grid lines extend to both viewport edges.
      curve.isInstrumentRulersVisible = false;
      curve.padding = { left: 9 / scale.x, right: 9 / scale.x, top: 9 / scale.y, bottom: 9 / scale.y };
      curve.renderGrid();
      const plainNodes = curve.gridLayer.children[0].children;
      assert.ok(!plainNodes.some(n => n.attributes['data-curve-axis']));
      const plainLines = plainNodes.filter(n => n.name === 'line').map(n => n.attributes);
      assert.ok(plainLines.length > 4);
      for (const line of plainLines) {
        if (line.x1 === line.x2) {
          assert.equal(Number(line.y1), 0);
          assert.equal(Number(line.y2), curve.svgHeight);
        } else {
          assert.equal(Number(line.x1), 0);
          assert.equal(Number(line.x2), curve.svgWidth);
          assert.equal(line.y1, line.y2);
        }
      }
      curve.isGuidesVisible = false;
      curve.renderGrid();
      assert.ok(!curve.gridLayer.children[0].children.some(n => n.name === 'line'));
    });
  }
}

test('Instrument playhead reaches bottom without changing playback X', () => {
  const Curve = vm.runInNewContext(fs.readFileSync(require.resolve('../js/bpm_curve.js'), 'utf8') + '\nBPMCurve', { window: { addEventListener() {} } });
  for (const rulers of [true,false]) {
    const attrs = {};
    const curve = Object.assign(Object.create(Curve.prototype), {
      svgWidth: 960, svgHeight: 520, padding: { left: 48, right: 68, top: 24, bottom: 9 },
      isInstrumentRulersVisible: rulers, playPosition: 2.5, getDuration: () => 10,
      playhead: { setAttribute(k,v) { attrs[k] = Number(v); }, classList: { add() {} } }
    });
    curve.renderPlayhead();
    assert.equal(attrs.x1, 48 + (960-48-68)*.25);
    assert.equal(attrs.x1, attrs.x2);
    assert.equal(attrs.y1, rulers ? 24 : 0);
    assert.equal(attrs.y2, 520);
  }
});
