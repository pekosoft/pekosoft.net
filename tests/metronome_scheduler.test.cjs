const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/metronome.js'), 'utf8');
const scheduler = source.slice(source.indexOf('function playMetronome()'), source.indexOf("document.addEventListener('visibilitychange'"));

function fixture(bpm) {
  const clicks = [];
  const timers = new Set();
  let timer = 0;
  const ctx = vm.createContext({
    METRONOME_MIN_LEAD: 0.006, METRONOME_LOOKAHEAD: 0.1,
    isPlaying: true, metronomeTimer: null, beatHistory: [], beatInBar: -1, pendulumDirection: -30,
    audioContext: { state: 'running', currentTime: 0 },
    nextTickTime: 0, scheduledBPM: null, lastTickTime: null, lastValidBPM: bpm, bpm,
    getValidatedBPM: () => ctx.bpm,
    clearTimeout: id => timers.delete(id),
    setTimeout() { timers.add(++timer); return timer; },
    tick(time, interval, tempo) {
      ctx.beatInBar = (ctx.beatInBar + 1) % 4;
      ctx.pendulumDirection *= -1;
      ctx.lastTickTime = time;
      clicks.push([time, interval, tempo, ctx.beatInBar]);
    }
  });
  vm.runInContext(scheduler, ctx);
  return { ctx, clicks, timers, at(time) { ctx.audioContext.currentTime = time; ctx.playMetronome(); } };
}

test('late callbacks skip expired beats without replaying them or losing bar phase', () => {
  const { at, ctx, clicks, timers } = fixture(240);
  at(0);
  at(0.2);
  at(1.45);
  assert.equal(clicks.length, 3);
  assert.ok(Math.abs(clicks.at(-1)[0] - 1.506) < 1e-9);
  assert.equal(clicks.at(-1)[3], 2);
  assert.equal(ctx.pendulumDirection, 30);
  assert.equal(timers.size, 1);
});

test('faster tempo takes effect on the next possible beat and blank input keeps it running', () => {
  const { at, ctx, clicks } = fixture(40);
  at(0);
  ctx.bpm = ctx.lastValidBPM = 240;
  at(0.2);
  assert.ok(Math.abs(clicks.at(-1)[0] - 0.256) < 1e-9);
  ctx.bpm = null;
  at(0.45);
  assert.ok(Math.abs(clicks.at(-1)[0] - 0.506) < 1e-9);
});

test('interrupted audio leaves one timer and schedules no clicks until it returns', () => {
  const { at, ctx, clicks, timers } = fixture(120);
  ctx.audioContext.state = 'interrupted';
  at(0);
  at(1);
  assert.equal(clicks.length, 0);
  assert.equal(timers.size, 1);
  ctx.audioContext.state = 'running';
  at(1);
  assert.deepEqual(clicks.map(click => click[0]), [1.006]);
});

test('frequency meters retain short transients without changing audio or time-domain taps', () => {
  const connectTo = node => ({ connect(target) { node.outputs.push(target); } });
  const makeTap = () => {
    const node = { outputs: [] };
    return Object.assign(node, connectTo(node));
  };
  for (const sampleRate of [44100, 48000, 96000]) {
    const output = makeTap();
    const window = {};
    const ctx = {
      window, audioContext: { sampleRate, createAnalyser: makeTap },
      metersAnalyserNode: null, preMetersAnalyser: null,
      metersFrequencyAnalyser: null, preMetersFrequencyAnalyser: null,
      ensureMasterMuteGainNode: () => output
    };
    const start = source.indexOf('function ensureMetersAnalyserNode()');
    const end = source.indexOf('const signatureOptions', start);
    vm.runInNewContext(source.slice(start, end) + '\nupdateMetersSourceBridge();', ctx);
    const post = window.__pekosoftMetersSource;
    for (const tap of [post, post.pre]) {
      assert.equal(tap.analyser.fftSize, 2048);
      assert.ok(tap.frequencyAnalyser.fftSize / sampleRate >= 0.075);
      assert.ok(tap.analyser.outputs.includes(tap.frequencyAnalyser));
      assert.deepEqual(tap.frequencyAnalyser.outputs, []);
    }
    assert.ok(post.analyser.outputs.includes(output));
    assert.ok(!post.pre.analyser.outputs.includes(output));
  }
});
