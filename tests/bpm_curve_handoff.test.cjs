const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../js/bpm_curve.js'), 'utf8');

test('BPM Curve exports one WAV pass with configured beat and moving tone', async () => {
  const beats = [], toneFrequencies = [];
  const gainChanges = [];
  const parameter = {
    cancelScheduledValues: time => gainChanges.push(['cancel', time]),
    setValueAtTime: (value, time) => gainChanges.push(['set', value, time]),
    linearRampToValueAtTime: (value, time) => gainChanges.push(['ramp', value, time])
  };
  class OfflineAudioContext {
    constructor(channels, frames, rate) {
      assert.equal(channels, 1);
      assert.equal(frames, 88200);
      assert.equal(rate, 44100);
      this.destination = {};
    }
    createGain() { return { gain: { value: 0 }, connect() {} }; }
    async startRendering() {
      const samples = new Float32Array(88200);
      samples[1] = -1;
      samples[2] = 1;
      return { getChannelData: () => samples };
    }
  }
  const window = {
    addEventListener() {},
    getTransientBaseFrequencyHz: () => 880,
    playTransientSound: options => beats.push(options),
    updateContinuousToneVoice(options) {
      assert.equal(options.tone, 'triangle');
      assert.equal(options.gain, 0.02);
      return {
        gainNode: { gain: parameter },
        oscillator: { frequency: {
          linearRampToValueAtTime: (value, time) => toneFrequencies.push({ value, time })
        } }
      };
    }
  };
  const Curve = vm.runInNewContext(source + '\nBPMCurve', { window, OfflineAudioContext, File: require('node:buffer').File });
  const curve = Object.assign(Object.create(Curve.prototype), {
    getDuration: () => 2,
    getHz: () => 440,
    getBeatGain: () => 0.5,
    getToneGain: () => 0.25,
    getBeatTimes: () => [0, 0.6, 1.1, 2],
    isBeatSoundEnabled: true,
    isToneEnabled: true,
    isSoundEnabled: false,
    isLoopEnabled: true,
    beatSelect: { value: 'kick' },
    toneSelect: { value: 'triangle' },
    sampleBpmAt: time => 60 + 30 * time
  });
  const file = await curve.renderCurveWav();
  assert.equal(file.name, 'BPM Curve.wav');
  assert.equal(file.type, 'audio/wav');
  assert.equal(file.size, 44 + 88200 * 2);
  const pcm = Buffer.from(await file.arrayBuffer());
  assert.equal(pcm.toString('ascii', 0, 4), 'RIFF');
  assert.equal(pcm.readUInt16LE(22), 1);
  assert.equal(pcm.readUInt32LE(24), 44100);
  assert.equal(pcm.readInt16LE(46), -32768);
  assert.equal(pcm.readInt16LE(48), 32767);
  assert.deepEqual(beats.map(({ when, tone, pitchRatio, destinationNode }) =>
    [when, tone, pitchRatio, destinationNode.gain.value]), [[0, 'kick', 0.5, 0.5], [0.6, 'kick', 0.5, 0.5], [1.1, 'kick', 0.5, 0.5]]);
  assert.ok(toneFrequencies[0].value < toneFrequencies.at(-1).value);
  assert.deepEqual(gainChanges, [['cancel', 0], ['set', 0, 0], ['ramp', 0.02, 0.01],
    ['set', 0.02, 1.99], ['ramp', 0, 2]]);
});

test('BPM Curve starts with a downbeat in playback, on loop wrap, and in WAV timing', () => {
  const Curve = vm.runInNewContext(source + '\nBPMCurve', {
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame: () => 1
  });
  const beats = [];
  const curve = Object.assign(Object.create(Curve.prototype), {
    getDuration: () => 2,
    sampleBpmAt: () => 120,
    playPosition: 0,
    isPlaying: false,
    syncButtonStates() {},
    updateContinuousTone() {},
    updateMetersSourceBridge() {},
    playPointSound: () => beats.push('click')
  });
  assert.deepEqual(Array.from(curve.getBeatTimes()).map(t => Math.round(t * 1000)), [0, 500, 1000, 1500, 2000]);
  curve.togglePlayback();
  assert.equal(beats.length, 1);
  curve.triggerSoundsBetween(0, 0.01, false);
  assert.equal(beats.length, 1);
  curve.triggerSoundsBetween(1.99, 0.01, true);
  assert.equal(beats.length, 2);
  curve.isPlaying = false;
  curve.playPosition = 0.25;
  curve.togglePlayback();
  assert.equal(beats.length, 2);
});

test('starting the live tone ramps up from silence, not the GainNode default', () => {
  const audio = fs.readFileSync(path.join(__dirname, '../js/audio.js'), 'utf8');
  const window = { addEventListener() {} };
  vm.runInNewContext(audio, { window });
  const gains = [];
  const context = {
    currentTime: 0,
    state: 'running',
    destination: {},
    createGain: () => ({
      connect() {},
      gain: {
        value: 1,
        cancelScheduledValues() {},
        linearRampToValueAtTime(value) { gains.push([this.value, value]); }
      }
    }),
    createOscillator: () => ({ frequency: { setValueAtTime() {} }, connect() {}, start() {} })
  };
  window.updateContinuousToneVoice({ audioContext: context });
  assert.deepEqual(gains, [[0, 0.08]]);
});
