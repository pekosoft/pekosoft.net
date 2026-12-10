const assert = require('node:assert/strict');
const fs = require('node:fs');
const { webcrypto } = require('node:crypto');
const { File } = require('node:buffer');
const test = require('node:test');
const vm = require('node:vm');
const script = fs.readFileSync(require.resolve('../js/audio_handoff.js'), 'utf8');
const origin = 'https://pekosoft.net';

function makeWindow(extra = {}) {
  const listeners = new Map();
  const window = {
    location: { origin, hash: '', pathname: '/audio_player', search: '' },
    history: { replaceState() {} },
    crypto: webcrypto,
    setTimeout: () => 1,
    clearTimeout() {},
    addEventListener: (type, listener) => listeners.set(type, listener),
    removeEventListener: (type, listener) => {
      if (listeners.get(type) === listener) listeners.delete(type);
    },
    emit: (type, event) => listeners.get(type)?.(event),
    ...extra
  };
  vm.runInNewContext(script, { window, File, console });
  return window;
}

test('handoff sender waits for its own same-origin tab before sending audio once', async () => {
  const posted = [];
  const target = { closed: false, postMessage: (...message) => posted.push(message) };
  let url;
  const window = makeWindow({ open: path => { url = path; return target; } });
  const file = new File(['audio'], 'Piano.wav', { type: 'audio/wav' });
  window.AudioHandoff.open(() => file);
  assert.match(url, /^\/audio_player#open-recording=[a-f0-9]{32}$/);
  const token = url.split('=')[1];
  const ready = { scope: 'audio-player-handoff', token, kind: 'ready' };
  await new Promise(resolve => setImmediate(resolve));
  window.emit('message', { origin: 'https://other.example', source: target, data: ready });
  window.emit('message', { origin, source: {}, data: ready });
  window.emit('message', { origin, source: target, data: { ...ready, token: 'wrong' } });
  assert.equal(posted.length, 0);
  window.emit('message', { origin, source: target, data: ready });
  window.emit('message', { origin, source: target, data: ready });
  assert.equal(posted.length, 1);
  assert.equal(posted[0][0].file, file);
  assert.equal(posted[0][1], origin);
});

test('Audio Player accepts a single file from the originating tab and strips the token', () => {
  const token = 'a'.repeat(32);
  const messages = [];
  const opener = { postMessage: (...message) => messages.push(message) };
  const paths = [];
  const window = makeWindow({
    opener,
    location: { origin, hash: '#open-recording=' + token, pathname: '/audio_player', search: '' },
    history: { replaceState: (_state, _title, path) => paths.push(path) }
  });
  const received = [];
  const status = [];
  window.AudioHandoff.receive(file => received.push(file), message => status.push(message));
  assert.deepEqual(paths, ['/audio_player']);
  assert.equal(messages[0][0].kind, 'ready');
  const file = new File(['audio'], 'Drum Machine.wav', { type: 'audio/wav' });
  const data = { scope: 'audio-player-handoff', token, kind: 'file', file };
  window.emit('message', { source: {}, origin, data });
  assert.equal(received.length, 0);
  window.emit('message', { source: opener, origin, data });
  window.emit('message', { source: opener, origin, data });
  assert.deepEqual(received, [file]);
  assert.equal(status.at(-1), '');
});
