const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const { recordingFormats } = require('../js/video_instrument.js');
const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'video_instrument.js'), 'utf8');

function node(extra = {}) {
    const callbacks = new Map();
    return {
        ...extra,
        attributes: {},
        properties: {},
        disabled: false,
        hidden: false,
        style: { setProperty(key, val) { this[key] = val; }, getPropertyValue(key) { return this[key] || ""; } },
        classList: { toggle() {} },
        setAttribute(key, value) { this.attributes[key] = value; },
        getAttribute(key) { return this.attributes[key] ?? null; },
        addEventListener(event, listener, options) {
            callbacks.set(event, [...(callbacks.get(event) || []), { listener, options }]);
        },
        removeEventListener(event, listener) {
            callbacks.set(event, (callbacks.get(event) || []).filter(item => item.listener !== listener));
        },
        async fire(event, args = {}) {
            return Promise.all([...(callbacks.get(event) || [])].map(({ listener, options }) => {
                if (options?.once) this.removeEventListener(event, listener);
                return listener({ preventDefault() {}, ...args });
            }));
        },
        children: [],
        replaceChildren() { this.children = []; this.value = ''; },
        append(child) {
            this.children.push(child);
            if (this.children.length === 1) this.value = child.value;
        }
    };
}

function harness({ saved = [], nativeFilter = true } = {}) {
    let time = 1000;
    let paused = 0;
    const timers = new Map();
    const storage = new Map(saved);
    const elements = new Map();
    const notices = [];
    const recordingTimes = [];
    const files = [];
    const requests = [];
    const tracks = [];
    const monitorCalls = [];
    const knobs = new Map();
    const bitmaps = [];
    const pixels = new Uint8ClampedArray([40, 80, 100, 255]);
    const context = { drawImage() {}, getImageData: () => ({ data: pixels }), putImageData() {} };
    if (nativeFilter) context.filter = 'none';

    const doc = node({ fullscreenElement: null });
    doc.getElementById = id => elements.get(id);
    doc.createElement = tag => node(tag === 'canvas' ? { getContext: () => context } : {});
    doc.exitFullscreen = () => { doc.fullscreenElement = null; return doc.fire('fullscreenchange'); };
    const video = node({
        ownerDocument: doc, paused: false, currentSrc: "blob:clip",
        parentElement: node({ clientWidth: 300, clientHeight: 200 }),
        readyState: 2, currentTime: 0, playbackRate: 1,
        videoWidth: 600, videoHeight: 300,
        pause() { this.paused = true; paused++; },
        async play() { this.paused = false; await this.fire('play'); },
        requestFullscreen() { doc.fullscreenElement = this; return doc.fire('fullscreenchange'); }
    });
    const recordButton = node();
    for (const id of ['video-camera', 'video-microphone', 'video-record-format', 'video-preview-camera', 'video-preview-zoom', 'video-preview-brightness', 'video-preview-contrast', 'video-preview-contrast-value', 'video-preview-grayscale',
        'video-preview-download', 'video-preview-copy', 'video-preview-info-overlay', 'video-preview-info', 'video-preview-fill', 'video-preview-zoom-value', 'video-status']) {
        elements.set(id, node());
    }
    elements.set('video-camera-preview', node({
        ownerDocument: doc, hidden: true, paused: true, readyState: 2, videoWidth: 640, videoHeight: 480,
        async play() { this.paused = false; await this.fire('playing'); },
        pause() { this.paused = true; void this.fire('pause'); },
        requestFullscreen() { doc.fullscreenElement = this; return doc.fire('fullscreenchange'); }
    }));

    class FakeRecorder {
        static isTypeSupported(type) { return type.startsWith('video/webm'); }
        constructor(input, { mimeType }) {
            Object.assign(this, node({ state: 'inactive', mimeType, input }));
        }
        start() { this.state = 'recording'; }
        stop() {
            this.state = 'inactive';
            void this.fire('dataavailable', { data: new Blob(['video bytes']) });
            void this.fire('stop');
        }
    }
    const mediaDevices = node({
        enumerateDevices: async () => [
            { kind: 'videoinput', deviceId: 'camera1', label: 'Camera A' },
            { kind: 'audioinput', deviceId: 'mic1', label: 'Mic A' }
        ],
        getUserMedia: async constraints => {
            requests.push(constraints);
            const video = node({ stop: () => { video.stopped = true; } });
            const audio = node({ stop: () => { audio.stopped = true; } });
            const local = constraints.audio === false ? [video] : [video, audio];
            tracks.push(...local);
            return { getTracks: () => local, getVideoTracks: () => [video], getAudioTracks: () => local.slice(1) };
        }
    });
    const window = node({
        MediaRecorder: FakeRecorder,
        navigator: { mediaDevices },
        performance: { now: () => time },
        setTimeout(fn) { const id = Symbol(); timers.set(id, fn); return id; },
        clearTimeout: id => timers.delete(id),
        setInterval() { return Symbol(); }, clearInterval() {},
        localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, String(v)) },
        bindKnobControl: (knob, handlers) => knobs.set(knob, handlers),
        triggerDownloadFromCanvas: canvas => bitmaps.push(canvas),
        copyBitmapToClipboard: async canvas => bitmaps.push(canvas)
    });
    vm.runInContext(source, vm.createContext({ window, File }));
    const controller = window.PekoVideoInstrument.setup({
        video, recordButton, onRecording: file => files.push(file), report: message => notices.push(message),
        monitor: stream => monitorCalls.push(stream), onRecordingTime: value => recordingTimes.push(value)
    });
    return {
        video, doc, recordButton, controller, window, elements, notices, recordingTimes, files, requests, tracks, storage, monitorCalls,
        get paused() { return paused; }, get knobHandlers() { return knobs.get(elements.get('video-preview-zoom')); },
        knobs, bitmaps, context, pixels,
        advance() {
            time += 550;
            const current = Array.from(timers.values());
            timers.clear();
            current.forEach(fn => fn());
        }
    };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

test('recording presents only supported video containers and retains the exact requested MIME', () => {
    assert.deepEqual(recordingFormats(undefined), []);
    const formats = recordingFormats({
        isTypeSupported: t => t === 'video/webm;codecs=vp9,opus' || t === 'video/mp4'
    });
    assert.deepEqual(formats.map(o => [o.name, o.mimeType]), [
        ['WebM', 'video/webm;codecs=vp9,opus'], ['MP4', 'video/mp4']
    ]);
});

test('single clicks pause and resume immediately after fullscreen gestures', async () => {
    const p = harness();
    const click = detail => p.video.fire('click', { detail });
    const doubleClick = async () => {
        await click(1);
        await click(2);
        await p.video.fire('dblclick', { detail: 2 });
    };
    await doubleClick();
    assert.equal(p.doc.fullscreenElement, p.video);
    assert.equal(p.video.paused, false);

    await doubleClick();
    assert.equal(p.doc.fullscreenElement, null);
    assert.equal(p.video.paused, false);
    // Browsers can continue counting clicks across a fullscreen transition.
    await click(3);
    p.advance();
    assert.equal(p.video.paused, true);

    await doubleClick();
    assert.equal(p.doc.fullscreenElement, p.video);
    assert.equal(p.video.paused, true);
    await p.doc.fire('keydown', { key: 'Escape' });
    assert.equal(p.doc.fullscreenElement, null);
    await click(1);
    p.advance();
    assert.equal(p.video.paused, false);
    assert.equal(p.paused, 1);
});

test('double taps toggle fullscreen without swallowing the next single tap', async () => {
    const p = harness();
    const tap = async timeStamp => {
        const event = { pointerType: 'touch', pointerId: 1, isPrimary: true, clientX: 50, clientY: 50, timeStamp };
        await p.video.fire('pointerdown', event);
        await p.video.fire('pointerup', event);
        await p.video.fire('click', { pointerType: 'touch', timeStamp });
    };
    await tap(1000);
    await tap(1100);
    assert.equal(p.doc.fullscreenElement, p.video);
    await tap(1200);
    await tap(1300);
    assert.equal(p.doc.fullscreenElement, null);
    assert.equal(p.video.paused, false);
    await tap(1400);
    p.advance();
    assert.equal(p.video.paused, true);
    await tap(2000);
    p.advance();
    assert.equal(p.video.paused, false);
});

test('preview zoom uses a continuous fit-based scale and persists only preview state', () => {
    const p = harness();
    assert.equal(p.video.style['--video-preview-scale'], '1');
    p.knobHandlers.drag(1, 3.265);
    assert.equal(p.video.style['--video-preview-scale'], '1.03265');
    assert.equal(p.storage.get('video_player.preview_zoom'), '1.03265');
    assert.match(p.elements.get('video-preview-zoom').attributes['aria-valuetext'], /103.27%/);
    p.controller.resetZoom();
    assert.equal(p.elements.get('video-preview-zoom').attributes['aria-valuetext'], 'Fit');
});

test('Fill covers the viewport, follows resize, releases on manual zoom, and toggles off', async () => {
    const p = harness();
    const fill = p.elements.get('video-preview-fill');
    assert.equal(fill.attributes['aria-pressed'], 'false');
    await fill.fire('click');
    assert.equal(fill.attributes['aria-pressed'], 'true');
    assert.equal(p.video.style['--video-preview-scale'], '1.34');
    p.video.parentElement.clientWidth = 100;
    p.video.parentElement.clientHeight = 500;
    await p.video.fire('resize');
    assert.equal(p.video.style['--video-preview-scale'], '10');
    assert.equal(p.elements.get('video-preview-zoom').attributes['aria-valuemax'], '1000');
    p.knobHandlers.nudge(-1);
    assert.equal(fill.attributes['aria-pressed'], 'false');
    assert.equal(p.video.style['--video-preview-scale'], '4');
    await fill.fire('click');
    await fill.fire('click');
    assert.equal(p.video.style['--video-preview-scale'], '1');
    assert.equal(p.storage.get('video_player.preview_fill'), 'false');
});

test('Fill persists and Info uses the actual preview state', async () => {
    const p = harness({ saved: [['video_player.preview_fill', 'true']] });
    const fill = p.elements.get('video-preview-fill');
    assert.equal(fill.attributes['aria-pressed'], 'true');
    await p.elements.get('video-preview-info').fire('click');
    const info = p.elements.get('video-preview-info-overlay').textContent;
    assert.match(info, /Resolution: 600 × 300 px/);
    assert.match(info, /Aspect ratio: 2:1/);
    assert.match(info, /Viewport: 300 × 200 px/);
    assert.match(info, /Zoom: 134\.000% \(Fill\)/);
    assert.match(info, /Speed: 100\.000%/);
    assert.match(info, /Brightness: 100\.000%/);
    assert.match(info, /Contrast: 100\.000%/);
    assert.match(info, /Grayscale: Off/);
    p.controller.resetZoom();
    assert.equal(fill.attributes['aria-pressed'], 'false');
    assert.equal(p.video.style['--video-preview-scale'], '1');
});

test('Brightness defaults to original, composes with Grayscale and applies to both bitmap actions', async () => {
    const p = harness();
    const control = p.elements.get('video-preview-brightness');
    const knob = p.knobs.get(control);
    const filter = () => p.video.parentElement.style['--video-preview-filter'];
    assert.equal(filter(), 'none');
    assert.equal(control.attributes['aria-valuetext'], '100%');
    knob.drag(1, -30.245);
    assert.equal(control.attributes['aria-valuetext'], '69.755%');
    assert.equal(p.storage.get('video_player.preview_brightness'), '0.69755');
    await p.elements.get('video-preview-grayscale').fire('click');
    assert.equal(filter(), 'grayscale(1) brightness(0.69755)');
    for (const action of ['download', 'copy']) {
        await p.elements.get(`video-preview-${action}`).fire('click');
        assert.equal(p.context.filter, filter());
    }
    assert.equal(p.bitmaps.length, 2);
    knob.home();
    assert.equal(filter(), 'grayscale(1) brightness(0.01)');
    knob.end();
    assert.equal(control.attributes['aria-valuetext'], '200%');
    knob.reset();
    assert.equal(filter(), 'grayscale(1)');
});

test('Brightness stops at 1% on old saved settings, keyboard and drag', () => {
    const p = harness({ saved: [['video_player.preview_brightness', '0']] });
    const control = p.elements.get('video-preview-brightness');
    const knob = p.knobs.get(control);
    assert.equal(control.attributes['aria-valuemin'], '1');
    assert.equal(control.attributes['aria-valuetext'], '1%');
    assert.equal(p.video.parentElement.style['--video-preview-filter'], 'brightness(0.01)');
    assert.equal(control.style['--knob-angle'], '-135deg');
    knob.nudge(-1);
    assert.equal(control.attributes['aria-valuetext'], '1%');
    knob.drag(1, -500);
    assert.equal(control.attributes['aria-valuetext'], '1%');
    knob.reset();
    assert.equal(control.attributes['aria-valuetext'], '100%');
    assert.equal(control.style['--knob-angle'], '0deg');
});

test('saved Brightness loads and works on bitmap canvases without CSS filter support', async () => {
    const p = harness({ saved: [['video_player.preview_brightness', '1.5']], nativeFilter: false });
    const control = p.elements.get('video-preview-brightness');
    assert.equal(control.attributes['aria-valuetext'], '150%');
    await p.elements.get('video-preview-download').fire('click');
    assert.deepEqual([...p.pixels], [60, 120, 150, 255]);
});

test('Contrast is independent, persistent and composed for playback, live preview and bitmap capture', async () => {
    const p = harness();
    const control = p.elements.get('video-preview-contrast');
    const field = p.elements.get('video-preview-contrast-value');
    const knob = p.knobs.get(control);
    const filter = () => p.video.parentElement.style['--video-preview-filter'];
    assert.equal(filter(), 'none');
    assert.equal(control.attributes['aria-valuetext'], '100%');
    field.value = '125';
    await field.fire('change');
    assert.equal(filter(), 'contrast(1.25)');
    assert.equal(p.storage.get('video_player.preview_contrast'), '1.25');
    p.knobs.get(p.elements.get('video-preview-brightness')).drag(1, 10);
    await p.elements.get('video-preview-grayscale').fire('click');
    assert.equal(filter(), 'grayscale(1) brightness(1.1) contrast(1.25)');
    await p.elements.get('video-preview-download').fire('click');
    assert.equal(p.context.filter, filter());
    await p.elements.get('video-preview-camera').fire('click');
    await flush();
    await p.elements.get('video-preview-copy').fire('click');
    assert.equal(p.context.filter, filter());
    assert.equal(p.bitmaps.length, 2);
    assert.equal(p.bitmaps[1].width, 640);
    knob.home();
    assert.equal(control.attributes['aria-valuetext'], '0%');
    knob.end();
    assert.equal(control.attributes['aria-valuetext'], '200%');
    knob.reset();
    assert.equal(filter(), 'grayscale(1) brightness(1.1)');
});
test('saved Contrast works on bitmap canvases without native filters', async () => {
    const p = harness({ saved: [['video_player.preview_contrast', '1.5']], nativeFilter: false });
    assert.equal(p.elements.get('video-preview-contrast').attributes['aria-valuetext'], '150%');
    await p.elements.get('video-preview-download').fire('click');
    assert.deepEqual([...p.pixels], [0, 56, 86, 255]);
});

test('touch and mouse drags pan within picture edges without pausing or opening fullscreen', async () => {
    const p = harness();
    p.knobHandlers.drag(1, 100);
    const offset = () => [p.video.style['--video-preview-pan-x'], p.video.style['--video-preview-pan-y']];
    const at = (x, y, pointerType) => ({
        pointerType, pointerId: 1, isPrimary: true, button: 0, buttons: 1,
        clientX: x, clientY: y, timeStamp: 1000
    });
    for (const pointerType of ['touch', 'mouse']) {
        await p.video.fire('pointerdown', at(10, 10, pointerType));
        await p.video.fire('pointermove', at(210, 110, pointerType));
        await p.video.fire('pointerup', at(210, 110, pointerType));
        await p.video.fire('click', { detail: 1, pointerType });
        await p.video.fire('dblclick', { detail: 2 });
        p.advance();
        assert.deepEqual(offset(), ['150px', '50px']);
        assert.equal(p.paused, 0);
        assert.equal(p.doc.fullscreenElement, null);
    }
    let scrollConsumed = false;
    await p.video.fire('wheel', { deltaX: 600, deltaY: 600, deltaMode: 0, preventDefault() { scrollConsumed = true; } });
    assert.deepEqual(offset(), ['-150px', '-50px']);
    assert.ok(scrollConsumed);
    p.video.parentElement.clientWidth = 400;
    await p.video.fire('resize');
    assert.deepEqual(offset(), ['-200px', '-100px']);
    p.controller.resetZoom();
    assert.deepEqual(offset(), ['0px', '0px']);
    scrollConsumed = false;
    await p.video.fire('wheel', { deltaX: 600, deltaY: 600, deltaMode: 0, preventDefault() { scrollConsumed = true; } });
    assert.equal(scrollConsumed, false);
    await p.video.fire('pointerdown', at(100, 100, 'mouse'));
    await p.video.fire('pointerup', at(100, 100, 'mouse'));
    await p.video.fire('click', { detail: 1 });
    p.advance();
    assert.equal(p.paused, 1);
});

test('camera preview honors inputs, recording delivers a typed File, and releases the tracks', async () => {
    const p = harness();
    await flush();
    p.elements.get('video-camera').value = 'camera1';
    p.elements.get('video-microphone').value = 'mic1';
    await p.elements.get('video-preview-camera').fire('click');
    await flush();
    assert.equal(p.requests[0].video.deviceId.exact, 'camera1');
    assert.equal(p.requests[0].audio.deviceId.exact, 'mic1');
    assert.equal(p.controller.isPreviewing(), true);
    assert.equal(p.video.hidden, true);
    assert.equal(p.elements.get('video-camera-preview').muted, true);
    await p.recordButton.fire('click');
    assert.equal(p.controller.isRecording(), true);
    assert.equal(p.elements.get('video-camera').disabled, true);
    await p.recordButton.fire('click');
    await flush();
    assert.equal(p.files.length, 1);
    assert.equal(p.files[0].type, 'video/webm');
    assert.match(p.files[0].name, /\.webm$/);
    assert.equal(p.files[0].size, 11);
    assert.equal(p.tracks.every(track => track.stopped), true);
    assert.equal(p.video.hidden, false);
    assert.equal(p.controller.isRecording(), false);
});

test('camera preview zooms, toggles pause and monitoring, and has its own picture fullscreen', async () => {
    const p = harness();
    await flush();
    await p.elements.get('video-preview-camera').fire('click');
    await flush();
    const preview = p.elements.get('video-camera-preview');
    assert.equal(p.monitorCalls.at(-1), preview.srcObject);
    p.knobHandlers.drag(1, 20);
    assert.equal(preview.style['--video-preview-scale'], '1.2');
    await preview.fire('click', { detail: 1 });
    p.advance();
    assert.equal(preview.paused, true);
    assert.equal(p.monitorCalls.at(-1), null);
    assert.ok(p.tracks.every(track => !track.stopped));
    await preview.fire('click', { detail: 1 });
    p.advance();
    await flush();
    assert.equal(preview.paused, false);
    assert.equal(p.monitorCalls.at(-1), preview.srcObject);
    await preview.fire('click', { detail: 1 });
    await preview.fire('click', { detail: 2 });
    p.advance();
    assert.equal(p.doc.fullscreenElement, preview);
    assert.equal(preview.paused, false);
    p.controller.stopPreview();
    assert.equal(p.doc.fullscreenElement, null);
    assert.equal(p.monitorCalls.at(-1), null);
});

test('camera-only capture can omit the microphone and videos are not imported when leaving', async () => {
    const p = harness();
    await flush();
    p.elements.get('video-microphone').value = 'none';
    await p.recordButton.fire('click');
    await flush();
    assert.equal(p.requests[0].audio, false);
    assert.equal(p.controller.isRecording(), true);
    await p.window.fire('pagehide');
    await flush();
    assert.equal(p.files.length, 0);
    assert.equal(p.tracks.every(track => track.stopped), true);
    assert.equal(p.video.hidden, false);
});

test('recording clock starts at zero, tracks elapsed time, and stops without leaking updates', async () => {
    const p = harness();
    await flush();
    await p.recordButton.fire('click');
    await flush();
    assert.deepEqual(p.recordingTimes, [0]);
    p.advance();
    p.advance();
    assert.deepEqual(p.recordingTimes, [0, 550, 1100]);
    await p.recordButton.fire('click');
    await flush();
    assert.equal(p.recordingTimes.at(-1), null);
    const count = p.recordingTimes.length;
    p.advance();
    assert.equal(p.recordingTimes.length, count);
    await p.recordButton.fire('click');
    await flush();
    assert.equal(p.recordingTimes.at(-1), 0);
    await p.window.fire('pagehide');
    await flush();
    assert.equal(p.recordingTimes.at(-1), null);
    p.advance();
    assert.equal(p.recordingTimes.at(-1), null);
});
