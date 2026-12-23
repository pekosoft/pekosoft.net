(() => {
  class RecordingPlaylistStore {
    constructor(key, normalize, reportError) {
      this.legacyKey = key;
      this.dataKey = key + '_records';
      this.selectionKey = key + '_selection';
      this.journalPrefix = key + '_write_';
      this.normalize = normalize;
      this.reportError = reportError;
      this.baseline = new Map();
      this.unsaved = [];
      this.pending = 0;
      this.sequence = 0;
      this.writerId = RecordingPlaylistStore.newId();
    }

    static newId() {
      return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    journalKeys() {
      const keys = new Set();
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index);
        if (key?.startsWith(this.journalPrefix)) keys.add(key);
      }
      return [...keys].sort();
    }

    read() {
      // Retry if another tab compacted while we were reading the journal.
      for (;;) {
        const data = localStorage.getItem(this.dataKey);
        const legacy = data === null ? JSON.parse(localStorage.getItem(this.legacyKey) || 'null') : null;
        const saved = data === null ? null : JSON.parse(data);
        const source = saved?.recordings ?? (Array.isArray(legacy) ? legacy : legacy?.recordings);
        if (source != null && !Array.isArray(source)) throw new Error('Invalid saved playlist');
        const seen = new Set();
        const rows = (source || []).map((record, index) => {
          const normalized = this.normalize(record, index);
          if (!normalized) return null;
          if (seen.has(normalized.id)) normalized.id = `legacy_duplicate_${index}_${normalized.id}`;
          seen.add(normalized.id);
          return normalized;
        });
        const current = this.snapshot(rows.filter(Boolean));
        const journalKeys = this.journalKeys();
        const applied = new Set(saved?.applied || []);
        for (const key of journalKeys) {
          if (applied.has(key)) continue;
          const changes = JSON.parse(localStorage.getItem(key) || '[]');
          for (const { id, old, value, copyId, patch, order } of changes) {
            if (order) {
              // Reorder only the slots occupied by these entries. Retain the
              // positions of tracks added by other tabs.
              const ordered = [...new Set(order)].filter(id => current.has(id));
              const ids = new Set(ordered);
              let next = 0;
              const entries = [...current.keys()].map(id => {
                const target = ids.has(id) ? ordered[next++] : id;
                return [target, current.get(target)];
              });
              current.clear();
              for (const [id, item] of entries) current.set(id, item);
              continue;
            }
            const latest = current.get(id);
            if (patch) {
              // A late preview must never recreate an entry removed elsewhere.
              if (latest !== undefined) current.set(id, JSON.stringify({ ...JSON.parse(latest), ...patch }));
              continue;
            }
            if (value === null) current.delete(id);
            else if (latest === value || (old === undefined && latest !== undefined)) continue;
            else if (old !== undefined && old !== latest) {
              // Keep both concurrent edits. If the original was deleted,
              // keep only this new edit as a separate recoverable copy.
              const copy = JSON.parse(latest ?? value);
              copy.id = copyId;
              copy.name += ' (copy)';
              if (latest !== undefined) current.set(id, value);
              current.set(copy.id, JSON.stringify(copy));
            } else current.set(id, value);
          }
        }
        if (data !== localStorage.getItem(this.dataKey)) continue;
        const recordings = [...current.values()].map(item => JSON.parse(item));
        return { rows, recordings, legacy, journalKeys,
          hasPlaylist: source != null || journalKeys.length > 0 };
      }
    }

    readSelection() {
      return JSON.parse(localStorage.getItem(this.selectionKey) || 'null');
    }

    saveSelection(selection) {
      try {
        localStorage.setItem(this.selectionKey, JSON.stringify(selection));
      } catch (error) {
        this.reportError(error);
      }
    }

    snapshot(recordings) {
      return new Map(recordings.map(recording => [recording.id, JSON.stringify(recording)]));
    }

    remember(recordings) {
      this.baseline = this.snapshot(recordings);
    }

    save(recordings, { preserveOrder = false } = {}) {
      const next = this.snapshot(recordings);
      const changes = [];
      for (const id of this.baseline.keys()) {
        if (!next.has(id)) changes.push({ id, value: null });
      }
      for (const [id, value] of next) {
        const old = this.baseline.get(id);
        if (old !== value) changes.push({ id, old, value, copyId: RecordingPlaylistStore.newId() });
      }
      if (preserveOrder) {
        const naturalOrder = [...this.baseline.keys()].filter(id => next.has(id))
          .concat([...next.keys()].filter(id => !this.baseline.has(id)));
        const desiredOrder = [...next.keys()];
        if (naturalOrder.some((id, index) => id !== desiredOrder[index])) changes.push({ order: desiredOrder });
      }
      this.baseline = next;
      return this.stage(changes);
    }

    stage(changes) {
      if (globalThis.sessionStorage?.getItem('pekosoft.reset-storage-lock') === '1') return false;
      if (!changes.length && !this.unsaved.length) return false;
      try {
        // A unique key makes the intent durable synchronously, even on pagehide
        // or when another tab holds the lock. Never rewrite a shared snapshot here.
        const newest = this.journalKeys().at(-1);
        const newestTime = Number(newest?.slice(this.journalPrefix.length, this.journalPrefix.length + 15)) || 0;
        const time = Math.max(Date.now(), (this.lastWriteTime || 0) + 1, newestTime + 1);
        this.lastWriteTime = time;
        const key = this.journalPrefix + String(time).padStart(15, '0') + '_' +
          this.writerId + '_' + String(this.sequence++).padStart(8, '0');
        localStorage.setItem(key, JSON.stringify([...this.unsaved, ...changes]));
        this.unsaved = [];
      } catch (error) {
        this.unsaved.push(...changes);
        this.reportError(error);
        return false;
      }
      this.compact();
      this.requestRefresh?.();
      return true;
    }

    compact() {
      const locks = globalThis.navigator?.locks;
      if (!locks || this.pending) return;
      this.pending++;
      let committed = false;
      locks.request(this.dataKey, () => {
        const { recordings, journalKeys } = this.read();
        if (!journalKeys.length) return;
        const encoded = JSON.stringify({ recordings, applied: journalKeys });
        localStorage.setItem(this.dataKey, encoded);
        if (localStorage.getItem(this.dataKey) !== encoded) return;
        committed = true;
        for (const key of journalKeys) localStorage.removeItem(key);
        // Keep the old format intact until the upgraded data is durable.
        localStorage.removeItem(this.legacyKey);
      }).catch(error => {
        // The journal remains readable if compaction was interrupted or hit quota.
        console.warn('Playlist journal could not be compacted:', error);
      }).finally(() => {
        this.pending--;
        this.requestRefresh?.();
        if (committed) this.compact();
      });
    }

    watch(isBusy, refresh) {
      let timer = null;
      this.requestRefresh = () => {
        if (timer !== null) return;
        const update = () => {
          timer = null;
          if (this.unsaved.length) return;
          if (isBusy()) {
            timer = window.setTimeout(update, 250);
            return;
          }
          try {
            const { recordings } = this.read();
            const next = this.snapshot(recordings);
            const previousIds = [...this.baseline.keys()];
            if (next.size === previousIds.length &&
                [...next].every(([id, value], index) => id === previousIds[index] && this.baseline.get(id) === value)) return;
            refresh(recordings);
            this.baseline = next;
          } catch (error) {
            this.reportError(error);
          }
        };
        timer = window.setTimeout(update, 0);
      };
      window.addEventListener('storage', event => {
        if (event.storageArea !== localStorage) return;
        if (event.key === null || event.key === this.dataKey || event.key === this.legacyKey ||
            event.key.startsWith(this.journalPrefix)) {
          this.requestRefresh();
          if (event.key?.startsWith(this.journalPrefix) && event.newValue !== null) this.compact();
        }
      });
      this.compact();
    }
  }

  window.RecordingPlaylistStore = RecordingPlaylistStore;
})();
