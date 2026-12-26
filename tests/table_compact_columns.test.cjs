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
    ['tools/audio_player.php', ['Play', 'Delete', 'Play', 'Cover', 'Remove', 'Type']],
    ['elements/recording_playlist.php', ['Play', 'Remove']],
    ['tools/drum_machine.php', ['Type']],
    ['tools/synthesizer.php', ['Play']],
    ['tools/metronome.php', ['Play', 'Remove']],
    ['tools/speech.php', ['Play', 'Open', 'Remove']],
    ['tools/guitar.php', ['Play', 'Download', 'Audio Player', 'Remove']],
    ['tools/bpm_calculator.php', ['Select', 'Play', 'Note', 'Rest', 'Close']]
  ];
  for (const [file, labels] of templates) {
    const marked = Array.from(read(file).matchAll(/data-compact-column[^>]*><span class="compact-column-label">([^<]+)<\/span>/g),
      match => match[1]);
    assert.deepEqual(marked, labels, file);
  }
  assert.match(read('js/reference.js'), /columnLabel === 'Play' \|\| \(state\.activeMode === 'cables' && index === 0\)[\s\S]*?th\.dataset\.compactColumn[\s\S]*?label\.textContent = columnLabel/);
});

test('Guitar Playlist headers have tooltips and no header icons', () => {
  const markup = read('tools/guitar.php');
  const headers = markup.match(/<table id="guitar-chord-playlist"[\s\S]*?<thead><tr>([\s\S]*?)<\/tr><\/thead>/)[1];
  const cells = [...headers.matchAll(/<th\b([^>]*)>([\s\S]*?)<\/th>/g)];
  assert.equal(cells.length, 10);
  for (const [, attributes, content] of cells) {
    assert.match(attributes, /\btitle="[^"]+"/);
    assert.doesNotMatch(content, /<svg\b/);
  }
});

test('indexed Play tables start with their row number and Play', () => {
  const affected = [
    ['tools/audio_player.php', 2],
    ['elements/recording_playlist.php', 1],
    ['tools/speech.php', 1]
  ];
  for (const [file, count] of affected) {
    const indexedHeaders = [...read(file).matchAll(/<thead>\s*<tr>\s*<th[^>]*data-column-icon="hash"[^>]*>#<\/th>\s*(<th[^>]*>)/g)];
    // History starts with Number and Type, not a playback action.
    const historyHeaders = indexedHeaders.filter(([, header]) => /data-column-icon="view_list"/.test(header));
    assert.equal(historyHeaders.length, file === 'tools/audio_player.php' ? 1 : 0, file);
    for (const [, header] of historyHeaders) assert.match(header, /data-column-width-key="Type \(icon\)" data-compact-column/, file);
    const playHeaders = indexedHeaders.filter(([, header]) => !/data-column-icon="view_list"/.test(header));
    assert.equal(playHeaders.length, count, file);
    for (const [, playHeader] of playHeaders) assert.match(playHeader, /data-column-icon="play"/, file);
  }
});

test('BPM Calculator authors Play second in its headers and rows', () => {
  const template = read('tools/bpm_calculator.php');
  assert.match(template, /<table[^>]*data-play-after-select/);
  assert.match(template, /id="select-header"[^\n]*\n\s*<th id="play-header"/);
  assert.match(read('js/bpm_calculator.js'), /class="select-field"[^\n]*\n\s*\$\{state\.columns\.play/);
});

test('authored widths keep Value out of fill while leaving saved resize widths intact', () => {
  const { context, table, state, headers } = setup();
  const [play, name] = headers;
  const value = { textContent: 'Value', dataset: { columnBaseWidth: '110', columnWidth: '158' } };
  const time = { textContent: 'Ms', dataset: {} };
  for (const header of [play, name, value, time]) header.hasAttribute = () => false;

  assert.equal(context.getTableColumnBaseWidth(value), 110);
  assert.equal(context.getTableColumnBaseWidth(name), 0);
  assert.deepEqual([...context.getTableColumnFillHeaders([play, value, name, time])], [name, time]);
  assert.deepEqual([...context.getTableColumnFillHeaders([play, value])], []);
  assert.deepEqual([...context.getTableColumnFillHeaders([play, name, time])], [name]);
  time.hasAttribute = attr => attr === 'data-column-fill';
  assert.deepEqual([...context.getTableColumnFillHeaders([play, value, name, time])], [time]);

  headers.push(value);
  context.saveTableColumnWidths(table);
  const key = 'site.table-column-widths.v1:/audio_player:track-table';
  assert.equal(JSON.parse(state.get(key)).Value, 158);
  assert.match(read('tools/bpm_calculator.php'), /id="value-header"[^>]*data-column-base-width="110"/);
});

test('History Type has a square width independently of the saved legacy column order', () => {
  const { context, table, state, headers } = setup();
  headers[0].textContent = 'Type';
  headers[0].dataset.columnWidthKey = 'Type (icon)';
  headers[0].dataset.columnWidth = '64';
  assert.equal(context.getTableColumnKey(headers[0], 0), 'Type');
  assert.equal(context.getTableColumnWidthKey(headers[0], 0), 'Type (icon)');
  context.saveTableColumnWidths(table);
  const widths = JSON.parse(state.get('site.table-column-widths.v1:/audio_player:track-table'));
  assert.equal(widths['Type (icon)'], 64);
  assert.equal(widths.Type, undefined);
  assert.match(read('tools/drum_machine.php'), /data-column-width-key="Type \(icon\)" data-compact-column/);
});

test('row-number columns have narrow authored defaults and independent migrated widths', () => {
  for (const file of ['tools/audio_player.php', 'tools/drum_machine.php', 'tools/speech.php',
    'elements/recording_playlist.php', 'tools/guitar.php', 'tools/synthesizer.php']) {
    const rows = [...read(file).matchAll(/<th\b([^>]*)>#<\/th>/g)];
    assert.ok(rows.length, file);
    for (const [, attrs] of rows) {
      assert.match(attrs, /data-column-base-width="(?:48|72)"/, file);
      assert.doesNotMatch(attrs, /data-column-fill\b/, file);
      if (/data-column-icon="hash"/.test(attrs)) {
        assert.match(attrs, /data-column-width-key="Number \(index\)"/, file);
      }
    }
    assert.match(read(file), /data-column-fill/, file);
  }
  const { context } = setup();
  const number = { textContent: '#', dataset: { columnBaseWidth: '72', columnWidthKey: 'Number (index)' },
    hasAttribute: () => false };
  const name = { textContent: 'Name', dataset: {}, hasAttribute: key => key === 'data-column-fill' };
  const play = { textContent: 'Play', dataset: { compactColumn: '' }, hasAttribute: () => false };
  assert.deepEqual(Array.from(context.getTableColumnFillHeaders([number, play, name])), [name]);
  assert.equal(context.getTableColumnWidthKey(number, 0), 'Number (index)');
});

test('Updates gives its spare width to the title, even after moving the number column first', () => {
  const { context } = setup();
  const number = { dataset: { columnBaseWidth: '112' }, hasAttribute: () => false };
  const title = { dataset: {}, hasAttribute: key => key === 'data-column-fill' };
  const date = { dataset: {}, hasAttribute: () => false };
  const commit = { dataset: {}, hasAttribute: () => false };
  const headers = [number, title, date, commit];
  assert.equal(context.getUpdatesFillHeader(headers), title);
  assert.notEqual(context.getUpdatesFillHeader(headers, title), number);
  assert.match(read('updates.php'), /class="updates-col-number"[^>]*data-column-base-width="112" data-column-width-key="Number \(index\)"/);
});

test('All authored compact table headers have descriptive tooltips on the header cell', () => {
  for (const dir of ['tools', 'elements']) {
    for (const name of fs.readdirSync(path.join(root, dir)).filter(name => name.endsWith('.php'))) {
      const file = dir + '/' + name;
      for (const [header, attrs] of read(file).matchAll(/<th\b([^>]*\bdata-compact-column\b[^>]*)>/g)) {
        assert.match(attrs, /\btitle="[^"\s][^"]*"/, file + ': ' + header);
      }
    }
  }
  assert.match(read('js/reference.js'), /th\.title = getReferenceHeaderTooltip\(state\.activeMode, columnLabel\)/);
  const markup = read('pekosoft.md');
  assert.match(markup, /Every visually blank\s+or icon-only table header must have a descriptive, nonempty tooltip/);
});
