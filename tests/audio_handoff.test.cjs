const assert = require('node:assert/strict');
const fs = require('node:fs');
const { webcrypto } = require('node:crypto');
const { Blob, File } = require('node:buffer');
const test = require('node:test');
const vm = require('node:vm');
const script = fs.readFileSync(require.resolve('../js/audio_handoff.js'), 'utf8');

function memoryDatabase(entries) {
  return {
    open() {
      const request = {};
      queueMicrotask(() => {
        request.result = {
          close() {},
          transaction() {
            const tx = {};
            let pending = 0;
            const schedule = (work) => {
              pending++;
              queueMicrotask(() => {
                work();
                if (--pending === 0) tx.oncomplete();
              });
            };
            tx.objectStore = () => ({
              put(value, key) { schedule(() => entries.set(key, value)); },
              get(key) {
                const result = {};
                schedule(() => { result.result = entries.get(key); result.onsuccess(); });
                return result;
              },
              delete(key) { schedule(() => entries.delete(key)); },
              openCursor() {
                const result = {};
                const rows = [...entries];
                function advance() {
                  schedule(() => {
                    const row = rows.shift();
                    result.result = row ? { value: row[1], delete: () => entries.delete(row[0]), continue: advance } : null;
                    result.onsuccess();
                  });
                }
                advance();
                return result;
              }
            });
            return tx;
          }
        };
        request.onsuccess();
      });
      return request;
    }
  };
}

function setup(hash = '', entries = new Map()) {
  const urls = [];
  const replaced = [];
  const alerts = [];
  const window = {
    location: { hash, pathname: '/audio_player', search: '', assign: url => urls.push(url) },
    history: { replaceState: (_state, _title, path) => replaced.push(path) },
    indexedDB: memoryDatabase(entries),
    crypto: webcrypto,
    alert: message => alerts.push(message),
    addEventListener() {},
    removeEventListener() {}
  };
  vm.runInNewContext(script, { window, Blob, File, console: { error() {} } });
  return { window, urls, replaced, alerts, entries, handoff: window.AudioHandoff };
}

test('handoff saves local audio before same-tab navigation and consumes it only once', async () => {
  const file = new File(['audio'], 'Piano.wav', { type: 'audio/wav' });
  const source = setup();
  source.entries.set('old', { expiresAt: Date.now() - 1 });
  await source.handoff.open(() => file);
  assert.match(source.urls[0], /^\/audio_player#open-recording=[a-f0-9]{32}$/);
  assert.equal(source.entries.size, 1);
  const hash = '#' + source.urls[0].split('#')[1];
  const receiver = setup(hash, source.entries);
  const received = [];
  const status = [];
  await receiver.handoff.receive(file => received.push(file), message => status.push(message));
  assert.deepEqual(receiver.replaced, ['/audio_player']);
  assert.deepEqual(received, [file]);
  assert.equal(receiver.entries.size, 0);
  assert.equal(status.at(-1), '');
  await receiver.handoff.receive(file => received.push(file), message => status.push(message));
  assert.equal(received.length, 1);
  assert.match(status.at(-1), /expired/);
});

test('a canceled handoff cleans up the file and stays in the source tool', async () => {
  const source = setup();
  const file = new File(['edited audio'], 'Edited video.wav', { type: 'audio/wav' });
  await source.handoff.open(() => file, { canLeave: () => false });
  assert.equal(source.entries.size, 0);
  assert.deepEqual(source.urls, []);
  assert.deepEqual(source.alerts, []);
});

test('handoff storage failure leaves the source tool open', async () => {
  const source = setup();
  source.window.indexedDB.open = () => { throw new Error('Storage unavailable'); };
  const file = new File(['audio'], 'Drum Machine.wav', { type: 'audio/wav' });
  await source.handoff.open(() => file);
  assert.equal(source.entries.size, 0);
  assert.deepEqual(source.urls, []);
  assert.match(source.alerts[0], /original is unchanged/);
});

test('handoff carries Loop on only when requested by the source tool', async () => {
  const file = new File(['audio'], 'Guitar E.wav', { type: 'audio/wav' });
  for (const loop of [true, false, undefined, 'false']) {
    const source = setup();
    await source.handoff.open(() => file, { loop });
    const receiver = setup('#' + source.urls[0].split('#')[1], source.entries);
    let received;
    await receiver.handoff.receive((audio, options) => { received = [audio, options.loop]; }, () => {});
    assert.deepEqual(received, [file, loop === true]);
  }
});
