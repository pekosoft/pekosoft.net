const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('js/tuner.js','utf8');
const helpers = source.slice(source.indexOf('function centsToTimelineY'),source.indexOf('function redrawTimeline'));
const context = vm.createContext({
  clamp: (value,min,max) => Math.max(min,Math.min(max,value)),
  TIMELINE_MIN_DURATION_SECONDS: 50,
  TIMELINE_MAX_POINTS: 404
});
const geometry = vm.runInContext(helpers+'\ngetTimelineGeometry',context);

test('Tuner uses actual elapsed seconds and preserves unequal intervals and gaps',() => {
  const result = geometry([
    {cents:50,timestampMs:1000},
    {cents:0,timestampMs:1120},
    {cents:-50,timestampMs:1360},
    {cents:15,timestampMs:7000}
  ],4096,256);
  assert.equal(result.points[0].y,0.5);
  assert.equal(result.points[2].y,255.5);
  assert.ok(Math.abs(result.points[2].x-result.points[1].x-2*4096*0.12/50)<0.001);
  assert.equal(result.points[3].move,true);
  assert.equal(result.timeTicks[1].label,'1s');
  assert.equal(result.centsTicks[0].label,'+50');
  assert.equal(result.centsTicks[0].labelPosition,'below');
  assert.equal(result.centsTicks[0].drawLine,false);
  assert.equal(result.centsTicks.at(-1).drawLine,false);
});

test('Long history expands elapsed horizon without inventing timing',() => {
  const result=geometry([{cents:0,timestampMs:1000},{cents:0,timestampMs:101000}],4096,256);
  assert.equal(result.timeTicks.at(-1).label,'100s');
  assert.equal(result.points[1].x,4095.5);
  const legacy=geometry([{cents:5},{cents:10}],4096,256);
  assert.equal(legacy.legacy,true);
  assert.equal(legacy.timeTicks.length,0);
  assert.equal(legacy.points.length,2);
  const mixed=geometry([{cents:5},{cents:10,timestampMs:3000}],4096,256);
  assert.equal(mixed.legacy,false);
  assert.equal(mixed.points.length,1);
});

test('Tuner uses shared ruler layout, global reset registry and real sampling clock',() => {
  const template = fs.readFileSync('tools/tuner.php','utf8');
  assert.match(template,/timeline-ruler-layout/);
  assert.match(template,/id="rulers-button"[^>]+data-help-entry="Timeline rulers"/);
  assert.match(source,/createRulerLayout/);
  assert.match(source,/drawVerticalRuler/);
  assert.match(source,/drawHorizontalRuler/);
  assert.match(source,/drawTickExtensions/);
  assert.match(source,/performance\.timeOrigin \+ nowMs/);
  assert.match(source,/Number\.isFinite\(entry\.timestampMs\)/);
  assert.match(fs.readFileSync('js/guides.js','utf8'),/"tuner\.rulers"/);
});
