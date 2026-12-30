(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const LIVE_SECONDS = 8;
  const MAX_SECONDS = 120;
  const MAX_NOTES = 2400;
  const NOTE_WIDTH_SECONDS = .22;

  window.createGuitarTimeline = ({ noteName, useAudio, getAudioTime, playNote }) => {
    const container = document.getElementById('timeline-container');
    const roll = document.getElementById('guitar-timeline-roll');
    const plot = document.getElementById('guitar-timeline-plot');
    const record = document.getElementById('guitar-record');
    const play = document.getElementById('guitar-timeline-play');
    const stopButton = document.getElementById('guitar-timeline-stop');
    const utils = window.PekoSvgTimeline;
    const rulers = utils.createRulerLayout({
      container, scrollElement: roll,
      cornerRuler: document.getElementById('guitar-timeline-corner'),
      verticalRuler: document.getElementById('guitar-timeline-pitch'),
      horizontalRuler: document.getElementById('guitar-timeline-time'),
      button: document.getElementById('rulers-button'), storageKey: 'guitar.timeline_rulers',
      onVisibilityChange: () => draw()
    });

    let recent = [], take = [], recording = false, startTime = null, playback = null;
    let tick = 0, frame = 0, lastPaint = 0;
    let lastPlot = '', playhead = null, showRecording = false;
    const playbackSources = new Set();
    const isHelp = event => event.ctrlKey || event.metaKey;
    const now = () => performance.now() / 1000;

    function element(type, attributes) {
      const node = document.createElementNS(SVG_NS, type);
      Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
      return node;
    }

    function updateButtons() {
      record.disabled = playback !== null;
      record.classList.toggle('button-on', recording);
      record.setAttribute('aria-pressed', String(recording));
      play.disabled = recording || playback !== null || !take.length;
      stopButton.disabled = !recording && playback === null;
    }

    function stop() {
      if (recording && startTime !== null) showRecording = true;
      recording = false;
      startTime = null;
      if (playback !== null) {
        clearInterval(tick);
        for (const source of playbackSources) source.stop();
        playbackSources.clear();
        playback = null;
      }
      updateButtons();
      draw();
    }

    function resetRulers() {
      localStorage.removeItem('guitar.timeline_rulers');
      rulers?.setVisible(window.PekoRulers.getGlobal(), false);
    }

    function startPlayback(event) {
      if (isHelp(event) || recording || playback !== null || !take.length || !useAudio()) return;
      playback = getAudioTime() + .04;
      let index = 0;
      const end = take.at(-1).time + 1.6;
      function schedule() {
        const elapsed = getAudioTime() - playback;
        while (index < take.length && take[index].time <= elapsed + .1) {
          const hit = take[index++];
          const when = Math.max(getAudioTime(), playback + hit.time);
          const source = playNote(hit.midi, when);
          for (const point of hit.slide ?? []) {
            source.playbackRate.setTargetAtTime(2 ** ((point.midi - hit.midi) / 12), when + point.offset, .012);
          }
          playbackSources.add(source);
          source.addEventListener('ended', () => playbackSources.delete(source), { once: true });
        }
        if (elapsed >= end) stop();
      }
      tick = window.setInterval(schedule, 25);
      schedule();
      updateButtons();
      draw();
      animate();
    }

    function note(midi, when) {
      if (!recording) showRecording = false;
      const time = now() + Math.max(0, when - getAudioTime());
      recent = recent.filter(hit => hit.time >= time - LIVE_SECONDS).slice(-599);
      const slide = [];
      recent.push({ midi, time, slide });
      if (recording) {
        if (startTime === null) {
          startTime = time;
          take = [];
        }
        if (time - startTime < MAX_SECONDS && take.length < MAX_NOTES) {
          take.push({ midi, time: Math.max(0, time - startTime), slide });
          take.sort((a, b) => a.time - b.time);
        } else stop();
      }
      animate();
      return (pitch, offset) => {
        if (slide.length < 512) slide.push({ midi: pitch, offset });
        animate();
      };
    }

    function draw() {
      const width = roll.clientWidth, height = roll.clientHeight;
      if (!width || !height) return;
      const time = now();
      const showTake = (recording && startTime !== null) || playback !== null ||
        (!recording && showRecording);
      const start = showTake ? 0 : time - LIVE_SECONDS + .5;
      const position = playback === null ? null : Math.max(0, getAudioTime() - playback);
      const span = showTake ? Math.max(4, (take.at(-1)?.time ?? 0) + 1.6, position ?? 0) : LIVE_SECONDS;
      const timeX = value => (value - start) / span * width;
      const guides = window.PekoGuides.getGlobal();
      const bright = window.PekoBrightGuides.getTimelineBright();
      const key = `${width}:${height}:${span}:${rulers.getVisible()}:${guides}:${bright}`;
      if (position !== null && lastPlot === key && playhead) {
        const x = timeX(position);
        playhead.setAttribute('x1', x);
        playhead.setAttribute('x2', x);
        return;
      }
      lastPlot = position !== null ? key : '';
      const hits = (showTake ? take : recent).flatMap(hit => [
        hit, ...hit.slide.map(point => ({ midi: point.midi, time: hit.time + point.offset }))
      ]).filter(hit => hit.time + NOTE_WIDTH_SECONDS >= start && hit.time <= start + span);
      const min = hits.length ? Math.min(52, ...hits.map(hit => hit.midi)) : 52;
      const max = hits.length ? Math.max(64, ...hits.map(hit => hit.midi)) : 64;
      const row = height / (max - min + 1);
      const pitchY = midi => (max - midi + .5) * row;
      const color = bright ? 'var(--white)' : 'var(--grey1)';
      const timeTicks = [], pitchTicks = [], labels = [];
      const step = [1, 2, 5, 10, 15, 30, 60].find(n => n / span * width >= 48) ?? 60;
      for (let i = 0; i < span; i += step) {
        timeTicks.push({ position: showTake ? width * i / span : timeX(time - i), label: (showTake || i === 0 ? i : -i) + ' s' });
      }
      const pitchStep = Math.max(1, Math.ceil(16 / row));
      for (let midi = max; midi >= min; midi -= pitchStep) {
        pitchTicks.push({ position: pitchY(midi) + row / 2 });
        labels.push({ position: pitchY(midi), label: noteName(midi) });
      }
      rulers.render({
        width, height, color, bright,
        drawVertical: (svg, options) => utils.drawVerticalRuler(svg, { ...options, color, ticks: pitchTicks, labels }),
        drawHorizontal: (svg, options) => utils.drawHorizontalRuler(svg, { ...options, color, ticks: timeTicks })
      });
      plot.setAttribute('viewBox', `0 0 ${width} ${height}`);
      plot.replaceChildren();
      if (guides) {
        utils.drawTickExtensions(plot, { width, height, color, horizontal: timeTicks, vertical: pitchTicks });
      }
      const content = document.createDocumentFragment();
      for (const hit of hits) {
        const block = element('rect', {
          x: timeX(hit.time), y: pitchY(hit.midi) - row * .32,
          width: Math.max(3, width * NOTE_WIDTH_SECONDS / span), height: Math.max(1, row * .64), fill: 'var(--color1)'
        });
        block.appendChild(element('title', {})).textContent = noteName(hit.midi);
        content.appendChild(block);
      }
      if (position !== null) {
        const x = timeX(position);
        playhead = element('line', { x1: x, x2: x, y1: 0, y2: height, stroke: 'var(--white)' });
        content.appendChild(playhead);
      }
      plot.appendChild(content);
    }

    function animate() {
      if (frame) return;
      function paint(time) {
        frame = 0;
        if (recording && startTime !== null && now() - startTime >= MAX_SECONDS) stop();
        if (time - lastPaint > 33) { lastPaint = time; draw(); }
        if (recording || playback !== null || recent.some(hit => hit.time >= now() - LIVE_SECONDS)) {
          frame = requestAnimationFrame(paint);
        } else draw();
      }
      frame = requestAnimationFrame(paint);
    }

    record.addEventListener('click', event => {
      if (isHelp(event) || playback !== null) return;
      if (recording) stop();
      else { recording = true; startTime = null; updateButtons(); }
    });
    play.addEventListener('click', startPlayback);
    stopButton.addEventListener('click', event => { if (!isHelp(event)) stop(); });
    window.addEventListener('pekosoft:guides-global-change', draw);
    window.addEventListener('pekosoft:timeline-bright-change', draw);
    new ResizeObserver(draw).observe(roll);
    updateButtons();
    return { note, stop, resetRulers };
  };
})();
