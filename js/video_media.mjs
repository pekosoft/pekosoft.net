// Decode and render a local video without touching the original file or the preview canvas.
import {
    Input, BlobSource, MP4, QTFF, MATROSKA, WEBM, AudioBufferSink,
    CanvasSink, CanvasSource, AudioBufferSource, Output, BufferTarget,
    Mp4OutputFormat, WebMOutputFormat, canEncodeVideo, canEncodeAudio, QUALITY_HIGH
} from './vendor/mediabunny-1.66.5.mjs';

const INPUT_FORMATS = [MP4, QTFF, WEBM, MATROSKA];
const EXPORT_FORMATS = [
    { id: 'webm', label: 'WebM', extension: 'webm', mime: 'video/webm', video: ['vp9', 'vp8'], audio: 'opus', output: WebMOutputFormat },
    { id: 'mp4', label: 'MP4', extension: 'mp4', mime: 'video/mp4', video: ['avc'], audio: 'aac', output: Mp4OutputFormat }
];
const MAX_WAVEFORM_SAMPLES = 128 * 1024 * 1024;
const EPSILON = 1e-6;

function inputFrom(file) {
    if (!(file instanceof Blob) || !file.size) throw new TypeError('Choose a nonempty video file.');
    return new Input({ source: new BlobSource(file), formats: INPUT_FORMATS });
}

async function describe(input) {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error('This file does not contain a video track.');
    const audio = await input.getPrimaryAudioTrack();
    const tracks = audio ? [video, audio] : [video];
    // Negative encoder pre-roll is not part of the playable timeline.
    const origin = Math.max(0, await input.getFirstTimestamp(tracks));
    const end = await input.computeDuration(tracks);
    const duration = end - origin;
    if (!(duration > 0) || !Number.isFinite(duration)) throw new Error('The video duration is unavailable.');
    const [width, height, channels, rate] = await Promise.all([
        video.getDisplayWidth(), video.getDisplayHeight(), audio?.getNumberOfChannels(), audio?.getSampleRate()
    ]);
    return { video, audio, origin, duration, width, height, channels, rate };
}

function throwIfAborted(signal) {
    signal?.throwIfAborted();
}

function createBuffer(context, channels, length, sampleRate) {
    return context
        ? context.createBuffer(channels, length, sampleRate)
        : new AudioBuffer({ numberOfChannels: channels, length, sampleRate });
}

function copyAudioOverlap(chunk, from, programOrigin, target, destination) {
    const rate = target.sampleRate;
    const sourceIndex = Math.round((chunk.timestamp - programOrigin) * rate);
    const first = Math.max(sourceIndex, from);
    const last = Math.min(sourceIndex + chunk.buffer.length, from + target.length);
    if (first >= last) return;
    if (chunk.buffer.sampleRate !== rate || chunk.buffer.numberOfChannels !== target.numberOfChannels) {
        throw new Error('The audio layout changes within this video and cannot be rendered.');
    }
    for (let channel = 0; channel < target.numberOfChannels; channel++) {
        const data = chunk.buffer.getChannelData(channel).subarray(first - sourceIndex, last - sourceIndex);
        target.copyToChannel(data, channel, destination + first - from);
    }
}

export async function inspectVideo(file, context) {
    const input = inputFrom(file);
    try {
        const { audio, duration, origin, width, height, channels, rate } = await describe(input);
        if (!audio) return { audioBuffer: null, duration, hasAudio: false, width, height };
        if (!(await audio.canDecode())) throw new Error('This browser cannot decode the video’s audio track for the waveform.');
        const length = Math.max(1, Math.round(duration * rate));
        if (length * channels > MAX_WAVEFORM_SAMPLES) {
            throw new Error('This video’s audio is too large to analyze in the browser.');
        }
        const audioBuffer = createBuffer(context, channels, length, rate);
        for await (const chunk of new AudioBufferSink(audio).buffers()) {
            copyAudioOverlap(chunk, 0, origin, audioBuffer, 0);
        }
        return { audioBuffer, duration, hasAudio: true, width, height };
    } finally {
        input.dispose();
    }
}

export async function inspectVideoPreview(file) {
    const input = inputFrom(file);
    try {
        const track = await input.getPrimaryVideoTrack();
        if (!track) return null;
        const [codec, stats] = await Promise.all([
            track.getCodec(), track.computePacketStats(120)
        ]);
        return { codec, fps: stats.averagePacketRate, bitrate: stats.averageBitrate };
    } finally {
        input.dispose();
    }
}

async function availableFormats(info) {
    if (!(await info.video.canDecode()) || (info.audio && !(await info.audio.canDecode()))) return [];
    const { width, height, audio, channels, rate } = info;
    const formats = await Promise.all(EXPORT_FORMATS.map(async spec => {
        let outputRate = rate;
        if (audio) {
            const canEncodeAt = sampleRate => canEncodeAudio(spec.audio, {
                numberOfChannels: channels, sampleRate, quality: QUALITY_HIGH
            });
            if (!(await canEncodeAt(rate))) {
                if (rate === 48000 || !(await canEncodeAt(48000))) return null;
                outputRate = 48000;
            }
        }
        for (const codec of spec.video) {
            if (await canEncodeVideo(codec, { width, height, quality: QUALITY_HIGH })) {
                return { ...spec, codec, outputRate };
            }
        }
        return null;
    }));
    return formats.filter(Boolean);
}

export async function getVideoExportFormats(file) {
    const input = inputFrom(file);
    try {
        return (await availableFormats(await describe(input))).map(({ id, label, extension, mime }) =>
            ({ id, label, extension, mime })
        );
    } finally {
        input.dispose();
    }
}

function normalizeSegments(segments, duration) {
    if (!Array.isArray(segments) || !segments.length) throw new Error('There is no video left to export.');
    return segments.map(({ start, end, reverse, gain = 1 }) => {
        if (reverse) throw new Error('Reversing picture and sound is not supported for video.');
        if (!Number.isFinite(start) || !Number.isFinite(end) || start < -EPSILON || end > duration + 0.03 || end <= start) {
            throw new Error('An edit points outside the video.');
        }
        if (!Number.isFinite(gain) || gain <= 0) throw new Error('An audio edit has an invalid gain.');
        const result = { start: Math.max(0, start), end: Math.min(duration, end), gain };
        if (result.end <= result.start) throw new Error('An edit points outside the video.');
        return result;
    });
}

function pictureRanges(segments) {
    const ranges = [];
    for (const { start, end } of segments) {
        const last = ranges.at(-1);
        if (last && Math.abs(last.end - start) < 1e-8) last.end = end;
        else ranges.push({ start, end });
    }
    return ranges;
}

async function writeVideo({ source, canvasContext, sink, segments, info, signal, onProgress, total }) {
    let elapsed = 0;
    for (const { start, end } of segments) {
        throwIfAborted(signal);
        const first = info.origin + start;
        const last = info.origin + end;
        let previous = await sink.getCanvas(first);
        let cursor = first;
        let keyFrame = true;
        const write = async until => {
            throwIfAborted(signal);
            if (until - cursor <= EPSILON) return;
            if (previous) canvasContext.drawImage(previous.canvas, 0, 0);
            else {
                canvasContext.fillStyle = '#000';
                canvasContext.fillRect(0, 0, info.width, info.height);
            }
            await source.add(elapsed + (cursor - first), until - cursor, { keyFrame });
            keyFrame = false;
            cursor = until;
            onProgress?.(Math.min(0.995, (elapsed + cursor - first) / total));
        };
        for await (const frame of sink.canvases(first, last)) {
            const position = Math.min(last, Math.max(first, frame.timestamp));
            await write(position);
            previous = frame;
        }
        await write(last);
        elapsed += end - start;
    }
    source.close();
}

async function writeAudio({ source, sink, segments, info, signal }) {
    const { rate, channels, origin } = info;
    let elapsed = 0;
    for (const { start, end, gain } of segments) {
        throwIfAborted(signal);
        const duration = end - start;
        const sourceStart = Math.round(start * rate);
        const length = Math.round((elapsed + duration) * rate) - Math.round(elapsed * rate);
        const iterator = sink.buffers(origin + start, origin + end)[Symbol.asyncIterator]();
        try {
            // Keep a decoded sample that crosses the edit boundary, if there is one.
            let previous = await sink.getBuffer(origin + start);
            let next = await iterator.next();
            for (let offset = 0; offset < length; offset += rate) {
                throwIfAborted(signal);
                const size = Math.min(rate, length - offset);
                const from = sourceStart + offset;
                const chunk = createBuffer(null, channels, size, rate);
                if (previous) copyAudioOverlap(previous, from, origin, chunk, 0);
                while (!next.done && Math.round((next.value.timestamp - origin) * rate) < from + size) {
                    throwIfAborted(signal);
                    previous = next.value;
                    copyAudioOverlap(previous, from, origin, chunk, 0);
                    next = await iterator.next();
                }
                if (gain !== 1) {
                    for (let channel = 0; channel < channels; channel++) {
                        const samples = chunk.getChannelData(channel);
                        for (let i = 0; i < samples.length; i++) samples[i] *= gain;
                    }
                }
                await source.add(chunk);
            }
        } finally {
            await iterator.return?.();
        }
        elapsed += duration;
    }
    source.close();
}

export async function renderVideo({ file, segments, format, signal, onProgress }) {
    const input = inputFrom(file);
    let output;
    let abort;
    try {
        throwIfAborted(signal);
        const info = await describe(input);
        const cuts = normalizeSegments(segments, info.duration);
        const chosen = (await availableFormats(info)).find(option => option.id === format);
        if (!chosen) throw new Error('This browser cannot render the selected video format using this file’s codecs and dimensions.');
        throwIfAborted(signal);
        const total = cuts.reduce((sum, { start, end }) => sum + end - start, 0);
        const target = new BufferTarget();
        output = new Output({ format: new chosen.output(), target });
        abort = () => { output.cancel().catch(() => {}); };
        signal?.addEventListener('abort', abort, { once: true });

        // This canvas is private to export. Display dimensions include the source rotation and pixel aspect ratio.
        const canvas = typeof OffscreenCanvas === 'function' && typeof document === 'undefined'
            ? new OffscreenCanvas(info.width, info.height) : document.createElement('canvas');
        canvas.width = info.width;
        canvas.height = info.height;
        const canvasContext = canvas.getContext('2d', { alpha: false });
        if (!canvasContext) throw new Error('Unable to create a video rendering canvas.');
        const videoSource = new CanvasSource(canvas, { codec: chosen.codec, quality: QUALITY_HIGH });
        output.addVideoTrack(videoSource);
        const audioSource = info.audio ? new AudioBufferSource({
            codec: chosen.audio,
            quality: QUALITY_HIGH,
            ...(chosen.outputRate === info.rate ? {} : { transform: { sampleRate: chosen.outputRate } })
        }) : null;
        if (audioSource) output.addAudioTrack(audioSource);
        onProgress?.(0);
        await output.start();
        await Promise.all([
            writeVideo({ source: videoSource, canvasContext, sink: new CanvasSink(info.video),
                segments: pictureRanges(cuts), info, signal, onProgress, total }),
            audioSource && writeAudio({ source: audioSource, sink: new AudioBufferSink(info.audio), segments: cuts, info, signal })
        ]);
        throwIfAborted(signal);
        await output.finalize();
        onProgress?.(1);
        return { blob: new Blob([target.buffer], { type: chosen.mime }), extension: chosen.extension };
    } catch (error) {
        await output?.cancel().catch(() => {});
        throwIfAborted(signal);
        throw error;
    } finally {
        if (abort) signal?.removeEventListener('abort', abort);
        input.dispose();
    }
}
