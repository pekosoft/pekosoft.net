// Pekosoft Metronome Playlist
(() => {
  'use strict';

  const signatures = { '2/4': 2, '3/4': 3, '4/4': 4, '5/4': 5, '6/8': 6, '7/8': 7, '9/8': 9 };
  const beats = ['click', 'kick', 'hat', 'sticks', 'sine', 'square', 'sawtooth', 'triangle', 'piano'];

  const MAX_DURATION = 24 * 60 * 60;
  const GAP_SECONDS = 3;
  const GAP_KEY = "metronome.playlist_gap";

  function parseDuration(value) {
    const input = String(value ?? '').trim();
    if (!input || input === '—') return 0;
    if (!/^\d+(?::\d{1,2}){0,2}$/.test(input)) return null;
    const parts = input.split(':').map(Number);
    if (parts.slice(1).some(n => n >= 60)) return null;
    const seconds = parts.reduce((total, n) => total * 60 + n, 0);
    return Number.isSafeInteger(seconds) && seconds <= MAX_DURATION ? seconds : null;
  }

  function formatDuration(seconds) {
    if (!seconds) return '';
    const minutes = Math.floor(seconds / 60);
    const remainder = String(seconds % 60).padStart(2, '0');
    return minutes + ':' + remainder;
  }

  function summarizeDurations(songs, gapOn = false) {
    return {
      total: songs.reduce((sum, song, i) => sum + song.durationSeconds +
        (gapOn && song.durationSeconds && i < songs.length - 1 ? GAP_SECONDS : 0), 0),
      untimed: songs.filter(song => !song.durationSeconds).length
    };
  }

  class SongDurationClock {
    constructor() { this.reset(); }
    reset(id = null) { this.id = id; this.elapsed = 0; this.startedAt = null; }
    start(id, now) {
      if (id !== this.id) this.reset(id);
      if (id && this.startedAt === null) this.startedAt = now;
    }
    pause(now) {
      if (this.startedAt === null) return;
      this.elapsed += Math.max(0, now - this.startedAt);
      this.startedAt = null;
    }
    deadline(duration) {
      return this.startedAt === null || !duration ? Infinity
        : this.startedAt + Math.max(0, duration - this.elapsed);
    }
  }

  function normalizeSong(raw, index = 0) {
    if (!raw || typeof raw !== 'object') return null;
    const bpm = Number(raw.bpm);
    const signature = raw.signature;
    if (!Number.isFinite(bpm) || bpm < 30 || bpm > 320 ||
        !Object.hasOwn(signatures, signature) || !beats.includes(raw.beat)) return null;
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : 'legacy_song_' + index,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 120) : 'Song ' + (index + 1),
      bpm: Math.round(bpm * 1000) / 1000,
      signature,
      beat: raw.beat,
      accent: raw.accent !== false,
      durationSeconds: Number.isInteger(raw.durationSeconds) && raw.durationSeconds >= 0 && raw.durationSeconds <= MAX_DURATION ? raw.durationSeconds : 0,
      mutedBeats: [...new Set(Array.isArray(raw.mutedBeats) ? raw.mutedBeats.filter(
        n => Number.isInteger(n) && n >= 0 && n < signatures[signature]) : [])].sort((a, b) => a - b)
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { normalizeSong, parseDuration, formatDuration, summarizeDurations, SongDurationClock };
    return;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const get = id => document.getElementById(id);
    const table = get('metronome-playlist');
    if (!table) return;
    const body = get('metronome-playlist-items');
    const control = name => get('playlist-' + name + '-button');
    const add = get('add-to-playlist-button');
    const fileInput = get('playlist-file-input');
    const show = message => window.PekoStatus?.show(message);
    let songs = [], selected = null, failed = false;
    const songClock = new SongDurationClock();
    const gapClock = new SongDurationClock();
    let gapOn = true;
    try { gapOn = localStorage.getItem(GAP_KEY) !== 'false'; } catch {}
    const waitingForNext = () => gapClock.id !== null;
    function clearGap() { gapClock.reset(); }
    function updateGapButton() {
      control('gap').classList.toggle('button-on', gapOn);
      control('gap').setAttribute('aria-pressed', String(gapOn));
    }
    const store = new window.RecordingPlaylistStore('metronome.playlist', normalizeSong,
      () => show('Could not save or read the Metronome Playlist.'));
    try {
      songs = store.read().recordings;
      store.remember(songs);
      const saved = store.readSelection();
      selected = songs.some(song => song.id === saved?.id) ? saved.id : null;
    } catch {
      failed = true;
      show('The saved Playlist could not be read. It has not been changed.');
    }

    const selectedIndex = () => songs.findIndex(song => song.id === selected);
    const selectedSong = () => songs[selectedIndex()];
    const tempoButton = get('toggle-play-button');
    function matchesRhythm(song) {
      if (!song || song.id !== selected) return false;
      const rhythm = captureMetronomeRhythm();
      return ['bpm', 'signature', 'beat', 'accent'].every(key => rhythm[key] === song[key]) &&
        JSON.stringify(rhythm.mutedBeats) === JSON.stringify(song.mutedBeats);
    }

    function playingSong(song) { return isPlaying && matchesRhythm(song); }

    function updatePlaylistSummary() {
      const { total, untimed } = summarizeDurations(songs, gapOn);
      get('metronome-playlist-count').textContent = String(songs.length);
      get('metronome-playlist-duration').textContent = formatDuration(total) || '0:00';
      get('metronome-playlist-untimed').textContent = untimed ? ` (${untimed} untimed)` : '';
    }

    function updatePlaylistPanel() {
      if (showPanelPlaylist) renderPanelView();
    }

    function updateButtons() {
      const index = selectedIndex();
      add.disabled = failed;
      if (!failed) {
        control('previous').disabled = !songs.length || index === 0;
        control('next').disabled = !songs.length || index === songs.length - 1;
        control('up').disabled = index <= 0;
        control('down').disabled = index < 0 || index >= songs.length - 1;
        control('update').disabled = index < 0;
        control('clear').disabled = !songs.length;
        control('save').disabled = !songs.length;
      } else for (const name of ['previous','next','up','down','update','clear','open','save']) control(name).disabled = true;
      for (const row of body.rows) {
        const song = songs.find(item => item.id === row.dataset.songId);
        const active = playingSong(song);
        const button = row.querySelector('[data-song-play]');
        button?.classList.toggle('button-on', active);
        button?.setAttribute('aria-pressed', String(active));
        if (button) {
          const label = active ? 'Pause song' : 'Play song';
          button.title = label;
          button.setAttribute('aria-label', label);
        }
        button?.querySelector('use')?.setAttribute('href', '/icons.svg#' + (active ? 'pause' : 'play'));
      }
    }

    function select(id, load = true, play = isPlaying) {
      const song = songs.find(item => item.id === id);
      if (!song) return;
      clearGap();
      selected = id;
      songClock.reset(id);
      store.saveSelection({ id });
      for (const row of body.rows) {
        row.classList.toggle('table-row-selected', row.dataset.songId === id);
        row.setAttribute('aria-selected', String(row.dataset.songId === id));
      }
      if (load) recallMetronomeRhythm(song, play);
      updateButtons();
      updatePlaylistPanel();
    }

    function save(next, preserveOrder = false, rerender = true) {
      if (failed) return false;
      const success = store.save(next, { preserveOrder });
      songs = next;
      if (!songs.some(song => song.id === selected)) {
        if (waitingForNext() && isPlaying) stopMetronome();
        clearGap(); selected = null; songClock.reset();
      }
      store.saveSelection({ id: selected });
      if (rerender) render();
      else { updatePlaylistSummary(); updateButtons(); updatePlaylistPanel(); }
      return success;
    }

    function action(label, icon, handler, play = false) {
      const cell = document.createElement('td');
      cell.className = play ? 'recording-col-play' : 'recording-col-remove';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'square icon-only';
      button.title = label;
      button.setAttribute('aria-label', label);
      if (play) {
        button.dataset.songPlay = '';
        button.setAttribute('aria-pressed', 'false');
        button.dataset.helpEntry = 'Play song';
      } else button.dataset.helpEntry = 'Remove song';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'icons');
      svg.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS(svg.namespaceURI, 'use');
      use.setAttribute('href', '/icons.svg#' + icon);
      svg.append(use);
      button.append(svg);
      button.addEventListener('click', event => {
        event.stopPropagation();
        if (event.ctrlKey || event.metaKey) return;
        handler();
      });
      cell.append(button);
      return cell;
    }

    function cell(value, className = '') {
      const td = document.createElement('td');
      td.className = className;
      td.textContent = String(value);
      return td;
    }

    function displayBeat(beat) {
      return Array.from(beatSoundSelect.options).find(option => option.value === beat)?.textContent || beat;
    }

    function render() {
      body.replaceChildren(...songs.map((song, index) => {
        const row = document.createElement('tr');
        row.dataset.songId = song.id;
        row.classList.toggle('table-row-selected', song.id === selected);
        row.setAttribute('aria-selected', String(song.id === selected));
        row.tabIndex = 0;
        const titleCell = cell('', 'recording-col-name');
        const title = document.createElement('input');
        title.type = 'text';
        title.className = 'metronome-song-title';
        title.maxLength = 120;
        title.value = song.name;
        title.setAttribute('aria-label', 'Song title ' + (index + 1));
        title.addEventListener('click', event => event.stopPropagation());
        title.addEventListener('keydown', event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            title.blur();
          }
        });
        title.addEventListener('change', () => {
          const current = songs.find(item => item.id === song.id);
          if (!current) return;
          const name = title.value.trim() || current.name;
          title.value = name;
          if (name === current.name) return;
          const next = songs.map(item => item.id === song.id ? { ...item, name } : item);
          if (save(next, false, false)) show('Song title saved.');
        });
        const durationCell = cell('', 'metronome-duration-cell');
        const duration = document.createElement('input');
        duration.type = 'text';
        duration.className = 'metronome-song-duration';
        duration.inputMode = 'text';
        duration.placeholder = '—';
        duration.value = formatDuration(song.durationSeconds);
        duration.setAttribute('aria-label', 'Song duration ' + (index + 1) + ' (minutes:seconds)');
        duration.addEventListener('click', event => event.stopPropagation());
        duration.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); duration.blur(); }
        });
        duration.addEventListener('change', () => {
          const current = songs.find(item => item.id === song.id);
          if (!current) return;
          const seconds = parseDuration(duration.value);
          if (seconds === null) {
            duration.value = formatDuration(current.durationSeconds);
            show('Enter a duration in minutes:seconds, or leave blank for manual advance.');
            return;
          }
          duration.value = formatDuration(seconds);
          if (seconds !== current.durationSeconds &&
              save(songs.map(item => item.id === song.id ? { ...item, durationSeconds: seconds } : item), false, false)) {
            show('Song duration saved.');
          }
        });
        durationCell.append(duration);
        titleCell.append(title);
        row.append(
          cell(index + 1, 'recording-col-index'),
          action('Play song', 'play', () => {
            const current = songs.find(item => item.id === song.id);
            if (playingSong(current)) stopMetronome();
            else if (matchesRhythm(current)) startMetronome();
            else select(song.id, true, true);
            updateButtons();
          }, true),
          titleCell,
          cell(song.bpm.toFixed(3)),
          cell(song.signature),
          durationCell,
          cell(displayBeat(song.beat)),
          cell(song.accent ? 'On' : 'Off'),
          cell(song.mutedBeats.length ? song.mutedBeats.map(n => n + 1).join(', ') : 'Off'),
          action('Remove song', 'delete', () => {
            if (save(songs.filter(item => item.id !== song.id))) show('Removed from Playlist.');
          })
        );
        row.addEventListener('click', event => {
          if (event.ctrlKey || event.metaKey || event.target.closest('input,button')) return;
          select(song.id);
        });
        row.addEventListener('keydown', event => {
          if (event.target !== row || !['Enter', ' '].includes(event.key) || event.ctrlKey || event.metaKey) return;
          event.preventDefault();
          select(song.id);
        });
        return row;
      }));
      updatePlaylistSummary();
      updateButtons();
      updatePlaylistPanel();
    }

    function addSong() {
      const entry = normalizeSong({ ...captureMetronomeRhythm(),
        name: 'Song ' + (songs.length + 1), id: window.RecordingPlaylistStore.newId() });
      if (!entry) return;
      clearGap();
      selected = entry.id;
      songClock.reset(entry.id);
      if (isPlaying) songClock.start(entry.id, audioContext.currentTime);
      if (save([...songs, entry])) show('Added to Playlist.');
      const title = [...body.rows].find(row => row.dataset.songId === entry.id)?.querySelector('input');
      title?.focus();
      title?.select();
    }

    function move(direction) {
      const index = selectedIndex(), other = index + direction;
      if (index < 0 || other < 0 || other >= songs.length) return;
      const next = [...songs];
      [next[index], next[other]] = [next[other], next[index]];
      save(next, true);
    }

    function adjacent(direction) {
      const index = selectedIndex();
      const other = index < 0 ? (direction < 0 ? songs.length - 1 : 0) : index + direction;
      if (songs[other]) select(songs[other].id);
    }

    globalThis.metronomePlaylistTransport = {
      start(now) {
        if (waitingForNext()) gapClock.start('gap', now);
        else songClock.start(selected, now);
      },
      pause(now) {
        if (waitingForNext()) gapClock.pause(now);
        else songClock.pause(now);
      },
      reset() { clearGap(); songClock.reset(selected); },
      isGap: waitingForNext,
      deadline() { return songClock.deadline(selectedSong()?.durationSeconds); },
      advanceIfDue(now) {
        const inGap = waitingForNext();
        const next = songs[selectedIndex() + 1];
        if (inGap) {
          if (gapOn && next && now < gapClock.deadline(GAP_SECONDS)) return false;
        } else {
          const deadline = this.deadline();
          if (now < deadline) return false;
          if (gapOn && next) {
            songClock.pause(deadline);
            gapClock.start('gap', deadline);
            beginMetronomePlaylistGap();
            show('Gap: 3 seconds.');
            if (now < gapClock.deadline(GAP_SECONDS)) return false;
          }
        }
        clearGap();
        if (next) select(next.id, true, true);
        else {
          stopMetronome();
          songClock.reset(selected);
          updateButtons();
          show('Playlist completed.');
        }
        return true;
      },
      summary() {
        if (!songs.length) return 'No songs in Playlist.';
        const { total, untimed } = summarizeDurations(songs, gapOn);
        const list = songs.map((song, index) =>
          `${song.id === selected ? '>' : ' '} ${index + 1}. ${song.name} | BPM: ${song.bpm.toFixed(3)} | Signature: ${song.signature} | Duration: ${formatDuration(song.durationSeconds) || 'Manual'}`);
        return [`Songs: ${songs.length} | Timed duration: ${formatDuration(total) || '0:00'}${untimed ? ` | Untimed: ${untimed}` : ''} | Gap: ${gapOn ? '3 seconds' : 'Off'}`, '', ...list].join('\n');
      }
    };

    function clearSongs() {
      if (save([])) show('Playlist cleared.');
    }

    add.addEventListener('click', addSong);
    control('gap').addEventListener('click', () => {
      gapOn = !gapOn;
      try { localStorage.setItem(GAP_KEY, String(gapOn)); } catch {}
      updateGapButton();
      updatePlaylistSummary();
      updatePlaylistPanel();
    });
    control('previous').addEventListener('click', () => adjacent(-1));
    control('next').addEventListener('click', () => adjacent(1));
    control('up').addEventListener('click', () => move(-1));
    control('down').addEventListener('click', () => move(1));
    control('update').addEventListener('click', () => {
      const song = selectedSong();
      if (!song) return;
      const next = normalizeSong({ ...song, ...captureMetronomeRhythm() });
      if (next && save(songs.map(item => item.id === song.id ? next : item))) show('Song rhythm updated.');
    });
    control('clear').addEventListener('click', () => {
      if (songs.length && window.confirm('Clear all songs from the Metronome Playlist?')) clearSongs();
    });
    control('open').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (data?.release !== 'metronome' || !Array.isArray(data.songs)) throw new Error('Invalid format');
        const imported = data.songs.map(normalizeSong);
        if (!imported.length || imported.some(song => !song)) throw new Error('Invalid song');
        const entries = imported.map(song => ({ ...song, id: window.RecordingPlaylistStore.newId() }));
        if (save([...songs, ...entries])) show('Opened Playlist.');
      } catch (error) {
        show('Could not open this Metronome Playlist.');
      } finally { fileInput.value = ''; }
    });
    control('save').addEventListener('click', () => {
      if (!songs.length) return;
      const blob = new Blob([JSON.stringify({ release: 'metronome', version: 1, songs }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = window.ensurePekosoftFilename?.('metronome_playlist.json') || 'pekosoft_metronome_playlist.json';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    get('reset-button')?.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey) return;
      if (songs.length && !window.confirm('Reset Metronome and clear its saved Playlist?')) {
        event.stopImmediatePropagation();
        event.preventDefault();
        return;
      }
      if (songs.length) clearSongs();
      selected = null;
      localStorage.removeItem(store.selectionKey);
      localStorage.removeItem(GAP_KEY);
      gapOn = true;
      updateGapButton();
    }, true);

    if (!failed) store.watch(() => body.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT', entries => {
      songs = entries;
      if (!selectedSong()) {
        if (waitingForNext() && isPlaying) stopMetronome();
        clearGap(); selected = null; songClock.reset();
      }
      render();
    });
    new MutationObserver(updateButtons).observe(tempoButton, { attributes: true, attributeFilter: ['class'] });
    for (const field of [bpmInput, signatureSelect, beatSoundSelect]) field.addEventListener('input', updateButtons);
    toggleAccentButton.addEventListener('click', updateButtons);
    updateGapButton();
    render();
    if (selectedSong()) select(selected, true, false);
  });
})();

// END OF FILE
