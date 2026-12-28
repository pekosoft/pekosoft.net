const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'player.js'), 'utf8');
const stateSource = source.slice(source.indexOf('function updateActionButtonStates()'), source.indexOf('    setButtonGrey(reverseButton,'));
const handoffSource = source.slice(source.indexOf('function canOpenVideoAudio()'), source.indexOf("\nopenInAudioPlayerButton?.addEventListener"));
const inputSource = source.slice(source.indexOf("progressSlider.addEventListener('input'"), source.indexOf('// Volume controls'));
const buttonGreySource = source.slice(source.indexOf('function setButtonGrey('), source.indexOf('\nfunction hasLoadedAudioSource('));
const soundSource = source.slice(source.indexOf('function updatePlayerMasterGain()'), source.indexOf('\nlet bassFilter'));
const monitoringSource = source.slice(source.indexOf('async function setInputMonitoringEnabled('), source.indexOf('\nfunction clampVolumePercent('));
const soundClickSource = source.slice(source.indexOf("toggleSound.addEventListener('click'"), source.indexOf('\nif (copyButton)'));
const playClickSource = source.slice(source.indexOf("playButton.addEventListener('click'"), source.indexOf('\nfunction getAdjacentPlayableIndex('));

function setupPlaybackTimer() {
    const tasks = new Map();
    let id = 0;
    let now = 0;
    const addEventListener = function (type, handler) { this[type] = handler; };
    const select = { value: '0', addEventListener };
    const events = {};
    const audioPlayer = {
        paused: true, ended: false, currentTime: 14,
        addEventListener(type, handler) { events[type] = handler; },
        pause() { pauses.push(audioPlayer.currentTime); audioPlayer.paused = true; }
    };
    const pauses = [];
    const playbackGain = { gain: { value: 1 } };
    let finishFade;
    const context = {
        select, audioPlayer, window: { addEventListener }, videoInstrument: null, mediaRecorder: null,
        playbackGain, response: 'instant', playbackMode: 'tracks',
        getTargetVolumeLevel: () => 1, getTargetPlaybackRate: () => 1,
        getSelectedResponseMode: () => context.response, getSelectedFadeCurve: () => 'linear',
        getCurveRatio: ratio => ratio,
        hasLoadedAudioSource: () => true,
        playButton: { classList: { remove() {} } }, syncVisualFreeze() {}, cancelResponseAnimation() {},
        runResponseAnimation(duration, step) {
            return new Promise(resolve => {
                step(0.5);
                finishFade = () => { step(1); resolve(true); };
                assert.equal(duration, 3000);
            });
        },
        setTimeout(callback, delay) { tasks.set(++id, { callback, at: now + delay }); return id; },
        clearTimeout(handle) { tasks.delete(handle); }
    };
    vm.runInNewContext(source.slice(source.indexOf('async function pausePlaybackWithResponse('),
        source.indexOf('async function stopPlaybackWithResponse(')) + '\nbindPlaybackTimer(select);', context);
    return {
        audioPlayer, select, context, pauses, playbackGain,
        choose(minutes) { select.value = String(minutes); select.change(); },
        play() {
            if (audioPlayer.paused) {
                audioPlayer.paused = false;
                events.play();
            }
            events.playing();
        },
        finishFade() { finishFade(); },
        async advance(ms) {
            now += ms;
            for (const [handle, task] of tasks) {
                if (task.at > now) continue;
                tasks.delete(handle);
                await task.callback();
            }
        }
    };
}

test('playback timer waits for playback and reuses the selected duration on the next play', async () => {
    const timer = setupPlaybackTimer();
    timer.choose(1);
    await timer.advance(60_000);
    assert.equal(timer.select.value, '1');
    timer.play();
    await timer.advance(59_999);
    assert.deepEqual(timer.pauses, []);
    timer.play(); // A repeated playing event must not extend the deadline.
    await timer.advance(1);
    assert.deepEqual(timer.pauses, [14]);
    assert.equal(timer.select.value, '1');
    timer.play();
    await timer.advance(59_999);
    assert.deepEqual(timer.pauses, [14]);
    await timer.advance(1);
    assert.deepEqual(timer.pauses, [14, 14]);
});

test('the timer starts the selected fade response at expiry without rearming during the fade', async () => {
    const timer = setupPlaybackTimer();
    timer.context.response = 'fade';
    timer.choose(1);
    timer.play();
    await timer.advance(59_999);
    assert.equal(timer.playbackGain.gain.value, 1);
    const expiry = timer.advance(1);
    assert.equal(timer.playbackGain.gain.value, 0.5);
    assert.equal(timer.audioPlayer.paused, false);
    timer.play(); // A repeated playing event during the fade is not a new playback.
    timer.finishFade();
    await expiry;
    assert.deepEqual(timer.pauses, [14]);
    assert.equal(timer.select.value, '1');
    timer.audioPlayer.paused = false;
    await timer.advance(60_000);
    assert.deepEqual(timer.pauses, [14]);
});

test('changing the timer replaces its deadline and Off cancels it', async () => {
    const timer = setupPlaybackTimer();
    timer.play();
    timer.choose(1);
    await timer.advance(45_000);
    timer.choose(5);
    await timer.advance(60_000);
    assert.deepEqual(timer.pauses, []);
    timer.choose(0);
    await timer.advance(300_000);
    assert.deepEqual(timer.pauses, []);
});

test('the timer runs through a pause and never stops recording or camera preview', async () => {
    const timer = setupPlaybackTimer();
    timer.play();
    timer.choose(1);
    timer.audioPlayer.paused = true;
    await timer.advance(45_000);
    timer.play();
    await timer.advance(15_000);
    assert.equal(timer.pauses.length, 1);
    for (const mode of [
        { mediaRecorder: { state: 'recording' }, videoInstrument: null },
        { mediaRecorder: null, videoInstrument: { isPreviewing: () => true, isRecording: () => false } }
    ]) {
        Object.assign(timer.context, { mediaRecorder: null, videoInstrument: null });
        timer.play();
        timer.choose(1);
        Object.assign(timer.context, mode);
        await timer.advance(60_000);
        assert.equal(timer.pauses.length, 1);
        assert.equal(timer.select.value, '1');
    }
});

test('Instrument Bright persists a shared display override and returns to the global setting when cleared', () => {
    const brightSource = source.slice(source.indexOf('function bindInstrumentBright()'), source.indexOf('\nlet loadedAudioBuffer'));
    const key = 'player.instrument_bright';
    const saved = new Map();
    const events = {};
    let globalBright = true;
    let pressed;
    let timerBright;
    let titleBright;
    const button = {
        addEventListener(type, handler) { this[type] = handler; },
        classList: { toggle() {} },
        setAttribute(name, value) { if (name === 'aria-pressed') pressed = value; }
    };
    const context = {
        STORAGE: { instrumentBright: key },
        localStorage: { getItem: name => saved.get(name) ?? null, setItem: (name, value) => saved.set(name, value) },
        document: { getElementById: id => id === 'instrument-meta-text' ? { classList: { toggle(name, enabled) { if (name === 'timer-bright-active') titleBright = enabled; } } } : button },
        toolTimerDisplayElement: { classList: { toggle(name, enabled) { if (name === 'timer-bright-active') timerBright = enabled; } } },
        window: {
            PekoBrightGuides: { getGlobal: () => globalBright },
            addEventListener(type, handler) { events[type] = handler; }
        }
    };
    const state = () => [pressed, timerBright, titleBright];
    vm.runInNewContext(brightSource, context);
    assert.deepEqual(state(), ['true', true, true]);
    button.click();
    assert.equal(saved.get(key), 'false');
    vm.runInNewContext(brightSource, context);
    assert.deepEqual(state(), ['false', false, false]);
    saved.delete(key);
    events['pekosoft:bright-guides-global-change']();
    assert.deepEqual(state(), ['true', true, true]);
    globalBright = false;
    events['pekosoft:bright-guides-global-change']();
    assert.deepEqual(state(), ['false', false, false]);
});

function setup(duration) {
    const buttons = {};
    const context = {
        mediaRecorder: null, recordingPending: false, recordingStream: null, videoSession: null, videoInstrument: null,
        currentPlaylistItem: null, openInAudioPlayerButton: null, videoExportFormat: null, videoExportRunning: false,
        recordingFormatSelect: {}, audioPlayer: { duration, paused: true, currentTime: 0 },
        hasLoadedAudioSource: () => false, playlist: [], loadedAudioBuffer: null, markerChangesPending: false,
        hasActiveSelection: () => false, audioClipboardBuffer: null,
        progressSlider: { value: '5', addEventListener(type, handler) { this[type] = handler; } },
        updateTimeFieldBars() {},
        normalizeButton: {}, fadeInButton: 'fadeIn', fadeOutButton: 'fadeOut',
        setButtonGrey(button, grey) { buttons[button === context.normalizeButton ? 'normalize' : button] = grey; }
    };
    for (const name of ['playButton', 'prevButton', 'nextButton', 'stopButton', 'downloadButton', 'toggleLoop', 'seekBackward', 'seekForward']) {
        context[name] = name === 'downloadButton' ? { dataset: {} } : name;
    }
    vm.createContext(context);
    vm.runInContext(`${handoffSource}\n${stateSource}}\n${inputSource}`, context);
    return { context, buttons, update: () => context.updateActionButtonStates() };
}

test('unseekable audio disables the Progress playhead together with both seek buttons', () => {
    for (const duration of [NaN, Infinity, 0, -1]) {
        const app = setup(duration);
        app.update();
        assert.equal(app.context.progressSlider.disabled, true);
        assert.equal(app.buttons.seekBackward, true);
        assert.equal(app.buttons.seekForward, true);
        app.context.progressSlider.input();
        assert.equal(app.context.audioPlayer.currentTime, 0);
    }
});

test('Normalize uses a stable grey state during Audio Player playback', () => {
    const app = setup(5);
    app.context.videoSession = undefined; // Audio Player has no video transport.
    app.context.audioPlayer.paused = false;
    app.context.hasLoadedAudioSource = () => true;
    app.context.loadedAudioBuffer = { duration: 5 };
    for (let i = 0; i < 4; i++) {
        app.update();
        assert.equal(app.buttons.normalize, false);
    }
    app.context.mediaRecorder = { state: 'recording' };
    app.update();
    assert.equal(app.buttons.normalize, true);
    app.context.mediaRecorder = null;
    app.context.loadedAudioBuffer = null;
    app.update();
    assert.equal(app.buttons.normalize, true);
});

test('Video Player still disables Normalize for a silent clip', () => {
    const app = setup(5);
    app.context.videoSession = {};
    app.context.loadedAudioBuffer = { duration: 5 };
    for (const videoHasAudio of [false, true]) {
        app.context.currentPlaylistItem = { videoHasAudio };
        app.update();
        assert.equal(app.buttons.normalize, !videoHasAudio);
        assert.equal(app.context.normalizeButton.disabled, !videoHasAudio);
    }
});

test('Video Player offers Audio Player only for an edited clip with decoded audio, not a live feed', () => {
    const app = setup(5);
    app.context.videoSession = {};
    app.context.openInAudioPlayerButton = {};
    app.context.loadedAudioBuffer = { duration: 5 };
    app.context.currentPlaylistItem = { file: {}, videoHasAudio: true };
    let preview = false;
    app.context.videoInstrument = { isRecording: () => false, isPreviewing: () => preview };
    app.update();
    assert.equal(app.context.openInAudioPlayerButton.disabled, false);
    preview = true;
    app.update();
    assert.equal(app.context.openInAudioPlayerButton.disabled, true);
    preview = false;
    app.context.currentPlaylistItem.videoHasAudio = false;
    app.update();
    assert.equal(app.context.openInAudioPlayerButton.disabled, true);
});

test('same-tab audio handoff protects edits and camera takes, but not untouched imports', () => {
    const app = setup(5);
    const imported = {};
    const cameraFile = {};
    app.context.undoBufferStack = [];
    app.context.redoBufferStack = [];
    app.context.cameraTakeFiles = new WeakSet([cameraFile]);
    let items = [{ file: imported }];
    app.context.getCustomPlaylist = () => items;
    assert.equal(app.context.hasWorkingVideo(), false);
    items.push({ file: cameraFile });
    assert.equal(app.context.hasWorkingVideo(), true);
    items.pop();
    app.context.undoBufferStack.push({});
    assert.equal(app.context.hasWorkingVideo(), true);
});

function setupPlayClick() {
    const classes = new Set();
    const button = {
        classList: {
            add: name => classes.add(name),
            toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); },
            contains: name => classes.has(name)
        },
        addEventListener(type, handler) { this[type] = handler; }
    };
    const audio = { paused: true, ended: false, duration: 10, currentTime: 0 };
    let resolveStart, rejectStart;
    const start = new Promise((resolve, reject) => { resolveStart = resolve; rejectStart = reject; });
    const context = vm.createContext({
        playButton: button, audioPlayer: audio,
        startPlaybackWithResponse: () => start,
        pausePlaybackWithResponse: async () => {},
        syncVisualFreeze() {}, updateActionButtonStates() {},
        hasReachedPreviewLimit: () => false
    });
    vm.runInContext(playClickSource, context);
    return { button, audio, resolveStart, rejectStart };
}

test('Play becomes active immediately while a fade is still pending', async () => {
    const app = setupPlayClick();
    const pending = app.button.click();
    assert.equal(app.button.classList.contains('button-on'), true);
    app.audio.paused = false;
    app.resolveStart();
    await pending;
    assert.equal(app.button.classList.contains('button-on'), true);
});

test('Play reflects the actual state when starting fails or playback ends', async () => {
    const failed = setupPlayClick();
    const pending = failed.button.click();
    assert.equal(failed.button.classList.contains('button-on'), true);
    failed.rejectStart(new Error('Playback failed'));
    await assert.rejects(pending, /Playback failed/);
    assert.equal(failed.button.classList.contains('button-on'), false);

    const ended = setupPlayClick();
    const finished = ended.button.click();
    ended.audio.ended = true;
    ended.resolveStart();
    await finished;
    assert.equal(ended.button.classList.contains('button-on'), false);
});

function setupInputMonitoring() {
    function button() {
        const classes = new Set();
        return {
            disabled: false, listeners: {},
            classList: {
                add: name => classes.add(name),
                remove: name => classes.delete(name),
                contains: name => classes.has(name),
                toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); }
            },
            addEventListener(type, handler) { this.listeners[type] = handler; }
        };
    }
    const sound = button();
    const input = button();
    const events = {};
    const storage = new Map();
    const stream = { getTracks: () => [], getAudioTracks: () => [] };
    const gain = { gain: { value: 1 } };
    const connections = [];
    const errors = [];
    const context = vm.createContext({
        toggleSound: sound, toggleInput: input, masterGain: gain,
        window: { addEventListener: (type, handler) => { events[type] = handler; } },
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            setItem: (key, value) => storage.set(key, value)
        },
        STORAGE: { inputMonitor: 'player.input_monitor' },
        mainAudioContext: { state: 'running', createMediaStreamSource: () => ({}) },
        requestSelectedInput: async () => stream,
        disconnectSourceFromMeters() {},
        releaseInputStream() {},
        connectSourceToMeters() { connections.push(gain.gain.value); },
        getInputChannelCount: () => 2,
        recreateChannelSplitter() {},
        restoreMeterChannelCount() {},
        syncVisualFreeze() {},
        updateAudioInfo() {},
        reportInputError: error => errors.push(error)
    });
    vm.runInContext(`
        let playerSoundMuted = false, inputSource = null, inputStream = null;
        let recordingSource = null, recordingStream = null, systemAudioStream = null;
        let inputRequestId = 0, pendingInputRequests = 0, loadedChannelCount = 1;
        ${buttonGreySource}
        ${soundSource}
        ${monitoringSource}
        ${soundClickSource}
        updatePlayerMasterGain();
    `, context);
    return { context, sound, input, gain, events, storage, connections, errors };
}

test('Input mutes Sound before connecting and restores the previous Sound setting', async () => {
    for (const initiallyMuted of [false, true]) {
        const app = setupInputMonitoring();
        if (initiallyMuted) app.sound.listeners.click();
        await app.context.setInputMonitoringEnabled(true);
        assert.deepEqual(app.connections, [0]);
        assert.equal(app.gain.gain.value, 0);
        assert.equal(app.sound.disabled, true);
        assert.equal(app.sound.classList.contains('grey'), true);
        assert.equal(app.sound.classList.contains('button-on'), false);
        assert.equal(app.input.classList.contains('button-on'), true);
        await app.context.setInputMonitoringEnabled(false);
        assert.equal(app.gain.gain.value, initiallyMuted ? 0 : 1);
        assert.equal(app.sound.disabled, false);
        assert.equal(app.sound.classList.contains('grey'), false);
        assert.equal(app.sound.classList.contains('button-on'), !initiallyMuted);
    }
});

test('global Sound changes cannot unmute active Input and apply after it stops', async () => {
    const app = setupInputMonitoring();
    await app.context.setInputMonitoringEnabled(true);
    for (const enabled of [false, true]) {
        app.storage.set('global.sound', String(enabled));
        app.events['pekosoft:global-sound-change']({ detail: { enabled } });
        assert.equal(app.gain.gain.value, 0);
        assert.equal(app.sound.classList.contains('button-on'), false);
    }
    await app.context.setInputMonitoringEnabled(false);
    assert.equal(app.gain.gain.value, 1);
    assert.equal(app.sound.classList.contains('button-on'), true);
});

test('failed or cancelled Input requests do not change Sound', async () => {
    const app = setupInputMonitoring();
    app.context.requestSelectedInput = async () => { throw new Error('Permission denied'); };
    await app.context.setInputMonitoringEnabled(true);
    assert.equal(app.errors.length, 1);
    assert.equal(app.gain.gain.value, 1);
    assert.equal(app.sound.disabled, false);

    let resolve;
    app.context.requestSelectedInput = () => new Promise(done => { resolve = done; });
    const pending = app.context.setInputMonitoringEnabled(true);
    await app.context.setInputMonitoringEnabled(false);
    resolve({ getTracks: () => [] });
    await pending;
    assert.equal(app.gain.gain.value, 1);
    assert.equal(app.sound.disabled, false);
    assert.equal(app.input.classList.contains('button-on'), false);
});

test('loading seekable audio enables Progress and resetting its duration disables it again', () => {
    const app = setup(NaN);
    app.update();
    app.context.audioPlayer.duration = 20;
    app.update();
    assert.equal(app.context.progressSlider.disabled, false);
    assert.equal(app.buttons.seekBackward, false);
    assert.equal(app.buttons.seekForward, false);
    app.context.progressSlider.input();
    assert.equal(app.context.audioPlayer.currentTime, '5');
    app.context.audioPlayer.duration = NaN;
    app.update();
    assert.equal(app.context.progressSlider.disabled, true);
});

test('Player Pre preserves separate stereo channels and shows panned mono centered', () => {
    const update = source.slice(source.indexOf('function updateMetersSourceBridge()'), source.indexOf('const STORAGE ='));
    const context = vm.createContext({
        window: {}, document: {}, stereoPanner: {}, playerKnobState: { balance: 0 },
        loadedChannelCount: 2, cameraMonitor: null, mainAudioContext: { sampleRate: 48000 },
        mediaElement: {}, mainAnalyser: {}, analyserLeft: {}, analyserRight: {},
        postAnalyser: {}, postAnalyserLeft: {}, postAnalyserRight: {},
        centeredPreLeft: {}, centeredPreRight: {}
    });
    vm.runInContext(update, context);
    context.updateMetersSourceBridge();
    let tap = context.window.__pekosoftMetersSource;
    assert.equal(tap.pre.channelCount, 2);
    assert.equal(tap.pre.analyserLeft, context.analyserLeft);
    assert.equal(tap.pre.analyserRight, context.analyserRight);
    assert.equal(tap.pre.loudnessChannelCount, 2);

    context.loadedChannelCount = 1;
    context.playerKnobState.balance = 100;
    context.updateMetersSourceBridge();
    tap = context.window.__pekosoftMetersSource;
    assert.equal(tap.channelCount, 2);
    assert.equal(tap.pre.channelCount, 2);
    assert.equal(tap.pre.analyserLeft, context.centeredPreLeft);
    assert.equal(tap.pre.analyserRight, context.centeredPreRight);
    assert.equal(tap.pre.loudnessChannelCount, 1);
    assert.equal(tap.pre.analyser, context.mainAnalyser);

    context.playerKnobState.balance = 0;
    context.updateMetersSourceBridge();
    tap = context.window.__pekosoftMetersSource;
    assert.equal(tap.channelCount, 1);
    assert.equal(tap.pre.channelCount, 1);
});

test('Timeline Signal peak uses the samples drawn in each channel and time bucket', () => {
    const draw = source.slice(source.indexOf('function drawWaveformToContext('), source.indexOf('function rebuildWaveformCache('));
    const read = source.slice(source.indexOf('function formatTimelineCrosshairLevel('), source.indexOf('function updateTimelineCrosshair('));
    const ctx = { beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
    const channels = [
        Float32Array.of(0, -0.5, 0.125, -0.25, 0, 0, -0.75),
        Float32Array.of(0, 0, 0, 0.5, 0, 0.125, 0)
    ];
    const buffer = { numberOfChannels: channels.length, getChannelData: channel => channels[channel] };
    const sandbox = {
        colorPrimary: '', colorSecondary: '', parseCssColorToRgb: (_, fallback) => fallback,
        getWaveformBandMixRatio: () => 0, getWaveformBandColor: () => 0, rgbToCss: () => '',
        videoSession: null, currentPlaylistItem: null, loadedAudioBuffer: buffer
    };
    const bands = source.slice(source.indexOf('function getWaveformLowBandAlpha('), source.indexOf('function getWaveformBandMixRatio('));
    vm.runInNewContext(bands + draw + read, sandbox);
    for (const multicolor of [false, true]) {
        sandbox.showWaveformMultiColor = multicolor;
        sandbox.waveformPeakCache = sandbox.drawWaveformToContext(ctx, { width: 3, height: 20 }, buffer);
        assert.equal(sandbox.getTimelineSignalPeak(0, 0.1), 0.5);
        assert.equal(sandbox.getTimelineSignalPeak(1, 0.55), 0.5);
        assert.equal(sandbox.getTimelineSignalPeak(0, 0.99), 0.75);
        assert.equal(sandbox.getTimelineSignalPeak(1, 0.99), 0.125);
        assert.equal(sandbox.formatTimelineCrosshairLevel(sandbox.getTimelineSignalPeak(1, 0.1)), '−∞ dBFS');
        assert.equal(sandbox.formatTimelineCrosshairLevel(0.5), '-6.021 dBFS');
        sandbox.waveformPeakCache = sandbox.drawWaveformToContext(ctx, { width: 12, height: 20 }, buffer);
        assert.equal(sandbox.getTimelineSignalPeak(0, 0.99), 0.75);
    }
    sandbox.videoSession = {};
    sandbox.currentPlaylistItem = { videoHasAudio: false };
    assert.equal(sandbox.formatTimelineCrosshairLevel(sandbox.getTimelineSignalPeak(0, 0.99)), '—');
    sandbox.videoSession = null;
    sandbox.loadedAudioBuffer = null;
    assert.equal(sandbox.getTimelineSignalPeak(0, 0.99), undefined);
});

test('Instrument Decimals changes only the large timer and restores the saved choice', () => {
    const timerSource = source.slice(source.indexOf('function startTimer()'), source.indexOf('function applyTimeFieldBar('));
    const saved = new Map();
    const events = {};
    const key = 'player.instrument_decimals';
    const start = (hasButton = true) => {
        const button = {
            addEventListener(type, handler) { this[type] = handler; },
            classList: { toggle() {} },
            setAttribute(name, value) { this[name] = value; }
        };
        const context = vm.createContext({
            STORAGE: { instrumentDecimals: key, instrumentView: 'player.instrument_view', instrumentCover: 'player.instrument_cover' },
            isVideoPlayer: false,
            localStorage: { getItem: name => saved.get(name) ?? null, setItem: (name, value) => saved.set(name, value) },
            window: { addEventListener(type, handler) { events[type] = handler; } },
            document: { getElementById: () => hasButton ? button : null },
            timerElement: { value: '00:00:000' },
            toolTimerDisplayElement: { textContent: '00:00:000' },
            pad: value => String(value).padStart(2, '0'),
            padMilliseconds: value => String(value).padStart(3, '0'),
            clearInterval() {},
            timerInterval: null
        });
        vm.runInContext(timerSource, context);
        return { button, context };
    };
    const { button, context } = start();
    assert.equal(button['aria-pressed'], 'false');
    context.setPlayerTimer(61999);
    assert.equal(context.toolTimerDisplayElement.textContent, '01:01');
    button.click();
    assert.equal(button['aria-pressed'], 'true');
    assert.equal(context.toolTimerDisplayElement.textContent, '01:01:999');
    assert.equal(context.timerElement.value, '01:01:999');
    context.setPlayerTimer(62001);
    assert.equal(context.toolTimerDisplayElement.textContent, '01:02:001');
    saved.set('player.instrument_view', 'remaining');
    vm.runInContext('remainingTimerMs = 12345; renderInstrumentTimer()', context);
    assert.equal(context.toolTimerDisplayElement.textContent, '-00:12:345');
    assert.equal(context.timerElement.value, '01:02:001');
    button.click();
    assert.equal(context.toolTimerDisplayElement.textContent, '-00:12');
    saved.delete('player.instrument_view');
    saved.set('player.instrument_cover', 'true');
    assert.equal(context.getInstrumentView(), 'cover');
    saved.set('player.instrument_view', 'time');
    assert.equal(context.getInstrumentView(), 'time');
    context.stopTimer();
    assert.equal(context.toolTimerDisplayElement.textContent, '00:00');
    assert.equal(start().button['aria-pressed'], 'false');
    assert.equal(start().context.toolTimerDisplayElement.textContent, '00:00');
    assert.equal(start(false).context.toolTimerDisplayElement.textContent, '00:00:000');
    saved.clear();
    events.storage({ key: null });
    assert.equal(start().button['aria-pressed'], 'false');
});

test('Playable new playlist rows do not get grey styling when loading is unset', () => {
    const setGrey = vm.runInNewContext(buttonGreySource + '\nsetButtonGrey');
    const calls = [];
    const button = { classList: { toggle: (name, force) => calls.push([name, force]) } };
    setGrey(button, false || undefined);
    setGrey(button, true);
    setGrey(button, false);
    assert.deepEqual(calls, [['grey', false], ['grey', true], ['grey', false]]);
});

test('Video recording replaces playback time fields without allowing stale playback updates', () => {
    const fields = () => ({ value: '', clientWidth: 100, style: {} });
    const context = vm.createContext({
        timerElement: fields(), durationDisplayElement: fields(),
        selectionDisplayElement: fields(), remainingDisplayElement: fields(),
        toolTimerDisplayElement: null, isVideoPlayer: true,
        localStorage: { getItem: () => null },
        window: { enableInputBackgrounds: true, addEventListener() {} },
        document: { getElementById: () => null },
        audioPlayer: { currentTime: 25.512, duration: 182.8 },
        loadedAudioBuffer: null, hasActiveSelection: () => false
    });
    const timerCode = source.slice(source.indexOf('function startTimer()'), source.indexOf('// Meta helpers'));
    vm.runInContext(timerCode, context);
    context.setPlayerTimer(25512);
    context.setDurationDisplay(182.8);
    context.setRemainingDisplay(157.288);
    context.updateSelectionDisplay();
    context.showVideoRecordingTime(0);
    assert.equal(context.timerElement.value, '00:00:000');
    assert.equal(context.durationDisplayElement.value, '');
    assert.equal(context.selectionDisplayElement.value, '');
    assert.equal(context.remainingDisplayElement.value, '');
    context.setPlayerTimer(25512);
    context.setDurationDisplay(182.8);
    context.setRemainingDisplay(157.288);
    context.updateSelectionDisplay();
    context.updateTimeFieldBars();
    assert.equal(context.timerElement.value, '00:00:000');
    assert.equal(context.durationDisplayElement.style.backgroundSize, '0px 4px');
    context.showVideoRecordingTime(12345);
    assert.equal(context.timerElement.value, '00:12:345');
    assert.equal(context.remainingDisplayElement.value, '');
    context.showVideoRecordingTime(null);
    assert.equal(context.timerElement.value, '00:25:512');
    assert.equal(context.durationDisplayElement.value, '03:02:800');
    assert.equal(context.selectionDisplayElement.value, '00:00:000');
    assert.match(context.remainingDisplayElement.value, /^02:37:28[78]$/);
});
