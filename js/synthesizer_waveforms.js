// Use the same 280 Hz band split and bass-to-treble color mix as Audio Player.
(() => {
  const buckets = 12;

  function paths(data, width, center, height, sampleRate) {
    const bands = new Map(), outline = new Path2D();
    const dt = 1 / sampleRate;
    const alpha = dt / (1 / (2 * Math.PI * 280) + dt);
    let low = 0;
    for (let x = 0; x < width; x++) {
      const begin = Math.min(data.length - 1, Math.floor(x * data.length / width));
      const end = Math.max(begin + 1, Math.floor((x + 1) * data.length / width));
      let high = -1, bottom = 1, lowEnergy = 0, highEnergy = 0;
      for (let i = begin; i < end; i++) {
        const sample = data[i];
        high = Math.max(high, sample);
        bottom = Math.min(bottom, sample);
        low += (sample - low) * alpha;
        lowEnergy += Math.abs(low);
        highEnergy += Math.abs(sample - low);
      }
      const weightedLow = 1.02 * lowEnergy + .18 * highEnergy;
      const weightedHigh = 1.12 * highEnergy + .30 * lowEnergy;
      const sum = weightedLow + weightedHigh;
      const contrast = sum ? .5 + (weightedHigh / sum - .5) * 1.38 : .5;
      const bucket = Math.round(Math.max(0, Math.min(1, (contrast - .43) / .14)) * buckets);
      if (!bands.has(bucket)) bands.set(bucket, new Path2D());
      const y1 = center - Math.max(-1, Math.min(1, high)) * height;
      const y2 = center - Math.max(-1, Math.min(1, bottom)) * height;
      for (const path of [outline, bands.get(bucket)]) {
        path.moveTo(x + .5, y1);
        path.lineTo(x + .5, Math.max(y1 + 1, y2));
      }
    }
    return { outline, bands };
  }

  function draw(ctx, waveform, style, multicolor) {
    const blue = style.getPropertyValue('--color1').trim() || '#0080ff';
    const bass = style.getPropertyValue('--color2').trim() || '#ff00ff';
    if (!multicolor) {
      ctx.strokeStyle = blue;
      ctx.stroke(waveform.outline);
      return;
    }
    const mix = window.CSS?.supports?.('color', 'color-mix(in srgb, red, blue)');
    for (const [bucket, path] of waveform.bands) {
      const amount = bucket * 100 / buckets;
      ctx.strokeStyle = mix ? 'color-mix(in srgb, ' + blue + ' ' + amount + '%, ' + bass + ')' : amount > 50 ? blue : bass;
      ctx.stroke(path);
    }
  }

  window.PekoSynthWaveforms = { paths, draw };
})();
