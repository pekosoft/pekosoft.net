(() => {
  'use strict';
  const TAU = 2 * Math.PI;
  const mod1 = v => ((v % 1) + 1) % 1;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  function rng(seed) {
    return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  }
  // Positions are fixed in record space. The same angular pattern is reused
  // at every size and speed. Every dot corresponds to a short noise transient.
  function makeDust() {
    const random = rng(0x729012ab);
    return Array.from({ length: 96 }, () => {
      const phase = random(), radius = Math.sqrt(0.23 ** 2 + random() * (0.475 ** 2 - 0.23 ** 2));
      const strength = 0.35 + 0.65 * random() ** 2;
      return { phase, x: 0.5 + Math.cos(-TAU * phase) * radius,
        y: 0.5 + Math.sin(-TAU * phase) * radius, strength, seed: Math.floor(random() * 4294967296) };
    });
  }
  function countForAmount(amount) {
    return amount > 0 ? Math.min(96, Math.ceil(amount / 12.5) * 12) : 0;
  }
  function makeRevolution(sampleRate, dots) {
    const samples = new Float32Array(sampleRate);
    for (const dot of dots) {
      const random = rng(dot.seed);
      const start = Math.floor(dot.phase * sampleRate);
      // A brief decaying, high-pass-shaped noise burst; not a tone or sample.
      const length = Math.floor(sampleRate * (0.0011 + dot.strength * 0.004));
      let previous = 0, smoothed = 0;
      for (let n = 0; n < length; n++) {
        const noise = random() * 2 - 1;
        smoothed += 0.38 * (noise - smoothed);
        const high = smoothed - previous;
        previous = smoothed;
        const envelope = Math.min(1, n / 3) * Math.exp(-6 * n / length);
        samples[(start + n) % samples.length] += high * envelope * dot.strength * 0.27;
      }
    }
    return samples.map(v => clamp(v, -0.4, 0.4));
  }
  function create({ knob, dust, getState, getAudio, storage }) {
    const dots = makeDust();
    let amount = 0, visibleCount = -1, current = null;
    const buffers = new Map();
    let recordSize = 12;
    function updateDust() {
      const count = countForAmount(amount);
      dust.toggleAttribute('hidden', !count || !recordSize);
      if (count === visibleCount) return;
      visibleCount = count;
      dust.replaceChildren(...dots.slice(0, count).map(dot => {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        const size = 0.002 + 0.002 * dot.strength;
        circle.setAttribute('cx', dot.x);
        circle.setAttribute('cy', dot.y);
        circle.setAttribute('r', size / 2);
        return circle;
      }));
    }
    function stop() {
      if (!current) return;
      const { source, gain, audio } = current;
      current = null;
      const now = audio.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, 0.002);
      source.stop(now + 0.012);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
    }
    function bufferFor(audio, count, direction) {
      const key = audio.sampleRate + ':' + count + ':' + direction;
      if (buffers.has(key)) return buffers.get(key);
      const samples = makeRevolution(audio.sampleRate, dots.slice(0, count));
      if (direction < 0) samples.reverse();
      const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
      buffer.getChannelData(0).set(samples);
      buffers.set(key, buffer);
      return buffer;
    }
    function tick() {
      const state = getState();
      const count = countForAmount(amount);
      const rpm = state.rpm;
      if (!count || !recordSize || !Number.isFinite(rpm) || Math.abs(rpm) < 0.5) { stop(); return; }
      const { audio, destination } = getAudio();
      if (!audio || !destination || audio.state !== 'running') { stop(); return; }
      const now = audio.currentTime, direction = Math.sign(rpm), rate = Math.abs(rpm) / 60;
      const phase = mod1(state.angle / 360 * direction);
      const amplitude = amount / 100;
      // Re-anchor on a direction or density change; correct major drift without
      // restarting the loop on ordinary motor frames.
      let drift = 0;
      if (current) {
        current.phase = mod1(current.phase + (now - current.time) * current.rate);
        current.time = now;
        drift = Math.abs(mod1(current.phase - phase + 0.5) - 0.5);
      }
      if (!current || current.direction !== direction || current.count !== count || drift > 0.075) {
        stop();
        const source = audio.createBufferSource(), gain = audio.createGain();
        source.buffer = bufferFor(audio, count, direction);
        source.loop = true;
        source.playbackRate.value = rate;
        gain.gain.value = 0;
        source.connect(gain).connect(destination);
        gain.gain.setTargetAtTime(amplitude, now, 0.008);
        source.start(now, phase);
        current = { source, gain, direction, count, rate, phase, time: now, audio, amplitude };
      } else {
        if (Math.abs(current.rate - rate) > 0.00001) {
          current.source.playbackRate.setValueAtTime(rate, now);
          current.rate = rate;
        }
        if (current.amplitude !== amplitude) {
          current.gain.gain.setTargetAtTime(amplitude, now, 0.008);
          current.amplitude = amplitude;
        }
      }
    }
    function setAmount(value, persist = true) {
      amount = clamp(Math.round(Number(value) || 0), 0, 100);
      knob.style.setProperty('--knob-angle', (-135 + amount * 2.7) + 'deg');
      knob.setAttribute('aria-valuenow', String(amount));
      knob.setAttribute('aria-valuetext', amount ? amount + '%' : 'Off');
      knob.title = amount ? 'Crackle: ' + amount + '%' : 'Crackle: Off';
      updateDust();
      tick();
      if (persist) { try { storage.setItem('turntable.crackle', String(amount)); } catch (_) { /* Keep playing when storage is full. */ } }
    }
    function setRecordSize(size) { recordSize = size; updateDust(); if (!size) stop(); }
    const bind = () => window.bindKnobControl?.(knob, {
      get: () => amount, nudge: step => setAmount(amount + step),
      drag: (initial, distance) => setAmount(initial + distance * 0.5),
      home: () => setAmount(0), end: () => setAmount(100), reset: () => setAmount(0)
    });
    if (typeof window.bindKnobControl === 'function') bind();
    else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind, { once: true });
    let savedAmount = 0; try { savedAmount = storage.getItem('turntable.crackle'); } catch (_) {}
    setAmount(savedAmount, false);
    return { tick, stop, setAmount, setRecordSize };
  }
  const api = { makeDust, countForAmount, makeRevolution, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.PekoTurntableCrackle = api;
})();
