const assert = require('node:assert/strict');
const test = require('node:test');
const { createTransport, durationOf, sliceSegments, replaceSegments, locateTime, applyGainToSegments } = require('../js/video_player_adapter.js');

test('video ranges use edited time for existing delete, copy and paste operations', () => {
    const source = [{ start: 0, end: 5 }];
    const edited = replaceSegments(source, 1, 3);
    assert.deepEqual(edited, [{ start: 0, end: 1 }, { start: 3, end: 5 }]);
    assert.equal(durationOf(edited), 3);
    assert.deepEqual(locateTime(edited, 1), { index: 1, offset: 1, sourceTime: 3 });
    assert.deepEqual(locateTime(edited, 2.5), { index: 1, offset: 1, sourceTime: 4.5 });
    const copied = sliceSegments(edited, 0.5, 1.5);
    assert.deepEqual(copied, [{ start: 0.5, end: 1 }, { start: 3, end: 3.5 }]);
    assert.equal(durationOf(replaceSegments(edited, 2, 2, copied)), 4);
    assert.deepEqual(source, [{ start: 0, end: 5 }]);
});

class FakeVideo extends EventTarget {
    currentTime = 0;
    duration = 5;
    paused = true;
    seeking = false;
    ended = false;
    async play() { this.paused = false; }
    pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
}

test('edited transport uses one media clock, skips cut content and loops edited duration', async () => {
    const video = new FakeVideo();
    const edit = createTransport(video);
    const { transport } = edit;
    edit.replace([{ start: 0, end: 1 }, { start: 3, end: 4 }]);
    assert.equal(transport.duration, 2);
    transport.currentTime = 1.2;
    assert.ok(Math.abs(video.currentTime - 3.2) < 1e-9);
    video.dispatchEvent(new Event('seeked'));
    transport.currentTime = 0;
    video.dispatchEvent(new Event('seeked'));
    await transport.play();
    video.currentTime = 1;
    video.dispatchEvent(new Event('timeupdate'));
    assert.equal(video.currentTime, 3);
    assert.equal(transport.currentTime, 1);
    video.dispatchEvent(new Event('seeked'));
    transport.loop = true;
    video.currentTime = 4;
    video.dispatchEvent(new Event('timeupdate'));
    assert.equal(transport.currentTime, 0);
    assert.equal(video.paused, false);
});

test('empty edit stops the visual transport without changing media source and can be undone', async () => {
    const video = new FakeVideo();
    const edit = createTransport(video);
    edit.replace([{ start: 0, end: 5 }]);
    const original = edit.read();
    edit.replace([]);
    assert.equal(edit.transport.duration, 0);
    await edit.transport.play();
    assert.ok(video.paused);
    edit.replace(original);
    assert.equal(edit.transport.duration, 5);
});

test('audio gain follows selections, undo snapshots and timeline cut/paste', () => {
    const original = [{ start: 0, end: 2 }, { start: 4, end: 5 }];
    const normalized = applyGainToSegments(original, 1, 2.5, 4);
    assert.deepEqual(normalized, [
        { start: 0, end: 1 },
        { start: 1, end: 2, gain: 4 },
        { start: 4, end: 4.5, gain: 4 },
        { start: 4.5, end: 5 }
    ]);
    assert.equal(durationOf(normalized), durationOf(original));
    const copied = sliceSegments(normalized, 1.5, 2.5);
    assert.deepEqual(copied, [{ start: 1.5, end: 2, gain: 4 }, { start: 4, end: 4.5, gain: 4 }]);
    assert.deepEqual(replaceSegments(normalized, 0, 1, copied), [...copied, ...normalized.slice(1)]);
    assert.deepEqual(applyGainToSegments(normalized, 1, 2.5, 0.25), original);
});

test('playback schedules Normalize on the video clock without jumping at gain boundaries', async () => {
    const video = new FakeVideo();
    const edit = createTransport(video);
    let plan;
    edit.setGainSchedule((gain, upcoming) => { plan = { gain, upcoming }; });
    const before = [{ start: 0, end: 5 }];
    const after = applyGainToSegments(before, 1, 2, 4);
    edit.replace(after);
    await edit.transport.play();
    video.dispatchEvent(new Event('playing'));
    assert.deepEqual(plan, { gain: 1, upcoming: [{ gain: 4, delay: 1 }, { gain: 1, delay: 2 }] });
    video.playbackRate = 2;
    video.dispatchEvent(new Event('ratechange'));
    assert.equal(plan.upcoming[0].delay, 0.5);
    video.currentTime = 1.25;
    video.dispatchEvent(new Event('timeupdate'));
    assert.equal(edit.transport.currentTime, 1.25);
    assert.deepEqual(plan, { gain: 4, upcoming: [{ gain: 1, delay: 0.375 }] });
    video.dispatchEvent(new Event('waiting'));
    assert.deepEqual(plan, { gain: 4, upcoming: [] });
    edit.replace(before);
    assert.equal(edit.transport.currentTime, 1.25);
    assert.deepEqual(plan, { gain: 1, upcoming: [] });
});
