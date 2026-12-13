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
