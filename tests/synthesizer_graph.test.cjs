const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const sandbox = { window: {}, Float32Array };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'guitar_sound.js'), 'utf8'), sandbox);
const { createStringSample } = sandbox.window.PekoGuitarSound;
const context = {
  sampleRate: 48000,
  createBuffer(_channels, length) {
    const samples = new Float32Array(length);
    return { getChannelData: () => samples };
  }
};

function pluck(model, inspect) {
  return createStringSample(context, 52, 440, .15, model, inspect).getChannelData(0);
}

test('Guitar inspection keeps the unedited signal exact and exposes real partials', () => {
  for (const [model, count] of [['acoustic', 10], ['classical', 7], ['electric', 14], ['fuzz', 10]]) {
    const tracks = [];
    const inspect = {
      group: id => ({ id }),
      setting: (_group, _key, _name, value) => value,
      addSampleTrack: (name, samples) => tracks.push({ name, samples })
    };
    assert.deepEqual(pluck(model, inspect), pluck(model));
    assert.equal(tracks.length, count);
    assert.equal(tracks[0].name, 'Harmonic 1');
    assert.ok(tracks[0].samples.some(value => value !== 0));
    const original = inspect.setting;
    inspect.setting = (group, key, name, value) =>
      group.id === 'partial.1' && key === 'level' ? 0 : original(group, key, name, value);
    assert.notDeepEqual(pluck(model, inspect), pluck(model));
    assert.ok(tracks[count].samples.every(value => value === 0));
  }
});
