const assert = require('node:assert/strict');
const test = require('node:test');
const { KEnergy, LoudnessWindows, LoudnessHistory, historyPageStart, coefficients } = require('../js/loudness_meter.js');

function expectLUFS(actual, expected) {
  assert.ok(Number.isFinite(actual) && Math.abs(actual - expected) <= 0.1,
    'Expected ' + expected + ' ±0.1 LUFS, got ' + actual);
}

function measure(rate, count, segments) {
  const windows = new LoudnessWindows();
  let reading;
  const energy = new KEnergy(rate, count, (sum, frames) => { reading = windows.push(sum, frames); });
  // Deliberately cut across both 20 ms hops and 100 ms gating boundaries.
  const step = 127;
  let elapsed = 0;
  for (const [duration, peaks] of segments) {
    const length = Math.round(duration * rate);
    const gains = peaks.map(db => 10 ** (db / 20));
    for (let i = 0; i < length; i += step) {
      const samples = Float32Array.from({ length: Math.min(step, length - i) },
        (_, j) => Math.sin(2 * Math.PI * 1000 * (elapsed + i + j) / rate));
      energy.push(gains.map(gain => samples.map(value => gain * value)));
    }
    elapsed += length;
  }
  return reading;
}

test('K-weighting matches the BS.1770 48 kHz reference coefficients', () => {
  const expected = [
    [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585],
    [1, -2, 1, -1.99004745483398, 0.99007225036621]
  ];
  coefficients(48000).forEach((stage, i) => stage.forEach((value, j) => {
    assert.ok(Math.abs(value - expected[i][j]) < 1e-12);
  }));
});

test('EBU Tech 3341 tests 1 and 2: reference stereo levels, across context rates', () => {
  for (const rate of [44100, 48000, 96000]) {
    for (const db of [-23, -33]) {
      const reading = measure(rate, 2, [[rate === 48000 ? 20 : 4, [db, db]]]);
      for (const key of ['momentary', 'shortTerm', 'integrated']) expectLUFS(reading[key], db);
    }
  }
});

test('EBU Tech 3341 tests 3, 4 and 5: absolute and relative gates', () => {
  const tone = (seconds, db) => [seconds, [db, db]];
  const quiet = tone(10, -36);
  const signal = tone(60, -23);
  const almostSilent = tone(10, -72);
  for (const segments of [
    [quiet, signal, quiet],
    [almostSilent, quiet, signal, quiet, almostSilent],
    [tone(20, -26), tone(20.1, -20), tone(20, -26)]
  ]) expectLUFS(measure(48000, 2, segments).integrated, -23);
});

test('EBU Tech 3341 test 6: surround weights and LFE exclusion', () => {
  const reading = measure(48000, 6, [[20, [-28, -28, -24, -3, -30, -30]]]);
  expectLUFS(reading.integrated, -23);
});

test('EBU Tech 3341 tests 9 and 12: rectangular short-term and momentary windows', () => {
  const alternation = (n, a, b) => Array.from({length:n}, () => [[a, [-20, -20]], [b, [-30, -30]]]).flat();
  expectLUFS(measure(48000, 2, alternation(5, 1.34, 1.66)).shortTerm, -23);
  expectLUFS(measure(48000, 2, alternation(25, 0.18, 0.22)).momentary, -23);
});

test('window timing, programme pause, reset and silence are handled separately', () => {
  const w = new LoudnessWindows();
  let v;
  for (let i = 0; i < 19; i++) v = w.push(1, 100);
  assert.equal(v.momentary, null);
  v = w.push(1, 100);
  assert.equal(v.shortTerm, null);
  assert.ok(Number.isFinite(v.integrated));
  const held = v.integrated;
  w.resetWindow();
  v = w.push(0, 100);
  assert.equal(v.integrated, held);
  w.reset();
  for (let i = 0; i < 150; i++) v = w.push(0, 100);
  assert.equal(v.momentary, -Infinity);
  assert.equal(v.shortTerm, -Infinity);
  assert.equal(v.integrated, null);
});


test('Loudness history fills fixed pages at 10 Hz and resets', () => {
  const history = new LoudnessHistory();
  const push = (i) => history.push({ momentary: -30 + i / 1000, shortTerm: -25, integrated: -23 }, 960, 48000);
  for (let i = 1; i <= 500; i++) push(i);
  const first = history.points[0];
  for (let i = 501; i <= 3000; i++) push(i);
  assert.equal(history.points[0], first);
  assert.equal(historyPageStart(first.time), 0);
  assert.equal(historyPageStart(history.time), 0);
  assert.equal(history.points.length, 600);
  const snapshot = history.points.slice();
  for (let i = 3001; i <= 3500; i++) push(i);
  assert.equal(historyPageStart(history.time), 60);
  assert.equal(history.points.length, 100);
  assert.ok(Math.abs(history.points[0].time - 60.1) < 1e-8);
  assert.deepEqual(history.points.at(-1), {
    time: history.time, momentary: -26.5, shortTerm: -25, integrated: -23
  });
  assert.equal(snapshot.length, 600);
  history.reset();
  assert.equal(history.time, 0);
  assert.equal(history.pageStart, 0);
  assert.deepEqual(history.points, []);
});
