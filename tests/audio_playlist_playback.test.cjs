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
    assert.equal(playback.normalizeMode('play-all', true), 'play-all');
    assert.equal(playback.normalizeMode('invalid'), 'once');
});

test('Loop All skips unavailable tracks, wraps, and repeats a one-track list', () => {
    assert.equal(playback.nextIndex('loop-all', list, first), 2);
    assert.equal(playback.nextIndex('loop-all', list, last), 0);
    assert.equal(playback.nextIndex('loop-all', [first], first), 0);
    assert.equal(playback.nextIndex('loop-all', [missing], missing), -1);
});

test('ordered modes stop at list end, and no mode advances a hidden track', () => {
    for (const mode of ['play-all', 'preview', 'transitions']) {
        assert.equal(playback.nextIndex(mode, list, first), 2);
        assert.equal(playback.nextIndex(mode, list, last), -1);
    }
    for (const mode of ['once', 'loop-one']) assert.equal(playback.nextIndex(mode, list, first), -1);
    for (const mode of ['play-all', 'loop-all', 'random', 'transitions', 'preview']) {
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

test('Transitions cues the tail and skips the middle after each incoming opening', () => {
    const cue = (...args) => JSON.parse(JSON.stringify(playback.transitionCue(...args)));
    assert.equal(playback.transitionSeconds, 5);
    assert.deepEqual(cue(14, 0, 'tail', true), { seek: 9 });
    assert.equal(cue(14, 9, 'tail', true), null);
    assert.equal(cue(14, 4.9, 'head', true), null);
    assert.deepEqual(cue(14, 5.1, 'head', true), { phase: 'tail', seek: 9 });
    assert.deepEqual(cue(14, 5.1, 'head', false), { stop: true });
    assert.deepEqual(cue(8, 5.1, 'head', true), { phase: 'tail', seek: null });
    assert.equal(cue(4, 0, 'tail', true), null);
    assert.equal(cue(NaN, 0, 'tail', true), null);
});
