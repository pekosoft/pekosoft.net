// Shared SVG timeline helpers
// pekosoft.net/js/svg_timeline.js

(function () {
  function isOptionsObject(value) {
    return !!value && typeof value === "object" && !("nodeType" in value);
  }

  function getHeight(svgOrOptions, minHeightArg) {
    const options = isOptionsObject(svgOrOptions) ? svgOrOptions : null;
    const svg = options && "svg" in options
      ? svgOrOptions.svg
      : svgOrOptions;
    const minHeight = options && "minHeight" in options
      ? options.minHeight
      : minHeightArg;
    if (!svg) return minHeight;
    const measured = Math.round(svg.clientHeight || minHeight);
    return Math.max(minHeight, measured);
  }

  function syncViewBox(svgOrOptions, widthArg, heightArg) {
    const options = isOptionsObject(svgOrOptions) ? svgOrOptions : null;
    const svg = options && "svg" in options
      ? svgOrOptions.svg
      : svgOrOptions;
    const width = options && "width" in options
      ? options.width
      : widthArg;
    const height = options && "height" in options
      ? options.height
      : heightArg;
    if (!svg) return;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  }

  function createRulerLayout(options) {
    const {
      container,
      scrollElement,
      cornerRuler,
      verticalRuler,
      horizontalRuler,
      button,
      storageKey,
      axisWidth = 48,
      horizontalHeight = 24,
      defaultVisible = true,
      onVisibilityChange
    } = options || {};

    const layout = container?.querySelector('.timeline-ruler-layout');
    if (!layout || !scrollElement || !cornerRuler || !verticalRuler || !horizontalRuler) return null;

    const storedVisibility = storageKey ? localStorage.getItem(storageKey) : null;
    let isVisible = storedVisibility === null
      ? (window.PekoRulers?.getGlobal?.() ?? defaultVisible)
      : storedVisibility !== 'false';

    function syncHorizontalRuler() {
      horizontalRuler.style.transform = `translateX(${-scrollElement.scrollLeft}px)`;
    }

    function updateButton() {
      if (!button) return;
      button.classList.toggle('button-on', isVisible);
      button.setAttribute('aria-pressed', isVisible ? 'true' : 'false');
    }

    function setVisible(value, persist = true) {
      isVisible = Boolean(value);
      layout.classList.toggle('timeline-rulers-hidden', !isVisible);
      updateButton();
      if (persist && storageKey) {
        localStorage.setItem(storageKey, isVisible ? 'true' : 'false');
      }
      if (typeof onVisibilityChange === 'function') {
        onVisibilityChange(isVisible);
      }
    }

    function render({ width, height, color, bright = false, cornerTitle = '', drawVertical, drawHorizontal }) {
      if (!isVisible) return;

      layout.style.setProperty('--timeline-axis-width', `${axisWidth}px`);
      layout.style.setProperty('--timeline-ruler-height', `${horizontalHeight}px`);
      syncViewBox(cornerRuler, axisWidth, horizontalHeight);
      syncViewBox(verticalRuler, axisWidth, height);
      syncViewBox(horizontalRuler, width, horizontalHeight);
      horizontalRuler.style.width = `${width}px`;
      drawRulerCorner(cornerRuler, { width: axisWidth, height: horizontalHeight, color, bright, title: cornerTitle, sideBorders: true });

      if (typeof drawVertical === 'function') {
        drawVertical(verticalRuler, { width: axisWidth, height, bright, sideBorders: true });
      }
      if (typeof drawHorizontal === 'function') {
        drawHorizontal(horizontalRuler, {
          width, height: horizontalHeight, bright, sideBorders: true, leftBorder: false
        });
      }
      syncHorizontalRuler();
    }

    scrollElement.addEventListener('scroll', syncHorizontalRuler, { passive: true });
    button?.addEventListener('click', () => setVisible(!isVisible));
    window.addEventListener('pekosoft:rulers-global-change', (event) => {
      setVisible(Boolean(event.detail?.enabled), false);
    });
    layout.classList.toggle('timeline-rulers-hidden', !isVisible);
    updateButton();
    syncHorizontalRuler();

    return {
      getVisible: () => isVisible,
      render,
      setVisible,
      syncHorizontalRuler
    };
  }

  function getGuideStrokeWidth() {
    return 1 / (window.devicePixelRatio || 1);
  }

  function createRulerElement(name, attributes, text = '') {
    const element = document.createElementNS('http://www.w3.org/2000/svg', name);
    const lineAttributes = name === 'line'
      ? {
          'stroke-width': getGuideStrokeWidth(),
          'shape-rendering': 'crispEdges',
          'vector-effect': 'non-scaling-stroke',
          'stroke-linecap': 'butt',
          ...attributes
        }
      : attributes;
    Object.entries(lineAttributes).forEach(([attribute, value]) => {
      element.setAttribute(attribute, String(value));
    });
    element.textContent = text;
    return element;
  }

  function horizontalTickX(position, width) {
    return Math.max(0.5, Math.min(width - 0.5, Math.round(position) + 0.5));
  }

  function verticalTickY(position, height) {
    return Math.max(0.5, Math.min(height + 0.5, Math.floor(position) + 0.5));
  }

  function getTickExtensionLines({ width, height, horizontal = [], vertical = [] }) {
    const xs = new Set(horizontal.filter(tick => tick.position > 0 && tick.drawLine !== false)
      .map(tick => horizontalTickX(tick.position, width)));
    const ys = new Set(vertical.filter(tick => tick.position > 0 && tick.position < height && tick.drawLine !== false)
      .map(tick => verticalTickY(tick.position, height)));
    return [
      ...Array.from(xs, x => [x, 0, x, height]),
      ...Array.from(ys, y => [0, y, width, y])
    ];
  }

  function drawTickExtensions(plot, { color, ...options }) {
    getTickExtensionLines(options).forEach(([x1, y1, x2, y2]) => {
      plot.appendChild(createRulerElement('line', { x1, y1, x2, y2, stroke: color }));
    });
  }

  // Select labels independently of the ticks. Fit actual text spans, prioritizing
  // axis titles/channel names; the earliest ending ordinary span leaves the
  // most space for subsequent labels. The caller retains every guide coordinate.
  function selectRulerLabels(candidates, min, max, gap = 4) {
    const ordered = candidates.filter(({ start, end }) =>
      Number.isFinite(start) && Number.isFinite(end) && end > start && start >= min && end <= max
    ).sort((a, b) => (b.priority || 0) - (a.priority || 0) || a.end - b.end || a.start - b.start);
    const visible = [];
    for (const label of ordered) {
      if (visible.every(other => label.end + gap <= other.start || other.end + gap <= label.start)) {
        visible.push(label);
      }
    }
    return new Set(visible);
  }

  function rulerSpanFits(start, end, min, max, tickPositions = []) {
    return start >= min && end <= max && end > start &&
      tickPositions.every(position => position < start - 1 || position > end + 1);
  }

  let rulerTextContext;
  const rulerTextWidths = new Map();
  function measureRulerText(label) {
    const text = String(label);
    if (rulerTextWidths.has(text)) return rulerTextWidths.get(text);
    if (rulerTextContext === undefined) {
      rulerTextContext = document.createElement?.('canvas')?.getContext?.('2d') || null;
      if (rulerTextContext) rulerTextContext.font = '12px Arial, sans-serif';
    }
    // Include a small allowance for glyph overhang and subpixel rounding.
    const width = (rulerTextContext ? rulerTextContext.measureText(text).width : text.length * 7) + 1;
    if (rulerTextWidths.size >= 2048) rulerTextWidths.clear();
    rulerTextWidths.set(text, width);
    return width;
  }

  function appendFittedRulerLabels(svg, candidates, min, max, gap) {
    const visible = selectRulerLabels(candidates, min, max, gap);
    candidates.forEach(candidate => {
      if (visible.has(candidate)) svg.appendChild(candidate.element);
    });
  }

  function drawVerticalRuler(svg, options) {
    if (!svg) return;
    const { width, height, title = '', titleY = 24, ticks = [], labels = [], icons = [], color, bright = false, sideBorders = false, topBorder = false, bottomBorder = true, tickLength = width, axisPosition = "right", drawAxis = true } = options || {};
    const inset = sideBorders ? 0.5 : 0;
    const axisOnLeft = axisPosition === "left";
    const axisX = axisOnLeft ? inset : Math.max(0, width - inset);
    const outerX = axisOnLeft ? width - inset : inset;
    svg.replaceChildren();
    if (bright) {
      svg.appendChild(createRulerElement('line', {
        x1: outerX,
        y1: 0,
        x2: outerX,
        y2: height,
        stroke: color
      }));
      if (topBorder) {
        svg.appendChild(createRulerElement('line', {
          x1: 0,
          y1: inset,
          x2: width,
          y2: inset,
          stroke: color
        }));
      }
      if (bottomBorder) {
        svg.appendChild(createRulerElement('line', {
          x1: 0,
          y1: height - inset,
          x2: width,
          y2: height - inset,
          stroke: color
        }));
      }
    }
    if (drawAxis) svg.appendChild(createRulerElement('line', {
      x1: axisX,
      y1: 0,
      x2: axisX,
      y2: height,
      stroke: color
    }));

    const candidates = [];
    const tickPositions = tickLength > 8
      ? ticks.filter(tick => tick.drawLine !== false).map(tick => verticalTickY(tick.position, height))
      : [];
    const addLabel = (label, baselines, priority = 0) => {
      if (label === undefined || label === null || label === '') return;
      const x = axisOnLeft ? 8 : Math.max(0, width - 8);
      if (measureRulerText(label) > width - 8) return;
      // A 12px Arial line needs room above and below its baseline.
      const y = baselines.map(baseline => Math.max(12, Math.min(height - 4, baseline)))
        .find(baseline => rulerSpanFits(baseline - 11, baseline + 3, 0, height, tickPositions));
      if (y === undefined) return;
      candidates.push({
        start: y - 11, end: y + 3, priority,
        element: createRulerElement('text', {
          x, y, fill: color, 'font-size': 12,
          'font-family': 'Arial, sans-serif', 'text-anchor': axisOnLeft ? 'start' : 'end'
        }, label)
      });
    };

    if (title) addLabel(title, [titleY, titleY - 7, titleY + 7], 2);
    labels.forEach(({ position, label }) => addLabel(label,
      [position + 4, position - 5, position + 15], 1));

    icons.forEach(({ position, href, label }) => {
      const size = 16;
      const y = Math.max(0, Math.min(height - size, position - size / 2));
      const group = createRulerElement('g', { fill: color });
      if (label) group.appendChild(createRulerElement('title', {}, label));
      group.appendChild(createRulerElement('use', {
        href, x: Math.max(0, (width - size) / 2), y, width: size, height: size
      }));
      candidates.push({ start: y, end: y + size, priority: 1, element: group });
    });

    const drawnTicks = new Set();
    ticks.forEach(({ position, label, labelPosition = 'above', labelOffset, drawLine = true }) => {
      const y = verticalTickY(position, height);
      if (drawLine && !drawnTicks.has(y)) {
        drawnTicks.add(y);
        svg.appendChild(createRulerElement('line', {
          x1: axisOnLeft ? 0 : Math.max(0, width - tickLength),
          y1: y,
          x2: axisOnLeft ? Math.min(width, tickLength) : width,
          y2: y,
          stroke: color
        }));
      }
      const above = y - 5, below = y + 15;
      const choices = Number.isFinite(labelOffset)
        ? [y + labelOffset]
        : labelPosition === 'below' ? [y + 24, below, above] : [above, below];
      addLabel(label, choices);
    });
    appendFittedRulerLabels(svg, candidates, 0, height, 3);
  }

  function drawRulerCorner(svg, options) {
    if (!svg) return;
    const { width, height, color, bright = false, title = '', sideBorders = false, axisPosition = 'bottom', drawAxis = true } = options || {};
    const inset = sideBorders ? 0.5 : 0;
    const axisAtTop = axisPosition === 'top';
    const axisX = Math.max(0, width - inset);
    const axisY = axisAtTop ? inset : Math.max(0, height - inset);
    svg.replaceChildren();
    if (bright) {
      svg.appendChild(createRulerElement('line', {
        x1: 0,
        y1: axisAtTop ? height - inset : inset,
        x2: width,
        y2: axisAtTop ? height - inset : inset,
        stroke: color
      }));
      svg.appendChild(createRulerElement('line', {
        x1: inset,
        y1: 0,
        x2: inset,
        y2: height,
        stroke: color
      }));
    }
    if (drawAxis) svg.appendChild(createRulerElement('line', {
      x1: 0,
      y1: axisY,
      x2: width,
      y2: axisY,
      stroke: color
    }));
    if (drawAxis) svg.appendChild(createRulerElement('line', {
      x1: axisX,
      y1: 0,
      x2: axisX,
      y2: height,
      stroke: color
    }));
    if (title) {
      svg.appendChild(createRulerElement('text', {
        x: Math.max(0, width - 8),
        y: Math.max(10, height - 5),
        fill: color,
        'font-size': 12,
        'font-family': 'Arial, sans-serif',
        'text-anchor': 'end'
      }, title));
    }
  }

  function drawHorizontalRuler(svg, options) {
    if (!svg) return;
    const { width, height, ticks = [], labels = [], color, bright = false, axisPosition = 'bottom', sideBorders = false, leftBorder = true,
      labelBaseline, drawAxis = true, tickLength = height } = options || {};
    const inset = sideBorders ? 0.5 : 0;
    const axisAtTop = axisPosition === 'top';
    const axisY = axisAtTop ? inset : Math.max(0, height - inset);
    svg.replaceChildren();
    if (bright) {
      if (sideBorders) {
        (leftBorder ? [0.5, width - 0.5] : [width - 0.5]).forEach((x) => svg.appendChild(createRulerElement('line', {
          x1: x, y1: 0, x2: x, y2: height, stroke: color
        })));
      }
      svg.appendChild(createRulerElement('line', {
        x1: 0,
        y1: axisAtTop ? height - inset : inset,
        x2: width,
        y2: axisAtTop ? height - inset : inset,
        stroke: color
      }));
    }
    if (drawAxis) svg.appendChild(createRulerElement('line', {
      x1: 0,
      y1: axisY,
      x2: width,
      y2: axisY,
      stroke: color
    }));

    const candidates = [];
    const tickPositions = tickLength > 8 ? ticks.filter(tick => tick.position > 0 && tick.drawLine !== false)
      .map(tick => horizontalTickX(tick.position, width)) : [];
    const drawnTicks = new Set();
    ticks.forEach(({ position, label, labelPosition = 'after', drawLine = true }) => {
      if (Number(position) <= 0) return;
      const x = horizontalTickX(position, width);
      if (drawLine && !drawnTicks.has(x) && !(bright && sideBorders && x === width - 0.5)) {
        drawnTicks.add(x);
        svg.appendChild(createRulerElement('line', {
          x1: x,
          y1: axisY,
          x2: x,
          y2: axisAtTop ? Math.min(height, axisY + tickLength) : Math.max(0, axisY - tickLength),
          stroke: color
        }));
      }
      if (label === undefined || label === null || label === '') return;
      const labelWidth = measureRulerText(label);
      const before = labelPosition === 'before';
      const getStart = useBefore => useBefore ? x - 3 - labelWidth : x + 3;
      // Try both adjacent gaps without moving the tick or drawing through text.
      const useBefore = [before, !before].find(side => {
        const start = getStart(side);
        return rulerSpanFits(start, start + labelWidth, 0, width, tickPositions);
      });
      if (useBefore === undefined) return;
      const start = getStart(useBefore), end = start + labelWidth;
      candidates.push({
        start, end,
        element: createRulerElement('text', {
          x: useBefore ? x - 3 : x + 3,
          y: labelBaseline === undefined ? (axisAtTop ? 12 : Math.max(10, height - 5)) : labelBaseline,
          fill: color, 'font-size': 12, 'font-family': 'Arial, sans-serif',
          'text-anchor': useBefore ? 'end' : 'start'
        }, label)
      });
    });
    labels.forEach(({ position, label, priority = 1 }) => {
      if (label === undefined || label === null || label === '') return;
      const half = measureRulerText(label) / 2;
      const start = position - half, end = position + half;
      if (!rulerSpanFits(start, end, 0, width, tickPositions)) return;
      candidates.push({ start, end, priority, element: createRulerElement('text', {
        x: position, y: labelBaseline === undefined ? (axisAtTop ? 12 : Math.max(10, height - 5)) : labelBaseline,
        fill: color, 'font-size': 12, 'font-family': 'Arial, sans-serif', 'text-anchor': 'middle'
      }, label) });
    });
    appendFittedRulerLabels(svg, candidates, 0, width, 4);
  }

  function createRafScheduler(callback) {
    let rafId = null;
    return function schedule() {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        rafId = null;
        callback();
      });
    };
  }

  function observeResize(options) {
    const {
      svg,
      container,
      onResize,
      includeWindowResize = true,
      includeSvgResize = true,
      includeContainerClassResize = true
    } = options || {};

    if (!svg || typeof onResize !== "function") {
      return () => {};
    }

    const scheduleResize = createRafScheduler(onResize);
    const cleanups = [];

    if (includeWindowResize) {
      window.addEventListener("resize", scheduleResize);
      cleanups.push(() => window.removeEventListener("resize", scheduleResize));
    }

    if (includeSvgResize && typeof ResizeObserver === "function") {
      const svgObserver = new ResizeObserver(() => scheduleResize());
      svgObserver.observe(svg);
      cleanups.push(() => svgObserver.disconnect());
    }

    if (includeContainerClassResize && container && typeof MutationObserver === "function") {
      const classObserver = new MutationObserver(() => scheduleResize());
      classObserver.observe(container, { attributes: true, attributeFilter: ["class"] });
      cleanups.push(() => classObserver.disconnect());
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }

  function createFollowController(options) {
    const {
      scrollElement,
      onEnabledChange,
      reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    } = options || {};

    if (!scrollElement) {
      return {
        destroy() {},
        followRatio() {},
        centerRatio() {},
        reset() {},
        setEnabled() {}
      };
    }

    let enabled = false;
    let previousRatio = null;
    let pointerStart = null;
    const reducedMotionBoundary = 0.90;
    const pointerThreshold = 8;

    const suspend = () => {
      if (!enabled) return;
      enabled = false;
      if (typeof onEnabledChange === "function") {
        onEnabledChange(false);
      }
    };

    const handleKeydown = (event) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"].includes(event.key)) {
        suspend();
      }
    };

    const handleWheel = (event) => {
      const horizontalWheel = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const shiftedVerticalWheel = event.shiftKey && event.deltaY !== 0;
      if (horizontalWheel || shiftedVerticalWheel) {
        suspend();
      }
    };

    const handlePointerDown = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      pointerStart = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY
      };
    };

    const handlePointerMove = (event) => {
      if (!pointerStart || event.pointerId !== pointerStart.id) return;
      const deltaX = Math.abs(event.clientX - pointerStart.x);
      const deltaY = Math.abs(event.clientY - pointerStart.y);
      if (deltaX >= pointerThreshold && deltaX > deltaY) {
        pointerStart = null;
        suspend();
      }
    };

    const clearPointer = () => {
      pointerStart = null;
    };

    scrollElement.addEventListener("wheel", handleWheel, { passive: true });
    scrollElement.addEventListener("pointerdown", handlePointerDown);
    scrollElement.addEventListener("pointermove", handlePointerMove, { passive: true });
    scrollElement.addEventListener("pointerup", clearPointer);
    scrollElement.addEventListener("pointercancel", clearPointer);
    scrollElement.addEventListener("keydown", handleKeydown);

    return {
      destroy() {
        scrollElement.removeEventListener("wheel", handleWheel);
        scrollElement.removeEventListener("pointerdown", handlePointerDown);
        scrollElement.removeEventListener("pointermove", handlePointerMove);
        scrollElement.removeEventListener("pointerup", clearPointer);
        scrollElement.removeEventListener("pointercancel", clearPointer);
        scrollElement.removeEventListener("keydown", handleKeydown);
      },

      followRatio(value) {
        if (!enabled) return;
        const ratio = Math.max(0, Math.min(1, Number(value) || 0));
        const loopWrapped = previousRatio !== null && previousRatio >= 0.75 && ratio <= 0.25;
        previousRatio = ratio;

        if (loopWrapped) {
          scrollElement.scrollLeft = 0;
          return;
        }

        const viewportWidth = scrollElement.clientWidth;
        const contentWidth = scrollElement.scrollWidth;
        const maxScroll = Math.max(0, contentWidth - viewportWidth);
        if (maxScroll <= 0 || viewportWidth <= 0) return;

        const targetX = ratio * contentWidth;
        const viewportStart = scrollElement.scrollLeft;
        if (targetX < viewportStart) {
          const nextScroll = targetX - viewportWidth * 0.50;
          scrollElement.scrollLeft = Math.max(0, Math.min(maxScroll, nextScroll));
          return;
        }

        const maximumX = viewportStart + viewportWidth * (reducedMotion ? reducedMotionBoundary : 0.50);
        if (targetX <= maximumX) return;

        const nextScroll = targetX - viewportWidth * 0.50;
        scrollElement.scrollLeft = Math.max(0, Math.min(maxScroll, nextScroll));
      },

      centerRatio(value) {
        if (!enabled) return;
        const ratio = Math.max(0, Math.min(1, Number(value) || 0));
        previousRatio = ratio;

        const viewportWidth = scrollElement.clientWidth;
        const contentWidth = scrollElement.scrollWidth;
        const maxScroll = Math.max(0, contentWidth - viewportWidth);
        if (maxScroll <= 0 || viewportWidth <= 0) return;

        const targetX = ratio * contentWidth;
        const nextScroll = targetX - viewportWidth * 0.50;
        scrollElement.scrollLeft = Math.max(0, Math.min(maxScroll, nextScroll));
      },

      reset() {
        previousRatio = null;
        scrollElement.scrollLeft = 0;
      },

      setEnabled(value) {
        const nextEnabled = Boolean(value);
        if (enabled !== nextEnabled) {
          previousRatio = null;
        }
        enabled = nextEnabled;
      }
    };
  }

  window.PekoSvgTimeline = {
    createFollowController,
    createRulerLayout,
    drawHorizontalRuler,
    drawRulerCorner,
    drawTickExtensions,
    drawVerticalRuler,
    getGuideStrokeWidth,
    selectRulerLabels,
    rulerSpanFits,
    measureRulerText,
    getTickExtensionLines,
    getHeight,
    resolveHeight: getHeight,
    syncViewBox,
    setViewBox: syncViewBox,
    observeResize
  };
})();

// END OF FILE
