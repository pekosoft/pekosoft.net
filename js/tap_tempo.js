// Shared timing for Tap Pad and compact Tap buttons.
window.PekoTapTempo = (() => {
  function bpmBetween(first, last, intervals = 1) {
    return last > first && intervals > 0 ? (intervals * 60000) / (last - first) : 0;
  }

  function createSession() {
    const times = [];
    return {
      reset() { times.length = 0; },
      tap(now = performance.now()) {
        const previousTap = times[times.length - 1];
        if (now - previousTap > 2000) times.length = 0;
        if (now <= previousTap) return 0;
        times.push(now);
        if (times.length > 6) times.shift();
        return bpmBetween(times[0], now, times.length - 1);
      }
    };
  }

  function flash(button, timer) {
    button.classList.add("button-on");
    window.clearTimeout(timer);
    return window.setTimeout(() => button.classList.remove("button-on"), 90);
  }

  return { bpmBetween, createSession, flash };
})();
