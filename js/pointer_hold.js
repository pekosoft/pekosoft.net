// Shared pointer lifecycle for repeating controls. Timer policy belongs to each tool.
(function () {
  function bindPekosoftPointerHold(element, start, stop, options = {}) {
    if (!element) return null;
    let activePointer = null;
    function finish(event) {
      if (activePointer === null || (event && event.pointerId !== activePointer)) return;
      const id = activePointer;
      activePointer = null;
      window.removeEventListener?.('pointerup', finish, true);
      window.removeEventListener?.('pointercancel', finish, true);
      window.removeEventListener?.('blur', cancel);
      window.removeEventListener?.('pagehide', cancel);
      if (typeof document !== 'undefined') document.removeEventListener?.('visibilitychange', onVisibility);
      try { stop(event); }
      finally { try { element.releasePointerCapture?.(id); } catch (_) {} }
    }
    function cancel() { finish(); }
    function onVisibility() { if (document.hidden) cancel(); }
    element.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.isPrimary === false || event.ctrlKey || event.metaKey || activePointer !== null ||
          element.disabled || (options.canStart && !options.canStart(event))) return;
      if (options.preventDefault !== false) event.preventDefault();
      activePointer = event.pointerId;
      window.addEventListener('pointerup', finish, true);
      window.addEventListener('pointercancel', finish, true);
      window.addEventListener('blur', cancel);
      window.addEventListener('pagehide', cancel);
      if (typeof document !== 'undefined') document.addEventListener?.('visibilitychange', onVisibility);
      if (options.capture !== false) {
        try { element.setPointerCapture?.(activePointer); } catch (_) {}
      }
      try { start(event); } catch (error) { cancel(); throw error; }
    });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(name, finish);
    }
    element.addEventListener('blur', cancel);
    if (options.leave) element.addEventListener('pointerleave', finish);
    return { cancel, owns: event => activePointer !== null && event.pointerId === activePointer,
      get active() { return activePointer !== null; } };
  }

  function bindPekosoftRepeat(element, action, delay = 100, options = {}) {
    let timer = null;
    return bindPekosoftPointerHold(element, () => {
      action();
      timer = window.setInterval(action, delay);
    }, () => {
      window.clearInterval(timer);
      timer = null;
    }, options);
  }
  // Native range step behavior, with the same cancellation lifecycle as custom controls.
  function bindPekosoftRangeButtons(slider, decreaseButton, increaseButton, options = {}) {
    if (!slider || !decreaseButton || !increaseButton) return null;
    const holdDelay = Math.max(0, Number(options.holdDelay) || 350);
    const repeatDelay = Math.max(16, Number(options.repeatDelay) || 80);
    let activeControl = null;
    function step(direction) {
      if (slider.disabled) return;
      direction > 0 ? slider.stepUp() : slider.stepDown();
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const controls = [];
    function bind(button, direction) {
      let holdTimer = null, repeatTimer = null, didRepeat = false;
      const stop = () => {
        clearTimeout(holdTimer);
        clearInterval(repeatTimer);
        holdTimer = repeatTimer = null;
        if (activeControl === control) activeControl = null;
      };
      const control = bindPekosoftPointerHold(button, () => {
        activeControl = control;
        didRepeat = false;
        holdTimer = setTimeout(() => {
          didRepeat = true;
          step(direction);
          repeatTimer = setInterval(() => step(direction), repeatDelay);
        }, holdDelay);
      }, stop, { preventDefault: false, canStart: () => !slider.disabled && activeControl === null });
      controls.push(control);
      button.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || slider.disabled) return;
        if (didRepeat && event.detail !== 0) {
          event.preventDefault();
          didRepeat = false;
          return;
        }
        step(direction);
      });
    }
    bind(decreaseButton, -1);
    bind(increaseButton, 1);
    return { destroy: () => controls.forEach(control => control.cancel()) };
  }
  window.bindPekosoftRangeButtons = bindPekosoftRangeButtons;
  window.bindPekosoftPointerHold = bindPekosoftPointerHold;
  window.bindPekosoftRepeat = bindPekosoftRepeat;
})();
