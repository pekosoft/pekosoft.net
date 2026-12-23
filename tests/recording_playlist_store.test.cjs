const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/recording_playlist_store.js'), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
function harness(initial = {}, locks) {
  const data = new Map(Object.entries(initial));
  const localStorage = {
    get length() { return data.size; },
    key: i => [...data.keys()][i] ?? null,
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key)
  };
  const context = vm.createContext({ window: {}, localStorage, navigator: { locks }, console });
  vm.runInContext(source, context);
  const create = () => {
    const store = new context.window.RecordingPlaylistStore('piano.playlist',
      (value, index) => ({ ...value, id: value.id || `legacy_${index}` }), error => { throw error; });
    store.remember(store.read().recordings);
    return store;
  };
  return { create, data };
}

test('Independent saves and row selection never replace an unseen take', () => {
  const { create, data } = harness();
  const first = create(), second = create();
  const a = { id: 'a', name: 'Take A' }, b = { id: 'b', name: 'Take B' };
  first.save([a]);
  second.save([b]);
  const before = [...data].filter(([key]) => !key.endsWith('_selection'));
  first.saveSelection({ id: 'a' });
  assert.deepEqual([...data].filter(([key]) => !key.endsWith('_selection')), before);
  assert.deepEqual(plain(create().read().recordings), [a, b]);
  first.save([]);
  assert.deepEqual(plain(create().read().recordings), [b]);
});

test('Two edits of the same stored take keep both versions, without restoring a deleted ID', () => {
  const take = { id: 'take', name: 'Take', bpm: 120 };
  const { create } = harness({ 'piano.playlist': JSON.stringify({ recordings: [take] }) });
  const a = create(), b = create();
  a.save([{ ...take, bpm: 125 }]);
  b.save([{ ...take, bpm: 130 }]);
  const results = plain(create().read().recordings);
  assert.deepEqual(results.map(r => r.bpm).sort(), [125, 130]);
  assert.equal(results.find(r => r.id === 'take').bpm, 130);
  assert.equal(results.find(r => r.id !== 'take').name, 'Take (copy)');
  const c = create(), d = create();
  c.save(results.filter(r => r.id !== 'take'));
  d.save(results.map(r => r.id === 'take' ? { ...r, bpm: 140 } : r));
  const recovered = plain(create().read().recordings);
  assert.ok(!recovered.some(r => r.id === 'take'));
  assert.ok(recovered.some(r => r.bpm === 140));
});

test('A staged take survives a blocked lock and compaction never applies it twice', async () => {
  const queued = [];
  const { create, data } = harness({}, {
    request: (_key, callback) => new Promise(resolve => queued.push(() => { callback(); resolve(); }))
  });
  const a = create();
  const take = { id: 'a', name: 'Recording' };
  assert.equal(a.save([take]), true);
  const [{ key, value }] = [...data].filter(([key]) => key.includes('_write_')).map(([key, value]) => ({ key, value }));
  assert.deepEqual(plain(create().read().recordings), [take]);
  queued.shift()();
  assert.equal(data.has(key), false);
  // Emulate a crash after the shared data was written but before its journal was removed.
  data.set(key, value);
  assert.deepEqual(plain(create().read().recordings), [take]);
  await Promise.resolve();
});

test('Playlist metadata patches preserve other fields and do not revive deleted entries', () => {
  const audio = { id: 'a', name: 'Track A', duration: null, waveformPeaks: null };
  const { create } = harness({ 'piano.playlist': JSON.stringify([audio]) });
  const a = create(), b = create();
  a.stage([{ id: 'a', patch: { duration: 6 } }]);
  b.stage([{ id: 'a', patch: { waveformPeaks: [0.1, 0.5] } }]);
  assert.deepEqual(plain(create().read().recordings), [
    { ...audio, duration: 6, waveformPeaks: [0.1, 0.5] }
  ]);
  a.stage([{ id: 'a', value: null }]);
  b.stage([{ id: 'a', patch: { waveformPeaks: [0.2] } }]);
  assert.deepEqual(plain(create().read().recordings), []);
});

test('A stale reorder preserves entries not in the original ordering', () => {
  const { create } = harness();
  const a = create(), b = create();
  const add = id => ({ id, value: JSON.stringify({ id, name: id }) });
  a.stage([add('a'), add('b')]);
  b.stage([add('c')]);
  a.stage([add('d')]);
  b.stage([{ order: ['d', 'a', 'b'] }]);
  assert.deepEqual(plain(create().read().recordings).map(item => item.id), ['d', 'a', 'c', 'b']);
  a.stage([{ id: 'a', value: null }]);
  b.stage([{ order: ['b', 'a', 'd'] }]);
  assert.deepEqual(plain(create().read().recordings).map(item => item.id), ['b', 'c', 'd']);
});

test('Restoring a removed middle row preserves saved order and unrelated concurrent additions', () => {
  const a={id:'a',name:'A'},b={id:'b',name:'B'},c={id:'c',name:'C'},d={id:'d',name:'D'};
  const {create}=harness({'piano.playlist':JSON.stringify([a,b,c])});
  const local=create();
  local.save([a,c]);
  const other=create();
  other.save([a,c,d]);
  local.save([a,b,c],{preserveOrder:true});
  const restored=plain(create().read().recordings);
  assert.deepEqual(restored.filter(row=>row.id!=="d"),[a,b,c]);
  assert.ok(restored.some(row=>row.id==="d"));
});
