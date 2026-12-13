const GuitarChords = (() => {
  const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
  const sharpNames = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const strings = [64, 59, 55, 50, 45, 40]; // high to low, as on the fretboard
  const types = [
    ['', 'Major', [0,4,7]], ['m', 'Minor', [0,3,7]], ['5', 'Power', [0,7]],
    ['sus2', 'Suspended 2nd', [0,2,7]], ['sus4', 'Suspended 4th', [0,5,7]],
    ['dim', 'Diminished', [0,3,6]], ['aug', 'Augmented', [0,4,8]],
    ['6', 'Major 6th', [0,4,7,9]], ['m6', 'Minor 6th', [0,3,7,9]],
    ['add9', 'Major add9', [0,2,4,7]], ['m(add9)', 'Minor add9', [0,2,3,7]],
    ['add11', 'Major add11', [0,4,5,7]], ['m(add11)', 'Minor add11', [0,3,5,7]],
    ['6/9', 'Major 6/9', [0,2,4,7,9]], ['m6/9', 'Minor 6/9', [0,2,3,7,9]],
    ['7', 'Dominant 7th', [0,4,7,10]], ['maj7', 'Major 7th', [0,4,7,11]],
    ['m7', 'Minor 7th', [0,3,7,10]], ['m(maj7)', 'Minor major 7th', [0,3,7,11]],
    ['m7♭5', 'Half diminished', [0,3,6,10]], ['dim7', 'Diminished 7th', [0,3,6,9]],
    ['7sus2', 'Dominant 7sus2', [0,2,7,10]], ['7sus4', 'Dominant 7sus4', [0,5,7,10]],
    ['7♭5', 'Dominant 7 flat 5', [0,4,6,10]], ['7♯5', 'Dominant 7 sharp 5', [0,4,8,10]],
    ['maj7♯5', 'Major 7 sharp 5', [0,4,8,11]],
    ['9', 'Dominant 9th', [0,2,4,7,10]], ['maj9', 'Major 9th', [0,2,4,7,11]],
    ['m9', 'Minor 9th', [0,2,3,7,10]], ['9sus4', 'Dominant 9sus4', [0,2,5,7,10]],
    ['7♭9', 'Dominant 7 flat 9', [0,1,4,7,10]], ['7♯9', 'Dominant 7 sharp 9', [0,3,4,7,10]],
    ['7♯11', 'Dominant 7 sharp 11', [0,4,6,7,10]], ['7♭13', 'Dominant 7 flat 13', [0,4,7,8,10]],
    ['maj7♯11', 'Major 7 sharp 11', [0,4,6,7,11]],
    ['11', 'Dominant 11th', [0,2,4,5,7,10]], ['m11', 'Minor 11th', [0,2,3,5,7,10]],
    ['7(add11)', 'Dominant 7 add11', [0,4,5,7,10]], ['m7(add11)', 'Minor 7 add11', [0,3,5,7,10]],
    ['13', 'Dominant 13th', [0,4,9,10], [2,5,7]],
    ['maj13', 'Major 13th', [0,4,9,11], [2,5,7]],
    ['m13', 'Minor 13th', [0,3,9,10], [2,5,7]],
    ['9♭5', 'Dominant 9 flat 5', [0,2,4,6,10]], ['9♯5', 'Dominant 9 sharp 5', [0,2,4,8,10]],
    ['m(maj9)', 'Minor major 9th', [0,2,3,7,11]], ['maj9♯11', 'Major 9 sharp 11', [0,2,4,6,7,11]],
  ];
  const pc = n => ((n % 12) + 12) % 12;
  const mask = notes => notes.reduce((m, n) => m | (1 << pc(n)), 0);
  const pitches = (shape, tuning = strings) => shape.flatMap((fret, i) => fret >= 0 ? [tuning[i] + fret] : []);
  const definitions = types.map(([suffix, label, notes, extras]) => {
    const optional = extras || (notes.length >= 4 && notes.includes(7) && !suffix.includes('sus') ? [7] : []);
    return {
      suffix, label,
      all: mask([...notes, ...optional]),
      required: mask(notes.filter(n => !optional.includes(n))),
      full: mask(notes),
      optional: mask(optional),
      expanded: extras !== undefined
    };
  });

  function analyze(shape, tuning = strings) {
    const notes = pitches(shape, tuning);
    if (notes.length < 2) return [];
    const bass = pc(Math.min(...notes));
    const set = new Set(notes.map(pc));
    const results = [];
    for (const root of set) {
      const relative = mask(notes.map(note => note - root));
      for (const def of definitions) {
        if ((relative & def.required) !== def.required || (relative & ~def.all)) continue;
        const noFifth = Boolean(!def.expanded && def.optional && !(relative & (1 << 7)));
        results.push({ root, bass, suffix: def.suffix + (noFifth ? '(no5)' : ''), score: (root === bass ? 5 : 0) + (relative === def.full ? 4 : 0) - def.suffix.length / 10 - (noFifth ? 1 : 0) });
      }
    }
    return results.sort((a, b) => b.score - a.score);
  }

  function label(result, capo = 0) {
    const spelling = capo && [1, 2, 4, 6, 7, 9, 11].includes(result.root) ? sharpNames : names;
    return spelling[pc(result.root + capo)] + result.suffix +
      (result.root === result.bass ? '' : '/' + spelling[pc(result.bass + capo)]);
  }

  function voicings(root, type, limit = 36, tuning = strings, maxFret = 12) {
    const def = definitions[type];
    if (!def) return [];
    const options = tuning.map(note => [-1, ...Array.from({length: maxFret + 1}, (_, fret) => fret)
      .filter(fret => def.all & (1 << pc(note + fret - root)))]);
    const found = [];
    function walk(frets, low = Infinity, high = -1, bits = 0) {
      if (frets.length === strings.length) {
        if ((bits & def.required) !== def.required) return;
        const sounded = pitches(frets, tuning);
        const first = frets.findIndex(n => n >= 0);
        const last = frets.findLastIndex(n => n >= 0);
        const innerMutes = frets.slice(first, last).filter(n => n < 0).length;
        const fretted = frets.filter(n => n > 0);
        const distinct = new Set(fretted);
        if (distinct.size > 4 || (fretted.length > 4 && distinct.size === fretted.length)) return;
        const position = low === Infinity ? 0 : low;
        const score = (pc(Math.min(...sounded)) === root ? 0 : 12) +
          innerMutes * 5 + (high < 0 ? 0 : (high - low) * .65) +
          position * .32 + (6 - sounded.length) * .58 + (bits === def.full ? 0 : .8);
        found.push({ frets, score, position });
        return;
      }
      const idx = frets.length;
      for (const fret of options[idx]) {
        const nextLow = fret > 0 ? Math.min(low, fret) : low;
        const nextHigh = fret > 0 ? Math.max(high, fret) : high;
        if (nextHigh - nextLow > 3) continue;
        walk([...frets, fret], nextLow, nextHigh, fret < 0 ? bits : bits | (1 << pc(tuning[idx] + fret - root)));
      }
    }
    walk([]);
    return found.sort((a, b) => a.score - b.score).slice(0, limit).map(x => x.frets);
  }

  return { names, strings, definitions, pitches, analyze, label, voicings };
})();
if (typeof module === 'object' && module.exports) module.exports = GuitarChords;
