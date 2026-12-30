const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'tap_pad.js'), 'utf8');
const tempo = fs.readFileSync(path.join(__dirname, '..', 'js', 'tap_tempo.js'), 'utf8');

function section(start, end) {
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  assert.ok(first >= 0 && last > first);
  return source.slice(first, last);
}

function createTapPad({ full = false, failPanel = false, timerEnabled = true } = {}) {
  const values = new Map([['other_tool.session', 'keep me']]);
  let now = 100000, handler, redraws = 0, follows = 0;
  const warnings = [];
  const localStorage = {
    setItem(key, value) {
      value = String(value);
      if (full || (failPanel && key === 'tap_pad.panel')) {
        const error = new Error('Quota exceeded');
        error.name = 'QuotaExceededError';
        throw error;
      }
      values.set(key, value);
    },
    removeItem(key) { values.delete(key); }
  };
  class TestDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }
  const ctx = vm.createContext({
    tapButton: { innerText: '0', addEventListener: (event, fn) => { handler = fn; } },
    currentBpmInput: { value: '0' }, averageBpmInput: { value: '0' },
    tapsInput: { value: '0' }, tapPadText: { value: '', scrollHeight: 0 },
    MIN_TAPS_FOR_AVG: 4, RESET_GAP_MS: 8000, timerEnabled,
    isTapPlaybackOn: false, hapticMode: false, navigator: {}, Date: TestDate,
    localStorage, window: { PekoStatus: { show: message => warnings.push(message) } },
    stopTapPlayback() {}, blinkPad() {}, playTapSound() {},
    applySetDefaultBpmButtonUI() {}, redrawTimeline() { redraws++; },
    timelineFollow: { followRatio() { follows++; }, reset() {} },
    getTimelinePlayheadRatio() { return 0; }
  });
  vm.runInContext(tempo, ctx);
  ctx.bpmBetweenTaps = ctx.window.PekoTapTempo.bpmBetween;
  vm.runInContext([
    section('let tapHistory =', 'const { bpmBetween:'),
    section('function saveTapSessionValue(', 'function syncStatsFromHistory('),
    section('tapButton.addEventListener("click", () => {', 'function setTimerEnabled(')
  ].join('\n'), ctx);
  return {
    ctx, values, warnings,
    taps(count = 4, first = 100000) {
      for (let i = 0; i < count; i++) { now = first + i * 500; handler(); }
    },
    releaseQuota() { full = false; failPanel = false; },
    stats() { return [ctx.currentBpmInput.value, ctx.averageBpmInput.value, ctx.tapsInput.value, ctx.tapButton.innerText, redraws, follows]; }
  };
}

test('normal tapping persists both session values and draws each tap', () => {
  const pad = createTapPad();
  pad.taps();
  assert.deepEqual(pad.stats(), ['120.000', '120.000', 4, 120, 4, 4]);
  assert.equal(JSON.parse(pad.values.get('tap_pad.history')).length, 4);
  assert.equal(pad.values.get('tap_pad.panel'), pad.ctx.tapPadText.value);
  assert.equal(pad.warnings.length, 0);
});

test('full storage keeps four taps, BPM and timeline working and warns once', () => {
  const pad = createTapPad({ full: true });
  pad.taps();
  assert.deepEqual(pad.stats(), ['120.000', '120.000', 4, 120, 4, 4]);
  assert.match(pad.ctx.tapPadText.value, /Average BPM: 120\.000/);
  assert.equal(pad.warnings.length, 1);
  assert.deepEqual([...pad.values], [['other_tool.session', 'keep me']]);
});

test('panel-only quota failure does not interrupt timeline updates', () => {
  const pad = createTapPad({ failPanel: true });
  pad.taps();
  assert.deepEqual(pad.stats(), ['120.000', '120.000', 4, 120, 4, 4]);
  assert.equal(JSON.parse(pad.values.get('tap_pad.history')).length, 4);
  assert.equal(pad.warnings.length, 1);
});

test('timer starts a fresh session under quota failure', () => {
  const pad = createTapPad({ full: true });
  pad.taps();
  pad.taps(4, 110000);
  assert.deepEqual(pad.stats(), ['120.000', '120.000', 4, 120, 9, 8]);
  assert.equal(pad.ctx.tapPadText.value.trim().split('\n').length, 4);
  assert.equal(pad.warnings.length, 1);
  assert.equal(pad.values.get('other_tool.session'), 'keep me');
});

test('the next tap saves complete in-memory history when storage becomes available', () => {
  const pad = createTapPad({ full: true });
  pad.taps();
  pad.releaseQuota();
  pad.taps(1, 102000);
  assert.deepEqual(pad.stats(), ['120.000', '120.000', 5, 120, 5, 5]);
  assert.equal(JSON.parse(pad.values.get('tap_pad.history')).length, 5);
  assert.equal(pad.values.get('tap_pad.panel'), pad.ctx.tapPadText.value);
});

test('startup trim of old session remains functional under quota failure', () => {
  const pad = createTapPad({ full: true });
  vm.runInContext('tapHistory = [{time: 10000, bpm: 0}, {time: 20000, bpm: 0}, {time: 20500, bpm: 120}]', pad.ctx);
  assert.equal(vm.runInContext('trimHistoryToLastSession()', pad.ctx), true);
  assert.equal(vm.runInContext('tapHistory.length', pad.ctx), 2);
  assert.equal(pad.warnings.length, 1);
});
