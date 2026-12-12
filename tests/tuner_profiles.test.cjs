const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'tuner.js'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'tuner.php'), 'utf8');
const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'tuner.php'), 'utf8');
const profiles = {
  guitar: { notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], midi: [40, 45, 50, 55, 59, 64] },
  bass: { notes: ['E1', 'A1', 'D2', 'G2'], midi: [28, 33, 38, 43] },
  ukulele: { notes: ['G4', 'C4', 'E4', 'A4'], midi: [67, 60, 64, 69] },
  violin: { notes: ['G3', 'D4', 'A4', 'E5'], midi: [55, 62, 69, 76] },
  viola: { notes: ['C3', 'G3', 'D4', 'A4'], midi: [48, 55, 62, 69] },
  cello: { notes: ['C2', 'G2', 'D3', 'A3'], midi: [36, 43, 50, 57] },
  mandolin: { notes: ['G3', 'D4', 'A4', 'E5'], midi: [55, 62, 69, 76] },
  banjo: { notes: ['G4', 'D3', 'G3', 'B3', 'D4'], midi: [67, 50, 55, 59, 62] }
};

function createTuner(initialStorage = {}) {
  const storage = new Map(Object.entries(initialStorage));
  const elements = new Map();
  const knobProfiles = [];
  const element = id => {
    if (!elements.has(id)) elements.set(id, { value: '', disabled: false });
    return elements.get(id);
  };
  const functions = [
    'setProfile', 'saveSettings', 'loadSettings', 'clearPanel', 'resetAll', 'updateProfileSelect'
  ].map(name => source.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n\\}`))[0]).join('\n');
  const tuner = vm.runInNewContext(`
    ${source.slice(0, source.indexOf('function renderTargetButtons()'))}
    ${functions}
    ({
      state, profiles: PROFILE_TEMPLATES, getProfileTargets, getCurrentTarget,
      setCurrentSelectedIndex, findNearestTargetIndexByMidi, setProfile, loadSettings, resetAll
    });
  `, {
    document: { getElementById: element },
    window: {
      addEventListener() {},
      syncControlMenuKnob(menu) {
        if (menu === element('profile-select')) knobProfiles.push(menu.value);
      }
    },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
    stopTargetTone() {}, stopTargetSequence() {}, stopListening() {}, renderTargetButtons() {}, syncReadout() {},
    updateFollowButton() {}, updateGuidesButton() {}, updateHoldButton() {},
    updateListenButton() {}, updateSoundToggleButton() {}, redrawTimeline() {}, setStatus() {}
  });
  tuner.loadSettings();
  return { ...tuner, storage, element, knobProfiles };
}

test('Profile menu matches every supported instrument and Chromatic', () => {
  const tuner = createTuner();
  const select = template.match(/<select id="profile-select">([\s\S]*?)<\/select>/)[1];
  const options = [...select.matchAll(/<option value="([^"]+)">/g)].map(([, value]) => value);
  assert.deepEqual(options.sort(), Object.keys(tuner.profiles).sort());
  assert.deepEqual(Object.keys(tuner.state.selectedIndex).sort(), Object.keys(profiles).sort());
});

test('Profile knob uses the shared menu binding before Tone and follows profile changes and Reset', () => {
  const knobs = template.match(/<div class="controls-knobs wrapper">([\s\S]*?)<\/div>\s*<\/div>/)[1];
  assert.match(knobs, /id="profile-knob"[^>]*aria-controls="profile-select"[^>]*data-control-menu-knob/);
  assert.ok(knobs.indexOf('id="profile-knob"') < knobs.indexOf('id="tone-knob"'));
  const tuner = createTuner({ 'tuner.profile': 'violin' });
  assert.equal(tuner.knobProfiles.at(-1), 'violin');
  tuner.setProfile('chromatic');
  assert.equal(tuner.knobProfiles.at(-1), 'chromatic');
  tuner.resetAll();
  assert.equal(tuner.knobProfiles.at(-1), 'guitar');
});

for (const [profile, expected] of Object.entries(profiles)) {
  test(`${profile} uses its standard notes, octaves, frequencies and saved selection`, () => {
    const tuner = createTuner();
    tuner.setProfile(profile);
    const targets = tuner.getProfileTargets(profile);
    assert.deepEqual(Array.from(targets, target => target.noteName), expected.notes);
    assert.deepEqual(Array.from(targets, target => target.midi), expected.midi);
    targets.forEach((target, index) => {
      assert.ok(Math.abs(target.hz - 440 * 2 ** ((expected.midi[index] - 69) / 12)) < 1e-9);
      assert.equal(tuner.findNearestTargetIndexByMidi(targets, target.midi), index);
      assert.ok(help.includes(expected.notes.join(' ')));
    });
    assert.equal(tuner.element('profile-select').value, profile);
    assert.equal(tuner.element('chromatic-octave-input').disabled, true);
    assert.equal(tuner.getCurrentTarget(), null);
    tuner.setCurrentSelectedIndex(0);
    assert.equal(tuner.getCurrentTarget().noteName, expected.notes[0]);
    assert.equal(tuner.storage.get('tuner.profile'), profile);
    const restored = createTuner(Object.fromEntries(tuner.storage));
    assert.equal(restored.state.profile, profile);
    assert.equal(restored.getCurrentTarget(), null);
  });
}

test('Chromatic retains twelve semitones and its adjustable octave', () => {
  const tuner = createTuner();
  tuner.setProfile('chromatic');
  tuner.state.chromaticOctave = 5;
  const targets = tuner.getProfileTargets('chromatic');
  assert.equal(targets.length, 12);
  assert.equal(targets[0].noteName, 'C5');
  assert.equal(targets[11].noteName, 'B5');
  assert.equal(tuner.element('chromatic-octave-input').disabled, false);
});

test('all instrument frequencies follow the global A4 reference', () => {
  const tuner = createTuner({ 'global.a4_hz': '442' });
  for (const [profile, expected] of Object.entries(profiles)) {
    tuner.getProfileTargets(profile).forEach((target, index) => {
      assert.ok(Math.abs(target.hz - 442 * 2 ** ((expected.midi[index] - 69) / 12)) < 1e-9);
    });
  }
});

test('each instrument retains its own selected target until Reset clears every profile', () => {
  const tuner = createTuner();
  for (const profile of Object.keys(profiles)) {
    tuner.setProfile(profile);
    tuner.setCurrentSelectedIndex(1);
  }
  for (const [profile, expected] of Object.entries(profiles)) {
    tuner.setProfile(profile);
    assert.equal(tuner.getCurrentTarget().noteName, expected.notes[1]);
  }
  tuner.setProfile('chromatic');
  tuner.setCurrentSelectedIndex(4);
  tuner.resetAll();
  assert.equal(tuner.state.profile, 'guitar');
  assert.equal(tuner.state.chromaticIndex, -1);
  assert.equal(tuner.storage.get('tuner.profile'), 'guitar');
  for (const profile of Object.keys(profiles)) {
    assert.equal(tuner.state.selectedIndex[profile], -1);
    tuner.setProfile(profile);
    assert.equal(tuner.getCurrentTarget(), null);
  }
});

test('Tuner replaces target voices with shared fades without resetting Meters', async () => {
  const created = [];
  const released = [];
  const destination = {};
  const context = {};
  let meterUpdates = 0;
  let currentTarget = { hz: 82.407 };
  let resumeAudio;
  const audioReady = new Promise(resolve => { resumeAudio = resolve; });
  const tuner = vm.runInNewContext(`
    ${source.slice(source.indexOf('function replaceTargetTone('), source.indexOf('function setProfile('))}
    ({ startTargetTone, stopTargetTone, replaceTargetTone })
  `, {
    audioContext: context,
    targetToneVoice: null,
    targetToneRunning: false,
    targetToneFrequency: 0,
    targetToneRequest: 0,
    TARGET_TONE_FADE_SEC: 0.02,
    state: { toneType: 'sine' },
    getCurrentTarget: () => currentTarget,
    ensureAudioContext: () => audioReady,
    ensureToneMetersAnalyserNode: () => destination,
    updateToneVolume() {},
    updateMetersSourceBridge() { meterUpdates++; },
    console,
    window: {
      createSustainedToneVoice(options) {
        const voice = { tone: options.tone };
        created.push({ options, voice });
        return voice;
      },
      releaseSustainedToneVoice(options) { released.push(options); }
    }
  });

  const firstStart = tuner.startTargetTone();
  currentTarget = { hz: 110 };
  const secondStart = tuner.startTargetTone();
  resumeAudio();
  await Promise.all([firstStart, secondStart]);
  assert.equal(created.length, 1);
  assert.equal(created[0].options.frequency, 110);
  assert.equal(meterUpdates, 1);

  tuner.replaceTargetTone({ hz: 329.628 });
  tuner.replaceTargetTone({ hz: 329.628 });
  assert.equal(created.length, 2);
  assert.equal(created[1].options.frequency, 329.628);
  assert.equal(created[1].options.destinationNode, destination);
  assert.equal(released[0].voice, created[0].voice);
  assert.equal(released[0].releaseSec, created[1].options.attackSec);
  assert.equal(meterUpdates, 1);

  const lateStart = tuner.startTargetTone();
  tuner.stopTargetTone();
  await lateStart;
  assert.equal(created.length, 2);
  assert.equal(released[1].voice, created[1].voice);
});

for (const supportsHold of [true, false]) {
  test(`shared sustained release anchors the live gain and reaches silence (hold: ${supportsHold})`, () => {
    const audio = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
    const window = {};
    vm.runInNewContext(audio, { window });
    const events = [];
    const gain = {
      value: 0.25,
      cancelScheduledValues(time) { events.push(['cancel', time]); this.value = 1; },
      setValueAtTime(value, time) { events.push(['anchor', value, time]); },
      linearRampToValueAtTime(value, time) { events.push(['ramp', value, time]); }
    };
    if (supportsHold) gain.cancelAndHoldAtTime = time => events.push(['hold', time]);
    const voice = {
      gainNode: { gain, disconnect() { events.push('gain disconnected'); } },
      oscillator: {
        stop(time) { events.push(['stop', time]); },
        disconnect() { events.push('oscillator disconnected'); }
      }
    };
    window.releaseSustainedToneVoice({ audioContext: { currentTime: 1 }, voice, releaseSec: 0.02 });
    assert.deepEqual(events, [[supportsHold ? 'hold' : 'cancel', 1], ['anchor', 0.25, 1], ['ramp', 0, 1.02], ['stop', 1.03]]);
    voice.oscillator.onended();
    assert.deepEqual(events.slice(-2), ['oscillator disconnected', 'gain disconnected']);
  });
}

test('Play advances every 10 seconds, wraps, and stops advancing without stopping sound', () => {
  let index = -1;
  let timerId = 0;
  const timers = new Map();
  const cancelled = [];
  const selections = [];
  const playButton = {
    classList: { toggle() {} },
    setAttribute(name, value) { this[name] = value; }
  };
  const tuner = vm.runInNewContext(`
    ${source.slice(source.indexOf('function updateTargetPlayButton('), source.indexOf('function clamp('))}
    ({ toggleTargetSequence, selectNextTarget, scheduleNextTarget })
  `, {
    state: { profile: 'guitar' },
    targetSequenceRunning: false,
    targetSequenceTimer: null,
    targetPlayButton: playButton,
    TARGET_NOTE_DURATION_MS: Number(source.match(/const TARGET_NOTE_DURATION_MS = (\d+)/)[1]),
    setTimeout(callback, ms) { assert.equal(ms, 10000); timers.set(++timerId, callback); return timerId; },
    clearTimeout(id) { if (id !== null) cancelled.push(id); timers.delete(id); },
    getCurrentSelectedIndex: () => index,
    getProfileTargets: () => Array(2),
    selectTarget(next) { index = next; selections.push(next); tuner.scheduleNextTarget(); }
  });

  tuner.toggleTargetSequence();
  assert.equal(playButton['aria-pressed'], 'true');
  timers.get(timerId)();
  timers.get(timerId)();
  tuner.selectNextTarget();
  assert.deepEqual(selections, [0, 1, 0, 1]);
  assert.equal(timers.size, 1);
  tuner.toggleTargetSequence();
  assert.equal(playButton['aria-pressed'], 'false');
  assert.equal(timers.size, 0);
  assert.deepEqual(cancelled, [1, 2, 3, 4]);
  assert.equal(index, 1);
  assert.match(help, /Advances through the current profile every 10 seconds/);
});
