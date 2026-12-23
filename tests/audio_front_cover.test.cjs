const { test } = require('node:test');
const assert = require('node:assert/strict');
const { extract } = require('../js/audio_front_cover');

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
