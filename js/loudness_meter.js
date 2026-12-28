// Sample-contiguous loudness analysis for the shared Meters module.
// ITU-R BS.1770 Annex 1: K-weighting, weighted channel power and programme gating.
(function (root) {
  'use strict';
  const offset = -0.691;
  const hopsPerSecond = 50;
  const momentaryHops = 20;
  const shortTermHops = 150;
  const integratedStride = 5;
  const absoluteGate = 10 ** ((-70 - offset) / 10);
  const surround = 1.41;
  const weights = {
    1: [1], 2: [1, 1], 4: [1, 1, surround, surround],
    6: [1, 1, 1, 0, surround, surround] // Web Audio 5.1 order: L, R, C, LFE, SL, SR.
  };
  const toLUFS = power => power > 0 ? offset + 10 * Math.log10(power) : -Infinity;

  function coefficients(rate) {
    // Bilinear transform of the 48 kHz reference stages for the actual context rate.
    const shelf = Math.tan(Math.PI * 1681.974450955533 / rate);
    const shelfQ = 0.7071752369554196;
    const high = 10 ** (3.999843853973347 / 20);
    const middle = high ** 0.4996667741545416;
    const a = 1 + shelf / shelfQ + shelf * shelf;
    const hp = Math.tan(Math.PI * 38.13547087602444 / rate);
    const hpQ = 0.5003270373238773;
    const b = 1 + hp / hpQ + hp * hp;
    return [
      [(high + middle * shelf / shelfQ + shelf * shelf) / a, 2 * (shelf * shelf - high) / a,
        (high - middle * shelf / shelfQ + shelf * shelf) / a, 2 * (shelf * shelf - 1) / a,
        (1 - shelf / shelfQ + shelf * shelf) / a],
      [1, -2, 1, 2 * (hp * hp - 1) / b, (1 - hp / hpQ + hp * hp) / b]
    ];
  }

  class KEnergy {
    constructor(rate, channelCount, onHop) {
      this.rate = rate;
      this.weights = weights[channelCount];
      if (!this.weights) throw new RangeError('Unsupported loudness channel layout');
      this.coefficients = coefficients(rate);
      this.filters = new Float64Array(channelCount * 4);
      this.onHop = onHop;
      this.reset();
    }

    reset() {
      this.filters.fill(0);
      this.frame = 0;
      this.hop = 0;
      this.pending = 0;
      this.energy = 0;
      this.boundary = Math.round(this.rate / hopsPerSecond);
    }

    push(channels) {
      const length = channels[0]?.length || 0;
      const filters = this.filters;
      const [[s0, s1, s2, sa1, sa2], [h0, h1, h2, ha1, ha2]] = this.coefficients;
      let frame = 0;
      while (frame < length) {
        const end = Math.min(length, frame + this.boundary - this.frame);
        for (let channel = 0; channel < this.weights.length; channel++) {
          const gain = this.weights[channel];
          const input = channels[channel];
          if (!gain || !input) continue;
          const i = channel * 4;
          let sZ1 = filters[i], sZ2 = filters[i + 1], hZ1 = filters[i + 2], hZ2 = filters[i + 3];
          let energy = 0;
          for (let j = frame; j < end; j++) {
            const x = input[j];
            const y = s0 * x + sZ1;
            sZ1 = s1 * x - sa1 * y + sZ2;
            sZ2 = s2 * x - sa2 * y;
            const z = h0 * y + hZ1;
            hZ1 = h1 * y - ha1 * z + hZ2;
            hZ2 = h2 * y - ha2 * z;
            energy += z * z;
          }
          filters[i] = sZ1;
          filters[i + 1] = sZ2;
          filters[i + 2] = hZ1;
          filters[i + 3] = hZ2;
          this.energy += energy * gain;
        }
        const n = end - frame;
        frame = end;
        this.frame += n;
        this.pending += n;
        if (this.frame === this.boundary) {
          this.onHop(this.energy, this.pending);
          this.pending = this.energy = 0;
          this.boundary = Math.round((++this.hop + 1) * this.rate / hopsPerSecond);
        }
      }
    }
  }

  class LoudnessWindows {
    constructor() { this.reset(); }

    reset() {
      this.blocks = [];
      this.absoluteSum = 0;
      this.integratedValue = null;
      this.maximumMomentary = null;
      this.maximumShortTerm = null;
      this.distribution = new LoudnessDistribution();
      this.resetWindow();
    }

    resetWindow() { this.hops = []; this.hopCount = 0; }

    powerIn(count) {
      if (this.hops.length < count) return null;
      let energy = 0, frames = 0;
      for (let i = this.hops.length - count; i < this.hops.length; i++) {
        energy += this.hops[i].energy;
        frames += this.hops[i].frames;
      }
      return energy / frames;
    }

    integrated() {
      if (!this.blocks.length) return null;
      const threshold = Math.max(absoluteGate, this.absoluteSum / this.blocks.length / 10);
      let sum = 0, count = 0;
      for (const power of this.blocks) {
        if (power > threshold) { sum += power; count++; }
      }
      return count ? toLUFS(sum / count) : null;
    }

    push(energy, frames) {
      this.hops.push({ energy, frames });
      this.hopCount++;
      if (this.hops.length > shortTermHops) this.hops.shift();
      const momentaryPower = this.powerIn(momentaryHops);
      const shortTermPower = this.powerIn(shortTermHops);
      if (this.hopCount % integratedStride === 0 && momentaryPower > absoluteGate) {
        this.blocks.push(momentaryPower);
        this.absoluteSum += momentaryPower;
        this.integratedValue = this.integrated();
      }
      const momentary = momentaryPower === null ? null : toLUFS(momentaryPower);
      const shortTerm = shortTermPower === null ? null : toLUFS(shortTermPower);
      if (momentary !== null) this.maximumMomentary = Math.max(this.maximumMomentary ?? -Infinity, momentary);
      if (shortTerm !== null) this.maximumShortTerm = Math.max(this.maximumShortTerm ?? -Infinity, shortTerm);
      this.distribution.push({ momentary, shortTerm }, shortTermPower);
      return { momentary, shortTerm, integrated: this.integratedValue,
        maximumMomentary: this.maximumMomentary, maximumShortTerm: this.maximumShortTerm };
    }
  }

  // EBU Tech 3342: 3 s windows at 10 Hz, absolute and relative gates,
  // then the 10th and 95th percentiles. Accumulate sorted 0.1 LU bins
  // rather than retaining a timeline of all short-term measurements.
  class LoudnessDistribution {
    constructor() { this.reset(); }

    reset() {
      this.bins = new Map();
      this.total = 0;
      this.powerSum = 0;
      this.hops = 0;
      this.recent = [];
      this.state = { bins: [], range: null, stable: false, momentaryRange: null, shortTermRange: null };
    }

    push({ momentary, shortTerm }, power) {
      if (++this.hops % (hopsPerSecond / 10) !== 0) return;
      this.recent.push({ momentary, shortTerm });
      if (this.recent.length > 100) this.recent.shift();
      if (Number.isFinite(shortTerm) && shortTerm >= -70) {
        const key = Math.round(shortTerm * 10);
        this.bins.set(key, (this.bins.get(key) || 0) + 1);
        this.total++;
        this.powerSum += power;
      }
      const gate = this.total ? Math.max(-70, toLUFS(this.powerSum / this.total) - 20) : -70;
      const bins = [...this.bins].sort((a, b) => a[0] - b[0]).map(([key, count]) => ({ level: key / 10, count }));
      const eligible = bins.filter(({ level }) => level >= gate);
      const n = eligible.reduce((sum, { count }) => sum + count, 0);
      const atRank = (rank) => {
        let index = 0;
        for (const { level, count } of eligible) {
          index += count;
          if (rank < index) return level;
        }
        return eligible.at(-1)?.level;
      };
      const percentile = (fraction) => {
        const rank = (n - 1) * fraction;
        const lo = atRank(Math.floor(rank));
        return lo + (atRank(Math.ceil(rank)) - lo) * (rank % 1);
      };
      const recentRange = (name) => {
        let low = Infinity, high = -Infinity;
        for (const v of this.recent) {
          const x = v[name];
          if (Number.isFinite(x)) { low = Math.min(low, x); high = Math.max(high, x); }
        }
        return low < Infinity ? { low, high } : null;
      };
      this.state = {
        bins, range: n ? { low: percentile(0.1), high: percentile(0.95) } : null,
        stable: this.hops >= 60 * hopsPerSecond,
        momentaryRange: recentRange('momentary'), shortTermRange: recentRange('shortTerm')
      };
    }
  }

  // Offline programme measurement uses the same K filter and BS.1770 gates,
  // without drawing the live meter or recalculating the gate on every hop.
  async function measureIntegrated(buffer) {
    if (!buffer || !weights[buffer.numberOfChannels] || buffer.sampleRate < 8000 ||
        buffer.length < Math.round(buffer.sampleRate * 0.4)) return null;
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
    const hops = [];
    const blocks = [];
    let hop = 0, energySum = 0, frameSum = 0, absoluteSum = 0;
    const filter = new KEnergy(buffer.sampleRate, channels.length, (energy, frames) => {
      hops.push({ energy, frames }); energySum += energy; frameSum += frames;
      if (hops.length > momentaryHops) {
        const old = hops.shift(); energySum -= old.energy; frameSum -= old.frames;
      }
      if (++hop % integratedStride === 0 && hops.length === momentaryHops) {
        const power = energySum / frameSum;
        if (power > absoluteGate) { blocks.push(power); absoluteSum += power; }
      }
    });
    const chunk = Math.round(buffer.sampleRate * 2);
    for (let start = 0; start < buffer.length; start += chunk) {
      filter.push(channels.map(channel => channel.subarray(start, start + chunk)));
      // Yield between chunks on long tracks so the controls remain responsive.
      if (start + chunk < buffer.length) await new Promise(resolve => setTimeout(resolve, 0));
    }
    if (!blocks.length) return null;
    const gate = Math.max(absoluteGate, absoluteSum / blocks.length / 10);
    let sum = 0, count = 0;
    for (const power of blocks) if (power > gate) { sum += power; count++; }
    return count ? toLUFS(sum / count) : null;
  }

  if (typeof AudioWorkletProcessor === 'function' && typeof registerProcessor === 'function') {
    class LoudnessProcessor extends AudioWorkletProcessor {
      constructor({ processorOptions }) {
        super();
        this.epoch = 0;
        this.active = false;
        this.alive = true;
        this.energy = new KEnergy(sampleRate, processorOptions.channels, (energy, frames) => {
          this.port.postMessage({ epoch: this.epoch, energy, frames });
        });
        this.port.onmessage = ({ data }) => {
          if (data.type === 'close') { this.alive = false; return; }
          this.epoch = data.epoch;
          this.active = data.active;
          this.energy.reset();
        };
      }

      process(inputs) {
        if (this.alive && this.active && inputs[0]?.length) this.energy.push(inputs[0]);
        // The measurement branch never writes audio to its output.
        return this.alive;
      }
    }
    registerProcessor('peko-loudness', LoudnessProcessor);
    return;
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { KEnergy, LoudnessWindows, LoudnessDistribution, coefficients, measureIntegrated };
    return;
  }

  const registered = new WeakMap();
  const empty = () => ({ momentary: null, shortTerm: null, integrated: null });

  function createCapture(url, refresh) {
    const windows = new LoudnessWindows();
    let analyser = null, node = null, channels = 0, media = '', generation = 0, epoch = 0, active = false;
    let status = 'waiting', values = empty(), started = false;
    const changed = () => refresh();
    const notifyNode = () => node?.port.postMessage({ epoch: ++epoch, active });

    function disconnectInput() {
      try { analyser.disconnect(node); } catch (_) { /* The tool may already have disconnected its analyser. */ }
    }

    function detach() {
      if (!node) return;
      disconnectInput();
      node.disconnect();
      node.port.onmessage = null;
      node.port.postMessage({ type: 'close' });
      node = null;
    }

    function reset() {
      windows.reset();
      values = empty();
      notifyNode();
      changed();
    }

    function sync(source, show, sourceActive, meterPointSwitch = false) {
      if (!started && !show) return;
      started = true;
      const input = source?.analyser || null;
      const count = source?.loudnessChannelCount || source?.channelCount || 0;
      const nextMedia = source?.mediaElement?.currentSrc || '';
      const mediaChanged = nextMedia !== media && Boolean(media || nextMedia);
      const keepHistory = meterPointSwitch && !mediaChanged && input && analyser && input.context === analyser.context;
      if (keepHistory && input !== analyser && node && count === channels) {
        disconnectInput();
        analyser = input;
        analyser.connect(node);
      }
      if (input !== analyser || count !== channels) {
        const activeChanged = active !== sourceActive;
        detach();
        const ticket = ++generation;
        analyser = input;
        channels = count;
        media = nextMedia;
        active = sourceActive;
        if (!keepHistory) reset();
        else if (activeChanged) {
          windows.resetWindow();
          if (active) values = { ...empty(), integrated: values.integrated };
        }
        const context = input?.context;
        const nextStatus = !input ? 'waiting' : !weights[count] ? 'unsupported'
          : !context?.audioWorklet || typeof AudioWorkletNode !== 'function' ? 'unavailable' : 'loading';
        if (!keepHistory || status !== 'ready' || nextStatus !== 'loading') status = nextStatus;
        changed();
        if (nextStatus !== 'loading') return;
        if (!registered.has(context)) {
          registered.set(context, context.audioWorklet.addModule(url).catch(error => {
            registered.delete(context);
            throw error;
          }));
        }
        registered.get(context).then(() => {
          if (ticket !== generation) return;
          const next = new AudioWorkletNode(context, 'peko-loudness', {
            numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
            channelCount: count, channelCountMode: 'explicit', channelInterpretation: 'discrete',
            processorOptions: { channels: count }
          });
          node = next;
          next.port.onmessage = ({ data }) => {
            if (node !== next || epoch !== data.epoch || !active) return;
            values = windows.push(data.energy, data.frames);
            changed();
          };
          next.onprocessorerror = () => {
            if (node !== next) return;
            status = 'unavailable';
            detach();
            changed();
          };
          input.connect(next);
          next.connect(context.destination);
          status = 'ready';
          notifyNode();
          changed();
        }).catch(() => {
          if (ticket !== generation) return;
          status = 'unavailable';
          detach();
          changed();
        });
        return;
      }
      media = nextMedia;
      const activeChanged = active !== sourceActive;
      active = sourceActive;
      if (mediaChanged) reset();
      else if (activeChanged) {
        windows.resetWindow();
        if (active) values = { ...empty(), integrated: values.integrated };
        notifyNode();
        changed();
      }
    }

    return { sync, reset, read: () => ({ status, ...values, distribution: windows.distribution.state }) };
  }

  root.PekoLoudnessMeter = { createCapture, measureIntegrated };
})(globalThis);
