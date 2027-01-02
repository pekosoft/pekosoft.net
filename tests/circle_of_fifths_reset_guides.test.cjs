const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'circle_of_fifths.js'), 'utf8');
const guidesSource = fs.readFileSync(path.join(__dirname, '..', 'js', 'guides.js'), 'utf8');

function createTool(values) {
  const winListeners = new Map(), docListeners = new Map();
  const localStorage = {
    get length() { return values.size; },
    key(i) { return [...values.keys()][i] ?? null; },
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: key => values.delete(key),
  };
  const listen = (map, type, fn) => {
    if (!map.has(type)) map.set(type, []);
    map.get(type).push(fn);
  };
  const fire = (map, type, event) => map.get(type)?.forEach(fn => fn(event));
  const buttons = new Map(['reset-button', 'timeline-guides-button', 'timeline-rulers-button', 'instrument-guides-button', 'instrument-rulers-button', 'timeline-bright-button'].map(id => {
    const classes = new Set(), listeners = new Map();
    const button = { id,
      classList: { contains: key => classes.has(key), toggle: (key, state) => state ? classes.add(key) : classes.delete(key) },
      setAttribute() {},
      closest: selector => selector.includes('#' + id) ? button : null,
      addEventListener: (type, fn) => listen(listeners, type, fn),
      click() {
        fire(listeners, 'click', { target: button });
        fire(docListeners, 'click', { target: button });
      }
    };
    return [id, button];
  }));
  const window = {
    location: { pathname: '/circle_of_fifths' },
    matchMedia: () => ({ matches: false }),
    addEventListener: (type, fn) => listen(winListeners, type, fn),
    dispatchEvent: event => fire(winListeners, event.type, event)
  };
  const document = {
    body: {dataset: {toolStorage: 'circle_of_fifths'}},
    getElementById: id => id === 'circle-wheel' ? {} : buttons.get(id) ?? null,
    querySelector: () => null,
    querySelectorAll: () => [...buttons.values()],
    addEventListener: (type, fn) => listen(docListeners, type, fn),
  };
  const context = vm.createContext({ window, document, localStorage, CustomEvent: class {
    constructor(type, options) { this.type = type; this.detail = options.detail; }
  }});
  vm.runInContext(guidesSource, context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'pointer_hold.js'), 'utf8'), context);
  vm.runInContext(source.replace('new CircleOfFifths();', 'window.CircleOfFifths = CircleOfFifths;'), context);
  fire(winListeners, 'DOMContentLoaded', {});
  // Keep real constructor, loading, event binding, Reset and UI button updates;
  // isolate canvas/SVG and audio so this runs without a browser or speakers.
  const proto = window.CircleOfFifths.prototype;
  for (const name of ['renderPiano','renderWheel','updatePanel','resizeTimeline','startTimelineLoop','installTimelineBitmapHook','ensureSharedModuleControls','stopAllAudio','stopWheelAnimation','updateMasterGain','highlightPianoScale','renderRadialGuides','renderAngularRuler']) proto[name] = () => {};
  proto.drawTimeline = function() { this.rendered = [this.guidesOn, this.timelineRulers]; };
  const tool = new window.CircleOfFifths();
  return { window, tool, click: id => buttons.get(id).click(), active: id => buttons.get(id).classList.contains('button-on') };
}

for (const guides of [false, true]) for (const rulers of [false,true]) {
  test(`Reset inherits global Timeline Guides=${guides} and Rulers=${rulers}, with Instrument defaults off`, () => {
    const values = new Map([
      ['global.guides', String(guides)], ['global.rulers', String(rulers)],
      ['circle_of_fifths.settings', JSON.stringify({ guidesOn: !guides, selectedIndex: 4 })],
      ['circle_of_fifths.rulers', String(!rulers)],
      ['circle_of_fifths.instrument_guides', 'true'], ['circle_of_fifths.instrument_rulers', 'true'],
      ['global.bright_guides', String(rulers)], ['circle_of_fifths.timeline_bright', String(!rulers)],
    ]);
    const f = createTool(values);
    assert.equal(f.active('timeline-guides-button'), !guides);
    assert.equal(f.active('timeline-rulers-button'), !rulers);
    f.click('reset-button');
    assert.deepEqual([f.tool.guidesOn, f.tool.timelineRulers], [guides, rulers]);
    assert.equal(f.active('timeline-guides-button'), guides);
    assert.equal(f.active('timeline-rulers-button'), rulers);
    assert.equal(f.active('instrument-guides-button'), false);
    assert.equal(f.active('instrument-rulers-button'), false);
    assert.deepEqual(f.tool.rendered, [guides,rulers]);
    assert.equal(values.has('circle_of_fifths.rulers'), false);
    assert.equal(values.has('circle_of_fifths.timeline_bright'), false);
    assert.equal(f.tool.timelineBright, rulers);
    assert.equal(f.active('timeline-bright-button'), rulers);
    assert.equal(JSON.parse(values.get('circle_of_fifths.settings')).guidesOn, guides);
    assert.equal(values.get('global.guides'), String(guides));
    assert.equal(values.get('global.rulers'), String(rulers));
    const reopened = createTool(values);
    assert.equal(reopened.active('timeline-guides-button'), guides);
    assert.equal(reopened.active('timeline-rulers-button'), rulers);
  });
}
test('Fresh Circle and explicit global settings changes both synchronize Timeline controls', () => {
  const values = new Map([['global.guides','false'], ['global.rulers','false']]);
  const f = createTool(values);
  assert.equal(f.active('timeline-guides-button'), false);
  assert.equal(f.active('timeline-rulers-button'), false);
  for (const enabled of [true,false]) {
    f.window.PekoGuides.setGlobal(enabled);
    f.window.PekoRulers.setGlobal(enabled);
    assert.deepEqual(f.tool.rendered,[enabled,enabled]);
    assert.equal(f.active('timeline-guides-button'), enabled);
    assert.equal(f.active('instrument-guides-button'), enabled);
    assert.equal(f.active('timeline-rulers-button'), enabled);
    assert.equal(createTool(values).active('timeline-guides-button'), enabled);
  }
});
