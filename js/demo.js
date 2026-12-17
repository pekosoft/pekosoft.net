(() => {
  const slides = [...document.querySelectorAll('[data-demo-slide]')];
  const controls = document.querySelector('[data-demo-controls]');
  const moreButton = document.querySelector('[data-demo-more]');
  const playbackControls = document.querySelector('[data-demo-playback]');
  const darkModeButton = document.querySelector('[data-demo-dark-mode]');
  const playButton = document.querySelector('[data-demo-play]');
  const replayButton = document.querySelector('[data-demo-replay]');
  const startButton = document.querySelector('[data-demo-start]');
  const soundButton = document.querySelector('[data-demo-sound]');
  const loopButton = document.querySelector('[data-demo-loop]');
  const fullscreenButton = document.querySelector('[data-demo-fullscreen]');
  const statusMessage = document.querySelector('[data-demo-status]');
  const staticBackground = document.querySelector('[data-demo-static]');
  const staticNoise = document.querySelector('[data-demo-noise]');
  const grainFrameDuration = 120;
  const openingDuration = Number(slides[0].dataset.duration);
  const openingPartDuration = openingDuration / 2;
  const openingLogo = document.querySelector('[data-demo-opening-logo]');
  const openingSlogan = document.querySelector('[data-demo-slogan]');
  const closingIcon = document.querySelector('[data-demo-floppy]');
  const closingIconDelay = 300;
  const closingIconFadeDuration = 150;
  const closingIconHoldDuration = 1000;
  const closingIconZoomDuration = 1000;
  const closingUrl = document.querySelector('[data-demo-url]');
  const closingUrlLink = closingUrl.querySelector('[data-demo-url-link]');
  const closingUrlHref = closingUrlLink.getAttribute('data-demo-url-link');
  const closingUrlText = closingUrl.querySelector('[data-demo-url-text]');
  const closingUrlCaret = closingUrl.querySelector('[data-demo-url-caret]');
  const closingUrlLabel = closingUrl.getAttribute('aria-label');
  const typingInterval = 90;
  const caretBlinkInterval = 250;
  const closingUrlColorDelay = 1200;
  const logoFadeInDuration = 300;
  const logoFadeOutDuration = 600;
  const logoBlinkTimes = [900, 1160];
  const logoBlinkDuration = 80;
  const descriptionDelay = 2500;
  const descriptionFadeDuration = 500;
  const pointTransitionDuration = 200;
  const tapFeedback = document.querySelector('[data-demo-tap]');
  const noteStream = document.querySelector('[data-demo-notes]');
  const pendulum = document.querySelector('[data-demo-pendulum]');
  const signatureBeats = [...document.querySelectorAll('[data-demo-signature-beat]')];
  const platter = document.querySelector('[data-demo-platter]');
  const duration = slides.reduce((total, slide) => total + Number(slide.dataset.duration), 0);
  const audioTailDuration = 700;
  const noteDuration = openingDuration + audioTailDuration;
  const noteFadeOutDuration = 600 + audioTailDuration;
  const noteScrollDuration = 5000;
  const noteScrollDistance = 1280;
  const beatDuration = 60000 / 120;
  const tapFeedbackDuration = 180;
  const platterRpm = 100 / 3;
  const platterFrequency = 65.4064;
  const platterGain = 0.04;
  const platterStartDuration = 1000;
  const platterStopDuration = 2000;
  const playbackFadeDuration = 0.02;
  const activeSources = new Set();
  const audioNodes = new Set();
  let playing = !startButton;
  let sound = localStorage.getItem('global.sound') !== 'false';
  let loop = false;
  let position = 0;
  let startedAt = performance.now();
  let frame = null;
  let audioContext = null;
  let analyser = null;
  let masterGain = null;
  let playbackGain = null;
  let playbackStartedAt = 0;
  let playbackPosition = 0;
  let audioScheduled = false;
  let audioRequest = 0;
  let audioError = '';
  let fullscreenError = '';
  let controlsTimer = null;
  let videoClickTimer = null;

  function closeControls() {
    playbackControls.hidden = true;
    moreButton.setAttribute('aria-expanded', 'false');
  }

  function showControls() {
    controls.hidden = Boolean(startButton && !startButton.hidden);
    if (controls.hidden) return;
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => {
      if (!playbackControls.hidden) return;
      if (controls.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
      controls.hidden = true;
    }, 3000);
  }

  moreButton.addEventListener('click', () => {
    const expanded = playbackControls.hidden;
    playbackControls.hidden = !expanded;
    moreButton.setAttribute('aria-expanded', String(expanded));
    showControls();
  });
  document.addEventListener('pointermove', showControls, { passive: true });
  document.addEventListener('pointerdown', event => {
    if (!controls.contains(event.target)) closeControls();
    showControls();
  }, { passive: true });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !playbackControls.hidden) {
      closeControls();
      moreButton.focus();
    }
    showControls();
  });
  controls.addEventListener('focusin', showControls);
  controls.addEventListener('focusout', showControls);

  function currentPosition() {
    if (!playing) return position;
    if (audioScheduled && audioContext.state === 'running') {
      const timestamp = audioContext.getOutputTimestamp?.();
      const audioTime = timestamp?.performanceTime > 0
        ? timestamp.contextTime + (performance.now() - timestamp.performanceTime) / 1000
        : audioContext.currentTime;
      return Math.max(position, playbackPosition + (audioTime - playbackStartedAt) * 1000);
    }
    return position + performance.now() - startedAt;
  }

  function getOpeningOpacity(elapsed, fadeDuration = openingDuration, fadeOutDuration = logoFadeOutDuration) {
    return Math.max(0, Math.min(
      1,
      elapsed / logoFadeInDuration,
      (fadeDuration - elapsed) / fadeOutDuration
    ));
  }

  function updateControls() {
    darkModeButton.setAttribute('aria-pressed', String(!document.documentElement.classList.contains('invert-colors')));
    playButton.setAttribute('aria-pressed', String(playing));
    soundButton.setAttribute('aria-pressed', String(sound));
    loopButton.setAttribute('aria-pressed', String(loop));
    fullscreenButton.disabled = !document.fullscreenEnabled;
    fullscreenButton.setAttribute('aria-pressed', String(Boolean(document.fullscreenElement)));
    statusMessage.textContent = fullscreenError || audioError || (
      sound && audioContext?.state === 'suspended'
        ? 'The browser blocked sound. Pause and press Play to enable it.'
        : ''
    );
  }

  function trackSource(source, nodes = []) {
    activeSources.add(source);
    nodes.forEach(node => audioNodes.add(node));
    source.addEventListener('ended', () => {
      activeSources.delete(source);
      source.disconnect();
      nodes.forEach(node => {
        node.disconnect();
        audioNodes.delete(node);
      });
    }, { once: true });
  }

  function stopAudio(fade = false) {
    const sources = [...activeSources];
    const nodes = [...audioNodes];
    const output = playbackGain;
    activeSources.clear();
    audioNodes.clear();
    playbackGain = null;
    audioScheduled = false;
    const disconnect = () => {
      sources.forEach(source => source.disconnect());
      nodes.forEach(node => node.disconnect());
      if (output) output.disconnect();
    };
    if (fade && output && sources.length && audioContext.state === 'running') {
      const now = audioContext.currentTime;
      output.gain.cancelScheduledValues(now);
      output.gain.setValueAtTime(Math.min(1, Math.max(0, (now - playbackStartedAt) / playbackFadeDuration)), now);
      output.gain.linearRampToValueAtTime(0, now + playbackFadeDuration);
      let remaining = sources.length;
      sources.forEach(source => {
        source.addEventListener('ended', () => {
          remaining -= 1;
          if (!remaining) disconnect();
        }, { once: true });
        source.stop(now + playbackFadeDuration);
      });
    } else {
      sources.forEach(source => source.stop());
      disconnect();
    }
  }

  function playOpeningNote(elapsed) {
    if (elapsed >= noteDuration) return;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    const now = audioContext.currentTime;
    const remaining = (noteDuration - elapsed) / 1000;
    oscillator.type = 'triangle';
    oscillator.frequency.value = 440 * 2 ** (-45 / 12);
    envelope.gain.setValueAtTime(0.22 * getOpeningOpacity(elapsed, noteDuration, noteFadeOutDuration), now);
    if (elapsed < logoFadeInDuration) {
      envelope.gain.linearRampToValueAtTime(0.22, now + (logoFadeInDuration - elapsed) / 1000);
    }
    const fadeOutStart = noteDuration - noteFadeOutDuration;
    if (elapsed < fadeOutStart) {
      envelope.gain.setValueAtTime(0.22, now + (fadeOutStart - elapsed) / 1000);
    }
    envelope.gain.linearRampToValueAtTime(0, now + remaining);
    oscillator.connect(envelope);
    envelope.connect(playbackGain);
    trackSource(oscillator, [envelope]);
    oscillator.start();
    oscillator.stop(now + remaining);
  }

  function getPlatterMotion(sceneTime, sceneDuration) {
    const time = Math.max(0, Math.min(sceneTime, sceneDuration)) / 1000;
    const startDuration = platterStartDuration / 1000;
    const stopDuration = platterStopDuration / 1000;
    const startingTime = Math.min(time, startDuration);
    const cruisingTime = Math.max(0, Math.min(time, (sceneDuration - platterStopDuration) / 1000) - startDuration);
    const brakingTime = Math.max(0, time - (sceneDuration - platterStopDuration) / 1000);
    const speedRatio = Math.max(0, Math.min(time / startDuration, 1, (sceneDuration / 1000 - time) / stopDuration));
    const angle = 6 * platterRpm * (startingTime ** 2 / (2 * startDuration) + cruisingTime
      + brakingTime - brakingTime ** 2 / (2 * stopDuration));
    return { speedRatio, angle };
  }

  function schedulePlatter(start, end, elapsed, audioNow) {
    const offset = Math.max(0, elapsed - start);
    const motion = getPlatterMotion(offset, end - start);
    const when = audioNow + Math.max(0, start - elapsed) / 1000;
    const tailEnd = end + audioTailDuration;
    const remaining = (tailEnd - Math.max(start, elapsed)) / 1000;
    const fadeStart = end - Math.min(1200, (end - start) / 2);
    const attack = Math.min(0.08, remaining / 4);
    const oscillator = audioContext.createOscillator();
    const filter = audioContext.createBiquadFilter();
    const envelope = audioContext.createGain();
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(platterFrequency * motion.speedRatio, when);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900 * motion.speedRatio, when);
    for (const time of [start + platterStartDuration, end - platterStopDuration, end]) {
      if (time <= Math.max(start, elapsed)) continue;
      const { speedRatio } = getPlatterMotion(time - start, end - start);
      const rampWhen = audioNow + (time - elapsed) / 1000;
      oscillator.frequency.linearRampToValueAtTime(platterFrequency * speedRatio, rampWhen);
      filter.frequency.linearRampToValueAtTime(900 * speedRatio, rampWhen);
    }
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(
      platterGain * Math.min(1, (remaining - attack) * 1000 / (tailEnd - fadeStart)),
      when + attack
    );
    if (elapsed < fadeStart) {
      envelope.gain.setValueAtTime(platterGain, audioNow + (fadeStart - elapsed) / 1000);
    }
    envelope.gain.linearRampToValueAtTime(0, when + remaining);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(playbackGain);
    trackSource(oscillator, [filter, envelope]);
    oscillator.start(when);
    oscillator.stop(when + remaining);
    if (offset < end - start) {
      const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * (end - start) / 1000), audioContext.sampleRate);
      const samples = buffer.getChannelData(0);
      const burstLength = Math.ceil(audioContext.sampleRate * 0.002);
      let index = 0;
      while (index < samples.length) {
        const { speedRatio } = getPlatterMotion(index / audioContext.sampleRate * 1000, end - start);
        for (let sample = 0; sample < burstLength && index + sample < samples.length; sample += 1) {
          samples[index + sample] = (Math.random() * 2 - 1) * 0.1 * speedRatio * Math.exp(-6 * sample / burstLength);
        }
        index += Math.ceil(audioContext.sampleRate * (0.035 + Math.random() * 0.09) / Math.max(speedRatio, 0.1));
      }
      const crackle = audioContext.createBufferSource();
      const crackleFilter = audioContext.createBiquadFilter();
      const crackleHighpass = audioContext.createBiquadFilter();
      crackle.buffer = buffer;
      crackleFilter.type = 'lowpass';
      crackleFilter.frequency.value = 3500;
      crackleHighpass.type = 'highpass';
      crackleHighpass.frequency.value = 600;
      crackle.connect(crackleFilter);
      crackleFilter.connect(crackleHighpass);
      crackleHighpass.connect(playbackGain);
      trackSource(crackle, [crackleFilter, crackleHighpass]);
      crackle.start(when, offset / 1000);
      crackle.stop(when + (end - start - offset) / 1000);
    }
  }

  function createReverbInput(durationSec, wetLevel) {
    const input = audioContext.createGain();
    const reverb = audioContext.createConvolver();
    const wet = audioContext.createGain();
    const length = Math.ceil(audioContext.sampleRate * durationSec);
    const impulse = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const samples = impulse.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      samples[index] = (Math.random() * 2 - 1) * Math.exp(-3 * index / length)
        * Math.min(1, (length - index) / (audioContext.sampleRate * 0.1));
    }
    reverb.buffer = impulse;
    wet.gain.value = wetLevel;
    input.connect(playbackGain);
    input.connect(reverb);
    reverb.connect(wet);
    wet.connect(playbackGain);
    [input, reverb, wet].forEach(node => audioNodes.add(node));
    return input;
  }

  function createTripletDelay(endTime) {
    const input = audioContext.createGain();
    const delay = audioContext.createDelay(1);
    const feedback = audioContext.createGain();
    const wet = audioContext.createGain();
    delay.delayTime.value = beatDuration / 3000;
    feedback.gain.value = 0.38;
    wet.gain.setValueAtTime(0.55, audioContext.currentTime);
    wet.gain.setValueAtTime(0.55, Math.max(audioContext.currentTime, endTime - 0.12));
    wet.gain.linearRampToValueAtTime(0, endTime);
    input.connect(playbackGain);
    input.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay);
    delay.connect(wet);
    wet.connect(playbackGain);
    [input, delay, feedback, wet].forEach(node => audioNodes.add(node));
    return input;
  }

  function scheduleBlinkClick(time, elapsed, audioNow) {
    if (time < elapsed) return;
    const event = window.playTransientSound({
      audioContext, destinationNode: playbackGain, tone: 'click',
      when: audioNow + (time - elapsed) / 1000,
      gain: 0.14, pitchRatio: 0.65
    });
    trackSource(event.stopNode);
  }

  function schedulePointPling(when, destination) {
    for (const [ratio, gain, duration] of [[1, 0.075, 0.32], [2.756, 0.022, 0.16], [5.404, 0.008, 0.08]]) {
      const oscillator = audioContext.createOscillator();
      const envelope = audioContext.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(1046.5023 * ratio, when);
      envelope.gain.setValueAtTime(0, when);
      envelope.gain.linearRampToValueAtTime(gain, when + 0.002);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + duration - 0.006);
      envelope.gain.linearRampToValueAtTime(0, when + duration);
      oscillator.connect(envelope);
      envelope.connect(destination);
      trackSource(oscillator, [envelope]);
      oscillator.start(when);
      oscillator.stop(when + duration);
    }
  }

  // Shared timing for the visible actions in each Beta tool.
  const betaScenes = {
    audio_calculator: [90, 45], audio_player: [440, 4],
    bpm_circle: [320, 8], bpm_curve: [950, 3], circle_of_fifths: [450, 4],
    clock: [1000, 4], drum_machine: [250, 16], guitar: [24, 5],
    icons: [500, 4], notepad: [850, 4], piano: [310, 5],
    reference: [420, 4], speech: [280, 5], synthesizer: [4000, 1], system: [260, 3],
    tuner: [520, 3], video_player: [340, 4], visualizer: [310, 5]
  };
  const betaPhraseLead = 180;
  const betaBitPattern = [1, 2, 0, 1, 0, 2, 1, 2];
  const betaIconSweepSec = 0.24;
  const betaIconSweepLeadMs = 155;
  // One unchanging, readable cycle per oscillator, with a matched audible tone.
  const betaSynthStepMs = 1000;
  const betaSynthShapes = [
    ['sine', 'M34 256C108 112 182 112 256 256S404 400 478 256', 0.16],
    ['triangle', 'M34 256L145 146L367 366L478 256', 0.16],
    ['sawtooth', 'M34 256L256 146V366L478 256', 0.10],
    ['square', 'M34 366H145V146H367V366H478', 0.085]
  ];
  const betaIconSwapMs = [660, 1680, 2700, 3540];
  const betaPageTurnMs = [660, 2620];
  const betaPageTurnSec = 0.43;
  const betaSpeechLeadMs = 300;
  const betaVideoClapMs = 300;
  const betaVideoClapSec = 0.105;
  const betaVideoStaticEndMs = 1750;
  const betaPencilLead = 110;
  const betaPencilStrokeSec = 0.35;
  // A short electric-piano-style phrase over a warm, syncopated chord bed.
  const betaPlayerMelody = [
    [180, 67, 0.29], [495, 69, 0.16], [680, 72, 0.32], [1060, 71, 0.23],
    [1360, 67, 0.26], [1690, 64, 0.20], [1940, 67, 0.30], [2280, 62, 0.18],
    [2610, 64, 0.24], [3180, 60, 1.03]
  ];
  const betaPlayerHarmony = [
    [180, [48, 55, 59, 64], 0.70], [970, [45, 55, 60, 64], 0.62],
    [1740, [41, 53, 57, 60], 0.56], [2390, [43, 53, 59, 62], 0.58],
    [3180, [48, 55, 59, 64], 1.07]
  ];
  const betaClockTickMs = 1000;
  const betaCircleBarMs = 2000; // Four quarter notes at 120 BPM.
  const betaCircleDivisions = [[4, 1000], [16, 1400]];
  // Two bars of eighth notes in 4/4 at 120 BPM.
  const betaDrumStepMs = 250;
  const betaDrumPattern = [
    ['kick', 'hat'], ['hat'], ['snare', 'hat'], ['hat'],
    ['kick', 'hat'], ['kick', 'hat'], ['snare', 'hat'], ['hat'],
    ['kick', 'hat'], ['hat'], ['snare', 'hat'], ['hat'],
    ['kick', 'hat'], ['hat'], ['snare', 'hat'], ['hat']
  ];
  const betaDrumHits = [
    ...betaDrumPattern.map((voices, step) => [step * betaDrumStepMs, voices]),
    [3875, ['kick']]
  ];
  const betaPianoKeys = [0, 1, 2, 1, 0];
  const betaPianoMidi = [60, 64, 67];
  const betaPianoEnding = [3810, 0, 0.42];
  const betaVisualizerEnding = [3780, 84, 0.46];
  const betaTunerToneSec = 1.75;
  const betaDrumVoices = {
    kick: [0, 55, 0.35, 0.48, 0.9],
    hat: [6, 8000, 0.06, 0.78, 0.58],
    snare: [9, 180, 0.2, 0.72, 0.78]
  };
  const demoCurvePoints = [[0, 120], [2, 160], [4, 120]];
  const demoCurveDuration = demoCurvePoints[demoCurvePoints.length - 1][0];
  const demoCurveReferenceHz = 440;

  function demoCurveBpmAt(time) {
    const right = time <= demoCurvePoints[1][0] ? 1 : 2;
    const [start, from] = demoCurvePoints[right - 1];
    const [end, to] = demoCurvePoints[right];
    const ratio = Math.max(0, Math.min(1, (time - start) / (end - start)));
    // BPM Curve's default sinusoid interpolation, shared here by the drawing and sound.
    return from + (to - from) * (1 - Math.cos(Math.PI * ratio)) / 2;
  }

  function demoCurveBeatTimes() {
    const times = [0];
    const step = demoCurveDuration / 320;
    let previousBpm = demoCurveBpmAt(0), beats = 0, nextBeat = 1;
    for (let i = 1; i <= 320; i++) {
      const time = step * i;
      const bpm = demoCurveBpmAt(time);
      const increment = (previousBpm + bpm) * step / 120;
      while (beats + increment >= nextBeat) {
        times.push(time - step + step * (nextBeat - beats) / increment);
        nextBeat += 1;
      }
      beats += increment;
      previousBpm = bpm;
    }
    return times;
  }

  const demoCurveX = time => 48 + 416 * time / demoCurveDuration;
  const betaTailScenes = new Set(['audio_player', 'bpm_curve', 'circle_of_fifths', 'piano', 'visualizer']);
  const betaShortRoomScenes = new Set(['bpm_circle', 'drum_machine']);

  function scheduleDemoCurveTone(start, elapsed, audioNow, destination) {
    const begin = Math.max(start, elapsed);
    const offset = (begin - start) / 1000;
    const remaining = demoCurveDuration - offset;
    if (remaining <= 0) return;
    const when = audioNow + (begin - elapsed) / 1000;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const size = Math.max(2, Math.ceil(remaining * 100) + 1);
    const frequencies = Float32Array.from({ length: size }, (_, i) =>
      demoCurveReferenceHz * demoCurveBpmAt(offset + remaining * i / (size - 1)) / 120);
    const edge = Math.min(0.01, remaining / 4);
    oscillator.type = 'sine';
    oscillator.frequency.setValueCurveAtTime(frequencies, when, remaining);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.08, when + edge);
    gain.gain.setValueAtTime(0.08, when + remaining - edge);
    gain.gain.linearRampToValueAtTime(0, when + remaining);
    oscillator.connect(gain);
    gain.connect(destination);
    trackSource(oscillator, [gain]);
    oscillator.start(when);
    oscillator.stop(when + remaining);
  }
  const pencilBuffers = new WeakMap();

  function playBetaBuffer(buffer, when, offset = 0, length = buffer.duration - offset, level = 1, destination = playbackGain) {
    if (!(length > 0)) return;
    const source = audioContext.createBufferSource();
    const gain = audioContext.createGain();
    const edge = Math.min(0.008, length * 0.25);
    source.buffer = buffer;
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level, when + edge);
    gain.gain.setValueAtTime(level, when + length - edge);
    gain.gain.linearRampToValueAtTime(0, when + length);
    source.connect(gain);
    gain.connect(destination);
    trackSource(source, [gain]);
    source.start(when, offset, length);
  }

  const helloBuffers = new WeakMap();

  function demoHello() {
    if (helloBuffers.has(audioContext)) return helloBuffers.get(audioContext);
    const bytes = atob(window.PekoDemoHello);
    const buffer = audioContext.createBuffer(1, bytes.length, 8000);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const code = bytes.charCodeAt(i) ^ 255;
      const amplitude = (((code & 15) * 8 + 132) << ((code >> 4) & 7)) - 132;
      samples[i] = (code & 128 ? -amplitude : amplitude) / 32768;
    }
    helloBuffers.set(audioContext, buffer);
    return buffer;
  }

  function pencilScratch() {
    if (pencilBuffers.has(audioContext)) return pencilBuffers.get(audioContext);
    const rate = audioContext.sampleRate;
    const buffer = audioContext.createBuffer(1, Math.round(rate * betaPencilStrokeSec), rate);
    const data = buffer.getChannelData(0);
    const lowCoeff = 1 - Math.exp(-2 * Math.PI * 500 / rate);
    const highCoeff = 1 - Math.exp(-2 * Math.PI * 2900 / rate);
    let low = 0, high = 0, pressure = 0;
    for (let i = 0; i < data.length; i++) {
      const noise = Math.random() * 2 - 1;
      low += lowCoeff * (noise - low);
      high += highCoeff * (noise - high);
      pressure += 0.013 * (noise - pressure);
      const p = i / data.length;
      const contact = Math.min(1, p * 22, (1 - p) * 14);
      const drag = 0.42 + 0.58 * Math.sin(Math.PI * p) ** 2;
      data[i] = (high - low) * contact * drag * (0.58 + 1.65 * Math.abs(pressure));
    }
    pencilBuffers.set(audioContext, buffer);
    return buffer;
  }

  const iconSweepBuffers = new WeakMap();

  function iconSweep() {
    if (iconSweepBuffers.has(audioContext)) return iconSweepBuffers.get(audioContext);
    const rate = audioContext.sampleRate;
    const buffer = audioContext.createBuffer(1, Math.round(rate * betaIconSweepSec), rate);
    const data = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const p = i / data.length;
      phase += 2 * Math.PI * (1480 * (380 / 1480) ** p) / rate;
      data[i] = (0.85 * Math.sin(phase) + 0.15 * Math.sin(2 * phase)) * Math.sin(Math.PI * p) ** 1.6;
    }
    iconSweepBuffers.set(audioContext, buffer);
    return buffer;
  }

  function playBetaCue(bufferFactory, offset, duration, level, start, elapsed, at) {
    const from = Math.max(0, (elapsed - start - offset) / 1000);
    if (from < duration) playBetaBuffer(bufferFactory(), at(offset) + from, from, duration - from, level);
  }

  const pageTurnBuffers = new WeakMap();

  function paperTurn() {
    if (pageTurnBuffers.has(audioContext)) return pageTurnBuffers.get(audioContext);
    const rate = audioContext.sampleRate;
    const buffer = audioContext.createBuffer(1, Math.round(rate * betaPageTurnSec), rate);
    const data = buffer.getChannelData(0);
    let bass = 0, paper = 0;
    const low = 1 - Math.exp(-2 * Math.PI * 410 / rate);
    const high = 1 - Math.exp(-2 * Math.PI * 3300 / rate);
    for (let i = 0; i < data.length; i++) {
      const p = i / data.length;
      const noise = Math.random() * 2 - 1;
      bass += low * (noise - bass);
      paper += high * (noise - paper);
      // The page lifts, flutters, then lands with a soft papery snap.
      const lift = Math.exp(-(((p - 0.18) / 0.13) ** 2));
      const flutter = Math.exp(-(((p - 0.49) / 0.24) ** 2)) * (0.56 + 0.44 * Math.sin(24 * p) ** 2);
      const land = Math.exp(-(((p - 0.79) / 0.06) ** 2));
      data[i] = ((paper - bass) * (0.33 * lift + 0.84 * flutter + 0.52 * land) + bass * 0.23 * land)
        * Math.min(1, 24 * p, 16 * (1 - p));
    }
    pageTurnBuffers.set(audioContext, buffer);
    return buffer;
  }

  const clapperBuffers = new WeakMap();

  function videoClap() {
    if (clapperBuffers.has(audioContext)) return clapperBuffers.get(audioContext);
    const rate = audioContext.sampleRate;
    const buffer = audioContext.createBuffer(1, Math.round(rate * betaVideoClapSec), rate);
    const data = buffer.getChannelData(0);
    let low = 0;
    const coeff = 1 - Math.exp(-2 * Math.PI * 950 / rate);
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      const noise = Math.random() * 2 - 1;
      low += coeff * (noise - low);
      const crack = (noise - low) * Math.exp(-t / 0.008);
      const wood = (0.5 * Math.sin(2 * Math.PI * 405 * t)
        + 0.32 * Math.sin(2 * Math.PI * 790 * t)
        + 0.18 * Math.sin(2 * Math.PI * 1440 * t)) * Math.exp(-t / 0.018);
      data[i] = (0.72 * crack + 0.62 * wood) * Math.min(1, t * 1800, (betaVideoClapSec - t) * 200);
    }
    clapperBuffers.set(audioContext, buffer);
    return buffer;
  }

  const videoStaticBuffers = new WeakMap();

  function videoStatic() {
    if (videoStaticBuffers.has(audioContext)) return videoStaticBuffers.get(audioContext);
    const rate = audioContext.sampleRate;
    const length = Math.ceil(rate * (betaVideoStaticEndMs - betaVideoClapMs) / 1000);
    const buffer = audioContext.createBuffer(1, length, rate);
    const data = buffer.getChannelData(0);
    const bassCoeff = 1 - Math.exp(-2 * Math.PI * 220 / rate);
    const trebleCoeff = 1 - Math.exp(-2 * Math.PI * 4500 / rate);
    let bass = 0, treble = 0;
    for (let i = 0; i < length; i++) {
      const snow = Math.random() * 2 - 1;
      bass += bassCoeff * (snow - bass);
      treble += trebleCoeff * (snow - treble);
      const flutter = 0.86 + 0.14 * Math.sin(2 * Math.PI * 19 * i / rate);
      data[i] = (treble - bass) * flutter;
    }
    videoStaticBuffers.set(audioContext, buffer);
    return buffer;
  }

  function scheduleBetaScene(slug, scene, start, elapsed, audioNow, destination) {
    const [spacing, count] = scene;
    const at = ms => audioNow + (start + ms - elapsed) / 1000;
    const beatTone = window.getDefaultBeatSound?.() || 'click';
    const base = window.getTransientBaseFrequencyHz?.() || 880;
    const a4 = Number(localStorage.getItem('global.a4_hz')) || 440;
    const frequency = midi => a4 * 2 ** ((midi - 69) / 12);
    const transient = (when, tone, hz, gain, durationSec) => {
      const note = window.playTransientSound({
        audioContext, destinationNode: destination, when, tone,
        pitchRatio: hz / base, baseFrequencyHz: base, gain, durationSec
      });
      if (note) trackSource(note.stopNode);
    };

    if (slug === 'bpm_curve') {
      for (const beat of demoCurveBeatTimes()) {
        const offset = 1000 * beat;
        if (start + offset >= elapsed && beat < demoCurveDuration) {
          transient(at(offset), beatTone, demoCurveReferenceHz, 0.4, 0.06);
        }
      }
      scheduleDemoCurveTone(start, elapsed, audioNow, destination);
      return;
    }

    if (slug === 'bpm_circle') {
      // The tool's default Beat sound and frequency mappings, with no tone track.
      for (const [division, hz] of betaCircleDivisions) {
        for (let step = 0; step < 2 * division; step++) {
          const offset = step * betaCircleBarMs / division;
          if (start + offset >= elapsed) transient(at(offset), 'click', hz, 0.35, 0.06);
        }
      }
      return;
    }

    if (slug === 'clock') {
      for (let i = 0; i < 4; i++) {
        const offset = i * betaClockTickMs;
        if (start + offset >= elapsed) transient(at(offset), 'click', 650, 0.2, 0.035);
      }
      return;
    }

    if (slug === 'drum_machine') {
      betaDrumHits.forEach(([offset, voices]) => {
        if (start + offset < elapsed) return;
        for (const voice of voices) {
          const [, frequency, decay, tone, level] = betaDrumVoices[voice];
          const hit = window.playDrumSound({
            audioContext, destinationNode: destination, when: at(offset), voice, frequency, decay, tone, level, velocity: 0.56
          });
          hit.sources.forEach(source => trackSource(source));
        }
      });
      return;
    }

    if (slug === 'audio_player') {
      for (const [offset, midi, duration] of betaPlayerMelody) {
        if (start + offset >= elapsed) transient(at(offset), 'piano', frequency(midi), 0.28, duration);
      }
      for (const [offset, notes, duration] of betaPlayerHarmony) {
        notes.forEach((midi, index) => {
          const strike = offset + index * 18;
          if (start + strike >= elapsed) {
            transient(at(strike), 'piano', frequency(midi), index === 0 ? 0.19 : 0.115, duration);
          }
        });
      }
      return;
    }

    const cue = (offset, tone, hz, gain, duration) => {
      if (start + offset >= elapsed) transient(at(offset), tone, hz, gain, duration);
    };
    switch (slug) {
      case 'icons':
        betaIconSwapMs.forEach(offset => playBetaCue(iconSweep, offset - betaIconSweepLeadMs,
          betaIconSweepSec, 0.115, start, elapsed, at));
        return;
      case 'synthesizer':
        betaSynthShapes.forEach(([tone, , level], index) => {
          const offset = index * betaSynthStepMs;
          const begin = Math.max(offset, elapsed - start);
          const remaining = (offset + betaSynthStepMs - begin) / 1000;
          if (remaining > 0.008) transient(at(begin), tone, frequency(48), level, remaining);
        });
        return;
      case 'reference':
        for (const offset of betaPageTurnMs) {
          const from = Math.max(0, (elapsed - start - offset) / 1000);
          if (from < betaPageTurnSec) {
            playBetaBuffer(paperTurn(), at(offset) + from, from, betaPageTurnSec - from, 0.42);
          }
        }
        return;
      case 'speech': {
        if (!window.PekoDemoHello) return;
        const buffer = demoHello();
        const from = Math.max(0, (elapsed - start - betaSpeechLeadMs) / 1000);
        if (from < buffer.duration) {
          playBetaBuffer(buffer, at(betaSpeechLeadMs) + from, from, buffer.duration - from, 0.7);
        }
        return;
      }
      case 'system':
        cue(180, 'sine', 440, 0.12, 0.13);
        cue(2130, 'sine', 660, 0.12, 0.12);
        cue(2630, 'sine', 880, 0.12, 0.12);
        return;
      case 'tuner':
        cue(betaPhraseLead, 'sine', a4, 0.18, betaTunerToneSec);
        return;
      case 'video_player': {
        playBetaCue(videoClap, betaVideoClapMs, betaVideoClapSec, 0.36, start, elapsed, at);
        playBetaCue(videoStatic, betaVideoClapMs, (betaVideoStaticEndMs - betaVideoClapMs) / 1000,
          0.24, start, elapsed, at);
        return;
      }
      case 'piano': {
        betaPianoKeys.forEach((key, i) => cue(betaPhraseLead + i * spacing, 'piano', frequency(betaPianoMidi[key]), 0.32, 0.29));
        const [offset, key, duration] = betaPianoEnding;
        cue(offset, 'piano', frequency(betaPianoMidi[key]), 0.32, duration);
        return;
      }
      case 'visualizer': {
        [72, 76, 79, 84].forEach((midi, i) => cue(180 + 850 * i, 'piano', frequency(midi), 0.16, 0.37));
        const [offset, midi, duration] = betaVisualizerEnding;
        cue(offset, 'piano', frequency(midi), 0.16, duration);
        return;
      }
    }

    if (slug === 'guitar' && window.PekoGuitarSound && typeof GuitarChords !== 'undefined') {
      const { defaultChordFrets, createStringSample } = window.PekoGuitarSound;
      const notes = defaultChordFrets.map((fret, i) => fret < 0 ? null : GuitarChords.strings[i] + fret)
        .reverse().filter(midi => midi !== null);
      notes.forEach((midi, index) => {
        const time = start + betaPhraseLead + index * spacing;
        const begin = Math.max(time, elapsed);
        const offset = (begin - time) / 1000;
        if (offset >= 1.6) return;
        const buffer = createStringSample(audioContext, midi, a4, 1.6, 'acoustic');
        playBetaBuffer(buffer, audioNow + (begin - elapsed) / 1000, offset, buffer.duration - offset, 0.82, destination);
      });
      return;
    }

    for (let i = 0; i < count; i++) {
      const lead = slug === 'audio_calculator' ? 0 : slug === 'notepad' ? betaPencilLead : betaPhraseLead;
      const offset = lead + spacing * i;
      if (start + offset < elapsed) continue;
      const when = at(offset);
      switch (slug) {
        case 'audio_calculator':
          transient(when, 'sine', 3200, 0.17, 0.009);
          break;
        case 'circle_of_fifths':
          for (const interval of [0, 4, 7]) {
            transient(when, 'piano', frequency([60, 67, 62, 65][i] + interval), 0.15, 0.38);
          }
          break;
        case 'notepad':
          playBetaBuffer(pencilScratch(), when, 0, betaPencilStrokeSec, [0.22, 0.19, 0.24][i % 3]);
          break;
      }
    }
  }

  const betaParts = new WeakMap();
  const fifthsNotes = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
  const fifthsRelativeMinors = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m', 'D♯m', 'B♭m', 'Fm', 'Cm', 'Gm', 'Dm'];

  function polarPoint(radius, angle) {
    const rad = angle * Math.PI / 180;
    return [256 + radius * Math.sin(rad), 256 - radius * Math.cos(rad)];
  }

  function annularSector(angle, sweep, inside, outside) {
    const [a, b, c, d] = [polarPoint(outside, angle - sweep), polarPoint(outside, angle + sweep),
      polarPoint(inside, angle + sweep), polarPoint(inside, angle - sweep)];
    return `M${a} A${outside} ${outside} 0 0 1 ${b} L${c} A${inside} ${inside} 0 0 0 ${d} Z`;
  }

  function renderBetaMotion(slide, time, scene) {
    if (!betaParts.has(slide)) betaParts.set(slide, new Map());
    const parts = betaParts.get(slide);
    const find = name => {
      if (!parts.has(name)) parts.set(name, [...slide.querySelectorAll(`[data-beta-${name}]`)]);
      return parts.get(name);
    };
    const attr = (node, name, value) => node.setAttribute(name, String(value));
    const set = (name, key, value) => attr(find(name)[0], key, value);
    const point = (node, x, y, xKey = 'cx', yKey = 'cy') => {
      attr(node, xKey, x);
      attr(node, yKey, y);
    };
    const show = (node, visible) => attr(node, 'visibility', visible ? 'visible' : 'hidden');
    const press = index => find('press').forEach((node, i) => show(node, i === index));
    const [spacing, count] = scene;
    const tool = slide.dataset.demoBetaTool;
    const elapsed = Math.max(0, time - (tool === 'audio_calculator' ? 0 : betaPhraseLead));
    const step = Math.min(count - 1, Math.floor(elapsed / spacing));
    const contact = time >= betaPhraseLead && elapsed - step * spacing < Math.min(165, spacing * 0.8);

    switch (tool) {
      case 'audio_calculator': {
        const momentary = betaBitPattern[step % betaBitPattern.length];
        const history = step === 0 ? 1 : 2;
        find('meter').forEach(bit => {
          const column = Number(bit.dataset.betaMeter);
          show(bit, Number(bit.dataset.bit) < (column === 0 || column === 3 ? history : momentary));
        });
        break;
      }
      case 'audio_player': {
        find('press').forEach((node, i) => show(node, !(contact && i === step % 3)));
        break;
      }
      case 'bpm_circle': {
        const phase = (time % betaCircleBarMs) / betaCircleBarMs;
        find('sector').forEach(node => {
          const active = Math.floor(phase * Number(node.dataset.betaSector));
          attr(node, 'fill', Number(node.dataset.betaSegment) === active ? 'none' : '#fff');
        });
        break;
      }
      case 'bpm_curve': {
        const x = demoCurveX(Math.max(0, Math.min(demoCurveDuration, time / 1000)));
        set('curve-playhead', 'x1', x);
        set('curve-playhead', 'x2', x);
        break;
      }
      case 'circle_of_fifths': {
        const selected = [0, 1, 2, 11][step];
        const tonicAngle = selected * 30;
        set('relative-sector', 'd', annularSector(tonicAngle, 10, 139, 181));
        const minor = find('relative-minor')[0];
        point(minor, ...polarPoint(160, tonicAngle), 'x', 'y');
        minor.textContent = fifthsRelativeMinors[selected];
        find('related').forEach((node, i) => {
          const index = (selected + 11 + i) % 12;
          const angle = 30 * index;
          attr(node, 'd', annularSector(angle, 10, 203, 250));
          const label = find('neighbor')[i];
          point(label, ...polarPoint(225, angle), 'x', 'y');
          label.textContent = fifthsNotes[index];
        });
        break;
      }
      case 'clock': {
        const seconds = 10 + Math.floor(time / betaClockTickMs);
        set('hour', 'transform', `rotate(${305 + seconds / 120} 256 256)`);
        set('minute', 'transform', `rotate(${60 + seconds / 10} 256 256)`);
        set('second', 'transform', `rotate(${seconds * 6} 256 256)`);
        break;
      }
      case 'drum_machine': {
        const hit = betaDrumHits.find(([offset]) => time >= offset && time < offset + 100);
        const pads = hit ? hit[1].map(voice => betaDrumVoices[voice][0]) : [];
        find('press').forEach((node, i) => show(node, pads.includes(i)));
        break;
      }
      case 'guitar': {
        find('string').forEach((node, i) => {
          const x = 245 + 4.6 * i, end = 231 + 10 * i;
          const sincePluck = time - betaPhraseLead - (4 - i) * spacing;
          const bend = i < 5 && sincePluck >= 0
            ? 6 * Math.sin(sincePluck / 13) * Math.exp(-sincePluck / 360)
            : 0;
          attr(node, 'd', `M${x} 118 Q${(x + end) / 2 + bend} 264 ${end} 419`);
        });
        break;
      }
      case 'icons': {
        find('shape').forEach((shape, i) => {
          const row = Math.floor(i / 2);
          const swapped = time >= betaIconSwapMs[row] && time < betaIconSwapMs[row + 2];
          const offset = swapped ? (i % 2 === 0 ? 288 : -288) : 0;
          attr(shape, 'transform', `translate(${offset} 0)`);
        });
        break;
      }
      case 'notepad': {
        find('line').forEach((node, i) => {
          const progress = Math.max(0, Math.min(1, (time - betaPencilLead - spacing * i) / (1000 * betaPencilStrokeSec)));
          attr(node, 'width', [220, 174, 202, 186][i] * progress);
        });
        break;
      }
      case 'piano': {
        const [offset, key] = betaPianoEnding;
        const active = time >= offset && time < offset + 150 ? key : contact ? betaPianoKeys[step] : -1;
        find('piano-key').forEach((key, i) => {
          attr(key, 'fill', i === active ? '#000' : '#fff');
          attr(key, 'stroke', i === active ? '#fff' : 'none');
        });
        break;
      }
      case 'reference': {
        const durationMs = betaPageTurnSec * 1000;
        const finished = betaPageTurnMs.filter(offset => time >= offset + durationMs).length;
        const turning = betaPageTurnMs.find(offset => time >= offset && time < offset + durationMs);
        const progress = turning === undefined ? 0 : (time - turning) / durationMs;
        const spread = finished + (progress >= 0.5 ? 1 : 0);
        const linePatterns = [[154, 173, 122], [174, 116, 153], [129, 155, 172]];
        const lines = (x, index) => linePatterns[index % linePatterns.length]
          .map((length, i) => `M${x} ${166 + i * 55}h${length}`).join(' ');
        set('reference-left', 'd', lines(49, spread));
        set('reference-right', 'd', lines(295, spread + 1));
        show(find('reference-turn')[0], turning !== undefined);
        if (turning !== undefined) {
          // A leaf rotates around the spine, foreshortening edge-on and bowing as it turns.
          const width = 225 * Math.cos(Math.PI * progress);
          const curl = Math.sin(Math.PI * progress);
          const edge = 256 + width;
          const lift = 57 * curl;
          set('reference-leaf', 'd', `M256 120Q${256 + width * 0.47} ${79 - lift} ${edge} ${92 - lift}
            L${edge} ${375 - lift}Q${256 + width * 0.48} ${370 - lift} 256 404Z`);
          const ink = Math.abs(width) < 30 ? '' : [182, 239, 296].map((y, i) =>
            `M${256 + width * 0.16} ${y - lift * 0.20}Q${256 + width * 0.45} ${y - 18 - lift * 0.7}
              ${256 + width * (i === 2 ? 0.74 : 0.84)} ${y - 16 - lift * 0.86}`).join(' ');
          set('reference-ink', 'd', ink);
        }
        break;
      }
      case 'speech': {
        const distance = Math.max(0, (time - betaSpeechLeadMs) * 0.4);
        set('speech', 'x', 458 - distance);
        break;
      }
      case 'synthesizer': {
        const shape = betaSynthShapes[Math.min(betaSynthShapes.length - 1, Math.floor(time / betaSynthStepMs))];
        set('synth-wave', 'd', shape[1]);
        break;
      }
      case 'system':
        find('system').forEach((node, i) => {
          const progress = Math.min(1, elapsed / (i === 0 ? 2450 : 1950));
          const start = i === 0 ? 68 : 170;
          attr(node, 'width', start + progress * (292 - start));
        });
        break;
      case 'tuner': {
        const bend = 15 * Math.sin(elapsed / 28)
          * Math.exp(-elapsed / 1050)
          * Math.max(0, Math.min(1, (betaTunerToneSec * 1000 - elapsed) / 130));
        // One continuous silhouette: outer bowl into stem, with the inner U traced back up.
        set('fork', 'd', `M${176 + bend} 0H${208 + bend}Q208 135 208 272A48 48 0 0 0 304 272Q304 135 ${304 - bend} 0H${336 - bend}Q336 135 336 272C336 313 309 344 272 350V480A16 16 0 0 1 240 480V350C203 344 176 313 176 272Q176 135 ${176 + bend} 0Z`);
        break;
      }
      case 'video_player': {
        const close = Math.max(0, Math.min(1, (time - 65) / (betaVideoClapMs - 65)));
        set('clapper', 'transform', `rotate(${-18.5 * (1 - close ** 2)} 37 213)`);
        break;
      }
      case 'visualizer':
        set('visualizer', 'transform', `rotate(${-time * 360 / Number(slide.dataset.duration)} 256 256)`);
        break;
    }
  }

  function scheduleAudio() {
    if (audioScheduled) return;
    const elapsed = currentPosition();
    const audioNow = audioContext.currentTime;
    playbackGain = audioContext.createGain();
    playbackStartedAt = audioNow;
    playbackPosition = elapsed;
    playbackGain.gain.setValueAtTime(0, audioNow);
    playbackGain.gain.linearRampToValueAtTime(1, audioNow + playbackFadeDuration);
    playbackGain.connect(analyser);
    playOpeningNote(elapsed);
    logoBlinkTimes.forEach(time => scheduleBlinkClick(time, elapsed, audioNow));
    let start = 0;
    let pointReverbInput = null;
    let betaTailInput = null;
    let betaShortRoomInput = null;
    for (const slide of slides) {
      const end = start + Number(slide.dataset.duration);
      if (end > elapsed || (slide.contains(platter) && end + audioTailDuration > elapsed)) {
        const betaTool = slide.dataset.demoBetaTool;
        if (betaScenes[betaTool]) {
          let destination = playbackGain;
          if (betaTool === 'guitar') {
            destination = createReverbInput(1.05, 0.19);
          } else if (betaShortRoomScenes.has(betaTool)) {
            betaShortRoomInput ??= createReverbInput(0.28, 0.045);
            destination = betaShortRoomInput;
          } else if (betaTailScenes.has(betaTool)) {
            betaTailInput ??= createReverbInput(audioTailDuration / 1000, 0.19);
            destination = betaTailInput;
          }
          scheduleBetaScene(betaTool, betaScenes[betaTool], start, elapsed, audioNow, destination);
        } else if (slide.contains(closingUrl)) {
          for (let index = 0; index < closingUrlLabel.length; index += 1) {
            const time = start + (index + 1) * typingInterval;
            if (time < elapsed) continue;
            const event = window.playTransientSound({
              audioContext, destinationNode: playbackGain, tone: 'click',
              when: audioNow + (time - elapsed) / 1000,
              gain: 0.16, pitchRatio: [0.45, 0.5, 0.47][index % 3]
            });
            trackSource(event.stopNode);
          }
        } else if (slide.querySelector('[data-demo-point-icon]') && start >= elapsed) {
          if (!pointReverbInput) pointReverbInput = createReverbInput(0.35, 0.12);
          schedulePointPling(audioNow + (start - elapsed) / 1000, pointReverbInput);
        } else if (slide.contains(platter)) {
          schedulePlatter(start, end, elapsed, audioNow);
        } else if (slide.contains(tapFeedback) || slide.contains(noteStream) || slide.contains(pendulum)) {
          const delayInput = slide.contains(noteStream)
            ? createTripletDelay(audioNow + (end + audioTailDuration - elapsed) / 1000)
            : null;
          const destination = delayInput || (slide.contains(tapFeedback)
            ? createReverbInput((beatDuration + audioTailDuration) / 1000, 0.5)
            : playbackGain);
          for (let beat = 0, time = start; time < end; beat += 1, time += beatDuration) {
            if (time < elapsed) continue;
            const when = audioNow + (time - elapsed) / 1000;
            if (slide.contains(tapFeedback)) {
              const event = window.playDrumSound({
                audioContext, destinationNode: destination, voice: 'kick', when,
                frequency: 48, decay: 0.3, level: 0.55
              });
              event.sources.forEach(source => trackSource(source));
            } else {
              const accented = beat % 4 === 0;
              const event = window.playTransientSound({
                audioContext, destinationNode: destination, when,
                tone: delayInput ? 'piano' : 'click',
                gain: delayInput ? 0.2 : (accented ? 0.675 : 0.425),
                pitchRatio: delayInput ? 1 : (accented ? 1.55 : 1),
                baseFrequencyHz: [261.6256, 311.127, 391.9954, 523.2511][beat % 4],
                durationSec: delayInput ? 0.18 : 0.05
              });
              trackSource(event.stopNode);
            }
          }
        }
      }
      start = end;
    }
    audioScheduled = true;
  }

  async function enableAudio() {
    const request = ++audioRequest;
    try {
      if (!audioContext) {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) throw new Error('This browser does not support Web Audio.');
        audioContext = new AudioContextConstructor();
        analyser = audioContext.createAnalyser();
        masterGain = audioContext.createGain();
        masterGain.gain.value = sound ? 1 : 0;
        analyser.connect(masterGain);
        masterGain.connect(window.getOutputDestination?.(audioContext) ?? audioContext.destination);
        audioContext.addEventListener('statechange', updateControls);
      }
      const resumed = audioContext.resume();
      updateControls();
      await resumed;
      if (request !== audioRequest || !playing || !sound) return;
      audioError = '';
      scheduleAudio();
      updateControls();
    } catch (error) {
      if (request !== audioRequest) return;
      stopAudio();
      audioError = error instanceof Error ? error.message : 'Demo sound could not start.';
      console.error('Demo sound failed:', error);
      updateControls();
    }
  }

  function shiftGrain(noiseFrame) {
    const noiseTransform = `translate(${noiseFrame * 73 % 320} ${noiseFrame * 137 % 320})`;
    if (staticNoise.getAttribute('patternTransform') !== noiseTransform) {
      staticNoise.setAttribute('patternTransform', noiseTransform);
    }
  }

  function render(elapsed) {
    let start = 0;
    let showingGrain = elapsed < openingDuration;
    slides.forEach((slide, index) => {
      const end = start + Number(slide.dataset.duration);
      slide.hidden = !(elapsed >= start && (elapsed < end || index === slides.length - 1));
      if (!slide.hidden) {
        const sceneTime = elapsed - start;
        const betaScene = betaScenes[slide.dataset.demoBetaTool];
        if (betaScene) renderBetaMotion(slide, sceneTime, betaScene);
        if (slide.contains(closingIcon)) {
          showingGrain = true;
          closingIcon.style.opacity = String(Math.max(0, Math.min(1,
            (sceneTime - closingIconDelay) / closingIconFadeDuration
          )));
          const zoomStart = closingIconDelay + closingIconHoldDuration;
          const progress = Math.max(0, Math.min(1, (sceneTime - zoomStart) / closingIconZoomDuration));
          closingIcon.style.transform = `scale(${64 ** progress})`;
        }
        if (slide.contains(closingUrl)) {
          const characters = Math.min(closingUrlLabel.length, Math.floor(sceneTime / typingInterval));
          closingUrlText.textContent = closingUrlLabel.slice(0, characters);
          const caretTime = sceneTime - closingUrlLabel.length * typingInterval;
          const caretFinishedTime = caretBlinkInterval * 4;
          if (caretTime >= caretFinishedTime + closingUrlColorDelay) {
            closingUrlLink.setAttribute('href', closingUrlHref);
            closingUrlLink.setAttribute('data-demo-url-color', '');
          } else {
            closingUrlLink.removeAttribute('href');
            closingUrlLink.removeAttribute('data-demo-url-color');
          }
          const caretVisible = caretTime < 0 || (
            caretTime < caretBlinkInterval * 4 && Math.floor(caretTime / caretBlinkInterval) % 2 === 1
          );
          closingUrlCaret.style.visibility = caretVisible ? 'visible' : 'hidden';
        }
        const description = slide.querySelector('[data-demo-description]');
        if (description) {
          const delay = descriptionDelay;
          slide.querySelector('h1').style.visibility = sceneTime < delay ? 'visible' : 'hidden';
          description.style.opacity = String(Math.max(0, Math.min(1,
            (sceneTime - delay) / descriptionFadeDuration
          )));
        }
        const pointIcon = slide.querySelector('[data-demo-point-icon]');
        if (pointIcon) {
          const entrance = 1 - (1 - Math.min(1, sceneTime / pointTransitionDuration)) ** 3;
          const exit = Math.max(0, (sceneTime - (end - start) + pointTransitionDuration) / pointTransitionDuration) ** 3;
          pointIcon.style.transform = pointIcon.dataset.demoPointIcon === 'fade'
            ? 'none'
            : `rotate(${90 * (entrance + exit - 1)}deg)`;
          pointIcon.style.opacity = String(entrance - exit);
        }
        if (slide.contains(tapFeedback)) {
          const feedbackTime = sceneTime % beatDuration;
          tapFeedback.style.visibility = feedbackTime < tapFeedbackDuration ? 'visible' : 'hidden';
          tapFeedback.setAttribute('r', String(88 + 36 * Math.min(1, feedbackTime / tapFeedbackDuration)));
        }
        if (slide.contains(noteStream)) {
          const progress = (sceneTime % noteScrollDuration) / noteScrollDuration;
          const offset = noteScrollDistance * progress;
          noteStream.setAttribute('transform', `translate(${-offset} 0)`);
        }
        if (slide.contains(pendulum)) {
          const angle = 28 * Math.cos(Math.PI * sceneTime / beatDuration);
          pendulum.setAttribute('transform', `rotate(${angle} 254.051 454)`);
          const currentBeat = Math.floor(sceneTime / beatDuration) % signatureBeats.length;
          signatureBeats.forEach((circle, index) => {
            circle.setAttribute('fill', index === currentBeat ? 'none' : '#000');
          });
        }
        if (slide.contains(platter)) {
          const { angle } = getPlatterMotion(sceneTime, end - start);
          platter.setAttribute('transform', `rotate(${angle % 360} 218.125 256)`);
        }
      }
      start = end;
    });
    staticBackground.style.display = showingGrain ? 'block' : 'none';
    if (showingGrain) {
      const noiseFrame = Math.floor(elapsed / grainFrameDuration);
      shiftGrain(noiseFrame);
    }
    openingLogo.style.display = elapsed < openingPartDuration ? '' : 'none';
    const logoBlink = logoBlinkTimes.some(time => elapsed >= time && elapsed < time + logoBlinkDuration);
    openingLogo.style.opacity = logoBlink ? '0.25' : '1';
    openingSlogan.hidden = elapsed < openingPartDuration;
    slides[0].style.opacity = String(elapsed < openingDuration
      ? getOpeningOpacity(elapsed % openingPartDuration, openingPartDuration)
      : 0);
  }

  function tick() {
    frame = null;
    const elapsed = currentPosition();
    if (elapsed >= duration) {
      stopAudio();
      if (loop) {
        position = elapsed % duration;
        startedAt = performance.now();
        if (sound) enableAudio();
      } else {
        position = duration;
        playing = false;
        audioRequest += 1;
      }
      updateControls();
    }
    render(currentPosition());
    if (playing) frame = requestAnimationFrame(tick);
  }

  const themeStorageKey = 'global.theme';

  function syncTheme() {
    document.documentElement.classList.toggle('invert-colors', localStorage.getItem(themeStorageKey) === 'light');
    updateControls();
  }

  function setSound(enabled) {
    if (sound === enabled) return;
    sound = enabled;
    audioRequest += 1;
    if (masterGain) {
      masterGain.gain.cancelScheduledValues(audioContext.currentTime);
      masterGain.gain.setTargetAtTime(sound ? 1 : 0, audioContext.currentTime, 0.008);
    }
    if (sound) enableAudio();
    updateControls();
  }

  darkModeButton.addEventListener('click', () => {
    const theme = localStorage.getItem(themeStorageKey) === 'light' ? 'dark' : 'light';
    localStorage.setItem(themeStorageKey, theme);
    syncTheme();
  });

  window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage) return;
    if (event.key === themeStorageKey || event.key === null) syncTheme();
    if (event.key === 'global.sound' || event.key === null) {
      setSound(localStorage.getItem('global.sound') !== 'false');
    }
  });
  window.addEventListener('pekosoft:global-sound-change', event => setSound(event.detail.enabled));

  playButton.addEventListener('click', () => {
    clearTimeout(videoClickTimer);
    if (playing) {
      position = Math.min(duration, currentPosition());
      playing = false;
      audioRequest += 1;
      cancelAnimationFrame(frame);
      frame = null;
      stopAudio(true);
    } else {
      if (position >= duration) position = 0;
      startedAt = performance.now();
      playing = true;
      if (sound) enableAudio();
      tick();
    }
    if (startButton && playing) {
      startButton.hidden = true;
      showControls();
    }
    updateControls();
  });

  startButton?.addEventListener('click', () => {
    playButton.click();
    moreButton.focus();
  });

  document.addEventListener('click', event => {
    if (controls.contains(event.target) || event.target.closest('button, a[href]')) return;
    clearTimeout(videoClickTimer);
    videoClickTimer = setTimeout(() => playButton.click(), 320);
  });

  document.addEventListener('dblclick', event => {
    if (controls.contains(event.target) || event.target.closest('button, a[href]')) return;
    event.preventDefault();
    clearTimeout(videoClickTimer);
    if (!fullscreenButton.disabled) fullscreenButton.click();
  });

  replayButton.addEventListener('click', () => {
    audioRequest += 1;
    cancelAnimationFrame(frame);
    frame = null;
    stopAudio(true);
    position = 0;
    playing = false;
    playButton.click();
  });

  soundButton.addEventListener('click', () => {
    setSound(!sound);
  });

  loopButton.addEventListener('click', () => {
    loop = !loop;
    if (loop && !playing && position >= duration) playButton.click();
    else updateControls();
  });

  fullscreenButton.addEventListener('click', async () => {
    clearTimeout(videoClickTimer);
    fullscreenError = '';
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      fullscreenError = 'Fullscreen could not change. Please try again.';
      console.error('Demo fullscreen failed:', error);
    }
    updateControls();
  });
  document.addEventListener('fullscreenchange', updateControls);

  window.addEventListener('pagehide', () => {
    clearTimeout(controlsTimer);
    clearTimeout(videoClickTimer);
    position = Math.min(duration, currentPosition());
    playing = false;
    audioRequest += 1;
    cancelAnimationFrame(frame);
    stopAudio();
    if (audioContext) {
      audioContext.close().catch(error => console.error('Demo audio cleanup failed:', error));
      audioContext = null;
      analyser = null;
      masterGain = null;
    }
    updateControls();
  }, { once: true });

  showControls();
  render(0);
  updateControls();
  if (playing) {
    if (sound) enableAudio();
    frame = requestAnimationFrame(tick);
  }
})();
