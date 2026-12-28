const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/index.js'), 'utf8');
const playSource = source.slice(source.indexOf('const SITE_PLAY_STORAGE_KEY'), source.indexOf('function setupSitePlayMode'));

function fixture(mode, ref) {
  const values = new Map();
  const button = { dataset: { sitePlaySequence: mode }, classList: { toggle() {} } };
  const location = new URL(ref, 'https://pekosoft.net');
  const browserLocation = { get origin() { return location.origin; }, get pathname() { return location.pathname; }, get search() { return location.search; }, get href() { return location.href; }, set href(next) { location.href = new URL(next, location).href; } };
  let advance;
  const context = vm.createContext({
    URL,
    localStorage: { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) },
    document: { getElementById: () => button },
    window: { location: browserLocation, setTimeout: fn => { advance = fn; return 1; } },
    clearTimeout() {}
  });
  vm.runInContext(playSource, context);
  return { context, button, location, advance: () => advance() };
}

test('Beta and official Play cycles are disjoint and wrap to their own landing pages', () => {
  const beta = fixture('beta', '/about?t=visualizer');
  const official = fixture('official', '/updates');
  const standardRoutes = official.context.getSitePlaySequence();
  assert.equal(beta.context.getSitePlaySequence().some(ref => standardRoutes.includes(ref)), false);
  assert.equal(beta.context.getNextSitePlayHref(), '/beta');
  assert.equal(official.context.getNextSitePlayHref(), '/stats');
  assert.equal(fixture('official', '/stats').context.getNextSitePlayHref(), '/index.php');
  assert.ok(standardRoutes.includes('/contact'));
});

test('an active Play cycle does not continue in the other section', () => {
  const { context, button, location, advance } = fixture('beta', '/beta');
  context.startSitePlay();
  assert.equal(context.isSitePlayActive(), true);
  button.dataset.sitePlaySequence = 'official';
  assert.equal(context.isSitePlayActive(), false);
  advance();
  assert.equal(location.pathname, '/beta');
  button.dataset.sitePlaySequence = 'beta';
  advance();
  assert.equal(context.window.location.href, 'https://pekosoft.net/audio_calculator');
});
