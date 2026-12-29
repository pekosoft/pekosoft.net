// Shared, explicitly initiated browser speech recognition for editable text.
(function () {
  const errorMessages = {
    'not-allowed': 'Microphone permission was denied.',
    'service-not-allowed': 'Speech recognition is not permitted by this browser.',
    'audio-capture': 'No microphone is available for dictation.',
    'no-speech': 'No speech was detected.',
    'network': 'Speech recognition could not reach its service.',
    'language-not-supported': 'The recognition service does not support this language.'
  };

  function insertTranscript(editor, transcript) {
    const text = String(transcript || '').trim();
    if (!text) return;
    // Never replace existing text, even when it is selected.
    const position = editor.selectionEnd;
    const before = editor.value.slice(0, position);
    const after = editor.value.slice(position);
    const prefix = before && !/\s$/u.test(before) && !/^[.,!?;:)]/u.test(text) ? ' ' : '';
    const suffix = after && !/^\s/u.test(after) && !/^[.,!?;:)]/u.test(after) ? ' ' : '';
    const inserted = prefix + text + suffix;
    editor.dispatchEvent(new Event('beforeinput', { bubbles: true }));
    editor.setRangeText(inserted, position, position, 'end');
    editor.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function bind(button, editor, { beforeStart = () => {}, status = () => {} } = {}) {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!button || !editor) return { abort() {} };
    let recognition = null;
    let stopping = false;
    const supported = typeof Recognition === 'function';
    const idleTitle = 'Start dictation using the microphone';
    const setActive = active => {
      button.classList.toggle('button-on', active);
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? 'Stop dictation' : idleTitle;
    };
    const finish = run => {
      if (recognition !== run) return;
      recognition = null;
      stopping = false;
      setActive(false);
    };
    const abort = () => {
      const run = recognition;
      if (!run) return;
      finish(run);
      try { run.abort(); } catch { /* Already stopped. */ }
    };
    const start = () => {
      beforeStart();
      let run;
      try {
        run = new Recognition();
        run.continuous = true;
        run.interimResults = false;
        run.lang = navigator.language || document.documentElement.lang || 'en';
        let nextFinal = 0;
        run.onresult = event => {
          if (recognition !== run) return;
          for (let index = Math.max(event.resultIndex, nextFinal); index < event.results.length; index++) {
            const result = event.results[index];
            if (!result.isFinal) break;
            nextFinal = index + 1;
            insertTranscript(editor, result[0]?.transcript);
          }
        };
        run.onstart = () => {
          if (recognition === run && !stopping) status('Listening…');
        };
        run.onend = () => {
          if (recognition !== run) return;
          finish(run);
          status('Dictation stopped.');
        };
        run.onerror = event => {
          if (recognition !== run) return;
          finish(run);
          status(errorMessages[event.error] || 'Dictation could not continue.');
          try { run.abort(); } catch { /* Already stopped. */ }
        };
        recognition = run;
        stopping = false;
        setActive(true);
        status('Starting microphone… Speech recognition may use your browser’s online service.');
        run.start();
      } catch {
        finish(run);
        status('Dictation could not start. Check microphone access.');
      }
    };
    button.disabled = !supported;
    button.classList.toggle('grey', !supported);
    button.setAttribute('aria-disabled', String(!supported));
    setActive(false);
    if (!supported) button.title = 'Dictation is unavailable in this browser';
    button.addEventListener('click', () => {
      if (!supported) return;
      if (!recognition) return start();
      if (stopping) return abort();
      stopping = true;
      status('Finishing dictation…');
      try { recognition.stop(); } catch { abort(); status('Dictation stopped.'); }
    });
    window.addEventListener('pagehide', abort);
    return { abort };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { insertTranscript, bind };
  if (typeof window !== 'undefined') window.PekoDictation = { bind };
})();
