const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(require.resolve("../js/player.js"), "utf8");
const section = (start, end) => {
    const a = source.indexOf(start);
    const b = source.indexOf(end, a);
    assert.ok(a >= 0 && b > a);
    return source.slice(a, b);
};

test("Playlist color follows frequency rather than peak height", () => {
    const getPreview = vm.runInNewContext(
        section("function getWaveformLowBandAlpha", "function getWaveformBandColor") +
        section("function createPlaylistWaveformPreview", "function decodePlaylistWaveform") +
        "\ncreatePlaylistWaveformPreview"
    );
    function tone(hz, level) {
        const sampleRate = 44100;
        const waveform = Float32Array.from({ length: sampleRate }, (_, i) => level * Math.sin(2 * Math.PI * hz * i / sampleRate));
        return { sampleRate, length: waveform.length, numberOfChannels: 1, getChannelData: () => waveform };
    }
    const bass = getPreview(tone(80, 0.75), 96);
    const treble = getPreview(tone(2400, 0.15), 96);
    assert.ok(bass.waveformPeaks[10] > treble.waveformPeaks[10]);
    assert.ok(bass.waveformBandMix[10] <= 0.43);
    assert.ok(treble.waveformBandMix[10] >= 0.57);
    const quieterBass = getPreview(tone(80, 0.08), 96);
    assert.equal(bass.waveformBandMix[10], quieterBass.waveformBandMix[10]);
});
