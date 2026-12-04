const assert = require('node:assert/strict');
const test = require('node:test');
const { createTransport, durationOf, sliceSegments, replaceSegments, locateTime } = require('../js/video_player_adapter.js');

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
