// Shared acoustic/electric string rendering for Guitar and the Beta promo.
(() => {
  const defaultChordFrets = Object.freeze([0, 1, 0, 2, 3, -1]);

  function createStringSample(context, midi, a4, duration, soundType) {
    const frequency = a4 * 2 ** ((midi - 69) / 12);
    const profile = {
      acoustic: { harmonics: 10, position: .18, falloff: 1.5, decay: 2.1, damping: .65, attack: .003 },
      classical: { harmonics: 7, position: .24, falloff: 2.0, decay: 2.5, damping: .85, attack: .008 },
      electric: { harmonics: 14, position: .09, falloff: 1.2, decay: 1.3, damping: .32, attack: .002 },
      fuzz: { harmonics: 10, position: .14, falloff: 1.25, decay: 1.1, damping: .4, attack: .004 }
    }[soundType];
    const sample = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const data = sample.getChannelData(0);
    const harmonics = Math.min(profile.harmonics, Math.floor(context.sampleRate / (2 * frequency)));
    const angular = 2 * Math.PI * frequency / context.sampleRate;
    // Advance each damped oscillator by recurrence rather than recalculating sine
    // and exponential for every sample. The timbre and decay remain unchanged.
    for (let h = 1; h <= harmonics; h++) {
      const phase = angular * h;
      const decay = Math.exp(-(profile.decay + profile.damping * h) * 1.6 / (duration * context.sampleRate));
      const factor = 2 * decay * Math.cos(phase);
      const decaySquared = decay * decay;
      let previous = 0;
      let current = Math.sin(phase) * decay * Math.sin(h * Math.PI * profile.position) / h ** profile.falloff;
      for (let i = 1; i < data.length; i++) {
        data[i] += current;
        const next = factor * current - decaySquared * previous;
        previous = current;
        current = next;
      }
    }
    const fuzz = soundType === 'fuzz';
    const dcRate = fuzz ? 1 - Math.exp(-2 * Math.PI * 35 / context.sampleRate) : 0;
    const speakerRate = fuzz ? 1 - Math.exp(-2 * Math.PI * 3100 / context.sampleRate) : 0;
    let dc = fuzz ? .14 / 1.14 : 0, speaker = 0;
    for (let i = 0; i < data.length; i++) {
      const time = i / context.sampleRate;
      const envelope = Math.min(1, time / profile.attack, (duration - time) / .03);
      if (fuzz) {
        // Drive the pluck into an asymmetric clipper and roll off the harsh top end.
        const drive = data[i] * 11 + .14;
        const clipped = drive / (1 + Math.abs(drive));
        dc += dcRate * (clipped - dc);
        speaker += speakerRate * (clipped - dc - speaker);
        data[i] = .14 * speaker * envelope;
      } else {
        data[i] *= .21 * envelope;
      }
    }
    return sample;
  }

  window.PekoGuitarSound = { defaultChordFrets, createStringSample };
})();
