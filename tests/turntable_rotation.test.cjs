const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname, '../js/turntable.js'), 'utf8');
const spin = js.slice(js.indexOf('const PLATTER_PERIOD'), js.indexOf('function startAnimation()'));

function fixture(native = true) {
  const animations = [];
  const turntable = { style: {} };
  if (native) turntable.animate = (keyframes, timing) => {
    const animation = {
      keyframes, timing, currentTime: 0,
      cancel() { this.cancelled = true; }
    };
    animations.push(animation);
    return animation;
  };
  const ctx = vm.createContext({
    turntable, rotationAngle: 0,
    rpmToDegreesPerMs: rpm => rpm * 360 / 60000
  });
  vm.runInContext(spin, ctx);
  return { turntable, animations, run: source => vm.runInContext(source, ctx) };
}

test('steady playback starts one animation at the selected RPM', () => {
  const f = fixture();
  f.run('setPlatterAngle(90); renderPlatter(33.333, 0, true); renderPlatter(33.333, 16, true)');
  assert.equal(f.animations.length, 1);
  const [first] = f.animations;
  assert.equal(first.timing.duration, 60000 / 33.333);
  assert.equal(first.currentTime, first.timing.duration / 4);
  assert.equal(first.timing.iterations, Infinity);
});

test('Torque ramps advance each frame without retiming the compositor', () => {
  const f = fixture();
  f.run('renderPlatter(33.333, 0, true)');
  const first = f.animations[0];
  first.currentTime = first.timing.duration / 4;
  f.run('renderPlatter(34, 16, false)');
  assert.equal(first.cancelled, true);
  assert.equal(f.run('rotationAngle'), 90);
  const angles = [];
  for (let rpm = 35; rpm < 45; rpm++) {
    f.run('renderPlatter(' + rpm + ', 16, false)');
    angles.push(f.run('rotationAngle'));
  }
  assert.equal(new Set(angles).size, 10);
  assert.equal(f.animations.length, 1);

  f.run('renderPlatter(45, 16, true); renderPlatter(45, 16, true)');
  assert.equal(f.animations.length, 2);
  const next = f.animations[1];
  assert.equal(next.timing.duration, 60000 / 45);
  assert(Math.abs(next.currentTime * 360 / next.timing.duration - (angles.at(-1) + 4.32)) < 0.001);
});

test('reverse starts at the same angle and continues past one revolution', () => {
  const f = fixture();
  f.run('renderPlatter(45, 0, true)');
  f.animations[0].currentTime = f.animations[0].timing.duration / 4;
  f.run('renderPlatter(-45, 16, true)');
  const reverse = f.animations[1];
  assert.equal(reverse.keyframes[1].transform, 'rotate(-360deg)');
  assert.equal(reverse.currentTime, reverse.timing.duration * 0.75);
  reverse.currentTime += reverse.timing.duration;
  f.run('renderPlatter(0, 16, false)');
  assert(Math.abs(f.run('rotationAngle') + 270) < 0.001);
  assert.equal(reverse.cancelled, true);
});

test('without Web Animations the timestamp-driven rotation still works', () => {
  const f = fixture(false);
  f.run('renderPlatter(45, 100, true)');
  assert.equal(f.animations.length, 0);
  assert.equal(f.turntable.style.transform, 'rotate(27deg)');
});

test('rapid Stop and Play leave only one motor frame pending', () => {
  const frames = new Map();
  let nextId = 0;
  const context = vm.createContext({
    isAnimating: false, animationFrameId: null, lastFrameTime: 0,
    animateTurntable() {},
    requestAnimationFrame(callback) { frames.set(++nextId, callback); return nextId; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });
  vm.runInContext(js.slice(js.indexOf('function startAnimation()'), js.indexOf('function setupTurntableToolMenuPanel()')), context);
  vm.runInContext('startAnimation(); stopAnimation(); startAnimation(); startAnimation()', context);
  assert.deepEqual([...frames.keys()], [2]);
  vm.runInContext('stopAnimation()', context);
  assert.equal(frames.size, 0);
});

test('a full Timeline uses two paths and keeps the target step and speed slope', () => {
  const traces = [];
  const context = vm.createContext({
    turntableTimelineSvg: { appendChild: node => traces.push(node) },
    turntableSvgUtils: {
      snapCoordinate: v => Math.floor(v) + 0.5,
      createPath: props => ({ ...props, setAttribute(name, value) { this[name] = value; } })
    },
    speedHistory: Array.from({ length: 513 }, (_, i) => ({ rpm: i ? 45 : 33, speed: i ? 34 : 33 })),
    showTimelineRPM: true, showTimelineSpeed: true, timelineHeight: 100,
    getTimelineY: rpm => 100 - rpm, getTimelineSampleX: index => index * 8,
    getCssVariable: name => name
  });
  vm.runInContext(js.slice(js.indexOf('  if (speedHistory.length > 1) {'), js.indexOf('  if (showTimelinePlayhead && speedHistory.length > 0)')), context);
  assert.equal(traces.length, 2);
  assert.match(traces[0].d, /^M0\.5 67\.5 L8\.5 66\.5 /);
  assert.match(traces[1].d, /^M0\.5 67\.5 H8\.5V55\.5 /);
  assert.match(traces[1].d, /H4096\.5V55\.5$/);
});

test('unavailable log storage does not stop logging in the current session', () => {
  let writes = 0;
  const panel = { value: '' };
  const context = vm.createContext({
    Date, lastLogTime: 0, timelineStorageAvailable: true, turntableText: panel,
    getTimelineRPM: () => 45, currentSpeed: 45, state: { spr: 60 / 45, dps: 270 },
    speedHistory: [], localStorage: { setItem() { writes++; throw new Error('Quota exceeded'); } }
  });
  vm.runInContext(js.slice(js.indexOf('function logRPM()'), js.indexOf('function getTurntableTimelineHeight()')), context);
  vm.runInContext('logRPM(); lastLogTime = 0; logRPM()', context);
  assert.equal(writes, 1);
  assert.equal(panel.value.split('\n').filter(Boolean).length, 2);
});
