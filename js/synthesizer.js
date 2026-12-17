// Render a local preview without changing the sound settings of any other tool.
(() => {
  const byId = id => document.getElementById(id);
  const rows = new Map([...document.querySelectorAll('[data-synth-preset]')].map(row => [row.dataset.synthPreset, row]));
  const fields = new Map([...document.querySelectorAll('[data-synth-param]')].map(input => [input.dataset.synthParam, input]));
  const knobs = new Map([...document.querySelectorAll('[data-synth-knob]')].map(knob => [knob.dataset.synthKnob, knob]));
  const play = byId('synth-play');
  const panel = byId('synth-panel');
  const canvas = byId('synth-waveform');
  const graph = canvas.getContext('2d');
  const storageKey = 'synthesizer.state';
  const sampleRate = 48000;
  const drumPitch = {kick:55,snare:180,hat:8000,perc:620,clap:1550,tom:86,open_hat:8100,crash:5400,ride:8900,sticks:1160,splash:8800,ride_crown:2820,snare_rim:392};
  const defaultDecay = {kick:.35,snare:.2,hat:.06,perc:.14,clap:.24,tom:.39,open_hat:.43,crash:1.36,ride:.94,sticks:.075,splash:.31,ride_crown:.62,snare_rim:.14};
  const monitorKey = 'synthesizer.monitor';
  const monitor = (() => {
    try {
      const prefs = JSON.parse(localStorage.getItem(monitorKey));
      return { loop: prefs?.loop === true, sound: prefs?.sound !== false, volume: Math.max(0, Math.min(100, Number(prefs?.volume ?? 100))) || 0 };
    } catch { return { loop: false, sound: true, volume: 100 }; }
  })();
  const displayKey = 'synthesizer.timeline';
  const display = (() => { try { return { guides: true, rulers: true, bright: false, ...JSON.parse(localStorage.getItem(displayKey)) }; } catch { return { guides: true, rulers: true, bright: false }; } })();
  const saved = (() => { try { return JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { return {}; } })();
  const edits = saved.edits && typeof saved.edits === 'object' ? saved.edits : {};
  let preset = rows.has(saved.preset) ? saved.preset : 'beat:click';
  let values, buffer, shownBuffer, pending, revision = 0, shownRevision = -1, transport = 0, engine, output, monitorGain, active, startTime, frame, timer;
  let envelopePath, waveStyle, rulerKey;
  const rulerLayout = window.PekoSvgTimeline.createRulerLayout({
    container: byId('timeline-container'),
    scrollElement: canvas.parentElement,
    cornerRuler: byId('synth-ruler-corner'),
    verticalRuler: byId('synth-level-ruler'),
    horizontalRuler: byId('synth-time-ruler'),
    button: byId('synth-rulers'),
    storageKey: 'synthesizer.rulers',
    defaultVisible: display.rulers,
    onVisibilityChange: () => { rulerKey = null; draw(); }
  });

  function defaults(id) {
    const length = Number(rows.get(id).dataset.length);
    return { pitch: 0, length, attack: 0, release: length >= 700 ? 100 : 8, brightness: 100, volume: 65 };
  }

  function normalized(key, value, fallback = defaults(preset)[key]) {
    const field = fields.get(key);
    const number = Number(value);
    return Number.isFinite(number) ? Math.max(Number(field.min), Math.min(Number(field.max), Math.round(number))) : fallback;
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify({ preset, edits })); } catch { /* May be unavailable in private browsing. */ }
  }

  function syncFields() {
    for (const [key, field] of fields) {
      field.value = values[key];
      const knob = knobs.get(key);
      const fraction = (values[key] - Number(field.min)) / (Number(field.max) - Number(field.min));
      knob.style.setProperty('--knob-angle', (-135 + fraction * 270) + 'deg');
      knob.setAttribute('aria-valuemin', field.min);
      knob.setAttribute('aria-valuemax', field.max);
      knob.setAttribute('aria-valuenow', values[key]);
      knob.setAttribute('aria-valuetext', values[key] + ' ' + field.dataset.unit);
    }
    for (const [key, row] of rows) row.setAttribute('aria-pressed', String(key === preset));
  }

  function choose(id) {
    if (!rows.has(id)) return;
    preset = id;
    const base = defaults(id);
    values = Object.fromEntries([...fields.keys()].map(key => [key, normalized(key, edits[id]?.[key] ?? base[key], base[key])]));
    syncFields();
    save();
    invalidate();
  }

  function change(key, value) {
    const next = normalized(key, value);
    if (next === values[key]) return;
    values[key] = next;
    edits[preset] = { ...values };
    syncFields();
    save();
    invalidate();
  }

  async function render(id, params) {
    const [kind, sound] = id.split(':');
    const offline = new OfflineAudioContext(1, Math.round(sampleRate * params.length / 1000), sampleRate);
    const duration = offline.length / sampleRate;
    const filter = offline.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180 * 100 ** (params.brightness / 100);
    filter.Q.value = .001;
    const shape = offline.createGain();
    const attack = Math.min(duration * .8, params.attack / 1000);
    const release = Math.min(duration - attack, params.release / 1000);
    const level = params.volume / 100;
    if (attack) {
      shape.gain.setValueAtTime(0, 0);
      shape.gain.linearRampToValueAtTime(level, attack);
    } else shape.gain.setValueAtTime(level, 0);
    shape.gain.setValueAtTime(level, duration - release);
    shape.gain.linearRampToValueAtTime(0, duration);
    if (params.brightness === 100) shape.connect(offline.destination);
    else shape.connect(filter).connect(offline.destination);

    const ratio = 2 ** (params.pitch / 12);
    if (kind === 'drum') {
      window.playDrumSound({ audioContext: offline, destinationNode: shape, voice: sound, exactStart: true,
        when: 0, frequency: drumPitch[sound] * ratio, decay: defaultDecay[sound] * params.length / defaults(id).length });
    } else if (kind === 'guitar') {
      const source = offline.createBufferSource();
      source.buffer = window.PekoGuitarSound.createStringSample(offline, 52 + params.pitch, 440, duration, sound);
      source.connect(shape);
      source.start(0);
    } else if (kind === 'beat' && sound !== 'tick') {
      window.playTransientSound({ audioContext: offline, destinationNode: shape, tone: sound, when: 0,
        gain: .65, pitchRatio: ratio, durationSec: Math.min(.5, duration) });
    } else if (kind === 'beat') {
      const tick = offline.createOscillator();
      const strike = offline.createGain();
      tick.frequency.value = 1700 * ratio;
      strike.gain.setValueAtTime(.36, 0);
      strike.gain.exponentialRampToValueAtTime(.001, Math.min(duration, .028));
      tick.connect(strike).connect(shape);
      tick.start(0);
    } else {
      window.createSustainedToneVoice({ audioContext: offline, destinationNode: shape, tone: sound,
        frequency: (kind === 'piano' ? 261.625565 : 440) * ratio, standardGain: .5, attackSec: .003 });
    }
    return offline.startRendering();
  }

  function invalidate() {
    stop();
    revision++;
    pending = null;
    buffer = null;
    updatePanel();
    if (!timer) timer = setTimeout(renderCurrent, 32);
  }

  function renderCurrent() {
    clearTimeout(timer);
    timer = null;
    if (pending) return pending;
    const ticket = revision;
    const soundId = preset;
    pending = render(soundId, { ...values }).then(result => {
      // During a continuous drag, show the newest completed waveform rather than
      // waiting for the last input event. Playback still uses only the final render.
      if (soundId === preset && ticket > shownRevision) {
        shownRevision = ticket;
        shownBuffer = result;
        envelopePath = null;
        waveStyle = null;
        draw();
      }
      if (ticket !== revision) return null;
      buffer = result;
      updatePanel();
      return result;
    }).catch(() => {
      if (ticket === revision) panel.value = 'Sound could not be rendered in this browser.';
      return null;
    });
    return pending;
  }

  function updatePanel() {
    const row = rows.get(preset);
    const lines = [row.textContent.trim() + ' (' + row.dataset.group + ')', ''];
    for (const [key, field] of fields) lines.push(knobs.get(key).getAttribute('aria-label') + ': ' + values[key] + ' ' + field.dataset.unit);
    if (buffer) {
      let peak = 0;
      for (const sample of buffer.getChannelData(0)) peak = Math.max(peak, Math.abs(sample));
      lines.push('', 'Sample rate: ' + buffer.sampleRate + ' Hz', 'Channels: ' + buffer.numberOfChannels,
        'Duration: ' + buffer.duration.toFixed(3) + ' s', 'Peak: ' + (peak ? (20 * Math.log10(peak)).toFixed(3) : '−∞') + ' dBFS');
    }
    panel.value = lines.join('\n');
  }

  function drawRulers(width, height, foreground) {
    if (!rulerLayout?.getVisible()) return;
    const duration = shownBuffer?.duration ?? values.length / 1000;
    const style = getComputedStyle(canvas);
    const color = display.bright ? foreground : (style.getPropertyValue('--grey2').trim() || foreground);
    const key = [width, height, duration, color, display.bright].join('|');
    if (key === rulerKey) return;
    rulerKey = key;
    const divisions = Math.max(2, Math.min(8, Math.floor(width / 90)));
    const ticks = [{ position: 1, label: '0 s', drawLine: false }];
    for (let i = 1; i <= divisions; i++) {
      ticks.push({
        position: width * i / divisions,
        label: (duration * i / divisions).toFixed(3) + ' s',
        labelPosition: i === divisions ? 'before' : 'after',
        drawLine: i < divisions
      });
    }
    const labels = [{ position: 1, label: '+1' }, { position: height / 2, label: '0' }, { position: height - 1, label: '−1' }];
    rulerLayout.render({
      width, height, color, bright: display.bright,
      drawHorizontal: (svg, options) => window.PekoSvgTimeline.drawHorizontalRuler(svg, { ...options, color, ticks }),
      drawVertical: (svg, options) => window.PekoSvgTimeline.drawVerticalRuler(svg, { ...options, color, labels })
    });
  }

  function draw(progress = null) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.floor(rect.width), h = Math.floor(rect.height);
    if (w < 1 || h < 1) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      envelopePath = null;
    }
    graph.setTransform(dpr, 0, 0, dpr, 0, 0);
    graph.clearRect(0, 0, w, h);
    const middle = h / 2;
    const fg = getComputedStyle(canvas).color;
    drawRulers(w, h, fg);
    graph.strokeStyle = fg;
    if (display.guides) {
      graph.globalAlpha = display.bright ? 1 : .25;
      graph.beginPath();
      graph.moveTo(0, middle);
      graph.lineTo(w, middle);
      graph.stroke();
    }
    graph.globalAlpha = 1;
    if (!shownBuffer) return;
    if (!envelopePath || waveStyle !== w + ':' + h) {
      waveStyle = w + ':' + h;
      envelopePath = new Path2D();
      const data = shownBuffer.getChannelData(0), height = Math.max(1, middle - 2);
      for (let x = 0; x < w; x++) {
        const first = Math.min(data.length - 1, Math.floor(x * data.length / w));
        const last = Math.max(first + 1, Math.floor((x + 1) * data.length / w));
        let high = data[first], low = high;
        for (let i = first + 1; i < last; i++) {
          high = Math.max(high, data[i]); low = Math.min(low, data[i]);
        }
        envelopePath.moveTo(x + .5, middle - high * height);
        envelopePath.lineTo(x + .5, middle - low * height + 1);
      }
    }
    graph.stroke(envelopePath);
    if (progress !== null) {
      const x = Math.min(w - 1, Math.max(0, w * progress));
      graph.beginPath();
      graph.moveTo(x + .5, 0); graph.lineTo(x + .5, h); graph.stroke();
    }
  }

  function setPlaying(on) {
    play.setAttribute('aria-pressed', String(on));
    play.classList.toggle('button-on', on);
    byId('synth-stop').disabled = !on;
  }

  function stop() {
    transport++;
    cancelAnimationFrame(frame);
    if (active) {
      const previous = active;
      active = null;
      previous.onended = null;
      previous.stop();
      previous.disconnect();
    }
    setPlaying(false);
    draw();
  }

  function updateGlobalSound() {
    if (output) {
      output.gain.setTargetAtTime(monitor.sound && localStorage.getItem('global.sound') !== 'false' ? 1 : 0, engine.currentTime, .01);
      monitorGain.gain.setTargetAtTime(monitor.volume / 100, engine.currentTime, .01);
    }
  }

  async function preview() {
    if (active || play.getAttribute('aria-pressed') === 'true') { stop(); return; }
    const ticket = ++transport;
    setPlaying(true);
    try {
      if (!engine) {
        engine = new (window.AudioContext || window.webkitAudioContext)();
        output = engine.createGain();
        monitorGain = engine.createGain();
        monitorGain.gain.value = monitor.volume / 100;
        output.gain.value = monitor.sound && localStorage.getItem('global.sound') !== 'false' ? 1 : 0;
        const analyser = engine.createAnalyser();
        analyser.fftSize = 2048;
        monitorGain.connect(analyser).connect(output).connect(window.getOutputDestination?.(engine) ?? engine.destination);
        window.__pekosoftMetersSource = { analyser, channelCount: 1, sampleRate: engine.sampleRate };
        updateGlobalSound();
      }
      await engine.resume();
      const sound = buffer || await renderCurrent();
      if (ticket !== transport) return;
      if (!sound) { stop(); return; }
      const source = engine.createBufferSource();
      source.buffer = sound;
      source.loop = monitor.loop;
      source.connect(monitorGain);
      active = source;
      startTime = engine.currentTime;
      source.onended = () => { if (active === source) { active = null; source.disconnect(); stop(); } };
      source.start(startTime);
      const animate = () => {
        if (active !== source) return;
        draw(((engine.currentTime - startTime) % sound.duration) / sound.duration);
        frame = requestAnimationFrame(animate);
      };
      animate();
    } catch {
      if (ticket === transport) { stop(); panel.value = 'Audio playback is not available in this browser.'; }
    }
  }

  for (const [key, field] of fields) {
    const knob = knobs.get(key);
    const shift = count => change(key, values[key] + count);
    field.addEventListener('change', () => { change(key, field.valueAsNumber); syncFields(); });
    knob.addEventListener('keydown', event => {
      const moves = { ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1, PageUp:10, PageDown:-10 };
      if (event.key in moves) { event.preventDefault(); shift(moves[event.key]); }
      if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); change(key, event.key === 'Home' ? field.min : field.max); }
    });
    knob.addEventListener('wheel', event => {
      if (document.activeElement !== knob) return;
      event.preventDefault();
      if (event.deltaY) shift(event.deltaY > 0 ? -1 : 1);
    }, { passive: false });
    knob.addEventListener('dblclick', () => change(key, defaults(preset)[key]));
    let drag;
    knob.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      knob.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, value: values[key] };
    });
    knob.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const distance = drag.y - event.clientY + event.clientX - drag.x;
      const sensitivity = (Number(field.max) - Number(field.min)) / 280;
      change(key, drag.value + Math.round(distance * sensitivity));
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) knob.addEventListener(name, () => { drag = null; });
  }

  const presetOrder = [...rows.keys()];
  for (const button of document.querySelectorAll('[data-synth-step]')) button.addEventListener('click', () => {
    const index = presetOrder.indexOf(preset);
    const step = Number(button.dataset.synthStep);
    choose(presetOrder[(index + step + presetOrder.length) % presetOrder.length]);
  });
  for (const [id, row] of rows) row.addEventListener('click', () => { if (id !== preset) choose(id); });
  for (const button of document.querySelectorAll('[data-synth-preview]')) button.addEventListener('click', () => {
    if (button.dataset.synthPreview !== preset) choose(button.dataset.synthPreview);
    preview();
  });
  for (const key of ['guides', 'bright']) {
    const button = byId('synth-' + key);
    const sync = () => {
      button.setAttribute('aria-pressed', String(Boolean(display[key])));
      button.classList.toggle('button-on', Boolean(display[key]));
    };
    button.addEventListener('click', () => {
      display[key] = !display[key];
      try { localStorage.setItem(displayKey, JSON.stringify(display)); } catch { /* Storage unavailable. */ }
      sync();
      draw(active && buffer ? (engine.currentTime - startTime) / buffer.duration : null);
    });
    sync();
  }
  byId('synth-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(panel.value);
      window.PekoStatus?.show('Sound details copied.');
    } catch {
      panel.focus();
      panel.select();
      window.PekoStatus?.show('Text selected. Copy it with your keyboard.');
    }
  });
  const monitorSlider = byId('volume-slider');
  function syncMonitor(save = false) {
    for (const key of ['loop', 'sound']) {
      const control = byId('synth-' + key);
      control.setAttribute('aria-pressed', String(monitor[key]));
      control.classList.toggle('button-on', monitor[key]);
    }
    monitorSlider.value = monitor.volume;
    if (active) active.loop = monitor.loop;
    updateGlobalSound();
    if (save) try { localStorage.setItem(monitorKey, JSON.stringify(monitor)); } catch { /* Storage unavailable. */ }
  }
  for (const key of ['loop', 'sound']) byId('synth-' + key).addEventListener('click', () => {
    monitor[key] = !monitor[key];
    syncMonitor(true);
  });
  monitorSlider.addEventListener('input', () => { monitor.volume = Number(monitorSlider.value); syncMonitor(true); });
  byId('synth-volume-down').addEventListener('click', () => { monitor.volume = Math.max(0, monitor.volume - 1); syncMonitor(true); });
  byId('synth-volume-up').addEventListener('click', () => { monitor.volume = Math.min(100, monitor.volume + 1); syncMonitor(true); });
  syncMonitor();
  play.addEventListener('click', preview);
  byId('synth-stop').addEventListener('click', stop);
  byId('synth-reset').addEventListener('click', () => { delete edits[preset]; choose(preset); });
  window.addEventListener('pekosoft:global-sound-change', updateGlobalSound);
  new ResizeObserver(() => draw()).observe(canvas);
  new MutationObserver(() => draw()).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  choose(preset);
})();
