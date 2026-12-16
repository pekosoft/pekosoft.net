const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const render = release => execFileSync('php', ['-r', `
  $_SERVER['DOCUMENT_ROOT'] = $argv[1];
  $_SERVER['REQUEST_URI'] = '/help?t=' . $argv[2];
  $_SERVER['SCRIPT_NAME'] = '/help.php';
  $_SERVER['REQUEST_METHOD'] = 'GET';
  $_GET['t'] = $argv[2];
  require $argv[1] . '/help.php';`, root, release], { encoding: 'utf8' });

const links = html => [...(html.match(/<nav class="help-section-links border"[^>]*>(.*?)<\/nav>/s)?.[1] ?? '')
  .matchAll(/<a href="#([^"]+)"><svg class="icons" aria-hidden="true" focusable="false"><use href="([^"]+)"><\/use><\/svg>([^<]+)<\/a>/g)]
  .map(([, id, icon, text]) => [id, text, icon]);

test('tool Help lists the section rows directly after General, in reading order', () => {
  const help = render('speech');
  assert.match(help, /<h1>General<\/h1>[\s\S]+?<\/div>\s*<\/div>\s*<nav class="help-section-links border" /);
  assert.doesNotMatch(help, /<strong>Sections:<\/strong>/);
  assert.deepEqual(links(help), [
    ['help-section-instrument', 'Instrument', '/icons.svg#tool'],
    ['help-section-controls', 'Controls', '/icons.svg#controls'],
    ['help-section-playlist', 'Playlist', '/icons.svg#view_list']
  ]);
  for (const [id] of links(help)) {
    assert.match(help, new RegExp(`<div class="feature-row module" id="${id}" tabindex="-1">`));
  }
});

test('General Help lists non-module sections and Help with no sections omits links', () => {
  const general = links(render('index')).map(([, text]) => text);
  for (const name of ['Pages', 'Modules', 'Elements', 'Settings', 'Notes']) assert.ok(general.includes(name), name);
  assert.doesNotMatch(render('beta'), /help-section-links/);
});

test('section links ignore hidden rows and disambiguate repeated escaped headings', () => {
  const input = `<div class="feature-row border"><h1>General</h1></div>
  <div class="feature-row module" hidden><h1>Hidden</h1></div>
  <div class="feature-row module"><h1>Speed &amp; pitch</h1></div>
  <div class="feature-row module"><svg class="standard-image-help"><use href="/icons.svg?v=123#pitch" /></svg><h1>Speed &amp; pitch <span class="object">module</span></h1></div>
  <div class="feature-row border"><h1>Not a section</h1></div>`;
  const html = execFileSync('php', ['-r',
    "require $argv[1] . '/elements/help_sections.php'; echo addHelpSectionLinks($argv[2]);",
    root, input], { encoding: 'utf8' });
  assert.deepEqual(links(html), [
    ['help-section-speed-pitch', 'Speed &amp; pitch', '/icons.svg#asterisk'],
    ['help-section-speed-pitch-2', 'Speed &amp; pitch', '/icons.svg?v=123#pitch']
  ]);
});

test('overview Help links every tool in landing-page order', () => {
  for (const release of ['index', 'beta']) {
    const landing = execFileSync('php', ['-r', `
      $_SERVER['DOCUMENT_ROOT'] = $argv[1];
      $_SERVER['REQUEST_URI'] = $argv[2] === 'index' ? '/' : '/beta';
      $_SERVER['SCRIPT_NAME'] = '/' . $argv[2] . '.php';
      $_SERVER['REQUEST_METHOD'] = 'GET';
      require $argv[1] . '/' . $argv[2] . '.php';`, root, release], { encoding: 'utf8' });
    const cards = [...landing.matchAll(/<h1><a href="(\/[a-z_]+)">([^<]+)<\/a><\/h1>/g)]
      .map(([, href, title]) => [href, title]);
    assert.ok(cards.length > 0);
    const help = render(release);
    const general = help.match(/<h1>General<\/h1>([\s\S]*?)<\/div>/)?.[1] ?? '';
    const toolLinks = [...general.matchAll(/<a href="(\/[a-z_]+)">([^<]+)<\/a>/g)]
      .map(([, href, name]) => [href, name]);
    assert.deepEqual(toolLinks, cards, release);
  }
});
