const assert = require('node:assert/strict');
const test = require('node:test');
const { englishVoice, voiceKey, speechChunks, normalizeSettings, countWords, formatAddedTimestamp, speechPlayback } = require('../js/speech.js');

test('lists English locales without falling back to other voices', () => {
  for (const lang of ['en', 'EN-us', 'en-GB', 'en-AU', 'en_US']) assert.ok(englishVoice({lang}));
  for (const lang of ['nb-NO', 'no', 'de', 'eng', '', null]) assert.ok(!englishVoice({lang}));
  assert.notEqual(voiceKey({name: 'Alex', lang: 'en-US', localService: true}),
    voiceKey({name: 'Alex', lang: 'en-US', localService: false}));
});

test('Play reads the placeholder only when the editor has no text', () => {
  const editor = { value: '', placeholder: 'Type or paste text to speak.', selectionStart: 0, selectionEnd: 0 };
  assert.deepEqual(speechPlayback(editor), {text: editor.placeholder, source: null});
  assert.equal(editor.value, '');
  editor.value = 'Hello Peko';
  assert.equal(speechPlayback(editor).text, editor.value);
  editor.selectionStart = 6;
  editor.selectionEnd = 10;
  assert.deepEqual(speechPlayback(editor), {text: 'Peko', source: {text: 'Hello Peko', start: 6, end: 6}});
});

test('splits long text without losing or repeating selections or splitting surrogate pairs', () => {
  const text = ('One sentence. Another sentence!\nA long paragraph follows. '.repeat(8)
    + 'x'.repeat(239) + '🎧' + 'y'.repeat(700) + '\nlast line ').repeat(3);
  const chunks = speechChunks(text);
  assert.equal(chunks.join(''), text);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every(chunk => chunk.length <= 120 && !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/u.test(chunk)));
  assert.deepEqual(speechChunks(''), []);
  assert.deepEqual(speechChunks(' Two words. '), [' Two words. ']);
});

test('restores valid settings, preserving stored zeros', () => {
  assert.deepEqual(normalizeSettings(null), {voice: '', speed: 1, pitch: 1, volume: 100});
  assert.deepEqual(normalizeSettings({voice: 'id', speed: 4, pitch: 0, volume: '0'}),
    {voice: 'id', speed: 2, pitch: 0, volume: 0});
});

test('Audio Player formats are filtered by browser codec support', () => {
  const vm = require('node:vm');
  const fs = require('node:fs');
  const window = {};
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/audio_formats.js'), 'utf8'), {window});
  const formats = Recorder => Array.from(window.getAudioRecordingFormats(Recorder), format => format.value);
  assert.deepEqual(formats(), ['wav']);
  assert.deepEqual(formats({isTypeSupported: () => true}), ['wav', 'webm', 'ogg', 'mp4']);
  assert.deepEqual(formats({isTypeSupported: mime => mime.includes('audio/ogg')}), ['wav', 'ogg']);
});

test('playlist word counts ignore punctuation and keep contractions together', () => {
  assert.equal(countWords('   … ! '), 0);
  assert.equal(countWords('Let’s test élan, 12 and more.'), 6);
});

test('playlist timestamps match the local date and time format used by other tools', () => {
  assert.equal(formatAddedTimestamp(new Date(2026, 11, 10, 12, 4, 9).valueOf()), '10-12-2026 12:04:09');
  for (const date of [null, undefined, 0, -1, Infinity, '10-12-2026']) assert.equal(formatAddedTimestamp(date), '');
});

test('Speech renders shared Controls and Help without unsupported Meters', () => {
  const path = require('node:path');
  const {execFileSync} = require('node:child_process');
  const root = path.join(__dirname, '..');
  const render = (script, uri) => execFileSync('php', ['-r', `
    $_SERVER['DOCUMENT_ROOT'] = $argv[1];
    $_SERVER['SCRIPT_NAME'] = '/' . $argv[2];
    $_SERVER['REQUEST_URI'] = $argv[3];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    parse_str(parse_url($argv[3], PHP_URL_QUERY) ?? '', $_GET);
    require $_SERVER['DOCUMENT_ROOT'] . '/' . $argv[2];`, root, script, uri], {encoding: 'utf8'});

  const speech = render('tools/speech.php', '/speech');
  assert.doesNotMatch(speech, /id="(?:meters-container|meters-toggle-toc-button)"/);
  for (const module of ['tool', 'controls', 'playlist']) {
    assert.ok(speech.includes(`id="${module}-container"`));
  }
  const play = speech.match(/<button[^>]+id="speech-play"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
  assert.match(play, /aria-label="Play" aria-pressed="false"/);
  assert.match(play, /#play"[\s\S]*?class="button-text">Play<\/span>/);
  assert.match(speech, /<div class="controls-knobs wrapper">[\s\S]+?<p id="speech-online" class="speech-note" hidden>Online voices may send the text you play to the voice provider\. Pekosoft doesn’t receive it\.<\/p>\s*<p id="speech-status"[^>]*><\/p>\s*<\/div>\s*<div class="module-footer wrapper colored"><\/div>/);
  const preview = speech.match(/<button[^>]+id="speech-preview"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
  assert.match(preview, /aria-label="Preview voice" aria-pressed="false"/);
  assert.match(preview, /#speech"[\s\S]*?class="button-text">Preview<\/span>/);
  assert.match(speech, /<button[^>]+id="speech-voice-knob"[^>]+role="slider"[^>]+data-help-entry="Voice" data-help-kind="menu"/);
  assert.match(speech, /<input id="speech-name" type="text" maxlength="120" autocomplete="off">/);
  const reset = speech.match(/<button[^>]+id="speech-reset"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
  assert.match(reset, /title="Reset to default"/);
  assert.match(reset, /#reset"[\s\S]*?class="button-text">Reset<\/span>/);
  const help = render('help.php', '/help?t=speech');
  assert.match(help, /<h1>Reset\s*<span class="object">button<\/span><\/h1>\s*Restores Speech to its defaults and clears the editor and saved Playlist after confirmation\./);
  assert.match(help, /<h1>Voice\s*<span class="object">menu<\/span>[\s\S]+?Voice knob/);
  assert.match(help, /<h1>Play\s*<span class="object">button<\/span><\/h1>.*?<kbd[^>]*>P<\/kbd>/);
  assert.doesNotMatch(help, /<h1>Pause\s*<span class="object">button<\/span>/);
  assert.doesNotMatch(help, /<h1>Meters\s*<span class="object">module<\/span>/);
  assert.match(help, /<h1>Playlist\s*<span class="object">module<\/span>/);
});
