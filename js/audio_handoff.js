// Transfer one local audio file between Pekosoft tabs without uploading it.
(() => {
  const scope = 'audio-player-handoff';
  const timeoutMs = 120000;

  function matches(event, peer, origin, token) {
    return event.source === peer && event.origin === origin
      && event.data?.scope === scope && event.data?.token === token;
  }

  function open(makeFile) {
    const token = Array.from(window.crypto.getRandomValues(new Uint8Array(16)),
      value => value.toString(16).padStart(2, '0')).join('');
    const origin = window.location.origin;
    const target = window.open('/audio_player#open-recording=' + token, '_blank');
    if (!target) {
      window.alert('Allow pop-ups for Pekosoft to open this recording in Audio Player.');
      return;
    }
    let active = true;
    let ready = false;
    let result = null;
    const timer = window.setTimeout(cleanup, timeoutMs);
    function cleanup() {
      active = false;
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      window.removeEventListener('pagehide', cleanup);
    }
    function deliver() {
      if (!active || !ready || !result) return;
      cleanup();
      if (!target.closed) target.postMessage({ scope, token, ...result }, origin);
    }
    function onMessage(event) {
      if (!matches(event, target, origin, token) || event.data.kind !== 'ready') return;
      ready = true;
      deliver();
    }
    window.addEventListener('message', onMessage);
    window.addEventListener('pagehide', cleanup, { once: true });

    Promise.resolve().then(makeFile).then((file) => {
      if (!(file instanceof File) || !file.size || !file.type.startsWith('audio/')) {
        throw new Error('No audio file was rendered.');
      }
      result = { kind: 'file', file };
      deliver();
    }).catch((error) => {
      console.error('Audio could not be prepared for Audio Player:', error);
      result = { kind: 'error' };
      deliver();
    });
  }

  function receive(load, report) {
    const match = /^#open-recording=([a-f0-9]{32})$/.exec(window.location.hash);
    if (!match) return;
    const token = match[1];
    const source = window.opener;
    const origin = window.location.origin;
    // The handoff isn't a reusable link or a route on the server.
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    if (!source) {
      report('Open the recording from its original tool.');
      return;
    }
    report('Preparing audio…');

    const timer = window.setTimeout(() => {
      cleanup();
      report('Audio didn’t arrive. Try opening the recording again from its original tool.');
    }, timeoutMs);
    function cleanup() {
      window.clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      window.removeEventListener('pagehide', cleanup);
    }
    function onMessage(event) {
      if (!matches(event, source, origin, token)) return;
      const { kind, file } = event.data;
      if (kind !== 'file' && kind !== 'error') return;
      cleanup();
      if (kind === 'error' || !(file instanceof File) || !file.size || !file.type.startsWith('audio/')) {
        report('The original tool couldn’t prepare the audio.');
        return;
      }
      try {
        load(file);
        report('');
      } catch (error) {
        console.error('Audio Player could not open the transferred file:', error);
        report('Audio Player couldn’t open this recording.');
      }
    }
    window.addEventListener('message', onMessage);
    window.addEventListener('pagehide', cleanup, { once: true });
    source.postMessage({ scope, token, kind: 'ready' }, origin);
  }

  window.AudioHandoff = { open, receive };
})();
