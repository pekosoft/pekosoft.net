(() => {
    function createPlaylistMedia(database, workspaceKey) {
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

        return {
            save(id, media, stillListed) {
                // Recheck the playlist inside the write transaction. A removed ID
                // must not acquire a file if another tab deleted the entry first.
                return transact('readwrite', store => stillListed(id) ? store.put(media, id) : undefined);
            },
            saveWorkspace(media, stillCurrent) {
                return transact('readwrite', store => stillCurrent() ? store.put(media, workspaceKey) : undefined);
            },
            getWorkspace() {
                return transact('readonly', store => store.get(workspaceKey));
            },
            get(id) {
                return transact('readonly', store => store.get(id));
            },
            remove(ids) {
                return transact('readwrite', store => {
                    for (const id of ids) store.delete(id);
                    const workspace = store.get(workspaceKey);
                    workspace.onsuccess = () => {
                        if (ids.includes(workspace.result?.id)) store.delete(workspaceKey);
                    };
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
                            if (cursor.primaryKey !== workspaceKey && !liveIds.has(cursor.primaryKey)) store.delete(cursor.primaryKey);
                            cursor.continue();
                        } catch {
                            store.transaction.abort();
                        }
                    };
                });
            }
        };
    }
    window.AudioPlaylistMedia = createPlaylistMedia('audio-player-playlist', '@audio-player-workspace');
    window.VideoPlaylistMedia = createPlaylistMedia('video-player-playlist', '@video-player-workspace');
})();
