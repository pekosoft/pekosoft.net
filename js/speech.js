(() => {
  const englishVoice = voice => /^en(?:[-_]|$)/i.test(voice.lang || '');
  const voiceKey = voice => JSON.stringify([voice.voiceURI, voice.name, voice.lang, voice.localService]);
  const limits = { speed: [0.5, 2, 1], pitch: [0, 2, 1], volume: [0, 100, 100] };
  const sample = 'This is a preview of the selected voice.';
  const defaults = { voice: '', speed: 1, pitch: 1, volume: 100 };
  const settingsKey = 'speech.settings';

  function speechPlayback({value, placeholder, selectionStart, selectionEnd}) {
    if (!value.trim()) return {text: placeholder, source: null};
    const hasSelection = selectionStart !== selectionEnd;
    const start = hasSelection ? selectionStart : 0;
    return {
      text: hasSelection ? value.slice(start, selectionEnd) : value,
      source: {text: value, start, end: start}
    };
  }

  function speechChunks(text, limit = 120) {
    const chunks = [];
    while (text.length > limit) {
      const head = text.slice(0, limit);
      const breaks = [...head.matchAll(/[.!?](?:\s+)|\n+|\s+/gu)];
      const sentence = breaks.filter(match => /^[.!?\n]/u.test(match[0]) && match.index >= limit / 3).at(-1);
      const space = breaks.at(-1);
      const choice = sentence ?? space;
      let end = choice && choice.index >= limit / 3 ? choice.index + choice[0].length : limit;
      // Do not split UTF-16 surrogate pairs at the hard limit.
      if (/^[\uDC00-\uDFFF]$/u.test(text.charAt(end))) end--;
      chunks.push(text.slice(0, end));
      text = text.slice(end);
    }
    if (text) chunks.push(text);
    return chunks;
  }

  function bounded(key, value) {
    const [min, max, fallback] = limits[key];
    return value !== '' && value != null && Number.isFinite(Number(value))
      ? +Math.max(min, Math.min(max, Number(value))).toFixed(key === 'volume' ? 0 : 2)
      : fallback;
  }

  function normalizeSettings(value) {
    return {
      voice: typeof value?.voice === 'string' ? value.voice : '',
      speed: bounded('speed', value?.speed),
      pitch: bounded('pitch', value?.pitch),
      volume: bounded('volume', value?.volume)
    };
  }

  function countWords(text) {
    return text.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*(?:['’][\p{L}\p{N}][\p{L}\p{N}\p{M}]*)*/gu)?.length ?? 0;
  }

  function normalizeAddedDate(timestamp) {
    return Number.isSafeInteger(timestamp) && timestamp > 0 && timestamp <= 8640000000000000 ? timestamp : null;
  }

  function formatAddedTimestamp(timestamp) {
    if (normalizeAddedDate(timestamp) === null) return '';
    const date = new Date(timestamp);
    const pad = value => String(value).padStart(2, '0');
    const day = pad(date.getDate());
    const month = pad(date.getMonth() + 1);
    const year = String(date.getFullYear()).padStart(4, '0');
    const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':');
    return `${day}-${month}-${year} ${time}`;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { englishVoice, voiceKey, speechChunks, normalizeSettings, countWords, formatAddedTimestamp, speechPlayback };
  }
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize);
  else initialize();

  function initialize() {
    const get = name => document.getElementById('speech-' + name);
    const editor = get('text');
    if (!editor) return;
    const voiceSelect = get('voice');
    const voiceKnob = get('voice-knob');
    const mirror = get('highlight');
    const volumeSlider = document.getElementById('volume-slider');
    let progress = null;
    let multicolor = true;
    let loop = false;
    try {
      multicolor = (localStorage.getItem('speech.multicolor') ?? localStorage.getItem('global.multicolor')) !== 'false';
      loop = localStorage.getItem('speech.loop') === 'true';
    } catch { /* Use defaults when storage is blocked. */ }
    const nameField = get('name');
    const entryBody = get('entries');
    const synth = window.speechSynthesis;
    const supported = Boolean(synth && typeof window.SpeechSynthesisUtterance === 'function');
    let settings = { ...defaults };
    let voices = new Map();
    let voiceOptions = [];
    let entries = [];
    let current = null;
    let selected = null;
    let opened = null;
    let baseline = '';
    let voiceWaitExpired = !supported;
    let playlistFailed = false;

    function say(message) {
      const status = get('status');
      status.textContent = message;
      status.hidden = !message;
    }

    const dictation = window.PekoDictation?.bind(get('dictate'), editor, {
      beforeStart: () => stop(),
      status: say
    });

    function confirmAction(message) {
      say('');
      window.PekoStatus?.show(message);
    }

    function saveSettings() {
      try { localStorage.setItem(settingsKey, JSON.stringify(settings)); }
      catch { say('Speech settings could not be saved on this device.'); }
    }

    try { settings = normalizeSettings(JSON.parse(localStorage.getItem(settingsKey) || 'null')); }
    catch { /* Use defaults if saved settings are invalid. */ }

    function normalizeEntry(entry) {
      if (typeof entry?.id !== 'string' || typeof entry?.text !== 'string' || !entry.text.trim()) return null;
      return {
        id: entry.id,
        name: typeof entry.name === 'string' ? entry.name.slice(0, 120) : 'Speech',
        text: entry.text,
        voiceLabel: typeof entry.voiceLabel === 'string' ? entry.voiceLabel : '',
        createdAt: normalizeAddedDate(entry.createdAt),
        ...normalizeSettings(entry)
      };
    }

    const store = new window.RecordingPlaylistStore('speech.playlist', normalizeEntry,
      () => say('The playlist could not be saved or read on this device.'));
    try {
      entries = store.read().recordings;
      store.remember(entries);
    } catch {
      playlistFailed = true;
      say('The saved playlist could not be read. It has not been changed.');
    }
    if (!playlistFailed) store.watch(() => false, recordings => {
      entries = recordings;
      if (!entries.some(entry => entry.id === selected)) selected = null;
      if (!entries.some(entry => entry.id === opened)) opened = null;
      renderEntries();
    });

    function chosenText() {
      const start = editor.selectionStart, end = editor.selectionEnd;
      return start !== end ? editor.value.slice(start, end) : editor.value;
    }

    function voiceLabel(voice) {
      return voice.name + ' (' + voice.lang + ')';
    }

    function voiceWithLocation(voice) {
      return voiceLabel(voice) + (voice.localService ? ' · On device' : ' · Online');
    }

    function defaultVoice(available) {
      return available.find(voice => voice.default && voice.localService)
        ?? available.find(voice => voice.localService);
    }

    function voiceIndex() {
      return voiceOptions.findIndex(option => option.value === voiceSelect.value);
    }

    function syncVoiceKnob() {
      const index = voiceIndex();
      const last = Math.max(0, voiceOptions.length - 1);
      voiceKnob.disabled = voiceOptions.length === 0 || (voiceOptions.length === 1 && index === 0);
      voiceKnob.style.setProperty('--knob-angle', (index < 0 || !last ? 0 : -135 + index / last * 270) + 'deg');
      voiceKnob.setAttribute('aria-valuemax', String(last));
      voiceKnob.setAttribute('aria-valuenow', String(Math.max(0, index)));
      voiceKnob.setAttribute('aria-valuetext', voiceSelect.selectedOptions[0]?.textContent ?? '');
    }

    function selectVoice(id) {
      const voice = voices.get(id);
      if (!voice || id === settings.voice) return;
      settings.voice = voiceSelect.value = id;
      if (current) current.voice = voice;
      say('');
      saveSettings();
      syncVoiceKnob();
      updateButtons();
    }

    function refreshVoices() {
      if (!supported) {
        voiceSelect.replaceChildren(new Option('Speech is not supported', ''));
        syncVoiceKnob();
        updateButtons();
        return;
      }
      const available = synth.getVoices().filter(englishVoice).sort((a, b) =>
        a.lang.localeCompare(b.lang) || a.name.localeCompare(b.name));
      voices = new Map(available.map(voice => [voiceKey(voice), voice]));
      const options = [];
      if (!available.length) {
        options.push(new Option(voiceWaitExpired ? 'No English voices available' : 'Loading voices…', ''));
      } else {
        if (!settings.voice) {
          // Prefer a local voice unless the user explicitly chooses an online one.
          const first = defaultVoice(available);
          if (first) settings.voice = voiceKey(first);
        }
        if (!settings.voice || !voices.has(settings.voice)) {
          const placeholder = new Option(settings.voice ? 'Saved voice unavailable' : 'Choose an English voice', '');
          placeholder.disabled = true;
          options.push(placeholder);
        }
        for (const [id, voice] of voices) {
          options.push(new Option(voiceWithLocation(voice), id));
        }
      }
      voiceOptions = options.filter(option => voices.has(option.value));
      voiceSelect.replaceChildren(...options);
      voiceSelect.value = voices.has(settings.voice) ? settings.voice : '';
      voiceSelect.disabled = !available.length;
      syncVoiceKnob();
      updateButtons();
    }

    function resizeHighlight() {
      if (mirror.hidden) return;
      mirror.style.left = editor.offsetLeft + 'px';
      mirror.style.top = editor.offsetTop + 'px';
      mirror.style.width = editor.clientWidth + 'px';
      mirror.style.height = editor.clientHeight + 'px';
      mirror.scrollTop = editor.scrollTop;
      mirror.scrollLeft = editor.scrollLeft;
    }

    function renderHighlight() {
      const show = multicolor && progress && progress.end > progress.start && editor.value === progress.text;
      mirror.hidden = !show;
      editor.parentElement.classList.toggle('speech-highlight-active', Boolean(show));
      if (!show) {
        mirror.replaceChildren();
        return;
      }
      const spoken = document.createElement('span');
      spoken.className = 'speech-spoken';
      spoken.textContent = progress.text.slice(progress.start, progress.end);
      const rest = progress.text.slice(progress.end) + (progress.text.endsWith('\n') ? '\u200b' : '');
      mirror.replaceChildren(progress.text.slice(0, progress.start), spoken, rest);
      resizeHighlight();
    }

    function setToggle(name, value) {
      const button = get(name);
      button.classList.toggle('button-on', value);
      button.setAttribute('aria-pressed', String(value));
    }

    function saveToggle(name, value) {
      try { localStorage.setItem('speech.' + name, String(value)); }
      catch { say('Speech settings could not be saved on this device.'); }
    }

    function updateOnlineNotice() {
      const selectedVoice = voices.get(settings.voice);
      const activeVoice = current?.utterance?.voice;
      get('online').hidden = ![selectedVoice, current?.voice, activeVoice].some(voice => voice && !voice.localService);
    }

    function setDisabled(name, disabled) {
      const button = get(name);
      button.disabled = disabled;
      button.classList.toggle('grey', disabled);
    }

    function updateButtons() {
      const voice = voices.get(settings.voice);
      const hasText = Boolean(chosenText().trim());
      const previewing = Boolean(current?.preview);
      const reading = Boolean(current && !previewing);
      setToggle('play', reading && !current.paused);
      setDisabled('play', !reading && !(voice && speechPlayback(editor).text.trim()));
      setDisabled('stop', !current);
      setToggle('preview', previewing);
      setDisabled('preview', !previewing && !voice);
      setDisabled('set', !voice || !window.SharedSpeechVoice);
      setDisabled('clear', !editor.value);
      setDisabled('copy', !editor.value);
      const cannotAdd = playlistFailed || !hasText || !voice;
      setDisabled('add', cannotAdd);
      setDisabled('add-controls', cannotAdd);
      setToggle('multicolor', multicolor);
      setToggle('loop', loop);
      setDisabled('save', playlistFailed || !opened || !editor.value.trim() || !voice);
      updateOnlineNotice();
      const index = entries.findIndex(entry => entry.id === selected);
      setDisabled('up', index <= 0);
      setDisabled('down', index < 0 || index >= entries.length - 1);
    }

    function applyControl(key, value, persist = true, keepInput = false) {
      const input = get(key), knob = get(key + '-knob');
      const [min, max] = limits[key];
      const next = bounded(key, value);
      settings[key] = next;
      if (persist && current) current[key] = next;
      if (key === 'volume') {
        volumeSlider.value = next;
        window.syncLinkedRangeField?.(volumeSlider);
        if (persist) saveSettings();
        return;
      }
      if (!keepInput) input.value = next;
      const label = key[0].toUpperCase() + key.slice(1);
      knob.style.setProperty('--knob-angle', (-135 + (next - min) / (max - min) * 270) + 'deg');
      knob.setAttribute('aria-label', label + ': ' + next + '×');
      knob.dataset.statusLabel = label + ': ' + next + '×.';
      if (persist) saveSettings();
    }

    for (const [key, [min, max, fallback]] of Object.entries(limits)) {
      const input = get(key);
      applyControl(key, settings[key], false);
      if (key === 'volume') continue;
      input.addEventListener('input', () => {
        const value = input.valueAsNumber;
        if (Number.isFinite(value) && value >= min && value <= max) applyControl(key, value, true, true);
      });
      input.addEventListener('change', () => applyControl(key, input.value));
      const step = 0.05;
      window.bindKnobControl?.(get(key + '-knob'), {
        get: () => settings[key],
        nudge: direction => applyControl(key, settings[key] + direction * step),
        drag: (value, distance) => applyControl(key, value + Math.round(distance / 4) * step),
        home: () => applyControl(key, min), end: () => applyControl(key, max),
        reset: () => applyControl(key, fallback)
      });
    }
    volumeSlider.addEventListener('input', () => applyControl('volume', volumeSlider.value));
    for (const [name, delta] of [['decrease', -1], ['increase', 1]]) {
      get('volume-' + name).addEventListener('click', () => applyControl('volume', settings.volume + delta));
    }

    const getOutput = () => window.getOutputVolumeLevel?.() ?? 1;
    const soundOn = () => window.PekoSound?.getGlobal() ?? true;

    function stop(message = '', keepHighlight = false) {
      const old = current;
      current = null;
      if (old) {
        clearTimeout(old.timer);
        synth.cancel();
        // Some engines stay paused after cancel().
        if (synth.paused) synth.resume();
      }
      if (!keepHighlight) {
        progress = null;
        renderHighlight();
      }
      say(message);
      updateButtons();
    }

    function showProgress(run, offset) {
      if (!run.source || progress !== run.source) return;
      const end = Math.min(run.source.text.length, run.source.start + offset);
      if (end === run.source.end) return;
      run.source.end = end;
      renderHighlight();
    }

    function speakChunk(run) {
      if (run !== current || run.paused || run.held || run.utterance) return;
      const chunk = run.chunks[run.index];
      if (chunk === undefined) {
        if (!loop || run.preview) return stop('', true);
        run.index = run.offset = run.chunkOffset = 0;
        showProgress(run, 0);
        run.timer = setTimeout(() => speakChunk(run), 0);
        return;
      }
      const text = chunk.slice(run.chunkOffset);
      if (!text.trim()) {
        run.offset += text.length;
        showProgress(run, run.offset);
        run.chunkOffset = 0;
        run.index++;
        return speakChunk(run);
      }
      const utterance = new SpeechSynthesisUtterance(text);
      run.utterance = utterance;
      // Compare the numbers we supplied, not Web IDL float getters, which may round them.
      const applied = { voice: run.voice, speed: run.speed, pitch: run.pitch, volume: run.volume / 100 * getOutput() };
      utterance.voice = applied.voice;
      utterance.lang = applied.voice.lang;
      utterance.rate = applied.speed;
      utterance.pitch = applied.pitch;
      utterance.volume = applied.volume;
      updateOnlineNotice();
      utterance.onboundary = event => {
        if (current !== run || run.utterance !== utterance || !Number.isFinite(event.charIndex)) return;
        const boundary = Math.max(0, Math.min(Math.trunc(event.charIndex), text.length));
        const next = run.offset + boundary;
        if (run.source && run.source.start + next > run.source.end) showProgress(run, next);
        if (boundary === 0 || boundary === text.length || run.paused || run.held) return;
        const volume = run.volume / 100 * getOutput();
        if (applied.voice === run.voice && applied.speed === run.speed
          && applied.pitch === run.pitch && applied.volume === volume) return;

        // Active utterance options cannot reliably be changed in place. Continue
        // from the next reported boundary with the current controls.
        clearTimeout(run.timer);
        run.utterance = null;
        run.offset = next;
        run.chunkOffset += boundary;
        synth.cancel();
        run.timer = setTimeout(() => speakChunk(run), 0);
      };
      utterance.onend = () => {
        if (current !== run || run.utterance !== utterance) return;
        clearTimeout(run.timer);
        run.utterance = null;
        // Voices without boundary events pick up new controls on the next chunk.
        run.offset += text.length;
        showProgress(run, run.offset);
        run.chunkOffset = 0;
        run.index++;
        speakChunk(run);
      };
      utterance.onerror = event => {
        if (current !== run || run.utterance !== utterance) return;
        const errors = {
          'network': 'The online voice couldn’t connect.',
          'voice-unavailable': 'The selected voice is no longer available.',
          'language-unavailable': 'The selected English voice isn’t available.',
          'not-allowed': 'The browser blocked speech playback. Try again.',
          'audio-hardware': 'The browser couldn’t access the audio output.',
          'audio-busy': 'The audio output is busy.'
        };
        stop(errors[event.error] ?? 'The browser could not finish speaking this text.');
      };
      // Surface a broken voice rather than leaving the controls stuck indefinitely.
      run.timer = setTimeout(() => stop('The voice stopped responding. Choose another voice or try again.'), 120000);
      try { synth.speak(utterance); }
      catch { stop('The browser couldn’t start the selected voice.'); }
    }

    function syncSound() {
      if (!current) return;
      const run = current;
      const held = !soundOn() || getOutput() === 0;
      run.held = held;
      if (run.paused || held) {
        if (run.utterance && !synth.paused) synth.pause();
        clearTimeout(run.timer);
        say(held ? 'Speech is paused while sound is muted.' : '');
      } else if (run.utterance) {
        if (synth.paused) synth.resume();
        clearTimeout(run.timer);
        run.timer = setTimeout(() => stop('The voice stopped responding. Choose another voice or try again.'), 120000);
        say('');
      } else {
        say('');
        speakChunk(run);
      }
    }

    function start(text, config, { source = null, preview = false } = {}) {
      const voice = voices.get(config.voice);
      if (!voice) return say('That voice isn’t available. Select an English voice and try again.');
      if (!text.trim()) return;
      if (!soundOn() || getOutput() === 0) return say('Turn on Sound and raise global Volume to hear speech.');
      dictation?.abort();
      stop();
      if (synth.paused) synth.resume();
      progress = source;
      current = {
        source, preview, offset: 0, chunkOffset: 0, voice, speed: config.speed, pitch: config.pitch, volume: config.volume,
        chunks: speechChunks(text), index: 0, paused: false, held: false, utterance: null, timer: null
      };
      updateButtons();
      speakChunk(current);
    }

    function fingerprint() {
      return JSON.stringify([editor.value, nameField.value, settings.voice, settings.speed, settings.pitch, settings.volume]);
    }

    function getEntryTextName(text) {
      return nameField.value.trim() || text.trim().split(/\s+/u).slice(0, 8).join(' ').slice(0, 120);
    }

    function rememberEntries(next) {
      const success = store.save(next);
      entries = next;
      renderEntries();
      return success;
    }

    function addEntry() {
      const text = chosenText();
      const voice = voices.get(settings.voice);
      if (!text.trim() || !voice || playlistFailed) return;
      const entry = { id: window.RecordingPlaylistStore.newId(), name: getEntryTextName(text), text,
        voiceLabel: voiceWithLocation(voice), createdAt: Date.now(), ...settings };
      selected = entry.id;
      if (text === editor.value) {
        opened = entry.id;
        nameField.value = entry.name;
        baseline = fingerprint();
      }
      if (rememberEntries([...entries, entry])) confirmAction('Added to Playlist.');
    }

    function saveEntry() {
      const entry = entries.find(item => item.id === opened);
      const voice = voices.get(settings.voice);
      if (!entry || !voice || !editor.value.trim()) return;
      const next = { ...entry, ...settings, name: getEntryTextName(editor.value),
        text: editor.value, voiceLabel: voiceWithLocation(voice) };
      if (rememberEntries(entries.map(item => item.id === opened ? next : item))) {
        nameField.value = next.name;
        baseline = fingerprint();
        confirmAction('Changes saved.');
      }
    }

    function openEntry(entry) {
      if (entry.id === opened && baseline !== fingerprint()) {
        if (!window.confirm('Discard unsaved changes and reopen this entry?')) return;
      } else if (entry.id !== opened && editor.value.trim() && baseline !== fingerprint()) {
        if (!window.confirm('Replace the unsaved text in Instrument?')) return;
      }
      selected = opened = entry.id;
      nameField.value = entry.name;
      dictation?.abort();
      editor.value = entry.text;
      discardStaleHighlight();
      editor.setSelectionRange(0, 0);
      settings.voice = entry.voice;
      applyControl('speed', entry.speed, false);
      applyControl('pitch', entry.pitch, false);
      applyControl('volume', entry.volume, false);
      saveSettings();
      baseline = fingerprint();
      refreshVoices();
      renderEntries();
      confirmAction('Opened in Instrument.');
    }

    function action(label, icon, handler) {
      const cell = document.createElement('td');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'square icon-only';
      button.title = label;
      button.setAttribute('aria-label', label);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'icons');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(svg.namespaceURI, 'use');
      use.setAttribute('href', '/icons.svg#' + icon);
      svg.append(use);
      button.append(svg);
      button.addEventListener('click', event => { event.stopPropagation(); handler(); });
      cell.append(button);
      return cell;
    }

    function playlistCell(className, value, title = '') {
      const cell = document.createElement('td');
      cell.className = className;
      cell.textContent = value;
      if (title) cell.title = title;
      return cell;
    }

    function renderEntries() {
      let totalWords = 0;
      entryBody.replaceChildren(...entries.map((entry, index) => {
        const row = document.createElement('tr');
        row.dataset.entry = entry.id;
        row.setAttribute('aria-selected', String(entry.id === selected));
        const words = countWords(entry.text);
        totalWords += words;
        const added = formatAddedTimestamp(entry.createdAt);
        const nameCell = playlistCell('recording-col-name', entry.name, entry.name);
        row.append(
          playlistCell('recording-col-index', index + 1),
          action('Play ' + entry.name, 'play', () => { selectEntry(entry.id); start(entry.text, entry); }),
          nameCell,
          playlistCell('speech-col-voice', entry.voiceLabel || '—', entry.voiceLabel),
          playlistCell('speech-col-words', words),
          playlistCell('recording-col-added', added || '—', added ? '' : 'Date and time not recorded')
        );
        nameCell.tabIndex = 0;
        nameCell.setAttribute('aria-label', 'Select ' + entry.name);
        nameCell.addEventListener('keydown', event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          selectEntry(entry.id);
        });
        row.append(
          action('Open ' + entry.name, 'open', () => openEntry(entry)),
          action('Remove ' + entry.name, 'delete', () => {
            if (selected === entry.id) selected = null;
            if (opened === entry.id) { opened = null; baseline = ''; }
            if (rememberEntries(entries.filter(item => item.id !== entry.id))) confirmAction('Removed from Playlist.');
          })
        );
        row.addEventListener('click', () => selectEntry(entry.id));
        return row;
      }));
      get('entry-count').textContent = entries.length;
      get('word-count').textContent = totalWords;
      get('playlist-empty').hidden = entries.length > 0;
      updateButtons();
    }

    function selectEntry(id) {
      selected = id;
      for (const row of entryBody.rows) row.setAttribute('aria-selected', String(row.dataset.entry === id));
      updateButtons();
    }

    function moveEntry(direction) {
      const index = entries.findIndex(entry => entry.id === selected);
      const other = index + direction;
      if (index < 0 || other < 0 || other >= entries.length) return;
      const next = [...entries];
      [next[index], next[other]] = [next[other], next[index]];
      if (store.stage([{ order: next.map(entry => entry.id) }])) {
        entries = next;
        store.remember(entries);
        renderEntries();
        confirmAction(direction < 0 ? 'Moved entry up.' : 'Moved entry down.');
      }
    }

    get('paste').addEventListener('click', async () => {
      const start = editor.selectionStart, end = editor.selectionEnd, original = editor.value;
      try {
        const text = await navigator.clipboard.readText();
        if (editor.value !== original) return say('Text changed while opening the clipboard. Paste again.');
        if (text) editor.setRangeText(text, start, end, 'end');
        discardStaleHighlight();
        editor.focus();
        updateButtons();
      } catch {
        editor.focus();
        say('Use your keyboard or the text editor’s Paste command.');
      }
    });
    get('copy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(chosenText()); confirmAction('Text copied.'); }
      catch { say('Use your keyboard or the text editor’s Copy command.'); }
    });
    get('clear').addEventListener('click', () => {
      dictation?.abort();
      editor.value = '';
      discardStaleHighlight();
      editor.focus();
      updateButtons();
    });
    function discardStaleHighlight() {
      if (progress && editor.value !== progress.text) progress = null;
      renderHighlight();
    }
    editor.addEventListener('input', discardStaleHighlight);
    editor.addEventListener('scroll', resizeHighlight, {passive: true});
    new ResizeObserver(resizeHighlight).observe(editor);
    for (const event of ['input', 'select', 'keyup', 'pointerup']) editor.addEventListener(event, updateButtons);
    voiceSelect.addEventListener('change', () => selectVoice(voiceSelect.value));
    const selectVoiceAt = index => selectVoice(voiceOptions[index]?.value);
    window.bindKnobControl?.(voiceKnob, {
      get: voiceIndex,
      nudge: direction => {
        const count = voiceOptions.length;
        if (!count) return;
        const index = voiceIndex();
        selectVoiceAt(index < 0 ? (direction > 0 ? 0 : count - 1) : (index + direction + count) % count);
      },
      drag: (index, distance) => {
        const steps = Math.round(distance / 14);
        if (index < 0 && !steps) return;
        const start = index < 0 && steps < 0 ? voiceOptions.length : index;
        selectVoiceAt(Math.min(voiceOptions.length - 1, Math.max(0, start + steps)));
      },
      home: () => selectVoiceAt(0),
      end: () => selectVoiceAt(voiceOptions.length - 1),
      reset: () => {
        const voice = defaultVoice(Array.from(voices.values()));
        if (voice) selectVoice(voiceKey(voice));
      }
    });
    get('play').addEventListener('click', () => {
      if (!current || current.preview) {
        const {text, source} = speechPlayback(editor);
        return start(text, settings, {source});
      }
      current.paused = !current.paused;
      syncSound();
      updateButtons();
    });
    get('stop').addEventListener('click', () => stop());
    get('reset').addEventListener('click', async () => {
      if (!window.confirm('Reset Speech and clear its text and saved Playlist? This cannot be undone.')) return;
      dictation?.abort();
      setDisabled('reset', true);
      const clear = () => {
        for (const storage of [localStorage, sessionStorage]) {
          for (let index = storage.length - 1; index >= 0; index--) {
            const key = storage.key(index);
            if (key?.startsWith('speech.')
              || key === 'site.table-column-visibility.v1:speech.playlist'
              || /^site\.table-column-(?:widths|order)\.v1:\/(?:tools\/)?speech(?:\.php)?:/.test(key ?? '')) {
              storage.removeItem(key);
            }
          }
        }
      };
      try {
        // Use the playlist's own lock so a pending compaction cannot restore cleared entries.
        if (navigator.locks) await navigator.locks.request(store.dataKey, clear);
        else clear();
      } catch {
        say('Speech could not be reset. Please try again.');
        setDisabled('reset', false);
        return;
      }
      stop();
      window.location.reload();
    });
    get('preview').addEventListener('click', () => {
      if (current?.preview) stop();
      else start(sample, settings, {preview: true});
    });
    get('set').addEventListener('click', () => {
      const voice = voices.get(settings.voice);
      if (!voice || !window.SharedSpeechVoice) return;
      if (!voice.localService && !window.confirm('Set an online voice for Panel and Notepad? Text you read aloud may be sent to the voice provider.')) return;
      try {
        const { speed, pitch } = settings;
        window.SharedSpeechVoice.set(voice, { speed, pitch });
        confirmAction(`Panel and Notepad: ${voice.name}, speed ${speed}×, pitch ${pitch}×.`);
      } catch {
        say('The shared voice could not be saved in this browser.');
      }
    });
    get('loop').addEventListener('click', () => {
      loop = !loop;
      saveToggle('loop', loop);
      updateButtons();
    });
    get('multicolor').addEventListener('click', () => {
      multicolor = !multicolor;
      saveToggle('multicolor', multicolor);
      updateButtons();
      renderHighlight();
    });
    get('add-controls').addEventListener('click', addEntry);
    get('add').addEventListener('click', addEntry);
    get('save').addEventListener('click', saveEntry);
    get('up').addEventListener('click', () => moveEntry(-1));
    get('down').addEventListener('click', () => moveEntry(1));
    window.addEventListener('pekosoft:global-sound-change', syncSound);
    window.addEventListener('pekosoft:global-defaults-change', event => {
      if (event.detail?.changed === 'volume' || event.detail?.changed === 'all') syncSound();
    });
    function syncMulticolor(value) {
      multicolor = value;
      updateButtons();
      renderHighlight();
    }
    window.addEventListener('pekosoft:multicolor-global-change', event => syncMulticolor(Boolean(event.detail?.enabled)));
    window.addEventListener('storage', event => {
      if (event.key === 'global.multicolor') syncMulticolor(event.newValue !== 'false');
      if (event.key === 'speech.multicolor') {
        syncMulticolor((event.newValue ?? localStorage.getItem('global.multicolor')) !== 'false');
      }
      if (event.key === 'global.output_volume' || event.key === null) syncSound();
    });
    window.addEventListener('pagehide', () => stop());
    if (supported) {
      synth.addEventListener('voiceschanged', refreshVoices);
      setTimeout(() => { voiceWaitExpired = true; if (!voices.size) refreshVoices(); }, 1500);
    }
    refreshVoices();
    renderEntries();
  }
})();
