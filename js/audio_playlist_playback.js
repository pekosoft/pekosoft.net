// Pekosoft Audio Player playlist playback policies.
(() => {
    const modes = ['once', 'loop-one', 'loop-all', 'random', 'transitions', 'preview'];
    const previewSeconds = 10;

    function normalizeMode(value, legacyLoop = false) {
        return modes.includes(value) ? value : legacyLoop ? 'loop-one' : 'once';
    }

    function nextIndex(mode, items, currentItem, random = Math.random) {
        const current = items.indexOf(currentItem);
        if (current < 0 || !['loop-all', 'random', 'transitions', 'preview'].includes(mode)) return -1;

        const playable = items.reduce((indices, item, index) => {
            if (item?.file || item?.preset) indices.push(index);
            return indices;
        }, []);
        if (mode === 'random') {
            const candidates = playable.filter(index => index !== current);
            return candidates.length ? candidates[Math.floor(random() * candidates.length)] : -1;
        }
        return playable.find(index => index > current) ?? (mode === 'loop-all' ? playable[0] ?? -1 : -1);
    }

    function transitionEnvelope(duration, position, rate) {
        if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(rate) || rate <= 0) {
            return { gain: 1, ramps: [] };
        }
        const fade = Math.min(rate, duration / 2); // A one-second fade at any playback speed.
        const tail = duration - fade;
        const time = Math.min(duration, Math.max(0, position || 0));
        const ramps = [];
        const gain = Math.min(1, time / fade, (duration - time) / fade);
        if (time < fade) ramps.push({ delay: (fade - time) / rate, gain: 1 });
        if (time < tail && tail > fade) ramps.push({ delay: (tail - time) / rate, gain: 1 });
        if (time < duration) ramps.push({ delay: (duration - time) / rate, gain: 0 });
        return { gain, ramps };
    }

    window.AudioPlaylistPlayback = { normalizeMode, nextIndex, previewSeconds, transitionEnvelope };
})();
