const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'output_volume.js'), 'utf8');

function createEnvironment(savedVolume) {
  const outputKey = 'global.output_volume';
  const window = new EventTarget();
  const storage = new Map(savedVolume === undefined ? [] : [[outputKey, savedVolume]]);
  vm.runInNewContext(source, { window, localStorage: { getItem: key => storage.get(key) ?? null } });
  function event(type, payload) {
    window.dispatchEvent(Object.assign(new Event(type), payload));
  }
  return { window, storage, outputKey, event };
}

class AudioContext extends EventTarget {
  state = 'running';
  currentTime = 4;
  destination = { connections: [] };
  outputs = [];

  createGain() {
    const changes = [];
    const gain = {
      value: 1,
      changes,
      cancelScheduledValues(time) { changes.push({ time }); },
      setTargetAtTime(value, time, fade) { changes.push({ value, time, fade }); }
    };
    const output = {
      gain,
      connect(destination) { destination.connections.push(this); }
    };
    this.outputs.push(output);
    return output;
  }

  close() {
    this.state = 'closed';
    this.dispatchEvent(new Event('statechange'));
  }
}

test('speaker volume defaults to unity, preserves a stored zero and uses one stage per context', () => {
  for (const [value, level] of [[undefined, 1], ['no', 1], ['0', 0], ['25', 0.25], ['120', 1]]) {
    const { window } = createEnvironment(value);
    const context = new AudioContext();
    const output = window.getOutputDestination(context);
    assert.deepEqual(context.destination.connections, [output]);
    assert.equal(output.gain.value, level);
    assert.equal(window.getOutputDestination(context), output);
    assert.equal(context.outputs.length, 1);
  }
});

test('the active speaker gain follows Settings and cross-tab changes without duplicate fades', () => {
  const { window, storage, outputKey, event } = createEnvironment();
  const context = new AudioContext();
  const output = window.getOutputDestination(context);

  storage.set(outputKey, '50');
  event('pekosoft:global-defaults-change', { detail: { changed: 'beat' } });
  assert.deepEqual(output.gain.changes, []);
  event('pekosoft:global-defaults-change', { detail: { changed: 'volume' } });
  event('storage', { key: outputKey });
  assert.deepEqual(output.gain.changes, [{ time: 4 }, { value: 0.5, time: 4, fade: 0.006 }]);
  storage.set(outputKey, '0');
  event('storage', { key: outputKey });
  assert.equal(output.gain.changes.at(-1).value, 0);
  storage.delete(outputKey);
  event('storage', { key: null });
  assert.equal(output.gain.changes.at(-1).value, 1);
  context.close();
  storage.set(outputKey, '12');
  event('storage', { key: outputKey });
  assert.equal(output.gain.changes.at(-1).value, 1);
});

test('suspended contexts pick up the latest level, while offline renders bypass it', () => {
  const { window, storage, outputKey, event } = createEnvironment('40');
  const context = new AudioContext();
  context.state = 'suspended';
  const output = window.getOutputDestination(context);
  storage.set(outputKey, '0');
  event('pekosoft:global-defaults-change', { detail: { changed: 'all' } });
  assert.equal(output.gain.value, 0);
  assert.deepEqual(output.gain.changes, []);

  const offline = new AudioContext();
  offline.startRendering = () => {};
  assert.equal(window.getOutputDestination(offline), offline.destination);
  assert.deepEqual(offline.outputs, []);
});

test('Notepad and Panel start speech at the same saved level as the speakers', () => {
  const { window, storage, outputKey, event } = createEnvironment('0');
  const speeches = [];
  const notices = [];
  const voiceA = { name: 'Local A', voiceURI: 'local-a', lang: 'en-US', localService: true };
  const voiceB = { name: 'Local B', voiceURI: 'local-b', lang: 'en-GB', localService: true };
  let availableVoices = [voiceA, voiceB];
  let cancellations = 0;
  class SpeechSynthesisUtterance {
    constructor(text) {
      this.text = text;
      this.volume = 1;
      this.rate = 1;
      this.pitch = 1;
    }
  }
  window.speechSynthesis = {
    getVoices: () => availableVoices,
    cancel() { cancellations++; },
    speak(utterance) { speeches.push(utterance); }
  };

  window.alert = message => notices.push(message);
  const index = fs.readFileSync(path.join(__dirname, '..', 'js', 'index.js'), 'utf8');
  const preference = index.slice(index.indexOf('window.SharedSpeechVoice ='), index.indexOf('function syncPekosoftViewport()'));
  const localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
  vm.runInNewContext(preference, { window, localStorage });
  assert.equal(window.SharedSpeechVoice.forReading(), undefined);
  const voiceKey = 'global.speech_voice';
  storage.set(voiceKey, JSON.stringify([voiceA.voiceURI, voiceA.name, voiceA.lang, voiceA.localService]));

  const notepad = fs.readFileSync(path.join(__dirname, '..', 'js', 'notepad.js'), 'utf8');
  const notepadStart = notepad.slice(notepad.indexOf('  function startSpeech()'), notepad.indexOf('  if (clearButton)', notepad.indexOf('  function startSpeech()')));
  const panel = fs.readFileSync(path.join(__dirname, '..', 'js', 'modules.js'), 'utf8');
  const panelStart = panel.slice(panel.indexOf('  const startSpeech = () =>'), panel.indexOf('  footers.forEach((footer, index)', panel.indexOf('  const startSpeech = () =>')));
  const makeContext = extra => vm.createContext({
    window, SpeechSynthesisUtterance, currentUtterance: null, setSpeechState() {}, ...extra
  });
  const notepadContext = makeContext({ textarea: { value: 'Read the note.' } });
  vm.runInContext(notepadStart + '\nstartSpeech();', notepadContext);
  assert.equal(speeches[0].volume, 0);
  assert.equal(speeches[0].rate, 1);
  assert.equal(speeches[0].pitch, 1);
  assert.equal(speeches[0].voice, voiceA);
  assert.equal(speeches[0].lang, 'en-US');

  window.SharedSpeechVoice.set(voiceA, {speed: 1.6, pitch: 0});
  storage.set(outputKey, '25');
  const panelContext = makeContext({
    textareas: [{ value: 'Read a long panel.' }],
    splitSpeechText: () => ['First part.', 'Second part.']
  });
  vm.runInContext(panelStart + '\nstartSpeech();', panelContext);
  assert.equal(speeches[1].volume, 0.25);
  storage.set(outputKey, '75');
  event('pekosoft:global-defaults-change', { detail: { changed: 'volume' } });
  assert.equal(speeches[1].volume, 0.25);
  assert.equal(cancellations, 1);
  assert.equal(speeches[1].voice, voiceA);
  assert.equal(speeches[1].rate, 1.6);
  assert.equal(speeches[1].pitch, 0);
  window.SharedSpeechVoice.set(voiceB, {speed: 0.75, pitch: 1.4});
  speeches[1].onend();
  assert.equal(speeches[2].volume, 0.25);
  assert.equal(speeches[2].voice, voiceA);
  assert.equal(speeches[2].rate, 1.6);
  assert.equal(speeches[2].pitch, 0);
  speeches[2].onend();
  vm.runInContext('startSpeech();', panelContext);
  assert.equal(speeches[3].volume, 0.75);
  assert.equal(speeches[3].voice, voiceB);
  assert.equal(speeches[3].lang, 'en-GB');
  assert.equal(speeches[3].rate, 0.75);
  assert.equal(speeches[3].pitch, 1.4);
  vm.runInContext('startSpeech();', notepadContext);
  assert.equal(speeches[4].volume, 0.75);
  assert.equal(speeches[4].voice, voiceB);
  assert.equal(speeches[4].rate, 0.75);
  assert.equal(speeches[4].pitch, 1.4);
  availableVoices = [voiceA, { ...voiceB, localService: false }];
  vm.runInContext('startSpeech();', notepadContext);
  vm.runInContext('startSpeech();', panelContext);
  assert.equal(speeches.length, 5);
  assert.equal(notices.length, 2);
  assert.match(notices[0], /unavailable/);
});
