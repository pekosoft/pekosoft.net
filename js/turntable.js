// Pekosoft Turntable
// pekosoft.net/js/turntable.js

// Element references
const turntable = document.querySelector('.turntable');

const togglePlayButton = document.getElementById('toggle-play-button');
const btnStop = document.getElementById('stop-button');
const btn8 = document.getElementById('8-button');
const btn16 = document.getElementById('16-button');
const btn22 = document.getElementById('22-button');
const btn33 = document.getElementById('33-button');
const btn45 = document.getElementById('45-button');
const btn78 = document.getElementById('78-button');
const reverseButton = document.getElementById('reverse-button');
const bendButton = document.getElementById('bend-button');
const torqueButton = document.getElementById('torque-button');
const hapticButton = document.getElementById('haptic-button');
const resetButton = document.getElementById('reset-button');
const jukeboxAdapter = document.getElementById('jukebox-adapter');
const jukeboxButton = document.getElementById('jukebox-button');
const centerHole = document.querySelector('.center-hole');
const labelSmall = document.querySelector('.label-small');
const labelLarge = document.querySelector('.label-large');
const labelArt = document.getElementById('turntable-label-art');
const labelFile = document.getElementById('turntable-label-file');
const labelImport = document.getElementById('turntable-label-import');
const labelClear = document.getElementById('turntable-label-clear');
const instrumentGuides = document.getElementById('instrument-guides');
const platterWrapper = turntable.closest('.turntable-wrapper');
const turntableStage = platterWrapper.closest('.turntable-stage');
const turntableBody = document.getElementById('turntable-body');
const turntableBodyButton = document.getElementById('instrument-turntable-button');

function setTurntableBody(enabled, persist = true) {
  turntableStage.classList.toggle('body-on', enabled);
  turntableBody.toggleAttribute('hidden', !enabled);
  turntableBodyButton.classList.toggle('button-on', enabled);
  turntableBodyButton.setAttribute('aria-pressed', String(enabled));
  drawDiameterGuides();
  if (persist) {
    try { localStorage.setItem('turntable.instrument_body', String(enabled)); } catch (_) { /* Keep the current view usable. */ }
  }
}

turntableBodyButton.addEventListener('click', () => {
  setTurntableBody(turntableBodyButton.getAttribute('aria-pressed') !== 'true');
});

const instrumentDisplay = [
  ['guides', () => false, 'pekosoft:guides-global-change'],
  ['rulers', () => localStorage.getItem('global.rulers') === 'true', 'pekosoft:rulers-global-change'],
  ['bright', window.PekoBrightGuides.getGlobal, 'pekosoft:bright-guides-global-change']
].map(([name, fallback, event]) => ({
  name, fallback, event,
  key: `turntable.instrument_${name}`,
  button: document.getElementById(`instrument-${name}-button`)
}));

function drawDiameterGuides() {
  if (instrumentGuides.hasAttribute('hidden')) return;
  const bounds = instrumentGuides.getBoundingClientRect();
  const platter = platterWrapper.getBoundingClientRect();
  if (!bounds.width || !bounds.height || !platter.width) return;

  const rulers = instrumentGuides.classList.contains('show-rulers');
  const bright = instrumentGuides.classList.contains('bright-guides');
  const style = getComputedStyle(instrumentGuides);
  const color = style.color;
  const left = rulers ? parseFloat(style.getPropertyValue('--diameter-ruler-left')) : 0;
  const top = rulers ? parseFloat(style.getPropertyValue('--diameter-ruler-top')) : 0;
  const width = bounds.width - left;
  const height = bounds.height - top;
  if (width <= 0 || height <= 0) return;

  const centerX = platter.left - bounds.left + platter.width / 2 - left;
  const centerY = platter.top - bounds.top + platter.height / 2 - top;
  const svg = window.PekoSvgUtils;
  const timeline = window.PekoSvgTimeline;
  const horizontal = [{ position: centerX }];
  const vertical = [{ position: centerY }];
  const labelChoices = [];
  const verticalChoices = [];
  for (const inches of [7, 10, 12]) {
    const radius = platter.width * inches / 24;
    const labelOnLeft = inches === 10 && platter.width < 460;
    const label = String(Number((inches * 2.54).toFixed(2)));
    const leftTick = { position: centerX - radius };
    const rightTick = { position: centerX + radius };
    horizontal.push(leftTick, rightTick);
    const leftLabel = { tick: leftTick, label, labelPosition: 'after' };
    const rightLabel = { tick: rightTick, label, labelPosition: 'before' };
    labelChoices.push([
      ...(labelOnLeft ? [leftLabel, rightLabel] : [rightLabel, leftLabel]),
      { ...leftLabel, labelPosition: 'before' }, { ...rightLabel, labelPosition: 'after' }
    ]);
    const topTick = { position: centerY - radius }, bottomTick = { position: centerY + radius };
    vertical.push(topTick, bottomTick);
    verticalChoices.push([bottomTick, topTick].flatMap(tick =>
      [-5, 15].map(labelOffset => ({ tick, labelOffset, label: `${inches}″` }))));
  }

  const sizes = getComputedStyle(platterWrapper);
  // These percentages also size the visible labels and both spindle holes.
  const innerDiameters = [
    ['hole-standard', true], ['hole-large', false],
    ['label-small', true], ['label-large', false]
  ];
  const labelSpan = ({ position, label, labelPosition }) => {
    // Use the same measurement and snapped anchor as the shared ruler.
    position = Math.max(0.5, Math.min(width - 0.5, Math.round(position) + 0.5));
    const span = timeline.measureRulerText(label);
    return labelPosition === 'before'
      ? [position - 3 - span, position - 3]
      : [position + 3, position + 3 + span];
  };
  for (const [name, preferLeft] of innerDiameters) {
    const percentage = parseFloat(sizes.getPropertyValue(`--turntable-${name}`));
    if (!Number.isFinite(percentage) || percentage <= 0) continue;
    const radius = platter.width * percentage / 200;
    const inches = 12 * percentage / 100;
    const cm = String(Number((inches * 2.54).toFixed(1)));
    const leftTick = { position: centerX - radius };
    const rightTick = { position: centerX + radius };
    const sides = preferLeft ? [leftTick, rightTick] : [rightTick, leftTick];
    labelChoices.push([
      [sides[0], 'before'], [sides[1], 'before'], [sides[0], 'after'], [sides[1], 'after']
    ].map(([tick, labelPosition]) => ({ tick, label: cm, labelPosition })));
    horizontal.push(leftTick, rightTick);

    const topTick = { position: centerY - radius };
    const bottomTick = { position: centerY + radius };
    const ends = preferLeft ? [topTick, bottomTick] : [bottomTick, topTick];
    verticalChoices.push(ends.flatMap(tick =>
      [-5, 15].map(labelOffset => ({ tick, labelOffset, label: `${Number(inches.toFixed(2))}″` }))));
    vertical.push(topTick, bottomTick);
  }

  // Try the gaps on both ends of every diameter, retaining all tick lines.
  const overlaps = (span, other, gap) => span[1] + gap > other[0] && span[0] < other[1] + gap;
  function fitChoices(choices, ticks, limit, spanFor, snap, gap) {
    const lines = ticks.map(tick => snap(tick.position));
    let best = [];
    function placeLabels(index, placed, occupied) {
      if (placed.length + choices.length - index <= best.length) return;
      if (index === choices.length) {
        if (placed.length > best.length) best = placed;
        return;
      }
      for (const choice of choices[index]) {
        const span = spanFor(choice);
        if (timeline.rulerSpanFits(...span, 0, limit, lines) &&
            !occupied.some(other => overlaps(span, other, gap))) {
          placeLabels(index + 1, [...placed, choice], [...occupied, span]);
        }
      }
      placeLabels(index + 1, placed, occupied);
    }
    placeLabels(0, [], []);
    best.forEach(({ tick, ...label }) => Object.assign(tick, label));
  }
  if (rulers) {
    const snapX = position => Math.max(0.5, Math.min(width - 0.5, Math.round(position) + 0.5));
    const snapY = position => Math.max(0.5, Math.min(height + 0.5, Math.floor(position) + 0.5));
    fitChoices(labelChoices, horizontal, width,
      choice => labelSpan({ ...choice, position: choice.tick.position }), snapX, 4);
    fitChoices(verticalChoices, vertical, height, ({ tick, labelOffset }) => {
      const baseline = Math.max(12, Math.min(height - 4, snapY(tick.position) + labelOffset));
      return [baseline - 11, baseline + 3];
    }, snapY, 3);
  }

  instrumentGuides.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
  instrumentGuides.replaceChildren();
  if (instrumentGuides.classList.contains('show-guides')) {
    const guides = svg.createElement('g');
    guides.setAttribute('transform', `translate(${left} ${top})`);
    timeline.drawTickExtensions(guides, { width, height, horizontal, vertical, color });
    instrumentGuides.appendChild(guides);
  }
  if (bright) {
    // The ruler SVGs already draw their own portion of the outer frame.
    const right = bounds.width - 0.5;
    const bottom = bounds.height - 0.5;
    const edges = [[right, top, right, bounds.height], [left, bottom, bounds.width, bottom]];
    if (!rulers) {
      edges.push([0, 0.5, bounds.width, 0.5], [0.5, 0, 0.5, bounds.height]);
    }
    const frame = svg.createElement('g');
    frame.setAttribute('class', 'diameter-guide-frame');
    for (const [x1, y1, x2, y2] of edges) {
      frame.appendChild(svg.createLine({
        x1, y1, x2, y2, color, snap: false, width: timeline.getGuideStrokeWidth()
      }));
    }
    instrumentGuides.appendChild(frame);
  }
  if (!rulers) return;

  const makeRuler = (x, y, width, height) => {
    const ruler = svg.createElement('svg');
    svg.setAttributes(ruler, { x, y, width, height, viewBox: `0 0 ${width} ${height}` });
    instrumentGuides.appendChild(ruler);
    return ruler;
  };
  timeline.drawRulerCorner(makeRuler(0, 0, left, top), {
    width: left, height: top, color, bright, sideBorders: true, title: 'cm'
  });
  timeline.drawHorizontalRuler(makeRuler(left, 0, width, top), {
    width, height: top, ticks: horizontal, color, bright, sideBorders: true, leftBorder: false
  });
  timeline.drawVerticalRuler(makeRuler(0, top, left, height), {
    width: left, height, ticks: vertical, color, bright, sideBorders: true
  });
}

function updateInstrumentGuides() {
  for (const { name, key, fallback, button } of instrumentDisplay) {
    const enabled = window.PekoGuides.getModuleState(key, fallback());
    button.classList.toggle('button-on', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    if (name === 'guides') instrumentGuides.classList.toggle('show-guides', enabled);
    if (name === 'rulers') instrumentGuides.classList.toggle('show-rulers', enabled);
    if (name === 'bright') instrumentGuides.classList.toggle('bright-guides', enabled);
  }
  instrumentGuides.toggleAttribute('hidden',
    !instrumentGuides.classList.contains('show-guides') && !instrumentGuides.classList.contains('show-rulers'));
  drawDiameterGuides();
}

for (const { key, button, event } of instrumentDisplay) {
  button.addEventListener('click', () => {
    localStorage.setItem(key, String(button.getAttribute('aria-pressed') !== 'true'));
    updateInstrumentGuides();
  });
  window.addEventListener(event, updateInstrumentGuides);
}
setTurntableBody(localStorage.getItem('turntable.instrument_body') === 'true', false);
updateInstrumentGuides();
if (typeof ResizeObserver === 'function') {
  const guideResize = new ResizeObserver(drawDiameterGuides);
  guideResize.observe(instrumentGuides);
  guideResize.observe(platterWrapper);
}
const MAX_RECORD_ART_SIZE = 2048;
let labelArtSelection = 0;

function drawRecordArtwork(canvas, image) {
  const sourceSize = Math.min(image.naturalWidth, image.naturalHeight);
  const ctx = canvas.getContext('2d');
  if (!sourceSize || !ctx) return false;

  const previewSize = Math.min(sourceSize, MAX_RECORD_ART_SIZE);
  canvas.width = canvas.height = previewSize;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    image, (image.naturalWidth - sourceSize) / 2, (image.naturalHeight - sourceSize) / 2,
    sourceSize, sourceSize, 0, 0, previewSize, previewSize
  );
  return true;
}

function clearLabelArt() {
  if (!labelArt) return;
  labelArtSelection++;
  labelArt.hidden = true;
  labelArt.width = labelArt.height = 1;
  labelClear.disabled = true;
}

labelImport?.addEventListener('click', () => labelFile.click());
labelClear?.addEventListener('click', clearLabelArt);
labelFile?.addEventListener('change', async () => {
  const file = labelFile.files[0];
  labelFile.value = '';
  if (!file || !/\.(png|jpe?g|webp|bmp)$/i.test(file.name)) return;

  const selection = ++labelArtSelection;
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (selection !== labelArtSelection || !drawRecordArtwork(labelArt, image)) return;
    labelArt.hidden = false;
    labelClear.disabled = false;
  } catch {
    // Keep the previous preview if the file could not be decoded.
  } finally {
    URL.revokeObjectURL(url);
  }
});
const btnGuides = document.getElementById("guides-button");
const rulersButton = document.getElementById('rulers-button');
const btnTimelineRPM = document.getElementById('toggle-timeline-rpm-button');
const btnTimelineSpeed = document.getElementById('toggle-timeline-speed-button');
const btnTimelinePlayhead = document.getElementById('toggle-playhead-button');
const btnTimelineFollow = document.getElementById('follow-button');
window.addEventListener('pekosoft:timeline-bright-change', () => redrawTimeline());
const increaseButton = document.getElementById('increase-button');
const decreaseButton = document.getElementById('decrease-button');
const volumeSlider = document.getElementById('volume-slider');
const volumeIncreaseButton = document.getElementById('volume-increase-button');
const volumeDecreaseButton = document.getElementById('volume-decrease-button');

const rpmSlider = document.getElementById('tempo-slider');

const sprField = document.getElementById('spr-field');
const rpmInput = document.getElementById('rpm-input');
const dpsField = document.getElementById('dps-field');
const actualSpeedField = document.getElementById('actual-speed');
const hzField = document.getElementById('hz-field');

const turntableTimelineSvg = document.getElementById("turntable-timeline-svg");
const turntableTimelineContainer = document.getElementById('timeline-container');
const turntableTimelineScroll = turntableTimelineSvg?.closest('.timeline-scroll');
const turntableSvgUtils = window.PekoSvgUtils;
const turntableSvgTimeline = window.PekoSvgTimeline;
const turntableTimelineRulers = turntableSvgTimeline?.createRulerLayout?.({
  container: turntableTimelineContainer,
  scrollElement: turntableTimelineScroll,
  cornerRuler: document.getElementById('turntable-timeline-ruler-corner'),
  verticalRuler: document.getElementById('turntable-timeline-vertical-ruler'),
  horizontalRuler: document.getElementById('turntable-timeline-horizontal-ruler'),
  button: rulersButton,
  storageKey: 'turntable.rulers',
  onVisibilityChange: () => redrawTimeline()
});
let disconnectTurntableTimelineResize = null;
let turntableTimelineFollow = null;
const turntableText = document.getElementById("turntable-text");
const copyButton = document.getElementById("copy-button");

// Audio
let audioContext = null;
let toneVoice = null;
let isTonePlaying = false;
let metersAnalyserNode = null;
let preMetersAnalyser = null;
let meterVolumeGain = null;
let masterMuteGainNode = null;
let toneMuteGainNode = null;
let toneInputNode = null;
let crackleInputNode = null;
let outputVolumeGain = null;
let metersLastActiveSec = 0;

const toggleSoundButton = document.getElementById('toggle-sound-button');
const toneTypeSelect = document.getElementById('tone-type');

function ensureMasterMuteGainNode() {
  if (!audioContext) return null;
  if (!masterMuteGainNode) {
    masterMuteGainNode = audioContext.createGain();
    masterMuteGainNode.gain.value = localStorage.getItem('global.sound') !== 'false' ? 1 : 0;
    masterMuteGainNode.connect(window.getOutputDestination?.(audioContext) ?? audioContext.destination);
  }
  return masterMuteGainNode;
}

function ensureAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    ensureMetersAnalyserNode();
  }
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {
      // Resume is best-effort; the next gesture can retry.
    });
  }
  return audioContext;
}

function ensureMetersAnalyserNode() {
  if (!audioContext) return null;
  if (!metersAnalyserNode) {
    metersAnalyserNode = audioContext.createAnalyser();
    preMetersAnalyser = audioContext.createAnalyser();
    preMetersAnalyser.fftSize = 2048;
    metersAnalyserNode.fftSize = 2048;
    meterVolumeGain = audioContext.createGain();
    meterVolumeGain.gain.value = getVolumeGain();
    toneMuteGainNode = audioContext.createGain();
    toneMuteGainNode.gain.value = isTonePlaying ? 1 : 0;
    toneInputNode = audioContext.createGain();
    crackleInputNode = audioContext.createGain();
    outputVolumeGain = audioContext.createGain();
    outputVolumeGain.gain.value = getVolumeGain();
    // Preserve the calibration/recording signal even when the tone speaker is off.
    toneInputNode.connect(preMetersAnalyser);
    toneInputNode.connect(toneMuteGainNode);
    toneMuteGainNode.connect(outputVolumeGain);
    crackleInputNode.connect(preMetersAnalyser);
    crackleInputNode.connect(outputVolumeGain);
    preMetersAnalyser.connect(meterVolumeGain);
    meterVolumeGain.connect(metersAnalyserNode);
    outputVolumeGain.connect(ensureMasterMuteGainNode());
  }
  return metersAnalyserNode;
}

function touchMetersActivity(whenSec) {
  const fallbackNow = audioContext ? audioContext.currentTime : 0;
  const value = Number.isFinite(whenSec) ? whenSec : fallbackNow;
  metersLastActiveSec = Math.max(metersLastActiveSec, value);
}

function updateMetersSourceBridge() {
  const analyser = ensureMetersAnalyserNode();
  if (!audioContext || !analyser) {
    window.__pekosoftMetersSource = null;
    return;
  }

  window.__pekosoftMetersSource = {
    analyser,
    pre: { analyser: preMetersAnalyser, channelCount: 1 },
    channelCount: 1,
    sampleRate: audioContext.sampleRate,
    isActive: () => isPlaying || !!toneVoice || ((audioContext.currentTime - metersLastActiveSec) < 0.20),
    isStopped: () => !isPlaying && !toneVoice
  };
}

// Default values
let toneType = 'sine';
let referenceFrequency = 440;
let soundVolume = 20;

function getA4Hz() {
  const savedA4 = parseFloat(localStorage.getItem('global.a4_hz'));
  return Number.isFinite(savedA4) && savedA4 > 0 ? savedA4 : 440;
}

function normalizeToneType(value) {
  const allowed = ['sine', 'square', 'sawtooth', 'triangle', 'piano'];
  return allowed.includes(value) ? value : 'sine';
}

function setToneType(value) {
  toneType = normalizeToneType(value);
  if (toneTypeSelect) {
    toneTypeSelect.value = toneType;
    window.syncControlMenuKnob?.(toneTypeSelect);
  }
  if (toneVoice) {
    stopTone();
  }
}

function setTimelineGuides(enabled, persist = true) {
  showGuides = !!enabled;
  btnGuides?.classList.toggle('button-on', showGuides);
  btnGuides?.setAttribute('aria-pressed', showGuides ? 'true' : 'false');
  if (persist) {
    try { localStorage.setItem('turntable.show_guides', String(showGuides)); } catch (_) { /* Keep the current view usable. */ }
  }
}

function applySoundButtonUI() {
  toggleSoundButton.classList.toggle('button-on', isTonePlaying);
  toggleSoundButton.setAttribute('aria-pressed', isTonePlaying ? 'true' : 'false');
}

function rpmToReferenceHz(rpm) {
  return Math.abs(rpm) * (getA4Hz() / 33.333);
}

// Defaults
let targetSpeed = 33.333;
let bendOn = false;
let showGuides = localStorage.getItem('global.guides') !== 'false';
let showTimelineRPM = localStorage.getItem('turntable.timeline_rpm') !== 'false';
let showTimelineSpeed = localStorage.getItem('turntable.timeline_speed') !== 'false';
let showTimelinePlayhead = localStorage.getItem('turntable.timeline_playhead') !== 'false';
let followTimeline = localStorage.getItem('turntable.timeline_follow') === null
  ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : localStorage.getItem('turntable.timeline_follow') === 'true';
let speedHistory = [];
let lastLogTime = 0;
let timelineStorageAvailable = true;
let lastTimelineSampleTime = -Infinity;
const TURNTABLE_GRAPH_OFFSET = 0;
const TURNTABLE_TIMELINE_WIDTH = 4096;
const TURNTABLE_TIMELINE_MIN_HEIGHT = 256;

const state = {
  rpm: targetSpeed,
  spr: 60 / targetSpeed,
  dps: 200,
};

// State
let isPlaying = false;
let isAnimating = false;
let animationFrameId = null;
let isScratching = false;
let isDragging = false;
let wasPlaying = false;
let currentSpeed = 0;
let currentSpeedButton = btn33;
const speedButtons = [btn8, btn16, btn22, btn33, btn45, btn78];
let rotationAngle = 0;
let lastFrameTime = 0;
let direction = 1;
let torqueMode = true;
let hapticMode = false;
let scratchLastAngle = 0;
let scratchLastMoveTime = 0;
let scratchIdleMuteTimer = null;
let scratchPointerId = null;
let recordSize = 12;
let labelMode = 'off';
let holeMode = 'standard';
let jukeboxAdapterEnabled = false;
const TORQUE_ACCELERATION_RPM_PER_SEC = 60;

function getMotorTargetSpeed() {
  return isPlaying ? direction * targetSpeed : 0;
}

function moveTowards(value, target, maxDelta) {
  if (value < target) return Math.min(value + maxDelta, target);
  return Math.max(value - maxDelta, target);
}

// Let the compositor handle steady rotation. During a Torque ramp, update
// the angle directly instead of asking the compositor to retime every frame.
const PLATTER_PERIOD = 60000;
let platterSpin = null;
let platterRPM = 0;

function setPlatterAngle(angle) {
  rotationAngle = angle;
  turntable.style.transform = `rotate(${angle}deg)`;
}

function freezePlatter() {
  if (!platterSpin) return;
  const time = platterSpin.currentTime;
  if (typeof time === 'number') {
    setPlatterAngle((time * rpmToDegreesPerMs(platterRPM)) % 360);
  }
  platterSpin.cancel();
  platterSpin = null;
  platterRPM = 0;
}

function renderPlatter(rpm, deltaTime, atTargetSpeed) {
  const steady = atTargetSpeed && Math.abs(rpm) >= 0.01 && typeof turntable.animate === 'function';
  if (steady && platterSpin && platterRPM === rpm) return;

  if (platterSpin) {
    // Its time already includes the elapsed frame; don't count it twice.
    freezePlatter();
  } else if (rpm) {
    setPlatterAngle((rotationAngle + rpmToDegreesPerMs(rpm) * deltaTime) % 360);
  }
  if (!steady) return;

  const direction = Math.sign(rpm);
  const duration = PLATTER_PERIOD / Math.abs(rpm);
  const phase = ((rotationAngle * direction % 360) + 360) % 360;
  platterSpin = turntable.animate(
    [{ transform: 'rotate(0deg)' }, { transform: `rotate(${direction * 360}deg)` }],
    { duration, iterations: Infinity }
  );
  platterSpin.currentTime = phase * duration / 360;
  platterRPM = rpm;
}

function startAnimation() {
  if (isAnimating) return;
  isAnimating = true;
  lastFrameTime = 0;
  animationFrameId = requestAnimationFrame(animateTurntable);
}

function stopAnimation() {
  if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
  animationFrameId = null;
  isAnimating = false;
}

function setupTurntableToolMenuPanel() {
  const menuControls = document.getElementById('turntable-tool-menu-controls');
  const iconPanel = document.getElementById('tool-icon-panel');
  if (!menuControls || !iconPanel) return;

  iconPanel.appendChild(menuControls);
  menuControls.hidden = false;
}

const sizeMenus = {
  record: document.getElementById('turntable-record-value'),
  label: document.getElementById('turntable-label-value'),
  hole: document.getElementById('turntable-hole-value')
};

function syncSizeMenu(name, value) {
  const menu = sizeMenus[name];
  menu.value = String(value);
  window.syncControlMenuKnob?.(menu);
}

function setupSizeMenus() {
  const apply = {
    record: value => applyRecordSize(Number(value)),
    label: applyLabelMode,
    hole: value => applyHoleMode(value, jukeboxAdapterEnabled)
  };
  for (const [name, menu] of Object.entries(sizeMenus)) {
    menu.addEventListener('change', () => {
      apply[name](menu.value);
      saveSettings();
    });
  }
}

function applyRecordSize(size) {
  recordSize = [0, 7, 10, 12].includes(size) ? size : 12;
  platterWrapper.dataset.recordSize = String(recordSize);
  syncSizeMenu('record', recordSize);
  globalThis.turntableCrackle?.setRecordSize(recordSize);
}

function applyLabelMode(mode) {
  labelMode = mode === 'small' || mode === 'large' ? mode : 'off';
  labelSmall.classList.toggle('hidden', labelMode !== 'small');
  labelLarge.classList.toggle('hidden', labelMode !== 'large');
  syncSizeMenu('label', labelMode);
}

function restoreLabelMode(savedMode, legacySmall, legacyLarge) {
  if (['off', 'small', 'large'].includes(savedMode)) return savedMode;
  if (legacyLarge === 'true') return 'large';
  if (legacySmall === 'true') return 'small';
  return 'off';
}

function restoreRecordSize(savedSize, legacy7, legacy10) {
  const size = Number(savedSize);
  if (savedSize !== null && savedSize !== '' && [0, 7, 10, 12].includes(size)) return size;
  if (legacy7 === 'true') return 7;
  if (legacy10 === 'true') return 10;
  return 12;
}

function applyHoleMode(mode, adapterEnabled = false) {
  holeMode = mode === 'large' || mode === 'off' ? mode : 'standard';
  jukeboxAdapterEnabled = holeMode === 'large' && adapterEnabled;

  centerHole.classList.toggle('hidden', holeMode === 'off');
  centerHole.classList.toggle('large-hole', holeMode === 'large');
  jukeboxAdapter.toggleAttribute('hidden', !jukeboxAdapterEnabled);

  jukeboxButton.classList.toggle('button-on', jukeboxAdapterEnabled);
  jukeboxButton.setAttribute('aria-pressed', String(jukeboxAdapterEnabled));
  syncSizeMenu('hole', holeMode);
}

function restoreHoleMode(savedMode, legacyLarge) {
  if (savedMode === 'jukebox') return 'large';
  if (['off', 'standard', 'large'].includes(savedMode)) return savedMode;
  return legacyLarge ? 'large' : 'standard';
}

// Limits
const minRPM = 1;
const maxRPM = 100;
const minSPR = 0.6;
const maxSPR = 60;
const TURNTABLE_TIMELINE_SAMPLE_INTERVAL_MS = 100;
const TURNTABLE_TIMELINE_SAMPLE_SPACING = 8;
const TURNTABLE_TIMELINE_MAX_SAMPLES = Math.floor(
  (TURNTABLE_TIMELINE_WIDTH - TURNTABLE_GRAPH_OFFSET) / TURNTABLE_TIMELINE_SAMPLE_SPACING
) + 1;

// UI Init
rpmInput.setAttribute('min', minRPM);
rpmInput.setAttribute('max', maxRPM);
sprField.setAttribute('min', minSPR);
sprField.setAttribute('max', maxSPR);
dpsField.setAttribute('min', minRPM * 6);
dpsField.setAttribute('max', maxRPM * 6);

updateAllFields();
updateActualSpeed(currentSpeed);
updateButtonHighlight();
torqueButton.classList.add('button-on');
if (volumeSlider) {
  volumeSlider.value = String(soundVolume);
  globalThis.syncLinkedRangeField?.(volumeSlider);
}

// Helpers
function updateAllFields() {
  rpmInput.value = state.rpm.toFixed(3);
  sprField.value = state.spr.toFixed(3);
  dpsField.value = state.dps.toFixed(3);
  rpmSlider.value = state.rpm;
}

function updateVolume(value) {
  soundVolume = Math.min(Math.max(parseInt(value, 10) || 0, 0), 100);
  if (volumeSlider) {
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
  }
  if (meterVolumeGain && audioContext) {
    const now = audioContext.currentTime;
    meterVolumeGain.gain.cancelScheduledValues(now);
    meterVolumeGain.gain.setTargetAtTime(getVolumeGain(), now, 0.015);
    if (outputVolumeGain) {
      outputVolumeGain.gain.cancelScheduledValues(now);
      outputVolumeGain.gain.setTargetAtTime(getVolumeGain(), now, 0.015);
    }
  }
  // masterMuteGainNode is mute-only (0 or 1), not used for volume.
  saveSettings();
}

function getVolumeGain() {
  return soundVolume / 100;
}

function updateStateFromRPM(rpm) {
  state.rpm = rpm;
  state.spr = 60 / rpm;
  state.dps =
    Math.abs(rpm - 16.667) < 0.01 ? 100 :
      Math.abs(rpm - 33.333) < 0.01 ? 200 :
        rpm * 6;
  updateAllFields();
}

function updateActualSpeed(speed) {
  const displayedSpeed = Math.abs(speed).toFixed(3);
  const displayedHz = rpmToReferenceHz(speed).toFixed(3);
  if (actualSpeedField.value !== displayedSpeed) actualSpeedField.value = displayedSpeed;
  if (hzField.value !== displayedHz) hzField.value = displayedHz;
}

function rpmToDegreesPerMs(rpm) {
  return (rpm * 360) / 60000;
}

function scheduleScratchIdleMute() {
  if (scratchIdleMuteTimer) {
    clearTimeout(scratchIdleMuteTimer);
    scratchIdleMuteTimer = null;
  }

  scratchIdleMuteTimer = setTimeout(() => {
    if (!isDragging || !toneVoice || !audioContext || !toneVoice.gainNode || !toneVoice.gainNode.gain) return;
    const now = audioContext.currentTime;
    toneVoice.gainNode.gain.cancelScheduledValues(now);
    toneVoice.gainNode.gain.setTargetAtTime(0, now, 0.005);
    currentSpeed = 0;
    updateActualSpeed(0);
  }, 120);
}

function getAngleFromCenter(x, y) {
  const rect = turntable.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return Math.atan2(y - cy, x - cx) * (180 / Math.PI);
}

function isPointInsidePlatter(x, y) {
  const rect = turntable.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const radius = Math.min(turntable.clientWidth, turntable.clientHeight) / 2;
  const dx = x - cx;
  const dy = y - cy;
  return (dx * dx + dy * dy) <= (radius * radius);
}

function updateButtonHighlight() {
  speedButtons.forEach(btn =>
    btn.classList.toggle('button-on', btn === currentSpeedButton)
  );
}

function clearButtonHighlight() {
  currentSpeedButton = null;
  speedButtons.forEach(btn =>
    btn.classList.remove('button-on')
  );
}

function getGlobalRPM() {
  const rpm = parseFloat(localStorage.getItem('global.default_rpm'));
  return Number.isFinite(rpm) && rpm >= minRPM && rpm <= maxRPM ? rpm : null;
}

function getSpeedButtonForRPM(rpm) {
  if (!Number.isFinite(rpm)) return null;
  return speedButtons.find(btn => Math.abs(parseFloat(btn.dataset.rpm) - rpm) < 0.01) || null;
}

function getTimelineRPM() {
  return targetSpeed;
}

function getTimelinePlayheadRatio() {
  if (speedHistory.length === 0) return 0;
  return getTimelineSampleX(speedHistory.length - 1) / TURNTABLE_TIMELINE_WIDTH;
}

function getTimelineSampleX(index) {
  return TURNTABLE_GRAPH_OFFSET + (index * TURNTABLE_TIMELINE_SAMPLE_SPACING);
}

function recordTimelineSample(timestamp) {
  if (timestamp - lastTimelineSampleTime < TURNTABLE_TIMELINE_SAMPLE_INTERVAL_MS) return;
  lastTimelineSampleTime = timestamp;

  if (speedHistory.length >= TURNTABLE_TIMELINE_MAX_SAMPLES) {
    speedHistory = [];
    turntableTimelineFollow?.reset();
  }

  speedHistory.push({
    rpm: getTimelineRPM(),
    speed: Math.abs(currentSpeed)
  });
  if (speedHistory.length > TURNTABLE_TIMELINE_MAX_SAMPLES) {
    speedHistory.shift();
  }

  redrawTimeline();
  turntableTimelineFollow?.followRatio(getTimelinePlayheadRatio());
}

function logRPM() {
  const now = Date.now();
  if (now - lastLogTime < 1000) return;
  lastLogTime = now;

  const timeString = new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });

  const rpm = getTimelineRPM();
  const logLine = `[${timeString}] RPM: ${rpm.toFixed(3)} | Speed: ${Math.abs(currentSpeed).toFixed(3)} RPM | SPR: ${state.spr.toFixed(3)} | DPS: ${state.dps.toFixed(3)}\n`;
  turntableText.value += logLine;
  turntableText.scrollTop = turntableText.scrollHeight;

  if (!timelineStorageAvailable) return;
  try {
    // Keep the full current session in Panel, but only persist a recent tail.
    const text = turntableText.value;
    const limit = 256 * 1024;
    const tailStart = Math.max(0, text.length - limit);
    const nextLine = tailStart ? text.indexOf('\n', tailStart) : -1;
    localStorage.setItem("turntable.panel", text.slice(nextLine < text.length - 1 && nextLine >= 0 ? nextLine + 1 : tailStart));
    localStorage.setItem("turntable.speed_history", JSON.stringify(speedHistory));
  } catch {
    // Storage quotas or disabled persistence must never interrupt the motor.
    timelineStorageAvailable = false;
  }
}

function getTurntableTimelineHeight() {
  if (!turntableTimelineSvg) return TURNTABLE_TIMELINE_MIN_HEIGHT;
  return turntableSvgTimeline?.resolveHeight?.({
    svg: turntableTimelineSvg,
    minHeight: TURNTABLE_TIMELINE_MIN_HEIGHT
  }) || TURNTABLE_TIMELINE_MIN_HEIGHT;
}

function redrawTimeline() {
  if (!turntableTimelineSvg || !turntableSvgUtils) return;
  const timelineHeight = getTurntableTimelineHeight();
  turntableSvgTimeline?.setViewBox?.({
    svg: turntableTimelineSvg,
    width: TURNTABLE_TIMELINE_WIDTH,
    height: timelineHeight
  });
  const guideColor = window.PekoBrightGuides?.getTimelineGuideColor(getCssVariable('--grey1')) || getCssVariable('--grey1');
  const horizontal = getTurntableTimelineHorizontalTicks();
  const vertical = getTurntableTimelineVerticalTicks(timelineHeight);
  turntableTimelineRulers?.render({
    width: TURNTABLE_TIMELINE_WIDTH,
    height: timelineHeight,
    color: guideColor,
    bright: showGuides && Boolean(window.PekoBrightGuides?.getTimelineBright?.()),
    drawVertical: (svg, dimensions) => {
      turntableSvgTimeline.drawVerticalRuler(svg, {
        ...dimensions,
        title: 'RPM',
        ticks: vertical,
        color: guideColor
      });
    },
    drawHorizontal: (svg, dimensions) => {
      turntableSvgTimeline.drawHorizontalRuler(svg, {
        ...dimensions,
        ticks: horizontal,
        color: guideColor
      });
    }
  });
  turntableTimelineSvg.innerHTML = '';

  drawReferenceLines(timelineHeight);
  if (showGuides && turntableTimelineRulers?.getVisible()) {
    turntableSvgTimeline.drawTickExtensions(turntableTimelineSvg, {
      width: TURNTABLE_TIMELINE_WIDTH, height: timelineHeight, horizontal, vertical, color: guideColor
    });
  }

  if (speedHistory.length > 1) {
    const { createPath, snapCoordinate } = turntableSvgUtils;
    const rpmPoints = [];
    const speedPoints = [];
    speedHistory.forEach((sample, index) => {
      const x = snapCoordinate(getTimelineSampleX(index));
      if (showTimelineRPM) {
        const y = snapCoordinate(getTimelineY(sample.rpm, timelineHeight));
        rpmPoints.push(index === 0 ? `M${x} ${y}` : `H${x}V${y}`);
      }
      if (showTimelineSpeed) {
        speedPoints.push(`${index === 0 ? 'M' : 'L'}${x} ${snapCoordinate(getTimelineY(sample.speed, timelineHeight))}`);
      }
    });
    const addTrace = (points, className, color) => {
      if (!points.length) return;
      const path = createPath({ d: points.join(' '), color });
      path.setAttribute('class', className);
      turntableTimelineSvg.appendChild(path);
    };
    addTrace(speedPoints, 'turntable-timeline-speed', getCssVariable('--color2'));
    addTrace(rpmPoints, 'turntable-timeline-rpm', getCssVariable('--color1'));
  }

  if (showTimelinePlayhead && speedHistory.length > 0) {
    const playheadX = getTimelineSampleX(speedHistory.length - 1);
    turntableTimelineSvg.appendChild(turntableSvgUtils.createLine({
      x1: playheadX,
      y1: 0,
      x2: playheadX,
      y2: timelineHeight,
      color: getCssVariable('--white'),
      snap: false
    }));
  }
}

function getTimelineY(speed, timelineHeight) {
  const boundedSpeed = Math.max(0, Math.min(maxRPM, Number(speed) || 0));
  return timelineHeight - ((boundedSpeed / maxRPM) * timelineHeight);
}

function drawReferenceLines(timelineHeight) {
  if (!showGuides) return;
  if (!turntableTimelineSvg || !turntableSvgUtils) return;

  const guideColor = window.PekoBrightGuides?.getTimelineGuideColor(getCssVariable('--grey1')) || getCssVariable('--grey1');
  const refSpeeds = [0, 8, 16.667, 22.5, 33, 45, 78];
  const guidesLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  guidesLayer.setAttribute('class', 'turntable-timeline-guides');
  turntableTimelineSvg.appendChild(guidesLayer);

  if (turntableTimelineRulers?.getVisible()) return;
  refSpeeds.forEach(rpm => {
    const y = Math.floor(getTimelineY(rpm, timelineHeight)) + 0.5;
    guidesLayer.appendChild(turntableSvgUtils.createLine({
      x1: 0,
      y1: y,
      x2: TURNTABLE_TIMELINE_WIDTH,
      y2: y,
      color: guideColor,
      snap: false
    }));
  });
}

function getTurntableTimelineVerticalTicks(timelineHeight) {
  return [0, 8, 16.667, 22.5, 33, 45, 78].map((rpm) => ({
    position: getTimelineY(rpm, timelineHeight),
    label: getTurntableRulerLabel(rpm)
  }));
}

function getTurntableRulerLabel(rpm) {
  if (Math.abs(rpm - 16.667) < 0.01) return '16';
  if (rpm === 22.5) return '22';
  return String(rpm);
}

function getTurntableTimelineHorizontalTicks() {
  const secondsPerTick = 10;
  const pixelsPerSecond = (1000 / TURNTABLE_TIMELINE_SAMPLE_INTERVAL_MS) * TURNTABLE_TIMELINE_SAMPLE_SPACING;
  const ticks = [];
  for (let seconds = 0; seconds * pixelsPerSecond <= TURNTABLE_TIMELINE_WIDTH; seconds += secondsPerTick) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    ticks.push({
      position: seconds * pixelsPerSecond,
      label: `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
    });
  }
  return ticks;
}

function getCssVariable(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// Animation loop
function animateTurntable(timestamp) {
  animationFrameId = null;
  if (!isAnimating) return;
  if (!lastFrameTime) lastFrameTime = timestamp;
  const deltaTime = timestamp - lastFrameTime;
  lastFrameTime = timestamp;
  const motorTargetSpeed = getMotorTargetSpeed();

  if (isScratching) {
    if (toneVoice && audioContext && toneVoice.gainNode && toneVoice.gainNode.gain) {
      const idleMs = performance.now() - scratchLastMoveTime;
      const scratchAudible = idleMs <= 50;
      const now = audioContext.currentTime;
      toneVoice.gainNode.gain.cancelScheduledValues(now);
      toneVoice.gainNode.gain.setTargetAtTime(scratchAudible ? 1 : 0, now, 0.01);
    }
  } else if (torqueMode) {
    currentSpeed = moveTowards(
      currentSpeed,
      motorTargetSpeed,
      TORQUE_ACCELERATION_RPM_PER_SEC * (deltaTime / 1000)
    );
  } else {
    currentSpeed = motorTargetSpeed;
  }

  if (!isScratching && Math.abs(motorTargetSpeed) < 0.01 && Math.abs(currentSpeed) < 0.01) {
    currentSpeed = 0;
    updateActualSpeed(0);

    if (toneVoice) {
      stopTone();
    }

    freezePlatter();
    window.turntableCrackle?.stop();
    isAnimating = false;
    return;
  }

  updateActualSpeed(currentSpeed);

  if (toneVoice && !isScratching) {
    referenceFrequency = rpmToReferenceHz(currentSpeed);
    if (typeof window.updateSustainedToneFrequency === 'function') {
      window.updateSustainedToneFrequency(toneVoice, {
        frequency: referenceFrequency,
        audioContext,
        glideSec: 0.015
      });
    } else {
      toneVoice.oscillator.frequency.setValueAtTime(referenceFrequency, audioContext.currentTime);
    }
  }

  if (!isScratching && currentSpeed === 0 && toneVoice) {
    stopTone();
  } else if (Math.abs(currentSpeed) > 0.01 && !toneVoice) {
    startTone();
  }

  if (!isScratching) renderPlatter(currentSpeed, deltaTime, currentSpeed === motorTargetSpeed);
  window.turntableCrackle?.tick();

  recordTimelineSample(timestamp);
  logRPM();
  animationFrameId = requestAnimationFrame(animateTurntable);
}

// Button logic
togglePlayButton.addEventListener('click', () => {
  isPlaying = !isPlaying;

  togglePlayButton.classList.toggle('button-on', isPlaying);
  if (isPlaying) ensureAudioContext();

  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }

  if (isPlaying || Math.abs(currentSpeed) > 0.01) {
    startAnimation();
  }

  updateMetersSourceBridge();
  saveSettings();
});

btnStop.addEventListener('click', () => {
  cancelScratch();
  isPlaying = false;
  stopAnimation();
  window.turntableCrackle?.stop();
  currentSpeed = 0;
  freezePlatter();
  setPlatterAngle(0);
  updateActualSpeed(0);
  togglePlayButton.classList.remove('button-on');
  if (toneVoice) {
    stopTone();
  }
  updateMetersSourceBridge();
  saveSettings();
});

function setSpeed(button, rpm) {
  currentSpeedButton = button;
  targetSpeed = rpm;
  updateStateFromRPM(rpm);
  updateButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
}

const tempoBend = window.createTempoBend({
  slider: rpmSlider,
  getValue: () => ({ rpm: targetSpeed, button: currentSpeedButton }),
  restoreValue: (value) => setSpeed(value.button, value.rpm)
});

bendButton.addEventListener('click', () => {
  bendOn = !bendOn;
  tempoBend.setEnabled(bendOn);
  bendButton.classList.toggle('button-on', bendOn);
  bendButton.setAttribute('aria-pressed', String(bendOn));
  saveSettings();
});

btn8.addEventListener('click', () => setSpeed(btn8, 8));
btn16.addEventListener('click', () => setSpeed(btn16, 16.667));
btn22.addEventListener('click', () => setSpeed(btn22, 22.5));
btn33.addEventListener('click', () => setSpeed(btn33, 33.333));
btn45.addEventListener('click', () => setSpeed(btn45, 45));
btn78.addEventListener('click', () => setSpeed(btn78, 78));

rpmInput.addEventListener('input', () => {
  const val = parseFloat(rpmInput.value);
  if (isNaN(val) || val < minRPM || val > maxRPM) return;
  targetSpeed = val;
  updateStateFromRPM(val);
  clearButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
});

sprField.addEventListener('input', () => {
  const val = parseFloat(sprField.value);
  if (isNaN(val)) return;
  const clamped = Math.min(maxSPR, Math.max(minSPR, val));
  const newRPM = 60 / clamped;
  targetSpeed = newRPM;
  updateStateFromRPM(newRPM);
  clearButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
});

dpsField.addEventListener('input', () => {
  const val = parseFloat(dpsField.value);
  const newRPM = val / 6;
  if (!Number.isFinite(newRPM) || newRPM < minRPM || newRPM > maxRPM) return;
  targetSpeed = newRPM;
  updateStateFromRPM(newRPM);
  clearButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
});

// An empty or out-of-range input never becomes the actual motor target.
// Restore the last valid value when editing ends, on all three linked fields.
for (const [field, key] of [[rpmInput, 'rpm'], [sprField, 'spr'], [dpsField, 'dps']]) {
  field.addEventListener('blur', () => { field.value = state[key].toFixed(3); });
}

reverseButton.addEventListener('click', () => {
  direction *= -1;
  reverseButton.classList.toggle('button-on', direction === -1);
  if (!torqueMode && !isScratching) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  if (isPlaying) startAnimation();
  saveSettings();
});

torqueButton.addEventListener('click', () => {
  torqueMode = !torqueMode;
  torqueButton.classList.toggle('button-on', torqueMode);
  if (!isPlaying) {
    currentSpeed = 0;
    updateActualSpeed(0);
  } else if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
});

hapticButton.addEventListener('click', () => {
  hapticMode = !hapticMode;
  hapticButton.classList.toggle('button-on', hapticMode);
  saveSettings();
});

resetButton.addEventListener('click', () => {
  tempoBend.finish();
  bendOn = false;
  tempoBend.setEnabled(false);
  bendButton.classList.remove('button-on');
  bendButton.setAttribute('aria-pressed', 'false');
  cancelScratch();
  isPlaying = false;
  stopAnimation();
  togglePlayButton.classList.remove('button-on');
  isTonePlaying = false;
  applySoundButtonUI();
  if (typeof toneMuteGainNode !== 'undefined' && toneMuteGainNode) {
    toneMuteGainNode.gain.cancelScheduledValues(audioContext.currentTime);
    toneMuteGainNode.gain.value = 0;
  }
  window.turntableCrackle?.setAmount(0, false);
  direction = 1;
  reverseButton.classList.remove('button-on');
  torqueMode = true;
  torqueButton.classList.add('button-on');
  hapticMode = false;
  hapticButton.classList.remove('button-on');
  setToneType('sine');
  soundVolume = 20;
  if (volumeSlider) {
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
  }
  targetSpeed = getGlobalRPM() ?? 33.333;
  updateStateFromRPM(targetSpeed);
  currentSpeed = 0;
  updateActualSpeed(0);
  freezePlatter();
  setPlatterAngle(0);
  currentSpeedButton = getSpeedButtonForRPM(targetSpeed);
  updateButtonHighlight();

  applyRecordSize(12);

  // Reset panel and timeline
  lastLogTime = 0;
  timelineStorageAvailable = true;
  turntableText.value = "";
  speedHistory = [];
  lastTimelineSampleTime = -Infinity;
  showTimelineRPM = true;
  showTimelineSpeed = true;
  showTimelinePlayhead = true;
  followTimeline = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  turntableTimelineFollow?.setEnabled(followTimeline);
  turntableTimelineFollow?.reset();
  setTimelineGuides(localStorage.getItem('global.guides') !== 'false', false);
  updateTimelineControlButtons();
  redrawTimeline();

  // Clear all turntable-specific localStorage keys
  [
    'turntable.rpm',
    'turntable.bend_on',
    'turntable.direction',
    'turntable.torque',
    'turntable.haptic',
    'turntable.volume',
    'turntable.tone_type',
    'turntable.crackle',
    'turntable.speed_btn',
    'turntable.record_size',
    'turntable.ring7',
    'turntable.ring10',
    'turntable.ring12',
    'turntable.show_guides',
    'turntable.panel',
    'turntable.rpm_history',
    'turntable.speed_history',
    'turntable.timeline_rpm',
    'turntable.timeline_speed',
    'turntable.timeline_playhead',
    'turntable.timeline_follow',
    'turntable.rulers',
    'turntable.instrument_rulers',
    'turntable.instrument_bright',
    'turntable.instrument_body',
    'turntable.hole_mode',
    'turntable.jukebox',
    'turntable.jukebox_adapter',
    'turntable.label_mode',
    'turntable.label_s',
    'turntable.label_l'
  ].forEach(key => localStorage.removeItem(key));
  turntableTimelineRulers?.setVisible(window.PekoRulers.getGlobal(), false);
  window.PekoBrightGuides?.resetTimelineBright?.();
  localStorage.setItem('turntable.instrument_guides', 'false');
  setTurntableBody(false, false);
  updateInstrumentGuides();
  window.PekoGuides.syncPageRegistry();

  applyHoleMode('standard');
  applyLabelMode('off');
  clearLabelArt();

  if (toneVoice) {
    stopTone();
  }

  saveSettings();
});

document.addEventListener('DOMContentLoaded', setupSizeMenus, { once: true });

jukeboxButton.addEventListener('click', () => {
  applyHoleMode('large', !jukeboxAdapterEnabled);
  saveSettings();
});

btnGuides.addEventListener('click', () => {
  setTimelineGuides(!showGuides);
  redrawTimeline();
});

function updateTimelineControlButtons() {
  btnTimelineRPM?.classList.toggle('button-on', showTimelineRPM);
  btnTimelineSpeed?.classList.toggle('button-on', showTimelineSpeed);
  btnTimelinePlayhead?.classList.toggle('button-on', showTimelinePlayhead);
  btnTimelineFollow?.classList.toggle('button-on', followTimeline);
  btnTimelineFollow?.setAttribute('aria-pressed', followTimeline ? 'true' : 'false');
}

btnTimelineRPM?.addEventListener('click', () => {
  showTimelineRPM = !showTimelineRPM;
  updateTimelineControlButtons();
  saveSettings();
  redrawTimeline();
});

btnTimelineSpeed?.addEventListener('click', () => {
  showTimelineSpeed = !showTimelineSpeed;
  updateTimelineControlButtons();
  saveSettings();
  redrawTimeline();
});

btnTimelinePlayhead?.addEventListener('click', () => {
  showTimelinePlayhead = !showTimelinePlayhead;
  updateTimelineControlButtons();
  saveSettings();
  redrawTimeline();
});

btnTimelineFollow?.addEventListener('click', () => {
  followTimeline = !followTimeline;
  turntableTimelineFollow?.setEnabled(followTimeline);
  if (followTimeline) {
    turntableTimelineFollow?.centerRatio(getTimelinePlayheadRatio());
  }
  updateTimelineControlButtons();
  saveSettings();
});

copyButton.addEventListener("click", () => {
  const turntableData = turntableText.value.trim();
  if (turntableData.length === 0) return;
  navigator.clipboard.writeText(turntableData);
});

rpmSlider.addEventListener('input', () => {
  const val = parseFloat(rpmSlider.value);
  if (isNaN(val) || val < minRPM || val > maxRPM) return;
  targetSpeed = val;
  updateStateFromRPM(val);
  clearButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
});

// Scratch
function startScratch(x, y) {
  if (!isPointInsidePlatter(x, y)) return;
  freezePlatter();
  wasPlaying = isPlaying;
  isPlaying = false;
  isScratching = true;
  isDragging = true;
  currentSpeed = 0;
  updateActualSpeed(0);
  scratchLastAngle = getAngleFromCenter(x, y);
  scratchLastMoveTime = performance.now();

  if (hapticMode && 'vibrate' in navigator) navigator.vibrate(10);

  ensureAudioContext();
  scheduleScratchIdleMute();
  startAnimation();
}

function moveScratch(x, y) {
  if (!isDragging) return;
  const currentAngle = getAngleFromCenter(x, y);
  let delta = currentAngle - scratchLastAngle;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  setPlatterAngle((rotationAngle + delta + 360) % 360);
  const now = performance.now();
  const elapsedMs = Math.max(1, now - scratchLastMoveTime);
  const scratchSpeed = Math.sign(delta) * Math.min(maxRPM, (Math.abs(delta) / 360) * (60000 / elapsedMs));
  const isMoving = Math.abs(scratchSpeed) >= 0.5;

  if (isMoving && !toneVoice) {
    startTone();
  }

  if (toneVoice && audioContext) {
    const audioNow = audioContext.currentTime;
    const gainNode = toneVoice.gainNode;
    if (gainNode && gainNode.gain) {
      gainNode.gain.cancelScheduledValues(audioNow);
      gainNode.gain.setTargetAtTime(isMoving ? 1 : 0, audioNow, 0.01);
    }

    if (isMoving) {
      const scratchFrequency = rpmToReferenceHz(scratchSpeed);
      if (typeof window.updateSustainedToneFrequency === 'function') {
        window.updateSustainedToneFrequency(toneVoice, {
          frequency: scratchFrequency,
          audioContext,
          glideSec: 0.01
        });
      } else {
        toneVoice.oscillator.frequency.setValueAtTime(scratchFrequency, audioNow);
      }
    }

    touchMetersActivity(audioNow);
    updateMetersSourceBridge();
  }

  currentSpeed = isMoving ? scratchSpeed : 0;
  updateActualSpeed(currentSpeed);
  scratchLastAngle = currentAngle;
  scratchLastMoveTime = now;
  scheduleScratchIdleMute();
}

function cancelScratch() {
  const pointer = scratchPointerId;
  scratchPointerId = null;
  isDragging = false;
  isScratching = false;
  wasPlaying = false;
  scratchLastMoveTime = 0;
  clearTimeout(scratchIdleMuteTimer);
  scratchIdleMuteTimer = null;
  if (pointer !== null && turntable.hasPointerCapture(pointer)) {
    turntable.releasePointerCapture(pointer);
  }
}

function endScratch() {
  if (!isDragging) {
    scratchPointerId = null;
    return;
  }
  isPlaying = wasPlaying;
  cancelScratch();
  if (isPlaying) {
    if (!torqueMode) {
      currentSpeed = getMotorTargetSpeed();
      updateActualSpeed(currentSpeed);
    }
    if (toneVoice && toneVoice.gainNode && audioContext) {
      const now = audioContext.currentTime;
      toneVoice.gainNode.gain.cancelScheduledValues(now);
      toneVoice.gainNode.gain.setTargetAtTime(1, now, 0.01);
    }
  }
  if (!torqueMode && !isPlaying) {
    currentSpeed = 0;
    updateActualSpeed(0);
  }
  if (isPlaying || Math.abs(currentSpeed) > 0.01) {
    startAnimation();
  } else if (toneVoice) {
    stopTone();
  }
}

function startTone() {
  ensureAudioContext();
  referenceFrequency = rpmToReferenceHz(currentSpeed);
  ensureMetersAnalyserNode();
  meterVolumeGain.gain.value = getVolumeGain();
  outputVolumeGain.gain.value = getVolumeGain();
  if (typeof window.createSustainedToneVoice === 'function') {
    toneVoice = window.createSustainedToneVoice({
      audioContext,
      tone: normalizeToneType(toneType),
      frequency: referenceFrequency,
      destinationNode: toneInputNode,
      standardGain: 1,
      pianoPeakGain: 1,
      pianoBodyGain: 0.5
    });
    touchMetersActivity(audioContext.currentTime);
    updateMetersSourceBridge();
    return;
  }

  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  const selectedTone = normalizeToneType(toneType);
  if (selectedTone === 'piano') {
    const real = new Float32Array(8);
    const imag = new Float32Array([0, 1.0, 0.46, 0.23, 0.14, 0.08, 0.04, 0.02]);
    const periodicWave = audioContext.createPeriodicWave(real, imag, { disableNormalization: false });
    oscillator.setPeriodicWave(periodicWave);
  } else {
    oscillator.type = selectedTone;
  }
  oscillator.frequency.setValueAtTime(referenceFrequency, audioContext.currentTime);
  gainNode.gain.setValueAtTime(0, audioContext.currentTime);
  gainNode.gain.linearRampToValueAtTime(1, audioContext.currentTime + 0.05);
  oscillator.connect(gainNode).connect(toneInputNode);
  oscillator.start();
  toneVoice = { oscillator, gainNode, tone: selectedTone };
  touchMetersActivity(audioContext.currentTime);
  updateMetersSourceBridge();
}

function stopTone() {
  if (toneVoice && toneVoice.oscillator && toneVoice.gainNode) {
    if (typeof window.releaseSustainedToneVoice === 'function') {
      const voiceToRelease = toneVoice;
      toneVoice = null;
      window.releaseSustainedToneVoice({
        audioContext,
        voice: voiceToRelease,
        releaseSec: 0.1,
        onEnded: () => {
          if (toneVoice === voiceToRelease) {
            toneVoice = null;
          }
          updateMetersSourceBridge();
        }
      });
      updateMetersSourceBridge();
      return;
    }

    const now = audioContext.currentTime;
    const fadeDuration = 0.1;
    const oscillator = toneVoice.oscillator;
    const gainNode = toneVoice.gainNode;
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(gainNode.gain.value, now);
    gainNode.gain.linearRampToValueAtTime(0, now + fadeDuration);
    oscillator.stop(now + fadeDuration + 0.01);
    oscillator.onended = () => {
      oscillator.disconnect();
      gainNode.disconnect();
    };
    toneVoice = null;
    updateMetersSourceBridge();
  }
}

window.bindPekosoftPointerHold(turntable, event => {
  scratchPointerId = event.pointerId;
  startScratch(event.clientX, event.clientY);
}, endScratch, { canStart: event => scratchPointerId === null && isPointInsidePlatter(event.clientX, event.clientY) });

turntable.addEventListener('pointermove', event => {
  if (event.pointerId !== scratchPointerId) return;
  moveScratch(event.clientX, event.clientY);
  event.preventDefault();
});

toneTypeSelect.addEventListener('change', () => {
  setToneType(toneTypeSelect.value);
  saveSettings();
});

toggleSoundButton.addEventListener('click', () => {
  isTonePlaying = !isTonePlaying;
  applySoundButtonUI();
  ensureAudioContext();
  if (audioContext && audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {
      // Resume is best-effort; the next gesture can retry.
    });
  }
  const muteGain = toneMuteGainNode;
  if (muteGain && audioContext) {
    const now = audioContext.currentTime;
    muteGain.gain.cancelScheduledValues(now);
    muteGain.gain.setTargetAtTime(isTonePlaying ? 1 : 0, now, 0.015);
  }
  if (audioContext) {
    touchMetersActivity(audioContext.currentTime);
  }
  updateMetersSourceBridge();
});

window.bindMonoWavRecorder({
  button: document.getElementById('turntable-record'),
  getSource: () => {
    const audio = ensureAudioContext();
    return { audio, source: meterVolumeGain };
  },
  filename: 'pekosoft_turntable',
  onStatus: message => {
    const status = document.querySelector('[data-status-text]');
    if (status) status.textContent = message;
  }
});

window.addEventListener('pekosoft:global-sound-change', () => {
  const muteGain = ensureMasterMuteGainNode();
  if (!muteGain || !audioContext) return;
  muteGain.gain.setTargetAtTime(localStorage.getItem('global.sound') !== 'false' ? 1 : 0, audioContext.currentTime, 0.015);
});

volumeSlider.addEventListener('input', () => {
  updateVolume(volumeSlider.value);
});

// Settings
function saveSettings() {
  try {
    const original = tempoBend.getOriginal();
    localStorage.setItem('turntable.rpm', original ? original.rpm : state.rpm);
    localStorage.setItem('turntable.bend_on', bendOn);
    localStorage.setItem('turntable.direction', direction);
    localStorage.setItem('turntable.torque', torqueMode);
    localStorage.setItem('turntable.haptic', hapticMode);
    localStorage.setItem('turntable.volume', String(soundVolume));
    localStorage.setItem('turntable.tone_type', toneType);
    localStorage.setItem('turntable.speed_btn', (original ? original.button : currentSpeedButton)?.id || '');
    localStorage.setItem('turntable.record_size', String(recordSize));
    localStorage.setItem('turntable.label_mode', labelMode);
    localStorage.setItem('turntable.hole_mode', holeMode);
    localStorage.setItem('turntable.jukebox', String(holeMode === 'large'));
    localStorage.setItem('turntable.jukebox_adapter', String(jukeboxAdapterEnabled));
    localStorage.setItem('turntable.show_guides', showGuides);
    localStorage.setItem('turntable.timeline_rpm', showTimelineRPM);
    localStorage.setItem('turntable.timeline_speed', showTimelineSpeed);
    localStorage.setItem('turntable.timeline_playhead', showTimelinePlayhead);
    localStorage.setItem('turntable.timeline_follow', followTimeline);
  } catch (_) { /* Storage may be full; keep the current session usable. */ }
}

function loadSettings() {
  const savedRPM = parseFloat(localStorage.getItem('turntable.rpm'));
  bendOn = localStorage.getItem('turntable.bend_on') === 'true';
  tempoBend.setEnabled(bendOn);
  bendButton.classList.toggle('button-on', bendOn);
  bendButton.setAttribute('aria-pressed', String(bendOn));
  const savedDir = parseInt(localStorage.getItem('turntable.direction'));
  const savedTorque = localStorage.getItem('turntable.torque');
  const savedHapticRaw = localStorage.getItem('turntable.haptic');
  const savedVolume = localStorage.getItem('turntable.volume');
  const savedToneType = localStorage.getItem('turntable.tone_type');
  const savedBtnId = localStorage.getItem('turntable.speed_btn');
  const savedHoleMode = localStorage.getItem('turntable.hole_mode');
  const savedJukebox = localStorage.getItem('turntable.jukebox') === 'true';
  const savedAdapter = localStorage.getItem('turntable.jukebox_adapter') === 'true';
  const savedTimelineRPM = localStorage.getItem('turntable.timeline_rpm');
  const savedTimelineSpeed = localStorage.getItem('turntable.timeline_speed');
  const savedTimelinePlayhead = localStorage.getItem('turntable.timeline_playhead');
  const savedTimelineFollow = localStorage.getItem('turntable.timeline_follow');

  const globalRPM = getGlobalRPM();
  const hasGlobalRPM = globalRPM !== null;
  let appliedRPM = null;
  if (hasGlobalRPM) {
    targetSpeed = globalRPM;
    updateStateFromRPM(globalRPM);
    appliedRPM = globalRPM;
  } else if (Number.isFinite(savedRPM) && savedRPM >= minRPM && savedRPM <= maxRPM) {
    targetSpeed = savedRPM;
    updateStateFromRPM(savedRPM);
    appliedRPM = savedRPM;
  }

  if (savedDir === 1 || savedDir === -1) {
    direction = savedDir;
    reverseButton.classList.toggle('button-on', direction === -1);
  }

  torqueMode = savedTorque === null ? true : savedTorque === 'true';
  torqueButton.classList.toggle('button-on', torqueMode);

  hapticMode = savedHapticRaw === null
    ? localStorage.getItem('global.haptics') === 'true'
    : savedHapticRaw === 'true';
  hapticButton.classList.toggle('button-on', hapticMode);

  if (savedVolume !== null) {
    soundVolume = Math.min(Math.max(parseInt(savedVolume, 10) || 0, 0), 100);
  }
  if (volumeSlider) {
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
  }

  toneType = normalizeToneType(savedToneType || toneTypeSelect?.value || 'sine');
  if (toneTypeSelect) {
    toneTypeSelect.value = toneType;
    window.syncControlMenuKnob?.(toneTypeSelect);
  }

  if (hasGlobalRPM) {
    currentSpeedButton = getSpeedButtonForRPM(globalRPM);
  } else if (savedBtnId) {
    const btn = document.getElementById(savedBtnId);
    currentSpeedButton = speedButtons.includes(btn) && getSpeedButtonForRPM(appliedRPM) === btn ? btn : getSpeedButtonForRPM(appliedRPM);
  } else if (appliedRPM !== null) {
    currentSpeedButton = getSpeedButtonForRPM(appliedRPM);
  }

  updateButtonHighlight();
  updateActualSpeed(currentSpeed);

  applyRecordSize(restoreRecordSize(
    localStorage.getItem('turntable.record_size'),
    localStorage.getItem('turntable.ring7'),
    localStorage.getItem('turntable.ring10')
  ));

  applyHoleMode(restoreHoleMode(savedHoleMode, savedJukebox), savedAdapter);

  applyLabelMode(restoreLabelMode(
    localStorage.getItem('turntable.label_mode'),
    localStorage.getItem('turntable.label_s'),
    localStorage.getItem('turntable.label_l')
  ));

  const savedPanel = localStorage.getItem("turntable.panel");
  if (savedPanel) {
    turntableText.value = savedPanel;
    turntableText.scrollTop = turntableText.scrollHeight;
  }

  const savedGuides = localStorage.getItem("turntable.show_guides");
  if (savedGuides !== null) {
    showGuides = savedGuides === "true";
  } else {
    showGuides = localStorage.getItem('global.guides') !== 'false';
  }
  setTimelineGuides(showGuides, false);

  showTimelineRPM = savedTimelineRPM !== 'false';
  showTimelineSpeed = savedTimelineSpeed !== 'false';
  showTimelinePlayhead = savedTimelinePlayhead !== 'false';
  followTimeline = savedTimelineFollow === null
    ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : savedTimelineFollow === 'true';
  updateTimelineControlButtons();

  const savedSpeedHistory = localStorage.getItem("turntable.speed_history");
  if (savedSpeedHistory) {
    try {
      const parsedHistory = JSON.parse(savedSpeedHistory);
      if (Array.isArray(parsedHistory)) {
        speedHistory = parsedHistory
          .map((sample) => {
            return {
              rpm: Number(sample?.rpm),
              speed: Number(sample?.speed)
            };
          })
          .filter((sample) => Number.isFinite(sample.rpm) && Number.isFinite(sample.speed))
          .slice(-TURNTABLE_TIMELINE_MAX_SAMPLES);
      }
    } catch (_) {
      speedHistory = [];
    }
  }

  redrawTimeline();
}

// Increase/Decrease button logic
let increaseInterval = null;
let decreaseInterval = null;
let volumeIncreaseInterval = null;
let volumeDecreaseInterval = null;

function increaseRPM() {
  const newRPM = Math.min(maxRPM, parseFloat(state.rpm) + 1);
  targetSpeed = newRPM;
  updateStateFromRPM(newRPM);
  clearButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
}

function decreaseRPM() {
  const newRPM = Math.max(minRPM, parseFloat(state.rpm) - 1);
  targetSpeed = newRPM;
  updateStateFromRPM(newRPM);
  clearButtonHighlight();
  if (!torqueMode) {
    currentSpeed = getMotorTargetSpeed();
    updateActualSpeed(currentSpeed);
  }
  saveSettings();
}

function increaseVolume() {
  updateVolume(soundVolume + 1);
}

function decreaseVolume() {
  updateVolume(soundVolume - 1);
}

function startHoldIncrease() {
  increaseRPM();
  increaseInterval = setInterval(increaseRPM, 100);
}

function stopHoldIncrease() {
  clearInterval(increaseInterval);
}

function startHoldDecrease() {
  decreaseRPM();
  decreaseInterval = setInterval(decreaseRPM, 100);
}

function stopHoldDecrease() {
  clearInterval(decreaseInterval);
}

function startHoldVolumeIncrease() {
  increaseVolume();
  volumeIncreaseInterval = setInterval(increaseVolume, 100);
}

function stopHoldVolumeIncrease() {
  clearInterval(volumeIncreaseInterval);
}

function startHoldVolumeDecrease() {
  decreaseVolume();
  volumeDecreaseInterval = setInterval(decreaseVolume, 100);
}

function stopHoldVolumeDecrease() {
  clearInterval(volumeDecreaseInterval);
}

function handleHold(startFn, stopFn, activateFn, element) {
  window.bindPekosoftPointerHold(element, startFn, stopFn);
  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    activateFn();
  });
}

tempoBend.bindHold(startHoldIncrease, stopHoldIncrease, increaseRPM, increaseButton);
tempoBend.bindHold(startHoldDecrease, stopHoldDecrease, decreaseRPM, decreaseButton);
handleHold(startHoldVolumeIncrease, stopHoldVolumeIncrease, increaseVolume, volumeIncreaseButton);
handleHold(startHoldVolumeDecrease, stopHoldVolumeDecrease, decreaseVolume, volumeDecreaseButton);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupTurntableToolMenuPanel);
} else {
  setupTurntableToolMenuPanel();
}

loadSettings();

window.turntableCrackle = window.PekoTurntableCrackle?.create({
  knob: document.getElementById('turntable-crackle-knob'),
  dust: document.getElementById('turntable-dust'),
  storage: localStorage,
  getAudio: () => ({ audio: audioContext, destination: crackleInputNode }),
  getState: () => ({
    rpm: isScratching && performance.now() - scratchLastMoveTime > 50 ? 0 : currentSpeed,
    angle: platterSpin && typeof platterSpin.currentTime === 'number'
      ? platterSpin.currentTime * rpmToDegreesPerMs(platterRPM) : rotationAngle
  })
});
globalThis.turntableCrackle?.setRecordSize(recordSize);

if (turntableTimelineScroll && turntableSvgTimeline?.createFollowController) {
  turntableTimelineFollow = turntableSvgTimeline.createFollowController({
    scrollElement: turntableTimelineScroll,
    onEnabledChange: (enabled) => {
      followTimeline = enabled;
      updateTimelineControlButtons();
      saveSettings();
    }
  });
  turntableTimelineFollow.setEnabled(followTimeline);
}
updateTimelineControlButtons();

window.addEventListener('pekosoft:global-defaults-change', (event) => {
  const defaults = event.detail;
  if (!defaults || !['rpm', 'a4_hz', 'all'].includes(defaults.changed)) return;

  if (defaults.changed === 'all') {
    setToneType('sine');
  }

  if ((defaults.changed === 'rpm' || defaults.changed === 'all') && Number.isFinite(defaults.rpm)) {
    tempoBend.finish();
    targetSpeed = defaults.rpm;
    updateStateFromRPM(defaults.rpm);
    currentSpeedButton = getSpeedButtonForRPM(defaults.rpm);
    updateButtonHighlight();
    if (!torqueMode) currentSpeed = getMotorTargetSpeed();
  }

  referenceFrequency = rpmToReferenceHz(currentSpeed);
  updateActualSpeed(currentSpeed);
  if (defaults.changed === 'all') {
    setTimelineGuides(localStorage.getItem('global.guides') !== 'false', false);
    redrawTimeline();
  }
});

if (turntableTimelineSvg && turntableSvgTimeline?.observeResize) {
  disconnectTurntableTimelineResize = turntableSvgTimeline.observeResize({
    svg: turntableTimelineSvg,
    container: turntableTimelineContainer,
    onResize: redrawTimeline
  });
}

// END OF FILE
