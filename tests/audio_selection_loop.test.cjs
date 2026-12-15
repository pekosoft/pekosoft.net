const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../js/audio_selection_loop.js"), "utf8");

function harness() {
    const nodes = [];
    const context = {
        currentTime: 0,
        createBufferSource() {
            const node = {
                connect(destination) { this.destination = destination; },
                disconnect() { this.disconnected = true; },
                start(when, offset) { this.started = [when, offset]; },
                stop() { this.stopped = true; }
            };
            nodes.push(node);
            return node;
        }
    };
    const media = {
        currentTime: 0, playbackRate: 1, paused: true, ended: false,
        play() { this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
        dispatchEvent() {}
    };
    const window = { setInterval() { return 1; }, clearInterval() {} };
    vm.runInNewContext(source, { window, Event });
    const loop = window.PekoAudioSelectionLoop.create({
        media, getContext: () => context, getDestination: () => "playback"
    });
    return { nodes, context, media, loop, audio: loop.transport };
}

test("loops on exact sample boundaries without seeking at each repeat", async () => {
    const { nodes, context, media, loop, audio } = harness();
    loop.setSelection({ sampleRate: 1000, length: 8000 }, { start: 1.2503, end: 2.6504 });
    await audio.play();
    assert.equal(media.paused, true);
    assert.equal(audio.paused, false);
    assert.equal(nodes[0].loop, true);
    assert.equal(nodes[0].loopStart, 1.25);
    assert.equal(nodes[0].loopEnd, 2.65);
    assert.equal(nodes[0].destination, "playback");
    assert.deepEqual(nodes[0].started, [0, 1.25]);
    context.currentTime = 4.4;
    assert.ok(Math.abs(audio.currentTime - 1.45) < 1e-9);
    assert.equal(nodes.length, 1);
    audio.pause();
    assert.equal(audio.paused, true);
    assert.equal(nodes[0].stopped, true);
    assert.ok(Math.abs(media.currentTime - 1.45) < 1e-9);
});

test("leaving a loop hands playback back at the current position", async () => {
    const { nodes, context, media, loop, audio } = harness();
    const buffer = { sampleRate: 1000, length: 8000 };
    loop.setSelection(buffer, { start: 1, end: 2 });
    await audio.play();
    context.currentTime = 1.5;
    loop.setSelection(null, null);
    assert.equal(loop.active, false);
    assert.equal(media.paused, false);
    assert.equal(media.currentTime, 1.5);
    assert.equal(nodes[0].disconnected, true);

    loop.setSelection(buffer, { start: 1, end: 2 });
    assert.equal(loop.active, true);
    audio.playbackRate = 0.8;
    assert.equal(loop.active, false);
    assert.equal(media.playbackRate, 0.8);
    audio.playbackRate = 1;
    assert.equal(loop.active, true);
    audio.src = "blob:new-track";
    assert.equal(loop.active, false);
    assert.equal(nodes.at(-1).stopped, true);
});
