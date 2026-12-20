const assert = require('node:assert/strict');
const test = require('node:test');
const tempo = require('../js/audio_playlist_tempo.js');

test('manual BPM takes priority, then a tag, then a marked estimate', () => {
    assert.deepEqual(tempo.display({ manualBpm: 71, manualBpmSource: 'tap', taggedBpm: 80, estimatedBpm: 140 }),
        { text: '71', title: 'Tapped tempo' });
    assert.deepEqual(tempo.display({ manualBpm: '72.1234', taggedBpm: 80 }), { text: '72.123', title: 'Entered tempo' });
    assert.deepEqual(tempo.display({ manualBpm: '', taggedBpm: 80, estimatedBpm: 140 }),
        { text: '80', title: 'BPM embedded in file' });
    assert.deepEqual(tempo.display({ estimatedBpm: 140 }), { text: '~140', title: 'Estimated from the audio' });
    assert.deepEqual(tempo.display({ bpm: 120, manualBpm: false, taggedBpm: 999 }), { text: '', title: 'BPM unavailable' });
    assert.equal(tempo.fields({ manualBpm: '71', manualBpmSource: 'tap' }).manualBpm, 71);
});

test('reads the existing WAV BPM and ID3 v2.2, v2.3 and v2.4 text tags', () => {
    function id3(version, id, value) {
        const headerSize = version === 2 ? 6 : 10;
        const frame = Buffer.alloc(headerSize + value.length + 1);
        frame.write(id, 0);
        frame[version === 2 ? 5 : 7] = value.length + 1;
        frame.write(value, headerSize + 1);
        const header = Buffer.from([73, 68, 51, version, 0, 0, 0, 0, 0, frame.length]);
        return Uint8Array.from(Buffer.concat([header, frame])).buffer;
    }
    assert.equal(tempo.tag(new ArrayBuffer(0), 128.5), 128.5);
    for (const v of [2, 3, 4]) assert.equal(tempo.tag(id3(v, v === 2 ? 'TBP' : 'TBPM', '74.5')), 74.5);
    assert.equal(tempo.tag(id3(3, 'TIT2', '120')), null);
    assert.equal(tempo.tag(id3(4, 'TBPM', 'n/a')), null);
});

test('reads BPM in a FLAC comment and ignores truncated metadata', () => {
    const field = (value) => {
        const item = Buffer.alloc(4 + value.length);
        item.writeUInt32LE(value.length);
        item.write(value, 4);
        return item;
    };
    const count = Buffer.from([2, 0, 0, 0]);
    const block = Buffer.concat([field('test'), count, field('TITLE=Example'), field('bpm=97.5')]);
    const bytes = Uint8Array.from(Buffer.concat([Buffer.from('fLaC'), Buffer.from([132, 0, 0, block.length]), block]));
    assert.equal(tempo.tag(bytes.buffer), 97.5);
    assert.equal(tempo.tag(bytes.slice(0, -1).buffer), null);
});

function buffer(kind, bpm) {
    const sampleRate = 8000, duration = 12;
    const samples = new Float32Array(duration * sampleRate);
    for (let i = 0; i < samples.length; i++) {
        const t = i / sampleRate;
        const elapsed = t % (60 / bpm);
        if (kind === 'pulse' && elapsed < 0.035) samples[i] = Math.cos(t * 2 * Math.PI * 130) * Math.exp(-90 * elapsed);
        if (kind === 'tone') samples[i] = Math.sin(t * 2 * Math.PI * 440);
    }
    return { sampleRate, duration, length: samples.length, numberOfChannels: 1, getChannelData: () => samples };
}

test('estimates steady beats but leaves sine tones and silence unlabelled', () => {
    for (const bpm of [70, 75, 120, 155]) assert.ok(Math.abs(tempo.estimate(buffer('pulse', bpm)) - bpm) <= 1, String(bpm));
    assert.equal(tempo.estimate(buffer('tone', 120)), null);
    assert.equal(tempo.estimate(buffer('silent', 120)), null);
});
