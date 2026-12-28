const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../js/metronome.js'), 'utf8');
const scheduler = source.slice(source.indexOf('function playMetronome()'), source.indexOf("document.addEventListener('visibilitychange'"));

function fixture(bpm) {
  const clicks = [];
  const timers = new Set();
  let timer = 0;
  const ctx = vm.createContext({
    METRONOME_MIN_LEAD: 0.006, METRONOME_LOOKAHEAD: 0.1,
    isPlaying: true, playlistDownbeat: false, metronomeTimer: null, beatHistory: [], beatInBar: -1, pendulumDirection: -30,
    audioContext: { state: 'running', currentTime: 0 },
    nextTickTime: 0, scheduledBPM: null, lastTickTime: null, lastValidBPM: bpm, bpm,
    getValidatedBPM: () => ctx.bpm,
    clearTimeout: id => timers.delete(id),
    setTimeout() { timers.add(++timer); return timer; },
    tick(time, interval, tempo) {
      ctx.beatInBar = (ctx.beatInBar + 1) % 4;
      ctx.pendulumDirection *= -1;
      ctx.lastTickTime = time;
      clicks.push([time, interval, tempo, ctx.beatInBar]);
    }
  });
  vm.runInContext(scheduler, ctx);
  return { ctx, clicks, timers, at(time) { ctx.audioContext.currentTime = time; ctx.playMetronome(); } };
}

test('late callbacks skip expired beats without replaying them or losing bar phase', () => {
  const { at, ctx, clicks, timers } = fixture(240);
  at(0);
  at(0.2);
  at(1.45);
  assert.equal(clicks.length, 3);
  assert.ok(Math.abs(clicks.at(-1)[0] - 1.506) < 1e-9);
  assert.equal(clicks.at(-1)[3], 2);
  assert.equal(ctx.pendulumDirection, 30);
  assert.equal(timers.size, 1);
});

test('faster tempo takes effect on the next possible beat and blank input keeps it running', () => {
  const { at, ctx, clicks } = fixture(40);
  at(0);
  ctx.bpm = ctx.lastValidBPM = 240;
  at(0.2);
  assert.ok(Math.abs(clicks.at(-1)[0] - 0.256) < 1e-9);
  ctx.bpm = null;
  at(0.45);
  assert.ok(Math.abs(clicks.at(-1)[0] - 0.506) < 1e-9);
});

test('interrupted audio leaves one timer and schedules no clicks until it returns', () => {
  const { at, ctx, clicks, timers } = fixture(120);
  ctx.audioContext.state = 'interrupted';
  at(0);
  at(1);
  assert.equal(clicks.length, 0);
  assert.equal(timers.size, 1);
  ctx.audioContext.state = 'running';
  at(1);
  assert.deepEqual(clicks.map(click => click[0]), [1.006]);
});

test('A recalled Playlist rhythm starts at beat one without discarding existing history', () => {
  const {at,ctx,clicks}=fixture(120);
  ctx.beatHistory.push({}, {}, {});
  ctx.playlistDownbeat = true;
  at(0);
  assert.equal(clicks[0][3],0);
  assert.equal(ctx.beatHistory.length,3);
  assert.equal(ctx.playlistDownbeat,false);
});

test('Lookahead does not schedule a click at or beyond the duration boundary and advances just once', () => {
  const {at,ctx,clicks,timers}=fixture(120);
  let advanced=0;
  ctx.metronomePlaylistTransport={
    deadline:()=>0.51,
    advanceIfDue(now) { if(now<0.51) return false; advanced++; ctx.isPlaying=false; return true; }
  };
  at(0);at(.45);
  assert.equal(clicks.length,2);
  // Deadline may fall just after the second click but before the next one.
  at(.49);assert.equal(clicks.length,2);
  at(.51);assert.equal(advanced,1);assert.equal(timers.size,0);
});

test('Gap keeps the scheduler alive without scheduling clicks', () => {
  const {at,ctx,clicks,timers}=fixture(120);
  let gap=false;
  ctx.metronomePlaylistTransport={deadline:()=>1,advanceIfDue(now){if(now>=1)gap=true;return false;},isGap:()=>gap};
  at(0);at(.45);at(1);at(2);at(3.9);
  assert.equal(clicks.length,2); assert.equal(timers.size,1);
});
