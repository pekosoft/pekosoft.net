(() => {
    const database = 'audio-player-playlist';
    const storeName = 'files';

    function transact(mode, operation) {
        return new Promise((resolve, reject) => {
            if (!globalThis.indexedDB) {
                reject(new Error('Browser file storage is unavailable.'));
                return;
            }
            const open = indexedDB.open(database, 1);
            open.onupgradeneeded = () => open.result.createObjectStore(storeName);
            open.onerror = () => reject(open.error);
            let blocked = false;
            open.onblocked = () => {
                blocked = true;
                reject(new Error('Browser file storage is blocked.'));
            };
            open.onsuccess = () => {
                const connection = open.result;
                if (blocked) {
                    connection.close();
                    return;
                }
                connection.onversionchange = () => connection.close();
                try {
                    const tx = connection.transaction(storeName, mode);
                    tx.onabort = () => {
                        connection.close();
                        reject(tx.error ?? new Error('Browser file storage operation aborted.'));
                    };
                    let result;
                    tx.oncomplete = () => {
                        connection.close();
                        resolve(result?.result);
                    };
                    try {
                        result = operation(tx.objectStore(storeName));
                    } catch (error) {
                        tx.abort();
                        reject(error);
                    }
                } catch (error) {
                    connection.close();
                    reject(error);
                }
            };
        });
    }

    window.AudioPlaylistMedia = {
        save(id, media, stillListed) {
            // Recheck the playlist inside the write transaction. A removed ID
            // must not acquire a file if another tab deleted the entry first.
            return transact('readwrite', store => stillListed(id) ? store.put(media, id) : undefined);
        },
        get(id) {
            return transact('readonly', store => store.get(id));
        },
        remove(ids) {
            return transact('readwrite', store => {
                for (const id of ids) store.delete(id);
            });
        },
        clear() {
            if (!globalThis.indexedDB) return Promise.resolve();
            return transact('readwrite', store => store.clear());
        },
        prune(listIds) {
            return transact('readwrite', store => {
                let liveIds;
                const request = store.openKeyCursor();
                request.onsuccess = () => {
                    const cursor = request.result;
                    if (!cursor) return;
                    // Existing files were written only after their entry was
                    // staged. New writes wait until this transaction finishes.
                    try {
                        liveIds ??= new Set(listIds());
                        if (!liveIds.has(cursor.primaryKey)) store.delete(cursor.primaryKey);
                        cursor.continue();
                    } catch {
                        store.transaction.abort();
                    }
                };
            });
        }
    };
})();
