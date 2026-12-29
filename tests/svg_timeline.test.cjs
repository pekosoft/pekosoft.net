const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'svg_timeline.js'), 'utf8');

function createRulers(devicePixelRatio = 1) {
  function element(name = 'div') {
    return {
      name, attributes: {}, children: [], listeners: new Map(),
      classList: { toggle() {} },
      style: { setProperty(name, value) { this[name] = value; } },
      setAttribute(name, value) { this.attributes[name] = value; },
      appendChild(node) { this.children.push(node); },
      replaceChildren() { this.children = []; },
      addEventListener(type, listener) { this.listeners.set(type, listener); }
    };
  }
  const window = { devicePixelRatio, addEventListener() {} };
  vm.runInNewContext(source, {
    window,
    document: { createElementNS: (namespace, name) => element(name) },
    localStorage: { getItem: () => null }
  });
  const timelineUtils = window.PekoSvgTimeline;
  const layout = element();
  const cornerRuler = element('svg');
  const verticalRuler = element('svg');
  const horizontalRuler = element('svg');
  const scrollElement = element();
  scrollElement.scrollLeft = 0;
  const controller = timelineUtils.createRulerLayout({
    container: { querySelector: () => layout },
    scrollElement,
    cornerRuler,
    verticalRuler,
    horizontalRuler
  });

  function render(bright = true) {
    controller.render({
      width: 4096, height: 256, bright, color: '#fff',
      drawVertical(svg, dimensions) {
        timelineUtils.drawVerticalRuler(svg, { ...dimensions, color: '#fff' });
      },
      drawHorizontal(svg, dimensions) {
        timelineUtils.drawHorizontalRuler(svg, {
          ...dimensions, color: '#fff',
          ticks: [{ position: 4096, label: '60s' }]
        });
      }
    });
  }

  return { controller, cornerRuler, verticalRuler, horizontalRuler, scrollElement, timelineUtils, render };
}

function verticalLines(svg) {
  return svg.children
    .filter(node => node.name === 'line' && node.attributes.x1 === node.attributes.x2)
    .map(node => node.attributes);
}

test('corner seams align with adjoining rulers at fractional device scale in regular and Bright modes', () => {
  const dpr = 1.25;
  const { cornerRuler, verticalRuler, horizontalRuler, timelineUtils, render } = createRulers(dpr);
  const plot = { appendChild: node => extensions.push(node), children: [] };
  const extensions = plot.children;
  timelineUtils.drawTickExtensions(plot, {
    width: 4096, height: 256, color: '#fff', vertical: [{ position: 32 }]
  });
  const lines = svg => svg.children.filter(node => node.name === 'line').map(node => node.attributes);
  const horizontal = svg => lines(svg).filter(line => line.y1 === line.y2);
  for (const bright of [false, true]) {
    render(bright);
    assert.deepEqual(verticalLines(cornerRuler).map(line => line.x1), verticalLines(verticalRuler).map(line => line.x1));
    assert.deepEqual(horizontal(cornerRuler).map(line => line.y1), horizontal(horizontalRuler).map(line => line.y1));
    for (const svg of [cornerRuler, verticalRuler, horizontalRuler, plot]) {
      for (const line of lines(svg)) assert.equal(Number(line['stroke-width']) * dpr, 1);
    }
  }
});

test('ruler tick extensions span the plot on both axes without repeating coincident ticks', () => {
  const { timelineUtils } = createRulers();
  const lines = timelineUtils.getTickExtensionLines({
    width: 100, height: 50,
    horizontal: [{ position: 0 }, { position: 25.8 }, { position: 26.1 }, { position: 100 }],
    vertical: [{ position: 0 }, { position: 10.9 }, { position: 20, drawLine: false }, { position: 50 }]
  });
  assert.equal(JSON.stringify(lines), JSON.stringify([
    [26.5, 0, 26.5, 50], [99.5, 0, 99.5, 50], [0, 10.5, 100, 10.5]
  ]));
});

test('bright shared Timeline rulers close the right edge for the full ruler height', () => {
  const { horizontalRuler, render } = createRulers();
  render();
  const lines = verticalLines(horizontalRuler);
  assert.ok(lines.some(line =>
    line.x1 === '4095.5' && line.y1 === '0' && line.y2 === '24'
  ), 'The outer frame owns the right edge');
  assert.equal(lines.filter(line => line.x1 === '4095.5').length, 1, 'The end tick does not double the frame');
  assert.ok(!lines.some(line => line.x1 === '0.5'), 'Do not duplicate the adjoining vertical ruler');
});

test('non-bright shared Timeline rulers retain ticks without an outer frame', () => {
  const { horizontalRuler, render } = createRulers();
  render(false);
  assert.equal(horizontalRuler.children.filter(node => node.name === 'line').length, 2);
  const [tick] = verticalLines(horizontalRuler);
  assert.equal(tick.y1, '23.5');
  assert.equal(tick.y2, '0');
});

test('Player top and bottom rulers extend their ticks from the plot seam to the outer edge', () => {
  const { horizontalRuler, timelineUtils } = createRulers();
  for (const bright of [false, true]) {
    for (const [axisPosition, seam, edge] of [['bottom', '23.5', '0'], ['top', '0.5', '24']]) {
      timelineUtils.drawHorizontalRuler(horizontalRuler, {
        width: 120, height: 24, color: '#fff', ticks: [{ position: 40, label: '9' }],
        bright, axisPosition, sideBorders: true, leftBorder: false
      });
      const tick = verticalLines(horizontalRuler).find(line => line.x1 === '40.5');
      assert.equal(tick.y1, seam);
      assert.equal(tick.y2, edge);
      assert.ok(horizontalRuler.children.some(node => node.name === 'text' && node.textContent === '9'));
    }
  }
});

test('shared Timeline rulers preserve fractional horizontal scrolling', () => {
  const { horizontalRuler, scrollElement, render } = createRulers();
  scrollElement.scrollLeft = 3221.333251953125;
  render();
  assert.equal(horizontalRuler.style.transform, 'translateX(-3221.333251953125px)');
  assert.equal(horizontalRuler.style.width, '4096px');
  scrollElement.scrollLeft = 0;
  scrollElement.listeners.get('scroll')();
  assert.equal(horizontalRuler.style.transform, 'translateX(0px)');
});

test('hidden shared Timeline rulers do not render an outline', () => {
  const { controller, horizontalRuler, render } = createRulers();
  controller.setVisible(false, false);
  render();
  assert.equal(horizontalRuler.children.length, 0);
});

test('direct horizontal ruler callers retain their existing border options', () => {
  const { horizontalRuler, timelineUtils } = createRulers();
  const options = { width: 4096, height: 24, color: '#fff', bright: true };
  timelineUtils.drawHorizontalRuler(horizontalRuler, options);
  assert.equal(verticalLines(horizontalRuler).length, 0);
  timelineUtils.drawHorizontalRuler(horizontalRuler, {
    ...options, sideBorders: true, leftBorder: false
  });
  assert.equal(verticalLines(horizontalRuler).length, 1);
  assert.equal(verticalLines(horizontalRuler)[0].x1, '4095.5');
});

test('vertical rulers support short ticks without changing existing full-width ticks', () => {
  const { horizontalRuler: ruler, timelineUtils } = createRulers();
  const options = { width: 48, height: 256, color: '#fff', ticks: [{ position: 32, label: '' }] };
  timelineUtils.drawVerticalRuler(ruler, options);
  const tick = () => ruler.children.find(node =>
    node.name === 'line' && node.attributes.y1 === node.attributes.y2
  ).attributes;
  assert.equal(tick().x1, '0');
  assert.equal(tick().x2, '48');
  timelineUtils.drawVerticalRuler(ruler, { ...options, tickLength: 5 });
  assert.equal(tick().x1, '43');
  assert.equal(tick().x2, '48');
  assert.equal(tick().y1, '32.5');
  assert.equal(tick()['shape-rendering'], 'crispEdges');
});

test('ruler labels thin on both axes without removing ticks or plot extensions', () => {
  const { horizontalRuler, verticalRuler, timelineUtils } = createRulers();
  const ticks = Array.from({ length: 10 }, (_, i) => ({ position: 10 + i * 8, label: String(100 + i) }));
  const names = svg => svg.children.filter(node => node.name === 'text');
  const lines = svg => svg.children.filter(node => node.name === 'line');
  timelineUtils.drawHorizontalRuler(horizontalRuler, { width: 120, height: 24, ticks, color: '#fff' });
  const thinCount = names(horizontalRuler).length;
  assert.ok(thinCount > 0 && thinCount < ticks.length);
  assert.equal(lines(horizontalRuler).length, ticks.length + 1);
  timelineUtils.drawHorizontalRuler(horizontalRuler, { width: 500, height: 24, ticks: ticks.map(t => ({ ...t, position: t.position * 5 })), color: '#fff' });
  assert.equal(names(horizontalRuler).length, ticks.length);
  const verticalOptions = { width: 48, height: 130, ticks: ticks.map(t => ({...t, position: t.position + 25})), color: '#fff', title: 'Hz', titleY: 15 };
  timelineUtils.drawVerticalRuler(verticalRuler, verticalOptions);
  const verticalLabels = names(verticalRuler);
  assert.ok(verticalLabels.some(node => node.textContent === 'Hz'));
  assert.ok(verticalLabels.length < ticks.length + 1);
  assert.equal(lines(verticalRuler).length, ticks.length + 1);
  const baselines = verticalLabels.map(node => Number(node.attributes.y)).sort((a, b) => a - b);
  assert.ok(baselines.slice(1).every((y, i) => y - baselines[i] >= 17));
  assert.equal(timelineUtils.getTickExtensionLines({ width: 100, height: 100, horizontal: ticks, vertical: ticks }).length, ticks.length * 2);
});

test('label fitting handles priorities, bounds, and restores space when resized', () => {
  const { timelineUtils } = createRulers();
  const labels = [
    { start: -1, end: 5 },
    { start: 0, end: 20 }, { start: 10, end: 30, priority: 2 },
    { start: 34, end: 44 }, { start: 47, end: 55 }, { start: 68, end: 85 }
  ];
  const narrow = timelineUtils.selectRulerLabels(labels, 0, 60, 4);
  assert.ok(narrow.has(labels[2]) && narrow.has(labels[3]));
  assert.ok(!narrow.has(labels[0]) && !narrow.has(labels[1]) && !narrow.has(labels[4]));
  assert.ok(timelineUtils.selectRulerLabels(labels, 0, 90, 4).has(labels[5]));
});

test('ruler labels never straddle their neighbors even when all tick lines remain', () => {
  const { horizontalRuler, verticalRuler, timelineUtils } = createRulers();
  const ticks = [{ position: 10, label: '100' }, { position: 20 }, { position: 32, label: '200' }, { position: 40 }, { position: 80, label: '300' }];
  timelineUtils.drawHorizontalRuler(horizontalRuler, { width: 120, height: 24, ticks, color: '#fff' });
  const texts = horizontalRuler.children.filter(node => node.name === 'text');
  assert.ok(texts.length > 0 && texts.length < 3);
  assert.equal(verticalLines(horizontalRuler).length, 5);
  for (const node of texts) {
    const x = Number(node.attributes.x), span = timelineUtils.measureRulerText(node.textContent);
    const start = node.attributes['text-anchor'] === 'end' ? x - span : x;
    assert.ok(timelineUtils.rulerSpanFits(start, start + span, 0, 120, verticalLines(horizontalRuler).map(line => Number(line.x1))));
  }
  timelineUtils.drawVerticalRuler(verticalRuler, { width: 48, height: 120, ticks, color: '#fff' });
  const horizontal = verticalRuler.children.filter(node => node.name === 'line' && node.attributes.y1 === node.attributes.y2);
  assert.equal(horizontal.length, 5);
  for (const text of verticalRuler.children.filter(node => node.name === 'text')) {
    const y = Number(text.attributes.y);
    assert.ok(timelineUtils.rulerSpanFits(y - 11, y + 3, 0, 120, horizontal.map(line => Number(line.attributes.y1))));
  }
});

test('right-hand vertical ruler mirrors axis, tick direction and label alignment', () => {
  const { verticalRuler, timelineUtils } = createRulers();
  timelineUtils.drawVerticalRuler(verticalRuler, { width: 68, height: 256,
    color: '#fff', sideBorders: true, axisPosition: 'left', tickLength: 5,
    ticks: [{ position: 64, label: '440 Hz' }] });
  const axis = verticalRuler.children.find(n => n.name === 'line' && n.attributes.x1 === n.attributes.x2);
  assert.equal(axis.attributes.x1, '0.5');
  const tick = verticalRuler.children.find(n => n.name === 'line' && n.attributes.y1 === n.attributes.y2);
  assert.equal(tick.attributes.x1, '0');
  assert.equal(tick.attributes.x2, '5');
  const label = verticalRuler.children.find(n => n.name === 'text');
  assert.equal(label.attributes['text-anchor'], 'start');
  assert.equal(label.attributes.x, '8');
  assert.equal(label.textContent, '440 Hz');
});
test('embedded ruler bands can omit axes while retaining ticks and labels', () => {
  const { cornerRuler, horizontalRuler, verticalRuler, timelineUtils } = createRulers();
  const common = { width: 120, height: 24, color: '#fff', sideBorders: true, drawAxis: false };
  timelineUtils.drawRulerCorner(cornerRuler, { ...common, title: 'BPM' });
  assert.equal(cornerRuler.children.filter(n => n.name === 'line').length, 0);
  assert.equal(cornerRuler.children.find(n => n.name === 'text').textContent, 'BPM');
  timelineUtils.drawHorizontalRuler(horizontalRuler, { ...common, ticks: [{ position: 40, label: '1s' }] });
  assert.equal(horizontalRuler.children.filter(n => n.name === 'line').length, 1);
  assert.equal(verticalLines(horizontalRuler).length, 1);
  timelineUtils.drawVerticalRuler(verticalRuler, { ...common, height: 180, ticks: [{ position: 64, label: '120' }] });
  assert.equal(verticalRuler.children.filter(n => n.name === 'line').length, 1);
  assert.equal(verticalLines(verticalRuler).length, 0);
});

test('centered categorical labels and short ticks retain the shared 12px ruler typography', () => {
  const { horizontalRuler, timelineUtils } = createRulers();
  const options = {
    width: 120, height: 24, sideBorders: true, drawAxis: false, color: '#fff',
    ticks: [20, 40, 60, 80, 100].map(position => ({ position })),
    labels: [{ position: 30, label: '44.1', priority: 2 }, { position: 50, label: '48' }, { position: 90, label: '96' }],
    tickLength: 6, labelBaseline: 14
  };
  timelineUtils.drawHorizontalRuler(horizontalRuler, options);
  const ticks = horizontalRuler.children.filter(n => n.name === 'line');
  const labels = horizontalRuler.children.filter(n => n.name === 'text');
  assert.equal(ticks.length, 5);
  assert.ok(ticks.every(n => Number(n.attributes.y1) - Number(n.attributes.y2) === 6));
  assert.ok(labels.some(n => n.textContent === '44.1' && Number(n.attributes.x) === 30));
  assert.ok(labels.every(n => n.attributes['font-size'] === '12' && n.attributes['text-anchor'] === 'middle'));
  timelineUtils.drawHorizontalRuler(horizontalRuler, { ...options, axisPosition: 'top', labelBaseline: 19 });
  assert.ok(horizontalRuler.children.filter(n => n.name === 'line').every(n => Number(n.attributes.y2) - Number(n.attributes.y1) === 6));
});
