// Shared meters module behavior
// pekosoft.net/js/meters.js

(function () {
  const metersContainer = document.getElementById('meters-container');
  if (!metersContainer) return;

  const metersLayout = document.getElementById('meters-all-layout');
  const path = (window.location.pathname || '').toLowerCase();

  const canvasByMode = {
    spectroscope: document.getElementById('frequency-analyzer'),
    spectrogram: document.getElementById('spectrogram'),
    level: document.getElementById('volume-meter'),
    loudness: document.getElementById('loudness-meter'),
    oscilloscope: document.getElementById('waveform'),
    wavescope: document.getElementById('wavescope'),
    phasescope: document.getElementById('phasescope'),
    bit_meter: document.getElementById('bit-meter')
  };

  const buttonByMode = {
    spectroscope: document.getElementById('tool-spectroscope-button'),
    spectrogram: document.getElementById('tool-spectrogram-button'),
    level: document.getElementById('tool-level-button'),
    loudness: document.getElementById('tool-loudness-button'),
    oscilloscope: document.getElementById('tool-oscilloscope-button'),
    wavescope: document.getElementById('tool-wavescope-button'),
    phasescope: document.getElementById('tool-phasescope-button'),
    bit_meter: document.getElementById('tool-bit-meter-button')
  };

  const guidesButton = document.getElementById('tool-guides-button');
  const brightButton = document.getElementById('tool-bright-button');
  const colorButton = document.getElementById('tool-color-button');
  const rulersButton = document.getElementById('tool-rulers-button');
  const allMetersButton = document.getElementById('meters-all-button');
  const titlesButton = document.getElementById('meters-titles-button');
  const preButton = document.getElementById('meters-pre-button');
  const monoButton = document.getElementById('meters-mono-button');
  const freezeButton = document.getElementById('meters-freeze-button');
  const loudnessReset = document.getElementById('meters-loudness-reset-button');
  const crosshairButton = document.getElementById('meters-crosshair-button');
  const nextButton = document.getElementById('meters-next-button');
  const playMetersButton = document.getElementById('meters-play-button');
  const saveButton = document.getElementById('meters-save-button');
  const copyButton = document.getElementById('meters-copy-button');
  const timelineUtils = window.PekoSvgTimeline;
  const availableModes = Object.keys(canvasByMode).filter((mode) => !!canvasByMode[mode]);
  if (!availableModes.length) return;

  const frameByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, document.getElementById(`meters-frame-${mode}`)
  ]));
  const visibleModes = availableModes.filter((mode) => {
    const button = buttonByMode[mode];
    const frame = frameByMode[mode];
    return button && frame && !button.hidden && !frame.hidden;
  });
  if (!visibleModes.length) return;
  const rulerLayoutByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, frameByMode[mode].querySelector('.meters-ruler-layout')
  ]));
  const meterPlotByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, frameByMode[mode].querySelector('.meter-plot')
  ]));
  const crosshairOverlayByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, frameByMode[mode].querySelector('.meters-crosshair')
  ]));
  const crosshairTooltipByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, document.getElementById(`meters-crosshair-tooltip-${mode}`)
  ]));
  const rulerCornerByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, document.getElementById(`meters-ruler-corner-${mode}`)
  ]));
  const horizontalRulerByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, document.getElementById(`meters-horizontal-ruler-${mode}`)
  ]));
  const verticalRulerByMode = Object.fromEntries(availableModes.map((mode) => [
    mode, document.getElementById(`meters-vertical-ruler-${mode}`)
  ]));

  const release = (path.split('/').pop() || 'index.php').replace(/\.php$/i, '') || 'index';
  const storagePrefix = `meters.${document.body?.dataset?.toolStorage || release}`;

  function getSavedMode() {
    const saved = localStorage.getItem(`${storagePrefix}.mode`);
    if (visibleModes.includes(saved)) return saved;
    return visibleModes.includes('oscilloscope') ? 'oscilloscope' : visibleModes[0];
  }

  function getSavedAllMetersMode() {
    return localStorage.getItem(`${storagePrefix}.view_mode`) === 'all';
  }

  function getSavedGuides() {
    const saved = localStorage.getItem(`${storagePrefix}.guides`);
    return saved === null ? localStorage.getItem('global.guides') !== 'false' : saved === 'on';
  }

  function getSavedBright() {
    const saved = localStorage.getItem(`${storagePrefix}.bright`);
    return saved === null
      ? (window.PekoBrightGuides?.getGlobal() || false)
      : saved === 'on';
  }

  function getSavedRulers() {
    const saved = localStorage.getItem(`${storagePrefix}.rulers`);
    return saved === null ? window.PekoRulers.getGlobal() : saved === 'on';
  }

  function getSavedMulticolor() {
    const saved = localStorage.getItem(`${storagePrefix}.multicolor`);
    return saved === null
      ? localStorage.getItem('global.multicolor') !== 'false'
      : saved === 'on';
  }

  function resizeCanvasToDisplaySize(canvas, ctx) {
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width * dpr));
    const height = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      let previousImage = null;
      const oldWidth = canvas.width;
      const oldHeight = canvas.height;

      if (oldWidth > 0 && oldHeight > 0) {
        previousImage = document.createElement('canvas');
        previousImage.width = oldWidth;
        previousImage.height = oldHeight;
        const previousCtx = previousImage.getContext('2d');
        if (previousCtx) {
          previousCtx.drawImage(canvas, 0, 0);
        }
      }

      canvas.width = width;
      canvas.height = height;

      if (previousImage) {
        const logicalOldWidth = oldWidth / dpr;
        const logicalOldHeight = oldHeight / dpr;
        const logicalNewWidth = width / dpr;
        const logicalNewHeight = height / dpr;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.drawImage(previousImage, 0, 0, logicalOldWidth, logicalOldHeight, 0, 0, logicalNewWidth, logicalNewHeight);
        ctx.restore();
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  let colorGrey1 = getComputedStyle(document.documentElement).getPropertyValue('--grey1').trim();
  let guideColor = colorGrey1;
  const meterLabelFont = '12px Arial, sans-serif';

  function snapGuideCoordinate(value) {
    const dpr = window.devicePixelRatio || 1;
    return (Math.round((value * dpr) - 0.5) + 0.5) / dpr;
  }

  function setCrispGuideStroke(ctx) {
    ctx.lineWidth = 1 / (window.devicePixelRatio || 1);
  }

  function frequencyToSpectrumX(freqHz, width, sampleRate) {
    const fMin = 20;
    const nyquist = Math.max(fMin + 1, sampleRate / 2);
    if (freqHz <= fMin) return 0;
    if (freqHz >= nyquist) return width;
    return width * Math.log(freqHz / fMin) / Math.log(nyquist / fMin);
  }

  function getWaveformDbTicks(height, centerY, amplitude, channelLabel = '') {
    const minusSixDbGain = Math.pow(10, -6 / 20);
    return [
      { label: '0 dB', offset: -1 },
      { label: '-6 dB', offset: -minusSixDbGain },
      { label: channelLabel ? `${channelLabel} -∞` : '-∞', offset: 0 },
      { label: '-6 dB', offset: minusSixDbGain },
      { label: '0 dB', offset: 1 }
    ].map(({ label, offset }) => ({
      position: Math.max(0, Math.min(height - 1, Math.floor(centerY + offset * amplitude))),
      label,
      labelPosition: offset === -1 && !channelLabel ? 'below' : 'above'
    }));
  }

  function drawBrightGuideBoundary(ctx, width, height, completeFrame = false) {
    if (plotsFullscreen) return;
    if (!brightGuides) return;

    const dpr = window.devicePixelRatio || 1;
    const lineWidth = 1 / dpr;
    ctx.save();
    ctx.fillStyle = guideColor;
    if (!rulersOn || completeFrame) {
      ctx.fillRect(0, 0, width, lineWidth);
    }
    ctx.fillRect(Math.max(0, width - lineWidth), 0, lineWidth, height);
    ctx.fillRect(0, Math.max(0, height - lineWidth), width, lineWidth);
    if (!rulersOn || completeFrame) {
      ctx.fillRect(0, 0, lineWidth, height);
    }
    ctx.restore();
  }

  function buildMeterPlotBitmap(mode) {
    const bitmap = buildTimelineBitmap(meterPlotByMode[mode]);
    if (!bitmap) throw new Error('No Meters bitmap is available to export.');
    if (guidesOn && brightGuides) {
      const ctx = bitmap.getContext('2d');
      if (!ctx) throw new Error('Could not draw the Meters bitmap outline.');
      const dpr = window.devicePixelRatio || 1;
      ctx.save();
      ctx.scale(dpr, dpr);
      drawBrightGuideBoundary(ctx, bitmap.width / dpr, bitmap.height / dpr, true);
      ctx.restore();
    }
    return bitmap;
  }

  function buildMeterBitmap() {
    const modes = getDisplayedModes();
    if (!modes.length) throw new Error('No Meters view is available to export.');
    const bitmap = allMetersOn ? buildCombinedMeterBitmap(modes) : buildMeterPlotBitmap(modes[0]);
    return addBitmapBackground(bitmap);
  }

  function buildCombinedMeterBitmap(modes) {
    const dpr = window.devicePixelRatio || 1;
    const layout = document.getElementById('meters-all-layout');
    const layoutStyle = getComputedStyle(layout);
    const columnGap = Math.round(parseFloat(layoutStyle.columnGap) * dpr);
    const rowGap = Math.round(parseFloat(layoutStyle.rowGap) * dpr);
    const rows = [];
    for (const mode of modes) {
      const frame = frameByMode[mode];
      const top = frame.getBoundingClientRect().top;
      if (rows.at(-1)?.top !== top) rows.push({ top, tiles: [] });
      const label = frame.querySelector('.meter-mode-label');
      rows.at(-1).tiles.push({
        label,
        labelHeight: titlesOn ? Math.round(label.getBoundingClientRect().height * dpr) : 0,
        plot: buildMeterPlotBitmap(mode)
      });
    }

    const columnWidths = [];
    for (const { tiles } of rows) {
      tiles.forEach(({ plot }, column) => {
        columnWidths[column] = Math.max(columnWidths[column] || 0, plot.width);
      });
    }
    const rowHeights = rows.map(({ tiles }) =>
      Math.max(...tiles.map(({ plot, labelHeight }) => plot.height + labelHeight)));
    const output = document.createElement('canvas');
    output.width = columnWidths.reduce((sum, width) => sum + width, 0) + columnGap * (columnWidths.length - 1);
    output.height = rowHeights.reduce((sum, height) => sum + height, 0) + rowGap * (rows.length - 1);
    const ctx = output.getContext('2d');
    if (!ctx) throw new Error('Could not draw the combined Meters bitmap.');
    let y = 0;
    rows.forEach(({ tiles }, row) => {
      let x = 0;
      tiles.forEach(({ label, labelHeight, plot }, column) => {
        if (!labelHeight) {
          ctx.drawImage(plot, x, y);
          x += columnWidths[column] + columnGap;
          return;
        }
        const style = getComputedStyle(label);
        const inset = parseFloat(style.paddingLeft) * dpr;
        const divider = Math.round(parseFloat(style.borderBottomWidth) * dpr);
        ctx.fillStyle = style.borderBottomColor;
        ctx.fillRect(x, y + labelHeight - divider, plot.width, divider);
        ctx.fillStyle = style.color;
        ctx.font = `${style.fontWeight} ${parseFloat(style.fontSize) * dpr}px ${style.fontFamily}`;
        ctx.textBaseline = 'middle';
        ctx.fillText(label.textContent.trim(), x + inset, y + (labelHeight - divider) / 2, plot.width - 2 * inset);
        ctx.drawImage(plot, x, y + labelHeight);
        x += columnWidths[column] + columnGap;
      });
      y += rowHeights[row] + rowGap;
    });
    return output;
  }

  function getLevelLaneLayout(height, channels) {
    const gap = channels > 1 ? Math.min(16, height / 4) : 0;
    return { gap, laneHeight: (height - gap) / channels };
  }

  const loudnessMin = -41;
  const loudnessMax = -5;
  const loudnessLabels = [['integrated', 'I'], ['shortTerm', 'S'], ['momentary', 'M']];
  const loudnessName = { momentary: 'Momentary', shortTerm: 'Short-term', integrated: 'Integrated' };
  const loudnessRatio = (value) => Math.max(0, Math.min(1, (value - loudnessMin) / (loudnessMax - loudnessMin)));
  const formatLUFS = (value) => value === -Infinity ? '−∞' : Number.isFinite(value) ? value.toFixed(3) : '–';
  const loudnessCapture = canvasByMode.loudness?.dataset?.workletUrl
    ? window.PekoLoudnessMeter?.createCapture(canvasByMode.loudness.dataset.workletUrl, () => {
      if (!frozen) meterNeedsRedraw = true;
    }) : null;
  let frozenLoudness = null;

  function readLoudness() {
    return (frozen ? frozenLoudness : loudnessCapture?.read()) || { status: 'unavailable' };
  }

  function getLoudnessLayout(width, height) {
    const lane = Math.min(24, height * 0.16);
    const graphBottom = Math.max(0, height - lane * 3 - 3);
    const left = 22;
    const right = Math.max(left + 1, width - (width >= 310 ? 101 : 73));
    const x = value => left + (right - left) * loudnessRatio(value);
    return { lane, graphBottom, left, right, x };
  }

  function loudnessTickLevels(width) {
    return width >= 500 ? [-41, -38, -35, -32, -29, -26, -23, -20, -17, -14, -11, -8, -5]
      : width >= 260 ? [-41, -35, -29, -23, -17, -11, -5] : [-41, -23, -5];
  }

  function getMeterTicks(mode, width, height, source) {
    if (mode === 'loudness') {
      const { x } = getLoudnessLayout(width, height);
      return {
        horizontal: loudnessTickLevels(width).map(level => ({
          position: x(level), label: String(level),
          labelPosition: level === loudnessMax ? 'before' : 'after'
        })),
        vertical: [], labels: []
      };
    }
    if (mode === 'bit_meter') {
      const { rowTop, rowHeight, channelWidth, rightStart, channels } = getBitMeterGeometry(width, height, source);
      const labeledRows = getBitMeterRows(rowHeight);
      return {
        horizontal: [
          { position: 1, label: '100%', labelPosition: 'after' },
          { position: channelWidth, label: '0%', labelPosition: 'before' },
          ...(channels > 1 ? [
            { position: rightStart, label: '0%', labelPosition: 'after' },
            { position: width - 1, label: '100%', labelPosition: 'before' }
          ] : [])
        ],
        vertical: Array.from({ length: 34 }, (_, boundary) => ({
          position: rowTop + boundary * rowHeight,
          label: ''
        })),
        labels: labeledRows.map((row) => ({
          position: rowTop + (row + 0.5) * rowHeight,
          label: row === 0 ? 'Over' : `${row}`
        }))
      };
    }
    if (mode === 'phasescope') {
      const { centerX, centerY, radius } = getPhasescopeGeometry(width, height);
      return {
        horizontal: [-1, 0, 1].map((value) => ({
          position: centerX + value * radius,
          label: value > 0 ? '+1' : `${value}`
        })),
        vertical: [1, 0, -1].map((value) => ({
          position: centerY - value * radius,
          label: value > 0 ? '+1' : `${value}`,
          labelPosition: value === 1 ? 'below' : 'above'
        }))
      };
    }
    if (mode === 'spectrogram') {
      const top = getSpectrogramTopFrequency(source);
      const lanes = getSpectrumLanes(height, source);
      return {
        horizontal: Array.from({ length: 5 }, (_, index) => {
          const seconds = (index - 4) * (spectrogramDuration / 5);
          return { position: (1 + seconds / spectrogramDuration) * (width - 1),
            label: seconds + ' s', labelPosition: seconds === 0 ? 'before' : 'after' };
        }),
        labels: lanes.filter((lane) => lane.label).map((lane) => ({ position: lane.top + 6, label: lane.label })),
        vertical: lanes.flatMap((lane) => {
          let lastLabel = lane.label ? 10 : -Infinity;
          return [top, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20]
            .filter((frequency, index) => index === 0 || frequency < top * 0.8)
            .map((frequency) => {
              const offset = Math.max(0, lane.height - 1) * Math.log(top / frequency) / Math.log(top / 20);
              const labelY = offset + (frequency === top ? 24 : -5);
              const showLabel = labelY < lane.height - 2 && labelY - lastLabel >= 13;
              if (showLabel) lastLabel = labelY;
              return {
                position: lane.top + offset,
                label: showLabel ? (frequency >= 1000 ? frequency / 1000 + 'k' : String(frequency)) : '',
                labelPosition: frequency === top ? 'below' : 'above'
              };
            });
        })
      };
    }
    if (mode === 'spectroscope') {
      const sampleRate = source?.sampleRate || 44100;
      const lanes = getSpectrumLanes(height, source);
      return {
        horizontal: [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]
          .filter((freq) => freq <= sampleRate / 2)
          .map((freq) => ({
            position: Math.max(0, Math.min(width - 1, Math.floor(frequencyToSpectrumX(freq, width, sampleRate)))),
            label: freq >= 1000 ? `${freq / 1000}k` : `${freq}`
          })),
        labels: lanes.filter(({ label }) => label).map(({ top, label }) => ({ position: top + 6, label })),
        vertical: lanes.flatMap(({ top, height, label }) => {
          let lastLabel = label ? 10 : -Infinity;
          return [0, -12, -24, -36, -48, -60].map((db) => {
            const offset = Math.max(0, Math.min(height - 1, Math.floor(-db / 60 * height)));
            const labelY = offset + (db === 0 ? 24 : -5);
            const showLabel = !label || (labelY - lastLabel >= 13 && labelY < height - 2);
            if (showLabel) lastLabel = labelY;
            return { position: top + offset, label: showLabel ? String(db) : '',
              labelPosition: db === 0 ? 'below' : 'above' };
          });
        })
      };
    }
    if (mode === 'level') {
      const channels = (source?.channelCount || (isVisualMono() ? 1 : 2)) > 1 ? 2 : 1;
      const { gap, laneHeight } = getLevelLaneLayout(height, channels);
      return {
        horizontal: getLevelHorizontalTicks(width),
        vertical: [{ position: height / 2, label: '' }],
        labels: channels > 1
          ? [
            { position: laneHeight / 2, label: 'L' },
            { position: laneHeight + gap + laneHeight / 2, label: 'R' }
          ]
          : [{ position: height / 2 - 9, label: 'M' }]
      };
    }
    const stereo = mode === 'wavescope' && (source?.channelCount || 1) > 1;
    return {
      horizontal: getMeterTimeTicks(mode, width, source),
      vertical: stereo
        ? [
          ...getWaveformDbTicks(height, height * 0.25, height * 0.18, 'L'),
          ...getWaveformDbTicks(height, height * 0.75, height * 0.18, 'R')
        ]
        : getWaveformDbTicks(height, height / 2, height / 2)
    };
  }

  function getLevelHorizontalTicks(width) {
    const ctx = canvasByMode.level.getContext('2d');
    if (!ctx) return [];
    width = Math.floor(width);
    const ticks = [-60, -40, -24, -12, -6, -3, 0].map((db) => ({
      position: Math.max(0, Math.min(width - 1, Math.floor(width * Math.pow(10, db / 20)))),
      label: `${db} dB`,
      labelPosition: db === 0 ? 'before' : 'after'
    }));
    ctx.save();
    ctx.font = meterLabelFont;
    const endLabelLeft = width - 0.5 - 3 - ctx.measureText('0 dB').width;
    let labelRight = 0;
    const visibleTicks = ticks.filter((tick) => {
      const labelWidth = ctx.measureText(tick.label).width;
      const labelLeft = tick.labelPosition === 'before'
        ? endLabelLeft
        : tick.position + 0.5 + 3;
      const labelEnd = labelLeft + labelWidth;
      if (tick.position < 12 || labelLeft < labelRight + 4 || labelEnd > width
        || (tick.labelPosition !== 'before' && labelEnd + 4 > endLabelLeft)) {
        return false;
      }
      labelRight = labelEnd;
      return true;
    });
    ctx.restore();
    return visibleTicks;
  }

  function getMeterTimeTicks(mode, width, source) {
    const scrolling = mode === 'wavescope';
    const duration = scrolling
      ? Math.max(0, Math.floor(width) - 1) / wavescopeState.sampleRateHz
      : oscilloscopeWindowSize / (source?.sampleRate || 44100) * 1000;
    if (duration <= 0) return [];

    const targetStep = duration / Math.max(1, Math.floor(width / 80));
    const magnitude = Math.pow(10, Math.floor(Math.log10(targetStep)));
    const step = [1, 2, 5, 10].find((factor) => factor * magnitude >= targetStep) * magnitude;
    const decimals = Math.max(0, -Math.floor(Math.log10(step)));
    const ticks = [];
    for (let i = 1; i * step < duration; i++) {
      const value = i * step;
      ticks.push({
        position: scrolling
          ? Math.floor(width) - 1 - value * wavescopeState.sampleRateHz
          : value / duration * width,
        label: `${scrolling ? '-' : ''}${value.toFixed(decimals)} ${scrolling ? 's' : 'ms'}`
      });
    }
    if (scrolling) {
      ticks.push({ position: Math.max(0, Math.floor(width) - 1), label: '0 s', labelPosition: 'before' });
    }
    return ticks.sort((a, b) => a.position - b.position);
  }

  const rulerRenderKey = {};

  function drawMeterRulers(source, mode = activeMode) {
    const rulerLayout = rulerLayoutByMode[mode];
    const rulerCorner = rulerCornerByMode[mode];
    const horizontalRuler = horizontalRulerByMode[mode];
    const verticalRuler = verticalRulerByMode[mode];
    rulerLayout.classList.toggle('timeline-rulers-hidden', !rulersOn);
    const canvas = canvasByMode[mode];
    const { width, height } = canvas.getBoundingClientRect();
    const key = [mode, width, height, source?.sampleRate, source?.channelCount, isVisualMono(), guideColor, rulersOn].join(':');
    if (key === rulerRenderKey[mode]) return;
    rulerRenderKey[mode] = key;
    meterNeedsRedraw = true;
    if (!rulersOn) return;

    const ticks = getMeterTicks(mode, width, height, source);
    verticalRuler.setAttribute('aria-label', mode === 'loudness' ? 'Loudness ruler' : mode === 'level'
      ? 'Meter channel ruler'
      : mode === 'bit_meter' ? 'Meter bit position ruler'
      : mode === 'phasescope' ? 'Meter mid amplitude ruler'
        : mode === 'spectrogram' ? 'Spectrogram frequency ruler' : 'Meter decibel ruler');
    horizontalRuler.setAttribute('aria-label', mode === 'loudness' ? 'Loudness in LUFS' : mode === 'phasescope'
      ? 'Meter side amplitude ruler'
      : mode === 'bit_meter' ? 'Meter bit occurrence ruler'
        : mode === 'spectrogram' ? 'Spectrogram time ruler' : 'Meter horizontal ruler');
    timelineUtils.syncViewBox(verticalRuler, 48, height);
    timelineUtils.drawVerticalRuler(verticalRuler, {
      width: 48, height, ticks: ticks.vertical.map(tick => ({ ...tick, drawLine: tick.position > 0 })),
      labels: ticks.labels, color: guideColor, bright: brightGuides, sideBorders: true,
      topBorder: false
    });
    timelineUtils.syncViewBox(horizontalRuler, width, 24);
    timelineUtils.drawHorizontalRuler(horizontalRuler, {
      width, height: 24, ticks: ticks.horizontal, color: guideColor,
      bright: brightGuides, sideBorders: true, leftBorder: false,
      labelBaseline: mode === 'level' ? 14 : undefined
    });
    if (mode !== 'level') {
      let labelRight = 0;
      horizontalRuler.querySelectorAll('text').forEach((label) => {
        const bounds = label.getBBox();
        if (bounds.x < labelRight + 4 || bounds.x + bounds.width > width) {
          label.remove();
        } else {
          labelRight = bounds.x + bounds.width;
        }
      });
    }
    timelineUtils.syncViewBox(rulerCorner, 48, 24);
    timelineUtils.drawRulerCorner(rulerCorner, {
      width: 48, height: 24, color: guideColor, bright: brightGuides,
      title: mode === 'loudness' ? 'LUFS' : mode === 'level' ? '' : mode === 'phasescope' ? 'M/S'
        : mode === 'bit_meter' ? 'Bit' : mode === 'spectrogram' ? 'Hz' : 'dB', sideBorders: true
    });
  }

  const spectrogramDuration = 10;
  const spectrogramRate = 30;
  const spectrogramColumns = spectrogramDuration * spectrogramRate;
  const spectrogramRows = 192;
  const spectrogramFloor = -90;
  const spectrogramColorStartDb = -36;
  const spectrogramColorPeakDb = -12;
  const spectrogramState = {
    source: null,
    left: null,
    right: null,
    sampleRate: 0,
    channels: [],
    next: 0,
    count: 0,
    nextCaptureMs: null,
    image: null,
    context: null,
    strip: null,
    levelColors: null,
    palette: null,
    color: null
  };

  function getSpectrogramTopFrequency(source) {
    return Math.min(20000, (source?.sampleRate || 44100) / 2);
  }

  function getSpectrogramFrequency(ratio, source) {
    return 20 * Math.pow(getSpectrogramTopFrequency(source) / 20, 1 - ratio);
  }

  function getSpectrumLanes(height, source) {
    if (!(source?.channelCount > 1)) return [{ top: 0, height, label: '' }];
    const gap = Math.min(height, 4);
    const laneHeight = Math.floor((height - gap) / 2);
    return [{ top: 0, height: laneHeight, label: 'L' },
      { top: height - laneHeight, height: laneHeight, label: 'R' }];
  }

  function resetSpectrogram() {
    const state = spectrogramState;
    state.next = 0;
    state.count = 0;
    state.nextCaptureMs = null;
    state.channels.forEach(({ levels }) => levels.fill(0));
  }

  function createSpectrogramChannel(analyser, source) {
    const count = analyser.frequencyBinCount;
    const binHz = source.sampleRate / analyser.fftSize;
    const clampBin = (bin) => Math.max(1, Math.min(count - 1, bin));
    const bands = count > 1 ? Array.from({ length: spectrogramRows }, (_, row) => {
      const low = getSpectrogramFrequency((row + 1) / spectrogramRows, source) / binHz;
      const high = getSpectrogramFrequency(row / spectrogramRows, source) / binHz;
      const first = clampBin(Math.ceil(low));
      const last = clampBin(Math.floor(high));
      const nearest = clampBin(Math.round((low + high) / 2));
      return first <= last ? [first, last] : [nearest, nearest];
    }) : [];
    return { analyser, bands, bins: new Float32Array(count),
      levels: new Uint8Array(spectrogramColumns * spectrogramRows) };
  }

  const frequencyTaps = new WeakMap();

  function getFrequencyTap(analyser) {
    const context = analyser?.context;
    if (!context || !Number.isFinite(context.sampleRate)) return analyser ?? null;

    const fftSize = Math.min(32768, 2 ** Math.ceil(Math.log2(context.sampleRate * 0.075)));
    if (analyser.fftSize >= fftSize) return analyser;
    let tap = frequencyTaps.get(analyser);
    if (!tap) {
      // Keep short attacks in view without changing the waveform or playback path.
      tap = context.createAnalyser();
      tap.fftSize = fftSize;
      tap.smoothingTimeConstant = analyser.smoothingTimeConstant;
      analyser.connect(tap);
      frequencyTaps.set(analyser, tap);
    }
    return tap;
  }

  function syncSpectrogramSource(source) {
    const state = spectrogramState;
    const stereo = source?.channelCount > 1;
    const unavailable = stereo && missingStereoChannels('spectrogram', source);
    const left = unavailable ? null : getFrequencyTap(stereo ? source.analyserLeft : source?.analyser);
    const right = stereo && !unavailable ? getFrequencyTap(source.analyserRight) : null;
    const sampleRate = source?.sampleRate ?? 0;
    const analysers = left ? (right ? [left, right] : [left]) : [];
    const keepHistory = isMeterPointSwitch(state.source, source) && state.channels.length === analysers.length;
    state.source = source;
    if (state.left === left && state.right === right && state.sampleRate === sampleRate
      && state.channels.every(({ analyser, bins }) => bins.length === analyser.frequencyBinCount)) return false;
    if (!keepHistory) resetSpectrogram();
    state.left = left;
    state.right = right;
    state.sampleRate = sampleRate;
    state.channels = analysers.map((analyser, index) => {
      const channel = createSpectrogramChannel(analyser, source);
      if (keepHistory) channel.levels = state.channels[index].levels;
      return channel;
    });
    return true;
  }

  function paintSpectrogramColumn(column) {
    const state = spectrogramState;
    for (const [channel, { levels }] of state.channels.entries()) {
      for (let row = 0; row < spectrogramRows; row++) {
        const level = levels[column * spectrogramRows + row];
        const { r, g, b } = state.levelColors[level];
        const pixel = (channel * spectrogramRows + row) * 4;
        state.strip.data[pixel] = r;
        state.strip.data[pixel + 1] = g;
        state.strip.data[pixel + 2] = b;
        state.strip.data[pixel + 3] = level;
      }
    }
    state.context.putImageData(state.strip, column, 0);
  }

  function renderSpectrogram(ctx, canvas, source, timestamp = null) {
    const state = spectrogramState;
    syncSpectrogramSource(source);
    resizeCanvasToDisplaySize(canvas, ctx);
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    if (timestamp === null) state.nextCaptureMs = null;

    let updatedColumn = null;
    const interval = 1000 / spectrogramRate;
    if (timestamp !== null && state.channels.length && state.channels.every(({ bands }) => bands.length)
      && (state.nextCaptureMs === null || timestamp + 0.5 >= state.nextCaptureMs)) {
      state.nextCaptureMs = state.nextCaptureMs === null || timestamp - state.nextCaptureMs >= interval
        ? timestamp + interval : state.nextCaptureMs + interval;
      updatedColumn = state.next;
      for (const { analyser, bins, bands, levels } of state.channels) {
        analyser.getFloatFrequencyData(bins);
        bands.forEach(([first, last], row) => {
          let level = spectrogramFloor;
          for (let bin = first; bin <= last; bin++) level = Math.max(level, bins[bin]);
          levels[updatedColumn * spectrogramRows + row] =
            Math.max(0, Math.min(255, Math.round(255 * (1 - level / spectrogramFloor))));
        });
      }
      state.next = (state.next + 1) % spectrogramColumns;
      state.count = Math.min(spectrogramColumns, state.count + 1);
    }

    // The ring texture stores color only; guides are composited separately.
    if (state.count && !state.image) {
      state.image = document.createElement('canvas');
      state.image.width = spectrogramColumns;
      state.context = state.image.getContext('2d');
    }
    if (state.count && state.strip?.height !== spectrogramRows * state.channels.length) {
      state.image.height = spectrogramRows * state.channels.length;
      state.strip = state.context.createImageData(1, state.image.height);
    }
    const lanes = getSpectrumLanes(height, source);
    ctx.clearRect(0, 0, width, height);
    if (state.count) {
      if (!state.levelColors || state.palette !== source.palette || state.color !== multicolorOn) {
        state.palette = source.palette;
        state.color = multicolorOn;
        // Frequency selects the row; only the measured dB level selects its color and opacity.
        state.levelColors = Array.from({ length: 256 }, (_, level) => {
          const db = spectrogramFloor - spectrogramFloor * level / 255;
          const intensity = (db - spectrogramColorStartDb) / (spectrogramColorPeakDb - spectrogramColorStartDb);
          return getMeterColor(source, 1 - intensity);
        });
        for (let column = 0; column < state.count; column++) paintSpectrogramColumn(column);
      } else if (updatedColumn !== null) {
        paintSpectrogramColumn(updatedColumn);
      }
      const first = (state.next - state.count + spectrogramColumns) % spectrogramColumns;
      const run = Math.min(state.count, spectrogramColumns - first);
      const step = width / spectrogramColumns;
      const left = (spectrogramColumns - state.count) * step;
      ctx.save();
      ctx.imageSmoothingQuality = 'high';
      lanes.forEach((lane, channel) => {
        if (!lane.height) return;
        // Downsampling without smoothing can drop a one-pixel tone entirely.
        ctx.imageSmoothingEnabled = lane.height * dpr < spectrogramRows;
        const row = channel * spectrogramRows;
        ctx.drawImage(state.image, first, row, run, spectrogramRows, left, lane.top, run * step, lane.height);
        if (run < state.count) {
          const rest = state.count - run;
          ctx.drawImage(state.image, 0, row, rest, spectrogramRows, left + run * step, lane.top, rest * step, lane.height);
        }
      });
      ctx.restore();
    }
    drawGuidesBehind('spectrogram', ctx, width, height, source);
    clearSpectrumLaneGap(ctx, width, lanes);
  }

  function clearSpectrumLaneGap(ctx, width, lanes) {
    if (lanes.length < 2) return;
    const [left, right] = lanes;
    // Keep guides out of the space between the stereo plots.
    ctx.clearRect(0, left.height, width, right.top - left.height);
  }

  const timeArray = new Uint8Array(2048);
  const timeArrayR = new Uint8Array(2048);
  const oscilloscopeWindowSize = 1536;
  const meterHistoryReleaseMs = 1400;
  const levelAverageMs = 600;

  const pausedFrameState = {
    oscilloscopeReady: false,
    oscilloscopeData: new Uint8Array(oscilloscopeWindowSize),
    spectrumReady: false,
    levelReady: false,
    levelLeft: 0,
    levelRight: 0,
    levelChannels: 1
  };

  const levelDisplayState = {
    source: null,
    left: 0,
    right: 0,
    leftHistory: { analyser: null, edge: 0, meanSquare: 0 },
    rightHistory: { analyser: null, edge: 0, meanSquare: 0 },
    frozenAtMs: null,
    lastUpdateMs: 0
  };

  const spectrumBarCount = 32;
  const spectrumChannels = Array.from({ length: 2 }, () => ({
    levels: new Float32Array(spectrumBarCount),
    peaks: new Float32Array(spectrumBarCount),
    bins: new Uint8Array(0),
    analyser: null,
    lastUpdateMs: 0
  }));
  let spectrumSampleRate = 0;
  let spectrumSource = null;

  function syncSpectrumSource(source) {
    const stereo = source?.channelCount > 1;
    const unavailable = missingStereoChannels('spectroscope', source);
    const left = unavailable ? null : getFrequencyTap(stereo ? source.analyserLeft : source?.analyser);
    const right = stereo && !unavailable ? getFrequencyTap(source.analyserRight) : null;
    const sampleRate = source?.sampleRate ?? 0;
    const keepHistory = isMeterPointSwitch(spectrumSource, source)
      && Boolean(spectrumChannels[0].analyser) === Boolean(left)
      && Boolean(spectrumChannels[1].analyser) === Boolean(right);
    spectrumSource = source;
    if (spectrumChannels[0].analyser === left && spectrumChannels[1].analyser === right
      && spectrumSampleRate === sampleRate) return false;
    spectrumSampleRate = sampleRate;
    spectrumChannels[0].analyser = left;
    spectrumChannels[1].analyser = right;
    if (keepHistory) return true;
    for (const channel of spectrumChannels) {
      channel.levels.fill(0);
      channel.peaks.fill(0);
      channel.lastUpdateMs = 0;
    }
    pausedFrameState.spectrumReady = false;
    return true;
  }

  const phasescopeState = {
    source: null,
    left: new Float32Array(0),
    right: new Float32Array(0),
    ready: false,
    correlation: null,
    correlationMin: null,
    correlationMax: null,
    correlationHistory: [],
    analyserLeft: null,
    analyserRight: null,
    warning: ''
  };

  const bitMeterState = {
    leftSamples: new Float32Array(0),
    rightSamples: new Float32Array(0),
    currentActivity: new Float32Array(33),
    left: new Float32Array(33),
    right: new Float32Array(33),
    lastUpdateMs: 0,
    ready: false,
    channels: 1,
    invalidSource: null
  };

  const wavescopeState = {
    source: null,
    leftAnalyser: null,
    rightAnalyser: null,
    historyMinL: [],
    historyMaxL: [],
    historyMinR: [],
    historyMaxR: [],
    width: 0,
    lastPushMs: 0,
    sampleRateHz: 90,
    smoothMinL: 0,
    smoothMaxL: 0,
    smoothMinR: 0,
    smoothMaxR: 0
  };

  function resetWavescopeHistory(width = wavescopeState.width || 0) {
    const size = Math.max(0, Math.floor(width));
    wavescopeState.width = size;
    wavescopeState.historyMinL = new Array(size).fill(null);
    wavescopeState.historyMaxL = new Array(size).fill(null);
    wavescopeState.historyMinR = new Array(size).fill(null);
    wavescopeState.historyMaxR = new Array(size).fill(null);
    wavescopeState.lastPushMs = 0;
    wavescopeState.smoothMinL = 0;
    wavescopeState.smoothMaxL = 0;
    wavescopeState.smoothMinR = 0;
    wavescopeState.smoothMaxR = 0;
  }

  function resizeWavescopeHistory(nextWidth) {
    const newSize = Math.max(1, Math.floor(nextWidth));

    // Ignore transient tiny widths during window drag/relayout,
    // otherwise history gets crushed and appears to disappear.
    if (wavescopeState.width > 0 && newSize < 32) {
      return;
    }

    if (wavescopeState.width === newSize) {
      return;
    }

    const oldSize = wavescopeState.width;
    const oldMinL = wavescopeState.historyMinL;
    const oldMaxL = wavescopeState.historyMaxL;
    const oldMinR = wavescopeState.historyMinR;
    const oldMaxR = wavescopeState.historyMaxR;

    const resize = (source) => {
      if (!oldSize || !Array.isArray(source) || !source.length) {
        return new Array(newSize).fill(null);
      }

      return newSize > oldSize
        ? new Array(newSize - oldSize).fill(null).concat(source)
        : source.slice(oldSize - newSize);
    };

    wavescopeState.width = newSize;
    wavescopeState.historyMinL = resize(oldMinL);
    wavescopeState.historyMaxL = resize(oldMaxL);
    wavescopeState.historyMinR = resize(oldMinR);
    wavescopeState.historyMaxR = resize(oldMaxR);
  }

  let activeMode = getSavedMode();
  if (!visibleModes.includes(activeMode)) {
    activeMode = visibleModes[0];
  }

  let guidesOn = getSavedGuides();
  let brightGuides = getSavedBright();
  let rulersOn = getSavedRulers();
  let multicolorOn = getSavedMulticolor();
  let crosshairOn = localStorage.getItem(`${storagePrefix}.crosshair`) === 'on';
  const crosshairPointerByMode = {};
  let frozen = false;
  let frozenSource = null;
  let monoOn = localStorage.getItem(`${storagePrefix}.mono`) === 'on';
  let frozenMonoOn = false;
  let preOn = Boolean(preButton) && localStorage.getItem(`${storagePrefix}.pre`) === 'on';
  let frozenPreOn = false;
  let meterNeedsRedraw = true;
  let plotsFullscreen = false;
  const wasMeterActiveByMode = Object.fromEntries(availableModes.map((mode) => [mode, false]));
  let allMetersOn = getSavedAllMetersMode();
  let titlesOn = localStorage.getItem(`${storagePrefix}.titles`) !== 'off';
  const enabledModes = new Set(visibleModes.filter((mode) =>
    localStorage.getItem(`${storagePrefix}.visible.${mode}`) !== 'off'
  ));
  let meterPalette = null;
  const meterReleaseMs = 350;

  function getReleasedMeterValue(currentValue, previousValue, release) {
    return currentValue >= previousValue ? currentValue : Math.max(currentValue, previousValue * release);
  }

  function formatCrosshairAmplitude(amplitude) {
    const magnitude = Math.abs(amplitude);
    return magnitude > 0 ? `${(20 * Math.log10(magnitude)).toFixed(1)} dBFS` : '-∞ dBFS';
  }

  function getCrosshairReadout(x, y, width, height, source, mode = activeMode) {
    if (missingStereoChannels(mode, source)) return 'Stereo unavailable';
    const sampleRate = source?.sampleRate || 44100;
    if (mode === 'loudness') {
      const { graphBottom, lane, left, right } = getLoudnessLayout(width, height);
      const cursor = loudnessMin + Math.max(0, Math.min(1, (x - left) / (right - left))) * (loudnessMax - loudnessMin);
      const reading = readLoudness();
      if (y < graphBottom) {
        const bins = reading.distribution?.bins || [];
        let matches = 0, total = 0;
        for (const { level, count } of bins) {
          total += count;
          if (Math.abs(level - cursor) < 0.5) matches += count;
        }
        return 'Level: ' + cursor.toFixed(3) + ' LUFS\n' + (total ? (100 * matches / total).toFixed(1) + '% near this level (±0.5 LU)' : 'No loudness history yet');
      }
      const index = Math.max(0, Math.min(2, Math.floor((y - graphBottom) / (lane || 1))));
      const [key] = loudnessLabels[index];
      return loudnessName[key] + ': ' + formatLUFS(reading[key]) + ' LUFS\nCursor: ' + cursor.toFixed(3) + ' LUFS';
    }
    if (mode === 'spectrogram') {
      const lanes = getSpectrumLanes(height, source);
      const channel = lanes.findIndex((lane) => y >= lane.top && y < lane.top + lane.height);
      if (channel < 0) return 'Between channels';
      const lane = lanes[channel];
      const ratio = (y - lane.top) / lane.height;
      const column = Math.min(spectrogramColumns - 1, Math.floor(x / width * spectrogramColumns));
      const row = Math.min(spectrogramRows - 1, Math.floor(ratio * spectrogramRows));
      const offset = spectrogramColumns - column - 1;
      const state = spectrogramState;
      const index = (state.next - 1 - offset + spectrogramColumns) % spectrogramColumns;
      const history = state.channels[channel]?.levels;
      const level = history && offset < state.count ? history[index * spectrogramRows + row] : null;
      const signal = level === null ? '-' : level === 0 ? '≤ ' + spectrogramFloor + ' dB'
        : (spectrogramFloor * (1 - level / 255)).toFixed(1) + ' dB';
      const label = lane.label ? 'Channel: ' + lane.label + '\n' : '';
      return label + 'Frequency: ' + getSpectrogramFrequency(ratio, source).toFixed(1)
        + ' Hz\nTime: ' + (-offset / spectrogramRate).toFixed(3) + ' s\nLevel: ' + signal;
    }
    if (mode === 'spectroscope') {
      const lanes = getSpectrumLanes(height, source);
      const channel = lanes.findIndex((lane) => y >= lane.top && y < lane.top + lane.height);
      if (channel < 0) return 'Between channels';
      const lane = lanes[channel];
      const frequency = 20 * Math.pow(Math.max(21, sampleRate / 2) / 20, x / width);
      const index = Math.min(spectrumBarCount - 1, Math.floor(x / width * spectrumBarCount));
      const level = spectrumChannels[channel].levels[index];
      const bar = pausedFrameState.spectrumReady ? `${(-60 + level * 60).toFixed(1)} dB` : '-';
      const label = lane.label ? `Channel: ${lane.label}\n` : '';
      const cursorDb = -60 * (y - lane.top) / lane.height;
      return `${label}Frequency: ${frequency.toFixed(1)} Hz\nCursor: ${cursorDb.toFixed(1)} dB\nBar: ${bar}`;
    }
    if (mode === 'level') {
      const channels = pausedFrameState.levelReady ? pausedFrameState.levelChannels : Math.min(2, source?.channelCount || (isVisualMono() ? 1 : 2));
      const { gap, laneHeight } = getLevelLaneLayout(height, channels);
      if (channels > 1 && y >= laneHeight && y < laneHeight + gap) return 'Between channels';
      const right = channels > 1 && y >= laneHeight + gap;
      const channel = channels > 1 ? (right ? 'R' : 'L') : 'M';
      const level = right ? pausedFrameState.levelRight : pausedFrameState.levelLeft;
      const signal = pausedFrameState.levelReady ? formatCrosshairAmplitude(level) : '-';
      return `Channel: ${channel}\nCursor: ${formatCrosshairAmplitude(x / width)}\nLevel: ${signal}`;
    }
    if (mode === 'phasescope') {
      const warning = getPhasescopeWarning(source);
      if (warning) return warning;
      const { centerX, centerY, radius, plotTop, plotHeight } = getPhasescopeGeometry(width, height);
      if (!radius || y < plotTop || y > plotTop + plotHeight) return 'Outside phase plot';
      const side = (x - centerX) / radius;
      const mid = (centerY - y) / radius;
      const correlation = hasPhasescopeData(source) && phasescopeState.correlation !== null
        ? phasescopeState.correlation.toFixed(2) : '-';
      return `Mid: ${mid.toFixed(3)} FS\nSide: ${side.toFixed(3)} FS\nL: ${(mid - side).toFixed(3)} FS  R: ${(mid + side).toFixed(3)} FS\nCorrelation: ${correlation}`;
    }
    if (mode === 'bit_meter') {
      const { rowTop, rowHeight, channelWidth, rightStart, channels } = getBitMeterGeometry(width, height, source);
      const row = Math.floor((y - rowTop) / rowHeight);
      if (row < 0 || row > 32) return '32-bit PCM activity';
      if (channels > 1 && x > channelWidth && x < rightStart) {
        return row === 0 ? 'Over: samples beyond full scale' : `Bit: ${row}${row === 1 ? ' (sign)' : row === 32 ? ' (least significant)' : ''}`;
      }
      const right = channels > 1 && x >= rightStart;
      const channel = channels > 1 ? (right ? 'R' : 'L') : 'M';
      const ratio = right ? (x - rightStart) / channelWidth : (channelWidth - x) / channelWidth;
      const value = (right ? bitMeterState.right : bitMeterState.left)[row];
      const signal = source && bitMeterState.ready ? `${(value * 100).toFixed(1)}%` : '-';
      const label = row === 0 ? 'Over' : `Bit ${row}${row === 1 ? ' (sign)' : row === 32 ? ' (least significant)' : ''}`;
      return `Channel: ${channel}\n${label}\nCursor: ${(Math.max(0, Math.min(1, ratio)) * 100).toFixed(1)}%\n${row === 0 ? 'Displayed overload' : 'Displayed activity'}: ${signal}`;
    }
    const stereo = mode === 'wavescope' && (source?.channelCount || 1) > 1;
    const right = stereo && y >= height / 2;
    const channel = stereo ? (right ? 'R' : 'L') : 'M';
    const centerY = stereo ? height * (right ? 0.75 : 0.25) : height / 2;
    const amplitude = (centerY - y) / (height * (stereo ? 0.18 : 0.5));
    const cursor = `Cursor: ${amplitude.toFixed(3)} FS (${formatCrosshairAmplitude(amplitude)})`;
    if (mode === 'wavescope') {
      const index = Math.min(Math.max(0, wavescopeState.width - 1), Math.floor(x));
      const min = (right ? wavescopeState.historyMinR : wavescopeState.historyMinL)[index];
      const max = (right ? wavescopeState.historyMaxR : wavescopeState.historyMaxL)[index];
      const signal = Number.isFinite(min) && Number.isFinite(max)
        ? `${min.toFixed(3)} to ${max.toFixed(3)} FS` : '-';
      const seconds = Math.min(0, (x - Math.max(0, Math.floor(width) - 1)) / wavescopeState.sampleRateHz);
      return `Time: ${seconds.toFixed(3)} s\nChannel: ${channel}\n${cursor}\nRange: ${signal}`;
    }
    const index = Math.min(oscilloscopeWindowSize - 1, Math.floor(x / width * oscilloscopeWindowSize));
    const signal = pausedFrameState.oscilloscopeReady
      ? ((pausedFrameState.oscilloscopeData[index] - 128) / 128).toFixed(3) + ' FS' : '-';
    return `Time: ${(x / width * oscilloscopeWindowSize / sampleRate * 1000).toFixed(2)} ms\n${cursor}\nSample: ${signal}`;
  }

  function updateCrosshair(mode) {
    if (!mode) {
      availableModes.forEach(updateCrosshair);
      return;
    }
    const crosshairOverlay = crosshairOverlayByMode[mode];
    const crosshairTooltip = crosshairTooltipByMode[mode];
    const crosshairPointer = crosshairPointerByMode[mode];
    if (plotsFullscreen || !crosshairOn || !crosshairPointer) {
      crosshairOverlay.hidden = true;
      return;
    }
    const rect = meterPlotByMode[mode].getBoundingClientRect();
    const isTouch = crosshairPointer.pointerType === 'touch';
    const x = isTouch ? crosshairPointer.x * rect.width : crosshairPointer.x - rect.left;
    const y = isTouch ? crosshairPointer.y * rect.height : crosshairPointer.y - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) {
      crosshairOverlay.hidden = true;
      return;
    }
    crosshairOverlay.style.setProperty('--meter-crosshair-x', `${Math.floor(x)}px`);
    crosshairOverlay.style.setProperty('--meter-crosshair-y', `${Math.floor(y)}px`);
    crosshairOverlay.hidden = false;
    const rawSource = frozen ? frozenSource : getSourceConfig(false);
    const source = mode === 'phasescope' || mode === 'loudness' || !isVisualMono() ? rawSource : downmixMeterSource(rawSource);
    const text = getCrosshairReadout(x, y, rect.width, rect.height, source, mode);
    if (crosshairTooltip.textContent !== text) crosshairTooltip.textContent = text;
    const tooltipWidth = crosshairTooltip.offsetWidth;
    const tooltipHeight = crosshairTooltip.offsetHeight;
    const left = x + 12 + tooltipWidth <= rect.width - 4 ? x + 12 : x - tooltipWidth - 12;
    const top = y + 12 + tooltipHeight <= rect.height - 4 ? y + 12 : y - tooltipHeight - 12;
    crosshairTooltip.style.left = `${Math.max(4, Math.min(rect.width - tooltipWidth - 4, left))}px`;
    crosshairTooltip.style.top = `${Math.max(4, Math.min(rect.height - tooltipHeight - 4, top))}px`;
  }

  function applyCrosshair(nextState, persist = true) {
    crosshairOn = !!nextState;
    if (persist) {
      localStorage.setItem(`${storagePrefix}.crosshair`, crosshairOn ? 'on' : 'off');
    }
    crosshairButton.classList.toggle('button-on', crosshairOn);
    crosshairButton.setAttribute('aria-pressed', String(crosshairOn));
    availableModes.forEach((mode) => {
      meterPlotByMode[mode].classList.toggle('meters-crosshair-on', crosshairOn);
      if (!crosshairOn && crosshairPointerByMode[mode]?.pointerType === 'touch') {
        delete crosshairPointerByMode[mode];
      }
    });
    updateCrosshair();
  }

  function moveCrosshair(event, mode) {
    const meterPlot = meterPlotByMode[mode];
    if (event.pointerType === 'touch') {
      if (!crosshairOn || !event.isPrimary) return;
      const rect = meterPlot.getBoundingClientRect();
      crosshairPointerByMode[mode] = {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
        pointerType: 'touch'
      };
    } else {
      crosshairPointerByMode[mode] = { x: event.clientX, y: event.clientY, pointerType: event.pointerType };
    }
    updateCrosshair(mode);
  }

  function leaveCrosshair(event, mode) {
    if (event.pointerType !== 'touch') clearCrosshair(mode);
  }

  function setupPlotGestures() {
    if (!metersLayout) return;
    const supportsFullscreen = Boolean(metersLayout.requestFullscreen && document.exitFullscreen);
    const swipeLockThreshold = 16;
    const swipeCommitThreshold = 60;
    let transitionPending = false;
    let touchStart = null;
    let lastTap = null;
    let lastTouchToggle = -Infinity;
    const isPlotsFullscreen = () => document.fullscreenElement === metersLayout;

    async function togglePlotsFullscreen() {
      if (!supportsFullscreen || transitionPending) return;
      transitionPending = true;
      try {
        if (isPlotsFullscreen()) await document.exitFullscreen();
        else await metersLayout.requestFullscreen();
      } catch (error) {
        console.warn('Meters fullscreen unavailable:', error);
      } finally {
        transitionPending = false;
      }
    }

    metersLayout.addEventListener('dblclick', (event) => {
      if (!supportsFullscreen || !event.target.closest('.meter-plot') || performance.now() - lastTouchToggle < 500) return;
      event.preventDefault();
      togglePlotsFullscreen();
    });

    // A single pointer tracks both swipes and double-taps without interrupting vertical scrolling.
    metersLayout.addEventListener('pointerdown', (event) => {
      if (event.pointerType !== 'touch') return;
      if (!event.isPrimary) {
        touchStart = lastTap = null;
        return;
      }
      const plot = event.target.closest('.meter-plot');
      touchStart = plot ? { plot, id: event.pointerId, x: event.clientX, y: event.clientY,
        time: performance.now(), axis: null } : null;
      if (!touchStart) lastTap = null;
    });

    function trackTouchAxis(start, event) {
      const dx = Math.abs(event.clientX - start.x);
      const dy = Math.abs(event.clientY - start.y);
      if (!start.axis && Math.max(dx, dy) >= swipeLockThreshold) {
        start.axis = dx > dy ? 'horizontal' : 'vertical';
      }
    }

    metersLayout.addEventListener('pointermove', (event) => {
      if (touchStart && touchStart.id === event.pointerId) trackTouchAxis(touchStart, event);
    });
    metersLayout.addEventListener('pointerup', (event) => {
      if (event.pointerType !== 'touch' || !event.isPrimary || touchStart?.id !== event.pointerId) return;
      const start = touchStart;
      touchStart = null;
      trackTouchAxis(start, event);
      if (start.axis) {
        lastTap = null;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (!allMetersOn && !crosshairOn && start.axis === 'horizontal' && Math.abs(dx) >= swipeCommitThreshold
          && Math.abs(dx) > Math.abs(dy)) {
          clearCrosshair(activeMode);
          stepMeter(dx < 0 ? 1 : -1);
        }
        return;
      }
      if (!supportsFullscreen) return;
      const time = performance.now();
      const distance = (point) => Math.hypot(point.x - event.clientX, point.y - event.clientY);
      if (time - start.time > 250 || distance(start) > 16) {
        lastTap = null;
        return;
      }
      if (lastTap?.plot === start.plot && time - lastTap.time < 350 && distance(lastTap) <= 24) {
        lastTap = null;
        lastTouchToggle = time;
        togglePlotsFullscreen();
      } else {
        lastTap = { plot: start.plot, x: event.clientX, y: event.clientY, time };
      }
    });
    metersLayout.addEventListener('pointercancel', () => { touchStart = lastTap = null; });

    if (!supportsFullscreen) return;
    document.addEventListener('fullscreenchange', () => {
      const next = isPlotsFullscreen();
      if (plotsFullscreen === next) return;
      plotsFullscreen = next;
      clearCrosshair();
      meterNeedsRedraw = true;
    });
    // Browsers normally handle Esc themselves; also handle it when dispatched to the page.
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isPlotsFullscreen()) togglePlotsFullscreen();
    });
  }

  function clearCrosshair(mode) {
    if (mode) {
      delete crosshairPointerByMode[mode];
      updateCrosshair(mode);
      return;
    }
    availableModes.forEach((meterMode) => {
      delete crosshairPointerByMode[meterMode];
      updateCrosshair(meterMode);
    });
  }

  function applyFreeze(nextState) {
    const applyNewMonoMode = !nextState && frozen && frozenMonoOn !== monoOn;
    if (nextState && !frozen) {
      frozenMonoOn = monoOn;
      frozenPreOn = preOn;
      frozenLoudness = loudnessCapture?.read() || null;
      levelDisplayState.frozenAtMs = performance.now();
    } else if (!nextState && frozen) {
      const pauseMs = performance.now() - levelDisplayState.frozenAtMs;
      if (levelDisplayState.lastUpdateMs) levelDisplayState.lastUpdateMs += pauseMs;
      for (const channel of spectrumChannels) {
        if (channel.lastUpdateMs) channel.lastUpdateMs += pauseMs;
      }
      levelDisplayState.frozenAtMs = null;
      frozenLoudness = null;
    }
    frozen = !!nextState;
    frozenSource = frozen ? getSourceConfig(false) : null;
    spectrogramState.nextCaptureMs = null;
    wavescopeState.lastPushMs = 0;
    freezeButton.classList.toggle('button-on', frozen);
    freezeButton.setAttribute('aria-pressed', String(frozen));
    updateMonoButton();
    if (applyNewMonoMode) resetChannelMeterHistory();
    meterNeedsRedraw = true;
  }

  function getDisplayedModes() {
    return allMetersOn ? visibleModes.filter((mode) => enabledModes.has(mode)) : [activeMode];
  }

  function updateMeterControls() {
    const hasDisplayedMeters = getDisplayedModes().length > 0;
    visibleModes.forEach((mode) => {
      const selected = allMetersOn ? enabledModes.has(mode) : mode === activeMode;
      const button = buttonByMode[mode];
      frameByMode[mode].classList.toggle('meter-disabled', !enabledModes.has(mode));
      frameByMode[mode].classList.toggle('active', mode === activeMode);
      canvasByMode[mode].classList.toggle('active', mode === activeMode);
      if (button) {
        button.classList.toggle('button-on', selected);
        button.setAttribute('aria-pressed', String(selected));
      }
    });
    [nextButton, playMetersButton].forEach((button) => {
      button.disabled = allMetersOn;
      button.classList.toggle('grey', allMetersOn);
    });
    if (titlesButton) {
      titlesButton.disabled = !allMetersOn;
      titlesButton.classList.toggle('grey', !allMetersOn);
    }
    [saveButton, copyButton].forEach((button) => {
      button.disabled = !hasDisplayedMeters;
      button.classList.toggle('grey', !hasDisplayedMeters);
    });
    updateMonoButton();
  }

  function applyMode(nextMode) {
    if (!visibleModes.includes(nextMode)) return;
    if (activeMode !== nextMode) wavescopeState.lastPushMs = 0;
    activeMode = nextMode;
    localStorage.setItem(`${storagePrefix}.mode`, activeMode);

    updateMeterControls();
    meterNeedsRedraw = true;
  }

  function applyAllMetersMode(nextState, persist = true) {
    allMetersOn = !!nextState;
    if (allMetersOn) applyMeterPlay(false);
    metersContainer.classList.toggle('meters-all-mode', allMetersOn);
    allMetersButton.classList.toggle('button-on', allMetersOn);
    allMetersButton.setAttribute('aria-pressed', String(allMetersOn));
    allMetersButton.title = allMetersOn ? 'Show one meter' : 'Show all meters';
    if (persist) {
      localStorage.setItem(`${storagePrefix}.view_mode`, allMetersOn ? 'all' : 'one');
    }
    updateMeterControls();
    meterNeedsRedraw = true;
    requestAnimationFrame(redrawMeterFrame);
  }

  function applyTitles(nextState, persist = true) {
    titlesOn = !!nextState;
    if (persist) {
      localStorage.setItem(`${storagePrefix}.titles`, titlesOn ? 'on' : 'off');
    }
    metersContainer.classList.toggle('meters-titles-off', !titlesOn);
    if (titlesButton) {
      titlesButton.classList.toggle('button-on', titlesOn);
      titlesButton.setAttribute('aria-pressed', String(titlesOn));
    }
    meterNeedsRedraw = true;
  }

  function applyGuides(nextState) {
    guidesOn = !!nextState;
    localStorage.setItem(`${storagePrefix}.guides`, guidesOn ? 'on' : 'off');
    if (guidesButton) {
      guidesButton.classList.toggle('button-on', guidesOn);
    }
    meterNeedsRedraw = true;
    requestAnimationFrame(redrawMeterFrame);
  }

  function applyBright(nextState, persist = true) {
    brightGuides = !!nextState;
    guideColor = brightGuides ? getComputedStyle(document.documentElement).getPropertyValue('--white').trim() : colorGrey1;
    if (persist) {
      localStorage.setItem(`${storagePrefix}.bright`, brightGuides ? 'on' : 'off');
    }
    if (brightButton) {
      brightButton.classList.toggle('button-on', brightGuides);
    }
    meterNeedsRedraw = true;
  }

  function applyRulers(nextState, persist = true) {
    rulersOn = !!nextState;
    if (persist) {
      localStorage.setItem(`${storagePrefix}.rulers`, rulersOn ? 'on' : 'off');
    }
    rulersButton.classList.toggle('button-on', rulersOn);
    rulersButton.setAttribute('aria-pressed', String(rulersOn));
    meterNeedsRedraw = true;
  }

  function applyMulticolor(nextState, persist = true) {
    multicolorOn = !!nextState;
    if (persist) {
      localStorage.setItem(`${storagePrefix}.multicolor`, multicolorOn ? 'on' : 'off');
    }
    if (colorButton) {
      colorButton.classList.toggle('button-on', multicolorOn);
    }
    meterNeedsRedraw = true;
  }

  function isVisualMono() {
    return frozen ? frozenMonoOn : monoOn;
  }

  function updateMonoButton() {
    if (!monoButton) return;
    const displayedModes = getDisplayedModes();
    const originalOnly = displayedModes.length > 0 && displayedModes.every(mode => mode === 'phasescope' || mode === 'loudness');
    monoButton.disabled = originalOnly;
    monoButton.classList.toggle('grey', originalOnly);
    monoButton.classList.toggle('button-on', monoOn && !originalOnly);
    monoButton.setAttribute('aria-pressed', String(monoOn && !originalOnly));
    monoButton.title = originalOnly ? (displayedModes[0] === 'phasescope' ? 'Phasescope uses original channels' : 'Loudness meter ignores Mono')
      : frozen && frozenMonoOn !== monoOn ? 'Mono display changes when Freeze is off' : 'Toggle mono visuals';
  }

  function resetChannelMeterHistory() {
    if (!(getSourceConfig(false)?.channelCount > 1)) return;
    availableModes.forEach((mode) => {
      if (mode !== 'oscilloscope' && mode !== 'phasescope' && mode !== 'loudness') clearMeterFrame(mode);
    });
    clearCrosshair();
  }

  function applyMono(nextState, persist = true) {
    const changed = monoOn !== !!nextState;
    monoOn = !!nextState;
    if (persist) localStorage.setItem(`${storagePrefix}.mono`, monoOn ? 'on' : 'off');
    updateMonoButton();
    if (changed && !frozen) {
      resetChannelMeterHistory();
      meterNeedsRedraw = true;
    }
  }

  function isMeterPointSwitch(previous, next) {
    return Boolean(previous?.preTap && next?.preTap
      && previous.preTap === next.preTap && previous.postTap === next.postTap
      && previous.mediaKey === next.mediaKey && previous.isPre !== next.isPre
      && previous.channelCount === next.channelCount && previous.sampleRate === next.sampleRate);
  }

  function applyPre(nextState, persist = true) {
    if (!preButton) return;
    const changed = preOn !== nextState;
    preOn = nextState;
    if (persist) localStorage.setItem(`${storagePrefix}.pre`, preOn ? 'on' : 'off');
    preButton.classList.toggle('button-on', preOn);
    preButton.setAttribute('aria-pressed', String(preOn));
    if (changed) meterNeedsRedraw = true;
  }

  function parseCssColorToRgb(input, fallback) {
    if (!input || typeof input !== 'string') return fallback;
    const value = input.trim();

    if (value.startsWith('#')) {
      const hex = value.slice(1);
      if (hex.length === 3) {
        return {
          r: parseInt(hex[0] + hex[0], 16),
          g: parseInt(hex[1] + hex[1], 16),
          b: parseInt(hex[2] + hex[2], 16)
        };
      }
      if (hex.length === 6) {
        return {
          r: parseInt(hex.slice(0, 2), 16),
          g: parseInt(hex.slice(2, 4), 16),
          b: parseInt(hex.slice(4, 6), 16)
        };
      }
    }

    const rgbMatch = value.match(/rgba?\(([^)]+)\)/i);
    if (rgbMatch) {
      const parts = rgbMatch[1].split(',').map((part) => parseFloat(part.trim()));
      if (parts.length >= 3) {
        return {
          r: Math.max(0, Math.min(255, Math.round(parts[0]))),
          g: Math.max(0, Math.min(255, Math.round(parts[1]))),
          b: Math.max(0, Math.min(255, Math.round(parts[2])))
        };
      }
    }

    return fallback;
  }

  function mixRgb(a, b, t) {
    return {
      r: Math.round(a.r + ((b.r - a.r) * t)),
      g: Math.round(a.g + ((b.g - a.g) * t)),
      b: Math.round(a.b + ((b.b - a.b) * t))
    };
  }

  function getMeterColor(source, ratio, reverse = false) {
    const t = Math.max(0, Math.min(1, ratio));
    if (!multicolorOn) return source.palette.primary;
    return reverse
      ? mixRgb(source.palette.primary, source.palette.secondary, t)
      : mixRgb(source.palette.secondary, source.palette.primary, t);
  }

  function getMeterColorStyle(source, ratio, reverse = false) {
    const rgb = getMeterColor(source, ratio, reverse);
    return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
  }

  function getMeterPalette() {
    if (meterPalette) return meterPalette;

    const fallbackSecondary = { r: 0, g: 96, b: 192 };
    const fallbackPrimary = { r: 0, g: 128, b: 255 };
    const fallbackWhite = { r: 255, g: 255, b: 255 };
    const css = getComputedStyle(document.documentElement);
    meterPalette = {
      secondary: parseCssColorToRgb(css.getPropertyValue('--color2'), fallbackSecondary),
      primary: parseCssColorToRgb(css.getPropertyValue('--color1'), fallbackPrimary),
      white: parseCssColorToRgb(css.getPropertyValue('--white'), fallbackWhite)
    };
    return meterPalette;
  }

  function downmixMeterSource(source) {
    // Use the existing main analyser for a visual downmix without changing the audio graph.
    return source?.channelCount > 1
      ? { ...source, analyserLeft: null, analyserRight: null, channelCount: 1 }
      : source;
  }

  function getSourceConfig(useMono = isVisualMono()) {
    const source = window.__pekosoftMetersSource;
    if (!source) return null;

    const tap = (frozen ? frozenPreOn : preOn) && source.pre ? source.pre : source;
    const analyser = tap.analyser || null;
    if (!analyser) return null;

    const analyserLeft = tap.analyserLeft || null;
    const analyserRight = tap.analyserRight || null;
    const channelCount = Number.isFinite(tap.channelCount) ? tap.channelCount : (analyserRight ? 2 : 1);
    const sampleRate = Number.isFinite(source.sampleRate) ? source.sampleRate : 44100;
    const configuration = {
      preTap: source.pre?.analyser,
      postTap: source.analyser,
      isPre: tap !== source,
      mediaKey: source.mediaElement?.currentSrc || '',
      analyser,
      analyserLeft,
      analyserRight,
      channelCount,
      sampleRate,
      loudnessChannelCount: tap.loudnessChannelCount,
      mediaElement: source.mediaElement || null,
      isActive: typeof source.isActive === 'function' ? source.isActive : null,
      isStopped: typeof source.isStopped === 'function' ? source.isStopped : null,
      palette: getMeterPalette()
    };
    return useMono ? downmixMeterSource(configuration) : configuration;
  }

  const missingStereoWarnings = new WeakSet();

  function missingStereoChannels(mode, source) {
    return (mode === 'level' || mode === 'wavescope' || mode === 'spectrogram' || mode === 'spectroscope') && source?.channelCount > 1
      && (!source.analyserLeft || !source.analyserRight || source.analyserLeft === source.analyserRight);
  }

  function getPhasescopeGeometry(width, height) {
    const plotTop = Math.min(32, height / 2);
    const plotHeight = Math.max(0, height - plotTop * 2);
    return {
      centerX: width / 2,
      centerY: height / 2,
      radius: Math.max(0, (Math.min(width, plotHeight) - 16) / 2),
      plotTop,
      plotHeight
    };
  }

  function getBitMeterGeometry(width, height, source) {
    const channels = (source?.channelCount || (isVisualMono() ? 1 : bitMeterState.channels)) > 1 ? 2 : 1;
    const rowTop = Math.min(24, height / 5);
    const rowBottom = Math.min(20, height / 5);
    const gap = channels > 1 ? Math.min(40, width / 3) : 0;
    const channelWidth = (width - gap) / channels;
    return {
      channels,
      rowTop,
      rowHeight: Math.max(0, height - rowTop - rowBottom) / 33,
      channelWidth,
      rightStart: channelWidth + gap
    };
  }

  function getBitMeterRows(rowHeight) {
    const step = rowHeight >= 14 ? 1 : rowHeight >= 7 ? 2 : rowHeight >= 3.5 ? 4 : 8;
    return [0, ...Array.from({ length: 32 }, (_, index) => index + 1)
      .filter((bit) => bit % step === 0)];
  }

  function getBitActivity(samples, activity) {
    activity.fill(0);
    for (const sample of samples) {
      if (sample > 1 || sample < -1) activity[0]++;
      const pcm = Math.max(-2147483648, Math.min(2147483647, Math.round(sample * 2147483648)));
      for (let bit = 0; bit < 32; bit++) {
        activity[bit + 1] += (pcm >>> (31 - bit)) & 1;
      }
    }
    if (samples.length) {
      for (let row = 0; row < activity.length; row++) activity[row] /= samples.length;
    }
  }

  function updateBitActivity(samples, activity, release) {
    const currentActivity = bitMeterState.currentActivity;
    getBitActivity(samples, currentActivity);
    const hasActivity = currentActivity.some((value) => value > 0);
    for (let row = 0; row < activity.length; row++) {
      const value = hasActivity ? getReleasedMeterValue(currentActivity[row], activity[row], release) : 0;
      activity[row] = currentActivity[row] === 0 && value < 0.001 ? 0 : value;
    }
  }

  function drawBitMeterGuides(ctx, width, height, source) {
    const { rowTop, rowHeight, channelWidth, rightStart, channels } = getBitMeterGeometry(width, height, source);
    ctx.save();
    ctx.strokeStyle = guideColor;
    ctx.fillStyle = guideColor;
    ctx.font = meterLabelFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setCrispGuideStroke(ctx);
    ctx.fillText(channels > 1 ? 'L' : 'M', channelWidth / 2, rowTop / 2);
    if (channels > 1) ctx.fillText('R', rightStart + channelWidth / 2, rowTop / 2);
    ctx.beginPath();
    for (let row = 0; !rulersOn && row <= 33; row++) {
      const y = snapGuideCoordinate(rowTop + row * rowHeight);
      ctx.moveTo(0, y);
      ctx.lineTo(channelWidth, y);
      if (channels > 1) {
        ctx.moveTo(rightStart, y);
        ctx.lineTo(width, y);
      }
    }
    (rulersOn ? [] : [0, channelWidth, ...(channels > 1 ? [rightStart, width] : [])]).forEach((value) => {
      const x = snapGuideCoordinate(Math.min(width - 0.5, value));
      ctx.moveTo(x, rowTop);
      ctx.lineTo(x, rowTop + 33 * rowHeight);
    });
    ctx.stroke();
    if (channels > 1) {
      getBitMeterRows(rowHeight).forEach((row) => {
        ctx.fillText(row === 0 ? 'Over' : `${row}`, width / 2, rowTop + (row + 0.5) * rowHeight);
      });
    }
    ctx.restore();
    drawBrightGuideBoundary(ctx, width, height);
  }

  function drawBitMeterFromData(ctx, width, height, source) {
    ctx.clearRect(0, 0, width, height);
    drawGuidesBehind('bit_meter', ctx, width, height, source);
    const { rowTop, rowHeight, channelWidth, rightStart, channels } = getBitMeterGeometry(width, height, source);
    const paletteSource = source || { palette: getMeterPalette() };
    if (source && bitMeterState.ready) {
      const gap = Math.min(1, rowHeight / 4);
      for (let row = 0; row < 33; row++) {
        ctx.fillStyle = getMeterColorStyle(paletteSource, row / 32);
        const y = rowTop + row * rowHeight + gap;
        const leftWidth = channelWidth * bitMeterState.left[row];
        ctx.fillRect(channelWidth - leftWidth, y, leftWidth, Math.max(0, rowHeight - gap * 2));
        if (channels > 1) {
          ctx.fillRect(rightStart, y, channelWidth * bitMeterState.right[row], Math.max(0, rowHeight - gap * 2));
        }
      }
    }
    ctx.save();
    ctx.fillStyle = getMeterColorStyle(paletteSource, 0);
    ctx.font = meterLabelFont;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = source && bitMeterState.invalidSource ? 'Stereo unavailable' : '32-bit PCM activity';
    ctx.fillText(label, width / 2, rowTop + 33 * rowHeight + (height - rowTop - 33 * rowHeight) / 2);
    ctx.restore();
  }

  function renderBitMeter(ctx, canvas, source) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const stereo = source.channelCount > 1;
    const leftAnalyser = stereo ? source.analyserLeft : source.analyserLeft || source.analyser;
    const rightAnalyser = stereo ? source.analyserRight : leftAnalyser;
    if (!leftAnalyser || !rightAnalyser) {
      if (bitMeterState.invalidSource !== source.analyser) {
        console.error('Meters Bit meter requires separate left and right analysers for stereo audio.');
      }
      bitMeterState.invalidSource = source.analyser;
      bitMeterState.ready = false;
    } else {
      const nowMs = performance.now();
      const elapsedMs = bitMeterState.ready ? nowMs - bitMeterState.lastUpdateMs : 0;
      const release = elapsedMs > 0 ? Math.exp(-elapsedMs / meterReleaseMs) : 0;
      bitMeterState.invalidSource = null;
      bitMeterState.channels = stereo ? 2 : 1;
      if (bitMeterState.leftSamples.length !== leftAnalyser.fftSize) {
        bitMeterState.leftSamples = new Float32Array(leftAnalyser.fftSize);
      }
      leftAnalyser.getFloatTimeDomainData(bitMeterState.leftSamples);
      updateBitActivity(bitMeterState.leftSamples, bitMeterState.left, release);
      if (stereo) {
        if (bitMeterState.rightSamples.length !== rightAnalyser.fftSize) {
          bitMeterState.rightSamples = new Float32Array(rightAnalyser.fftSize);
        }
        rightAnalyser.getFloatTimeDomainData(bitMeterState.rightSamples);
        updateBitActivity(bitMeterState.rightSamples, bitMeterState.right, release);
      } else {
        bitMeterState.right.fill(0);
      }
      bitMeterState.lastUpdateMs = nowMs;
      bitMeterState.ready = true;
    }
    drawBitMeterFromData(ctx, canvas.width / (window.devicePixelRatio || 1), canvas.height / (window.devicePixelRatio || 1), source);
  }

  function getPhaseCorrelation(left, right) {
    const count = Math.min(left.length, right.length);
    const leftOffset = left.length - count;
    const rightOffset = right.length - count;
    let leftEnergy = 0;
    let rightEnergy = 0;
    let product = 0;
    for (let i = 0; i < count; i++) {
      const l = left[leftOffset + i];
      const r = right[rightOffset + i];
      leftEnergy += l * l;
      rightEnergy += r * r;
      product += l * r;
    }
    const denominator = Math.sqrt(leftEnergy * rightEnergy);
    return denominator > 0 ? Math.max(-1, Math.min(1, product / denominator)) : null;
  }

  function updatePhaseCorrelation(correlation, nowMs = performance.now()) {
    phasescopeState.correlation = correlation;
    phasescopeState.correlationMin = correlation;
    phasescopeState.correlationMax = correlation;
    if (correlation === null) {
      phasescopeState.correlationHistory.length = 0;
      return;
    }
    const history = phasescopeState.correlationHistory;
    while (history.length && history[0].time <= nowMs - 1000) history.shift();
    history.push({ time: nowMs, value: correlation });
    for (const sample of history) {
      phasescopeState.correlationMin = Math.min(phasescopeState.correlationMin, sample.value);
      phasescopeState.correlationMax = Math.max(phasescopeState.correlationMax, sample.value);
    }
  }

  function getPhasescopeWarning(source) {
    if (!source || source.channelCount < 2) return '';
    if (!source.analyserLeft || !source.analyserRight || source.analyserLeft === source.analyserRight) {
      return 'Stereo unavailable';
    }
    return '';
  }

  function getPhasescopeAnalysers(source) {
    if (source && source.channelCount < 2) {
      const mono = source.analyserLeft || source.analyser;
      return [mono, mono];
    }
    return [source?.analyserLeft ?? null, source?.analyserRight ?? null];
  }

  function syncPhasescopeSource(source) {
    const warning = getPhasescopeWarning(source);
    const [left, right] = getPhasescopeAnalysers(warning ? null : source);
    const keepHistory = isMeterPointSwitch(phasescopeState.source, source) && phasescopeState.warning === warning;
    phasescopeState.source = source;
    if (phasescopeState.analyserLeft === left && phasescopeState.analyserRight === right
      && phasescopeState.warning === warning) return false;
    phasescopeState.warning = warning;
    phasescopeState.analyserLeft = left;
    phasescopeState.analyserRight = right;
    if (!keepHistory) {
      phasescopeState.ready = false;
      updatePhaseCorrelation(null);
    }
    return true;
  }

  function hasPhasescopeData(source) {
    if (!source || !phasescopeState.ready) return false;
    const [left, right] = getPhasescopeAnalysers(source);
    return left === phasescopeState.analyserLeft && right === phasescopeState.analyserRight;
  }

  function drawPhasescopeFromData(ctx, width, height, source) {
    const { centerX, centerY, radius, plotTop, plotHeight } = getPhasescopeGeometry(width, height);
    ctx.clearRect(0, 0, width, height);
    const warning = getPhasescopeWarning(source);
    if (warning) {
      ctx.save();
      ctx.font = meterLabelFont;
      ctx.fillStyle = getMeterColorStyle(source, 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(warning, centerX, centerY);
      ctx.restore();
      return;
    }
    drawGuidesBehind('phasescope', ctx, width, height, source);
    const paletteSource = source || { palette: getMeterPalette() };
    const hasPhaseData = hasPhasescopeData(source);
    if (hasPhaseData) {
      const leftData = phasescopeState.left;
      const rightData = source.channelCount < 2 ? leftData : phasescopeState.right;
      const count = Math.min(leftData.length, rightData.length);
      const leftOffset = leftData.length - count;
      const rightOffset = rightData.length - count;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, plotTop, width, plotHeight);
      ctx.clip();
      ctx.lineWidth = 1;
      if (multicolorOn && radius > 0) {
        const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
        gradient.addColorStop(0, getMeterColorStyle(source, 0, true));
        gradient.addColorStop(1, getMeterColorStyle(source, 1, true));
        ctx.strokeStyle = gradient;
      } else {
        ctx.strokeStyle = getMeterColorStyle(source, 0);
      }
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const left = leftData[leftOffset + i];
        const right = rightData[rightOffset + i];
        const x = centerX + (right - left) * radius / 2;
        const y = centerY - (left + right) * radius / 2;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    const correlation = hasPhaseData ? phasescopeState.correlation : null;
    const scaleLeft = Math.min(8, width / 2);
    const scaleWidth = Math.max(0, width - scaleLeft * 2);
    const scaleY = Math.max(0, height - 12);
    ctx.save();
    ctx.font = meterLabelFont;
    if (guidesOn && !plotsFullscreen) {
      ctx.strokeStyle = guideColor;
      ctx.fillStyle = guideColor;
      setCrispGuideStroke(ctx);
      ctx.beginPath();
      ctx.moveTo(scaleLeft, snapGuideCoordinate(scaleY));
      ctx.lineTo(scaleLeft + scaleWidth, snapGuideCoordinate(scaleY));
      for (let i = 0; i <= 10; i++) {
        const x = snapGuideCoordinate(scaleLeft + scaleWidth * i / 10);
        ctx.moveTo(x, scaleY - 3);
        ctx.lineTo(x, scaleY + 4);
      }
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillText('-1', scaleLeft, scaleY - 8);
      ctx.textAlign = 'right';
      ctx.fillText('+1', scaleLeft + scaleWidth, scaleY - 8);
      ctx.textAlign = 'center';
      ctx.fillText('0', centerX, scaleY - 8);
    }
    const value = correlation === null ? '-' : `${correlation >= 0 ? '+' : ''}${correlation.toFixed(2)}`;
    const { primary, secondary } = paletteSource.palette;
    const blue = `rgb(${primary.r}, ${primary.g}, ${primary.b})`;
    const magenta = `rgb(${secondary.r}, ${secondary.g}, ${secondary.b})`;
    ctx.fillStyle = blue;
    ctx.textAlign = 'center';
    if (width >= 180) {
      const label = 'Correlation: ';
      const labelWidth = ctx.measureText(label).width;
      const valueWidth = Math.max(ctx.measureText('+1.00').width, ctx.measureText('-1.00').width);
      const labelX = centerX - (labelWidth + valueWidth) / 2;
      ctx.textAlign = 'left';
      ctx.fillText(label, labelX, 16);
      ctx.fillText(value, labelX + labelWidth, 16);
    } else {
      ctx.fillText(value, centerX, 16);
    }
    if (correlation !== null) {
      const drawCursor = (value, color) => {
        ctx.fillStyle = color;
        const x = scaleLeft + (value + 1) / 2 * scaleWidth;
        ctx.fillRect(Math.floor(x), scaleY + 1, 1, 8);
      };
      drawCursor(phasescopeState.correlationMin, magenta);
      drawCursor(phasescopeState.correlationMax, magenta);
      drawCursor(correlation, blue);
    }
    ctx.restore();
  }

  function renderPhasescope(ctx, canvas, source) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    const [analyserLeft, analyserRight] = getPhasescopeAnalysers(source);
    if (phasescopeState.left.length !== analyserLeft.fftSize) {
      phasescopeState.left = new Float32Array(analyserLeft.fftSize);
    }
    analyserLeft.getFloatTimeDomainData(phasescopeState.left);
    const mono = source.channelCount < 2;
    if (!mono) {
      if (phasescopeState.right.length !== analyserRight.fftSize) {
        phasescopeState.right = new Float32Array(analyserRight.fftSize);
      }
      analyserRight.getFloatTimeDomainData(phasescopeState.right);
    }
    updatePhaseCorrelation(getPhaseCorrelation(phasescopeState.left, mono ? phasescopeState.left : phasescopeState.right));
    phasescopeState.ready = true;
    drawPhasescopeFromData(ctx, width, height, source);
  }

  function drawOscilloscopeFromData(ctx, width, height, data, source, shouldCache = false) {
    drawGuidesBehind('oscilloscope', ctx, width, height, source, 0);

    if (shouldCache) {
      pausedFrameState.oscilloscopeData.set(data);
      pausedFrameState.oscilloscopeReady = true;
    }

    ctx.lineWidth = 1;
    const sliceWidth = width / data.length;
    let x = 0;
    for (let i = 1; i < data.length; i++) {
      const previousY = height / 2 - (((data[i - 1] - 128) / 128) * height / 2);
      const y = height / 2 - (((data[i] - 128) / 128) * height / 2);
      const amplitude = Math.abs((data[i] - 128) / 128);
      ctx.strokeStyle = getMeterColorStyle(source, amplitude, true);
      ctx.beginPath();
      ctx.moveTo(x, previousY);
      ctx.lineTo(x + sliceWidth, y);
      ctx.stroke();
      x += sliceWidth;
    }
  }

  function getOscilloscopeTrigger(data, peak) {
    const lookahead = data.length - oscilloscopeWindowSize;
    const crossings = [];
    for (let i = 1; i < data.length; i++) {
      const previous = data[i - 1];
      if (previous >= 128 || data[i] < 128) continue;
      if (!crossings.length && i > lookahead) return null;
      crossings.push(i - 1 + (128 - previous) / (data[i] - previous));
      if (crossings.length === 3) break;
    }
    if (crossings.length < 3) return null;
    const period = (crossings[2] - crossings[0]) / 2;
    if (period < 4 || Math.abs(crossings[1] - crossings[0] - period) > 1) return null;

    // Check the whole capture, including before the trigger, so attacks are not mistaken for steady tones.
    const steps = Math.floor(period);
    const fraction = period - steps;
    const tolerance = Math.max(2, peak * 0.18);
    for (let i = 0; i + steps + 1 < data.length; i++) {
      const repeated = data[i + steps] * (1 - fraction) + data[i + steps + 1] * fraction;
      if (Math.abs(data[i] - repeated) > tolerance) return null;
    }
    return Math.ceil(crossings[0]);
  }

  function renderOscilloscope(ctx, canvas, analyser, source) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);

    analyser.getByteTimeDomainData(timeArray);
    let peak = 0;
    let peakIndex = 0;
    for (let i = 0; i < timeArray.length; i++) {
      const amplitude = Math.abs(timeArray[i] - 128);
      if (amplitude > peak) {
        peak = amplitude;
        peakIndex = i;
      }
    }
    const hasSignal = peak > 0;
    if (!hasSignal && !meterNeedsRedraw) return;

    ctx.clearRect(0, 0, width, height);
    if (!hasSignal && pausedFrameState.oscilloscopeReady) {
      drawOscilloscopeFromData(ctx, width, height, pausedFrameState.oscilloscopeData, source, false);
      return;
    }
    const untriggeredStart = Math.min(Math.max(0, peakIndex - oscilloscopeWindowSize / 2),
      timeArray.length - oscilloscopeWindowSize);
    const start = (hasSignal ? getOscilloscopeTrigger(timeArray, peak) : null) ?? untriggeredStart;
    drawOscilloscopeFromData(ctx, width, height, timeArray.subarray(start, start + oscilloscopeWindowSize), source, true);
  }

  function drawSpectrumLane(ctx, width, lane, source, channel, data) {
    const { top, height } = lane;
    if (!height) return;
    const shouldCache = Boolean(data?.length);
    const barCount = spectrumBarCount;
    const barWidth = width / barCount;
    const minimumFrequencyHz = 20;
    const nyquistFrequencyHz = Math.max(minimumFrequencyHz + 1, (source?.sampleRate || 44100) / 2);
    const frequencyBinWidthHz = shouldCache ? nyquistFrequencyHz / data.length : 0;
    const nowMs = performance.now();
    const elapsedMs = channel.lastUpdateMs ? nowMs - channel.lastUpdateMs : 0;
    const release = elapsedMs > 0 ? Math.exp(-elapsedMs / meterReleaseMs) : 0;
    const peakRelease = Math.exp(-elapsedMs / meterHistoryReleaseMs);

    for (let i = 0; i < barCount; i++) {
      const startFrequencyHz = minimumFrequencyHz * Math.pow(nyquistFrequencyHz / minimumFrequencyHz, i / barCount);
      const endFrequencyHz = minimumFrequencyHz * Math.pow(nyquistFrequencyHz / minimumFrequencyHz, (i + 1) / barCount);
      let currentValue = 0;

      if (shouldCache) {
        const startBin = Math.max(0, Math.floor(startFrequencyHz / frequencyBinWidthHz));
        const endBin = Math.min(data.length, Math.max(startBin + 1, Math.ceil(endFrequencyHz / frequencyBinWidthHz)));
        for (let bin = startBin; bin < endBin; bin++) {
          currentValue = Math.max(currentValue, data[bin] / 255);
        }
      }

      const previousValue = channel.levels[i];
      const value = shouldCache
        ? getReleasedMeterValue(currentValue, previousValue, release)
        : previousValue;
      if (shouldCache) {
        channel.levels[i] = value < 0.001 ? 0 : value;
        const peak = getReleasedMeterValue(currentValue, channel.peaks[i], peakRelease);
        channel.peaks[i] = peak < 0.001 ? 0 : peak;
      }
      const h = Math.round(value * height);
      const t = i / Math.max(1, barCount - 1);
      const x = i * barWidth;
      const widthWithGap = Math.max(1, barWidth - 1);
      ctx.fillStyle = getMeterColorStyle(source, t);
      ctx.fillRect(x, top + height - h, widthWithGap, h);
      const peakHeight = Math.round(channel.peaks[i] * height);
      if (peakHeight > 0 && height >= 1) {
        const { r, g, b } = source.palette.white;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(x, top + Math.min(height - 1, height - peakHeight), widthWithGap, 1);
      }
    }

    if (shouldCache) channel.lastUpdateMs = nowMs;
  }

  function drawSpectrumFromData(ctx, width, height, source, shouldCache = false) {
    const lanes = getSpectrumLanes(height, source);
    drawGuidesBehind('spectroscope', ctx, width, height, source);
    if (shouldCache) pausedFrameState.spectrumReady = true;
    lanes.forEach((lane, index) => {
      const channel = spectrumChannels[index];
      if (!channel.analyser) return;
      if (shouldCache) {
        if (channel.bins.length !== channel.analyser.frequencyBinCount) {
          channel.bins = new Uint8Array(channel.analyser.frequencyBinCount);
        }
        channel.analyser.getByteFrequencyData(channel.bins);
      }
      drawSpectrumLane(ctx, width, lane, source, channel, shouldCache ? channel.bins : null);
    });
    clearSpectrumLaneGap(ctx, width, lanes);
  }

  function renderSpectrum(ctx, canvas, source) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);
    ctx.clearRect(0, 0, width, height);
    drawSpectrumFromData(ctx, width, height, source, true);
  }

  function renderWavescope(ctx, canvas, source, sampleLive = true) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);

    const stereo = source.channelCount > 1;
    const leftAnalyser = stereo ? source.analyserLeft : source.analyserLeft || source.analyser;
    const rightAnalyser = stereo ? source.analyserRight : null;
    if (wavescopeState.leftAnalyser !== leftAnalyser || wavescopeState.rightAnalyser !== rightAnalyser) {
      if (!isMeterPointSwitch(wavescopeState.source, source)) resetWavescopeHistory();
      wavescopeState.leftAnalyser = leftAnalyser;
      wavescopeState.rightAnalyser = rightAnalyser;
    }
    wavescopeState.source = source;
    const pixelWidth = Math.max(1, Math.floor(width));
    if (wavescopeState.width !== pixelWidth) {
      resizeWavescopeHistory(pixelWidth);
    }
    if (!sampleLive) {
      drawWavescopeFromHistory(ctx, width, height, source);
      return;
    }

    leftAnalyser.getByteTimeDomainData(timeArray);
    if (rightAnalyser) rightAnalyser.getByteTimeDomainData(timeArrayR);

    const nowMs = performance.now();
    const pushIntervalMs = 1000 / wavescopeState.sampleRateHz;
    const elapsedMs = wavescopeState.lastPushMs ? (nowMs - wavescopeState.lastPushMs) : pushIntervalMs;
    const elapsedPushCount = Math.floor(elapsedMs / pushIntervalMs);
    const pushCount = Math.min(8, elapsedPushCount);

    const getMinMaxNormalized = (array) => {
      let min = 255;
      let max = 0;
      for (let i = 0; i < array.length; i++) {
        const v = array[i];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      return {
        min: (min - 128) / 128,
        max: (max - 128) / 128
      };
    };

    const minMaxL = getMinMaxNormalized(timeArray);
    const minMaxR = rightAnalyser ? getMinMaxNormalized(timeArrayR) : { min: 0, max: 0 };

    const silenceLevel = Math.max(
      Math.abs(minMaxL.min),
      Math.abs(minMaxL.max),
      Math.abs(minMaxR.min),
      Math.abs(minMaxR.max)
    );
    const isSilent = silenceLevel < 0.004;

    // Smoothed min/max gives a readable zoomed-out scrolling capture.
    wavescopeState.smoothMinL = (wavescopeState.smoothMinL * 0.82) + (minMaxL.min * 0.18);
    wavescopeState.smoothMaxL = (wavescopeState.smoothMaxL * 0.82) + (minMaxL.max * 0.18);
    wavescopeState.smoothMinR = (wavescopeState.smoothMinR * 0.82) + (minMaxR.min * 0.18);
    wavescopeState.smoothMaxR = (wavescopeState.smoothMaxR * 0.82) + (minMaxR.max * 0.18);

    if (!isSilent) {
      for (let i = 0; i < pushCount; i++) {
        wavescopeState.historyMinL.shift();
        wavescopeState.historyMinL.push(wavescopeState.smoothMinL);
        wavescopeState.historyMaxL.shift();
        wavescopeState.historyMaxL.push(wavescopeState.smoothMaxL);
        if (rightAnalyser) {
          wavescopeState.historyMinR.shift();
          wavescopeState.historyMinR.push(wavescopeState.smoothMinR);
          wavescopeState.historyMaxR.shift();
          wavescopeState.historyMaxR.push(wavescopeState.smoothMaxR);
        }
      }
    }
    wavescopeState.lastPushMs = isSilent || !wavescopeState.lastPushMs
      ? nowMs
      : wavescopeState.lastPushMs + elapsedPushCount * pushIntervalMs;

    drawWavescopeFromHistory(ctx, width, height, source);
  }

  function drawWavescopeFromHistory(ctx, width, height, source) {
    ctx.clearRect(0, 0, width, height);
    drawGuidesBehind('wavescope', ctx, width, height, source, 0);

    const isStereo = source.channelCount > 1;
    const lanes = isStereo
      ? [
        { centerY: height * 0.25, historyMin: wavescopeState.historyMinL, historyMax: wavescopeState.historyMaxL },
        { centerY: height * 0.75, historyMin: wavescopeState.historyMinR, historyMax: wavescopeState.historyMaxR }
      ]
      : [{ centerY: height * 0.5, historyMin: wavescopeState.historyMinL, historyMax: wavescopeState.historyMaxL }];
    const laneAmplitude = isStereo ? (height * 0.18) : (height * 0.5);

    const hasRenderableSamples = lanes.some((lane) => {
      for (let i = 0; i < lane.historyMin.length; i++) {
        if (lane.historyMin[i] !== null && lane.historyMax[i] !== null) {
          return true;
        }
      }
      return false;
    });

    // Keep previous Wavescope frame when there is no current sample data,
    // so resize/idle transitions do not blank the view.
    if (!hasRenderableSamples) {
      return;
    }

    lanes.forEach((lane) => {
      // Opaque body with --color1 only (no alpha and no outline).
      // Draw each contiguous sample run as its own polygon so separate hits do not bridge.
      const segments = [];
      let segmentTop = [];
      let segmentBottom = [];

      for (let x = 0; x < lane.historyMin.length; x++) {
        const minValue = lane.historyMin[x];
        const maxValue = lane.historyMax[x];
        const hasSample = minValue !== null && maxValue !== null;

        if (!hasSample) {
          if (segmentTop.length > 0) {
            segments.push({ top: segmentTop, bottom: segmentBottom });
            segmentTop = [];
            segmentBottom = [];
          }
          continue;
        }

        const yMax = lane.centerY - (maxValue * laneAmplitude);
        const yMin = lane.centerY - (minValue * laneAmplitude);
        segmentTop.push({ x, y: yMax });
        segmentBottom.push({ x, y: yMin });
      }

      if (segmentTop.length > 0) {
        segments.push({ top: segmentTop, bottom: segmentBottom });
      }

      if (!segments.length) return;

      segments.forEach((segment) => {
        for (let i = 1; i < segment.top.length; i++) {
          const amplitude = Math.max(
            Math.abs(segment.top[i].y - lane.centerY),
            Math.abs(segment.bottom[i].y - lane.centerY)
          ) / laneAmplitude;
          ctx.fillStyle = getMeterColorStyle(source, amplitude, true);
          ctx.beginPath();
          ctx.moveTo(segment.top[i - 1].x, segment.top[i - 1].y);
          ctx.lineTo(segment.top[i].x, segment.top[i].y);
          ctx.lineTo(segment.bottom[i].x, segment.bottom[i].y);
          ctx.lineTo(segment.bottom[i - 1].x, segment.bottom[i - 1].y);
          ctx.closePath();
          ctx.fill();
        }
      });
    });
  }

  function getLevelBarFill(ctx, source, left, right) {
    if (!multicolorOn) return getMeterColorStyle(source, 0);
    const gradient = ctx.createLinearGradient(left, 0, right, 0);
    gradient.addColorStop(0, getMeterColorStyle(source, 0, true));
    gradient.addColorStop(1, getMeterColorStyle(source, 1, true));
    return gradient;
  }

  function drawLevelFromValues(ctx, width, height, source) {
    drawGuidesBehind('level', ctx, width, height, source, 0);

    const { levelLeft: left, levelRight: right, levelChannels: channels } = pausedFrameState;
    const { gap, laneHeight } = getLevelLaneLayout(height, channels);
    const barGap = Math.min(4, laneHeight / 8);
    const barHeight = (laneHeight - barGap) / 2;
    const drawChannel = (top, level, { edge, meanSquare }) => {
      const barTop = top;
      const valueWidth = Math.round(width * level);
      if (valueWidth > 0) {
        ctx.fillStyle = getLevelBarFill(ctx, source, 0, width);
        ctx.fillRect(0, barTop, valueWidth, barHeight);
      }
      const averageWidth = Math.round(width * Math.sqrt(meanSquare));
      if (averageWidth > 0) {
        const { r, g, b } = source.palette.secondary;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(0, top + laneHeight - barHeight, averageWidth, barHeight);
      }
      const historyX = Math.round(width * edge);
      if (historyX > 0 && width >= 1) {
        const { r, g, b } = source.palette.white;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx.fillRect(Math.min(width - 1, historyX - 1), barTop, 1, barHeight);
      }
    };

    drawChannel(0, left, levelDisplayState.leftHistory);
    if (channels > 1) drawChannel(laneHeight + gap, right, levelDisplayState.rightHistory);
  }

  function renderLevel(ctx, canvas, source) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);

    const nowMs = performance.now();
    const elapsedMs = levelDisplayState.lastUpdateMs ? nowMs - levelDisplayState.lastUpdateMs : 0;
    const historyRelease = Math.exp(-elapsedMs / meterHistoryReleaseMs);
    const averageRetention = Math.exp(-elapsedMs / levelAverageMs);
    const keepHistory = isMeterPointSwitch(levelDisplayState.source, source);
    levelDisplayState.source = source;
    const getRms = (analyser, history) => {
      analyser.getByteTimeDomainData(timeArray);
      let sum = 0;
      for (let i = 0; i < timeArray.length; i++) {
        const centered = (timeArray[i] - 128) / 128;
        sum += centered * centered;
      }
      const meanSquare = sum / timeArray.length;
      const rms = Math.sqrt(meanSquare);
      if (history.analyser !== analyser && !keepHistory) {
        Object.assign(history, { analyser, edge: rms, meanSquare });
      } else {
        history.analyser = analyser;
        history.edge = Math.max(rms, history.edge * historyRelease);
        history.meanSquare = meanSquare + (history.meanSquare - meanSquare) * averageRetention;
      }
      if (history.edge < 0.001) history.edge = 0;
      if (history.meanSquare < 0.000001) history.meanSquare = 0;
      return rms;
    };

    const stereo = source.channelCount > 1;
    const leftAnalyser = stereo ? source.analyserLeft : source.analyserLeft || source.analyser;
    const previousLeft = keepHistory || levelDisplayState.leftHistory.analyser === leftAnalyser ? levelDisplayState.left : 0;
    const previousRight = stereo && (keepHistory || levelDisplayState.rightHistory.analyser === source.analyserRight)
      ? levelDisplayState.right : 0;
    const currentLeft = getRms(leftAnalyser, levelDisplayState.leftHistory);
    const currentRight = stereo ? getRms(source.analyserRight, levelDisplayState.rightHistory) : 0;
    if (!stereo) Object.assign(levelDisplayState.rightHistory, { analyser: null, edge: 0, meanSquare: 0 });
    const release = elapsedMs > 0 ? Math.exp(-elapsedMs / meterReleaseMs) : 0;
    const left = getReleasedMeterValue(currentLeft, previousLeft, release);
    const right = getReleasedMeterValue(currentRight, previousRight, release);
    levelDisplayState.left = left < 0.001 ? 0 : left;
    levelDisplayState.right = right < 0.001 ? 0 : right;
    levelDisplayState.lastUpdateMs = nowMs;

    pausedFrameState.levelReady = true;
    pausedFrameState.levelLeft = levelDisplayState.left;
    pausedFrameState.levelRight = levelDisplayState.right;
    pausedFrameState.levelChannels = stereo ? 2 : 1;

    ctx.clearRect(0, 0, width, height);
    drawLevelFromValues(ctx, width, height, source);
  }

  function clearMeterFrame(modeToClear = activeMode) {
    if (frozen) return;
    if (modeToClear === 'spectroscope') {
      syncSpectrumSource(null);
      meterNeedsRedraw = true;
    }
    if (modeToClear === 'spectrogram') {
      resetSpectrogram();
      meterNeedsRedraw = true;
    }
    if (modeToClear === 'level') {
      pausedFrameState.levelReady = false;
      levelDisplayState.source = null;
      levelDisplayState.left = 0;
      levelDisplayState.right = 0;
      levelDisplayState.lastUpdateMs = 0;
      for (const history of [levelDisplayState.leftHistory, levelDisplayState.rightHistory]) {
        Object.assign(history, { analyser: null, edge: 0, meanSquare: 0 });
      }
      meterNeedsRedraw = true;
    }
    if (modeToClear === 'bit_meter') {
      bitMeterState.ready = false;
      bitMeterState.currentActivity.fill(0);
      bitMeterState.left.fill(0);
      bitMeterState.right.fill(0);
      bitMeterState.lastUpdateMs = 0;
      bitMeterState.invalidSource = null;
      meterNeedsRedraw = true;
    }
    if (modeToClear === 'phasescope') {
      phasescopeState.ready = false;
      updatePhaseCorrelation(null);
      meterNeedsRedraw = true;
    }
    if (modeToClear === 'wavescope') {
      const wavescopeCanvas = canvasByMode.wavescope;
      const wavescopeWidth = wavescopeCanvas
        ? (wavescopeCanvas.width / (window.devicePixelRatio || 1) || wavescopeCanvas.clientWidth || 0)
        : 0;
      resetWavescopeHistory(wavescopeWidth);
    }

    const canvas = canvasByMode[modeToClear];
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (ctx) {
      resizeCanvasToDisplaySize(canvas, ctx);
      const width = canvas.width / (window.devicePixelRatio || 1) || canvas.clientWidth;
      const height = canvas.height / (window.devicePixelRatio || 1) || canvas.clientHeight;
      ctx.clearRect(0, 0, width, height);
    }
  }

  function drawGuidesBehind(mode, ctx, width, height, source) {
    if (!guidesOn || plotsFullscreen) {
      return;
    }

    if (rulersOn) {
      const { horizontal, vertical } = getMeterTicks(mode, width, height, source);
      ctx.save();
      ctx.strokeStyle = guideColor;
      setCrispGuideStroke(ctx);
      ctx.beginPath();
      for (const [x1, y1, x2, y2] of timelineUtils.getTickExtensionLines({ width, height, horizontal, vertical })) {
        if (x1 === x2) {
          const x = snapGuideCoordinate(x1);
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        } else {
          const y = snapGuideCoordinate(y1);
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    if (mode === 'bit_meter') {
      drawBitMeterGuides(ctx, width, height, source);
      return;
    }

    if (mode === 'phasescope') {
      const { centerX, centerY, radius } = getPhasescopeGeometry(width, height);
      const diagonal = radius * Math.SQRT1_2;
      ctx.save();
      ctx.strokeStyle = guideColor;
      setCrispGuideStroke(ctx);
      ctx.beginPath();
      const x = snapGuideCoordinate(centerX);
      const y = snapGuideCoordinate(centerY);
      if (!rulersOn) {
        ctx.moveTo(centerX - radius, y);
        ctx.lineTo(centerX + radius, y);
        ctx.moveTo(x, centerY - radius);
        ctx.lineTo(x, centerY + radius);
      }
      ctx.moveTo(centerX - diagonal, centerY - diagonal);
      ctx.lineTo(centerX + diagonal, centerY + diagonal);
      ctx.moveTo(centerX - diagonal, centerY + diagonal);
      ctx.lineTo(centerX + diagonal, centerY - diagonal);
      ctx.stroke();
      ctx.font = meterLabelFont;
      ctx.fillStyle = guideColor;
      ctx.textAlign = 'left';
      ctx.fillText('L', centerX - radius, centerY - radius + 12);
      ctx.textAlign = 'right';
      ctx.fillText('R', centerX + radius, centerY - radius + 12);
      ctx.restore();
      drawBrightGuideBoundary(ctx, width, height);
      return;
    }

    if (rulersOn) {
      drawBrightGuideBoundary(ctx, width, height);
      return;
    }

    const ticks = getMeterTicks(mode, width, height, source);
    ctx.save();
    ctx.strokeStyle = guideColor;
    setCrispGuideStroke(ctx);
    ticks.horizontal.forEach(({ position }) => {
      const x = snapGuideCoordinate(position + 0.5);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    });
    ticks.vertical.forEach(({ position }) => {
      const y = snapGuideCoordinate(position + 0.5);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    });
    ctx.restore();
    if (guidesOn) drawBrightGuideBoundary(ctx, width, height);
  }

  function drawLoudnessDistribution(ctx, bins, layout, color) {
    const { graphBottom, x } = layout;
    const low = loudnessMin * 10;
    const high = loudnessMax * 10;
    const smoothed = new Float64Array(high - low + 1);
    // A triangular half-LU kernel keeps narrow peaks readable without moving
    // them or painting frequencies at levels where nothing was measured.
    bins.forEach(({ level, count }) => {
      const center = Math.round(level * 10) - low;
      for (let d = -5; d <= 5; d++) {
        const i = center + d;
        if (i >= 0 && i < smoothed.length) smoothed[i] += count * (6 - Math.abs(d));
      }
    });
    const peak = Math.max(...smoothed);
    if (!peak || graphBottom < 12) return;
    const baseline = graphBottom - 1;
    const amplitude = Math.max(1, graphBottom - 25);
    const y = count => baseline - count / peak * amplitude;
    ctx.beginPath();
    smoothed.forEach((count, i) => {
      const px = x((low + i) / 10);
      if (i === 0) ctx.moveTo(px, y(count));
      else ctx.lineTo(px, y(count));
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function renderLoudness(ctx, canvas, source) {
    resizeCanvasToDisplaySize(canvas, ctx);
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const layout = getLoudnessLayout(width, height);
    const { graphBottom, lane, left, right, x } = layout;
    const reading = readLoudness();
    const { bins = [], range, stable, shortTermRange, momentaryRange } = reading.distribution || {};
    const lra = range ? Math.max(0, range.high - range.low).toFixed(1) + ' LU' : '–';
    const status = ({
      unavailable: 'Loudness measurement unavailable',
      unsupported: 'Unsupported channel layout'
    })[reading.status];
    const description = status || loudnessLabels.map(([key]) => loudnessName[key] + ': '
      + formatLUFS(reading[key]) + ' LUFS').join(', ')
      + ', Loudness range: ' + lra + (range && !stable ? ' (provisional)' : '');
    const label = 'Loudness meter. ' + description;
    if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);

    const palette = source || { palette: getMeterPalette() };
    const { r, g, b } = palette.palette.white;
    const text = 'rgb(' + r + ', ' + g + ', ' + b + ')';
    ctx.clearRect(0, 0, width, height);
    drawGuidesBehind('loudness', ctx, width, height, source);
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = meterLabelFont;

    let barFill;
    drawLoudnessDistribution(ctx, bins, layout, text);
    if (graphBottom >= (status ? 48 : 34) && !plotsFullscreen) {
      ctx.fillStyle = text;
      ctx.textAlign = 'right';
      ctx.fillText('LRA ' + (range && !stable ? '≈ ' : '') + lra, width - 6, 12);
    }
    if (status) {
      ctx.fillStyle = text;
      ctx.textAlign = 'center';
      ctx.fillText(status, (left + right) / 2, graphBottom / 2, Math.max(1, right - left));
    }

    if (lane < 14) ctx.font = `${Math.max(8, Math.floor(lane - 2))}px Arial, sans-serif`;
    loudnessLabels.forEach(([key, short], index) => {
      const middle = graphBottom + lane * (index + 0.5);
      const barHeight = Math.max(1 / dpr, lane * 0.44);
      const top = middle - barHeight / 2;
      const value = reading[key];
      const end = Number.isFinite(value) ? x(value) : left;
      const extent = [range, shortTermRange, momentaryRange][index];
      ctx.fillStyle = colorGrey1;
      ctx.fillRect(left, top, right - left, barHeight);
      if (end > left) {
        ctx.fillStyle = barFill ??= getLevelBarFill(ctx, palette, left, right);
        ctx.fillRect(left, top, end - left, barHeight);
      }
      if (extent && extent.high > loudnessMin && extent.low < loudnessMax) {
        ctx.strokeStyle = text;
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = 1 / dpr;
        ctx.strokeRect(x(extent.low), top, Math.max(1 / dpr, x(extent.high) - x(extent.low)), barHeight);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = text;
      ctx.textAlign = 'center';
      ctx.fillText(short, left / 2, middle);
      ctx.textAlign = 'right';
      const units = width >= 310 ? ' LUFS' : '';
      ctx.fillText(formatLUFS(value) + units, width - 6, middle, Math.max(1, width - right - 12));
    });
    ctx.restore();
  }

  function drawIdleMeterFrame(canvas, ctx, source, mode = activeMode) {
    if (mode === 'loudness') {
      renderLoudness(ctx, canvas, source);
      return;
    }
    if (mode === 'spectrogram') {
      renderSpectrogram(ctx, canvas, source);
      return;
    }
    if (missingStereoChannels(mode, source)) {
      if (!missingStereoWarnings.has(source.analyser)) {
        console.warn('Stereo meters require separate left and right analysers.');
        missingStereoWarnings.add(source.analyser);
      }
      resizeCanvasToDisplaySize(canvas, ctx);
      const ratio = window.devicePixelRatio || 1;
      const width = canvas.width / ratio;
      const height = canvas.height / ratio;
      ctx.clearRect(0, 0, width, height);
      drawGuidesBehind(mode, ctx, width, height, source);
      return;
    }
    if (mode === 'bit_meter') {
      resizeCanvasToDisplaySize(canvas, ctx);
      drawBitMeterFromData(
        ctx,
        canvas.width / (window.devicePixelRatio || 1),
        canvas.height / (window.devicePixelRatio || 1),
        source
      );
      return;
    }
    if (mode === 'phasescope') {
      resizeCanvasToDisplaySize(canvas, ctx);
      drawPhasescopeFromData(
        ctx,
        canvas.width / (window.devicePixelRatio || 1),
        canvas.height / (window.devicePixelRatio || 1),
        source
      );
      return;
    }
    if (source && mode === 'wavescope') {
      renderWavescope(ctx, canvas, source, !frozen);
      return;
    }

    resizeCanvasToDisplaySize(canvas, ctx);
    const width = canvas.width / (window.devicePixelRatio || 1) || canvas.clientWidth;
    const height = canvas.height / (window.devicePixelRatio || 1) || canvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    if (!source) {
      drawGuidesBehind(mode, ctx, width, height, null);
      return;
    }

    if (mode === 'oscilloscope' && pausedFrameState.oscilloscopeReady) {
      drawOscilloscopeFromData(ctx, width, height, pausedFrameState.oscilloscopeData, source, false);
    } else if (mode === 'spectroscope') {
      drawSpectrumFromData(ctx, width, height, source);
    } else if (mode === 'level' && pausedFrameState.levelReady) {
      drawLevelFromValues(ctx, width, height, source);
    } else {
      drawGuidesBehind(mode, ctx, width, height, source);
    }
  }

  function redrawMeterFrame() {
    const rawSource = frozen
      ? (frozenSource ? { ...frozenSource, palette: getMeterPalette() } : null)
      : getSourceConfig(false);
    const visualSource = isVisualMono() ? downmixMeterSource(rawSource) : rawSource;
    const modes = getDisplayedModes();
    modes.forEach((mode) => {
      const source = mode === 'phasescope' || mode === 'loudness' ? rawSource : visualSource;
      drawMeterRulers(source, mode);
      const canvas = canvasByMode[mode];
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      drawIdleMeterFrame(canvas, ctx, source, mode);
      if (guidesOn && mode !== 'loudness') {
        const width = canvas.width / (window.devicePixelRatio || 1) || canvas.clientWidth;
        const height = canvas.height / (window.devicePixelRatio || 1) || canvas.clientHeight;
        drawBrightGuideBoundary(ctx, width, height);
      }
    });
    meterNeedsRedraw = false;
  }

  const meterFrameIntervalMs = 1000 / 60;
  let lastMeterFrameMs = 0;
  let loudnessSource = null;

  function tick(timestamp) {
    const elapsedMs = timestamp - lastMeterFrameMs;
    if (lastMeterFrameMs && elapsedMs < meterFrameIntervalMs) {
      requestAnimationFrame(tick);
      return;
    }
    lastMeterFrameMs = timestamp - (elapsedMs % meterFrameIntervalMs);

    const rawSource = getSourceConfig(false);
    const visualSource = isVisualMono() ? downmixMeterSource(rawSource) : rawSource;
    const sourceIsActive = Boolean(rawSource && (!rawSource.isActive || rawSource.isActive()));
    const modes = getDisplayedModes();
    loudnessCapture?.sync(rawSource, modes.includes('loudness'), sourceIsActive, isMeterPointSwitch(loudnessSource, rawSource));
    loudnessSource = rawSource;
    if (frozen) {
      if (meterNeedsRedraw) redrawMeterFrame();
      updateCrosshair();
      requestAnimationFrame(tick);
      return;
    }
    if (!modes.includes('spectrogram')) spectrogramState.nextCaptureMs = null;
    modes.forEach((mode) => {
      const source = mode === 'phasescope' || mode === 'loudness' ? rawSource : visualSource;
      drawMeterRulers(source, mode);
      if (mode === 'loudness') {
        if (meterNeedsRedraw) {
          const canvas = canvasByMode.loudness;
          const ctx = canvas.getContext('2d');
          if (ctx) renderLoudness(ctx, canvas, source);
        }
        return;
      }
      if (mode === 'phasescope' && syncPhasescopeSource(source)) meterNeedsRedraw = true;
      if (mode === 'spectroscope' && syncSpectrumSource(source)) meterNeedsRedraw = true;
      if (mode === 'spectrogram' && syncSpectrogramSource(source)) meterNeedsRedraw = true;
      const releaseIsActive = Boolean(source && !sourceIsActive && (
        (mode === 'spectroscope' && spectrumChannels.some(({ peaks }) => peaks.some((value) => value > 0)))
        || (mode === 'level' && (levelDisplayState.left > 0 || levelDisplayState.right > 0
          || levelDisplayState.leftHistory.edge > 0 || levelDisplayState.rightHistory.edge > 0
          || levelDisplayState.leftHistory.meanSquare > 0 || levelDisplayState.rightHistory.meanSquare > 0))
      ));
      const stereoUnavailable = missingStereoChannels(mode, source);
      const phaseUnavailable = mode === 'phasescope' && getPhasescopeWarning(source);
      const meterIsActive = !stereoUnavailable && !phaseUnavailable
        && (sourceIsActive || releaseIsActive || Boolean(source && mode === 'bit_meter'));
      const activityEnded = wasMeterActiveByMode[mode] && !meterIsActive;
      if (activityEnded) wavescopeState.lastPushMs = 0;
      const canvas = canvasByMode[mode];
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (!meterIsActive) {
          if (meterNeedsRedraw || activityEnded || stereoUnavailable) {
            drawIdleMeterFrame(canvas, ctx, source, mode);
          }
        } else {
          if (mode === 'oscilloscope') {
            renderOscilloscope(ctx, canvas, source.analyser, source);
          } else if (mode === 'wavescope') {
            renderWavescope(ctx, canvas, source);
          } else if (mode === 'spectroscope') {
            renderSpectrum(ctx, canvas, source);
          } else if (mode === 'spectrogram') {
            renderSpectrogram(ctx, canvas, source, timestamp);
          } else if (mode === 'level') {
            renderLevel(ctx, canvas, source);
          } else if (mode === 'phasescope') {
            renderPhasescope(ctx, canvas, source);
          } else if (mode === 'bit_meter') {
            renderBitMeter(ctx, canvas, source);
          }
        }

        if (guidesOn) {
          const width = canvas.width / (window.devicePixelRatio || 1) || canvas.clientWidth;
          const height = canvas.height / (window.devicePixelRatio || 1) || canvas.clientHeight;
          drawBrightGuideBoundary(ctx, width, height);
        }
      }
      wasMeterActiveByMode[mode] = meterIsActive;
    });
    meterNeedsRedraw = false;
    updateCrosshair();
    requestAnimationFrame(tick);
  }

  let meterCycleTimer = null;

  function stepMeter(direction) {
    if (allMetersOn) return;
    const index = visibleModes.indexOf(activeMode);
    const count = visibleModes.length;
    applyMode(visibleModes[(index + direction + count) % count]);
  }

  function nextMeter() {
    stepMeter(1);
  }

  function applyMeterPlay(enabled) {
    enabled = !!enabled && !allMetersOn;
    if (meterCycleTimer !== null) clearInterval(meterCycleTimer);
    if (enabled) nextMeter();
    meterCycleTimer = enabled ? setInterval(nextMeter, 10000) : null;
    playMetersButton.classList.toggle('button-on', enabled);
    playMetersButton.setAttribute('aria-pressed', String(enabled));
    playMetersButton.title = enabled ? 'Stop cycling meters' : 'Start cycling meters';
  }

  visibleModes.forEach((mode) => {
    const button = buttonByMode[mode];
    button.addEventListener('click', () => {
      if (allMetersOn) {
        if (enabledModes.has(mode)) {
          enabledModes.delete(mode);
          clearCrosshair(mode);
        } else {
          enabledModes.add(mode);
        }
        if (mode === 'wavescope') wavescopeState.lastPushMs = 0;
        localStorage.setItem(`${storagePrefix}.visible.${mode}`, enabledModes.has(mode) ? 'on' : 'off');
        updateMeterControls();
        meterNeedsRedraw = true;
        requestAnimationFrame(redrawMeterFrame);
        return;
      }
      applyMeterPlay(false);
      applyMode(mode);
    });
  });

  nextButton.addEventListener('click', nextMeter);
  playMetersButton.addEventListener('click', () => applyMeterPlay(meterCycleTimer === null));
  window.addEventListener('pagehide', () => applyMeterPlay(false));

  allMetersButton.addEventListener('click', () => applyAllMetersMode(!allMetersOn));
  titlesButton?.addEventListener('click', () => applyTitles(!titlesOn));

  if (guidesButton) {
    guidesButton.addEventListener('click', () => applyGuides(!guidesOn));
  }

  if (brightButton) {
    brightButton.addEventListener('click', () => applyBright(!brightGuides));
  }

  if (colorButton) {
    colorButton.addEventListener('click', () => applyMulticolor(!multicolorOn));
  }

  rulersButton.addEventListener('click', () => applyRulers(!rulersOn));
  freezeButton.addEventListener('click', () => applyFreeze(!frozen));
  loudnessReset?.addEventListener('click', () => {
    loudnessCapture?.reset();
    if (frozen) {
      frozenLoudness = loudnessCapture?.read() || null;
    }
    meterNeedsRedraw = true;
  });
  preButton?.addEventListener('click', () => applyPre(!preOn));
  monoButton?.addEventListener('click', () => applyMono(!monoOn));
  crosshairButton.addEventListener('click', () => applyCrosshair(!crosshairOn));
  saveButton.addEventListener('click', () => {
    try {
      const bitmap = buildMeterBitmap();
      const now = new Date();
      const date = [now.getDate(), now.getMonth() + 1, now.getFullYear()].map(value => String(value).padStart(2, '0')).join('-');
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map(value => String(value).padStart(2, '0')).join('-');
      triggerDownloadFromCanvas(bitmap, `${release}_meters_${allMetersOn ? 'all' : activeMode}_${date}_${time}.png`);
    } catch (error) {
      console.warn('Meters bitmap save failed:', error);
    }
  });
  copyButton.addEventListener('click', async () => {
    try {
      await copyBitmapToClipboard(buildMeterBitmap());
    } catch (error) {
      console.warn('Meters bitmap copy failed:', error);
    }
  });
  availableModes.forEach((mode) => {
    const meterPlot = meterPlotByMode[mode];
    meterPlot.addEventListener('pointerdown', (event) => moveCrosshair(event, mode));
    meterPlot.addEventListener('pointerenter', (event) => moveCrosshair(event, mode));
    meterPlot.addEventListener('pointermove', (event) => moveCrosshair(event, mode));
    meterPlot.addEventListener('pointerleave', (event) => leaveCrosshair(event, mode));
    meterPlot.addEventListener('pointercancel', () => clearCrosshair(mode));
  });
  window.addEventListener('blur', () => clearCrosshair());
  window.addEventListener('scroll', () => updateCrosshair(), true);

  if (typeof ResizeObserver !== 'undefined') {
    const resizeObserver = new ResizeObserver(() => {
      meterNeedsRedraw = true;
      updateCrosshair();
    });
    Object.values(canvasByMode).forEach((canvas) => {
      if (canvas) resizeObserver.observe(canvas);
    });
  } else {
    window.addEventListener('resize', () => {
      meterNeedsRedraw = true;
      updateCrosshair();
    });
  }

  const themeObserver = new MutationObserver(() => {
    meterPalette = null;
    meterNeedsRedraw = true;
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  window.addEventListener('interface-color-change', (event) => {
    colorGrey1 = event.detail.color;
    applyBright(brightGuides, false);
  });

  window.addEventListener('pekosoft:bright-guides-global-change', (event) => {
    applyBright(event.detail?.enabled, false);
  });

  window.addEventListener('pekosoft:multicolor-global-change', (event) => {
    applyMulticolor(event.detail?.enabled, false);
  });

  window.addEventListener('pekosoft:rulers-global-change', (event) => {
    applyRulers(event.detail?.enabled, false);
  });

  const resetButton = document.getElementById('reset-button');
  if (resetButton) {
    resetButton.addEventListener('click', () => {
      applyMeterPlay(false);
      localStorage.removeItem(`${storagePrefix}.crosshair`);
      applyCrosshair(false, false);
      localStorage.removeItem(`${storagePrefix}.view_mode`);
      availableModes.forEach((mode) => {
        localStorage.removeItem(`${storagePrefix}.visible.${mode}`);
        enabledModes.add(mode);
      });
      applyAllMetersMode(false, false);
      localStorage.removeItem(`${storagePrefix}.titles`);
      applyTitles(true, false);
      localStorage.removeItem(`${storagePrefix}.mono`);
      applyMono(false, false);
      localStorage.removeItem(`${storagePrefix}.pre`);
      applyPre(false, false);
      applyFreeze(false);
      loudnessCapture?.reset();
      clearMeterFrame('spectroscope');
      clearMeterFrame('spectrogram');
      clearMeterFrame('level');
      clearMeterFrame('wavescope');
      clearMeterFrame('phasescope');
      clearMeterFrame('bit_meter');
    });
  }

  applyMode(activeMode);
  applyAllMetersMode(allMetersOn, false);
  applyTitles(titlesOn, false);
  applyGuides(guidesOn);
  applyBright(brightGuides);
  applyRulers(rulersOn, false);
  applyMulticolor(multicolorOn, false);
  applyMono(monoOn, false);
  applyPre(preOn, false);
  applyCrosshair(crosshairOn, false);
  setupPlotGestures();
  window.__pekosoftClearMeterFrame = clearMeterFrame;
  requestAnimationFrame(tick);
})();

// END OF FILE
