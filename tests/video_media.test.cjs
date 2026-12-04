const assert = require('node:assert/strict');
const test = require('node:test');

test('local video engine rejects empty inputs before attempting codec setup', async () => {
    const media = await import('../js/video_media.mjs');
    const file = new Blob();
    await assert.rejects(media.inspectVideo(file), /nonempty video file/);
    await assert.rejects(media.getVideoExportFormats(file), /nonempty video file/);
    await assert.rejects(media.renderVideo({ file, segments: [], format: 'webm' }), /nonempty video file/);
});

test('local video engine does not use the requested MIME as a substitute for detecting the container', async () => {
    const media = await import('../js/video_media.mjs');
    const nonVideo = new Blob([new Uint8Array(4096)], { type: 'video/webm' });
    await assert.rejects(media.inspectVideo(nonVideo), /format|file/i);
    await assert.rejects(media.getVideoExportFormats(nonVideo), /format|file/i);
});
