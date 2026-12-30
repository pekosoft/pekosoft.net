// Pekosoft Piano
// pekosoft.net/js/piano.js

const cssVars = getComputedStyle(document.documentElement);
const colorPrimary = cssVars.getPropertyValue('--color1').trim();

function getPianoA4Hz() {
  const saved = parseFloat(localStorage.getItem('global.a4_hz'));
  return Number.isFinite(saved) && saved > 0 ? saved : 440;
}

function pianoNoteFrequency(midi) {
  return getPianoA4Hz() * Math.pow(2, (midi - 69) / 12);
}

function clampVolume(value) {
  return Math.max(0, Math.min(100, Number(value) || 0));
}

const defaultBpm = 120;
const defaultCountIn = 1;
const countInOptions = [0, 1, 2, 4];
const playlistKey = 'piano.playlist';
const draftKey = 'piano.recording';

function normalizeBpm(value) {
  return Number.isFinite(value) ? Math.max(30, Math.min(320, Math.round(value))) : defaultBpm;
}

function getPianoDefaultBpm(fallback = defaultBpm) {
  const saved = parseFloat(localStorage.getItem('global.default_bpm'));
  return normalizeBpm(Number.isFinite(saved) ? saved : fallback);
}

function formatDuration(milliseconds) {
  return [Math.floor(milliseconds / 60000), Math.floor(milliseconds / 1000) % 60, milliseconds % 1000]
    .map((part, index) => String(part).padStart(index === 2 ? 3 : 2, '0')).join(':');
}

class Piano {
  constructor() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.audioContext.createGain();
    this.volumeGain = this.audioContext.createGain();
    this.postAnalyser = this.audioContext.createAnalyser();
    this.postAnalyser.fftSize = 2048;
    // Both analyser taps are before the Sound mute.
    this.analyzer = this.audioContext.createAnalyser();
    this.analyzer.fftSize = 2048;
    this.analyzer.connect(this.volumeGain);
    this.volumeGain.connect(this.postAnalyser);
    this.postAnalyser.connect(this.masterGain);
    this.masterGain.connect(window.getOutputDestination?.(this.audioContext) ?? this.audioContext.destination);
    // As in Drum Machine, the guide follows Volume and Sound but is not recorded or metered.
    this.guideGain = this.audioContext.createGain();
    this.guideGain.connect(this.masterGain);
    this.guideSources = new Set();
    this.guideTimer = null;
    this.countInEndTime = null;

    // Shared source for meters module on Piano page.
    window.__pekosoftMetersSource = {
      analyser: this.postAnalyser,
      pre: { analyser: this.analyzer, channelCount: 1 },
      channelCount: 1,
      sampleRate: this.audioContext.sampleRate
    };
    
    // Load settings from localStorage or use defaults
    const settings = this.loadSettings();
    this.toneType = this.normalizeToneType(settings.toneType);
    this.showNoteLabels = settings.showNoteLabels || false;
    this.showOctaveLabels = settings.showOctaveLabels || false;
    this.lastNotePlayed = settings.lastNotePlayed || null;
    this.hapticEnabled = settings.hapticEnabled || false;
    this.volume = Number.isFinite(settings.volume) ? settings.volume : 100;
    this.isSoundEnabled = settings.isSoundEnabled !== undefined ? settings.isSoundEnabled : true;
    this.bpm = getPianoDefaultBpm(settings.bpm);
    this.pendingGlobalBpm = null;
    this.countIn = countInOptions.includes(settings.countIn) ? settings.countIn : defaultCountIn;
    this.metronomeOn = settings.metronomeOn === true;
    this.updateMasterGain();
    window.addEventListener('pekosoft:global-sound-change', () => this.updateMasterGain());
    this.glideEnabled = settings.glideEnabled !== undefined ? settings.glideEnabled : true;
    this.timelineGuides = settings.timelineGuides !== undefined ? settings.timelineGuides : true;
    this.timelineBright = localStorage.getItem('piano.timeline_bright') === null
      ? (window.PekoBrightGuides?.getGlobal() || false)
      : localStorage.getItem('piano.timeline_bright') === 'true';
    this.rangeMode = settings.rangeMode === 'one' ? 'one' : 'two';
    this.startOctave = Number.isFinite(Number(settings.startOctave)) ? Number(settings.startOctave) : 4;
    this.rollWindowMs = 8000;
    this.rollNotes = [];
    this.activeRollNotes = new Map();
    this.resizeRafId = null;
    this.pointerNotes = new Map();

    // Define key spacing relative to each octave's internal coordinate system
    const keyWidth = 50;
    const blackKeyOffset = 35;

    this.keyWidth = keyWidth;
    this.octaveWidth = keyWidth * 7;
    this.keys = this.createPianoKeys(keyWidth, blackKeyOffset);
    this.minOctave = Math.min(...this.keys.map(key => key.octave));
    this.maxOctave = Math.max(...this.keys.map(key => key.octave));
    this.startOctave = this.getClampedStartOctave(this.startOctave);
    this.keysByNote = new Map(this.keys.map(key => [key.note, key]));

    // Map to store active oscillators and gains
    this.activeOscillators = new Map();
    this.activeGains = new Map();
    
    // Recording functionality
    this.isRecording = false;
    this.isPlaying = false;
    this.recordedNotes = [];
    this.recordStartTime = 0;
    this.playbackInterval = null;

    this.recordingNotesHeld = new Set();
    this.recordings = [];
    this.selectedRecordingIndex = -1;
    this.restorePlaylist(normalizeBpm(settings.bpm));
    // A retained Playlist selection keeps its own tempo, including intentional
    // guide edits in this session; an unselected draft follows the global default.
    const selectedRecording = this.recordings[this.selectedRecordingIndex];
    if (selectedRecording) this.bpm = normalizeBpm(settings.bpm ?? selectedRecording.bpm);

    // Add new property for formatted text
    this.formattedRecording = '';

    // Add looping property
    this.isLooping = false;
    
    this.init();
    this.initTimelineCanvases();
    this.setupResizeHandler();
    this.setupPointerHandler();
    this.observeTimelineContainerState();
    this.initTimelineButtons();
    this.initToggleButton();
    this.initOctaveButton();
    this.initGlideButton();
    this.initToneSelector();
    this.initResetButton();
    this.initRangeButtons();
    this.initRecordButton();
    this.initPlayButton();
    this.updateNoteLabels(); // Set initial note label visibility
    this.initRecordingText(); // Add this line before end of constructor
    this.initLoopButton(); // Add this line before end of constructor
    this.initSaveButton(); // Add this line before end of constructor
    this.initSaveControlsButton(); // Add this line before end of constructor
    this.initOpenButton(); // Add this line before end of constructor
    this.initHapticButton(); // Add this line before end of constructor
    this.initSoundButton(); // Add this line for master sound toggle
    this.initCopyButton(); // Add this line before end of constructor
    this.initVolumeControls();
    this.initRecordingGuide();
    this.initPlaylist();
    this.updateActionButtonStates();
    window.addEventListener('pekosoft:global-defaults-change', (event) => {
      if (['a4_hz', 'all'].includes(event.detail?.changed)) this.updateTuning();
      if (['bpm', 'all'].includes(event.detail?.changed)) {
        this.applyGlobalBpm(Number.isFinite(event.detail.bpm) ? event.detail.bpm : getPianoDefaultBpm());
      }
    });
    window.addEventListener('storage', (event) => {
      if (event.key === 'global.a4_hz' || event.key === null) this.updateTuning();
      if (event.key === 'global.default_bpm' || event.key === null) this.applyGlobalBpm(getPianoDefaultBpm());
    });
  }

  updateTuning() {
    const now = this.audioContext.currentTime;
    this.keys.forEach(key => {
      key.freq = pianoNoteFrequency(key.midi);
      const oscillator = this.activeOscillators.get(key.note);
      if (oscillator) {
        oscillator.frequency.cancelScheduledValues(now);
        oscillator.frequency.setTargetAtTime(key.freq, now, 0.01);
      }
    });
    const lastKey = this.keysByNote.get(this.lastNotePlayed);
    if (lastKey) document.getElementById('hzDisplay').value = lastKey.freq.toFixed(3);
  }

  loadSettings() {
    try {
      const settings = localStorage.getItem('piano.settings');
      const parsedSettings = settings ? JSON.parse(settings) : {};

      if (parsedSettings.hapticEnabled === undefined) {
        parsedSettings.hapticEnabled = localStorage.getItem('global.haptics') === 'true';
      }

      if (parsedSettings.timelineGuides === undefined) {
        parsedSettings.timelineGuides = localStorage.getItem('global.guides') !== 'false';
      }

      return parsedSettings;
    } catch (e) {
      return {};
    }
  }

  saveSettings() {
    const settings = {
      toneType: this.toneType,
      showNoteLabels: this.showNoteLabels,
      showOctaveLabels: this.showOctaveLabels,
      lastNotePlayed: this.lastNotePlayed,
      hapticEnabled: this.hapticEnabled,
      isSoundEnabled: this.isSoundEnabled,
      glideEnabled: this.glideEnabled,
      volume: this.volume,
      timelineGuides: this.timelineGuides,
      rangeMode: this.rangeMode,
      startOctave: this.startOctave,
      bpm: this.bpm,
      countIn: this.countIn,
      metronomeOn: this.metronomeOn
    };
    localStorage.setItem('piano.settings', JSON.stringify(settings));
  }

  setButtonGrey(buttonId, isGrey) {
    const button = document.getElementById(buttonId);
    if (!button) {
      return;
    }

    button.classList.toggle('grey', isGrey);
  }

  updateActionButtonStates() {
    const textarea = document.getElementById('recordingText');
    const hasRecordedNotes = this.recordedNotes.length > 0;
    const hasPanelText = textarea ? textarea.value.trim().length > 0 : false;

    this.setButtonGrey('play-button', this.recordingArmed || !hasRecordedNotes);
    this.setButtonGrey('loop-button', !hasRecordedNotes);
    this.setButtonGrey('save-controls-button', this.recordingArmed || !hasRecordedNotes);
    const handoffButton = document.getElementById('open-in-audio-player-button');
    if (handoffButton) {
      handoffButton.disabled = this.recordingArmed || !hasRecordedNotes || typeof OfflineAudioContext !== 'function';
      this.setButtonGrey(handoffButton.id, handoffButton.disabled);
    }
    this.setButtonGrey('save-button', this.recordingArmed || !hasRecordedNotes);
    this.setButtonGrey('copy-button', !hasPanelText);
  }

  parseRecordingText(content) {
    const trimmedContent = content.trim();
    if (!trimmedContent) {
      return [];
    }

    return trimmedContent.split('\n').map(line => {
      const match = line.trim().match(/^(\d+)ms: (start|stop) (.+)$/);
      if (!match || !this.keysByNote.has(match[3]) || !Number.isSafeInteger(Number(match[1]))) {
        throw new Error('Invalid recording line');
      }

      return {
        timestamp: parseInt(match[1], 10),
        type: match[2],
        note: match[3]
      };
    }).sort((a, b) => a.timestamp - b.timestamp);
  }

  resetSettings() {
    this.stopGuide();
    this.countInEndTime = null;
    this.isRecording = false;
    this.recordingNotesHeld.clear();
    this.stopPlayback();
    this.releasePlaybackNotes();
    this.bpm = getPianoDefaultBpm();
    this.pendingGlobalBpm = null;
    this.countIn = defaultCountIn;
    this.metronomeOn = false;
    this.selectedRecordingIndex = -1;
    localStorage.removeItem('piano.settings');
    localStorage.removeItem('piano.rulers');
    this.timelineRulers.setVisible(window.PekoRulers.getGlobal(), false);
    localStorage.removeItem(draftKey);
    this.recordedNotes = [];
    this.toneType = 'sine';
    this.showNoteLabels = false;
    this.showOctaveLabels = false;
    this.lastNotePlayed = null;
    this.hapticEnabled = false;
    this.glideEnabled = true;
    this.volume = 100;
    this.timelineGuides = window.PekoGuides.getGlobal();
    localStorage.removeItem('piano.timeline_bright');
    this.timelineBright = window.PekoBrightGuides?.getGlobal?.() ?? (localStorage.getItem('global.bright_guides') === 'true');
    this.rangeMode = 'two';
    this.startOctave = 4;
    this.rollNotes = [];
    this.activeRollNotes.clear();
    document.getElementById('haptic-button').classList.remove('button-on');
    document.getElementById('glide-button').classList.add('button-on');
    // Update UI
    document.getElementById('tone-type').value = 'sine';
    window.syncControlMenuKnob?.(document.getElementById('tone-type'));
    document.getElementById('toggle-notes-button').classList.remove('button-on');
    document.getElementById('toggle-octaves-button').classList.remove('button-on');
    document.getElementById('hzDisplay').value = '';
    document.getElementById('noteDisplay').value = '';
    document.getElementById('midiDisplay').value = '';
    document.getElementById('record-button').classList.remove('recording');
    document.getElementById('play-button').classList.remove('button-on');
    document.getElementById('loop-button').classList.remove('button-on');
    document.getElementById('volume-slider').value = '100';
    globalThis.syncLinkedRangeField?.(document.getElementById('volume-slider'));
    this.applyRangeMode(false);
    this.updateTimelineGuidesButton();
    document.getElementById('timeline-bright-button').classList.toggle('button-on', this.timelineBright);
    this.renderRollGuides();
    window.PekoGuides.syncPageRegistry();
    document.getElementById('recordingText').classList.remove('error');
    document.getElementById('copy-button').classList.remove('copied');
    this.isLooping = false;
    this.updateMasterGain();
    this.updateNoteLabels();
    this.updateOctaveLabels();
    this.savePlaylistSelection();
    this.renderPlaylist();
    this.syncRecordingControls();
    this.updateRecordingText();
    this.updateActionButtonStates();
  }

  createOscillator(freq) {
    const tone = this.toneType;

    if (typeof window.createSustainedToneVoice === 'function') {
      const voice = window.createSustainedToneVoice({
        audioContext: this.audioContext,
        tone,
        frequency: freq,
        destinationNode: this.analyzer,
        standardGain: 0.5,
        pianoPeakGain: 0.65,
        pianoBodyGain: 0.25
      });
      if (voice) return voice;
    }

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    if (tone === 'piano') {
      const real = new Float32Array(8);
      const imag = new Float32Array([0, 1.0, 0.46, 0.23, 0.14, 0.08, 0.04, 0.02]);
      const periodicWave = this.audioContext.createPeriodicWave(real, imag, { disableNormalization: false });
      oscillator.setPeriodicWave(periodicWave);
      oscillator.frequency.setValueAtTime(freq * 1.01, this.audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(freq, this.audioContext.currentTime + 0.03);
    } else {
      oscillator.type = tone;
      oscillator.frequency.value = freq;
    }

    gainNode.gain.value = 0;
    
    oscillator.connect(gainNode);
    gainNode.connect(this.analyzer);
    
    oscillator.start();

    if (tone === 'piano') {
      const now = this.audioContext.currentTime;
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.exponentialRampToValueAtTime(0.65, now + 0.01);
      gainNode.gain.exponentialRampToValueAtTime(0.25, now + 0.08);
    } else {
      gainNode.gain.setTargetAtTime(0.5, this.audioContext.currentTime, 0.01);
    }
    
    return { oscillator, gainNode, tone };
  }

  normalizeToneType(tone) {
    const allowed = ['sine', 'square', 'sawtooth', 'triangle', 'piano'];
    return allowed.includes(tone) ? tone : 'sine';
  }

  createPianoKeys(keyWidth, blackKeyOffset) {
    const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    const whiteKeyIndexByNote = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
    const blackKeyOffsetByNote = { 'C#': 0, 'D#': 1, 'F#': 3, 'G#': 4, 'A#': 5 };
    const octaveGroups = new Map();

    for (let midi = 21; midi <= 108; midi++) {
      const noteName = noteNames[midi % 12];
      const octaveNumber = Math.floor(midi / 12) - 1;
      const frequency = pianoNoteFrequency(midi);
      const octaveKey = String(octaveNumber);
      const octaveDisplayNumber = octaveNumber;

      if (!octaveGroups.has(octaveKey)) {
        octaveGroups.set(octaveKey, []);
      }

      const type = noteName.includes('#') ? 'black' : 'white';
      const x = type === 'black'
        ? (blackKeyOffsetByNote[noteName] * keyWidth) + blackKeyOffset
        : whiteKeyIndexByNote[noteName] * keyWidth;

      octaveGroups.get(octaveKey).push({
        note: `${noteName}${octaveNumber}`,
        freq: frequency,
        type,
        x,
        octave: octaveDisplayNumber,
        midi
      });
    }

    return Array.from(octaveGroups.values()).flat();
  }

  applyRangeMode(shouldSave = true) {
    const pianoContainer = document.getElementById('piano');
    if (!pianoContainer) return;

    const isOne = this.rangeMode === 'one';
    const visibleOctaveCount = this.getVisibleOctaveCount();
    this.startOctave = this.getClampedStartOctave(this.startOctave, visibleOctaveCount);
    const visibleEndOctave = this.startOctave + visibleOctaveCount;

    pianoContainer.classList.toggle('piano-range-one', isOne);
    pianoContainer.classList.toggle('piano-range-two', !isOne);

    pianoContainer.querySelectorAll('svg[data-octave]').forEach(svg => {
      const octave = Number(svg.dataset.octave);
      const isVisible = octave >= this.startOctave && octave < visibleEndOctave;
      svg.classList.toggle('piano-octave-hidden', !isVisible);
      if (isVisible) {
        const visibleIndex = octave - this.startOctave;
        const rowIndex = Math.floor(visibleIndex / 2);
        const columnIndex = visibleIndex % 2;
        const rowCount = Math.ceil(visibleOctaveCount / 2);
        svg.style.order = String(((rowCount - 1 - rowIndex) * 2) + columnIndex);
      } else {
        svg.style.removeProperty('order');
      }
    });

    document.getElementById('piano-range-one-button')?.classList.toggle('button-on', isOne);
    document.getElementById('piano-range-two-button')?.classList.toggle('button-on', !isOne);
    document.getElementById('piano-scroll-left-button')?.classList.toggle('grey', this.startOctave <= this.minOctave);
    document.getElementById('piano-scroll-right-button')?.classList.toggle('grey', this.startOctave >= this.getMaxStartOctave(visibleOctaveCount));

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        pianoContainer.scrollLeft = 0;
        this.updateLabelTransforms();
      });
    });

    if (shouldSave) {
      this.saveSettings();
    }
  }

  getVisibleOctaveCount() {
    return this.rangeMode === 'one' ? 2 : 4;
  }

  getMaxStartOctave(visibleOctaveCount = this.getVisibleOctaveCount()) {
    return Math.max(this.minOctave, this.maxOctave - visibleOctaveCount + 1);
  }

  getClampedStartOctave(startOctave, visibleOctaveCount = this.getVisibleOctaveCount()) {
    const numericStart = Number.isFinite(Number(startOctave)) ? Number(startOctave) : 4;
    return Math.max(this.minOctave, Math.min(this.getMaxStartOctave(visibleOctaveCount), Math.round(numericStart)));
  }

  scrollOctaves(direction) {
    const nextStartOctave = this.getClampedStartOctave(this.startOctave + direction);
    if (nextStartOctave === this.startOctave) return;
    this.startOctave = nextStartOctave;
    this.applyRangeMode(true);
  }

  bindHoldButton(button, action) {
    if (!button) return;
    let intervalId = null;
    let activePointerId = null;

    const start = (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      activePointerId = event.pointerId;
      if (typeof button.setPointerCapture === 'function') {
        try {
          button.setPointerCapture(activePointerId);
        } catch (_) {}
      }
      action();
      window.clearInterval(intervalId);
      intervalId = window.setInterval(action, 180);
    };

    const stop = () => {
      window.clearInterval(intervalId);
      intervalId = null;
    };

    const stopPointer = (event) => {
      if (activePointerId === null) return;
      if (event && event.pointerId !== activePointerId) return;
      if (event && typeof button.releasePointerCapture === 'function') {
        try {
          button.releasePointerCapture(activePointerId);
        } catch (_) {}
      }
      activePointerId = null;
      stop();
    };

    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', stopPointer);
    button.addEventListener('pointercancel', stopPointer);
    button.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        action();
      }
    });
  }

  initRangeButtons() {
    const oneButton = document.getElementById('piano-range-one-button');
    const twoButton = document.getElementById('piano-range-two-button');
    const leftButton = document.getElementById('piano-scroll-left-button');
    const rightButton = document.getElementById('piano-scroll-right-button');

    oneButton?.addEventListener('click', () => {
      this.rangeMode = 'one';
      this.applyRangeMode(true);
    });

    twoButton?.addEventListener('click', () => {
      this.rangeMode = 'two';
      this.applyRangeMode(true);
    });

    this.bindHoldButton(leftButton, () => this.scrollOctaves(-1));
    this.bindHoldButton(rightButton, () => this.scrollOctaves(1));
  }

  init() {
    const pianoContainer = document.getElementById('piano');
    pianoContainer.innerHTML = '';
    
    // Create separate SVG for each octave. Partial edge octaves keep the same coordinate space as full octaves.
    const octaveViewBoxWidth = 350; // 7 white keys * 50 each
    const viewBoxHeight = 200;
    const octaves = Array.from(new Set(this.keys.map(key => key.octave))).sort((a, b) => a - b);
    
    octaves.forEach(octave => {
      const octaveKeys = this.keys.filter(key => key.octave === octave);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', `0 0 ${octaveViewBoxWidth} ${viewBoxHeight}`);
      svg.setAttribute('width', String(octaveViewBoxWidth));
      svg.setAttribute('height', String(viewBoxHeight));
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.classList.add(`octave-${octave}`);
      svg.dataset.octave = String(octave);
      
      // Create white keys first.
      octaveKeys.filter(key => key.type === 'white').forEach(key => {
        const keyElement = this.createKey(key);
        svg.appendChild(keyElement);
      });
      
      // Create black keys on top.
      octaveKeys.filter(key => key.type === 'black').forEach(key => {
        const keyElement = this.createKey(key);
        svg.appendChild(keyElement);
      });
      
      // Append the SVG to the piano container.
      pianoContainer.appendChild(svg);
    });

    this.applyRangeMode(false);
    
    // After piano is initialized, restore last note display if available
    if (this.lastNotePlayed) {
      const lastKey = this.keys.find(key => key.note === this.lastNotePlayed);
      if (lastKey) {
        document.getElementById('hzDisplay').value = lastKey.freq.toFixed(3);
        document.getElementById('noteDisplay').value = lastKey.note;
        document.getElementById('midiDisplay').value = lastKey.midi;
      }
    }
  }

  setupResizeHandler() {
    window.addEventListener('resize', () => {
      this.scheduleCanvasResize();
      this.updateLabelTransforms();
    });

    const pianoContainer = document.getElementById('piano');
    if (pianoContainer && typeof ResizeObserver === 'function') {
      const pianoObserver = new ResizeObserver(() => this.updateLabelTransforms());
      pianoObserver.observe(pianoContainer);
    }
  }

  setupPointerHandler() {
    window.addEventListener('pointermove', (event) => this.handlePointerMove(event));
    window.addEventListener('pointerup', (event) => this.handleKeyPointerUp(event));
    window.addEventListener('pointercancel', (event) => this.handleKeyPointerUp(event));
  }

  getKeyAtPoint(clientX, clientY) {
    const pianoContainer = document.getElementById('piano');
    const keyElement = document.elementFromPoint(clientX, clientY)?.closest?.('.key');
    if (!pianoContainer || !keyElement || !pianoContainer.contains(keyElement)) return null;
    return this.keys.find(key => key.note === keyElement.dataset.note) || null;
  }

  handlePointerMove(event) {
    if (!this.glideEnabled || !this.pointerNotes.has(event.pointerId)) return;

    event.preventDefault();
    const key = this.getKeyAtPoint(event.clientX, event.clientY);
    const previousNote = this.pointerNotes.get(event.pointerId);

    if (!key) {
      this.stopPointerNote(event.pointerId);
      return;
    }

    if (previousNote === key.note) return;
    this.stopPointerNote(event.pointerId);
    this.pointerNotes.set(event.pointerId, key.note);
    this.playNote(key);
  }

  updateLabelTransforms() {
    document.querySelectorAll('#piano svg[data-octave]').forEach(svg => {
      const rect = svg.getBoundingClientRect();
      const viewBox = svg.viewBox.baseVal;
      if (!rect.width || !rect.height || !viewBox.width || !viewBox.height) return;

      const scaleX = rect.width / viewBox.width;
      const scaleY = rect.height / viewBox.height;
      const labelScaleX = scaleX ? scaleY / scaleX : 1;

      svg.querySelectorAll('.note-label, .octave-label').forEach(label => {
        const x = Number(label.getAttribute('x')) || 0;
        const y = Number(label.getAttribute('y')) || 0;
        label.setAttribute('transform', `translate(${x} ${y}) scale(${labelScaleX} 1) translate(${-x} ${-y})`);
      });
    });
  }

  scheduleCanvasResize() {
    if (this.resizeRafId !== null) {
      cancelAnimationFrame(this.resizeRafId);
    }

    this.resizeRafId = requestAnimationFrame(() => {
      this.resizeRafId = null;
      this.resizeCanvases();
    });
  }

  observeTimelineContainerState() {
    const timelineContainer = document.getElementById('timeline-container');
    if (!timelineContainer) {
      return;
    }

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
          this.scheduleCanvasResize();
          break;
        }
      }
    });

    observer.observe(timelineContainer, {
      attributes: true,
      attributeFilter: ['class']
    });
  }

  resizeCanvas(canvas, ctx) {
    if (!canvas || !ctx) {
      return;
    }

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  resizeCanvases() {
    const height = this.rollScroll.clientHeight;
    if (!height) return;
    this.rollView.style.height = `${height}px`;
    if (this.centerRollOnResize) {
      const middleC = this.rollKeys.findIndex(key => key.midi === 60);
      this.rollScroll.scrollTop = (middleC + 0.5) * this.rollRowHeight - height / 2;
      this.centerRollOnResize = false;
    }
    this.resizeCanvas(this.pianoRollCanvas, this.pianoRollCtx);
    this.renderRollGuides();
  }

  initTimelineCanvases() {
    this.pianoRollCanvas = document.getElementById('piano-roll');
    this.pianoRollCtx = this.pianoRollCanvas.getContext('2d');
    this.rollScroll = document.getElementById('piano-roll-scroll');
    this.rollView = document.getElementById('piano-roll-view');
    this.rollGuidePlot = document.getElementById('piano-roll-guides');
    this.rollRowHeight = 24;
    this.rollKeys = [...this.keys].reverse();
    document.getElementById('piano-roll-rows').style.height = `${this.rollKeys.length * this.rollRowHeight}px`;
    this.centerRollOnResize = true;
    this.timelineRulers = window.PekoSvgTimeline.createRulerLayout({
      container: document.getElementById('timeline-container'),
      scrollElement: this.rollScroll,
      cornerRuler: document.getElementById('piano-timeline-ruler-corner'),
      verticalRuler: document.getElementById('piano-timeline-vertical-ruler'),
      horizontalRuler: document.getElementById('piano-timeline-horizontal-ruler'),
      button: document.getElementById('rulers-button'),
      storageKey: 'piano.rulers',
      onVisibilityChange: () => this.scheduleCanvasResize()
    });
    this.rollScroll.addEventListener('scroll', () => this.renderRollGuides(), { passive: true });
    new ResizeObserver(() => this.scheduleCanvasResize()).observe(this.rollScroll);
    this.resizeCanvases();
    this.drawPianoRoll();
  }

  updateTimelineGuidesButton() {
    const button = document.getElementById('timeline-guides-button');
    button.classList.toggle('button-on', this.timelineGuides);
    button.setAttribute('aria-pressed', String(this.timelineGuides));
  }

  initTimelineButtons() {
    const guidesButton = document.getElementById('timeline-guides-button');
    const brightButton = document.getElementById('timeline-bright-button');

    this.updateTimelineGuidesButton();
    brightButton.classList.toggle('button-on', this.timelineBright);
    guidesButton.addEventListener('click', () => {
      this.timelineGuides = !this.timelineGuides;
      this.updateTimelineGuidesButton();
      this.renderRollGuides();
      this.saveSettings();
      this.updateActionButtonStates();
    });
    brightButton.addEventListener('click', () => {
      this.timelineBright = !this.timelineBright;
      localStorage.setItem('piano.timeline_bright', String(this.timelineBright));
      brightButton.classList.toggle('button-on', this.timelineBright);
      this.renderRollGuides();
    });
    window.addEventListener('pekosoft:bright-guides-global-change', (event) => {
      this.timelineBright = !!event.detail?.enabled;
      brightButton.classList.toggle('button-on', this.timelineBright);
      this.renderRollGuides();
    });
  }

  renderRollGuides() {
    const width = this.rollScroll.clientWidth;
    const height = this.rollScroll.clientHeight;
    if (!width || !height) return;

    const utils = window.PekoSvgTimeline;
    const color = this.timelineBright ? 'var(--white)' : 'var(--grey1)';
    const bright = this.timelineBright;
    const horizontal = [];
    const seconds = this.rollWindowMs / 1000;
    const step = width >= seconds * 48 ? 1 : 2;
    for (let age = step; age < seconds; age += step) {
      horizontal.push({ position: width * (1 - age / seconds), label: `-${age} s` });
    }
    const vertical = [];
    const labels = [];
    this.rollKeys.forEach((key, index) => {
      const y = index * this.rollRowHeight - this.rollScroll.scrollTop;
      if (y > 0 && y < height) vertical.push({ position: y });
      const center = y + this.rollRowHeight / 2;
      if (center >= 6 && center <= height - 6) labels.push({ position: center, label: key.note });
    });
    this.timelineRulers.render({
      width, height, color, bright, cornerTitle: 'Note',
      drawVertical: (svg, size) => utils.drawVerticalRuler(svg, { ...size, color, ticks: vertical, labels }),
      drawHorizontal: (svg, size) => utils.drawHorizontalRuler(svg, { ...size, color, ticks: horizontal })
    });
    const plot = this.rollGuidePlot;
    plot.replaceChildren();
    if (this.timelineGuides) {
      utils.drawTickExtensions(plot, {
        width, height, color, vertical, horizontal: this.timelineRulers.getVisible() ? horizontal : []
      });
    }
    if (bright) {
      const frame = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      const inset = utils.getGuideStrokeWidth() / 2;
      const edges = `M ${width - inset} ${inset} V ${height - inset} H ${inset}`;
      frame.setAttribute('d', this.timelineRulers.getVisible() ? edges : edges + ` V ${inset} Z`);
      frame.setAttribute('fill', 'none');
      frame.setAttribute('stroke', color);
      frame.setAttribute('stroke-width', inset * 2);
      frame.setAttribute('shape-rendering', 'crispEdges');
      plot.appendChild(frame);
    }
  }

  drawPianoRoll() {
    requestAnimationFrame(() => this.drawPianoRoll());

    const width = this.pianoRollCanvas.width / window.devicePixelRatio;
    const height = this.pianoRollCanvas.height / window.devicePixelRatio;
    const now = performance.now();
    const windowStart = now - this.rollWindowMs;
    const maxMidi = this.rollKeys[0].midi;
    const rowHeight = this.rollRowHeight;

    this.rollNotes = this.rollNotes.filter(note => {
      const noteEnd = note.endTime ?? now;
      return noteEnd >= windowStart;
    });

    this.pianoRollCtx.clearRect(0, 0, width, height);

    this.pianoRollCtx.fillStyle = colorPrimary;
    this.rollNotes.forEach((noteEvent) => {
      const noteStart = Math.max(noteEvent.startTime, windowStart);
      const noteEnd = Math.min(noteEvent.endTime ?? now, now);
      if (noteEnd <= noteStart) {
        return;
      }

      const x = ((noteStart - windowStart) / this.rollWindowMs) * width;
      const noteWidth = ((noteEnd - noteStart) / this.rollWindowMs) * width;
      const rowIndex = maxMidi - noteEvent.midi;
      const y = rowIndex * rowHeight - this.rollScroll.scrollTop;

      this.pianoRollCtx.globalAlpha = noteEvent.endTime ? 0.7 : 0.95;
      this.pianoRollCtx.fillRect(x, y + 1, Math.max(2, noteWidth), Math.max(2, rowHeight - 2));
    });
    this.pianoRollCtx.globalAlpha = 1;
  }

  startRollNote(key) {
    const rollNote = {
      note: key.note,
      midi: key.midi,
      startTime: performance.now(),
      endTime: null
    };
    this.rollNotes.push(rollNote);
    this.activeRollNotes.set(key.note, rollNote);
  }

  stopRollNote(key) {
    const activeNote = this.activeRollNotes.get(key.note);
    if (!activeNote) {
      return;
    }

    activeNote.endTime = performance.now();
    this.activeRollNotes.delete(key.note);
  }

  initToggleButton() {
    const button = document.getElementById('toggle-notes-button');
    if (this.showNoteLabels) {
      button.classList.add('button-on');
    }
    button.addEventListener('click', () => {
      this.showNoteLabels = !this.showNoteLabels;
      if (this.showNoteLabels) {
        button.classList.add('button-on');
      } else {
        button.classList.remove('button-on');
      }
      this.updateNoteLabels();
      this.saveSettings();
    });
  }

  initOctaveButton() {
    const button = document.getElementById('toggle-octaves-button');
    if (this.showOctaveLabels) {
      button.classList.add('button-on');
    }
    button.addEventListener('click', () => {
      this.showOctaveLabels = !this.showOctaveLabels;
      if (this.showOctaveLabels) {
        button.classList.add('button-on');
      } else {
        button.classList.remove('button-on');
      }
      this.updateOctaveLabels();
      this.saveSettings();
    });
  }

  initGlideButton() {
    const button = document.getElementById('glide-button');
    if (!button) return;
    button.classList.toggle('button-on', this.glideEnabled);
    button.addEventListener('click', () => {
      this.glideEnabled = !this.glideEnabled;
      button.classList.toggle('button-on', this.glideEnabled);
      this.stopPointerNotes();
      this.saveSettings();
    });
  }

  initToneSelector() {
    const selector = document.getElementById('tone-type');
    selector.value = this.toneType;
    window.syncControlMenuKnob?.(selector);
    selector.addEventListener('change', (e) => {
      this.toneType = e.target.value;
      this.saveSettings();
    });
  }

  initResetButton() {
    const resetButton = document.getElementById('reset-button');
    resetButton.addEventListener('click', () => {
      this.resetSettings();
    });
  }

  initRecordButton() {
    const button = document.getElementById('record-button');
    button.addEventListener('click', () => {
      this.advanceCountIn(this.audioContext.currentTime);
      if (this.countInEndTime !== null) {
        this.countInEndTime = null;
        this.stopGuide();
        this.applyPendingGlobalBpm();
        this.syncRecordingControls();
      } else if (this.isRecording) {
        this.stopRecording();
      } else {
        this.startRecording();
      }
    });
  }

  initPlayButton() {
    const button = document.getElementById('play-button');
    button.addEventListener('click', () => {
      if (!this.isPlaying) {
        this.startPlayback();
      } else {
        this.stopPlayback();
      }
    });
  }

  initLoopButton() {
    const button = document.getElementById('loop-button');
    button.addEventListener('click', () => {
      this.isLooping = !this.isLooping;
      if (this.isLooping) {
        button.classList.add('button-on');
      } else {
        button.classList.remove('button-on');
      }
    });
  }

  initSaveButton() {
    const button = document.getElementById('save-button');
    button.addEventListener('click', () => {
      this.saveRecordingToFile();
    });
  }

  initOpenButton() {
    const button = document.getElementById('open-button');
    const fileInput = document.getElementById('file-input');
    
    button.addEventListener('click', () => {
      fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        fileInput.value = '';
        const reader = new FileReader();
        
        reader.onload = (event) => {
          try {
            const textarea = document.getElementById('recordingText');
            if (this.recordingArmed) return;
            const notes = this.parseRecordingText(event.target.result);
            this.setWorkingDraft(notes);
            
            // Update display
            this.updateRecordingText();
            textarea.classList.remove('error');

          } catch (e) {
            document.getElementById('recordingText').classList.add('error');
          }
        };
        
        reader.readAsText(file);
      }
    });
  }

  initHapticButton() {
    const button = document.getElementById('haptic-button');
    if (this.hapticEnabled) {
      button.classList.add('button-on');
    }
    button.addEventListener('click', () => {
      this.hapticEnabled = !this.hapticEnabled;
      if (this.hapticEnabled) {
        button.classList.add('button-on');
      } else {
        button.classList.remove('button-on');
      }
      this.saveSettings();
    });
  }

  initSoundButton() {
    const button = document.getElementById('sound-master-button');
    button.classList.toggle('button-on', this.isSoundEnabled);
    button.addEventListener('click', () => {
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {
          // Resume is best-effort; the next gesture can retry.
        });
      }
      this.isSoundEnabled = !this.isSoundEnabled;
      button.classList.toggle('button-on', this.isSoundEnabled);
      this.updateMasterGain();
      this.saveSettings();
    });
  }

  updateMasterGain() {
    if (!this.masterGain) return;
    const globalSoundOn = localStorage.getItem('global.sound') !== 'false';
    this.volumeGain.gain.value = this.volume / 100;
    this.guideGain.gain.value = 0.4 * this.volume / 100;
    this.masterGain.gain.value = this.isSoundEnabled && globalSoundOn ? 1 : 0;
  }

  initCopyButton() {
    const button = document.getElementById('copy-button');
    button.addEventListener('click', () => {
      const textarea = document.getElementById('recordingText');
      navigator.clipboard.writeText(textarea.value).then(() => {
        textarea.classList.remove('error');
        button.classList.add('copied');
        setTimeout(() => {
          button.classList.remove('copied');
        }, 1000);
      }).catch(() => {
        textarea.classList.add('error');
      });
    });
  }

  initVolumeControls() {
    const volumeSlider = document.getElementById('volume-slider');
    const volumeDecreaseButton = document.getElementById('volume-decrease-button');
    const volumeIncreaseButton = document.getElementById('volume-increase-button');

    const updateVolume = (newVolume) => {
      this.volume = clampVolume(newVolume);
      volumeSlider.value = String(this.volume);
      globalThis.syncLinkedRangeField?.(volumeSlider);
      this.updateMasterGain();
      this.saveSettings();
    };

    volumeSlider.value = String(this.volume);
    globalThis.syncLinkedRangeField?.(volumeSlider);
    this.updateMasterGain();

    volumeSlider.addEventListener('input', (event) => {
      updateVolume(event.target.value);
    });

    volumeDecreaseButton.addEventListener('click', () => {
      updateVolume(this.volume - 1);
    });

    volumeIncreaseButton.addEventListener('click', () => {
      updateVolume(this.volume + 1);
    });
  }

  vibrate() {
    if (this.hapticEnabled && navigator.vibrate) {
      navigator.vibrate(50); // 50ms vibration
    }
  }

  get recordingArmed() {
    return this.isRecording || this.countInEndTime !== null;
  }

  setGuideBpm(value) {
    if (this.recordingArmed) return;
    this.bpm = normalizeBpm(value);
    if (this.isPlaying && this.metronomeOn) this.syncGuideToTransport();
    this.saveSettings();
    this.syncRecordingControls();
  }

  applyGlobalBpm(value) {
    if (!Number.isFinite(value)) return;
    // Freeze the active count-in/take at its original BPM; apply a changed
    // default to the working guide only after the recording is saved/cancelled.
    if (this.recordingArmed) this.pendingGlobalBpm = normalizeBpm(value);
    else this.setGuideBpm(value);
  }

  applyPendingGlobalBpm() {
    if (!Number.isFinite(this.pendingGlobalBpm)) return;
    const bpm = this.pendingGlobalBpm;
    this.pendingGlobalBpm = null;
    this.setGuideBpm(bpm);
  }

  initRecordingGuide() {
    this.bpmInput = document.getElementById('bpm-input');
    this.tempoSlider = document.getElementById('tempo-slider');
    this.tempoDecrease = document.getElementById('tempo-decrease-button');
    this.tempoIncrease = document.getElementById('tempo-increase-button');
    this.countInSelect = document.getElementById('count-in-select');
    this.metronomeButton = document.getElementById('metronome-button');
    this.recordingStatus = document.getElementById('piano-recording-status');
    this.bpmInput.addEventListener('change', () => this.setGuideBpm(this.bpmInput.valueAsNumber));
    this.tempoSlider.addEventListener('input', () => this.setGuideBpm(this.tempoSlider.valueAsNumber));
    window.bindPekosoftRangeButtons(this.tempoSlider, this.tempoDecrease, this.tempoIncrease);
    this.countInSelect.addEventListener('change', () => {
      const bars = Number(this.countInSelect.value);
      this.countIn = countInOptions.includes(bars) ? bars : defaultCountIn;
      this.saveSettings();
    });
    this.metronomeButton.addEventListener('click', () => {
      this.metronomeOn = !this.metronomeOn;
      if (this.countInEndTime === null) {
        if (this.metronomeOn && (this.isRecording || this.isPlaying)) {
          this.syncGuideToTransport();
        } else {
          this.stopGuide();
        }
      }
      this.saveSettings();
      this.syncRecordingControls();
    });
    this.syncRecordingControls();
  }

  syncRecordingControls() {
    this.bpmInput.value = this.tempoSlider.value = String(this.bpm);
    this.countInSelect.value = String(this.countIn);
    window.syncControlMenuKnob?.(this.countInSelect);
    this.metronomeButton.classList.toggle('button-on', this.metronomeOn);
    this.metronomeButton.setAttribute('aria-pressed', String(this.metronomeOn));
    const armed = this.recordingArmed;
    const recordButton = document.getElementById('record-button');
    recordButton.classList.toggle('recording', armed);
    recordButton.setAttribute('aria-pressed', String(armed));
    recordButton.title = this.countInEndTime !== null ? 'Cancel count-in' : this.isRecording ? 'Stop recording' : 'Start recording';
    for (const control of [this.bpmInput, this.tempoSlider, this.tempoDecrease, this.tempoIncrease,
      this.countInSelect, document.getElementById('open-button'), document.getElementById('tone-type')]) {
      control.disabled = armed;
    }
    document.getElementById('recordingText').readOnly = armed;
    this.updateRecordingStatus();
    this.updatePlaylistControls();
    this.updateActionButtonStates();
  }

  updateRecordingStatus() {
    if (this.countInEndTime !== null) return;
    const status = this.isRecording ? 'Recording' : this.isPlaying ? 'Playing' : 'Ready';
    if (this.recordingStatus.textContent !== status) this.recordingStatus.textContent = status;
  }

  syncGuideToTransport() {
    const origin = this.isRecording ? this.recordStartTime : this.playGuideOrigin;
    const beatLength = 60 / this.bpm;
    const beat = Math.max(0, Math.ceil((this.audioContext.currentTime - origin) / beatLength));
    this.startGuide(origin + beat * beatLength, beat);
  }

  startGuide(when, beat = 0) {
    this.stopGuide();
    this.nextGuideTime = when;
    this.guideBeat = beat;
    this.scheduleGuide();
  }

  scheduleGuide() {
    const now = this.audioContext.currentTime;
    const beatLength = 60 / this.bpm;
    this.advanceCountIn(now);
    if (this.countInEndTime !== null) {
      const total = this.countIn * 4;
      const remaining = Math.min(total, Math.ceil((this.countInEndTime - now) / beatLength));
      const status = `Count-in: ${Math.min(total, total - remaining + 1)} / ${total} beats`;
      if (this.recordingStatus.textContent !== status) this.recordingStatus.textContent = status;
    }
    // A busy tab should not play a backlog of clicks.
    if (this.nextGuideTime < now - 0.05) {
      const skipped = Math.ceil((now - this.nextGuideTime) / beatLength);
      this.nextGuideTime += skipped * beatLength;
      this.guideBeat += skipped;
    }
    while (this.nextGuideTime < now + 0.06) {
      const counting = this.countInEndTime !== null && this.guideBeat < this.countIn * 4;
      if (!counting && !this.metronomeOn) break;
      const click = window.playTransientSound({
        audioContext: this.audioContext,
        destinationNode: this.guideGain,
        tone: window.getDefaultBeatSound?.() || 'click',
        when: Math.max(now, this.nextGuideTime),
        pitchRatio: this.guideBeat % 4 === 0 ? 1.5 : 1
      });
      if (click) {
        this.guideSources.add(click.stopNode);
        click.stopNode.addEventListener('ended', () => this.guideSources.delete(click.stopNode), { once: true });
      }
      this.nextGuideTime += beatLength;
      this.guideBeat++;
    }
    if (this.countInEndTime !== null || this.metronomeOn) {
      this.guideTimer = setTimeout(() => this.scheduleGuide(), 20);
    } else {
      this.guideTimer = null;
    }
  }

  stopGuide() {
    clearTimeout(this.guideTimer);
    this.guideTimer = null;
    for (const source of this.guideSources) {
      try { source.stop(); } catch { /* The source may have ended. */ }
    }
    this.guideSources.clear();
  }

  advanceCountIn(now) {
    if (this.countInEndTime === null || now < this.countInEndTime) return;
    const startTime = this.countInEndTime;
    this.countInEndTime = null;
    this.beginRecording(startTime);
  }

  startRecording() {
    this.stopPlayback();
    this.audioContext.resume().catch(() => {});
    const now = this.audioContext.currentTime;
    if (this.countIn === 0) {
      this.beginRecording(now);
      if (this.metronomeOn) this.startGuide(now);
      return;
    }
    const firstBeat = now + 0.03;
    this.countInEndTime = firstBeat + this.countIn * 4 * 60 / this.bpm;
    this.syncRecordingControls();
    this.startGuide(firstBeat);
  }

  beginRecording(when) {
    this.isRecording = true;
    this.recordStartTime = when;
    this.recordedNotes = [];
    this.recordingNotesHeld.clear();
    // Notes already held when the count-in ends start at the first beat.
    for (const note of this.activeOscillators.keys()) {
      this.recordingNotesHeld.add(note);
      this.recordedNotes.push({ note, type: 'start', timestamp: 0 });
    }
    document.getElementById('recordingText').classList.remove('error');
    this.updateRecordingText();
    this.syncRecordingControls();
  }

  captureNote(note, type) {
    this.recordedNotes.push({
      note, type, timestamp: Math.max(0, Math.round((this.audioContext.currentTime - this.recordStartTime) * 1000))
    });
    this.updateRecordingText();
  }

  stopRecording() {
    this.stopGuide();
    for (const note of this.recordingNotesHeld) this.captureNote(note, 'stop');
    this.recordingNotesHeld.clear();
    this.isRecording = false;
    if (this.recordedNotes.some(event => event.type === 'start')) {
      let number = 1;
      const names = new Set(this.recordings.map(recording => recording.name));
      while (names.has(`Recording ${number}`)) number++;
      this.recordings.push({
        id: window.RecordingPlaylistStore.newId(),
        name: `Recording ${number}`,
        createdAt: Date.now(),
        bpm: this.bpm,
        tone: this.toneType,
        notes: this.recordedNotes.slice()
      });
      this.selectedRecordingIndex = this.recordings.length - 1;
      const saved = this.savePlaylist();
      this.renderPlaylist();
      if (saved) window.PekoStatus?.show('Recording saved to Playlist.');
    } else {
      this.restoreWorkingNotes();
    }
    this.applyPendingGlobalBpm();
    this.syncRecordingControls();
    this.updateRecordingText();
  }

  startPlayback() {
    if (this.recordingArmed || this.recordedNotes.length === 0 || this.isPlaying) return;
    this.audioContext.resume().catch(() => {});
    this.isPlaying = true;
    this.updatePlaybackState();
    let currentIndex = 0;
    this.playGuideOrigin = this.playStartTime = this.audioContext.currentTime + 0.03;
    if (this.metronomeOn) this.startGuide(this.playStartTime);

    this.playbackInterval = setInterval(() => {
      const currentTime = (this.audioContext.currentTime - this.playStartTime) * 1000;
      while (currentIndex < this.recordedNotes.length &&
             this.recordedNotes[currentIndex].timestamp <= currentTime) {
        const note = this.recordedNotes[currentIndex++];
        const key = this.keysByNote.get(note.note);
        if (note.type === 'start') {
          this.playNote(key, { persistLastNote: false, allowHaptic: false });
        } else {
          this.stopNote(key);
        }
      }
      if (currentIndex < this.recordedNotes.length) return;
      if (!this.isLooping) {
        this.stopPlayback();
        return;
      }
      currentIndex = 0;
      this.playStartTime = this.audioContext.currentTime;
      this.releasePlaybackNotes();
    }, 10);
  }

  releasePlaybackNotes() {
    for (const note of this.activeOscillators.keys()) this.stopNote(this.keysByNote.get(note));
  }

  updatePlaybackState() {
    const button = document.getElementById('play-button');
    button.classList.toggle('button-on', this.isPlaying);
    button.setAttribute('aria-pressed', String(this.isPlaying));
    this.updateRecordingStatus();
    this.updatePlaylistControls();
  }

  stopPlayback() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    clearInterval(this.playbackInterval);
    this.playbackInterval = null;
    this.stopGuide();
    this.releasePlaybackNotes();
    this.updatePlaybackState();
  }

  normalizeRecording(recording, index = 0) {
    if (!recording || !Array.isArray(recording.notes) || !recording.notes.length) return null;
    if (!recording.notes.every(event => event && this.keysByNote.has(event.note) &&
        ['start', 'stop'].includes(event.type) && Number.isSafeInteger(event.timestamp) && event.timestamp >= 0) ||
        !recording.notes.some(event => event.type === 'start')) return null;
    return {
      id: typeof recording.id === 'string' && recording.id ? recording.id : `legacy_${index}`,
      name: typeof recording.name === 'string' && recording.name.trim() ? recording.name.trim().slice(0, 120) : 'Recording',
      createdAt: Number.isFinite(recording.createdAt) && Math.abs(recording.createdAt) <= 8.64e15 ? recording.createdAt : Date.now(),
      bpm: normalizeBpm(recording.bpm),
      tone: this.normalizeToneType(recording.tone),
      notes: recording.notes.map(({ note, type, timestamp }) => ({ note, type, timestamp }))
        .sort((a, b) => a.timestamp - b.timestamp)
    };
  }

  restorePlaylist(legacyBpm = this.bpm) {
    this.playlistStore = new window.RecordingPlaylistStore(playlistKey,
      (recording, index) => this.normalizeRecording(recording, index), error => {
        console.warn('Unable to save Piano Playlist:', error);
        window.alert('Piano Playlist could not be saved in this browser. Use Save in Playlist to export your recordings.');
      });
    try {
      const saved = this.playlistStore.read();
      const selection = this.playlistStore.readSelection();
      this.recordings = saved.recordings;
      this.playlistStore.remember(this.recordings);
      const selectedId = selection ? selection.id : saved.rows[saved.legacy?.selectedIndex]?.id;
      this.selectedRecordingIndex = this.recordings.findIndex(recording => recording.id === selectedId);
      if (!saved.hasPlaylist && !selection) {
        const draft = localStorage.getItem(draftKey);
        const previous = this.normalizeRecording({
          id: 'legacy_draft', name: 'Recording 1', bpm: legacyBpm, tone: this.toneType,
          notes: JSON.parse(draft || 'null')
        });
        if (previous) {
          this.recordings = [previous];
          this.selectedRecordingIndex = 0;
          if (this.savePlaylist() && localStorage.getItem(draftKey) === draft) localStorage.removeItem(draftKey);
        }
      }
    } catch (error) {
      console.warn('Unable to restore Piano Playlist:', error);
    }
    this.restoreWorkingNotes();
  }

  refreshSharedPlaylist(recordings) {
    const selected = this.recordings[this.selectedRecordingIndex];
    this.recordings = recordings;
    this.selectedRecordingIndex = recordings.findIndex(recording => recording.id === selected?.id);
    if (selected) {
      const current = recordings[this.selectedRecordingIndex];
      if (JSON.stringify(current) !== JSON.stringify(selected)) {
        this.restoreWorkingNotes();
        this.updateRecordingText();
      }
    }
    this.renderPlaylist();
  }

  restoreWorkingNotes() {
    const recording = this.recordings[this.selectedRecordingIndex];
    if (recording) {
      this.recordedNotes = recording.notes.slice();
      return;
    }
    try {
      const notes = JSON.parse(localStorage.getItem(draftKey) || '[]');
      this.recordedNotes = this.normalizeRecording({ notes })?.notes || [];
    } catch {
      this.recordedNotes = [];
    }
  }

  savePlaylistSelection() {
    this.playlistStore.saveSelection({ id: this.recordings[this.selectedRecordingIndex]?.id || null });
  }

  savePlaylist() {
    this.savePlaylistSelection();
    return this.playlistStore.save(this.recordings);
  }

  getPlaylistButton(action) {
    return document.getElementById(`playlist-${action}-button`);
  }

  initPlaylist() {
    this.playlistBody = document.getElementById('recording-playlist-items');
    const input = document.getElementById('playlist-file-input');
    this.getPlaylistButton('previous').addEventListener('click', () => this.playAdjacentRecording(-1));
    this.getPlaylistButton('next').addEventListener('click', () => this.playAdjacentRecording(1));
    this.getPlaylistButton('clear').addEventListener('click', () => {
      if (this.recordingArmed || !this.recordings.length || !window.confirm('Clear all Piano recordings?')) return;
      this.clearPlaylistSelection();
      this.recordings = [];
      this.savePlaylist();
      this.renderPlaylist();
    });
    this.getPlaylistButton('load').addEventListener('click', () => input.click());
    input.addEventListener('change', () => this.importPlaylist(input));
    this.getPlaylistButton('save').addEventListener('click', () => this.exportPlaylist());
    this.playlistStore.watch(() => this.recordingArmed || this.isPlaying,
      recordings => this.refreshSharedPlaylist(recordings));
    this.renderPlaylist();
  }

  setWorkingDraft(notes) {
    this.stopPlayback();
    this.recordedNotes = notes;
    localStorage.setItem(draftKey, JSON.stringify(notes));
    this.selectedRecordingIndex = -1;
    this.savePlaylistSelection();
    this.updatePlaylistControls();
  }

  selectRecording(index) {
    if (this.recordingArmed || !this.recordings[index]) return false;
    if (this.selectedRecordingIndex !== index) {
      this.stopPlayback();
      this.selectedRecordingIndex = index;
      const recording = this.recordings[index];
      this.recordedNotes = recording.notes.slice();
      this.bpm = recording.bpm;
      this.toneType = recording.tone;
      document.getElementById('tone-type').value = this.toneType;
      window.syncControlMenuKnob?.(document.getElementById('tone-type'));
      document.getElementById('recordingText').classList.remove('error');
      this.saveSettings();
      this.savePlaylistSelection();
      this.updateRecordingText();
      this.syncRecordingControls();
    }
    return true;
  }

  playAdjacentRecording(direction) {
    const count = this.recordings.length;
    if (this.recordingArmed || !count) return;
    const index = this.selectedRecordingIndex < 0 ? (direction > 0 ? 0 : count - 1)
      : (this.selectedRecordingIndex + direction + count) % count;
    if (this.selectRecording(index)) this.startPlayback();
  }

  clearPlaylistSelection() {
    if (this.selectedRecordingIndex < 0) return;
    this.stopPlayback();
    this.selectedRecordingIndex = -1;
    this.restoreWorkingNotes();
    this.updateRecordingText();
  }

  removeRecording(index) {
    if (this.recordingArmed || !this.recordings[index]) return;
    if (this.selectedRecordingIndex === index) this.clearPlaylistSelection();
    else if (this.selectedRecordingIndex > index) this.selectedRecordingIndex--;
    this.recordings.splice(index, 1);
    this.savePlaylist();
    this.renderPlaylist();
  }

  updatePlaylistControls() {
    if (!this.playlistBody) return;
    const armed = this.recordingArmed;
    const count = this.recordings.length;
    this.getPlaylistButton('previous').disabled = armed || count < 2;
    this.getPlaylistButton('next').disabled = armed || count < 2;
    this.getPlaylistButton('clear').disabled = armed || count === 0;
    this.getPlaylistButton('load').disabled = armed;
    this.getPlaylistButton('save').disabled = count === 0;
    for (const [index, row] of Array.from(this.playlistBody.rows).entries()) {
      const selected = index === this.selectedRecordingIndex;
      const playing = selected && this.isPlaying;
      row.classList.toggle('table-row-selected', selected);
      const play = row.querySelector('.recording-col-play button');
      play.disabled = armed;
      play.classList.toggle('button-on', playing);
      play.setAttribute('aria-pressed', String(playing));
      play.setAttribute('aria-label', `${playing ? 'Stop' : 'Play'} ${this.recordings[index].name}`);
      row.querySelector('.recording-col-remove button').disabled = armed;
    }
  }

  exportPlaylist() {
    if (!this.recordings.length) return;
    const json = JSON.stringify({ release: 'piano', version: 1, recordings: this.recordings }, null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pekosoft_piano_recordings.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async importPlaylist(input) {
    const file = input.files[0];
    if (!file || this.recordingArmed) return;
    try {
      const data = JSON.parse(await file.text());
      if (data?.release !== 'piano' || data.version !== 1 || !Array.isArray(data.recordings) ||
          !data.recordings.length) throw new Error('Invalid Piano Playlist');
      const imported = data.recordings.map(recording => this.normalizeRecording(recording));
      for (const recording of imported) {
        if (recording) recording.id = window.RecordingPlaylistStore.newId();
      }
      if (imported.some(recording => !recording)) throw new Error('Invalid recording');
      if (this.recordingArmed) return;
      const first = this.recordings.length;
      this.recordings.push(...imported);
      this.renderPlaylist();
      this.selectRecording(first);
      this.playlistStore.save(this.recordings);
    } catch {
      window.alert('Could not open Piano recordings. Choose a Playlist file saved from Piano.');
    } finally {
      input.value = '';
    }
  }

  renderPlaylist() {
    const rows = document.createDocumentFragment();
    let totalNotes = 0;
    let totalDuration = 0;
    this.recordings.forEach((recording, index) => {
      const row = document.createElement('tr');
      const cell = (column, value = '') => {
        const element = row.insertCell();
        element.className = `recording-col-${column}`;
        element.textContent = value;
        return element;
      };
      const action = (column, icon, title, label, handler) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'square icon-only';
        button.title = title;
        button.setAttribute('aria-label', label);
        button.dataset.helpEntry = title;
        button.innerHTML = `<svg class="icons" aria-hidden="true"><use href="/icons.svg#${icon}" /></svg>`;
        button.addEventListener('click', handler);
        cell(column).appendChild(button);
      };
      const duration = recording.notes.at(-1).timestamp;
      const notes = recording.notes.filter(event => event.type === 'start').length;
      totalNotes += notes;
      totalDuration += duration;

      cell('index', index + 1);
      action('play', 'play', 'Toggle recording playback', `Play ${recording.name}`, () => {
        if (this.isPlaying && this.selectedRecordingIndex === index) this.stopPlayback();
        else if (this.selectRecording(index)) this.startPlayback();
      });
      const name = cell('name', recording.name);
      name.title = recording.name;
      const preview = document.createElement('canvas');
      preview.className = 'recording-preview-canvas';
      preview.width = 160;
      preview.height = 24;
      preview.setAttribute('aria-label', `${recording.name} preview`);
      this.drawRecordingPreview(preview, recording.notes, duration);
      cell('preview').appendChild(preview);
      cell('duration', formatDuration(duration));
      cell('hits', notes);
      cell('bpm', recording.bpm);
      const added = new Date(recording.createdAt);
      const pad = part => String(part).padStart(2, '0');
      cell('added', `${pad(added.getDate())}-${pad(added.getMonth() + 1)}-${added.getFullYear()} ${pad(added.getHours())}:${pad(added.getMinutes())}:${pad(added.getSeconds())}`);
      action('remove', 'delete', 'Remove recording', `Remove ${recording.name}`, () => this.removeRecording(index));
      row.addEventListener('click', event => {
        if (!event.target.closest('button')) this.selectRecording(index);
      });
      row.addEventListener('dblclick', event => {
        if (!event.target.closest('button') && this.selectRecording(index)) this.startPlayback();
      });
      rows.appendChild(row);
    });
    this.playlistBody.replaceChildren(rows);
    document.getElementById('recording-playlist-count').textContent = String(this.recordings.length);
    document.getElementById('recording-playlist-duration').textContent = formatDuration(totalDuration);
    document.getElementById('recording-playlist-hits').textContent = String(totalNotes);
    this.updatePlaylistControls();
  }

  drawRecordingPreview(canvas, notes, duration) {
    const context = canvas.getContext('2d');
    const pitches = notes.map(event => this.keysByNote.get(event.note).midi);
    const lo = pitches.reduce((min, pitch) => Math.min(min, pitch), Infinity);
    const hi = pitches.reduce((max, pitch) => Math.max(max, pitch), -Infinity);
    const starts = new Map();
    context.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color1').trim();
    const draw = (note, start, end) => {
      const midi = this.keysByNote.get(note).midi;
      const y = hi === lo ? 11 : Math.round((hi - midi) / (hi - lo) * 22);
      const x = Math.min(canvas.width - 1, start / (duration || 1) * canvas.width);
      context.fillRect(x, y, Math.max(1, (end - start) / (duration || 1) * canvas.width), 2);
    };
    for (const event of notes) {
      const start = starts.get(event.note);
      if (start !== undefined) draw(event.note, start, event.timestamp);
      if (event.type === 'start') starts.set(event.note, event.timestamp);
      else starts.delete(event.note);
    }
    for (const [note, start] of starts) draw(note, start, duration);
  }

  updateNoteLabels() {
    document.querySelectorAll('.note-label').forEach(label => {
      label.classList.toggle('visible', this.showNoteLabels);
    });
  }

  updateOctaveLabels() {
    document.querySelectorAll('.octave-label').forEach(label => {
      label.classList.toggle('visible', this.showOctaveLabels);
    });
  }

  createKey(key) {
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    
    const keyElement = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const isWhite = key.type === 'white';
    
    keyElement.setAttribute('x', key.x);
    keyElement.setAttribute('y', '0');
    keyElement.setAttribute('width', isWhite ? '50' : '30');
    keyElement.setAttribute('height', isWhite ? '200' : '120');
    keyElement.setAttribute('class', `key ${key.type}-key`);
    keyElement.setAttribute('data-note', key.note);

    const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    text.setAttribute('x', isWhite ? (Number(key.x) + 25) : (Number(key.x) + 15));
    text.setAttribute('y', isWhite ? '170' : '92');
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('class', 'note-label');
    if (this.showNoteLabels) text.classList.add('visible');

    const noteName = key.note.replace(/[0-9]/g, '');
    text.textContent = noteName;

    const octaveText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    octaveText.setAttribute('x', isWhite ? (Number(key.x) + 25) : (Number(key.x) + 15));
    octaveText.setAttribute('y', isWhite ? '186' : '106');
    octaveText.setAttribute('text-anchor', 'middle');
    octaveText.setAttribute('class', 'octave-label');
    if (this.showOctaveLabels) octaveText.classList.add('visible');
    octaveText.textContent = key.octave;
    
    group.appendChild(keyElement);
    group.appendChild(text);
    group.appendChild(octaveText);
    
    group.addEventListener('pointerdown', (event) => this.handleKeyPointerDown(event, key));
    group.addEventListener('pointerenter', (event) => this.handleKeyPointerEnter(event, key));
    group.addEventListener('pointerup', (event) => this.handleKeyPointerUp(event));
    group.addEventListener('pointercancel', (event) => this.handleKeyPointerUp(event));
    group.addEventListener('lostpointercapture', (event) => this.handleKeyPointerUp(event));
    
    return group;
  }

  handleKeyPointerDown(event, key) {
    event.preventDefault();
    const group = event.currentTarget;
    try {
      group.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic events.
    }
    this.pointerNotes.set(event.pointerId, key.note);
    this.playNote(key);
  }

  handleKeyPointerEnter(event, key) {
    if (!this.glideEnabled || !event.buttons || !this.pointerNotes.has(event.pointerId)) return;
    const previousNote = this.pointerNotes.get(event.pointerId);
    if (previousNote === key.note) return;
    this.stopPointerNote(event.pointerId);
    this.pointerNotes.set(event.pointerId, key.note);
    this.playNote(key);
  }

  handleKeyPointerUp(event) {
    this.stopPointerNote(event.pointerId);
  }

  stopPointerNote(pointerId) {
    const note = this.pointerNotes.get(pointerId);
    if (!note) return;
    const key = this.keys.find(currentKey => currentKey.note === note);
    if (key) {
      this.stopNote(key);
    }
    this.pointerNotes.delete(pointerId);
  }

  stopPointerNotes() {
    Array.from(this.pointerNotes.keys()).forEach(pointerId => this.stopPointerNote(pointerId));
  }

  playNote(key, options = {}) {
    const { persistLastNote = true, allowHaptic = true } = options;
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {
        // Resume is best-effort; the next gesture can retry.
      });
    }
    if (allowHaptic) {
      this.advanceCountIn(this.audioContext.currentTime);
      this.vibrate();
    }
    if (!this.activeOscillators.has(key.note)) {
      const keyElement = document.querySelector(`[data-note="${key.note}"]`);
      keyElement?.classList.add('active');
      
      const { oscillator, gainNode, tone } = this.createOscillator(key.freq);
      this.activeOscillators.set(key.note, oscillator);
      this.activeGains.set(key.note, { gainNode, tone });
      
      // Update displays
      document.getElementById('hzDisplay').value = key.freq.toFixed(3);
      document.getElementById('noteDisplay').value = key.note;
      document.getElementById('midiDisplay').value = key.midi;

      this.lastNotePlayed = key.note;
      if (persistLastNote) {
        this.saveSettings();
      }
      this.startRollNote(key);
      if (this.isRecording) {
        this.recordingNotesHeld.add(key.note);
        this.captureNote(key.note, 'start');
      }
    }
  }

  stopNote(key) {
    this.advanceCountIn(this.audioContext.currentTime);
    if (this.activeOscillators.has(key.note)) {
      const keyElement = document.querySelector(`[data-note="${key.note}"]`);
      keyElement?.classList.remove('active');
      
      const activeVoice = this.activeGains.get(key.note);
      const gainNode = activeVoice.gainNode;
      const isPiano = activeVoice.tone === 'piano';
      const now = this.audioContext.currentTime;
      const oscillator = this.activeOscillators.get(key.note);

      if (typeof window.releaseSustainedToneVoice === 'function') {
        window.releaseSustainedToneVoice({
          audioContext: this.audioContext,
          voice: { oscillator, gainNode, tone: activeVoice.tone },
          releaseSec: isPiano ? 0.12 : 0.1,
          onEnded: () => {
            try {
              gainNode.disconnect();
            } catch {
              // ignore disconnect races
            }
          }
        });
      } else {
        if (isPiano) {
          // Longer exponential tail avoids release click artifacts on piano-like timbre.
          gainNode.gain.cancelScheduledValues(now);
          gainNode.gain.setValueAtTime(Math.max(gainNode.gain.value, 0.0001), now);
          gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        } else {
          gainNode.gain.setTargetAtTime(0, now, 0.01);
        }

        setTimeout(() => {
          oscillator.stop();
          gainNode.disconnect();
        }, isPiano ? 160 : 100);
      }
      
      this.activeOscillators.delete(key.note);
      this.activeGains.delete(key.note);
      this.stopRollNote(key);

      if (this.isRecording && this.recordingNotesHeld.delete(key.note)) {
        this.captureNote(key.note, 'stop');
      }
    }
  }

  initRecordingText() {
    const textarea = document.getElementById('recordingText');
    textarea.addEventListener('input', () => {
      try {
        if (this.recordingArmed) return;
        const notes = this.parseRecordingText(textarea.value);
        this.setWorkingDraft(notes);
        this.formattedRecording = textarea.value;
        
        // Remove error styling if present
        textarea.classList.remove('error');
      } catch (e) {
        // Visual feedback for invalid format
        textarea.classList.add('error');
      }
      this.updateActionButtonStates();
    });
    
    // Initial load of recording
    this.updateRecordingText();
  }

  updateRecordingText() {
    const textarea = document.getElementById('recordingText');
    this.formattedRecording = this.recordedNotes
      .map(note => `${note.timestamp}ms: ${note.type} ${note.note}`)
      .join('\n');
    textarea.value = this.formattedRecording;
    this.updateActionButtonStates();
  }

  saveRecordingToFile() {
    if (this.recordingArmed || this.recordedNotes.length === 0) return;

    // Create text content
    const content = this.formattedRecording;
    
    // Create blob
    const blob = new Blob([content], { type: 'text/plain' });
    
    // Create download link
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    
    // Generate filename with timestamp in the requested format
    const date = new Date();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    const timestamp = `${day}-${month}-${year}_${hours}-${minutes}-${seconds}`;
    a.download = `pekosoft_piano_recording_${timestamp}.txt`;
    
    // Trigger download
    document.body.appendChild(a);
    a.click();
    
    // Cleanup
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }

  initSaveControlsButton() {
    const button = document.getElementById('save-controls-button');
    button.addEventListener('click', () => {
      this.synthesizeRecordingAsWav();
    });
    document.getElementById('open-in-audio-player-button')?.addEventListener('click', () => {
      if (this.recordingArmed || !this.recordedNotes.length) return;
      const notes = this.recordedNotes.slice();
      const tone = this.toneType;
      const name = this.recordings[this.selectedRecordingIndex]?.name || 'Piano recording';
      window.AudioHandoff.open(async () => new File([await this.renderRecordingWav(notes, tone)],
        name + '.wav', { type: 'audio/wav' }), { canLeave: () => !this.recordingArmed });
    });
  }

  async renderRecordingWav(notes, tone) {
    const maxTimestamp = Math.max(...notes.map(n => n.timestamp));
    const sampleRate = 44100;
    const durationSeconds = (maxTimestamp + 1000) / 1000;
    const offlineContext = new OfflineAudioContext(1, sampleRate * durationSeconds, sampleRate);

    // Track active notes to synthesize
    const activeNotes = new Map();

    notes.forEach((event) => {
      const time = event.timestamp / 1000;
      const key = this.keys.find(k => k.note === event.note);
      if (!key) return;

      if (event.type === 'start') {
        const oscillator = offlineContext.createOscillator();
        const gainNode = offlineContext.createGain();
        
        if (tone === 'piano') {
          const real = new Float32Array(8);
          const imag = new Float32Array([0, 1.0, 0.46, 0.23, 0.14, 0.08, 0.04, 0.02]);
          const periodicWave = offlineContext.createPeriodicWave(real, imag, { disableNormalization: false });
          oscillator.setPeriodicWave(periodicWave);
          oscillator.frequency.setValueAtTime(key.freq * 1.01, time);
          oscillator.frequency.exponentialRampToValueAtTime(key.freq, time + 0.03);
        } else {
          oscillator.type = tone;
          oscillator.frequency.value = key.freq;
        }
        gainNode.gain.value = 0;
        
        oscillator.connect(gainNode);
        gainNode.connect(offlineContext.destination);
        
        oscillator.start(time);

        if (tone === 'piano') {
          gainNode.gain.setValueAtTime(0.0001, time);
          gainNode.gain.exponentialRampToValueAtTime(0.65, time + 0.01);
          gainNode.gain.exponentialRampToValueAtTime(0.25, time + 0.08);
        } else {
          gainNode.gain.setTargetAtTime(0.5, time, 0.01);
        }
        
        activeNotes.set(event.note, { oscillator, gainNode, startTime: time });
      } else if (event.type === 'stop') {
        const noteData = activeNotes.get(event.note);
        if (noteData) {
          const { gainNode, oscillator } = noteData;
          if (tone === 'piano') {
            gainNode.gain.cancelScheduledValues(time);
            gainNode.gain.setValueAtTime(Math.max(gainNode.gain.value, 0.0001), time);
            gainNode.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);
            oscillator.stop(time + 0.16);
          } else {
            gainNode.gain.setTargetAtTime(0, time, 0.01);
            oscillator.stop(time + 0.1);
          }
          activeNotes.delete(event.note);
        }
      }
    });

    // Stop any lingering notes
    activeNotes.forEach(({ oscillator, gainNode }) => {
      if (tone === 'piano') {
        gainNode.gain.cancelScheduledValues(durationSeconds);
        gainNode.gain.setValueAtTime(Math.max(gainNode.gain.value, 0.0001), durationSeconds);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, durationSeconds + 0.12);
        oscillator.stop(durationSeconds + 0.16);
      } else {
        gainNode.gain.setTargetAtTime(0, durationSeconds, 0.01);
        oscillator.stop(durationSeconds + 0.1);
      }
    });

    return Piano.encodeWav(await offlineContext.startRendering());
  }

  async synthesizeRecordingAsWav() {
    if (this.recordingArmed || this.recordedNotes.length === 0) return;

    try {
      const wavBlob = await this.renderRecordingWav(this.recordedNotes, this.toneType);

      // Create download link
      const a = document.createElement('a');
      a.href = URL.createObjectURL(wavBlob);

      // Generate filename with timestamp
      const date = new Date();
      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      const timestamp = `${day}-${month}-${year}_${hours}-${minutes}-${seconds}`;
      a.download = `pekosoft_piano_recording_${timestamp}.wav`;

      // Trigger download
      document.body.appendChild(a);
      a.click();

      // Cleanup
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    } catch (e) {
      console.error('Error synthesizing WAV:', e);
    }
  }

  static encodeWav(audioBuffer) {
    const data = audioBuffer.getChannelData(0);
    const length = data.length;
    const sampleRate = audioBuffer.sampleRate;

    const wavData = Piano.floatTo16BitPCM(data);
    const dataLength = length * 2;
    const totalLength = 36 + dataLength;

    const arrayBuffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(arrayBuffer);

    // WAV header
    const writeString = (offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, totalLength, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // Subchunk1Size
    view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
    view.setUint16(22, 1, true); // NumChannels (1 = mono)
    view.setUint32(24, sampleRate, true); // SampleRate
    view.setUint32(28, sampleRate * 2, true); // ByteRate
    view.setUint16(32, 2, true); // BlockAlign
    view.setUint16(34, 16, true); // BitsPerSample
    writeString(36, 'data');
    view.setUint32(40, dataLength, true);

    // Audio data
    let offset = 44;
    for (let i = 0; i < length; i++) {
      view.setInt16(offset, wavData[i], true);
      offset += 2;
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
  }

  static floatTo16BitPCM(float32Array) {
    const length = float32Array.length;
    const int16Array = new Int16Array(length);

    for (let i = 0; i < length; i++) {
      let s = Math.max(-1, Math.min(1, float32Array[i]));
      int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }

    return int16Array;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new Piano();
});

// END OF FILE
