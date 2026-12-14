const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

test('authored control labels carry action tooltips across tools and Settings', () => {
  const root = path.join(__dirname, '..');
  const templates = fs.readdirSync(path.join(root, 'tools'))
    .filter(name => name.endsWith('.php')).map(name => 'tools/' + name);
  templates.push('elements/toc.php', 'contact.php');

  for (const file of templates) {
    const markup = fs.readFileSync(path.join(root, file), 'utf8')
      .replace(/<\?=\s*(.*?)\s*\?>/gs, '{$1}');
    for (const [tag] of markup.matchAll(/<label\b[^>]*>/gi)) {
      if (file === 'contact.php' && tag.includes('for="contact-website"')) continue; // Hidden honeypot.
      assert.match(tag, /\btitle="[^"]*[\p{L}][^"]*"/u, file + ': ' + tag);
    }
  }
});

test('knob tooltips match their captions and linked field labels', () => {
  const root = path.join(__dirname, '..');
  const templates = fs.readdirSync(path.join(root, 'tools'))
    .filter(name => name.endsWith('.php')).map(name => 'tools/' + name);
  for (const file of templates) {
    const markup = fs.readFileSync(path.join(root, file), 'utf8')
      .replace(/<\?=\s*(.*?)\s*\?>/gs, '{$1}');
    const titles = new Map([...markup.matchAll(/<label\b[^>]*\bfor="([^"]+)"[^>]*\btitle="([^"]+)"/g)]
      .map(([, field, title]) => [field, title]));
    for (const [tag, caption] of markup.matchAll(/(<button\b[^>]*\bclass="knob-control"[^>]*>)<\/button>\s*<span\b([^>]*)>/g)) {
      const title = tag.match(/\btitle="([^"]+)"/)?.[1];
      assert.ok(title, file + ': ' + tag);
      assert.doesNotMatch(title, /^(?:choose|set|select|adjust)\b/i, file);
      assert.equal(caption.match(/\btitle="([^"]+)"/)?.[1], title, file + ': ' + tag);
      const field = tag.match(/\baria-controls="([^"]+)"/)?.[1];
      if (field) assert.equal(titles.get(field), title, file + ': ' + field);
    }
  }
});
