const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname, '../js/turntable.js'), 'utf8');
const artwork = js.slice(js.indexOf('const MAX_RECORD_ART_SIZE'), js.indexOf('function clearLabelArt()'));
const drawRecordArtwork = vm.runInNewContext(artwork + '; drawRecordArtwork');

function preview(width, height) {
  let args;
  const context = {drawImage(...value) { args = value.slice(1); }};
  const canvas = {getContext: () => context};
  assert.equal(drawRecordArtwork(canvas, {naturalWidth: width, naturalHeight: height}), true);
  return {size: [canvas.width, canvas.height], args, smoothing: context.imageSmoothingQuality};
}

test('large artwork is downscaled once and center cropped to fill the disc', () => {
  assert.deepEqual(preview(6000, 4000), {
    size: [2048, 2048],
    args: [1000, 0, 4000, 4000, 0, 0, 2048, 2048],
    smoothing: 'high'
  });
});

test('small portrait artwork is center cropped without upscaling', () => {
  assert.deepEqual(preview(800, 1200), {
    size: [800, 800],
    args: [0, 200, 800, 800, 0, 0, 800, 800],
    smoothing: 'high'
  });
});

test('undecoded images do not overwrite the preview', () => {
  const canvas = {width: 256, height: 256, getContext: () => ({drawImage: assert.fail})};
  assert.equal(drawRecordArtwork(canvas, {naturalWidth: 0, naturalHeight: 0}), false);
  assert.equal(canvas.width, 256);
});
