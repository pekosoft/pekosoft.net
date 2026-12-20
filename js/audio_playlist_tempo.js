// Per-track tempo metadata and local tempo estimation.
(function (root) {
    function normalize(value) {
        if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null;
        const bpm = Number(value);
        return Number.isFinite(bpm) && bpm >= 1 && bpm <= 400 ? Math.round(bpm * 1000) / 1000 : null;
    }

    function fields(track) {
        return {
            manualBpm: normalize(track.manualBpm),
            manualBpmSource: track.manualBpmSource === 'tap' ? 'tap' : 'typed',
            taggedBpm: normalize(track.taggedBpm),
            estimatedBpm: normalize(track.estimatedBpm)
        };
    }

    function display(track) {
        const { manualBpm, manualBpmSource, taggedBpm, estimatedBpm } = fields(track);
        if (manualBpm !== null) return { text: String(manualBpm), title: manualBpmSource === 'tap' ? 'Tapped tempo' : 'Entered tempo' };
        if (taggedBpm !== null) return { text: String(taggedBpm), title: 'BPM embedded in file' };
        if (estimatedBpm !== null) return { text: '~' + estimatedBpm, title: 'Estimated from the audio' };
        return { text: '', title: 'BPM unavailable' };
    }

    function flacTag(bytes, text) {
        const view = new DataView(bytes.buffer);
        for (let i = 4; i + 4 <= bytes.length;) {
            const type = bytes[i] & 127;
            const last = bytes[i] & 128;
            const end = i + 4 + ((bytes[i + 1] << 16) | view.getUint16(i + 2));
            if (end > bytes.length) return null;
            if (type === 4) {
                let pos = i + 4;
                function field() {
                    if (pos + 4 > end) return null;
                    const size = view.getUint32(pos, true);
                    pos += 4;
                    if (pos + size > end) return null;
                    const start = pos;
                    pos += size;
                    return bytes.subarray(start, pos);
                }
                if (!field() || pos + 4 > end) return null;
                const count = view.getUint32(pos, true);
                pos += 4;
                for (let n = 0; n < count; n++) {
                    const comment = field();
                    if (!comment) break;
                    if (comment.length < 5 || comment.length > 32) continue;
                    const match = /^BPM=(.+)$/i.exec(text.decode(comment));
                    const bpm = match ? normalize(match[1]) : null;
                    if (bpm !== null) return bpm;
                }
                return null;
            }
            if (last) break;
            i = end;
        }
        return null;
    }

    function tag(input, waveBpm) {
        const wav = normalize(waveBpm);
        if (wav !== null) return wav;
        const bytes = new Uint8Array(input);
        const text = new TextDecoder();
        const ascii = (start, length) => text.decode(bytes.subarray(start, start + length));
        const synchsafe = start => (bytes[start] << 21) | (bytes[start + 1] << 14) | (bytes[start + 2] << 7) | bytes[start + 3];
        if (ascii(0, 4) === 'fLaC') return flacTag(bytes, text);
        if (bytes.length < 10 || ascii(0, 3) !== 'ID3' || (bytes[5] & 128)) return null;
        const version = bytes[3];
        if (version < 2 || version > 4) return null;
        const view = new DataView(input);
        const end = Math.min(bytes.length, 10 + synchsafe(6));
        const frameHeader = version === 2 ? 6 : 10;
        const nameSize = version === 2 ? 3 : 4;
        let i = 10;
        if (version >= 3 && (bytes[5] & 64) && i + 4 <= end) {
            i += version === 4 ? synchsafe(i) : 4 + view.getUint32(i);
        }
        for (; i + frameHeader <= end && bytes[i];) {
            const id = ascii(i, nameSize);
            const size = version === 2 ? (bytes[i + 3] << 16) | view.getUint16(i + 4)
                : version === 4 ? synchsafe(i + 4) : view.getUint32(i + 4);
            const offset = i + frameHeader;
            if (!size || offset + size > end) break;
            if ((id === 'TBPM' || id === 'TBP') && (version === 2 || !bytes[i + 9])) {
                const encoding = bytes[offset];
                const label = encoding === 1 && bytes[offset + 1] === 254 ? 'utf-16be'
                    : encoding === 1 ? 'utf-16le' : encoding === 2 ? 'utf-16be' : 'utf-8';
                return normalize(new TextDecoder(label).decode(bytes.subarray(offset + 1, offset + size)).split('\0')[0]);
            }
            i = offset + size;
        }
        return null;
    }

    function estimate(buffer) {
        if (!buffer?.numberOfChannels || buffer.duration < 6) return null;
        const rate = buffer.sampleRate, frame = Math.round(rate / 100);
        if (frame < 2) return null;
        const stride = Math.max(1, Math.floor(rate / 5000));
        const limit = Math.min(buffer.length, rate * 30);
        const channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, i) => buffer.getChannelData(i));
        const onset = [];
        let previous = 0;
        for (let start = 0; start + frame <= limit; start += frame) {
            let energy = 0;
            for (let i = start; i < start + frame; i += stride) {
                for (const channel of channels) energy += channel[i] * channel[i];
            }
            const level = Math.sqrt(energy / (Math.ceil(frame / stride) * channels.length));
            onset.push(Math.max(0, level - previous));
            previous = level;
        }
        const peak = Math.max(...onset);
        if (peak < 0.002) return null;
        const floor = peak * 0.12;
        const values = onset.map(value => Math.max(0, value - floor));
        let events = 0;
        for (let i = 1, last = -20; i < values.length; i++) {
            if (values[i] > 0 && i - last >= 20) { events++; last = i; }
        }
        if (events < 6) return null;
        const min = Math.ceil(60 * rate / (200 * frame)), max = Math.floor(60 * rate / (60 * frame));
        const scores = [];
        for (let lag = min - 1; lag <= max + 1; lag++) {
            let match = 0, a = 0, b = 0;
            for (let i = lag; i < values.length; i++) {
                const x = values[i], y = values[i - lag];
                match += x * y;
                a += x * x;
                b += y * y;
            }
            scores[lag] = a && b ? match / Math.sqrt(a * b) : 0;
        }
        const best = Math.max(...scores.slice(min, max + 1));
        if (best < 0.4) return null;
        // Favor the first strong peak over its two-beat harmonic.
        for (let lag = min; lag <= max; lag++) {
            const left = scores[lag - 1], mid = scores[lag], right = scores[lag + 1];
            if (mid < best * 0.94 || mid < left || mid < right) continue;
            const bend = 2 * mid - left - right;
            const finerLag = lag + (bend > 0 ? 0.5 * (right - left) / bend : 0);
            return Math.round(60 * rate / (frame * finerLag));
        }
        return null;
    }

    const api = { normalize, fields, display, tag, estimate };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.AudioPlaylistTempo = api;
})(globalThis);
