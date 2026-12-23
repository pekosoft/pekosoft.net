// Pekosoft Audio Player playlist playback policies.
(() => {
    const modes = ['one', 'all', 'random', 'transitions', 'preview', 'composite'];
    const previewSeconds = 10;
    const transitionSeconds = 5;

    function normalizeMode(value) {
        if (value === 'play-all' || value === 'loop-all') return 'all';
        return modes.includes(value) ? value : 'one';
    }

    function normalizeLoop(value, savedLoop) {
        if (value === 'loop-one' || value === 'loop-all') return true;
        return savedLoop;
    }

    function nextIndex(mode, items, currentItem, loop = false, visited = new Set(), random = Math.random) {
        const current = items.indexOf(currentItem);
        if (current < 0 || !['all', 'random', 'transitions', 'preview'].includes(mode)) return -1;

        const playable = items.reduce((indices, item, index) => {
            if (item?.file || item?.preset) indices.push(index);
            return indices;
        }, []);
        if (mode === 'random') {
            let candidates = playable.filter(index => index !== current && !visited.has(items[index]));
            if (!candidates.length && loop) {
                candidates = playable.filter(index => index !== current);
                if (!candidates.length && playable.includes(current)) candidates = [current];
            }
            return candidates.length ? candidates[Math.floor(random() * candidates.length)] : -1;
        }
        return playable.find(index => index > current) ?? (loop ? playable[0] ?? -1 : -1);
    }

    function transitionCue(duration, position, phase, hasNext) {
        if (!Number.isFinite(duration) || duration <= 0) return null;
        const tailStart = Math.max(0, duration - transitionSeconds);
        if (phase === 'tail') return position < tailStart ? { seek: tailStart } : null;
        if (position < transitionSeconds) return null;
        if (!hasNext) return { stop: true };
        return { phase: 'tail', seek: position < tailStart ? tailStart : null };
    }

    // Decode one file at a time and sum at identical sample offsets. The
    // resulting single transport cannot drift, even across seeks and pauses.
    async function mixComposite(context, items, decode, isCurrent = () => true) {
        let mix = null;
        for (const item of items) {
            if (!isCurrent()) return null;
            const buffer = await decode(item);
            if (!isCurrent()) return null;
            if (buffer.sampleRate !== context.sampleRate) throw new Error('Audio sample rates do not match.');
            // Limit the stereo working buffer to 128 MiB on mobile as well.
            if (buffer.length > 128 * 1024 * 1024 / 8) throw new Error('The composite is too long.');
            if (!mix || buffer.length > mix.length) {
                const expanded = context.createBuffer(2, buffer.length, context.sampleRate);
                if (mix) for (let channel = 0; channel < 2; channel++) expanded.copyToChannel(mix.getChannelData(channel), channel);
                mix = expanded;
            }
            for (let channel = 0; channel < 2; channel++) {
                const input = buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1));
                const output = mix.getChannelData(channel);
                for (let i = 0; i < input.length; i++) output[i] += input[i];
            }
        }
        if (!mix) return null;
        let peak = 0;
        for (let channel = 0; channel < 2; channel++) {
            for (const sample of mix.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
        }
        if (peak > 1) {
            for (let channel = 0; channel < 2; channel++) {
                const samples = mix.getChannelData(channel);
                for (let i = 0; i < samples.length; i++) samples[i] /= peak;
            }
        }
        return mix;
    }

    function compositeWav(buffer) {
        const dataSize = buffer.length * 8;
        const data = new ArrayBuffer(44 + dataSize);
        const view = new DataView(data);
        const write = (offset, value) => {
            for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
        };
        write(0, 'RIFF');
        view.setUint32(4, 36 + dataSize, true);
        write(8, 'WAVE');
        write(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 3, true);
        view.setUint16(22, 2, true);
        view.setUint32(24, buffer.sampleRate, true);
        view.setUint32(28, buffer.sampleRate * 8, true);
        view.setUint16(32, 8, true);
        view.setUint16(34, 32, true);
        write(36, 'data');
        view.setUint32(40, dataSize, true);
        const left = buffer.getChannelData(0);
        const right = buffer.getChannelData(1);
        for (let i = 0; i < buffer.length; i++) {
            view.setFloat32(44 + i * 8, left[i], true);
            view.setFloat32(48 + i * 8, right[i], true);
        }
        return new Blob([data], { type: 'audio/wav' });
    }

    window.AudioPlaylistPlayback = { mixComposite, compositeWav, normalizeMode, normalizeLoop, nextIndex, previewSeconds, transitionSeconds, transitionCue };
})();
