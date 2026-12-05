const assert = require('node:assert/strict');
const test = require('node:test');
const { KEnergy, LoudnessWindows, LoudnessDistribution, coefficients } = require('../js/loudness_meter.js');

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


test('EBU Tech 3342 reference segments produce the expected loudness ranges', () => {
  for (const [db, expected] of [
    [[-20, -30], 10], [[-20, -15], 5], [[-40, -20], 20],
    [[-50, -35, -20, -35, -50], 15]
  ]) {
    const windows = new LoudnessWindows();
    const meter = new KEnergy(48000, 2, (e, n) => windows.push(e, n));
    const frames = 48000;
    for (const level of db) {
      const signal = Float32Array.from({ length: frames }, (_, i) =>
        10 ** (level / 20) * Math.sin(2 * Math.PI * 1000 * i / frames));
      for (let i = 0; i < 20; i++) meter.push([signal, signal]);
    }
    const { range, stable } = windows.distribution.state;
    assert.ok(Math.abs(range.high - range.low - expected) <= 1, JSON.stringify({ db, range, expected }));
    assert.equal(stable, db.length * 20 >= 60);
  }
});

test('distribution groups by level with no timestamp, gates LRA, and retains immutable snapshots', () => {
  const distribution = new LoudnessDistribution();
  const add = (level, hops) => {
    for (let i = 0; i < hops; i++) {
      distribution.push({ momentary: level, shortTerm: level }, 10 ** ((level + 0.691) / 10));
    }
  };
  add(-23, 50);
  add(-80, 50);
  add(-60, 50);
  add(-23, 50);
  const first = distribution.state;
  assert.deepEqual(first.bins, [{level: -60, count: 10}, {level: -23, count: 20}]);
  assert.deepEqual(first.range, {low: -23, high: -23});
  assert.deepEqual(first.shortTermRange, {low: -80, high: -23});
  assert.equal(first.stable, false);
  add(-18, 2800);
  assert.equal(distribution.state.stable, true);
  assert.equal(distribution.state.bins[2].level, -18);
  assert.equal(distribution.state.shortTermRange.low, -18);
  assert.equal(first.bins.length, 2);
  distribution.reset();
  assert.equal(distribution.state.range, null);
  assert.deepEqual(distribution.state.bins, []);
});

test('Loudness capture continues through Pre, including a change in capture channel count', async () => {
  const fs = require('node:fs');
  const vm = require('node:vm');
  const nodes = [];
  const runtime = {
    AudioWorkletNode: class {
      constructor() {
        this.port = { postMessage: message => { if (message.epoch) this.epoch = message.epoch; } };
        nodes.push(this);
      }
      connect() {}
      disconnect() {}
    }
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/loudness_meter.js'), 'utf8'), runtime);
  const capture = runtime.PekoLoudnessMeter.createCapture('/worklet.js', () => {});
  const context = { audioWorklet: { addModule: async () => {} } };
  const tap = () => ({
    context,
    connected: null,
    connect(node) { this.connected = node; },
    disconnect(node) { assert.equal(this.connected, node); this.connected = null; }
  });
  const post = tap(), pre = tap(), mono = tap();
  const mediaElement = { currentSrc: 'track-a' };
  const sync = (analyser, channelCount, keep = false) =>
    capture.sync({ analyser, channelCount, mediaElement }, true, true, keep);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  function feed(node, count, power) {
    for (let i = 0; i < count; i++) node.port.onmessage({ data: { epoch: node.epoch, energy: power * 960, frames: 960 } });
  }

  sync(post, 2);
  await settle();
  assert.equal(nodes.length, 1);
  feed(nodes[0], 160, 0.01);
  const baseline = capture.read();
  assert.equal(baseline.status, 'ready');
  assert.ok(Number.isFinite(baseline.integrated));
  assert.ok(Number.isFinite(baseline.shortTerm));
  assert.ok(baseline.distribution.bins.length > 0);

  sync(pre, 2, true);
  assert.equal(nodes.length, 1);
  assert.equal(post.connected, null);
  assert.equal(pre.connected, nodes[0]);
  assert.equal(capture.read().integrated, baseline.integrated);
  feed(nodes[0], 20, 0.001);
  const latest = capture.read();
  assert.ok(latest.integrated < baseline.integrated);
  assert.ok(latest.distribution.bins.length > 0);

  sync(mono, 1, true);
  assert.equal(capture.read().integrated, latest.integrated);
  assert.equal(capture.read().status, 'ready');
  await settle();
  assert.equal(nodes.length, 2);
  assert.equal(pre.connected, null);
  assert.equal(mono.connected, nodes[1]);
  feed(nodes[1], 20, 0.001);
  assert.ok(capture.read().shortTerm < latest.shortTerm);
  assert.ok(capture.read().integrated < latest.integrated);

  mediaElement.currentSrc = 'track-b';
  sync(post, 2, true);
  assert.equal(capture.read().integrated, null);
  assert.equal(capture.read().distribution.bins.length, 0);
  await settle();
  feed(nodes[2], 30, 0.01);
  assert.ok(Number.isFinite(capture.read().integrated));
  capture.reset();
  assert.equal(capture.read().integrated, null);
});
