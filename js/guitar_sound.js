// Shared acoustic/electric string rendering for Guitar and the Beta promo.
(() => {
  const defaultChordFrets = Object.freeze([0, 1, 0, 2, 3, -1]);

  function getPerformanceStringDuration(sustain) {
    return sustain + Math.min(.6, sustain * .4);
  }

  function createStringSample(context, midi, a4, duration, soundType, inspect = null, { smoothRelease = false } = {}) {
    const frequency = a4 * 2 ** ((midi - 69) / 12);
    const originalProfile = {
      acoustic: { harmonics: 10, position: .18, falloff: 1.5, decay: 2.1, damping: .65, attack: .003 },
      classical: { harmonics: 7, position: .24, falloff: 2.0, decay: 2.5, damping: .85, attack: .008 },
      electric: { harmonics: 14, position: .09, falloff: 1.2, decay: 1.3, damping: .32, attack: .002 },
      fuzz: { harmonics: 10, position: .14, falloff: 1.25, decay: 1.1, damping: .4, attack: .004 }
    }[soundType];
    const shape = inspect?.group('string', 'String model');
    const control = (owner, id, label, value, min, max, step, unit) =>
      inspect ? inspect.setting(owner, id, label, value, min, max, step, unit) : value;
    const profile = inspect ? {
      harmonics: Math.round(control(shape, 'count', 'Harmonics', originalProfile.harmonics, 1, 16, 1)),
      position: control(shape, 'position', 'Pluck position', originalProfile.position, .01, .99, .01),
      falloff: control(shape, 'falloff', 'Harmonic falloff', originalProfile.falloff, .05, 4, .01),
      decay: control(shape, 'decay', 'String decay', originalProfile.decay, .05, 8, .01),
      damping: control(shape, 'damping', 'Harmonic damping', originalProfile.damping, 0, 3, .01),
      attack: control(shape, 'attack', 'Pluck attack', originalProfile.attack * 1000, .1, 120, .1, 'ms') / 1000
    } : originalProfile;
    const endFade = control(shape, 'fade', 'End fade', 30, .1, 300, .1, 'ms') / 1000;
    const sampleDuration = smoothRelease ? getPerformanceStringDuration(duration) : duration;
    const sample = context.createBuffer(1, Math.ceil(context.sampleRate * sampleDuration), context.sampleRate);
    const data = sample.getChannelData(0);
    const releaseSeconds = Math.min(.85, duration * .55);
    const releaseFloor = Math.exp(-7);
    const lastSampleTime = (data.length - 1) / context.sampleRate;
    const harmonics = Math.min(profile.harmonics, Math.floor(context.sampleRate / (2 * frequency)));
    const angular = 2 * Math.PI * frequency / context.sampleRate;
    // Advance each damped oscillator by recurrence rather than recalculating sine
    // and exponential for every sample. The timbre and decay remain unchanged.
    for (let h = 1; h <= harmonics; h++) {
      const owner = inspect?.group('partial.' + h, 'Harmonic ' + h);
      const hz = control(owner, 'frequency', 'Frequency', frequency * h, 1, context.sampleRate / 2, 1, 'Hz');
      const phase = hz === frequency * h ? angular * h : 2 * Math.PI * hz / context.sampleRate;
      const decay = Math.exp(-(profile.decay + profile.damping * h) * 1.6 / (duration * context.sampleRate));
      const factor = 2 * decay * Math.cos(phase);
      const decaySquared = decay * decay;
      let previous = 0;
      let current = Math.sin(phase) * decay * Math.sin(h * Math.PI * profile.position) / h ** profile.falloff;
      if (inspect) current *= control(owner, 'level', 'Level multiplier', 1, 0, 4, .01, '×');
      const partial = inspect && inspect.captureTracks !== false ? new Float32Array(data.length) : null;
      for (let i = 1; i < data.length; i++) {
        data[i] += current;
        if (partial) partial[i] = current;
        const next = factor * current - decaySquared * previous;
        previous = current;
        current = next;
      }
      if (partial) inspect.addSampleTrack('Harmonic ' + h, partial, owner.id);
    }
    const fuzz = soundType === 'fuzz';
    const output = inspect?.group('string.output', fuzz ? 'Fuzz circuit' : 'String output');
    const driveLevel = fuzz ? control(output, 'drive', 'Drive', 11, 0, 40, .1) : 0;
    const bias = fuzz ? control(output, 'bias', 'Bias', .14, -1, 1, .01) : 0;
    const outputLevel = control(output, 'gain', 'Output level', fuzz ? .14 : .21, 0, 1, .01);
    const dcRate = fuzz ? 1 - Math.exp(-2 * Math.PI * control(output, 'dc', 'DC filter', 35, 1, 150, 1, 'Hz') / context.sampleRate) : 0;
    const speakerRate = fuzz ? 1 - Math.exp(-2 * Math.PI * control(output, 'speaker', 'Speaker filter', 3100, 100, 14000, 10, 'Hz') / context.sampleRate) : 0;
    let dc = fuzz ? (bias === .14 ? .14 / 1.14 : bias / (1 + Math.abs(bias))) : 0, speaker = 0;
    for (let i = 0; i < data.length; i++) {
      const time = i / context.sampleRate;
      let release = (duration - time) / endFade;
      if (smoothRelease) {
        // A curved taper enters with zero slope and reaches silence at the buffer end.
        const remaining = lastSampleTime - time;
        if (remaining >= releaseSeconds) release = 1;
        else if (remaining <= 0) release = 0;
        else {
          const progress = 1 - remaining / releaseSeconds;
          release = (Math.exp(-7 * progress * progress) - releaseFloor) / (1 - releaseFloor);
        }
      }
      const envelope = Math.min(1, time / profile.attack, release);
      if (fuzz) {
        // Drive the pluck into an asymmetric clipper and roll off the harsh top end.
        const drive = data[i] * driveLevel + bias;
        const clipped = drive / (1 + Math.abs(drive));
        dc += dcRate * (clipped - dc);
        speaker += speakerRate * (clipped - dc - speaker);
        data[i] = outputLevel * speaker * envelope;
      } else {
        data[i] *= outputLevel * envelope;
      }
    }
    return sample;
  }

  window.PekoGuitarSound = { defaultChordFrets, createStringSample, getPerformanceStringDuration };
})();
