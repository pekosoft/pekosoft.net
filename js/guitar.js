(() => {
  const theory = typeof GuitarChords !== "undefined" ? GuitarChords : window.GuitarChords;
  const tunings = {
    standard: theory.strings,
    'drop-d': [64,59,55,50,45,38],
    dadgad: [62,57,55,50,45,38],
    'open-d': [62,57,54,50,45,38],
    'open-g': [62,59,55,50,43,38],
    'half-down': [63,58,54,49,44,39]
  };
  const grid = document.getElementById('guitar-strings');
  if (!grid) return;
  const capoGuide = grid.querySelector('.guitar-capo-guide');
  const selected = [...grid.querySelectorAll('[data-fret="0"]')];
  const voices = new Set();
  const samples = new Map();
  let audio, output, pre, volumeGain, sampledA4;
  const capoControl = document.getElementById('guitar-capo');
  const root = document.getElementById('guitar-root');
  const type = document.getElementById('guitar-type');
  const prev = document.getElementById('guitar-prev-shape');
  const next = document.getElementById('guitar-next-shape');
  const count = document.getElementById('guitar-shape-count');
  const title = document.getElementById('guitar-chord-name');
  const detail = document.getElementById('guitar-chord-notes');
  const capo = () => Number(capoControl.value) || 0;
  const tuning = document.getElementById('guitar-tuning');
  const direction = document.getElementById('guitar-direction');
  const speed = document.getElementById('guitar-strum-speed');
  const swipe = document.getElementById('guitar-swipe');
  const leftHanded = document.getElementById('guitar-left-handed');
  const volume = document.getElementById('volume-slider');
  const sound = document.getElementById('sound-master-button');
  const timeline = window.createGuitarTimeline({
    noteName: midi => theory.names[midi % 12] + (Math.floor(midi / 12) - 1),
    useAudio,
    getAudioTime: () => audio.currentTime,
    playNote: pluck
  });
  sound.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    const enabled = sound.classList.toggle('button-on');
    sound.setAttribute('aria-pressed', String(enabled));
    applySound();
  });
  const panel = document.getElementById('guitar-panel');
  const saved = document.getElementById('guitar-saved');
  const recall = document.getElementById('guitar-recall');
  const remove = document.getElementById('guitar-remove');
  const status = document.getElementById('guitar-status');
  const frets = () => selected.map(button => Number(button.dataset.fret));
  const openStrings = () => tunings[tuning.value] || tunings.standard;
  const validTuning = key => Object.hasOwn(tunings, key);
  const savedTuning = localStorage.getItem('guitar.tuning');
  tuning.value = validTuning(savedTuning) ? savedTuning : 'standard';
  direction.value = localStorage.getItem('guitar.direction') === 'up' ? 'up' : 'down';
  capoControl.value = String(Math.min(12, Math.max(0, Math.round(Number(localStorage.getItem('guitar.capo')) || 0))));
  volume.value = localStorage.getItem('guitar.volume') ?? '100';
  const storedSpeed = localStorage.getItem('guitar.strumSpeed');
  speed.value = [...speed.options].some(option => option.value === storedSpeed) ? storedSpeed : '24';
  speed.addEventListener('change', () => localStorage.setItem('guitar.strumSpeed', speed.value));
  function setToggle(button, key, className, enabled) {
    button.classList.toggle('button-on', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    grid.classList.toggle(className, enabled);
    localStorage.setItem('guitar.' + key, String(enabled));
  }
  for (const [button, key, className] of [[swipe, 'swipe', 'swipe-enabled'], [leftHanded, 'leftHanded', 'left-handed']]) {
    setToggle(button, key, className, localStorage.getItem('guitar.' + key) === 'true');
    button.addEventListener('click', event => {
      if (!event.ctrlKey && !event.metaKey) setToggle(button, key, className, !grid.classList.contains(className));
    });
  }
  let savedChords = [];
  try {
    const records = JSON.parse(localStorage.getItem('guitar.chords') || '[]');
    if (Array.isArray(records)) {
      savedChords = records.filter(chart => chart && typeof chart.name === 'string' && validTuning(chart.tuning) &&
        Number.isInteger(chart.capo) && chart.capo >= 0 && chart.capo <= 12 &&
        Array.isArray(chart.frets) && chart.frets.length === 6 && chart.frets.every(n => Number.isInteger(n) && n >= -1 && n <= 12)).slice(0, 100);
    }
  } catch (_) {}
  let shapes = [], shapeIndex = 0;
  for (const [id, name] of theory.names.entries()) root.add(new Option(name, id));
  for (const [id, def] of theory.definitions.entries()) {
    type.add(new Option(def.suffix ? def.label + ' (' + def.suffix + ')' : def.label, id));
  }

  function describe() {
    const capoFret = capo();
    capoGuide.hidden = capoFret === 0;
    if (capoFret > 0) {
      // The string name, mute button and open string precede fret 1.
      capoGuide.style.setProperty('--capo-column', String(capoFret + 3));
    }
    const shape = frets();
    const matches = theory.analyze(shape, openStrings());
    const notes = theory.pitches(shape, openStrings()).sort((a, b) => a - b);
    const top = matches[0];
    const names = notes.map(n => theory.names[(n + capo()) % 12]);
    title.textContent = top
      ? theory.label(top) + (capo() ? ' shape · Sounds ' + theory.label(top, capo()) : '')
      : (notes.length > 1 ? 'No exact chord match' : notes.length ? theory.names[(notes[0] + capo()) % 12] : 'No strings selected');
    const alternatives = matches.slice(1, 4).map(result => theory.label(result, capo()));
    detail.textContent = ' · ' + [...shape].reverse().map(n => n < 0 ? '×' : n).join(' ') +
      (names.length ? ' · ' + names.join(' ') : '') +
      (alternatives.length ? ' · Also: ' + alternatives.join(', ') : '');
    panel.value = [title.textContent, 'Frets (low to high): ' + [...shape].reverse().map(n => n < 0 ? '×' : n).join(' '),
      'Tuning: ' + tuning.selectedOptions[0].text, 'Capo: ' + capo(), 'Notes: ' + (names.join(' ') || 'None'),
      alternatives.length ? 'Also: ' + alternatives.join(', ') : ''].filter(Boolean).join('\n');
  }

  function updateTuningLabels() {
    openStrings().forEach((note, i) => {
      const name = theory.names[note % 12] + (Math.floor(note / 12) - 1);
      grid.querySelector('[data-guitar-string-name="' + i + '"]').textContent = name;
      grid.querySelectorAll('[data-string="' + i + '"]').forEach(button => {
        const n = Number(button.dataset.fret);
        button.setAttribute('aria-label', n < 0 ? 'Mute ' + name : name + (n === 0 ? ' open' : ' fret ' + n));
      });
    });
  }

  function showSaved(index = 0) {
    saved.replaceChildren(...(savedChords.length
      ? savedChords.map((chart, id) => new Option(chart.name, id))
      : [new Option('No saved chords', '')]));
    if (savedChords.length) saved.value = String(Math.min(index, savedChords.length - 1));
    recall.disabled = remove.disabled = savedChords.length === 0;
  }

  function storeChords() {
    try { localStorage.setItem('guitar.chords', JSON.stringify(savedChords)); return true; }
    catch (_) { status.textContent = 'Browser storage is unavailable.'; return false; }
  }

  function showShape() {
    const shape = shapes[shapeIndex];
    if (shape) shape.forEach((fret, string) => {
      select(grid.querySelector('[data-string="' + string + '"][data-fret="' + fret + '"]'));
    });
    prev.disabled = shapeIndex <= 0;
    next.disabled = shapeIndex >= shapes.length - 1;
    count.value = shape ? (shapeIndex + 1) + ' / ' + shapes.length : 'None';
    describe();
  }

  function clearShapes() {
    shapes = [];
    shapeIndex = 0;
    count.value = '—';
    prev.disabled = next.disabled = true;
  }

  document.getElementById('guitar-find').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    shapes = theory.voicings(Number(root.value), Number(type.value), 36, openStrings());
    shapeIndex = 0;
    showShape();
  });
  prev.addEventListener('click', () => { if (shapeIndex > 0) { shapeIndex--; showShape(); } });
  next.addEventListener('click', () => { if (shapeIndex < shapes.length - 1) { shapeIndex++; showShape(); } });
  capoControl.addEventListener('change', () => { localStorage.setItem('guitar.capo', capo()); describe(); });
  tuning.addEventListener('change', () => {
    localStorage.setItem('guitar.tuning', tuning.value);
    clearShapes(); updateTuningLabels(); describe();
  });
  direction.addEventListener('change', () => localStorage.setItem('guitar.direction', direction.value));
  volume.addEventListener('input', () => { localStorage.setItem('guitar.volume', volume.value); applySound(); });
  function bindVolumeStep(id, delta) {
    const button = document.getElementById(id);
    let timer = null;
    let pointer = null;
    const adjust = () => {
      volume.value = String(Math.max(0, Math.min(100, Number(volume.value) + delta)));
      volume.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const stop = () => {
      window.clearTimeout(timer);
      timer = pointer = null;
    };
    button.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || pointer !== null) return;
      pointer = event.pointerId;
      button.setPointerCapture(pointer);
      timer = window.setTimeout(function repeat() {
        if (pointer === null) return;
        adjust();
        timer = window.setTimeout(repeat, 100);
      }, 350);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => button.addEventListener(type, stop));
    window.addEventListener('blur', stop);
    button.addEventListener('click', event => { if (!event.ctrlKey && !event.metaKey) adjust(); });
  }
  bindVolumeStep('volume-decrease-button', -1);
  bindVolumeStep('volume-increase-button', 1);

  document.getElementById('guitar-save').addEventListener('click', () => {
    const shape = frets();
    if (shape.every(n => n < 0)) { status.textContent = 'Select a string first.'; return; }
    if (savedChords.length >= 100) { status.textContent = 'Remove a saved chord first.'; return; }
    savedChords.push({ name: title.textContent, tuning: tuning.value, capo: capo(), frets: shape });
    const persisted = storeChords();
    showSaved(savedChords.length - 1);
    if (persisted) status.textContent = 'Chord saved.';
  });
  recall.addEventListener('click', () => {
    const chart = savedChords[Number(saved.value)];
    if (!chart) return;
    tuning.value = chart.tuning;
    capoControl.value = String(chart.capo);
    window.syncControlMenuKnob?.(capoControl);
    localStorage.setItem('guitar.tuning', chart.tuning);
    localStorage.setItem('guitar.capo', chart.capo);
    updateTuningLabels();
    chart.frets.forEach((fret, string) => select(grid.querySelector('[data-string="' + string + '"][data-fret="' + fret + '"]')));
    clearShapes(); describe();
    status.textContent = 'Chord recalled.';
  });
  remove.addEventListener('click', () => {
    const index = Number(saved.value);
    if (!savedChords[index]) return;
    savedChords.splice(index, 1);
    const persisted = storeChords();
    showSaved(index);
    if (persisted) status.textContent = 'Chord removed.';
  });
  document.getElementById('guitar-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(panel.value); status.textContent = 'Chord copied.'; }
    catch (_) { panel.focus(); panel.select(); status.textContent = 'Text selected. Copy it with your keyboard.'; }
  });


  function applySound() {
    if (!output) return;
    volumeGain.gain.setTargetAtTime(Number(volume.value) / 100, audio.currentTime, .01);
    output.gain.setTargetAtTime(localStorage.getItem('global.sound') !== 'false' && sound.classList.contains('button-on') ? 1 : 0, audio.currentTime, .01);
  }

  function useAudio() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    if (!audio) {
      audio = new Context();
      output = audio.createGain();
      volumeGain = audio.createGain();
      output.gain.value = localStorage.getItem('global.sound') !== 'false' && sound.classList.contains('button-on') ? 1 : 0;
      volumeGain.gain.value = Number(volume.value) / 100;
      pre = audio.createAnalyser();
      const post = audio.createAnalyser();
      pre.fftSize = post.fftSize = 2048;
      pre.connect(volumeGain);
      volumeGain.connect(post);
      post.connect(output);
      window.__pekosoftMetersSource = {
        analyser: post, pre: { analyser: pre, channelCount: 1 },
        channelCount: 1, sampleRate: audio.sampleRate,
        isActive: () => voices.size > 0
      };
      applySound();
      output.connect(window.getOutputDestination?.(audio) ?? audio.destination);
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return true;
  }

  function pluck(midi, when, string) {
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
    source.connect(pre);
    voices.add(source);
    source.addEventListener('ended', () => { voices.delete(source); source.disconnect(); }, { once: true });
    const row = Number.isInteger(string) ? selected[string]?.closest('.guitar-string') : null;
    if (row) {
      let active = false;
      const timer = window.setTimeout(() => {
        active = true;
        row.dataset.playing = String(Number(row.dataset.playing || 0) + 1);
      }, Math.max(0, (when - audio.currentTime) * 1000));
      source.addEventListener('ended', () => {
        window.clearTimeout(timer);
        if (active) {
          const count = Number(row.dataset.playing || 0) - 1;
          if (count > 0) row.dataset.playing = String(count);
          else delete row.dataset.playing;
        }
      }, { once: true });
    }
    source.start(when);
    return source;
  }

  function playLiveNote(midi, when, string) {
    pluck(midi, when, string);
    timeline.note(midi, when);
  }

  function select(button) {
    const string = Number(button.dataset.string);
    selected[string]?.classList.remove('button-on');
    selected[string]?.setAttribute('aria-pressed', 'false');
    selected[string] = button;
    button.classList.add('button-on');
    button.setAttribute('aria-pressed', 'true');
  }

  let gesture = null;
  let suppressClick = false;
  function swipeString(string) {
    const fret = Number(selected[string].dataset.fret);
    if (fret >= 0 && useAudio()) playLiveNote(openStrings()[string] + fret + capo(), audio.currentTime, string);
  }
  grid.addEventListener('pointerdown', event => {
    if (!grid.classList.contains('swipe-enabled') || event.button !== 0 || event.ctrlKey || event.metaKey || gesture) return;
    const row = event.target.closest('.guitar-string');
    if (!row) return;
    suppressClick = false;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, last: Number(row.querySelector('[data-string]').dataset.string), active: false };
  });
  document.addEventListener('pointermove', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    if (!gesture.active && Math.abs(event.clientY - gesture.y) < 8) return;
    if (!gesture.active) {
      gesture.active = true;
      suppressClick = true;
      try { grid.setPointerCapture(event.pointerId); } catch (_) {}
      swipeString(gesture.last);
    }
    if (event.cancelable) event.preventDefault();
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest('.guitar-string');
    if (!row || !grid.contains(row)) return;
    const string = Number(row.querySelector('[data-string]').dataset.string);
    if (string === gesture.last) return;
    const step = Math.sign(string - gesture.last);
    for (let i = gesture.last + step; ; i += step) {
      swipeString(i);
      if (i === string) break;
    }
    gesture.last = string;
  }, { capture: true, passive: false });
  function endSwipe(event) {
    if (gesture?.id !== event.pointerId) return;
    gesture = null;
    if (grid.hasPointerCapture?.(event.pointerId)) grid.releasePointerCapture(event.pointerId);
    window.setTimeout(() => { suppressClick = false; }, 300);
  }
  window.addEventListener('pointerup', endSwipe);
  window.addEventListener('pointercancel', endSwipe);
  grid.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) { suppressClick = false; event.preventDefault(); return; }
    const button = event.target.closest('[data-string][data-fret]');
    if (!button || event.ctrlKey || event.metaKey) return;
    select(button);
    clearShapes();
    describe();
    const fret = Number(button.dataset.fret);
    if (fret >= 0 && useAudio()) playLiveNote(openStrings()[Number(button.dataset.string)] + fret + capo(), audio.currentTime, Number(button.dataset.string));
  });

  function playShape(event, spacing) {
    if (event.ctrlKey || event.metaKey || !useAudio()) return;
    const start = audio.currentTime + .006;
    const shape = frets(), strings = openStrings();
    const order = direction.value === 'up' ? [0,1,2,3,4,5] : [5,4,3,2,1,0];
    order.filter(string => shape[string] >= 0).forEach((string, index) => {
      playLiveNote(strings[string] + shape[string] + capo(), start + index * spacing, string);
    });
  }
  document.getElementById('guitar-strum').addEventListener('click', event => playShape(event, Number(speed.value) / 1000));
  document.getElementById('guitar-arpeggio').addEventListener('click', event => playShape(event, .16));

  document.getElementById('reset-button').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    timeline.stop();
    [...voices].forEach(source => source.stop());
    grid.querySelectorAll('[data-fret="0"]').forEach(select);
    capoControl.value = '0';
    root.selectedIndex = type.selectedIndex = 0;
    [root, type, capoControl].forEach(menu => window.syncControlMenuKnob?.(menu));
    tuning.value = 'standard';
    direction.value = 'down';
    speed.value = '24';
    window.syncControlMenuKnob?.(speed);
    setToggle(swipe, 'swipe', 'swipe-enabled', false);
    setToggle(leftHanded, 'leftHanded', 'left-handed', false);
    volume.value = '100';
    window.syncLinkedRangeField?.(volume);
    for (const key of ['capo', 'tuning', 'volume', 'direction', 'strumSpeed', 'swipe', 'leftHanded']) localStorage.removeItem('guitar.' + key);
    updateTuningLabels(); applySound();
    clearShapes();
    describe();
  });

  updateTuningLabels(); showSaved(); describe();
  window.addEventListener('pekosoft:global-sound-change', applySound);
  window.addEventListener('pekosoft:global-defaults-change', applySound);
})();
