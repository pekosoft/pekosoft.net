const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'meters.js'), 'utf8');
const indexSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'index.js'), 'utf8');
const exportSource = indexSource.slice(indexSource.indexOf('function addBitmapBackground('), indexSource.indexOf('function setupTimelineSaveButton('));
const markup = fs.readFileSync(path.join(__dirname, '..', 'meters.php'), 'utf8');
const hiddenElements = new Set(Array.from(
  markup.matchAll(/<(?:button|div)\b[^>]*\bid="([^"]+)"[^>]*\shidden(?:\s|>)[^>]*>/g),
  match => match[1]
));

// Most renderer tests explicitly exercise the retained, unpublished views as well.
function createMeter(initialStorage = {}, { publishedOnly = false, loudnessReading } = {}) {
  const elements = new Map();
  const storage = new Map(Object.entries(initialStorage));
  const draws = [];
  const strokes = [];
  const pixelWrites = [];
  const contextReads = [];
  const bitmapExports = [];
  const bitmapDraws = [];
  const errors = [];
  const rulers = {};
  const frames = [];
  const intervals = new Map();
  let nextTimerId = 0;
  let nowMs = 100;
  let currentPath = [];
  const context2d = new Proxy({
    measureText: text => ({ width: text.length * 6 }),
    fillRect: (...args) => draws.push({ args, color: context2d.fillStyle, composite: context2d.globalCompositeOperation }),
    fillText: (text, ...position) => draws.push({ text, position }),
    createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
    putImageData: (image, x, y) => pixelWrites.push({ data: image.data.slice(), x, y }),
    drawImage: (...args) => bitmapDraws.push(args),
    save() { this.savedComposite = this.globalCompositeOperation; },
    restore() { this.globalCompositeOperation = this.savedComposite; },
    beginPath() { currentPath = []; },
    moveTo(x, y) { currentPath.push(['moveTo', x, y]); },
    lineTo(x, y) { currentPath.push(['lineTo', x, y]); },
    stroke() { strokes.push(currentPath.slice()); }
  }, {
    get(target, key) { return key in target ? target[key] : () => {}; }
  });
  function element(id) {
    if (elements.has(id)) return elements.get(id);
    const classes = new Set();
    const listeners = new Map();
    const attributes = new Map();
    const value = {
      width: 600, height: 512, clientWidth: 600, clientHeight: 512,
      hidden: hiddenElements.has(id) && (publishedOnly || !(typeof id === 'string'
        && /^(?:tool-(?:phasescope|bit-meter)-button|meters-frame-(?:phasescope|bit_meter))$/.test(id))),
      textContent: '', offsetWidth: 160, offsetHeight: 80,
      style: { setProperty() {} },
      classList: {
        toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
        contains: name => classes.has(name)
      },
      getBoundingClientRect() { return { left: 0, top: 0, width: this.clientWidth, height: this.clientHeight }; },
      getContext: () => { contextReads.push(value); return context2d; },
      setAttribute(name, text) { attributes.set(name, text); },
      getAttribute: name => attributes.get(name),
      addEventListener(name, callback) { listeners.set(name, callback); },
      fire(name, event) { return listeners.get(name)?.(event); },
      click() { if (!this.disabled) listeners.get('click')?.(); },
      querySelector: selector => element(selector),
      querySelectorAll: () => []
    };
    elements.set(id, value);
    return value;
  }
  const window = {
    location: { pathname: '/audio_player' }, devicePixelRatio: 1,
    PekoBrightGuides: { getGlobal: () => false }, PekoRulers: { getGlobal: () => true },
    PekoSvgTimeline: {
      syncViewBox() {},
      drawVerticalRuler: (element, options) => { rulers.vertical = options; },
      drawHorizontalRuler: (element, options) => { rulers.horizontal = options; },
      drawRulerCorner: (element, options) => { rulers.corner = options; }
    },
    addEventListener() {}
  };
  if (loudnessReading) {
    element('loudness-meter').dataset = { workletUrl: '/js/loudness_meter.js' };
    window.PekoLoudnessMeter = {
      createCapture: () => ({ sync() {}, read: () => loudnessReading })
    };
  }
  const document = element(Symbol());
  document.getElementById = element;
  document.documentElement = {};
  document.body = { dataset: { toolStorage: 'player' } };
  document.createElement = () => element(Symbol());
  document.fullscreenElement = null;
  document.exitFullscreen = async () => {
    document.fullscreenElement = null;
    document.fire('fullscreenchange');
  };
  const metersLayout = element('meters-all-layout');
  metersLayout.requestFullscreen = async () => {
    document.fullscreenElement = metersLayout;
    document.fire('fullscreenchange');
  };
  const context = vm.createContext({
    window,
    document,
    getComputedStyle: () => ({
      columnGap: '4px', rowGap: '4px', paddingLeft: '8px', borderBottomWidth: '4px',
      backgroundColor: '#000', borderBottomColor: '#222', color: '#fff',
      fontWeight: '400', fontSize: '22px', fontFamily: 'Arial',
      getPropertyValue: name => ({ '--color1': '#0080ff', '--color2': '#ff00ff', '--white': '#fff', '--black': '#000', '--grey1': '#222' })[name] ?? ''
    }),
    buildTimelineBitmap: plot => plot.bitmap,
    triggerDownloadFromCanvas: (bitmap, filename) => bitmapExports.push({ bitmap, filename }),
    copyBitmapToClipboard: bitmap => bitmapExports.push({ bitmap }),
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
      removeItem: key => storage.delete(key)
    },
    requestAnimationFrame: callback => { frames.push(callback); },
    setInterval(callback, delay) {
      const id = ++nextTimerId;
      intervals.set(id, { callback, delay });
      return id;
    },
    clearInterval: id => intervals.delete(id),
    ResizeObserver: class { observe() {} },
    MutationObserver: class { observe() {} },
    performance: { now: () => nowMs },
    console: { error: text => errors.push(text), warn: text => errors.push(text) },
    Float32Array, Uint8Array
  });
  const rulerStubs = window.PekoSvgTimeline;
  vm.runInContext(exportSource, context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'svg_timeline.js'), 'utf8'), context);
  Object.assign(window.PekoSvgTimeline, rulerStubs);
  vm.runInContext(source.replace(/\}\)\(\);(?=\s*\/\/ END OF FILE)/, `
    globalThis.meter = {
      getBitActivity, getBitMeterGeometry, getMeterTicks, getCrosshairReadout,
      applyMode, applyAllMetersMode, applyFreeze, applyGuides, applyBright, applyRulers, applyMulticolor,
      renderBitMeter, redrawMeterFrame, tick, bitMeterState, spectrumDisplayState: spectrumChannels[0], spectrumChannels, levelDisplayState,
      getSourceConfig, buildMeterBitmap, drawGuidesBehind, getDisplayedModes, wavescopeState,
      canvasByMode, frameByMode, meterPlotByMode, visibleModes, pausedFrameState, spectrogramState, clearMeterFrame
    };
  })();`), context);
  return {
    ...context.meter, window, document, element, draws, strokes, pixelWrites, contextReads, errors, rulers, storage, frames, intervals, context2d, bitmapExports, bitmapDraws,
    buildTimelineExportBitmap: context.buildTimelineExportBitmap,
    tick(timestamp) { nowMs = timestamp; context.meter.tick(timestamp); }
  };
}

function analyser(samples) {
  return {
    fftSize: samples.length, frequencyBinCount: samples.length, reads: 0, frequencyReads: 0,
    getFloatTimeDomainData(target) { this.reads++; target.set(samples); },
    getByteFrequencyData(target) { this.frequencyReads++; target.set(samples); }
  };
}

function setSource(meter, left, right) {
  const leftAnalyser = analyser(left);
  const rightAnalyser = right ? analyser(right) : null;
  meter.window.__pekosoftMetersSource = {
    analyser: leftAnalyser, analyserLeft: leftAnalyser, analyserRight: rightAnalyser,
    channelCount: right ? 2 : 1, sampleRate: 48000, isActive: () => true
  };
  return { leftAnalyser, rightAnalyser };
}

function activity(meter, samples) {
  const result = new Float32Array(33);
  meter.getBitActivity(Float32Array.from(samples), result);
  return Array.from(result);
}

test('silence and empty buffers have no set bits and clear previous activity', () => {
  const meter = createMeter();
  assert.deepEqual(activity(meter, [0, 0, 0]), Array(33).fill(0));
  const result = new Float32Array(33).fill(1);
  meter.getBitActivity(new Float32Array(0), result);
  assert.deepEqual(Array.from(result), Array(33).fill(0));
});

test('all positive PCM bit weights map from bit 2 through bit 32', () => {
  const meter = createMeter();
  for (let bit = 2; bit <= 32; bit++) {
    const expected = Array(33).fill(0);
    expected[bit] = 1;
    assert.deepEqual(activity(meter, [2 ** (1 - bit)]), expected, `bit ${bit}`);
  }
});

test('signed PCM includes the sign and least significant bits', () => {
  const meter = createMeter();
  const negativeFullScale = Array(33).fill(0);
  negativeFullScale[1] = 1;
  assert.deepEqual(activity(meter, [-1]), negativeFullScale);
  assert.deepEqual(activity(meter, [-(2 ** -31)]), [0, ...Array(32).fill(1)]);
  const half = activity(meter, [-0.5, 0.5, 0, 0]);
  assert.equal(half[1], 0.25);
  assert.equal(half[2], 0.5);
  assert.ok(half.slice(3).every(value => value === 0));
});

test('16-bit quantized samples leave the bottom 16 PCM bits unused', () => {
  const meter = createMeter();
  const samples = [-32768, -12345, -1, 0, 1, 12345, 32767].map(sample => sample / 32768);
  const result = activity(meter, samples);
  assert.ok(result.slice(1, 17).some(value => value > 0));
  assert.deepEqual(result.slice(17), Array(16).fill(0));
});

test('overload counts out-of-range samples before saturation without wrapping', () => {
  const meter = createMeter();
  const result = activity(meter, [2, -2, 1, -1]);
  assert.equal(result[0], 0.5);
  assert.ok(result.slice(1).every(value => value === 0.5));
});

test('PCM conversion rounds sub-bit samples and preserves exact full-scale endpoints', () => {
  const meter = createMeter();
  assert.deepEqual(activity(meter, [2 ** -33, -(2 ** -33)]), Array(33).fill(0));
  assert.equal(activity(meter, [2 ** -32])[32], 1);
  assert.deepEqual(activity(meter, [1]), [0, 0, ...Array(31).fill(1)]);
});

test('stereo channels are sampled independently with their actual FFT sizes', () => {
  const meter = createMeter();
  const { leftAnalyser, rightAnalyser } = setSource(meter, [0.5, 0.5], [0, 0, 0, 0]);
  meter.applyMode('bit_meter');
  meter.tick(100);
  assert.equal(leftAnalyser.reads, 1);
  assert.equal(rightAnalyser.reads, 1);
  assert.equal(meter.bitMeterState.leftSamples.length, 2);
  assert.equal(meter.bitMeterState.rightSamples.length, 4);
  assert.equal(meter.bitMeterState.left[2], 1);
  assert.ok(meter.bitMeterState.right.every(value => value === 0));
  assert.equal(meter.bitMeterState.channels, 2);
  assert.equal(meter.rulers.corner.title, 'Bit');
  assert.equal(meter.rulers.horizontal.ticks.length, 4);
  assert.equal(meter.element('meters-vertical-ruler-bit_meter').getAttribute('aria-label'), 'Meter bit position ruler');
});

test('mono uses a single M lane and never invents a second channel', () => {
  const meter = createMeter();
  const { leftAnalyser } = setSource(meter, [0.25]);
  meter.applyMode('bit_meter');
  meter.tick(100);
  assert.equal(leftAnalyser.reads, 1);
  assert.equal(meter.getBitMeterGeometry(600, 512, meter.getSourceConfig()).channels, 1);
  assert.ok(meter.draws.some(draw => draw.text === 'M'));
  assert.ok(!meter.draws.some(draw => draw.text === 'R'));
  assert.equal(meter.bitMeterState.left[3], 1);
});

test('Bit meter and Spectroscope use the same 60 Hz update cadence', () => {
  const bitMeter = createMeter();
  const { leftAnalyser } = setSource(bitMeter, [0.5]);
  bitMeter.applyMode('bit_meter');
  const spectroscope = createMeter();
  const { leftAnalyser: spectrumAnalyser } = setSource(spectroscope, [255]);
  spectroscope.applyMode('spectroscope');
  for (let timestamp = 101; timestamp <= 151; timestamp += 5) {
    bitMeter.tick(timestamp);
    spectroscope.tick(timestamp);
  }
  assert.equal(leftAnalyser.reads, 4);
  assert.equal(spectrumAnalyser.frequencyReads, leftAnalyser.reads);
});

test('Spectroscope peak markers follow each band and outlast the live bars', () => {
  const meter = createMeter();
  const frequencies = new Uint8Array(1024);
  frequencies[100] = 255;
  const { leftAnalyser } = setSource(meter, frequencies);
  const state = meter.spectrumDisplayState;
  meter.applyMode('spectroscope');
  meter.tick(100);
  const band = state.peaks.indexOf(1);
  assert.ok(band > 0);
  assert.equal(state.peaks[0], 0);
  const peakRect = () => meter.draws.find(({ args, color }) =>
    color === 'rgb(255, 255, 255)' && args[0] === band * 600 / 32);
  assert.deepEqual(peakRect()?.args, [band * 600 / 32, 0, 600 / 32 - 1, 1]);

  frequencies.fill(0);
  meter.window.__pekosoftMetersSource.isActive = () => false;
  meter.draws.length = 0;
  meter.tick(2600);
  assert.equal(state.levels[band], 0);
  assert.ok(state.peaks[band] > 0);
  const releasedMarker = peakRect()?.args;
  assert.ok(releasedMarker?.[1] > 0 && releasedMarker[1] < 512);

  const reads = leftAnalyser.frequencyReads;
  meter.applyFreeze(true);
  meter.draws.length = 0;
  meter.tick(9000);
  assert.equal(leftAnalyser.frequencyReads, reads);
  assert.deepEqual(peakRect()?.args, releasedMarker);

  meter.applyFreeze(false);
  meter.tick(9020);
  assert.ok(state.peaks[band] > 0.15);
  meter.tick(20000);
  assert.equal(state.peaks[band], 0);
});

test('Bit meter matches Spectroscope release and immediate attack', () => {
  const bitMeter = createMeter();
  const samples = [0.5];
  setSource(bitMeter, samples);
  bitMeter.applyMode('bit_meter');
  const spectroscope = createMeter();
  const frequencies = [255];
  setSource(spectroscope, frequencies);
  spectroscope.applyMode('spectroscope');
  bitMeter.tick(100);
  spectroscope.tick(100);
  samples[0] = 0.25;
  frequencies[0] = 0;
  bitMeter.tick(450);
  spectroscope.tick(450);
  assert.equal(bitMeter.bitMeterState.left[2], spectroscope.spectrumDisplayState.levels[0]);
  assert.ok(Math.abs(bitMeter.bitMeterState.left[2] - Math.exp(-1)) < 1e-6);
  assert.equal(bitMeter.bitMeterState.left[3], 1);
  const source = bitMeter.getSourceConfig();
  const { rowTop, rowHeight } = bitMeter.getBitMeterGeometry(600, 512, source);
  assert.match(bitMeter.getCrosshairReadout(0, rowTop + rowHeight * 2.5, 600, 512, source),
    /Displayed activity: 36.8%/);
  samples[0] = 0.5;
  frequencies[0] = 255;
  bitMeter.tick(470);
  spectroscope.tick(470);
  assert.equal(bitMeter.bitMeterState.left[2], 1);
  assert.equal(spectroscope.spectrumDisplayState.levels[0], 1);
});

test('stereo decay keeps channels independent and never falls below current activity', () => {
  const meter = createMeter();
  const left = [0.5, 0.5];
  const right = [0.25, 0.25];
  setSource(meter, left, right);
  meter.applyMode('bit_meter');
  meter.tick(100);
  left[1] = 0;
  right.fill(0.125);
  meter.tick(450);
  assert.equal(meter.bitMeterState.left[2], 0.5);
  assert.equal(meter.bitMeterState.left[4], 0);
  assert.ok(Math.abs(meter.bitMeterState.right[3] - Math.exp(-1)) < 1e-6);
  assert.equal(meter.bitMeterState.right[4], 1);
});

test('Bit meter decay depends on elapsed time rather than frame count', () => {
  function releasedActivity(frameIntervalMs) {
    const meter = createMeter();
    const samples = [0.5];
    setSource(meter, samples);
    meter.applyMode('bit_meter');
    meter.tick(100);
    samples[0] = 0.25;
    for (let timestamp = 100 + frameIntervalMs; timestamp <= 800; timestamp += frameIntervalMs) {
      meter.tick(timestamp);
    }
    return meter.bitMeterState.left[2];
  }
  const frequent = releasedActivity(20);
  const sparse = releasedActivity(100);
  assert.ok(Math.abs(frequent - sparse) < 1e-6);
  assert.ok(Math.abs(frequent - Math.exp(-2)) < 1e-6);
});

test('rare set bits remain measurable below the release cutoff', () => {
  const meter = createMeter();
  const samples = new Float32Array(2048).fill(0.25);
  samples[0] = 2 ** -31;
  setSource(meter, samples);
  meter.applyMode('bit_meter');
  meter.tick(100);
  assert.equal(meter.bitMeterState.left[32], 1 / samples.length);
  samples[0] = 0.25;
  meter.tick(120);
  assert.equal(meter.bitMeterState.left[32], 0);
});

test('missing stereo analysers produce an explicit error and no fabricated activity', () => {
  const meter = createMeter();
  const { leftAnalyser } = setSource(meter, [0.5]);
  meter.window.__pekosoftMetersSource.channelCount = 2;
  meter.window.__pekosoftMetersSource.analyserLeft = null;
  meter.applyMode('bit_meter');
  meter.tick(100);
  meter.tick(120);
  assert.equal(leftAnalyser.reads, 0);
  assert.equal(meter.bitMeterState.ready, false);
  assert.equal(meter.errors.length, 1);
  assert.match(meter.errors[0], /separate left and right analysers/);
  assert.ok(meter.draws.some(draw => draw.text === 'Stereo unavailable'));
});

test('Freeze, presentation changes, mode changes, resizing and crosshair never resample held audio', () => {
  const meter = createMeter();
  const { leftAnalyser, rightAnalyser } = setSource(meter, [0.5], [0.25]);
  meter.applyMode('bit_meter');
  meter.tick(100);
  meter.applyFreeze(true);
  const held = Array.from(meter.bitMeterState.left);
  meter.applyGuides(false);
  meter.applyBright(true);
  meter.applyRulers(false);
  meter.applyMulticolor(false);
  meter.applyMode('phasescope');
  meter.tick(120);
  meter.applyMode('bit_meter');
  const canvas = meter.element('bit-meter');
  canvas.clientWidth = 320;
  canvas.clientHeight = 256;
  meter.window.devicePixelRatio = 2;
  meter.redrawMeterFrame();
  const readout = meter.getCrosshairReadout(20, 40, 320, 256, meter.getSourceConfig());
  assert.match(readout, /Channel: L/);
  assert.equal(canvas.width, 640);
  assert.equal(canvas.height, 512);
  assert.deepEqual(Array.from(meter.bitMeterState.left), held);
  assert.equal(leftAnalyser.reads, 1);
  assert.equal(rightAnalyser.reads, 1);
  meter.applyFreeze(false);
  meter.tick(140);
  assert.equal(leftAnalyser.reads, 2);
  assert.equal(rightAnalyser.reads, 2);
});

test('Bit meter keeps measuring residual signal and silence after the source stops', () => {
  const meter = createMeter();
  const left = [2];
  const right = [-0.5];
  const { leftAnalyser, rightAnalyser } = setSource(meter, left, right);
  meter.applyMode('bit_meter');
  meter.tick(100);
  assert.equal(meter.bitMeterState.left[0], 1);
  meter.window.__pekosoftMetersSource.isActive = () => false;
  meter.window.__pekosoftMetersSource.isStopped = () => true;
  left[0] = 0.25;
  right[0] = -0.25;
  meter.tick(120);
  assert.equal(leftAnalyser.reads, 2);
  assert.equal(rightAnalyser.reads, 2);
  assert.ok(Math.abs(meter.bitMeterState.left[0] - Math.exp(-20 / 350)) < 1e-6);
  assert.equal(meter.bitMeterState.left[3], 1);
  assert.equal(meter.bitMeterState.right[3], 1);
  left.fill(0);
  right.fill(0);
  meter.draws.length = 0;
  meter.tick(140);
  meter.tick(160);
  assert.equal(leftAnalyser.reads, 4);
  assert.equal(rightAnalyser.reads, 4);
  assert.ok(meter.bitMeterState.left.every(value => value === 0));
  assert.ok(meter.bitMeterState.right.every(value => value === 0));
  assert.ok(!meter.draws.some(draw => draw.args?.[2] > 0));
  const { rowTop, rowHeight } = meter.getBitMeterGeometry(600, 512, meter.getSourceConfig());
  assert.match(meter.getCrosshairReadout(0, rowTop + rowHeight * 3.5, 600, 512, meter.getSourceConfig()),
    /Displayed activity: 0.0%/);
});

test('silence clears channel activity even while the source remains active', () => {
  const meter = createMeter();
  const left = [0.5];
  const right = [0.25];
  setSource(meter, left, right);
  meter.applyMode('bit_meter');
  meter.tick(100);
  left.fill(0);
  meter.tick(120);
  assert.ok(meter.bitMeterState.left.every(value => value === 0));
  assert.equal(meter.bitMeterState.right[3], 1);
  right.fill(0);
  meter.tick(140);
  assert.ok(meter.bitMeterState.right.every(value => value === 0));
});

test('Freeze holds activity across stop and releasing it displays current silence', () => {
  const meter = createMeter();
  const left = [0.5];
  const right = [0.25];
  const { leftAnalyser, rightAnalyser } = setSource(meter, left, right);
  meter.applyMode('bit_meter');
  meter.tick(100);
  meter.applyFreeze(true);
  meter.window.__pekosoftMetersSource.isActive = () => false;
  left.fill(0);
  right.fill(0);
  meter.tick(120);
  meter.redrawMeterFrame();
  assert.equal(leftAnalyser.reads, 1);
  assert.equal(rightAnalyser.reads, 1);
  assert.equal(meter.bitMeterState.left[2], 1);
  assert.equal(meter.bitMeterState.right[3], 1);
  meter.applyFreeze(false);
  meter.tick(140);
  assert.equal(leftAnalyser.reads, 2);
  assert.equal(rightAnalyser.reads, 2);
  assert.ok(meter.bitMeterState.left.every(value => value === 0));
  assert.ok(meter.bitMeterState.right.every(value => value === 0));
});

test('reselecting Bit meter after stop samples the current signal instead of its old frame', () => {
  const meter = createMeter();
  const samples = [0.5];
  const { leftAnalyser } = setSource(meter, samples);
  meter.applyMode('bit_meter');
  meter.tick(100);
  meter.applyMode('phasescope');
  meter.window.__pekosoftMetersSource.isActive = () => false;
  samples.fill(0);
  meter.tick(120);
  assert.equal(leftAnalyser.reads, 1);
  meter.applyMode('bit_meter');
  meter.tick(140);
  assert.equal(leftAnalyser.reads, 2);
  assert.ok(meter.bitMeterState.left.every(value => value === 0));
});

test('Phasescope retains its existing inactive-source behavior', () => {
  const meter = createMeter();
  const { leftAnalyser, rightAnalyser } = setSource(meter, [0.5], [0.25]);
  meter.applyMulticolor(false);
  meter.applyMode('phasescope');
  meter.tick(100);
  meter.window.__pekosoftMetersSource.isActive = () => false;
  meter.tick(120);
  meter.redrawMeterFrame();
  assert.equal(leftAnalyser.reads, 1);
  assert.equal(rightAnalyser.reads, 1);
});

test('Level retains its existing immediate attack and 350 ms release', () => {
  const meter = createMeter();
  const { leftAnalyser } = setSource(meter, [0.5]);
  let value = 192;
  leftAnalyser.getByteTimeDomainData = target => target.fill(value);
  meter.applyMulticolor(false);
  meter.applyMode('level');
  meter.tick(100);
  assert.equal(meter.levelDisplayState.left, 0.5);
  value = 128;
  meter.tick(450);
  assert.ok(Math.abs(meter.levelDisplayState.left - 0.5 * Math.exp(-1)) < 1e-6);
});

test('Level draws one average bar per channel and slower history edges that pause during Freeze', () => {
  const meter = createMeter();
  const { leftAnalyser, rightAnalyser } = setSource(meter, [0], [0]);
  let left = 64;
  let right = 32;
  let reads = 0;
  for (const [channel, magnitude] of [[leftAnalyser, () => left], [rightAnalyser, () => right]]) {
    channel.getByteTimeDomainData = target => {
      reads++;
      target.fill(128 - magnitude());
    };
  }
  meter.applyMulticolor(false);
  meter.applyMode('level');
  meter.tick(100);
  const averageBars = () => meter.draws.filter(({ color }) => color === 'rgb(255, 0, 255)')
    .map(({ args }) => args.slice(1));
  assert.deepEqual(averageBars(), [[126, 300, 122], [390, 150, 122]]);
  assert.ok(meter.draws.some(({ args }) => args?.join() === '0,0,300,122'));
  assert.ok(meter.draws.some(({ args }) => args?.join() === '0,264,150,122'));
  assert.match(meter.getCrosshairReadout(300, 250, 600, 512, null), /Between channels/);
  assert.match(meter.getCrosshairReadout(300, 262, 600, 512, null), /Between channels/);
  left = 0;
  meter.draws.length = 0;
  meter.tick(450);
  const { leftHistory, rightHistory } = meter.levelDisplayState;
  assert.ok(leftHistory.edge > meter.levelDisplayState.left && leftHistory.edge < 0.5);
  const historyX = Math.round(600 * leftHistory.edge) - 1;
  assert.ok(meter.draws.some(({ args }) => args?.join() === `${historyX},0,1,122`));
  assert.ok(averageBars()[0][1] > Math.round(600 * meter.levelDisplayState.left));
  assert.deepEqual(averageBars().slice(1), [[390, 150, 122]]);
  assert.equal(rightHistory.edge, 0.25);
  assert.ok(meter.draws.every(({ text }) => !text?.startsWith('Peak:')));
  right = 0;
  meter.window.__pekosoftMetersSource.isActive = () => false;
  const before = { ...leftHistory };
  meter.applyFreeze(true);
  meter.tick(2000);
  assert.equal(reads, 4);
  assert.deepEqual({ ...leftHistory }, before);
  meter.applyFreeze(false);
  meter.tick(2050);
  assert.ok(leftHistory.edge < before.edge && leftHistory.edge > before.edge * 0.9);
  assert.ok(leftHistory.meanSquare < before.meanSquare && leftHistory.meanSquare > before.meanSquare * 0.9);
  meter.tick(15000);
  assert.equal(leftHistory.edge, 0);
  assert.equal(rightHistory.meanSquare, 0);
});

test('Level and Wavescope read real stereo pairs and never substitute the mix', () => {
  const meter = createMeter();
  const { leftAnalyser, rightAnalyser } = setSource(meter, [0], [0]);
  const source = meter.window.__pekosoftMetersSource;
  let mixReads = 0;
  source.analyser = { getByteTimeDomainData() { mixReads++; } };
  leftAnalyser.getByteTimeDomainData = target => target.fill(192);
  rightAnalyser.getByteTimeDomainData = target => target.fill(96);
  meter.applyMulticolor(false);
  meter.applyMode('level');
  meter.tick(100);
  assert.equal(meter.levelDisplayState.left, 0.5);
  assert.equal(meter.levelDisplayState.right, 0.25);
  meter.applyMode('wavescope');
  meter.tick(150);
  assert.ok(meter.wavescopeState.historyMaxL.at(-1) > 0);
  assert.ok(meter.wavescopeState.historyMaxR.at(-1) < 0);

  source.analyserRight = null;
  for (const [mode, time] of [['wavescope', 200], ['level', 250]]) {
    meter.applyMode(mode);
    meter.tick(time);
    assert.equal(meter.getCrosshairReadout(300, 100, 600, 512, meter.getSourceConfig()), 'Stereo unavailable');
  }
  assert.equal(mixReads, 0);
  assert.equal(meter.errors.length, 1);
});

test('Oscilloscope aligns steady tones and keeps the transient frame through silence', () => {
  const meter = createMeter();
  const { leftAnalyser } = setSource(meter, [0]);
  const view = meter.pausedFrameState.oscilloscopeData;
  let offset = 13;
  const tone = (index) => Math.round(128 + 80 * Math.sin((index + offset) * Math.PI / 64));
  leftAnalyser.getByteTimeDomainData = target => {
    for (let i = 0; i < target.length; i++) target[i] = tone(i);
  };
  meter.tick(100);
  assert.equal(view[0], 128);
  assert.ok(view[1] > 128);
  const aligned = view.slice();
  offset = 55;
  meter.tick(125);
  assert.deepEqual(view, aligned, 'phase changes in the capture do not move the trace');
  assert.match(meter.getCrosshairReadout(300, 100, 600, 512, meter.getSourceConfig()), /Time: 16\.00 ms/);

  leftAnalyser.getByteTimeDomainData = target => {
    for (let i = 0; i < target.length; i++) target[i] = i < 250 ? 128 : tone(i);
  };
  meter.tick(150);
  assert.equal(view[249], 128);
  assert.notEqual(view[250], 128, 'the attack and the lead-in remain unaligned');
  const transient = view.slice();
  leftAnalyser.getByteTimeDomainData = target => target.fill(128);
  meter.tick(180);
  meter.redrawMeterFrame();
  assert.deepEqual(view, transient);
});

test('missing sources show no activity and an inactive replacement is measured immediately', () => {
  const meter = createMeter();
  setSource(meter, [0.5]);
  meter.applyMode('bit_meter');
  meter.tick(100);
  meter.window.__pekosoftMetersSource = null;
  meter.draws.length = 0;
  meter.tick(120);
  assert.ok(!meter.draws.some(draw => draw.args?.[2] > 0));
  const { leftAnalyser } = setSource(meter, [0]);
  meter.window.__pekosoftMetersSource.isActive = () => false;
  meter.tick(140);
  assert.equal(leftAnalyser.reads, 1);
  assert.ok(meter.bitMeterState.left.every(value => value === 0));
});

test('Reset clears all Bit meter activity and Freeze', () => {
  const meter = createMeter();
  setSource(meter, [0.5]);
  meter.applyMode('bit_meter');
  meter.tick(100);
  meter.applyAllMetersMode(true);
  meter.applyFreeze(true);
  meter.element('reset-button').click();
  assert.equal(meter.element('meters-freeze-button').getAttribute('aria-pressed'), 'false');
  assert.equal(meter.storage.has('meters.player.view_mode'), false);
  assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'false');
  assert.equal(meter.bitMeterState.ready, false);
  assert.equal(meter.bitMeterState.lastUpdateMs, 0);
  assert.ok(meter.bitMeterState.currentActivity.every(value => value === 0));
  assert.ok(meter.bitMeterState.left.every(value => value === 0));
  assert.ok(meter.bitMeterState.right.every(value => value === 0));
});

test('Phasescope and Bit render and navigate when explicitly re-enabled', () => {
  const meter = createMeter();
  assert.deepEqual(Array.from(meter.visibleModes), ['spectroscope', 'spectrogram', 'level', 'loudness', 'oscilloscope', 'wavescope', 'phasescope', 'bit_meter']);
  for (const [mode, id] of [['phasescope', 'tool-phasescope-button'], ['bit_meter', 'tool-bit-meter-button']]) {
    const tab = meter.element(id);
    assert.equal(tab.hidden, false);
    assert.equal(meter.frameByMode[mode].hidden, false);
    tab.click();
    assert.equal(meter.storage.get('meters.player.mode'), mode);
    assert.ok(meter.frameByMode[mode].classList.contains('active'));
    assert.equal(tab.getAttribute('aria-pressed'), 'true');
  }
  meter.applyAllMetersMode(true);
  assert.deepEqual(Array.from(meter.getDisplayedModes()), Array.from(meter.visibleModes));
});

test('Next includes retained meters when explicitly re-enabled', () => {
  const meter = createMeter({ 'meters.player.mode': 'oscilloscope' });
  for (const mode of ['wavescope', 'phasescope', 'bit_meter', 'spectroscope', 'spectrogram', 'level', 'loudness', 'oscilloscope']) {
    meter.element('meters-next-button').click();
    assert.equal(meter.storage.get('meters.player.mode'), mode);
  }
});

test('hidden meters fall back, are skipped by cycling, and never appear in All', () => {
  const modes = ['spectroscope', 'spectrogram', 'level', 'loudness', 'oscilloscope', 'wavescope'];
  for (const hidden of ['phasescope', 'bit_meter']) {
    const meter = createMeter({
      'meters.player.mode': hidden, ['meters.player.visible.' + hidden]: 'on'
    }, { publishedOnly: true });
    assert.deepEqual(Array.from(meter.visibleModes), modes);
    assert.equal(meter.storage.get('meters.player.mode'), 'oscilloscope');
    meter.applyMode(hidden);
    assert.equal(meter.storage.get('meters.player.mode'), 'oscilloscope');
    meter.applyMode('wavescope');
    meter.element('meters-next-button').click();
    assert.equal(meter.storage.get('meters.player.mode'), 'spectroscope');
    meter.applyMode('wavescope');
    meter.element('meters-play-button').click();
    assert.equal(meter.storage.get('meters.player.mode'), 'spectroscope');
    meter.applyAllMetersMode(true);
    assert.deepEqual(Array.from(meter.getDisplayedModes()), modes);
  }
});

test('All mode toggles individual views and preserves the single-meter selection', () => {
  const meter = createMeter();
  meter.applyMode('oscilloscope');
  const oscilloscope = meter.element('tool-oscilloscope-button');
  assert.ok(oscilloscope.classList.contains('button-on'));
  meter.element('meters-all-button').click();
  assert.equal(meter.storage.get('meters.player.view_mode'), 'all');
  assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'true');
  assert.ok(meter.element('meters-container').classList.contains('meters-all-mode'));
  assert.equal(Object.keys(meter.frameByMode).length, 8);
  assert.deepEqual(Array.from(meter.getDisplayedModes()), ['spectroscope', 'spectrogram', 'level', 'loudness', 'oscilloscope', 'wavescope', 'phasescope', 'bit_meter']);
  assert.equal(meter.element('meters-next-button').disabled, true);
  assert.equal(meter.element('meters-play-button').disabled, true);
  assert.ok(meter.element('meters-next-button').classList.contains('grey'));
  assert.ok(meter.element('meters-play-button').classList.contains('grey'));
  assert.ok(meter.visibleModes.every(mode => !meter.frameByMode[mode].classList.contains('meter-disabled')));
  for (const id of ['tool-spectroscope-button', 'tool-spectrogram-button', 'tool-level-button', 'tool-loudness-button', 'tool-oscilloscope-button', 'tool-wavescope-button', 'tool-phasescope-button', 'tool-bit-meter-button']) {
    assert.equal(meter.element(id).classList.contains('button-on'), true);
    assert.equal(meter.element(id).getAttribute('aria-pressed'), 'true');
  }
  meter.tick(100);
  assert.ok(meter.visibleModes.every(mode => meter.contextReads.includes(meter.canvasByMode[mode])));

  meter.element('tool-level-button').click();
  assert.equal(meter.storage.get('meters.player.visible.level'), 'off');
  assert.equal(meter.element('tool-level-button').classList.contains('button-on'), false);
  assert.equal(meter.element('tool-level-button').getAttribute('aria-pressed'), 'false');
  assert.ok(meter.frameByMode.level.classList.contains('meter-disabled'));
  assert.ok(meter.frameByMode.oscilloscope.classList.contains('active'));
  meter.contextReads.length = 0;
  meter.tick(120);
  assert.ok(!meter.contextReads.includes(meter.canvasByMode.level));
  assert.equal(meter.storage.get('meters.player.mode'), 'oscilloscope');
  assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'true');
  meter.element('meters-all-button').click();
  assert.equal(meter.storage.get('meters.player.view_mode'), 'one');
  assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'false');
  assert.ok(!meter.element('meters-container').classList.contains('meters-all-mode'));
  assert.ok(oscilloscope.classList.contains('button-on'));
  assert.equal(meter.element('tool-spectroscope-button').classList.contains('button-on'), false);
  assert.ok(meter.frameByMode.oscilloscope.classList.contains('active'));
  assert.equal(meter.element('meters-next-button').disabled, false);
  assert.equal(meter.element('meters-play-button').disabled, false);
  meter.element('meters-all-button').click();
  meter.element('tool-phasescope-button').click();
  assert.equal(meter.storage.get('meters.player.mode'), 'oscilloscope');
  assert.equal(meter.element('tool-phasescope-button').getAttribute('aria-pressed'), 'false');
  meter.element('tool-phasescope-button').click();
  assert.equal(meter.element('tool-phasescope-button').getAttribute('aria-pressed'), 'true');
});

test('saved All mode is restored without changing the saved meter selection', () => {
  const meter = createMeter({
    'meters.player.view_mode': 'all',
    'meters.player.mode': 'bit_meter',
    'meters.piano.view_mode': 'one'
  });
  assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'true');
  assert.ok(meter.element('meters-container').classList.contains('meters-all-mode'));
  assert.equal(meter.storage.get('meters.player.mode'), 'bit_meter');
  assert.ok(meter.frameByMode.bit_meter.classList.contains('active'));
  assert.equal(meter.storage.get('meters.piano.view_mode'), 'one');
});

test('unknown saved meter selection falls back without changing other tools', () => {
  const meter = createMeter({ 'meters.player.mode': 'unknown', 'meters.piano.mode': 'level' });
  assert.equal(meter.storage.get('meters.player.mode'), 'oscilloscope');
  assert.ok(meter.element('waveform').classList.contains('active'));
  assert.equal(meter.element('tool-bit-meter-button').classList.contains('button-on'), false);
  assert.equal(meter.storage.get('meters.piano.mode'), 'level');
});

test('Play advances immediately, cycles at 10-second intervals, wraps, and stops when toggled off', () => {
  const meter = createMeter();
  const play = meter.element('meters-play-button');
  assert.equal(meter.intervals.size, 0);
  play.click();
  assert.equal(play.getAttribute('aria-pressed'), 'true');
  assert.equal(meter.storage.get('meters.player.mode'), 'wavescope');
  assert.equal(meter.intervals.size, 1);
  const timer = [...meter.intervals.values()][0];
  assert.equal(timer.delay, 10000);
  for (const mode of ['phasescope', 'bit_meter', 'spectroscope']) {
    timer.callback();
    assert.equal(meter.storage.get('meters.player.mode'), mode);
  }
  timer.callback();
  assert.equal(meter.storage.get('meters.player.mode'), 'spectrogram');
  timer.callback();
  assert.equal(meter.storage.get('meters.player.mode'), 'level');
  play.click();
  assert.equal(play.getAttribute('aria-pressed'), 'false');
  assert.equal(meter.storage.get('meters.player.mode'), 'level');
  assert.equal(meter.intervals.size, 0);
  play.click();
  assert.equal(meter.storage.get('meters.player.mode'), 'loudness');
  assert.equal(meter.intervals.size, 1);
});

test('selecting any meter tab stops Play even when already selected in single view', () => {
    const meter = createMeter();
    meter.applyFreeze(true);
    const play = meter.element('meters-play-button');
    for (const [mode, button] of [
      ['wavescope', 'tool-wavescope-button'],
      ['oscilloscope', 'tool-oscilloscope-button'],
      ['spectroscope', 'tool-spectroscope-button'],
      ['spectrogram', 'tool-spectrogram-button'],
      ['level', 'tool-level-button'],
      ['phasescope', 'tool-phasescope-button'],
      ['bit_meter', 'tool-bit-meter-button']
    ]) {
      play.click();
      assert.equal(meter.intervals.size, 1);
      meter.element(button).click();
      assert.equal(meter.storage.get('meters.player.mode'), mode);
      assert.equal(meter.intervals.size, 0);
      assert.equal(play.getAttribute('aria-pressed'), 'false');
      assert.equal(play.classList.contains('button-on'), false);
      assert.equal(play.title, 'Start cycling meters');
      assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'false');
      assert.equal(meter.element('meters-freeze-button').getAttribute('aria-pressed'), 'true');
    }
});

test('Next advances the meter without stopping Play', () => {
  const meter = createMeter();
  meter.element('meters-play-button').click();
  meter.element('meters-next-button').click();
  assert.equal(meter.storage.get('meters.player.mode'), 'phasescope');
  assert.equal(meter.intervals.size, 1);
  assert.equal(meter.element('meters-play-button').getAttribute('aria-pressed'), 'true');
  [...meter.intervals.values()][0].callback();
  assert.equal(meter.storage.get('meters.player.mode'), 'bit_meter');
});

test('entering All stops Play and disables cycling until returning to one meter', () => {
  const meter = createMeter();
  meter.applyFreeze(true);
  meter.element('meters-play-button').click();
  assert.equal(meter.intervals.size, 1);
  meter.applyAllMetersMode(true);
  assert.equal(meter.intervals.size, 0);
  assert.equal(meter.element('meters-play-button').getAttribute('aria-pressed'), 'false');
  meter.element('meters-play-button').click();
  meter.element('meters-next-button').click();
  assert.equal(meter.intervals.size, 0);
  assert.equal(meter.element('meters-all-button').getAttribute('aria-pressed'), 'true');
  assert.equal(meter.element('meters-freeze-button').getAttribute('aria-pressed'), 'true');
  assert.equal(meter.storage.get('meters.player.mode'), 'wavescope');
  meter.applyAllMetersMode(false);
  meter.element('meters-play-button').click();
  assert.equal(meter.intervals.size, 1);
  meter.element('reset-button').click();
  assert.equal(meter.intervals.size, 0);
  assert.equal(meter.element('meters-play-button').getAttribute('aria-pressed'), 'false');
});

test('All visibility is restored per tool and Reset enables every meter', () => {
  const meter = createMeter({ 'meters.player.view_mode': 'all', 'meters.player.visible.level': 'off', 'meters.piano.visible.level': 'off' });
  assert.equal(meter.element('tool-level-button').getAttribute('aria-pressed'), 'false');
  assert.ok(meter.frameByMode.level.classList.contains('meter-disabled'));
  meter.element('reset-button').click();
  assert.equal(meter.storage.has('meters.player.visible.level'), false);
  assert.equal(meter.storage.get('meters.piano.visible.level'), 'off');
  meter.element('meters-all-button').click();
  assert.equal(meter.element('tool-level-button').getAttribute('aria-pressed'), 'true');
});

test('hiding every meter disables bitmap actions until a view is enabled', () => {
  const meter = createMeter();
  meter.applyAllMetersMode(true);
  for (const id of ['tool-spectroscope-button', 'tool-spectrogram-button', 'tool-level-button', 'tool-loudness-button', 'tool-oscilloscope-button', 'tool-wavescope-button', 'tool-phasescope-button', 'tool-bit-meter-button']) {
    meter.element(id).click();
  }
  assert.equal(meter.element('meters-save-button').disabled, true);
  assert.equal(meter.element('meters-copy-button').disabled, true);
  assert.ok(meter.element('meters-save-button').classList.contains('grey'));
  meter.element('tool-level-button').click();
  assert.equal(meter.element('meters-save-button').disabled, false);
  assert.equal(meter.element('meters-copy-button').disabled, false);
  assert.deepEqual(Array.from(meter.getDisplayedModes()), ['level']);
});

test('Timeline export adds a black background without changing the source canvas', async () => {
  const { buildTimelineExportBitmap, bitmapDraws, draws } = createMeter();
  const source = Object.freeze({ width: 320, height: 120 });
  const bitmap = await buildTimelineExportBitmap({ bitmap: Promise.resolve(source) });
  assert.notEqual(bitmap, source);
  assert.deepEqual([bitmap.width, bitmap.height], [320, 120]);
  assert.deepEqual(bitmapDraws.at(-1), [source, 0, 0]);
  assert.deepEqual(draws.at(-1), { args: [0, 0, 320, 120], color: '#000', composite: 'destination-over' });
});

test('All exports compose the visible plots and titles in grid order for Save and Copy', () => {
  const meter = createMeter({ 'meters.player.visible.level': 'off',
    'meters.player.visible.phasescope': 'off', 'meters.player.visible.bit_meter': 'off', 'meters.player.visible.loudness': 'off' });
  const plots = [
    { width: 400, height: 180, getContext: () => meter.context2d },
    { width: 400, height: 180, getContext: () => meter.context2d },
    { width: 400, height: 220, getContext: () => meter.context2d },
    { width: 400, height: 200, getContext: () => meter.context2d }
  ];
  for (const [index, mode] of ['spectroscope', 'spectrogram', 'oscilloscope', 'wavescope'].entries()) {
    const frame = meter.frameByMode[mode];
    const label = {
      textContent: mode,
      getBoundingClientRect: () => ({ height: 30 })
    };
    frame.querySelector = selector => selector === '.meter-mode-label' ? label : null;
    frame.getBoundingClientRect = () => ({ top: index < 2 ? 80 : 294 });
    meter.meterPlotByMode[mode] = { bitmap: plots[index] };
  }
  meter.applyAllMetersMode(true);
  for (const id of ['meters-save-button', 'meters-copy-button']) {
    meter.bitmapDraws.length = 0;
    meter.draws.length = 0;
    meter.element(id).click();
    const { bitmap } = meter.bitmapExports.at(-1);
    assert.deepEqual([bitmap.width, bitmap.height], [804, 464]);
    assert.deepEqual(meter.draws.at(-1), { args: [0, 0, 804, 464], color: '#000', composite: 'destination-over' });
    assert.deepEqual(meter.bitmapDraws, [
      [plots[0], 0, 30], [plots[1], 404, 30], [plots[2], 0, 244], [plots[3], 404, 244]
    ]);
    assert.deepEqual(meter.draws.filter(draw => draw.text).map(draw => draw.text),
      ['spectroscope', 'spectrogram', 'oscilloscope', 'wavescope']);
  }
  assert.match(meter.bitmapExports[0].filename, /_meters_all_/);
  meter.applyAllMetersMode(false);
  assert.equal(meter.buildMeterBitmap(), plots[2]);
  assert.deepEqual(meter.draws.at(-1), { args: [0, 0, 400, 220], color: '#000', composite: 'destination-over' });
});

test('Titles hides All titles from the view and exports until Reset', () => {
  const meter = createMeter({ 'meters.player.visible.level': 'off', 'meters.player.visible.phasescope': 'off',
    'meters.player.visible.bit_meter': 'off', 'meters.player.visible.loudness': 'off',
    'meters.player.visible.oscilloscope': 'off', 'meters.player.visible.wavescope': 'off' });
  const titles = meter.element('meters-titles-button');
  const plots = [180, 200].map(height => ({ width: 400, height, getContext: () => meter.context2d }));
  for (const [index, mode] of ['spectroscope', 'spectrogram'].entries()) {
    const label = { textContent: mode, getBoundingClientRect: () => ({ height: 30 }) };
    meter.frameByMode[mode].querySelector = selector => selector === '.meter-mode-label' ? label : null;
    meter.frameByMode[mode].getBoundingClientRect = () => ({ top: 80 });
    meter.meterPlotByMode[mode] = { bitmap: plots[index], classList: { toggle() {} } };
  }
  assert.equal(titles.disabled, true);
  meter.applyAllMetersMode(true);
  assert.equal(titles.disabled, false);
  titles.click();
  assert.equal(titles.getAttribute('aria-pressed'), 'false');
  assert.equal(meter.storage.get('meters.player.titles'), 'off');
  meter.bitmapDraws.length = 0;
  meter.draws.length = 0;
  meter.element('meters-save-button').click();
  assert.deepEqual(meter.bitmapDraws, [[plots[0], 0, 0], [plots[1], 404, 0]]);
  assert.deepEqual(meter.draws.filter(draw => draw.text), []);
  assert.deepEqual(Array.from(meter.draws.at(-1).args), [0, 0, 804, 200]);
  meter.element('reset-button').click();
  assert.equal(meter.storage.has('meters.player.titles'), false);
  assert.equal(titles.getAttribute('aria-pressed'), 'true');
});

test('crosshair reports cached bit percentages and overload instead of time or decibels', () => {
  const meter = createMeter();
  setSource(meter, [0.5], [0]);
  meter.applyMode('bit_meter');
  meter.tick(100);
  const source = meter.getSourceConfig();
  const { rowTop, rowHeight, rightStart } = meter.getBitMeterGeometry(600, 512, source);
  const left = meter.getCrosshairReadout(0, rowTop + rowHeight * 2.5, 600, 512, source);
  assert.match(left, /Channel: L\nBit 2\nCursor: 100.0%\nDisplayed activity: 100.0%/);
  const right = meter.getCrosshairReadout(rightStart, rowTop + rowHeight * 2.5, 600, 512, source);
  assert.match(right, /Channel: R/);
  assert.match(right, /Displayed activity: 0.0%/);
  const over = meter.getCrosshairReadout(0, rowTop + rowHeight / 2, 600, 512, source);
  assert.match(over, /Displayed overload: 0.0%/);
  assert.match(meter.getCrosshairReadout(0, 0, 600, 512, source), /32-bit PCM activity/);
  meter.bitMeterState.ready = false;
  assert.match(meter.getCrosshairReadout(0, rowTop + rowHeight * 2.5, 600, 512, source), /Displayed activity: -/);
});

test('rulers retain all bit bars while thinning labels for short plots', () => {
  const meter = createMeter();
  const tall = meter.getMeterTicks('bit_meter', 600, 800, { channelCount: 2 });
  const short = meter.getMeterTicks('bit_meter', 320, 200, { channelCount: 2 });
  assert.equal(tall.vertical.length, 34);
  assert.equal(short.vertical.length, tall.vertical.length);
  assert.ok(short.labels.length < tall.labels.length);
  assert.equal(short.labels.at(-1).label, '32');
  assert.equal(short.horizontal.length, 4);
});

test('Guides extend every meter mode’s ruler ticks only when enabled', () => {
  const meter = createMeter();
  const width = 320;
  const height = 200;
  const source = { sampleRate: 48000, channelCount: 2 };
  meter.applyRulers(true);
  for (const mode of ['spectroscope', 'level', 'oscilloscope', 'wavescope', 'bit_meter', 'phasescope']) {
    meter.strokes.length = 0;
    meter.applyGuides(false);
    meter.drawGuidesBehind(mode, meter.context2d, width, height, source);
    assert.equal(meter.strokes.length, 0, `${mode} has no plot guides with Guides off`);
    meter.applyGuides(true);
    meter.drawGuidesBehind(mode, meter.context2d, width, height, source);
    const commands = meter.strokes[0].filter(([type]) => type === 'moveTo' || type === 'lineTo');
    let vertical = 0;
    let horizontal = 0;
    for (let index = 0; index < commands.length; index += 2) {
      const [start, end] = commands.slice(index, index + 2);
      if (start[1] === end[1] && start[2] === 0 && end[2] === height) vertical++;
      else if (start[2] === end[2] && start[1] === 0 && end[1] === width) horizontal++;
      else assert.fail(`${mode} has a tick line that stops inside the plot`);
    }
    assert.ok(vertical > 0 && horizontal > 0, `${mode} extends ticks on both axes`);
  }

  meter.strokes.length = 0;
  meter.applyGuides(false);
  meter.applyRulers(false);
  meter.drawGuidesBehind('oscilloscope', meter.context2d, width, height, source);
  assert.equal(meter.strokes.length, 0);

  meter.applyGuides(true);
  meter.drawGuidesBehind('oscilloscope', meter.context2d, width, height, source);
  assert.ok(meter.strokes.length > 0);
});

test('Loudness meter leaves its plot free of idle and startup messages', () => {
  for (const status of ['waiting', 'loading', 'ready']) {
    const meter = createMeter({ 'meters.player.mode': 'loudness' }, { loudnessReading: { status } });
    meter.tick(100);
    const labels = meter.draws.filter(draw => draw.text).map(draw => draw.text);
    assert.deepEqual(labels, ['LRA –', 'I', '– LUFS', 'S', '– LUFS', 'M', '– LUFS']);
    assert.match(meter.canvasByMode.loudness.getAttribute('aria-label'), /Integrated: – LUFS/);
  }
});

test('Loudness meter still reports conditions that prevent measurement', () => {
  for (const [status, warning] of [
    ['unavailable', 'Loudness measurement unavailable'],
    ['unsupported', 'Unsupported channel layout']
  ]) {
    const meter = createMeter({ 'meters.player.mode': 'loudness' }, { loudnessReading: { status } });
    meter.tick(100);
    assert.ok(meter.draws.some(draw => draw.text === warning));
    assert.equal(meter.canvasByMode.loudness.getAttribute('aria-label'), 'Loudness meter. ' + warning);
  }
});

test('Loudness meter draws the Bright bottom and right edges on normal and frozen updates', () => {
  const meter = createMeter({ 'meters.player.mode': 'loudness' });
  const bottom = [0, 511, 600, 1];
  const right = [599, 0, 1, 512];
  const edges = () => meter.draws.filter(({ args, color }) => color === '#fff'
    && args && (args.every((v, i) => v === right[i]) || args.every((v, i) => v === bottom[i])))
    .map(({ args }) => args);

  meter.applyRulers(true);
  meter.applyGuides(true);
  meter.applyBright(true);
  meter.draws.length = 0;
  meter.tick(100);
  assert.deepEqual(edges(), [right, bottom]);

  meter.applyFreeze(true);
  meter.draws.length = 0;
  meter.redrawMeterFrame();
  assert.deepEqual(edges(), [right, bottom]);

  meter.applyGuides(false);
  meter.draws.length = 0;
  meter.redrawMeterFrame();
  assert.deepEqual(edges(), []);
});

test('Spectrogram plots a 1 kHz bin at the matching logarithmic row and pauses with audio', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectrogram' });
  const bins = new Float32Array(1024).fill(-Infinity);
  bins[43] = -24;
  let reads = 0;
  const analyser = {
    fftSize: 2048, frequencyBinCount: bins.length,
    getFloatFrequencyData(target) { target.set(bins); reads++; }
  };
  const source = { analyser, sampleRate: 48000, isActive: () => true };
  meter.window.__pekosoftMetersSource = source;
  meter.tick(100);
  assert.equal(reads, 1);
  const height = 512;
  const y = height * Math.log(20000 / (43 * 48000 / 2048)) / Math.log(20000 / 20);
  assert.match(meter.getCrosshairReadout(599, y, 600, height, source), /Frequency: 1007\.8 Hz\nTime: 0\.000 s\nLevel: -24\.0 dB/);
  assert.match(meter.getCrosshairReadout(300, y, 600, height, source), /Level: -$/);
  assert.match(meter.getCrosshairReadout(599, 20, 600, height, source), /Level: ≤ -90 dB$/);
  assert.equal(meter.rulers.corner.title, 'Hz');
  assert.equal(meter.rulers.horizontal.ticks.at(-1).label, '0 s');
  assert.ok(meter.pixelWrites[0].data.some((value, index) => index % 4 === 3 && value > 0));

  source.isActive = () => false;
  meter.tick(150);
  assert.equal(reads, 1);
  assert.equal(meter.spectrogramState.count, 1);
  source.isActive = () => true;
  meter.applyFreeze(true);
  meter.tick(200);
  assert.equal(reads, 1);
  meter.applyFreeze(false);
  meter.tick(250);
  assert.equal(reads, 2);
  meter.clearMeterFrame('spectrogram');
  assert.equal(meter.spectrogramState.count, 0);
});

test('Spectrogram keeps a bounded scrolling history and clears it for a new source', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectrogram', 'meters.player.guides': 'off' });
  const analyser = {
    fftSize: 2048, frequencyBinCount: 1024,
    getFloatFrequencyData(target) { target.fill(-40); }
  };
  const source = { analyser, sampleRate: 48000, isActive: () => true };
  meter.window.__pekosoftMetersSource = source;
  for (let i = 0; i < 306; i++) meter.tick(100 + i * 34);
  assert.equal(meter.spectrogramState.count, 300);
  assert.equal(meter.spectrogramState.next, 6);
  const [first, second] = meter.bitmapDraws.slice(-2);
  assert.deepEqual(first.slice(1, 5), [6, 0, 294, 192]);
  assert.deepEqual(second.slice(1, 5), [0, 0, 6, 192]);
  assert.match(meter.getCrosshairReadout(0, 100, 600, 512, source), /Level: -39\.9 dB/);

  source.analyser = { ...analyser };
  source.isActive = () => false;
  meter.tick(11000);
  assert.equal(meter.spectrogramState.count, 0);
});

test('Stereo Spectrogram keeps independent, time-aligned L/R history and returns to one lane for mono', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectrogram' });
  function createAnalyser(bin) {
    return {
      fftSize: 2048, frequencyBinCount: 1024, reads: 0,
      getFloatFrequencyData(target) {
        this.reads++;
        target.fill(-Infinity);
        target[bin] = -24;
      }
    };
  }
  const left = createAnalyser(43);
  const right = createAnalyser(170);
  const combined = createAnalyser(100);
  const source = { analyser: combined, analyserLeft: left, analyserRight: right,
    channelCount: 2, sampleRate: 48000, isActive: () => true };
  meter.window.__pekosoftMetersSource = source;
  meter.tick(100);
  const laneHeight = 254;
  const leftTone = laneHeight * Math.log(20000 / (43 * 48000 / 2048)) / Math.log(1000);
  const rightTone = laneHeight * Math.log(20000 / (170 * 48000 / 2048)) / Math.log(1000);
  const read = y => meter.getCrosshairReadout(599, y, 600, 512, source);
  assert.deepEqual([left.reads, right.reads, combined.reads], [1, 1, 0]);
  assert.match(read(leftTone), /Channel: L[\s\S]*Time: 0\.000 s\nLevel: -24\.0 dB/);
  assert.match(read(258 + rightTone), /Channel: R[\s\S]*Time: 0\.000 s\nLevel: -24\.0 dB/);
  assert.match(read(rightTone), /Channel: L[\s\S]*Level: ≤ -90 dB/);
  assert.match(read(258 + leftTone), /Channel: R[\s\S]*Level: ≤ -90 dB/);
  assert.equal(read(256), 'Between channels');
  assert.deepEqual(meter.bitmapDraws.slice(-2).map(draw => [draw[2], draw[6], draw[8]]), [[0, 0, 254], [192, 258, 254]]);
  assert.ok(!meter.draws.some(({ args }) => args?.[2] === 600 && args[3] === 1
    && args[1] >= 254 && args[1] < 258), 'Stereo gap has no divider line');
  assert.deepEqual(Array.from(meter.rulers.vertical.labels, ({ label }) => label), ['L', 'R']);
  assert.ok(!meter.draws.some(draw => ['L', 'R'].includes(draw.text)));
  meter.applyRulers(false);
  meter.tick(120);
  assert.ok(meter.element('.meters-ruler-layout').classList.contains('timeline-rulers-hidden'));
  meter.applyRulers(true);
  assert.equal(meter.rulers.vertical.ticks.filter(({ label }) => label === '20k').length, 2);

  meter.applyFreeze(true);
  meter.tick(150);
  assert.deepEqual([left.reads, right.reads, combined.reads], [1, 1, 0]);
  meter.applyFreeze(false);
  source.analyserRight = null;
  meter.tick(200);
  assert.equal(meter.spectrogramState.count, 0);
  assert.equal(read(leftTone), 'Stereo unavailable');
  assert.deepEqual([left.reads, right.reads, combined.reads], [1, 1, 0]);

  source.channelCount = 1;
  meter.tick(250);
  assert.deepEqual([left.reads, right.reads, combined.reads], [1, 1, 1]);
  assert.equal(meter.spectrogramState.channels.length, 1);
  assert.equal(meter.spectrogramState.count, 1);
  assert.doesNotMatch(read(leftTone), /Channel:/);
});

test('Spectrogram Color is driven by level, not frequency, and recolors frozen history', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectrogram', 'meters.player.multicolor': 'on' });
  let db = -48;
  const analyser = {
    fftSize: 2048, frequencyBinCount: 1024,
    getFloatFrequencyData(target) { target.fill(db); }
  };
  meter.window.__pekosoftMetersSource = { analyser, sampleRate: 48000, isActive: () => true };
  const colors = () => [50, 100, 1000, 12000].map((frequency) => {
    const row = Math.floor(192 * Math.log(20000 / frequency) / Math.log(1000));
    return Array.from(meter.pixelWrites.at(-1).data.slice(row * 4, row * 4 + 4));
  });
  const expectColor = (pixel) => assert.deepEqual(colors(), Array.from({ length: 4 }, () => pixel));
  meter.tick(100);
  expectColor([0, 128, 255, 119]);
  db = -24;
  meter.tick(150);
  expectColor([128, 64, 255, 187]);
  db = -12;
  meter.tick(195);
  expectColor([255, 0, 255, 221]);
  meter.applyFreeze(true);
  meter.applyMulticolor(false);
  meter.tick(245);
  expectColor([0, 128, 255, 221]);
  assert.equal(meter.spectrogramState.count, 3);
});

test('Double-clicking a meter requests native plots-only fullscreen and Esc restores its settings', async () => {
  const meter = createMeter({ 'meters.player.mode': 'spectrogram', 'meters.player.crosshair': 'on' });
  const layout = meter.element('meters-all-layout');
  const plot = meter.meterPlotByMode.spectrogram;
  const event = { target: { closest: () => plot }, preventDefault() {} };
  layout.fire('dblclick', { ...event, target: { closest: () => null } });
  assert.equal(meter.document.fullscreenElement, null);
  layout.fire('dblclick', event);
  await new Promise(setImmediate);
  assert.equal(meter.document.fullscreenElement, layout);
  meter.strokes.length = 0;
  meter.drawGuidesBehind('spectrogram', meter.context2d, 600, 512, null);
  assert.deepEqual(meter.strokes, []);
  meter.document.fire('keydown', { key: 'Escape' });
  await new Promise(setImmediate);
  assert.equal(meter.document.fullscreenElement, null);
  assert.equal(meter.storage.get('meters.player.mode'), 'spectrogram');
  assert.equal(meter.storage.get('meters.player.crosshair'), 'on');
  meter.drawGuidesBehind('spectrogram', meter.context2d, 600, 512, null);
  assert.ok(meter.strokes.length > 0);
  layout.fire('dblclick', event);
  await new Promise(setImmediate);
  assert.equal(meter.document.fullscreenElement, layout);
  layout.fire('dblclick', event);
  await new Promise(setImmediate);
  assert.equal(meter.document.fullscreenElement, null);
});

test('Stereo Spectroscope reads each channel independently and keeps separate frozen peaks and rulers', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectroscope', 'meters.player.guides': 'off' });
  const binCount = 1024;
  const { leftAnalyser, rightAnalyser } = setSource(meter, new Uint8Array(binCount), new Uint8Array(binCount));
  const mixed = analyser(new Uint8Array(binCount));
  const source = meter.window.__pekosoftMetersSource;
  source.analyser = mixed;
  for (const [input, index] of [[leftAnalyser, 43], [rightAnalyser, 171]]) {
    input.getByteFrequencyData = function (target) {
      this.frequencyReads++;
      target.fill(0);
      target[index] = 255;
    };
  }
  meter.tick(100);
  assert.deepEqual([leftAnalyser.frequencyReads, rightAnalyser.frequencyReads, mixed.frequencyReads], [1, 1, 0]);
  const position = hz => 600 * Math.log(hz / 20) / Math.log(24000 / 20);
  const read = (hz,y) => meter.getCrosshairReadout(position(hz), y, 600, 512, source);
  assert.match(read(1000,100), /Channel: L[\s\S]*Bar: 0\.0 dB/);
  assert.match(read(1000,400), /Channel: R[\s\S]*Bar: -60\.0 dB/);
  assert.match(read(4000,100), /Channel: L[\s\S]*Bar: -60\.0 dB/);
  assert.match(read(4000,400), /Channel: R[\s\S]*Bar: 0\.0 dB/);
  assert.equal(read(1000,256), 'Between channels');
  assert.deepEqual(Array.from(meter.rulers.vertical.labels, ({ label }) => label), ['L', 'R']);
  const peaks = meter.draws.filter(({ color, args }) => color === 'rgb(255, 255, 255)' && args[3] === 1);
  assert.ok(peaks.some(({ args }) => args[1] < 254));
  assert.ok(peaks.some(({ args }) => args[1] >= 258));
  assert.ok(!meter.draws.some(({ args }) => args?.[2] === 600 && args[3] === 1
    && args[1] >= 254 && args[1] < 258), 'Stereo gap has no divider line');

  meter.applyFreeze(true);
  meter.tick(150);
  assert.deepEqual([leftAnalyser.frequencyReads, rightAnalyser.frequencyReads], [1, 1]);
  meter.applyFreeze(false);
  source.channelCount = 1;
  meter.tick(200);
  assert.equal(mixed.frequencyReads, 1);
  assert.equal(meter.rulers.vertical.labels.length, 0);
  assert.ok(meter.spectrumChannels[1].peaks.every(value => value === 0));
  assert.doesNotMatch(read(1000,400), /Channel:/);
});

test('Mono is off by default and selects the existing downmix without mutating the audio source', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectroscope' });
  const { leftAnalyser, rightAnalyser } = setSource(meter, new Uint8Array(1024), new Uint8Array(1024));
  const mixed = analyser(new Uint8Array(1024));
  const raw = meter.window.__pekosoftMetersSource;
  raw.analyser = mixed;
  const mono = meter.element('meters-mono-button');

  assert.equal(mono.getAttribute('aria-pressed'), 'false');
  assert.equal(meter.storage.has('meters.player.mono'), false);
  meter.tick(100);
  assert.deepEqual([mixed.frequencyReads, leftAnalyser.frequencyReads, rightAnalyser.frequencyReads], [0, 1, 1]);
  mono.click();
  meter.tick(150);
  assert.equal(meter.storage.get('meters.player.mono'), 'on');
  assert.equal(mono.getAttribute('aria-pressed'), 'true');
  assert.equal(meter.getSourceConfig().channelCount, 1);
  assert.equal(meter.getSourceConfig().analyser, mixed);
  assert.equal(meter.getSourceConfig().analyserLeft, null);
  assert.equal(meter.getSourceConfig().analyserRight, null);
  assert.equal(meter.rulers.vertical.labels.length, 0);
  assert.deepEqual([mixed.frequencyReads, leftAnalyser.frequencyReads, rightAnalyser.frequencyReads], [1, 1, 1]);
  assert.deepEqual([raw.channelCount, raw.analyser, raw.analyserLeft, raw.analyserRight],
    [2, mixed, leftAnalyser, rightAnalyser]);
  mono.click();
  meter.tick(200);
  assert.equal(meter.storage.get('meters.player.mono'), 'off');
  assert.equal(meter.getSourceConfig().channelCount, 2);
  assert.deepEqual([mixed.frequencyReads, leftAnalyser.frequencyReads, rightAnalyser.frequencyReads], [1, 2, 2]);
});

test('Mono restores a saved preference, respects Freeze, and is cleared by Reset', () => {
  const meter = createMeter({ 'meters.player.mode': 'level', 'meters.player.mono': 'on', 'meters.piano.mono': 'on' });
  setSource(meter, new Float32Array(2048), new Float32Array(2048));
  const mono = meter.element('meters-mono-button');
  assert.equal(mono.getAttribute('aria-pressed'), 'true');
  assert.equal(meter.getSourceConfig().channelCount, 1);
  meter.applyFreeze(true);
  mono.click();
  assert.equal(meter.getSourceConfig().channelCount, 1);
  assert.equal(mono.title, 'Mono display changes when Freeze is off');
  meter.applyFreeze(false);
  assert.equal(meter.getSourceConfig().channelCount, 2);
  mono.click();
  assert.equal(meter.getSourceConfig().channelCount, 1);
  meter.element('reset-button').click();
  assert.equal(mono.getAttribute('aria-pressed'), 'false');
  assert.equal(meter.storage.has('meters.player.mono'), false);
  assert.equal(meter.storage.get('meters.piano.mono'), 'on');
});

test('Meter swipes navigate and wrap in tab order without treating scrolling, short drags, or All as swipes', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectroscope' });
  const layout = meter.element('meters-all-layout');
  const state = () => meter.storage.get('meters.player.mode');
  const touch = (type, x, y, extra = {}) => layout.fire(type, {
    pointerType: 'touch', pointerId: 1, isPrimary: true, clientX: x, clientY: y,
    target: { closest: () => meter.meterPlotByMode[state()] }, ...extra
  });
  const swipe = (dx, dy) => {
    touch('pointerdown', 150, 150);
    touch('pointermove', 150 + dx / 2, 150 + dy / 2);
    touch('pointerup', 150 + dx, 150 + dy);
  };
  swipe(80, 4);
  assert.equal(state(), 'bit_meter');
  swipe(-95, 4);
  assert.equal(state(), 'spectroscope');
  swipe(-90, 8);
  assert.equal(state(), 'spectrogram');
  swipe(27, 2);
  swipe(49, 80);
  assert.equal(state(), 'spectrogram');
  touch('pointerdown', 150, 150);
  touch('pointermove', 153, 172);
  touch('pointerup', 248, 180);
  assert.equal(state(), 'spectrogram');
  touch('pointerdown', 150, 150);
  touch('pointercancel', 145, 156);
  touch('pointerup', 60, 160);
  assert.equal(state(), 'spectrogram');
  touch('pointerdown', 150, 150);
  touch('pointerdown', 180, 180, { pointerId: 2, isPrimary: false });
  touch('pointerup', 40, 150);
  assert.equal(state(), 'spectrogram');

  meter.applyAllMetersMode(true);
  swipe(-90, 0);
  assert.equal(state(), 'spectrogram');
  assert.equal(meter.getDisplayedModes().length, 8);
});

test('Phasescope compares the original stereo channels even when Mono is on and frozen', () => {
  const meter = createMeter({ 'meters.player.mode': 'phasescope', 'meters.player.mono': 'on' });
  meter.applyMulticolor(false);
  const { leftAnalyser, rightAnalyser } = setSource(meter, [0.5, -0.5], [-0.5, 0.5]);
  const mixed = analyser([0, 0]);
  const source = meter.window.__pekosoftMetersSource;
  source.analyser = mixed;
  const mono = meter.element('meters-mono-button');
  assert.equal(mono.disabled, true);
  assert.equal(mono.getAttribute('aria-pressed'), 'false');
  meter.tick(100);
  assert.deepEqual([leftAnalyser.reads, rightAnalyser.reads, mixed.reads], [1, 1, 0]);
  assert.ok(meter.draws.some(({ text }) => text === '-1.00'));

  meter.applyFreeze(true);
  meter.draws.length = 0;
  meter.tick(150);
  assert.deepEqual([leftAnalyser.reads, rightAnalyser.reads, mixed.reads], [1, 1, 0]);
  assert.ok(meter.draws.some(({ text }) => text === '-1.00'));
  meter.applyFreeze(false);
  meter.applyMode('spectrogram');
  assert.equal(mono.disabled, false);
  assert.equal(mono.getAttribute('aria-pressed'), 'true');
  meter.applyAllMetersMode(true);
  assert.equal(mono.disabled, false);
  assert.ok(meter.getDisplayedModes().includes('phasescope'));
});

test('Phasescope draws mono as a centered line and reads the analyser only once', () => {
  const meter = createMeter({ 'meters.player.mode': 'phasescope' });
  meter.applyMulticolor(false);
  const { leftAnalyser } = setSource(meter, [0.5, -0.5]);
  // Some tools expose mono only through the main analyser.
  meter.window.__pekosoftMetersSource.analyserLeft = null;
  meter.strokes.length = 0;
  meter.tick(100);
  assert.equal(leftAnalyser.reads, 1);
  assert.ok(meter.draws.some(({ text }) => text === '+1.00'));
  assert.ok(meter.strokes.some((path) => path.length === 2
    && path[0][1] === 300 && path[1][1] === 300 && path[0][2] !== path[1][2]));
  assert.match(meter.getCrosshairReadout(300, 200, 600, 512, meter.getSourceConfig(false)), /Correlation: 1.00/);
  meter.applyFreeze(true);
  meter.tick(150);
  assert.equal(leftAnalyser.reads, 1);
  meter.applyFreeze(false);
  setSource(meter, [0, 0]);
  meter.draws.length = 0;
  meter.tick(200);
  assert.ok(meter.draws.some(({ text }) => text === '-'));
  assert.match(meter.getCrosshairReadout(300, 200, 600, 512, meter.getSourceConfig(false)), /Correlation: -/);
});

test('Phasescope does not substitute mono when stereo input has a missing analyser', () => {
  const meter = createMeter({ 'meters.player.mode': 'phasescope' });
  const { leftAnalyser } = setSource(meter, [0.5, -0.5], [-0.5, 0.5]);
  meter.window.__pekosoftMetersSource.analyserRight = null;
  meter.tick(100);
  assert.equal(leftAnalyser.reads, 0);
  assert.ok(meter.draws.some(({ text }) => text === 'Stereo unavailable'));
});

test('Crosshair blocks meter swipes in both directions without disabling Next', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectroscope', 'meters.player.crosshair': 'on' });
  const layout = meter.element('meters-all-layout');
  const mode = () => meter.storage.get('meters.player.mode');
  const drag = (dx) => {
    const start = {
      pointerType: 'touch', pointerId: 1, isPrimary: true, clientX: 150, clientY: 150,
      target: { closest: () => meter.meterPlotByMode[mode()] }
    };
    layout.fire('pointerdown', start);
    layout.fire('pointermove', { ...start, clientX: 150 + dx / 2 });
    layout.fire('pointerup', { ...start, clientX: 150 + dx });
  };
  drag(-100);
  drag(100);
  assert.equal(mode(), 'spectroscope');
  meter.element('meters-next-button').click();
  assert.equal(mode(), 'spectrogram');
  meter.element('meters-crosshair-button').click();
  drag(100);
  assert.equal(mode(), 'spectroscope');
  drag(-100);
  assert.equal(mode(), 'spectrogram');
});

test('Pre defaults to the post tap, preserves the held tap during Freeze, and resets per tool', () => {
  const meter = createMeter();
  const post = analyser([0, 0.25]);
  const pre = analyser([0, 1]);
  meter.window.__pekosoftMetersSource = {
    analyser: post,
    channelCount: 2,
    loudnessChannelCount: 2,
    pre: { analyser: pre, channelCount: 1 },
    isActive: () => true
  };
  const button = meter.element('meters-pre-button');
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(meter.getSourceConfig(false).analyser, post);
  assert.equal(meter.getSourceConfig(false).loudnessChannelCount, 2);

  meter.applyFreeze(true);
  button.click();
  assert.equal(button.getAttribute('aria-pressed'), 'true');
  assert.equal(meter.storage.get('meters.player.pre'), 'on');
  assert.equal(meter.getSourceConfig(false).analyser, post);
  meter.applyFreeze(false);
  assert.equal(meter.getSourceConfig(false).analyser, pre);
  assert.equal(meter.getSourceConfig(false).channelCount, 1);
  assert.equal(meter.getSourceConfig(false).loudnessChannelCount, undefined);
  assert.equal(meter.getSourceConfig(false).isActive(), true);

  meter.element('reset-button').click();
  assert.equal(button.getAttribute('aria-pressed'), 'false');
  assert.equal(meter.getSourceConfig(false).analyser, post);
  assert.equal(meter.storage.has('meters.player.pre'), false);
});

test('Switching Pre appends to Spectrogram history, including after Freeze', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectrogram' });
  const analyserAt = level => ({
    fftSize: 2048,
    frequencyBinCount: 1024,
    getFloatFrequencyData(target) { target.fill(level); }
  });
  const media = { currentSrc: 'track-a' };
  meter.window.__pekosoftMetersSource = {
    analyser: analyserAt(-50), pre: { analyser: analyserAt(-20) },
    sampleRate: 48000, mediaElement: media, isActive: () => true
  };
  meter.tick(100);
  const history = meter.spectrogramState.channels[0].levels;
  const first = history[0];
  meter.element('meters-pre-button').click();
  meter.tick(140);
  assert.equal(meter.spectrogramState.count, 2);
  assert.equal(meter.spectrogramState.channels[0].levels, history);
  assert.equal(history[0], first);
  assert.ok(history[192] > first);

  meter.applyFreeze(true);
  meter.element('meters-pre-button').click();
  meter.tick(180);
  assert.equal(meter.spectrogramState.count, 2);
  meter.applyFreeze(false);
  meter.tick(220);
  assert.equal(meter.spectrogramState.count, 3);
  assert.equal(history[384], first);

  media.currentSrc = 'track-b';
  meter.element('meters-pre-button').click();
  meter.tick(260);
  assert.equal(meter.spectrogramState.count, 1);
});

function byteTap(samples) {
  return {
    getByteTimeDomainData(target) {
      for (let i = 0; i < target.length; i++) target[i] = samples[i % samples.length];
    }
  };
}

test('Pre changes the Level signal without restarting its averages or peak history', () => {
  const meter = createMeter({ 'meters.player.mode': 'level', 'meters.player.multicolor': 'off' });
  meter.window.__pekosoftMetersSource = {
    analyser: byteTap([192]), pre: { analyser: byteTap([144]) },
    sampleRate: 48000, isActive: () => true
  };
  meter.tick(100);
  const before = meter.levelDisplayState.leftHistory;
  const firstEdge = before.edge, firstAverage = before.meanSquare;
  meter.element('meters-pre-button').click();
  meter.tick(140);
  const after = meter.levelDisplayState.leftHistory;
  assert.ok(after.edge > 0.4 && after.edge < firstEdge);
  assert.ok(after.meanSquare > 0.2 && after.meanSquare < firstAverage);
});

test('Pre appends Wavescope samples without clearing the scrolling history', () => {
  const meter = createMeter({ 'meters.player.mode': 'wavescope' });
  meter.window.__pekosoftMetersSource = {
    analyser: byteTap([96, 160]), pre: { analyser: byteTap([64, 192]) },
    sampleRate: 48000, isActive: () => true
  };
  meter.tick(100);
  const history = meter.wavescopeState.historyMaxL;
  assert.ok(history.some(value => value !== null));
  const first = history.at(-1);
  meter.element('meters-pre-button').click();
  meter.tick(134);
  assert.ok(meter.wavescopeState.historyMaxL.filter(value => value !== null).length > 1);
  assert.ok(meter.wavescopeState.historyMaxL.includes(first));
});

test('Spectroscope retains its peaks and switches the live signal when toggling Pre', () => {
  const meter = createMeter({ 'meters.player.mode': 'spectroscope' });
  const tap = value => ({
    fftSize: 2048, frequencyBinCount: 1024, reads: 0,
    getByteFrequencyData(target) { this.reads++; target.fill(value); }
  });
  const post = tap(220), pre = tap(40);
  meter.window.__pekosoftMetersSource = {
    analyser: post, pre: { analyser: pre },
    sampleRate: 48000, isActive: () => true
  };
  meter.tick(100);
  const peaks = meter.spectrumChannels[0].peaks;
  const initial = Math.max(...peaks);
  assert.ok(initial > 0);
  meter.element('meters-pre-button').click();
  meter.tick(140);
  assert.ok(Math.max(...peaks) > initial * 0.9);
  assert.equal(pre.reads, 1);
});
