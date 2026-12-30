// Pekosoft Tap Pad
// pekosoft.net/js/tap_pad.js

let tapHistory = [];
let averageBpm = 0;
let tapStorageWarningShown = false;

const { bpmBetween: bpmBetweenTaps } = window.PekoTapTempo;
const MIN_TAPS_FOR_AVG = 4; // 4 taps = 3 intervals
const RESET_GAP_MS = 8000; // Timeout value for Timer

const TIMER_DEFAULT_ENABLED = true;

const CURRENT_LINE_DEFAULT_ENABLED = true;
const AVERAGE_LINE_DEFAULT_ENABLED = true;
const TARGET_LINE_DEFAULT_ENABLED = true;

const X_STEP = 10;

const TIMELINE_WIDTH = 4096;
const MIN_TIMELINE_HEIGHT = 256;

const TAP_PAD_GRAPH_OFFSET = 0;
const TAP_CLICK_DURATION_SEC = 0.05;
const TAP_PLAYBACK_SCHEDULE_AHEAD_SEC = 0.12;
const TAP_PLAYBACK_TIMER_MS = 25;
const TAP_BLINK_DURATION_MS = 90;

const timelineSvg = document.getElementById("tap-timeline-svg");
const svgUtils = window.PekoSvgUtils;
const timelineUtils = window.PekoSvgTimeline;
const timelineScroll = timelineSvg?.closest(".timeline-scroll");
let disconnectTimelineResize = null;
let timelineFollow = null;

const tapPadText = document.getElementById("tap-pad-text");
const copyButton = document.getElementById("copy-button");
const tapPlayButton = document.getElementById("tap-play-button");
const tapCopyButton = document.getElementById("tap-copy-button");
const tapBlinkButton = document.getElementById("tap-blink-button");
const tapBrightButton = document.getElementById("tap-bright-button");
const instrumentBrightKey = "tap_pad.bright";
const targetInput = document.getElementById("target");
const targetKnob = document.getElementById("target-knob");
const timerButton = document.getElementById("timer-button");
const toggleSoundButton = document.getElementById("toggle-sound-button");
const setDefaultBpmButton = document.getElementById("set-default-bpm-button");
const defaultBpmInput = document.getElementById("default_bpm");
const beatSoundSelect = document.getElementById("beat-sound-type");
const volumeSlider = document.getElementById("volume-slider");
const volumeIncreaseButton = document.getElementById("volume-increase-button");
const volumeDecreaseButton = document.getElementById("volume-decrease-button");

const currentLineButton = document.getElementById("current-line-button");
const averageLineButton = document.getElementById("average-line-button");
const targetLineButton = document.getElementById("target-line-button");
const playheadButton = document.getElementById("toggle-playhead-button");
const followButton = document.getElementById("follow-button");
const btnGuides = document.getElementById("guides-button");
const rulersButton = document.getElementById("rulers-button");
window.addEventListener('pekosoft:timeline-bright-change', () => redrawTimeline());
const btnHaptic = document.getElementById("haptic-button");

const currentBpmInput = document.getElementById("current-bpm");
const averageBpmInput = document.getElementById("average-bpm");
const tapsInput = document.getElementById("taps");
const tapButton = document.getElementById("tap-button");
const tapTimelineRulers = timelineUtils?.createRulerLayout?.({
  container: document.getElementById("timeline-container"),
  scrollElement: timelineScroll,
  cornerRuler: document.getElementById("tap-timeline-ruler-corner"),
  verticalRuler: document.getElementById("tap-timeline-vertical-ruler"),
  horizontalRuler: document.getElementById("tap-timeline-horizontal-ruler"),
  button: rulersButton,
  storageKey: "tap_pad.rulers",
  onVisibilityChange: () => redrawTimeline()
});

let timerEnabled = readBoolFromStorage("tap_pad.timer_enabled", TIMER_DEFAULT_ENABLED);
let hapticMode = false;
let blinkMode = readBoolFromStorage("tap_pad.blink", false);
let blinkTimeout = null;
let isTapPlaybackOn = false;
let tapPlaybackBpm = 0;
let tapPlaybackTimer = null;
let tapPlaybackNextBeatTime = 0;
let tapPlaybackEvents = [];
let isSoundOn = readBoolFromStorage("tap_pad.sound_on", true);
let soundVolume = clampVolume(parseInt(localStorage.getItem("tap_pad.volume"), 10));

let showCurrentLine = readBoolFromStorage("tap_pad.show_current_line", CURRENT_LINE_DEFAULT_ENABLED);
let showAverageLine = readBoolFromStorage("tap_pad.show_average_line", AVERAGE_LINE_DEFAULT_ENABLED);
let showTargetLine = readBoolFromStorage("tap_pad.show_target_line", TARGET_LINE_DEFAULT_ENABLED);
let showTimelinePlayhead = readBoolFromStorage("tap_pad.timeline_playhead", true);
let followTimeline = readBoolFromStorage(
  "tap_pad.timeline_follow",
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
);
const globalGuidesDefault = localStorage.getItem('global.guides') !== 'false';
let showGuides = readBoolFromStorage("tap_pad.show_guides", globalGuidesDefault);

applyTimerButtonUI();
applyLineButtonsUI();
applyTimelineControlButtons();
applySoundButtonUI();
applyBlinkButtonUI();
applyBrightButtonUI();
applyTapPlaybackButtonUI();
applySetDefaultBpmButtonUI();
applyGuidesButtonUI();
if (volumeSlider) volumeSlider.value = String(soundVolume);
globalThis.syncLinkedRangeField?.(volumeSlider);

// Load haptic state
const savedHapticRaw = localStorage.getItem('tap_pad.haptic');
hapticMode = savedHapticRaw === null
  ? localStorage.getItem('global.haptics') === 'true'
  : savedHapticRaw === 'true';
if (btnHaptic) btnHaptic.classList.toggle('button-on', hapticMode);

const savedTarget = localStorage.getItem("tap_pad.target");
const globalBpm = parseFloat(localStorage.getItem('global.default_bpm'));
if (!isNaN(globalBpm)) {
  targetInput.value = globalBpm;
} else if (savedTarget !== null) {
  targetInput.value = savedTarget;
}

setTargetValue(parseFloat(targetInput.value) || getDefaultTargetValue(), false);

const savedHistory = localStorage.getItem("tap_pad.history");
if (savedHistory) {
  tapHistory = JSON.parse(savedHistory) || [];
}

// If timer is enabled, keep history aligned to the last session
let historyTrimmed = false;
if (timerEnabled) {
  historyTrimmed = trimHistoryToLastSession();
  if (historyTrimmed) {
    // If the session changed, panel should not show old session lines
    localStorage.removeItem("tap_pad.panel");
    tapPadText.value = "";
  }
}

const savedPanel = localStorage.getItem("tap_pad.panel");
if (savedPanel && !historyTrimmed) {
  tapPadText.value = savedPanel;
  tapPadText.scrollTop = tapPadText.scrollHeight;
}

syncStatsFromHistory();
setupTimelineFollow();
redrawTimeline();
initTargetKnob();
setupTimelineResizeHandling();

if (timerButton) {
  timerButton.addEventListener("click", () => {
    setTimerEnabled(!timerEnabled);
  });
  makeKeyboardActivatable(timerButton, () => setTimerEnabled(!timerEnabled));
}

if (currentLineButton) {
  currentLineButton.addEventListener("click", () => {
    showCurrentLine = !showCurrentLine;
    localStorage.setItem("tap_pad.show_current_line", showCurrentLine ? "1" : "0");
    applyLineButtonsUI();
    redrawTimeline();
  });
  makeKeyboardActivatable(currentLineButton, () => currentLineButton.click());
}

if (averageLineButton) {
  averageLineButton.addEventListener("click", () => {
    showAverageLine = !showAverageLine;
    localStorage.setItem("tap_pad.show_average_line", showAverageLine ? "1" : "0");
    applyLineButtonsUI();
    redrawTimeline();
  });
  makeKeyboardActivatable(averageLineButton, () => averageLineButton.click());
}

if (targetLineButton) {
  targetLineButton.addEventListener("click", () => {
    showTargetLine = !showTargetLine;
    localStorage.setItem("tap_pad.show_target_line", showTargetLine ? "1" : "0");
    applyLineButtonsUI();
    redrawTimeline();
  });
  makeKeyboardActivatable(targetLineButton, () => targetLineButton.click());
}

if (playheadButton) {
  playheadButton.addEventListener("click", () => {
    showTimelinePlayhead = !showTimelinePlayhead;
    localStorage.setItem("tap_pad.timeline_playhead", showTimelinePlayhead ? "1" : "0");
    applyTimelineControlButtons();
    redrawTimeline();
  });
  makeKeyboardActivatable(playheadButton, () => playheadButton.click());
}

if (followButton) {
  followButton.addEventListener("click", () => {
    followTimeline = !followTimeline;
    timelineFollow?.setEnabled(followTimeline);
    if (followTimeline) {
      timelineFollow?.centerRatio(getTimelinePlayheadRatio());
    }
    localStorage.setItem("tap_pad.timeline_follow", followTimeline ? "1" : "0");
    applyTimelineControlButtons();
  });
  makeKeyboardActivatable(followButton, () => followButton.click());
}

function applyGuidesButtonUI() {
  if (!btnGuides) return;
  btnGuides.classList.toggle('button-on', showGuides);
  btnGuides.setAttribute('aria-pressed', String(showGuides));
}

if (btnGuides) {
  btnGuides.addEventListener("click", () => {
    showGuides = !showGuides;
    applyGuidesButtonUI();
    localStorage.setItem('tap_pad.show_guides', showGuides);
    redrawTimeline();
  });
  makeKeyboardActivatable(btnGuides, () => btnGuides.click());
}

if (btnHaptic) {
  btnHaptic.addEventListener("click", () => {
    hapticMode = !hapticMode;
    btnHaptic.classList.toggle('button-on', hapticMode);
    localStorage.setItem('tap_pad.haptic', hapticMode);
  });
  makeKeyboardActivatable(btnHaptic, () => btnHaptic.click());
}

if (setDefaultBpmButton) {
  const setCurrentBpmAsDefault = () => {
    const defaultBpm = getCurrentPadInteger();
    if (!Number.isFinite(defaultBpm) || defaultBpm < 30 || defaultBpm > 320) return;

    if (defaultBpmInput) {
      defaultBpmInput.value = String(defaultBpm);
      defaultBpmInput.dispatchEvent(new Event("input", { bubbles: true }));
    }
  };

  setDefaultBpmButton.addEventListener("click", setCurrentBpmAsDefault);
  makeKeyboardActivatable(setDefaultBpmButton, setCurrentBpmAsDefault);
}

if (toggleSoundButton) {
  toggleSoundButton.addEventListener("click", () => {
    isSoundOn = !isSoundOn;
    localStorage.setItem("tap_pad.sound_on", isSoundOn ? "1" : "0");
    if (tapAudioContext && tapAudioContext.state === "suspended") {
      tapAudioContext.resume().catch(() => {
        // Resume is best-effort; the next gesture can retry.
      });
    }
    if (tapAudioContext) {
      const muteNode = ensureTapMasterMuteGainNode(tapAudioContext);
      if (muteNode) {
        const now = tapAudioContext.currentTime;
        muteNode.gain.cancelScheduledValues(now);
        muteNode.gain.setValueAtTime(isSoundOn && localStorage.getItem('global.sound') !== 'false' ? 1 : 0, now);
      }
    }
    applySoundButtonUI();
  });
  makeKeyboardActivatable(toggleSoundButton, () => toggleSoundButton.click());
}

if (volumeSlider) {
  volumeSlider.addEventListener("input", () => {
    soundVolume = clampVolume(parseInt(volumeSlider.value, 10));
    volumeSlider.value = String(soundVolume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
    localStorage.setItem("tap_pad.volume", String(soundVolume));
  });
}

copyButton.addEventListener("click", () => {
  const tapPadData = tapPadText.value.trim();
  if (tapPadData.length === 0) return;
  navigator.clipboard.writeText(tapPadData);
});

if (tapCopyButton) {
  tapCopyButton.addEventListener("click", copyPadInteger);
  makeKeyboardActivatable(tapCopyButton, copyPadInteger);
}

if (tapPlayButton) {
  tapPlayButton.addEventListener("click", () => {
    isTapPlaybackOn ? stopTapPlayback() : startTapPlayback();
  });
  makeKeyboardActivatable(tapPlayButton, () => tapPlayButton.click());
}

if (tapBlinkButton) {
  tapBlinkButton.addEventListener("click", () => {
    blinkMode = !blinkMode;
    localStorage.setItem("tap_pad.blink", blinkMode ? "1" : "0");
    applyBlinkButtonUI();
  });
  makeKeyboardActivatable(tapBlinkButton, () => tapBlinkButton.click());
}

if (tapBrightButton) {
  tapBrightButton.addEventListener("click", () => {
    localStorage.setItem(instrumentBrightKey, getInstrumentBright() ? "0" : "1");
    applyBrightButtonUI();
  });
  makeKeyboardActivatable(tapBrightButton, () => tapBrightButton.click());
}
window.addEventListener("pekosoft:bright-guides-global-change", applyBrightButtonUI);
window.addEventListener("storage", (event) => {
  if (event.key === instrumentBrightKey) applyBrightButtonUI();
});

document.getElementById("reset-button").addEventListener("click", () => {
  stopTapPlayback();

  tapHistory = [];
  averageBpm = 0;

  currentBpmInput.value = "0";
  averageBpmInput.value = "0";
  tapsInput.value = "0";
  tapButton.innerText = "0";
  applySetDefaultBpmButtonUI();

  localStorage.removeItem("tap_pad.target");
  localStorage.removeItem("tap_pad.history");
  localStorage.removeItem("tap_pad.panel");
  localStorage.removeItem("tap_pad.timer_enabled");
  localStorage.removeItem("tap_pad.show_current_line");
  localStorage.removeItem("tap_pad.show_average_line");
  localStorage.removeItem("tap_pad.show_target_line");
  localStorage.removeItem("tap_pad.timeline_playhead");
  localStorage.removeItem("tap_pad.timeline_follow");
  localStorage.removeItem("tap_pad.rulers");
  localStorage.removeItem("tap_pad.show_guides");
  localStorage.removeItem("tap_pad.haptic");
  localStorage.removeItem("tap_pad.blink");
  localStorage.removeItem(instrumentBrightKey);
  localStorage.removeItem("tap_pad.sound_on");
  localStorage.removeItem("tap_pad.volume");

  setTargetValue(getDefaultTargetValue(), false);

  timerEnabled = TIMER_DEFAULT_ENABLED;
  showCurrentLine = CURRENT_LINE_DEFAULT_ENABLED;
  showAverageLine = AVERAGE_LINE_DEFAULT_ENABLED;
  showTargetLine = TARGET_LINE_DEFAULT_ENABLED;
  showTimelinePlayhead = true;
  followTimeline = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  showGuides = window.PekoGuides?.getGlobal?.() ?? (localStorage.getItem('global.guides') !== 'false');
  hapticMode = false;
  blinkMode = false;
  isSoundOn = true;
  if (beatSoundSelect) {
    beatSoundSelect.value = window.getDefaultBeatSound?.() || "click";
    window.syncControlMenuKnob?.(beatSoundSelect);
  }
  soundVolume = 100;

  if (tapAudioContext) {
    const muteNode = ensureTapMasterMuteGainNode(tapAudioContext);
    if (muteNode) {
      const now = tapAudioContext.currentTime;
      muteNode.gain.cancelScheduledValues(now);
      muteNode.gain.setValueAtTime(localStorage.getItem('global.sound') !== 'false' ? 1 : 0, now);
    }
  }

  applyTimerButtonUI();
  applyLineButtonsUI();
  timelineFollow?.setEnabled(followTimeline);
  timelineFollow?.reset();
  tapTimelineRulers?.setVisible(window.PekoRulers?.getGlobal?.() ?? (localStorage.getItem('global.rulers') !== 'false'), false);
  window.PekoBrightGuides?.resetTimelineBright?.();
  applyTimelineControlButtons();
  applyBlinkButtonUI();
  applyBrightButtonUI();
  applyGuidesButtonUI();
  window.PekoGuides?.syncPageRegistry?.();
  btnHaptic.classList.remove('button-on');
  applySoundButtonUI();
  if (volumeSlider) volumeSlider.value = String(soundVolume);
  globalThis.syncLinkedRangeField?.(volumeSlider);

  redrawTimeline();

  tapPadText.value = "";
});

targetInput.addEventListener("input", () => {
  setTargetValue(parseFloat(targetInput.value) || 0);
});

window.addEventListener('pekosoft:global-defaults-change', (event) => {
  const defaults = event.detail;
  if (!defaults || !['bpm', 'all'].includes(defaults.changed)) return;
  const bpm = defaults.bpm;
  if (Number.isFinite(bpm)) setTargetValue(bpm, false);
});

tapButton.addEventListener("click", () => {
  const now = Date.now();

  if (isTapPlaybackOn) {
    stopTapPlayback();
  }

  blinkPad();
  playTapSound();

  // Trigger haptic feedback
  if (hapticMode && 'vibrate' in navigator) navigator.vibrate(10);

  let diff = 0;
  let currentBpm = 0;

  if (tapHistory.length > 0) {
    diff = now - tapHistory[tapHistory.length - 1].time;

    // Pause = new session (only if TIMER is enabled)
    if (timerEnabled && diff > RESET_GAP_MS) {
      resetSession({ clearPanel: true });
      diff = 0;
      currentBpm = 0;
    } else {
      currentBpm = bpmBetweenTaps(0, diff);
    }
  }

  const record = { time: now, bpm: currentBpm };
  tapHistory.push(record);
  saveTapSessionValue("tap_pad.history", JSON.stringify(tapHistory));

  if (tapHistory.length > 1) {
    currentBpmInput.value = currentBpm.toFixed(3);
  } else {
    currentBpmInput.value = "0";
  }

  tapsInput.value = tapHistory.length;

  if (tapHistory.length >= MIN_TAPS_FOR_AVG) {
    const intervals = tapHistory.length - 1;
    const totalTime = tapHistory[tapHistory.length - 1].time - tapHistory[0].time;
    averageBpm = bpmBetweenTaps(0, totalTime, intervals);

    averageBpmInput.value = averageBpm.toFixed(3);
    tapButton.innerText = Math.round(averageBpm);
  } else {
    averageBpm = 0;
    averageBpmInput.value = "0";
    tapButton.innerText = tapHistory.length === 1 ? "X" : Math.round(currentBpm);
  }
  applySetDefaultBpmButtonUI();

  const timestamp = new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
  });

  let logLine = `[${timestamp}]`;

  if (tapHistory.length > 1) {
    const beat = tapHistory.length;

    logLine += ` Tap: ${beat} | Current BPM: ${currentBpm.toFixed(3)} | Current interval: ${diff.toFixed(3)} ms`;

    if (tapHistory.length >= MIN_TAPS_FOR_AVG) {
      const averageInterval =
        (tapHistory[tapHistory.length - 1].time - tapHistory[0].time) / (beat - 1);

      logLine += ` | Average BPM: ${averageBpm.toFixed(3)} | Average interval: ${averageInterval.toFixed(3)} ms`;
    }
  } else {
    logLine += ` Tap: 1`;
  }

  tapPadText.value += logLine + "\n";
  tapPadText.scrollTop = tapPadText.scrollHeight;
  saveTapSessionValue("tap_pad.panel", tapPadText.value);

  redrawTimeline();
  timelineFollow?.followRatio(getTimelinePlayheadRatio());
});

function setTimerEnabled(enabled) {
  timerEnabled = !!enabled;
  localStorage.setItem("tap_pad.timer_enabled", timerEnabled ? "1" : "0");
  applyTimerButtonUI();
}

function applyTimerButtonUI() {
  if (!timerButton) return;
  timerButton.classList.toggle("button-on", timerEnabled);
  timerButton.setAttribute("aria-pressed", timerEnabled ? "true" : "false");
}

function applyLineButtonsUI() {
  if (currentLineButton) {
    currentLineButton.classList.toggle("button-on", showCurrentLine);
    currentLineButton.setAttribute("aria-pressed", showCurrentLine ? "true" : "false");
  }
  if (averageLineButton) {
    averageLineButton.classList.toggle("button-on", showAverageLine);
    averageLineButton.setAttribute("aria-pressed", showAverageLine ? "true" : "false");
  }
  if (targetLineButton) {
    targetLineButton.classList.toggle("button-on", showTargetLine);
    targetLineButton.setAttribute("aria-pressed", showTargetLine ? "true" : "false");
  }
}

function applyTimelineControlButtons() {
  if (playheadButton) {
    playheadButton.classList.toggle("button-on", showTimelinePlayhead);
    playheadButton.setAttribute("aria-pressed", showTimelinePlayhead ? "true" : "false");
  }
  if (followButton) {
    followButton.classList.toggle("button-on", followTimeline);
    followButton.setAttribute("aria-pressed", followTimeline ? "true" : "false");
  }
}

function applySoundButtonUI() {
  if (!toggleSoundButton) return;
  toggleSoundButton.classList.toggle("button-on", isSoundOn);
  toggleSoundButton.setAttribute("aria-pressed", isSoundOn ? "true" : "false");
}

function applyBlinkButtonUI() {
  if (!tapBlinkButton) return;
  tapBlinkButton.classList.toggle("button-on", blinkMode);
  tapBlinkButton.setAttribute("aria-pressed", blinkMode ? "true" : "false");
}

function getInstrumentBright() {
  return readBoolFromStorage(instrumentBrightKey, window.PekoBrightGuides.getGlobal());
}

function applyBrightButtonUI() {
  const brightMode = getInstrumentBright();
  tapButton.classList.toggle("pad-bright-active", brightMode);
  if (!tapBrightButton) return;
  tapBrightButton.classList.toggle("button-on", brightMode);
  tapBrightButton.setAttribute("aria-pressed", brightMode ? "true" : "false");
}

function applyTapPlaybackButtonUI() {
  if (!tapPlayButton) return;
  tapPlayButton.classList.toggle("button-on", isTapPlaybackOn);
  tapPlayButton.setAttribute("aria-pressed", isTapPlaybackOn ? "true" : "false");
}

function applySetDefaultBpmButtonUI() {
  if (!setDefaultBpmButton) return;
  const bpm = getCurrentPadInteger();
  const disabled = !Number.isFinite(bpm) || bpm < 30 || bpm > 320;
  setDefaultBpmButton.disabled = disabled;
  setDefaultBpmButton.classList.toggle("grey", disabled);
  setDefaultBpmButton.setAttribute("aria-disabled", String(disabled));
}

function getCurrentPadInteger() {
  if (!tapButton) return null;
  const value = parseInt(tapButton.textContent.trim(), 10);
  return Number.isFinite(value) && value > 0 ? value : null;
}

async function startTapPlayback() {
  const bpm = getCurrentPadInteger();
  if (!bpm) return;

  const context = await ensureTapAudioContextReady();
  if (!context || isTapPlaybackOn) return;

  tapPlaybackBpm = bpm;
  tapPlaybackNextBeatTime = context.currentTime + 0.001;
  isTapPlaybackOn = true;
  applyTapPlaybackButtonUI();
  updateTapMetersSourceBridge();
  scheduleTapPlayback();
}

function stopTapPlayback() {
  if (tapPlaybackTimer !== null) {
    window.clearTimeout(tapPlaybackTimer);
    tapPlaybackTimer = null;
  }

  stopTapPlaybackEvents();
  isTapPlaybackOn = false;
  tapPlaybackBpm = 0;
  tapPlaybackNextBeatTime = 0;
  applyTapPlaybackButtonUI();
  updateTapMetersSourceBridge();
}

function scheduleTapPlayback() {
  tapPlaybackTimer = null;
  if (!isTapPlaybackOn || !tapAudioContext) return;

  const context = tapAudioContext;
  const beatIntervalSec = 60 / tapPlaybackBpm;
  if (!Number.isFinite(beatIntervalSec) || beatIntervalSec <= 0) {
    stopTapPlayback();
    return;
  }

  const now = context.currentTime;
  pruneTapPlaybackEvents(now);

  if (tapPlaybackNextBeatTime < now - beatIntervalSec) {
    tapPlaybackNextBeatTime = now + 0.001;
  }

  let scheduledCount = 0;
  while (tapPlaybackNextBeatTime < now + TAP_PLAYBACK_SCHEDULE_AHEAD_SEC && scheduledCount < 128) {
    // Meters receive every beat; SOUND mutes only the master output.
    const event = playTapTransient(context, tapPlaybackNextBeatTime, TAP_CLICK_DURATION_SEC);
    schedulePadBlink(tapPlaybackNextBeatTime);
    if (event?.stopNode) {
      tapPlaybackEvents.push({
        stopNode: event.stopNode,
        stopTime: event.stopTime
      });
    }
    tapPlaybackNextBeatTime += beatIntervalSec;
    scheduledCount++;
  }

  tapPlaybackTimer = window.setTimeout(scheduleTapPlayback, TAP_PLAYBACK_TIMER_MS);
}

function pruneTapPlaybackEvents(now = tapAudioContext?.currentTime ?? 0) {
  tapPlaybackEvents = tapPlaybackEvents.filter(event => !Number.isFinite(event.stopTime) || event.stopTime > now - 0.20);
}

function stopTapPlaybackEvents() {
  const now = tapAudioContext?.currentTime ?? 0;
  tapPlaybackEvents.forEach((event) => {
    if (!event.stopNode || (Number.isFinite(event.stopTime) && event.stopTime <= now)) return;
    try {
      event.stopNode.stop(now);
    } catch {
      // ignore stop races on already-ended scheduled clicks
    }
  });
  tapPlaybackEvents = [];
}

function copyPadInteger() {
  if (!tapButton || !navigator.clipboard || typeof navigator.clipboard.writeText !== "function") return;
  const integerText = tapButton.textContent.trim();
  if (!/^-?\d+$/.test(integerText)) return;
  navigator.clipboard.writeText(integerText);
}

function blinkPad() {
  if (!blinkMode || !tapButton) return;
  if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
  tapButton.classList.add("pad-blink-active");
  blinkTimeout = window.setTimeout(() => {
    tapButton.classList.remove("pad-blink-active");
    blinkTimeout = null;
  }, TAP_BLINK_DURATION_MS);
}

function schedulePadBlink(whenSec) {
  if (!blinkMode || !tapButton || !tapAudioContext) return;
  const delayMs = Math.max(0, (whenSec - tapAudioContext.currentTime) * 1000);
  window.setTimeout(blinkPad, delayMs);
}

function clampVolume(value) {
  if (!Number.isFinite(value)) return 100;
  return Math.max(0, Math.min(100, value));
}

function playTapSound() {
  if (typeof window.playTransientSound !== "function") return;

  ensureTapAudioContextReady().then((context) => {
    if (!context) return;
    playTapTransient(context, undefined, TAP_CLICK_DURATION_SEC);
  });
}

function playTapTransient(context, when, durationSec = TAP_CLICK_DURATION_SEC) {
  if (typeof window.playTransientSound !== "function" || !context) return null;

  const now = context.currentTime;
  const startTime = Math.max(when ?? now, now + 0.001);
  tapMetersLastActiveSec = Math.max(tapMetersLastActiveSec, startTime);

  const event = window.playTransientSound({
    audioContext: context,
    destinationNode: ensureTapMetersAnalyser(context),
    tone: beatSoundSelect?.value || window.getDefaultBeatSound?.() || "click",
    when: startTime,
    preDestinationNode: tapPreMetersAnalyser,
    volume: soundVolume / 100,
    pitchRatio: 1,
    durationSec
  });

  updateTapMetersSourceBridge();
  return event;
}

let tapAudioContext = null;
let tapAudioResumePromise = null;
let tapMetersAnalyser = null;
let tapPreMetersAnalyser = null;
let tapMasterMuteGainNode = null;
let tapMetersLastActiveSec = 0;

function ensureTapMasterMuteGainNode(context) {
  if (!context) return null;
  if (!tapMasterMuteGainNode) {
    tapMasterMuteGainNode = context.createGain();
    tapMasterMuteGainNode.gain.value = isSoundOn && localStorage.getItem('global.sound') !== 'false' ? 1 : 0;
    tapMasterMuteGainNode.connect(window.getOutputDestination?.(context) ?? context.destination);
  }
  return tapMasterMuteGainNode;
}

window.addEventListener('pekosoft:global-sound-change', () => {
  if (!tapMasterMuteGainNode || !tapAudioContext) return;
  const now = tapAudioContext.currentTime;
  tapMasterMuteGainNode.gain.cancelScheduledValues(now);
  tapMasterMuteGainNode.gain.setValueAtTime(isSoundOn && localStorage.getItem('global.sound') !== 'false' ? 1 : 0, now);
});

function ensureTapMetersAnalyser(context) {
  if (!context) return null;
  if (!tapMetersAnalyser) {
    tapMetersAnalyser = context.createAnalyser();
    tapPreMetersAnalyser = context.createAnalyser();
    tapPreMetersAnalyser.fftSize = 2048;
    tapMetersAnalyser.fftSize = 2048;
    tapMetersAnalyser.connect(ensureTapMasterMuteGainNode(context));
  }
  return tapMetersAnalyser;
}

function updateTapMetersSourceBridge() {
  const context = tapAudioContext;
  const analyser = ensureTapMetersAnalyser(context);
  if (!context || !analyser) {
    window.__pekosoftMetersSource = null;
    return;
  }

  window.__pekosoftMetersSource = {
    analyser,
    pre: { analyser: tapPreMetersAnalyser, channelCount: 1 },
    channelCount: 1,
    sampleRate: context.sampleRate,
    isActive: () => isTapPlaybackOn || (context.currentTime - tapMetersLastActiveSec) < 0.20,
    isStopped: () => !isTapPlaybackOn
  };
}

function getTapAudioContext() {
  if (tapAudioContext) return tapAudioContext;
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;
  tapAudioContext = new AudioContextCtor();
  ensureTapMetersAnalyser(tapAudioContext);
  updateTapMetersSourceBridge();
  return tapAudioContext;
}

async function ensureTapAudioContextReady() {
  const context = getTapAudioContext();
  if (!context) return null;

  if (context.state === "suspended") {
    if (!tapAudioResumePromise) {
      tapAudioResumePromise = context.resume()
        .catch(() => null)
        .finally(() => {
          tapAudioResumePromise = null;
        });
    }
    await tapAudioResumePromise;
  }

  if (context.state === "closed") {
    return null;
  }
  updateTapMetersSourceBridge();
  return context;
}

function readBoolFromStorage(key, fallback) {
  const v = localStorage.getItem(key);
  if (v === null) return fallback;
  return v === "1" || v === "true";
}

// Session data is optional persistence; a full quota must not stop the instrument.
function saveTapSessionValue(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (!tapStorageWarningShown && window.PekoStatus?.show) {
      tapStorageWarningShown = true;
      window.PekoStatus.show("Tap history could not be saved. Tapping still works.");
    }
  }
}

function resetSession({ clearPanel = false } = {}) {
  tapHistory = [];
  averageBpm = 0;

  // redraw timeline so Guides (if enabled) remain visible
  redrawTimeline();
  timelineFollow?.reset();

  if (clearPanel) {
    tapPadText.value = "";
    localStorage.removeItem("tap_pad.panel");
  }

  saveTapSessionValue("tap_pad.history", JSON.stringify(tapHistory));

  currentBpmInput.value = "0";
  averageBpmInput.value = "0";
  tapsInput.value = "0";
  tapButton.innerText = "0";
  applySetDefaultBpmButtonUI();
}

function trimHistoryToLastSession() {
  if (tapHistory.length < 2) return false;

  let cutIndex = 0;

  for (let i = tapHistory.length - 1; i > 0; i--) {
    const gap = tapHistory[i].time - tapHistory[i - 1].time;
    if (gap > RESET_GAP_MS) {
      cutIndex = i;
      break;
    }
  }

  if (cutIndex > 0) {
    tapHistory = tapHistory.slice(cutIndex);
    saveTapSessionValue("tap_pad.history", JSON.stringify(tapHistory));
    return true;
  }

  return false;
}

function syncStatsFromHistory() {
  const taps = tapHistory.length;
  tapsInput.value = taps;

  if (taps < 1) {
    currentBpmInput.value = "0";
    averageBpmInput.value = "0";
    tapButton.innerText = "0";
    averageBpm = 0;
    applySetDefaultBpmButtonUI();
    return;
  }

  let currentBpm = 0;

  if (taps > 1) {
    const diff = tapHistory[taps - 1].time - tapHistory[taps - 2].time;
    currentBpm = bpmBetweenTaps(0, diff);
    currentBpmInput.value = currentBpm.toFixed(3);
  } else {
    currentBpmInput.value = "0";
  }

  if (taps >= MIN_TAPS_FOR_AVG) {
    const intervals = taps - 1;
    const totalTime = tapHistory[taps - 1].time - tapHistory[0].time;
    averageBpm = bpmBetweenTaps(0, totalTime, intervals);

    averageBpmInput.value = averageBpm.toFixed(3);
    tapButton.innerText = Math.round(averageBpm);
  } else {
    averageBpm = 0;
    averageBpmInput.value = "0";
    tapButton.innerText = taps > 1 ? Math.round(currentBpm) : "0";
  }

  applySetDefaultBpmButtonUI();
}

function drawCurrentPoint(index, bpm, timelineHeight) {
  const x = TAP_PAD_GRAPH_OFFSET + Math.round(index * X_STEP) + 0.5;
  const y = timelineHeight - bpm + 0.5;
  return { x, y };
}

function drawAveragePoint(index, bpm, timelineHeight) {
  const x = TAP_PAD_GRAPH_OFFSET + Math.round(index * X_STEP) + 0.5;
  const y = timelineHeight - bpm + 0.5;
  return { x, y };
}

function averageBpmAtIndex(i) {
  // i is 0-based index in tapHistory
  const tapNumber = i + 1;
  if (tapNumber < MIN_TAPS_FOR_AVG) return 0;

  const intervals = i; // intervals since first tap
  const totalTime = tapHistory[i].time - tapHistory[0].time;
  return bpmBetweenTaps(0, totalTime, intervals);
}

function redrawTimeline() {
  if (!timelineSvg) return;

  const timelineHeight = getTimelineHeight();
  syncTimelineViewport(timelineHeight);

  timelineSvg.innerHTML = "";

  const currentColor = getCssVariable("--color1");
  const averageColor = getCssVariable("--color2");
  const whiteColor = getCssVariable("--white");
  const baseGuideColor = getCssVariable("--grey1");
  const guideColor = window.PekoBrightGuides?.getTimelineGuideColor(baseGuideColor) || baseGuideColor;

  const rulersVisible = tapTimelineRulers?.getVisible();
  const horizontal = getTapTimelineHorizontalTicks();
  const vertical = getTapTimelineVerticalTicks(timelineHeight)
    .filter(tick => !rulersVisible || tick.position >= 4);
  tapTimelineRulers?.render({
    width: TIMELINE_WIDTH,
    height: timelineHeight,
    color: guideColor,
    bright: showGuides && Boolean(window.PekoBrightGuides?.getTimelineBright?.()),
    drawVertical: (svg, dimensions) => {
      timelineUtils.drawVerticalRuler(svg, {
        ...dimensions,
        title: "BPM",
        titleY: getTapTimelineTitleY(timelineHeight),
        ticks: vertical,
        color: guideColor
      });
    },
    drawHorizontal: (svg, dimensions) => {
      timelineUtils.drawHorizontalRuler(svg, {
        ...dimensions,
        ticks: horizontal,
        color: guideColor
      });
    }
  });

  const guidesLayer = svgUtils.createElement("g");
  const targetLayer = svgUtils.createElement("g");
  const currentBarsLayer = svgUtils.createElement("g");
  const currentPathLayer = svgUtils.createElement("g");
  const averageBarsLayer = svgUtils.createElement("g");
  const averagePathLayer = svgUtils.createElement("g");

  timelineSvg.appendChild(guidesLayer);
  timelineSvg.appendChild(targetLayer);
  timelineSvg.appendChild(currentBarsLayer);
  timelineSvg.appendChild(currentPathLayer);
  timelineSvg.appendChild(averageBarsLayer);
  timelineSvg.appendChild(averagePathLayer);

  if (showTargetLine) {
    drawTargetLine(targetLayer, whiteColor, timelineHeight);
  }

  if (rulersVisible && showGuides) {
    timelineUtils.drawTickExtensions(guidesLayer, {
      width: TIMELINE_WIDTH, height: timelineHeight, horizontal, vertical, color: guideColor
    });
  } else if (showGuides) {
    drawReferenceLines(guidesLayer, guideColor, timelineHeight);
  }
  if (showGuides && window.PekoBrightGuides?.getTimelineBright()) {
    const inset = timelineUtils.getGuideStrokeWidth() / 2;
    const right = TIMELINE_WIDTH - inset;
    const bottom = timelineHeight - inset;
    const boundary = [[right, 0, right, timelineHeight], [0, bottom, TIMELINE_WIDTH, bottom]];
    if (!rulersVisible) {
      boundary.push([0, inset, TIMELINE_WIDTH, inset], [inset, 0, inset, timelineHeight]);
    }
    boundary.forEach(([x1, y1, x2, y2]) => {
      guidesLayer.appendChild(createTimelineLine(x1, y1, x2, y2, guideColor, false, timelineUtils.getGuideStrokeWidth()));
    });
  }

  const currentPoints = [{ x: TAP_PAD_GRAPH_OFFSET + 0.5, y: timelineHeight + 0.5 }];
  const averagePoints = [{ x: TAP_PAD_GRAPH_OFFSET + 0.5, y: timelineHeight + 0.5 }];

  // Start at 2nd tap (1st BPM is not meaningful)
  for (let i = 1; i < tapHistory.length; i++) {
    if (showCurrentLine) {
      const point = drawCurrentPoint(i + 1, tapHistory[i].bpm, timelineHeight);
      currentPoints.push(point);
      currentBarsLayer.appendChild(createTimelineLine(point.x, point.y, point.x, timelineHeight, currentColor));
    }

    if (showAverageLine) {
      const avg = averageBpmAtIndex(i);
      if (avg > 0) {
        const point = drawAveragePoint(i + 1, avg, timelineHeight);
        averagePoints.push(point);
        averageBarsLayer.appendChild(createTimelineLine(point.x, point.y, point.x, timelineHeight, averageColor));
      }
    }
  }

  if (showCurrentLine && currentPoints.length > 1) {
    currentPathLayer.appendChild(createTimelinePath(currentPoints, currentColor));
  }

  if (showAverageLine && averagePoints.length > 1) {
    averagePathLayer.appendChild(createTimelinePath(averagePoints, averageColor));
  }

  if (showTimelinePlayhead && tapHistory.length > 0) {
    const playheadX = getTimelinePlayheadX();
    timelineSvg.appendChild(createTimelineLine(playheadX, 0, playheadX, timelineHeight, whiteColor, false));
  }
}

function getTimelinePlayheadX() {
  return TAP_PAD_GRAPH_OFFSET + Math.round(tapHistory.length * X_STEP) + 0.5;
}

function getTimelinePlayheadRatio() {
  return Math.max(0, Math.min(1, getTimelinePlayheadX() / TIMELINE_WIDTH));
}

function drawReferenceLines(layer, color, timelineHeight) {
  if (!showGuides) return;

  const maxGuide = Math.floor(timelineHeight / 30) * 30;

  for (let bpm = 30; bpm <= maxGuide; bpm += 30) {
    const y = Math.round(timelineHeight - bpm) + 0.5;
    layer.appendChild(createTimelineLine(0, y, TIMELINE_WIDTH, y, color, false, timelineUtils.getGuideStrokeWidth()));
  }
}

function getTapTimelineVerticalTicks(timelineHeight) {
  const maxGuide = Math.floor(timelineHeight / 30) * 30;
  const ticks = [];
  for (let bpm = 30; bpm <= maxGuide; bpm += 30) {
    ticks.push({
      position: timelineHeight - bpm,
      label: bpm < maxGuide - 30 ? String(bpm) : ''
    });
  }
  return ticks;
}

function getTapTimelineTitleY(timelineHeight) {
  const maxGuide = Math.floor(timelineHeight / 30) * 30;
  const topGuideY = Math.floor(timelineHeight - maxGuide) + 0.5;
  return Math.min(timelineHeight - 8, topGuideY + 22);
}

function getTapTimelineHorizontalTicks() {
  const tapsPerTick = 20;
  const ticks = [];
  for (let tap = 0; tap * tapsPerTick * X_STEP <= TIMELINE_WIDTH; tap++) {
    ticks.push({ position: tap * tapsPerTick * X_STEP, label: String(tap * tapsPerTick) });
  }
  return ticks;
}

function drawTargetLine(layer, color, timelineHeight) {
  const targetValue = parseFloat(targetInput.value);
  const y = timelineHeight - targetValue + 0.5;
  layer.appendChild(createTimelineLine(0, y, TIMELINE_WIDTH, y, color));
}

function getTimelineHeight() {
  return timelineUtils.getHeight(timelineSvg, MIN_TIMELINE_HEIGHT);
}

function syncTimelineViewport(height) {
  timelineUtils.syncViewBox(timelineSvg, TIMELINE_WIDTH, height);
}

function setupTimelineResizeHandling() {
  if (disconnectTimelineResize) {
    disconnectTimelineResize();
  }

  disconnectTimelineResize = timelineUtils.observeResize({
    svg: timelineSvg,
    container: document.getElementById("timeline-container"),
    onResize: redrawTimeline
  });
}

function setupTimelineFollow() {
  if (!timelineScroll || !timelineUtils?.createFollowController) return;

  timelineFollow?.destroy();
  timelineFollow = timelineUtils.createFollowController({
    scrollElement: timelineScroll,
    onEnabledChange: (enabled) => {
      followTimeline = enabled;
      localStorage.setItem("tap_pad.timeline_follow", followTimeline ? "1" : "0");
      applyTimelineControlButtons();
    }
  });
  timelineFollow.setEnabled(followTimeline);
}

function createTimelineLine(x1, y1, x2, y2, color, snap = true, strokeWidth = 1) {
  return svgUtils.createLine({
    x1,
    y1,
    x2,
    y2,
    stroke: color,
    strokeWidth,
    crisp: true,
    snap
  });
}

function createTimelinePath(points, color) {
  return svgUtils.createPath({
    points,
    stroke: color,
    strokeWidth: 1,
    fill: "none",
    crisp: true
  });
}

function getCssVariable(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function clampTargetValue(value) {
  return Math.min(320, Math.max(30, value));
}

let volumeIncreaseInterval = null;
let volumeDecreaseInterval = null;

function getDefaultTargetValue() {
  const globalBpm = parseFloat(localStorage.getItem('global.default_bpm'));
  return !isNaN(globalBpm) ? globalBpm : 120;
}

function setTargetValue(value, persist = true) {
  const nextValue = clampTargetValue(value);
  targetInput.value = String(nextValue);
  if (persist) {
    localStorage.setItem("tap_pad.target", String(nextValue));
  }
  redrawTimeline();
  syncTargetKnobAngle();
}

function increaseVolume() {
  soundVolume = clampVolume(soundVolume + 1);
  if (volumeSlider) volumeSlider.value = String(soundVolume);
  globalThis.syncLinkedRangeField?.(volumeSlider);
  localStorage.setItem("tap_pad.volume", String(soundVolume));
}

function decreaseVolume() {
  soundVolume = clampVolume(soundVolume - 1);
  if (volumeSlider) volumeSlider.value = String(soundVolume);
  globalThis.syncLinkedRangeField?.(volumeSlider);
  localStorage.setItem("tap_pad.volume", String(soundVolume));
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

function handleHold(startFn, stopFn, element) {
  let activePointerId = null;

  const stop = (event) => {
    if (activePointerId === null) return;
    if (event && event.pointerId !== activePointerId) return;
    if (event && typeof element.releasePointerCapture === "function") {
      try {
        element.releasePointerCapture(activePointerId);
      } catch (_) {}
    }
    activePointerId = null;
    stopFn();
  };

  element.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      activePointerId = e.pointerId;
      if (typeof element.setPointerCapture === "function") {
        try {
          element.setPointerCapture(activePointerId);
        } catch (_) {}
      }
      startFn();
    }
  );

  element.addEventListener("pointerup", stop);
  element.addEventListener("pointercancel", stop);
}

if (volumeIncreaseButton && volumeDecreaseButton) {
  handleHold(startHoldVolumeIncrease, stopHoldVolumeIncrease, volumeIncreaseButton);
  handleHold(startHoldVolumeDecrease, stopHoldVolumeDecrease, volumeDecreaseButton);
}

function syncTargetKnobAngle() {
  if (!targetKnob || !targetInput) return;
  const current = parseFloat(targetInput.value || `${getDefaultTargetValue()}`);
  const value = Number.isFinite(current) ? current : getDefaultTargetValue();
  const min = 30;
  const max = 320;
  const ratio = Math.min(1, Math.max(0, (value - min) / (max - min)));
  const angle = -135 + ratio * 270;
  targetKnob.style.setProperty("--knob-angle", `${angle}deg`);
}

function attachKnobBehavior(knob, handlers) {
  let isDragging = false;
  let dragStartY = 0;
  let dragMoved = false;
  let suppressClick = false;
  let dragStartValue;

  knob.addEventListener("click", () => {
    if (suppressClick) {
      suppressClick = false;
    }
  });

  knob.addEventListener("wheel", (event) => {
    event.preventDefault();
    handlers.onWheel(event.deltaY > 0 ? -1 : 1);
  }, { passive: false });

  knob.addEventListener("keydown", (event) => {
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      event.preventDefault();
      handlers.onWheel(1);
    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      event.preventDefault();
      handlers.onWheel(-1);
    } else if (event.key === "Home" && typeof handlers.onHome === "function") {
      event.preventDefault();
      handlers.onHome();
    } else if (event.key === "End" && typeof handlers.onEnd === "function") {
      event.preventDefault();
      handlers.onEnd();
    }
  });

  knob.addEventListener("dblclick", (event) => {
    event.preventDefault();
    handlers.onDoubleClick();
  });

  knob.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    if (typeof knob.focus === "function") {
      knob.focus({ preventScroll: true });
    }
    isDragging = true;
    dragStartY = event.clientY;
    dragMoved = false;
    suppressClick = false;
    dragStartValue = handlers.onDragStart();
    if (typeof knob.setPointerCapture === "function") {
      try {
        knob.setPointerCapture(event.pointerId);
      } catch (_) {
        // Ignore capture failures; drag still works without explicit capture.
      }
    }
  });

  knob.addEventListener("pointermove", (event) => {
    if (!isDragging) return;
    event.preventDefault();
    if (Math.abs(event.clientY - dragStartY) >= 6) {
      dragMoved = true;
    }
    handlers.onDragMove({ startValue: dragStartValue, deltaY: dragStartY - event.clientY });
  });

  const endDrag = (event) => {
    if (!isDragging) return;
    isDragging = false;
    if (dragMoved) {
      suppressClick = true;
    }
    if (typeof knob.releasePointerCapture === "function") {
      try {
        knob.releasePointerCapture(event.pointerId);
      } catch (_) {
        // Ignore if capture was never acquired.
      }
    }
  };

  knob.addEventListener("pointerup", endDrag);
  knob.addEventListener("pointercancel", endDrag);
}

function initTargetKnob() {
  if (!targetKnob || !targetInput) return;

  syncTargetKnobAngle();

  attachKnobBehavior(targetKnob, {
    onWheel: (direction) => {
      setTargetValue((parseFloat(targetInput.value) || getDefaultTargetValue()) + direction);
    },
    onHome: () => {
      const min = targetInput.min === "" ? 30 : parseFloat(targetInput.min);
      setTargetValue(Number.isFinite(min) ? min : 30);
    },
    onEnd: () => {
      const max = targetInput.max === "" ? 320 : parseFloat(targetInput.max);
      setTargetValue(Number.isFinite(max) ? max : 320);
    },
    onDoubleClick: () => {
      setTargetValue(getDefaultTargetValue());
    },
    onDragStart: () => parseFloat(targetInput.value || `${getDefaultTargetValue()}`) || getDefaultTargetValue(),
    onDragMove: ({ startValue, deltaY }) => {
      const nextValue = startValue + Math.round(deltaY);
      setTargetValue(nextValue);
    },
  });
}

function makeKeyboardActivatable(button, actionFn) {
  if (!button) return;
  button.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      actionFn();
    }
  });
}

makeKeyboardActivatable(volumeIncreaseButton, increaseVolume);
makeKeyboardActivatable(volumeDecreaseButton, decreaseVolume);

// END OF FILE
