const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/guitar.js'), 'utf8');
const code = source.slice(source.indexOf('  function updateFretNumberVisibility()'), source.indexOf('  function updateRotation()'));

for (const portrait of [false, true]) {
  test('fret numbers adapt without moving fret tracks in ' + (portrait ? 'portrait' : 'landscape'), () => {
    let spacing = 16;
    const labels = Array.from({ length: 5 }, (_, i) => ({ dataset: { fretNumber: String(10 + i) }, style: {} }));
    let selected;
    const grid = {
      classList: { contains: key => key === 'show-rulers' || (key === 'rotated' && portrait) },
      querySelectorAll: () => labels
    };
    const document = { createRange: () => ({
      selectNodeContents: label => { selected = label; },
      getBoundingClientRect: () => {
        const start = (Number(selected.dataset.fretNumber) - 10) * spacing;
        return portrait ? { top: start, bottom: start + 20, left: 0, right: 25 }
          : { left: -start - 20, right: -start, top: 0, bottom: 25 };
      }
    }) };
    const run = () => vm.runInNewContext(code + '\nupdateFretNumberVisibility();', { grid, document });
    const visible = () => labels.filter(label => label.style.visibility !== 'hidden').map(label => label.dataset.fretNumber);
    run();
    assert.deepEqual(visible(), ['10', '12', '14']);
    // A one-pixel gap is enough to keep both 11 and 12.
    spacing = 21;
    run();
    assert.deepEqual(visible(), ['10', '11', '12', '13', '14']);
  });
}
