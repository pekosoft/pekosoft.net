// Pekosoft BPM Curve
// pekosoft.net/js/bpm_curve.js

window.addEventListener('DOMContentLoaded', () => {
  new BPMCurve();
});

class BPMCurve {
  constructor() {
    this.svg = document.getElementById('curve-svg');
    this.gridLayer = document.getElementById('curve-grid');
    this.curveLine = document.getElementById('curve-line');
    this.playhead = document.getElementById('curve-playhead');
    this.pointsLayer = document.getElementById('curve-points');
    this.labelsLayer = document.getElementById('curve-labels');
    this.statusText = document.getElementById('curve-status');
    this.infoText = document.querySelector('.info-text');

    this.playButton = document.getElementById('play-button');
    this.stopButton = document.getElementById('stop-button');
    this.loopButton = document.getElementById('loop-button');
    this.linkEndsButton = document.getElementById('link-ends-button');
    this.soundButton = document.getElementById('sound-button');
    this.beatSoundButton = document.getElementById('beat-sound-button');
    this.toneButton = document.getElementById('tone-button');
    this.beatsButton = document.getElementById('beats-button');
    this.addPointButton = document.getElementById('add-point-button');
    this.removePointButton = document.getElementById('remove-point-button');
    this.resetButton = document.getElementById('reset-button');
    this.copyButton = document.getElementById('copy-button');
    this.guidesButton = document.getElementById('guides-button');
    this.timelineGuidesButton = document.getElementById('timeline-guides-button');
    this.timelineBrightButton = document.getElementById('timeline-bright-button');
    this.panelValuesButton = document.getElementById('panel-values-button');
    this.panelCurveButton = document.getElementById('panel-curve-button');
    this.toggleValuesButton = document.getElementById('toggle-values-button');
    this.prevPointButton = document.getElementById('prev-point-button');
    this.nextPointButton = document.getElementById('next-point-button');
    this.undoButton = document.getElementById('undo-button');
    this.redoButton = document.getElementById('redo-button');
    this.selectAllPointsButton = document.getElementById('select-all-points-button');
    this.selectNoPointsButton = document.getElementById('select-no-points-button');
    this.moveUpButton = document.getElementById('move-up-button');
    this.moveDownButton = document.getElementById('move-down-button');
    this.moveLeftButton = document.getElementById('move-left-button');
    this.moveRightButton = document.getElementById('move-right-button');
    this.copySvgButton = document.getElementById('copy-svg-button');
    this.openInAudioPlayerButton = document.getElementById('open-in-audio-player-button');
    this.saveSvgButton = document.getElementById('save-svg-button');

    this.bpmOutput = document.getElementById('bpm-output');
    this.beatsOutput = document.getElementById('beats-output');
    this.pointsOutput = document.getElementById('points-output');
    this.positionInput = document.getElementById('position-input');
    this.hzInput = document.getElementById('hz-input');
    this.durationInput = document.getElementById('duration-input');
    this.durationKnob = document.getElementById('duration-knob');
    this.beatSelect = document.getElementById('beat-sound-type');
    this.toneSelect = document.getElementById('tone-type');
    this.curveSelect = document.getElementById('curve-select');
    this.pointTempoSlider = document.getElementById('point-tempo-slider');
    this.pointTempoDecreaseButton = document.getElementById('point-tempo-decrease-button');
    this.pointTempoIncreaseButton = document.getElementById('point-tempo-increase-button');
    this.beatVolumeSlider = document.getElementById('beat-volume-slider');
    this.beatVolumeDecreaseButton = document.getElementById('beat-volume-decrease-button');
    this.beatVolumeIncreaseButton = document.getElementById('beat-volume-increase-button');
    this.toneVolumeSlider = document.getElementById('tone-volume-slider');
    this.toneVolumeDecreaseButton = document.getElementById('tone-volume-decrease-button');
    this.toneVolumeIncreaseButton = document.getElementById('tone-volume-increase-button');

    this.instrumentBrightButton = document.getElementById('instrument-bright-button');
    this.instrumentRulersButton = document.getElementById('instrument-rulers-button');
    this.timelineSvg = document.getElementById('curve-timeline-svg');
    this.timelineContainer = document.getElementById('timeline-container');
    this.timelineWidth = 4096;
    this.timelineMinHeight = 256;
    this.timelineScroll = this.timelineContainer?.querySelector('.timeline-scroll');
    this.svgUtils = window.PekoSvgUtils;
    this.svgTimeline = window.PekoSvgTimeline;
    this.timelineResizeObserver = null;
    this.timelineRulers = this.svgTimeline?.createRulerLayout({
      container: this.timelineContainer,
      scrollElement: this.timelineScroll,
      cornerRuler: document.getElementById('curve-timeline-ruler-corner'),
      horizontalRuler: document.getElementById('curve-timeline-horizontal-ruler'),
      verticalRuler: document.getElementById('curve-timeline-vertical-ruler'),
      button: document.getElementById('rulers-button'),
      storageKey: 'bpm_curve.rulers',
      onVisibilityChange: () => this.renderTimeline()
    });
    const savedInstrumentRulers = localStorage.getItem('bpm_curve.instrument_rulers');
    this.isInstrumentRulersVisible = savedInstrumentRulers === null
      ? window.PekoRulers.getGlobal() : savedInstrumentRulers !== 'false';

    const savedInstrumentBright = localStorage.getItem('bpm_curve.instrument_bright');
    this.isInstrumentBright = savedInstrumentBright === null
      ? window.PekoBrightGuides.getGlobal() : savedInstrumentBright === 'true';

    this.svgWidth = 960;
    this.svgHeight = 520;
    this.rulerPadding = { top: 24, right: 62, bottom: 64, left: 60 };
    this.padding = this.rulerPadding;
    this.pointRadius = 8;
    this.minBpm = 0;
    this.maxBpm = 280;
    this.defaultDuration = 10;
    this.durationSeconds = this.defaultDuration;
    this.defaultHz = 440;
    this.defaultTone = 'sine';
    this.defaultCurve = 'sinusoid';
    this.defaultBeatVolume = 100;
    this.defaultToneVolume = 100;
    this.referenceHz = this.defaultHz;

    this.playPosition = 0;
    this.isPlaying = false;
    this.isLoopEnabled = true;
    this.areEndsLinked = false;
    this.isSoundEnabled = true;
    this.isBeatSoundEnabled = true;
    this.isToneEnabled = false;
    this.beatVolume = this.defaultBeatVolume;
    this.toneVolume = this.defaultToneVolume;
    this.isBeatsVisible = localStorage.getItem('bpm_curve.beats') === 'true';
    this.isValuesVisible = true;
    this.isAllPointsSelected = false;
    this.panelDirty = false;
    this.panelBaseline = '';
    this.panelCurveSignature = '';
    this.panelView = localStorage.getItem('bpm_curve.panel_view') === 'curve' ? 'curve' : 'values';
    this.isGuidesVisible = localStorage.getItem('bpm_curve.guides') === null
      ? localStorage.getItem('global.guides') !== 'false'
      : localStorage.getItem('bpm_curve.guides') === 'true';
    this.isTimelineGuidesVisible = localStorage.getItem('bpm_curve.timeline_guides') === null
      ? localStorage.getItem('global.guides') !== 'false'
      : localStorage.getItem('bpm_curve.timeline_guides') === 'true';
    this.isTimelineBright = localStorage.getItem('bpm_curve.timeline_bright') === null
      ? (window.PekoBrightGuides?.getGlobal() || false)
      : localStorage.getItem('bpm_curve.timeline_bright') === 'true';
    this.audioContext = null;
    this.metersAnalyser = null;
    this.preMetersAnalyser = null;
    this.masterMuteGainNode = null;
    this.metersLastActiveSec = 0;
    this.toneVoiceState = {};
    this.animationFrame = null;
    this.playStartedAt = 0;
    this.lastPlaybackPosition = 0;
    this.pointIdSeed = 1;
    this.selectedPointId = null;
    this.points = this.createDefaultPoints();
    this.undoStack = [];
    this.redoStack = [];
    this.historyLimit = 120;
    this.isApplyingHistory = false;
    this.holdIntervalId = null;
    this.holdTimeoutId = null;
    this.activeHoldButton = null;
    this.lastPointTapId = null;
    this.lastPointTapAt = 0;
    this.resizeRaf = 0;
    this.resizeObserver = null;
    this.lastBeatSoundAt = -Infinity;

    this.loadState();
    this.bindEvents();
    this.setupPresetMenu();
    this.syncCurveSelectToSelection();
    this.syncButtonStates();
    this.render();
  }

  createPoint(time, bpm, curve = this.defaultCurve) {
    return {
      id: this.pointIdSeed++,
      time: this.clamp(time, 0, this.getDuration()),
      bpm: this.clamp(bpm, this.minBpm, this.maxBpm),
      curve
    };
  }

  createDefaultPoints() {
    this.pointIdSeed = 1;
    return [
      this.createPoint(0, 120),
      this.createPoint(this.defaultDuration / 2, 240),
      this.createPoint(this.defaultDuration, 120)
    ];
  }

  setupPresetMenu() {
    const panel = document.getElementById('tool-icon-panel');
    const template = document.getElementById('curve-presets-template');
    if (panel && template) {
      panel.append(template.content.cloneNode(true));
      const menu = panel.querySelector('#curve-preset-select');
      menu.addEventListener('change', () => {
        if (!this.applyPreset(menu.value)) return;
        menu.value = '';
        const more = document.querySelector('#tool-container .module-more-btn');
        if (more?.getAttribute('aria-expanded') === 'true') {
          more.click();
          more.focus();
        }
      });
    }

    const url = new URL(window.location.href);
    if (url.searchParams.has('preset') && this.applyPreset(url.searchParams.get('preset'))) {
      url.searchParams.delete('preset');
      window.history.replaceState(window.history.state, '', url);
    }
  }

  applyPreset(id) {
    // Points are in seconds. The gentle and build ramps average their endpoint tempos.
    const gentleHalf = 32 * 60 / 122;
    const build = 16 * 60 / 130;
    const presets = new Map([
      ['gentle-push-pull', [[0, 120], [gentleHalf, 124], [2 * gentleHalf, 120]]],
      ['build-and-drop', [[0, 120], [build, 140, 'linear'], [build + 0.25, 120], [build + 4.25, 120]]],
      ['tempo-practice', [[0, 120], [8, 120, 'linear'], [8.2, 108], [17.09, 108, 'linear'],
        [17.29, 120], [25.29, 120, 'linear'], [25.49, 108], [34.38, 108]]]
    ]);
    const points = presets.get(id);
    if (!points) return false;

    this.recordUndoState();
    this.stopPlayback();
    const duration = Math.round(points.at(-1)[0] * 100) / 100;
    this.durationSeconds = duration;
    this.durationInput.value = String(duration);
    this.points = points.map(([time, bpm, curve], index) =>
      this.createPoint(index === points.length - 1 ? duration : time, bpm, curve));
    this.playPosition = 0;
    this.selectedPointId = null;
    this.isAllPointsSelected = false;
    // Preserve Link ends without letting it silently change a preset's endpoint.
    if (this.points[0].bpm !== this.points.at(-1).bpm) this.areEndsLinked = false;
    this.syncCurveSelectToSelection();
    this.render();
    return true;
  }

  bindEvents() {
    this.playButton.addEventListener('click', () => this.togglePlayback());
    this.stopButton?.addEventListener('click', () => {
      this.stopPlayback();
      this.playPosition = 0;
      this.render();
    });
    this.loopButton.addEventListener('click', () => {
      this.isLoopEnabled = !this.isLoopEnabled;
      this.syncButtonStates();
      this.saveState();
    });
    this.linkEndsButton?.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey) return;
      this.toggleLinkedEnds();
    });
    this.soundButton.addEventListener('click', () => {
      this.isSoundEnabled = !this.isSoundEnabled;
      this.syncButtonStates();
      this.updateContinuousTone();
      if (this.audioContext && this.audioContext.state === 'suspended') {
        this.audioContext.resume().catch(() => {
          // Resume is best-effort; the next gesture can retry.
        });
      }
      this.updateMasterSoundOutput();
      this.saveState();
    });
    this.beatSoundButton?.addEventListener('click', () => {
      this.isBeatSoundEnabled = !this.isBeatSoundEnabled;
      this.syncButtonStates();
      this.saveState();
    });
    this.toneButton?.addEventListener('click', () => {
      this.isToneEnabled = !this.isToneEnabled;
      this.syncButtonStates();
      this.updateContinuousTone();
      this.saveState();
    });
    this.beatsButton?.addEventListener('click', () => {
      this.isBeatsVisible = !this.isBeatsVisible;
      this.syncButtonStates();
      this.render();
      this.saveState();
    });
    this.toggleValuesButton?.addEventListener('click', () => this.toggleValues());
    this.prevPointButton?.addEventListener('click', () => this.selectPrevPoint());
    this.nextPointButton?.addEventListener('click', () => this.selectNextPoint());
    this.undoButton?.addEventListener('click', () => this.undo());
    this.redoButton?.addEventListener('click', () => this.redo());
    this.selectAllPointsButton?.addEventListener('click', () => this.selectAllPoints());
    this.selectNoPointsButton?.addEventListener('click', () => this.selectNoPoints());
    this.bindHoldButton(this.moveUpButton, () => this.moveSelectedPoints(0, 1), () => this.hasMoveTargets());
    this.bindHoldButton(this.moveDownButton, () => this.moveSelectedPoints(0, -1), () => this.hasMoveTargets());
    this.bindHoldButton(this.moveLeftButton, () => this.moveSelectedPoints(-0.02, 0), () => this.hasMoveTargets());
    this.bindHoldButton(this.moveRightButton, () => this.moveSelectedPoints(0.02, 0), () => this.hasMoveTargets());
    this.addPointButton.addEventListener('click', () => this.addPointAtCurrentPosition());
    this.removePointButton.addEventListener('click', () => this.removeSelectedOrNearestPoint());
    this.resetButton.addEventListener('click', () => this.resetCurve());
    this.copySvgButton?.addEventListener('click', () => {
      this.copyCurveAsPng();
    });
    this.openInAudioPlayerButton?.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey) return;
      if (this.getDuration() > 900) {
        window.alert('Audio Player export supports curves up to 15 minutes.');
        return;
      }
      window.AudioHandoff.open(() => this.renderCurveWav());
    });
    this.saveSvgButton?.addEventListener('click', () => {
      this.saveCurveAsPng();
    });
    this.copyButton.addEventListener('click', () => this.copySummary());
    this.bindPanelEditing();
    this.guidesButton?.addEventListener('click', () => {
      this.isGuidesVisible = !this.isGuidesVisible;
      localStorage.setItem('bpm_curve.guides', this.isGuidesVisible ? 'true' : 'false');
      this.syncButtonStates();
      this.render();
    });
    this.instrumentRulersButton?.addEventListener('click', () => {
      this.isInstrumentRulersVisible = !this.isInstrumentRulersVisible;
      localStorage.setItem('bpm_curve.instrument_rulers', String(this.isInstrumentRulersVisible));
      this.syncButtonStates();
      this.renderInstrument();
    });
    window.addEventListener('pekosoft:rulers-global-change', (event) => {
      this.isInstrumentRulersVisible = Boolean(event.detail?.enabled);
      this.syncButtonStates();
      this.renderInstrument();
    });
    this.instrumentBrightButton?.addEventListener('click', () => {
      this.isInstrumentBright = !this.isInstrumentBright;
      localStorage.setItem('bpm_curve.instrument_bright', String(this.isInstrumentBright));
      this.syncInstrumentBright();
      this.renderGrid();
    });
    this.timelineGuidesButton?.addEventListener('click', () => {
      this.isTimelineGuidesVisible = !this.isTimelineGuidesVisible;
      localStorage.setItem('bpm_curve.timeline_guides', this.isTimelineGuidesVisible ? 'true' : 'false');
      this.syncButtonStates();
      this.renderTimeline();
      this.saveState();
    });
    this.timelineBrightButton?.addEventListener('click', () => {
      this.isTimelineBright = !this.isTimelineBright;
      localStorage.setItem('bpm_curve.timeline_bright', String(this.isTimelineBright));
      this.syncButtonStates();
      this.renderTimeline();
    });
    window.addEventListener('pekosoft:bright-guides-global-change', (event) => {
      this.isInstrumentBright = Boolean(event.detail?.enabled);
      this.isTimelineBright = !!event.detail?.enabled;
      this.syncButtonStates();
      this.renderGrid();
      this.renderTimeline();
    });
    window.addEventListener('interface-color-change', () => this.renderTimeline());
    this.panelValuesButton?.addEventListener('click', () => this.setPanelView('values'));
    this.panelCurveButton?.addEventListener('click', () => this.setPanelView('curve'));

    this.positionInput.addEventListener('input', () => {
      this.playPosition = this.clamp(parseFloat(this.positionInput.value) || 0, 0, this.getDuration());
      this.render();
    });

    this.bpmOutput.addEventListener('change', () => this.handleBpmFieldCommit());
    this.bpmOutput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.handleBpmFieldCommit();
        this.bpmOutput.blur();
      }
    });

    const commitDuration = () => {
      const nextDuration = parseFloat(this.durationInput.value);
      this.setDuration(Number.isFinite(nextDuration) ? nextDuration : this.defaultDuration);
    };
    this.durationInput.addEventListener('change', commitDuration);
    bindKnobControl(this.durationKnob, {
      get: () => this.getDuration(),
      nudge: direction => this.setDuration(this.getDuration() + direction * 0.1),
      drag: (duration, distance) => this.setDuration(duration + Math.round(distance / 4) * 0.1),
      home: () => this.setDuration(1),
      reset: () => this.setDuration(this.defaultDuration)
    });

    this.hzInput.addEventListener('input', () => {
      const typedHz = this.clamp(parseFloat(this.hzInput.value) || this.defaultHz, 20, 20000);
      const bpm = Math.max(0, this.sampleBpmAt(this.playPosition));
      if (bpm > 0) {
        this.referenceHz = this.clamp((typedHz * 120) / bpm, 20, 20000);
      } else {
        this.referenceHz = typedHz;
      }
      this.renderSummary();
      if (this.isInstrumentRulersVisible) this.renderGrid();
      this.updateContinuousTone();
      this.saveState();
    });

    this.toneSelect.addEventListener('change', () => {
      this.renderSummary();
      this.updateContinuousTone();
      this.saveState();
    });

    this.curveSelect.addEventListener('change', () => {
      this.applyCurveToSelection(this.curveSelect.value);
    });

    if (this.pointTempoSlider) {
      let drag = null;
      this.pointTempoSlider.addEventListener('pointerdown', (event) => {
        drag = { pointerId: event.pointerId, point: this.getTempoPoint(), recorded: false };
      });
      const endTempoDrag = (event) => {
        if (drag?.pointerId === event.pointerId) drag = null;
      };
      window.addEventListener('pointerup', endTempoDrag);
      window.addEventListener('pointercancel', endTempoDrag);
      this.pointTempoSlider.addEventListener('blur', () => { drag = null; });
      this.pointTempoSlider.addEventListener('input', () => {
        const point = this.getTempoPoint();
        if (drag && drag.point !== point) {
          this.syncPointTempoControl();
          return;
        }
        if (this.updatePointTempo(Number(this.pointTempoSlider.value), !drag?.recorded) && drag) {
          drag.recorded = true;
        }
      });
    }
    for (const [button, step] of [[this.pointTempoDecreaseButton, -1], [this.pointTempoIncreaseButton, 1]]) {
      const adjust = () => {
        const point = this.getTempoPoint();
        if (point) this.updatePointTempo(Math.round(point.bpm) + step);
      };
      this.bindHoldButton(button, adjust, () => Boolean(this.getTempoPoint()));
      button?.addEventListener('click', (event) => {
        if (event.detail === 0) adjust();
      });
    }

    this.beatVolumeSlider?.addEventListener('input', () => {
      this.updateBeatVolume(parseInt(this.beatVolumeSlider.value, 10) || 0);
    });
    this.bindHoldButton(this.beatVolumeDecreaseButton, () => this.updateBeatVolume(this.beatVolume - 1), () => true);
    this.bindHoldButton(this.beatVolumeIncreaseButton, () => this.updateBeatVolume(this.beatVolume + 1), () => true);

    this.toneVolumeSlider?.addEventListener('input', () => {
      this.updateToneVolume(parseInt(this.toneVolumeSlider.value, 10) || 0);
    });
    this.bindHoldButton(this.toneVolumeDecreaseButton, () => this.updateToneVolume(this.toneVolume - 1), () => true);
    this.bindHoldButton(this.toneVolumeIncreaseButton, () => this.updateToneVolume(this.toneVolume + 1), () => true);

    this.svg.addEventListener('pointerdown', (event) => this.handleSvgPointerDown(event));
    this.svg.addEventListener('dblclick', (event) => this.handleSvgDoubleClick(event));
    this.svg.addEventListener('pointermove', (event) => this.handleSvgPointerMove(event));
    this.svg.addEventListener('pointerup', () => this.endDrag());
    this.svg.addEventListener('pointercancel', () => this.endDrag());

    window.addEventListener('pointerup', () => this.endDrag());
    window.addEventListener('resize', () => this.scheduleResizeRender());

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.scheduleResizeRender());
      this.resizeObserver.observe(this.svg);

      if (this.timelineContainer) {
        this.resizeObserver.observe(this.timelineContainer);
      }
    }

    if (this.timelineSvg && this.svgTimeline?.observeResize) {
      this.timelineResizeObserver = this.svgTimeline.observeResize({
        svg: this.timelineSvg,
        container: this.timelineContainer,
        onResize: () => this.renderTimeline()
      });
    }
  }

  scheduleResizeRender() {
    if (this.resizeRaf) return;
    this.resizeRaf = window.requestAnimationFrame(() => {
      this.resizeRaf = 0;
      this.render();
    });
  }

  async saveCurveAsPng() {
    const bitmap = await this.buildCurveBitmap();
    if (!bitmap) return;

    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = String(now.getFullYear());
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const filename = `bpm_curve_curve_${day}-${month}-${year}_${hours}-${minutes}-${seconds}.png`;

    const link = document.createElement('a');
    link.href = bitmap.toDataURL('image/png');
    link.download = typeof window.ensurePekosoftFilename === 'function'
      ? window.ensurePekosoftFilename(filename)
      : `pekosoft_${filename}`;
    link.click();
  }

  async copyCurveAsPng() {
    if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof ClipboardItem === 'undefined') {
      return;
    }

    const bitmap = await this.buildCurveBitmap();
    if (!bitmap) return;

    const blob = await new Promise((resolve) => {
      bitmap.toBlob((result) => resolve(result), 'image/png');
    });
    if (!blob) return;

    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob })
    ]);
  }

  cloneSvgWithInlineStyles() {
    const sourceSvg = this.svg;
    const cloneSvg = sourceSvg.cloneNode(true);

    cloneSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    cloneSvg.setAttribute('width', String(this.svgWidth));
    cloneSvg.setAttribute('height', String(this.svgHeight));
    cloneSvg.setAttribute('viewBox', `0 0 ${this.svgWidth} ${this.svgHeight}`);
    cloneSvg.setAttribute('preserveAspectRatio', 'none');

    const sourceElements = [sourceSvg, ...sourceSvg.querySelectorAll('*')];
    const cloneElements = [cloneSvg, ...cloneSvg.querySelectorAll('*')];
    const styleProps = [
      'fill',
      'stroke',
      'stroke-width',
      'vector-effect',
      'shape-rendering',
      'stroke-linecap',
      'stroke-linejoin',
      'stroke-dasharray',
      'opacity',
      'font-family',
      'font-size',
      'font-weight',
      'text-anchor',
      'dominant-baseline',
      'letter-spacing',
      'visibility',
      'display'
    ];

    for (let index = 0; index < sourceElements.length; index++) {
      const sourceNode = sourceElements[index];
      const cloneNode = cloneElements[index];
      if (!sourceNode || !cloneNode) continue;

      const computed = window.getComputedStyle(sourceNode);
      styleProps.forEach((prop) => {
        const value = computed.getPropertyValue(prop);
        if (value) {
          cloneNode.style.setProperty(prop, value);
        }
      });
    }

    const nonStretchGroups = cloneSvg.querySelectorAll('[data-non-stretch="1"]');
    nonStretchGroups.forEach((group) => {
      const x = parseFloat(group.getAttribute('data-origin-x') || '0');
      const y = parseFloat(group.getAttribute('data-origin-y') || '0');
      group.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
    });

    const background = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    background.setAttribute('x', '0');
    background.setAttribute('y', '0');
    background.setAttribute('width', String(this.svgWidth));
    background.setAttribute('height', String(this.svgHeight));
    background.setAttribute('fill', getComputedStyle(document.documentElement).getPropertyValue('--black').trim());
    cloneSvg.insertBefore(background, cloneSvg.firstChild);

    return cloneSvg;
  }

  buildCurveBitmap() {
    const width = this.svgWidth;
    const height = this.svgHeight;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const cloneSvg = this.cloneSvgWithInlineStyles();
    const svgData = new XMLSerializer().serializeToString(cloneSvg);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        const context = canvas.getContext('2d');
        if (context) {
          context.drawImage(image, 0, 0, width, height);
          URL.revokeObjectURL(url);
          resolve(canvas);
          return;
        }

        URL.revokeObjectURL(url);
        resolve(null);
      };

      image.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };

      image.src = url;
    });
  }

  getDuration() {
    return this.durationSeconds;
  }

  getHz() {
    return Math.max(20, this.referenceHz || this.defaultHz);
  }

  getBeatGain() {
    return this.clamp(this.beatVolume, 0, 100) / 100;
  }

  getToneGain() {
    return this.clamp(this.toneVolume, 0, 100) / 100;
  }

  getHzRulerLabel(bpm) {
    return Math.round(Math.max(20, this.getHz() * (bpm / 120))) + ' Hz';
  }

  getCurrentCurveHz(atTime = this.playPosition) {
    const bpm = Math.max(0, this.sampleBpmAt(atTime));
    return this.clamp(this.getHz() * (bpm / 120), 20, 20000);
  }

  normalizeToneChoice(tone) {
    const allowed = ['sine', 'square', 'sawtooth', 'triangle', 'piano'];
    return allowed.includes(tone) ? tone : this.defaultTone;
  }

  getToneTag() {
    const tone = this.normalizeToneChoice(this.toneSelect.value);
    if (tone === 'sine') return 'sin';
    if (tone === 'square') return 'sqr';
    if (tone === 'sawtooth') return 'saw';
    if (tone === 'triangle') return 'tri';
    return tone;
  }

  createSnapshot() {
    return {
      points: this.points.map((point) => ({ id: point.id, time: point.time, bpm: point.bpm, curve: point.curve })),
      selectedPointId: this.selectedPointId,
      isAllPointsSelected: this.isAllPointsSelected,
      playPosition: this.playPosition,
      duration: this.getDuration(),
      hz: this.getHz(),
      tone: this.toneSelect.value,
      curve: this.curveSelect.value,
      toneEnabled: this.isToneEnabled,
      linkEnds: this.areEndsLinked,
      isValuesVisible: this.isValuesVisible
    };
  }

  snapshotsMatch(left, right) {
    if (!left || !right) return false;
    return JSON.stringify(left) === JSON.stringify(right);
  }

  bindHoldButton(button, action, canRun) {
    if (!button) return;

    const start = (event) => {
      event.preventDefault();
      if (typeof canRun === 'function' && !canRun()) return;
      this.startHoldAction(button, action);
    };

    button.addEventListener('pointerdown', start);
    button.addEventListener('pointerup', () => this.stopHoldAction(button));
    button.addEventListener('pointerleave', () => this.stopHoldAction(button));
    button.addEventListener('pointercancel', () => this.stopHoldAction(button));
    button.addEventListener('click', (event) => event.preventDefault());
  }

  startHoldAction(button, action) {
    this.stopHoldAction(this.activeHoldButton);
    this.activeHoldButton = button;
    action();
    this.holdTimeoutId = window.setTimeout(() => {
      this.holdIntervalId = window.setInterval(() => {
        action();
      }, 70);
    }, 280);
  }

  stopHoldAction(button) {
    if (button && this.activeHoldButton && button !== this.activeHoldButton) return;
    if (this.holdTimeoutId !== null) {
      window.clearTimeout(this.holdTimeoutId);
      this.holdTimeoutId = null;
    }
    if (this.holdIntervalId !== null) {
      window.clearInterval(this.holdIntervalId);
      this.holdIntervalId = null;
    }
    if (!button || button === this.activeHoldButton) {
      this.activeHoldButton = null;
    }
  }

  applySnapshot(snapshot) {
    if (!snapshot) return;

    this.isApplyingHistory = true;
    this.points = snapshot.points.map((point) => ({
      id: point.id,
      time: this.clamp(point.time, 0, snapshot.duration),
      bpm: this.clamp(point.bpm, this.minBpm, this.maxBpm),
      curve: typeof point.curve === 'string' ? point.curve : this.defaultCurve
    }));
    this.points.sort((left, right) => left.time - right.time);
    this.pointIdSeed = this.points.reduce((maxId, point) => Math.max(maxId, point.id), 0) + 1;
    this.selectedPointId = snapshot.selectedPointId;
    this.isAllPointsSelected = !!snapshot.isAllPointsSelected;
    this.durationSeconds = snapshot.duration;
    this.durationInput.value = String(snapshot.duration);
    this.playPosition = this.clamp(snapshot.playPosition, 0, snapshot.duration);
    this.referenceHz = this.clamp(snapshot.hz, 20, 20000);
    this.hzInput.value = this.getCurrentCurveHz().toFixed(2).replace(/\.00$/, '');
    this.toneSelect.value = snapshot.tone;
    window.syncControlMenuKnob?.(this.toneSelect);
    this.curveSelect.value = snapshot.curve;
    this.isToneEnabled = !!snapshot.toneEnabled;
    this.areEndsLinked = snapshot.linkEnds === true;
    this.isValuesVisible = snapshot.isValuesVisible !== false;
    this.syncCurveSelectToSelection();
    this.applyToolValuesVisibility();
    this.isApplyingHistory = false;
    this.render();
  }

  recordUndoState() {
    if (this.isApplyingHistory) return;
    const snapshot = this.createSnapshot();
    const latest = this.undoStack[this.undoStack.length - 1];
    if (this.snapshotsMatch(latest, snapshot)) return;
    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.historyLimit) {
      this.undoStack.shift();
    }
    this.redoStack = [];
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const current = this.createSnapshot();
    const previous = this.undoStack.pop();
    this.redoStack.push(current);
    this.applySnapshot(previous);
  }

  redo() {
    if (this.redoStack.length === 0) return;
    const current = this.createSnapshot();
    const next = this.redoStack.pop();
    this.undoStack.push(current);
    this.applySnapshot(next);
  }

  toggleValues() {
    this.isValuesVisible = !this.isValuesVisible;
    this.applyToolValuesVisibility();
    this.render();
    this.syncButtonStates();
    this.saveState();
  }

  getCurveTargetPoint() {
    if (this.isAllPointsSelected) {
      return this.points[0] || null;
    }

    const selectedPoint = this.getSelectedPoint();
    if (selectedPoint) return selectedPoint;

    const points = this.getSortedPoints();
    if (points.length === 0) return null;

    let candidate = points[0];
    for (const point of points) {
      if (point.time <= this.playPosition) {
        candidate = point;
      } else {
        break;
      }
    }

    return candidate;
  }

  syncCurveSelectToSelection() {
    const targetPoint = this.getCurveTargetPoint();
    if (!targetPoint) return;
    this.curveSelect.value = targetPoint.curve || this.defaultCurve;
    window.syncControlMenuKnob?.(this.curveSelect);
  }

  applyCurveToSelection(curve) {
    const nextCurve = typeof curve === 'string' ? curve : this.defaultCurve;
    const targetPoint = this.getCurveTargetPoint();
    if (!targetPoint) return;

    this.recordUndoState();

    if (this.isAllPointsSelected) {
      this.points.forEach((point) => {
        point.curve = nextCurve;
      });
    } else {
      targetPoint.curve = nextCurve;
    }

    this.syncCurveSelectToSelection();
    this.render();
    this.saveState();
  }

  applyToolValuesVisibility() {
    if (this.labelsLayer) {
      this.labelsLayer.style.display = this.isValuesVisible ? '' : 'none';
    }
  }

  selectAllPoints() {
    if (!this.points.length) return;
    this.isAllPointsSelected = true;
    this.selectedPointId = this.getSortedPoints()[0].id;
    this.syncCurveSelectToSelection();
    this.render();
  }

  selectNoPoints() {
    this.isAllPointsSelected = false;
    this.selectedPointId = null;
    this.syncCurveSelectToSelection();
    this.render();
  }

  selectPrevPoint() {
    const points = this.getSortedPoints();
    if (!points.length) return;

    this.isAllPointsSelected = false;
    const currentIndex = points.findIndex((point) => point.id === this.selectedPointId);
    if (currentIndex >= 0) {
      const nextIndex = Math.max(0, currentIndex - 1);
      this.selectPointById(points[nextIndex].id);
      this.syncCurveSelectToSelection();
      return;
    }

    let nextIndex = 0;
    for (let index = points.length - 1; index >= 0; index--) {
      if (points[index].time < this.playPosition) {
        nextIndex = index;
        break;
      }
    }
    this.selectPointById(points[nextIndex].id);
    this.syncCurveSelectToSelection();
  }

  selectNextPoint() {
    const points = this.getSortedPoints();
    if (!points.length) return;

    this.isAllPointsSelected = false;
    const currentIndex = points.findIndex((point) => point.id === this.selectedPointId);
    if (currentIndex >= 0) {
      const nextIndex = Math.min(points.length - 1, currentIndex + 1);
      this.selectPointById(points[nextIndex].id);
      this.syncCurveSelectToSelection();
      return;
    }

    let nextIndex = points.length - 1;
    for (let index = 0; index < points.length; index++) {
      if (points[index].time > this.playPosition) {
        nextIndex = index;
        break;
      }
    }
    this.selectPointById(points[nextIndex].id);
    this.syncCurveSelectToSelection();
  }

  getMoveTargets() {
    if (this.isAllPointsSelected) return this.points;
    const selectedPoint = this.getSelectedPoint();
    if (selectedPoint) return [selectedPoint];
    return [];
  }

  hasMoveTargets() {
    return this.getMoveTargets().length > 0;
  }

  canRemoveSelectedPoint() {
    if (this.isAllPointsSelected) return false;
    const selectedPoint = this.getSelectedPoint();
    return !!selectedPoint && !this.isEndpointPointId(selectedPoint.id);
  }

  toggleLinkedEnds() {
    this.recordUndoState();
    this.areEndsLinked = !this.areEndsLinked;
    this.render();
  }

  syncLinkedEnds(editedPoint) {
    if (!this.areEndsLinked || this.points.length < 2) return;
    const first = this.points[0], last = this.points[this.points.length - 1];
    if (editedPoint === last) first.bpm = last.bpm;
    else if (!editedPoint || editedPoint === first) last.bpm = first.bpm;
  }

  setPointBpm(point, bpm) {
    point.bpm = bpm;
    this.syncLinkedEnds(point);
  }

  getTempoPoint() {
    return this.isAllPointsSelected ? null : this.getSelectedPoint();
  }

  updatePointTempo(value, record = true) {
    const point = this.getTempoPoint();
    if (!point || !Number.isFinite(value)) return false;
    const bpm = this.clamp(Math.round(value), this.minBpm, this.maxBpm);
    if (point.bpm === bpm) return false;
    if (record) this.recordUndoState();
    this.setPointBpm(point, bpm);
    this.render();
    this.updateContinuousTone();
    return true;
  }

  syncPointTempoControl() {
    const slider = this.pointTempoSlider;
    if (!slider) return;
    const point = this.getTempoPoint();
    const bpm = Math.round(point?.bpm ?? this.sampleBpmAt(this.playPosition));
    slider.value = String(bpm);
    slider.disabled = !point;
    slider.setAttribute('aria-valuetext', point ? `${bpm} BPM` : 'Select one point to edit its tempo');
    slider.dataset.statusLabel = point ? `Tempo: ${bpm} BPM.` : 'Tempo: Select one point to edit its tempo.';
    this.pointTempoDecreaseButton.disabled = !point || point.bpm <= this.minBpm;
    this.pointTempoIncreaseButton.disabled = !point || point.bpm >= this.maxBpm;
    this.pointTempoDecreaseButton.classList.toggle('grey', this.pointTempoDecreaseButton.disabled);
    this.pointTempoIncreaseButton.classList.toggle('grey', this.pointTempoIncreaseButton.disabled);
  }

  moveSelectedPoints(deltaTime, deltaBpm) {
    const targets = this.getMoveTargets();
    if (targets.length === 0) return;

    const updates = targets.map((point) => ({
      point,
      time: this.getConstrainedPointTime(point.id, point.time + deltaTime),
      bpm: this.clamp(point.bpm + deltaBpm, this.minBpm, this.maxBpm)
    }));
    const hasChanges = updates.some((update) => update.point.time !== update.time || update.point.bpm !== update.bpm);
    if (!hasChanges) return;

    this.recordUndoState();
    updates.forEach((update) => {
      update.point.time = update.time;
      update.point.bpm = update.bpm;
    });
    if (updates.length === 1) this.syncLinkedEnds(updates[0].point);

    this.points.sort((left, right) => left.time - right.time);
    const selectedPoint = this.getSelectedPoint();
    if (selectedPoint) {
      this.playPosition = selectedPoint.time;
    }
    this.render();
  }

  handleBpmFieldCommit() {
    const parsed = parseFloat(this.bpmOutput.value);
    if (!Number.isFinite(parsed)) {
      this.updateOutputs();
      return;
    }

    const nextBpm = this.clamp(Math.round(parsed), this.minBpm, this.maxBpm);
    this.recordUndoState();

    if (this.isAllPointsSelected) {
      this.points.forEach((point) => {
        point.bpm = nextBpm;
      });
      this.render();
      return;
    }

    const selectedPoint = this.getSelectedPoint();
    if (selectedPoint) {
      this.setPointBpm(selectedPoint, nextBpm);
      this.playPosition = selectedPoint.time;
      this.render();
      return;
    }

    const targetTime = this.clamp(this.playPosition, 0, this.getDuration());
    const epsilon = 0.02;
    let targetPoint = this.points.find((point) => Math.abs(point.time - targetTime) <= epsilon) || null;

    if (targetPoint) {
      this.setPointBpm(targetPoint, nextBpm);
    } else {
      targetPoint = this.createPoint(targetTime, nextBpm);
      this.points.push(targetPoint);
      this.points.sort((left, right) => left.time - right.time);
    }

    this.isAllPointsSelected = false;
    this.selectedPointId = targetPoint.id;
    this.playPosition = targetPoint.time;
    this.render();
  }

  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  syncInstrumentBright() {
    this.svg.classList.toggle('curve-instrument-bright', this.isInstrumentBright);
    this.instrumentBrightButton?.classList.toggle('button-on', this.isInstrumentBright);
    this.instrumentBrightButton?.setAttribute('aria-pressed', String(this.isInstrumentBright));
  }

  syncButtonStates() {
    const handoff = this.openInAudioPlayerButton;
    if (handoff) {
      handoff.disabled = typeof OfflineAudioContext !== 'function' ||
        (!this.isBeatSoundEnabled && !this.isToneEnabled);
      handoff.classList.toggle('grey', handoff.disabled);
    }
    this.loopButton.classList.toggle('button-on', this.isLoopEnabled);
    this.linkEndsButton?.classList.toggle('button-on', this.areEndsLinked);
    this.linkEndsButton?.setAttribute('aria-pressed', String(this.areEndsLinked));
    this.soundButton.classList.toggle('button-on', this.isSoundEnabled);
    this.beatSoundButton?.classList.toggle('button-on', this.isBeatSoundEnabled);
    this.toggleValuesButton?.classList.toggle('button-on', this.isValuesVisible);
    this.selectAllPointsButton?.classList.remove('button-on');
    this.playButton.classList.toggle('button-on', this.isPlaying);
    this.playButton.querySelector('.button-text').textContent = this.isPlaying ? 'Pause' : 'Play';
    this.toneButton?.classList.toggle('button-on', this.isToneEnabled);
    this.beatsButton?.classList.toggle('button-on', this.isBeatsVisible);
    this.guidesButton?.classList.toggle('button-on', this.isGuidesVisible);
    this.syncInstrumentBright();
    this.instrumentRulersButton?.classList.toggle('button-on', this.isInstrumentRulersVisible);
    this.instrumentRulersButton?.setAttribute('aria-pressed', String(this.isInstrumentRulersVisible));
    this.timelineGuidesButton?.classList.toggle('button-on', this.isTimelineGuidesVisible);
    this.timelineBrightButton?.classList.toggle('button-on', this.isTimelineBright);
    this.panelValuesButton?.classList.toggle('button-on', this.panelView === 'values');
    this.panelCurveButton?.classList.toggle('button-on', this.panelView === 'curve');
    if (this.removePointButton) {
      const removeDisabled = !this.canRemoveSelectedPoint();
      this.removePointButton.disabled = removeDisabled;
      this.removePointButton.classList.toggle('grey', removeDisabled);
      this.removePointButton.setAttribute('aria-disabled', removeDisabled ? 'true' : 'false');
    }
    if (this.undoButton) {
      const undoDisabled = this.undoStack.length === 0;
      this.undoButton.disabled = undoDisabled;
      this.undoButton.classList.toggle('grey', undoDisabled);
      this.undoButton.setAttribute('aria-disabled', undoDisabled ? 'true' : 'false');
    }
    if (this.redoButton) {
      const redoDisabled = this.redoStack.length === 0;
      this.redoButton.disabled = redoDisabled;
      this.redoButton.classList.toggle('grey', redoDisabled);
      this.redoButton.setAttribute('aria-disabled', redoDisabled ? 'true' : 'false');
    }
  }

  setPanelView(view) {
    const nextView = view === 'curve' ? 'curve' : 'values';
    if (this.panelView === nextView) return;
    if (this.panelDirty && !this.confirmReplacingDraft()) return;
    this.panelDirty = false;
    this.setPanelStatus('');
    this.panelView = nextView;
    localStorage.setItem('bpm_curve.panel_view', this.panelView);
    this.syncButtonStates();
    this.refreshPanelText();
  }

  loadState() {
    const saved = localStorage.getItem('bpm_curve.state');
    if (!saved) return;

    try {
      const state = JSON.parse(saved);
      if (Number.isFinite(state.duration)) {
        this.durationSeconds = Math.max(1, state.duration);
        this.durationInput.value = String(this.durationSeconds);
      }
      if (Number.isFinite(state.position)) {
        this.playPosition = state.position;
      }
      if (Number.isFinite(state.hz)) {
        this.referenceHz = this.clamp(state.hz, 20, 20000);
        this.hzInput.value = this.getCurrentCurveHz().toFixed(2).replace(/\.00$/, '');
      }
      if (typeof state.tone === 'string') {
        this.toneSelect.value = this.normalizeToneChoice(state.tone);
        window.syncControlMenuKnob?.(this.toneSelect);
      }
      if (typeof state.curve === 'string') {
        this.curveSelect.value = state.curve;
      }
      if (typeof state.loop === 'boolean') {
        this.isLoopEnabled = state.loop;
      }
      this.areEndsLinked = state.linkEnds === true;
      if (typeof state.sound === 'boolean') {
        this.isSoundEnabled = state.sound;
      }
      if (typeof state.beatSound === 'boolean') {
        this.isBeatSoundEnabled = state.beatSound;
      }
      if (Number.isFinite(state.beatVolume)) {
        this.beatVolume = this.clamp(Math.round(state.beatVolume), 0, 100);
      } else if (Number.isFinite(state.volume)) {
        this.beatVolume = this.clamp(Math.round(state.volume), 0, 100);
      }
      if (Number.isFinite(state.toneVolume)) {
        this.toneVolume = this.clamp(Math.round(state.toneVolume), 0, 100);
      } else if (Number.isFinite(state.volume)) {
        this.toneVolume = this.clamp(Math.round(state.volume), 0, 100);
      }
      if (typeof state.toneEnabled === 'boolean') {
        this.isToneEnabled = state.toneEnabled;
      }
      if (typeof state.beats === 'boolean') {
        this.isBeatsVisible = state.beats;
      }
      if (typeof state.guides === 'boolean') {
        this.isGuidesVisible = state.guides;
      }
      if (typeof state.timelineGuides === 'boolean') {
        this.isTimelineGuidesVisible = state.timelineGuides;
      }
      if (typeof state.valuesVisible === 'boolean') {
        this.isValuesVisible = state.valuesVisible;
      }
      if (typeof state.allPointsSelected === 'boolean') {
        this.isAllPointsSelected = state.allPointsSelected;
      }
      if (Array.isArray(state.points) && state.points.length >= 2) {
        this.points = state.points
          .filter((point) => Number.isFinite(point.time) && Number.isFinite(point.bpm))
          .map((point) => ({
            id: this.pointIdSeed++,
            time: this.clamp(point.time, 0, this.getDuration()),
            bpm: this.clamp(point.bpm, this.minBpm, this.maxBpm),
            curve: typeof point.curve === 'string' ? point.curve : this.defaultCurve
          }));
      }
      if (typeof state.selectedPointId === 'number') {
        this.selectedPointId = state.selectedPointId;
      }
      this.points.sort((left, right) => left.time - right.time);
      this.applyToolValuesVisibility();
      this.syncVolumeControls();
    } catch {
      this.points = this.createDefaultPoints();
    }
  }

  saveState() {
    const state = {
      duration: this.getDuration(),
      position: this.playPosition,
      hz: this.getHz(),
      tone: this.normalizeToneChoice(this.toneSelect.value),
      curve: this.curveSelect.value,
      loop: this.isLoopEnabled,
      linkEnds: this.areEndsLinked,
      sound: this.isSoundEnabled,
      beatSound: this.isBeatSoundEnabled,
      beatVolume: this.beatVolume,
      toneVolume: this.toneVolume,
      toneEnabled: this.isToneEnabled,
      beats: this.isBeatsVisible,
      guides: this.isGuidesVisible,
      timelineGuides: this.isTimelineGuidesVisible,
      valuesVisible: this.isValuesVisible,
      allPointsSelected: this.isAllPointsSelected,
      points: this.points.map((point) => ({ time: point.time, bpm: point.bpm, curve: point.curve })),
      selectedPointId: this.selectedPointId
    };

    localStorage.setItem('bpm_curve.state', JSON.stringify(state));
  }

  resetCurve() {
    if (this.panelDirty && !this.confirmReplacingDraft()) return;
    this.panelDirty = false;
    this.syncPanelEditButtons();
    this.setPanelStatus('');
    this.stopPlayback();
    this.durationSeconds = this.defaultDuration;
    this.durationInput.value = String(this.defaultDuration);
    this.referenceHz = this.defaultHz;
    this.hzInput.value = String(this.defaultHz);
    if (this.beatSelect) {
      this.beatSelect.value = window.getDefaultBeatSound?.() || 'click';
      window.syncControlMenuKnob?.(this.beatSelect);
    }
    this.toneSelect.value = this.defaultTone;
    window.syncControlMenuKnob?.(this.toneSelect);
    this.curveSelect.value = this.defaultCurve;
    this.isLoopEnabled = true;
    this.areEndsLinked = false;
    this.isSoundEnabled = true;
    this.isBeatSoundEnabled = true;
    this.beatVolume = this.defaultBeatVolume;
    this.toneVolume = this.defaultToneVolume;
    this.isToneEnabled = false;
    this.isBeatsVisible = false;
    this.isValuesVisible = true;
    this.isAllPointsSelected = false;
    this.isGuidesVisible = localStorage.getItem('global.guides') !== 'false';
    this.isTimelineGuidesVisible = localStorage.getItem('global.guides') !== 'false';
    this.playPosition = 0;
    this.points = this.createDefaultPoints();
    this.selectedPointId = null;
    this.undoStack = [];
    this.redoStack = [];
    this.applyToolValuesVisibility();
    this.stopContinuousTone();
    localStorage.removeItem('bpm_curve.state');
    localStorage.removeItem('bpm_curve.guides');
    localStorage.removeItem('bpm_curve.timeline_guides');
    localStorage.removeItem('bpm_curve.instrument_bright');
    localStorage.removeItem('bpm_curve.timeline_bright');
    this.isTimelineBright = window.PekoBrightGuides?.getGlobal?.() ?? (localStorage.getItem('global.bright_guides') === 'true');
    localStorage.removeItem('bpm_curve.instrument_rulers');
    this.isInstrumentBright = window.PekoBrightGuides.getGlobal();
    localStorage.removeItem('bpm_curve.rulers');
    this.isInstrumentRulersVisible = window.PekoRulers.getGlobal();
    this.timelineRulers?.setVisible(window.PekoRulers.getGlobal(), false);
    this.updateMasterSoundOutput();
    this.syncButtonStates();
    this.syncVolumeControls();
    this.render();
  }

  updateBeatVolume(nextVolume, shouldSave = true) {
    this.beatVolume = this.clamp(Math.round(nextVolume), 0, 100);
    this.syncVolumeControls();
    if (shouldSave) {
      this.saveState();
    }
  }

  updateToneVolume(nextVolume, shouldSave = true) {
    this.toneVolume = this.clamp(Math.round(nextVolume), 0, 100);
    this.syncVolumeControls();
    this.updateContinuousTone();
    if (shouldSave) {
      this.saveState();
    }
  }

  syncVolumeControls() {
    if (this.beatVolumeSlider) {
      this.beatVolumeSlider.value = String(this.beatVolume);
      globalThis.syncLinkedRangeField?.(this.beatVolumeSlider);
    }
    if (this.toneVolumeSlider) {
      this.toneVolumeSlider.value = String(this.toneVolume);
      globalThis.syncLinkedRangeField?.(this.toneVolumeSlider);
    }
  }

  setDuration(nextDuration) {
    const previousDuration = this.getDuration();
    const duration = Math.max(1, Number(nextDuration.toFixed(2)));
    this.durationInput.value = duration.toFixed(2).replace(/\.00$/, '');
    if (duration === previousDuration) return;
    this.recordUndoState();
    const scale = duration / previousDuration;
    this.durationSeconds = duration;
    this.points = this.points.map((point) => ({
      ...point,
      time: this.clamp(point.time * scale, 0, duration)
    }));
    this.playPosition = this.clamp(this.playPosition * scale, 0, duration);
    if (this.isPlaying) this.playStartedAt = performance.now() - this.playPosition * 1000;
    this.render();
    this.saveState();
  }

  getSortedPoints() {
    return [...this.points].sort((left, right) => left.time - right.time);
  }

  getPointIndexById(id) {
    return this.points.findIndex((point) => point.id === id);
  }

  isEndpointPointId(pointId) {
    const points = this.getSortedPoints();
    return points.length > 0 && (points[0].id === pointId || points[points.length - 1].id === pointId);
  }

  getEndpointFixedTime(pointId) {
    const points = this.getSortedPoints();
    if (points.length === 0) return null;
    if (points[0].id === pointId) return 0;
    if (points[points.length - 1].id === pointId) return this.getDuration();
    return null;
  }

  getConstrainedPointTime(pointId, requestedTime) {
    const endpointTime = this.getEndpointFixedTime(pointId);
    if (endpointTime !== null) return endpointTime;

    const duration = this.getDuration();
    const sorted = this.getSortedPoints();
    const index = sorted.findIndex((point) => point.id === pointId);
    if (index < 0) {
      return this.clamp(requestedTime, 0, duration);
    }

    const minGap = 0.01;
    const previous = sorted[index - 1] || null;
    const next = sorted[index + 1] || null;
    const minTime = previous ? (previous.time + minGap) : 0;
    const maxTime = next ? (next.time - minGap) : duration;
    return this.clamp(requestedTime, minTime, maxTime);
  }

  getSelectedPoint() {
    if (this.selectedPointId === null) return null;
    return this.points.find((point) => point.id === this.selectedPointId) || null;
  }

  selectPointById(id) {
    this.isAllPointsSelected = false;
    this.selectedPointId = id;
    const point = this.getSelectedPoint();
    if (point) {
      this.playPosition = point.time;
      this.curveSelect.value = point.curve || this.defaultCurve;
    }
    this.render();
  }

  addPointAtCurrentPosition() {
    this.recordUndoState();
    const time = this.clamp(this.playPosition, 0, this.getDuration());
    const bpm = this.sampleBpmAt(time);
    const point = this.createPoint(time, bpm, this.curveSelect.value);
    this.points.push(point);
    this.points.sort((left, right) => left.time - right.time);
    this.isAllPointsSelected = false;
    this.selectedPointId = point.id;
    this.render();
    this.saveState();
  }

  removeSelectedOrNearestPoint() {
    if (this.points.length <= 2) return;
    if (!this.canRemoveSelectedPoint()) return;

    let index = this.getPointIndexById(this.selectedPointId);
    if (index >= 0) {
      this.recordUndoState();
      const removed = this.points.splice(index, 1)[0];
      if (removed && this.selectedPointId === removed.id) {
        this.selectedPointId = this.points[Math.max(0, index - 1)]?.id ?? this.points[0]?.id ?? null;
      }
      this.render();
      this.saveState();
    }
  }

  handleSvgPointerDown(event) {
    if (event.pointerType === 'touch') {
      event.preventDefault();
    }

    const position = this.getSvgPosition(event);
    const pointElement = event.target.closest('.curve-point');
    if (!pointElement && this.isInstrumentRulersVisible &&
        (position.x < this.padding.left || position.x > this.svgWidth - this.padding.right || position.y < this.padding.top)) return;
    let pointId = Number.parseInt(pointElement?.getAttribute('data-point-id') || '', 10);

    if (!Number.isFinite(pointId)) {
      // On touch, allow a larger hit radius so dragging near a point won't create a new one.
      const snapRadiusPx = event.pointerType === 'touch' ? 24 : 12;
      pointId = this.findNearestPointId(position, snapRadiusPx);
    }

    if (Number.isFinite(pointId)) {
      const now = performance.now();
      const isDoubleTap = this.lastPointTapId === pointId && (now - this.lastPointTapAt) <= 320;
      this.lastPointTapId = pointId;
      this.lastPointTapAt = now;

      if (isDoubleTap) {
        this.lastPointTapId = null;
        this.lastPointTapAt = 0;
        this.removePointById(pointId);
        return;
      }

      this.selectPointById(pointId);
      this.dragState = {
        id: pointId,
        pointerId: event.pointerId,
        historyRecorded: false
      };
      this.capturePointer(event.pointerId);
      return;
    }

    if (event.target.closest('svg')) {
      const time = this.getTimeFromSvgX(position.x);
      const bpm = this.clamp(this.getBpmFromY(position.y), this.minBpm, this.maxBpm);
      const point = this.addPointAtPosition(time, bpm);
      if (point) {
        this.dragState = {
          id: point.id,
          pointerId: event.pointerId,
          historyRecorded: true
        };
        this.capturePointer(event.pointerId);
      }
    }
  }

  handleSvgDoubleClick(event) {
    event.preventDefault();
  }

  handleSvgPointerMove(event) {
    if (!this.dragState || this.dragState.pointerId !== event.pointerId) return;
    if (event.pointerType === 'touch') {
      event.preventDefault();
    }
    const point = this.points.find((entry) => entry.id === this.dragState.id);
    if (!point) return;

    if (!this.dragState.historyRecorded) {
      this.recordUndoState();
      this.dragState.historyRecorded = true;
    }

    const position = this.getSvgPosition(event);
    const requestedTime = this.getTimeFromSvgX(position.x);
    const nextTime = this.getConstrainedPointTime(point.id, requestedTime);
    const nextBpm = this.clamp(this.getBpmFromY(position.y), this.minBpm, this.maxBpm);
    point.time = nextTime;
    this.setPointBpm(point, nextBpm);
    this.points.sort((left, right) => left.time - right.time);
    this.playPosition = nextTime;
    this.render();
    this.saveState();
  }

  endDrag() {
    this.dragState = null;
    this.stopHoldAction();
  }

  capturePointer(pointerId) {
    if (typeof this.svg.setPointerCapture !== 'function') return;
    try {
      this.svg.setPointerCapture(pointerId);
    } catch {
      // Ignore capture failures; drag still works where capture is unsupported.
    }
  }

  findNearestPointId(position, radiusPx = 12) {
    const duration = this.getDuration();
    const range = this.getBpmRange();
    const innerWidth = this.getInnerWidth();
    const innerHeight = this.getInnerHeight();
    const scale = this.getSvgScaleFactors();
    const radiusSvgX = radiusPx / (scale.x || 1);
    const radiusSvgY = radiusPx / (scale.y || 1);

    let bestId = null;
    let bestDistance = Infinity;

    this.points.forEach((point) => {
      const x = this.padding.left + (point.time / duration) * innerWidth;
      const y = this.padding.top + innerHeight - (((point.bpm - range.min) / (range.max - range.min || 1)) * innerHeight);
      const dx = position.x - x;
      const dy = position.y - y;
      const normalized = Math.sqrt(((dx * dx) / ((radiusSvgX * radiusSvgX) || 1)) + ((dy * dy) / ((radiusSvgY * radiusSvgY) || 1)));
      if (normalized <= 1 && normalized < bestDistance) {
        bestDistance = normalized;
        bestId = point.id;
      }
    });

    return bestId;
  }

  addPointAtPosition(time, bpm) {
    this.recordUndoState();
    const point = this.createPoint(time, bpm, this.curveSelect.value);
    this.points.push(point);
    this.points.sort((left, right) => left.time - right.time);
    this.isAllPointsSelected = false;
    this.selectedPointId = point.id;
    this.playPosition = point.time;
    this.render();
    this.saveState();
    return point;
  }

  removePointById(pointId) {
    if (this.points.length <= 2) return;
    if (this.isEndpointPointId(pointId)) return;

    const index = this.getPointIndexById(pointId);
    if (index < 0) return;

    this.recordUndoState();
    this.points.splice(index, 1);
    this.isAllPointsSelected = false;
    this.selectedPointId = this.points[Math.max(0, index - 1)]?.id ?? this.points[0]?.id ?? null;
    const selectedPoint = this.getSelectedPoint();
    if (selectedPoint) {
      this.playPosition = selectedPoint.time;
    }
    this.render();
    this.saveState();
  }

  getSvgPosition(event) {
    const rect = this.svg.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * this.svgWidth;
    const y = ((event.clientY - rect.top) / rect.height) * this.svgHeight;
    return { x, y };
  }

  getTimeFromSvgX(x) {
    const innerWidth = this.getInnerWidth();
    const clampedX = this.clamp(x, this.padding.left, this.svgWidth - this.padding.right);
    return ((clampedX - this.padding.left) / (innerWidth || 1)) * this.getDuration();
  }

  getInnerWidth() {
    return this.svgWidth - this.padding.left - this.padding.right;
  }

  getInnerHeight() {
    return this.svgHeight - this.padding.top - this.padding.bottom;
  }

  getBpmRange() {
    return {
      min: this.minBpm,
      max: this.maxBpm
    };
  }

  getYFromBpm(bpm) {
    const range = this.getBpmRange();
    const innerHeight = this.getInnerHeight();
    const scale = (bpm - range.min) / (range.max - range.min || 1);
    return this.padding.top + innerHeight - (scale * innerHeight);
  }

  getBpmFromY(y) {
    const range = this.getBpmRange();
    const innerHeight = this.getInnerHeight();
    const clampedY = this.clamp(y, this.padding.top, this.svgHeight - this.padding.bottom);
    const scale = 1 - ((clampedY - this.padding.top) / (innerHeight || 1));
    return range.min + scale * (range.max - range.min);
  }

  getSvgScaleFactors() {
    const rect = this.svg.getBoundingClientRect();
    const scaleX = rect.width > 0 ? rect.width / this.svgWidth : 1;
    const scaleY = rect.height > 0 ? rect.height / this.svgHeight : 1;
    return {
      x: scaleX || 1,
      y: scaleY || 1
    };
  }

  applyNonStretchTextTransform(textNode, x, y) {
    const scale = this.getSvgScaleFactors();
    const inverseX = 1 / scale.x;
    const inverseY = 1 / scale.y;
    textNode.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${inverseX.toFixed(5)} ${inverseY.toFixed(5)})`);
  }

  createNonStretchGroup(x, y, scale = this.getSvgScaleFactors()) {
    const inverseX = 1 / scale.x;
    const inverseY = 1 / scale.y;
    const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    group.setAttribute('data-non-stretch', '1');
    group.setAttribute('data-origin-x', x.toFixed(2));
    group.setAttribute('data-origin-y', y.toFixed(2));
    group.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${inverseX.toFixed(5)} ${inverseY.toFixed(5)})`);
    return group;
  }

  sampleBpmAt(time) {
    const points = this.getSortedPoints();
    const duration = this.getDuration();
    const clampedTime = this.clamp(time, 0, duration);

    if (points.length === 0) return 0;
    if (clampedTime <= points[0].time) return points[0].bpm;
    if (clampedTime >= points[points.length - 1].time) return points[points.length - 1].bpm;

    for (let index = 0; index < points.length - 1; index++) {
      const left = points[index];
      const right = points[index + 1];
      if (clampedTime >= left.time && clampedTime <= right.time) {
        const span = right.time - left.time || 1;
        const ratio = (clampedTime - left.time) / span;
        const curveRatio = this.getCurveRatio(ratio, left.curve || this.defaultCurve);
        return left.bpm + (right.bpm - left.bpm) * curveRatio;
      }
    }

    return points[points.length - 1].bpm;
  }

  getCurveRatio(ratio, mode = this.curveSelect.value) {

    if (mode === 'linear') {
      return ratio;
    }

    if (mode === 'exponential') {
      const intensity = 4;
      return (Math.exp(intensity * ratio) - 1) / (Math.exp(intensity) - 1);
    }

    if (mode === 'logarithmic') {
      const intensity = 9;
      return Math.log1p(intensity * ratio) / Math.log1p(intensity);
    }

    return (1 - Math.cos(Math.PI * ratio)) / 2;
  }

  integrateBeats() {
    return this.integrateBeatsTo(this.getDuration());
  }

  integrateBeatsTo(time) {
    const duration = this.getDuration();
    const endTime = this.clamp(time, 0, duration);
    const samples = Math.max(16, Math.round((endTime / duration) * 512));
    const step = endTime / samples;
    let beats = 0;
    let previous = this.sampleBpmAt(0);

    for (let index = 1; index <= samples; index++) {
      const currentTime = step * index;
      const current = this.sampleBpmAt(currentTime);
      beats += ((previous + current) * 0.5 * step) / 60;
      previous = current;
    }

    return beats;
  }

  getBeatTimes(beatStride = 1) {
    const duration = this.getDuration();
    const beatTimes = [0];
    const samples = Math.max(256, Math.min(2048, Math.round(duration * 80)));
    const step = duration / samples;
    let previousTime = 0;
    let previousBpm = this.sampleBpmAt(0);
    let accumulatedBeats = 0;
    let nextBeat = beatStride;

    for (let index = 1; index <= samples; index++) {
      const currentTime = step * index;
      const currentBpm = this.sampleBpmAt(currentTime);
      const segmentBeats = ((previousBpm + currentBpm) * 0.5 * (currentTime - previousTime)) / 60;
      const segmentEndBeats = accumulatedBeats + segmentBeats;

      while (segmentEndBeats >= nextBeat) {
        const ratio = segmentBeats > 0 ? (nextBeat - accumulatedBeats) / segmentBeats : 0;
        const beatTime = previousTime + ((currentTime - previousTime) * this.clamp(ratio, 0, 1));
        beatTimes.push(beatTime);
        nextBeat += beatStride;
      }

      accumulatedBeats = segmentEndBeats;
      previousTime = currentTime;
      previousBpm = currentBpm;
    }

    return beatTimes;
  }

  buildCurvePath() {
    const duration = this.getDuration();
    const points = [];
    const samples = 256;
    const innerWidth = this.getInnerWidth();
    const range = this.getBpmRange();
    const innerHeight = this.getInnerHeight();

    for (let index = 0; index <= samples; index++) {
      const time = (duration * index) / samples;
      const bpm = this.sampleBpmAt(time);
      const x = this.padding.left + (time / duration) * innerWidth;
      const y = this.padding.top + innerHeight - (((bpm - range.min) / (range.max - range.min || 1)) * innerHeight);
      points.push(`${index === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
    }

    return points.join(' ');
  }

  renderGrid() {
    const duration = this.getDuration();
    const innerWidth = this.getInnerWidth();
    const innerHeight = this.getInnerHeight();
    const range = this.getBpmRange();
    const scale = this.getSvgScaleFactors();
    const fragment = document.createDocumentFragment();
    const ns = 'http://www.w3.org/2000/svg';
    const colors = getComputedStyle(document.documentElement);
    const color = colors.getPropertyValue(this.isInstrumentBright ? '--white' : '--grey1').trim();
    const width = innerWidth * scale.x;
    const height = innerHeight * scale.y;
    const left = this.padding.left;
    const top = this.padding.top;
    const right = left + innerWidth;
    const bottom = top + innerHeight;

    // Prefer round increments that remain readable at the current viewport.
    const maxTicks = Math.max(2, Math.min(64, Math.floor(width / 45)));
    const requestedStep = Math.max(duration > 2 ? 1 : 0.1, duration / maxTicks);
    const magnitude = 10 ** Math.floor(Math.log10(requestedStep));
    const step = [1, 2, 5, 10].find(n => n * magnitude >= requestedStep) * magnitude;
    const times = [0];
    for (let t = step; t < duration - 1e-6; t += step) times.push(t);
    times.push(duration);
    const timeTicks = times.map((time, index) => ({
      position: index === 0 ? 0.01 : width * time / duration,
      label: time.toFixed(step < 1 ? 1 : Number.isInteger(time) ? 0 : 1) + 's',
      labelPosition: index === times.length - 1 ? 'before' : 'after',
      drawLine: index > 0 && index < times.length - 1
    }));
    const bpmStep = height >= 560 ? 20 : height >= 200 ? 40 : 80;
    const bpms = [range.max];
    for (let bpm = Math.floor((range.max - 1e-6) / bpmStep) * bpmStep; bpm > range.min; bpm -= bpmStep) bpms.push(bpm);
    bpms.push(range.min);
    const bpmTicks = bpms.map((bpm, index) => ({
      position: height * (range.max - bpm) / (range.max - range.min || 1),
      label: String(Math.round(bpm)), hz: this.getHzRulerLabel(bpm),
      drawLine: index > 0 && index < bpms.length - 1
    }));
    const line = (x1, y1, x2, y2) => {
      const element = document.createElementNS(ns, 'line');
      Object.entries({ x1, y1, x2, y2, stroke: color }).forEach(([key, value]) => element.setAttribute(key, value));
      fragment.appendChild(element);
    };

    const hasRulers = this.isInstrumentRulersVisible && width > 0 && height > 0;
    const insetX = 0.5 / scale.x, insetY = 0.5 / scale.y;
    const pixelWidth = 1 / ((window.devicePixelRatio || 1) * scale.x);
    const pixelHeight = 1 / ((window.devicePixelRatio || 1) * scale.y);
    const border = (x, y, width, height) => {
      const element = document.createElementNS(ns, 'rect');
      Object.entries({ x, y, width, height, fill: color, 'shape-rendering': 'crispEdges' })
        .forEach(([key, value]) => element.setAttribute(key, value));
      fragment.appendChild(element);
    };
    if (this.isGuidesVisible) {
      // Match the shared ruler ticks and extend guides through the editing
      // handle margins to the Instrument edges, whether rulers are on or off.
      for (const [x1, y1, x2, y2] of this.svgTimeline.getTickExtensionLines({
        width, height, horizontal: timeTicks, vertical: bpmTicks
      })) {
        if (x1 === x2) {
          const x = left + x1 / scale.x;
          line(x, hasRulers ? top - insetY : 0, x, this.svgHeight);
        } else {
          const y = top + y1 / scale.y;
          line(hasRulers ? left - insetX : 0, y, hasRulers ? right + insetX : this.svgWidth, y);
        }
      }
    }

    if (hasRulers) {
      // Render the shared pixel-based ruler geometry within the editor SVG so
      // Save and Copy include the same visible ruler bands.
      const band = (x, y, w, h, axis) => {
        const svg = document.createElementNS(ns, 'svg');
        Object.entries({ x, y, width: w / scale.x, height: h / scale.y,
          viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none', 'data-curve-axis': axis,
          'aria-hidden': 'true' }).forEach(([key, value]) => svg.setAttribute(key, value));
        fragment.appendChild(svg);
        return svg;
      };
      const leftWidth = left * scale.x;
      const rightWidth = this.padding.right * scale.x;
      const topHeight = top * scale.y;
      // The bands own ticks and labels; a single parent-level frame owns
      // every divider, avoiding clipping and duplicate strokes at joins.
      const bandStyle = { color, sideBorders: true, drawAxis: false };
      const corner = band(0, 0, leftWidth, topHeight, 'corner');
      this.svgTimeline.drawRulerCorner(corner, { width: leftWidth, height: topHeight, ...bandStyle, title: 'BPM' });
      const horizontal = band(left, 0, width, topHeight, 'time');
      this.svgTimeline.drawHorizontalRuler(horizontal, { width, height: topHeight, ...bandStyle, ticks: timeTicks });
      const vertical = band(0, top, leftWidth, height, 'bpm');
      this.svgTimeline.drawVerticalRuler(vertical, { width: leftWidth, height, ...bandStyle, ticks: bpmTicks });
      const hz = band(right, top, rightWidth, height, 'hz');
      this.svgTimeline.drawVerticalRuler(hz, { width: rightWidth, height, ...bandStyle, axisPosition: 'left',
        ticks: bpmTicks.map(tick => ({ ...tick, label: tick.hz })) });
      line(0, top - insetY, this.svgWidth, top - insetY);
      line(left - insetX, 0, left - insetX, this.svgHeight);
      line(right + insetX, 0, right + insetX, this.svgHeight);
      if (!this.isInstrumentBright) border(0, this.svgHeight - pixelHeight, this.svgWidth, pixelHeight);
    }

    if (this.isInstrumentBright) {
      // Filled edge strips remain entirely inside the root SVG, including
      // on fractional layouts and high-DPI displays.
      border(0, 0, this.svgWidth, pixelHeight);
      border(0, this.svgHeight - pixelHeight, this.svgWidth, pixelHeight);
      border(0, pixelHeight, pixelWidth, this.svgHeight - 2 * pixelHeight);
      border(this.svgWidth - pixelWidth, pixelHeight, pixelWidth, this.svgHeight - 2 * pixelHeight);
    }

    if (this.isBeatsVisible) {
      const drawBeatLine = time => {
        const x = left + (time / duration) * innerWidth;
        const beatLine = document.createElementNS(ns, 'line');
        Object.entries({ class: 'curve-beat-line', x1: x, y1: this.getYFromBpm(this.sampleBpmAt(time)),
          x2: x, y2: bottom }).forEach(([key, value]) => beatLine.setAttribute(key, value));
        fragment.appendChild(beatLine);
      };
      drawBeatLine(0);
      // Keep visual guides bounded for long imported or manually entered curves.
      // Playback and audio export still use the actual beat times.
      const beatStride = Math.max(1, Math.ceil(duration * this.maxBpm / 60 / 4096));
      this.getBeatTimes(beatStride).forEach(drawBeatLine);
    }

    this.gridLayer.replaceChildren(fragment);
  }

  renderPoints() {
    const fragment = document.createDocumentFragment();
    const labelsFragment = document.createDocumentFragment();
    const duration = this.getDuration();
    const range = this.getBpmRange();
    const innerWidth = this.getInnerWidth();
    const innerHeight = this.getInnerHeight();
    const placedLabels = [];
    const scale = this.getSvgScaleFactors();
    const pointRadiusPx = this.pointRadius;

    this.points.forEach((point) => {
      const x = this.padding.left + (point.time / duration) * innerWidth;
      const y = this.padding.top + innerHeight - (((point.bpm - range.min) / (range.max - range.min || 1)) * innerHeight);

      const pointGroup = this.createNonStretchGroup(x, y, scale);
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('class', 'curve-point');
      if (this.isAllPointsSelected || point.id === this.selectedPointId) {
        circle.classList.add('selected');
      }
      circle.setAttribute('cx', '0');
      circle.setAttribute('cy', '0');
      circle.setAttribute('r', pointRadiusPx.toFixed(2));
      circle.setAttribute('data-point-id', String(point.id));
      circle.setAttribute('tabindex', '0');
      circle.setAttribute('role', 'button');
      circle.setAttribute('aria-label', `${point.time.toFixed(2)} seconds, ${Math.round(point.bpm)} bpm`);
      pointGroup.appendChild(circle);
      fragment.appendChild(pointGroup);

      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('class', 'curve-point-label');
      const labelText = String(Math.round(point.bpm));
      const estimatedWidth = Math.max(56, labelText.length * 8);
      const estimatedWidthSvg = estimatedWidth / scale.x;
      const canFitOnRight = (x + 14 + estimatedWidthSvg) <= (this.svgWidth - this.padding.right - 2);
      const labelX = canFitOnRight ? (x + 14) : (x - 14 - estimatedWidthSvg);
      const labelOffsets = [0, -24, 24, -48, 48, -72, 72];
      let labelY = y - 12;
      const paddingX = 10;
      const paddingY = 6;

      for (let offsetIndex = 0; offsetIndex < labelOffsets.length; offsetIndex++) {
        const candidateY = (y - 12) + labelOffsets[offsetIndex];
        const candidateRect = {
          left: labelX,
          right: labelX + estimatedWidth,
          top: candidateY - 12,
          bottom: candidateY + 4
        };

        const overlaps = placedLabels.some((placedRect) => {
          return !(
            (candidateRect.right + paddingX) < (placedRect.left - paddingX) ||
            (candidateRect.left - paddingX) > (placedRect.right + paddingX) ||
            (candidateRect.bottom + paddingY) < (placedRect.top - paddingY) ||
            (candidateRect.top - paddingY) > (placedRect.bottom + paddingY)
          );
        });

        if (!overlaps) {
          labelY = candidateY;
          placedLabels.push(candidateRect);
          break;
        }

        if (offsetIndex === labelOffsets.length - 1) {
          labelY = candidateY;
          placedLabels.push(candidateRect);
        }
      }
      label.setAttribute('x', '0');
      label.setAttribute('y', '0');
      label.setAttribute('dominant-baseline', 'middle');
      label.textContent = labelText;
      const labelGroup = this.createNonStretchGroup(labelX, labelY, scale);
      labelGroup.appendChild(label);
      labelsFragment.appendChild(labelGroup);
    });

    this.pointsLayer.replaceChildren(fragment);
    this.labelsLayer.replaceChildren(labelsFragment);
  }

  updateOutputs() {
    const currentBpm = this.sampleBpmAt(this.playPosition);
    if (document.activeElement !== this.bpmOutput) {
      this.bpmOutput.value = Math.round(currentBpm).toString();
    }
    this.beatsOutput.value = this.integrateBeats().toFixed(2);
    this.pointsOutput.value = String(this.points.length);
    this.positionInput.max = this.getDuration().toFixed(2);
    this.positionInput.value = this.playPosition.toFixed(2);
    if (document.activeElement !== this.hzInput) {
      this.hzInput.value = this.getCurrentCurveHz().toFixed(2).replace(/\.00$/, '');
    }
    const duration = this.getDuration();
    if (document.activeElement !== this.durationInput) {
      this.durationInput.value = duration.toFixed(2).replace(/\.00$/, '');
    }
    if (this.durationKnob) {
      this.durationKnob.style.setProperty('--knob-angle', `${-135 + 270 * Math.min(1, Math.log(duration) / Math.log(120))}deg`);
      this.durationKnob.setAttribute('aria-description', `${duration} seconds`);
    }
  }

  static curveNumber(value) {
    // The editable representation must round-trip every stored point losslessly.
    return String(value);
  }

  static parseNumber(text, label, min, max = Infinity) {
    const value = String(text).trim();
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value)) {
      throw new Error(label + ' must be a number.');
    }
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
      throw new Error(label + ' is outside its allowed range.');
    }
    return number;
  }

  static curveMode(value) {
    const mode = String(value).trim().toLowerCase();
    if (!['linear', 'exponential', 'logarithmic', 'sinusoid'].includes(mode)) {
      throw new Error('Unknown curve type: ' + value);
    }
    return mode;
  }

  static validateCurve(points, duration) {
    if (!Array.isArray(points) || points.length < 2 || points.length > 1024) {
      throw new Error('A curve needs 2–1024 points.');
    }
    if (!Number.isFinite(duration) || duration < 1 || duration > Number.MAX_SAFE_INTEGER / 1000) {
      throw new Error('Duration must be at least one second and within the supported time range.');
    }
    let previous = -Infinity;
    const validated = points.map((point, index) => {
      if (!point || typeof point.time !== 'number' || typeof point.bpm !== 'number'
        || !Number.isFinite(point.time) || !Number.isFinite(point.bpm)
        || point.time < 0 || point.time > duration || point.bpm < 0 || point.bpm > 280
        || point.time < previous) {
        throw new Error('Invalid time or BPM at point ' + (index + 1) + '.');
      }
      previous = point.time;
      return {time: point.time, bpm: point.bpm, curve: BPMCurve.curveMode(point.curve)};
    });
    if (validated[0].time !== 0 || validated.at(-1).time !== duration) {
      throw new Error('The first point must start at 0s and the final point must match Duration.');
    }
    return validated;
  }

  static parseCurveText(text) {
    const rows = String(text).trim().split(/\r?\n/).filter(line => line.trim());
    const points = rows.map((line, index) => {
      // Keep the familiar Beat: 1, 0s: 120 bpm [linear] format.
      const match = line.match(/^\s*(?:Beat|Point)\s*:\s*\d+\s*,\s*(\S+?)\s*s\s*:\s*(\S+?)\s*bpm\s*\[([^\]]+)\]\s*$/i);
      if (!match) throw new Error('Invalid point on line ' + (index + 1) + '.');
      return {
        time: BPMCurve.parseNumber(match[1], 'Time', 0),
        bpm: BPMCurve.parseNumber(match[2], 'BPM', 0, 280),
        curve: BPMCurve.curveMode(match[3])
      };
    });
    const duration = points.at(-1)?.time;
    return {duration, points: BPMCurve.validateCurve(points, duration)};
  }

  static parseValuesText(text) {
    const fields = {};
    for (const line of String(text).trim().split(/\r?\n/)) {
      if (!line.trim()) continue;
      // Accept the redundant duration heading used by earlier versions.
      if (/^\s*Curve:\s*duration:/i.test(line)) continue;
      const match = line.match(/^\s*(Bpm|Beats|Points|Position|Hz|Duration|Curve)\s*:\s*(.*?)\s*$/i);
      if (!match) throw new Error('Unknown Values line: ' + line);
      const key = match[1].toLowerCase();
      // These two fields are outputs, never instructions to modify the curve.
      if (key === 'beats' || key === 'points') continue;
      if (Object.hasOwn(fields, key)) throw new Error('Duplicate ' + match[1] + ' field.');
      if (key === 'curve') fields[key] = BPMCurve.curveMode(match[2]);
      else {
        const value = ['duration','position'].includes(key) ? match[2].replace(/\s*s$/i, '') : match[2];
        const limits = { bpm: [0,280], hz: [20,20000], duration: [1,Infinity], position: [0,Infinity] };
        fields[key] = BPMCurve.parseNumber(value, match[1], ...limits[key]);
      }
    }
    if (!Object.keys(fields).length) throw new Error('No editable Values fields found.');
    return fields;
  }

  static parseCurveFile(text) {
    const data = JSON.parse(text);
    if (!data || data.format !== 'pekosoft.bpm_curve' || data.version !== 1
      || typeof data.referenceHz !== 'number' || !Number.isFinite(data.referenceHz)
      || data.referenceHz < 20 || data.referenceHz > 20000 || typeof data.linkEnds !== 'boolean') {
      throw new Error('This is not a supported BPM Curve file.');
    }
    const points = BPMCurve.validateCurve(data.points, data.duration);
    if (data.linkEnds && points[0].bpm !== points.at(-1).bpm) {
      throw new Error('Linked endpoint tempos must match.');
    }
    return {duration: data.duration, referenceHz: data.referenceHz, linkEnds: data.linkEnds, points};
  }

  editableCurveData() {
    return {
      format: 'pekosoft.bpm_curve', version: 1, duration: this.getDuration(),
      referenceHz: this.getHz(), linkEnds: this.areEndsLinked,
      points: this.getSortedPoints().map(({time,bpm,curve}) => ({time,bpm,curve:curve || this.defaultCurve}))
    };
  }

  curveText() {
    return this.getSortedPoints().map((point, index) =>
      'Beat: ' + (index + 1) + ', ' + BPMCurve.curveNumber(point.time) + 's: ' +
      BPMCurve.curveNumber(point.bpm) + ' bpm [' + (point.curve || this.defaultCurve) + ']').join('\n');
  }

  static editableValueNumber(value) {
    // Keep the standard three decimal places whenever doing so loses no data.
    const rounded = value.toFixed(3);
    return Number(rounded) === value ? rounded : String(value);
  }

  valuesText() {
    const exact = BPMCurve.editableValueNumber;
    return [
      'Bpm: ' + exact(this.sampleBpmAt(this.playPosition)),
      'Beats: ' + this.integrateBeats().toFixed(3),
      'Points: ' + this.points.length,
      'Position: ' + exact(this.playPosition) + 's',
      'Hz: ' + exact(this.getCurrentCurveHz()),
      'Duration: ' + exact(this.getDuration()) + 's',
      'Curve: ' + this.curveSelect.value
    ].join('\n');
  }

  valuesOpenBaseline(fields) {
    const oldDuration = this.getDuration();
    const oldPosition = this.playPosition;

    // Older Values files stored rounded fields. If the complete old summary
    // still matches the current curve, reopening it must not quantize data.
    const legacy = {
      duration: Number(oldDuration.toFixed(2)),
      position: Number(oldPosition.toFixed(2)),
      bpm: Math.round(this.sampleBpmAt(oldPosition)),
      hz: Number(this.getCurrentCurveHz().toFixed(2)),
      curve: this.curveSelect.value
    };
    if (Object.keys(legacy).every(key => Object.hasOwn(fields, key) && fields[key] === legacy[key])) {
      return fields;
    }

    const duration = fields.duration ?? oldDuration;
    const position = fields.position ?? (duration === oldDuration ? oldPosition : oldPosition * duration / oldDuration);
    // A duration change scales all existing point times. Compare the imported
    // BPM with the equivalent pre-scale time, not the current moving playhead.
    const sourcePosition = duration === oldDuration ? position : position * oldDuration / duration;
    const bpm = this.sampleBpmAt(sourcePosition);
    const targetBpm = fields.bpm ?? bpm;
    // Compare against the frequency after the prospective BPM change, so an
    // unchanged reference frequency is never reconstructed by division.
    const hz = this.clamp(this.getHz() * (targetBpm / 120), 20, 20000);
    let curve = this.curveSelect.value;
    if (position !== oldPosition && !this.isAllPointsSelected) {
      const points = this.getSortedPoints();
      const target = points.findLast(point => point.time <= sourcePosition) || points[0];
      curve = target?.curve || this.defaultCurve;
    }
    return {duration: oldDuration, position: oldPosition, bpm, hz, curve};
  }

  renderSummary() {
    const duration = this.getDuration();
    if (!this.panelDirty && document.activeElement !== this.infoText) {
      const next = this.panelView === 'curve' ? this.curveText() : this.valuesText();
      if (this.infoText.value !== next) this.infoText.value = next;
      this.panelBaseline = next;
      this.panelCurveSignature = JSON.stringify(this.editableCurveData());
    }
    if (this.statusText) this.statusText.textContent = 'Duration: ' + duration.toFixed(2) + 's';
  }

  setPanelStatus(message, invalid = false) {
    const status = document.getElementById('curve-panel-status');
    if (status) {
      status.textContent = message;
      status.hidden = !message;
    }
    this.infoText?.setAttribute('aria-invalid', String(invalid));
    if (message) window.PekoStatus?.show(message);
  }

  syncPanelEditButtons() {
    for (const id of ['panel-apply-button','panel-revert-button']) {
      const button = document.getElementById(id);
      if (!button) continue;
      button.disabled = !this.panelDirty;
      button.classList.toggle('grey', button.disabled);
      button.setAttribute('aria-disabled', String(button.disabled));
    }
  }

  confirmReplacingDraft() {
    return !this.panelDirty || window.confirm('Discard unapplied Panel text changes?');
  }

  refreshPanelText() {
    this.panelDirty = false;
    const next = this.panelView === 'curve' ? this.curveText() : this.valuesText();
    this.infoText.value = next;
    this.panelBaseline = next;
    this.panelCurveSignature = JSON.stringify(this.editableCurveData());
    this.syncPanelEditButtons();
    this.setPanelStatus('');
  }

  replaceCurveData(data) {
    // Validate completely before touching playback or the current project.
    const points = BPMCurve.validateCurve(data.points, data.duration);
    this.recordUndoState();
    this.stopPlayback();
    this.durationSeconds = data.duration;
    this.pointIdSeed = 1;
    this.points = points.map(point => this.createPoint(point.time, point.bpm, point.curve));
    this.playPosition = this.clamp(this.playPosition, 0, data.duration);
    this.selectedPointId = null;
    this.isAllPointsSelected = false;
    if (Number.isFinite(data.referenceHz)) this.referenceHz = data.referenceHz;
    this.areEndsLinked = typeof data.linkEnds === 'boolean' ? data.linkEnds
      : this.areEndsLinked && points[0].bpm === points.at(-1).bpm;
    this.syncCurveSelectToSelection();
    this.render();
  }

  applyValues(fields, baseline = {}) {
    const updates = Object.fromEntries(Object.entries(fields).filter(([key, value]) => value !== baseline[key]));
    if (!Object.keys(updates).length) return;
    const oldDuration = this.getDuration();
    const duration = updates.duration ?? oldDuration;
    const newPosition = updates.position ?? (duration === oldDuration ? this.playPosition : this.playPosition * duration / oldDuration);
    if (duration > Number.MAX_SAFE_INTEGER / 1000 || !Number.isFinite(newPosition) || newPosition > duration) {
      throw new Error('Position must fit within Duration.');
    }
    this.recordUndoState();
    this.stopPlayback();
    this.durationSeconds = duration;
    if (duration !== oldDuration) {
      const scale = duration / oldDuration;
      this.points.forEach(point => { point.time = this.clamp(point.time * scale, 0, duration); });
      this.points.at(-1).time = duration;
    }
    this.playPosition = newPosition;
    if (Object.hasOwn(updates, 'position') && !this.isAllPointsSelected) this.selectedPointId = null;
    if (Object.hasOwn(updates, 'bpm')) {
      const bpm = updates.bpm;
      if (this.isAllPointsSelected) this.points.forEach(point => { point.bpm = bpm; });
      else {
        let point = this.getSelectedPoint() || this.points.find(point => Math.abs(point.time - this.playPosition) <= 0.02);
        if (!point) {
          point = this.createPoint(this.playPosition, bpm, this.curveSelect.value);
          this.points.push(point);
          this.points.sort((a, b) => a.time - b.time);
        }
        this.setPointBpm(point, bpm);
        this.selectedPointId = point.id;
        this.playPosition = point.time;
      }
    }
    if (Object.hasOwn(updates, 'curve')) {
      if (this.isAllPointsSelected) this.points.forEach(point => { point.curve = updates.curve; });
      else {
        const point = this.getCurveTargetPoint();
        if (point) point.curve = updates.curve;
      }
    }
    if (Object.hasOwn(updates, 'hz')) {
      const bpm = this.sampleBpmAt(this.playPosition);
      this.referenceHz = this.clamp(bpm > 0 ? updates.hz * 120 / bpm : updates.hz, 20, 20000);
    }
    this.syncCurveSelectToSelection();
    this.render();
  }

  applyPanelText() {
    if (!this.panelDirty) return true;
    try {
      const text = this.infoText.value;
      const data = this.panelView === 'curve' ? BPMCurve.parseCurveText(text) : BPMCurve.parseValuesText(text);
      if (this.panelCurveSignature !== JSON.stringify(this.editableCurveData())
          && !window.confirm('The curve changed while editing. Apply your Panel text anyway?')) return false;
      if (this.panelView === 'curve') this.replaceCurveData(data);
      else this.applyValues(data, BPMCurve.parseValuesText(this.panelBaseline));
      this.refreshPanelText();
      this.setPanelStatus('Panel applied.');
      return true;
    } catch (error) {
      this.setPanelStatus(error.message || 'Invalid Panel text.', true);
      return false;
    }
  }

  downloadEditableData(text, kind, extension, mime) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = 'pekosoft_bpm_curve_' + kind + '_' + timestamp + '.' + extension;
    const blob = new Blob([text], {type: mime});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = window.ensurePekosoftFilename?.(filename) || filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async openEditableFile(input, instrument = false) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.confirmReplacingDraft()) return;
    try {
      if (file.size > 1024 * 1024) throw new Error('Curve files must be smaller than 1 MB.');
      const text = (await file.text()).replace(/^\uFEFF/, '').trim();
      let view = this.panelView;
      if (text.startsWith('{')) {
        this.replaceCurveData(BPMCurve.parseCurveFile(text));
      } else if (/^(?:Beat|Point)\s*:\s*\d+\s*,/i.test(text)) {
        this.replaceCurveData(BPMCurve.parseCurveText(text));
        if (!instrument) view = 'curve';
      } else if (!instrument) {
        const fields = BPMCurve.parseValuesText(text);
        this.applyValues(fields, this.valuesOpenBaseline(fields));
        view = 'values';
      } else {
        throw new Error('Open an editable JSON or Curve point list.');
      }
      this.panelView = view;
      localStorage.setItem('bpm_curve.panel_view', view);
      this.syncButtonStates();
      this.refreshPanelText();
      this.setPanelStatus('Curve data opened.');
    } catch (error) {
      this.setPanelStatus(error.message || 'Could not open the curve file.', true);
    }
  }

  bindPanelEditing() {
    const get = id => document.getElementById(id);
    this.infoText.addEventListener('input', () => {
      this.panelDirty = this.infoText.value !== this.panelBaseline;
      this.setPanelStatus(this.panelDirty ? 'Unapplied changes. Press Apply or Ctrl+Enter.' : '');
      this.syncPanelEditButtons();
    });
    this.infoText.addEventListener('keydown', event => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        this.applyPanelText();
      }
      if (event.key === 'Escape' && this.panelDirty) {
        event.preventDefault();
        this.refreshPanelText();
      }
    });
    this.infoText.addEventListener('blur', () => {
      if (!this.panelDirty) this.renderSummary();
    });
    get('panel-apply-button')?.addEventListener('click', () => this.applyPanelText());
    get('panel-revert-button')?.addEventListener('click', () => this.refreshPanelText());
    const panelSave = get('panel-download-button');
    if (panelSave) {
      panelSave.dataset.helpRelease = 'bpm_curve';
      panelSave.dataset.helpEntry = 'Save panel';
      panelSave.addEventListener('click', () => this.downloadEditableData(this.infoText.value, this.panelView, 'txt', 'text/plain;charset=utf-8'));
    }
    get('save-curve-button')?.addEventListener('click', () =>
      this.downloadEditableData(JSON.stringify(this.editableCurveData(), null, 2), 'plot', 'json', 'application/json'));
    for (const [buttonId,inputId,instrument] of [
      ['open-curve-button','curve-file-input',true], ['panel-open-button','panel-file-input',false]
    ]) {
      const input = get(inputId);
      get(buttonId)?.addEventListener('click', () => input?.click());
      input?.addEventListener('change', () => this.openEditableFile(input, instrument));
    }
  }

  renderPlayhead() {
    const duration = this.getDuration();
    const innerWidth = this.getInnerWidth();
    const x = this.padding.left + (this.playPosition / duration) * innerWidth;
    this.playhead.setAttribute('x1', x.toFixed(2));
    this.playhead.setAttribute('x2', x.toFixed(2));
    this.playhead.setAttribute('y1', (this.isInstrumentRulersVisible ? this.padding.top : 0).toFixed(2));
    this.playhead.setAttribute('y2', this.svgHeight.toFixed(2));
    this.playhead.classList.add('visible');
  }

  render() {
    this.points.sort((left, right) => left.time - right.time);
    this.syncLinkedEnds();
    this.syncPointTempoControl();
    this.updateOutputs();
    this.renderSummary();
    this.renderInstrument();
    this.renderTimeline();
    this.syncButtonStates();
    this.saveState();
  }

  renderInstrument() {
    this.gridLayer.style.setProperty('--curve-guide-width', String(1 / (window.devicePixelRatio || 1)) + 'px');
    const { x, y } = this.getSvgScaleFactors();
    const edgeX = (this.pointRadius + 1) / x;
    const edgeY = (this.pointRadius + 1) / y;
    // Fixed CSS-pixel ruler bands, with room for the editable handles.
    if (this.isInstrumentRulersVisible) {
      const totalWidth = this.svgWidth * x;
      const bandScale = Math.min(1, Math.max(0.5, (totalWidth - 60) / 116));
      this.padding = { left: 48 * bandScale / x, right: 68 * bandScale / x, top: 24 / y, bottom: edgeY };
    } else {
      this.padding = { left: edgeX, right: edgeX, top: edgeY, bottom: edgeY };
    }
    this.renderGrid();
    this.curveLine.setAttribute('d', this.buildCurvePath());
    this.renderPoints();
    this.renderPlayhead();
  }

  renderTimeline() {
    if (!this.timelineSvg || !this.svgUtils) return;

    const height = this.timelineScroll?.clientHeight || this.timelineMinHeight;
    const width = this.timelineWidth;
    const range = this.getBpmRange();
    const duration = this.getDuration();
    const rulersVisible = this.timelineRulers?.getVisible();
    const bright = this.isTimelineBright;
    const colors = getComputedStyle(document.documentElement);
    const guideColor = colors.getPropertyValue(bright ? '--white' : '--grey1').trim();
    const timeCount = Math.max(2, Math.min(64, Math.round(duration)));
    const timeTicks = Array.from({ length: timeCount + 1 }, (_, index) => ({
      position: index === 0 ? 0.01 : width * index / timeCount,
      label: (duration * index / timeCount).toFixed(1) + 's',
      labelPosition: index === timeCount ? 'before' : 'after',
      drawLine: index > 0 && index < timeCount
    }));
    const bpmTicks = Array.from({ length: 7 }, (_, index) => ({
      position: height * index / 6,
      label: String(Math.round(range.max - (range.max - range.min) * index / 6)),
      drawLine: index > 0 && index < 6
    }));

    this.svgTimeline.setViewBox({ svg: this.timelineSvg, width, height });
    this.timelineSvg.replaceChildren();
    this.timelineRulers?.render({
      width, height, color: guideColor, bright, cornerTitle: 'BPM',
      drawVertical: (svg, dimensions) => this.svgTimeline.drawVerticalRuler(svg, {
        ...dimensions, color: guideColor, ticks: bpmTicks
      }),
      drawHorizontal: (svg, dimensions) => this.svgTimeline.drawHorizontalRuler(svg, {
        ...dimensions, color: guideColor, ticks: timeTicks
      })
    });

    const guidesLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    guidesLayer.setAttribute('class', 'curve-timeline-guides');
    this.timelineSvg.appendChild(guidesLayer);
    if (this.isTimelineGuidesVisible) {
      this.svgTimeline.drawTickExtensions(guidesLayer, {
        width, height, color: guideColor, horizontal: timeTicks, vertical: bpmTicks
      });
    }
    if (bright) {
      const left = 0.5, top = 0.5, right = width - 0.5, bottom = height - 0.5;
      const edges = [[right, top, right, bottom], [left, bottom, right, bottom]];
      if (!rulersVisible) edges.push([left, top, right, top], [left, top, left, bottom]);
      edges.forEach(([x1, y1, x2, y2]) => {
        guidesLayer.appendChild(this.svgUtils.createLine({
          x1, y1, x2, y2, color: guideColor, snap: false, width: 1 / (window.devicePixelRatio || 1)
        }));
      });
    }

    const barsLayer = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    barsLayer.setAttribute('class', 'curve-timeline-bars');
    this.timelineSvg.appendChild(barsLayer);
    const barCount = Math.floor(width / 6);
    const barColor = colors.getPropertyValue('--color1').trim();
    for (let index = 0; index <= barCount; index++) {
      const time = duration * index / barCount;
      const bpm = this.sampleBpmAt(time);
      const x = 1 + index * (width - 3) / barCount;
      const y = 1 + (height - 2) * (1 - (bpm - range.min) / (range.max - range.min || 1));
      barsLayer.appendChild(this.svgUtils.createLine({ x1: x, y1: y, x2: x, y2: height - 1, color: barColor }));
    }
  }

  ensureAudioContext() {
    if (this.audioContext) return this.audioContext;
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      window.addEventListener('pekosoft:global-sound-change', () => this.updateMasterSoundOutput());
      this.ensureMetersAnalyser();
      this.updateMetersSourceBridge();
    } catch {
      this.audioContext = null;
    }
    return this.audioContext;
  }

  ensureMetersAnalyser() {
    if (!this.audioContext) return null;
    if (!this.metersAnalyser) {
      this.metersAnalyser = this.audioContext.createAnalyser();
      this.preMetersAnalyser = this.audioContext.createAnalyser();
      this.preMetersAnalyser.fftSize = 2048;
      this.metersAnalyser.fftSize = 2048;
      if (!this.masterMuteGainNode) {
        this.masterMuteGainNode = this.audioContext.createGain();
        this.masterMuteGainNode.gain.value = this.isSoundEnabled && localStorage.getItem('global.sound') !== 'false' ? 1 : 0;
        this.masterMuteGainNode.connect(window.getOutputDestination?.(this.audioContext) ?? this.audioContext.destination);
      }
      this.metersAnalyser.connect(this.masterMuteGainNode);
      this.toneMeterInput = this.audioContext.createGain();
      this.toneMeterVolume = this.audioContext.createGain();
      this.lastToneMeterVolume = this.getToneGain();
      this.toneMeterVolume.gain.value = this.lastToneMeterVolume;
      this.toneMeterInput.connect(this.preMetersAnalyser);
      this.toneMeterInput.connect(this.toneMeterVolume);
      this.toneMeterVolume.connect(this.metersAnalyser);
    }
    return this.metersAnalyser;
  }

  updateMasterSoundOutput() {
    if (!this.masterMuteGainNode || !this.audioContext) return;
    const now = this.audioContext.currentTime;
    const globalSoundOn = localStorage.getItem('global.sound') !== 'false';
    this.masterMuteGainNode.gain.cancelScheduledValues(now);
    this.masterMuteGainNode.gain.setValueAtTime(this.isSoundEnabled && globalSoundOn ? 1 : 0, now);
  }

  touchMetersActivity(whenSec) {
    const fallbackNow = this.audioContext ? this.audioContext.currentTime : 0;
    const value = Number.isFinite(whenSec) ? whenSec : fallbackNow;
    this.metersLastActiveSec = Math.max(this.metersLastActiveSec, value);
  }

  updateMetersSourceBridge() {
    const analyser = this.ensureMetersAnalyser();
    if (!this.audioContext || !analyser) {
      window.__pekosoftMetersSource = null;
      return;
    }

    window.__pekosoftMetersSource = {
      analyser,
      pre: { analyser: this.preMetersAnalyser, channelCount: 1 },
      channelCount: 1,
      sampleRate: this.audioContext.sampleRate,
      isActive: () => this.isPlaying || ((this.audioContext.currentTime - this.metersLastActiveSec) < 0.20),
      isStopped: () => !this.isPlaying
    };
  }

  async renderCurveWav() {
    const duration = this.getDuration();
    const sampleRate = 44100;
    const frames = Math.round(duration * sampleRate);
    const audioContext = new OfflineAudioContext(1, frames, sampleRate);
    const end = frames / sampleRate;
    const baseHz = this.getHz();

    if (this.isBeatSoundEnabled && this.getBeatGain() > 0) {
      const output = audioContext.createGain();
      output.gain.value = this.getBeatGain();
      output.connect(audioContext.destination);
      const tone = this.beatSelect?.value || window.getDefaultBeatSound?.() || 'click';
      const pitchRatio = baseHz / (window.getTransientBaseFrequencyHz?.() || 880);
      for (const when of this.getBeatTimes()) {
        if (when >= end) break;
        window.playTransientSound({ audioContext, destinationNode: output, when,
          tone, gain: 0.4, pitchRatio, durationSec: 0.06 });
      }
    }

    if (this.isToneEnabled && this.getToneGain() > 0) {
      const level = 0.08 * this.getToneGain();
      const voice = window.updateContinuousToneVoice({
        audioContext,
        tone: this.normalizeToneChoice(this.toneSelect.value),
        baseHz, bpmRatio: this.sampleBpmAt(0) / 120,
        gain: level,
        destinationNode: audioContext.destination
      });
      for (let time = 0.01; time < end; time += 0.01) {
        voice.oscillator.frequency.linearRampToValueAtTime(
          Math.max(20, baseHz * this.sampleBpmAt(time) / 120), time);
      }
      // Anchor the offline gain at zero; an unanchored ramp can start at GainNode's default of 1.
      const volume = voice.gainNode.gain;
      volume.cancelScheduledValues(0);
      volume.setValueAtTime(0, 0);
      volume.linearRampToValueAtTime(level, 0.01);
      volume.setValueAtTime(level, end - 0.01);
      volume.linearRampToValueAtTime(0, end);
    }

    const buffer = await audioContext.startRendering();
    const data = buffer.getChannelData(0);
    const bytes = data.length * 2;
    const wav = new DataView(new ArrayBuffer(44 + bytes));
    for (const [offset, name] of [[0, 'RIFF'], [8, 'WAVE'], [12, 'fmt '], [36, 'data']]) {
      for (let i = 0; i < name.length; i++) wav.setUint8(offset + i, name.charCodeAt(i));
    }
    for (const [offset, value] of [[4, 36 + bytes], [16, 16], [24, sampleRate], [28, sampleRate * 2], [40, bytes]]) {
      wav.setUint32(offset, value, true);
    }
    for (const [offset, value] of [[20, 1], [22, 1], [32, 2], [34, 16]]) {
      wav.setUint16(offset, value, true);
    }
    for (let i = 0; i < data.length; i++) {
      const value = Math.max(-1, Math.min(1, data[i]));
      wav.setInt16(44 + i * 2, Math.round(value * (value < 0 ? 32768 : 32767)), true);
    }
    return new File([wav.buffer], 'BPM Curve.wav', { type: 'audio/wav' });
  }

  playPointSound() {
    if (!this.isBeatSoundEnabled || typeof window.playTransientSound !== 'function') return;
    const audioContext = this.ensureAudioContext();
    if (!audioContext) return;
    if ((audioContext.currentTime - this.lastBeatSoundAt) < 0.02) return;

    const baseFrequency = typeof window.getTransientBaseFrequencyHz === 'function'
      ? window.getTransientBaseFrequencyHz()
      : 880;
    const frequencyRatio = this.getHz() / baseFrequency;
    const beatTone = this.beatSelect?.value || window.getDefaultBeatSound?.() || 'click';

    window.playTransientSound({
      audioContext,
      destinationNode: this.ensureMetersAnalyser(),
      tone: beatTone,
      preDestinationNode: this.preMetersAnalyser,
      gain: 0.4,
      volume: this.getBeatGain(),
      pitchRatio: frequencyRatio,
      durationSec: 0.06
    });
    this.lastBeatSoundAt = audioContext.currentTime;
    this.touchMetersActivity(audioContext.currentTime);
    this.updateMetersSourceBridge();
  }

  stopContinuousTone() {
    if (typeof window.stopContinuousToneVoice === 'function') {
      window.stopContinuousToneVoice(this.toneVoiceState);
      return;
    }

    this.toneVoiceState = {};
  }

  updateContinuousTone() {
    const audioContext = this.ensureAudioContext();
    if (!audioContext) return;

    if (!this.isToneEnabled || !this.isPlaying) {
      this.stopContinuousTone();
      return;
    }

    const selectedTone = this.normalizeToneChoice(this.toneSelect.value);
    const bpm = this.sampleBpmAt(this.playPosition);
    const bpmRatio = Math.max(0, bpm) / 120;
    const toneLevel = 0.08;

    if (typeof window.updateContinuousToneVoice === 'function') {
      this.ensureMetersAnalyser();
      const volume = this.getToneGain();
      if (volume !== this.lastToneMeterVolume) {
        this.lastToneMeterVolume = volume;
        const now = audioContext.currentTime;
        this.toneMeterVolume.gain.cancelScheduledValues(now);
        this.toneMeterVolume.gain.setTargetAtTime(volume, now, 0.01);
      }
      this.toneVoiceState = window.updateContinuousToneVoice({
        audioContext,
        tone: selectedTone,
        baseHz: this.getHz(),
        bpmRatio,
        gain: toneLevel,
        enabled: true,
        destinationNode: this.toneMeterInput,
        voiceState: this.toneVoiceState
      }) || this.toneVoiceState;
    }
    this.touchMetersActivity(audioContext.currentTime);
    this.updateMetersSourceBridge();
  }

  togglePlayback() {
    if (this.isPlaying) {
      this.stopPlayback();
      return;
    }

    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(() => {
        // Resume is best-effort; the next gesture can retry.
      });
    }

    this.isPlaying = true;
    this.playStartedAt = performance.now() - (this.playPosition * 1000);
    this.lastPlaybackPosition = this.playPosition;
    this.syncButtonStates();
    if (this.playPosition === 0) this.playPointSound();
    this.updateContinuousTone();
    this.updateMetersSourceBridge();
    this.animationFrame = requestAnimationFrame((timestamp) => this.tickPlayback(timestamp));
  }

  stopPlayback() {
    this.isPlaying = false;
    this.stopContinuousTone();
    this.syncButtonStates();
    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
    this.updateMetersSourceBridge();
  }

  tickPlayback(timestamp) {
    if (!this.isPlaying) return;

    const duration = this.getDuration();
    const elapsed = (timestamp - this.playStartedAt) / 1000;
    let nextPosition = elapsed;
    let wrapped = false;

    if (nextPosition >= duration) {
      if (this.isLoopEnabled) {
        nextPosition = nextPosition % duration;
        this.playStartedAt = timestamp - (nextPosition * 1000);
        wrapped = true;
      } else {
        this.playPosition = duration;
        this.render();
        this.stopPlayback();
        return;
      }
    }

    const previousPosition = this.lastPlaybackPosition;
    this.playPosition = nextPosition;
    this.updateContinuousTone();
    this.triggerSoundsBetween(previousPosition, nextPosition, wrapped);
    this.lastPlaybackPosition = nextPosition;
    this.render();
    this.animationFrame = requestAnimationFrame((nextTimestamp) => this.tickPlayback(nextTimestamp));
  }

  triggerSoundsBetween(previousPosition, nextPosition, wrapped) {
    const triggerBeatRange = (startTime, endTime) => {
      const startBeats = this.integrateBeatsTo(startTime);
      const endBeats = this.integrateBeatsTo(endTime);
      const startIndex = Math.floor(startBeats);
      const endIndex = Math.floor(endBeats);
      for (let beatIndex = startIndex + 1; beatIndex <= endIndex; beatIndex++) {
        this.playPointSound();
      }
    };

    if (!wrapped && nextPosition >= previousPosition) {
      triggerBeatRange(previousPosition, nextPosition);
      return;
    }

    // At a loop boundary, the new downbeat replaces any overdue beat from the old pass.
    if (wrapped) {
      this.playPointSound();
      triggerBeatRange(0, nextPosition);
    }
  }

  copySummary() {
    navigator.clipboard?.writeText(this.infoText.value || '');
  }
}

// END OF FILE
