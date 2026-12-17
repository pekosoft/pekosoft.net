const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const css = fs.readFileSync(path.join(__dirname, '..', 'css', 'index.css'), 'utf8');

test('tool layouts reserve the fixed status bar height, not an extra footer row', () => {
  assert.match(css, /html\.modules-page body\s*\{\s*padding-bottom:\s*var\(--page-footer-space,\s*var\(--status-footer-height\)\);/);
  assert.match(css, /html\.modules-page\.layout-two-columns body\s*\{[^}]*padding:\s*114px 0 var\(--page-footer-space,\s*var\(--status-footer-height\)\);/);
  assert.match(css, /html\.modules-page body > \.footer-spacer\s*\{\s*display:\s*none;/);
  assert.match(css, /html\.modules-page body > \.container:not\(\.hidden\):not\(:has\(~ \.container:not\(\.hidden\)\)\)\s*\{\s*margin-bottom:\s*0;/);
  assert.match(css, /\.footer\s*\{[^}]*height:\s*var\(--status-footer-height\);/);
  assert.match(css, /:root\.footer-hidden\s*\{\s*--page-footer-space:\s*0px;/);
});
