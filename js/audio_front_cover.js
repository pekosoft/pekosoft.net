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
    function textValue(bytes, encoding = 'utf-8') {
        if (!bytes.length || bytes.length > 4096) return '';
        return new TextDecoder(encoding).decode(bytes).split('\0')[0].trim();
    }
    function id3Values(bytes) {
        const encoding = bytes[0];
        const names = ['windows-1252', 'utf-16le', 'utf-16be', 'utf-8'];
        if (encoding > 3 || bytes.length < 2 || bytes.length > 4096) return [];
        let body = bytes.subarray(1);
        let name = names[encoding];
        if (encoding === 1 && body[0] === 254 && body[1] === 255) {
            name = 'utf-16be'; body = body.subarray(2);
        } else if (encoding === 1 && body[0] === 255 && body[1] === 254) body = body.subarray(2);
        return new TextDecoder(name).decode(body).split('\0').map(value => value.replace(/^\uFEFF/, '').trim());
    }
    function id3Text(bytes) { return id3Values(bytes)[0] || ''; }
    function riffText(bytes) {
        if (!bytes.length || bytes.length > 4096) return '';
        try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).split('\0')[0].trim(); }
        catch (_) { return textValue(bytes, 'windows-1252'); }
    }
    const id3Fields = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist',
        TALB: 'album', TAL: 'album', TKEY: 'key', TKE: 'key', TDRC: 'year', TYER: 'year', TYE: 'year',
        TCON: 'genre', TCO: 'genre' };
    const mp4Fields = { '©ART': 'artist', '©nam': 'title', '©alb': 'album', '©day': 'year', '©gen': 'genre' };
    const commentFields = { artist: 'artist', title: 'title', album: 'album', initialkey: 'key',
        key: 'key', date: 'year', year: 'year', genre: 'genre' };
    const genres = ('Blues|Classic Rock|Country|Dance|Disco|Funk|Grunge|Hip-Hop|Jazz|Metal|New Age|Oldies|Other|Pop|R&B|Rap|Reggae|Rock|Techno|Industrial|Alternative|Ska|Death Metal|Pranks|Soundtrack|Euro-Techno|Ambient|Trip-Hop|Vocal|Jazz+Funk|Fusion|Trance|Classical|Instrumental|Acid|House|Game|Sound Clip|Gospel|Noise|Alternative Rock|Bass|Soul|Punk|Space|Meditative|Instrumental Pop|Instrumental Rock|Ethnic|Gothic|Darkwave|Techno-Industrial|Electronic|Pop-Folk|Eurodance|Dream|Southern Rock|Comedy|Cult|Gangsta|Top 40|Christian Rap|Pop/Funk|Jungle|Native American|Cabaret|New Wave|Psychedelic|Rave|Showtunes|Trailer|Lo-Fi|Tribal|Acid Punk|Acid Jazz|Polka|Retro|Musical|Rock & Roll|Hard Rock').split('|');
    function genreValue(value) {
        const match = /^(?:\((\d+)\)|^(\d+)$)(.*)$/.exec(value);
        return match ? match[3].trim() || genres[Number(match[1] ?? match[2])] || '' : value;
    }
    function assignTag(tags, key, value) {
        if (!key || !value || tags[key]) return;
        if (key === 'year') value = value.match(/^\d{4}(?=\D|$)/)?.[0] || '';
        if (key === 'genre') value = genreValue(value);
        if (value) tags[key] = value;
    }
    function vorbisTags(bytes, tags) {
        const data = view(bytes);
        if (bytes.length < 8) return;
        let pos = 4 + data.getUint32(0, true);
        if (pos + 4 > bytes.length) return;
        const count = Math.min(data.getUint32(pos, true), 4096);
        pos += 4;
        for (let i = 0; i < count && pos + 4 <= bytes.length; i++) {
            const size = data.getUint32(pos, true);
            pos += 4;
            if (pos + size > bytes.length) break;
            const comment = textValue(bytes.subarray(pos, pos + size));
            const eq = comment.indexOf('=');
            const key = comment.slice(0, eq).toLowerCase();
            if (eq > 0) assignTag(tags, commentFields[key], comment.slice(eq + 1).trim());
            pos += size;
        }
    }
    async function id3(file, start, end, tags = null) {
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
            if (tags ? (Object.hasOwn(id3Fields, name) || name === 'TXXX' || name === 'TXX') : name === 'PIC' || name === 'APIC') {
                // Compressed/encrypted frames are not raw images. Skip unsupported flags.
                if (version === 2 || (version === 3 ? !flags : !(flags & ~3))) {
                    let frame = bytes.subarray(offset, offset + size);
                    if (version === 4 && (flags & 2 || header[5] & 128)) frame = unsync(frame);
                    if (version === 4 && flags & 1) frame = frame.subarray(4);
                    if (tags) {
                        if (name === 'TXXX' || name === 'TXX') {
                            const [description, value] = id3Values(frame);
                            assignTag(tags, commentFields[description?.toLowerCase()], value);
                        } else assignTag(tags, id3Fields[name], id3Text(frame));
                    } else {
                        const picture = pictureFrame(frame, version);
                        if (picture?.type === 3) return picture.blob;
                        if (picture?.type === 0) fallback ??= picture.blob;
                    }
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
    async function flac(file, tags = null) {
        let fallback = null;
        for (let pos = 4, count = 0; pos + 4 <= file.size && count < 1024; count++) {
            const header = await read(file, pos, 4);
            const size = (header[1] << 16) + view(header).getUint16(2);
            if (pos + 4 + size > file.size) break;
            if (tags && (header[0] & 127) === 0 && size >= 34) {
                const info = await read(file, pos + 4, 34);
                tags.sampleRate = (info[10] << 12) | (info[11] << 4) | (info[12] >> 4);
            } else if (tags && (header[0] & 127) === 4) {
                vorbisTags(await read(file, pos + 4, size), tags);
            } else if (!tags && (header[0] & 127) === 6) {
                const picture = flacPicture(await read(file, pos + 4, size));
                if (picture?.type === 3) return picture.blob;
                if (picture?.type === 0) fallback ??= picture.blob;
            }
            if (header[0] & 128) break;
            pos += 4 + size;
        }
        return fallback;
    }
    async function wave(file, tags = null) {
        for (let pos = 12, count = 0; pos + 8 <= file.size && count < 1024; count++) {
            const header = await read(file, pos, 8);
            const size = view(header).getUint32(4, true), end = pos + 8 + size;
            if (end > file.size) break;
            if (ascii(header, 0, 4).toLowerCase() === 'id3 ') {
                const image = await id3(file, pos + 8, end, tags);
                if (image) return image;
            } else if (tags && ascii(header, 0, 4) === 'fmt ' && size >= 16) {
                const fmt = view(await read(file, pos + 8, 16));
                tags.sampleRate = fmt.getUint32(4, true);
                // Byte rate is exact for uncompressed PCM/float, including extensible PCM.
                if ([1, 3, 65534].includes(fmt.getUint16(0, true))) tags.bitrate = fmt.getUint32(8, true) * 8 / 1000;
            } else if (tags && ascii(header, 0, 4) === 'LIST' && size >= 4) {
                const list = await read(file, pos + 8, size);
                if (ascii(list, 0, 4) === 'INFO') {
                    for (let offset = 4; offset + 8 <= list.length;) {
                        const name = ascii(list, offset, 4);
                        const length = view(list).getUint32(offset + 4, true);
                        if (offset + 8 + length > list.length) break;
                        const key = { IART: 'artist', INAM: 'title', IPRD: 'album', ICRD: 'year', IGNR: 'genre' }[name];
                        assignTag(tags, key, riffText(list.subarray(offset + 8, offset + 8 + length)));
                        offset += 8 + length + (length % 2);
                    }
                }
            }
            pos = end + (size % 2);
        }
        return null;
    }
    async function mp4(file, tags = null) {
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
                if (tags && name === 'data' && Object.hasOwn(mp4Fields, parent) && size > skip + 8) {
                    if (size - skip - 8 <= 4096) assignTag(tags, mp4Fields[parent], textValue(await read(file, pos + skip + 8, size - skip - 8)));
                } else if (tags && name === 'data' && parent === 'gnre' && size === skip + 10) {
                    assignTag(tags, 'genre', genres[view(await read(file, pos + skip + 8, 2)).getUint16(0) - 1]);
                } else if (tags && name === '----') {
                    // iTunes freeform fields: name and data are siblings.
                    let field = '', value = '';
                    for (let sub = pos + skip; sub + 8 <= pos + size;) {
                        const child = await read(file, sub, 8);
                        const n = view(child).getUint32(0), kind = ascii(child, 4, 4);
                        const prefix = kind === 'data' ? 16 : 12;
                        if (n < 8 || sub + n > pos + size) break;
                        if (n >= prefix && n - prefix <= 4096) {
                            if (kind === 'name') field = textValue(await read(file, sub + prefix, n - prefix)).toLowerCase();
                            if (kind === 'data') value = textValue(await read(file, sub + prefix, n - prefix));
                        }
                        sub += n;
                    }
                    assignTag(tags, commentFields[field], value);
                } else if (tags && parent === 'stsd' && ['mp4a', 'alac', 'fLaC', 'Opus', 'ac-3', 'ec-3', 'lpcm'].includes(name) && size >= skip + 28) {
                    const entry = view(await read(file, pos + skip, 28));
                    const version = entry.getUint16(8);
                    if (version < 2) tags.sampleRate ||= entry.getUint32(24) / 65536;
                } else if (tags && name === 'stsd' && size > skip + 8) {
                    await scan(pos + skip + 8, pos + size, depth + 1, name);
                } else if (!tags && name === 'data' && parent === 'covr' && size > skip + 8) {
                    const image = raster(await read(file, pos + skip + 8, size - skip - 8));
                    if (image) return image;
                } else if (['moov', 'udta', 'meta', 'ilst', ...(tags ? [...Object.keys(mp4Fields), 'gnre', 'trak', 'mdia', 'minf', 'stbl'] : ['covr'])].includes(name)) {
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
    async function ogg(file, tags) {
        // Assemble the first codec and comment packets, including continued pages.
        const bytes = await read(file, 0, Math.min(file.size, limit));
        let parts = [], length = 0, packets = 0, serial = null;
        for (let pos = 0; pos + 27 <= bytes.length && packets < 2;) {
            if (ascii(bytes, pos, 4) !== 'OggS') break;
            const pageSerial = view(bytes).getUint32(pos + 14, true);
            serial ??= pageSerial;
            const segments = bytes[pos + 26];
            let body = pos + 27 + segments;
            if (body > bytes.length) break;
            for (let i = 0; i < segments; i++) {
                const n = bytes[pos + 27 + i];
                if (body + n > bytes.length) return;
                if (pageSerial === serial) {
                    parts.push(bytes.subarray(body, body + n)); length += n;
                    if (n < 255) {
                        const packet = new Uint8Array(length);
                        let offset = 0;
                        for (const part of parts) { packet.set(part, offset); offset += part.length; }
                        if (packets === 0) {
                            if (ascii(packet, 0, 8) === 'OpusHead') tags.sampleRate = 48000;
                            else if (packet.length >= 16 && packet[0] === 1 && ascii(packet, 1, 6) === 'vorbis') tags.sampleRate = view(packet).getUint32(12, true);
                            else return;
                        } else if (ascii(packet, 0, 8) === 'OpusTags') vorbisTags(packet.subarray(8), tags);
                        else if (packet[0] === 3 && ascii(packet, 1, 6) === 'vorbis') vorbisTags(packet.subarray(7), tags);
                        packets++; parts = []; length = 0;
                        if (packets >= 2) return;
                    }
                }
                body += n;
            }
            pos = body;
        }
    }
    async function aiff(file, tags) {
        for (let pos = 12, count = 0; pos + 8 <= file.size && count < 1024;) {
            const header = await read(file, pos, 8);
            const name = ascii(header, 0, 4), size = view(header).getUint32(4), end = pos + 8 + size;
            if (end > file.size) break;
            if (name === 'COMM' && size >= 18) {
                const data = view(await read(file, pos + 8, 18));
                const exponent = data.getUint16(8);
                if (exponent && exponent < 32767) tags.sampleRate = Math.round((data.getUint32(10) / 2 ** 31 + data.getUint32(14) / 2 ** 63) * 2 ** (exponent - 16383));
            } else if (name === 'ID3 ') await id3(file, pos + 8, end, tags);
            else if (size <= 4096) assignTag(tags, { NAME: 'title', AUTH: 'artist' }[name], textValue(await read(file, pos + 8, size), 'windows-1252'));
            pos = end + size % 2;
        }
    }
    async function compressedRate(file, header, tags) {
        const start = ascii(header, 0, 3) === 'ID3' ? 10 + syncSize(header, 6) + (header[3] === 4 && header[5] & 16 ? 10 : 0) : 0;
        if (start < 0 || start >= file.size) return;
        const bytes = await read(file, start, Math.min(file.size - start, 65536));
        // Only accept a valid MPEG audio header at the expected start or with a confirming frame.
        for (let i = 0; i + 4 <= bytes.length; i++) {
            if (bytes[i] !== 255 || (bytes[i + 1] & 224) !== 224) continue;
            const v = bytes[i + 1] >> 3 & 3, layer = bytes[i + 1] >> 1 & 3;
            const br = bytes[i + 2] >> 4, sr = bytes[i + 2] >> 2 & 3;
            if (layer && v !== 1 && br > 0 && br < 15 && sr < 3) {
                const rate = [44100, 48000, 32000][sr] / (v === 3 ? 1 : v === 2 ? 2 : 4);
                const rates = v === 3
                    ? (layer === 3 ? [0,32,64,96,128,160,192,224,256,288,320,352,384,416,448]
                        : layer === 2 ? [0,32,48,56,64,80,96,112,128,160,192,224,256,320,384]
                        : [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320])
                    : layer === 3 ? [0,32,48,56,64,80,96,112,128,144,160,176,192,224,256]
                        : [0,8,16,24,32,40,48,56,64,80,96,112,128,144,160];
                const pad = bytes[i + 2] >> 1 & 1;
                const length = layer === 3 ? (Math.floor(12000 * rates[br] / rate) + pad) * 4
                    : Math.floor((v !== 3 && layer === 1 ? 72000 : 144000) * rates[br] / rate) + pad;
                const next = i + length;
                if (i === 0 || (next + 4 <= bytes.length && bytes[next] === 255
                    && (bytes[next + 1] & 254) === (bytes[i + 1] & 254) && (bytes[next + 2] & 12) === (bytes[i + 2] & 12))) {
                    tags.sampleRate = rate; return;
                }
            }
            if (i === 0 && (bytes[i + 1] & 246) === 240) {
                tags.sampleRate = [96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000,7350][bytes[i + 2] >> 2 & 15] || null;
                return;
            }
        }
    }
    async function readDetails(file) {
        const tags = { artist: '', title: '', album: '', key: '', year: '', genre: '', sampleRate: null, bitrate: null };
        if (!file?.slice || file.size < 12) return tags;
        try {
            const header = await read(file, 0, 12);
            if (ascii(header, 0, 3) === 'ID3') {
                await id3(file, 0, file.size, tags);
                await compressedRate(file, header, tags);
            } else if (ascii(header, 0, 4) === 'fLaC') await flac(file, tags);
            else if (ascii(header, 0, 4) === 'RIFF' && ascii(header, 8, 4) === 'WAVE') await wave(file, tags);
            else if (ascii(header, 4, 4) === 'ftyp') await mp4(file, tags);
            else if (ascii(header, 0, 4) === 'OggS') await ogg(file, tags);
            else if (ascii(header, 0, 4) === 'FORM' && ['AIFF', 'AIFC'].includes(ascii(header, 8, 4))) await aiff(file, tags);
            else if (/\.(mp3|aac)$/i.test(file.name || '') || /audio\/(mpeg|aac)/.test(file.type || '')) await compressedRate(file, header, tags);
            if (file.size >= 128 && (ascii(header, 0, 3) === 'ID3' || /\.mp3$/i.test(file.name || ''))) {
                const tail = await read(file, file.size - 128, 128);
                if (ascii(tail, 0, 3) === 'TAG') {
                    for (const [key, start, end] of [['title',3,33], ['artist',33,63], ['album',63,93], ['year',93,97]]) {
                        assignTag(tags, key, textValue(tail.subarray(start, end), 'windows-1252'));
                    }
                    assignTag(tags, 'genre', genres[tail[127]]);
                }
            }
        } catch (error) {
            console.warn('Unable to read embedded tags:', error);
        }
        return tags;
    }
    async function readTags(file) {
        const { artist, title } = await readDetails(file);
        return { artist, title };
    }
    const api = { extract, readTags, readDetails };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.AudioFrontCover = api;
})(typeof window === 'undefined' ? globalThis : window);
