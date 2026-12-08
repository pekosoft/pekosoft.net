// Output volume affects only the final speaker connection.
(() => {
  const storageKey = 'global.output_volume';
  const outputs = new WeakMap();

  function readOutputLevel() {
    const saved = Number.parseFloat(localStorage.getItem(storageKey));
    return Number.isFinite(saved) ? Math.max(0, Math.min(100, saved)) / 100 : 1;
  }

  window.getOutputVolumeLevel = readOutputLevel;

  window.getOutputDestination = function getOutputDestination(context) {
    // Offline renders go directly to their own destination.
    if (typeof context.startRendering === 'function') return context.destination;
    if (outputs.has(context)) return outputs.get(context);

    const output = context.createGain();
    let level = readOutputLevel();
    output.gain.value = level;
    output.connect(context.destination);
    outputs.set(context, output);

    function updateLevel() {
      const nextLevel = readOutputLevel();
      if (nextLevel === level || context.state === 'closed') return;
      level = nextLevel;
      if (context.state === 'running') {
        output.gain.cancelScheduledValues(context.currentTime);
        output.gain.setTargetAtTime(level, context.currentTime, 0.006);
      } else {
        output.gain.value = level;
      }
    }

    function onDefaultsChange(event) {
      const changed = event.detail?.changed;
      if (changed === 'volume' || changed === 'all') updateLevel();
    }

    function onStorage(event) {
      if (event.key === storageKey || event.key === null) updateLevel();
    }

    window.addEventListener('pekosoft:global-defaults-change', onDefaultsChange);
    window.addEventListener('storage', onStorage);
    context.addEventListener('statechange', () => {
      if (context.state !== 'closed') return;
      window.removeEventListener('pekosoft:global-defaults-change', onDefaultsChange);
      window.removeEventListener('storage', onStorage);
    });
    return output;
  };
})();
