// Pekosoft Tuner
// pekosoft.net/js/tuner.js

const listenButton = document.getElementById('listen-button');
const holdButton = document.getElementById('hold-button');

const profileSelect = document.getElementById('profile-select');
const followButton = document.getElementById('follow-button');
const soundToggleButton = document.getElementById('sound-button');
const clearPanelButton = document.getElementById('clear-panel-button');
const resetButton = document.getElementById('reset-button');

const detectedNoteField = document.getElementById('detected-note-field');
const detectedHzField = document.getElementById('detected-hz-field');
const targetNoteField = document.getElementById('target-note-field');
const targetHzField = document.getElementById('target-hz-field');
const centsField = document.getElementById('cents-field');
const chromaticOctaveInput = document.getElementById('chromatic-octave-input');
const toneTypeSelect = document.getElementById('tone-type');

const detectedNoteLabel = document.getElementById('detected-note');
const detectedHzLabel = document.getElementById('detected-hz');
const centsReadout = document.getElementById('cents-readout');
const statusReadout = document.getElementById('status-readout');

const targetGrid = document.getElementById('target-grid');
const targetPlayButton = document.getElementById('target-play-button');
const targetNextButton = document.getElementById('target-next-button');
const tunerNeedle = document.getElementById('tuner-needle');

const volumeSlider = document.getElementById('volume-slider');
const volumeIncreaseButton = document.getElementById('volume-increase-button');
const volumeDecreaseButton = document.getElementById('volume-decrease-button');

const guidesButton = document.getElementById('guides-button');
window.addEventListener('pekosoft:timeline-bright-change', () => redrawTimeline());
const tunerTimelineSvg = document.getElementById('tuner-timeline-svg');
const tunerTimelineContainer = document.getElementById('timeline-container');
const tunerSvgUtils = window.PekoSvgUtils;
const tunerSvgTimeline = window.PekoSvgTimeline;
let disconnectTunerTimelineResize = null;
let tunerTimelineRulers = null;

const tunerText = document.getElementById('tuner-text');
const copyButton = document.getElementById('copy-button');
const panelClearButton = document.getElementById('panel-clear-button');

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const CHROMATIC_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const PROFILE_TEMPLATES = {
  chromatic: [],
  guitar: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
  bass: ['E1', 'A1', 'D2', 'G2'],
  ukulele: ['G4', 'C4', 'E4', 'A4'],
  violin: ['G3', 'D4', 'A4', 'E5'],
  viola: ['C3', 'G3', 'D4', 'A4'],
  cello: ['C2', 'G2', 'D3', 'A3'],
  mandolin: ['G3', 'D4', 'A4', 'E5'],
  banjo: ['G4', 'D3', 'G3', 'B3', 'D4']
};

const STORAGE = {
  profile: 'tuner.profile',
  followTarget: 'tuner.follow_target',
  chromaticOctave: 'tuner.chromatic_octave',
  toneType: 'tuner.tone_type',
  volume: 'tuner.volume',
  soundOn: 'tuner.sound_on',
  guides: 'tuner.show_guides',
  panel: 'tuner.panel',
  timeline: 'tuner.timeline'
};

const state = {
  profile: 'guitar',
  followTarget: true,
  hold: false,
  listening: false,
  detectedHz: 0,
  smoothedHz: 0,
  detectedMidi: null,
  detectedNote: '--',
  targetNote: '--',
  targetHz: 0,
  cents: 0,
  chromaticOctave: 4,
  chromaticIndex: -1,
  selectedIndex: Object.fromEntries(
    Object.keys(PROFILE_TEMPLATES)
      .filter((profile) => profile !== 'chromatic')
      .map((profile) => [profile, -1])
  ),
  toneType: 'sine',
  volume: 30,
  soundOn: true,
  showGuides: true,
  timeline: [],
  lastTimelineTs: 0,
  lastPanelTs: 0,
  rafId: 0
};

let audioContext = null;
let mediaStream = null;
let mediaSource = null;
let analyserNode = null;
let meterSinkGainNode = null;
let toneAnalyserNode = null;
let tonePreAnalyser = null;
let toneVolumeGain = null;
let toneOutputGainNode = null;
let timeDomainBuffer = null;
let targetToneVoice = null;
let targetToneRunning = false;
let targetSequenceRunning = false;
let targetSequenceTimer = null;
let targetToneFrequency = 0;
let targetToneRequest = 0;

const TARGET_TONE_FADE_SEC = 0.02;
const TARGET_NOTE_DURATION_MS = 10000;

const TUNER_TIMELINE_WIDTH = 4096;
const TUNER_TIMELINE_MIN_HEIGHT = 256;
const TIMELINE_SAMPLE_MIN_MS = 120;
const TIMELINE_MAX_POINTS = 404;
const TIMELINE_MIN_DURATION_SECONDS = 50;

function getA4Hz() {
  const savedA4 = parseFloat(localStorage.getItem('global.a4_hz'));
  return Number.isFinite(savedA4) && savedA4 > 0 ? savedA4 : 440;
}

function normalizeToneType(value) {
  const allowed = ['sine', 'square', 'sawtooth', 'triangle', 'piano'];
  return allowed.includes(value) ? value : 'sine';
}

function parseNoteName(noteName) {
  const match = /^([A-G](?:#)?)(-?\d+)$/.exec(noteName);
  if (!match) return null;
  const notePart = match[1];
  const octave = parseInt(match[2], 10);
  const noteIndex = NOTE_NAMES.indexOf(notePart);
  if (noteIndex < 0 || !Number.isFinite(octave)) return null;
  const midi = (octave + 1) * 12 + noteIndex;
  const hz = midiToFrequency(midi);
  return { noteName, midi, hz };
}

function midiToFrequency(midi) {
  return getA4Hz() * Math.pow(2, (midi - 69) / 12);
}

function frequencyToMidi(frequency) {
  return 69 + 12 * Math.log2(frequency / getA4Hz());
}

function midiToNoteName(midiValue) {
  const rounded = Math.round(midiValue);
  const note = NOTE_NAMES[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  return `${note}${octave}`;
}

function getProfileTargets(profile) {
  if (profile === 'chromatic') {
    return CHROMATIC_NAMES.map((noteName, index) => {
      const midi = (state.chromaticOctave + 1) * 12 + index;
      return {
        noteName: `${noteName}${state.chromaticOctave}`,
        midi,
        hz: midiToFrequency(midi)
      };
    });
  }

  return PROFILE_TEMPLATES[profile]
    .map(parseNoteName)
    .filter(Boolean);
}

function getCurrentSelectedIndex() {
  if (state.profile === 'chromatic') return state.chromaticIndex;
  const selectedIndex = state.selectedIndex[state.profile];
  return Number.isInteger(selectedIndex) ? selectedIndex : -1;
}

function setCurrentSelectedIndex(index) {
  if (state.profile === 'chromatic') {
    state.chromaticIndex = index;
    return;
  }
  state.selectedIndex[state.profile] = index;
}

function getCurrentTarget() {
  const targets = getProfileTargets(state.profile);
  const selectedIndex = getCurrentSelectedIndex();
  if (!targets.length || selectedIndex === -1) return null;
  const index = Math.max(0, Math.min(selectedIndex, targets.length - 1));
  return targets[index];
}

function updateCurrentTarget() {
  const target = getCurrentTarget();
  if (!target) {
    state.targetNote = '--';
    state.targetHz = 0;
    return;
  }

  state.targetNote = target.noteName;
  state.targetHz = target.hz;

  if (targetToneRunning && targetToneVoice) {
    replaceTargetTone(target);
  }
}

function findNearestTargetIndexByMidi(targets, midi) {
  if (!targets.length || !Number.isFinite(midi)) return 0;

  let nearestIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (let i = 0; i < targets.length; i++) {
    const distance = Math.abs(targets[i].midi - midi);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = i;
    }
  }

  return nearestIndex;
}

function renderTargetButtons() {
  const targets = getProfileTargets(state.profile);
  targetGrid.querySelectorAll('.tuner-target-button').forEach(button => button.remove());

  const showButtonText = document.body.classList.contains('show-button-text');

  targets.forEach((target, index) => {
    const button = document.createElement('button');
    button.className = showButtonText ? 'tuner-target-button' : 'square tuner-target-button';
    button.title = `Set target to ${target.noteName}`;

    button.innerHTML = `<svg class="icons"><use href="/icons.svg#letter_${target.noteName[0].toLowerCase()}" /></svg><span class="button-text">${target.noteName}</span>`;
    button.addEventListener('click', () => {
      const deselect = !targetSequenceRunning && index === getCurrentSelectedIndex();
      if (targetSequenceRunning) stopTargetSequence();
      selectTarget(deselect ? -1 : index);
    });

    targetGrid.insertBefore(button, targetPlayButton);
  });

  updateTargetSelection();
}

// Toggle which target button looks selected, without rebuilding the button set
function updateTargetSelection() {
  const selectedIndex = getCurrentSelectedIndex();
  targetGrid.querySelectorAll('.tuner-target-button').forEach((button, index) => {
    const selected = index === selectedIndex;
    button.classList.toggle('button-on', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}

function selectTarget(index) {
  setCurrentSelectedIndex(index);
  state.followTarget = false;
  updateFollowButton();
  updateCurrentTarget();
  if (index === -1) stopTargetTone();
  else startTargetTone();

  saveSettings();
  updateTargetSelection();
  syncReadout();
  scheduleNextTarget();
}

function updateTargetPlayButton() {
  targetPlayButton.classList.toggle('button-on', targetSequenceRunning);
  targetPlayButton.setAttribute('aria-pressed', String(targetSequenceRunning));
}

function scheduleNextTarget() {
  clearTimeout(targetSequenceTimer);
  targetSequenceTimer = targetSequenceRunning
    ? setTimeout(selectNextTarget, TARGET_NOTE_DURATION_MS)
    : null;
}

function stopTargetSequence() {
  targetSequenceRunning = false;
  scheduleNextTarget();
  updateTargetPlayButton();
}

function toggleTargetSequence() {
  if (targetSequenceRunning) {
    stopTargetSequence();
    return;
  }

  targetSequenceRunning = true;
  updateTargetPlayButton();
  selectTarget(Math.max(0, getCurrentSelectedIndex()));
}

function selectNextTarget() {
  const count = getProfileTargets(state.profile).length;
  if (count) selectTarget((getCurrentSelectedIndex() + 1) % count);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function setNeedleByCents(cents) {
  const clamped = clamp(cents, -50, 50);
  const ratio = (clamped + 50) / 100;
  const percent = ratio * 100;
  tunerNeedle.style.left = `calc(${percent}% - 1px)`;
}

function formatHz(value) {
  if (!Number.isFinite(value) || value <= 0) return '0.000';
  return value.toFixed(3);
}

function formatCents(value) {
  if (!Number.isFinite(value)) return '0.0';
  return value.toFixed(1);
}

function setStatus(text) {
  statusReadout.textContent = text;
}

function syncReadout() {
  if (profileSelect) {
    profileSelect.value = state.profile;
  }

  detectedNoteLabel.textContent = state.detectedNote;
  detectedHzLabel.textContent = `${formatHz(state.smoothedHz)} HZ`;
  centsReadout.textContent = `${formatCents(state.cents)} cents`;

  detectedNoteField.value = state.detectedNote;
  detectedHzField.value = formatHz(state.smoothedHz);
  targetNoteField.value = state.targetNote;
  targetHzField.value = formatHz(state.targetHz);
  centsField.value = formatCents(state.cents);

  setNeedleByCents(state.cents);
}

function updateProfileSelect() {
  if (!profileSelect) return;
  profileSelect.value = state.profile;
  window.syncControlMenuKnob?.(profileSelect);
}

function updateFollowButton() {
  followButton.classList.toggle('button-on', state.followTarget);
}

function updateGuidesButton() {
  guidesButton.classList.toggle('button-on', state.showGuides);
}

function updateHoldButton() {
  holdButton.classList.toggle('button-on', state.hold);
}

function updateListenButton() {
  listenButton.classList.toggle('button-on', state.listening);
}

function getTunerTimelineHeight() {
  if (!tunerTimelineSvg) return TUNER_TIMELINE_MIN_HEIGHT;
  return document.getElementById('tuner-timeline-scroll')?.clientHeight || TUNER_TIMELINE_MIN_HEIGHT;
}

function centsToTimelineY(cents, height) {
  // Keep the extreme values visible, including the entire 1 px trace.
  return Math.max(0.5, Math.min(height - 0.5, height * (50 - clamp(cents, -50, 50)) / 100));
}

function getTimelineGeometry(entries, width, height) {
  const timed = entries.filter(entry => Number.isFinite(entry.timestampMs)).sort((a, b) => a.timestampMs - b.timestampMs);
  // Earlier versions stored only cents. Keep that history visible until a
  // timestamped measurement arrives; do not label an invented time scale.
  const legacy = !timed.length && entries.length > 0;
  const samples = legacy ? entries : timed;
  const origin = timed[0]?.timestampMs ?? 0;
  const elapsedSeconds = ((timed.at(-1)?.timestampMs ?? origin) - origin) / 1000;
  const minDuration = TIMELINE_MIN_DURATION_SECONDS;
  const duration = Math.max(minDuration, Math.ceil(elapsedSeconds / 5) * 5);
  const stepSize = 10 ** Math.floor(Math.log10(Math.max(1, duration / 50)));
  const step = [stepSize, 2 * stepSize, 5 * stepSize, 10 * stepSize]
    .find(value => duration / value <= 50) ?? 1;
  const timeTicks = [];
  if (!legacy) {
    for (let second = 0; second <= duration; second += step) {
      const end = second === duration;
      timeTicks.push({
        position: second === 0 ? 0.01 : width * second / duration,
        label: second + 's',
        labelPosition: end ? 'before' : 'after',
        drawLine: second !== 0 && !end
      });
    }
  }
  const centsTicks = [50, 25, 0, -25, -50].map(cents => ({
    position: height * (50 - cents) / 100,
    label: cents > 0 ? '+' + cents : String(cents),
    labelPosition: cents === 50 ? 'below' : 'above',
    drawLine: cents !== 50 && cents !== -50
  }));
  const points = samples.map((entry, index) => ({
    x: Math.max(0.5, Math.min(width - 0.5, legacy
      ? width * index / TIMELINE_MAX_POINTS
      : width * (entry.timestampMs - origin) / (duration * 1000))),
    y: centsToTimelineY(entry.cents, height),
    // A gap should not look like continuous pitch measurement.
    move: index === 0 || (!legacy && entry.timestampMs - samples[index - 1].timestampMs > 1000)
  }));
  return { timeTicks, centsTicks, points, legacy };
}

function redrawTimeline() {
  if (!tunerTimelineSvg || !tunerSvgUtils || !tunerSvgTimeline) return;
  const height = getTunerTimelineHeight();
  const width = TUNER_TIMELINE_WIDTH;
  const bright = window.PekoBrightGuides?.getTimelineBright() ?? false;
  const color = getCssVariable(bright ? '--white' : '--grey1');
  const rulersVisible = tunerTimelineRulers?.getVisible();
  const {timeTicks, centsTicks, points, legacy} = getTimelineGeometry(state.timeline, width, height);
  tunerSvgTimeline.setViewBox({ svg: tunerTimelineSvg, width, height });
  tunerTimelineSvg.replaceChildren();
  tunerTimelineRulers?.render({
    width, height, color, bright, cornerTitle: 'Cents',
    drawVertical: (svg, dimensions) => tunerSvgTimeline.drawVerticalRuler(svg, {
      ...dimensions, color, ticks: centsTicks
    }),
    drawHorizontal: (svg, dimensions) => tunerSvgTimeline.drawHorizontalRuler(svg, {
      ...dimensions, color, ticks: timeTicks
    })
  });

  const guidesLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  guidesLayer.setAttribute('class', 'tuner-timeline-guides');
  tunerTimelineSvg.appendChild(guidesLayer);

  if (state.showGuides) {
    tunerSvgTimeline.drawTickExtensions(guidesLayer, {
      width, height, color, horizontal: timeTicks, vertical: centsTicks
    });
  }
  if (bright) {
    const inset = tunerSvgTimeline.getGuideStrokeWidth() / 2;
    const left = inset, top = inset, right = width - inset, bottom = height - inset;
    const edges = [[right, top, right, bottom], [left, bottom, right, bottom]];
    if (!rulersVisible) edges.push([left, top, right, top], [left, top, left, bottom]);
    edges.forEach(([x1, y1, x2, y2]) => guidesLayer.appendChild(tunerSvgUtils.createLine({
      x1, y1, x2, y2, color, snap: false, width: inset * 2
    })));
  }
  if (legacy && rulersVisible) {
    const ruler = document.getElementById('tuner-timeline-horizontal-ruler');
    ruler?.appendChild(tunerSvgUtils.createText({
      x: 8, y: 16, text: 'Untimed history', color, size: 12, anchor: 'start'
    }));
  }
  if (!points.length) return;
  // Give isolated measurements a visible short trace, without bridging gaps.
  const d = points.map((point, index) => {
    const pair = point.x.toFixed(2) + ' ' + point.y.toFixed(2);
    const isolated = point.move && (!points[index + 1] || points[index + 1].move);
    return isolated ? 'M ' + pair + ' l 1 0' : (point.move ? 'M ' : 'L ') + pair;
  }).join(' ');
  tunerTimelineSvg.appendChild(tunerSvgUtils.createPath({
    d, stroke: getCssVariable('--color1'), fill: 'none', width: 1
  }));
}

function addTimelinePoint(cents, nowMs) {
  if (!Number.isFinite(cents) || !Number.isFinite(nowMs)) return;
  if (state.lastTimelineTs && nowMs - state.lastTimelineTs < TIMELINE_SAMPLE_MIN_MS) return;
  state.lastTimelineTs = nowMs;
  // Combine the monotonic sampling clock with its time origin so timing
  // survives reloads and does not depend on the detection cadence.
  const timestampMs = performance.timeOrigin + nowMs;
  state.timeline.push({ cents: clamp(cents, -50, 50), timestampMs });
  if (state.timeline.length > TIMELINE_MAX_POINTS) state.timeline.shift();
  redrawTimeline();
}

function getCssVariable(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function appendPanelLine(text) {
  if (!text) return;
  tunerText.value += `${text}\n`;
  tunerText.scrollTop = tunerText.scrollHeight;
  localStorage.setItem(STORAGE.panel, tunerText.value);
}

function logDetection(nowMs) {
  if (nowMs - state.lastPanelTs < 1000) return;
  state.lastPanelTs = nowMs;

  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const mmm = String(now.getMilliseconds()).padStart(3, '0');

  localStorage.setItem(STORAGE.timeline, JSON.stringify(state.timeline));
  appendPanelLine(`[${hh}:${mm}:${ss}.${mmm}] Note: ${state.detectedNote} | HZ: ${formatHz(state.smoothedHz)} | Target: ${state.targetNote} | Cents: ${formatCents(state.cents)}`);
}

function autoCorrelatePitch(buffer, sampleRate) {
  const size = buffer.length;

  let rms = 0;
  for (let i = 0; i < size; i++) {
    const value = buffer[i];
    rms += value * value;
  }
  rms = Math.sqrt(rms / size);

  if (rms < 0.012) {
    return -1;
  }

  let r1 = 0;
  let r2 = size - 1;
  const threshold = 0.2;

  for (let i = 0; i < size / 2; i++) {
    if (Math.abs(buffer[i]) < threshold) {
      r1 = i;
      break;
    }
  }

  for (let i = 1; i < size / 2; i++) {
    if (Math.abs(buffer[size - i]) < threshold) {
      r2 = size - i;
      break;
    }
  }

  const sliced = buffer.slice(r1, r2);
  const newSize = sliced.length;
  const correlations = new Array(newSize).fill(0);

  for (let lag = 0; lag < newSize; lag++) {
    let sum = 0;
    for (let i = 0; i < newSize - lag; i++) {
      sum += sliced[i] * sliced[i + lag];
    }
    correlations[lag] = sum;
  }

  let dip = 0;
  while (dip < newSize - 1 && correlations[dip] > correlations[dip + 1]) {
    dip++;
  }

  let maxIndex = -1;
  let maxValue = -1;
  for (let i = dip; i < newSize; i++) {
    if (correlations[i] > maxValue) {
      maxValue = correlations[i];
      maxIndex = i;
    }
  }

  if (maxIndex <= 0) return -1;

  let refined = maxIndex;
  if (maxIndex > 0 && maxIndex < newSize - 1) {
    const x1 = correlations[maxIndex - 1];
    const x2 = correlations[maxIndex];
    const x3 = correlations[maxIndex + 1];
    const denom = x1 - 2 * x2 + x3;
    if (denom !== 0) {
      refined = maxIndex - (x3 - x1) / (2 * denom);
    }
  }

  const frequency = sampleRate / refined;
  if (!Number.isFinite(frequency) || frequency < 30 || frequency > 1500) {
    return -1;
  }

  return frequency;
}

function applyDetectedFrequency(frequency, nowMs) {
  if (!Number.isFinite(frequency) || frequency <= 0) return;

  if (state.smoothedHz <= 0) {
    state.smoothedHz = frequency;
  } else {
    state.smoothedHz = state.smoothedHz * 0.72 + frequency * 0.28;
  }

  const midi = frequencyToMidi(state.smoothedHz);
  const detectedNote = midiToNoteName(midi);

  state.detectedHz = frequency;
  state.detectedMidi = midi;
  state.detectedNote = detectedNote;

  const targets = getProfileTargets(state.profile);
  if (state.followTarget && targets.length > 0) {
    const nearestIndex = findNearestTargetIndexByMidi(targets, midi);
    setCurrentSelectedIndex(nearestIndex);
    updateCurrentTarget();
    updateTargetSelection();
  }

  if (state.targetHz > 0) {
    state.cents = 1200 * Math.log2(state.smoothedHz / state.targetHz);
  } else {
    state.cents = 0;
  }

  syncReadout();
  addTimelinePoint(state.cents, nowMs);
  logDetection(nowMs);
}

async function ensureAudioContext() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    window.addEventListener('pekosoft:global-sound-change', updateToneOutputGain);
  }
  if (audioContext.state === 'suspended') {
    await audioContext.resume();
  }
}

function updateMetersSourceBridge() {
  if (!audioContext) {
    window.__pekosoftMetersSource = null;
    return;
  }

  if (state.listening && analyserNode) {
    window.__pekosoftMetersSource = {
      analyser: analyserNode,
      channelCount: 1,
      sampleRate: audioContext.sampleRate,
      isActive: () => state.listening,
      isStopped: () => !state.listening
    };
    return;
  }

  if (toneAnalyserNode) {
    window.__pekosoftMetersSource = {
      analyser: toneAnalyserNode,
      pre: { analyser: tonePreAnalyser, channelCount: 1 },
      channelCount: 1,
      sampleRate: audioContext.sampleRate,
      isActive: () => targetToneRunning,
      isStopped: () => !targetToneRunning
    };
    return;
  }

  window.__pekosoftMetersSource = null;
}

function cleanupMicGraph() {
  if (mediaSource) {
    try { mediaSource.disconnect(); } catch (error) { }
    mediaSource = null;
  }

  if (analyserNode) {
    try { analyserNode.disconnect(); } catch (error) { }
    analyserNode = null;
  }

  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
    mediaStream = null;
  }

  timeDomainBuffer = null;
  updateMetersSourceBridge();
}

function ensureMeterSinkNode() {
  if (!audioContext) return null;
  if (!meterSinkGainNode) {
    meterSinkGainNode = audioContext.createGain();
    meterSinkGainNode.gain.value = 0;
    meterSinkGainNode.connect(audioContext.destination);
  }
  return meterSinkGainNode;
}

function ensureToneMetersAnalyserNode() {
  if (!audioContext) return null;
  if (!toneAnalyserNode) {
    toneAnalyserNode = audioContext.createAnalyser();
    toneAnalyserNode.fftSize = 2048;
    toneAnalyserNode.smoothingTimeConstant = 0.15;
    tonePreAnalyser = audioContext.createAnalyser();
    tonePreAnalyser.fftSize = 2048;
    tonePreAnalyser.smoothingTimeConstant = 0.15;
    toneVolumeGain = audioContext.createGain();
    toneVolumeGain.gain.value = state.volume / 100;
    tonePreAnalyser.connect(toneVolumeGain);
    toneVolumeGain.connect(toneAnalyserNode);
    toneOutputGainNode = audioContext.createGain();
    toneAnalyserNode.connect(toneOutputGainNode);
    toneOutputGainNode.connect(window.getOutputDestination?.(audioContext) ?? audioContext.destination);
    updateToneOutputGain();
  }
  return tonePreAnalyser;
}

function updateToneOutputGain() {
  if (!toneOutputGainNode || !audioContext) return;
  const globalSoundOn = localStorage.getItem('global.sound') !== 'false';
  const now = audioContext.currentTime;
  toneOutputGainNode.gain.cancelScheduledValues(now);
  toneOutputGainNode.gain.setValueAtTime(state.soundOn && globalSoundOn ? 1 : 0, now);
}

function updateSoundToggleButton() {
  soundToggleButton?.classList.toggle('button-on', state.soundOn);
}

soundToggleButton?.addEventListener('click', () => {
  state.soundOn = !state.soundOn;
  updateSoundToggleButton();
  updateToneOutputGain();
  saveSettings();
});

async function startListening() {
  if (state.listening) return;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    setStatus('Mic API unavailable');
    return;
  }

  try {
    await ensureAudioContext();

    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
      }
    });

    mediaSource = audioContext.createMediaStreamSource(mediaStream);
    analyserNode = audioContext.createAnalyser();
    analyserNode.fftSize = 4096;
    analyserNode.smoothingTimeConstant = 0.15;

    mediaSource.connect(analyserNode);
    const sinkNode = ensureMeterSinkNode();
    if (sinkNode) {
      analyserNode.connect(sinkNode);
    }

    updateMetersSourceBridge();
    timeDomainBuffer = new Float32Array(analyserNode.fftSize);

    state.listening = true;
    updateListenButton();
    setStatus('Listening');

    schedulePitchFrame();
  } catch (error) {
    cleanupMicGraph();
    state.listening = false;
    updateListenButton();
    setStatus('Mic permission denied');
    console.error('Unable to start tuner microphone input:', error);
  }
}

function stopListening() {
  if (!state.listening) return;
  state.listening = false;
  updateListenButton();
  cleanupMicGraph();
  localStorage.setItem(STORAGE.timeline, JSON.stringify(state.timeline));
  setStatus('Mic off');
}

function schedulePitchFrame() {
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
  }
  state.rafId = requestAnimationFrame(processPitchFrame);
}

function processPitchFrame() {
  if (!state.listening || !analyserNode || !timeDomainBuffer) {
    state.rafId = 0;
    return;
  }

  analyserNode.getFloatTimeDomainData(timeDomainBuffer);
  const frequency = autoCorrelatePitch(timeDomainBuffer, audioContext.sampleRate);

  const nowMs = performance.now();

  if (!state.hold) {
    if (frequency > 0) {
      applyDetectedFrequency(frequency, nowMs);
      setStatus('Signal detected');
    } else {
      setStatus('Waiting for note');
    }
  }

  state.rafId = requestAnimationFrame(processPitchFrame);
}

function updateToneVolume() {
  if (!toneVolumeGain || !audioContext) return;

  const now = audioContext.currentTime;
  toneVolumeGain.gain.cancelScheduledValues(now);
  toneVolumeGain.gain.setTargetAtTime(state.volume / 100, now, 0.015);
}

function replaceTargetTone(target) {
  if (!target || (targetToneVoice?.tone === state.toneType && targetToneFrequency === target.hz)) return;

  const previousVoice = targetToneVoice;
  targetToneVoice = window.createSustainedToneVoice({
    audioContext,
    tone: state.toneType,
    frequency: target.hz,
    destinationNode: ensureToneMetersAnalyserNode(),
    standardGain: 1,
    attackSec: TARGET_TONE_FADE_SEC,
    pianoPeakGain: 1,
    pianoBodyGain: 0.5
  });
  targetToneFrequency = target.hz;
  releaseToneVoice(previousVoice);
}

function releaseToneVoice(voice) {
  if (!voice) return;
  window.releaseSustainedToneVoice({
    audioContext,
    voice,
    releaseSec: TARGET_TONE_FADE_SEC
  });
}

async function startTargetTone() {
  const request = ++targetToneRequest;
  try {
    await ensureAudioContext();
    const target = getCurrentTarget();
    if (request !== targetToneRequest || !target) return;

    replaceTargetTone(target);
    if (!targetToneRunning) {
      updateToneVolume();
      targetToneRunning = true;
      updateMetersSourceBridge();
    }
  } catch (error) {
    console.error('Unable to start tuner target tone:', error);
  }
}

function stopTargetTone() {
  targetToneRequest++;
  releaseToneVoice(targetToneVoice);
  targetToneVoice = null;
  targetToneRunning = false;
  updateMetersSourceBridge();
}

function setProfile(profileName) {
  if (!PROFILE_TEMPLATES[profileName]) return;

  stopTargetTone();
  state.profile = profileName;
  updateProfileSelect();

  if (profileName !== 'chromatic') {
    chromaticOctaveInput.disabled = true;
  } else {
    chromaticOctaveInput.disabled = false;
  }

  if (targetSequenceRunning) selectTarget(Math.max(0, getCurrentSelectedIndex()));
  else {
    updateCurrentTarget();
    syncReadout();
    saveSettings();
  }
  renderTargetButtons();
}

function saveSettings() {
  localStorage.setItem(STORAGE.profile, state.profile);
  localStorage.setItem(STORAGE.followTarget, String(state.followTarget));
  localStorage.setItem(STORAGE.chromaticOctave, String(state.chromaticOctave));
  localStorage.setItem(STORAGE.toneType, state.toneType);
  localStorage.setItem(STORAGE.volume, String(state.volume));
  localStorage.setItem(STORAGE.soundOn, String(state.soundOn));
  localStorage.setItem(STORAGE.guides, String(state.showGuides));
  localStorage.setItem(STORAGE.panel, tunerText.value);
  localStorage.setItem(STORAGE.timeline, JSON.stringify(state.timeline));
}

function loadSettings() {
  localStorage.removeItem('tuner.chromatic_index');
  localStorage.removeItem('tuner.guitar_index');
  localStorage.removeItem('tuner.bass_index');

  const savedProfile = localStorage.getItem(STORAGE.profile);
  const savedFollowTarget = localStorage.getItem(STORAGE.followTarget);
  const savedChromaticOctave = parseInt(localStorage.getItem(STORAGE.chromaticOctave), 10);
  const savedToneType = localStorage.getItem(STORAGE.toneType);
  const savedVolume = parseInt(localStorage.getItem(STORAGE.volume), 10);
  const savedSoundOn = localStorage.getItem(STORAGE.soundOn);
  const savedGuides = localStorage.getItem(STORAGE.guides);
  const savedPanel = localStorage.getItem(STORAGE.panel);
  const savedTimeline = localStorage.getItem(STORAGE.timeline);

  if (savedProfile && PROFILE_TEMPLATES[savedProfile]) {
    state.profile = savedProfile;
  }

  if (savedFollowTarget !== null) {
    state.followTarget = savedFollowTarget === 'true';
  }

  if (Number.isFinite(savedChromaticOctave)) {
    state.chromaticOctave = clamp(savedChromaticOctave, 0, 8);
  }

  state.toneType = normalizeToneType(savedToneType || 'sine');
  state.volume = Number.isFinite(savedVolume) ? clamp(savedVolume, 0, 100) : 30;

  if (savedSoundOn !== null) {
    state.soundOn = savedSoundOn === 'true';
  }

  if (savedGuides !== null) {
    state.showGuides = savedGuides === 'true';
  } else {
    state.showGuides = localStorage.getItem('global.guides') !== 'false';
  }

  if (savedPanel) {
    tunerText.value = savedPanel;
  }

  if (savedTimeline) {
    try {
      const timelineData = JSON.parse(savedTimeline);
      if (Array.isArray(timelineData)) {
        state.timeline = timelineData
          .filter((entry) => entry && Number.isFinite(entry.cents))
          .slice(-TIMELINE_MAX_POINTS)
          .map((entry) => ({
            cents: clamp(entry.cents, -50, 50),
            ...(Number.isFinite(entry.timestampMs) ? { timestampMs: entry.timestampMs } : {})
          }));
      }
    } catch (error) {
      state.timeline = [];
    }
  }

  chromaticOctaveInput.value = String(state.chromaticOctave);
  if (profileSelect) {
    profileSelect.value = state.profile;
  }
  toneTypeSelect.value = state.toneType;
  window.syncControlMenuKnob?.(toneTypeSelect);
  volumeSlider.value = String(state.volume);
  globalThis.syncLinkedRangeField?.(volumeSlider);

  updateFollowButton();
  updateProfileSelect();
  updateGuidesButton();
  updateHoldButton();
  updateListenButton();
  updateSoundToggleButton();

  if (state.profile === 'chromatic') {
    chromaticOctaveInput.disabled = false;
  } else {
    chromaticOctaveInput.disabled = true;
  }

  updateCurrentTarget();
  renderTargetButtons();
  syncReadout();
  redrawTimeline();
}

function clearPanel() {
  tunerText.value = '';
  saveSettings();
}

function resetAll() {
  stopTargetSequence();
  stopTargetTone();
  stopListening();

  state.profile = 'guitar';
  state.followTarget = true;
  state.hold = false;
  state.detectedHz = 0;
  state.smoothedHz = 0;
  state.detectedMidi = null;
  state.detectedNote = '--';
  state.targetNote = '--';
  state.targetHz = 0;
  state.cents = 0;
  state.chromaticOctave = 4;
  state.chromaticIndex = -1;
  Object.keys(state.selectedIndex).forEach((profile) => {
    state.selectedIndex[profile] = -1;
  });
  state.toneType = 'sine';
  state.volume = 30;
  state.soundOn = true;
  state.showGuides = localStorage.getItem('global.guides') !== 'false';
  state.timeline = [];
  state.lastTimelineTs = 0;
  window.PekoBrightGuides?.resetTimelineBright?.();
  localStorage.removeItem('tuner.rulers');
  tunerTimelineRulers?.setVisible(window.PekoRulers?.getGlobal?.() ?? true, false);
  state.lastPanelTs = 0;

  chromaticOctaveInput.value = '4';
  chromaticOctaveInput.disabled = true;
  toneTypeSelect.value = 'sine';
  window.syncControlMenuKnob?.(toneTypeSelect);
  volumeSlider.value = '30';
  globalThis.syncLinkedRangeField?.(volumeSlider);

  setStatus('Mic off');

  clearPanel();
  redrawTimeline();

  updateProfileSelect();
  updateFollowButton();
  updateGuidesButton();
  updateHoldButton();
  updateListenButton();
  updateSoundToggleButton();

  updateCurrentTarget();
  renderTargetButtons();
  syncReadout();
  saveSettings();
}

targetPlayButton.addEventListener('click', toggleTargetSequence);
targetNextButton.addEventListener('click', selectNextTarget);

listenButton.addEventListener('click', () => {
  if (state.listening) {
    stopListening();
  } else {
    startListening();
  }
});

holdButton.addEventListener('click', () => {
  state.hold = !state.hold;
  updateHoldButton();
  setStatus(state.hold ? 'Hold readout' : (state.listening ? 'Listening' : 'Mic off'));
});

if (profileSelect) {
  profileSelect.addEventListener('change', () => {
    setProfile(profileSelect.value);
  });
}

followButton.addEventListener('click', () => {
  state.followTarget = !state.followTarget;
  if (state.followTarget) stopTargetSequence();
  updateFollowButton();
  saveSettings();
});

chromaticOctaveInput.addEventListener('input', () => {
  const value = parseInt(chromaticOctaveInput.value, 10);
  if (!Number.isFinite(value)) return;
  state.chromaticOctave = clamp(value, 0, 8);
  chromaticOctaveInput.value = String(state.chromaticOctave);
  if (targetSequenceRunning) {
    selectTarget(Math.max(0, getCurrentSelectedIndex()));
    renderTargetButtons();
    return;
  }
  stopTargetTone();
  updateCurrentTarget();
  renderTargetButtons();
  syncReadout();
  saveSettings();
});

toneTypeSelect.addEventListener('change', () => {
  state.toneType = normalizeToneType(toneTypeSelect.value);
  toneTypeSelect.value = state.toneType;
  window.syncControlMenuKnob?.(toneTypeSelect);

  if (targetToneRunning) {
    replaceTargetTone(getCurrentTarget());
  }

  saveSettings();
});

volumeSlider.addEventListener('input', () => {
  state.volume = clamp(parseInt(volumeSlider.value, 10) || 0, 0, 100);
  volumeSlider.value = String(state.volume);
  globalThis.syncLinkedRangeField?.(volumeSlider);
  updateToneVolume();
  saveSettings();
});

function bindHoldAction(button, action) {
  let interval = null;
  let activePointerId = null;

  const start = () => {
    action();
    interval = setInterval(action, 100);
  };

  const stop = () => {
    clearInterval(interval);
    interval = null;
  };

  const stopPointer = (event) => {
    if (activePointerId === null) return;
    if (event && event.pointerId !== activePointerId) return;
    if (event && typeof button.releasePointerCapture === 'function') {
      try {
        button.releasePointerCapture(activePointerId);
      } catch (_) {}
    }
    activePointerId = null;
    stop();
  };

  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    activePointerId = event.pointerId;
    if (typeof button.setPointerCapture === 'function') {
      try {
        button.setPointerCapture(activePointerId);
      } catch (_) {}
    }
    start();
  });

  button.addEventListener('pointerup', stopPointer);
  button.addEventListener('pointercancel', stopPointer);
}

bindHoldAction(volumeIncreaseButton, () => {
  state.volume = clamp(state.volume + 1, 0, 100);
  volumeSlider.value = String(state.volume);
  globalThis.syncLinkedRangeField?.(volumeSlider);
  updateToneVolume();
  saveSettings();
});

bindHoldAction(volumeDecreaseButton, () => {
  state.volume = clamp(state.volume - 1, 0, 100);
  volumeSlider.value = String(state.volume);
  globalThis.syncLinkedRangeField?.(volumeSlider);
  updateToneVolume();
  saveSettings();
});

window.addEventListener('pekosoft:guides-global-change', event => {
  state.showGuides = Boolean(event.detail?.enabled);
  updateGuidesButton();
  redrawTimeline();
});

guidesButton.addEventListener('click', () => {
  state.showGuides = !state.showGuides;
  updateGuidesButton();
  redrawTimeline();
  saveSettings();
});

copyButton.addEventListener('click', () => {
  const content = tunerText.value.trim();
  if (!content) return;
  navigator.clipboard.writeText(content);
});

panelClearButton.addEventListener('click', clearPanel);
clearPanelButton.addEventListener('click', clearPanel);

resetButton.addEventListener('click', resetAll);

window.addEventListener('beforeunload', () => {
  stopTargetSequence();
  stopTargetTone();
  stopListening();
  if (state.rafId) {
    cancelAnimationFrame(state.rafId);
    state.rafId = 0;
  }
});

tunerTimelineRulers = tunerSvgTimeline?.createRulerLayout?.({
  container: tunerTimelineContainer,
  scrollElement: document.getElementById('tuner-timeline-scroll'),
  cornerRuler: document.getElementById('tuner-timeline-ruler-corner'),
  verticalRuler: document.getElementById('tuner-timeline-vertical-ruler'),
  horizontalRuler: document.getElementById('tuner-timeline-horizontal-ruler'),
  button: document.getElementById('rulers-button'),
  storageKey: 'tuner.rulers',
  onVisibilityChange: redrawTimeline
});
loadSettings();

window.addEventListener('pekosoft:global-defaults-change', (event) => {
  if (!['a4_hz', 'all'].includes(event.detail?.changed)) return;
  updateCurrentTarget();
  renderTargetButtons();
  syncReadout();
});

setStatus('Mic off');

if (tunerTimelineSvg && tunerSvgTimeline?.observeResize) {
  disconnectTunerTimelineResize = tunerSvgTimeline.observeResize({
    svg: tunerTimelineSvg,
    container: tunerTimelineContainer,
    onResize: redrawTimeline
  });
}

// END OF FILE
