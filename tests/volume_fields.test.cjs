const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const read = filename => fs.readFileSync(path.join(__dirname, '..', filename), 'utf8');
const modules = read('js/modules.js');
const bindingSource = modules.slice(modules.indexOf('const linkedRangeFields'), modules.indexOf('const moduleConfig'));

test('numeric Volume fields use existing sliders and their authored limits and defaults', () => {
  const tools = [
    'audio_player', 'bpm_calculator', 'bpm_circle', 'bpm_curve', 'circle_of_fifths', 'drum_machine',
    'metronome', 'piano', 'tap_pad', 'tuner', 'turntable'
  ];

  for (const tool of tools) {
    const markup = read(`tools/${tool}.php`);
    const slugs = tool === 'bpm_curve' ? ['beat-volume', 'tone-volume'] : ['volume'];
    for (const name of slugs) {
      const field = markup.match(new RegExp('<input[^>]*id="' + name + '-value"[^>]*>'))?.[0];
      const slider = markup.match(new RegExp('<input[^>]*id="' + name + '-slider"[^>]*>'))?.[0];
      assert.ok(field && slider, tool + '.' + name);
      assert.match(field, /type="number"/);
      assert.match(field, new RegExp('data-range-value="' + name + '-slider"'));
      assert.match(markup, new RegExp('<label for="' + name + '-value"[^>]*>[^<]*volume:', 'i'));
      for (const attr of ['min', 'max', 'value']) {
        const pattern = new RegExp('\\s' + attr + '="([^"]+)"');
        assert.equal(field.match(pattern)?.[1], slider.match(pattern)?.[1]);
      }
    }
  }

  assert.match(read('tools/video_player.php'), /\/audio_player\.php/);
});

test('linked field uses existing slider input once and mirrors moves, restores and resets', () => {
  const field = Object.assign(new EventTarget(), { dataset: { rangeValue: 'volume-slider' }, value: '100' });
  Object.defineProperty(field, 'valueAsNumber', { get() { return this.value === '' ? NaN : Number(this.value); } });
  const slider = Object.assign(new EventTarget(), { type: 'range' });
  let rangeValue = '25';
  Object.defineProperty(slider, 'value', {
    get() { return rangeValue; },
    set(next) { rangeValue = String(Math.max(0, Math.min(100, Math.round(Number(next))))); }
  });
  const document = Object.assign(new EventTarget(), {
    querySelectorAll: () => [field],
    getElementById: id => id === 'volume-slider' ? slider : null
  });
  const window = {};
  vm.runInNewContext(bindingSource, { window, document, Event });
  const calls = [];
  slider.addEventListener('input', () => {
    calls.push(Number(slider.value));
    window.syncLinkedRangeField(slider);
  });
  document.dispatchEvent(new Event('DOMContentLoaded'));
  assert.equal(field.value, '25');

  field.value = '';
  field.dispatchEvent(new Event('input'));
  assert.deepEqual(calls, []);
  field.value = '0';
  field.dispatchEvent(new Event('input'));
  assert.deepEqual(calls, [0]);
  assert.equal(slider.value, '0');

  field.value = '123';
  field.dispatchEvent(new Event('input'));
  assert.deepEqual(calls, [0, 100]);
  assert.equal(field.value, '123');
  field.dispatchEvent(new Event('blur'));
  assert.equal(field.value, '100');

  slider.value = '40';
  slider.dispatchEvent(new Event('input'));
  assert.equal(field.value, '40');
  slider.value = '80';
  window.syncLinkedRangeField(slider);
  assert.equal(field.value, '80');
  assert.deepEqual(calls, [0, 100, 40]);
});
