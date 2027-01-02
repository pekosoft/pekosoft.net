const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const js = read('js/turntable.js');

test('Turntable Instrument toggle only changes housing visibility and updates guides', () => {
  const attrs = new Map([['aria-pressed', 'false']]);
  const buttonClasses = new Set(), stageClasses = new Set(), saved = new Map();
  let hidden = true, redraws = 0;
  const classList = classes => ({
    toggle(name, state) { if (state) classes.add(name); else classes.delete(name); }
  });
  const context = {
    turntableStage: { classList: classList(stageClasses) },
    turntableBody: { toggleAttribute(name, enabled) { assert.equal(name, 'hidden'); hidden = enabled; } },
    turntableBodyButton: {
      classList: classList(buttonClasses),
      getAttribute: name => attrs.get(name),
      setAttribute: (name, value) => attrs.set(name, value),
      addEventListener(type, handler) { this[type] = handler; }
    },
    localStorage: { setItem(key, value) { saved.set(key, value); } },
    drawDiameterGuides() { redraws++; }
  };
  vm.runInNewContext(js.slice(js.indexOf('function setTurntableBody('), js.indexOf('const instrumentDisplay =')), context);
  context.turntableBodyButton.click();
  assert.equal(hidden, false);
  assert.ok(stageClasses.has('body-on'));
  assert.ok(buttonClasses.has('button-on'));
  assert.equal(attrs.get('aria-pressed'), 'true');
  assert.equal(saved.get('turntable.instrument_body'), 'true');
  context.turntableBodyButton.click();
  assert.equal(hidden, true);
  assert.equal(stageClasses.size, 0);
  assert.equal(buttonClasses.size, 0);
  assert.equal(attrs.get('aria-pressed'), 'false');
  assert.equal(saved.get('turntable.instrument_body'), 'false');
  assert.equal(redraws, 2);
  context.setTurntableBody(true, false);
  assert.equal(saved.get('turntable.instrument_body'), 'false');
  assert.equal(hidden, false);
});

test('the stationary housing and record share a centered stage and explicit default', () => {
  const markup = read('tools/turntable.php');
  const css = read('css/turntable.css');
  const help = read('help/turntable.php');
  assert.match(markup, /class="turntable-stage">\s*<svg id="turntable-body"[^>]*aria-hidden="true"[^>]*hidden[\s\S]*?<\/svg>\s*<div class="turntable-wrapper" data-record-size="12">/);
  assert.match(markup, /id="instrument-turntable-button"[^>]*aria-pressed="false"[^>]*>[\s\S]*?<use href="\/icons.svg#turntable"\s*\/>[\s\S]*?<span class="button-text">Turntable<\/span>/);
  assert.match(css, /\.turntable-stage\s*\{[^}]*place-items:\s*center/);
  assert.match(css, /\.turntable-body\s*\{[^}]*fill:\s*var\(--grey1\)[^}]*z-index:\s*2[^}]*pointer-events:\s*none/);
  assert.match(markup, /<rect class="turntable-body-background" x="81\.92" y="66\.56" width="506\.08"/);
  assert.match(css, /\.turntable-body-background\s*\{[^}]*fill:\s*var\(--black\)/);
  assert.match(css, /\.diameter-guides\s*\{[^}]*z-index:\s*1/);
  assert.match(css, /\.turntable-wrapper\s*\{[^}]*z-index:\s*3/);
  assert.match(js, /setTurntableBody\(localStorage\.getItem\('turntable\.instrument_body'\) === 'true', false\)/);
  assert.match(js, /'turntable\.instrument_body',\s*'turntable\.hole_mode'/);
  assert.match(js, /setTurntableBody\(false, false\);\s*updateInstrumentGuides\(\);/);
  assert.match(help, /<h1>Turntable <span class="object">button<\/span><\/h1>[\s\S]*?Default: off\./);
});
