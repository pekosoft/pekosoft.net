const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'js', 'settings.js'), 'utf8');
const tools = ['metronome', 'tap_pad', 'bpm_calculator', 'bpm_circle', 'bpm_curve'];

test('Global Beat updates an open tool’s Beat menu and knob readout', () => {
  let tone = 'hat';
  const toolBeat = { value: 'square' };
  const defaultBeat = {
    value: 'click',
    get selectedIndex() { return ['click', 'hat', 'sticks', 'piano'].indexOf(this.value); },
    options: ['Click', 'Hi-hat', 'Sticks', 'Piano'].map(textContent => ({ textContent })),
  };
  const attributes = new Map();
  const defaultBeatKnob = { setAttribute: (key, value) => attributes.set(key, value) };
  const context = vm.createContext({
    document: { getElementById: id => id === 'beat-sound-type' ? toolBeat : null },
    window: { getDefaultBeatSound: () => tone },
    settings: { defaultBeat, defaultBeatKnob },
    updateDefaultBeatAngle() {},
  });

  const start = source.indexOf('  function syncDefaultBeat()');
  const end = source.indexOf('  function initDefaultBeatKnob()', start);
  assert.ok(start >= 0 && end > start);
  vm.runInContext(source.slice(start, end), context);
  context.syncDefaultBeat();
  assert.equal(toolBeat.value, 'hat');
  assert.equal(defaultBeat.value, 'hat');
  assert.equal(attributes.get('aria-valuetext'), 'Hi-hat');

  tone = 'sticks';
  context.syncDefaultBeat();
  assert.equal(toolBeat.value, 'sticks');
  assert.equal(defaultBeat.value, 'sticks');
  assert.equal(attributes.get('aria-valuetext'), 'Sticks');

  toolBeat.value = 'click';
  tone = 'piano';
  context.syncDefaultBeat();
  assert.equal(toolBeat.value, 'piano');
  assert.equal(defaultBeat.value, 'piano');
  assert.equal(attributes.get('aria-valuetext'), 'Piano');
});

test('tool Beat menus only use the shared list of real sounds', () => {
  assert.match(fs.readFileSync(path.join(root, 'elements', 'beat.php'), 'utf8'), /'sticks'\s*=>\s*'Sticks'/);
  for (const tool of tools) {
    const markup = fs.readFileSync(path.join(root, 'tools', `${tool}.php`), 'utf8');
    const options = markup.match(/<select id="beat-sound-type">([\s\S]*?)<\/select>/)?.[1];
    assert.ok(options?.includes('/elements/beat.php'), tool);
    assert.doesNotMatch(options, /<option|selectedBeatSound/, tool);
  }
});
