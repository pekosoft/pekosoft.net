const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const maxInteger = execFileSync('php', ['-r', 'echo PHP_INT_MAX;'], { encoding: 'utf8' });

function renderPhp(file, query = '', { documentRoot = root, setup = '', load = 'require $argv[1];' } = {}) {
  const code = `
    http_response_code(200);
    $_SERVER['DOCUMENT_ROOT'] = $argv[3];
    $_SERVER['SCRIPT_NAME'] = '/' . $argv[4];
    $_SERVER['REQUEST_URI'] = '/' . $argv[4] . '?' . $argv[2];
    $_SERVER['REQUEST_METHOD'] = 'GET';
    parse_str($argv[2], $_GET);
    register_shutdown_function(static function () {
      fwrite(STDERR, "\\nSTATUS:" . http_response_code());
    });
    ${setup}
    ${load}
  `;
  const result = spawnSync('php', [
    '-d', 'error_reporting=32767', '-d', 'display_errors=0', '-d', 'log_errors=1',
    '-r', code, path.join(root, file), query, documentRoot, file.replaceAll('\\', '/')
  ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr);
  const status = result.stderr.match(/\nSTATUS:(\d+)$/);
  assert.ok(status, result.stderr);
  return {
    body: result.stdout,
    status: Number(status[1]),
    diagnostics: result.stderr.slice(0, status.index)
  };
}

function createFixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'php-compatibility-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return directory;
}

function createFeed(t, count) {
  const documentRoot = createFixture(t);
  const runs = Array.from({ length: count }, (_, index) => ({ head_sha: String(index) }));
  fs.mkdirSync(path.join(documentRoot, 'data'));
  fs.writeFileSync(path.join(documentRoot, 'data', 'updates.json'), JSON.stringify({ workflow_runs: runs }));
  return { documentRoot, runs };
}

test('shared icon URLs use the sprite modification time', () => {
  const result = renderPhp('site_ui.php');
  const version = Math.floor(fs.statSync(path.join(root, 'icons.svg')).mtimeMs / 1000);
  assert.equal(result.status, 200);
  assert.equal(result.diagnostics, '');
  assert.match(result.body, new RegExp(`data-icon-version="${version}"`));
});

test('updates pagination preserves defaults, limits, page boundaries and total count', t => {
  const { documentRoot, runs } = createFeed(t, 125);
  for (const [query, expected] of [
    ['', runs.slice(0, 25)],
    ['page=2&per_page=10', runs.slice(10, 20)],
    ['page=13&per_page=10', runs.slice(120)],
    ['page=14&per_page=10', []],
    ['per_page=1000', runs.slice(0, 100)],
    ['page=0&per_page=-1', runs.slice(0, 1)],
    [`page=${maxInteger}&per_page=100`, []]
  ]) {
    const result = renderPhp('updates_data.php', query, { documentRoot });
    assert.equal(result.status, 200, query);
    assert.equal(result.diagnostics, '', query);
    assert.deepEqual(JSON.parse(result.body), { workflow_runs: expected, total_count: runs.length }, query);
  }
});

test('updates pagination handles an empty feed without overflow', t => {
  const { documentRoot } = createFeed(t, 0);
  for (const query of ['', `page=${maxInteger}&per_page=100`]) {
    const result = renderPhp('updates_data.php', query, { documentRoot });
    assert.equal(result.status, 200);
    assert.equal(result.diagnostics, '');
    assert.deepEqual(JSON.parse(result.body), { workflow_runs: [], total_count: 0 });
  }
});

test('invalid pagination parameters return explicit JSON errors without PHP diagnostics', t => {
  const { documentRoot } = createFeed(t, 1);
  for (const query of [
    'page[]=1', 'per_page[]=25', 'page=abc', 'per_page=1.5', 'page=',
    `page=${maxInteger}0`, `per_page=${maxInteger}0`
  ]) {
    const result = renderPhp('updates_data.php', query, { documentRoot });
    assert.equal(result.status, 400, query);
    assert.equal(result.diagnostics, '', query);
    assert.deepEqual(JSON.parse(result.body), { error: 'Pagination parameters must be integers.' }, query);
  }
});

test('release pages reject array-valued release parameters without warnings', () => {
  for (const file of ['about.php', 'help.php', 'history.php']) {
    for (const query of ['t[]=index', 't[name]=index']) {
      const result = renderPhp(file, query);
      assert.equal(result.status, 400, `${file}?${query}`);
      assert.equal(result.diagnostics, '', `${file}?${query}`);
      assert.match(result.body, /Invalid release parameter\./);
    }
  }
});

test('shared metadata ignores non-string release parameters on standalone pages', () => {
  for (const file of ['elements\\head.php', 'tools\\audio_player.php']) {
    const result = renderPhp(file, 't[]=index');
    assert.equal(result.status, 200);
    assert.equal(result.diagnostics, '');
    assert.match(result.body, /<link rel="canonical"/);
  }
});

test('Reference direct links expose their table identity without JavaScript', () => {
  const titles = {
    bpm: 'BPM', tempi: 'Italian tempi', notes: 'Notes', scales: 'Scales',
    chords: 'Chords', prefixes: 'Metric prefixes', cables: 'Cables'
  };
  for (const [mode, title] of Object.entries(titles)) {
    const result = renderPhp('tools\\reference.php', `a=${mode}&other=ignored`, {
      setup: `$_SERVER['REQUEST_URI'] = '/reference?a=${mode}&other=ignored';`
    });
    assert.equal(result.status, 200, mode);
    assert.equal(result.diagnostics, '', mode);
    assert.ok(result.body.includes(`<title>Pekosoft - Reference - ${title}</title>`), mode);
    assert.ok(result.body.includes(`<meta property="og:title" content="Pekosoft - Reference - ${title}">`), mode);
    for (const marker of ['<link rel="canonical" href=', '<meta property="og:url" content=']) {
      assert.ok(result.body.includes(`${marker}"https://pekosoft.net/reference?a=${mode}">`), mode);
    }
    assert.match(result.body, /property="og:image" content="https:\/\/pekosoft\.net\/png\/og\/reference\.png"/);
    if (mode === 'cables') assert.match(result.body, /property="og:description" content="Compare USB, HDMI/);
  }
});

test('Reference metadata ignores unknown and non-string tables without PHP warnings', () => {
  for (const query of ['', 'a=unknown', 'a[]=cables', 'a=%22%3E%3Cscript%3E']) {
    const result = renderPhp('tools\\reference.php', query, {
      setup: "$_SERVER['REQUEST_URI'] = '/reference?' . $argv[2];"
    });
    assert.equal(result.status, 200, query);
    assert.equal(result.diagnostics, '', query);
    assert.match(result.body, /<title>Pekosoft - Reference<\/title>/);
    assert.match(result.body, /property="og:url" content="https:\/\/pekosoft\.net\/reference"/);
  }
  const result = renderPhp('help.php', 't=reference&a=cables');
  assert.equal(result.diagnostics, '');
  assert.match(result.body, /<title>Pekosoft - Help - Reference<\/title>/);
  assert.doesNotMatch(result.body, /Reference - Cables/);
});

test('normal release pages, missing entries and standalone pages retain their responses', () => {
  for (const file of ['about.php', 'help.php', 'history.php']) {
    for (const [query, status] of [['t=index', 200], ['t=tuner', 200], ['', 200], ['t=missing-entry', 404]]) {
      const result = renderPhp(file, query);
      assert.equal(result.status, status, `${file}?${query}`);
      assert.equal(result.diagnostics, '', `${file}?${query}`);
    }
  }
  const result = renderPhp('tools\\audio_player.php');
  assert.equal(result.status, 200);
  assert.equal(result.diagnostics, '');
});

test('release pages keep Status bar outside the three-column content', () => {
  for (const file of ['about.php', 'help.php', 'history.php']) {
    for (const release of ['bpm_calculator', 'audio_player']) {
      const { body, status } = renderPhp(file, 't=' + release);
      const page = file + '?t=' + release;
      assert.equal(status, 200, page);
      const start = body.indexOf('<div class="three-columns-container">');
      const end = body.indexOf('<div class="footer-spacer">', start);
      assert.ok(start >= 0 && end > start, page);
      const content = body.slice(start, end);
      assert.equal((content.match(/<div[\s>]/g) || []).length,
        (content.match(/<\/div>/g) || []).length, page);
      assert.match(body.slice(end), /^<div class="footer-spacer"><\/div>\s*<div class="footer colored">/, page);
    }
  }
});

test('front page embeds the paused Demo above tool captions and bordered site credits', () => {
  const result = renderPhp('index.php', '', { setup: "$_SERVER['REQUEST_URI'] = '/';" });
  assert.equal(result.status, 200);
  assert.equal(result.diagnostics, '');
  assert.doesNotMatch(result.body, /Latest updates|github-actions|index_page\.js|See the demo/);
  for (const slug of ['metronome', 'bpm_calculator', 'tap_pad', 'turntable']) {
    assert.ok(result.body.includes(`href="/${slug}"`), slug);
  }
  assert.match(result.body, /<iframe src="\/demo\?embedded=1" title="Pekosoft demo"[^>]*allowfullscreen/);
  assert.ok(result.body.indexOf('<iframe') < result.body.indexOf('<div class="releases">'));
  const releases = result.body.slice(result.body.indexOf('<div class="releases">'), result.body.indexOf('<div class="index-site-info'));
  const toolList = result.body.split('data-toc-tools>')[1].split('</div>')[0];
  assert.deepEqual([...toolList.matchAll(/data-href="\/([^"]+)"/g)].map(([, slug]) => slug),
    ['metronome', 'bpm_calculator', 'tap_pad', 'turntable']);
  const captions = [...releases.matchAll(/<a href="\/([^"]+)" class="tool-card-icon"[^>]*>\s*<svg class="large-icon"[\s\S]*?<\/svg>\s*<\/a>\s*<h1><a href="\/\1">([^<]+)<\/a><\/h1>\s*<p>([^<]+)<\/p>/g)]
    .map(([, slug, title, description]) => [slug, title, description]);
  assert.deepEqual(captions, [
    ['metronome', 'Metronome', 'For keeping time.'],
    ['bpm_calculator', 'BPM Calculator', 'For tempo calculations.'],
    ['tap_pad', 'Tap Pad', 'For tapping tempo.'],
    ['turntable', 'Turntable', 'For visualizing RPM.']
  ]);
  assert.match(result.body, /<div class="index-site-info border">[\s\S]*class="index-socials"[\s\S]*Copyright[\s\S]*class="index-focus"/);
  const credits = result.body.slice(result.body.indexOf('<div class="index-site-info'), result.body.indexOf('<div class="footer-spacer">'));
  assert.doesNotMatch(credits, /\/assets\.svg#logo/);
  assert.match(credits, /\/assets\.svg#focus-studios/);
  assert.match(result.body, /data-href="\/updates"/);
});

test('embedded Demo renders its start button and paused controls without changing standalone autoplay', () => {
  const result = renderPhp('demo.php', 'embedded=1', {
    setup: "$_SERVER['REQUEST_URI'] = '/demo?embedded=1';"
  });
  assert.equal(result.status, 200);
  assert.equal(result.diagnostics, '');
  assert.match(result.body, /<body class="demo-page demo-embedded">/);
  assert.match(result.body, /<base target="_top">/);
  assert.match(result.body, /data-demo-start aria-label="Play" title="Play demo"/);
  assert.match(result.body, /data-demo-controls hidden/);
  assert.match(result.body, /data-demo-play aria-label="Play"[^>]*aria-pressed="false"/);
});

test('demo presents the four official tools with only playback controls and clean metadata', () => {
  const result = renderPhp('demo.php', '', {
    setup: "$_SERVER['REQUEST_URI'] = '/demo';"
  });
  assert.equal(result.status, 200);
  assert.equal(result.diagnostics, '');
  assert.match(result.body, /<link rel="canonical" href="https:\/\/pekosoft\.net\/demo">/);
  assert.match(result.body, /<meta name="description" content="Free online audio tools\.">/);
  assert.match(result.body, /src="\/js\/demo\.js\?v=/);
  const captions = [...result.body.matchAll(/<\/svg>\s*<div class="demo-caption">\s*<h1\b[^>]*>([^<]+)<\/h1>\s*<p data-demo-description>([^<]+)<\/p>\s*<\/div>/g)]
    .map(([, name, description]) => [name, description]);
  assert.deepEqual(captions, [
    ['Metronome', 'For keeping time.'],
    ['BPM Calculator', 'For tempo calculations.'],
    ['Tap Pad', 'For tapping tempo.'],
    ['Turntable', 'For visualizing RPM.']
  ]);
  const tapSlide = result.body.match(/<section\b[^>]*aria-labelledby="demo-tap-pad"[\s\S]*?<\/section>/)[0];
  assert.match(tapSlide, /#tap_pad" mask="url\(#demo-tap-hand\)"/);
  const handMask = tapSlide.match(/<mask id="demo-tap-hand"[\s\S]*?<\/mask>/)[0];
  assert.match(handMask, /<circle\b[^>]*fill="#000"/);
  assert.match(handMask, /<circle\b[^>]*>[\s\S]*<rect\b[^>]*x="184\.112"[^>]*fill="#fff"/);
  assert.match(tapSlide, /<circle class="demo-feedback" data-demo-tap/);
  const metronomeSlide = result.body.match(/<section\b[^>]*aria-labelledby="demo-metronome"[\s\S]*?<\/section>/)[0];
  assert.match(metronomeSlide, /#metronome" clip-path="url\(#demo-metronome-base\)"/);
  assert.match(metronomeSlide, /<path data-demo-metronome-body fill-rule="evenodd"/);
  assert.doesNotMatch(metronomeSlide, /data-demo-tempo-line|M248\.486 22\.261h11\.13v360\.801h-11\.13Z/);
  const outline = metronomeSlide.match(/<path data-demo-metronome-body[^>]*>/)[0];
  assert.doesNotMatch(outline, /\bstroke(?:-width)?=/);
  const [leftTop, top, rightTop, rightBottom, bottom, leftBottom] = outline
    .match(/d="M([\d.]+) ([\d.]+)H([\d.]+)L([\d.]+) ([\d.]+)H([\d.]+)Z/).slice(1).map(Number);
  const sprite = fs.readFileSync(path.join(root, 'icons.svg'), 'utf8');
  const original = sprite.match(/<symbol id="metronome"[\s\S]*?<\/symbol>/)[0];
  const base = original.match(/<polygon points="([^"]+)"/)[1].split(/\s+/).map(Number);
  const baseTop = base[1];
  const leftSlope = (leftTop - leftBottom) / (bottom - top);
  const rightSlope = (rightBottom - rightTop) / (bottom - top);
  assert.ok(Math.abs(leftBottom - leftSlope * (baseTop - bottom) - base[2]) < 0.001);
  assert.ok(Math.abs(rightBottom + rightSlope * (baseTop - bottom) - base[0]) < 0.001);
  const circles = [...metronomeSlide.matchAll(/<circle data-demo-signature-beat cx="([^"]+)" cy="([^"]+)" r="([^"]+)"/g)]
    .map(([, x, y, radius]) => [Number(x), Number(y), Number(radius)]);
  assert.equal(circles.length, 4);
  const center = (base[4] + base[6]) / 2;
  assert.ok(Math.abs((circles[0][0] + circles[3][0]) / 2 - center) < 0.001);
  for (const [index, [x, y, radius]] of circles.entries()) {
    assert.ok(y - radius > baseTop && y + radius < base[5]);
    if (index > 0) assert.ok(Math.abs(x - circles[index - 1][0] - 44) < 0.001);
  }
  assert.match(metronomeSlide, /data-demo-pendulum/);
  const pendulum = metronomeSlide.match(/<g\b[^>]*data-demo-pendulum>[\s\S]*?<\/g>/)[0];
  assert.match(pendulum, /href="\/icons\.svg\?v=\d+#pendulum_weight"/);
  assert.doesNotMatch(pendulum, /<rect/);
  const [armTop, armLength] = pendulum.match(/<path d="M[\d.]+ ([\d.]+)h[\d.]+v([\d.]+)h-[\d.]+Z"/).slice(1).map(Number);
  const armBottom = armTop + armLength;
  assert.ok(armBottom > baseTop && armBottom < base[5]);
  const filledBase = metronomeSlide.match(/<use\b[^>]*#metronome"[^>]*>/)[0];
  assert.ok(metronomeSlide.indexOf(filledBase) > metronomeSlide.indexOf(pendulum) + pendulum.length);
  assert.ok(metronomeSlide.indexOf('data-demo-signature-beat') > metronomeSlide.indexOf(filledBase));
  const buttons = [...result.body.matchAll(/<button\b[^>]*aria-label="([^"]+)"[^>]*>/g)];
  assert.deepEqual(buttons.map(([, label]) => label), ['More', 'Dark mode', 'Sound', 'Play', 'Replay', 'Loop', 'Fullscreen']);
  assert.match(result.body, /data-demo-more[^>]*aria-expanded="false"[^>]*aria-controls="demo-playback"/);
  const playbackMenu = result.body.match(/<div\b[^>]*id="demo-playback"[^>]*hidden[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(playbackMenu);
  assert.doesNotMatch(playbackMenu[1], /<a\b/);
  assert.match(result.body, /data-demo-dark-mode[^>]*title="Toggle dark mode"[^>]*>\s*<svg[^>]*><use href="\/icons\.svg#moon"/);
  assert.doesNotMatch(result.body, /data-demo-download|Download video/);
  assert.match(result.body, /data-demo-replay[^>]*aria-label="Replay"[^>]*title="Restart demo"[^>]*>\s*<svg[^>]*><use href="\/icons\.svg#reset"/);
  assert.doesNotMatch(result.body, /demo-video\.js/);
  assert.equal(fs.existsSync(path.join(root, 'js', 'demo-video.js')), false);
  assert.deepEqual(buttons.filter(([markup]) => markup.includes('aria-pressed')).map(([markup]) => markup.match(/aria-pressed="([^"]+)"/)[1]),
    ['true', 'true', 'true', 'false', 'false']);
  const opening = result.body.match(/<section\b[^>]*data-demo-slide[\s\S]*?<\/section>/)[0];
  assert.match(opening, /data-duration="6000"/);
  assert.match(opening, /#logo/);
  assert.match(opening, /<p class="demo-tagline" data-demo-slogan hidden>Free online audio tools\.<\/p>/);
  assert.equal((result.body.match(/Free online audio tools\.<\/p>/g) || []).length, 1);
  const turntableSlide = result.body.match(/<section\b[^>]*aria-labelledby="demo-turntable"[\s\S]*?<\/section>/)[0];
  assert.match(turntableSlide, /#turntable"/);
  const platter = turntableSlide.match(/<g\b[^>]*data-demo-platter[^>]*>[\s\S]*?<\/g>/)[0];
  assert.match(platter, /<line x1="218\.125" y1="97" x2="218\.125" y2="256" stroke="currentColor"/);
  assert.doesNotMatch(platter, /<circle/);
  assert.doesNotMatch(turntableSlide, /data-demo-tonearm|<rect/);
  const ending = [...result.body.matchAll(/<section\b[^>]*data-demo-slide[\s\S]*?<\/section>/g)]
    .slice(-7).map(([markup]) => markup);
  assert.match(ending[0], /href="\/icons\.svg\?v=\d+#index"/);
  assert.doesNotMatch(ending[0], /#logo|pekosoft\.net/);
  for (const [index, [label, icon]] of [
    ['Simple', 'star'],
    ['Documented', 'help'],
    ['Secure', 'lock'],
    ['Source available', 'github'],
    ['Customizable', 'settings']
  ].entries()) {
    const point = ending[index + 1];
    assert.match(point, /data-duration="1000"/);
    assert.match(point, index === 4
      ? /<svg class="demo-icon" data-demo-point-icon="fade"/
      : /<svg class="demo-icon" data-demo-point-icon viewBox/);
    assert.ok(point.includes(`>${label}</h1>`), label);
    assert.ok(point.includes(`#${icon}"`), icon);
  }
  assert.match(ending[6], /<p class="demo-tagline demo-url" data-demo-url aria-label="pekosoft\.net">/);
  assert.match(ending[6], /<a class="demo-url-typing" data-demo-url-link="\/" aria-label="pekosoft\.net"><span data-demo-url-text aria-hidden="true"><\/span><span class="demo-caret" data-demo-url-caret aria-hidden="true"><\/span><\/a>/);
  assert.doesNotMatch(ending[6], /<a\b[^>]*\shref=/);
  assert.doesNotMatch(ending[6], /<svg/);
  assert.equal((result.body.match(/href="\/assets\.svg#logo"/g) || []).length, 1);
  const buttonContent = [...result.body.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/g)];
  for (const [, content] of buttonContent) {
    assert.equal(content.replace(/<svg\b[\s\S]*?<\/svg>/g, '').trim(), '');
  }
  assert.doesNotMatch(result.body, /<input\b|<linearGradient\b|See sound in motion|Find your next sound/);

  const routing = fs.readFileSync(path.join(root, '.htaccess'), 'utf8');
  assert.match(routing, /RewriteRule \^demo\\\.php\$ \/demo \[R=301,L\]/);
  assert.match(routing, /RewriteRule \^\(beta\|buy_us_coffee\|contact\|updates\|stats\|about\|help\|history\|dev\|demo\)\$ \/\$1\.php \[END\]/);
});

test('demo Calculator scrolls its original double note after the individual notes and repeats seamlessly', () => {
  const result = renderPhp('demo.php', '', {
    setup: "$_SERVER['REQUEST_URI'] = '/demo';"
  });
  assert.equal(result.status, 200);
  assert.equal(result.diagnostics, '');
  const calculatorSlide = result.body.match(/<section\b[^>]*aria-labelledby="demo-bpm-calculator"[\s\S]*?<\/section>/);
  assert.ok(calculatorSlide);
  assert.match(calculatorSlide[0], /<g clip-path="url\(#demo-calculator-display\)">\s*<g class="demo-moving-part" data-demo-notes>/);
  assert.match(calculatorSlide[0], /#bpm_calculator" mask="url\(#demo-calculator-housing\)"/);
  const noteStream = calculatorSlide[0].match(/<g class="demo-moving-part" data-demo-notes>([\s\S]*?)<\/g>/)[1];
  const noteSymbols = [...noteStream.matchAll(/href="\/icons\.svg\?v=\d+#([^"]+)"/g)]
    .map(([, symbol]) => symbol);
  assert.deepEqual(noteSymbols, ['1_2', '1_4', '1_8', '1_16', 'bpm_calculator', '1_2', '1_4']);
  assert.match(noteStream, /<svg x="1128"[^>]*viewBox="144 64 224 224">\s*<use[^>]*#bpm_calculator" width="512" height="512"><\/use>\s*<\/svg>/);
  const notePositions = [...noteStream.matchAll(/<(?:use|svg)\b[^>]*\bx="(\d+)"/g)].map(([, x]) => Number(x));
  assert.equal(notePositions[0], 104);
  assert.equal(notePositions[5] - notePositions[0], 1280);
  assert.equal(notePositions[6] - notePositions[1], 1280);
  assert.doesNotMatch(calculatorSlide[0], /data-demo-final-note|data-demo-tempo/);
});

test('Beta embeds its own promo with the Beta tools, icon and ending link', () => {
  const beta = renderPhp('beta.php');
  assert.equal(beta.status, 200);
  assert.equal(beta.diagnostics, '');
  assert.match(beta.body, /class="standard site-intro-frame"[\s\S]*?Pekosoft Beta is free online audio tools\. Not ready for real use!<\/p>[\s\S]*?title="Pekosoft Beta demo"/);
  assert.match(beta.body, /<iframe src="\/demo\?embedded=1&amp;variant=beta" title="Pekosoft Beta demo"[^>]*allowfullscreen/);
  const cards = [...beta.body.matchAll(/<a href="\/([^"]+)" class="tool-card-icon"[^>]*>\s*<svg class="large-icon"[\s\S]*?<\/svg>\s*<\/a>\s*<h1><a href="\/\1">([^<]+)<\/a><\/h1>\s*<p>([^<]+)<\/p>/g)].map(match => match[1]);
  assert.equal(cards.length, 18);
  assert.ok(cards.includes('synthesizer'));

  const promo = renderPhp('demo.php', 'embedded=1&variant=beta');
  assert.equal(promo.status, 200);
  assert.equal(promo.diagnostics, '');
  const scenes = [...promo.body.matchAll(/data-demo-beta-tool="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(scenes, cards);
  const synthScene = promo.body.match(/data-demo-beta-tool="synthesizer"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(synthScene, /<path data-beta-synth-wave[^>]*stroke-linecap="butt" stroke-linejoin="miter"/);
  assert.equal([...promo.body.matchAll(/data-beta-shape/g)].length, 4);
  const systemScene = promo.body.match(/data-demo-beta-tool="system"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...systemScene.matchAll(/data-beta-system/g)].length, 2);
  assert.doesNotMatch(systemScene, /<text\b/);
  const tunerScene = promo.body.match(/data-demo-beta-tool="tuner"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...tunerScene.matchAll(/data-beta-fork\s/g)].length, 1);
  assert.doesNotMatch(tunerScene, /<text\b|data-beta-needle/);
  assert.match(tunerScene, /<circle data-beta-fork-base cx="256" cy="480" r="32"/);
  const pianoScene = promo.body.match(/data-demo-beta-tool="piano"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...pianoScene.matchAll(/<path data-beta-piano-key[^>]*fill="var\(--white\)"[^>]*stroke="none"[^>]*stroke-width="14"/g)].length, 3);
  assert.doesNotMatch(pianoScene, /data-beta-press|<use/);
  assert.match(promo.body, /data-duration="4000" data-demo-beta-tool="audio_player"/);
  assert.match(promo.body, /<script src="\/js\/guitar_sound\.js\?v=\d+"><\/script>/);
  const playerScene = promo.body.match(/data-demo-beta-tool="audio_player"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...playerScene.matchAll(/data-beta-press/g)].length, 3);
  const calculatorScene = promo.body.match(/data-demo-beta-tool="audio_calculator"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...calculatorScene.matchAll(/data-beta-meter=/g)].length, 8);
  assert.doesNotMatch(calculatorScene, /data-beta-press/);
  assert.match(promo.body, /data-beta-sector="8"[\s\S]*?data-beta-sector="4"[\s\S]*?data-beta-sector="2"/);
  assert.match(promo.body, /<use data-beta-curve href="\/icons\.svg\?v=\d+#bpm_curve"/);
  assert.match(promo.body, /<line data-beta-curve-playhead\b/);
  assert.doesNotMatch(promo.body, /data-beta-curve-played/);
  assert.doesNotMatch(playerScene, /stroke=|data-beta-(?:wave|head)/);
  const circleScene = promo.body.match(/data-demo-beta-tool="bpm_circle"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...circleScene.matchAll(/data-beta-segment=/g)].length, 14);
  assert.match(circleScene, /<g data-beta-circle-outline[^>]*stroke="var\(--white\)" stroke-width="8"/);
  assert.doesNotMatch(circleScene, /data-beta-beat/);
  const fifthsScene = promo.body.match(/data-demo-beta-tool="circle_of_fifths"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(fifthsScene, /<path data-beta-relative-sector/);
  assert.match(fifthsScene, /<text data-beta-relative-minor[^>]*>Am<\/text>/);
  assert.doesNotMatch(fifthsScene, /data-beta-note/);
  const clockScene = promo.body.match(/data-demo-beta-tool="clock"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...clockScene.matchAll(/data-beta-clock-mark/g)].length, 4);
  assert.equal([...clockScene.matchAll(/data-beta-clock-dot/g)].length, 8);
  const notepadScene = promo.body.match(/data-demo-beta-tool="notepad"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.equal([...notepadScene.matchAll(/data-beta-line/g)].length, 4);
  assert.doesNotMatch(notepadScene, /data-beta-caret/);
  const visualizerScene = promo.body.match(/data-demo-beta-tool="visualizer"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(visualizerScene, /<use data-beta-visualizer href="\/icons\.svg\?v=\d+#visualizer"/);
  assert.doesNotMatch(visualizerScene, /<circle|data-beta-(?:star|wave)/);
  const referenceScene = promo.body.match(/data-demo-beta-tool="reference"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(referenceScene, /<use href="\/icons\.svg\?v=\d+#reference"/);
  assert.equal([...referenceScene.matchAll(/data-beta-reference-cell/g)].length, 6);
  assert.doesNotMatch(referenceScene, /data-beta-reference-leaf/);
  assert.match(promo.body, /\/js\/demo_hello\.js\?v=\d+/);
  assert.match(promo.body, /<text data-beta-speech[^>]*>HELLO WORLD<\/text>/);
  const videoPlayerScene = promo.body.match(/data-demo-beta-tool="video_player"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(videoPlayerScene, /<g data-beta-clapper transform="rotate\(-18\.5 37 213\)"/);
  assert.doesNotMatch(videoPlayerScene, /#film"/);
  assert.match(videoPlayerScene, /<rect data-beta-clapper-label x="88" y="244" width="374"/);
  assert.doesNotMatch(videoPlayerScene, /data-beta-(?:head|play|pause)\b|M115 276H435/);
  const documented = promo.body.match(/aria-labelledby="demo-point-documented"[\s\S]*?<\/section>/)?.[0] ?? '';
  assert.match(documented, /<use href="\/icons\.svg\?v=\d+#help"/);
  assert.doesNotMatch(documented, /#reference"/);
  assert.match(promo.body, /data-demo-slogan hidden>Beta<\/p>/);
  assert.doesNotMatch(promo.body, /data-demo-beta-ring|data-demo-beta-motion|#0080ff/i);
  for (const marker of ['meter', 'press', 'sector', 'curve-playhead', 'related', 'hour', 'minute', 'second']) {
    assert.match(promo.body, new RegExp('data-beta-' + marker));
  }
  assert.match(promo.body, /data-demo-floppy[^>]*>\s*<use href="\/icons\.svg\?v=\d+#beta"/);
  assert.match(promo.body, /data-demo-url-link="\/beta" aria-label="pekosoft\.net\/beta"/);
  assert.doesNotMatch(promo.body, /data-demo-pendulum|data-demo-platter/);

  const official = renderPhp('demo.php', 'embedded=1');
  assert.doesNotMatch(official.body, /data-demo-beta-tool|data-demo-url-link="\/beta"/);
  assert.match(official.body, /data-demo-pendulum/);
});

test('TOC omits Demo and Share stays in Settings on official and beta pages', () => {
  for (const file of ['index.php', 'tools\\metronome.php', 'beta.php', 'tools\\audio_player.php']) {
    const result = renderPhp(file, '', {
      setup: file === 'index.php' ? "$_SERVER['REQUEST_URI'] = '/';" : ''
    });
    assert.equal(result.status, 200, file);
    assert.equal(result.diagnostics, '', file);
    const toc = result.body.slice(result.body.indexOf('<div id="toc"'), result.body.indexOf('<div id="settings-menu-container"'));
    assert.doesNotMatch(toc, /data-href="\/demo"/, file);
    const beta = file === 'beta.php' || file.endsWith('audio_player.php');
    for (const href of ['/buy_us_coffee', '/contact', '/updates', '/stats']) {
      assert.equal(toc.includes(`data-href="${href}"`), !beta, `${file}: ${href}`);
    }
    if (beta) {
      assert.match(toc, /data-href="\/beta" data-front-page-icon="beta"/, file);
      assert.doesNotMatch(toc, /data-href="\/"/, file);
    } else {
      assert.match(toc, /data-href="\/" title="Pekosoft"/, file);
    }
    assert.match(result.body, /id="settings-panel"[\s\S]*id="toggle-fullscreen-button"[\s\S]*id="share-settings-button"[\s\S]*id="play-site-button"/, file);
    const shareButton = result.body.match(/<button id="share-settings-button"[^>]*>/)[0];
    assert.doesNotMatch(shareButton, /data-href=/, file);
    assert.equal((result.body.match(/id="share-settings-button"/g) || []).length, 1, file);
    assert.doesNotMatch(result.body, /id="share-toc-button"/, file);
  }
});

test('Pekosoft panel toggles and quick Settings retain accessible controls', () => {
  const { body } = renderPhp('index.php', '', { setup: "$_SERVER['REQUEST_URI'] = '/';" });
  assert.match(body, /id="toggle-menu-button"[^>]*aria-controls="toc"/);
  assert.match(body, /id="toc"[^>]*>\s*<button id="toggle-menu-close-button"[^>]*>[\s\S]*?#burger/);
  const quick = body.match(/<div class="settings-quick-actions"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert.ok(quick);
  assert.deepEqual(
    [...quick.matchAll(/<button[^>]*aria-label="([^"]+)"[^>]*>/g)].map(([, label]) => label),
    ['Dark mode', 'Fullscreen', 'Screen saver', 'Share', 'Reset', 'Close Settings']
  );
  assert.doesNotMatch(quick, /<\/svg>\s*[^<\s]/);
  assert.match(body, /id="toggle-settings-panel-button"[^>]*aria-controls="settings-panel"/);
  assert.match(body, /<div class="toc-close">\s*<button id="close-menu-bottom-button"[^>]*aria-controls="toc"[^>]*>\s*<svg[^>]*><use href="\/icons.svg#close"/);
  assert.match(body, /<div class="settings-panel-close">\s*<button id="close-settings-bottom-button"[^>]*aria-controls="settings-panel"[^>]*>\s*<svg[^>]*><use href="\/icons.svg#close"/);
});

test('TOC omits empty groups on standalone pages and preserves release and module navigation', () => {
  for (const [file, query, hasReleaseMenu, hasModules] of [
    ['buy_us_coffee.php', '', false, false],
    ['contact.php', '', false, false],
    ['updates.php', '', false, false],
    ['stats.php', '', false, false],
    ['help.php', 't=index', true, false],
    ['tools\\metronome.php', '', true, true]
  ]) {
    const result = renderPhp(file, query);
    assert.equal(result.status, 200, file);
    assert.equal(result.diagnostics, '', file);
    const toc = result.body.slice(result.body.indexOf('<div id="toc"'), result.body.indexOf('<div id="settings-menu-container"'));
    assert.doesNotMatch(toc, /<div(?: id="toc-module-items")? class="toc-column">\s*<\/div>/, file);
    for (const label of ['Tool', 'Help', 'History', 'About']) {
      assert.equal(toc.includes(`aria-label="${label}"`), hasReleaseMenu, `${file}: ${label}`);
    }
    assert.equal(toc.includes('id="toc-module-items"'), hasModules, file);
    if (hasModules) assert.match(toc, /id="tool-toggle-toc-button"/, file);
    assert.doesNotMatch(toc, /data-href="\/demo"/, file);
    for (const href of ['/buy_us_coffee', '/contact', '/updates', '/stats']) {
      assert.ok(toc.includes(`data-href="${href}"`), `${file}: ${href}`);
    }
  }
});

test('developer controls move out of Settings and render once on the clean Dev page', () => {
  const controlIds = ['grid', 'grid-size-value', 'settings-grid-size-knob', 'toggle-alpha', 'background-image', 'background-image-picker'];
  for (const file of ['index.php', 'tools\\metronome.php', 'beta.php', 'dev.php']) {
    const result = renderPhp(file, '', {
      setup: file === 'dev.php' ? "$_SERVER['REQUEST_URI'] = '/dev';" : ''
    });
    assert.equal(result.status, 200, file);
    assert.equal(result.diagnostics, '', file);
    const start = result.body.indexOf('<div id="settings-panel"');
    const end = result.body.indexOf('id="speed-of-sound-knob"', start);
    assert.ok(start >= 0 && end > start, file);
    const settings = result.body.slice(start, end);
    for (const id of controlIds) {
      assert.ok(!settings.includes(`id="${id}"`), `${id} must not appear in Settings`);
      assert.equal(result.body.split(`id="${id}"`).length - 1, file === 'dev.php' ? 1 : 0, `${file}: ${id}`);
    }
    if (file === 'dev.php') {
      assert.match(result.body, /<title>Pekosoft - Dev<\/title>/);
      assert.match(result.body, /rel="canonical" href="https:\/\/pekosoft.net\/dev"/);
      assert.match(result.body, /src="\/js\/settings\.js\?v=/);
    }
  }
});

test('General Help excludes Dev-only controls', () => {
  const help = renderPhp('help.php', 't=index');
  assert.equal(help.status, 200);
  assert.equal(help.diagnostics, '');
  for (const [name, kind] of [['Grid', 'option'], ['Alpha', 'option'], ['Size', 'knob'], ['Background', 'field']]) {
    assert.ok(!help.body.includes(`<h1>${name} <span class="object">${kind}</span></h1>`), name);
  }
  assert.doesNotMatch(help.body, /href="\/dev"/);
});

test('General Help avoids beta tool examples in shared entries', () => {
  const help = renderPhp('help.php', 't=index');
  assert.equal(help.status, 200);
  assert.equal(help.diagnostics, '');
  for (const [heading, betaNames] of [
    ['Bright', /\b(?:Player|Icons)\b/],
    ['Table view', /\b(?:Drum Machine|Reference)\b/],
    ['Decimals', /\bAudio Calculator\b/]
  ]) {
    const text = help.body.match(new RegExp(`<h1>${heading}(?:\\s*<span[^>]*>[^<]*<\\/span>)?<\\/h1>([\\s\\S]*?)<\\/div>`))?.[1];
    assert.ok(text, heading);
    assert.doesNotMatch(text, betaNames, heading);
  }
});

test('Unpublished meter documentation is hidden in General Help', () => {
  for (const release of ['index', 'metronome', 'bpm_calculator', 'tap_pad', 'turntable']) {
    const help = renderPhp('help.php', `t=${release}`);
    assert.equal(help.status, 200, release);
    assert.equal(help.diagnostics, '', release);
    const visibleHelp = help.body.replace(/<div class="feature-row border" hidden>[\s\S]*?<\/div>\s*<\/div>/g, '');
    for (const heading of [/<h1>Phasescope /, /<h1>Bit /]) {
      if (release === 'index') assert.match(help.body, heading);
      assert.doesNotMatch(visibleHelp, heading, release);
    }
  }
});

test('tool Help links shared Meters documentation to General Help without legacy copies', () => {
  for (const release of [
    'bpm_calculator', 'bpm_circle', 'bpm_curve', 'circle_of_fifths', 'drum_machine',
    'metronome', 'piano', 'audio_player', 'tap_pad', 'tuner', 'turntable'
  ]) {
    const result = renderPhp('help.php', `t=${release}`);
    assert.equal(result.status, 200, release);
    assert.equal(result.diagnostics, '', release);
    assert.match(result.body, /<h1>Meters <span class="object">module<\/span><\/h1>/, release);
    assert.match(result.body, /href="\/help\?t=index&amp;e=meters&amp;k=module"/, release);
    assert.doesNotMatch(result.body, /<h1>(Spectroscope|Spectrogram|Level|Oscilloscope|Wavescope) <span class="object">button<\/span>/, release);
  }
});

test('meter contextual Help targets the matching General Help entries', () => {
  const help = renderPhp('help.php', 't=index');
  const tool = renderPhp('tools\\metronome.php');
  assert.equal(help.status, 200);
  assert.equal(help.diagnostics, '');
  assert.equal(tool.diagnostics, '');
  for (const [id, heading, helpKey = heading] of [
    ['tool-spectroscope-button', 'Spectroscope'], ['tool-spectrogram-button', 'Spectrogram'],
    ['tool-level-button', 'Level'], ['tool-loudness-button', 'Loudness meter'],
    ['tool-oscilloscope-button', 'Oscilloscope'], ['tool-wavescope-button', 'Wavescope'],
    ['tool-phasescope-button', 'Phasescope'], ['tool-bit-meter-button', 'Bit'],
    ['meters-play-button', 'Play', 'Meters play'], ['meters-next-button', 'Next'],
    ['meters-all-button', 'All'], ['meters-titles-button', 'Titles'], ['meters-mono-button', 'Mono'], ['meters-freeze-button', 'Freeze'],
    ['meters-crosshair-button', 'Crosshair'], ['tool-guides-button', 'Guides'],
    ['tool-bright-button', 'Bright'], ['tool-rulers-button', 'Rulers'],
    ['tool-color-button', 'Color'], ['meters-save-button', 'Save Bitmap'],
    ['meters-copy-button', 'Copy'], ['meters-loudness-reset-button', 'Reset loudness']
  ]) {
    const button = tool.body.match(new RegExp(`<button id="${id}"[^>]*>[\\s\\S]*?</button>`))?.[0];
    assert.ok(button, id);
    assert.match(button, /data-help-release="index"/, id);
    const entry = button.match(/data-help-entry="([^"]+)"/)?.[1]
      || button.match(/class="button-text">([^<]+)<\/span>/)?.[1];
    assert.equal(entry?.toLowerCase(), helpKey.toLowerCase(), `${id}: Help entry`);
    const attributes = helpKey === heading ? '' : ` data-help-entry="${helpKey}"`;
    assert.ok(help.body.includes(`<h1${attributes}>${heading} <span class="object">button</span></h1>`), heading);
  }
});

test('Meters tabs display the requested abbreviated labels', () => {
  const meters = renderPhp('meters.php');
  assert.equal(meters.status, 200);
  assert.equal(meters.diagnostics, '');
  const labels = Array.from(meters.body.matchAll(
    /<button\b[^>]*\bid="(tool-(?:spectroscope|loudness|oscilloscope|wavescope|phasescope)-button)"[^>]*>[\s\S]*?<span class="button-text">([^<]+)<\/span>/g
  ), match => [match[1], match[2]]);
  assert.deepEqual(labels, [
    ['tool-spectroscope-button', 'SPECTRO'],
    ['tool-loudness-button', 'LOUDNESS'],
    ['tool-oscilloscope-button', 'OSCILLO'],
    ['tool-wavescope-button', 'WAVE'],
    ['tool-phasescope-button', 'PHASE']
  ]);
});

test('Loudness tab keeps its full name outside its visible button label', () => {
  const meters = renderPhp('meters.php');
  const button = meters.body.match(/<button id="tool-loudness-button"[^>]*>/)?.[0];
  assert.ok(button);
  assert.match(button, /title="Loudness meter"/);
  assert.match(button, /aria-label="Loudness meter"/);
  assert.match(button, /data-status-label="Loudness meter\."/);
  assert.match(button, /data-module-tab="Loudness meter"/);
  assert.match(button, /data-help-entry="Loudness meter"/);
});

test('Phasescope and Bit meter retain their hidden views and Help entries', () => {
  const meters = renderPhp('meters.php');
  const help = renderPhp('help.php', 't=index');
  const css = fs.readFileSync(path.join(root, 'css', 'index.css'), 'utf8');
  assert.equal(meters.status, 200);
  assert.equal(help.status, 200);
  for (const [buttonId, frameId, canvasId, heading] of [
    ['tool-phasescope-button', 'meters-frame-phasescope', 'phasescope', 'Phasescope'],
    ['tool-bit-meter-button', 'meters-frame-bit_meter', 'bit-meter', 'Bit']
  ]) {
    const button = meters.body.match(new RegExp(`<button\\b[^>]*\\bid="${buttonId}"[^>]*>[\\s\\S]*?<\\/button>`))?.[0];
    const frame = meters.body.match(new RegExp(`<div\\b[^>]*\\bid="${frameId}"[^>]*>`))?.[0];
    assert.ok(button && frame);
    assert.match(button, /\shidden(?:\s|>)/);
    assert.match(frame, /\shidden(?:\s|>)/);
    assert.ok(meters.body.includes(`id="${canvasId}"`));
    assert.match(help.body, new RegExp(`<div class="feature-row border" hidden>(?:(?!<div class="feature-row)[\\s\\S])*?<h1>${heading} `));
  }
  assert.match(css, /#meters-container \.module-tabs button\[hidden\],/);
  assert.match(css, /#meters-container \.meter-frame\[hidden\]\s*\{\s*display: none;/);
  assert.match(css, /\.feature-row\[hidden\]\s*\{\s*display: none;/);
});

test('launch introduction and shared previews use the approved product description', () => {
  const frontPage = renderPhp('index.php');
  const help = renderPhp('help.php', 't=index');
  assert.equal(frontPage.status, 200);
  assert.equal(help.status, 200);
  assert.equal(frontPage.diagnostics, '');
  assert.equal(help.diagnostics, '');
  assert.match(frontPage.body, /<meta name="description" content="Free online audio tools\.">/);
  assert.match(frontPage.body, /<meta property="og:description" content="Free online audio tools\.">/);
  const intro = frontPage.body.match(/<p class="site-intro">([^]*?)<\/p>/)?.[1];
  assert.equal(intro?.replace(/<\/?a\b[^>]*>/g, ''), 'Pekosoft is free online audio tools. Fast, responsive and straightforward to use.');
  const helpText = help.body.replace(/<\/?a\b[^>]*>/g, '').replace(/\s+/g, ' ');
  assert.match(helpText, /Pekosoft is free online audio tools\. Have fun with Metronome, BPM Calculator, Tap Pad and Turntable\./);
  assert.doesNotMatch(help.body, /alpha versions|Not ready for real use|<h1>Open source<\/h1>/);
  assert.match(help.body, /<h1>Source available<\/h1>/);
});

test('private route restriction leaves public pages, tool redirects and the Updates feed reachable', () => {
  const routing = fs.readFileSync(path.join(__dirname, '..', '.htaccess'), 'utf8');
  const rule = routing.match(/^RewriteRule (\S+) - \[R=404,L\]$/m)?.[1];
  assert.ok(rule, 'A private-route restriction must be present');
  const privatePath = new RegExp(rule);
  for (const url of ['elements/head.php', 'elements/toc.php', 'data', 'data/updates.json']) {
    assert.ok(privatePath.test(url), url);
  }
  for (const url of ['', 'index.php', 'metronome', 'tools/metronome.php', 'help', 'updates', 'stats', 'updates_data.php', 'icons.svg', 'css/main.css']) {
    assert.ok(!privatePath.test(url), url);
  }
});

test('official controls and global Sound and Rulers have matching contextual Help destinations', () => {
  for (const [release, heading, kind] of [['metronome', 'Weight', 'button'], ['turntable', 'Hole', 'knob'], ['turntable', 'Label', 'knob'], ['turntable', 'Record', 'knob'], ['turntable', 'Jukebox', 'button']]) {
    const help = renderPhp('help.php', `t=${release}`);
    assert.equal(help.status, 200);
    assert.equal(help.diagnostics, '');
    assert.ok(help.body.includes(`<h1>${heading} <span class="object">${kind}</span></h1>`), release);
  }
  const help = renderPhp('help.php', 't=index');
  for (const release of ['metronome', 'bpm_calculator', 'tap_pad', 'turntable']) {
    const tool = renderPhp(`tools\\${release}.php`);
    assert.equal(tool.status, 200, release);
    assert.equal(tool.diagnostics, '', release);
    for (const name of ['Sound', 'Rulers']) {
      const button = tool.body.match(new RegExp(`<button[^>]*data-setting-toggle="${name.toLowerCase()}"[^>]*>`))?.[0];
      assert.match(button || '', /data-help-release="index"/, `${release}: ${name}`);
      assert.ok(button.includes(`data-help-entry="${name}"`), `${release}: ${name}`);
      assert.ok(help.body.includes(`<h1>${name} <span class="object">option</span></h1>`), name);
    }
  }
});

test('About headings show the name, version and parenthesized date without a trailing version period', () => {
  for (const [slug, name] of [
    ['metronome', 'Metronome'],
    ['tap_pad', 'Tap Pad'],
    ['tuner', 'Tuner'],
    ['index', 'Pekosoft']
  ]) {
    const [, , version, date] = fs.readFileSync(path.join(root, 'about', `${slug}.txt`), 'utf8').trim().split(/\r?\n/);
    const result = renderPhp('about.php', `t=${slug}`);
    assert.equal(result.status, 200, slug);
    assert.equal(result.diagnostics, '', slug);
    assert.equal(result.body.match(/<h1 class="release-header">([^<]+)<\/h1>/)?.[1], `${name} ${version} (${date})`, slug);
  }
});

test('failed About metadata reads are logged and return only the 500 page', t => {
  const documentRoot = createFixture(t);
  fs.mkdirSync(path.join(documentRoot, 'about'));
  fs.writeFileSync(path.join(documentRoot, 'about', 'index.txt'), 'Metadata');
  fs.writeFileSync(path.join(documentRoot, '500.php'), '<?php http_response_code(500); echo "Read failure page";');
  const result = renderPhp('about.php', 't=index', {
    documentRoot,
    load: `
      $source = file_get_contents($argv[1]);
      eval('namespace ReadFailure;
        function file($filename, $flags) {
          return \\\\file($filename . ".missing", $flags);
        }
        ?>' . $source);
    `
  });
  assert.equal(result.status, 500);
  assert.equal(result.body, 'Read failure page');
  assert.match(result.diagnostics, /About: file\(/);
  assert.doesNotMatch(result.diagnostics, /Fatal error|TypeError/);
});


test('Pre supports the shared icon and text modes in every tool with Meters', () => {
  const pages = ['bpm_calculator', 'bpm_circle', 'bpm_curve', 'circle_of_fifths', 'drum_machine',
    'metronome', 'piano', 'audio_player', 'tap_pad', 'tuner', 'turntable', 'video_player'];
  for (const page of pages) {
    const { body, status } = renderPhp(`tools/${page}.php`);
    assert.equal(status, 200, page);
    const matches = [...body.matchAll(/<button[^>]*id="meters-pre-button"[^>]*>[\s\S]*?<\/button>/g)];
    assert.equal(matches.length, 1, page);
    const button = matches[0][0];
    assert.match(button, /aria-label="Pre".*aria-pressed="false".*data-help-entry="Pre"/);
    assert.equal([...button.matchAll(/<svg\b/g)].length, 1, page);
    assert.match(button, /#pre"/);
    assert.match(button, /<span class="button-text">Pre<\/span>/);
    assert.doesNotMatch(button, /\bicon-only\b/);
  }
});

test('Only flush table scrollers opt into the existing module side frame', () => {
  for (const [file, expected] of [
    ['tools/reference.php', 1], ['tools/audio_player.php', 3], ['tools/video_player.php', 3],
    ['tools/drum_machine.php', 2], ['tools/bpm_calculator.php', 0], ['updates.php', 0]
  ]) {
    const { body, status } = renderPhp(file);
    assert.equal(status, 200, file);
    assert.equal([...body.matchAll(/class="[^"]*\btable-uses-module-frame\b[^"]*"/g)].length, expected, file);
  }
});

test('retired Player URL has no entry point or release subpages', () => {
  assert.equal(fs.existsSync(path.join(root, 'tools', 'player.php')), false);
  for (const page of ['help', 'history', 'about']) {
    const result = renderPhp(page + '.php', 't=player');
    assert.equal(result.status, 404);
    assert.match(result.body, /404 Error/);
  }
});

test('Audio Calculator Instrument has separate Guides, Rulers and Bright controls and Help', () => {
  const tool = renderPhp('tools/audio_calculator.php');
  assert.equal(tool.status, 200);
  const help = renderPhp('help.php', 't=audio_calculator');
  assert.equal(help.status, 200);
  const instrument = tool.body.slice(tool.body.indexOf('id="tool-container"'), tool.body.indexOf('<!-- CONTROLS -->'));
  assert.doesNotMatch(instrument, /toggle-values-button/);
  for (const label of ['Guides', 'Rulers', 'Bright']) {
    const id = label.toLowerCase();
    assert.match(instrument, new RegExp(`id="instrument-${id}-button" data-help-entry="Instrument ${id}"`));
    assert.match(help.body, new RegExp(`<h1 data-help-entry="Instrument ${id}">${label} `));
  }
});

test('BPM Curve has independent Instrument and Timeline Rulers controls and contextual Help', () => {
  const tool = renderPhp('tools/bpm_curve.php');
  assert.equal(tool.status, 200);
  assert.match(tool.body, /id="instrument-rulers-button" data-help-entry="Instrument rulers"/);
  assert.match(tool.body, /id="instrument-bright-button" data-help-entry="Instrument bright"/);
  assert.match(tool.body, /id="rulers-button" data-help-entry="Timeline rulers"/);
  assert.match(tool.body, /class="timeline-ruler-layout"/);
  const help = renderPhp('help.php', 't=bpm_curve');
  assert.match(help.body, /<h1 data-help-entry="Instrument bright">Bright /);
  for (const section of ['Instrument', 'Timeline']) {
    assert.ok(help.body.includes(`<h1 data-help-entry="${section} rulers">Rulers `));
  }
});

test('Pekosoft supplies a versioned static dust tile instead of the accent gradient', () => {
  const result = renderPhp('site_ui.php');
  const asset = path.join(root, 'svg', 'dust.svg');
  assert.equal(result.status, 200);
  assert.match(result.body, new RegExp('data-background="/svg/dust\\.svg\\?v='
    + Math.floor(fs.statSync(asset).mtimeMs / 1000) + '"'));
  assert.match(fs.readFileSync(asset, 'utf8'), /<rect width="960" height="720" fill="#000"\/>/);
  const css = fs.readFileSync(path.join(root, 'css', 'index.css'), 'utf8');
  assert.match(css, /body > \.site-background \{[^}]*background-repeat: repeat;/);
  assert.match(css, /body > \.site-background\.background-photo::after \{\s*content: none;/);
});

test('Speech registers supported modules and omits unavailable audio controls', () => {
  const speech = renderPhp('tools/speech.php');
  assert.equal(speech.status, 200);
  assert.equal(speech.diagnostics, '');
  assert.match(speech.body, /<title>Pekosoft - Speech<\/title>/);
  for (const id of ['tool', 'controls', 'playlist']) {
    assert.match(speech.body, new RegExp('id="' + id + '-container"'));
  }
  assert.match(speech.body, /data-href="\/speech"/);
  assert.doesNotMatch(speech.body, /id="(?:meters-container|meters-toggle-toc-button|speech-download|speech-format|open-in-audio-player-button)"/);
  assert.doesNotMatch(speech.body, /\/js\/audio_formats\.js/);
  assert.match(speech.body, /id="speech-multicolor"/);
  assert.match(speech.body, /id="speech-loop"/);
  assert.match(speech.body, /id="speech-add-controls"/);
  assert.match(speech.body, /type="range" id="volume-slider"/);
  assert.doesNotMatch(speech.body, /id="speech-volume-knob"/);
  const help = renderPhp('help.php', 't=speech');
  assert.equal(help.status, 200);
  assert.match(help.body, /<title>Pekosoft - Help - Speech<\/title>/);
  assert.doesNotMatch(help.body, /<h1>(?:Meters|Download|Format|Open in Audio Player)\s*<span/);
  assert.match(renderPhp('beta.php').body, /For turning text into speech\./);
});

test('Synthesizer provides the six modules and its independent sound library', () => {
  const page = renderPhp('tools/synthesizer.php');
  assert.equal(page.status, 200);
  assert.equal(page.diagnostics, '');
  for (const module of ['tool', 'controls', 'timeline', 'meters', 'panel', 'playlist']) {
    assert.match(page.body, new RegExp('id="' + module + '-container"'));
  }
  assert.equal([...page.body.matchAll(/data-synth-preset=/g)].length, 28);
  assert.equal([...page.body.matchAll(/data-synth-knob=/g)].length, 6);
  assert.match(page.body, /id="synth-waveform"/);
  assert.match(page.body, /id="synth-track-targets" role="group" aria-label="Timeline track selection"/);
  assert.match(page.body, /id="tool-container"[\s\S]*?id="synth-source-group"[\s\S]*?id="controls-container"/);
  assert.doesNotMatch(page.body, /<summary>Synthesis<\/summary>/);
  assert.match(page.body, /js\/synthesizer_graph\.js\?v=/);
  assert.match(page.body, /id="timeline-bright-button" data-shared-timeline-bright/);
  const playlist = page.body.match(/id="playlist-container"[\s\S]*?<\/table>\s*<\/div>\s*<\/div>\s*<div class="module-footer[^"]*">([\s\S]*?)<\/div>/);
  assert.ok(playlist);
  assert.match(playlist[0], /class="playlist-table scrollable table-uses-module-frame"/);
  assert.match(playlist[0], /class="synth-play-column" title="Play sound" data-compact-column/);
  assert.doesNotMatch(playlist[0], /data-synth-step/);
  assert.match(playlist[1], /id="synth-playlist-view"/);
  assert.match(playlist[1], /id="synth-export-playlist"/);
  assert.equal([...playlist[1].matchAll(/<button\b/g)].length, 2);
  assert.match(page.body, /data-synth-preset="guitar:acoustic"/);
  assert.match(page.body, /data-synth-preset="piano:piano"/);
});
