(() => {
  const theory = typeof GuitarChords !== "undefined" ? GuitarChords : window.GuitarChords;
  const openStrings = theory.strings;
  const grid = document.getElementById('guitar-strings');
  if (!grid) return;
  const selected = [...grid.querySelectorAll('[data-fret="0"]')];
  const voices = new Set();
  const samples = new Map();
  let audio, output, sampledA4;
  const capoControl = document.getElementById('guitar-capo');
  const root = document.getElementById('guitar-root');
  const type = document.getElementById('guitar-type');
  const prev = document.getElementById('guitar-prev-shape');
  const next = document.getElementById('guitar-next-shape');
  const count = document.getElementById('guitar-shape-count');
  const title = document.getElementById('guitar-chord-name');
  const detail = document.getElementById('guitar-chord-notes');
  const capo = () => Number(capoControl.value) || 0;
  let shapes = [], shapeIndex = 0;
  for (const [id, name] of theory.names.entries()) root.add(new Option(name, id));
  for (const [id, def] of theory.definitions.entries()) {
    type.add(new Option(def.suffix ? def.label + ' (' + def.suffix + ')' : def.label, id));
  }

  function describe() {
    const frets = selected.map(button => Number(button.dataset.fret));
    const matches = theory.analyze(frets);
    const notes = theory.pitches(frets).sort((a, b) => a - b);
    const top = matches[0];
    const names = notes.map(n => theory.names[(n + capo()) % 12]);
    title.textContent = top
      ? theory.label(top) + (capo() ? ' shape · Sounds ' + theory.label(top, capo()) : '')
      : (notes.length > 1 ? 'No exact chord match' : notes.length ? theory.names[(notes[0] + capo()) % 12] : 'No strings selected');
    const alternatives = matches.slice(1, 4).map(result => theory.label(result, capo()));
    detail.textContent = ' · ' + [...frets].reverse().map(n => n < 0 ? '×' : n).join(' ') +
      (names.length ? ' · ' + names.join(' ') : '') +
      (alternatives.length ? ' · Also: ' + alternatives.join(', ') : '');
  }

  function showShape() {
    const shape = shapes[shapeIndex];
    if (shape) shape.forEach((fret, string) => {
      select(grid.querySelector('[data-string="' + string + '"][data-fret="' + fret + '"]'));
    });
    prev.disabled = shapeIndex <= 0;
    next.disabled = shapeIndex >= shapes.length - 1;
    count.textContent = shape ? (shapeIndex + 1) + ' / ' + shapes.length : 'No shape in this fret range';
    describe();
  }

  function clearShapes() {
    shapes = [];
    shapeIndex = 0;
    count.textContent = '';
    prev.disabled = next.disabled = true;
  }

  document.getElementById('guitar-find').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    shapes = theory.voicings(Number(root.value), Number(type.value));
    shapeIndex = 0;
    showShape();
  });
  prev.addEventListener('click', () => { if (shapeIndex > 0) { shapeIndex--; showShape(); } });
  next.addEventListener('click', () => { if (shapeIndex < shapes.length - 1) { shapeIndex++; showShape(); } });
  capoControl.addEventListener('change', describe);


  function applySound() {
    if (!output) return;
    const saved = Number(localStorage.getItem('global.output_volume') ?? 100);
    const volume = Number.isFinite(saved) ? Math.min(100, Math.max(0, saved)) / 100 : 1;
    output.gain.setTargetAtTime(localStorage.getItem('global.sound') === 'false' ? 0 : volume, audio.currentTime, .01);
  }

  function useAudio() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    if (!audio) {
      audio = new Context();
      output = audio.createGain();
      applySound();
      output.connect(window.getOutputDestination?.(audio) ?? audio.destination);
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return true;
  }

  function pluck(midi, when) {
    const a4 = Number(localStorage.getItem('global.a4_hz')) || 440;
    if (a4 !== sampledA4) { samples.clear(); sampledA4 = a4; }
    if (!samples.has(midi)) {
      const frequency = a4 * 2 ** ((midi - 69) / 12);
      const duration = 1.6;
      const sample = audio.createBuffer(1, Math.ceil(audio.sampleRate * duration), audio.sampleRate);
      const data = sample.getChannelData(0);
      const harmonics = Math.min(10, Math.floor(audio.sampleRate / (2 * frequency)));
      const angular = 2 * Math.PI * frequency;
      for (let i = 0; i < data.length; i++) {
        const time = i / audio.sampleRate;
        let value = 0;
        for (let h = 1; h <= harmonics; h++) {
          value += Math.sin(angular * h * time) * Math.sin(h * Math.PI * .18) / h ** 1.5 * Math.exp(-time * (2.1 + .65 * h));
        }
        data[i] = value * .21 * Math.min(1, time / .003, (duration - time) / .03);
      }
      samples.set(midi, sample);
    }

    if (voices.size >= 24) {
      const oldest = voices.values().next().value;
      voices.delete(oldest);
      oldest.stop();
    }
    const source = audio.createBufferSource();
    source.buffer = samples.get(midi);
    source.connect(output);
    voices.add(source);
    source.addEventListener('ended', () => { voices.delete(source); source.disconnect(); }, { once: true });
    source.start(when);
  }

  function select(button) {
    const string = Number(button.dataset.string);
    selected[string]?.classList.remove('button-on');
    selected[string]?.setAttribute('aria-pressed', 'false');
    selected[string] = button;
    button.classList.add('button-on');
    button.setAttribute('aria-pressed', 'true');
  }

  grid.addEventListener('click', event => {
    const button = event.target.closest('[data-string][data-fret]');
    if (!button || event.ctrlKey || event.metaKey) return;
    select(button);
    clearShapes();
    describe();
    const fret = Number(button.dataset.fret);
    if (fret >= 0 && useAudio()) pluck(openStrings[Number(button.dataset.string)] + fret + capo(), audio.currentTime);
  });

  document.getElementById('guitar-strum').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || !useAudio()) return;
    const start = audio.currentTime + .006;
    for (let string = 5; string >= 0; string--) {
      const fret = Number(selected[string].dataset.fret);
      if (fret >= 0) pluck(openStrings[string] + fret + capo(), start + (5 - string) * .024);
    }
  });

  document.getElementById('guitar-reset').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    [...voices].forEach(source => source.stop());
    grid.querySelectorAll('[data-fret="0"]').forEach(select);
    capoControl.value = '0';
    clearShapes();
    describe();
  });

  describe();
  window.addEventListener('pekosoft:global-sound-change', applySound);
  window.addEventListener('pekosoft:global-defaults-change', applySound);
})();
