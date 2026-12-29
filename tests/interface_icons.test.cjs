const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const sprite = fs.readFileSync(path.join(__dirname, '..', 'icons.svg'), 'utf8');
function content(id) {
  const matches = [...sprite.matchAll(new RegExp(`<symbol id="${id}" viewBox="0 0 512 512">([\\s\\S]*?)<\\/symbol>`, 'g'))];
  assert.equal(matches.length, 1, id);
  return matches[0][1];
}

test('calculator icons remain unique standalone monochrome geometry', () => {
  for (const id of ['audio_calculator', 'bpm_calculator']) {
    assert.doesNotMatch(content(id), /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=|\bfont-/i, id);
    assert.match(content(id), /fill-rule="evenodd"/, id);
  }
});

test('updated interface icons remain unique standalone monochrome geometry', () => {
  for (const id of ['clock', 'countdown', 'release', 'help', 'bars', 'loop', 'beat', 'snare', 'hi_hat', 'maraca', 'tambourine', 'bongos', 'knob', 'arrow_up_down', 'center', 'asterisk', 'image', 'ip', 'external', 'pulse', 'cassette', 'bitmeter', 'cable', 'lightning', 'ohm', 'shield', 'puzzle', 'amplifier', 'bass_amplifier', 'bass_guitar', 'guitar_amplifier', 'compressor', 'dj_controller', 'monitor', 'graphics_card', 'headphones', 'printer']) {
    assert.doesNotMatch(content(id), /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=|\bfont-/i, id);
  }
});

test('General Help entries use the same tool symbols as the menu listings', () => {
  const root = path.join(__dirname, '..');
  const menu = fs.readFileSync(path.join(root, 'elements', 'burger.php'), 'utf8');
  const toolList = menu.split('data-toc-tools>')[1].split('</div>')[0];
  const tools = [...toolList.matchAll(/data-href="\/([a-z_]+)"[^>]*>\s*<svg[^>]*>\s*<use href="\/icons\.svg#([a-z_]+)"/g)];
  assert.ok(tools.length >= 20);
  for (const [, slug, icon] of tools) {
    assert.notEqual(icon, 'release');
    content(icon);
    const help = fs.readFileSync(path.join(root, 'help', `${slug}.php`), 'utf8');
    const intro = help.match(/^([\s\S]*?)<h1>General<\/h1>/)?.[1] ?? '';
    const generalIcon = intro.match(/<use href="\/icons\.svg#([a-z_]+)"/)?.[1]
      ?? help.match(/\['([a-z_]+)', 'General', ''/)?.[1];
    assert.equal(generalIcon, icon, slug);
  }
});

test('Pekosoft and Beta General Help use their own icons', () => {
  for (const icon of ['index', 'beta']) {
    content(icon);
    const help = fs.readFileSync(path.join(__dirname, '..', 'help', `${icon}.php`), 'utf8');
    const general = help.slice(0, help.indexOf('<h1>General</h1>'));
    assert.equal(general.match(/<use href="\/icons\.svg#([a-z_]+)"/)?.[1], icon);
  }
});

test('Background Help uses the image icon', () => {
  const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'index.php'), 'utf8');
  assert.match(help, /#image"><\/use><\/svg>\s*<div class="justify"><h1>Background /);
});

test('Metronome and Turntable Bend controls use the dedicated icon', () => {
  assert.doesNotMatch(content('bend'), /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=/i);
  for (const tool of ['metronome', 'turntable']) {
    const template = fs.readFileSync(path.join(__dirname, '..', 'tools', `${tool}.php`), 'utf8');
    const button = template.match(/<button id="bend-button"[\s\S]*?<\/button>/)[0];
    assert.match(button, /#bend"/);
    const help = fs.readFileSync(path.join(__dirname, '..', 'help', `${tool}.php`), 'utf8');
    assert.match(help, /#bend"><\/use><\/svg>|#bend"><\/use>/);
  }
});

test('Cables compatibility uses two puzzle pieces with complementary curved edges', () => {
  const icon = content('puzzle');
  assert.equal((icon.match(/<path /g) || []).length, 2);
  assert.match(icon, /a64 64 0 0 1/);
  assert.match(icon, /a96 96 0 0 0/);
});

test('sprite symbols are alphabetically ordered by ID', () => {
  const ids = [...sprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(([, id]) => id);
  assert.deepEqual(ids, [...ids].sort());
  for (const id of ids) assert.doesNotMatch(id, /-/, id);
});

test('software icons use their software names without generic duplicates', () => {
  const ids = [...sprite.matchAll(/<symbol\b[^>]*\bid="([^"]+)"/g)].map(([, id]) => id);
  for (const id of ['ableton_live', 'illustrator', 'photoshop', 'premiere_pro', 'bandlab', 'rx', 'visual_studio_code', 'audacity', 'traktor', 'chatgpt', 'spotify', 'wavelab', 'vlc', 'waves', 't_shirt']) {
    assert.equal(ids.filter(value => value === id).length, 1, id);
  }
  for (const id of ['clip-sequencer', 'vector-drawing', 'image-editing', 'video-editing', 'music-workstation', 'audio-restoration', 'code-editor', 'audio-editor', 'dj-mixing', 'chat-assistant', 'music-streaming', 'audio-mastering', 'media-cone', 'audio-effects']) {
    assert.ok(!ids.includes(id), id);
  }
});

test('Adobe tiles retain their cutouts when their symbol contents are used standalone', () => {
  for (const id of ['illustrator', 'photoshop', 'premiere_pro']) {
    const icon = content(id);
    assert.match(icon, /<path fill-rule="evenodd" d="/, id);
    assert.match(icon, /M4\.25 \.3h15\.5A4\.25 4\.25/, id);
    assert.match(icon, /A4\.25 4\.25 0 0 1 4\.25 \.3ZM0 \.3m/, id);
    assert.doesNotMatch(icon, /clip-path|<clipPath/, id);
  }
});

test('Drum Machine percussion uses the standalone Maraca icon', () => {
  const script = fs.readFileSync(path.join(__dirname, '..', 'js', 'drum_machine.js'), 'utf8');
  assert.match(script, /perc: "maraca"/);
  assert.match(content('maraca'), /fill-rule="evenodd"/);
  assert.ok(sprite.indexOf('<symbol id="male"') < sprite.indexOf('<symbol id="maraca"'));
  assert.ok(sprite.indexOf('<symbol id="maraca"') < sprite.indexOf('<symbol id="mask"'));
});

test('Bit meter uses a portrait two-column grid with four rows and outlined top cells', () => {
  const icon = content('bitmeter');
  const outlines = [...icon.matchAll(/<path fill-rule="evenodd" d="([^"]+)"\s*\/>/g)]
    .map(([, data]) => data);
  assert.deepEqual(outlines, [
    'M64 0h160v80H64ZM80 16h128v48H80Z',
    'M288 0h160v80H288ZM304 16h128v48H304Z'
  ]);
  const cells = [...icon.matchAll(/<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"\s*\/>/g)]
    .map(([, x, y, width, height]) => [Number(x), Number(y), Number(width), Number(height)]);
  assert.deepEqual(cells, [144, 288, 432].flatMap(y => [
    [64, y, 160, 80], [288, y, 160, 80]
  ]));
  const width = cells[1][0] + cells[1][2] - cells[0][0];
  const height = cells.at(-1)[1] + cells.at(-1)[3];
  assert.equal(height, 512);
  assert.ok(width < height, 'icon footprint must be portrait');
  assert.equal(cells[0][0], (512 - width) / 2);
  assert.ok(sprite.indexOf('<symbol id="beta"') < sprite.indexOf('<symbol id="bitmeter"'));
  assert.ok(sprite.indexOf('<symbol id="bitmeter"') < sprite.indexOf('<symbol id="blink"'));
});

test('Bit meter tab and General Help use the dedicated Bit meter icon', () => {
  const template = fs.readFileSync(path.join(__dirname, '..', 'meters.php'), 'utf8');
  const button = template.match(/<button id="tool-bit-meter-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /<use href="\/icons\.svg[^"]*#bitmeter"\s*\/>/);
  assert.doesNotMatch(button, /#number_1/);
  const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'index.php'), 'utf8');
  assert.match(help, /#bitmeter"><\/use><\/svg>\s*<div class="justify">\s*<h1>Bit /);
});

test('Spectrogram uses a faceted diamond in its tab and General Help', () => {
  const icon = content('diamond');
  const facets = [...icon.matchAll(/M(\d+ \d+ \d+ \d+ \d+ \d+)Z/g)];
  assert.equal(facets.length, 8);
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=/i);
  const xs = facets.flatMap(([, facet]) => facet.split(' ').map(Number).filter((_, i) => i % 2 === 0));
  const ys = facets.flatMap(([, facet]) => facet.split(' ').map(Number).filter((_, i) => i % 2 === 1));
  assert.ok(Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys));
  for (const name of ['meters.php', 'help/index.php']) {
    const template = fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
    assert.match(template, /<use href="\/icons\.svg\?v=[^"]*#diamond"\s*\/>/);
  }
});

test('Loudness meter uses a dedicated curve and bars icon in Meters and Help', () => {
  const icon = content('loudness_meter');
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=/i);
  assert.equal((icon.match(/M/g) || []).length, 4);
  for (const name of ['meters.php', 'help/index.php']) {
    const template = fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
    assert.match(template, /<use href="\/icons\.svg\?v=[^"]*#loudness_meter"/);
  }
});

test('Meters Freeze and General Help use the snowflake icon', () => {
  const icon = content('snowflake');
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=/i);
  const template = fs.readFileSync(path.join(__dirname, '..', 'meters.php'), 'utf8');
  const button = template.match(/<button id="meters-freeze-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /<use href="\/icons\.svg[^"]*#snowflake"\s*\/>/);
  const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'index.php'), 'utf8');
  assert.match(help, /#snowflake"><\/use><\/svg>\s*<div class="justify">\s*<h1>Freeze /);
});

test('Tuner Instrument Hold and Help use the snowflake icon', () => {
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'tuner.php'), 'utf8');
  const button = template.match(/<button id="hold-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /href="\/icons\.svg#snowflake"/);
  const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'tuner.php'), 'utf8');
  assert.match(help, /#snowflake"><\/use>\s*<\/svg>\s*<div class="justify">\s*<h1>Hold /);
});

test('UK uses a centered cross and matching counterchanged flag halves', () => {
  const icon = content('uk');
  assert.match(icon, /M224 96h64v128h224v64H288v128h-64V288H0v-64h224Z/);
  assert.match(icon, /transform="rotate\(180 256 256\)"/);
  const paths = [...icon.matchAll(/\bd="([^"]+)"/g)].map(match => match[1]);
  assert.equal(paths.length, 3);
  assert.equal(paths[1], paths[2]);
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)=/);
});

test('Icons swaps the circle and triangle and points the triangle down', () => {
  const icon = content('icons');
  assert.match(icon, /M288 0h224L400 224Z/);
  assert.match(icon, /M400,288a112,112 0 1,0 0,224a112,112 0 1,0 0,-224Z/);
  assert.match(icon, /M0,0h224v224h-224v-224Z/);
  assert.match(icon, /M112,288l26\.44,85\.56/);
});

test('Delete has two equal transparent vertical slots inside the trashcan', () => {
  const icon = content('delete');
  assert.match(icon, /fill-rule="evenodd"/);
  assert.match(icon, /M200 192h24v192h-24ZM284 192h24v192h-24Z/);
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)=/);
});

test('Tuner Controls and Panel Clear buttons and Help use the Delete icon', () => {
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'tuner.php'), 'utf8');
  for (const id of ['clear-panel-button', 'panel-clear-button']) {
    const button = template.match(new RegExp(`<button id="${id}"[\\s\\S]*?<\\/button>`));
    assert.ok(button, id);
    assert.match(button[0], /href="\/icons\.svg#delete"/);
  }
  const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'tuner.php'), 'utf8');
  const clearEntries = [...help.matchAll(/<div class="feature-row border">[\s\S]*?<\/div>\s*<\/div>/g)]
    .map(match => match[0])
    .filter(entry => /<h1>Clear <span class="object">button<\/span><\/h1>/.test(entry));
  assert.equal(clearEntries.length, 2);
  for (const entry of clearEntries) assert.match(entry, /href="\/icons\.svg#delete"/);
});

test('Drum Machine Instrument Clear pattern button and Help use the Delete icon', () => {
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'drum_machine.php'), 'utf8');
  const button = template.match(/<button id="clear-button"[\s\S]*?<\/button>/);
  assert.ok(button);
  assert.match(button[0], /title="Clear pattern"/);
  assert.match(button[0], /href="\/icons\.svg#delete"/);

  const help = fs.readFileSync(path.join(__dirname, '..', 'help', 'drum_machine.php'), 'utf8');
  const clearEntry = help.match(/<div class="feature-row border">[\s\S]*?<h1>Clear <span class="object">button<\/span><\/h1>[\s\S]*?<\/div>\s*<\/div>/);
  assert.ok(clearEntry);
  assert.match(clearEntry[0], /href="\/icons\.svg#delete"/);
  assert.match(clearEntry[0], /displayed sequencer pattern or Playlist recording/);
});

test('Player Clean dead files uses the dedicated monochrome Skull icon', () => {
  const icon = content('skull');
  assert.match(icon, /fill-rule="evenodd"/);
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)=/);
  assert.ok(sprite.indexOf('<symbol id="skip_right"') < sprite.indexOf('<symbol id="skull"'));
  assert.ok(sprite.indexOf('<symbol id="skull"') < sprite.indexOf('<symbol id="slider"'));
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'audio_player.php'), 'utf8');
  const button = template.match(/<button id="playlist-clean-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /title="Clean dead files"/);
  assert.match(button, /href="\/icons\.svg#skull"/);
  const clear = template.match(/<button id="playlist-clear-button"[\s\S]*?<\/button>/)[0];
  assert.match(clear, /href="\/icons\.svg#delete"/);
  const autoClean = template.match(/<button id="playlist-auto-clean-button"[\s\S]*?<\/button>/)[0];
  assert.match(autoClean, /title="Auto clean dead files"/);
  assert.match(autoClean, /href="\/icons\.svg#skull_auto"/);
  const autoIcon = content('skull_auto');
  assert.doesNotMatch(autoIcon, /<(?:text|use|image|circle)\b|\b(?:fill|stroke|style)=/);
  assert.match(autoIcon, /<clipPath id="skull_auto_letter_cutout">/);
  assert.match(autoIcon, /clip-path="url\(#skull_auto_letter_cutout\)"/);
  assert.match(autoIcon, /M400-8a120 120 0 1 0 0 240a120 120 0 1 0 0-240Z/);
  assert.doesNotMatch(autoIcon, /transform="translate\(-16 64\) scale\(\.875\)"/);
  assert.match(autoIcon, /transform="translate\(288 0\) scale\(\.4375\)"/);
});

test('Circle Of Fifths Signature button uses the standalone Hash icon', () => {
  const icon = content('hash');
  assert.match(icon, /transform="translate\(51\.2 51\.2\) scale\(0\.8\)"/);
  assert.equal(51.2 + 0.8 * 256, 256);
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)=/);
  assert.match(icon, /M184 0h48l-96 512H88Z/);
  assert.match(icon, /M376 0h48l-96 512h-48Z/);
  assert.match(icon, /M32 144h480v48H32ZM0 320h480v48H0Z/);
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'circle_of_fifths.php'), 'utf8');
  const button = template.match(/<button id="toggle-signature-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /href="\/icons\.svg#hash"/);
  assert.match(button, /title="Toggle key signature ring"/);
});

test('Circle Of Fifths Arrows button uses four outward triangles and its concise tooltip', () => {
  const icon = content('arrows');
  assert.doesNotMatch(icon, /<(?:text|use|image)\b|\b(?:fill|stroke|style)=/);
  assert.match(icon, /d="M256 0l80 144H176ZM512 256l-144 80V176ZM256 512l-80-144h160ZM0 256l144-80v160Z"/);
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'circle_of_fifths.php'), 'utf8');
  const button = template.match(/<button id="toggle-arrows-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /href="\/icons\.svg#arrows"/);
  assert.match(button, /title="Toggle arrows"/);
});

test('BPM Curve leaves circular transparent gaps around three unchanged dots', () => {
  const icon = content('bpm_curve');
  const circles = [...icon.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"\s*\/>/g)];
  assert.deepEqual(circles.map(([, x, y, radius]) => [Number(x), Number(y), Number(radius)]),
    [[48, 341.34, 48], [256, 170.65, 48], [464, 341.34, 48]]);
  const paths = [...icon.matchAll(/\bd="([^"]+)"/g)].map(([, data]) => data);
  assert.equal(paths.length, 2);
  assert.equal(paths[0], paths[1]);
  assert.equal([...paths[0].matchAll(/A64 64/g)].length, 2);
  assert.match(icon, /transform="translate\(512 0\) scale\(-1 1\)"/);
  assert.doesNotMatch(icon, /<(?:mask|clipPath|use)\b|\b(?:fill|stroke|style)=/);
});

test('Crosshair and circular labels have stronger lines, with an enlarged Pivot dot', () => {
  for (const id of ['label_l', 'label_s', 'pivot', 'large_hole']) {
    assert.match(content(id), /fill-rule="evenodd" d="M256 0a256 256/);
    assert.match(content(id), /M256 32a224 224/);
  }
  for (const [id, radius] of [['label_l', 86], ['label_s', 72], ['pivot', 12], ['large_hole', 32]]) {
    assert.match(content(id), new RegExp(`<circle cx="256" cy="256" r="${radius}"`));
  }
  assert.match(content('crosshair'), /M256 96a160 160/);
  assert.match(content('crosshair'), /M240 0h32v240h240v32H272v240h-32V272H0v-32h240Z/);
});

test('Archive, Battery Full and RAM are single merged silhouettes', () => {
  for (const id of ['archive', 'battery_full', 'ram']) {
    const icon = content(id);
    assert.equal([...icon.matchAll(/<path\b/g)].length, 1, id);
    assert.doesNotMatch(icon, /<(?:rect|polygon|circle|use)\b/, id);
    assert.equal(icon.match(/\bd="([^"]+)"/)[1].split('Z').filter(Boolean).length, 1, id);
  }
});

test('Circle Of Fifths matches BPM Circle band weights with twelve sectors and no triangles', () => {
  const icon = content('circle_of_fifths');
  const paths = [...icon.matchAll(/\bd="([^"]+)"/g)].map(([, data]) => data);
  assert.equal(paths.length, 12);
  assert.equal(new Set(paths).size, 1);
  assert.equal(paths[0].split('Z').filter(Boolean).length, 2);
  assert.deepEqual([...paths[0].matchAll(/A(\d+) (\d+)/g)].map(([, radius]) => Number(radius)),
    [256, 198, 186, 134]);
  assert.doesNotMatch(icon, /<(?:circle|polygon|use)\b/);
  const rotations = [...icon.matchAll(/rotate\((\d+) 256 256\)/g)].map(([, angle]) => Number(angle));
  assert.deepEqual(rotations, Array.from({ length: 11 }, (_, index) => (index + 1) * 30));
});

test('Cassette has a landscape window and symmetric reels while preserving Recorder compatibility', () => {
  assert.equal([...sprite.matchAll(/<symbol id="recorder"/g)].length, 1);
  const icon = content('cassette');
  assert.equal([...icon.matchAll(/<path\b/g)].length, 1);
  assert.match(icon, /fill-rule="evenodd"/);
  const data = icon.match(/\bd="([^"]+)"/)[1];
  assert.ok(data.length < 320);
  assert.match(data, /M128 176a48 48 0 1 0 0 96 48 48 0 1 0 0-96Z/);
  assert.match(data, /M384 176a48 48 0 1 0 0 96 48 48 0 1 0 0-96Z/);
  assert.match(data, /M208 200h96v48h-96Z/);
  assert.match(data, /M160 336h192l32 64H128Z/);
});

test('Pulse horizontal sections share exact edges and preserve the pulse peaks', () => {
  const data = content('pulse').match(/\bd="([^"]+)"/)[1];
  const left = data.match(/^M0 ([\d.]+)V([\d.]+)H132\.65/);
  const right = data.match(/L411\.93 ([\d.]+)H512V([\d.]+)H379\.35/);
  assert.equal(left[1], right[2]);
  assert.equal(left[2], right[1]);
  assert.match(data, /L100\.07 279\.27H0Z$/);
  assert.match(data, /L186\.18 374\.68L325\.82 6\.4/);
  assert.match(data, /L325\.82 137\.32L186\.18 505\.61/);
});

test('External has square corners and flat ends while retaining its scale and arrow direction', () => {
  const icon = content('external');
  assert.match(icon, /transform="scale\(21\.333333\)"/);
  const data = icon.match(/\bd="([^"]+)"/)[1];
  assert.doesNotMatch(data, /[aAcCqQsStT]/);
  assert.equal(data, 'M13 3h8v8h-2V6.414l-9.293 9.293-1.414-1.414L17.586 5H13V3ZM3 5h8v2H5v12h12v-6h2v8H3V5Z');
});

test('Asterisk is reduced by ten percent around the canvas center', () => {
  const icon = content('asterisk');
  assert.match(icon, /<g transform="translate\(25\.6 25\.6\) scale\(0\.9\)">[\s\S]*<path\b[\s\S]*<\/g>/);
  assert.equal([...icon.matchAll(/<path\b/g)].length, 1);
  assert.equal(25.6 + 0.9 * 256, 256);
});

test('IP retains its location pin and circular cutout without an interior rectangle', () => {
  const icon = content('ip');
  assert.doesNotMatch(icon, /<rect\b/);
  assert.equal([...icon.matchAll(/<path\b/g)].length, 1);
  assert.match(icon, /M256 0C156\.589 0 76 80\.589 76 180/);
  assert.match(icon, /M256 256c-44\.183 0-80-35\.817-80-80/);
});

test('Center has four inward arrows and a central point, and is wired to Icons Controls', () => {
  const icon = content('center');
  assert.match(icon, /<circle cx="256" cy="256" r="24"\s*\/>/);
  const data = icon.match(/\bd="([^"]+)"/)[1];
  assert.equal(data.split('Z').filter(Boolean).length, 4);
  assert.match(data, /^M0 240h128v-48l64 64-64 64v-48H0Z/);
  assert.match(data, /M512 240H384v-48l-64 64 64 64v-48h128Z/);
  assert.match(data, /M240 0h32v128h48l-64 64-64-64h48Z/);
  assert.match(data, /M240 512v-128h-48l64-64 64 64h-48v128Z$/);
  const template = fs.readFileSync(path.join(__dirname, '..', 'tools', 'icons.php'), 'utf8');
  const button = template.match(/<button id="center-button"[\s\S]*?<\/button>/)[0];
  assert.match(button, /<use href="\/icons\.svg#center"\s*\/>/);
  assert.match(button, /title="Center selected elements"/);
});

test('Up and down arrows move to the canvas edges without changing their shapes', () => {
  const polygons = [...content('arrow_up_down').matchAll(/<polygon points="([^"]+)"/g)];
  const original = [
    [272,160,160,0,48,160,128,160,128,512,192,512,192,160,272,160],
    [240,352,352,512,464,352,384,352,384,0,320,0,320,352,240,352]
  ];
  assert.equal(polygons.length, 2);
  polygons.forEach(([, points], index) => {
    const values = points.split(/\s+/).map(Number);
    assert.deepEqual(values, original[index].map((value, coordinate) =>
      coordinate % 2 === 0 ? value + (index === 0 ? -48 : 48) : value));
    const horizontal = values.filter((_, coordinate) => coordinate % 2 === 0);
    assert.equal(index === 0 ? Math.min(...horizontal) : Math.max(...horizontal), index === 0 ? 0 : 512);
  });
});

test('Knob pointer follows the knob curve while preserving its endpoints and width', () => {
  const icon = content('knob');
  assert.match(icon, /fill-rule="evenodd"/);
  assert.match(icon, /M256,40A216,216,0,1,0,256,472A216,216,0,1,0,256,40Z/);
  assert.match(icon, /M408\.97,136\.97L272\.97,272\.97A24,24,0,0,1,239\.03,239\.03L375\.03,103\.03A193\.825,193\.825,0,0,1,408\.97,136\.97Z/);
  for (const [x, y] of [[375.03, 103.03], [408.97, 136.97]]) {
    assert.ok(Math.abs(Math.hypot(x - 256, y - 256) - 193.825) < 0.001);
  }
});

test('Beat centers its lower cutout without changing the body, cutout size or height', () => {
  const data = content('beat').match(/\bd="([^"]+)"/)[1];
  assert.equal(data, 'M256,64c-123.71,0-224,100.29-224,224s100.29,224,224,224,224-100.29,224-224-100.29-224-224-224ZM256,448c-35.35,0-64-28.65-64-64s28.65-64,64-64,64,28.65,64,64-28.65,64-64,64Z');
});

test('Clock, Release and Help share the outlined circular rim and retain interior symbols', () => {
  for (const id of ['clock', 'release', 'help']) {
    const icon = content(id);
    assert.match(icon, /fill-rule="evenodd"/, id);
    assert.match(icon, /M256 32a224 224/, id);
    assert.ok([...icon.matchAll(/<path\b/g)].length >= 2, id);
  }
});

test('Clock has no hour markers and an extended vertical hand', () => {
  const icon = content('clock');
  assert.doesNotMatch(icon, /<circle\b/);
  assert.equal([...icon.matchAll(/<path\b/g)].length, 2);
  assert.doesNotMatch(icon, /\btransform=/);
  assert.match(icon, /M240 80h32v160h112v32H240V80Z/);
});

test('Help uses a reduced lighter question mark and a round dot', () => {
  const icon = content('help');
  assert.match(icon, /<path d="M196 184l-60-8c4-64 48-108 120-108/);
  assert.match(icon, /h-56c0-50 12-74 48-104/);
  assert.match(icon, /<circle cx="256" cy="416" r="32"\s*\/>/);
  assert.equal([...icon.matchAll(/<circle\b/g)].length, 1);
});

test('Release keeps its slash shorter without changing the surrounding rim', () => {
  assert.match(content('release'), /<path d="M208.349 400H165.932L303.853 112h42.226L208.349 400Z"/);
});

test('Bars retains its filled portion and uses a thicker track border', () => {
  assert.match(content('bars'), /fill-rule="evenodd" d="M0 156h512v200H0ZM160 188v136h320V188H160Z"/);
  assert.equal(188 - 156, 32);
  assert.equal(512 - 480, 32);
  assert.equal(356 - 324, 32);
});

test('Loop rounds only its two bends while keeping sharp heads and flat ends', () => {
  const data = content('loop').match(/\bd="([^"]+)"/)[1];
  assert.equal([...data.matchAll(/M/g)].length, 2);
  assert.equal([...data.matchAll(/Z/g)].length, 2);
  assert.doesNotMatch(data, /[QC]/);
  assert.equal([...data.matchAll(/a64 64/g)].length, 2);
  assert.equal([...data.matchAll(/a12\.8 12\.8/g)].length, 2);
  assert.match(data, /^M128 512L25\.6 409\.6L128 307\.2L163\.84 344\.32L124\.16 384/);
  assert.match(data, /L348\.16 37\.12L384 0L486\.4 102\.4L384 204\.8L348\.16 167\.68/);
  assert.match(data, /V281\.6h51\.2/);
  assert.match(data, /v89\.6H76\.8Z$/);
});

test('six sense illustrations are unique scalable standalone monochrome symbols', () => {
  for (const id of ['ear', 'eye', 'hand', 'nose', 'mouth', 'alien']) {
    const shape = content(id);
    assert.match(shape, /<path\b/, id);
    assert.doesNotMatch(shape, /<(?:text|use|image)\b|\b(?:fill|stroke|style)\s*=/i, id);
  }
});
