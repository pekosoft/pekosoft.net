const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const storageSource = fs.readFileSync(require.resolve('../js/recording_playlist_store.js'), 'utf8');
const source = fs.readFileSync(require.resolve('../js/piano.js'), 'utf8');
const savedNotes = [
  { note: 'C4', type: 'start', timestamp: 0 },
  { note: 'C4', type: 'stop', timestamp: 200 }
];
const plain = value => JSON.parse(JSON.stringify(value));

function createPiano(saved = {}) {
  const storage = new Map(Object.entries(saved));
  const guide = [];
  const context = vm.createContext({
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
    document: { documentElement: {}, addEventListener() {}, getElementById: () => ({ classList: { remove() {} } }) },
    window: {
      playTransientSound({ when, pitchRatio, tone }) {
        guide.push({ when, pitchRatio, tone });
        return { stopNode: { stop() {}, addEventListener() {} } };
      }
    },
    localStorage: {
      get length() { return storage.size; },
      key: index => [...storage.keys()][index] ?? null,
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    clearTimeout() {},
    setTimeout: () => 1
  });
  vm.runInContext(storageSource, context);
  vm.runInContext(source + '\nglobalThis.PianoClass = Piano;', context);
  const piano = Object.assign(Object.create(context.PianoClass.prototype), {
    audioContext: { currentTime: 10, resume: async () => {} },
    activeOscillators: new Map(),
    guideSources: new Set(),
    recordingNotesHeld: new Set(),
    countInEndTime: null,
    isRecording: false,
    countIn: 1,
    bpm: 120,
    toneType: 'sine',
    recordings: [],
    selectedRecordingIndex: -1,
    recordedNotes: [],
    keysByNote: new Map([['C4', { midi: 60 }], ['E4', { midi: 64 }]]),
    recordingStatus: {},
    syncRecordingControls() {},
    updateRecordingText() {},
    renderPlaylist() {}
  });
  return { piano, storage, guide, context };
}

test('Count-in uses four accented beats at selected BPM without capturing lead-in clicks', () => {
  const { piano, guide } = createPiano();
  piano.startRecording();
  assert.equal(piano.isRecording, false);
  for (const time of [10.5, 11, 11.5, 12]) {
    piano.audioContext.currentTime = time;
    piano.scheduleGuide();
  }
  assert.equal(piano.isRecording, false);
  piano.audioContext.currentTime = 12.04;
  piano.scheduleGuide();
  assert.equal(piano.isRecording, true);
  assert.equal(piano.recordStartTime, 12.03);
  assert.deepEqual(guide, [
    { when: 10.03, pitchRatio: 1.5, tone: 'click' }, { when: 10.53, pitchRatio: 1, tone: 'click' },
    { when: 11.03, pitchRatio: 1, tone: 'click' }, { when: 11.53, pitchRatio: 1, tone: 'click' }
  ]);
  assert.equal(piano.recordedNotes.length, 0);
  assert.equal(piano.guideTimer, null);
});

test('Piano guide follows Settings Beat without restarting Count-in', () => {
  const { piano, guide, context } = createPiano();
  context.window.getDefaultBeatSound = () => 'kick';
  piano.startRecording();
  context.window.getDefaultBeatSound = () => 'triangle';
  piano.audioContext.currentTime = 10.5;
  piano.scheduleGuide();
  assert.deepEqual(guide, [
    { when: 10.03, pitchRatio: 1.5, tone: 'kick' },
    { when: 10.53, pitchRatio: 1, tone: 'triangle' }
  ]);
  assert.equal(piano.recordedNotes.length, 0);
});

test('A new take appends, closes held notes, and survives reload without overwriting earlier takes', () => {
  const { piano, storage } = createPiano({ 'piano.recording': JSON.stringify(savedNotes) });
  piano.restorePlaylist();
  assert.deepEqual(plain(piano.recordedNotes), savedNotes);
  assert.equal(storage.has('piano.recording'), false);
  piano.countIn = 0;
  piano.bpm = 90;
  piano.startRecording();
  piano.recordingNotesHeld.add('E4');
  piano.captureNote('E4', 'start');
  piano.audioContext.currentTime += 0.25;
  piano.stopRecording();
  const saved = plain(piano.playlistStore.read());
  assert.equal(piano.playlistStore.readSelection().id, saved.recordings[1].id);
  assert.deepEqual(saved.recordings[0].notes, savedNotes);
  assert.equal(saved.recordings[1].bpm, 90);
  assert.deepEqual(saved.recordings[1].notes, [
    { note: 'E4', type: 'start', timestamp: 0 },
    { note: 'E4', type: 'stop', timestamp: 250 }
  ]);
  const reloaded = createPiano(Object.fromEntries(storage)).piano;
  reloaded.restorePlaylist();
  assert.deepEqual(plain(reloaded.recordedNotes), saved.recordings[1].notes);
});

test('Empty recording does not discard the selected take or add an empty row', () => {
  const { piano } = createPiano({ 'piano.recording': JSON.stringify(savedNotes) });
  piano.restorePlaylist();
  piano.countIn = 0;
  piano.startRecording();
  piano.stopRecording();
  assert.equal(piano.recordings.length, 1);
  assert.equal(piano.selectedRecordingIndex, 0);
  assert.deepEqual(plain(piano.recordedNotes), savedNotes);
});

test('Recording announcements preserve active count-in and follow transport state', () => {
  const { piano } = createPiano();
  piano.updateRecordingStatus();
  assert.equal(piano.recordingStatus.textContent, 'Ready');
  piano.recordingStatus.textContent = 'Count-in: 1 / 4 beats';
  piano.countInEndTime = 12;
  piano.updateRecordingStatus();
  assert.equal(piano.recordingStatus.textContent, 'Count-in: 1 / 4 beats');
  piano.countInEndTime = null;
  piano.isRecording = true;
  piano.updateRecordingStatus();
  assert.equal(piano.recordingStatus.textContent, 'Recording');
  piano.isRecording = false;
  piano.isPlaying = true;
  piano.updateRecordingStatus();
  assert.equal(piano.recordingStatus.textContent, 'Playing');
  piano.isPlaying = false;
  piano.updateRecordingStatus();
  assert.equal(piano.recordingStatus.textContent, 'Ready');
});

test('Piano follows global A4 for all key frequencies, including a held note on retuning', () => {
  const { piano, storage, context } = createPiano({ 'global.a4_hz': '432' });
  piano.keys = piano.createPianoKeys(50, 35);
  piano.keysByNote = new Map(piano.keys.map(key => [key.note, key]));
  assert.equal(piano.keysByNote.get('A4').freq, 432);
  assert.equal(piano.keysByNote.get('A5').freq, 864);
  assert.equal(piano.keysByNote.get('C4').freq.toFixed(3), '256.869');
  const scheduled = [];
  const display = {};
  context.document.getElementById = () => display;
  piano.lastNotePlayed = 'A4';
  piano.activeOscillators.set('A4', { frequency: {
    cancelScheduledValues: time => scheduled.push(['cancel', time]),
    setTargetAtTime: (hz, time) => scheduled.push(['target', hz, time])
  } });
  storage.set('global.a4_hz', '444');
  piano.updateTuning();
  assert.equal(display.value, '444.000');
  assert.equal(piano.keysByNote.get('A4').freq, 444);
  assert.deepEqual(scheduled, [['cancel', 10], ['target', 444, 10]]);
  storage.delete('global.a4_hz');
  piano.updateTuning();
  assert.equal(display.value, '440.000');
});

test('Working Piano BPM follows the global default, including limits and fallback', () => {
  const { context, storage } = createPiano({ 'global.default_bpm': '75' });
  assert.equal(context.getPianoDefaultBpm(120), 75);
  storage.set('global.default_bpm', '1000');
  assert.equal(context.getPianoDefaultBpm(120), 320);
  storage.set('global.default_bpm', '5');
  assert.equal(context.getPianoDefaultBpm(120), 30);
  storage.delete('global.default_bpm');
  assert.equal(context.getPianoDefaultBpm(96), 96);
  assert.equal(context.getPianoDefaultBpm(), 120);
});

test('Changing global BPM during Count-in and recording preserves timing and take metadata', () => {
  const { piano, storage } = createPiano({ 'global.default_bpm': '75' });
  piano.restorePlaylist();
  piano.applyGlobalBpm(75);
  assert.equal(piano.bpm, 75);
  piano.startRecording();
  const expectedStart = 10.03 + 4 * 60 / 75;
  assert.equal(piano.countInEndTime, expectedStart);
  piano.applyGlobalBpm(90);
  assert.equal(piano.bpm, 75);
  assert.equal(piano.countInEndTime, expectedStart);
  piano.audioContext.currentTime = expectedStart + 0.01;
  piano.advanceCountIn(piano.audioContext.currentTime);
  piano.recordingNotesHeld.add('C4');
  piano.captureNote('C4', 'start');
  piano.audioContext.currentTime += 0.2;
  piano.stopRecording();
  assert.equal(piano.bpm, 90);
  assert.equal(piano.recordings[0].bpm, 75);
  assert.deepEqual(plain(piano.recordings[0].notes), [
    { note: 'C4', type: 'start', timestamp: 10 },
    { note: 'C4', type: 'stop', timestamp: 210 }
  ]);
  assert.equal(JSON.parse(storage.get('piano.settings')).bpm, 90);
});

test('Global guide tempo updates during playback never shift recorded note timestamps', () => {
  const { piano } = createPiano();
  piano.recordedNotes = savedNotes.map(note => ({ ...note }));
  piano.recordings = [{ id: 'existing', bpm: 120, notes: savedNotes }];
  piano.selectedRecordingIndex = 0;
  piano.isPlaying = true;
  piano.metronomeOn = true;
  piano.playStartTime = piano.playGuideOrigin = 5;
  let resynced = false;
  piano.syncGuideToTransport = () => { resynced = true; };
  piano.applyGlobalBpm(96);
  assert.ok(resynced);
  assert.equal(piano.bpm, 96);
  assert.equal(piano.playStartTime, 5);
  assert.equal(piano.recordings[0].bpm, 120);
  assert.deepEqual(plain(piano.recordedNotes), savedNotes);
});
