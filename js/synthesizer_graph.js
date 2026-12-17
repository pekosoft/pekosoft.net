// Capture the native Web Audio recipe in Synthesizer's private offline context.
(() => {
  const waveformTypes = ['sine', 'triangle', 'sawtooth', 'square'];
  const filterTypes = ['lowpass', 'highpass', 'bandpass', 'lowshelf', 'highshelf', 'peaking', 'notch', 'allpass'];

  function create(context, mix, edits) {
    const groups = [];
    const tracks = [];
    const counts = {};
    const instrumented = new WeakMap();

    function group(id, name) {
      const result = { id, name, controls: new Map() };
      groups.push(result);
      return result;
    }

    function setting(owner, id, name, original, min, max, step, unit = '', choices = null) {
      if (typeof original !== 'string' && !Number.isFinite(original)) return original;
      const key = owner.id + ':' + id;
      const edited = edits[key];
      let value = original;
      if (choices) value = choices.includes(edited) ? edited : original;
      else if (typeof edited === 'number' && Number.isFinite(edited)) value = Math.max(min, Math.min(max, edited));
      owner.controls.set(key, { key, name, original, value, min, max, step, unit, choices });
      return value;
    }

    const specs = {
      frequency: ['Frequency', 0, Math.min(24000, context.sampleRate / 2), 1, 'Hz'],
      detune: ['Detune', -2400, 2400, 1, '¢'],
      gain: ['Gain', -24, 24, .001, ''],
      Q: ['Resonance (Q)', .00001, 40, .01, ''],
      playbackRate: ['Playback rate', .01, 8, .01, '×'],
      pan: ['Pan', -1, 1, .01, ''],
    };

    function propertyDescriptor(object, name) {
      for (let node = object; node; node = Object.getPrototypeOf(node)) {
        const descriptor = Object.getOwnPropertyDescriptor(node, name);
        if (descriptor) return descriptor;
      }
      return null;
    }

    function watchParam(param, name, owner) {
      if (!param) return;
      const [label, min, max, step, unit] = specs[name];
      const descriptor = propertyDescriptor(param, 'value');
      const value = original => setting(owner, name, label, original, min, max, step, unit);
      if (descriptor?.get && descriptor.set) {
        const initialValue = value(descriptor.get.call(param));
        descriptor.set.call(param, initialValue);
        Object.defineProperty(param, 'value', {
          configurable: true,
          get: () => descriptor.get.call(param),
          set: original => descriptor.set.call(param, value(original))
        });
      }

      let event = 0;
      const names = {
        setValueAtTime: 'Set', linearRampToValueAtTime: 'Linear ramp',
        exponentialRampToValueAtTime: 'Exponential ramp', setTargetAtTime: 'Target',
        setValueCurveAtTime: 'Curve'
      };
      for (const [method, title] of Object.entries(names)) {
        if (typeof param[method] !== 'function') continue;
        const native = param[method].bind(param);
        param[method] = (original, time, extra) => {
          const number = ++event;
          const id = name + '.' + number;
          const namePrefix = label + ' · ' + title + ' ' + number;
          const at = setting(owner, id + '.time', namePrefix + ' time', time * 1000, 0, 6000, .1, 'ms') / 1000;
          if (method === 'setValueAtTime' && at <= .001) {
            // An initial scheduled value supersedes the native default.
            owner.controls.delete(owner.id + ':' + name);
          }
          if (method === 'setValueCurveAtTime') {
            const curve = Float32Array.from(original);
            for (let i = 0; i < curve.length; i++) curve[i] = setting(owner, id + '.' + i, namePrefix + ' point ' + (i + 1), curve[i], min, max, step, unit);
            const length = setting(owner, id + '.length', namePrefix + ' length', extra * 1000, .01, 6000, .1, 'ms') / 1000;
            return native(curve, at, length);
          }
          const exponential = method === 'exponentialRampToValueAtTime';
          const from = setting(owner, id + '.value', namePrefix, original, exponential ? Math.max(.00001, min) : min, max, step, unit);
          if (method === 'setTargetAtTime') {
            const rate = setting(owner, id + '.rate', namePrefix + ' time constant', extra * 1000, .01, 6000, .1, 'ms') / 1000;
            return native(from, at, rate);
          }
          return native(from, at);
        };
      }
    }

    function watchType(node, owner, label, choices) {
      const descriptor = propertyDescriptor(node, 'type');
      if (!descriptor?.get || !descriptor.set) return;
      const apply = original => setting(owner, 'type', label, original, 0, 0, 0, '', choices);
      descriptor.set.call(node, apply(descriptor.get.call(node)));
      Object.defineProperty(node, 'type', {
        configurable: true,
        get: () => descriptor.get.call(node),
        set: original => descriptor.set.call(node, apply(original))
      });
      if (typeof node.setPeriodicWave === 'function') {
        const native = node.setPeriodicWave.bind(node);
        node.setPeriodicWave = periodicWave => {
          const choice = apply('custom');
          if (choice === 'custom') return native(periodicWave);
          descriptor.set.call(node, choice);
        };
      }
    }

    function wrapFactory(method, title, params, options = {}) {
      if (typeof context[method] !== 'function') return;
      const native = context[method].bind(context);
      context[method] = (...args) => {
        const node = native(...args);
        const number = counts[method] = (counts[method] || 0) + 1;
        const owner = group(method + '.' + number, title + ' ' + number);
        instrumented.set(node, owner);
        for (const name of params) watchParam(node[name], name, owner);
        if (options.types) watchType(node, owner, options.types === waveformTypes ? 'Waveform' : 'Filter type', options.types);
        if (options.source || options.track) tracks.push({ node, name: owner.name, component: owner.id });
        if (options.source) {
          if (options.buffer) {
            for (const property of ['loop', 'loopStart', 'loopEnd']) {
              const descriptor = propertyDescriptor(node, property);
              if (!descriptor?.get || !descriptor.set) continue;
              const isLoop = property === 'loop';
              const labels = { loop: 'Buffer loop', loopStart: 'Loop start', loopEnd: 'Loop end' };
              const apply = original => isLoop
                ? setting(owner, property, labels[property], original ? 'On' : 'Off', 0, 0, 0, '', ['Off', 'On']) === 'On'
                : setting(owner, property, labels[property], original * 1000, 0, 6000, .1, 'ms') / 1000;
              descriptor.set.call(node, apply(descriptor.get.call(node)));
              Object.defineProperty(node, property, {
                configurable: true,
                get: () => descriptor.get.call(node),
                set: original => descriptor.set.call(node, apply(original))
              });
            }
          }
          for (const methodName of ['start', 'stop']) {
            const schedule = node[methodName].bind(node);
            node[methodName] = (when = 0, offset, duration) => {
              const time = setting(owner, methodName, methodName === 'start' ? 'Start time' : 'Stop time', when * 1000, 0, 6000, .1, 'ms') / 1000;
              if (methodName !== 'start' || !options.buffer || offset === undefined) return schedule(time);
              const skip = setting(owner, 'offset', 'Buffer offset', offset * 1000, 0, 6000, .1, 'ms') / 1000;
              return duration === undefined ? schedule(time, skip) : schedule(time, skip, setting(owner, 'duration', 'Buffer duration', duration * 1000, .01, 6000, .1, 'ms') / 1000);
            };
          }
        }
        return node;
      };
    }

    const merger = context.createChannelMerger(context.destination.channelCount);
    mix.connect(merger, 0, 0);
    merger.connect(context.destination);
    wrapFactory('createOscillator', 'Oscillator', ['frequency', 'detune'], { source: true, types: waveformTypes });
    wrapFactory('createBufferSource', 'Noise source', ['playbackRate', 'detune'], { source: true, buffer: true });
    wrapFactory('createGain', 'Gain / envelope', ['gain']);
    wrapFactory('createBiquadFilter', 'Filter', ['frequency', 'detune', 'Q', 'gain'], { types: filterTypes, track: true });
    wrapFactory('createStereoPanner', 'Stereo panner', ['pan']);
    const createWave = context.createPeriodicWave.bind(context);
    context.createPeriodicWave = (real, imag, opts) => {
      const n = counts.wave = (counts.wave || 0) + 1;
      const owner = group('wave.' + n, 'Harmonics ' + n);
      const amplitudes = (coefficients, phase) => Float32Array.from(coefficients, (value, i) =>
        i === 0 ? value : setting(owner, phase + '.' + i, phase + ' harmonic ' + i, value, -2, 2, .01));
      return createWave(amplitudes(real, 'Cosine'), amplitudes(imag, 'Sine'), opts);
    };

    function hideNode(node) {
      const found = instrumented.get(node);
      if (found) groups.splice(groups.indexOf(found), 1);
    }

    return {
      group, setting, hideNode, captureTracks: context.destination.channelCount > 1,
      renameNode(node, name) {
        const owner = instrumented.get(node);
        if (owner) owner.name = name;
        const track = tracks.find(track => track.node === node);
        if (track) track.name = name;
      },
      addSampleTrack(name, samples, component) { tracks.push({ name, samples, component }); },
      async render() {
        let count = 1;
        for (const track of tracks) {
          if (track.node && count < context.destination.channelCount) {
            track.channel = count++;
            track.node.connect(merger, 0, track.channel);
          }
        }
        const rendered = await context.startRendering();
        const mono = context.createBuffer(1, rendered.length, rendered.sampleRate);
        mono.copyToChannel(rendered.getChannelData(0), 0);
        const lanes = tracks.map(track => ({
          name: track.name,
          component: track.component,
          samples: track.samples ?? (track.channel ? rendered.getChannelData(track.channel) : null)
        })).filter(track => track.samples);
        return { audio: mono, tracks: lanes, groups: groups.map(owner => ({ ...owner, controls: [...owner.controls.values()] })) };
      }
    };
  }

  window.PekoSynthGraph = { create };
})();
