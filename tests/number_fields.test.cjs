const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'index.css'), 'utf8');

test('Firefox number fields hide native arrows at rest and reveal them on editable interaction', () => {
  assert.match(css, /@supports selector\(input::-moz-range-thumb\)\s*\{\s*input\[type="number"\]\s*\{\s*appearance: textfield;\s*\}\s*input\[type="number"\]:not\(\[readonly\], :disabled, \.knob-value\):is\(:hover, :focus\)\s*\{\s*appearance: auto;/);
});
