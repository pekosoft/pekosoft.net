const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');

function render(script, uri) {
  const code = `
    $_SERVER['DOCUMENT_ROOT'] = $argv[1];
    $_SERVER['SCRIPT_NAME'] = '/' . $argv[2];
    $_SERVER['REQUEST_URI'] = $argv[3];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    parse_str(parse_url($argv[3], PHP_URL_QUERY) ?? '', $_GET);
    require $_SERVER['DOCUMENT_ROOT'] . '/' . $argv[2];`;
  return execFileSync('php', ['-r', code, root, script, uri], { encoding: 'utf8' });
}

test('Audio Player keeps the original media markup, route and scripts', () => {
  const audio = render('tools/audio_player.php', '/audio_player');
  assert.match(audio, /<title>Pekosoft - Audio Player<\/title>/);
  assert.match(audio, /href="https:\/\/pekosoft\.net\/audio_player"/);
  assert.match(audio, /content="https:\/\/pekosoft\.net\/png\/og\/audio_player\.png"/);
  assert.match(audio, /data-tool-storage="player"/);
  assert.match(audio, /<audio id="audio-player"><\/audio>/);
  assert.match(audio, /id="audio-file" accept="audio\/\*"/);
  assert.match(audio, /data-view-key="player\.playlist_table_view"/);
  assert.match(audio, /id="recording-format-select"[\s\S]*?WAV \(PCM\)/);
  assert.doesNotMatch(audio, /<body[^>]+data-video-player|id="video-preview-(?:zoom|brightness|contrast)"|<script src="\/js\/video_/);
  assert.match(audio, /<script src="\/js\/player\.js\?v=\d+"/);
});

test('Decimals is an Audio Player Instrument control with matching Help', () => {
  const audio = render('tools/audio_player.php', '/audio_player');
  const instrument = audio.slice(audio.indexOf('id="tool-container"'), audio.indexOf('<!-- CONTROLS -->'));
  assert.match(instrument, /id="instrument-decimals-button"[^>]*aria-pressed="false"[^>]*data-help-entry="Decimals"/);
  assert.match(instrument, /icons\.svg#decimals[\s\S]*?<span class="button-text">Decimals<\/span>/);
  assert.doesNotMatch(render('tools/video_player.php', '/video_player'), /id="instrument-decimals-button"/);
  assert.match(render('help.php', '/help?t=audio_player'), /<h1>Decimals <span class="object">button<\/span><\/h1>/);
});

test('Audio Player Instrument has four isolated display tabs and no Cover toggle', () => {
  const audio = render('tools/audio_player.php', '/audio_player');
  const instrument = audio.slice(audio.indexOf('id="tool-container"'), audio.indexOf('<!-- CONTROLS -->'));
  assert.deepEqual([...instrument.matchAll(/data-module-tab="([^"]+)"/g)].map(match => match[1]),
    ['Time', 'Remaining', 'Title', 'Front cover']);
  assert.match(instrument, /id="instrument-front-cover-button"[^>]*>[\s\S]*?icons\.svg#lp/);
  assert.match(instrument, /id="instrument-cover-placeholder" role="img" aria-label="No front cover"[\s\S]*?icons\.svg#lp/);
  assert.doesNotMatch(instrument, /id="instrument-cover-button"/);
  const styles = fs.readFileSync(path.join(root, 'css', 'player.css'), 'utf8');
  assert.match(styles, /#instrument-cover-placeholder svg\s*\{[^}]*fill:\s*var\(--grey1\)/);
  const video = render('tools/video_player.php', '/video_player');
  assert.doesNotMatch(video, /data-instrument-view=|id="instrument-cover-placeholder"/);
  const help = render('help.php', '/help?t=audio_player');
  for (const label of ['Time', 'Remaining', 'Title', 'Front cover']) {
    assert.ok(help.includes(`<h1>${label} <span class="object">display</span></h1>`));
  }
});

test('Video Player shares Player modules, with video and independent camera preview in Instrument', () => {
  const video = render('tools/video_player.php', '/video_player');
  assert.match(video, /<title>Pekosoft - Video Player<\/title>/);
  assert.match(video, /<body[^>]+data-video-player="true"[^>]+data-video-media-url="\/js\/video_media\.mjs\?v=\d+"/);
  const instrument = video.slice(video.indexOf('id="tool-container"'), video.indexOf('<!-- CONTROLS -->'));
  assert.match(instrument, /<video id="audio-player" playsinline/);
  assert.match(instrument, /<video id="video-camera-preview" playsinline muted hidden/);
  assert.doesNotMatch(instrument, /id="video-preview-(?:zoom|brightness|contrast)"/);
  const controls = video.slice(video.indexOf('<!-- CONTROLS -->'), video.indexOf('<!-- TIMELINE -->'));
  for (const knob of ['bass', 'treble', 'balance']) {
    assert.match(controls, new RegExp(`id="${knob}-knob" class="knob-control"`));
  }
  assert.match(controls, /class="controls-knobs wrapper">[\s\S]*id="speed-knob"[\s\S]*id="video-preview-zoom" class="knob-control"[\s\S]*id="video-preview-brightness" class="knob-control"/);
  for (const [id, label] of [['download', 'Download bitmap'], ['copy', 'Copy bitmap'],
      ['fill', 'Fill'], ['grayscale', 'Grayscale'], ['info', 'Info']]) {
    assert.match(instrument, new RegExp(`id="video-preview-${id}"[^>]*aria-label="${label}"[^>]*data-help-entry="${label}"`));
  }
  assert.match(instrument, /id="video-preview-info-overlay"[^>]*hidden/);
  for (const id of ['video-camera', 'video-microphone', 'video-record-format', 'video-export-format',
    'video-status', 'static-waveform', 'marker-next-button', 'meters-container', 'playlist-container']) {
    assert.ok(video.includes(`id="${id}"`), id);
  }
  assert.match(video, /data-view-key="video_player\.playlist_table_view"/);
  assert.match(video, /id="audio-file" accept="video\/\*/);
  assert.match(video, /<script src="\/js\/video_instrument\.js[^"]+"[\s\S]*<script src="\/js\/video_player_adapter\.js[^"]+"[\s\S]*<script src="\/js\/player\.js[^"]+"/);
  const styles = fs.readFileSync(path.join(root, 'css', 'player.css'), 'utf8');
  const viewport = styles.match(/\.player-video-viewport\s*\{([^}]+)\}/)?.[1];
  assert.ok(viewport);
  assert.match(viewport, /flex:\s*1 1 0;/);
  assert.match(viewport, /overflow:\s*hidden;/);
  assert.doesNotMatch(styles, /\.module-maximized[^\n]*\.player-video-viewport/);
  assert.doesNotMatch(styles, /body\[data-video-player\][^\n]*(?:bass|treble|balance)-knob/);
  assert.match(styles, /#audio-player:fullscreen,\s*#video-camera-preview:fullscreen\s*\{\s*transform: none !important;/);
});

test('Menu, Help, About and History identify both Players with their own pages', () => {
  const beta = render('beta.php', '/beta');
  assert.match(beta, /data-href="\/audio_player" title="Audio Player"/);
  assert.match(beta, /data-href="\/video_player" title="Video Player"/);
  for (const page of ['help', 'about', 'history']) {
    const named = page[0].toUpperCase() + page.slice(1);
    assert.match(render(page + '.php', `/${page}?t=audio_player`),
      new RegExp(`<title>Pekosoft - ${named} - Audio Player</title>`));
    assert.match(render(page + '.php', `/${page}?t=video_player`),
      new RegExp(`<title>Pekosoft - ${named} - Video Player</title>`));
  }
  const help = render('help.php', '/help?t=video_player');
  assert.match(help, /data-help-entry="Zoom preview"/);
  assert.match(help, /<h1>Bass \/ Treble \/ Balance <span class="object">knobs<\/span><\/h1>/);
  assert.match(help, /data-help-entry="Brightness">Brightness <span class="object">knob/);
  assert.match(help, /data-help-entry="Contrast">Contrast <span class="object">knob/);
  for (const label of ['Download bitmap', 'Copy bitmap', 'Grayscale', 'Info']) {
    assert.ok(help.includes(`<h1>${label} <span class="object">button</span></h1>`), label);
  }
});

test('both Players shorten Markers button text without renaming controls in Help or Status', () => {
  const labels = {
    drop: ['Drop', 'Drop marker'],
    previous: ['Prev', 'Previous marker'],
    next: ['Next', 'Next marker'],
    'select-all': ['All', 'Select all'],
    'deselect-all': ['None', 'Deselect all'],
    show: ['Markers', 'Show markers'],
    lines: ['Lines', 'Show lines'],
    delete: ['Delete', 'Delete marker']
  };
  for (const tool of ['audio_player', 'video_player']) {
    const html = render(`tools/${tool}.php`, `/${tool}`);
    for (const [id, [short, full]] of Object.entries(labels)) {
      const button = html.match(new RegExp(`<button id="marker-${id}-button"[^>]*>[\\s\\S]*?<\\/button>`))[0];
      assert.ok(button.includes(`class="button-text">${short}</span>`), id);
      assert.ok(button.includes(`aria-label="${full}"`), id);
      assert.ok(button.includes(`data-help-entry="${full}"`), id);
      assert.match(button, new RegExp(`data-status-label="${full}[:.]`));
    }
  }
});

test('both Players offer an independent Crosshair toggle in Timeline and contextual Help', () => {
  for (const tool of ['audio_player', 'video_player']) {
    const page = render(`tools/${tool}.php`, `/${tool}`);
    assert.match(page, /id="timeline-container"[\s\S]*?class="timeline-crosshair" hidden aria-hidden="true"[\s\S]*?id="timeline-crosshair-button"[^>]+aria-pressed="false" data-help-entry="Timeline Crosshair"[^>]*>[\s\S]*?\/icons.svg#crosshair[\s\S]*?class="button-text">Crosshair<\/span>/);
    assert.match(page, /id="meters-crosshair-button"/);
    const help = render('help.php', `/help?t=${tool}`);
    assert.match(help, /data-help-entry="Timeline Crosshair">Crosshair/);
  }
});

test('both Players pair each numeric knob with a value field in Controls', () => {
  for (const [tool, extra] of [['audio_player', []], ['video_player', ['video-preview-zoom', 'video-preview-brightness', 'video-preview-contrast']]]) {
    const html = render(`tools/${tool}.php`, `/${tool}`);
    const controls = html.slice(html.indexOf('<!-- CONTROLS -->'), html.indexOf('<!-- TIMELINE -->'));
    for (const id of ['bass', 'treble', 'balance', 'speed', ...extra]) {
      assert.match(controls, new RegExp(`<div class="pair">\\s*<label for="${id}-value"[^>]*>[^<]+:</label>\\s*<input type="number" id="${id}-value"`), id);
    }
  }
});

test('only Audio Player Controls offer Add for a separate edited waveform', () => {
  const audio = render('tools/audio_player.php', '/audio_player');
  const video = render('tools/video_player.php', '/video_player');
  assert.match(audio, /id="controls-container"[\s\S]*?id="add-playlist-snapshot-button"[^>]* disabled>[\s\S]*?\/icons.svg#plus[\s\S]*?<span class="button-text">Add<\/span>/);
  assert.doesNotMatch(video, /id="add-playlist-snapshot-button"/);
  assert.match(render('help.php', '/help?t=audio_player'), /<h1>Add <span class="object">button<\/span><\/h1>[\s\S]*?separate WAV in Playlist: Custom/);
});

test('Audio Player front cover and LP placeholder use identical fit, with a shared compact Playlist fallback', () => {
  const styles = fs.readFileSync(path.join(root, 'css', 'player.css'), 'utf8');
  const player = fs.readFileSync(path.join(root, 'js', 'player.js'), 'utf8');
  const cover = /\.player-instrument-cover\s*\{([^}]+)\}/.exec(styles)[1];
  assert.match(cover, /--cover-padding:\s*16px/);
  assert.match(cover, /padding:\s*var\(--cover-padding\)/);
  assert.match(styles, /#instrument-cover-placeholder svg\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;[^}]*fill:\s*var\(--grey1\)/);
  assert.match(styles, /\.playlist-front-cover,\s*\.playlist-cover-placeholder\s*\{[^}]*width:\s*28px;[^}]*height:\s*28px/);
  assert.match(styles, /\.playlist-data\.table-grid \.playlist-front-cover,\s*\.playlist-data\.table-grid \.playlist-cover-placeholder\s*\{[^}]*width:\s*144px;[^}]*height:\s*144px/);
  assert.match(player, /const coverCell = !isVideoPlayer \? document.createElement\('td'\) : null;[\s\S]*?placeholder\.setAttribute\('aria-label', 'No front cover'\);[\s\S]*?use\.setAttribute\('href', '\/icons\.svg#lp'\);/);
});
