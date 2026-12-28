const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

test('Audio and Video Player archive file copies in independent IndexedDB databases', async () => {
    const databases = new Map();
    const indexedDB = {
        open(name) {
            const request = {};
            queueMicrotask(() => {
                let records = databases.get(name);
                if (!records) databases.set(name, records = new Map());
                request.result = {
                    close() {},
                    transaction() {
                        const tx = {
                            objectStore() {
                                return {
                                    put(value, id) { records.set(id, value); return { result: id }; },
                                    get(id) { return { result: records.get(id) }; },
                                    clear() { records.clear(); return {}; }
                                };
                            }
                        };
                        queueMicrotask(() => tx.oncomplete());
                        return tx;
                    }
                };
                request.onsuccess();
            });
            return request;
        }
    };
    const window = {};
    const script = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio_playlist_media.js'), 'utf8');
    vm.runInNewContext(script, { window, indexedDB });
    const audio = { file: new Blob(['audio'], { type: 'audio/wav' }) };
    const video = { file: new Blob(['video'], { type: 'video/webm' }) };
    await window.AudioPlaylistMedia.save('entry', audio, () => true);
    await window.VideoPlaylistMedia.save('entry', video, () => true);
    assert.equal(await (await window.AudioPlaylistMedia.get('entry')).file.text(), 'audio');
    assert.equal(await (await window.VideoPlaylistMedia.get('entry')).file.text(), 'video');
    await window.VideoPlaylistMedia.save('removed', video, () => false);
    assert.equal(await window.VideoPlaylistMedia.get('removed'), undefined);
    await window.VideoPlaylistMedia.clear();
    assert.equal(await window.VideoPlaylistMedia.get('entry'), undefined);
    assert.equal(await (await window.AudioPlaylistMedia.get('entry')).file.text(), 'audio');
    assert.deepEqual([...databases.keys()], ['audio-player-playlist', 'video-player-playlist']);
});
