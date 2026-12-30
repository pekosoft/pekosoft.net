const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const read = name => fs.readFileSync(path.join(__dirname, '..', 'js', name + '.js'), 'utf8');
function section(s, start, end) {
  const a = s.indexOf(start), b = s.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return s.slice(a, b);
}
function fixture(slug, globalBright) {
  const values = new Map([
    ['global.bright_guides', String(globalBright)],
    [slug + '.timeline_bright', String(!globalBright)],
    [slug + '.instrument_bright', String(!globalBright)],
    ['other.timeline_bright', 'true']
  ]);
  const events = [];
  const button = {
    state: null, attributes: {}, classList: { toggle(name, value) { button.state = value; } },
    setAttribute(name, val) { this.attributes[name] = val; }
  };
  const context = vm.createContext({
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, val) => values.set(key, String(val)),
      removeItem: key => values.delete(key)
    },
    document: {
      querySelector: sel => sel === '#timeline-bright-button[data-shared-timeline-bright]' ? button : null,
      addEventListener() {}
    },
    window: { location: { pathname: '/' + slug }, addEventListener() {}, dispatchEvent: event => events.push([event.type, event.detail.enabled]) },
    CustomEvent: class { constructor(type, opts) { this.type = type; this.detail = opts.detail; } }
  });
  vm.runInContext(read('guides'), context);
  return { context, values, button, events };
}

const shared = [
  ['bpm_calculator','bpm_calculator',"resetButton.addEventListener('click', () => {","// HOLD"],
  ['tap_pad','tap_pad','document.getElementById("reset-button").addEventListener("click", () => {','targetInput.addEventListener("input"'],
  ['metronome','metronome',"resetButton.addEventListener('click', () => {","togglePlayButton.addEventListener('click'"],
  ['turntable','turntable',"resetButton.addEventListener('click', () => {","document.addEventListener('DOMContentLoaded', setupSizeMenus"],
  ['tuner','tuner','function resetAll() {',"targetPlayButton.addEventListener('click'"],
  ['guitar','guitar',"document.getElementById('reset-button').addEventListener('click', event => {","\n  updateFretCount();"],
  ['player','audio_player',"resetButton.addEventListener('click', async () => {","// Recording"],
  ['player','video_player',"resetButton.addEventListener('click', async () => {","// Recording"],
];
for (const [name, slug, start, end] of shared) {
  test(slug + ' tool Reset invokes the shared Timeline Bright reset and restores either global value', () => {
    const reset = section(read(name), start, end);
    assert.match(reset, /window\.PekoBrightGuides\?\.resetTimelineBright\?\.\(\)/);
    for (const globalBright of [true, false]) {
      const { context, values, button, events } = fixture(slug, globalBright);
      context.window.PekoBrightGuides.resetTimelineBright();
      assert.equal(values.has(slug + '.timeline_bright'), false);
      assert.equal(context.window.PekoBrightGuides.getTimelineBright(), globalBright);
      assert.equal(button.state, globalBright);
      assert.equal(button.attributes['aria-pressed'], String(globalBright));
      assert.equal(values.get('global.bright_guides'), String(globalBright));
      assert.equal(values.get(slug + '.instrument_bright'), String(!globalBright));
      assert.equal(values.get('other.timeline_bright'), 'true');
      assert.deepEqual(events, [['pekosoft:timeline-bright-change', globalBright]]);
    }
  });
}

test('Audio Player does not reset Bright when playlist Reset is cancelled or local file removal fails', async () => {
  const src = section(read('player'), "resetButton.addEventListener('click', async () => {", '// Recording');
  for (const accept of [false, true]) {
    const f = fixture('audio_player', false);
    let reset;
    Object.assign(f.context, {
      resetButton: { addEventListener(name, cb) { reset = cb; } },
      playlistMedia: { clear: async () => { throw Error('test removal failure'); } },
      getCustomPlaylist: () => [{}], readPlayerWorkspace: () => null,
      confirm: () => accept, isVideoPlayer: false, alert() {}, console: { error() {} }
    });
    vm.runInContext(src, f.context);
    await reset();
    assert.equal(f.values.get('audio_player.timeline_bright'), 'true');
    assert.deepEqual(f.events, []);
  }
});

for (const [name, field, marker, finish] of [
  ['bpm_curve','isTimelineBright','  resetCurve() {','  updateBeatVolume('],
  ['drum_machine','timelineBright','    reset() {','    getExportData() {']
]) {
  test(name + ' cached Bright state updates during the actual Reset method', () => {
    const method = section(read(name), marker, finish);
    for (const globalBright of [false, true]) {
      const { context, values } = fixture(name, globalBright);
      const noop = () => {};
      const obj = { [field]: !globalBright, durationInput: {}, hzInput: {}, toneSelect: {}, curveSelect: {},
        history: { clear: noop }, tapSession: { reset: noop }, timelineRulers: { setVisible: noop } };
      for (const key of ['syncPanelEditButtons','setPanelStatus','stopPlayback','createDefaultPoints','applyToolValuesVisibility','stopContinuousTone','updateMasterSoundOutput','syncButtonStates','syncVolumeControls','render','setKitArranging','stopAll','saveRecordingPlaylist','renderRecordingPlaylist','applyMasterGain','saveState','refreshGrid']) obj[key] = noop;
      Object.assign(context, { STORAGE_KEY: 'drum_machine.state', TIMELINE_RULERS_KEY: 'drum_machine.rulers', createDefaultState: () => ({}) });
      vm.runInContext('class T {' + method + '}; globalThis.Tool = T;', context);
      (name === 'bpm_curve' ? context.Tool.prototype.resetCurve : context.Tool.prototype.reset).call(obj);
      assert.equal(obj[field], globalBright);
      assert.equal(values.has(name + '.timeline_bright'), false);
      assert.equal(values.get('other.timeline_bright'), 'true');
      assert.equal(values.get('global.bright_guides'), String(globalBright));
    }
  });
}
