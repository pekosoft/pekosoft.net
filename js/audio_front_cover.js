// Extract embedded raster artwork without reading or uploading the audio payload.
(function (root) {
    const limit = 16 * 1024 * 1024;
    const ascii = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
    const view = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const syncSize = (bytes, pos) => {
        const parts = bytes.subarray(pos, pos + 4);
        return parts.length === 4 && parts.every(value => value < 128)
            ? parts.reduce((sum, value) => sum * 128 + value, 0) : -1;
    };
    const read = async (file, start, size) => {
        if (size < 0 || size > limit || start < 0 || start + size > file.size) return new Uint8Array();
        return new Uint8Array(await file.slice(start, start + size).arrayBuffer());
    };
    function raster(bytes) {
        if (!bytes.length || bytes.length > limit) return null;
        const type = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 ? 'image/jpeg'
            : bytes[0] === 137 && ascii(bytes, 1, 3) === 'PNG' ? 'image/png'
            : ascii(bytes, 0, 3) === 'GIF' ? 'image/gif'
            : ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP' ? 'image/webp' : null;
        return type ? new Blob([bytes], { type }) : null;
    }
    function unsync(bytes) {
        const result = new Uint8Array(bytes.length);
        let length = 0;
        for (let i = 0; i < bytes.length; i++) {
            result[length++] = bytes[i];
            if (bytes[i] === 255 && bytes[i + 1] === 0) i++;
        }
        return result.subarray(0, length);
    }
    function pictureFrame(bytes, version) {
        const encoding = bytes[0];
        if (encoding > 3 || bytes.length < 6) return null;
        let pos = version === 2 ? 4 : bytes.indexOf(0, 1) + 1;
        if (pos < 2 || pos >= bytes.length) return null;
        const type = bytes[pos++];
        const step = encoding === 1 || encoding === 2 ? 2 : 1;
        for (; pos + step <= bytes.length; pos += step) {
            if (bytes[pos] === 0 && (step === 1 || bytes[pos + 1] === 0)) {
                const blob = raster(bytes.subarray(pos + step));
                return blob ? { type, blob } : null;
            }
        }
        return null;
    }
    async function id3(file, start, end) {
        const header = await read(file, start, 10);
        if (header.length !== 10 || ascii(header, 0, 3) !== 'ID3') return null;
        const version = header[3], size = syncSize(header, 6);
        if (version < 2 || version > 4 || size < 0 || start + 10 + size > end || (version === 2 && header[5] & 64)) return null;
        let bytes = await read(file, start + 10, size);
        if (version < 4 && header[5] & 128) bytes = unsync(bytes);
        let pos = 0, fallback = null;
        if (version >= 3 && header[5] & 64 && bytes.length >= 4) {
            pos = version === 3 ? 4 + view(bytes).getUint32(0) : syncSize(bytes, 0);
            if (pos < 4) return null;
        }
        const length = version === 2 ? 6 : 10;
        while (pos + length <= bytes.length && bytes[pos]) {
            const name = ascii(bytes, pos, version === 2 ? 3 : 4);
            const size = version === 2 ? (bytes[pos + 3] << 16) + view(bytes).getUint16(pos + 4)
                : version === 3 ? view(bytes).getUint32(pos + 4) : syncSize(bytes, pos + 4);
            const flags = version === 2 ? 0 : bytes[pos + 9];
            const offset = pos + length;
            if (size <= 0 || offset + size > bytes.length) break;
            if (name === 'PIC' || name === 'APIC') {
                // Compressed/encrypted frames are not raw images. Skip unsupported flags.
                if (version === 2 || (version === 3 ? !flags : !(flags & ~3))) {
                    let frame = bytes.subarray(offset, offset + size);
                    if (version === 4 && (flags & 2 || header[5] & 128)) frame = unsync(frame);
                    if (version === 4 && flags & 1) frame = frame.subarray(4);
                    const picture = pictureFrame(frame, version);
                    if (picture?.type === 3) return picture.blob;
                    if (picture?.type === 0) fallback ??= picture.blob;
                }
            }
            pos = offset + size;
        }
        return fallback;
    }
    function flacPicture(bytes) {
        if (bytes.length < 32) return null;
        const data = view(bytes), type = data.getUint32(0);
        let pos = 4;
        for (let i = 0; i < 2; i++) {
            if (pos + 4 > bytes.length) return null;
            pos += 4 + data.getUint32(pos);
        }
        if (pos + 20 > bytes.length) return null;
        pos += 16;
        const size = data.getUint32(pos);
        pos += 4;
        if (pos + size > bytes.length) return null;
        const blob = raster(bytes.subarray(pos, pos + size));
        return blob ? { type, blob } : null;
    }
    async function flac(file) {
        let fallback = null;
        for (let pos = 4, count = 0; pos + 4 <= file.size && count < 1024; count++) {
            const header = await read(file, pos, 4);
            const size = (header[1] << 16) + view(header).getUint16(2);
            if (pos + 4 + size > file.size) break;
            if ((header[0] & 127) === 6) {
                const picture = flacPicture(await read(file, pos + 4, size));
                if (picture?.type === 3) return picture.blob;
                if (picture?.type === 0) fallback ??= picture.blob;
            }
            if (header[0] & 128) break;
            pos += 4 + size;
        }
        return fallback;
    }
    async function wave(file) {
        for (let pos = 12, count = 0; pos + 8 <= file.size && count < 1024; count++) {
            const header = await read(file, pos, 8);
            const size = view(header).getUint32(4, true), end = pos + 8 + size;
            if (end > file.size) break;
            if (ascii(header, 0, 4).toLowerCase() === 'id3 ') {
                const image = await id3(file, pos + 8, end);
                if (image) return image;
            }
            pos = end + (size % 2);
        }
        return null;
    }
    async function mp4(file) {
        let count = 0;
        async function scan(start, end, depth, parent = '') {
            if (depth > 8) return null;
            for (let pos = start; pos + 8 <= end && count++ < 4096;) {
                const header = await read(file, pos, Math.min(16, end - pos));
                let size = view(header).getUint32(0), skip = 8;
                const name = ascii(header, 4, 4);
                if (size === 1 && header.length >= 16) {
                    size = Number(view(header).getBigUint64(8)); skip = 16;
                } else if (size === 0) size = end - pos;
                if (!Number.isSafeInteger(size) || size < skip || pos + size > end) break;
                if (name === 'data' && parent === 'covr' && size > skip + 8) {
                    const image = raster(await read(file, pos + skip + 8, size - skip - 8));
                    if (image) return image;
                } else if (['moov', 'udta', 'meta', 'ilst', 'covr'].includes(name)) {
                    const image = await scan(pos + skip + (name === 'meta' ? 4 : 0), pos + size, depth + 1, name);
                    if (image) return image;
                }
                pos += size;
            }
            return null;
        }
        return scan(0, file.size, 0);
    }
    async function extract(file) {
        if (!file?.slice || file.size < 12) return null;
        try {
            const header = await read(file, 0, 12);
            if (ascii(header, 0, 3) === 'ID3') return await id3(file, 0, file.size);
            if (ascii(header, 0, 4) === 'fLaC') return await flac(file);
            if (ascii(header, 0, 4) === 'RIFF' && ascii(header, 8, 4) === 'WAVE') return await wave(file);
            if (ascii(header, 4, 4) === 'ftyp') return await mp4(file);
        } catch (error) {
            // Invalid artwork must never prevent media playback.
            console.warn('Unable to read embedded cover:', error);
        }
        return null;
    }
    const api = { extract };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.AudioFrontCover = api;
})(typeof window === 'undefined' ? globalThis : window);
