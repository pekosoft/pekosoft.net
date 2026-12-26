const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('interface styles use palette variables rather than literal colors', () => {
  const paths = ['site_ui.css', ...fs.readdirSync(path.join(root, 'css')).filter(name => name.endsWith('.css')).map(name => 'css/' + name)];
  for (const file of paths) {
    const css = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    // Palette values themselves are the source of truth. Selectors, SVG IDs and
    // color calculations from variables are not literal color declarations.
    const interfaceCSS = file === 'css/index.css'
      ? css.replace(/--(?:color1|color2|grey1|grey2|white|black):\s*#[0-9a-f]+\s*;/gi, '')
      : css;
    const declarations = Array.from(interfaceCSS.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^;{}]+)/g), match => [match[1], match[2]]);
    for (const [name, value] of declarations) {
      assert.doesNotMatch(value, /#[0-9a-f]{3,8}(?![0-9a-z_-])/i, file + ': ' + name + ': ' + value);
      if (/^(?:color|background(?:-color)?|fill|stroke|outline(?:-color)?|border(?:-color)?|box-shadow|text-shadow)$/.test(name)) {
        assert.doesNotMatch(value, /(?:^|[\s,(])(?:white|black|grey|gray|blue|magenta|red|green|yellow)(?=$|[\s,)])/i, file + ': ' + name + ': ' + value);
        assert.doesNotMatch(value, /rgba?\(\s*\d/i, file + ': ' + name + ': ' + value);
      }
    }
  }
});

test('text placeholders and disabled icons remain fixed grey2 across themes', () => {
  const stylesheet = read('css/index.css');
  assert.match(stylesheet, /input::placeholder,\s*textarea::placeholder\s*\{\s*color: var\(--grey2\);\s*opacity: 1;/);
  assert.match(stylesheet, /#panel-container \.panel-syntax-textarea::placeholder\s*\{\s*color: var\(--grey2\);\s*-webkit-text-fill-color: var\(--grey2\);/);
  assert.match(stylesheet, /button\.grey \.icons\s*\{\s*fill: var\(--grey2\);/);
});

test('canvas and SVG interface colors resolve the palette at the correct boundary', () => {
  assert.match(read('js/guides.js'), /getTimelineBright\(\) \? getComputedStyle\(document\.documentElement\)\.getPropertyValue\("--white"\)\.trim\(\)/);
  assert.match(read('js/meters.js'), /guideColor = brightGuides \? getComputedStyle\(document\.documentElement\)\.getPropertyValue\('--white'\)\.trim\(\) : colorGrey1/);
  assert.match(read('js/bpm_curve.js'), /guideColor = colors\.getPropertyValue\(bright \? '--white' : '--grey1'\)\.trim\(\)/);
  assert.match(read('js/bpm_curve.js'), /barColor = colors\.getPropertyValue\('--color1'\)\.trim\(\)/);
  assert.match(read('site_ui.css'), /site-ui-screen-saver-mark > \.icons\s*\{[^}]*fill: var\(--grey1\);/);
});

test('rendered UI script and demo colors refer to the shared palette', () => {
  for (const file of ['js/bpm_curve.js', 'js/demo.js', 'js/guides.js', 'js/guitar.js', 'js/index.js',
      'js/meters.js', 'js/synthesizer_waveforms.js', 'elements/beta_demo_parts.php']) {
    assert.doesNotMatch(read(file), /["']#[0-9a-f]{3}(?:[0-9a-f]{3})?["']/i, file);
  }
  // Black and white luminance masks are geometry, rather than UI color.
  assert.doesNotMatch(read('demo.php').replace(/<mask\b[\s\S]*?<\/mask>/g, ''),
    /(?:fill|stroke)="#[0-9a-f]{3,8}"/i);
});
