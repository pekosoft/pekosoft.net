const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'js', 'control_grid.js'), 'utf8');

function setup(isValues = false) {
  const events = {};
  const frames = [];
  const observers = [];
  let text = true;
  let tracks = '80px 80px 80px 80px';
  let grid;

  function element(tagName) {
    return {
      tagName, className: '', attributes: {},
      classList: { contains(name) { return this.owner.className.split(' ').includes(name); } },
      setAttribute(name, value) { this.attributes[name] = value; },
      remove() { grid.children.splice(grid.children.indexOf(this), 1); }
    };
  }
  function create(tagName) {
    const item = element(tagName);
    item.classList.owner = item;
    return item;
  }

  grid = {
    clientWidth: 320, children: Array.from({ length: 7 }, () => create(isValues ? 'div' : 'button')),
    append(child) { this.children.push(child); }
  };
  const window = { addEventListener(name, fn) { events[name] = fn; } };
  const document = {
    querySelectorAll: () => [grid], createElement: create,
    body: { classList: { contains: name => text && name === 'show-button-text' } }
  };
  class Observer {
    constructor(callback) { observers.push(callback); }
    observe() {}
  }

  vm.runInNewContext(source, {
    window, document, MutationObserver: Observer, ResizeObserver: Observer,
    requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
    getComputedStyle(el) {
      if (el === grid) return { display: isValues || text ? 'grid' : 'flex', gridTemplateColumns: tracks };
      return { display: el.hidden ? 'none' : 'block', position: 'static', gridColumnEnd: el.span };
    }
  });
  events.DOMContentLoaded();
  function flush() { while (frames.length) frames.shift()(); }
  return {
    grid, fillers: () => grid.children.filter(c => c.classList.contains('control-grid-filler')),
    resize(cols) { tracks = Array(cols).fill('80px').join(' '); observers[0]([{ target: grid }]); flush(); },
    mode(value) { const oldValue = text ? 'show-button-text' : ''; text = value; observers[2]([{ oldValue }]); flush(); }
  };
}

test('text buttons fill only the final row as columns, visibility and text mode change', () => {
  const app = setup();
  assert.equal(app.fillers().length, 1);
  assert.equal(app.fillers()[0].tagName, 'span');
  assert.equal(app.fillers()[0].inert, true);
  assert.equal(app.fillers()[0].attributes['aria-hidden'], 'true');
  app.resize(6);
  assert.equal(app.fillers().length, 5);
  app.grid.children[0].hidden = true;
  app.resize(6);
  assert.equal(app.fillers().length, 0);
  app.resize(4);
  assert.equal(app.fillers().length, 2);
  app.mode(false);
  assert.equal(app.fillers().length, 0);
});

test('label and value grids keep filling when buttons are icon-only', () => {
  const app = setup(true);
  app.resize(3);
  app.mode(false);
  assert.equal(app.fillers().length, 2);
  app.grid.children[1].span = 'span 2';
  app.resize(3);
  assert.equal(app.fillers().length, 1);
  app.resize(1);
  assert.equal(app.fillers().length, 0);
});
