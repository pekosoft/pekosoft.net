// Open one local audio file in Audio Player in the same tab.
(() => {
  const database = 'audio-player-handoff';
  const storeName = 'files';
  const lifetimeMs = 5 * 60 * 1000;
  let preparing = false;

  function databaseConnection() {
    return new Promise((resolve, reject) => {
      const request = window.indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  }

  async function transact(run) {
    const db = await databaseConnection();
    try {
      return await new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        let result;
        transaction.oncomplete = () => resolve(result);
        transaction.onabort = () => reject(transaction.error || new Error('Audio handoff storage was interrupted.'));
        run(transaction.objectStore(storeName), value => { result = value; });
      });
    } finally {
      db.close();
    }
  }

  function pruneExpired(store, now) {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (cursor.value.expiresAt <= now) cursor.delete();
      cursor.continue();
    };
  }

  async function open(makeFile, { canLeave = () => true, loop = false } = {}) {
    if (preparing) return;
    preparing = true;
    let leaving = false;
    const onLeave = () => { leaving = true; };
    window.addEventListener('pagehide', onLeave, { once: true });
    try {
      const file = await makeFile();
      if (leaving) return;
      if (!(file instanceof File) || !file.size || !file.type.startsWith('audio/')) {
        throw new Error('No audio file was rendered.');
      }
      const token = Array.from(window.crypto.getRandomValues(new Uint8Array(16)),
        value => value.toString(16).padStart(2, '0')).join('');
      const now = Date.now();
      await transact(store => {
        pruneExpired(store, now);
        store.put({ file, name: file.name, expiresAt: now + lifetimeMs, loop: loop === true }, token);
      });
      if (leaving || !canLeave()) {
        await transact(store => store.delete(token));
        return;
      }
      window.location.assign('/audio_player#open-recording=' + token);
    } catch (error) {
      console.error('Audio could not be prepared for Audio Player:', error);
      if (!leaving) window.alert('Couldn’t open this recording in Audio Player. The original is unchanged.');
    } finally {
      window.removeEventListener('pagehide', onLeave);
      preparing = false;
    }
  }

  async function receive(load, report) {
    const match = /^#open-recording=([a-f0-9]{32})$/.exec(window.location.hash);
    if (!match) return;
    const token = match[1];
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    report('Preparing audio…');
    try {
      const record = await transact((store, complete) => {
        const request = store.get(token);
        request.onsuccess = () => {
          const value = request.result;
          if (value) store.delete(token);
          complete(value);
        };
      });
      if (!record || !(record.expiresAt > Date.now())) {
        report('This audio transfer expired. Open it again from its original tool.');
        return;
      }
      if (!(record.file instanceof Blob) || !record.file.size || !record.file.type.startsWith('audio/')) {
        throw new Error('The transferred file is not audio.');
      }
      load(record.file instanceof File ? record.file :
        new File([record.file], record.name, { type: record.file.type }), { loop: record.loop === true });
      report('');
    } catch (error) {
      console.error('Audio Player could not open the transferred file:', error);
      report('Audio Player couldn’t open this recording.');
    }
  }

  window.AudioHandoff = { open, receive };
})();
