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
  const stringRows = [...grid.querySelectorAll('.guitar-string')];
  const fretButtons = stringRows.map(row => new Map([...row.querySelectorAll('[data-fret]')]
    .map(button => [Number(button.dataset.fret), button])));
  const selectedFrets = stringRows.map(() => 0);
  const visualSelection = fretButtons.map(buttons => buttons.get(0));
  const voices = new Set();
  let audio, output, pre, volumeGain, sampledA4;
  const bendKnob = document.getElementById('guitar-bend-knob');
  const bendValue = document.getElementById('guitar-bend-value');
  let bendCents = 0;
  function setBend(cents, updateField = true) {
    bendCents = Number.isFinite(cents) ? Math.round(Math.max(-200, Math.min(200, cents))) : 0;
    if (updateField) bendValue.value = String(bendCents);
    bendKnob.style.setProperty('--knob-angle', (bendCents * .675) + 'deg');
    bendKnob.setAttribute('aria-valuenow', String(bendCents));
    bendKnob.setAttribute('aria-valuetext', bendCents ? bendCents + ' cents' : 'Neutral');
    if (audio) for (const source of voices) {
      source.detune.setTargetAtTime(bendCents, audio.currentTime, .012);
    }
  }
  setBend(0);
  bendValue.addEventListener('input', () => {
    const value = bendValue.valueAsNumber;
    if (Number.isFinite(value) && value >= -200 && value <= 200) setBend(value, false);
  });
  bendValue.addEventListener('change', () => setBend(bendValue.valueAsNumber));
  let bendPointer = null;
  let bendWheelTimer = null;
  const bendKey = key => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key);
  function releaseBend() {
    window.clearTimeout(bendWheelTimer);
    bendWheelTimer = null;
    setBend(0);
  }
  bendValue.addEventListener('blur', releaseBend);
  bendKnob.addEventListener('pointerdown', event => {
    if (event.isPrimary && event.button === 0) {
      window.clearTimeout(bendWheelTimer);
      bendPointer = event.pointerId;
    }
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    bendKnob.addEventListener(type, event => {
      if (event.pointerId !== bendPointer) return;
      bendPointer = null;
      releaseBend();
    });
  }
  bendKnob.addEventListener('keydown', event => {
    if (bendKey(event.key)) window.clearTimeout(bendWheelTimer);
  });
  bendKnob.addEventListener('keyup', event => {
    if (bendKey(event.key)) releaseBend();
  });
  bendKnob.addEventListener('wheel', event => {
    if (!event.deltaY || bendPointer !== null) return;
    window.clearTimeout(bendWheelTimer);
    bendWheelTimer = window.setTimeout(releaseBend, 180);
  }, { passive: true });
  bendKnob.addEventListener('blur', releaseBend);
  window.addEventListener('blur', releaseBend);
  document.addEventListener('DOMContentLoaded', () => {
    window.bindKnobControl?.(bendKnob, {
      get: () => bendCents,
      nudge: direction => setBend(bendCents + direction),
      drag: (start, pixels) => setBend(start + pixels * 4),
      home: () => setBend(-200),
      end: () => setBend(200),
      reset: () => setBend(0)
    });
  }, { once: true });
  const samples = new Map();
  const capoControl = document.getElementById('guitar-capo');
  const root = document.getElementById('guitar-root');
  const type = document.getElementById('guitar-type');
  const shapeMenu = document.getElementById('guitar-shape-count');
  const undo = document.getElementById('guitar-undo');
  const redo = document.getElementById('guitar-redo');
  const openInAudioPlayer = document.getElementById('open-in-audio-player-button');
  const OfflineContext = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  let chordName = '';
  const capo = () => Number(capoControl.value) || 0;
  const tuning = document.getElementById('guitar-tuning');
  const direction = document.getElementById('guitar-direction');
  const speed = document.getElementById('guitar-strum-speed');
  const sustain = document.getElementById('guitar-sustain');
  const stringSound = document.getElementById('guitar-string-sound');
  const fretCount = document.getElementById('guitar-fret-count');
  const guitarSettings = [[sustain, 'sustain', '1.6'], [stringSound, 'stringSound', 'acoustic'], [fretCount, 'fretCount', '12']];
  const rotate = document.getElementById('guitar-rotate');
  const neckStage = grid.closest('.guitar-neck-stage');
  const neckScroll = grid.closest('.guitar-neck-scroll');
  const instrument = grid.closest('#tool-container');
  function updateFretNumberVisibility() {
    if (!grid.classList.contains('show-rulers')) return;
    const portrait = grid.classList.contains('rotated');
    const range = document.createRange();
    const labels = [...grid.querySelectorAll('[data-fret-number]:not([hidden])')].map(label => {
      range.selectNodeContents(label);
      const bounds = range.getBoundingClientRect();
      return { label, start: portrait ? bounds.top : bounds.left, end: portrait ? bounds.bottom : bounds.right };
    });
    // Keep the octave labeled. Use actual text bounds without changing any fret tracks.
    labels.sort((a, b) => (b.label.dataset.fretNumber === '12') - (a.label.dataset.fretNumber === '12'));
    const visible = [];
    for (const entry of labels) {
      const fits = visible.every(other => entry.end + 2 <= other.start || other.end + 2 <= entry.start);
      entry.label.style.visibility = fits ? '' : 'hidden';
      if (fits) visible.push(entry);
    }
  }
  function updateRotation() {
    if (!grid.classList.contains('rotated')) {
      neckStage.classList.remove('rotated');
      neckStage.style.removeProperty('width');
      neckStage.style.removeProperty('height');
      grid.style.removeProperty('--rotate-source-width');
      grid.style.removeProperty('--rotate-cross-size');
      updateFretNumberVisibility();
      return;
    }
    neckStage.classList.add('rotated');
    const padding = getComputedStyle(neckScroll);
    const available = Math.max(0, neckScroll.clientWidth - parseFloat(padding.paddingLeft) - parseFloat(padding.paddingRight));
    const rulerHeight = grid.querySelector('.guitar-fret-numbers').offsetHeight;
    const expanded = instrument.matches('.module-maximized, :fullscreen');
    const viewportHeight = neckScroll.clientHeight || 320;
    const usableHeight = viewportHeight - parseFloat(padding.paddingTop) - parseFloat(padding.paddingBottom);
    const crossSize = expanded ? Math.min(available * .94, usableHeight * .72) : available * .94;
    const rowHeight = Math.max(expanded ? 24 : 34, Math.min(expanded ? 120 : 84, Math.floor((crossSize - rulerHeight) / 6)));
    grid.style.setProperty('--rotated-string-height', rowHeight + 'px');
    // Expanded view uses the available height; normal view keeps its usual fret spacing.
    const labelLength = grid.classList.contains('show-rulers') ? 44 : 0;
    const controlsLength = 64 + labelLength;
    const counts = Array.from({ length: visibleFretCount() }, (_, i) => 2 ** (-i / 12));
    const span = (expanded ? counts : counts.slice(0, 6)).reduce((sum, weight) => sum + weight, 0);
    const firstFret = expanded
      ? Math.max(24, Math.floor((usableHeight - controlsLength - counts.length / 2) / span))
      : Math.max(24, Math.min(52, Math.floor((viewportHeight - controlsLength - 16) / span)));
    const lengths = counts.map(weight => Math.max(16, Math.round(firstFret * weight)));
    const length = controlsLength + lengths.reduce((sum, fretLength) => sum + fretLength, 0);
    grid.style.setProperty('--vertical-fret-tracks', 'var(--ruler-width) 32px 32px ' + lengths.map(size => size + 'px').join(' '));
    grid.style.setProperty('--rotate-source-width', length + 'px');
    const width = grid.offsetWidth, height = grid.offsetHeight;
    grid.style.setProperty('--rotate-cross-size', height + 'px');
    neckStage.style.width = height + 'px';
    neckStage.style.height = width + 'px';
    updateFretNumberVisibility();
  }
  const rulers = document.getElementById('guitar-rulers');
  const bright = document.getElementById('guitar-bright');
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
  const saved = document.getElementById('guitar-saved-chords');
  const savePlaylistButton = document.getElementById('playlist-save-button');
  const frets = () => [...selectedFrets];
  const shapeFret = button => {
    const fret = Number(button.dataset.fret);
    return fret <= 0 ? fret : fret - capo();
  };
  const physicalFret = fret => fret < 0 ? fret : fret + capo();
  const visibleFretCount = () => Math.max(Number(fretCount.value) || 12, capo(), ...selectedFrets.map(physicalFret));
  let renderedFretCount = 0;
  let renderedTuningLabels = '';
  const openStrings = () => tunings[tuning.value] || tunings.standard;
  const validTuning = key => Object.hasOwn(tunings, key);
  const savedTuning = localStorage.getItem('guitar.tuning');
  tuning.value = validTuning(savedTuning) ? savedTuning : 'standard';
  direction.value = localStorage.getItem('guitar.direction') === 'up' ? 'up' : 'down';
  capoControl.value = String(Math.min(12, Math.max(0, Math.round(Number(localStorage.getItem('guitar.capo')) || 0))));
  volume.value = localStorage.getItem('guitar.volume') ?? '100';
  const storedSpeed = localStorage.getItem('guitar.strumSpeed');
  speed.value = [...speed.options].some(option => option.value === storedSpeed) ? storedSpeed : '24';
  let pendingStrum = null;
  let strumTimer = null;
  let loopTimer = null;
  const loop = document.getElementById('guitar-loop');
  const loopEnabled = () => loop.getAttribute('aria-pressed') === 'true';
  speed.addEventListener('change', () => {
    localStorage.setItem('guitar.strumSpeed', speed.value);
    scheduleNextString();
  });
  function getInstrumentToggle(key) {
    const saved = localStorage.getItem('guitar.' + key);
    if (saved !== null) return saved === 'true';
    return localStorage.getItem(key === 'rulers' ? 'global.rulers' : 'global.bright_guides') === 'true';
  }
  function setToggle(button, key, className, enabled, persist = true) {
    button.classList.toggle('button-on', enabled);
    button.setAttribute('aria-pressed', String(enabled));
    grid.classList.toggle(className, enabled);
    if (key === 'rulers' || key === 'bright') {
      const visible = grid.classList.contains('show-rulers');
      const color = grid.classList.contains('bright-rulers') ? 'var(--white)' : 'var(--grey1)';
      grid.querySelectorAll('.guitar-fret-numbers, .guitar-string-name').forEach(label => {
        label.style.setProperty('visibility', visible ? 'visible' : 'hidden', 'important');
        label.style.setProperty('color', color, 'important');
      });
    }
    if (persist) localStorage.setItem('guitar.' + key, String(enabled));
    if (key === 'rotate' || key === 'rulers') updateRotation();
  }
  for (const [button, key, className] of [[swipe, 'swipe', 'swipe-enabled'], [leftHanded, 'leftHanded', 'left-handed'], [rulers, 'rulers', 'show-rulers'], [bright, 'bright', 'bright-rulers'], [rotate, 'rotate', 'rotated']]) {
    const inheritsGlobal = key === 'rulers' || key === 'bright';
    setToggle(button, key, className, inheritsGlobal ? getInstrumentToggle(key)
      : (localStorage.getItem('guitar.' + key) ?? String(key === 'rotate')) === 'true', !inheritsGlobal);
    button.addEventListener('click', event => {
      if (!event.ctrlKey && !event.metaKey) setToggle(button, key, className, !grid.classList.contains(className));
    });
  }
  const syncInstrumentRulers = () => setToggle(rulers, 'rulers', 'show-rulers', getInstrumentToggle('rulers'), false);
  const syncInstrumentBright = () => setToggle(bright, 'bright', 'bright-rulers', getInstrumentToggle('bright'), false);
  window.addEventListener('pekosoft:rulers-global-change', syncInstrumentRulers);
  window.addEventListener('pekosoft:bright-guides-global-change', syncInstrumentBright);
  window.addEventListener('storage', (event) => {
    if (event.key === 'guitar.rulers' || event.key === 'global.rulers' || event.key === null) syncInstrumentRulers();
    if (event.key === 'guitar.bright' || event.key === 'global.bright_guides' || event.key === null) syncInstrumentBright();
  });
  for (const [menu, key, fallback] of guitarSettings) {
    const stored = localStorage.getItem('guitar.' + key);
    menu.value = [...menu.options].some(option => option.value === stored) ? stored : fallback;
    menu.addEventListener('change', () => {
      localStorage.setItem('guitar.' + key, menu.value);
      if (menu === fretCount) {
        updateFretCount();
        if (lookupActive) updateShapes(true);
        else describe();
        resetFretHistory();
        saveActiveChord(lastFretState);
      }
      else samples.clear();
    });
  }
  function updateFretCount() {
    const shapeMax = Number(fretCount.value);
    selectedFrets.forEach((fret, string) => {
      if (fret > shapeMax) selectedFrets[string] = 0;
    });
    const max = visibleFretCount();
    if (renderedFretCount === max) return;
    renderedFretCount = max;
    const base = 'var(--ruler-width) 32px 32px ' + Array.from({length: max}, (_, i) =>
      'minmax(' + Math.max(22, Math.round(47 * 2 ** (-i / 12))) + 'px, ' + (1.58 * 2 ** (-i / 12)).toFixed(3) + 'fr)').join(' ');
    grid.style.setProperty('--horizontal-fret-tracks', base);
    grid.style.setProperty('--horizontal-neck-min', 'calc(var(--ruler-width) + ' + (72 + Array.from({length: max}, (_, i) => Math.max(22, Math.round(47 * 2 ** (-i / 12)))).reduce((a,b) => a+b, 0)) + 'px)');
    grid.querySelectorAll('[data-fret-number], .guitar-fret').forEach(el => {
      el.hidden = Number(el.dataset.fretNumber ?? el.dataset.fret) > max;
      if (el.classList.contains('guitar-fret')) el.classList.toggle('is-last-fret', Number(el.dataset.fret) === max);
    });
    updateRotation();
  }
  const activeChordKey = 'guitar.activeChord';
  let savedChords = [];
  try {
    const records = JSON.parse(localStorage.getItem('guitar.chords') || '[]');
    if (Array.isArray(records)) {
      savedChords = records.filter(chart => chart && typeof chart.name === 'string' && validTuning(chart.tuning) &&
        Number.isInteger(chart.capo) && chart.capo >= 0 && chart.capo <= 12 &&
        Array.isArray(chart.frets) && chart.frets.length === 6 && chart.frets.every(n => Number.isInteger(n) && n >= -1 && n <= 24)).slice(0, 100);
    }
  } catch (_) {}
  let shapes = [], shapeIndex = 0, lookupActive = false;
  for (const [id, name] of theory.names.entries()) root.add(new Option(name, id));
  for (const [id, def] of theory.definitions.entries()) {
    type.add(new Option(def.suffix ? def.label + ' (' + def.suffix + ')' : def.label, id));
  }

  function describe() {
    updateFretCount();
    updateTuningLabels();
    syncFretSelection();
    const capoFret = capo();
    capoGuide.hidden = false;
    capoGuide.toggleAttribute('data-open', capoFret === 0);
    // Column 3 is the open-string position, immediately before fret 1.
    capoGuide.style.setProperty('--capo-column', String(capoFret + 3));
    const shape = frets();
    openInAudioPlayer.disabled = !OfflineContext || !shape.some(fret => fret >= 0);
    openInAudioPlayer.classList.toggle('grey', openInAudioPlayer.disabled);
    const matches = theory.analyze(shape, openStrings());
    const notes = theory.pitches(shape, openStrings()).sort((a, b) => a - b);
    const top = matches[0];
    const names = notes.map(n => theory.names[(n + capo()) % 12]);
    chordName = top
      ? theory.label(top) + (capo() ? ' shape · Sounds ' + theory.label(top, capo()) : '')
      : (notes.length > 1 ? 'No exact chord match' : notes.length ? theory.names[(notes[0] + capo()) % 12] : 'No strings selected');
    const alternatives = matches.slice(1, 4).map(result => theory.label(result, capo()));
    const formatFrets = values => [...values].reverse().map(n => n < 0 ? '×' : n).join(' ');
    panel.value = [chordName, (capoFret ? 'Shape frets' : 'Frets') + ' (low to high): ' + formatFrets(shape),
      capoFret ? 'Fretboard frets (low to high): ' + formatFrets(shape.map(physicalFret)) : '',
      'Tuning: ' + tuning.selectedOptions[0].text, 'Capo: ' + capo(), 'Notes: ' + (names.join(' ') || 'None'),
      alternatives.length ? 'Also: ' + alternatives.join(', ') : ''].filter(Boolean).join('\n');
  }

  function updateTuningLabels() {
    const capoFret = capo();
    const key = tuning.value + ':' + capoFret;
    if (key === renderedTuningLabels) return;
    renderedTuningLabels = key;
    const noteName = midi => theory.names[midi % 12] + (Math.floor(midi / 12) - 1);
    openStrings().forEach((note, string) => {
      const name = noteName(note + capoFret);
      stringRows[string].querySelector('[data-guitar-string-name]').textContent = name;
      for (const [fret, button] of fretButtons[string]) {
        const behindCapo = fret > 0 && fret < capoFret;
        button.disabled = behindCapo;
        const label = fret < 0 ? 'Mute ' + name
          : fret === 0 ? name + ' open'
          : behindCapo ? 'Fret ' + fret + ' behind capo'
          : noteName(note + fret) + ' at fret ' + fret;
        button.title = label;
        button.setAttribute('aria-label', label);
      }
    });
  }

  function syncFretSelection() {
    selectedFrets.forEach((fret, string) => {
      const previous = visualSelection[string];
      const button = fretButtons[string].get(physicalFret(fret));
      if (previous === button) return;
      previous.classList.remove('button-on');
      previous.setAttribute('aria-pressed', 'false');
      button.classList.add('button-on');
      button.setAttribute('aria-pressed', 'true');
      visualSelection[string] = button;
    });
  }

  const chordTuningNames = new Map([...tuning.options].map(option => [option.value, option.text]));
  const chordDateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

  function showSaved() {
    const rows = document.createDocumentFragment();
    if (!savedChords.length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = 10;
      cell.textContent = 'No saved chords.';
      row.append(cell);
      rows.append(row);
    }
    savedChords.forEach((chart, index) => {
      const row = document.createElement('tr');
      const addCell = (value, className = '', title = '') => {
        const cell = document.createElement('td');
        cell.className = className;
        cell.textContent = value;
        if (title) cell.title = title;
        row.append(cell);
      };
      const addAction = (action, label, icon, cellClass, cardSlot) => {
        const cell = document.createElement('td');
        cell.className = cellClass;
        if (cardSlot) cell.dataset.cardSlot = cardSlot;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'square icon-only';
        button.title = label;
        button.setAttribute('aria-label', label + ': ' + chart.name);
        button.dataset.helpEntry = label;
        button.dataset.statusLabel = {
          play: 'Play', download: 'Download WAV', audioPlayer: 'Open in Audio Player', remove: 'Remove'
        }[action];
        if (action === 'download' || action === 'audioPlayer') {
          button.disabled = !OfflineContext || !chart.frets.some(fret => fret >= 0);
          button.classList.toggle('grey', button.disabled);
        }
        button.dataset.chordAction = action;
        button.dataset.chordIndex = String(index);
        button.innerHTML = '<svg class="icons" aria-hidden="true"><use href="/icons.svg#' + icon + '" /></svg>';
        cell.append(button);
        row.append(cell);
      };
      addCell(index + 1, 'recording-col-index', 'Chord number');
      addAction('play', 'Play saved chord', 'play', 'recording-col-play');
      addCell(chart.name, 'recording-col-name', 'Chord');
      addCell([...chart.frets].reverse().map(n => n < 0 ? '×' : n).join(' '), '', 'Frets');
      addCell(chart.capo, 'guitar-col-capo', 'Capo');
      addCell(chordTuningNames.get(chart.tuning) ?? chart.tuning, '', 'Tuning');
      const hasDate = Number.isFinite(chart.addedAt) && chart.addedAt > 0 && chart.addedAt <= 8.64e15;
      addCell(hasDate ? chordDateFormat.format(chart.addedAt) : '—', 'recording-col-added', 'Date added');
      addAction('download', 'Download saved chord', 'download', 'guitar-col-action', 'top-end');
      addAction('audioPlayer', 'Open saved chord in Audio Player', 'player', 'guitar-col-action', 'bottom-start');
      addAction('remove', 'Remove saved chord', 'delete', 'recording-col-remove');
      rows.append(row);
    });
    saved.replaceChildren(rows);
    savePlaylistButton.disabled = !savedChords.length;
    savePlaylistButton.classList.toggle('grey', savePlaylistButton.disabled);
  }

  savePlaylistButton.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || !savedChords.length) return;
    const playlist = { format: 'pekosoft-guitar-playlist', version: 1, chords: savedChords };
    const json = JSON.stringify(playlist, null, 2) + '\n';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pekosoft-guitar-playlist.json';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  });

  function storeChords() {
    try { localStorage.setItem('guitar.chords', JSON.stringify(savedChords)); return true; }
    catch (_) { window.PekoStatus?.show('Browser storage is unavailable.'); return false; }
  }

  function renderShapeMenu() {
    shapeMenu.replaceChildren(...(shapes.length
      ? shapes.map((_, index) => new Option((index + 1) + ' / ' + shapes.length, String(index)))
      : [new Option(lookupActive ? 'None' : '—', '')]));
    shapeMenu.disabled = !shapes.length;
    syncShapeMenu();
  }

  function syncShapeMenu() {
    shapeMenu.value = shapes[shapeIndex] ? String(shapeIndex) : '';
    window.syncControlMenuKnob?.(shapeMenu);
  }

  function applyFrets(values) {
    values.forEach((fret, string) => { selectedFrets[string] = fret; });
  }

  function showShape() {
    const shape = shapes[shapeIndex];
    if (shape) applyFrets(shape);
    describe();
  }

  function clearShapes() {
    if (!lookupActive) return;
    lookupActive = false;
    shapes = [];
    shapeIndex = 0;
    renderShapeMenu();
  }

  function updateShapes(keepCurrent = false) {
    lookupActive = true;
    const current = keepCurrent ? frets() : null;
    shapes = theory.voicings(Number(root.value), Number(type.value), 36, openStrings(), Number(fretCount.value));
    shapeIndex = current ? Math.max(0, shapes.findIndex(shape => shape.every((fret, string) => fret === current[string]))) : 0;
    renderShapeMenu();
    showShape();
  }

  const undoStates = [], redoStates = [];
  let lastFretState;
  const fretState = () => ({
    frets: frets(), root: root.value, type: type.value, shapes, shapeIndex, lookupActive,
    tuning: tuning.value, capo: capo(), fretCount: fretCount.value
  });

  function applyFretContext(state) {
    if (tuning.value !== state.tuning) {
      tuning.value = state.tuning;
      localStorage.setItem('guitar.tuning', tuning.value);
      window.syncControlMenuKnob?.(tuning);
      updateTuningLabels();
    }
    if (capo() !== state.capo) {
      capoControl.value = String(state.capo);
      localStorage.setItem('guitar.capo', capo());
      window.syncControlMenuKnob?.(capoControl);
    }
    if (fretCount.value !== state.fretCount) {
      fretCount.value = state.fretCount;
      localStorage.setItem('guitar.fretCount', fretCount.value);
      window.syncControlMenuKnob?.(fretCount);
      updateFretCount();
    }
  }

  function saveActiveChord({ frets, root, type, lookupActive }) {
    try {
      localStorage.setItem(activeChordKey, JSON.stringify({ frets, root, type, lookupActive }));
    } catch (_) {
      window.PekoStatus?.show('Couldn’t autosave this fingering.');
    }
  }

  function restoreActiveChord() {
    let state;
    try { state = JSON.parse(localStorage.getItem(activeChordKey) || 'null'); } catch (_) { return false; }
    if (!state || typeof state.lookupActive !== 'boolean' ||
        ![...root.options].some(option => option.value === state.root) ||
        ![...type.options].some(option => option.value === state.type) ||
        !Array.isArray(state.frets) || state.frets.length !== 6 ||
        !state.frets.every(fret => Number.isInteger(fret) && fret >= -1 && fret <= Number(fretCount.value))) return false;

    root.value = state.root;
    type.value = state.type;
    [root, type].forEach(menu => window.syncControlMenuKnob?.(menu));
    applyFrets(state.frets);
    lookupActive = state.lookupActive;
    if (lookupActive) {
      shapes = theory.voicings(Number(root.value), Number(type.value), 36, openStrings(), Number(fretCount.value));
      const index = shapes.findIndex(shape => shape.every((fret, string) => fret === state.frets[string]));
      if (index >= 0) shapeIndex = index;
      else if (shapes.length) {
        // The actual frets take precedence if the voicing library has changed.
        lookupActive = false;
        shapes = [];
      }
    }
    renderShapeMenu();
    describe();
    return true;
  }
  function syncHistoryButtons() {
    undo.disabled = !undoStates.length;
    redo.disabled = !redoStates.length;
    undo.classList.toggle('grey', undo.disabled);
    redo.classList.toggle('grey', redo.disabled);
  }

  function resetFretHistory() {
    undoStates.length = redoStates.length = 0;
    lastFretState = fretState();
    syncHistoryButtons();
  }

  function commitFretEdit() {
    const current = fretState();
    if (!lastFretState || (current.root === lastFretState.root && current.type === lastFretState.type &&
        current.tuning === lastFretState.tuning && current.capo === lastFretState.capo &&
        current.fretCount === lastFretState.fretCount &&
        current.lookupActive === lastFretState.lookupActive && current.shapeIndex === lastFretState.shapeIndex &&
        current.frets.every((fret, string) => fret === lastFretState.frets[string]))) return;
    undoStates.push(lastFretState);
    if (undoStates.length > 100) undoStates.shift();
    redoStates.length = 0;
    lastFretState = current;
    saveActiveChord(current);
    syncHistoryButtons();
  }

  function restoreFretEdit(from, to, event) {
    if (event.ctrlKey || event.metaKey || !from.length) return;
    to.push(lastFretState);
    const state = from.pop();
    applyFretContext(state);
    root.value = state.root;
    type.value = state.type;
    [root, type].forEach(menu => window.syncControlMenuKnob?.(menu));
    ({ shapes, shapeIndex, lookupActive } = state);
    applyFrets(state.frets);
    renderShapeMenu();
    describe();
    lastFretState = state;
    saveActiveChord(state);
    syncHistoryButtons();
  }

  undo.addEventListener('click', event => restoreFretEdit(undoStates, redoStates, event));
  redo.addEventListener('click', event => restoreFretEdit(redoStates, undoStates, event));
  [root, type].forEach(menu => menu.addEventListener('change', () => {
    updateShapes();
    commitFretEdit();
  }));
  shapeMenu.addEventListener('change', () => {
    if (shapeMenu.disabled) return;
    shapeIndex = Number(shapeMenu.value);
    showShape();
    commitFretEdit();
  });
  capoControl.addEventListener('change', () => {
    localStorage.setItem('guitar.capo', capo());
    describe();
    commitFretEdit();
  });
  tuning.addEventListener('change', () => {
    localStorage.setItem('guitar.tuning', tuning.value);
    updateTuningLabels();
    if (lookupActive) updateShapes(true);
    else describe();
    resetFretHistory();
    saveActiveChord(lastFretState);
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

  document.getElementById('guitar-save').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    const shape = frets();
    if (shape.every(n => n < 0)) { window.PekoStatus?.show('Select a string first.'); return; }
    if (savedChords.length >= 100) { window.PekoStatus?.show('Remove a saved chord first.'); return; }
    savedChords.push({ name: chordName, tuning: tuning.value, capo: capo(), frets: shape, addedAt: Date.now() });
    if (!storeChords()) { savedChords.pop(); return; }
    showSaved();
    window.PekoStatus?.show('Chord saved.');
  });
  function playSavedChord(chart) {
    const highestFret = Math.max(...chart.frets);
    const visibleFrets = highestFret > Number(fretCount.value)
      ? String([12, 22, 24].find(count => count >= highestFret)) : fretCount.value;
    applyFretContext({ tuning: chart.tuning, capo: chart.capo, fretCount: visibleFrets });
    applyFrets(chart.frets);
    const match = theory.analyze(chart.frets, openStrings())[0];
    const quality = match ? theory.definitions.findIndex(def => def.suffix === match.suffix.replace(/\(no5\)$/, '')) : -1;
    if (match && quality >= 0) {
      root.value = String(match.root);
      type.value = String(quality);
      [root, type].forEach(menu => window.syncControlMenuKnob?.(menu));
      shapes = theory.voicings(match.root, quality, 36, openStrings(), Number(fretCount.value));
      shapeIndex = shapes.findIndex(shape => shape.every((fret, string) => fret === chart.frets[string]));
      lookupActive = shapeIndex >= 0;
      if (!lookupActive) { shapes = []; shapeIndex = 0; }
    } else {
      clearShapes();
    }
    renderShapeMenu();
    describe();
    commitFretEdit();

    const notes = currentStrumNotes();
    if (!notes.length) return;
    if (!useAudio()) { window.PekoStatus?.show('Audio playback is unavailable.'); return; }
    notes.forEach(({ midi }) => getStringSample(midi));
    const start = audio.currentTime + .006;
    const spacing = Number(speed.value) / 1000;
    notes.forEach(({ midi, string }, index) => pluck(midi, start + index * spacing, string));
  }

  saved.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    const action = event.target.closest('button[data-chord-action]');
    if (!action) return;
    const index = Number(action.dataset.chordIndex);
    const chart = savedChords[index];
    if (!chart) return;
    if (action.dataset.chordAction === 'play') {
      playSavedChord(chart);
      return;
    }
    if (action.dataset.chordAction === 'download' || action.dataset.chordAction === 'audioPlayer') {
      exportSavedChord(chart, action);
      return;
    }
    if (action.dataset.chordAction !== 'remove') return;
    savedChords.splice(index, 1);
    if (!storeChords()) { savedChords.splice(index, 0, chart); return; }
    showSaved();
    const next = Math.min(index, savedChords.length - 1);
    const focus = saved.querySelector('[data-chord-action="remove"][data-chord-index="' + next + '"]')
      || document.getElementById('guitar-save');
    focus?.focus({preventScroll: true});
    window.PekoStatus?.show('Chord removed.');
  });
  document.getElementById('guitar-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(panel.value);
      window.PekoStatus?.show('Chord copied.');
    }
    catch (_) { panel.focus(); panel.select(); window.PekoStatus?.show('Text selected. Copy it with your keyboard.'); }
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

  window.bindMonoWavRecorder({
    button: document.getElementById('guitar-record-audio'),
    getSource: () => useAudio() ? { audio, source: volumeGain } : null,
    filename: 'pekosoft_guitar',
    onStatus: message => { window.PekoStatus?.show(message); }
  });

  const { defaultChordFrets, createStringSample, getPerformanceStringDuration } = window.PekoGuitarSound;

  function renderGuitarString(context, midi, a4, duration, soundType) {
    return createStringSample(context, midi, a4, duration, soundType, null, { smoothRelease: true });
  }

  function getStringSample(midi) {
    const a4 = Number(localStorage.getItem('global.a4_hz')) || 440;
    if (a4 !== sampledA4) { samples.clear(); sampledA4 = a4; }
    if (!samples.has(midi)) {
      samples.set(midi, renderGuitarString(audio, midi, a4, Number(sustain.value), stringSound.value));
    }
    return samples.get(midi);
  }

  function pluck(midi, when, string) {
    const buffer = getStringSample(midi);
    if (voices.size >= 24) {
      const oldest = voices.values().next().value;
      voices.delete(oldest);
      oldest.stop();
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.detune.value = bendCents;
    source.connect(pre);
    voices.add(source);
    source.addEventListener('ended', () => { voices.delete(source); source.disconnect(); }, { once: true });
    const row = Number.isInteger(string) ? stringRows[string] : null;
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

  function selectDefaultChord() {
    applyFrets(defaultChordFrets);
  }

  function select(button) {
    selectedFrets[Number(button.dataset.string)] = shapeFret(button);
  }

  let gesture = null;
  let suppressClick = false;
  function swipeString(string) {
    const fret = selectedFrets[string];
    if (fret >= 0 && useAudio()) playLiveNote(openStrings()[string] + fret + capo(), audio.currentTime, string);
  }

  function startSlide(drag) {
    if (!useAudio()) return;
    drag.startMidi = openStrings()[drag.string] + capo() + drag.lastFret;
    drag.slideTime = audio.currentTime;
    drag.source = pluck(drag.startMidi, drag.slideTime, drag.string);
    drag.recordPitch = timeline.note(drag.startMidi, drag.slideTime);
  }

  function slideTo(drag, button) {
    const fret = shapeFret(button);
    if (button.hidden || button.disabled || fret === drag.lastFret) return;
    if (drag.source && voices.has(drag.source)) {
      const midi = drag.startMidi + fret - drag.startFret;
      const now = audio.currentTime;
      // Change the pitch of the same pluck. Bend still uses the separate detune control.
      drag.source.playbackRate.setTargetAtTime(2 ** ((midi - drag.startMidi) / 12), now, .012);
      drag.recordPitch(midi, now - drag.slideTime);
    }
    drag.lastFret = fret;
    select(button);
    clearShapes();
    describe();
  }

  function swipeFretAt(target) {
    const fret = target?.closest('.guitar-fret[data-string][data-fret]');
    return fret && grid.contains(fret) && !fret.hidden && !fret.disabled ? fret : null;
  }

  grid.addEventListener('pointerdown', event => {
    if (!grid.classList.contains('swipe-enabled') || event.button !== 0 || event.ctrlKey || event.metaKey || gesture) return;
    const hit = swipeFretAt(event.target);
    if (!hit) return;
    const row = hit.closest('.guitar-string');
    const string = Number(hit.dataset.string);
    suppressClick = false;
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      rotated: grid.classList.contains('rotated'), row, string, lastString: string,
      lastFret: shapeFret(hit), mode: null
    };
  });

  document.addEventListener('pointermove', event => {
    const drag = gesture;
    if (!drag || drag.id !== event.pointerId) return;
    const currentFret = swipeFretAt(document.elementFromPoint(event.clientX, event.clientY));
    if (!currentFret) return;
    if (!drag.mode) {
      const x = Math.abs(event.clientX - drag.x), y = Math.abs(event.clientY - drag.y);
      if (Math.max(x, y) < 8) return;
      const along = drag.rotated ? y > x : x > y;
      drag.mode = along ? 'slide' : 'strum';
      suppressClick = true;
      try { grid.setPointerCapture(event.pointerId); } catch (_) {}
      if (along) {
        drag.startFret = drag.lastFret;
        startSlide(drag);
      }
      else swipeString(drag.lastString);
    }
    if (event.cancelable) event.preventDefault();

    if (drag.mode === 'slide') {
      // Follow one string even if a finger drifts slightly toward a neighboring string.
      const bounds = drag.row.getBoundingClientRect();
      const x = drag.rotated ? bounds.left + bounds.width / 2 : event.clientX;
      const y = drag.rotated ? event.clientY : bounds.top + bounds.height / 2;
      const hit = swipeFretAt(document.elementFromPoint(x, y));
      if (hit && Number(hit.dataset.string) === drag.string) slideTo(drag, hit);
      return;
    }

    const string = Number(currentFret.dataset.string);
    if (string === drag.lastString) return;
    const step = Math.sign(string - drag.lastString);
    for (let i = drag.lastString + step; ; i += step) {
      swipeString(i);
      if (i === string) break;
    }
    drag.lastString = string;
  }, { capture: true, passive: false });
  function endSwipe(event) {
    if (gesture?.id !== event.pointerId) return;
    if (gesture.mode === 'slide') commitFretEdit();
    gesture = null;
    if (grid.hasPointerCapture?.(event.pointerId)) grid.releasePointerCapture(event.pointerId);
  }
  window.addEventListener('pointerup', endSwipe);
  window.addEventListener('pointercancel', endSwipe);
  grid.addEventListener('lostpointercapture', event => { if (event.target === grid) endSwipe(event); });
  grid.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) { suppressClick = false; event.preventDefault(); return; }
    const button = event.target.closest('[data-string][data-fret]');
    if (!button || button.disabled || button.hidden || event.ctrlKey || event.metaKey) return;
    select(button);
    clearShapes();
    describe();
    commitFretEdit();
    const fret = shapeFret(button);
    if (fret >= 0 && useAudio()) playLiveNote(openStrings()[Number(button.dataset.string)] + fret + capo(), audio.currentTime, Number(button.dataset.string));
  });

  function stopPendingStrum() {
    window.clearTimeout(strumTimer);
    strumTimer = null;
    pendingStrum = null;
  }

  function scheduleNextString() {
    window.clearTimeout(strumTimer);
    strumTimer = null;
    if (!pendingStrum) return;
    const spacing = Number(speed.value) / 1000;
    const remaining = pendingStrum.last + spacing - audio.currentTime;
    if (spacing > 0 && remaining > .001) {
      strumTimer = window.setTimeout(scheduleNextString, remaining * 1000);
      return;
    }
    const start = audio.currentTime + .006;
    do {
      const note = pendingStrum.notes.shift();
      playLiveNote(note.midi, start, note.string);
      pendingStrum.last = start;
    } while (spacing === 0 && pendingStrum.notes.length);
    if (pendingStrum.notes.length) scheduleNextString();
    else {
      stopPendingStrum();
      queueLoop();
    }
  }

  function queueLoop() {
    window.clearTimeout(loopTimer);
    loopTimer = null;
    if (loopEnabled()) {
      loopTimer = window.setTimeout(playShape, 1200);
    }
  }

  function setLoop(enabled) {
    loop.classList.toggle('button-on', enabled);
    loop.setAttribute('aria-pressed', String(enabled));
    if (!enabled) {
      window.clearTimeout(loopTimer);
      loopTimer = null;
    }
  }

  function strumNotes(shape, strings, capoFret) {
    const order = direction.value === 'up' ? [0,1,2,3,4,5] : [5,4,3,2,1,0];
    return order.filter(string => shape[string] >= 0)
      .map(string => ({ string, midi: strings[string] + shape[string] + capoFret }));
  }

  const currentStrumNotes = () => strumNotes(frets(), openStrings(), capo());

  function encodeStrumWav(buffer) {
    const data = buffer.getChannelData(0);
    const wav = new DataView(new ArrayBuffer(44 + data.length * 2));
    for (const [offset, tag] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']]) {
      for (let i = 0; i < tag.length; i++) wav.setUint8(offset + i, tag.charCodeAt(i));
    }
    wav.setUint32(4, wav.byteLength - 8, true);
    wav.setUint32(16, 16, true);
    wav.setUint16(20, 1, true);
    wav.setUint16(22, 1, true);
    wav.setUint32(24, buffer.sampleRate, true);
    wav.setUint32(28, buffer.sampleRate * 2, true);
    wav.setUint16(32, 2, true);
    wav.setUint16(34, 16, true);
    wav.setUint32(40, data.length * 2, true);
    for (let i = 0; i < data.length; i++) {
      const sample = Math.max(-1, Math.min(1, data[i]));
      wav.setInt16(44 + i * 2, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
    }
    return wav.buffer;
  }

  async function renderStrumWav(notes, { a4, duration, soundType, spacing, level }) {
    const sampleRate = 44100;
    const context = new OfflineContext(1, Math.ceil(getPerformanceStringDuration(duration) * sampleRate) +
      Math.round((notes.length - 1) * spacing * sampleRate), sampleRate);
    const gain = context.createGain();
    gain.gain.value = level;
    gain.connect(context.destination);
    for (const [index, { midi }] of notes.entries()) {
      const source = context.createBufferSource();
      source.buffer = renderGuitarString(context, midi, a4, duration, soundType);
      source.connect(gain);
      source.start(Math.round(index * spacing * sampleRate) / sampleRate);
    }
    return encodeStrumWav(await context.startRendering());
  }

  function playShape(event) {
    if (event?.ctrlKey || event?.metaKey || !useAudio()) return;
    window.clearTimeout(loopTimer);
    loopTimer = null;
    stopPendingStrum();
    const notes = currentStrumNotes();
    if (!notes.length) {
      queueLoop();
      return;
    }
    // Load the selected sounds before the first hit so a new sound cannot slow the strum.
    notes.forEach(({ midi }) => getStringSample(midi));
    pendingStrum = { notes, last: -Infinity };
    scheduleNextString();
  }
  document.getElementById('guitar-strum').addEventListener('click', playShape);
  const isRecording = () => ['guitar-record', 'guitar-record-audio'].some(id =>
    document.getElementById(id).getAttribute('aria-pressed') === 'true');
  function chordWav(shape, strings, capoFret) {
    const notes = strumNotes(shape, strings, capoFret);
    if (!notes.length) return null;
    const settings = {
      a4: Number(localStorage.getItem('global.a4_hz')) || 440,
      duration: Number(sustain.value),
      soundType: stringSound.value,
      spacing: Number(speed.value) / 1000,
      level: Number(volume.value) / 100
    };
    const chord = theory.analyze(shape, strings)[0];
    const name = chord ? 'Guitar ' + theory.label(chord, capoFret).replaceAll('/', '-') : 'Guitar strum';
    return async () => new File([await renderStrumWav(notes, settings)], name + '.wav', { type: 'audio/wav' });
  }

  function sendChordToAudioPlayer(makeWav) {
    if (isRecording()) {
      window.PekoStatus?.show('Stop recording before opening Audio Player.');
      return;
    }
    if (makeWav) window.AudioHandoff.open(makeWav, { canLeave: () => !isRecording(), loop: loopEnabled() });
  }

  async function exportSavedChord(chart, button) {
    const makeWav = chordWav(chart.frets, tunings[chart.tuning], chart.capo);
    if (!makeWav || !OfflineContext || button.disabled) return;
    if (button.dataset.chordAction === 'audioPlayer') {
      sendChordToAudioPlayer(makeWav);
      return;
    }
    button.disabled = true;
    try {
      const file = await makeWav();
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (_) {
      window.PekoStatus?.show('Couldn’t download this chord.');
    } finally {
      button.disabled = false;
    }
  }

  openInAudioPlayer.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || openInAudioPlayer.disabled) return;
    sendChordToAudioPlayer(chordWav(frets(), openStrings(), capo()));
  });
  loop.addEventListener('click', event => {
    if (!event.ctrlKey && !event.metaKey) setLoop(!loopEnabled());
  });
  document.getElementById('guitar-timeline-play').addEventListener('click', event => {
    if (!event.ctrlKey && !event.metaKey && loopEnabled()) {
      setLoop(false);
      stopPendingStrum();
    }
  });

  document.getElementById('reset-button').addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey) return;
    timeline.stop();
    setLoop(false);
    releaseBend();
    stopPendingStrum();
    [...voices].forEach(source => source.stop());
    selectDefaultChord();
    capoControl.value = '0';
    root.selectedIndex = type.selectedIndex = 0;
    [root, type, capoControl].forEach(menu => window.syncControlMenuKnob?.(menu));
    tuning.value = 'standard';
    direction.value = 'down';
    for (const [menu, key, fallback] of guitarSettings) {
      menu.value = fallback;
      localStorage.removeItem('guitar.' + key);
      window.syncControlMenuKnob?.(menu);
    }
    samples.clear();
    updateFretCount();
    speed.value = '24';
    window.syncControlMenuKnob?.(speed);
    setToggle(swipe, 'swipe', 'swipe-enabled', false);
    setToggle(leftHanded, 'leftHanded', 'left-handed', false);
    localStorage.removeItem('guitar.rulers');
    localStorage.removeItem('guitar.bright');
    syncInstrumentRulers();
    syncInstrumentBright();
    timeline.resetRulers();
    window.PekoBrightGuides?.resetTimelineBright?.();
    setToggle(rotate, 'rotate', 'rotated', true);
    volume.value = '100';
    window.syncLinkedRangeField?.(volume);
    for (const key of ['capo', 'tuning', 'volume', 'direction', 'strumSpeed', 'swipe', 'leftHanded', 'rulers', 'bright', 'rotate']) localStorage.removeItem('guitar.' + key);
    updateTuningLabels(); applySound();
    updateShapes(true);
    localStorage.removeItem(activeChordKey);
    resetFretHistory();
  });

  updateFretCount();
  updateTuningLabels();
  showSaved();
  if (!restoreActiveChord()) {
    selectDefaultChord();
    updateShapes(true);
  }
  resetFretHistory();
  if (typeof ResizeObserver !== 'undefined') {
    const rotationObserver = new ResizeObserver(updateRotation);
    rotationObserver.observe(grid);
    rotationObserver.observe(neckScroll);
  }
  window.addEventListener('resize', updateRotation);
  document.addEventListener('fullscreenchange', updateRotation);
  window.addEventListener('pekosoft:global-sound-change', applySound);
  window.addEventListener('pekosoft:global-defaults-change', applySound);
})();
