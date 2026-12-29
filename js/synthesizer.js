// Render a local preview without changing the sound settings of any other tool.
(() => {
  const byId = id => document.getElementById(id);
  const rows = new Map([...document.querySelectorAll('[data-synth-preset]')].map(row => [row.dataset.synthPreset, row]));
  const fields = new Map([...document.querySelectorAll('[data-synth-param]')].map(input => [input.dataset.synthParam, input]));
  const knobs = new Map([...document.querySelectorAll('[data-synth-knob]')].map(knob => [knob.dataset.synthKnob, knob]));
  const play = byId('synth-play');
  const panel = byId('synth-panel');
  const canvas = byId('synth-waveform');
  const trackTargets = byId('synth-track-targets');
  let trackTargetKey = '';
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
  const multicolorKey = 'synthesizer.multicolor';
  function getMulticolor() {
    try { return (localStorage.getItem(multicolorKey) ?? localStorage.getItem('global.multicolor')) !== 'false'; }
    catch { return true; }
  }
  const display = (() => {
    let stored = {};
    try { stored = JSON.parse(localStorage.getItem(displayKey)) ?? {}; } catch { /* Use defaults. */ }
    return { guides: typeof stored.guides === 'boolean' ? stored.guides
      : (window.PekoGuides?.getModuleState('synthesizer.timeline_guides', window.PekoGuides.getGlobal()) ?? true),
      bright: window.PekoBrightGuides?.getTimelineBright() ?? false, multicolor: getMulticolor() };
  })();
  const saved = (() => { try { return JSON.parse(localStorage.getItem(storageKey)) || {}; } catch { return {}; } })();
  const generatorEdits = saved.generatorEdits && typeof saved.generatorEdits === 'object' ? saved.generatorEdits : {};
  const component = byId('synth-source-group');
  const sourceFields = byId('synth-source-fields');
  const sourceKnobs = byId('synth-source-knobs');
  let sourceGroups = [], controlSchema = '', visibleSourceIds = '', controlsSound = null;
  const edits = saved.edits && typeof saved.edits === 'object' ? saved.edits : {};
  let preset = rows.has(saved.preset) ? saved.preset : 'beat:click';
  let values, buffer, shownBuffer, pending, revision = 0, shownRevision = -1, transport = 0, engine, output, monitorGain, active, startTime, frame, timer;
  let envelopePath, waveStyle, rulerKey, navigationTarget = null;
  const thumbnailNodes = new Map([...document.querySelectorAll('[data-synth-thumbnail]')].map(node => [node.dataset.synthThumbnail, node]));
  const thumbnails = new Map(), visibleThumbnails = new Set();
  let thumbnailBusy = false;
  const previewVoices = new Map();
  const rulerLayout = window.PekoSvgTimeline.createRulerLayout({
    container: byId('timeline-container'),
    scrollElement: canvas.parentElement,
    cornerRuler: byId('synth-ruler-corner'),
    verticalRuler: byId('synth-level-ruler'),
    horizontalRuler: byId('synth-time-ruler'),
    button: byId('synth-rulers'),
    storageKey: 'synthesizer.rulers',
    defaultVisible: true,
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
    try { localStorage.setItem(storageKey, JSON.stringify({ preset, edits, generatorEdits })); } catch { /* May be unavailable in private browsing. */ }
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

  function choose(id, continuePlaying = false) {
    if (!rows.has(id)) return;
    const playing = continuePlaying && play.getAttribute('aria-pressed') === 'true';
    navigationTarget = playing ? id : null;
    preset = id;
    const base = defaults(id);
    values = Object.fromEntries([...fields.keys()].map(key => [key, normalized(key, edits[id]?.[key] ?? base[key], base[key])]));
    syncFields();
    save();
    invalidate(playing);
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

  async function render(id, params, includeTracks = true) {
    const [kind, sound] = id.split(':');
    const offline = new OfflineAudioContext(includeTracks ? 24 : 1, Math.round(sampleRate * params.length / 1000), sampleRate);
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
    const mix = offline.createGain();
    if (params.brightness === 100) shape.connect(mix);
    else shape.connect(filter).connect(mix);
    const synthesis = window.PekoSynthGraph.create(offline, mix, generatorEdits[id] ?? {});

    const ratio = 2 ** (params.pitch / 12);
    if (kind === 'drum') {
      window.playDrumSound({ audioContext: offline, destinationNode: shape, voice: sound, exactStart: true,
        when: 0, frequency: drumPitch[sound] * ratio, decay: defaultDecay[sound] * params.length / defaults(id).length });
    } else if (kind === 'guitar') {
      const source = offline.createBufferSource();
      synthesis.renameNode(source, 'String buffer');
      source.buffer = window.PekoGuitarSound.createStringSample(offline, 52 + params.pitch, 440, duration, sound, synthesis);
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
    return synthesis.render();
  }

  function invalidate(keepPlaying = false) {
    if (!keepPlaying) stop();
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
        if (navigationTarget === soundId && ticket === revision) {
          navigationTarget = null;
          if (active) replacePlayingBuffer(result.audio, true);
          else if (engine?.state === 'running' && play.getAttribute('aria-pressed') === 'true') {
            startVoice(result.audio, engine.currentTime);
            animateTransport();
          }
        } else if (active && navigationTarget === null) replacePlayingBuffer(result.audio);
        shownBuffer = { ...result, duration: result.audio.duration, soundId };
        syncTrackTargets();
        canvas.style.setProperty('--synth-track-height', ((result.tracks.length + 1) * 76) + 'px');
        envelopePath = null;
        waveStyle = null;
        draw();
      }
      if (ticket !== revision) return null;
      buffer = result.audio;
      setThumbnail(soundId, buffer, thumbnailKey(soundId));
      sourceGroups = result.groups;
      syncSources(soundId);
      updatePanel();
      return buffer;
    }).catch(() => {
      if (ticket === revision) {
        if (navigationTarget === soundId) { navigationTarget = null; if (!active) stop(); }
        panel.value = 'Sound could not be rendered in this browser.';
      }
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
      if (sourceGroups.length) lines.push('', 'Synthesis: ' + sourceGroups.map(group => group.name).join(', '));
      lines.push('', 'Sample rate: ' + buffer.sampleRate + ' Hz', 'Channels: ' + buffer.numberOfChannels,
        'Duration: ' + buffer.duration.toFixed(3) + ' s', 'Peak: ' + (peak ? (20 * Math.log10(peak)).toFixed(3) : '−∞') + ' dBFS');
    }
    panel.value = lines.join('\n');
  }

  function changeGenerator(control, value, restore = false) {
    if (controlsSound !== preset) return;
    const patch = generatorEdits[preset] ??= {};
    if (restore) delete patch[control.key];
    else {
      if (!control.choices && !Number.isFinite(value)) return;
      patch[control.key] = control.choices ? value : Math.max(control.min, Math.min(control.max, value));
    }
    control.value = patch[control.key] ?? control.original;
    save();
    invalidate(true);
  }

  function syncSources(soundId) {
    const groups = sourceGroups.filter(group => group.controls.length);
    const ids = soundId + '|' + groups.map(group => group.id).join('|');
    if (ids !== visibleSourceIds) {
      const selected = controlsSound === soundId ? component.value : '';
      visibleSourceIds = ids;
      controlsSound = soundId;
      component.replaceChildren(...groups.map(group => new Option(group.name, group.id)));
      if (groups.some(group => group.id === selected)) component.value = selected;
      controlSchema = '';
    }
    const controls = groups.find(group => group.id === component.value)?.controls ?? [];
    const schema = controls.map(control => control.key + ':' + (control.choices ?? '')).join('|');
    if (schema !== controlSchema) {
      controlSchema = schema;
      sourceFields.replaceChildren();
      sourceKnobs.replaceChildren();
      for (const [index, control] of controls.entries()) {
        const pair = document.createElement('div'), label = document.createElement('label');
        const input = document.createElement(control.choices ? 'select' : 'input');
        pair.className = 'pair';
        input.id = 'synth-generator-' + index;
        label.htmlFor = input.id;
        label.textContent = control.name + ':';
        const tooltip = control.name + (control.unit ? ' (' + control.unit + ')' : '');
        label.title = tooltip;
        const helpEntry = ['Playback rate', 'Detune', 'Buffer loop', 'Loop start', 'Loop end', 'Start time', 'Stop time'].includes(control.name)
          ? control.name : 'Component parameter';
        input.dataset.helpEntry = helpEntry;
        label.dataset.helpEntry = helpEntry;
        if (control.choices) {
          const options = [...new Set([...control.choices, control.original])];
          for (const name of options) input.add(new Option(name, name));
        } else {
          input.type = 'number';
          input.min = control.min; input.max = control.max; input.step = 'any';

        }
        const selectedControls = () => sourceGroups.find(group => group.id === component.value)?.controls ?? [];
        const current = () => selectedControls()[index];
        input.addEventListener('change', () => {
          const spec = current();
          if (!spec) return;
          changeGenerator(spec, spec.choices ? input.value : input.valueAsNumber);
          input.value = spec.value;
          updateGeneratorControls(selectedControls());
        });
        pair.append(label, input);
        sourceFields.append(pair);
        if (control.choices) continue;
        const cell = document.createElement('div'), knob = document.createElement('button'), caption = document.createElement('span');
        cell.className = 'controls-knob';
        knob.className = 'knob-control';
        knob.type = 'button';
        knob.setAttribute('role', 'slider');
        knob.setAttribute('aria-label', control.name);
        knob.setAttribute('aria-controls', input.id);
        knob.dataset.generatorIndex = index;
        knob.dataset.helpEntry = helpEntry;
        knob.title = tooltip;
        caption.title = tooltip;
        const parts = control.name.split(' · ');
        let lines = parts.length > 1 ? [parts[0], parts.slice(1).join(' · ')
          .replace('Exponential ramp', 'Exp.').replace('Linear ramp', 'Ramp').replace('time constant', 'slew')] : parts;
        if (lines.length === 1 && lines[0].length > 12 && lines[0].includes(' ')) {
          const words = lines[0].split(' ');
          const split = words.reduce((best, _, i) => i > 0 && Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length) < best[0]
            ? [Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length), i] : best, [Infinity, 1])[1];
          lines = [words.slice(0, split).join(' '), words.slice(split).join(' ')];
        }
        caption.classList.add('synth-knob-caption');
        caption.style.setProperty('--caption-chars', Math.max(...lines.map(line => line.length)));
        for (const line of lines) {
          const lineElement = document.createElement('span');
          lineElement.textContent = line;
          caption.append(lineElement);
        }
        const apply = (delta, initial, restore = false) => {
          const spec = current();
          if (!spec) return;
          changeGenerator(spec, initial + delta, restore);
          input.value = spec.value;
          syncGeneratorKnob(knob, spec);
        };
        knob.addEventListener('keydown', event => {
          const spec = current();
          const steps = { ArrowUp:1, ArrowRight:1, ArrowDown:-1, ArrowLeft:-1, PageUp:10, PageDown:-10 };
          if (!spec || !(event.key in steps)) return;
          event.preventDefault();
          apply(steps[event.key] * spec.step, spec.value);
        });
        knob.addEventListener('dblclick', () => apply(0, 0, true));
        let drag;
        knob.addEventListener('pointerdown', event => {
          if (event.button !== 0) return;
          const spec = current();
          if (!spec) return;
          knob.setPointerCapture(event.pointerId);
          drag = { id: event.pointerId, x: event.clientX, y: event.clientY, value: spec.value };
        });
        knob.addEventListener('pointermove', event => {
          const spec = current();
          if (!spec || drag?.id !== event.pointerId) return;
          const distance = (drag.y - event.clientY + event.clientX - drag.x) * (spec.max - spec.min) / 300;
          apply(Math.round(distance / spec.step) * spec.step, drag.value);
        });
        for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) knob.addEventListener(name, () => { drag = null; });
        cell.append(knob, caption);
        sourceKnobs.append(cell);
      }
    }
    updateGeneratorControls(controls);
    syncSelectedTrack();
  }

  function syncGeneratorKnob(knob, spec) {
    const fraction = Math.max(0, Math.min(1, (spec.value - spec.min) / (spec.max - spec.min)));
    knob.style.setProperty('--knob-angle', (-135 + fraction * 270) + 'deg');
    knob.setAttribute('aria-valuemin', spec.min);
    knob.setAttribute('aria-valuemax', spec.max);
    knob.setAttribute('aria-valuenow', spec.value);
    knob.setAttribute('aria-valuetext', spec.value + (spec.unit ? ' ' + spec.unit : ''));
  }

  function updateGeneratorControls(controls) {
    const inputs = sourceFields.querySelectorAll('input, select');
    controls.forEach((spec, index) => {
      if (document.activeElement !== inputs[index]) inputs[index].value = spec.value;
    });
    for (const knob of sourceKnobs.querySelectorAll('[data-generator-index]')) syncGeneratorKnob(knob, controls[Number(knob.dataset.generatorIndex)]);
  }

  component.addEventListener('change', () => syncSources(preset));
  byId('synth-reset-component').addEventListener('click', () => {
    if (controlsSound !== preset) return;
    const group = sourceGroups.find(item => item.id === component.value);
    if (!group || !generatorEdits[preset]) return;
    for (const control of group.controls) delete generatorEdits[preset][control.key];
    save();
    invalidate(true);
  });

  function syncSelectedTrack() {
    for (const button of trackTargets.querySelectorAll('[data-synth-track]')) {
      button.setAttribute('aria-pressed', String(shownBuffer?.soundId === preset && button.dataset.synthTrack === component.value));
    }
  }

  function syncTrackTargets() {
    const tracks = shownBuffer?.tracks ?? [];
    const key = JSON.stringify(tracks.map(track => [track.name, track.component]));
    if (key !== trackTargetKey) {
      trackTargetKey = key;
      const items = [document.createElement('span')]; // Mix has no single underlying component.
      for (const track of tracks) {
        if (!track.component) { items.push(document.createElement('span')); continue; }
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.synthTrack = track.component;
        button.title = 'Edit ' + track.name + ' in Instrument';
        button.setAttribute('aria-label', button.title);
        items.push(button);
      }
      trackTargets.replaceChildren(...items);
    }
    syncSelectedTrack();
  }

  trackTargets.addEventListener('click', event => {
    const id = event.target.closest('[data-synth-track]')?.dataset.synthTrack;
    if (!id || shownBuffer?.soundId !== preset || controlsSound !== preset || !sourceGroups.some(group => group.id === id)) return;
    component.value = id;
    syncSources(preset);
    const instrument = byId('tool-container');
    if (instrument.classList.contains('hidden')) byId('tool-toggle-toc-button')?.click();
    // Reveal the actual editing fields without changing playback or the sound.
    const bounds = instrument.getBoundingClientRect();
    const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
    if (bounds.bottom <= 64 || bounds.top >= viewportHeight - 48) {
      instrument.scrollIntoView({ block: 'start' });
    }
  });

  function syncVerticalRuler() {
    byId('synth-level-ruler').style.transform = 'translateY(' + (-canvas.parentElement.scrollTop) + 'px)';
  }

  function drawRulers(width, height, foreground) {
    if (!rulerLayout?.getVisible()) return;
    const duration = shownBuffer?.duration ?? values.length / 1000;
    const style = getComputedStyle(canvas);
    const color = display.bright ? foreground : (style.getPropertyValue('--grey2').trim() || foreground);
    const key = [width, height, duration, color, display.bright, shownBuffer?.tracks.length].join('|');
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
    const laneCount = (shownBuffer?.tracks.length ?? 0) + 1;
    const laneHeight = height / laneCount;
    const labels = Array.from({ length: laneCount }, (_, lane) => {
      const top = lane * laneHeight, labelHeight = laneCount > 1 ? 15 : 0;
      return [{ position: top + labelHeight + 2, label: '+1' }, { position: top + (laneHeight + labelHeight) / 2, label: '0' },
        { position: top + laneHeight - 4, label: '−1' }];
    }).flat();
    byId('synth-level-ruler').style.height = height + 'px';
    syncVerticalRuler();
    rulerLayout.render({
      width, height, color, bright: display.bright,
      drawHorizontal: (svg, options) => window.PekoSvgTimeline.drawHorizontalRuler(svg, { ...options, color, ticks }),
      drawVertical: (svg, options) => window.PekoSvgTimeline.drawVerticalRuler(svg, { ...options, color, labels })
    });
  }

  function thumbnailKey(id) {
    return JSON.stringify([edits[id] ?? {}, generatorEdits[id] ?? {}]);
  }

  function setThumbnail(id, audio, key) {
    thumbnails.set(id, { audio, key, path: null });
    drawThumbnail(id);
  }

  function drawThumbnail(id) {
    const node = thumbnailNodes.get(id);
    const item = thumbnails.get(id);
    if (!node || !item?.audio) return;
    const width = Math.floor(node.clientWidth), height = Math.floor(node.clientHeight);
    if (!width || !height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    node.width = Math.round(width * dpr);
    node.height = Math.round(height * dpr);
    const ctx = node.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!item.path || item.width !== width || item.height !== height) {
      item.width = width; item.height = height;
      item.path = window.PekoSynthWaveforms.paths(item.audio.getChannelData(0), width, height / 2, height / 2 - 1, item.audio.sampleRate);
    }
    window.PekoSynthWaveforms.draw(ctx, item.path, getComputedStyle(node), display.multicolor);
  }

  function drawThumbnails() { for (const id of visibleThumbnails) drawThumbnail(id); }

  async function queueThumbnails() {
    if (thumbnailBusy) return;
    const id = [...visibleThumbnails].find(key => thumbnails.get(key)?.key !== thumbnailKey(key) && !(key === preset && !buffer));
    if (!id) return;
    const signature = thumbnailKey(id);
    thumbnailBusy = true;
    const params = Object.fromEntries(Object.entries(defaults(id)).map(([key, value]) => [key, normalized(key, edits[id]?.[key] ?? value, value)]));
    try {
      const preview = await render(id, params, false);
      if (signature === thumbnailKey(id)) setThumbnail(id, preview.audio, signature);
    } catch {
      // Do not retry a preset with invalid settings on every idle pass.
      if (signature === thumbnailKey(id)) thumbnails.set(id, { key: signature, audio: null });
    } finally {
      thumbnailBusy = false;
      setTimeout(queueThumbnails, 28);
    }
  }

  const thumbnailObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const id = entry.target.dataset.synthThumbnail;
      if (entry.isIntersecting) { visibleThumbnails.add(id); drawThumbnail(id); }
      else visibleThumbnails.delete(id);
    }
    queueThumbnails();
  });
  const thumbnailResize = new ResizeObserver(entries => {
    for (const entry of entries) drawThumbnail(entry.target.dataset.synthThumbnail);
  });
  for (const node of thumbnailNodes.values()) {
    thumbnailObserver.observe(node);
    thumbnailResize.observe(node);
  }

  function draw(progress = null) {
    const rect = canvas.getBoundingClientRect();
    const w = Math.floor(rect.width), h = Math.floor(rect.height);
    if (w < 1 || h < 1) return;
    if (trackTargets.style.height !== h + 'px') trackTargets.style.height = h + 'px';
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
    if (display.guides && !shownBuffer?.tracks.length) {
      graph.globalAlpha = display.bright ? 1 : .25;
      graph.beginPath();
      graph.moveTo(0, middle);
      graph.lineTo(w, middle);
      graph.stroke();
    }
    graph.globalAlpha = 1;
    if (!shownBuffer) return;
    const lanes = [{ name: 'Mix', samples: shownBuffer.audio.getChannelData(0) }, ...shownBuffer.tracks];
    const laneHeight = h / lanes.length;
    const labelHeight = lanes.length > 1 ? 15 : 0;
    if (!envelopePath || waveStyle !== w + ':' + h) {
      waveStyle = w + ':' + h;
      const height = Math.max(1, (laneHeight - labelHeight) / 2 - 2);
      envelopePath = lanes.map(({ samples }, lane) => {
        const center = lane * laneHeight + (laneHeight + labelHeight) / 2;
        return window.PekoSynthWaveforms.paths(samples, w, center, height, sampleRate);
      });
    }
    if (lanes.length > 1) {
      graph.strokeStyle = fg;
      graph.globalAlpha = display.bright ? 1 : .24;
      graph.fillStyle = fg;
      graph.font = '12px Arial';
      for (let lane = 0; lane < lanes.length; lane++) {
        const top = lane * laneHeight;
        graph.beginPath();
        if (lane) { graph.moveTo(0, top); graph.lineTo(w, top); }
        if (display.guides) {
          const y = top + (laneHeight + labelHeight) / 2;
          graph.moveTo(0, y); graph.lineTo(w, y);
        }
        graph.stroke();
        graph.globalAlpha = 1;
        graph.fillText(lanes[lane].name, 6, top + 12);
        graph.globalAlpha = display.bright ? 1 : .24;
      }
      graph.globalAlpha = 1;
    }
    const style = getComputedStyle(canvas);
    for (const plot of envelopePath) window.PekoSynthWaveforms.draw(graph, plot, style, display.multicolor);
    if (progress !== null) {
      graph.strokeStyle = fg;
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

  function releaseVoice(source) {
    const gain = previewVoices.get(source);
    if (!gain) return;
    previewVoices.delete(source);
    source.disconnect();
    gain.disconnect();
  }

  function stop() {
    transport++;
    navigationTarget = null;
    cancelAnimationFrame(frame);
    active = null;
    for (const source of previewVoices.keys()) {
      source.onended = null;
      source.stop();
      releaseVoice(source);
    }
    setPlaying(false);
    draw();
  }

  function playPosition(now = engine.currentTime) {
    return active ? Math.max(0, now - startTime) % active.buffer.duration : 0;
  }

  function startVoice(sound, now, offset = 0, fade = 0) {
    const source = engine.createBufferSource();
    const gain = engine.createGain();
    source.buffer = sound;
    source.loop = monitor.loop;
    gain.gain.setValueAtTime(fade ? 0 : 1, now);
    if (fade) gain.gain.linearRampToValueAtTime(1, now + fade);
    source.connect(gain).connect(monitorGain);
    source.onended = () => {
      releaseVoice(source);
      if (active === source) {
        if (navigationTarget !== null) active = null;
        else stop();
      }
    };
    source.start(now, offset);
    previewVoices.set(source, gain);
    active = source;
    startTime = now - offset;
  }

  function replacePlayingBuffer(sound, restart = false) {
    const previous = active;
    const previousGain = previewVoices.get(previous);
    const now = engine.currentTime;
    const position = playPosition(now);
    const offset = restart ? 0 : monitor.loop ? position % sound.duration : position;
    const fade = monitor.loop ? .012 : Math.min(.012, (previous.buffer.duration - position) / 2, (sound.duration - offset) / 2);
    // Let a one-shot that is already ending finish instead of replaying its attack.
    if (!previousGain) return;
    if (fade < .001) {
      if (restart) { startVoice(sound, now); previous.stop(now); }
      return;
    }
    startVoice(sound, now, offset, fade);
    const envelope = previousGain.gain;
    if (typeof envelope.cancelAndHoldAtTime === 'function') envelope.cancelAndHoldAtTime(now);
    else {
      const level = envelope.value;
      envelope.cancelScheduledValues(now);
      envelope.setValueAtTime(level, now);
    }
    envelope.linearRampToValueAtTime(0, now + fade);
    previous.stop(now + fade);
  }

  function animateTransport() {
    cancelAnimationFrame(frame);
    const animate = () => {
      if (!active) return;
      draw(playPosition() / active.buffer.duration);
      frame = requestAnimationFrame(animate);
    };
    animate();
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
      let renderRevision, sound;
      do {
        renderRevision = revision;
        sound = buffer || await renderCurrent();
        if (ticket !== transport) return;
      } while (!sound && renderRevision !== revision);
      if (!sound) { stop(); return; }
      if (!active) { startVoice(sound, engine.currentTime); animateTransport(); }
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

  byId('synth-export-playlist').addEventListener('click', () => {
    const sounds = [...rows].map(([id, row]) => ({
      id,
      name: row.textContent.trim(),
      group: row.dataset.group,
      settings: Object.fromEntries(Object.entries(defaults(id)).map(([key, value]) =>
        [key, normalized(key, edits[id]?.[key] ?? value, value)])),
      generatorEdits: generatorEdits[id] ?? {}
    }));
    const json = JSON.stringify({ format: 'pekosoft-synthesizer-playlist', version: 1, sounds }, null, 2) + '\n';
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pekosoft-synthesizer-playlist.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    window.PekoStatus?.show('Playlist export ready.');
  });
  const presetOrder = [...rows.keys()];
  for (const button of document.querySelectorAll('[data-synth-step]')) button.addEventListener('click', () => {
    const index = presetOrder.indexOf(preset);
    const step = Number(button.dataset.synthStep);
    const next = presetOrder[(index + step + presetOrder.length) % presetOrder.length];
    choose(next, true);

  });
  for (const [id, row] of rows) row.addEventListener('click', () => { if (id !== preset) choose(id); });
  for (const button of document.querySelectorAll('[data-synth-preview]')) button.addEventListener('click', () => {
    if (button.dataset.synthPreview !== preset) choose(button.dataset.synthPreview);
    preview();
  });
  const redrawTimeline = () => draw(active ? playPosition() / active.buffer.duration : null);
  const guidesButton = byId('synth-guides');
  const multicolorButton = byId('synth-multicolor');
  function syncDisplayButton(button, enabled) {
    button.setAttribute('aria-pressed', String(enabled));
    button.classList.toggle('button-on', enabled);
  }

  syncDisplayButton(guidesButton, display.guides);
  guidesButton.addEventListener('click', () => {
    display.guides = !display.guides;
    try { localStorage.setItem(displayKey, JSON.stringify({ guides: display.guides })); } catch { /* Storage unavailable. */ }
    syncDisplayButton(guidesButton, display.guides);
    redrawTimeline();
  });
  window.PekoGuides?.syncPageRegistry();

  function applyMulticolor(enabled) {
    display.multicolor = enabled;
    syncDisplayButton(multicolorButton, enabled);
    redrawTimeline();
    drawThumbnails();
  }

  syncDisplayButton(multicolorButton, display.multicolor);
  multicolorButton.addEventListener('click', () => {
    const enabled = !display.multicolor;
    try { localStorage.setItem(multicolorKey, String(enabled)); } catch { /* Storage unavailable. */ }
    applyMulticolor(enabled);
  });

  window.addEventListener('pekosoft:timeline-bright-change', event => {
    display.bright = Boolean(event.detail?.enabled);
    redrawTimeline();
  });
  window.addEventListener('pekosoft:multicolor-global-change', event => applyMulticolor(Boolean(event.detail?.enabled)));
  window.addEventListener('storage', event => {
    if (event.key === 'global.multicolor' || event.key === multicolorKey) applyMulticolor(getMulticolor());
  });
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
  byId('synth-reset').addEventListener('click', () => { delete edits[preset]; delete generatorEdits[preset]; choose(preset); });
  window.addEventListener('pekosoft:global-sound-change', updateGlobalSound);
  new ResizeObserver(() => draw()).observe(canvas);
  canvas.parentElement.addEventListener('scroll', syncVerticalRuler, { passive: true });
  new MutationObserver(() => { draw(); drawThumbnails(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  choose(preset);
})();
