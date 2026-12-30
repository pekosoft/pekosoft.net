// Pekosoft Metronome
// pekosoft.net/js/metronome.js

// Variable declarations

const bpmInput = document.getElementById('bpm-input');
const bpmSlider = document.getElementById('tempo-slider');
const bendButton = document.getElementById('bend-button');
const halfButton = document.getElementById('half-button');
const doubleButton = document.getElementById('double-button');
const resetButton = document.getElementById('reset-button');
const stopButton = document.getElementById('stop-button');
const togglePlayButton = document.getElementById("toggle-play-button");
const beatSoundSelect = document.getElementById("beat-sound-type");
const signatureSelect = document.getElementById('signature-type');
const toggleSoundButton = document.getElementById("toggle-sound-button");
const toggleAccentButton = document.getElementById("toggle-accent-button");
const toggleBlinkButton = document.getElementById("toggle-blink-button");
const increaseButton = document.getElementById('increase-button');
const decreaseButton = document.getElementById('decrease-button');
const volumeSlider = document.getElementById('volume-slider');
const volumeIncreaseButton = document.getElementById('volume-increase-button');
const volumeDecreaseButton = document.getElementById('volume-decrease-button');
const pendulum = document.querySelector('.pendulum');
const metronomeText = document.getElementById('metronome-text');
const copyButton = document.getElementById("copy-button");
const panelBeatsButton = document.getElementById("panel-beats-button");
const panelTempiButton = document.getElementById("panel-tempi-button");
const panelPlaylistButton = document.getElementById("panel-playlist-button");
const btnGuides = document.getElementById("guides-button");
const rulersButton = document.getElementById("rulers-button");
const playheadButton = document.getElementById('toggle-playhead-button');
const followButton = document.getElementById('follow-button');
window.addEventListener('pekosoft:timeline-bright-change', () => redrawTimeline());
const btnHaptic = document.getElementById("haptic-button");
const baseBpmButton = document.getElementById("base-bpm-button");
const baseTempiButton = document.getElementById("base-tempi-button");
const baseSignatureButton = document.getElementById("base-signature-button");
const baseWeightButton = document.getElementById("base-weight-button");
const baseEmulateButton = document.getElementById("base-emulate-button");
const baseBpmText = document.getElementById('base-bpm-text');
const baseTempiText = document.getElementById('base-tempi-text');
const metronomeWeight = document.getElementById('metronome-weight');
const metronomeSpacer = document.querySelector('.metronome-spacer');
const metronomeToolContainer = document.getElementById('tool-container');
const instrumentGuides = document.getElementById('instrument-guides');
const instrumentGuidesButton = document.getElementById('instrument-guides-button');
const instrumentBrightButton = document.getElementById('instrument-bright-button');

let audioContext = new AudioContext();
let metersAnalyserNode = null;
let preMetersAnalyser = null;
let masterMuteGainNode = null;
let metersLastActiveSec = 0;
let isPlaying = false;
let isSoundOn = true;
let isBlinkOn = false;
let bendOn = false;
let show_guides = localStorage.getItem('global.guides') !== 'false';
let hapticMode = false;
let soundVolume = 100;
let accentOn = true;
let showBaseBpm = false;
let showBaseTempi = false;
let showBaseSignature = true;
let showMetronomeWeight = true;
let emulatePendulum = true;
let showPanelTempi = false;
let showPanelPlaylist = false;
let mutedBeatIndexes = new Set();
let beatsPanelText = '';
let pendulumDirection = -30;
let pendulumBeatTime = null;
let pendulumBeatInterval = 0;
let pendulumPreviousInterval = 0;
let pendulumFrame = null;
let metronomeTimer = null;
let scheduledClick = null;
let scheduledBPM = null;
let lastValidBPM = 120;
let startRequest = 0;
let lastHistorySave = -Infinity;
let historyStorageAvailable = true;
const METRONOME_LOOKAHEAD = 0.1;
const METRONOME_MIN_LEAD = 0.006;
let beatCount = 0;
let playlistDownbeat = false;
let beatInBar = -1;
let signatureBeatEvents = [];
let signatureBeatActiveIndex = -1;
let lastTickTime = null;
let nextTickTime = 0;
let beatHistory = [];
let showTimelinePlayhead = localStorage.getItem('metronome.timeline_playhead') !== 'false';
let followTimeline = localStorage.getItem('metronome.timeline_follow') === null
  ? !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  : localStorage.getItem('metronome.timeline_follow') === 'true';
const METRONOME_GRAPH_OFFSET = 0;
const METRONOME_TIMELINE_WIDTH = 4096;
const METRONOME_TIMELINE_MIN_HEIGHT = 256;
const METRONOME_BODY_WIDTH = 330;
const METRONOME_BODY_HEIGHT = 402;
let metronomeScaleFrame = null;

const minBPM = 30;
const maxBPM = 320;

function isGlobalSoundOn() {
  return localStorage.getItem('global.sound') !== 'false';
}

function isOutputSoundOn() {
  return isSoundOn && isGlobalSoundOn();
}

function updateMasterSoundOutput() {
  const muteGain = ensureMasterMuteGainNode();
  if (!muteGain || !audioContext) return;

  const now = audioContext.currentTime;
  muteGain.gain.cancelScheduledValues(now);
  muteGain.gain.setValueAtTime(isOutputSoundOn() ? 1 : 0, now);
}

function ensureMasterMuteGainNode() {
  if (!audioContext) return null;
  if (!masterMuteGainNode) {
    masterMuteGainNode = audioContext.createGain();
    masterMuteGainNode.gain.value = isOutputSoundOn() ? 1 : 0;
    masterMuteGainNode.connect(window.getOutputDestination?.(audioContext) ?? audioContext.destination);
  }
  return masterMuteGainNode;
}

function ensureMetersAnalyserNode() {
  if (!audioContext) return null;
  if (!metersAnalyserNode) {
    metersAnalyserNode = audioContext.createAnalyser();
    preMetersAnalyser = audioContext.createAnalyser();
    preMetersAnalyser.fftSize = 2048;
    metersAnalyserNode.fftSize = 2048;
    metersAnalyserNode.connect(ensureMasterMuteGainNode());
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
    isActive: () => isPlaying || ((audioContext.currentTime - metersLastActiveSec) < 0.20),
    isStopped: () => !isPlaying
  };
}

const signatureOptions = {
  '2/4': { beatsPerBar: 2 },
  '3/4': { beatsPerBar: 3 },
  '4/4': { beatsPerBar: 4 },
  '5/4': { beatsPerBar: 5 },
  '6/8': { beatsPerBar: 6 },
  '7/8': { beatsPerBar: 7 },
  '9/8': { beatsPerBar: 9 }
};

const metronomeTimelineSvg = document.getElementById("metronome-timeline-svg");
const metronomeTimelineContainer = document.getElementById("timeline-container");
const metronomeTimelineScroll = metronomeTimelineSvg?.closest('.timeline-scroll');
const metronomeSvgUtils = window.PekoSvgUtils;
const metronomeSvgTimeline = window.PekoSvgTimeline;
const metronomeTimelineRulers = metronomeSvgTimeline?.createRulerLayout?.({
  container: metronomeTimelineContainer,
  scrollElement: metronomeTimelineScroll,
  cornerRuler: document.getElementById('metronome-timeline-ruler-corner'),
  verticalRuler: document.getElementById('metronome-timeline-vertical-ruler'),
  horizontalRuler: document.getElementById('metronome-timeline-horizontal-ruler'),
  button: rulersButton,
  storageKey: 'metronome.rulers',
  onVisibilityChange: () => redrawTimeline()
});
let disconnectMetronomeTimelineResize = null;
let metronomeTimelineFollow = null;

function updateMetronomeScale() {
  if (!metronomeSpacer) return;

  const isMaximized = metronomeToolContainer ? metronomeToolContainer.classList.contains('module-maximized') : false;
  const spacerRect = metronomeSpacer.getBoundingClientRect();
  const spacerStyle = window.getComputedStyle(metronomeSpacer);
  const paddingX = parseFloat(spacerStyle.paddingLeft) + parseFloat(spacerStyle.paddingRight);
  const paddingY = parseFloat(spacerStyle.paddingTop) + parseFloat(spacerStyle.paddingBottom);
  const borderX = parseFloat(spacerStyle.borderLeftWidth) + parseFloat(spacerStyle.borderRightWidth);
  const borderY = parseFloat(spacerStyle.borderTopWidth) + parseFloat(spacerStyle.borderBottomWidth);
  const availableWidth = Math.max(spacerRect.width - paddingX - borderX, 1);
  const availableHeight = Math.max(spacerRect.height - paddingY - borderY, 1);
  const maxScale = isMaximized ? 2 : 1;
  const scale = Math.max(0.25, Math.min(maxScale, availableWidth / METRONOME_BODY_WIDTH, availableHeight / METRONOME_BODY_HEIGHT));

  document.documentElement.style.setProperty('--metronome-scale', String(scale));
  updateInstrumentGuides();
}

function updateInstrumentGuides(resetState) {
  // Reset must not fall back to a stale saved module registry entry.
  const enabled = typeof resetState === 'boolean' ? resetState
    : window.PekoGuides.getModuleState('metronome.instrument_guides', false);
  const savedBright = localStorage.getItem('metronome.instrument_bright');
  const bright = savedBright === null ? window.PekoBrightGuides.getGlobal() : savedBright === 'true';
  instrumentGuidesButton.classList.toggle('button-on', enabled);
  instrumentGuidesButton.setAttribute('aria-pressed', String(enabled));
  instrumentBrightButton.classList.toggle('button-on', bright);
  instrumentBrightButton.setAttribute('aria-pressed', String(bright));
  instrumentGuides.classList.toggle('bright-guides', bright);
  instrumentGuides.style.display = enabled ? '' : 'none';
  if (!enabled) return;

  const bounds = instrumentGuides.getBoundingClientRect();
  const wrapper = document.querySelector('.metronome-wrapper').getBoundingClientRect();
  if (!bounds.width || !bounds.height || !wrapper.height) return;
  const pivotX = wrapper.left + wrapper.width / 2 - bounds.left;
  const pivotY = wrapper.bottom - wrapper.height * 60 / METRONOME_BODY_HEIGHT - bounds.top;
  instrumentGuides.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
  instrumentGuides.replaceChildren();
  const swingAngle = Math.abs(pendulumDirection);
  const circleY = wrapper.top + wrapper.height / 2 - bounds.top;
  for (const radius of [wrapper.height / 2, wrapper.width / 2]) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', String(pivotX));
    circle.setAttribute('cy', String(circleY));
    circle.setAttribute('r', String(radius));
    instrumentGuides.append(circle);
  }
  for (const degrees of [-swingAngle, 0, swingAngle, 90]) {
    const radians = degrees * Math.PI / 180;
    const dx = Math.sin(radians);
    const dy = -Math.cos(radians);
    const endpoints = [-1, 1].map(direction => {
      const rayX = dx * direction;
      const rayY = dy * direction;
      const distanceToEdge = (insetX, insetY = insetX) => {
        const horizontal = Math.abs(rayX) < 1e-8 ? Infinity
          : (rayX > 0 ? bounds.width - insetX - pivotX : pivotX - insetX) / Math.abs(rayX);
        const vertical = Math.abs(rayY) < 1e-8 ? Infinity
          : (rayY > 0 ? bounds.height - insetY - pivotY : pivotY - insetY) / Math.abs(rayY);
        return Math.max(0, Math.min(horizontal, vertical));
      };
      if (direction === 1 && degrees !== 90) {
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        const labelSide = degrees < 0 ? -1 : 1;
        label.setAttribute('text-anchor', labelSide < 0 ? 'end' : 'start');
        label.textContent = `${degrees > 0 ? '+' : ''}${degrees}\u00b0`;
        instrumentGuides.append(label);
        const labelDistance = distanceToEdge(24 + label.getComputedTextLength() + 12, 24);
        label.setAttribute('x', String(pivotX + rayX * labelDistance + labelSide * 12));
        label.setAttribute('y', String(pivotY + rayY * labelDistance));
      }
      const lineDistance = distanceToEdge(0);
      return { x: pivotX + rayX * lineDistance, y: pivotY + rayY * lineDistance };
    });
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    const [start, end] = endpoints;
    line.setAttribute('x1', String(start.x));
    line.setAttribute('y1', String(start.y));
    line.setAttribute('x2', String(end.x));
    line.setAttribute('y2', String(end.y));
    instrumentGuides.prepend(line);
  }
}

instrumentGuidesButton.addEventListener('click', () => {
  localStorage.setItem('metronome.instrument_guides', String(instrumentGuidesButton.getAttribute('aria-pressed') !== 'true'));
  updateInstrumentGuides();
});
instrumentBrightButton.addEventListener('click', () => {
  localStorage.setItem('metronome.instrument_bright', String(instrumentBrightButton.getAttribute('aria-pressed') !== 'true'));
  updateInstrumentGuides();
});
window.addEventListener('pekosoft:guides-global-change', updateInstrumentGuides);
window.addEventListener('pekosoft:bright-guides-global-change', updateInstrumentGuides);

function requestMetronomeScaleUpdate() {
  if (metronomeScaleFrame !== null) return;
  metronomeScaleFrame = window.requestAnimationFrame(() => {
    metronomeScaleFrame = null;
    updateMetronomeScale();
  });
}

updateMetronomeScale();

window.addEventListener('resize', requestMetronomeScaleUpdate);
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', requestMetronomeScaleUpdate);
}

if (typeof ResizeObserver === 'function' && metronomeSpacer) {
  const metronomeResizeObserver = new ResizeObserver(requestMetronomeScaleUpdate);
  metronomeResizeObserver.observe(metronomeSpacer);
}

if (metronomeToolContainer) {
  const metronomeScaleObserver = new MutationObserver(requestMetronomeScaleUpdate);
  metronomeScaleObserver.observe(metronomeToolContainer, { attributes: true, attributeFilter: ['class'] });
}

document.addEventListener('DOMContentLoaded', () => {
  updateMetronomeScale();
  bpmInput.setAttribute('step', '0.001');
  bpmInput.setAttribute('min', minBPM);
  bpmInput.setAttribute('max', maxBPM);
  updateSoundButton();
  updateBlinkButton();
});

window.addEventListener('pekosoft:global-sound-change', () => {
  updateMasterSoundOutput();
});

// BPM Logic

function getValidatedBPM() {
  const bpm = parseFloat(bpmInput.value);
  if (isNaN(bpm)) return null;
  const clamped = Math.min(Math.max(bpm, minBPM), maxBPM);
  return parseFloat(clamped.toFixed(3));
}

function toSpacedText(value) {
  return String(value).toUpperCase().split('').join(' ');
}

function getItalianTempoLabel(bpmValue) {
  const bpm = Number(bpmValue);
  if (!Number.isFinite(bpm)) return 'Unknown';
  const match = italianTempi.find((tempo) => bpm >= tempo.min && bpm <= tempo.max);
  return match ? match.name : 'Unknown';
}

function buildTempiListText() {
  return italianTempi
    .map((tempo) => `${tempo.name}: ${tempo.min}-${tempo.max} BPM`)
    .join("\n");
}

function getSignatureLabel() {
  return signatureSelect ? signatureSelect.value : '4/4';
}

function getSignatureValue() {
  const label = getSignatureLabel();
  return signatureOptions[label] || signatureOptions['4/4'];
}

function isBeatMuted(index) {
  return mutedBeatIndexes.has(index);
}

function saveMutedBeatSettings() {
  localStorage.setItem('metronome.muted_beats', JSON.stringify([...mutedBeatIndexes].sort((left, right) => left - right)));
}

function normalizeMutedBeatIndexes(persist = false) {
  const { beatsPerBar } = getSignatureValue();
  mutedBeatIndexes = new Set([...mutedBeatIndexes].filter((index) => index >= 0 && index < beatsPerBar));
  if (persist) saveMutedBeatSettings();
}

function toggleMutedBeat(index) {
  if (isBeatMuted(index)) {
    mutedBeatIndexes.delete(index);
  } else {
    mutedBeatIndexes.add(index);
  }
  saveMutedBeatSettings();
  updateBaseSignatureCircles();
}

function updateBaseSignatureCircles() {
  const wrapper = metronomeToolContainer ? metronomeToolContainer.querySelector('.metronome-wrapper') : null;
  if (!wrapper) return;

  let circles = document.getElementById('base-signature-circles');
  if (!circles) {
    circles = document.createElement('div');
    circles.id = 'base-signature-circles';
    circles.className = 'metronome-signature-circles';
    circles.addEventListener('click', (event) => {
      const circle = event.target.closest('.signature-beat');
      if (!circle || !circles.contains(circle)) return;
      const index = Number(circle.dataset.beatIndex);
      if (!Number.isInteger(index)) return;
      toggleMutedBeat(index);
    });
    wrapper.appendChild(circles);
  }

  const { beatsPerBar } = getSignatureValue();
  normalizeMutedBeatIndexes();

  while (circles.children.length < beatsPerBar) {
    const circle = document.createElement('button');
    circle.type = 'button';
    circle.classList.add('signature-beat');
    circles.appendChild(circle);
  }

  while (circles.children.length > beatsPerBar) {
    circles.lastElementChild.remove();
  }

  for (let index = 0; index < beatsPerBar; index++) {
    const isActiveBeat = isPlaying && index === signatureBeatActiveIndex;
    const isMutedBeat = isBeatMuted(index);
    const circle = circles.children[index];
    circle.dataset.beatIndex = String(index);
    circle.classList.add('signature-beat');
    circle.classList.toggle('signature-beat-active', isActiveBeat);
    circle.classList.toggle('signature-beat-muted', isMutedBeat);
    circle.setAttribute('aria-label', `Toggle beat ${index + 1}`);
    circle.setAttribute('aria-pressed', isMutedBeat ? 'true' : 'false');
    circle.title = `Toggle beat ${index + 1}`;
  }
  circles.hidden = !showBaseSignature;
}

function updateBaseText() {
  const bpm = getValidatedBPM();
  const bpmText = bpm === null ? '0.000' : bpm.toFixed(3);
  const tempiText = getItalianTempoLabel(bpm);
  applyBaseInfoVisibility();

  if (baseBpmText) {
    baseBpmText.textContent = toSpacedText(bpmText);
    baseBpmText.hidden = !showBaseBpm;
  }

  if (baseTempiText) {
    baseTempiText.textContent = toSpacedText(tempiText);
    baseTempiText.hidden = !showBaseTempi;
  }
}

function applyBaseInfoVisibility() {
  if (baseBpmText) {
    baseBpmText.hidden = !showBaseBpm;
    baseBpmText.style.display = showBaseBpm ? 'block' : 'none';
  }
  if (baseTempiText) {
    baseTempiText.hidden = !showBaseTempi;
    baseTempiText.style.display = showBaseTempi ? 'block' : 'none';
  }
  const circles = document.getElementById('base-signature-circles');
  if (circles) {
    circles.hidden = !showBaseSignature;
    circles.style.display = showBaseSignature ? 'flex' : 'none';
  }
}

function persistBaseInfoState() {
  localStorage.setItem('metronome.show_base_bpm', JSON.stringify(showBaseBpm));
  localStorage.setItem('metronome.show_base_tempi', JSON.stringify(showBaseTempi));
  localStorage.setItem('metronome.show_base_signature', JSON.stringify(showBaseSignature));
}

function setBaseInfoMode(mode, persist = true) {
  showBaseBpm = mode === 'bpm';
  showBaseTempi = mode === 'tempi';
  showBaseSignature = mode === 'signature';

  if (persist) {
    persistBaseInfoState();
  }

  updateToggleButtons();
  updateBaseText();
  updateBaseSignatureCircles();
  applyBaseInfoVisibility();
}

function normalizeBaseInfoState(hasSavedMode = false) {
  const activeCount = (showBaseBpm ? 1 : 0) + (showBaseTempi ? 1 : 0) + (showBaseSignature ? 1 : 0);

  if (activeCount > 1) {
    if (showBaseBpm) return setBaseInfoMode('bpm', true);
    if (showBaseTempi) return setBaseInfoMode('tempi', true);
    return setBaseInfoMode('signature', true);
  }

  if (activeCount === 1) {
    if (showBaseBpm) return setBaseInfoMode('bpm', true);
    if (showBaseTempi) return setBaseInfoMode('tempi', true);
    return setBaseInfoMode('signature', true);
  }

  if (!hasSavedMode) {
    return setBaseInfoMode('signature', true);
  }

  return setBaseInfoMode('none', true);
}

function updateToggleButtons() {
  if (baseBpmButton) {
    baseBpmButton.classList.toggle('button-on', showBaseBpm);
  }
  if (baseTempiButton) {
    baseTempiButton.classList.toggle('button-on', showBaseTempi);
  }
  if (baseSignatureButton) {
    baseSignatureButton.classList.toggle('button-on', showBaseSignature);
  }
  if (baseWeightButton) {
    baseWeightButton.classList.toggle('button-on', showMetronomeWeight);
  }
  if (baseEmulateButton) {
    baseEmulateButton.classList.toggle('button-on', emulatePendulum);
    baseEmulateButton.setAttribute('aria-pressed', String(emulatePendulum));
  }
  if (panelBeatsButton) {
    panelBeatsButton.classList.toggle('button-on', !showPanelTempi && !showPanelPlaylist);
  }
  if (panelTempiButton) {
    panelTempiButton.classList.toggle('button-on', showPanelTempi);
  }
  if (panelPlaylistButton) panelPlaylistButton.classList.toggle('button-on', showPanelPlaylist);
  if (toggleAccentButton) {
    toggleAccentButton.classList.toggle('button-on', accentOn);
  }
  bendButton.classList.toggle('button-on', bendOn);
  bendButton.setAttribute('aria-pressed', String(bendOn));
}

function renderPanelView() {
  if (!metronomeText) return;

  if (showPanelPlaylist) {
    metronomeText.value = globalThis.metronomePlaylistTransport?.summary() || "No songs in Playlist.";
  } else if (showPanelTempi) {
    metronomeText.value = buildTempiListText();
    metronomeText.scrollTop = 0;
  } else {
    metronomeText.value = beatsPanelText;
    metronomeText.scrollTop = metronomeText.scrollHeight;
  }

  if (typeof updatePanelDownloadButtonState === 'function') {
    updatePanelDownloadButtonState(document.getElementById('panel-container'));
  }
}

function updateBPM(value, persist = true) {
  const parsed = parseFloat(value);
  if (!Number.isFinite(parsed)) return;
  const clamped = Math.min(Math.max(parsed, minBPM), maxBPM);
  const formatted = clamped.toFixed(3);
  lastValidBPM = Number(formatted);
  bpmInput.value = formatted;
  bpmSlider.value = Math.round(clamped);
  updateMetronomeWeight(clamped);
  updateBaseText();
  updateBaseSignatureCircles();
  if (persist) {
    saveSettings();
  }
}

function updateMetronomeWeight(bpm = getValidatedBPM()) {
  if (!metronomeWeight) return;

  const clamped = Math.min(Math.max(Number(bpm) || minBPM, minBPM), maxBPM);
  const rangePosition = (clamped - minBPM) / (maxBPM - minBPM);
  const bottomPercent = 80 - (rangePosition * 60);
  metronomeWeight.style.setProperty('--metronome-weight-position', `${bottomPercent.toFixed(3)}%`);
  metronomeWeight.hidden = !showMetronomeWeight;
}

function updateVolume(value) {
  soundVolume = Math.min(Math.max(parseInt(value, 10) || 0, 0), 100);
  if (volumeSlider) {
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
  }
  saveSettings();
}

function getVolumeGain() {
  return soundVolume / 100;
}

function playClick(when, accented = false) {
  if (!audioContext || typeof window.playTransientSound !== 'function') return;

  const tone = beatSoundSelect.value || window.getDefaultBeatSound?.() || 'click';
  const accentStrongTone = tone === 'click' || tone === 'kick';
  const gainMultiplier = accented
    ? (accentStrongTone ? 1.35 : 1)
    : 0.85;
  const pitchRatio = accented
    ? (accentStrongTone ? 1.55 : 1.25)
    : 1;

  const voice = window.playTransientSound({
    audioContext,
    destinationNode: ensureMetersAnalyserNode(),
    tone,
    when,
    preDestinationNode: preMetersAnalyser,
    gain: Math.min(1, gainMultiplier),
    volume: Math.min(1, getVolumeGain() * gainMultiplier) / Math.min(1, gainMultiplier),
    pitchRatio,
    durationSec: 0.05
  });
  touchMetersActivity(when);
  updateMetersSourceBridge();
  return voice;
}

function schedulePendulumBeat(time, interval) {
  pendulumPreviousInterval = pendulumBeatTime === null ? interval : time - pendulumBeatTime;
  pendulumBeatTime = time;
  pendulumBeatInterval = interval;
  pendulumDirection *= -1;
}

function scheduleSignatureBeat(time, index, interval) {
  signatureBeatEvents.push({ time, index, interval });
}

function updateSignatureBeatActive(now) {
  let changed = false;
  while (signatureBeatEvents.length && signatureBeatEvents[0].time <= now) {
    const beat = signatureBeatEvents.shift();
    signatureBeatActiveIndex = beat.index;
    changed = true;
  }
  if (changed) {
    if (isBlinkOn) toggleBlink();
    if (hapticMode && 'vibrate' in navigator) navigator.vibrate(10);
    updateBaseSignatureCircles();
  }
}

function animatePendulum() {
  if (!isPlaying) return;
  if (pendulumBeatTime === null) {
    pendulumFrame = window.requestAnimationFrame(animatePendulum);
    return;
  }
  const now = audioContext.currentTime;
  updateSignatureBeatActive(now);
  const elapsed = now - pendulumBeatTime;
  const interval = elapsed < 0 ? pendulumPreviousInterval : pendulumBeatInterval;
  const motion = emulatePendulum
    ? Math.sin(Math.PI * Math.max(-1, Math.min(1, elapsed / interval)))
    : Math.max(-1, Math.min(1, elapsed / 0.05));
  const angle = pendulumDirection * motion;
  pendulum.style.transform = `rotate(${angle}deg)`;
  pendulumFrame = window.requestAnimationFrame(animatePendulum);
}

// Silent timed transitions retain the transport but freeze the instrument.
function beginMetronomePlaylistGap() {
  signatureBeatEvents = [];
  signatureBeatActiveIndex = -1;
  pendulumBeatTime = null;
  clearBlink();
  pendulum.style.transform = 'rotate(0deg)';
  updateBaseSignatureCircles();
}

function tick(time, interval, bpm, boundary = Infinity) {
  const signature = getSignatureValue();
  beatCount = beatHistory.length + 1;
  beatInBar = (beatInBar + 1) % signature.beatsPerBar;
  schedulePendulumBeat(time, interval);
  scheduleSignatureBeat(time, beatInBar, interval);
  if (!isBeatMuted(beatInBar)) {
    scheduledClick = { time, voice: playClick(time, accentOn && beatInBar === 0) };
    // A beat starting just before a timed boundary must not spill into the gap.
    if (scheduledClick.voice?.stopTime > boundary) {
      scheduledClick.voice.volumeNode?.gain.setValueAtTime(0, boundary);
    }
  }

  const durationMs = lastTickTime !== null ? (time - lastTickTime) * 1000 : 0;
  lastTickTime = time;

  const timeString = new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    fractionalSecondDigits: 3,
  });

  const logMessage = `[${timeString}] Beat: ${beatCount} | BPM: ${bpm.toFixed(3)} | Interval: ${durationMs.toFixed(3)} ms`;
  beatsPanelText += logMessage + "\n";

  if (!showPanelTempi && !showPanelPlaylist) {
    renderPanelView();
  }

  beatHistory.push({ time: time * 1000, bpm: bpm });
  saveBeatHistory();

  redrawTimeline();
}

function saveBeatHistory(force = false) {
  const now = performance.now();
  if (!historyStorageAvailable || (!force && now - lastHistorySave < 1000)) return;
  lastHistorySave = now;
  try {
    localStorage.setItem("metronome.panel", beatsPanelText);
    localStorage.setItem("metronome.beat_history", JSON.stringify(beatHistory));
  } catch {
    // Keep playback and the current session working when storage is full.
    historyStorageAvailable = false;
  }
}

function playMetronome() {
  clearTimeout(metronomeTimer);
  if (!isPlaying) return;

  if (audioContext.state === 'running') {
    const bpm = getValidatedBPM() ?? lastValidBPM;
    const interval = 60 / bpm;
    const now = audioContext.currentTime;
    if (globalThis.metronomePlaylistTransport?.advanceIfDue(now)) return;
    if (globalThis.metronomePlaylistTransport?.isGap?.()) {
      metronomeTimer = setTimeout(playMetronome, 25);
      return;
    }
    const boundary = globalThis.metronomePlaylistTransport?.deadline() ?? Infinity;
    const earliest = now + METRONOME_MIN_LEAD;
    if (nextTickTime === 0) {
      nextTickTime = earliest;
      beatInBar = playlistDownbeat ? -1 : beatHistory.length - 1;
      playlistDownbeat = false;
    } else if (bpm !== scheduledBPM && lastTickTime !== null && nextTickTime >= now) {
      nextTickTime = Math.max(lastTickTime + interval, earliest);
    }
    scheduledBPM = bpm;

    if (nextTickTime < now) {
      const missed = Math.ceil((now - nextTickTime) / interval);
      nextTickTime += missed * interval;
      beatInBar += missed;
      if (missed % 2) pendulumDirection *= -1;
    }
    if (nextTickTime < now + METRONOME_LOOKAHEAD && Math.max(nextTickTime, earliest) < boundary) {
      const time = Math.max(nextTickTime, earliest);
      nextTickTime += interval;
      tick(time, interval, bpm, boundary);
    }
  }
  metronomeTimer = setTimeout(playMetronome, 25);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden || !isPlaying) return;
  if (audioContext.state !== 'running') audioContext.resume().catch(() => {});
  playMetronome();
});
window.addEventListener('pagehide', () => {
  if (beatHistory.length) saveBeatHistory(true);
});

function stopMetronome() {
  if (isPlaying) globalThis.metronomePlaylistTransport?.pause(audioContext.currentTime);
  clearTimeout(metronomeTimer);
  metronomeTimer = null;
  isPlaying = false;
  startRequest++;
  if (scheduledClick?.voice && scheduledClick.time > audioContext.currentTime) {
    const { stopNode, volumeNode } = scheduledClick.voice;
    const now = audioContext.currentTime;
    volumeNode?.gain.cancelScheduledValues(now);
    volumeNode?.gain.setValueAtTime(0, now);
    stopNode?.stop(now);
  }
  scheduledClick = null;
  if (lastTickTime !== null) saveBeatHistory(true);
  scheduledBPM = null;
  nextTickTime = 0;
  beatCount = 0;
  beatInBar = -1;
  signatureBeatEvents = [];
  signatureBeatActiveIndex = -1;
  lastTickTime = null;
  clearBlink();
  if (pendulumFrame !== null) window.cancelAnimationFrame(pendulumFrame);
  pendulumFrame = null;
  pendulumBeatTime = null;
  togglePlayButton.classList.remove("button-on");
  updateBaseSignatureCircles();
  updateMetersSourceBridge();
}

function clearBeatSessionData() {
  globalThis.metronomePlaylistTransport?.reset();
  playlistDownbeat = false;
  beatsPanelText = "";
  beatHistory = [];
  beatCount = 0;
  beatInBar = -1;
  signatureBeatEvents = [];
  signatureBeatActiveIndex = -1;
  lastTickTime = null;
  nextTickTime = 0;
  lastHistorySave = -Infinity;
  historyStorageAvailable = true;
  pendulumDirection = -30;
  pendulum.style.transition = 'none';
  pendulum.style.transform = 'rotate(0deg)';
  localStorage.removeItem("metronome.panel");
  localStorage.removeItem("metronome.beat_history");
  metronomeTimelineFollow?.reset();
  redrawTimeline();
  renderPanelView();
  applyBaseInfoVisibility();
  updateBaseSignatureCircles();
}

async function startMetronome() {
  const bpm = getValidatedBPM();
  if (bpm === null) {
    alert(`Please enter a valid BPM between ${minBPM} and ${maxBPM}.`);
    return;
  }
  const request = ++startRequest;
  if (audioContext.state !== 'running') {
    try {
      await audioContext.resume();
    } catch (e) {
      console.error("Failed to resume AudioContext", e);
      return;
    }
  }
  if (isPlaying || request !== startRequest) return;
  isPlaying = true;
  globalThis.metronomePlaylistTransport?.start(audioContext.currentTime + METRONOME_MIN_LEAD);
  togglePlayButton.classList.add("button-on");
  updateMetersSourceBridge();
  playMetronome();
  pendulum.style.transition = 'none';
  animatePendulum();
}

function getMetronomeTimelineHeight() {
  if (!metronomeTimelineSvg) return METRONOME_TIMELINE_MIN_HEIGHT;
  return metronomeSvgTimeline?.resolveHeight?.({
    svg: metronomeTimelineSvg,
    minHeight: METRONOME_TIMELINE_MIN_HEIGHT
  }) || METRONOME_TIMELINE_MIN_HEIGHT;
}

function redrawTimeline() {
  if (!metronomeTimelineSvg || !metronomeSvgUtils) return;
  const timelineHeight = getMetronomeTimelineHeight();
  const { beatsPerBar } = getSignatureValue();
  const primaryColor = getCssVariable('--color1');
  const accentColor = getCssVariable('--color2');
  metronomeSvgTimeline?.setViewBox?.({
    svg: metronomeTimelineSvg,
    width: METRONOME_TIMELINE_WIDTH,
    height: timelineHeight
  });
  const guideColor = window.PekoBrightGuides?.getTimelineGuideColor(getCssVariable('--grey1')) || getCssVariable('--grey1');
  const horizontal = getMetronomeTimelineHorizontalTicks();
  const vertical = getMetronomeTimelineVerticalTicks(timelineHeight);
  metronomeTimelineRulers?.render({
    width: METRONOME_TIMELINE_WIDTH,
    height: timelineHeight,
    color: guideColor,
    bright: show_guides && Boolean(window.PekoBrightGuides?.getTimelineBright?.()),
    drawVertical: (svg, dimensions) => {
      metronomeSvgTimeline.drawVerticalRuler(svg, {
        ...dimensions,
        title: 'BPM',
        titleY: getMetronomeTimelineTitleY(timelineHeight),
        ticks: vertical,
        color: guideColor
      });
    },
    drawHorizontal: (svg, dimensions) => {
      metronomeSvgTimeline.drawHorizontalRuler(svg, {
        ...dimensions,
        ticks: horizontal,
        color: guideColor
      });
    }
  });
  metronomeTimelineSvg.innerHTML = '';

  drawReferenceLines(timelineHeight);
  if (show_guides && metronomeTimelineRulers?.getVisible()) {
    metronomeSvgTimeline.drawTickExtensions(metronomeTimelineSvg, {
      width: METRONOME_TIMELINE_WIDTH, height: timelineHeight, horizontal, vertical, color: guideColor
    });
  }

  const { createPath, snapCoordinate } = metronomeSvgUtils;
  const regularBars = [];
  const accentedBars = [];
  const line = [];
  const bottom = snapCoordinate(timelineHeight);
  const visibleBeats = Math.min(beatHistory.length, Math.floor((METRONOME_TIMELINE_WIDTH - METRONOME_GRAPH_OFFSET) / 10));
  for (let i = 0; i < visibleBeats; i++) {
    const bpm = Number(beatHistory[i].bpm) || 0;
    const x = snapCoordinate(METRONOME_GRAPH_OFFSET + (i + 1) * 10);
    const y = snapCoordinate(timelineHeight - Math.min(timelineHeight, Math.max(0, bpm)));
    const bars = accentOn && i % beatsPerBar === 0 ? accentedBars : regularBars;
    bars.push(`M${x} ${y}V${bottom}`);
    line.push(`${i ? 'L' : 'M'}${x} ${y}`);
  }
  const addTrace = (commands, color, className) => {
    if (!commands.length) return;
    const path = createPath({ d: commands.join(' '), color });
    path.setAttribute('class', className);
    metronomeTimelineSvg.appendChild(path);
  };
  addTrace(regularBars, primaryColor, 'metronome-timeline-bars');
  addTrace(accentedBars, accentColor, 'metronome-timeline-bars');
  addTrace(line, primaryColor, 'metronome-timeline-line');

  if (showTimelinePlayhead && beatHistory.length > 0) {
    const playheadX = getMetronomeTimelinePlayheadX();
    metronomeTimelineSvg.appendChild(metronomeSvgUtils.createLine({
      x1: playheadX,
      y1: 0,
      x2: playheadX,
      y2: timelineHeight,
      color: getCssVariable('--white'),
      snap: false
    }));
  }

  if (isPlaying) {
    metronomeTimelineFollow?.followRatio(getMetronomeTimelinePlayheadRatio());
  }
}

function getMetronomeTimelinePlayheadX() {
  return Math.min(METRONOME_TIMELINE_WIDTH, METRONOME_GRAPH_OFFSET + Math.round(beatHistory.length * 10) + 0.5);
}

function getMetronomeTimelinePlayheadRatio() {
  return Math.max(0, Math.min(1, getMetronomeTimelinePlayheadX() / METRONOME_TIMELINE_WIDTH));
}

function drawReferenceLines(timelineHeight) {
  if (!show_guides) return;
  if (!metronomeTimelineSvg || !metronomeSvgUtils) return;

  const guideColor = window.PekoBrightGuides?.getTimelineGuideColor(getCssVariable('--grey1')) || getCssVariable('--grey1');
  const maxGuide = Math.floor(timelineHeight / 30) * 30;
  const guidesLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  guidesLayer.setAttribute('class', 'metronome-timeline-guides');
  metronomeTimelineSvg.appendChild(guidesLayer);

  if (window.PekoBrightGuides?.getTimelineBright()) {
    const boundary = metronomeTimelineRulers?.getVisible()
      ? [[METRONOME_TIMELINE_WIDTH, 0, METRONOME_TIMELINE_WIDTH, timelineHeight], [METRONOME_TIMELINE_WIDTH, timelineHeight, 0, timelineHeight]]
      : [[0, 0, METRONOME_TIMELINE_WIDTH, 0], [METRONOME_TIMELINE_WIDTH, 0, METRONOME_TIMELINE_WIDTH, timelineHeight], [METRONOME_TIMELINE_WIDTH, timelineHeight, 0, timelineHeight], [0, timelineHeight, 0, 0]];
    boundary.forEach(([x1, y1, x2, y2]) => {
      guidesLayer.appendChild(metronomeSvgUtils.createLine({ x1, y1, x2, y2, color: guideColor, snap: false }));
    });
  }

  if (metronomeTimelineRulers?.getVisible()) return;
  for (let bpm = 30; bpm <= maxGuide; bpm += 30) {
    const y = Math.floor(timelineHeight - Math.min(timelineHeight, bpm)) + 0.5;
    guidesLayer.appendChild(metronomeSvgUtils.createLine({
      x1: 0,
      y1: y,
      x2: METRONOME_TIMELINE_WIDTH,
      y2: y,
      color: guideColor,
      snap: false
    }));

  }
}

function getMetronomeTimelineVerticalTicks(timelineHeight) {
  const maxGuide = Math.floor(timelineHeight / 30) * 30;
  const ticks = [];
  for (let bpm = 30; bpm <= maxGuide; bpm += 30) {
    ticks.push({
      position: timelineHeight - Math.min(timelineHeight, bpm),
      label: bpm < maxGuide - 30 ? String(bpm) : ''
    });
  }
  return ticks;
}

function getMetronomeTimelineTitleY(timelineHeight) {
  const maxGuide = Math.floor(timelineHeight / 30) * 30;
  const topGuideY = Math.floor(timelineHeight - Math.min(timelineHeight, maxGuide)) + 0.5;
  return Math.min(timelineHeight - 8, topGuideY + 22);
}

function getMetronomeTimelineHorizontalTicks() {
  const beatsPerTick = 20;
  const ticks = [];
  for (let beat = 0; beat * beatsPerTick * 10 <= METRONOME_TIMELINE_WIDTH; beat++) {
    ticks.push({ position: beat * beatsPerTick * 10, label: String(beat * beatsPerTick) });
  }
  return ticks;
}

function toggleBlink() {
  metronomeToolContainer.classList.toggle('blink-bg');
}

function clearBlink() {
  metronomeToolContainer.classList.remove('blink-bg');
}

function updateSoundButton() {
  toggleSoundButton.classList.toggle('button-on', isSoundOn);
}

function updateBlinkButton() {
  toggleBlinkButton.classList.toggle('button-on', isBlinkOn);
}

function updateTimelineControlButtons() {
  if (playheadButton) {
    playheadButton.classList.toggle('button-on', showTimelinePlayhead);
    playheadButton.setAttribute('aria-pressed', String(showTimelinePlayhead));
  }
  if (followButton) {
    followButton.classList.toggle('button-on', followTimeline);
    followButton.setAttribute('aria-pressed', String(followTimeline));
  }
}

function captureMetronomeRhythm() {
  return {
    bpm: Number(tempoBend.getOriginal() ?? getValidatedBPM() ?? lastValidBPM),
    signature: getSignatureLabel(),
    beat: beatSoundSelect.value || window.getDefaultBeatSound?.() || 'click',
    accent: accentOn,
    mutedBeats: [...mutedBeatIndexes].sort((a, b) => a - b)
  };
}

function recallMetronomeRhythm(rhythm, play = isPlaying) {
  stopMetronome();
  finishTempoBend();
  signatureSelect.value = rhythm.signature;
  beatSoundSelect.value = rhythm.beat;
  accentOn = rhythm.accent;
  mutedBeatIndexes = new Set(rhythm.mutedBeats);
  normalizeMutedBeatIndexes();
  playlistDownbeat = true;
  updateBPM(rhythm.bpm, false);
  window.syncControlMenuKnob?.(signatureSelect);
  window.syncControlMenuKnob?.(beatSoundSelect);
  updateToggleButtons();
  redrawTimeline();
  saveSettings();
  if (play) return startMetronome();
}

function saveSettings() {
  localStorage.setItem('metronome.bpm', tempoBend.getOriginal() ?? bpmInput.value);
  localStorage.setItem('metronome.sound_on', JSON.stringify(isSoundOn));
  localStorage.setItem('metronome.blink_on', JSON.stringify(isBlinkOn));
  localStorage.setItem('metronome.volume', String(soundVolume));
  localStorage.setItem('metronome.signature', getSignatureLabel());
  localStorage.setItem('metronome.accent_on', JSON.stringify(accentOn));
  localStorage.setItem('metronome.show_base_signature', JSON.stringify(showBaseSignature));
  localStorage.setItem('metronome.show_weight', JSON.stringify(showMetronomeWeight));
  saveMutedBeatSettings();
}

function loadSettings() {
  const savedBPM = localStorage.getItem('metronome.bpm');
  const savedSound = localStorage.getItem('metronome.sound_on');
  const savedBlink = localStorage.getItem('metronome.blink_on');
  const savedBend = localStorage.getItem('metronome.bend_on');
  const savedVolume = localStorage.getItem('metronome.volume');
  const savedPanel = localStorage.getItem("metronome.panel");
  const savedBeats = localStorage.getItem("metronome.beat_history");
  const savedGuides = localStorage.getItem('metronome.show_guides');
  const savedHaptic = localStorage.getItem('metronome.haptic');
  const savedShowBaseBpm = localStorage.getItem('metronome.show_base_bpm');
  const savedShowBaseTempi = localStorage.getItem('metronome.show_base_tempi');
  const savedShowBaseSignature = localStorage.getItem('metronome.show_base_signature');
  const savedShowPanelTempi = localStorage.getItem('metronome.show_panel_tempi');
  const savedSignature = localStorage.getItem('metronome.signature');
  const savedAccent = localStorage.getItem('metronome.accent_on');
  const savedMutedBeats = localStorage.getItem('metronome.muted_beats');
  const savedWeight = localStorage.getItem('metronome.show_weight');
  const savedEmulate = localStorage.getItem('metronome.emulate_pendulum');
  const savedTimelinePlayhead = localStorage.getItem('metronome.timeline_playhead');
  const savedTimelineFollow = localStorage.getItem('metronome.timeline_follow');
  const hasSavedBaseMode = savedShowBaseBpm !== null || savedShowBaseTempi !== null || savedShowBaseSignature !== null;

  const globalBPM = parseFloat(localStorage.getItem('global.default_bpm'));
  if (!isNaN(globalBPM)) {
    updateBPM(globalBPM, false);
  } else if (savedBPM !== null) {
    updateBPM(savedBPM, false);
  }
  if (savedSound !== null) isSoundOn = JSON.parse(savedSound);
  if (savedBlink !== null) isBlinkOn = JSON.parse(savedBlink);
  if (savedBend !== null) bendOn = JSON.parse(savedBend);
  tempoBend.setEnabled(bendOn);
  if (savedVolume !== null) soundVolume = Math.min(Math.max(parseInt(savedVolume, 10) || 0, 0), 100);
  if (savedGuides !== null) {
    show_guides = JSON.parse(savedGuides);
  } else {
    show_guides = localStorage.getItem('global.guides') !== 'false';
  }
  if (savedHaptic !== null) {
    hapticMode = JSON.parse(savedHaptic);
  } else {
    hapticMode = localStorage.getItem('global.haptics') === 'true';
  }
  if (savedShowBaseBpm !== null) {
    showBaseBpm = JSON.parse(savedShowBaseBpm);
  }
  if (savedShowBaseTempi !== null) {
    showBaseTempi = JSON.parse(savedShowBaseTempi);
  }
  if (savedShowBaseSignature !== null) {
    showBaseSignature = JSON.parse(savedShowBaseSignature);
  }
  if (savedShowPanelTempi !== null) {
    showPanelTempi = JSON.parse(savedShowPanelTempi);
  }
  const savedPanelView = localStorage.getItem('metronome.panel_view');
  if (['beats', 'tempi', 'playlist'].includes(savedPanelView)) {
    showPanelPlaylist = savedPanelView === 'playlist';
    showPanelTempi = savedPanelView === 'tempi';
  }
  if (savedAccent !== null) {
    accentOn = JSON.parse(savedAccent);
  }
  if (savedWeight !== null) {
    showMetronomeWeight = JSON.parse(savedWeight);
  }
  if (savedEmulate !== null) {
    emulatePendulum = JSON.parse(savedEmulate);
  }
  if (savedTimelinePlayhead !== null) {
    showTimelinePlayhead = savedTimelinePlayhead === 'true';
  }
  if (savedTimelineFollow !== null) {
    followTimeline = savedTimelineFollow === 'true';
  }
  if (savedSignature !== null && signatureSelect) {
    signatureSelect.value = savedSignature;
    window.syncControlMenuKnob?.(signatureSelect);
  }
  if (savedMutedBeats !== null) {
    try {
      const parsedMutedBeats = JSON.parse(savedMutedBeats);
      if (Array.isArray(parsedMutedBeats)) {
        mutedBeatIndexes = new Set(parsedMutedBeats.filter((index) => Number.isInteger(index)));
      }
    } catch (_) {
      mutedBeatIndexes = new Set();
    }
    normalizeMutedBeatIndexes(false);
  }
  if (savedPanel) {
    beatsPanelText = savedPanel;
  }
  if (savedBeats) {
    try {
      const history = JSON.parse(savedBeats);
      if (Array.isArray(history)) {
        beatHistory = history.filter(beat => Number.isFinite(beat?.bpm));
        beatCount = beatHistory.length;
      }
    } catch (_) {
      // Ignore unreadable history rather than preventing playback.
    }
  }

  normalizeBaseInfoState(hasSavedBaseMode);

  redrawTimeline();

  updateSoundButton();
  updateBlinkButton();
  updateTimelineControlButtons();
  if (volumeSlider) {
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
  }
  btnGuides.classList.toggle('button-on', show_guides);
  btnGuides.setAttribute('aria-pressed', String(show_guides));
  btnHaptic.classList.toggle('button-on', hapticMode);
  updateToggleButtons();
  renderPanelView();
  updateBaseText();
  updateBaseSignatureCircles();
  updateMetronomeWeight();
  if (!isBlinkOn) clearBlink();
}

function setupMetronomeTimelineFollow() {
  if (!metronomeTimelineScroll || !metronomeSvgTimeline?.createFollowController) return;

  metronomeTimelineFollow?.destroy();
  metronomeTimelineFollow = metronomeSvgTimeline.createFollowController({
    scrollElement: metronomeTimelineScroll,
    onEnabledChange: (enabled) => {
      followTimeline = enabled;
      localStorage.setItem('metronome.timeline_follow', String(followTimeline));
      updateTimelineControlButtons();
    }
  });
  metronomeTimelineFollow.setEnabled(followTimeline);
}

btnGuides.addEventListener('click', () => {
  show_guides = !show_guides;
  btnGuides.classList.toggle('button-on', show_guides);
  btnGuides.setAttribute('aria-pressed', String(show_guides));
  localStorage.setItem('metronome.show_guides', show_guides);
  redrawTimeline();
});

btnHaptic.addEventListener('click', () => {
  hapticMode = !hapticMode;
  btnHaptic.classList.toggle('button-on', hapticMode);
  localStorage.setItem('metronome.haptic', hapticMode);
});

if (baseBpmButton) {
  baseBpmButton.addEventListener('click', () => {
    setBaseInfoMode(showBaseBpm ? 'none' : 'bpm');
  });
}

if (baseTempiButton) {
  baseTempiButton.addEventListener('click', () => {
    setBaseInfoMode(showBaseTempi ? 'none' : 'tempi');
  });
}

if (baseSignatureButton) {
  baseSignatureButton.addEventListener('click', () => {
    setBaseInfoMode(showBaseSignature ? 'none' : 'signature');
  });
}

if (baseWeightButton) {
  baseWeightButton.addEventListener('click', () => {
    showMetronomeWeight = !showMetronomeWeight;
    saveSettings();
    updateToggleButtons();
    updateMetronomeWeight();
  });
}

if (baseEmulateButton) {
  baseEmulateButton.addEventListener('click', () => {
    emulatePendulum = !emulatePendulum;
    localStorage.setItem('metronome.emulate_pendulum', JSON.stringify(emulatePendulum));
    updateToggleButtons();
  });
}

if (toggleAccentButton) {
  toggleAccentButton.addEventListener('click', () => {
    accentOn = !accentOn;
    localStorage.setItem('metronome.accent_on', JSON.stringify(accentOn));
    updateToggleButtons();
    redrawTimeline();
  });
}

if (signatureSelect) {
  signatureSelect.addEventListener('change', () => {
    beatInBar = -1;
    normalizeMutedBeatIndexes(true);
    saveSettings();
    updateBaseSignatureCircles();
  });
}

function setMetronomePanelView(mode) {
  showPanelTempi = mode === 'tempi';
  showPanelPlaylist = mode === 'playlist';
  localStorage.setItem('metronome.show_panel_tempi', JSON.stringify(showPanelTempi));
  localStorage.setItem('metronome.panel_view', mode);
  updateToggleButtons();
  metronomeText.scrollTop = 0;
  renderPanelView();
}

panelBeatsButton?.addEventListener('click', () => setMetronomePanelView('beats'));
panelTempiButton?.addEventListener('click', () => setMetronomePanelView('tempi'));
panelPlaylistButton?.addEventListener('click', () => setMetronomePanelView('playlist'));

if (stopButton) {
  stopButton.addEventListener('click', () => {
    stopMetronome();
    clearBeatSessionData();
  });
}

const setDefaultBpmButton = document.getElementById('set-default-bpm-button');
if (setDefaultBpmButton) {
  setDefaultBpmButton.addEventListener('click', () => {
    const bpm = getValidatedBPM();
    const defaultBpmInput = document.getElementById('default_bpm');
    if (bpm === null || !defaultBpmInput) return;
    defaultBpmInput.value = String(bpm);
    defaultBpmInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

resetButton.addEventListener('click', () => {
  stopMetronome();
  finishTempoBend();
  localStorage.removeItem('metronome.bpm');
  localStorage.removeItem('metronome.sound_on');
  localStorage.removeItem('metronome.blink_on');
  localStorage.removeItem('metronome.bend_on');
  localStorage.removeItem('metronome.volume');
  localStorage.removeItem("metronome.panel");
  localStorage.removeItem("metronome.beat_history");
  localStorage.removeItem('metronome.show_guides');
  localStorage.removeItem('metronome.instrument_guides');
  localStorage.removeItem('metronome.instrument_bright');
  localStorage.removeItem('metronome.haptic');
  localStorage.removeItem('metronome.show_base_bpm');
  localStorage.removeItem('metronome.show_base_tempi');
  localStorage.removeItem('metronome.show_base_signature');
  localStorage.removeItem('metronome.show_panel_tempi');
  localStorage.removeItem('metronome.panel_view');
  localStorage.removeItem('metronome.signature');
  localStorage.removeItem('metronome.accent_on');
  localStorage.removeItem('metronome.muted_beats');
  localStorage.removeItem('metronome.show_weight');
  localStorage.removeItem('metronome.emulate_pendulum');
  localStorage.removeItem('metronome.rulers');
  localStorage.removeItem('metronome.timeline_playhead');
  localStorage.removeItem('metronome.timeline_follow');

  isSoundOn = true;
  isBlinkOn = false;
  bendOn = false;
  tempoBend.setEnabled(false);
  show_guides = window.PekoGuides?.getGlobal?.() ?? (localStorage.getItem('global.guides') !== 'false');
  hapticMode = false;
  accentOn = true;
  showBaseBpm = false;
  showBaseTempi = false;
  showBaseSignature = true;
  showMetronomeWeight = true;
  emulatePendulum = true;
  showPanelTempi = false;
  showPanelPlaylist = false;
  showTimelinePlayhead = true;
  followTimeline = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  mutedBeatIndexes = new Set();
  soundVolume = 100;
  beatSoundSelect.value = window.getDefaultBeatSound?.() || 'click';
  window.syncControlMenuKnob?.(beatSoundSelect);
  if (signatureSelect) {
    signatureSelect.value = '4/4';
    window.syncControlMenuKnob?.(signatureSelect);
  }
  pendulumDirection = -30;
  updateBPM(120);
  updateMasterSoundOutput();
  updateSoundButton();
  updateBlinkButton();
  metronomeTimelineFollow?.setEnabled(followTimeline);
  updateTimelineControlButtons();
  if (volumeSlider) {
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
  }
  btnGuides.classList.toggle('button-on', show_guides);
  btnGuides.setAttribute('aria-pressed', String(show_guides));
  btnHaptic.classList.remove('button-on');
  updateToggleButtons();
  updateInstrumentGuides(false);
  window.PekoBrightGuides?.resetTimelineBright?.();
  metronomeTimelineRulers?.setVisible(window.PekoRulers?.getGlobal?.() ?? (localStorage.getItem('global.rulers') !== 'false'), false);
  window.PekoGuides?.syncPageRegistry?.();
  clearBeatSessionData();
  updateBaseText();
});

togglePlayButton.addEventListener('click', () => {
  isPlaying ? stopMetronome() : startMetronome();
});
toggleSoundButton.addEventListener('click', () => {
  isSoundOn = !isSoundOn;
  updateSoundButton();
  if (audioContext.state === 'suspended') {
    audioContext.resume().catch(() => {
      // Resume is best-effort; the next gesture can retry.
    });
  }
  updateMasterSoundOutput();
  saveSettings();
});
toggleBlinkButton.addEventListener('click', () => {
  isBlinkOn = !isBlinkOn;
  updateBlinkButton();
  if (!isBlinkOn) clearBlink();
  saveSettings();
});
if (playheadButton) {
  playheadButton.addEventListener('click', () => {
    showTimelinePlayhead = !showTimelinePlayhead;
    localStorage.setItem('metronome.timeline_playhead', String(showTimelinePlayhead));
    updateTimelineControlButtons();
    redrawTimeline();
  });
}
if (followButton) {
  followButton.addEventListener('click', () => {
    followTimeline = !followTimeline;
    metronomeTimelineFollow?.setEnabled(followTimeline);
    if (followTimeline) {
      metronomeTimelineFollow?.centerRatio(getMetronomeTimelinePlayheadRatio());
    }
    localStorage.setItem('metronome.timeline_follow', String(followTimeline));
    updateTimelineControlButtons();
  });
}
bpmInput.addEventListener('input', () => updateBPM(bpmInput.value));
bpmInput.addEventListener('blur', () => {
  if (getValidatedBPM() === null) updateBPM(lastValidBPM);
});

function finishTempoBend() {
  tempoBend.finish();
}

const tempoBend = window.createTempoBend({
  slider: bpmSlider,
  getValue: () => bpmInput.value,
  restoreValue: (value) => updateBPM(value)
});

bendButton.addEventListener('click', () => {
  bendOn = !bendOn;
  tempoBend.setEnabled(bendOn);
  localStorage.setItem('metronome.bend_on', JSON.stringify(bendOn));
  updateToggleButtons();
});

bpmSlider.addEventListener('input', () => updateBPM(bpmSlider.value, tempoBend.getOriginal() === null));
volumeSlider.addEventListener('input', () => updateVolume(volumeSlider.value));
halfButton.addEventListener('click', () => {
  const newBPM = Math.max(minBPM, bpmInput.value / 2);
  updateBPM(newBPM);
});
doubleButton.addEventListener('click', () => {
  const newBPM = Math.min(maxBPM, bpmInput.value * 2);
  updateBPM(newBPM);
});
copyButton.addEventListener("click", () => {
  const data = metronomeText.value.trim();
  if (data.length === 0) return;
  navigator.clipboard.writeText(data);
});

// Increase/Decrease button logic
let increaseInterval = null;
let decreaseInterval = null;
let volumeIncreaseInterval = null;
let volumeDecreaseInterval = null;

function increaseBPM() {
  const bpm = Math.min(maxBPM, parseInt(bpmInput.value) + 1);
  updateBPM(bpm);
}

function decreaseBPM() {
  const bpm = Math.max(minBPM, parseInt(bpmInput.value) - 1);
  updateBPM(bpm);
}

function increaseVolume() {
  updateVolume(soundVolume + 1);
}

function decreaseVolume() {
  updateVolume(soundVolume - 1);
}

function startHoldIncrease() {
  increaseBPM();
  increaseInterval = setInterval(increaseBPM, 100);
}

function stopHoldIncrease() {
  clearInterval(increaseInterval);
}

function startHoldDecrease() {
  decreaseBPM();
  decreaseInterval = setInterval(decreaseBPM, 100);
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
  let activePointerId = null;

  const stop = (event) => {
    if (activePointerId === null) return;
    if (event && event.pointerId !== activePointerId) return;
    if (event && typeof element.releasePointerCapture === 'function') {
      try {
        element.releasePointerCapture(activePointerId);
      } catch (_) {}
    }
    activePointerId = null;
    stopFn();
  };

  element.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    activePointerId = e.pointerId;
    if (typeof element.setPointerCapture === 'function') {
      try {
        element.setPointerCapture(activePointerId);
      } catch (_) {}
    }
    startFn();
  });

  element.addEventListener('pointerup', stop);
  element.addEventListener('pointercancel', stop);

  element.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    activateFn();
  });
}

tempoBend.bindHold(startHoldIncrease, stopHoldIncrease, increaseBPM, increaseButton);
tempoBend.bindHold(startHoldDecrease, stopHoldDecrease, decreaseBPM, decreaseButton);
handleHold(startHoldVolumeIncrease, stopHoldVolumeIncrease, increaseVolume, volumeIncreaseButton);
handleHold(startHoldVolumeDecrease, stopHoldVolumeDecrease, decreaseVolume, volumeDecreaseButton);

// Get CSS variables

function getCssVariable(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

loadSettings();
setupMetronomeTimelineFollow();

window.addEventListener('pekosoft:global-defaults-change', (event) => {
  const defaults = event.detail;
  if (!defaults || !['bpm', 'all'].includes(defaults.changed)) return;
  const bpm = defaults.bpm;
  if (Number.isFinite(bpm)) {
    finishTempoBend();
    updateBPM(bpm, false);
  }
});

if (metronomeTimelineSvg && metronomeSvgTimeline?.observeResize) {
  disconnectMetronomeTimelineResize = metronomeSvgTimeline.observeResize({
    svg: metronomeTimelineSvg,
    container: metronomeTimelineContainer,
    onResize: redrawTimeline
  });
}

// END OF FILE
