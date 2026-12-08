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
