// Pekosoft Player
// pekosoft.net/js/player.js

// Variable declarations
const audioFileInput = document.getElementById('audio-file');
const mediaElement = document.getElementById('audio-player');
const isVideoPlayer = document.body?.dataset.videoPlayer === 'true';
const videoAdapter = isVideoPlayer ? window.PekoVideoPlayerAdapter : null;
const videoSession = videoAdapter?.createTransport(mediaElement);
const selectionLoopTransport = isVideoPlayer ? null : window.PekoAudioSelectionLoop?.create({
    media: mediaElement,
    getContext: () => mainAudioContext,
    getDestination: () => audioPlayerSource
});
const audioPlayer = videoSession?.transport || selectionLoopTransport?.transport || mediaElement;
const videoExportFormat = document.getElementById('video-export-format');
let videoMediaPromise = null;
let videoExportRunning = false;
let videoClipboardSegments = null;
let videoInstrument = null;
let cameraMonitor = null;
let cameraMonitorGain = null;
let videoLoadGeneration = 0;
const cameraTakeFiles = new WeakSet();

const ejectButton = document.getElementById('eject-button');
const playButton = document.getElementById('play-button');
const prevButton = document.getElementById('prev-button');
const nextButton = document.getElementById('next-button');
const stopButton = document.getElementById('stop-button');
const recordButton = document.getElementById('record-button');
const downloadButton = document.getElementById('download-button');
const addPlaylistSnapshotButton = document.getElementById('add-playlist-snapshot-button');
const openInAudioPlayerButton = document.getElementById('open-in-audio-player-button');
const toggleLoop = document.getElementById('toggle-loop-button');
const playbackModeSelect = document.getElementById('playback-mode-select');
const monitoringSelect = document.getElementById('monitoring-select');
const playlistPlayback = isVideoPlayer ? null : window.AudioPlaylistPlayback;
const playlistTempo = isVideoPlayer ? null : window.AudioPlaylistTempo;
const playlistDetails = isVideoPlayer ? null : window.AudioPlaylistDetails;
const toggleSound = document.getElementById('toggle-sound-button');
const resetButton = document.getElementById('reset-button');
const toggleInput = document.getElementById('toggle-input-button');

const canvas = document.getElementById('waveform');
const canvasCtx = canvas.getContext('2d');
const staticCanvas = document.getElementById('static-waveform');
const staticCanvasCtx = staticCanvas.getContext('2d');
const volumeCanvas = document.getElementById('volume-meter');
const volumeCtx = volumeCanvas.getContext('2d');
const freqCanvas = document.getElementById('frequency-analyzer');
const freqCtx = freqCanvas.getContext('2d');

const progressSlider = document.getElementById('progress-slider');
const seekBackward = document.getElementById('seek-backward-button');
const seekForward = document.getElementById('seek-forward-button');

const volumeSlider = document.getElementById('volume-slider');
const volumeDecreaseButton = document.getElementById('volume-decrease-button');
const volumeIncreaseButton = document.getElementById('volume-increase-button');

const timerElement = document.getElementById('timer');
const toolTimerDisplayElement = document.getElementById('tool-timer-display');
const durationDisplayElement = document.getElementById('duration-display');
const selectionDisplayElement = document.getElementById('selection-display');
const remainingDisplayElement = document.getElementById('remaining-display');
const bpmInput = document.getElementById('bpm-input');
const snapNoteSelect = document.getElementById('snap-note-select');
const audioInput = document.getElementById('audio-input');
const panelTextElement = document.getElementById('player-text');
const copyButton = document.getElementById('copy-button');
const guidesButton = document.getElementById('guides-button');
window.addEventListener('pekosoft:timeline-bright-change', () => redrawTimelineCanvas());
window.addEventListener('pekosoft:alpha-change', () => redrawTimelineCanvas());
const timelineZoomButton = document.getElementById('timeline-zoom-button');
const rulersButton = document.getElementById('rulers-button');
const secondsRulerButton = document.getElementById('timeline-seconds-button');
const snapButton = document.getElementById('snap-button');
const timelinePanButton = document.getElementById('timeline-pan-button');
const waveformColorButton = document.getElementById('waveform-color-button');
const panelMetaButton = document.getElementById('panel-meta-button');
const panelInputButton = document.getElementById('panel-input-button');
const panelPlaylistButton = document.getElementById('panel-playlist-button');
const fadeCurveSelect = document.getElementById('fade-curve-select');
const responseSelect = document.getElementById('response-select');
const recordingFormatSelect = document.getElementById('recording-format-select');
const fadeInButton = document.getElementById('fade-in-button');
const fadeOutButton = document.getElementById('fade-out-button');
const normalizeButton = document.getElementById('normalize-button');
const reverseButton = document.getElementById('reverse-button');
const copyAudioButton = document.getElementById('copy-audio-button');
const cutButton = document.getElementById('cut-button');
const pasteButton = document.getElementById('paste-button');
const deleteButton = document.getElementById('delete-button');
const selectAllButton = document.getElementById('select-all-button');
const selectNoneButton = document.getElementById('select-none-button');
const undoButton = document.getElementById('undo-button');
const redoButton = document.getElementById('redo-button');

const timelineRuler = document.getElementById('timeline-ruler');
const bpmRuler = document.getElementById('bpm-ruler');
const timelineUtils = window.PekoSvgTimeline;
const dbRuler = document.getElementById('player-db-ruler');
const rulerCorner = document.getElementById('player-ruler-corner');
const rulerBottomCorner = document.getElementById('player-ruler-bottom-corner');
const playerRulerLayout = document.querySelector('#timeline-container .player-ruler-layout');

const bassKnob = document.getElementById('bass-knob');
const trebleKnob = document.getElementById('treble-knob');
const balanceKnob = document.getElementById('balance-knob');
const speedKnob = document.getElementById('speed-knob');
const bassValueInput = document.getElementById('bass-value');
const trebleValueInput = document.getElementById('treble-value');
const balanceValueInput = document.getElementById('balance-value');
const speedValueInput = document.getElementById('speed-value');

const toolLevelButton = document.getElementById('tool-level-button');
const toolGuidesButton = document.getElementById('tool-guides-button');
const toolSpectroscopeButton = document.getElementById('tool-spectroscope-button');
const toolSpectrogramButton = document.getElementById('tool-spectrogram-button');
const toolOscilloscopeButton = document.getElementById('tool-oscilloscope-button');

const playheadCanvas = document.getElementById('playhead');
const playheadCtx = playheadCanvas.getContext('2d');
const timelineScroll = document.querySelector('#timeline-container .timeline-scroll');
const playerTimeline = document.querySelector('#timeline-container .player-timeline');
const timelineRulerGroups = document.querySelectorAll('#timeline-container .timeline-rulers');
const waveformOverlay = document.querySelector('#timeline-container .waveform-overlay');
const timelineCrosshair = waveformOverlay?.querySelector('.timeline-crosshair');
const timelineCrosshairReadout = timelineCrosshair?.querySelector('.timeline-crosshair-tooltip');
let timelineCrosshairOn = false;
let timelineCrosshairPointer = null;

const cssVars = getComputedStyle(document.documentElement);
const colorPrimary = cssVars.getPropertyValue('--color1').trim();
const colorSecondary = cssVars.getPropertyValue('--color2').trim();
const colorWhite = cssVars.getPropertyValue('--white').trim();
let colorGrey1 = cssVars.getPropertyValue('--grey1').trim();
window.addEventListener('interface-color-change', (event) => {
    colorGrey1 = event.detail.color;
    redrawTimelineCanvas();
});
const colorGrey2 = cssVars.getPropertyValue('--grey2').trim();
const PLAYER_TIMELINE_DETAIL_WIDTH = 4096;
const PLAYER_TIMELINE_EMPTY_DURATION = 60;

function updateMetersSourceBridge() {
    const meterChannels = stereoPanner && (loadedChannelCount > 1 || playerKnobState.balance !== 0) ? 2 : loadedChannelCount;
    const centeredPre = loadedChannelCount === 1 && meterChannels === 2;
    window.__pekosoftMetersSource = {
        analyser: postAnalyser,
        analyserLeft: postAnalyserLeft,
        analyserRight: postAnalyserRight,
        channelCount: meterChannels,
        loudnessChannelCount: stereoPanner ? 2 : loadedChannelCount,
        pre: {
            analyser: mainAnalyser,
            analyserLeft: centeredPre ? centeredPreLeft : analyserLeft,
            analyserRight: centeredPre ? centeredPreRight : analyserRight,
            channelCount: meterChannels,
            loudnessChannelCount: loadedChannelCount
        },
        sampleRate: mainAudioContext.sampleRate,
        mediaElement: cameraMonitor ? document.getElementById('video-camera-preview') : mediaElement,
        isActive: () => Boolean(cameraMonitor || inputSource || recordingSource || (!audioPlayer.paused && !audioPlayer.ended)),
        isStopped: () => {
            if (cameraMonitor || !audioPlayer.paused) return false;
            if (audioPlayer.ended) return true;
            const t = Number.isFinite(audioPlayer.currentTime) ? audioPlayer.currentTime : 0;
            return t <= 0.02;
        }
    };
}

const STORAGE = {
    input: 'player.input',
    volume: 'player.volume',
    loop: 'player.loop',
    playbackMode: 'player.playback_mode',
    instrumentBright: 'player.instrument_bright',
    instrumentDecimals: 'player.instrument_decimals',
    instrumentCover: 'player.instrument_cover',
    instrumentView: 'player.instrument_view',
    toolMeter: 'player.tool_meter',
    panelSource: 'player.panel_source',
    inputMonitor: 'player.input_monitor',
    showGuides: 'player.show_guides',
    timelineZoom: 'player.timeline_zoom',
    timelineCrosshair: 'player.timeline_crosshair',
    rulers: 'player.rulers',
    secondsRuler: 'player.seconds_ruler',
    workspace: 'player.workspace',
    snap: 'player.snap',
    snapNote: 'player.snap_note',
    timelinePan: 'player.timeline_pan',
    bpm: 'player.bpm',
    waveformMultiColor: 'player.waveform_multi_color',
    fadeCurve: 'player.fade_curve',
    response: 'player.response',
    recordingFormat: 'player.recording_format',
    bass: 'player.bass',
    treble: 'player.treble',
    balance: 'player.balance',
    monitoring: 'player.monitoring',
    speed: 'player.speed'
};

if (isVideoPlayer) {
    for (const key of Object.keys(STORAGE)) STORAGE[key] = STORAGE[key].replace(/^player\./, 'video_player.');
}

function bindInstrumentBright() {
    const button = document.getElementById('instrument-bright-button');
    if (!button) return;
    const isBright = () => {
        const saved = localStorage.getItem(STORAGE.instrumentBright);
        return saved === null ? window.PekoBrightGuides.getGlobal() : saved === 'true';
    };
    const update = () => {
        const enabled = isBright();
        toolTimerDisplayElement?.classList.toggle('timer-bright-active', enabled);
        document.getElementById('instrument-meta-text')?.classList.toggle('timer-bright-active', enabled);
        button.classList.toggle('button-on', enabled);
        button.setAttribute('aria-pressed', String(enabled));
    };
    button.addEventListener('click', () => {
        localStorage.setItem(STORAGE.instrumentBright, String(!isBright()));
        update();
    });
    window.addEventListener('pekosoft:bright-guides-global-change', update);
    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE.instrumentBright) update();
    });
    update();
}

bindInstrumentBright();

let loadedAudioBuffer = null;
let timelineMarkers = [];
let markerChangesPending = false;
let audioClipboardBuffer = null;
let audioClipboardMarkers = [];
let waveformCacheCanvas = null;
let waveformCacheCtx = null;
let waveformPeakCache = null;
let waveformCacheDirty = true;
let generatedAudioObjectUrl = null;
let selectionStartTime = null;
let selectionEndTime = null;
let isWaveformSelecting = false;
let selectionAnchorTime = 0;
let waveformSelectionMode = null;
let isBpmRulerSelectionDragging = false;
let bpmRulerSelectionOffsetSeconds = 0;
const SELECTION_EDGE_HIT_PX = 8;
const MAX_BUFFER_HISTORY = 20;
let undoBufferStack = [];
let redoBufferStack = [];
var playerHistory = null;
const savedPlayerGuides = localStorage.getItem(STORAGE.showGuides);
let showGuides = savedPlayerGuides === null
    ? localStorage.getItem('global.guides') !== 'false'
    : savedPlayerGuides === 'true';
const savedPlayerPan = localStorage.getItem(STORAGE.timelinePan);
let showPanLine = savedPlayerPan === 'true';
const savedPlayerRulers = localStorage.getItem(STORAGE.rulers);
let showRulers = savedPlayerRulers === null
    ? (window.PekoRulers?.getGlobal?.() ?? true)
    : savedPlayerRulers === 'true';
let showSecondsRuler = !secondsRulerButton || localStorage.getItem(STORAGE.secondsRuler) !== 'false';
const savedSnapToBeat = localStorage.getItem(STORAGE.snap);
let snapToBeat = savedSnapToBeat === null ? true : savedSnapToBeat === 'true';
if (savedSnapToBeat === null) {
    localStorage.setItem(STORAGE.snap, 'true');
}
let snapNoteValue = normalizeSnapNoteValue(localStorage.getItem(STORAGE.snapNote));
let loopEnabled = localStorage.getItem(STORAGE.loop) === 'true';
const savedPlaybackMode = localStorage.getItem(STORAGE.playbackMode);
let playbackMode = playlistPlayback?.normalizeMode(savedPlaybackMode);
if (playlistPlayback) {
    loopEnabled = playlistPlayback.normalizeLoop(savedPlaybackMode, loopEnabled);
    localStorage.setItem(STORAGE.playbackMode, playbackMode);
    localStorage.setItem(STORAGE.loop, String(loopEnabled));
}
const randomVisited = new Set();
let transitionPhase = 'tail';
let compositeSession = null;
let compositeRequest = null;

function isCompositeMode() {
    return playbackMode === 'composite';
}

function compositeMembers() {
    return playlist.filter(item => item.file || item.preset);
}

function sameCompositeMembers(items) {
    const current = compositeMembers();
    return current.length === items.length && items.every(item => current.includes(item));
}

function disposeComposite() {
    compositeRequest = null;
    if (!compositeSession) return;
    compositeSession = null;
    audioPlayer.pause();
    revokeGeneratedAudioUrl();
    audioPlayer.removeAttribute('src');
    audioPlayer.load();
    loadedAudioBuffer = null;
    downloadButton.dataset.audioUrl = '';
    clearStaticWaveform();
    clearMetaInfo();
    playButton.classList.remove('button-on');
}

async function toggleCompositePlayback() {
    if (compositeRequest) {
        disposeComposite();
        playButton.classList.remove('button-on');
        updateActionButtonStates();
        return;
    }
    if (compositeSession && sameCompositeMembers(compositeSession.items)) {
        if (!audioPlayer.paused && !audioPlayer.ended) await pausePlaybackWithResponse();
        else {
            if (audioPlayer.ended || audioPlayer.currentTime >= audioPlayer.duration) audioPlayer.currentTime = 0;
            await startPlaybackWithResponse();
        }
        playButton.classList.toggle('button-on', !audioPlayer.paused && !audioPlayer.ended);
        syncVisualFreeze();
        renderPlaylist();
        updateActionButtonStates();
        return;
    }
    disposeComposite();
    const items = compositeMembers();
    if (playlist.some(item => item.mediaLoading)) {
        window.PekoStatus?.show('Wait for the playlist files to finish loading.');
        return;
    }
    if (!items.length) return;
    audioPlayer.pause();
    savePlayerWorkspace();
    const request = { items };
    compositeRequest = request;
    const isCurrent = () => compositeRequest === request && isCompositeMode() && sameCompositeMembers(items);
    playButton.classList.add('button-on');
    window.PekoStatus?.show('Preparing Composite…');
    try {
        await mainAudioContext.resume();
        const buffer = await playlistPlayback.mixComposite(mainAudioContext, items, async item => {
            let decoded = item.preset
                ? window.PekoTestTones.generateBuffer(mainAudioContext, item.preset)
                : await mainAudioContext.decodeAudioData(await item.file.arrayBuffer());
            if (decoded.numberOfChannels > 2) {
                const context = new OfflineAudioContext(2, decoded.length, decoded.sampleRate);
                const source = context.createBufferSource();
                source.buffer = decoded;
                source.connect(context.destination);
                source.start();
                decoded = await context.startRendering();
            }
            return decoded;
        }, isCurrent);
        if (!buffer || !isCurrent()) return;
        const wav = playlistPlayback.compositeWav(buffer);
        // Do not replace the saved working copy or any playlist source.
        currentPlaylistItem = null;
        currentPlaylistIndex = -1;
        workspaceReady = false;
        revokeGeneratedAudioUrl();
        const url = URL.createObjectURL(wav);
        generatedAudioObjectUrl = url;
        compositeSession = { items };
        audioPlayer.src = url;
        downloadButton.dataset.audioUrl = url;
        downloadButton.dataset.audioType = wav.type;
        drawStaticWaveform(buffer);
        displayFileInfo({ name: 'Composite', size: wav.size, type: wav.type }, buffer);
        const tempi = items.map(item => item.manualBpm ?? item.taggedBpm);
        if (tempi[0] != null && tempi.every(value => value === tempi[0])) setBpmValue(tempi[0]);
        await startPlaybackWithResponse();
        if (isCurrent()) window.PekoStatus?.show('Composite: ' + items.length + ' tracks');
    } catch (error) {
        if (isCurrent()) {
            disposeComposite();
            window.PekoStatus?.show('Composite could not play. Check the playlist files and try again.');
            console.warn('Composite playback failed:', error);
        }
    } finally {
        if (compositeRequest === request) compositeRequest = null;
        if (compositeRequest) return;
        playButton.classList.toggle('button-on', !audioPlayer.paused && !audioPlayer.ended);
        syncVisualFreeze();
        renderPlaylist();
        updateActionButtonStates();
    }
}
let bpmValue = (() => {
    const parsed = parseFloat(localStorage.getItem(STORAGE.bpm));
    return Number.isFinite(parsed) ? Math.max(1, Math.min(400, parsed)) : 120;
})();
const savedWaveformMultiColor = localStorage.getItem(STORAGE.waveformMultiColor);
let showWaveformMultiColor = savedWaveformMultiColor === null ? true : savedWaveformMultiColor === 'true';
if (savedWaveformMultiColor === null) {
    localStorage.setItem(STORAGE.waveformMultiColor, 'true');
}
localStorage.removeItem(isVideoPlayer ? 'video_player.tool_guides' : 'player.tool_guides');
let mediaRecorder;
let pcmRecorderModulePromise = null;
let audioChunks = [];
let startTime;
let timerInterval;
let selectedDeviceId = null;
let inputStream = null;
let inputSource = null;
let recordingStream = null;
let recordingSource = null;
const SYSTEM_AUDIO_INPUT = 'system-audio';
let systemCapture = null;
let systemAudioStream = null;
let systemCaptureRequest = null;
let inputRequestId = 0;
let recordingRequestId = 0;
let recordingPending = false;
let pendingInputRequests = 0;
let responseAnimationFrameId = null;
let responseAnimationToken = 0;

function setButtonGrey(buttonElement, isGrey) {
    if (!buttonElement) return;
    buttonElement.classList.toggle('grey', Boolean(isGrey));
}

function hasLoadedAudioSource() {
    if (videoSession?.isEmpty()) return false;
    return Boolean((audioPlayer.currentSrc || audioPlayer.src || '').trim());
}

function revokeGeneratedAudioUrl() {
    if (!generatedAudioObjectUrl) return;
    URL.revokeObjectURL(generatedAudioObjectUrl);
    generatedAudioObjectUrl = null;
}

function cloneAudioBuffer(buffer) {
    if (!buffer) return null;
    const clone = mainAudioContext.createBuffer(
        buffer.numberOfChannels,
        buffer.length,
        buffer.sampleRate
    );

    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        clone.copyToChannel(buffer.getChannelData(channel), channel);
    }

    return clone;
}

function captureBufferSnapshot() {
    if (!loadedAudioBuffer) return null;
    return {
        buffer: cloneAudioBuffer(loadedAudioBuffer),
        markers: timelineMarkers.slice(),
        selectionStart: selectionStartTime,
        selectionEnd: selectionEndTime,
        position: audioPlayer.currentTime || 0,
        markersModified: typeof markerChangesPending !== "undefined" && markerChangesPending,
        videoSegments: videoSession?.read()
    };
}

function clearBufferHistory() {
    undoBufferStack = [];
    redoBufferStack = [];
    updateActionButtonStates();
}

function pushUndoSnapshot() {
    const snapshot = captureBufferSnapshot();
    if (!snapshot) return;

    undoBufferStack.push(snapshot);
    if (undoBufferStack.length > MAX_BUFFER_HISTORY) {
        undoBufferStack.shift();
    }

    redoBufferStack = [];
    return snapshot;
}

async function restoreBufferSnapshot(snapshot) {
    if (!snapshot?.buffer) return;
    loadedAudioBuffer = cloneAudioBuffer(snapshot.buffer);
    timelineMarkers = snapshot.markers.slice();
    selectionStartTime = snapshot.selectionStart;
    selectionEndTime = snapshot.selectionEnd;
    if (videoSession && snapshot.videoSegments) videoSession.replace(snapshot.videoSegments);
    updateLoopPlaybackMode();
    updateSelectionDisplay();
    waveformCacheDirty = true;
    redrawTimelineCanvas();
    await refreshAudioSourceFromBuffer();
    updateActionButtonStates();
}

async function undoWaveformEdit() {
    if (typeof playerHistory !== 'undefined' && playerHistory) return playerHistory.undo();
    if (!loadedAudioBuffer || undoBufferStack.length === 0) return;

    const currentSnapshot = captureBufferSnapshot();
    if (currentSnapshot) {
        redoBufferStack.push(currentSnapshot);
    }

    const previousSnapshot = undoBufferStack.pop();
    await restoreBufferSnapshot(previousSnapshot);
}

async function redoWaveformEdit() {
    if (typeof playerHistory !== 'undefined' && playerHistory) return playerHistory.redo();
    if (!loadedAudioBuffer || redoBufferStack.length === 0) return;

    const currentSnapshot = captureBufferSnapshot();
    if (currentSnapshot) {
        undoBufferStack.push(currentSnapshot);
        if (undoBufferStack.length > MAX_BUFFER_HISTORY) {
            undoBufferStack.shift();
        }
    }

    const nextSnapshot = redoBufferStack.pop();
    await restoreBufferSnapshot(nextSnapshot);
}

function getSelectedFadeCurve() {
    const mode = fadeCurveSelect?.value || 'sinusoid';
    return mode === 'linear' || mode === 'exponential' || mode === 'logarithmic' ? mode : 'sinusoid';
}

function parseCssColorToRgb(colorValue, fallback = { r: 255, g: 255, b: 255 }) {
    if (typeof colorValue !== 'string') return fallback;

    const value = colorValue.trim();
    if (value.startsWith('#')) {
        const hex = value.slice(1);
        if (hex.length === 3) {
            return {
                r: parseInt(hex[0] + hex[0], 16),
                g: parseInt(hex[1] + hex[1], 16),
                b: parseInt(hex[2] + hex[2], 16)
            };
        }

        if (hex.length === 6) {
            return {
                r: parseInt(hex.slice(0, 2), 16),
                g: parseInt(hex.slice(2, 4), 16),
                b: parseInt(hex.slice(4, 6), 16)
            };
        }
    }

    const rgbMatch = value.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
    if (rgbMatch) {
        return {
            r: Number(rgbMatch[1]),
            g: Number(rgbMatch[2]),
            b: Number(rgbMatch[3])
        };
    }

    return fallback;
}

function mixRgb(lowRgb, highRgb, ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    return {
        r: Math.round(lowRgb.r + (highRgb.r - lowRgb.r) * clamped),
        g: Math.round(lowRgb.g + (highRgb.g - lowRgb.g) * clamped),
        b: Math.round(lowRgb.b + (highRgb.b - lowRgb.b) * clamped)
    };
}

function saturateRgb(rgb, amount = 1.2) {
    const luma = (0.2126 * rgb.r) + (0.7152 * rgb.g) + (0.0722 * rgb.b);
    const scale = Math.max(0, amount);
    return {
        r: Math.max(0, Math.min(255, Math.round(luma + ((rgb.r - luma) * scale)))),
        g: Math.max(0, Math.min(255, Math.round(luma + ((rgb.g - luma) * scale)))),
        b: Math.max(0, Math.min(255, Math.round(luma + ((rgb.b - luma) * scale))))
    };
}

function getWaveformLowBandAlpha(sampleRate = 44100) {
    const dt = 1 / Math.max(1, sampleRate || 44100);
    const rc = 1 / (2 * Math.PI * 280);
    return dt / (rc + dt);
}

function measureWaveformSpan(samples, start, end, alpha, low) {
    let min = 1;
    let max = -1;
    let lowEnergy = 0;
    let highEnergy = 0;
    for (let i = start; i < end; i++) {
        const sample = samples[i];
        if (sample < min) min = sample;
        if (sample > max) max = sample;
        low += (sample - low) * alpha;
        lowEnergy += Math.abs(low);
        highEnergy += Math.abs(sample - low);
    }
    return { min, max, low, lowEnergy, highEnergy };
}

function getWaveformBandMixRatio(lowLevel, highLevel) {
    const safeLow = Math.max(0, lowLevel);
    const safeHigh = Math.max(0, highLevel);
    const lowWithOverlap = (safeLow * 1.02) + (safeHigh * 0.18);
    const highWithOverlap = (safeHigh * 1.12) + (safeLow * 0.30);
    const sum = lowWithOverlap + highWithOverlap;

    if (sum <= 0) {
        return 0.5;
    }

    const baseRatio = highWithOverlap / sum;
    const centered = baseRatio - 0.5;
    const contrasted = 0.5 + (centered * 1.38);
    return Math.max(0, Math.min(1, contrasted));
}

function getWaveformBandColor(lowRgb, highRgb, ratio) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const blendStart = 0.43;
    const blendEnd = 0.57;

    if (clamped <= blendStart) {
        return lowRgb;
    }

    if (clamped >= blendEnd) {
        return highRgb;
    }

    const localRatio = (clamped - blendStart) / (blendEnd - blendStart);
    const mixed = mixRgb(lowRgb, highRgb, localRatio);
    return saturateRgb(mixed, 1.26);
}

function rgbToCss(rgb) {
    return `rgb(${rgb.r},${rgb.g},${rgb.b})`;
}

function updateWaveformColorButtonState() {
    if (!waveformColorButton) return;
    waveformColorButton.classList.toggle('button-on', showWaveformMultiColor);
}

function clampBpm(value) {
    const parsed = Math.round(parseFloat(value));
    if (!Number.isFinite(parsed)) return 120;
    return Math.max(1, Math.min(400, parsed));
}

function setBpmValue(value, persist = true) {
    bpmValue = clampBpm(value);
    if (bpmInput) {
        bpmInput.value = String(bpmValue);
    }
    if (persist) {
        localStorage.setItem(STORAGE.bpm, String(bpmValue));
    }
    redrawTimelineCanvas();
}

function updateRulersButtonState() {
    if (!rulersButton) return;
    rulersButton.classList.toggle('button-on', showRulers);
    rulersButton.setAttribute('aria-pressed', showRulers ? 'true' : 'false');
}

function updateSnapButtonState() {
    if (!snapButton) return;
    snapButton.classList.toggle('button-on', snapToBeat);
}

function getAllowedSnapNotes() {
    return ['8/1', '4/1', '2/1', '1/1', '1/2', '1/4', '1/8', '1/16', '1/32', '1/64', '1/128'];
}

function normalizeSnapNoteValue(value) {
    const allowed = getAllowedSnapNotes();
    return allowed.includes(value) ? value : '1/4';
}

function getSnapNoteRatio() {
    const [numeratorRaw, denominatorRaw] = normalizeSnapNoteValue(snapNoteValue).split('/');
    const numerator = Math.max(1, parseInt(numeratorRaw, 10));
    const denominator = Math.max(1, parseInt(denominatorRaw, 10));
    return numerator / denominator;
}

function getBeatSeconds() {
    const bpm = Math.max(1, bpmValue);
    return 60 / bpm;
}

function getSnapStepSeconds() {
    const quarterBeatSeconds = getBeatSeconds();
    const noteRatio = getSnapNoteRatio();
    return quarterBeatSeconds * 4 * noteRatio;
}

function snapSecondsToBeat(seconds, duration = loadedAudioBuffer?.duration || audioPlayer.duration || 0) {
    if (!snapToBeat) {
        return seconds;
    }

    if (!Number.isFinite(seconds)) {
        return seconds;
    }

    const snapStepSeconds = getSnapStepSeconds();
    if (!Number.isFinite(snapStepSeconds) || snapStepSeconds <= 0) {
        return seconds;
    }

    const snapped = Math.round(seconds / snapStepSeconds) * snapStepSeconds;
    if (!Number.isFinite(duration) || duration <= 0) {
        return Math.max(0, snapped);
    }

    return Math.max(0, Math.min(duration, snapped));
}

function getCurveRatio(ratio, mode = getSelectedFadeCurve()) {
    const clampedRatio = Math.max(0, Math.min(1, ratio));

    if (mode === 'linear') {
        return clampedRatio;
    }

    if (mode === 'exponential') {
        const intensity = 4;
        return (Math.exp(intensity * clampedRatio) - 1) / (Math.exp(intensity) - 1);
    }

    if (mode === 'logarithmic') {
        const intensity = 9;
        return Math.log1p(intensity * clampedRatio) / Math.log1p(intensity);
    }

    return (1 - Math.cos(Math.PI * clampedRatio)) / 2;
}

function hasActiveSelection() {
    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        return false;
    }

    if (!Number.isFinite(selectionStartTime) || !Number.isFinite(selectionEndTime)) {
        return false;
    }

    return Math.abs(selectionEndTime - selectionStartTime) > (1 / loadedAudioBuffer.sampleRate);
}

function getSelectionBoundsSeconds() {
    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        return null;
    }

    if (!hasActiveSelection()) {
        return {
            start: 0,
            end: loadedAudioBuffer.duration,
            fromSelection: false
        };
    }

    const duration = loadedAudioBuffer.duration;
    const start = Math.max(0, Math.min(duration, Math.min(selectionStartTime, selectionEndTime)));
    const end = Math.max(0, Math.min(duration, Math.max(selectionStartTime, selectionEndTime)));

    return {
        start,
        end,
        fromSelection: true
    };
}

function setWaveformSelection(startSeconds, endSeconds) {
    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        selectionStartTime = null;
        selectionEndTime = null;
        updateSelectionDisplay();
        redrawTimelineCanvas();
        updateActionButtonStates();
        return;
    }

    const duration = loadedAudioBuffer.duration;
    const clampedStart = Math.max(0, Math.min(duration, startSeconds));
    const clampedEnd = Math.max(0, Math.min(duration, endSeconds));
    const snappedStart = snapSecondsToBeat(clampedStart, duration);
    const snappedEnd = snapSecondsToBeat(clampedEnd, duration);

    selectionStartTime = snappedStart;
    selectionEndTime = snappedEnd;

    updateLoopPlaybackMode();
    updateSelectionDisplay();
    redrawTimelineCanvas();
    updateActionButtonStates();
}

function clearWaveformSelection() {
    selectionStartTime = null;
    selectionEndTime = null;
    updateLoopPlaybackMode();
    updateSelectionDisplay();
    redrawTimelineCanvas();
    updateActionButtonStates();
}

function getSelectionLoopBounds() {
    if (!hasActiveSelection()) {
        return null;
    }

    const duration = audioPlayer.duration || loadedAudioBuffer?.duration || 0;
    if (!Number.isFinite(duration) || duration <= 0) {
        return null;
    }

    const start = Math.max(0, Math.min(duration, Math.min(selectionStartTime, selectionEndTime)));
    const end = Math.max(0, Math.min(duration, Math.max(selectionStartTime, selectionEndTime)));
    const minimumSpan = 1 / Math.max(1, loadedAudioBuffer?.sampleRate || 1);

    if ((end - start) <= minimumSpan) {
        return null;
    }

    return { start, end };
}

function isSelectionLoopEnabled() {
    return loopEnabled && (!playlistPlayback || playbackMode === 'one');
}

function updateLoopPlaybackMode() {
    const loopSelection = isSelectionLoopEnabled() ? getSelectionLoopBounds() : null;
    audioPlayer.loop = loopEnabled && (!playlistPlayback || playbackMode === 'one' || isCompositeMode()) && !loopSelection;
    selectionLoopTransport?.setSelection(loopSelection ? loadedAudioBuffer : null, loopSelection);
    if (toggleLoop) {
        toggleLoop.classList.toggle('button-on', loopEnabled);
        toggleLoop.setAttribute('aria-pressed', String(loopEnabled));
    }
}

function applySelectionLoopIfNeeded() {
    if (!isSelectionLoopEnabled() || selectionLoopTransport?.active) {
        return false;
    }

    const loopSelection = getSelectionLoopBounds();
    if (!loopSelection) {
        return false;
    }

    const epsilonSeconds = Math.max(0.005, 1 / Math.max(1, loadedAudioBuffer?.sampleRate || 1));
    const now = audioPlayer.currentTime || 0;

    if (now < (loopSelection.end - epsilonSeconds)) {
        return false;
    }

    const duration = audioPlayer.duration || loadedAudioBuffer?.duration || 0;
    audioPlayer.currentTime = loopSelection.start;
    progressSlider.max = duration;
    progressSlider.value = String(loopSelection.start);
    setRemainingDisplay(duration - loopSelection.start);
    updateTimeFieldBars();
    drawPlayhead();
    syncTimelineScrollPosition();
    return true;
}

function selectAllWaveform() {
    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        return;
    }

    setWaveformSelection(0, loadedAudioBuffer.duration);
}

function getWaveformPointerTime(event) {
    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        return null;
    }

    const rect = staticCanvas.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;

    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const rawTime = ratio * loadedAudioBuffer.duration;
    return snapSecondsToBeat(rawTime, loadedAudioBuffer.duration);
}

function getWaveformPointerX(event) {
    const rect = staticCanvas.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;
    return Math.max(0, Math.min(rect.width, event.clientX - rect.left));
}

function getCanvasPointerX(event, canvasElement) {
    if (!canvasElement) return null;

    const rect = canvasElement.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;

    return Math.max(0, Math.min(rect.width, event.clientX - rect.left));
}

function getCanvasPointerTime(event, canvasElement, shouldSnapToBeat = false) {
    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        return null;
    }

    const pointerX = getCanvasPointerX(event, canvasElement);
    if (!Number.isFinite(pointerX)) return null;

    const rect = canvasElement.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;

    const ratio = Math.max(0, Math.min(1, pointerX / rect.width));
    const rawTime = ratio * loadedAudioBuffer.duration;
    return shouldSnapToBeat ? snapSecondsToBeat(rawTime, loadedAudioBuffer.duration) : rawTime;
}

function getSelectionEdgeAtX(pointerX, pointerType = 'mouse') {
    if (!hasActiveSelection() || !loadedAudioBuffer || loadedAudioBuffer.duration <= 0) {
        return null;
    }

    const rect = staticCanvas.getBoundingClientRect();
    if (!rect || rect.width <= 0) return null;

    const hitPx = pointerType === 'touch' ? Math.max(SELECTION_EDGE_HIT_PX, 24) : SELECTION_EDGE_HIT_PX;

    const start = Math.min(selectionStartTime, selectionEndTime);
    const end = Math.max(selectionStartTime, selectionEndTime);
    const startX = (start / loadedAudioBuffer.duration) * rect.width;
    const endX = (end / loadedAudioBuffer.duration) * rect.width;

    if (Math.abs(pointerX - startX) <= hitPx) {
        return 'start';
    }

    if (Math.abs(pointerX - endX) <= hitPx) {
        return 'end';
    }

    return null;
}

function updateWaveformSelectionCursor(event) {
    if (!staticCanvas) return;

    if (!hasActiveSelection()) {
        staticCanvas.style.cursor = 'crosshair';
        return;
    }

    const pointerX = event ? getWaveformPointerX(event) : null;
    if (!Number.isFinite(pointerX)) {
        staticCanvas.style.cursor = 'crosshair';
        return;
    }

    const edge = getSelectionEdgeAtX(pointerX, event?.pointerType || 'mouse');
    staticCanvas.style.cursor = edge ? 'ew-resize' : 'crosshair';
}

function updateBpmRulerSelectionCursor(event) {
    if (!bpmRuler) return;

    if (isBpmRulerSelectionDragging) {
        bpmRuler.style.cursor = 'move';
        return;
    }

    const pointerX = event ? getCanvasPointerX(event, bpmRuler) : null;
    if (!Number.isFinite(pointerX)) {
        bpmRuler.style.cursor = '';
        return;
    }

    const bounds = getSelectionPixelBoundsForWidth(bpmRuler.viewBox.baseVal.width);
    if (!bounds) {
        bpmRuler.style.cursor = '';
        return;
    }

    bpmRuler.style.cursor = pointerX >= bounds.x1 && pointerX <= bounds.x2 ? 'move' : '';
}

function writeStringToDataView(view, offset, text) {
    for (let index = 0; index < text.length; index++) {
        view.setUint8(offset + index, text.charCodeAt(index));
    }
}

function encodeAudioBufferToWavBlob(audioBuffer, markers = []) {
    const channelCount = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const frameCount = audioBuffer.length;
    const interleaved = new Float32Array(frameCount * channelCount);

    let cursor = 0;
    const channels = [];
    for (let channel = 0; channel < channelCount; channel++) {
        channels.push(audioBuffer.getChannelData(channel));
    }

    for (let sampleIndex = 0; sampleIndex < frameCount; sampleIndex++) {
        for (let channel = 0; channel < channelCount; channel++) {
            interleaved[cursor++] = channels[channel][sampleIndex];
        }
    }

    const bytesPerSample = 2;
    const dataChunkSize = interleaved.length * bytesPerSample;
    const markerChunks = window.AudioMarkers.encodeWavMarkerChunks(markers, sampleRate);
    const arrayBuffer = new ArrayBuffer(44 + dataChunkSize);
    const view = new DataView(arrayBuffer);

    writeStringToDataView(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataChunkSize + markerChunks.length, true);
    writeStringToDataView(view, 8, 'WAVE');
    writeStringToDataView(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, channelCount, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channelCount * bytesPerSample, true);
    view.setUint16(32, channelCount * bytesPerSample, true);
    view.setUint16(34, 16, true);
    writeStringToDataView(view, 36, 'data');
    view.setUint32(40, dataChunkSize, true);

    let offset = 44;
    for (let index = 0; index < interleaved.length; index++) {
        const sample = Math.max(-1, Math.min(1, interleaved[index]));
        const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(offset, intSample, true);
        offset += bytesPerSample;
    }

    return new Blob([arrayBuffer, markerChunks], { type: 'audio/wav' });
}

async function refreshAudioSourceFromBuffer({ saveWorkingCopy = true } = {}) {
    if (!loadedAudioBuffer) return;
    if (videoSession) {
        const duration = audioPlayer.duration || 0;
        progressSlider.max = duration;
        progressSlider.value = audioPlayer.currentTime;
        setDurationDisplay(duration);
        setRemainingDisplay(duration - audioPlayer.currentTime);
        panelState.meta.duration = formatDurationForPanel(duration);
        if (currentPlaylistItem?.videoHasAudio) applyPanelMetaAnalysis(loadedAudioBuffer);
        renderPanel();
        updateTimeFieldBars();
        drawPlayhead();
        return;
    }

    const wasPlaying = !audioPlayer.paused && !audioPlayer.ended && hasLoadedAudioSource();
    const targetTime = Math.max(0, Math.min(audioPlayer.currentTime || 0, loadedAudioBuffer.duration || 0));
    const editedBlob = encodeAudioBufferToWavBlob(loadedAudioBuffer, timelineMarkers);
    if (saveWorkingCopy && !isVideoPlayer) {
        workspacePendingSeek = targetTime;
        savePlayerWorkingCopy(editedBlob, targetTime);
    }

    revokeGeneratedAudioUrl();
    generatedAudioObjectUrl = URL.createObjectURL(editedBlob);

    audioPlayer.src = generatedAudioObjectUrl;
    if (downloadButton) {
        downloadButton.dataset.audioUrl = generatedAudioObjectUrl;
        downloadButton.dataset.audioType = editedBlob.type;
    }

    await new Promise((resolve) => {
        const handleLoadedMetadata = () => {
            const seekTime = Math.max(0, Math.min(targetTime, audioPlayer.duration || 0));
            audioPlayer.currentTime = seekTime;
            workspacePendingSeek = null;
            progressSlider.max = audioPlayer.duration || 0;
            progressSlider.value = audioPlayer.currentTime || 0;
            setDurationDisplay(audioPlayer.duration || 0);
            setRemainingDisplay((audioPlayer.duration || 0) - (audioPlayer.currentTime || 0));
            updateTimeFieldBars();
            drawPlayhead();
            updateLoopPlaybackMode();

            if (wasPlaying) {
                audioPlayer.play().catch((error) => {
                    console.warn('Playback resume after edit failed:', error);
                });
            }

            resolve();
        };

        audioPlayer.addEventListener('loadedmetadata', handleLoadedMetadata, { once: true });
    });

    // Keep panel analysis in sync after every waveform edit/undo/redo cycle.
    panelState.meta.fileSize = `${(editedBlob.size / 1024 / 1024).toFixed(2)} MB`;
    panelState.meta.duration = formatDurationForPanel(loadedAudioBuffer.duration);
    panelState.meta.sampleRate = `${loadedAudioBuffer.sampleRate} Hz`;
    panelState.meta.channels = loadedAudioBuffer.numberOfChannels;
    panelState.meta.format = 'audio/wav';
    applyPanelMetaAnalysis(loadedAudioBuffer);
    renderPanel();
}

function formatDurationForPanel(durationInSeconds) {
    const safeDuration = Number.isFinite(durationInSeconds) ? Math.max(0, durationInSeconds) : 0;
    const minutes = Math.floor(safeDuration / 60);
    const seconds = Math.floor(safeDuration % 60);
    const milliseconds = Math.floor((safeDuration % 1) * 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}:${milliseconds.toString().padStart(3, '0')}`;
}

function formatAnalysisTimestamp(dateObj = new Date()) {
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    const seconds = String(dateObj.getSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
}

function getProcessSampleBounds() {
    if (!loadedAudioBuffer) return null;

    const range = getSelectionBoundsSeconds();
    if (!range) return null;

    const startSample = Math.max(0, Math.min(loadedAudioBuffer.length, Math.floor(range.start * loadedAudioBuffer.sampleRate)));
    const endSample = Math.max(startSample + 1, Math.min(loadedAudioBuffer.length, Math.ceil(range.end * loadedAudioBuffer.sampleRate)));

    return {
        startSample,
        endSample,
        fromSelection: range.fromSelection
    };
}

function cloneAudioBufferRange(buffer, startSample, endSample) {
    if (!buffer) return null;

    const safeStart = Math.max(0, Math.min(buffer.length, Math.floor(startSample)));
    const safeEnd = Math.max(safeStart, Math.min(buffer.length, Math.ceil(endSample)));
    const sampleLength = safeEnd - safeStart;

    if (sampleLength <= 0) return null;

    const clone = mainAudioContext.createBuffer(
        buffer.numberOfChannels,
        sampleLength,
        buffer.sampleRate
    );

    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        clone.copyToChannel(channelData.subarray(safeStart, safeEnd), channel);
    }

    return clone;
}

function setTimelineCopyButtonsGrey(isGrey) {
    const timelineCopyButtons = document.querySelectorAll('.timeline-copy-button');
    timelineCopyButtons.forEach((button) => {
        setButtonGrey(button, isGrey);
    });
}

function replaceTimelineMarkerRange(markers, start, end, insertedMarkers, insertedLength, sampleRate) {
    const shifted = markers.flatMap((marker) => {
        const sample = Math.round(marker.time * sampleRate);
        if (sample >= start && sample < end) return [];
        const nextSample = sample >= end ? sample + insertedLength - (end - start) : sample;
        return [{ ...marker, sampleOffset: nextSample, time: nextSample / sampleRate }];
    });
    return shifted.concat(insertedMarkers.map((marker) => {
        const sample = start + Math.round(marker.time * sampleRate);
        return { ...marker, sampleOffset: sample, time: sample / sampleRate };
    })).sort((a, b) => a.time - b.time);
}

function copySelectionToAudioClipboard(bounds = getProcessSampleBounds()) {
    if (!loadedAudioBuffer || !bounds) {
        updateActionButtonStates();
        return false;
    }

    const copied = cloneAudioBufferRange(loadedAudioBuffer, bounds.startSample, bounds.endSample);
    if (!copied) {
        updateActionButtonStates();
        return false;
    }

    audioClipboardBuffer = copied;
    const sampleRate = loadedAudioBuffer.sampleRate;
    if (videoSession) videoClipboardSegments = videoAdapter.sliceSegments(videoSession.read() || [],
        bounds.startSample / sampleRate, bounds.endSample / sampleRate);
    audioClipboardMarkers = timelineMarkers.filter((marker) => {
        const sample = Math.round(marker.time * sampleRate);
        return sample >= bounds.startSample && sample < bounds.endSample;
    }).map((marker) => {
        const sample = Math.round(marker.time * sampleRate) - bounds.startSample;
        return { ...marker, sampleOffset: sample, time: sample / sampleRate };
    });
    updateActionButtonStates();
    return true;
}

async function deleteBufferRange(bounds = getProcessSampleBounds(), label = "Delete", icon = "delete") {
    if (!loadedAudioBuffer || !bounds) return;

    const removeStart = Math.max(0, Math.min(loadedAudioBuffer.length, bounds.startSample));
    const removeEnd = Math.max(removeStart + 1, Math.min(loadedAudioBuffer.length, bounds.endSample));
    const removeLength = removeEnd - removeStart;
    if (removeLength <= 0) return;

    const historyBefore = pushUndoSnapshot();

    const sampleRate = loadedAudioBuffer.sampleRate;
    timelineMarkers = replaceTimelineMarkerRange(timelineMarkers, removeStart, removeEnd, [], 0, sampleRate);
    const removeStartSeconds = removeStart / sampleRate;
    const removeDurationSeconds = removeLength / sampleRate;
    let targetTime = Math.max(0, audioPlayer.currentTime || 0);
    if (targetTime > removeStartSeconds) {
        targetTime = Math.max(removeStartSeconds, targetTime - removeDurationSeconds);
    }

    const newLength = loadedAudioBuffer.length - removeLength;
    const channelCount = loadedAudioBuffer.numberOfChannels;

    if (newLength <= 0) {
        loadedAudioBuffer = mainAudioContext.createBuffer(channelCount, 1, sampleRate);
    } else {
        const editedBuffer = mainAudioContext.createBuffer(channelCount, newLength, sampleRate);

        for (let channel = 0; channel < channelCount; channel++) {
            const sourceData = loadedAudioBuffer.getChannelData(channel);
            const targetData = editedBuffer.getChannelData(channel);
            if (removeStart > 0) {
                targetData.set(sourceData.subarray(0, removeStart), 0);
            }
            if (removeEnd < loadedAudioBuffer.length) {
                targetData.set(sourceData.subarray(removeEnd), removeStart);
            }
        }

        loadedAudioBuffer = editedBuffer;
    }

    selectionStartTime = null;
    selectionEndTime = null;
    if (videoSession) videoSession.replace(videoAdapter.replaceSegments(videoSession.read() || [],
        removeStartSeconds, removeEnd / sampleRate), targetTime);
    audioPlayer.currentTime = targetTime;
    updateLoopPlaybackMode();
    updateSelectionDisplay();
    waveformCacheDirty = true;
    redrawTimelineCanvas();
    if (typeof recordPlayerEdit === "function") recordPlayerEdit(label, icon, historyBefore);
    await refreshAudioSourceFromBuffer();
    updateActionButtonStates();
}

async function cutBufferRange() {
    if (!loadedAudioBuffer) return;

    const bounds = getProcessSampleBounds();
    if (!bounds) return;

    if (!copySelectionToAudioClipboard(bounds)) return;
    await deleteBufferRange(bounds, "Cut", "cut");
}

async function pasteClipboardBuffer() {
    if (!audioClipboardBuffer || (videoSession && !videoClipboardSegments?.length)) {
        updateActionButtonStates();
        return;
    }

    if (!loadedAudioBuffer) {
        loadedAudioBuffer = cloneAudioBuffer(audioClipboardBuffer);
        timelineMarkers = audioClipboardMarkers.slice();
        selectionStartTime = 0;
        selectionEndTime = loadedAudioBuffer.duration;
        updateLoopPlaybackMode();
        updateSelectionDisplay();
        waveformCacheDirty = true;
        redrawTimelineCanvas();
        if (typeof recordPlayerEdit === "function") recordPlayerEdit("Paste", "paste", null);
        await refreshAudioSourceFromBuffer();
        updateActionButtonStates();
        return;
    }

    if (loadedAudioBuffer.sampleRate !== audioClipboardBuffer.sampleRate) {
        console.warn('Paste skipped because sample rates do not match.');
        return;
    }

    const sampleRate = loadedAudioBuffer.sampleRate;
    let replaceStart = Math.max(0, Math.min(loadedAudioBuffer.length, Math.floor((audioPlayer.currentTime || 0) * sampleRate)));
    let replaceEnd = replaceStart;

    if (hasActiveSelection()) {
        const selection = getSelectionBoundsSeconds();
        if (selection) {
            replaceStart = Math.max(0, Math.min(loadedAudioBuffer.length, Math.floor(selection.start * sampleRate)));
            replaceEnd = Math.max(replaceStart, Math.min(loadedAudioBuffer.length, Math.ceil(selection.end * sampleRate)));
        }
    }

    const insertedLength = audioClipboardBuffer.length;
    const removedLength = replaceEnd - replaceStart;
    const newLength = loadedAudioBuffer.length - removedLength + insertedLength;
    const channelCount = Math.max(loadedAudioBuffer.numberOfChannels, audioClipboardBuffer.numberOfChannels);

    const historyBefore = pushUndoSnapshot();

    const editedBuffer = mainAudioContext.createBuffer(channelCount, Math.max(1, newLength), sampleRate);
    const insertAt = replaceStart;

    for (let channel = 0; channel < channelCount; channel++) {
        const targetData = editedBuffer.getChannelData(channel);
        const sourceData = channel < loadedAudioBuffer.numberOfChannels
            ? loadedAudioBuffer.getChannelData(channel)
            : null;
        const clipboardData = channel < audioClipboardBuffer.numberOfChannels
            ? audioClipboardBuffer.getChannelData(channel)
            : null;

        if (sourceData && replaceStart > 0) {
            targetData.set(sourceData.subarray(0, replaceStart), 0);
        }

        if (clipboardData && insertedLength > 0) {
            targetData.set(clipboardData, insertAt);
        }

        if (sourceData && replaceEnd < loadedAudioBuffer.length) {
            targetData.set(sourceData.subarray(replaceEnd), insertAt + insertedLength);
        }
    }

    loadedAudioBuffer = editedBuffer;
    timelineMarkers = replaceTimelineMarkerRange(
        timelineMarkers, replaceStart, replaceEnd, audioClipboardMarkers, insertedLength, sampleRate
    );

    const insertStartSeconds = insertAt / sampleRate;
    const insertEndSeconds = (insertAt + insertedLength) / sampleRate;
    selectionStartTime = insertStartSeconds;
    selectionEndTime = insertEndSeconds;
    if (videoSession) videoSession.replace(videoAdapter.replaceSegments(videoSession.read() || [],
        replaceStart / sampleRate, replaceEnd / sampleRate, videoClipboardSegments), insertEndSeconds);
    audioPlayer.currentTime = Math.max(0, Math.min(insertEndSeconds, loadedAudioBuffer.duration || insertEndSeconds));
    updateLoopPlaybackMode();
    updateSelectionDisplay();
    waveformCacheDirty = true;
    redrawTimelineCanvas();
    if (typeof recordPlayerEdit === "function") recordPlayerEdit("Paste", "paste", historyBefore);
    await refreshAudioSourceFromBuffer();
    updateActionButtonStates();
}

window.copyTimelineAudioToClipboard = async () => {
    copySelectionToAudioClipboard();
};

async function applyFadeToBuffer(type) {
    if (!loadedAudioBuffer || videoSession) return;

    const bounds = getProcessSampleBounds();
    if (!bounds) return;

    const historyBefore = pushUndoSnapshot();

    const mode = getSelectedFadeCurve();
    const sampleSpan = Math.max(1, bounds.endSample - bounds.startSample);

    for (let channel = 0; channel < loadedAudioBuffer.numberOfChannels; channel++) {
        const channelData = loadedAudioBuffer.getChannelData(channel);

        for (let index = bounds.startSample; index < bounds.endSample; index++) {
            const ratio = sampleSpan <= 1 ? 1 : (index - bounds.startSample) / (sampleSpan - 1);
            const gain = type === 'out'
                ? getCurveRatio(1 - ratio, mode)
                : getCurveRatio(ratio, mode);
            channelData[index] *= gain;
        }
    }

    waveformCacheDirty = true;
    redrawTimelineCanvas();
    if (typeof recordPlayerEdit === "function") recordPlayerEdit(type === "out" ? "Fade out" : "Fade in", type === "out" ? "arrow_down" : "arrow_up", historyBefore);
    await refreshAudioSourceFromBuffer();
    updateActionButtonStates();
}

async function normalizeBufferToZeroDb() {
    if (!loadedAudioBuffer || (videoSession && !currentPlaylistItem?.videoHasAudio)) return;

    const bounds = getProcessSampleBounds();
    if (!bounds) return;

    let peak = 0;
    for (let channel = 0; channel < loadedAudioBuffer.numberOfChannels; channel++) {
        const channelData = loadedAudioBuffer.getChannelData(channel);
        for (let index = bounds.startSample; index < bounds.endSample; index++) {
            const abs = Math.abs(channelData[index]);
            if (abs > peak) peak = abs;
        }
    }

    if (peak <= 0) {
        updateActionButtonStates();
        return;
    }

    const historyBefore = pushUndoSnapshot();

    const gain = 1 / peak;
    if (videoSession) {
        const rate = loadedAudioBuffer.sampleRate;
        videoSession.replace(videoAdapter.applyGainToSegments(videoSession.read(),
            bounds.startSample / rate, bounds.endSample / rate, gain));
    }
    for (let channel = 0; channel < loadedAudioBuffer.numberOfChannels; channel++) {
        const channelData = loadedAudioBuffer.getChannelData(channel);
        for (let index = bounds.startSample; index < bounds.endSample; index++) {
            channelData[index] *= gain;
        }
    }

    waveformCacheDirty = true;
    redrawTimelineCanvas();
    if (typeof recordPlayerEdit === "function") recordPlayerEdit("Normalize", "eq", historyBefore);
    await refreshAudioSourceFromBuffer();
    updateActionButtonStates();
}

async function reverseBufferRange() {
    if (!loadedAudioBuffer || videoSession) return;

    const bounds = getProcessSampleBounds();
    if (!bounds) return;

    const historyBefore = pushUndoSnapshot();

    const sampleRate = loadedAudioBuffer.sampleRate;
    timelineMarkers = timelineMarkers.map((marker) => {
        const sample = Math.round(marker.time * sampleRate);
        if (sample < bounds.startSample || sample >= bounds.endSample) return marker;
        const reversedSample = bounds.startSample + bounds.endSample - 1 - sample;
        return { ...marker, sampleOffset: reversedSample, time: reversedSample / sampleRate };
    }).sort((a, b) => a.time - b.time);

    for (let channel = 0; channel < loadedAudioBuffer.numberOfChannels; channel++) {
        const channelData = loadedAudioBuffer.getChannelData(channel);
        let left = bounds.startSample;
        let right = bounds.endSample - 1;

        while (left < right) {
            const temp = channelData[left];
            channelData[left] = channelData[right];
            channelData[right] = temp;
            left++;
            right--;
        }
    }

    waveformCacheDirty = true;
    redrawTimelineCanvas();
    if (typeof recordPlayerEdit === "function") recordPlayerEdit("Reverse", "reverse", historyBefore);
    await refreshAudioSourceFromBuffer();
    updateActionButtonStates();
}

function updateActionButtonStates() {
    const isRecording = Boolean(mediaRecorder?.state === 'recording' || videoInstrument?.isRecording());
    if (recordingFormatSelect) recordingFormatSelect.disabled = Boolean(recordingPending || recordingStream || isRecording);
    const isPlaying = !audioPlayer.paused && !audioPlayer.ended && hasLoadedAudioSource();
    const hasAudio = hasLoadedAudioSource();
    const hasDownloadableRecording = videoSession
        ? Boolean(currentPlaylistItem?.file && videoExportFormat?.value && audioPlayer.duration > 0 && !videoExportRunning)
        : Boolean(downloadButton && (downloadButton.dataset.audioUrl || (markerChangesPending && loadedAudioBuffer)));
    if (videoSession && downloadButton) downloadButton.disabled = !hasDownloadableRecording;
    const canSeek = Number.isFinite(audioPlayer.duration) && audioPlayer.duration > 0;
    const hasPlayablePlaylist = playlist.some(item => Boolean(item?.file || item?.preset));
    const hasEditableBuffer = Boolean(loadedAudioBuffer);
    const hasSelection = hasActiveSelection();
    const hasTimelineDuration = hasEditableBuffer && Number.isFinite(loadedAudioBuffer.duration) && loadedAudioBuffer.duration > 0;
    const hasAudioClipboard = Boolean(audioClipboardBuffer && audioClipboardBuffer.length > 0);

    setButtonGrey(playButton, (typeof isCompositeMode === 'function' && isCompositeMode() ? !hasPlayablePlaylist : !hasAudio) || isRecording);
    setButtonGrey(prevButton, !hasPlayablePlaylist || isRecording || (typeof isCompositeMode === 'function' && isCompositeMode()));
    setButtonGrey(nextButton, !hasPlayablePlaylist || isRecording || (typeof isCompositeMode === 'function' && isCompositeMode()));
    setButtonGrey(stopButton, !(isRecording || isPlaying || (audioPlayer.currentTime || 0) > 0 || (typeof compositeRequest !== 'undefined' && compositeRequest)));
    setButtonGrey(downloadButton, !hasDownloadableRecording);
    if (openInAudioPlayerButton) {
        openInAudioPlayerButton.disabled = !canOpenVideoAudio();
        setButtonGrey(openInAudioPlayerButton, openInAudioPlayerButton.disabled);
    }
    setButtonGrey(toggleLoop, false);
    setButtonGrey(seekBackward, !canSeek);
    setButtonGrey(seekForward, !canSeek);
    progressSlider.disabled = !canSeek;
    setButtonGrey(fadeInButton, !hasTimelineDuration || isRecording);
    setButtonGrey(fadeOutButton, !hasTimelineDuration || isRecording);
    const normalizeUnavailable = !hasTimelineDuration || isRecording || Boolean(videoSession && !currentPlaylistItem?.videoHasAudio);
    if (videoSession && normalizeButton) normalizeButton.disabled = normalizeUnavailable;
    setButtonGrey(normalizeButton, normalizeUnavailable);
    setButtonGrey(reverseButton, !hasTimelineDuration || isRecording);
    if (addPlaylistSnapshotButton) {
        const unavailable = !canAddPlaylistSnapshot();
        addPlaylistSnapshotButton.disabled = unavailable;
        setButtonGrey(addPlaylistSnapshotButton, unavailable);
    }
    setButtonGrey(copyAudioButton, !hasTimelineDuration || isRecording);
    setButtonGrey(cutButton, !hasTimelineDuration || isRecording);
    setButtonGrey(pasteButton, !hasAudioClipboard || isRecording);
    setButtonGrey(deleteButton, !hasTimelineDuration || isRecording);
    setButtonGrey(selectAllButton, !hasTimelineDuration || isRecording);
    setButtonGrey(selectNoneButton, !hasSelection || isRecording);
    const editHistory = typeof playerHistory !== 'undefined' ? playerHistory : null;
    setButtonGrey(undoButton, editHistory ? editHistory.position <= 0 || editHistory.restoring || !editHistory.canRestore() : !hasTimelineDuration || isRecording || undoBufferStack.length === 0);
    setButtonGrey(redoButton, editHistory ? editHistory.position >= editHistory.entries.length || editHistory.restoring || !editHistory.canRestore() : !hasTimelineDuration || isRecording || redoBufferStack.length === 0);
    editHistory?.updateNavigation();
    if (editHistory) {
        if (undoButton) undoButton.disabled = editHistory.position <= 0 || editHistory.restoring || !editHistory.canRestore();
        if (redoButton) redoButton.disabled = editHistory.position >= editHistory.entries.length || editHistory.restoring || !editHistory.canRestore();
    }
    setTimelineCopyButtonsGrey(!hasTimelineDuration || isRecording);
    setButtonGrey(waveformColorButton, false);

    if (selectAllButton) {
        const isFullSelection = hasSelection
            && Math.abs(Math.min(selectionStartTime, selectionEndTime) - 0) <= (1 / Math.max(1, loadedAudioBuffer?.sampleRate || 1))
            && Math.abs(Math.max(selectionStartTime, selectionEndTime) - (loadedAudioBuffer?.duration || 0)) <= (1 / Math.max(1, loadedAudioBuffer?.sampleRate || 1));
        selectAllButton.classList.toggle('button-on', Boolean(isFullSelection));
    }

    if (selectNoneButton) {
        selectNoneButton.classList.toggle('button-on', !hasSelection);
    }
}

const panelState = {
    meta: {
        fileName: '-',
        fileSize: '-',
        duration: '-',
        sampleRate: '-',
        channels: '-',
        format: '-',
        analysisUpdated: '-',
        digitalPeak: '-',
        truePeak: '-',
        loudnessRms: '-',
        lufsEstimate: '-',
        lrDiff: '-',
        phaseDiff: '-',
        averagePitch: '-',
        dcOffset: '-'
    },
    input: {
        sampleRate: '-',
        channels: '-',
        latency: '-',
        device: '-'
    }
};

// Freeze flag for visuals
let freezeVisuals = false;

// Shared AudioContext + analyser
let mainAudioContext = new (window.AudioContext || window.webkitAudioContext)();
let mainAnalyser = mainAudioContext.createAnalyser();
mainAnalyser.fftSize = 2048;
const playbackGain = mainAudioContext.createGain();
const inputGain = mainAudioContext.createGain();
const postAnalyser = mainAudioContext.createAnalyser();
const postAnalyserLeft = mainAudioContext.createAnalyser();
const postAnalyserRight = mainAudioContext.createAnalyser();
const postSplitter = mainAudioContext.createChannelSplitter(2);
postAnalyser.connect(postSplitter);
postSplitter.connect(postAnalyserLeft, 0);
postSplitter.connect(postAnalyserRight, 1);

// For a mono source widened by Balance, show its centered signal before Balance.
const centeredPreGain = mainAudioContext.createGain();
centeredPreGain.channelCountMode = 'explicit';
centeredPreGain.channelCount = 2;
centeredPreGain.gain.value = Math.SQRT1_2;
const centeredPreSplitter = mainAudioContext.createChannelSplitter(2);
const centeredPreLeft = mainAudioContext.createAnalyser();
const centeredPreRight = mainAudioContext.createAnalyser();
mainAnalyser.connect(centeredPreGain);
centeredPreGain.connect(centeredPreSplitter);
centeredPreSplitter.connect(centeredPreLeft, 0);
centeredPreSplitter.connect(centeredPreRight, 1);

// Master gain node - controls speaker output without interrupting analyser feed
let masterGain = mainAudioContext.createGain();
masterGain.connect(window.getOutputDestination?.(mainAudioContext) ?? mainAudioContext.destination);
let playerSoundMuted = false;

function updatePlayerMasterGain() {
    const inputActive = Boolean(inputSource);
    masterGain.gain.value = !inputActive && !playerSoundMuted && localStorage.getItem('global.sound') !== 'false' ? 1 : 0;
    toggleSound.disabled = inputActive;
    setButtonGrey(toggleSound, inputActive);
    toggleSound.classList.toggle('button-on', !inputActive && !playerSoundMuted);
}

window.addEventListener('pekosoft:global-sound-change', (event) => {
    if (inputSource) playerSoundMuted = !event.detail.enabled;
    updatePlayerMasterGain();
});

let bassFilter = mainAudioContext.createBiquadFilter();
bassFilter.type = 'lowshelf';
bassFilter.frequency.value = 180;
bassFilter.gain.value = 0;

let trebleFilter = mainAudioContext.createBiquadFilter();
trebleFilter.type = 'highshelf';
trebleFilter.frequency.value = 4000;
trebleFilter.gain.value = 0;

let stereoPanner = typeof mainAudioContext.createStereoPanner === 'function'
    ? mainAudioContext.createStereoPanner()
    : null;
if (stereoPanner) {
    stereoPanner.pan.value = 0;
}

function reconnectOutputChain() {
    try { bassFilter.disconnect(); } catch (error) { }
    try { trebleFilter.disconnect(); } catch (error) { }
    if (stereoPanner) {
        try { stereoPanner.disconnect(); } catch (error) { }
    }

    bassFilter.connect(trebleFilter);

    if (stereoPanner) {
        trebleFilter.connect(stereoPanner);
        stereoPanner.connect(postAnalyser);
    } else {
        trebleFilter.connect(postAnalyser);
    }
}

playbackGain.connect(bassFilter);
inputGain.connect(bassFilter);
// Monitoring is a speaker-only channel matrix, downstream of the Post meter.
const monitoringOutput = createMonitoringOutput(mainAudioContext, postAnalyser, masterGain);

function createMonitoringOutput(context, source, destination) {
    // A speaker-interpreted stereo input duplicates mono and downmixes multichannel
    // sources before we isolate channels. The matrix always feeds both speakers.
    const input = context.createGain();
    input.channelCount = 2;
    input.channelCountMode = 'explicit';
    input.channelInterpretation = 'speakers';
    const splitter = context.createChannelSplitter(2);
    const merger = context.createChannelMerger(2);
    source.connect(input);
    input.connect(splitter);
    merger.connect(destination);

    // Coefficients: L to L, R to L, L to R, R to R.
    const routes = [[0, 0], [1, 0], [0, 1], [1, 1]];
    const gains = routes.map(([from, to]) => {
        const node = context.createGain();
        splitter.connect(node, from);
        node.connect(merger, 0, to);
        return node.gain;
    });
    const modes = {
        stereo: [1, 0, 0, 1],
        mono: [0.5, 0.5, 0.5, 0.5],
        left: [1, 0, 1, 0],
        right: [0, 1, 0, 1],
        mid: [0.5, 0.5, 0.5, 0.5],
        side: [0.5, -0.5, 0.5, -0.5]
    };

    function setMode(mode, smooth = true) {
        const selected = Object.hasOwn(modes, mode) ? mode : 'stereo';
        const now = context.currentTime;
        gains.forEach((gain, index) => {
            gain.cancelScheduledValues(now);
            if (smooth) {
                // Smooth each coefficient in place without disconnecting playback.
                gain.setTargetAtTime(modes[selected][index], now, 0.005);
            } else {
                gain.setValueAtTime(modes[selected][index], now);
            }
        });
        return selected;
    }

    setMode('stereo', false);
    return { setMode };
}

function initMonitoring() {
    if (!monitoringSelect) return;
    monitoringSelect.value = monitoringOutput.setMode(localStorage.getItem(STORAGE.monitoring), false);
    monitoringSelect.addEventListener('change', () => {
        const selected = monitoringOutput.setMode(monitoringSelect.value);
        monitoringSelect.value = selected;
        localStorage.setItem(STORAGE.monitoring, selected);
    });
}
reconnectOutputChain();

const playerKnobState = {
    bass: 0,
    treble: 0,
    balance: 0,
    speed: 100
};

function clampNumber(value, min, max) {
    return Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));
}

function setKnobAngle(knob, value, min, max, input) {
    if (input) input.value = String(value);
    if (!knob) return;
    const ratio = (value - min) / Math.max(1e-9, (max - min));
    const angle = -135 + (Math.max(0, Math.min(1, ratio)) * 270);
    knob.style.setProperty('--knob-angle', `${angle}deg`);
}

function setBassValue(value, persist = true) {
        const next = Math.round(clampNumber(value, -12, 12));
        playerKnobState.bass = next;
        setKnobAngle(bassKnob, next, -12, 12, bassValueInput);
        bassFilter.gain.setValueAtTime(next, mainAudioContext.currentTime);
        if (persist) localStorage.setItem(STORAGE.bass, String(next));
}

function setTrebleValue(value, persist = true) {
    const next = Math.round(clampNumber(value, -12, 12));
    playerKnobState.treble = next;
    setKnobAngle(trebleKnob, next, -12, 12, trebleValueInput);
    trebleFilter.gain.setValueAtTime(next, mainAudioContext.currentTime);
    if (persist) localStorage.setItem(STORAGE.treble, String(next));
}

function setBalanceValue(value, persist = true) {
    const next = Math.round(clampNumber(value, -100, 100));
    playerKnobState.balance = next;
    setKnobAngle(balanceKnob, next, -100, 100, balanceValueInput);
    if (stereoPanner) {
        stereoPanner.pan.setValueAtTime(next / 100, mainAudioContext.currentTime);
        updateMetersSourceBridge();
    }
    if (persist) localStorage.setItem(STORAGE.balance, String(next));
}

function setSpeedValue(value, persist = true) {
    const next = Math.round(clampNumber(value, 50, 150));
    playerKnobState.speed = next;
    setKnobAngle(speedKnob, next, 50, 150, speedValueInput);
    audioPlayer.playbackRate = next / 100;
    if (persist) localStorage.setItem(STORAGE.speed, String(next));
}

function getStoredNumber(key, fallback) {
    const parsed = parseFloat(localStorage.getItem(key));
    return Number.isFinite(parsed) ? parsed : fallback;
}

function initPlayerKnobs() {
    setBassValue(getStoredNumber(STORAGE.bass, 0), false);
    setTrebleValue(getStoredNumber(STORAGE.treble, 0), false);
    setBalanceValue(getStoredNumber(STORAGE.balance, 0), false);
    setSpeedValue(getStoredNumber(STORAGE.speed, 100), false);

    [[bassValueInput, setBassValue, 'bass'], [trebleValueInput, setTrebleValue, 'treble'],
        [balanceValueInput, setBalanceValue, 'balance'], [speedValueInput, setSpeedValue, 'speed']].forEach(([input, set, key]) => {
        input?.addEventListener('change', () => {
            const value = parseFloat(input.value);
            set(Number.isFinite(value) ? value : playerKnobState[key], true);
        });
    });

    bindKnobControl(bassKnob, {
        get: () => playerKnobState.bass,
        nudge: (direction) => setBassValue(playerKnobState.bass + direction, true),
        drag: (startValue, deltaY) => setBassValue(startValue + (deltaY * 0.08), true),
        home: () => setBassValue(-12, true),
        end: () => setBassValue(12, true),
        reset: () => setBassValue(0, true)
    });

    bindKnobControl(trebleKnob, {
        get: () => playerKnobState.treble,
        nudge: (direction) => setTrebleValue(playerKnobState.treble + direction, true),
        drag: (startValue, deltaY) => setTrebleValue(startValue + (deltaY * 0.08), true),
        home: () => setTrebleValue(-12, true),
        end: () => setTrebleValue(12, true),
        reset: () => setTrebleValue(0, true)
    });

    bindKnobControl(balanceKnob, {
        get: () => playerKnobState.balance,
        nudge: (direction) => setBalanceValue(playerKnobState.balance + (direction * 2), true),
        drag: (startValue, deltaY) => setBalanceValue(startValue + (deltaY * 0.5), true),
        home: () => setBalanceValue(-100, true),
        end: () => setBalanceValue(100, true),
        reset: () => setBalanceValue(0, true)
    });

    bindKnobControl(speedKnob, {
        get: () => playerKnobState.speed,
        nudge: (direction) => setSpeedValue(playerKnobState.speed + direction, true),
        drag: (startValue, deltaY) => setSpeedValue(startValue + (deltaY * 0.12), true),
        home: () => setSpeedValue(50, true),
        end: () => setSpeedValue(150, true),
        reset: () => setSpeedValue(100, true)
    });
}

let audioPlayerSource = null; // Persistent playback source, after any timeline gain.
let channelSplitter = null;
let analyserLeft = null;
let analyserRight = null;
let loadedChannelCount = 1;
updateMetersSourceBridge();

// Canvas resizing

function resizePlayheadCanvas() {
    playheadCanvas.width = staticCanvas.width;
    playheadCanvas.height = staticCanvas.height;
}

function getTimelineZoomMode() {
    return localStorage.getItem(STORAGE.timelineZoom) === 'detail' ? 'detail' : 'fit';
}

function getTimelineWidth() {
    if (getTimelineZoomMode() === 'fit') {
        return Math.max(1, timelineScroll.getBoundingClientRect().width);
    }

    return PLAYER_TIMELINE_DETAIL_WIDTH;
}

function syncTimelineScrollPosition() {
    if (!timelineScroll) return;

    if (getTimelineZoomMode() === 'fit') {
        timelineScroll.scrollLeft = 0;
        return;
    }

    if (!loadedAudioBuffer || !Number.isFinite(loadedAudioBuffer.duration) || loadedAudioBuffer.duration <= 0) {
        timelineScroll.scrollLeft = 0;
        return;
    }

    const ratio = Math.max(0, Math.min(1, (audioPlayer.currentTime || 0) / loadedAudioBuffer.duration));
    const maxScroll = Math.max(0, timelineScroll.scrollWidth - timelineScroll.clientWidth);
    timelineScroll.scrollLeft = ratio * maxScroll;
}

function updateTimelineZoomButtonState() {
    if (!timelineZoomButton) return;
    timelineZoomButton.classList.toggle('button-on', getTimelineZoomMode() === 'fit');
}

function updateRulersVisibility() {
    playerRulerLayout.classList.toggle('rulers-hidden', !showRulers);
    playerRulerLayout.classList.toggle('seconds-ruler-hidden', !showSecondsRuler);
    if (secondsRulerButton) {
        secondsRulerButton.classList.toggle('button-on', showSecondsRuler);
        secondsRulerButton.setAttribute('aria-pressed', String(showSecondsRuler));
    }
    timelineRulerGroups.forEach((rulerGroup) => {
        rulerGroup.hidden = !showRulers;
    });
}

function applyTimelineZoom() {
    const timelineWidth = getTimelineWidth();
    const widthPx = `${timelineWidth}px`;
    const isFitMode = getTimelineZoomMode() === 'fit';

    if (playerTimeline) {
        playerTimeline.style.width = widthPx;
        playerTimeline.style.minWidth = isFitMode ? '0px' : '1024px';
    }

    if (waveformOverlay) {
        waveformOverlay.style.width = widthPx;
    }

    if (timelineRuler) {
        timelineRuler.style.width = widthPx;
        timelineUtils.syncViewBox(timelineRuler, timelineWidth, 24);
    }

    if (bpmRuler) {
        bpmRuler.style.width = widthPx;
        timelineUtils.syncViewBox(bpmRuler, timelineWidth, 24);
    }

    staticCanvas.style.width = widthPx;
    playheadCanvas.style.width = widthPx;

    updateTimelineZoomButtonState();
}

function resizeCanvas(canvasElement) {
    const rect = canvasElement.getBoundingClientRect();
    if (canvasElement.width !== rect.width || canvasElement.height !== rect.height) {
        canvasElement.width = rect.width;
        canvasElement.height = rect.height;
    }
}

function resizeAllCanvases() {
    updateRulersVisibility();
    applyTimelineZoom();
    resizeCanvas(staticCanvas);
    resizePlayheadCanvas();

    waveformCacheDirty = true;

    // Canvas resize clears pixels; always redraw timeline layers, even when no audio is loaded.
    redrawTimelineCanvas();

    if (loadedAudioBuffer) {
        drawPlayhead(); // restore playhead after resize
    }

    syncTimelineScrollPosition();
}

let timelineResizeRafId = null;

function scheduleTimelineResize() {
    if (timelineResizeRafId !== null) {
        cancelAnimationFrame(timelineResizeRafId);
    }

    timelineResizeRafId = requestAnimationFrame(() => {
        timelineResizeRafId = null;
        resizeAllCanvases();
        updateTimeFieldBars();
    });
}

function observeTimelineContainerState() {
    const timelineContainer = document.getElementById('timeline-container');
    if (!timelineContainer) return;

    if (typeof ResizeObserver === 'function') {
        const resizeObserver = new ResizeObserver(scheduleTimelineResize);
        resizeObserver.observe(timelineScroll);
    }

    const observer = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
            if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                scheduleTimelineResize();
                break;
            }
        }
    });

    observer.observe(timelineContainer, {
        attributes: true,
        attributeFilter: ['class']
    });
}

function renderPanel() {
    renderInstrumentMetadata();
    if (!panelTextElement) return;

    if (localStorage.getItem(STORAGE.panelSource) === 'input') {
        panelTextElement.value = [
            `Sample rate: ${panelState.input.sampleRate}`,
            `Channels: ${panelState.input.channels}`,
            `Latency: ${panelState.input.latency}`,
            `Device: ${panelState.input.device}`
        ].join('\n');
        return;
    }

    if (localStorage.getItem(STORAGE.panelSource) === 'playlist') {
        if (playlist.length === 0) {
            panelTextElement.value = 'Playlist is empty.';
            return;
        }
        panelTextElement.value = playlist.map((item, i) =>
            `${i + 1}. ${item.name}`
        ).join('\n');
        return;
    }

    panelTextElement.value = getFileMetadataText();
}

function getFileMetadataText() {
    return [
        `File name: ${panelState.meta.fileName}`,
        `File size: ${panelState.meta.fileSize}`,
        `Duration: ${panelState.meta.duration}`,
        `Sample rate: ${panelState.meta.sampleRate}`,
        `Channels: ${panelState.meta.channels}`,
        `Format: ${panelState.meta.format}`,
        '',
        `Analysis updated: ${panelState.meta.analysisUpdated}`,
        `Digital peak: ${panelState.meta.digitalPeak}`,
        `True peak (estimated): ${panelState.meta.truePeak}`,
        `RMS level: ${panelState.meta.loudnessRms}`,
        `LUFS (estimated): ${panelState.meta.lufsEstimate}`,
        `L/R difference: ${panelState.meta.lrDiff}`,
        `Phase difference: ${panelState.meta.phaseDiff}`,
        `Average pitch (estimated): ${panelState.meta.averagePitch}`,
        `DC offset: ${panelState.meta.dcOffset}`
    ].join('\n');
}

function renderInstrumentMetadata() {
    const output = document.getElementById('instrument-meta-text');
    if (!output || getInstrumentView() !== 'meta') return;
    const composite = compositeSession || compositeRequest;
    const file = composite ? null : currentPlaylistItem?.file;
    const name = composite ? 'Composite' : file?.name || currentPlaylistItem?.name || 'No file loaded.';
    const tags = file ? currentPlaylistItem?.trackDetails : null;
    const overrides = file ? currentPlaylistItem?.trackOverrides : null;
    if (file && !tags?.tagsRead) updatePlaylistTags(currentPlaylistItem);
    const value = [name, overrides?.artist || tags?.artist, overrides?.title || tags?.title].filter(Boolean).join('\n');
    if (output.textContent !== value) output.textContent = value;
}

if (panelMetaButton) {
    panelMetaButton.addEventListener('click', () => {
        localStorage.setItem(STORAGE.panelSource, 'meta');
        updatePanelButtonStates();
        renderPanel();
    });
}
if (panelInputButton) {
    panelInputButton.addEventListener('click', () => {
        localStorage.setItem(STORAGE.panelSource, 'input');
        updatePanelButtonStates();
        updateAudioInfo();
        renderPanel();
    });
}
if (panelPlaylistButton) {
    panelPlaylistButton.addEventListener('click', () => {
        localStorage.setItem(STORAGE.panelSource, 'playlist');
        updatePanelButtonStates();
        renderPanel();
    });
}

function showActiveMeter() {
    return;
}

function applySavedPanelSource() {
    const saved = localStorage.getItem(STORAGE.panelSource);
    if (saved !== 'input' && saved !== 'playlist') localStorage.setItem(STORAGE.panelSource, 'meta');
    updatePanelButtonStates();
}

function updatePanelButtonStates() {
    const saved = localStorage.getItem(STORAGE.panelSource);
    if (panelMetaButton) panelMetaButton.classList.toggle('button-on', saved === 'meta');
    if (panelInputButton) panelInputButton.classList.toggle('button-on', saved === 'input');
    if (panelPlaylistButton) panelPlaylistButton.classList.toggle('button-on', saved === 'playlist');
}

function applySavedToolMeter() {
    return;
}

function updateToolMeterButtonStates() {
    const saved = localStorage.getItem(STORAGE.toolMeter) || 'spectroscope';
    if (toolSpectroscopeButton) toolSpectroscopeButton.classList.toggle('button-on', saved === 'spectroscope');
    if (toolSpectrogramButton) toolSpectrogramButton.classList.toggle('button-on', saved === 'spectrogram');
    if (toolLevelButton) toolLevelButton.classList.toggle('button-on', saved === 'level');
    if (toolOscilloscopeButton) toolOscilloscopeButton.classList.toggle('button-on', saved === 'oscilloscope');
}

function applySavedToolGuides() {
    return;
}

function connectSourceToMeters(sourceNode) {
    if (!sourceNode) return;
    if (sourceNode === recordingSource && recordingStream === systemAudioStream && inputSource) return;
    sourceNode.connect(mainAnalyser);
    sourceNode.connect(sourceNode === audioPlayerSource ? playbackGain : inputGain);
    if (channelSplitter) sourceNode.connect(channelSplitter);
}

function connectSourceToChannelSplitter(sourceNode) {
    if (!sourceNode || !channelSplitter) return;
    if (sourceNode === recordingSource && recordingStream === systemAudioStream && inputSource) return;
    sourceNode.connect(channelSplitter);
}

function disconnectSourceFromChannelSplitter(sourceNode) {
    if (!sourceNode || !channelSplitter) return;
    try {
        sourceNode.disconnect(channelSplitter);
    } catch (error) { }
}

function disconnectSourceFromMeters(sourceNode) {
    if (!sourceNode) return;
    try {
        sourceNode.disconnect();
    } catch (error) {
        console.warn('Error disconnecting source from meters:', error);
    }
}

function getInputChannelCount(source) {
    const track = source.mediaStream.getAudioTracks()[0];
    return Math.max(1, track?.getSettings().channelCount || source.channelCount || 1);
}

function restoreMeterChannelCount() {
    if (cameraMonitor) {
        loadedChannelCount = getInputChannelCount(cameraMonitor);
    } else if (recordingSource) {
        loadedChannelCount = getInputChannelCount(recordingSource);
    } else if (inputSource) {
        loadedChannelCount = getInputChannelCount(inputSource);
    } else if (loadedAudioBuffer) {
        loadedChannelCount = loadedAudioBuffer.numberOfChannels;
    } else {
        loadedChannelCount = 1;
    }
    recreateChannelSplitter(loadedChannelCount);
}

function syncVisualFreeze() {
    const isPlaying = !audioPlayer.paused && !audioPlayer.ended && Boolean(audioPlayer.currentSrc);
    const isRecording = Boolean(mediaRecorder && mediaRecorder.state === 'recording');
    const hasLiveInput = Boolean(cameraMonitor || inputSource || recordingSource);
    freezeVisuals = !(isPlaying || isRecording || hasLiveInput);
}

function releaseInputStream(stream) {
    if (!stream) return;
    if (stream !== systemAudioStream) {
        stream.getTracks().forEach(track => track.stop());
    } else if (inputStream !== stream && recordingStream !== stream && pendingInputRequests === 0) {
        const capture = systemCapture;
        systemCapture = null;
        systemAudioStream = null;
        capture?.getTracks().forEach(track => track.stop());
    }
}

function createMicrophoneConstraints(channelCount) {
    return {
        deviceId: selectedDeviceId ? { exact: selectedDeviceId } : undefined,
        channelCount,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false
    };
}

async function requestMicrophoneInput() {
    try {
        return await navigator.mediaDevices.getUserMedia({
            audio: createMicrophoneConstraints({ exact: 2 })
        });
    } catch (error) {
        if (error.name !== 'OverconstrainedError') throw error;
        return navigator.mediaDevices.getUserMedia({
            audio: createMicrophoneConstraints({ ideal: 2 })
        });
    }
}

async function requestSelectedInput() {
    if (selectedDeviceId !== SYSTEM_AUDIO_INPUT) {
        return requestMicrophoneInput();
    }
    if (systemAudioStream?.active) return systemAudioStream;
    if (systemCaptureRequest) return systemCaptureRequest;
    if (!navigator.mediaDevices.getDisplayMedia) {
        throw new Error('System Audio capture is not supported in this browser. Use Chrome or Edge on Windows.');
    }
    systemCaptureRequest = (async () => {
        const capture = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: {
                channelCount: { ideal: 2 },
                echoCancellation: false,
                noiseSuppression: false,
                autoGainControl: false
            },
            systemAudio: 'include'
        });
        const tracks = capture.getAudioTracks().filter(track => track.readyState === 'live');
        if (!tracks.length) {
            capture.getTracks().forEach(track => track.stop());
            throw new Error('No audio was shared. Select a source with audio and enable the sharing dialog audio option.');
        }
        systemCapture = capture;
        systemAudioStream = new MediaStream(tracks);
        // The video track keeps the sharing session alive, but is never processed or recorded.
        capture.getTracks().forEach(track => track.addEventListener('ended', () => {
            if (systemCapture !== capture) return;
            setInputMonitoringEnabled(false);
            recordingRequestId++;
            if (mediaRecorder?.state === 'recording') mediaRecorder.stop();
            releaseInputStream(systemAudioStream);
            updateAudioInfo();
            console.info('System Audio capture stopped.');
        }, { once: true }));
        return systemAudioStream;
    })();
    try {
        return await systemCaptureRequest;
    } finally {
        systemCaptureRequest = null;
    }
}

function reportInputError(error) {
    console.error('Error capturing audio input:', error);
    const message = error.name === 'NotAllowedError'
        ? 'Audio capture was cancelled or permission was denied.'
        : error.message || 'Audio capture could not be started.';
    alert(message);
}

async function setInputMonitoringEnabled(enabled) {
    const requestId = ++inputRequestId;
    if (!enabled) {
        if (inputSource) {
            disconnectSourceFromMeters(inputSource);
            inputSource = null;
            updatePlayerMasterGain();
        }
        const stream = inputStream;
        inputStream = null;
        releaseInputStream(stream);
        if (recordingSource && recordingStream === systemAudioStream) connectSourceToMeters(recordingSource);
        toggleInput.classList.remove('button-on');
        localStorage.setItem(STORAGE.inputMonitor, 'false');
        restoreMeterChannelCount();
        syncVisualFreeze();
        return;
    }

    if (toggleInput.classList.contains('button-on')) {
        localStorage.setItem(STORAGE.inputMonitor, 'true');
        return;
    }

    let stream;
    pendingInputRequests++;
    try {
        stream = await requestSelectedInput();
        if (mainAudioContext.state === 'suspended') {
            await mainAudioContext.resume();
        }
        if (requestId !== inputRequestId) {
            releaseInputStream(stream);
            return;
        }
        inputStream = stream;
        if (recordingSource && recordingStream === systemAudioStream) disconnectSourceFromMeters(recordingSource);
        inputSource = mainAudioContext.createMediaStreamSource(inputStream);
        updatePlayerMasterGain();
        connectSourceToMeters(inputSource);
        loadedChannelCount = getInputChannelCount(inputSource);
        recreateChannelSplitter(loadedChannelCount);
        toggleInput.classList.add('button-on');
        localStorage.setItem(STORAGE.inputMonitor, 'true');
        syncVisualFreeze();
        updateAudioInfo();
    } catch (err) {
        if (requestId !== inputRequestId) {
            releaseInputStream(stream);
            return;
        }
        await setInputMonitoringEnabled(false);
        releaseInputStream(stream);
        reportInputError(err);
    } finally {
        pendingInputRequests--;
        if (stream !== inputStream && stream !== recordingStream) releaseInputStream(stream);
    }
}

function clampVolumePercent(value) {
    return Math.max(0, Math.min(100, Math.round(parseFloat(value) || 0)));
}

function setPlayerVolumePercent(value, persist = true) {
    const percent = clampVolumePercent(value);
    volumeSlider.value = String(percent);
    globalThis.syncLinkedRangeField?.(volumeSlider);
    playbackGain.gain.value = percent / 100;
    inputGain.gain.value = percent / 100;
    if (cameraMonitorGain) cameraMonitorGain.gain.value = percent / 100;
    if (persist) {
        localStorage.setItem(STORAGE.volume, String(percent));
    }
}

function getStoredVolumePercent() {
    const savedVolume = parseFloat(localStorage.getItem(STORAGE.volume));
    if (!Number.isFinite(savedVolume)) {
        return 100;
    }
    return savedVolume;
}

function normalizeResponseMode(value) {
    return value === 'fade' ? value : 'instant';
}

function getSelectedResponseMode() {
    return normalizeResponseMode(responseSelect?.value || localStorage.getItem(STORAGE.response));
}

function getTargetPlaybackRate() {
    const speed = Number.isFinite(playerKnobState.speed) ? playerKnobState.speed : 100;
    return Math.max(0.05, speed / 100);
}

function getTargetVolumeLevel() {
    return clampVolumePercent(volumeSlider?.value || 100) / 100;
}

function cancelResponseAnimation(resetToTargets = false) {
    responseAnimationToken++;
    if (responseAnimationFrameId !== null) {
        cancelAnimationFrame(responseAnimationFrameId);
        responseAnimationFrameId = null;
    }

    if (resetToTargets) {
        playbackGain.gain.value = getTargetVolumeLevel();
        audioPlayer.playbackRate = getTargetPlaybackRate();
    }
}

function runResponseAnimation(durationMs, onStep) {
    const token = ++responseAnimationToken;

    return new Promise((resolve) => {
        const startTime = performance.now();

        const step = (now) => {
            if (token !== responseAnimationToken) {
                responseAnimationFrameId = null;
                resolve(false);
                return;
            }

            const ratio = durationMs <= 0
                ? 1
                : Math.max(0, Math.min(1, (now - startTime) / durationMs));
            onStep(ratio);

            if (ratio >= 1) {
                responseAnimationFrameId = null;
                resolve(true);
                return;
            }

            responseAnimationFrameId = requestAnimationFrame(step);
        };

        responseAnimationFrameId = requestAnimationFrame(step);
    });
}

async function startPlaybackWithResponse() {
    updateMetersSourceBridge();

    if (mainAudioContext.state === 'suspended') {
        await mainAudioContext.resume();
    }

    const responseMode = playbackMode === 'transitions' ? 'instant' : getSelectedResponseMode();
    const targetVolume = getTargetVolumeLevel();
    const targetRate = getTargetPlaybackRate();
    const curveMode = getSelectedFadeCurve();

    cancelResponseAnimation(false);

    if (responseMode === 'instant') {
        playbackGain.gain.value = targetVolume;
        audioPlayer.playbackRate = targetRate;
        await audioPlayer.play();
        return;
    }

    if (responseMode === 'fade') {
        audioPlayer.playbackRate = targetRate;
        playbackGain.gain.value = 0;
        await audioPlayer.play();

        await runResponseAnimation(3000, (ratio) => {
            playbackGain.gain.value = targetVolume * getCurveRatio(ratio, curveMode);
        });

        playbackGain.gain.value = targetVolume;
        audioPlayer.playbackRate = targetRate;
        return;
    }
}

async function pausePlaybackWithResponse() {
    const targetVolume = getTargetVolumeLevel();
    const targetRate = getTargetPlaybackRate();
    const responseMode = playbackMode === 'transitions' ? 'instant' : getSelectedResponseMode();
    const curveMode = getSelectedFadeCurve();

    if (!hasLoadedAudioSource() || audioPlayer.paused || responseMode === 'instant') {
        cancelResponseAnimation(false);
        audioPlayer.pause();
        playbackGain.gain.value = targetVolume;
        audioPlayer.playbackRate = targetRate;
        playButton.classList.remove('button-on');
        syncVisualFreeze();
        return;
    }

    cancelResponseAnimation(false);

    if (responseMode === 'fade') {
        const startVolume = Math.max(0, Math.min(1, playbackGain.gain.value));
        await runResponseAnimation(3000, (ratio) => {
            playbackGain.gain.value = startVolume * getCurveRatio(1 - ratio, curveMode);
        });
        audioPlayer.pause();
        playbackGain.gain.value = targetVolume;
        audioPlayer.playbackRate = targetRate;
        playButton.classList.remove('button-on');
        syncVisualFreeze();
        return;
    }
}

function bindPlaybackTimer(select) {
    let timeout = null;
    let expired = false;
    const isPlaying = () => !audioPlayer.paused && !audioPlayer.ended && hasLoadedAudioSource()
        && mediaRecorder?.state !== 'recording'
        && !videoInstrument?.isPreviewing() && !videoInstrument?.isRecording();
    const cancel = () => {
        clearTimeout(timeout);
        timeout = null;
    };
    const start = () => {
        const minutes = Number(select.value);
        if (timeout !== null || expired || !Number.isFinite(minutes) || minutes <= 0 || !isPlaying()) return;
        timeout = setTimeout(async () => {
            timeout = null;
            expired = true;
            if (isPlaying()) await pausePlaybackWithResponse();
        }, minutes * 60_000);
    };

    select.addEventListener('change', () => {
        cancel();
        expired = false;
        start();
    });
    // Buffering can emit another playing event while the timer's fade is in progress.
    audioPlayer.addEventListener('play', () => { expired = false; });
    audioPlayer.addEventListener('playing', start);
    window.addEventListener('pagehide', cancel);
}

async function stopPlaybackWithResponse() {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.stop();
        return;
    }

    const targetVolume = getTargetVolumeLevel();
    const targetRate = getTargetPlaybackRate();
    const responseMode = playbackMode === 'transitions' ? 'instant' : getSelectedResponseMode();
    const curveMode = getSelectedFadeCurve();

    const finalizeStop = () => {
        audioPlayer.pause();
        audioPlayer.currentTime = 0;
        playbackGain.gain.value = targetVolume;
        audioPlayer.playbackRate = targetRate;
        playheadCtx.clearRect(0, 0, playheadCanvas.width, playheadCanvas.height);
        playButton.classList.remove('button-on');
        stopTimer();
        setRemainingDisplay(audioPlayer.duration || 0);
        updateTimeFieldBars();

        syncVisualFreeze();
        if (freezeVisuals) {
            canvasCtx.clearRect(0, 0, canvas.width, canvas.height);
            volumeCtx.clearRect(0, 0, volumeCanvas.width, volumeCanvas.height);
            freqCtx.clearRect(0, 0, freqCanvas.width, freqCanvas.height);
        }
        updateActionButtonStates();
    };

    if (!hasLoadedAudioSource() || audioPlayer.paused || audioPlayer.ended || responseMode === 'instant') {
        cancelResponseAnimation(false);
        finalizeStop();
        return;
    }

    cancelResponseAnimation(false);

    if (responseMode === 'fade') {
        const startVolume = Math.max(0, Math.min(1, playbackGain.gain.value));
        await runResponseAnimation(3000, (ratio) => {
            playbackGain.gain.value = startVolume * getCurveRatio(1 - ratio, curveMode);
        });
        finalizeStop();
        return;
    }
}

function adjustSeek(deltaSeconds) {
    const nextTime = Math.max(0, Math.min(audioPlayer.duration || 0, (audioPlayer.currentTime || 0) + deltaSeconds));
    progressSlider.value = String(nextTime);
    audioPlayer.currentTime = nextTime;
    updateTimeFieldBars();
}

function seekToTimelineRatio(ratio, shouldSnapToBeat = false) {
    const duration = audioPlayer.duration || loadedAudioBuffer?.duration || 0;
    if (!Number.isFinite(duration) || duration <= 0) return;

    const clampedRatio = Math.max(0, Math.min(1, ratio));
    const rawTime = clampedRatio * duration;
    const nextTime = shouldSnapToBeat ? snapSecondsToBeat(rawTime, duration) : rawTime;
    progressSlider.max = duration;
    progressSlider.value = String(nextTime);
    audioPlayer.currentTime = nextTime;
    updateTimeFieldBars();
    setRemainingDisplay(duration - nextTime);
    drawPlayhead();
    syncTimelineScrollPosition();
}

function handleRulerSeek(event, rulerCanvas, shouldSnapToBeat = false) {
    if (!rulerCanvas) return;

    const rect = rulerCanvas.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;

    const ratio = (event.clientX - rect.left) / rect.width;
    seekToTimelineRatio(ratio, shouldSnapToBeat);
}

function adjustVolume(deltaPercent) {
    setPlayerVolumePercent((parseFloat(volumeSlider.value) || 0) + deltaPercent);
}

let seekBackwardInterval = null;
let seekForwardInterval = null;
let volumeDownInterval = null;
let volumeUpInterval = null;

function startHold(action, intervalRefName) {
    action();
    window[intervalRefName] = setInterval(action, 100);
}

function stopHold(intervalRefName) {
    clearInterval(window[intervalRefName]);
    window[intervalRefName] = null;
}

function bindHoldAction(element, startFn, stopFn) {
    if (!element) return;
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

    element.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        activePointerId = event.pointerId;
        if (typeof element.setPointerCapture === 'function') {
            try {
                element.setPointerCapture(activePointerId);
            } catch (_) {}
        }
        startFn();
    });

    element.addEventListener('pointerup', stop);
    element.addEventListener('pointercancel', stop);
}

function bindKeyboardAction(element, actionFn) {
    if (!element) return;
    element.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            actionFn();
        }
    });
}

function formatTimelineCrosshairLevel(amplitude) {
    if (!Number.isFinite(amplitude)) return '—';
    return `${amplitude > 0 ? (20 * Math.log10(amplitude)).toFixed(3) : '−∞'} dBFS`;
}

function getTimelineSignalPeak(channel, ratio) {
    if (!loadedAudioBuffer || (videoSession && !currentPlaylistItem?.videoHasAudio)) return undefined;
    const peaks = waveformPeakCache?.[channel];
    if (!peaks?.length) return undefined;
    return peaks[Math.min(peaks.length - 1, Math.floor(ratio * peaks.length))];
}

function updateTimelineCrosshair() {
    if (!timelineCrosshair) return;
    const pointer = timelineCrosshairPointer;
    if (!timelineCrosshairOn || !pointer) {
        timelineCrosshair.hidden = true;
        return;
    }

    const rect = staticCanvas.getBoundingClientRect();
    const scrollRect = timelineScroll.getBoundingClientRect();
    const visibleLeft = Math.max(0, scrollRect.left - rect.left);
    const visibleRight = Math.min(rect.width, scrollRect.left + timelineScroll.clientWidth - rect.left);
    const x = pointer.touch ? pointer.x * rect.width : pointer.x - rect.left;
    const y = pointer.touch ? pointer.y * rect.height : pointer.y - rect.top;
    if (x < visibleLeft || x >= visibleRight || y < 0 || y >= rect.height) {
        timelineCrosshair.hidden = true;
        return;
    }

    const duration = loadedAudioBuffer?.duration ?? PLAYER_TIMELINE_EMPTY_DURATION;
    const channels = loadedAudioBuffer?.numberOfChannels ?? 1;
    const lane = y / rect.height * channels;
    const channel = Math.floor(lane);
    const amplitude = Math.abs(1 - 2 * (lane - channel));
    const level = formatTimelineCrosshairLevel(amplitude);
    const ratio = x / rect.width;
    const peak = formatTimelineCrosshairLevel(getTimelineSignalPeak(channel, ratio));
    const name = channels === 2 ? (channel === 0 ? 'L' : 'R') : channel + 1;
    const time = formatTime(Math.floor(ratio * duration * 1000));
    const readout = `Time: ${time}\n${channels > 1 ? `Channel: ${name}\n` : ''}Cursor: ${level}\nSignal peak: ${peak}`;
    if (timelineCrosshairReadout.textContent !== readout) timelineCrosshairReadout.textContent = readout;

    timelineCrosshair.style.setProperty('--crosshair-x', `${Math.floor(x)}px`);
    timelineCrosshair.style.setProperty('--crosshair-y', `${Math.floor(y)}px`);
    timelineCrosshair.style.setProperty('--crosshair-visible-width', `${visibleRight - visibleLeft}px`);
    timelineCrosshair.hidden = false;

    const width = timelineCrosshairReadout.offsetWidth;
    const height = timelineCrosshairReadout.offsetHeight;
    const left = x + 12 + width <= visibleRight - 4 ? x + 12 : x - width - 12;
    const top = y + 12 + height <= rect.height - 4 ? y + 12 : y - height - 12;
    timelineCrosshairReadout.style.left = `${Math.max(visibleLeft + 4, Math.min(visibleRight - width - 4, left))}px`;
    timelineCrosshairReadout.style.top = `${Math.max(4, Math.min(rect.height - height - 4, top))}px`;
}

function bindTimelineCrosshair() {
    const button = document.getElementById('timeline-crosshair-button');
    if (!button || !timelineCrosshair) return;

    const clear = () => {
        timelineCrosshairPointer = null;
        updateTimelineCrosshair();
    };
    const apply = (enabled) => {
        timelineCrosshairOn = enabled;
        button.classList.toggle('button-on', enabled);
        button.setAttribute('aria-pressed', String(enabled));
        if (!enabled) clear();
    };
    const move = (event) => {
        if (!timelineCrosshairOn || !event.isPrimary) return;
        const touch = event.pointerType === 'touch';
        const rect = touch ? staticCanvas.getBoundingClientRect() : null;
        if (touch && (!rect.width || !rect.height)) return;
        timelineCrosshairPointer = touch
            ? { touch, x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height }
            : { touch, x: event.clientX, y: event.clientY };
        updateTimelineCrosshair();
    };

    apply(localStorage.getItem(STORAGE.timelineCrosshair) === 'on');
    button.addEventListener('click', () => {
        localStorage.setItem(STORAGE.timelineCrosshair, timelineCrosshairOn ? 'off' : 'on');
        apply(!timelineCrosshairOn);
    });
    for (const type of ['pointerenter', 'pointerdown', 'pointermove', 'pointerup']) {
        staticCanvas.addEventListener(type, move);
    }
    staticCanvas.addEventListener('pointerleave', (event) => {
        if (event.isPrimary && event.pointerType !== 'touch') clear();
    });
    staticCanvas.addEventListener('pointercancel', (event) => {
        if (event.isPrimary) clear();
    });
    document.addEventListener('scroll', updateTimelineCrosshair, true);
    window.addEventListener('blur', clear);
}

function bindWaveformSelection() {
    if (!staticCanvas) return;

    staticCanvas.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        const pointerTime = getWaveformPointerTime(event);
        if (!Number.isFinite(pointerTime)) return;
        const pointerX = getWaveformPointerX(event);

        event.preventDefault();
        isWaveformSelecting = true;

        const edge = Number.isFinite(pointerX) ? getSelectionEdgeAtX(pointerX, event.pointerType || 'mouse') : null;
        waveformSelectionMode = edge || 'new';

        if (waveformSelectionMode === 'new') {
            selectionAnchorTime = pointerTime;
            setWaveformSelection(pointerTime, pointerTime);
        }

        if (typeof staticCanvas.setPointerCapture === 'function') {
            try {
                staticCanvas.setPointerCapture(event.pointerId);
            } catch (error) {
                console.warn('Could not capture waveform pointer:', error);
            }
        }
    });

    staticCanvas.addEventListener('pointermove', (event) => {
        if (!isWaveformSelecting) {
            updateWaveformSelectionCursor(event);
            return;
        }

        const pointerTime = getWaveformPointerTime(event);
        if (!Number.isFinite(pointerTime)) return;

        if (waveformSelectionMode === 'start') {
            const currentEnd = Math.max(selectionStartTime, selectionEndTime);
            setWaveformSelection(pointerTime, currentEnd);
            return;
        }

        if (waveformSelectionMode === 'end') {
            const currentStart = Math.min(selectionStartTime, selectionEndTime);
            setWaveformSelection(currentStart, pointerTime);
            return;
        }

        setWaveformSelection(selectionAnchorTime, pointerTime);
    });

    staticCanvas.addEventListener('pointerup', (event) => {
        if (!isWaveformSelecting) return;
        isWaveformSelecting = false;
        waveformSelectionMode = null;

        if (typeof staticCanvas.releasePointerCapture === 'function') {
            try {
                staticCanvas.releasePointerCapture(event.pointerId);
            } catch (error) {
                console.warn('Could not release waveform pointer:', error);
            }
        }

        if (!hasActiveSelection()) {
            clearWaveformSelection();
            if (videoSession && loadedAudioBuffer?.duration > 0) {
                const time = getWaveformPointerTime(event);
                if (Number.isFinite(time)) seekToTimelineRatio(time / loadedAudioBuffer.duration);
            }
        }

        updateWaveformSelectionCursor(event);
    });

    staticCanvas.addEventListener('pointercancel', (event) => {
        isWaveformSelecting = false;
        waveformSelectionMode = null;
        if (!hasActiveSelection()) {
            clearWaveformSelection();
        }

        updateWaveformSelectionCursor(event);
    });

    staticCanvas.addEventListener('pointerleave', () => {
        if (!isWaveformSelecting) {
            updateWaveformSelectionCursor();
        }
    });
}

function bindWaveformEditControls() {
    if (fadeCurveSelect) {
        const savedCurve = localStorage.getItem(STORAGE.fadeCurve);
        if (savedCurve === 'linear' || savedCurve === 'exponential' || savedCurve === 'logarithmic' || savedCurve === 'sinusoid') {
            fadeCurveSelect.value = savedCurve;
        } else {
            fadeCurveSelect.value = 'sinusoid';
        }

        fadeCurveSelect.addEventListener('change', () => {
            localStorage.setItem(STORAGE.fadeCurve, getSelectedFadeCurve());
        });
    }

    if (responseSelect) {
        const savedResponse = normalizeResponseMode(localStorage.getItem(STORAGE.response));
        responseSelect.value = savedResponse;
        if (!localStorage.getItem(STORAGE.response)) {
            localStorage.setItem(STORAGE.response, 'instant');
        }

        responseSelect.addEventListener('change', () => {
            const mode = normalizeResponseMode(responseSelect.value);
            responseSelect.value = mode;
            localStorage.setItem(STORAGE.response, mode);
        });
    }

    if (selectAllButton) {
        selectAllButton.addEventListener('click', () => {
            selectAllWaveform();
        });
    }

    if (selectNoneButton) {
        selectNoneButton.addEventListener('click', () => {
            clearWaveformSelection();
        });
    }

    if (fadeInButton) {
        fadeInButton.addEventListener('click', async () => {
            await applyFadeToBuffer('in');
        });
    }

    if (fadeOutButton) {
        fadeOutButton.addEventListener('click', async () => {
            await applyFadeToBuffer('out');
        });
    }

    if (normalizeButton) {
        normalizeButton.addEventListener('click', async () => {
            await normalizeBufferToZeroDb();
        });
    }

    if (reverseButton) {
        reverseButton.addEventListener('click', async () => {
            await reverseBufferRange();
        });
    }

        if (copyAudioButton) {
                copyAudioButton.addEventListener('click', () => {
                        copySelectionToAudioClipboard();
                });
        }

    if (cutButton) {
        cutButton.addEventListener('click', async () => {
            await cutBufferRange();
        });
    }

    if (pasteButton) {
        pasteButton.addEventListener('click', async () => {
            await pasteClipboardBuffer();
        });
    }

    if (deleteButton) {
        deleteButton.addEventListener('click', async () => {
            await deleteBufferRange();
        });
    }

    if (undoButton) {
        undoButton.addEventListener('click', async () => {
            await undoWaveformEdit();
        });
    }

    if (redoButton) {
        redoButton.addEventListener('click', async () => {
            await redoWaveformEdit();
        });
    }
}

window.addEventListener('load', () => {
    bindWaveformSelection();
    bindTimelineCrosshair();
    bindWaveformEditControls();
    setBpmValue(bpmValue, false);
    if (snapNoteSelect) {
        snapNoteSelect.value = normalizeSnapNoteValue(snapNoteValue);
    }

    if (!localStorage.getItem(STORAGE.timelineZoom)) {
        localStorage.setItem(STORAGE.timelineZoom, 'fit');
    }

    resizeAllCanvases();
    connectAudioElement(mediaElement);   // connect once
    applySavedPanelSource();
    initPlayerKnobs();
    initMonitoring();

    setPlayerVolumePercent(getStoredVolumePercent(), false);

    if (playbackModeSelect) playbackModeSelect.value = playbackMode;
    updateLoopPlaybackMode();

    localStorage.removeItem(isVideoPlayer ? 'video_player.sound' : 'player.sound');
    playerSoundMuted = false;
    updatePlayerMasterGain();

    renderPanel();
    updateTimeFieldBars();
    syncVisualFreeze();

    if (guidesButton) {
        guidesButton.classList.toggle('button-on', showGuides);
    }
    updateRulersButtonState();
    updateSnapButtonState();
    if (timelinePanButton) {
        timelinePanButton.classList.toggle('button-on', showPanLine);
    }
    updateWaveformColorButtonState();
    updateRulersVisibility();
    updateTimelineZoomButtonState();
    redrawTimelineCanvas();
    updateActionButtonStates();
    observeTimelineContainerState();
});

window.addEventListener('resize', () => {
    resizeAllCanvases();
    updateTimeFieldBars();
});

// Audio input device selection
if (!isVideoPlayer && navigator.mediaDevices?.enumerateDevices) navigator.mediaDevices.enumerateDevices()
    .then(devices => {
        audioInput.innerHTML = '';
        devices.filter(d => d.kind === 'audioinput').forEach(device => {
            const option = document.createElement('option');
            option.value = device.deviceId;
            option.text = device.label || `Input ${audioInput.length + 1}`;
            audioInput.appendChild(option);
        });
        const systemOption = document.createElement('option');
        systemOption.value = SYSTEM_AUDIO_INPUT;
        systemOption.text = 'System Audio';
        audioInput.appendChild(systemOption);
        const savedInput = localStorage.getItem(STORAGE.input);
        selectedDeviceId = savedInput || audioInput.value;
        if (savedInput) audioInput.value = savedInput;

        if (localStorage.getItem(STORAGE.inputMonitor) === 'true' && selectedDeviceId !== SYSTEM_AUDIO_INPUT) {
            setInputMonitoringEnabled(true);
        }
    })
    .catch(error => console.error('Error enumerating devices:', error));

if (!isVideoPlayer) audioInput?.addEventListener('change', () => {
    const wasMonitoring = toggleInput.classList.contains('button-on');
    recordingRequestId++;
    setInputMonitoringEnabled(false);
    if (mediaRecorder?.state === 'recording') mediaRecorder.stop();
    selectedDeviceId = audioInput.value;
    localStorage.setItem(STORAGE.input, selectedDeviceId);
    if (wasMonitoring || selectedDeviceId === SYSTEM_AUDIO_INPUT) setInputMonitoringEnabled(true);
    updateAudioInfo();
});

// Player controls
ejectButton.addEventListener('click', () => audioFileInput.click());

playButton.addEventListener('click', async () => {
    if (typeof isCompositeMode === 'function' && isCompositeMode()) { await toggleCompositePlayback(); return; }
    if (audioPlayer.paused || audioPlayer.ended) {
        const duration = audioPlayer.duration || 0;
        if (duration > 0 && (audioPlayer.ended || audioPlayer.currentTime >= duration || hasReachedPreviewLimit())) {
            audioPlayer.currentTime = 0;
        }
        playButton.classList.add('button-on');
        try {
            await startPlaybackWithResponse();
        } catch (error) {
            if (error?.name !== 'AbortError') throw error;
        } finally {
            playButton.classList.toggle('button-on', !audioPlayer.paused && !audioPlayer.ended);
        }
    } else {
        await pausePlaybackWithResponse();
    }
    syncVisualFreeze();
    updateActionButtonStates();
});

function getAdjacentPlayableIndex(direction) {
    if (playlist.length === 0) return -1;

    let index = currentPlaylistIndex;
    if (index < 0) {
        index = direction > 0 ? -1 : playlist.length;
    }

    for (let tries = 0; tries < playlist.length; tries++) {
        index = (index + direction + playlist.length) % playlist.length;
        if (playlist[index]?.file || playlist[index]?.preset) return index;
    }

    return -1;
}

function advancePlaylistPlayback() {
    if (!playlistPlayback) return false;
    if (playbackMode === 'random' && currentPlaylistItem) randomVisited.add(currentPlaylistItem);
    const next = playlistPlayback.nextIndex(playbackMode, playlist, currentPlaylistItem, loopEnabled, randomVisited);
    if (next < 0) {
        randomVisited.clear();
        return false;
    }
    if (playbackMode === 'random' && randomVisited.has(playlist[next])) randomVisited.clear();
    if (playlist[next] === currentPlaylistItem) {
        // A one-track playlist must keep the working waveform and edits in place.
        transitionPhase = playbackMode === 'transitions' ? 'head' : 'tail';
        audioPlayer.currentTime = 0;
        // Preview may reach its limit while still playing. Do not toggle Play.
        if (audioPlayer.paused || audioPlayer.ended) {
            audioPlayer.play().catch(error => console.warn('Playlist loop resume failed:', error));
        }
        playButton.classList.add('button-on');
    } else {
        playPlaylistItem(next, { transitionHead: playbackMode === 'transitions', automatic: true });
    }
    return true;
}

function hasReachedPreviewLimit() {
    return playbackMode === 'preview' && Boolean(currentPlaylistItem)
        && audioPlayer.currentTime >= playlistPlayback.previewSeconds;
}

function applyTransitionCue() {
    if (playbackMode !== 'transitions' || !currentPlaylistItem
        || audioPlayer.paused || audioPlayer.ended || audioPlayer.seeking) return;
    const position = audioPlayer.currentTime;
    const hasNext = transitionPhase === 'head' && position >= playlistPlayback.transitionSeconds
        && playlistPlayback.nextIndex(playbackMode, playlist, currentPlaylistItem, loopEnabled) >= 0;
    const cue = playlistPlayback.transitionCue(audioPlayer.duration, position, transitionPhase, hasNext);
    if (!cue) return;
    if (cue.stop) {
        audioPlayer.pause();
        playButton.classList.remove('button-on');
        syncVisualFreeze();
        transitionPhase = 'tail';
        return;
    }
    if (cue.phase) transitionPhase = cue.phase;
    if (Number.isFinite(cue.seek)) audioPlayer.currentTime = cue.seek;
}

function playPreviousPlaylistItem() {
    if (isCompositeMode()) return;
    const index = getAdjacentPlayableIndex(-1);
    if (index < 0) return;
    playPlaylistItem(index);
}

function playNextPlaylistItem() {
    if (isCompositeMode()) return;
    if (playbackMode === 'random' && playlist.includes(currentPlaylistItem)) {
        advancePlaylistPlayback();
        return;
    }
    const index = getAdjacentPlayableIndex(1);
    if (index < 0) return;
    playPlaylistItem(index);
}

if (prevButton) {
    prevButton.addEventListener('click', playPreviousPlaylistItem);
}

if (nextButton) {
    nextButton.addEventListener('click', playNextPlaylistItem);
}

stopButton.addEventListener('click', async () => {
    if (videoInstrument?.isRecording()) {
        recordButton.click();
        return;
    }
    transitionPhase = 'tail';
    randomVisited.clear();
    if (compositeRequest) disposeComposite();
    await stopPlaybackWithResponse();
});

bindPlaybackTimer(document.getElementById('playback-timer-select'));

// Progress and seek
audioPlayer.addEventListener('timeupdate', () => {
    if (!audioPlayer.paused && !audioPlayer.ended && hasReachedPreviewLimit()) {
        if (advancePlaylistPlayback()) return;
        audioPlayer.pause();
        playButton.classList.remove('button-on');
        syncVisualFreeze();
    }
    applyTransitionCue();
    progressSlider.max = audioPlayer.duration || 0;
    progressSlider.value = audioPlayer.currentTime || 0;
    setDurationDisplay(audioPlayer.duration || 0);

    applySelectionLoopIfNeeded();

    // Clean playback timer
    const ms = Math.floor(audioPlayer.currentTime * 1000);
    setPlayerTimer(ms);

    updateTimeFieldBars();
    // Remaining time
    const remaining = (audioPlayer.duration || 0) - (audioPlayer.currentTime || 0);
    setRemainingDisplay(remaining);
    updateActionButtonStates();
});

audioPlayer.addEventListener('loadedmetadata', () => {
    applyTransitionCue();
    setDurationDisplay(audioPlayer.duration || 0);
    setRemainingDisplay((audioPlayer.duration || 0) - (audioPlayer.currentTime || 0));
    updateActionButtonStates();
    window.refreshMarkerModule?.();
});

audioPlayer.addEventListener('ended', async () => {
    if (isSelectionLoopEnabled()) {
        const loopSelection = getSelectionLoopBounds();
        if (loopSelection) {
            audioPlayer.currentTime = loopSelection.start;
            try {
                await audioPlayer.play();
                playButton.classList.add('button-on');
            } catch (error) {
                console.warn('Selection loop resume failed:', error);
            }
            syncVisualFreeze();
            updateActionButtonStates();
            return;
        }
    }

    playButton.classList.remove('button-on');
    syncVisualFreeze();
    updateActionButtonStates();
    if (audioPlayer.ended) advancePlaylistPlayback();
});

progressSlider.addEventListener('input', () => {
    if (progressSlider.disabled) return;
    audioPlayer.currentTime = progressSlider.value;
    updateTimeFieldBars();
    updateActionButtonStates();
});

// Volume controls
volumeSlider.addEventListener('input', () => {
    setPlayerVolumePercent(volumeSlider.value);
});

bindHoldAction(seekBackward, () => startHold(() => adjustSeek(-0.5), 'seekBackwardInterval'), () => stopHold('seekBackwardInterval'));
bindHoldAction(seekForward, () => startHold(() => adjustSeek(0.5), 'seekForwardInterval'), () => stopHold('seekForwardInterval'));
bindHoldAction(volumeDecreaseButton, () => startHold(() => adjustVolume(-5), 'volumeDownInterval'), () => stopHold('volumeDownInterval'));
bindHoldAction(volumeIncreaseButton, () => startHold(() => adjustVolume(5), 'volumeUpInterval'), () => stopHold('volumeUpInterval'));

bindKeyboardAction(seekBackward, () => adjustSeek(-0.5));
bindKeyboardAction(seekForward, () => adjustSeek(0.5));
bindKeyboardAction(volumeDecreaseButton, () => adjustVolume(-5));
bindKeyboardAction(volumeIncreaseButton, () => adjustVolume(5));

function setPlaylistPlaybackMode(value) {
    const nextMode = playlistPlayback.normalizeMode(value);
    if (nextMode !== playbackMode) {
        transitionPhase = 'tail';
        randomVisited.clear();
        if (nextMode === 'composite' || isCompositeMode()) {
            cancelResponseAnimation(true);
            audioPlayer.pause();
            disposeComposite();
        }
    }
    const leavingComposite = isCompositeMode() && nextMode !== 'composite';
    playbackMode = nextMode;
    localStorage.setItem(STORAGE.playbackMode, playbackMode);
    playbackModeSelect.value = playbackMode;
    updateLoopPlaybackMode();
    applyTransitionCue();
    if (leavingComposite && !currentPlaylistItem) {
        if (readPlayerWorkspace()) void restorePlayerWorkspace();
        else {
            const first = getAdjacentPlayableIndex(1);
            if (first >= 0) playPlaylistItem(first, { autoplay: false });
        }
    }
    updateActionButtonStates();
    renderPlaylist();
}

function setPlayerLoop(enabled) {
    loopEnabled = enabled;
    localStorage.setItem(STORAGE.loop, loopEnabled ? 'true' : 'false');
    updateLoopPlaybackMode();
}

toggleLoop.addEventListener('click', () => {
    setPlayerLoop(!loopEnabled);
});
playbackModeSelect?.addEventListener('change', () => setPlaylistPlaybackMode(playbackModeSelect.value));
if (playlistPlayback) audioPlayer.addEventListener('play', applyTransitionCue);

// Toggle sound (master output only; meters keep running)
toggleSound.addEventListener('click', () => {
    playerSoundMuted = !playerSoundMuted;
    if (mainAudioContext && mainAudioContext.state === 'suspended') {
        mainAudioContext.resume().catch(() => {
            // Resume is best-effort; the next gesture can retry.
        });
    }
    updatePlayerMasterGain();
    toggleSound.classList.toggle('button-on', !playerSoundMuted);
});

if (copyButton) {
    copyButton.addEventListener('click', () => {
        const panelData = panelTextElement ? panelTextElement.value.trim() : '';
        if (!panelData) return;
        navigator.clipboard.writeText(panelData);
    });
}
if (guidesButton) {
    guidesButton.addEventListener('click', () => {
        showGuides = !showGuides;
        guidesButton.classList.toggle('button-on', showGuides);
        localStorage.setItem(STORAGE.showGuides, showGuides ? 'true' : 'false');
        redrawTimelineCanvas();
        drawPlayhead();
    });
}

if (timelineZoomButton) {
    timelineZoomButton.addEventListener('click', () => {
        const nextMode = getTimelineZoomMode() === 'fit' ? 'detail' : 'fit';
        localStorage.setItem(STORAGE.timelineZoom, nextMode);
        resizeAllCanvases();
    });
}

if (rulersButton) {
    rulersButton.addEventListener('click', () => {
        showRulers = !showRulers;
        updateRulersButtonState();
        localStorage.setItem(STORAGE.rulers, showRulers ? 'true' : 'false');
        resizeAllCanvases();
    });
}

secondsRulerButton?.addEventListener('click', () => {
    showSecondsRuler = !showSecondsRuler;
    localStorage.setItem(STORAGE.secondsRuler, String(showSecondsRuler));
    resizeAllCanvases();
});

window.addEventListener('pekosoft:rulers-global-change', (event) => {
        showRulers = Boolean(event.detail?.enabled);
        updateRulersButtonState();
        resizeAllCanvases();
});

if (snapButton) {
    snapButton.addEventListener('click', () => {
        snapToBeat = !snapToBeat;
        updateSnapButtonState();
        localStorage.setItem(STORAGE.snap, snapToBeat ? 'true' : 'false');
    });
}

if (timelinePanButton) {
    timelinePanButton.addEventListener('click', () => {
        showPanLine = !showPanLine;
        timelinePanButton.classList.toggle('button-on', showPanLine);
        localStorage.setItem(STORAGE.timelinePan, showPanLine ? 'true' : 'false');
        redrawTimelineCanvas();
        drawPlayhead();
    });
}

if (waveformColorButton) {
    waveformColorButton.addEventListener('click', () => {
        showWaveformMultiColor = !showWaveformMultiColor;
        localStorage.setItem(STORAGE.waveformMultiColor, showWaveformMultiColor ? 'true' : 'false');
        updateWaveformColorButtonState();
        waveformCacheDirty = true;
        redrawTimelineCanvas();
        redrawPlaylistWaveforms();
    });
}

function setTrackBpm(value, source = 'typed') {
    const item = currentPlaylistItem;
    if (!playlistTempo || !item || item.preset) {
        setBpmValue(value);
        return;
    }
    const manualBpm = playlistTempo.normalize(value);
    if (manualBpm === null && String(value).trim()) {
        setBpmValue(bpmValue, false);
        return;
    }
    setBpmValue(manualBpm ?? item.taggedBpm ?? 120);
    if (item.manualBpm === manualBpm && item.manualBpmSource === source) return;
    const previous = { manualBpm: item.manualBpm ?? null, manualBpmSource: item.manualBpmSource ?? null };
    item.manualBpm = manualBpm;
    item.manualBpmSource = source;
    savePlaylistMetadata(item, ['manualBpm', 'manualBpmSource']);
    if (typeof playerHistory !== 'undefined') playerHistory?.record('BPM', { kind: 'tempo', id: item.id, ...previous }, { kind: 'tempo', id: item.id, manualBpm, manualBpmSource: source }, { icon: 'bpm_calculator' });
    renderPlaylist();
}

const playerTapButton = document.getElementById('tap-button');
if (playerTapButton) {
    const tapSession = window.PekoTapTempo.createSession();
    let flashTimer, lastTrack;
    playerTapButton.addEventListener('click', () => {
        if (lastTrack !== currentPlaylistItem) {
            tapSession.reset();
            lastTrack = currentPlaylistItem;
        }
        const bpm = tapSession.tap();
        flashTimer = window.PekoTapTempo.flash(playerTapButton, flashTimer);
        if (bpm > 0) setTrackBpm(bpm, 'tap');
    });
}

if (bpmInput) {
    bpmInput.addEventListener('change', () => {
        setTrackBpm(bpmInput.value);
    });

    bpmInput.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            setTrackBpm(bpmInput.value);
        }
    });
}

if (snapNoteSelect) {
    snapNoteSelect.addEventListener('change', () => {
        snapNoteValue = normalizeSnapNoteValue(snapNoteSelect.value);
        snapNoteSelect.value = snapNoteValue;
        localStorage.setItem(STORAGE.snapNote, snapNoteValue);

        if (hasActiveSelection()) {
            setWaveformSelection(selectionStartTime, selectionEndTime);
        }
    });
}

if (timelineRuler) {
    timelineRuler.addEventListener('pointerdown', (event) => {
        handleRulerSeek(event, timelineRuler, false);
    });
}

if (bpmRuler) {
    bpmRuler.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;

        const pointerX = getCanvasPointerX(event, bpmRuler);
        const pointerTime = getCanvasPointerTime(event, bpmRuler, true);
        const bounds = getSelectionPixelBoundsForWidth(bpmRuler.viewBox.baseVal.width);

        if (!Number.isFinite(pointerX) || !Number.isFinite(pointerTime) || !bounds || pointerX < bounds.x1 || pointerX > bounds.x2) {
            handleRulerSeek(event, bpmRuler, true);
            return;
        }

        event.preventDefault();

        const selectionStart = Math.min(selectionStartTime, selectionEndTime);
        isBpmRulerSelectionDragging = true;
        bpmRulerSelectionOffsetSeconds = pointerTime - selectionStart;
        updateBpmRulerSelectionCursor(event);

        if (typeof bpmRuler.setPointerCapture === 'function') {
            try {
                bpmRuler.setPointerCapture(event.pointerId);
            } catch (error) {
                console.warn('Could not capture BPM ruler pointer:', error);
            }
        }
    });

    bpmRuler.addEventListener('pointermove', (event) => {
        if (!isBpmRulerSelectionDragging) {
            updateBpmRulerSelectionCursor(event);
            return;
        }

        const pointerTime = getCanvasPointerTime(event, bpmRuler, true);
        if (!Number.isFinite(pointerTime) || !hasActiveSelection() || !loadedAudioBuffer) return;

        const duration = loadedAudioBuffer.duration;
        const selectionStart = Math.min(selectionStartTime, selectionEndTime);
        const selectionEnd = Math.max(selectionStartTime, selectionEndTime);
        const span = Math.max(0, selectionEnd - selectionStart);
        const maxStart = Math.max(0, duration - span);
        const nextStart = Math.max(0, Math.min(maxStart, pointerTime - bpmRulerSelectionOffsetSeconds));

        setWaveformSelection(nextStart, nextStart + span);
    });

    bpmRuler.addEventListener('pointerup', (event) => {
        if (!isBpmRulerSelectionDragging) return;

        isBpmRulerSelectionDragging = false;
        bpmRulerSelectionOffsetSeconds = 0;
        if (typeof bpmRuler.releasePointerCapture === 'function') {
            try {
                bpmRuler.releasePointerCapture(event.pointerId);
            } catch (error) {
                console.warn('Could not release BPM ruler pointer:', error);
            }
        }

        updateBpmRulerSelectionCursor(event);
    });

    bpmRuler.addEventListener('pointercancel', (event) => {
        isBpmRulerSelectionDragging = false;
        bpmRulerSelectionOffsetSeconds = 0;
        updateBpmRulerSelectionCursor(event);
    });

    bpmRuler.addEventListener('pointerleave', () => {
        if (!isBpmRulerSelectionDragging) {
            updateBpmRulerSelectionCursor();
        }
    });
}

const barsToggle = document.getElementById('toggle-bars');
if (barsToggle) {
    barsToggle.addEventListener('change', () => {
        updateTimeFieldBars();
    });
}

// Reset button
resetButton.addEventListener('click', async () => {
    if (playlistMedia && (getCustomPlaylist().length || readPlayerWorkspace()?.revision)) {
        if (!confirm(`Reset ${isVideoPlayer ? 'Video' : 'Audio'} Player and remove its local playlist copies? Download any edits you want to keep first.`)) return;
        try {
            await playlistMedia.clear();
        } catch (error) {
            console.error('Could not clear Player files:', error);
            alert('Reset could not remove the local playlist files. Please try again.');
            return;
        }
    }
    workspaceOwner = null;
    // Audio Player uses its page key for Timeline Bright, not always the player.* prefix.
    window.PekoBrightGuides?.resetTimelineBright?.();
    // Clear all current-tool keys (settings + session data) without touching sitewide state.
    const toolPrefix = isVideoPlayer ? 'video_player.' : 'player.';
    for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (key.startsWith(toolPrefix) || key.startsWith('meters.' + toolPrefix))) {
            localStorage.removeItem(key);
        }
    }

    for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const key = sessionStorage.key(i);
        if (key && (key.startsWith(toolPrefix) || key.startsWith('meters.' + toolPrefix))) {
            sessionStorage.removeItem(key);
        }
    }

    location.reload();
});

// Recording
const recordingFormats = window.getAudioRecordingFormats();

if (!isVideoPlayer && recordingFormatSelect) {
for (const format of recordingFormats.slice(1)) {
    recordingFormatSelect.add(new Option(format.label, format.value));
}
const savedRecordingFormat = localStorage.getItem(STORAGE.recordingFormat);
if (savedRecordingFormat && !recordingFormats.some(format => format.value === savedRecordingFormat)) {
    console.warn(`Saved recording format "${savedRecordingFormat}" is not supported in this browser. Using WAV.`);
    localStorage.removeItem(STORAGE.recordingFormat);
}
recordingFormatSelect.value = recordingFormats.some(format => format.value === savedRecordingFormat)
    ? savedRecordingFormat : 'wav';
recordingFormatSelect.addEventListener('change', () => {
    localStorage.setItem(STORAGE.recordingFormat, recordingFormatSelect.value);
});
}

function getAudioFileExtension(mimeType) {
    const type = mimeType.split(';')[0];
    const format = recordingFormats.find(format => format.mimeType.split(';')[0] === type);
    if (!format) throw new Error(`Unsupported audio download format: ${mimeType}`);
    return format.extension;
}

async function createWavRecorder(source, channelCount) {
    if (!mainAudioContext.audioWorklet) {
        throw new Error('Uncompressed WAV recording requires a browser with AudioWorklet support.');
    }
    if (!pcmRecorderModulePromise) {
        pcmRecorderModulePromise = mainAudioContext.audioWorklet.addModule(recordButton.dataset.pcmWorkletUrl)
            .catch(error => {
                pcmRecorderModulePromise = null;
                throw error;
            });
    }
    await pcmRecorderModulePromise;
    const node = new AudioWorkletNode(mainAudioContext, 'pcm-recorder', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [1],
        channelCount,
        channelCountMode: 'explicit',
        channelInterpretation: 'discrete',
        processorOptions: { channelCount }
    });
    const recorder = new EventTarget();
    const chunks = [];
    let frameCount = 0;
    let disposed = false;
    recorder.state = 'inactive';
    recorder.mimeType = 'audio/wav';
    recorder.dispose = () => {
        if (disposed) return;
        disposed = true;
        recorder.state = 'inactive';
        source.disconnect(node);
        node.disconnect();
        node.port.close();
        chunks.length = 0;
    };
    recorder.start = () => {
        recorder.state = 'recording';
        node.port.postMessage('start');
    };
    recorder.dropMarker = () => node.port.postMessage('marker');
    recorder.stop = () => {
        recorder.state = 'inactive';
        node.port.postMessage('stop');
    };
    const fail = error => {
        recorder.dispose();
        recorder.dispatchEvent(new ErrorEvent('error', { error, message: error.message }));
    };
    node.onprocessorerror = () => fail(new Error('The PCM recording processor failed.'));
    node.port.onmessage = ({ data }) => {
        if (data.type === 'data') {
            chunks.push(data.channels);
            frameCount += data.channels[0].length;
        } else if (data.type === 'marker') {
            recorder.dispatchEvent(new CustomEvent('marker', { detail: data.frame / mainAudioContext.sampleRate }));
        } else if (data.type === 'stop') {
            try {
                if (!frameCount) throw new Error('No PCM audio was captured. Record for longer before stopping.');
                const buffer = mainAudioContext.createBuffer(channelCount, frameCount, mainAudioContext.sampleRate);
                let offset = 0;
                for (const chunk of chunks) {
                    for (let channel = 0; channel < channelCount; channel++) {
                        buffer.getChannelData(channel).set(chunk[channel], offset);
                    }
                    offset += chunk[0].length;
                }
                const blob = encodeAudioBufferToWavBlob(buffer, recorder.markers);
                recorder.audioBuffer = buffer;
                recorder.dispose();
                recorder.dispatchEvent(new BlobEvent('dataavailable', { data: blob }));
                recorder.dispatchEvent(new Event('stop'));
            } catch (error) {
                fail(error);
            }
        }
    };
    source.connect(node);
    // A silent output keeps the worklet running without monitoring the captured input.
    node.connect(mainAudioContext.destination);
    return recorder;
}

function releaseRecordingInput() {
    if (recordingSource) {
        disconnectSourceFromMeters(recordingSource);
        recordingSource = null;
    }
    if (recordingStream) {
        const stream = recordingStream;
        recordingStream = null;
        releaseInputStream(stream);
    }
    recordButton.classList.remove('button-on');
    stopTimer();
    restoreMeterChannelCount();
    syncVisualFreeze();
}

if (!isVideoPlayer) recordButton.addEventListener('click', async () => {
    if (recordingPending || (mediaRecorder?.state === 'inactive' && recordingStream)) return;
    if (!mediaRecorder || mediaRecorder.state === 'inactive') {
        setPlaylistView('custom');
        recordingPending = true;
        updateActionButtonStates();
        pendingInputRequests++;
        const requestId = ++recordingRequestId;
        const format = recordingFormats.find(format => format.value === recordingFormatSelect.value);
        let stream;
        let source;
        let recorder;
        updateActionButtonStates();
        try {
            if (!format) throw new Error('Select a supported recording format.');
            stream = await requestSelectedInput();
            if (mainAudioContext.state === 'suspended') await mainAudioContext.resume();
            if (requestId !== recordingRequestId) {
                releaseInputStream(stream);
                return;
            }
            source = mainAudioContext.createMediaStreamSource(stream);
            const channelCount = getInputChannelCount(source);
            recorder = format.value === 'wav'
                ? await createWavRecorder(source, channelCount)
                : new MediaRecorder(stream, { mimeType: format.mimeType });
            if (requestId !== recordingRequestId) {
                recorder.dispose?.();
                source.disconnect();
                releaseInputStream(stream);
                return;
            }
            revokeGeneratedAudioUrl();
            audioPlayer.src = '';
            currentPlaylistItem = null;
            currentPlaylistIndex = -1;
            renderPlaylist();
            clearMetaInfo();
            loadedAudioBuffer = null;
            clearStaticWaveform();
            resetAnalyser();

            recorder.markers = [];
            timelineMarkers = recorder.markers;
            recorder.addEventListener('marker', event => {
                window.addRecordingMarker(recorder, event.detail);
            });
            recordingStream = stream;
            recordingSource = source;
            connectSourceToMeters(recordingSource);
            loadedChannelCount = getInputChannelCount(recordingSource);
            recreateChannelSplitter(loadedChannelCount);

            mediaRecorder = recorder;
            audioChunks = [];
            let recordingFailed = false;
            recorder.addEventListener('error', event => {
                recordingFailed = true;
                recorder.dispose?.();
                if (recorder.state === 'recording') recorder.stop();
                releaseRecordingInput();
                reportInputError(event.error || new Error(event.message || 'Audio recording failed.'));
                updateActionButtonStates();
            });
            recorder.addEventListener('dataavailable', event => audioChunks.push(event.data));
            recorder.addEventListener('stop', () => {
                if (recordingFailed) return;
                const audioBlob = new Blob(audioChunks, { type: recorder.mimeType });
                const timestamp = Date.now();
                const file = new File([audioBlob], `Recording - ${formatAddedTimestamp(timestamp)}.${format.extension}`, {
                    type: audioBlob.type,
                    lastModified: timestamp
                });
                const item = {
                    id: window.RecordingPlaylistStore.newId(),
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    lastModified: timestamp,
                    addedAt: timestamp,
                    file,
                    recording: true,
                    markers: recorder.markers,
                    markersModified: recorder.markers.length > 0 && recorder.mimeType !== 'audio/wav',
                    duration: null,
                    channels: null,
                    waveformPeaks: null
                };
                const historyBefore = capturePlayerPlaylist();
                getCustomPlaylist().push(item);
                updatePlaylistTags(item);
                currentPlaylistItem = item;
                currentPlaylistIndex = playlist.indexOf(item);
                beginPlayerWorkspace(item);
                renderPlaylist();
                saveAddedPlaylistFiles([item]);
                recordPlayerPlaylist("Record", "record", historyBefore);
                const audioUrl = URL.createObjectURL(audioBlob);
                revokeGeneratedAudioUrl();
                generatedAudioObjectUrl = audioUrl;
                audioPlayer.src = audioUrl;
                downloadButton.dataset.audioUrl = audioUrl;
                downloadButton.dataset.audioType = audioBlob.type;
                releaseRecordingInput();
                if (selectedDeviceId === SYSTEM_AUDIO_INPUT) updateAudioInfo();
                const showRecording = buffer => {
                    updatePlaylistLoudness(item, buffer);
                    item.duration = buffer.duration;
                    item.channels = buffer.numberOfChannels;
                    Object.assign(item, createPlaylistWaveformPreview(buffer));
                    if (currentPlaylistItem === item) {
                        drawStaticWaveform(buffer, item.markers);
                        displayFileInfo(file, buffer);
                        savePlayerWorkspace();
                    }
                    renderPlaylist();
                    savePlaylistMetadata(item, ['duration', 'channels', 'waveformPeaks', 'waveformBandMix']);
                    updateActionButtonStates();
                };
                if (recorder.audioBuffer) {
                    showRecording(recorder.audioBuffer);
                } else {
                    audioBlob.arrayBuffer().then(data => mainAudioContext.decodeAudioData(data))
                        .then(showRecording).catch(error => {
                            console.error('Error decoding recording:', error);
                            alert('The recording was captured, but this browser could not decode it for editing.');
                            updateActionButtonStates();
                            window.refreshMarkerModule?.();
                        });
                }
                updateActionButtonStates();
            });
            recordButton.classList.add('button-on');
            startTimer();
            recorder.start();
            updateActionButtonStates();
            window.refreshMarkerModule?.();
            syncVisualFreeze();
            updateAudioInfo();
        } catch (error) {
            recorder?.dispose?.();
            source?.disconnect();
            releaseRecordingInput();
            releaseInputStream(stream);
            if (requestId === recordingRequestId) reportInputError(error);
        } finally {
            recordingPending = false;
            pendingInputRequests--;
            if (stream !== inputStream && stream !== recordingStream) releaseInputStream(stream);
            updateActionButtonStates();
        }
    } else {
        mediaRecorder.stop();
        updateActionButtonStates();
        window.refreshMarkerModule?.();
    }
});

// Reset analyser
function resetAnalyser() {
    mainAnalyser.disconnect();
    mainAnalyser = mainAudioContext.createAnalyser();
    mainAnalyser.fftSize = 2048;
    mainAnalyser.connect(centeredPreGain);
    if (audioPlayerSource) {
        audioPlayerSource.disconnect();
        connectSourceToMeters(audioPlayerSource);
    }
    if (inputSource) {
        inputSource.disconnect();
        connectSourceToMeters(inputSource);
    }
    if (recordingSource) {
        recordingSource.disconnect();
        connectSourceToMeters(recordingSource);
    }
    if (cameraMonitor) {
        cameraMonitor.connect(mainAnalyser);
    }
    updateMetersSourceBridge();
}

// Recreate channel splitter based on actual channel count
function recreateChannelSplitter(channelCount) {
    if (channelCount < 1) channelCount = 1;
    
    // Disconnect old splitter if it exists
    if (channelSplitter) {
        try {
            disconnectSourceFromChannelSplitter(audioPlayerSource);
            disconnectSourceFromChannelSplitter(inputSource);
            disconnectSourceFromChannelSplitter(recordingSource);
            disconnectSourceFromChannelSplitter(cameraMonitor);
            channelSplitter.disconnect();
        } catch (e) {
            // Ignore errors during disconnect
        }
    }
    
    // Create new splitter with correct channel count
    channelSplitter = mainAudioContext.createChannelSplitter(Math.max(2, channelCount));
    analyserLeft = mainAudioContext.createAnalyser();
    analyserRight = mainAudioContext.createAnalyser();
    analyserLeft.fftSize = 2048;
    analyserRight.fftSize = 2048;
    
    // Reconnect chain
    connectSourceToChannelSplitter(audioPlayerSource);
    connectSourceToChannelSplitter(inputSource);
    connectSourceToChannelSplitter(recordingSource);
    connectSourceToChannelSplitter(cameraMonitor);
    channelSplitter.connect(analyserLeft, 0);
    if (channelCount > 1) {
        channelSplitter.connect(analyserRight, 1);
    }
    updateMetersSourceBridge();
}

// Persistent MediaElementSource for audioPlayer
function connectAudioElement(element) {
    if (!audioPlayerSource) {
        const mediaSource = mainAudioContext.createMediaElementSource(element);
        audioPlayerSource = mediaSource;
        if (selectionLoopTransport) {
            // Media playback and sample-accurate loops share Volume, EQ, and meters.
            audioPlayerSource = mainAudioContext.createGain();
            mediaSource.connect(audioPlayerSource);
        } else if (videoSession) {
            const editGain = mainAudioContext.createGain();
            mediaSource.connect(editGain);
            audioPlayerSource = editGain;
            videoSession.setGainSchedule((gain, upcoming) => {
                const now = mainAudioContext.currentTime;
                const param = editGain.gain;
                param.cancelScheduledValues(now);
                param.setValueAtTime(gain, now);
                for (const event of upcoming) param.setValueAtTime(event.gain, now + event.delay);
            });
        }
        connectSourceToMeters(audioPlayerSource);

        recreateChannelSplitter(Math.max(2, loadedChannelCount || 1));
    }
}

function canOpenVideoAudio() {
    return Boolean(videoSession && currentPlaylistItem?.file && currentPlaylistItem.videoHasAudio
        && loadedAudioBuffer && !videoExportRunning && !videoInstrument?.isPreviewing() && !videoInstrument?.isRecording());
}

function hasWorkingVideo() {
    return Boolean(undoBufferStack.length || redoBufferStack.length || markerChangesPending
        || (typeof playerHistory !== 'undefined' && playerHistory?.entries.some(entry => entry.before.kind === 'edit'))
        || getCustomPlaylist().some(item => cameraTakeFiles.has(item.file) && item.mediaState !== 'stored'));
}

openInAudioPlayerButton?.addEventListener('click', () => {
    if (!canOpenVideoAudio()) return;
    const buffer = loadedAudioBuffer;
    const markers = timelineMarkers.slice();
    const item = currentPlaylistItem;
    const stem = item.name.replace(/\.[^.]+$/, '');
    window.AudioHandoff.open(() => new File([encodeAudioBufferToWavBlob(buffer, markers)],
        stem + ' audio.wav', { type: 'audio/wav' }), { canLeave: () => {
        if (item !== currentPlaylistItem || !canOpenVideoAudio()) return false;
        return !hasWorkingVideo() || window.confirm('Opening the audio in this tab closes the working video. Export first if you need to keep a recording or its edits. Continue?');
    } });
});

function canAddPlaylistSnapshot() {
    return !isVideoPlayer && loadedAudioBuffer?.length > 0
        && !recordingPending && !recordingStream && mediaRecorder?.state !== 'recording';
}

function getPlaylistSnapshotName(sourceName, items) {
    const stem = (sourceName || 'Audio').replace(/\.[^.]+$/, '') || 'Audio';
    const existingNames = new Set(items.map(item => item.name.toLowerCase()));
    let filename = `Edit - ${stem}.wav`;
    for (let number = 2; existingNames.has(filename.toLowerCase()); number++) {
        filename = `Edit ${number} - ${stem}.wav`;
    }
    return filename;
}

addPlaylistSnapshotButton?.addEventListener('click', () => {
    if (!canAddPlaylistSnapshot()) return;
    try {
        const buffer = loadedAudioBuffer;
        const name = getPlaylistSnapshotName(currentPlaylistItem?.name, getCustomPlaylist());
        const blob = encodeAudioBufferToWavBlob(buffer, timelineMarkers);
        addToPlaylist([new File([blob], name, { type: blob.type })], { renderedAudio: buffer });
    } catch (error) {
        console.error('Could not add waveform to playlist:', error);
        alert('The edited audio could not be added to Playlist.');
    }
});

// Download audio
downloadButton.addEventListener('click', () => {
    if (isVideoPlayer) { void exportEditedVideo(); return; }
    const exportMarkers = markerChangesPending && loadedAudioBuffer;
    if (!downloadButton.dataset.audioUrl && !exportMarkers) return;
    const now = new Date();
    const timestamp = `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getFullYear())}-${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;
    let extension;
    try {
        extension = getAudioFileExtension(exportMarkers ? 'audio/wav' : (downloadButton.dataset.audioType || 'audio/wav'));
    } catch (error) {
        console.error('Error downloading audio:', error);
        alert(error.message);
        return;
    }
    const filename = `pekosoft_player_${timestamp}.${extension}`;
    const link = document.createElement('a');
    const markerUrl = exportMarkers ? URL.createObjectURL(encodeAudioBufferToWavBlob(loadedAudioBuffer, timelineMarkers)) : null;
    link.href = markerUrl || downloadButton.dataset.audioUrl;
    link.download = typeof window.ensurePekosoftFilename === 'function'
        ? window.ensurePekosoftFilename(filename)
        : (filename.toLowerCase().startsWith('pekosoft_') ? filename : `pekosoft_${filename}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (markerUrl) setTimeout(() => URL.revokeObjectURL(markerUrl), 1000);
    updateActionButtonStates();
});

// INPUT monitoring toggle
if (!isVideoPlayer) toggleInput?.addEventListener('click', async () => {
    await setInputMonitoringEnabled(!toggleInput.classList.contains('button-on'));
});

// Timer
function startTimer() {
    startTime = Date.now();
    timerInterval = setInterval(() => {
        const elapsedTime = Date.now() - startTime;
        setPlayerTimer(elapsedTime);
    }, 10);
}

function stopTimer() {
    clearInterval(timerInterval);
    setPlayerTimer(0);
}

function formatTime(ms, showDecimals = true) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const wholeSeconds = `${pad(minutes)}:${pad(seconds)}`;
    return showDecimals ? `${wholeSeconds}:${padMilliseconds(ms % 1000)}` : wholeSeconds;
}

let playerTimerMs = 0;
let videoRecordingElapsedMs = null;
let remainingTimerMs = 0;
let instrumentDecimals = false;

function getInstrumentView() {
    const saved = localStorage.getItem(STORAGE.instrumentView);
    if (['time', 'remaining', 'meta', 'cover'].includes(saved)) return saved;
    return localStorage.getItem(STORAGE.instrumentCover) === 'true' ? 'cover' : 'time';
}

function renderInstrumentTimer() {
    if (!toolTimerDisplayElement) return;
    const remaining = !isVideoPlayer && getInstrumentView() === 'remaining';
    const value = (remaining ? '-' : '') + formatTime(remaining ? remainingTimerMs : playerTimerMs, instrumentDecimals);
    if (toolTimerDisplayElement.textContent !== value) toolTimerDisplayElement.textContent = value;
}

function setPlayerTimer(ms) {
    playerTimerMs = ms;
    if (videoRecordingElapsedMs !== null) return;
    if (timerElement) timerElement.value = formatTime(ms);
    renderInstrumentTimer();
}

function bindInstrumentDecimals() {
    const button = document.getElementById('instrument-decimals-button');
    if (!button) return;
    const update = () => {
        instrumentDecimals = localStorage.getItem(STORAGE.instrumentDecimals) === 'true';
        button.classList.toggle('button-on', instrumentDecimals);
        button.setAttribute('aria-pressed', String(instrumentDecimals));
        renderInstrumentTimer();
    };
    button.addEventListener('click', () => {
        localStorage.setItem(STORAGE.instrumentDecimals, String(!instrumentDecimals));
        update();
    });
    window.addEventListener('storage', (event) => {
        if (event.key === STORAGE.instrumentDecimals || event.key === null) update();
    });
    update();
}

bindInstrumentDecimals();

function applyTimeFieldBar(input, ratio) {
    if (!input) return;

    if (!window.enableInputBackgrounds) {
        input.style.backgroundSize = '0px 4px';
        return;
    }

    const clampedRatio = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
    const barWidth = Math.round(input.clientWidth * clampedRatio);
    input.style.backgroundSize = `${barWidth}px 4px`;
}

function updateTimeFieldBars() {
    if (videoRecordingElapsedMs !== null) {
        for (const input of [timerElement, durationDisplayElement, selectionDisplayElement, remainingDisplayElement]) {
            applyTimeFieldBar(input, 0);
        }
        return;
    }
    const duration = audioPlayer.duration || loadedAudioBuffer?.duration || 0;
    const current = audioPlayer.currentTime || 0;
    const progressRatio = duration > 0 ? current / duration : 0;
    const selectionDuration = getActiveSelectionDurationSeconds();
    const selectionRatio = duration > 0 ? selectionDuration / duration : 0;

    applyTimeFieldBar(timerElement, progressRatio);
    applyTimeFieldBar(durationDisplayElement, duration > 0 ? 1 : 0);
    applyTimeFieldBar(selectionDisplayElement, selectionRatio);
    applyTimeFieldBar(remainingDisplayElement, duration > 0 ? 1 - progressRatio : 0);
}

function getActiveSelectionDurationSeconds() {
    if (!hasActiveSelection()) return 0;
    return Math.abs(selectionEndTime - selectionStartTime);
}

function updateSelectionDisplay() {
    if (videoRecordingElapsedMs !== null) return;
    if (!selectionDisplayElement) return;
    const selectionDuration = getActiveSelectionDurationSeconds();
    selectionDisplayElement.value = selectionDuration > 0
        ? formatTime(Math.floor(selectionDuration * 1000))
        : '00:00:000';
    updateTimeFieldBars();
}

function setDurationDisplay(seconds) {
    if (videoRecordingElapsedMs !== null) return;
    if (!durationDisplayElement) return;
    if (!Number.isFinite(seconds) || seconds <= 0) {
        durationDisplayElement.value = '00:00:000';
        updateTimeFieldBars();
        return;
    }
    durationDisplayElement.value = formatTime(Math.floor(seconds * 1000));
    updateTimeFieldBars();
}

function setRemainingDisplay(seconds) {
    if (videoRecordingElapsedMs !== null) return;
    remainingTimerMs = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds * 1000)) : 0;
    if (!isVideoPlayer && getInstrumentView() === 'remaining') renderInstrumentTimer();
    if (!remainingDisplayElement) return;
    if (!Number.isFinite(seconds) || seconds <= 0) {
        remainingDisplayElement.value = '00:00:000';
        updateTimeFieldBars();
        return;
    }
    remainingDisplayElement.value = formatTime(Math.floor(seconds * 1000));
    updateTimeFieldBars();
}

function showVideoRecordingTime(ms) {
    const wasRecording = videoRecordingElapsedMs !== null;
    videoRecordingElapsedMs = ms;
    if (ms !== null) {
        if (timerElement) timerElement.value = formatTime(ms);
        if (!wasRecording) {
            for (const input of [durationDisplayElement, selectionDisplayElement, remainingDisplayElement]) {
                if (input) input.value = '';
            }
            updateTimeFieldBars();
        }
    } else if (wasRecording) {
        setPlayerTimer(Math.floor((audioPlayer.currentTime || 0) * 1000));
        setDurationDisplay(audioPlayer.duration || 0);
        setRemainingDisplay((audioPlayer.duration || 0) - (audioPlayer.currentTime || 0));
        updateSelectionDisplay();
    }
}

function pad(number) { return number < 10 ? '0' + number : number; }
function padMilliseconds(number) { return number.toString().padStart(3, '0'); }

// Meta helpers
function clearMetaInfo() {
    panelState.meta.fileName = '-';
    panelState.meta.fileSize = '-';
    panelState.meta.duration = '-';
    panelState.meta.sampleRate = '-';
    panelState.meta.channels = '-';
    panelState.meta.format = '-';
    panelState.meta.analysisUpdated = '-';
    panelState.meta.digitalPeak = '-';
    panelState.meta.truePeak = '-';
    panelState.meta.loudnessRms = '-';
    panelState.meta.lufsEstimate = '-';
    panelState.meta.lrDiff = '-';
    panelState.meta.phaseDiff = '-';
    panelState.meta.averagePitch = '-';
    panelState.meta.dcOffset = '-';
    loadedChannelCount = 1;
    setDurationDisplay(0);
    setRemainingDisplay(0);
    renderPanel();
    updateActionButtonStates();
}

function clearStaticWaveform() {
    timelineMarkers = [];
    markerChangesPending = false;
    selectionStartTime = null;
    selectionEndTime = null;
    updateLoopPlaybackMode();
    updateSelectionDisplay();
    clearBufferHistory();
    redrawTimelineCanvas();
    updateActionButtonStates();
}

function clearLoadedTimelineAudio() {
    if (isVideoPlayer) {
        videoLoadGeneration++;
        videoSession.replace(null);
        videoClipboardSegments = null;
        audioClipboardBuffer = null;
        audioClipboardMarkers = [];
        videoExportFormat?.replaceChildren(new Option('No video loaded', ''));
        if (videoExportFormat) videoExportFormat.disabled = true;
    }
    if (compositeRequest || compositeSession) disposeComposite();
    else forgetPlayerWorkspace();
    currentPlaylistItem = null;
    currentPlaylistIndex = -1;
    renderInstrumentCover();
    loadedAudioBuffer = null;
    revokeGeneratedAudioUrl();
    audioPlayer.pause();
    audioPlayer.removeAttribute('src');
    audioPlayer.load();
    if (progressSlider) {
        progressSlider.value = 0;
        progressSlider.max = 0;
    }
    if (downloadButton) {
        downloadButton.dataset.audioUrl = '';
    }
    clearStaticWaveform();
    clearMetaInfo();
}

function toDb(value) {
    if (!Number.isFinite(value) || value <= 0) return '-INF';
    return (20 * Math.log10(value)).toFixed(1);
}

function estimatePitchHzFromBuffer(buffer) {
    if (!buffer || !Number.isFinite(buffer.sampleRate) || buffer.sampleRate <= 0) return null;

    const sampleRate = buffer.sampleRate;
    const minHz = 50;
    const maxHz = 1000;
    const minLag = Math.max(1, Math.floor(sampleRate / maxHz));
    const maxLag = Math.max(minLag + 1, Math.floor(sampleRate / minHz));
    const windowSize = Math.min(4096, Math.max(maxLag * 3, 1024), buffer.length);
    if (windowSize <= maxLag + 2) return null;

    const start = Math.max(0, Math.floor((buffer.length - windowSize) / 2));
    const channels = Math.max(1, buffer.numberOfChannels || 1);
    const mono = new Float32Array(windowSize);

    for (let channel = 0; channel < channels; channel++) {
        const data = buffer.getChannelData(channel);
        for (let i = 0; i < windowSize; i++) {
            mono[i] += data[start + i] || 0;
        }
    }

    for (let i = 0; i < windowSize; i++) {
        mono[i] /= channels;
    }

    let bestLag = -1;
    let bestScore = 0;
    const lagScores = new Float32Array(maxLag + 1);

    for (let lag = minLag; lag <= maxLag; lag++) {
        let numerator = 0;
        let energyA = 0;
        let energyB = 0;
        const limit = windowSize - lag;

        for (let i = 0; i < limit; i++) {
            const a = mono[i];
            const b = mono[i + lag];
            numerator += a * b;
            energyA += a * a;
            energyB += b * b;
        }

        const denom = Math.sqrt(energyA * energyB);
        if (denom <= 1e-12) continue;

        const score = numerator / denom;
        lagScores[lag] = score;

        if (score > bestScore) {
            bestScore = score;
            bestLag = lag;
        }
    }

    if (bestLag <= 0 || bestScore < 0.2) return null;

    // Prefer the first strong local peak to avoid octave errors on periodic material.
    const peakThreshold = Math.max(0.6, bestScore * 0.85);
    let selectedLag = bestLag;
    for (let lag = minLag + 1; lag < maxLag; lag++) {
        const prev = lagScores[lag - 1];
        const curr = lagScores[lag];
        const next = lagScores[lag + 1];
        if (curr >= peakThreshold && curr >= prev && curr >= next) {
            selectedLag = lag;
            break;
        }
    }

    const left = lagScores[selectedLag - 1] || 0;
    const center = lagScores[selectedLag] || 0;
    const right = lagScores[selectedLag + 1] || 0;
    const denom = (left - (2 * center) + right);
    let refinedLag = selectedLag;
    if (Math.abs(denom) > 1e-12) {
        const offset = 0.5 * (left - right) / denom;
        if (Number.isFinite(offset) && Math.abs(offset) <= 1) {
            refinedLag = selectedLag + offset;
        }
    }

    return sampleRate / refinedLag;
}

function analyzeAudioBufferLight(buffer) {
    if (!buffer || !Number.isFinite(buffer.length) || buffer.length <= 0) {
        return null;
    }

    const channels = Math.max(1, buffer.numberOfChannels || 1);
    const sampleLength = buffer.length;
    const step = Math.max(1, Math.floor(sampleLength / 500000));

    let digitalPeak = 0;
    let truePeakEstimate = 0;
    let sumSquares = 0;
    let sumAbsDc = 0;
    let sampleCount = 0;

    for (let channel = 0; channel < channels; channel++) {
        const data = buffer.getChannelData(channel);
        let prev = data[0] || 0;

        for (let i = 0; i < sampleLength; i += step) {
            const value = data[i] || 0;
            const abs = Math.abs(value);
            const inter = Math.abs((value + prev) * 0.5);
            if (abs > digitalPeak) digitalPeak = abs;
            if (inter > truePeakEstimate) truePeakEstimate = inter;
            sumSquares += value * value;
            sumAbsDc += value;
            sampleCount++;
            prev = value;
        }
    }

    const rms = sampleCount > 0 ? Math.sqrt(sumSquares / sampleCount) : 0;
    const dcOffset = sampleCount > 0 ? Math.abs(sumAbsDc / sampleCount) : 0;

    let lrDiffDb = null;
    let phaseCorrelation = null;
    if (channels >= 2) {
        const left = buffer.getChannelData(0);
        const right = buffer.getChannelData(1);
        let leftSq = 0;
        let rightSq = 0;
        let cross = 0;

        for (let i = 0; i < sampleLength; i += step) {
            const l = left[i] || 0;
            const r = right[i] || 0;
            leftSq += l * l;
            rightSq += r * r;
            cross += l * r;
        }

        const leftRms = Math.sqrt(leftSq / Math.max(1, Math.ceil(sampleLength / step)));
        const rightRms = Math.sqrt(rightSq / Math.max(1, Math.ceil(sampleLength / step)));
        if (leftRms > 0 && rightRms > 0) {
            lrDiffDb = 20 * Math.log10(leftRms / rightRms);
            phaseCorrelation = cross / Math.sqrt(Math.max(1e-12, leftSq * rightSq));
        }
    }

    const pitchHz = estimatePitchHzFromBuffer(buffer);

    return {
        digitalPeakDbfs: toDb(digitalPeak),
        truePeakDbtp: toDb(Math.max(digitalPeak, truePeakEstimate)),
        rmsDbfs: toDb(rms),
        lufsEstimate: (20 * Math.log10(Math.max(1e-12, rms)) - 0.7).toFixed(1),
        lrDiffDb: lrDiffDb,
        phaseCorrelation: phaseCorrelation,
        averagePitchHz: pitchHz,
        dcOffsetPercent: (dcOffset * 100)
    };
}

function applyPanelMetaAnalysis(buffer) {
    const analysis = analyzeAudioBufferLight(buffer);
    if (!analysis) {
        panelState.meta.analysisUpdated = '-';
        panelState.meta.digitalPeak = '-';
        panelState.meta.truePeak = '-';
        panelState.meta.loudnessRms = '-';
        panelState.meta.lufsEstimate = '-';
        panelState.meta.lrDiff = '-';
        panelState.meta.phaseDiff = '-';
        panelState.meta.averagePitch = '-';
        panelState.meta.dcOffset = '-';
        return;
    }

    panelState.meta.analysisUpdated = formatAnalysisTimestamp(new Date());
    panelState.meta.digitalPeak = `${analysis.digitalPeakDbfs} dBFS`;
    panelState.meta.truePeak = `${analysis.truePeakDbtp} dBTP`;
    panelState.meta.loudnessRms = `${analysis.rmsDbfs} dBFS`;
    panelState.meta.lufsEstimate = `${analysis.lufsEstimate} LUFS`;
    panelState.meta.lrDiff = Number.isFinite(analysis.lrDiffDb)
        ? `${analysis.lrDiffDb >= 0 ? '+' : ''}${analysis.lrDiffDb.toFixed(1)} dB`
        : 'N/A (mono)';
    panelState.meta.phaseDiff = Number.isFinite(analysis.phaseCorrelation)
        ? analysis.phaseCorrelation.toFixed(2)
        : 'N/A (mono)';
    panelState.meta.averagePitch = Number.isFinite(analysis.averagePitchHz)
        ? `${analysis.averagePitchHz.toFixed(1)} Hz`
        : 'N/A';
    panelState.meta.dcOffset = `${analysis.dcOffsetPercent.toFixed(3)} %`;
}

function displayFileInfo(file, buffer) {
    const durationInSeconds = buffer.duration;
    const durationFormatted = formatDurationForPanel(durationInSeconds);
    const sampleRate = buffer.sampleRate;
    const numChannels = buffer.numberOfChannels;
    const fileSize = (file.size / 1024 / 1024).toFixed(2);

    panelState.meta.fileName = file.name;
    panelState.meta.fileSize = `${fileSize} MB`;
    panelState.meta.duration = durationFormatted;
    panelState.meta.sampleRate = `${sampleRate} Hz`;
    panelState.meta.channels = numChannels;
    panelState.meta.format = file.type || 'audio';
    applyPanelMetaAnalysis(buffer);
    loadedChannelCount = numChannels;
    setDurationDisplay(durationInSeconds);
    renderPanel();
}

// Static waveform
function drawStaticWaveform(audioBuffer, markers = []) {
    loadedAudioBuffer = audioBuffer;
    timelineMarkers = markers;
    markerChangesPending = Boolean(currentPlaylistItem?.markersModified);
    selectionStartTime = null;
    selectionEndTime = null;
    updateLoopPlaybackMode();
    updateSelectionDisplay();
    clearBufferHistory();
    waveformCacheDirty = true;
    redrawTimelineCanvas();
    updateActionButtonStates();
    
    // Update channel splitter based on actual audio channel count
    if (audioBuffer) {
        const channels = audioBuffer.numberOfChannels || 1;
        loadedChannelCount = channels;
        recreateChannelSplitter(channels);
    }
}

function drawReferenceLines() {
    if (!showGuides) return;

    const channels = loadedAudioBuffer ? loadedAudioBuffer.numberOfChannels : 1;
    const channelHeight = staticCanvas.height / channels;
    const baseGrey1 = getComputedStyle(document.documentElement).getPropertyValue('--grey1').trim();
    const grey1 = window.PekoBrightGuides?.getTimelineGuideColor(baseGrey1) || baseGrey1;
    // -3 dB amplitude ratio: 10^(-3/20)
    const DB3_AMP = Math.pow(10, -3 / 20);

    staticCanvasCtx.save();
    staticCanvasCtx.lineWidth = 1;

    staticCanvasCtx.strokeStyle = grey1;
    staticCanvasCtx.setLineDash([]);

    for (let channel = 0; channel < channels; channel++) {
        const top = channel * channelHeight;
        const amp = channelHeight / 2;
        const centerY = Math.round(top + amp) + 0.5;

        // Channel separator (solid between channels)
        if (channel > 0) {
            staticCanvasCtx.beginPath();
            staticCanvasCtx.moveTo(0, Math.round(top) + 0.5);
            staticCanvasCtx.lineTo(staticCanvas.width, Math.round(top) + 0.5);
            staticCanvasCtx.stroke();
        }

        // Center line (0 dB / silence)
        staticCanvasCtx.beginPath();
        staticCanvasCtx.moveTo(0, centerY);
        staticCanvasCtx.lineTo(staticCanvas.width, centerY);
        staticCanvasCtx.stroke();

        // -3 dB lines (above and below center)
        const db3offset = amp * DB3_AMP;
        const db3TopY = Math.round(centerY - db3offset) + 0.5;
        const db3BotY = Math.round(centerY + db3offset) + 0.5;

        staticCanvasCtx.beginPath();
        staticCanvasCtx.moveTo(0, db3TopY);
        staticCanvasCtx.lineTo(staticCanvas.width, db3TopY);
        staticCanvasCtx.stroke();

        staticCanvasCtx.beginPath();
        staticCanvasCtx.moveTo(0, db3BotY);
        staticCanvasCtx.lineTo(staticCanvas.width, db3BotY);
        staticCanvasCtx.stroke();

    }

    staticCanvasCtx.restore();
}

function drawPanLine() {
    if (!showPanLine) return;

    const width = staticCanvas.width;
    const height = staticCanvas.height;
    const centerY = height / 2;
    const amplitude = (height - 1) / 2;

    staticCanvasCtx.save();
    staticCanvasCtx.strokeStyle = isVideoPlayer ? colorSecondary : colorWhite;
    staticCanvasCtx.lineWidth = 1;
    staticCanvasCtx.beginPath();

    if (!loadedAudioBuffer || loadedAudioBuffer.numberOfChannels < 2) {
        staticCanvasCtx.moveTo(0, centerY);
        staticCanvasCtx.lineTo(width, centerY);
        staticCanvasCtx.stroke();
        staticCanvasCtx.restore();
        return;
    }

    const left = loadedAudioBuffer.getChannelData(0);
    const right = loadedAudioBuffer.getChannelData(1);
    const columns = Math.max(1, width);
    const step = Math.max(1, Math.floor(Math.min(left.length, right.length) / columns));

    const smoothingColumns = 12;
    const alpha = 2 / (smoothingColumns + 1);
    let smoothedBalance = 0;
    let hasSmoothedValue = false;

    for (let x = 0; x < columns; x++) {
        const start = x * step;
        const end = Math.min(start + step, left.length, right.length);

        if (start >= end) break;

        let l2 = 0;
        let r2 = 0;
        let n = 0;

        for (let i = start; i < end; i++) {
            const l = left[i];
            const r = right[i];
            l2 += l * l;
            r2 += r * r;
            n++;
        }

        const lRms = n > 0 ? Math.sqrt(l2 / n) : 0;
        const rRms = n > 0 ? Math.sqrt(r2 / n) : 0;
        const denom = lRms + rRms;
        const balance = denom > 1e-8 ? (rRms - lRms) / denom : 0;

        if (!hasSmoothedValue) {
            smoothedBalance = balance;
            hasSmoothedValue = true;
        } else {
            smoothedBalance += alpha * (balance - smoothedBalance);
        }

        const y = centerY + (smoothedBalance * amplitude);

        if (x === 0) {
            staticCanvasCtx.moveTo(x, y);
        } else {
            staticCanvasCtx.lineTo(x, y);
        }
    }

    staticCanvasCtx.stroke();
    staticCanvasCtx.restore();
}

function drawWaveformToContext(targetCtx, targetCanvas, buffer) {
    const numChannels = buffer.numberOfChannels;
    const channelHeight = targetCanvas.height / numChannels;
    const lowBandAlpha = getWaveformLowBandAlpha(buffer.sampleRate);

    const lowFreqRgb = parseCssColorToRgb(colorSecondary, { r: 255, g: 0, b: 255 });
    const highFreqRgb = parseCssColorToRgb(colorPrimary, { r: 0, g: 128, b: 255 });
    targetCtx.lineWidth = 1.5;
    const columns = targetCanvas.width;
    const peaksByChannel = [];

    for (let channel = 0; channel < numChannels; channel++) {
        const channelData = buffer.getChannelData(channel);
        const amp = channelHeight / 2;
        const peaks = new Float32Array(columns);
        peaksByChannel.push(peaks);
        let lowBandState = 0;

        if (!showWaveformMultiColor) {
            targetCtx.strokeStyle = colorPrimary;
            targetCtx.beginPath();
            for (let i = 0; i < columns; i++) {
                const start = Math.floor(i * channelData.length / columns);
                const end = Math.max(start + 1, Math.floor((i + 1) * channelData.length / columns));
                let min = 1;
                let max = -1;

                for (let sampleIndex = start; sampleIndex < end; sampleIndex++) {
                    const sample = channelData[sampleIndex];
                    if (sample < min) min = sample;
                    if (sample > max) max = sample;
                }

                peaks[i] = Math.max(Math.abs(min), Math.abs(max));
                const y1 = channel * channelHeight + (1 + min) * amp;
                const y2 = channel * channelHeight + (1 + max) * amp;
                targetCtx.moveTo(i, y1);
                targetCtx.lineTo(i, y2);
            }
            targetCtx.stroke();
            continue;
        }

        for (let i = 0; i < columns; i++) {
            const start = Math.floor(i * channelData.length / columns);
            const end = Math.max(start + 1, Math.floor((i + 1) * channelData.length / columns));
            const { min, max, low, lowEnergy, highEnergy } =
                measureWaveformSpan(channelData, start, end, lowBandAlpha, lowBandState);
            lowBandState = low;
            const ratio = getWaveformBandMixRatio(lowEnergy, highEnergy);
            targetCtx.strokeStyle = rgbToCss(getWaveformBandColor(lowFreqRgb, highFreqRgb, ratio));

            peaks[i] = Math.max(Math.abs(min), Math.abs(max));
            const y1 = channel * channelHeight + (1 + min) * amp;
            const y2 = channel * channelHeight + (1 + max) * amp;
            targetCtx.beginPath();
            targetCtx.moveTo(i, y1);
            targetCtx.lineTo(i, y2);
            targetCtx.stroke();
        }
    }
    return peaksByChannel;
}

function rebuildWaveformCache() {
    if (!waveformCacheCanvas) {
        waveformCacheCanvas = document.createElement('canvas');
        waveformCacheCtx = waveformCacheCanvas.getContext('2d');
    }

    if (waveformCacheCanvas.width !== staticCanvas.width || waveformCacheCanvas.height !== staticCanvas.height) {
        waveformCacheCanvas.width = staticCanvas.width;
        waveformCacheCanvas.height = staticCanvas.height;
    }

    waveformCacheCtx.clearRect(0, 0, waveformCacheCanvas.width, waveformCacheCanvas.height);
    waveformPeakCache = drawWaveformToContext(waveformCacheCtx, waveformCacheCanvas, loadedAudioBuffer);
    waveformCacheDirty = false;
}

function getSelectionPixelBoundsForWidth(canvasWidth) {
    if (!hasActiveSelection() || !loadedAudioBuffer || loadedAudioBuffer.duration <= 0) {
        return null;
    }

    const safeWidth = Math.max(1, canvasWidth);
    const startTime = Math.max(0, Math.min(loadedAudioBuffer.duration, Math.min(selectionStartTime, selectionEndTime)));
    const endTime = Math.max(0, Math.min(loadedAudioBuffer.duration, Math.max(selectionStartTime, selectionEndTime)));
    const x1 = Math.round((startTime / loadedAudioBuffer.duration) * safeWidth);
    const x2 = Math.round((endTime / loadedAudioBuffer.duration) * safeWidth);
    return {
        x1,
        x2,
        width: Math.max(1, x2 - x1)
    };
}

function getSelectionPixelBounds() {
    return getSelectionPixelBoundsForWidth(staticCanvas.width);
}

function drawSelectionFill() {
    const bounds = getSelectionPixelBounds();
    if (!bounds) return;

    staticCanvasCtx.save();
    staticCanvasCtx.fillStyle = colorGrey2;
    staticCanvasCtx.fillRect(bounds.x1, 0, bounds.width, staticCanvas.height);
    staticCanvasCtx.restore();
}

function drawSelectionEdges() {
    // Selection is rendered only as a background fill.
}

function redrawTimelineCanvas() {
    staticCanvasCtx.clearRect(0, 0, staticCanvas.width, staticCanvas.height);
    drawReferenceLines();
    drawSelectionFill();
    const timeTicks = drawTimelineRuler();
    const beatTicks = drawBpmRuler();
    if (showGuides && showRulers) {
        staticCanvasCtx.save();
        staticCanvasCtx.lineWidth = 1;
        staticCanvasCtx.strokeStyle = window.PekoBrightGuides.getTimelineGuideColor(colorGrey1);
        staticCanvasCtx.beginPath();
        for (const [x1, y1, x2, y2] of timelineUtils.getTickExtensionLines({
            width: staticCanvas.width, height: staticCanvas.height, horizontal: [...timeTicks, ...beatTicks]
        })) {
            staticCanvasCtx.moveTo(x1, y1);
            staticCanvasCtx.lineTo(x2, y2);
        }
        staticCanvasCtx.stroke();
        staticCanvasCtx.restore();
    }

    if (loadedAudioBuffer) {
        if (waveformCacheDirty) {
            rebuildWaveformCache();
        }

        if (waveformCacheCanvas) {
            staticCanvasCtx.drawImage(waveformCacheCanvas, 0, 0);
        }
    } else {
        waveformPeakCache = null;
    }

    drawPanLine();
    drawDbRuler();
    updateTimelineCrosshair();
    window.refreshMarkerModule?.();
}

function drawDbRuler() {
    if (!showRulers) return;

    const width = 48;
    const height = staticCanvas.height;
    const channels = loadedAudioBuffer ? loadedAudioBuffer.numberOfChannels : 1;
    const channelHeight = height / channels;
    const ticks = [];
    const color = window.PekoBrightGuides.getTimelineGuideColor(colorGrey1);
    const bright = window.PekoBrightGuides.getTimelineBright();
    for (let channel = 0; channel < channels; channel++) {
        const top = channel * channelHeight;
        const amp = channelHeight / 2;
        const centerY = Math.round(top + amp) + 0.5;
        const offset = amp * Math.pow(10, -3 / 20);
        if (channel > 0) ticks.push({ position: Math.round(top), label: '' });
        ticks.push(
            { position: Math.round(centerY - offset), label: '-3' },
            { position: Math.floor(centerY), label: '0' },
            { position: Math.round(centerY + offset), label: '-3' }
        );
    }
    timelineUtils.syncViewBox(dbRuler, width, height);
    timelineUtils.drawVerticalRuler(dbRuler, { width, height, ticks, color, bright, sideBorders: true, bottomBorder: false });
    timelineUtils.syncViewBox(rulerCorner, width, 24);
    timelineUtils.drawRulerCorner(rulerCorner, { width, height: 24, color, bright, title: 'dB', sideBorders: true });
    timelineUtils.syncViewBox(rulerBottomCorner, width, 24);
    timelineUtils.drawRulerCorner(rulerBottomCorner, { width, height: 24, color, bright, sideBorders: true, axisPosition: 'top' });
}

function formatRulerTime(seconds, stepSeconds) {
    const total = Math.max(0, seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    if (stepSeconds < 1) {
        return `${Math.floor(total)}.${Math.floor((total % 1) * 1000).toString().padStart(3, '0')}`;
    }

    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${Math.floor(secs).toString().padStart(2, '0')}`;
    }

    return `${minutes}:${Math.floor(secs).toString().padStart(2, '0')}`;
}

function getRulerMajorStep(durationSeconds, widthPx) {
    const targetMajorPixels = 112;
    const secondsPerPixel = durationSeconds / Math.max(1, widthPx);
    const targetSeconds = targetMajorPixels * secondsPerPixel;
    const steps = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
    for (const step of steps) {
        if (step >= targetSeconds) return step;
    }
    return steps[steps.length - 1];
}

function drawTimelineRuler() {
    if (!showRulers || !timelineRuler) return [];

    const { width, height } = timelineRuler.viewBox.baseVal;
    const duration = loadedAudioBuffer?.duration ?? PLAYER_TIMELINE_EMPTY_DURATION;
    const ticks = [];
    if (Number.isFinite(duration) && duration > 0) {
        const majorStep = getRulerMajorStep(duration, width);
        const majorPixels = (majorStep / duration) * width;
        const labelEveryMajors = Math.max(1, Math.ceil(96 / Math.max(1, majorPixels)));
        for (let i = labelEveryMajors; i * majorStep < duration; i += labelEveryMajors) {
            const time = i * majorStep;
            ticks.push({ position: time / duration * width, label: formatRulerTime(time, majorStep) });
        }
    }
    timelineUtils.drawHorizontalRuler(timelineRuler, {
        width, height, ticks,
        color: window.PekoBrightGuides.getTimelineGuideColor(colorGrey1),
        bright: window.PekoBrightGuides.getTimelineBright(),
        sideBorders: true,
        leftBorder: false
    });
    drawTimelineMarkers(duration, width, height);
    return ticks;
}

function drawTimelineMarkers(duration, width, height) {
    if (typeof window !== 'undefined' && window.markerRulerVisible === false) return;
    if (!Number.isFinite(duration) || duration <= 0) return;

    timelineMarkers.forEach((marker) => {
        if (!Number.isFinite(marker.time) || marker.time < 0 || marker.time > duration) return;
        const x = marker.time / duration * width;
        const markerElement = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const description = `${marker.name || 'Marker'}: ${formatDurationForPanel(marker.time)}`;
        markerElement.setAttribute('class', 'timeline-marker');
        markerElement.setAttribute('role', 'button');
        markerElement.setAttribute('tabindex', '0');
        markerElement.setAttribute('aria-label', description);
        const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
        title.textContent = description;
        const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        shape.setAttribute('d', `M ${x - 6} ${height - 13} H ${x + 6} L ${x} ${height - 1} Z`);
        markerElement.append(title, shape);
        markerElement.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) return;
            event.stopPropagation();
            seekToTimelineRatio(marker.time / duration);
        });
        markerElement.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            seekToTimelineRatio(marker.time / duration);
        });
        timelineRuler.appendChild(markerElement);
    });
}

function drawBpmRuler() {
    if (!showRulers || !bpmRuler) return [];

    const { width, height } = bpmRuler.viewBox.baseVal;
    const duration = loadedAudioBuffer?.duration ?? PLAYER_TIMELINE_EMPTY_DURATION;
    const ticks = [];
    if (Number.isFinite(duration) && duration > 0) {
        const beatsPerBar = 4;
        const barSeconds = 60 / Math.max(1, bpmValue) * beatsPerBar;
        const pixelsPerBar = barSeconds / duration * width;
        const labelEveryBars = Math.max(1, Math.ceil(56 / Math.max(1, pixelsPerBar)));
        for (let bar = labelEveryBars; bar * barSeconds < duration; bar += labelEveryBars) {
            ticks.push({ position: bar * barSeconds / duration * width, label: String(bar * beatsPerBar + 1) });
        }
    }
    timelineUtils.drawHorizontalRuler(bpmRuler, {
        width, height, ticks,
        color: window.PekoBrightGuides.getTimelineGuideColor(colorGrey1),
        bright: window.PekoBrightGuides.getTimelineBright(),
        sideBorders: true,
        leftBorder: false,
        axisPosition: 'top'
    });
    const selectionBounds = getSelectionPixelBoundsForWidth(width);
    if (selectionBounds) {
        const selection = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
        selection.setAttribute('x', selectionBounds.x1);
        selection.setAttribute('y', 0);
        selection.setAttribute('width', selectionBounds.width);
        selection.setAttribute('height', height);
        selection.setAttribute('fill', colorGrey2);
        bpmRuler.prepend(selection);
    }
    return ticks;
}

// Playhead

function drawPlayhead() {
    if (!loadedAudioBuffer) return;

    playheadCtx.clearRect(0, 0, playheadCanvas.width, playheadCanvas.height);

    const position = (audioPlayer.currentTime / loadedAudioBuffer.duration) * playheadCanvas.width;

    playheadCtx.beginPath();
    playheadCtx.strokeStyle = colorWhite;
    playheadCtx.lineWidth = 1;
    playheadCtx.moveTo(position, 0);
    playheadCtx.lineTo(position, playheadCanvas.height);
    playheadCtx.stroke();
}

audioPlayer.addEventListener('timeupdate', drawPlayhead);

audioPlayer.addEventListener('ended', () => {
    playButton.classList.remove('button-on');
    syncVisualFreeze();
});

// Audio input details

function updateAudioInfo() {
    if (selectedDeviceId === SYSTEM_AUDIO_INPUT) {
        const track = systemAudioStream?.getAudioTracks()[0];
        const settings = track?.getSettings();
        panelState.input.sampleRate = track ? `${settings.sampleRate || mainAudioContext.sampleRate} Hz` : '-';
        panelState.input.channels = track ? settings.channelCount || 2 : '-';
        panelState.input.latency = track ? `${mainAudioContext.baseLatency.toFixed(4)} s` : '-';
        panelState.input.device = track ? 'System Audio' : 'System Audio (not capturing)';
        renderPanel();
        return;
    }
    const deviceId = selectedDeviceId;
    requestMicrophoneInput()
        .then(stream => {
            if (selectedDeviceId !== deviceId) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            const audioContext = new AudioContext();
            const source = audioContext.createMediaStreamSource(stream);
            const deviceLabel = audioInput.selectedOptions[0]?.text || 'Unknown Device';
            panelState.input.sampleRate = `${audioContext.sampleRate} Hz`;
            panelState.input.channels = getInputChannelCount(source);
            panelState.input.latency = `${audioContext.baseLatency.toFixed(4)} s`;
            panelState.input.device = deviceLabel;
            renderPanel();
            stream.getTracks().forEach(track => track.stop());
            audioContext.close();
        })
        .catch(error => {
            if (selectedDeviceId !== deviceId) return;
            panelState.input.sampleRate = '-';
            panelState.input.channels = '-';
            panelState.input.latency = '-';
            panelState.input.device = 'Permission denied';
            renderPanel();
            console.error('Error updating audio info:', error);
        });
}

// Playlist Module
const playlistItems = document.getElementById('playlist-items');
const playlistTotalTracks = document.getElementById('playlist-total-tracks');
const playlistTotalDuration = document.getElementById('playlist-total-duration');
const playlistTotalBytes = document.getElementById('playlist-total-bytes');
const playlistRandomizeButton = document.getElementById('playlist-randomize-button');
const playlistClearButton = document.getElementById('playlist-clear-button');
const playlistCleanButton = document.getElementById('playlist-clean-button');
const playlistAutoCleanButton = document.getElementById('playlist-auto-clean-button');
const playlistSaveButton = document.getElementById('playlist-save-button');
const playlistLoadButton = document.getElementById('playlist-load-button');
const playlistPresetsButton = document.getElementById('playlist-presets-button');
const playlistCustomButton = document.getElementById('playlist-custom-button');

let playlist = [];
let customPlaylist = [];
let presetPlaylist = [];
let playlistView = 'presets';
let currentPlaylistItem = null;
let currentPlaylistIndex = -1;
const coverEntries = new Map();
const trackTagCache = new WeakMap();
let coverRefreshPending = false;

function getFrontCover(file) {
    if (!file || !window.AudioFrontCover) return null;
    if (!coverEntries.has(file)) {
        const entry = { url: null };
        coverEntries.set(file, entry);
        window.AudioFrontCover.extract(file).then(blob => {
            if (!blob || coverEntries.get(file) !== entry) return;
            const url = URL.createObjectURL(blob);
            const image = new Image();
            image.onload = () => {
                if (coverEntries.get(file) !== entry) {
                    URL.revokeObjectURL(url);
                    return;
                }
                entry.url = url;
                if (!coverRefreshPending) {
                    coverRefreshPending = true;
                    requestAnimationFrame(() => {
                        coverRefreshPending = false;
                        renderPlaylist();
                    });
                }
            };
            image.onerror = () => URL.revokeObjectURL(url);
            image.src = url;
        });
    }
    return coverEntries.get(file).url;
}

function pruneFrontCovers() {
    if (isVideoPlayer) return;
    const files = new Set(getCustomPlaylist().map(item => item.file));
    if (currentPlaylistItem?.file) files.add(currentPlaylistItem.file);
    for (const [file, entry] of coverEntries) {
        if (!files.has(file)) {
            if (entry.url) URL.revokeObjectURL(entry.url);
            coverEntries.delete(file);
        }
    }
}

function renderInstrumentCover() {
    const image = document.getElementById('instrument-front-cover');
    const placeholder = document.getElementById('instrument-cover-placeholder');
    if (!image || !placeholder) return;
    const url = getInstrumentView() === 'cover' && !compositeSession && !compositeRequest
        ? getFrontCover(currentPlaylistItem?.file) : null;
    if (url) {
        if (image.getAttribute('src') !== url) image.src = url;
    } else image.removeAttribute('src');
    image.hidden = !url;
    placeholder.hidden = Boolean(url);
}

function renderInstrumentView() {
    if (isVideoPlayer) return;
    const view = getInstrumentView();
    const timerVisible = view === 'time' || view === 'remaining';
    for (const button of document.querySelectorAll('[data-instrument-view]')) {
        const active = button.dataset.instrumentView === view;
        button.classList.toggle('button-on', active);
        button.setAttribute('aria-pressed', String(active));
    }
    toolTimerDisplayElement.hidden = !timerVisible;
    toolTimerDisplayElement.setAttribute('aria-label', view === 'remaining' ? 'Remaining' : 'Time');
    document.getElementById('instrument-meta-display').hidden = view !== 'meta';
    document.getElementById('instrument-cover-display').hidden = view !== 'cover';
    document.getElementById('instrument-bright-button').disabled = !(timerVisible || view === 'meta');
    document.getElementById('instrument-decimals-button').disabled = !timerVisible;
    renderInstrumentTimer();
    renderInstrumentMetadata();
    renderInstrumentCover();
}

function bindInstrumentView() {
    if (isVideoPlayer) return;
    for (const button of document.querySelectorAll('[data-instrument-view]')) {
        button.addEventListener('click', () => {
            localStorage.setItem(STORAGE.instrumentView, button.dataset.instrumentView);
            renderInstrumentView();
        });
    }
    window.addEventListener('storage', event => {
        if (event.key === STORAGE.instrumentView || event.key === STORAGE.instrumentCover || event.key === null) renderInstrumentView();
    });
    renderInstrumentView();
}


const STORAGE_PLAYLIST = isVideoPlayer ? 'video_player.playlist' : 'player.playlist';
const playlistStore = new window.RecordingPlaylistStore(STORAGE_PLAYLIST, normalizePlaylistMetadata, error => {
    console.error('Unable to save playlist:', error);
    alert('Playlist changes could not be saved in this browser. Use Save in Playlist to export your list.');
});
const STORAGE_PLAYLIST_VIEW = isVideoPlayer ? 'video_player.playlist_view' : 'player.playlist_view';
const STORAGE_PLAYLIST_AUTO_CLEAN = isVideoPlayer ? 'video_player.playlist_auto_clean' : 'player.playlist_auto_clean';
const PLAYLIST_WAVEFORM_SAMPLE_COUNT = 96;
const playlistMedia = isVideoPlayer ? window.VideoPlaylistMedia : window.AudioPlaylistMedia;
let playlistMediaWrites = 0;
let playlistMediaError = '';
let workspaceOwner = null;
let workspaceRevision = null;
let workspaceReady = false;
let workspacePendingSeek = null;
let lastWorkspaceSave = 0;

function readPlayerWorkspace() {
    try {
        const state = JSON.parse(localStorage.getItem(STORAGE.workspace) || 'null');
        return state && typeof state.id === 'string' ? state : null;
    } catch {
        return null;
    }
}

function savePlayerWorkspace({ claim = false, newTrack = false, position = workspacePendingSeek ?? (audioPlayer.currentTime || 0) } = {}) {
    if (isVideoPlayer || !workspaceOwner || !currentPlaylistItem?.id ||
        sessionStorage.getItem('pekosoft.reset-storage-lock') === '1') return;
    if (!claim && (!workspaceReady || readPlayerWorkspace()?.owner !== workspaceOwner)) return;
    try {
        localStorage.setItem(STORAGE.workspace, JSON.stringify({
            id: currentPlaylistItem.id,
            owner: workspaceOwner,
            revision: workspaceRevision,
            position,
            selectionStart: newTrack ? null : selectionStartTime,
            selectionEnd: newTrack ? null : selectionEndTime,
            markers: newTrack ? [] : timelineMarkers,
            markersModified: !newTrack && markerChangesPending,
            scroll: !newTrack ? (timelineScroll?.scrollLeft || 0) : 0
        }));
        lastWorkspaceSave = Date.now();
    } catch (error) {
        console.warn('Audio Player session state could not be saved:', error);
    }
}

function beginPlayerWorkspace(item, state = null) {
    if (isVideoPlayer || !item?.id) return;
    workspaceOwner = window.RecordingPlaylistStore.newId();
    workspaceRevision = state?.revision || null;
    workspaceReady = !state;
    workspacePendingSeek = null;
    if (!state) savePlayerWorkspace({ claim: true, newTrack: true, position: 0 });
}

function forgetPlayerWorkspace() {
    if (isVideoPlayer || !workspaceOwner) return;
    if (readPlayerWorkspace()?.owner === workspaceOwner) localStorage.removeItem(STORAGE.workspace);
    workspaceOwner = null;
    workspaceRevision = null;
    workspaceReady = false;
}

function savePlayerWorkingCopy(file, position) {
    if (!playlistMedia || !workspaceOwner || !currentPlaylistItem) return;
    const id = currentPlaylistItem.id;
    const owner = workspaceOwner;
    const revision = window.RecordingPlaylistStore.newId();
    workspaceRevision = revision;
    savePlayerWorkspace({ claim: true, position });
    trackPlaylistMediaWrite(() => playlistMedia.saveWorkspace({ id, revision, file }, () => {
        const state = readPlayerWorkspace();
        return state?.owner === owner && state.revision === revision &&
            sessionStorage.getItem('pekosoft.reset-storage-lock') !== '1';
    }), 'The working audio could not be saved in this browser. Download your edit before leaving.');
}

function restorePlayerWorkspaceView(item, state) {
    if (!state || currentPlaylistItem !== item) return;
    const owner = workspaceOwner;
    const apply = () => {
        if (currentPlaylistItem !== item || owner !== workspaceOwner) return;
        const duration = audioPlayer.duration || loadedAudioBuffer?.duration || 0;
        const clampTime = value => Math.max(0, Math.min(duration, value));
        selectionStartTime = Number.isFinite(state.selectionStart) ? clampTime(state.selectionStart) : null;
        selectionEndTime = Number.isFinite(state.selectionEnd) ? clampTime(state.selectionEnd) : null;
        if (Array.isArray(state.markers)) timelineMarkers = state.markers;
        markerChangesPending = Boolean(state.markersModified);
        audioPlayer.currentTime = Number.isFinite(state.position) ? clampTime(state.position) : 0;
        progressSlider.value = String(audioPlayer.currentTime);
        updateLoopPlaybackMode();
        updateSelectionDisplay();
        redrawTimelineCanvas();
        drawPlayhead();
        if (timelineScroll && Number.isFinite(state.scroll)) timelineScroll.scrollLeft = Math.max(0, state.scroll);
        updateTimeFieldBars();
        updateActionButtonStates();
        workspaceReady = true;
        savePlayerWorkspace({ claim: true });
    };
    if (audioPlayer.readyState > 0) apply();
    else audioPlayer.addEventListener('loadedmetadata', apply, { once: true });
}

async function restorePlayerWorkspace() {
    const state = readPlayerWorkspace();
    if (isVideoPlayer || !state || currentPlaylistItem) return;
    const item = [...getCustomPlaylist(), ...presetPlaylist].find(entry => entry.id === state.id);
    if (!item) return;
    try {
        const [media, draft] = await Promise.all([
            item.preset || item.file ? null : playlistMedia?.get(item.id),
            state.revision ? playlistMedia?.getWorkspace() : null
        ]);
        if (currentPlaylistItem || readPlayerWorkspace()?.owner !== state.owner) return;
        if (state.revision && (draft?.id !== item.id || draft.revision !== state.revision || !(draft.file instanceof Blob))) {
            throw new Error('Working audio is missing.');
        }
        if (media?.file instanceof Blob) {
            Object.assign(item, media);
            queuePlaylistPreviewUpgrade(item);
        }
        if (!item.preset && !item.file && !draft) throw new Error('Playlist audio is missing.');
        const file = draft ? new File([draft.file], item.name, { type: draft.file.type }) : null;
        playPlaylistItem(playlist.indexOf(item), { autoplay: false, resume: { item, state, file } });
    } catch (error) {
        console.warn('Audio Player could not restore the last session:', error);
        playlistMediaError = 'The last Audio Player session could not be restored. Open a track to continue.';
        updatePlaylistMediaStatus();
    }
}

async function playGeneratedTone(item, { autoplay = true, resumeState = null } = {}) {
    try {
        audioPlayer.pause();
        clearMetaInfo();
        clearStaticWaveform();
        const buffer = window.PekoTestTones.generateBuffer(mainAudioContext, item.preset);
        Object.assign(item, createPlaylistWaveformPreview(buffer));
        drawStaticWaveform(buffer, item.markers || []);
        audioPlayer.currentTime = 0;
        await refreshAudioSourceFromBuffer({ saveWorkingCopy: false });
        if (currentPlaylistItem !== item) return;
        displayFileInfo(item, buffer);
        panelState.meta.fileSize = '-';
        renderPanel();
        if (resumeState) restorePlayerWorkspaceView(item, resumeState);
        if (!autoplay) return;
        if (mainAudioContext.state === 'suspended') await mainAudioContext.resume();
        if (currentPlaylistItem !== item) return;
        await audioPlayer.play();
        playButton.classList.add('button-on');
    } catch (error) {
        playButton.classList.remove('button-on');
        console.error('Error playing generated test tone:', error);
    }
    syncVisualFreeze();
    updateActionButtonStates();
    renderPlaylist();
}

function getCustomPlaylist() {
    return playlistView === 'custom' ? playlist : customPlaylist;
}

function setPlaylistView(view, persist = true) {
    if (playlistView !== view) randomVisited.clear();
    if (playlistView === 'custom') customPlaylist = playlist;
    else presetPlaylist = playlist;
    playlistView = view;
    playlist = view === 'custom' ? customPlaylist : presetPlaylist;
    if (view === 'custom') restorePlaylistFiles(playlist);
    currentPlaylistIndex = playlist.indexOf(currentPlaylistItem);
    playlistPresetsButton.classList.toggle('button-on', view === 'presets');
    playlistPresetsButton.setAttribute('aria-pressed', String(view === 'presets'));
    playlistCustomButton.classList.toggle('button-on', view === 'custom');
    playlistCustomButton.setAttribute('aria-pressed', String(view === 'custom'));
    if (persist) localStorage.setItem(STORAGE_PLAYLIST_VIEW, view);
    renderPlaylist();
    updateActionButtonStates();
}

function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '--:--:---';
    const totalMs = Math.floor(seconds * 1000);
    const minutes = Math.floor(totalMs / 60000);
    const sec = Math.floor((totalMs % 60000) / 1000);
    const ms = totalMs % 1000;
    return `${String(minutes).padStart(2, '0')}:${String(sec).padStart(2, '0')}:${String(ms).padStart(3, '0')}`;
}

function formatAddedTimestamp(timestamp) {
    if (!Number.isFinite(timestamp) || timestamp <= 0) return '-';
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '-';

    const d = String(date.getDate()).padStart(2, '0');
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const y = date.getFullYear();
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${d}-${m}-${y} ${h}:${min}:${seconds}`;
}

function createPlaylistWaveformPreview(audioBuffer, sampleCount = PLAYLIST_WAVEFORM_SAMPLE_COUNT) {
    if (!audioBuffer || !Number.isFinite(audioBuffer.length) || audioBuffer.length <= 0) {
        return { waveformPeaks: null, waveformBandMix: null };
    }

    const count = Math.max(8, Math.floor(sampleCount));
    const channels = Array.from({ length: audioBuffer.numberOfChannels }, (_, i) => audioBuffer.getChannelData(i));
    const lowStates = new Array(channels.length).fill(0);
    const alpha = getWaveformLowBandAlpha(audioBuffer.sampleRate);
    const waveformPeaks = [];
    const waveformBandMix = [];
    for (let i = 0; i < count; i++) {
        const start = Math.floor(i * audioBuffer.length / count);
        const end = Math.max(start + 1, Math.floor((i + 1) * audioBuffer.length / count));
        let peak = 0;
        let lowTotal = 0;
        let highTotal = 0;
        channels.forEach((samples, channel) => {
            const band = measureWaveformSpan(samples, start, end, alpha, lowStates[channel]);
            lowStates[channel] = band.low;
            peak = Math.max(peak, Math.abs(band.min), Math.abs(band.max));
            lowTotal += band.lowEnergy;
            highTotal += band.highEnergy;
        });
        waveformPeaks.push(Math.min(1, peak));
        waveformBandMix.push(Math.round(getWaveformBandMixRatio(lowTotal, highTotal) * 1000) / 1000);
    }
    return { waveformPeaks, waveformBandMix };
}

function decodePlaylistWaveform(source) {
    return new OfflineAudioContext(2, 1, 44100).decodeAudioData(source);
}

function updatePlaylistTags(item) {
    if (!playlistDetails || !item?.file || item.trackDetails?.tagsRead || item.tagsPending || item.preset) return;
    item.tagsPending = true;
    const file = item.file;
    if (!trackTagCache.has(file)) trackTagCache.set(file, window.AudioFrontCover.readDetails(file));
    trackTagCache.get(file).then(tags => {
        if (item.file !== file) return;
        item.trackDetails = { ...item.trackDetails, ...tags, tagsRead: true };
        savePlaylistMetadata(item, ['trackDetails']);
        if (playlist.includes(item)) renderPlaylist();
    }).catch(error => console.warn('Could not read playlist tags:', error))
        .finally(() => { item.tagsPending = false; });
}

let playlistLoudnessQueue = Promise.resolve();
function updatePlaylistLoudness(item, decoded) {
    if (!playlistDetails || item.preset || !decoded || item.trackDetails?.lufsRead || item.lufsPending) return;
    item.lufsPending = true;
    playlistLoudnessQueue = playlistLoudnessQueue.then(async () => {
        if (!getCustomPlaylist().includes(item) || item.trackDetails?.lufsRead) return;
        const lufs = await window.PekoLoudnessMeter.measureIntegrated(decoded);
        item.trackDetails = { ...item.trackDetails, lufs, lufsRead: true };
        savePlaylistMetadata(item, ['trackDetails']);
        if (playlist.includes(item)) renderPlaylist();
    }).catch(error => console.warn('Could not measure playlist loudness:', error))
        .finally(() => { item.lufsPending = false; });
    return playlistLoudnessQueue;
}

let playlistPreviewUpgrade = Promise.resolve();
function queuePlaylistPreviewUpgrade(item) {
    updatePlaylistTags(item);
    const needsLoudness = () => Boolean(playlistDetails && !item.trackDetails?.lufsRead && !item.lufsPending && !item.preset);
    if ((item.waveformBandMix && !needsLoudness()) || item.waveformPreviewPending || item.waveformBandUpgradeQueued) return;
    item.waveformBandUpgradeQueued = true;
    playlistPreviewUpgrade = playlistPreviewUpgrade.then(async () => {
        if (!getCustomPlaylist().includes(item) || !item.file || (item.waveformBandMix && !needsLoudness())) return;
        const buffer = await decodePlaylistWaveform(await item.file.arrayBuffer());
        if (!getCustomPlaylist().includes(item)) return;
        if (!item.waveformBandMix) {
            Object.assign(item, createPlaylistWaveformPreview(buffer));
            redrawPlaylistWaveforms();
            savePlaylistMetadata(item, ['waveformPeaks', 'waveformBandMix']);
        }
        await updatePlaylistLoudness(item, buffer);
    }).catch(error => console.warn('Could not recolor a saved playlist preview:', error))
        .finally(() => { item.waveformBandUpgradeQueued = false; });
}

function drawPlaylistWaveform(canvasElement, peaks, bandMix, isDead = false) {
    if (!canvasElement) return;

    const ctx = canvasElement.getContext('2d');
    if (!ctx) return;

    const width = canvasElement.width;
    const height = canvasElement.height;
    ctx.clearRect(0, 0, width, height);

    if (!Array.isArray(peaks) || peaks.length === 0) return;

    const centerY = Math.floor(height / 2);
    ctx.lineWidth = 1;
    const lowFreqRgb = parseCssColorToRgb(colorSecondary, { r: 255, g: 0, b: 255 });
    const highFreqRgb = parseCssColorToRgb(colorPrimary, { r: 0, g: 128, b: 255 });
    const stepX = width / peaks.length;
    for (let i = 0; i < peaks.length; i++) {
        const amp = Math.max(0, Math.min(1, Number(peaks[i]) || 0));
        const ySpan = Math.max(1, Math.round(amp * (height * 0.5)));
        const x = Math.round((i + 0.5) * stepX);
        const mix = bandMix?.[i];
        ctx.strokeStyle = isDead ? colorGrey2
            : showWaveformMultiColor && Number.isFinite(mix)
                ? rgbToCss(getWaveformBandColor(lowFreqRgb, highFreqRgb, mix))
                : colorPrimary;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, centerY - ySpan);
        ctx.lineTo(x + 0.5, centerY + ySpan);
        ctx.stroke();
    }
}

function redrawPlaylistWaveforms() {
    playlist.forEach((item, index) => {
        const canvasElement = playlistItems?.querySelector(`tr[data-index="${index}"] .playlist-waveform-canvas`);
        if (canvasElement) drawPlaylistWaveform(canvasElement, item.waveformPeaks, item.waveformBandMix, isDeadPlaylistItem(item));
    });
}

let playlistWaveformQueue = Promise.resolve();
function updatePlaylistItemWaveform(item) {
    if (!item?.file || item.waveformPreviewPending || Array.isArray(item.waveformPeaks)) return;

    item.waveformPreviewPending = true;
    item.waveformLoadingProgress = 0;

    const renderWaveformProgress = () => renderPlaylist();

    // Keep batch imports from retaining a decoded buffer per track while
    // calculating loudness; preserve normal progress and playback independently.
    playlistWaveformQueue = playlistWaveformQueue.then(() => new Promise(resolve => {
        if (!getCustomPlaylist().includes(item) || !item.file) {
            item.waveformPreviewPending = false;
            item.waveformLoadingProgress = null;
            resolve();
            return;
        }
        const reader = new FileReader();
        reader.onprogress = (event) => {
            if (!event.lengthComputable || event.total <= 0) return;
            item.waveformLoadingProgress = Math.min(50, (event.loaded / event.total) * 50);
            renderWaveformProgress();
        };

        reader.onload = async (event) => {
            try {
                const sourceBuffer = event?.target?.result;
                if (!(sourceBuffer instanceof ArrayBuffer)) return;

                const decodeBuffer = sourceBuffer.slice(0);
                item.waveformLoadingProgress = 75;
                renderWaveformProgress();
                const decoded = await decodePlaylistWaveform(decodeBuffer);
                item.waveformLoadingProgress = 90;
                renderWaveformProgress();
                Object.assign(item, createPlaylistWaveformPreview(decoded));
                const fields = ['waveformPeaks', 'waveformBandMix', ...readTrackTempo(item, sourceBuffer, decoded)];
                if (!Number.isFinite(item.duration) || item.duration <= 0) {
                    item.duration = decoded.duration;
                    fields.push('duration');
                }
                if (!Number.isFinite(item.channels) || item.channels <= 0) {
                    item.channels = decoded.numberOfChannels;
                    fields.push('channels');
                }
                renderPlaylist();
                savePlaylistMetadata(item, fields);
                await updatePlaylistLoudness(item, decoded);
            } catch (error) {
                item.waveformLoadingProgress = null;
                renderWaveformProgress();
                console.error('Error decoding playlist waveform preview:', error);
            } finally {
                item.waveformPreviewPending = false;
                item.waveformLoadingProgress = null;
                resolve();
            }
        };

        reader.onerror = (error) => {
            item.waveformPreviewPending = false;
            item.waveformLoadingProgress = null;
            renderWaveformProgress();
            console.error('Error reading playlist file for waveform preview:', error);
            resolve();
        };
        reader.onabort = reader.onerror;
        reader.readAsArrayBuffer(item.file);
    })).catch(error => {
        item.waveformPreviewPending = false;
        item.waveformLoadingProgress = null;
        console.warn('Playlist preview failed:', error);
    });
}

function updatePlaylistItemDuration(item) {
    if (!item?.file || item.duration !== null) return;

    const tempAudio = document.createElement('audio');
    tempAudio.preload = 'metadata';
    const tempUrl = URL.createObjectURL(item.file);
    tempAudio.src = tempUrl;

    const finalize = () => {
        URL.revokeObjectURL(tempUrl);
    };

    tempAudio.addEventListener('loadedmetadata', () => {
        if (Number.isFinite(tempAudio.duration) && tempAudio.duration > 0) {
            item.duration = tempAudio.duration;
            renderPlaylist();
            savePlaylistMetadata(item, ['duration']);
        }
        finalize();
    }, { once: true });

    tempAudio.addEventListener('error', finalize, { once: true });
}

function updatePlaylistSummary() {
    const trackCount = playlist.length;
    const totalDurationSeconds = playlist.reduce((sum, item) => {
        if (!Number.isFinite(item?.duration) || item.duration < 0) return sum;
        return sum + item.duration;
    }, 0);
    const totalBytesValue = playlist.reduce((sum, item) => {
        if (!Number.isFinite(item?.size) || item.size < 0) return sum;
        return sum + item.size;
    }, 0);

    if (playlistTotalTracks) {
        playlistTotalTracks.textContent = String(trackCount);
    }
    if (playlistTotalDuration) {
        playlistTotalDuration.textContent = formatDuration(totalDurationSeconds);
    }
    if (playlistTotalBytes) {
        playlistTotalBytes.textContent = Math.round(totalBytesValue).toLocaleString('en-US');
    }
}

function isDeadPlaylistItem(item) {
    return !item?.file && !item?.preset && !item?.mediaLoading;
}

function getDeadPlaylistCount() {
    return playlist.reduce((count, item) => count + (isDeadPlaylistItem(item) ? 1 : 0), 0);
}

function isAutoCleanDeadFilesEnabled() {
    return localStorage.getItem(STORAGE_PLAYLIST_AUTO_CLEAN) === 'true';
}

function syncPlaylistDeadFileButtons() {
    const deadCount = getDeadPlaylistCount();
    const presets = playlistView === 'presets';
    [playlistClearButton, playlistCleanButton, playlistAutoCleanButton, playlistSaveButton].forEach(button => {
        if (!button) return;
        button.disabled = presets;
        setButtonGrey(button, presets);
    });

    if (playlistCleanButton) {
        setButtonGrey(playlistCleanButton, deadCount === 0);
    }

    if (playlistAutoCleanButton) {
        playlistAutoCleanButton.classList.toggle('button-on', isAutoCleanDeadFilesEnabled());
    }
}

function cleanDeadPlaylistItems() {
    if (!playlist.length || playlistView !== "custom" || !canChangePlaylist()) return 0;
    const historyBefore = capturePlayerPlaylist();

    const removed = playlist.filter(isDeadPlaylistItem);
    const currentItem = currentPlaylistIndex >= 0 ? playlist[currentPlaylistIndex] : null;

    playlist = playlist.filter((item) => !isDeadPlaylistItem(item));

    if (currentItem && !isDeadPlaylistItem(currentItem)) {
        currentPlaylistIndex = playlist.indexOf(currentItem);
    } else {
        currentPlaylistIndex = -1;
    }

    if (currentPlaylistIndex >= playlist.length) {
        currentPlaylistIndex = -1;
    }

    const removedCount = removed.length;
    if (removedCount > 0) {
        renderPlaylist();
        savePlaylistChanges(removed.map(createPlaylistRemoval));
        recordPlayerPlaylist("Clean Playlist", "delete", historyBefore);
        updateActionButtonStates();
    }

    syncPlaylistDeadFileButtons();
    return removedCount;
}

function setAutoCleanDeadFilesEnabled(enabled) {
    localStorage.setItem(STORAGE_PLAYLIST_AUTO_CLEAN, enabled ? 'true' : 'false');
    syncPlaylistDeadFileButtons();
    if (enabled) {
        cleanDeadPlaylistItems();
    }
}

function addToPlaylist(files, { renderedAudio = null, historyLabel = "Add files" } = {}) {
    if (!files || files.length === 0 || playerHistory?.restoring) return;
    const historyBefore = capturePlayerPlaylist();
    setPlaylistView('custom');
    const added = [];

    for (const file of files) {
        if (isMediaFile(file)) {
            const item = {
                id: window.RecordingPlaylistStore.newId(),
                name: file.name,
                size: file.size,
                type: file.type,
                lastModified: file.lastModified,
                addedAt: Date.now(),
                file,
                downloadable: Boolean(renderedAudio),
                duration: renderedAudio?.duration ?? null,
                channels: renderedAudio?.numberOfChannels ?? null,
                waveformPeaks: null,
                ...(renderedAudio ? createPlaylistWaveformPreview(renderedAudio) : {}),
                waveformPreviewPending: false,
                waveformLoadingProgress: null
            };
            playlist.push(item);
            added.push(item);
            updatePlaylistTags(item);
            if (renderedAudio) updatePlaylistLoudness(item, renderedAudio);
            if (!isVideoPlayer && !renderedAudio) {
                updatePlaylistItemDuration(item);
                updatePlaylistItemWaveform(item);
            }
        }
    }

    renderPlaylist();
    saveAddedPlaylistFiles(added);
    recordPlayerPlaylist(renderedAudio ? "Add edit to Playlist" : historyLabel, renderedAudio ? "plus" : "open", historyBefore);
}

function readTrackTempo(item, source, buffer, wavBpm) {
    if (!playlistTempo || item.preset) return [];
    const fields = [];
    if (item.taggedBpm == null) {
        const tagged = playlistTempo.tag(source, wavBpm === undefined ? window.AudioMarkers.parseAudioMarkers(source).bpm : wavBpm);
        if (tagged !== null) {
            item.taggedBpm = tagged;
            fields.push('taggedBpm');
        }
    }
    if (item.manualBpm == null && item.taggedBpm == null && item.estimatedBpm == null) {
        const estimated = playlistTempo.estimate(buffer);
        if (estimated !== null) {
            item.estimatedBpm = estimated;
            fields.push('estimatedBpm');
        }
    }
    return fields;
}

function renderPlaylist() {
    if ((compositeRequest && !sameCompositeMembers(compositeRequest.items)) ||
        (compositeSession && !sameCompositeMembers(compositeSession.items))) disposeComposite();
    pruneFrontCovers();
    renderInstrumentCover();
    renderInstrumentMetadata();
    playlistItems.innerHTML = '';

    playlist.forEach((item, index) => {
        const row = document.createElement('tr');
        const isDead = isDeadPlaylistItem(item);
        row.className = (compositeSession ? compositeSession.items.includes(item) : index === currentPlaylistIndex) && !isDead ? 'table-row-selected' : '';
        row.classList.toggle('dead', isDead);
        row.dataset.index = index;

        const indexCell = document.createElement('td');
        indexCell.className = 'col-index';
        indexCell.textContent = index + 1;

        const coverCell = !isVideoPlayer ? document.createElement('td') : null;
        if (coverCell) {
            coverCell.className = 'col-cover';
            const url = getFrontCover(item.file);
            if (url) {
                const image = document.createElement('img');
                image.className = 'playlist-front-cover';
                image.src = url;
                image.alt = 'Front cover';
                coverCell.title = 'Embedded front cover';
                coverCell.appendChild(image);
            } else {
                const placeholder = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                placeholder.setAttribute('class', 'playlist-cover-placeholder');
                placeholder.setAttribute('viewBox', '0 0 512 512');
                placeholder.setAttribute('role', 'img');
                placeholder.setAttribute('aria-label', 'No front cover');
                const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
                use.setAttribute('href', '/icons.svg#lp');
                placeholder.appendChild(use);
                coverCell.title = 'No front cover';
                coverCell.appendChild(placeholder);
            }
        }

        const nameCell = document.createElement('td');
        nameCell.className = 'col-name';
        nameCell.textContent = item.name;
        nameCell.title = item.name;

        const waveformCell = document.createElement('td');
        waveformCell.className = 'col-waveform playlist-waveform';
        const loadingRow = document.createElement('div');
        loadingRow.className = 'pair timer-pair playlist-waveform-loading';
        loadingRow.hidden = Array.isArray(item.waveformPeaks) || !Number.isFinite(item.waveformLoadingProgress);

        const loadingLabel = document.createElement('label');
        loadingLabel.textContent = 'Loading:';
        loadingLabel.title = 'Waveform loading progress';

        const loadingInput = document.createElement('input');
        loadingInput.type = 'number';
        loadingInput.className = 'playlist-waveform-loading-value';
        loadingInput.readOnly = true;
        loadingInput.min = '0';
        loadingInput.max = '100';
        loadingInput.step = '1';
        loadingInput.value = Number.isFinite(item.waveformLoadingProgress)
            ? String(Math.round(item.waveformLoadingProgress))
            : '';
        loadingInput.setAttribute('aria-label', 'Waveform loading progress');
        loadingRow.append(loadingLabel, loadingInput);

        const waveformCanvas = document.createElement('canvas');
        waveformCanvas.className = 'playlist-waveform-canvas';
        waveformCanvas.width = 160;
        waveformCanvas.height = 24;
        drawPlaylistWaveform(waveformCanvas, item.waveformPeaks, item.waveformBandMix, isDead);
        waveformCell.append(loadingRow, waveformCanvas);
        if (Number.isFinite(item.waveformLoadingProgress)) {
            requestAnimationFrame(() => {
                if (loadingInput.isConnected) {
                    applyTimeFieldBar(loadingInput, item.waveformLoadingProgress / 100);
                }
            });
        }

        const durationCell = document.createElement('td');
        durationCell.className = 'col-duration';
        durationCell.textContent = item.duration ? formatDuration(item.duration) : '--:--:---';

        const tempoCell = playlistTempo ? document.createElement('td') : null;
        if (tempoCell) {
            const tempo = playlistTempo.display(item);
            tempoCell.className = 'col-bpm';
            tempoCell.textContent = tempo.text;
            tempoCell.title = tempo.title;
        }

        const sizeCell = document.createElement('td');

        const channelsCell = document.createElement('td');
        channelsCell.className = 'col-channels';
        channelsCell.textContent = item.channels !== null ? item.channels : '--';

        sizeCell.className = 'col-size';
        sizeCell.textContent = item.preset ? '-' : formatFileSize(item.size);

        const typeCell = document.createElement('td');
        typeCell.className = 'col-type';
        typeCell.textContent = (item.type || '').split('/')[1]?.toUpperCase() || 'AUDIO';

        const modifiedCell = document.createElement('td');
        modifiedCell.className = 'col-modified';
        modifiedCell.textContent = formatAddedTimestamp(item.lastModified);

        const addedCell = document.createElement('td');
        addedCell.className = 'col-added';
        addedCell.textContent = formatAddedTimestamp(item.addedAt);

        const playCell = document.createElement('td');
        playCell.className = 'col-play';

        const playBtn = document.createElement('button');
        playBtn.className = 'action-btn square icon-only';
        playBtn.type = 'button';
        const isActiveTrack = compositeSession ? compositeSession.items.includes(item) : index === currentPlaylistIndex;
        const isPlayingTrack = isActiveTrack && !audioPlayer.paused && !audioPlayer.ended;
        playBtn.title = item.mediaLoading ? 'Loading file' : isDead ? 'File not loaded' : 'Toggle play';
        playBtn.setAttribute('aria-label', playBtn.title);
        playBtn.disabled = Boolean(item.mediaLoading);
        playBtn.classList.toggle('button-on', isPlayingTrack);
        playBtn.innerHTML = '<svg class="icons" role="img"><use href="/icons.svg#play" /></svg>';
        setButtonGrey(playBtn, isDead || item.mediaLoading);
        playBtn.addEventListener('click', () => togglePlaylistItemPlayback(index));

        const removeBtn = document.createElement('button');
        removeBtn.className = 'action-btn square icon-only';
        removeBtn.type = 'button';
        removeBtn.title = 'Remove track';
        removeBtn.setAttribute('aria-label', 'Remove track');
        removeBtn.innerHTML = '<svg class="icons" role="img"><use href="/icons.svg#delete" /></svg>';
        removeBtn.disabled = Boolean(item.preset || item.mediaLoading);
        setButtonGrey(removeBtn, removeBtn.disabled);
        removeBtn.addEventListener('click', () => removeFromPlaylist(index));

        const removeCell = document.createElement('td');
        removeCell.className = 'col-remove';
        playCell.appendChild(playBtn);
        removeCell.appendChild(removeBtn);

        row.appendChild(indexCell);
        row.appendChild(playCell);
        if (coverCell) row.appendChild(coverCell);
        row.appendChild(nameCell);
        row.appendChild(waveformCell);
        row.appendChild(durationCell);
        if (tempoCell) row.appendChild(tempoCell);
        if (playlistDetails) {
            for (const field of playlistDetails.fields) {
                const cell = document.createElement('td');
                cell.className = 'col-' + (field === 'sampleRate' ? 'sample-rate' : field);
                const detail = playlistDetails.display(item, field);
                cell.textContent = detail.text;
                cell.title = detail.title;
                if (!item.preset && playlistDetails.textFields.includes(field)) {
                    // An editable cell works by click/tap or Enter, including an empty tag.
                    cell.tabIndex = 0;
                    cell.setAttribute('aria-label', playlistDetails.labels[field] + ': ' + (detail.text || 'not set') + '. Press Enter to edit.');
                    cell.title += ' — click or Enter to edit';
                    const edit = () => {
                        const value = window.prompt(playlistDetails.labels[field] + ' (blank restores embedded value)', detail.text);
                        if (value === null) return;
                        item.trackOverrides ||= {};
                        const trimmed = value.trim().slice(0, 4096);
                        if (trimmed) item.trackOverrides[field] = trimmed;
                        else delete item.trackOverrides[field];
                        savePlaylistMetadata(item, ['trackOverrides']);
                        renderPlaylist();
                        playlistItems.querySelector(`tr[data-index="${playlist.indexOf(item)}"] .${cell.className}`)?.focus({ preventScroll: true });
                    };
                    cell.addEventListener('click', edit);
                    cell.addEventListener('keydown', event => {
                        if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); edit(); }
                    });
                }
                row.appendChild(cell);
            }
        }

        row.appendChild(channelsCell);
        row.appendChild(sizeCell);
        row.appendChild(typeCell);
        row.appendChild(modifiedCell);
        row.appendChild(addedCell);
        row.appendChild(removeCell);

        playlistItems.appendChild(row);
    });

    updatePlaylistSummary();
    syncPlaylistDeadFileButtons();

    if (localStorage.getItem(STORAGE.panelSource) === 'playlist') renderPanel();
}

function prepareCameraMonitor() {
    if (mainAudioContext.state === 'suspended') mainAudioContext.resume().catch(() => {});
}

function setCameraMonitor(stream) {
    // The muted preview element paints video; the mic is heard only through
    // Player's volume and Sound controls, and recording uses the raw stream.
    if (cameraMonitor && cameraMonitor.mediaStream === stream) return;
    if (!cameraMonitor && !stream?.getAudioTracks().length) return;
    cameraMonitor?.disconnect();
    cameraMonitorGain?.disconnect();
    cameraMonitor = cameraMonitorGain = null;
    if (stream?.getAudioTracks().length) {
        try {
            prepareCameraMonitor();
            cameraMonitor = mainAudioContext.createMediaStreamSource(stream);
            cameraMonitorGain = mainAudioContext.createGain();
            cameraMonitorGain.gain.value = getTargetVolumeLevel();
            cameraMonitor.connect(cameraMonitorGain);
            cameraMonitor.connect(mainAnalyser);
            cameraMonitorGain.connect(bassFilter);
        } catch (error) {
            cameraMonitor?.disconnect();
            cameraMonitorGain?.disconnect();
            cameraMonitor = cameraMonitorGain = null;
            reportVideoStatus('Microphone monitoring is unavailable. ' + (error.message || ''));
        }
    }
    restoreMeterChannelCount();
    syncVisualFreeze();
    updateActionButtonStates();
}

function reportVideoStatus(message) {
    const status = document.getElementById('video-status');
    if (status) status.textContent = message;
}

function getVideoMedia() {
    if (!videoMediaPromise) {
        videoMediaPromise = import(document.body.dataset.videoMediaUrl || '/js/video_media.mjs').catch((error) => {
            videoMediaPromise = null;
            throw error;
        });
    }
    return videoMediaPromise;
}

function awaitVideoMetadata(video) {
    return new Promise((resolve, reject) => {
        const finish = () => {
            clearTimeout(timeout);
            video.removeEventListener('loadedmetadata', loaded);
            video.removeEventListener('error', failed);
        };
        const loaded = () => { finish(); resolve(); };
        const failed = () => { finish(); reject(new Error('This browser could not play the video format or codec.')); };
        const timeout = setTimeout(failed, 12000);
        video.addEventListener('loadedmetadata', loaded);
        video.addEventListener('error', failed);
    });
}

function videoWaveformBuffer(audioBuffer, duration) {
    const rate = audioBuffer?.sampleRate || 8000;
    const length = Math.max(1, Math.round(rate * duration));
    if (audioBuffer?.length === length) return audioBuffer;
    const buffer = mainAudioContext.createBuffer(audioBuffer?.numberOfChannels || 1, length, rate);
    if (audioBuffer) {
        for (let channel = 0; channel < audioBuffer.numberOfChannels; channel++) {
            buffer.copyToChannel(audioBuffer.getChannelData(channel).subarray(0, length), channel);
        }
    }
    return buffer;
}

async function playVideoItem(item, { autoplay = true } = {}) {
    const generation = ++videoLoadGeneration;
    const isCurrent = () => generation === videoLoadGeneration && item === currentPlaylistItem;
    videoInstrument?.stopPreview();
    loadedAudioBuffer = null;
    videoClipboardSegments = null;
    audioClipboardBuffer = null;
    audioClipboardMarkers = [];
    clearStaticWaveform();
    clearMetaInfo();
    reportVideoStatus('Opening video…');
    if (videoExportFormat) {
        videoExportFormat.replaceChildren(new Option('Checking available formats…', ''));
        videoExportFormat.disabled = true;
    }
    mediaElement.pause();
    const metadata = awaitVideoMetadata(mediaElement);
    const inspected = getVideoMedia().then((engine) => engine.inspectVideo(item.file, mainAudioContext))
        .then((data) => ({ data }), (error) => ({ error }));
    revokeGeneratedAudioUrl();
    generatedAudioObjectUrl = URL.createObjectURL(item.file);
    audioPlayer.src = generatedAudioObjectUrl;
    try {
        if (mainAudioContext.state === 'suspended') mainAudioContext.resume().catch(() => {});
        await metadata;
        if (!isCurrent()) return;
        if (!mediaElement.videoWidth || !mediaElement.videoHeight) throw new Error('The file has no playable video track.');
        const { data, error } = await inspected;
        if (!isCurrent()) return;
        const duration = Number.isFinite(mediaElement.duration) && mediaElement.duration > 0
            ? mediaElement.duration : data?.duration;
        if (!(duration > 0 && Number.isFinite(duration))) throw new Error('The video duration could not be determined.');
        let decoded = data?.audioBuffer || null;
        if (error) {
            try { decoded = await mainAudioContext.decodeAudioData(await item.file.arrayBuffer()); }
            catch (_) { /* Playback may support more codecs than waveform analysis. */ }
        }
        if (!isCurrent()) return;
        const waveform = videoWaveformBuffer(decoded, duration);
        videoSession.replace([{ start: 0, end: waveform.duration }], 0);
        item.duration = waveform.duration;
        item.channels = decoded?.numberOfChannels || (data?.hasAudio ? null : 0);
        if (decoded) Object.assign(item, createPlaylistWaveformPreview(waveform));
        else if (data?.hasAudio === false) Object.assign(item, createPlaylistWaveformPreview(null));
        const fields = ['duration'];
        if (decoded || data?.hasAudio === false) fields.push('channels', 'waveformPeaks', 'waveformBandMix');
        savePlaylistMetadata(item, fields);
        item.videoHasAudio = Boolean(decoded);
        drawStaticWaveform(waveform, item.markers || []);
        displayFileInfo(item.file, waveform);
        if (!decoded) {
            panelState.meta.channels = data?.hasAudio === false ? 'No audio track' : '-';
            panelState.meta.sampleRate = '-';
            if (data?.hasAudio === false) reportVideoStatus('This video has no audio track.');
            else reportVideoStatus(error?.message || 'Video can play, but its audio waveform is unavailable in this browser.');
            renderPanel();
        } else {
            reportVideoStatus('');
        }
        await refreshAudioSourceFromBuffer();
        renderPlaylist();
        if (autoplay) audioPlayer.play().catch(() => {
            if (isCurrent()) playButton.classList.remove('button-on');
        });
        try {
            const engine = await getVideoMedia();
            const options = await engine.getVideoExportFormats(item.file);
            if (!isCurrent() || !videoExportFormat) return;
            const saved = localStorage.getItem('video_player.export_format');
            videoExportFormat.replaceChildren(...options.map(({ label, id }) => new Option(label, id)));
            if (saved && options.some((option) => option.id === saved)) videoExportFormat.value = saved;
            else if (saved) videoExportFormat.prepend(new Option('Choose a supported format', '', true, true));
            else if (!options.length) videoExportFormat.add(new Option('No supported export format', ''));
            if (!options.length || (saved && !options.some((option) => option.id === saved))) {
                reportVideoStatus(!options.length ? 'No video export format is available for this file in this browser.'
                    : 'Your saved export format is unavailable. Choose a supported format.');
            }
            videoExportFormat.disabled = !options.length;
            updateActionButtonStates();
        } catch (error) {
            if (!isCurrent()) return;
            if (videoExportFormat) {
                videoExportFormat.replaceChildren(new Option('Export unavailable', ''));
                videoExportFormat.disabled = true;
            }
            reportVideoStatus(error.message || 'Video export is unavailable.');
        }
    } catch (error) {
        if (!isCurrent()) return;
        clearLoadedTimelineAudio();
        reportVideoStatus(error.message || 'Could not open video.');
        updateActionButtonStates();
    }
}

async function exportEditedVideo() {
    const file = currentPlaylistItem?.file;
    const format = videoExportFormat?.value;
    const segments = videoSession?.read();
    if (videoExportRunning || !file || !format || !segments?.length) return;
    videoExportRunning = true;
    const generation = videoLoadGeneration;
    updateActionButtonStates();
    reportVideoStatus('Rendering video…');
    try {
        const engine = await getVideoMedia();
        const { blob, extension } = await engine.renderVideo({
            file, segments, format,
            onProgress: fraction => {
                if (generation === videoLoadGeneration) reportVideoStatus(`Rendering video: ${Math.round(fraction * 100)}%`);
            }
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `pekosoft_${file.name.replace(/\.[^.]+$/, '')}_edited.${extension}`;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 30000);
        if (generation === videoLoadGeneration) reportVideoStatus('Video export ready.');
    } catch (error) {
        if (generation === videoLoadGeneration) reportVideoStatus(error.message || 'Could not export video.');
    } finally {
        videoExportRunning = false;
        updateActionButtonStates();
    }
}

function playPlaylistItem(index, { autoplay = true, resume = null, transitionHead = false, automatic = false } = {}) {
    if (isCompositeMode() && autoplay) { void toggleCompositePlayback(); return; }
    if (compositeRequest || compositeSession) disposeComposite();
    const item = resume?.item || playlist[index];
    if (!item?.file && !item?.preset && !resume?.file) {
        renderPlaylist();
        return;
    }

    if (!automatic) randomVisited.clear();
    currentPlaylistIndex = index;
    currentPlaylistItem = item;
    transitionPhase = transitionHead ? 'head' : 'tail';
    renderPlaylist();

    if (isVideoPlayer) { void playVideoItem(item, { autoplay }); return; }

    beginPlayerWorkspace(item, resume?.state);
    const storedBpm = item.manualBpm ?? item.taggedBpm;
    if (storedBpm != null) setBpmValue(storedBpm);
    if (item.preset && !resume?.file) {
        playGeneratedTone(item, { autoplay, resumeState: resume?.state });
        return;
    }

    const sourceFile = resume?.file || item.file;
    let url;
    try {
        url = URL.createObjectURL(sourceFile);
        revokeGeneratedAudioUrl();
        generatedAudioObjectUrl = url;
        audioPlayer.src = url;
        const downloadable = resume?.file || item.recording || item.downloadable;
        downloadButton.dataset.audioUrl = downloadable ? url : '';
        downloadButton.dataset.audioType = downloadable ? sourceFile.type : '';
    } catch (error) {
        console.error('Error creating object URL for playlist item:', error);
        return;
    }

    // Do not offer a snapshot (or edits) of the previous file while this file decodes.
    loadedAudioBuffer = null;
    clearMetaInfo();
    clearStaticWaveform();

    const playLoadedFile = async () => {
        if (mainAudioContext.state === 'suspended') {
            await mainAudioContext.resume();
        }
        if (currentPlaylistItem !== item || generatedAudioObjectUrl !== url) return;
        try {
            await audioPlayer.play();
            playButton.classList.add('button-on');
            syncVisualFreeze();
            updateActionButtonStates();
            renderPlaylist();
        } catch (error) {
            playButton.classList.remove('button-on');
            syncVisualFreeze();
            updateActionButtonStates();
            renderPlaylist();
            console.error('Error playing playlist item:', error);
        }
    };
    if (autoplay) {
        playLoadedFile();
    } else {
        audioPlayer.pause();
        playButton.classList.remove('button-on');
        syncVisualFreeze();
        updateActionButtonStates();
    }

    const reader = new FileReader();
    reader.onload = (e) => {
        const arrayBuffer = e.target.result;
        if (currentPlaylistItem !== item || generatedAudioObjectUrl !== url) return;
        const parsedMarkers = window.AudioMarkers.parseAudioMarkers(arrayBuffer);
        if (parsedMarkers.errors.length) {
            console.warn('Audio marker parsing warnings:', parsedMarkers.errors);
        }
        decodePlaylistWaveform(arrayBuffer.slice(0)).then(buffer => {
            if (currentPlaylistItem !== item || generatedAudioObjectUrl !== url) return;
            if (!resume?.file) {
                updatePlaylistTags(item);
                updatePlaylistLoudness(item, buffer);
                item.duration = buffer.duration;
                item.channels = buffer.numberOfChannels;
                Object.assign(item, createPlaylistWaveformPreview(buffer));
                savePlaylistMetadata(item, ['duration', 'channels', 'waveformPeaks', 'waveformBandMix',
                    ...readTrackTempo(item, arrayBuffer, buffer, parsedMarkers.bpm ?? null)]);
            }
            if (item.manualBpm != null || item.taggedBpm != null) setBpmValue(item.manualBpm ?? item.taggedBpm);
            drawStaticWaveform(buffer, resume?.state?.markers || item.markers || parsedMarkers.markers);
            displayFileInfo(sourceFile, buffer);
            if (resume) restorePlayerWorkspaceView(item, resume.state);
            else savePlayerWorkspace();
            renderPlaylist();
            updateActionButtonStates();
        }).catch((error) => {
            console.error('Error decoding playlist item:', error);
        });
    };
    reader.onerror = (error) => {
        console.error('Error reading playlist item:', error);
    };
    reader.readAsArrayBuffer(sourceFile);
}

async function togglePlaylistItemPlayback(index) {
    if (index < 0 || index >= playlist.length) return;
    if (isCompositeMode()) { await toggleCompositePlayback(); return; }

    const isCurrent = index === currentPlaylistIndex;
    const canToggleCurrent = isCurrent && !isDeadPlaylistItem(playlist[index]) && hasLoadedAudioSource();

    if (!canToggleCurrent) {
        playPlaylistItem(index);
        return;
    }

    if (!audioPlayer.paused && !audioPlayer.ended) {
        audioPlayer.pause();
        playButton.classList.remove('button-on');
        syncVisualFreeze();
        updateActionButtonStates();
        renderPlaylist();
        return;
    }

    if (audioPlayer.ended || audioPlayer.currentTime >= (audioPlayer.duration || 0) || hasReachedPreviewLimit()) {
        audioPlayer.currentTime = 0;
    }

    if (mainAudioContext.state === 'suspended') {
        await mainAudioContext.resume();
    }

    try {
        await audioPlayer.play();
        playButton.classList.add('button-on');
    } catch (error) {
        playButton.classList.remove('button-on');
        console.error('Error toggling playlist item playback:', error);
    }

    syncVisualFreeze();
    updateActionButtonStates();
    renderPlaylist();
}

function removeFromPlaylist(index) {
    if (!canChangePlaylist() || index < 0 || index >= playlist.length) return;
    if (playlist[index].preset) {
        console.warn('Preset test tones cannot be removed.');
        return;
    }

    const historyBefore = capturePlayerPlaylist(index === currentPlaylistIndex);
    if (index === currentPlaylistIndex) {
        clearLoadedTimelineAudio();
        currentPlaylistIndex = -1;
    } else if (index < currentPlaylistIndex) {
        currentPlaylistIndex--;
    }

    const [removed] = playlist.splice(index, 1);
    renderPlaylist();
    savePlaylistChanges([createPlaylistRemoval(removed)]);
    recordPlayerPlaylist("Remove track", "delete", historyBefore);
}

function randomizePlaylist() {
    if (!canChangePlaylist()) return;
    const historyBefore = capturePlayerPlaylist();
    for (let i = playlist.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [playlist[i], playlist[j]] = [playlist[j], playlist[i]];
    }
    currentPlaylistIndex = playlist.indexOf(currentPlaylistItem);
    renderPlaylist();
    if (playlistView === 'custom') {
        savePlaylistChanges([{ order: playlist.map(item => item.id) }]);
        recordPlayerPlaylist('Randomize Playlist', 'random', historyBefore);
    }
}

function clearPlaylist() {
    if (playlistView === 'presets') {
        console.warn('Preset test tones cannot be cleared.');
        return;
    }
    if (playlist.length === 0 || !canChangePlaylist()) return;
    if (!confirm('Clear entire playlist?')) return;
    const historyBefore = capturePlayerPlaylist(!currentPlaylistItem?.preset);

    const keepPresetPlayback = Boolean(currentPlaylistItem?.preset);
    const removed = playlist.map(createPlaylistRemoval);
    playlist = [];
    currentPlaylistIndex = -1;
    if (!keepPresetPlayback) clearLoadedTimelineAudio();
    renderPlaylist();
    savePlaylistChanges(removed);
    recordPlayerPlaylist("Clear Playlist", "delete", historyBefore);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 10) / 10 + ' ' + sizes[i];
}

function normalizePlaylistMetadata(item, index = 0) {
    if (!item || typeof item.name !== 'string') return null;
    return {
        id: typeof item.id === 'string' && item.id ? item.id : `legacy_${index}`,
        name: item.name,
        size: Number.isFinite(item.size) ? item.size : 0,
        type: item.type || 'audio',
        lastModified: Number.isFinite(item.lastModified) ? item.lastModified : 0,
        addedAt: Number.isFinite(item.addedAt) ? item.addedAt : 0,
        duration: Number.isFinite(item.duration) ? item.duration : null,
        channels: Number.isFinite(item.channels) ? item.channels : null,
        ...(playlistTempo ? playlistTempo.fields(item) : {}),
        ...(playlistDetails ? playlistDetails.normalize(item) : {}),
        waveformPeaks: Array.isArray(item.waveformPeaks) ? item.waveformPeaks : null,
        waveformBandMix: Array.isArray(item.waveformBandMix) ? item.waveformBandMix : null,
        ...(item.mediaState === 'pending' || item.mediaState === 'stored' ? { mediaState: item.mediaState } : {})
    };
}

function createUnloadedPlaylistItem(metadata) {
    return { ...metadata, waveformPreviewPending: false, file: null };
}

function createPlaylistAddition(item) {
    return { id: item.id, value: JSON.stringify(normalizePlaylistMetadata(item)) };
}

function createPlaylistRemoval(item) {
    return { id: item.id, value: null };
}

function savePlaylistChanges(changes) {
    playlistStore.remember(getCustomPlaylist().map(normalizePlaylistMetadata));
    const saved = playlistStore.stage(changes);
    if (saved && playlistMedia) {
        const removed = changes.filter(change => change.value === null).map(change => change.id);
        if (removed.length) {
            trackPlaylistMediaWrite(() => playlistMedia.remove(removed), 'Could not free a browser copy. Reopen the Player to retry cleanup.');
        }
    }
    return saved;
}

function holdPageForPlaylistSave(event) {
    if (sessionStorage.getItem('pekosoft.reset-storage-lock') === '1') return;
    event.preventDefault();
    event.returnValue = '';
}

function updatePlaylistMediaStatus() {
    const status = document.getElementById('playlist-media-status');
    if (!status) return;
    status.textContent = playlistMediaError || (playlistMediaWrites ? 'Saving playlist files in this browser…' : '');
    status.hidden = !status.textContent;
}

async function trackPlaylistMediaWrite(work, failureMessage) {
    if (playlistMediaWrites++ === 0) window.addEventListener('beforeunload', holdPageForPlaylistSave);
    updatePlaylistMediaStatus();
    playerHistory?.updateNavigation();
    try {
        return await work();
    } catch (error) {
        console.warn('Player file storage failed:', error);
        playlistMediaError = failureMessage;
        return undefined;
    } finally {
        if (--playlistMediaWrites === 0) {
            window.removeEventListener('beforeunload', holdPageForPlaylistSave);
            window.dispatchEvent(new Event('player-playlist-idle'));
        }
        updatePlaylistMediaStatus();
        updateActionButtonStates();
    }
}

function saveAddedPlaylistFiles(items) {
    if (!items.length) return;
    if (playlistDetails) for (const item of items) {
        updatePlaylistTags(item);
        if (item.file && Array.isArray(item.waveformPeaks)) queuePlaylistPreviewUpgrade(item);
    }
    if (!playlistMedia) {
        savePlaylistChanges(items.map(createPlaylistAddition));
        return;
    }
    playlistMediaError = '';
    for (const item of items) item.mediaState = 'pending';
    if (!savePlaylistChanges(items.map(createPlaylistAddition))) {
        playlistMediaError = 'Playlist files could not be saved. They are only available in this tab.';
        updatePlaylistMediaStatus();
        return;
    }
    for (const item of items) {
        const media = {
            file: item.file,
            downloadable: Boolean(item.downloadable || item.recording),
            markers: item.recording ? item.markers : undefined,
            markersModified: Boolean(item.recording && item.markersModified)
        };
        trackPlaylistMediaWrite(async () => {
            const stored = await playlistMedia.save(item.id, media, id =>
                sessionStorage.getItem('pekosoft.reset-storage-lock') !== '1'
                && playlistStore.read().recordings.some(record => record.id === id));
            if (stored !== undefined && getCustomPlaylist().includes(item)) {
                item.mediaState = 'stored';
                savePlaylistMetadata(item, ['mediaState']);
            }
        }, 'A playlist file could not be saved in this browser. Download any edits you want to keep before leaving.');
    }
}

function restorePlaylistFiles(items) {
    if (!playlistMedia) return;
    for (const item of items) {
        if (item.file || item.mediaLoading || !item.mediaState || item.mediaChecked === item.mediaState) continue;
        const state = item.mediaState;
        item.mediaLoading = true;
        playlistMedia.get(item.id).then(media => {
            if (!getCustomPlaylist().includes(item) || item.file || !(media?.file instanceof Blob)) return;
            item.file = media.file;
            item.downloadable = media.downloadable;
            item.markers = media.markers;
            item.markersModified = media.markersModified;
            if (!isVideoPlayer) queuePlaylistPreviewUpgrade(item);
        }).catch(error => {
            console.warn('Unable to restore local playlist media:', error);
            playlistMediaError = 'Saved playlist files could not be read in this browser.';
            updatePlaylistMediaStatus();
        }).finally(() => {
            item.mediaLoading = false;
            item.mediaChecked = state;
            if (!getCustomPlaylist().includes(item)) return;
            // Another tab may have finished saving while this lookup ran.
            restorePlaylistFiles([item]);
            if (playlistView === 'custom') {
                renderPlaylist();
                updateActionButtonStates();
            }
        });
    }
}

function savePlaylistMetadata(item, fields) {
    if (!getCustomPlaylist().includes(item)) return;
    const metadata = normalizePlaylistMetadata(item);
    const patch = Object.fromEntries(fields.map(field => [field, metadata[field]]));
    savePlaylistChanges([{ id: item.id, patch }]);
}

function refreshSharedPlaylist(records) {
    const localItems = new Map(getCustomPlaylist().map(item => [item.id, item]));
    customPlaylist = records.map(metadata => {
        const local = localItems.get(metadata.id);
        // Keep active objects and preview work while applying shared metadata.
        return local ? Object.assign(local, metadata) : createUnloadedPlaylistItem(metadata);
    });
    if (playlistView === 'custom') {
        playlist = customPlaylist;
        currentPlaylistIndex = playlist.indexOf(currentPlaylistItem);
        restorePlaylistFiles(playlist);
        renderPlaylist();
        updateActionButtonStates();
    }
}

function loadPlaylistFromStorage() {
    try {
        const { recordings } = playlistStore.read();
        customPlaylist = recordings.map(createUnloadedPlaylistItem);
        playlistStore.remember(recordings);
        if (isAutoCleanDeadFilesEnabled()) {
            // Do not delete a retained entry before its local file can be read.
            const isLegacyDead = item => !item.mediaState && isDeadPlaylistItem(item);
            const removed = customPlaylist.filter(isLegacyDead).map(createPlaylistRemoval);
            customPlaylist = customPlaylist.filter(item => !isLegacyDead(item));
            savePlaylistChanges(removed);
        }
        if (playlistMedia) {
            playlistMedia.prune(() => playlistStore.read().recordings.map(item => item.id))
                .catch(error => console.warn('Could not prune unused playlist files:', error));
        }
    } catch (error) {
        console.error('Error loading playlist from localStorage:', error);
    }
}

function exportPlaylistAsJSON() {
    const playlistData = playlist.map(item => ({
        name: item.name,
        size: item.size,
        type: item.type,
        addedAt: item.addedAt,
        duration: item.duration,
        channels: item.channels,
        ...(playlistTempo ? playlistTempo.fields(item) : {}),
        ...(playlistDetails ? playlistDetails.normalize(item) : {}),
        waveformPeaks: Array.isArray(item.waveformPeaks) ? item.waveformPeaks : null,
        waveformBandMix: Array.isArray(item.waveformBandMix) ? item.waveformBandMix : null
    }));

    const dataStr = JSON.stringify(playlistData, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear());
    const filename = `playlist-${day}-${month}-${year}.json`;
    link.href = url;
    link.download = typeof window.ensurePekosoftFilename === 'function'
        ? window.ensurePekosoftFilename(filename)
        : `pekosoft_${filename}`;
    link.click();
    URL.revokeObjectURL(url);
}

// Playlist button event listeners
if (playlistRandomizeButton) {
    playlistRandomizeButton.addEventListener('click', randomizePlaylist);
}

if (playlistClearButton) {
    playlistClearButton.addEventListener('click', clearPlaylist);
}

if (playlistCleanButton) {
    playlistCleanButton.addEventListener('click', cleanDeadPlaylistItems);
}

if (playlistAutoCleanButton) {
    playlistAutoCleanButton.addEventListener('click', () => {
        setAutoCleanDeadFilesEnabled(!isAutoCleanDeadFilesEnabled());
    });
}

if (playlistSaveButton) {
    playlistSaveButton.addEventListener('click', exportPlaylistAsJSON);
}

if (playlistLoadButton) {
    playlistLoadButton.addEventListener('click', () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                try {
                    const data = JSON.parse(event.target.result);
                    if (Array.isArray(data)) {
                        if (!canChangePlaylist()) return;
                        const historyBefore = capturePlayerPlaylist(!currentPlaylistItem?.preset);
                        setPlaylistView('custom');
                        const removed = playlist.map(createPlaylistRemoval);
                        playlist = data.map(normalizePlaylistMetadata).filter(Boolean).map(metadata =>
                            createUnloadedPlaylistItem({ ...metadata, mediaState: undefined, id: window.RecordingPlaylistStore.newId() }));
                        if (isAutoCleanDeadFilesEnabled()) {
                            playlist = playlist.filter(item => !isDeadPlaylistItem(item));
                        }
                        clearLoadedTimelineAudio();
                        renderPlaylist();
                        savePlaylistChanges([...removed, ...playlist.map(createPlaylistAddition)]);
                        recordPlayerPlaylist("Open Playlist", "open", historyBefore);
                    }
                } catch (error) {
                    console.error('Error loading playlist:', error);
                    alert('Invalid playlist file format');
                }
            };
            reader.readAsText(file);
        });
        input.click();
    });
}

function isAudioFile(file) {
    return file.type.startsWith('audio/')
        || (!file.type && /\.(wav|wave|mp3|flac|ogg|oga|opus|m4a|aac|aif|aiff|aifc|wma|webm)$/i.test(file.name));
}

function isMediaFile(file) {
    return document.body?.dataset.videoPlayer === 'true'
        ? file.type.startsWith('video/') || /\.(mp4|m4v|mov|webm|mkv|ogv|avi|mpg|mpeg|3gp)$/i.test(file.name)
        : isAudioFile(file);
}

function importPlaylistFiles(files, { autoplay = true, historyLabel = "Add files" } = {}) {
    if (playerHistory?.restoring) return;
    const audioFiles = Array.from(files).filter(isMediaFile);
    const rejectedFiles = Array.from(files).filter(file => !isMediaFile(file));
    if (rejectedFiles.length) {
        const mediaType = document.body?.dataset.videoPlayer === 'true' ? 'video' : 'audio';
        const message = `Unsupported ${mediaType} files: ${rejectedFiles.map(file => file.name).join(', ')}`;
        console.warn(message);
        alert(message);
    }
    if (!audioFiles.length) return;
    const firstNewIndex = getCustomPlaylist().length;
    addToPlaylist(audioFiles, { historyLabel });
    const firstNewPlayableIndex = playlist.findIndex((item, index) => index >= firstNewIndex && item?.file);
    if (firstNewPlayableIndex !== -1) {
        playPlaylistItem(firstNewPlayableIndex, { autoplay });
    }
}

audioFileInput.addEventListener('change', function (event) {
    importPlaylistFiles(event.target.files || []);
    audioFileInput.value = '';
});

const playlistDropTarget = document.getElementById('playlist-container');
let playlistDragDepth = 0;

function isFileDrag(event) {
    return Array.from(event.dataTransfer?.types || []).includes('Files');
}

function clearPlaylistDropTarget() {
    playlistDragDepth = 0;
    playlistDropTarget.classList.remove('playlist-drop-target');
}

playlistDropTarget.addEventListener('dragenter', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    playlistDragDepth++;
    playlistDropTarget.classList.add('playlist-drop-target');
});

playlistDropTarget.addEventListener('dragleave', (event) => {
    if (!isFileDrag(event)) return;
    playlistDragDepth = Math.max(0, playlistDragDepth - 1);
    if (!playlistDragDepth) clearPlaylistDropTarget();
});

playlistDropTarget.addEventListener('dragover', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
});

playlistDropTarget.addEventListener('drop', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    clearPlaylistDropTarget();
    importPlaylistFiles(event.dataTransfer.files);
});

// Prevent file drops outside Playlist from navigating away from the session.
document.addEventListener('dragover', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    if (!playlistDropTarget.contains(event.target)) event.dataTransfer.dropEffect = 'none';
});
document.addEventListener('drop', (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    clearPlaylistDropTarget();
});
document.addEventListener('dragend', clearPlaylistDropTarget);
window.addEventListener('blur', clearPlaylistDropTarget);

initPlayerHistory();
bindInstrumentView();
loadPlaylistFromStorage();
playlistStore.watch(() => false, refreshSharedPlaylist);
presetPlaylist = isVideoPlayer ? [] : window.PekoTestTones.createPresets().map(item => ({
    ...item, id: `preset:${item.name}`, file: null, size: 0, type: 'audio/generated', lastModified: 0, addedAt: 0,
    duration: 5, channels: item.preset.frequencies.length, waveformPeaks: null
}));
playlist = presetPlaylist;
setPlaylistView(isVideoPlayer || localStorage.getItem(STORAGE_PLAYLIST_VIEW) === 'custom' ? 'custom' : 'presets', false);
playlistPresetsButton.addEventListener('click', () => setPlaylistView('presets'));
playlistCustomButton.addEventListener('click', () => setPlaylistView('custom'));

if (!isVideoPlayer) {
    void restorePlayerWorkspace();
    const saveOnLeave = () => savePlayerWorkspace();
    window.addEventListener('pagehide', saveOnLeave);
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') saveOnLeave();
    });
    audioPlayer.addEventListener('timeupdate', () => {
        if (audioPlayer.readyState > 0 && Date.now() - lastWorkspaceSave > 2000) savePlayerWorkspace();
    });
    audioPlayer.addEventListener('pause', () => {
        if (audioPlayer.readyState > 0) savePlayerWorkspace();
    });

    window.AudioHandoff?.receive((file, options) => {
        if (options?.loop && !loopEnabled) setPlayerLoop(true);
        importPlaylistFiles([file], { autoplay: false });
    }, message => {
        const status = document.getElementById('audio-handoff-status');
        if (status) {
            status.textContent = message;
            status.hidden = !message;
        }
    });
}

if (isVideoPlayer) {
    const refreshTransport = () => {
        playButton.classList.toggle('button-on', !audioPlayer.paused && !audioPlayer.ended);
        syncVisualFreeze();
        updateActionButtonStates();
    };
    audioPlayer.addEventListener('play', refreshTransport);
    audioPlayer.addEventListener('pause', refreshTransport);
    audioPlayer.addEventListener('seeked', () => {
        drawPlayhead();
        updateTimeFieldBars();
    });
    videoExportFormat?.addEventListener('change', () => {
        localStorage.setItem('video_player.export_format', videoExportFormat.value);
        updateActionButtonStates();
    });
    window.addEventListener('DOMContentLoaded', () => {
        videoInstrument = window.PekoVideoInstrument?.setup({
            video: mediaElement, recordButton, onRecording: (file) => {
                cameraTakeFiles.add(file);
                importPlaylistFiles([file], { historyLabel: "Record" });
            },
            onRecordingTime: showVideoRecordingTime,
            report: reportVideoStatus, prepareMonitor: prepareCameraMonitor, monitor: setCameraMonitor,
            getSourceFile: () => currentPlaylistItem?.file,
            inspectPreviewFile: (file) => getVideoMedia().then(engine => engine.inspectVideoPreview(file))
        });
    });
}
audioPlayer.addEventListener('play', renderPlaylist);
audioPlayer.addEventListener('pause', renderPlaylist);
audioPlayer.addEventListener('ended', renderPlaylist);

// END OF FILE
