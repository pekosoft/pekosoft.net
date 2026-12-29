const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'icons.js'), 'utf8');
const snippet = (start, end) => source.slice(source.indexOf(start), source.indexOf(end, source.indexOf(start)));

test('Icons Reset restores the default grid size through the shared setter, persisted value, knob and geometry', () => {
  const storage = new Map([['icons.preview_grid_size', '128'], ['icons.preview_grid', 'true'], ['icons.preview_radius', 'true'],
    ['icons.preview_rulers', 'false'], ['icons.preview_bright', 'false'], ['global.rulers', 'true'], ['global.bright_guides', 'true']]);
  let reset, gridBuilds = 0, rulerBuilds = 0, togglesApplied = 0;
  const styles = new Map(), knobStyles = new Map(), attributes = new Map();
  const context = vm.createContext({
    defaultGridSize: 16, previewGridSize: 128, gridSizeSteps: [8,16,32,64,128,256],
    previewGridSizeStorageKey: 'icons.preview_grid_size', previewGridStorageKey: 'icons.preview_grid',
    previewRadiusStorageKey: 'icons.preview_radius', previewRulersStorageKey: 'icons.preview_rulers',
    localStorage: { setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    gridSizeField: { value: '128' },
    gridSizeKnob: { style: { setProperty: (key, value) => knobStyles.set(key, value) }, dataset: {},
      setAttribute: (key, value) => attributes.set(key, value) },
    previewStage: { style: { setProperty: (key, value) => styles.set(key, value) } },
    buildPreviewGridOverlay() { gridBuilds++; }, buildPreviewRulers() { rulerBuilds++; },
    resetButton: { addEventListener: (type, callback) => reset = callback },
    editedSymbolCodes: new Map(), currentIconIndex: 0,
    getEditSnapshot() {}, stopPlaying() {}, clearEditorSelection() {}, renderAllTimelineIcons() {},
    defaultPlaySpeed: 100, setPlaySpeed() {}, setPlayDirection() {}, syncSpeedKnobAngle() {},
    applyPreviewToggles() { togglesApplied++; },
    searchField: null, updateDisplay() {}, rememberEditFromSnapshot() {}
  });
  vm.runInContext(snippet('function getNearestGridSize(', 'function buildPreviewGridOverlay('), context);
  vm.runInContext(snippet('resetButton.addEventListener("click"', 'playButton.addEventListener("click"'), context);
  assert.equal(typeof reset, 'function');
  reset();
  assert.equal(context.previewGridSize, 16);
  assert.equal(context.gridSizeField.value, '16');
  assert.equal(storage.get('icons.preview_grid_size'), '16');
  assert.equal(attributes.get('aria-label'), 'Grid size 16 pixels');
  assert.equal(context.gridSizeKnob.dataset.statusLabel, 'Grid size: 16 px.');
  assert.equal(styles.get('--grid-divisions'), '32');
  assert.equal(knobStyles.get('--knob-angle'), '-81deg');
  assert.equal(gridBuilds, 1);
  assert.equal(rulerBuilds, 1);
  assert.equal(togglesApplied, 1);
  for (const key of ['icons.preview_grid', 'icons.preview_radius', 'icons.preview_rulers', 'icons.preview_bright']) {
    assert.equal(storage.has(key), false);
  }
  assert.equal(storage.get('global.rulers'), 'true');
  assert.equal(storage.get('global.bright_guides'), 'true');
});
