const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');
const html = fs.readFileSync(require.resolve('../tools/bpm_curve.php'), 'utf8');
const source = fs.readFileSync(require.resolve('../js/bpm_curve.js'), 'utf8');
const Curve = vm.runInNewContext(source + '\nBPMCurve', { window: { addEventListener() {} } });

test('Link ends copies the first BPM, then follows edits made at either end', () => {
  const curve = Object.assign(Object.create(Curve.prototype), {
    points: [{id: 1, bpm: 90}, {id: 2, bpm: 150}, {id: 3, bpm: 100}],
    areEndsLinked: false,
    recordUndoState() {},
    render() { this.syncLinkedEnds(); }
  });
  const [first, middle, last] = curve.points;
  const values = () => curve.points.map(point => point.bpm);
  assert.match(html, /id="link-ends-button"[^>]+aria-pressed="false"/);
  curve.toggleLinkedEnds();
  assert.deepEqual(values(), [90, 150, 90]);
  curve.setPointBpm(last, 100);
  assert.deepEqual(values(), [100, 150, 100]);
  curve.setPointBpm(first, 110);
  assert.deepEqual(values(), [110, 150, 110]);
  curve.setPointBpm(middle, 160);
  assert.deepEqual(values(), [110, 160, 110]);
  curve.toggleLinkedEnds();
  curve.setPointBpm(last, 120);
  assert.deepEqual(values(), [110, 160, 120]);
});
