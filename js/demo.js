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

  // Short tool-specific phrases share the same clock for sound and motion.
  const betaPhrases = {
    audio_calculator: ['click', 410, [48, 60, 67, 72]],
    audio_player: ['triangle', 440, [48, 55, 60, 55]],
    bpm_circle: ['sticks', 320, [60, 64, 64, 64, 67, 64, 64, 72]],
    bpm_curve: ['sine', 330, [48, 52, 57, 60, 57, 52]],
    circle_of_fifths: ['piano', 450, [60, 67, 62, 69]],
    clock: ['sticks', 600, [55, 55, 55, 67]],
    drum_machine: [['kick', 'hat', 'sticks', 'hat', 'kick', 'sticks'], 270, [36, 55, 55, 55, 36, 62]],
    guitar: ['triangle', 145, [45, 52, 57, 60, 64]],
    icons: ['click', 370, [57, 69, 60, 72]],
    notepad: ['sticks', 230, [62, 64, 62, 67, 64]],
    piano: ['piano', 310, [60, 64, 67, 71, 67]],
    reference: ['triangle', 420, [48, 60, 67, 72]],
    speech: ['triangle', 280, [59, 62, 56, 64, 59]],
    system: ['square', 260, [48, 55, 60]],
    tuner: ['sine', 520, [68, 69, 69]],
    video_player: ['click', 340, [57, 60, 57, 65]],
    visualizer: [['kick', 'hat', 'kick', 'hat', 'sticks'], 310, [36, 62, 40, 67, 65]]
  };
  const betaPhraseLead = 180;

  function scheduleBetaPhrase(phrase, start, elapsed, audioNow) {
    const [voice, spacing, notes] = phrase;
    notes.forEach((midi, index) => {
      const time = start + betaPhraseLead + index * spacing;
      if (time < elapsed) return;
      const tone = Array.isArray(voice) ? voice[index] : voice;
      const percussive = ['click', 'kick', 'hat', 'sticks'].includes(tone);
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const event = window.playTransientSound({
        audioContext, destinationNode: playbackGain, tone,
        when: audioNow + (time - elapsed) / 1000,
        gain: percussive ? 0.24 : tone === 'square' ? 0.048 : 0.13,
        durationSec: percussive ? 0.12 : Math.min(0.42, spacing / 800),
        pitchRatio: percussive ? frequency / 261.6256 : 1,
        baseFrequencyHz: tone === 'kick' ? 48 : frequency
      });
      trackSource(event.stopNode);
    });
  }

  const betaParts = new WeakMap();
  const fifthsNotes = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
  const betaWave = [8, 16, 25, 13, 36, 24, 45, 20, 29, 12, 18, 33, 8, 12, 18, 9, 22, 12, 35, 43, 18, 30, 10, 21];

  function polarPoint(radius, angle) {
    const rad = angle * Math.PI / 180;
    return [256 + radius * Math.sin(rad), 256 - radius * Math.cos(rad)];
  }

  function annularSector(angle, sweep, inside, outside) {
    const [a, b, c, d] = [polarPoint(outside, angle - sweep), polarPoint(outside, angle + sweep),
      polarPoint(inside, angle + sweep), polarPoint(inside, angle - sweep)];
    return `M${a} A${outside} ${outside} 0 0 1 ${b} L${c} A${inside} ${inside} 0 0 0 ${d} Z`;
  }

  function renderBetaMotion(slide, time, phrase) {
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
    const [, spacing, notes] = phrase;
    const elapsed = Math.max(0, time - betaPhraseLead);
    const step = Math.min(notes.length - 1, Math.floor(elapsed / spacing));
    const contact = time >= betaPhraseLead && elapsed - step * spacing < Math.min(165, spacing * 0.8);
    const fraction = Math.min(1, time / 2700);

    switch (slide.dataset.demoBetaTool) {
      case 'audio_calculator': {
        const pressIndex = [0, 1, 1, 2][step];
        press(contact ? pressIndex : -1);
        const values = [[1, 2, 1, 1], [2, 3, 2, 1], [1, 2, 1, 0], [3, 4, 3, 2]][step];
        find('meter').forEach(bit => show(bit, Number(bit.dataset.bit) < values[Number(bit.dataset.betaMeter)]));
        break;
      }
      case 'audio_player': {
        const playTime = Math.max(0, Math.min(time, 1500) - betaPhraseLead);
        const x = 20 + 465 * playTime / (1500 - betaPhraseLead);
        set('wave', 'd', betaWave.map((v, i) => `M${20 + 20 * i} ${80 - v}v${2 * v}`).join(' '));
        set('head', 'transform', `translate(${x - 20} 0)`);
        press(contact ? [0, -1, -1, 1][step] : -1);
        break;
      }
      case 'bpm_circle': {
        // The active division changes; none of the circles rotate.
        const angle = 22.5 + 45 * step;
        set('sector', 'd', annularSector(angle, 17, 207, 252));
        point(find('beat')[0], ...polarPoint(43, angle));
        break;
      }
      case 'bpm_curve': {
        const poses = [[[48,341],[256,171],[464,341]], [[48,263],[256,171],[464,341]],
          [[48,263],[296,110],[464,341]], [[48,263],[296,110],[464,239]]];
        const segment = Math.min(2, Math.floor(time / 950));
        const progress = Math.min(1, Math.max(0, (time % 950 - 150) / 640));
        const t = progress ** 2 * (3 - 2 * progress);
        const nodes = poses[segment].map((p, i) => p.map((v, j) => v + (poses[segment + 1][i][j] - v) * t));
        if (time >= 2850) nodes.splice(0, 3, ...poses[3]);
        const [[x1,y1],[x2,y2],[x3,y3]] = nodes;
        const mid1 = (x1 + x2) / 2, mid2 = (x2 + x3) / 2;
        set('curve', 'd', `M${x1} ${y1} C${mid1} ${y1} ${mid1} ${y2} ${x2} ${y2} C${mid2} ${y2} ${mid2} ${y3} ${x3} ${y3}`);
        find('node').forEach((node, i) => point(node, ...nodes[i]));
        break;
      }
      case 'circle_of_fifths': {
        const selected = [0, 1, 2, 11][step];
        find('note')[0].textContent = fifthsNotes[selected];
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
        const seconds = 10 + Math.floor(time / 150);
        set('hour', 'transform', `rotate(${305 + seconds / 120} 256 256)`);
        set('minute', 'transform', `rotate(${60 + seconds / 10} 256 256)`);
        set('second', 'transform', `rotate(${seconds * 6} 256 256)`);
        break;
      }
      case 'drum_machine':
        press(contact ? [0, 6, 9, 7, 0, 10][step] : -1);
        break;
      case 'guitar': {
        const fret = elapsed - step * spacing;
        find('string').forEach((node, i) => {
          const x = 245 + 4.6 * i, end = 231 + 10 * i;
          const bend = i === step && contact ? 7 * Math.sin(fret / 12) * Math.max(0, 1 - fret / 130) : 0;
          attr(node, 'd', `M${x} 118 Q${(x + end) / 2 + bend} 264 ${end} 419`);
        });
        break;
      }
      case 'icons':
        press(time >= betaPhraseLead ? [0, 1, 2, 3][step] : -1);
        break;
      case 'notepad': {
        const typed = Math.min(8, fraction * 9);
        find('line').forEach((node, i) => attr(node, 'width', [220, 174, 202, 186, 218, 162, 207, 135][i] * Math.max(0, Math.min(1, typed - i))));
        const lines = find('line');
        const row = Math.min(lines.length - 1, Math.floor(typed));
        const caret = find('caret')[0];
        attr(caret, 'transform', `translate(${Number(lines[row].getAttribute('width'))} ${50 * row})`);
        show(caret, Math.floor(time / 250) % 2 === 0);
        break;
      }
      case 'piano':
        press(contact ? [0, 1, 2, 1, 0][step] : -1);
        break;
      case 'reference':
        press(time >= betaPhraseLead ? [0, 1, 2, 1][step] : -1);
        break;
      case 'speech':
        find('speech')[0].textContent = 'Hello'.slice(0, time < betaPhraseLead ? 0 : step + 1);
        set('wave', 'd', betaWave.slice(0, 18).map((v, i) =>
          `M${110 + 17 * i} ${292 - v * (contact ? 0.61 : 0.18)}v${2 * v * (contact ? 0.61 : 0.18)}`).join(' '));
        break;
      case 'system':
        find('system').forEach((node, i) => {
          const progress = Math.min(1, elapsed / 1500);
          attr(node, 'width', i === 0 ? 35 + progress * 98 : 110 + progress * 64);
        });
        break;
      case 'tuner': {
        const drift = time < 1550 ? -23 * (1 - time / 1550) + 4 * Math.sin(time / 90) * (1 - time / 1550) : 0;
        set('needle', 'transform', `rotate(${drift} 256 199)`);
        break;
      }
      case 'video_player': {
        const progress = Math.max(0, Math.min(1, (time - betaPhraseLead) / 1570));
        set('head', 'x', 142 + 316 * progress);
        const playing = time >= betaPhraseLead && time < 1750;
        show(find('play')[0], !playing);
        show(find('pause')[0], playing);
        break;
      }
      case 'visualizer': {
        const level = contact ? 1 : 0.53;
        const shift = Math.floor(time / 135);
        const wave = betaWave.slice(0, 15).map((_, i) => `${154 + 14 * i},${256 + (i % 2 ? 1 : -1) * betaWave[(i + shift) % betaWave.length] * level}`);
        set('wave', 'd', `M${wave.join('L')}`);
        break;
      }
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
    for (const slide of slides) {
      const end = start + Number(slide.dataset.duration);
      if (end > elapsed || (slide.contains(platter) && end + audioTailDuration > elapsed)) {
        const betaPhrase = betaPhrases[slide.dataset.demoBetaTool];
        if (betaPhrase) {
          scheduleBetaPhrase(betaPhrase, start, elapsed, audioNow);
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
        const betaPhrase = betaPhrases[slide.dataset.demoBetaTool];
        if (betaPhrase) renderBetaMotion(slide, sceneTime, betaPhrase);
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
          const delay = betaPhrase ? 1600 : descriptionDelay;
          slide.querySelector('h1').style.visibility = sceneTime < delay ? 'visible' : 'hidden';
          description.style.opacity = String(Math.max(0, Math.min(1,
            (sceneTime - delay) / descriptionFadeDuration
          )));
        }
        const pointIcon = slide.querySelector('[data-demo-point-icon]');
        if (pointIcon) {
          const entrance = 1 - (1 - Math.min(1, sceneTime / pointTransitionDuration)) ** 3;
          const exit = Math.max(0, (sceneTime - (end - start) + pointTransitionDuration) / pointTransitionDuration) ** 3;
          pointIcon.style.transform = closingUrlHref === '/beta' || pointIcon.dataset.demoPointIcon === 'fade'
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
