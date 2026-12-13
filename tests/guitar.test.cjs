const assert = require('node:assert/strict');
const test = require('node:test');
const guitar = require('../js/guitar_chords.js');

test('recognizes E7sus4, E7, inversions, and capo transposition', () => {
  const name = (lowToHigh, capo) => guitar.label(guitar.analyze([...lowToHigh].reverse())[0], capo);
  assert.equal(name([0,2,0,2,0,0]), 'E7sus4');
  assert.equal(name([0,2,0,1,0,0]), 'E7');
  assert.equal(name([0,2,0,2,0,0], 4), 'G♯7sus4');
  assert.equal(name([0,3,2,0,1,0]), 'C/E');
});

test('chord picker returns in-range, chord-correct shapes', () => {
  for (let root = 0; root < 12; root++) {
    for (const [i, def] of guitar.definitions.entries()) {
      const shapes = guitar.voicings(root, i);
      assert.ok(shapes.length, guitar.names[root] + def.suffix);
      for (const shape of shapes) {
        assert.ok(shape.every(f => f >= -1 && f <= 12));
        assert.ok(guitar.analyze(shape).some(result => result.root === root && result.suffix.startsWith(def.suffix)));
      }
    }
  }
});

test('Drop D uses the new bass note for recognition and generated shapes', () => {
  const dropD = [64, 59, 55, 50, 45, 38];
  const fifth = [-1, -1, -1, 0, 0, 0];
  assert.equal(guitar.label(guitar.analyze(fifth, dropD)[0]), 'D5');
  const type = guitar.definitions.findIndex(x => x.suffix === 'm7');
  const shapes = guitar.voicings(2, type, 36, dropD);
  assert.ok(shapes.length);
  for (const shape of shapes) {
    assert.ok(guitar.analyze(shape, dropD).some(result => result.root === 2 && result.suffix === 'm7'));
  }
});
