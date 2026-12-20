const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const window = {};
vm.runInNewContext(read("js/tap_tempo.js"), { window });

test("Tap averages the latest six hits and starts fresh after two seconds", () => {
  const tap = window.PekoTapTempo.createSession();
  assert.equal(tap.tap(0), 0);
  assert.equal(tap.tap(1000), 60);
  for (const time of [1500, 2000, 2500, 3000]) tap.tap(time);
  assert.equal(tap.tap(3500), 120);
  assert.equal(tap.tap(5600), 0);
  assert.equal(tap.tap(5600), 0);
  assert.ok(Math.abs(tap.tap(5600 + 60000 / 70) - 70) < 1e-8);
  tap.reset();
  assert.equal(tap.tap(7000), 0);
});

test("Audio Player Tap and T save tapped BPM and reset timing between tracks", () => {
  const php = read("tools/audio_player.php");
  assert.match(php, /if \(!\$isVideoPlayer\): \?>\s*<button id="tap-button"/);
  const bindings = JSON.parse(read("data/tool_shortcuts.json"));
  assert.deepEqual(bindings.audio_player.bindings.find(row => row[0] === "T"), ["T", "#tap-button", "Tap tempo", ["Controls|Tap"]]);
  const source = read("js/player.js");
  const start = source.indexOf("const playerTapButton");
  const end = source.indexOf("if (bpmInput)", start);
  assert.ok(start >= 0 && end > start);
  let clock = 0;
  let click;
  const calls = [];
  const browser = { clearTimeout() {}, setTimeout() {} };
  vm.runInNewContext(read("js/tap_tempo.js"), { window: browser, performance: { now: () => clock } });
  const button = { addEventListener: (_, fn) => { click = fn; }, classList: { add() {} } };
  const context = {
    window: browser,
    document: { getElementById: id => id === "tap-button" ? button : null },
    currentPlaylistItem: { id: "first" },
    setTrackBpm: (bpm, source) => calls.push([Math.round(bpm), source])
  };
  vm.runInNewContext(source.slice(start, end), context);
  click();
  assert.deepEqual(calls, []);
  clock += 60000 / 70;
  click();
  assert.deepEqual(calls, [[70, "tap"]]);
  context.currentPlaylistItem = { id: "second" };
  clock += 500;
  click();
  assert.deepEqual(calls, [[70, "tap"]]);
  clock += 500;
  click();
  assert.deepEqual(calls, [[70, "tap"], [120, "tap"]]);
});
