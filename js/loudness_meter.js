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
      return { momentary, shortTerm, integrated: this.integratedValue,
        maximumMomentary: this.maximumMomentary, maximumShortTerm: this.maximumShortTerm };
    }
  }

  const historySeconds = 60;
  function historyPageStart(time, seconds = historySeconds) {
    // Keep the sample at the boundary on the page it completes.
    return Math.max(0, Math.ceil((time - 1e-7) / seconds) - 1) * seconds;
  }

  class LoudnessHistory {
    constructor(seconds = historySeconds) {
      this.seconds = seconds;
      this.reset();
    }

    reset() {
      this.points = [];
      this.time = 0;
      this.pageStart = 0;
      this.hops = 0;
    }

    push(reading, frames, rate) {
      this.time += frames / rate;
      // Store ten display points per second, independently of the measurement cadence.
      if (++this.hops % (hopsPerSecond / 10) !== 0) return;
      const { momentary, shortTerm, integrated } = reading;
      const pageStart = historyPageStart(this.time, this.seconds);
      if (pageStart !== this.pageStart) {
        this.points = [];
        this.pageStart = pageStart;
      }
      this.points.push({ time: this.time, momentary, shortTerm, integrated });
    }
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
    module.exports = { KEnergy, LoudnessWindows, LoudnessHistory, coefficients, historyPageStart };
    return;
  }

  const registered = new WeakMap();
  const empty = () => ({ momentary: null, shortTerm: null, integrated: null });

  function createCapture(url, refresh) {
    const windows = new LoudnessWindows();
    const history = new LoudnessHistory();
    let analyser = null, node = null, channels = 0, media = '', generation = 0, epoch = 0, active = false;
    let status = 'waiting', values = empty(), started = false;
    const changed = () => refresh();
    const notifyNode = () => node?.port.postMessage({ epoch: ++epoch, active });

    function detach() {
      if (!node) return;
      try { analyser.disconnect(node); } catch (_) { /* The tool may already have disconnected its analyser. */ }
      node.disconnect();
      node.port.onmessage = null;
      node.port.postMessage({ type: 'close' });
      node = null;
    }

    function reset() {
      windows.reset();
      history.reset();
      values = empty();
      notifyNode();
      changed();
    }

    function sync(source, show, sourceActive) {
      if (!started && !show) return;
      started = true;
      const input = source?.analyser || null;
      const count = source?.channelCount || 0;
      const nextMedia = source?.mediaElement?.currentSrc || '';
      if (input !== analyser || count !== channels) {
        detach();
        const ticket = ++generation;
        analyser = input;
        channels = count;
        media = nextMedia;
        active = sourceActive;
        reset();
        const context = input?.context;
        status = !input ? 'waiting' : !weights[count] ? 'unsupported'
          : !context?.audioWorklet || typeof AudioWorkletNode !== 'function' ? 'unavailable' : 'loading';
        changed();
        if (status !== 'loading') return;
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
            history.push(values, data.frames, context.sampleRate);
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
      const mediaChanged = nextMedia !== media && Boolean(media || nextMedia);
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

    return { sync, reset, history: () => history.points, read: () => ({ status, ...values }) };
  }

  root.PekoLoudnessMeter = { createCapture, historyPageStart, historySeconds };
})(globalThis);
