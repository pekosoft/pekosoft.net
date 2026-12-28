const { test } = require('node:test');
const assert = require('node:assert/strict');
const { extract, readTags } = require('../js/audio_front_cover');

const jpeg = Buffer.from([255, 216, 255, 0, 111, 217]);
const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function be(value, length = 4) {
    const data = Buffer.alloc(length);
    data.writeUIntBE(value, 0, length);
    return data;
}
function ss(value) {
    return Buffer.from([value >> 21, value >> 14 & 127, value >> 7 & 127, value & 127]);
}
function frame(type, image, version = 3) {
    const body = Buffer.concat([Buffer.from([0]), Buffer.from(version === 2 ? 'JPG' : 'image/jpeg\0'), Buffer.from([type, 0]), image]);
    return Buffer.concat([Buffer.from(version === 2 ? 'PIC' : 'APIC'), version === 2 ? be(body.length, 3)
        : version === 4 ? ss(body.length) : be(body.length), Buffer.alloc(version === 2 ? 0 : 2), body]);
}
function tag(frames, version = 3) {
    const body = Buffer.concat(frames);
    return Buffer.concat([Buffer.from([73, 68, 51, version, 0, 0]), ss(body.length), body]);
}
function box(name, ...parts) {
    const body = Buffer.concat(parts);
    return Buffer.concat([be(body.length + 8), Buffer.from(name), body]);
}
async function bytesOf(blob) { return Buffer.from(await blob.arrayBuffer()); }

test('ID3v2.2, 2.3 and 2.4 prefer front artwork over other pictures', async () => {
    for (const version of [2, 3, 4]) {
        const result = await extract(new Blob([tag([frame(0, png, version), frame(4, png, version), frame(3, jpeg, version)], version)]));
        assert.equal(result.type, 'image/jpeg');
        assert.deepEqual(await bytesOf(result), jpeg);
    }
});

test('FLAC skips unrelated blocks and reads the front picture', async () => {
    const picture = Buffer.concat([be(3), be(10), Buffer.from('image/jpeg'), be(0),
        be(240), be(240), be(24), be(0), be(jpeg.length), jpeg]);
    const block = Buffer.concat([Buffer.from([128 | 6]), be(picture.length, 3), picture]);
    const result = await extract(new Blob([Buffer.from('fLaC'), Buffer.from([0, 0, 0, 0]), block]));
    assert.deepEqual(await bytesOf(result), jpeg);
});

test('M4A scans past the audio payload, WAV reads ID3 chunks', async () => {
    const m4a = new Blob([box('ftyp', Buffer.from('M4A ')), box('mdat', Buffer.alloc(123)),
        box('moov', box('udta', box('meta', Buffer.alloc(4), box('ilst', box('covr', box('data', Buffer.alloc(8), png))))))]);
    assert.equal((await extract(m4a)).type, 'image/png');
    const id3 = tag([frame(3, jpeg)]);
    const size = Buffer.alloc(4);
    size.writeUInt32LE(id3.length);
    const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEid3 '), size, id3]);
    assert.deepEqual(await bytesOf(await extract(new Blob([wav]))), jpeg);
});

test('rejects missing, malformed, back-only and unsafe artwork without blocking playback', async () => {
    for (const data of [Buffer.alloc(24), tag([frame(4, jpeg)]), tag([frame(3, Buffer.from('<svg onload="alert(1)">'))]),
        tag([frame(3, jpeg)]).subarray(0, 16)]) assert.equal(await extract(new Blob([data])), null);
});

function textFrame(name, text, version = 3) {
    const body = Buffer.concat([Buffer.from([3]), Buffer.from(text)]);
    return Buffer.concat([Buffer.from(name), version === 2 ? be(body.length, 3)
        : version === 4 ? ss(body.length) : be(body.length), Buffer.alloc(version === 2 ? 0 : 2), body]);
}
function le(value) {
    const data = Buffer.alloc(4);
    data.writeUInt32LE(value);
    return data;
}
test('tag reader finds artist and title independently of artwork', async () => {
    for (const version of [2, 3, 4]) {
        const blob = new Blob([tag([frame(3, png, version), textFrame(version === 2 ? 'TP1' : 'TPE1', 'Åse', version),
            textFrame(version === 2 ? 'TT2' : 'TIT2', 'Snow', version)], version)]);
        assert.deepEqual(await readTags(blob), { artist: 'Åse', title: 'Snow' });
        assert.equal((await extract(blob)).type, 'image/png');
    }
});
test('FLAC Vorbis, MP4 atoms and RIFF ID3 read only the requested tags', async () => {
    const comments = ['ARTIST=Example', 'TITLE=Winter', 'ALBUM=Ignored'].map(x => Buffer.concat([le(Buffer.byteLength(x)), Buffer.from(x)]));
    const block = Buffer.concat([le(0), le(comments.length), ...comments]);
    const flac = new Blob([Buffer.from('fLaC'), Buffer.from([128 | 4]), be(block.length, 3), block]);
    const atom = (name, value) => {
        const data = box('data', Buffer.alloc(8), Buffer.from(value));
        return Buffer.concat([be(data.length + 8), Buffer.from(name, 'latin1'), data]);
    };
    const mp4 = new Blob([box('ftyp', Buffer.from('M4A ')), box('moov', box('udta', box('meta', Buffer.alloc(4),
        box('ilst', atom('©ART', 'Example'), atom('©nam', 'Winter')))))]);
    const id = tag([textFrame('TPE1', 'Example'), textFrame('TIT2', 'Winter')]);
    const wav = new Blob([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEid3 '), le(id.length), id]);
    for (const file of [flac, mp4, wav]) assert.deepEqual(await readTags(file), { artist: 'Example', title: 'Winter' });
    assert.deepEqual(await readTags(new Blob([Buffer.alloc(40)])), { artist: '', title: '' });
});

test('extended local tags preserve Unicode, key, year and genre', async () => {
    const { readDetails } = require('../js/audio_front_cover');
    const mp3 = new Blob([tag([textFrame('TPE1','Åse'),textFrame('TIT2','Tone'),textFrame('TALB','Album'),
        textFrame('TXXX','INITIALKEY\0Am'),textFrame('TYER','2026'),textFrame('TCON','(52)')]),
        Buffer.from([255,251,148,0]),Buffer.alloc(200)]);
    const info = await readDetails(mp3);
    assert.deepEqual([info.artist,info.title,info.album,info.key,info.year,info.genre],['Åse','Tone','Album','Am','2026','Electronic']);
    assert.equal(info.sampleRate,48000);
    const fmt = Buffer.alloc(16); fmt.writeUInt16LE(1);fmt.writeUInt16LE(2,2);fmt.writeUInt32LE(96000,4);fmt.writeUInt32LE(576000,8);fmt.writeUInt16LE(6,12);fmt.writeUInt16LE(24,14);
    const wav = new Blob([Buffer.from('RIFF'),le(0),Buffer.from('WAVEfmt '),le(16),fmt]);
    const wave = await readDetails(wav);
    assert.equal(wave.sampleRate,96000); assert.equal(wave.bitrate,4608);
    assert.equal(wave.title,'');
});

test('FLAC stream information and Vorbis comments report original source rate', async () => {
    const { readDetails } = require('../js/audio_front_cover');
    const streamInfo = Buffer.alloc(34);
    const rate = 88200;streamInfo[10]=rate>>12;streamInfo[11]=rate>>4&255;streamInfo[12]=(rate&15)<<4;
    const values=['ARTIST=Example','ALBUM=Local','INITIALKEY=C#m','DATE=2025-04-07','GENRE=Lofi'];
    const comments=values.map(x=>Buffer.concat([le(Buffer.byteLength(x)),Buffer.from(x)]));
    const block=Buffer.concat([le(0),le(comments.length),...comments]);
    const info=await readDetails(new Blob([Buffer.from('fLaC'),Buffer.from([0]),be(34,3),streamInfo,Buffer.from([132]),be(block.length,3),block]));
    assert.equal(info.sampleRate,88200);assert.equal(info.album,'Local');assert.equal(info.key,'C#m');assert.equal(info.year,'2025');assert.equal(info.genre,'Lofi');
});

test('MP4 freeform key and sample entry rate read without decoding', async () => {
    const { readDetails } = require('../js/audio_front_cover');
    const entry=Buffer.alloc(28);entry.writeUInt32BE(44100*65536,24);
    const free=box('----',box('name',Buffer.alloc(4),Buffer.from('INITIALKEY')),box('data',Buffer.alloc(8),Buffer.from('8A')));
    const mp4=new Blob([box('ftyp',Buffer.from('M4A ')),box('moov',box('trak',box('mdia',box('minf',box('stbl',box('stsd',Buffer.alloc(8),box('mp4a',entry)))))),
        box('udta',box('meta',Buffer.alloc(4),box('ilst',free))))]);
    const info=await readDetails(mp4);
    assert.equal(info.key,'8A');assert.equal(info.sampleRate,44100);
});
