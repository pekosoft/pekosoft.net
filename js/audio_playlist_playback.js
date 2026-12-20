// Pekosoft Audio Player playlist playback policies.
(() => {
    const modes = ['once', 'play-all', 'loop-one', 'loop-all', 'random', 'transitions', 'preview'];
    const previewSeconds = 10;
    const transitionSeconds = 5;

    function normalizeMode(value, legacyLoop = false) {
        return modes.includes(value) ? value : legacyLoop ? 'loop-one' : 'once';
    }

    function nextIndex(mode, items, currentItem, random = Math.random) {
        const current = items.indexOf(currentItem);
        if (current < 0 || !['play-all', 'loop-all', 'random', 'transitions', 'preview'].includes(mode)) return -1;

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

    function transitionCue(duration, position, phase, hasNext) {
        if (!Number.isFinite(duration) || duration <= 0) return null;
        const tailStart = Math.max(0, duration - transitionSeconds);
        if (phase === 'tail') return position < tailStart ? { seek: tailStart } : null;
        if (position < transitionSeconds) return null;
        if (!hasNext) return { stop: true };
        return { phase: 'tail', seek: position < tailStart ? tailStart : null };
    }

    window.AudioPlaylistPlayback = { normalizeMode, nextIndex, previewSeconds, transitionSeconds, transitionCue };
})();
