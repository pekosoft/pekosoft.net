const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');

function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'pekosoft-stats-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function report(month, unique, visits, pages) {
  return `AWSTATS DATA FILE 8.0\nBEGIN_GENERAL 3\nLastUpdate ${month}28135227 1 0 1 0 0\nTotalVisits ${visits}\nTotalUnique ${unique}\nEND_GENERAL\nBEGIN_DAY 2\n${month}01 ${pages - 10} 999 1000 ${visits - 1}\n${month}02 10 99 100 1\nEND_DAY\nBEGIN_VISITOR 1\n192.0.2.15 8 11 999\nEND_VISITOR\n`;
}
function read(directory) {
  return JSON.parse(execFileSync('php', ['-r', 'require $argv[1]; echo json_encode(readPekosoftStats($argv[2]));', path.join(root, 'elements/stats_data.php'), directory], { encoding: 'utf8' }));
}
test('Reads canonical current and archived HTTPS reports without combining a migration month or exposing visitor details', t => {
  const directory = fixture(t);
  fs.writeFileSync(path.join(directory, 'awstats122025.pekosoft.net.peko.net.txt'), report('202512', 757, 1129, 27985));
  fs.writeFileSync(path.join(directory, 'awstats112025.pekosoft.net.peko.net.txt'), report('202511', 549, 837, 5423));
  fs.writeFileSync(path.join(directory, 'awstats122025.other.net.txt'), report('202512', 99, 100, 500));
  fs.writeFileSync(path.join(directory, 'awstats122025.pekosoft.net.flamencopeko.net.txt'), report('202512', 9, 10, 50));
  fs.writeFileSync(path.join(directory, 'awstats102023.pekosoft.net.flamencopeko.net.txt'), report('202310', 12, 13, 60));
  fs.writeFileSync(path.join(directory, 'awstats112025.pekosoft.net.flamencopeko.net.txt'), 'invalid');
  const data = read(directory);
  assert.deepEqual(data, [
    { month: '2025-12', unique: 757, visits: 1129, pages: 27985, updated: '2025-12-28 13:52', split: 'current' },
    { month: '2025-12', unique: 9, visits: 10, pages: 50, updated: '2025-12-28 13:52', split: 'archive' },
    { month: '2025-11', unique: 549, visits: 837, pages: 5423, updated: '2025-11-28 13:52' },
    { month: '2023-10', unique: 12, visits: 13, pages: 60, updated: '2023-10-28 13:52' }
  ]);
  assert.doesNotMatch(JSON.stringify(data), /192\.0\.2\.15|BEGIN_VISITOR/);
});
test('Missing and incomplete reports do not become fabricated zero-traffic months', t => {
  const directory = fixture(t);
  assert.deepEqual(read(path.join(directory, 'missing')), []);
  fs.writeFileSync(path.join(directory, 'awstats012025.pekosoft.net.peko.net.txt'), 'BEGIN_GENERAL 1\nTotalVisits 1\nEND_GENERAL\n');
  fs.writeFileSync(path.join(directory, 'awstats022025.pekosoft.net.peko.net.txt'), report('202502', 5, 8, 100).replace('END_DAY', ''));
  fs.writeFileSync(path.join(directory, 'awstats032025.pekosoft.net.peko.net.txt'), report('202504', 5, 8, 100));
  assert.deepEqual(read(directory), []);
});
test('Stats is linked from official navigation and General Help; includes stay outside public routes', () => {
  const burger = fs.readFileSync(path.join(root, 'elements/burger.php'), 'utf8');
  const help = fs.readFileSync(path.join(root, 'help/index.php'), 'utf8');
  const routes = fs.readFileSync(path.join(root, '.htaccess'), 'utf8');
  assert.match(burger, /data-href="\/stats"[^>]*data-help-release="index"[\s\S]*?<use href="\/icons\.svg#cake_diagram"/);
  assert.match(help, /<h1>Stats <span class="object">button<\/span>/);
  assert.match(routes, /RewriteRule \^\(\?:elements\|data\)/);
});

test('Retains all valid historical months beyond three years', t => {
  const directory = fixture(t);
  for (let year = 2021; year <= 2024; year++) {
    for (let month = 1; month <= 12; month++) {
      const mm = String(month).padStart(2, '0');
      fs.writeFileSync(path.join(directory, `awstats${mm}${year}.pekosoft.net.flamencopeko.net.txt`), report(`${year}${mm}`, 12, 13, 60));
    }
  }
  const data = read(directory);
  assert.equal(data.length, 48);
  assert.equal(data[0].month, '2024-12');
  assert.equal(data.at(-1).month, '2021-01');
});

test('Stats uses the shared page frame without additional outer padding', () => {
  const style = fs.readFileSync(path.join(root, 'css/stats.css'), 'utf8');
  assert.match(style, /#stats\s*\{[^}]*padding:\s*0;/);
});

test('Stats ends with one justified explanation and the conditional archive note', () => {
  const page = fs.readFileSync(path.join(root, 'stats.php'), 'utf8');
  const style = fs.readFileSync(path.join(root, 'css/stats.css'), 'utf8');
  const sharedStyle = fs.readFileSync(path.join(root, 'css/index.css'), 'utf8');
  const blocks = [...page.matchAll(/<div class="stats-caption border justify">([\s\S]*?)<\/div>/g)];
  assert.equal(blocks.length, 1);
  assert.match(blocks[0][1], /HTTPS traffic estimates from AWStats\.[\s\S]*?<\?php if \(\$hasSplit\): \?>\s*\* Archived report\. \u2020 Current report\.[\s\S]*?<\?php endif; \?>/);
  assert.equal((page.match(/\* Archived report\./g) || []).length, 1);
  assert.match(page, /<\/table>[\s\S]*?<\/section>[\s\S]*?<div class="stats-caption border justify">[\s\S]*?<\/div>\s*<\/main>/);
  assert.doesNotMatch(style, /\.scrollable \+ \.stats-caption\.border/);
  assert.match(sharedStyle, /\.justify\s*\{[^}]*text-align:\s*justify;/);
});

test('Cake diagram has a full circular outline with a filled quarter slice', () => {
  const sprite = fs.readFileSync(path.join(root, 'icons.svg'), 'utf8');
  const cake = sprite.match(/<symbol id="cake_diagram" viewBox="0 0 512 512">([\s\S]*?)<\/symbol>/)[1];
  assert.equal((cake.match(/fill-rule="evenodd"/g) || []).length, 1);
  assert.match(cake, /M256 0A256 256 0 1 1 256 512A256 256 0 1 1 256 0Z/);
  assert.equal((cake.match(/A224 224/g) || []).length, 1);
  assert.doesNotMatch(cake, /(?:fill|stroke)="(?:#|rgb)/);
});
