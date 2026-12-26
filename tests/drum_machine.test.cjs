const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const storageSource = fs.readFileSync(require.resolve('../js/recording_playlist_store.js'), 'utf8');
const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'drum_machine.js'), 'utf8');

function createMachine(saved = {}, iconVersion) {
  const storage = new Map(Object.entries(saved));
  const context = {
    localStorage: {
      get length() { return storage.size; },
      key: index => [...storage.keys()][index] ?? null,
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key)
    },
    document: {
      addEventListener() {}, getElementById() {}, querySelectorAll: () => [],
      querySelector: selector => selector === 'script[data-icon-version]' && iconVersion
        ? { dataset: { iconVersion } } : null
    },
    window: { addEventListener() {}, bindPekosoftRangeButtons() {} },
    bindKnobControl() {}
  };
  vm.createContext(context);
  vm.runInContext(storageSource, context);
  vm.runInContext(fs.readFileSync(require.resolve('../js/tap_tempo.js'), 'utf8'), context);
  vm.runInContext(source.replace('  document.addEventListener("DOMContentLoaded",', `
    globalThis.api = { DrumMachine, PAD_PRESETS, iconHref, visibleVoices, createDefaultState, normalizeState, loadState, normalizeRecording, timeAtStep, stepAtTime };
    document.addEventListener("DOMContentLoaded",
  `), context);
  const machine = Object.create(context.api.DrumMachine.prototype);
  machine.state = context.api.loadState();
  machine.tapSession = context.window.PekoTapTempo.createSession();
  machine.voiceFlashTimers = new Map();
  machine.padHolds = new Map();
  machine.visualTimers = new Set();
  context.window.clearTimeout = () => {};
  return { machine, storage, api: context.api, context };
}

test('Dynamic drum icons use the same versioned sprite URL as site icons', () => {
  const { api } = createMachine({}, '1797441271');
  for (const id of ['beat', 'snare', 'hi_hat', 'maraca', 'clap', 'low_tom', 'open_hi_hat', 'crash_cymbal', 'ride_cymbal', 'drum_sticks', 'splash_cymbal', 'ride_crown', 'snare_rim']) {
    assert.equal(api.iconHref(id), `/icons.svg?v=1797441271#${id}`);
  }
});

test('Every kit centers kick and snare while retaining hi-hat and percussion panning', () => {
  const { machine, api } = createEditor();
  machine.saveAndRender = () => {};
  machine.auditionVoice = () => {};
  assert.equal(api.createDefaultState().voices.kick.pan, 0);
  assert.equal(api.createDefaultState().voices.snare.pan, 0);
  for (const [kit, hat, perc] of [
    ['classic', 0.16, -0.16], ['deep', 0.2, -0.18],
    ['tight', 0.12, -0.12], ['bright', 0.22, -0.22]
  ]) {
    machine.loadKitPreset(kit);
    assert.equal(machine.state.voices.kick.pan, 0, kit);
    assert.equal(machine.state.voices.snare.pan, 0, kit);
    assert.equal(machine.state.voices.hat.pan, hat, kit);
    assert.equal(machine.state.voices.open_hat.pan, hat, kit);
    assert.equal(machine.state.voices.ride.pan, -0.24, kit);
    assert.equal(machine.state.voices.perc.pan, perc, kit);
    const restored = api.normalizeState(machine.getExportData(), false);
    assert.equal(restored.voices.kick.pan, 0);
    assert.equal(restored.voices.snare.pan, 0);
  }
});

test('Legacy default Ride pan updates without changing custom pans or current imports', () => {
  const load = raw => createMachine({ 'drum_machine.state': JSON.stringify(raw) }).machine.state;
  assert.equal(load({ voices: { ride: { pan: 0.24 } } }).voices.ride.pan, -0.24);
  assert.equal(load({ voices: { ride: { pan: 0.37 } } }).voices.ride.pan, 0.37);
  const deep = load({ kitName: 'deep', voices: { hat: { pan: 0.2 }, open_hat: { pan: 0.16 } } });
  assert.equal(deep.voices.open_hat.pan, 0.2);
  assert.equal(load({ voices: { open_hat: { pan: -0.5 } } }).voices.open_hat.pan, -0.5);
  const { machine, api } = createMachine();
  assert.equal(machine.state.voices.ride.pan, -0.24);
  machine.state.voices.ride.pan = 0.24;
  machine.saveState();
  assert.equal(api.loadState().voices.ride.pan, 0.24);
  assert.equal(api.normalizeState({ voices: { ride: { pan: 0.24 } } }, false).voices.ride.pan, 0.24);
});

test('Blink defaults off and survives save, reload, export and import', () => {
  const { machine, storage, api } = createMachine();
  assert.equal(machine.state.blink, false);
  assert.equal(api.normalizeState({}, false).blink, false);
  machine.state.blink = true;
  machine.saveState();
  assert.equal(JSON.parse(storage.get('drum_machine.state')).blink, true);
  assert.equal(api.loadState().blink, true);
  assert.equal(machine.getExportData().blink, true);
  assert.equal(api.normalizeState(machine.getExportData(), false).blink, true);
  assert.equal(api.createDefaultState().blink, false);
});

test('Metronome and Count-in defaults, validation, persistence and pattern exchange', () => {
  const { machine, storage, api } = createMachine();
  assert.equal(machine.state.metronome, false);
  assert.equal(machine.state.countIn, 1);
  for (const invalid of [-1, 3, 8, null, '2', true]) {
    assert.equal(api.normalizeState({ countIn: invalid }, false).countIn, 1);
  }
  for (const bars of [0, 1, 2, 4]) {
    machine.state.metronome = true;
    machine.state.countIn = bars;
    machine.saveState();
    assert.equal(JSON.parse(storage.get('drum_machine.state')).countIn, bars);
    assert.equal(api.loadState().countIn, bars);
    const imported = api.normalizeState(machine.getExportData(), false);
    assert.equal(imported.metronome, true);
    assert.equal(imported.countIn, bars);
  }
  assert.equal(api.createDefaultState().metronome, false);
  assert.equal(api.createDefaultState().countIn, 1);
});

test('Loop defaults off and survives save, reload, export and import', () => {
  const { machine, storage, api } = createMachine();
  assert.equal(machine.state.loop, false);
  assert.equal(api.normalizeState({}, false).loop, false);
  machine.state.loop = true;
  machine.saveState();
  assert.equal(JSON.parse(storage.get('drum_machine.state')).loop, true);
  assert.equal(api.loadState().loop, true);
  assert.equal(machine.getExportData().loop, true);
  assert.equal(api.normalizeState(machine.getExportData(), false).loop, true);
  assert.equal(api.createDefaultState().loop, false);
});

function createTransport() {
  const result = createMachine();
  const { machine, context } = result;
  const timers = new Map();
  const handlers = {};
  const clicks = [];
  let nextTimer = 1;
  context.window.setTimeout = (callback, delay) => {
    const id = nextTimer++;
    timers.set(id, { callback, at: machine.audioContext.currentTime + delay / 1000 });
    return id;
  };
  context.window.clearTimeout = id => timers.delete(id);
  context.performance = { now: () => machine.audioContext.currentTime * 1000 };
  const elements = {};
  machine.elements = new Proxy(elements, {
    get(target, name) {
      return target[name] ||= {
        classList: { toggle() {}, remove() {} },
        addEventListener(event, callback) { handlers[`${String(name)}:${event}`] = callback; },
        setAttribute(name, value) { this[name] = value; },
        textContent: '',
        style: { setProperty(name, value) { this[name] = value; } }
      };
    }
  });
  Object.assign(machine, {
    audioContext: { currentTime: 0 },
    guideGain: { name: 'audible-guide' },
    guideSources: new Set(),
    guideTimer: null,
    guideBeat: 0,
    nextGuideTime: 0,
    isPlaying: false,
    isRecording: false,
    isCountingIn: false,
    isRecordingPlayback: false,
    playingRecordingIndex: -1,
    recordingPlayback: null,
    recordingPlaybackTimer: null,
    transportSessionId: 0,
    recordingSessionId: 0,
    recordingCaptureTimers: new Map(),
    recordingEvents: [],
    recordings: [],
    selectedRecordingIndex: -1,
    timelineEvents: [],
    visualTimers: new Set(),
    activeSources: new Set()
  });
  machine.history = { record() {} };
  machine.ensureAudioReady = async () => {};
  machine.refreshGrid = () => machine.updateControls();
  machine.updateGrid = () => {};
  machine.renderGridHits = () => {};
  machine.renderRecordingPlaylist = () => machine.updateRecordingControls();
  context.window.playTransientSound = options => {
    const source = { stopped: false, stop() { this.stopped = true; }, addEventListener() {} };
    clicks.push({ ...options, source });
    return { stopNode: source };
  };
  function advance(time) {
    while (true) {
      const pending = [...timers.entries()].filter(([, timer]) => timer.at <= time)
        .sort((a, b) => a[1].at - b[1].at)[0];
      if (!pending) break;
      const [id, timer] = pending;
      timers.delete(id);
      machine.audioContext.currentTime = timer.at;
      timer.callback();
    }
    machine.audioContext.currentTime = time;
  }
  return { ...result, clicks, timers, handlers, advance };
}

test('Drum Machine guide follows Settings Beat on subsequent beats', () => {
  const { machine, context, clicks, advance } = createTransport();
  machine.state.bpm = 120;
  machine.state.metronome = true;
  machine.isPlaying = true;
  context.window.getDefaultBeatSound = () => 'kick';
  machine.startGuide();
  context.window.getDefaultBeatSound = () => 'triangle';
  advance(0.53);
  assert.deepEqual(clicks.map(({ tone, pitchRatio }) => [tone, pitchRatio]), [
    ['kick', 1.5], ['triangle', 1]
  ]);
  assert.ok(Math.abs(clicks[1].when - clicks[0].when - 0.5) < 1e-9);
  assert.equal(machine.recordingEvents.length, 0);
});

test('Drum Machine matches Metronome beat timing and count at 120 BPM and other tempos', () => {
  const metronomeSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'metronome.js'), 'utf8');
  const schedulerSource = metronomeSource.slice(
    metronomeSource.indexOf('function playMetronome() {'),
    metronomeSource.indexOf("document.addEventListener('visibilitychange'")
  );
  for (const bpm of [60, 120, 180]) {
    const { machine, context, clicks, advance } = createTransport();
    const beats = [];
    machine.state.bpm = bpm;
    machine.state.metronome = true;
    machine.isPlaying = true;
    Object.assign(context, {
      audioContext: Object.assign(machine.audioContext, { state: "running" }),
      getValidatedBPM: () => bpm,
      tick: time => beats.push(time),
      nextTickTime: 0,
      isPlaying: true,
      metronomeTimer: null,
      beatHistory: [],
      beatInBar: -1,
      scheduledBPM: null,
      lastTickTime: null,
      pendulumDirection: -30,
      playlistDownbeat: false,
      METRONOME_MIN_LEAD: 0.006,
      METRONOME_LOOKAHEAD: 0.1,
      setTimeout: context.window.setTimeout,
      clearTimeout: context.window.clearTimeout
    });
    vm.runInContext(`${schedulerSource}\nplayMetronome();`, context);
    machine.startGuide();
    advance(59.9);
    assert.equal(beats.length, bpm);
    assert.equal(clicks.length, bpm);
    for (let index = 0; index < beats.length; index++) {
      assert.ok(Math.abs((clicks[index].when - clicks[0].when) - (beats[index] - beats[0])) < 1e-9);
      assert.equal(clicks[index].pitchRatio, index % 4 === 0 ? 1.5 : 1);
    }
    for (const swing of [0, 25, 50]) {
      machine.state.swing = swing;
      const barDuration = Array.from({ length: 16 }, (_, step) => machine.getStepDuration(step))
        .reduce((sum, duration) => sum + duration, 0);
      assert.ok(Math.abs(barDuration - 4 * 60 / bpm) < 1e-9);
    }
    if (bpm === 120) {
      assert.equal(beats[1] - beats[0], 0.5);
      assert.equal(clicks[1].when - clicks[0].when, 0.5);
      assert.equal(machine.getStepDuration(0) + machine.getStepDuration(1), 0.25);
    }
  }
});

function createRecordingPlayback(durationMs = 437.25, timestamps = [17.125, 193.375]) {
  const result = createTransport();
  const { machine, context } = result;
  const sounds = [];
  machine.recordings = [{
    id: 'loop-take',
    name: 'Loop take',
    bpm: 120,
    swing: 0,
    durationMs,
    events: timestamps.map((timestampMs, index) => ({
      voice: index % 2 ? 'snare' : 'kick',
      velocity: index % 2 ? 1 : 2,
      timestampMs,
      durationMs: 8,
      settings: { ...machine.state.voices[index % 2 ? 'snare' : 'kick'] }
    }))
  }];
  machine.selectedRecordingIndex = 0;
  machine.updatePanel = () => {};
  machine.bindEvents();
  context.window.playDrumSound = options => {
    const source = { stop(when) { this.stoppedAt = when; } };
    sounds.push({ ...options, source });
    return { sources: [source], stopTime: options.when + 0.008 };
  };
  return { ...result, sounds };
}

test('Playlist Loop keeps exact non-bar-aligned duration, silence, timing and settings across passes', async () => {
  const { machine, sounds, advance, timers } = createRecordingPlayback();
  machine.state.loop = true;
  machine.queueRecordingEvent = () => assert.fail('Playlist playback must never recapture events');
  await machine.startRecordingPlayback();
  advance(2.2);
  for (let cycle = 0; cycle < 5; cycle++) {
    for (let index = 0; index < 2; index++) {
      const event = machine.recordings[0].events[index];
      const sound = sounds[cycle * 2 + index];
      assert.ok(Math.abs(sound.when - (0.03 + cycle * 0.43725 + event.timestampMs / 1000)) < 1e-10);
      assert.equal(sound.voice, event.voice);
      assert.equal(sound.velocity, event.velocity === 2 ? 1 : 0.68);
      assert.equal(sound.frequency, event.settings.frequency);
    }
  }
  assert.equal(machine.recordingEvents.length, 0);
  assert.equal(machine.isRecordingPlayback, true);
  assert.ok(timers.size < 10, 'Only a bounded lookahead and source cleanup timers remain');
  machine.stopAll(true);
  const count = sounds.length;
  advance(10);
  assert.equal(sounds.length, count);
  assert.equal(machine.recordingPlaybackTimer, null);
});

test('Playlist Metronome keeps straight beats and bar accents across recording loops without Count-in or capture', async () => {
  const { machine, sounds, clicks, advance } = createRecordingPlayback();
  Object.assign(machine.state, { metronome: true, countIn: 4, loop: true, bpm: 120, swing: 50, length: 4 });
  const recording = JSON.stringify(machine.recordings[0]);
  machine.queueRecordingEvent = () => assert.fail('Playlist Metronome must never capture events');
  await machine.startRecordingPlayback();
  assert.equal(machine.isCountingIn, false);
  assert.equal(machine.recordingPlayback.startTime, 0.03);
  advance(4.8);
  assert.equal(clicks.length, 10);
  clicks.forEach((click, index) => {
    assert.ok(Math.abs(click.when - (0.03 + index * 0.5)) < 1e-9);
    assert.equal(click.pitchRatio, index % 4 === 0 ? 1.5 : 1);
    assert.equal(click.destinationNode, machine.guideGain);
  });
  assert.ok(sounds.length > clicks.length);
  assert.ok(machine.timelineEvents.every(event => ['kick', 'snare'].includes(event.voice)));
  assert.equal(machine.recordingEvents.length, 0);
  assert.equal(JSON.stringify(machine.recordings[0]), recording);
  machine.stopAll(true);
  const count = clicks.length;
  advance(10);
  assert.equal(clicks.length, count);
  assert.equal(machine.guideTimer, null);
  assert.ok(clicks.every(click => click.source.stopped));
});

test('Metronome toggles during Playlist playback without stopping or retiming the recording', async () => {
  const { machine, handlers, clicks, advance } = createRecordingPlayback();
  machine.state.loop = true;
  await machine.startRecordingPlayback();
  const playback = machine.recordingPlayback;
  advance(0.2);
  assert.equal(clicks.length, 0);
  handlers['metronome:click']();
  advance(0.85);
  assert.equal(clicks.length, 2);
  assert.ok(Math.abs(clicks[0].when - 0.23) < 1e-9);
  handlers['metronome:click']();
  advance(1.1);
  assert.equal(clicks.length, 2);
  assert.equal(machine.guideTimer, null);
  assert.ok(clicks.every(click => click.source.stopped));
  handlers['metronome:click']();
  advance(1.7);
  assert.equal(clicks.length, 4);
  assert.ok(Math.abs(clicks[2].when - 1.13) < 1e-9);
  assert.equal(machine.isRecordingPlayback, true);
  assert.equal(machine.recordingPlayback, playback);
  assert.equal(playback.startTime, 0.03);
  assert.equal(playback.duration, 0.43725);
});

test('Playlist Metronome stops at the end of one-shot playback', async () => {
  const { machine, clicks, advance } = createRecordingPlayback(600, [0]);
  machine.state.metronome = true;
  await machine.startRecordingPlayback();
  advance(0.7);
  assert.equal(clicks.length, 2);
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(machine.guideTimer, null);
  assert.ok(clicks.every(click => click.source.stopped));
  advance(10);
  assert.equal(clicks.length, 2);
});

test('Loop can be enabled during a one-shot pass and disabled without an extra pass', async () => {
  const { machine, sounds, handlers, storage, advance } = createRecordingPlayback();
  await machine.startRecordingPlayback();
  advance(0.3);
  handlers['loop:click']();
  assert.equal(machine.elements.loop['aria-pressed'], 'true');
  assert.equal(JSON.parse(storage.get('drum_machine.state')).loop, true);
  advance(0.9);
  handlers['loop:click']();
  assert.equal(machine.elements.loop['aria-pressed'], 'false');
  const endTime = 0.03 + 2 * 0.43725;
  advance(endTime - 0.0001);
  assert.equal(machine.isRecordingPlayback, true);
  advance(endTime + 0.001);
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(sounds.filter(sound => sound.source.stoppedAt === undefined || sound.source.stoppedAt >= sound.when).length, 4);
  const scheduled = sounds.length;
  advance(5);
  assert.equal(sounds.length, scheduled);
});

test('Loop Off cancels already-scheduled future passes of an 8 ms take and can be re-enabled', async () => {
  const { machine, sounds, advance } = createRecordingPlayback(8, [0]);
  machine.state.loop = true;
  machine.state.blink = true;
  await machine.startRecordingPlayback();
  assert.ok(sounds.length >= 8, 'Lookahead crosses several short passes');
  advance(0.041);
  machine.toggleRecordingLoop();
  const endTime = 0.046;
  assert.ok(sounds.filter(sound => sound.when >= endTime - 1e-10)
    .every(sound => sound.source.stoppedAt === 0.041));
  assert.ok(machine.timelineEvents.every(event => event.startTime < endTime * 1000));
  assert.equal(machine.recordingPlayback.cycle, 2);
  machine.toggleRecordingLoop();
  advance(0.09);
  const audible = sounds.filter(sound => sound.source.stoppedAt === undefined || sound.source.stoppedAt >= sound.when);
  const atBoundary = audible.filter(sound => Math.abs(sound.when - endTime) < 1e-10);
  assert.equal(atBoundary.length, 1, 'Re-enabling schedules canceled passes exactly once');
  assert.equal(machine.isRecordingPlayback, true);
  machine.toggleRecordingLoop();
  const expectedEnd = 0.03 + (Math.floor((0.09 - 0.03) / 0.008) + 1) * 0.008;
  advance(expectedEnd + 0.001);
  assert.equal(machine.isRecordingPlayback, false);
});

test('One-shot Playlist playback stops at its stored duration and schedules only bounded lookahead', async () => {
  const { machine, sounds, advance, timers } = createRecordingPlayback(60000, [0, 1000, 59000]);
  await machine.startRecordingPlayback();
  assert.equal(sounds.length, 1);
  assert.ok(timers.size <= 2);
  advance(60.029);
  assert.equal(machine.isRecordingPlayback, true);
  advance(60.031);
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(sounds.length, 3);
});

test('Late and suspended playback callbacks do not burst-replay missed hits or shift the loop origin', async () => {
  const { machine, sounds, timers, advance } = createRecordingPlayback(100, [0, 40]);
  machine.state.loop = true;
  await machine.startRecordingPlayback();
  const origin = machine.recordingPlayback.startTime;
  for (let index = 0; index < 20; index++) {
    const id = machine.recordingPlaybackTimer;
    const timer = timers.get(id);
    timers.delete(id);
    timer.callback();
  }
  assert.equal(sounds.length, 2, 'A frozen audio clock must not schedule extra passes');
  machine.audioContext.currentTime = 2.155;
  const timer = timers.get(machine.recordingPlaybackTimer);
  timers.delete(machine.recordingPlaybackTimer);
  const before = sounds.length;
  timer.callback();
  assert.ok(sounds.length - before <= 2);
  sounds.slice(before).forEach(sound => {
    assert.ok(sound.when >= 2.155);
    const phase = ((sound.when - origin) / 0.1) % 1;
    assert.ok(Math.abs(phase) < 1e-10 || Math.abs(phase - 1) < 1e-10 || Math.abs(phase - 0.4) < 1e-10);
  });
  assert.equal(machine.recordingPlayback.startTime, origin);
  machine.stopRecordingPlayback();
  // Avoid the helper's older cleanup timers rewinding the simulated clock.
  timers.clear();
  advance(3);
  assert.equal(machine.isRecordingPlayback, false);
});

test('Stop, selection, removal, import, pattern apply and Reset cancel all pending loop playback', async () => {
  for (const action of ['stop', 'selection', 'removal', 'import', 'apply', 'reset', 'record', 'play']) {
    const { machine, sounds, clicks, advance } = createRecordingPlayback(8, [0]);
    machine.state.loop = true;
    machine.state.countIn = 0;
    machine.state.metronome = true;
    await machine.startRecordingPlayback();
    const scheduled = [...sounds];
    const guideClicks = [...clicks];
    if (action === 'stop') machine.stopAll(true);
    if (action === 'selection') {
      machine.recordings.push({ ...machine.recordings[0], id: 'other' });
      machine.selectRecording(1);
    }
    if (action === 'removal') machine.removeRecording(0);
    if (action === 'import') {
      machine.elements.playlistFileInput.files = [{ text: async () => JSON.stringify({ recordings: machine.recordings }) }];
      await machine.importRecordingPlaylist();
    }
    if (action === 'apply' || action === 'reset') {
      machine.applyMasterGain = () => {};
      machine.saveAndRender = () => {};
      machine.commitPatternChange = () => {};
      machine.showPanelSuccess = () => {};
      machine.history = { clear() {} };
      machine.elements.patternText.value = JSON.stringify(machine.getExportData());
      if (action === 'apply') machine.applyPatternText();
      else {
        machine.reset();
        assert.equal(machine.state.loop, false);
        assert.equal(machine.state.mode, 'pad');
      }
    }
    if (action === 'record') await machine.startRecording();
    if (action === 'play') {
      machine.scheduler = () => {};
      await machine.togglePlayback();
    }
    const count = sounds.length;
    const clickCount = clicks.length;
    advance(0.5);
    assert.equal(sounds.length, count, action);
    assert.equal(machine.recordingPlaybackTimer, null, action);
    assert.equal(machine.isRecordingPlayback, false, action);
    assert.ok(scheduled.every(sound => sound.source.stoppedAt === 0), action);
    assert.ok(guideClicks.every(click => click.source.stopped), action);
    if (action !== 'record' && action !== 'play') {
      assert.equal(machine.guideTimer, null, action);
      assert.equal(clicks.length, clickCount, action);
    }
  }
});

test('Pending audio resumes and repeated transport actions cannot restart canceled Playlist playback', async () => {
  for (const action of ['stop', 'selection', 'removal', 'reset', 'record', 'play', 'source-play', 'repeat']) {
    const { machine, sounds } = createRecordingPlayback();
    machine.state.loop = true;
    const resumes = [];
    machine.ensureAudioReady = () => new Promise(resolve => resumes.push(resolve));
    const starting = machine.startRecordingPlayback();
    let second;
    if (action === 'stop') machine.stopAll(true);
    if (action === 'selection') {
      machine.recordings.push({ ...machine.recordings[0], id: 'other' });
      machine.selectRecording(1);
    }
    if (action === 'removal') machine.removeRecording(0);
    if (action === 'reset') {
      machine.applyMasterGain = () => {};
      machine.saveAndRender = () => {};
      machine.history = { clear() {} };
      machine.reset();
    }
    if (action === 'record') second = machine.startRecording();
    if (action === 'play') {
      machine.gridSource = 'pattern';
      machine.scheduler = () => {};
      second = machine.togglePlayback();
    }
    if (action === 'source-play') {
      machine.gridSource = 'recording';
      second = machine.togglePlayback();
    }
    if (action === 'repeat') second = machine.startRecordingPlayback();
    resumes.forEach(resolve => resolve());
    await starting;
    if (second) await second;
    const playsRecording = action === 'repeat' || action === 'source-play';
    assert.equal(machine.isRecordingPlayback, playsRecording, action);
    assert.equal(sounds.length, playsRecording ? 1 : 0, action);
  }
});

test('Count-in uses four straight beats per bar, then records without lead-in or clicks', async () => {
  for (const bars of [1, 2, 4]) {
    const { machine, clicks, advance } = createTransport();
    machine.state.countIn = bars;
    machine.state.swing = 50;
    machine.state.length = 4;
    await machine.startRecording();
    assert.equal(machine.isCountingIn, true);
    assert.equal(machine.isRecording, false);
    assert.equal(machine.elements.countIn.disabled, true);
    assert.equal(machine.elements.record.title, 'Cancel count-in');
    machine.queueRecordingEvent('kick', 2, 0.1, 100, machine.state.voices.kick);
    const boundary = 0.03 + bars * 2;
    advance(boundary - 0.01);
    assert.equal(machine.isRecording, false);
    assert.equal(clicks.length, bars * 4);
    clicks.forEach((click, index) => {
      assert.ok(Math.abs(click.when - (0.03 + index * 0.5)) < 0.000001);
      assert.equal(click.pitchRatio, index % 4 === 0 ? 1.5 : 1);
      assert.equal(click.destinationNode, machine.guideGain);
    });
    advance(boundary + 0.03);
    assert.equal(machine.isCountingIn, false);
    assert.equal(machine.isRecording, true);
    assert.ok(Math.abs(machine.recordingStartTime - boundary) < 0.000001);
    assert.equal(machine.elements.recordingStatus.textContent, 'Recording: 4 steps');
    assert.equal(machine.recordingEvents.length, 0);
    assert.equal(machine.timelineEvents.length, 0);
    machine.queueRecordingEvent('snare', 2, boundary + 0.03, 100, machine.state.voices.snare);
    assert.ok(Math.abs(machine.recordingEvents[0].timestampMs - 30) < 0.001);
    const recording = machine.finishRecording();
    assert.equal(recording.events.length, 1);
    assert.equal(recording.events[0].voice, 'snare');
    assert.equal(recording.durationMs, 500);
    assert.equal(machine.elements.countIn.disabled, false);
    assert.equal(machine.elements.recordingStatus.textContent, 'Ready');
  }
});

test('Count-in Off records immediately and Metronome stays out of recorded events', async () => {
  const { machine, clicks, advance } = createTransport();
  machine.state.countIn = 0;
  machine.state.metronome = true;
  await machine.startRecording();
  assert.equal(machine.isRecording, true);
  assert.equal(machine.recordingStartTime, 0);
  advance(1.9);
  assert.equal(clicks.length, 4);
  assert.equal(machine.recordingEvents.length, 0);
  assert.equal(machine.timelineEvents.length, 0);
  assert.equal(machine.finishRecording().durationMs, 2000);
  assert.equal(machine.recordings.length, 1);
  assert.equal(machine.guideTimer, null);
  assert.ok(clicks.every(click => click.source.stopped));
});

test('Stop, Record, Reset and Playlist playback cancel Count-in without a take or late restart', async () => {
  for (const action of ['stop', 'record', 'reset', 'playback']) {
    const { machine, clicks, advance } = createTransport();
    await machine.startRecording();
    advance(0.6);
    if (action === 'stop') machine.stopAll(true);
    if (action === 'record') await machine.toggleRecording();
    if (action === 'reset') {
      machine.history = { clear() {} };
      machine.applyMasterGain = () => {};
      machine.saveAndRender = () => {};
      machine.reset();
    }
    if (action === 'playback') await machine.startRecordingPlayback();
    const count = clicks.length;
    advance(10);
    assert.equal(machine.isCountingIn, false);
    assert.equal(machine.isRecording, false);
    assert.equal(machine.recordings.length, 0);
    assert.equal(clicks.length, count);
    assert.equal(machine.guideTimer, null);
    assert.ok(clicks.every(click => click.source.stopped));
  }
});

test('Stop while audio resumes cannot arm a delayed recording', async () => {
  const { machine } = createTransport();
  let resume;
  machine.ensureAudioReady = () => new Promise(resolve => { resume = resolve; });
  const starting = machine.startRecording();
  machine.stopAll(true);
  resume();
  await starting;
  assert.equal(machine.isRecording, false);
  assert.equal(machine.isCountingIn, false);
  assert.equal(machine.guideTimer, null);
});

test('BPM and Length are frozen through Count-in and recording', async () => {
  const { machine, clicks, advance } = createTransport();
  machine.updatePanel = () => {};
  await machine.startRecording();
  advance(0.1);
  machine.setBpm(60);
  advance(1.6);
  [0.03, 0.53, 1.03, 1.53].forEach((time, index) => {
    assert.ok(Math.abs(clicks[index].when - time) < 0.000001);
  });
  assert.equal(machine.isCountingIn, true);
  advance(2.06);
  assert.ok(Math.abs(machine.recordingStartTime - 2.03) < 0.000001);
  assert.equal(machine.isRecording, true);
  assert.equal(machine.state.bpm, 120);
  machine.setBpm(240);
  assert.equal(machine.state.bpm, 120);
  assert.equal(machine.elements.lengthSelect.disabled, true);
  machine.finishRecording();
  assert.equal(machine.elements.lengthSelect.disabled, false);
});

test('Every selected Length auto-finishes at its exact BPM-derived audio boundary', async () => {
  for (const length of [4, 8, 12, 16]) {
    for (const bpm of [60, 120, 237]) {
      const { machine, advance } = createTransport();
      Object.assign(machine.state, { countIn: 0, length, bpm, swing: 50 });
      await machine.startRecording();
      const duration = length * 60 / bpm / 4;
      machine.queueRecordingEvent('kick', 2, 0.01, 100, machine.state.voices.kick);
      machine.queueRecordingEvent('snare', 1, duration - 0.001, 1500, machine.state.voices.snare);
      machine.queueRecordingEvent('perc', 1, duration, 100, machine.state.voices.perc);
      machine.queueRecordingEvent('hat', 1, duration + 0.01, 100, machine.state.voices.hat);
      advance(duration - 0.0001);
      assert.equal(machine.isRecording, true);
      advance(duration + 0.001);
      assert.equal(machine.isRecording, false, `Length ${length}, BPM ${bpm}`);
      assert.equal(machine.recordings.length, 1);
      const recording = machine.recordings[0];
      assert.ok(Math.abs(recording.durationMs - duration * 1000) < 1e-8);
      assert.equal(recording.fixedDuration, true);
      assert.deepEqual(Array.from(recording.events, event => event.voice), ['kick', 'snare']);
      assert.equal(machine.recordingWindowTimer, null);
      assert.equal(machine.recordingCaptureTimers.size, 0);
    }
  }
});

test('Loop overwrites silence across more than two passes and preserves the unvisited partial region', async () => {
  const { machine, advance } = createTransport();
  Object.assign(machine.state, { countIn: 0, length: 4, loop: true });
  await machine.startRecording();
  const hit = (time, voice) => {
    advance(time);
    machine.queueRecordingEvent(voice, 2, time, 900, machine.state.voices[voice]);
  };
  hit(0.1, 'kick');
  hit(0.4, 'snare');
  hit(0.6, 'hat');
  hit(0.9, 'perc');
  advance(1.05);
  assert.equal(machine.recordings.length, 0);
  hit(1.1, 'kick');
  advance(1.3);
  const recording = machine.finishRecording();
  assert.equal(recording.durationMs, 500);
  assert.deepEqual(Array.from(recording.events, event => event.voice), ['kick', 'perc']);
  assert.deepEqual(Array.from(recording.events, event => Math.round(event.timestampMs)), [100, 400]);
  advance(3);
  assert.equal(machine.recordings.length, 1);
  assert.equal(machine.recordingCaptureTimers.size, 0);
});

test('A silent overwrite pass erases all hits and remains a playable fixed-length take', async () => {
  const { machine, advance } = createTransport();
  Object.assign(machine.state, { countIn: 0, length: 4, loop: true });
  await machine.startRecording();
  machine.queueRecordingEvent('kick', 2, 0.1, 100, machine.state.voices.kick);
  advance(1);
  const recording = machine.finishRecording();
  assert.equal(recording.events.length, 0);
  assert.equal(recording.durationMs, 500);
  await machine.startRecordingPlayback();
  advance(2.1);
  assert.equal(machine.isRecordingPlayback, true);
  machine.stopAll(true);
});

test('Exact boundary belongs only to the next Loop pass and Loop off ends at the next boundary', async () => {
  const { machine, advance } = createTransport();
  machine.updatePanel = () => {};
  Object.assign(machine.state, { countIn: 0, length: 4, loop: true });
  await machine.startRecording();
  machine.queueRecordingEvent('kick', 2, 0.5, 100, machine.state.voices.kick);
  advance(0.55);
  assert.equal(machine.recordingEvents.length, 1);
  assert.equal(machine.recordingEvents[0].timestampMs, 0);
  machine.toggleRecordingLoop();
  assert.equal(machine.recordingEndTime, 1);
  machine.queueRecordingEvent('snare', 1, 0.95, 1000, machine.state.voices.snare);
  machine.queueRecordingEvent('hat', 1, 1, 100, machine.state.voices.hat);
  advance(1.01);
  assert.equal(machine.isRecording, false);
  assert.equal(machine.recordings.length, 1);
  assert.deepEqual(Array.from(machine.recordings[0].events, event => event.voice), ['kick', 'snare']);
  assert.equal(machine.recordings[0].durationMs, 500);
});

test('Late callbacks finalize only the fixed first cycle and cannot resurrect overwritten earlier passes', async () => {
  for (const loop of [false, true]) {
    const { machine, timers } = createTransport();
    Object.assign(machine.state, { countIn: 0, length: 4, loop });
    await machine.startRecording();
    machine.queueRecordingEvent('kick', 2, 0.1, 100, machine.state.voices.kick);
    machine.queueRecordingEvent('snare', 2, 0.45, 1000, machine.state.voices.snare);
    const callbacks = [...machine.recordingCaptureTimers.keys()].map(id => timers.get(id).callback);
    machine.audioContext.currentTime = loop ? 1.2 : 0.8;
    callbacks.forEach(callback => callback());
    if (loop) {
      machine.queueRecordingEvent('hat', 2, 1.2, 100, machine.state.voices.hat);
      assert.deepEqual(Array.from(machine.recordingEvents, event => event.voice), ['hat']);
    }
    machine.scheduleRecordingWindow();
    const recording = loop ? machine.finishRecording() : machine.recordings[0];
    assert.equal(recording.durationMs, 500);
    assert.deepEqual(Array.from(recording.events, event => event.voice), loop ? ['hat'] : ['kick', 'snare']);
  }
});

test('Stopping just before a queued boundary hit excludes even sub-millisecond pending capture', async () => {
  const { machine, advance } = createTransport();
  Object.assign(machine.state, { countIn: 0, length: 4, loop: true });
  await machine.startRecording();
  advance(0.4995);
  machine.queueRecordingEvent('kick', 2, 0.5, 100, machine.state.voices.kick);
  const recording = machine.finishRecording();
  assert.equal(recording.events.length, 0);
  assert.equal(recording.durationMs, 500);
  advance(1);
  assert.equal(machine.recordingEvents.length, 0);
});

test('Fixed takes retain silence and crop out-of-window hits through normalization, persistence and import', async () => {
  const { machine, api } = createTransport();
  const events = [100, 499, 500, 700].map(timestampMs => ({
    voice: 'kick', timestampMs, durationMs: 2000, settings: machine.state.voices.kick
  }));
  const fixed = api.normalizeRecording({ fixedDuration: true, durationMs: 500, events });
  assert.equal(fixed.durationMs, 500);
  assert.equal(fixed.events.length, 2);
  assert.equal(api.normalizeRecording({ durationMs: 500, events }).durationMs, 2700);
  assert.equal(api.normalizeRecording({ fixedDuration: true, durationMs: 500, events: [] }).durationMs, 500);
  assert.equal(api.normalizeRecording({ fixedDuration: true, durationMs: Infinity, events: [] }), null);
  machine.recordings = [fixed];
  machine.selectedRecordingIndex = 0;
  machine.saveRecordingPlaylist();
  assert.equal(machine.loadRecordingPlaylist().recordings[0].durationMs, 500);
  machine.elements.playlistFileInput.files = [{ text: async () => JSON.stringify({ recordings: [fixed] }) }];
  await machine.importRecordingPlaylist();
  assert.equal(machine.recordings[0].durationMs, 500);
  assert.equal(machine.recordings[0].fixedDuration, true);
});

test('Stop in the first partial pass pads silence and reset, import and apply leave no capture callbacks', async () => {
  for (const action of ['stop', 'reset', 'import', 'apply']) {
    const { machine, advance } = createTransport();
    Object.assign(machine.state, { countIn: 0, length: 4, loop: true });
    await machine.startRecording();
    machine.queueRecordingEvent('kick', 2, 0.1, 100, machine.state.voices.kick);
    machine.queueRecordingEvent('snare', 2, 0.4, 100, machine.state.voices.snare);
    advance(0.2);
    if (action === 'stop') {
      machine.stopAll(true);
      assert.equal(machine.recordings[0].durationMs, 500);
      assert.equal(machine.recordings[0].events.length, 1);
    }
    if (action === 'import') {
      machine.elements.playlistFileInput.files = [{ text: async () => JSON.stringify({
        recordings: [{ fixedDuration: true, durationMs: 800, events: [] }]
      }) }];
      await machine.importRecordingPlaylist();
      assert.equal(machine.recordings.length, 1);
      assert.equal(machine.recordings[0].durationMs, 800);
    }
    if (action === 'reset' || action === 'apply') {
      machine.history = { clear() {} };
      machine.applyMasterGain = machine.saveAndRender = machine.commitPatternChange = machine.showPanelSuccess = () => {};
      if (action === 'reset') machine.reset();
      else {
        machine.elements.patternText.value = JSON.stringify(machine.getExportData());
        machine.applyPatternText();
      }
    }
    advance(3);
    assert.equal(machine.isRecording, false, action);
    assert.equal(machine.recordingCaptureTimers.size, 0, action);
    assert.equal(machine.recordingWindowTimer, null, action);
    assert.equal(machine.elements.lengthSelect.disabled, false, action);
    if (action === 'reset') assert.equal(machine.recordings.length, 0);
  }
});

test('Fixed recording playback schedules every voice tail to stop at each boundary', async () => {
  const { machine, sounds, advance } = createRecordingPlayback(500, [100, 499]);
  machine.recordings[0].fixedDuration = true;
  machine.state.loop = true;
  await machine.startRecordingPlayback();
  advance(1.5);
  sounds.forEach(sound => {
    const cycle = Math.floor((sound.when - 0.03 + 1e-8) / 0.5);
    assert.ok(sound.source.stoppedAt <= 0.03 + (cycle + 1) * 0.5 + 1e-8);
  });
  assert.equal(sounds[1].source.stoppedAt, 0.53);
  machine.timelineEvents.forEach(event => {
    const cycle = Math.floor((event.startTime / 1000 - 0.03 + 1e-8) / 0.5);
    assert.ok(event.endTime / 1000 <= 0.03 + (cycle + 1) * 0.5 + 1e-8);
  });
});

test('Selected fixed recording WAV exports the exact window without pattern hits or tail padding', async () => {
  const { machine, context } = createTransport();
  const renders = [];
  const drums = [];
  let wav;
  context.OfflineAudioContext = context.window.OfflineAudioContext = class {
    constructor(channels, frames, sampleRate) {
      renders.push({ channels, frames, sampleRate });
      Object.assign(this, { destination: {}, channels, frames, sampleRate });
    }
    async startRendering() {
      return { numberOfChannels: this.channels, sampleRate: this.sampleRate, length: this.frames,
        getChannelData: () => new Float32Array(this.frames) };
    }
  };
  context.window.playDrumSound = options => drums.push(options);
  context.window.playTransientSound = () => assert.fail('Guide must not be exported');
  context.Blob = Blob;
  context.URL = { createObjectURL: blob => { wav = blob; return 'blob:fixed'; }, revokeObjectURL() {} };
  context.document.createElement = () => ({ click() {}, remove() {} });
  context.document.body = { appendChild() {} };
  machine.showPanelSuccess = () => {};
  machine.recordings = [{ fixedDuration: true, durationMs: 500, events: [{
    voice: 'snare', velocity: 2, timestampMs: 499, durationMs: 2000, settings: machine.state.voices.snare
  }] }];
  machine.selectedRecordingIndex = 0;
  await machine.savePatternAsWav();
  assert.equal(renders[0].frames, 22050);
  assert.equal(drums.length, 1);
  assert.equal(drums[0].when, 0.499);
  assert.equal(drums[0].voice, 'snare');
  const header = new DataView(await wav.arrayBuffer());
  assert.equal(header.getUint32(40, true), 22050 * 2 * 2);
});

test('Live pads and scheduled sequencer drums share one fixed window and complete independently', async () => {
  const { machine, context, advance } = createTransport();
  Object.assign(machine.state, { countIn: 0, length: 4 });
  machine.state.pattern = { kick: [2, 0, 0, 0], snare: [0, 0, 0, 2], hat: [0, 0, 0, 0], perc: [0, 0, 0, 0] };
  machine.updatePanel = () => {};
  context.navigator = {};
  context.window.playDrumSound = options => ({
    sources: [{ stop() {} }], stopTime: options.when + 1
  });
  await machine.startRecording();
  await machine.togglePlayback();
  advance(0.1);
  await machine.auditionVoice('perc');
  advance(0.55);
  assert.equal(machine.isRecording, false);
  assert.equal(machine.isPlaying, false);
  assert.deepEqual(Array.from(machine.recordings[0].events, event => event.voice), ['kick', 'perc', 'snare']);
  assert.equal(machine.recordings[0].durationMs, 500);
  machine.pausePlayback(true);
});

function createSequencer(options = {}) {
  const result = createTransport();
  const { machine, context } = result;
  const sounds = [];
  Object.assign(machine.state, { mode: 'grid', length: 4, bpm: 320, ...options });
  machine.currentStep = -1;
  machine.updatePanel = () => {};
  context.navigator = {};
  machine.state.pattern = {
    kick: Array(16).fill(2), snare: Array(16).fill(0),
    hat: Array(16).fill(0), perc: Array(16).fill(0)
  };
  context.window.playDrumSound = options => {
    const source = { stop(when) { this.stoppedAt = when; } };
    sounds.push({ ...options, source });
    return { sources: [source], stopTime: options.when + 0.1 };
  };
  return { ...result, sounds };
}

test('Controls contains only one Play button and no separate recording playback control', () => {
  const markup = fs.readFileSync(path.join(__dirname, '..', 'tools', 'drum_machine.php'), 'utf8');
  const controls = markup.match(/class="controls-buttons wrapper">([\s\S]*?)<\/div>/)[1];
  assert.equal((controls.match(/\/icons\.svg#play"/g) || []).length, 1);
  assert.match(controls, /id="play-button"/);
  assert.doesNotMatch(markup, /id="playback-button"/);
  assert.doesNotMatch(source, /elements\.playback\b|document\.getElementById\("playback-button"\)/);
});

test('The single Play button follows Source and reflects either transport including natural completion', async () => {
  const { machine, api, handlers, advance } = createSequencer();
  machine.recordings = [api.normalizeRecording({
    id: 'play-source', durationMs: 400, fixedDuration: true,
    events: [{ voice: 'snare', velocity: 1, timestampMs: 100, settings: machine.state.voices.snare }]
  })];
  machine.selectedRecordingIndex = 0;
  machine.gridSource = 'pattern';
  machine.bindEvents();
  assert.equal(handlers['playback:click'], undefined);
  const pattern = JSON.stringify(machine.state.pattern);
  const play = handlers['play:click'];
  await play();
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(machine.elements.play['aria-pressed'], 'true');
  machine.gridSource = 'recording';
  await play();
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.isRecordingPlayback, true);
  assert.equal(machine.elements.play['aria-pressed'], 'true');
  machine.gridSource = 'pattern';
  await play();
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.isRecordingPlayback, false);
  await play();
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.elements.play['aria-pressed'], 'false');
  machine.gridSource = 'recording';
  await play();
  await play();
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(machine.elements.play['aria-pressed'], 'false');
  await play();
  advance(0.431);
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(machine.elements.play['aria-pressed'], 'false');
  assert.equal(JSON.stringify(machine.state.pattern), pattern);
});

test('Sequencer Loop off plays exactly one selected Length cycle through its audio-clock boundary', async () => {
  for (const length of [4, 8, 12, 16]) {
    for (const swing of [0, 25, 50]) {
      const { machine, sounds, advance } = createSequencer({ length, swing });
      await machine.togglePlayback();
      const end = 0.03 + length * 60 / 320 / 4;
      advance(end - 0.00001);
      assert.equal(machine.isPlaying, true);
      assert.equal(machine.currentStep, length - 1);
      assert.equal(sounds.length, length);
      let when = 0.03;
      sounds.forEach((sound, step) => {
        assert.ok(Math.abs(sound.when - when) < 1e-12);
        when += machine.getStepDuration(step);
      });
      advance(end + 1e-12);
      assert.equal(machine.isPlaying, false);
      assert.equal(machine.currentStep, -1);
      assert.equal(machine.schedulerTimer, null);
      advance(end + 2);
      assert.equal(sounds.length, length);
      await machine.togglePlayback();
      advance(end + 2.031);
      assert.equal(machine.currentStep, 0);
    }
  }
});

test('Sequencer Loop on repeats and late off cancels queued next-cycle sound, feedback and capture', async () => {
  for (const swing of [0, 50]) {
    const { machine, sounds, advance, timers } = createSequencer({ loop: true, swing, blink: true });
    machine.state.countIn = 0;
    await machine.startRecording();
    await machine.togglePlayback();
    advance(0.2);
    const end = 0.2175;
    const future = sounds.filter(sound => sound.when >= end);
    assert.ok(future.length > 0);
    const stale = [...timers.values()].map(timer => timer.callback);
    const captures = machine.recordingEvents.length;
    machine.toggleRecordingLoop();
    assert.equal(machine.sequencerPlayback.endTime, end);
    assert.ok(future.every(sound => sound.source.stoppedAt === 0.2));
    assert.ok([...machine.recordingCaptureTimers.values()].every(hit => hit.when < end));
    assert.ok(machine.timelineEvents.every(hit => hit.startTime < end * 1000));
    advance(end + 1e-12);
    assert.equal(machine.isPlaying, false);
    assert.equal(machine.currentStep, -1);
    assert.equal(machine.recordingEvents.length, captures);
    advance(1);
    const count = sounds.length;
    stale.forEach(callback => callback());
    assert.equal(sounds.length, count);
    assert.equal(machine.isPlaying, false);
  }
});

test('Late Loop on continues seamlessly and off-on restores canceled next-cycle hits exactly once', async () => {
  for (const initiallyOn of [false, true]) {
    const { machine, sounds, advance } = createSequencer({ loop: initiallyOn });
    await machine.togglePlayback();
    advance(0.2);
    if (initiallyOn) machine.toggleRecordingLoop();
    machine.toggleRecordingLoop();
    advance(0.6);
    assert.equal(machine.isPlaying, true);
    const audible = sounds.filter(sound => sound.source.stoppedAt === undefined);
    assert.ok(audible.length >= 12);
    audible.forEach((sound, index) => {
      assert.ok(Math.abs(sound.when - (0.03 + index * 0.046875)) < 1e-12);
    });
    machine.toggleRecordingLoop();
    advance(0.5925 + 0.1875 + 1e-12);
    assert.equal(machine.isPlaying, false);
  }
});

test('Loop off after repeated passes finishes the current audible cycle rather than the scheduled one', async () => {
  const { machine, sounds, advance } = createSequencer({ loop: true });
  await machine.togglePlayback();
  advance(0.58);
  machine.toggleRecordingLoop();
  advance(0.5925 - 1e-6);
  assert.equal(machine.isPlaying, true);
  advance(0.5925 + 1e-12);
  assert.equal(machine.isPlaying, false);
  assert.equal(sounds.filter(sound => sound.source.stoppedAt === undefined).length, 12);
});

test('Manual sequencer pause resumes the fractional step, without retriggering elapsed hits', async () => {
  const { machine, advance, sounds } = createSequencer();
  await machine.togglePlayback();
  advance(0.09);
  assert.equal(machine.currentStep, 1);
  await machine.togglePlayback();
  assert.equal(machine.currentStep, 1);
  assert.ok(Math.abs(machine.pausedPattern.position - 1.28) < 1e-9);
  advance(0.5);
  assert.equal(machine.currentStep, 1);
  const count = sounds.length;
  await machine.togglePlayback();
  advance(0.531);
  assert.equal(machine.currentStep, 1);
  advance(0.564);
  assert.equal(machine.currentStep, 2);
  const resumed = sounds.slice(count);
  assert.ok(Math.abs(resumed[0].when - 0.56375) < 1e-9);
  advance(0.6575 + 1e-12);
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.currentStep, -1);
  assert.equal(machine.pausedPattern, null);
  await machine.togglePlayback();
  advance(0.69);
  assert.equal(machine.currentStep, 0);
  machine.stopAll(true);
  assert.equal(machine.currentStep, -1);
});

test('Playlist pause preserves exact silence and remaining duration, and Stop clears the resume position', async () => {
  const { machine, sounds, advance } = createRecordingPlayback();
  machine.gridSource = 'recording';
  await machine.togglePlayback();
  advance(0.15);
  await machine.togglePlayback();
  assert.equal(machine.isRecordingPlayback, false);
  assert.ok(Math.abs(machine.pausedRecording.offset - 0.12) < 1e-9);
  const step = machine.currentStep;
  advance(1);
  assert.equal(machine.currentStep, step);
  const count = sounds.length;
  await machine.togglePlayback();
  advance(1.5);
  assert.equal(machine.isRecordingPlayback, false);
  assert.equal(machine.currentStep, -1);
  const expected = machine.recordings[0].events.filter(event => event.timestampMs >= 120);
  assert.equal(sounds.length - count, expected.length);
  expected.forEach((event, index) => assert.ok(Math.abs(sounds[count + index].when - (1.03 + event.timestampMs / 1000 - 0.12)) < 1e-9));
  await machine.togglePlayback();
  advance(1.65);
  await machine.toggleRecordingPlayback(machine.selectedRecordingIndex);
  assert.ok(machine.pausedRecording);
  machine.stopAll(true);
  assert.equal(machine.pausedRecording, null);
  assert.equal(machine.currentStep, -1);
  const restart = sounds.length;
  await machine.togglePlayback();
  advance(2);
  assert.ok(Math.abs(sounds[restart].when - (1.68 + machine.recordings[0].events[0].timestampMs / 1000)) < 1e-9);
});

test('Pause in the final step resumes the remaining silence, not a fresh loop', async () => {
  const { machine, advance, sounds } = createSequencer();
  await machine.togglePlayback();
  advance(0.2);
  await machine.togglePlayback();
  const count = sounds.length;
  assert.equal(machine.currentStep, 3);
  advance(1);
  await machine.togglePlayback();
  advance(1.049);
  assert.equal(sounds.length, count);
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.currentStep, -1);
});

test('Stop, Reset, import, pattern apply and Length changes invalidate sequencer callbacks and queued hits', async () => {
  for (const action of ['stop', 'reset', 'import', 'apply', 'length']) {
    const { machine, advance, timers, sounds, handlers } = createSequencer({ loop: true });
    machine.applyMasterGain = () => {};
    machine.saveAndRender = () => {};
    machine.commitPatternChange = () => {};
    machine.showPanelSuccess = () => {};
    machine.history = { clear() {} };
    machine.bindEvents();
    await machine.togglePlayback();
    advance(0.02);
    const stale = [...timers.values()].map(timer => timer.callback);
    const oldSounds = [...sounds];
    if (action === 'stop') machine.stopAll(true);
    if (action === 'reset') machine.reset();
    if (action === 'import') {
      machine.elements.playlistFileInput.files = [{ text: async () => JSON.stringify({
        recordings: [{ fixedDuration: true, durationMs: 500, events: [] }]
      }) }];
      await machine.importRecordingPlaylist();
    }
    if (action === 'apply') {
      machine.elements.patternText.value = JSON.stringify(machine.getExportData());
      machine.applyPatternText();
    }
    if (action === 'length') {
      machine.elements.lengthSelect.value = '8';
      await handlers['lengthSelect:change']();
    }
    await Promise.resolve();
    const count = sounds.length;
    stale.forEach(callback => callback());
    assert.equal(sounds.length, count, action);
    assert.ok(oldSounds.every(sound => sound.source.stoppedAt === 0.02), action);
    advance(0.06);
    assert.equal(machine.isPlaying, action === 'length', action);
    if (action === 'length') {
      assert.equal(machine.currentStep, 0);
      assert.equal(machine.state.length, 8);
    }
  }
});

test('Stop and Length changes cancel pending asynchronous sequencer audio resumes', async () => {
  for (const action of ['stop', 'length', 'reset']) {
    const { machine, sounds, handlers } = createSequencer();
    machine.saveAndRender = () => {};
    machine.applyMasterGain = () => {};
    machine.history = { clear() {}, record() {} };
    machine.bindEvents();
    let resume;
    machine.ensureAudioReady = () => new Promise(resolve => { resume = resolve; });
    const start = machine.togglePlayback();
    if (action === 'stop') machine.stopAll(true);
    if (action === 'reset') machine.reset();
    if (action === 'length') {
      machine.elements.lengthSelect.value = '8';
      handlers['lengthSelect:change']();
    }
    resume();
    await start;
    assert.equal(machine.isPlaying, false, action);
    assert.equal(sounds.length, 0, action);
  }
});

test('Natural sequencer completion leaves independently active recording and its guide running', async () => {
  const { machine, advance } = createSequencer({ countIn: 0, metronome: true });
  await machine.togglePlayback();
  advance(0.1);
  await machine.startRecording();
  advance(0.2175 + 1e-12);
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.isRecording, true);
  assert.notEqual(machine.guideTimer, null);
  advance(0.2875 + 1e-12);
  assert.equal(machine.isRecording, false);
  assert.equal(machine.recordings.length, 1);
});

test('Loop cancellation also removes capture queued when recording starts after sequencer lookahead', async () => {
  const { machine, sounds, advance } = createSequencer({ loop: true, countIn: 0 });
  await machine.togglePlayback();
  advance(0.2);
  await machine.startRecording();
  assert.ok([...machine.recordingCaptureTimers.values()].some(hit => hit.when >= 0.2175));
  machine.toggleRecordingLoop();
  assert.ok([...machine.recordingCaptureTimers.values()].every(hit => hit.when < 0.2175));
  advance(0.3875 + 1e-12);
  assert.equal(machine.isRecording, false);
  assert.equal(machine.recordings[0].events.length, 0);
  assert.ok(sounds.filter(hit => hit.when >= 0.2175).every(hit => hit.source.stoppedAt === 0.2));
});

test('Sequencer timers recheck the audio clock and stale callbacks cannot affect a later session', async () => {
  const { machine, sounds, advance, timers } = createSequencer();
  await machine.togglePlayback();
  advance(0.2);
  const callback = timers.get(machine.schedulerTimer).callback;
  callback();
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.currentStep, 3);
  machine.stopAll(true);
  await machine.togglePlayback();
  const playback = machine.sequencerPlayback;
  const count = sounds.length;
  callback();
  assert.equal(machine.sequencerPlayback, playback);
  assert.equal(sounds.length, count);
  advance(0.25);
  assert.equal(machine.currentStep, 0);
});

test('Repeating a short swung sequencer keeps only bounded lookahead state and timers', async () => {
  const { machine, timers, advance } = createSequencer({ loop: true, swing: 50, blink: true });
  await machine.togglePlayback();
  advance(30);
  assert.equal(machine.isPlaying, true);
  assert.ok(machine.sequencerPlayback.cycles.length <= 2);
  assert.ok(machine.sequencerPlayback.pending.length <= 3);
  assert.ok(timers.size < 30);
  machine.stopAll(true);
  advance(31);
  assert.equal(timers.size, 0);
});

test('Loop Count-in occurs only once, and import cancels armed audio resumes', async () => {
  const { machine, clicks, advance } = createTransport();
  Object.assign(machine.state, { countIn: 1, length: 4, loop: true });
  await machine.startRecording();
  advance(3.7);
  assert.equal(machine.isRecording, true);
  assert.equal(clicks.length, 4);
  assert.equal(machine.recordings.length, 0);
  machine.stopAll(true);
  assert.equal(machine.recordings[0].durationMs, 500);
  let resume;
  machine.ensureAudioReady = () => new Promise(resolve => { resume = resolve; });
  const starting = machine.startRecording();
  machine.elements.playlistFileInput.files = [{ text: async () => JSON.stringify({
    recordings: [{ fixedDuration: true, durationMs: 1000, events: [] }]
  }) }];
  await machine.importRecordingPlaylist();
  resume();
  await starting;
  advance(10);
  assert.equal(machine.isCountingIn, false);
  assert.equal(machine.isRecording, false);
  assert.equal(machine.recordings.length, 1);
  assert.equal(machine.recordings[0].durationMs, 1000);
});

test('Count-in boundary captures already-scheduled and just-started sequencer hits once', async () => {
  const { machine, advance } = createTransport();
  machine.isPlaying = true;
  await machine.startRecording();
  advance(2);
  machine.timelineEvents = [2.02, 2.03, 2.04, 2.1].map(time => ({
    voice: 'kick', velocity: 2, startTime: time * 1000, endTime: time * 1000 + 100,
    settings: machine.state.voices.kick
  }));
  advance(2.2);
  assert.equal(machine.recordingEvents.length, 3);
  assert.deepEqual(Array.from(machine.recordingEvents, event => Math.round(event.timestampMs)), [0, 10, 70]);
});

test('Metronome runs for sequencer playback but not when idle', () => {
  const { machine, clicks, advance } = createTransport();
  machine.state.metronome = true;
  machine.startGuide();
  assert.equal(clicks.length, 0);
  machine.isPlaying = true;
  machine.startGuide();
  advance(1);
  assert.equal(clicks.length, 3);
  machine.pausePlayback(false);
  const count = clicks.length;
  advance(5);
  assert.equal(clicks.length, count);
  assert.equal(machine.guideTimer, null);
});

test('Metronome toggles immediately without changing the take and Count-in menu saves selection', async () => {
  const { machine, handlers, storage, clicks, advance } = createTransport();
  machine.updatePanel = () => {};
  machine.bindEvents();
  machine.elements.countIn.value = '2';
  handlers['countIn:change']();
  assert.equal(machine.state.countIn, 2);
  assert.equal(JSON.parse(storage.get('drum_machine.state')).countIn, 2);
  machine.state.countIn = 0;
  await machine.startRecording();
  handlers['metronome:click']();
  assert.equal(machine.elements.metronome['aria-pressed'], 'true');
  advance(0.6);
  const count = clicks.length;
  handlers['metronome:click']();
  assert.equal(machine.elements.metronome['aria-pressed'], 'false');
  advance(1.6);
  assert.equal(clicks.length, count);
  assert.equal(machine.isRecording, true);
  assert.equal(machine.recordingEvents.length, 0);
  assert.equal(machine.state.metronome, false);
  assert.equal(JSON.parse(storage.get('drum_machine.state')).metronome, false);
});

test('Applying pattern data cancels Count-in and restores exported guide settings', async () => {
  const { machine, advance, api } = createTransport();
  await machine.startRecording();
  machine.elements.patternText.value = JSON.stringify({
    ...machine.getExportData(), metronome: true, countIn: 4
  });
  machine.commitPatternChange = () => {};
  machine.applyMasterGain = () => {};
  machine.saveAndRender = () => {};
  machine.showPanelSuccess = () => {};
  machine.applyPatternText();
  advance(10);
  assert.equal(machine.isCountingIn, false);
  assert.equal(machine.isRecording, false);
  assert.equal(machine.state.metronome, true);
  assert.equal(machine.state.countIn, 4);
  machine.history = { clear() {} };
  machine.reset();
  assert.equal(machine.state.metronome, api.createDefaultState().metronome);
  assert.equal(machine.state.countIn, 1);
});

test('WAV rendering includes only pattern drums, regardless of Metronome and Count-in settings', async () => {
  const { machine, context } = createTransport();
  const drums = [];
  const renders = [];
  context.OfflineAudioContext = context.window.OfflineAudioContext = class {
    constructor() { this.destination = {}; }
    async startRendering() {
      return { numberOfChannels: 1, sampleRate: 44100, length: 1, getChannelData: () => [0] };
    }
  };
  context.window.playDrumSound = options => drums.push({
    voice: options.voice, when: options.when, velocity: options.velocity, level: options.level
  });
  context.window.playTransientSound = () => assert.fail('Guide must never render into WAV');
  context.Blob = Blob;
  context.URL = { createObjectURL: () => 'blob:test', revokeObjectURL() {} };
  context.document.createElement = () => ({ click() {}, remove() {} });
  context.document.body = { appendChild() {} };
  machine.showPanelSuccess = () => {};
  for (const enabled of [false, true]) {
    machine.state.metronome = enabled;
    machine.state.countIn = enabled ? 4 : 0;
    drums.length = 0;
    await machine.savePatternAsWav();
    renders.push([...drums]);
  }
  assert.ok(renders[0].length > 0);
  assert.deepEqual(renders[0], renders[1]);
});

test('Playlist previews keep their pattern color when recording selection changes', () => {
  const { machine, context } = createMachine();
  const previews = [];
  function createElement(tag) {
    const element = {
      dataset: {},
      classList: { toggle() {} },
      addEventListener() {},
      setAttribute() {},
      append() {},
      appendChild() {}
    };
    if (tag === 'canvas') {
      const drawing = {
        fillStyle: '',
        blocks: [],
        clearRect() { this.blocks = []; },
        fillRect(...bounds) { this.blocks.push({ color: this.fillStyle, bounds }); }
      };
      element.getContext = () => drawing;
      previews.push(drawing);
    }
    return element;
  }
  context.document.createElement = createElement;
  context.getComputedStyle = () => ({
    getPropertyValue: name => ({ '--black': '#000', '--color1': '#0080ff' })[name]
  });
  machine.elements = {
    playlistItems: createElement('tbody'),
    playlistCount: {},
    playlistDuration: {},
    playlistHits: {}
  };
  machine.updateRecordingControls = () => {};
  const events = [
    { voice: 'kick', timestampMs: 0, velocity: 1 },
    { voice: 'snare', timestampMs: 500, velocity: 2 },
    { voice: 'perc', timestampMs: 1000, velocity: 1 }
  ];
  machine.recordings = [0, 1].map(index => ({
    name: `Recording ${index + 1}`,
    durationMs: 1000,
    createdAt: 0,
    bpm: 120,
    events
  }));
  for (const selectedIndex of [0, 1, -1]) {
    machine.selectedRecordingIndex = selectedIndex;
    previews.length = 0;
    machine.renderRecordingPlaylist();
    assert.equal(previews.length, 2);
    for (const preview of previews) {
      assert.equal(preview.blocks.length, events.length);
      assert.ok(preview.blocks.every(block => block.color === '#0080ff'));
      assert.deepEqual(preview.blocks.map(block => block.bounds[0]), [0, 80, 159]);
    }
  }
});

test('Blink toggles and clears active feedback without changing transport or pattern', () => {
  const { machine, storage, context } = createMachine();
  const handlers = {};
  const pressed = {};
  const active = new Set(['voice-hit']);
  context.document.querySelectorAll = () => [{
    classList: { remove: name => active.delete(name) }
  }];
  machine.elements = new Proxy({}, {
    get: (_, name) => ({
      addEventListener: (event, callback) => { handlers[`${String(name)}:${event}`] = callback; },
      classList: { toggle() {} },
      setAttribute: (key, value) => { pressed[`${String(name)}:${key}`] = value; }
    })
  });
  machine.updatePanel = () => {};
  machine.updateRecordingControls = () => {};
  machine.isPlaying = true;
  machine.isRecording = true;
  const pattern = JSON.stringify(machine.state.pattern);
  machine.bindEvents();
  for (const enabled of [true, false]) {
    handlers['blink:click']();
    assert.equal(machine.state.blink, enabled);
    assert.equal(JSON.parse(storage.get('drum_machine.state')).blink, enabled);
    assert.equal(pressed['blink:aria-pressed'], String(enabled));
    assert.equal(machine.isPlaying, true);
    assert.equal(machine.isRecording, true);
    assert.equal(JSON.stringify(machine.state.pattern), pattern);
  }
  assert.equal(active.has('voice-hit'), false);
});

test('Voice feedback respects Blink at scheduling and execution time', () => {
  const { machine, context } = createMachine();
  const scheduled = [];
  const active = new Set();
  context.document.querySelectorAll = () => [{
    classList: {
      add: name => active.add(name),
      remove: name => active.delete(name)
    }
  }];
  machine.scheduleVisual = (callback, delay) => scheduled.push({ callback, delay });
  machine.flashVoice('kick', 30);
  assert.equal(scheduled.length, 0);
  machine.state.blink = true;
  machine.flashVoice('kick', 30);
  assert.equal(scheduled[0].delay, 30);
  scheduled.shift().callback();
  assert.equal(active.has('voice-hit'), true);
  assert.equal(scheduled[0].delay, 80);
  scheduled.shift().callback();
  assert.equal(active.has('voice-hit'), false);
  machine.flashVoice('kick', 30);
  machine.state.blink = false;
  scheduled.shift().callback();
  assert.equal(active.has('voice-hit'), false);
  assert.equal(scheduled.length, 0);
});

test('Rapid hits extend each voice flash without an older timer clearing the latest hit', () => {
  const { machine, context, advance } = createTransport();
  const active = { kick: new Set(), snare: new Set() };
  context.document.querySelectorAll = selector => {
    const voices = selector.includes('data-voice')
      ? [selector.includes('"kick"') ? 'kick' : 'snare'] : ['kick', 'snare'];
    return voices.map(voice => ({
      classList: {
        add: name => active[voice].add(name),
        remove: name => active[voice].delete(name)
      }
    }));
  };
  machine.state.blink = true;
  machine.flashVoice('kick', 0);
  advance(0.06);
  machine.flashVoice('kick', 0);
  machine.flashVoice('snare', 0);
  advance(0.081);
  assert.equal(active.kick.has('voice-hit'), true);
  assert.equal(active.snare.has('voice-hit'), true);
  assert.equal(machine.voiceFlashTimers.size, 2);
  advance(0.141);
  assert.equal(active.kick.has('voice-hit'), false);
  assert.equal(active.snare.has('voice-hit'), false);
  assert.equal(machine.voiceFlashTimers.size, 0);
  machine.flashVoice('kick', 0);
  advance(0.15);
  machine.state.blink = false;
  machine.updateToggleButtons();
  assert.equal(active.kick.has('voice-hit'), false);
  assert.equal(machine.voiceFlashTimers.size, 0);
});

test('Blink styling takes precedence over selected and muted drums in Grid as well as Pad', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'drum_machine.css'), 'utf8');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const selector of [
    '.voice-trigger.voice-hit', '.voice-trigger.selected-voice.voice-hit',
    '.voice-trigger.muted-step.voice-hit', '.voice-trigger.selected-voice.muted-step.voice-hit',
    '.pad-mode .voice-trigger.voice-hit'
  ]) {
    const rule = rules.find(([, selectors]) => selectors.split(',').some(value => value.trim() === selector));
    assert.ok(rule, selector);
    assert.match(rule[2], /background:\s*var\(--color1\)/);
    assert.match(rule[2], /color:\s*var\(--black\)/);
    assert.ok(rule.index > css.indexOf('.voice-trigger.selected-voice.muted-step {'));
  }
});

test('Pad is the default for fresh, legacy and invalid saved modes', () => {
  assert.equal(createMachine().machine.state.mode, 'pad');
  for (const state of [null, {}, { mode: 'invalid' }, { mode: null }]) {
    const { machine } = createMachine({ 'drum_machine.state': JSON.stringify(state) });
    assert.equal(machine.state.mode, 'pad');
  }
});

test('All three modes survive save, reload, export and import while defaults restore Pad', () => {
  const { machine, storage, api } = createMachine();
  for (const mode of ['grid', 'kit', 'pad']) {
    machine.state.mode = mode;
    machine.saveState();
    assert.equal(JSON.parse(storage.get('drum_machine.state')).mode, mode);
    assert.equal(api.loadState().mode, mode);
    const exported = machine.getExportData();
    assert.equal(exported.mode, mode);
    assert.equal(api.normalizeState(exported, false).mode, mode);
  }
  assert.equal(api.createDefaultState().mode, 'pad');
});

test('Mode toggles without changing patterns, voices or transport', () => {
  const { machine, storage } = createMachine();
  const handlers = {};
  machine.elements = new Proxy({}, {
    get: (_, name) => ({ addEventListener: (event, callback) => { handlers[`${String(name)}:${event}`] = callback; } })
  });
  machine.updateAll = () => {};
  machine.isPlaying = true;
  machine.isRecording = true;
  const pattern = JSON.stringify(machine.state.pattern);
  const voices = JSON.stringify(machine.state.voices);
  machine.bindEvents();
  for (const mode of ['grid', 'kit', 'pad']) {
    handlers['mode:click']();
    assert.equal(machine.state.mode, mode);
    assert.equal(JSON.parse(storage.get('drum_machine.state')).mode, mode);
    assert.equal(JSON.stringify(machine.state.pattern), pattern);
    assert.equal(JSON.stringify(machine.state.voices), voices);
    assert.equal(machine.isPlaying, true);
    assert.equal(machine.isRecording, true);
  }
});

test('Pad pointer presses play once, support multiple voices and retain keyboard activation', () => {
  const { machine } = createMachine();
  machine.state.mode = 'pad';
  const hits = [];
  machine.selectVoice = voice => { machine.state.selectedVoice = voice; };
  machine.auditionVoice = voice => hits.push(voice);
  let prevented = 0;
  const eventFor = (voice, detail = 1) => ({
    target: { closest: selector => selector === '.voice-trigger' ? { dataset: { voice } } : null },
    button: 0,
    detail,
    preventDefault: () => { prevented++; }
  });
  for (const voice of ['kick', 'snare', 'hat', 'perc']) {
    machine.handleGridPointerDown(eventFor(voice));
    machine.handleGridClick(eventFor(voice));
  }
  assert.deepEqual(hits, ['kick', 'snare', 'hat', 'perc']);
  assert.equal(prevented, 4);
  machine.handleGridClick(eventFor('kick', 0));
  assert.equal(hits.at(-1), 'kick');
  assert.equal(hits.length, 5);
});

test('Grid voice clicks and keyboard step editing keep their existing behavior', () => {
  const { machine } = createMachine();
  machine.state.mode = 'grid';
  machine.stopAll = () => {};
  const hits = [];
  machine.selectVoice = () => {};
  machine.auditionVoice = voice => hits.push(voice);
  machine.handleGridClick({
    target: { closest: selector => selector === '.voice-trigger' ? { dataset: { voice: 'snare' } } : null },
    detail: 1
  });
  assert.deepEqual(hits, ['snare']);
  let committed = false;
  machine.commitPatternChange = () => { committed = true; };
  const before = machine.state.pattern.kick[0];
  const action = {
    target: { closest: selector => selector === '.step-button' ? { dataset: { voice: 'kick', step: '0' }, disabled: false } : null },
    key: ' ',
    preventDefault() {}
  };
  machine.handleGridKeyDown(action);
  assert.equal(machine.state.pattern.kick[0], before ? 0 : 1);
  machine.handleGridKeyDown(action);
  assert.equal(machine.state.pattern.kick[0], before ? 1 : 0);
  assert.equal(committed, true);
});

test('Letter and number shortcuts select and play each drum in all three modes', () => {
  const { machine } = createMachine();
  const hits = [];
  machine.selectVoice = voice => { machine.state.selectedVoice = voice; };
  machine.auditionVoice = voice => hits.push(voice);
  for (const mode of ['grid', 'kit', 'pad']) {
    machine.state.mode = mode;
    for (const [key, voice] of [
      ['d', 'kick'], ['f', 'snare'], ['j', 'hat'], ['k', 'perc'],
      ['D', 'kick'], ['F', 'snare'], ['J', 'hat'], ['K', 'perc'],
      ['1', 'kick'], ['2', 'snare'], ['3', 'hat'], ['4', 'perc']
    ]) {
      let prevented = false;
      machine.handleGlobalKeyDown({
        key,
        target: { tagName: 'BUTTON' },
        preventDefault() { prevented = true; }
      });
      assert.equal(hits.at(-1), voice);
      assert.equal(machine.state.selectedVoice, voice);
      assert.equal(prevented, true);
    }
  }
  assert.equal(hits.length, 36);
});

test('Drum shortcuts ignore editing, modifiers, repeats and handled events', () => {
  const { machine } = createMachine();
  machine.selectVoice = () => assert.fail('Unexpected drum selection');
  machine.auditionVoice = () => assert.fail('Unexpected drum hit');
  const ignored = [
    ...['INPUT', 'SELECT', 'TEXTAREA'].map(tagName => ({ target: { tagName } })),
    { target: { tagName: 'DIV', isContentEditable: true } },
    ...['ctrlKey', 'metaKey', 'altKey', 'repeat', 'isComposing', 'defaultPrevented']
      .map(property => ({ [property]: true })),
    ...['0', '5', '1.5', 'Enter', 'ArrowLeft', 'a', 's', 'x'].map(key => ({ key }))
  ];
  for (const overrides of ignored) {
    machine.handleGlobalKeyDown({
      key: 'd',
      target: { tagName: 'BODY' },
      preventDefault() { assert.fail('Unexpected prevention'); },
      ...overrides
    });
  }
});

test('Space preserves native button activation and toggles transport elsewhere', () => {
  const { machine } = createMachine();
  let toggles = 0;
  let prevented = 0;
  machine.togglePlayback = () => { toggles++; };
  const event = {
    key: ' ',
    code: 'Space',
    target: { tagName: 'BUTTON', closest: () => ({}) },
    preventDefault() { prevented++; }
  };
  machine.handleGlobalKeyDown(event);
  assert.equal(toggles, 0);
  assert.equal(prevented, 0);
  machine.handleGlobalKeyDown({ ...event, target: { tagName: 'BODY', closest: () => null } });
  assert.equal(toggles, 1);
  assert.equal(prevented, 1);
});

test('Controls More contains all voice-setting pairs and knobs without duplicating controls', () => {
  const { machine, context } = createTransport();
  const menu = { hidden: true, children: [], appendChild(child) { this.children.push(child); } };
  const values = { children: [], appendChild(child) { this.children.push(child); } };
  const panel = { appendChild(child) { this.child = child; } };
  context.document.getElementById = id => ({
    'voice-menu-controls': menu, 'voice-menu-values': values, 'controls-icon-panel': panel
  })[id];
  const names = ['kitSelect', 'voiceSelect', 'pitchInput', 'decayInput', 'toneInput', 'levelInput', 'panInput'];
  const pairs = names.map(name => ({ name }));
  names.forEach((name, index) => {
    machine.elements[name].closest = selector => {
      assert.equal(selector, '.pair');
      return pairs[index];
    };
  });
  const knobs = { name: 'knobs' };
  machine.elements.pitchKnob.closest = selector => {
    assert.equal(selector, '.controls-knobs');
    return knobs;
  };
  machine.setupControlsMenu();
  assert.deepEqual(values.children, pairs);
  assert.deepEqual(menu.children, [knobs]);
  assert.equal(panel.child, menu);
  assert.equal(menu.hidden, false);
});

test('Voice knobs follow selected-voice limits, synchronize fields and persist all five parameters', () => {
  const { machine, context, api, storage, handlers } = createTransport();
  const bindings = new Map();
  context.bindKnobControl = (knob, callbacks) => bindings.set(knob, callbacks);
  machine.updatePanel = () => {};
  const controls = [
    ['pitch', 'frequency', 1], ['decay', 'decay', 0.001],
    ['tone', 'tone', 0.01], ['level', 'level', 0.01], ['pan', 'pan', 0.01]
  ];
  controls.forEach(([name]) => {
    Object.assign(machine.elements[`${name}Input`], { min: name === 'pan' ? '-100' : '0', max: '100', step: '1' });
  });
  machine.bindEvents();
  assert.equal(bindings.size, 5);
  const defaults = api.createDefaultState().voices;
  for (const voice of ['kick', 'snare', 'hat', 'perc']) {
    machine.state.selectedVoice = voice;
    machine.updateControls();
    const others = Object.entries(machine.state.voices).filter(([id]) => id !== voice);
    const before = JSON.stringify(others);
    for (const [name, property, scale] of controls) {
      const input = machine.elements[`${name}Input`];
      const knob = machine.elements[`${name}Knob`];
      const callbacks = bindings.get(knob);
      assert.equal(knob.role, 'slider');
      assert.equal(knob['aria-valuemin'], input.min);
      assert.equal(knob['aria-valuemax'], input.max);
      callbacks.home();
      assert.equal(machine.state.voices[voice][property], Number(input.min) * scale);
      assert.equal(knob.style['--knob-angle'], '-135deg');
      callbacks.nudge(1);
      assert.ok(Math.abs(machine.state.voices[voice][property] - (Number(input.min) + 1) * scale) < 1e-12);
      callbacks.drag(callbacks.get(), 540);
      assert.equal(machine.state.voices[voice][property], Number(input.max) * scale);
      assert.equal(knob.style['--knob-angle'], '135deg');
      callbacks.home();
      callbacks.end();
      assert.equal(machine.state.voices[voice][property], Number(input.max) * scale);
      callbacks.reset();
      assert.equal(machine.state.voices[voice][property], defaults[voice][property]);
      input.value = String(Number(input.min) + 2);
      handlers[`${name}Input:change`]();
      assert.equal(knob['aria-valuenow'], String(Number(input.value)));
      const saved = JSON.parse(storage.get('drum_machine.state'));
      assert.equal(saved.voices[voice][property], machine.state.voices[voice][property]);
    }
    assert.equal(JSON.stringify(others), before);
  }
});

test('Mode updates pattern control availability without changing the pattern or flickering on drum selection', () => {
  const { machine } = createMachine();
  const mutations = [];
  let iconHref = '/icons.svg#view_grid';
  const icon = {
    getAttribute: () => iconHref,
    setAttribute(name, value) {
      iconHref = value;
      mutations.push([name, value]);
    }
  };
  machine.elements = {
    grid: { classList: { toggle() {} }, setAttribute() {} },
    mode: {
      title: 'Grid mode. Switch to Kit.',
      dataset: {},
      querySelector: () => icon,
      classList: { toggle: (...args) => mutations.push(args) },
      setAttribute: (...args) => mutations.push(args)
    },
    voiceSelect: {},
    random: {},
    clear: {}
  };
  machine.updateVoiceFields = () => {};
  machine.isRecording = false;
  machine.isCountingIn = false;
  machine.renderGridHits = () => {};
  machine.updatePanel = () => {};
  const pattern = JSON.stringify(machine.state.pattern);
  for (const mode of ['grid', 'kit', 'pad', 'grid']) {
    machine.state.mode = mode;
    machine.updateGrid();
    assert.equal(machine.elements.random.disabled, mode !== 'grid');
    assert.equal(machine.elements.clear.disabled, mode !== 'grid');
    assert.equal(iconHref, {pad: '/icons.svg#drum_machine', grid: '/icons.svg#view_grid', kit: '/icons.svg#snare'}[mode]);
    assert.equal(machine.elements.mode.title, {pad: 'Pad mode. Switch to Grid.', grid: 'Grid mode. Switch to Kit.', kit: 'Kit mode. Switch to Pad.'}[mode]);
    const count = mutations.length;
    for (const voice of ['kick', 'snare', 'hat', 'perc']) machine.selectVoice(voice);
    assert.equal(mutations.length, count);
    assert.equal(JSON.stringify(machine.state.pattern), pattern);
  }
});

function createEditor() {
  const result = createTransport();
  const { machine } = result;
  const edits = [];
  machine.state.mode = 'grid';
  machine.history = { record: (label, before, after) => edits.push({ label, before, after }) };
  machine.gridSource = 'pattern';
  machine.updatePanel = () => {};
  return { ...result, edits };
}

test('Add to Playlist stores an independent cycle with exact swung and free-hit timing', () => {
  const { machine, api, storage, handlers } = createEditor();
  machine.showPanelSuccess = () => {};
  machine.bindEvents();
  machine.state.bpm = 137;
  machine.state.swing = 35;
  machine.state.length = 8;
  machine.state.pattern.kick.fill(0);
  machine.state.pattern.snare.fill(0);
  machine.state.pattern.hat.fill(0);
  machine.state.pattern.perc.fill(0);
  machine.state.pattern.kick[1] = 2;
  machine.state.pattern.snare[3] = 1;
  machine.state.pattern.kick[9] = 1;
  machine.state.freeHits = [{ id: 'free', voice: 'hat', step: 2.4, velocity: 1 }];
  machine.state.mutes.snare = true;
  const before = machine.patternSnapshot();
  machine.isPlaying = true;
  handlers['addToPlaylist:click']();
  const added = machine.recordings[0];
  assert.equal(added.durationMs, api.timeAtStep(8, 137, 35) * 1000);
  assert.equal(added.events.length, 2);
  assert.equal(added.events[0].timestampMs, api.timeAtStep(1, 137, 35) * 1000);
  assert.equal(added.events[0].velocity, 2);
  assert.equal(added.events[1].timestampMs, api.timeAtStep(2.4, 137, 35) * 1000);
  assert.equal(added.bpm, 137);
  assert.equal(added.swing, 35);
  assert.equal(added.fixedDuration, true);
  assert.equal(machine.gridSource, 'pattern');
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.patternSnapshot(), before);
  const saved = machine.loadRecordingPlaylist().recordings;
  assert.ok(saved.some(recording => recording.id === added.id));
  const frequency = added.events[0].settings.frequency;
  machine.state.voices.kick.frequency++;
  assert.equal(added.events[0].settings.frequency, frequency);
  machine.addPatternToPlaylist();
  assert.equal(machine.recordings.length, 2);
  assert.notEqual(machine.recordings[0].id, machine.recordings[1].id);
  assert.notEqual(machine.recordings[0].name, machine.recordings[1].name);
});

test('Add to Playlist preserves silent cycles, copies the displayed recording and guards capture', () => {
  const { machine, api } = createEditor();
  machine.showPanelSuccess = () => {};
  machine.state.mutes = { kick: true, snare: true, hat: true, perc: true };
  const silent = machine.addPatternToPlaylist();
  assert.equal(silent.events.length, 0);
  assert.equal(silent.durationMs, 2000);
  machine.gridSource = 'recording';
  machine.state.mutes.kick = false;
  silent.durationMs = 1234;
  silent.events = [{
    voice: 'kick', velocity: 2, timestampMs: 17.125, durationMs: 300,
    settings: { ...machine.state.voices.kick }
  }];
  const before = machine.patternSnapshot();
  const copy = machine.addPatternToPlaylist();
  assert.equal(copy.durationMs, 1234);
  assert.equal(copy.events[0].timestampMs, 17.125);
  assert.notEqual(copy.events[0], silent.events[0]);
  assert.equal(machine.patternSnapshot(), before);
  machine.isRecording = true;
  assert.equal(machine.addPatternToPlaylist(), undefined);
  machine.updateRecordingControls();
  assert.equal(machine.elements.addToPlaylist.disabled, true);
  machine.isRecording = false;
  machine.isCountingIn = true;
  assert.equal(machine.addPatternToPlaylist(), undefined);
  machine.isCountingIn = false;
  machine.updateRecordingControls();
  assert.equal(machine.elements.addToPlaylist.disabled, false);
  assert.equal(machine.recordings.length, 2);
  assert.ok(api.normalizeRecording(copy));
});

test('Timing controls update live but record only the complete pointer or keyboard adjustment', () => {
  for (const recorded of [false, true]) {
    const { machine, context, handlers, edits, api } = createEditor();
    if (recorded) {
      machine.recordings = [api.normalizeRecording({
        id: 'control-edit', durationMs: 2000, bpm: 120, swing: 0,
        events: [{ voice: 'kick', timestampMs: 500, velocity: 1 }]
      })];
      machine.selectedRecordingIndex = 0;
      machine.gridSource = 'recording';
    }
    const documentHandlers = {};
    context.document.addEventListener = (name, callback, capture) => {
      if (!capture) documentHandlers[name] = callback;
    };
    machine.bindEvents();
    for (const [control, property, values] of [
      ['bpmSlider', 'bpm', [130, 140, 150]],
      ['swingSlider', 'swing', [10, 20, 30]],
      ['bpmInput', 'bpm', [160, 170, 180]],
      ['swingInput', 'swing', [35, 40, 45]]
    ]) {
      const before = machine.patternSnapshot();
      const count = edits.length;
      const field = control.endsWith('Input');
      handlers[`${control}:${field ? 'keydown' : 'pointerdown'}`](
        field ? { key: 'ArrowUp' } : { button: 0, isPrimary: true });
      for (const value of values) {
        machine.elements[control].value = String(value);
        handlers[`${control}:${field ? 'change' : 'input'}`]();
        assert.equal(machine.getSourceSettings()[property], value);
        assert.equal(edits.length, count);
      }
      if (field) handlers[`${control}:keyup`]({ key: 'ArrowUp' });
      else documentHandlers.pointerup();
      assert.equal(edits.length, count + 1);
      assert.equal(edits.at(-1).before, before);
      assert.equal(edits.at(-1).after, machine.patternSnapshot());
      documentHandlers.pointerup();
      assert.equal(edits.length, count + 1);
    }
  }
});

test('Voice knob gestures and range-button holds commit once and clean up on interrupted release', () => {
  const { machine, context, handlers, edits } = createEditor();
  for (const name of ['pitch', 'decay', 'tone', 'level', 'pan']) {
    Object.assign(machine.elements[`${name}Input`], { min: name === 'pan' ? '-100' : '0', max: '100', step: '1' });
  }
  const bindings = new Map();
  context.bindKnobControl = (knob, callbacks) => bindings.set(knob, callbacks);
  const buttons = new Map();
  context.document.getElementById = id => {
    if (!buttons.has(id)) buttons.set(id, {
      addEventListener(name, callback) { handlers[`${id}:${name}`] = callback; }
    });
    return buttons.get(id);
  };
  machine.bindEvents();
  for (const [name, finish] of [
    ['pitch', 'lostpointercapture'], ['decay', 'pointercancel'],
    ['tone', 'blur'], ['level', 'lostpointercapture'], ['pan', 'blur']
  ]) {
    const before = machine.patternSnapshot();
    const count = edits.length;
    const callbacks = bindings.get(machine.elements[`${name}Knob`]);
    handlers[`${name}Knob:pointerdown`]({ button: 0, isPrimary: true });
    callbacks.home();
    callbacks.nudge(1);
    assert.equal(edits.length, count);
    handlers[`${name}Knob:${finish}`]();
    assert.equal(edits.length, count + 1);
    assert.equal(edits.at(-1).before, before);
    assert.equal(edits.at(-1).after, machine.patternSnapshot());
  }
  handlers['tempo-increase-button:pointerdown']({ button: 0 });
  const count = edits.length;
  for (const bpm of [130, 140, 150]) machine.setBpm(bpm);
  assert.equal(edits.length, count);
  handlers['tempo-increase-button:lostpointercapture']();
  assert.equal(edits.length, count + 1);
  assert.equal(JSON.parse(edits.at(-1).before).bpm, 120);
  assert.equal(JSON.parse(edits.at(-1).after).bpm, 150);
});

test('Unchanged gestures leave history intact and typed fields commit normally', () => {
  const { machine, handlers, edits } = createEditor();
  machine.bindEvents();
  handlers['bpmSlider:pointerdown']({ button: 0 });
  machine.setBpm(150);
  machine.setBpm(120);
  handlers['bpmSlider:blur']();
  assert.equal(edits.length, 0);
  handlers['bpmSlider:pointerdown']({ button: 0 });
  handlers['bpmSlider:blur']();
  assert.equal(edits.length, 0);
  machine.elements.bpmInput.value = '145';
  handlers['bpmInput:change']();
  assert.equal(edits.length, 1);
  machine.history.undo = () => assert.equal(edits.length, 2);
  handlers['bpmSlider:keydown']({ key: 'ArrowRight' });
  machine.setBpm(160);
  machine.undo();
  assert.equal(edits.length, 2);
  assert.equal(machine.controlEdit, null);
});

test('Playable pads, sound buttons and step cells opt out of Button Text mode', () => {
  const { machine, context } = createEditor();
  const makeElement = () => ({
    dataset: {}, classList: { toggle() {}, add() {} }, children: [],
    appendChild(child) { this.children.push(child); },
    setAttribute() {}
  });
  context.document.createElement = makeElement;
  machine.elements.grid = {
    ...makeElement(),
    querySelectorAll: () => [],
    style: { setProperty() {} }
  };
  machine.buildGrid();
  for (const bank of machine.elements.grid.children) {
    for (const [type, count] of [['voice-trigger', 4], ['voice-mute', 4], ['step-button', 32]]) {
      const cells = bank.children.filter(cell => cell.className?.split(' ').includes(type));
      assert.equal(cells.length, count);
      cells.forEach(cell => assert.match(cell.className, /\bicon-only\b/));
    }
    assert.match(bank.children.find(cell => cell.className?.startsWith('voice-mute')).innerHTML, /class="icons"/);
  }
});

test('Hit edits retain existing banks, cells and hit elements instead of rebuilding Grid', () => {
  const { machine, context } = createEditor();
  const banks = [{}, {}];
  const buttons = [];
  let resets = 0;
  const grid = {
    querySelectorAll: selector => selector === '.sequence-bank' ? banks : buttons,
    style: { setProperty() {} },
    set textContent(value) { resets++; }
  };
  machine.elements.grid = grid;
  machine.gridSignature = '2:kick:snare:hat:perc'; // Already rendered.
  machine.buildGrid();
  assert.equal(resets, 0);
  context.document.createElement = () => ({
    dataset: {}, classList: { toggle() {} }, children: [],
    appendChild(child) { this.children.push(child); },
    setAttribute() {},
    remove() { buttons.splice(buttons.indexOf(this), 1); }
  });
  machine.positionGridHit = button => {
    if (!buttons.includes(button)) buttons.push(button);
  };
  machine.renderGridHits = context.api.DrumMachine.prototype.renderGridHits;
  machine.renderGridHits();
  const kick = buttons.find(button => button.dataset.hit === 'step:kick:0');
  assert.ok(kick);
  const mark = kick.children[0];
  machine.state.pattern.kick[0] = 1;
  machine.state.pattern.perc[7] = 2;
  machine.renderGridHits();
  assert.equal(buttons.find(button => button.dataset.hit === 'step:kick:0'), kick);
  assert.equal(kick.children[0], mark);
  assert.equal(kick.className, 'grid-hit square');
  machine.state.pattern.kick[0] = 0;
  machine.renderGridHits();
  assert.equal(buttons.includes(kick), false);
  assert.ok(buttons.some(button => button.dataset.hit === 'step:perc:7'));
  machine.state.mode = 'pad';
  machine.renderGridHits();
  assert.equal(buttons.length, 0);
  banks.push({});
  context.document.createElement = () => ({
    dataset: {}, classList: { toggle() {} }, setAttribute() {}, appendChild() {}
  });
  grid.appendChild = () => {};
  machine.buildGrid();
  assert.equal(resets, 1, 'Bank count changes still rebuild the grid structure');
});

test('Grid fills with captured hits at audio time rather than waiting for recording completion', async () => {
  const { machine, advance, api } = createSequencer({ countIn: 0, bpm: 120, swing: 25, length: 16 });
  const original = JSON.stringify(machine.state.pattern);
  const frames = [];
  machine.renderGridHits = () => frames.push(JSON.stringify(machine.getGridHits()));
  await machine.startRecording();
  assert.equal(machine.getGridHits().length, 0);
  machine.queueRecordingEvent('snare', 2, 0.375, 100, machine.state.voices.snare);
  advance(0.374);
  assert.equal(machine.getGridHits().length, 0);
  advance(0.376);
  assert.equal(machine.isRecording, true);
  assert.equal(machine.recordings.length, 0);
  assert.equal(machine.getGridHits().length, 1);
  assert.equal(machine.getGridHits()[0].voice, 'snare');
  assert.equal(machine.getGridHits()[0].velocity, 2);
  assert.ok(Math.abs(machine.getGridHits()[0].step - api.stepAtTime(0.375, 120, 25)) < 1e-9);
  assert.ok(frames.some(frame => JSON.parse(frame).length === 1));
  assert.equal(JSON.stringify(machine.state.pattern), original);
  const steps = JSON.stringify(machine.getGridHits().map(hit => hit.step));
  machine.finishRecording();
  assert.equal(JSON.stringify(machine.getGridHits().map(hit => hit.step)), steps);
});

test('Recording playhead starts at step one after Count-in and follows captured timing across loops', async () => {
  for (const countIn of [0, 1]) {
    const { machine, advance, api } = createSequencer({ countIn, bpm: 120, swing: 50, length: 4, loop: true });
    await machine.startRecording();
    if (countIn) advance(2.06);
    const start = machine.recordingStartTime;
    assert.equal(machine.currentStep, 0);
    machine.queueRecordingEvent('snare', 1, start + 0.21, 100, machine.state.voices.snare);
    advance(start + 0.23);
    assert.equal(machine.currentStep, 1);
    assert.equal(Math.floor(machine.getGridHits()[0].step), machine.currentStep);
    assert.ok(Math.abs(machine.getGridHits()[0].step - api.stepAtTime(0.21, 120, 50)) < 1e-8);
    advance(start + 0.52);
    assert.equal(machine.currentStep, 0);
    advance(start + 0.73);
    assert.equal(machine.currentStep, 1);
    assert.equal(machine.getGridHits().length, 0);
    machine.stopAll(true);
    assert.equal(machine.currentStep, -1);
  }
});

test('Live recording replaces the displayed take without mutating it and sweeps overwritten hits immediately', async () => {
  const result = createSequencer({ countIn: 0, loop: true });
  const { machine, advance } = result;
  const take = selectEditableTake(result, { durationMs: 500, bpm: 120, swing: 0 });
  const original = JSON.stringify(take);
  const frames = [];
  machine.renderGridHits = () => frames.push(machine.getGridHits().length);
  await machine.startRecording();
  assert.equal(machine.getGridHits().length, 0);
  machine.queueRecordingEvent('kick', 1, 0.1, 100, machine.getSourceVoices().kick);
  advance(0.11);
  assert.equal(machine.getGridHits().length, 1);
  advance(0.59);
  assert.equal(machine.getGridHits().length, 1);
  advance(0.63);
  assert.equal(machine.isRecording, true);
  assert.equal(machine.getGridHits().length, 0);
  assert.equal(frames.at(-1), 0);
  assert.equal(JSON.stringify(take), original);
  machine.queueRecordingEvent('hat', 2, 0.65, 50, machine.getSourceVoices().hat);
  advance(0.66);
  assert.equal(machine.getGridHits()[0].voice, 'hat');
  assert.ok(Math.abs(machine.getGridHits()[0].step - 1.2) < 1e-9);
  machine.finishRecording();
  assert.equal(machine.getGridHits()[0].voice, 'hat');
  assert.equal(JSON.stringify(take), original);
});

function selectEditableTake(result, options = {}) {
  const { machine, api } = result;
  const recording = api.normalizeRecording({
    id: 'editable', name: 'Editable take', fixedDuration: true,
    durationMs: 2000, bpm: 120, swing: 0,
    events: [0, 375, 750, 1500].map((timestampMs, index) => ({
      voice: index % 2 ? 'snare' : 'kick', timestampMs, velocity: 1,
      settings: { ...machine.state.voices[index % 2 ? 'snare' : 'kick'], frequency: 70 + index }
    })),
    ...options
  });
  machine.recordings = [recording];
  machine.selectedRecordingIndex = 0;
  machine.gridSource = 'recording';
  machine.updateControls();
  machine.saveRecordingPlaylist();
  return recording;
}

test('Half and Double BPM follow the displayed rhythm, timing limits and capture guards', () => {
  for (const recorded of [false, true]) {
    const result = createEditor();
    const { machine, handlers, edits } = result;
    const recording = recorded ? selectEditableTake(result) : null;
    machine.bindEvents();
    const original = machine.patternSnapshot();
    handlers['half:click']();
    assert.equal(machine.getSourceSettings().bpm, 60);
    assert.equal(machine.elements.bpmInput.value, '60');
    assert.equal(machine.elements.bpmSlider.value, '60');
    assert.equal(edits.length, 1);
    assert.equal(edits[0].before, original);
    if (recording) {
      assert.equal(recording.durationMs, 4000);
      assert.equal(recording.events[1].timestampMs, 750);
      assert.equal(machine.state.bpm, 120);
    }
    handlers['double:click']();
    assert.equal(machine.getSourceSettings().bpm, 120);
    assert.equal(edits.length, 2);
    if (recording) assert.equal(recording.durationMs, 2000);
    machine.setBpm(31);
    handlers['half:click']();
    assert.equal(machine.getSourceSettings().bpm, 30);
    const atMinimum = edits.length;
    handlers['half:click']();
    assert.equal(edits.length, atMinimum);
    machine.setBpm(121);
    handlers['half:click']();
    assert.equal(machine.getSourceSettings().bpm, 61);
    machine.setBpm(200);
    handlers['double:click']();
    assert.equal(machine.getSourceSettings().bpm, 320);
    const atMaximum = edits.length;
    handlers['double:click']();
    assert.equal(edits.length, atMaximum);
    for (const flag of ['isCountingIn', 'isRecording']) {
      machine[flag] = true;
      machine.updateRecordingControls();
      assert.equal(machine.elements.half.disabled, true);
      assert.equal(machine.elements.double.disabled, true);
      handlers['half:click']();
      handlers['double:click']();
      assert.equal(machine.getSourceSettings().bpm, 320);
      assert.equal(edits.length, atMaximum);
      machine[flag] = false;
    }
    machine.updateRecordingControls();
    assert.equal(machine.elements.half.disabled, false);
    assert.equal(machine.elements.double.disabled, false);
  }
});

test('Length edits every recorded window and restores hidden hits through persistence and history', () => {
  for (const length of [4, 8, 12, 16]) {
    const result = createEditor();
    const { machine, api, edits } = result;
    const recording = selectEditableTake(result);
    const pattern = JSON.stringify(machine.state);
    const before = machine.patternSnapshot();
    const timestamps = recording.events.map(event => event.timestampMs);
    machine.setLength(length);
    assert.equal(recording.durationMs, length * 125);
    assert.equal(machine.getGridLength(), length);
    assert.equal(machine.elements.lengthSelect.value, String(length));
    assert.equal(recording.events.length, timestamps.filter(time => time < length * 125).length);
    assert.equal(recording.events.length + recording.hiddenEvents.length, timestamps.length);
    assert.equal(machine.gridSource, 'recording');
    assert.equal(JSON.stringify(machine.state), pattern);
    const saved = machine.loadRecordingPlaylist().recordings[0];
    assert.equal(saved.durationMs, length * 125);
    assert.equal(saved.events.length + saved.hiddenEvents.length, timestamps.length);
    machine.recordings[0] = saved;
    machine.setLength(16);
    assert.deepEqual(Array.from(saved.events, event => event.timestampMs), Array.from(timestamps));
    machine.restoreGridSnapshot(before);
    assert.equal(machine.getGridRecording().durationMs, 2000);
    if (length !== 16) {
      machine.restoreGridSnapshot(edits[0].after);
      assert.equal(machine.getGridRecording().durationMs, length * 125);
    }
    assert.equal(api.normalizeRecording(machine.getGridRecording()).durationMs, length * 125);
  }
});

test('Recorded Length changes restart only the active transport and honor the new loop boundary', async () => {
  for (const loop of [false, true]) {
    const result = createSequencer({ loop, metronome: true });
    const { machine, sounds, advance, timers } = result;
    selectEditableTake(result);
    await machine.togglePlayback();
    advance(0.1);
    const oldPlayback = machine.recordingPlayback;
    await machine.setLength(4);
    const playback = machine.recordingPlayback;
    assert.notEqual(playback, oldPlayback);
    assert.equal(playback.duration, 0.5);
    assert.equal(playback.startTime, 0.13);
    assert.equal(machine.isPlaying, false);
    advance(0.64);
    assert.equal(machine.isRecordingPlayback, loop);
    assert.ok(sounds.filter(sound => sound.when >= 0.13).every(sound =>
      sound.when < 0.63 || loop));
    if (loop) {
      const source = machine.patternSnapshot();
      await machine.setLength(8);
      assert.equal(machine.recordingPlayback.duration, 1);
      await machine.restoreGridSnapshot(source);
      assert.equal(machine.recordingPlayback.duration, 0.5);
    }
    machine.stopAll(true);
    const count = sounds.length;
    advance(5);
    assert.equal(sounds.length, count);
    assert.ok(timers.size < 3);
  }
});

test('Rapid timing changes retain playback intent while Stop cancels pending audio resumes', async () => {
  for (const stop of [false, true]) {
    const result = createSequencer();
    const { machine, sounds } = result;
    selectEditableTake(result);
    await machine.togglePlayback();
    const pending = [];
    machine.ensureAudioReady = () => new Promise(resolve => pending.push(resolve));
    const lengthChange = machine.setLength(8);
    const tempoChange = machine.setBpm(60);
    assert.equal(pending.length, 2);
    if (stop) machine.stopAll(true);
    const count = sounds.length;
    pending.forEach(resolve => resolve());
    await Promise.all([lengthChange, tempoChange]);
    assert.equal(machine.isRecordingPlayback, !stop);
    if (!stop) assert.equal(machine.recordingPlayback.duration, 2);
    else assert.equal(sounds.length, count);
    machine.stopAll(true);
  }
});

test('Selecting the existing Playlist row cancels an asynchronously starting working pattern', async () => {
  const result = createSequencer();
  const { machine } = result;
  selectEditableTake(result);
  machine.gridSource = 'pattern';
  let resume;
  machine.ensureAudioReady = () => new Promise(resolve => { resume = resolve; });
  const pending = machine.togglePlayback();
  machine.selectRecording(0);
  resume();
  await pending;
  assert.equal(machine.gridSource, 'recording');
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.isRecordingPlayback, false);
});

test('BPM and Swing retime fractional and hidden hits by musical position without changing the pattern', () => {
  const result = createEditor();
  const { machine, api } = result;
  const recording = selectEditableTake(result, {
    swing: 25,
    events: [0.35, 3.75, 7.25, 13.125].map(step => ({
      voice: 'hat', velocity: 1, timestampMs: api.timeAtStep(step, 120, 25) * 1000,
      settings: machine.state.voices.hat
    }))
  });
  const original = JSON.stringify(machine.state);
  machine.setLength(4);
  machine.setBpm(60);
  machine.setSwing(50);
  assert.equal(recording.durationMs, 1000);
  const hits = [...recording.events, ...recording.hiddenEvents];
  [0.35, 3.75, 7.25, 13.125].forEach((step, index) => {
    assert.ok(Math.abs(hits[index].timestampMs - api.timeAtStep(step, 60, 50) * 1000) < 1e-8);
  });
  machine.setLength(16);
  assert.equal(recording.durationMs, 4000);
  assert.equal(recording.events.length, 4);
  assert.equal(machine.elements.bpmInput.value, '60');
  assert.equal(machine.elements.swingInput.value, '50');
  assert.equal(JSON.stringify(machine.state), original);
});

test('Recording controls reflect legacy timing and sounds without a separate Source control', () => {
  const result = createEditor();
  const { machine, handlers } = result;
  const recording = selectEditableTake(result, { durationMs: 3550, bpm: 93, swing: 37 });
  const customOption = {};
  machine.elements.lengthSelect.querySelector = () => customOption;
  machine.bindEvents();
  machine.updateControls();
  assert.equal(machine.elements.lengthSelect.value, 'custom');
  assert.match(customOption.textContent, /recorded/);
  assert.equal(customOption.hidden, false);
  assert.equal(machine.elements.bpmInput.value, '93');
  assert.equal(machine.elements.swingInput.value, '37');
  machine.state.selectedVoice = 'kick';
  machine.updateVoiceFields();
  assert.equal(machine.elements.pitchInput.value, recording.voices.kick.frequency.toFixed(3));
  assert.equal(handlers['gridSource:click'], undefined);
  assert.equal(machine.elements.bpmInput.value, '93');
  assert.equal(machine.loadRecordingPlaylist().gridSource, 'recording');
  assert.equal(recording.durationMs, 3550);
});

test('Recorded voice edits affect only the chosen property, reach hidden hits and persist without altering other sources', () => {
  const result = createEditor();
  const { machine, edits } = result;
  const recording = selectEditableTake(result);
  const state = JSON.stringify(machine.state);
  const original = machine.patternSnapshot();
  machine.setLength(4);
  machine.state.selectedVoice = 'kick';
  const events = [...recording.events, ...recording.hiddenEvents];
  const originals = events.map(event => ({ ...event.settings }));
  for (const [property, value] of [['frequency', 80], ['decay', 0.2], ['tone', 0.3], ['level', 0.4], ['pan', -0.5]]) {
    machine.setVoiceParameter(property, value);
    assert.equal(recording.voices.kick[property], value);
    events.forEach((event, index) => {
      if (event.voice === 'kick') assert.equal(event.settings[property], value);
      else assert.equal(event.settings[property], originals[index][property]);
    });
  }
  assert.equal(recording.kitName, 'custom');
  assert.equal(JSON.stringify(machine.state), state);
  assert.equal(machine.loadRecordingPlaylist().recordings[0].hiddenEvents[0].settings.pan, -0.5);
  machine.restoreGridSnapshot(original);
  assert.equal(machine.recordings[0].events[0].settings.frequency, 70);
  machine.restoreGridSnapshot(edits.at(-1).after);
  assert.equal(machine.recordings[0].voices.kick.pan, -0.5);
});

test('Rhythm presets load grooves and tempos without changing the kit or step count', () => {
  const { machine, edits } = createEditor();
  const tempos = { basic: 120, four_floor: 128, breakbeat: 96, electro: 112, hip_hop: 95, lofi: 75, punk: 192, house: 124, pop: 108, rock: 116, dream_pop: 120 };
  machine.setLength(8);
  const voices = JSON.stringify(machine.state.voices);
  const grooves = new Set();
  for (const [name, bpm] of Object.entries(tempos)) {
    machine.setBpm(90);
    machine.loadPatternPreset(name);
    assert.equal(machine.state.bpm, bpm, name);
    assert.equal(machine.state.patternName, name);
    assert.equal(machine.getGridLength(), 8);
    assert.equal(JSON.stringify(machine.state.voices), voices);
    grooves.add(JSON.stringify(machine.state.pattern));
    const edit = edits.at(-1);
    machine.restoreGridSnapshot(edit.before);
    assert.equal(machine.state.bpm, 90);
    machine.restoreGridSnapshot(edit.after);
    assert.equal(machine.state.bpm, bpm);
  }
  assert.equal(grooves.size, Object.keys(tempos).length);
  machine.loadPatternPreset('empty');
  assert.equal(machine.state.bpm, tempos.dream_pop);
  assert.equal(machine.getPatternHits().length, 0);
});

test('Hip hop, Lofi and Dream pop layer hi-hat over every hit without changing their kick and snare grooves', () => {
  const { machine } = createEditor();
  const hits = voice => Array.from(machine.getPatternHits().filter(hit => hit.voice === voice), hit => hit.step);
  for (const name of ['hip_hop', 'lofi']) {
    machine.loadPatternPreset(name);
    assert.deepEqual(hits('kick'), [0, 10]);
    assert.deepEqual(hits('snare'), [4, 12]);
    assert.deepEqual(hits('hat'), [0, 2, 4, 6, 8, 10, 12, 14]);
    assert.deepEqual(hits('perc'), name === 'lofi' ? [14] : []);
  }
  machine.loadPatternPreset('dream_pop');
  assert.deepEqual(hits('kick'), [0, 4, 12]);
  assert.deepEqual(hits('snare'), [8]);
  assert.deepEqual(hits('hat'), [0, 4, 8, 12]);
  assert.deepEqual(hits('perc'), []);
});

test('Pop kicks only on beats one and three while Rock adds a kick on the and of three', () => {
  const { machine } = createEditor();
  const hits = voice => Array.from(machine.getPatternHits().filter(hit => hit.voice === voice), hit => hit.step);
  machine.loadPatternPreset('pop');
  assert.deepEqual(hits('kick'), [0, 8]);
  machine.loadPatternPreset('rock');
  assert.deepEqual(hits('kick'), [0, 8, 10]);
  assert.deepEqual(hits('snare'), [4, 12]);
  assert.deepEqual(hits('hat'), [0, 2, 4, 6, 8, 10, 12, 14]);
});

test('A rhythm preset retimes the selected take without changing its length in steps', () => {
  const result = createEditor();
  const { machine, edits } = result;
  const recording = selectEditableTake(result, { durationMs: 4000 });
  const length = machine.getGridLength();
  const originalBpm = recording.bpm;
  machine.loadPatternPreset('house');
  assert.equal(recording.bpm, 124);
  assert.equal(machine.getGridLength(), length);
  assert.ok(Math.abs(recording.durationMs - 4000 * originalBpm / 124) < 1e-8);
  assert.ok(recording.events.some(event => Math.abs(event.timestampMs - 16 * 15000 / 124) < 1e-8));
  assert.ok(recording.events.every(event => event.timestampMs < recording.durationMs));
  machine.restoreGridSnapshot(edits.at(-1).before);
  assert.equal(machine.getGridRecording().bpm, originalBpm);
  assert.equal(machine.getGridRecording().durationMs, 4000);
});

test('Kit, preset and Random operate on the selected take without switching Source or changing its duration at the same BPM', () => {
  const result = createEditor();
  const { machine, api } = result;
  const recording = selectEditableTake(result, { durationMs: 4000 });
  const pattern = JSON.stringify(machine.state);
  machine.auditionVoice = () => {};
  machine.loadKitPreset('deep');
  const defaults = api.createDefaultState().voices;
  assert.notEqual(recording.voices.kick.frequency, defaults.kick.frequency);
  recording.events.forEach(event => {
    assert.equal(event.settings.frequency, recording.voices[event.voice].frequency);
  });
  machine.loadPatternPreset('basic');
  assert.equal(machine.gridSource, 'recording');
  assert.equal(recording.patternName, 'basic');
  assert.ok(recording.events.some(event => event.timestampMs >= 2000));
  assert.ok(recording.events.every(event => event.timestampMs < 4000));
  machine.randomizePattern();
  assert.equal(recording.patternName, 'custom');
  assert.equal(recording.durationMs, 4000);
  assert.equal(machine.gridSource, 'recording');
  assert.ok(recording.events.some(event => event.voice === 'kick' && event.timestampMs === 0 && event.velocity === 2));
  machine.clearPattern();
  assert.equal(recording.events.length, 0);
  assert.equal(recording.durationMs, 4000);
  assert.equal(JSON.stringify(machine.state), pattern);
});

test('Panel exports and applies the active recording, including hidden hits, without changing its identity', () => {
  const result = createEditor();
  const { machine } = result;
  const recording = selectEditableTake(result);
  machine.applyMasterGain = () => {};
  machine.showPanelSuccess = () => {};
  machine.setLength(4);
  const data = machine.getExportData();
  assert.equal(data.pattern, undefined);
  assert.equal(data.recording.id, recording.id);
  assert.equal(data.recording.hiddenEvents.length, 2);
  assert.equal(data.length, undefined);
  assert.equal(data.bpm, undefined);
  assert.equal(data.voices, undefined);
  assert.equal(data.recording.durationMs, 500);
  data.recording.id = 'external-id';
  data.recording.events[0].velocity = 2;
  data.volume = 37;
  data.loop = true;
  machine.elements.patternText.value = JSON.stringify(data);
  machine.applyPatternText();
  assert.equal(machine.getGridRecording().id, 'editable');
  assert.equal(machine.getGridRecording().events[0].velocity, 2);
  assert.equal(machine.getGridRecording().hiddenEvents.length, 2);
  assert.equal(machine.state.volume, 37);
  assert.equal(machine.state.loop, true);
  machine.setLength(16);
  assert.equal(machine.getGridRecording().events.length, 4);
});

test('Applying pattern JSON to a take retains Source and keeps the original working pattern unchanged', () => {
  const result = createEditor();
  const { machine } = result;
  const patternData = machine.getExportData();
  const originalPattern = JSON.stringify(machine.state.pattern);
  selectEditableTake(result);
  machine.applyMasterGain = () => {};
  machine.showPanelSuccess = () => {};
  patternData.length = 4;
  patternData.bpm = 60;
  machine.elements.patternText.value = JSON.stringify(patternData);
  machine.applyPatternText();
  assert.equal(machine.gridSource, 'recording');
  assert.equal(machine.getGridRecording().id, 'editable');
  assert.equal(machine.getGridRecording().durationMs, 1000);
  assert.equal(machine.getGridRecording().bpm, 60);
  assert.equal(JSON.stringify(machine.state.pattern), originalPattern);
  assert.ok(machine.getGridRecording().hiddenEvents.length > 0);
  machine.setLength(16);
  assert.equal(machine.getGridRecording().events.length,
    Object.values(machine.state.pattern).flat().filter(Boolean).length);
});

test('Recording controls and direct hit-replacement actions are protected throughout Count-in and capture', async () => {
  const result = createSequencer({ countIn: 1 });
  const { machine } = result;
  selectEditableTake(result);
  const original = machine.patternSnapshot();
  await machine.startRecording();
  for (const phase of ['count-in', 'recording']) {
    if (phase === 'recording') machine.beginRecording(machine.audioContext.currentTime);
    machine.setLength(4);
    machine.setBpm(60);
    machine.setSwing(50);
    machine.loadPatternPreset('basic');
    machine.randomizePattern();
    machine.clearPattern();
    assert.equal(machine.patternSnapshot(), original, phase);
    machine.updateRecordingControls();
    for (const name of ['lengthSelect', 'bpmInput', 'swingInput', 'patternSelect']) {
      assert.equal(machine.elements[name].disabled, true, `${phase}: ${name}`);
    }
  }
  machine.stopAll(true);
});

test('WAV, audition and recording playback share edited voices and the shortened recording window', async () => {
  const result = createSequencer();
  const { machine, context, sounds } = result;
  const recording = selectEditableTake(result);
  machine.setLength(4);
  machine.state.selectedVoice = 'kick';
  machine.setVoiceParameter('frequency', 88);
  machine.setVoiceParameter('pan', 0.5);
  machine.playVoice('kick', 1, 0);
  assert.equal(sounds.at(-1).frequency, 88);
  assert.equal(sounds.at(-1).pan, 0.5);
  await machine.togglePlayback();
  assert.equal(sounds.at(-1).frequency, recording.events[0].settings.frequency);
  machine.stopAll(true);
  const rendered = [];
  let frames;
  context.OfflineAudioContext = context.window.OfflineAudioContext = class {
    constructor(channels, length) { frames = length; this.destination = {}; }
    async startRendering() {
      return { numberOfChannels: 2, sampleRate: 44100, length: 1, getChannelData: () => new Float32Array(1) };
    }
  };
  context.window.playDrumSound = options => rendered.push(options);
  context.Blob = Blob;
  context.URL = { createObjectURL: () => 'blob:test', revokeObjectURL() {} };
  context.document.createElement = () => ({ click() {}, remove() {} });
  context.document.body = { appendChild() {} };
  machine.showPanelSuccess = () => {};
  await machine.savePatternAsWav();
  assert.equal(frames, 22050);
  assert.equal(rendered.length, 2);
  assert.equal(rendered[0].frequency, 88);
  assert.equal(rendered[0].pan, 0.5);
  assert.ok(rendered.every(event => event.when < 0.5));
});

test('A new take uses the active recording duration and tempo; completing it stops the old pattern transport', async () => {
  const result = createSequencer({ countIn: 0, loop: false });
  const { machine, advance } = result;
  selectEditableTake(result);
  machine.setLength(8);
  machine.setBpm(60);
  await machine.startRecording();
  assert.equal(machine.recordingDuration, 2);
  advance(2.001);
  assert.equal(machine.recordings.length, 2);
  assert.equal(machine.recordings[1].durationMs, 2000);
  assert.equal(machine.recordings[1].bpm, 60);
  machine.gridSource = 'pattern';
  await machine.togglePlayback();
  await machine.startRecording();
  advance(2.3);
  assert.equal(machine.isPlaying, false);
  assert.equal(machine.gridSource, 'recording');
});

test('Snap and off-step hits survive persistence and pattern exchange without quantization', () => {
  const { machine, storage, api, handlers } = createEditor();
  assert.equal(machine.state.snap, true);
  assert.deepEqual(Array.from(machine.state.freeHits), []);
  const hits = [{ voice: 'snare', step: 1.23456789, velocity: 2 }];
  machine.state.freeHits = hits;
  machine.bindEvents();
  handlers['snap:click']();
  assert.equal(machine.state.snap, false);
  assert.equal(JSON.stringify(machine.state.freeHits), JSON.stringify(hits));
  assert.equal(JSON.parse(storage.get('drum_machine.state')).snap, false);
  assert.equal(api.loadState().freeHits[0].step, hits[0].step);
  const imported = api.normalizeState(machine.getExportData(), false);
  assert.equal(imported.snap, false);
  assert.equal(imported.freeHits[0].step, hits[0].step);
  assert.equal(imported.freeHits[0].velocity, 2);
  const validated = api.normalizeState({ freeHits: [
    ...hits, null, { voice: 'missing', step: 1 }, { voice: 'kick', step: Infinity },
    { voice: 'kick', step: -1 }, { voice: 'kick', step: 16 }
  ] }, false);
  assert.equal(validated.freeHits.length, 1);
});

test('Fractional step and time conversion are inverse across swing, tempo and long recordings', () => {
  const { api } = createMachine();
  for (const bpm of [30, 120, 320]) {
    for (const swing of [0, 25, 50]) {
      for (const step of [0, 0.12345, 0.99999, 1, 1.5, 7.9999, 8, 15.99, 133.208, 1000.9]) {
        assert.ok(Math.abs(api.stepAtTime(api.timeAtStep(step, bpm, swing), bpm, swing) - step) < 1e-9);
      }
    }
  }
});

test('All pattern hits can move between voices and off steps, overlap, delete and undo', () => {
  const { machine, edits, storage } = createEditor();
  const before = machine.patternSnapshot();
  machine.editGridHit('step:kick:0', 'snare', 3.375, 2);
  assert.equal(machine.state.pattern.kick[0], 0);
  assert.equal(machine.state.freeHits[0].step, 3.375);
  assert.equal(machine.state.freeHits[0].voice, 'snare');
  assert.equal(machine.state.patternName, 'custom');
  assert.equal(JSON.parse(storage.get('drum_machine.state')).freeHits[0].step, 3.375);
  const moved = machine.patternSnapshot();
  machine.editGridHit(null, 'snare', 3.375, 1);
  assert.equal(machine.state.freeHits.length, 2);
  machine.editGridHit('free:0', 'snare', 3.375, 0);
  assert.equal(machine.state.freeHits.length, 1);
  machine.restoreGridSnapshot(moved);
  assert.equal(machine.state.freeHits[0].velocity, 2);
  machine.restoreGridSnapshot(before);
  assert.equal(machine.state.pattern.kick[0], 2);
  assert.equal(machine.state.freeHits.length, 0);
  machine.restoreGridSnapshot(edits[0].after);
  assert.equal(machine.state.freeHits[0].step, 3.375);
});

test('Recording edits preserve the exact window, per-hit settings and unsnapped timing through undo and reload', () => {
  const { machine, api, edits } = createEditor();
  const originalSettings = { ...machine.state.voices.kick, frequency: 77 };
  const recording = api.normalizeRecording({
    id: 'editor-take', name: 'Take', fixedDuration: true, durationMs: 2000, bpm: 120, swing: 25,
    events: [{ voice: 'kick', timestampMs: 123.456789, durationMs: 200, velocity: 1, settings: originalSettings }]
  });
  machine.recordings = [recording];
  machine.selectedRecordingIndex = 0;
  machine.gridSource = 'recording';
  assert.equal(machine.getGridLength(), 16);
  const original = machine.patternSnapshot();
  const hit = machine.getGridHits()[0];
  machine.editGridHit(hit.key, 'kick', 9.125, 2);
  assert.ok(Math.abs(recording.events[0].timestampMs - api.timeAtStep(9.125, 120, 25) * 1000) < 1e-9);
  assert.equal(recording.events[0].settings.frequency, 77);
  assert.equal(recording.durationMs, 2000);
  machine.restoreGridSnapshot(original);
  assert.equal(machine.getGridHits()[0].step, hit.step);
  assert.equal(machine.recordings[0].events[0].timestampMs, 123.456789);
  machine.restoreGridSnapshot(edits[0].after);
  machine.editGridHit('recording:0', 'perc', 9.125, 1);
  assert.equal(machine.recordings[0].events[0].settings.frequency, machine.state.voices.perc.frequency);
  const reloaded = machine.loadRecordingPlaylist().recordings[0];
  assert.equal(reloaded.durationMs, 2000);
  assert.equal(reloaded.events[0].timestampMs, machine.recordings[0].events[0].timestampMs);
  machine.editGridHit('recording:0', 'perc', 9.125, 0);
  assert.equal(api.normalizeRecording(machine.recordings[0]).events.length, 0);
  assert.equal(machine.recordings[0].durationMs, 2000);
});

test('Selected recordings show every bank without changing the stored working pattern', () => {
  const { machine, handlers } = createEditor();
  machine.recordings = [{ id: 'long', durationMs: 16651, bpm: 120, swing: 0, events: [
    { voice: 'hat', velocity: 1, timestampMs: 16501 }
  ] }];
  machine.selectedRecordingIndex = 0;
  machine.bindEvents();
  const pattern = JSON.stringify(machine.state.pattern);
  machine.selectRecording(0);
  assert.equal(machine.gridSource, 'recording');
  assert.equal(machine.getGridLength(), 134);
  assert.equal(machine.getGridHits()[0].step, 132.008);
  machine.state.snap = false;
  assert.ok(machine.constrainHitStep(200) < 133.208);
  assert.equal(JSON.stringify(machine.state.pattern), pattern);
  assert.equal(handlers['gridSource:click'], undefined);
  const styles = fs.readFileSync(path.join(__dirname, '..', 'css', 'drum_machine.css'), 'utf8');
  assert.match(styles, /\.pad-mode \.sequence-bank:not\(\[data-bank="0"\]\)/);
});

test('Pointer hit editing previews without mutation, cancels cleanly, and commits free timing across voices', () => {
  const { machine, edits } = createEditor();
  machine.editGridHit('step:kick:0', 'snare', 3.375, 1);
  edits.length = 0;
  machine.state.snap = false;
  let previews = 0;
  machine.positionGridHit = () => previews++;
  machine.renderGridHits = () => {};
  machine.getGridPoint = x => ({ voice: x > 4 ? 'perc' : 'snare', step: x > 4 ? 5.25 : 3.375 });
  const button = { dataset: { hit: 'free:0' } };
  const event = {
    button: 0, pointerId: 7, clientX: 0, clientY: 0, preventDefault() {},
    target: { closest: selector => selector === '.grid-hit' ? button : null }
  };
  const before = machine.patternSnapshot();
  machine.handleGridPointerDown(event);
  machine.handlePaintMove({ ...event, pointerId: 8, clientX: 10 });
  assert.equal(previews, 0);
  machine.handlePaintMove({ ...event, clientX: 10 });
  assert.equal(previews, 1);
  assert.equal(machine.patternSnapshot(), before);
  machine.endPaintGesture({ pointerId: 7, type: 'pointercancel' });
  assert.equal(machine.patternSnapshot(), before);
  assert.equal(edits.length, 0);
  machine.handleGridPointerDown(event);
  machine.handlePaintMove({ ...event, clientX: 10 });
  machine.endPaintGesture({ pointerId: 7, type: 'pointerup' });
  assert.equal(machine.state.freeHits[0].voice, 'perc');
  assert.equal(machine.state.freeHits[0].step, 5.25);
  assert.equal(edits.length, 1);
});

test('Hit keyboard editing restores focus after changing keys and blocks edits while recording', () => {
  const { machine } = createEditor();
  machine.editGridHit('step:kick:0', 'snare', 1.2, 1);
  let focused;
  machine.elements.grid.querySelector = selector => ({ focus() { focused = selector; } });
  machine.handleGridKeyDown({
    key: 'ArrowRight', preventDefault() {},
    target: { closest: selector => selector === '.grid-hit' ? { dataset: { hit: 'free:0' } } : null }
  });
  assert.equal(machine.state.pattern.snare[2], 1);
  assert.equal(machine.state.freeHits.length, 0);
  assert.equal(focused, '.grid-hit[data-hit="step:snare:2"]');
  const before = machine.patternSnapshot();
  machine.isRecording = true;
  machine.editGridHit('step:snare:2', 'kick', 4.5, 1);
  assert.equal(machine.patternSnapshot(), before);
});

test('Every part of a bank, including its last off-step interval, can be hit and keeps notes inside the bank', () => {
  const { machine } = createEditor();
  const bounds = { left: 100, right: 140, top: 20, bottom: 56, width: 40, height: 36 };
  const first = {
    getBoundingClientRect: () => bounds,
    nextElementSibling: { getBoundingClientRect: () => ({ left: 144 }) }
  };
  const bank = {
    dataset: { bank: '1' },
    getBoundingClientRect: () => ({ left: 0, right: 452, top: 0, bottom: 200, width: 452 }),
    querySelector: () => first,
    appendChild() {}
  };
  machine.elements.grid.querySelectorAll = () => [bank];
  machine.elements.grid.querySelector = () => bank;
  assert.equal(machine.getGridPoint(100, 30).step, 8);
  assert.ok(Math.abs(machine.getGridPoint(447.6, 30).step - 15.9) < 1e-9);
  const button = { style: {} };
  for (const velocity of [1, 2]) {
    machine.positionGridHit(button, { voice: 'kick', step: 10, velocity });
    assert.equal(button.style.left, '188px');
    assert.equal(button.style.top, '20px');
    assert.equal(button.style.width, '40px');
    assert.equal(button.style.height, '36px');
  }
  machine.positionGridHit(button, { voice: 'kick', step: 10.25, velocity: 1 });
  assert.equal(button.style.left, '199px');
  machine.positionGridHit(button, { voice: 'kick', step: 15.99, velocity: 1 });
  assert.ok(Number.parseFloat(button.style.left) + Number.parseFloat(button.style.width) <= 452);
  machine.state.snap = true;
  assert.equal(machine.constrainHitStep(15.99), 15);
  machine.state.snap = false;
  assert.equal(machine.constrainHitStep(15.99), 15.99);
});

test('Recording keyboard movement retains focus after fractional time conversion', () => {
  const { machine, api } = createEditor();
  machine.recordings = [api.normalizeRecording({
    id: 'keyboard-take', fixedDuration: true, durationMs: 2000, bpm: 320, swing: 50,
    events: [{ voice: 'snare', velocity: 1, timestampMs: 123.456789, settings: machine.state.voices.snare }]
  })];
  machine.selectedRecordingIndex = 0;
  machine.gridSource = 'recording';
  machine.state.snap = false;
  let focused = false;
  machine.elements.grid.querySelector = () => ({ focus() { focused = true; } });
  const before = machine.getGridHits()[0].step;
  machine.handleGridKeyDown({
    key: 'ArrowRight', preventDefault() {},
    target: { closest: selector => selector === '.grid-hit' ? { dataset: { hit: 'recording:0' } } : null }
  });
  assert.ok(Math.abs(machine.getGridHits()[0].step - before - 0.1) < 1e-9);
  assert.equal(focused, true);
});

test('Touch cancellation retains an off-step hit and tapping removes it immediately', () => {
  const { machine } = createEditor();
  machine.editGridHit('step:kick:0', 'snare', 3.375, 1);
  machine.getGridPoint = () => ({ voice: 'snare', step: 3.375 });
  machine.renderGridHits = () => {};
  const event = {
    button: 0, pointerType: 'touch', pointerId: 3, clientX: 0, clientY: 0, preventDefault() {},
    target: { closest: selector => selector === '.grid-hit' ? { dataset: { hit: 'free:0' } } : null }
  };
  machine.handleGridPointerDown(event);
  const before = machine.patternSnapshot();
  machine.endPaintGesture({ pointerId: 3, type: 'pointercancel' });
  assert.equal(machine.patternSnapshot(), before);
  machine.handleGridPointerDown(event);
  machine.endPaintGesture({ pointerId: 3, type: 'pointerup' });
  assert.equal(machine.state.freeHits.length, 0);
});

test('Free hits use swung audio timing, bounded lookahead, Length and mutes, and enter recordings once', async () => {
  const { machine, sounds, advance, api } = createSequencer({ bpm: 30, swing: 50, countIn: 0 });
  machine.state.pattern.kick.fill(0);
  machine.state.mutes.hat = true;
  machine.state.freeHits = [
    { voice: 'snare', step: 0.8, velocity: 2 }, { voice: 'perc', step: 1.5, velocity: 1 },
    { voice: 'hat', step: 2.1, velocity: 1 }, { voice: 'kick', step: 4.2, velocity: 1 }
  ];
  await machine.startRecording();
  await machine.togglePlayback();
  advance(0.5);
  assert.equal(sounds.length, 0);
  advance(0.56);
  assert.equal(sounds.length, 1);
  assert.ok(Math.abs(sounds[0].when - (0.03 + api.timeAtStep(0.8, 30, 50))) < 1e-9);
  advance(2.1);
  assert.equal(sounds.length, 2);
  assert.equal(machine.recordings[0].events.length, 2);
  sounds.forEach((sound, index) => {
    assert.ok(Math.abs(machine.recordings[0].events[index].timestampMs - sound.when * 1000) < 1e-9);
  });
});

test('Loop cancellation stops queued free hits but retains the current pass, and Stop clears transport callbacks', async () => {
  const { machine, sounds, advance, timers } = createSequencer({ loop: true });
  machine.state.pattern.kick.fill(0);
  machine.state.freeHits = [{ voice: 'snare', step: 0.15, velocity: 1 }, { voice: 'perc', step: 3.8, velocity: 2 }];
  await machine.togglePlayback();
  advance(0.2);
  const nextPass = sounds.filter(sound => sound.when >= 0.2175);
  assert.ok(nextPass.length > 0);
  machine.toggleRecordingLoop();
  assert.ok(nextPass.every(sound => sound.source.stoppedAt === 0.2));
  advance(0.22);
  assert.equal(sounds.filter(sound => sound.source.stoppedAt === undefined).length, 2);
  machine.stopAll(false);
  assert.equal(machine.schedulerTimer, null);
  assert.equal(machine.visualTimers.size, 0);
  assert.equal(machine.recordingCaptureTimers.size, 0);
  const count = sounds.length;
  advance(2);
  assert.equal(sounds.length, count);
});

test('Delayed callbacks discard missed free hits rather than burst replaying them', async () => {
  const { machine, sounds, timers, advance } = createSequencer({ bpm: 30, swing: 50 });
  machine.state.pattern.kick.fill(0);
  machine.state.freeHits = [{ voice: 'snare', step: 0.8, velocity: 1 }, { voice: 'perc', step: 1.5, velocity: 1 }];
  await machine.togglePlayback();
  timers.clear();
  machine.audioContext.currentTime = 0.7;
  machine.scheduler(machine.sequencerPlayback);
  assert.equal(sounds.length, 0);
  advance(1);
  assert.equal(sounds.length, 1);
  assert.equal(sounds[0].voice, 'perc');
  assert.ok(Math.abs(sounds[0].when - 0.905) < 1e-9);
  machine.stopAll(false);
});

test('Recording grid voice mutes affect playback without removing stored hits', async () => {
  const { machine, sounds, advance } = createRecordingPlayback();
  machine.state.mutes.kick = true;
  await machine.startRecordingPlayback();
  advance(0.5);
  assert.equal(sounds.length, 1);
  assert.equal(sounds[0].voice, 'snare');
  assert.equal(machine.recordings[0].events.length, 2);
});

test('Dragging during a sequencer loop preserves phase and tails while replacing queued hits', async () => {
  const { machine, sounds, advance } = createSequencer({ bpm: 120, loop: true, metronome: true });
  machine.history = { record() {} };
  machine.state.pattern.kick.fill(0);
  machine.state.pattern.kick[0] = 1;
  machine.state.freeHits = [{ voice: 'snare', step: 0.5, velocity: 1 }];
  await machine.togglePlayback();
  advance(0.05);
  const playback = machine.sequencerPlayback;
  const guideTime = machine.nextGuideTime;
  const originalKick = sounds.find(sound => sound.voice === 'kick');
  const queuedSnare = sounds.find(sound => sound.voice === 'snare');
  machine.editGridHit('free:0', 'perc', 1.5, 1);
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.sequencerPlayback, playback);
  assert.equal(machine.nextGuideTime, guideTime);
  assert.equal(originalKick.source.stoppedAt, undefined);
  assert.equal(queuedSnare.source.stoppedAt, 0.05);
  advance(1.1);
  const audible = sounds.filter(sound => sound.source.stoppedAt === undefined && sound.when <= 1.1);
  assert.deepEqual(audible.map(sound => sound.voice), ['kick', 'perc', 'kick', 'perc', 'kick']);
  const expected = [0.03, 0.2175, 0.53, 0.7175, 1.03];
  audible.forEach((sound, index) => assert.ok(Math.abs(sound.when - expected[index]) < 1e-9));
  assert.equal(machine.isPlaying, true);
  machine.stopAll(false);
});

function createStepButton(voice, step) {
  return {
    dataset: { voice, step: String(step) }, disabled: false,
    classList: { toggle() {} }, setAttribute() {}
  };
}

test('Grid banks reserve their intrinsic height instead of covering the following step heading', () => {
  const styles = fs.readFileSync(path.join(__dirname, '..', 'css', 'drum_machine.css'), 'utf8');
  const grid = styles.match(/\.sequencer-grid\s*\{([^}]+)\}/)[1];
  assert.match(grid, /grid-auto-rows:\s*minmax\(min-content,\s*1fr\)/);
  const bank = styles.match(/\.sequence-bank\s*\{([^}]+)\}/)[1];
  assert.match(bank, /grid-template-rows:\s*20px repeat\(var\(--drum-voice-count, 4\),\s*minmax\(0,\s*1fr\)\)/);
});

test('Muted hits use opaque grey2 while empty and disabled cells remain opaque black', () => {
  const styles = fs.readFileSync(path.join(__dirname, '..', 'css', 'drum_machine.css'), 'utf8');
  const hit = styles.match(/\.grid-hit\.muted-hit\s*\{([^}]+)\}/)[1];
  const cell = styles.match(/\.step-button\.muted-step\s*\{([^}]+)\}/)[1];
  const disabled = styles.match(/\.step-button:disabled\s*\{([^}]+)\}/)[1];
  assert.match(hit, /background:\s*var\(--grey2\)/);
  assert.match(cell, /background:\s*var\(--black\)/);
  assert.match(disabled, /background:\s*var\(--black\)/);
  for (const rule of [hit, cell, disabled]) {
    assert.doesNotMatch(rule, /opacity\s*:|rgba?\([^)]*\/|rgba\(|hsla\(/);
  }
});

test('Adding and painting snapped steps updates a running loop without stopping or resetting it', async () => {
  const { machine, sounds, advance, context } = createSequencer({ bpm: 120, loop: true });
  machine.history = { record() {} };
  machine.state.pattern.kick.fill(0);
  await machine.togglePlayback();
  advance(0.05);
  const playback = machine.sequencerPlayback;
  const first = createStepButton('kick', 2);
  const next = createStepButton('kick', 3);
  machine.handleGridPointerDown({
    button: 0, pointerId: 7, preventDefault() {},
    target: { closest: selector => selector === '.step-button' ? first : null }
  });
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.state.pattern.kick[2], 1);
  context.document.elementFromPoint = () => ({ closest: () => next });
  machine.handlePaintMove({ pointerId: 7, clientX: 0, clientY: 0, preventDefault() {} });
  assert.equal(machine.state.pattern.kick[3], 1);
  machine.endPaintGesture({ pointerId: 7, type: 'pointerup' });
  assert.equal(machine.sequencerPlayback, playback);
  advance(1);
  const audible = sounds.filter(sound => sound.source.stoppedAt === undefined && sound.when <= 1);
  const expected = [0.28, 0.405, 0.78, 0.905];
  assert.equal(audible.length, expected.length);
  audible.forEach((sound, index) => assert.ok(Math.abs(sound.when - expected[index]) < 1e-9));
  assert.equal(machine.isPlaying, true);
  machine.stopAll(false);
});

test('Keyboard and unsnapped pointer additions preserve looping and one-shot playback timing', async () => {
  for (const loop of [false, true]) {
    for (const input of ['Enter', ' ', 'pointer']) {
      const { machine, sounds, advance } = createSequencer({ bpm: 120, loop });
      machine.history = { record() {} };
      machine.state.pattern.kick.fill(0);
      await machine.togglePlayback();
      advance(0.05);
      const playback = machine.sequencerPlayback;
      const button = createStepButton('snare', 2);
      const target = { closest: selector => selector === '.step-button' ? button : null };
      if (input === 'pointer') {
        machine.state.snap = false;
        machine.getGridPoint = () => ({ voice: 'snare', step: 2.25 });
        machine.handleGridPointerDown({
          button: 0, pointerId: 8, clientX: 0, clientY: 0, target, preventDefault() {}
        });
        machine.endPaintGesture({ pointerId: 8, type: 'pointerup' });
      } else {
        machine.handleGridKeyDown({ key: input, target, preventDefault() {} });
      }
      assert.equal(machine.isPlaying, true, `${input}, loop ${loop}`);
      assert.equal(machine.sequencerPlayback, playback);
      advance(0.4);
      const when = 0.03 + (input === 'pointer' ? 2.25 : 2) * 0.125;
      const audible = () => sounds.filter(sound => sound.source.stoppedAt === undefined);
      assert.equal(audible().length, 1);
      assert.ok(Math.abs(audible()[0].when - when) < 1e-9);
      advance(0.85);
      assert.equal(machine.isPlaying, loop);
      assert.equal(audible().length, loop ? 2 : 1);
      if (loop) assert.ok(Math.abs(audible()[1].when - when - 0.5) < 1e-9);
      machine.stopAll(false);
    }
  }
});

test('Clearing a sequencer and undoing or redoing its edits preserves the running loop', async () => {
  const { machine, sounds, advance } = createSequencer({ bpm: 120, loop: true });
  machine.history = { record() {} };
  await machine.togglePlayback();
  advance(0.1);
  const playback = machine.sequencerPlayback;
  const original = machine.patternSnapshot();
  machine.clearPattern();
  const cleared = machine.patternSnapshot();
  advance(0.6);
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.sequencerPlayback, playback);
  assert.equal(sounds.filter(sound => sound.source.stoppedAt === undefined).length, 1);
  machine.restoreGridSnapshot(original);
  advance(0.8);
  assert.equal(machine.sequencerPlayback, playback);
  const audible = sounds.filter(sound => sound.source.stoppedAt === undefined && sound.when <= 0.8);
  const expected = [0.03, 0.655, 0.78];
  assert.equal(audible.length, expected.length);
  audible.forEach((sound, index) => assert.ok(Math.abs(sound.when - expected[index]) < 1e-9));
  machine.restoreGridSnapshot(cleared);
  assert.equal(machine.isPlaying, true);
  assert.equal(machine.sequencerPlayback, playback);
  machine.stopAll(false);
});

test('Adding recorded hits by pointer or keyboard preserves looping and one-shot playback', async () => {
  for (const loop of [false, true]) {
    for (const input of ['snap-on', 'snap-off', 'keyboard']) {
      const { machine, sounds, advance } = createRecordingPlayback();
      machine.history = { record() {} };
      Object.assign(machine.recordings[0], { bpm: 120, swing: 0 });
      machine.state.loop = loop;
      machine.state.snap = input !== 'snap-off';
      await machine.startRecordingPlayback();
      advance(0.05);
      const playback = machine.recordingPlayback;
      const origin = playback.startTime;
      const button = createStepButton('perc', 2);
      const target = { closest: selector => selector === '.step-button' ? button : null };
      if (input === 'keyboard') {
        machine.handleGridKeyDown({ key: 'Enter', target, preventDefault() {} });
      } else {
        machine.getGridPoint = () => ({ voice: 'perc', step: 2.25 });
        machine.handleGridPointerDown({
          button: 0, pointerId: 9, clientX: 0, clientY: 0, target, preventDefault() {}
        });
        machine.endPaintGesture({ pointerId: 9, type: 'pointerup' });
      }
      assert.equal(machine.isRecordingPlayback, true);
      assert.equal(machine.recordingPlayback, playback);
      assert.equal(playback.startTime, origin);
      advance(0.4);
      const added = () => sounds.filter(sound => sound.voice === 'perc' &&
        (sound.source.stoppedAt === undefined || sound.source.stoppedAt > sound.when));
      const when = 0.03 + (input === 'snap-off' ? 2.25 : 2) * 0.125;
      assert.equal(added().length, 1);
      assert.ok(Math.abs(added()[0].when - when) < 1e-9);
      advance(0.85);
      assert.equal(machine.isRecordingPlayback, loop);
      assert.equal(added().length, loop ? 2 : 1);
      if (loop) assert.ok(Math.abs(added()[1].when - when - 0.43725) < 1e-9);
      machine.stopAll(false);
    }
  }
});

test('Clearing and restoring recorded hits keeps playback running against the restored recording', async () => {
  const { machine, sounds, advance } = createRecordingPlayback();
  machine.history = { record() {} };
  Object.assign(machine.recordings[0], { bpm: 120, swing: 0 });
  machine.state.loop = true;
  await machine.startRecordingPlayback();
  advance(0.1);
  const playback = machine.recordingPlayback;
  const origin = playback.startTime;
  const original = machine.patternSnapshot();
  machine.clearPattern();
  const cleared = machine.patternSnapshot();
  advance(0.6);
  assert.equal(machine.isRecordingPlayback, true);
  assert.equal(sounds.length, 1);
  machine.restoreGridSnapshot(original);
  assert.equal(playback.recording, machine.getGridRecording());
  advance(0.7);
  assert.equal(sounds.length, 2);
  assert.equal(sounds[1].voice, 'snare');
  assert.ok(Math.abs(sounds[1].when - 0.660625) < 1e-9);
  machine.restoreGridSnapshot(cleared);
  assert.equal(playback.recording, machine.getGridRecording());
  assert.equal(playback.recording.events.length, 0);
  assert.equal(machine.isRecordingPlayback, true);
  assert.equal(machine.recordingPlayback, playback);
  assert.equal(playback.startTime, origin);
  assert.equal(playback.duration, 0.43725);
  machine.stopAll(false);
});

test('Dragging recorded hits during looping playback preserves its origin and replaces future audio once', async () => {
  const { machine, sounds, advance } = createRecordingPlayback();
  machine.history = { record() {} };
  Object.assign(machine.recordings[0], { bpm: 120, swing: 0 });
  machine.state.loop = true;
  machine.state.metronome = true;
  await machine.startRecordingPlayback();
  advance(0.16);
  const playback = machine.recordingPlayback;
  const origin = playback.startTime;
  const guideTime = machine.nextGuideTime;
  const queued = sounds.find(sound => sound.voice === 'snare');
  const original = sounds.find(sound => sound.voice === 'kick');
  machine.editGridHit('recording:1', 'snare', 2.48, 2);
  assert.equal(machine.isRecordingPlayback, true);
  assert.equal(machine.recordingPlayback, playback);
  assert.equal(playback.startTime, origin);
  assert.equal(machine.nextGuideTime, guideTime);
  assert.equal(original.source.stoppedAt, undefined);
  assert.equal(queued.source.stoppedAt, 0.16);
  advance(1.1);
  const audible = sounds.filter(sound =>
    (sound.source.stoppedAt === undefined || sound.source.stoppedAt > sound.when) && sound.when <= 1.1);
  const expected = [0.047125, 0.34, 0.484375, 0.77725, 0.921625];
  assert.equal(audible.length, expected.length);
  audible.forEach((sound, index) => assert.ok(Math.abs(sound.when - expected[index]) < 1e-9));
  assert.equal(machine.isRecordingPlayback, true);
  assert.equal(playback.duration, 0.43725);
  machine.stopAll(false);
});

test('Moving a recorded hit past another event does not skip or duplicate the remaining events', async () => {
  const { machine, sounds, advance } = createRecordingPlayback();
  machine.history = { record() {} };
  Object.assign(machine.recordings[0], { bpm: 120, swing: 0 });
  machine.state.loop = true;
  await machine.startRecordingPlayback();
  advance(0.06);
  machine.editGridHit('recording:0', 'kick', 2.4, 1);
  advance(0.4);
  const audible = sounds.filter(sound =>
    (sound.source.stoppedAt === undefined || sound.source.stoppedAt > sound.when) && sound.when <= 0.4);
  assert.deepEqual(audible.map(sound => sound.voice), ['kick', 'snare', 'kick']);
  const expected = [0.047125, 0.223375, 0.33];
  audible.forEach((sound, index) => assert.ok(Math.abs(sound.when - expected[index]) < 1e-9));
  assert.equal(machine.isRecordingPlayback, true);
  machine.stopAll(false);
});

test('WAV follows the visible source and includes exact fractional timing while respecting mutes and Length', async () => {
  const { machine, context, api } = createEditor();
  const drums = [];
  context.OfflineAudioContext = context.window.OfflineAudioContext = class {
    constructor(channels, frames, sampleRate) { Object.assign(this, { destination: {}, channels, frames, sampleRate }); }
    async startRendering() {
      return { numberOfChannels: this.channels, sampleRate: this.sampleRate, length: this.frames,
        getChannelData: () => new Float32Array(this.frames) };
    }
  };
  context.window.playDrumSound = options => drums.push(options);
  context.Blob = Blob;
  context.URL = { createObjectURL: () => 'blob:hits', revokeObjectURL() {} };
  context.document.createElement = () => ({ click() {}, remove() {} });
  context.document.body = { appendChild() {} };
  machine.showPanelSuccess = () => {};
  Object.assign(machine.state, { length: 4, swing: 25, bpm: 120 });
  machine.state.pattern = Object.fromEntries(['kick', 'snare', 'hat', 'perc'].map(voice => [voice, Array(16).fill(0)]));
  machine.state.mutes.hat = true;
  machine.state.freeHits = [{ voice: 'snare', step: 1.2345, velocity: 2 },
    { voice: 'hat', step: 2.5, velocity: 1 }, { voice: 'kick', step: 6.5, velocity: 1 }];
  machine.recordings = [{ durationMs: 500, events: [{
    voice: 'perc', timestampMs: 123.456, velocity: 1, settings: machine.state.voices.perc
  }] }];
  machine.selectedRecordingIndex = 0;
  await machine.savePatternAsWav();
  assert.equal(drums.length, 1);
  assert.equal(drums[0].voice, 'snare');
  assert.ok(Math.abs(drums[0].when - (api.timeAtStep(1.2345, 120, 25) + 0.02)) < 1e-9);
  machine.gridSource = 'recording';
  await machine.savePatternAsWav();
  assert.equal(drums.length, 2);
  assert.equal(drums[1].voice, 'perc');
  assert.equal(drums[1].when, 0.123456);
  machine.state.mutes.perc = true;
  await machine.savePatternAsWav();
  assert.equal(drums.length, 2);
});

test('Drum Machine provides real centered L/R analyser taps before voice panning', () => {
  const { machine, context } = createMachine();
  const makeNode = () => ({
    connections: [],
    gain: { setValueAtTime() {}, cancelScheduledValues() {} },
    threshold: {}, knee: {}, ratio: {}, attack: {}, release: {},
    connect(node, channel = 0) { this.connections.push({ node, channel }); }
  });
  context.window.AudioContext = class {
    constructor() { this.destination = makeNode(); }
    createAnalyser() { return makeNode(); }
    createChannelSplitter() { return makeNode(); }
    createDynamicsCompressor() { return makeNode(); }
    createGain() { return makeNode(); }
  };
  machine.setupAudio();
  const source = context.window.__pekosoftMetersSource;
  assert.equal(source.channelCount, 2);
  assert.equal(source.pre.channelCount, 2);
  assert.equal(source.pre.loudnessChannelCount, 1);
  const center = source.pre.analyser.connections[0].node;
  assert.equal(center.channelCountMode, 'explicit');
  assert.equal(center.channelCount, 2);
  assert.equal(center.gain.value, Math.SQRT1_2);
  const split = center.connections[0].node;
  assert.equal(split.connections[0].node, source.pre.analyserLeft);
  assert.equal(split.connections[0].channel, 0);
  assert.equal(split.connections[1].node, source.pre.analyserRight);
  assert.equal(split.connections[1].channel, 1);
  assert.notEqual(source.pre.analyserLeft, source.pre.analyserRight);
});

test('Timeline time lines follow Guides independently of Rulers', () => {
  const { machine, context } = createMachine();
  vm.runInContext(fs.readFileSync(require.resolve('../js/svg_timeline.js'), 'utf8'), context);
  let rulers = true;
  const lines = [];
  let start;
  const plot = {
    beginPath() {},
    moveTo(x, y) { start = [x, y]; },
    lineTo(x, y) { lines.push([...start, x, y]); },
    stroke() {}
  };
  machine.timelineRulers = { getVisible: () => rulers, render() {} };

  for (const visible of [true, false]) {
    rulers = visible;
    for (const guides of [true, false]) {
      machine.state.timelineGuides = guides;
      lines.length = 0;
      machine.drawTimelineGuides(plot, 480, 160, 40, { getPropertyValue: () => '#222222' });
      assert.equal(lines.filter(([x1, , x2]) => x1 === x2).length, guides ? 7 : 0);
      assert.equal(lines.filter(([, y1, , y2]) => y1 === y2).length, guides ? 3 : 0);
    }
  }
});

test('Loop on exports exactly one cycle at sample zero and tags the WAV with BPM', async () => {
  const { machine, context, api } = createEditor();
  const renders = [];
  const hits = [];
  const { parseAudioMarkers } = require('../js/audio_markers.js');
  context.Blob = Blob;
  context.OfflineAudioContext = context.window.OfflineAudioContext = class {
    constructor(channels, frames, sampleRate) {
      Object.assign(this, { destination: {}, channels, frames, sampleRate });
      renders.push(frames);
    }
    async startRendering() {
      const samples = new Float32Array(this.frames);
      return { numberOfChannels: this.channels, sampleRate: this.sampleRate, length: this.frames,
        getChannelData: () => samples };
    }
  };
  context.window.playDrumSound = options => hits.push(options);
  Object.assign(machine.state, { length: 16, swing: 0, bpm: 86, loop: true });
  machine.state.pattern = Object.fromEntries(['kick', 'snare', 'hat', 'perc'].map(voice => [voice, Array(16).fill(0)]));
  machine.state.pattern.kick[0] = 1;
  const wave = await machine.renderPatternWav(null);
  const bytes = await wave.arrayBuffer();
  const view = new DataView(bytes);
  const frames = Math.round(api.timeAtStep(16, 86, 0) * 44100);
  assert.equal(renders[0], frames);
  assert.equal(hits[0].when, 0);
  assert.equal(hits[0].exactStart, true);
  assert.equal(view.getUint32(40, true), frames * 4);
  assert.equal(view.getUint32(4, true), bytes.byteLength - 8);
  assert.equal(parseAudioMarkers(bytes).bpm, 86);
  machine.state.loop = false;
  await machine.renderPatternWav(null);
  assert.ok(renders[1] > frames);
  assert.equal(hits[1].when, 0.02);
  assert.equal(hits[1].exactStart, false);
});

test('Extra drum and cymbal pads are opt-in, persisted, and keep hits when hidden', () => {
  const { machine, storage, api } = createMachine();
  const core = ['kick', 'snare', 'hat', 'perc'];
  const split = voices => Array.from(voices, ({ id }) => id);
  assert.deepEqual(split(api.visibleVoices(machine.state.optionalVoices)), core);
  assert.equal(api.normalizeState({ selectedVoice: 'ride' }, false).selectedVoice, 'kick');
  machine.state = api.normalizeState({
    optionalVoices: ['ride', 'clap', 'unknown', 'clap'],
    selectedVoice: 'ride',
    pattern: { ride: [2, 0, 0], clap: [0, 1, 0] },
    freeHits: [{ voice: 'open_hat', step: 2.5, velocity: 2 }]
  }, false);
  assert.deepEqual(split(api.visibleVoices(machine.state.optionalVoices)), [...core, 'clap', 'ride']);
  assert.equal(machine.state.selectedVoice, 'ride');
  machine.saveState();
  assert.deepEqual(JSON.parse(storage.get('drum_machine.state')).optionalVoices, ['clap', 'ride']);
  const hitCount = machine.getPatternHits().length;
  machine.state.optionalVoices = [];
  assert.equal(machine.getPatternHits().length, hitCount);
  assert.equal(machine.getExportData().pattern.ride[0], 2);
  assert.equal(machine.getExportData().freeHits[0].voice, 'open_hat');
  assert.deepEqual(split(api.visibleVoices(api.loadState().optionalVoices)), [...core, 'clap', 'ride']);
});

test('Original pads can be hidden without losing hits, with at least one pad always visible', () => {
  const { machine, storage, api } = createMachine();
  const core = ['kick', 'snare', 'hat', 'perc'];
  const ids = state => Array.from(api.visibleVoices(state.optionalVoices, state.hiddenCoreVoices), ({ id }) => id);
  machine.state = api.normalizeState({ hiddenCoreVoices: core, optionalVoices: ['ride'], selectedVoice: 'kick',
    pattern: { kick: [2] } }, false);
  assert.deepEqual(ids(machine.state), ['ride']);
  assert.equal(machine.state.selectedVoice, 'ride');
  assert.equal(machine.getPatternHits()[0].voice, 'kick');
  machine.saveState();
  assert.deepEqual(JSON.parse(storage.get('drum_machine.state')).hiddenCoreVoices, core);
  assert.deepEqual(ids(api.loadState()), ['ride']);
  assert.deepEqual(Array.from(machine.getExportData().hiddenCoreVoices), core);
  assert.deepEqual(ids(api.normalizeState({ hiddenCoreVoices: core }, false)), ['kick']);
  assert.deepEqual(ids(api.createDefaultState()), core);
  const event = { key: 'd', preventDefault() { this.defaultPrevented = true; } };
  machine.handleGlobalKeyDown(event);
  assert.equal(event.defaultPrevented, undefined);
});

test('Pad presets change visibility without changing the sound, pattern, or mutes', () => {
  const {machine, api} = createMachine();
  machine.refreshGrid = () => {};
  const original = ['kick', 'snare', 'hat', 'perc'];
  const expanded = [...original, 'clap', 'tom', 'open_hat', 'crash', 'ride', 'sticks', 'splash', 'ride_crown', 'snare_rim'];
  const ids = state => Array.from(api.visibleVoices(state.optionalVoices, state.hiddenCoreVoices), ({ id }) => id);
  const feel = () => JSON.stringify([machine.state.pattern, machine.state.voices, machine.state.mutes]);
  assert.deepEqual(ids(machine.state), original);
  const saved = feel();
  for (const [label, expected] of [['Basic', original], ['All', expanded],
    ['Cymbals', ['hat', 'open_hat', 'crash', 'ride', 'splash', 'ride_crown']], ['Drums', ['kick', 'snare', 'clap', 'tom', 'snare_rim']]]) {
    const preset = api.PAD_PRESETS.find(item => item.label === label);
    machine.setVisiblePads(preset.ids, preset.id);
    assert.deepEqual(ids(api.loadState()), expected);
    assert.equal(api.loadState().padPreset, preset.id);
  }
  machine.state.selectedVoice = 'ride';
  machine.setVisiblePads(original);
  assert.deepEqual(ids(api.loadState()), original);
  assert.equal(machine.state.selectedVoice, 'kick');
  machine.setVisiblePads([]);
  assert.deepEqual(ids(machine.state), original);
  assert.equal(feel(), saved);
  assert.equal(api.loadState().padPreset, 'drums');
  assert.equal(machine.getExportData().padPreset, 'drums');
  assert.equal(api.normalizeState({ optionalVoices: ['clap', 'tom', 'open_hat', 'crash', 'ride'] }, false).padPreset, 'basic');
});

test('Optional pad keys stay on the home row without stealing Controls shortcuts', () => {
  const { machine, context } = createMachine();
  const played = [];
  machine.selectVoice = () => {};
  machine.auditionVoice = voice => played.push(voice);
  const make = (key, inInstrument, extra = {}) => ({
    key,
    target: { closest: selector => selector === "#tool-container" && inInstrument ? {} : null },
    preventDefault() { this.defaultPrevented = true; },
    ...extra
  });
  const hidden = make('a', true);
  machine.handleExtraVoiceKeyDown(hidden);
  assert.equal(hidden.defaultPrevented, undefined);
  machine.state.optionalVoices = ['clap', 'tom', 'open_hat', 'crash', 'ride', 'sticks', 'splash', 'ride_crown', 'snare_rim'];
  for (const key of ['a', 's', 'g', 'l', 'ø', ';', 'e', 'u', 'i', 'o']) {
    const otherModule = make(key, false);
    machine.handleExtraVoiceKeyDown(otherModule);
    assert.equal(otherModule.defaultPrevented, undefined);
    const instrument = make(key, true);
    machine.handleExtraVoiceKeyDown(instrument);
    assert.equal(instrument.defaultPrevented, true, key);
  }
  for (const key of ['5', '6', '7', '8', '9']) machine.handleExtraVoiceKeyDown(make(key, true));
  machine.handleExtraVoiceKeyDown(make('a', true, { ctrlKey: true }));
  machine.handleExtraVoiceKeyDown(make('s', true, { target: { isContentEditable: true, closest: () => ({}) } }));
  context.window.ToolShortcuts = { disabled: () => true };
  machine.handleExtraVoiceKeyDown(make('a', true));
  assert.deepEqual(played, ['clap', 'tom', 'open_hat', 'crash', 'ride', 'ride', 'sticks', 'splash', 'ride_crown', 'snare_rim']);
});

test('Select all moves the visible pattern as a group, wraps, preserves hidden and inactive hits, and records one undo', () => {
  const { machine, edits, storage } = createEditor();
  machine.state.length = 8;
  for (const row of Object.values(machine.state.pattern)) row.fill(0);
  machine.state.pattern.kick[0] = 2;
  machine.state.pattern.snare[7] = 1;
  machine.state.pattern.kick[10] = 1;
  machine.state.pattern.clap[3] = 2;
  machine.state.freeHits = [{ voice: 'hat', step: 2.35, velocity: 2 }];
  const before = machine.patternSnapshot();
  machine.selectedHitSource = machine.currentHitSource();
  machine.moveSelectedHits(-1);
  assert.equal(machine.state.pattern.kick[7], 2);
  assert.equal(machine.state.pattern.snare[6], 1);
  assert.equal(machine.state.pattern.kick[10], 1);
  assert.equal(machine.state.pattern.clap[3], 2);
  assert.equal(machine.state.freeHits[0].step, 1.35);
  assert.equal(edits.length, 1);
  assert.equal(JSON.parse(storage.get('drum_machine.state')).pattern.kick[7], 2);
  machine.moveSelectedHits(1);
  assert.equal(machine.state.pattern.kick[0], 2);
  assert.equal(machine.state.pattern.snare[7], 1);
  machine.state.snap = false;
  machine.moveSelectedHits(-1);
  assert.ok(machine.state.freeHits.some(hit => hit.voice === 'kick' && hit.step === 7.9 && hit.velocity === 2));
  assert.ok(machine.state.freeHits.some(hit => hit.voice === 'hat' && hit.step === 2.25));
  machine.restoreGridSnapshot(before);
  assert.equal(machine.state.pattern.kick[0], 2);
  assert.equal(machine.state.freeHits[0].step, 2.35);
});

test('Group movement preserves recording timing offsets and per-hit settings without editing hidden events', () => {
  const { machine, api, edits } = createEditor();
  const r = api.normalizeRecording({id:'group',name:'Group',fixedDuration:true,
    durationMs:api.timeAtStep(8,120,25)*1000,bpm:120,swing:25,events:[
      {voice:'kick',timestampMs:api.timeAtStep(.25,120,25)*1000,durationMs:100,velocity:2,settings:{...machine.state.voices.kick,frequency:77}},
      {voice:'snare',timestampMs:api.timeAtStep(7.5,120,25)*1000,durationMs:100,velocity:1,settings:machine.state.voices.snare},
      {voice:'clap',timestampMs:api.timeAtStep(2,120,25)*1000,durationMs:100,velocity:1,settings:machine.state.voices.clap}
    ]});
  machine.recordings=[r]; machine.selectedRecordingIndex=0; machine.gridSource='recording';
  machine.selectedHitSource = machine.currentHitSource();
  const before = r.durationMs;
  machine.moveSelectedHits(1);
  const kick=r.events.find(hit=>hit.voice==='kick');
  const snare=r.events.find(hit=>hit.voice==='snare');
  const clap=r.events.find(hit=>hit.voice==='clap');
  assert.ok(Math.abs(api.stepAtTime(kick.timestampMs/1000,120,25)-1.25)<1e-8);
  assert.ok(Math.abs(api.stepAtTime(snare.timestampMs/1000,120,25)-.5)<1e-8);
  assert.ok(Math.abs(api.stepAtTime(clap.timestampMs/1000,120,25)-2)<1e-8);
  assert.equal(kick.settings.frequency,77);
  assert.equal(r.durationMs,before);
  assert.equal(edits.length,1);
  machine.isRecording=true;
  machine.moveSelectedHits(1);
  assert.equal(edits.length,1);
});

test('Playlist add, removal, clear and import share the same undo history and restore exact stored order', async () => {
  const { machine, context } = createEditor();
  context.confirm = () => true;
  const src = fs.readFileSync(require.resolve('../js/history.js'), 'utf8');
  vm.runInContext(src, context);
  machine.history = new context.window.PekosoftHistory({
    canRestore: () => !machine.isRecording && !machine.isCountingIn,
    restore: (snapshot, info) => machine.restoreGridSnapshot(snapshot, info)
  });
  machine.showPanelSuccess = () => {};
  const initial = machine.patternSnapshot();
  const a = machine.addPatternToPlaylist();
  const b = machine.addPatternToPlaylist();
  const c = machine.addPatternToPlaylist();
  const ids = () => Array.from(machine.recordings, row => row.id);
  const savedIds = () => Array.from(machine.loadRecordingPlaylist().recordings, row => row.id);
  assert.deepEqual(ids(), [a.id,b.id,c.id]);
  assert.equal(machine.history.entries.length,3);
  assert.equal(machine.history.entries[0].label,'Added Recording 1');
  machine.selectRecording(1);
  machine.removeRecording(1);
  assert.deepEqual(ids(),[a.id,c.id]);
  machine.history.undo();
  assert.deepEqual(ids(),[a.id,b.id,c.id]);
  assert.deepEqual(savedIds(),ids());
  assert.equal(machine.recordings[machine.selectedRecordingIndex].id,b.id);
  machine.history.redo();
  assert.deepEqual(ids(),[a.id,c.id]);
  machine.clearRecordingPlaylist();
  assert.deepEqual(ids(),[]);
  machine.history.undo();
  assert.deepEqual(ids(),[a.id,c.id]);
  assert.deepEqual(savedIds(),ids());
  machine.elements.playlistFileInput.files = [{text:async()=>JSON.stringify({recordings:[b]})}];
  await machine.importRecordingPlaylist();
  assert.equal(machine.recordings.length,1);
  const importedId=machine.recordings[0].id;
  assert.notEqual(importedId,b.id);
  machine.history.undo();
  assert.deepEqual(ids(),[a.id,c.id]);
  machine.history.redo();
  assert.deepEqual(ids(),[importedId]);
  assert.deepEqual(savedIds(),ids());
  machine.isCountingIn=true;
  assert.equal(machine.history.undo(),false);
  machine.history.goTo(0);
  assert.deepEqual(ids(),[importedId]);
  machine.isCountingIn=false;
  machine.history.goTo(0);
  assert.deepEqual(ids(),[]);
  assert.equal(machine.patternSnapshot(),initial);
});

test('Undoing a local Playlist change preserves a take added from another tab', () => {
  const {machine,edits}=createEditor();
  machine.showPanelSuccess=()=>{};
  const a=machine.addPatternToPlaylist();
  const b=machine.addPatternToPlaylist();
  const change=edits.at(-1);
  const external={...a,id:'external',name:'External recording'};
  machine.recordings.push(external);
  machine.saveRecordingPlaylist();
  machine.restoreGridSnapshot(change.before,{direction:'undo',entry:change});
  assert.deepEqual(Array.from(machine.recordings,r=>r.id),[a.id,external.id]);
  machine.restoreGridSnapshot(change.after,{direction:'redo',entry:change});
  assert.deepEqual(Array.from(machine.recordings,r=>r.id),[a.id,b.id,external.id]);
});

test('Auto fire is opt-in, persists and uses the existing Controls footer icon', () => {
  const { machine, api, storage, handlers } = createTransport();
  machine.updatePanel = () => {};
  machine.updateRecordingControls = () => {};
  machine.bindEvents();
  assert.equal(machine.state.autoFire, false);
  handlers['autoFire:click']();
  assert.equal(machine.state.autoFire, true);
  assert.equal(machine.elements.autoFire['aria-pressed'], 'true');
  assert.equal(JSON.parse(storage.get('drum_machine.state')).autoFire, true);
  assert.equal(api.loadState().autoFire, true);
  assert.equal(machine.getExportData().autoFire, true);
  assert.equal(api.normalizeState({}, false).autoFire, false);
  handlers['autoFire:click']();
  assert.equal(machine.state.autoFire, false);
  const markup = fs.readFileSync(path.join(__dirname, '..', 'tools', 'drum_machine.php'), 'utf8');
  assert.match(markup.split('id="controls-container"')[0], /id="auto-fire-button"[^>]*aria-pressed="false"[\s\S]*?<use href="\/icons.svg#controls"/);
  const icons = fs.readFileSync(path.join(__dirname, '..', 'icons.svg'), 'utf8');
  assert.match(icons, /<symbol id="controls"/);
  assert.doesNotMatch(icons, /<symbol id="joystick"/);
});

test('Held pads repeat at swaying sixteenth-note intervals with independent releases', async () => {
  const { machine, advance } = createTransport();
  const hits = [];
  machine.state.bpm = 120;
  machine.state.swing = 20;
  machine.auditionVoice = (voice, stillHeld) => {
    if (!stillHeld || stillHeld()) hits.push([voice, machine.audioContext.currentTime]);
  };
  machine.startPadHold('kick', 'pointer:1');
  advance(0.3);
  assert.equal(hits.length, 1, 'default is one hit');
  machine.state.autoFire = true;
  machine.startPadHold('kick', 'pointer:1');
  machine.startPadHold('hat', 'pointer:2');
  await Promise.resolve();
  advance(0.451); await Promise.resolve();
  advance(0.551); await Promise.resolve();
  assert.equal(hits.filter(([voice]) => voice === 'kick').length, 4);
  assert.equal(hits.filter(([voice]) => voice === 'hat').length, 3);
  const hatTimes = hits.filter(([voice]) => voice === 'hat').map(([, time]) => time);
  assert.ok(Math.abs(hatTimes[1] - hatTimes[0] - 0.15) < 1e-8);
  assert.ok(Math.abs(hatTimes[2] - hatTimes[1] - 0.10) < 1e-8);
  machine.stopPadHold('pointer:1');
  advance(0.701); await Promise.resolve();
  assert.equal(hits.filter(([voice]) => voice === 'kick').length, 4);
  assert.equal(hits.filter(([voice]) => voice === 'hat').length, 4);
  machine.stopPadHolds();
  advance(2); await Promise.resolve();
  assert.equal(hits.length, 8);
  assert.equal(machine.padHolds.size, 0);
});

test('Quick release before audio is ready never arms a repeat', async () => {
  const { machine, advance } = createTransport();
  let ready, plays = 0;
  machine.state.autoFire = true;
  machine.auditionVoice = () => { plays++; return new Promise(resolve => { ready = resolve; }); };
  machine.startPadHold('kick', 'key:KeyD');
  machine.stopPadHold('key:KeyD');
  ready();
  await Promise.resolve();
  advance(2);
  assert.equal(plays, 1);
  assert.equal(machine.padHolds.size, 0);
});
