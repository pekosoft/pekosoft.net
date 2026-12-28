// Browser-local optional Playlist metadata; no external lookup or source-file writes.
(function (root) {
    const textFields = ['artist', 'title', 'album', 'key', 'year', 'genre'];
    const fields = ['artist', 'title', 'album', 'key', 'lufs', 'sampleRate', 'bitrate', 'year', 'genre'];
    const labels = { artist: 'Artist', title: 'Title', album: 'Album', key: 'Key',
        year: 'Year', genre: 'Genre', lufs: 'LUFS', sampleRate: 'Sample rate', bitrate: 'Bitrate' };
    const text = value => typeof value === 'string' ? value.trim().slice(0, 4096) : '';
    const positive = value => Number.isFinite(value) && value > 0 ? value : null;
    function normalize(item) {
        const source = item.trackDetails || {}, manual = item.trackOverrides || {};
        const trackDetails = { tagsRead: source.tagsRead === true, lufsRead: source.lufsRead === true };
        const trackOverrides = {};
        for (const field of textFields) {
            trackDetails[field] = text(source[field]);
            const value = text(manual[field]);
            if (value) trackOverrides[field] = value;
        }
        trackDetails.sampleRate = positive(source.sampleRate);
        trackDetails.bitrate = positive(source.bitrate);
        trackDetails.lufs = Number.isFinite(source.lufs) ? source.lufs : null;
        return { trackDetails, trackOverrides };
    }
    function display(item, field) {
        const data = item.trackDetails || {};
        if (textFields.includes(field)) {
            const manual = text(item.trackOverrides?.[field]);
            return { text: manual || text(data[field]), title: manual ? 'Manually set ' + labels[field] : text(data[field]) ? 'Embedded ' + labels[field] : 'No embedded ' + labels[field] };
        }
        if (field === 'lufs') return { text: Number.isFinite(data.lufs) ? data.lufs.toFixed(1) : '',
            title: 'Integrated loudness (LUFS, local BS.1770 analysis)' };
        if (field === 'sampleRate') return { text: positive(data.sampleRate) ? Math.round(data.sampleRate).toString() : '',
            title: 'Source sample rate (Hz)' };
        if (field === 'bitrate') {
            const measured = positive(data.bitrate);
            const average = positive(item.size) && positive(item.duration) ? item.size * 8 / item.duration / 1000 : null;
            const value = measured || average;
            return { text: value ? Math.round(value).toString() : '',
                title: measured ? 'PCM source bitrate (kbps)' : 'Average file bitrate (kbps, includes metadata/container)' };
        }
        return { text: '', title: '' };
    }
    const api = { fields, textFields, labels, normalize, display };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.AudioPlaylistDetails = api;
})(typeof window === 'undefined' ? globalThis : window);
