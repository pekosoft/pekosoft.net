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
      keyframes, timing, currentTime: 0, rates: [],
      updatePlaybackRate(rate) { this.rates.push(rate); },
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

test('steady playback updates the compositor once and speed changes keep the same phase', () => {
  const f = fixture();
  f.run('setPlatterAngle(90); renderPlatter(33.333, 16); renderPlatter(33.333, 16)');
  assert.equal(f.animations.length, 1);
  const [first] = f.animations;
  assert.equal(first.currentTime, 15000);
  assert.equal(first.timing.duration, 60000);
  assert.equal(first.timing.iterations, Infinity);
  assert.deepEqual(first.rates, [33.333]);

  first.currentTime = 18000;
  f.run('renderPlatter(45, 16)');
  assert.equal(first.currentTime, 18000);
  assert.deepEqual(first.rates, [33.333, 45]);
  f.run('freezePlatter()');
  assert.equal(f.turntable.style.transform, 'rotate(108deg)');
  assert.equal(first.cancelled, true);
});

test('reverse starts at the same angle and continues past one revolution', () => {
  const f = fixture();
  f.run('renderPlatter(45, 16)');
  f.animations[0].currentTime = 15000;
  f.run('renderPlatter(-45, 16)');
  const reverse = f.animations[1];
  assert.equal(reverse.keyframes[1].transform, 'rotate(-360deg)');
  assert.equal(reverse.currentTime, 45000);
  assert.deepEqual(reverse.rates, [45]);
  reverse.currentTime += 65000;
  f.run('renderPlatter(0, 16)');
  assert.equal(f.turntable.style.transform, 'rotate(-300deg)');
  assert.equal(reverse.cancelled, true);
});

test('without Web Animations the existing timestamp-driven rotation still works', () => {
  const f = fixture(false);
  f.run('renderPlatter(45, 100)');
  assert.equal(f.animations.length, 0);
  assert.equal(f.turntable.style.transform, 'rotate(27deg)');
});
