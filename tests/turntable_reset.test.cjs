const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'turntable.js'), 'utf8');
const helpers = source.slice(source.indexOf('function getGlobalRPM()'), source.indexOf('function getTimelineRPM()'));
const resetSource = source.slice(source.indexOf("resetButton.addEventListener('click'"), source.indexOf("document.addEventListener('DOMContentLoaded', setupSizeMenus"));

function fixture(globalRPM, globalRulers) {
  const storage = new Map([
    ['global.rulers', String(globalRulers)], ['global.guides', 'false'],
    ['turntable.rpm', '22.5'], ['turntable.rulers', String(!globalRulers)]
  ]);
  if (globalRPM !== null) storage.set('global.default_rpm', String(globalRPM));
  const buttons = [8, 16.667, 22.5, 33.333, 45, 78].map(rpm => ({ dataset: { rpm: String(rpm) } }));
  const button = { classList: { remove() {}, add() {} }, setAttribute() {} };
  let reset;
  let rulersCall;
  const context = vm.createContext({
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: key => storage.delete(key)
    },
    resetButton: { addEventListener(event, handler) { assert.equal(event, 'click'); reset = handler; } },
    window: {
      matchMedia: () => ({ matches: false }),
      PekoRulers: { getGlobal: () => globalRulers },
      PekoGuides: { syncPageRegistry() {} }
    },
    minRPM: 1, maxRPM: 100,
    speedButtons: buttons, currentSpeedButton: buttons[2],
    tempoBend: { finish() {}, setEnabled() {} },
    bendButton: button, togglePlayButton: button, reverseButton: button,
    torqueButton: button, hapticButton: button,
    volumeSlider: { value: '90' }, turntableText: { value: 'log' },
    turntableTimelineFollow: { setEnabled() {}, reset() {} },
    turntableTimelineRulers: { setVisible(value, persist) { rulersCall = [value, persist]; } },
    isPlaying: true, currentSpeed: 22.5, targetSpeed: 22.5,
    toneVoice: null,
    cancelScratch() {}, stopAnimation() {}, applySoundButtonUI() {}, setToneType() {},
    updateStateFromRPM(value) { context.displayedRPM = value; },
    updateActualSpeed(value) { context.displayedSpeed = value; },
    freezePlatter() {}, setPlatterAngle(value) { context.platterAngle = value; },
    updateButtonHighlight() { context.highlighted = context.currentSpeedButton; },
    applyRecordSize(value) { context.recordSize = value; },
    setTimelineGuides() {}, updateTimelineControlButtons() {}, redrawTimeline() {},
    setTurntableBody() {}, updateInstrumentGuides() {}, applyHoleMode() {}, applyLabelMode() {},
    clearLabelArt() {}, stopTone() {},
    saveSettings() { storage.set('turntable.rpm', String(context.targetSpeed)); }
  });
  vm.runInContext(helpers + '\n' + resetSource, context);
  return { context, storage, buttons, reset, getRulersCall: () => rulersCall };
}

for (const [savedRPM, expected, rulers] of [[45, 45, false], [16.667, 16.667, true], [78, 78, false], [null, 33.333, true], ['invalid', 33.333, false]]) {
  test(`Turntable Reset restores global RPM ${savedRPM} and rulers ${rulers}`, () => {
    const { context, storage, buttons, reset, getRulersCall } = fixture(savedRPM, rulers);
    reset();
    assert.equal(context.targetSpeed, expected);
    assert.equal(context.displayedRPM, expected);
    assert.equal(context.highlighted, buttons.find(button => Number(button.dataset.rpm) === expected));
    assert.equal(context.isPlaying, false);
    assert.equal(context.currentSpeed, 0);
    assert.equal(context.displayedSpeed, 0);
    assert.equal(context.platterAngle, 0);
    assert.deepEqual(getRulersCall(), [rulers, false]);
    assert.equal(storage.has('turntable.rulers'), false);
    assert.equal(storage.get('global.rulers'), String(rulers));
    assert.equal(storage.get('global.default_rpm'), savedRPM === null ? undefined : String(savedRPM));
    assert.equal(storage.get('turntable.rpm'), String(expected));
  });
}
