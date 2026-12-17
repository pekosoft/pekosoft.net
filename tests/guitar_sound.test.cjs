const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../js/guitar_sound.js'), 'utf8'), { window });
const { createStringSample, getPerformanceStringDuration } = window.PekoGuitarSound;

function sample(type, duration, midi, sampleRate, smoothRelease) {
  const context = {
    sampleRate,
    createBuffer(channels, length) {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
  };
  return createStringSample(context, midi, 440, duration, type, null, { smoothRelease }).getChannelData(0);
}

function rms(data, from, to) {
  let sum = 0;
  for (let i = from; i < to; i++) sum += data[i] ** 2;
  return Math.sqrt(sum / (to - from));
}

test('Guitar preserves the attack and rings past the sustain before fading to silence', () => {
  for (const type of ['acoustic', 'classical', 'electric', 'fuzz']) {
    for (const duration of [.2, 1.6, 8]) {
      for (const midi of [40, 64]) {
        for (const rate of [44100, 48000]) {
          const before = sample(type, duration, midi, rate, false);
          const after = sample(type, duration, midi, rate, true);
          const window = Math.floor(rate * .01);
          assert.equal(after.length, Math.ceil(getPerformanceStringDuration(duration) * rate));
          assert.ok(after.length > before.length);
          assert.ok(rms(after, before.length, before.length + window) > 0, 'string still rings past sustain');
          assert.deepEqual(after.slice(0, window), before.slice(0, window));
          assert.equal(Math.abs(after.at(-1)), 0);
          assert.ok(rms(after, after.length - window, after.length) <
            .15 * rms(before, before.length - window, before.length), [type, duration, midi, rate].join('/'));
        }
      }
    }
  }
});

test('Guitar uses the same release for live notes and offline exports', () => {
  const tool = fs.readFileSync(path.join(__dirname, '../js/guitar.js'), 'utf8');
  assert.match(tool, /samples\.set\(midi, renderGuitarString\(audio,/);
  assert.match(tool, /source\.buffer = renderGuitarString\(context,/);
  assert.match(tool, /Math\.ceil\(getPerformanceStringDuration\(duration\) \* sampleRate\)/);
});
