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

test('six modes migrate the previous combined mode without losing Loop', () => {
    assert.equal(playback.normalizeMode(null), 'one');
    assert.equal(playback.normalizeMode('once'), 'one');
    assert.equal(playback.normalizeMode('loop-one'), 'one');
    assert.equal(playback.normalizeMode('loop-all'), 'all');
    assert.equal(playback.normalizeMode('play-all'), 'all');
    assert.equal(playback.normalizeMode('invalid'), 'one');
    for (const mode of ['one', 'all', 'random', 'transitions', 'preview', 'composite']) {
        assert.equal(playback.normalizeMode(mode), mode);
        assert.equal(playback.normalizeLoop(mode, true), true);
        assert.equal(playback.normalizeLoop(mode, false), false);
    }
    assert.equal(playback.normalizeLoop('loop-all', false), true);
    assert.equal(playback.normalizeLoop('loop-one', false), true);
});

test('ordered playlist modes skip unavailable tracks and wrap only with Loop', () => {
    for (const mode of ['all', 'preview', 'transitions']) {
        assert.equal(playback.nextIndex(mode, list, first), 2);
        assert.equal(playback.nextIndex(mode, list, last), -1);
        assert.equal(playback.nextIndex(mode, list, last, true), 0);
        assert.equal(playback.nextIndex(mode, [first], first, true), 0);
        assert.equal(playback.nextIndex(mode, [missing], missing, true), -1);
    }
    for (const mode of ['one', 'composite']) assert.equal(playback.nextIndex(mode, list, first, true), -1);
    for (const mode of ['all', 'random', 'transitions', 'preview']) {
        assert.equal(playback.nextIndex(mode, list, { file: {} }, true), -1);
    }
    assert.equal(playback.previewSeconds, 10);
});

test('Random visits each playable track once and starts a new pass only with Loop', () => {
    const fourth = { file: {} };
    const items = Object.freeze([...list, fourth]);
    const visited = new Set([first]);
    assert.equal(playback.nextIndex('random', items, first, false, visited, () => 0), 2);
    visited.add(last);
    assert.equal(playback.nextIndex('random', items, last, false, visited, () => 0), 3);
    visited.add(fourth);
    assert.equal(playback.nextIndex('random', items, fourth, false, visited, () => 0), -1);
    assert.equal(playback.nextIndex('random', items, fourth, true, visited, () => 0), 0);
    assert.equal(playback.nextIndex('random', [first, missing], first), -1);
    assert.equal(playback.nextIndex('random', [first, missing], first, true), 0);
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

test('Composite sums synchronized samples, centers mono, and keeps the longest tail', async () => {
    const make = (length, channels = 2, rate = 48000) => {
        const data = Array.from({ length: channels }, () => new Float32Array(length));
        return { length, sampleRate: rate, numberOfChannels: channels,
            getChannelData: channel => data[channel], copyToChannel: (input, channel) => data[channel].set(input) };
    };
    const context = { sampleRate: 48000, createBuffer: (channels, length, rate) => make(length, channels, rate) };
    const mono = make(2, 1);
    mono.getChannelData(0).set([0.25, -0.25]);
    const stereo = make(3);
    stereo.getChannelData(0).set([0.5, 0.25, 0.125]);
    stereo.getChannelData(1).set([-0.25, 0.5, 0.5]);
    const mix = await playback.mixComposite(context, [mono, stereo], async item => item);
    assert.equal(playback.normalizeMode('composite'), 'composite');
    assert.equal(playback.nextIndex('composite', list, first), -1);
    assert.deepEqual(Array.from(mix.getChannelData(0)), [0.75, 0, 0.125]);
    assert.deepEqual(Array.from(mix.getChannelData(1)), [0, 0.25, 0.5]);
    const loud = await playback.mixComposite(context, [stereo, stereo, stereo], async item => item);
    assert.equal(loud.getChannelData(0)[0], 1);
    assert.equal(loud.getChannelData(1)[2], 1);
    assert.equal(await playback.mixComposite(context, [mono], async item => item, () => false), null);
});
