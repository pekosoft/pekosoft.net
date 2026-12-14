const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/meters.js'), 'utf8');
const start = source.indexOf('  const frequencyTaps =');
const end = source.indexOf('  function syncSpectrogramSource', start);
const getFrequencyTap = vm.runInNewContext(source.slice(start, end) + '\ngetFrequencyTap;');

test('mono and stereo sources get separate, reusable frequency taps', () => {
  for (const sampleRate of [44100, 48000, 96000]) {
    const context = { sampleRate, createAnalyser: () => ({}) };
    const makeSource = () => ({
      context, fftSize: 2048, smoothingTimeConstant: 0.6,
      outputs: [], connect(node) { this.outputs.push(node); }
    });
    const left = makeSource();
    const right = makeSource();
    const pre = makeSource();
    const taps = [left, right, pre].map(input => {
      const tap = getFrequencyTap(input);
      assert.equal(tap, getFrequencyTap(input));
      assert.equal(input.fftSize, 2048);
      assert.deepEqual(input.outputs, [tap]);
      assert.equal(tap.smoothingTimeConstant, 0.6);
      assert.ok(tap.fftSize / sampleRate >= 0.075);
      return tap;
    });
    assert.equal(new Set(taps).size, 3);
    const long = { ...makeSource(), fftSize: 16384 };
    assert.equal(getFrequencyTap(long), long);
    assert.deepEqual(long.outputs, []);
  }
  assert.equal(getFrequencyTap(null), null);
});
