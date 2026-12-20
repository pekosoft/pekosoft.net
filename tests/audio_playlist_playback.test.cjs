const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../js/audio_playlist_playback.js'), 'utf8'), { window });
const playback = window.AudioPlaylistPlayback;
const first = { file: {} };
const missing = {};
const last = { preset: {} };
const list = [first, missing, last];

test('mode defaults preserve legacy Loop and prefer explicit saved choices', () => {
    assert.equal(playback.normalizeMode(null), 'once');
    assert.equal(playback.normalizeMode(null, true), 'loop-one');
    assert.equal(playback.normalizeMode('transitions', true), 'transitions');
    assert.equal(playback.normalizeMode('invalid'), 'once');
});

test('Loop All skips unavailable tracks, wraps, and repeats a one-track list', () => {
    assert.equal(playback.nextIndex('loop-all', list, first), 2);
    assert.equal(playback.nextIndex('loop-all', list, last), 0);
    assert.equal(playback.nextIndex('loop-all', [first], first), 0);
    assert.equal(playback.nextIndex('loop-all', [missing], missing), -1);
});

test('ordered modes stop at list end, and no mode advances a hidden track', () => {
    for (const mode of ['preview', 'transitions']) {
        assert.equal(playback.nextIndex(mode, list, first), 2);
        assert.equal(playback.nextIndex(mode, list, last), -1);
    }
    for (const mode of ['once', 'loop-one']) assert.equal(playback.nextIndex(mode, list, first), -1);
    for (const mode of ['loop-all', 'random', 'transitions', 'preview']) {
        assert.equal(playback.nextIndex(mode, list, { file: {} }), -1);
    }
    assert.equal(playback.previewSeconds, 10);
});

test('Random never picks the current or an unavailable track or changes order', () => {
    const fourth = { file: {} };
    const items = Object.freeze([...list, fourth]);
    assert.equal(playback.nextIndex('random', items, first, () => 0), 2);
    assert.equal(playback.nextIndex('random', items, first, () => 0.99), 3);
    assert.equal(playback.nextIndex('random', [first, missing], first), -1);
    assert.deepEqual(items, [first, missing, last, fourth]);
});

test('transitions fade at the ends, handle seeking and speed, and shorten for small clips', () => {
    const envelope = (duration, position, rate) => JSON.parse(JSON.stringify(playback.transitionEnvelope(duration, position, rate)));
    assert.deepEqual(envelope(5, 0.5, 1), { gain: 0.5, ramps: [
        { delay: 0.5, gain: 1 }, { delay: 3.5, gain: 1 }, { delay: 4.5, gain: 0 }
    ] });
    assert.deepEqual(envelope(5, 4.5, 1), { gain: 0.5, ramps: [{ delay: 0.5, gain: 0 }] });
    assert.deepEqual(envelope(2, 0, 2), { gain: 0, ramps: [{ delay: 0.5, gain: 1 }, { delay: 1, gain: 0 }] });
    assert.deepEqual(envelope(NaN, 0, 1), { gain: 1, ramps: [] });
});
