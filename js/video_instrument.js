// Video Player's Instrument and camera recorder. The shared Player still owns
// imports, the timeline, edits, playback controls and the Web Audio graph.
(function (root) {
    'use strict';

    const CLICK_DELAY = 475;
    const PAN_DRAG_THRESHOLD = 6;
    const MIN_ZOOM = 1;
    const MAX_ZOOM = 4;
    const MIN_BRIGHTNESS = 0.01;
    const DEFAULT_BRIGHTNESS = 1;
    const MAX_BRIGHTNESS = 2;
    const MIN_CONTRAST = 0;
    const DEFAULT_CONTRAST = 1;
    const MAX_CONTRAST = 2;
    const ZOOM_KEY = 'video_player.preview_zoom';
    const FILL_KEY = 'video_player.preview_fill';
    const FORMATS = [
        { key: 'webm', name: 'WebM', type: 'video/webm', choices: [
            'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'
        ] },
        { key: 'mp4', name: 'MP4', type: 'video/mp4', choices: [
            'video/mp4;codecs=avc1.42001f,mp4a.40.2', 'video/mp4'
        ] }
    ];

    function recordingFormats(Recorder = root.MediaRecorder) {
        if (typeof Recorder?.isTypeSupported !== 'function') return [];
        return FORMATS.flatMap(format => {
            const mimeType = format.choices.find(type => Recorder.isTypeSupported(type));
            return mimeType ? [{ ...format, mimeType }] : [];
        });
    }

    function createPreviewPan(video) {
        const viewport = video.parentElement;
        let scale = MIN_ZOOM;
        let x = 0;
        let y = 0;

        function bounds() {
            const width = viewport?.clientWidth || 0;
            const height = viewport?.clientHeight || 0;
            if (!width || !height || !video.videoWidth || !video.videoHeight || scale === MIN_ZOOM) return [0, 0];
            const fit = Math.min(width / video.videoWidth, height / video.videoHeight);
            return [
                Math.max(0, (fit * video.videoWidth * scale - width) / 2),
                Math.max(0, (fit * video.videoHeight * scale - height) / 2)
            ];
        }

        function render() {
            const [maxX, maxY] = bounds();
            video.style.setProperty('--video-preview-pan-x', `${x * maxX}px`);
            video.style.setProperty('--video-preview-pan-y', `${y * maxY}px`);
            video.classList.toggle('video-can-pan', maxX > 0 || maxY > 0);
        }

        const reset = () => {
            x = y = 0;
            render();
        };
        video.addEventListener('resize', render);
        video.addEventListener('loadedmetadata', render);
        video.addEventListener('emptied', reset);
        if (viewport && root.ResizeObserver) new root.ResizeObserver(render).observe(viewport);

        const clamp = value => Math.max(-1, Math.min(1, value));
        return {
            setScale(value) {
                scale = value;
                video.style.setProperty('--video-preview-scale', String(scale));
                if (scale === MIN_ZOOM) reset();
                else render();
            },
            canMove: () => bounds().some(value => value > 0),
            move(dx, dy) {
                const [maxX, maxY] = bounds();
                const nextX = maxX ? clamp(x + dx / maxX) : x;
                const nextY = maxY ? clamp(y + dy / maxY) : y;
                if (x === nextX && y === nextY) return false;
                x = nextX;
                y = nextY;
                render();
                return true;
            }
        };
    }

    function bindPicture(video, pan, report) {
        let playbackTimer = null;
        let pointer = null;
        let skipClick = false;
        let lastTouch = null;
        const doc = video.ownerDocument;
        const cancelPlaybackToggle = () => {
            if (playbackTimer !== null) root.clearTimeout(playbackTimer);
            playbackTimer = null;
        };

        async function toggleFullscreen() {
            cancelPlaybackToggle();
            try {
                if (doc.fullscreenElement === video) await doc.exitFullscreen();
                else if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen();
                else if (video.requestFullscreen) await video.requestFullscreen();
                else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
                else report('Video fullscreen is not available in this browser.');
            } catch (error) {
                report('Could not open or close video fullscreen. ' + (error.message || ''));
            }
        }

        const schedulePlaybackToggle = () => {
            cancelPlaybackToggle();
            const fullscreen = doc.fullscreenElement === video || Boolean(video.webkitDisplayingFullscreen);
            // Wait for the second click or tap before changing playback.
            playbackTimer = root.setTimeout(() => {
                playbackTimer = null;
                if (fullscreen !== (doc.fullscreenElement === video || Boolean(video.webkitDisplayingFullscreen))) return;
                if (!video.paused) video.pause();
                else if (video.currentSrc || video.srcObject) {
                    video.play().catch(error => report('Could not resume playback. ' + (error.message || '')));
                }
            }, CLICK_DELAY);
        };

        const canPan = () => doc.fullscreenElement !== video && !video.webkitDisplayingFullscreen && pan.canMove();
        const clearPointer = () => {
            pointer = null;
            video.classList.toggle('video-panning', false);
        };
        video.addEventListener('pointerdown', event => {
            if (!event.isPrimary || event.button > 0) return;
            skipClick = false;
            pointer = { start: event, x: event.clientX, y: event.clientY, dragged: false };
        });
        video.addEventListener('pointermove', event => {
            if (event.pointerId !== pointer?.start.pointerId) return;
            if (event.pointerType === 'mouse' && event.buttons === 0) {
                clearPointer();
                return;
            }
            if (!canPan()) return;
            if (!pointer.dragged) {
                if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < PAN_DRAG_THRESHOLD) return;
                pointer.dragged = skipClick = true;
                lastTouch = null;
                cancelPlaybackToggle();
                video.setPointerCapture?.(event.pointerId);
                video.classList.toggle('video-panning', true);
            }
            pan.move(event.clientX - pointer.x, event.clientY - pointer.y);
            pointer.x = event.clientX;
            pointer.y = event.clientY;
            event.preventDefault();
        });
        video.addEventListener('dragstart', event => event.preventDefault());
        video.addEventListener('pointercancel', event => {
            if (event.pointerId !== pointer?.start.pointerId) return;
            lastTouch = null;
            clearPointer();
        });
        video.addEventListener('lostpointercapture', event => {
            if (event.pointerId === pointer?.start.pointerId) clearPointer();
        });
        video.addEventListener('wheel', event => {
            if (!canPan() || event.ctrlKey || event.metaKey) return;
            const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? video.parentElement.clientHeight : 1;
            const horizontal = event.shiftKey && !event.deltaX;
            const dx = horizontal ? event.deltaY : event.deltaX;
            const dy = horizontal ? 0 : event.deltaY;
            if (pan.move(-dx * unit, -dy * unit)) event.preventDefault();
        }, { passive: false });
        video.addEventListener('pointerup', event => {
            if (event.pointerId !== pointer?.start.pointerId) return;
            const { start, dragged } = pointer;
            clearPointer();
            if (dragged || event.pointerType !== 'touch') return;
            const near = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) <= 24;
            if (!near(start, event) || event.timeStamp - start.timeStamp > CLICK_DELAY) return;
            const repeat = playbackTimer !== null && lastTouch &&
                event.timeStamp - lastTouch.timeStamp <= CLICK_DELAY && near(lastTouch, event);
            lastTouch = event;
            // Video fullscreen may receive touch pointer events but suppress
            // synthetic clicks. A real touch pointerup retains user activation.
            if (repeat) void toggleFullscreen();
            else schedulePlaybackToggle();
        });
        video.addEventListener('click', event => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            // Ignore native playback toggles and the synthetic click after a tap.
            event.preventDefault();
            if (skipClick || event.pointerType === 'touch' || (lastTouch && event.timeStamp - lastTouch.timeStamp < 40)) return;
            lastTouch = null;
            if (playbackTimer !== null) void toggleFullscreen();
            else schedulePlaybackToggle();
        });
        // The click pair already handled fullscreen. Do not let the native
        // double-click toggle it a second time.
        video.addEventListener('dblclick', event => event.preventDefault());
        doc.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || (doc.fullscreenElement !== video && !video.webkitDisplayingFullscreen)) return;
            event.preventDefault();
            void toggleFullscreen();
        }, true);
        video.addEventListener('emptied', cancelPlaybackToggle);
        root.addEventListener('pagehide', cancelPlaybackToggle);
    }

    function bindZoom(video, knob, pans, preview) {
        if (!knob) return () => {};
        const doc = video.ownerDocument;
        const field = doc.getElementById('video-preview-zoom-value');
        const fillButton = doc.getElementById('video-preview-fill');
        const viewport = video.parentElement;
        let scale = MIN_ZOOM;
        let filling = false;
        try { filling = root.localStorage.getItem(FILL_KEY) === 'true'; } catch (_) { /* Default off. */ }
        function reflectFill(persist = true) {
            fillButton?.classList.toggle('button-on', filling);
            fillButton?.setAttribute('aria-pressed', String(filling));
            if (persist) {
                try { root.localStorage.setItem(FILL_KEY, String(filling)); } catch (_) { /* Preview still works. */ }
            }
        }
        function setZoom(value, persist = true) {
            const max = filling && Number.isFinite(value) ? Math.max(MAX_ZOOM, value) : MAX_ZOOM;
            scale = Number.isFinite(value) ? Math.max(MIN_ZOOM, Math.min(max, value)) : MIN_ZOOM;
            const percent = Number((scale * 100).toFixed(2));
            if (field) {
                field.max = String(Math.ceil(max * 100));
                field.value = String(Math.round(scale * 100));
            }
            pans.forEach(pan => pan.setScale(scale));
            knob.style.setProperty('--knob-angle', `${-135 + (scale - MIN_ZOOM) / (max - MIN_ZOOM) * 270}deg`);
            knob.setAttribute('role', 'slider');
            knob.setAttribute('aria-valuemin', String(MIN_ZOOM * 100));
            knob.setAttribute('aria-valuemax', String(Math.ceil(max * 100)));
            knob.setAttribute('aria-valuenow', String(percent));
            knob.setAttribute('aria-valuetext', scale === MIN_ZOOM ? 'Fit' : `${percent}% of fit`);
            if (persist) {
                try { root.localStorage.setItem(ZOOM_KEY, String(scale)); } catch (_) { /* Preview still works. */ }
            }
        }
        function applyFill() {
            if (!filling) return;
            const picture = preview?.srcObject && !preview.hidden ? preview : video;
            const width = viewport?.clientWidth || 0;
            const height = viewport?.clientHeight || 0;
            if (!width || !height || !picture.videoWidth || !picture.videoHeight) return;
            const x = width * picture.videoHeight;
            const y = height * picture.videoWidth;
            // Round up to the next full percentage so no subpixel bar remains.
            setZoom(Math.ceil(100 * Math.max(x, y) / Math.min(x, y)) / 100);
        }
        function manualZoom(value) {
            if (filling) {
                filling = false;
                reflectFill();
            }
            setZoom(value);
        }
        const reset = () => manualZoom(MIN_ZOOM);
        let saved;
        try { saved = Number.parseFloat(root.localStorage.getItem(ZOOM_KEY)); } catch (_) { /* Use Fit. */ }
        setZoom(filling ? MIN_ZOOM : saved, false);
        reflectFill(false);
        applyFill();
        fillButton?.addEventListener('click', () => {
            filling = !filling;
            reflectFill();
            setZoom(MIN_ZOOM);
            applyFill();
        });
        field?.addEventListener('change', () => {
            const value = Number.parseFloat(field.value);
            manualZoom(Number.isFinite(value) ? value / 100 : scale);
        });
        for (const picture of [video, preview].filter(Boolean)) {
            for (const event of ['resize', 'loadedmetadata', 'playing', 'emptied']) picture.addEventListener(event, applyFill);
        }
        if (viewport && root.ResizeObserver) new root.ResizeObserver(applyFill).observe(viewport);
        if (preview && root.MutationObserver) {
            new root.MutationObserver(applyFill).observe(preview, { attributes: true, attributeFilter: ['hidden'] });
        }
        const connect = () => {
            if (typeof root.bindKnobControl !== 'function') return;
            root.bindKnobControl(knob, {
                get: () => scale,
                nudge: direction => manualZoom(scale + direction * 0.05),
                drag: (startingValue, delta) => manualZoom(startingValue + delta / 100),
                home: reset,
                end: () => manualZoom(MAX_ZOOM),
                reset
            });
        };
        if (typeof root.bindKnobControl === 'function') connect();
        else doc.addEventListener('DOMContentLoaded', connect, { once: true });
        return reset;
    }

    const stopTracks = stream => stream?.getTracks().forEach(track => track.stop());
    const baseType = type => (type || '').split(';')[0].trim().toLowerCase();

    function pictureFilter(grayscale, brightness, contrast) {
        return [grayscale ? 'grayscale(1)' : '', brightness === DEFAULT_BRIGHTNESS ? '' : `brightness(${brightness})`,
            contrast === DEFAULT_CONTRAST ? '' : `contrast(${contrast})`]
            .filter(Boolean).join(' ') || 'none';
    }

    function previewFrame(video, grayscale, brightness, contrast) {
        if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
            throw new Error('No video frame is available.');
        }
        const canvas = video.ownerDocument.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('This browser cannot capture a video frame.');
        const filter = pictureFilter(grayscale, brightness, contrast);
        const nativeFilter = typeof context.filter === 'string';
        if (nativeFilter && filter !== 'none') context.filter = filter;
        context.drawImage(video, 0, 0);
        if (!nativeFilter && filter !== 'none') {
            const frame = context.getImageData(0, 0, canvas.width, canvas.height);
            for (let i = 0; i < frame.data.length; i += 4) {
                const gray = frame.data[i] * 0.2126 + frame.data[i + 1] * 0.7152 + frame.data[i + 2] * 0.0722;
                for (let channel = 0; channel < 3; channel++) {
                    const bright = Math.min(255, (grayscale ? gray : frame.data[i + channel]) * brightness);
                    frame.data[i + channel] = (bright - 127.5) * contrast + 127.5;
                }
            }
            context.putImageData(frame, 0, 0);
        }
        return canvas;
    }

    function bindPreviewTools(video, preview, report, getSourceFile, inspectFile, loadSaved, saveChoice, getRecorder) {
        const doc = video.ownerDocument;
        const download = doc.getElementById('video-preview-download');
        const copy = doc.getElementById('video-preview-copy');
        const brightnessKnob = doc.getElementById('video-preview-brightness');
        const brightnessField = doc.getElementById('video-preview-brightness-value');
        const contrastKnob = doc.getElementById('video-preview-contrast');
        const contrastField = doc.getElementById('video-preview-contrast-value');
        const grayscaleButton = doc.getElementById('video-preview-grayscale');
        const infoButton = doc.getElementById('video-preview-info');
        const overlay = doc.getElementById('video-preview-info-overlay');
        if (!overlay) return () => {};

        const viewport = video.parentElement;
        const inspected = new WeakMap();
        let brightness = DEFAULT_BRIGHTNESS;
        let contrast = DEFAULT_CONTRAST;
        let grayscale = loadSaved('preview_grayscale') === 'true';
        let info = loadSaved('preview_info') === 'true';
        let timer = null;
        let lastSource = null;
        let sample = null;
        let playbackFps = null;
        const activeVideo = () => preview?.srcObject && !preview.hidden ? preview : video;
        const hasFrame = picture => picture.readyState >= 2 && picture.videoWidth > 0 && picture.videoHeight > 0;
        const number = value => Number.isFinite(value) && value > 0 ? value.toFixed(3) : '–';
        const rate = value => Number.isFinite(value) && value > 0 ? `${(value / 1000).toFixed(3)} kb/s` : '–';

        function source(picture) {
            const track = picture === preview ? picture.srcObject?.getVideoTracks()[0] : null;
            const file = picture === video ? getSourceFile() : null;
            return {
                track, file,
                name: track?.label || file?.name || (picture === preview ? 'Camera preview' : 'Video')
            };
        }

        function fileDetails(file) {
            if (!file || !inspectFile) return null;
            if (!inspected.has(file)) {
                inspected.set(file, null);
                Promise.resolve().then(() => inspectFile(file)).then(details => {
                    inspected.set(file, details);
                    sync();
                }, () => { /* Playback can support files the metadata reader does not. */ });
            }
            return inspected.get(file);
        }

        function renderInfo(picture) {
            if (!hasFrame(picture)) {
                sample = null;
                playbackFps = null;
                overlay.textContent = 'No video frame available.';
                return;
            }
            const { track, file, name } = source(picture);
            const sourceKey = track || file || picture.currentSrc;
            if (lastSource !== sourceKey) {
                lastSource = sourceKey;
                sample = null;
                playbackFps = null;
            }
            const details = fileDetails(file);
            const quality = picture.getVideoPlaybackQuality?.();
            const dropped = quality?.droppedVideoFrames;
            const displayed = quality && quality.totalVideoFrames - dropped;
            if (!picture.paused && !picture.seeking && !picture.ended && Number.isFinite(displayed)) {
                const now = root.performance.now();
                if (!sample || displayed < sample.frames) sample = { now, frames: displayed };
                else if (now - sample.now >= 750) {
                    playbackFps = (displayed - sample.frames) * 1000 / (now - sample.now);
                    sample = { now, frames: displayed };
                }
            } else sample = null;

            const lines = [`${track ? 'Camera' : file ? 'File name' : 'Source'}: ${name}`, `Resolution: ${picture.videoWidth} × ${picture.videoHeight} px`];
            const gcd = (a, b) => b ? gcd(b, a % b) : a;
            const divisor = gcd(picture.videoWidth, picture.videoHeight);
            const zoom = Number(picture.style.getPropertyValue('--video-preview-scale')) || 1;
            const filling = doc.getElementById('video-preview-fill')?.getAttribute('aria-pressed') === 'true';
            lines.push(`Aspect ratio: ${picture.videoWidth / divisor}:${picture.videoHeight / divisor}`);
            lines.push(`Viewport: ${viewport.clientWidth} × ${viewport.clientHeight} px`);
            lines.push(`Zoom: ${(zoom * 100).toFixed(3)}%${filling ? ' (Fill)' : ''}`);
            if (!track && Number.isFinite(picture.playbackRate)) lines.push(`Speed: ${(picture.playbackRate * 100).toFixed(3)}%`);
            lines.push(`Brightness: ${(brightness * 100).toFixed(3)}%`);
            lines.push(`Contrast: ${(contrast * 100).toFixed(3)}%`);
            lines.push(`Grayscale: ${grayscale ? 'On' : 'Off'}`);
            if (track) {
                lines.push(`Camera FPS: ${number(track.getSettings?.().frameRate)}`);
            } else if (Number.isFinite(details?.fps) && details.fps > 0) {
                lines.push(`Source FPS (sample): ${number(details.fps)}`);
            }
            lines.push(`Playback FPS: ${number(playbackFps)}`);
            lines.push(`Dropped frames: ${quality?.totalVideoFrames > 0 && Number.isFinite(dropped) ? dropped : '–'}`);
            if (track) {
                const recorder = getRecorder();
                lines.push(recorder ? `Recording video bitrate (target): ${rate(recorder.videoBitsPerSecond)}`
                    : 'Bitrate: Not encoded');
            } else if (Number.isFinite(details?.bitrate) && details.bitrate > 0) {
                lines.push(`Video bitrate (sample): ${rate(details.bitrate)}`);
            } else {
                lines.push(`File bitrate (average): ${rate(file?.size * 8 / picture.duration)}`);
            }
            if (details?.codec) lines.push(`Codec: ${details.codec.toUpperCase()}`);
            const text = lines.join('\n');
            if (overlay.textContent !== text) overlay.textContent = text;
        }

        function sync() {
            const picture = activeVideo();
            if (download) download.disabled = !hasFrame(picture);
            if (copy) copy.disabled = !hasFrame(picture);
            if (info) renderInfo(picture);
        }

        function setToggle(button, active) {
            button?.classList.toggle('button-on', active);
            button?.setAttribute('aria-pressed', String(active));
        }

        function syncPictureFilter() {
            viewport.style.setProperty('--video-preview-filter', pictureFilter(grayscale, brightness, contrast));
            setToggle(grayscaleButton, grayscale);
        }

        function bindPictureKnob(knob, field, key, min, neutral, max, get, assign) {
            if (!knob) return;
            function set(value, persist = true) {
                value = Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : neutral;
                assign(value);
                const percent = Number((value * 100).toFixed(3));
                if (field) field.value = String(Math.round(value * 100));
                const offset = value - neutral;
                const span = offset < 0 ? neutral - min : max - neutral;
                knob.style.setProperty('--knob-angle', `${offset / span * 135}deg`);
                knob.setAttribute('role', 'slider');
                knob.setAttribute('aria-valuemin', String(min * 100));
                knob.setAttribute('aria-valuemax', String(max * 100));
                knob.setAttribute('aria-valuenow', String(percent));
                knob.setAttribute('aria-valuetext', `${percent}%`);
                if (persist) saveChoice(key, value);
                syncPictureFilter();
            }
            set(Number.parseFloat(loadSaved(key)), false);
            field?.addEventListener('change', () => {
                const value = Number.parseFloat(field.value);
                set(Number.isFinite(value) ? value / 100 : get());
            });
            const connect = () => root.bindKnobControl?.(knob, {
                get,
                nudge: direction => set(get() + direction * 0.01),
                drag: (startingValue, delta) => set(startingValue + delta / 100),
                home: () => set(min),
                end: () => set(max),
                reset: () => set(neutral)
            });
            if (typeof root.bindKnobControl === 'function') connect();
            else doc.addEventListener('DOMContentLoaded', connect, { once: true });
        }
        bindPictureKnob(brightnessKnob, brightnessField, 'preview_brightness',
            MIN_BRIGHTNESS, DEFAULT_BRIGHTNESS, MAX_BRIGHTNESS, () => brightness, value => { brightness = value; });
        bindPictureKnob(contrastKnob, contrastField, 'preview_contrast',
            MIN_CONTRAST, DEFAULT_CONTRAST, MAX_CONTRAST, () => contrast, value => { contrast = value; });

        function stopUpdates() {
            if (timer !== null) root.clearInterval(timer);
            timer = null;
        }

        function syncInfo() {
            overlay.hidden = !info;
            setToggle(infoButton, info);
            stopUpdates();
            sample = null;
            if (info) {
                sync();
                timer = root.setInterval(sync, 1000);
            }
        }

        grayscaleButton?.addEventListener('click', () => {
            grayscale = !grayscale;
            saveChoice('preview_grayscale', grayscale);
            syncPictureFilter();
        });
        infoButton?.addEventListener('click', () => {
            info = !info;
            saveChoice('preview_info', info);
            syncInfo();
        });
        download?.addEventListener('click', () => {
            try {
                const picture = activeVideo();
                const { file, track, name } = source(picture);
                const stem = (file ? name.replace(/\.[^.]+$/, '') : name).replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 80) || 'video';
                const suffix = track ? new Date().toISOString().replace(/[:.]/g, '-') : picture.currentTime.toFixed(3);
                root.triggerDownloadFromCanvas(previewFrame(picture, grayscale, brightness, contrast), `${stem}-${suffix}.png`);
            } catch (error) { report('Could not download bitmap. ' + error.message); }
        });
        copy?.addEventListener('click', async () => {
            try {
                await root.copyBitmapToClipboard(previewFrame(activeVideo(), grayscale, brightness, contrast));
                report('Bitmap copied.');
            } catch (error) { report('Could not copy bitmap. ' + error.message); }
        });
        for (const picture of [video, preview].filter(Boolean)) {
            for (const event of ['emptied', 'loadeddata', 'playing', 'pause', 'seeking', 'seeked', 'resize', 'ratechange']) {
                picture.addEventListener(event, sync);
            }
        }
        // Refresh actual picture controls promptly without waiting for the FPS sample interval.
        if (root.MutationObserver) {
            const observer = new root.MutationObserver(() => { if (info) sync(); });
            for (const control of [doc.getElementById('video-preview-zoom'), brightnessKnob, contrastKnob,
                grayscaleButton, doc.getElementById('video-preview-fill')].filter(Boolean)) {
                observer.observe(control, { attributes: true, attributeFilter: ['aria-valuenow', 'aria-pressed'] });
            }
        }
        if (viewport && root.ResizeObserver) new root.ResizeObserver(() => { if (info) sync(); }).observe(viewport);
        root.addEventListener('pagehide', stopUpdates);
        root.addEventListener('pageshow', syncInfo);
        syncPictureFilter();
        syncInfo();
        sync();
        return sync;
    }

    function setup({ video, recordButton, onRecording, report = () => {},
        prepareMonitor = () => {}, monitor = () => {}, getSourceFile = () => null, inspectPreviewFile,
        onRecordingTime = () => {} }) {
        if (!video || !recordButton) throw new TypeError('Video and Record button are required.');
        const doc = video.ownerDocument;
        const preview = doc.getElementById('video-camera-preview');
        const camera = doc.getElementById('video-camera');
        const microphone = doc.getElementById('video-microphone');
        const previewButton = doc.getElementById('video-preview-camera');
        const format = doc.getElementById('video-record-format');
        const status = doc.getElementById('video-status');
        const media = root.navigator?.mediaDevices;
        const options = recordingFormats();
        let stream = null;
        let pending = false;
        let generation = 0;
        let recording = null;
        let closed = false;
        let busyFinalizing = false;

        function tell(message) {
            if (status) status.textContent = message;
            report(message);
        }

        const videoPan = createPreviewPan(video);
        const previewPan = preview ? createPreviewPan(preview) : null;
        bindPicture(video, videoPan, tell);
        if (preview) {
            bindPicture(preview, previewPan, tell);
            preview.addEventListener('playing', () => {
                if (stream && preview.srcObject === stream && !preview.paused) monitor(stream);
            });
            preview.addEventListener('pause', () => {
                if (preview.paused) monitor(null);
            });
        }
        const resetZoom = bindZoom(video, doc.getElementById('video-preview-zoom'), [videoPan, previewPan].filter(Boolean), preview);

        function addOption(select, value, name) {
            const option = doc.createElement('option');
            option.value = value;
            option.textContent = name;
            select.append(option);
        }

        function selectOptions(select, entries, value = select?.value) {
            if (!select) return;
            select.replaceChildren();
            for (const [key, label] of entries) addOption(select, key, label);
            if (entries.some(([key]) => key === value)) select.value = value;
        }

        function loadSaved(key) {
            try { return root.localStorage.getItem(`video_player.${key}`); } catch (_) { return null; }
        }

        function saveChoice(key, value) {
            try { root.localStorage.setItem(`video_player.${key}`, value); } catch (_) { /* Use current choice. */ }
        }

        const syncPreviewTools = bindPreviewTools(video, preview, tell, getSourceFile, inspectPreviewFile,
            loadSaved, saveChoice, () => recording?.recorder);

        const canPreview = Boolean(media?.getUserMedia && preview);
        const canRecord = canPreview && Boolean(options.length);
        selectOptions(format, options.length ? options.map(o => [o.key, o.name]) : [['', 'Unavailable']], loadSaved('record_format'));

        function syncButtons() {
            const active = Boolean(recording);
            const previewActive = Boolean(stream);
            const unavailable = closed || pending || busyFinalizing;
            recordButton.classList.toggle('button-on', active);
            recordButton.setAttribute('aria-pressed', String(active));
            recordButton.disabled = !canRecord || unavailable || Boolean(recording?.finishing);
            recordButton.title = active ? 'Stop recording' : 'Record video';
            if (previewButton) {
                previewButton.classList.toggle('button-on', previewActive);
                previewButton.setAttribute('aria-pressed', String(previewActive));
                previewButton.disabled = !canPreview || unavailable || active;
                const name = previewActive ? 'Stop camera preview' : 'Preview camera';
                previewButton.title = name;
                previewButton.setAttribute('aria-label', name);
                previewButton.setAttribute('data-status-label', name + '.');
            }
            if (camera) camera.disabled = !canPreview || unavailable || active;
            if (microphone) microphone.disabled = !canPreview || unavailable || active;
            if (format) format.disabled = !canRecord || unavailable || active;
            syncPreviewTools();
        }

        async function refreshDevices() {
            if (!media?.enumerateDevices) return;
            try {
                const devices = await media.enumerateDevices();
                if (closed) return;
                function setDevices(select, kind, defaults, label, savedKey) {
                    if (!select) return;
                    const selection = stream ? select.value : (loadSaved(savedKey) ?? select.value);
                    const entries = devices.filter(device => device.kind === kind && device.deviceId
                        && device.deviceId !== 'default' && device.deviceId !== 'communications')
                        .map((device, i) => [device.deviceId, device.label || `${label} ${i + 1}`]);
                    selectOptions(select, [...defaults, ...entries], selection);
                }
                setDevices(camera, 'videoinput', [['', 'Default camera']], 'Camera', 'camera');
                setDevices(microphone, 'audioinput', [['', 'Default microphone'], ['none', 'None']], 'Microphone', 'microphone');
            } catch (_) { /* A working default remains usable without enumeration. */ }
        }

        function closeStream() {
            const previous = stream;
            stream = null;
            monitor(null);
            stopTracks(previous);
            if (preview) {
                if (doc.fullscreenElement === preview) doc.exitFullscreen()?.catch(() => {});
                else if (preview.webkitDisplayingFullscreen) preview.webkitExitFullscreen?.();
                preview.srcObject = null;
                preview.hidden = true;
            }
            video.hidden = false;
            syncButtons();
        }

        function stopPreview() {
            if (recording) return false;
            generation++;
            pending = false;
            closeStream();
            return true;
        }

        async function startPreview() {
            if (!canPreview || closed || pending || busyFinalizing) return null;
            if (stream) return stream;
            const ticket = ++generation;
            prepareMonitor();
            pending = true;
            syncButtons();
            const videoChoice = camera?.value || '';
            const audioChoice = microphone?.value || '';
            let next;
            try {
                next = await media.getUserMedia({
                    video: videoChoice ? { deviceId: { exact: videoChoice } } : true,
                    audio: audioChoice === 'none' ? false : audioChoice ? { deviceId: { exact: audioChoice } } : true
                });
                if (!next.getVideoTracks().length) throw new Error('No camera video track was returned.');
                if (closed || ticket !== generation) { stopTracks(next); return null; }
                video.pause();
                stream = next;
                preview.muted = true;
                preview.srcObject = next;
                video.hidden = true;
                preview.hidden = false;
                for (const track of next.getTracks()) track.addEventListener('ended', () => {
                    if (stream !== next) return;
                    if (recording) finishRecording();
                    else {
                        stopPreview();
                        tell('Camera preview ended because an input disconnected.');
                    }
                }, { once: true });
                await preview.play();
                if (closed || ticket !== generation || stream !== next) return null;
                tell(next.getAudioTracks().length
                    ? 'Camera ready. Use headphones when monitoring the microphone.'
                    : audioChoice === 'none' ? 'Camera ready. Microphone is set to None.'
                        : 'Camera ready, but no microphone track was returned.');
                void refreshDevices();
                return stream;
            } catch (error) {
                stopTracks(next);
                if (!closed && ticket === generation) {
                    closeStream();
                    tell('Could not open camera and microphone. ' + (error.message || ''));
                }
                return null;
            } finally {
                if (ticket === generation) {
                    pending = false;
                    syncButtons();
                }
            }
        }

        function updateRecordingClock(take) {
            if (recording !== take || take.finishing || closed) return;
            onRecordingTime(Math.max(0, Math.floor(root.performance.now() - take.startedAt)));
            take.clock = root.setTimeout(() => updateRecordingClock(take), 50);
        }

        function stopRecordingClock(take) {
            if (take.clock != null) root.clearTimeout(take.clock);
            take.clock = null;
        }

        function finishRecording() {
            const take = recording;
            if (!take || take.finishing) return;
            take.finishing = true;
            stopRecordingClock(take);
            syncButtons();
            if (take.recorder.state !== 'inactive') {
                try { take.recorder.stop(); }
                catch (error) {
                    take.failed = true;
                    void finalize(take);
                    if (!closed) tell('Could not stop the recording. ' + (error.message || ''));
                }
            }
        }

        async function finalize(take) {
            if (recording !== take) return;
            stopRecordingClock(take);
            recording = null;
            onRecordingTime(null);
            busyFinalizing = true;
            closeStream();
            try {
                if (closed || take.failed) return;
                const actual = baseType(take.recorder.mimeType) || take.format.type;
                if (actual !== take.format.type) throw new Error(`The browser returned ${actual}, not ${take.format.name}.`);
                if (!take.chunks.length || !take.chunks.some(blob => blob.size)) throw new Error('The recording is empty.');
                const stamp = new Date().toISOString().replace(/[:.]/g, '-');
                const file = new File(take.chunks, `pekosoft_video_${stamp}.${take.format.key}`, { type: actual });
                await onRecording(file);
                if (!closed) tell('Recording imported.');
            } catch (error) {
                if (!closed) tell('Could not open the recording. ' + (error.message || ''));
            } finally {
                take.chunks.length = 0;
                busyFinalizing = false;
                syncButtons();
            }
        }

        async function startRecording() {
            if (!canRecord || closed || pending || busyFinalizing || recording) return;
            const choice = options.find(option => option.key === (format?.value || options[0]?.key));
            if (!choice) {
                tell('Choose a supported video recording format.');
                return;
            }
            const input = stream || await startPreview();
            if (!input || recording || closed) return;
            const take = { format: choice, chunks: [], failed: false, finishing: false };
            try {
                const recorder = new root.MediaRecorder(input, { mimeType: choice.mimeType });
                take.recorder = recorder;
                const actual = baseType(recorder.mimeType);
                if (actual && actual !== choice.type) throw new Error(`The browser cannot record ${choice.name}.`);
                recording = take;
                recorder.addEventListener('dataavailable', event => {
                    if (!take.failed && !closed && event.data?.size) take.chunks.push(event.data);
                });
                recorder.addEventListener('stop', () => { void finalize(take); }, { once: true });
                recorder.addEventListener('error', event => {
                    take.failed = true;
                    if (!closed) tell('Recording stopped. ' + (event.error?.message || 'The browser reported a capture error.'));
                    // Recorder error may precede its final data and stop events.
                    // Finalize immediately and ignore any subsequent events.
                    void finalize(take);
                }, { once: true });
                recorder.start(1000);
                take.startedAt = root.performance.now();
                updateRecordingClock(take);
                syncButtons();
                tell('Recording video.');
            } catch (error) {
                if (recording === take) {
                    stopRecordingClock(take);
                    recording = null;
                    onRecordingTime(null);
                }
                closeStream();
                tell('Could not record video in ' + choice.name + '. ' + (error.message || ''));
            }
        }

        previewButton?.addEventListener('click', () => {
            if (stream) {
                stopPreview();
                tell('Camera preview stopped.');
            } else void startPreview();
        });
        recordButton.addEventListener('click', () => {
            if (recording) finishRecording();
            else void startRecording();
        });
        video.addEventListener('play', () => {
            if (recording) video.pause();
            else if (stream) stopPreview();
        });
        for (const [input, key] of [[camera, 'camera'], [microphone, 'microphone']]) {
            input?.addEventListener('change', () => {
                saveChoice(key, input.value);
                if (stream && !recording) {
                    stopPreview();
                    void startPreview();
                }
            });
        }
        format?.addEventListener('change', () => saveChoice('record_format', format.value));
        media?.addEventListener?.('devicechange', refreshDevices);
        root.addEventListener('pagehide', () => {
            closed = true;
            generation++;
            if (recording) {
                recording.failed = true;
                finishRecording();
            }
            closeStream();
            media?.removeEventListener?.('devicechange', refreshDevices);
        });
        root.addEventListener('pageshow', () => {
            if (!closed) return;
            closed = false;
            media?.addEventListener?.('devicechange', refreshDevices);
            syncButtons();
            void refreshDevices();
        });
        syncButtons();
        void refreshDevices();
        if (!canPreview) tell('Camera recording is not supported in this browser or page context.');
        else if (!canRecord) tell('No supported video recording format is available in this browser.');

        return { stopPreview, resetZoom, isRecording: () => Boolean(recording), isPreviewing: () => Boolean(stream) };
    }

    root.PekoVideoInstrument = { setup };
    if (typeof module !== 'undefined' && module.exports) module.exports = { recordingFormats };
})(typeof window === 'undefined' ? globalThis : window);
