const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

function setup() {
  const state = new Map();
  const headers = [
    { textContent: 'Play', dataset: { compactColumn: '', columnWidth: '40', defaultColumnWidth: '40' } },
    { textContent: 'Name', dataset: { columnWidth: '200', defaultColumnWidth: '110' } }
  ];
  const table = { id: 'track-table', dataset: {}, querySelectorAll: () => headers };
  const context = vm.createContext({
    window: { location: { pathname: '/audio_player' } },
    document: { addEventListener() {} },
    localStorage: { setItem(key, value) { state.set(key, value); } }
  });
  vm.runInContext(read('js/resize_table.js'), context);
  return { context, table, state, headers };
}

test('square and partially fitting icon headings hide all label text until it fits', () => {
  const { context: { shouldHideCompactColumnLabel: hide } } = setup();
  assert.equal(hide(40, 40, 21, 24), true);
  assert.equal(hide(58, 40, 62, 40), true);
  assert.equal(hide(81, 40, 62.1, 62), true);
  assert.equal(hide(82, 40, 62.1, 63), false);
});

test('natural compact widths stay responsive and explicitly widened columns are saved', () => {
  const { context, table, state, headers } = setup();
  const key = 'site.table-column-widths.v1:/audio_player:track-table';
  context.saveTableColumnWidths(table);
  assert.deepEqual(JSON.parse(state.get(key)), { Name: 200 });
  headers[0].dataset.columnWidth = '112';
  context.saveTableColumnWidths(table);
  assert.deepEqual(JSON.parse(state.get(key)), { Play: 112, Name: 200 });
});

test('compact headings retain names and cover row buttons, symbols and selection', () => {
  const templates = [
    ['tools/audio_player.php', ['Play', 'Delete', 'Play', 'Remove']],
    ['elements/recording_playlist.php', ['Play', 'Remove']],
    ['tools/bpm_calculator.php', ['Select', 'Play', 'Note', 'Rest', 'Close']]
  ];
  for (const [file, labels] of templates) {
    const marked = Array.from(read(file).matchAll(/data-compact-column><span class="compact-column-label">([^<]+)<\/span>/g),
      match => match[1]);
    assert.deepEqual(marked, labels, file);
  }
  assert.match(read('js/reference.js'), /columnLabel === 'Play' \|\| \(state\.activeMode === 'cables' && index === 0\)[\s\S]*?th\.dataset\.compactColumn[\s\S]*?label\.textContent = columnLabel/);
});

test('indexed Play tables start with their row number and Play', () => {
  const affected = [
    ['tools/audio_player.php', 2],
    ['elements/recording_playlist.php', 1],
    ['tools/speech.php', 1]
  ];
  for (const [file, count] of affected) {
    const indexedHeaders = [...read(file).matchAll(/<thead>\s*<tr>\s*<th[^>]*data-column-icon="hash"[^>]*>#<\/th>\s*(<th[^>]*>)/g)];
    assert.equal(indexedHeaders.length, count, file);
    for (const [, playHeader] of indexedHeaders) assert.match(playHeader, /data-column-icon="play"/, file);
  }
});

test('BPM Calculator authors Play second in its headers and rows', () => {
  const template = read('tools/bpm_calculator.php');
  assert.match(template, /<table[^>]*data-play-after-select/);
  assert.match(template, /id="select-header"[^\n]*\n\s*<th id="play-header"/);
  assert.match(read('js/bpm_calculator.js'), /class="select-field"[^\n]*\n\s*\$\{state\.columns\.play/);
});
