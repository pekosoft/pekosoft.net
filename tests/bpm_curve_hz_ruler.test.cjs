const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

test('BPM Curve Hz ruler tracks the tone frequency independent of sound toggles', () => {
  const source = fs.readFileSync(require.resolve('../js/bpm_curve.js'), 'utf8');
  const Curve = vm.runInNewContext(source + '\nBPMCurve', { window: { addEventListener() {} } });
  const curve = Object.assign(Object.create(Curve.prototype), {
    referenceHz: 440, isToneEnabled: false, isBeatSoundEnabled: false
  });
  assert.equal(curve.getHzRulerLabel(60), '220 Hz');
  assert.equal(curve.getHzRulerLabel(120), '440 Hz');
  assert.equal(curve.getHzRulerLabel(240), '880 Hz');
  curve.referenceHz = 480;
  assert.equal(curve.getHzRulerLabel(120), '480 Hz');
  assert.equal(curve.getHzRulerLabel(0), '20 Hz');
});
